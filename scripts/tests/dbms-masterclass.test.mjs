/**
 * The DBMS Masterclass is a standalone course: 8 phases, 26 sequential modules and 16 non-empty
 * learning sections per module. The artifact is generated from `content/dbms-mastery/`, so this
 * test pins the published result and re-runs the generator in dry-run mode to catch a stale file.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const readJson = (relative) => JSON.parse(read(relative));
const artifact = readJson('public/generated/dbms-masterclass/index.json');

test('dbms: 8 phases and 26 sequential modules with real topics', () => {
  assert.equal(artifact.course.id, 'dbms-masterclass');
  assert.equal(artifact.stats.phases, 8);
  assert.equal(artifact.stats.modules, 26);
  assert.equal(artifact.phases.length, 8);
  assert.equal(artifact.modules.length, 26);
  assert.deepEqual(
    artifact.modules.map((module) => module.id),
    Array.from({ length: 26 }, (_, index) => `dbms${String(index + 1).padStart(2, '0')}`),
  );
  for (const [index, phase] of artifact.phases.entries()) {
    assert.equal(phase.no, index + 1);
    assert.ok(phase.modules.length >= 2, `${phase.id}: a phase must publish modules`);
  }
  for (const module of artifact.modules) {
    assert.ok(module.topics.length >= 3, `${module.id}: 3+ topics`);
    assert.ok(module.banks.learn.length >= 3, `${module.id}: learn bank`);
    assert.ok(module.banks.interview.length >= 1, `${module.id}: interview bank`);
    assert.ok(module.banks.labs.length >= 1, `${module.id}: lab bank`);
    assert.ok(module.banks.logic.length >= 1, `${module.id}: logic bank`);
    assert.ok(module.banks.debug.length >= 1, `${module.id}: debug bank`);
    assert.ok(module.banks.revision.length >= 1, `${module.id}: revision bank`);
  }
  assert.equal(artifact.stats.topics, 82);
  assert.equal(artifact.stats.bank, 240);
});

test('dbms: every module publishes all 16 learning sections, none empty', () => {
  assert.equal(artifact.stats.sections, 416);
  for (const module of artifact.modules) {
    assert.equal(module.sections.length, 16, `${module.id}: 16 sections`);
    assert.equal(new Set(module.sections.map((section) => section.id)).size, 16, `${module.id}: unique section ids`);
    for (const section of module.sections) {
      assert.ok(section.title.trim().length > 0, `${module.id}/${section.id}: title`);
      assert.ok(section.items.length > 0, `${module.id}/${section.id}: non-empty`);
      assert.ok(section.items.every((item) => typeof item === 'string' && item.trim().length > 0), `${module.id}/${section.id}: no empty items`);
    }
  }
});

test('dbms: question text is unique across every bank', () => {
  const seen = new Set();
  for (const module of artifact.modules) {
    for (const bank of ['learn', 'interview', 'labs', 'logic', 'debug', 'revision']) {
      for (const item of module.banks[bank]) {
        const text = (item.q || item.title).trim().toLowerCase();
        assert.ok(!seen.has(text), `duplicate question/title: ${item.q || item.title}`);
        seen.add(text);
      }
    }
  }
});

test('dbms: learner units are chapters and every chapter is open', () => {
  const page = read('src/features/dbms-mastery/DbmsCoursePage.tsx');
  const panel = read('src/features/labs/SqlMasterclass.tsx');

  // The generated deep dive uses the learner-facing noun, not the internal data name.
  assert.match(artifact.modules[0].sections[0].items[1], /^This is chapter 01 of 26/);
  assert.match(artifact.course.description, /26 chapters/);
  assert.match(page, /unit="chapter"/);
  assert.match(page, /unlockAll/);
  assert.match(page, /function ChapterPractice/);
  assert.match(page, /module\.practice/);
  assert.match(page, /example\.mode/);
  assert.match(page, /EXAMPLE_MODE_LABEL/);
  assert.match(page, /exampleMode === 'sql' \? \(/);
  assert.match(page, /EXAMPLE_MODE_NOTE\[exampleMode\]/);
  assert.doesNotMatch(page, /const SANDBOX_SETUP/);
  assert.doesNotMatch(page, /SANDBOX_STARTER/);
  assert.match(page, /runSQL\(/);
  assert.match(page, /sqliteSchema\(/);
  assert.match(panel, /unit\?: 'module' \| 'chapter'/);
  assert.match(panel, /unlockAll \?\?|unlockAll \|\||unlockAll/);
});

test('dbms: every chapter owns a distinct practice sandbox and classified examples', () => {
  const setups = new Set();
  const starters = new Set();
  const modes = new Set();

  for (const module of artifact.modules) {
    assert.ok(Array.isArray(module.practice?.setup), `${module.id}: practice setup`);
    assert.ok(module.practice.setup.length >= 2, `${module.id}: two+ setup statements`);
    assert.ok(module.practice.setup.some((statement) => /^CREATE TABLE/i.test(statement)), `${module.id}: creates a table`);
    assert.ok(module.practice.starter.trim().length > 0, `${module.id}: starter query`);
    setups.add(module.practice.setup.join('\n'));
    starters.add(module.practice.starter);

    for (const topic of module.topics) {
      assert.ok(
        ['sql', 'pseudocode', 'tables', 'engine'].includes(topic.example.mode),
        `${module.id}/${topic.id}: example mode ${topic.example.mode}`,
      );
      modes.add(topic.example.mode);
    }
  }

  // The old page loaded one shared school schema on every chapter; each chapter must differ now.
  assert.equal(setups.size, artifact.modules.length, 'every chapter has its own tables');
  assert.equal(starters.size, artifact.modules.length, 'every chapter has its own starter');
  assert.ok(modes.has('sql'), 'some authored examples are runnable SQL');
  assert.ok(modes.has('pseudocode'), 'pseudocode examples are marked');

  // Spot-check chapters whose authored examples are not SQL at all.
  const dependencies = artifact.modules.find((module) => module.id === 'dbms09');
  assert.ok(dependencies.topics.every((topic) => topic.example.mode === 'pseudocode'));
  const introduction = artifact.modules.find((module) => module.id === 'dbms01');
  assert.ok(introduction.topics.every((topic) => topic.example.mode === 'sql'));
});

test('dbms: the generator is current and the native route/card are registered', () => {
  const run = spawnSync(process.execPath, [path.join(ROOT, 'scripts', 'dbms-masterclass.cjs')], {
    cwd: ROOT,
    encoding: 'utf8',
  });
  assert.equal(run.status, 0, run.stderr || run.stdout);

  assert.match(read('src/app/App.tsx'), /Route path="\/dbms"/);
  assert.match(read('src/core/learning/paths.ts'), /'\/dbms'/);
  assert.match(read('src/core/platform/search.ts'), /route: '\/dbms'/);
  assert.match(read('src/features/practice/QuestionBank.tsx'), /id: 'dbms-masterclass'/);
  assert.match(read('src/features/practice/CourseBankPanel.tsx'), /useDbmsMasterclass\(\)/);
  assert.match(read('src/features/courses/CoursesHome.tsx'), /renderDbms/);
  assert.match(read('src/features/dbms-mastery/DbmsLogo.tsx'), /<svg/);

  // The standalone course must not be inserted into the 36-step/11-course registry.
  const courses = readJson('content/courses/courses.json');
  assert.equal(courses.courses.length, 11);
  assert.ok(!courses.courses.some((course) => course.id === 'dbms-masterclass'));
});
