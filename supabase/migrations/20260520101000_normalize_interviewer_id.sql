CREATE OR REPLACE FUNCTION normalize_interview_interviewer_id()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.interviewer_id = 0 THEN
    NEW.interviewer_id := NULL;
  END IF;
  RETURN NEW;
END;
$$;

-- The `interview` table belongs to an older schema and is absent from the current project. A bare
-- DROP/CREATE TRIGGER fails the whole preview with "relation interview does not exist", so install
-- the trigger only when the table actually exists.
DO $do$
BEGIN
  IF to_regclass('public.interview') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_normalize_interview_interviewer_id ON public.interview;

    CREATE TRIGGER trg_normalize_interview_interviewer_id
    BEFORE INSERT OR UPDATE ON public.interview
    FOR EACH ROW
    EXECUTE FUNCTION normalize_interview_interviewer_id();
  END IF;
END;
$do$;
