-- Judges' Left-Out Layers R1 (WALL-17791 R1 / WALL-17795 #2):
-- Inside public.derive_debate_outcome(uuid) (post-v_ruling110_from fence), when a seat is
-- not counted for left-out layers (drv_uncured > 0 and verdict_raw begins with
-- 'NOT COUNTED: <N> RULINGS WITHOUT LAYERS:') and the remaining 2 counted seats carry
-- different Step 1 judgment_result_word() values (even under the same verdict_tag, e.g.
-- PARTIAL/CHALLENGER WINS vs PARTIAL/UNDERDETERMINED), store v_review.
-- When both counted seats share the same result word, store that result normally.
-- When no seat is marked left-out for missing layers, every stored row is unchanged.
-- Zero DROP statements (Entry 36); CRLF-safe norm_md5 guard; ASK 494 A2 grants preserved.
-- Expected prior norm_md5: f7854ff372ee15c3180c006d9fb9a819
-- Expected new   norm_md5: c371d3ecdc4bb6ee3673cb2d66fcccf6

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state guard (operational_doc s30, Entry 36 CRLF-safe).
DO $guard$
DECLARE
  v_cur_md5 text;
BEGIN
  SELECT md5(replace(prosrc, chr(13) || chr(10), chr(10))) INTO v_cur_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'derive_debate_outcome'
     AND oid::regprocedure::text = 'derive_debate_outcome(uuid)';
  IF v_cur_md5 IS DISTINCT FROM 'f7854ff372ee15c3180c006d9fb9a819' THEN
    RAISE EXCEPTION 'R1 pre-check failed: expected norm_md5 f7854ff372ee15c3180c006d9fb9a819, got %', COALESCE(v_cur_md5, '<null>');
  END IF;
END;
$guard$;

