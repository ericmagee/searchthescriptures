-- Wave R v2 (debate-engine-ts v0.27.0) Companion SQL Candidate (STRICTLY OFFLINE -- ZERO LIVE EXECUTION UNTIL APPROVED)
-- Syncs public.dash_judge_lineup(text, text, jsonb, text[]) with TS stageResolveSeats (operator 2026-12-11 05:54/06:00 CST; WALL-15223 FIX 4):
--   1. Keeps PRIMARY Enforcer selection unchanged on PRIMARY_ENFORCER_ROSTER = ['sol62','grok','neon']
--      and applies the 7-seat ENFORCER2_ROSTER = ['sol62','ergo','spark','qwen4max','minimax4','neon','grok']
--      strictly to Enforcer Copy 2 / failover (Amazon Ergo 1.0 first non-primary Copy 2; Grok 4.7 last).
--   2. Selects backup enforcer (enf2_seat) AFTER primary panel selection and excludes seated panel judges
--      (NOT (m.seat = ANY (panel))) so Copy 2 / failover never collides with a seated panel judge.
--   3. Preserves all prior ab9c66b (audit 45723/45724) TS-parity mechanics (Pass 0 explicit saved panel priority,
--      enforcer2 field, zero Reserve-in-Alternates duplicate, active moved in ord0) and ASK 494 A2 privilege fence.
--
-- EXECUTE NOTE (operational_doc v152 s20/s30): Zero DELETE statements. SET LOCAL truth.session_id is scoped inside BEGIN ... COMMIT.
-- PRIOR-STATE NOTE: Live public.dash_judge_lineup md5(prosrc) verified 2026-12-11 06:31 CST:
--   - '7ba7536c097701edae2a0a7b1a21115c' (10,541 chars, live ab9c66b Vercel Dashboard RPC upgrade)

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- ---------------------------------------------------------------------------
-- 0. Prior-state assertions (fail-closed before replacing dash_judge_lineup)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_fn regprocedure;
  v_md5 text;
  v_def text;
  v_cnt int;
BEGIN
  v_fn := to_regprocedure('public.dash_judge_lineup(text,text,jsonb,text[])');
  IF v_fn IS NULL THEN
    RAISE EXCEPTION 'WAVE_R_V2 SQL abort: public.dash_judge_lineup(text,text,jsonb,text[]) does not exist';
  END IF;

  SELECT md5(p.prosrc) INTO v_md5
    FROM pg_proc p
   WHERE p.oid = v_fn;

  IF v_md5 IS DISTINCT FROM '7ba7536c097701edae2a0a7b1a21115c' THEN
    RAISE EXCEPTION 'WAVE_R_V2 SQL abort: dash_judge_lineup prosrc_md5 expected 7ba7536c097701edae2a0a7b1a21115c, got %', coalesce(v_md5, '<missing>');
  END IF;

  v_def := pg_get_functiondef(v_fn);
  IF v_def NOT LIKE '%ARRAY[''sol62'',''grok'',''neon'']%' THEN
    RAISE EXCEPTION 'WAVE_R_V2 SQL abort: prior dash_judge_lineup does not carry expected [''sol62'',''grok'',''neon''] baseline';
  END IF;

  SELECT count(*) INTO v_cnt
    FROM public.model_config_jfl
   WHERE seat IN ('sol62', 'grok', 'neon')
     AND active
     AND api_model IS NOT NULL
     AND coalesce(max_tokens, 0) > 0
     AND family IS NOT NULL
     AND btrim(family) <> '';
  IF v_cnt < 1 THEN
    RAISE EXCEPTION 'WAVE_R_V2 SQL abort: expected at least 1 active primary enforcer candidate in model_config_jfl, found %', v_cnt;
  END IF;

  SELECT count(*) INTO v_cnt
    FROM public.model_config_jfl
   WHERE seat IN ('sol62', 'ergo', 'spark', 'qwen4max', 'minimax4', 'neon', 'grok')
     AND active
     AND api_model IS NOT NULL
     AND coalesce(max_tokens, 0) > 0
     AND family IS NOT NULL
     AND btrim(family) <> '';
  IF v_cnt < 2 THEN
    RAISE EXCEPTION 'WAVE_R_V2 SQL abort: expected at least 2 active enforcer2 candidates in model_config_jfl, found %', v_cnt;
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
  PRIMARY_ENFORCER_ROSTER constant text[] := ARRAY['sol62','grok','neon'];
  ENFORCER2_ROSTER constant text[] := ARRAY['sol62','ergo','spark','qwen4max','minimax4','neon','grok'];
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

  -- Primary enforcer (ASK 608 unchanged live roster: ['sol62','grok','neon'])
  SELECT m.seat, lower(btrim(m.family)) INTO enf_seat, enf_fam
    FROM unnest(PRIMARY_ENFORCER_ROSTER) WITH ORDINALITY u(k, ord)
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

  -- Backup enforcer / Copy 2 (ENFORCER2_ROSTER; selected AFTER panel so enf2_seat never collides with a seated panel judge)
  IF enf_seat IS NOT NULL THEN
    SELECT m.seat INTO enf2_seat
      FROM unnest(ENFORCER2_ROSTER) WITH ORDINALITY u(k, ord)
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
-- 2. Post-update assertions (enforcer order + judge/enforcer separation)
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  v_ord jsonb := '{"panel":["sol","qwen4max","chatgpt"],"alternate":["sol62","ergo","spark","neon","minimax4","opus","sonnet","grok"]}'::jsonb;
  v_ord_copy2 jsonb := '{"panel":["sol","qwen4max","minimax4"],"alternate":["sol62","neon","ergo","spark","grok"]}'::jsonb;
  v_res jsonb;
