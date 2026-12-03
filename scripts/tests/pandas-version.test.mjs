import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { bundledPandasVersion, pandasVersionFailure } = require('../lib/pandas-version.cjs');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('the pandas write pin follows the version bundled in public/pyodide', () => {
  const lock = JSON.parse(read('public/pyodide/pyodide-lock.json'));
  const required = bundledPandasVersion(ROOT);

  assert.equal(required, lock.packages.pandas.version);
  assert.match(required, /^\d+\.\d+\.\d+/);
});

test('the write path accepts exactly the bundled pandas and refuses every other version', () => {
  const required = bundledPandasVersion(ROOT);
  assert.equal(pandasVersionFailure({ found: required, required, interpreter: 'python' }), null);

  for (const found of ['3.0.6', `${required}.post1`, `${required}-other`]) {
    const message = pandasVersionFailure({ found, required, interpreter: 'python' });
    assert.match(message, /refusing to write stored outputs/);
    assert.ok(message.includes(found), `the refusal must name the found version ${found}`);
    assert.ok(message.includes(required), 'the refusal must name the required version');
    assert.match(message, /public\/pyodide\/pyodide-lock\.json/);
    assert.match(message, /PYTHON/);
  }
});

test('a missing or malformed lock fails closed instead of choosing a version', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pandas-version-'));
  try {
    assert.throws(() => bundledPandasVersion(dir), /pyodide-lock\.json/);
    fs.mkdirSync(path.join(dir, 'public', 'pyodide'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'public', 'pyodide', 'pyodide-lock.json'), '{"packages":{}}', 'utf8');
    assert.throws(() => bundledPandasVersion(dir), /packages\.pandas\.version/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('the writer checks the pinned version before it writes a content file', () => {
  const source = read('scripts/pandas-fill-outputs.cjs');
  const guardAt = source.indexOf('const versionProblem = pandasVersionFailure');
  const writeAt = source.indexOf("fs.writeFileSync(path.join(SRC, file)");

  assert.match(source, /bundledPandasVersion\(ROOT\)/);
  assert.ok(guardAt > -1, 'the writer must call the pinned-version guard');
  assert.ok(writeAt > guardAt, 'the guard must run before the first content write');
});
