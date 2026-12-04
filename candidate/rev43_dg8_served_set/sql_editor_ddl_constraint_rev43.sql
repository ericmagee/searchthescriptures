-- Revision 43 (REV43-DG8-SERVED-SET / Option 1) Split Step 1: Supabase SQL Editor DDL Snippet
-- Operational Doc v152 section 4: run this single ALTER TABLE DDL in Supabase SQL Editor (avoids MCP execute_sql timeout on DROP CONSTRAINT).
-- Idempotent and safe if execution stops after any statement: existing 19-sight row satisfies <= 25, and re-running when already <= 25 is a clean no-op.
-- Pending explicit operator ruling before any live execution (WALL-14251 & WALL-14265 item 5a).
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

  IF v_chk IS NOT NULL AND v_chk LIKE '%<= 25%' THEN
    RAISE NOTICE 'Rev 43 DDL already applied: guard_served_sets_sight_numbers_check is %', v_chk;
    RETURN;
  END IF;

  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 19%' THEN
    RAISE EXCEPTION 'Rev 43 DDL prior-state mismatch on guard_served_sets_sight_numbers_check: expected <= 19 (or <= 25), got %', coalesce(v_chk, '<missing>');
  END IF;

  ALTER TABLE public.guard_served_sets
    DROP CONSTRAINT guard_served_sets_sight_numbers_check,
    ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 25);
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
  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 25%' THEN
    RAISE EXCEPTION 'Rev 43 DDL post-write mismatch on guard_served_sets_sight_numbers_check: expected <= 25, got %', coalesce(v_chk, '<missing>');
  END IF;
END $$;
