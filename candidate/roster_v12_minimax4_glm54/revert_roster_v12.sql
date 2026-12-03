-- Revert Roster v12 -> v11 (restores gemini on panel, removes minimax4 & glm54)
SET LOCAL truth.session_id = 'Anti_Neon_C1';

DO $$
DECLARE
  v_panel text[] := ARRAY['grok','qwen4max','hydrogen','gemini'];
  v_alt   text[] := ARRAY['sol','sol62','chatgpt','spark','neon','argon','opus','sonnet'];
  v_before jsonb;
  v_after jsonb;
  i int;
BEGIN
  v_before := odv1_judge_order_lists();
  LOCK TABLE odv1_judge_order IN EXCLUSIVE MODE;
  DELETE FROM odv1_judge_order WHERE true;
  FOR i IN 1 .. cardinality(v_panel) LOOP
    INSERT INTO odv1_judge_order (seat, list, ord) VALUES (v_panel[i], 'panel', i);
  END LOOP;
  FOR i IN 1 .. cardinality(v_alt) LOOP
    INSERT INTO odv1_judge_order (seat, list, ord) VALUES (v_alt[i], 'alternate', i);
  END LOOP;
  v_after := odv1_judge_order_lists();
  INSERT INTO odv1_judge_order_log (saved_by, before, after)
  VALUES ('Anti_Neon_C1 (revert roster v12 -> v11)', v_before, v_after);
END $$;

DELETE FROM public.model_config WHERE seat IN ('minimax4', 'glm54');
DELETE FROM public.model_prices WHERE model IN ('minimax/minimax-m4', 'z-ai/glm-5.4');
