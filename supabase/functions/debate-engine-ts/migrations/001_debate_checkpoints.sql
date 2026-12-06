-- Offline Migration DDL: public.debate_checkpoints
-- Phase 6 Standalone TypeScript Debate Engine (v0.9.0)
-- STRICTLY OFFLINE STAGING ONLY: apply only after Section 29 PASS and explicit operator approval.

CREATE TABLE IF NOT EXISTS public.debate_checkpoints (
  run_token text PRIMARY KEY,
  status text NOT NULL DEFAULT 'running',
  stage_cursor text NOT NULL,
  debate_id uuid,
  checkpoint jsonb NOT NULL,
  error text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_debate_checkpoints_status_updated
  ON public.debate_checkpoints (status, updated_at DESC);

ALTER TABLE public.debate_checkpoints ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.debate_checkpoints FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.debate_checkpoints TO service_role;
