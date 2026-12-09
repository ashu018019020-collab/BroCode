import type { Section, Extras, AppState } from '../../types';

export interface SearchItem {
  id: string;
  kind: 'Concept' | 'Interview' | 'Coding' | 'Logic' | 'Debug' | 'Solved' | 'MiniProject' | 'ProjectLab' | 'Section' | 'Mock' | 'Checkpoint' | 'Page' | 'Note';
  title: string;
  detail: string;
  route: string;
  page?: number;
}

/** Every screen in the app, so Ctrl+K doubles as a command launcher. */
export const PAGES: { title: string; detail: string; route: string }[] = [
  { title: 'Home', detail: 'Mission, next best action, progress', route: '/' },
  { title: 'Start', detail: 'The front door — what this app is and where to begin', route: '/start' },
  { title: 'Courses', detail: '11 courses over the 36 roadmap steps, each with its own index', route: '/courses' },
  { title: 'Workspace', detail: 'Your current course, its progress and the next step in one place', route: '/workspace' },
  { title: 'Career Workspace', detail: 'Resume readiness, local ATS checks and the next job-prep action', route: '/career/workspace' },
  { title: 'C Programming', detail: '20 modules, GCC Code Bro, 40 labs, 15 projects, interview bank', route: '/c-programming' },
  { title: 'Java Programming', detail: '20 modules, javac Code Bro, 100 coding questions, 50 debug labs, 15 projects', route: '/java' },
  { title: 'NumPy Mastery', detail: '20 modules, 10 sections each, runnable arrays, broadcasting and linear algebra', route: '/numpy' },
  { title: 'Machine Learning', detail: '27 modules, 10 sections each, from framing and data to deployment and responsible AI', route: '/ml' },
  { title: 'Deep Learning', detail: '26 modules, 10 sections each, from the first neuron to PyTorch, transformers and deployment', route: '/deep-learning' },
  { title: 'Large Language Models', detail: '24 modules, 10 sections each, from tokenization and attention to RAG, agents, fine-tuning and deployment', route: '/llms' },
  { title: 'Agentic AI Engineering', detail: '16 modules, 10 sections each, 80 topic editors and 48 labs: tools, planning, memory, RAG, multi-agent systems, security and deployment', route: '/agentic-ai' },
  { title: 'Generative AI', detail: '24 modules, 10 sections each, 120 topic editors and 72 labs: Python, transformers, LLMs, prompts, APIs, RAG, multimodal, fine-tuning, security and deployment', route: '/generative-ai' },
  { title: 'Natural Language Processing', detail: '20 modules, 10 sections each, from text cleaning and TF-IDF to BERT, RAG, Indic NLP and deployment', route: '/nlp' },
  { title: 'Data Structures & Algorithms', detail: '28 modules, 309 executable tasks, 8 visual labs and an interview capstone', route: '/dsa' },
  { title: 'DSA Visual Lab', detail: 'Eight real traces: pointers, binary search, sorts, BFS, DFS, stacks, linked lists and DP', route: '/dsa-lab' },
  { title: 'Operating Systems', detail: '20 modules, 12 simulators: processes, scheduling, deadlocks, paging, files, disks and security', route: '/os' },
  { title: 'OS Lab', detail: 'Twelve real simulators: CPU scheduling, Banker, page replacement, disk head movement and a safe virtual shell', route: '/os-lab' },
  { title: 'DBMS Masterclass', detail: '8 phases, 26 modules: database design, normalization, indexing, transactions, recovery, NoSQL and production architecture', route: '/dbms' },
  { title: 'Practice', detail: 'Question Bank, exams, review queue and mistakes', route: '/practice' },
  { title: 'Labs', detail: 'Every runnable lab: Python, SQL, NumPy + Pandas, AI, RAG, Agentic', route: '/labs' },
  { title: 'Interview', detail: 'Interview mode, mock rounds and project defense', route: '/interviews' },
  { title: 'Career', detail: 'Job prep, defense and the progress record', route: '/career' },
  { title: 'Content & Publishing', detail: 'Owner: published counts, content gaps and what to fix first', route: '/admin/content' },
  { title: 'Concepts', detail: 'Browse every concept in the curriculum', route: '/concepts' },
  { title: 'Review Queue', detail: 'Spaced repetition — due today', route: '/review' },
  { title: 'Mistake Tracker', detail: 'Your repeated mistakes and weak topics', route: '/mistakes' },
  { title: 'Interview Mode', detail: 'Answer aloud with structured feedback', route: '/interview-mode' },
  { title: 'Project Defense', detail: 'Explain your projects like an interview', route: '/defense' },
  { title: 'Code Playground', detail: 'Python IDE + AI tutor', route: '/playground' },
  { title: 'Projects', detail: 'Mini and real projects with build steps', route: '/projects' },
  { title: 'Question Bank', detail: 'Practice questions from every section, with self-grading', route: '/questions' },
  { title: 'Playbook V15', detail: 'Second source: 36 chapters, coding labs and mini projects, chapter-wise', route: '/playbook' },
  { title: 'Timed Exam', detail: 'Mock interview: timed paper, self-grade, file mistakes', route: '/exam' },
  { title: 'NumPy + Pandas Lab', detail: 'Arrays, DataFrames, analysis', route: '/numpy-pandas' },
  { title: 'Code Bro Lab', detail: 'Code Bro: run cells here, NumPy + Pandas included', route: '/notebooks' },
  { title: 'SQL Lab', detail: 'Queries, joins, real-world data', route: '/sql' },
  { title: 'AI / GenAI Lab', detail: 'LLMs, prompt engineering, RAG basics', route: '/ai-lab' },
  { title: 'AI Mentor', detail: 'Voice mentor, coding coach, spoken mock interview and reports', route: '/ai-mentor' },
  { title: 'Agentic AI Lab', detail: 'Agents, tool use, workflows', route: '/agentic' },
  { title: 'RAG Lab', detail: 'Chunk, embed, retrieve, answer — in the browser', route: '/rag-lab' },
  { title: 'Final Assessment', detail: 'Everything, in one final gate', route: '/final-assessment' },
  { title: 'Mock Interviews', detail: 'Timed mock rounds with scoring', route: '/mock-interviews' },
  { title: 'Job Prep', detail: 'Application checklist and prep tracker', route: '/job-prep' },
  { title: 'My Progress', detail: 'Detailed analytics of your mastery', route: '/progress' },
  { title: 'Notes', detail: 'Your own notes, tags and favourites', route: '/notes' },
  { title: 'Cheat Sheets', detail: 'Printable prompts built from the curriculum', route: '/cheat-sheets' },
  { title: 'PDF Reader', detail: 'The source book, bundled in the app', route: '/pdf' },
  { title: 'Profile & Settings', detail: 'Language, motion, data export and import', route: '/settings' },
];

