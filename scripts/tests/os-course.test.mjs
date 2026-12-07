import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const artifact = JSON.parse(
  readFileSync(new URL('../../public/generated/os-course/index.json', import.meta.url), 'utf8'),
);

test('Operating Systems publishes 20 modules in order', () => {
  assert.equal(artifact.course.id, 'os');
  assert.equal(artifact.modules.length, 20);
  const ids = artifact.modules.map((module) => module.id);
  assert.deepEqual(ids, Array.from({ length: 20 }, (_, index) => `os${String(index).padStart(2, '0')}`));
  assert.deepEqual(artifact.course.modules, ids);
  assert.deepEqual(artifact.modules.map((module) => module.no), Array.from({ length: 20 }, (_, index) => index));
});

test('every module carries all ten non-empty sections', () => {
  const sections = ['learn', 'interview', 'coding', 'logic', 'debug', 'practice', 'miniProject', 'projectLab', 'defense', 'checkpoint'];
  for (const module of artifact.modules) {
    for (const section of sections) {
      assert.ok(module.sections[section].length > 0, `${module.id}/${section} is empty`);
    }
    assert.ok(module.sections.learn.length >= 10, `${module.id} needs ten lessons`);
    assert.ok(module.sections.coding.length >= 6, `${module.id} needs six coding tasks`);
    assert.ok(module.sections.practice.length >= 5, `${module.id} needs five practice tasks`);
    assert.ok(module.sections.interview.length >= 8, `${module.id} needs eight interview questions`);
    assert.equal(module.entries, Object.values(module.counts).reduce((sum, count) => sum + count, 0));
  }
});

test('only executed code carries an output', () => {
  let tasks = 0;
  for (const module of artifact.modules) {
    for (const task of [...module.sections.coding, ...module.sections.practice]) {
      tasks += 1;
      assert.ok(task.solution && task.expected !== undefined, `${task.id} is incomplete`);
      assert.ok(String(task.expected).trim().length > 0, `${task.id} has an empty output`);
    }
    for (const item of module.sections.debug) {
      assert.ok(item.error && item.fixedOutput, `${item.id} has no executed error/fix`);
      assert.notEqual(item.fix, item.code, `${item.id} fix equals the broken sample`);
    }
  }
  assert.ok(tasks >= 200, `expected at least 200 executable tasks, found ${tasks}`);
});

test('every checkpoint answer is one of its three options', () => {
  for (const module of artifact.modules) {
    for (const checkpoint of module.sections.checkpoint) {
      assert.equal(checkpoint.options.length, 3, `${checkpoint.id} needs three options`);
      assert.equal(new Set(checkpoint.options).size, 3, `${checkpoint.id} repeats an option`);
      assert.ok(checkpoint.options.includes(checkpoint.answer), `${checkpoint.id} answer is not an option`);
      assert.ok(checkpoint.why.trim().length > 0, `${checkpoint.id} needs an explanation`);
    }
  }
});

test('the capstone carries five projects and a 100-point rubric', () => {
  assert.equal(artifact.capstone.projects.length, 5);
  for (const project of artifact.capstone.projects) {
    assert.ok(project.requirements.length >= 3, `${project.name} needs requirements`);
    assert.ok(project.deliverables.length > 0, `${project.name} needs a deliverable`);
  }
  assert.equal(artifact.capstone.rubric.reduce((sum, row) => sum + row.weight, 0), 100);
});

test('published counts are the real record counts', () => {
  const total = artifact.modules.reduce((sum, module) => sum + module.entries, 0);
  assert.equal(artifact.stats.entries, total);
  assert.equal(artifact.stats.bySection.Learn, artifact.modules.reduce((sum, module) => sum + module.sections.learn.length, 0));
  assert.equal(artifact.stats.bySection['Coding Lab'], 120);
  assert.equal(artifact.stats.bySection.Checkpoint, 80);
});
