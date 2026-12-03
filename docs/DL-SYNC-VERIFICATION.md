# Deep Learning sync — two-device verification

Use this after the Deep Learning migration has been applied and the build containing the sync-status
change is deployed. It proves the account API and the direct-Supabase fallback both persist to
`public.progress_snapshots.dl_per_course`, that a second device receives the records, and that the
capstone checklist is a union rather than last-writer-wins.

This is a manual two-device test. The app has no realtime subscription: a device pulls once when the
account arrives and pushes after local changes. An already-open second device will not update until it
is refreshed.

## 1. Apply and verify the schema

Apply the migration through the normal path, never with `migrate reset` or `db push`:

```bash
npm run db:check
npm run db:deploy
```

The migration SQL is `prisma/migrations/20261202120000_dl_progress/migration.sql`. In the Supabase SQL
Editor, verify the column:

```sql
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'progress_snapshots'
  and column_name = 'dl_per_course';
```

Expected: **one row** — `dl_per_course`, `jsonb`, `NO`, default `'{}'::jsonb`.

Verify the RPC and its grants:

```sql
select
  p.proname,
  pg_get_function_identity_arguments(p.oid) as args,
  p.prosecdef as security_definer,
  has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated_can_execute,
  has_function_privilege('anon', p.oid, 'EXECUTE') as anon_can_execute
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('save_my_dl_progress', 'checked_dl_per_course')
order by p.proname;
```

Expected two rows:

| proname | args | security_definer | authenticated | anon |
|---|---|---|---|---|
| `checked_dl_per_course` | `input jsonb` | false | false | false |
| `save_my_dl_progress` | `per_course jsonb` | true | true | false |

If the RPC still answers `PGRST202`/`42883` after the migration, reload PostgREST's schema cache:

```sql
notify pgrst, 'reload schema';
```

Then hard-refresh the app. A stale schema cache is a cache problem, not a missing migration.

## 2. Prepare a clean test account

Use a **throwaway test account**, not a learner's account. Both devices must sign in to the **same**
account. Use two physical devices, or two genuinely separate browser profiles. Two tabs in one profile
share `localStorage` and are not a two-device test.

Capture the test user's id:

```sql
select id, email from auth.users where email = '<TEST_EMAIL>';
```

Expected: exactly one row.

For a repeatable run, clear only the test account's Deep Learning column:

```sql
update public.progress_snapshots ps
set dl_per_course = '{}'::jsonb,
    updated_at = now()
from auth.users u
where ps.user_id = u.id
  and u.email = '<TEST_EMAIL>';
```

This is intentionally scoped to the test account. Never run it for a real learner. If the row does not
exist yet, the update is a no-op; the first RPC save creates it.

Clear site data (or use fresh profiles) in both browsers as well. Otherwise old local records merge
back into the reset account and the baseline is not empty.

Capture the untouched columns for the final isolation check:

```sql
select ps.per_course, ps.ml_per_course, ps.dl_per_course
from public.progress_snapshots ps
join auth.users u on u.id = ps.user_id
where u.email = '<TEST_EMAIL>';
```

Expected: zero rows, or `dl_per_course = '{}'`; keep the `per_course` and `ml_per_course` values for
comparison later.

## 3. Device A creates the first section record

1. Sign in to the test account.
2. Open the course overview: `https://mybrocode.vercel.app/#/deep-learning`.
3. Wait for the account-sync line. With an empty account, expected:
   **“saved to your account (0 sections)”**.
   The line is on the course overview; it is not rendered inside the module workspace.
4. Open module `dl01`: `https://mybrocode.vercel.app/#/deep-learning?module=dl01&section=learn`.
5. Click **Mark section done** at the top of the module workspace.
6. Wait at least 2.5 seconds, then click **All modules** (or return to `/#/deep-learning`).

Expected UI:

- The **“saving 1 section…”** state may be too brief to catch; the required end state is
  **“saved to your account (1 section)”**.
- After the save: **“saved to your account (1 section)”**.
- The `dl01` card shows **`1/10 sections`**.
- The **Learn** section tile shows **`✓ Learn`**.
- Reopening `dl01` shows **Section recorded** instead of **Mark section done**.

Expected database row now has one `dmod:` key:

```sql
select jsonb_pretty(ps.dl_per_course)
from public.progress_snapshots ps
join auth.users u on u.id = ps.user_id
where u.email = '<TEST_EMAIL>';
```

```json
{
  "dmod:dl01:learn": {
    "done": true,
    "tries": 1,
    "ts": 1760000000000
  }
}
```

`ts` is an epoch-millisecond timestamp and will differ on every run; it is not part of the pass/fail
result. The important fields are the key, `done: true`, and `tries: 1`.

If your deployment runs the optional Node API, the browser calls `/api/dl/progress` and expects
`{ ok: true, saved: 1 }`. On Vercel the route is absent by design; the client falls back to
PostgREST. Both paths write the same column, so the database result above is identical.

## 4. Device B receives the record

1. Sign in to the same account in the second profile/device.
2. Open `https://mybrocode.vercel.app/#/deep-learning`.
3. Wait for the account-sync line.

Expected UI:

- **“saved to your account (1 section)”** after the pull.
- `dl01` shows **`1/10 sections`**.
- The **Learn** tile shows **`✓ Learn`**.
- Opening `dl01` shows **Section recorded**.

Do not expect an already-open Device B tab to update by itself; refresh it.

## 5. Device B writes back

1. On Device B, open `/#/deep-learning?module=dl01&section=interview`.
2. Click **Mark section done** for the Interview section.
3. Wait at least 2.5 seconds, then return to `/#/deep-learning`.

