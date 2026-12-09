/**
 * Authoring helpers for the Generative AI course.
 *
 * Data only. `scripts/generative-fill-outputs.cjs` executes every Python sample and stores what it
 * actually printed. The generator validates the ten-section contract before publishing.
 */

/**
 * One Learn topic. `body` is the professional English explanation, `hinglish` is the simple
 * explanation shown by the language toggle, and `code` is the adjacent runnable sample.
 */
export const t = (title, body, hinglish, code, extra = {}) => ({
  title, body, pro: body, simple: hinglish, code, ...extra,
});

/** One independent coding lab. The starter is a real blank scaffold; the solution is executed. */
export const l = (title, statement, solution, hint) => ({ title, statement, solution, hint });

/** One checkpoint MCQ. The answer must be exactly one option. */
export const m = (q, options, answer, why) => ({ q, options, answer, why });
