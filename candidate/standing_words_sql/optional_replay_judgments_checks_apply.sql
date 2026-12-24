-- OPTIONAL / SQL-EDITOR-ONLY: Symmetric Standing Words (e6abbde07) debate_replay_judgments CHECK constraints
-- Live debate runs write ONLY to debate_judgments and debate_results (which have ZERO standing CHECK
-- constraints). This optional script updates the two dry-regrade CHECK constraints on
-- public.debate_replay_judgments so dry regrades can also store 'UNPROVEN' on either standing column.
--
-- Per operational_doc s4 & Entry 36: DROP CONSTRAINT times out on MCP execute_sql and must be run
-- in the Supabase SQL Editor only if/when dry regrades need to store 'UNPROVEN' in debate_replay_judgments.
-- Each ALTER TABLE drops and re-adds one constraint atomically in a single statement so stopping after
-- any statement leaves every constraint intact.
--
-- Expected prior pg_get_constraintdef MD5:
--   debate_replay_judgments_defense_standing_check   = 81052b5c72e676e7352c2a0b8d6ae763
--   debate_replay_judgments_challenge_standing_check = 99f0a2a930484e1a52c7273f82392c8d
-- Expected new pg_get_constraintdef MD5:
--   debate_replay_judgments_defense_standing_check   = 671212e2c50b446a1d59eb8f26598070
--   debate_replay_judgments_challenge_standing_check = 52237731598a7680c98f365ce4ff5dd1

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state guard (operational_doc s30).
DO $guard$
DECLARE
  v_def_md5 text;
  v_chal_md5 text;
BEGIN
  SELECT md5(pg_get_constraintdef(oid)) INTO v_def_md5
    FROM pg_constraint
   WHERE conrelid = 'public.debate_replay_judgments'::regclass
     AND conname = 'debate_replay_judgments_defense_standing_check';
  IF v_def_md5 IS DISTINCT FROM '81052b5c72e676e7352c2a0b8d6ae763' THEN
    RAISE EXCEPTION 'Replay CHECK pre-check failed (defense_standing): expected 81052b5c72e676e7352c2a0b8d6ae763, got %', COALESCE(v_def_md5, '<null>');
  END IF;
  SELECT md5(pg_get_constraintdef(oid)) INTO v_chal_md5
    FROM pg_constraint
   WHERE conrelid = 'public.debate_replay_judgments'::regclass
     AND conname = 'debate_replay_judgments_challenge_standing_check';
  IF v_chal_md5 IS DISTINCT FROM '99f0a2a930484e1a52c7273f82392c8d' THEN
    RAISE EXCEPTION 'Replay CHECK pre-check failed (challenge_standing): expected 99f0a2a930484e1a52c7273f82392c8d, got %', COALESCE(v_chal_md5, '<null>');
  END IF;
END;
$guard$;

-- 2. Atomic single-statement replacement for each CHECK constraint.
ALTER TABLE public.debate_replay_judgments
  DROP CONSTRAINT debate_replay_judgments_defense_standing_check,
  ADD CONSTRAINT debate_replay_judgments_defense_standing_check
    CHECK (defense_standing IN ('SELF-SUPPORTED', 'PROP-DEPENDENT', 'COLLAPSED', 'UNPROVEN'));

ALTER TABLE public.debate_replay_judgments
  DROP CONSTRAINT debate_replay_judgments_challenge_standing_check,
  ADD CONSTRAINT debate_replay_judgments_challenge_standing_check
    CHECK (challenge_standing IN ('SELF-SUPPORTED', 'PROP-DEPENDENT', 'COLLAPSED', 'UNPROVEN'));

-- 3. Post-apply verification & audit log.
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
  IF v_def_md5 IS DISTINCT FROM '671212e2c50b446a1d59eb8f26598070' OR v_chal_md5 IS DISTINCT FROM '52237731598a7680c98f365ce4ff5dd1' THEN
    RAISE EXCEPTION 'Replay CHECK post-check failed: def=% chal=%', COALESCE(v_def_md5, '<null>'), COALESCE(v_chal_md5, '<null>');
  END IF;
  PERFORM log_audit_event(
    'SYMMETRIC STANDING WORDS OPTIONAL SQL APPLY -- debate_replay_judgments CHECKs',
    'Added UNPROVEN to debate_replay_judgments defense_standing (' || v_def_md5 || ') and challenge_standing (' || v_chal_md5 || ') CHECK constraints.',
    'Anti_Neon_C1',
    truth_today()
  );
END;
$verify$;
