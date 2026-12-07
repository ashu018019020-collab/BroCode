/**
 * The assistant corpus is derived data. These tests pin its lineage and retrieval coverage against
 * the actual published curriculum, bank, playbook and course registries, not hand-made examples.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire, register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
register('./_ts-resolve.mjs', import.meta.url);

const require = createRequire(import.meta.url);
const { buildAiIndex, OUT_PATH } = require(path.join(ROOT, 'scripts', 'ai-index.cjs'));
const { retrieveKnowledge } = await import(pathToFileURL(path.join(ROOT, 'src', 'core', 'ai', 'knowledge.ts')).href);
const { askLocal } = await import(pathToFileURL(path.join(ROOT, 'src', 'core', 'ai', 'assistant.ts')).href);
const { assistantContextForPage } = await import(pathToFileURL(path.join(ROOT, 'src', 'core', 'ai', 'context.ts')).href);
const sectionsRaw = JSON.parse(read('public/generated/curriculum/sections.json'));
const sections = Array.isArray(sectionsRaw) ? sectionsRaw : sectionsRaw.sections;
const bankManifest = JSON.parse(read('public/generated/questions/manifest.json'));
const playbook = JSON.parse(read('public/generated/playbook/items.json'));
const courses = JSON.parse(read('public/generated/courses/index.json'));
const extras = JSON.parse(read('public/generated/curriculum/extras.json'));
const blankState = () => ({
  version: 1,
  profile: { name: 'Learner', goal: 'AI Engineer', level: 'Intermediate', dailyMinutes: 30, onboarded: true },
  xp: 0,
  streak: { current: 0, last: '' },
  attempts: {},
  bookmarks: [],
  mistakes: [],
  review: {},
  interviewAnswers: {},
  defenseAnswers: {},
  savedCode: {},
  settings: { reduceMotion: false },
  activity: {},
  study: {},
  notes: [],
  jobPrep: {},
  readNotifs: [],
});

test('AI index regeneration exactly matches the published artifact and current source counts', async () => {
  const index = await buildAiIndex();
  const packed = fs.readFileSync(OUT_PATH);
  const expected = zlib.gzipSync(Buffer.from(JSON.stringify(index)), { level: 9 });
  // NOT `assert.deepEqual(packed, expected)`: when the two 2.5 MB gzip buffers differ, Node builds an
  // assertion diff that renders BOTH buffers, which allocates ~450 bytes per input byte — measured at
  // ~20 GB of ArrayBuffers for this pair, so the run died with "Array buffer allocation failed"
  // instead of reporting the mismatch. `Buffer.compare` answers the same question in constant space,
  // and the failure path prints the actionable facts (sizes plus the first differing byte) rather
  // than megabytes of byte values.
  if (Buffer.compare(packed, expected) !== 0) {
    const limit = Math.min(packed.length, expected.length);
    let at = -1;
    for (let i = 0; i < limit; i += 1) if (packed[i] !== expected[i]) { at = i; break; }
    assert.fail(
      `public/generated/ai/knowledge.json.gz is stale: it is ${packed.length} bytes, a fresh build is `
      + `${expected.length} bytes (first difference at byte ${at === -1 ? 'end-of-shorter-buffer' : at}). `
      + 'Regenerate it with `npm run ai:index:write`.',
    );
  }
  assert.deepEqual(JSON.parse(zlib.gunzipSync(packed).toString('utf8')), index);
  assert.equal(index.counts.bankQuestions, bankManifest.total);
  assert.equal(index.counts.sections, sections.length);
  assert.equal(index.counts.courses, courses.courses.length);
  assert.equal(index.counts.playbook, playbook.items.length);
  assert.equal(index.counts.tracks, 8);
  assert.equal(index.counts.notebooks, 10);
  assert.equal(index.counts.mockInterviews, extras.mockInterview.reduce((sum, round) => sum + round.questions.length, 0));
  assert.equal(index.counts.intensiveInterviewQuestions, extras.intensive.length);
  assert.equal(new Set(index.documents.map((item) => item.id)).size, index.documents.length);
  assert.equal(index.sourceHash.length, 64);
  assert.equal(OUT_PATH, path.join(ROOT, 'public', 'generated', 'ai', 'knowledge.json.gz'));
});

test('the AI index corpus is plain strings everywhere — a localized { en, hi } field must never leak in', async () => {
  const index = await buildAiIndex();
  // The corpus is declared as plain strings and retrieval tokenizes title/courseTitle/body. An
  // authored { en, hi } map that reaches a document does not throw: it stringifies to
  // "[object Object]" on a learner's screen and poisons the inverted index. This is the regression
  // that shipped 15,265 documents with an object in `courseTitle`.
  for (const document of index.documents) {
    for (const [field, value] of Object.entries(document)) {
      if (value === undefined || value === null) continue;
      if (typeof value === 'string' || typeof value === 'number') continue;
      assert.ok(Array.isArray(value) && value.every((item) => typeof item === 'string'),
        `${document.id}.${field} is not a plain string: ${JSON.stringify(value)}`);
    }
  }
  const titled = index.documents.filter((document) => 'courseTitle' in document);
  assert.ok(titled.length > 15000, 'expected the corpus to be course-tagged as before');
  assert.ok(titled.every((document) => typeof document.courseTitle === 'string'));
  assert.deepEqual([...new Set(titled.map((document) => document.courseTitle))].sort(), [
    'AI Career Foundations', 'Agentic AI', 'Build, Production & System Design', 'C Programming',
    'C++ Mastery', 'CSS Mastery', 'Data Engineering', 'Data Structures & Algorithms', 'Generative AI', 'HTML Mastery',
    'Interview & Career', 'Java Programming', 'Machine Learning & NLP',
    'Machine Learning — Zero to Professional', 'Natural Language Processing', 'NumPy & Pandas', 'NumPy Mastery',
    'Operating Systems', 'Pandas Mastery', 'Python', 'SQL', 'SQL Masterclass', 'Statistics & Data Analysis',
  ]);
  // `KnowledgeCourse.title` is rendered by the assistant's course list, so it is plain too.
  assert.ok(index.courses.every((course) => typeof course.title === 'string' && course.title.trim()));
});

test('validateKnowledgeIndex rejects the shapes that would render as [object Object]', async () => {
  const { validateKnowledgeIndex } = await import(
    pathToFileURL(path.join(ROOT, 'src', 'core', 'ai', 'knowledge.ts')).href
  );
  const index = await buildAiIndex();
  assert.equal(validateKnowledgeIndex(index), true, 'the published index must validate');

  const withLocalizedTitle = {
    ...index,
    documents: [{ ...index.documents[0], courseTitle: { en: 'SQL', hi: 'SQL' } }, ...index.documents.slice(1)],
  };
  assert.equal(validateKnowledgeIndex(withLocalizedTitle), false, 'a localized courseTitle must be rejected');

  const withLocalizedCourse = {
    ...index,
    courses: [{ ...index.courses[0], title: { en: 'Python', hi: 'Python' } }, ...index.courses.slice(1)],
  };
  assert.equal(validateKnowledgeIndex(withLocalizedCourse), false, 'a localized course title must be rejected');

  const withBadTags = {
    ...index,
    documents: [{ ...index.documents[0], tags: [{ en: 'a' }] }, ...index.documents.slice(1)],
  };
  assert.equal(validateKnowledgeIndex(withBadTags), false, 'non-string tags must be rejected');
});

test('the data loader transparently decompresses the lazy published asset', async () => {
  const { loadKnowledgeIndex } = await import(pathToFileURL(path.join(ROOT, 'src', 'core', 'data', 'knowledge.ts')).href);
  const originalFetch = globalThis.fetch;
  const packed = fs.readFileSync(OUT_PATH);
  globalThis.fetch = async (url) => {
    assert.equal(url, './generated/ai/knowledge.json.gz');
    return new Response(packed, { status: 200, headers: { 'content-type': 'application/gzip' } });
  };
  try {
    const index = await loadKnowledgeIndex();
    assert.equal(index.counts.bankQuestions, bankManifest.total);
    assert.equal(index.documents.length, index.counts.documents);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('a document with no body, answer or explanation can never become the answer', () => {
  // A title is not a lesson. The index carries title-only records (a bank question whose answer was
  // not published), and because a lexical index rewards a title that repeats the query, one of those
  // could be the top hit and the mentor would read the question out as if it were the answer.
  const index = {
    version: 1,
    sourceHash: 'fixture',
    counts: { documents: 2, bankQuestions: 1, sections: 0, courses: 0, tracks: 0, playbook: 0, notebooks: 0, mockInterviews: 0, intensiveInterviewQuestions: 0, byKind: { question: 1, concept: 1 } },
    courses: [],
    trackRoutes: [],
    documents: [
      { id: 'title-only', kind: 'question', title: 'Python decorator kya hota hai?', route: '/questions?section=s01&type=theory', source: 'bank.json', sourceRef: 'bank.json#1' },
      { id: 'lesson', kind: 'concept', title: 'Decorators', route: '/lesson/s01/learn', source: 'notes.md', sourceRef: 'notes.md#1', body: 'A decorator takes a function and returns a wrapped function, so behaviour is added without editing the original.' },
    ],
    postings: { python: [0], decorator: [0, 1], kya: [0], hota: [0], hai: [0] },
  };
  const hits = retrieveKnowledge(index, 'python decorator kya hota hai');
  assert.equal(hits[0]?.document.id, 'lesson', 'the teachable passage wins over a bare title');
  assert.ok(!hits.some(({ document }) => document.id === 'title-only'), 'a title-only document is not a candidate');
});

test('a quiz item whose title repeats the ask does not answer a plain concept question', () => {
  // The real defect: bank titles are written in the learner's phrasing ("explain: … simple words
  // me?"), so the word "explain" matched perfectly and the quiz prompt was read aloud as the answer.
  const index = {
    version: 1,
    sourceHash: 'fixture',
    counts: { documents: 2, bankQuestions: 1, sections: 0, courses: 0, tracks: 0, playbook: 0, notebooks: 0, mockInterviews: 0, intensiveInterviewQuestions: 0, byKind: { question: 1, concept: 1 } },
    courses: [],
    trackRoutes: [],
    documents: [
      { id: 'quiz', kind: 'question', type: 'logic', title: 'explain: decorators simple words me?', route: '/questions?section=s01&type=logic', source: 'bank.json', sourceRef: 'bank.json#1', answer: 'Quiz answer that does not teach decorators.' },
      { id: 'lesson', kind: 'concept', title: 'Functions & Reusable Python', route: '/lesson/s01/learn', source: 'notes.md', sourceRef: 'notes.md#1', body: 'A decorator takes a function and returns a wrapped function, so behaviour is added without editing the original.' },
    ],
    postings: { explain: [0], decorators: [0, 1], simple: [0], words: [0], me: [0], a: [0], function: [0, 1], returns: [0, 1] },
  };
  const hits = retrieveKnowledge(index, 'Explain decorators in simple words');
  assert.equal(hits[0]?.document.id, 'lesson', 'the lesson that teaches decorators must answer, not the quiz prompt');
});

test('SQL interview queries retrieve real published answers with traceable source records', async () => {
  const index = await buildAiIndex();
  const hits = retrieveKnowledge(index, 'SQL interview question about CTE', { course: 'sql' });
  assert.ok(hits.length > 0, 'expected a real interview answer');
  assert.ok(hits.every(({ document }) => document.type === 'interview'));
  assert.ok(hits[0].document.answer?.length > 0);
  assert.match(hits[0].document.route, /^\/questions\?section=s19&type=interview$/);
  assert.match(hits[0].document.sourceRef, /^public\/generated\/questions\/s19\.json#/);
  assert.ok(hits[0].document.courseTitle);
  assert.ok(hits[0].document.chapterTitle);
});

test('assistant returns an actual SQL interview bank answer and its clickable provenance', async () => {
  const index = await buildAiIndex();
  const context = assistantContextForPage('/questions', '?section=s19&type=interview', sections, blankState(), index);
  const answer = askLocal('SQL interview question about CTE', sections, blankState(), context, 0, index);
  assert.equal(answer.kind, 'curriculum');
  assert.match(answer.text, /Question:/);
  assert.match(answer.text, /Answer:/);
  assert.ok(answer.sources[0].route.includes('/questions?section=s19&type=interview'));
  assert.match(answer.sources[0].reference, /public\/generated\/questions\/s19\.json#/);
  assert.equal(context.courseTitle, 'SQL');
  assert.equal(context.questionType, 'interview');
});

test('a next-topic request uses the current lesson and the real ordered concept list', async () => {
  const index = await buildAiIndex();
  const context = assistantContextForPage('/lesson/s07/learn', '', sections, blankState(), index);
  const answer = askLocal('What topic should I learn next after for loop?', sections, blankState(), context, 0, index);
  assert.equal(answer.kind, 'next');
  assert.match(answer.text, /After \*\*for loop\*\*, continue with \*\*while loop\*\*/);
  assert.equal(answer.sources[0].route, '/lesson/s07/learn');
  assert.match(answer.sources[0].reference, /s07\.learn\.concepts/);
});

