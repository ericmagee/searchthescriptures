-- ASK Oracle Schema Migration (WALL-12927 + ask_oracle_* namespace isolation)
-- Idempotent migration:
-- 1. Renames public.oracle_queries -> public.ask_oracle_queries in place (preserving 305 historical rows & RLS policies)
-- 2. Adds 6 per-model & per-pass tracking columns to public.ask_oracle_queries
-- 3. Creates public.ask_oracle_models (27 verified models) with RLS enabled
-- 4. Creates gated RPC public.ask_oracle_list_models(p_pass text) for tester/operator dropdown access

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'oracle_queries'
  ) AND NOT EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'ask_oracle_queries'
  ) THEN
    ALTER TABLE public.oracle_queries RENAME TO ask_oracle_queries;
  END IF;
END $$;

ALTER TABLE public.ask_oracle_queries
  ADD COLUMN IF NOT EXISTS model_key text,
  ADD COLUMN IF NOT EXISTS model_fallback boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS effort_pass1 text,
  ADD COLUMN IF NOT EXISTS effort_retry text,
  ADD COLUMN IF NOT EXISTS resolved_pass1 text,
  ADD COLUMN IF NOT EXISTS resolved_retry text;

CREATE INDEX IF NOT EXISTS idx_ask_oracle_queries_model_key_created
  ON public.ask_oracle_queries (model_key, created_at DESC);

