import phase1 from './phase1.mjs';
import phase2 from './phase2.mjs';
import phase3 from './phase3.mjs';
import phase4 from './phase4.mjs';

/**
 * Operating Systems — beginner to interview ready, with real simulators.
 *
 * 20 modules in the order a learner should meet them: hardware and Linux first, processes and CPU
 * scheduling next, then synchronization, memory, storage and finally virtualization and the
 * capstone. Every module uses BroCode's ten-section workspace and owns the `osmod:` progress family.
 * Authored source only: `scripts/os-course.cjs` validates it and publishes
 * `public/generated/os-course/index.json`.
 */
export const course = {
  id: 'os',
  slug: 'os',
  title: 'Operating Systems',
  subtitle: 'Beginner → Advanced → Interview Ready',
  tagline:
    'Understand how a computer actually runs a program: processes and threads, CPU scheduling, synchronization, deadlocks, paging and virtual memory, file systems, disks, security and containers — with twelve real simulators you can step through.',
  description:
    'A 20-module Operating Systems course that starts with the hardware/software boundary and Linux, then teaches processes, threads, scheduling, IPC, synchronization, deadlocks, memory, virtual memory, page replacement, file systems, I/O, security and virtualization. Each module carries ten authored lessons, six coding tasks, five practice solutions, interview questions, logic and debugging drills, a mini project, a project lab, a defense and a checkpoint. Every executable sample is pure Python and runs in the browser; C and Bash samples are clearly reference-only.',
  standard: 'Python 3.12 in the browser · C and Bash reference notes · 12 interactive simulators',
  level: 'Beginner → Advanced → Interview Ready',
  hours: 240,
  tone: 'cyan',
  prerequisites: [
    'No operating-systems background required — Module 01 builds the hardware vocabulary',
    'Comfort with variables, loops and functions in any language (Module 01 includes a bridge)',
    'Willingness to dry-run an algorithm on paper before running it',
  ],
  outcomes: [
    'Explain what an operating system does and how the kernel, user mode and system calls divide the work.',
    'Use the Linux shell for files, permissions, processes and simple automation.',
    'Model processes and threads with their states, control blocks and context switches.',
    'Compute waiting, turnaround and response times for FCFS, SJF, SRTF, Priority and Round Robin.',
    'Explain IPC mechanisms and choose one from the communication a problem needs.',
    'Reason about race conditions, and solve them with locks, semaphores and monitors.',
    'Detect, prevent and avoid deadlocks, including a correct Banker\'s algorithm safe sequence.',
    'Translate logical to physical addresses through paging, segmentation and a TLB.',
    'Simulate demand paging and compare FIFO, LRU, Optimal and Clock replacement.',
    'Explain file allocation, inodes, free-space management and directory structures.',
    'Compute disk head movement for FCFS, SSTF, SCAN, C-SCAN, LOOK and C-LOOK.',
    'Describe OS protection, authentication, access control and the principle of least privilege.',
    'Compare virtualization and containers, and explain kernel architecture trade-offs.',
    'Debug a systems program from evidence — a failing case, a trace or a log — rather than guesswork.',
  ],
  modules: Array.from({ length: 20 }, (_, index) => `os${String(index).padStart(2, '0')}`),
};

export const modules = [...phase1, ...phase2, ...phase3, ...phase4];

export default { course, modules };
