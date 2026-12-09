import { createClient, type Session, type SupabaseClient } from '@supabase/supabase-js';
import { SERVICE_UNAVAILABLE_COPY } from './messages';
import { PUBLIC_SUPABASE_CONFIG } from './public-config';
import type { ProgressSummary } from './progress';
import type { NumpySyncPayload } from '../learning/numpy-sync';
import type { MlSyncPayload } from '../learning/ml-sync';
import { dlSchemaGap, type DlSyncPayload } from '../learning/dl-sync';
import { dsaSchemaGap, type DsaSyncPayload } from '../learning/dsa-sync';
import { llmSchemaGap, type LlmSyncPayload } from '../learning/llm-sync';
import { agenticSchemaGap, type AgenticSyncPayload } from '../learning/agentic-sync';
import { accountApiMissingAtBoot, currentHostname, normalizeAccountApiMode } from './account-api';

/**
 * Set the first time this host answers an account route with its HTML 404 — "no API here".
 *
 * The account API is OPTIONAL: it is the Node server in `server/`, not part of the static build.
 * Without this flag a static deployment paid a doomed request before every progress save and lit
 * up the console on every presence heartbeat, when it already knows only the Supabase path exists.
 * One 404 is the answer; the rest of the session skips the API instead of probing it again.
 */
/*
 * Known static hosts take the Supabase path from the first call, so a deployment with no API never
 * requests `/api/auth/session` just to receive an HTML 404 and print a console error. The flag
 * keeps its old meaning: a 404 from an unknown host still flips it at runtime.
 */
let accountApiMissing = accountApiMissingAtBoot({
  hostname: currentHostname(),
  mode: normalizeAccountApiMode(
    (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.VITE_ACCOUNT_API,
  ),
});

/** True once this host has proved it serves no `/api` routes. */
export function accountApiIsMissing(): boolean {
  return accountApiMissing;
}

function accountApiMissingError(): Error {
  return new Error('No account API on this host — using the Supabase path.');
}

export type AccountRole = 'user' | 'admin';
export type AccountStatus = 'active' | 'disabled';
export type SignInProvider = 'email' | 'google' | 'github' | 'other';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: AccountRole;
  status: AccountStatus;
}

/**
 * The lesson position the account service remembers for this learner.
 *
 * It is a POSITION, not content: the section id and the stage name, validated on the server and
 * resolved against the live curriculum on the client before it can become a route.
 */
export interface ResumePosition {
  sectionId: string;
  stage: string;
}

/** A session restore always resolves BOTH halves: the account, and where to resume. */
export interface SessionResolution {
  user: AuthUser;
  resume: ResumePosition | null;
}

export interface UserProgress extends ProgressSummary {
  updatedAt: string;
}

export interface ManagedUser extends AuthUser {
  createdAt: string;
  lastSignInAt: string | null;
  lastSeenAt: string | null;
  online: boolean;
  progress: UserProgress | null;
}

export interface AdminUserResult {
  users: ManagedUser[];
  recentSignIns: {
    id: number;
    email: string;
    name: string;
    provider: SignInProvider;
    signedInAt: string;
  }[];
  summary: {
    total: number;
    online: number;
    active30Days: number;
  };
}

export interface RegistrationResult {
  user: AuthUser | null;
  emailConfirmationRequired: boolean;
}

/**
 * The short-lived credential for the optional OpenAI Realtime voice.
 *
 * `clientSecret` is an EPHEMERAL token minted by the server — never the permanent API key. It is
 * used once, in memory, to negotiate one WebRTC call; it is never written to localStorage or a log.
 */
export interface RealtimeVoiceSession {
  clientSecret: string;
  expiresAt: number;
  model: string;
  voice: string;
  maxSessionSeconds: number;
}

/*
 * Typed as `SupabaseClient` (the SDK's default generics), NOT `ReturnType<typeof createClient>`:
 * the latter instantiates the Database parameter with `unknown`, which turns PostgREST calls
 * (`.from(...)`, `.rpc(...)`) into `never`. No Database types are generated for this project, so the
 * SDK default — an untyped schema — is exactly right.
 */
let client: SupabaseClient | undefined;

/**
 * A template value, not a credential: `.env.example` uses `https://your-project.supabase.co` and
 * `your-supabase-publishable-key`, and a deployment that copied the file without editing it must be
 * treated as UNCONFIGURED rather than handed to `createClient`, which would fail on every request
 * with a confusing network error instead.
 */
const PLACEHOLDER_RE = /your-project|your-supabase|changeme|replace-me|<[^>]+>/i;

/**
 * The browser-side Supabase config, or `null` when this build has none. Pure and exported so the
 * one place that decides "is the account service configured" is testable and shared by the client
 * and the provider-availability probe.
 *
 * Precedence: a real environment value first, then the committed PUBLIC fallback in production.
 * A placeholder copied from `.env.example` is treated as UNCONFIGURED in development rather than
 * silently connecting a developer to the production project; in production the public fallback is
 * exactly what keeps a missing hosting-dashboard variable from breaking every sign-in.
 */
