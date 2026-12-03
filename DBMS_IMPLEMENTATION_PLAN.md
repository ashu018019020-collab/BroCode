# DBMS Masterclass — implementation audit and plan

## Audit

BroCode already has two standalone database masterclasses, `mysql-masterclass` and
`sqlite-masterclass`. Each is:

- authored in `content/<course>/`
- validated and published by a `scripts/<course>.cjs` generator into
  `public/generated/<course>/index.json`
- loaded lazily by a small `src/core/data/*masterclass.ts` loader
- rendered by the shared `MasterclassPanel` (`src/features/labs/SqlMasterclass.tsx`)
- counted by `scripts/course-banks.cjs`, which feeds the `/courses` and Question Bank cards
- reached through its own protected route.

The 36-step AI Engineer roadmap and its 11-course registry are a separate system. A DBMS course
must not claim a roadmap step or change `content/courses/courses.json`, because that registry
partitions exactly those 36 steps. The standalone masterclass pattern is therefore the smallest
backward-compatible extension: it adds no roadmap step, no database table and no progress-key
family, and it reuses the existing `masterclass*` progress records keyed by course id.

## Plan

1. Author `content/dbms-mastery/course.json` plus `phase-01.json` … `phase-08.json`.
2. Add a generator that validates 8 phases, 26 sequential modules, authored topics and
   non-empty banks, then expands each module into the 16 required learning sections.
3. Publish `public/generated/dbms-masterclass/index.json`; never hand-edit it.
4. Add a loader and a native `DbmsCoursePage` with its own `DbmsLogo`.
5. Extend the shared masterclass types/panel with optional authored deep-dive sections.
6. Register `/dbms` in the route table, route allowlist, search registry and sitemap.
7. Add DBMS to the course-bank summary, the `/courses` card, the Question Bank card and the
   `CourseBankPanel` dispatcher.
8. Add generation/validation tests, then run typecheck, the test suite and the production build.

## Compatibility

- `content/courses/courses.json` stays at 11 courses / 36 steps.
- Every DBMS record uses the existing `masterclassQuizAttempt`, `masterclassTopicDone`,
  `masterclassModuleReward` and `masterclassCourseReward` key families with
  `course.id = "dbms-masterclass"`, so learner progress is account-scoped and no new storage
  schema is introduced.
- SQL labs are not claimed: the bundled runtime is SQLite, and DBMS labs that need multi-node,
  lock-manager or recovery behaviour are presented as authored exercises, not real engine output.