CREATE TABLE IF NOT EXISTS public.ask_oracle_models (
  model_key text PRIMARY KEY,
  label text NOT NULL,
  api_model text NOT NULL,
  provider text NOT NULL CHECK (provider IN ('anthropic', 'google', 'meta', 'xai', 'qwen', 'openai', 'openrouter', 'deepseek', 'xiaomi')),
  endpoint text NOT NULL,
  max_tokens integer NOT NULL CHECK (max_tokens > 0),
  cap_source text NOT NULL,
  effort text NOT NULL CHECK (effort IN ('default', 'medium', 'low', 'none')),
  effort_param text NOT NULL CHECK (effort_param IN ('output_config.effort', 'reasoning_effort', 'reasoning.effort', 'none')),
  caching text NOT NULL CHECK (caching IN ('anthropic_cache_control', 'openai_prompt_cache', 'meta_prompt_cache', 'grok_conv_id', 'openrouter_cache_control', 'prefix_only', 'none')),
  is_default boolean NOT NULL DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL UNIQUE,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_ask_oracle_models_single_default
  ON public.ask_oracle_models (is_default)
  WHERE is_default = true;

ALTER TABLE public.ask_oracle_models ENABLE ROW LEVEL SECURITY;

INSERT INTO public.ask_oracle_models (
  model_key, label, api_model, provider, endpoint, max_tokens, cap_source,
  effort, effort_param, caching, is_default, active, sort_order, notes
) VALUES
  (
    'fable_5_2_default', 'Fable 5.2 (default)', 'claude-fable-5-2', 'anthropic',
    'https://api.anthropic.com/v1/messages', 128000,
    'Anthropic API docs (claude.com) / OpenRouter models API 2026-12-06 (max_out=128000)',
    'default', 'output_config.effort', 'anthropic_cache_control', false, true, 1,
    'Anthropic direct; dot-to-hyphen wire id from anthropic/claude-fable-5.2; 1h ephemeral system cache_control'
  ),
  (
    'opus_5_5_default', 'Opus 5.5 (default)', 'claude-opus-5-5', 'anthropic',
    'https://api.anthropic.com/v1/messages', 128000,
    'Anthropic API docs (claude.com) / OpenRouter models API 2026-12-06 (max_out=128000)',
    'default', 'output_config.effort', 'anthropic_cache_control', false, true, 2,
    'Anthropic direct (model_config seat opus: anthropic/claude-opus-5.5); 1h ephemeral cache_control'
  ),
  (
    'sonnet_5_5_default', 'Sonnet 5.5 (default)', 'claude-sonnet-5-5', 'anthropic',
    'https://api.anthropic.com/v1/messages', 128000,
    'Anthropic API docs (claude.com) / OpenRouter models API 2026-12-06 (max_out=128000)',
    'default', 'output_config.effort', 'anthropic_cache_control', false, true, 3,
    'Anthropic direct (model_config seat sonnet: anthropic/claude-sonnet-5.5); 1h ephemeral cache_control'
  ),
  (
    'haiku_5_5_default', 'Haiku 5.5 (default)', 'claude-haiku-5-5', 'anthropic',
    'https://api.anthropic.com/v1/messages', 128000,
    'Anthropic API docs (claude.com) / OpenRouter models API 2026-12-06 (max_out=128000)',
    'default', 'output_config.effort', 'anthropic_cache_control', false, true, 4,
    'Anthropic direct (routed direct with other Anthropic rows per WALL-12927 section 5); provider default effort'
  ),
  (
    'haiku_5_5_medium', 'Haiku 5.5 (medium)', 'claude-haiku-5-5', 'anthropic',
    'https://api.anthropic.com/v1/messages', 128000,
    'Anthropic API docs (claude.com) / OpenRouter models API 2026-12-06 (max_out=128000)',
    'medium', 'output_config.effort', 'anthropic_cache_control', false, true, 5,
    'Anthropic direct; output_config.effort=medium on both pass 1 and retry'
  ),
  (
    'haiku_5_5_low', 'Haiku 5.5 (low)', 'claude-haiku-5-5', 'anthropic',
    'https://api.anthropic.com/v1/messages', 128000,
    'Anthropic API docs (claude.com) / OpenRouter models API 2026-12-06 (max_out=128000)',
    'low', 'output_config.effort', 'anthropic_cache_control', false, true, 6,
    'Anthropic direct; output_config.effort=low on both pass 1 and retry'
  ),
  (
    'gemini_4_neon_default', 'Gemini 4 Neon (default)', 'gemini-4-neon', 'google',
    'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent', 65536,
    'Google Gemini API docs (synchronous maxOutputTokens=65536; 4-hop CONTINUATION supported)',
    'none', 'none', 'prefix_only', false, true, 7,
    'Google direct (model_config seat neon: google/gemini-4-neon); no reasoning setting; cachedContentTokenCount read'
  ),
  (
    'gemini_4_hydrogen_default', 'Gemini 4 Hydrogen (default)', 'gemini-4-hydrogen', 'google',
    'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent', 65536,
    'Google Gemini API docs (synchronous maxOutputTokens=65536; 4-hop CONTINUATION supported)',
    'default', 'none', 'prefix_only', false, true, 8,
    'Google direct (model_config seat hydrogen: google/gemini-4-hydrogen); cachedContentTokenCount read'
  ),
  (
    'gemini_3_8_flash_default', 'Gemini 3.8 Flash (default)', 'gemini-3.8-flash', 'google',
    'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent', 65536,
    'Google Gemini API docs / OpenRouter models API 2026-12-06 (maxOutputTokens=65536)',
    'default', 'none', 'prefix_only', false, true, 9,
    'Google direct (model_config seat gemini: google/gemini-3.8-flash); cachedContentTokenCount read'
  ),
  (
    'muse_spark_1_3_default', 'Muse Spark 1.3 (default)', 'muse-spark-1.3', 'meta',
    'https://api.meta.ai/v1/chat/completions', 128000,
    'Meta API docs (standard 128000 output cap; debate-engine-ts REV41-META-CACHE)',
    'default', 'none', 'meta_prompt_cache', false, true, 10,
    'Meta direct (model_config seat spark: meta/muse-spark-1.3); prompt_cache_key + 24h retention'
  ),
  (
    'grok_4_7_default', 'Grok 4.7 (default)', 'grok-4.7', 'xai',
    'https://api.x.ai/v1/chat/completions', 131072,
    'xAI API docs (500k context, no hard output cap; 131072 safe cap below context minus prompt)',
    'default', 'none', 'grok_conv_id', false, true, 11,
    'xAI direct (model_config seat grok: x-ai/grok-4.7); x-grok-conv-id cache routing header'
  ),
  (
    'qwen_4_max_default', 'Qwen 4 Max (default)', 'qwen4-max', 'qwen',
    'https://token-plan.ap-southeast-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions', 131072,
    'Alibaba Cloud / model_config.qwen4max / OpenRouter models API 2026-12-06 (max_out=131072)',
    'default', 'none', 'prefix_only', false, true, 12,
    'Qwen direct Alibaba compatible-mode (model_config seat qwen4max: qwen/qwen4-max)'
  ),
  (
    'gpt_6_2_sol_default', 'GPT 6.2 Sol (default)', 'gpt-6.2-sol', 'openai',
    'https://api.openai.com/v1/chat/completions', 128000,
    'OpenAI API docs / OpenRouter models API 2026-12-06 (max_completion_tokens=128000)',
    'default', 'reasoning_effort', 'openai_prompt_cache', false, true, 13,
    'OpenAI direct (model_config seat sol62: openai/gpt-6.2-sol); max_completion_tokens; omit temperature; 24h prompt cache'
  ),
  (
    'gpt_6_1_sol_default', 'GPT 6.1 Sol (default)', 'gpt-6.1-sol', 'openai',
    'https://api.openai.com/v1/chat/completions', 128000,
    'OpenAI API docs / OpenRouter models API 2026-12-06 (max_completion_tokens=128000)',
    'default', 'reasoning_effort', 'openai_prompt_cache', false, true, 14,
    'OpenAI direct (model_config seat sol: openai/gpt-6.1-sol); max_completion_tokens; omit temperature; 24h prompt cache'
  ),
  (
    'gpt_6_1_terra_default', 'GPT 6.1 Terra (default)', 'gpt-6.1-terra', 'openai',
    'https://api.openai.com/v1/chat/completions', 128000,
    'OpenAI API docs / OpenRouter models API 2026-12-06 (max_completion_tokens=128000)',
    'default', 'reasoning_effort', 'openai_prompt_cache', false, true, 15,
    'OpenAI direct (model_config seat chatgpt: openai/gpt-6.1-terra); max_completion_tokens; omit temperature; 24h prompt cache'
  ),
  (
    'gpt_6_1_terra_medium', 'GPT 6.1 Terra (medium)', 'gpt-6.1-terra', 'openai',
    'https://api.openai.com/v1/chat/completions', 128000,
    'OpenAI API docs / OpenRouter models API 2026-12-06 (max_completion_tokens=128000)',
    'medium', 'reasoning_effort', 'openai_prompt_cache', false, true, 16,
    'OpenAI direct; reasoning_effort=medium on pass 1 and retry'
  ),
  (
    'gpt_6_1_terra_low', 'GPT 6.1 Terra (low)', 'gpt-6.1-terra', 'openai',
    'https://api.openai.com/v1/chat/completions', 128000,
    'OpenAI API docs / OpenRouter models API 2026-12-06 (max_completion_tokens=128000)',
    'low', 'reasoning_effort', 'openai_prompt_cache', false, true, 17,
    'OpenAI direct; reasoning_effort=low on pass 1 and retry'
  ),
  (
    'gpt_6_luna_default', 'GPT-6 Luna (default)', 'gpt-6-luna', 'openai',
    'https://api.openai.com/v1/chat/completions', 128000,
    'OpenAI API docs / OpenRouter models API 2026-12-06 (max_completion_tokens=128000)',
    'default', 'reasoning_effort', 'openai_prompt_cache', false, true, 18,
    'OpenAI direct (model_config seat luna: openai/gpt-6-luna); max_completion_tokens; omit temperature; 24h prompt cache'
  ),
  (
    'gpt_6_luna_medium', 'GPT-6 Luna (medium)', 'gpt-6-luna', 'openai',
    'https://api.openai.com/v1/chat/completions', 128000,
    'OpenAI API docs / OpenRouter models API 2026-12-06 (max_completion_tokens=128000)',
    'medium', 'reasoning_effort', 'openai_prompt_cache', false, true, 19,
    'OpenAI direct; reasoning_effort=medium on pass 1 and retry'
  ),
  (
    'gpt_6_luna_low', 'GPT-6 Luna (low)', 'gpt-6-luna', 'openai',
    'https://api.openai.com/v1/chat/completions', 128000,
    'OpenAI API docs / OpenRouter models API 2026-12-06 (max_completion_tokens=128000)',
    'low', 'reasoning_effort', 'openai_prompt_cache', false, true, 20,
    'OpenAI direct; reasoning_effort=low on pass 1 and retry'
  ),
  (
    'glm_5_3_default', 'GLM 5.3 (default)', 'z-ai/glm-5.3', 'openrouter',
    'https://openrouter.ai/api/v1/chat/completions', 131072,
    'model_config.glm (131072) / OpenRouter models API 2026-12-06 (z-ai provider pinned)',
    'default', 'reasoning.effort', 'prefix_only', false, true, 21,
    'OpenRouter (model_config seat glm); provider pinned order=[z-ai], allow_fallbacks=false'
  ),
  (
    'glm_5_3_flashx_legal_default', 'GLM-5.3-FlashX-Legal (default)', 'z-ai/glm-5.3-flashx-legal', 'openrouter',
    'https://openrouter.ai/api/v1/chat/completions', 131072,
    'OpenRouter live models API 2026-12-06 (top_provider.max_completion_tokens=131072)',
    'default', 'reasoning.effort', 'prefix_only', false, true, 22,
    'OpenRouter (model_config seat glm_legal); provider pinned order=[z-ai], allow_fallbacks=false'
  ),
  (
    'deepseek_v4_1_flash_default', 'Deepseek-v4.1-flash (default)', 'deepseek-flash', 'deepseek',
    'https://api.deepseek.com/v1/chat/completions', 65536,
    'DeepSeek API docs (deepseek-flash thinking mode 64K / 65536; direct route matching debate-engine-ts)',
    'default', 'reasoning_effort', 'prefix_only', true, true, 23,
    'Default row. Direct to api.deepseek.com (model_config seat deepseek_debate) for native prompt_cache_hit_tokens and lower latency'
  ),
  (
    'deepseek_v4_1_flash_low', 'Deepseek-v4.1-flash (low)', 'deepseek-flash', 'deepseek',
    'https://api.deepseek.com/v1/chat/completions', 65536,
    'DeepSeek API docs (deepseek-flash thinking mode 64K / 65536; direct route matching debate-engine-ts)',
    'low', 'reasoning_effort', 'prefix_only', false, true, 24,
    'Direct to api.deepseek.com; reasoning_effort=low on pass 1 and retry'
  ),
  (
    'muse_ember_default', 'Muse Ember (default)', 'meta/muse-ember', 'openrouter',
    'https://openrouter.ai/api/v1/chat/completions', 131072,
    'OpenRouter live models API 2026-12-06 (max_completion_tokens=524288; 131072 request cap)',
    'default', 'none', 'openrouter_cache_control', false, true, 25,
    'OpenRouter (model_config seat ember); ephemeral cache_control on stable system prefix per debate-engine-ts'
  ),
  (
    'ernie_5_5_flash_default', 'ERNIE 5.5 Flash (default)', 'baidu/ernie-5.5-flash-preview:free', 'openrouter',
    'https://openrouter.ai/api/v1/chat/completions', 131072,
    'OpenRouter live models API 2026-12-06 (free preview only, no paid id exists; max_completion_tokens=921600)',
    'default', 'none', 'prefix_only', false, true, 26,
    'OpenRouter (model_config seat ernie); verified no paid ERNIE 5.5 Flash id on OpenRouter 2026-12-06'
  ),
  (
    'mimo_2_6_pro_default', 'Mimo 2.6 Pro (default)', 'mimo-v2.6-pro', 'xiaomi',
    'https://api.xiaomimimo.com/v1/chat/completions', 131072,
    'Xiaomi API docs / OpenRouter models API 2026-12-06 (max_out=131072)',
    'default', 'none', 'prefix_only', false, true, 27,
    'Xiaomi direct (model_config seat mimo: xiaomi/mimo-v2.6-pro); no reasoning field sent'
  )
ON CONFLICT (model_key) DO UPDATE SET
  label = EXCLUDED.label,
  api_model = EXCLUDED.api_model,
  provider = EXCLUDED.provider,
  endpoint = EXCLUDED.endpoint,
  max_tokens = EXCLUDED.max_tokens,
  cap_source = EXCLUDED.cap_source,
  effort = EXCLUDED.effort,
  effort_param = EXCLUDED.effort_param,
  caching = EXCLUDED.caching,
  is_default = EXCLUDED.is_default,
  active = EXCLUDED.active,
  sort_order = EXCLUDED.sort_order,
  notes = EXCLUDED.notes,
  updated_at = now();

CREATE OR REPLACE FUNCTION public.ask_oracle_list_models(p_pass text DEFAULT NULL)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'extensions', 'pg_temp'
AS $$
DECLARE
  v_salt text;
  v_hash text;
  v_authorized boolean := false;
  v_tier text;
  v_models jsonb;
BEGIN
  IF p_pass IS NOT NULL AND length(p_pass) > 0 THEN
    SELECT value INTO v_salt FROM public.dashboard_secrets WHERE key = 'dashboard_pass_salt';
    SELECT value INTO v_hash FROM public.dashboard_secrets WHERE key = 'dashboard_pass_sha';
    IF v_hash IS NOT NULL AND encode(digest(coalesce(p_pass, '') || coalesce(v_salt, ''), 'sha256'), 'hex') = v_hash THEN
      v_authorized := true;
    END IF;
  END IF;

  IF NOT v_authorized AND auth.uid() IS NOT NULL THEN
    SELECT current_tier INTO v_tier FROM public.user_tiers WHERE user_id = auth.uid();
    IF lower(coalesce(v_tier, '')) IN ('admin', 'operator', 'tester') THEN
      v_authorized := true;
    END IF;
  END IF;

  IF NOT v_authorized THEN
    RETURN jsonb_build_object('authorized', false, 'models', '[]'::jsonb);
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'model_key', m.model_key,
        'label', m.label,
        'api_model', m.api_model,
        'provider', m.provider,
        'max_tokens', m.max_tokens,
        'effort', m.effort,
        'caching', m.caching,
        'is_default', m.is_default,
        'sort_order', m.sort_order
      ) ORDER BY m.sort_order
    ),
    '[]'::jsonb
  )
  INTO v_models
  FROM public.ask_oracle_models m
  WHERE m.active = true;

  RETURN jsonb_build_object('authorized', true, 'models', v_models);
END;
$$;

GRANT EXECUTE ON FUNCTION public.ask_oracle_list_models(text) TO anon, authenticated, service_role;