export function browserSupabaseConfig(): { url: string; key: string } | null {
  const isUsable = (value: string | undefined): value is string =>
    typeof value === 'string' && value.trim().length > 0 && !PLACEHOLDER_RE.test(value);

  const url = import.meta.env.VITE_SUPABASE_URL?.trim();
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
  if (isUsable(url) && isUsable(key)) return { url, key };

  if (import.meta.env.PROD
    && isUsable(PUBLIC_SUPABASE_CONFIG.url)
    && isUsable(PUBLIC_SUPABASE_CONFIG.publishableKey)) {
    return { url: PUBLIC_SUPABASE_CONFIG.url, key: PUBLIC_SUPABASE_CONFIG.publishableKey };
  }
  return null;
}

/**
 * The account service is optional: the whole platform works without it. This throws the SAME
 * sentence a learner would see for any other service outage — the missing variable names are a note
 * for whoever built the app (in the console), never a message for whoever is using it.
 */
function unavailable(): Error {
  console.error(
    '[BroCode] The account service is not configured for this build. Set VITE_SUPABASE_URL and '
    + 'VITE_SUPABASE_PUBLISHABLE_KEY in the root .env file and restart the dev server or rebuild.',
  );
  return new Error(SERVICE_UNAVAILABLE_COPY);
}

export function getSupabaseClient(): SupabaseClient {
  if (client) return client;
  const config = browserSupabaseConfig();
  if (!config) throw unavailable();
  const { url, key } = config;
  client = createClient(url, key, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true,
      /* PKCE is required here: this app routes with the URL hash, and the implicit flow returns its
         tokens in that same fragment. PKCE returns `?code=…` in the query string instead, which
         supabase-js exchanges for a session on load. */
      flowType: 'pkce',
    },
  });
  return client;
}

function authError(error: { message: string }): Error {
  return new Error(error.message || 'Supabase authentication failed.');
}

/**
 * The URL this deployment is actually served from, WITH its path.
 *
 * `window.location.origin` alone is wrong for a project-path deployment (this repository's own
 * sitemap targets `https://<owner>.github.io/BroCode/`): a confirmation or recovery link sent back
 * to the origin root lands on a 404, and — because the app is a hash-routed SPA — looks like a
 * broken email verification. Resolving `.` against `document.baseURI` keeps the `/BroCode/` part
 * without having to hardcode it, and works unchanged at a domain root.
 */
export function appBaseUrl(): string {
  try {
    if (typeof document !== 'undefined' && document.baseURI) {
      const base = new URL('.', document.baseURI);
      if (base.protocol === 'https:' || base.protocol === 'http:') return base.href;
    }
  } catch (error) {
    console.error('[BroCode] Could not resolve the application base URL.', error);
  }
  return `${window.location.origin}${import.meta.env.BASE_URL ?? '/'}`;
}

/**
 * Normalize a resume position from the account API. Nothing here is trusted into a route: the
 * resume engine checks the section against the curriculum and the stage against `STAGES`.
 */
function resumePosition(value: unknown): ResumePosition | null {
  if (!value || typeof value !== 'object') return null;
  const { sectionId, stage } = value as { sectionId?: unknown; stage?: unknown };
  if (typeof sectionId !== 'string' || !sectionId || typeof stage !== 'string' || !stage) return null;
  return { sectionId, stage };
}

/**
 * The resume position returned by the last successful sign-in/session restore.
 *
 * It is handed to `AuthProvider` AFTER the store has switched to the account's namespace — the
 * position belongs in that account's state, not in whatever namespace was active during the
 * network call. A module-level hand-off keeps that ordering explicit instead of racing a state
 * update inside the client.
 */
let pendingResume: ResumePosition | null = null;

export function takeRemoteResume(): ResumePosition | null {
  const resume = pendingResume;
  pendingResume = null;
  return resume;
}

/**
 * One account request, with a deadline.
 *
 * Without a timeout a stalled `fetch` left `applySession` awaiting forever: `loading` never became
 * false, `RequireAuth` rendered its skeleton indefinitely, and every protected page looked blank.
 * Ten seconds is long enough for a cold API and short enough that a broken one resolves to the
 * session-claims fallback instead of an infinite spinner.
 */
