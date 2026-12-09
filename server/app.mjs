import { createServer } from 'node:http';
import { createAiObservability } from './ai-observability.mjs';
import { listAllAuthUsers } from './supabase.mjs';
import { TTS_DEFAULT_TIMEOUT_MS, TTS_LANGS, TTS_MAX_CHARS, TtsError, createTtsEngine, voiceOverrides } from './tts.mjs';
import { projectBrief } from './project-brief.mjs';
import { CExecError, createCExecutor } from './c-runner.mjs';
import { JavaExecError, createJavaExecutor } from './j-runner.mjs';
import {
  INTERVIEW_DEFAULT_MODEL,
  evaluateInterviewAnswer,
  validateEvaluationBody,
} from './interview.mjs';
import {
  DEFAULT_REALTIME_MODEL,
  DEFAULT_REALTIME_VOICE,
  REALTIME_LANGS,
  REALTIME_MAX_SESSION_SECONDS,
  createRealtimeClientSecret,
  validateRealtimeSessionBody,
} from './realtime.mjs';

const MAX_BODY_BYTES = 16 * 1024;
/** Agentic AI carries per-topic code, so its one route gets a larger, still bounded body. */
const AGENTIC_MAX_BODY_BYTES = 640 * 1024;
const HSTS_MAX_AGE_SECONDS = 60 * 60 * 24 * 180;
const ONLINE_WINDOW_MS = 2 * 60 * 1000;
const PROGRESS_FIELDS = [
  'xp',
  'streakCurrent',
  'practicedCount',
  'doneRecords',
  'studyMinutes',
  'studyDays',
  'openMistakes',
];
const LESSON_STAGES = [
  'learn', 'interview', 'coding', 'logic', 'debug',
  'solved', 'mini', 'project', 'defense', 'checkpoint',
];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * The API answers one thing only — JSON — and these headers say so to the browser.
 *
 * Nothing here is origin-dependent: a response that can never be framed (`X-Frame-Options` +
 * `frame-ancestors`), never be treated as another type, never leak a referrer, and never load a
 * subresource. `Permissions-Policy` denies the device APIs an account API has no business reading,
 * and `Cross-Origin-Resource-Policy: same-origin` stops another site embedding a token-bearing
 * response. The policy is stated per RESPONSE rather than per origin so a proxy or a host that
 * strips headers cannot leave the API less protected than it looks.
 */
const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), microphone=(), payment=(), usb=()',
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
};

function json(response, status, body, headers = {}) {
  response.writeHead(status, {
    ...SECURITY_HEADERS, 'Content-Type': 'application/json; charset=utf-8', ...headers,
  });
  response.end(JSON.stringify(body));
}

async function readJson(request, maxBytes = MAX_BODY_BYTES) {
  if (!request.headers['content-type']?.toLowerCase().startsWith('application/json')) {
    throw new HttpError(415, 'Send JSON using Content-Type: application/json.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > maxBytes) throw new HttpError(413, 'Request body is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Request body must be valid JSON.');
  }
}

function responseOrigin(request, allowedOrigin) {
  const origin = request.headers.origin;
  if (origin && origin !== allowedOrigin) throw new HttpError(403, 'Request origin is not allowed.');
  return origin ? {
    'Access-Control-Allow-Origin': allowedOrigin,
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    Vary: 'Origin',
  } : {};
}

function ensureSameOrigin(request, allowedOrigin) {
  if (request.headers.origin !== allowedOrigin) {
    throw new HttpError(403, 'Request origin is not allowed.');
  }
}

function requestProtocol(request) {
  const forwarded = request.headers['x-forwarded-proto'];
  const first = (Array.isArray(forwarded) ? forwarded[0] : forwarded ?? '')
    .split(',')[0].trim().toLowerCase();
  if (first === 'https' || first === 'http') return first;
  return request.socket?.encrypted ? 'https' : 'http';
}

function httpsLocation(request) {
  const host = request.headers.host;
  if (typeof host !== 'string' || !/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?(:\d{1,5})?$/i.test(host)) return null;
  try {
    const url = new URL(request.url ?? '/', 'http://localhost');
    return `https://${host}${url.pathname}${url.search}`;
  } catch {
    return null;
  }
}

function bearerToken(request) {
  const authorization = request.headers.authorization;
  const match = typeof authorization === 'string' ? authorization.match(/^Bearer ([^\s]+)$/i) : null;
  return match?.[1] ?? null;
}

function toPublicUser(profile, email) {
  return {
    id: profile.id,
    email,
    name: profile.name,
    role: profile.role,
    status: profile.status,
  };
}

function signInProvider(input, authUser) {
  const provider = input?.provider;
  if (!['email', 'google', 'github'].includes(provider)) {
    throw new HttpError(400, 'Choose a supported sign-in provider.');
  }
  const linkedProviders = new Set([
    authUser.app_metadata?.provider,
    ...(authUser.identities ?? []).map((identity) => identity.provider),
  ]);
  if (!linkedProviders.has(provider)) {
    throw new HttpError(400, 'The sign-in provider is not linked to this account.');
  }
  return provider;
}

function validateProgress(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Progress data must be an object.');
  }
  const progress = {};
  for (const field of PROGRESS_FIELDS) {
    const value = input[field];
    if (!Number.isSafeInteger(value) || value < 0 || value > 2_147_483_647) {
      throw new HttpError(400, `Progress field ${field} must be a non-negative integer.`);
    }
    progress[field] = value;
  }
  /**
   * The lesson position is OPTIONAL and additive: an older client sends only the counters and keeps
   * working. It is still validated — a section id is a short opaque token and a stage must be one
   * of the real lesson stages — so a crafted body cannot store a route or a script in the profile.
   */
  if (input.lastSectionId !== undefined || input.lastStage !== undefined) {
    if (typeof input.lastSectionId !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(input.lastSectionId)) {
      throw new HttpError(400, 'lastSectionId must be a short section identifier.');
    }
    if (typeof input.lastStage !== 'string' || !LESSON_STAGES.includes(input.lastStage)) {
      throw new HttpError(400, 'lastStage must be a real lesson stage.');
    }
    progress.lastSectionId = input.lastSectionId;
    progress.lastStage = input.lastStage;
  }
  return progress;
}

