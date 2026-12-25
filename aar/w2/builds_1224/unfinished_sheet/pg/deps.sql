CREATE OR REPLACE FUNCTION public.aggregate_debate_panel(p_debate_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_total int; v_clean int; v_unreadable int;
  v_counts int[]; v_top_tag text; v_top int; v_second int;
  v_unrecognised jsonb; v_seats jsonb; v_drv int;
  v_fv text; v_split text;
BEGIN
  IF p_debate_id IS NULL THEN RAISE EXCEPTION 'aggregate_debate_panel: p_debate_id required'; END IF;
  WITH r AS (
    SELECT j.judge_seat, j.verdict_tag, j.drv_uncured,
           COALESCE(j.truncated = false AND j.verdict_tag IN ('HELD','PARTIAL','BROKEN')
             AND j.defense_standing IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
             AND j.challenge_standing IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
             AND COALESCE(j.drv_uncured, 0) = 0, false) AS is_clean,
           COALESCE(j.truncated = false AND j.verdict_tag IN ('HELD','PARTIAL','BROKEN')
             AND j.defense_standing IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
             AND j.challenge_standing IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
             AND COALESCE(j.drv_uncured, 0) > 0, false) AS drv_out,
           COALESCE(j.truncated = false AND j.verdict_tag IS NOT NULL AND btrim(j.verdict_tag) <> ''
             AND j.verdict_tag NOT IN ('HELD','PARTIAL','BROKEN','UNKNOWN'), false) AS tag_unrecognised
    FROM debate_judgments j WHERE j.debate_id = p_debate_id
  ), tally AS (SELECT verdict_tag, count(*)::int AS n FROM r WHERE is_clean GROUP BY verdict_tag)
  SELECT (SELECT count(*)::int FROM r), (SELECT count(*)::int FROM r WHERE is_clean),
         (SELECT COALESCE(array_agg(n ORDER BY n DESC), ARRAY[]::int[]) FROM tally),
         (SELECT verdict_tag FROM tally ORDER BY n DESC, verdict_tag LIMIT 1),
         (SELECT COALESCE(jsonb_agg(DISTINCT verdict_tag), '[]'::jsonb) FROM r WHERE tag_unrecognised),
         (SELECT COALESCE(jsonb_agg(jsonb_build_object('judge_seat', judge_seat, 'verdict_tag', verdict_tag, 'clean', is_clean, 'drv_uncured', drv_uncured) ORDER BY judge_seat), '[]'::jsonb) FROM r),
         (SELECT count(*)::int FROM r WHERE drv_out)
    INTO v_total, v_clean, v_counts, v_top_tag, v_unrecognised, v_seats, v_drv;
  v_unreadable := v_total - v_clean - v_drv;
  v_top := COALESCE(v_counts[1], 0); v_second := COALESCE(v_counts[2], 0);
  v_split := array_to_string(CASE WHEN COALESCE(array_length(v_counts,1),0) = 0 THEN ARRAY[0,0]
                    WHEN array_length(v_counts,1) = 1 THEN v_counts || ARRAY[0] ELSE v_counts END, '-');
  IF v_unreadable > 0 THEN v_split := v_split || ' (' || v_unreadable || ' unreadable)'; END IF;
  IF v_drv > 0 THEN v_split := v_split || ' (' || v_drv || ' not counted: debate rule)'; END IF;
  -- judge_fix2 item 7: no clean row (no seat counted) is UNGRADED; fewer than 2 clean rows or no majority is CONTESTED.
  IF v_clean = 0 THEN v_fv := 'UNGRADED';
  ELSIF v_clean < 2 OR v_top = v_second THEN v_fv := 'CONTESTED';
  ELSE v_fv := v_top_tag; END IF;
  RETURN jsonb_build_object('debate_id', p_debate_id, 'framework_verdict', v_fv, 'panel_split', v_split,
    'rows_total', v_total, 'rows_clean', v_clean, 'rows_unreadable', v_unreadable, 'rows_not_counted_debate_rule', v_drv,
    'quorum_met', (v_clean >= 2), 'unrecognised_verdict_tags', v_unrecognised, 'seats', v_seats);
END;
$function$;

CREATE OR REPLACE FUNCTION public.d5_outcome_for(p_framework_verdict text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT CASE upper(btrim(COALESCE(p_framework_verdict,'')))
           WHEN 'HELD'      THEN 'DEFENDER PREVAILS'
           WHEN 'BROKEN'    THEN 'CHALLENGER PREVAILS'
           WHEN 'PARTIAL'   THEN 'DEFENDER PREVAILS, WEAKENED'
           WHEN 'UNKNOWN'   THEN E'UNGRADED — REVIEW'
           WHEN 'CONTESTED' THEN E'UNGRADED — REVIEW'
           WHEN 'UNGRADED'  THEN E'UNGRADED — REVIEW'
           ELSE NULL
         END;
$function$;

CREATE OR REPLACE FUNCTION public.judgment_result_word(p_raw text, p_seat text, p_challenge_standing text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
-- ASK 386: the LAST "[AUDIT v61: ENGINE RESULT -- SEAT: <seat>; WORD: <word>; ...]" tag of the seat governs (WORD none gives null);
-- the engine writes it last, from engine_manual v184 section 8. A row without one (every row written before ASK 386) keeps the rule below.
-- BB-7397 rev 10 (e): a seat's RESULT word for the tie and the F10 flag. A seat whose cure overturned its verdict carries
-- "[AUDIT v21: CORRECTED RESULT -- SEAT: <seat>; ORIGINAL: <a>; COUNTED: <b> (...)...]" with a <> b; its RESULT line was written
-- under the overturned verdict and is not read. Its word is the judge prompt's own Line 2 rule applied to the counted verdict:
-- BROKEN gives CHALLENGER WINS; HELD gives DEFENDER WINS only if CHALLENGE STANDING is not SELF-SUPPORTED or a collision line
-- not retracted is graded CHALLENGER LINK BROKEN; every other case gives UNDERDETERMINED. Any other seat: its RESULT line, as before.
DECLARE m text[]; v_ret text[]; v_clb boolean; v_w text;
BEGIN
  SELECT t.x[2] INTO v_w FROM regexp_matches(p_raw, '\[AUDIT v61: ENGINE RESULT -- SEAT: ([^;\]]*); WORD: (DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED|none);', 'g') WITH ORDINALITY AS t(x, n)
   WHERE t.x[1] = p_seat ORDER BY t.n DESC LIMIT 1;
  IF FOUND THEN RETURN NULLIF(v_w, 'none'); END IF;
  m := regexp_match(p_raw, '\[AUDIT v21: CORRECTED RESULT -- SEAT: ([^;\]]*); ORIGINAL: (\w+); COUNTED: (\w+) \([A-Z]+-[0-9]\)(?:; RETRACTED: ([^\]]*))?\]');
  IF m IS NULL OR m[1] IS DISTINCT FROM p_seat OR m[2] = m[3] THEN
    RETURN (regexp_match(p_raw, 'RESULT[ \t*_]*:[ \t*_]*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)'))[1];
  END IF;
  IF m[3] = 'BROKEN' THEN RETURN 'CHALLENGER WINS'; END IF;
  IF m[3] <> 'HELD' THEN RETURN 'UNDERDETERMINED'; END IF;
  v_ret := coalesce(regexp_split_to_array(btrim(coalesce(m[4], '')), '\s*,\s*'), '{}');
  SELECT EXISTS (SELECT 1 FROM regexp_matches(p_raw, '(?:^|\n|\\n)[ \t*_>-]*(D[0-9]+ vs C[0-9]+)[^\n\\]*?:[ \t*_]*CHALLENGER LINK BROKEN', 'g') x
                  WHERE x[1] <> ALL (v_ret)) INTO v_clb;
  IF coalesce(p_challenge_standing, 'SELF-SUPPORTED') <> 'SELF-SUPPORTED' OR v_clb THEN RETURN 'DEFENDER WINS'; END IF;
  RETURN 'UNDERDETERMINED';
END;
$function$;

CREATE OR REPLACE FUNCTION public.truth_today()
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$ SELECT (NOW() AT TIME ZONE 'America/Chicago')::date $function$;
