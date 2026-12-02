-- REVISION 22A (REV22A-GOOGLE-CONTINUATION) Companion Database Update
-- STAGED LOCAL SQL ONLY - ZERO LIVE EXECUTION UNTIL GRADER PASS AND OPERATOR APPROVAL.
-- Raises model_config.max_tokens for seat 'neon' from 64000 to 131072 so Google Gemini 4 Neon
-- runs with a 131072 budget alongside hydrogen and triggers Google long-decode continuationToken cleanly.
-- Leaves reasoning/thinking settings untouched (engine_manual 04.0 NO REASONING FIELD).

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- Prior-state assertion (operational_doc v151 §30 fail-closed)
DO $$
DECLARE v_mc record;
BEGIN
  SELECT seat, active, role, family, provider, api_model, max_tokens
    INTO v_mc
    FROM public.model_config
   WHERE seat = 'neon';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REV22A SQL abort: model_config row for seat neon not found';
  END IF;
  IF v_mc.max_tokens IS DISTINCT FROM 64000 THEN
    RAISE EXCEPTION 'REV22A SQL abort: expected model_config.neon.max_tokens = 64000, got %', v_mc.max_tokens;
  END IF;
  IF NOT v_mc.active OR v_mc.role <> 'engine' OR lower(btrim(coalesce(v_mc.family, ''))) <> 'google' THEN
    RAISE EXCEPTION 'REV22A SQL abort: unexpected neon row state active=% role=% family=%',
      v_mc.active, v_mc.role, v_mc.family;
  END IF;
END $$;

UPDATE public.model_config
   SET max_tokens = 131072,
       updated_at = now()
 WHERE seat = 'neon'
   AND max_tokens = 64000;

-- Post-update assertion (fail-closed)
DO $$
DECLARE v_mt int;
BEGIN
  SELECT max_tokens
    INTO v_mt
    FROM public.model_config
   WHERE seat = 'neon';

  IF v_mt IS DISTINCT FROM 131072 THEN
    RAISE EXCEPTION 'REV22A SQL post-check failed: expected model_config.neon.max_tokens = 131072, got %', v_mt;
  END IF;
END $$;

COMMIT;
