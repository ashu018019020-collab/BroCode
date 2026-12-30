import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { AppState, Note } from '../../types';
import type { ExamWriteEntry } from '../assessment/exam';
import { bankAttempt } from '../platform/keys';
import { checkAvatar, avatarRejection } from '../platform/avatar';
import { addStudy, today } from '../learning/study';
import { accountStorageKey, subscribeStorageAccount } from './account';

const KEY = 'aiml:state:v1';

/**
 * A brand-new learner's state.
 *
 * `profile.name` is deliberately EMPTY, and that is a privacy rule rather than an oversight.
 *
 * This field used to ship as a real person's name (the project owner's). Because `defaultState()`
 * seeds every new account and every form that reads it, that produced two defects at once: a new
 * learner's dashboard greeted them by a stranger's name, and the onboarding form was PRE-FILLED with
 * it — application-controlled personal data leaking into a fresh account, which is exactly what a
 * production auth flow must never do. Signup collects the real name and the Supabase-backed store
 * returns it as `user.name`; onboarding asks for it again only when it is still blank.
 *
 * The rest of the profile is a neutral starting point (a goal, a level, a daily target), not personal
 * data: those are product defaults the learner then edits.
 */
export const defaultState = (): AppState => ({
  version: 1,
  profile: { name: '', goal: 'Programming & Software Development', level: 'Beginner', dailyMinutes: 60, onboarded: false },
  xp: 0,
  streak: { current: 0, last: '' },
  attempts: {},
  bookmarks: [],
  mistakes: [],
  review: {},
  interviewAnswers: {},
  defenseAnswers: {},
  savedCode: {},
  settings: { reduceMotion: false },
  activity: {},
  study: {},
  notes: [],
  jobPrep: {},
  readNotifs: [],
  learning: {},
});

/**
 * Make a stored or imported record safe for every reader, without dropping good data.
 *
 * `importProgress` spreads a learner-supplied JSON file into state; older local records also
 * predate fields added since. A string where a map is expected (or a missing `settings`/
 * `streak`/profile field) is how a bad backup put the whole app into its error boundary.
 */
export function sanitizeState(s: AppState): AppState {
  if (typeof s.xp !== 'number' || !isFinite(s.xp) || s.xp < 0) s.xp = 0;
  for (const k of ['mistakes', 'bookmarks'] as const) if (!Array.isArray(s[k])) s[k] = [];
  for (const k of ['attempts', 'review', 'interviewAnswers', 'defenseAnswers', 'savedCode', 'activity', 'study', 'jobPrep'] as const) if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
  // A stored record can be hand-edited or corrupted: `activity` and `study` are read as numbers
  // (bar heights, heat grid, study totals), so a string or NaN entry is dropped rather than kept.
  for (const k of ['activity', 'study'] as const) s[k] = numberMap(s[k]);
  if (!Array.isArray(s.notes)) s.notes = [];
  if (!Array.isArray(s.readNotifs)) s.readNotifs = [];
  const baseProfile = defaultState().profile;
  if (!s.profile || typeof s.profile !== 'object' || Array.isArray(s.profile)) s.profile = baseProfile;
  if (typeof s.profile.name !== 'string') s.profile.name = '';
  if (typeof s.profile.goal !== 'string' || !s.profile.goal) s.profile.goal = baseProfile.goal;
  if (typeof s.profile.level !== 'string' || !s.profile.level) s.profile.level = baseProfile.level;
  if (typeof s.profile.dailyMinutes !== 'number' || !isFinite(s.profile.dailyMinutes) || s.profile.dailyMinutes <= 0) s.profile.dailyMinutes = baseProfile.dailyMinutes;
  if (typeof s.profile.onboarded !== 'boolean') s.profile.onboarded = false;
  if (s.profile.avatar !== undefined && typeof s.profile.avatar !== 'string') delete s.profile.avatar;
  if (!s.settings || typeof s.settings !== 'object' || Array.isArray(s.settings)) s.settings = { reduceMotion: false };
  if (typeof s.settings.reduceMotion !== 'boolean') s.settings.reduceMotion = false;
  if (s.settings.autoAdvance !== undefined && typeof s.settings.autoAdvance !== 'boolean') delete s.settings.autoAdvance;
  if (!s.streak || typeof s.streak !== 'object' || Array.isArray(s.streak)) s.streak = { current: 0, last: '' };
  if (typeof s.streak.current !== 'number' || !isFinite(s.streak.current) || s.streak.current < 0) s.streak.current = 0;
  if (typeof s.streak.last !== 'string') s.streak.last = '';
  // The resume position is optional and may come from an older build, a hand-edited progress file
  // or the account API. Only two strings are ever kept; anything else is discarded rather than being
  // passed to the route builder.
  if (!s.learning || typeof s.learning !== 'object' || Array.isArray(s.learning)) s.learning = {};
  if (typeof s.learning.lastSectionId !== 'string') delete s.learning.lastSectionId;
  if (typeof s.learning.lastStage !== 'string') delete s.learning.lastStage;
  // One-time rename: the old goal named ROLES ("AI Engineer / GenAI / Agentic AI"); the profile
  // now carries a FIELD OF STUDY (Onboarding/Settings' pickers). Existing states migrate so no
  // chip keeps printing the retired string.
  if (s.profile.goal === 'AI Engineer / GenAI / Agentic AI') s.profile.goal = 'Programming & Software Development';
  return s;
}

