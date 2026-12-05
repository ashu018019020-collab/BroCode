/**
 * Eight real DSA traces for `/dsa-lab`.
 *
 * Each builder runs the algorithm itself and records the state it actually reached. The page only
 * renders these steps; no animation invents a comparison or a visit that the algorithm did not make.
 * Pure: no React, no DOM, no randomness, no timers.
 */

export type LabId = 'reverse' | 'binary' | 'bubble' | 'bfs' | 'dfs' | 'stack' | 'list' | 'lcs';

export interface LabPointer {
  label: string;
  index: number;
}

export interface LabStep {
  note: string;
  values: (string | number)[];
  active: number[];
  done: number[];
  pointers?: LabPointer[];
  secondary?: string[];
  grid?: (string | number)[][];
  gridActive?: [number, number][];
  stats?: Record<string, string | number>;
}

export interface LabTrace {
  id: LabId;
  title: string;
  blurb: string;
  complexity: string;
  code: string;
  steps: LabStep[];
}

const step = (
  note: string,
  values: (string | number)[],
  active: number[] = [],
  done: number[] = [],
  extra: Partial<LabStep> = {},
): LabStep => ({ note, values: [...values], active, done, ...extra });

function reverseTrace(): LabTrace {
  const values = [5, 2, 9, 1, 6];
  const a = [...values];
  const steps: LabStep[] = [step('Start with one pointer at each end.', a, [0, a.length - 1], [])];
  let left = 0;
  let right = a.length - 1;
  const done: number[] = [];
  while (left < right) {
    steps.push(step(`Swap ${a[left]} and ${a[right]}.`, a, [left, right], [...done]));
    [a[left], a[right]] = [a[right], a[left]];
    done.push(left, right);
    steps.push(step(`After the swap, the ends are fixed.`, a, [left, right], [...done]));
    left += 1;
    right -= 1;
  }
  steps.push(step('Pointers meet; the array is reversed in place.', a, [], [...done]));
  return {
    id: 'reverse',
    title: 'Reverse in place',
    blurb: 'Two pointers swap symmetric values without a second array.',
    complexity: 'O(n) time · O(1) space',
    code: 'left, right = 0, len(a) - 1\nwhile left < right:\n    a[left], a[right] = a[right], a[left]\n    left += 1\n    right -= 1',
    steps,
  };
}

function binaryTrace(): LabTrace {
  const values = [1, 3, 5, 7, 9, 11];
  const target = 7;
  let lo = 0;
  let hi = values.length - 1;
  const steps: LabStep[] = [step(`Search for ${target} in the sorted array.`, values, [], [])];
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const state = step(`mid = ${mid}, value = ${values[mid]}.`, values, [mid], [], { stats: { lo, hi, mid } });
    steps.push(state);
    if (values[mid] === target) {
      steps.push(step(`Found ${target} at index ${mid}.`, values, [mid], [mid], { stats: { lo, hi, mid } }));
      break;
    }
    if (values[mid] < target) {
      lo = mid + 1;
      steps.push(step(`Too small: move lo to ${lo}.`, values, [], [], { stats: { lo, hi, mid } }));
    } else {
      hi = mid - 1;
      steps.push(step(`Too large: move hi to ${hi}.`, values, [], [], { stats: { lo, hi, mid } }));
    }
  }
  return {
    id: 'binary',
    title: 'Binary search',
    blurb: 'Each comparison halves the closed interval of possible answers.',
    complexity: 'O(log n) time · O(1) space',
    code: 'lo, hi = 0, len(a) - 1\nwhile lo <= hi:\n    mid = (lo + hi) // 2\n    if a[mid] == target: break\n    if a[mid] < target: lo = mid + 1\n    else: hi = mid - 1',
    steps,
  };
}

function bubbleTrace(): LabTrace {
  const a = [5, 1, 4, 2, 8];
  const steps: LabStep[] = [step('Start at the left; compare each adjacent pair.', a, [], [])];
  const sorted: number[] = [];
  for (let end = a.length - 1; end > 0; end -= 1) {
    for (let j = 0; j < end; j += 1) {
      steps.push(step(`Compare ${a[j]} and ${a[j + 1]}.`, a, [j, j + 1], [...sorted]));
      if (a[j] > a[j + 1]) {
        [a[j], a[j + 1]] = [a[j + 1], a[j]];
        steps.push(step('Out of order: swap the pair.', a, [j, j + 1], [...sorted]));
      }
    }
    sorted.push(end);
    steps.push(step(`The largest remaining value is fixed at index ${end}.`, a, [], [...sorted]));
  }
  steps.push(step('The array is sorted.', a, [], a.map((_, i) => i)));
  return {
    id: 'bubble',
    title: 'Bubble sort',
    blurb: 'Each pass bubbles the largest remaining value to the right.',
    complexity: 'O(n²) time · O(1) space',
    code: 'for end in range(len(a) - 1, 0, -1):\n    for j in range(end):\n        if a[j] > a[j + 1]:\n            a[j], a[j + 1] = a[j + 1], a[j]',
    steps,
  };
}

