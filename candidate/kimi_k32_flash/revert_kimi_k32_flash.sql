-- Standalone FK-safe revert for candidate/kimi_k32_flash/add_kimi_k32_flash.sql (WALL-19944 #2).
-- Exact order: (1) odv1_judge_order row, (2) model_config row, (3) restore all three functions
-- to their exact pre-Kimi live text (preserving ASK 494 A2 grants), (4) delete the two model_prices rows.
-- Leaves existing `kimi` / `kimi-k3` row 100% untouched.

BEGIN;

SET LOCAL truth.session_id = 'session_01H1X3ANxr57MZvsu7fHB9kh';

-- 0. Pre-flight CRLF-safe MD5 guards (operational_doc s30, Entry 36)
DO $$
DECLARE
  v_deb_md5 text;
  v_sub_md5 text;
  v_alt_md5 text;
BEGIN
  SELECT md5(replace(p.prosrc, chr(13)||chr(10), chr(10))) INTO v_deb_md5
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'dash_debaters'
    AND pg_get_function_identity_arguments(p.oid) = '';
  IF v_deb_md5 IS DISTINCT FROM '2155995c714ab61be87fcb9e586fed0e' THEN
    RAISE EXCEPTION 'revert_kimi_k32_flash aborted: dash_debaters prosrc_md5 expected 2155995c714ab61be87fcb9e586fed0e, got %', coalesce(v_deb_md5, '<missing>');
  END IF;

  SELECT md5(replace(p.prosrc, chr(13)||chr(10), chr(10))) INTO v_sub_md5
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'odv1_record_panel_substitution'
    AND pg_get_function_identity_arguments(p.oid) = 'p_debate_id uuid, p_substitution jsonb';
  IF v_sub_md5 IS DISTINCT FROM '65c43e8a7c64c92cd09baf28f018fd37' THEN
    RAISE EXCEPTION 'revert_kimi_k32_flash aborted: odv1_record_panel_substitution prosrc_md5 expected 65c43e8a7c64c92cd09baf28f018fd37, got %', coalesce(v_sub_md5, '<missing>');
  END IF;

  SELECT md5(replace(p.prosrc, chr(13)||chr(10), chr(10))) INTO v_alt_md5
  FROM pg_proc p
  JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public'
    AND p.proname = 'odv1_record_panel_alternates'
    AND pg_get_function_identity_arguments(p.oid) = 'p_debate_id uuid, p_alternates jsonb, p_drv_removed jsonb';
  IF v_alt_md5 IS DISTINCT FROM '3c41322661403c4a71bef8dc61c7f3cf' THEN
    RAISE EXCEPTION 'revert_kimi_k32_flash aborted: odv1_record_panel_alternates prosrc_md5 expected 3c41322661403c4a71bef8dc61c7f3cf, got %', coalesce(v_alt_md5, '<missing>');
  END IF;
END
$$;

-- 1. Remove kimi32flash from odv1_judge_order FIRST (before model_config FK delete), validate, and log
DO $$
DECLARE
  v_before jsonb;
  v_after jsonb;
  v_panel text[];
  v_alt text[];
  v_fault text;
BEGIN
  LOCK TABLE public.odv1_judge_order IN EXCLUSIVE MODE;
  v_before := public.odv1_judge_order_lists();

  DELETE FROM public.odv1_judge_order WHERE seat = 'kimi32flash';

  v_after := public.odv1_judge_order_lists();
  v_panel := ARRAY(SELECT jsonb_array_elements_text(v_after->'panel'));
  v_alt := ARRAY(SELECT jsonb_array_elements_text(v_after->'alternate'));
  v_fault := public.odv1_judge_order_fault(v_panel, v_alt);
  IF v_fault IS NOT NULL THEN
    RAISE EXCEPTION 'revert_kimi_k32_flash aborted: odv1_judge_order_fault refused restored order: %', v_fault;
  END IF;

  INSERT INTO public.odv1_judge_order_log (saved_by, before, after)
  VALUES ('session_01H1X3ANxr57MZvsu7fHB9kh', v_before, v_after);
END
$$;

-- 2. Delete kimi32flash row from model_config (existing kimi / kimi-k3 row stays untouched)
DELETE FROM public.model_config WHERE seat = 'kimi32flash';

-- 3. Restore all three functions to their exact pre-Kimi live text and preserve ASK 494 A2 grants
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
    (3,  'opus',     'Opus 5.6',            'opus'),
    (4,  'claude',   'Sonnet 5.6',          'claude_synthesis'),
    (5,  'sol',      'GPT-6.1 Sol',         'sol'),
    (6,  'chatgpt',  'GPT-6.1 Terra',       'chatgpt'),
    (7,  'sol62',    'GPT-6.2 Sol',         'sol62'),
    (8,  'qwen4max', 'Qwen 4 Max',          'qwen4max'),
    (9,  'grok',     'Grok 4.7',            'grok'),
    (10, 'neon',     'Google 4 Neon',       'neon'),
    (11, 'ergo',     'Amazon Ergo 1.0',     'ergo'),
    (12, 'astra63',  'GPT-6.3 Astra',       'astra63'),
    (13, 'ember11',  'Meta Muse Ember 1.1', 'ember11'),
    (14, 'helium',   'Google Gemini Helium','helium')
  ) as l(ord, key, name, mc_seat)
  left join model_config m on m.seat = l.mc_seat
  order by l.ord;
$function$;

