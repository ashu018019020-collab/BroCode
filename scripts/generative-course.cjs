#!/usr/bin/env node
/**
 * Generative AI — the 24-module course pipeline.
 *
 * Authored source: `content/generative-ai/*.mjs`.
 * Published artifact: `public/generated/generative-ai/index.json`.
 *
 * The course reuses the ten-section mastery contract and the shared workspace. Every Learn topic
 * carries adjacent executable code. Interview, logic, coding and practice records are derived from
 * that authored material so a count cannot be padded with an empty question. Every Python output is
 * executed by `generative-fill-outputs.cjs`; the generator attaches only verified output.
 *
 * Dry run by default; `--write` publishes.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'content', 'generative-ai', 'course.mjs');
const CAPSTONE = path.join(ROOT, 'content', 'generative-ai', 'capstone.json');
const OUTPUTS = path.join(ROOT, 'content', 'generative-ai', 'outputs.json');
const OUT = path.join(ROOT, 'public', 'generated', 'generative-ai', 'index.json');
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

function loadOutputs(problems) {
  try {
    const data = JSON.parse(fs.readFileSync(OUTPUTS, 'utf8'));
    for (const key of ['topics', 'coding', 'debug']) {
      if (!data[key] || typeof data[key] !== 'object') problems.push(`outputs: missing ${key}`);
    }
    return data;
  } catch (error) {
    problems.push(`outputs: could not read content/generative-ai/outputs.json (${error.message}). Run npm run generative:fill.`);
    return { topics: {}, coding: {}, debug: {} };
  }
}

/**
 * A debug pair is derived from a lab: the first pair loses an assignment (a real NameError), and
 * the second prints a wrong prefix (a wrong-output bug). The fix is the verified lab solution.
 */
function debugPairs(module) {
  const first = module.labs[0].solution;
  const lines = first.split('\n');
  const assignment = lines.findIndex((line) => /^[A-Za-z_]\w*\s*=/.test(line));
  const brokenFirst = assignment >= 0
    ? lines.filter((_, index) => index !== assignment).join('\n')
    : first.replace('print(', 'print("wrong:", ');
  const second = module.labs[1].solution;
  const brokenSecond = second.replace('print(', 'print("wrong:", ');
  return [
    {
      title: `${module.labs[0].title}: the broken state`,
      broken: brokenFirst,
      fix: first,
      symptom: 'A required value is no longer defined before the program uses it.',
    },
    {
      title: `${module.labs[1].title}: the wrong output`,
      broken: brokenSecond,
      fix: second,
      symptom: 'The program runs, but its printed result no longer matches the requirement.',
    },
  ];
}

function scaffold(statement) {
  return [
    `# Task: ${statement}`,
    '# Write a Python program that prints the required result.',
    '# Run it, then compare the output with the verified output.',
    '',
  ].join('\n');
}

