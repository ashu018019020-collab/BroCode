import type { Attempt } from '../../types';
import { L_CAPSTONE_KEY, L_LAST_KEY } from './llmcourse';

/**
 * WHAT TRAVELS BETWEEN DEVICES FOR THE LLM COURSE.
 *
 * The LLM workspace writes its section records under `lmod:<module>:<section>`, the capstone
 * evidence checklist lives under `llmcap`, and the resume pointer under `llm:last`. All three travel:
 * the checklist decides certificate eligibility and the pointer lets another device continue where
 * this one stopped. NumPy's `nmod:` / `nans:` / `ntick:` / `ncap`, ML's `mmod:` / `mcap`, Deep
 * Learning's `dmod:` / `dlcap` and DSA's `dsamod:` / `dsacap` are deliberately excluded, so the five
 * courses cannot overwrite or impersonate each other. The server and SQL validator enforce the same
 * allowlist.
 */
export const LLM_SYNC_PREFIX = 'lmod:' as const;
export const LLM_SYNC_EXACT = [L_CAPSTONE_KEY, L_LAST_KEY] as const;

/** 64 KB is generous for 240 section records and small enough to reject a runaway body. */
export const LLM_SYNC_MAX_BYTES = 64 * 1024;

/** The most a written value may occupy on the wire, if a record ever carries one. */
export const LLM_SYNC_MAX_TEXT = 20_000;

export type LlmSyncPayload = Record<string, Attempt>;

export function isLlmSyncKey(key: string): boolean {
  return (LLM_SYNC_EXACT as readonly string[]).includes(key) || key.startsWith(LLM_SYNC_PREFIX);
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

/** Only the LLM key family, and only values that are real records. */
export function collectLlmProgress(attempts: Record<string, Attempt>): LlmSyncPayload {
  const out: LlmSyncPayload = {};
  for (const [key, value] of Object.entries(attempts || {})) {
    if (!isLlmSyncKey(key) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    const trimmed: Attempt = { ...value };
    if (typeof trimmed.answer === 'string') trimmed.answer = trimmed.answer.slice(0, LLM_SYNC_MAX_TEXT);
    out[key] = trimmed;
  }
  return out;
}

/**
 * Local first, remote as a gap filler. A section recorded on this device is never overwritten by an
 * older copy from another one, and a section opened elsewhere still appears here. `llm:last` follows
 * the same rule: the device the learner is using now is the freshest resume position. Both sides are
 * filtered to the LLM family before merging, so a malformed response cannot inject another key family.
 */
export function mergeLlmProgress(
  local: LlmSyncPayload, remote: LlmSyncPayload | null | undefined,
): { payload: LlmSyncPayload; added: string[]; kept: number } {
  const safe = (source: LlmSyncPayload | null | undefined): LlmSyncPayload => {
    const out: LlmSyncPayload = {};
    for (const [key, value] of Object.entries(source || {})) {
      if (isLlmSyncKey(key) && value && typeof value === 'object' && !Array.isArray(value)) out[key] = value;
    }
    return out;
  };
  const localSafe = safe(local);
  const remoteSafe = safe(remote);
  const payload: LlmSyncPayload = { ...remoteSafe, ...localSafe };
  const mergedCapstone = mergeCapstone(localSafe[L_CAPSTONE_KEY], remoteSafe[L_CAPSTONE_KEY]);
  if (mergedCapstone) payload[L_CAPSTONE_KEY] = mergedCapstone;
  const added = Object.keys(remoteSafe).filter((key) => !(key in localSafe));
  // When both sides have a checklist, the union can add a row without adding a new key. Mark it so
  // the page applies the merged payload instead of leaving the local state untouched.
  if (capstoneCriteria(remoteSafe[L_CAPSTONE_KEY]).some(
    (criterion) => !capstoneCriteria(localSafe[L_CAPSTONE_KEY]).includes(criterion),
  ) && !added.includes(L_CAPSTONE_KEY)) {
    added.push(L_CAPSTONE_KEY);
  }
  return { payload, added, kept: Object.keys(localSafe).length };
}

export function llmPayloadBytes(payload: LlmSyncPayload): number {
  return JSON.stringify(payload).length;
}

/** Shape plus budget check, used by the client before sending and mirrored by the server. */
export function isValidLlmPayload(value: unknown): value is LlmSyncPayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > 600) return false;
  for (const [key, attempt] of entries) {
    if (!isLlmSyncKey(key)) return false;
    if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) return false;
    const answer = (attempt as { answer?: unknown }).answer;
    if (answer !== undefined && (typeof answer !== 'string' || answer.length > LLM_SYNC_MAX_TEXT)) return false;
  }
  return llmPayloadBytes(value as LlmSyncPayload) <= LLM_SYNC_MAX_BYTES;
}

/**
 * Direct-Supabase schema gaps, separated from a network/auth failure.
 *
 * A static deployment reads `llm_per_course` and calls `save_my_llm_progress` without the account
 * API. PostgREST reports a missing column as 42703/PGRST204 and a missing function as PGRST202/42883.
 * Those mean the migration has not been applied, which is different from "this deployment has no
 * account API" and must not be shown to the learner as the same state.
 */
export type LlmSchemaGap = 'column' | 'rpc';

export function llmSchemaGap(
  error: { code?: string | null; message?: string | null } | null | undefined,
): LlmSchemaGap | null {
  const code = String(error?.code ?? '');
  const message = String(error?.message ?? '');
  if (code === '42703' || code === 'PGRST204') return 'column';
  if (code === 'PGRST202' || code === '42883') return 'rpc';
  if (/column .*llm_per_course.*(?:does not exist|schema cache)/i.test(message)) return 'column';
  if (/(?:function|rpc).*save_my_llm_progress.*(?:does not exist|schema cache)/i.test(message)) return 'rpc';
  return null;
}

/** The sync chip's three local outcomes; kept pure so the distinction is testable. */
export type LlmSyncStatus = 'local' | 'rejected' | 'migration';

export function llmSyncStatus(
  reason: 'signed-out' | 'unavailable' | 'rejected' | 'invalid' | 'migration',
): LlmSyncStatus {
  if (reason === 'migration') return 'migration';
  if (reason === 'rejected' || reason === 'invalid') return 'rejected';
  return 'local';
}

/** A short summary for the sync chip, so the learner is never told "saved" without a number. */
export function llmSyncSummary(payload: LlmSyncPayload): string {
  const sections = Object.keys(payload).filter((key) => key.startsWith(LLM_SYNC_PREFIX)).length;
  const capstone = L_CAPSTONE_KEY in payload ? ' · capstone' : '';
  const resume = L_LAST_KEY in payload ? ' · resume' : '';
  return `${sections} section${sections === 1 ? '' : 's'}${capstone}${resume}`;
}
