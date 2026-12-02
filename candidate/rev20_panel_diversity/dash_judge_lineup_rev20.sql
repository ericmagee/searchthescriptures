-- REV20-PANEL-DIVERSITY-ENFORCER Companion SQL Update (STAGED LOCAL SQL - ZERO LIVE EXECUTION UNTIL APPROVED)
-- Syncs public.dash_judge_lineup(text, text, jsonb, text[]) with Revision 20 v3 workflow logic:
--   1. Removes hard-coded seat->family jsonb and allowlist (S3 compliant; reads model_config_jfl.family dynamically).
--   2. Resolves active Enforcer chain ['luna', 'grok', 'neon'] (never glm; never debater family or ASK 601 model),
--      and excludes the chosen enforcer seat AND 'mimo' BEFORE primary panel selection ('mimo' stays a valid debater).
--   3. Selects primary panel in 3 passes: Pass 1 max 1 non-anthropic seat per family; Pass 2a remaining non-anthropic
--      capable seats; Pass 2b anthropic fallback only when < 3 cheaper capable seats qualify.
--   4. Computes rem = pfree minus panel; selects reserve preferring unseen non-anthropic family first, then any
--      cheaper non-anthropic capable seat, falling back to anthropic only when no cheaper seat remains in rem.
--   5. Preserves ASK 494 A2 privilege fence (REVOKE FROM PUBLIC/anon/authenticated; GRANT TO postgres, service_role, lab_seat).
--
-- EXECUTE NOTE (operational_doc v151 §20): Before executing via execute_sql, prefix the same SQL call with:
--   SET LOCAL truth.session_id = '<your fireable session_id>';

BEGIN;

-- ---------------------------------------------------------------------------
-- 0. Prior-state assertions (fail-closed before replacing dash_judge_lineup)
-- ---------------------------------------------------------------------------
DO $$
DECLARE v_cnt int; v_fn regprocedure;
BEGIN
  v_fn := to_regprocedure('public.dash_judge_lineup(text,text,jsonb,text[])');
  IF v_fn IS NULL THEN
    RAISE EXCEPTION 'REV20 SQL abort: public.dash_judge_lineup(text,text,jsonb,text[]) does not exist';
  END IF;

  SELECT count(*) INTO v_cnt
    FROM public.model_config_jfl
   WHERE seat IN ('luna', 'grok', 'neon')
     AND active
     AND api_model IS NOT NULL
     AND coalesce(max_tokens, 0) > 0
     AND family IS NOT NULL
     AND btrim(family) <> '';
  IF v_cnt <> 3 THEN
    RAISE EXCEPTION 'REV20 SQL abort: expected all 3 enforcer candidates (luna, grok, neon) active with family/api_model/max_tokens in model_config_jfl, found %', v_cnt;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1. Update public.dash_judge_lineup
-- ---------------------------------------------------------------------------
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
    FROM unnest(ARRAY['luna','grok','neon']) WITH ORDINALITY u(k, ord)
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

-- ---------------------------------------------------------------------------
-- 2. Post-update assertions (deterministic p_order/p_moved + state-independent live invariants)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_ord jsonb := '{"panel":["grok","qwen4max","hydrogen","gemini"],"alternate":["sol","sol62","chatgpt","spark","neon","argon","opus","sonnet"]}'::jsonb;
  v_res jsonb;
  v_live jsonb;
  v_bad_cost boolean;
  c_def text; c_ch text; c_enf text;
