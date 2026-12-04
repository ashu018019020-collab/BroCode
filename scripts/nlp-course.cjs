#!/usr/bin/env node
/**
 * Natural Language Processing — the 20-module course pipeline.
 *
 * Authored source: `content/nlp-mastery/course.mjs` + `phase*.mjs`.
 * Executed outputs: `content/nlp-mastery/outputs.json` (`npm run nlp:fill`).
 * Published artifact: `public/generated/nlp-course/index.json`.
 *
 * The course reuses BroCode's ten-section mastery contract. This pipeline projects authored
 * records into that contract, attaches only executed outputs, and validates the result. It never
 * pads a count, invents an output, or gives framework-only code a Run button.
 *
 * Dry run by default; `--write` publishes.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'content', 'nlp-mastery', 'course.mjs');
const OUTPUTS = path.join(ROOT, 'content', 'nlp-mastery', 'outputs.json');
const CAPSTONE = path.join(ROOT, 'content', 'nlp-mastery', 'capstone.json');
const OUT = path.join(ROOT, 'public', 'generated', 'nlp-course', 'index.json');
const WRITE = process.argv.includes('--write');

const SECTIONS = [
  ['learn', 'Learn'], ['interview', 'Interview'], ['coding', 'Coding Lab'], ['logic', 'Logic'],
  ['debug', 'Debug'], ['practice', 'Practice Solutions'], ['miniProject', 'Mini Project'],
  ['projectLab', 'Project Lab'], ['defense', 'Defense'], ['checkpoint', 'Checkpoint'],
];
const DIFFICULTIES = ['easy', 'medium', 'hard'];
const difficultyAt = (index) => DIFFICULTIES[index % DIFFICULTIES.length];
const FRAMEWORK = /\b(?:import|from)\s+(?:nltk|spacy|sklearn|torch|tensorflow|keras|transformers|datasets|sentence_transformers|gensim|fastapi|flask)\b/;

function seen(set, value, where, problems) {
  if (set.has(value)) problems.push(`${where}: duplicate "${value}"`);
  set.add(value);
}

function buildSections(module, outputs, problems) {
  const topics = module.topics ?? [];
  const codeTopics = topics
    .map((topic, index) => ({ topic, index }))
    .filter(({ topic }) => topic.code);
  const id = (section, index) => `${module.id}:${section}:${index}`;
  const outputOf = (section, index) => {
    const key = `${module.id}:${index}`;
    const value = outputs[section]?.[key];
    if (value === undefined) problems.push(`${module.id}/${section}:${index} has no executed output — run npm run nlp:fill`);
    return value ?? '';
  };

  const learn = topics.map((topic, index) => {
    const entry = {
      id: id('learn', index),
      title: topic.title,
      body: topic.body,
      difficulty: difficultyAt(index),
    };
    for (const key of ['simple', 'pro', 'syntax', 'visual', 'realWorld', 'revision', 'mistakes']) {
      if (topic[key] !== undefined) entry[key] = topic[key];
    }
    if (topic.code) Object.assign(entry, { code: topic.code, output: outputOf('topics', index) });
    if (topic.torch) entry.torch = topic.torch;
    return entry;
  });

  const interview = [
    ...(module.interview ?? []).map((item, index) => ({
      id: id('interview', `a${index}`), q: item.q, answer: item.answer,
      difficulty: difficultyAt(index), ...(item.followUps ? { followUps: item.followUps } : {}),
    })),
    ...codeTopics.map(({ topic, index }) => ({
      id: id('interview', `code${index}`),
      q: `What does this ${topic.title.toLowerCase()} snippet print, and why?`,
      code: topic.code, answer: outputOf('topics', index), difficulty: 'medium',
    })),
  ];

  const coding = (module.coding ?? []).map((task, index) => ({
    id: id('coding', `t${index}`), title: task.title, statement: task.statement, kind: 'task',
    starter: task.starter, solution: task.solution,
    expected: outputOf('coding', index), hint: task.hint, difficulty: difficultyAt(index),
  }));

  const logic = [
    ...(module.logic ?? []).map((item, index) => ({
      id: id('logic', `a${index}`), q: item.q, answer: item.answer, difficulty: difficultyAt(index),
    })),
    ...codeTopics.map(({ topic, index }) => ({
      id: id('logic', `code${index}`),
      q: `Predict the exact output of this ${topic.title.toLowerCase()} code before you run it.`,
      code: topic.code, answer: outputOf('topics', index), difficulty: 'medium',
    })),
  ];

  const debug = (module.debug ?? []).map((item, index) => {
    const recorded = outputs.debug?.[`${module.id}:${index}`];
    if (!recorded?.error || recorded.fixedOutput === undefined) {
      problems.push(`${module.id}/debug:${index} has no executed error/fixedOutput — run npm run nlp:fill`);
    }
    return {
      id: id('debug', index), title: item.title, code: item.broken,
      error: recorded?.error ?? '', fix: item.fix, fixedOutput: recorded?.fixedOutput ?? '',
      difficulty: difficultyAt(index),
    };
  });

  const practice = [
    ...(module.practice ?? []).map((item, index) => ({
      id: id('practice', `a${index}`), title: item.title, task: item.task,
      solution: item.solution, expected: outputOf('practice', index),
      difficulty: difficultyAt(index),
    })),
    ...codeTopics.map(({ topic, index }) => ({
      id: id('practice', `code${index}`), title: `Rebuild from memory: ${topic.title}`,
      task: topic.body, solution: topic.code, expected: outputOf('topics', index),
      difficulty: 'medium',
    })),
  ];

  const miniProject = [{
    id: id('miniProject', 0), title: module.mini.title, body: module.mini.brief,
    steps: module.mini.steps, difficulty: 'medium',
  }];
  const projectLab = [{
    id: id('projectLab', 0), title: module.lab.title, body: module.lab.brief,
    steps: module.lab.milestones, difficulty: 'hard',
  }];
  const defense = (module.defense ?? []).map((item, index) => ({
    id: id('defense', `a${index}`), q: item.q, answer: item.answer, steps: item.steps ?? [],
    difficulty: difficultyAt(index),
  }));
  const checkpoint = (module.checkpoint ?? []).map((item, index) => ({
    id: id('checkpoint', index), q: item.q, format: 'mcq', answer: item.answer,
    options: item.options, why: item.why, difficulty: difficultyAt(index),
  }));

  return { learn, interview, coding, logic, debug, practice, miniProject, projectLab, defense, checkpoint };
}

async function build() {
  const source = await import(pathToFileURL(SRC).href);
  const course = source.course;
  const modules = source.modules;
  const problems = [];

  if (!fs.existsSync(OUTPUTS)) {
    throw Object.assign(new Error('nlp-course: content/nlp-mastery/outputs.json is missing'), {
      problems: ['run: npm run nlp:fill'],
    });
  }
  const outputs = JSON.parse(fs.readFileSync(OUTPUTS, 'utf8'));

  for (const key of ['id', 'slug', 'title', 'subtitle', 'tagline', 'description', 'standard', 'level', 'hours', 'tone', 'prerequisites', 'outcomes', 'modules']) {
    if (!course?.[key]) problems.push(`course: missing ${key}`);
  }
  if (course?.id !== 'nlp') problems.push('course.id must be nlp');
  if (!Array.isArray(modules) || modules.length !== 20) problems.push(`expected 20 modules, found ${modules?.length ?? 0}`);
  if (course?.modules?.length !== 20) problems.push('course.modules must list 20 ids');
  if (Array.isArray(course?.modules) && modules?.length === 20) {
    const expected = modules.map((module) => module.id);
    if (JSON.stringify(course.modules) !== JSON.stringify(expected)) problems.push('course.modules must equal the module order');
  }

  let capstone = null;
  try {
    capstone = JSON.parse(fs.readFileSync(CAPSTONE, 'utf8'));
  } catch (error) {
    problems.push(`capstone: could not read content/nlp-mastery/capstone.json (${error.message})`);
  }
  if (capstone) {
    if (!capstone.title || !capstone.brief || !capstone.dataset) problems.push('capstone: title, brief and dataset are required');
    if (!Array.isArray(capstone.tiers) || capstone.tiers.length !== 3) problems.push('capstone: three project choices are required');
    for (const tier of capstone.tiers ?? []) {
      if (!tier.name || !tier.goal) problems.push('capstone: every tier needs a name and a goal');
      if (!Array.isArray(tier.requirements) || tier.requirements.length < 3) problems.push(`capstone: ${tier.name || 'tier'} needs three requirements`);
      if (!Array.isArray(tier.deliverables) || !tier.deliverables.length) problems.push(`capstone: ${tier.name || 'tier'} needs a deliverable`);
      if (!Array.isArray(tier.stretch) || !tier.stretch.length) problems.push(`capstone: ${tier.name || 'tier'} needs a stretch goal`);
    }
    if (!Array.isArray(capstone.milestones) || capstone.milestones.length < 4) problems.push('capstone: four milestones are required');
    if (!Array.isArray(capstone.rubric) || !capstone.rubric.length) problems.push('capstone: rubric is required');
    const weights = (capstone.rubric ?? []).reduce((sum, row) => sum + (row.weight || 0), 0);
    if (weights !== 100) problems.push(`capstone: rubric weights sum to ${weights}, expected 100`);
    if (!capstone.assessment?.pass || !capstone.assessment?.excellent) problems.push('capstone: pass and excellent notes are required');
  }

  const moduleIds = new Set();
  const moduleTitles = new Set();
  const courseText = new Set();
  const placeholder = /\b(?:TODO|TBD|lorem ipsum|placeholder|dummy question)\b/i;
  const seenCode = new Set();
  const seenPairs = new Set();

  const published = modules.map((module, index) => {
    if (!/^nlp\d{2}$/.test(module.id || '')) problems.push(`${module.id || index}: id must be nlpNN`);
    if (module.id !== `nlp${String(index + 1).padStart(2, '0')}`) problems.push(`${module.id}: id must be nlp${String(index + 1).padStart(2, '0')}`);
    if (module.no !== index + 1) problems.push(`${module.id}: no must be ${index + 1}`);
    seen(moduleIds, module.id, 'modules', problems);
    seen(moduleTitles, module.title, 'module titles', problems);
    if (!module.goal) problems.push(`${module.id}: goal is required`);
    if (!module.phase || !Number.isInteger(module.phaseNo)) problems.push(`${module.id}: phase and phaseNo are required`);
    if (!['beginner', 'intermediate', 'advanced', 'professional'].includes(module.level)) problems.push(`${module.id}: bad level`);
    if (!(module.hours > 0)) problems.push(`${module.id}: hours must be positive`);
    if (!Array.isArray(module.topics) || module.topics.length < 8) problems.push(`${module.id}: needs 8+ topics`);
    if (!Array.isArray(module.interview) || module.interview.length < 5) problems.push(`${module.id}: needs 5+ interview questions`);
    if (!Array.isArray(module.coding) || module.coding.length < 5) problems.push(`${module.id}: needs 5 coding tasks`);
    if (!Array.isArray(module.logic) || module.logic.length < 3) problems.push(`${module.id}: needs 3+ logic questions`);
    if (!Array.isArray(module.debug) || module.debug.length < 2) problems.push(`${module.id}: needs 2 debugging challenges`);
    if (!Array.isArray(module.practice) || module.practice.length < 3) problems.push(`${module.id}: needs 3+ practice tasks`);
    if (!Array.isArray(module.defense) || module.defense.length < 2) problems.push(`${module.id}: needs 2 defense questions`);
    if (!Array.isArray(module.checkpoint) || module.checkpoint.length < 6) problems.push(`${module.id}: needs 6 checkpoint questions`);

    for (const topic of module.topics ?? []) {
      if (!topic.title || !topic.body) problems.push(`${module.id}: every topic needs a title and body`);
      if (topic.code) {
        const code = String(topic.code);
        if (seenCode.has(code)) problems.push(`${module.id}/${topic.title}: duplicate code sample`);
        seenCode.add(code);
        if (FRAMEWORK.test(code)) problems.push(`${module.id}/${topic.title}: framework import in browser code; move it to the torch field`);
        if (/\b(?:TODO|TBD)\b/.test(code)) problems.push(`${module.id}/${topic.title}: unfinished code sample`);
      }
      if (topic.torch && !FRAMEWORK.test(topic.torch)) problems.push(`${module.id}/${topic.title}: torch field should be framework code`);
    }

    const sections = buildSections(module, outputs, problems);
    for (const [key, label] of SECTIONS) {
      if (!sections[key].length) problems.push(`${module.id}: ${label} is empty`);
      const ids = new Set();
      const questions = new Set();
      for (const entry of sections[key]) {
        seen(ids, entry.id, `${module.id}/${label} ids`, problems);
        const text = entry.q || entry.title || '';
        if (text) {
          seen(questions, text, `${module.id}/${label} questions`, problems);
          seen(courseText, text, `${module.id}/${label} course text`, problems);
          if (placeholder.test(text)) problems.push(`${entry.id}: placeholder text in title/question`);
        }
        for (const value of [entry.body, entry.answer, entry.task, entry.statement, entry.error, entry.fix, entry.expected, entry.hint, ...(entry.steps ?? [])]) {
          if (typeof value === 'string' && placeholder.test(value)) problems.push(`${entry.id}: placeholder text in content`);
        }
      }
    }

    for (const entry of sections.checkpoint) {
      if (!String(entry.answer ?? '').trim()) problems.push(`${entry.id}: checkpoint needs an answer`);
      if (!String(entry.why ?? '').trim()) problems.push(`${entry.id}: checkpoint needs an explanation`);
      if (!Array.isArray(entry.options) || entry.options.length !== 3) problems.push(`${entry.id}: MCQ checkpoint needs 3 options`);
      if (new Set(entry.options ?? []).size !== 3) problems.push(`${entry.id}: checkpoint options must be distinct`);
      if (!entry.options?.includes(entry.answer)) problems.push(`${entry.id}: checkpoint answer must be one option`);
    }
    for (const entry of sections.coding) {
      if (!entry.starter || !entry.solution || !entry.expected) problems.push(`${entry.id}: coding task needs starter, solution and expected`);
      if (FRAMEWORK.test(entry.solution)) problems.push(`${entry.id}: framework import in a browser coding solution`);
    }
    for (const entry of sections.debug) {
      if (entry.fix === entry.code) problems.push(`${entry.id}: debug fix equals broken code`);
      if (!entry.error || !entry.fixedOutput) problems.push(`${entry.id}: debug needs an executed error and fixed output`);
      if (seenPairs.has(entry.code)) problems.push(`${entry.id}: duplicate broken sample`);
      seenPairs.add(entry.code);
    }
    for (const key of ['mini', 'lab']) {
      if (!module[key]?.title || !module[key]?.brief) problems.push(`${module.id}: ${key} needs a title and brief`);
      if (!Array.isArray(module[key]?.steps ?? module[key]?.milestones) || (module[key].steps ?? module[key].milestones).length < 3) problems.push(`${module.id}: ${key} needs 3+ steps`);
    }

    const counts = Object.fromEntries(SECTIONS.map(([key]) => [key, sections[key].length]));
    return {
      ...module,
      sections,
      counts,
      entries: Object.values(counts).reduce((total, count) => total + count, 0),
    };
  });

  const bySection = Object.fromEntries(SECTIONS.map(([key, label]) => [
    label, published.reduce((total, module) => total + module.counts[key], 0),
  ]));
  const countBy = (list, key) => list.reduce((acc, entry) => {
    const value = entry[key] || 'unset';
    acc[value] = (acc[value] || 0) + 1;
    return acc;
  }, {});
  const bankModules = {};
  for (const module of published) {
    const sections = module.sections;
    const all = Object.values(sections).flat();
    bankModules[module.id] = {
      total: all.length,
      categories: {
        concept: sections.interview.filter((entry) => !entry.code).length + sections.defense.length,
        output: sections.logic.length + sections.interview.filter((entry) => entry.code).length + sections.checkpoint.length,
        coding: sections.coding.length,
        debugging: sections.debug.length,
        quiz: sections.checkpoint.length,
        written: 0,
        project: sections.miniProject.length + sections.projectLab.length,
        scenario: sections.interview.filter((entry) => entry.scenario).length,
      },
      difficulty: countBy(all, 'difficulty'),
    };
  }
  const total = published.reduce((sum, module) => sum + module.entries, 0);
  const stats = {
    modules: published.length,
    entries: total,
    bySection,
    targetPerSection: 50,
    targetTotal: 1000,
    bank: {
      total,
      target: 50,
      perModule: published.length ? Math.round(total / published.length) : 0,
      shortPerModule: 50 - (published.length ? Math.round(total / published.length) : 0),
      shortfall: published.length * 50 - total,
      modules: bankModules,
    },
  };

  if (problems.length) {
    const error = new Error(`nlp-course: ${problems.length} problem(s)`);
    error.problems = problems;
    throw error;
  }
  return { course, stats, modules: published, ...(capstone ? { capstone } : {}) };
}

async function main() {
  try {
    const artifact = await build();
    if (WRITE) {
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, `${JSON.stringify(artifact, null, 1)}\n`);
      console.log(`nlp-course: published ${artifact.stats.modules} modules, ${artifact.stats.entries} entries → public/generated/nlp-course/index.json`);
      for (const [label, count] of Object.entries(artifact.stats.bySection)) console.log(`  · ${label}: ${count}`);
    } else {
      console.log(`nlp-course: valid — ${artifact.stats.modules} modules, ${artifact.stats.entries} entries (dry run; --write to publish)`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    for (const problem of error.problems ?? []) console.error(`  · ${problem}`);
    process.exit(1);
  }
}

module.exports = { build, SECTIONS };

if (require.main === module) main();
