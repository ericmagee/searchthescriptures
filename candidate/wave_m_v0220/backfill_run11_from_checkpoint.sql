-- Wave M Part A (BUG-TS11-RESUME-PERSIST / WALL-15067 P3):
-- Strictly offline guarded backfill SQL for TS Run 11 (ODV1-mxgqesrl-7066c3pu,
-- debate_results.id = daf1d925-6df5-4ac0-92b4-0c02b28e8265), whose resumed EARLY_SAVE hit
-- the pre-Wave-M ON CONFLICT DO NOTHING branch in record_debate_row and left the earlier
-- SALVAGE row with empty challenger_r3, defender_r4, challenger_r4, synthesis,
-- data_class = 'contested', and quarantine_reason = 'SALVAGE:...'.
--
-- Strictly offline staged SQL migration draft (NOT executed live).
-- Operational Doc v152 section 20 & section 30: requires explicit operator approval and
-- two-team Wave M validation PASS before execution against production Postgres.

BEGIN;
SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- Pre-flight prior-state check (operational_doc section 30)
DO $$
DECLARE
  v_dr_ok boolean;
  v_cp_ok boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
      FROM public.debate_results
     WHERE id = 'daf1d925-6df5-4ac0-92b4-0c02b28e8265'::uuid
       AND run_token = 'ODV1-mxgqesrl-7066c3pu'
       AND left(COALESCE(quarantine_reason, ''), 8) = 'SALVAGE:'
       AND length(COALESCE(challenger_r3, '')) = 0
  ) INTO v_dr_ok;

  IF NOT v_dr_ok THEN
    RAISE EXCEPTION 'Run 11 backfill pre-flight failed: debate_results row daf1d925-6df5-4ac0-92b4-0c02b28e8265 is not in expected SALVAGE state with empty challenger_r3';
  END IF;

  SELECT EXISTS (
    SELECT 1
      FROM public.debate_checkpoints
     WHERE run_token = 'ODV1-mxgqesrl-7066c3pu'
       AND length(COALESCE(checkpoint->'rounds'->>'DR3', '')) > 0
       AND length(COALESCE(checkpoint->'rounds'->>'CR4', '')) > 0
       AND length(COALESCE(checkpoint->'rounds'->>'DR4', '')) > 0
       AND length(COALESCE(checkpoint->>'synthesis', '')) > 0
  ) INTO v_cp_ok;

  IF NOT v_cp_ok THEN
    RAISE EXCEPTION 'Run 11 backfill pre-flight failed: debate_checkpoints row for ODV1-mxgqesrl-7066c3pu lacks required DR3/CR4/DR4/synthesis payloads';
  END IF;
END $$;

UPDATE public.debate_results AS dr
   SET challenger_r3 = cp.checkpoint->'rounds'->>'DR3',
       defender_r4 = cp.checkpoint->'rounds'->>'CR4',
       challenger_r4 = cp.checkpoint->'rounds'->>'DR4',
       synthesis = cp.checkpoint->>'synthesis',
       citation_check = COALESCE(
         cp.checkpoint->'grounding_full'->'citation_check',
         cp.checkpoint->'grounding_summary',
         dr.citation_check
       ),
       data_class = 'study',
       quarantine_reason = NULL
  FROM public.debate_checkpoints AS cp
 WHERE dr.id = 'daf1d925-6df5-4ac0-92b4-0c02b28e8265'::uuid
   AND dr.run_token = 'ODV1-mxgqesrl-7066c3pu'
   AND cp.run_token = dr.run_token
   AND left(COALESCE(dr.quarantine_reason, ''), 8) = 'SALVAGE:'
   AND length(COALESCE(dr.challenger_r3, '')) = 0;

-- Post-write verification inside the transaction
DO $$
DECLARE
  v_verified boolean;
BEGIN
  SELECT EXISTS (
    SELECT 1
      FROM public.debate_results
     WHERE id = 'daf1d925-6df5-4ac0-92b4-0c02b28e8265'::uuid
       AND run_token = 'ODV1-mxgqesrl-7066c3pu'
       AND data_class = 'study'
       AND quarantine_reason IS NULL
       AND length(COALESCE(challenger_r3, '')) > 0
       AND length(COALESCE(defender_r4, '')) > 0
       AND length(COALESCE(challenger_r4, '')) > 0
       AND length(COALESCE(synthesis, '')) > 0
  ) INTO v_verified;

  IF NOT v_verified THEN
    RAISE EXCEPTION 'Run 11 backfill post-write verification failed for debate_results row daf1d925-6df5-4ac0-92b4-0c02b28e8265';
  END IF;
END $$;

COMMIT;
