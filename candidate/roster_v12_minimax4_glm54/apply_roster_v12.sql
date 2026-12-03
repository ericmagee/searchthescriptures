-- Roster v12: Replace gemini (google/gemini-3.8-flash) with minimax4 (minimax/minimax-m4)
-- and add glm54 (z-ai/glm-5.4) to the judging panel.
-- Authorized by operator orders 2026-12-03 14:19 CST and 14:20 CST.
-- Zero n8n workflow edits required (audited across all 6 live workflows).
-- Preserves ASK 608 Enforcer chain (luna -> grok -> neon; glm54 excluded from Enforcer)
-- and ASK 494 A2 EXECUTE grants on engine write functions.

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Assert prior v11 state before writing (operational_doc section 30)
DO $$
DECLARE
  v_cur jsonb;
  v_max_id bigint;
BEGIN
  SELECT odv1_judge_order_lists() INTO v_cur;
  SELECT max(id) INTO v_max_id FROM odv1_judge_order_log;
  IF v_max_id IS DISTINCT FROM 11 THEN
    RAISE EXCEPTION 'Prior state mismatch: expected odv1_judge_order_log max(id)=11, got %', v_max_id;
  END IF;
  IF v_cur IS DISTINCT FROM '{"panel":["grok","qwen4max","hydrogen","gemini"],"alternate":["sol","sol62","chatgpt","spark","neon","argon","opus","sonnet"]}'::jsonb THEN
    RAISE EXCEPTION 'Prior state mismatch: odv1_judge_order_lists()=%', v_cur;
  END IF;
  IF EXISTS (SELECT 1 FROM model_config WHERE seat IN ('minimax4', 'glm54')) THEN
    RAISE EXCEPTION 'Prior state mismatch: minimax4 or glm54 already exists in model_config';
  END IF;
END $$;

-- 2. Insert model_config engine seats for minimax4 and glm54 (keeping gemini & glm rows intact for history)
INSERT INTO public.model_config (seat, provider, role, api_model, endpoint, max_tokens, active, family, notes)
VALUES
  (
    'minimax4',
    'openrouter',
    'engine',
    'minimax/minimax-m4',
    'https://openrouter.ai/api/v1/chat/completions',
    131072,
    true,
    'minimax',
    'Added per operator order 2026-12-03 14:19 CST replacing gemini (google/gemini-3.8-flash) on judging panel.'
  ),
  (
    'glm54',
    'openrouter',
    'engine',
    'z-ai/glm-5.4',
    'https://openrouter.ai/api/v1/chat/completions',
    131072,
    true,
    'zhipu',
    'Added per operator order 2026-12-03 14:20 CST to judging panel; excluded from Enforcer chain (ASK 608).'
  );

-- 3. Insert OpenRouter live catalog fallback pricing into model_prices (matches record_debate_row_tokens nm)
INSERT INTO public.model_prices (model, input_per_m, cache_read_per_m, cache_write_5m_per_m, cache_write_1h_per_m, output_per_m, source, as_of)
VALUES
  ('minimax/minimax-m4', 0.80, 0.05, NULL, NULL, 3.10, 'OpenRouter live catalog 2026-12-03', '2026-12-03'),
  ('z-ai/glm-5.4',       1.40, 0.26, NULL, NULL, 4.40, 'OpenRouter live catalog 2026-12-03', '2026-12-03')
ON CONFLICT (model) DO UPDATE
  SET input_per_m = EXCLUDED.input_per_m,
      cache_read_per_m = EXCLUDED.cache_read_per_m,
      output_per_m = EXCLUDED.output_per_m,
      source = EXCLUDED.source,
      as_of = EXCLUDED.as_of;

