-- 1-Step Rollback for public.dash_debaters(), public.dash_judge_lineup(...), and public.dash_queue()
-- Restores verbatim pre-upgrade live definitions and exact EXECUTE grants from inputs/dashboard_rpcs_live.json.
-- OFFLINE REVERT SCRIPT: execute only if rolling back dashboard RPC upgrades.

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

CREATE OR REPLACE FUNCTION public.dash_debaters()
 RETURNS TABLE(ord integer, key text, name text, mc_seat text, api_model text, active boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select l.ord, l.key, l.name, l.mc_seat, m.api_model, coalesce(m.active, false)
  from (values
    (1,'claude','Claude','claude_synthesis'),
    (2,'chatgpt','OpenAI','chatgpt'),
    (3,'gemini','Gemini','gemini'),
    (4,'grok','Grok','grok'),
    (5,'mimo','MiMo','mimo'),
    (7,'opus','Opus','opus'),
    (8,'glm','GLM','glm'),
    (9,'qwen4max','Qwen 4 Max','qwen4max'),
    (10,'spark','Spark','spark'),
    (11,'sol62','Sol 6.2','sol62'),
    (12,'hydrogen','Gemini 4 Hydrogen','hydrogen'),  -- ASK 623
    (13,'neon','Gemini 4 Neon','neon')  -- ASK 623
  ) as l(ord, key, name, mc_seat)
  left join model_config m on m.seat = l.mc_seat
  order by l.ord;
$function$;

REVOKE ALL ON FUNCTION public.dash_debaters() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_debaters() TO postgres, service_role, lab_seat;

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
  reserve text; alts text[] := '{}'; seen_fam text[] := '{}'; pan_fam text[] := '{}'; enf_seat text;
  dropped jsonb := '{}'::jsonb; s text; f text; dmc text[]; mfam text[]; dm text[];
BEGIN
  pan := ARRAY(SELECT jsonb_array_elements_text(l->'panel')); alt := ARRAY(SELECT jsonb_array_elements_text(l->'alternate'));
  ord0 := pan || alt;
  moved := coalesce(p_moved, ARRAY(SELECT seat FROM model_config_jfl WHERE active AND jfl_move));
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
  SELECT m.seat INTO enf_seat
    FROM unnest(ARRAY['sol62','grok','neon']) WITH ORDINALITY u(k, ord)
    JOIN model_config_jfl m ON m.active AND m.seat = u.k
   WHERE m.api_model IS NOT NULL
     AND coalesce(m.max_tokens, 0) > 0
     AND m.family IS NOT NULL AND btrim(m.family) <> ''
     AND NOT (lower(btrim(m.family)) = ANY (dfam))
     AND NOT (replace(regexp_replace(lower(btrim(m.api_model)),'^anthropic/',''),'.','-') = ANY (dm))
   ORDER BY u.ord
   LIMIT 1;
  FOREACH s IN ARRAY ord0 LOOP
    IF s = ANY (deb) THEN dropped := dropped || jsonb_build_object(s, 'is a debater'); ELSE free := free || s; END IF;
  END LOOP;
  FOREACH s IN ARRAY free LOOP
    SELECT lower(btrim(m.family)) INTO f FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1;
    IF s = ANY (NOT_PANEL) THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'not a panel seat'); END IF;
    ELSIF enf_seat IS NOT NULL AND s = enf_seat THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'is the enforcer seat'); END IF;
    ELSIF f IS NOT NULL AND f <> '' AND f = ANY (dfam) AND NOT (f = 'anthropic' AND bothc) THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'family '||f||' debates in this debate'); END IF;
    ELSIF EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.active AND m.seat = s AND m.api_model IS NOT NULL AND replace(regexp_replace(lower(btrim(m.api_model)),'^anthropic/',''),'.','-') = ANY (dm)) THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'runs the same model as a debater ('||(SELECT m.api_model FROM model_config_jfl m WHERE m.seat = s LIMIT 1)||')'); END IF;
    ELSE pfree0 := pfree0 || s; END IF;
  END LOOP;
  pfree := ARRAY(SELECT x FROM unnest(pfree0) WITH ORDINALITY u(x,n) WHERE NOT (x = ANY (moved)) AND NOT (x = ANY (alt)) ORDER BY n)
        || ARRAY(SELECT x FROM unnest(pfree0) WITH ORDINALITY u(x,n) WHERE (x = ANY (moved)) AND NOT (x = ANY (alt)) ORDER BY n)
        || ARRAY(SELECT x FROM unnest(pfree0) WITH ORDINALITY u(x,n) WHERE x = ANY (alt) ORDER BY n);
  FOREACH s IN ARRAY pfree LOOP
    EXIT WHEN cardinality(panel) >= 3;
    SELECT lower(btrim(m.family)) INTO f FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1;
    IF coalesce(f, '') <> 'anthropic' AND (f IS NULL OR f = '' OR NOT (f = ANY (seen_fam))) THEN
      panel := panel || s;
      IF f IS NOT NULL AND f <> '' THEN seen_fam := seen_fam || f; END IF;
    END IF;
  END LOOP;
  IF cardinality(panel) < 3 THEN
    FOREACH s IN ARRAY pfree LOOP
      EXIT WHEN cardinality(panel) >= 3;
      SELECT lower(btrim(m.family)) INTO f FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1;
      IF coalesce(f, '') <> 'anthropic' AND NOT (s = ANY (panel)) THEN
        panel := panel || s;
      END IF;
    END LOOP;
  END IF;
  IF cardinality(panel) < 3 THEN
    FOREACH s IN ARRAY pfree LOOP
      EXIT WHEN cardinality(panel) >= 3;
      IF NOT (s = ANY (panel)) THEN panel := panel || s; END IF;
    END LOOP;
  END IF;
  IF coalesce(cardinality(panel),0) <> 3 THEN
    RETURN jsonb_build_object('error','NOT GRADED: the derived panel is '||coalesce(cardinality(panel),0)||' seat(s); the roster is exactly three', 'dropped', dropped);
  END IF;
  FOREACH s IN ARRAY panel LOOP IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'sits on the panel'); END IF; END LOOP;
  pan_fam := ARRAY(SELECT DISTINCT lower(btrim(m.family)) FROM unnest(panel) x JOIN model_config_jfl m ON m.active AND m.seat = x WHERE m.family IS NOT NULL AND btrim(m.family) <> '');
  rem := ARRAY(SELECT x FROM unnest(pfree) WITH ORDINALITY u(x,n) WHERE NOT (x = ANY (panel)) ORDER BY n);
  mfam := ARRAY(SELECT coalesce(lower(btrim(m.family)),'') FROM unnest(dmc) WITH ORDINALITY u(x,n) LEFT JOIN model_config m ON m.seat = u.x ORDER BY n);
  reserve := NULL;
  FOREACH s IN ARRAY rem LOOP
    IF NOT (s = ANY (TIME_REMOVED)) AND NOT (s = ANY (moved)) THEN
      SELECT lower(btrim(m.family)) INTO f FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1;
      IF coalesce(f, '') <> 'anthropic' AND (f IS NULL OR f = '' OR NOT (f = ANY (pan_fam)))
         AND EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens,0) > 0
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
           AND EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens,0) > 0
                       AND (f IS NULL OR f = '' OR NOT (f = ANY (mfam)))) THEN
          reserve := s; EXIT;
        END IF;
      END IF;
    END LOOP;
  END IF;
  IF reserve IS NULL THEN
    FOREACH s IN ARRAY rem LOOP
      IF NOT (s = ANY (TIME_REMOVED)) AND NOT (s = ANY (moved)) THEN
        IF EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens,0) > 0
                   AND ((coalesce(lower(btrim(m.family)),'') = 'anthropic' AND mfam <@ ARRAY['anthropic']) OR NOT (coalesce(lower(btrim(m.family)),'') = ANY (mfam)))) THEN
          reserve := s; EXIT;
        END IF;
      END IF;
    END LOOP;
  END IF;
  FOREACH s IN ARRAY coalesce(rem, '{}') LOOP
    IF NOT EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active) THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'not a known judge seat'); END IF; CONTINUE; END IF;
    IF s = 'mimo' THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'mimo is never an alternate'); END IF; CONTINUE; END IF;
    IF s = ANY (TIME_REMOVED) THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'removed for judge time'); END IF; CONTINUE; END IF;
    IF EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.seat = s AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens,0) > 0
               AND ((coalesce(lower(btrim(m.family)),'') = 'anthropic' AND mfam <@ ARRAY['anthropic']) OR NOT (coalesce(lower(btrim(m.family)),'') = ANY (mfam)))) THEN alts := alts || s; END IF;
  END LOOP;
  RETURN jsonb_build_object('panel', to_jsonb(panel), 'reserve', reserve, 'alternates', to_jsonb(alts),
    'enforcer', enf_seat, 'moved', to_jsonb(moved), 'dropped', dropped, 'version', (SELECT max(id) FROM odv1_judge_order_log),
    'note', 'As the engine would seat it now. A seat that does not accept the posture at the run''s start is left out then; the page cannot know that before the run.');
