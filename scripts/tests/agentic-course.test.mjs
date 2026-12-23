/**
 * Agentic AI Engineering course contract.
 *
 * Checked as data: 16 modules, ten non-empty sections, 80 adjacent editors, 48 labs, four guided
 * projects and one capstone. Every published executable output is then run with the same Python the
 * browser kernel uses; an authored output is never trusted without execution. The progress family
 * and the route/card/workspace wiring are driven separately.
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
  A_CAPSTONE_KEY, A_LAST_KEY, A_SECTION_KEY_PREFIX, aIsModuleComplete, aNextPlace, aProgress,
  aSectionKey, aSectionsDone, agenticCertificate,
} = await import('../../src/core/learning/agenticcourse.ts');
const { N_SECTIONS } = await import('../../src/core/learning/ncourse.ts');

const require = createRequire(import.meta.url);
const { build, SECTIONS } = require('../agentic-course.cjs');
const { pythonWithNumpy } = require('../lib/python.cjs');

const ROOT = path.resolve(import.meta.dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');
const normalize = (text) => String(text ?? '').replace(/\r\n?/g, '\n').replace(/\n+$/, '');

test('Agentic AI publishes 16 complete ten-section modules with 80 adjacent editors', async () => {
  const file = await build();
  assert.equal(file.course.id, 'agentic-ai');
  assert.equal(file.modules.length, 16);
  assert.equal(file.stats.modules, 16);
  assert.deepEqual(file.course.modules, file.modules.map((module) => module.id));
  assert.equal(file.stats.adjacentEditors, 80);
  assert.equal(file.stats.codingLabs, 48);

  for (const module of file.modules) {
    assert.match(module.id, /^ag\d{2}$/);
    assert.ok(module.goal.length > 20, `${module.id} needs a real goal`);
    assert.equal(module.topics.length, 5, `${module.id} needs five topics`);
    for (const topic of module.topics) {
      assert.ok(topic.code, `${module.id}/${topic.title} needs adjacent code`);
    }
    for (const [key, label] of SECTIONS) {
      assert.ok(module.sections[key].length > 0, `${module.id}/${label} is empty`);
    }
    assert.equal(module.sections.learn.length, 5);
    assert.equal(module.sections.coding.length, 3);
    assert.equal(module.sections.debug.length, 2);
    for (const learn of module.sections.learn) {
      assert.ok(learn.code, `${learn.id} has no editor code`);
      assert.ok(learn.output.trim().length > 0, `${learn.id} has no executed output`);
    }
    for (const checkpoint of module.sections.checkpoint) {
      assert.equal(checkpoint.options.length, 3);
      assert.equal(new Set(checkpoint.options).size, 3);
      assert.ok(checkpoint.options.includes(checkpoint.answer));
      assert.ok(checkpoint.why.trim().length > 10);
    }
  }

  assert.deepEqual(file.stats.bySection, {
    Learn: 80, Interview: 144, 'Coding Lab': 48, Logic: 144, Debug: 32,
    'Practice Solutions': 128, 'Mini Project': 16, 'Project Lab': 16, Defense: 32, Checkpoint: 64,
  });
  assert.equal(file.stats.entries, 704);
});

test('Agentic AI capstone has four projects, one final capstone and a 100-point rubric', async () => {
  const file = await build();
  assert.ok(file.capstone);
  assert.equal(file.capstone.tiers.length, 4);
  assert.equal(file.capstone.finalProject.name.includes('BroCode AI Learning Agent'), true);
  assert.ok(file.capstone.finalProject.requirements.length >= 5);
  assert.ok(file.capstone.milestones.length >= 4);
  assert.equal(file.capstone.rubric.reduce((sum, row) => sum + row.weight, 0), 100);
  assert.ok(file.capstone.starter.code.length > 20);
  assert.ok(file.capstone.starter.output.length > 2);
});

test('Agentic AI progress is a separate key family with its own certificate rule', () => {
  const modules = [{ id: 'ag01' }, { id: 'ag02' }];
  const attempts = {};

  assert.equal(aSectionKey('ag01', 'learn'), 'amod:ag01:learn');
  assert.equal(A_SECTION_KEY_PREFIX, 'amod:');
  assert.equal(A_LAST_KEY, 'agent:last');
  assert.equal(A_CAPSTONE_KEY, 'agentcap');
  assert.equal(aSectionsDone('ag01', attempts), 0);
  assert.equal(aNextPlace(modules, attempts).moduleId, 'ag01');

  attempts['lmod:ag01:learn'] = { done: true };
  attempts['nmod:ag01:learn'] = { done: true };
  assert.equal(aSectionsDone('ag01', attempts), 0, 'another family never completes an Agentic section');

  for (const section of N_SECTIONS) attempts[aSectionKey('ag01', section.key)] = { done: true };
  assert.equal(aIsModuleComplete('ag01', attempts), true);
  assert.equal(aSectionsDone('ag01', attempts), 10);
  assert.equal(aNextPlace(modules, attempts).moduleId, 'ag02');

  const progress = aProgress(modules, attempts);
  assert.deepEqual(progress, { modulesDone: 1, modulesTotal: 2, pct: 50, sectionsDone: 10, sectionsTotal: 20 });

  const rubric = [{ criterion: 'retrieval', weight: 60 }, { criterion: 'safety', weight: 40 }];
  assert.equal(agenticCertificate(progress, rubric, []).eligible, false);
  const complete = aProgress([{ id: 'ag01' }], attempts);
  assert.equal(agenticCertificate(complete, rubric, ['retrieval']).score, 60);
  assert.equal(agenticCertificate(complete, rubric, ['retrieval']).eligible, false);
  assert.equal(agenticCertificate(complete, rubric, ['retrieval', 'safety']).grade, 'excellent');
});

test('every executable Agentic AI sample matches its published output', async (t) => {
  const python = pythonWithNumpy();
  if (!python) { t.skip('a local Python with numpy is required for this sample check'); return; }
  const file = await build();
  const cases = [];
  for (const module of file.modules) {
    for (const learn of module.sections.learn) {
      cases.push({ id: learn.id, code: learn.code, expected: learn.output });
    }
    for (const task of module.sections.coding) cases.push({ id: task.id, code: task.solution, expected: task.expected });
    for (const item of module.sections.practice.filter((entry) => entry.title.startsWith('Rebuild from memory'))) {
      cases.push({ id: item.id, code: item.solution, expected: item.expected });
    }
    for (const item of module.sections.debug) cases.push({ id: item.id, code: item.fix, expected: null });
  }
  for (const item of file.modules.flatMap((module) => module.sections.practice).filter((entry) => !entry.title.startsWith('Rebuild from memory'))) {
    cases.push({ id: item.id, code: item.solution, expected: item.expected });
  }
  cases.push({ id: 'capstone:starter', code: file.capstone.starter.code, expected: file.capstone.starter.output });

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-course-test-'));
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
      encoding: 'utf8', maxBuffer: 32 * 1024 * 1024, timeout: 120000,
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

test('Agentic AI is wired into the existing route, course card and workspace', () => {
  const app = read('src/app/App.tsx');
  const home = read('src/features/courses/CoursesHome.tsx');
  const workspace = read('src/features/numpy-mastery/NWorkspace.tsx');
  const page = read('src/features/agentic-ai/AgenticCoursePage.tsx');
  const css = read('src/features/agentic-ai/agentic.css');

  assert.match(app, /<Route path="\/agentic-ai" element=\{<Protect><AgenticCoursePage \/><\/Protect>\} \/>/);
  assert.match(home, /to="\/agentic-ai"/);
  assert.match(home, /Agentic AI Engineering/);
  assert.match(page, /sectionKey: \(moduleId, section\) => `amod:\$\{moduleId\}:\$\{section\}`/);
  assert.match(page, /mobileTabs: true/);
  assert.match(page, /split: '50\/50'/);
  assert.match(workspace, /'agentic-ai'/);
  assert.match(workspace, /persist=\{id === 'agentic-ai' \|\| id === 'generative-ai'\}/);
  assert.match(css, /\.agentic-pane-learn \{[^}]*flex: 0 0 50%/s, 'the study pane is a 50/50 half of the split');
  assert.match(css, /\.agentic-pane\.mobile-pane-hidden \{[^}]*display: none/s);
  assert.match(read('src/core/platform/search.ts'), /route: '\/agentic-ai'/);
  assert.match(read('src/core/learning/paths.ts'), /'\/agentic-ai'/);
  assert.match(read('src/core/learning/course-signals.ts'), /'agentic-ai'/);
  assert.ok(read('public/sitemap.xml').includes('/#/agentic-ai'), 'the public sitemap lists the course route');
});
