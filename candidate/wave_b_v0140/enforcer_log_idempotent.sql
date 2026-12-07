-- Wave B (v0.14.0, BUG-TS4-6, BUG-TS4-8 & WALL-14695 (b)):
-- 1. Make public.record_enforcer_log(uuid, text, jsonb) idempotent per debate_id / run_token
--    (deletes prior debate_enforcer_log rows for the same debate_id before inserting p_rows,
--    eliminating 3x-4x duplication across Failure Salvage and PERSIST_AND_DRIVE retries).
-- 2. Add public.odv1_update_debate_row_post_panel(...) to persist post-panel debate_results
--    columns (defender_chain_mark, challenger_chain_mark, conceded_split,
--    independent_verdict_raw, judge_model, and final review_notes) when debate_id was created
--    at EARLY_SAVE. Leaves debate_results.citation_block strictly to derive_debate_outcome.
-- 3. Add read-only public.odv1_strong_counts(text[]) returning exact (strongs_number, tokens,
--    verses) from public.original_words with zero pagination cap.
--
-- Strictly offline staged SQL migration draft (NOT executed live).
-- Operational Doc v152 section 20 & section 30: verify live prosrc before live execution and
-- require explicit operator approval before running against production Postgres.

BEGIN;
SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- Pre-flight prior-state check (section 30): confirm public.record_enforcer_log(uuid, text, jsonb)
-- and target tables exist before replacing/creating RPCs.
DO $$
DECLARE
  v_enf_md5 text;
  v_res_col_exists boolean;
  v_ow_col_exists boolean;
