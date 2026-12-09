/**
 * Authoring helpers for the Agentic AI Engineering course.
 *
 * Plain data only: `scripts/agentic-fill-outputs.cjs` executes every sample, and
 * `scripts/agentic-course.cjs` validates the ten-section contract before publishing. A helper never
 * invents content, an output or a count.
 */

/** One Learn topic. `simple` is optional Hinglish. */
export const t = (title, body, extra = {}) => ({ title, body, ...extra });

/** One interview or logic question with a model answer. */
export const q = (question, answer, extra = {}) => ({ q: question, answer, ...extra });

/** One coding task: starter with a TODO, a working solution and a hint. */
export const c = (title, statement, starter, solution, hint) => ({
  title, statement, starter, solution, hint,
});

/** One debugging challenge: broken program, the corrected program and the expected cause. */
export const d = (title, broken, fix, symptom = '') => ({ title, broken, fix, symptom });

/** One practice solution. */
export const p = (title, task, solution) => ({ title, task, solution });

/** One checkpoint MCQ. The answer must be exactly one option. */
export const m = (question, options, answer, why) => ({ q: question, options, answer, why });
