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

/** Which record was written last. The store stamps every attempt with `ts`. */
function newerRecord(localRecord: Attempt | undefined, remoteRecord: Attempt | undefined): 'local' | 'remote' {
  const localTs = typeof localRecord?.ts === 'number' ? localRecord.ts : -Infinity;
  const remoteTs = typeof remoteRecord?.ts === 'number' ? remoteRecord.ts : -Infinity;
  return remoteTs > localTs ? 'remote' : 'local';
}

/**
 * Section records are merged field-wise, not replaced wholesale.
 *
 * A section opened on this device can carry an answer but no completion; blindly preferring the
 * local copy would erase a `done: true` recorded elsewhere. Completion is monotonic across devices,
 * `tries` keeps the larger count, and the newer timestamp decides the remaining fields (answer,
 * score). Equal or missing timestamps keep the local copy, so an offline device never loses what it
 * just wrote.
 */
function mergeSection(localRecord: Attempt | undefined, remoteRecord: Attempt | undefined): Attempt | undefined {
  if (!localRecord) return remoteRecord;
  if (!remoteRecord) return localRecord;
  const newer = newerRecord(localRecord, remoteRecord) === 'remote' ? remoteRecord : localRecord;
  const older = newer === localRecord ? remoteRecord : localRecord;
  const merged: Attempt = { ...older, ...newer };
  if (localRecord.done === true || remoteRecord.done === true) merged.done = true;
  const localTries = typeof localRecord.tries === 'number' ? localRecord.tries : 0;
  const remoteTries = typeof remoteRecord.tries === 'number' ? remoteRecord.tries : 0;
  if (localTries || remoteTries) merged.tries = Math.max(localTries, remoteTries);
  if (typeof localRecord.ts === 'number' || typeof remoteRecord.ts === 'number') {
    merged.ts = Math.max(localRecord.ts ?? -Infinity, remoteRecord.ts ?? -Infinity);
  }
  return merged;
}

/**
 * Two devices can tick different rubric rows. The certificate needs the rubric total, so the merge is
 * the union of criteria — never "last writer wins" — while the newer record supplies the other fields.
 */
function mergeCapstone(localRecord: Attempt | undefined, remoteRecord: Attempt | undefined): Attempt | undefined {
  if (!localRecord && !remoteRecord) return undefined;
  const newer = newerRecord(localRecord, remoteRecord) === 'remote' ? remoteRecord : localRecord;
  const older = newer === localRecord ? remoteRecord : localRecord;
  const criteria = [...new Set([
    ...capstoneCriteria(localRecord),
    ...capstoneCriteria(remoteRecord),
  ])];
  return {
    ...(older ?? {}),
    ...(newer ?? {}),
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
 * Merge this device's records with the account's.
 *
 * Section records merge field-wise (see `mergeSection`): the newer timestamp wins, completion is
 * never lost, and `llm:last` prefers the newer resume pointer. `llmcap` unions its rubric ticks.
 * Both sides are filtered to the LLM family first, so a malformed response cannot inject another
 * course's keys. `changed` lists every key whose merged value differs from what is already local —
 * including a value both sides had — because the page only patches those keys into the store.
 */
export function mergeLlmProgress(
  local: LlmSyncPayload, remote: LlmSyncPayload | null | undefined,
): { payload: LlmSyncPayload; changed: string[] } {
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
  for (const key of Object.keys(payload)) {
    if (key === L_CAPSTONE_KEY || key === L_LAST_KEY) continue;
    const merged = mergeSection(localSafe[key], remoteSafe[key]);
    if (merged) payload[key] = merged;
  }
  const mergedCapstone = mergeCapstone(localSafe[L_CAPSTONE_KEY], remoteSafe[L_CAPSTONE_KEY]);
  if (mergedCapstone) payload[L_CAPSTONE_KEY] = mergedCapstone;
  if (localSafe[L_LAST_KEY] || remoteSafe[L_LAST_KEY]) {
    payload[L_LAST_KEY] = mergeSection(localSafe[L_LAST_KEY], remoteSafe[L_LAST_KEY]) as Attempt;
  }
  const changed = Object.keys(payload).filter(
    (key) => JSON.stringify(localSafe[key]) !== JSON.stringify(payload[key]),
  );
  return { payload, changed };
}

/**
 * UTF-8 bytes, not JavaScript string length.
 *
 * The SQL validator measures `octet_length(payload::text)`. A payload full of non-ASCII text can
 * fit in 64,000 UTF-16 units and still exceed 64 KB on the wire, so the client and server must
 * measure the same thing the database does.
 */
export function llmPayloadBytes(payload: LlmSyncPayload): number {
  const text = JSON.stringify(payload);
  return typeof TextEncoder === 'undefined' ? text.length : new TextEncoder().encode(text).length;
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