BEGIN
  -- minimax4 vs spark: panel stays [qwen4max,sol,chatgpt], primary enforcer=sol62, enforcer2=ergo (never panel judge)
  v_res := public.dash_judge_lineup('minimax4', 'spark', v_ord, ARRAY[]::text[]);
  IF v_res ? 'error'
     OR (v_res->>'enforcer') <> 'sol62'
     OR (v_res->>'enforcer2') <> 'ergo'
     OR (v_res->'panel') @> jsonb_build_array(v_res->>'enforcer')
     OR (v_res->'panel') @> jsonb_build_array(v_res->>'enforcer2') THEN
    RAISE EXCEPTION 'WAVE_R_V2 SQL post-check minimax4 vs spark failed: %', v_res;
  END IF;

  -- opus vs sonnet: primary enforcer=sol62, enforcer2=ergo (never qwen4max which sits on panel)
  v_res := public.dash_judge_lineup('opus', 'sonnet', v_ord, ARRAY[]::text[]);
  IF v_res ? 'error'
     OR (v_res->>'enforcer') <> 'sol62'
     OR (v_res->>'enforcer2') <> 'ergo'
     OR (v_res->'panel') @> jsonb_build_array(v_res->>'enforcer')
     OR (v_res->'panel') @> jsonb_build_array(v_res->>'enforcer2') THEN
    RAISE EXCEPTION 'WAVE_R_V2 SQL post-check opus vs sonnet failed: %', v_res;
  END IF;

  -- sol vs spark (live roster shape): openai & meta debate -> primary enforcer=grok (from PRIMARY_ENFORCER_ROSTER),
  -- enforcer2 skips seated panel judges and must NOT collide with panel
  v_res := public.dash_judge_lineup('sol', 'spark', v_ord, ARRAY[]::text[]);
  IF v_res ? 'error'
     OR (v_res->>'enforcer') <> 'grok'
     OR (v_res->>'enforcer2') IS NULL
     OR (v_res->>'enforcer2') = (v_res->>'enforcer')
     OR (v_res->'panel') @> jsonb_build_array(v_res->>'enforcer')
     OR (v_res->'panel') @> jsonb_build_array(v_res->>'enforcer2') THEN
    RAISE EXCEPTION 'WAVE_R_V2 SQL post-check sol vs spark failed: %', v_res;
  END IF;

  -- sol vs spark (ergo off panel): primary enforcer=grok (PRIMARY_ENFORCER_ROSTER), enforcer2=ergo (ENFORCER2_ROSTER)
  v_res := public.dash_judge_lineup('sol', 'spark', v_ord_copy2, ARRAY[]::text[]);
  IF v_res ? 'error'
     OR (v_res->>'enforcer') <> 'grok'
     OR (v_res->>'enforcer2') <> 'ergo'
     OR (v_res->'panel') @> jsonb_build_array(v_res->>'enforcer')
     OR (v_res->'panel') @> jsonb_build_array(v_res->>'enforcer2') THEN
    RAISE EXCEPTION 'WAVE_R_V2 SQL post-check sol vs spark (copy2=ergo) failed: %', v_res;
  END IF;
END $$;

COMMIT;
