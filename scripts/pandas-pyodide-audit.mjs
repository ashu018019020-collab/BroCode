#!/usr/bin/env node
/**
 * pandas:pyodide-audit — execute the whole Pandas Mastery course under the BROWSER runtime.
 *
 * `npm run pandas:audit` proves the samples against the local CPython. That is not the runtime a
 * learner gets: the app runs Pyodide (WASM, bundled in `public/pyodide`), whose pandas build differs
 * from any installed one. A topic can print a correct-looking frame under native pandas and a
 * different repr — or a deprecation error — under the wheel that actually ships. This script is the
 * parity check between those two, and it is why the 2.2 drift was caught before a learner saw it.
 *
 * Debug challenges are checked here too: every broken sample that is meant to raise must raise the
 * SAME exception class the lesson declares. The native guard already proves the reason matches
 * Python 3.12–3.15 / pandas 2.2–3.0; without this second check a learner on the shipped Pyodide
 * wheel could be told "TypeError" while the runtime raises "KeyError".
 *
 * COST — run it deliberately, never in the default suite:
 *   · ~1400 samples through one Pyodide instance: ~10–40 s and ~300–700 MB RSS (the WASM heap is
 *     not reclaimable, so the script holds it for the whole run);
 *   · it copies `public/pyodide` (~48 MB) into the OS temp dir, because `public/` belongs to a
 *     `"type": "module"` package and Node would otherwise parse `pyodide.asm.js` as ESM;
 *   · no network and no writes: everything it needs is already committed.
 * So it is an npm script, not a test — `npm test` stays ~25 s, and this runs when a pandas sample,
 * the wheels or the course generator change. Measured here: 1420 samples in 10.6 s, 312 MB RSS.
 *
 * The samples come from `scripts/lib/pandas-samples.cjs`, the same loader `scripts/pandas-audit.cjs`
 * reads, so both runtimes are held to the same set. Exit 1 on any disagreement, naming the sample
 * and the first line that differs — a parity failure must say what to fix, not dump two frames.
 *
 * Usage: npm run pandas:pyodide-audit
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { loadPandasCourse, collectPandasSamples } = require('./lib/pandas-samples.cjs');
const { errorClass } = require('./lib/pandas-error.cjs');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUNDLED = path.join(ROOT, 'public', 'pyodide');
const started = Date.now();

/* ------------------------------ authored source ----------------------------- */
const { course, modules } = loadPandasCourse(ROOT);
const { samples, counts } = collectPandasSamples(modules);
const runnable = samples.filter((sample) => sample.code);

/* --------------------------- the shipped wheel set -------------------------- */
const lock = JSON.parse(fs.readFileSync(path.join(BUNDLED, 'pyodide-lock.json'), 'utf8'));
const lockedPandas = lock.packages?.pandas?.version;
const lockedNumpy = lock.packages?.numpy?.version;

/* --------------------------------- runtime ---------------------------------- */
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pandas-pyodide-audit-'));
const cleanup = () => fs.rmSync(tmp, { recursive: true, force: true });
process.on('exit', cleanup);

for (const file of fs.readdirSync(BUNDLED)) {
  fs.copyFileSync(path.join(BUNDLED, file), path.join(tmp, file));
}
const { loadPyodide } = await import(pathToFileURL(path.join(tmp, 'pyodide.mjs')).href);
const py = await loadPyodide({ indexURL: tmp });
await py.loadPackage(['numpy', 'pandas']);
const runtime = py.runPython(
  'import sys, pandas, numpy; sys.version.split()[0] + " / pandas " + pandas.__version__ + " / numpy " + numpy.__version__',
);

/* ------------------------------- execution ---------------------------------- */
const PY = `
import io, json, contextlib, traceback, warnings
# The course stores STDOUT. A pandas deprecation notice goes to stderr, never into what a learner
# copies from the output pane, so it is not a parity failure — and 1420 samples of it is noise.
warnings.filterwarnings("ignore")
samples = json.loads(SAMPLES_JSON)
results = []
for sample in samples:
    buf = io.StringIO()
    try:
        with contextlib.redirect_stdout(buf):
            exec(compile(sample["code"], "<pandas-pyodide>", "exec"), {"__name__": "__main__"})
        results.append({"state": "ok", "stdout": buf.getvalue()})
    except BaseException as exc:
        # Keep the exception line: a multi-line pandas message (MergeError's duplicate table) or a
        # SyntaxError caret would otherwise make the last line look like the class.
        lines = "".join(traceback.format_exception_only(type(exc), exc)).strip().splitlines()
        name = type(exc).__name__
        error = next((line for line in lines if line.split(":", 1)[0].rsplit(".", 1)[-1] == name), lines[-1] if lines else "")
        results.append({"state": "raised", "stdout": buf.getvalue(), "error": error})
json.dumps(results)
`;