BEGIN
  -- A. Deterministic ordered-panel checks with explicit p_order and p_moved
  v_res := public.dash_judge_lineup('sol62', 'spark', v_ord, ARRAY['grok']);
  IF v_res ? 'error' OR (v_res->'panel') <> '["qwen4max","hydrogen","gemini"]'::jsonb
     OR v_res->>'reserve' <> 'neon' OR v_res->>'enforcer' <> 'grok' THEN
    RAISE EXCEPTION 'REV20 SQL post-check sol62 vs spark (moved=[grok]) failed: %', v_res;
  END IF;

  v_res := public.dash_judge_lineup('sol62', 'grok', v_ord, ARRAY['grok']);
  IF v_res ? 'error' OR (v_res->'panel') <> '["qwen4max","hydrogen","spark"]'::jsonb
     OR v_res->>'reserve' <> 'gemini' OR v_res->>'enforcer' <> 'neon' THEN
    RAISE EXCEPTION 'REV20 SQL post-check sol62 vs grok (moved=[grok]) failed: %', v_res;
  END IF;

  v_res := public.dash_judge_lineup('hydrogen', 'spark', v_ord, ARRAY['grok']);
  IF v_res ? 'error' OR (v_res->'panel') <> '["qwen4max","grok","sol"]'::jsonb
     OR v_res->>'reserve' <> 'sol62' OR v_res->>'enforcer' <> 'luna' THEN
    RAISE EXCEPTION 'REV20 SQL post-check hydrogen vs spark (moved=[grok]) failed: %', v_res;
  END IF;

  v_res := public.dash_judge_lineup('hydrogen', 'spark', v_ord, ARRAY[]::text[]);
  IF v_res ? 'error' OR (v_res->'panel') <> '["grok","qwen4max","sol"]'::jsonb
     OR v_res->>'reserve' <> 'sol62' OR v_res->>'enforcer' <> 'luna' THEN
    RAISE EXCEPTION 'REV20 SQL post-check hydrogen vs spark (moved=[]) failed: %', v_res;
  END IF;

  v_res := public.dash_judge_lineup('hydrogen', 'sol62', v_ord, ARRAY['grok']);
  IF v_res ? 'error' OR (v_res->'panel') <> '["qwen4max","spark","opus"]'::jsonb
     OR v_res->>'reserve' <> 'sonnet' OR v_res->>'enforcer' <> 'grok' THEN
    RAISE EXCEPTION 'REV20 SQL post-check hydrogen vs sol62 fallback failed: %', v_res;
  END IF;

  v_res := public.dash_judge_lineup('glm', 'spark', v_ord, ARRAY['grok']);
  IF v_res ? 'error' OR (v_res->'panel') <> '["qwen4max","hydrogen","grok"]'::jsonb
     OR v_res->>'reserve' <> 'sol' OR v_res->>'enforcer' <> 'luna' THEN
    RAISE EXCEPTION 'REV20 SQL post-check glm vs spark failed: %', v_res;
  END IF;

  -- B. Live-table state-independent invariant checks (safe regardless of mutable jfl_move or odv1_judge_order)
  FOR c_def, c_ch, c_enf IN
    VALUES ('sol62','spark','grok'), ('sol62','grok','neon'), ('hydrogen','spark','luna'), ('glm','spark','luna')
  LOOP
    v_live := public.dash_judge_lineup(c_def, c_ch);
    IF v_live ? 'error' OR jsonb_array_length(v_live->'panel') <> 3
       OR (v_live->>'enforcer') <> c_enf
       OR (v_live->'panel') @> jsonb_build_array(c_enf)
       OR coalesce(v_live->>'reserve', '') = c_enf
       OR coalesce(v_live->'alternates', '[]'::jsonb) @> jsonb_build_array(c_enf)
       OR (v_live->'panel') @> '["mimo"]'::jsonb
       OR coalesce(v_live->>'reserve', '') = 'mimo'
       OR coalesce(v_live->'alternates', '[]'::jsonb) @> '["mimo"]'::jsonb THEN
      RAISE EXCEPTION 'REV20 SQL live invariant failed for % vs %: %', c_def, c_ch, v_live;
    END IF;
    -- Ensure no expensive anthropic seat was placed on panel while a cheaper non-anthropic capable seat stayed in alternates
    SELECT (
      EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(v_live->'panel') p(seat)
        JOIN public.model_config_jfl m ON m.active AND m.seat = p.seat
        WHERE lower(btrim(m.family)) = 'anthropic'
      )
      AND EXISTS (
        SELECT 1 FROM jsonb_array_elements_text(coalesce(v_live->'alternates', '[]'::jsonb)) a(seat)
        JOIN public.model_config_jfl m ON m.active AND m.seat = a.seat
        WHERE lower(btrim(m.family)) <> 'anthropic'
      )
    ) INTO v_bad_cost;
    IF v_bad_cost THEN
      RAISE EXCEPTION 'REV20 SQL live cost invariant failed for % vs %: %', c_def, c_ch, v_live;
    END IF;
  END LOOP;
END $$;

COMMIT;
