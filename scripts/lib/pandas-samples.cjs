'use strict';
/**
 * The authored pandas course, loaded and flattened exactly the way the generator reads it.
 *
 * Both audits of this course must execute the SAME set of samples — one under the local CPython
 * (`scripts/pandas-audit.cjs`), one under the browser runtime the learner actually gets
 * (`scripts/pandas-pyodide-audit.mjs`). When the growth layer merge lived in each script, adding a
 * `deepening-*.json` file silently added it to one audit and not the other; the whole point of the
 * second audit is that a sample cannot pass in one runtime and go unchecked in the other.
 */
const fs = require('node:fs');
const path = require('node:path');

/**
 * `content/pandas-mastery`: `course.json`, `modules-*.json` in file order, then the `deepening-*.json`
 * packs merged into their module (topics, debug, tasks — the same order the generator uses).
 */
function loadPandasCourse(root) {
  const src = path.join(root, 'content', 'pandas-mastery');
  const readJSON = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

  const course = readJSON(path.join(src, 'course.json')).course;
  const moduleFiles = fs.readdirSync(src).filter((name) => /^modules-.*\.json$/.test(name)).sort();
  const modules = moduleFiles.flatMap((name) => readJSON(path.join(src, name)));

  const deepeningFiles = fs.readdirSync(src).filter((name) => /^deepening.*\.json$/.test(name)).sort();
  for (const file of deepeningFiles) {
    const layer = readJSON(path.join(src, file));
    for (const [id, pack] of Object.entries(layer)) {
      const target = modules.find((module) => module.id === id);
      if (!target) continue;
      target.topics.push(...(pack.topics || []));
      target.debug.push(...(pack.debug || []));
      target.tasks.push(...(pack.tasks || []));
    }
  }

  return { course, modules, moduleFiles, deepeningFiles };
}

/**
 * Every executable sample the course ships, with the output it claims to print.
 *
 * `stored: null` marks a sample that only has to run (a coding starter). A broken debug sample whose
 * authored `error` starts with "Wrong output:" is meant to PRINT something wrong rather than raise,
 * so its `brokenOutput` is the expectation; every other broken sample must raise.
 */
function collectPandasSamples(modules) {
  const samples = [];
  const counts = { topics: 0, tasks: 0, debug: 0, starters: 0, solutions: 0, projects: 0, projectSteps: 0 };

  for (const module of modules) {
    const topicList = Array.isArray(module.topics) ? module.topics : [];
    for (const [index, topic] of topicList.entries()) {
      counts.topics += 1;
      samples.push({
        key: `${module.id}:topic:${index}`,
        kind: 'topic',
        module: module.id,
        title: topic?.title || 'untitled',
        code: topic?.code,
        stored: topic?.output ?? null,
      });
    }

    const taskList = Array.isArray(module.tasks) ? module.tasks : [];
    counts.tasks += taskList.length;
    for (const [index, task] of taskList.entries()) {
      if (!task) continue;
      if (task.starter) {
        counts.starters += 1;
        samples.push({
          key: `${module.id}:starter:${index}`,
          kind: 'starter',
          module: module.id,
          title: task.title || String(index + 1),
          code: task.starter,
          stored: null,
        });
      }
      if (task.solution) {
        counts.solutions += 1;
        samples.push({
          key: `${module.id}:solution:${index}`,
          kind: 'solution',
          module: module.id,
          title: task.title || String(index + 1),
          code: task.solution,
          stored: task.expected ?? null,
        });
      }
    }

    const debugList = Array.isArray(module.debug) ? module.debug : [];
    counts.debug += debugList.length;
    for (const [index, entry] of debugList.entries()) {
      const printsInsteadOfRaising = /^Wrong output:/i.test(entry?.error || '');
      samples.push({
        key: `${module.id}:debug:${index}:broken`,
        kind: 'debug-broken',
        module: module.id,
        title: entry?.title || String(index + 1),
        code: entry?.broken,
        stored: printsInsteadOfRaising ? entry?.brokenOutput ?? null : null,
        expectsRaise: !printsInsteadOfRaising,
        // The Pyodide audit compares this class with the one the shipped runtime actually raises;
        // a wrong-output lesson has no exception to compare.
        expectedError: printsInsteadOfRaising ? null : entry?.error ?? null,
      });
      samples.push({
        key: `${module.id}:debug:${index}:fix`,
        kind: 'debug-fix',
        module: module.id,
        title: entry?.title || String(index + 1),
        code: entry?.fix,
        stored: entry?.fixedOutput ?? null,
      });
    }

    for (const project of [module.mini, module.lab]) {
      if (!project || !project.title) continue;
      counts.projects += 1;
      counts.projectSteps += (project.steps || project.milestones || []).length;
    }
  }

  return { samples, counts };
}

module.exports = { loadPandasCourse, collectPandasSamples };
