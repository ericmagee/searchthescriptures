-- Revert Revision 43 (REV43-DG8-SERVED-SET / Option 1) Split Step 2: Supabase SQL Editor Revert DDL Snippet
-- Precondition: revert_rev43_dg8_dml_and_funcs_only.sql has already reverted guard_served_sets(8) back to 19 sights.
-- Idempotent and safe if execution stops after any statement.
DO $$
DECLARE
  v_max_len integer;
  v_chk text;
BEGIN
  SELECT pg_get_constraintdef(c.oid) INTO v_chk
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'
     AND c.conname = 'guard_served_sets_sight_numbers_check';

  IF v_chk IS NOT NULL AND v_chk LIKE '%<= 19%' THEN
    RAISE NOTICE 'Rev 43 revert DDL already applied: guard_served_sets_sight_numbers_check is %', v_chk;
    RETURN;
  END IF;

  SELECT coalesce(max(cardinality(sight_numbers)), 0) INTO v_max_len FROM public.guard_served_sets;
  IF v_max_len > 19 THEN
    RAISE EXCEPTION 'Rev 43 revert DDL blocked: guard_served_sets still has row with cardinality % (> 19); run revert_rev43_dg8_dml_and_funcs_only.sql first', v_max_len;
  END IF;

  ALTER TABLE public.guard_served_sets
    DROP CONSTRAINT guard_served_sets_sight_numbers_check,
    ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 19);
END $$;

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
  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 19%' THEN
    RAISE EXCEPTION 'Rev 43 revert DDL post-write mismatch on guard_served_sets_sight_numbers_check: expected <= 19, got %', coalesce(v_chk, '<missing>');
  END IF;
END $$;
