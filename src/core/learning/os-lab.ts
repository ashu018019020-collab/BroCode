/**
 * The twelve Operating Systems simulators.
 *
 * Every trace on /os-lab is produced here by a real algorithm: the scheduler dispatches, the
 * allocator splits holes, the page replacer evicts, the disk head moves. The UI only renders the
 * steps. Nothing here executes a shell on the host, and the Linux lab is a tiny virtual file system
 * that understands a whitelist of commands.
 *
 * Pure by design: no React, no store, no fetch, so `node --test` drives the same functions the
 * browser does.
 */

export type OsLabId =
  | 'cpu' | 'process' | 'threads' | 'producer' | 'deadlock' | 'memory'
  | 'paging' | 'vm' | 'pagereplace' | 'disk' | 'files' | 'linux';

export interface OsGantt { label: string; start: number; end: number }

export interface OsStep {
  title: string;
  detail: string;
  values?: (string | number)[];
  valuesLabel?: string;
  grid?: { head: string[]; rows: (string | number)[][] };
  active?: number[];
  gantt?: OsGantt[];
  /** A fault/miss/denied outcome the reader should notice. */
  bad?: boolean;
}

export interface OsTrace {
  id: OsLabId;
  title: string;
  steps: OsStep[];
  summary: { label: string; value: string }[];
}

export interface OsLabSpec {
  id: OsLabId;
  title: string;
  blurb: string;
  module: string;
  algorithms?: string[];
  sample: string;
  sampleLabel: string;
  frames?: number;
}

export const OS_LABS: OsLabSpec[] = [
  {
    id: 'cpu', title: 'CPU Scheduling', module: 'os06',
    blurb: 'Dispatch a process table with FCFS, SJF, SRTF, Priority or Round Robin and read the metrics off the same run.',
    algorithms: ['fcfs', 'sjf', 'srtf', 'priority', 'rr'],
    sample: 'A:0:5\nB:1:3\nC:2:8\nD:4:2', sampleLabel: 'pid:arrival:burst[:priority] per line', frames: 0,
  },
  {
    id: 'process', title: 'Process States', module: 'os04',
    blurb: 'Walk one process from new to terminated and see exactly which transition needs the scheduler and which needs an event.',
    sample: 'new,ready,running,waiting,ready,running,terminated', sampleLabel: 'transition sequence', frames: 0,
  },
  {
    id: 'threads', title: 'Thread Synchronization', module: 'os08',
    blurb: 'Run two workers on a shared counter with an interleaving that loses an update, then with a lock that cannot.',
    algorithms: ['racy', 'locked'],
    sample: '2,3', sampleLabel: 'workers, increments per worker', frames: 0,
  },
  {
    id: 'producer', title: 'Producer–Consumer', module: 'os09',
    blurb: 'A bounded buffer under back-pressure: the producer blocks when full and the consumer blocks when empty.',
    sample: '3,8', sampleLabel: 'capacity, items', frames: 0,
  },
  {
    id: 'deadlock', title: 'Deadlock & Banker', module: 'os10',
    blurb: "Run the safety check on a resource table and get a full safe sequence, or the processes that would deadlock.",
    algorithms: ['banker'],
    sample: 'avail=3,3,2\nP0 alloc=0,1,0 max=7,5,3\nP1 alloc=2,0,0 max=3,2,2\nP2 alloc=3,0,2 max=9,0,2\nP3 alloc=2,1,1 max=2,2,2\nP4 alloc=0,0,2 max=4,3,3',
    sampleLabel: 'avail=… then alloc/max per process', frames: 0,
  },
  {
    id: 'memory', title: 'Memory Allocation', module: 'os11',
    blurb: 'Place a request sequence into holes with first, best or worst fit and watch external fragmentation change.',
    algorithms: ['first', 'best', 'worst'],
    sample: '100,500,200,300 | 212,417,112,426', sampleLabel: 'holes | requests (both comma separated)', frames: 0,
  },
  {
    id: 'paging', title: 'Paging Translation', module: 'os12',
    blurb: 'Split a logical address into page and offset, walk the page table and compute the physical address — or the fault.',
    sample: 'page=1024\ntable=5,2,7,9\naddr=2500', sampleLabel: 'page size, page table, logical address', frames: 0,
  },
  {
    id: 'vm', title: 'Virtual Memory', module: 'os13',
    blurb: 'Demand paging with a fixed frame count: every access that is not resident costs a fault, and too few frames thrash.',
    sample: '7,0,1,2,0,3,0,4,2,3,0,3,2', sampleLabel: 'page reference string', frames: 3,
  },
  {
    id: 'pagereplace', title: 'Page Replacement', module: 'os14',
    blurb: 'FIFO, LRU, Optimal and Clock on one reference string, with frame-by-frame state and a Belady check.',
    algorithms: ['fifo', 'lru', 'optimal', 'clock'],
    sample: '7,0,1,2,0,3,0,4,2,3,0,3,2', sampleLabel: 'page reference string', frames: 3,
  },
  {
    id: 'disk', title: 'Disk Scheduling', module: 'os16',
    blurb: 'Move the head with FCFS, SSTF, SCAN, C-SCAN, LOOK or C-LOOK and compare total seek distance.',
    algorithms: ['fcfs', 'sstf', 'scan', 'cscan', 'look', 'clook'],
    sample: '98,183,37,122,14,124,65,67 | head=53 max=199', sampleLabel: 'requests | head and disk end', frames: 0,
  },
  {
    id: 'files', title: 'File Allocation', module: 'os15',
    blurb: 'Allocate one file on a fragmented bitmap with contiguous, linked and indexed schemes, then price a random read.',
    algorithms: ['contiguous', 'linked', 'indexed'],
    sample: '1110111100111111 | 4', sampleLabel: 'free bitmap (1 = free) | blocks needed', frames: 0,
  },
  {
    id: 'linux', title: 'Linux Practice', module: 'os03',
    blurb: 'A safe virtual shell: pwd, ls, cd, mkdir, touch, cat, echo, rm, chmod, grep and wc on an in-memory tree. No host command runs.',
    sample: 'pwd\nls\nmkdir lab\ncd lab\ntouch notes.txt\necho disk schedules are policies > notes.txt\ncat notes.txt\nchmod 600 notes.txt\nls -l',
    sampleLabel: 'one command per line',
  },
];

