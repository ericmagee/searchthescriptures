-- Revert Revision 39 (REV39-SIGHT24-SERVED-SET) Split Step 2: Supabase SQL Editor Revert DDL Snippet
-- Precondition: revert_sql_rev39_sight24_dml_and_funcs_only.sql has already reverted guard_served_sets(8) back to 18 sights.
DO $$
DECLARE
  v_max_len integer;
BEGIN
  SELECT coalesce(max(cardinality(sight_numbers)), 0) INTO v_max_len FROM public.guard_served_sets;
  IF v_max_len > 18 THEN
    RAISE EXCEPTION 'Rev 39 revert DDL blocked: guard_served_sets still has row with cardinality % (> 18); run revert_sql_rev39_sight24_dml_and_funcs_only.sql first', v_max_len;
  END IF;
END $$;

ALTER TABLE public.guard_served_sets
  DROP CONSTRAINT guard_served_sets_sight_numbers_check,
  ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 18);

DO $$
DECLARE
  v_chk text;
BEGIN
  SELECT pg_get_constraintdef(c.oid) INTO v_chk
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'
     AND c.conname = 'guard_served_sets_sight_numbers_check';
  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 18%' THEN
    RAISE EXCEPTION 'Rev 39 revert DDL post-write mismatch on guard_served_sets_sight_numbers_check: expected <= 18, got %', coalesce(v_chk, '<missing>');
  END IF;
END $$;
