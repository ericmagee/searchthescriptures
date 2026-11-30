-- REV13-COST-DIRECT Database Updates (STAGED LOCAL SQL - ZERO LIVE EXECUTION UNTIL APPROVED)
-- Covers:
--   1. model_prices: seed verified Rev 13 per-1M rates (preserving existing claude-opus-5-5, claude-sonnet-5-5, deepseek-flash)
--   2. record_debate_row_tokens: model-name normalization + longest-prefix dated snapshot match + $0 OpenRouter bug guard + ASK 494 A2 grants
--   3. model_config: switch direct seats to native provider + endpoint; activate deepseek_debate ('deepseek-flash'); keep judge 'deepseek' active=false
--   4. odv1_record_panel_substitution & dash_judge_lineup: admit 'opus' cleanly so odv1_judge_order_fault() passes
--   5. odv1_judge_order v10: remove 'sonnet' from alternates (panel=[gemini,qwen4max,hydrogen], alternate=[sol,sol62,spark,chatgpt,argon,neon,opus,luna])

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- ---------------------------------------------------------------------------
-- 0. Prior-state assertions (sec. 30 fail-closed)
-- ---------------------------------------------------------------------------
DO $$
DECLARE v_cnt int; v_ord jsonb;
BEGIN
  SELECT count(*) INTO v_cnt FROM model_prices WHERE model IN ('claude-opus-5-5','claude-sonnet-5-5','deepseek-flash');
  IF v_cnt < 3 THEN
    RAISE EXCEPTION 'REV13 SQL abort: expected 3 base model_prices rows, found %', v_cnt;
  END IF;

  SELECT count(*) INTO v_cnt FROM model_config
   WHERE seat IN ('sol','sol62','chatgpt','luna','hydrogen','argon','neon','gemini','opus','sonnet','claude_synthesis','grok','mimo','deepseek','deepseek_debate');
  IF v_cnt <> 15 THEN
    RAISE EXCEPTION 'REV13 SQL abort: expected 15 target model_config seats, found %', v_cnt;
  END IF;

  v_ord := odv1_judge_order_lists();
  IF jsonb_array_length(v_ord->'panel') < 3 THEN
    RAISE EXCEPTION 'REV13 SQL abort: odv1_judge_order panel unexpectedly small: %', v_ord;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1. Seed model_prices with verified per-1M rates (REV13 #315 + #317)
--    Preserve existing claude-opus-5-5, claude-sonnet-5-5, deepseek-flash rows
-- ---------------------------------------------------------------------------
INSERT INTO public.model_prices (
  model, input_per_m, cache_read_per_m, cache_write_5m_per_m, cache_write_1h_per_m,
  output_per_m, peak_mult, peak_utc_hours, source, as_of
) VALUES
  ('gpt-6.1-sol',        2.0,    0.10,   NULL, NULL, 10.0,  NULL, NULL, 'OpenAI direct pricing verified REV13 (#315)',  '2026-11-30'),
  ('gpt-6.2-sol',        2.0,    0.10,   NULL, NULL, 10.0,  NULL, NULL, 'OpenAI direct pricing verified REV13 (#315)',  '2026-11-30'),
  ('gpt-6.1-terra',      1.0,    0.05,   NULL, NULL,  5.0,  NULL, NULL, 'OpenAI direct pricing verified REV13 (#315)',  '2026-11-30'),
  ('gpt-6-luna',         0.10,   0.005,  NULL, NULL,  0.50, NULL, NULL, 'OpenAI direct pricing verified REV13 (#315)',  '2026-11-30'),
  ('gemini-4-hydrogen',  1.50,   0.075,  NULL, NULL,  7.50, NULL, NULL, 'Google direct pricing verified REV13 (#315)',  '2026-11-30'),
  ('gemini-4-argon',     2.0,    0.10,   NULL, NULL, 10.0,  NULL, NULL, 'Google direct pricing verified REV13 (#315)',  '2026-11-30'),
  ('gemini-4-neon',      3.0,    0.15,   NULL, NULL, 15.0,  NULL, NULL, 'Google direct pricing verified REV13 (#315)',  '2026-11-30'),
  ('gemini-3.8-flash',   0.75,   0.0375, NULL, NULL,  3.75, NULL, NULL, 'Solved to 17dp from debate_results.call_costs REV13 (#317)', '2026-11-30'),
  ('grok-4.7',           2.00,   0.50,   NULL, NULL,  6.00, NULL, NULL, 'Solved exact from debate_results.call_costs REV13 (#317)',   '2026-11-30'),
  ('mimo-v2.6-pro',      0.435,  0.0036, NULL, NULL,  0.87, NULL, NULL, 'Solved exact from debate_results.call_costs REV13 (#317)',   '2026-11-30')
ON CONFLICT (model) DO UPDATE SET
  input_per_m          = EXCLUDED.input_per_m,
  cache_read_per_m     = EXCLUDED.cache_read_per_m,
  cache_write_5m_per_m = EXCLUDED.cache_write_5m_per_m,
  cache_write_1h_per_m = EXCLUDED.cache_write_1h_per_m,
  output_per_m         = EXCLUDED.output_per_m,
  peak_mult            = EXCLUDED.peak_mult,
  peak_utc_hours       = EXCLUDED.peak_utc_hours,
  source               = EXCLUDED.source,
  as_of                = EXCLUDED.as_of;

-- ---------------------------------------------------------------------------
-- 2. Update record_debate_row_tokens (model normalization + $0 OR guard + ASK 494 A2)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_debate_row_tokens(
  p_run_token text,
  p_input bigint,
  p_output bigint,
  p_cache_write bigint,
  p_cache_read bigint,
  p_calls jsonb DEFAULT NULL::jsonb
) RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
-- ORDER E (BB-6037) + REV13-COST-DIRECT:
-- Sets token totals monotonically and prices direct/OpenRouter calls via normalized model_prices lookup.
-- Guards against OpenRouter $0 billed anomalies when nonzero tokens exist.
DECLARE v_n integer; v_c jsonb;
BEGIN
  UPDATE debate_results
     SET input_tokens = p_input,
         output_tokens = p_output,
         cache_write_tokens = p_cache_write,
         cache_read_tokens = p_cache_read
   WHERE run_token = p_run_token
     AND created_at > now() - interval '6 hours'
     AND p_input >= coalesce(input_tokens, 0)
     AND p_output >= coalesce(output_tokens, 0)
     AND p_cache_write >= coalesce(cache_write_tokens, 0)
     AND p_cache_read >= coalesce(cache_read_tokens, 0);
  GET DIAGNOSTICS v_n = ROW_COUNT;

  IF p_calls IS NOT NULL AND jsonb_typeof(p_calls) = 'array' THEN
    SELECT coalesce(jsonb_agg(e.x || jsonb_build_object('usd', e.usd, 'src', e.src) ORDER BY e.ord), '[]'::jsonb)
      INTO v_c
      FROM (
        SELECT
          c.x,
          c.ord,
          CASE
            WHEN (c.x ? 'b') AND (
              coalesce((c.x->>'b')::numeric, 0) > 0
              OR (coalesce((c.x->>'i')::numeric, 0) = 0 AND coalesce((c.x->>'o')::numeric, 0) = 0)
            ) THEN (c.x->>'b')::numeric
            WHEN p.model IS NOT NULL THEN round(
              (
                coalesce((c.x->>'i')::numeric, 0) * p.input_per_m
                + coalesce((c.x->>'cr')::numeric, 0) * coalesce(p.cache_read_per_m, p.input_per_m)
                + coalesce((c.x->>'w5')::numeric, 0) * coalesce(p.cache_write_5m_per_m, p.input_per_m)
                + coalesce((c.x->>'w1')::numeric, 0) * coalesce(p.cache_write_1h_per_m, p.input_per_m)
                + coalesce((c.x->>'o')::numeric, 0) * p.output_per_m
              ) / 1000000
              * CASE
                  WHEN p.peak_mult IS NULL THEN 1
                  WHEN (c.x->>'t') IS NULL THEN p.peak_mult
                  WHEN extract(isodow FROM to_timestamp((c.x->>'t')::bigint) AT TIME ZONE 'UTC') < 6
                   AND extract(hour FROM to_timestamp((c.x->>'t')::bigint) AT TIME ZONE 'UTC')::int = ANY(p.peak_utc_hours)
                    THEN p.peak_mult
                  ELSE 1
                END,
              6
            )
            ELSE NULL
          END AS usd,
          CASE
            WHEN (c.x ? 'b') AND (
              coalesce((c.x->>'b')::numeric, 0) > 0
              OR (coalesce((c.x->>'i')::numeric, 0) = 0 AND coalesce((c.x->>'o')::numeric, 0) = 0)
            ) THEN 'billed'
            WHEN p.model IS NOT NULL THEN 'price list'
            ELSE 'no price'
          END AS src
        FROM jsonb_array_elements(p_calls) WITH ORDINALITY c(x, ord)
        CROSS JOIN LATERAL (
          SELECT regexp_replace(
                   regexp_replace(
                     regexp_replace(lower(btrim(coalesce(c.x->>'m', ''))), '^models/', ''),
                     '^(?:openai|google|anthropic|x-ai|xiaomi|deepseek)/', ''
                   ),
                   '^(claude-[a-z-]+-)(\d+)\.(\d+)', '\1\2-\3'
                 ) AS nm
        ) n
        LEFT JOIN LATERAL (
          SELECT mp.*
            FROM model_prices mp
           WHERE n.nm <> ''
             AND (mp.model = n.nm OR n.nm LIKE mp.model || '-%')
           ORDER BY length(mp.model) DESC
           LIMIT 1
        ) p ON true
      ) e;

    UPDATE debate_results
       SET call_costs = v_c,
           run_cost_usd = (SELECT sum((y->>'usd')::numeric) FROM jsonb_array_elements(v_c) y)
     WHERE run_token = p_run_token
       AND created_at > now() - interval '6 hours';
  END IF;

  RETURN v_n;
END
$function$;

-- ASK 494 A2 privilege fence
REVOKE ALL ON FUNCTION public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb) TO postgres, service_role, lab_seat;

