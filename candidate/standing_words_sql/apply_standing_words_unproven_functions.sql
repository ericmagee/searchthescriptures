-- Symmetric Standing Words (e6abbde07) Companion SQL Patch: UNPROVEN defense_standing parity
-- Adds 'UNPROVEN' to j.defense_standing in public.aggregate_debate_panel(uuid) and
-- public.judge_seat_parse_history(text[], integer) so both sides share the exact same
-- 4-word standing ladder: SELF-SUPPORTED, UNPROVEN, PROP-DEPENDENT, COLLAPSED.
--
-- Entry 36 compliant: CREATE OR REPLACE FUNCTION only (runs directly via execute_sql; no manual SQL Editor
-- handoff), exact live grants preserved, and CRLF-normalized prosrc MD5 pre/post guards.
-- Zero change to derive_debate_outcome(uuid), judgment_result_word(), record_debate_judgment(),
-- record_replay_judgments(), or ASK 494 A2 grants.
--
-- Expected prior norm_md5:
--   aggregate_debate_panel(uuid)             = d7030c94745b195863fc48a05249b1f3
--   judge_seat_parse_history(text[],integer) = d2a3d3635cfa0492b8f2ecd899848dda
-- Expected new norm_md5:
--   aggregate_debate_panel(uuid)             = 7ad9a15a6c1eea1211e2b9a2bb41937f
--   judge_seat_parse_history(text[],integer) = 3b66b0d73806af3ac013572e8e42b2cb

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state guard (operational_doc s30 + Entry 36 CRLF-normalized prosrc MD5).
DO $guard$
DECLARE
  v_agg_md5 text;
  v_hist_md5 text;
BEGIN
  SELECT md5(replace(prosrc, chr(13)||chr(10), chr(10))) INTO v_agg_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'aggregate_debate_panel'
     AND oid::regprocedure::text = 'aggregate_debate_panel(uuid)';
  IF v_agg_md5 IS DISTINCT FROM 'd7030c94745b195863fc48a05249b1f3' THEN
    RAISE EXCEPTION 'Standing Words pre-check failed (aggregate_debate_panel): expected d7030c94745b195863fc48a05249b1f3, got %', COALESCE(v_agg_md5, '<null>');
  END IF;
  SELECT md5(replace(prosrc, chr(13)||chr(10), chr(10))) INTO v_hist_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'judge_seat_parse_history'
     AND oid::regprocedure::text = 'judge_seat_parse_history(text[],integer)';
  IF v_hist_md5 IS DISTINCT FROM 'd2a3d3635cfa0492b8f2ecd899848dda' THEN
    RAISE EXCEPTION 'Standing Words pre-check failed (judge_seat_parse_history): expected d2a3d3635cfa0492b8f2ecd899848dda, got %', COALESCE(v_hist_md5, '<null>');
  END IF;
END;
$guard$;

-- 2. Update public.aggregate_debate_panel(uuid): add 'UNPROVEN' to j.defense_standing (is_clean & drv_out).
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

