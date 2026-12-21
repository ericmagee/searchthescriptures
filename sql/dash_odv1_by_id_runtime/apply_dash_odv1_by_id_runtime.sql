-- Wave BJ Hotfix 9 Rev 3 (WALL-16203 F1-9r2 + N3-9 + N5-9): Fast Inline `runtime_sec` on `debate_checkpoints`
-- Stores the exact unified render-time `floor` runtime once per checkpoint write in an inline
-- 4-byte integer column `public.debate_checkpoints.runtime_sec` (maintained automatically by a
-- `BEFORE INSERT OR UPDATE OF checkpoint, created_at, updated_at` trigger + one-time backfill)
-- so BOTH `public.dash_odv1_by_id(uuid)` AND `public.dash_odv1_debates()` read ONLY the inline
-- integer via PK lookup (`~1 ms` EXPLAIN ANALYZE, ZERO checkpoint JSONB TOAST reads, ZERO list-view
-- timestamp casts), while preserving exact `0s` parity with `computeDebateRuntimeSec` in
-- `stages_persist.ts` across completed runs, failed/salvage runs, missing `cp.created_at` (`N3-9`),
-- and malformed ISO timestamps (`N5-9`).
--
-- Expected prior prosrc_md5:
--   dash_odv1_by_id(uuid): 6e2edd0c48d80a110996ef412db75489
--   dash_odv1_debates():   7df580f0153747710adcdffed758915f
-- Expected new prosrc_md5:
--   dash_odv1_by_id(uuid): 710dae93ec9a7c852765be35ab3902b5
--   dash_odv1_debates():   5a69ca7727b5201d123ea5431c27c788

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state guards (operational_doc s30): refuse if either live function moved or column already exists.
DO $guard$
DECLARE
  v_by_id_md5 text;
  v_debates_md5 text;
  v_has_col boolean;
BEGIN
  SELECT md5(prosrc) INTO v_by_id_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_by_id'
     AND oid::regprocedure::text = 'dash_odv1_by_id(uuid)';
  IF v_by_id_md5 IS DISTINCT FROM '6e2edd0c48d80a110996ef412db75489' THEN
    RAISE EXCEPTION 'dash_odv1_by_id_runtime pre-check failed: expected 6e2edd0c48d80a110996ef412db75489, got %', COALESCE(v_by_id_md5, '<null>');
  END IF;

  SELECT md5(prosrc) INTO v_debates_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_debates'
     AND oid::regprocedure::text = 'dash_odv1_debates()';
  IF v_debates_md5 IS DISTINCT FROM '7df580f0153747710adcdffed758915f' THEN
    RAISE EXCEPTION 'dash_odv1_debates_runtime pre-check failed: expected 7df580f0153747710adcdffed758915f, got %', COALESCE(v_debates_md5, '<null>');
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM information_schema.columns
     WHERE table_schema = 'public'
       AND table_name = 'debate_checkpoints'
       AND column_name = 'runtime_sec'
  ) INTO v_has_col;
  IF v_has_col THEN
    RAISE EXCEPTION 'debate_checkpoints.runtime_sec pre-check failed: column already exists';
  END IF;
END;
$guard$;

-- 2. Add inline integer column `runtime_sec` to `public.debate_checkpoints`.
ALTER TABLE public.debate_checkpoints
  ADD COLUMN runtime_sec integer;

-- 3. Create safe runtime calculator matching `computeDebateRuntimeSec` in `stages_persist.ts`
--    (handles non-object `stage_times`, excludes `PERSIST_AND_DRIVE`, handles missing `cp.created_at`
--    and zero-finished-stage fallbacks [`N3-9`], and traps malformed timestamps without throwing [`N5-9`]).
CREATE OR REPLACE FUNCTION public.odv1_compute_checkpoint_runtime_sec(
  p_checkpoint jsonb,
  p_created_at timestamptz,
  p_updated_at timestamptz
)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cp_start timestamptz := NULL;
  v_min_stage_start timestamptz := NULL;
  v_max_fin timestamptz := NULL;
  v_sum_ms double precision := 0;
  v_stage_key text;
  v_stage_val jsonb;
  v_ts timestamptz;
  v_el double precision;
  v_start timestamptz;