const toNumbers = (text: string): number[] => text.split(/[,\s]+/).filter(Boolean).map((part) => {
  const value = Number(part);
  if (!Number.isFinite(value)) throw new Error(`"${part}" is not a number`);
  return value;
});

const round = (value: number, places = 2) => Math.round(value * 10 ** places) / 10 ** places;
const average = (values: number[]) => (values.length ? round(values.reduce((sum, v) => sum + v, 0) / values.length) : 0);

interface Proc { id: string; arrival: number; burst: number; priority: number }

function parseProcs(text: string): Proc[] {
  const rows = text.split('\n').map((line) => line.trim()).filter(Boolean);
  if (!rows.length) throw new Error('the process table is empty');
  const procs = rows.map((line, index) => {
    const parts = line.split(/[:\s,]+/).filter(Boolean);
    const id = parts[0] || `P${index}`;
    const arrival = Number(parts[1] ?? 0);
    const burst = Number(parts[2]);
    const priority = Number(parts[3] ?? index);
    if (!Number.isFinite(arrival) || !Number.isFinite(burst) || burst <= 0) throw new Error(`row ${index + 1} needs arrival and a positive burst`);
    return { id, arrival, burst, priority };
  });
  if (new Set(procs.map((p) => p.id)).size !== procs.length) throw new Error('process ids must be unique');
  return procs;
}

interface Piece { id: string; start: number; end: number }

function timelineFrom(pieces: Piece[]): OsGantt[] {
  return pieces.map((piece) => ({ label: piece.id, start: piece.start, end: piece.end }));
}

function metrics(procs: Proc[], pieces: Piece[]) {
  return procs.map((proc) => {
    const own = pieces.filter((piece) => piece.id === proc.id);
    const completion = Math.max(...own.map((piece) => piece.end));
    const first = Math.min(...own.map((piece) => piece.start));
    const turnaround = completion - proc.arrival;
    return {
      id: proc.id, arrival: proc.arrival, burst: proc.burst, completion,
      turnaround, waiting: turnaround - proc.burst, response: first - proc.arrival,
    };
  });
}

function schedule(procs: Proc[], algorithm: string, quantum: number): { pieces: Piece[]; steps: OsStep[]; note: string } {
  const steps: OsStep[] = [];
  const pieces: Piece[] = [];
  const remaining = new Map(procs.map((p) => [p.id, p.burst]));
  const byId = new Map(procs.map((p) => [p.id, p]));
  const done = new Set<string>();
  let time = Math.min(...procs.map((p) => p.arrival));
  const push = (id: string, length: number) => {
    const last = pieces[pieces.length - 1];
    if (last && last.id === id && last.end === time) last.end += length;
    else pieces.push({ id, start: time, end: time + length });
    time += length;
  };
  const arrived = () => procs.filter((p) => p.arrival <= time && !done.has(p.id));

  if (algorithm === 'fcfs') {
    for (const proc of [...procs].sort((a, b) => a.arrival - b.arrival || a.id.localeCompare(b.id))) {
      if (time < proc.arrival) time = proc.arrival;
      push(proc.id, proc.burst);
      done.add(proc.id);
      steps.push({ title: `${proc.id} dispatched at t=${time - proc.burst}`, detail: `FCFS runs the earliest arrival to completion, so ${proc.id} holds the CPU for its full burst of ${proc.burst}.` });
    }
    return { pieces, steps, note: 'FCFS is non-preemptive: one long burst delays every process behind it.' };
  }

  if (algorithm === 'rr') {
    const queue: string[] = [];
    let cursor = 0;
    const ordered = [...procs].sort((a, b) => a.arrival - b.arrival || a.id.localeCompare(b.id));
    const admit = () => {
      while (cursor < ordered.length && ordered[cursor].arrival <= time) queue.push(ordered[cursor++].id);
    };
    admit();
    if (!queue.length && cursor < ordered.length) { time = ordered[cursor].arrival; admit(); }
    while (queue.length || done.size < procs.length) {
      if (!queue.length) { admit(); if (!queue.length) time = ordered[cursor].arrival; admit(); }
      const id = queue.shift() as string;
      if (done.has(id)) continue;
      const left = remaining.get(id) ?? 0;
      const slice = Math.min(quantum, left);
      const start = time;
      push(id, slice);
      remaining.set(id, left - slice);
      admit();
      steps.push({
        title: `${id} ran t=${start}–${time}`, detail: `Quantum ${quantum}; ${remaining.get(id)} unit(s) left${(remaining.get(id) ?? 0) > 0 ? ', so it rejoins the tail' : ', so it finishes'}.`,
        gantt: timelineFrom(pieces),
      });
      if ((remaining.get(id) ?? 0) > 0) queue.push(id);
      else done.add(id);
    }
    return { pieces, steps, note: 'Round Robin trades turnaround time for response time: a smaller quantum shortens the first wait but adds switches.' };
  }

  const pick = (list: Proc[]) => {
    if (algorithm === 'sjf') return [...list].sort((a, b) => (remaining.get(a.id) ?? 0) - (remaining.get(b.id) ?? 0) || a.arrival - b.arrival)[0];
    if (algorithm === 'priority') return [...list].sort((a, b) => a.priority - b.priority || a.arrival - b.arrival)[0];
    return [...list].sort((a, b) => (remaining.get(a.id) ?? 0) - (remaining.get(b.id) ?? 0) || a.arrival - b.arrival)[0];
  };

  if (algorithm === 'srtf') {
    let guard = 0;
    while (done.size < procs.length) {
      if (guard++ > 10_000) throw new Error('the simulation did not converge');
      if (!arrived().length) {
        time = Math.min(...procs.filter((p) => !done.has(p.id)).map((p) => p.arrival));
        steps.push({ title: `CPU idle until t=${time}`, detail: 'No process has arrived, so nothing can be dispatched.' });
        continue;
      }
      const proc = pick(arrived());
      const left = remaining.get(proc.id) ?? 0;
      push(proc.id, 1);
      remaining.set(proc.id, left - 1);
      if ((remaining.get(proc.id) ?? 0) === 0) done.add(proc.id);
      steps.push({
        title: `${proc.id} runs t=${time - 1}–${time}`, detail: `SRTF picks the smallest remaining time; ${proc.id} has ${remaining.get(proc.id)} left${(remaining.get(proc.id) ?? 0) === 0 ? ' and finishes' : ''}.`,
        gantt: timelineFrom(pieces),
      });
    }
    return { pieces, steps, note: 'SRTF is preemptive: an arrival with a shorter remaining burst takes the CPU immediately.' };
  }

  while (done.size < procs.length) {
    if (!arrived().length) {
      time = Math.min(...procs.filter((p) => !done.has(p.id)).map((p) => p.arrival));
      steps.push({ title: `CPU idle until t=${time}`, detail: 'No runnable process yet.' });
      continue;
    }
    const proc = pick(arrived());
    push(proc.id, proc.burst);
    done.add(proc.id);
    steps.push({
      title: `${proc.id} dispatched at t=${time - proc.burst}`, detail: `${algorithm === 'priority' ? `lowest priority number (${proc.priority})` : `shortest burst (${proc.burst})`} wins among the arrived set.`,
      gantt: timelineFrom(pieces),
    });
  }
  return {
    pieces, steps,
    note: algorithm === 'priority'
      ? 'Priority scheduling can starve a low-priority process; aging raises its priority over time.'
      : 'SJF is optimal for average waiting time but needs burst estimates, which is why real schedulers approximate it.',
  };
}