test('course pages give the assistant the matching step, learner level and progress context', async () => {
  const index = await buildAiIndex();
  const context = assistantContextForPage('/course/sql/8', '', sections, blankState(), index);
  assert.equal(context.courseSlug, 'sql');
  assert.equal(context.courseTitle, 'SQL');
  assert.ok(context.chapterTitle);
  assert.equal(context.learningLevel, 'Intermediate');
  assert.ok(context.progressSummary);
});

test('project requests search the authored curriculum project records only', async () => {
  const index = await buildAiIndex();
  const hits = retrieveKnowledge(index, 'python project to build for practice');
  assert.ok(hits.length > 0, 'expected a project recommendation');
  assert.ok(hits.every(({ document }) => document.kind === 'project'));
  assert.ok(hits[0].document.route.startsWith('/lesson/'));
  assert.ok(hits[0].document.sourceRef.includes('projectLab') || hits[0].document.sourceRef.endsWith('.mini'));
});

test('unmatched questions still receive the honest local-curriculum fallback', async () => {
  const index = await buildAiIndex();
  const answer = askLocal('zzqvortex blarghmantic qwxjellophone', sections, blankState(), undefined, 0, index);
  assert.equal(answer.kind, 'fallback');
  assert.match(answer.text, /not found in the bundled curriculum/i);
  assert.doesNotMatch(answer.text, /zzqvortex.*is defined as/i);
});

