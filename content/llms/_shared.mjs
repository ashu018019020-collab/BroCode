/**
 * Small authoring helpers for the Large Language Models course.
 *
 * Same contract as the Deep Learning course: every value is plain data, and
 * `scripts/llm-course.cjs` validates it before publishing. No helper invents content or a count.
 */

/** One Learn topic. `simple` is Hinglish, `pro` is professional English. */
export const t = (title, body, extra = {}) => ({ title, body, ...extra });

/** One interview question with a model answer. */
export const q = (question, answer, extra = {}) => ({ q: question, answer, ...extra });

/** One coding task: starter, working solution and the exact verified output. */
export const c = (title, statement, starter, solution, expected, hint) => ({
  title, statement, starter, solution, expected, hint,
});

/** One debugging challenge: broken code, the symptom and the corrected program. */
export const d = (title, broken, error, fix) => ({ title, broken, error, fix });

/** One checkpoint MCQ. The answer must be one of the three options. */
export const m = (question, options, answer, why) => ({ q: question, options, answer, why });
