-- Ruling 153 (2026-12-17 23:31 CST): Add Meta Muse Ember 1.1 (`ember11`) as debater option
-- and append strictly to the END of `odv1_judge_order` alternate list (ord = 10, after `sol62`)
-- without disturbing existing panel or alternate seats (Entry 24).
-- OFFLINE CANDIDATE SCRIPT: do NOT execute live without Section 29 PASS and operator authorization.
-- Preserves ASK 494 A2 EXECUTE grants and verifies prior live state per operational_doc section 30.

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Assert exact prior live state before any write (operational_doc section 30)
DO $$
DECLARE
  v_deb_md5 text;
  v_sub_md5 text;
  v_cur jsonb;
  v_max_id bigint;
  v_expected_v44 constant jsonb := '{"panel":["sol","qwen4max","chatgpt"],"alternate":["grok","deepseek","ergo","spark","glm54","glm","minimax4","astra63","sol62"]}'::jsonb;
BEGIN
  SELECT md5(p.prosrc) INTO v_deb_md5
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'dash_debaters'
    AND pg_get_function_identity_arguments(p.oid) = '';
  IF v_deb_md5 IS DISTINCT FROM 'fae398827433f3d619d9f637215ae0be' THEN
    RAISE EXCEPTION 'apply_ruling153_ember11 aborted: dash_debaters prosrc_md5 expected fae398827433f3d619d9f637215ae0be, got %', coalesce(v_deb_md5, '<missing>');
  END IF;

  SELECT md5(p.prosrc) INTO v_sub_md5
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'odv1_record_panel_substitution'
    AND pg_get_function_identity_arguments(p.oid) = 'p_debate_id uuid, p_substitution jsonb';
  IF v_sub_md5 IS DISTINCT FROM 'cf6895f4d914f7a894b5223a776de1cb' THEN
    RAISE EXCEPTION 'apply_ruling153_ember11 aborted: odv1_record_panel_substitution prosrc_md5 expected cf6895f4d914f7a894b5223a776de1cb, got %', coalesce(v_sub_md5, '<missing>');
  END IF;

  SELECT max(id) INTO v_max_id FROM public.odv1_judge_order_log;
  IF v_max_id IS DISTINCT FROM 44 THEN
    RAISE EXCEPTION 'apply_ruling153_ember11 aborted: expected odv1_judge_order_log max(id)=44, got %', v_max_id;
  END IF;

  SELECT public.odv1_judge_order_lists() INTO v_cur;
  IF v_cur IS DISTINCT FROM v_expected_v44 THEN
    RAISE EXCEPTION 'apply_ruling153_ember11 aborted: odv1_judge_order_lists() expected v44, got %', v_cur;
  END IF;

  IF EXISTS (SELECT 1 FROM public.model_config WHERE seat = 'ember11') THEN
    RAISE EXCEPTION 'apply_ruling153_ember11 aborted: seat ember11 already exists in model_config';
  END IF;

  IF EXISTS (SELECT 1 FROM public.odv1_judge_order WHERE seat = 'ember11') THEN
    RAISE EXCEPTION 'apply_ruling153_ember11 aborted: seat ember11 already exists in odv1_judge_order';
  END IF;
END
$$;

-- 2. (a) Insert model_config row for Meta Muse Ember 1.1 (`ember11`) on direct Meta Model API
INSERT INTO public.model_config (seat, provider, role, api_model, endpoint, max_tokens, active, family, notes)
VALUES (
  'ember11',
  'meta',
  'engine',
  'meta/muse-ember-1.1',
  'https://api.meta.ai/v1/chat/completions',
  64000,
  true,
  'meta',
  'Added per Ruling 153 (2026-12-17 23:31 CST): Meta Muse Ember 1.1 on direct Meta Model API (1M context, 64k default max_tokens matching spark, 04.0 provider-default reasoning).'
)
ON CONFLICT (seat) DO NOTHING;

-- 3. (b) Upsert flat pricing in model_prices for normalized model slug `muse-ember-1.1`
INSERT INTO public.model_prices (model, input_per_m, cache_read_per_m, cache_write_5m_per_m, cache_write_1h_per_m, output_per_m, source, as_of)
VALUES (
  'muse-ember-1.1',
  0.07,
  0.002,
  NULL,
  NULL,
  0.35,
  'Official Meta Model API + OpenRouter live catalog 2026-12-17 (flat across 1M context)',
  '2026-12-17'
)
ON CONFLICT (model) DO UPDATE
  SET input_per_m = EXCLUDED.input_per_m,
      cache_read_per_m = EXCLUDED.cache_read_per_m,
      cache_write_5m_per_m = EXCLUDED.cache_write_5m_per_m,
      cache_write_1h_per_m = EXCLUDED.cache_write_1h_per_m,
      output_per_m = EXCLUDED.output_per_m,
      source = EXCLUDED.source,
      as_of = EXCLUDED.as_of;

