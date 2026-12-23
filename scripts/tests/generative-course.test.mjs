/**
 * Generative AI course contract.
 *
 * Checked as data: 24 modules, ten non-empty sections, 120 adjacent editors, 72 labs, five
 * capstones and a 100-point rubric. Every published executable output is then run with the same
 * Python the browser kernel uses; an authored output is never trusted without execution. The
 * progress family and the route/card/workspace wiring are driven separately.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire, register } from 'node:module';

register('./_ts-resolve.mjs', import.meta.url);
const {
  G_CAPSTONE_KEY, G_LAST_KEY, G_SECTION_KEY_PREFIX, gIsModuleComplete, gNextPlace, gProgress,
  gSectionKey, gSectionsDone, generativeCertificate,
} = await import('../../src/core/learning/generativecourse.ts');
const { N_SECTIONS } = await import('../../src/core/learning/ncourse.ts');

const require = createRequire(import.meta.url);
const { build, SECTIONS } = require('../generative-course.cjs');
const { pythonWithNumpy } = require('../lib/python.cjs');

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const normalize = (text) => String(text ?? '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');

test('Generative AI publishes 24 complete ten-section modules with 120 adjacent editors', async () => {
  const file = await build();
  assert.equal(file.course.id, 'generative-ai');
  assert.equal(file.modules.length, 24);
  assert.equal(file.stats.modules, 24);
  assert.equal(file.course.hours, 150);
  assert.deepEqual(file.course.modules, file.modules.map((module) => module.id));
  assert.equal(file.stats.adjacentEditors, 120);
  assert.equal(file.stats.codingLabs, 72);
  assert.equal(file.stats.projects, 5);
  assert.equal(file.stats.capstones, 5);
  assert.equal(new Set(file.modules.map((module) => module.phase)).size, 6);

  for (const module of file.modules) {
    assert.match(module.id, /^g\d{2}$/);
    assert.ok(module.goal.length > 20, `${module.id} needs a real goal`);
    assert.equal(module.topics.length, 5, `${module.id} needs five topics`);
    for (const topic of module.topics) {
      assert.ok(topic.code, `${module.id}/${topic.title} needs adjacent code`);
      assert.ok(topic.body.length > 40, `${module.id}/${topic.title} needs an explanation`);
      assert.ok(topic.simple.length > 20, `${module.id}/${topic.title} needs a Hinglish view`);
    }
    for (const [key, label] of SECTIONS) {
      assert.ok(module.sections[key].length > 0, `${module.id}/${label} is empty`);
    }
    assert.equal(module.sections.learn.length, 5);
    assert.equal(module.sections.coding.length, 3);
    assert.equal(module.sections.debug.length, 2);
    assert.equal(module.sections.checkpoint.length, 4);
    for (const learn of module.sections.learn) {
      assert.ok(learn.code, `${learn.id} has no editor code`);
      assert.ok(learn.output.trim().length > 0, `${learn.id} has no executed output`);
      assert.ok(learn.pro.length > 20, `${learn.id} has no professional explanation`);
    }
    for (const checkpoint of module.sections.checkpoint) {
      assert.equal(checkpoint.options.length, 3);
      assert.equal(new Set(checkpoint.options).size, 3);
      assert.ok(checkpoint.options.includes(checkpoint.answer));
      assert.ok(checkpoint.why.trim().length > 10);
    }
  }

  assert.deepEqual(file.stats.bySection, {
    Learn: 120, Interview: 240, 'Coding Lab': 72, Logic: 168, Debug: 48,
    'Practice Solutions': 120, 'Mini Project': 24, 'Project Lab': 24, Defense: 48, Checkpoint: 96,
  });
  assert.equal(file.stats.entries, 960);
});

test('Generative AI ships five capstones and a 100-point rubric', async () => {
  const file = await build();
  assert.ok(file.capstone);
  assert.equal(file.capstone.tiers.length, 5);
  assert.equal(file.capstone.tiers[4].name.includes('Production-Ready'), true);
  for (const tier of file.capstone.tiers) {
    assert.ok(tier.problem.length > 30);
    assert.ok(tier.requirements.length >= 3);
    assert.ok(tier.stack.length >= 2);
  }
  assert.ok(file.capstone.milestones.length >= 4);
  assert.equal(file.capstone.rubric.reduce((sum, row) => sum + row.weight, 0), 100);
  assert.ok(file.capstone.starter.code.length > 20);
  assert.ok(file.capstone.starter.output.length > 2);
});

test('Generative AI progress is a separate key family with its own certificate rule', () => {
  const modules = [{ id: 'g01' }, { id: 'g02' }];
  const attempts = {};

  assert.equal(gSectionKey('g01', 'learn'), 'gmod:g01:learn');
  assert.equal(G_SECTION_KEY_PREFIX, 'gmod:');
  assert.equal(G_LAST_KEY, 'gen:last');
  assert.equal(G_CAPSTONE_KEY, 'gencap');
  assert.equal(gSectionsDone('g01', attempts), 0);
  assert.equal(gNextPlace(modules, attempts).moduleId, 'g01');

  attempts['amod:g01:learn'] = { done: true };
  attempts['lmod:g01:learn'] = { done: true };
  assert.equal(gSectionsDone('g01', attempts), 0, 'another family never completes a Generative AI section');

  for (const section of N_SECTIONS) attempts[gSectionKey('g01', section.key)] = { done: true };
  assert.equal(gIsModuleComplete('g01', attempts), true);
  assert.equal(gSectionsDone('g01', attempts), 10);
  assert.equal(gNextPlace(modules, attempts).moduleId, 'g02');

  const progress = gProgress(modules, attempts);
  assert.deepEqual(progress, { modulesDone: 1, modulesTotal: 2, pct: 50, sectionsDone: 10, sectionsTotal: 20 });

  const rubric = [{ criterion: 'retrieval', weight: 60 }, { criterion: 'safety', weight: 40 }];
  assert.equal(generativeCertificate(progress, rubric, []).eligible, false);
  const complete = gProgress([{ id: 'g01' }], attempts);
  assert.equal(generativeCertificate(complete, rubric, ['retrieval']).score, 60);
  assert.equal(generativeCertificate(complete, rubric, ['retrieval']).eligible, false);
  assert.equal(generativeCertificate(complete, rubric, ['retrieval', 'safety']).grade, 'excellent');
});

test('every executable Generative AI sample matches its published output', async (t) => {
  const python = pythonWithNumpy();
  if (!python) { t.skip('a local Python with numpy is required for this sample check'); return; }
  const file = await build();
  const cases = [];
  for (const module of file.modules) {
    for (const learn of module.sections.learn) {
      cases.push({ id: learn.id, code: learn.code, expected: learn.output });
    }
    for (const task of module.sections.coding) cases.push({ id: task.id, code: task.solution, expected: task.expected });
    for (const item of module.sections.practice) cases.push({ id: item.id, code: item.solution, expected: item.expected });
    for (const item of module.sections.debug) cases.push({ id: item.id, code: item.fix, expected: null });
  }
  cases.push({ id: 'capstone:starter', code: file.capstone.starter.code, expected: file.capstone.starter.output });

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'generative-course-test-'));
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
    const run = spawnSync(python, [runnerPath, casesPath], {
      encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: 120000,
    });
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

test('Generative AI is wired into the route, course card, workspace and indexes', () => {
  const app = read('src/app/App.tsx');
  const home = read('src/features/courses/CoursesHome.tsx');
  const workspace = read('src/features/numpy-mastery/NWorkspace.tsx');
  const page = read('src/features/generative-ai/GenerativeCoursePage.tsx');

  assert.match(app, /<Route path="\/generative-ai" element=\{<Protect><GenerativeCoursePage \/><\/Protect>\} \/>/);
  assert.match(home, /to="\/generative-ai"/);
  assert.match(home, /Generative AI/);
  assert.match(page, /sectionKey: \(moduleId, section\) => `gmod:\$\{moduleId\}:\$\{section\}`/);
  assert.match(page, /defaultLevel: 'pro'/);
  assert.match(page, /mobileTabs: true/);
  assert.match(page, /split: '50\/50'/);
  assert.match(workspace, /'generative-ai'/);
  assert.match(workspace, /persist=\{id === 'agentic-ai' \|\| id === 'generative-ai'\}/);
  assert.match(read('src/core/platform/search.ts'), /route: '\/generative-ai'/);
  assert.match(read('src/core/learning/paths.ts'), /'\/generative-ai'/);
  assert.match(read('src/core/learning/course-signals.ts'), /'generative-ai'/);
  assert.match(read('scripts/course-banks.cjs'), /generative-ai\/index\.json/);
  assert.ok(read('public/sitemap.xml').includes('/#/generative-ai'), 'the public sitemap lists the course route');
  assert.ok(read('public/generated/course-banks/index.json').includes('"id": "generative-ai"'));
});