function load(key = accountStorageKey(KEY)): AppState {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw);
    return sanitizeState({ ...defaultState(), ...parsed });
  } catch {
    return defaultState();
  }
}

let state: AppState = load();
const listeners = new Set<() => void>();

function getState(): AppState { return state; }

subscribeStorageAccount(() => {
  state = load();
  listeners.forEach((listener) => listener());
});

export function setState(patch: (s: AppState) => AppState) {
  state = patch(state);
  try { localStorage.setItem(accountStorageKey(KEY), JSON.stringify(state)); } catch { /* quota — keep in-memory */ }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; }

export function useStore(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}

/**
 * Read the current state outside React. Async flows (running a whole notebook cell by cell)
 * must check what is REALLY stored right now instead of the snapshot their render captured,
 * otherwise the first cell's write would look like it never happened. Read-only: writes still
 * go through setState/recordAttempt/addXp.
 */
export function stateSnapshot(): AppState {
  return state;
}

/**
 * Remember the lesson the learner is actually looking at.
 *
 * Written by the lesson page on every section/stage change. It is a plain assignment, not a
 * timestamped log: the only consumer is "Continue Learning", which needs ONE answer, and rewriting
 * the whole state on every render would be a write for no new information. The identity check also
 * keeps a `setState` loop out of the lesson page.
 */
export function recordLessonVisit(sectionId: string, stage: string) {
  if (!sectionId || !stage) return;
  const current = stateSnapshot().learning ?? {};
  if (current.lastSectionId === sectionId && current.lastStage === stage) return;
  setState((s) => ({ ...s, learning: { lastSectionId: sectionId, lastStage: stage } }));
}

/**
 * Adopt the resume position the account service reported, WITHOUT overwriting this device's own.
 *
 * A learner who read lesson 12 on their laptop and then opens the app on a phone has no local
 * position on the phone, so the synced one is the correct answer. The reverse is also true: a
 * device that already knows where the learner stopped is newer than the last successful sync, and
 * must not be dragged backwards by a snapshot taken before that lesson was opened.
 */
export function adoptRemoteResume(position: { sectionId?: string; stage?: string } | null | undefined) {
  const sectionId = position?.sectionId;
  const stage = position?.stage;
  if (typeof sectionId !== 'string' || !sectionId || typeof stage !== 'string' || !stage) return;
  const current = stateSnapshot().learning ?? {};
  if (current.lastSectionId) return;
  setState((s) => ({ ...s, learning: { lastSectionId: sectionId, lastStage: stage } }));
}

// ---- helpers ----
/**
 * Today's key, re-exported from the engine rather than being a second copy of the same rule.
 *
 * XP, the streak and study time all bucket by this string. Two implementations of 'YYYY-MM-DD'
 * (one local, one UTC) is exactly how a dashboard ends up showing tonight's streak next to a hole
 * in tonight's study — so the format has one owner, `engine/study.ts`, and everything else asks it.
 * Pages keep importing it from here; an ENGINE must import it from `engine/study.ts` directly, or
 * the pure layer ends up importing the store back.
 */
export { today };

/**
 * Add measured study time to a day (`key` defaults to today).
 *
 * Called by the session tracker on a slow timer — tens of seconds, never per second. `setState`
 * serialises the WHOLE state and writes localStorage synchronously, so a per-second tick would cost
 * a full `JSON.stringify` every second for a number nobody is looking at until this page opens.
 * A refused amount (bad key, zero, negative) costs no write at all.
 */
export function addStudySeconds(seconds: number, key = today()) {
  const before = stateSnapshot().study ?? {};
  const study = addStudy(before, seconds, key);
  if (study === before) return;
  setState((s) => ({ ...s, study }));
}