/**
 * The NumPy payload, validated with the SAME allowlist the client collects: the course's own key
 * families only, one object per record, a bounded draft length and a bounded total. Anything else is a
 * 400, because this body is stored as-is and re-served to the same account later.
 */
const NUMPY_SYNC_PREFIXES = ['nmod:', 'nans:', 'ntick:'];
const NUMPY_SYNC_EXACT = ['ncap', 'nlast', 'nlevel'];
const NUMPY_MAX_DRAFT = 20_000;
const NUMPY_MAX_BYTES = 64 * 1024;

const ML_SYNC_PREFIX = 'mmod:';
const ML_SYNC_EXACT = ['mcap'];
const ML_MAX_DRAFT = 20_000;
const ML_MAX_BYTES = 64 * 1024;

const DL_SYNC_PREFIX = 'dmod:';
const DL_SYNC_EXACT = ['dlcap'];
const DL_MAX_DRAFT = 20_000;
const DL_MAX_BYTES = 64 * 1024;

const DSA_SYNC_PREFIX = 'dsamod:';
const DSA_SYNC_EXACT = ['dsacap'];
const DSA_MAX_DRAFT = 20_000;
const DSA_MAX_BYTES = 64 * 1024;

const LLM_SYNC_PREFIX = 'lmod:';
const LLM_SYNC_EXACT = ['llmcap', 'llm:last'];
const LLM_MAX_DRAFT = 20_000;
const LLM_MAX_BYTES = 64 * 1024;

const AGENTIC_SYNC_PREFIX = 'amod:';
const AGENTIC_CODE_PREFIX = 'code:agentic-ai:';
const AGENTIC_SYNC_EXACT = ['agentcap', 'agent:last'];
const AGENTIC_MAX_DRAFT = 20_000;
const AGENTIC_MAX_BYTES = 512 * 1024;

function validateNumpyPayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'NumPy progress must be an object.');
  }
  const entries = Object.entries(input);
  if (entries.length > 600) throw new HttpError(413, 'NumPy progress holds too many records.');
  const clean = {};
  for (const [key, value] of entries) {
    const allowed = NUMPY_SYNC_EXACT.includes(key) || NUMPY_SYNC_PREFIXES.some((p) => key.startsWith(p));
    if (!allowed) throw new HttpError(400, `NumPy progress key ${key} is not allowed.`);
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new HttpError(400, `NumPy progress record ${key} must be an object.`);
    }
    if (value.answer !== undefined && typeof value.answer !== 'string') {
      throw new HttpError(400, `NumPy progress record ${key} has a non-string answer.`);
    }
    if (typeof value.answer === 'string' && value.answer.length > NUMPY_MAX_DRAFT) {
      throw new HttpError(413, `NumPy progress record ${key} exceeds the draft limit.`);
    }
    clean[key] = value;
  }
  if (JSON.stringify(clean).length > NUMPY_MAX_BYTES) {
    throw new HttpError(413, 'NumPy progress exceeds the payload limit.');
  }
  return clean;
}

/**
 * The ML payload, validated independently from NumPy's allowlist. `mmod:` section records and the
 * exact `mcap` evidence checklist may travel; a NumPy key, a written-draft key, or a free-form field
 * is rejected before it can reach storage.
 */
function validateMlPayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'ML progress must be an object.');
  }
  const entries = Object.entries(input);
  if (entries.length > 600) throw new HttpError(413, 'ML progress holds too many records.');
  const clean = {};
  for (const [key, value] of entries) {
    if (!ML_SYNC_EXACT.includes(key) && !key.startsWith(ML_SYNC_PREFIX)) {
      throw new HttpError(400, `ML progress key ${key} is not allowed.`);
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new HttpError(400, `ML progress record ${key} must be an object.`);
    }
    if (value.answer !== undefined && typeof value.answer !== 'string') {
      throw new HttpError(400, `ML progress record ${key} has a non-string answer.`);
    }
    if (typeof value.answer === 'string' && value.answer.length > ML_MAX_DRAFT) {
      throw new HttpError(413, `ML progress record ${key} exceeds the draft limit.`);
    }
    clean[key] = value;
  }
  if (JSON.stringify(clean).length > ML_MAX_BYTES) {
    throw new HttpError(413, 'ML progress exceeds the payload limit.');
  }
  return clean;
}

/**
 * The Deep Learning payload, validated independently from NumPy and ML. `dmod:` section records and
 * the exact `dlcap` evidence checklist may travel; every other course's key is rejected before it
 * can reach storage.
 */
function validateDlPayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Deep Learning progress must be an object.');
  }
  const entries = Object.entries(input);
  if (entries.length > 600) throw new HttpError(413, 'Deep Learning progress holds too many records.');
  const clean = {};
  for (const [key, value] of entries) {
    if (!DL_SYNC_EXACT.includes(key) && !key.startsWith(DL_SYNC_PREFIX)) {
      throw new HttpError(400, `Deep Learning progress key ${key} is not allowed.`);
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new HttpError(400, `Deep Learning progress record ${key} must be an object.`);
    }
    if (value.answer !== undefined && typeof value.answer !== 'string') {
      throw new HttpError(400, `Deep Learning progress record ${key} has a non-string answer.`);
    }
    if (typeof value.answer === 'string' && value.answer.length > DL_MAX_DRAFT) {
      throw new HttpError(413, `Deep Learning progress record ${key} exceeds the draft limit.`);
    }
    clean[key] = value;
  }
  if (JSON.stringify(clean).length > DL_MAX_BYTES) {
    throw new HttpError(413, 'Deep Learning progress exceeds the payload limit.');
  }
  return clean;
}

