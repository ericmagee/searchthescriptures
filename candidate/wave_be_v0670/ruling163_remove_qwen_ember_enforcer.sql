-- Wave BE (debate-engine-ts v0.67.0) Companion SQL Candidate (STRICTLY OFFLINE -- ZERO LIVE EXECUTION UNTIL APPROVED)
-- Implements Ruling 163 (2026-12-18 14:06 CST) as amended by Ruling 164 (2026-12-18 14:12 CST):
--   1. Removes `qwen4max` from JUDGING ONLY:
--      - Deletes `qwen4max` from `public.odv1_judge_order` alternate list while preserving the
--        operator's live panel `['sol','ergo','chatgpt']` and exact remaining alternate order
--        `['grok','ember11','helium','spark','minimax4','glm54','glm','astra63','sol62','deepseek']`.
--      - Validates the resulting order via `public.odv1_judge_order_fault(v_panel, v_alt)` (Entry 5)
--        and logs the transition in `public.odv1_judge_order_log`.
--      - Keeps `public.model_config.active = true` for `qwen4max` (ACTIVE as a debater!) and does
--        NOT touch `public.dash_debaters()` or `public.odv1_record_panel_substitution(...)`.
--   2. Makes Meta Muse Ember 1.1 (`ember11`) the Primary Enforcer (#1) and GPT-6.2 Sol (`sol62`)
--      the Backup/Oversight Enforcer (#2), removing BOTH `qwen4max` and `deepseek` from the
--      enforcer roster in `public.dash_judge_lineup(text, text, jsonb, text[])`:
--        `ENFORCER_ROSTER = ARRAY['ember11','sol62','ergo','spark','minimax4','neon','grok']`
--      Preserves exact signature, body mechanics, and ASK 494 A2 privilege fence
--      (`postgres`, `service_role`, `lab_seat`).
--
-- EXECUTE NOTE (operational_doc v152 s20/s21/s30):
--   - `SET LOCAL truth.session_id = 'Anti_Neon_C1'` is scoped inside `BEGIN ... COMMIT`.
--   - Prior-state assertions fail closed on any unexpected `dash_judge_lineup` `prosrc_md5`,
--     `odv1_judge_order_lists()`, or `model_config` drift before any write.
--   - UNDO:
--       (a) Re-insert `('qwen4max','alternate',1)` into `public.odv1_judge_order` after shifting
--           alternates `ord = ord + 1` (via +1000 / -999) and log in `public.odv1_judge_order_log`.
--       (b) Restore `public.dash_judge_lineup` from `candidate/wave_az_v0620/dash_judge_lineup_v0620.sql`
--           (`prosrc_md5 = 7c12b34eb840d42b53e95c2741a1ce40`).

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- ---------------------------------------------------------------------------
-- 0. Prior-state assertions (fail-closed before any write; operational_doc s30)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_fn regprocedure;
  v_md5 text;
  v_cur jsonb;
  v_log_after jsonb;
  v_qwen_active boolean;
  v_ember_ok boolean;
  v_sol62_ok boolean;
  v_expected_before constant jsonb := '{"panel":["sol","ergo","chatgpt"],"alternate":["qwen4max","grok","ember11","helium","spark","minimax4","glm54","glm","astra63","sol62","deepseek"]}'::jsonb;
BEGIN
  v_fn := to_regprocedure('public.dash_judge_lineup(text,text,jsonb,text[])');
  IF v_fn IS NULL THEN
    RAISE EXCEPTION 'RULING163_164 SQL abort: public.dash_judge_lineup(text,text,jsonb,text[]) does not exist';
  END IF;

  SELECT md5(p.prosrc) INTO v_md5
    FROM pg_proc p
   WHERE p.oid = v_fn;

  IF v_md5 IS DISTINCT FROM '7c12b34eb840d42b53e95c2741a1ce40' THEN
    RAISE EXCEPTION 'RULING163_164 SQL abort: dash_judge_lineup prosrc_md5 expected 7c12b34eb840d42b53e95c2741a1ce40, got %', coalesce(v_md5, '<missing>');
  END IF;

  SELECT m.active INTO v_qwen_active
    FROM public.model_config m
   WHERE m.seat = 'qwen4max';
  IF v_qwen_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'RULING163_164 SQL abort: expected model_config seat=qwen4max active=true (kept active as debater), got %', v_qwen_active;
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.model_config_jfl m
     WHERE m.seat = 'ember11'
       AND m.active
       AND m.api_model IS NOT NULL
       AND coalesce(m.max_tokens, 0) > 0
       AND lower(btrim(m.family)) = 'meta'
  ) INTO v_ember_ok;
  IF NOT v_ember_ok THEN
    RAISE EXCEPTION 'RULING163_164 SQL abort: active meta model_config_jfl row missing for seat=ember11';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.model_config_jfl m
     WHERE m.seat = 'sol62'
       AND m.active
       AND m.api_model IS NOT NULL
       AND coalesce(m.max_tokens, 0) > 0
       AND lower(btrim(m.family)) = 'openai'
  ) INTO v_sol62_ok;
  IF NOT v_sol62_ok THEN
    RAISE EXCEPTION 'RULING163_164 SQL abort: active openai model_config_jfl row missing for seat=sol62';
  END IF;

  SELECT public.odv1_judge_order_lists() INTO v_cur;
  IF v_cur IS DISTINCT FROM v_expected_before THEN
    RAISE EXCEPTION 'RULING163_164 SQL abort: odv1_judge_order_lists() expected %, got %', v_expected_before, v_cur;
  END IF;

  SELECT l.after INTO v_log_after
    FROM public.odv1_judge_order_log l
   ORDER BY l.id DESC
   LIMIT 1;
  IF v_log_after IS DISTINCT FROM v_expected_before THEN
    RAISE EXCEPTION 'RULING163_164 SQL abort: latest odv1_judge_order_log.after expected %, got %', v_expected_before, v_log_after;
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 1. Remove `qwen4max` from `public.odv1_judge_order` alternate list ONLY
--    (validates via `odv1_judge_order_fault` and logs in `odv1_judge_order_log`)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_panel constant text[] := ARRAY['sol','ergo','chatgpt'];
  v_alt   constant text[] := ARRAY['grok','ember11','helium','spark','minimax4','glm54','glm','astra63','sol62','deepseek'];
  v_expected_before constant jsonb := '{"panel":["sol","ergo","chatgpt"],"alternate":["qwen4max","grok","ember11","helium","spark","minimax4","glm54","glm","astra63","sol62","deepseek"]}'::jsonb;
  v_expected_after  constant jsonb := '{"panel":["sol","ergo","chatgpt"],"alternate":["grok","ember11","helium","spark","minimax4","glm54","glm","astra63","sol62","deepseek"]}'::jsonb;
  v_fault text;
  v_before jsonb;
  v_after jsonb;
