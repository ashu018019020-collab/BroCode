#!/usr/bin/env node
/**
 * DBMS Masterclass pipeline.
 *
 * Authored source: `content/dbms-mastery/course.json`, `phase-*.json` and `practice.json`.
 * Published artifact: `public/generated/dbms-masterclass/index.json`.
 *
 * The generator refuses to publish a partial course: 8 phases, 26 sequential modules, 3+ topics
 * per module and real content in every bank and in all 16 expanded learning sections. Every module
 * also owns a chapter-specific SQLite sandbox: its starter query must run and return rows, and each
 * authored topic example is classified by executing it against that sandbox so the page never offers
 * a "Load example" button for pseudocode or for SQL this sandbox cannot run.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const initSqlJs = require('sql.js');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'content', 'dbms-mastery');
const OUT = path.join(ROOT, 'public', 'generated', 'dbms-masterclass');
const WRITE = process.argv.includes('--write');
const readJSON = (p) => JSON.parse(fs.readFileSync(p, 'utf8'));

const problems = [];
const fail = (m) => problems.push(m);
const clean = (value) => typeof value === 'string' && value.trim().length > 0;

const SQL_START = /^(select|with|insert\s+into|update\s+\w+\s+set|delete\s+from|create\s+(?:table|view|index|unique|role|database|schema|extension)|alter\s+table|drop\s+(?:table|view|index|column|role|database|schema)|explain|begin|commit|rollback|savepoint|release|pragma|attach|detach|analyze|vacuum|reindex|replace\s+into|grant|revoke)\b/i;
const stripComments = (sql) => sql.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ').trim();
const isAuthoredSql = (sql) => {
  const body = stripComments(sql);
  if (!body) return false;
  // Every statement must start with SQL: an example mixing prose with a SELECT after a semicolon is
  // a comparison or a multi-session schedule, not a script this box can run.
  const statements = body.split(';').map((statement) => statement.trim()).filter(Boolean);
  return statements.length > 0 && statements.every((statement) => SQL_START.test(statement));
};

/** Tables a statement creates, lowercased. */
const createdTables = (sql) => [
  ...sql.matchAll(/\bcreate\s+(?:table|view)\s+(?:if\s+not\s+exists\s+)?"?([a-zA-Z_][\w]*)"?/gi),
].map((match) => match[1].toLowerCase());

/** Tables a statement reads or writes; REFERENCES is ignored, as in the SQL Lab. */
const tableRefs = (sql) => {
  const refs = [];
  for (const match of sql.matchAll(/\b(?:from|join|into|update|alter\s+table)\s+"?([a-zA-Z_][\w]*)"?/gi)) {
    refs.push(match[1].toLowerCase());
  }
  return refs;
};

/**
 * Mirrors `moduleRun` in `src/core/learning/sql-setup.ts`: a query that creates its own table must
 * not find the sandbox's copy already there, so those setup statements step aside.
 */