-- ---------------------------------------------------------------------------
-- 3. Update model_config for all 6 direct providers + deepseek_debate Synthesis
--    Keep judge row seat='deepseek' active=false
-- ---------------------------------------------------------------------------
UPDATE public.model_config
   SET provider   = 'openai',
       endpoint   = 'https://api.openai.com/v1/chat/completions',
       updated_at = now()
 WHERE seat IN ('sol', 'sol62', 'chatgpt', 'luna');

UPDATE public.model_config
   SET provider   = 'google',
       endpoint   = 'https://generativelanguage.googleapis.com/v1beta',
       updated_at = now()
 WHERE seat IN ('hydrogen', 'argon', 'neon', 'gemini');

UPDATE public.model_config
   SET provider   = 'anthropic',
       endpoint   = 'https://api.anthropic.com/v1/messages',
       updated_at = now()
 WHERE seat IN ('opus', 'sonnet', 'claude_synthesis');

UPDATE public.model_config
   SET provider   = 'xai',
       endpoint   = 'https://api.x.ai/v1/chat/completions',
       updated_at = now()
 WHERE seat = 'grok';

UPDATE public.model_config
   SET provider   = 'xiaomi',
       endpoint   = 'https://api.xiaomimimo.com/v1/chat/completions',
       updated_at = now()
 WHERE seat = 'mimo';

