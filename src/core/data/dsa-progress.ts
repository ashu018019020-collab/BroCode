import { apiJson, loadOwnDsaProgress, saveOwnDsaProgress } from '../auth/client';
import { isValidDsaPayload, type DsaSyncPayload } from '../learning/dsa-sync';

/**
 * The DSA course's account sync.
 *
 * It rides the existing account API (`/api/dsa/progress`) rather than a second transport, and every
 * failure is a named outcome instead of an exception: a static deployment has no API, a signed-out
 * learner has no token, a payload the server rejects is a bug, and an unapplied migration has no
 * `dsa_per_course` column or `save_my_dsa_progress` RPC. The course keeps working locally in every
 * case; only the status chip changes, and the migration case is not mislabeled as "no API".
 */
export type DsaSyncState =
  | { ok: true; payload: DsaSyncPayload }
  | { ok: false; reason: 'signed-out' | 'unavailable' | 'rejected' | 'invalid' | 'migration' };

/**
 * Load order: the account API when the deployment runs one, then the caller's own
 * `progress_snapshots.dsa_per_course` column. The second path is what makes a static deployment sync;
 * it is the same row the counters use, read through the existing identity-bound SELECT policy.
 */
export async function loadDsaProgress(): Promise<DsaSyncState> {
  const result = await apiJson<{ payload?: unknown }>('/api/dsa/progress', { action: 'load' }, { timeoutMs: 8000 });
  if (!result.ok) {
    if (result.status === 401) return { ok: false, reason: 'signed-out' };
    const direct = await loadOwnDsaProgress();
    if (!direct.ok) {
      return { ok: false, reason: direct.reason === 'missing-schema' ? 'migration' : 'unavailable' };
    }
    if (!isValidDsaPayload(direct.payload)) return { ok: false, reason: 'invalid' };
    return { ok: true, payload: direct.payload };
  }
  const payload = result.data?.payload;
  if (payload === undefined) return { ok: true, payload: {} };
  if (!isValidDsaPayload(payload)) return { ok: false, reason: 'invalid' };
  return { ok: true, payload };
}

export async function saveDsaProgress(payload: DsaSyncPayload): Promise<
  { ok: true; saved: number } | { ok: false; reason: 'signed-out' | 'unavailable' | 'rejected' | 'migration' }
> {
  const result = await apiJson<{ saved?: number }>(
    '/api/dsa/progress',
    { action: 'save', payload },
    { timeoutMs: 8000 },
  );
  if (!result.ok) {
    if (result.status === 401) return { ok: false, reason: 'signed-out' };
    if (result.status === 413 || result.status === 400) return { ok: false, reason: 'rejected' };
    // No account API (static hosting): write the DSA column through its own RPC, which never touches
    // XP, the resume position, or another course's per-course payload.
    const direct = await saveOwnDsaProgress(payload);
    if (direct.ok) return { ok: true, saved: Object.keys(payload).length };
    if (direct.reason === 'missing-schema') return { ok: false, reason: 'migration' };
    if (direct.reason === 'rejected') return { ok: false, reason: 'rejected' };
    return { ok: false, reason: 'unavailable' };
  }
  return { ok: true, saved: Number(result.data?.saved ?? 0) };
}