/**
 * Store the profile photo.
 *
 * A data URL, and only ever a small one: the caller `Progress.tsx` draws the picked image onto a
 * 128×128 canvas first, because the original file would be re-serialised on every single store
 * write (a phone photo would turn this state into megabytes).
 *
 * The canvas is a good-faith guarantee, not a check — this function is also reachable from an
 * imported progress file, so it applies `checkAvatar` (see `core/platform/avatar.ts`) rather than
 * assuming its caller. A refused value clears the photo instead of storing something unusable.
 */
export function setAvatar(dataUrl: string) {
  const avatar = dataUrl ? checkAvatar(dataUrl) : null;
  if (avatar && !avatar.ok) avatarNotice = avatarRejection(avatar.reason);
  const value = avatar?.ok ? avatar.value : '';
  setState((s) => ({ ...s, profile: { ...s.profile, avatar: value } }));
}

/**
 * Clear the learning record while keeping the learner's profile and preferences.
 *
 * The Settings button calls itself a progress reset, and its own note promises that only the
 * learning record is cleared. `setState(() => defaultState())` also wiped the typed name, avatar,
 * goal, level, daily target, reduce-motion choice and auto-advance setting. Profile, settings,
 * bookmarks, job-prep ticks and read notifications stay; counters, attempts, mistakes, review,
 * written answers, saved code, activity, study time, notes and the resume position are cleared.
 */
export function resetLearningState(s: AppState): AppState {
  return {
    ...s,
    xp: 0,
    streak: { current: 0, last: '' },
    attempts: {},
    mistakes: [],
    review: {},
    interviewAnswers: {},
    defenseAnswers: {},
    savedCode: {},
    activity: {},
    study: {},
    notes: [],
    learning: {},
  };
}

export function addXp(n: number, type?: string, label?: string) {
  setState((s) => ({
    ...s,
    xp: s.xp + n,
    activity: { ...s.activity, [today()]: (s.activity[today()] ?? 0) + n },
  }));
}

export function recordAttempt(key: string, attempt: Partial<AppState['attempts'][string]>) {
  setState((s) => ({
    ...s,
    attempts: { ...s.attempts, [key]: { ...s.attempts[key], ...attempt, ts: Date.now() } },
  }));
}

/**
 * Remove ONE attempt record. The C quiz's "Try again" needs its question to go back to unanswered,
 * so the module's answered count drops with it; `recordAttempt` only merges, and a record that
 * cannot be cleared would leave the hub reporting an answer the learner has taken back.
 */
export function forgetAttempt(key: string) {
  setState((s) => {
    if (!(key in s.attempts)) return s;
    const attempts = { ...s.attempts };
    delete attempts[key];
    return { ...s, attempts };
  });
}

// ---- written answers -------------------------------------------------------
/**
 * The single place a WRITTEN answer lives.
 *
 * Every surface that asks the learner to type something — the question bank, the per-stage Q&A
 * panel, the logic and debug drills, the final paper — stores its text in the same field of the
 * same attempt record, `Attempt.answer`. That field already existed (the exam wrote it through
 * `applyExamWrites`), so nothing new was invented and no stored progress needed migrating: an
 * answer written before this helper existed still reads back.
 *
 * The reason it is a helper instead of an inline write: typing used to be local component state,
 * so a refresh threw the answer away, and the mistake tracker had nothing to record and fell back
 * to placeholders like "(self-grade: galat)". One reader and one writer means a question answered
 * in the lesson is answered in the bank too.
 */
export function savedAnswer(state: AppState, key: string): string {
  return state.attempts[key]?.answer ?? '';
}

/**
 * Persist a written answer WITHOUT touching the grade. Setting `done` here would be a lie about
 * the learner's skill — typing an answer is not passing — so `saveAnswer` never moves a gate.
 */
export function saveAnswer(key: string, text: string) {
  recordAttempt(key, { answer: text });
}

/**
 * A controlled answer field backed by the store.
 *
 * Saves on a 400 ms debounce: the whole state is one JSON blob in localStorage, so writing on
 * every keystroke (as the interview box did) is wasteful, but waiting for a submit is worse —
 * a refresh or a closed tab mid-sentence used to lose the answer outright. The pending write is
 * flushed when the field's key changes (next question / next item) and when it unmounts.
 */
