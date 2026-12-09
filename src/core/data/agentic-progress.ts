import { apiJson, loadOwnAgenticProgress, saveOwnAgenticProgress } from '../auth/client';
import { isValidAgenticPayload, type AgenticSyncPayload } from '../learning/agentic-sync';

/**
 * The Agentic AI course's account sync.
 *
 * It rides the existing account API (`/api/agentic/progress`) rather than a second transport, and
 * every failure is a named outcome instead of an exception: a static deployment has no API, a
 * signed-out learner has no token, a payload the server rejects is a bug, and an unapplied
 * migration has no `agentic_per_course` column or `save_my_agentic_progress` RPC. The course keeps
 * working locally in every case; only the status chip changes, and the migration case is not
 * mislabeled as "no API".
 */
export type AgenticSyncState =
  | { ok: true; payload: AgenticSyncPayload }
  | { ok: false; reason: 'signed-out' | 'unavailable' | 'rejected' | 'invalid' | 'migration' };

/**
 * Load order: the account API when the deployment runs one, then the caller's own
 * `progress_snapshots.agentic_per_course` column. The second path is what makes a static
 * deployment sync; it is the same row the counters use, read through the existing identity-bound
 * SELECT policy.
 */
export async function loadAgenticProgress(): Promise<AgenticSyncState> {
  const result = await apiJson<{ payload?: unknown }>('/api/agentic/progress', { action: 'load' }, { timeoutMs: 8000 });
  if (!result.ok) {
    if (result.status === 401) return { ok: false, reason: 'signed-out' };
    const direct = await loadOwnAgenticProgress();
    if (!direct.ok) {
      return { ok: false, reason: direct.reason === 'missing-schema' ? 'migration' : 'unavailable' };
    }
    if (!isValidAgenticPayload(direct.payload)) return { ok: false, reason: 'invalid' };
    return { ok: true, payload: direct.payload };
  }
  const payload = result.data?.payload;
  if (payload === undefined) return { ok: true, payload: {} };
  if (!isValidAgenticPayload(payload)) return { ok: false, reason: 'invalid' };
  return { ok: true, payload };
}

export async function saveAgenticProgress(payload: AgenticSyncPayload): Promise<
  { ok: true; saved: number } | { ok: false; reason: 'signed-out' | 'unavailable' | 'rejected' | 'migration' }
> {
  if (!isValidAgenticPayload(payload)) return { ok: false, reason: 'rejected' };
  const result = await apiJson<{ saved?: number }>(
    '/api/agentic/progress',
    { action: 'save', payload },
    { timeoutMs: 8000 },
  );
  if (!result.ok) {
    if (result.status === 401) return { ok: false, reason: 'signed-out' };
    if (result.status === 413 || result.status === 400) return { ok: false, reason: 'rejected' };
    // No account API (static hosting): write the Agentic column through its own RPC, which never
    // touches XP, the resume position or another course's payload.
    const direct = await saveOwnAgenticProgress(payload);
    if (direct.ok) return { ok: true, saved: Object.keys(payload).length };
    if (direct.reason === 'missing-schema') return { ok: false, reason: 'migration' };
    if (direct.reason === 'rejected') return { ok: false, reason: 'rejected' };
    return { ok: false, reason: 'unavailable' };
  }
  return { ok: true, saved: Number(result.data?.saved ?? 0) };
}
