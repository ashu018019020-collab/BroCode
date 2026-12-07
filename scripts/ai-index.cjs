#!/usr/bin/env node
/**
 * npm run ai:index | ai:index:write
 *
 * Builds the assistant's compact, local retrieval corpus from published curriculum data. The
 * output is replaceable derived data: no source file is edited, and removed source records vanish
 * from the next generated index without touching learner progress or authored content.
 */
'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const zlib = require('zlib');

const ROOT = path.join(__dirname, '..');
const GENERATED = path.join(ROOT, 'public', 'generated');
const OUT_DIR = path.join(GENERATED, 'ai');
const OUT_PATH = path.join(OUT_DIR, 'knowledge.json.gz');
const LEGACY_OUT_PATH = path.join(OUT_DIR, 'knowledge.json');
const STOP = new Set([
  'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'of', 'and', 'or', 'to', 'in', 'on',
  'for', 'with', 'as', 'at', 'by', 'it', 'its', 'this', 'that', 'from', 'we', 'you', 'your',
  'ka', 'ki', 'ke', 'hai', 'hain', 'aur', 'ek', 'me', 'mein', 'se', 'par', 'ko',
]);

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const textOf = (...values) => values
  .flat(Infinity)
  .filter((value) => typeof value === 'string' || typeof value === 'number')
  .map(String)
  .filter((value) => value.trim())
  .join('\n');
/**
 * Bilingual fields are `{ en, hi }` records; the retrieval corpus stores ONE plain string per
 * document so answer composition never prints "[object Object]". The English side is the
 * canonical identity — the assistant's per-language display layer resolves it again at render.
 */
const plain = (value) => (value && typeof value === 'object' && 'en' in value
  ? String(value.en ?? '')
  : String(value ?? ''));
const limit = (value, size) => {
  const text = plain(value).trim();
  return text.length > size ? `${text.slice(0, size - 1).trimEnd()}…` : text;
};
const tokens = (text) => (String(text ?? '').toLowerCase().match(/[a-z0-9_]+/g) ?? [])
  .filter((token) => token.length > 1 && !STOP.has(token));

/**
 * A document field is a string, an array of strings, a number or absent — NOTHING else.
 *
 * The corpus is declared that way (`KnowledgeDocument`), retrieval tokenizes `title`, `courseTitle`
 * and `body` as strings, and answer composition prints them. An `{ en, hi }` map that reaches here
 * therefore does not throw: it either stringifies to "[object Object]" on a learner's screen or
 * silently poisons the inverted index. Failing the BUILD is the only safe place to catch it, because
 * a type error here cannot be seen by `tsc` — `scripts/*.cjs` is plain JavaScript reading JSON.
 */
function assertPlainStrings(doc) {
  for (const [field, value] of Object.entries(doc)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' || typeof value === 'number') continue;
    if (Array.isArray(value) && value.every((item) => typeof item === 'string')) continue;
    throw new Error(
      `AI document ${doc.id}: "${field}" must be a plain string, got ${JSON.stringify(value)}. `
      + 'Resolve the authored { en, hi } field with plain() where the source is read.',
    );
  }
}