REVOKE ALL ON FUNCTION public.dash_debaters() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_debaters() TO postgres, service_role, lab_seat;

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
    'sol62','qwen4max','glm','grok','minimax4','glm54','ergo','astra63','ember11','helium'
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

CREATE OR REPLACE FUNCTION public.odv1_record_panel_alternates(p_debate_id uuid, p_alternates jsonb, p_drv_removed jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- BB-6904 (g), step 7; portion H (7126, 7127); updated 2026-12-03 roster v12 (minimax4/glm54) and 2026-12-04 roster v16 (amazon/ergo):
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
  SELECT array_agg(replace(regexp_replace(lower(btrim(mc.api_model)),'^(?:anthropic|openai|google|x-ai|xiaomi|deepseek|qwen|meta|z-ai|tencent|minimax|baidu|amazon)/',''),'.','-')) INTO v_deb_m FROM unnest(ARRAY[r.defender_engine, r.challenger_engine]) AS e(eng)
    JOIN model_config mc ON mc.seat = CASE e.eng WHEN 'claude' THEN 'claude_synthesis' WHEN 'deepseek' THEN 'deepseek_debate' ELSE e.eng END;  -- ASK 601: debaters' models
  SELECT array_agg(mc.api_model) INTO v_pan_m FROM model_config mc WHERE mc.seat = ANY (r.panel_expected);
  v_new := r.panel_expected;
  FOR i IN 0 .. jsonb_array_length(p_alternates) - 1 LOOP
    a := p_alternates -> i; v_rm := a ->> 'removed_seat'; v_alt := a ->> 'alternate_seat';
    IF v_rm IS NULL OR NOT (v_rm = ANY (v_new)) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: removed seat % is not in panel_expected %', v_rm, v_new; END IF;
    v_am := NULL; v_af := NULL;
    SELECT mc.api_model, lower(btrim(mc.family)) INTO v_am, v_af FROM model_config mc
      WHERE mc.seat = v_alt AND mc.active AND mc.role = 'engine' AND mc.seat <> 'mimo';
    IF v_am IS NULL OR v_af IS NULL OR v_af = '' THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % is not an active alternate seat (active=true, role=engine, seat<>mimo) with a family', v_alt; END IF;
    IF v_alt = ANY (v_new) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % already sits on the panel', v_alt; END IF;
    IF (p_drv_removed -> i ->> 'seat') IS DISTINCT FROM v_rm THEN RAISE EXCEPTION 'odv1_record_panel_alternates: removed ruling % does not name seat %', i, v_rm; END IF;
    IF (a ->> 'alternate_api_model') IS DISTINCT FROM v_am THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % is model %, not %', v_alt, v_am, a ->> 'alternate_api_model'; END IF;
    SELECT api_model INTO v_rmm FROM model_config WHERE seat = v_rm;
    IF v_af = ANY (v_deb_f) AND NOT (v_af = 'anthropic' AND v_deb_f <@ ARRAY['anthropic']::text[]) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G1: family % debates in this debate', v_af; END IF;
    IF replace(regexp_replace(lower(btrim(v_am)),'^(?:anthropic|openai|google|x-ai|xiaomi|deepseek|qwen|meta|z-ai|tencent|minimax|baidu|amazon)/',''),'.','-') = ANY (coalesce(v_deb_m, ARRAY[]::text[])) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G-SAME: % is the model of a debater in this debate (ASK 601)', v_am; END IF;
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

-- Post-restore MD5 check confirming exact byte-for-byte live restoration
DO $$
DECLARE
  v_deb_md5 text;
  v_sub_md5 text;
  v_alt_md5 text;
BEGIN
  SELECT md5(replace(p.prosrc, chr(13)||chr(10), chr(10))) INTO v_deb_md5
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'dash_debaters' AND pg_get_function_identity_arguments(p.oid) = '';
  IF v_deb_md5 IS DISTINCT FROM 'd5763951b8c4924a4b5005a58713d7d8' THEN
    RAISE EXCEPTION 'revert_kimi_k32_flash post-check failed: dash_debaters got %', coalesce(v_deb_md5, '<missing>');
  END IF;

  SELECT md5(replace(p.prosrc, chr(13)||chr(10), chr(10))) INTO v_sub_md5
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'odv1_record_panel_substitution' AND pg_get_function_identity_arguments(p.oid) = 'p_debate_id uuid, p_substitution jsonb';
  IF v_sub_md5 IS DISTINCT FROM 'fbc8257961a3063db883ad3f7632b883' THEN
    RAISE EXCEPTION 'revert_kimi_k32_flash post-check failed: odv1_record_panel_substitution got %', coalesce(v_sub_md5, '<missing>');
  END IF;

  SELECT md5(replace(p.prosrc, chr(13)||chr(10), chr(10))) INTO v_alt_md5
  FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
  WHERE n.nspname = 'public' AND p.proname = 'odv1_record_panel_alternates' AND pg_get_function_identity_arguments(p.oid) = 'p_debate_id uuid, p_alternates jsonb, p_drv_removed jsonb';
  IF v_alt_md5 IS DISTINCT FROM '94c3eba97a7a8ed6f1a2c56939df8b4d' THEN
    RAISE EXCEPTION 'revert_kimi_k32_flash post-check failed: odv1_record_panel_alternates got %', coalesce(v_alt_md5, '<missing>');
  END IF;
END
$$;

-- 4. Delete the two model_prices rows last
DELETE FROM public.model_prices WHERE model IN ('kimi-k3.2-flash', 'moonshotai/kimi-k3.2-flash');

COMMIT;