async function request<T>(path: string, init: RequestInit = {}, session?: Session | null): Promise<T> {
  if (accountApiMissing) throw accountApiMissingError();
  let token = session?.access_token;
  if (!token) {
    const { data, error } = await getSupabaseClient().auth.getSession();
    if (error) throw authError(error);
    token = data.session?.access_token;
  }
  if (!token) throw new Error('Sign in to continue.');

  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body) headers.set('Content-Type', 'application/json');
  const signal = init.signal
    ?? (typeof AbortSignal !== 'undefined' && typeof AbortSignal.timeout === 'function'
      ? AbortSignal.timeout(10_000)
      : undefined);
  const response = await fetch(path, { ...init, headers, ...(signal ? { signal } : {}) });
  if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    // A 404 from a static host means "this deployment has no API", not "the API is broken".
    if (response.status === 404) accountApiMissing = true;
    throw new Error(`Account API returned HTTP ${response.status} without JSON; verify the API server is running.`);
  }
  let body: { error?: string } & T;
  try {
    body = await response.json() as { error?: string } & T;
  } catch {
    throw new Error('The account service returned an invalid response.');
  }
  if (!response.ok) throw new Error(body.error ?? `Account request failed (${response.status}).`);
  return body;
}

/**
 * A structured result instead of a thrown error, for surfaces that must DEGRADE rather than stop.
 *
 * The AI interviewer is the first caller: when the account API is not deployed beside the static
 * site, the answer is `api-unreachable` and the page falls back to its built-in rubric. That is a
 * normal outcome here, not an exception to bubble into an error boundary. `code` is the server's
 * own machine-readable reason (`ai-unconfigured`, `ai-rate-limited`, …) when it sent one.
 */
export type ApiJsonResult<T> =
  | { ok: true; data: T }
  | { ok: false; status: number; code: string | null; message: string };

