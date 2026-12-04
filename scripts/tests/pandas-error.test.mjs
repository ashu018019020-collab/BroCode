import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { errorClass, normalizeError } = require('../lib/pandas-error.cjs');
const { collectPandasSamples } = require('../lib/pandas-samples.cjs');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

test('pandas error: module-qualified exception names compare by their leaf class', () => {
  assert.equal(errorClass('pandas.errors.IntCastingNaNError: bad value'), 'intcastingnanerror');
  assert.equal(errorClass('pandas._libs.tslibs.parsing.DateParseError: bad date'), 'dateparseerror');
  assert.equal(errorClass('TypeError: nope'), 'typeerror');
  assert.equal(errorClass('ValueError'), 'valueerror');
  assert.equal(errorClass(''), '');
});

test('pandas error: re.PatternError is the same class as re.error', () => {
  assert.equal(errorClass('re.error: unterminated character set'), 'error');
  assert.equal(errorClass('re.PatternError: unterminated character set'), 'error');
});

test('pandas error: normalizeError strips Did you mean detail without changing the class', () => {
  const raw = 'AttributeError: module has no attribute "append"  Did you mean: "append"?';
  assert.equal(errorClass(raw), 'attributeerror');
  assert.equal(normalizeError(raw), 'AttributeError: module has no attribute "append"');
});

test('pandas error: raise samples carry the declared class, wrong-output samples do not', () => {
  const modules = [{
    id: 'p01',
    topics: [],
    tasks: [],
    debug: [
      {
        title: 'raise',
        broken: 'int("x")',
        fix: 'int("1")',
        error: "ValueError: invalid literal for int() with base 10: 'x'",
        fixedOutput: '1',
      },
      {
        title: 'wrong output',
        broken: 'print(4)',
        fix: 'print(5)',
        error: 'Wrong output: prints 4.',
        brokenOutput: '4',
        fixedOutput: '5',
      },
    ],
  }];

  const { samples } = collectPandasSamples(modules);
  const broken = samples.filter((sample) => sample.kind === 'debug-broken');
  assert.equal(broken.length, 2);

  assert.equal(broken[0].expectsRaise, true);
  assert.match(broken[0].expectedError, /^ValueError:/);
  assert.equal(errorClass(broken[0].expectedError), 'valueerror');

  assert.equal(broken[1].expectsRaise, false);
  assert.equal(broken[1].expectedError, null);
});

test('pandas pyodide audit: compares the declared class with the class Pyodide raises', () => {
  const source = fs.readFileSync(path.join(ROOT, 'scripts', 'pandas-pyodide-audit.mjs'), 'utf8');
  assert.match(source, /errorClass\(sample\.expectedError\)/);
  assert.match(source, /errorClass\(result\.error\)/);
  assert.match(source, /declares .*Pyodide raises/);
  assert.match(source, /raisesMatched/);
});
