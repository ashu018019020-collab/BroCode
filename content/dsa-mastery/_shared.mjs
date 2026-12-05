/**
 * Authoring helpers for BroCode's DSA course.
 *
 * Module specs stay compact: arrays of authored strings are expanded here into the exact records
 * `scripts/dsa-course.cjs` publishes. Nothing here invents an output — every solution is executed
 * by `scripts/dsa-fill-outputs.cjs` and only real stdout is attached.
 */

const task = ([title, statement, solution, hint]) => ({
  title,
  statement,
  solution,
  hint,
  starter: `# ${title}\n# ${statement.replace(/\n/g, ' ')}\n# Write your solution below, then Run.\n`,
});

export const buildModule = (spec) => {
  const { problems, drills = [], checkpoints, mini, lab, defense, ...rest } = spec;
  return {
    ...rest,
    topics: spec.topics.map(([title, body, extra = {}]) => ({ title, body, ...extra })),
    interview: spec.interview.map(([q, answer]) => ({ q, answer })),
    coding: problems.slice(0, 6).map(task),
    practice: [
      ...problems.slice(6).map(([title, statement, solution]) => ({ title, task: statement, solution })),
      ...drills.map(([title, statement, solution]) => ({ title, task: statement, solution })),
    ],
    logic: spec.logic.map(([q, answer]) => ({ q, answer })),
    debug: spec.debug.map(([title, broken, fix]) => ({ title, broken, fix })),
    mini: { title: mini[0], brief: mini[1], steps: mini[2] },
    lab: { title: lab[0], brief: lab[1], milestones: lab[2] },
    defense: defense.map(([q, answer, steps]) => ({ q, answer, steps })),
    checkpoint: checkpoints.map(([q, options, answer, why]) => ({ q, options, answer, why })),
  };
};

/** One Learn topic; `extra` may carry simple/pro/visual/realWorld/revision/mistakes. */
export const topic = (title, body, extra = {}) => [title, body, extra];
