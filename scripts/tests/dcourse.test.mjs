/**
 * Deep Learning course contract.
 *
 * The generated artifact is checked as data (26 modules, ten non-empty sections, unique ids, real
 * MCQ options) and every executable snippet is actually run with the same Python + NumPy the course
 * uses. The test never trusts an authored `output` field without executing it.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { build, SECTIONS } = require('../deep-learning-course.cjs');
const { pythonWithNumpy } = require('../lib/python.cjs');

const normalize = (text) => String(text ?? '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');

test('deep learning publishes 26 complete ten-section modules', async () => {
  const file = await build();
  assert.equal(file.course.id, 'deep-learning');
  assert.equal(file.modules.length, 26);
  assert.equal(file.stats.modules, 26);
  assert.equal(file.course.modules.length, 26);
  assert.deepEqual(file.course.modules, file.modules.map((module) => module.id));

  for (const module of file.modules) {
    assert.match(module.id, /^dl\d{2}$/);
    assert.ok(module.goal.length > 20, `${module.id} needs a real goal`);
    assert.ok(module.topics.length >= 4, `${module.id} needs four topics`);
    for (const [key, label] of SECTIONS) {
      assert.ok(module.sections[key].length > 0, `${module.id}/${label} is empty`);
    }
    assert.ok(module.counts.coding >= 2, `${module.id} needs coding tasks`);
    assert.ok(module.counts.debug >= 2, `${module.id} needs debug tasks`);
    for (const checkpoint of module.sections.checkpoint) {
      assert.equal(checkpoint.options.length, 3);
      assert.equal(new Set(checkpoint.options).size, 3);
      assert.ok(checkpoint.options.includes(checkpoint.answer));
      assert.ok(checkpoint.why.trim().length > 10);
    }
  }

  assert.ok(file.stats.bySection.Interview >= 50);
  assert.ok(file.stats.bySection['Coding Lab'] >= 50);
  assert.ok(file.stats.bySection.Logic >= 50);
  assert.ok(file.stats.bySection.Debug >= 50);
  assert.ok(file.stats.entries > 700);
  assert.equal(file.stats.entries, Object.values(file.stats.bySection).reduce((sum, count) => sum + count, 0));
});

test('deep learning capstone has three tracks and a 100-point rubric', async () => {
  const file = await build();
  assert.ok(file.capstone);
  assert.equal(file.capstone.tiers.length, 3);
  assert.ok(file.capstone.milestones.length >= 4);
  assert.equal(file.capstone.rubric.reduce((sum, row) => sum + row.weight, 0), 100);
  assert.ok(file.capstone.starter.code.length > 20);
  assert.ok(file.capstone.starter.output.length > 20);
});

test('every executable deep learning sample matches its published output', async (t) => {
  const python = pythonWithNumpy();
  if (!python) { t.skip('a local Python with numpy is required for this sample check'); return; }
  const file = await build();
  const cases = [];
  for (const module of file.modules) {
    for (const topic of module.topics ?? []) {
      if (topic.code) cases.push({ id: `${module.id}:learn:${topic.title}`, code: topic.code, expected: topic.output });
    }
    for (const task of module.sections.coding) cases.push({ id: task.id, code: task.solution, expected: task.expected });
    for (const item of module.sections.practice) cases.push({ id: item.id, code: item.solution, expected: item.expected });
    for (const item of module.sections.debug) cases.push({ id: item.id, code: item.fix, expected: null });
  }
  cases.push({ id: 'capstone:starter', code: file.capstone.starter.code, expected: file.capstone.starter.output });

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dl-course-test-'));
  const casesPath = path.join(dir, 'cases.json');
  const runnerPath = path.join(dir, 'run.py');
  fs.writeFileSync(casesPath, JSON.stringify(cases));
  fs.writeFileSync(runnerPath, [
    'import contextlib, io, json, sys, traceback',
    'cases = json.load(open(sys.argv[1], encoding="utf-8"))',
    'results = []',
    'for case in cases:',
    '    buf = io.StringIO()',
    '    ok = True',
    '    error = ""',
    '    try:',
    '        with contextlib.redirect_stdout(buf):',
    '            exec(compile(case["code"], case["id"], "exec"), {})',
    '    except Exception:',
    '        ok = False',
    '        error = traceback.format_exc().strip().splitlines()[-1]',
    '    results.append({"id": case["id"], "ok": ok, "out": buf.getvalue(), "error": error, "expected": case["expected"]})',
    'print("<<<RESULTS>>>")',
    'print(json.dumps(results))',
  ].join('\n'));

  try {
    const run = spawnSync(python, [runnerPath, casesPath], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
    const marker = run.stdout.indexOf('<<<RESULTS>>>');
    assert.ok(marker >= 0, run.stderr || run.stdout);
    const results = JSON.parse(run.stdout.slice(marker + 13).trim());
    assert.equal(results.length, cases.length);
    const problems = [];
    for (const result of results) {
      if (!result.ok) problems.push(`${result.id}: ${result.error}`);
      else if (result.expected !== null && normalize(result.out) !== normalize(result.expected)) {
        problems.push(`${result.id}: expected ${JSON.stringify(normalize(result.expected))}, got ${JSON.stringify(normalize(result.out))}`);
      }
    }
    assert.deepEqual(problems, []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
