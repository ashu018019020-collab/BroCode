/**
 * pandas-version.cjs — the write-path pin for the Pandas Mastery course.
 *
 * Stored outputs are executed once and then served to every learner. The app runs the pandas build
 * bundled in `public/pyodide`, so writing with any other local pandas can silently store a repr,
 * warning or behavior that the browser runtime never produces. The read-only Pyodide audit catches
 * that drift later; this guard is what stops the writer from creating it in the first place.
 *
 * Keep the version in `pyodide-lock.json` as the source of truth rather than a second hardcoded
 * constant, so upgrading the bundled wheel automatically moves the write-path pin with it.
 */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

/** The pandas version the browser actually loads, from the shipped Pyodide lock. */
function bundledPandasVersion(root) {
  const file = path.join(root, 'public', 'pyodide', 'pyodide-lock.json');
  let lock;
  try {
    lock = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`cannot read ${path.relative(root, file)} — ${error.message}`);
  }
  const version = lock?.packages?.pandas?.version;
  if (typeof version !== 'string' || !version.trim()) {
    throw new Error(`${path.relative(root, file)} does not declare packages.pandas.version`);
  }
  return version.trim();
}

/**
 * A refusal message when the resolved interpreter is not the bundled pandas; null when it is.
 * The message is deliberately concrete: the version found, the version required, the interpreter
 * and the one env var (`PYTHON`) the caller controls.
 */
function pandasVersionFailure({ found, required, interpreter }) {
  if (required && found === required) return null;
  return [
    `pandas-fill-outputs: refusing to write stored outputs with pandas ${found || '<unknown>'}.`,
    `  This course is pinned to pandas ${required || '<unknown>'} in public/pyodide/pyodide-lock.json.`,
    `  interpreter: ${interpreter || '<not found>'}`,
    `  Set PYTHON to an interpreter with pandas ${required || '<unknown>'}, then rerun.`,
  ].join('\n');
}

module.exports = { bundledPandasVersion, pandasVersionFailure };
