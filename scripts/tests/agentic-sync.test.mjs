/**
 * The Agentic AI sync contract, driven without a network.
 *
 * Section records, the capstone checklist, the resume pointer and per-topic saved code must travel
 * together. A saved code cell must survive a reload and a fresh sign-in, while the other courses'
 * keys can never enter the Agentic family.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
register('./_ts-resolve.mjs', import.meta.url);
const sync = await import(pathToFileURL(path.join(ROOT, 'src/core/learning/agentic-sync.ts')).href);
const course = await import(pathToFileURL(path.join(ROOT, 'src/core/learning/agenticcourse.ts')).href);
const keys = await import(pathToFileURL(path.join(ROOT, 'src/core/platform/keys.ts')).href);

const section = { done: true, tries: 1 };
const code = (text = 'print("hello")', ts = 100) => ({ answer: text, ts });

test('the record budget covers every published section and executable cell', () => {
  const artifact = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/generated/agentic-ai/index.json'), 'utf8'));
  const sections = artifact.modules.length * 10;
  const cells = artifact.modules.flatMap((module) => Object.values(module.sections).flat())
    .filter((entry) => entry.code || entry.starter || entry.solution).length;
  assert.equal(artifact.modules.length, 16);
  assert.equal(sections, 160);
  assert.ok(sections + cells + 2 <= sync.AGENTIC_SYNC_MAX_RECORDS,
    `${cells} code cells plus ${sections} sections must fit ${sync.AGENTIC_SYNC_MAX_RECORDS} records`);
});

test('the code prefix is the key the workspace already writes', () => {
  assert.equal(sync.AGENTIC_SYNC_CODE_PREFIX, 'code:agentic-ai:');
  assert.equal(keys.AGENTIC_CODE_PREFIX, sync.AGENTIC_SYNC_CODE_PREFIX);
  assert.ok(keys.codeSlot.lesson('agentic-ai', 'ag01', 'learn-ag01-01')
    .startsWith(sync.AGENTIC_SYNC_CODE_PREFIX));
});

test('only the Agentic section, capstone, resume and topic-code keys are accepted', () => {
  assert.equal(sync.isAgenticSyncKey('amod:ag01:learn'), true);
  assert.equal(sync.isAgenticSyncKey('agentcap'), true);
  assert.equal(sync.isAgenticSyncKey('agent:last'), true);
  assert.equal(sync.isAgenticSyncKey('code:agentic-ai:ag01:learn-ag01-01'), true);
  for (const foreign of [
    'lmod:llm01:learn', 'llmcap', 'llm:last',
    'nmod:n01:learn', 'mmod:ml01:learn', 'dmod:dl01:learn', 'dsamod:dsa01:learn',
    'code:generative-ai:g01:learn-g01-01', 'code:qb:q1',
  ]) {
    assert.equal(sync.isAgenticSyncKey(foreign), false, `${foreign} is not Agentic progress`);
  }
});

test('collect keeps Agentic records and code, and drops every other family', () => {
  const payload = sync.collectAgenticProgress({
    'amod:ag01:learn': section,
    'amod:ag01:interview': { done: false, answer: 'x'.repeat(30_000) },
    agentcap: { answer: '["problem"]' },
    'agent:last': { answer: 'ag01:interview' },
    'code:agentic-ai:ag01:learn-ag01-01': code(),
    'lmod:llm01:learn': section,
    'nmod:n01:learn': section,
    'code:generative-ai:g01:learn-g01-01': code(),
  });
  assert.deepEqual(Object.keys(payload).sort(), [
    'agent:last', 'agentcap', 'amod:ag01:interview', 'amod:ag01:learn',
    'code:agentic-ai:ag01:learn-ag01-01',
  ]);
  assert.equal(payload['amod:ag01:interview'].answer.length, sync.AGENTIC_SYNC_MAX_TEXT);
});

test('an oversized code cell stays local instead of being truncated', () => {
  const payload = sync.collectAgenticProgress({
    'code:agentic-ai:ag01:learn-ag01-01': code('x'.repeat(sync.AGENTIC_SYNC_MAX_TEXT + 1)),
  });
  assert.deepEqual(payload, {});
});

test('a saved section and code cell survive a reload and are counted after it', () => {
  const attempts = {
    'amod:ag01:learn': section,
    'agent:last': { answer: 'ag01:learn' },
    'code:agentic-ai:ag01:learn-ag01-01': code(),
  };
  const before = sync.collectAgenticProgress(attempts);
  // localStorage persists JSON text, so a reload is exactly this round trip.
  const after = sync.collectAgenticProgress(JSON.parse(JSON.stringify(attempts)));
  assert.deepEqual(after, before);
  assert.equal(course.aSectionsDone('ag01', after), 1);
  assert.equal(course.aIsModuleComplete('ag01', after), false);
  assert.deepEqual(course.aNextPlace([{ id: 'ag01' }], after), { moduleId: 'ag01', section: 'interview' });
  assert.equal(after['agent:last'].answer, 'ag01:learn');
  assert.equal(after['code:agentic-ai:ag01:learn-ag01-01'].answer, 'print("hello")');
});

test('a fresh sign-in restores records and code into an empty device', () => {
  const remote = {
    'amod:ag01:learn': section,
    'amod:ag01:interview': { done: true },
    agentcap: { answer: '["problem","evidence"]' },
    'agent:last': { answer: 'ag01:interview' },
    'code:agentic-ai:ag01:learn-ag01-01': code('remote saved code', 500),
  };
  const merged = sync.mergeAgenticProgress({}, remote);
  assert.deepEqual(merged.payload, remote);
  assert.deepEqual(merged.changed.sort(), Object.keys(remote).sort());
  assert.equal(course.aSectionsDone('ag01', merged.payload), 2);
  assert.equal(course.aNextPlace([{ id: 'ag01' }], merged.payload).section, 'coding');
});

test('the newer code copy wins, while completion stays monotonic', () => {
  const merged = sync.mergeAgenticProgress(
    {
      'amod:ag01:learn': { done: true, answer: 'old', ts: 100 },
      'code:agentic-ai:ag01:learn-ag01-01': code('local code', 100),
    },
    {
      'amod:ag01:learn': { done: false, answer: 'new', ts: 300 },
      'code:agentic-ai:ag01:learn-ag01-01': code('remote code', 300),
      'code:agentic-ai:ag01:logic-ag01-02': code('remote only', 200),
    },
  );
  assert.equal(merged.payload['amod:ag01:learn'].answer, 'new');
  assert.equal(merged.payload['amod:ag01:learn'].done, true, 'a reopened section does not lose its pass');
  assert.equal(merged.payload['code:agentic-ai:ag01:learn-ag01-01'].answer, 'remote code');
  assert.equal(merged.payload['code:agentic-ai:ag01:logic-ag01-02'].answer, 'remote only');
  assert.deepEqual(merged.changed.sort(), [
    'amod:ag01:learn', 'code:agentic-ai:ag01:learn-ag01-01', 'code:agentic-ai:ag01:logic-ag01-02',
  ]);
});

test('an older remote code copy never erases newer local work', () => {
  const merged = sync.mergeAgenticProgress(
    { 'code:agentic-ai:ag01:learn-ag01-01': code('new local', 400) },
    { 'code:agentic-ai:ag01:learn-ag01-01': code('old remote', 100) },
  );
  assert.equal(merged.payload['code:agentic-ai:ag01:learn-ag01-01'].answer, 'new local');
  assert.deepEqual(merged.changed, []);
});

test('the newer resume pointer wins, including after a fresh sign-in', () => {
  const merged = sync.mergeAgenticProgress(
    { 'agent:last': { answer: 'ag01:learn', ts: 100 } },
    { 'agent:last': { answer: 'ag07:logic', ts: 400 } },
  );
  assert.equal(merged.payload['agent:last'].answer, 'ag07:logic');
});

test('capstone ticks are unioned across devices, never replaced', () => {
  const merged = sync.mergeAgenticProgress(
    { agentcap: { answer: '["problem"]' } },
    { agentcap: { answer: '["evidence"]' } },
  );
  assert.deepEqual(JSON.parse(merged.payload.agentcap.answer).sort(), ['evidence', 'problem']);
  assert.deepEqual(merged.changed, ['agentcap'], 'a union with no new key must still reach local state');
});

test('merge discards foreign keys from a malformed response', () => {
  const merged = sync.mergeAgenticProgress({}, {
    'amod:ag01:learn': section,
    'lmod:llm01:learn': section,
    'code:generative-ai:g01:learn-g01-01': code(),
    'nmod:n01:learn': section,
  });
  assert.deepEqual(Object.keys(merged.payload), ['amod:ag01:learn']);
});

test('the byte budget is UTF-8, matching octet_length in SQL', () => {
  const emoji = '\u{1F600}'.repeat(9000); // 18,000 UTF-16 units, 36,000 UTF-8 bytes
  // 15 records keep the string length under 512 KB but cross it in real UTF-8 bytes.
  const payload = Object.fromEntries(
    Array.from({ length: 15 }, (_, i) => [`amod:ag${i}:learn`, { answer: emoji }]),
  );
  assert.ok(JSON.stringify(payload).length < sync.AGENTIC_SYNC_MAX_BYTES, 'fits a string-length check');
  assert.ok(sync.agenticPayloadBytes(payload) > sync.AGENTIC_SYNC_MAX_BYTES, 'but not the real byte budget');
  assert.equal(sync.isValidAgenticPayload(payload), false);
});

test('validation enforces the allowlist and the per-record limit', () => {
  assert.equal(sync.isValidAgenticPayload({
    'amod:ag01:learn': section,
    agentcap: {},
    'agent:last': {},
    'code:agentic-ai:ag01:learn-ag01-01': code(),
  }), true);
  assert.equal(sync.isValidAgenticPayload({ 'lmod:llm01:learn': section }), false);
  assert.equal(sync.isValidAgenticPayload({ 'code:generative-ai:g01:learn-g01-01': code() }), false);
  assert.equal(sync.isValidAgenticPayload({ 'amod:ag01:learn': 'done' }), false);
  assert.equal(sync.isValidAgenticPayload({
    'amod:ag01:learn': { answer: 'x'.repeat(sync.AGENTIC_SYNC_MAX_TEXT + 1) },
  }), false);
  const tooMany = Object.fromEntries(
    Array.from({ length: sync.AGENTIC_SYNC_MAX_RECORDS + 1 }, (_, i) => [`amod:ag${i}:learn`, section]),
  );
  assert.equal(sync.isValidAgenticPayload(tooMany), false);
});

test('a missing migration is distinguishable from a network failure', () => {
  assert.equal(sync.agenticSchemaGap({ code: '42703' }), 'column');
  assert.equal(sync.agenticSchemaGap({ code: 'PGRST204' }), 'column');
  assert.equal(sync.agenticSchemaGap({ code: 'PGRST202' }), 'rpc');
  assert.equal(sync.agenticSchemaGap({ message: 'function public.save_my_agentic_progress(jsonb) does not exist' }), 'rpc');
  assert.equal(sync.agenticSchemaGap({ message: 'column progress_snapshots.agentic_per_course does not exist' }), 'column');
  assert.equal(sync.agenticSchemaGap({ message: 'Failed to fetch' }), null);
  assert.equal(sync.agenticSyncStatus('migration'), 'migration');
  assert.equal(sync.agenticSyncStatus('rejected'), 'rejected');
  assert.equal(sync.agenticSyncStatus('invalid'), 'rejected');
  assert.equal(sync.agenticSyncStatus('unavailable'), 'local');
});

test('the sync summary counts sections, code cells, capstone and resume', () => {
  assert.equal(sync.agenticSyncSummary({ 'amod:ag01:learn': section }), '1 section · 0 code cells');
  assert.equal(
    sync.agenticSyncSummary({
      'amod:ag01:learn': section,
      'amod:ag01:logic': section,
      'code:agentic-ai:ag01:learn-ag01-01': code(),
      agentcap: {},
      'agent:last': {},
    }),
    '2 sections · 1 code cell · capstone · resume',
  );
});
