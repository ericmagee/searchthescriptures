-- Wave BB (v0.64.0) Companion Resync -- Re-run `public.derive_debate_outcome(id)` across
-- Live Debate 50 (`634cb746-15f3-49f2-86bd-adb47f4af98c`) and all post-`v_ruling110_from`
-- (`2026-12-16 12:49:30+00`) completed panel-judged rows so stored `debate_results.panel_split`
-- matches Step 2 win counts 100% (`TS50: 2-1 -> 3-0`, `TS49: 3-0 -> 2-1`, `TS48: 2-1 -> 0-1-2`,
-- `TS47: 2-1 -> 1-1-1`, `TS43: 3-0 -> 2-1`).
-- Strictly refuses if live `derive_debate_outcome(uuid)` is not at Wave BB prosrc_md5 `43c6c1041b11e3fac0f02c07ccef820c`,
-- or if any resynced row changes `outcome` or fails `panel_fingerprint_match = true`.

SET LOCAL truth.session_id = 'Anti_Neon_C1';

DO $resync$
DECLARE
  v_cur_md5 text;
  v_row     record;
  v_res     jsonb;
  v_seen    int := 0;
  v_updated int := 0;
  v_ts50_ok boolean := false;
  v_changes text := '';
BEGIN
  SELECT md5(prosrc) INTO v_cur_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'derive_debate_outcome'
     AND oid::regprocedure::text = 'derive_debate_outcome(uuid)';
  IF v_cur_md5 IS DISTINCT FROM '43c6c1041b11e3fac0f02c07ccef820c' THEN
    RAISE EXCEPTION 'BUG-R47-3 resync pre-check failed: expected Wave BB prosrc_md5 43c6c1041b11e3fac0f02c07ccef820c, got %', COALESCE(v_cur_md5, '<null>');
  END IF;

  FOR v_row IN
    SELECT r.id, r.run_token, r.created_at, r.outcome AS old_outcome, r.panel_split AS old_split
      FROM public.debate_results r
     WHERE r.created_at >= '2026-12-16 12:49:30+00'::timestamptz
       AND r.outcome IS NOT NULL
       AND r.panel_expected IS NOT NULL
       AND cardinality(r.panel_expected) > 0
       AND EXISTS (SELECT 1 FROM public.debate_judgments j WHERE j.debate_id = r.id)
     ORDER BY r.created_at ASC, r.id ASC
  LOOP
    v_seen := v_seen + 1;
    v_res := public.derive_debate_outcome(v_row.id);

    IF COALESCE((v_res->>'written')::boolean, false) IS NOT TRUE THEN
      RAISE EXCEPTION 'BUG-R47-3 resync refused on % (%): written=false reason=%', v_row.run_token, v_row.id, v_res->>'reason';
    END IF;
    IF COALESCE((v_res->>'panel_fingerprint_match')::boolean, false) IS NOT TRUE THEN
      RAISE EXCEPTION 'BUG-R47-3 resync fingerprint mismatch on % (%)', v_row.run_token, v_row.id;
    END IF;
    IF (v_res->>'outcome') IS DISTINCT FROM v_row.old_outcome THEN
      RAISE EXCEPTION 'BUG-R47-3 resync unexpected outcome drift on % (%): % -> %', v_row.run_token, v_row.id, v_row.old_outcome, v_res->>'outcome';
    END IF;

    IF v_row.id = '634cb746-15f3-49f2-86bd-adb47f4af98c'::uuid THEN
      IF (v_res->>'panel_split') IS DISTINCT FROM '3-0' THEN
        RAISE EXCEPTION 'BUG-R47-3 resync TS50 assertion failed: expected panel_split 3-0, got %', v_res->>'panel_split';
      END IF;
      v_ts50_ok := true;
    END IF;

    IF COALESCE((v_res->>'changed')::boolean, false) THEN
      v_updated := v_updated + 1;
      v_changes := v_changes || CASE WHEN v_changes = '' THEN '' ELSE '; ' END
        || COALESCE(v_row.run_token, v_row.id::text) || ': '
        || COALESCE(v_row.old_split, '<null>') || ' -> ' || COALESCE(v_res->>'panel_split', '<null>');
    END IF;
  END LOOP;

  IF NOT v_ts50_ok THEN
    RAISE EXCEPTION 'BUG-R47-3 resync failed: Live Debate 50 (634cb746-15f3-49f2-86bd-adb47f4af98c) not reached';
  END IF;

  PERFORM log_audit_event(
    'WAVE BB SQL RESYNC -- BUG-R47-3 post-Ruling-110 panel_split',
    format('Resynced %s completed post-Ruling-110 debates (%s updated, 0 outcome drift, 100%% fingerprint match): %s',
           v_seen, v_updated, COALESCE(NULLIF(v_changes, ''), 'none')),
    'Anti_Neon_C1',
    truth_today()
  );
END;
$resync$;
