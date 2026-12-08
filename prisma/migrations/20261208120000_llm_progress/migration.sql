-- Dedicated LLM per-course progress column + direct sync.
--
-- WHY THIS IS A SEPARATE COLUMN. `progress_snapshots.per_course` is the NumPy payload,
-- `ml_per_course` is ML's, `dl_per_course` is Deep Learning's and `dsa_per_course` is DSA's. Their
-- validators accept only their own key families, and each save RPC REPLACES its whole column.
-- Reusing any of them for LLMs would mix the families and let one course erase another. This
-- migration adds `llm_per_course` beside them; no course writer touches another course's column.
--
-- SAFETY. The column is additive with a `'{}'` default, so existing rows and older clients keep
-- working. This migration does NOT change RLS, table grants, the SELECT policy, or the existing
-- generic/NumPy/ML/Deep Learning/DSA functions. The new RPC is SECURITY DEFINER, derives the caller
-- from `auth.uid()` (never an argument), writes only the caller's `llm_per_course`, and is granted
-- to `authenticated` only. The payload accepts `lmod:` section records, the exact `llmcap` evidence
-- checklist and the exact `llm:last` resume pointer, bounded to 600 records, 20 KB per answer and
-- 64 KB total; the same limits are enforced by the client and `server/app.mjs`.
--
-- Apply with `npm run db:deploy`. Never `migrate reset` or `db push` against production.

ALTER TABLE public.progress_snapshots
  ADD COLUMN IF NOT EXISTS llm_per_course jsonb NOT NULL DEFAULT '{}'::jsonb;

/**
 * The LLM payload validator. It is deliberately separate from `checked_per_course`,
 * `checked_ml_per_course`, `checked_dl_per_course` and `checked_dsa_per_course`: another course's
 * key, or any unknown key, is rejected, so the five course families cannot collide.
 */
CREATE OR REPLACE FUNCTION public.checked_llm_per_course(input jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $function$
DECLARE
  payload jsonb := COALESCE(input, '{}'::jsonb);
BEGIN
  IF jsonb_typeof(payload) <> 'object' THEN
    RAISE EXCEPTION 'llm_per_course must be a JSON object.';
  END IF;
  IF octet_length(payload::text) > 65536 THEN
    RAISE EXCEPTION 'llm_per_course exceeds the payload limit.';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(payload)) > 600 THEN
    RAISE EXCEPTION 'llm_per_course holds too many records.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_each(payload) AS entry(key, value)
    WHERE NOT (entry.key LIKE 'lmod:%' OR entry.key IN ('llmcap', 'llm:last'))
      OR jsonb_typeof(entry.value) <> 'object'
      OR (
        entry.value ? 'answer'
        AND (
          jsonb_typeof(entry.value -> 'answer') <> 'string'
          OR char_length(entry.value ->> 'answer') > 20000
        )
      )
  ) THEN
    RAISE EXCEPTION 'llm_per_course must hold only bounded lmod records, the llmcap checklist and the llm:last resume pointer.';
  END IF;
  RETURN payload;
END;
$function$;

REVOKE ALL ON FUNCTION public.checked_llm_per_course(jsonb) FROM PUBLIC, anon;

/**
 * Course-only LLM write. It touches only `llm_per_course`, so it can never overwrite XP, the resume
 * position, or another course's payload. A missing snapshot row is created with database defaults;
 * the profile bootstrap deliberately writes no role or status.
 */
CREATE OR REPLACE FUNCTION public.save_my_llm_progress(
  per_course jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  me uuid := auth.uid();
  course_payload jsonb;
BEGIN
  IF me IS NULL THEN
    RAISE EXCEPTION 'Sign in to save LLM progress.';
  END IF;

  course_payload := public.checked_llm_per_course(per_course);

  INSERT INTO public.profiles (id) VALUES (me) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.progress_snapshots (user_id, llm_per_course, updated_at)
  VALUES (me, course_payload, now())
  ON CONFLICT (user_id) DO UPDATE SET
    llm_per_course = EXCLUDED.llm_per_course,
    updated_at = now();
END;
$function$;

REVOKE ALL ON FUNCTION public.save_my_llm_progress(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_my_llm_progress(jsonb) TO authenticated;
