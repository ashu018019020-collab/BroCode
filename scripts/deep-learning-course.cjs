#!/usr/bin/env node
/**
 * Deep Learning — the 26-module course pipeline.
 *
 * Authored source: `content/deep-learning/*.mjs`.
 * Published artifact: `public/generated/deep-learning-course/index.json`.
 *
 * The course reuses the ten-section mastery contract (Learn, Interview, Coding Lab, Logic, Debug,
 * Practice Solutions, Mini Project, Project Lab, Defense, Checkpoint) and the shared workspace. This
 * generator only projects authored records into that contract and validates them; it never pads a
 * count, never invents an output and never duplicates a question to reach a target.
 *
 * Dry run by default; `--write` publishes.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'content', 'deep-learning', 'course.mjs');
const CAPSTONE = path.join(ROOT, 'content', 'deep-learning', 'capstone.json');
const COLAB = path.join(ROOT, 'content', 'colab-dl');
const OUT = path.join(ROOT, 'public', 'generated', 'deep-learning-course', 'index.json');
const WRITE = process.argv.includes('--write');

const SECTIONS = [
  ['learn', 'Learn'], ['interview', 'Interview'], ['coding', 'Coding Lab'], ['logic', 'Logic'],
  ['debug', 'Debug'], ['practice', 'Practice Solutions'], ['miniProject', 'Mini Project'],
  ['projectLab', 'Project Lab'], ['defense', 'Defense'], ['checkpoint', 'Checkpoint'],
];
const DIFFICULTIES = ['easy', 'medium', 'hard'];
const difficultyAt = (index) => DIFFICULTIES[index % DIFFICULTIES.length];

function seen(set, value, where, problems) {
  if (set.has(value)) problems.push(`${where}: duplicate "${value}"`);
  set.add(value);
}

/**
 * The downloadable framework packs are authored next to the course, not inside the offline
 * notebook manifest. The notebook's own metadata names its module, so the artifact cannot point at
 * a pack that does not exist or silently attach one to the wrong lesson.
 */
function loadColabPacks(problems) {
  const packs = [];
  const byModule = {};
  if (!fs.existsSync(COLAB)) return { packs, byModule };
  for (const file of fs.readdirSync(COLAB).filter((name) => name.endsWith('.ipynb')).sort()) {
    let nb;
    try {
      nb = JSON.parse(fs.readFileSync(path.join(COLAB, file), 'utf8'));
    } catch (error) {
      problems.push(`colab/${file}: ${error.message}`);
      continue;
    }
    const meta = nb?.metadata?.aiml ?? {};
    if (nb?.nbformat !== 4) problems.push(`colab/${file}: nbformat must be 4`);
    if (!meta.title || !meta.intro) problems.push(`colab/${file}: title and intro are required`);
    if (meta.runtime !== 'colab') problems.push(`colab/${file}: runtime must be colab`);
    if (!Array.isArray(meta.modules) || !meta.modules.length) problems.push(`colab/${file}: modules are required`);
    const pack = {
      file,
      title: meta.title,
      description: meta.intro,
      framework: meta.framework,
      modules: meta.modules ?? [],
      requirements: meta.requirements ?? [],
      datasets: meta.datasets ?? [],
    };
    for (const id of pack.modules) {
      if (!/^dl\d{2}$/.test(id)) problems.push(`colab/${file}: ${id} is not a Deep Learning module id`);
      if (byModule[id]) problems.push(`colab/${file}: ${id} already has a pack`);
      byModule[id] = pack;
    }
    packs.push(pack);
  }
  return { packs, byModule };
}

