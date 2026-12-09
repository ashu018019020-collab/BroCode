#!/usr/bin/env node
/**
 * Agentic AI — execute every authored Python sample and store what it actually printed.
 *
 * Source: `content/agentic-ai/*.mjs` (plain data, imported, never rewritten).
 * Output: `content/agentic-ai/outputs.json` (generated, committed).
 *
 * Filled keys:
 *   topic:<module>:<index>    → stdout of a Learn topic's adjacent code
 *   coding:<module>:<index>   → stdout of a coding task's solution
 *   practice:<module>:<index> → stdout of a practice solution
 *   debug:<module>:<index>    → { error, brokenOutput, fixedOutput }
 *
 * Hosted-API and framework samples are reference syntax and never pretend to execute.
 * Run after editing a sample: `npm run agentic:fill`.
 */
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const SRC = path.join(ROOT, 'content', 'agentic-ai');
const OUT = path.join(SRC, 'outputs.json');
const { pythonCommand } = require('./lib/python.cjs');
const PYTHON = pythonCommand();

if (!PYTHON) {
  console.error('agentic:fill — no Python interpreter was found on PATH. Set PYTHON and rerun.');
  process.exit(1);
}

const PY_RUNNER = `import json, sys, io, traceback, contextlib
samples = json.load(open(sys.argv[1], encoding="utf-8"))
results = []
LIMIT = 20000
for sample in samples:
    buf = io.StringIO()
    count = 0
    def tracer(frame, event, arg):
        global count
        if event == "line":
            count += 1
            if count > LIMIT:
                raise TimeoutError("sample exceeded the execution budget")
        return tracer
    try:
        sys.settrace(tracer)
        with contextlib.redirect_stdout(buf):
            exec(compile(sample["code"], "<agentic-ai>", "exec"), {"__name__": "__main__"})
        results.append({"state": "ok", "stdout": buf.getvalue().rstrip()})
    except BaseException as exc:
        lines = "".join(traceback.format_exception_only(type(exc), exc)).strip().splitlines()
        name = type(exc).__name__
        error = next((line for line in lines if line.split(":", 1)[0].rsplit(".", 1)[-1] == name), lines[-1] if lines else "")
        results.append({"state": "raised", "stdout": buf.getvalue()[:40000].rstrip(), "error": error})
    finally:
        sys.settrace(None)
json.dump(results, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)
`;

function runSamples(samples) {
  if (!samples.length) return new Map();
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'agentic-fill-'));
  try {
    const runner = path.join(tmp, 'runner.py');
    const input = path.join(tmp, 'samples.json');
    const output = path.join(tmp, 'results.json');
    fs.writeFileSync(runner, PY_RUNNER, 'utf8');
    fs.writeFileSync(input, JSON.stringify(samples.map((sample) => ({ code: sample.code }))), 'utf8');
    try {
      execFileSync(PYTHON, [runner, input, output], {
        encoding: 'utf8', timeout: 180000, stdio: ['ignore', 'ignore', 'pipe'],
      });
    } catch (error) {
      const detail = String(error.stderr || error.message || error).trim().split('\n').pop();
      throw new Error(`could not execute the Agentic AI samples: ${detail}`);
    }
    const executed = JSON.parse(fs.readFileSync(output, 'utf8'));
    if (!Array.isArray(executed) || executed.length !== samples.length) {
      throw new Error(`the Python runner returned ${executed?.length ?? 0} result(s) for ${samples.length} sample(s)`);
    }
    return new Map(samples.map((sample, index) => [sample.key, executed[index]]));
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

async function main() {
  const source = await import(pathToFileURL(path.join(SRC, 'course.mjs')).href);
  const samples = [];
  const problems = [];

  for (const module of source.modules) {
    for (const [index, topic] of (module.topics ?? []).entries()) {
      if (!topic.code) { problems.push(`${module.id}: topic "${topic.title}" has no adjacent code`); continue; }
      samples.push({ key: `topic:${module.id}:${index}`, kind: 'topic', code: topic.code, module: module.id, title: topic.title });
    }
    for (const [index, task] of (module.coding ?? []).entries()) {
      if (!task.solution) { problems.push(`${module.id}: coding "${task.title}" has no solution`); continue; }
      samples.push({ key: `coding:${module.id}:${index}`, kind: 'coding', code: task.solution, module: module.id, title: task.title });
    }
    for (const [index, item] of (module.practice ?? []).entries()) {
      if (!item.solution) { problems.push(`${module.id}: practice "${item.title}" has no solution`); continue; }
      samples.push({ key: `practice:${module.id}:${index}`, kind: 'practice', code: item.solution, module: module.id, title: item.title });
    }
    for (const [index, item] of (module.debug ?? []).entries()) {
      if (!item.broken || !item.fix) { problems.push(`${module.id}: debug "${item.title}" needs broken and fix`); continue; }
      samples.push({ key: `debug-broken:${module.id}:${index}`, kind: 'broken', code: item.broken, module: module.id, title: item.title });
      samples.push({ key: `debug-fix:${module.id}:${index}`, kind: 'fix', code: item.fix, module: module.id, title: item.title });
    }
  }

  const results = runSamples(samples);
  const outputs = { version: 1, topics: {}, coding: {}, practice: {}, debug: {} };
  let topics = 0; let coding = 0; let practice = 0; let debug = 0;

  for (const sample of samples) {
    const result = results.get(sample.key);
    if (!result) { problems.push(`${sample.module}: ${sample.title} has no execution result`); continue; }
    const key = sample.key.split(':').slice(1).join(':');
    if (sample.kind === 'topic') {
      if (result.state !== 'ok') { problems.push(`${sample.module}: topic "${sample.title}" raised: ${result.error}`); continue; }
      outputs.topics[key] = result.stdout;
      topics += 1;
    } else if (sample.kind === 'coding') {
      if (result.state !== 'ok') { problems.push(`${sample.module}: coding "${sample.title}" raised: ${result.error}`); continue; }
      outputs.coding[key] = result.stdout;
      coding += 1;
    } else if (sample.kind === 'practice') {
      if (result.state !== 'ok') { problems.push(`${sample.module}: practice "${sample.title}" raised: ${result.error}`); continue; }
      outputs.practice[key] = result.stdout;
      practice += 1;
    } else if (sample.kind === 'broken') {
      const error = result.state === 'raised'
        ? result.error
        : 'This version runs but produces the wrong result. Compare its output with the corrected version.';
      outputs.debug[key] = { ...(outputs.debug[key] ?? {}), error, brokenOutput: result.stdout };
    } else if (sample.kind === 'fix') {
      if (result.state !== 'ok') { problems.push(`${sample.module}: fix for "${sample.title}" raised: ${result.error}`); continue; }
      if (!outputs.debug[key]?.error) { problems.push(`${sample.module}: debug "${sample.title}" has no recorded error`); continue; }
      outputs.debug[key].fixedOutput = result.stdout;
      debug += 1;
    }
  }

  if (problems.length) {
    console.error(`agentic:fill — ${problems.length} problem(s)`);
    for (const problem of problems) console.error(`  · ${problem}`);
    process.exit(1);
  }
  fs.writeFileSync(OUT, `${JSON.stringify(outputs, null, 1)}\n`, 'utf8');
  console.log(`agentic:fill — ${topics} topics, ${coding} coding, ${practice} practice, ${debug} debug pairs → content/agentic-ai/outputs.json`);
}

main().catch((error) => {
  console.error(`agentic:fill — ${error.message}`);
  process.exit(1);
});
