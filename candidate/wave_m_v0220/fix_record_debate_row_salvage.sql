-- Wave M Part A (BUG-TS11-RESUME-PERSIST):
-- Update public.record_debate_row(payload jsonb) so that when a resumed debate run calls
-- record_debate_row with a non-salvage payload for a run_token whose existing row was written
-- by Failure Salvage (left(COALESCE(quarantine_reason, ''), 8) = 'SALVAGE:'), the function
-- overwrites all incoming debate_results columns (all 8 round texts, synthesis, citation_check,
-- out_of_round_concessions/detail, review_notes, etc.), clears quarantine_reason to NULL,
-- sets data_class to COALESCE(NULLIF(btrim(payload->>'data_class'), ''), 'study'), and closes
-- out debate_queue if queue_id is present.
--
-- Non-salvage existing rows retain exact ORDER D (BB-6036) idempotent no-op behavior.
-- Cleans the legacy operator personal name from the QUEUE CLOSE-OUT comment per operational_doc
-- section 0(7), and preserves exact ASK 494 A2 EXECUTE grants.
--
-- Strictly offline staged SQL migration draft (NOT executed live).
-- Operational Doc v152 section 20 & section 30: requires explicit operator approval before
-- execution against production Postgres.

BEGIN;
SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- Pre-flight prior-state check (operational_doc section 30): assert live prosrc_md5 of
-- public.record_debate_row(payload jsonb) equals b6e8e6385ad467181170b187e7b2a39e and target
-- columns exist on public.debate_results.
DO $$
DECLARE
  v_md5 text;
  v_quar_col boolean;
  v_dc_col boolean;
