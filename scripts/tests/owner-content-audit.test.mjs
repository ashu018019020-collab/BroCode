/**
 * The owner content page reads `artifacts/course-audit-report.json` at build time.
 *
 * It used to import a `RAW_REPORT` global that no bundler defines, so opening /admin/content
 * threw a ReferenceError and every visitor who tried /admin or /admin/content got the recovery
 * screen. These tests keep the report a real JSON file and keep the loader free of magic globals.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

test('course audit report: the published artifact is valid JSON with the fields the owner page prints', () => {
  const raw = read('artifacts/course-audit-report.json');
  assert.doesNotThrow(() => JSON.parse(raw), 'the artifact must be plain JSON, not a JS module');
  const report = JSON.parse(raw);
  assert.equal(typeof report.courses, 'number');
  assert.equal(typeof report.indexEntries, 'number');
  assert.equal(typeof report.sourceItems, 'number');
  assert.equal(typeof report.families.questions, 'number');
  assert.equal(typeof report.resolvers.bankIds, 'number');
  assert.ok(Array.isArray(report.indexGaps));
  assert.ok(Array.isArray(report.unsorted));
});

test('course audit loader: imports the artifact and never reads an undefined global', () => {
  const source = read('src/core/data/course-audit.loader.ts');
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  assert.match(code, /artifacts\/course-audit-report\.json/);
  assert.doesNotMatch(code, /RAW_REPORT/);
});
