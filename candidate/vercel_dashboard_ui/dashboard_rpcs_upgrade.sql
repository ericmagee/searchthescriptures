-- Dashboard & RPC Upgrade: public.dash_debaters(), public.dash_judge_lineup(...), public.dash_queue()
-- Aligns Any vs Any, Judge Order preview, and Queue tab with live standalone TS Debate Engine (v0.9.2).
-- OFFLINE CANDIDATE SCRIPT: do NOT execute live without Section 29 PASS and operator authorization.

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

DO $$
DECLARE
  v_deb text;
  v_jlu text;
  v_que text;
BEGIN
  SELECT md5(p.prosrc) INTO v_deb
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'dash_debaters'
    AND pg_get_function_identity_arguments(p.oid) = '';
  IF v_deb IS DISTINCT FROM 'ddc7a6b5aefad28c5ef97ca8323cb933' THEN
    RAISE EXCEPTION 'dashboard_rpcs_upgrade aborted: dash_debaters prosrc_md5 expected ddc7a6b5aefad28c5ef97ca8323cb933, got %', coalesce(v_deb, '<missing>');
  END IF;

  SELECT md5(p.prosrc) INTO v_jlu
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'dash_judge_lineup'
    AND pg_get_function_identity_arguments(p.oid) = 'p_def text, p_ch text, p_order jsonb, p_moved text[]';
  IF v_jlu IS DISTINCT FROM '2ef7884861511109060227ea2077f8be' THEN
    RAISE EXCEPTION 'dashboard_rpcs_upgrade aborted: dash_judge_lineup prosrc_md5 expected 2ef7884861511109060227ea2077f8be, got %', coalesce(v_jlu, '<missing>');
  END IF;

  SELECT md5(p.prosrc) INTO v_que
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'dash_queue'
    AND pg_get_function_identity_arguments(p.oid) = '';
  IF v_que IS DISTINCT FROM 'eb3d6380c026b66c1b6cb7971b3d5336' THEN
    RAISE EXCEPTION 'dashboard_rpcs_upgrade aborted: dash_queue prosrc_md5 expected eb3d6380c026b66c1b6cb7971b3d5336, got %', coalesce(v_que, '<missing>');
  END IF;
END
$$;