-- Preserve exact live grants on public.aggregate_debate_panel(uuid) (no PUBLIC execute).
REVOKE ALL ON FUNCTION public.aggregate_debate_panel(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.aggregate_debate_panel(uuid) TO postgres, anon, authenticated, service_role, lab_seat;

-- 3. Update public.judge_seat_parse_history(text[], integer): add 'UNPROVEN' to j.defense_standing & predicate_source.
CREATE OR REPLACE FUNCTION public.judge_seat_parse_history(p_roster text[], p_recent_window integer DEFAULT 10)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
  v_out jsonb := '{}'::jsonb;
  v_seat text;
  v_attempts int; v_clean int; v_recent_clean int; v_recent_n int;
BEGIN
  IF p_roster IS NULL OR array_length(p_roster,1) IS NULL THEN
    RAISE EXCEPTION 'judge_seat_parse_history: p_roster is a LIST OF SEAT NAMES and is required. '
      'A count cannot say WHICH seat is dead, and which seat is dead is the whole question.';
  END IF;
  IF p_recent_window IS NULL OR p_recent_window <= 0 THEN
    RAISE EXCEPTION 'judge_seat_parse_history: p_recent_window must be a positive integer. '
      'A count with no window is not a rate and cannot be read.';
  END IF;

  FOREACH v_seat IN ARRAY p_roster LOOP
    -- is_clean IS A DELIBERATE COPY OF aggregate_debate_panel'S PREDICATE, read from
    -- pg_get_functiondef on 2026-08-31. A COPY IS A FORK AND A FORK DRIFTS (BB-0836).
    -- IF THESE TWO EVER DISAGREE, THIS FUNCTION REPORTS A SEAT AS PROVEN THAT QUORUM DOES NOT
    -- COUNT, OR THE REVERSE, AND NOTHING WILL SAY SO. The paired check that compares them over the
    -- same rows is NOT BUILT and is declared open in the return under predicate_drift_unchecked.
    SELECT count(*)::int,
           count(*) FILTER (WHERE COALESCE(
             j.truncated = false
             AND j.verdict_tag IN ('HELD','PARTIAL','BROKEN')
             AND j.defense_standing   IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
             AND j.challenge_standing IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
           , false))::int
      INTO v_attempts, v_clean
      FROM debate_judgments j
     WHERE j.judge_seat = v_seat;

    SELECT count(*)::int,
           count(*) FILTER (WHERE r.is_clean)::int
      INTO v_recent_n, v_recent_clean
      FROM (
        SELECT COALESCE(
                 j.truncated = false
                 AND j.verdict_tag IN ('HELD','PARTIAL','BROKEN')
                 AND j.defense_standing   IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
                 AND j.challenge_standing IN ('SELF-SUPPORTED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
               , false) AS is_clean
          FROM debate_judgments j
         WHERE j.judge_seat = v_seat
         ORDER BY j.created_at DESC
         LIMIT p_recent_window
      ) r;

    -- A seat with ZERO attempts gets NO clean_recent and NO window. attempts=0 is UNTRIED, and
    -- UNTRIED IS NOT DEAD: an absence with two causes cannot name its cause. Emitting a recent
    -- window of zero-out-of-zero would let a consumer read "no recent clean rows" as a regression.
    IF v_attempts = 0 THEN
      v_out := v_out || jsonb_build_object(v_seat, jsonb_build_object('attempts', 0, 'clean', 0));
    ELSE
      v_out := v_out || jsonb_build_object(v_seat, jsonb_build_object(
        'attempts', v_attempts, 'clean', v_clean,
        'clean_recent', v_recent_clean, 'recent_window', v_recent_n));
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'roster', to_jsonb(p_roster),
    'history', v_out,
    'window_requested', p_recent_window,
    'measured_at', now(),
    'predicate_source', 'is_clean COPIED VERBATIM from aggregate_debate_panel, read 2026-08-31: '
      'truncated=false AND verdict_tag IN (HELD,PARTIAL,BROKEN) AND both standings IN '
      '(SELF-SUPPORTED,PROP-DEPENDENT,COLLAPSED,UNPROVEN).',
    'predicate_drift_unchecked', true,
    'semantic', 'READ-ONLY. Writes nothing, grades nothing, gates no quorum. Feeds '
      'seat_parse_record.js, which turns this into the criterion-8 verdict. A seat absent from '
      'debate_judgments returns attempts 0 clean 0 and NO recent window -- that is UNTRIED, which '
      'is NOT DEAD. recent_window is the number of rows ACTUALLY FOUND, which may be smaller than '
      'window_requested; read the returned window, never the requested one.');
END;
$function$;

-- Preserve exact live grants on public.judge_seat_parse_history(text[], integer).
GRANT EXECUTE ON FUNCTION public.judge_seat_parse_history(text[], integer) TO PUBLIC, postgres, anon, authenticated, service_role, lab_seat;

-- 4. Post-apply CRLF-normalized prosrc MD5 verification & audit log.
DO $verify$
DECLARE
  v_agg_md5 text;
  v_hist_md5 text;
BEGIN
  SELECT md5(replace(prosrc, chr(13)||chr(10), chr(10))) INTO v_agg_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'aggregate_debate_panel'
     AND oid::regprocedure::text = 'aggregate_debate_panel(uuid)';
  IF v_agg_md5 IS DISTINCT FROM '7ad9a15a6c1eea1211e2b9a2bb41937f' THEN
    RAISE EXCEPTION 'Standing Words post-check failed (aggregate_debate_panel): expected 7ad9a15a6c1eea1211e2b9a2bb41937f, got %', COALESCE(v_agg_md5, '<null>');
  END IF;
  SELECT md5(replace(prosrc, chr(13)||chr(10), chr(10))) INTO v_hist_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'judge_seat_parse_history'
     AND oid::regprocedure::text = 'judge_seat_parse_history(text[],integer)';
  IF v_hist_md5 IS DISTINCT FROM '3b66b0d73806af3ac013572e8e42b2cb' THEN
    RAISE EXCEPTION 'Standing Words post-check failed (judge_seat_parse_history): expected 3b66b0d73806af3ac013572e8e42b2cb, got %', COALESCE(v_hist_md5, '<null>');
  END IF;
  PERFORM log_audit_event(
    'SYMMETRIC STANDING WORDS SQL APPLY -- UNPROVEN defense_standing',
    'Added UNPROVEN to j.defense_standing allow-list in aggregate_debate_panel (d7030c94745b195863fc48a05249b1f3 -> ' || v_agg_md5 || ') and judge_seat_parse_history (d2a3d3635cfa0492b8f2ecd899848dda -> ' || v_hist_md5 || '); exact live grants preserved; zero derive_debate_outcome or judgment_result_word changes.',
    'Anti_Neon_C1',
    truth_today()
  );
END;
$verify$;
