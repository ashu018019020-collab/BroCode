# LLM progress sync — apply and verify

The LLM course stores its own records in `public.progress_snapshots.llm_per_course`:

| Key | Meaning |
| --- | --- |
| `lmod:<module>:<section>` | one completed section, e.g. `lmod:llm01:learn` |
| `llmcap` | capstone evidence checklist (`answer` is a JSON array of criteria) |
| `llm:last` | resume pointer, `answer` is `<module>:<section>` |

The column is separate from NumPy's `per_course`, ML's `ml_per_course`, Deep Learning's
`dl_per_course` and DSA's `dsa_per_course`, so one course's save can never erase another's. The
client, `server/app.mjs` and the SQL validator all enforce the same allowlist and limits (600
records, 20 KB per answer, 64 KB total).

## Apply the migration

```bash
npm run db:check     # confirms DATABASE_URL / DIRECT_URL are really usable
npm run db:deploy    # applies prisma/migrations/20261208120000_llm_progress
```

`20261208120000_llm_progress` is additive: it adds the column with a `'{}'` default, the
`checked_llm_per_course(jsonb)` validator and the `save_my_llm_progress(jsonb)` RPC. It does not
change RLS, table grants or any existing function. Do not `migrate reset` or `db push` against
production.

## Verify the objects

```sql
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'progress_snapshots'
  and column_name = 'llm_per_course';
-- one row: llm_per_course, jsonb, NO, '{}'::jsonb
```

```sql
select p.proname, pg_get_function_identity_arguments(p.oid) as args,
       p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('save_my_llm_progress', 'checked_llm_per_course');
-- save_my_llm_progress(jsonb) SECURITY DEFINER
```

## Verify a saved section crosses devices

1. Sign in as account A on device 1, open `/#/llms?module=llm01&section=learn` and record the
   section. The course page should show `Account sync · saved to your account (1 section · resume)`.
2. Reload. The section counter stays at `1/10` and the resume chip still points at Module 01.
3. Sign in as account A on device 2 (or a private window). `/#/llms` should show `1/10` and the same
   resume position before the learner opens anything.
4. Confirm the row without exposing another account's data:

```sql
select ps.llm_per_course ? 'lmod:llm01:learn' as has_learn,
       ps.llm_per_course #>> '{lmod:llm01:learn,done}' as learn_done,
       ps.llm_per_course #>> '{llm:last,answer}' as resume
from public.progress_snapshots ps
where ps.user_id = auth.uid();
```

Two expected states are honest and distinct: `missing llm_per_course / save_my_llm_progress` means
the migration is not applied (progress stays local), while `no account API on this deployment`
means this host has no Node API and the direct Supabase column/RPC path is in use.