UPDATE public.model_config
   SET active     = true,
       provider   = 'deepseek',
       api_model  = 'deepseek-flash',
       endpoint   = 'https://api.deepseek.com/v1/chat/completions',
       updated_at = now()
 WHERE seat = 'deepseek_debate';

UPDATE public.model_config
   SET active     = false,
       updated_at = now()
 WHERE seat = 'deepseek';

-- ---------------------------------------------------------------------------
-- 4. Update odv1_record_panel_substitution & dash_judge_lineup to admit 'opus'
--    (Required for odv1_judge_order_fault and panel/alternate substitution safety)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.odv1_record_panel_substitution(
  p_debate_id uuid,
  p_substitution jsonb
) RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  -- Panel-judge fallback (BB-5685, BB-5693 S3, WALL-0966): adds 'opus' in REV13.
DECLARE
  v_seats constant text[] := ARRAY[
    'deepseek','chatgpt','mimo','qwen','alt_minimax31','sol','qwen_flash','luna',
    'hydrogen','neon','gemini','argon','spark','ernie','ember','sonnet','opus',
    'sol62','qwen4max','glm'
  ];
  v_kinds constant text[] := ARRAY['error','timeout','no_usable_judgment','refused'];
  r record; v_f text; v_s text; v_k text; v_at timestamptz; v_n int; v_new text[];
