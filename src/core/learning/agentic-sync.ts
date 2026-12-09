import type { Attempt } from '../../types';
import { AGENTIC_CODE_PREFIX } from '../platform/keys';
import { A_CAPSTONE_KEY, A_LAST_KEY } from './agenticcourse';

/**
 * WHAT TRAVELS BETWEEN DEVICES FOR THE AGENTIC AI COURSE.
 *
 * The Agentic workspace writes section records under `amod:<module>:<section>`, the capstone
 * checklist under `agentcap`, the resume pointer under `agent:last`, and each runnable topic's
 * working copy under `code:agentic-ai:<module>:<entry>`.
 *
 * All four travel, because a device change must restore the course AND the code the learner was
 * editing. NumPy's `nmod:`, ML's `mmod:`, Deep Learning's `dmod:`, DSA's `dsamod:` and LLMs'
 * `lmod:` families are excluded. The server and SQL validator enforce the same allowlist, so one
 * course's save can never overwrite or impersonate another's.
 */
export const AGENTIC_SYNC_PREFIX = 'amod:' as const;
export const AGENTIC_SYNC_CODE_PREFIX = AGENTIC_CODE_PREFIX;
export const AGENTIC_SYNC_EXACT = [A_CAPSTONE_KEY, A_LAST_KEY] as const;

/**
 * Saved code makes this payload larger than the other courses' records. The course has 160
 * section records and 448 executable cells; 512 KB holds the whole course with headroom while
 * still rejecting a runaway body.
 */
export const AGENTIC_SYNC_MAX_BYTES = 512 * 1024;
/** The most a single saved answer or code cell may occupy on the wire. */
export const AGENTIC_SYNC_MAX_TEXT = 20_000;
/** 160 sections and up to 448 executable cells, plus the checklist and resume pointer. */
export const AGENTIC_SYNC_MAX_RECORDS = 800;

export type AgenticSyncPayload = Record<string, Attempt>;

export function isAgenticSyncKey(key: string): boolean {
  return (AGENTIC_SYNC_EXACT as readonly string[]).includes(key)
    || key.startsWith(AGENTIC_SYNC_PREFIX)
    || key.startsWith(AGENTIC_SYNC_CODE_PREFIX);
}

