/**
 * The Deep Learning sync contract: the `dmod:` family and the exact `dlcap` checklist travel, local
 * section records win, and capstone ticks are unioned so a certificate pass survives a device switch.
 * The payload stays inside the same budget as NumPy and ML without accepting either course's keys.
 * The server and migration enforce the same allowlist, so a regression here would either leak
 * unrelated progress or let one course overwrite another.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
register('./_ts-resolve.mjs', import.meta.url);
const sync = await import(pathToFileURL(path.join(ROOT, 'src/core/learning/dl-sync.ts')).href);
const dcourse = await import(pathToFileURL(path.join(ROOT, 'src/core/learning/dcourse.ts')).href);

test('only the Deep Learning dmod family and the dlcap checklist are collected', () => {
  const payload = sync.collectDlProgress({
    'dmod:dl01:learn': { done: true, tries: 1 },
    dlcap: { answer: '["Problem framing"]' },
    'mmod:ml01:learn': { done: true },
    mcap: { answer: '["Decision frame"]' },
    'nmod:n01:learn': { done: true },
    'nans:e-1': { answer: 'must not travel with Deep Learning' },
    'ntick:e-1': { answer: '[true,false]' },
    ncap: { answer: '["axis"]' },
    'bank:q1': { done: true },
  });
  assert.deepEqual(Object.keys(payload).sort(), ['dlcap', 'dmod:dl01:learn']);
});

test('a missing direct-sync column or RPC is its own state, not "no account API"', () => {
  assert.equal(sync.dlSchemaGap({ code: '42703', message: 'column progress_snapshots.dl_per_course does not exist' }), 'column');
  assert.equal(sync.dlSchemaGap({ code: 'PGRST204', message: "Could not find the 'dl_per_course' column" }), 'column');
  assert.equal(sync.dlSchemaGap({ code: 'PGRST202', message: "Could not find the function public.save_my_dl_progress" }), 'rpc');
  assert.equal(sync.dlSchemaGap({ code: '42883', message: 'function public.save_my_dl_progress(jsonb) does not exist' }), 'rpc');
  assert.equal(sync.dlSchemaGap({ message: 'column progress_snapshots.dl_per_course does not exist' }), 'column');
  assert.equal(sync.dlSchemaGap({ code: 'PGRST116', message: 'JSON object requested, multiple rows returned' }), null);
  assert.equal(sync.dlSchemaGap(null), null);

  assert.equal(sync.dlSyncStatus('migration'), 'migration');
  assert.equal(sync.dlSyncStatus('unavailable'), 'local');
  assert.equal(sync.dlSyncStatus('rejected'), 'rejected');
  assert.equal(sync.dlSyncStatus('invalid'), 'rejected');
});

test('long values are truncated on the way out', () => {
  const long = 'x'.repeat(sync.DL_SYNC_MAX_TEXT + 500);
  const payload = sync.collectDlProgress({ 'dmod:dl01:learn': { answer: long } });
  assert.equal(payload['dmod:dl01:learn'].answer.length, sync.DL_SYNC_MAX_TEXT);
});

test('merge keeps local records, fills remote gaps, and filters other families', () => {
  const local = { 'dmod:dl01:learn': { done: true } };
  const remote = {
    'dmod:dl01:learn': { done: true, tries: 9 },
    'dmod:dl02:learn': { done: true },
    'mmod:ml02:learn': { done: true },
    'nmod:n02:learn': { done: true },
  };
  const { payload, added } = sync.mergeDlProgress(local, remote);
  assert.equal(payload['dmod:dl01:learn'].tries, undefined, 'local record must not be overwritten');
  assert.equal(payload['dmod:dl02:learn'].done, true, 'missing record must be added');
  assert.equal('mmod:ml02:learn' in payload, false, 'ML keys must never enter the Deep Learning payload');
  assert.equal('nmod:n02:learn' in payload, false, 'NumPy keys must never enter the Deep Learning payload');
  assert.deepEqual(added, ['dmod:dl02:learn']);
  assert.deepEqual(sync.mergeDlProgress(local, null).payload, local);
});

test('payload validation mirrors the Deep Learning allowlist and byte budget', () => {
  assert.equal(sync.isValidDlPayload({ 'dmod:dl01:learn': { done: true } }), true);
  assert.equal(sync.isValidDlPayload({ dlcap: { answer: '["Problem framing"]' } }), true);
  assert.equal(sync.isValidDlPayload({ 'mmod:ml01:learn': { done: true } }), false);
  assert.equal(sync.isValidDlPayload({ mcap: { answer: '["Decision frame"]' } }), false);
  assert.equal(sync.isValidDlPayload({ 'nmod:n01:learn': { done: true } }), false);
  assert.equal(sync.isValidDlPayload({ ncap: { answer: '["axis"]' } }), false);
  assert.equal(sync.isValidDlPayload({ 'dmod:dl01:learn': 'nope' }), false);
  assert.equal(sync.isValidDlPayload({ 'dmod:dl01:learn': { answer: 'y'.repeat(sync.DL_SYNC_MAX_TEXT + 1) } }), false);
  assert.equal(sync.isValidDlPayload(null), false);
  assert.equal(sync.isValidDlPayload([]), false);
});

test('capstone ticks from two devices are unioned instead of last-writer-wins', () => {
  const local = { dlcap: { answer: '["Problem framing","Data documentation"]' } };
  const remote = {
    dlcap: { answer: '["Data documentation","Reproducibility"]' },
    'dmod:dl02:learn': { done: true },
  };
  const { payload, added } = sync.mergeDlProgress(local, remote);
  assert.deepEqual(JSON.parse(payload.dlcap.answer), ['Problem framing', 'Data documentation', 'Reproducibility']);
  assert.ok(added.includes('dlcap'), 'a remote tick added to the local checklist must update local state');
  assert.equal(payload['dmod:dl02:learn'].done, true);
});

test('other courses capstone ticks never enter the Deep Learning payload', () => {
  const { payload } = sync.mergeDlProgress(
    { dlcap: { answer: '["Problem framing"]' } },
    {
      mcap: { answer: '["Decision frame"]' },
      ncap: { answer: '["axis"]' },
      'mmod:ml01:learn': { done: true },
      'nmod:n01:learn': { done: true },
    },
  );
  assert.equal('mcap' in payload, false);
  assert.equal('ncap' in payload, false);
  assert.equal('mmod:ml01:learn' in payload, false);
  assert.equal('nmod:n01:learn' in payload, false);
  assert.deepEqual(JSON.parse(payload.dlcap.answer), ['Problem framing']);
});

test('the summary names Deep Learning section records and the synced capstone checklist', () => {
  assert.equal(sync.dlSyncSummary({ 'dmod:a': {}, 'dmod:b': {} }), '2 sections');
  assert.equal(sync.dlSyncSummary({ 'dmod:a': {} }), '1 section');
  assert.equal(sync.dlSyncSummary({ dlcap: { answer: '["Problem framing"]' } }), '0 sections · capstone');
});

test('a module completed on another device survives the Deep Learning merge', () => {
  const sections = ['learn', 'interview', 'coding', 'logic', 'debug', 'practice', 'miniProject', 'projectLab', 'defense', 'checkpoint'];
  const remote = Object.fromEntries(sections.map((section) => [`dmod:dl07:${section}`, { done: true }]));
  const { payload, added } = sync.mergeDlProgress({}, remote);
  assert.equal(added.length, 10, 'every remote section is a gap on this device');
  assert.equal(dcourse.dIsModuleComplete('dl07', payload), true,
    'the merged dmod payload still counts as a completed Deep Learning module');
  assert.equal(dcourse.dIsModuleComplete('ml07', payload), false,
    'another course module with the same section names must not be completed by dmod keys');
});
