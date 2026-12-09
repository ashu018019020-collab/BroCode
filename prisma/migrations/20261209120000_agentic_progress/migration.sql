-- Dedicated Agentic AI per-course progress column + direct sync.
--
-- WHY THIS IS A SEPARATE COLUMN. `progress_snapshots.per_course` is NumPy, `ml_per_course` is ML,
-- `dl_per_course` is Deep Learning, `dsa_per_course` is DSA and `llm_per_course` is LLMs. Each
-- course validator accepts only its own key family, and each save RPC replaces its whole column.
-- Reusing another column for Agentic AI would mix the families and let one course erase another.
-- This migration adds `agentic_per_course` beside them; no course writer touches another course's
-- column.
--
-- WHAT TRAVELS. The Agentic AI workspace writes `amod:<module>:<section>` records, the exact
-- `agentcap` evidence checklist, the exact `agent:last` resume pointer and per-topic saved code
-- under `code:agentic-ai:<module>:<entry>`. The saved code is why this payload gets a larger
-- budget than the other courses: 160 section records plus up to 448 executable cells.
--
-- SAFETY. The column is additive with a `'{}'` default, so existing rows and older clients keep
-- working. This migration does NOT change RLS, table grants, the SELECT policy, or the existing
-- generic/NumPy/ML/Deep Learning/DSA/LLM functions. The new RPC is SECURITY DEFINER, derives the
-- caller from `auth.uid()` (never an argument), writes only the caller's `agentic_per_course`, and
-- is granted to `authenticated` only. The payload accepts only the Agentic key family, bounded to
-- 800 records, 20 KB per answer or code cell and 512 KB total; the same limits are enforced by the
-- client and `server/app.mjs`.
--
-- Apply with `npm run db:deploy`. Never `migrate reset` or `db push` against production.

ALTER TABLE public.progress_snapshots
  ADD COLUMN IF NOT EXISTS agentic_per_course jsonb NOT NULL DEFAULT '{}'::jsonb;

/**
 * The Agentic AI payload validator. It is deliberately separate from `checked_per_course`,
 * `checked_ml_per_course`, `checked_dl_per_course`, `checked_dsa_per_course` and
 * `checked_llm_per_course`: another course's key, or any unknown key, is rejected, so the six
 * course families cannot collide.
 */
CREATE OR REPLACE FUNCTION public.checked_agentic_per_course(input jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $function$
DECLARE
  payload jsonb := COALESCE(input, '{}'::jsonb);
BEGIN
  IF jsonb_typeof(payload) <> 'object' THEN
    RAISE EXCEPTION 'agentic_per_course must be a JSON object.';
  END IF;
  IF octet_length(payload::text) > 524288 THEN
    RAISE EXCEPTION 'agentic_per_course exceeds the payload limit.';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(payload)) > 800 THEN
    RAISE EXCEPTION 'agentic_per_course holds too many records.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_each(payload) AS entry(key, value)
    WHERE NOT (
        entry.key LIKE 'amod:%'
        OR entry.key LIKE 'code:agentic-ai:%'
        OR entry.key IN ('agentcap', 'agent:last')
      )
      OR jsonb_typeof(entry.value) <> 'object'
      OR (
        entry.value ? 'answer'
        AND (
          jsonb_typeof(entry.value -> 'answer') <> 'string'
          OR char_length(entry.value ->> 'answer') > 20000
        )
      )
  ) THEN
    RAISE EXCEPTION 'agentic_per_course must hold only bounded amod records, agentic topic code, the agentcap checklist and the agent:last resume pointer.';
  END IF;
  RETURN payload;
END;
$function$;

REVOKE ALL ON FUNCTION public.checked_agentic_per_course(jsonb) FROM PUBLIC, anon;

/**
 * Course-only Agentic AI write. It touches only `agentic_per_course`, so it can never overwrite
 * XP, the resume position, or another course's payload. A missing snapshot row is created with
 * database defaults; the profile bootstrap deliberately writes no role or status.
 */
CREATE OR REPLACE FUNCTION public.save_my_agentic_progress(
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
    RAISE EXCEPTION 'Sign in to save Agentic AI progress.';
  END IF;

  course_payload := public.checked_agentic_per_course(per_course);

  INSERT INTO public.profiles (id) VALUES (me) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.progress_snapshots (user_id, agentic_per_course, updated_at)
  VALUES (me, course_payload, now())
  ON CONFLICT (user_id) DO UPDATE SET
    agentic_per_course = EXCLUDED.agentic_per_course,
    updated_at = now();
END;
$function$;

REVOKE ALL ON FUNCTION public.save_my_agentic_progress(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_my_agentic_progress(jsonb) TO authenticated;
