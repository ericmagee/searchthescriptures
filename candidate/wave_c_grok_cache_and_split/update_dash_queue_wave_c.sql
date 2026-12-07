BEGIN;
SET LOCAL truth.session_id = 'Anti_Neon_C1';

DO $$
DECLARE
  v_actual text;
  v_expected text := 'bdb3bcaf82cc5aaf0e14b2f5dd20087c';
BEGIN
  SELECT md5(prosrc)
    INTO v_actual
    FROM pg_proc
   WHERE proname = 'dash_queue'
     AND pronamespace = 'public'::regnamespace;
  IF v_actual IS DISTINCT FROM v_expected THEN
    RAISE EXCEPTION 'dash_queue prior-state mismatch: expected %, got %', v_expected, v_actual;
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.dash_queue()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH cp_raw AS (
    SELECT
      c.run_token,
      c.status AS cp_status,
      c.stage_cursor,
      c.debate_id,
      c.checkpoint,
      c.error AS cp_error,
      c.updated_at,
      coalesce(
        CASE WHEN (c.checkpoint->>'created_at') ~ '^\d{4}-\d{2}-\d{2}T'
             THEN (c.checkpoint->>'created_at')::timestamptz
             ELSE NULL END,
        c.updated_at
      ) AS started_at,
      coalesce(c.checkpoint->'request'->>'topic', '(untitled)') AS topic,
      lower(trim(coalesce(c.checkpoint->'seats'->'defender'->>'seat', c.checkpoint->'request'->'defender'->>'engine', ''))) AS def_eng,
      lower(trim(coalesce(c.checkpoint->'request'->'defender'->>'profile', 'plain'))) AS def_prof,
      coalesce(
        nullif(c.checkpoint->'seats'->'defender'->>'api_model', ''),
        (SELECT d.api_model FROM dash_debaters() d WHERE d.key = lower(trim(coalesce(c.checkpoint->'request'->'defender'->>'engine', ''))) LIMIT 1)
      ) AS def_mod,
      lower(trim(coalesce(c.checkpoint->'seats'->'challenger'->>'seat', c.checkpoint->'request'->'challenger'->>'engine', ''))) AS ch_eng,
      lower(trim(coalesce(c.checkpoint->'request'->'challenger'->>'profile', 'plain'))) AS ch_prof,
      coalesce(
        nullif(c.checkpoint->'seats'->'challenger'->>'api_model', ''),
        (SELECT d.api_model FROM dash_debaters() d WHERE d.key = lower(trim(coalesce(c.checkpoint->'request'->'challenger'->>'engine', ''))) LIMIT 1)
      ) AS ch_mod,
      CASE WHEN jsonb_typeof(c.checkpoint->'call_costs') = 'array'
           THEN jsonb_array_length(c.checkpoint->'call_costs')
           ELSE 0 END AS calls_done
    FROM debate_checkpoints c
    WHERE c.status = 'running'
       OR (
         c.status = 'failed'
         AND c.updated_at > now() - interval '24 hours'
         AND NOT EXISTS (
           SELECT 1 FROM debate_results r
           WHERE r.variant = 'ORACLE_DEBATE_V1' AND r.run_token = c.run_token
         )
       )
  ),
  cp_rows AS (
    SELECT
      c.started_at AS sort_key,
      c.topic,
      odv1_side_label(c.def_eng, c.def_mod) || CASE WHEN c.def_prof = 'oracle' THEN ' as The Oracle' ELSE '' END || ' defends · ' ||
      odv1_side_label(c.ch_eng, c.ch_mod) || CASE WHEN c.ch_prof = 'oracle' THEN ' as The Oracle' ELSE '' END || ' challenges' AS sides,
      c.cp_status AS status,
      NULL::uuid AS result_id,
      c.run_token,
      CASE c.stage_cursor
        WHEN 'INIT_SEATS' THEN 'Initializing'
        WHEN 'PRE_CHECKS' THEN 'Pre-Checks'
        WHEN 'ACCEPT_POSTURE' THEN 'Posture Check'
        WHEN 'RESOLVE_SEATS' THEN 'Seating Panel'
        WHEN 'GUARD_OR_REGRADE_LOAD' THEN 'Loading Arsenal'
        WHEN 'ROUNDS_D1_C4' THEN 'Debate Rounds'
        WHEN 'ROUND_D1' THEN 'Round 1 (Defender)'
        WHEN 'ROUND_D1B' THEN 'Round 1B (Defender)'
        WHEN 'ROUND_C1' THEN 'Round 1 (Challenger)'
        WHEN 'ROUND_C1B' THEN 'Round 1B (Challenger)'
        WHEN 'ROUND_D2' THEN 'Round 2 (Defender)'
        WHEN 'ROUND_D2B' THEN 'Round 2B (Defender)'
        WHEN 'ROUND_C2' THEN 'Round 2 (Challenger)'
        WHEN 'ROUND_C2B' THEN 'Round 2B (Challenger)'
        WHEN 'ROUND_D3' THEN 'Round 3 (Defender)'
        WHEN 'ROUND_D3B' THEN 'Round 3B (Defender)'
        WHEN 'ROUND_C3' THEN 'Round 3 (Challenger)'
        WHEN 'ROUND_C3B' THEN 'Round 3B (Challenger)'
        WHEN 'ROUND_D4' THEN 'Round 4 (Defender)'
        WHEN 'ROUND_D4B' THEN 'Round 4B (Defender)'
        WHEN 'ROUND_C4' THEN 'Round 4 (Challenger)'
        WHEN 'ROUND_C4B' THEN 'Round 4B (Challenger)'
        WHEN 'SYNTHESIS' THEN 'Synthesis'
        WHEN 'GROUNDING' THEN 'Grounding Audit'
        WHEN 'PRE_PANEL_ENFORCERS' THEN 'Pre-Panel Checks'
        WHEN 'PRE_PANEL_ASSUME_AND_SYN' THEN 'Pre-Panel Checks (Assume)'
        WHEN 'PRE_PANEL_CLOSE_DEF' THEN 'Pre-Panel Checks (Defender Close)'
        WHEN 'PRE_PANEL_CLOSE_CHAL' THEN 'Pre-Panel Checks (Challenger Close)'
        WHEN 'EARLY_SAVE' THEN 'Early Save'
        WHEN 'PANEL_BUILD' THEN 'Building Panel'
        WHEN 'QR_ROUND' THEN 'Question Round'
        WHEN 'EARLY_ALTERNATE' THEN 'Early Alternate'
        WHEN 'PANEL_JUDGING' THEN 'Panel Judging'
        WHEN 'PANEL_RESERVE_SUB' THEN 'Reserve Substitution'
        WHEN 'JUDGE_CONTRADICTION' THEN 'Contradiction Check'
        WHEN 'PANEL_CURING' THEN 'Panel Curing'
        WHEN 'ENFORCERS' THEN 'Enforcers'
        WHEN 'SENDBACK_REREAD_GATE' THEN 'Send-Back & Gate'
        WHEN 'SENDBACK_ONLY' THEN 'Judge Send-Back'
        WHEN 'REREAD_AND_GATE' THEN 'Reread & Gate'
        WHEN 'LATE_GATE' THEN 'Late Gate'
        WHEN 'ALTERNATE_PASS_1' THEN 'Alternate Pass 1'
        WHEN 'ALTERNATE_PASS_2' THEN 'Alternate Pass 2'
        WHEN 'ALTERNATE_PASS_3' THEN 'Alternate Pass 3'
        WHEN 'ALT_ACCEPT' THEN 'Alternate Posture Check'
        WHEN 'ALT_JUDGE' THEN 'Alternate Judging'
        WHEN 'ALT_CURE' THEN 'Alternate Curing'
        WHEN 'ALT_FUM' THEN 'Alternate Follow-Up'
        WHEN 'ALT_ENFORCE' THEN 'Alternate Enforcer'
        WHEN 'ALT_SENDBACK' THEN 'Alternate Send-Back'
        WHEN 'ALT_REREAD_GATE' THEN 'Alternate Reread & Gate'
        WHEN 'ALT_LATE_GATE' THEN 'Alternate Late Gate'
        WHEN 'ALT_FINALIZE' THEN 'Finalizing Alternates'
        WHEN 'FACTUAL_APPEAL' THEN 'Factual Appeal'
        WHEN 'SCORE_PANEL' THEN 'Scoring Panel'
        WHEN 'PERSIST_AND_DRIVE' THEN 'Saving Results'
        WHEN 'DONE' THEN 'Complete'
        WHEN 'FAILED' THEN 'Failed'
        ELSE coalesce(c.stage_cursor, 'Running')
      END AS stage,
      c.calls_done,
      greatest(0, floor(extract(epoch from (now() - c.started_at)) / 60.0)::int) AS elapsed_min,
      CASE WHEN c.cp_status = 'running'
           THEN to_char(c.updated_at AT TIME ZONE 'America/Chicago', 'HH24:MI:SS')
           ELSE NULL END AS stage_updated_at,
      CASE WHEN c.cp_status = 'running'
           THEN greatest(0, floor(extract(epoch from (now() - c.updated_at)) / 60.0)::int)
           ELSE NULL END AS stage_elapsed_min,
      CASE WHEN c.cp_status = 'failed'
           THEN left(coalesce(nullif(trim(c.cp_error), ''), nullif(trim(c.checkpoint->>'error'), ''), 'Stage failed'), 240)
           ELSE NULL END AS error
    FROM cp_raw c
  ),
  l AS (SELECT * FROM odv1_launches ORDER BY launched_at DESC LIMIT 40),
  lh AS (
    SELECT
      l.*,
      h.status_code AS http,
      (h.id IS NOT NULL) AS answered,
      CASE WHEN h.content IS NOT NULL AND left(ltrim(h.content), 1) = '{'
           THEN substring(h.content FROM '"run_token"\s*:\s*"([^"]+)"')
           ELSE NULL END AS resp_run_token
    FROM l
    LEFT JOIN net._http_response h ON h.id = l.request_id
  ),
  lm AS (
    SELECT
      lh.*,
      (lh.resp_run_token IS NOT NULL AND EXISTS (SELECT 1 FROM debate_checkpoints c WHERE c.run_token = lh.resp_run_token)) AS has_cp,
      coalesce(
        (SELECT r.id FROM debate_results r WHERE lh.resp_run_token IS NOT NULL AND r.run_token = lh.resp_run_token ORDER BY r.created_at DESC LIMIT 1),
        (SELECT r.id FROM debate_results r
          WHERE r.variant = 'ORACLE_DEBATE_V1'
            AND lower(trim(r.topic)) = lower(trim(lh.topic))
            AND r.defender_engine = lh.def_engine
            AND r.challenger_engine = lh.ch_engine
            AND r.created_at >= lh.launched_at
          ORDER BY r.created_at LIMIT 1)
      ) AS rid
    FROM lh
  ),
  launch_rows AS (
    SELECT
      lm.launched_at AS sort_key,
      lm.topic,
      odv1_side_label(lm.def_engine, coalesce((SELECT r.defender_model FROM debate_results r WHERE r.id = lm.rid), (SELECT d.api_model FROM dash_debaters() d WHERE d.key = lm.def_engine))) || CASE WHEN lm.def_profile = 'oracle' THEN ' as The Oracle' ELSE '' END || ' defends · ' ||
      odv1_side_label(lm.ch_engine, coalesce((SELECT r.challenger_model FROM debate_results r WHERE r.id = lm.rid), (SELECT d.api_model FROM dash_debaters() d WHERE d.key = lm.ch_engine))) || CASE WHEN lm.ch_profile = 'oracle' THEN ' as The Oracle' ELSE '' END || ' challenges' AS sides,
      CASE WHEN lm.rid IS NOT NULL THEN 'complete'
           WHEN lm.answered AND (lm.http IS NULL OR lm.http NOT BETWEEN 200 AND 299) THEN 'refused'
           WHEN now() - lm.launched_at > interval '120 minutes' THEN 'failed'
           ELSE 'running' END AS status,
      lm.rid AS result_id,
      lm.resp_run_token AS run_token,
      NULL::text AS stage,
      NULL::int AS calls_done,
      CASE WHEN lm.rid IS NULL AND NOT (lm.answered AND (lm.http IS NULL OR lm.http NOT BETWEEN 200 AND 299)) AND now() - lm.launched_at <= interval '120 minutes'
           THEN greatest(0, floor(extract(epoch from (now() - lm.launched_at)) / 60.0)::int)
           ELSE NULL END AS elapsed_min,
      NULL::text AS stage_updated_at,
      NULL::int AS stage_elapsed_min,
      NULL::text AS error
    FROM lm
    WHERE NOT lm.has_cp
  ),
  result_rows AS (
    SELECT
      r.created_at AS sort_key,
      r.topic,
      odv1_side_label(r.defender_engine, r.defender_model) || CASE WHEN r.defender_profile = 'oracle' THEN ' as The Oracle' ELSE '' END || ' defends · ' ||
      odv1_side_label(r.challenger_engine, r.challenger_model) || CASE WHEN r.challenger_profile = 'oracle' THEN ' as The Oracle' ELSE '' END || ' challenges' AS sides,
      'complete'::text AS status,
      r.id AS result_id,
      r.run_token,
      NULL::text AS stage,
      NULL::int AS calls_done,
      NULL::int AS elapsed_min,
      NULL::text AS stage_updated_at,
      NULL::int AS stage_elapsed_min,
      NULL::text AS error
    FROM debate_results r
    WHERE r.variant = 'ORACLE_DEBATE_V1'
      AND r.id NOT IN (SELECT rid FROM lm WHERE NOT lm.has_cp AND rid IS NOT NULL)
      AND (r.run_token IS NULL OR r.run_token NOT IN (SELECT run_token FROM cp_rows WHERE status = 'running'))
    ORDER BY r.created_at DESC
    LIMIT 40
  ),
  all_rows AS (
    SELECT * FROM cp_rows
    UNION ALL
    SELECT * FROM launch_rows
    UNION ALL
    SELECT * FROM result_rows
  ),
  top AS (
    SELECT * FROM all_rows
    ORDER BY (status = 'running') DESC, sort_key DESC
    LIMIT 40
  )
  SELECT jsonb_build_object(
    'running', (SELECT count(*) FROM top WHERE status = 'running'),
    'finished_24h', (SELECT count(*) FROM debate_results WHERE variant = 'ORACLE_DEBATE_V1' AND created_at > now() - interval '24 hours'),
    'depth', (SELECT count(*) FROM top WHERE status = 'running'),
    'rows', COALESCE((
      SELECT jsonb_agg(
        jsonb_build_object(
          'topic', t.topic,
          'sides', t.sides,
          'engine', t.sides,
          'status', t.status,
          'result_id', t.result_id,
          'verdict', (SELECT r.panel_verdict FROM debate_results r WHERE r.id = t.result_id),
          'submitted_at', to_char(t.sort_key AT TIME ZONE 'America/Chicago', 'YYYY-MM-DD HH24:MI'),
          'rounds', 4,
          'run_token', t.run_token,
          'stage', t.stage,
          'calls_done', t.calls_done,
          'elapsed_min', t.elapsed_min,
          'stage_updated_at', t.stage_updated_at,
          'stage_elapsed_min', t.stage_elapsed_min,
          'error', t.error
        )
        ORDER BY (t.status = 'running') DESC, t.sort_key DESC
      )
      FROM top t
    ), '[]'::jsonb)
  );
$function$;

DO $$
DECLARE
  v_src text;
  v_secdef boolean;
BEGIN
  SELECT prosrc, prosecdef
    INTO v_src, v_secdef
    FROM pg_proc
   WHERE proname = 'dash_queue'
     AND pronamespace = 'public'::regnamespace;
  IF NOT v_secdef THEN
    RAISE EXCEPTION 'dash_queue post-write verification failed: SECURITY DEFINER missing';
  END IF;
  IF position('PRE_PANEL_ASSUME_AND_SYN' IN v_src) = 0
     OR position('PRE_PANEL_CLOSE_DEF' IN v_src) = 0
     OR position('PRE_PANEL_CLOSE_CHAL' IN v_src) = 0 THEN
    RAISE EXCEPTION 'dash_queue post-write verification failed: missing Wave C pre-panel stage labels';
  END IF;
END
$$;

COMMIT;