BEGIN
  v_fault := public.odv1_judge_order_fault(v_panel, v_alt);
  IF v_fault IS NOT NULL THEN
    RAISE EXCEPTION 'RULING163_164 SQL abort: odv1_judge_order_fault refused target order: %', v_fault;
  END IF;

  LOCK TABLE public.odv1_judge_order IN EXCLUSIVE MODE;

  v_before := public.odv1_judge_order_lists();
  IF v_before IS DISTINCT FROM v_expected_before THEN
    RAISE EXCEPTION 'RULING163_164 SQL abort: live odv1_judge_order changed concurrently: %', v_before;
  END IF;

  -- Remove ONLY `qwen4max` from `alternate` and compact `ord` to contiguous 1..10 without unique-index collision
  DELETE FROM public.odv1_judge_order
   WHERE seat = 'qwen4max'
     AND list = 'alternate';

  WITH ranked AS (
    SELECT seat, row_number() OVER (ORDER BY ord, seat) AS new_ord
      FROM public.odv1_judge_order
     WHERE list = 'alternate'
  )
  UPDATE public.odv1_judge_order o
     SET ord = r.new_ord + 1000
    FROM ranked r
   WHERE o.seat = r.seat
     AND o.list = 'alternate';

  UPDATE public.odv1_judge_order
     SET ord = ord - 1000
   WHERE list = 'alternate'
     AND ord > 1000;

  v_after := public.odv1_judge_order_lists();
  IF v_after IS DISTINCT FROM v_expected_after THEN
    RAISE EXCEPTION 'RULING163_164 SQL abort: post-update odv1_judge_order_lists() expected %, got %', v_expected_after, v_after;
  END IF;

  INSERT INTO public.odv1_judge_order_log (saved_by, before, after)
  VALUES ('Anti_Neon_C1', v_before, v_after);