py.globals.set('SAMPLES_JSON', JSON.stringify(runnable.map((sample) => ({ code: sample.code }))));
const executed = JSON.parse(py.runPython(PY));
if (!Array.isArray(executed) || executed.length !== runnable.length) {
  console.error(`pandas:pyodide-audit: the runtime returned ${executed?.length} result(s) for ${runnable.length} sample(s)`);
  process.exit(1);
}

/* ------------------------------- comparison --------------------------------- */
const normalize = (value) =>
  String(value ?? '').replace(/\r\n?/g, '\n').replace(/0x[0-9a-f]+/gi, '0xADDR').replace(/\s+$/, '');

/** The first line that disagrees, so a failure names the value instead of dumping both frames. */
function firstDiff(stored, printed) {
  const a = normalize(stored).split('\n');
  const b = normalize(printed).split('\n');
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) {
    if (a[i] !== b[i]) return `line ${i + 1}: stored ${JSON.stringify(a[i] ?? '<no line>')}, printed ${JSON.stringify(b[i] ?? '<no line>')}`;
  }
  return 'no line differs (trailing whitespace only)';
}

const problems = [];
let raisesChecked = 0;
let raisesMatched = 0;
const at = (sample) => `${sample.key} "${sample.title}"`;
for (const [index, sample] of runnable.entries()) {
  const result = executed[index];
  if (sample.kind === 'debug-broken' && sample.expectsRaise) {
    raisesChecked += 1;
    if (result.state !== 'raised') {
      problems.push(`${at(sample)} — expected the broken sample to raise, it ran clean`);
      continue;
    }
    const declared = errorClass(sample.expectedError);
    const raised = errorClass(result.error);
    if (declared !== raised) {
      problems.push(
        `${at(sample)} — declares ${declared || 'no exception class'}, but Pyodide raises ${raised || 'an unknown class'} (${result.error || 'no error line'})`,
      );
      continue;
    }
    raisesMatched += 1;
    continue;
  }
  if (result.state !== 'ok') {
    problems.push(`${at(sample)} — raised ${result.error || 'an unknown error'}`);
    continue;
  }
  if (sample.stored === null) continue; // a starter only has to run
  if (normalize(sample.stored) !== normalize(result.stdout)) {
    problems.push(`${at(sample)} — prints a different result than stored; ${firstDiff(sample.stored, result.stdout)}`);
  }
}

/* ---------------------------------- report ---------------------------------- */
const seconds = ((Date.now() - started) / 1000).toFixed(1);
const rss = Math.round(process.memoryUsage().rss / 1024 / 1024);
const pad = (label) => label.padEnd(20);
console.log('pandas:pyodide-audit — every authored sample, executed under the runtime the app ships\n');
console.log(`${pad('course')}${course.title} (${modules.length} modules)`);
console.log(`${pad('runtime')}Python ${runtime}`);
console.log(`${pad('wheel lock')}pandas ${lockedPandas} · numpy ${lockedNumpy} (public/pyodide/pyodide-lock.json)`);
console.log(`${pad('samples')}${runnable.length} executed (${counts.topics} topics, ${counts.starters} starters, ${counts.solutions} solutions, ${counts.debug} debug pairs)`);
console.log(`${pad('debug errors')}${raisesMatched}/${raisesChecked} broken samples raise the exception class the lesson declares`);
console.log(`${pad('cost')}${seconds}s wall · ${rss} MB RSS · 48 MB copied to a temp dir · no network`);

for (const [label, expected] of [['pandas', lockedPandas], ['numpy', lockedNumpy]]) {
  const actual = new RegExp(`(?:^|\\s)${label} (\\S+)`).exec(runtime)?.[1];
  if (expected && actual !== expected) {
    problems.push(`the runtime reports ${label} ${actual}, but pyodide-lock.json ships ${expected} — the app installs a different build than the one audited`);
  }
}

if (problems.length) {
  console.error(`\n${problems.length} disagreement(s) between the course and the browser runtime:`);
  for (const problem of problems) console.error(`  · ${problem}`);
  console.error('\nFix the authored output / code, or regenerate the lesson with the pandas scripts — never the stored string by hand.');
  process.exit(1);
}
console.log('\nevery sample prints under Pyodide exactly what the course stores.');
