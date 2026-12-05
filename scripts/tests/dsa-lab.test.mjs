import test from 'node:test';
import assert from 'node:assert/strict';
import { DSA_LABS, buildLabTrace } from '../../src/core/learning/dsa-lab.ts';

test('eight labs are registered with unique ids', () => {
  assert.equal(DSA_LABS.length, 8);
  assert.equal(new Set(DSA_LABS.map((lab) => lab.id)).size, 8);
});

test('every trace is real, non-empty and index-safe', () => {
  for (const lab of DSA_LABS) {
    const trace = buildLabTrace(lab.id);
    assert.equal(trace.id, lab.id);
    assert.ok(trace.steps.length >= 4, `${lab.id} needs a meaningful trace`);
    for (const step of trace.steps) {
      assert.ok(step.note.trim().length > 0, `${lab.id} has an empty note`);
      assert.ok(Array.isArray(step.values));
      for (const index of [...step.active, ...step.done]) {
        assert.ok(index >= 0 && index < step.values.length, `${lab.id} has an out-of-range index ${index}`);
      }
      if (step.grid) {
        const width = step.grid[0]?.length ?? 0;
        assert.ok(step.grid.every((row) => row.length === width), `${lab.id} has a ragged grid`);
      }
    }
  }
});

test('the traces end in the state the algorithms actually reach', () => {
  assert.deepEqual(buildLabTrace('reverse').steps.at(-1).values, [6, 1, 9, 2, 5]);
  assert.deepEqual(buildLabTrace('bubble').steps.at(-1).values, [1, 2, 4, 5, 8]);
  assert.equal(buildLabTrace('bfs').steps.at(-1).values.length, 5);
  assert.equal(buildLabTrace('dfs').steps.at(-1).values.length, 5);
  assert.deepEqual(buildLabTrace('stack').steps.at(-1).secondary, []);
  assert.equal(buildLabTrace('list').steps.at(-1).pointers?.[0]?.index, 3);
  assert.equal(buildLabTrace('lcs').steps.at(-1).grid?.[3]?.[2], 2);
  assert.match(buildLabTrace('binary').steps.at(-1).note, /Found 7/);
});