BEGIN
  SELECT md5(p.prosrc)
    INTO v_md5
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'record_debate_row'
     AND pg_get_function_identity_arguments(p.oid) = 'payload jsonb';

  IF v_md5 IS DISTINCT FROM 'b6e8e6385ad467181170b187e7b2a39e' THEN
    RAISE EXCEPTION 'Wave M pre-flight failed: public.record_debate_row(payload jsonb) prosrc_md5 is %, expected b6e8e6385ad467181170b187e7b2a39e', COALESCE(v_md5, 'NULL');
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'debate_results'
       AND column_name = 'quarantine_reason'
  ) INTO v_quar_col;

  SELECT EXISTS (
    SELECT 1
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'debate_results'
       AND column_name = 'data_class'
  ) INTO v_dc_col;

  IF NOT v_quar_col OR NOT v_dc_col THEN
    RAISE EXCEPTION 'Wave M pre-flight failed: required debate_results columns missing (quarantine_reason=%, data_class=%)', v_quar_col, v_dc_col;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.record_debate_row(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_cols text;
  v_set_cols text;
  v_id uuid;
  v_existing_quar text;
  v_qid uuid;
  v_marked int := 0;
  v_upd int := 0;
  v_salvage_replaced boolean := false;
BEGIN
  IF payload IS NULL OR jsonb_typeof(payload) <> 'object' THEN
    RAISE EXCEPTION 'record_debate_row: payload must be a json object';
  END IF;
  IF COALESCE(length(payload->>'topic'),0) < 3 THEN
    RAISE EXCEPTION 'record_debate_row: topic required';
  END IF;
  IF COALESCE(length(payload->>'engine'),0) < 1 THEN
    RAISE EXCEPTION 'record_debate_row: engine required';
  END IF;

  -- only real columns, and never let the caller set id/created_at
  SELECT string_agg(quote_ident(k), ', ')
    INTO v_cols
  FROM jsonb_object_keys(payload) k
  WHERE k IN (SELECT column_name FROM information_schema.columns
              WHERE table_schema='public' AND table_name='debate_results')
    AND k NOT IN ('id','created_at');

  IF v_cols IS NULL THEN
    RAISE EXCEPTION 'record_debate_row: payload carried no known debate_results columns';
  END IF;

  EXECUTE format(
    'INSERT INTO debate_results (%s) SELECT %s FROM jsonb_populate_record(null::debate_results, $1) ON CONFLICT (run_token) WHERE run_token IS NOT NULL DO NOTHING RETURNING id',
    v_cols, v_cols)
  USING payload INTO v_id;

  -- ORDER D (BB-6036): a retried save gets back the row its run token already has.
  -- Wave M (BUG-TS11-RESUME-PERSIST): if that existing row is a SALVAGE row and this save is
  -- a non-salvage payload from a resumed run, overwrite the stale salvage columns in place,
  -- clear quarantine_reason, set data_class to 'study' (or payload data_class), and proceed to
  -- QUEUE CLOSE-OUT. Non-salvage existing rows are never overwritten.
  IF v_id IS NULL THEN
    SELECT id, quarantine_reason
      INTO v_id, v_existing_quar
      FROM debate_results
     WHERE run_token = payload->>'run_token';

    IF v_id IS NOT NULL
       AND left(COALESCE(v_existing_quar, ''), 8) = 'SALVAGE:'
       AND left(COALESCE(payload->>'quarantine_reason', ''), 8) <> 'SALVAGE:'
    THEN
      SELECT string_agg(format('%I = src.%I', k, k), ', ')
        INTO v_set_cols
      FROM jsonb_object_keys(payload) k
      WHERE k IN (SELECT column_name FROM information_schema.columns
                  WHERE table_schema='public' AND table_name='debate_results')
        AND k NOT IN ('id', 'created_at', 'run_token', 'quarantine_reason', 'data_class');

      IF v_set_cols IS NOT NULL THEN
        EXECUTE format(
          'UPDATE debate_results AS t SET %s, quarantine_reason = NULL, data_class = COALESCE(NULLIF(btrim($1->>''data_class''), ''''), ''study'') FROM (SELECT * FROM jsonb_populate_record(null::debate_results, $1)) AS src WHERE t.id = $2 AND left(COALESCE(t.quarantine_reason, ''''), 8) = ''SALVAGE:''',
          v_set_cols)
        USING payload, v_id;
      ELSE
        UPDATE debate_results
           SET quarantine_reason = NULL,
               data_class = COALESCE(NULLIF(btrim(payload->>'data_class'), ''), 'study')
         WHERE id = v_id
           AND left(COALESCE(quarantine_reason, ''), 8) = 'SALVAGE:';
      END IF;

      GET DIAGNOSTICS v_upd = ROW_COUNT;
      IF v_upd > 0 THEN
        v_salvage_replaced := true;
      ELSE
        RETURN jsonb_build_object(
          'id', v_id,
          'recorded', true,
          'existing', true,
          'queue_id', NULL,
          'queue_marked', 0
        );
      END IF;
    ELSE
      RETURN jsonb_build_object(
        'id', v_id,
        'recorded', true,
        'existing', true,
        'queue_id', NULL,
        'queue_marked', 0
      );
    END IF;
  END IF;

  -- QUEUE CLOSE-OUT (2026-07-26, ruled option 2). The debate row is the artifact;
  -- once it exists the queue row it came from is finished. queue_id rides in the payload
  -- (sent by fire_debate_workflow since 2026-07-26) and is NOT a debate_results column, so
  -- the column filter above already drops it from the INSERT. Only pending/running rows are
  -- touched, so a terminal status can never be overwritten. Bad or absent uuid = no-op.
  BEGIN
    v_qid := NULLIF(payload->>'queue_id','')::uuid;
  EXCEPTION WHEN others THEN
    v_qid := NULL;
  END;

  IF v_qid IS NOT NULL THEN
    UPDATE debate_queue
       SET status         = 'complete',
           completed_at   = now(),
           result_exec_id = COALESCE(result_exec_id, v_id::text)
     WHERE id = v_qid
       AND status IN ('pending','running');
    GET DIAGNOSTICS v_marked = ROW_COUNT;
  END IF;

  IF v_salvage_replaced THEN
    RETURN jsonb_build_object(
      'id', v_id,
      'recorded', true,
      'existing', true,
      'salvage_replaced', true,
      'queue_id', v_qid,
      'queue_marked', v_marked
    );
  END IF;

  RETURN jsonb_build_object(
    'id', v_id,
    'recorded', true,
    'queue_id', v_qid,
    'queue_marked', v_marked
  );
END;
$function$;

-- Preserve exact ASK 494 A2 privilege fence (operational_doc section 8)
REVOKE ALL ON FUNCTION public.record_debate_row(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_debate_row(jsonb) TO postgres, service_role, lab_seat;

-- Post-write verification inside the transaction
DO $$
DECLARE
  v_ok boolean;
  v_new_md5 text;
BEGIN
  SELECT md5(p.prosrc),
         (
           p.prosecdef = true
           AND has_function_privilege('service_role', p.oid, 'EXECUTE')
           AND has_function_privilege('lab_seat', p.oid, 'EXECUTE')
           AND NOT has_function_privilege('anon', p.oid, 'EXECUTE')
           AND NOT has_function_privilege('authenticated', p.oid, 'EXECUTE')
         )
    INTO v_new_md5, v_ok
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname = 'record_debate_row'
     AND pg_get_function_identity_arguments(p.oid) = 'payload jsonb';

  IF NOT COALESCE(v_ok, false) OR v_new_md5 IS NULL OR v_new_md5 = 'b6e8e6385ad467181170b187e7b2a39e' THEN
    RAISE EXCEPTION 'Wave M post-write verification failed for public.record_debate_row(jsonb) (ok=%, new_md5=%)', v_ok, COALESCE(v_new_md5, 'NULL');
  END IF;
END $$;

COMMIT;
