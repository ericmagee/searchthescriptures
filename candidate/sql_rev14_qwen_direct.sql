-- REV14-QWEN-DIRECT Database Updates (STAGED LOCAL SQL - ZERO LIVE EXECUTION UNTIL APPROVED)
-- Covers:
--   1. model_config: switch qwen4max to native provider 'qwen', api_model 'qwen4-max', TokenPlan Singapore endpoint
--   2. model_prices: seed verified 'qwen4-max' per-1M rates (1.50 / 0.30 / 0 / 0 / 4.50)
--   3. record_debate_row_tokens: add 'qwen/' to provider prefix-strip regex + preserve ASK 494 A2 privilege fence
--   4. odv1_record_panel_alternates: fix Rev 13 omission by admitting all 8 active providers
--      ('openrouter','openai','google','anthropic','xai','xiaomi','deepseek','qwen') while keeping
--      mc.seat <> 'mimo', v_af = 'minimax' refusal, G1/G-SAME/G2/G3, and ASK 494 A2 privilege fence

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- ---------------------------------------------------------------------------
-- 0. Prior-state assertions (sec. 30 fail-closed)
-- ---------------------------------------------------------------------------
DO $$
DECLARE v_mc record; v_qmp int;
BEGIN
  SELECT seat, active, role, family, provider, api_model, max_tokens
    INTO v_mc
    FROM public.model_config
   WHERE seat = 'qwen4max';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REV14 SQL abort: model_config row for seat qwen4max not found';
  END IF;
  IF NOT v_mc.active OR v_mc.role <> 'engine' OR lower(btrim(coalesce(v_mc.family, ''))) <> 'qwen' THEN
    RAISE EXCEPTION 'REV14 SQL abort: unexpected qwen4max state active=% role=% family=%',
      v_mc.active, v_mc.role, v_mc.family;
  END IF;
  IF v_mc.provider <> 'openrouter' OR v_mc.api_model <> 'qwen/qwen4-max' THEN
    RAISE EXCEPTION 'REV14 SQL abort: expected pre-Rev14 qwen4max provider=openrouter api_model=qwen/qwen4-max, got provider=% api_model=%',
      v_mc.provider, v_mc.api_model;
  END IF;

  SELECT count(*) INTO v_qmp FROM public.model_prices WHERE model LIKE '%qwen%';
  IF v_qmp <> 0 THEN
    RAISE EXCEPTION 'REV14 SQL abort: expected 0 pre-existing %%qwen%% rows in model_prices, found %', v_qmp;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1. Switch qwen4max to direct Alibaba Cloud Model Studio TokenPlan (Singapore)
--    Keep max_tokens=131072, active=true, family='qwen', role='engine'.
--    Leave legacy seats 'qwen' and 'qwen_flash' untouched.
-- ---------------------------------------------------------------------------
UPDATE public.model_config
   SET provider   = 'qwen',
       api_model  = 'qwen4-max',
       endpoint   = 'https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions',
       updated_at = now()
 WHERE seat = 'qwen4max'
   AND active = true
   AND role = 'engine'
   AND family = 'qwen';