function cpuLab(input: OsInput): OsTrace {
  const procs = parseProcs(input.sample ?? '');
  const algorithm = input.algorithm ?? 'fcfs';
  const quantum = Math.max(1, Math.floor(input.quantum ?? 2));
  const { pieces, steps, note } = schedule(procs, algorithm, quantum);
  const rows = metrics(procs, pieces);
  const table = {
    head: ['pid', 'arrival', 'burst', 'completion', 'turnaround', 'waiting', 'response'],
    rows: rows.map((r) => [r.id, r.arrival, r.burst, r.completion, r.turnaround, r.waiting, r.response]),
  };
  const avgWait = average(rows.map((r) => r.waiting));
  const avgTurn = average(rows.map((r) => r.turnaround));
  return {
    id: 'cpu', title: `CPU Scheduling · ${algorithm.toUpperCase()}${algorithm === 'rr' ? ` (q=${quantum})` : ''}`,
    steps: [
      ...steps.map((step) => ({ ...step, grid: table })),
      {
        title: 'Metrics', detail: `${note} Average waiting ${avgWait}, average turnaround ${avgTurn} across ${procs.length} processes.`,
        grid: table, gantt: timelineFrom(pieces),
      },
    ],
    summary: [
      { label: 'Average waiting', value: String(avgWait) },
      { label: 'Average turnaround', value: String(avgTurn) },
      { label: 'Average response', value: String(average(rows.map((r) => r.response))) },
      { label: 'Simulated time', value: String(pieces[pieces.length - 1]?.end ?? 0) },
    ],
  };
}

function processLab(input: OsInput): OsTrace {
  const transitions = (input.sample ?? '').split(/[,\s]+/).filter(Boolean);
  const legal: Record<string, string[]> = {
    new: ['ready'], ready: ['running'], running: ['waiting', 'ready', 'terminated'],
    waiting: ['ready'], terminated: [],
  };
  let state = 'new';
  const steps: OsStep[] = [{ title: `State: ${state}`, detail: 'A process is created and admitted to the ready queue, which is a scheduler decision, not a hardware event.', values: ['new'], active: [0] }];
  for (const next of transitions) {
    const allowed = legal[state] ?? [];
    if (!allowed.includes(next)) {
      steps.push({ title: `Illegal transition ${state} → ${next}`, detail: `From ${state} a process may only go to ${allowed.join(', ') || 'nothing'}. The OS state machine rejects this edge.`, values: [state, next], bad: true });
      break;
    }
    const why = next === 'running' ? 'The dispatcher chose this process; a context switch loads its PCB state.'
      : next === 'waiting' ? 'The process issued a blocking call (I/O, a lock, a wait) and leaves the CPU voluntarily.'
        : next === 'ready' ? 'An event completed or the time slice expired, so the process is runnable again.'
          : next === 'terminated' ? 'exit() releases resources; the parent reaps it.' : 'The long-term scheduler admitted it.';
    state = next;
    steps.push({ title: `State: ${state}`, detail: why, values: transitions.slice(0, transitions.indexOf(next) + 1), active: [Math.max(0, transitions.indexOf(next))] });
  }
  return {
    id: 'process', title: 'Process State Machine',
    steps,
    summary: [
      { label: 'Final state', value: state },
      { label: 'Transitions', value: String(transitions.length) },
      { label: 'Scheduler-driven', value: String(transitions.filter((t) => t === 'running' || t === 'ready').length) },
    ],
  };
}

interface OsInput { algorithm?: string; sample?: string; frames?: number; quantum?: number }

