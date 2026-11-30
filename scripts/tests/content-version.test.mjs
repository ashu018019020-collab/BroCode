/**
 * The service worker's cache names must be digests of the files it holds.
 *
 * The bug this exists for: `CACHE` was a hand-typed number tied to the tab icon's `?v=` counter, so
 * a corrected pandas output shipped while a warmed browser kept serving the old course JSON — the
 * fix was live, invisible, and looked like a broken app. Now the name IS the content: the first test
 * fails the moment `public/generated` changes without `npm run sw:version`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const require = createRequire(import.meta.url);
const {
  digestOf, contentDigest, shellDigest, expectedNames, pinnedNames, mismatches,
} = require('../content-version.cjs');

test('the content cache is the digest of public/generated as it ships', () => {
  const pinned = pinnedNames(read('public/sw.js'));
  assert.equal(
    pinned.content,
    `aiml-content-${contentDigest()}`,
    'public/generated changed without a cache bump — run `npm run sw:version`',
  );
});

test('the shell cache is the digest of the brand art, not the icon ?v= counter', () => {
  const pinned = pinnedNames(read('public/sw.js'));
  assert.equal(
    pinned.shell,
    `aiml-shell-${shellDigest()}`,
    'public/brand changed without a cache bump — run `npm run sw:version`',
  );
  const sw = read('public/sw.js');
  assert.ok(!/aiml-v\d/.test(sw), 'the worker must not carry the hand-typed icon version');
  assert.ok(!/\?v=/.test(sw), 'the tab icon counter and the cache names must stay independent');
});

test('a stale stamp is reported per cache, so art and content bump separately', () => {
  const expected = expectedNames();
  assert.deepEqual(mismatches(expected, expected), []);
  assert.deepEqual(mismatches({ ...expected, content: 'aiml-content-000000000000' }, expected), ['content']);
  assert.deepEqual(mismatches({ shell: 'aiml-shell-00000000', content: expected.content }, expected), ['shell']);
});

test('the digest tracks bytes, names and membership, and ignores no-op rewrites', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'brocode-digest-'));
  try {
    fs.writeFileSync(path.join(dir, 'a.json'), '{"a":1}');
    fs.writeFileSync(path.join(dir, 'b.json'), '{"b":2}');
    const base = digestOf([dir], 12);
    assert.match(base, /^[0-9a-f]{12}$/);

    fs.writeFileSync(path.join(dir, 'a.json'), '{"a":1} '); // one byte of real change
    const edited = digestOf([dir], 12);
    assert.notEqual(edited, base, 'editing a file must rename the cache');

    fs.writeFileSync(path.join(dir, 'a.json'), '{"a":1}'); // back to identical bytes
    assert.equal(digestOf([dir], 12), base, 'regenerating identical output must not invalidate anything');

    fs.writeFileSync(path.join(dir, 'c.json'), '{"c":3}');
    const added = digestOf([dir], 12);
    assert.notEqual(added, base, 'a new file must rename the cache');

    fs.renameSync(path.join(dir, 'c.json'), path.join(dir, 'd.json'));
    assert.notEqual(digestOf([dir], 12), added, 'a renamed file is a different URL and must count');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('generated files are served from the content cache, and only it is replaced on a content bump', () => {
  const sw = read('public/sw.js');
  assert.match(sw, /const CACHES = \[SHELL_CACHE, CONTENT_CACHE\]/, 'both caches must survive activation');
  assert.match(sw, /keys\.filter\(\(k\) => !CACHES\.includes\(k\)\)/, 'activate must purge every other cache');
  assert.match(sw, /url\.pathname\.includes\('\/generated\/'\)/, 'generated content must be routed');
  assert.match(sw, /url\.pathname\.includes\('\/notebooks'\)/, 'notebook exports must be routed');

  const contentBranch = sw.slice(sw.indexOf('const isContent'), sw.indexOf('// Static assets'));
  assert.match(contentBranch, /caches\.match\(req\)/, 'content must fall back to the content cache offline');
  assert.match(contentBranch, /remember\(CONTENT_CACHE/, 'content must be stored in the content cache');
  assert.ok(!/SHELL_CACHE/.test(contentBranch), 'content must never be stored in the shell cache');

  const shellBranch = sw.slice(sw.indexOf('// Static assets'));
  assert.match(shellBranch, /remember\(SHELL_CACHE/, 'assets must be stored in the shell cache');
  assert.ok(!/CONTENT_CACHE/.test(shellBranch), 'assets must never be stored in the content cache');
});