export async function apiJson<T>(
  path: string,
  body: unknown,
  opts: { timeoutMs?: number } = {},
): Promise<ApiJsonResult<T>> {
  let token: string | undefined;
  try {
    const { data } = await getSupabaseClient().auth.getSession();
    token = data.session?.access_token;
  } catch {
    token = undefined;
  }
  if (!token) {
    return { ok: false, status: 401, code: 'signed-out', message: 'Sign in to use this feature.' };
  }
  if (accountApiMissing) {
    return { ok: false, status: 404, code: 'api-unreachable', message: 'The account API is not deployed on this host.' };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(2000, opts.timeoutMs ?? 15_000));
  try {
    const response = await fetch(path, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    // A static host answers an unknown path with its HTML 404 page. That is "no API here", not a
    // malformed API reply, and the caller must be able to tell the learner exactly that.
    if (!response.headers.get('content-type')?.toLowerCase().includes('application/json')) {
      if (response.status === 404) accountApiMissing = true;
      return {
        ok: false,
        status: response.status,
        code: 'api-unreachable',
        message: `The account API answered HTTP ${response.status} without JSON.`,
      };
    }
    const payload = await response.json().catch(() => null) as { error?: string; code?: string } | null;
    if (!response.ok) {
      return {
        ok: false,
        status: response.status,
        code: payload?.code ?? null,
        message: payload?.error ?? `Request failed (${response.status}).`,
      };
    }
    return { ok: true, data: payload as T };
  } catch (error) {
    const aborted = error instanceof Error && error.name === 'AbortError';
    return {
      ok: false,
      status: 0,
      code: aborted ? 'timeout' : 'network',
      message: aborted ? 'The request timed out.' : 'The account API could not be reached.',
    };
  } finally {
    clearTimeout(timer);
  }
}

async function fetchCurrentUser(session: Session): Promise<SessionResolution> {
  // Server-verified profile when the account API is reachable: role comes from the database, so a
  // ban or promotion takes effect immediately instead of waiting for the token to refresh. The same
  // response carries the last lesson the account synced, which is how a new device resumes.
  try {
    const result = await request<{ user: AuthUser | null; resume?: ResumePosition | null }>(
      '/api/auth/session',
      {},
      session,
    );
    if (result.user) return { user: result.user, resume: resumePosition(result.resume) };
  } catch (error) {
    // The API server is not deployed alongside the static frontend (or is temporarily down). Fall
    // back to the signed Supabase session claims below so sign-in and email verification still
    // complete instead of surfacing "The account service is unavailable right now."
    // A static host has no API by design, so the 404 that set the flag is not a warning;
    // a real outage (network, 5xx) still reports itself.
    if (!accountApiMissing) {
      console.warn('[BroCode] The account API was unreachable; using the signed session claims.', error);
    }
  }
  // The profile comes from the signed claims; the resume position comes from the learner's OWN
  // Supabase row (RLS-limited), so a new device can still continue where it left off.
  return { user: profileFromSession(session), resume: await fetchOwnResumePosition(session.user.id) };
}

/**
 * Builds the app's account profile from a Supabase session's own, cryptographically-signed claims.
 *
 * No network call is required: `id`, `email`, `user_metadata.display_name` and
 * `app_metadata.brocode_role` are delivered inside the access token Supabase issues after a
 * successful sign-in, so they are as trustworthy as the session itself. This mirrors the server's
 * `profileFromAuthUser` (`server/auth-store.mjs`) so a static deployment behaves the same as an
 * API-backed one — role can only ever be `admin` when Supabase itself stamped it, which a client
 * cannot forge.
 */
export function profileFromSession(session: Session): AuthUser {
  // Supabase's public `User` type omits some fields the session can carry (banned_until), so the
  // session user is read through a superset type. Nothing here is forged: every value comes from a
  // Supabase-signed token.
  type SessionUser = Session['user'] & { banned_until?: string | null };
  const authUser = session.user as unknown as SessionUser;
  const metadata = authUser.user_metadata ?? {};
  const appMetadata = authUser.app_metadata ?? {};
  const named = metadata.display_name;
  const name =
    typeof named === 'string' && named.trim() ? named.trim() : (authUser.email ?? '').split('@')[0] ?? '';
  const role = appMetadata.brocode_role === 'admin' ? 'admin' : 'user';
  const now = Date.now();
  const status =
    authUser.banned_until && new Date(authUser.banned_until).getTime() > now ? 'disabled' : 'active';
  return {
    id: authUser.id,
    email: authUser.email ?? '',
    name,
    role,
    status,
  };
}

/**
 * The learner's own progress snapshot, written STRAIGHT to Supabase when the optional account API
 * is not deployed (a static host has no `/api`).
 *
 * The browser never names a user id: `save_my_progress` (migration 20261020120000) reads the caller
 * from the signed JWT (`auth.uid()`), re-validates every counter and the lesson position the same
 * way `server/app.mjs` does, and upserts ONE row — the caller's own. Table writes stay revoked for
 * clients; this RPC is the only direct-write path, so a forged body can never touch another
 * account's row. Resolves when the snapshot reached the database and THROWS the Supabase error when
 * it did not: the caller decides how to report it, so the real cause is never swallowed here.
 */
/** PostgREST's "no function with that signature" code, plus the raw Postgres equivalent. */
function isMissingProgressRpc(error: { code?: string | null; message?: string | null } | null): boolean {
  const code = String(error?.code ?? '');
  return code === 'PGRST202' || code === '42883'
    || /Could not find the function .*save_my_progress/i.test(String(error?.message ?? ''));
}

async function saveProgressDirectly(
  progress: ProgressSummary & { lastSectionId?: string; lastStage?: string },
  perCourse?: NumpySyncPayload,
): Promise<void> {
  const counters = {
    xp: progress.xp,
    streak_current: progress.streakCurrent,
    practiced_count: progress.practicedCount,
    done_records: progress.doneRecords,
    study_minutes: progress.studyMinutes,
    study_days: progress.studyDays,
    open_mistakes: progress.openMistakes,
    last_section_id: progress.lastSectionId ?? null,
    last_stage: progress.lastStage ?? null,
  };
  let { error } = await getSupabaseClient().rpc('save_my_progress', {
    ...counters,
    per_course: perCourse ?? null,
  });
  /*
   * Backward compatibility for a deployment whose database predates
   * `20261112130000_progress_per_course`: the same identity-bound writer exists with nine
   * arguments and no `per_course`, so PostgREST rejects the ten-argument call with PGRST202 and
   * every save is lost. Retrying the legacy signature keeps counters and resume position saving;
   * the legacy function does not touch `per_course`, so the stored course payload is preserved.
   * Any other error is a real validation/auth failure and is never retried.
   */
  if (error && isMissingProgressRpc(error)) {
    ({ error } = await getSupabaseClient().rpc('save_my_progress', counters));
  }
  if (error) throw authError(error);
}

/**
 * The lesson position this account last synced, read from the learner's OWN snapshot row so a new
 * device can resume without the account API. Any failure — no row, no grant, no network — resolves
 * to null and the app falls back to its local history, exactly as before.
 */
async function fetchOwnResumePosition(userId: string): Promise<ResumePosition | null> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('progress_snapshots')
      .select('last_section_id, last_stage')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw authError(error);
    return resumePosition(
      data ? { sectionId: data.last_section_id, stage: data.last_stage } : null,
    );
  } catch (error) {
    console.warn('[BroCode] Could not read the saved lesson position from Supabase.', error);
    return null;
  }
}

/**
 * The NumPy course payload on the caller's OWN snapshot row.
 *
 * The row is the same one the counters live in; the SELECT policy already limits it to
 * `auth.uid() = user_id`, and `per_course` is a bounded JSON object validated on write. A missing row
 * is `{}` (nothing synced yet); a failed read is null, so the caller can say "unavailable" instead of
 * "empty" and overwrite a real remote payload.
 */
export async function loadOwnNumpyProgress(): Promise<NumpySyncPayload | null> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('progress_snapshots')
      .select('per_course')
      .maybeSingle();
    if (error) throw authError(error);
    const raw = data?.per_course;
    if (raw === undefined || raw === null) return {};
    return typeof raw === 'object' && !Array.isArray(raw) ? (raw as NumpySyncPayload) : null;
  } catch (error) {
    console.warn('[BroCode] Could not read NumPy progress directly from Supabase.', error);
    return null;
  }
}

/**
 * Course-only write for deployments without the account API.
 * `save_my_numpy_progress` touches only `per_course`, so this path can never overwrite XP or the
 * resume position with stale counters from another tab.
 */
