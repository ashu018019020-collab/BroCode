/**
 * The Deep Learning per-course persistence contract.
 *
 * NumPy owns `per_course`, ML owns `ml_per_course`; Deep Learning gets its own additive
 * `dl_per_course` column and identity-bound RPC. These checks keep the three families separate,
 * with the same privilege model and no new policy or table grant.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), 'utf8');
const code = (relative) => read(relative)
  .replace(/\/\*[\s\S]*?\*\//g, (block) => block.replace(/[^\n]/g, ' '))
  .replace(/(^|[^:])\/\/[^\n]*/g, (match, lead) => lead + ' '.repeat(match.length - lead.length));

const SQL_PATH = 'prisma/migrations/20261202120000_dl_progress/migration.sql';

test('Deep Learning gets an additive column separate from NumPy and ML', () => {
  const sql = read(SQL_PATH);
  assert.match(sql,
    /ALTER TABLE public\.progress_snapshots\s+ADD COLUMN IF NOT EXISTS dl_per_course jsonb NOT NULL DEFAULT '\{\}'::jsonb/,
    'the Deep Learning column must be additive and default to an empty object');
  assert.doesNotMatch(code(SQL_PATH), /ADD COLUMN IF NOT EXISTS (?:per_course|ml_per_course)/,
    'the existing NumPy and ML columns must not be altered or reused');
  assert.match(read('prisma/schema.prisma'), /dlPerCourse\s+Json\s+@default\("\{\}"\)\s+@map\("dl_per_course"\)/,
    'Prisma must know the dedicated column');
});

test('the Deep Learning RPC is identity-bound and only accepts Deep Learning records', () => {
  const sql = read(SQL_PATH);
  assert.match(sql, /me uuid := auth\.uid\(\)/, 'the caller comes from the signed JWT');
  assert.match(sql, /SECURITY DEFINER/, 'the writer must bypass RLS only for its own upsert');
  assert.match(sql, /SET search_path = ''/, 'the function must not inherit a search path');
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.save_my_dl_progress\(/);
  assert.match(sql, /entry\.key LIKE 'dmod:%'/, 'only Deep Learning section keys are accepted');
  assert.match(sql, /entry\.key = 'dlcap'/, 'the exact dlcap key is part of the allowlist');
  assert.doesNotMatch(sql, /entry\.key LIKE 'nmod:%'/, 'the NumPy prefix must not be accepted');
  assert.doesNotMatch(sql, /entry\.key LIKE 'mmod:%'/, 'the ML prefix must not be accepted');
  assert.doesNotMatch(sql, /entry\.key = 'ncap'/, 'the NumPy capstone key must not be accepted');
  assert.doesNotMatch(sql, /entry\.key = 'mcap'/, 'the ML capstone key must not be accepted');
  assert.match(sql, /octet_length\(payload::text\) > 65536/, 'the whole payload is bounded');
  assert.match(sql, /jsonb_object_keys\(payload\)\) > 600/, 'the record count is bounded');
  assert.match(sql, /char_length\(entry\.value ->> 'answer'\) > 20000/, 'a draft value is bounded');
  assert.match(sql, /INSERT INTO public\.progress_snapshots \(user_id, dl_per_course, updated_at\)/,
    'the course-only writer touches the Deep Learning column, not the counters');
  assert.match(sql, /dl_per_course = EXCLUDED\.dl_per_course/, 'the write replaces only the Deep Learning payload');
  assert.doesNotMatch(sql, /save_my_dl_progress[\s\S]{0,1200}xp\s*=/, 'the Deep Learning path must not write XP');
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.save_my_dl_progress\(jsonb\) FROM PUBLIC, anon/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.save_my_dl_progress\(jsonb\) TO authenticated/);
});