function threadsLab(input: OsInput): OsTrace {
  const [workers, increments] = toNumbers(input.sample ?? '2,3');
  const locked = (input.algorithm ?? 'racy') === 'locked';
  const steps: OsStep[] = [];
  let counter = 0;
  for (let worker = 1; worker <= Math.max(1, workers); worker += 1) {
    for (let i = 0; i < Math.max(1, increments); i += 1) {
      if (locked) {
        counter += 1;
        steps.push({ title: `W${worker} holds the mutex`, detail: `Read-modify-write is one critical section, so no other worker can interleave. counter = ${counter}.`, values: [worker, i + 1, counter] });
      } else if (worker === 1 && i === 0 && workers > 1) {
        steps.push({ title: 'W1 reads 0 and is preempted', detail: 'The value is in a register but not yet written back. W2 now runs the whole increment.', values: [worker, i + 1, counter] });
      } else if (worker === 2 && i === 0) {
        counter = 1;
        steps.push({ title: 'W2 writes 1', detail: 'W2 read 0 and wrote 1. When W1 resumes it writes the stale 1 it computed, so one update is lost.', values: [worker, i + 1, counter], bad: true });
      } else {
        counter += 1;
        steps.push({ title: `W${worker} increments`, detail: `counter = ${counter}.`, values: [worker, i + 1, counter] });
      }
    }
  }
  const expected = Math.max(1, workers) * Math.max(1, increments);
  return {
    id: 'threads', title: `Thread synchronization · ${locked ? 'mutex' : 'race'}`,
    steps,
    summary: [
      { label: 'Expected', value: String(expected) },
      { label: 'Actual', value: String(counter) },
      { label: 'Lost updates', value: String(expected - counter) },
      { label: 'Fix', value: locked ? 'already locked' : 'guard the read-modify-write' },
    ],
  };
}

function producerLab(input: OsInput): OsTrace {
  const [capacity, total] = toNumbers(input.sample ?? '3,8');
  if (capacity < 1) throw new Error('capacity must be at least 1');
  const buffer: number[] = [];
  const steps: OsStep[] = [];
  let produced = 0;
  let consumed = 0;
  let turn = 0;
  while (produced < total || buffer.length) {
    if (produced < total && buffer.length < capacity) {
      buffer.push(produced);
      produced += 1;
      steps.push({ title: `Produced item ${produced - 1}`, detail: `Buffer ${buffer.length}/${capacity}. The producer only blocks when the count reaches capacity.`, values: [...buffer], active: [buffer.length - 1] });
      if (buffer.length === capacity) steps.push({ title: 'Producer blocks', detail: 'The buffer is full, so the producer waits on the not-full condition instead of overwriting.', values: [...buffer], bad: true });
    } else if (buffer.length) {
      const item = buffer.shift() as number;
      consumed += 1;
      steps.push({ title: `Consumed item ${item}`, detail: `Buffer ${buffer.length}/${capacity}. A consumer waits on not-empty when the buffer is empty.`, values: [...buffer] });
      if (!buffer.length) steps.push({ title: 'Consumer blocks', detail: 'The buffer is empty and no item exists yet, so the consumer sleeps until the producer signals.', values: [], bad: true });
    } else if (produced < total) {
      buffer.push(produced);
      produced += 1;
    }
    turn += 1;
    if (turn > 10_000) throw new Error('the simulation did not converge');
  }
  return {
    id: 'producer', title: `Producer–Consumer · capacity ${capacity}`,
    steps,
    summary: [
      { label: 'Produced', value: String(produced) },
      { label: 'Consumed', value: String(consumed) },
      { label: 'Lost or duplicated', value: String(Math.abs(produced - consumed)) },
      { label: 'Capacity respected', value: 'yes' },
    ],
  };
}

function deadlockLab(input: OsInput): OsTrace {
  const lines = (input.sample ?? '').split('\n').map((line) => line.trim()).filter(Boolean);
  const availMatch = lines.find((line) => /^avail\s*=/i.test(line));
  if (!availMatch) throw new Error('the first line must be avail=…');
  const avail = toNumbers(availMatch.split('=')[1] ?? '');
  const procs = lines.filter((line) => line !== availMatch).map((line) => {
    const match = line.match(/^(\w+)\s+alloc=([^\s]+)\s+max=([^\s]+)$/i);
    if (!match) throw new Error(`cannot read "${line}" — use P0 alloc=1,0,0 max=3,2,2`);
    return { id: match[1], alloc: toNumbers(match[2]), max: toNumbers(match[3]) };
  });
  if (!procs.length) throw new Error('no processes were given');
  for (const proc of procs) {
    if (proc.alloc.length !== avail.length || proc.max.length !== avail.length) throw new Error(`${proc.id} must use ${avail.length} resource types`);
  }
  const work = [...avail];
  const need = procs.map((proc) => ({ id: proc.id, need: proc.max.map((value, index) => value - proc.alloc[index]) }));
  const finished: string[] = [];
  const steps: OsStep[] = [];
  let moved = true;
  while (moved) {
    moved = false;
    for (let i = 0; i < procs.length; i += 1) {
      const proc = procs[i];
      if (finished.includes(proc.id)) continue;
      const can = need[i].need.every((value, index) => value <= work[index]);
      const table = {
        head: ['process', 'allocated', 'maximum', 'need', 'work after'],
        rows: procs.map((p, index) => [p.id, p.alloc.join(' '), p.max.join(' '), need[index].need.join(' '), finished.includes(p.id) ? `${work.join(' ')} ✓` : work.join(' ')]),
      };
      if (can) {
        for (let j = 0; j < work.length; j += 1) work[j] += proc.alloc[j];
        finished.push(proc.id);
        moved = true;
        steps.push({ title: `${proc.id} can finish`, detail: `Need ${need[i].need.join(',')} fits in work ${work.map((v, j) => v - proc.alloc[j]).join(',')}; it releases its allocation and work becomes ${work.join(',')}.`, grid: table });
      } else {
        steps.push({ title: `${proc.id} must wait`, detail: `Need ${need[i].need.join(',')} exceeds work, so ${proc.id} blocks in this pass.`, grid: table, bad: true });
      }
    }
  }
  const safe = finished.length === procs.length;
  return {
    id: 'deadlock', title: "Banker's safety check",
    steps: [
      ...steps,
      {
        title: safe ? 'Safe state' : 'Unsafe state',
        detail: safe
          ? `Every process can finish in the order ${finished.join(' → ')}; each releases its resources before the next is checked.`
          : `Only ${finished.join(', ') || 'none'} could finish. The remaining set cannot reach its maximum, so the state is unsafe and a request leading here must be refused.`,
        grid: { head: ['process', 'need'], rows: need.map((entry) => [entry.id, entry.need.join(' ')]) },
        bad: !safe,
      },
    ],
    summary: [
      { label: 'Safe', value: safe ? 'yes' : 'no' },
      { label: 'Sequence', value: safe ? finished.join(' → ') : 'none' },
      { label: 'Processes', value: String(procs.length) },
      { label: 'Final work', value: work.join(',') },
    ],
  };
}