BEGIN
  IF p_checkpoint IS NOT NULL AND jsonb_typeof(p_checkpoint) = 'object' THEN
    IF nullif(p_checkpoint->>'created_at', '') IS NOT NULL THEN
      BEGIN
        v_cp_start := (p_checkpoint->>'created_at')::timestamptz;
      EXCEPTION WHEN others THEN
        v_cp_start := NULL;
      END;
    END IF;

    IF jsonb_typeof(p_checkpoint->'stage_times') = 'object' THEN
      FOR v_stage_key, v_stage_val IN
        SELECT key, value FROM jsonb_each(p_checkpoint->'stage_times')
      LOOP
        IF v_stage_key = 'PERSIST_AND_DRIVE' OR jsonb_typeof(v_stage_val) <> 'object' THEN
          CONTINUE;
        END IF;

        IF v_cp_start IS NULL AND nullif(v_stage_val->>'started_at', '') IS NOT NULL THEN
          BEGIN
            v_ts := (v_stage_val->>'started_at')::timestamptz;
            IF v_min_stage_start IS NULL OR v_ts < v_min_stage_start THEN
              v_min_stage_start := v_ts;
            END IF;
          EXCEPTION WHEN others THEN
            NULL;
          END;
        END IF;

        IF nullif(v_stage_val->>'finished_at', '') IS NOT NULL THEN
          BEGIN
            v_ts := (v_stage_val->>'finished_at')::timestamptz;
            IF v_max_fin IS NULL OR v_ts > v_max_fin THEN
              v_max_fin := v_ts;
            END IF;
          EXCEPTION WHEN others THEN
            NULL;
          END;
        END IF;

        IF nullif(v_stage_val->>'elapsed_ms', '') IS NOT NULL THEN
          BEGIN
            v_el := (v_stage_val->>'elapsed_ms')::double precision;
            IF v_el > 0 AND v_el < 'Infinity'::double precision AND v_el <> 'NaN'::double precision THEN
              v_sum_ms := v_sum_ms + v_el;
            END IF;
          EXCEPTION WHEN others THEN
            NULL;
          END;
        END IF;
      END LOOP;
    END IF;
  END IF;

  v_start := COALESCE(v_cp_start, v_min_stage_start, p_created_at);

  IF v_max_fin IS NOT NULL THEN
    IF v_start IS NOT NULL AND v_max_fin > v_start THEN
      RETURN floor(extract(epoch from (v_max_fin - v_start)))::int;
    END IF;
    RETURN GREATEST(0, floor(v_sum_ms / 1000.0)::int);
  END IF;

  IF v_sum_ms > 0 THEN
    RETURN floor(v_sum_ms / 1000.0)::int;
  END IF;

  IF v_start IS NOT NULL AND p_updated_at IS NOT NULL AND p_updated_at > v_start THEN
    RETURN floor(extract(epoch from (p_updated_at - v_start)))::int;
  END IF;

  RETURN 0;
END;
$function$;

-- 4. Maintain `debate_checkpoints.runtime_sec` automatically on every checkpoint write (in-memory NEW.checkpoint, 0 TOAST reads).
CREATE OR REPLACE FUNCTION public.odv1_trg_checkpoint_runtime_sec()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.runtime_sec := public.odv1_compute_checkpoint_runtime_sec(
    NEW.checkpoint,
    NEW.created_at,
    NEW.updated_at
  );
  RETURN NEW;
END;
$function$;

