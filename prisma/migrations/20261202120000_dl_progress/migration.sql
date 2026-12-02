-- Dedicated Deep Learning per-course progress column + direct sync.
--
-- WHY THIS IS A SEPARATE COLUMN. `progress_snapshots.per_course` is the NumPy payload and
-- `ml_per_course` is ML's. Their validators accept only their own key families, and each save RPC
-- REPLACES its whole column. Reusing either for Deep Learning would mix the families and let one
-- course erase another. This migration adds `dl_per_course` beside them; no course writer touches
-- another course's column.
--
-- SAFETY. The column is additive with a `'{}'` default, so existing rows and older clients keep
-- working. This migration does NOT change RLS, table grants, the SELECT policy, or the existing
-- generic/NumPy/ML functions. The new RPC is SECURITY DEFINER, derives the caller from `auth.uid()`
-- (never an argument), writes only the caller's `dl_per_course`, and is granted to `authenticated`
-- only. The payload accepts `dmod:` records and the exact `dlcap` checklist, bounded to 600 records,
-- 20 KB per draft and 64 KB total; the same limits are enforced by the client and `server/app.mjs`.
--
-- Apply with `npm run db:deploy`. Never `migrate reset` or `db push` against production.

ALTER TABLE public.progress_snapshots
  ADD COLUMN IF NOT EXISTS dl_per_course jsonb NOT NULL DEFAULT '{}'::jsonb;

/**
 * The Deep Learning payload validator. It is deliberately separate from `checked_per_course` and
 * `checked_ml_per_course`: a NumPy or ML key, or any unknown key, is rejected, so the three course
 * families cannot collide.
 */
CREATE OR REPLACE FUNCTION public.checked_dl_per_course(input jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
SET search_path = ''
AS $function$
DECLARE
  payload jsonb := COALESCE(input, '{}'::jsonb);
BEGIN
  IF jsonb_typeof(payload) <> 'object' THEN
    RAISE EXCEPTION 'dl_per_course must be a JSON object.';
  END IF;
  IF octet_length(payload::text) > 65536 THEN
    RAISE EXCEPTION 'dl_per_course exceeds the payload limit.';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(payload)) > 600 THEN
    RAISE EXCEPTION 'dl_per_course holds too many records.';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM jsonb_each(payload) AS entry(key, value)
    WHERE NOT (entry.key LIKE 'dmod:%' OR entry.key = 'dlcap')
      OR jsonb_typeof(entry.value) <> 'object'
      OR (
        entry.value ? 'answer'
        AND (
          jsonb_typeof(entry.value -> 'answer') <> 'string'
          OR char_length(entry.value ->> 'answer') > 20000
        )
      )
  ) THEN
    RAISE EXCEPTION 'dl_per_course must hold only bounded dmod records and the dlcap checklist.';
  END IF;
  RETURN payload;
END;
$function$;

REVOKE ALL ON FUNCTION public.checked_dl_per_course(jsonb) FROM PUBLIC, anon;

/**
 * Course-only Deep Learning write. It touches only `dl_per_course`, so it can never overwrite XP,
 * the resume position, NumPy's `per_course` or ML's `ml_per_course`. A missing snapshot row is
 * created with database defaults; the profile bootstrap deliberately writes no role or status.
 */
CREATE OR REPLACE FUNCTION public.save_my_dl_progress(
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
    RAISE EXCEPTION 'Sign in to save Deep Learning progress.';
  END IF;

  course_payload := public.checked_dl_per_course(per_course);

  INSERT INTO public.profiles (id) VALUES (me) ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.progress_snapshots (user_id, dl_per_course, updated_at)
  VALUES (me, course_payload, now())
  ON CONFLICT (user_id) DO UPDATE SET
    dl_per_course = EXCLUDED.dl_per_course,
    updated_at = now();
END;
$function$;

REVOKE ALL ON FUNCTION public.save_my_dl_progress(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_my_dl_progress(jsonb) TO authenticated;