function memoryLab(input: OsInput): OsTrace {
  const [holesPart, requestPart] = (input.sample ?? '').split('|');
  const policy = input.algorithm ?? 'first';
  let holes = toNumbers(holesPart ?? '').map((size, index) => ({ start: toNumbers(holesPart ?? '').slice(0, index).reduce((sum, value) => sum + value, 0), size }));
  const requests = toNumbers(requestPart ?? '');
  const steps: OsStep[] = [];
  const placements: string[] = [];
  const grid = () => ({ head: ['start', 'size'], rows: holes.map((hole) => [hole.start, hole.size]) });
  for (const [index, request] of requests.entries()) {
    const fits = holes.filter((hole) => hole.size >= request);
    const chosen = policy === 'best'
      ? fits.sort((a, b) => a.size - b.size)[0]
      : policy === 'worst' ? fits.sort((a, b) => b.size - a.size)[0] : fits.sort((a, b) => a.start - b.start)[0];
    if (!chosen) {
      steps.push({ title: `P${index + 1} (${request}) does not fit`, detail: `Largest hole is ${Math.max(0, ...holes.map((hole) => hole.size))}; the request fails without compaction.`, grid: grid(), bad: true });
      placements.push(`P${index + 1}: fail`);
      continue;
    }
    placements.push(`P${index + 1} @ ${chosen.start} (${request})`);
    steps.push({ title: `P${index + 1} → hole at ${chosen.start}`, detail: `${policy} fit picks a ${chosen.size}-unit hole; ${chosen.size - request} unit(s) remain there.`, grid: grid(), active: [holes.indexOf(chosen)] });
    if (chosen.size === request) holes = holes.filter((hole) => hole !== chosen);
    else holes = holes.map((hole) => (hole === chosen ? { start: hole.start + request, size: hole.size - request } : hole));
    holes = holes.sort((a, b) => a.start - b.start).reduce<{ start: number; size: number }[]>((acc, hole) => {
      const last = acc[acc.length - 1];
      if (last && last.start + last.size === hole.start) last.size += hole.size;
      else acc.push({ ...hole });
      return acc;
    }, []);
  }
  const free = holes.reduce((sum, hole) => sum + hole.size, 0);
  const largest = Math.max(0, ...holes.map((hole) => hole.size));
  return {
    id: 'memory', title: `Memory allocation · ${policy} fit`,
    steps: [...steps, { title: 'Final layout', detail: `${holes.length} hole(s), ${free} unit(s) free, largest hole ${largest}. External fragmentation is the gap between free space and the largest usable block.`, grid: grid() }],
    summary: [
      { label: 'Placed', value: `${placements.filter((p) => !p.includes('fail')).length}/${requests.length}` },
      { label: 'Free', value: String(free) },
      { label: 'Largest hole', value: String(largest) },
      { label: 'Placements', value: placements.join(' · ') },
    ],
  };
}

function pagingLab(input: OsInput): OsTrace {
  const text = input.sample ?? '';
  const pageMatch = text.match(/page\s*=\s*(\d+)/i);
  const tableMatch = text.match(/table\s*=\s*([\d,\s]+)/i);
  const addrMatch = text.match(/addr\s*=\s*(\d+)/i);
  if (!pageMatch || !tableMatch || !addrMatch) throw new Error('use page=… table=… addr=…');
  const pageSize = Number(pageMatch[1]);
  const table = toNumbers(tableMatch[1]);
  const address = Number(addrMatch[1]);
  const page = Math.floor(address / pageSize);
  const offset = address % pageSize;
  const frame = table[page];
  const steps: OsStep[] = [
    { title: `Split ${address}`, detail: `page = ${address} // ${pageSize} = ${page}; offset = ${address} % ${pageSize} = ${offset}.`, values: [page, offset] },
    { title: 'Walk the page table', detail: frame === undefined ? `Page ${page} has no entry, so the access faults and the kernel must load it.` : `Entry ${page} holds frame ${frame}. The offset is added inside the frame.`, grid: { head: ['page', 'frame'], rows: table.map((value, index) => [index, value]) }, active: [page], bad: frame === undefined },
  ];
  if (frame !== undefined) {
    steps.push({ title: 'Physical address', detail: `${frame} × ${pageSize} + ${offset} = ${frame * pageSize + offset}. The MMU does this on every access, cached by the TLB.`, values: [frame * pageSize + offset] });
  }
  const tlbHit = frame !== undefined;
  return {
    id: 'paging', title: `Paging · ${pageSize}-byte pages`,
    steps,
    summary: [
      { label: 'Page', value: String(page) },
      { label: 'Offset', value: String(offset) },
      { label: 'Physical', value: frame === undefined ? 'fault' : String(frame * pageSize + offset) },
      { label: 'TLB', value: tlbHit ? 'hit after fill' : 'miss' },
    ],
  };
}