-- 2. Apply updated function definition.
CREATE OR REPLACE FUNCTION public.derive_debate_outcome(p_debate_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_review   constant text := E'UNGRADED — REVIEW';
  v_panel    jsonb;
  v_total    int;
  v_fv       text;
  v_split    text;
  v_judged   text[];
  v_outcome  text;
  v_unmapped boolean := false;
  v_changed  boolean := false;
  v_expected text[];
  v_present  text[];
  v_missing  text[];
  v_extra    text[];
  v_b_fv text; v_b_split text; v_b_out text; v_b_judged text[];
  v_b_pv text; v_b_fp text; v_fp text;
  v_debate_date date;
  v_engine text;
  -- Tie (2026-10-13, operator ruling "2", WALL-0966 1287-1297, BB-5657 item 3): debates created before this
  -- time keep their recorded outcome; moving it back re-derives them.
  v_tie_from constant timestamptz := '2026-10-14 01:45:00+00';
  -- Tie option 1 (ruling 304, BB-8529): a debate created at or after this time resolves an exact tie of counted HELD seats to UNDERDETERMINED.
  v_tie_ge_from constant timestamptz := '2026-10-30 23:00:41+00';
  -- ASK 404 (rulings row 494): a debate created at or after this time (the write time) also takes the tie test when its panel verdict is BROKEN.
  v_broken_tie_from constant timestamptz := '2026-11-18 18:31:16+00';
  v_created  timestamptz;
  v_h int; v_hu int;
  v_counted text[]; v_ud text[]; v_b_ud text[];
  v_cc jsonb; v_block text; v_b_block text; v_side text; v_bad text;
  -- BB-7397 rev 9 DoD 20: the counted seats' majority for the four standings fields.
  v_nc int; v_ds text; v_cl int; v_cs text; v_ccl int;
  v_ds_m boolean; v_cl_m boolean; v_cs_m boolean; v_ccl_m boolean; v_snote text;
  -- pkgCFO: debates created at or after this time read confirmed closing contradictions into the outcome (the write time).
  v_cfo_from constant timestamptz := '2026-11-13 04:23:08+00';
  v_cfo text[];
  -- ASK 488 (operator ruling 10:50 CST 2026-11-19): debates created at or after this time (the write time) take the agreeing RESULT words rule.
  v_agree_from constant timestamptz := '2026-11-19 18:03:57+00';
  v_words text[];
  -- ASK 505: debates created at or after this time (the write time) take C1 (close forfeit takes a win away only) and C0 (standing gate).
  v_505_from constant timestamptz := '2026-11-20 04:44:38+00';
  v_pd int;
  -- ASK 517 S6 (plan rev 4): debates created at or after this time (the write time) also count, in the C0 gate, a counted seat whose last v61
  -- ENGINE RESULT tag lists under BROKEN LINES a line graded LINK BROKEN against the side that would prevail (operator 22:26 CST 11-19).
  v_517_from constant timestamptz := '2026-11-23 13:22:24.408187+00';
  -- Wave AR (Rulings 110, 112, 113, 114, 115; applied live 2026-12-16 12:49:30+00): debates created at or after this cutover timestamp
  -- use Step 2 2-of-3 panel majority directly across counted seats' judgment_result_word(), replacing
  -- d5_outcome_for, ASK 404 tie rules, ASK 488 unanimous-panel rule, and C0's PROP-DEPENDENT clause
  -- (COLLAPSED only), while preserving ASK 517 BROKEN LINES, pkgCFO, KJV Citation Rule, and the
  -- 2-seat 1-1 carveout.
  v_ruling110_from constant timestamptz := '2026-12-16 12:49:30+00';
  v_dw int;
  v_cw int;
  v_uw int;
  v_split_suffix text;
BEGIN
  IF p_debate_id IS NULL THEN
    RAISE EXCEPTION 'derive_debate_outcome: p_debate_id required';
  END IF;

  SELECT framework_verdict, panel_split, outcome, judged_by, debate_date, engine, created_at,
         panel_verdict, panel_fingerprint,
         (SELECT array_agg(DISTINCT e ORDER BY e) FROM unnest(panel_expected) e),
         underdetermined_seats
    INTO v_b_fv, v_b_split, v_b_out, v_b_judged, v_debate_date, v_engine, v_created,
         v_b_pv, v_b_fp, v_expected,
         v_b_ud
    FROM debate_results WHERE id = p_debate_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'derive_debate_outcome: no debate_results row %', p_debate_id;
  END IF;

  SELECT array_agg(DISTINCT judge_seat ORDER BY judge_seat)
    INTO v_present FROM debate_judgments WHERE debate_id = p_debate_id;
  v_present := COALESCE(v_present, ARRAY[]::text[]);

  -- FENCE 1. No judgment rows at all. The quiet case: "not yet". No audit.
  IF cardinality(v_present) = 0 THEN
    RETURN jsonb_build_object(
      'debate_id', p_debate_id, 'written', false, 'rows_total', 0,
      'panel_expected', v_expected,
      'reason', 'NO PANEL ROWS. W-D refuses to write. This is not a verdict and not an error; the panel has not run for this debate.');
  END IF;

  -- FENCE 2. Rows exist but no panel was declared. Historical rows and strays. AUDITS.
  IF v_expected IS NULL OR cardinality(v_expected) = 0 THEN
    PERFORM log_audit_event(
      'W-D REFUSED -- judgment rows on a debate with NO DECLARED PANEL',
      format('derive_debate_outcome: debate %s holds %s judgment row(s) from seat(s) %s, but panel_expected is NULL or empty. NOTHING WRITTEN. framework_verdict left as %L.',
             p_debate_id, cardinality(v_present), v_present, v_b_fv),
      'W-D', truth_today());
    RETURN jsonb_build_object(
      'debate_id', p_debate_id, 'written', false,
      'rows_total', cardinality(v_present), 'seats_present', v_present,
      'panel_expected', NULL,
      'reason', 'NO DECLARED PANEL. panel_expected is NULL or empty, so W-D cannot know what a COMPLETE panel is for this debate and refuses to grade. Historical rows are NULL here permanently. Audited.');
  END IF;

  SELECT array_agg(e ORDER BY e) INTO v_missing
    FROM unnest(v_expected) e WHERE e <> ALL (v_present);
  SELECT array_agg(p ORDER BY p) INTO v_extra
    FROM unnest(v_present) p WHERE p <> ALL (v_expected);

  -- FENCE 2b. BOTH SIDES NON-EMPTY = MISMATCH, not waiting.
  IF v_missing IS NOT NULL AND v_extra IS NOT NULL THEN
    PERFORM log_audit_event(
      'W-D REFUSED -- ROSTER MISMATCH (not a missing seat)',
      format('derive_debate_outcome: debate %s -- panel_expected %s, seats present %s. Missing %s AND unexpected %s at the same time. This is a WIRING or SPELLING error, not a panel still waiting: a seat named one way was dispatched and a seat named another way answered. Check case and whitespace first. NOTHING WRITTEN. framework_verdict left as %L.',
             p_debate_id, v_expected, v_present, v_missing, v_extra, v_b_fv),
      'W-D', truth_today());
    RETURN jsonb_build_object(
      'debate_id', p_debate_id, 'written', false,
      'panel_expected', v_expected, 'seats_present', v_present,
      'seats_missing', v_missing, 'seats_unexpected', v_extra,
      'mismatch', true,
      'reason', 'ROSTER MISMATCH. Seats are missing AND unexpected seats are present at the same time, so this is NOT a panel still waiting -- a seat was dispatched under one name and answered under another. Case and whitespace are the usual causes. Audited.');
  END IF;

  -- FENCE 3. Dispatched seats have not all reported. ALSO the fence that catches a DELETED
  -- judgment row: a deletion makes the roster incomplete and W-D refuses HERE, before the
  -- fingerprint is ever computed. Deletion is caught by the roster, never by panel_fingerprint_match.
  IF v_missing IS NOT NULL THEN
    RETURN jsonb_build_object(
      'debate_id', p_debate_id, 'written', false,
      'panel_expected', v_expected, 'seats_present', v_present,
      'seats_missing', v_missing, 'mismatch', false,
      'rows_total', cardinality(v_present),
      'reason', 'INCOMPLETE PANEL. Seats were dispatched that have not written a judgment row, and no unexpected seat is present, so these seats genuinely have not answered. W-D writes nothing until every dispatched seat has answered, readably or not.');
  END IF;

  -- FENCE 4. A seat voted that was never dispatched. Quorum corruption. AUDITS.
  IF v_extra IS NOT NULL THEN
    PERFORM log_audit_event(
      'W-D REFUSED -- UNDISPATCHED seat wrote a judgment row',
      format('derive_debate_outcome: debate %s expected seats %s but also holds rows from %s. Every expected seat DID answer, so this is an extra voter, not a naming mismatch. NOTHING WRITTEN.',
             p_debate_id, v_expected, v_extra),
      'W-D', truth_today());
    RETURN jsonb_build_object(
      'debate_id', p_debate_id, 'written', false,
      'panel_expected', v_expected, 'seats_present', v_present,
      'seats_unexpected', v_extra, 'mismatch', false,
      'reason', 'UNDISPATCHED SEAT PRESENT. Every expected seat answered AND a seat that was never dispatched also wrote a row; it would have counted toward quorum. W-D refuses. Audited.');
  END IF;

  v_panel := aggregate_debate_panel(p_debate_id);
  v_total := (v_panel->>'rows_total')::int;
  v_fv    := v_panel->>'framework_verdict';
  v_split := v_panel->>'panel_split';

  SELECT array_agg(s->>'judge_seat' ORDER BY s->>'judge_seat')
    INTO v_judged FROM jsonb_array_elements(v_panel->'seats') s;

  -- F10 (BB-6689, ruling BB-6692 (3), option (a)): FLAG ONLY. Which COUNTED seat (the aggregate's clean=true) wrote
  -- UNDERDETERMINED, and where: on its RESULT line (the tie rule's own regex, below) or on a collision row
  -- ("D<n> vs C<m> ...: UNDERDETERMINED", at a line start, real or escaped). Entries "seat:RESULT" and "seat:COLLISION";
  -- NULL when none. Written in the gate below and outside the fingerprint; no verdict, outcome or split reads it.
  SELECT array_agg(s->>'judge_seat') INTO v_counted
    FROM jsonb_array_elements(v_panel->'seats') s WHERE (s->>'clean')::boolean;
  v_nc := cardinality(COALESCE(v_counted, ARRAY[]::text[]));
  SELECT array_agg(x ORDER BY x) INTO v_ud FROM (
    SELECT judge_seat||':RESULT' AS x FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[]))
       AND judgment_result_word(verdict_raw, judge_seat, challenge_standing) = 'UNDERDETERMINED'
    UNION
    SELECT judge_seat||':COLLISION' FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[]))
       AND verdict_raw ~* '(^|\n|\\n)[ \t*_>-]*[DC][0-9]+[^\n\\]*?\mvs\M[^\n\\]*?:[ \t*_]*UNDERDETERMINED') u;

  IF v_created >= v_ruling110_from THEN
    -- Wave AR (Rulings 110, 112, 113) + Wave BB (BUG-R47-3, Ruling 154):
    -- Step 2 strict majority (> 50%, e.g. 2-of-3) directly across all counted seats' Step 1 engine
    -- result words (`judgment_result_word`), preserving the <2 quorum and 2-seat 1-1 contested
    -- ungraded carveout, and computing `v_split` from Step 2 win counts `(v_dw, v_cw, v_uw)`
    -- matching TS `handlers/score_panel.ts` and Dashboard `odv1.js` 1:1 while preserving any
    -- parenthetical suffix (`unreadable` / `not counted: debate rule`) from `v_panel->>'panel_split'`
    -- using `chr(32) || chr(40)` for balanced dollar-quoted parentheses (operational_doc s21).
    IF v_nc < 2 OR (v_nc = 2 AND v_fv = 'CONTESTED') THEN
      v_outcome := v_review;
    ELSE
      SELECT count(*) FILTER (WHERE judgment_result_word(verdict_raw, judge_seat, challenge_standing) = 'DEFENDER WINS'),
             count(*) FILTER (WHERE judgment_result_word(verdict_raw, judge_seat, challenge_standing) = 'CHALLENGER WINS')
        INTO v_dw, v_cw
        FROM debate_judgments
       WHERE debate_id = p_debate_id AND judge_seat = ANY (v_counted);
      v_uw := GREATEST(0, v_nc - v_dw - v_cw);
      v_split_suffix := CASE
        WHEN strpos(COALESCE(v_split, ''), chr(32) || chr(40)) > 0
        THEN substr(v_split, strpos(v_split, chr(32) || chr(40)))
        ELSE ''
      END;
      -- WALL-17791 R1: when a seat is not counted for left-out layers and the two remaining
      -- counted seats carry different Step 1 judgment_result_word() values (even under the same
      -- verdict_tag, e.g. PARTIAL/CHALLENGER WINS vs PARTIAL/UNDERDETERMINED), store v_review.
      IF v_nc = 2 AND v_dw < 2 AND v_cw < 2 AND v_uw < 2 AND EXISTS (
        SELECT 1 FROM debate_judgments
         WHERE debate_id = p_debate_id
           AND coalesce(drv_uncured, 0) > 0
           AND verdict_raw ~* '^\s*NOT COUNTED:\s*[0-9]+\s+RULINGS WITHOUT LAYERS:'
      ) THEN
        v_outcome := v_review;
        v_split := CASE
          WHEN v_uw > 0 THEN v_dw::text || '-' || v_cw::text || '-' || v_uw::text || v_split_suffix
          ELSE '1-1' || v_split_suffix
        END;
      ELSIF v_dw * 2 > v_nc THEN
        v_outcome := 'DEFENDER PREVAILS';
        v_split := v_dw::text || '-' || (v_nc - v_dw)::text || v_split_suffix;
      ELSIF v_cw * 2 > v_nc THEN
        v_outcome := 'CHALLENGER PREVAILS';
        v_split := v_cw::text || '-' || (v_nc - v_cw)::text || v_split_suffix;
      ELSE
        v_outcome := 'UNDERDETERMINED';
        IF v_uw = v_nc THEN
          v_split := v_dw::text || '-' || v_cw::text || '-' || v_uw::text || v_split_suffix;
        ELSIF v_uw = 0 THEN
          v_split := GREATEST(v_dw, v_cw)::text || '-' || LEAST(v_dw, v_cw)::text || v_split_suffix;
        ELSE
          v_split := v_dw::text || '-' || v_cw::text || '-' || v_uw::text || v_split_suffix;
        END IF;
      END IF;
    END IF;
  ELSE
    v_outcome := d5_outcome_for(v_fv);

    -- TIE: the panel verdict is HELD or PARTIAL and most of its counted seats of that verdict wrote RESULT: UNDERDETERMINED (BB-8634 S3).
    -- ASK 404 (rulings row 494): from v_broken_tie_from a BROKEN panel takes the same test. A counted BROKEN seat's word is UNDERDETERMINED
    -- when its challenge is not SELF-SUPPORTED (rd386). A majority or an exact half gives UNDERDETERMINED; CFO and the citation rule still decide after it.
    IF (v_fv IN ('HELD', 'PARTIAL') AND v_created >= v_tie_from) OR (v_fv = 'BROKEN' AND v_created >= v_broken_tie_from) THEN
      -- Option 2 (BB-6965/6969): a seat with uncured debate rule violations counts toward the tie no more than toward the verdict.
      SELECT count(*) FILTER (WHERE verdict_tag = v_fv AND NOT coalesce(truncated, false) AND coalesce(drv_uncured, 0) = 0),
             count(*) FILTER (WHERE verdict_tag = v_fv AND NOT coalesce(truncated, false) AND coalesce(drv_uncured, 0) = 0
               AND judgment_result_word(verdict_raw, judge_seat, challenge_standing) = 'UNDERDETERMINED')
        INTO v_h, v_hu FROM debate_judgments WHERE debate_id = p_debate_id;
      IF v_hu * 2 > v_h OR (v_created >= v_tie_ge_from AND v_h > 0 AND v_hu * 2 = v_h) THEN
        v_outcome := 'UNDERDETERMINED';
      END IF;
    END IF;

    -- ASK 488 (operator ruling 10:50 CST 2026-11-19, W1 9666 PROPOSAL A): when at least two seats counted and every counted seat's
    -- RESULT word (judgment_result_word, as the TIE rule reads it) is readable and the same, that word is the outcome, even if the tags split.
    -- DEFENDER WINS keeps WEAKENED on a PARTIAL panel (same side). pkgCFO and the citation rule still decide after it.
    IF v_created >= v_agree_from AND v_nc >= 2 THEN
      SELECT array_agg(judgment_result_word(verdict_raw, judge_seat, challenge_standing)) INTO v_words
        FROM debate_judgments WHERE debate_id = p_debate_id AND judge_seat = ANY (v_counted);
      IF cardinality(v_words) = v_nc AND array_position(v_words, NULL) IS NULL
         AND (SELECT count(DISTINCT w) FROM unnest(v_words) w) = 1 THEN
        v_outcome := CASE v_words[1]
          WHEN 'UNDERDETERMINED' THEN 'UNDERDETERMINED'
          WHEN 'CHALLENGER WINS' THEN 'CHALLENGER PREVAILS'
          WHEN 'DEFENDER WINS' THEN CASE WHEN v_outcome = 'DEFENDER PREVAILS, WEAKENED' THEN v_outcome ELSE 'DEFENDER PREVAILS' END
          ELSE v_outcome END;
      END IF;
    END IF;
  END IF;

  -- pkgCFO (ASK 167, ASK 178): a confirmed closing contradiction forfeits the debate for the side that made it.
  -- Both sides: UNDERDETERMINED. The challenger alone: DEFENDER PREVAILS. A review outcome stays. Read before the citation rule.
  IF v_created >= v_cfo_from AND v_outcome IS NOT NULL AND v_outcome <> v_review THEN
    v_cfo := cfo_sides(p_debate_id);
    IF v_created >= v_505_from THEN
      -- ASK 505 C1 (operator card "Both sides (B)", 04:36:09Z 11-20): the forfeit only takes a win away from the side that made it.
      IF v_cfo @> ARRAY['DEFENDER'] AND v_outcome IN ('DEFENDER PREVAILS', 'DEFENDER PREVAILS, WEAKENED') THEN v_outcome := 'UNDERDETERMINED'; END IF;
      IF v_cfo @> ARRAY['CHALLENGER'] AND v_outcome = 'CHALLENGER PREVAILS' THEN v_outcome := 'UNDERDETERMINED'; END IF;
    ELSIF v_cfo @> ARRAY['DEFENDER','CHALLENGER'] THEN v_outcome := 'UNDERDETERMINED';
    ELSIF v_cfo @> ARRAY['CHALLENGER'] AND v_outcome <> 'DEFENDER PREVAILS, WEAKENED' THEN v_outcome := 'DEFENDER PREVAILS';
    ELSIF v_cfo @> ARRAY['DEFENDER'] THEN v_outcome := 'CHALLENGER PREVAILS';
    END IF;
  END IF;

  -- ASK 505 C0 + Wave AR Ruling 112 amendment:
  -- Historical rows (v_505_from .. < v_ruling110_from): PROP-DEPENDENT or COLLAPSED (or ASK 517 BROKEN LINES) on >= 2 seats forces UNDERDETERMINED.
  -- New rows (>= v_ruling110_from): ONLY COLLAPSED (2+ strikes) or ASK 517 BROKEN LINES on >= 2 seats forces UNDERDETERMINED (PROP-DEPENDENT counts as survived).
  IF v_created >= v_505_from AND v_outcome IN ('DEFENDER PREVAILS', 'DEFENDER PREVAILS, WEAKENED', 'CHALLENGER PREVAILS') THEN
    SELECT count(*) INTO v_pd FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[]))
       AND (
         CASE
           WHEN v_created >= v_ruling110_from THEN
             (CASE WHEN v_outcome = 'CHALLENGER PREVAILS' THEN challenge_standing ELSE defense_standing END ~* '^\s*COLLAPSED\M')
           ELSE
             (CASE WHEN v_outcome = 'CHALLENGER PREVAILS' THEN challenge_standing ELSE defense_standing END ~* '^\s*(PROP-DEPENDENT|COLLAPSED)\M')
         END
         OR (
           v_created >= v_517_from
           AND EXISTS (
             SELECT 1
               FROM (
                 SELECT substring(t.x[2] from 'BROKEN LINES ([^;]*)') AS bl
                   FROM regexp_matches(verdict_raw, '\[AUDIT v61: ENGINE RESULT -- SEAT: ([^;\]]*); ([^\]]*)\]', 'g') WITH ORDINALITY AS t(x, n)
                  WHERE t.x[1] = judge_seat
                  ORDER BY t.n DESC
                  LIMIT 1
               ) z
              WHERE position(
                CASE WHEN v_outcome = 'CHALLENGER PREVAILS' THEN 'CHALLENGER LINK BROKEN' ELSE 'DEFENDER LINK BROKEN' END
                IN coalesce(z.bl, '')
              ) > 0
           )
         )
       );
    IF v_pd >= 2 THEN v_outcome := 'UNDERDETERMINED'; END IF;
  END IF;

  -- CITATION RULE (BB-6795 J2; ruled BB-6799, BB-6805, BB-6828, BB-6830). A side that would prevail with a load-bearing quotation
  -- (an [L1] quotation in a LINK block of its link round, the link not conceded) whose wording is NOT FOUND in the book named, or
  -- whose cited verse does not exist, does not prevail: the outcome is the review value and citation_block records why. Same test for
  -- both sides. WORDS ARE AT <ref> does not trip it. A check that did not run holds a prevail to review too (BB-6833). NULL = before J2.
  SELECT citation_check, citation_block INTO v_cc, v_b_block FROM debate_results WHERE id = p_debate_id;
  v_block := NULL;
  v_side := CASE WHEN v_outcome IN ('DEFENDER PREVAILS', 'DEFENDER PREVAILS, WEAKENED') THEN 'DEFENDER'
                 WHEN v_outcome = 'CHALLENGER PREVAILS' THEN 'CHALLENGER' END;
  IF v_cc IS NOT NULL AND v_side IS NOT NULL AND coalesce((v_cc->>'unavailable')::boolean, false) THEN
    v_block := 'citation check unavailable';
    v_outcome := v_review;
  ELSIF v_cc IS NOT NULL THEN
    IF v_side IS NOT NULL THEN
      SELECT string_agg((e->>'ref')||' ('||(e->>'status')||', LINK '||coalesce(e->>'link','?')||', '||(e->>'round')||')', '; ' ORDER BY o)
        INTO v_bad FROM jsonb_array_elements(coalesce(v_cc->'items', '[]'::jsonb)) WITH ORDINALITY AS t(e, o)
       WHERE e->>'side' = v_side AND coalesce((e->>'load_bearing')::boolean, false)
         AND (e->>'status' LIKE 'WORDING NOT FOUND IN %' OR e->>'status' = 'CITED VERSE DOES NOT EXIST');
      IF v_bad IS NOT NULL THEN
        v_block := v_side||' would prevail on load-bearing quotation(s) the KJV citation check could not find: '||v_bad;
        v_outcome := v_review;
      END IF;
    END IF;
  END IF;
  IF v_block IS NOT NULL AND v_block IS DISTINCT FROM v_b_block THEN
    PERFORM log_audit_event('W-D CITATION RULE', format('derive_debate_outcome: debate %s: %s. outcome written as %L.', p_debate_id, v_block, v_outcome), 'W-D', truth_today());
  END IF;

  IF v_outcome IS NULL THEN
    v_unmapped := true;
    v_outcome  := v_review;
    PERFORM log_audit_event(
      'W-D UNMAPPED framework_verdict -- outcome forced to review',
      format('derive_debate_outcome: debate %s produced framework_verdict %L, which the D5 map does not cover. outcome written as the review value so it is never NULL. panel_split %L, rows_total %s.',
             p_debate_id, v_fv, v_split, v_total),
      'W-D', truth_today());
  END IF;

  -- AMENDMENT ONE. FIVE fields: exactly the set aggregate_debate_panel reads.
  -- Option 2 (BB-6971): drv_uncured, which aggregate_debate_panel now also reads, joins the line only when it is not NULL, so every
  -- stamp made before 5B recomputes byte-identical.
  SELECT md5(coalesce(string_agg(
           judge_seat||'|'||coalesce(verdict_tag,'<null>')||'|'||truncated::text
           ||'|'||coalesce(defense_standing,'<null>')||'|'||coalesce(challenge_standing,'<null>')
           ||CASE WHEN drv_uncured IS NOT NULL THEN '|drv='||drv_uncured::text ELSE '' END,
           chr(10) ORDER BY judge_seat, verdict_tag, truncated, defense_standing, challenge_standing),''))
    INTO v_fp FROM debate_judgments WHERE debate_id = p_debate_id;

  -- BB-7397 rev 9 DoD 20 (rulings BB-7607 item 3; amendments BB-7615 and BB-7621): the row's four standings fields carry the COUNTED
  -- seats' majority value for each field (the aggregate's clean=true), written at the FIRST STAMP ONLY in the UPDATE below. A field that no
  -- value holds for more than half of the counted seats stays null, and one line appended to review_notes names each counted seat's four
  -- values. The single judge's values never enter these fields; they stay in independent_verdict_raw. A row stamped before keeps its values.
  SELECT x, true INTO v_ds, v_ds_m FROM (SELECT defense_standing AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE c * 2 > v_nc;
  SELECT x, true INTO v_cl, v_cl_m FROM (SELECT conceded_links AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE c * 2 > v_nc;
  SELECT x, true INTO v_cs, v_cs_m FROM (SELECT challenge_standing AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE c * 2 > v_nc;
  SELECT x, true INTO v_ccl, v_ccl_m FROM (SELECT challenger_conceded_links AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE c * 2 > v_nc;
  IF NOT (COALESCE(v_ds_m, false) AND COALESCE(v_cl_m, false) AND COALESCE(v_cs_m, false) AND COALESCE(v_ccl_m, false)) THEN
    SELECT '[AUDIT v21: PANEL STANDINGS -- no majority among the '||v_nc||' counted seat(s) on '
           ||concat_ws(', ', CASE WHEN NOT COALESCE(v_ds_m, false) THEN 'defense_standing' END, CASE WHEN NOT COALESCE(v_cl_m, false) THEN 'conceded_links' END,
                       CASE WHEN NOT COALESCE(v_cs_m, false) THEN 'challenge_standing' END, CASE WHEN NOT COALESCE(v_ccl_m, false) THEN 'challenger_conceded_links' END)
           ||'; left null. Counted seats (defense standing, conceded, challenge standing, challenger conceded): '
           ||COALESCE(string_agg(judge_seat||' '||COALESCE(defense_standing, 'null')||', '||COALESCE(conceded_links::text, 'null')||', '
                      ||COALESCE(challenge_standing, 'null')||', '||COALESCE(challenger_conceded_links::text, 'null'), '; ' ORDER BY judge_seat), 'none')||'.]'
      INTO v_snote FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[]));
  END IF;

  -- pkgODD (operator 10:14 CST 2026-11-07; W3 2877, rulings item 11): an exact even split of the counted seats on a standing is written TIE, not null.
  IF NOT COALESCE(v_ds_m, false) AND v_nc > 0 AND v_nc % 2 = 0 AND (SELECT count(*) FROM (SELECT defense_standing AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE x IS NOT NULL AND c * 2 = v_nc) = 2 THEN
    v_ds := 'TIE'; v_snote := concat_ws(' ', v_snote, '[pkgODD: defense_standing written TIE, exact split of the '||v_nc||' counted seats.]');
  END IF;
  IF NOT COALESCE(v_cs_m, false) AND v_nc > 0 AND v_nc % 2 = 0 AND (SELECT count(*) FROM (SELECT challenge_standing AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE x IS NOT NULL AND c * 2 = v_nc) = 2 THEN
    v_cs := 'TIE'; v_snote := concat_ws(' ', v_snote, '[pkgODD: challenge_standing written TIE, exact split of the '||v_nc||' counted seats.]');
  END IF;

  -- AMENDMENT THREE (BB-7397, ruled BB-7402): framework_verdict is the panel's verdict. W-D writes it at the
  -- FIRST STAMP ONLY, in the same UPDATE and from the same value as panel_verdict, and never again; a row
  -- stamped before this amendment keeps the value it holds (no regrade, BB-7148). The single judge's reading
  -- stays in independent_verdict_raw and is shown as SECOND OPINION. The first stamp is already a trigger of
  -- the condition below (v_b_pv IS NULL), so framework_verdict needs no clause of its own there.
  IF v_b_pv     IS NULL
  OR v_b_split  IS DISTINCT FROM v_split
  OR v_b_out    IS DISTINCT FROM v_outcome
  OR v_b_judged IS DISTINCT FROM v_judged
  OR v_b_ud     IS DISTINCT FROM v_ud
  OR v_b_block  IS DISTINCT FROM v_block THEN
    UPDATE debate_results
       SET panel_split       = v_split,
           outcome           = v_outcome,
           judged_by         = v_judged,
           underdetermined_seats = v_ud,
           citation_block    = v_block,
           panel_verdict     = COALESCE(panel_verdict, v_fv),
           framework_verdict = CASE WHEN panel_verdict IS NULL THEN v_fv ELSE framework_verdict END,
           panel_fingerprint = CASE WHEN panel_verdict IS NULL THEN v_fp ELSE panel_fingerprint END,
           defense_standing  = CASE WHEN panel_verdict IS NULL THEN v_ds ELSE defense_standing END,
           conceded_links    = CASE WHEN panel_verdict IS NULL THEN v_cl ELSE conceded_links END,
           challenge_standing = CASE WHEN panel_verdict IS NULL THEN v_cs ELSE challenge_standing END,
           challenger_conceded_links = CASE WHEN panel_verdict IS NULL THEN v_ccl ELSE challenger_conceded_links END,
           review_notes      = CASE WHEN panel_verdict IS NULL AND v_snote IS NOT NULL THEN concat_ws(' ', review_notes, v_snote) ELSE review_notes END
     WHERE id = p_debate_id;
    v_changed := true;
  END IF;

  RETURN jsonb_build_object(
    'debate_id',                  p_debate_id,
    'debate_date',                v_debate_date,
    'engine',                     v_engine,
    'written',                    true,
    'changed',                    v_changed,
    'framework_verdict',          v_b_fv,
    'panel_verdict',              COALESCE(v_b_pv, v_fv),
    'panel_fingerprint',          COALESCE(v_b_fp, v_fp),
    'panel_fingerprint_recomputed', v_fp,
    'panel_fingerprint_match',    (COALESCE(v_b_fp, v_fp) IS NOT DISTINCT FROM v_fp),
    'panel_split',                v_split,
    'outcome',                    v_outcome,
    'judged_by',                  v_judged,
    'underdetermined_seats',      v_ud,
    'citation_block',             v_block,
    'close_forfeit',              v_cfo,
    'panel_expected',             v_expected,
    'unmapped_framework_verdict', v_unmapped,
    'rows_total',                 v_total,
    'rows_clean',                 (v_panel->>'rows_clean')::int,
    'quorum_met',                 (v_panel->>'quorum_met')::boolean,
    'rows_unreadable',            (v_panel->>'rows_unreadable')::int,
    'unrecognised_verdict_tags',  v_panel->'unrecognised_verdict_tags',
    'seats',                      v_panel->'seats',
    'seats_semantic', 'EVERY judgment row with the aggregate''s own word on whether it COUNTED. A seat with clean=false did NOT count toward the verdict. THREE STATES, NOT TWO: counted; not counted with truncated=true (the write guard quarantined it); not counted with truncated=false (its verdict_tag was unreadable -- either listed in unrecognised_verdict_tags, or UNKNOWN, which the aggregate does NOT list). Read this array, never infer an uncounted seat from truncated alone.',
    'underdetermined_seats_semantic', 'FLAG ONLY (F10, BB-6692). Counted seats that wrote UNDERDETERMINED, as seat:RESULT (its RESULT line) or seat:COLLISION (a collision row). NULL when none. It changes no verdict, outcome, split or fingerprint; it shows how much of a clean outcome the judgment tables left open.',
    'judged_by_semantic', 'EVERY seat that returned a judgment row, clean or not, and it EQUALS panel_expected -- W-D does not reach this point otherwise.',
    'framework_verdict_semantic', 'THE DEBATE''S VERDICT, which is the panel''s (BB-7397, BB-7402). The flow inserts it null; W-D writes the panel verdict at the first stamp, beside panel_verdict and from the same value, and never after. Rows stamped before this amendment keep the single judge''s tag (not regraded). The single judge''s reading is a SECOND OPINION, kept in independent_verdict_raw. The return key framework_verdict above is the value as read before this call.',
    'panel_verdict_semantic', 'THE PANEL''S VERDICT, STAMPED ONCE AND FROZEN at the first complete-panel write. panel_fingerprint is the digest AS STAMPED; panel_fingerprint_recomputed is the digest of the panel AS IT STANDS NOW; panel_fingerprint_match is false when a judgment row has been edited since the stamp. A DELETED judgment row does NOT reach these keys -- it makes the roster incomplete and W-D refuses at the INCOMPLETE PANEL fence, so deletion is caught by the roster, not by the digest. AN INSERTED judgment row does not reach them either: the added seat is undispatched, so W-D refuses at the UNDISPATCHED SEAT PRESENT fence -- insertion is handled by REFUSAL, not by the digest. The ONE path on which an inserted row reaches these keys is a composite edit that ALSO adds the new seat to panel_expected, so that every fence passes; on that path match is FALSE and it is the only thing standing between a silently grown panel and a caller. panel_split, outcome and judged_by are NOT part of the stamp: they are LIVE re-reads of the judgment rows as they stand at each call, and W-D rewrites them on every call where they differ. When panel_fingerprint_match is FALSE those three fields describe a panel that has MOVED since the stamp and NO LONGER describe the stamped panel -- a row reading panel_verdict=HELD beside outcome=CHALLENGER PREVAILS is the footprint of the tamper, kept in the row on purpose so the signal is not confined to a return key nobody stores (Advisor_C BB-1848 s2). panel_fingerprint is a digest of the PANEL CONTENT -- the five fields above -- and is NEVER a debate identifier: two debates whose panels are identical field for field carry IDENTICAL stamps, by design. Scope to one debate is supplied by the WHERE debate_id clause in the recompute, not by the digest. CAVEAT: digest-unchanged implies outcome-unchanged; digest-changed does NOT imply outcome-changed. TIE BRANCH EXCEPTION: on a debate created at or after v_tie_from whose panel verdict is HELD or PARTIAL (or BROKEN, on a debate created at or after v_broken_tie_from, ASK 404), outcome also depends on the RESULT lines in verdict_raw of the seats of that verdict, which the digest does not cover; there, digest-unchanged does NOT imply outcome-unchanged. ASK 488 EXCEPTION: on a debate created at or after v_agree_from, outcome also depends on the RESULT words of every counted seat (agreeing words decide it), which the digest does not cover; there too, digest-unchanged does NOT imply outcome-unchanged. WAVE AR EXCEPTION: on a debate created at or after v_ruling110_from (Rulings 110, 112, 113), outcome is computed by Step 2 strict majority over counted seats'' Step 1 judgment_result_word() values, so digest-unchanged does NOT imply outcome-unchanged.',
    'write_semantic',     'W-D is the SOLE writer of panel_split, outcome, judged_by, and of panel_verdict/panel_fingerprint AT FIRST STAMP ONLY. It writes framework_verdict at FIRST STAMP ONLY, equal to panel_verdict (AMENDMENT THREE). At FIRST STAMP ONLY it also writes defense_standing, conceded_links, challenge_standing and challenger_conceded_links, each the majority of the counted seats, null with a review_notes line where none holds a majority (BB-7397 rev 9 DoD 20). COMPLETE PANEL (this fence) and READABLE PANEL (W-C) are two different measurements and neither can do the other job. WAVE AR + WAVE BB (v_ruling110_from, BUG-R47-3, Ruling 154): Step 2 strict majority over counted seats'' judgment_result_word() decides both outcome and panel_split (matching TS handlers/score_panel.ts), with pkgCFO, COLLAPSED + ASK 517 BROKEN LINES, and KJV Citation Rule applied on top.');
END;
$function$;

-- 3. Preserve ASK 494 A2 grants (postgres, service_role, lab_seat only; zero anon/authenticated/PUBLIC).
REVOKE ALL ON FUNCTION public.derive_debate_outcome(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.derive_debate_outcome(uuid) TO postgres, service_role, lab_seat;

-- 4. Post-apply norm_md5 assertion & audit log (Entry 36 CRLF-safe).
DO $verify$
DECLARE
  v_new_md5 text;
BEGIN
  SELECT md5(replace(prosrc, chr(13) || chr(10), chr(10))) INTO v_new_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'derive_debate_outcome'
     AND oid::regprocedure::text = 'derive_debate_outcome(uuid)';
  IF v_new_md5 IS DISTINCT FROM 'c371d3ecdc4bb6ee3673cb2d66fcccf6' THEN
    RAISE EXCEPTION 'R1 post-check failed: expected norm_md5 c371d3ecdc4bb6ee3673cb2d66fcccf6, got %', COALESCE(v_new_md5, '<null>');
  END IF;
  PERFORM log_audit_event(
    'JUDGES LAYERS R1 SQL APPLY -- derive_debate_outcome(uuid)',
    'Applied WALL-17791 R1 2-counted-seat differing result word review rule when a seat is not counted for left-out layers; norm_md5 f7854ff372ee15c3180c006d9fb9a819 -> ' || v_new_md5 || '; ASK 494 A2 grants preserved.',
    'Anti_Neon_C1',
    truth_today()
  );
END;
$verify$;