DROP TRIGGER IF EXISTS trg_debate_checkpoints_runtime_sec ON public.debate_checkpoints;
CREATE TRIGGER trg_debate_checkpoints_runtime_sec
  BEFORE INSERT OR UPDATE OF checkpoint, created_at, updated_at
  ON public.debate_checkpoints
  FOR EACH ROW
  EXECUTE FUNCTION public.odv1_trg_checkpoint_runtime_sec();

-- 5. One-time backfill for all historical checkpoints (does not touch `updated_at` or re-fire trigger).
UPDATE public.debate_checkpoints
   SET runtime_sec = public.odv1_compute_checkpoint_runtime_sec(checkpoint, created_at, updated_at)
 WHERE runtime_sec IS NULL;

-- 6. Apply updated `public.dash_odv1_by_id(uuid)` (reads inline `dc.runtime_sec`; 0 checkpoint TOAST reads).
CREATE OR REPLACE FUNCTION public.dash_odv1_by_id(p_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select to_jsonb(x) from (
    select id, topic, created_at, run_token,
           defender_engine, defender_profile, defender_model,
           challenger_engine, challenger_profile, challenger_model,
           claude_r1 as def_r1, engine_r1 as cha_r1, claude_r2 as def_r2, engine_r2 as cha_r2,
           engine_r3 as def_r3, challenger_r3 as cha_r3, defender_r4 as def_r4, challenger_r4 as cha_r4,
           synthesis, independent_verdict_raw, judge_model, framework_verdict, outcome, panel_verdict, panel_split,
           judged_by, defense_standing, challenge_standing, conceded_links, challenger_conceded_links,
           review_notes,
           (select coalesce(dc.runtime_sec, greatest(0, floor(extract(epoch from (dc.updated_at - dc.created_at))))::int) from debate_checkpoints dc where dc.run_token = debate_results.run_token limit 1) as runtime_sec,
           case when (defender_engine='mimo' and defender_model like '%/%')
                  or (challenger_engine='mimo' and challenger_model like '%/%')
                then 'MiMo ran through OpenRouter (mis-routed)' end as note,
           dash_odv1_judges(id) as judges
    from debate_results where id=p_id and variant='ORACLE_DEBATE_V1') x;
$function$;

-- 7. Apply updated `public.dash_odv1_debates()` (1 line changed vs live 7df580f0; reads inline `dc.runtime_sec`; 0 TOAST reads).
CREATE OR REPLACE FUNCTION public.dash_odv1_debates()
 RETURNS jsonb
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc), '[]'::jsonb) from (
    select r.id, r.topic, r.created_at, r.run_token,
           r.defender_engine, r.defender_profile, r.defender_model,
           r.challenger_engine, r.challenger_profile, r.challenger_model,
           r.outcome, r.panel_verdict, r.panel_split, r.framework_verdict,
           r.defense_standing, r.challenge_standing, r.conceded_links, r.challenger_conceded_links,
           r.review_notes,
           (select coalesce(dc.runtime_sec, greatest(0, floor(extract(epoch from (dc.updated_at - dc.created_at))))::int) from debate_checkpoints dc where dc.run_token = r.run_token limit 1) as runtime_sec,
           case when (r.defender_engine='mimo' and r.defender_model like '%/%')
                  or (r.challenger_engine='mimo' and r.challenger_model like '%/%')
                then 'MiMo ran through OpenRouter (mis-routed)' end as note,
           (select coalesce(jsonb_agg(jsonb_build_object('seat', j.judge_seat, 'model', j.judge_api_model, 'verdict', j.verdict_tag,
                      'defense_standing', j.defense_standing, 'conceded_links', j.conceded_links,
                      'challenge_standing', j.challenge_standing, 'challenger_conceded_links', j.challenger_conceded_links)
                    order by array_position(array['chatgpt','sol','sol62','haiku','gemini','hydrogen','neon'/* ASK 623 */,'spark','qwen4max','argon','sonnet'], j.judge_seat)), '[]'::jsonb)
              from debate_judgments j where j.debate_id = r.id) as judges
    from debate_results r where r.variant='ORACLE_DEBATE_V1'
    order by r.created_at desc limit 40) x;
