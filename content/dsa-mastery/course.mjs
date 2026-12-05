import phase1 from './phase1.mjs';
import phase2 from './phase2.mjs';
import phase3 from './phase3.mjs';

/**
 * Data Structures & Algorithms — absolute beginner to interview ready.
 *
 * 28 modules in the order a learner should meet them: logical foundations and complexity first,
 * arrays through tries next, then graphs and dynamic programming. Every module uses BroCode's
 * ten-section workspace and owns the `dsamod:` progress family. Authored source only:
 * `scripts/dsa-course.cjs` validates it and publishes `public/generated/dsa-course/index.json`.
 */
export const course = {
  id: 'dsa',
  slug: 'dsa',
  title: 'Data Structures & Algorithms',
  subtitle: 'Absolute Beginner → Interview Ready',
  tagline:
    'Build the thinking first: arrays, strings, hashing and complexity, then stacks, trees and recursion, then graphs and dynamic programming — with real Python execution and visual traces.',
  description:
    'A 28-module DSA programme that starts with logical thinking and Big-O, moves through every core data structure, then teaches graphs, greedy, backtracking and dynamic programming. Each module has seven authored lessons, six coding tasks, five practice solutions, interview questions, debugging, a project and a checkpoint. All executable samples are pure Python and run in the browser Pyodide runtime; C++ and Java notes are clearly reference-only.',
  standard: 'Python 3.12 · pure Python in the browser; C++/Java reference notes',
  level: 'Beginner → Advanced → Interview Ready',
  hours: 220,
  tone: 'green',
  prerequisites: [
    'No DSA background required — Module 01 includes a programming bridge',
    'Basic school mathematics: arithmetic, percentages and simple functions',
    'Willingness to dry-run code on paper before running it',
  ],
  outcomes: [
    'Explain what a data structure and an algorithm are, and choose one from the operations a problem needs.',
    'Analyse time and space complexity with Big O, Omega and Theta, including recursion and amortised cost.',
    'Use arrays, strings, hashing, prefix sums, two pointers and sliding windows to replace brute force.',
    'Implement linked lists, stacks, queues, trees, BSTs, heaps and tries from first principles.',
    'Write recursive and backtracking solutions with correct base cases and pruning.',
    'Traverse and analyse graphs with BFS, DFS, topological sort, DSU, Dijkstra and minimum spanning trees.',
    'Recognise overlapping subproblems and turn recursion into memoised or tabulated dynamic programming.',
    'Use greedy algorithms only when the greedy-choice property actually holds.',
    'Design range-query structures and caches such as segment trees, Fenwick trees and LRU.',
    'Recognise the common interview patterns and explain a solution before writing code.',
    'Debug an incorrect solution from a failing test rather than from guesswork.',
    'Analyse trade-offs between time, space and implementation complexity.',
    'Build a small project that uses a real data structure end to end.',
  ],
  modules: Array.from({ length: 28 }, (_, index) => `dsa${String(index).padStart(2, '0')}`),
};

export const modules = [...phase1, ...phase2, ...phase3];

export default { course, modules };