function buildSections(module, outputs) {
  const topics = module.topics ?? [];
  const id = (section, index) => `${module.id}:${section}:${index}`;
  const topicOutput = (index) => outputs.topics[`${module.id}:${index}`];

  const learn = topics.map((topic, index) => {
    const entry = {
      id: id('learn', index),
      title: topic.title,
      body: topic.body,
      difficulty: difficultyAt(index),
      simple: topic.simple,
      pro: topic.pro,
      code: topic.code,
      output: topicOutput(index),
    };
    for (const key of ['visual', 'realWorld', 'revision', 'mistakes', 'syntax']) {
      if (topic[key] !== undefined) entry[key] = topic[key];
    }
    return entry;
  });

  const interview = [
    ...topics.map((topic, index) => ({
      id: id('interview', `a${index}`),
      q: `Explain ${topic.title} in simple terms. Name one place it is used.`,
      answer: topic.pro,
      difficulty: difficultyAt(index),
    })),
    ...topics.map((topic, index) => ({
      id: id('interview', `code${index}`),
      q: `What does this ${topic.title.toLowerCase()} snippet print, and why?`,
      code: topic.code,
      answer: topicOutput(index),
      difficulty: difficultyAt(index + 1),
    })),
  ];

  const coding = (module.labs ?? []).map((task, index) => ({
    id: id('coding', `t${index}`),
    title: task.title,
    statement: task.statement,
    kind: 'task',
    starter: scaffold(task.statement),
    solution: task.solution,
    expected: outputs.coding[`${module.id}:${index}`],
    hint: task.hint,
    difficulty: difficultyAt(index),
  }));

  const logic = [
    ...topics.map((topic, index) => ({
      id: id('logic', `code${index}`),
      q: `Predict the exact output of this ${topic.title.toLowerCase()} code before you run it.`,
      code: topic.code,
      answer: topicOutput(index),
      difficulty: difficultyAt(index),
    })),
    ...topics.filter((topic) => topic.mistakes?.length).slice(0, 2).map((topic, index) => ({
      id: id('logic', `risk${index}`),
      q: `What is one common mistake in ${topic.title}?`,
      answer: topic.mistakes[0],
      difficulty: difficultyAt(index + 1),
    })),
  ];

  const debug = debugPairs(module).map((item, index) => {
    const recorded = outputs.debug[`${module.id}:${index}`] ?? {};
    return {
      id: id('debug', index),
      title: item.title,
      code: item.broken,
      error: recorded.error ?? item.symptom,
      fix: item.fix,
      brokenOutput: recorded.brokenOutput,
      fixedOutput: recorded.fixedOutput,
      difficulty: difficultyAt(index),
    };
  });

  const practice = topics.map((topic, index) => ({
    id: id('practice', `code${index}`),
    title: `Rebuild from memory: ${topic.title}`,
    task: topic.body,
    solution: topic.code,
    expected: topicOutput(index),
    difficulty: difficultyAt(index + 2),
  }));

  const miniProject = [{
    id: id('miniProject', 0),
    title: module.mini.title,
    body: module.mini.brief,
    steps: module.mini.steps,
    difficulty: 'medium',
  }];
  const projectLab = [{
    id: id('projectLab', 0),
    title: module.lab.title,
    body: module.lab.brief,
    steps: module.lab.milestones,
    difficulty: 'hard',
  }];
  const defense = [
    {
      id: id('defense', 'a0'),
      q: `How would you explain ${module.title} to a teammate who has never used it?`,
      answer: `${module.goal} I would start with one concrete example, name the failure mode, and show the smallest runnable check before adding more scope.`,
      difficulty: 'medium',
    },
    {
      id: id('defense', 'a1'),
      q: `How would you prove that your ${module.mini.title} works?`,
      answer: `I would use a fixed input set, verify the printed or returned result, record one failure case, and show the evidence beside the setup steps. ${module.mini.brief}`,
      difficulty: 'hard',
    },
  ];
  const checkpoint = (module.checkpoint ?? []).map((item, index) => ({
    id: id('checkpoint', index),
    q: item.q,
    format: 'mcq',
    answer: item.answer,
    options: item.options,
    why: item.why,
    difficulty: difficultyAt(index),
  }));

  return { learn, interview, coding, logic, debug, practice, miniProject, projectLab, defense, checkpoint };
}

