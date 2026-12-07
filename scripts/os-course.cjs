#!/usr/bin/env node
/**
 * Operating Systems — the 20-module course pipeline.
 *
 * Authored source: `content/os-mastery/course.mjs` + `phase*.mjs`.
 * Executed outputs: `content/os-mastery/outputs.json` (`npm run os:fill`).
 * Published artifact: `public/generated/os-course/index.json`.
 *
 * The course reuses BroCode's ten-section mastery contract. This pipeline projects authored
 * records into that contract, attaches only executed outputs, and validates the result. It never
 * pads a count, invents an output, or gives reference-only C/Bash code a Run button.
 *
 * Dry run by default; `--write` publishes.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'content', 'os-mastery', 'course.mjs');
const OUTPUTS = path.join(ROOT, 'content', 'os-mastery', 'outputs.json');
const CAPSTONE = path.join(ROOT, 'content', 'os-mastery', 'capstone.json');
const OUT = path.join(ROOT, 'public', 'generated', 'os-course', 'index.json');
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
  const id = (section, index) => `${module.id}:${section}:${index}`;
  const outputOf = (section, index) => {
    const key = `${module.id}:${index}`;
    const value = outputs[section]?.[key];
    if (value === undefined) problems.push(`${module.id}/${section}:${index} has no executed output — run npm run os:fill`);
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
    return entry;
  });

  const interview = (module.interview ?? []).map((item, index) => ({
    id: id('interview', index), q: item.q, answer: item.answer, difficulty: difficultyAt(index),
  }));

  const coding = (module.coding ?? []).map((task, index) => ({
    id: id('coding', `t${index}`), title: task.title, statement: task.statement, kind: 'task',
    starter: task.starter, solution: task.solution,
    expected: outputOf('coding', index), hint: task.hint, difficulty: difficultyAt(index),
  }));

  const logic = (module.logic ?? []).map((item, index) => ({
    id: id('logic', index), q: item.q, answer: item.answer, difficulty: difficultyAt(index),
  }));

  const debug = (module.debug ?? []).map((item, index) => {
    const recorded = outputs.debug?.[`${module.id}:${index}`];
    if (!recorded?.error || recorded.fixedOutput === undefined) {
      problems.push(`${module.id}/debug:${index} has no executed error/fixedOutput — run npm run os:fill`);
    }
    return {
      id: id('debug', index), title: item.title, code: item.broken,
      error: recorded?.error ?? '', fix: item.fix, fixedOutput: recorded?.fixedOutput ?? '',
      difficulty: difficultyAt(index),
    };
  });

  const practice = (module.practice ?? []).map((item, index) => ({
    id: id('practice', index), title: item.title, task: item.task,
    solution: item.solution, expected: outputOf('practice', index), difficulty: difficultyAt(index),
  }));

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
    throw Object.assign(new Error('os-course: content/os-mastery/outputs.json is missing'), {
      problems: ['run: npm run os:fill'],
    });
  }
  const outputs = JSON.parse(fs.readFileSync(OUTPUTS, 'utf8'));

  for (const key of ['id', 'slug', 'title', 'subtitle', 'tagline', 'description', 'standard', 'level', 'hours', 'tone', 'prerequisites', 'outcomes', 'modules']) {
    if (!course?.[key]) problems.push(`course: missing ${key}`);
  }
  if (course?.id !== 'os') problems.push('course.id must be os');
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
    problems.push(`capstone: could not read content/os-mastery/capstone.json (${error.message})`);
  }
  if (capstone) {
    if (!capstone.title || !capstone.brief || !capstone.dataset) problems.push('capstone: title, brief and dataset are required');
    if (!Array.isArray(capstone.projects) || capstone.projects.length !== 5) problems.push('capstone: five portfolio projects are required');
    for (const project of capstone.projects ?? []) {
      if (!project.name || !project.goal) problems.push('capstone: every project needs a name and a goal');
      if (!Array.isArray(project.requirements) || project.requirements.length < 3) problems.push(`capstone: ${project.name || 'project'} needs three requirements`);
      if (!Array.isArray(project.deliverables) || !project.deliverables.length) problems.push(`capstone: ${project.name || 'project'} needs a deliverable`);
      if (!Array.isArray(project.stretch) || !project.stretch.length) problems.push(`capstone: ${project.name || 'project'} needs a stretch goal`);
    }
    if (!Array.isArray(capstone.milestones) || capstone.milestones.length < 4) problems.push('capstone: four milestones are required');
    if (!Array.isArray(capstone.rubric) || !capstone.rubric.length) problems.push('capstone: rubric is required');
    const weights = (capstone.rubric ?? []).reduce((sum, row) => sum + (row.weight || 0), 0);
    if (weights !== 100) problems.push(`capstone: rubric weights sum to ${weights}, expected 100`);
    if (!capstone.assessment?.pass || !capstone.assessment?.excellent) problems.push('capstone: pass and excellent notes are required');
  }

  const moduleIds = new Set();
  const moduleTitles = new Set();
  const placeholder = /\b(?:TODO|TBD|lorem ipsum|placeholder|dummy question)\b/i;
  const seenCode = new Set();
  const seenPairs = new Set();

  const published = modules.map((module, index) => {
    if (!/^os\d{2}$/.test(module.id || '')) problems.push(`${module.id || index}: id must be osNN`);
    if (module.id !== `os${String(index).padStart(2, '0')}`) problems.push(`${module.id}: id must be os${String(index).padStart(2, '0')}`);
    if (module.no !== index) problems.push(`${module.id}: no must be ${index}`);
    seen(moduleIds, module.id, 'modules', problems);
    seen(moduleTitles, module.title, 'module titles', problems);
    if (!module.goal) problems.push(`${module.id}: goal is required`);
    if (!module.phase || !Number.isInteger(module.phaseNo)) problems.push(`${module.id}: phase and phaseNo are required`);
    if (!['beginner', 'intermediate', 'advanced', 'professional'].includes(module.level)) problems.push(`${module.id}: bad level`);
    if (!(module.hours > 0)) problems.push(`${module.id}: hours must be positive`);
    if (!Array.isArray(module.topics) || module.topics.length < 4) problems.push(`${module.id}: needs 4+ topics`);
    if (!Array.isArray(module.interview) || module.interview.length < 3) problems.push(`${module.id}: needs 3+ interview questions`);
    if (!Array.isArray(module.coding) || module.coding.length !== 6) problems.push(`${module.id}: needs exactly 6 coding tasks`);
    if (!Array.isArray(module.logic) || module.logic.length < 2) problems.push(`${module.id}: needs 2+ logic questions`);
    if (!Array.isArray(module.debug) || module.debug.length < 1) problems.push(`${module.id}: needs a debugging challenge`);
    if (!Array.isArray(module.practice) || module.practice.length < 5) problems.push(`${module.id}: needs 5+ practice tasks`);
    if (!Array.isArray(module.defense) || module.defense.length < 1) problems.push(`${module.id}: needs a defense question`);
    if (!Array.isArray(module.checkpoint) || module.checkpoint.length < 3) problems.push(`${module.id}: needs 3+ checkpoint questions`);

    for (const topic of module.topics ?? []) {
      if (!topic.title || !topic.body) problems.push(`${module.id}: every topic needs a title and body`);
      if (topic.code) {
        const code = String(topic.code);
        if (seenCode.has(code)) problems.push(`${module.id}/${topic.title}: duplicate code sample`);
        seenCode.add(code);
        if (FRAMEWORK.test(code)) problems.push(`${module.id}/${topic.title}: framework import in browser code`);
        if (/\b(?:TODO|TBD)\b/.test(code)) problems.push(`${module.id}/${topic.title}: unfinished code sample`);
      }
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
        output: sections.logic.length + sections.checkpoint.length,
        coding: sections.coding.length,
        debugging: sections.debug.length,
        quiz: sections.checkpoint.length,
        written: 0,
        project: sections.miniProject.length + sections.projectLab.length,
        scenario: 0,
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
    const error = new Error(`os-course: ${problems.length} problem(s)`);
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
      console.log(`os-course: published ${artifact.stats.modules} modules, ${artifact.stats.entries} entries → public/generated/os-course/index.json`);
      for (const [label, count] of Object.entries(artifact.stats.bySection)) console.log(`  · ${label}: ${count}`);
    } else {
      console.log(`os-course: valid — ${artifact.stats.modules} modules, ${artifact.stats.entries} entries (dry run; --write to publish)`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    for (const problem of error.problems ?? []) console.error(`  · ${problem}`);
    process.exit(1);
  }
}

module.exports = { build, SECTIONS };

if (require.main === module) main();