async function buildAiIndex() {
  const sectionsPath = path.join(GENERATED, 'curriculum', 'sections.json');
  const extrasPath = path.join(GENERATED, 'curriculum', 'extras.json');
  const questionsDir = path.join(GENERATED, 'questions');
  const playbookPath = path.join(GENERATED, 'playbook', 'items.json');
  const playbookManifestPath = path.join(GENERATED, 'playbook', 'manifest.json');
  const coursesIndexPath = path.join(GENERATED, 'courses', 'index.json');
  const tracksIndexPath = path.join(GENERATED, 'tracks', 'index.json');
  const notebookManifestPath = path.join(ROOT, 'public', 'notebooks', 'manifest.json');
  const numpyCoursePath = path.join(GENERATED, 'numpy-course', 'index.json');
  const mlCoursePath = path.join(GENERATED, 'ml-course', 'index.json');
  /**
   * Courses that publish the NumPy-shaped artifact (`modules[].sections` with the ten learning
   * sections). Only NumPy and ML had a pass of their own, so the tutor could cite a curriculum lesson
   * but not the standalone course page a learner was actually reading.
   */
  const SECTION_COURSES = [
    { dir: 'pandas-course', slug: 'pandas-mastery', prefix: 'pandas', route: '/pandas', source: 'Pandas Mastery course' },
    { dir: 'cpp-course', slug: 'cpp-mastery', prefix: 'cpp', route: '/cpp', source: 'C++ Mastery course' },
    { dir: 'html-course', slug: 'html-mastery', prefix: 'html', route: '/html', source: 'HTML Mastery course' },
    { dir: 'css-course', slug: 'css-mastery', prefix: 'css', route: '/css', source: 'CSS Mastery course' },
    { dir: 'nlp-course', slug: 'nlp', prefix: 'nlp', route: '/nlp', source: 'Natural Language Processing course' },
    { dir: 'dsa-course', slug: 'dsa', prefix: 'dsa', route: '/dsa', source: 'Data Structures & Algorithms course' },
    { dir: 'os-course', slug: 'os', prefix: 'os', route: '/os', source: 'Operating Systems course' },
  ].map((course) => ({ ...course, path: path.join(GENERATED, course.dir, 'index.json') }));
  /**
   * Java and C publish their lessons in `course.json` and their banks in sibling files; SQL publishes
   * topics + six banks per module in one artifact. Their pages take a module PATH or a course query,
   * not the `/numpy?module=&section=` shape, so each pass names the route that actually opens it.
   */
  const javaCoursePath = path.join(GENERATED, 'java-course', 'course.json');
  const javaBankPaths = {
    coding: path.join(GENERATED, 'java-course', 'coding.json'),
    debugging: path.join(GENERATED, 'java-course', 'debugging.json'),
    interview: path.join(GENERATED, 'java-course', 'interview.json'),
    labs: path.join(GENERATED, 'java-course', 'labs.json'),
    projects: path.join(GENERATED, 'java-course', 'projects.json'),
    assessments: path.join(GENERATED, 'java-course', 'assessments.json'),
  };
  const cCoursePath = path.join(GENERATED, 'c-course', 'course.json');
  const cBankPaths = {
    interview: path.join(GENERATED, 'c-course', 'interview.json'),
    labs: path.join(GENERATED, 'c-course', 'labs.json'),
    projects: path.join(GENERATED, 'c-course', 'projects.json'),
    assessments: path.join(GENERATED, 'c-course', 'assessments.json'),
  };
  const sqlCoursePath = path.join(GENERATED, 'sql-masterclass', 'index.json');
  const inputPaths = [
    sectionsPath, extrasPath, playbookPath, playbookManifestPath, coursesIndexPath, tracksIndexPath,
    notebookManifestPath, numpyCoursePath, mlCoursePath,
    ...SECTION_COURSES.map((course) => course.path),
    javaCoursePath, ...Object.values(javaBankPaths),
    cCoursePath, ...Object.values(cBankPaths),
    sqlCoursePath,
  ];
  const sectionsRaw = readJson(sectionsPath);
  const sections = Array.isArray(sectionsRaw) ? sectionsRaw : sectionsRaw.sections;
  const extras = readJson(extrasPath);
  const courseIndex = readJson(coursesIndexPath);
  const trackIndex = readJson(tracksIndexPath);
  const playbook = readJson(playbookPath);
  const playbookManifest = readJson(playbookManifestPath);
  const notebookManifest = readJson(notebookManifestPath);
  const numpyCourse = readJson(numpyCoursePath);
  const mlCourse = readJson(mlCoursePath);
  const sectionCourses = SECTION_COURSES.map((course) => ({ ...course, data: readJson(course.path) }));
  const javaCourse = readJson(javaCoursePath);
  const javaBanks = {
    coding: readJson(javaBankPaths.coding).questions ?? [],
    debugging: readJson(javaBankPaths.debugging).challenges ?? [],
    interview: readJson(javaBankPaths.interview).questions ?? [],
    labs: readJson(javaBankPaths.labs).labs ?? [],
    projects: readJson(javaBankPaths.projects).projects ?? [],
    assessments: readJson(javaBankPaths.assessments).sets ?? [],
  };
  const cCourse = readJson(cCoursePath);
  const cBanks = {
    interview: readJson(cBankPaths.interview).questions ?? [],
    labs: readJson(cBankPaths.labs).labs ?? [],
    projects: readJson(cBankPaths.projects).projects ?? [],
    assessments: readJson(cBankPaths.assessments).sets ?? [],
  };
  const sqlCourse = readJson(sqlCoursePath);

  const [roadmap, career] = await Promise.all([
    import(pathToFileURL(path.join(ROOT, 'src', 'core', 'learning', 'roadmap.ts')).href),
    import(pathToFileURL(path.join(ROOT, 'src', 'core', 'learning', 'career.ts')).href),
  ]);

  const sectionMap = new Map(sections.map((section) => [section.id, section]));

  /**
   * THE authored→plain boundary. `content/courses/courses.json` carries an `{ en, hi }` map for a
   * course name; `plain()` is applied HERE, once, and every relation below stores a SLUG rather than
   * the raw course record. That is deliberate: passing the record around let five call sites read
   * `.name` directly and only one of them wrap it, so 15,265 documents carried an `{ en, hi }` object
   * in a field the corpus declares as a plain string (`KnowledgeDocument.courseTitle`) — which then
   * stringified as "[object Object]" in the assistant's context line. One boundary, no per-caller
   * memory: a caller cannot forget a conversion it was never asked to perform.
   */
  const courseTitleBySlug = new Map();
  for (const course of courseIndex.courses ?? []) courseTitleBySlug.set(course.slug, plain(course.name));
  // NumPy Mastery and the ML course publish their own artifacts rather than `courses/index.json`
  // entries; their documents still need the canonical title every other course-tagged document carries.
  if (numpyCourse?.course?.title) courseTitleBySlug.set('numpy-mastery', plain(numpyCourse.course.title));
  if (mlCourse?.course?.title) courseTitleBySlug.set('ml-mastery', plain(mlCourse.course.title));
  for (const course of sectionCourses) {
    if (course.data?.course?.title) courseTitleBySlug.set(course.slug, plain(course.data.course.title));
  }
  if (javaCourse?.course?.title) courseTitleBySlug.set('java-programming', plain(javaCourse.course.title));
  if (cCourse?.course?.title) courseTitleBySlug.set('c-programming', plain(cCourse.course.title));
  if (sqlCourse?.course?.title) courseTitleBySlug.set('sql-masterclass', plain(sqlCourse.course.title));
  const nameOfCourse = (slug) => courseTitleBySlug.get(slug) ?? '';

  const courseBySection = new Map();
  const courseByStep = new Map();
  const courseSteps = [];
  for (const course of courseIndex.courses ?? []) {
    const steps = (course.steps ?? []).map((number) => {
      const step = roadmap.STEPS.find((entry) => entry.no === number);
      const info = { number, title: step?.title ?? `Step ${number}`, route: `/course/${course.slug}/${number}` };
      courseByStep.set(number, { ...info, course: course.slug });
      courseSteps.push({ ...info, course: course.slug });
      return info;
    });
    for (const [sectionId, chapter] of Object.entries(course.sections ?? {})) {
      if (courseBySection.has(sectionId)) throw new Error(`Section ${sectionId} is assigned to multiple courses`);
      courseBySection.set(sectionId, { course: course.slug, chapter });
    }
    course.steps = steps;
  }

  const docs = [];
  const docIds = new Set();
  const sourceFiles = new Set(inputPaths);
  const add = (record) => {
    if (!record.id || docIds.has(record.id)) throw new Error(`Missing or duplicate AI document id: ${record.id}`);
    const relation = record.sectionId ? courseBySection.get(record.sectionId) : undefined;
    const route = record.route ?? (record.sectionId
      ? `/lesson/${record.sectionId}/${record.routeStage ?? 'learn'}`
      : '/courses');
    const doc = {
      id: record.id,
      kind: record.kind,
      title: limit(record.title, 500),
      ...(record.sectionId ? { sectionId: record.sectionId } : {}),
      ...(record.sectionTitle ? { sectionTitle: limit(record.sectionTitle, 180) } : {}),
      ...(record.type ? { type: record.type } : {}),
      ...(record.difficulty ? { difficulty: record.difficulty } : {}),
      // `courseTitle` is DERIVED from the slug, never copied from the caller, so every document that
      // names a course names it with the same canonical string. `chapterTitle`/`sectionTitle` come
      // from the roadmap and the section list, which are plain English today — a bilingual one would
      // have to pass `plain()` at ITS reading site, and `assertPlainStrings` below fails the build if
      // that is ever forgotten rather than letting "[object Object]" reach a learner.
      ...(relation ? {
        course: relation.course,
        courseTitle: nameOfCourse(relation.course),
        chapter: relation.chapter,
        chapterTitle: courseByStep.get(relation.chapter)?.title ?? '',
      } : record.course ? {
        course: record.course,
        ...(nameOfCourse(record.course) ? { courseTitle: nameOfCourse(record.course) } : {}),
        // A module numbered 0 is a real chapter (the SQL Masterclass starts at `no: 0`), so the
        // presence test is `!= null` rather than truthiness — `chapter: 0` used to disappear here.
        ...(record.chapter != null ? { chapter: record.chapter } : {}),
        ...(record.chapterTitle ? { chapterTitle: limit(record.chapterTitle, 180) } : {}),
      } : {}),
      route,
      source: limit(record.source, 220),
      sourceRef: limit(record.sourceRef, 320),
      ...(record.tags?.length ? { tags: record.tags.map((tag) => limit(tag, 80)).filter(Boolean) } : {}),
      ...(record.answer ? { answer: limit(record.answer, 2400) } : {}),
      ...(record.explanation ? { explanation: limit(record.explanation, 1200) } : {}),
      ...(record.body ? { body: limit(record.body, 5000) } : {}),
    };
    assertPlainStrings(doc);
    docIds.add(doc.id);
    docs.push(doc);
  };

  for (const section of sections) {
    const base = {
      sectionId: section.id,
      sectionTitle: section.title,
    };
    for (const [index, concept] of (section.learn?.concepts ?? []).entries()) {
      const guide = concept.guide;
      const guideText = guide ? textOf(
        guide.what, guide.why, guide.whereUsed, guide.prereqs, guide.howItWorks, guide.syntax,
        guide.examples?.map((item) => [item.code, item.output, item.explain]),
        guide.howToCode?.map((item) => [item.step, item.detail, item.code]),
        guide.commonMistakes, guide.bestPractices, guide.realWorld,
        guide.practice?.map((item) => item.text),
        guide.interview?.map((item) => [item.q, item.a]),
        guide.miniChallenge, guide.debugTask, guide.related, guide.revision, guide.interviewTip,
      ) : '';
      add({
        ...base, id: `lesson:${section.id}:concept:${index}`, kind: 'concept',
        title: concept.title, body: textOf(concept.body, concept.tip, concept.code, concept.output, guideText),
        route: `/lesson/${section.id}/learn`, routeStage: 'learn',
        source: concept.authoredTopic ? 'Authored concept guide' : 'Curriculum lesson',
        sourceRef: `public/generated/curriculum/sections.json#${section.id}.learn.concepts[${index}]`,
      });
    }
    for (const [index, practice] of (section.learn?.practice ?? []).entries()) {
      add({
        ...base, id: `lesson:${section.id}:practice:${index}`, kind: 'practice',
        type: 'practice', difficulty: practice.difficulty, title: practice.text, body: practice.text,
        route: `/lesson/${section.id}/practice`, routeStage: 'practice',
        source: 'Curriculum lesson practice',
        sourceRef: `public/generated/curriculum/sections.json#${section.id}.learn.practice[${index}]`,
      });
    }
    if (section.learn?.recap) add({
      ...base, id: `lesson:${section.id}:recap`, kind: 'recap',
      title: `${section.title} recap`, body: textOf(section.learn.recap, section.learn.remember),
      route: `/lesson/${section.id}/learn`, source: 'Curriculum recap',
      sourceRef: `public/generated/curriculum/sections.json#${section.id}.learn.recap`,
    });
    for (const [index, item] of (section.interview ?? []).entries()) add({
      ...base, id: `lesson:${section.id}:interview:${index}`, kind: 'interview',
      type: 'interview', title: item.q, answer: item.a, explanation: textOf(item.tip, item.fu),
      route: `/lesson/${section.id}/interview`, routeStage: 'interview',
      source: 'Curriculum interview question',
      sourceRef: `public/generated/curriculum/sections.json#${section.id}.interview[${index}]`,
    });
    for (const [index, item] of (section.coding ?? []).entries()) if (item.text || item.solution) add({
      ...base, id: `lesson:${section.id}:coding:${index}`, kind: item.difficulty === 'debug' ? 'debug' : 'coding',
      type: item.difficulty === 'debug' ? 'debug' : 'coding', difficulty: item.difficulty,
      title: item.text, answer: item.solution, explanation: item.check,
      route: `/lesson/${section.id}/${item.difficulty === 'debug' ? 'debug' : 'coding'}`,
      routeStage: item.difficulty === 'debug' ? 'debug' : 'coding',
      source: 'Curriculum coding task',
      sourceRef: `public/generated/curriculum/sections.json#${section.id}.coding[${index}]`,
    });
    for (const [index, item] of (section.logic ?? []).entries()) add({
      ...base, id: `lesson:${section.id}:logic:${index}`, kind: 'logic',
      type: 'logic', title: item.text, answer: item.answer, explanation: item.kind,
      route: `/lesson/${section.id}/logic`, routeStage: 'logic',
      source: 'Curriculum logic question',
      sourceRef: `public/generated/curriculum/sections.json#${section.id}.logic[${index}]`,
    });
    for (const [index, item] of (section.solved ?? []).entries()) add({
      ...base, id: `lesson:${section.id}:solved:${index}`, kind: 'solved',
      type: 'solved', difficulty: item.difficulty, title: item.text, answer: item.solution,
      explanation: item.result, route: `/lesson/${section.id}/solved`, routeStage: 'solved',
      source: 'Curriculum solved example',
      sourceRef: `public/generated/curriculum/sections.json#${section.id}.solved[${index}]`,
    });
    if (section.mini?.name) add({
      ...base, id: `lesson:${section.id}:mini-project`, kind: 'project',
      title: section.mini.name, body: textOf(
        section.mini.what, section.mini.use, section.mini.architecture, section.mini.files,
        section.mini.buildTarget, section.mini.output, section.mini.code, section.mini.explanation,
        section.mini.interview, section.mini.edgeCases,
      ),
      route: `/lesson/${section.id}/mini`, source: 'Curriculum mini project',
      sourceRef: `public/generated/curriculum/sections.json#${section.id}.mini`,
    });
    for (const [index, item] of (section.projectLab ?? []).entries()) add({
      ...base, id: `lesson:${section.id}:project:${index}`, kind: 'project',
      type: 'project', difficulty: item.tier, title: item.name,
      body: textOf(item.what, item.use, item.architecture, item.files, item.buildTarget, item.code,
        item.defense, item.debugCue, item.followUp),
      route: `/lesson/${section.id}/project`, routeStage: 'project',
      source: 'Curriculum project lab',
      sourceRef: `public/generated/curriculum/sections.json#${section.id}.projectLab[${index}]`,
    });
    for (const [index, item] of (section.checkpoint ?? []).entries()) add({
      ...base, id: `lesson:${section.id}:checkpoint:${index}`, kind: 'checkpoint',
      type: 'checkpoint', title: item.q, answer: item.key,
      route: `/lesson/${section.id}/checkpoint`, routeStage: 'checkpoint',
      source: 'Curriculum checkpoint',
      sourceRef: `public/generated/curriculum/sections.json#${section.id}.checkpoint[${index}]`,
    });

    const topic = section.topic;
    if (topic) {
      const topicBody = textOf(
        topic.intro, topic.theory, topic.syntax,
        topic.examples?.map((item) => [item.code, item.output, item.explain]),
        topic.realWorld,
        Object.values(topic.practice ?? {}).flat().map((item) => [item.q, item.a, item.explain, item.code, item.tip]),
        topic.coding?.map((item) => [item.question, item.build, item.hint, item.solution, item.explanation, item.better, item.followUp]),
        topic.debugging?.map((item) => [item.broken, item.error, item.why, item.fix, item.correct, item.lesson]),
        topic.challenges?.map((item) => [item.kind, item.prompt, item.hint, item.deliverable]),
        topic.projects?.map((item) => [item.name, item.problem, item.objective, item.features, item.steps, item.code, item.explanation, item.interview, item.resume]),
        Object.values(topic.projectQuestions ?? {}),
        topic.interview?.map((item) => [item.q, item.a, item.tip]),
        topic.interviewTasks?.map((item) => [item.q, item.a, item.deliverable]),
        topic.revision,
      );
      if (topicBody) add({
        ...base, id: `lesson:${section.id}:authored-topic-pack`, kind: 'topic-pack',
        title: `${section.title} authored topic guide`, body: topicBody,
        route: `/lesson/${section.id}/learn`, source: 'Authored topic pack',
        sourceRef: `public/generated/curriculum/sections.json#${section.id}.topic`,
      });
    }
  }

  const chapters = new Map((playbookManifest.chapters ?? []).map((item) => [String(item.no), item]));
  for (const round of extras.mockInterview ?? []) {
    for (const [index, question] of (round.questions ?? []).entries()) add({
      id: `mock:${round.round}:${index}`, kind: 'interview', type: 'interview',
      title: question.q, answer: question.a,
      route: '/mock-interviews', source: `Mock Interview · round ${round.round}`,
      sourceRef: `public/generated/curriculum/extras.json#mockInterview[${round.round}].questions[${index}]`,
    });
  }
  for (const [index, question] of (extras.intensive ?? []).entries()) add({
    id: `intensive:${index}`, kind: 'interview', type: 'interview',
    title: question.q, answer: question.a,
    route: '/final-assessment', source: 'Intensive interview set',
    sourceRef: `public/generated/curriculum/extras.json#intensive[${index}]`,
  });

  /**
   * The NumPy Mastery course ships as ONE generated artifact (`numpy-course/index.json`), not as
   * curriculum sections, so without this pass the tutor could not cite a single NumPy record. Every
   * published entry becomes a document with a traceable sourceRef and the page route that opens it;
   * the Learn topic's Hinglish and professional halves travel in the body so a Hinglish question
   * retrieves the same record. Ids are namespaced (`numpy:`) to stay unique beside the curriculum.
   */
  const NUMPY_KIND = {
    learn: 'concept', interview: 'interview', coding: 'coding', logic: 'logic', debug: 'debug',
    practice: 'practice', miniProject: 'project', projectLab: 'project', defense: 'defense',
    checkpoint: 'checkpoint',
  };
  for (const module of numpyCourse.modules ?? []) {
    for (const [sectionKey, entries] of Object.entries(module.sections ?? {})) {
      for (const [index, entry] of (entries ?? []).entries()) {
        const title = entry.title ?? entry.q ?? entry.task ?? entry.statement;
        if (!title) continue;
        const body = textOf(
          entry.body, entry.simple, entry.pro, entry.task, entry.statement, entry.code, entry.output,
          entry.expected, entry.error, entry.fix, entry.steps, entry.rubric, entry.options,
          entry.followUps?.map((item) => [item.q, item.a]), entry.solution, entry.hint,
        );
        add({
          id: `numpy:${module.id}:${sectionKey}:${index}`,
          kind: NUMPY_KIND[sectionKey] ?? 'concept',
          type: sectionKey,
          difficulty: entry.difficulty,
          title,
          answer: entry.answer,
          body,
          course: 'numpy-mastery',
          chapterTitle: module.title,
          route: `/numpy?module=${encodeURIComponent(module.id)}&section=${encodeURIComponent(sectionKey)}`,
          source: 'NumPy Mastery course',
          sourceRef: `public/generated/numpy-course/index.json#modules[${module.id}].sections.${sectionKey}[${index}]`,
        });
      }
    }
  }

  /**
   * Machine Learning — Zero to Professional is the second self-contained course artifact. Like the
   * NumPy pass above, every published record gets an exact `ml-course/index.json#modules[...]`
   * sourceRef and a route that opens its module/section, so an answer can never cite the course as
   * a whole when it used one specific lesson. The id namespace (`ml:`) keeps these records distinct
   * from curriculum sections, question-bank items and NumPy's own `numpy:` namespace.
   */
  const ML_KIND = {
    learn: 'concept', interview: 'interview', coding: 'coding', logic: 'logic', debug: 'debug',
    practice: 'practice', miniProject: 'project', projectLab: 'project', defense: 'defense',
    checkpoint: 'checkpoint',
  };
  for (const module of mlCourse.modules ?? []) {
    for (const [sectionKey, entries] of Object.entries(module.sections ?? {})) {
      for (const [index, entry] of (entries ?? []).entries()) {
        const title = entry.title ?? entry.q ?? entry.task ?? entry.statement;
        if (!title) continue;
        const body = textOf(
          entry.body, entry.realWorld, entry.simple, entry.pro, entry.task, entry.statement,
          entry.code, entry.output, entry.expected, entry.error, entry.fix, entry.steps,
          entry.why, entry.rubric, entry.options, entry.solution, entry.hint,
        );
        add({
          id: `ml:${module.id}:${sectionKey}:${index}`,
          kind: ML_KIND[sectionKey] ?? 'concept',
          type: sectionKey,
          difficulty: entry.difficulty,
          title,
          answer: entry.answer,
          body,
          course: 'ml-mastery',
          chapter: module.no,
          chapterTitle: module.title,
          route: `/ml?module=${encodeURIComponent(module.id)}&section=${encodeURIComponent(sectionKey)}`,
          source: 'Machine Learning course',
          sourceRef: `public/generated/ml-course/index.json#modules[${module.id}].sections.${sectionKey}[${index}]`,
        });
      }
    }
  }

  /**
   * The course-level capstone is ONE assessable project, not a module section, so it would otherwise
   * be invisible to the tutor even though the page publishes its brief, milestones and rubric. Each
   * record gets the exact capstone JSON path and the course page route that renders it, so the
   * assistant can cite the rubric row or milestone a learner is actually asking about instead of
   * pointing at the course as a whole. No `type` is set: these are teaching/project records, not
   * assessment items, so retrieval does not demote them below the course's generated quizzes.
   */
  if (mlCourse.capstone) {
    const capstone = mlCourse.capstone;
    const capstoneChapter = mlCourse.modules?.find((module) => module.no === 27)?.title
      ?? 'Responsible AI, Capstone and Professional Readiness';
    const provenance = {
      course: 'ml-mastery',
      chapter: 27,
      chapterTitle: capstoneChapter,
      route: '/ml',
    };
    add({
      ...provenance,
      id: 'ml:capstone',
      kind: 'project',
      title: capstone.title,
      body: textOf(
        capstone.brief, capstone.dataset,
        capstone.tiers?.map((tier) => [tier.name, tier.goal, tier.requirements, tier.deliverables, tier.stretch]),
        capstone.starter?.code, capstone.starter?.output,
        capstone.assessment?.pass, capstone.assessment?.excellent,
      ),
      source: 'Machine Learning capstone',
      sourceRef: 'public/generated/ml-course/index.json#capstone',
      tags: ['ml', 'capstone', 'project'],
    });
    for (const [index, milestone] of (capstone.milestones ?? []).entries()) {
      add({
        ...provenance,
        id: `ml:capstone:milestone:${index}`,
        kind: 'project',
        title: `Capstone project milestone ${index + 1}: ${milestone.title}`,
        body: milestone.detail,
        source: 'Machine Learning capstone project · milestone',
        sourceRef: `public/generated/ml-course/index.json#capstone.milestones[${index}]`,
        tags: ['ml', 'capstone', 'project', 'milestone', 'milestones'],
      });
    }
    for (const [index, row] of (capstone.rubric ?? []).entries()) {
      add({
        ...provenance,
        id: `ml:capstone:rubric:${index}`,
        kind: 'project',
        title: `Capstone project rubric · ${row.criterion}`,
        body: `Weight ${row.weight}/100. Evidence required: ${row.evidence}`,
        source: 'Machine Learning capstone project · assessment rubric',
        sourceRef: `public/generated/ml-course/index.json#capstone.rubric[${index}]`,
        tags: [`weight:${row.weight}`, 'ml', 'capstone', 'project', 'rubric', 'rubrics'],
      });
    }
  }

  /** A multiple-choice answer is stored as the correct option's index in the Java/C banks. */
  const mcqAnswer = (item) => (Array.isArray(item?.options) && typeof item.answer === 'number'
    ? item.options[item.answer]
    : item?.answer);

  /**
   * Pandas Mastery, C++ Mastery, HTML Mastery and CSS Mastery ship the NumPy-shaped artifact: one
   * `modules[].sections` map with the same ten section keys. They get the same treatment as NumPy so
   * every published entry is a document with an exact sourceRef and the query-string route its page
   * opens. `type` is deliberately omitted on Learn records: `isAssessmentItem` demotes a document
   * that carries any `type`, and a Learn passage is the teaching material, not a quiz.
   */
  const COURSE_SECTION_KIND = {
    learn: 'concept', interview: 'interview', coding: 'coding', logic: 'logic', debug: 'debug',
    practice: 'practice', miniProject: 'project', projectLab: 'project', defense: 'defense',
    checkpoint: 'checkpoint',
  };
  for (const course of sectionCourses) {
    for (const [moduleIndex, module] of (course.data.modules ?? []).entries()) {
      for (const [sectionKey, entries] of Object.entries(module.sections ?? {})) {
        for (const [index, entry] of (entries ?? []).entries()) {
          const title = entry.title ?? entry.q ?? entry.task ?? entry.statement;
          if (!title) continue;
          const body = textOf(
            entry.body, entry.simple, entry.pro, entry.realWorld, entry.task, entry.statement,
            entry.code, entry.output, entry.expected, entry.error, entry.fix, entry.why,
            entry.steps, entry.rubric, entry.options, entry.followUps?.map((item) => [item.q, item.a]),
            entry.solution, entry.hint,
          );
          add({
            id: `${course.prefix}:${module.id}:${sectionKey}:${index}`,
            kind: COURSE_SECTION_KIND[sectionKey] ?? 'concept',
            ...(sectionKey === 'learn' ? {} : { type: sectionKey }),
            difficulty: entry.difficulty,
            title,
            answer: entry.answer,
            body,
            course: course.slug,
            chapter: module.no,
            chapterTitle: module.title,
            route: `${course.route}?module=${encodeURIComponent(module.id)}&section=${encodeURIComponent(sectionKey)}`,
            source: course.source,
            sourceRef: `public/generated/${course.dir}/index.json#modules[${moduleIndex}].sections.${sectionKey}[${index}]`,
          });
        }
      }
    }
  }

  /**
   * Java Programming: `course.json` holds the twenty module lessons, while the coding, debugging,
   * interview, lab, project and assessment banks live beside it. The module page is `/java/:id`, and
   * stages are a query on that path, so a citation opens the module the learner was reading (or the
   * exact lab/bank view when the route supports one).
   */
  const javaModuleById = new Map((javaCourse.modules ?? []).map((module) => [module.id, module]));
  const javaLessonBody = (module) => textOf(
    module.goal, module.prereqs, module.objectives, module.definition, module.explain,
    module.hinglish, module.analogy, module.why,
    module.syntax?.map((item) => [item.code, item.note]),
    module.topics?.map((item) => [item.title, item.body]),
    module.examples?.map((item) => [item.title, item.code, item.output, item.lines, item.explain]),
    module.mistakes?.map((item) => [item.wrong, item.right, item.why]),
    module.debug ? textOf(module.debug.brief, module.debug.code, module.debug.expected, module.debug.error, module.debug.hints, module.debug.fix) : '',
    module.best, module.tip, module.revision,
  );
  for (const [moduleIndex, module] of (javaCourse.modules ?? []).entries()) {
    const route = `/java/${encodeURIComponent(module.id)}`;
    const base = {
      course: 'java-programming', chapter: module.no, chapterTitle: module.title,
      source: 'Java Programming course',
    };
    add({
      ...base, id: `java:${module.id}:learn`, kind: 'concept', title: module.title,
      body: javaLessonBody(module), difficulty: module.level, route,
      sourceRef: `public/generated/java-course/course.json#modules[${moduleIndex}]`,
    });
    for (const [index, item] of (module.practice ?? []).entries()) add({
      ...base, id: `java:${module.id}:practice:${index}`, kind: 'practice', type: 'practice',
      title: item.title ?? item.prompt, body: textOf(item.prompt, item.hint, item.starter, item.solution),
      difficulty: item.level ?? module.level, route,
      sourceRef: `public/generated/java-course/course.json#modules[${moduleIndex}].practice[${index}]`,
    });
    for (const [index, item] of (module.mcqs ?? []).entries()) add({
      ...base, id: `java:${module.id}:mcq:${index}`, kind: 'question', type: 'mcq',
      title: item.q, answer: mcqAnswer(item), explanation: item.explain, body: item.options,
      difficulty: module.level, route,
      sourceRef: `public/generated/java-course/course.json#modules[${moduleIndex}].mcqs[${index}]`,
    });
    for (const [index, item] of (module.interview ?? []).entries()) add({
      ...base, id: `java:${module.id}:interview:${index}`, kind: 'interview', type: 'interview',
      title: item.q, answer: item.a, explanation: textOf(item.followUp, item.tip),
      difficulty: module.level, route: `${route}?stage=interview`,
      sourceRef: `public/generated/java-course/course.json#modules[${moduleIndex}].interview[${index}]`,
    });
    if (module.lab?.title) add({
      ...base, id: `java:${module.id}:lab`, kind: 'project', type: 'lab', title: module.lab.title,
      body: textOf(module.lab.brief, module.lab.starter, module.lab.solution, module.lab.expected, module.lab.hints),
      difficulty: module.lab.level ?? module.level, route: `${route}?stage=mini`,
      sourceRef: `public/generated/java-course/course.json#modules[${moduleIndex}].lab`,
    });
    if (module.checkpoint?.title) add({
      ...base, id: `java:${module.id}:checkpoint`, kind: 'checkpoint', title: module.checkpoint.title,
      body: module.checkpoint.checks, route: `${route}?stage=checkpoint`,
      sourceRef: `public/generated/java-course/course.json#modules[${moduleIndex}].checkpoint`,
    });
  }
  for (const [index, item] of javaBanks.coding.entries()) add({
    id: `java:coding:${item.id ?? index}`, kind: 'coding', type: 'coding', difficulty: item.level,
    title: item.title ?? item.statement, answer: item.solution,
    body: textOf(item.statement, item.input, item.output, item.constraints,
      item.examples?.map((example) => [example.input, example.output, example.explain]),
      item.starter, item.hints, item.mistakes, item.time, item.space),
    course: 'java-programming',
    chapter: javaModuleById.get(item.module)?.no, chapterTitle: javaModuleById.get(item.module)?.title,
    route: `/java/${encodeURIComponent(item.module)}?stage=coding`,
    source: 'Java Programming course · coding bank',
    sourceRef: `public/generated/java-course/coding.json#questions[${index}]`,
    tags: [item.topic].filter(Boolean),
  });
  for (const [index, item] of javaBanks.debugging.entries()) add({
    id: `java:debugging:${item.id ?? index}`, kind: 'debug', type: 'debug', difficulty: item.level,
    title: item.title, answer: item.fix,
    body: textOf(item.brief, item.category, item.actual, item.error, item.expected, item.code, item.explain, item.hints),
    course: 'java-programming',
    chapter: javaModuleById.get(item.module)?.no, chapterTitle: javaModuleById.get(item.module)?.title,
    route: `/java/${encodeURIComponent(item.module)}?stage=debug`,
    source: 'Java Programming course · debugging bank',
    sourceRef: `public/generated/java-course/debugging.json#challenges[${index}]`,
  });
  for (const [index, item] of javaBanks.interview.entries()) add({
    id: `java:interview:${item.id ?? index}`, kind: 'interview', type: 'interview', difficulty: item.level,
    title: item.q, answer: item.a, explanation: textOf(item.explain, item.example, item.followUp, item.tip, item.code),
    course: 'java-programming',
    chapter: javaModuleById.get(item.module)?.no, chapterTitle: javaModuleById.get(item.module)?.title,
    route: `/java/${encodeURIComponent(item.module)}?stage=interview`,
    source: 'Java Programming course · interview bank',
    sourceRef: `public/generated/java-course/interview.json#questions[${index}]`,
    tags: [item.topic].filter(Boolean),
  });
  for (const [index, item] of javaBanks.labs.entries()) add({
    id: `java:lab:${item.id ?? index}`, kind: 'project', type: 'lab', difficulty: item.level,
    title: item.title, answer: item.solution,
    body: textOf(item.brief, item.objective, item.category, item.starter, item.expected, item.hints),
    course: 'java-programming',
    chapter: javaModuleById.get(item.module)?.no, chapterTitle: javaModuleById.get(item.module)?.title,
    route: `/java/${encodeURIComponent(item.module)}?lab=${encodeURIComponent(item.id ?? '')}`,
    source: 'Java Programming course · lab bank',
    sourceRef: `public/generated/java-course/labs.json#labs[${index}]`,
  });
  for (const [index, item] of javaBanks.projects.entries()) add({
    id: `java:project:${item.id ?? index}`, kind: 'project', difficulty: item.level, title: item.title,
    body: textOf(item.summary, item.useCase, item.architecture, item.starter, item.steps, item.objectives,
      item.prereqs, item.requirements, item.features, item.structure, item.testing, item.errors,
      item.extensions, item.readme),
    course: 'java-programming',
    chapter: javaModuleById.get(item.module)?.no, chapterTitle: javaModuleById.get(item.module)?.title,
    route: `/java/${encodeURIComponent(item.module ?? '')}?stage=project`,
    source: 'Java Programming course · project bank',
    sourceRef: `public/generated/java-course/projects.json#projects[${index}]`,
  });
  for (const set of javaBanks.assessments) {
    for (const [index, item] of (set.questions ?? []).entries()) add({
      id: `java:assessment:${set.id}:${index}`, kind: 'question', type: 'checkpoint',
      title: item.q, answer: mcqAnswer(item), explanation: item.explain, body: item.options,
      course: 'java-programming',
      chapter: javaModuleById.get(set.module)?.no, chapterTitle: javaModuleById.get(set.module)?.title,
      route: `/java/${encodeURIComponent(set.module ?? '')}?tab=test`,
      source: 'Java Programming course · module checkpoint',
      sourceRef: `public/generated/java-course/assessments.json#sets[${set.id}].questions[${index}]`,
    });
  }
  for (const [index, item] of (javaCourse.final?.questions ?? []).entries()) add({
    id: `java:final:${index}`, kind: 'question', type: 'checkpoint', title: item.q,
    answer: mcqAnswer(item), explanation: item.explain, body: item.options,
    course: 'java-programming', route: '/java',
    source: 'Java Programming course · final assessment',
    sourceRef: `public/generated/java-course/course.json#final.questions[${index}]`,
  });

  /**
   * C Programming: one `course.json` carries the twenty lessons, with its interview/lab/project/
   * assessment banks beside it. `/c-programming/:moduleId` renders the whole module, and a lab card
   * deep-links its own exercise, so those citations use `?lab=`.
   */
  const cModuleById = new Map((cCourse.modules ?? []).map((module) => [module.id, module]));
  const cLessonBody = (module) => textOf(
    module.goal, module.prereqs, module.definition, module.explain, module.analogy, module.why,
    module.syntax?.map((item) => [item.code, item.note]),
    module.topics?.map((item) => [item.title, item.body]),
    module.examples?.map((item) => [item.title, item.code, item.output, item.lines, item.explain]),
    module.visual ? textOf(module.visual.title, module.visual.rows) : '',
    module.mistakes?.map((item) => [item.wrong, item.right, item.why]),
    module.debug ? textOf(module.debug.brief, module.debug.code, module.debug.expected, module.debug.error, module.debug.hints, module.debug.fix) : '',
    module.best,
  );
  for (const [moduleIndex, module] of (cCourse.modules ?? []).entries()) {
    const route = `/c-programming/${encodeURIComponent(module.id)}`;
    const base = {
      course: 'c-programming', chapter: module.no, chapterTitle: module.title,
      source: 'C Programming course',
    };
    add({
      ...base, id: `c:${module.id}:learn`, kind: 'concept', title: module.title,
      body: cLessonBody(module), difficulty: module.level, route,
      sourceRef: `public/generated/c-course/course.json#modules[${moduleIndex}]`,
    });
    for (const [index, item] of (module.practice ?? []).entries()) add({
      ...base, id: `c:${module.id}:practice:${index}`, kind: 'practice', type: 'practice',
      title: item.title ?? item.prompt, body: textOf(item.prompt, item.hint, item.starter, item.solution),
      difficulty: item.level ?? module.level, route,
      sourceRef: `public/generated/c-course/course.json#modules[${moduleIndex}].practice[${index}]`,
    });
    for (const [index, item] of (module.mcqs ?? []).entries()) add({
      ...base, id: `c:${module.id}:mcq:${index}`, kind: 'question', type: 'mcq',
      title: item.q, answer: mcqAnswer(item), explanation: item.explain, body: item.options,
      difficulty: module.level, route,
      sourceRef: `public/generated/c-course/course.json#modules[${moduleIndex}].mcqs[${index}]`,
    });
    for (const [index, item] of (module.interview ?? []).entries()) add({
      ...base, id: `c:${module.id}:interview:${index}`, kind: 'interview', type: 'interview',
      title: item.q, answer: item.a, explanation: item.followUp, difficulty: module.level, route,
      sourceRef: `public/generated/c-course/course.json#modules[${moduleIndex}].interview[${index}]`,
    });
    if (module.lab?.title) add({
      ...base, id: `c:${module.id}:lab`, kind: 'project', type: 'lab', title: module.lab.title,
      body: textOf(module.lab.brief, module.lab.starter, module.lab.solution, module.lab.expected, module.lab.hints),
      difficulty: module.lab.level ?? module.level, route,
      sourceRef: `public/generated/c-course/course.json#modules[${moduleIndex}].lab`,
    });
    if (module.checkpoint?.title) add({
      ...base, id: `c:${module.id}:checkpoint`, kind: 'checkpoint', title: module.checkpoint.title,
      body: module.checkpoint.checks, route,
      sourceRef: `public/generated/c-course/course.json#modules[${moduleIndex}].checkpoint`,
    });
  }
  for (const [index, item] of cBanks.interview.entries()) add({
    id: `c:interview:${item.id ?? index}`, kind: 'interview', type: 'interview', difficulty: item.level,
    title: item.q, answer: item.a, explanation: item.followUp,
    course: 'c-programming',
    chapter: cModuleById.get(item.module)?.no, chapterTitle: cModuleById.get(item.module)?.title,
    route: `/c-programming/${encodeURIComponent(item.module ?? '')}`,
    source: 'C Programming course · interview bank',
    sourceRef: `public/generated/c-course/interview.json#questions[${index}]`,
    tags: [item.topic].filter(Boolean),
  });
  for (const [index, item] of cBanks.labs.entries()) add({
    id: `c:lab:${item.id ?? index}`, kind: 'project', type: 'lab', difficulty: item.level,
    title: item.title, answer: item.solution,
    body: textOf(item.brief, item.objective, item.category, item.starter, item.expected, item.hints),
    course: 'c-programming',
    chapter: cModuleById.get(item.module)?.no, chapterTitle: cModuleById.get(item.module)?.title,
    route: `/c-programming/${encodeURIComponent(item.module)}?lab=${encodeURIComponent(item.id ?? '')}`,
    source: 'C Programming course · lab bank',
    sourceRef: `public/generated/c-course/labs.json#labs[${index}]`,
  });
  for (const [index, item] of cBanks.projects.entries()) add({
    id: `c:project:${item.id ?? index}`, kind: 'project', difficulty: item.level, title: item.title,
    body: textOf(item.summary, item.concepts, item.features, item.milestones, item.starter),
    course: 'c-programming',
    chapter: cModuleById.get(item.module)?.no, chapterTitle: cModuleById.get(item.module)?.title,
    route: '/c-programming', source: 'C Programming course · project bank',
    sourceRef: `public/generated/c-course/projects.json#projects[${index}]`,
  });
  for (const set of cBanks.assessments) {
    for (const [index, item] of (set.questions ?? []).entries()) add({
      id: `c:assessment:${set.id}:${index}`, kind: 'question', type: 'checkpoint',
      title: item.q, answer: mcqAnswer(item), explanation: item.explain, body: item.options,
      course: 'c-programming',
      chapter: cModuleById.get(set.module)?.no, chapterTitle: cModuleById.get(set.module)?.title,
      route: `/c-programming/${encodeURIComponent(set.module ?? '')}?tab=test`,
      source: 'C Programming course · module checkpoint',
      sourceRef: `public/generated/c-course/assessments.json#sets[${set.id}].questions[${index}]`,
    });
  }

  /**
   * SQL Masterclass: 37 modules, each with topics and six banks. The course page is `/course/sql`,
   * whose module/bank/level query is the same one the Masterclass panel links with, so a citation
   * lands on the module (and the bank) the learner is reading.
   */
  for (const [moduleIndex, module] of (sqlCourse.modules ?? []).entries()) {
    const moduleRoute = (bank) => `/course/sql?module=${encodeURIComponent(module.id)}&bank=${bank}&level=simple`;
    const base = {
      course: 'sql-masterclass', chapter: module.no, chapterTitle: module.title,
      source: 'SQL Masterclass course',
    };
    for (const [index, topic] of (module.topics ?? []).entries()) add({
      ...base, id: `sql:${module.id}:topic:${topic.id ?? index}`, kind: 'concept', title: topic.title,
      body: textOf(topic.simple, topic.pro, topic.points, topic.example?.sql, topic.example?.output),
      difficulty: module.level,
      route: `${moduleRoute('learn')}&example=${encodeURIComponent(topic.id ?? '')}`,
      sourceRef: `public/generated/sql-masterclass/index.json#modules[${moduleIndex}].topics[${index}]`,
    });
    for (const [index, item] of (module.banks?.learn ?? []).entries()) add({
      ...base, id: `sql:${module.id}:learn:${index}`, kind: 'question', type: 'mcq',
      title: item.q, answer: mcqAnswer(item), explanation: item.why, body: item.options,
      difficulty: module.level, route: moduleRoute('learn'),
      sourceRef: `public/generated/sql-masterclass/index.json#modules[${moduleIndex}].banks.learn[${index}]`,
    });
    for (const [index, item] of (module.banks?.interview ?? []).entries()) add({
      ...base, id: `sql:${module.id}:interview:${index}`, kind: 'interview', type: 'interview',
      title: item.q, answer: item.answer, difficulty: module.level, route: moduleRoute('interview'),
      sourceRef: `public/generated/sql-masterclass/index.json#modules[${moduleIndex}].banks.interview[${index}]`,
    });
    for (const [index, item] of (module.banks?.labs ?? []).entries()) add({
      ...base, id: `sql:${module.id}:lab:${index}`, kind: 'coding', type: 'coding',
      title: item.title, answer: item.solution, body: textOf(item.task, item.expected),
      difficulty: module.level, route: moduleRoute('labs'),
      sourceRef: `public/generated/sql-masterclass/index.json#modules[${moduleIndex}].banks.labs[${index}]`,
    });
    for (const [index, item] of (module.banks?.logic ?? []).entries()) add({
      ...base, id: `sql:${module.id}:logic:${index}`, kind: 'logic', type: 'logic',
      title: item.q, answer: item.answer, difficulty: module.level, route: moduleRoute('logic'),
      sourceRef: `public/generated/sql-masterclass/index.json#modules[${moduleIndex}].banks.logic[${index}]`,
    });
    for (const [index, item] of (module.banks?.debug ?? []).entries()) add({
      ...base, id: `sql:${module.id}:debug:${index}`, kind: 'debug', type: 'debug',
      title: item.title, answer: item.fix,
      body: textOf(item.broken, item.error, item.expected), difficulty: module.level,
      route: moduleRoute('debug'),
      sourceRef: `public/generated/sql-masterclass/index.json#modules[${moduleIndex}].banks.debug[${index}]`,
    });
    for (const [index, item] of (module.banks?.revision ?? []).entries()) add({
      ...base, id: `sql:${module.id}:revision:${index}`, kind: 'question', type: 'revision',
      title: item.q, answer: item.answer, difficulty: module.level, route: moduleRoute('revision'),
      sourceRef: `public/generated/sql-masterclass/index.json#modules[${moduleIndex}].banks.revision[${index}]`,
    });
  }

  const bankFiles = fs.readdirSync(questionsDir).filter((name) => name.endsWith('.json') && name !== 'manifest.json').sort();
  let bankQuestions = 0;
  for (const file of bankFiles) {
    const filePath = path.join(questionsDir, file);
    sourceFiles.add(filePath);
    const sectionId = file.replace(/\.json$/, '');
    const bank = readJson(filePath);
    for (const [index, question] of (bank.questions ?? []).entries()) {
      if (question.status && question.status !== 'PUBLISHED') continue;
      const course = courseBySection.get(question.sectionId ?? sectionId);
      add({
        id: `bank:${question.id ?? `${sectionId}:${index}`}`,
        kind: question.type === 'defense' ? 'defense-question' : 'question',
        sectionId: question.sectionId ?? sectionId,
        sectionTitle: sectionMap.get(question.sectionId ?? sectionId)?.title,
        type: question.type, difficulty: question.difficulty, title: question.question,
        answer: question.answer, explanation: question.explanation,
        tags: question.tags,
        course: course?.course,
        chapter: course?.chapter,
        chapterTitle: courseByStep.get(course?.chapter)?.title,
        route: `/questions?section=${encodeURIComponent(question.sectionId ?? sectionId)}&type=${encodeURIComponent(question.type ?? '')}`,
        source: `Question Bank · ${question.source ?? 'published'}${question.sourceVersion ? ` · ${question.sourceVersion}` : ''}`,
        sourceRef: `public/generated/questions/${file}#${question.id ?? index}${question.pdfPage ? ` (PDF p.${question.pdfPage})` : ''}`,
      });
      bankQuestions++;
    }
  }

  const bankQuestionsByText = new Map();
  for (const doc of docs) {
    if (doc.kind !== 'question' || !doc.title) continue;
    const key = doc.title.toLowerCase().replace(/\s+/g, ' ').trim();
    if (!bankQuestionsByText.has(key)) bankQuestionsByText.set(key, doc);
  }
  for (const item of playbook.items ?? []) {
    const key = String(item.question ?? '').toLowerCase().replace(/\s+/g, ' ').trim();
    const bankDoc = bankQuestionsByText.get(key);
    if (bankDoc) {
      bankDoc.source = `${bankDoc.source} · Playbook V15`;
      bankDoc.sourceRef += `; public/generated/playbook/items.json#${item.id}`;
      continue;
    }
    const sectionId = item.sectionId;
    const chapter = Number(item.chapter);
    add({
      id: `playbook:${item.id}`, kind: 'playbook', sectionId,
      sectionTitle: item.sectionTitle ?? sectionMap.get(sectionId)?.title,
      type: item.type, difficulty: item.difficulty, title: item.question,
      answer: item.answer, course: courseBySection.get(sectionId)?.course,
      chapter: courseBySection.get(sectionId)?.chapter ?? (Number.isFinite(chapter) ? chapter : undefined),
      route: `/playbook`,
      source: `Playbook V15 · chapter ${item.chapter ?? 'unassigned'}${chapters.get(String(item.chapter))?.title ? `: ${chapters.get(String(item.chapter)).title}` : ''}`,
      sourceRef: `public/generated/playbook/items.json#${item.id}`,
    });
  }
  inputPaths.push(...bankFiles.map((file) => path.join(questionsDir, file)), playbookPath);

  for (const chapter of roadmap.STEPS) {
    const courseInfo = courseByStep.get(chapter.no);
    add({
      id: `roadmap:step-${chapter.no}`, kind: 'roadmap', title: chapter.title,
      body: textOf(chapter.topics, chapter.goal, chapter.lab, chapter.project,
        (chapter.chapters ?? []).map((no) => {
          const ref = chapters.get(String(no));
          return ref ? `Playbook chapter ${no}: ${ref.title}` : '';
        })),
      ...(courseInfo ? { course: courseInfo.course, chapter: chapter.no, chapterTitle: chapter.title } : {}),
      route: courseInfo?.route ?? '/courses', source: 'Canonical 36-step roadmap',
      sourceRef: `src/core/learning/roadmap.ts#STEPS[${chapter.no}]`,
    });
  }

  const trackCourses = new Map();
  for (const track of trackIndex) {
    const filePath = path.join(GENERATED, 'tracks', `${track.slug}.json`);
    sourceFiles.add(filePath);
    const trackDoc = readJson(filePath);
    for (const chapter of trackDoc.chapters ?? []) {
      for (const topic of chapter.topics ?? []) add({
        id: `track:${track.slug}:${topic.id}`, kind: 'track-topic',
        sectionId: topic.sectionId, sectionTitle: sectionMap.get(topic.sectionId)?.title,
        title: topic.title, body: textOf(trackDoc.description, chapter.title, topic.importance, topic.level),
        course: courseBySection.get(topic.sectionId)?.course,
        chapter: courseBySection.get(topic.sectionId)?.chapter,
        route: `/track/${track.slug}`, source: `Track · ${trackDoc.title}`,
        sourceRef: `public/generated/tracks/${track.slug}.json#${topic.id}`,
        tags: [topic.importance, topic.level],
      });
    }
    const firstSectionId = trackDoc.chapters?.flatMap((chapter) => chapter.topics ?? [])[0]?.sectionId;
    const trackCourse = firstSectionId ? courseBySection.get(firstSectionId) : undefined;
    if (trackCourse) trackCourses.set(track.slug, trackCourse.course);
  }

  const courseItems = courseIndex.courses.map((course) => ({
    slug: course.slug, title: nameOfCourse(course.slug),
    route: `/course/${course.slug}/${course.steps[0]?.number ?? course.steps[0] ?? 1}`,
    steps: course.steps, sections: course.sections,
  }));
  for (const notebook of notebookManifest.notebooks ?? []) {
    const notebookPath = path.join(ROOT, 'public', 'notebooks', notebook.file);
    sourceFiles.add(notebookPath);
    const data = readJson(notebookPath);
    for (const [index, cell] of (data.cells ?? []).entries()) {
      const cellText = Array.isArray(cell.source) ? cell.source.join('') : String(cell.source ?? '');
      if (!cellText.trim()) continue;
      const sectionId = notebook.section;
      add({
        id: `notebook:${notebook.file}:${cell.id ?? index}`,
        kind: cell.cell_type === 'code' ? 'notebook-code' : 'notebook',
        sectionId, sectionTitle: sectionMap.get(sectionId)?.title,
        title: `${notebook.title} · ${cell.cell_type === 'code' ? 'code example' : 'lesson note'}`,
        body: cellText,
        course: courseBySection.get(sectionId)?.course,
        chapter: courseBySection.get(sectionId)?.chapter,
        route: `/notebooks`, source: `Notebook · ${notebook.title}`,
        sourceRef: `public/notebooks/${notebook.file}#${cell.id ?? index}`,
        tags: [notebook.topic, notebook.level].filter(Boolean),
      });
    }
  }

  for (const item of career.CAREER_CHECKLIST ?? []) add({
    id: `career:checklist:${item.id}`, kind: 'career',
    title: item.label, body: textOf(item.hint, item.phase, item.weight),
    route: item.to, source: 'Career readiness checklist',
    sourceRef: `src/core/learning/career.ts#CAREER_CHECKLIST:${item.id}`,
    tags: [item.phase],
  });
  for (const role of career.TARGET_ROLES ?? []) add({
    id: `career:role:${role.id}`, kind: 'career',
    title: role.label, body: textOf(role.blurb, role.tracks),
    route: '/career', source: 'Career target roles',
    sourceRef: `src/core/learning/career.ts#TARGET_ROLES:${role.id}`,
    tags: role.tracks,
  });
  for (const sourcePath of new Set(inputPaths)) sourceFiles.add(sourcePath);
  const hash = crypto.createHash('sha256');
  for (const sourcePath of [...sourceFiles].sort()) {
    hash.update(path.relative(ROOT, sourcePath).replace(/\\/g, '/'));
    hash.update('\0');
    hash.update(fs.readFileSync(sourcePath));
    hash.update('\0');
  }

  const postings = new Map();
  docs.forEach((doc, index) => {
    const searchable = textOf(
      doc.title, doc.body, doc.answer, doc.explanation, doc.tags,
      doc.sectionTitle, doc.courseTitle, doc.chapterTitle, doc.type, doc.difficulty,
    );
    for (const term of new Set(tokens(searchable))) {
      const posting = postings.get(term) ?? [];
      posting.push(index);
      postings.set(term, posting);
    }
  });
  const byKind = {};
  for (const doc of docs) byKind[doc.kind] = (byKind[doc.kind] ?? 0) + 1;

  return {
    version: 1,
    sourceHash: hash.digest('hex'),
    counts: {
      documents: docs.length, bankQuestions,
      sections: sections.length, courses: courseItems.length,
      tracks: trackIndex.length, playbook: (playbook.items ?? []).length,
      notebooks: (notebookManifest.notebooks ?? []).length, byKind,
      mockInterviews: (extras.mockInterview ?? []).reduce((sum, round) => sum + (round.questions ?? []).length, 0),
      intensiveInterviewQuestions: (extras.intensive ?? []).length,
    },
    courses: courseItems,
    trackRoutes: trackIndex.map((track) => ({
      slug: track.slug, title: track.title, route: `/track/${track.slug}`,
      ...(trackCourses.has(track.slug) ? { course: trackCourses.get(track.slug) } : {}),
    })),
    documents: docs,
    postings: Object.fromEntries([...postings.entries()].sort(([a], [b]) => a.localeCompare(b))),
  };
}