const GRAPH: Record<string, string[]> = { 1: ['2', '3'], 2: ['4'], 3: ['4'], 4: ['5'], 5: [] };

function bfsTrace(): LabTrace {
  const seen = new Set(['1']);
  const queue = ['1'];
  const visited: string[] = [];
  const steps: LabStep[] = [step('Start from vertex 1 with a queue.', visited, [], [], { secondary: [...queue] })];
  while (queue.length) {
    const node = queue.shift() as string;
    visited.push(node);
    steps.push(step(`Dequeue ${node} and visit it.`, visited, [visited.length - 1], visited.slice(0, -1).map((_, i) => i), { secondary: [...queue] }));
    for (const next of GRAPH[node]) {
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
        steps.push(step(`Discover ${next}; mark it and enqueue it.`, visited, [visited.length - 1], visited.slice(0, -1).map((_, i) => i), { secondary: [...queue] }));
      }
    }
  }
  steps.push(step('The queue is empty; BFS has visited every reachable vertex.', visited, [], visited.map((_, i) => i)));
  return {
    id: 'bfs',
    title: 'Breadth-first search',
    blurb: 'A queue expands the graph level by level, so the first visit is a shortest path.',
    complexity: 'O(V + E) time · O(V) space',
    code: 'q = deque([start])\nseen = {start}\nwhile q:\n    node = q.popleft()\n    for nxt in graph[node]:\n        if nxt not in seen:\n            seen.add(nxt)\n            q.append(nxt)',
    steps,
  };
}

function dfsTrace(): LabTrace {
  const seen = new Set<string>();
  const visited: string[] = [];
  const stack: string[] = ['1'];
  const steps: LabStep[] = [step('Start from vertex 1 with a stack.', visited, [], [], { secondary: [...stack] })];
  while (stack.length) {
    const node = stack.pop() as string;
    if (seen.has(node)) {
      steps.push(step(`Skip ${node}; it was already visited.`, visited, [], visited.map((_, i) => i), { secondary: [...stack] }));
      continue;
    }
    seen.add(node);
    visited.push(node);
    steps.push(step(`Pop and visit ${node}.`, visited, [visited.length - 1], visited.slice(0, -1).map((_, i) => i), { secondary: [...stack] }));
    for (const next of [...GRAPH[node]].reverse()) {
      if (!seen.has(next)) stack.push(next);
    }
    if (stack.length) {
      steps.push(step('Push unvisited neighbours for later.', visited, [visited.length - 1], visited.slice(0, -1).map((_, i) => i), { secondary: [...stack] }));
    }
  }
  return {
    id: 'dfs',
    title: 'Depth-first search',
    blurb: 'A stack follows one branch to the end before backtracking.',
    complexity: 'O(V + E) time · O(V) space',
    code: 'stack = [start]\nwhile stack:\n    node = stack.pop()\n    if node in seen: continue\n    seen.add(node)\n    stack.extend(reversed(graph[node]))',
    steps,
  };
}

function stackTrace(): LabTrace {
  const text = '{[()]}';
  const values = text.split('');
  const stack: string[] = [];
  const steps: LabStep[] = [step('Read the bracket string from left to right.', values, [], [])];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  for (let i = 0; i < values.length; i += 1) {
    const ch = values[i];
    if (ch in pairs) {
      if (stack[stack.length - 1] !== pairs[ch]) {
        steps.push(step(`Closing ${ch} does not match the top; stop.`, values, [i], values.map((_, j) => j).slice(0, i), { secondary: [...stack] }));
        break;
      }
      stack.pop();
      steps.push(step(`Closing ${ch} matches the top; pop it.`, values, [i], values.map((_, j) => j).slice(0, i + 1), { secondary: [...stack] }));
    } else {
      stack.push(ch);
      steps.push(step(`Opening ${ch}; push it.`, values, [i], values.map((_, j) => j).slice(0, i), { secondary: [...stack] }));
    }
  }
  steps.push(step(`Finished with an ${stack.length ? 'unbalanced' : 'empty'} stack.`, values, [], values.map((_, i) => i), { secondary: [...stack] }));
  return {
    id: 'stack',
    title: 'Balanced brackets',
    blurb: 'A stack matches every closing bracket with the most recent opener.',
    complexity: 'O(n) time · O(n) space',
    code: 'for ch in text:\n    if ch in "([{": stack.append(ch)\n    elif not stack or stack.pop() != pair[ch]:\n        return False\nreturn not stack',
    steps,
  };
}