BEGIN
  SELECT md5(p.prosrc)
    INTO v_enf_md5
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'record_enforcer_log'
     AND pg_get_function_identity_arguments(p.oid) = 'p_debate_id uuid, p_run_token text, p_rows jsonb';

  IF v_enf_md5 IS DISTINCT FROM '3ab3c3bdbf3775216d462248b52093fc' THEN
    RAISE EXCEPTION 'Wave B pre-flight failed: public.record_enforcer_log(uuid, text, jsonb) prosrc md5 is %, expected 3ab3c3bdbf3775216d462248b52093fc', coalesce(v_enf_md5, 'NULL');
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'debate_results'
       AND column_name = 'conceded_split'
  ) INTO v_res_col_exists;

  IF NOT v_res_col_exists THEN
    RAISE EXCEPTION 'Wave B pre-flight failed: public.debate_results.conceded_split column not found';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'original_words'
       AND column_name = 'strongs_number'
  ) INTO v_ow_col_exists;

  IF NOT v_ow_col_exists THEN
    RAISE EXCEPTION 'Wave B pre-flight failed: public.original_words.strongs_number column not found';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1. BUG-TS4-6: Idempotent replace-by-debate_id public.record_enforcer_log
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_enforcer_log(
  p_debate_id uuid,
  p_run_token text,
  p_rows jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_deleted integer := 0;
  v_inserted integer := 0;
BEGIN
  IF p_run_token IS NULL OR btrim(p_run_token) = '' THEN
    RAISE EXCEPTION 'record_enforcer_log: p_run_token required';
  END IF;

  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'record_enforcer_log: p_rows must be a json array';
  END IF;

  IF jsonb_array_length(p_rows) = 0 THEN
    RETURN jsonb_build_object(
      'ok', true,
      'recorded', true,
      'rows', 0,
      'deleted', 0,
      'inserted', 0
    );
  END IF;

  -- Idempotent replace: remove prior enforcer log rows for this debate_id (or run_token when
  -- debate_id is null) within this same transaction before inserting the canonical batch.
  IF p_debate_id IS NOT NULL THEN
    DELETE FROM public.debate_enforcer_log
     WHERE debate_id = p_debate_id;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
  ELSE
    DELETE FROM public.debate_enforcer_log
     WHERE run_token = p_run_token;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
  END IF;

  INSERT INTO public.debate_enforcer_log (
    debate_id,
    run_token,
    seat,
    seat_role,
    judge_model,
    kind,
    rule,
    item,
    flagged_line,
    prompt_sent,
    full_reply,
    reply_error,
    response_line,
    cure_status,
    cure_reason,
    at
  )
  SELECT
    p_debate_id,
    p_run_token,
    r->>'seat',
    r->>'seat_role',
    r->>'judge_model',
    COALESCE(r->>'kind','cure'),
    r->>'rule',
    r->>'item',
    r->>'flagged_line',
    r->>'prompt_sent',
    r->>'full_reply',
    r->>'reply_error',
    r->>'response_line',
    public.enforcer_status_stored(r->>'cure_status', r->>'cure_reason'),
    r->>'cure_reason',
    NULLIF(r->>'at','')::timestamptz
  FROM jsonb_array_elements(p_rows) AS r;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  RETURN jsonb_build_object(
    'ok', true,
    'recorded', true,
    'rows', v_inserted,
    'deleted', v_deleted,
    'inserted', v_inserted
  );
END
$function$;

-- ASK 494 A2 privilege fence preserved explicitly
REVOKE ALL ON FUNCTION public.record_enforcer_log(uuid, text, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_enforcer_log(uuid, text, jsonb) TO service_role, lab_seat;

-- ---------------------------------------------------------------------------
-- 2. BUG-TS4-8: Persist post-panel debate_results columns (leaving citation_block to derive_debate_outcome)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.odv1_update_debate_row_post_panel(
  p_debate_id uuid,
  p_defender_chain_mark text DEFAULT NULL,
  p_challenger_chain_mark text DEFAULT NULL,
  p_conceded_split jsonb DEFAULT NULL,
  p_independent_verdict_raw text DEFAULT NULL,
  p_judge_model text DEFAULT NULL,
  p_review_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_updated integer := 0;
BEGIN
  IF p_debate_id IS NULL THEN
    RAISE EXCEPTION 'odv1_update_debate_row_post_panel requires non-null p_debate_id';
  END IF;

  UPDATE public.debate_results
     SET defender_chain_mark = coalesce(nullif(btrim(p_defender_chain_mark), ''), defender_chain_mark),
         challenger_chain_mark = coalesce(nullif(btrim(p_challenger_chain_mark), ''), challenger_chain_mark),
         conceded_split = coalesce(p_conceded_split, conceded_split),
         independent_verdict_raw = coalesce(nullif(p_independent_verdict_raw, ''), independent_verdict_raw),
         judge_model = coalesce(nullif(btrim(p_judge_model), ''), judge_model),
         review_notes = coalesce(nullif(btrim(p_review_notes), ''), review_notes)
   WHERE id = p_debate_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  RETURN jsonb_build_object(
    'ok', v_updated = 1,
    'written', v_updated = 1,
    'debate_id', p_debate_id,
    'updated', v_updated
  );
END
$function$;

-- ASK 494 A2 privilege fence preserved explicitly
REVOKE ALL ON FUNCTION public.odv1_update_debate_row_post_panel(uuid, text, text, jsonb, text, text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.odv1_update_debate_row_post_panel(uuid, text, text, jsonb, text, text, text) TO service_role, lab_seat;

-- ---------------------------------------------------------------------------
-- 3. WALL-14695 (b): Exact Strong's token and distinct-verse counts (read-only)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.odv1_strong_counts(
  p_strongs text[]
)
RETURNS TABLE (
  strongs_number text,
  tokens integer,
  verses integer
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT ow.strongs_number,
         count(*)::int AS tokens,
         count(DISTINCT (ow.book, ow.chapter, ow.verse))::int AS verses
    FROM public.original_words ow
   WHERE p_strongs IS NOT NULL
     AND cardinality(p_strongs) > 0
     AND ow.strongs_number = ANY(p_strongs)
   GROUP BY ow.strongs_number;
$function$;

-- ASK 494 A2 privilege fence preserved explicitly
REVOKE ALL ON FUNCTION public.odv1_strong_counts(text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.odv1_strong_counts(text[]) TO service_role, lab_seat;

-- Post-write verification inside the transaction
DO $$
DECLARE
  v_enf_ok boolean;
  v_upd_ok boolean;
  v_sc_ok boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'record_enforcer_log'
       AND pg_get_function_identity_arguments(p.oid) = 'p_debate_id uuid, p_run_token text, p_rows jsonb'
       AND p.prosecdef = true
       AND has_function_privilege('service_role', p.oid, 'EXECUTE')
       AND has_function_privilege('lab_seat', p.oid, 'EXECUTE')
       AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
       AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
  ) INTO v_enf_ok;

  SELECT EXISTS (
    SELECT 1
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'odv1_update_debate_row_post_panel'
       AND pg_get_function_identity_arguments(p.oid) = 'p_debate_id uuid, p_defender_chain_mark text, p_challenger_chain_mark text, p_conceded_split jsonb, p_independent_verdict_raw text, p_judge_model text, p_review_notes text'
       AND p.prosecdef = true
       AND has_function_privilege('service_role', p.oid, 'EXECUTE')
       AND has_function_privilege('lab_seat', p.oid, 'EXECUTE')
       AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
       AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
  ) INTO v_upd_ok;

  SELECT EXISTS (
    SELECT 1
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public'
       AND p.proname = 'odv1_strong_counts'
       AND pg_get_function_identity_arguments(p.oid) = 'p_strongs text[]'
       AND p.prosecdef = true
       AND has_function_privilege('service_role', p.oid, 'EXECUTE')
       AND has_function_privilege('lab_seat', p.oid, 'EXECUTE')
       AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
       AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
  ) INTO v_sc_ok;

  IF NOT v_enf_ok OR NOT v_upd_ok OR NOT v_sc_ok THEN
    RAISE EXCEPTION 'Wave B post-write verification failed (enf_ok=%, upd_ok=%, sc_ok=%)', v_enf_ok, v_upd_ok, v_sc_ok;
  END IF;
END $$;

COMMIT;
