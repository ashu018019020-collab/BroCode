/**
 * Authoring helpers for BroCode's NLP course.
 *
 * Every helper returns plain data. `scripts/nlp-fill-outputs.cjs` executes the code and records the
 * real stdout in `outputs.json`; `scripts/nlp-course.cjs` merges those outputs into the published
 * artifact. No helper invents an output or a count.
 */

/** One Learn topic. `simple` is the Hinglish explanation; `pro` is the professional one. */
export const t = (title, body, extra = {}) => ({ title, body, ...extra });

/** One interview question with a model answer. */
export const q = (question, answer, extra = {}) => ({ q: question, answer, ...extra });

/** One coding task. The solution is executed by the filler; the starter is a blank cell. */
export const c = (title, statement, solution, hint) => ({
  title,
  statement,
  solution,
  hint,
  starter: `# ${title}\n# ${statement.replace(/\n/g, ' ')}\n# Write your solution below, then Run.\n`,
});

/** One logic / short-answer question. */
export const l = (question, answer) => ({ q: question, answer });

/** One debugging pair. The filler records the exception and the fixed output. */
export const d = (title, broken, fix) => ({ title, broken, fix });

/** One practice task with a worked solution. */
export const p = (title, task, solution) => ({ title, task, solution });

/** One checkpoint MCQ. Exactly three distinct options; the answer must be one of them. */
export const m = (question, options, answer, why) => ({ q: question, options, answer, why });
