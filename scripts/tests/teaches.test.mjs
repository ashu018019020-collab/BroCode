/**
 * "Where is this taught?" — the links a wrong answer offers.
 *
 * The rule is pure (`src/core/learning/teaches.ts`), so it is driven here with fixtures AND against
 * the real published banks. The last test holds the two grading surfaces together: the Question Bank
 * row and the in-lesson stage panel must both render the shared row on a wrong self-grade, which is
 * the only thing that stops one screen from drifting back to "here is the solution, good luck".
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { register } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
register('./_ts-resolve.mjs', import.meta.url);

const { teachingTargets } = await import(
  pathToFileURL(path.join(ROOT, 'src', 'core', 'learning', 'teaches.ts')).href
);
const { courseOfSection } = await import(
  pathToFileURL(path.join(ROOT, 'src', 'core', 'learning', 'courses.ts')).href
);

const S19 = { no: 19, title: 'Interview Preparation & Career' };

test('a wrong answer points at the concept stage of the section that teaches it', () => {
  assert.deepEqual(teachingTargets({ sectionId: 's19' }, S19), [
    { kind: 'concept', to: '/lesson/s19/learn', label: 'Concept · s19 · Interview Preparation & Career' },
  ]);
});

test('the course step that owns the item\'s section is offered as its chapter link', () => {
  const targets = teachingTargets(
    { sectionId: 's01', pdfPage: 15 },
    { no: 1, title: 'Python Basics' },
    { slug: 'python', title: 'Python', step: 4 },
  );
  assert.deepEqual(targets.map((target) => target.to), ['/lesson/s01/learn', '/course/python/4', '/pdf/15']);
  assert.equal(targets[1].kind, 'course');
  assert.equal(targets[1].label, 'Python · step 4');
});

test('an invalid course step never becomes a link', () => {
  for (const step of [0, -1, 1.5, Number.NaN, undefined, null]) {
    const targets = teachingTargets({ sectionId: 's01' }, undefined, { slug: 'python', title: 'Python', step: step });
    assert.equal(targets.filter((target) => target.kind === 'course').length, 0,
      `step ${String(step)} must not produce a course link`);
  }
});

test('the published course index resolves a section to its real step, and the link matches', () => {
  const index = JSON.parse(read('public/generated/courses/index.json'));
  let covered = 0;
  for (const card of index.courses) {
    for (const [sid, step] of Object.entries(card.sections ?? {})) {
      const found = courseOfSection(index.courses, sid);
      assert.equal(found?.card.slug, card.slug, `${sid} must resolve to ${card.slug}`);
      assert.equal(found?.step, step, `${sid} must resolve to its own step`);
      const targets = teachingTargets({ sectionId: sid }, undefined, { slug: card.slug, title: card.name.en ?? card.name, step });
      assert.ok(targets.some((target) => target.to === `/course/${card.slug}/${step}`),
        `${sid} must offer /course/${card.slug}/${step}`);
      covered += 1;
    }
  }
  assert.ok(covered > 20, `expected the index to map most sections (mapped ${covered})`);
});

test('a bank item links the guide page it came from', () => {
  const targets = teachingTargets({ sectionId: 's01', pdfPage: 15 }, { no: 1, title: 'Python Basics' });
  assert.deepEqual(targets.map((target) => target.to), ['/lesson/s01/learn', '/pdf/15']);
  assert.equal(targets[1].kind, 'reference');
  assert.equal(targets[1].label, 'Guide p.15');
});

test('a playbook item links the playbook page and the chapter that contributed it', () => {
  const targets = teachingTargets({ sectionId: 's19', tags: ['playbook', 'pb:18'], pdfPage: 7 }, S19);
  assert.deepEqual(targets.map((target) => target.to), [
    '/lesson/s19/learn',
    '/pdf/playbook/7',
    '/playbook#18',
  ]);
  assert.deepEqual(targets.map((target) => target.kind), ['concept', 'reference', 'chapter']);
});

test('a playbook chapter item links the chapter even without a source page', () => {
  // The import's own tag is the provenance: most playbook records carry no pdfPage.
  const targets = teachingTargets({ sectionId: 's19', tags: ['playbook', 'pb:35'] });
  assert.deepEqual(targets.map((target) => target.to), ['/lesson/s19/learn', '/playbook#35']);
});

test('the concept is always the first chip, whatever other tags the item carries', () => {
  const targets = teachingTargets(
    { sectionId: 's19', tags: ['playbook', 'pb:18'], pdfPage: 7 },
    S19,
    { slug: 'agentic-ai', title: 'Agentic AI', step: 26 },
  );
  assert.deepEqual(targets.map((target) => target.kind), ['concept', 'course', 'reference', 'chapter']);
});

test('a missing, zero, fractional or nonsense page never becomes a link', () => {
  for (const pdfPage of [undefined, 0, -3, 1.5, Number.NaN, null]) {
    const targets = teachingTargets({ sectionId: 's02', pdfPage });
    assert.equal(targets.filter((target) => target.kind === 'reference').length, 0,
      `pdfPage ${String(pdfPage)} must not produce a reference link`);
    assert.equal(targets[0].to, '/lesson/s02/learn');
  }
});

test('without a section record the concept label still names the real section id', () => {
  assert.equal(teachingTargets({ sectionId: 's07' })[0].label, 'Concept · s07');
  assert.equal(teachingTargets({ sectionId: 's07' }, { no: 7 })[0].label, 'Concept · s07');
});

test('every published bank question resolves to its own section concept, with no duplicate route', () => {
  for (const file of ['s01', 's19', 's28']) {
    const bank = JSON.parse(read(`public/generated/questions/${file}.json`));
    const published = bank.questions.filter((question) => question.status === 'PUBLISHED');
    assert.ok(published.length > 0, `${file} has published questions`);
    for (const question of published) {
      const targets = teachingTargets(question);
      assert.equal(targets[0].kind, 'concept', `${question.id} must lead with the concept`);
      assert.equal(targets[0].to, `/lesson/${question.sectionId}/learn`,
        `${question.id} must link the section it belongs to`);
      for (const target of targets) assert.ok(target.to.startsWith('/'), `${target.to} is a route`);
      assert.equal(new Set(targets.map((target) => target.to)).size, targets.length,
        `${question.id} must not offer the same destination twice`);
    }
  }
});

test('every destination a teaching link can produce is a route the app really serves', () => {
  const app = read('src/app/App.tsx');
  for (const route of [
    'path="/lesson/:sid/:stage"',
    'path="/course/:slug/:step"',
    'path="/pdf/:page"',
    'path="/pdf/playbook/:page"',
    'path="/playbook"',
  ]) {
    assert.ok(app.includes(route), `the teaching links promise ${route}`);
  }
});

test('both grading surfaces render the shared row on a wrong self-grade', () => {
  const surfaces = {
    'src/features/practice/QuestionBank.tsx': /open \|\| graded\?\.done === false/,
    'src/components/learning/StageQnA.tsx': /open \|\| attempt\?\.done === false/,
  };
  for (const [file, wrongGrade] of Object.entries(surfaces)) {
    const source = read(file);
    assert.match(source, /import \{ TeachingLinks \} from '\.\.\/\.\.\/components\/learning\/TeachingLinks'|import \{ TeachingLinks \} from '\.\/TeachingLinks'/,
      `${file} must render the shared component`);
    assert.match(source, /<TeachingLinks /, `${file} must render a teaching row`);
    assert.match(source, wrongGrade, `${file} must show it on a wrong grade, not only on reveal`);
    assert.match(source, /section=\{\{ no: section\.no, title: section\.title \}\}|section=\{\{ no: entry\.no, title: entry\.title \}\}/,
      `${file} must pass the section so the link can name it`);
    assert.match(source, /useCourseIndex\(\)/, `${file} must resolve the owning course step`);
    assert.match(source, /courseOfSection\(/, `${file} must use the published section→step map`);
    assert.match(source, /course=\{teachingCourse\}/, `${file} must pass the course step to the row`);
  }
});
