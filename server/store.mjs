import { PrismaClient } from '@prisma/client';

/** The name to show for an account whose profile row is missing, or has no display name yet. */
function fallbackName(authUser) {
  const named = authUser?.user_metadata?.display_name;
  if (typeof named === 'string' && named.trim()) return named.trim();
  return (authUser?.email ?? '').split('@')[0] ?? '';
}

export function createSupabaseStore(prisma = new PrismaClient()) {
  const shape = (profile) => ({
    id: profile.id,
    name: profile.displayName,
    role: profile.role,
    status: profile.status,
    createdAt: profile.createdAt,
    lastSeenAt: profile.lastSeenAt,
    email: profile.email ?? '',
    // The account's resume position lives on the progress row. It is exposed here so the session
    // endpoint can answer "where was this learner?" without a second query.
    progress: profile.progress ?? null,
  });

  return {
    name: 'prisma',

    async close() {
      await prisma.$disconnect();
    },

    async health() {
      await prisma.$queryRaw`SELECT 1`;
    },

    /**
     * The profile, CREATED ON DEMAND if the database trigger never ran.
     *
     * Why this is not `findUnique`: a missing row made the API answer "profile unavailable", which —
     * now that an account is required for every learning surface — locks a legitimately authenticated
     * learner out of the whole product because of a database trigger they cannot see. The two
     * reliable ways a row goes missing are a migration applied without its trigger and a signup that
     * raced it, and neither is the learner's fault.
     *
     * `upsert` is safe in every direction that matters:
     *   · IDEMPOTENT — `id` is the primary key, and `update` touches nothing at all, so concurrent
     *     calls cannot produce a duplicate row or clobber an existing one;
     *   · a learner can only create a row FOR THEMSELVES, because `id` comes from the verified bearer
     *     token, never from a request body;
     *   · `role` and `status` are NOT written, so the database defaults (`user`, `active`) apply and
     *     this path can never mint an administrator or silently re-enable a banned account — the
     *     caller still checks `status` afterwards and rejects a disabled one.
     */
    async getProfile(userId, authUser) {
      const profile = await prisma.profile.upsert({
        where: { id: userId },
        update: {},
        create: {
          id: userId,
          displayName: fallbackName(authUser),
          email: authUser?.email ?? null,
        },
      });
      return shape(profile);
    },

    async touchProfile(userId, now = new Date()) {
      return prisma.profile.update({
        where: { id: userId },
        data: { lastSeenAt: now },
      });
    },

    async recordSignInEvent(userId, provider, signedInAt = new Date()) {
      return prisma.signInEvent.create({
        data: { userId, provider, signedInAt },
      });
    },

    async listRecentSignIns(limit = 50) {
      const events = await prisma.signInEvent.findMany({
        take: limit,
        orderBy: { signedInAt: 'desc' },
        include: { user: { select: { displayName: true } } },
      });
      return events.map((event) => ({
        id: event.id,
        userId: event.userId,
        name: event.user.displayName,
        provider: event.provider,
        signedInAt: event.signedInAt,
      }));
    },

    async saveProgress(userId, progress, now = new Date()) {
      return prisma.progressSnapshot.upsert({
        where: { userId },
        create: { userId, ...progress, updatedAt: now },
        update: { ...progress, updatedAt: now },
      });
    },

    /**
     * The caller's own NumPy payload, or null when the account has never synced. Read defensively:
     * a row written by a future release must not crash an older client, so malformed JSON is null.
     */
    async getNumpyProgress(userId) {
      const row = await prisma.numpyProgress.findUnique({ where: { userId } });
      if (!row) return null;
      try {
        const parsed = JSON.parse(row.payload);
        return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
      } catch {
        return null;
      }
    },

    async saveNumpyProgress(userId, payload, now = new Date()) {
      const text = JSON.stringify(payload);
      return prisma.numpyProgress.upsert({
        where: { userId },
        create: { userId, payload: text, updatedAt: now },
        update: { payload: text, updatedAt: now },
      });
    },

    /**
     * The caller's own ML payload, stored on the snapshot row beside — never inside — NumPy's
     * `per_course` column. A missing row is null; malformed JSON is null rather than a crash.
     */
    async getMlProgress(userId) {
      const row = await prisma.progressSnapshot.findUnique({
        where: { userId },
        select: { mlPerCourse: true },
      });
      if (!row) return null;
      const parsed = row.mlPerCourse;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    },

    /** Course-only ML write: the aggregate counters and NumPy payload are never in this update. */
    async saveMlProgress(userId, payload, now = new Date()) {
      return prisma.progressSnapshot.upsert({
        where: { userId },
        create: { userId, mlPerCourse: payload, updatedAt: now },
        update: { mlPerCourse: payload, updatedAt: now },
      });
    },

    /**
     * The caller's own Deep Learning payload, stored on the snapshot row beside — never inside —
     * NumPy's `per_course` or ML's `ml_per_course`. A missing row is null; malformed JSON is null.
     */
    async getDlProgress(userId) {
      const row = await prisma.progressSnapshot.findUnique({
        where: { userId },
        select: { dlPerCourse: true },
      });
      if (!row) return null;
      const parsed = row.dlPerCourse;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    },

    /** Course-only Deep Learning write: no counters, no resume position, no other course payload. */
    async saveDlProgress(userId, payload, now = new Date()) {
      return prisma.progressSnapshot.upsert({
        where: { userId },
        create: { userId, dlPerCourse: payload, updatedAt: now },
        update: { dlPerCourse: payload, updatedAt: now },
      });
    },

    /**
     * The caller's own DSA payload, stored on the snapshot row beside — never inside — the other
     * three courses' payloads. A missing row is null; malformed JSON is null rather than a crash.
     */
    async getDsaProgress(userId) {
      const row = await prisma.progressSnapshot.findUnique({
        where: { userId },
        select: { dsaPerCourse: true },
      });
      if (!row) return null;
      const parsed = row.dsaPerCourse;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    },

    /** Course-only DSA write: no counters, no resume position, no other course payload. */
    async saveDsaProgress(userId, payload, now = new Date()) {
      return prisma.progressSnapshot.upsert({
        where: { userId },
        create: { userId, dsaPerCourse: payload, updatedAt: now },
        update: { dsaPerCourse: payload, updatedAt: now },
      });
    },

    /**
     * The caller's own LLM payload, stored on the snapshot row beside — never inside — the other
     * four courses' payloads. A missing row is null; malformed JSON is null rather than a crash.
     */
    async getLlmProgress(userId) {
      const row = await prisma.progressSnapshot.findUnique({
        where: { userId },
        select: { llmPerCourse: true },
      });
      if (!row) return null;
      const parsed = row.llmPerCourse;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    },

    /** Course-only LLM write: no counters, no resume position, no other course payload. */
    async saveLlmProgress(userId, payload, now = new Date()) {
      return prisma.progressSnapshot.upsert({
        where: { userId },
        create: { userId, llmPerCourse: payload, updatedAt: now },
        update: { llmPerCourse: payload, updatedAt: now },
      });
    },

    /**
     * The caller's own Agentic AI payload, stored on the snapshot row beside — never inside — the
     * other five courses' payloads. A missing row is null; malformed JSON is null rather than a
     * crash.
     */
    async getAgenticProgress(userId) {
      const row = await prisma.progressSnapshot.findUnique({
        where: { userId },
        select: { agenticPerCourse: true },
      });
      if (!row) return null;
      const parsed = row.agenticPerCourse;
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
    },

    /** Course-only Agentic AI write: no counters, no resume position, no other course payload. */
    async saveAgenticProgress(userId, payload, now = new Date()) {
      return prisma.progressSnapshot.upsert({
        where: { userId },
        create: { userId, agenticPerCourse: payload, updatedAt: now },
        update: { agenticPerCourse: payload, updatedAt: now },
      });
    },

    async listAdminUsers() {
      const profiles = await prisma.profile.findMany({
        include: { progress: true },
        orderBy: { createdAt: 'desc' },
      });
      return profiles.map((profile) => ({
        id: profile.id,
        name: profile.displayName,
        email: profile.email ?? '',
        role: profile.role,
        status: profile.status,
        createdAt: profile.createdAt,
        lastSeenAt: profile.lastSeenAt,
        progress: profile.progress,
      }));
    },

    async updateStatus(userId, status) {
      return prisma.profile.update({
        where: { id: userId },
        data: { status },
      });
    },
  };
}