-- 1. public.dash_debaters(): 11 active debaters in clean display order
CREATE OR REPLACE FUNCTION public.dash_debaters()
 RETURNS TABLE(ord integer, key text, name text, mc_seat text, api_model text, active boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select l.ord, l.key, l.name, l.mc_seat, m.api_model, coalesce(m.active, false)
  from (values
    (1,  'minimax4', 'MiniMax M4',      'minimax4'),
    (2,  'spark',    'Meta Muse Spark', 'spark'),
    (3,  'opus',     'Opus 5.5',        'opus'),
    (4,  'claude',   'Sonnet 5.5',      'claude_synthesis'),
    (5,  'sol',      'GPT-6.1 Sol',     'sol'),
    (6,  'chatgpt',  'GPT-6.1 Terra',   'chatgpt'),
    (7,  'sol62',    'GPT-6.2 Sol',     'sol62'),
    (8,  'qwen4max', 'Qwen 4 Max',      'qwen4max'),
    (9,  'grok',     'Grok 4.7',        'grok'),
    (10, 'argon',    'Google 4 Argon',  'argon'),
    (11, 'ergo',     'Amazon Ergo 1.0', 'ergo')
  ) as l(ord, key, name, mc_seat)
  left join model_config m on m.seat = l.mc_seat
  order by l.ord;
$function$;

REVOKE ALL ON FUNCTION public.dash_debaters() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_debaters() TO postgres, service_role, lab_seat;

-- 2. public.dash_judge_lineup(...): mirrors TS stageResolveSeats (explicit saved panel priority,
--    primary enforcer + backup enforcer2, zero duplicate reserve in alternates, active moved only)
CREATE OR REPLACE FUNCTION public.dash_judge_lineup(p_def text, p_ch text, p_order jsonb DEFAULT NULL::jsonb, p_moved text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  NOT_PANEL constant text[] := ARRAY['deepseek','qwen','mimo'];
  TIME_REMOVED constant text[] := ARRAY['qwen'];
  l jsonb := coalesce(p_order, odv1_judge_order_lists());
  pan text[]; alt text[]; ord0 text[]; moved text[]; dfam text[]; bothc boolean; deb text[];
  free text[] := '{}'; pfree0 text[] := '{}'; pfree text[]; panel text[] := '{}'; rem text[];
  reserve text; alts text[] := '{}'; seen_fam text[] := '{}'; pan_fam text[] := '{}';
  enf_seat text; enf_fam text; enf2_seat text;
  dropped jsonb := '{}'::jsonb; s text; f text; dmc text[]; mfam text[]; dm text[];
BEGIN
  pan := ARRAY(SELECT jsonb_array_elements_text(l->'panel'));
  alt := ARRAY(SELECT jsonb_array_elements_text(l->'alternate'));
  ord0 := pan || alt;
  moved := coalesce(
    p_moved,
    ARRAY(SELECT m.seat FROM model_config_jfl m WHERE m.active AND m.jfl_move AND m.seat = ANY (ord0))
  );
  deb := ARRAY[lower(btrim(p_def)), lower(btrim(p_ch))];
  dmc := ARRAY(SELECT CASE x WHEN 'claude' THEN 'claude_synthesis' WHEN 'deepseek' THEN 'deepseek_debate' ELSE x END FROM unnest(deb) x);
  dfam := ARRAY(
    SELECT coalesce(
      (SELECT lower(btrim(m.family)) FROM model_config_jfl m WHERE m.active AND m.seat = x LIMIT 1),
      (SELECT lower(btrim(m.family)) FROM model_config m WHERE m.seat = x LIMIT 1)
    )
    FROM unnest(dmc) x
  );
  dfam := ARRAY(SELECT x FROM unnest(dfam) x WHERE x IS NOT NULL AND x <> '');
  bothc := coalesce(cardinality(dfam) = 2 AND dfam[1] = 'anthropic' AND dfam[2] = 'anthropic', false);
  dm := ARRAY(SELECT replace(regexp_replace(lower(btrim(m.api_model)),'^anthropic/',''),'.','-') FROM unnest(dmc) x JOIN model_config_jfl m ON m.active AND m.seat = x);

  -- Primary enforcer (ASK 608: ['sol62','grok','neon'])
  SELECT m.seat, lower(btrim(m.family)) INTO enf_seat, enf_fam
    FROM unnest(ARRAY['sol62','grok','neon']) WITH ORDINALITY u(k, ord)
    JOIN model_config_jfl m ON m.active AND m.seat = u.k
   WHERE m.api_model IS NOT NULL
     AND coalesce(m.max_tokens, 0) > 0
     AND m.family IS NOT NULL AND btrim(m.family) <> ''
     AND NOT (lower(btrim(m.family)) = ANY (dfam))
     AND NOT (replace(regexp_replace(lower(btrim(m.api_model)),'^anthropic/',''),'.','-') = ANY (dm))
   ORDER BY u.ord
   LIMIT 1;

  -- Backup enforcer (REV48-NEW45733-1 Part 3 / selectBackupEnforcer: second family in ['sol62','grok','neon'])
  IF enf_seat IS NOT NULL THEN
    SELECT m.seat INTO enf2_seat
      FROM unnest(ARRAY['sol62','grok','neon']) WITH ORDINALITY u(k, ord)
      JOIN model_config_jfl m ON m.active AND m.seat = u.k
     WHERE m.seat <> enf_seat
       AND m.api_model IS NOT NULL
       AND coalesce(m.max_tokens, 0) > 0
       AND m.family IS NOT NULL AND btrim(m.family) <> ''
       AND lower(btrim(m.family)) <> coalesce(enf_fam, '')
       AND NOT (lower(btrim(m.family)) = ANY (dfam))
       AND NOT (replace(regexp_replace(lower(btrim(m.api_model)),'^anthropic/',''),'.','-') = ANY (dm))
     ORDER BY u.ord
     LIMIT 1;
  END IF;

  FOREACH s IN ARRAY ord0 LOOP
    IF s = ANY (deb) THEN
      dropped := dropped || jsonb_build_object(s, 'is a debater');
    ELSE
      free := free || s;
    END IF;
  END LOOP;

  FOREACH s IN ARRAY free LOOP
    SELECT lower(btrim(m.family)) INTO f FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1;
    IF NOT EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.active AND m.seat = s) THEN
      IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s, 'not active'); END IF;
    ELSIF s = ANY (NOT_PANEL) THEN
      IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s, 'not a panel seat'); END IF;
    ELSIF enf_seat IS NOT NULL AND s = enf_seat THEN
      IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s, 'is the enforcer seat'); END IF;
    ELSIF f IS NOT NULL AND f <> '' AND f = ANY (dfam) AND NOT (f = 'anthropic' AND bothc) THEN
      IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s, 'family ' || f || ' debates in this debate'); END IF;
    ELSIF EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.active AND m.seat = s AND m.api_model IS NOT NULL AND replace(regexp_replace(lower(btrim(m.api_model)),'^anthropic/',''),'.','-') = ANY (dm)) THEN
      IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s, 'runs the same model as a debater (' || (SELECT m.api_model FROM model_config_jfl m WHERE m.seat = s LIMIT 1) || ')'); END IF;
    ELSE
      pfree0 := pfree0 || s;
    END IF;
  END LOOP;

  -- Priority order: [non-jfl_move panel, jfl_move panel, alternates]
  pfree := ARRAY(SELECT x FROM unnest(pfree0) WITH ORDINALITY u(x,n) WHERE NOT (x = ANY (moved)) AND (x = ANY (pan)) ORDER BY n)
        || ARRAY(SELECT x FROM unnest(pfree0) WITH ORDINALITY u(x,n) WHERE (x = ANY (moved)) AND (x = ANY (pan)) ORDER BY n)
        || ARRAY(SELECT x FROM unnest(pfree0) WITH ORDINALITY u(x,n) WHERE NOT (x = ANY (pan)) ORDER BY n);

  -- Pass 0: honor explicitly saved panel seats FIRST (even when two explicit panel seats share a family, e.g. sol + chatgpt)
  FOREACH s IN ARRAY pfree LOOP
    EXIT WHEN cardinality(panel) >= 3;
    IF s = ANY (pan) THEN
      panel := panel || s;
      SELECT lower(btrim(m.family)) INTO f FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1;
      IF f IS NOT NULL AND f <> '' AND NOT (f = ANY (seen_fam)) THEN
        seen_fam := seen_fam || f;
      END IF;
    END IF;
  END LOOP;

  -- Pass 1..3: fill remaining panel slots (< 3) from alternates with family diversity & non-Anthropic preference
  IF cardinality(panel) < 3 THEN
    FOREACH s IN ARRAY pfree LOOP
      EXIT WHEN cardinality(panel) >= 3;
      IF NOT (s = ANY (panel)) THEN
        SELECT lower(btrim(m.family)) INTO f FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1;
        IF coalesce(f, '') <> 'anthropic' AND (f IS NULL OR f = '' OR NOT (f = ANY (seen_fam))) THEN
          panel := panel || s;
          IF f IS NOT NULL AND f <> '' THEN seen_fam := seen_fam || f; END IF;
        END IF;
      END IF;
    END LOOP;
  END IF;
  IF cardinality(panel) < 3 THEN
    FOREACH s IN ARRAY pfree LOOP
      EXIT WHEN cardinality(panel) >= 3;
      IF NOT (s = ANY (panel)) THEN
        SELECT lower(btrim(m.family)) INTO f FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1;
        IF coalesce(f, '') <> 'anthropic' THEN
          panel := panel || s;
        END IF;
      END IF;
    END LOOP;
  END IF;
  IF cardinality(panel) < 3 THEN
    FOREACH s IN ARRAY pfree LOOP
      EXIT WHEN cardinality(panel) >= 3;
      IF NOT (s = ANY (panel)) THEN panel := panel || s; END IF;
    END LOOP;
  END IF;

  IF coalesce(cardinality(panel), 0) <> 3 THEN
    RETURN jsonb_build_object(
      'error', 'NOT GRADED: the derived panel is ' || coalesce(cardinality(panel), 0) || ' seat(s); the roster is exactly three',
      'dropped', dropped
    );
  END IF;

  FOREACH s IN ARRAY panel LOOP
    IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s, 'sits on the panel'); END IF;
  END LOOP;

  pan_fam := ARRAY(
    SELECT DISTINCT lower(btrim(m.family))
    FROM unnest(panel) x
    JOIN model_config_jfl m ON m.active AND m.seat = x
    WHERE m.family IS NOT NULL AND btrim(m.family) <> ''
  );
  rem := ARRAY(SELECT x FROM unnest(pfree) WITH ORDINALITY u(x,n) WHERE NOT (x = ANY (panel)) ORDER BY n);
  mfam := ARRAY(SELECT coalesce(lower(btrim(m.family)), '') FROM unnest(dmc) WITH ORDINALITY u(x,n) LEFT JOIN model_config m ON m.seat = u.x ORDER BY n);

  -- Reserve: first eligible non-panel seat (distinct non-Anthropic family -> non-Anthropic -> non-moved -> fallback)
  reserve := NULL;
  FOREACH s IN ARRAY rem LOOP
    IF NOT (s = ANY (TIME_REMOVED)) AND NOT (s = ANY (moved)) THEN
      SELECT lower(btrim(m.family)) INTO f FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1;
      IF coalesce(f, '') <> 'anthropic' AND (f IS NULL OR f = '' OR NOT (f = ANY (pan_fam)))
         AND EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens, 0) > 0
                     AND (f IS NULL OR f = '' OR NOT (f = ANY (mfam)))) THEN
        reserve := s; EXIT;
      END IF;
    END IF;
  END LOOP;
  IF reserve IS NULL THEN
    FOREACH s IN ARRAY rem LOOP
      IF NOT (s = ANY (TIME_REMOVED)) AND NOT (s = ANY (moved)) THEN
        SELECT lower(btrim(m.family)) INTO f FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1;
        IF coalesce(f, '') <> 'anthropic'
           AND EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens, 0) > 0
                       AND (f IS NULL OR f = '' OR NOT (f = ANY (mfam)))) THEN
          reserve := s; EXIT;
        END IF;
      END IF;
    END LOOP;
  END IF;
  IF reserve IS NULL THEN
    FOREACH s IN ARRAY rem LOOP
      IF NOT (s = ANY (TIME_REMOVED)) AND NOT (s = ANY (moved)) THEN
        IF EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens, 0) > 0
                   AND ((coalesce(lower(btrim(m.family)), '') = 'anthropic' AND mfam <@ ARRAY['anthropic']) OR NOT (coalesce(lower(btrim(m.family)), '') = ANY (mfam)))) THEN
          reserve := s; EXIT;
        END IF;
      END IF;
    END LOOP;
  END IF;
  IF reserve IS NULL THEN
    FOREACH s IN ARRAY rem LOOP
      IF NOT (s = ANY (TIME_REMOVED)) THEN
        IF EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens, 0) > 0) THEN
          reserve := s; EXIT;
        END IF;
      END IF;
    END LOOP;
  END IF;

  -- Alternates: EXCLUDES both panel AND reserve (zero Reserve-in-Alternates duplicate)
  FOREACH s IN ARRAY coalesce(rem, '{}') LOOP
    IF reserve IS NOT NULL AND s = reserve THEN CONTINUE; END IF;
    IF NOT EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active) THEN
      IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s, 'not a known judge seat'); END IF;
      CONTINUE;
    END IF;
    IF s = 'mimo' THEN
      IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s, 'mimo is never an alternate'); END IF;
      CONTINUE;
    END IF;
    IF s = ANY (TIME_REMOVED) THEN
      IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s, 'removed for judge time'); END IF;
      CONTINUE;
    END IF;
    IF EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens, 0) > 0
               AND ((coalesce(lower(btrim(m.family)), '') = 'anthropic' AND mfam <@ ARRAY['anthropic']) OR NOT (coalesce(lower(btrim(m.family)), '') = ANY (mfam)))) THEN
      alts := alts || s;
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'panel', to_jsonb(panel),
    'reserve', reserve,
    'enforcer', enf_seat,
    'enforcer2', enf2_seat,
    'alternates', to_jsonb(alts),
    'dropped', dropped,
    'moved', to_jsonb(moved),
    'version', (SELECT max(id) FROM odv1_judge_order_log),
    'note', 'As the engine would seat it now. Lazy posture acceptance runs when each judge is called; a seat that refuses posture is substituted then.'
  );