/**
 * The DSA payload, validated independently from NumPy, ML and Deep Learning. `dsamod:` section
 * records and the exact `dsacap` evidence checklist may travel; every other course's key is rejected
 * before it can reach storage.
 */
function validateDsaPayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'DSA progress must be an object.');
  }
  const entries = Object.entries(input);
  if (entries.length > 600) throw new HttpError(413, 'DSA progress holds too many records.');
  const clean = {};
  for (const [key, value] of entries) {
    if (!DSA_SYNC_EXACT.includes(key) && !key.startsWith(DSA_SYNC_PREFIX)) {
      throw new HttpError(400, `DSA progress key ${key} is not allowed.`);
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new HttpError(400, `DSA progress record ${key} must be an object.`);
    }
    if (value.answer !== undefined && typeof value.answer !== 'string') {
      throw new HttpError(400, `DSA progress record ${key} has a non-string answer.`);
    }
    if (typeof value.answer === 'string' && value.answer.length > DSA_MAX_DRAFT) {
      throw new HttpError(413, `DSA progress record ${key} exceeds the draft limit.`);
    }
    clean[key] = value;
  }
  if (JSON.stringify(clean).length > DSA_MAX_BYTES) {
    throw new HttpError(413, 'DSA progress exceeds the payload limit.');
  }
  return clean;
}

/**
 * The LLM payload, validated independently from the other four courses. `lmod:` section records,
 * the exact `llmcap` evidence checklist and the exact `llm:last` resume pointer may travel; every
 * other course's key is rejected before it can reach storage.
 */
function validateLlmPayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'LLM progress must be an object.');
  }
  const entries = Object.entries(input);
  if (entries.length > 600) throw new HttpError(413, 'LLM progress holds too many records.');
  const clean = {};
  for (const [key, value] of entries) {
    if (!LLM_SYNC_EXACT.includes(key) && !key.startsWith(LLM_SYNC_PREFIX)) {
      throw new HttpError(400, `LLM progress key ${key} is not allowed.`);
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new HttpError(400, `LLM progress record ${key} must be an object.`);
    }
    if (value.answer !== undefined && typeof value.answer !== 'string') {
      throw new HttpError(400, `LLM progress record ${key} has a non-string answer.`);
    }
    if (typeof value.answer === 'string' && value.answer.length > LLM_MAX_DRAFT) {
      throw new HttpError(413, `LLM progress record ${key} exceeds the draft limit.`);
    }
    clean[key] = value;
  }
  if (Buffer.byteLength(JSON.stringify(clean), 'utf8') > LLM_MAX_BYTES) {
    throw new HttpError(413, 'LLM progress exceeds the payload limit.');
  }
  return clean;
}

/**
 * The Agentic AI payload, validated independently from the other five courses. `amod:` section
 * records, the exact `agentcap` checklist, the exact `agent:last` resume pointer and
 * `code:agentic-ai:` per-topic code may travel; every other course's key is rejected before it can
 * reach storage.
 */
function validateAgenticPayload(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Agentic AI progress must be an object.');
  }
  const entries = Object.entries(input);
  if (entries.length > 800) throw new HttpError(413, 'Agentic AI progress holds too many records.');
  const clean = {};
  for (const [key, value] of entries) {
    if (!AGENTIC_SYNC_EXACT.includes(key)
      && !key.startsWith(AGENTIC_SYNC_PREFIX)
      && !key.startsWith(AGENTIC_CODE_PREFIX)) {
      throw new HttpError(400, `Agentic AI progress key ${key} is not allowed.`);
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      throw new HttpError(400, `Agentic AI progress record ${key} must be an object.`);
    }
    if (value.answer !== undefined && typeof value.answer !== 'string') {
      throw new HttpError(400, `Agentic AI progress record ${key} has a non-string answer.`);
    }
    if (typeof value.answer === 'string' && value.answer.length > AGENTIC_MAX_DRAFT) {
      throw new HttpError(413, `Agentic AI progress record ${key} exceeds the draft limit.`);
    }
    clean[key] = value;
  }
  if (Buffer.byteLength(JSON.stringify(clean), 'utf8') > AGENTIC_MAX_BYTES) {
    throw new HttpError(413, 'Agentic AI progress exceeds the payload limit.');
  }
  return clean;
}

/**
 * The lesson position stored on a profile, or null.
 *
 * Defensive on read as well as on write: rows written by an older release, a manual SQL update or a
 * future stage name must never become a broken `/lesson/...` URL. The client re-validates against
 * the live curriculum, but the server does not hand out anything it cannot name.
 */
function resumePosition(progress) {
  if (!progress || typeof progress !== 'object') return null;
  const { lastSectionId, lastStage } = progress;
  if (typeof lastSectionId !== 'string' || !/^[A-Za-z0-9_-]{1,32}$/.test(lastSectionId)) return null;
  if (typeof lastStage !== 'string' || !LESSON_STAGES.includes(lastStage)) return null;
  return { sectionId: lastSectionId, stage: lastStage };
}

/**
 * The tutor's voice budget: requests per minute per client address. Azure AI Speech bills per
 * character, so an unauthenticated text-to-speech endpoint needs a bound of its own — the
 * origin check stops other sites, this stops one tab looping. Sliding window, dropped lazily.
 */
const TTS_WINDOW_MS = 60 * 1000;
const TTS_MAX_REQUESTS = 30;

/**
 * A realtime session is far more expensive than one TTS sentence, so it gets a much tighter budget:
 * six sessions per ten minutes per account+address. The key is BOTH so a shared NAT cannot let one
 * tab spend another account's allowance, and an account cannot escape its own limit by changing
 * address.
 */
const REALTIME_WINDOW_MS = 10 * 60 * 1000;
const REALTIME_MAX_REQUESTS = 6;