-- ---------------------------------------------------------------------------
-- 2. Seed model_prices row for 'qwen4-max'
-- ---------------------------------------------------------------------------
INSERT INTO public.model_prices (
  model, input_per_m, cache_read_per_m, cache_write_5m_per_m, cache_write_1h_per_m,
  output_per_m, peak_mult, peak_utc_hours, source, as_of
) VALUES (
  'qwen4-max',
  1.50,
  0.30,
  0,
  0,
  4.50,
  NULL,
  NULL,
  'Alibaba Cloud Model Studio Singapore pay-as-you-go reference (TokenPlan active)',
  '2026-11-30'
)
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
-- 3. Update record_debate_row_tokens (add 'qwen/' prefix normalization + ASK 494 A2)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.record_debate_row_tokens(p_run_token text, p_input bigint, p_output bigint, p_cache_write bigint, p_cache_read bigint, p_calls jsonb DEFAULT NULL::jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
                     '^(?:openai|google|anthropic|x-ai|xiaomi|deepseek|qwen)/', ''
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
-- 4. Update odv1_record_panel_alternates (admit all 8 direct + openrouter providers, preserve G1/G-SAME/G2/G3/MiniMax/mimo + ASK 494 A2)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.odv1_record_panel_alternates(p_debate_id uuid, p_alternates jsonb, p_drv_removed jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- BB-6904 (g), step 7; portion H (7126, 7127): records the alternates of one run and rewrites panel_expected to name them, BEFORE any
  -- judgment row is written (derive_debate_outcome FENCE 2b and 4), after odv1_record_panel_substitution (the reserve), whose
  -- panel_expected it reads. It never writes panel_substitution. The alternates are the flow's reserve judges the alternate
  -- call serves: an ACTIVE model_config row of an admitted provider and role engine; MiniMax and mimo never. Guards, from model_config and
  -- model_config.family, not from the payload: G1 never of a family that debates in this debate (6993); G2 never the model of the seat
  -- it replaces; G3 never a model already on the panel, and the alternates distinct. At most two. Every refusal raises.
DECLARE
  r record; a jsonb; i int; v_n int; v_new text[]; v_used text[] := ARRAY[]::text[];
  v_rm text; v_alt text; v_am text; v_af text; v_rmm text; v_deb_f text[]; v_pan_m text[]; v_deb_m text[];
BEGIN
  IF p_debate_id IS NULL THEN RAISE EXCEPTION 'odv1_record_panel_alternates: p_debate_id required'; END IF;
  IF p_alternates IS NULL OR jsonb_typeof(p_alternates) = 'null' OR (jsonb_typeof(p_alternates) = 'array' AND jsonb_array_length(p_alternates) = 0) THEN
    RETURN jsonb_build_object('ok', true, 'written', false);
  END IF;
  IF jsonb_typeof(p_alternates) <> 'array' OR jsonb_array_length(p_alternates) > 2 THEN
    RAISE EXCEPTION 'odv1_record_panel_alternates: p_alternates must be an array of one or two';
  END IF;
  IF p_drv_removed IS NULL OR jsonb_typeof(p_drv_removed) <> 'array' OR jsonb_array_length(p_drv_removed) <> jsonb_array_length(p_alternates) THEN
    RAISE EXCEPTION 'odv1_record_panel_alternates: p_drv_removed must be an array with one removed ruling per alternate';
  END IF;
  SELECT id, panel_expected, defender_engine, challenger_engine, drv_removed INTO r FROM debate_results WHERE id = p_debate_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'odv1_record_panel_alternates: no debate_results row %', p_debate_id; END IF;
  IF r.drv_removed IS NOT NULL THEN RAISE EXCEPTION 'odv1_record_panel_alternates: debate % already holds alternates; one write per run', p_debate_id; END IF;
  SELECT count(*) INTO v_n FROM debate_judgments WHERE debate_id = p_debate_id;
  IF v_n > 0 THEN RAISE EXCEPTION 'odv1_record_panel_alternates: debate % already holds % judgment row(s); panel_expected is rewritten only before any', p_debate_id, v_n; END IF;
  SELECT array_agg(lower(btrim(mc.family)) ORDER BY e.ord) INTO v_deb_f
    FROM unnest(ARRAY[r.defender_engine, r.challenger_engine]) WITH ORDINALITY AS e(eng, ord)
    LEFT JOIN model_config mc ON mc.seat = CASE e.eng WHEN 'claude' THEN 'claude_synthesis' WHEN 'deepseek' THEN 'deepseek_debate' ELSE e.eng END;
  IF v_deb_f IS NULL OR cardinality(v_deb_f) < 2 OR array_position(v_deb_f, NULL) IS NOT NULL THEN RAISE EXCEPTION 'odv1_record_panel_alternates: the debaters'' families could not be read for debate %', p_debate_id; END IF;
  SELECT array_agg(replace(regexp_replace(lower(btrim(mc.api_model)),'^anthropic/',''),'.','-')) INTO v_deb_m FROM unnest(ARRAY[r.defender_engine, r.challenger_engine]) AS e(eng)
    JOIN model_config mc ON mc.seat = CASE e.eng WHEN 'claude' THEN 'claude_synthesis' WHEN 'deepseek' THEN 'deepseek_debate' ELSE e.eng END;  -- ASK 601: debaters' models
  SELECT array_agg(mc.api_model) INTO v_pan_m FROM model_config mc WHERE mc.seat = ANY (r.panel_expected);
  v_new := r.panel_expected;
  FOR i IN 0 .. jsonb_array_length(p_alternates) - 1 LOOP
    a := p_alternates -> i; v_rm := a ->> 'removed_seat'; v_alt := a ->> 'alternate_seat';
    IF v_rm IS NULL OR NOT (v_rm = ANY (v_new)) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: removed seat % is not in panel_expected %', v_rm, v_new; END IF;
    v_am := NULL; v_af := NULL;
    SELECT mc.api_model, lower(btrim(mc.family)) INTO v_am, v_af FROM model_config mc
      WHERE mc.seat = v_alt /* pkgJGR: gemini judged no more (operator 21:10Z 11-08); pkgAGK: grok back (operator 02:50Z 11-11); pkgMUS rev 3: gemini back as an alternate (operator 21:08 CST 11-12) */ AND mc.active AND mc.role = 'engine' AND mc.seat <> 'mimo' AND mc.provider IN ('openrouter','openai','google','anthropic','xai','xiaomi','deepseek','qwen');
    IF v_am IS NULL OR v_af IS NULL OR v_af = '' THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % is not an active reserve seat the alternate call serves (admitted providers: openrouter, openai, google, anthropic, xai, xiaomi, deepseek, qwen; mimo excluded), with a family', v_alt; END IF;
    IF v_af = 'minimax' THEN RAISE EXCEPTION 'odv1_record_panel_alternates: MiniMax is not an alternate in this publish (7126)'; END IF;
    IF v_alt = ANY (v_new) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % already sits on the panel', v_alt; END IF;
    IF (p_drv_removed -> i ->> 'seat') IS DISTINCT FROM v_rm THEN RAISE EXCEPTION 'odv1_record_panel_alternates: removed ruling % does not name seat %', i, v_rm; END IF;
    IF (a ->> 'alternate_api_model') IS DISTINCT FROM v_am THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % is model %, not %', v_alt, v_am, a ->> 'alternate_api_model'; END IF;
    SELECT api_model INTO v_rmm FROM model_config WHERE seat = v_rm;
    IF v_af = ANY (v_deb_f) AND NOT (v_af = 'anthropic' AND v_deb_f <@ ARRAY['anthropic']::text[]) /* ASK 375: a Claude judge only when both debaters are Claude (operator 14:09 CST 11-17); replaces the 11-09 haiku exemption */ THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G1: family % debates in this debate', v_af; END IF;
    IF replace(regexp_replace(lower(btrim(v_am)),'^anthropic/',''),'.','-') = ANY (coalesce(v_deb_m, ARRAY[]::text[])) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G-SAME: % is the model of a debater in this debate (ASK 601)', v_am; END IF;
    IF v_am IS NOT DISTINCT FROM v_rmm THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G2: % is the model of seat %', v_am, v_rm; END IF;
    IF v_am = ANY (coalesce(v_pan_m, ARRAY[]::text[])) OR v_am = ANY (v_used) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G3: % already sits on this panel', v_am; END IF;
    v_used := v_used || v_am;
    v_new := array_replace(v_new, v_rm, v_alt);
  END LOOP;
  v_new := ARRAY(SELECT x FROM unnest(v_new) AS x ORDER BY x);
  UPDATE debate_results SET panel_expected = v_new, drv_removed = p_drv_removed WHERE id = p_debate_id;
  RETURN jsonb_build_object('ok', true, 'written', true, 'panel_expected', v_new);
END;
$function$;

-- ASK 494 A2 privilege fence
REVOKE ALL ON FUNCTION public.odv1_record_panel_alternates(uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.odv1_record_panel_alternates(uuid, jsonb, jsonb) TO postgres, service_role, lab_seat;

-- ---------------------------------------------------------------------------
-- 5. Post-update assertions (fail-closed)
-- ---------------------------------------------------------------------------
DO $$
DECLARE v_mc record; v_mp record; v_lineup1 jsonb; v_lineup2 jsonb;
BEGIN
  SELECT seat, provider, api_model, endpoint, max_tokens, active, family, role
    INTO v_mc
    FROM public.model_config
   WHERE seat = 'qwen4max';

  IF v_mc.provider <> 'qwen'
     OR v_mc.api_model <> 'qwen4-max'
     OR v_mc.endpoint <> 'https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions'
     OR v_mc.max_tokens <> 131072
     OR NOT v_mc.active
     OR v_mc.family <> 'qwen'
     OR v_mc.role <> 'engine' THEN
    RAISE EXCEPTION 'REV14 SQL post-check failed for qwen4max: %', to_jsonb(v_mc);
  END IF;

  SELECT * INTO v_mp FROM public.model_prices WHERE model = 'qwen4-max';
  IF NOT FOUND OR v_mp.input_per_m <> 1.50 OR v_mp.cache_read_per_m <> 0.30 OR v_mp.output_per_m <> 4.50 THEN
    RAISE EXCEPTION 'REV14 SQL post-check failed for model_prices qwen4-max: %', to_jsonb(v_mp);
  END IF;

  v_lineup1 := public.dash_judge_lineup('sol', 'spark');
  IF v_lineup1 ? 'error' OR NOT ((v_lineup1->'panel') @> '["qwen4max"]'::jsonb) THEN
    RAISE EXCEPTION 'REV14 SQL post-check dash_judge_lineup(sol, spark) failed: %', v_lineup1;
  END IF;

  v_lineup2 := public.dash_judge_lineup('qwen4max', 'grok');
  IF v_lineup2 ? 'error' OR jsonb_array_length(v_lineup2->'panel') <> 3 THEN
    RAISE EXCEPTION 'REV14 SQL post-check dash_judge_lineup(qwen4max, grok) failed: %', v_lineup2;
  END IF;
END $$;

COMMIT;