$function$;

-- 8. Preserve exact ASK 494 A2 grants (postgres, service_role, lab_seat only; zero PUBLIC/anon/authenticated).
REVOKE ALL ON FUNCTION public.odv1_compute_checkpoint_runtime_sec(jsonb, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.odv1_compute_checkpoint_runtime_sec(jsonb, timestamptz, timestamptz) TO postgres, service_role, lab_seat;
REVOKE ALL ON FUNCTION public.odv1_trg_checkpoint_runtime_sec() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.odv1_trg_checkpoint_runtime_sec() TO postgres, service_role, lab_seat;
REVOKE ALL ON FUNCTION public.dash_odv1_by_id(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_odv1_by_id(uuid) TO postgres, service_role, lab_seat;
REVOKE ALL ON FUNCTION public.dash_odv1_debates() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.dash_odv1_debates() TO postgres, service_role, lab_seat;

-- 9. Post-apply verification & audit log.
DO $verify$
DECLARE
  v_by_id_md5 text;
  v_debates_md5 text;
  v_null_rows int;
  v_has_trig boolean;
BEGIN
  SELECT md5(prosrc) INTO v_by_id_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_by_id'
     AND oid::regprocedure::text = 'dash_odv1_by_id(uuid)';
  IF v_by_id_md5 IS DISTINCT FROM '710dae93ec9a7c852765be35ab3902b5' THEN
    RAISE EXCEPTION 'dash_odv1_by_id_runtime post-check failed: expected 710dae93ec9a7c852765be35ab3902b5, got %', COALESCE(v_by_id_md5, '<null>');
  END IF;

  SELECT md5(prosrc) INTO v_debates_md5
    FROM pg_proc
   WHERE pronamespace = 'public'::regnamespace
     AND proname = 'dash_odv1_debates'
     AND oid::regprocedure::text = 'dash_odv1_debates()';
  IF v_debates_md5 IS DISTINCT FROM '5a69ca7727b5201d123ea5431c27c788' THEN
    RAISE EXCEPTION 'dash_odv1_debates_runtime post-check failed: expected 5a69ca7727b5201d123ea5431c27c788, got %', COALESCE(v_debates_md5, '<null>');
  END IF;

  SELECT count(*) INTO v_null_rows
    FROM public.debate_checkpoints
   WHERE runtime_sec IS NULL;
  IF v_null_rows <> 0 THEN
    RAISE EXCEPTION 'debate_checkpoints.runtime_sec backfill post-check failed: % null rows remain', v_null_rows;
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
     WHERE n.nspname = 'public'
       AND c.relname = 'debate_checkpoints'
       AND t.tgname = 'trg_debate_checkpoints_runtime_sec'
       AND NOT t.tgisinternal
  ) INTO v_has_trig;
  IF NOT v_has_trig THEN
    RAISE EXCEPTION 'trg_debate_checkpoints_runtime_sec post-check failed: trigger missing';
  END IF;

  PERFORM log_audit_event(
    'DASHBOARD ODV1 RUNTIME SQL APPLY (HF9 REV 3) -- debate_checkpoints.runtime_sec + dash_odv1_by_id + dash_odv1_debates',
    'Added inline debate_checkpoints.runtime_sec integer column + BEFORE trigger + backfill and aligned dash_odv1_by_id(uuid) (6e2edd0c48d80a110996ef412db75489 -> ' || v_by_id_md5 || ') and dash_odv1_debates() (7df580f0153747710adcdffed758915f -> ' || v_debates_md5 || ') with zero checkpoint TOAST reads (F1-9r2) and safe timestamp parsing (N3-9, N5-9); exact ASK 494 A2 grants preserved.',
    'Anti_Neon_C1',
    truth_today()
  );
END;
$verify$;

COMMIT;
