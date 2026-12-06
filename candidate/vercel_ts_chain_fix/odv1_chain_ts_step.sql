-- Vercel Fluid Compute Auto-Chain Relay via Supabase pg_net (v0.9.3)
-- Eliminates Vercel HTTP 508 LOOP_DETECTED (5-hop self-fetch limit) by firing every next stage
-- from Supabase pg_net (hop count = 0) with idempotent checkpoint guard and Vault x-odv1-key.
-- OFFLINE CANDIDATE SCRIPT: do NOT execute live without Section 29 PASS and operator authorization.

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

CREATE OR REPLACE FUNCTION public.odv1_chain_ts_step(p_run_token text, p_expected_stage text)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_tok text := btrim(coalesce(p_run_token, ''));
  v_stage text := btrim(coalesce(p_expected_stage, ''));
  v_token text;
  v_req bigint;
BEGIN
  IF v_tok = '' OR v_stage = '' THEN
    RAISE EXCEPTION 'odv1_chain_ts_step: p_run_token and p_expected_stage are required';
  END IF;

  -- Idempotent guard: only fire next stage if checkpoint is still running at p_expected_stage
  IF NOT EXISTS (
    SELECT 1
    FROM public.debate_checkpoints c
    WHERE c.run_token = v_tok
      AND c.status = 'running'
      AND c.stage_cursor = v_stage
  ) THEN
    RETURN 0;
  END IF;

  SELECT decrypted_secret INTO v_token
  FROM vault.decrypted_secrets
  WHERE name = 'ts_engine_auth_token';

  IF v_token IS NULL OR length(btrim(v_token)) < 32 THEN
    RAISE EXCEPTION 'odv1_chain_ts_step: Vault secret ts_engine_auth_token is missing';
  END IF;

  SELECT net.http_post(
    url := 'https://truth-app-dashboard.vercel.app/api/debate/step',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-odv1-key', btrim(v_token)
    ),
    body := jsonb_build_object(
      'run_token', v_tok,
      'expected_stage', v_stage,
      'auto_chain', true,
      'async', true
    ),
    timeout_milliseconds := 15000
  ) INTO v_req;

  RETURN v_req;
END;
$function$;

REVOKE ALL ON FUNCTION public.odv1_chain_ts_step(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.odv1_chain_ts_step(text, text) TO postgres, service_role, lab_seat;

COMMIT;