export function useSavedAnswer(key: string): [string, (value: string) => void] {
  const state = useStore();
  const stored = savedAnswer(state, key);
  const [local, setLocal] = useState(stored);
  const timer = useRef<number | undefined>(undefined);
  const scheduled = useRef<{ key: string; value: string } | null>(null);

  const flush = useCallback(() => {
    if (timer.current !== undefined) { window.clearTimeout(timer.current); timer.current = undefined; }
    const pending = scheduled.current;
    scheduled.current = null;
    if (pending && pending.value !== (stateSnapshot().attempts[pending.key]?.answer ?? '')) {
      saveAnswer(pending.key, pending.value);
    }
  }, []);

  // A new key means a new field: commit the old one, then show what is stored for the new one.
  // Deliberately keyed on `key` alone — re-running on every store change would overwrite the
  // text the learner is still typing with the last debounced value.
  useEffect(() => {
    flush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    setLocal(stateSnapshot().attempts[key]?.answer ?? '');
  }, [key, flush]);

  useEffect(() => () => flush(), [flush]);

  const set = useCallback((value: string) => {
    setLocal(value);
    scheduled.current = { key, value };
    if (timer.current !== undefined) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(flush, 400);
  }, [key, flush]);

  return [local, set];
}

export function bumpStreak() {
  const t = today();
  const s = getState();
  if (s.streak.last === t) return;
  const y = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const current = s.streak.last === y ? s.streak.current + 1 : 1;
  setState((st) => ({ ...st, streak: { current, last: t } }));
}

export function addMistake(m: Omit<AppState['mistakes'][number], 'id' | 'date' | 'attempts' | 'fixed'>) {
  setState((s) => ({
    ...s,
    mistakes: [{ ...m, id: `m${Date.now()}${Math.random().toString(36).slice(2, 6)}`, date: today(), attempts: 1, fixed: false }, ...s.mistakes].slice(0, 200),
  }));
}

/**
 * File a finished exam in ONE atomic write: attempts, mistakes, review resets,
 * XP and activity all land together, so a paper can never be half-saved (which
 * would otherwise inflate XP or lose wrong answers if the tab closed mid-loop).
 *
 * Nothing about a question the learner left UNGRADED reaches this function —
 * the caller filters those out, so an ungraded question can never be recorded
 * as wrong.
 */
export function applyExamWrites(entries: ExamWriteEntry[], xp: number) {
  if (!entries.length) return;
  const now = Date.now();
  setState((s) => {
    const attempts = { ...s.attempts };
    const review = { ...s.review };
    const fresh: AppState['mistakes'] = [];
    const stamp = new Date(now).toISOString();

    entries.forEach((e, i) => {
      // Through the key owner, not a hand-typed "qb:" string — a typo here would file every
      // graded exam answer under a key nothing else can read.
      const key = bankAttempt(e.questionId);
      attempts[key] = { ...(attempts[key] ?? {}), done: e.correct, tries: e.tries, answer: e.answer, ts: now };
      if (e.reviewReset) review[e.sectionId] = { level: 0, last: stamp };
      if (e.mistake) {
        fresh.push({ ...e.mistake, id: `m${now}${i}`, date: today(), attempts: 1, fixed: false });
      }
    });

    return {
      ...s,
      attempts,
      review,
      mistakes: [...fresh, ...s.mistakes].slice(0, 200),
      xp: s.xp + xp,
      activity: xp > 0 ? { ...s.activity, [today()]: (s.activity[today()] ?? 0) + xp } : s.activity,
    };
  });
}

// ---- notes ----
export const newNote = (partial: Partial<Note> = {}): Note => ({
  id: `n${Date.now()}${Math.random().toString(36).slice(2, 6)}`,
  title: '', body: '', tags: [], fav: false,
  created: Date.now(), updated: Date.now(),
  ...partial,
});

export function upsertNote(note: Note) {
  setState((s) => {
    const exists = s.notes.some((n) => n.id === note.id);
    const next = { ...note, updated: Date.now() };
    return { ...s, notes: exists ? s.notes.map((n) => (n.id === note.id ? next : n)) : [next, ...s.notes] };
  });
}

export function deleteNote(id: string) {
  setState((s) => ({ ...s, notes: s.notes.filter((n) => n.id !== id) }));
}

export function toggleNoteFav(id: string) {
  setState((s) => ({ ...s, notes: s.notes.map((n) => (n.id === id ? { ...n, fav: !n.fav, updated: Date.now() } : n)) }));
}

// ---- job-prep checklist ----
export function toggleJobPrep(id: string) {
  setState((s) => ({ ...s, jobPrep: { ...s.jobPrep, [id]: !s.jobPrep[id] } }));
}

// ---- notifications ----
export function markNotifsRead(ids: string[]) {
  setState((s) => ({ ...s, readNotifs: [...new Set([...s.readNotifs, ...ids])].slice(-300) }));
}

export function clearNotifs() {
  setState((s) => ({ ...s, readNotifs: [] }));
}