/** An env switch that is only off when it says so: unset means the feature works if it is configured. */
function envFlag(value, fallback) {
  if (value === undefined || String(value).trim() === '') return fallback;
  return !/^(0|false|off|no)$/i.test(String(value).trim());
}

/** A ceiling an operator can lower (or raise deliberately); a garbage value keeps the safe default. */
function envPositiveInt(value, fallback) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

export function createAuthServer({
  store,
  supabaseAuth,
  supabaseAdmin,
  allowedOrigin,
  now = () => Date.now(),
  logger = console,
  enforceHttps = false,
  storeLabel = store?.name ?? 'unknown',
  openaiRealtimeKey = process.env.OPENAI_API_KEY ?? '',
  // Speech out runs on this server: Azure AI Speech, two matched Indian female voices. Without a key
  // the route answers 503 and says so — it never fakes audio and never falls back on the quiet.
  ttsKey = process.env.AZURE_SPEECH_KEY ?? '',
  ttsRegion = process.env.AZURE_SPEECH_REGION ?? '',
  // Optional pins, validated in `tts.mjs`: a voice filed under the wrong language is dropped so the
  // matched default speaks instead of the provider rejecting a billable request.
  ttsVoiceHi = process.env.AZURE_SPEECH_VOICE_HI ?? '',
  ttsVoiceEn = process.env.AZURE_SPEECH_VOICE_EN ?? '',
  ttsTimeoutMs = Number(process.env.AZURE_SPEECH_TIMEOUT_MS ?? '') || TTS_DEFAULT_TIMEOUT_MS,
  openaiRealtimeModel = process.env.OPENAI_REALTIME_MODEL ?? DEFAULT_REALTIME_MODEL,
  openaiRealtimeVoice = process.env.OPENAI_REALTIME_VOICE ?? DEFAULT_REALTIME_VOICE,
  createRealtimeSecret = createRealtimeClientSecret,
  // The AI INTERVIEW EVALUATOR is text-only and independent of the realtime voice switch: a
  // deployment can run a written interviewer without minting live audio sessions. It reuses the
  // same server-only key; the browser never sees either value.
  openaiInterviewKey = process.env.OPENAI_API_KEY ?? '',
  interviewModel = process.env.INTERVIEW_MODEL ?? INTERVIEW_DEFAULT_MODEL,
  evaluateInterview = evaluateInterviewAnswer,
  // PostHog AI Observability for the evaluator's provider call. Server-only and OFF unless
  // POSTHOG_API_KEY is set: the default instance then wraps `fetch` with the identity function, so
  // an unconfigured deployment makes exactly the requests it made before.
  aiObservability = createAiObservability({ logger }),
  interviewMaxRequests = envPositiveInt(process.env.INTERVIEW_REQUESTS_PER_WINDOW, 20),
  interviewWindowMs = envPositiveInt(process.env.INTERVIEW_WINDOW_MINUTES, 10) * 60 * 1000,
  // The grounded description of THIS deployment's curriculum, handed to the live agent so it names
  // real sections instead of guessing. Empty when the generated file is unreadable — the session
  // then runs with the plain teaching contract, exactly as before.
  curriculumBrief = projectBrief,
  // Online AI voice is opt-in at two levels: this server switch, and the learner's own consent in
  // each session body. Either one being off keeps the browser voice working and returns a message
  // that says so, instead of failing silently.
  onlineVoiceEnabled = envFlag(process.env.ONLINE_VOICE_ENABLED, true),
  realtimeMaxSessions = envPositiveInt(process.env.REALTIME_SESSIONS_PER_WINDOW, REALTIME_MAX_REQUESTS),
  realtimeWindowMs = envPositiveInt(process.env.REALTIME_SESSION_WINDOW_MINUTES, Math.round(REALTIME_WINDOW_MS / 60000)) * 60 * 1000,
}) {
  if (!store) throw new TypeError('A Supabase account store is required.');
  if (!supabaseAuth) throw new TypeError('A Supabase Auth client is required.');
  if (!supabaseAdmin) throw new TypeError('A Supabase admin client is required.');
  if (!allowedOrigin) throw new TypeError('An allowed web origin is required.');
  if (typeof enforceHttps !== 'boolean') throw new TypeError('enforceHttps must be a boolean.');

  async function getUser(request) {
    const token = bearerToken(request);
    if (!token) return null;
    // The token is verified BY SUPABASE, never decoded and trusted here. `data.user` is therefore the
    // only source of the caller's identity: a `user_id` in a body or a query string is data, not
    // proof, and no endpoint below reads one.
    const { data, error } = await supabaseAuth.auth.getUser(token);
    if (error) {
      if (error.status === 401 || error.status === 403) return null;
      throw error;
    }
    if (!data.user) return null;
    // The profile resolves the ROLE, which is why it is read from the database on EVERY request
    // rather than carried in the token: a promotion or a ban takes effect immediately instead of
    // whenever the learner's token happens to expire. `data.user` is passed so a missing profile row
    // can be created on the spot (see `store.getProfile`) rather than locking an authenticated
    // learner out of the product over a database trigger they cannot see.
    const profile = await store.getProfile(data.user.id, data.user);
    if (!profile || profile.status !== 'active') return null;
    return { authUser: data.user, profile };
  }

  async function requireUser(request) {
    const user = await getUser(request);
    if (!user) throw new HttpError(401, 'Sign in to continue.');
    return user;
  }

  async function requireAdmin(request) {
    const user = await requireUser(request);
    if (user.profile.role !== 'admin') {
      throw new HttpError(403, 'Administrator access is required.');
    }
    return user;
  }

  const cExecutor = createCExecutor({ logger });
  const javaExecutor = createJavaExecutor({ logger });
  const realtimeHits = new Map();
  function realtimeAllowed(clientKey) {
    const at = now();
    const hits = (realtimeHits.get(clientKey) ?? []).filter((stamp) => at - stamp < realtimeWindowMs);
    if (realtimeHits.size > 5000) {
      for (const [key, stamps] of realtimeHits) {
        if (!stamps.length || at - stamps[stamps.length - 1] >= realtimeWindowMs) realtimeHits.delete(key);
      }
    }
    if (hits.length >= realtimeMaxSessions) {
      realtimeHits.set(clientKey, hits);
      return false;
    }
    hits.push(at);
    realtimeHits.set(clientKey, hits);
    return true;
  }

  const ttsHits = new Map();
  /** One engine per process: the key is read once and stays in this scope. */
  const tts = createTtsEngine({
    key: ttsKey,
    region: ttsRegion,
    voices: voiceOverrides({ hi: ttsVoiceHi, en: ttsVoiceEn }),
    timeoutMs: Math.min(60_000, Math.max(1_000, Number(ttsTimeoutMs) || TTS_DEFAULT_TIMEOUT_MS)),
    logger,
  });

  /**
   * Text-to-speech is the only route billed per character, so it gets its own budget: thirty
   * requests a minute per address. A learner pressing Speak twice costs two requests at most; a
   * loop is what this stops.
   */
  function ttsAllowed(clientKey) {
    const at = now();
    const hits = (ttsHits.get(clientKey) ?? []).filter((stamp) => at - stamp < TTS_WINDOW_MS);
    if (ttsHits.size > 5000) {
      for (const [key, stamps] of ttsHits) {
        if (!stamps.length || at - stamps[stamps.length - 1] >= TTS_WINDOW_MS) ttsHits.delete(key);
      }
    }
    if (hits.length >= TTS_MAX_REQUESTS) {
      ttsHits.set(clientKey, hits);
      return false;
    }
    hits.push(at);
    ttsHits.set(clientKey, hits);
    return true;
  }

  /**
   * One evaluation is one paid model call, so it gets its own budget: twenty per ten minutes per
   * account+address. That is a full round of ten questions with retries; a loop is what it stops.
   */
  const interviewHits = new Map();
  function interviewAllowed(clientKey) {
    const at = now();
    const hits = (interviewHits.get(clientKey) ?? []).filter((stamp) => at - stamp < interviewWindowMs);
    if (interviewHits.size > 5000) {
      for (const [key, stamps] of interviewHits) {
        if (!stamps.length || at - stamps[stamps.length - 1] >= interviewWindowMs) interviewHits.delete(key);
      }
    }
    if (hits.length >= interviewMaxRequests) {
      interviewHits.set(clientKey, hits);
      return false;
    }
    hits.push(at);
    interviewHits.set(clientKey, hits);
    return true;
  }

  const server = createServer(async (request, response) => {
    let headers = {};
    try {
      headers = responseOrigin(request, allowedOrigin);
      if (enforceHttps) {
        if (requestProtocol(request) === 'https') {
          headers['Strict-Transport-Security'] = `max-age=${HSTS_MAX_AGE_SECONDS}`;
        } else {
          const location = httpsLocation(request);
          if (!location) throw new HttpError(403, 'HTTPS is required.');
          response.writeHead(308, {
            ...SECURITY_HEADERS, ...headers, Location: location, 'Cache-Control': 'no-store',
          });
          response.end();
          return;
        }
      }
      if (request.method === 'OPTIONS') {
        if (!request.headers.origin) throw new HttpError(403, 'Request origin is required.');
        response.writeHead(204, {
          ...SECURITY_HEADERS, ...headers, 'Access-Control-Max-Age': '600', 'Cache-Control': 'no-store',
        });
        response.end();
        return;
      }

      const url = new URL(request.url ?? '/', 'http://localhost');
      if (request.method === 'GET' && url.pathname === '/api/health') {
        await store.health();
        // `database` is the account backend this process depends on: Postgres when DATABASE_URL is
        // real, Supabase Auth otherwise. `store` names which one answered, so an operator never has
        // to guess which path is live.
        json(response, 200, { api: 'ok', database: 'ok', store: storeLabel }, headers);
        return;
      }

      // Which voice will speak: an engine name and two voice ids, never the key. Public because the
      // client needs it to label its own controls before it presses anything.
      if (request.method === 'GET' && url.pathname === '/api/voice/status') {
        json(response, 200, tts.status(), headers);
        return;
      }

      /**
       * Speech out. The browser sends text and receives audio: the provider, the permanent key and
       * the request's exact SSML all stay on this side. The response names the voice that actually
       * spoke, so the UI can report it instead of guessing.
       */
      if (request.method === 'POST' && url.pathname === '/api/voice/tts') {
        ensureSameOrigin(request, allowedOrigin);
        const clientKey = request.socket?.remoteAddress ?? 'unknown';
        if (!ttsAllowed(clientKey)) {
          throw new HttpError(429, 'Too many voice requests in the last minute. Try again shortly.');
        }
        const input = await readJson(request);
        const text = typeof input?.text === 'string' ? input.text.trim() : '';
        if (!text) throw new HttpError(400, 'Text is required.');
        if (text.length > TTS_MAX_CHARS) {
          throw new HttpError(400, `Text must be at most ${TTS_MAX_CHARS} characters.`);
        }
        if (!TTS_LANGS.includes(input?.lang)) {
          throw new HttpError(400, `Choose one of these voice languages: ${TTS_LANGS.join(', ')}.`);
        }
        let speech;
        try {
          speech = await tts.synthesize({ text, lang: input.lang, rate: input?.rate });
        } catch (cause) {
          // A typed failure carries its own status; anything else is a real bug and keeps its 500.
          if (cause instanceof TtsError) throw new HttpError(cause.status, cause.message);
          throw cause;
        }
        response.writeHead(200, {
          ...SECURITY_HEADERS,
          ...headers,
          'Content-Type': speech.contentType,
          'Content-Length': speech.audio.byteLength,
          'Cache-Control': 'private, no-store',
          'X-Voice-Id': speech.voice,
          'X-Voice-Lang': speech.lang,
        });
        response.end(Buffer.from(speech.audio));
        return;
      }

      // The realtime path is OPTIONAL. This status route is public but only ever names a boolean;
      // the permanent key stays in the process. The client uses it to choose its honest label and
      // to fall back to the browser loop without a failed network round-trip first.
      if (request.method === 'GET' && url.pathname === '/api/voice/realtime/status') {
        // `configured` is "a key is present"; `enabled` is the deployment switch. The UI needs both
        // to tell "ask your admin to turn it on" apart from "this build never had a key".
        json(response, 200, { configured: Boolean(openaiRealtimeKey), enabled: onlineVoiceEnabled }, headers);
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/voice/realtime/session') {
        ensureSameOrigin(request, allowedOrigin);
        // The deployment-level switch: off means no paid session is minted, whatever the body says.
        if (!onlineVoiceEnabled) {
          throw new HttpError(503, 'Online AI voice is disabled on this server. The browser voice stays available.');
        }
        // A live audio session is billable and tied to a person, unlike the text-to-speech route.
        // Requiring a signed-in account also gives the rate limit a stable identity.
        const user = await requireUser(request);
        if (!openaiRealtimeKey) {
          throw new HttpError(503, 'Realtime voice is not configured on this server. The browser voice will be used.');
        }
        const clientKey = `${user.profile.id}:${request.socket?.remoteAddress ?? 'unknown'}`;
        const input = await readJson(request);
        const check = validateRealtimeSessionBody(input);
        if (!check.ok) throw new HttpError(check.status, check.message);
        const lang = check.lang;
        // The budget is spent only for a body that would actually have started a session.
        if (!realtimeAllowed(clientKey)) {
          throw new HttpError(429, 'Too many realtime voice sessions. Try again in a few minutes.');
        }
        try {
          const secret = await createRealtimeSecret({
            apiKey: openaiRealtimeKey,
            lang,
            model: openaiRealtimeModel,
            voice: openaiRealtimeVoice,
            brief: typeof curriculumBrief === 'function' ? curriculumBrief() : curriculumBrief,
          });
          json(response, 200, {
            clientSecret: secret.value,
            expiresAt: secret.expiresAt,
            model: secret.model,
            voice: secret.voice,
            maxSessionSeconds: secret.maxSessionSeconds ?? REALTIME_MAX_SESSION_SECONDS,
          }, headers);
          return;
        } catch (error) {
          if (error?.code === 'realtime-rate-limited') {
            throw new HttpError(429, 'The realtime voice service is rate-limited. Try again in a moment.');
          }
          if (error?.code === 'realtime-bad-lang') throw new HttpError(400, 'That realtime language is not supported.');
          if (error?.code === 'realtime-unconfigured') {
            throw new HttpError(503, 'Realtime voice is not configured on this server. The browser voice will be used.');
          }
          logger.warn?.('Realtime voice request failed.', error?.code ?? error?.name ?? 'unknown');
          throw new HttpError(502, 'The realtime voice service is unavailable. The browser voice will be used.');
        }
      }

      // The AI interviewer's evaluator. Text only: one question, one answer, one validated
      // evaluation. The answer text is never logged, and an unconfigured key is a 503 the client
      // understands (it falls back to the deterministic rubric), not a 500.
      if (request.method === 'POST' && url.pathname === '/api/interview/evaluate') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request);
        if (!openaiInterviewKey) {
          json(response, 503, {
            error: 'The AI evaluator is not configured on this server. The built-in rubric will be used.',
            code: 'ai-unconfigured',
          }, headers);
          return;
        }
        const clientKey = `${user.profile.id}:${request.socket?.remoteAddress ?? 'unknown'}`;
        if (!interviewAllowed(clientKey)) {
          throw new HttpError(429, 'Too many AI evaluations. Try again in a few minutes — the built-in rubric still works.');
        }
        const input = await readJson(request);
        const check = validateEvaluationBody(input);
        if (!check.ok) throw new HttpError(check.status, check.message);
        try {
          const result = await evaluateInterview({
            apiKey: openaiInterviewKey,
            model: interviewModel,
            value: check.value,
            // Trace the call for this learner without touching the request the evaluator builds.
            fetchImpl: aiObservability.wrapFetch({
              fetchImpl: globalThis.fetch,
              distinctId: user.profile.id,
              spanName: 'interview_evaluation',
            }),
          });
          json(response, 200, { evaluation: result.evaluation, model: result.model, source: 'ai' }, headers);
          return;
        } catch (error) {
          if (error?.code === 'ai-rate-limited') {
            json(response, 429, {
              error: 'The AI evaluator is rate-limited. Try again shortly — the built-in rubric still works.',
              code: 'ai-rate-limited',
            }, headers);
            return;
          }
          if (error?.code === 'ai-bad-response') {
            logger.warn?.('AI interview evaluation was malformed.', 'ai-bad-response');
            json(response, 502, {
              error: 'The AI evaluator returned an unusable reply. The built-in rubric will be used.',
              code: 'ai-bad-response',
            }, headers);
            return;
          }
          logger.warn?.('AI interview evaluation failed.', error?.code ?? error?.name ?? 'unknown');
          json(response, 502, {
            error: 'The AI evaluator is unavailable. The built-in rubric will be used.',
            code: 'ai-unavailable',
          }, headers);
          return;
        }
      }

      if (request.method === 'GET' && url.pathname === '/api/auth/session') {
        const user = await getUser(request);
        if (!user) {
          // Exactly the shape the tests and older clients expect: no account, nothing else.
          json(response, 200, { user: null }, headers);
          return;
        }
        const resume = resumePosition(user.profile.progress);
        json(response, 200, {
          user: toPublicUser(user.profile, user.authUser.email ?? ''),
          // Omitted when the account has no saved position, so the response stays additive.
          ...(resume ? { resume } : {}),
        }, headers);
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/auth/presence') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request);
        await store.touchProfile(user.profile.id, new Date(now()));
        const profile = await store.getProfile(user.profile.id);
        json(response, 200, { user: toPublicUser(profile, user.authUser.email ?? '') }, headers);
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/auth/sign-in-event') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request);
        const input = await readJson(request);
        await store.recordSignInEvent(user.profile.id, signInProvider(input, user.authUser), new Date(now()));
        json(response, 200, { ok: true }, headers);
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/progress/snapshot') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request);
        const progress = validateProgress(await readJson(request));
        await store.saveProgress(user.profile.id, progress, new Date(now()));
        json(response, 200, { ok: true }, headers);
        return;
      }

      /**
       * Per-course NumPy progress: `load` returns the caller's own payload, `save` replaces it.
       * Same-origin checked and identity taken from the JWT — the body never names a user. A static
       * deployment has no API here, which the client reports as "local only" instead of an error.
       */
      if (request.method === 'POST' && url.pathname === '/api/numpy/progress') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request);
        const input = await readJson(request);
        const action = input?.action;
        if (action === 'load') {
          const payload = await store.getNumpyProgress(user.profile.id);
          json(response, 200, { ok: true, payload: payload ?? {} }, headers);
          return;
        }
        if (action === 'save') {
          const payload = validateNumpyPayload(input.payload);
          await store.saveNumpyProgress(user.profile.id, payload, new Date(now()));
          json(response, 200, { ok: true, saved: Object.keys(payload).length }, headers);
          return;
        }
        throw new HttpError(400, 'action must be load or save.');
      }

      /**
       * Per-course ML progress. This is the same API shape as NumPy but a different route, column
       * and key family: an ML save can never replace a NumPy payload, and a NumPy key is rejected.
       * A static deployment has no API here; the client falls back to save_my_ml_progress.
       */
      if (request.method === 'POST' && url.pathname === '/api/ml/progress') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request);
        const input = await readJson(request);
        const action = input?.action;
        if (action === 'load') {
          const payload = await store.getMlProgress(user.profile.id);
          json(response, 200, { ok: true, payload: payload ?? {} }, headers);
          return;
        }
        if (action === 'save') {
          const payload = validateMlPayload(input.payload);
          await store.saveMlProgress(user.profile.id, payload, new Date(now()));
          json(response, 200, { ok: true, saved: Object.keys(payload).length }, headers);
          return;
        }
        throw new HttpError(400, 'action must be load or save.');
      }

      /**
       * Per-course Deep Learning progress. Same shape as ML but its own route, column and key
       * family: a DL save can never replace NumPy or ML records, and their keys are rejected. A
       * static deployment has no API here; the client falls back to save_my_dl_progress.
       */
      if (request.method === 'POST' && url.pathname === '/api/dl/progress') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request);
        const input = await readJson(request);
        const action = input?.action;
        if (action === 'load') {
          const payload = await store.getDlProgress(user.profile.id);
          json(response, 200, { ok: true, payload: payload ?? {} }, headers);
          return;
        }
        if (action === 'save') {
          const payload = validateDlPayload(input.payload);
          await store.saveDlProgress(user.profile.id, payload, new Date(now()));
          json(response, 200, { ok: true, saved: Object.keys(payload).length }, headers);
          return;
        }
        throw new HttpError(400, 'action must be load or save.');
      }

      /**
       * Per-course DSA progress. Same shape as Deep Learning but its own route, column and key
       * family: a DSA save can never replace NumPy, ML or Deep Learning records, and their keys are
       * rejected. A static deployment has no API here; the client falls back to save_my_dsa_progress.
       */
      if (request.method === 'POST' && url.pathname === '/api/dsa/progress') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request);
        const input = await readJson(request);
        const action = input?.action;
        if (action === 'load') {
          const payload = await store.getDsaProgress(user.profile.id);
          json(response, 200, { ok: true, payload: payload ?? {} }, headers);
          return;
        }
        if (action === 'save') {
          const payload = validateDsaPayload(input.payload);
          await store.saveDsaProgress(user.profile.id, payload, new Date(now()));
          json(response, 200, { ok: true, saved: Object.keys(payload).length }, headers);
          return;
        }
        throw new HttpError(400, 'action must be load or save.');
      }

      /**
       * Per-course LLM progress. Same shape as DSA but its own route, column and key family: an LLM
       * save can never replace NumPy, ML, Deep Learning or DSA records, and their keys are rejected.
       * A static deployment has no API here; the client falls back to save_my_llm_progress.
       */
      if (request.method === 'POST' && url.pathname === '/api/llm/progress') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request);
        const input = await readJson(request);
        const action = input?.action;
        if (action === 'load') {
          const payload = await store.getLlmProgress(user.profile.id);
          json(response, 200, { ok: true, payload: payload ?? {} }, headers);
          return;
        }
        if (action === 'save') {
          const payload = validateLlmPayload(input.payload);
          await store.saveLlmProgress(user.profile.id, payload, new Date(now()));
          json(response, 200, { ok: true, saved: Object.keys(payload).length }, headers);
          return;
        }
        throw new HttpError(400, 'action must be load or save.');
      }

      /**
       * Per-course Agentic AI progress. Its own route, column and key family: section records,
       * the capstone checklist, the resume pointer and per-topic saved code. Another course's key
       * is rejected. A static deployment has no API here; the client falls back to
       * save_my_agentic_progress. The larger body limit is only on this route.
       */
      if (request.method === 'POST' && url.pathname === '/api/agentic/progress') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request);
        const input = await readJson(request, AGENTIC_MAX_BODY_BYTES);
        const action = input?.action;
        if (action === 'load') {
          const payload = await store.getAgenticProgress(user.profile.id);
          json(response, 200, { ok: true, payload: payload ?? {} }, headers);
          return;
        }
        if (action === 'save') {
          const payload = validateAgenticPayload(input.payload);
          await store.saveAgenticProgress(user.profile.id, payload, new Date(now()));
          json(response, 200, { ok: true, saved: Object.keys(payload).length }, headers);
          return;
        }
        throw new HttpError(400, 'action must be load or save.');
      }

      if (request.method === 'GET' && url.pathname === '/api/admin/users') {
        await requireAdmin(request);
        const [authUsers, profiles, recentSignIns] = await Promise.all([
          listAllAuthUsers(supabaseAdmin),
          store.listAdminUsers(),
          store.listRecentSignIns(50),
        ]);
        const authById = new Map(authUsers.map((user) => [user.id, user]));
        const users = profiles.map((profile) => {
          const authUser = authById.get(profile.id);
          if (!authUser) throw new Error(`Auth user is missing for profile ${profile.id}.`);
          const lastSeenAt = profile.lastSeenAt?.getTime?.() ?? 0;
          return {
            id: profile.id,
            email: authUser.email ?? '',
            name: profile.name,
            role: profile.role,
            status: profile.status,
            createdAt: profile.createdAt.toISOString(),
            lastSignInAt: authUser.last_sign_in_at ?? null,
            lastSeenAt: profile.lastSeenAt?.toISOString?.() ?? null,
            online: lastSeenAt > 0 && now() - lastSeenAt <= ONLINE_WINDOW_MS,
            progress: profile.progress ? {
              xp: profile.progress.xp,
              streakCurrent: profile.progress.streakCurrent,
              practicedCount: profile.progress.practicedCount,
              doneRecords: profile.progress.doneRecords,
              studyMinutes: profile.progress.studyMinutes,
              studyDays: profile.progress.studyDays,
              openMistakes: profile.progress.openMistakes,
              updatedAt: profile.progress.updatedAt.toISOString(),
            } : null,
          };
        });
        const cutoff = now() - 30 * 24 * 60 * 60 * 1000;
        json(response, 200, {
          users,
          recentSignIns: recentSignIns.map((signIn) => ({
            id: signIn.id,
            email: authById.get(signIn.userId)?.email ?? '',
            name: signIn.name,
            provider: signIn.provider,
            signedInAt: signIn.signedInAt.toISOString(),
          })),
          summary: {
            total: users.length,
            online: users.filter((user) => user.online).length,
            active30Days: users.filter((user) => user.lastSignInAt
              && new Date(user.lastSignInAt).getTime() >= cutoff).length,
          },
        }, headers);
        return;
      }

      if (request.method === 'GET' && url.pathname === '/api/c/status') {
        json(response, 200, cExecutor.status(), headers);
        return;
      }

      /**
       * Compile + run C. The source is forwarded to Judge0, never executed in this process; a
       * missing JUDGE0_URL is a 503 the UI renders honestly instead of pretending to compile.
       */
      if (request.method === 'POST' && url.pathname === '/api/c/execute') {
        ensureSameOrigin(request, allowedOrigin);
        // Running C is a tool, not a learner record: it must work before sign-up too. The budget
        // is keyed by the caller, so an anonymous visitor still cannot hammer the compiler.
        const user = await requireUser(request).catch(() => null);
        const clientKey = `${user?.profile?.id ?? 'anon'}:${request.socket?.remoteAddress ?? 'unknown'}`;
        if (!cExecutor.allow(clientKey)) {
          throw new HttpError(429, 'Too many compile requests. Try again in a minute.');
        }
        const input = await readJson(request);
        try {
          json(response, 200, await cExecutor.run(input), headers);
        } catch (cause) {
          if (cause instanceof CExecError) throw new HttpError(cause.status, cause.message);
          throw cause;
        }
        return;
      }

      if (request.method === 'GET' && url.pathname === '/api/java/status') {
        json(response, 200, javaExecutor.status(), headers);
        return;
      }

      /**
       * Compile + run Java. Same contract as C: forwarded to Judge0, never executed in-process, and a
       * missing compiler is a 503 the UI renders honestly.
       */
      if (request.method === 'POST' && url.pathname === '/api/java/execute') {
        ensureSameOrigin(request, allowedOrigin);
        const user = await requireUser(request).catch(() => null);
        const clientKey = `${user?.profile?.id ?? 'anon'}:${request.socket?.remoteAddress ?? 'unknown'}`;
        if (!javaExecutor.allow(clientKey)) {
          throw new HttpError(429, 'Too many compile requests. Try again in a minute.');
        }
        const input = await readJson(request);
        try {
          json(response, 200, await javaExecutor.run(input), headers);
        } catch (cause) {
          if (cause instanceof JavaExecError) throw new HttpError(cause.status, cause.message);
          throw cause;
        }
        return;
      }

      const statusMatch = request.method === 'PATCH'
        ? url.pathname.match(/^\/api\/admin\/users\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/status$/i)
        : null;
      if (statusMatch) {
        ensureSameOrigin(request, allowedOrigin);
        await requireAdmin(request);
        const input = await readJson(request);
        if (!['active', 'disabled'].includes(input?.status)) {
          throw new HttpError(400, 'Choose a valid account status.');
        }
        const target = await store.getProfile(statusMatch[1]);
        if (!target) throw new HttpError(404, 'User not found.');
        if (target.role === 'admin') throw new HttpError(400, 'Administrator accounts cannot be disabled here.');
        await store.updateStatus(target.id, input.status);
        json(response, 200, { ok: true }, headers);
        return;
      }

      json(response, 404, { error: 'Not found.' }, headers);
    } catch (error) {
      if (response.headersSent) {
        response.destroy();
        logger.error?.('Supabase API response failed after headers were sent.', error?.code ?? error?.name);
        return;
      }
      if (error instanceof HttpError) {
        json(response, error.status, { error: error.message }, headers);
        return;
      }
      logger.error?.('Supabase API request failed.', error?.code ?? error?.name ?? 'unknown');
      json(response, 500, { error: 'The account service could not complete the request.' }, headers);
    }
  });

  return server;
}
