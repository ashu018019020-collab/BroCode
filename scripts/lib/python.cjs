/**
 * python.cjs — the ONE answer to "which local interpreter runs Python here".
 *
 * The guards used to hardcode `python3`. On Windows that name resolves to the Microsoft Store
 * app-execution alias: the command EXISTS, prints "Python was not found" and exits non-zero — so
 * `execFileSync('python3', …)` fails with a message that looks like the snippet is broken, and the
 * NumPy parity tests turned it into red tests on a machine that has a perfectly good `python`.
 * A guard that cannot start is worse than no guard: it reads as enforcement while enforcing nothing.
 *
 * Resolution order: an explicit `PYTHON`, then `python3`, then `python`. A candidate only wins if it
 * actually runs Python — and, when the caller needs them, imports the modules the work depends on
 * (`pythonWithPandas()` / `pythonWithNumpy()`), so a bare interpreter without the course's packages
 * is skipped in favour of the next candidate instead of failing later inside a sample.
 *
 * Answers are probed once per process and cached per requirement set — set `PYTHON` BEFORE the first
 * call, not between calls. `''` means nothing usable was found; callers must handle it (skip or exit
 * with their own message). `spawnPython()` is the safe way to run code: with no interpreter it
 * reports a failed spawn instead of throwing on an empty command.
 */
const { spawnSync } = require('child_process');

const PROBE = 'import sys; print(sys.version.split()[0])';

/** requirement key → resolved command (`''` when nothing worked). */
const cache = new Map();

function pythonCandidates() {
  return [process.env.PYTHON, 'python3', 'python']
    .filter((candidate) => typeof candidate === 'string' && candidate.trim())
    .map((candidate) => candidate.trim())
    .filter((candidate, at, all) => all.indexOf(candidate) === at);
}

/**
 * @param {{ requires?: string[] }} [options] module names the interpreter must be able to import.
 * @returns {string} the command to run, or '' when no candidate qualifies.
 */
function pythonCommand({ requires = [] } = {}) {
  const key = requires.join(',');
  if (cache.has(key)) return cache.get(key);
  const probeCode = [...requires.map((name) => `import ${name}`), PROBE].join('; ');
  for (const candidate of pythonCandidates()) {
    const probe = spawnSync(candidate, ['-c', probeCode], { encoding: 'utf8' });
    if (!probe.error && probe.status === 0) {
      cache.set(key, candidate);
      return candidate;
    }
  }
  cache.set(key, '');
  return '';
}

/** The interpreter the pandas pipelines need: one that can import pandas. */
const pythonWithPandas = () => pythonCommand({ requires: ['pandas'] });
/** The interpreter the NumPy pipelines need: one that can import numpy. */
const pythonWithNumpy = () => pythonCommand({ requires: ['numpy'] });

/**
 * `spawnSync` through the resolved interpreter. A missing interpreter is reported as a failed
 * spawn (status 127, named stderr) so a test can skip on it rather than dying on an empty command.
 */
function spawnPython(args, options = {}) {
  const command = pythonCommand();
  if (!command) {
    return {
      status: 127, signal: null, stdout: '', stderr: 'no Python interpreter found on PATH',
      error: new Error('no Python interpreter found on PATH'),
    };
  }
  return spawnSync(command, args, options);
}

module.exports = { pythonCommand, pythonCandidates, pythonWithPandas, pythonWithNumpy, spawnPython };
