-- Revision 39 (REV39-SIGHT24-SERVED-SET) Split Step 1: Supabase SQL Editor DDL Snippet
-- Operational Doc v152 section 4: run this single ALTER TABLE DDL in Supabase SQL Editor if MCP execute_sql times out on DROP CONSTRAINT.
-- Safe if execution stops after this snippet: existing 18-sight row satisfies <= 19.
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
    RAISE EXCEPTION 'Rev 39 DDL prior-state mismatch on guard_served_sets_sight_numbers_check: expected <= 18, got %', coalesce(v_chk, '<missing>');
  END IF;
END $$;

ALTER TABLE public.guard_served_sets
  DROP CONSTRAINT guard_served_sets_sight_numbers_check,
  ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 19);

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
    RAISE EXCEPTION 'Rev 39 DDL post-write mismatch on guard_served_sets_sight_numbers_check: expected <= 19, got %', coalesce(v_chk, '<missing>');
  END IF;
END $$;
