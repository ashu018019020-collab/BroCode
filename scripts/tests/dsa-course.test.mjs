import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const artifact = JSON.parse(
  readFileSync(new URL('../../public/generated/dsa-course/index.json', import.meta.url), 'utf8'),
);

test('DSA publishes 28 modules in order', () => {
  assert.equal(artifact.course.id, 'dsa');
  assert.equal(artifact.modules.length, 28);
  const ids = artifact.modules.map((module) => module.id);
  assert.deepEqual(ids, Array.from({ length: 28 }, (_, index) => `dsa${String(index).padStart(2, '0')}`));
  assert.deepEqual(artifact.course.modules, ids);
  assert.deepEqual(artifact.modules.map((module) => module.no), Array.from({ length: 28 }, (_, index) => index));
});

test('every module carries all ten non-empty sections', () => {
  const sections = ['learn', 'interview', 'coding', 'logic', 'debug', 'practice', 'miniProject', 'projectLab', 'defense', 'checkpoint'];
  for (const module of artifact.modules) {
    for (const section of sections) {
      assert.ok(module.sections[section].length > 0, `${module.id}/${section} is empty`);
    }
    assert.ok(module.sections.coding.length >= 6, `${module.id} needs six coding tasks`);
    assert.ok(module.sections.practice.length >= 5, `${module.id} needs five practice tasks`);
    assert.equal(module.entries, Object.values(module.counts).reduce((sum, count) => sum + count, 0));
  }
});

test('only executed tasks are published', () => {
  let coding = 0;
  let practice = 0;
  for (const module of artifact.modules) {
    for (const task of module.sections.coding) {
      coding += 1;
      assert.ok(task.starter && task.solution && task.expected !== undefined && task.expected !== '', `${task.id} is incomplete`);
      assert.ok(task.expected.trim().length > 0, `${task.id} has an empty output`);
    }
    for (const task of module.sections.practice) {
      practice += 1;
      assert.ok(task.solution && task.expected !== undefined && task.expected !== '', `${task.id} is incomplete`);
    }
    for (const item of module.sections.debug) {
      assert.ok(item.error && item.fixedOutput !== undefined && item.fixedOutput !== '', `${item.id} has no executed pair`);
    }
  }
  assert.equal(coding, 168);
  assert.equal(practice, 141);
  assert.equal(coding + practice, 309);
});

test('the capstone and stats are internally consistent', () => {
  assert.equal(artifact.stats.modules, 28);
  assert.equal(artifact.stats.entries, artifact.modules.reduce((sum, module) => sum + module.entries, 0));
  assert.equal(artifact.capstone.tiers.length, 3);
  assert.equal(artifact.capstone.rubric.reduce((sum, row) => sum + row.weight, 0), 100);
  assert.ok(artifact.capstone.milestones.length >= 4);
  assert.ok(artifact.capstone.assessment.pass && artifact.capstone.assessment.excellent);
});

test('no placeholder text reached the artifact', () => {
  const text = JSON.stringify(artifact).toLowerCase();
  for (const word of ['lorem ipsum', 'placeholder', 'todo', 'tbd']) {
    assert.equal(text.includes(word), false, `artifact contains ${word}`);
  }
});
