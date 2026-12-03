import type { Attempt } from '../../types';
import { D_CAPSTONE_KEY } from './dcourse';

/**
 * WHAT TRAVELS BETWEEN DEVICES FOR THE DEEP LEARNING COURSE.
 *
 * The Deep Learning workspace writes its section records under `dmod:<module>:<section>`, and the
 * capstone evidence checklist lives under the exact key `dlcap`. Both travel: the checklist decides
 * certificate eligibility, so leaving it local-only would lose a pass on another device. NumPy's
 * `nmod:` / `nans:` / `ntick:` / `ncap` and ML's `mmod:` / `mcap` keys are deliberately excluded, so
 * the three courses cannot overwrite or impersonate each other. The server and SQL validator enforce
 * the same allowlist.
 */
export const DL_SYNC_PREFIX = 'dmod:' as const;
export const DL_SYNC_EXACT = [D_CAPSTONE_KEY] as const;

/** 64 KB is generous for 260 section records and small enough to reject a runaway body. */
export const DL_SYNC_MAX_BYTES = 64 * 1024;

/** The most a written value may occupy on the wire, if a record ever carries one. */
export const DL_SYNC_MAX_TEXT = 20_000;

export type DlSyncPayload = Record<string, Attempt>;

export function isDlSyncKey(key: string): boolean {
  return (DL_SYNC_EXACT as readonly string[]).includes(key) || key.startsWith(DL_SYNC_PREFIX);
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

/** Only the Deep Learning section family, and only values that are real records. */
export function collectDlProgress(attempts: Record<string, Attempt>): DlSyncPayload {
  const out: DlSyncPayload = {};
  for (const [key, value] of Object.entries(attempts || {})) {
    if (!isDlSyncKey(key) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    const trimmed: Attempt = { ...value };
    if (typeof trimmed.answer === 'string') trimmed.answer = trimmed.answer.slice(0, DL_SYNC_MAX_TEXT);
    out[key] = trimmed;
  }
  return out;
}

/**
 * Local first, remote as a gap filler. A section recorded on this device is never overwritten by an
 * older copy from another one, and a section opened elsewhere still appears here. Both sides are
 * filtered to `dmod:` / `dlcap` before merging, so a malformed response cannot inject another key
 * family.
 */
export function mergeDlProgress(
  local: DlSyncPayload, remote: DlSyncPayload | null | undefined,
): { payload: DlSyncPayload; added: string[]; kept: number } {
  const safe = (source: DlSyncPayload | null | undefined): DlSyncPayload => {
    const out: DlSyncPayload = {};
    for (const [key, value] of Object.entries(source || {})) {
      if (isDlSyncKey(key) && value && typeof value === 'object' && !Array.isArray(value)) out[key] = value;
    }
    return out;
  };
  const localSafe = safe(local);
  const remoteSafe = safe(remote);
  const payload: DlSyncPayload = { ...remoteSafe, ...localSafe };
  const mergedCapstone = mergeCapstone(localSafe[D_CAPSTONE_KEY], remoteSafe[D_CAPSTONE_KEY]);
  if (mergedCapstone) payload[D_CAPSTONE_KEY] = mergedCapstone;
  const added = Object.keys(remoteSafe).filter((key) => !(key in localSafe));
  // When both sides have a checklist, the union can add a row without adding a new key. Mark it so
  // the page applies the merged payload instead of leaving the local state untouched.
  if (capstoneCriteria(remoteSafe[D_CAPSTONE_KEY]).some(
    (criterion) => !capstoneCriteria(localSafe[D_CAPSTONE_KEY]).includes(criterion),
  ) && !added.includes(D_CAPSTONE_KEY)) {
    added.push(D_CAPSTONE_KEY);
  }
  return { payload, added, kept: Object.keys(localSafe).length };
}

export function dlPayloadBytes(payload: DlSyncPayload): number {
  return JSON.stringify(payload).length;
}

/** Shape plus budget check, used by the client before sending and mirrored by the server. */
export function isValidDlPayload(value: unknown): value is DlSyncPayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > 600) return false;
  for (const [key, attempt] of entries) {
    if (!isDlSyncKey(key)) return false;
    if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) return false;
    const answer = (attempt as { answer?: unknown }).answer;
    if (answer !== undefined && (typeof answer !== 'string' || answer.length > DL_SYNC_MAX_TEXT)) return false;
  }
  return dlPayloadBytes(value as DlSyncPayload) <= DL_SYNC_MAX_BYTES;
}

/**
 * Direct-Supabase schema gaps, separated from a network/auth failure.
 *
 * A static deployment reads `dl_per_course` and calls `save_my_dl_progress` without the account API.
 * PostgREST reports a missing column as 42703/PGRST204 and a missing function as PGRST202/42883.
 * Those mean the migration has not been applied, which is different from "this deployment has no
 * account API" and must not be shown to the learner as the same state.
 */
export type DlSchemaGap = 'column' | 'rpc';

export function dlSchemaGap(
  error: { code?: string | null; message?: string | null } | null | undefined,
): DlSchemaGap | null {
  const code = String(error?.code ?? '');
  const message = String(error?.message ?? '');
  if (code === '42703' || code === 'PGRST204') return 'column';
  if (code === 'PGRST202' || code === '42883') return 'rpc';
  if (/column .*dl_per_course.*(?:does not exist|schema cache)/i.test(message)) return 'column';
  if (/(?:function|rpc).*save_my_dl_progress.*(?:does not exist|schema cache)/i.test(message)) return 'rpc';
  return null;
}

/** The sync chip's three local outcomes; kept pure so the distinction is testable. */
export type DlSyncStatus = 'local' | 'rejected' | 'migration';

export function dlSyncStatus(
  reason: 'signed-out' | 'unavailable' | 'rejected' | 'invalid' | 'migration',
): DlSyncStatus {
  if (reason === 'migration') return 'migration';
  if (reason === 'rejected' || reason === 'invalid') return 'rejected';
  return 'local';
}

/** A short summary for the sync chip, so the learner is never told "saved" without a number. */
export function dlSyncSummary(payload: DlSyncPayload): string {
  const sections = Object.keys(payload).filter((key) => key.startsWith(DL_SYNC_PREFIX)).length;
  const capstone = D_CAPSTONE_KEY in payload ? ' · capstone' : '';
  return `${sections} section${sections === 1 ? '' : 's'}${capstone}`;
}
