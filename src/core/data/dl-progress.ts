import { apiJson, loadOwnDlProgress, saveOwnDlProgress } from '../auth/client';
import { isValidDlPayload, type DlSyncPayload } from '../learning/dl-sync';

/**
 * The Deep Learning course's account sync.
 *
 * It rides the existing account API (`/api/dl/progress`) rather than a second transport, and every
 * failure is a named outcome instead of an exception: a static deployment has no API, a signed-out
 * learner has no token, and a payload the server rejects is a bug. The course keeps working locally
 * in all three cases; only the status chip changes.
 */
export type DlSyncState =
  | { ok: true; payload: DlSyncPayload }
  | { ok: false; reason: 'signed-out' | 'unavailable' | 'rejected' | 'invalid' };

/**
 * Load order: the account API when the deployment runs one, then the caller's own
 * `progress_snapshots.dl_per_course` column. The second path is what makes a static deployment sync;
 * it is the same row the counters use, read through the existing identity-bound SELECT policy.
 */
export async function loadDlProgress(): Promise<DlSyncState> {
  const result = await apiJson<{ payload?: unknown }>('/api/dl/progress', { action: 'load' }, { timeoutMs: 8000 });
  if (!result.ok) {
    if (result.status === 401) return { ok: false, reason: 'signed-out' };
    const direct = await loadOwnDlProgress();
    if (direct === null) return { ok: false, reason: 'unavailable' };
    if (!isValidDlPayload(direct)) return { ok: false, reason: 'invalid' };
    return { ok: true, payload: direct };
  }
  const payload = result.data?.payload;
  if (payload === undefined) return { ok: true, payload: {} };
  if (!isValidDlPayload(payload)) return { ok: false, reason: 'invalid' };
  return { ok: true, payload };
}

export async function saveDlProgress(payload: DlSyncPayload): Promise<
  { ok: true; saved: number } | { ok: false; reason: 'signed-out' | 'unavailable' | 'rejected' }
> {
  const result = await apiJson<{ saved?: number }>(
    '/api/dl/progress',
    { action: 'save', payload },
    { timeoutMs: 8000 },
  );
  if (!result.ok) {
    if (result.status === 401) return { ok: false, reason: 'signed-out' };
    if (result.status === 413 || result.status === 400) return { ok: false, reason: 'rejected' };
    // No account API (static hosting): write the Deep Learning column through its own RPC, which
    // never touches XP, the resume position, NumPy's `per_course` or ML's `ml_per_course`.
    if (await saveOwnDlProgress(payload)) return { ok: true, saved: Object.keys(payload).length };
    return { ok: false, reason: 'unavailable' };
  }
  return { ok: true, saved: Number(result.data?.saved ?? 0) };
}