Expected UI:

- **“saved to your account (2 sections)”**.
- `dl01` now shows **`2/10 sections`**.
- Both **Learn** and **Interview** tiles are checked.
- Device A will show the same only after a refresh.

Expected database now contains both keys:

```json
{
  "dmod:dl01:learn":     { "done": true, "tries": 1, "ts": 1760000000000 },
  "dmod:dl01:interview": { "done": true, "tries": 1, "ts": 1760000001000 }
}
```

The exact timestamps differ; both keys must be present, each with `done: true`.

## 6. Verify the capstone union

The `dlcap` record is a JSON array of checked rubric criteria in its `answer` field. Two devices must
union their ticks, not overwrite each other.

1. On Device A, refresh the course overview. Confirm **“saved to your account (2 sections)”**.
2. In **Evidence checklist**, tick **“Problem framing and success metric”**.
3. Wait at least 2.5 seconds. Expected: **“saved to your account (2 sections · capstone)”**.
   The intermediate **saving** line may be too brief to catch; do not fail the run if only the final
   state is visible.
4. On Device B, refresh the course overview. Confirm the first criterion is already checked.
5. Tick **“Data documentation and leakage-safe split”**.
6. Wait at least 2.5 seconds. Expected: **“saved to your account (2 sections · capstone)”**.
7. On Device A, refresh again. Expected: **both** criteria are checked.

Expected database `dlcap`:

```json
{
  "dlcap": {
    "answer": "[\"Problem framing and success metric\",\"Data documentation and leakage-safe split\"]",
    "ts": 1760000002000
  }
}
```

Check it directly without depending on key order:

```sql
select
  ps.dl_per_course ? 'dmod:dl01:learn'     as has_learn,
  ps.dl_per_course ? 'dmod:dl01:interview' as has_interview,
  ps.dl_per_course #>> '{dmod:dl01:learn,done}'     as learn_done,
  ps.dl_per_course #>> '{dmod:dl01:learn,tries}'    as learn_tries,
  ps.dl_per_course #>> '{dlcap,answer}'             as capstone_answer,
  ps.updated_at
from public.progress_snapshots ps
join auth.users u on u.id = ps.user_id
where u.email = '<TEST_EMAIL>';
```

Expected:

| Column | Expected |
|---|---|
| `has_learn` | `true` |
| `has_interview` | `true` |
| `learn_done` | `true` |
| `learn_tries` | `1` |
| `capstone_answer` | text containing both criteria names |
| row count for the user | `1` |

Finally, confirm this path did not touch the other courses:

```sql
select ps.per_course, ps.ml_per_course
from public.progress_snapshots ps
join auth.users u on u.id = ps.user_id
where u.email = '<TEST_EMAIL>';
```

Expected: identical to the values captured in step 2. The Deep Learning path must never write
`per_course` or `ml_per_course`.

## Expected network path

On the live Vercel static deployment, the normal successful path is:

1. `POST /api/dl/progress` — absent/404; this is expected.
2. `GET /rest/v1/progress_snapshots?select=dl_per_course` — load the caller's row.
3. `POST /rest/v1/rpc/save_my_dl_progress` — the course-only write.

On a deployment that runs the Node API:

1. `POST /api/dl/progress` with `{ action: "load" }` — returns `{ ok: true, payload }`.
2. `POST /api/dl/progress` with `{ action: "save" }` — returns `{ ok: true, saved: N }`.

In both cases the account sync line must end at **saved**, not at **migration** and not at **no
account API**.

## Pass/fail checklist

- [ ] `dl_per_course` is `jsonb NOT NULL DEFAULT '{}'`.
- [ ] `save_my_dl_progress` exists, is `SECURITY DEFINER`, and is executable by `authenticated`, not
      `anon`.
- [ ] A clean account shows **“saved to your account (0 sections)”**, not the migration message.
- [ ] Device A's Learn record appears in the database as `dmod:dl01:learn`.
- [ ] Device B receives that record after a refresh.
- [ ] Device B's Interview record joins it; the database has both keys.
- [ ] Device A receives the second record after a refresh.
- [ ] The capstone criteria from both devices are present together.
- [ ] `per_course` and `ml_per_course` are unchanged.
- [ ] Exactly one `progress_snapshots` row exists for the test user.

## If it fails

| Symptom | Meaning | First check |
|---|---|---|
| Account line says **awaiting its database migration** | The column or RPC is missing, or PostgREST has not seen it. | Re-run the column/RPC queries, then `notify pgrst, 'reload schema';` |
| Account line says **no account API on this deployment** | The direct read/write failed for a reason other than a schema gap — network, auth, RLS, or a 5xx. | Inspect the failed request and console; confirm the user's session and the row's SELECT policy. |
| Save returns `PGRST202` / `42883` | The RPC is absent or the schema cache is stale. | Apply `20261202120000_dl_progress`, then reload the schema cache. |
| Save returns `PGRST204` / `42703` | `dl_per_course` is absent or the schema cache is stale. | Apply the migration, then reload the schema cache. |
| RPC returns 401/403 or `42501` | Session is missing/expired, or the `authenticated` grant/row policy is wrong. | Re-run the grant query; sign in again. |
| Device B still shows 0 sections | It was opened before Device A saved, and this is a pull-on-arrival design. | Refresh Device B. |
| Database has the key but Device B does not show it | The pull/merge did not apply it. | Hard-refresh, clear site data, and inspect the load response. |
| `per_course` or `ml_per_course` changed | Another course's writer ran, or the wrong column was updated. | Fail the run; do not treat it as a Deep Learning success. |

Reset and repeat from step 2 after clearing both the test row and both browsers' site data.
