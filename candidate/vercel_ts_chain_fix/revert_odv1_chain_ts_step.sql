-- 1-Step Rollback for public.odv1_chain_ts_step(text, text) (v0.9.3)
-- OFFLINE REVERT SCRIPT: execute only if rolling back the pg_net auto-chain relay function.

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

DROP FUNCTION IF EXISTS public.odv1_chain_ts_step(text, text);

COMMIT;