BEGIN
  IF p_debate_id IS NULL THEN RAISE EXCEPTION 'odv1_record_panel_substitution: p_debate_id required'; END IF;
  IF p_substitution IS NULL OR jsonb_typeof(p_substitution) = 'null' THEN
    RETURN jsonb_build_object('ok', true, 'written', false);
  END IF;
  IF jsonb_typeof(p_substitution) <> 'object' OR NOT (p_substitution ?& ARRAY['failed_seat','substitute','failure_kind','at']) THEN
    RAISE EXCEPTION 'odv1_record_panel_substitution: substitution must be an object with failed_seat, substitute, failure_kind and at';
  END IF;
  v_f := p_substitution->>'failed_seat'; v_s := p_substitution->>'substitute'; v_k := p_substitution->>'failure_kind';
  BEGIN
    v_at := (p_substitution->>'at')::timestamptz;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'odv1_record_panel_substitution: at % does not cast to timestamptz', p_substitution->>'at';
  END;
  IF v_k IS NULL OR NOT (v_k = ANY (v_kinds)) THEN RAISE EXCEPTION 'odv1_record_panel_substitution: failure_kind % is not one of %', v_k, v_kinds; END IF;
  IF v_f IS NULL OR NOT (v_f = ANY (v_seats)) THEN RAISE EXCEPTION 'odv1_record_panel_substitution: failed_seat % is not a panel seat', v_f; END IF;
  IF v_s IS NULL OR NOT (v_s = ANY (v_seats)) THEN RAISE EXCEPTION 'odv1_record_panel_substitution: substitute % is not a panel seat', v_s; END IF;
  SELECT id, panel_expected, panel_substitution, defender_engine, challenger_engine INTO r
    FROM debate_results WHERE id = p_debate_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'odv1_record_panel_substitution: no debate_results row %', p_debate_id; END IF;
  IF r.panel_substitution IS NOT NULL THEN RAISE EXCEPTION 'odv1_record_panel_substitution: debate % already holds a substitution; one per run', p_debate_id; END IF;
  SELECT count(*) INTO v_n FROM debate_judgments WHERE debate_id = p_debate_id;
  IF v_n > 0 THEN RAISE EXCEPTION 'odv1_record_panel_substitution: debate % already holds % judgment row(s); panel_expected is rewritten only before any', p_debate_id, v_n; END IF;
  IF r.panel_expected IS NULL OR NOT (v_f = ANY (r.panel_expected)) THEN RAISE EXCEPTION 'odv1_record_panel_substitution: failed_seat % is not in panel_expected %', v_f, r.panel_expected; END IF;
  IF v_s = ANY (r.panel_expected) THEN RAISE EXCEPTION 'odv1_record_panel_substitution: substitute % is already in panel_expected %', v_s, r.panel_expected; END IF;
  IF v_s = r.defender_engine OR v_s = r.challenger_engine THEN RAISE EXCEPTION 'odv1_record_panel_substitution: substitute % is a seated debater on this debate', v_s; END IF;
  v_new := ARRAY(SELECT x FROM unnest(array_replace(r.panel_expected, v_f, v_s)) AS x ORDER BY x);
  UPDATE debate_results SET panel_expected = v_new, panel_substitution = p_substitution WHERE id = p_debate_id;
  RETURN jsonb_build_object('ok', true, 'written', true, 'panel_expected', v_new);
END;
$function$;