END $function$;

REVOKE ALL ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) TO postgres, service_role, lab_seat;

CREATE OR REPLACE FUNCTION public.dash_queue()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- ASK 482 rev 5: each side is named by its model (the run's own model; a launch not yet run shows the engine's model now).
  -- Queue tab: current Any vs Any (ORACLE_DEBATE_V1) debates. The old debate_queue is obsolete (operator fix 2026-10-17).
  WITH l AS (SELECT * FROM odv1_launches ORDER BY launched_at DESC LIMIT 40),
  lm AS (
    SELECT l.*,
      (SELECT r.id FROM debate_results r WHERE r.variant='ORACLE_DEBATE_V1' AND lower(trim(r.topic))=lower(trim(l.topic))
         AND r.defender_engine=l.def_engine AND r.challenger_engine=l.ch_engine AND r.created_at>=l.launched_at
       ORDER BY r.created_at LIMIT 1) AS rid,
      (SELECT h.status_code FROM net._http_response h WHERE h.id=l.request_id) AS http,
      EXISTS (SELECT 1 FROM net._http_response h WHERE h.id=l.request_id) AS answered
    FROM l),
  rows AS (
    SELECT lm.launched_at AS sort_key, lm.topic,
      odv1_side_label(lm.def_engine, coalesce((SELECT r.defender_model FROM debate_results r WHERE r.id=lm.rid), (SELECT d.api_model FROM dash_debaters() d WHERE d.key=lm.def_engine)))||CASE WHEN lm.def_profile='oracle' THEN ' as The Oracle' ELSE '' END||' defends · '||
      odv1_side_label(lm.ch_engine, coalesce((SELECT r.challenger_model FROM debate_results r WHERE r.id=lm.rid), (SELECT d.api_model FROM dash_debaters() d WHERE d.key=lm.ch_engine)))||CASE WHEN lm.ch_profile='oracle' THEN ' as The Oracle' ELSE '' END||' challenges' AS sides,
      CASE WHEN lm.rid IS NOT NULL THEN 'complete'
           WHEN lm.answered AND (lm.http IS NULL OR lm.http NOT BETWEEN 200 AND 299) THEN 'refused'
           WHEN now()-lm.launched_at > interval '30 minutes' THEN 'failed'
           ELSE 'running' END AS status,
      lm.rid AS result_id
    FROM lm
    UNION ALL
    SELECT * FROM (
      SELECT r.created_at, r.topic,
        odv1_side_label(r.defender_engine, r.defender_model)||CASE WHEN r.defender_profile='oracle' THEN ' as The Oracle' ELSE '' END||' defends · '||
        odv1_side_label(r.challenger_engine, r.challenger_model)||CASE WHEN r.challenger_profile='oracle' THEN ' as The Oracle' ELSE '' END||' challenges',
        'complete', r.id
      FROM debate_results r
      WHERE r.variant='ORACLE_DEBATE_V1' AND r.id NOT IN (SELECT rid FROM lm WHERE rid IS NOT NULL)
      ORDER BY r.created_at DESC LIMIT 40) x
  ),
  top AS (SELECT * FROM rows ORDER BY sort_key DESC LIMIT 40)
  SELECT jsonb_build_object(
    'running', (SELECT count(*) FROM top WHERE status='running'),
    'finished_24h', (SELECT count(*) FROM debate_results WHERE variant='ORACLE_DEBATE_V1' AND created_at > now()-interval '24 hours'),
    'depth', (SELECT count(*) FROM top WHERE status='running'),
    'rows', COALESCE((SELECT jsonb_agg(jsonb_build_object(
        'topic', t.topic, 'sides', t.sides, 'engine', t.sides, 'status', t.status, 'result_id', t.result_id,
        'verdict', (SELECT r.panel_verdict FROM debate_results r WHERE r.id=t.result_id),
        'submitted_at', to_char(t.sort_key AT TIME ZONE 'America/Chicago','YYYY-MM-DD HH24:MI'), 'rounds', 3)
      ORDER BY t.sort_key DESC) FROM top t), '[]'::jsonb));