test('the existing NumPy and ML writers remain separate from the Deep Learning column', () => {
  const numpySql = read('prisma/migrations/20261112130000_progress_per_course/migration.sql');
  const mlSql = read('prisma/migrations/20261120120000_ml_progress/migration.sql');
  assert.doesNotMatch(numpySql, /dl_per_course/, 'the existing NumPy RPC must not learn about Deep Learning storage');
  assert.doesNotMatch(mlSql, /dl_per_course/, 'the existing ML RPC must not learn about Deep Learning storage');
  const store = code('server/store.mjs');
  assert.doesNotMatch(store, /saveProgress\([\s\S]{0,700}dlPerCourse/,
    'the generic snapshot writer must not overwrite the Deep Learning column');
});

test('the Deep Learning migration does not weaken RLS or table privileges', () => {
  const sql = code(SQL_PATH);
  assert.doesNotMatch(sql, /CREATE POLICY|ALTER POLICY|DROP POLICY|ENABLE ROW LEVEL SECURITY|DISABLE ROW LEVEL SECURITY/i,
    'the existing own-row SELECT policy must remain the only read policy');
  assert.doesNotMatch(sql, /GRANT\s+(?:ALL|INSERT|UPDATE|DELETE|TRUNCATE)[\s\S]{0,80}ON\s+(?:TABLE\s+)?public\.progress_snapshots/i,
    'Deep Learning must not add a direct table write grant');
  assert.doesNotMatch(sql, /^\s*(DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM)/im,
    'the migration must stay additive');
});

test('the static Deep Learning client reads and writes its own column through the narrow RPC', () => {
  const client = code('src/core/auth/client.ts');
  assert.match(client, /from\('progress_snapshots'\)\s*\.select\('dl_per_course'\)/,
    'the read path selects the Deep Learning column');
  assert.match(client, /rpc\('save_my_dl_progress', \{ per_course: payload \}\)/,
    'the direct write uses the dedicated Deep Learning function');
  assert.doesNotMatch(client, /save_my_dl_progress', \{ per_course: (?!\s*payload\s*\})/,
    'the Deep Learning RPC must receive the validated payload');

  const transport = code('src/core/data/dl-progress.ts');
  assert.match(transport, /\/api\/dl\/progress/, 'the account API path is dedicated to Deep Learning');
  assert.match(transport, /loadOwnDlProgress\(\)/, 'load falls back to the Deep Learning column');
  assert.match(transport, /saveOwnDlProgress\(payload\)/, 'save falls back to the Deep Learning RPC');
  assert.match(transport, /result\.status === 401\) return \{ ok: false, reason: 'signed-out' \}/,
    'a signed-out response is not turned into a local write');
});

test('an unapplied Deep Learning migration is shown as migration, not as a missing account API', () => {
  const transport = code('src/core/data/dl-progress.ts');
  assert.match(transport, /direct\.reason === 'missing-schema' \? 'migration' : 'unavailable'/,
    'a missing load column must become the migration reason');
  assert.match(transport, /direct\.reason === 'missing-schema'\) return \{ ok: false, reason: 'migration' \}/,
    'a missing save RPC must become the migration reason');

  const client = code('src/core/auth/client.ts');
  assert.match(client, /dlSchemaGap\(error\)\).{0,80}'missing-schema'/,
    'the direct reader must preserve a schema gap');
  assert.match(client, /error\.code === 'P0001'.{0,40}'rejected'/,
    'a SQL validation error remains a rejected payload');

  const page = code('src/features/deep-learning/DCoursePage.tsx');
  assert.match(page, /syncState === 'migration'/,
    'the course page must render the migration state');
  assert.match(page, /missing dl_per_course \/ save_my_dl_progress/,
    'the migration copy must name the missing database objects');
  assert.match(page, /no account API on this deployment/,
    'the no-API state must remain distinct');
});

test('the API validates Deep Learning independently from NumPy and ML', () => {
  const server = code('server/app.mjs');
  assert.match(server, /url\.pathname === '\/api\/dl\/progress'/);
  assert.match(server, /function validateDlPayload/);
  assert.match(server, /key\.startsWith\(DL_SYNC_PREFIX\)/);
  assert.doesNotMatch(server, /function validateDlPayload[\s\S]{0,1200}NUMPY_SYNC_PREFIXES/,
    'the Deep Learning validator must not accept the NumPy allowlist');
  assert.doesNotMatch(server, /function validateDlPayload[\s\S]{0,1200}ML_SYNC_PREFIX/,
    'the Deep Learning validator must not accept the ML allowlist');

  const store = code('server/store.mjs');
  assert.match(store, /getDlProgress[\s\S]{0,300}dlPerCourse/);
  assert.match(store, /saveDlProgress[\s\S]{0,400}dlPerCourse: payload/,
    'the Deep Learning writer only writes its own column');
});
