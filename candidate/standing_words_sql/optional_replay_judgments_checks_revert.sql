-- OPTIONAL / SQL-EDITOR-ONLY REVERT: restore 3-value standing CHECK constraints on debate_replay_judgments.
-- NOTE: Revert will fail if any existing row in debate_replay_judgments stores 'UNPROVEN'.

SET LOCAL truth.session_id = 'Anti_Neon_C1';

DO $guard$
DECLARE
  v_def_md5 text;
  v_chal_md5 text;
BEGIN
  SELECT md5(pg_get_constraintdef(oid)) INTO v_def_md5
    FROM pg_constraint
   WHERE conrelid = 'public.debate_replay_judgments'::regclass
     AND conname = 'debate_replay_judgments_defense_standing_check';
  IF v_def_md5 IS DISTINCT FROM '671212e2c50b446a1d59eb8f26598070' THEN
    RAISE EXCEPTION 'Replay CHECK revert pre-check failed (defense_standing): expected 671212e2c50b446a1d59eb8f26598070, got %', COALESCE(v_def_md5, '<null>');
  END IF;
  SELECT md5(pg_get_constraintdef(oid)) INTO v_chal_md5
    FROM pg_constraint
   WHERE conrelid = 'public.debate_replay_judgments'::regclass
     AND conname = 'debate_replay_judgments_challenge_standing_check';
  IF v_chal_md5 IS DISTINCT FROM '52237731598a7680c98f365ce4ff5dd1' THEN
    RAISE EXCEPTION 'Replay CHECK revert pre-check failed (challenge_standing): expected 52237731598a7680c98f365ce4ff5dd1, got %', COALESCE(v_chal_md5, '<null>');
  END IF;
END;
$guard$;

ALTER TABLE public.debate_replay_judgments
  DROP CONSTRAINT debate_replay_judgments_defense_standing_check,
  ADD CONSTRAINT debate_replay_judgments_defense_standing_check
    CHECK (defense_standing IN ('SELF-SUPPORTED', 'PROP-DEPENDENT', 'COLLAPSED'));

ALTER TABLE public.debate_replay_judgments
  DROP CONSTRAINT debate_replay_judgments_challenge_standing_check,
  ADD CONSTRAINT debate_replay_judgments_challenge_standing_check
    CHECK (challenge_standing IN ('SELF-SUPPORTED', 'PROP-DEPENDENT', 'COLLAPSED'));

DO $verify$
DECLARE
  v_def_md5 text;
  v_chal_md5 text;
BEGIN
  SELECT md5(pg_get_constraintdef(oid)) INTO v_def_md5
    FROM pg_constraint
   WHERE conrelid = 'public.debate_replay_judgments'::regclass
     AND conname = 'debate_replay_judgments_defense_standing_check';
  SELECT md5(pg_get_constraintdef(oid)) INTO v_chal_md5
    FROM pg_constraint
   WHERE conrelid = 'public.debate_replay_judgments'::regclass
     AND conname = 'debate_replay_judgments_challenge_standing_check';
  IF v_def_md5 IS DISTINCT FROM '81052b5c72e676e7352c2a0b8d6ae763' OR v_chal_md5 IS DISTINCT FROM '99f0a2a930484e1a52c7273f82392c8d' THEN
    RAISE EXCEPTION 'Replay CHECK revert post-check failed: def=% chal=%', COALESCE(v_def_md5, '<null>'), COALESCE(v_chal_md5, '<null>');
  END IF;
  PERFORM log_audit_event(
    'SYMMETRIC STANDING WORDS OPTIONAL SQL REVERT -- debate_replay_judgments CHECKs',
    'Reverted debate_replay_judgments defense_standing (' || v_def_md5 || ') and challenge_standing (' || v_chal_md5 || ') CHECK constraints to 3-value sets.',
    'Anti_Neon_C1',
    truth_today()
  );
END;
$verify$;
