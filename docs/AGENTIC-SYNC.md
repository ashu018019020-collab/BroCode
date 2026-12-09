# Agentic AI progress sync — apply and verify

The Agentic AI course stores its own records in
`public.progress_snapshots.agentic_per_course`. The payload is separate from NumPy's `per_course`,
ML's `ml_per_course`, Deep Learning's `dl_per_course`, DSA's `dsa_per_course` and LLMs'
`llm_per_course`, so one course's save cannot erase another's.

| Key | Meaning |
| --- | --- |
| `amod:<module>:<section>` | one completed section, e.g. `amod:ag01:learn` |
| `agentcap` | capstone evidence checklist (`answer` is a JSON array of criteria) |
| `agent:last` | resume pointer, `answer` is `<module>:<section>` |
| `code:agentic-ai:<module>:<entry>` | one topic's saved editor code |

The client, `server/app.mjs` and the SQL validator enforce the same allowlist and limits: 800
records, 20 KB per answer or code cell, and 512 KB total. A code cell over 20 KB stays on the device
instead of being truncated into a broken program.

## Environment

Browser build (safe to publish):

```bash
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
# auto detects static hosts; set on only when this custom domain runs server/
VITE_ACCOUNT_API=auto
```

Server-only values for `npm run db:deploy` and the optional account API. Never add `VITE_` to these:

```bash
DATABASE_URL=postgresql://...   # session pooler, used by Prisma
DIRECT_URL=postgresql://...     # direct connection, used by migrations
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
SUPABASE_SECRET_KEY=your-supabase-secret-key
WEB_ORIGIN=https://your-app.example
```

A static deployment needs only the two `VITE_` values plus this migration. The signed-in browser
writes the column through `save_my_agentic_progress`; it never receives a service key.

## Apply the migration

```bash
npm run db:generate  # regenerates the Prisma client with agenticPerCourse
npm run db:check     # confirms DATABASE_URL / DIRECT_URL are really usable
npm run db:deploy    # applies prisma/migrations/20261209120000_agentic_progress
```

`20261209120000_agentic_progress` is additive: it adds the column with a `'{}'` default, the
`checked_agentic_per_course(jsonb)` validator and the `save_my_agentic_progress(jsonb)` RPC. It
does not change RLS, table grants or any existing function. Do not `migrate reset` or `db push`
against production.

## Verify the objects

```sql
select column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name = 'progress_snapshots'
  and column_name = 'agentic_per_course';
-- one row: agentic_per_course, jsonb, NO, '{}'::jsonb
```

```sql
select p.proname, pg_get_function_identity_arguments(p.oid) as args,
       p.prosecdef as security_definer
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in ('save_my_agentic_progress', 'checked_agentic_per_course');
-- save_my_agentic_progress(jsonb) SECURITY DEFINER
```

## Verify a device change

1. Sign in as account A on device 1. Open `/#/agentic-ai?module=ag01&section=learn`, record the
   section, and edit the topic code.
2. The course page should show `Account sync · saved to your account (1 section · 1 code cell · resume)`.
3. Reload and check that the section counter, resume chip and edited code are unchanged.
4. Sign in as account A on device 2, or in a private window. Open the same module. The section must
   be recorded and the editor must load the saved code.
5. Confirm the row without exposing another account's data:

```sql
select ps.agentic_per_course ? 'amod:ag01:learn' as has_learn,
       ps.agentic_per_course #>> '{amod:ag01:learn,done}' as learn_done,
       ps.agentic_per_course #>> '{agent:last,answer}' as resume,
       (select count(*)
        from jsonb_object_keys(ps.agentic_per_course) as keys(key)
        where key like 'code:agentic-ai:%') as code_cells
from public.progress_snapshots ps
where ps.user_id = auth.uid();
```

Two expected states are honest and distinct: `missing agentic_per_course /
save_my_agentic_progress` means the migration is not applied (progress stays local), while
`no account API on this deployment` means this host has no Node API and the direct Supabase
column/RPC path is in use.