test('section and course context measurably promote the matching lesson material', async () => {
  const index = await buildAiIndex();
  const cold = retrieveKnowledge(index, 'mutable immutable id memory', {}, 5);
  const warm = retrieveKnowledge(index, 'mutable immutable id memory', { sectionId: 's01', course: 'python' }, 5);
  assert.ok(cold.length && warm.length);
  assert.equal(warm[0].document.sectionId, 's01');
  assert.ok(warm[0].score > cold[0].score);
});

test('every Machine Learning course entry is retrievable with a traceable source', async () => {
  const index = await buildAiIndex();
  const course = JSON.parse(read('public/generated/ml-course/index.json'));
  const expected = course.modules.reduce(
    (total, module) => total + Object.values(module.sections).reduce((sum, entries) => sum + entries.length, 0),
    0,
  );
  const mlDocs = index.documents.filter((document) => document.course === 'ml-mastery');
  const moduleDocs = mlDocs.filter((document) => document.id.startsWith('ml:ml'));
  assert.equal(moduleDocs.length, expected, 'every published ML module record must be indexed');
  assert.equal(new Set(moduleDocs.map((document) => document.id)).size, expected, 'ML module document ids must be unique');
  assert.ok(moduleDocs.every((document) =>
    document.courseTitle === course.course.title
    && document.id.startsWith('ml:')
    && document.route.startsWith('/ml?module=ml')
    && document.sourceRef.startsWith('public/generated/ml-course/index.json#modules[')
    && document.sourceRef.includes('.sections.')), 'an ML module document must carry its course, route and exact record path');
  assert.ok(moduleDocs.some((document) => document.type === 'learn' && document.body?.length > 100),
    'a Learn lesson must carry the explanation, not just its title');
  assert.ok(mlDocs.every((document) => document.courseTitle === course.course.title),
    'the capstone records carry the same canonical course title');

  const context = assistantContextForPage('/ml', '?module=ml01&section=learn', sections, blankState(), index);
  assert.equal(context.courseSlug, 'ml-mastery');
  assert.equal(context.courseTitle, course.course.title);
  const hits = retrieveKnowledge(index, 'What is overfitting?', { course: 'ml-mastery' }, 20);
  assert.ok(hits.length > 0, 'an ML question must retrieve an ML course record');
  assert.ok(hits.every(({ document }) => !document.course || document.course === 'ml-mastery'),
    'the ML course scope must not mix in another course');
  const learned = hits.map(({ document }) => document)
    .find((document) => document.type === 'learn' && document.body?.includes('overfitting'));
  assert.ok(learned, 'the ML Learn material must be retrievable, not only its assessment items');
  assert.equal(learned.courseTitle, course.course.title);
  assert.match(learned.route, /^\/ml\?module=ml\d+&section=learn$/);
  assert.match(learned.sourceRef, /^public\/generated\/ml-course\/index\.json#/);

  const answer = askLocal('What is overfitting?', sections, blankState(), context, 0, index);
  assert.equal(answer.kind, 'curriculum');
  assert.ok(answer.sources[0].route.startsWith('/ml?module=ml'));
  assert.match(answer.sources[0].reference, /public\/generated\/ml-course\/index\.json#/);
});

test('the ML capstone, its milestones and every rubric row are indexed with exact provenance', async () => {
  const index = await buildAiIndex();
  const course = JSON.parse(read('public/generated/ml-course/index.json'));
  const capstone = course.capstone;
  assert.ok(capstone, 'the published ML course must carry its capstone');

  const docs = index.documents.filter((document) =>
    document.id === 'ml:capstone' || document.id.startsWith('ml:capstone:'));
  assert.equal(docs.length, 1 + capstone.milestones.length + capstone.rubric.length,
    'the capstone, every milestone and every rubric row must be indexed');
  const byId = new Map(docs.map((document) => [document.id, document]));

  const overview = byId.get('ml:capstone');
  assert.equal(overview?.kind, 'project');
  assert.equal(overview?.course, 'ml-mastery');
  assert.equal(overview?.route, '/ml', 'the citation opens the page that renders the capstone');
  assert.equal(overview?.sourceRef, 'public/generated/ml-course/index.json#capstone');
  assert.ok(overview?.body?.includes(capstone.brief), 'the brief must be teachable, not only the title');
  assert.ok(overview?.body?.includes(capstone.dataset), 'the dataset note must travel with the brief');

  for (const [at, milestone] of capstone.milestones.entries()) {
    const document = byId.get(`ml:capstone:milestone:${at}`);
    assert.equal(document?.kind, 'project');
    assert.equal(document?.course, 'ml-mastery');
    assert.equal(document?.route, '/ml');
    assert.equal(document?.sourceRef, `public/generated/ml-course/index.json#capstone.milestones[${at}]`);
    assert.match(document?.title ?? '', /capstone.*milestone/i);
    assert.equal(document?.body, milestone.detail);
  }

  for (const [at, row] of capstone.rubric.entries()) {
    const document = byId.get(`ml:capstone:rubric:${at}`);
    assert.equal(document?.kind, 'project');
    assert.equal(document?.course, 'ml-mastery');
    assert.equal(document?.route, '/ml');
    assert.equal(document?.sourceRef, `public/generated/ml-course/index.json#capstone.rubric[${at}]`);
    assert.match(document?.title ?? '', /capstone.*rubric/i);
    assert.ok(document?.body?.includes(String(row.weight)) && document?.body?.includes(row.evidence),
      'a rubric document must carry its weight and the evidence it asks for');
  }

  for (const query of ['capstone rubric', 'capstone project rubric']) {
    const rubricHits = retrieveKnowledge(index, query, { course: 'ml-mastery' }, 10);
    assert.ok(rubricHits.some(({ document }) => document.id.startsWith('ml:capstone:rubric:')),
      `${query} must retrieve a rubric row`);
  }
  for (const query of ['capstone milestones', 'ML capstone project milestones']) {
    const milestoneHits = retrieveKnowledge(index, query, { course: 'ml-mastery' }, 10);
    assert.ok(milestoneHits.some(({ document }) => document.id.startsWith('ml:capstone:milestone:')),
      `${query} must retrieve a milestone`);
  }

  const context = assistantContextForPage('/ml', '', sections, blankState(), index);
  const answer = askLocal('capstone rubric', sections, blankState(), context, 0, index);
  assert.ok(answer.sources.some((source) => source.reference?.includes('#capstone.rubric[')),
    'the tutor must cite the exact rubric row, not just the course');
  const natural = askLocal('What does the capstone rubric require?', sections, blankState(), context, 0, index);
  assert.ok(natural.sources.some((source) => source.reference?.includes('#capstone.rubric[')),
    'a natural rubric question must still cite the exact rubric row');
  assert.ok(natural.sources.every((source) => source.route === '/ml'),
    'every capstone citation must open the page that renders the capstone');
});

test('ML records never enter NumPy-scoped retrieval and leave its ranking unchanged', async () => {
  const index = await buildAiIndex();
  const hits = retrieveKnowledge(index, 'NumPy array shape', { course: 'numpy-mastery' }, 20);
  assert.ok(hits.length > 0);
  assert.ok(hits.every(({ document }) => document.course !== 'ml-mastery'),
    'a NumPy question must not be answered from the ML course');
  // This is the pre-ML top hit for this query: the older NumPy & Pandas lesson. Scoping to NumPy
  // must preserve that result even though the corpus now contains 13,500 ML records.
  assert.equal(hits[0].document.id, 'lesson:s17:concept:2');
});

test('notebook source cells and the career readiness registry are indexed without outputs or private archives', async () => {
  const index = await buildAiIndex();
  assert.ok(index.documents.some((item) => item.kind === 'notebook' && item.sourceRef.startsWith('public/notebooks/')));
  assert.ok(index.documents.some((item) => item.kind === 'notebook-code'));
  assert.ok(index.documents.some((item) => item.kind === 'career' && item.sourceRef.includes('CAREER_CHECKLIST')));
  assert.ok(index.documents.every((item) => !item.sourceRef.includes('resume-removed')));
  assert.ok(index.documents.every((item) => !item.body?.includes('execution_count')));
});

test('every NumPy course entry is retrievable with a traceable source', async () => {
  const index = await buildAiIndex();
  const course = JSON.parse(read('public/generated/numpy-course/index.json'));
  const expected = course.modules.reduce(
    (total, module) => total + Object.values(module.sections).reduce((sum, entries) => sum + entries.length, 0),
    0,
  );
  const numpyDocs = index.documents.filter((document) => document.course === 'numpy-mastery');
  assert.equal(numpyDocs.length, expected, 'every published NumPy entry must be indexed');
  assert.ok(numpyDocs.every((document) =>
    document.courseTitle === 'NumPy Mastery'
    && document.route.startsWith('/numpy?module=')
    && document.sourceRef.startsWith('public/generated/numpy-course/index.json#')
    && document.sourceRef.includes('.sections.')), 'a NumPy document must carry its course, route and record path');
  assert.ok(numpyDocs.some((document) => document.type === 'learn' && document.body?.length > 100),
    'a Learn topic must carry the explanation, not just its title');

  const hits = retrieveKnowledge(index, 'Why NumPy exists', { course: 'numpy-mastery' }, 20);
  assert.ok(hits.length > 0, 'a NumPy question must retrieve a course record');
  // The corpus also holds the older "NumPy & Pandas" curriculum and the course's own quizzes, so the
  // assertion is that a real LEARN record is retrievable with its provenance, not that it tops a
  // five-hit list shared with assessment items.
  const top = hits.map(({ document }) => document)
    .find((document) => document.course === 'numpy-mastery' && document.type === 'learn');
  assert.ok(top, 'a NumPy Mastery Learn record must be in the candidate set');
  assert.equal(top.courseTitle, 'NumPy Mastery');
  assert.match(top.route, /^\/numpy\?module=n\d+&section=/);
  assert.match(top.sourceRef, /^public\/generated\/numpy-course\/index\.json#/);
  assert.ok(top.chapterTitle && top.chapterTitle.length > 0, 'the chapter is the module title');
});

test('every published pandas, C++, HTML and CSS entry is retrievable with its exact module route', async () => {
  const index = await buildAiIndex();
  const shapes = [
    { slug: 'pandas-mastery', dir: 'pandas-course', prefix: 'pandas', route: '/pandas' },
    { slug: 'cpp-mastery', dir: 'cpp-course', prefix: 'cpp', route: '/cpp' },
    { slug: 'html-mastery', dir: 'html-course', prefix: 'html', route: '/html' },
    { slug: 'css-mastery', dir: 'css-course', prefix: 'css', route: '/css' },
  ];
  for (const shape of shapes) {
    const course = JSON.parse(read(`public/generated/${shape.dir}/index.json`));
    const expected = course.modules.reduce(
      (total, module) => total + Object.values(module.sections ?? {})
        .reduce((sum, entries) => sum + (entries ?? []).length, 0),
      0,
    );
    const docs = index.documents.filter((document) => document.course === shape.slug);
    assert.equal(docs.length, expected, `${shape.slug}: every published entry must be indexed`);
    assert.equal(new Set(docs.map((document) => document.id)).size, expected,
      `${shape.slug}: document ids must be unique`);
    assert.ok(docs.every((document) =>
      document.courseTitle === course.course.title
      && document.id.startsWith(`${shape.prefix}:`)
      && document.route.startsWith(`${shape.route}?module=`)
      && document.route.includes('&section=')
      && document.sourceRef.startsWith(`public/generated/${shape.dir}/index.json#modules[`)
      && document.sourceRef.includes('.sections.')),
    `${shape.slug}: a document must carry its course, page route and exact record path`);
    const learn = docs.filter((document) => document.kind === 'concept');
    assert.ok(learn.length > 0, `${shape.slug}: the course needs teachable Learn records`);
    // `type` is deliberately absent on Learn records: `isAssessmentItem` demotes any document that
    // carries one, and a Learn passage is the teaching material rather than a quiz item.
    assert.ok(learn.every((document) => document.body?.length > 100 && document.type === undefined),
      `${shape.slug}: a Learn record must carry the explanation and must not be demoted as an assessment item`);

    const hits = retrieveKnowledge(index, `${course.modules[0].title} ${learn[0].title}`, { course: shape.slug }, 25);
    const top = hits.map(({ document }) => document)
      .find((document) => document.course === shape.slug && document.kind === 'concept');
    assert.ok(top, `${shape.slug}: a Learn record must be in the candidate set`);
    assert.match(top.route, new RegExp(`^${shape.route}\\?module=.+&section=`));
    assert.match(top.sourceRef, new RegExp(`^public/generated/${shape.dir}/index\\.json#`));
  }
});

test('Java modules, banks and final assessment are indexed with their own stage routes', async () => {
  const index = await buildAiIndex();
  const course = JSON.parse(read('public/generated/java-course/course.json'));
  const docs = index.documents.filter((document) => document.course === 'java-programming');
  const learn = docs.filter((document) => document.id.endsWith(':learn'));
  assert.equal(learn.length, course.modules.length, 'one Learn record per Java module');
  for (const [at, module] of course.modules.entries()) {
    const document = learn.find((item) => item.id === `java:${module.id}:learn`);
    assert.ok(document, `java:${module.id}:learn must exist`);
    assert.equal(document.kind, 'concept');
    assert.equal(document.type, undefined);
    assert.equal(document.route, `/java/${module.id}`, 'the citation opens the module that teaches it');
    assert.equal(document.sourceRef, `public/generated/java-course/course.json#modules[${at}]`);
    assert.equal(document.chapter, module.no);
    assert.equal(document.chapterTitle, module.title);
    assert.equal(document.courseTitle, course.course.title);
    assert.ok(document.body.length > 100, 'the lesson body must be the explanation, not the title');
  }
  const coding = JSON.parse(read('public/generated/java-course/coding.json')).questions;
  const codingDocs = docs.filter((document) => document.id.startsWith('java:coding:'));
  assert.equal(codingDocs.length, coding.length, 'every Java coding task must be indexed');
  assert.ok(codingDocs.every((document) =>
    /^\/java\/j\d+\?stage=coding$/.test(document.route)
    && document.sourceRef.startsWith('public/generated/java-course/coding.json#questions[')),
  'a coding task must cite its bank record and open the coding stage');
  const debugging = JSON.parse(read('public/generated/java-course/debugging.json')).challenges;
  const debugDocs = docs.filter((document) => document.id.startsWith('java:debugging:'));
  assert.equal(debugDocs.length, debugging.length);
  assert.ok(debugDocs.every((document) => /^\/java\/j\d+\?stage=debug$/.test(document.route)
    && document.sourceRef.startsWith('public/generated/java-course/debugging.json#challenges[')));
  const interviewBank = JSON.parse(read('public/generated/java-course/interview.json')).questions;
  const interviewDocs = docs.filter((document) => document.id.startsWith('java:interview:'));
  assert.equal(interviewDocs.length, interviewBank.length);
  assert.ok(interviewDocs.every((document) => document.kind === 'interview'
    && /^\/java\/j\d+\?stage=interview$/.test(document.route)));
  assert.equal(docs.filter((document) => document.id.startsWith('java:lab:')).length,
    JSON.parse(read('public/generated/java-course/labs.json')).labs.length);
  assert.equal(docs.filter((document) => document.id.startsWith('java:project:')).length,
    JSON.parse(read('public/generated/java-course/projects.json')).projects.length);
  const assessments = JSON.parse(read('public/generated/java-course/assessments.json')).sets;
  assert.equal(docs.filter((document) => document.id.startsWith('java:assessment:')).length,
    assessments.reduce((total, set) => total + (set.questions ?? []).length, 0));
  assert.ok(docs.filter((document) => document.id.startsWith('java:assessment:')).every((document) =>
    /^\/java\/j\d+\?tab=test$/.test(document.route)
    && document.type === 'checkpoint'
    && document.sourceRef.startsWith('public/generated/java-course/assessments.json#sets[')));
  assert.equal(docs.filter((document) => document.id.startsWith('java:final:')).length,
    (course.final?.questions ?? []).length);

  const hits = retrieveKnowledge(index, 'Java interface default method', { course: 'java-programming' }, 25);
  assert.ok(hits.some(({ document }) => document.course === 'java-programming' && document.kind === 'concept'),
    'a Java concept ask must retrieve a Java Learn record');
});

test('C modules, interview bank, labs, projects and checkpoints are indexed on the module route', async () => {
  const index = await buildAiIndex();
  const course = JSON.parse(read('public/generated/c-course/course.json'));
  const docs = index.documents.filter((document) => document.course === 'c-programming');
  const learn = docs.filter((document) => document.id.endsWith(':learn'));
  assert.equal(learn.length, course.modules.length, 'one Learn record per C module');
  for (const [at, module] of course.modules.entries()) {
    const document = learn.find((item) => item.id === `c:${module.id}:learn`);
    assert.ok(document, `c:${module.id}:learn must exist`);
    assert.equal(document.kind, 'concept');
    assert.equal(document.type, undefined);
    assert.equal(document.route, `/c-programming/${module.id}`);
    assert.equal(document.sourceRef, `public/generated/c-course/course.json#modules[${at}]`);
    assert.equal(document.chapterTitle, module.title);
    assert.equal(document.courseTitle, course.course.title);
    assert.ok(document.body.length > 100);
  }
  const interviewBank = JSON.parse(read('public/generated/c-course/interview.json')).questions;
  const interviewDocs = docs.filter((document) => document.id.startsWith('c:interview:'));
  assert.equal(interviewDocs.length, interviewBank.length);
  assert.ok(interviewDocs.every((document) => document.kind === 'interview'
    && document.route.startsWith('/c-programming/')
    && document.sourceRef.startsWith('public/generated/c-course/interview.json#questions[')));
  const labs = JSON.parse(read('public/generated/c-course/labs.json')).labs;
  const labDocs = docs.filter((document) => document.id.startsWith('c:lab:'));
  assert.equal(labDocs.length, labs.length);
  assert.ok(labDocs.every((document) => document.route.includes('?lab=')
    && document.sourceRef.startsWith('public/generated/c-course/labs.json#labs[')));
  assert.equal(docs.filter((document) => document.id.startsWith('c:project:')).length,
    JSON.parse(read('public/generated/c-course/projects.json')).projects.length);
  const assessments = JSON.parse(read('public/generated/c-course/assessments.json')).sets;
  const checkpointDocs = docs.filter((document) => document.id.startsWith('c:assessment:'));
  assert.equal(checkpointDocs.length,
    assessments.reduce((total, set) => total + (set.questions ?? []).length, 0));
  assert.ok(checkpointDocs.every((document) => /^\/c-programming\/c\d+\?tab=test$/.test(document.route)
    && document.type === 'checkpoint'));

  const hits = retrieveKnowledge(index, 'C pointer dereference', { course: 'c-programming' }, 25);
  assert.ok(hits.some(({ document }) => document.course === 'c-programming' && document.kind === 'concept'),
    'a C concept ask must retrieve a C Learn record');
});

test('every SQL Masterclass topic and its six banks are indexed under the module route', async () => {
  const index = await buildAiIndex();
  const course = JSON.parse(read('public/generated/sql-masterclass/index.json'));
  const docs = index.documents.filter((document) => document.course === 'sql-masterclass');
  const sum = (pick) => course.modules.reduce((total, module) => total + pick(module).length, 0);
  const topics = docs.filter((document) => document.id.includes(':topic:'));
  assert.equal(topics.length, sum((module) => module.topics ?? []), 'every published SQL topic must be indexed');
  assert.ok(topics.every((document) =>
    document.kind === 'concept'
    && document.type === undefined
    && /^\/course\/sql\?module=sql\d+&bank=learn&level=simple&example=/.test(document.route)
    && document.sourceRef.startsWith('public/generated/sql-masterclass/index.json#modules[')
    && document.sourceRef.includes('.topics[')),
  'a SQL topic must cite the module, the exact topic and the example it opens');
  const banks = { learn: 'learn', interview: 'interview', labs: 'lab', logic: 'logic', debug: 'debug', revision: 'revision' };
  for (const [bank, idPart] of Object.entries(banks)) {
    const bankDocs = docs.filter((document) => document.id.includes(`:${idPart}:`));
    assert.equal(bankDocs.length, sum((module) => module.banks?.[bank] ?? []),
      `every SQL ${bank} item must be indexed`);
    assert.ok(bankDocs.every((document) =>
      document.route.endsWith(`&bank=${bank}&level=simple`)
      && document.sourceRef.startsWith('public/generated/sql-masterclass/index.json#modules[')
      && document.sourceRef.includes(`.banks.${bank}[`)),
    `a SQL ${bank} item must cite its bank record and open that bank`);
  }
  assert.ok(docs.every((document) => document.courseTitle === course.course.title
    && document.chapterTitle && document.chapter != null),
  'every SQL record must carry its course and module chapter');

  const hits = retrieveKnowledge(index, 'recursive CTE', { course: 'sql-masterclass' }, 25);
  const top = hits.map(({ document }) => document)
    .find((document) => document.course === 'sql-masterclass' && document.kind === 'concept');
  assert.ok(top, 'a SQL concept ask must retrieve a SQL topic record');
  assert.match(top.route, /^\/course\/sql\?module=sql\d+&bank=learn&level=simple/);
});
