import type { Attempt } from '../../types';
import { DSA_CAPSTONE_KEY, DSA_SECTION_KEY_PREFIX } from './dsacourse';

/**
 * WHAT TRAVELS BETWEEN DEVICES FOR THE DSA COURSE.
 *
 * The DSA workspace writes its section records under `dsamod:<module>:<section>`, and the capstone
 * evidence checklist lives under the exact key `dsacap`. Both travel: the checklist decides
 * certificate eligibility, so leaving it local-only would lose a pass on another device. NumPy's
 * `nmod:` / `nans:` / `ntick:` / `ncap`, ML's `mmod:` / `mcap` and Deep Learning's `dmod:` / `dlcap`
 * keys are deliberately excluded, so the four courses cannot overwrite or impersonate each other.
 * The server and SQL validator enforce the same allowlist.
 */
export const DSA_SYNC_PREFIX = DSA_SECTION_KEY_PREFIX;
export const DSA_SYNC_EXACT = [DSA_CAPSTONE_KEY] as const;

/** 64 KB is generous for 600 section records and small enough to reject a runaway body. */
export const DSA_SYNC_MAX_BYTES = 64 * 1024;

/** The most a written value may occupy on the wire, if a record ever carries one. */
export const DSA_SYNC_MAX_TEXT = 20_000;

export type DsaSyncPayload = Record<string, Attempt>;

export function isDsaSyncKey(key: string): boolean {
  return (DSA_SYNC_EXACT as readonly string[]).includes(key) || key.startsWith(DSA_SYNC_PREFIX);
}

/** The checklist is a JSON array of criterion names inside the record's `answer` field. */
function capstoneCriteria(attempt: Attempt | undefined): string[] {
  if (!attempt || typeof attempt.answer !== 'string') return [];
  try {
    const parsed: unknown = JSON.parse(attempt.answer);
    return Array.isArray(parsed) ? parsed.filter((value): value is string => typeof value === 'string') : [];
  } catch {
    return [];
  }
}

/**
 * Two devices can tick different rubric rows. The certificate needs the rubric total, so the merge is
 * the union of criteria — never "last writer wins" — and the local attempt's other fields win.
 */
function mergeCapstone(localRecord: Attempt | undefined, remoteRecord: Attempt | undefined): Attempt | undefined {
  if (!localRecord && !remoteRecord) return undefined;
  const criteria = [...new Set([
    ...capstoneCriteria(localRecord),
    ...capstoneCriteria(remoteRecord),
  ])];
  return {
    ...(remoteRecord ?? {}),
    ...(localRecord ?? {}),
    answer: JSON.stringify(criteria),
  };
}

