/**
 * Lesson-flow and Settings audit locks.
 *
 * Each case below is a defect measured in the real code, not a style preference:
 *   · a weak Debug explanation (or only running the lab cell) passed the 70% Debug gate;
 *   · a topic change kept the previous topic's interview index, logic verdict and defense drafts;
 *   · the Checkpoint averaged in a hard 0 for topics that have no Debug stage;
 *   · Checkpoint/Defense/Mini/Project repeated paid XP on every resubmit or rerun;
 *   · Reset progress wiped the profile and preferences it promises to keep;
 *   · importing a progress file while Settings was open wrote the old local name back;
 *   · the Stage Q&A "Playbook only" filter survived a topic change and could hide every question.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const load = (rel) => import(pathToFileURL(path.join(ROOT, rel)).href);

register('./_ts-resolve.mjs', import.meta.url);

const progress = await load('src/core/learning/progress.ts');
const store = await load('src/core/storage/store.ts');
const lesson = read('src/features/learning/Lesson.tsx');
const qna = read('src/components/learning/StageQnA.tsx');
const settings = read('src/features/tools/Settings.tsx');

const blank = () => ({
  version: 1,
  profile: { name: 'T', goal: 'g', level: 'Beginner', dailyMinutes: 60, onboarded: true },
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

const synth = (over = {}) => ({
  id: 'sx', no: 1, title: 'Topic', learn: { concepts: [], recap: '', remember: [], practice: [] },
  interview: [], coding: [], logic: [], solved: [], mini: {}, projectLab: [], checkpoint: [],
  ...over,
});

test('debug gate reads the rubric score, not the existence of an attempt', () => {
  const sec = synth({ coding: [{ difficulty: 'debug', text: 'broken', solution: 'fix' }] });
  const low = blank();
  low.attempts['st:sx:debugdone'] = { done: false, score: 40 };
  assert.equal(progress.sectionProgress(sec, low).tasks.debug, 40);
  assert.equal(progress.stagePassed(sec, low, 'debug'), false, 'a 40% explanation must not pass the 70% gate');

  const passed = blank();
  passed.attempts['st:sx:debugdone'] = { done: true, score: 70 };
  assert.equal(progress.stagePassed(sec, passed, 'debug'), true);

  const legacy = blank();
  legacy.attempts['st:sx:debugdone'] = { done: true };
  assert.equal(progress.sectionProgress(sec, legacy).tasks.debug, 100, 'an older passing record without a score still counts');
  assert.equal(progress.stagePassed(sec, legacy, 'debug'), true);
});

test('debug lab run does not bypass the explanation gate, and XP pays once', () => {
  const start = lesson.indexOf('function DebugStage');
  const end = lesson.indexOf('function SolvedStage');
  const block = lesson.slice(start, end);
  assert.ok(!/onComplete=/.test(block), 'running the debug cell must not mark the debug gate');
  assert.match(block, /recordAttempt\(debugDone\(sec\.id\), \{ done: best >= 70, score: best/);
  assert.match(block, /if \(g\.pct >= 70 && prevScore < 70\) addXp\(10/);
  assert.match(block, /stagePassed\(sec, state, 'debug'\)/, 'the COMPLETE chip reads the real gate');
});

test('checkpoint average counts only the gates a topic really has', () => {
  // Five applicable gates at 80/100/100/100/60 → mean 88. The old six-way division added a hard
  // 0 for the absent Debug stage and reported 73.
  const noDebug = synth({
    interview: [{ q: 'q', a: 'a' }],
    coding: Array.from({ length: 10 }, () => ({ text: 'c' })),
    logic: Array.from({ length: 10 }, () => ({ text: 'l', answer: 'x' })),
    solved: Array.from({ length: 10 }, () => ({ text: 's' })),
  });
  const state = blank();
  state.attempts['st:sx:interview'] = { score: 80 };
  for (let i = 0; i < 10; i++) {
    state.attempts[`st:sx:coding${i}`] = { done: true };
    state.attempts[`st:sx:logic${i}`] = { done: true };
    state.attempts[`st:sx:solved${i}`] = { done: true };
  }
  state.attempts['st:sx:defense'] = { done: true, score: 60 };
  assert.equal(progress.stageApplies(noDebug, 'debug'), false);
  assert.equal(progress.checkpointScore(noDebug, state), 88);

  const withDebug = synth({
    interview: noDebug.interview,
    coding: [...noDebug.coding, { difficulty: 'debug', text: 'broken' }],
    logic: noDebug.logic,
    solved: noDebug.solved,
  });
  state.attempts['st:sx:debugdone'] = { done: true, score: 100 };
  assert.equal(progress.checkpointScore(withDebug, state), 90, 'a real Debug stage joins the average');
});

test('checkpoint stage hides a gate the topic does not have and pays XP once', () => {
  const block = lesson.slice(lesson.indexOf('function CheckpointStage'));
  assert.match(block, /checkpointScore\(sec, state\)/);
  assert.match(block, /const best = Math\.max\(prevScore, pct\)/);
  assert.match(block, /if \(best >= 70 && prevScore < 70\) addXp\(30/);
  assert.match(block, /hasBank \? \(\s*<button/, 'no checkpoint bank → no fake checkpoint button');
  assert.match(block, /checkpoint is not a mastery gate here/);
});

test('repeated defense, mini and project completions cannot farm XP', () => {
  const defense = lesson.slice(lesson.indexOf('function DefenseStage'), lesson.indexOf('function CheckpointStage'));
  assert.match(defense, /const best = Math\.max\(prevScore, sc\.total\)/);
  assert.match(defense, /if \(sc\.total >= 60 && prevScore < 60\) addXp\(20/);
  assert.match(lesson, /const already = !!stateSnapshot\(\)\.attempts\[stageAttempt\(sec\.id, 'mini'\)\]\?\.done;/);
  assert.match(lesson, /if \(!already\) addXp\(25, 'mini'/);
  assert.match(lesson, /const already = !!stateSnapshot\(\)\.attempts\[stageAttempt\(sec\.id, 'project'\)\]\?\.done;/);
  assert.match(lesson, /if \(!already\) addXp\(30, 'project'/);
});

test('interview index is clamped and stage-local state resets when the topic changes', () => {
  assert.match(lesson, /const safeIdx = Math\.min\(idx, Math\.max\(0, qs\.length - 1\)\)/);
  assert.match(lesson, /useEffect\(\(\) => \{ setIdx\(0\); \}, \[sec\.id\]\)/);
  assert.match(lesson, /Question \{safeIdx \+ 1\} of \{qs\.length\}/);

  const logic = lesson.slice(lesson.indexOf('function LogicStage'), lesson.indexOf('function DebugStage'));
  assert.match(logic, /useEffect\(\(\) => \{ setRes\(null\); \}, \[sec\.id, doneKey\]\)/);
  assert.match(logic, /recordAttempt\(doneKey, \{ done: done \|\| ok, answer: ans \}\)/);
  assert.match(logic, /if \(ok && !done\) addXp\(6/);

  const defense = lesson.slice(lesson.indexOf('function DefenseStage'), lesson.indexOf('function CheckpointStage'));
  assert.match(defense, /useEffect\(\(\) => \{ setAnswers\(loadAnswers\(\)\); setScore\(null\); \}, \[sec\.id\]\)/);
});

test('reading the Learn stage pays its XP once even under double effects', () => {
  const block = lesson.slice(lesson.indexOf('function LearnStage'), lesson.indexOf('function InterviewStage'));
  assert.match(block, /if \(stateSnapshot\(\)\.attempts\[learnView\(sec\.id\)\]\) return;/);
  assert.match(block, /addXp\(2, 'read', 'Concept read'\)/);
});

test('solved plan item scrolls to its card instead of doing nothing', () => {
  assert.match(lesson, /id=\{`solved-item-\$\{i\}`\}/);
  assert.match(lesson, /active === 'solved'\) document\.getElementById\(`solved-item-\$\{step\.index\}`\)\?\.scrollIntoView/);
});

test('Stage Q&A filters reset when the topic or stage changes', () => {
  assert.match(qna, /useEffect\(\(\) => \{\s*setShown\(STAGE_PAGE_SIZE\);\s*setOnlyPlaybook\(false\);\s*setChecked\(\{\}\);\s*setFocusId\(null\);\s*\}, \[sectionId, stage\]\)/);
});

test('reset progress keeps the profile and preferences, and Settings syncs an imported name', () => {
  const state = {
    ...blank(),
    profile: { ...blank().profile, name: 'Ahetesham', goal: 'Data', level: 'Advanced', dailyMinutes: 120, avatar: 'data:image/png;base64,AA' },
    settings: { reduceMotion: true, autoAdvance: false },
    bookmarks: ['b1'],
    jobPrep: { 'jp-1': true },
    readNotifs: ['n1'],
    xp: 420,
    streak: { current: 9, last: '2026-12-23' },
    attempts: { 'qb:q1': { done: true } },
    mistakes: [{ id: 'm1' }],
    review: { s01: { level: 2, last: 'x' } },
    interviewAnswers: { 'ans:1': 'hello' },
    defenseAnswers: { 'def:1': 'answer' },
    savedCode: { key: 'print(1)' },
    activity: { '2026-12-23': 120 },
    study: { '2026-12-23': 600 },
    notes: [{ id: 'n1' }],
    learning: { lastSectionId: 's01', lastStage: 'coding' },
  };
  const cleared = store.resetLearningState(state);
  assert.deepEqual(cleared.profile, state.profile, 'name, avatar, goal, level and daily target survive');
  assert.deepEqual(cleared.settings, state.settings, 'reduce-motion and auto-advance survive');
  assert.deepEqual(cleared.bookmarks, ['b1']);
  assert.deepEqual(cleared.jobPrep, { 'jp-1': true });
  assert.deepEqual(cleared.readNotifs, ['n1']);
  assert.equal(cleared.xp, 0);
  assert.deepEqual(cleared.streak, { current: 0, last: '' });
  for (const key of ['attempts', 'review', 'interviewAnswers', 'defenseAnswers', 'savedCode', 'activity', 'study', 'learning']) {
    assert.deepEqual(cleared[key], {}, `${key} is progress and must clear`);
  }
  for (const key of ['mistakes', 'notes']) assert.deepEqual(cleared[key], [], `${key} must clear`);
  assert.equal(state.xp, 420, 'the input state is not mutated');

  assert.match(settings, /setState\(resetLearningState\)/, 'Settings uses the progress-only reset');
  assert.ok(!/setState\(\(\) => defaultState\(\)\)/.test(settings), 'Settings must not wipe the whole account state');
  assert.ok(!/import \{[^}]*defaultState/.test(settings), 'Settings must not import the full-state reset');
  assert.match(settings, /lastProfileName = useRef\(p\.name\)/);
  assert.match(settings, /if \(p\.name === lastProfileName\.current\) return;\s*lastProfileName\.current = p\.name;\s*setName\(p\.name\);/);
});

test('imported or stored state with broken settings/streak/profile shapes is normalised', () => {
  const broken = {
    ...blank(),
    profile: { name: 42, goal: '', level: null, dailyMinutes: '60', onboarded: 'yes', avatar: 7 },
    settings: null,
    streak: '9 days',
    jobPrep: [],
  };
  const fixed = store.sanitizeState(broken);
  assert.equal(fixed.profile.name, '');
  assert.equal(fixed.profile.goal, 'Programming & Software Development');
  assert.equal(fixed.profile.level, 'Beginner');
  assert.equal(fixed.profile.dailyMinutes, 60);
  assert.equal(fixed.profile.onboarded, false);
  assert.equal('avatar' in fixed.profile, false, 'a non-string avatar is dropped, not rendered');
  assert.deepEqual(fixed.settings, { reduceMotion: false });
  assert.deepEqual(fixed.streak, { current: 0, last: '' });
  assert.deepEqual(fixed.jobPrep, {});

  const typed = store.sanitizeState({
    ...blank(),
    settings: { reduceMotion: true, autoAdvance: 'no' },
    streak: { current: 4, last: '2026-12-23' },
  });
  assert.deepEqual(typed.settings, { reduceMotion: true }, 'a bad autoAdvance is dropped, a good flag survives');
  assert.deepEqual(typed.streak, { current: 4, last: '2026-12-23' });

  const source = read('src/core/storage/store.ts');
  assert.match(source, /setState\(\(\) => sanitizeState\(clean\)\)/, 'importProgress runs the same normaliser');
});

test('stored state clamps a negative XP and drops non-numeric study/activity entries', () => {
  const broken = store.sanitizeState({
    ...blank(),
    xp: -500,
    study: { '2026-12-23': 600, '2026-12-24': 'oops', bad: null },
    activity: { '2026-12-23': 10, '2026-12-24': NaN },
  });
  assert.equal(broken.xp, 0, 'a negative XP from a hand-edited or imported record is reset');
  assert.deepEqual(broken.study, { '2026-12-23': 600 }, 'only real numbers survive in the study log');
  assert.deepEqual(broken.activity, { '2026-12-23': 10 }, 'only real numbers survive in the activity map');
});

test('manual study log accepts only a real day up to today', async () => {
  const study = await load('src/core/learning/study.ts');
  assert.equal(study.isCalendarDay('2026-12-24', '2026-12-25'), true);
  assert.equal(study.isCalendarDay('2026-12-25', '2026-12-25'), true, 'today is allowed');
  assert.equal(study.isCalendarDay('2026-12-26', '2026-12-25'), false, 'a future day is refused');
  assert.equal(study.isCalendarDay('2026-02-31', '2026-12-25'), false, 'a day that does not exist is refused');
  assert.equal(study.isCalendarDay('not-a-date', '2026-12-25'), false);

  const progress = read('src/features/progress/Progress.tsx');
  assert.match(progress, /const dateOk = isCalendarDay\(date, todayKey\);/);
  assert.match(progress, /const valid = dateOk &&/, 'the Log time button uses the real-date rule');
  // The remove-photo control is a sibling button, never a clickable span nested inside the
  // avatar button (nested interactive elements are invalid and unreachable by keyboard).
  assert.ok(!/pick-x[^>]*onClick=\{\(e\) => \{ e\.stopPropagation/.test(progress), 'no clickable span inside the photo button');
  assert.match(progress, /className="pick-x"[\s\S]{0,160}type="button"/);
});
