/**
 * The LLM per-course sync contract, driven without a network.
 *
 * A section saved on this device must survive a reload (localStorage round trip) and a fresh
 * sign-in (an empty local payload merged with the account payload), while the other courses' keys
 * can never enter the LLM family.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire, register } from 'node:module';

register('./_ts-resolve.mjs', import.meta.url);
const sync = await import('../../src/core/learning/llm-sync.ts');
const course = await import('../../src/core/learning/llmcourse.ts');

const section = { done: true, tries: 1 };

test('only the LLM key family is accepted', () => {
  assert.equal(sync.isLlmSyncKey('lmod:llm01:learn'), true);
  assert.equal(sync.isLlmSyncKey('llmcap'), true);
  assert.equal(sync.isLlmSyncKey('llm:last'), true);
  for (const foreign of ['nmod:llm01:learn', 'mmod:llm01:learn', 'dmod:llm01:learn', 'dsamod:llm01:learn', 'ncap', 'mcap', 'dlcap', 'dsacap', 'nlast']) {
    assert.equal(sync.isLlmSyncKey(foreign), false, `${foreign} is not LLM progress`);
  }
});

test('collect keeps LLM records, trims drafts and drops everything else', () => {
  const payload = sync.collectLlmProgress({
    'lmod:llm01:learn': section,
    'lmod:llm01:interview': { done: false, answer: 'x'.repeat(30_000) },
    llmcap: { answer: '["problem"]' },
    'llm:last': { answer: 'llm01:interview' },
    'dmod:dl01:learn': section,
    'nmod:n01:learn': section,
  });
  assert.deepEqual(Object.keys(payload).sort(), ['llm:last', 'llmcap', 'lmod:llm01:interview', 'lmod:llm01:learn']);
  assert.equal(payload['lmod:llm01:interview'].answer.length, sync.LLM_SYNC_MAX_TEXT);
});

test('a saved section survives a reload and is counted after it', () => {
  const attempts = { 'lmod:llm01:learn': section, 'llm:last': { answer: 'llm01:learn' } };
  const before = sync.collectLlmProgress(attempts);
  // localStorage persists JSON text, so a reload is exactly this round trip.
  const after = sync.collectLlmProgress(JSON.parse(JSON.stringify(attempts)));
  assert.deepEqual(after, before);
  assert.equal(course.lSectionsDone('llm01', after), 1);
  assert.equal(course.lIsModuleComplete('llm01', after), false);
  assert.deepEqual(course.lNextPlace([{ id: 'llm01' }], after), { moduleId: 'llm01', section: 'interview' });
  assert.equal(after['llm:last'].answer, 'llm01:learn');
});

test('a fresh sign-in restores the account payload into an empty device', () => {
  const remote = {
    'lmod:llm01:learn': section,
    'lmod:llm01:interview': { done: true },
    llmcap: { answer: '["problem","evidence"]' },
    'llm:last': { answer: 'llm01:interview' },
  };
  const merged = sync.mergeLlmProgress({}, remote);
  assert.deepEqual(merged.payload, remote);
  assert.deepEqual(merged.changed.sort(), Object.keys(remote).sort());
  assert.equal(course.lSectionsDone('llm01', merged.payload), 2);
  assert.equal(course.lNextPlace([{ id: 'llm01' }], merged.payload).section, 'coding');
});

test('the local device wins a conflict, while the remote fills gaps', () => {
  const merged = sync.mergeLlmProgress(
    { 'lmod:llm01:learn': { done: true, tries: 3 }, 'llm:last': { answer: 'llm01:learn' } },
    { 'lmod:llm01:learn': { done: false, tries: 1 }, 'lmod:llm01:logic': { done: true }, 'llm:last': { answer: 'llm24:defense' } },
  );
  assert.equal(merged.payload['lmod:llm01:learn'].tries, 3);
  assert.equal(merged.payload['lmod:llm01:logic'].done, true);
  assert.equal(merged.payload['llm:last'].answer, 'llm01:learn');
  assert.deepEqual(merged.changed, ['lmod:llm01:logic']);
});

test('capstone ticks are unioned across devices, never replaced', () => {
  const merged = sync.mergeLlmProgress(
    { llmcap: { answer: '["problem"]' } },
    { llmcap: { answer: '["evidence"]' } },
  );
  assert.deepEqual(JSON.parse(merged.payload.llmcap.answer).sort(), ['evidence', 'problem']);
  assert.deepEqual(merged.changed, ['llmcap'], 'a union with no new key must still be applied');
});

test('a completion from another device survives a local section that was only opened', () => {
  const merged = sync.mergeLlmProgress(
    { 'lmod:llm04:learn': { answer: 'my notes', ts: 200 } },
    { 'lmod:llm04:learn': { done: true, tries: 2, ts: 100 } },
  );
  assert.equal(merged.payload['lmod:llm04:learn'].done, true, 'done is never erased by a newer open');
  assert.equal(merged.payload['lmod:llm04:learn'].answer, 'my notes', 'the newer answer still wins');
  assert.equal(merged.payload['lmod:llm04:learn'].tries, 2);
  assert.deepEqual(merged.changed, ['lmod:llm04:learn'], 'the patched value must differ from local');
});

test('the newer record decides fields, while completion stays monotonic', () => {
  const merged = sync.mergeLlmProgress(
    { 'lmod:llm05:learn': { done: true, answer: 'old', ts: 100 } },
    { 'lmod:llm05:learn': { done: false, answer: 'new', ts: 300 } },
  );
  assert.equal(merged.payload['lmod:llm05:learn'].answer, 'new', 'the newer answer wins');
  assert.equal(merged.payload['lmod:llm05:learn'].done, true, 'a reopened section does not lose its pass');
  assert.equal(merged.payload['lmod:llm05:learn'].ts, 300);
});

test('the newer resume pointer wins, including after a fresh sign-in', () => {
  const merged = sync.mergeLlmProgress(
    { 'llm:last': { answer: 'llm01:learn', ts: 100 } },
    { 'llm:last': { answer: 'llm07:logic', ts: 400 } },
  );
  assert.equal(merged.payload['llm:last'].answer, 'llm07:logic');
});

test('merge discards foreign keys from a malformed response', () => {
  const merged = sync.mergeLlmProgress({}, {
    'lmod:llm01:learn': section,
    'nmod:n01:learn': section,
    'dsamod:dsa01:learn': section,
  });
  assert.deepEqual(Object.keys(merged.payload), ['lmod:llm01:learn']);
});

test('the byte budget is UTF-8, matching octet_length in SQL', () => {
  const emoji = '\u{1F600}'.repeat(9000); // 18,000 UTF-16 units, 36,000 UTF-8 bytes
  const payload = { 'lmod:llm01:learn': { answer: emoji }, 'lmod:llm02:learn': { answer: emoji } };
  assert.ok(JSON.stringify(payload).length < sync.LLM_SYNC_MAX_BYTES, 'fits the old string-length check');
  assert.ok(sync.llmPayloadBytes(payload) > sync.LLM_SYNC_MAX_BYTES, 'but not the real byte budget');
  assert.equal(sync.isValidLlmPayload(payload), false);
});

test('validation enforces the same allowlist and budgets as SQL and the API', () => {
  assert.equal(sync.isValidLlmPayload({ 'lmod:llm01:learn': section, llmcap: {}, 'llm:last': {} }), true);
  assert.equal(sync.isValidLlmPayload({ 'dmod:dl01:learn': section }), false);
  assert.equal(sync.isValidLlmPayload({ 'lmod:llm01:learn': 'done' }), false);
  assert.equal(sync.isValidLlmPayload({ 'lmod:llm01:learn': { answer: 'x'.repeat(sync.LLM_SYNC_MAX_TEXT + 1) } }), false);
  const tooMany = Object.fromEntries(Array.from({ length: 601 }, (_, i) => [`lmod:llm${i}:learn`, section]));
  assert.equal(sync.isValidLlmPayload(tooMany), false);
});

test('a missing migration is distinguishable from a network failure', () => {
  assert.equal(sync.llmSchemaGap({ code: '42703' }), 'column');
  assert.equal(sync.llmSchemaGap({ code: 'PGRST204' }), 'column');
  assert.equal(sync.llmSchemaGap({ code: 'PGRST202' }), 'rpc');
  assert.equal(sync.llmSchemaGap({ message: 'function public.save_my_llm_progress(jsonb) does not exist' }), 'rpc');
  assert.equal(sync.llmSchemaGap({ message: 'column progress_snapshots.llm_per_course does not exist' }), 'column');
  assert.equal(sync.llmSchemaGap({ message: 'Failed to fetch' }), null);
  assert.equal(sync.llmSyncStatus('migration'), 'migration');
  assert.equal(sync.llmSyncStatus('rejected'), 'rejected');
  assert.equal(sync.llmSyncStatus('unavailable'), 'local');
});

test('the sync summary names sections, capstone and resume', () => {
  assert.equal(sync.llmSyncSummary({ 'lmod:llm01:learn': section }), '1 section');
  assert.equal(
    sync.llmSyncSummary({ 'lmod:llm01:learn': section, 'lmod:llm01:logic': section, llmcap: {}, 'llm:last': {} }),
    '2 sections · capstone · resume',
  );
});