function writeAiIndex(index) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(OUT_PATH, zlib.gzipSync(Buffer.from(JSON.stringify(index)), { level: 9 }));
  if (fs.existsSync(LEGACY_OUT_PATH)) fs.unlinkSync(LEGACY_OUT_PATH);
}

function report(index, written) {
  const bytes = Buffer.byteLength(JSON.stringify(index));
  const compressedBytes = zlib.gzipSync(Buffer.from(JSON.stringify(index)), { level: 9 }).length;
  console.log(`\n${written ? 'wrote' : 'dry run —'} public/generated/ai/knowledge.json.gz`);
  console.log(`  ${index.counts.documents} documents · ${index.counts.bankQuestions} bank questions · ${index.counts.sections} sections`);
  console.log(`  ${index.counts.playbook} playbook items · ${index.counts.tracks} tracks · ${index.counts.courses} courses · ${index.counts.notebooks} notebooks`);
  console.log(`  index: ${(bytes / 1024 / 1024).toFixed(2)} MB raw · ${(compressedBytes / 1024 / 1024).toFixed(2)} MB gzip${written ? '' : ' — run with --write to save'}`);
}

if (require.main === module) {
  buildAiIndex().then((index) => {
    const write = process.argv.includes('--write');
    if (write) writeAiIndex(index);
    report(index, write);
  }).catch((error) => {
    console.error(`AI index generation failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  });
}

module.exports = { buildAiIndex, writeAiIndex, OUT_PATH };