function isCodeKey(key: string): boolean {
  return key.startsWith(AGENTIC_SYNC_CODE_PREFIX);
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
 * Section and code records are merged field-wise, not replaced wholesale.
 *
 * A section opened on this device can carry an answer but no completion; blindly preferring the
 * local copy would erase a `done: true` recorded elsewhere. Completion is monotonic across devices,
 * `tries` keeps the larger count, and the newer timestamp decides the remaining fields (answer,
 * score, saved code). Equal or missing timestamps keep the local copy, so an offline device never
 * loses what it just wrote.
 */
function mergeRecord(localRecord: Attempt | undefined, remoteRecord: Attempt | undefined): Attempt | undefined {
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
 * Two devices can tick different rubric rows. The certificate needs the rubric total, so the merge
 * is the union of criteria — never "last writer wins" — while the newer record supplies the other
 * fields.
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

/**
 * Only the Agentic key family, and only values that are real records.
 *
 * A code cell over the per-record limit is skipped rather than truncated: half a program is not a
 * working copy. The local editor keeps it, and the learner can shorten it to sync it.
 */
export function collectAgenticProgress(attempts: Record<string, Attempt>): AgenticSyncPayload {
  const out: AgenticSyncPayload = {};
  for (const [key, value] of Object.entries(attempts || {})) {
    if (!isAgenticSyncKey(key) || !value || typeof value !== 'object' || Array.isArray(value)) continue;
    const trimmed: Attempt = { ...value };
    if (typeof trimmed.answer === 'string') {
      if (isCodeKey(key) && trimmed.answer.length > AGENTIC_SYNC_MAX_TEXT) continue;
      trimmed.answer = trimmed.answer.slice(0, AGENTIC_SYNC_MAX_TEXT);
    }
    out[key] = trimmed;
  }
  return out;
}

/**
 * Merge this device's records with the account's.
 *
 * Section and code records merge field-wise (see `mergeRecord`): the newer timestamp wins,
 * completion is never lost, and `agent:last` prefers the newer resume pointer. `agentcap` unions
 * its rubric ticks. Both sides are filtered to the Agentic family first, so a malformed response
 * cannot inject another course's keys. `changed` lists every key whose merged value differs from
 * what is already local — including a value both sides had — because the page only patches those
 * keys into the store.
 */
export function mergeAgenticProgress(
  local: AgenticSyncPayload, remote: AgenticSyncPayload | null | undefined,
): { payload: AgenticSyncPayload; changed: string[] } {
  const safe = (source: AgenticSyncPayload | null | undefined): AgenticSyncPayload => {
    const out: AgenticSyncPayload = {};
    for (const [key, value] of Object.entries(source || {})) {
      if (isAgenticSyncKey(key) && value && typeof value === 'object' && !Array.isArray(value)) out[key] = value;
    }
    return out;
  };
  const localSafe = safe(local);
  const remoteSafe = safe(remote);
  const payload: AgenticSyncPayload = { ...remoteSafe, ...localSafe };
  for (const key of Object.keys(payload)) {
    if (key === A_CAPSTONE_KEY || key === A_LAST_KEY) continue;
    const merged = mergeRecord(localSafe[key], remoteSafe[key]);
    if (merged) payload[key] = merged;
  }
  const mergedCapstone = mergeCapstone(localSafe[A_CAPSTONE_KEY], remoteSafe[A_CAPSTONE_KEY]);
  if (mergedCapstone) payload[A_CAPSTONE_KEY] = mergedCapstone;
  if (localSafe[A_LAST_KEY] || remoteSafe[A_LAST_KEY]) {
    payload[A_LAST_KEY] = mergeRecord(localSafe[A_LAST_KEY], remoteSafe[A_LAST_KEY]) as Attempt;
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
 * fit in 512,000 UTF-16 units and still exceed 512 KB on the wire, so the client and server must
 * measure the same thing the database does.
 */
export function agenticPayloadBytes(payload: AgenticSyncPayload): number {
  const text = JSON.stringify(payload);
  return typeof TextEncoder === 'undefined' ? text.length : new TextEncoder().encode(text).length;
}

/** Shape plus budget check, used by the client before sending and mirrored by the server. */
export function isValidAgenticPayload(value: unknown): value is AgenticSyncPayload {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > AGENTIC_SYNC_MAX_RECORDS) return false;
  for (const [key, attempt] of entries) {
    if (!isAgenticSyncKey(key)) return false;
    if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) return false;
    const answer = (attempt as { answer?: unknown }).answer;
    if (answer !== undefined && (typeof answer !== 'string' || answer.length > AGENTIC_SYNC_MAX_TEXT)) return false;
  }
  return agenticPayloadBytes(value as AgenticSyncPayload) <= AGENTIC_SYNC_MAX_BYTES;
}

/**
 * Direct-Supabase schema gaps, separated from a network/auth failure.
 *
 * A static deployment reads `agentic_per_course` and calls `save_my_agentic_progress` without the
 * account API. PostgREST reports a missing column as 42703/PGRST204 and a missing function as
 * PGRST202/42883. Those mean the migration has not been applied, which is different from "this
 * deployment has no account API" and must not be shown to the learner as the same state.
 */
export type AgenticSchemaGap = 'column' | 'rpc';

export function agenticSchemaGap(
  error: { code?: string | null; message?: string | null } | null | undefined,
): AgenticSchemaGap | null {
  const code = String(error?.code ?? '');
  const message = String(error?.message ?? '');
  if (code === '42703' || code === 'PGRST204') return 'column';
  if (code === 'PGRST202' || code === '42883') return 'rpc';
  if (/column .*agentic_per_course.*(?:does not exist|schema cache)/i.test(message)) return 'column';
  if (/(?:function|rpc).*save_my_agentic_progress.*(?:does not exist|schema cache)/i.test(message)) return 'rpc';
  return null;
}

/** The sync chip's three local outcomes; kept pure so the distinction is testable. */
export type AgenticSyncStatus = 'local' | 'rejected' | 'migration';

export function agenticSyncStatus(
  reason: 'signed-out' | 'unavailable' | 'rejected' | 'invalid' | 'migration',
): AgenticSyncStatus {
  if (reason === 'migration') return 'migration';
  if (reason === 'rejected' || reason === 'invalid') return 'rejected';
  return 'local';
}

/** A short summary for the sync chip, so the learner is never told "saved" without a number. */
export function agenticSyncSummary(payload: AgenticSyncPayload): string {
  const sections = Object.keys(payload).filter((key) => key.startsWith(AGENTIC_SYNC_PREFIX)).length;
  const code = Object.keys(payload).filter(isCodeKey).length;
  const capstone = A_CAPSTONE_KEY in payload ? ' · capstone' : '';
  const resume = A_LAST_KEY in payload ? ' · resume' : '';
  return `${sections} section${sections === 1 ? '' : 's'} · ${code} code cell${code === 1 ? '' : 's'}${capstone}${resume}`;
}