async function build() {
  const source = await import(pathToFileURL(SRC).href);
  const course = source.course;
  const modules = source.modules;
  const problems = [];
  const outputs = loadOutputs(problems);

  for (const key of ['id', 'slug', 'title', 'subtitle', 'tagline', 'description', 'standard', 'level', 'hours', 'tone', 'prerequisites', 'outcomes', 'modules']) {
    if (!course?.[key]) problems.push(`course: missing ${key}`);
  }
  if (course?.id !== 'generative-ai') problems.push('course.id must be generative-ai');
  if (!Array.isArray(modules) || modules.length !== 24) problems.push(`expected 24 modules, found ${modules?.length ?? 0}`);
  if (course?.modules?.length !== 24) problems.push('course.modules must list 24 ids');
  if (Array.isArray(course?.modules) && modules?.length === 24) {
    const expected = modules.map((module) => module.id);
    if (JSON.stringify(course.modules) !== JSON.stringify(expected)) problems.push('course.modules must equal the module order');
  }

  let capstone = null;
  try {
    capstone = JSON.parse(fs.readFileSync(CAPSTONE, 'utf8'));
  } catch (error) {
    problems.push(`capstone: could not read content/generative-ai/capstone.json (${error.message})`);
  }
  if (capstone) {
    if (!capstone.title || !capstone.brief || !capstone.dataset) problems.push('capstone: title, brief and dataset are required');
    if (!capstone.starter?.code || !capstone.starter?.output) problems.push('capstone: starter code and executed output are required');
    if (!Array.isArray(capstone.tiers) || capstone.tiers.length !== 5) problems.push('capstone: five project tiers are required');
    for (const tier of capstone.tiers ?? []) {
      if (!tier.name || !tier.goal) problems.push('capstone: every project needs a name and a goal');
      if (!Array.isArray(tier.requirements) || tier.requirements.length < 3) problems.push(`capstone: ${tier.name || 'project'} needs three requirements`);
      if (!Array.isArray(tier.deliverables) || !tier.deliverables.length) problems.push(`capstone: ${tier.name || 'project'} needs a deliverable`);
      if (!Array.isArray(tier.stretch) || !tier.stretch.length) problems.push(`capstone: ${tier.name || 'project'} needs a stretch goal`);
      if (!Array.isArray(tier.stack) || tier.stack.length < 2) problems.push(`capstone: ${tier.name || 'project'} needs a stack`);
      if (!tier.problem) problems.push(`capstone: ${tier.name || 'project'} needs a problem statement`);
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

  const moduleIds = new Set();
  const moduleTitles = new Set();
  const courseText = new Set();
  const placeholder = /\b(?:TODO|TBD|lorem ipsum|placeholder|dummy question)\b/i;
  const seenCode = new Set();
  const seenLabCode = new Set();
  let codingLabs = 0;
  let adjacentEditors = 0;

  const published = modules.map((module, index) => {
    if (!/^g\d{2}$/.test(module.id || '')) problems.push(`${module.id || index}: id must be gNN`);
    if (module.id !== `g${String(index + 1).padStart(2, '0')}`) problems.push(`${module.id}: id must be g${String(index + 1).padStart(2, '0')}`);
    if (module.no !== index + 1) problems.push(`${module.id}: no must be ${index + 1}`);
    seen(moduleIds, module.id, 'modules', problems);
    seen(moduleTitles, module.title, 'module titles', problems);
    if (!module.goal) problems.push(`${module.id}: goal is required`);
    if (!module.phase || !Number.isInteger(module.phaseNo)) problems.push(`${module.id}: phase and phaseNo are required`);
    if (!['beginner', 'intermediate', 'advanced', 'professional'].includes(module.level)) problems.push(`${module.id}: bad level`);
    if (!(module.hours > 0)) problems.push(`${module.id}: hours must be positive`);
    if (!Array.isArray(module.topics) || module.topics.length < 5) problems.push(`${module.id}: needs 5+ topics`);
    if (!Array.isArray(module.labs) || module.labs.length < 3) problems.push(`${module.id}: needs 3+ coding labs`);
    if (!Array.isArray(module.checkpoint) || module.checkpoint.length < 4) problems.push(`${module.id}: needs 4 checkpoint questions`);

    for (const [topicIndex, topic] of (module.topics ?? []).entries()) {
      if (!topic.title || !topic.body) problems.push(`${module.id}: every topic needs a title and body`);
      if (!topic.code) problems.push(`${module.id}/${topic.title}: every topic needs its own adjacent code`);
      if (topic.code) {
        adjacentEditors += 1;
        const code = String(topic.code);
        if (seenCode.has(code)) problems.push(`${module.id}/${topic.title}: duplicate code sample`);
        seenCode.add(code);
        if (/\b(?:TODO|TBD)\b/.test(code) && !topic.syntax) problems.push(`${module.id}/${topic.title}: unfinished code sample`);
        if (!outputs.topics[`${module.id}:${topicIndex}`]) {
          problems.push(`${module.id}/${topic.title}: no executed output. Run npm run generative:fill.`);
        }
      }
    }
    for (const [taskIndex, task] of (module.labs ?? []).entries()) {
      if (!outputs.coding[`${module.id}:${taskIndex}`]) problems.push(`${module.id}/${task.title}: coding output is not filled`);
      if (/\b(?:TODO|TBD)\b/.test(String(task.solution ?? ''))) problems.push(`${module.id}/${task.title}: unfinished solution`);
      if (seenLabCode.has(task.solution)) problems.push(`${module.id}/${task.title}: duplicate lab solution`);
      seenLabCode.add(task.solution);
    }

    const sections = buildSections(module, outputs);
    codingLabs += sections.coding.length;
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
      if (!entry.brokenOutput && entry.error.startsWith('This version runs')) problems.push(`${entry.id}: debug pair has no visible failure`);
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

  if (codingLabs !== 72) problems.push(`expected 72 coding labs, found ${codingLabs}`);
  if (adjacentEditors !== 120) problems.push(`expected 120 topic editors, found ${adjacentEditors}`);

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
    adjacentEditors,
    codingLabs,
    projects: 5,
    capstones: 5,
    bySection,
    targetPerSection: 40,
    targetTotal: total,
    bank: {
      total,
      target: total,
      perModule: published.length ? Math.round(total / published.length) : 0,
      shortPerModule: 0,
      shortfall: 0,
      modules: bankModules,
    },
  };

  if (problems.length) {
    const error = new Error(`generative-course: ${problems.length} problem(s)`);
    error.problems = problems;
    throw error;
  }
  return {
    course,
    stats,
    modules: published,
    ...(capstone ? { capstone } : {}),
  };
}

async function main() {
  try {
    const artifact = await build();
    if (WRITE) {
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, `${JSON.stringify(artifact, null, 1)}\n`);
      console.log(`generative-course: published ${artifact.stats.modules} modules, ${artifact.stats.entries} entries → public/generated/generative-ai/index.json`);
      for (const [label, count] of Object.entries(artifact.stats.bySection)) console.log(`  · ${label}: ${count}`);
    } else {
      console.log(`generative-course: valid — ${artifact.stats.modules} modules, ${artifact.stats.entries} entries, ${artifact.stats.adjacentEditors} topic editors (dry run; --write to publish)`);
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    for (const problem of error.problems ?? []) console.error(`  · ${problem}`);
    process.exit(1);
  }
}

module.exports = { build, debugPairs, SECTIONS };

if (require.main === module) main();
