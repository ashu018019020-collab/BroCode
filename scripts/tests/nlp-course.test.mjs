/**
 * NLP course guards.
 *
 * The course reuses the ten-section mastery workspace, so the artifact must publish the exact
 * section contract that workspace reads, every browser sample must be runnable by the bundled
 * offline Python runtime, and the progress family must stay distinct from NumPy/ML/Deep Learning.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';

register('./_ts-resolve.mjs', import.meta.url);

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const artifact = JSON.parse(read('public/generated/nlp-course/index.json'));
const SECTIONS = ['learn', 'interview', 'coding', 'logic', 'debug', 'practice', 'miniProject', 'projectLab', 'defense', 'checkpoint'];
const FRAMEWORK = /\b(?:import|from)\s+(?:nltk|spacy|sklearn|torch|tensorflow|keras|transformers|datasets|sentence_transformers|gensim|fastapi|flask)\b/;

test('nlp-course: artifact publishes twenty ordered modules and every section', () => {
  assert.equal(artifact.course.id, 'nlp');
  assert.equal(artifact.course.slug, 'nlp');
  assert.equal(artifact.modules.length, 20);
  assert.deepEqual(artifact.course.modules, artifact.modules.map((module) => module.id));
  assert.equal(new Set(artifact.modules.map((module) => module.id)).size, 20);
  for (const [index, module] of artifact.modules.entries()) {
    assert.equal(module.id, `nlp${String(index + 1).padStart(2, '0')}`);
    assert.equal(module.no, index + 1);
    for (const section of SECTIONS) {
      assert.ok(Array.isArray(module.sections[section]) && module.sections[section].length > 0, `${module.id}/${section} is empty`);
      assert.ok(module.counts[section] > 0, `${module.id}/${section} has no count`);
    }
    assert.ok(module.sections.learn.length >= 8, `${module.id} needs 8+ lessons`);
    assert.ok(module.sections.coding.length >= 5, `${module.id} needs 5 coding labs`);
    assert.ok(module.sections.interview.length >= 5, `${module.id} needs 5 interview records`);
    assert.ok(module.sections.debug.length >= 2, `${module.id} needs 2 debug exercises`);
    assert.ok(module.sections.checkpoint.length >= 6, `${module.id} needs 6 checkpoints`);
    assert.equal(module.entries, Object.values(module.counts).reduce((a, b) => a + b, 0));
  }
  assert.ok(artifact.stats.entries >= 1000, 'the published record total must stay above the course target');
});

test('nlp-course: browser code stays inside the offline Python runtime', () => {
  for (const module of artifact.modules) {
    for (const entry of module.sections.learn) {
      if (entry.code) assert.ok(!FRAMEWORK.test(entry.code), `${entry.id}: framework import in a runnable sample`);
      if (entry.torch) assert.ok(FRAMEWORK.test(entry.torch), `${entry.id}: torch field should carry framework code`);
    }
    for (const entry of module.sections.coding) {
      assert.ok(!FRAMEWORK.test(entry.solution), `${entry.id}: framework import in a browser coding solution`);
      assert.ok(entry.starter && entry.solution && entry.expected, `${entry.id}: coding task is incomplete`);
    }
    for (const entry of module.sections.debug) {
      assert.ok(entry.error && entry.fixedOutput, `${entry.id}: debug needs a recorded failure and fixed output`);
      assert.notEqual(entry.fix, entry.code, `${entry.id}: fix equals the broken code`);
    }
  }
});

test('nlp-course: capstone rubric is complete and weighted to 100', () => {
  const capstone = artifact.capstone;
  assert.ok(capstone);
  assert.equal(capstone.tiers.length, 3);
  assert.ok(capstone.milestones.length >= 4);
  assert.equal(capstone.rubric.reduce((sum, row) => sum + row.weight, 0), 100);
  assert.ok(capstone.assessment.pass && capstone.assessment.excellent);
});

test('nlp-course: progress family is isolated and derived from real section records', async () => {
  const rules = await import(pathToFileURL(path.join(ROOT, 'src/core/learning/nlpcourse.ts')).href);
  const attempts = {};
  assert.equal(rules.nlpProgress([{ id: 'nlp01' }], attempts).pct, 0);
  for (const section of SECTIONS) attempts['nlpmod:nlp01:' + section] = { done: true };
  attempts['nmod:nlp01:learn'] = { done: true };
  attempts['dmod:nlp01:learn'] = { done: true };
  const progress = rules.nlpProgress([{ id: 'nlp01' }], attempts);
  assert.equal(progress.sectionsDone, 10);
  assert.equal(progress.modulesDone, 1);
  assert.equal(progress.pct, 100);
  assert.equal(rules.nlpIsModuleComplete('nlp01', attempts), true);
  assert.equal(rules.nlpIsModuleComplete('nlp02', attempts), false);
  assert.equal(rules.nlpSectionKey('nlp01', 'learn'), 'nlpmod:nlp01:learn');
  assert.equal(rules.nlpNextPlace([{ id: 'nlp01' }, { id: 'nlp02' }], attempts)?.moduleId, 'nlp02');
});

test('nlp-course: route is protected, catalogued and searchable', () => {
  const app = read('src/app/App.tsx');
  assert.match(app, /<Route path="\/nlp" element=\{<Protect><NlpCoursePage \/><\/Protect>\} \/>/);
  const home = read('src/features/courses/CoursesHome.tsx');
  assert.match(home, /course:nlp/);
  assert.match(home, /<NlpLogo size=\{88\} \/>/);
  assert.match(read('src/core/platform/search.ts'), /route: '\/nlp'/);
  assert.match(read('src/core/learning/paths.ts'), /'\/nlp'/);
});
