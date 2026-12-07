import test from 'node:test';
import assert from 'node:assert/strict';
import { OS_LABS, runOsLab } from '../../src/core/learning/os-lab.ts';

test('twelve labs are registered with unique ids', () => {
  assert.equal(OS_LABS.length, 12);
  assert.equal(new Set(OS_LABS.map((lab) => lab.id)).size, 12);
});

test('every lab runs its own sample without inventing a step', () => {
  for (const lab of OS_LABS) {
    const trace = runOsLab(lab.id, {
      algorithm: lab.algorithms?.[0], sample: lab.sample, frames: lab.frames ?? 3, quantum: 2,
    });
    assert.equal(trace.id, lab.id);
    assert.ok(trace.steps.length >= 2, `${lab.id} needs a real trace`);
    for (const step of trace.steps) {
      assert.ok(step.title.trim().length > 0, `${lab.id} has an empty step title`);
      assert.ok(step.detail.trim().length > 0, `${lab.id} has an empty explanation`);
      if (step.grid) {
        const width = step.grid.head.length;
        assert.ok(step.grid.rows.every((row) => row.length === width), `${lab.id} has a ragged grid`);
      }
    }
    assert.ok(trace.summary.length >= 2, `${lab.id} needs a summary`);
  }
});

test('FCFS computes completion, turnaround and waiting from the run', () => {
  const trace = runOsLab('cpu', { algorithm: 'fcfs', sample: 'A:0:5\nB:1:3\nC:2:8\nD:4:2' });
  assert.equal(trace.summary.find((item) => item.label === 'Average waiting')?.value, '5.5');
  assert.equal(trace.summary.find((item) => item.label === 'Average turnaround')?.value, '10');
  const final = trace.steps.at(-1);
  assert.deepEqual(final?.gantt?.map((block) => `${block.label}${block.start}-${block.end}`), ['A0-5', 'B5-8', 'C8-16', 'D16-18']);
});

test('SJF is never worse than FCFS on the same table', () => {
  const sample = 'A:0:7\nB:2:4\nC:4:1\nD:5:4';
  const fcfs = Number(runOsLab('cpu', { algorithm: 'fcfs', sample }).summary[0].value);
  const sjf = Number(runOsLab('cpu', { algorithm: 'sjf', sample }).summary[0].value);
  assert.ok(sjf <= fcfs, `sjf ${sjf} should beat fcfs ${fcfs} on average waiting`);
});

test('page replacement matches hand-computed fault counts', () => {
  const sample = '7,0,1,2,0,3,0,4,2,3,0,3,2';
  const faults = (algorithm) => Number(runOsLab('pagereplace', { algorithm, sample, frames: 3 }).summary[0].value);
  assert.equal(faults('fifo'), 10);
  assert.equal(faults('lru'), 9);
  assert.equal(faults('optimal'), 7);
});

test('FIFO shows Belady anomaly when more frames cost more faults', () => {
  const sample = '1,2,3,4,1,2,5,1,2,3,4,5';
  const three = Number(runOsLab('pagereplace', { algorithm: 'fifo', sample, frames: 3 }).summary[0].value);
  const four = Number(runOsLab('pagereplace', { algorithm: 'fifo', sample, frames: 4 }).summary[0].value);
  assert.ok(four > three, `expected more faults with 4 frames, got ${four} vs ${three}`);
  assert.equal(runOsLab('pagereplace', { algorithm: 'fifo', sample, frames: 3 }).summary.at(-1)?.value, 'anomaly');
});

test('disk scheduling totals match the hand calculation', () => {
  const sample = '98,183,37,122,14,124,65,67 | head=53 max=199';
  const movement = (algorithm) => Number(runOsLab('disk', { algorithm, sample }).summary[0].value);
  assert.equal(movement('fcfs'), 640);
  assert.equal(movement('sstf'), 236);
  assert.equal(movement('look'), 299);
  assert.equal(movement('scan'), 331);
});

test("Banker's check produces the safe sequence and refuses an unsafe table", () => {
  const sample = 'avail=3,3,2\nP0 alloc=0,1,0 max=7,5,3\nP1 alloc=2,0,0 max=3,2,2\nP2 alloc=3,0,2 max=9,0,2\nP3 alloc=2,1,1 max=2,2,2\nP4 alloc=0,0,2 max=4,3,3';
  const safe = runOsLab('deadlock', { sample });
  assert.equal(safe.summary.find((item) => item.label === 'Safe')?.value, 'yes');
  assert.equal(safe.summary.find((item) => item.label === 'Sequence')?.value, 'P1 → P3 → P4 → P0 → P2');
  const unsafe = runOsLab('deadlock', { sample: 'avail=0,0,0\nP0 alloc=1,0,0 max=2,0,0\nP1 alloc=0,1,0 max=0,2,0' });
  assert.equal(unsafe.summary.find((item) => item.label === 'Safe')?.value, 'no');
});

test('paging translates a logical address through the page table', () => {
  const trace = runOsLab('paging', { sample: 'page=1024\ntable=5,2,7,9\naddr=2500' });
  assert.equal(trace.summary.find((item) => item.label === 'Page')?.value, '2');
  assert.equal(trace.summary.find((item) => item.label === 'Offset')?.value, '452');
  assert.equal(trace.summary.find((item) => item.label === 'Physical')?.value, '7620');
  const fault = runOsLab('paging', { sample: 'page=1024\ntable=5,2\naddr=9000' });
  assert.equal(fault.summary.find((item) => item.label === 'Physical')?.value, 'fault');
});

test('a mutex removes the lost update the racy run shows', () => {
  const racy = runOsLab('threads', { algorithm: 'racy', sample: '2,3' });
  const locked = runOsLab('threads', { algorithm: 'locked', sample: '2,3' });
  assert.ok(Number(racy.summary.find((item) => item.label === 'Lost updates')?.value) > 0);
  assert.equal(locked.summary.find((item) => item.label === 'Lost updates')?.value, '0');
});

test('the virtual shell never runs a host command', () => {
  const trace = runOsLab('linux', { sample: 'pwd\nmkdir lab\ncd lab\ntouch notes.txt\necho hello > notes.txt\ncat notes.txt\nchmod 600 notes.txt\nls -l' });
  assert.equal(trace.summary.at(-1)?.value, 'never used');
  assert.ok(trace.steps.some((step) => step.detail === 'hello'));
  const denied = runOsLab('linux', { sample: 'rm -rf /' });
  assert.equal(denied.steps[0].bad, true);
});

test('producer-consumer never loses or duplicates an item', () => {
  const trace = runOsLab('producer', { sample: '3,8' });
  assert.equal(trace.summary.find((item) => item.label === 'Produced')?.value, '8');
  assert.equal(trace.summary.find((item) => item.label === 'Consumed')?.value, '8');
  assert.equal(trace.summary.find((item) => item.label === 'Lost or duplicated')?.value, '0');
});

test('bad input is rejected instead of drawn', () => {
  assert.throws(() => runOsLab('cpu', { sample: 'A:x:2' }), /row 1|number/);
  assert.throws(() => runOsLab('memory', { sample: 'not,numbers' }));
  assert.throws(() => runOsLab('disk', { sample: '500 | head=53 max=199' }), /0–199/);
});