$function$;

REVOKE ALL ON FUNCTION public.dash_queue() FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_queue() TO postgres, service_role, lab_seat, anon;

DO $$
DECLARE
  v_deb text;
  v_jlu text;
  v_que text;
BEGIN
  SELECT md5(replace(p.prosrc, E'\r\n', E'\n')) INTO v_deb
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'dash_debaters' AND pg_get_function_identity_arguments(p.oid) = '';
  IF v_deb IS DISTINCT FROM 'ddc7a6b5aefad28c5ef97ca8323cb933' THEN
    RAISE EXCEPTION 'revert verification failed for dash_debaters: got %', coalesce(v_deb, '<missing>');
  END IF;

  SELECT md5(replace(p.prosrc, E'\r\n', E'\n')) INTO v_jlu
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'dash_judge_lineup' AND pg_get_function_identity_arguments(p.oid) = 'p_def text, p_ch text, p_order jsonb, p_moved text[]';
  IF v_jlu IS DISTINCT FROM '2ef7884861511109060227ea2077f8be' THEN
    RAISE EXCEPTION 'revert verification failed for dash_judge_lineup: got %', coalesce(v_jlu, '<missing>');
  END IF;

  SELECT md5(replace(p.prosrc, E'\r\n', E'\n')) INTO v_que
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'dash_queue' AND pg_get_function_identity_arguments(p.oid) = '';
  IF v_que IS DISTINCT FROM 'eb3d6380c026b66c1b6cb7971b3d5336' THEN
    RAISE EXCEPTION 'revert verification failed for dash_queue: got %', coalesce(v_que, '<missing>');
  END IF;
END
$$;

COMMIT;