function buildSections(module) {
  const topics = module.topics ?? [];
  const codeTopics = topics.filter((topic) => topic.code);
  const id = (section, index) => `${module.id}:${section}:${index}`;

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
    if (topic.code) Object.assign(entry, { code: topic.code, output: topic.output });
    if (topic.torch || topic.framework) entry.torch = topic.framework ?? topic.torch;
    return entry;
  });

  const interview = [
    ...(module.interview ?? []).map((item, index) => ({
      id: id('interview', `a${index}`), q: item.q, answer: item.answer, difficulty: difficultyAt(index),
      ...(item.followUps ? { followUps: item.followUps } : {}),
    })),
    ...codeTopics.map((topic, index) => ({
      id: id('interview', `code${index}`),
      q: `What does this ${topic.title.toLowerCase()} snippet print, and why?`,
      code: topic.code, answer: topic.output, difficulty: difficultyAt(index + 1),
    })),
  ];

  const coding = (module.coding ?? []).map((task, index) => ({
    id: id('coding', `t${index}`), title: task.title, statement: task.statement, kind: 'task',
    starter: task.starter, solution: task.solution, expected: task.expected, hint: task.hint,
    difficulty: difficultyAt(index),
  }));

  const logic = [
    ...(module.logic ?? []).map((item, index) => ({
      id: id('logic', `a${index}`), q: item.q, answer: item.answer, difficulty: difficultyAt(index),
    })),
    ...codeTopics.map((topic, index) => ({
      id: id('logic', `code${index}`),
      q: `Predict the exact output of this ${topic.title.toLowerCase()} code before you run it.`,
      code: topic.code, answer: topic.output, difficulty: difficultyAt(index),
    })),
  ];

  const debug = (module.debug ?? []).map((item, index) => ({
    id: id('debug', index), title: item.title, code: item.broken, error: item.error,
    fix: item.fix, difficulty: difficultyAt(index),
  }));

  const practice = [
    ...(module.practice ?? []).map((item, index) => ({
      id: id('practice', `a${index}`), title: item.title, task: item.task,
      solution: item.solution, expected: item.expected, difficulty: difficultyAt(index),
    })),
    ...codeTopics.map((topic, index) => ({
      id: id('practice', `code${index}`),
      title: `Rebuild from memory: ${topic.title}`,
      task: topic.body, solution: topic.code, expected: topic.output, difficulty: difficultyAt(index),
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

  for (const key of ['id', 'slug', 'title', 'subtitle', 'tagline', 'description', 'standard', 'level', 'hours', 'tone', 'prerequisites', 'outcomes', 'modules']) {
    if (!course?.[key]) problems.push(`course: missing ${key}`);
  }
  if (course?.id !== 'deep-learning') problems.push('course.id must be deep-learning');
  if (!Array.isArray(modules) || modules.length !== 26) problems.push(`expected 26 modules, found ${modules?.length ?? 0}`);
  if (course?.modules?.length !== 26) problems.push('course.modules must list 26 ids');
  if (Array.isArray(course?.modules) && modules?.length === 26) {
    const expected = modules.map((module) => module.id);
    if (JSON.stringify(course.modules) !== JSON.stringify(expected)) problems.push('course.modules must equal the module order');
  }

  let capstone = null;
  try {
    capstone = JSON.parse(fs.readFileSync(CAPSTONE, 'utf8'));
  } catch (error) {
    problems.push(`capstone: could not read content/deep-learning/capstone.json (${error.message})`);
  }
  if (capstone) {
    if (!capstone.title || !capstone.brief || !capstone.dataset) problems.push('capstone: title, brief and dataset are required');
    if (!capstone.starter?.code || !capstone.starter?.output) problems.push('capstone: starter code and executed output are required');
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
    const criteria = new Set();
    for (const row of capstone.rubric ?? []) {
      if (!row.criterion || !row.evidence) problems.push('capstone: every rubric row needs a criterion and evidence');
      if (criteria.has(row.criterion)) problems.push(`capstone: duplicate rubric criterion ${row.criterion}`);
      criteria.add(row.criterion);
    }
    if (!capstone.assessment?.pass || !capstone.assessment?.excellent) problems.push('capstone: pass and excellent assessment notes are required');
  }

  const colab = loadColabPacks(problems);
  for (const id of Object.keys(colab.byModule)) {
    if (!modules.some((module) => module.id === id)) problems.push(`colab: ${id} is not a published module`);
  }
  for (const id of ['dl11', 'dl12', 'dl21']) {
    if (!colab.byModule[id]) problems.push(`colab: missing a downloadable pack for ${id}`);
  }

  const moduleIds = new Set();
  const moduleTitles = new Set();
  const courseText = new Set();
  const placeholder = /\b(?:TODO|TBD|lorem ipsum|placeholder|dummy question)\b/i;
  const seenCode = new Set();

  const published = modules.map((module, index) => {
    if (!/^dl\d{2}$/.test(module.id || '')) problems.push(`${module.id || index}: id must be dlNN`);
    if (module.id !== `dl${String(index + 1).padStart(2, '0')}`) problems.push(`${module.id}: id must be dl${String(index + 1).padStart(2, '0')}`);
    if (module.no !== index + 1) problems.push(`${module.id}: no must be ${index + 1}`);
    seen(moduleIds, module.id, 'modules', problems);
    seen(moduleTitles, module.title, 'module titles', problems);
    if (!module.goal) problems.push(`${module.id}: goal is required`);
    if (!module.phase || !Number.isInteger(module.phaseNo)) problems.push(`${module.id}: phase and phaseNo are required`);
    if (!['beginner', 'intermediate', 'advanced', 'professional'].includes(module.level)) problems.push(`${module.id}: bad level`);
    if (!(module.hours > 0)) problems.push(`${module.id}: hours must be positive`);
    if (!Array.isArray(module.topics) || module.topics.length < 4) problems.push(`${module.id}: needs 4+ topics`);
    if (!Array.isArray(module.interview) || module.interview.length < 2) problems.push(`${module.id}: needs 2+ interview questions`);
    if (!Array.isArray(module.coding) || module.coding.length < 2) problems.push(`${module.id}: needs 2 coding tasks`);
    if (!Array.isArray(module.logic) || module.logic.length < 2) problems.push(`${module.id}: needs 2 logic questions`);
    if (!Array.isArray(module.debug) || module.debug.length < 2) problems.push(`${module.id}: needs 2 debugging challenges`);
    if (!Array.isArray(module.defense) || module.defense.length < 2) problems.push(`${module.id}: needs 2 defense questions`);
    if (!Array.isArray(module.checkpoint) || module.checkpoint.length < 4) problems.push(`${module.id}: needs 4 checkpoint questions`);

    for (const topic of module.topics ?? []) {
      if (!topic.title || !topic.body) problems.push(`${module.id}: every topic needs a title and body`);
      if (topic.code && !topic.output) problems.push(`${module.id}/${topic.title}: code needs a verified output`);
      if (topic.code) {
        const code = String(topic.code);
        if (seenCode.has(code)) problems.push(`${module.id}/${topic.title}: duplicate code sample`);
        seenCode.add(code);
        if (/\b(?:TODO|TBD)\b/.test(code)) problems.push(`${module.id}/${topic.title}: unfinished code sample`);
      }
    }

    const sections = buildSections(module);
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
    }
    for (const entry of sections.debug) {
      if (entry.fix === entry.code) problems.push(`${entry.id}: debug fix equals broken code`);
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
      ...(colab.byModule[module.id] ? { colab: colab.byModule[module.id] } : {}),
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
        output: sections.logic.length + sections.interview.filter((entry) => entry.code).length + sections.checkpoint.filter((entry) => entry.options?.length).length,
        coding: sections.coding.length,
        debugging: sections.debug.length,
        quiz: sections.checkpoint.filter((entry) => entry.options?.length).length,
        written: sections.checkpoint.filter((entry) => entry.rubric?.length).length,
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
    targetTotal: 6500,
    bank: {
      total,
      target: 250,
      perModule: published.length ? Math.round(total / published.length) : 0,
      shortPerModule: 250 - (published.length ? Math.round(total / published.length) : 0),
      shortfall: published.length * 250 - total,
      modules: bankModules,
    },
  };

  if (problems.length) {
    const error = new Error(`deep-learning-course: ${problems.length} problem(s)`);
    error.problems = problems;
    throw error;
  }
  return {
    course,
    stats,
    modules: published,
    ...(capstone ? { capstone } : {}),
    ...(colab.packs.length ? { colabPacks: colab.packs } : {}),
  };
}

async function main() {
  try {
    const artifact = await build();
    if (WRITE) {
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, `${JSON.stringify(artifact, null, 1)}\n`);
      console.log(`deep-learning-course: published ${artifact.stats.modules} modules, ${artifact.stats.entries} entries → public/generated/deep-learning-course/index.json`);
      for (const [label, count] of Object.entries(artifact.stats.bySection)) console.log(`  · ${label}: ${count}`);
    } else {
      console.log(`deep-learning-course: valid — ${artifact.stats.modules} modules, ${artifact.stats.entries} entries (dry run; --write to publish)`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    for (const problem of error.problems ?? []) console.error(`  · ${problem}`);
    process.exit(1);
  }
}

module.exports = { build, SECTIONS };

if (require.main === module) main();