END $$;

-- ---------------------------------------------------------------------------
-- 2. Update `public.dash_judge_lineup` (`ENFORCER_ROSTER` + comment ONLY vs live 7c12b34eb840d42b53e95c2741a1ce40)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dash_judge_lineup(p_def text, p_ch text, p_order jsonb DEFAULT NULL::jsonb, p_moved text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  NOT_PANEL constant text[] := ARRAY['qwen','mimo'];
  TIME_REMOVED constant text[] := ARRAY['qwen'];
  ENFORCER_ROSTER constant text[] := ARRAY['ember11','sol62','ergo','spark','minimax4','neon','grok'];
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

  -- Primary enforcer (ASK 608 / Wave BE v0.67.0 Ruling 163/164 unified roster: ['ember11','sol62','ergo','spark','minimax4','neon','grok'])
  SELECT m.seat, lower(btrim(m.family)) INTO enf_seat, enf_fam
    FROM unnest(ENFORCER_ROSTER) WITH ORDINALITY u(k, ord)
    JOIN model_config_jfl m ON m.active AND m.seat = u.k
   WHERE m.api_model IS NOT NULL
     AND coalesce(m.max_tokens, 0) > 0
     AND m.family IS NOT NULL AND btrim(m.family) <> ''
     AND NOT (lower(btrim(m.family)) = ANY (dfam))
     AND NOT (replace(regexp_replace(lower(btrim(m.api_model)),'^anthropic/',''),'.','-') = ANY (dm))
   ORDER BY u.ord
   LIMIT 1;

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

  -- Backup enforcer / Copy 2 (unified ENFORCER_ROSTER; selected AFTER panel so enf2_seat never collides with a seated panel judge)
  IF enf_seat IS NOT NULL THEN
    SELECT m.seat INTO enf2_seat
      FROM unnest(ENFORCER_ROSTER) WITH ORDINALITY u(k, ord)
      JOIN model_config_jfl m ON m.active AND m.seat = u.k
     WHERE m.seat <> enf_seat
       AND NOT (m.seat = ANY (panel))
       AND m.api_model IS NOT NULL
       AND coalesce(m.max_tokens, 0) > 0
       AND m.family IS NOT NULL AND btrim(m.family) <> ''
       AND lower(btrim(m.family)) <> coalesce(enf_fam, '')
       AND NOT (lower(btrim(m.family)) = ANY (dfam))
       AND NOT (replace(regexp_replace(lower(btrim(m.api_model)),'^anthropic/',''),'.','-') = ANY (dm))
     ORDER BY u.ord
     LIMIT 1;
  END IF;

  FOREACH s IN ARRAY panel LOOP
    IF NOT dropped ? s THEN dropped := dropped || jsonb_build_object(s, 'sits on the panel'); END IF;
  END LOOP;
  IF enf2_seat IS NOT NULL AND NOT dropped ? enf2_seat THEN
    dropped := dropped || jsonb_build_object(enf2_seat, 'is the backup enforcer seat');
  END IF;

  pan_fam := ARRAY(
    SELECT DISTINCT lower(btrim(m.family))
    FROM unnest(panel) x
    JOIN model_config_jfl m ON m.active AND m.seat = x
    WHERE m.family IS NOT NULL AND btrim(m.family) <> ''
  );
  rem := ARRAY(
    SELECT x FROM unnest(pfree) WITH ORDINALITY u(x,n)
     WHERE NOT (x = ANY (panel))
       AND (enf2_seat IS NULL OR x <> enf2_seat)
     ORDER BY n
  );
  IF coalesce(cardinality(rem), 0) = 0 THEN
    rem := ARRAY(SELECT x FROM unnest(pfree) WITH ORDINALITY u(x,n) WHERE NOT (x = ANY (panel)) ORDER BY n);
  END IF;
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

-- ---------------------------------------------------------------------------
-- 3. Post-update assertions (Ruling 163/164 verification)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_res jsonb;
  v_qwen_active boolean;
BEGIN
  -- (a) `qwen4max` MUST remain active in `model_config` as a debater (Ruling 164)
  SELECT m.active INTO v_qwen_active
    FROM public.model_config m
   WHERE m.seat = 'qwen4max';
  IF v_qwen_active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'RULING163_164 post-check failed: model_config seat=qwen4max active must stay true, got %', v_qwen_active;
  END IF;

  -- (b) `claude` vs `claude`: live panel = [sol, ergo, chatgpt], enforcer = ember11, enforcer2 = sol62, qwen4max absent from judging
  v_res := public.dash_judge_lineup('claude', 'claude');
  IF v_res->>'error' IS NOT NULL THEN
    RAISE EXCEPTION 'RULING163_164 post-check failed (claude vs claude): %', v_res->>'error';
  END IF;
  IF v_res->>'enforcer' IS DISTINCT FROM 'ember11' OR v_res->>'enforcer2' IS DISTINCT FROM 'sol62' THEN
    RAISE EXCEPTION 'RULING163_164 post-check failed (claude vs claude): expected enforcer=ember11 enforcer2=sol62, got %', v_res;
  END IF;
  IF jsonb_array_length(v_res->'panel') IS DISTINCT FROM 3 OR NOT ((v_res->'panel') ?& ARRAY['sol','ergo','chatgpt']) THEN
    RAISE EXCEPTION 'RULING163_164 post-check failed (claude vs claude): expected panel set {sol,ergo,chatgpt}, got %', v_res->'panel';
  END IF;
  IF (v_res->'panel') ? 'qwen4max' OR (v_res->'alternates') ? 'qwen4max' OR v_res->>'reserve' = 'qwen4max' THEN
    RAISE EXCEPTION 'RULING163_164 post-check failed: qwen4max still appears in judging lineup: %', v_res;
  END IF;
  IF (v_res->'panel') ? 'ember11' OR (v_res->'alternates') ? 'ember11' OR v_res->>'reserve' = 'ember11' THEN
    RAISE EXCEPTION 'RULING163_164 post-check failed: primary enforcer ember11 leaked into judging lineup: %', v_res;
  END IF;
  IF (v_res->'panel') ? 'sol62' OR (v_res->'alternates') ? 'sol62' OR v_res->>'reserve' = 'sol62' THEN
    RAISE EXCEPTION 'RULING163_164 post-check failed: backup enforcer sol62 leaked into judging lineup: %', v_res;
  END IF;

  -- (c) `qwen4max` vs `claude`: qwen4max still debates cleanly, ember11 primary enforcer, sol62 backup enforcer
  v_res := public.dash_judge_lineup('qwen4max', 'claude');
  IF v_res->>'error' IS NOT NULL OR v_res->>'enforcer' IS DISTINCT FROM 'ember11' OR v_res->>'enforcer2' IS DISTINCT FROM 'sol62' THEN
    RAISE EXCEPTION 'RULING163_164 post-check failed (qwen4max vs claude): %', v_res;
  END IF;

  -- (d) `ember11` vs `claude`: primary fails over cleanly to sol62, backup skips panel/meta/deepseek/qwen4max
  v_res := public.dash_judge_lineup('ember11', 'claude');
  IF v_res->>'error' IS NOT NULL OR v_res->>'enforcer' IS DISTINCT FROM 'sol62' THEN
    RAISE EXCEPTION 'RULING163_164 post-check failed (ember11 vs claude): expected enforcer=sol62, got %', v_res;
  END IF;
  IF v_res->>'enforcer2' IS NULL OR v_res->>'enforcer2' IN ('ember11','sol62','qwen4max','deepseek') OR (v_res->'panel') ? (v_res->>'enforcer2') THEN
    RAISE EXCEPTION 'RULING163_164 post-check failed (ember11 vs claude): invalid enforcer2 in %', v_res;
  END IF;
END $$;

COMMIT;