export async function saveOwnNumpyProgress(payload: NumpySyncPayload): Promise<boolean> {
  try {
    const { error } = await getSupabaseClient().rpc('save_my_numpy_progress', { per_course: payload });
    if (error) throw authError(error);
    return true;
  } catch (error) {
    console.warn('[BroCode] Could not save NumPy progress directly to Supabase.', error);
    return false;
  }
}

/**
 * The ML course payload on the caller's OWN snapshot row.
 *
 * This reads `ml_per_course`, never NumPy's `per_course`; the existing SELECT policy already limits
 * the row to `auth.uid() = user_id`, so no new table grant or policy is needed. A missing row is `{}`
 * (nothing synced yet); a failed read is null, so the caller can say "unavailable" instead of
 * "empty" and overwrite a real remote payload.
 */
export async function loadOwnMlProgress(): Promise<MlSyncPayload | null> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('progress_snapshots')
      .select('ml_per_course')
      .maybeSingle();
    if (error) throw authError(error);
    const raw = data?.ml_per_course;
    if (raw === undefined || raw === null) return {};
    return typeof raw === 'object' && !Array.isArray(raw) ? (raw as MlSyncPayload) : null;
  } catch (error) {
    console.warn('[BroCode] Could not read ML progress directly from Supabase.', error);
    return null;
  }
}

/**
 * Course-only write for deployments without the account API.
 * `save_my_ml_progress` touches only `ml_per_course`, so it cannot overwrite XP, the resume
 * position, NumPy's `per_course`, or any `nmod:` record.
 */
export async function saveOwnMlProgress(payload: MlSyncPayload): Promise<boolean> {
  try {
    const { error } = await getSupabaseClient().rpc('save_my_ml_progress', { per_course: payload });
    if (error) throw authError(error);
    return true;
  } catch (error) {
    console.warn('[BroCode] Could not save ML progress directly to Supabase.', error);
    return false;
  }
}

/**
 * The Deep Learning payload on the caller's OWN snapshot row.
 *
 * This reads `dl_per_course`, never NumPy's `per_course` or ML's `ml_per_course`; the existing SELECT
 * policy already limits the row to `auth.uid() = user_id`, so no new table grant or policy is needed.
 * A missing row is `{}` (nothing synced yet). A missing column is reported separately so the UI can
 * say the migration is pending instead of pretending this deployment has no account API.
 */
export type OwnDlLoadResult =
  | { ok: true; payload: DlSyncPayload }
  | { ok: false; reason: 'missing-schema' | 'unavailable' };

export async function loadOwnDlProgress(): Promise<OwnDlLoadResult> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('progress_snapshots')
      .select('dl_per_course')
      .maybeSingle();
    if (error) {
      if (dlSchemaGap(error)) return { ok: false, reason: 'missing-schema' };
      console.warn('[BroCode] Could not read Deep Learning progress directly from Supabase.', error);
      return { ok: false, reason: 'unavailable' };
    }
    const raw = data?.dl_per_course;
    if (raw === undefined || raw === null) return { ok: true, payload: {} };
    if (typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reason: 'unavailable' };
    return { ok: true, payload: raw as DlSyncPayload };
  } catch (error) {
    console.warn('[BroCode] Could not read Deep Learning progress directly from Supabase.', error);
    return { ok: false, reason: 'unavailable' };
  }
}

/** A direct write's outcome; a missing RPC and a rejected payload stay distinguishable. */
export type OwnDlSaveResult =
  | { ok: true }
  | { ok: false; reason: 'missing-schema' | 'rejected' | 'unavailable' };

/**
 * Course-only write for deployments without the account API.
 * `save_my_dl_progress` touches only `dl_per_course`, so it cannot overwrite XP, the resume
 * position, NumPy's `per_course`, ML's `ml_per_course`, or any other course's records.
 */
export async function saveOwnDlProgress(payload: DlSyncPayload): Promise<OwnDlSaveResult> {
  try {
    const { error } = await getSupabaseClient().rpc('save_my_dl_progress', { per_course: payload });
    if (error) {
      if (dlSchemaGap(error)) return { ok: false, reason: 'missing-schema' };
      if (error.code === 'P0001') return { ok: false, reason: 'rejected' };
      console.warn('[BroCode] Could not save Deep Learning progress directly to Supabase.', error);
      return { ok: false, reason: 'unavailable' };
    }
    return { ok: true };
  } catch (error) {
    console.warn('[BroCode] Could not save Deep Learning progress directly to Supabase.', error);
    return { ok: false, reason: 'unavailable' };
  }
}

/**
 * The DSA course payload on the caller's OWN snapshot row.
 *
 * This reads `dsa_per_course`, never NumPy's `per_course`, ML's `ml_per_course` or Deep Learning's
 * `dl_per_course`; the existing SELECT policy already limits the row to `auth.uid() = user_id`, so no
 * new table grant or policy is needed. A missing row is `{}` (nothing synced yet). A missing column is
 * reported separately so the UI can say the migration is pending instead of pretending this
 * deployment has no account API.
 */