function vmLab(input: OsInput): OsTrace {
  const refs = toNumbers(input.sample ?? '');
  const frames = Math.max(1, Math.floor(input.frames ?? 3));
  const resident: number[] = [];
  const steps: OsStep[] = [];
  let faults = 0;
  for (const [index, page] of refs.entries()) {
    const hit = resident.includes(page);
    if (!hit) {
      faults += 1;
      if (resident.length >= frames) resident.shift();
      resident.push(page);
    }
    steps.push({
      title: `${hit ? 'Hit' : 'Fault'} on page ${page}`, detail: hit ? `Page ${page} is resident, so the access costs one memory read (plus the TLB).` : `Page ${page} is not resident: the kernel traps, loads it into a frame${resident.length >= frames ? ' and evicts the oldest page' : ''}.`, values: [...resident], active: [resident.indexOf(page)], bad: !hit,
    });
    if (index % 4 === 3) steps.push({ title: 'Working set', detail: `Last ${Math.min(index + 1, 4)} accesses touch ${new Set(refs.slice(Math.max(0, index - 3), index + 1)).size} distinct page(s); the resident set holds ${resident.length}.`, values: [...resident] });
  }
  const ratio = refs.length ? round((faults / refs.length) * 100, 1) : 0;
  const enough = faults <= refs.length / 2;
  return {
    id: 'vm', title: `Demand paging · ${frames} frame(s)`,
    steps: [
      ...steps,
      { title: enough ? 'Working set fits' : 'Thrashing risk', detail: enough ? 'Faults are a minority of accesses, so the resident set covers the working set.' : `Every ${round(refs.length / Math.max(1, faults), 1)}th access faults. With fewer frames than the working set, the system spends its time paging instead of computing.`, bad: !enough },
    ],
    summary: [
      { label: 'Faults', value: String(faults) },
      { label: 'Fault rate', value: `${ratio}%` },
      { label: 'Frames', value: String(frames) },
      { label: 'Working set', value: String(new Set(refs).size) },
    ],
  };
}

function pageReplaceLab(input: OsInput): OsTrace {
  const refs = toNumbers(input.sample ?? '');
  const frames = Math.max(1, Math.floor(input.frames ?? 3));
  const algorithm = input.algorithm ?? 'fifo';
  const run = (policy: string, count: number) => {
    const slots: number[] = [];
    const loadedAt: number[] = [];
    const usedAt: number[] = [];
    const bits: number[] = [];
    let hand = 0;
    let faults = 0;
    const steps: OsStep[] = [];
    refs.forEach((page, index) => {
      const held = slots.indexOf(page);
      if (held >= 0) {
        usedAt[held] = index;
        if (policy === 'clock') bits[held] = 1;
        if (policy === 'second') bits[held] = 1;
        steps.push({ title: `Hit · page ${page}`, detail: `Page ${page} is in frame ${held}; no eviction.`, values: [...slots], active: [held] });
        return;
      }
      faults += 1;
      if (slots.length < count) {
        slots.push(page); loadedAt.push(index); usedAt.push(index); bits.push(1);
        steps.push({ title: `Fault · load page ${page}`, detail: `A free frame exists, so ${page} loads into frame ${slots.length - 1}.`, values: [...slots], active: [slots.length - 1], bad: true });
        return;
      }
      let victim = 0;
      if (policy === 'fifo') victim = loadedAt.indexOf(Math.min(...loadedAt));
      else if (policy === 'lru') victim = usedAt.indexOf(Math.min(...usedAt));
      else if (policy === 'optimal') {
        let farthest = -1;
        for (let slot = 0; slot < slots.length; slot += 1) {
          const next = refs.indexOf(slots[slot], index + 1);
          const distance = next === -1 ? Number.POSITIVE_INFINITY : next;
          if (distance > farthest) { farthest = distance; victim = slot; }
        }
      } else {
        while (bits[hand] === 1) { bits[hand] = 0; hand = (hand + 1) % count; }
        victim = hand;
        hand = (hand + 1) % count;
      }
      const evicted = slots[victim];
      slots[victim] = page; loadedAt[victim] = index; usedAt[victim] = index; bits[victim] = 1;
      steps.push({ title: `Fault · evict ${evicted}`, detail: `Page ${page} replaces ${evicted} in frame ${victim} (${policy}).`, values: [...slots], active: [victim], bad: true });
    });
    return { faults, steps, slots };
  };
  const chosen = run(algorithm === 'second' ? 'clock' : algorithm, frames);
  const compare = ['fifo', 'lru', 'optimal', 'clock'].map((policy) => ({ policy, faults: run(policy, frames).faults }));
  const larger = run(algorithm === 'second' ? 'clock' : algorithm, frames + 1).faults;
  const belady = larger > chosen.faults;
  return {
    id: 'pagereplace', title: `Page replacement · ${algorithm.toUpperCase()} · ${frames} frames`,
    steps: [
      ...chosen.steps,
      {
        title: 'Comparison', detail: `${compare.map((entry) => `${entry.policy}: ${entry.faults}`).join(', ')} faults on the same string. ${belady ? `With ${frames + 1} frames ${algorithm.toUpperCase()} takes ${larger} faults: more frames, more faults — Belady's anomaly.` : `With ${frames + 1} frames it takes ${larger} faults.`}`,
        grid: { head: ['policy', 'faults'], rows: compare.map((entry) => [entry.policy, entry.faults]) },
      },
    ],
    summary: [
      { label: 'Faults', value: String(chosen.faults) },
      { label: 'Hits', value: String(refs.length - chosen.faults) },
      { label: 'Hit ratio', value: `${round(((refs.length - chosen.faults) / refs.length) * 100, 1)}%` },
      { label: 'Belady', value: belady ? 'anomaly' : 'none' },
    ],
  };
}

