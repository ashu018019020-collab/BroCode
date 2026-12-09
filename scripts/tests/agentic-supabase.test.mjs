/**
 * The Agentic AI per-course persistence contract.
 *
 * NumPy owns `per_course`, ML `ml_per_course`, Deep Learning `dl_per_course`, DSA `dsa_per_course`
 * and LLMs `llm_per_course`; Agentic AI gets its own additive `agentic_per_course` column and
 * identity-bound RPC. The payload also carries `code:agentic-ai:` topic code, so its budget is
 * larger while every other course's key stays rejected.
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

const SQL_PATH = 'prisma/migrations/20261209120000_agentic_progress/migration.sql';

test('Agentic AI gets an additive column separate from every other course', () => {
  const sql = read(SQL_PATH);
  assert.match(sql,
    /ALTER TABLE public\.progress_snapshots\s+ADD COLUMN IF NOT EXISTS agentic_per_course jsonb NOT NULL DEFAULT '\{\}'::jsonb/,
    'the Agentic column must be additive and default to an empty object');
  assert.doesNotMatch(code(SQL_PATH), /ADD COLUMN IF NOT EXISTS (?:per_course|ml_per_course|dl_per_course|dsa_per_course|llm_per_course)/,
    'the existing course columns must not be altered or reused');
  assert.match(read('prisma/schema.prisma'),
    /agenticPerCourse\s+Json\s+@default\("\{\}"\)\s+@map\("agentic_per_course"\)/,
    'Prisma must know the dedicated column');
});

test('the Agentic RPC is identity-bound and accepts only Agentic records and code', () => {
  const sql = read(SQL_PATH);
  assert.match(sql, /me uuid := auth\.uid\(\)/, 'the caller comes from the signed JWT');
  assert.match(sql, /SECURITY DEFINER/, 'the writer must bypass RLS only for its own upsert');
  assert.match(sql, /SET search_path = ''/, 'the function must not inherit a search path');
  assert.match(sql, /CREATE OR REPLACE FUNCTION public\.save_my_agentic_progress\(/);
  assert.match(sql, /entry\.key LIKE 'amod:%'/, 'only Agentic section keys are accepted');
  assert.match(sql, /entry\.key LIKE 'code:agentic-ai:%'/, 'Agentic topic code is part of the allowlist');
  assert.match(sql, /entry\.key IN \('agentcap', 'agent:last'\)/, 'the capstone and resume keys travel');
  for (const foreign of ['lmod:%', 'dmod:%', 'mmod:%', 'nmod:%', 'dsamod:%', 'code:generative-ai:%']) {
    assert.doesNotMatch(sql, new RegExp(`entry\\.key LIKE '${foreign}'`), `${foreign} must not be accepted`);
  }
  for (const foreign of ['llmcap', 'dlcap', 'mcap', 'ncap', 'dsacap', 'llm:last']) {
    assert.doesNotMatch(sql, new RegExp(`entry\\.key = '${foreign}'`), `${foreign} must not be accepted`);
  }
  assert.match(sql, /octet_length\(payload::text\) > 524288/, 'the whole payload is bounded at 512 KB');
  assert.match(sql, /jsonb_object_keys\(payload\)\) > 800/, 'the record count is bounded');
  assert.match(sql, /char_length\(entry\.value ->> 'answer'\) > 20000/, 'a draft or code cell is bounded');
  assert.match(sql, /INSERT INTO public\.progress_snapshots \(user_id, agentic_per_course, updated_at\)/,
    'the course-only writer touches the Agentic column, not the counters');
  assert.match(sql, /agentic_per_course = EXCLUDED\.agentic_per_course/, 'the write replaces only the Agentic payload');
  assert.doesNotMatch(sql, /save_my_agentic_progress[\s\S]{0,1400}xp\s*=/, 'the Agentic path must not write XP');
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.save_my_agentic_progress\(jsonb\) FROM PUBLIC, anon/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.save_my_agentic_progress\(jsonb\) TO authenticated/);
});

test('the existing writers remain separate from the Agentic column', () => {
  const migrations = [
    'prisma/migrations/20261112130000_progress_per_course/migration.sql',
    'prisma/migrations/20261120120000_ml_progress/migration.sql',
    'prisma/migrations/20261202120000_dl_progress/migration.sql',
    'prisma/migrations/20261207120000_dsa_progress/migration.sql',
    'prisma/migrations/20261208120000_llm_progress/migration.sql',
  ];
  for (const migration of migrations) {
    assert.doesNotMatch(read(migration), /agentic_per_course/, `${migration} must not learn about Agentic storage`);
  }
  const store = code('server/store.mjs');
  assert.doesNotMatch(store, /saveProgress\([\s\S]{0,700}agenticPerCourse/,
    'the generic snapshot writer must not overwrite the Agentic column');
});

test('the Agentic migration does not weaken RLS or table privileges', () => {
  const sql = code(SQL_PATH);
  assert.doesNotMatch(sql, /CREATE POLICY|ALTER POLICY|DROP POLICY|ENABLE ROW LEVEL SECURITY|DISABLE ROW LEVEL SECURITY/i,
    'the existing own-row SELECT policy must remain the only read policy');
  assert.doesNotMatch(sql, /GRANT\s+(?:ALL|INSERT|UPDATE|DELETE|TRUNCATE)[\s\S]{0,80}ON\s+(?:TABLE\s+)?public\.progress_snapshots/i,
    'Agentic AI must not add a direct table write grant');
  assert.doesNotMatch(sql, /^\s*(DROP TABLE|DROP COLUMN|TRUNCATE|DELETE FROM)/im,
    'the migration must stay additive');
});

test('the static Agentic client reads and writes its own column through the narrow RPC', () => {
  const client = code('src/core/auth/client.ts');
  assert.match(client, /from\('progress_snapshots'\)\s*\.select\('agentic_per_course'\)/,
    'the read path selects the Agentic column');
  assert.match(client, /rpc\('save_my_agentic_progress', \{ per_course: payload \}\)/,
    'the direct write uses the dedicated Agentic function');

  const transport = code('src/core/data/agentic-progress.ts');
  assert.match(transport, /\/api\/agentic\/progress/, 'the account API path is dedicated to Agentic AI');
  assert.match(transport, /loadOwnAgenticProgress\(\)/, 'load falls back to the Agentic column');
  assert.match(transport, /saveOwnAgenticProgress\(payload\)/, 'save falls back to the Agentic RPC');
  assert.match(transport, /result\.status === 401\) return \{ ok: false, reason: 'signed-out' \}/,
    'a signed-out response is not turned into a local write');
});

test('an unapplied Agentic migration is shown as migration, not as a missing account API', () => {
  const transport = code('src/core/data/agentic-progress.ts');
  assert.match(transport, /direct\.reason === 'missing-schema' \? 'migration' : 'unavailable'/,
    'a missing load column must become the migration reason');
  assert.match(transport, /direct\.reason === 'missing-schema'\) return \{ ok: false, reason: 'migration' \}/,
    'a missing save RPC must become the migration reason');

  const client = code('src/core/auth/client.ts');
  assert.match(client, /agenticSchemaGap\(error\)\).{0,80}'missing-schema'/,
    'the direct reader must preserve a schema gap');
  assert.match(client, /error\.code === 'P0001'.{0,40}'rejected'/,
    'a SQL validation error remains a rejected payload');

  const page = code('src/features/agentic-ai/AgenticCoursePage.tsx');
  assert.match(page, /syncState === 'migration'/, 'the course page must render the migration state');
  assert.match(page, /missing agentic_per_course \/ save_my_agentic_progress/,
    'the migration copy must name the missing database objects');
  assert.match(page, /no account API on this deployment/, 'the no-API state must remain distinct');
});

test('the Agentic page pulls, merges and pushes its own family and code', () => {
  const page = code('src/features/agentic-ai/AgenticCoursePage.tsx');
  assert.match(page, /collectAgenticProgress\(state\.attempts\)/);
  assert.match(page, /loadAgenticProgress\(\)/);
  assert.match(page, /mergeAgenticProgress\(collectAgenticProgress\(s\.attempts\), result\.payload\)/,
    'the pull merges against the latest store state, not a stale render snapshot');
  assert.match(page, /merged\.changed/, 'the page patches every merged value, not only absent keys');
  assert.match(page, /saveAgenticProgress\(syncPayload\)/);
  assert.match(page, /agenticSyncSummary\(syncPayload\)/);
});

test('the editor only adopts restored code when it has no unsaved edits', () => {
  const workspace = code('src/features/numpy-mastery/NWorkspace.tsx');
  assert.match(workspace, /lastStoredCode/, 'the panel tracks the last stored copy');
  assert.match(workspace, /codeDirty/, 'the panel tracks unsaved keystrokes');
  assert.match(workspace, /if \(!codeDirty\.current\) setCode\(savedCode \|\| source\)/,
    'remote code must not overwrite a local draft');
  assert.match(workspace, /saveAnswer\(pending\.codeKey, pending\.code\)/,
    'a last-moment edit is flushed before the topic unmounts');
});

test('the API validates Agentic AI independently and allows a bounded code payload', () => {
  const server = code('server/app.mjs');
  assert.match(server, /url\.pathname === '\/api\/agentic\/progress'/);
  assert.match(server, /function validateAgenticPayload/);
  assert.match(server, /key\.startsWith\(AGENTIC_SYNC_PREFIX\)/);
  assert.match(server, /key\.startsWith\(AGENTIC_CODE_PREFIX\)/);
  assert.match(server, /AGENTIC_MAX_BYTES = 512 \* 1024/);
  assert.match(server, /readJson\(request, AGENTIC_MAX_BODY_BYTES\)/,
    'only the Agentic route raises the body limit');
  assert.match(server, /Buffer\.byteLength\(JSON\.stringify\(clean\), 'utf8'\)/,
    'the server measures the same UTF-8 bytes the SQL octet_length check does');
  for (const prefix of ['DSA_SYNC_PREFIX', 'DL_SYNC_PREFIX', 'ML_SYNC_PREFIX', 'NUMPY_SYNC_PREFIXES', 'LLM_SYNC_PREFIX']) {
    assert.doesNotMatch(server, new RegExp(`function validateAgenticPayload[\\s\\S]{0,1200}${prefix}`),
      `the Agentic validator must not accept the ${prefix} allowlist`);
  }

  const store = code('server/store.mjs');
  assert.match(store, /getAgenticProgress[\s\S]{0,300}agenticPerCourse/);
  assert.match(store, /saveAgenticProgress[\s\S]{0,400}agenticPerCourse: payload/,
    'the Agentic writer only writes its own column');
});