export type OwnDsaLoadResult =
  | { ok: true; payload: DsaSyncPayload }
  | { ok: false; reason: 'missing-schema' | 'unavailable' };

export async function loadOwnDsaProgress(): Promise<OwnDsaLoadResult> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('progress_snapshots')
      .select('dsa_per_course')
      .maybeSingle();
    if (error) {
      if (dsaSchemaGap(error)) return { ok: false, reason: 'missing-schema' };
      console.warn('[BroCode] Could not read DSA progress directly from Supabase.', error);
      return { ok: false, reason: 'unavailable' };
    }
    const raw = data?.dsa_per_course;
    if (raw === undefined || raw === null) return { ok: true, payload: {} };
    if (typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reason: 'unavailable' };
    return { ok: true, payload: raw as DsaSyncPayload };
  } catch (error) {
    console.warn('[BroCode] Could not read DSA progress directly from Supabase.', error);
    return { ok: false, reason: 'unavailable' };
  }
}

/** A direct write's outcome; a missing RPC and a rejected payload stay distinguishable. */
export type OwnDsaSaveResult =
  | { ok: true }
  | { ok: false; reason: 'missing-schema' | 'rejected' | 'unavailable' };

/**
 * Course-only write for deployments without the account API.
 * `save_my_dsa_progress` touches only `dsa_per_course`, so it cannot overwrite XP, the resume
 * position, or NumPy's, ML's or Deep Learning's records.
 */
export async function saveOwnDsaProgress(payload: DsaSyncPayload): Promise<OwnDsaSaveResult> {
  try {
    const { error } = await getSupabaseClient().rpc('save_my_dsa_progress', { per_course: payload });
    if (error) {
      if (dsaSchemaGap(error)) return { ok: false, reason: 'missing-schema' };
      if (error.code === 'P0001') return { ok: false, reason: 'rejected' };
      console.warn('[BroCode] Could not save DSA progress directly to Supabase.', error);
      return { ok: false, reason: 'unavailable' };
    }
    return { ok: true };
  } catch (error) {
    console.warn('[BroCode] Could not save DSA progress directly to Supabase.', error);
    return { ok: false, reason: 'unavailable' };
  }
}

/**
 * The LLM payload on the caller's OWN snapshot row.
 *
 * This reads `llm_per_course`, never another course's column; the existing SELECT policy already
 * limits the row to `auth.uid() = user_id`, so no new table grant or policy is needed. A missing row
 * is `{}` (nothing synced yet). A missing column is reported separately so the UI can say the
 * migration is pending instead of pretending this deployment has no account API.
 */
export type OwnLlmLoadResult =
  | { ok: true; payload: LlmSyncPayload }
  | { ok: false; reason: 'missing-schema' | 'unavailable' };

export async function loadOwnLlmProgress(): Promise<OwnLlmLoadResult> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('progress_snapshots')
      .select('llm_per_course')
      .maybeSingle();
    if (error) {
      if (llmSchemaGap(error)) return { ok: false, reason: 'missing-schema' };
      console.warn('[BroCode] Could not read LLM progress directly from Supabase.', error);
      return { ok: false, reason: 'unavailable' };
    }
    const raw = data?.llm_per_course;
    if (raw === undefined || raw === null) return { ok: true, payload: {} };
    if (typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reason: 'unavailable' };
    return { ok: true, payload: raw as LlmSyncPayload };
  } catch (error) {
    console.warn('[BroCode] Could not read LLM progress directly from Supabase.', error);
    return { ok: false, reason: 'unavailable' };
  }
}

/** A direct write's outcome; a missing RPC and a rejected payload stay distinguishable. */
export type OwnLlmSaveResult =
  | { ok: true }
  | { ok: false; reason: 'missing-schema' | 'rejected' | 'unavailable' };

/**
 * Course-only write for deployments without the account API.
 * `save_my_llm_progress` touches only `llm_per_course`, so it cannot overwrite XP, the resume
 * position, or any other course's records.
 */
export async function saveOwnLlmProgress(payload: LlmSyncPayload): Promise<OwnLlmSaveResult> {
  try {
    const { error } = await getSupabaseClient().rpc('save_my_llm_progress', { per_course: payload });
    if (error) {
      if (llmSchemaGap(error)) return { ok: false, reason: 'missing-schema' };
      if (error.code === 'P0001') return { ok: false, reason: 'rejected' };
      console.warn('[BroCode] Could not save LLM progress directly to Supabase.', error);
      return { ok: false, reason: 'unavailable' };
    }
    return { ok: true };
  } catch (error) {
    console.warn('[BroCode] Could not save LLM progress directly to Supabase.', error);
    return { ok: false, reason: 'unavailable' };
  }
}

