-- debate-engine-ts v0.13.2: Move glm54 (z-ai/glm-5.4) and glm (z-ai/glm-5.3) off OpenRouter
-- directly to Z.AI (https://api.z.ai/api/paas/v4/chat/completions) with Z.AI implicit Context Caching.
-- Strictly offline staged SQL (DO NOT EXECUTE until debate-engine-ts v0.13.2 is graded PASS,
-- deployed live with Z_ai_API_KEY configured in Vercel production, and operator-approved).

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state assertions (operational_doc section 30 fail-closed)
DO $$
DECLARE
  v_glm54 record;
  v_glm53 record;
BEGIN
  SELECT seat, active, family, provider, api_model, endpoint, max_tokens
    INTO v_glm54
    FROM public.model_config
   WHERE seat = 'glm54';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: model_config row for seat glm54 not found';
  END IF;
  IF v_glm54.provider IS DISTINCT FROM 'openrouter' THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: expected model_config.glm54.provider = openrouter, got %', coalesce(v_glm54.provider, '<null>');
  END IF;
  IF v_glm54.api_model IS DISTINCT FROM 'z-ai/glm-5.4' THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: expected model_config.glm54.api_model = z-ai/glm-5.4, got %', coalesce(v_glm54.api_model, '<null>');
  END IF;
  IF v_glm54.max_tokens IS DISTINCT FROM 943718 THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: expected model_config.glm54.max_tokens = 943718, got %', coalesce(v_glm54.max_tokens::text, '<null>');
  END IF;
  IF v_glm54.active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: expected model_config.glm54.active = true, got %', coalesce(v_glm54.active::text, '<null>');
  END IF;
  IF lower(btrim(coalesce(v_glm54.family, ''))) <> 'zhipu' THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: expected model_config.glm54.family = zhipu, got %', coalesce(v_glm54.family, '<null>');
  END IF;

  SELECT seat, active, family, provider, api_model, endpoint, max_tokens
    INTO v_glm53
    FROM public.model_config
   WHERE seat = 'glm';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: model_config row for seat glm not found';
  END IF;
  IF v_glm53.provider IS DISTINCT FROM 'openrouter' THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: expected model_config.glm.provider = openrouter, got %', coalesce(v_glm53.provider, '<null>');
  END IF;
  IF v_glm53.api_model IS DISTINCT FROM 'z-ai/glm-5.3' THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: expected model_config.glm.api_model = z-ai/glm-5.3, got %', coalesce(v_glm53.api_model, '<null>');
  END IF;
  IF v_glm53.max_tokens IS DISTINCT FROM 131072 THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: expected model_config.glm.max_tokens = 131072, got %', coalesce(v_glm53.max_tokens::text, '<null>');
  END IF;
  IF v_glm53.active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: expected model_config.glm.active = true, got %', coalesce(v_glm53.active::text, '<null>');
  END IF;
END $$;

-- 2. Switch glm54 and glm to direct Z.AI endpoint (preserving api_model, max_tokens, active, family)
UPDATE public.model_config
   SET provider = 'zai',
       endpoint = 'https://api.z.ai/api/paas/v4/chat/completions',
       updated_at = NOW()
 WHERE seat = 'glm54'
   AND provider = 'openrouter'
   AND api_model = 'z-ai/glm-5.4'
   AND max_tokens = 943718;

UPDATE public.model_config
   SET provider = 'zai',
       endpoint = 'https://api.z.ai/api/paas/v4/chat/completions',
       updated_at = NOW()
 WHERE seat = 'glm'
   AND provider = 'openrouter'
   AND api_model = 'z-ai/glm-5.3'
   AND max_tokens = 131072;

-- 3. Upsert direct Z.AI model_prices rows for glm-5.4 and glm-5.3 so record_debate_row_tokens prices direct responses cleanly
INSERT INTO public.model_prices (
  model,
  input_per_m,
  cache_read_per_m,
  cache_write_5m_per_m,
  cache_write_1h_per_m,
  output_per_m,
  source,
  as_of
) VALUES
  (
    'glm-5.4',
    1.4,
    0.26,
    NULL,
    NULL,
    4.4,
    'Z.AI official pricing docs.z.ai 2026-12-07',
    '2026-12-07'
  ),
  (
    'glm-5.3',
    1.4,
    0.26,
    NULL,
    NULL,
    4.4,
    'Z.AI official pricing docs.z.ai 2026-12-07',
    '2026-12-07'
  )
ON CONFLICT (model) DO UPDATE SET
  input_per_m          = EXCLUDED.input_per_m,
  cache_read_per_m     = EXCLUDED.cache_read_per_m,
  cache_write_5m_per_m = EXCLUDED.cache_write_5m_per_m,
  cache_write_1h_per_m = EXCLUDED.cache_write_1h_per_m,
  output_per_m         = EXCLUDED.output_per_m,
  source               = EXCLUDED.source,
  as_of                = EXCLUDED.as_of;

-- 4. Post-write state assertions inside the same transaction
DO $$
DECLARE
  v_glm54 record;
  v_glm53 record;
  v_mp_cnt integer;
BEGIN
  SELECT seat, active, family, provider, api_model, endpoint, max_tokens
    INTO v_glm54
    FROM public.model_config
   WHERE seat = 'glm54';

  IF v_glm54.provider <> 'zai'
     OR v_glm54.endpoint <> 'https://api.z.ai/api/paas/v4/chat/completions'
     OR v_glm54.api_model <> 'z-ai/glm-5.4'
     OR v_glm54.max_tokens <> 943718
     OR v_glm54.active IS DISTINCT FROM true
     OR lower(btrim(coalesce(v_glm54.family, ''))) <> 'zhipu' THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: post-update model_config.glm54 verification failed: %', to_jsonb(v_glm54);
  END IF;

  SELECT seat, active, family, provider, api_model, endpoint, max_tokens
    INTO v_glm53
    FROM public.model_config
   WHERE seat = 'glm';

  IF v_glm53.provider <> 'zai'
     OR v_glm53.endpoint <> 'https://api.z.ai/api/paas/v4/chat/completions'
     OR v_glm53.api_model <> 'z-ai/glm-5.3'
     OR v_glm53.max_tokens <> 131072
     OR v_glm53.active IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: post-update model_config.glm verification failed: %', to_jsonb(v_glm53);
  END IF;

  SELECT count(*)
    INTO v_mp_cnt
    FROM public.model_prices
   WHERE model IN ('glm-5.4', 'glm-5.3')
     AND input_per_m = 1.4
     AND cache_read_per_m = 0.26
     AND output_per_m = 4.4;

  IF v_mp_cnt <> 2 THEN
    RAISE EXCEPTION 'ZAI_DIRECT abort: expected 2 upserted model_prices rows (glm-5.4, glm-5.3), found %', v_mp_cnt;
  END IF;
END $$;

COMMIT;