REVOKE ALL ON FUNCTION public.odv1_record_panel_substitution(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.odv1_record_panel_substitution(uuid, jsonb) TO postgres, service_role, lab_seat;

CREATE OR REPLACE FUNCTION public.dash_judge_lineup(
  p_def text,
  p_ch text,
  p_order jsonb DEFAULT NULL::jsonb,
  p_moved text[] DEFAULT NULL::text[]
) RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  NOT_PANEL constant text[] := ARRAY['qwen'];
  TIME_REMOVED constant text[] := ARRAY['qwen'];
  FAM constant jsonb := '{"chatgpt":"openai","sol":"openai","sol62":"openai","luna":"openai","grok":"xai","gemini":"google","hydrogen":"google","neon":"google","argon":"google","spark":"meta","ember":"meta","ernie":"baidu","sonnet":"anthropic","claude":"anthropic","opus":"anthropic","glm":"zhipu","qwen":"qwen","qwen4max":"qwen","glm_legal":"zhipu","hy4":"tencent","hy4_flash":"tencent","deepseek":"deepseek"}';
  JFAM_OR constant text[] := ARRAY['gemini','grok','chatgpt','mimo','glm','alt_minimax31','qwen','sol','sol62','luna','argon','hydrogen','neon','spark','ernie','ember','glm_legal','qwen4max','hy4','hy4_flash','sonnet','opus','deepseek'];
  l jsonb := coalesce(p_order, odv1_judge_order_lists());
  pan text[]; alt text[]; ord0 text[]; moved text[]; dfam text[]; bothc boolean; deb text[];
  free text[] := '{}'; pfree0 text[] := '{}'; pfree text[]; panel text[]; reserve text; alts text[] := '{}';
  dropped jsonb := '{}'::jsonb; s text; f text; dmc text[]; mfam text[]; dm text[];
BEGIN
  pan := ARRAY(SELECT jsonb_array_elements_text(l->'panel')); alt := ARRAY(SELECT jsonb_array_elements_text(l->'alternate'));
  ord0 := pan || alt;
  moved := coalesce(p_moved, ARRAY(SELECT seat FROM model_config_jfl WHERE active AND jfl_move));
  deb := ARRAY[lower(btrim(p_def)), lower(btrim(p_ch))];
  dfam := ARRAY(SELECT FAM->>x FROM unnest(deb) x WHERE FAM ? x);
  bothc := coalesce((FAM->>deb[1]) = 'anthropic' AND (FAM->>deb[2]) = 'anthropic', false);
  dm := ARRAY(SELECT replace(regexp_replace(lower(btrim(m.api_model)),'^anthropic/',''),'.','-') FROM unnest(deb) x JOIN model_config_jfl m ON m.active AND m.seat = CASE x WHEN 'claude' THEN 'claude_synthesis' WHEN 'deepseek' THEN 'deepseek_debate' ELSE x END);
  FOREACH s IN ARRAY ord0 LOOP
    IF s = ANY (deb) THEN dropped := dropped || jsonb_build_object(s, 'is a debater'); ELSE free := free || s; END IF;
  END LOOP;
  FOREACH s IN ARRAY free LOOP
    f := FAM->>s;
    IF s = ANY (NOT_PANEL) THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'not a panel seat'); END IF;
    ELSIF f IS NOT NULL AND f = ANY (dfam) AND NOT (f = 'anthropic' AND bothc) THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'family '||f||' debates in this debate'); END IF;
    ELSIF EXISTS (SELECT 1 FROM model_config_jfl m WHERE m.active AND m.seat = s AND m.api_model IS NOT NULL AND replace(regexp_replace(lower(btrim(m.api_model)),'^anthropic/',''),'.','-') = ANY (dm)) THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'runs the same model as a debater ('||(SELECT m.api_model FROM model_config_jfl m WHERE m.active AND m.seat = s LIMIT 1)||')'); END IF;
    ELSE pfree0 := pfree0 || s; END IF;
  END LOOP;
  pfree := ARRAY(SELECT x FROM unnest(pfree0) WITH ORDINALITY u(x,n) WHERE NOT (x = ANY (moved)) AND NOT (x = ANY (alt)) ORDER BY n)
        || ARRAY(SELECT x FROM unnest(pfree0) WITH ORDINALITY u(x,n) WHERE (x = ANY (moved)) AND NOT (x = ANY (alt)) ORDER BY n)
        || ARRAY(SELECT x FROM unnest(pfree0) WITH ORDINALITY u(x,n) WHERE x = ANY (alt) ORDER BY n);
  panel := pfree[1:3];
  IF coalesce(cardinality(panel),0) <> 3 THEN
    RETURN jsonb_build_object('error','NOT GRADED: the derived panel is '||coalesce(cardinality(panel),0)||' seat(s); the roster is exactly three', 'dropped', dropped);
  END IF;
  FOREACH s IN ARRAY panel LOOP IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'sits on the panel'); END IF; END LOOP;
  dmc := ARRAY(SELECT CASE x WHEN 'claude' THEN 'claude_synthesis' WHEN 'deepseek' THEN 'deepseek_debate' ELSE x END FROM unnest(deb) x);
  mfam := ARRAY(SELECT coalesce(lower(btrim(m.family)),'') FROM unnest(dmc) WITH ORDINALITY u(x,n) LEFT JOIN model_config m ON m.seat = u.x ORDER BY n);
  IF cardinality(pfree) > 3 AND NOT (pfree[4] = ANY (TIME_REMOVED)) AND NOT (pfree[4] = ANY (moved)) THEN
    reserve := pfree[4];
    IF NOT EXISTS (SELECT 1 FROM model_config m WHERE m.seat = reserve AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens,0) > 0
                   AND ((coalesce(lower(btrim(m.family)),'') = 'anthropic' AND mfam <@ ARRAY['anthropic']) OR NOT (coalesce(lower(btrim(m.family)),'') = ANY (mfam)))) THEN reserve := NULL; END IF;
  END IF;
  FOREACH s IN ARRAY coalesce(pfree[4:], '{}') LOOP
    IF NOT (s = ANY (JFAM_OR)) THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'not a known judge seat'); END IF; CONTINUE; END IF;
    IF s = 'mimo' THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'mimo is never an alternate'); END IF; CONTINUE; END IF;
    IF s = ANY (TIME_REMOVED) THEN IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s,'removed for judge time'); END IF; CONTINUE; END IF;
    IF EXISTS (SELECT 1 FROM model_config m WHERE m.seat = s AND m.active AND m.api_model IS NOT NULL AND coalesce(m.max_tokens,0) > 0
               AND ((coalesce(lower(btrim(m.family)),'') = 'anthropic' AND mfam <@ ARRAY['anthropic']) OR NOT (coalesce(lower(btrim(m.family)),'') = ANY (mfam)))) THEN alts := alts || s; END IF;
  END LOOP;
  RETURN jsonb_build_object('panel', to_jsonb(panel), 'reserve', reserve, 'alternates', to_jsonb(alts),
    'moved', to_jsonb(moved), 'dropped', dropped, 'version', (SELECT max(id) FROM odv1_judge_order_log),
    'note', 'As the engine would seat it now. A seat that does not accept the posture at the run''s start is left out then; the page cannot know that before the run.');
