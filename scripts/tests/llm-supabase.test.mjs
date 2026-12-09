/**
 * The LLM per-course persistence contract.
 *
 * NumPy owns `per_course`, ML `ml_per_course`, Deep Learning `dl_per_course`, DSA `dsa_per_course`;
 * LLMs get their own additive `llm_per_course` column and identity-bound RPC. These checks keep
 * the five families separate, with the same privilege model and no new policy or table grant.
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

const SQL_PATH = 'prisma/migrations/20261208120000_llm_progress/migration.sql';

test('LLMs get an additive column separate from every other course', () => {
  const sql = read(SQL_PATH);
  assert.match(sql,
    /ALTER TABLE public\.progress_snapshots\s+ADD COLUMN IF NOT EXISTS llm_per_course jsonb NOT NULL DEFAULT '\{\}'::jsonb/,
    'the LLM column must be additive and default to an empty object');
  assert.doesNotMatch(code(SQL_PATH), /ADD COLUMN IF NOT EXISTS (?:per_course|ml_per_course|dl_per_course|dsa_per_course)/,
    'the existing course columns must not be altered or reused');
  assert.match(read('prisma/schema.prisma'), /llmPerCourse\s+Json\s+@default\("\{\}"\)\s+@map\("llm_per_course"\)/,
    'Prisma must know the dedicated column');
});

test('the LLM RPC is identity-bound and only accepts LLM records', () => {
  const sql = read(SQL_PATH);
  assert.match(sql, /me uuid := auth\.uid\(\)/, 'the caller comes from the signed JWT');
  assert.match(sql, /SECURITY DEFINER/, 'the writer must bypass RLS only for its own upsert');
  assert.match(sql, /SET search_path = ''/, 'the function must not inherit a search path');
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.save_my_llm_progress\(/);
  assert.match(sql, /entry\.key LIKE 'lmod:%'/, 'only LLM section keys are accepted');
  assert.match(sql, /entry\.key IN \('llmcap', 'llm:last'\)/, 'the capstone and resume keys are part of the allowlist');
  for (const foreign of ['dmod:%', 'mmod:%', 'nmod:%', 'dsamod:%']) {
    assert.doesNotMatch(sql, new RegExp(`entry\\.key LIKE '${foreign}'`), `${foreign} must not be accepted`);
  }
  for (const foreign of ['dlcap', 'mcap', 'ncap', 'dsacap']) {
    assert.doesNotMatch(sql, new RegExp(`entry\\.key = '${foreign}'`), `${foreign} must not be accepted`);
  }
  assert.match(sql, /octet_length\(payload::text\) > 65536/, 'the whole payload is bounded');
  assert.match(sql, /jsonb_object_keys\(payload\)\) > 600/, 'the record count is bounded');
  assert.match(sql, /char_length\(entry\.value ->> 'answer'\) > 20000/, 'a draft value is bounded');
  assert.match(sql, /INSERT INTO public\.progress_snapshots \(user_id, llm_per_course, updated_at\)/,
    'the course-only writer touches the LLM column, not the counters');
  assert.match(sql, /llm_per_course = EXCLUDED\.llm_per_course/, 'the write replaces only the LLM payload');
  assert.doesNotMatch(sql, /save_my_llm_progress[\s\S]{0,1400}xp\s*=/, 'the LLM path must not write XP');
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.save_my_llm_progress\(jsonb\) FROM PUBLIC, anon/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.save_my_llm_progress\(jsonb\) TO authenticated/);
});

test('the existing writers remain separate from the LLM column', () => {
  const migrations = [
    'prisma/migrations/20261112130000_progress_per_course/migration.sql',
    'prisma/migrations/20261120120000_ml_progress/migration.sql',
    'prisma/migrations/20261202120000_dl_progress/migration.sql',
    'prisma/migrations/20261207120000_dsa_progress/migration.sql',
  ];
  for (const migration of migrations) {
    assert.doesNotMatch(read(migration), /llm_per_course/, `${migration} must not learn about LLM storage`);
  }
  const store = code('server/store.mjs');
  assert.doesNotMatch(store, /saveProgress\([\s\S]{0,700}llmPerCourse/,
    'the generic snapshot writer must not overwrite the LLM column');
});

test('the LLM migration does not weaken RLS or table privileges', () => {
  const sql = code(SQL_PATH);
  assert.doesNotMatch(sql, /CREATE POLICY|ALTER POLICY|DROP POLICY|ENABLE ROW LEVEL SECURITY|DISABLE ROW LEVEL SECURITY/i,
    'the existing own-row SELECT policy must remain the only read policy');
  assert.doesNotMatch(sql, /GRANT\s+(?:ALL|INSERT|UPDATE|DELETE|TRUNCATE)[\s\S]{0,80}ON\s+(?:TABLE\s+)?public\.progress_snapshots/i,
    'LLMs must not add a direct table write grant');
  assert.doesNotMatch(sql, /^\s*(DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM)/im,
    'the migration must stay additive');
});

test('the static LLM client reads and writes its own column through the narrow RPC', () => {
  const client = code('src/core/auth/client.ts');
  assert.match(client, /from\('progress_snapshots'\)\s*\.select\('llm_per_course'\)/,
    'the read path selects the LLM column');
  assert.match(client, /rpc\('save_my_llm_progress', \{ per_course: payload \}\)/,
    'the direct write uses the dedicated LLM function');

  const transport = code('src/core/data/llm-progress.ts');
  assert.match(transport, /\/api\/llm\/progress/, 'the account API path is dedicated to LLMs');
  assert.match(transport, /loadOwnLlmProgress\(\)/, 'load falls back to the LLM column');
  assert.match(transport, /saveOwnLlmProgress\(payload\)/, 'save falls back to the LLM RPC');
  assert.match(transport, /result\.status === 401\) return \{ ok: false, reason: 'signed-out' \}/,
    'a signed-out response is not turned into a local write');
});

test('an unapplied LLM migration is shown as migration, not as a missing account API', () => {
  const transport = code('src/core/data/llm-progress.ts');
  assert.match(transport, /direct\.reason === 'missing-schema' \? 'migration' : 'unavailable'/,
    'a missing load column must become the migration reason');
  assert.match(transport, /direct\.reason === 'missing-schema'\) return \{ ok: false, reason: 'migration' \}/,
    'a missing save RPC must become the migration reason');

  const client = code('src/core/auth/client.ts');
  assert.match(client, /llmSchemaGap\(error\)\).{0,80}'missing-schema'/,
    'the direct reader must preserve a schema gap');
  assert.match(client, /error\.code === 'P0001'.{0,40}'rejected'/,
    'a SQL validation error remains a rejected payload');

  const page = code('src/features/llms/LlmCoursePage.tsx');
  assert.match(page, /syncState === 'migration'/, 'the course page must render the migration state');
  assert.match(page, /missing llm_per_course \/ save_my_llm_progress/,
    'the migration copy must name the missing database objects');
  assert.match(page, /no account API on this deployment/, 'the no-API state must remain distinct');
});

test('the LLM page pulls, merges and pushes its own family only', () => {
  const page = code('src/features/llms/LlmCoursePage.tsx');
  assert.match(page, /collectLlmProgress\(state\.attempts\)/);
  assert.match(page, /loadLlmProgress\(\)/);
  assert.match(page, /mergeLlmProgress\(collectLlmProgress\(s\.attempts\), result\.payload\)/,
    'the pull merges against the latest store state, not a stale render snapshot');
  assert.match(page, /merged\.changed/, 'the page patches every merged value, not only absent keys');
  assert.match(page, /saveLlmProgress\(syncPayload\)/);
  assert.match(page, /llmSyncSummary\(syncPayload\)/);
});

test('the API validates LLMs independently from the other courses', () => {
  const server = code('server/app.mjs');
  assert.match(server, /url\.pathname === '\/api\/llm\/progress'/);
  assert.match(server, /function validateLlmPayload/);
  assert.match(server, /key\.startsWith\(LLM_SYNC_PREFIX\)/);
  assert.match(server, /Buffer\.byteLength\(JSON\.stringify\(clean\), 'utf8'\)/,
    'the server measures the same UTF-8 bytes the SQL octet_length check does');
  assert.match(server, /LLM_SYNC_EXACT = \['llmcap', 'llm:last'\]/);
  for (const prefix of ['DSA_SYNC_PREFIX', 'DL_SYNC_PREFIX', 'ML_SYNC_PREFIX', 'NUMPY_SYNC_PREFIXES']) {
    assert.doesNotMatch(server, new RegExp(`function validateLlmPayload[\\s\\S]{0,1400}${prefix}`),
      `the LLM validator must not accept the ${prefix} allowlist`);
  }

  const store = code('server/store.mjs');
  assert.match(store, /getLlmProgress[\s\S]{0,300}llmPerCourse/);
  assert.match(store, /saveLlmProgress[\s\S]{0,400}llmPerCourse: payload/,
    'the LLM writer only writes its own column');
});