/** Only the DSA section family, and only values that are real records. */
export function collectDsaProgress(attempts: Record<string, Attempt>): DsaSyncPayload {
  const out: DsaSyncPayload = {};
  for (const [key, value] of Object.entries(attempts || {})) {
    if (!isDsaSyncKey(key) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    const trimmed: Attempt = { ...value };
    if (typeof trimmed.answer === 'string') trimmed.answer = trimmed.answer.slice(0, DSA_SYNC_MAX_TEXT);
    out[key] = trimmed;
  }
  return out;
}

/**
 * Local first, remote as a gap filler. A section recorded on this device is never overwritten by an
 * older copy from another one, and a section opened elsewhere still appears here. Both sides are
 * filtered to `dsamod:` / `dsacap` before merging, so a malformed response cannot inject another key
 * family.
 */
export function mergeDsaProgress(
  local: DsaSyncPayload, remote: DsaSyncPayload | null | undefined,
): { payload: DsaSyncPayload; added: string[]; kept: number } {
  const safe = (source: DsaSyncPayload | null | undefined): DsaSyncPayload => {
    const out: DsaSyncPayload = {};
    for (const [key, value] of Object.entries(source || {})) {
      if (isDsaSyncKey(key) && value && typeof value === 'object' && !Array.isArray(value)) out[key] = value;
    }
    return out;
  };
  const localSafe = safe(local);
  const remoteSafe = safe(remote);
  const payload: DsaSyncPayload = { ...remoteSafe, ...localSafe };
  const mergedCapstone = mergeCapstone(localSafe[DSA_CAPSTONE_KEY], remoteSafe[DSA_CAPSTONE_KEY]);
  if (mergedCapstone) payload[DSA_CAPSTONE_KEY] = mergedCapstone;
  const added = Object.keys(remoteSafe).filter((key) => !(key in localSafe));
  // When both sides have a checklist, the union can add a row without adding a new key. Mark it so
  // the page applies the merged payload instead of leaving the local state untouched.
  if (capstoneCriteria(remoteSafe[DSA_CAPSTONE_KEY]).some(
    (criterion) => !capstoneCriteria(localSafe[DSA_CAPSTONE_KEY]).includes(criterion),
  ) && !added.includes(DSA_CAPSTONE_KEY)) {
    added.push(DSA_CAPSTONE_KEY);
  }
  return { payload, added, kept: Object.keys(localSafe).length };
}

export function dsaPayloadBytes(payload: DsaSyncPayload): number {
  return JSON.stringify(payload).length;
}

/** Shape plus budget check, used by the client before sending and mirrored by the server. */
export function isValidDsaPayload(value: unknown): value is DsaSyncPayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > 600) return false;
  for (const [key, attempt] of entries) {
    if (!isDsaSyncKey(key)) return false;
    if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) return false;
    const answer = (attempt as { answer?: unknown }).answer;
    if (answer !== undefined && (typeof answer !== 'string' || answer.length > DSA_SYNC_MAX_TEXT)) return false;
  }
  return dsaPayloadBytes(value as DsaSyncPayload) <= DSA_SYNC_MAX_BYTES;
}

/**
 * Direct-Supabase schema gaps, separated from a network/auth failure.
 *
 * A static deployment reads `dsa_per_course` and calls `save_my_dsa_progress` without the account
 * API. PostgREST reports a missing column as 42703/PGRST204 and a missing function as PGRST202/42883.
 * Those mean the migration has not been applied, which is different from "this deployment has no
 * account API" and must not be shown to the learner as the same state.
 */
export type DsaSchemaGap = 'column' | 'rpc';

export function dsaSchemaGap(
  error: { code?: string | null; message?: string | null } | null | undefined,
): DsaSchemaGap | null {
  const code = String(error?.code ?? '');
  const message = String(error?.message ?? '');
  if (code === '42703' || code === 'PGRST204') return 'column';
  if (code === 'PGRST202' || code === '42883') return 'rpc';
  if (/column .*dsa_per_course.*(?:does not exist|schema cache)/i.test(message)) return 'column';
  if (/(?:function|rpc).*save_my_dsa_progress.*(?:does not exist|schema cache)/i.test(message)) return 'rpc';
  return null;
}

/** The sync chip's three local outcomes; kept pure so the distinction is testable. */
export type DsaSyncStatus = 'local' | 'rejected' | 'migration';

export function dsaSyncStatus(
  reason: 'signed-out' | 'unavailable' | 'rejected' | 'invalid' | 'migration',
): DsaSyncStatus {
  if (reason === 'migration') return 'migration';
  if (reason === 'rejected' || reason === 'invalid') return 'rejected';
  return 'local';
}

/** A short summary for the sync chip, so the learner is never told "saved" without a number. */
export function dsaSyncSummary(payload: DsaSyncPayload): string {
  const sections = Object.keys(payload).filter((key) => key.startsWith(DSA_SYNC_PREFIX)).length;
  const capstone = DSA_CAPSTONE_KEY in payload ? ' · capstone' : '';
  return `${sections} section${sections === 1 ? '' : 's'}${capstone}`;
}