function setupForQuery(setup, query) {
  const own = new Set(createdTables(query));
  return setup
    .flatMap((entry) => entry.split(';'))
    .map((statement) => statement.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .filter((statement) => {
      const created = createdTables(statement)[0];
      if (created && own.has(created)) return false;
      return !tableRefs(statement).some((table) => own.has(table));
    });
}

function classifyExample(SQL, setup, sql) {
  if (!isAuthoredSql(sql)) return 'pseudocode';
  const db = new SQL.Database();
  try {
    for (const statement of setupForQuery(setup, sql)) db.run(statement);
    db.run(sql);
    return 'sql';
  } catch (error) {
    return /no such (table|column)/i.test(String(error?.message ?? error)) ? 'tables' : 'engine';
  } finally {
    db.close();
  }
}

async function main() {
  const courseFile = readJSON(path.join(SRC, 'course.json'));
  const course = courseFile.course;
  const phaseFiles = fs.readdirSync(SRC).filter((f) => /^phase-\d{2}\.json$/.test(f)).sort();
  const phases = phaseFiles.map((f) => readJSON(path.join(SRC, f)));
  const modules = phases.flatMap((p) => (p.modules || []).map((m) => ({ ...m, phaseId: p.phase.id })));
  const practiceFile = readJSON(path.join(SRC, 'practice.json'));
  const practices = practiceFile.practices || {};

  if (!course) fail('course metadata missing');
  for (const key of ['id', 'title', 'tagline', 'description', 'level', 'hours', 'prerequisites', 'outcomes', 'standard']) {
    if (!course?.[key] || (Array.isArray(course[key]) && course[key].length === 0)) fail(`course: missing ${key}`);
  }
  if (course?.id !== 'dbms-masterclass') fail('course.id must be dbms-masterclass');
  if (phases.length !== 8) fail(`expected 8 phases, found ${phases.length}`);
  if (modules.length !== 26) fail(`expected 26 modules, found ${modules.length}`);
  if (!Array.isArray(courseFile.projects) || courseFile.projects.length < 4) fail('course.json needs 4 projects');
  if (!Array.isArray(courseFile.interviewRounds) || courseFile.interviewRounds.length < 1) fail('course.json needs interview rounds');

  const phaseIds = new Set();
  const moduleIds = new Set();
  const topicIds = new Set();
  const questionTexts = new Set();
  for (const [index, phase] of phases.entries()) {
    const p = phase.phase;
    if (!p?.id || !p?.title || !p?.goal) fail(`phase ${index + 1}: id/title/goal required`);
    if (p?.no !== index + 1) fail(`${p?.id}: phase number must be ${index + 1}`);
    if (phaseIds.has(p?.id)) fail(`duplicate phase id ${p?.id}`);
    phaseIds.add(p?.id);
    if (!Array.isArray(phase.modules) || phase.modules.length < 1) fail(`${p?.id}: no modules`);
  }

  for (const [index, m] of modules.entries()) {
    const expected = `dbms${String(index + 1).padStart(2, '0')}`;
    if (m.id !== expected) fail(`${m.id}: expected sequential id ${expected}`);
    if (moduleIds.has(m.id)) fail(`duplicate module id ${m.id}`);
    moduleIds.add(m.id);
    if (m.no !== index + 1) fail(`${m.id}: module number must be ${index + 1}`);
    if (!clean(m.title) || !clean(m.goal) || !clean(m.visual)) fail(`${m.id}: title/goal/visual required`);
    if (!Number.isFinite(m.hours) || m.hours < 1) fail(`${m.id}: hours must be a positive number`);
    if (!Array.isArray(m.topics) || m.topics.length < 3) fail(`${m.id}: needs 3+ topics`);
    if (!Array.isArray(m.realWorld) || m.realWorld.length < 2) fail(`${m.id}: needs two real-world examples`);
    if (!Array.isArray(m.challenges) || m.challenges.length < 2) fail(`${m.id}: needs two challenges`);
    if (!m.worked?.problem || !Array.isArray(m.worked?.steps) || !m.worked?.answer) fail(`${m.id}: worked example incomplete`);
    if (!m.project?.title || !m.project?.brief) fail(`${m.id}: project required`);

    const practice = practices[m.id];
    if (!practice) {
      fail(`${m.id}: practice sandbox missing from practice.json`);
    } else {
      if (!Array.isArray(practice.setup) || practice.setup.length < 2) fail(`${m.id}: practice.setup needs 2+ statements`);
      else if (!practice.setup.every(clean)) fail(`${m.id}: practice.setup has an empty statement`);
      if (!clean(practice.starter)) fail(`${m.id}: practice.starter required`);
    }

    for (const t of m.topics || []) {
      const key = `${m.id}:${t.id}`;
      if (!/^t\d{2}$/.test(t.id || '')) fail(`${m.id}: topic id must be tNN`);
      if (topicIds.has(key)) fail(`duplicate topic id ${key}`);
      topicIds.add(key);
      if (!clean(t.title) || !clean(t.simple) || !clean(t.pro)) fail(`${key}: title/simple/pro required`);
      if (t.simple === t.pro) fail(`${key}: simple and pro cannot be identical`);
      if (!Array.isArray(t.points) || t.points.length < 2) fail(`${key}: needs two teaching points`);
      if (!t.example?.sql || !t.example?.output) fail(`${key}: example sql/output required`);
    }

    const minimums = { learn: 3, interview: 1, labs: 1, logic: 1, debug: 1, revision: 1 };
    for (const [bank, min] of Object.entries(minimums)) {
      const list = m.banks?.[bank] || [];
      if (list.length < min) fail(`${m.id}: ${bank} needs ${min}+ items, found ${list.length}`);
    }
    for (const q of m.banks?.learn || []) {
      if (!clean(q.q) || !Array.isArray(q.options) || q.options.length !== 4) fail(`${m.id}: learn item needs four options`);
      if (!q.options.includes(q.answer)) fail(`${m.id}: learn answer must be an option`);
      if (new Set(q.options).size !== 4) fail(`${m.id}: learn options must be distinct`);
      if (!clean(q.why)) fail(`${m.id}: learn item needs an explanation`);
    }
    for (const bank of ['learn', 'interview', 'labs', 'logic', 'debug', 'revision']) {
      for (const item of m.banks?.[bank] || []) {
        const text = (item.q || item.title || '').trim().toLowerCase();
        if (!text) fail(`${m.id}/${bank}: item has no question or title`);
        if (questionTexts.has(text)) fail(`duplicate question/title across the course: ${item.q || item.title}`);
        questionTexts.add(text);
      }
    }
  }

  for (const id of Object.keys(practices)) {
    if (!moduleIds.has(id)) fail(`practice.json has a sandbox for unknown module ${id}`);
  }

  /** Build the 16 required sections from the authored fields, never from placeholder text. */
  function expandSections(m) {
    const qa = (items) => items.map((item) => `${item.q} — ${item.answer}`);
    const labLines = m.banks.labs.map((item) => `${item.title}: ${item.task} | Reference: ${item.solution} | Expected: ${item.expected}`);
    const debugLines = m.banks.debug.map((item) => `${item.title}: ${item.broken} | Why: ${item.error} | Fix: ${item.fix}`);
    const section = (id, title, items) => {
      const cleaned = items.filter(clean);
      if (!cleaned.length) fail(`${m.id}: section ${id} (${title}) would be empty`);
      return { id, title, items: cleaned };
    };
    return [
      section('introduction', '1. Introduction', [
        m.goal,
        `This is chapter ${String(m.no).padStart(2, '0')} of 26 in the DBMS Masterclass, phase ${m.phaseId.replace('phase-', '')}.`,
        `Estimated study time: ${m.hours} hour${m.hours === 1 ? '' : 's'}.`,
      ]),
      section('concepts', '2. Concepts', m.topics.map((t) => `${t.title}: ${t.pro}`)),
      section('rules', '3. Definitions and rules', m.topics.flatMap((t) => t.points.map((p) => `${t.title}: ${p}`))),
      section('visual', '4. Visual explanation', [m.visual]),
      section('simple-examples', '5. Simple examples', m.topics.map((t) => `${t.title}: ${t.simple}`)),
      section('real-world', '6. Real-world examples', m.realWorld),
      section('worked', '7. Worked examples with complete solutions', [
        m.worked.problem,
        ...m.worked.steps.map((step, i) => `Step ${i + 1}: ${step}`),
        `Answer: ${m.worked.answer}`,
        ...m.topics.map((t) => `${t.title} — SQL/pseudocode: ${t.example.sql} → ${t.example.output}`),
      ]),
      section('interview', '8. Interview questions', qa(m.banks.interview)),
      section('practice', '9. Practice exercises across five difficulty levels', [
        'Very Easy: recall one definition from section 3 and explain it without notes.',
        'Easy: reproduce the first worked example and change one input.',
        `Medium: solve the authored logic item — ${m.banks.logic.map((x) => `${x.q} (${x.answer})`).join(' ')}`,
        'Hard: complete the module project brief with a written justification for every key and constraint.',
        'Expert: defend one design trade-off against an alternative and name its failure mode.',
      ]),
      section('coding', '10. Coding or SQL practical exercises', labLines),
      section('debug', '11. Debugging and common mistakes', debugLines),
      section('challenges', '12. Challenges', m.challenges),
      section('projects', '13. Simple, medium and hard projects', [
        `${m.project.tier} project — ${m.project.title}: ${m.project.brief}`,
        'Simple variant: build the smallest schema that preserves the stated invariants and test three rows.',
        'Medium variant: add constraints, seed data and five queries that exercise each relationship.',
        'Hard variant: add indexes, a transaction boundary, a failure test and an architecture note.',
      ]),
      section('project-improvements', '14. Project improvements from V1 to V4', [
        'V1 — correct schema and keys; seed data; basic queries.',
        'V2 — add constraints, normalization justification and error cases.',
        'V3 — add indexes, query plans and measured timings on the real local engine.',
        'V4 — add transaction/concurrency tests, security controls, backup/recovery and a defence script.',
      ]),
      section('interview-practical', '15. Interview-based practical tasks', [
        ...m.banks.interview.map((item) => `Whiteboard task: ${item.q} — ${item.answer}`),
        `Design drill: ${m.challenges[0]}`,
        `Failure drill: ${m.challenges[1]}`,
      ]),
      section('revision', '16. Revision checklist', [
        ...m.topics.map((t) => `Can explain ${t.title} and give one example.`),
        ...qa(m.banks.revision),
        'Can name the common mistakes in this module and the test that catches each one.',
      ]),
    ];
  }

  for (const m of modules) m.sections = expandSections(m);

  const exitOnProblems = () => {
    if (!problems.length) return;
    console.error(`dbms-masterclass: ${problems.length} problem(s)`);
    for (const p of problems) console.error(`  · ${p}`);
    process.exit(1);
  };
  exitOnProblems();

  let SQL;
  try {
    SQL = await initSqlJs({ locateFile: (file) => path.join(ROOT, 'node_modules', 'sql.js', 'dist', file) });
  } catch (error) {
    fail(`could not load the bundled SQLite engine: ${error?.message ?? error}`);
  }

  if (SQL) {
    for (const m of modules) {
      const practice = practices[m.id];
      if (!practice) continue;
      m.practice = { setup: practice.setup, starter: practice.starter };

      const starterDb = new SQL.Database();
      try {
        for (const statement of practice.setup) starterDb.run(statement);
        const result = starterDb.exec(practice.starter);
        const rows = result[result.length - 1]?.values.length ?? 0;
        if (rows === 0) fail(`${m.id}: practice starter must return at least one row`);
      } catch (error) {
        fail(`${m.id}: practice sandbox failed — ${error?.message ?? error}`);
      } finally {
        starterDb.close();
      }

      for (const t of m.topics) {
        t.example.mode = classifyExample(SQL, practice.setup, t.example.sql);
      }
    }
  }

  exitOnProblems();

  const counts = {
    phases: phases.length,
    modules: modules.length,
    topics: modules.reduce((n, m) => n + m.topics.length, 0),
    sections: modules.reduce((n, m) => n + m.sections.length, 0),
    learn: modules.reduce((n, m) => n + m.banks.learn.length, 0),
    interview: modules.reduce((n, m) => n + m.banks.interview.length, 0),
    labs: modules.reduce((n, m) => n + m.banks.labs.length, 0),
    logic: modules.reduce((n, m) => n + m.banks.logic.length, 0),
    debug: modules.reduce((n, m) => n + m.banks.debug.length, 0),
    revision: modules.reduce((n, m) => n + m.banks.revision.length, 0),
  };
  counts.bank = counts.learn + counts.interview + counts.labs + counts.logic + counts.debug + counts.revision;
  counts.projects = courseFile.projects.length;
  counts.interviewRounds = courseFile.interviewRounds.length;
  counts.estimatedMinutes = modules.reduce((n, m) => n + m.hours * 60, 0);

  const artifact = {
    course: { ...course, hours: Math.round(counts.estimatedMinutes / 60), estimatedMinutes: counts.estimatedMinutes },
    stats: counts,
    phases: phases.map((p) => ({
      ...p.phase,
      modules: p.modules.map((m) => m.id),
    })),
    projects: courseFile.projects,
    interviewRounds: courseFile.interviewRounds,
    modules,
  };

  const exampleModes = modules.flatMap((m) => m.topics.map((t) => t.example.mode));
  const modeSummary = ['sql', 'pseudocode', 'tables', 'engine']
    .map((mode) => `${exampleModes.filter((value) => value === mode).length} ${mode}`)
    .join(', ');

  if (WRITE) {
    fs.mkdirSync(OUT, { recursive: true });
    fs.writeFileSync(path.join(OUT, 'index.json'), `${JSON.stringify(artifact, null, 1)}\n`);
    console.log(`dbms-masterclass: published ${counts.phases} phases, ${counts.modules} modules, ${counts.topics} topics, ${counts.sections} sections, ${counts.bank} bank items → public/generated/dbms-masterclass/index.json`);
    console.log(`dbms-masterclass: ${counts.modules} chapter sandboxes verified, examples: ${modeSummary}`);
  } else {
    console.log(`dbms-masterclass: valid — ${counts.phases} phases, ${counts.modules} modules, ${counts.topics} topics, ${counts.sections} sections, ${counts.bank} bank items (dry run; --write to publish)`);
    console.log(`dbms-masterclass: ${counts.modules} chapter sandboxes verified, examples: ${modeSummary}`);
  }
}

main().catch((error) => {
  console.error(`dbms-masterclass: ${error?.stack ?? error}`);
  process.exit(1);
});