/**
 * The Agentic AI payload on the caller's OWN snapshot row.
 *
 * This reads `agentic_per_course`, never another course's column; the existing SELECT policy
 * already limits the row to `auth.uid() = user_id`, so no new table grant or policy is needed. A
 * missing row is `{}` (nothing synced yet). A missing column is reported separately so the UI can
 * say the migration is pending instead of pretending this deployment has no account API.
 */
export type OwnAgenticLoadResult =
  | { ok: true; payload: AgenticSyncPayload }
  | { ok: false; reason: 'missing-schema' | 'unavailable' };

export async function loadOwnAgenticProgress(): Promise<OwnAgenticLoadResult> {
  try {
    const { data, error } = await getSupabaseClient()
      .from('progress_snapshots')
      .select('agentic_per_course')
      .maybeSingle();
    if (error) {
      if (agenticSchemaGap(error)) return { ok: false, reason: 'missing-schema' };
      console.warn('[BroCode] Could not read Agentic AI progress directly from Supabase.', error);
      return { ok: false, reason: 'unavailable' };
    }
    const raw = data?.agentic_per_course;
    if (raw === undefined || raw === null) return { ok: true, payload: {} };
    if (typeof raw !== 'object' || Array.isArray(raw)) return { ok: false, reason: 'unavailable' };
    return { ok: true, payload: raw as AgenticSyncPayload };
  } catch (error) {
    console.warn('[BroCode] Could not read Agentic AI progress directly from Supabase.', error);
    return { ok: false, reason: 'unavailable' };
  }
}

/** A direct write's outcome; a missing RPC and a rejected payload stay distinguishable. */
export type OwnAgenticSaveResult =
  | { ok: true }
  | { ok: false; reason: 'missing-schema' | 'rejected' | 'unavailable' };

/**
 * Course-only write for deployments without the account API.
 * `save_my_agentic_progress` touches only `agentic_per_course`, so it cannot overwrite XP, the
 * resume position, or another course's records.
 */
export async function saveOwnAgenticProgress(payload: AgenticSyncPayload): Promise<OwnAgenticSaveResult> {
  try {
    const { error } = await getSupabaseClient().rpc('save_my_agentic_progress', { per_course: payload });
    if (error) {
      if (agenticSchemaGap(error)) return { ok: false, reason: 'missing-schema' };
      if (error.code === 'P0001') return { ok: false, reason: 'rejected' };
      console.warn('[BroCode] Could not save Agentic AI progress directly to Supabase.', error);
      return { ok: false, reason: 'unavailable' };
    }
    return { ok: true };
  } catch (error) {
    console.warn('[BroCode] Could not save Agentic AI progress directly to Supabase.', error);
    return { ok: false, reason: 'unavailable' };
  }
}