function listTrace(): LabTrace {
  const values = [1, 2, 3, 4];
  const steps: LabStep[] = [step('prev is null; curr is the head.', values, [0], [], { pointers: [{ label: 'curr', index: 0 }] })];
  let prev = -1;
  let curr = 0;
  const reversed: number[] = [];
  while (curr !== -1) {
    const next = curr + 1 < values.length ? curr + 1 : -1;
    steps.push(step(`Save next (${next < 0 ? 'null' : values[next]}), then point curr back to prev.`, values, [curr], [...reversed], {
      pointers: [
        ...(prev >= 0 ? [{ label: 'prev', index: prev }] : []),
        { label: 'curr', index: curr },
        ...(next >= 0 ? [{ label: 'next', index: next }] : []),
      ],
    }));
    reversed.push(curr);
    prev = curr;
    curr = next;
  }
  steps.push(step('curr is null; prev is the new head.', values, [], [...reversed], { pointers: prev >= 0 ? [{ label: 'head', index: prev }] : [] }));
  return {
    id: 'list',
    title: 'Linked-list reversal',
    blurb: 'Three references rewire each next pointer without losing the rest of the list.',
    complexity: 'O(n) time · O(1) space',
    code: 'prev = None\nwhile curr:\n    nxt = curr.next\n    curr.next = prev\n    prev = curr\n    curr = nxt',
    steps,
  };
}

function lcsTrace(): LabTrace {
  const a = 'ABC';
  const b = 'AC';
  const grid: number[][] = Array.from({ length: a.length + 1 }, () => Array(b.length + 1).fill(0));
  const steps: LabStep[] = [step('Empty prefixes have LCS length 0.', ['', ...b.split('')], [], [], {
    grid: grid.map((row) => [...row]),
    gridActive: [[0, 0]],
  })];
  for (let i = 1; i <= a.length; i += 1) {
    for (let j = 1; j <= b.length; j += 1) {
      if (a[i - 1] === b[j - 1]) {
        grid[i][j] = grid[i - 1][j - 1] + 1;
        steps.push(step(`Match ${a[i - 1]}: take the diagonal plus one.`, ['', ...b.split('')], [], [], {
          grid: grid.map((row) => [...row]),
          gridActive: [[i, j], [i - 1, j - 1]],
          stats: { i, j },
        }));
      } else {
        grid[i][j] = Math.max(grid[i - 1][j], grid[i][j - 1]);
        steps.push(step(`No match: keep the better of top and left.`, ['', ...b.split('')], [], [], {
          grid: grid.map((row) => [...row]),
          gridActive: [[i, j], [i - 1, j], [i, j - 1]],
          stats: { i, j },
        }));
      }
    }
  }
  steps.push(step(`The LCS length is ${grid[a.length][b.length]}.`, ['', ...b.split('')], [], [], {
    grid: grid.map((row) => [...row]),
    gridActive: [[a.length, b.length]],
  }));
  return {
    id: 'lcs',
    title: 'Longest common subsequence',
    blurb: 'Each cell combines a match with the best of the top and left prefixes.',
    complexity: 'O(nm) time · O(nm) space',
    code: 'if a[i-1] == b[j-1]:\n    dp[i][j] = dp[i-1][j-1] + 1\nelse:\n    dp[i][j] = max(dp[i-1][j], dp[i][j-1])',
    steps,
  };
}

export const DSA_LABS: { id: LabId; title: string; blurb: string }[] = [
  { id: 'reverse', title: 'Reverse in place', blurb: 'Two pointers' },
  { id: 'binary', title: 'Binary search', blurb: 'Halve the interval' },
  { id: 'bubble', title: 'Bubble sort', blurb: 'Adjacent swaps' },
  { id: 'bfs', title: 'BFS', blurb: 'Queue frontier' },
  { id: 'dfs', title: 'DFS', blurb: 'Stack frontier' },
  { id: 'stack', title: 'Balanced brackets', blurb: 'LIFO matching' },
  { id: 'list', title: 'Linked-list reversal', blurb: 'Pointer rewiring' },
  { id: 'lcs', title: 'LCS table', blurb: '2D DP' },
];

const BUILDERS: Record<LabId, () => LabTrace> = {
  reverse: reverseTrace,
  binary: binaryTrace,
  bubble: bubbleTrace,
  bfs: bfsTrace,
  dfs: dfsTrace,
  stack: stackTrace,
  list: listTrace,
  lcs: lcsTrace,
};

export function buildLabTrace(id: LabId): LabTrace {
  return BUILDERS[id]();
}
