/**
 * The DSA per-course persistence contract.
 *
 * NumPy owns `per_course`, ML owns `ml_per_course`, Deep Learning owns `dl_per_course`; DSA gets its
 * own additive `dsa_per_course` column and identity-bound RPC. These checks keep the four families
 * separate, with the same privilege model and no new policy or table grant.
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

const SQL_PATH = 'prisma/migrations/20261207120000_dsa_progress/migration.sql';

test('DSA gets an additive column separate from every other course', () => {
  const sql = read(SQL_PATH);
  assert.match(sql,
    /ALTER TABLE public\.progress_snapshots\s+ADD COLUMN IF NOT EXISTS dsa_per_course jsonb NOT NULL DEFAULT '\{\}'::jsonb/,
    'the DSA column must be additive and default to an empty object');
  assert.doesNotMatch(code(SQL_PATH), /ADD COLUMN IF NOT EXISTS (?:per_course|ml_per_course|dl_per_course)/,
    'the existing course columns must not be altered or reused');
  assert.match(read('prisma/schema.prisma'), /dsaPerCourse\s+Json\s+@default\("\{\}"\)\s+@map\("dsa_per_course"\)/,
    'Prisma must know the dedicated column');
});

test('the DSA RPC is identity-bound and only accepts DSA records', () => {
  const sql = read(SQL_PATH);
  assert.match(sql, /me uuid := auth\.uid\(\)/, 'the caller comes from the signed JWT');
  assert.match(sql, /SECURITY DEFINER/, 'the writer must bypass RLS only for its own upsert');
  assert.match(sql, /SET search_path = ''/, 'the function must not inherit a search path');
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.save_my_dsa_progress\(/);
  assert.match(sql, /entry\.key LIKE 'dsamod:%'/, 'only DSA section keys are accepted');
  assert.match(sql, /entry\.key = 'dsacap'/, 'the exact dsacap key is part of the allowlist');
  assert.doesNotMatch(sql, /entry\.key LIKE 'dmod:%'/, 'the Deep Learning prefix must not be accepted');
  assert.doesNotMatch(sql, /entry\.key LIKE 'mmod:%'/, 'the ML prefix must not be accepted');
  assert.doesNotMatch(sql, /entry\.key LIKE 'nmod:%'/, 'the NumPy prefix must not be accepted');
  assert.doesNotMatch(sql, /entry\.key = 'dlcap'/, 'the Deep Learning capstone key must not be accepted');
  assert.doesNotMatch(sql, /entry\.key = 'ncap'/, 'the NumPy capstone key must not be accepted');
  assert.match(sql, /octet_length\(payload::text\) > 65536/, 'the whole payload is bounded');
  assert.match(sql, /jsonb_object_keys\(payload\)\) > 600/, 'the record count is bounded');
  assert.match(sql, /char_length\(entry\.value ->> 'answer'\) > 20000/, 'a draft value is bounded');
  assert.match(sql, /INSERT INTO public\.progress_snapshots \(user_id, dsa_per_course, updated_at\)/,
    'the course-only writer touches the DSA column, not the counters');
  assert.match(sql, /dsa_per_course = EXCLUDED\.dsa_per_course/, 'the write replaces only the DSA payload');
  assert.doesNotMatch(sql, /save_my_dsa_progress[\s\S]{0,1200}xp\s*=/, 'the DSA path must not write XP');
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.save_my_dsa_progress\(jsonb\) FROM PUBLIC, anon/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.save_my_dsa_progress\(jsonb\) TO authenticated/);
});

test('the existing writers remain separate from the DSA column', () => {
  const numpySql = read('prisma/migrations/20261112130000_progress_per_course/migration.sql');
  const mlSql = read('prisma/migrations/20261120120000_ml_progress/migration.sql');
  const dlSql = read('prisma/migrations/20261202120000_dl_progress/migration.sql');
  assert.doesNotMatch(numpySql, /dsa_per_course/, 'the NumPy RPC must not learn about DSA storage');
  assert.doesNotMatch(mlSql, /dsa_per_course/, 'the ML RPC must not learn about DSA storage');
  assert.doesNotMatch(dlSql, /dsa_per_course/, 'the Deep Learning RPC must not learn about DSA storage');
  const store = code('server/store.mjs');
  assert.doesNotMatch(store, /saveProgress\([\s\S]{0,700}dsaPerCourse/,
    'the generic snapshot writer must not overwrite the DSA column');
});

test('the DSA migration does not weaken RLS or table privileges', () => {
  const sql = code(SQL_PATH);
  assert.doesNotMatch(sql, /CREATE POLICY|ALTER POLICY|DROP POLICY|ENABLE ROW LEVEL SECURITY|DISABLE ROW LEVEL SECURITY/i,
    'the existing own-row SELECT policy must remain the only read policy');
  assert.doesNotMatch(sql, /GRANT\s+(?:ALL|INSERT|UPDATE|DELETE|TRUNCATE)[\s\S]{0,80}ON\s+(?:TABLE\s+)?public\.progress_snapshots/i,
    'DSA must not add a direct table write grant');
  assert.doesNotMatch(sql, /^\s*(DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM)/im,
    'the migration must stay additive');
});

test('the static DSA client reads and writes its own column through the narrow RPC', () => {
  const client = code('src/core/auth/client.ts');
  assert.match(client, /from\('progress_snapshots'\)\s*\.select\('dsa_per_course'\)/,
    'the read path selects the DSA column');
  assert.match(client, /rpc\('save_my_dsa_progress', \{ per_course: payload \}\)/,
    'the direct write uses the dedicated DSA function');

  const transport = code('src/core/data/dsa-progress.ts');
  assert.match(transport, /\/api\/dsa\/progress/, 'the account API path is dedicated to DSA');
  assert.match(transport, /loadOwnDsaProgress\(\)/, 'load falls back to the DSA column');
  assert.match(transport, /saveOwnDsaProgress\(payload\)/, 'save falls back to the DSA RPC');
  assert.match(transport, /result\.status === 401\) return \{ ok: false, reason: 'signed-out' \}/,
    'a signed-out response is not turned into a local write');
});

test('an unapplied DSA migration is shown as migration, not as a missing account API', () => {
  const transport = code('src/core/data/dsa-progress.ts');
  assert.match(transport, /direct\.reason === 'missing-schema' \? 'migration' : 'unavailable'/,
    'a missing load column must become the migration reason');
  assert.match(transport, /direct\.reason === 'missing-schema'\) return \{ ok: false, reason: 'migration' \}/,
    'a missing save RPC must become the migration reason');

  const client = code('src/core/auth/client.ts');
  assert.match(client, /dsaSchemaGap\(error\)\).{0,80}'missing-schema'/,
    'the direct reader must preserve a schema gap');
  assert.match(client, /error\.code === 'P0001'.{0,40}'rejected'/,
    'a SQL validation error remains a rejected payload');

  const page = code('src/features/dsa-mastery/DsaCoursePage.tsx');
  assert.match(page, /syncState === 'migration'/,
    'the course page must render the migration state');
  assert.match(page, /missing dsa_per_course \/ save_my_dsa_progress/,
    'the migration copy must name the missing database objects');
  assert.match(page, /no account API on this deployment/,
    'the no-API state must remain distinct');
});

test('the DSA page pulls, merges and pushes its own family only', () => {
  const page = code('src/features/dsa-mastery/DsaCoursePage.tsx');
  assert.match(page, /collectDsaProgress\(state\.attempts\)/);
  assert.match(page, /loadDsaProgress\(\)/);
  assert.match(page, /mergeDsaProgress\(syncPayload, result\.payload\)/);
  assert.match(page, /saveDsaProgress\(syncPayload\)/);
  assert.match(page, /dsaSyncSummary\(syncPayload\)/);
});

test('the API validates DSA independently from the other courses', () => {
  const server = code('server/app.mjs');
  assert.match(server, /url\.pathname === '\/api\/dsa\/progress'/);
  assert.match(server, /function validateDsaPayload/);
  assert.match(server, /key\.startsWith\(DSA_SYNC_PREFIX\)/);
  assert.doesNotMatch(server, /function validateDsaPayload[\s\S]{0,1200}DL_SYNC_PREFIX/,
    'the DSA validator must not accept the Deep Learning allowlist');
  assert.doesNotMatch(server, /function validateDsaPayload[\s\S]{0,1200}ML_SYNC_PREFIX/,
    'the DSA validator must not accept the ML allowlist');
  assert.doesNotMatch(server, /function validateDsaPayload[\s\S]{0,1200}NUMPY_SYNC_PREFIXES/,
    'the DSA validator must not accept the NumPy allowlist');

  const store = code('server/store.mjs');
  assert.match(store, /getDsaProgress[\s\S]{0,300}dsaPerCourse/);
  assert.match(store, /saveDsaProgress[\s\S]{0,400}dsaPerCourse: payload/,
    'the DSA writer only writes its own column');
});