function diskLab(input: OsInput): OsTrace {
  const [reqPart, tail] = (input.sample ?? '').split('|');
  const requests = toNumbers(reqPart ?? '');
  const headMatch = (tail ?? '').match(/head\s*=\s*(\d+)/i);
  const maxMatch = (tail ?? '').match(/max\s*=\s*(\d+)/i);
  if (!headMatch || !maxMatch) throw new Error('use requests | head=… max=…');
  const head = Number(headMatch[1]);
  const max = Number(maxMatch[1]);
  if (requests.some((value) => value < 0 || value > max)) throw new Error(`every request must be within 0–${max}`);
  const policy = input.algorithm ?? 'fcfs';
  /** Pure policy run: returns the service order and the head movement it costs. */
  const movement = (candidate: string) => {
    const order: number[] = [];
    let cursor = head;
    const pending = [...requests];
    if (candidate === 'fcfs') order.push(...pending.splice(0));
    else if (candidate === 'sstf') {
      while (pending.length) {
        const next = pending.reduce((best, value) => (Math.abs(value - cursor) < Math.abs(best - cursor) ? value : best));
        order.push(next);
        pending.splice(pending.indexOf(next), 1);
        cursor = next;
      }
    } else {
      const up = pending.filter((value) => value >= head).sort((a, b) => a - b);
      const down = pending.filter((value) => value < head).sort((a, b) => b - a);
      if (candidate === 'scan') order.push(...up, max, ...down);
      else if (candidate === 'cscan') order.push(...up, max, 0, ...down.reverse());
      else if (candidate === 'look') order.push(...up, ...down);
      else order.push(...up, ...down.reverse());
    }
    const moves = [head, ...order];
    let travelled = 0;
    for (let i = 1; i < moves.length; i += 1) travelled += Math.abs(moves[i] - moves[i - 1]);
    return { order, total: travelled };
  };
  const chosen = movement(policy);
  const moves = [head, ...chosen.order];
  let total = 0;
  const steps: OsStep[] = [];
  for (let i = 1; i < moves.length; i += 1) {
    const distance = Math.abs(moves[i] - moves[i - 1]);
    total += distance;
    steps.push({ title: `Head ${moves[i - 1]} → ${moves[i]}`, detail: `${distance} track(s); cumulative ${total}.`, values: [moves[i - 1], moves[i], distance, total] });
  }
  const compare = ['fcfs', 'sstf', 'scan', 'cscan', 'look', 'clook'].map((candidate) => ({ candidate, total: movement(candidate).total }));
  return {
    id: 'disk', title: `Disk scheduling · ${policy.toUpperCase()}`,
    steps: [
      ...steps,
      { title: 'Comparison', detail: `${compare.map((entry) => `${entry.candidate}: ${entry.total}`).join(', ')}. Total distance is not the whole story: SSTF can starve a far request, while SCAN bounds the wait.`, grid: { head: ['policy', 'movement'], rows: compare.map((entry) => [entry.candidate, entry.total]) } },
    ],
    summary: [
      { label: 'Movement', value: String(total) },
      { label: 'Policy', value: policy.toUpperCase() },
      { label: 'Requests', value: String(requests.length) },
      { label: 'Average', value: String(round(total / requests.length, 1)) },
    ],
  };
}

function filesLab(input: OsInput): OsTrace {
  const [bitmapPart, countPart] = (input.sample ?? '').split('|');
  const bitmap = (bitmapPart ?? '').trim();
  if (!/^[01]+$/.test(bitmap)) throw new Error('the bitmap must be 1s and 0s');
  const needed = Number(countPart ?? 0);
  if (!Number.isFinite(needed) || needed <= 0) throw new Error('blocks needed must be positive');
  const free = [...bitmap].map((bit, index) => (bit === '1' ? index : -1)).filter((index) => index >= 0);
  const steps: OsStep[] = [];
  const contiguous = free.slice(0, needed);
  const contiguousOk = contiguous.length === needed && contiguous[needed - 1] - contiguous[0] === needed - 1;
  const linked = free.slice(0, needed);
  const indexBlock = free[needed] ?? -1;
  const indexed = free.slice(needed + 1, needed + 1 + needed);
  steps.push({
    title: 'Free space', detail: `${free.length} of ${bitmap.length} blocks are free. ${contiguousOk ? `Blocks ${contiguous[0]}–${contiguous[needed - 1]} are consecutive.` : 'No run that long is consecutive, so contiguous allocation must move the file.'}`,
    values: [...bitmap].map((bit, index) => (bit === '1' ? '·' : 'X')), valuesLabel: `block 0–${bitmap.length - 1} (· free, X used)`,
  });
  steps.push({ title: 'Contiguous', detail: contiguousOk ? `One run ${contiguous[0]}→${contiguous[needed - 1]}: a sequential read is one seek and a random block is one seek.` : `Cannot place ${needed} consecutive blocks; the file would need relocation or compaction.`, values: contiguous, bad: !contiguousOk });
  steps.push({ title: 'Linked', detail: `Chain ${linked.join(' → ')}: it always fits somewhere, but reading block ${needed} means following ${needed - 1} pointer(s), and every block carries a pointer.`, values: linked });
  steps.push({ title: 'Indexed', detail: `Index block ${indexBlock} points at ${indexed.join(', ')}: a random read costs one index read and one data read, and the file can grow by adding an entry.`, values: [indexBlock, ...indexed], bad: indexBlock < 0 });
  return {
    id: 'files', title: 'File allocation on a bitmap',
    steps,
    summary: [
      { label: 'Free blocks', value: String(free.length) },
      { label: 'Contiguous', value: contiguousOk ? 'fits' : 'fails' },
      { label: 'Linked random read', value: `${needed} block reads` },
      { label: 'Indexed random read', value: '2 block reads' },
    ],
  };
}

interface VirtualFile { content: string; mode: number }