export const authApi = {
  async session(session: Session | null): Promise<SessionResolution | null> {
    if (!session) return null;
    return fetchCurrentUser(session);
  },

  async login(email: string, password: string): Promise<AuthUser> {
    const { data, error } = await getSupabaseClient().auth.signInWithPassword({ email, password });
    if (error) throw authError(error);
    if (!data.session) throw new Error('Supabase sign-in did not return an active session.');
    const resolution = await fetchCurrentUser(data.session);
    pendingResume = resolution.resume;
    await authApi.recordSignIn(data.session, 'email').catch((cause: unknown) => {
      console.error('Could not record email sign-in activity.', cause);
    });
    return resolution.user;
  },

  /**
   * Passwordless sign-in, step 1: email a one-time code.
   *
   * `shouldCreateUser: false` on purpose — this is a way back INTO an existing account, not a way
   * to make one. A typo therefore gets "no account for this address" instead of quietly creating a
   * second, empty learner. Supabase owns the code, its expiry and the attempt limit; the browser
   * never sees a secret. Sending is subject to the project's email rate limit, which is why the
   * form cools the button down like the confirmation resend does.
   */
  async requestEmailCode(email: string): Promise<void> {
    const { error } = await getSupabaseClient().auth.signInWithOtp({
      email: email.trim(),
      options: { shouldCreateUser: false, emailRedirectTo: appBaseUrl() },
    });
    if (error) throw authError(error);
  },

  /**
   * Passwordless sign-in, step 2: exchange the code for the same session a password would produce.
   *
   * Everything after `verifyOtp` is the login path verbatim — resolve the profile/role from the
   * server, keep the remote resume position, record the sign-in — so an OTP session is not a
   * second-class account: the owner role, progress and realtime presence all behave the same.
   */
  async verifyEmailCode(email: string, token: string): Promise<AuthUser> {
    const { data, error } = await getSupabaseClient().auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: 'email',
    });
    if (error) throw authError(error);
    if (!data.session) throw new Error('That code did not return an active session.');
    const resolution = await fetchCurrentUser(data.session);
    pendingResume = resolution.resume;
    await authApi.recordSignIn(data.session, 'email').catch((cause: unknown) => {
      console.error('Could not record email code sign-in activity.', cause);
    });
    return resolution.user;
  },

  /**
   * Create the account: NAME, email and password.
   *
   * The name is sent as `display_name` in the sign-up metadata, which is what the profile and the
   * dashboard show. Only when it is blank (it cannot be, the form requires it) does the address's
   * local part stand in — the same fallback the database trigger uses, so a row is never nameless.
   */
  async register(name: string, email: string, password: string): Promise<RegistrationResult> {
    const trimmed = email.trim();
    const displayName = name.trim() || trimmed.split('@')[0] || 'Learner';
    const { data, error } = await getSupabaseClient().auth.signUp({
      email: trimmed,
      password,
      options: {
        data: { display_name: displayName },
        // The deployment's real base path, not a bare origin: on a project-path deployment the
        // confirmation link must come back to `/BroCode/`, or it 404s and looks like a failed
        // verification. `appBaseUrl()` keeps a trailing slash for exactly this.
        emailRedirectTo: appBaseUrl(),
      },
    });
    if (error) throw authError(error);
    if (!data.session) return { user: null, emailConfirmationRequired: true };
    const resolution = await fetchCurrentUser(data.session);
    pendingResume = resolution.resume;
    await authApi.recordSignIn(data.session, 'email').catch((cause: unknown) => {
      console.error('Could not record account creation sign-in activity.', cause);
    });
    return { user: resolution.user, emailConfirmationRequired: false };
  },

  /** Re-send the signup confirmation link — the one screen a waiting learner actually needs. */
  async resendConfirmation(email: string): Promise<void> {
    const { error } = await getSupabaseClient().auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: appBaseUrl() },
    });
    if (error) throw authError(error);
  },

  /**
   * Send the password-recovery email.
   *
   * `redirectTo` carries the app's base path plus a marker, because the recovery link has to come
   * back to the RESET screen rather than the shell: supabase-js reads the recovery token out of the
   * URL and establishes a short-lived session, and the learner is then asked for a new password.
   * Which screen handles it is decided from the URL by `passwordResetRequested()` in `reset.ts`, so
   * the marker is data, not a second router.
   */
  async requestPasswordReset(email: string): Promise<void> {
    const { error } = await getSupabaseClient().auth.resetPasswordForEmail(email, {
      // Same base-path rule as the confirmation link; `appBaseUrl()` already ends in `/`.
      redirectTo: `${appBaseUrl()}?reset=1`,
    });
    if (error) throw authError(error);
  },

  /**
   * Set the new password for the session the recovery link established.
   *
   * There is no old password here on purpose: the learner arrived through the emailed recovery link,
   * and that link is the proof of ownership. `updateUser` is the supported SDK call for exactly this.
   */
  async updatePassword(password: string): Promise<void> {
    const { error } = await getSupabaseClient().auth.updateUser({ password });
    if (error) throw authError(error);
  },

  async logout(): Promise<void> {
    const { error } = await getSupabaseClient().auth.signOut();
    if (error) throw authError(error);
  },

  presence: () => request<{ user: AuthUser }>('/api/auth/presence', { method: 'POST' }),

  recordSignIn: (session: Session, provider: SignInProvider) => request<{ ok: true }>(
    '/api/auth/sign-in-event',
    { method: 'POST', body: JSON.stringify({ provider }) },
    session,
  ),

  users: () => request<AdminUserResult>('/api/admin/users'),

  /**
   * Mint a realtime voice session. The server decides the model, voice and instructions; the browser
   * only names the language. Requires a signed-in account (the route returns 401 otherwise).
   */
  voiceRealtime: (lang: 'en-IN' | 'hi-IN', consent: boolean) => request<RealtimeVoiceSession>(
    '/api/voice/realtime/session',
    { method: 'POST', body: JSON.stringify({ lang, consent }) },
  ),

  updateStatus: (id: string, status: AccountStatus) => request<{ ok: true }>(
    `/api/admin/users/${encodeURIComponent(id)}/status`,
    { method: 'PATCH', body: JSON.stringify({ status }) },
  ),

  /**
   * Store the aggregate snapshot — the account API when this deployment runs one, and Supabase
   * directly when it does not (a static host has no `/api`). Both paths land in the SAME table, so
   * "progress is collected in Supabase" is true on every deployment.
   */
  async saveProgress(
    progress: ProgressSummary & { lastSectionId?: string; lastStage?: string },
    perCourse?: NumpySyncPayload,
  ): Promise<{ ok: true }> {
    try {
      return await request<{ ok: true }>('/api/progress/snapshot', {
        method: 'POST',
        body: JSON.stringify(progress),
      });
    } catch {
      try {
        await saveProgressDirectly(progress, perCourse);
        return { ok: true };
      } catch (directError) {
        // The direct write is the last resort, so ITS failure is the reason the sync failed. The
        // account-API error only means "this host serves no `/api`" and must never be reported as
        // the cause: that names a missing route instead of the database error the learner can act on.
        throw directError;
      }
    }
  },
};