END $function$;

REVOKE ALL ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) TO postgres, service_role, lab_seat;

-- 3. public.dash_queue(): live debate_checkpoints progress + deduplicated odv1_launches + debate_results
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
        WHEN 'ROUND_D1' THEN 'Round 1 (Defender)'
        WHEN 'ROUND_C1' THEN 'Round 1 (Challenger)'
        WHEN 'ROUND_D2' THEN 'Round 2 (Defender)'
        WHEN 'ROUND_C2' THEN 'Round 2 (Challenger)'
        WHEN 'ROUND_D3' THEN 'Round 3 (Defender)'
        WHEN 'ROUND_C3' THEN 'Round 3 (Challenger)'
        WHEN 'ROUND_D4' THEN 'Round 4 (Defender)'
        WHEN 'ROUND_C4' THEN 'Round 4 (Challenger)'
        WHEN 'SYNTHESIS' THEN 'Synthesis'
        WHEN 'GROUNDING' THEN 'Grounding Audit'
        WHEN 'PRE_PANEL_ENFORCERS' THEN 'Pre-Panel Checks'
        WHEN 'EARLY_SAVE' THEN 'Early Save'
        WHEN 'PANEL_BUILD' THEN 'Building Panel'
        WHEN 'QR_ROUND' THEN 'Question Round'
        WHEN 'PANEL_JUDGING' THEN 'Panel Judging'
        WHEN 'PANEL_CURING' THEN 'Panel Curing'
        WHEN 'ENFORCERS' THEN 'Enforcers'
        WHEN 'SENDBACK_REREAD_GATE' THEN 'Send-Back & Gate'
        WHEN 'ALTERNATE_PASS_1' THEN 'Alternate Pass 1'
        WHEN 'ALTERNATE_PASS_2' THEN 'Alternate Pass 2'
        WHEN 'JUDGE_CONTRADICTION' THEN 'Contradiction Check'
        WHEN 'FACTUAL_APPEAL' THEN 'Factual Appeal'
        WHEN 'SCORE_PANEL' THEN 'Scoring Panel'
        WHEN 'PERSIST_AND_DRIVE' THEN 'Saving Results'
        WHEN 'DONE' THEN 'Complete'
        WHEN 'FAILED' THEN 'Failed'
        ELSE coalesce(c.stage_cursor, 'Running')
      END AS stage,
      c.calls_done,
      greatest(0, floor(extract(epoch from (now() - c.started_at)) / 60.0)::int) AS elapsed_min,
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
          'error', t.error
        )
        ORDER BY (t.status = 'running') DESC, t.sort_key DESC
      )
      FROM top t
    ), '[]'::jsonb)
  );
$function$;

REVOKE ALL ON FUNCTION public.dash_queue() FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_queue() TO postgres, service_role, lab_seat, anon;

COMMIT;