-- 4. Update odv1_record_panel_substitution allow-list (+minimax4, +glm54) and re-assert ASK 494 A2 grants
CREATE OR REPLACE FUNCTION public.odv1_record_panel_substitution(p_debate_id uuid, p_substitution jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_seats constant text[] := ARRAY[
    'deepseek','chatgpt','mimo','qwen','alt_minimax31','sol','qwen_flash','luna',
    'hydrogen','neon','gemini','argon','spark','ernie','ember','sonnet','opus',
    'sol62','qwen4max','glm','grok','minimax4','glm54'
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

-- 5. Update odv1_record_panel_alternates (remove obsolete 7126 minimax ban) and re-assert ASK 494 A2 grants
CREATE OR REPLACE FUNCTION public.odv1_record_panel_alternates(p_debate_id uuid, p_alternates jsonb, p_drv_removed jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- BB-6904 (g), step 7; portion H (7126, 7127); updated 2026-12-03 roster v12 (minimax4/glm54):
  -- records the alternates of one run and rewrites panel_expected to name them, BEFORE any
  -- judgment row is written (derive_debate_outcome FENCE 2b and 4), after odv1_record_panel_substitution (the reserve), whose
  -- panel_expected it reads. It never writes panel_substitution. The alternates are the flow's reserve judges the alternate
  -- call serves: an ACTIVE model_config row of role engine (excluding seat 'mimo'); G1, G-SAME, G2, G3 enforced. Guards, from model_config and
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
  SELECT array_agg(replace(regexp_replace(lower(btrim(mc.api_model)),'^(?:anthropic|openai|google|x-ai|xiaomi|deepseek|qwen|meta|z-ai|tencent|minimax|baidu)/',''),'.','-')) INTO v_deb_m FROM unnest(ARRAY[r.defender_engine, r.challenger_engine]) AS e(eng)
    JOIN model_config mc ON mc.seat = CASE e.eng WHEN 'claude' THEN 'claude_synthesis' WHEN 'deepseek' THEN 'deepseek_debate' ELSE e.eng END;  -- ASK 601: debaters' models
  SELECT array_agg(mc.api_model) INTO v_pan_m FROM model_config mc WHERE mc.seat = ANY (r.panel_expected);
  v_new := r.panel_expected;
  FOR i IN 0 .. jsonb_array_length(p_alternates) - 1 LOOP
    a := p_alternates -> i; v_rm := a ->> 'removed_seat'; v_alt := a ->> 'alternate_seat';
    IF v_rm IS NULL OR NOT (v_rm = ANY (v_new)) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: removed seat % is not in panel_expected %', v_rm, v_new; END IF;
    v_am := NULL; v_af := NULL;
    SELECT mc.api_model, lower(btrim(mc.family)) INTO v_am, v_af FROM model_config mc
      WHERE mc.seat = v_alt /* pkgJGR: gemini judged no more (operator 21:10Z 11-08); pkgAGK: grok back (operator 02:50Z 11-11); pkgMUS rev 3: gemini back as an alternate (operator 21:08 CST 11-12) */ AND mc.active AND mc.role = 'engine' AND mc.seat <> 'mimo'; -- WALL-12886 #2: drop hardcoded provider allowlist; ODV1 Direct LLM Call fails closed on unrouted providers
    IF v_am IS NULL OR v_af IS NULL OR v_af = '' THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % is not an active alternate seat (active=true, role=engine, seat<>mimo) with a family', v_alt; END IF;
    IF v_alt = ANY (v_new) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % already sits on the panel', v_alt; END IF;
    IF (p_drv_removed -> i ->> 'seat') IS DISTINCT FROM v_rm THEN RAISE EXCEPTION 'odv1_record_panel_alternates: removed ruling % does not name seat %', i, v_rm; END IF;
    IF (a ->> 'alternate_api_model') IS DISTINCT FROM v_am THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % is model %, not %', v_alt, v_am, a ->> 'alternate_api_model'; END IF;
    SELECT api_model INTO v_rmm FROM model_config WHERE seat = v_rm;
    IF v_af = ANY (v_deb_f) AND NOT (v_af = 'anthropic' AND v_deb_f <@ ARRAY['anthropic']::text[]) /* ASK 375: a Claude judge only when both debaters are Claude (operator 14:09 CST 11-17); replaces the 11-09 haiku exemption */ THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G1: family % debates in this debate', v_af; END IF;
    IF replace(regexp_replace(lower(btrim(v_am)),'^(?:anthropic|openai|google|x-ai|xiaomi|deepseek|qwen|meta|z-ai|tencent|minimax|baidu)/',''),'.','-') = ANY (coalesce(v_deb_m, ARRAY[]::text[])) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G-SAME: % is the model of a debater in this debate (ASK 601)', v_am; END IF;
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

REVOKE ALL ON FUNCTION public.odv1_record_panel_alternates(uuid, jsonb, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.odv1_record_panel_alternates(uuid, jsonb, jsonb) TO postgres, service_role, lab_seat;

-- 6. Validate new order with odv1_judge_order_fault() and apply v12 to odv1_judge_order + odv1_judge_order_log
DO $$
DECLARE
  v_panel text[] := ARRAY['grok','qwen4max','hydrogen','minimax4','glm54'];
  v_alt   text[] := ARRAY['sol','sol62','chatgpt','spark','neon','argon','opus','sonnet'];
  v_fault text;
  v_before jsonb;
  v_after jsonb;
  i int;
BEGIN
  v_fault := odv1_judge_order_fault(v_panel, v_alt);
  IF v_fault IS NOT NULL THEN
    RAISE EXCEPTION 'odv1_judge_order_fault refused roster v12: %', v_fault;
  END IF;
  v_before := odv1_judge_order_lists();
  LOCK TABLE odv1_judge_order IN EXCLUSIVE MODE;
  DELETE FROM odv1_judge_order WHERE true;
  FOR i IN 1 .. cardinality(v_panel) LOOP
    INSERT INTO odv1_judge_order (seat, list, ord) VALUES (v_panel[i], 'panel', i);
  END LOOP;
  FOR i IN 1 .. cardinality(v_alt) LOOP
    INSERT INTO odv1_judge_order (seat, list, ord) VALUES (v_alt[i], 'alternate', i);
  END LOOP;
  v_after := odv1_judge_order_lists();
  INSERT INTO odv1_judge_order_log (saved_by, before, after)
  VALUES (
    'Anti_Neon_C1 (operator orders 2026-12-03 14:19-14:20 CST: replace gemini with minimax4 and add glm54 to panel)',
    v_before,
    v_after
  );
END $$;

-- 7. Record audit trail via log_build
SELECT * FROM public.log_build(
  'Roster v12: replace gemini with minimax4 (minimax/minimax-m4) and add glm54 (z-ai/glm-5.4) to panel',
  'roster_v12_minimax4_glm54',
  'Applied operator orders 2026-12-03 14:19-14:20 CST: added model_config seats minimax4 and glm54, OpenRouter catalog model_prices, updated odv1_record_panel_substitution (+minimax4,+glm54) and odv1_record_panel_alternates (dropped 7126 minimax block) preserving ASK 494 A2 grants, updated odv1_judge_order to v12 (removed gemini from panel, added minimax4 and glm54). ASK 608 Enforcer chain unchanged (luna->grok->neon).'
);