export function exportProgress() {
  const blob = new Blob([JSON.stringify(getState())], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = `ai-master-lab-progress-${today()}.json`; a.click();
  URL.revokeObjectURL(url);
}

/**
 * Why an imported photo was dropped, for the page to show once. Cleared on read, so a stale sentence
 * cannot reappear on the next import that had nothing wrong with it.
 */
let avatarNotice: string | null = null;

export function takeAvatarNotice(): string | null {
  const notice = avatarNotice;
  avatarNotice = null;
  return notice;
}

/** Keeps only the finite numeric entries of a persisted map (see `importProgress`). */
function numberMap(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!value || typeof value !== 'object' || Array.isArray(value)) return out;
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (typeof v === 'number' && isFinite(v)) out[k] = v;
  }
  return out;
}

export async function importProgress(file: File) {
  /**
   * A progress export is one JSON document of counters; ours is about a megabyte at full bank use.
   * Anything far past that is not an export, and parsing it would freeze the tab before the learner
   * gets any answer at all — so it is refused by SIZE, with the number, before `JSON.parse` runs.
   */
  const IMPORT_MAX_BYTES = 8 * 1024 * 1024;
  if (file.size > IMPORT_MAX_BYTES) {
    const mb = (file.size / 1024 / 1024).toFixed(1);
    throw new Error(`that file is ${mb} MB and a progress export is under 8 MB — nothing was changed`);
  }
  const text = await file.text();
  const parsed = JSON.parse(text);
  if (typeof parsed !== 'object' || parsed === null || typeof parsed.attempts !== 'object' || parsed.attempts === null) throw new Error('Not a valid progress file (attempts missing)');
  const clean: any = { ...defaultState(), ...parsed };
  if (typeof clean.xp !== 'number' || !isFinite(clean.xp)) clean.xp = 0;
  for (const k of ['mistakes', 'bookmarks']) if (!Array.isArray(clean[k])) clean[k] = [];
  for (const k of ['attempts', 'review', 'interviewAnswers', 'defenseAnswers', 'savedCode', 'activity', 'study']) if (!clean[k] || typeof clean[k] !== 'object') clean[k] = {};
  if (!clean.profile || typeof clean.profile !== 'object') clean.profile = defaultState().profile;
  if (!Array.isArray(clean.notes)) clean.notes = [];
  if (!Array.isArray(clean.readNotifs)) clean.readNotifs = [];
  /**
   * The character maps are read as NUMBERS by every chart (`activity` → bar heights, `study` → the
   * heat grid). A hand-edited or older file can carry a string there, which renders as `NaN%` and
   * silently poisons totals, so the map is rebuilt from finite entries only.
   */
  for (const k of ['activity', 'study'] as const) clean[k] = numberMap(clean[k]);
  /**
   * Every profile field is read by a component that assumes its TYPE: `name.slice(...)` in the
   * avatar initial, `goal` in a chip, `level` in the resume engine. React escapes strings, so this is
   * not an injection fix — it is so a bad file cannot drop the whole app into its error boundary.
   */
  const base = defaultState().profile;
  const incoming = clean.profile as Record<string, unknown>;
  const text80 = (value: unknown) => (typeof value === 'string' ? value.slice(0, 80) : '');
  const minutes = Number(incoming.dailyMinutes);
  clean.profile = {
    ...base,
    name: text80(incoming.name),
    goal: text80(incoming.goal) || base.goal,
    level: text80(incoming.level) || base.level,
    dailyMinutes: isFinite(minutes) && minutes > 0 ? Math.round(minutes) : base.dailyMinutes,
    onboarded: incoming.onboarded === true,
    // Carried through untyped on purpose: the avatar is not accepted from the file, it is CHECKED
    // by `checkAvatar` on the very next line.
    avatar: incoming.avatar as string | undefined,
  };
  /**
   * The avatar is the ONE field in an imported file that is interpolated into markup rather than
   * counted, so it is the one field that has to be CHECKED instead of trusted. `checkAvatar` owns the
   * rule (an allow-list of raster image data URLs, plus a size cap that protects the whole-state
   * localStorage write). An unusable photo is dropped and named — never smuggled into `<img src>`,
   * and never a reason to reject an otherwise valid progress file.
   */
  const avatar = checkAvatar(clean.profile.avatar);
  const avatarOk = avatar.ok;
  if (avatarOk) clean.profile.avatar = avatar.value;
  else {
    delete clean.profile.avatar;
    if (avatar.reason !== 'empty') avatarNotice = avatarRejection(avatar.reason);
  }
  // The rest of the record (settings, streak, learning, profile types) is normalised by the same
  // guard the local loader uses, so an import cannot land a shape another page cannot read.
  setState(() => sanitizeState(clean));
}