END $function$;

REVOKE ALL ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_judge_lineup(text, text, jsonb, text[]) TO postgres, service_role, lab_seat;

-- ---------------------------------------------------------------------------
-- 5. Update odv1_judge_order to v10 (removing 'sonnet' from alternates)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_panel text[] := ARRAY['gemini', 'qwen4max', 'hydrogen'];
  v_alt   text[] := ARRAY['sol', 'sol62', 'spark', 'chatgpt', 'argon', 'neon', 'opus', 'luna'];
  v_target jsonb := jsonb_build_object('panel', to_jsonb(v_panel), 'alternate', to_jsonb(v_alt));
  v_before jsonb;
  v_fault  text;
  i int;
BEGIN
  v_before := odv1_judge_order_lists();
  IF v_before IS DISTINCT FROM v_target THEN
    v_fault := odv1_judge_order_fault(v_panel, v_alt);
    IF v_fault IS NOT NULL THEN
      RAISE EXCEPTION 'REV13 odv1_judge_order v10 pre-check failed: %', v_fault;
    END IF;
    LOCK TABLE odv1_judge_order IN EXCLUSIVE MODE;
    DELETE FROM odv1_judge_order WHERE true;
    FOR i IN 1 .. cardinality(v_panel) LOOP
      INSERT INTO odv1_judge_order (seat, list, ord) VALUES (v_panel[i], 'panel', i);
    END LOOP;
    FOR i IN 1 .. cardinality(v_alt) LOOP
      INSERT INTO odv1_judge_order (seat, list, ord) VALUES (v_alt[i], 'alternate', i);
    END LOOP;
    INSERT INTO odv1_judge_order_log (saved_by, before, after)
    VALUES ('REV13-COST-DIRECT', v_before, odv1_judge_order_lists());
  END IF;

  v_fault := odv1_judge_order_fault(v_panel, v_alt);
  IF v_fault IS NOT NULL THEN
    RAISE EXCEPTION 'REV13 odv1_judge_order v10 post-check failed: %', v_fault;
  END IF;
  PERFORM odv1_judge_order_read();
  IF dash_judge_lineup('sol', 'spark') ? 'error' THEN
    RAISE EXCEPTION 'REV13 dash_judge_lineup(sol, spark) returned error: %', dash_judge_lineup('sol', 'spark');
  END IF;
END $$;

COMMIT;