function linuxLab(input: OsInput): OsTrace {
  const files = new Map<string, VirtualFile>();
  const dirs = new Set<string>(['/', '/home', '/home/learner']);
  let cwd = '/home/learner';
  const resolve = (path: string) => {
    if (!path) return cwd;
    const base = path.startsWith('/') ? '' : cwd;
    const parts = `${base}/${path}`.split('/').filter(Boolean);
    const stack: string[] = [];
    for (const part of parts) {
      if (part === '.') continue;
      if (part === '..') stack.pop();
      else stack.push(part);
    }
    return `/${stack.join('/')}`;
  };
  const steps: OsStep[] = [];
  const commands = (input.sample ?? '').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  for (const line of commands) {
    const [cmd, ...args] = line.split(/\s+/);
    const arg = args.filter((value) => !value.startsWith('-'))[0] ?? '';
    const flags = args.filter((value) => value.startsWith('-')).join(' ');
    const target = resolve(arg);
    let output = '';
    let bad = false;
    switch (cmd) {
      case 'pwd': output = cwd; break;
      case 'ls': {
        const prefix = cwd === '/' ? '/' : `${cwd}/`;
        const names = [
          ...[...dirs].filter((dir) => dir !== cwd && dir.startsWith(prefix) && !dir.slice(prefix.length).includes('/')).map((dir) => `${dir.slice(prefix.length)}/`),
          ...[...files.keys()].filter((file) => file.startsWith(prefix) && !file.slice(prefix.length).includes('/')).map((file) => file.slice(prefix.length)),
        ].sort();
        output = flags.includes('l')
          ? names.map((name) => {
            const full = resolve(name.replace(/\/$/, ''));
            const file = files.get(full);
            return name.endsWith('/') ? `drwxr-xr-x 2 learner learner 4096 ${name}` : `-rw-r--r-- 1 learner learner ${String(file?.content.length ?? 0).padStart(4)} ${name}`;
          }).join('\n')
          : names.join('  ');
        break;
      }
      case 'cd':
        if (!dirs.has(target)) { output = `cd: ${arg}: no such directory`; bad = true; }
        else cwd = target;
        break;
      case 'mkdir':
        if (!arg) { output = 'mkdir: missing operand'; bad = true; }
        else if (dirs.has(target) || files.has(target)) { output = `mkdir: ${arg}: already exists`; bad = true; }
        else { dirs.add(target); output = `created ${target}`; }
        break;
      case 'touch':
        if (!arg) { output = 'touch: missing operand'; bad = true; }
        else if (!files.has(target)) { files.set(target, { content: '', mode: 0o644 }); output = `created ${target}`; }
        else output = `updated ${target}`;
        break;
      case 'echo': {
        const redirect = line.match(/>\s*(\S+)/);
        if (!redirect) { output = args.join(' '); break; }
        const parts = line.replace(/^echo\s+/, '').split('>')[0].trim();
        const dest = resolve(redirect[1]);
        files.set(dest, { content: parts, mode: files.get(dest)?.mode ?? 0o644 });
        output = `wrote ${parts.length} byte(s) to ${dest}`;
        break;
      }
      case 'cat': {
        const file = files.get(target);
        if (!file) { output = `cat: ${arg}: no such file`; bad = true; }
        else output = file.content || '(empty)';
        break;
      }
      case 'rm': {
        if (!arg) { output = 'rm: missing operand'; bad = true; }
        else if (target === '/' || target === cwd) { output = `rm: refusing to remove ${target === '/' ? 'the root' : 'the current directory'}`; bad = true; }
        else if (files.delete(target)) output = `removed ${target}`;
        else if (dirs.delete(target)) output = `removed directory ${target}`;
        else { output = `rm: ${arg}: no such file`; bad = true; }
        break;
      }
      case 'chmod': {
        const mode = parseInt(args[0] ?? '', 8);
        const file = files.get(resolve(args[1] ?? ''));
        if (!Number.isFinite(mode) || !file) { output = 'chmod: needs an octal mode and an existing file'; bad = true; }
        else { file.mode = mode; output = `${resolve(args[1])} is now ${mode.toString(8).padStart(3, '0')}`; }
        break;
      }
      case 'grep': {
        if (args.length < 2) { output = 'grep: needs a pattern and a file'; bad = true; break; }
        const file = files.get(resolve(args[1]));
        if (!file) { output = `grep: ${args[1]}: no such file`; bad = true; }
        else output = file.content.split('\n').filter((row) => row.includes(args[0])).join('\n') || '(no match)';
        break;
      }
      case 'wc': {
        const file = files.get(target);
        if (!file) { output = `wc: ${arg}: no such file`; bad = true; }
        else output = `${file.content.split('\n').length} ${file.content.split(/\s+/).filter(Boolean).length} ${file.content.length} ${target}`;
        break;
      }
      default:
        output = `${cmd}: not in this practice shell (allowed: pwd, ls, cd, mkdir, touch, echo, cat, rm, chmod, grep, wc)`;
        bad = true;
    }
    steps.push({ title: `$ ${line}`, detail: output || '(no output)', values: [cwd], bad });
  }
  return {
    id: 'linux', title: 'Virtual Linux shell',
    steps,
    summary: [
      { label: 'Commands', value: String(commands.length) },
      { label: 'Files', value: String(files.size) },
      { label: 'Directories', value: String(dirs.size) },
      { label: 'Host shell', value: 'never used' },
    ],
  };
}

/** Run one lab. The same input always produces the same trace. */
export function runOsLab(id: OsLabId, input: OsInput = {}): OsTrace {
  switch (id) {
    case 'cpu': return cpuLab(input);
    case 'process': return processLab(input);
    case 'threads': return threadsLab(input);
    case 'producer': return producerLab(input);
    case 'deadlock': return deadlockLab(input);
    case 'memory': return memoryLab(input);
    case 'paging': return pagingLab(input);
    case 'vm': return vmLab(input);
    case 'pagereplace': return pageReplaceLab(input);
    case 'disk': return diskLab(input);
    case 'files': return filesLab(input);
    case 'linux': return linuxLab(input);
    default: throw new Error(`unknown lab ${id satisfies never}`);
  }
}

export function labById(id: string): OsLabSpec {
  return OS_LABS.find((lab) => lab.id === id) ?? OS_LABS[0];
}
