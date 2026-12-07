/**
 * The DSA sync contract: only the `dsamod:` family and the exact `dsacap` checklist travel, local
 * section records win, and capstone ticks are unioned so a certificate pass survives a device switch.
 * The payload stays inside the same budget as the other courses without accepting their keys.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
register('./_ts-resolve.mjs', import.meta.url);
const sync = await import(pathToFileURL(path.join(ROOT, 'src/core/learning/dsa-sync.ts')).href);
const dsa = await import(pathToFileURL(path.join(ROOT, 'src/core/learning/dsacourse.ts')).href);

test('only the DSA dsamod family and the dsacap checklist are collected', () => {
  const payload = sync.collectDsaProgress({
    'dsamod:dsa01:learn': { done: true, tries: 1 },
    dsacap: { answer: '["Complexity analysis"]' },
    'dmod:dl01:learn': { done: true },
    dlcap: { answer: '["Problem framing"]' },
    'mmod:ml01:learn': { done: true },
    mcap: { answer: '["Decision frame"]' },
    'nmod:n01:learn': { done: true },
    'nans:e-1': { answer: 'must not travel with DSA' },
    'ntick:e-1': { answer: '[true,false]' },
    ncap: { answer: '["axis"]' },
    'bank:q1': { done: true },
  });
  assert.deepEqual(Object.keys(payload).sort(), ['dsacap', 'dsamod:dsa01:learn']);
});

test('a missing direct-sync column or RPC is its own state, not "no account API"', () => {
  assert.equal(sync.dsaSchemaGap({ code: '42703', message: 'column progress_snapshots.dsa_per_course does not exist' }), 'column');
  assert.equal(sync.dsaSchemaGap({ code: 'PGRST204', message: "Could not find the 'dsa_per_course' column" }), 'column');
  assert.equal(sync.dsaSchemaGap({ code: 'PGRST202', message: 'Could not find the function public.save_my_dsa_progress' }), 'rpc');
  assert.equal(sync.dsaSchemaGap({ code: '42883', message: 'function public.save_my_dsa_progress(jsonb) does not exist' }), 'rpc');
  assert.equal(sync.dsaSchemaGap({ message: 'column progress_snapshots.dsa_per_course does not exist' }), 'column');
  assert.equal(sync.dsaSchemaGap({ code: 'PGRST116', message: 'JSON object requested, multiple rows returned' }), null);
  assert.equal(sync.dsaSchemaGap(null), null);

  assert.equal(sync.dsaSyncStatus('migration'), 'migration');
  assert.equal(sync.dsaSyncStatus('unavailable'), 'local');
  assert.equal(sync.dsaSyncStatus('rejected'), 'rejected');
  assert.equal(sync.dsaSyncStatus('invalid'), 'rejected');
});

test('long values are truncated on the way out', () => {
  const long = 'x'.repeat(sync.DSA_SYNC_MAX_TEXT + 500);
  const payload = sync.collectDsaProgress({ 'dsamod:dsa01:learn': { answer: long } });
  assert.equal(payload['dsamod:dsa01:learn'].answer.length, sync.DSA_SYNC_MAX_TEXT);
});

test('merge keeps local records, fills remote gaps, and filters other families', () => {
  const local = { 'dsamod:dsa01:learn': { done: true } };
  const remote = {
    'dsamod:dsa01:learn': { done: true, tries: 9 },
    'dsamod:dsa02:learn': { done: true },
    'dmod:dl02:learn': { done: true },
    'mmod:ml02:learn': { done: true },
    'nmod:n02:learn': { done: true },
  };
  const { payload, added } = sync.mergeDsaProgress(local, remote);
  assert.equal(payload['dsamod:dsa01:learn'].tries, undefined, 'local record must not be overwritten');
  assert.equal(payload['dsamod:dsa02:learn'].done, true, 'missing record must be added');
  assert.equal('dmod:dl02:learn' in payload, false, 'Deep Learning keys must never enter the DSA payload');
  assert.equal('mmod:ml02:learn' in payload, false, 'ML keys must never enter the DSA payload');
  assert.equal('nmod:n02:learn' in payload, false, 'NumPy keys must never enter the DSA payload');
  assert.deepEqual(added, ['dsamod:dsa02:learn']);
  assert.deepEqual(sync.mergeDsaProgress(local, null).payload, local);
});

test('payload validation mirrors the DSA allowlist and byte budget', () => {
  assert.equal(sync.isValidDsaPayload({ 'dsamod:dsa01:learn': { done: true } }), true);
  assert.equal(sync.isValidDsaPayload({ dsacap: { answer: '["Complexity analysis"]' } }), true);
  assert.equal(sync.isValidDsaPayload({ 'dmod:dl01:learn': { done: true } }), false);
  assert.equal(sync.isValidDsaPayload({ dlcap: { answer: '["Problem framing"]' } }), false);
  assert.equal(sync.isValidDsaPayload({ 'mmod:ml01:learn': { done: true } }), false);
  assert.equal(sync.isValidDsaPayload({ mcap: { answer: '["Decision frame"]' } }), false);
  assert.equal(sync.isValidDsaPayload({ 'nmod:n01:learn': { done: true } }), false);
  assert.equal(sync.isValidDsaPayload({ ncap: { answer: '["axis"]' } }), false);
  assert.equal(sync.isValidDsaPayload({ 'dsamod:dsa01:learn': 'nope' }), false);
  assert.equal(sync.isValidDsaPayload({ 'dsamod:dsa01:learn': { answer: 'y'.repeat(sync.DSA_SYNC_MAX_TEXT + 1) } }), false);
  assert.equal(sync.isValidDsaPayload(null), false);
  assert.equal(sync.isValidDsaPayload([]), false);
});

test('capstone ticks from two devices are unioned instead of last-writer-wins', () => {
  const local = { dsacap: { answer: '["Complexity analysis","Edge cases"]' } };
  const remote = {
    dsacap: { answer: '["Edge cases","Testing"]' },
    'dsamod:dsa02:learn': { done: true },
  };
  const { payload, added } = sync.mergeDsaProgress(local, remote);
  assert.deepEqual(JSON.parse(payload.dsacap.answer), ['Complexity analysis', 'Edge cases', 'Testing']);
  assert.ok(added.includes('dsacap'), 'a remote tick added to the local checklist must update local state');
  assert.equal(payload['dsamod:dsa02:learn'].done, true);
});

test('other courses capstone ticks never enter the DSA payload', () => {
  const { payload } = sync.mergeDsaProgress(
    { dsacap: { answer: '["Complexity analysis"]' } },
    {
      dlcap: { answer: '["Problem framing"]' },
      mcap: { answer: '["Decision frame"]' },
      ncap: { answer: '["axis"]' },
      'dmod:dl01:learn': { done: true },
      'mmod:ml01:learn': { done: true },
      'nmod:n01:learn': { done: true },
    },
  );
  assert.equal('dlcap' in payload, false);
  assert.equal('mcap' in payload, false);
  assert.equal('ncap' in payload, false);
  assert.equal('dmod:dl01:learn' in payload, false);
  assert.equal('mmod:ml01:learn' in payload, false);
  assert.equal('nmod:n01:learn' in payload, false);
  assert.deepEqual(JSON.parse(payload.dsacap.answer), ['Complexity analysis']);
});

test('the summary names DSA section records and the synced capstone checklist', () => {
  assert.equal(sync.dsaSyncSummary({ 'dsamod:a': {}, 'dsamod:b': {} }), '2 sections');
  assert.equal(sync.dsaSyncSummary({ 'dsamod:a': {} }), '1 section');
  assert.equal(sync.dsaSyncSummary({ dsacap: { answer: '["Complexity analysis"]' } }), '0 sections · capstone');
});

test('a module completed on another device survives the DSA merge', () => {
  const sections = ['learn', 'interview', 'coding', 'logic', 'debug', 'practice', 'miniProject', 'projectLab', 'defense', 'checkpoint'];
  const remote = Object.fromEntries(sections.map((section) => [`dsamod:dsa07:${section}`, { done: true }]));
  const { payload, added } = sync.mergeDsaProgress({}, remote);
  assert.equal(added.length, 10, 'every remote section is a gap on this device');
  assert.equal(dsa.dsaIsModuleComplete('dsa07', payload), true,
    'the merged dsamod payload still counts as a completed DSA module');
  assert.equal(dsa.dsaIsModuleComplete('dl07', payload), false,
    'another course module with the same section names must not be completed by dsamod keys');
});