-- 4. (c) Update public.dash_debaters() appending row 13 (`ember11`) preserving rows 1..12 verbatim
CREATE OR REPLACE FUNCTION public.dash_debaters()
 RETURNS TABLE(ord integer, key text, name text, mc_seat text, api_model text, active boolean)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  select l.ord, l.key, l.name, l.mc_seat, m.api_model, coalesce(m.active, false)
  from (values
    (1,  'minimax4', 'MiniMax M4',          'minimax4'),
    (2,  'spark',    'Meta Muse Spark',     'spark'),
    (3,  'opus',     'Opus 5.5',            'opus'),
    (4,  'claude',   'Sonnet 5.5',          'claude_synthesis'),
    (5,  'sol',      'GPT-6.1 Sol',         'sol'),
    (6,  'chatgpt',  'GPT-6.1 Terra',       'chatgpt'),
    (7,  'sol62',    'GPT-6.2 Sol',         'sol62'),
    (8,  'qwen4max', 'Qwen 4 Max',          'qwen4max'),
    (9,  'grok',     'Grok 4.7',            'grok'),
    (10, 'neon',     'Google 4 Neon',       'neon'),
    (11, 'ergo',     'Amazon Ergo 1.0',     'ergo'),
    (12, 'astra63',  'GPT-6.3 Astra',       'astra63'),
    (13, 'ember11',  'Meta Muse Ember 1.1', 'ember11')
  ) as l(ord, key, name, mc_seat)
  left join model_config m on m.seat = l.mc_seat
  order by l.ord;
$function$;

-- Re-assert strict grants (Coordinator verifies live pg_proc.proacl prior to apply)
REVOKE ALL ON FUNCTION public.dash_debaters() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_debaters() TO postgres, service_role, lab_seat;

-- 5. (d) Update public.odv1_record_panel_substitution(uuid, jsonb) adding `ember11` to v_seats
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
    'sol62','qwen4max','glm','grok','minimax4','glm54','ergo','astra63','ember11'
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

-- Re-assert ASK 494 A2 grants
REVOKE ALL ON FUNCTION public.odv1_record_panel_substitution(uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.odv1_record_panel_substitution(uuid, jsonb) TO postgres, service_role, lab_seat;

-- 6. (e) Validate via odv1_judge_order_fault() (Entry 5), append `ember11` at alternate ord=10 (Entry 24), and log v45
DO $$
DECLARE
  v_panel constant text[] := ARRAY['sol','qwen4max','chatgpt'];
  v_alt   constant text[] := ARRAY['grok','deepseek','ergo','spark','glm54','glm','minimax4','astra63','sol62','ember11'];
  v_expected_v44 constant jsonb := '{"panel":["sol","qwen4max","chatgpt"],"alternate":["grok","deepseek","ergo","spark","glm54","glm","minimax4","astra63","sol62"]}'::jsonb;
  v_expected_v45 constant jsonb := '{"panel":["sol","qwen4max","chatgpt"],"alternate":["grok","deepseek","ergo","spark","glm54","glm","minimax4","astra63","sol62","ember11"]}'::jsonb;
  v_fault text;
  v_before jsonb;
  v_after jsonb;
  v_log_after jsonb;
BEGIN
  v_fault := public.odv1_judge_order_fault(v_panel, v_alt);
  IF v_fault IS NOT NULL THEN
    RAISE EXCEPTION 'odv1_judge_order_fault refused roster v45: %', v_fault;
  END IF;

  SELECT after INTO v_log_after FROM public.odv1_judge_order_log WHERE id = 44;
  IF v_log_after IS DISTINCT FROM v_expected_v44 THEN
    RAISE EXCEPTION 'apply_ruling153_ember11 aborted: odv1_judge_order_log id=44 after mismatch: %', v_log_after;
  END IF;

  LOCK TABLE public.odv1_judge_order IN EXCLUSIVE MODE;
  v_before := public.odv1_judge_order_lists();
  IF v_before IS DISTINCT FROM v_expected_v44 THEN
    RAISE EXCEPTION 'apply_ruling153_ember11 aborted: live odv1_judge_order changed concurrently: %', v_before;
  END IF;

  INSERT INTO public.odv1_judge_order (seat, list, ord)
  VALUES ('ember11', 'alternate', 10)
  ON CONFLICT (seat) DO NOTHING;

  v_after := public.odv1_judge_order_lists();
  IF v_after IS DISTINCT FROM v_expected_v45 THEN
    RAISE EXCEPTION 'apply_ruling153_ember11 aborted: post-insert odv1_judge_order_lists() mismatch: %', v_after;
  END IF;

  INSERT INTO public.odv1_judge_order_log (saved_by, before, after)
  VALUES ('Anti_Neon_C1', v_before, v_after);
END
$$;

COMMIT;