/**
 * The seven learner destinations, in rail order — the palette opens on these.
 *
 * Routes only: a label lives once, on its `PAGES` record above, so the palette and the sidebar can
 * never disagree about what a place is called. `scripts/tests/nav-vocabulary.test.mjs` pins this
 * list to the rail in `App.tsx`, because a second hand-written copy is exactly how the header came
 * to say "Dashboard" for a page the rail called something else.
 */
export const QUICK_ROUTES = ['/', '/courses', '/practice', '/projects', '/career', '/progress', '/settings'] as const;

/**
 * The `PAGES` records behind `QUICK_ROUTES`, in the same order (a route nobody registered is
 * skipped). The `pg:` id is minted HERE, next to the same id `searchAll` gives the page, so a
 * component never has to spell a key family of its own.
 */
export const quickPages = () =>
  QUICK_ROUTES.map((route) => PAGES.find((page) => page.route === route))
    .filter((page): page is { title: string; detail: string; route: string } => !!page)
    .map((page) => ({ id: `pg:${page.route}`, ...page }));

const norm = (s: string) => (s ?? '').toLowerCase();

export function searchAll(sections: Section[], extras: Extras, state?: AppState): SearchItem[] {
  const items: SearchItem[] = PAGES.map((p) => ({
    id: `pg:${p.route}`, kind: 'Page' as const, title: p.title, detail: p.detail, route: p.route,
  }));
  for (const n of state?.notes ?? []) {
    items.push({
      id: `nt:${n.id}`, kind: 'Note',
      title: n.title || '(untitled note)',
      detail: [n.body.slice(0, 80), n.tags.map((t) => `#${t}`).join(' ')].filter(Boolean).join(' · '),
      route: '/notes',
    });
  }
  for (const s of sections) {
    items.push({ id: `sec:${s.id}`, kind: 'Section', title: `${String(s.no).padStart(2, '0')} — ${s.title}`, detail: 'Open lesson', route: `/lesson/${s.id}/learn`, page: s.pages.learn[0] ?? s.pages.mini[0] });
    s.learn.concepts.forEach((c, i) => items.push({ id: `c:${s.id}:${i}`, kind: 'Concept', title: c.title, detail: (c.body || c.code || '').slice(0, 90), route: `/lesson/${s.id}/learn`, page: s.pages.learn[0] }));
    s.interview.forEach((q, i) => items.push({ id: `i:${s.id}:${i}`, kind: 'Interview', title: q.q, detail: q.a.slice(0, 90), route: `/lesson/${s.id}/interview`, page: s.pages.interview[0] }));
    s.coding.forEach((t, i) => items.push({ id: `cd:${s.id}:${i}`, kind: t.difficulty === 'debug' ? 'Debug' : 'Coding', title: t.text.slice(0, 80), detail: t.solution.slice(0, 90), route: `/lesson/${s.id}/${t.difficulty === 'debug' ? 'debug' : 'coding'}`, page: s.pages.code[0] }));
    s.logic.forEach((l, i) => items.push({ id: `l:${s.id}:${i}`, kind: 'Logic', title: `${l.kind}: ${l.text.slice(0, 70)}`, detail: l.answer.slice(0, 90), route: `/lesson/${s.id}/logic`, page: s.pages.logic[0] }));
    s.solved.forEach((it, i) => items.push({ id: `sv:${s.id}:${i}`, kind: 'Solved', title: it.text.slice(0, 80), detail: it.solution.slice(0, 90), route: `/lesson/${s.id}/solved`, page: s.pages.solved[0] }));
    if (s.mini.what) items.push({ id: `m:${s.id}`, kind: 'MiniProject', title: s.mini.name, detail: s.mini.what.slice(0, 90), route: `/lesson/${s.id}/mini`, page: s.pages.mini[0] });
    s.projectLab.forEach((p, i) => items.push({ id: `p:${s.id}:${i}`, kind: 'ProjectLab', title: `${p.tier}: ${p.name}`, detail: p.what.slice(0, 90), route: `/lesson/${s.id}/project`, page: s.pages.project[0] }));
    s.checkpoint.forEach((c, i) => items.push({ id: `cp:${s.id}:${i}`, kind: 'Checkpoint', title: c.q.slice(0, 80), detail: c.key.slice(0, 90), route: `/lesson/${s.id}/checkpoint`, page: s.pages.checkpoint[0] }));
  }
  extras.mockInterview.forEach((r) => r.questions.forEach((q, i) => items.push({ id: `mk:${r.round}:${i}`, kind: 'Mock', title: q.q.slice(0, 80), detail: q.a.slice(0, 90), route: `/final-assessment` })));
  extras.intensive.forEach((q, i) => items.push({ id: `in:${i}`, kind: 'Mock', title: q.q.slice(0, 80), detail: q.a.slice(0, 90), route: `/final-assessment` }));
  return items;
}

export function searchItems(items: SearchItem[], query: string): SearchItem[] {
  const q = norm(query.trim());
  if (!q) return [];
  const terms = q.split(/\s+/);
  return items
    .map((it) => {
      const hay = norm(`${it.title} ${it.detail} ${it.kind}`);
      let score = 0;
      for (const t of terms) {
        if (!hay.includes(t)) return { it, score: -1 };
        score += norm(it.title).startsWith(t) ? 3 : 1;
        if (norm(it.title).includes(t)) score += 2;
      }
      return { it, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 40)
    .map((x) => x.it);
}
