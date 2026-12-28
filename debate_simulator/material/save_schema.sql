-- Debate Simulator Save Schema (PostgreSQL, offline in-process PGlite)
-- Generated directly from the 5 live read-only schema DDL dumps (tables, constraints,
-- indexes, triggers, and PL/pgSQL functions).
-- ZERO live rows. ZERO pg_net or external network extensions.
-- Live Supabase Management-API / Claude-seat audit_log governance triggers
-- (audit_append_only, trg_link_seat_at_session_load, trg_refuse_unstamped_mgmt_api_p3,
-- trg_snapshot_close_counts, trg_stamp_audit_actor) are omitted so offline
-- write-guard triggers can record GUARD rows into audit_log cleanly.

SET statement_timeout = '8000';
SET lock_timeout = '8000';
SET check_function_bodies = false;

CREATE SCHEMA IF NOT EXISTS extensions;

-- ---------------------------------------------------------------------------
-- 1. Core date helper required by column defaults and truth_date_normalize()
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.truth_today()
 RETURNS date
 LANGUAGE sql
 STABLE
AS $function$ SELECT (NOW() AT TIME ZONE 'America/Chicago')::date $function$;

-- ---------------------------------------------------------------------------
-- 2. Sequences referenced by table column defaults
-- ---------------------------------------------------------------------------
CREATE SEQUENCE IF NOT EXISTS public.app_state_id_seq AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.audit_log_id_seq AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.debate_enforcer_log_id_seq AS bigint START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.early_alternate_id_seq AS bigint START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.judge_fault_ledger_id_seq AS bigint START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.kb_debate_results_id_seq AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.odv1_question_round_log_id_seq AS bigint START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;
CREATE SEQUENCE IF NOT EXISTS public.table_snapshot_queue_id_seq AS integer START WITH 1 INCREMENT BY 1 NO MINVALUE NO MAXVALUE CACHE 1;

-- ---------------------------------------------------------------------------
-- 3. Minimal FK parent stubs for non-simulator tables (0 rows)
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY
);

CREATE TABLE IF NOT EXISTS public.sights (
  id integer PRIMARY KEY
);

-- ---------------------------------------------------------------------------
-- 4. Live save tables (exact column definitions, constraints, and indexes)
-- ---------------------------------------------------------------------------

-- Table: public.model_config
CREATE TABLE public.model_config (
  seat text NOT NULL,
  provider text NOT NULL,
  role text DEFAULT 'engine'::text NOT NULL,
  api_model text NOT NULL,
  endpoint text,
  max_tokens integer DEFAULT 1200 NOT NULL,
  recommended_model text,
  needs_upgrade boolean DEFAULT false NOT NULL,
  active boolean DEFAULT true NOT NULL,
  notes text,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  family text,
  CONSTRAINT model_config_pkey PRIMARY KEY (seat)
);

-- Table: public.model_prices
CREATE TABLE public.model_prices (
  model text NOT NULL,
  input_per_m numeric NOT NULL,
  cache_read_per_m numeric,
  cache_write_5m_per_m numeric,
  cache_write_1h_per_m numeric,
  output_per_m numeric NOT NULL,
  peak_mult numeric,
  peak_utc_hours integer[],
  source text NOT NULL,
  as_of date NOT NULL,
  CONSTRAINT model_prices_pkey PRIMARY KEY (model)
);

-- Table: public.odv1_judge_order
CREATE TABLE public.odv1_judge_order (
  seat text NOT NULL,
  list text NOT NULL,
  ord integer NOT NULL,
  CONSTRAINT odv1_judge_order_pkey PRIMARY KEY (seat),
  CONSTRAINT odv1_judge_order_list_ord_key UNIQUE (list, ord),
  CONSTRAINT odv1_judge_order_list_check CHECK ((list = ANY (ARRAY['panel'::text, 'alternate'::text]))),
  CONSTRAINT odv1_judge_order_ord_check CHECK ((ord >= 1)),
  CONSTRAINT odv1_judge_order_seat_fkey FOREIGN KEY (seat) REFERENCES model_config(seat)
);

-- Table: public.app_state
CREATE TABLE public.app_state (
  id integer DEFAULT nextval('app_state_id_seq'::regclass) NOT NULL,
  key text NOT NULL,
  value text,
  category text,
  notes text,
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT app_state_pkey PRIMARY KEY (id),
  CONSTRAINT app_state_key_key UNIQUE (key)
);
CREATE INDEX idx_app_state_category ON public.app_state USING btree (category);

-- Table: public.audit_log
CREATE TABLE public.audit_log (
  id integer DEFAULT nextval('audit_log_id_seq'::regclass) NOT NULL,
  session_date date DEFAULT truth_today() NOT NULL,
  session_title text NOT NULL,
  engine text,
  built text,
  established text,
  key_fixes text,
  saved_updated text,
  decisions text,
  pending text,
  notes text,
  created_at timestamp with time zone DEFAULT now(),
  performed_by text,
  CONSTRAINT audit_log_pkey PRIMARY KEY (id)
);
CREATE INDEX idx_audit_log_session_date ON public.audit_log USING btree (session_date);

-- Table: public.table_snapshot_queue
CREATE TABLE public.table_snapshot_queue (
  id integer DEFAULT nextval('table_snapshot_queue_id_seq'::regclass) NOT NULL,
  table_name text NOT NULL,
  operation text NOT NULL,
  changed_row jsonb,
  triggered_at timestamp with time zone DEFAULT now(),
  exported_at timestamp with time zone,
  status text DEFAULT 'pending'::text,
  actor text DEFAULT 
CASE
    WHEN (NULLIF(btrim(COALESCE(current_setting('truth.session_id'::text, true), ''::text)), ''::text) IS NULL) THEN 'unknown'::text
    ELSE ('claim='::text || btrim(current_setting('truth.session_id'::text, true)))
END,
  CONSTRAINT table_snapshot_queue_pkey PRIMARY KEY (id),
  CONSTRAINT table_snapshot_queue_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'exported'::text, 'failed'::text])))
);

-- Table: public.debate_queue
CREATE TABLE public.debate_queue (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  queue_token uuid DEFAULT gen_random_uuid() NOT NULL,
  topic text NOT NULL,
  submitter_ip text,
  status text DEFAULT 'pending'::text,
  rounds integer DEFAULT 3,
  priority integer DEFAULT 0,
  submitted_at timestamp with time zone DEFAULT now(),
  started_at timestamp with time zone,
  completed_at timestamp with time zone,
  result_drive_id text,
  result_exec_id text,
  error_message text,
  attempt_count integer DEFAULT 0,
  duplicate_of uuid,
  submitter_user_id uuid,
  engine text,
  variant text DEFAULT 'W1'::text,
  CONSTRAINT debate_queue_pkey PRIMARY KEY (id),
  CONSTRAINT debate_queue_queue_token_key UNIQUE (queue_token),
  CONSTRAINT attempt_count_max CHECK ((attempt_count <= 3)),
  CONSTRAINT debate_queue_engine_check CHECK ((engine = ANY (ARRAY['deepseek'::text, 'chatgpt'::text, 'gemini'::text, 'grok'::text]))),
  CONSTRAINT debate_queue_rounds_check CHECK (((rounds >= 1) AND (rounds <= 5))),
  CONSTRAINT debate_queue_status_check CHECK ((status = ANY (ARRAY['pending'::text, 'running'::text, 'complete'::text, 'failed'::text, 'duplicate'::text]))),
  CONSTRAINT debate_queue_variant_check CHECK ((variant = ANY (ARRAY['W1'::text, 'W4'::text, 'W5'::text]))),
  CONSTRAINT priority_bounded CHECK (((priority >= 0) AND (priority <= 10))),
  CONSTRAINT rounds_bounded CHECK (((rounds >= 1) AND (rounds <= 5))),
  CONSTRAINT topic_length CHECK (((char_length(topic) >= 10) AND (char_length(topic) <= 500))),
  CONSTRAINT debate_queue_duplicate_of_fkey FOREIGN KEY (duplicate_of) REFERENCES debate_queue(id),
  CONSTRAINT debate_queue_submitter_user_id_fkey FOREIGN KEY (submitter_user_id) REFERENCES profiles(id)
);
CREATE INDEX debate_queue_token_idx ON public.debate_queue USING btree (queue_token);
CREATE INDEX debate_queue_topic_idx ON public.debate_queue USING btree (topic, submitted_at DESC);
CREATE INDEX idx_debate_queue_engine ON public.debate_queue USING btree (engine);
CREATE INDEX idx_debate_queue_pending ON public.debate_queue USING btree (status, priority DESC, submitted_at) WHERE (status = 'pending'::text);
CREATE INDEX idx_debate_queue_status ON public.debate_queue USING btree (status);

-- Table: public.debate_results
CREATE TABLE public.debate_results (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  debate_date date DEFAULT truth_today() NOT NULL,
  engine text NOT NULL,
  variant text DEFAULT 'W1'::text NOT NULL,
  topic text NOT NULL,
  guards_loaded integer,
  claude_r1 text,
  engine_r1 text,
  claude_r2 text,
  engine_r2 text,
  synthesis text,
  framework_verdict text,
  created_at timestamp with time zone DEFAULT now(),
  claude_model text DEFAULT 'claude-sonnet-4-6'::text,
  engine_model text,
  input_tokens integer DEFAULT 0,
  output_tokens integer DEFAULT 0,
  cache_write_tokens integer DEFAULT 0,
  cache_read_tokens integer DEFAULT 0,
  independent_verdict_raw text,
  data_class text DEFAULT 'study'::text NOT NULL,
  review_notes text,
  engine_r3 text,
  defense_standing text,
  conceded_links integer,
  challenge_standing text,
  challenger_conceded_links integer,
  challenger_r3 text,
  quarantine_reason text,
  judge_model text,
  out_of_round_concessions integer,
  out_of_round_detail text,
  challenger_chain_mark text,
  outcome text,
  panel_split text,
  judged_by text[],
  panel_expected text[],
  patterns_briefed integer[],
  panel_verdict text,
  panel_fingerprint text,
  judge_model_reported text,
  judge_service_tier text,
  judge_inference_geo text,
  judge_message_id text,
  engine_model_reported text,
  engine_service_tier text,
  engine_response_id text,
  engine_prompt_tokens integer,
  run_token text,
  defender_engine text,
  defender_model text,
  defender_profile text,
  defender_served text[],
  challenger_engine text,
  challenger_model text,
  challenger_profile text,
  challenger_served text[],
  panel_substitution jsonb,
  underdetermined_seats text[],
  citation_check jsonb,
  citation_block text,
  defender_chain_mark text,
  drv_removed jsonb,
  defender_r4 text,
  challenger_r4 text,
  conceded_split jsonb,
  call_costs jsonb,
  run_cost_usd numeric,
  CONSTRAINT debate_results_pkey PRIMARY KEY (id),
  CONSTRAINT chk_challenger_chain_mark CHECK (((challenger_chain_mark IS NULL) OR (challenger_chain_mark = ANY (ARRAY['FOOTED'::text, 'STRAINED'::text, 'SLACK'::text])))),
  CONSTRAINT chk_debate_results_data_class CHECK ((data_class = ANY (ARRAY['study'::text, 'test'::text, 'harness'::text, 'guard-fire'::text, 'contested'::text]))),
  CONSTRAINT chk_defender_chain_mark CHECK (((defender_chain_mark IS NULL) OR (defender_chain_mark = ANY (ARRAY['FOOTED'::text, 'STRAINED'::text, 'SLACK'::text])))),
  CONSTRAINT debate_results_outcome_d5_vocabulary CHECK (((outcome IS NULL) OR (outcome = ANY (ARRAY['DEFENDER PREVAILS'::text, 'CHALLENGER PREVAILS'::text, 'DEFENDER PREVAILS, WEAKENED'::text, 'UNGRADED — REVIEW'::text, 'UNDERDETERMINED'::text])))),
  CONSTRAINT debate_results_panel_stamp_paired CHECK (((panel_verdict IS NULL) = (panel_fingerprint IS NULL))),
  CONSTRAINT debate_results_panel_substitution_shape CHECK (((panel_substitution IS NULL) OR ((jsonb_typeof(panel_substitution) = 'object'::text) AND (panel_substitution ?& ARRAY['failed_seat'::text, 'substitute'::text, 'failure_kind'::text, 'at'::text]))))
);
CREATE INDEX brin_debate_results_created_at ON public.debate_results USING brin (created_at);
CREATE UNIQUE INDEX debate_results_run_token_uniq ON public.debate_results USING btree (run_token) WHERE (run_token IS NOT NULL);
CREATE INDEX idx_debate_results_engine ON public.debate_results USING btree (engine);
CREATE INDEX idx_debate_results_engine_date ON public.debate_results USING btree (engine, debate_date DESC);
CREATE INDEX idx_debate_results_topic ON public.debate_results USING btree (topic);
CREATE INDEX idx_debate_results_variant ON public.debate_results USING btree (variant);

-- Table: public.debate_checkpoints
CREATE TABLE public.debate_checkpoints (
  run_token text NOT NULL,
  status text DEFAULT 'running'::text NOT NULL,
  stage_cursor text NOT NULL,
  debate_id uuid,
  checkpoint jsonb NOT NULL,
  error text,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  updated_at timestamp with time zone DEFAULT now() NOT NULL,
  runtime_sec integer,
  CONSTRAINT debate_checkpoints_pkey PRIMARY KEY (run_token)
);
CREATE INDEX idx_debate_checkpoints_status_updated ON public.debate_checkpoints USING btree (status, updated_at DESC);

-- Table: public.debate_errors
CREATE TABLE public.debate_errors (
  id uuid DEFAULT gen_random_uuid() NOT NULL,
  workflow_id text,
  execution_id text,
  engine text,
  node_name text,
  error_message text,
  error_detail jsonb,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT debate_errors_pkey PRIMARY KEY (id)
);
CREATE INDEX brin_debate_errors_created_at ON public.debate_errors USING brin (created_at);
CREATE INDEX idx_debate_errors_engine ON public.debate_errors USING btree (engine);

-- Table: public.debate_judgments
CREATE TABLE public.debate_judgments (
  id bigint GENERATED BY DEFAULT AS IDENTITY NOT NULL,
  debate_id uuid NOT NULL,
  judge_seat text NOT NULL,
  judge_api_model text,
  verdict_raw text,
  verdict_tag text,
  defense_standing text,
  conceded_links integer,
  challenge_standing text,
  challenger_conceded_links integer,
  finish_reason text,
  truncated boolean DEFAULT false NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  drv_uncured integer,
  conceded_split jsonb,
  CONSTRAINT debate_judgments_pkey PRIMARY KEY (id),
  CONSTRAINT debate_judgments_one_row_per_seat UNIQUE (debate_id, judge_seat),
  CONSTRAINT debate_judgments_debate_id_fkey FOREIGN KEY (debate_id) REFERENCES debate_results(id) ON DELETE RESTRICT
);

-- Table: public.debate_replay_judgments
CREATE TABLE public.debate_replay_judgments (
  id bigint GENERATED BY DEFAULT AS IDENTITY NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  exec_id text,
  run_token text NOT NULL,
  debate_id uuid NOT NULL,
  rulebook text NOT NULL,
  judge_seat text NOT NULL,
  judge_api_model text,
  verdict_tag text,
  defense_standing text,
  challenge_standing text,
  conceded_links integer,
  challenger_conceded_links integer,
  result_line text,
  exclusivity_line text,
  finish_reason text,
  verdict_raw text,
  CONSTRAINT debate_replay_judgments_pkey PRIMARY KEY (id),
  CONSTRAINT debate_replay_judgments_challenge_standing_check CHECK ((challenge_standing = ANY (ARRAY['SELF-SUPPORTED'::text, 'PROP-DEPENDENT'::text, 'COLLAPSED'::text]))),
  CONSTRAINT debate_replay_judgments_challenger_conceded_links_check CHECK ((challenger_conceded_links >= 0)),
  CONSTRAINT debate_replay_judgments_conceded_links_check CHECK ((conceded_links >= 0)),
  CONSTRAINT debate_replay_judgments_defense_standing_check CHECK ((defense_standing = ANY (ARRAY['SELF-SUPPORTED'::text, 'PROP-DEPENDENT'::text, 'COLLAPSED'::text]))),
  CONSTRAINT debate_replay_judgments_rulebook_check CHECK ((rulebook = ANY (ARRAY['current'::text, 'draft'::text, 'chain'::text]))),
  CONSTRAINT debate_replay_judgments_verdict_tag_check CHECK ((verdict_tag = ANY (ARRAY['HELD'::text, 'PARTIAL'::text, 'BROKEN'::text]))),
  CONSTRAINT debate_replay_judgments_debate_id_fkey FOREIGN KEY (debate_id) REFERENCES debate_results(id)
);

-- Table: public.debate_enforcer_log
CREATE TABLE public.debate_enforcer_log (
  id bigint DEFAULT nextval('debate_enforcer_log_id_seq'::regclass) NOT NULL,
  debate_id uuid,
  run_token text NOT NULL,
  seat text,
  seat_role text,
  judge_model text,
  kind text NOT NULL,
  rule text,
  item text,
  flagged_line text,
  prompt_sent text,
  full_reply text,
  reply_error text,
  response_line text,
  cure_status text,
  cure_reason text,
  "at" timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT debate_enforcer_log_pkey PRIMARY KEY (id),
  CONSTRAINT debate_enforcer_log_cure_status_check CHECK (((cure_status IS NULL) OR (cure_status = ANY (ARRAY['CURED'::text, 'UNCURED'::text, 'RECORD-ONLY'::text])))),
  CONSTRAINT debate_enforcer_log_kind_check CHECK ((kind = ANY (ARRAY['cure'::text, 'alternate_reply'::text, 'failed_reply'::text, 'enforcer_check'::text, 'send_back'::text]))),
  CONSTRAINT debate_enforcer_log_seat_role_check CHECK ((seat_role = ANY (ARRAY['panel'::text, 'reserve'::text, 'alternate'::text, 'single'::text, 'synthesis'::text]))),
  CONSTRAINT debate_enforcer_log_debate_id_fkey FOREIGN KEY (debate_id) REFERENCES debate_results(id) ON DELETE CASCADE
);
CREATE INDEX debate_enforcer_log_debate_idx ON public.debate_enforcer_log USING btree (debate_id);
CREATE INDEX debate_enforcer_log_run_idx ON public.debate_enforcer_log USING btree (run_token);

-- Table: public.early_alternate
CREATE TABLE public.early_alternate (
  id bigint DEFAULT nextval('early_alternate_id_seq'::regclass) NOT NULL,
  run_token text NOT NULL,
  seat_for text NOT NULL,
  alt_seat text NOT NULL,
  api_model text NOT NULL,
  payload_sha text NOT NULL,
  reply jsonb,
  error text,
  ms integer,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT early_alternate_pkey PRIMARY KEY (id),
  CONSTRAINT early_alternate_run_token_seat_for_payload_sha_key UNIQUE (run_token, seat_for, payload_sha)
);

-- Table: public.judge_fault_ledger
CREATE TABLE public.judge_fault_ledger (
  id bigint DEFAULT nextval('judge_fault_ledger_id_seq'::regclass) NOT NULL,
  log_id bigint NOT NULL,
  run integer NOT NULL,
  run_token text NOT NULL,
  seat text NOT NULL,
  seat_role text,
  judge_model text,
  fault_kind text NOT NULL,
  item text,
  flagged_line text,
  cure_reason text,
  struck boolean DEFAULT false NOT NULL,
  struck_reason text,
  struck_grade_file text,
  struck_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT judge_fault_ledger_pkey PRIMARY KEY (id),
  CONSTRAINT judge_fault_ledger_log_id_key UNIQUE (log_id)
);
CREATE INDEX judge_fault_ledger_mk ON public.judge_fault_ledger USING btree (judge_model, fault_kind, run);

-- Table: public.kb_debate_results
CREATE TABLE public.kb_debate_results (
  id integer DEFAULT nextval('kb_debate_results_id_seq'::regclass) NOT NULL,
  execution_id text,
  debate_date date NOT NULL,
  topic text NOT NULL,
  passage text,
  claude_model text NOT NULL,
  challenger_model text NOT NULL,
  challenger_provider text NOT NULL,
  rounds integer DEFAULT 3,
  framework_held boolean NOT NULL,
  round_1_verdict text,
  round_2_verdict text,
  round_3_verdict text,
  overall_verdict text,
  challenger_effort integer,
  challenger_trap text,
  open_tension boolean DEFAULT false,
  l4_flags text,
  new_l2_finding text,
  drive_file_id text,
  created_at timestamp with time zone DEFAULT now(),
  round_1_raw text,
  round_2_raw text,
  round_3_raw text,
  system_prompt_hash text,
  gemini_system_prompt_hash text,
  call_timestamps jsonb,
  needs_follow_up boolean DEFAULT false,
  framework_stress_level text,
  gemini_strongest_arg text,
  gemini_strongest_round integer,
  verses_cited_gemini text,
  verses_cited_claude text,
  hebrew_greek_terms text,
  sight_ref integer,
  drift_events text,
  defense_patterns text,
  our_strongest_arg text,
  our_strongest_round integer,
  outcome text,
  framework_layers_used text[],
  audience_score_claude integer,
  audience_score_challenger integer,
  post_debate_notes text,
  CONSTRAINT kb_debate_results_pkey PRIMARY KEY (id),
  CONSTRAINT kb_debate_results_execution_id_key UNIQUE (execution_id),
  CONSTRAINT kb_debate_results_outcome_check CHECK ((outcome = ANY (ARRAY['held'::text, 'conceded'::text, 'inconclusive'::text, 'partial'::text, 'meta'::text]))),
  CONSTRAINT kb_debate_results_sight_ref_fkey FOREIGN KEY (sight_ref) REFERENCES sights(id)
);
CREATE INDEX idx_debate_results_outcome ON public.kb_debate_results USING btree (outcome);
CREATE INDEX idx_debate_results_sight ON public.kb_debate_results USING btree (sight_ref);
CREATE INDEX idx_kb_debate_date ON public.kb_debate_results USING btree (debate_date);
CREATE INDEX idx_kb_debate_held ON public.kb_debate_results USING btree (framework_held);
CREATE INDEX idx_kb_debate_model ON public.kb_debate_results USING btree (challenger_model);
CREATE INDEX idx_kb_debate_provider ON public.kb_debate_results USING btree (challenger_provider);
CREATE INDEX idx_kb_debate_topic ON public.kb_debate_results USING btree (topic);

-- Table: public.odv1_question_round_log
CREATE TABLE public.odv1_question_round_log (
  id bigint DEFAULT nextval('odv1_question_round_log_id_seq'::regclass) NOT NULL,
  run_token text NOT NULL,
  regrade boolean DEFAULT false NOT NULL,
  dry boolean DEFAULT false NOT NULL,
  status text NOT NULL,
  record jsonb NOT NULL,
  created_at timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT odv1_question_round_log_pkey PRIMARY KEY (id),
  CONSTRAINT odv1_question_round_log_status_check CHECK ((status = ANY (ARRAY['RAN'::text, 'SKIPPED'::text])))
);
CREATE INDEX odv1_question_round_log_run_token ON public.odv1_question_round_log USING btree (run_token);

-- Table: public.debater_fault_ledger (referenced by live dfl_put trigger helper)
CREATE TABLE public.debater_fault_ledger (
  id bigint GENERATED BY DEFAULT AS IDENTITY NOT NULL,
  log_id bigint NOT NULL,
  debate_id uuid,
  run integer NOT NULL,
  run_token text NOT NULL,
  side text NOT NULL,
  debater_engine text,
  debater_model text,
  fault_kind text NOT NULL,
  source text NOT NULL,
  item text,
  link integer,
  closing_line text,
  finding text,
  struck boolean NOT NULL DEFAULT false,
  struck_reason text,
  struck_grade_file text,
  struck_at timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CONSTRAINT debater_fault_ledger_pkey PRIMARY KEY (id),
  CONSTRAINT debater_fault_ledger_log_id_key UNIQUE (log_id)
);

-- ---------------------------------------------------------------------------
-- 5. Live PL/pgSQL helper: public.dfl_counted (verbatim from live pg_proc)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.dfl_counted(k text, r text, tok text, it text, why text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
 SELECT coalesce(k = 'enforcer_check' AND r = 'E-CLOSECON' AND tok ~ '^ODV1-\d+-'
   AND it ~ '^(?:[XJ]\d+|NEW) (DEFENDER|CHALLENGER) LINK \d+$' AND why ~ '^CONFIRMED( --|$)', false) $function$;

-- ---------------------------------------------------------------------------
-- 6. Live PL/pgSQL functions (verbatim from live read-only DDL dumps)
-- ---------------------------------------------------------------------------

-- Function: public.enforcer_status_stored
CREATE OR REPLACE FUNCTION public.enforcer_status_stored(st text, why text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  /* ASK 541 (plan rev 1, W3): an UNCURED row that is record-only by the engine's own marker is stored as RECORD-ONLY; a row whose cure_reason says it is counted in drv_uncured is never relabelled.
     541 fix A (plan Wall 10881): M4 " (RECORD-ONLY)" (the engine's suffix on uncounted gate rows) is a marker; M2 does not apply to an E-ASSUME row counted under ASK 531 ("ENFORCED, pkgACX"). */
  SELECT CASE
    WHEN st = 'UNCURED'
     AND (   strpos(coalesce(why,''), 'RECORD-ONLY: nothing is sent back') > 0
          OR (strpos(coalesce(why,''), 'CURE (record-only until promoted)') > 0 AND strpos(coalesce(why,''), 'ENFORCED, pkgACX') = 0)
          OR strpos(coalesce(why,''), 'RECORD-ONLY here') > 0
          OR strpos(coalesce(why,''), ' (RECORD-ONLY)') > 0)
     AND strpos(lower(coalesce(why,'')), 'counted in drv_uncured') = 0
    THEN 'RECORD-ONLY'
    ELSE st
  END
$function$;

-- Function: public.d5_outcome_for
CREATE OR REPLACE FUNCTION public.d5_outcome_for(p_framework_verdict text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_catalog'
AS $function$
  SELECT CASE upper(btrim(COALESCE(p_framework_verdict,'')))
           WHEN 'HELD'      THEN 'DEFENDER PREVAILS'
           WHEN 'BROKEN'    THEN 'CHALLENGER PREVAILS'
           WHEN 'PARTIAL'   THEN 'DEFENDER PREVAILS, WEAKENED'
           WHEN 'UNKNOWN'   THEN E'UNGRADED — REVIEW'
           WHEN 'CONTESTED' THEN E'UNGRADED — REVIEW'
           WHEN 'UNGRADED'  THEN E'UNGRADED — REVIEW'
           ELSE NULL
         END;
$function$;

-- Function: public.judgment_result_word
CREATE OR REPLACE FUNCTION public.judgment_result_word(p_raw text, p_seat text, p_challenge_standing text)
 RETURNS text
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
-- ASK 386: the LAST "[AUDIT v61: ENGINE RESULT -- SEAT: <seat>; WORD: <word>; ...]" tag of the seat governs (WORD none gives null);
-- the engine writes it last, from engine_manual v184 section 8. A row without one (every row written before ASK 386) keeps the rule below.
-- BB-7397 rev 10 (e): a seat's RESULT word for the tie and the F10 flag. A seat whose cure overturned its verdict carries
-- "[AUDIT v21: CORRECTED RESULT -- SEAT: <seat>; ORIGINAL: <a>; COUNTED: <b> (...)...]" with a <> b; its RESULT line was written
-- under the overturned verdict and is not read. Its word is the judge prompt's own Line 2 rule applied to the counted verdict:
-- BROKEN gives CHALLENGER WINS; HELD gives DEFENDER WINS only if CHALLENGE STANDING is not SELF-SUPPORTED or a collision line
-- not retracted is graded CHALLENGER LINK BROKEN; every other case gives UNDERDETERMINED. Any other seat: its RESULT line, as before.
DECLARE m text[]; v_ret text[]; v_clb boolean; v_w text;
BEGIN
  SELECT t.x[2] INTO v_w FROM regexp_matches(p_raw, '\[AUDIT v61: ENGINE RESULT -- SEAT: ([^;\]]*); WORD: (DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED|none);', 'g') WITH ORDINALITY AS t(x, n)
   WHERE t.x[1] = p_seat ORDER BY t.n DESC LIMIT 1;
  IF FOUND THEN RETURN NULLIF(v_w, 'none'); END IF;
  m := regexp_match(p_raw, '\[AUDIT v21: CORRECTED RESULT -- SEAT: ([^;\]]*); ORIGINAL: (\w+); COUNTED: (\w+) \([A-Z]+-[0-9]\)(?:; RETRACTED: ([^\]]*))?\]');
  IF m IS NULL OR m[1] IS DISTINCT FROM p_seat OR m[2] = m[3] THEN
    RETURN (regexp_match(p_raw, 'RESULT[ \t*_]*:[ \t*_]*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)'))[1];
  END IF;
  IF m[3] = 'BROKEN' THEN RETURN 'CHALLENGER WINS'; END IF;
  IF m[3] <> 'HELD' THEN RETURN 'UNDERDETERMINED'; END IF;
  v_ret := coalesce(regexp_split_to_array(btrim(coalesce(m[4], '')), '\s*,\s*'), '{}');
  SELECT EXISTS (SELECT 1 FROM regexp_matches(p_raw, '(?:^|\n|\\n)[ \t*_>-]*(D[0-9]+ vs C[0-9]+)[^\n\\]*?:[ \t*_]*CHALLENGER LINK BROKEN', 'g') x
                  WHERE x[1] <> ALL (v_ret)) INTO v_clb;
  IF coalesce(p_challenge_standing, 'SELF-SUPPORTED') <> 'SELF-SUPPORTED' OR v_clb THEN RETURN 'DEFENDER WINS'; END IF;
  RETURN 'UNDERDETERMINED';
END;
$function$;

-- Function: public.log_audit_event
CREATE OR REPLACE FUNCTION public.log_audit_event(session_title text, notes text DEFAULT NULL::text, engine text DEFAULT 'n8n'::text, session_date date DEFAULT CURRENT_DATE)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_id bigint;
BEGIN
  IF session_title IS NULL OR length(trim(session_title)) = 0 THEN
    RAISE EXCEPTION 'session_title required';
  END IF;
  INSERT INTO public.audit_log (session_date, session_title, engine, notes)
  VALUES (
    COALESCE(log_audit_event.session_date, CURRENT_DATE),
    log_audit_event.session_title,
    log_audit_event.engine,
    log_audit_event.notes
  )
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$function$;

-- Function: public.cfo_sides
CREATE OR REPLACE FUNCTION public.cfo_sides(p_debate_id uuid)
 RETURNS text[]
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
 SELECT coalesce(array_agg(DISTINCT s ORDER BY s), ARRAY[]::text[]) FROM (
   SELECT (regexp_match(l.item, '^(?:[XJ]\d+|NEW) (DEFENDER|CHALLENGER) LINK'))[1] AS s
     FROM public.debate_enforcer_log l JOIN public.debate_results r ON r.id = l.debate_id AND r.run_token = l.run_token
    WHERE l.debate_id = p_debate_id AND l.seat = 'close enforcer' AND public.dfl_counted(l.kind, l.rule, l.run_token, l.item, l.cure_reason)) q
  WHERE s IS NOT NULL $function$;

-- Function: public.dfl_put
CREATE OR REPLACE FUNCTION public.dfl_put(l debate_enforcer_log)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE v_side text; v_eng text; v_model text;
BEGIN
 IF public.dfl_counted(l.kind, l.rule, l.run_token, l.item, l.cure_reason) THEN
  v_side := (regexp_match(l.item, '^(?:[XJ]\d+|NEW) (DEFENDER|CHALLENGER) LINK'))[1];
  SELECT CASE v_side WHEN 'DEFENDER' THEN r.defender_engine ELSE r.challenger_engine END,
         CASE v_side WHEN 'DEFENDER' THEN r.defender_model  ELSE r.challenger_model  END
    INTO v_eng, v_model FROM public.debate_results r
   WHERE r.id = l.debate_id OR r.run_token = l.run_token ORDER BY (r.id = l.debate_id) DESC NULLS LAST LIMIT 1;
  INSERT INTO public.debater_fault_ledger(log_id, debate_id, run, run_token, side, debater_engine, debater_model, fault_kind, source, item, link, closing_line, finding)
  VALUES (l.id, l.debate_id, (regexp_match(l.run_token, '^ODV1-(\d+)-'))[1]::int, l.run_token, v_side, v_eng, v_model,
          'CLOSE-CONTRADICTION', l.seat, left(l.item, 200), (regexp_match(l.item, 'LINK (\d+)$'))[1]::int,
          left(l.flagged_line, 1500), left(coalesce(l.response_line, l.cure_reason), 2500))
  ON CONFLICT (log_id) DO UPDATE SET finding = EXCLUDED.finding, closing_line = EXCLUDED.closing_line,
     debater_engine = coalesce(public.debater_fault_ledger.debater_engine, EXCLUDED.debater_engine),
     debater_model  = coalesce(public.debater_fault_ledger.debater_model,  EXCLUDED.debater_model);
 ELSE
  DELETE FROM public.debater_fault_ledger WHERE log_id = l.id AND NOT struck;
 END IF;
END $function$;

-- Function: public.jfl_counted
CREATE OR REPLACE FUNCTION public.jfl_counted(k text, st text, role text, tok text, why text)
 RETURNS boolean
 LANGUAGE sql
 IMMUTABLE
AS $function$
 SELECT k IN ('cure','send_back') AND st='UNCURED' AND role IN ('panel','reserve','alternate') AND tok ~ '^ODV1-\d+-'
  AND coalesce(why,'') !~* '(record-only|\mTRIAL\M|removes no seat|not counted)' $function$;

-- Function: public.jfl_model
CREATE OR REPLACE FUNCTION public.jfl_model(tok text, s text, m text)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
 SELECT coalesce(nullif(nullif(m,''),'deepseek-flash'),
  (SELECT max(x.judge_model) FROM public.debate_enforcer_log x WHERE x.run_token=tok AND x.seat=s AND x.judge_model IS NOT NULL AND x.judge_model NOT IN ('','deepseek-flash')),
  (SELECT c.api_model FROM public.model_config c WHERE c.seat=s LIMIT 1)) $function$;

-- Function: public.get_early_alternate
CREATE OR REPLACE FUNCTION public.get_early_alternate(p_run_token text)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT coalesce(jsonb_agg(jsonb_build_object('seat_for',seat_for,'alt_seat',alt_seat,'api_model',api_model,'payload_sha',payload_sha,
         'reply',reply,'error',error,'ms',ms) ORDER BY id),'[]'::jsonb)
    FROM early_alternate WHERE run_token = p_run_token AND created_at > now() - interval '6 hours';
$function$;

-- Function: public.truth_date_normalize
CREATE OR REPLACE FUNCTION public.truth_date_normalize()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_col      text := TG_ARGV[0];
  v_j        jsonb;
  v_supplied date;
  v_true     date := public.truth_today();
BEGIN
  v_j := to_jsonb(NEW);
  IF NOT (v_j ? v_col) OR v_j->>v_col IS NULL THEN RETURN NEW; END IF;
  v_supplied := (v_j->>v_col)::date;

  -- Only a FUTURE date is corrected. A past date may be a deliberate backfill and is left alone.
  -- A future working-day date is never legitimate: it is the UTC rollover writing tomorrow.
  IF v_supplied > v_true THEN
    v_j  := jsonb_set(v_j, ARRAY[v_col], to_jsonb(v_true::text));
    NEW  := jsonb_populate_record(NEW, v_j);

    IF TG_TABLE_NAME <> 'audit_log' THEN
      INSERT INTO audit_log (session_date, session_title, engine, notes)
      VALUES (v_true,
              'GUARD: future date normalized on ' || TG_TABLE_NAME || '.' || v_col,
              'db-trigger',
              'Writer supplied ' || v_supplied || ' (UTC rollover); corrected to the America/Chicago working day ' || v_true
              || '. Root cause class: CURRENT_DATE / new Date() resolving in UTC. Use truth_today().');
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

-- Function: public.log_to_snapshot_queue
CREATE OR REPLACE FUNCTION public.log_to_snapshot_queue()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
-- BB-2833 P5 (worker_A2): the queue row carries the writing seat's claim, from truth.session_id alone,
-- the same source stamp_audit_actor uses. Unset means 'unknown'; nothing is read from app_state.
DECLARE v_guc text := nullif(btrim(coalesce(current_setting('truth.session_id', true), '')), '');
BEGIN
  INSERT INTO table_snapshot_queue (table_name, operation, changed_row, actor)
  VALUES (
    TG_TABLE_NAME,
    TG_OP,
    CASE TG_OP
      WHEN 'DELETE' THEN row_to_json(OLD)::jsonb
      ELSE row_to_json(NEW)::jsonb
    END,
    CASE WHEN v_guc IS NULL THEN 'unknown' ELSE 'claim=' || v_guc END
  );
  RETURN NEW;
END;
$function$;

-- Function: public.debate_results_reject_w2
CREATE OR REPLACE FUNCTION public.debate_results_reject_w2()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.variant ~* '^\s*w2' OR NEW.engine ~* '^\s*w2' THEN
    RAISE EXCEPTION 'CORPUS FENCE (WO-11 v2): W2 TRUE DEBATE output may not enter debate_results. Its scoring is not comparable to a study row. Write to public.w2_debates. (variant=%, engine=%)', NEW.variant, NEW.engine;
  END IF;
  RETURN NEW;
END; $function$;

-- Function: public.debate_results_write_guard
CREATE OR REPLACE FUNCTION public.debate_results_write_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_blob text;
  v_seats text := '';
BEGIN
  -- 1. TEST-SHAPED TOPICS are never study data, whatever the caller said.
  IF NEW.topic IS NOT NULL AND NEW.topic ~* '(^__|SELFTEST|smoke test|VERIFY RPC|WRITE PATH|delete me|wiring test)' THEN
    NEW.data_class := 'test';
  END IF;

  -- 2. FAIL CLOSED ON A SEVERED ROUND (todo 226, implemented below the extractors so no
  --    flow can forget it -- including the 45 unswept ones and any flow not yet written).
  --    The harness marker is CAPITALISED; a case-insensitive match would catch ordinary
  --    debate prose about truncation and over-quarantine (see engine_manual v16d).
  v_blob := COALESCE(NEW.claude_r1,'')||' '||COALESCE(NEW.engine_r1,'')||' '||COALESCE(NEW.claude_r2,'')||' '||
            COALESCE(NEW.engine_r2,'')||' '||COALESCE(NEW.engine_r3,'')||' '||COALESCE(NEW.challenger_r3,'')||' '||COALESCE(NEW.defender_r4,'')||' '||COALESCE(NEW.challenger_r4,'')||' '||
            COALESCE(NEW.synthesis,'')||' '||COALESCE(NEW.independent_verdict_raw,'');

  IF v_blob ~ 'TRUNCAT' THEN
    IF NEW.claude_r1  ~ 'TRUNCAT' THEN v_seats := v_seats || 'claude_r1 '; END IF;
    IF NEW.engine_r1  ~ 'TRUNCAT' THEN v_seats := v_seats || 'engine_r1 '; END IF;
    IF NEW.claude_r2  ~ 'TRUNCAT' THEN v_seats := v_seats || 'claude_r2 '; END IF;
    IF NEW.engine_r2  ~ 'TRUNCAT' THEN v_seats := v_seats || 'engine_r2 '; END IF;
    IF NEW.engine_r3  ~ 'TRUNCAT' THEN v_seats := v_seats || 'engine_r3 '; END IF;
    IF NEW.challenger_r3 ~ 'TRUNCAT' THEN v_seats := v_seats || 'challenger_r3 '; END IF;
    IF NEW.defender_r4 ~ 'TRUNCAT' THEN v_seats := v_seats || 'defender_r4 '; END IF;
    IF NEW.challenger_r4 ~ 'TRUNCAT' THEN v_seats := v_seats || 'challenger_r4 '; END IF;
    IF NEW.synthesis  ~ 'TRUNCAT' THEN v_seats := v_seats || 'synthesis '; END IF;
    IF NEW.independent_verdict_raw ~ 'TRUNCAT' THEN v_seats := v_seats || 'independent_verdict_raw '; END IF;

    NEW.quarantine_reason := COALESCE(NEW.quarantine_reason || ' | ', '')
      || 'AUTO-QUARANTINE at write: truncation marker present in [' || trim(v_seats)
      || ']. A verdict rendered over a severed round is not admissible evidence; the grade may count links as conceded that were never written. '
      || 'Raise the seat max_tokens and re-run before citing this row. Row retained -- debate_results is history.';

    INSERT INTO audit_log (session_date, session_title, engine, notes)
    VALUES ((NOW() AT TIME ZONE 'America/Chicago')::date,
            'GUARD: debate_results row QUARANTINED at write (truncation)',
            'db-trigger',
            'variant=' || COALESCE(NEW.variant,'?') || ' engine=' || COALESCE(NEW.engine,'?')
            || ' verdict=' || COALESCE(NEW.framework_verdict,'?')
            || ' seats=[' || trim(v_seats) || '] topic=' || left(COALESCE(NEW.topic,'?'), 90));
  END IF;

  RETURN NEW;
END;
$function$;

-- Function: public.debate_judgments_write_guard
CREATE OR REPLACE FUNCTION public.debate_judgments_write_guard()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_blob text;
  v_why  text := '';
BEGIN
  v_blob := COALESCE(NEW.verdict_raw,'')||' '||COALESCE(NEW.defense_standing,'')||' '||
            COALESCE(NEW.challenge_standing,'');

  IF v_blob ~ 'TRUNCAT' THEN
    v_why := v_why || 'truncation marker in judge text; ';
  END IF;
  IF NEW.finish_reason IS NOT NULL AND NEW.finish_reason ~* '^(length|max_tokens)$' THEN
    v_why := v_why || 'finish_reason=' || NEW.finish_reason || ' (output cut before completion); ';
  END IF;
  IF NEW.verdict_tag IS NULL OR btrim(NEW.verdict_tag) = '' THEN
    v_why := v_why || 'no parseable verdict_tag; ';
  END IF;

  -- AUTHORITATIVE IN BOTH DIRECTIONS. Never read from the caller.
  NEW.truncated := (v_why <> '');

  IF v_why <> '' THEN
    INSERT INTO audit_log (session_date, session_title, engine, notes)
    VALUES ((NOW() AT TIME ZONE 'America/Chicago')::date,
            'GUARD: debate_judgments row QUARANTINED at write (' || TG_OP || ', unclean judge)',
            'db-trigger',
            'debate_id=' || NEW.debate_id::text
            || ' judge_seat=' || COALESCE(NEW.judge_seat,'?')
            || ' judge_api_model=' || COALESCE(NEW.judge_api_model,'?')
            || ' op=' || TG_OP
            || ' reasons=[' || btrim(v_why) || ']'
            || ' -- row RETAINED and marked truncated=true. It MUST NOT count toward D1 quorum. '
            || 'Aggregation counts CLEAN rows only; the parent debate_results quarantine fires when quorum fails.');
  END IF;

  RETURN NEW;
END;
$function$;

-- Function: public.dfl_from_log
CREATE OR REPLACE FUNCTION public.dfl_from_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 PERFORM public.dfl_put(NEW);
 RETURN NULL;
EXCEPTION WHEN OTHERS THEN
 RAISE WARNING 'dfl_from_log: log row % not put in the debater ledger: %', NEW.id, SQLERRM;
 RETURN NULL;
END $function$;

-- Function: public.jfl_from_log
CREATE OR REPLACE FUNCTION public.jfl_from_log()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
 IF public.jfl_counted(NEW.kind,NEW.cure_status,NEW.seat_role,NEW.run_token,NEW.cure_reason) THEN
  INSERT INTO public.judge_fault_ledger(log_id,run,run_token,seat,seat_role,judge_model,fault_kind,item,flagged_line,cure_reason)
  VALUES(NEW.id,(regexp_match(NEW.run_token,'^ODV1-(\d+)-'))[1]::int,NEW.run_token,NEW.seat,NEW.seat_role,public.jfl_model(NEW.run_token,NEW.seat,NEW.judge_model),
         NEW.rule,left(NEW.item,600),left(NEW.flagged_line,1500),left(NEW.cure_reason,1500))
  ON CONFLICT (log_id) DO UPDATE SET cure_reason=EXCLUDED.cure_reason,judge_model=coalesce(public.judge_fault_ledger.judge_model,EXCLUDED.judge_model);
 ELSE
  DELETE FROM public.judge_fault_ledger WHERE log_id=NEW.id AND NOT struck;
 END IF;
 RETURN NULL;
EXCEPTION WHEN OTHERS THEN
 RAISE WARNING 'jfl_from_log: log row % not put in the ledger: %', NEW.id, SQLERRM;
 RETURN NULL;
END $function$;

-- Function: public.odv1_compute_checkpoint_runtime_sec
CREATE OR REPLACE FUNCTION public.odv1_compute_checkpoint_runtime_sec(p_checkpoint jsonb, p_created_at timestamp with time zone, p_updated_at timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  v_cp_start timestamptz := NULL;
  v_min_stage_start timestamptz := NULL;
  v_max_fin timestamptz := NULL;
  v_sum_ms double precision := 0;
  v_stage_key text;
  v_stage_val jsonb;
  v_ts timestamptz;
  v_el double precision;
  v_start timestamptz;
BEGIN
  IF p_checkpoint IS NOT NULL AND jsonb_typeof(p_checkpoint) = 'object' THEN
    IF nullif(p_checkpoint->>'created_at', '') IS NOT NULL THEN
      BEGIN
        v_cp_start := (p_checkpoint->>'created_at')::timestamptz;
      EXCEPTION WHEN others THEN
        v_cp_start := NULL;
      END;
    END IF;

    IF jsonb_typeof(p_checkpoint->'stage_times') = 'object' THEN
      FOR v_stage_key, v_stage_val IN
        SELECT key, value FROM jsonb_each(p_checkpoint->'stage_times')
      LOOP
        IF v_stage_key = 'PERSIST_AND_DRIVE' OR jsonb_typeof(v_stage_val) <> 'object' THEN
          CONTINUE;
        END IF;

        IF v_cp_start IS NULL AND nullif(v_stage_val->>'started_at', '') IS NOT NULL THEN
          BEGIN
            v_ts := (v_stage_val->>'started_at')::timestamptz;
            IF v_min_stage_start IS NULL OR v_ts < v_min_stage_start THEN
              v_min_stage_start := v_ts;
            END IF;
          EXCEPTION WHEN others THEN
            NULL;
          END;
        END IF;

        IF nullif(v_stage_val->>'finished_at', '') IS NOT NULL THEN
          BEGIN
            v_ts := (v_stage_val->>'finished_at')::timestamptz;
            IF v_max_fin IS NULL OR v_ts > v_max_fin THEN
              v_max_fin := v_ts;
            END IF;
          EXCEPTION WHEN others THEN
            NULL;
          END;
        END IF;

        IF nullif(v_stage_val->>'elapsed_ms', '') IS NOT NULL THEN
          BEGIN
            v_el := (v_stage_val->>'elapsed_ms')::double precision;
            IF v_el > 0 AND v_el < 'Infinity'::double precision AND v_el <> 'NaN'::double precision THEN
              v_sum_ms := v_sum_ms + v_el;
            END IF;
          EXCEPTION WHEN others THEN
            NULL;
          END;
        END IF;
      END LOOP;
    END IF;
  END IF;

  v_start := COALESCE(v_cp_start, v_min_stage_start, p_created_at);

  IF v_max_fin IS NOT NULL THEN
    IF v_start IS NOT NULL AND v_max_fin > v_start THEN
      RETURN floor(extract(epoch from (v_max_fin - v_start)))::int;
    END IF;
    RETURN GREATEST(0, floor(v_sum_ms / 1000.0)::int);
  END IF;

  IF v_sum_ms > 0 THEN
    RETURN floor(v_sum_ms / 1000.0)::int;
  END IF;

  IF v_start IS NOT NULL AND p_updated_at IS NOT NULL AND p_updated_at > v_start THEN
    RETURN floor(extract(epoch from (p_updated_at - v_start)))::int;
  END IF;

  RETURN 0;
END;
$function$;

-- Function: public.odv1_trg_checkpoint_runtime_sec
CREATE OR REPLACE FUNCTION public.odv1_trg_checkpoint_runtime_sec()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public'
AS $function$
BEGIN
  NEW.runtime_sec := public.odv1_compute_checkpoint_runtime_sec(
    NEW.checkpoint,
    NEW.created_at,
    NEW.updated_at
  );
  RETURN NEW;
END;
$function$;

-- Function: public.odv1_eng_label
CREATE OR REPLACE FUNCTION public.odv1_eng_label(e text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  SELECT CASE lower(coalesce(e,'')) WHEN 'chatgpt' THEN 'OpenAI' WHEN 'deepseek' THEN 'DeepSeek' WHEN 'mimo' THEN 'MiMo' WHEN 'glm' THEN 'GLM' WHEN '' THEN '?' ELSE initcap(e) END
$function$;

-- Function: public.odv1_model_name
CREATE OR REPLACE FUNCTION public.odv1_model_name(m text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
AS $function$
  -- ASK 482 rev 5: a model's display name from its id; the same rule as odv1.js odMName (openai/gpt-6.1-terra reads Terra 6.1).
  SELECT CASE
    WHEN s = '' THEN NULL
    WHEN s ~ '^gpt-[0-9.]+-[a-z]+$' THEN initcap(substring(s from '^gpt-[0-9.]+-([a-z]+)$')) || ' ' || substring(s from '^gpt-([0-9.]+)-')
    ELSE (SELECT string_agg(CASE t WHEN 'glm' THEN 'GLM' WHEN 'mimo' THEN 'MiMo' WHEN 'gpt' THEN 'GPT' WHEN 'deepseek' THEN 'DeepSeek' WHEN 'minimax' THEN 'MiniMax'
                 ELSE CASE WHEN t ~ '^[a-z]' AND t !~ '^v[0-9]' THEN upper(left(t,1)) || substr(t,2) ELSE t END END, ' ' ORDER BY o)
          FROM unnest(string_to_array(s,'-')) WITH ORDINALITY u(t,o)) END
  FROM (SELECT regexp_replace(coalesce(m,''), '^.*/', '') AS s) x
$function$;

-- Function: public.odv1_side_label
CREATE OR REPLACE FUNCTION public.odv1_side_label(e text, m text)
 RETURNS text
 LANGUAGE sql
 STABLE
AS $function$
  -- ASK 482 rev 5: the model's name when the model is known; otherwise the engine label.
  SELECT coalesce(odv1_model_name(m), odv1_eng_label(e))
$function$;

-- Function: public.judge_seat_parse_history
CREATE OR REPLACE FUNCTION public.judge_seat_parse_history(p_roster text[], p_recent_window integer DEFAULT 10)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
AS $function$
DECLARE
  v_out jsonb := '{}'::jsonb;
  v_seat text;
  v_attempts int; v_clean int; v_recent_clean int; v_recent_n int;
BEGIN
  IF p_roster IS NULL OR array_length(p_roster,1) IS NULL THEN
    RAISE EXCEPTION 'judge_seat_parse_history: p_roster is a LIST OF SEAT NAMES and is required. '
      'A count cannot say WHICH seat is dead, and which seat is dead is the whole question.';
  END IF;
  IF p_recent_window IS NULL OR p_recent_window <= 0 THEN
    RAISE EXCEPTION 'judge_seat_parse_history: p_recent_window must be a positive integer. '
      'A count with no window is not a rate and cannot be read.';
  END IF;

  FOREACH v_seat IN ARRAY p_roster LOOP
    -- is_clean IS A DELIBERATE COPY OF aggregate_debate_panel'S PREDICATE, read from
    -- pg_get_functiondef on 2026-08-31. A COPY IS A FORK AND A FORK DRIFTS (BB-0836).
    -- IF THESE TWO EVER DISAGREE, THIS FUNCTION REPORTS A SEAT AS PROVEN THAT QUORUM DOES NOT
    -- COUNT, OR THE REVERSE, AND NOTHING WILL SAY SO. The paired check that compares them over the
    -- same rows is NOT BUILT and is declared open in the return under predicate_drift_unchecked.
    SELECT count(*)::int,
           count(*) FILTER (WHERE COALESCE(
             j.truncated = false
             AND j.verdict_tag IN ('HELD','PARTIAL','BROKEN')
             AND j.defense_standing   IN ('SELF-SUPPORTED','UNBROKEN','KEYSTONE HELD','KEYSTONE NOT CHALLENGED','KEYSTONE BROKEN','ONE LINK FAILED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
             AND j.challenge_standing IN ('SELF-SUPPORTED','UNBROKEN','KEYSTONE HELD','KEYSTONE NOT CHALLENGED','KEYSTONE BROKEN','ONE LINK FAILED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
           , false))::int
      INTO v_attempts, v_clean
      FROM debate_judgments j
     WHERE j.judge_seat = v_seat;

    SELECT count(*)::int,
           count(*) FILTER (WHERE r.is_clean)::int
      INTO v_recent_n, v_recent_clean
      FROM (
        SELECT COALESCE(
                 j.truncated = false
                 AND j.verdict_tag IN ('HELD','PARTIAL','BROKEN')
                 AND j.defense_standing   IN ('SELF-SUPPORTED','UNBROKEN','KEYSTONE HELD','KEYSTONE NOT CHALLENGED','KEYSTONE BROKEN','ONE LINK FAILED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
                 AND j.challenge_standing IN ('SELF-SUPPORTED','UNBROKEN','KEYSTONE HELD','KEYSTONE NOT CHALLENGED','KEYSTONE BROKEN','ONE LINK FAILED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
               , false) AS is_clean
          FROM debate_judgments j
         WHERE j.judge_seat = v_seat
         ORDER BY j.created_at DESC
         LIMIT p_recent_window
      ) r;

    -- A seat with ZERO attempts gets NO clean_recent and NO window. attempts=0 is UNTRIED, and
    -- UNTRIED IS NOT DEAD: an absence with two causes cannot name its cause. Emitting a recent
    -- window of zero-out-of-zero would let a consumer read "no recent clean rows" as a regression.
    IF v_attempts = 0 THEN
      v_out := v_out || jsonb_build_object(v_seat, jsonb_build_object('attempts', 0, 'clean', 0));
    ELSE
      v_out := v_out || jsonb_build_object(v_seat, jsonb_build_object(
        'attempts', v_attempts, 'clean', v_clean,
        'clean_recent', v_recent_clean, 'recent_window', v_recent_n));
    END IF;
  END LOOP;

  RETURN jsonb_build_object(
    'roster', to_jsonb(p_roster),
    'history', v_out,
    'window_requested', p_recent_window,
    'measured_at', now(),
    'predicate_source', 'is_clean COPIED VERBATIM from aggregate_debate_panel, read 2026-08-31: '
      'truncated=false AND verdict_tag IN (HELD,PARTIAL,BROKEN) AND both standings IN '
      '(SELF-SUPPORTED,UNBROKEN,KEYSTONE HELD,KEYSTONE NOT CHALLENGED,KEYSTONE BROKEN,ONE LINK FAILED,PROP-DEPENDENT,COLLAPSED,UNPROVEN).',
    'predicate_drift_unchecked', true,
    'semantic', 'READ-ONLY. Writes nothing, grades nothing, gates no quorum. Feeds '
      'seat_parse_record.js, which turns this into the criterion-8 verdict. A seat absent from '
      'debate_judgments returns attempts 0 clean 0 and NO recent window -- that is UNTRIED, which '
      'is NOT DEAD. recent_window is the number of rows ACTUALLY FOUND, which may be smaller than '
      'window_requested; read the returned window, never the requested one.');
END;
$function$;

-- Function: public.aggregate_debate_panel
CREATE OR REPLACE FUNCTION public.aggregate_debate_panel(p_debate_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_total int; v_clean int; v_unreadable int;
  v_counts int[]; v_top_tag text; v_top int; v_second int;
  v_unrecognised jsonb; v_seats jsonb; v_drv int;
  v_fv text; v_split text;
BEGIN
  IF p_debate_id IS NULL THEN RAISE EXCEPTION 'aggregate_debate_panel: p_debate_id required'; END IF;
  WITH r AS (
    SELECT j.judge_seat, j.verdict_tag, j.drv_uncured,
           COALESCE(j.truncated = false AND j.verdict_tag IN ('HELD','PARTIAL','BROKEN')
             AND j.defense_standing IN ('SELF-SUPPORTED','UNBROKEN','KEYSTONE HELD','KEYSTONE NOT CHALLENGED','KEYSTONE BROKEN','ONE LINK FAILED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
             AND j.challenge_standing IN ('SELF-SUPPORTED','UNBROKEN','KEYSTONE HELD','KEYSTONE NOT CHALLENGED','KEYSTONE BROKEN','ONE LINK FAILED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
             AND COALESCE(j.drv_uncured, 0) = 0, false) AS is_clean,
           COALESCE(j.truncated = false AND j.verdict_tag IN ('HELD','PARTIAL','BROKEN')
             AND j.defense_standing IN ('SELF-SUPPORTED','UNBROKEN','KEYSTONE HELD','KEYSTONE NOT CHALLENGED','KEYSTONE BROKEN','ONE LINK FAILED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
             AND j.challenge_standing IN ('SELF-SUPPORTED','UNBROKEN','KEYSTONE HELD','KEYSTONE NOT CHALLENGED','KEYSTONE BROKEN','ONE LINK FAILED','PROP-DEPENDENT','COLLAPSED','UNPROVEN')
             AND COALESCE(j.drv_uncured, 0) > 0, false) AS drv_out,
           COALESCE(j.truncated = false AND j.verdict_tag IS NOT NULL AND btrim(j.verdict_tag) <> ''
             AND j.verdict_tag NOT IN ('HELD','PARTIAL','BROKEN','UNKNOWN'), false) AS tag_unrecognised
    FROM debate_judgments j WHERE j.debate_id = p_debate_id
  ), tally AS (SELECT verdict_tag, count(*)::int AS n FROM r WHERE is_clean GROUP BY verdict_tag)
  SELECT (SELECT count(*)::int FROM r), (SELECT count(*)::int FROM r WHERE is_clean),
         (SELECT COALESCE(array_agg(n ORDER BY n DESC), ARRAY[]::int[]) FROM tally),
         (SELECT verdict_tag FROM tally ORDER BY n DESC, verdict_tag LIMIT 1),
         (SELECT COALESCE(jsonb_agg(DISTINCT verdict_tag), '[]'::jsonb) FROM r WHERE tag_unrecognised),
         (SELECT COALESCE(jsonb_agg(jsonb_build_object('judge_seat', judge_seat, 'verdict_tag', verdict_tag, 'clean', is_clean, 'drv_uncured', drv_uncured) ORDER BY judge_seat), '[]'::jsonb) FROM r),
         (SELECT count(*)::int FROM r WHERE drv_out)
    INTO v_total, v_clean, v_counts, v_top_tag, v_unrecognised, v_seats, v_drv;
  v_unreadable := v_total - v_clean - v_drv;
  v_top := COALESCE(v_counts[1], 0); v_second := COALESCE(v_counts[2], 0);
  v_split := array_to_string(CASE WHEN COALESCE(array_length(v_counts,1),0) = 0 THEN ARRAY[0,0]
                    WHEN array_length(v_counts,1) = 1 THEN v_counts || ARRAY[0] ELSE v_counts END, '-');
  IF v_unreadable > 0 THEN v_split := v_split || ' (' || v_unreadable || ' unreadable)'; END IF;
  IF v_drv > 0 THEN v_split := v_split || ' (' || v_drv || ' not counted: debate rule)'; END IF;
  -- judge_fix2 item 7: no clean row (no seat counted) is UNGRADED; fewer than 2 clean rows or no majority is CONTESTED.
  IF v_clean = 0 THEN v_fv := 'UNGRADED';
  ELSIF v_clean < 2 OR v_top = v_second THEN v_fv := 'CONTESTED';
  ELSE v_fv := v_top_tag; END IF;
  RETURN jsonb_build_object('debate_id', p_debate_id, 'framework_verdict', v_fv, 'panel_split', v_split,
    'rows_total', v_total, 'rows_clean', v_clean, 'rows_unreadable', v_unreadable, 'rows_not_counted_debate_rule', v_drv,
    'quorum_met', (v_clean >= 2), 'unrecognised_verdict_tags', v_unrecognised, 'seats', v_seats);
END;
$function$;

-- Function: public.derive_debate_outcome
CREATE OR REPLACE FUNCTION public.derive_debate_outcome(p_debate_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_review   constant text := E'UNGRADED — REVIEW';
  v_panel    jsonb;
  v_total    int;
  v_fv       text;
  v_split    text;
  v_judged   text[];
  v_outcome  text;
  v_unmapped boolean := false;
  v_changed  boolean := false;
  v_expected text[];
  v_present  text[];
  v_missing  text[];
  v_extra    text[];
  v_b_fv text; v_b_split text; v_b_out text; v_b_judged text[];
  v_b_pv text; v_b_fp text; v_fp text;
  v_debate_date date;
  v_engine text;
  -- Tie (2026-10-13, operator ruling "2", WALL-0966 1287-1297, BB-5657 item 3): debates created before this
  -- time keep their recorded outcome; moving it back re-derives them.
  v_tie_from constant timestamptz := '2026-10-14 01:45:00+00';
  -- Tie option 1 (ruling 304, BB-8529): a debate created at or after this time resolves an exact tie of counted HELD seats to UNDERDETERMINED.
  v_tie_ge_from constant timestamptz := '2026-10-30 23:00:41+00';
  -- ASK 404 (rulings row 494): a debate created at or after this time (the write time) also takes the tie test when its panel verdict is BROKEN.
  v_broken_tie_from constant timestamptz := '2026-11-18 18:31:16+00';
  v_created  timestamptz;
  v_h int; v_hu int;
  v_counted text[]; v_ud text[]; v_b_ud text[];
  v_cc jsonb; v_block text; v_b_block text; v_side text; v_bad text;
  -- BB-7397 rev 9 DoD 20: the counted seats' majority for the four standings fields.
  v_nc int; v_ds text; v_cl int; v_cs text; v_ccl int;
  v_ds_m boolean; v_cl_m boolean; v_cs_m boolean; v_ccl_m boolean; v_snote text;
  -- pkgCFO: debates created at or after this time read confirmed closing contradictions into the outcome (the write time).
  v_cfo_from constant timestamptz := '2026-11-13 04:23:08+00';
  v_cfo text[];
  -- ASK 488 (operator ruling 10:50 CST 2026-11-19): debates created at or after this time (the write time) take the agreeing RESULT words rule.
  v_agree_from constant timestamptz := '2026-11-19 18:03:57+00';
  v_words text[];
  -- ASK 505: debates created at or after this time (the write time) take C1 (close forfeit takes a win away only) and C0 (standing gate).
  v_505_from constant timestamptz := '2026-11-20 04:44:38+00';
  v_pd int;
  -- ASK 517 S6 (plan rev 4): debates created at or after this time (the write time) also count, in the C0 gate, a counted seat whose last v61
  -- ENGINE RESULT tag lists under BROKEN LINES a line graded LINK BROKEN against the side that would prevail (operator 22:26 CST 11-19).
  v_517_from constant timestamptz := '2026-11-23 13:22:24.408187+00';
  -- Wave AR (Rulings 110, 112, 113, 114, 115; applied live 2026-12-16 12:49:30+00): debates created at or after this cutover timestamp
  -- use Step 2 2-of-3 panel majority directly across counted seats' judgment_result_word(), replacing
  -- d5_outcome_for, ASK 404 tie rules, ASK 488 unanimous-panel rule, and C0's PROP-DEPENDENT clause
  -- (COLLAPSED only), while preserving ASK 517 BROKEN LINES, pkgCFO, KJV Citation Rule, and the
  -- 2-seat 1-1 carveout.
  v_ruling110_from constant timestamptz := '2026-12-16 12:49:30+00';
  v_dw int;
  v_cw int;
  v_uw int;
  v_split_suffix text;
BEGIN
  IF p_debate_id IS NULL THEN
    RAISE EXCEPTION 'derive_debate_outcome: p_debate_id required';
  END IF;

  SELECT framework_verdict, panel_split, outcome, judged_by, debate_date, engine, created_at,
         panel_verdict, panel_fingerprint,
         (SELECT array_agg(DISTINCT e ORDER BY e) FROM unnest(panel_expected) e),
         underdetermined_seats
    INTO v_b_fv, v_b_split, v_b_out, v_b_judged, v_debate_date, v_engine, v_created,
         v_b_pv, v_b_fp, v_expected,
         v_b_ud
    FROM debate_results WHERE id = p_debate_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'derive_debate_outcome: no debate_results row %', p_debate_id;
  END IF;

  SELECT array_agg(DISTINCT judge_seat ORDER BY judge_seat)
    INTO v_present FROM debate_judgments WHERE debate_id = p_debate_id;
  v_present := COALESCE(v_present, ARRAY[]::text[]);

  -- FENCE 1. No judgment rows at all. The quiet case: "not yet". No audit.
  IF cardinality(v_present) = 0 THEN
    RETURN jsonb_build_object(
      'debate_id', p_debate_id, 'written', false, 'rows_total', 0,
      'panel_expected', v_expected,
      'reason', 'NO PANEL ROWS. W-D refuses to write. This is not a verdict and not an error; the panel has not run for this debate.');
  END IF;

  -- FENCE 2. Rows exist but no panel was declared. Historical rows and strays. AUDITS.
  IF v_expected IS NULL OR cardinality(v_expected) = 0 THEN
    PERFORM log_audit_event(
      'W-D REFUSED -- judgment rows on a debate with NO DECLARED PANEL',
      format('derive_debate_outcome: debate %s holds %s judgment row(s) from seat(s) %s, but panel_expected is NULL or empty. NOTHING WRITTEN. framework_verdict left as %L.',
             p_debate_id, cardinality(v_present), v_present, v_b_fv),
      'W-D', truth_today());
    RETURN jsonb_build_object(
      'debate_id', p_debate_id, 'written', false,
      'rows_total', cardinality(v_present), 'seats_present', v_present,
      'panel_expected', NULL,
      'reason', 'NO DECLARED PANEL. panel_expected is NULL or empty, so W-D cannot know what a COMPLETE panel is for this debate and refuses to grade. Historical rows are NULL here permanently. Audited.');
  END IF;

  SELECT array_agg(e ORDER BY e) INTO v_missing
    FROM unnest(v_expected) e WHERE e <> ALL (v_present);
  SELECT array_agg(p ORDER BY p) INTO v_extra
    FROM unnest(v_present) p WHERE p <> ALL (v_expected);

  -- FENCE 2b. BOTH SIDES NON-EMPTY = MISMATCH, not waiting.
  IF v_missing IS NOT NULL AND v_extra IS NOT NULL THEN
    PERFORM log_audit_event(
      'W-D REFUSED -- ROSTER MISMATCH (not a missing seat)',
      format('derive_debate_outcome: debate %s -- panel_expected %s, seats present %s. Missing %s AND unexpected %s at the same time. This is a WIRING or SPELLING error, not a panel still waiting: a seat named one way was dispatched and a seat named another way answered. Check case and whitespace first. NOTHING WRITTEN. framework_verdict left as %L.',
             p_debate_id, v_expected, v_present, v_missing, v_extra, v_b_fv),
      'W-D', truth_today());
    RETURN jsonb_build_object(
      'debate_id', p_debate_id, 'written', false,
      'panel_expected', v_expected, 'seats_present', v_present,
      'seats_missing', v_missing, 'seats_unexpected', v_extra,
      'mismatch', true,
      'reason', 'ROSTER MISMATCH. Seats are missing AND unexpected seats are present at the same time, so this is NOT a panel still waiting -- a seat was dispatched under one name and answered under another. Case and whitespace are the usual causes. Audited.');
  END IF;

  -- FENCE 3. Dispatched seats have not all reported. ALSO the fence that catches a DELETED
  -- judgment row: a deletion makes the roster incomplete and W-D refuses HERE, before the
  -- fingerprint is ever computed. Deletion is caught by the roster, never by panel_fingerprint_match.
  IF v_missing IS NOT NULL THEN
    RETURN jsonb_build_object(
      'debate_id', p_debate_id, 'written', false,
      'panel_expected', v_expected, 'seats_present', v_present,
      'seats_missing', v_missing, 'mismatch', false,
      'rows_total', cardinality(v_present),
      'reason', 'INCOMPLETE PANEL. Seats were dispatched that have not written a judgment row, and no unexpected seat is present, so these seats genuinely have not answered. W-D writes nothing until every dispatched seat has answered, readably or not.');
  END IF;

  -- FENCE 4. A seat voted that was never dispatched. Quorum corruption. AUDITS.
  IF v_extra IS NOT NULL THEN
    PERFORM log_audit_event(
      'W-D REFUSED -- UNDISPATCHED seat wrote a judgment row',
      format('derive_debate_outcome: debate %s expected seats %s but also holds rows from %s. Every expected seat DID answer, so this is an extra voter, not a naming mismatch. NOTHING WRITTEN.',
             p_debate_id, v_expected, v_extra),
      'W-D', truth_today());
    RETURN jsonb_build_object(
      'debate_id', p_debate_id, 'written', false,
      'panel_expected', v_expected, 'seats_present', v_present,
      'seats_unexpected', v_extra, 'mismatch', false,
      'reason', 'UNDISPATCHED SEAT PRESENT. Every expected seat answered AND a seat that was never dispatched also wrote a row; it would have counted toward quorum. W-D refuses. Audited.');
  END IF;

  v_panel := aggregate_debate_panel(p_debate_id);
  v_total := (v_panel->>'rows_total')::int;
  v_fv    := v_panel->>'framework_verdict';
  v_split := v_panel->>'panel_split';

  SELECT array_agg(s->>'judge_seat' ORDER BY s->>'judge_seat')
    INTO v_judged FROM jsonb_array_elements(v_panel->'seats') s;

  -- F10 (BB-6689, ruling BB-6692 (3), option (a)): FLAG ONLY. Which COUNTED seat (the aggregate's clean=true) wrote
  -- UNDERDETERMINED, and where: on its RESULT line (the tie rule's own regex, below) or on a collision row
  -- ("D<n> vs C<m> ...: UNDERDETERMINED", at a line start, real or escaped). Entries "seat:RESULT" and "seat:COLLISION";
  -- NULL when none. Written in the gate below and outside the fingerprint; no verdict, outcome or split reads it.
  SELECT array_agg(s->>'judge_seat') INTO v_counted
    FROM jsonb_array_elements(v_panel->'seats') s WHERE (s->>'clean')::boolean;
  v_nc := cardinality(COALESCE(v_counted, ARRAY[]::text[]));
  SELECT array_agg(x ORDER BY x) INTO v_ud FROM (
    SELECT judge_seat||':RESULT' AS x FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[]))
       AND judgment_result_word(verdict_raw, judge_seat, challenge_standing) = 'UNDERDETERMINED'
    UNION
    SELECT judge_seat||':COLLISION' FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[]))
       AND verdict_raw ~* '(^|\n|\\n)[ \t*_>-]*[DC][0-9]+[^\n\\]*?\mvs\M[^\n\\]*?:[ \t*_]*UNDERDETERMINED') u;

  IF v_created >= v_ruling110_from THEN
    -- Wave AR (Rulings 110, 112, 113) + Wave BB (BUG-R47-3, Ruling 154):
    -- Step 2 strict majority (> 50%, e.g. 2-of-3) directly across all counted seats' Step 1 engine
    -- result words (`judgment_result_word`), preserving the <2 quorum and 2-seat 1-1 contested
    -- ungraded carveout, and computing `v_split` from Step 2 win counts `(v_dw, v_cw, v_uw)`
    -- matching TS `handlers/score_panel.ts` and Dashboard `odv1.js` 1:1 while preserving any
    -- parenthetical suffix (`unreadable` / `not counted: debate rule`) from `v_panel->>'panel_split'`
    -- using `chr(32) || chr(40)` for balanced dollar-quoted parentheses (operational_doc s21).
    IF v_nc < 2 OR (v_nc = 2 AND v_fv = 'CONTESTED') THEN
      v_outcome := v_review;
    ELSE
      SELECT count(*) FILTER (WHERE judgment_result_word(verdict_raw, judge_seat, challenge_standing) = 'DEFENDER WINS'),
             count(*) FILTER (WHERE judgment_result_word(verdict_raw, judge_seat, challenge_standing) = 'CHALLENGER WINS')
        INTO v_dw, v_cw
        FROM debate_judgments
       WHERE debate_id = p_debate_id AND judge_seat = ANY (v_counted);
      v_uw := GREATEST(0, v_nc - v_dw - v_cw);
      v_split_suffix := CASE
        WHEN strpos(COALESCE(v_split, ''), chr(32) || chr(40)) > 0
        THEN substr(v_split, strpos(v_split, chr(32) || chr(40)))
        ELSE ''
      END;
      -- WALL-17791 R1: when a seat is not counted for left-out layers and the two remaining
      -- counted seats carry different Step 1 judgment_result_word() values (even under the same
      -- verdict_tag, e.g. PARTIAL/CHALLENGER WINS vs PARTIAL/UNDERDETERMINED), store v_review.
      IF v_nc = 2 AND v_dw < 2 AND v_cw < 2 AND v_uw < 2 AND EXISTS (
        SELECT 1 FROM debate_judgments
         WHERE debate_id = p_debate_id
           AND coalesce(drv_uncured, 0) > 0
           AND verdict_raw ~* '^\s*NOT COUNTED:\s*[0-9]+\s+(RULINGS WITHOUT LAYERS|ITEMS WITHOUT A GRADE):'
      ) THEN
        v_outcome := v_review;
        v_split := CASE
          WHEN v_uw > 0 THEN v_dw::text || '-' || v_cw::text || '-' || v_uw::text || v_split_suffix
          ELSE '1-1' || v_split_suffix
        END;
      ELSIF v_dw * 2 > v_nc THEN
        v_outcome := 'DEFENDER PREVAILS';
        v_split := v_dw::text || '-' || (v_nc - v_dw)::text || v_split_suffix;
      ELSIF v_cw * 2 > v_nc THEN
        v_outcome := 'CHALLENGER PREVAILS';
        v_split := v_cw::text || '-' || (v_nc - v_cw)::text || v_split_suffix;
      ELSE
        v_outcome := 'UNDERDETERMINED';
        IF v_uw = v_nc THEN
          v_split := v_dw::text || '-' || v_cw::text || '-' || v_uw::text || v_split_suffix;
        ELSIF v_uw = 0 THEN
          v_split := GREATEST(v_dw, v_cw)::text || '-' || LEAST(v_dw, v_cw)::text || v_split_suffix;
        ELSE
          v_split := v_dw::text || '-' || v_cw::text || '-' || v_uw::text || v_split_suffix;
        END IF;
      END IF;
    END IF;
  ELSE
    v_outcome := d5_outcome_for(v_fv);

    -- TIE: the panel verdict is HELD or PARTIAL and most of its counted seats of that verdict wrote RESULT: UNDERDETERMINED (BB-8634 S3).
    -- ASK 404 (rulings row 494): from v_broken_tie_from a BROKEN panel takes the same test. A counted BROKEN seat's word is UNDERDETERMINED
    -- when its challenge is not SELF-SUPPORTED (rd386). A majority or an exact half gives UNDERDETERMINED; CFO and the citation rule still decide after it.
    IF (v_fv IN ('HELD', 'PARTIAL') AND v_created >= v_tie_from) OR (v_fv = 'BROKEN' AND v_created >= v_broken_tie_from) THEN
      -- Option 2 (BB-6965/6969): a seat with uncured debate rule violations counts toward the tie no more than toward the verdict.
      SELECT count(*) FILTER (WHERE verdict_tag = v_fv AND NOT coalesce(truncated, false) AND coalesce(drv_uncured, 0) = 0),
             count(*) FILTER (WHERE verdict_tag = v_fv AND NOT coalesce(truncated, false) AND coalesce(drv_uncured, 0) = 0
               AND judgment_result_word(verdict_raw, judge_seat, challenge_standing) = 'UNDERDETERMINED')
        INTO v_h, v_hu FROM debate_judgments WHERE debate_id = p_debate_id;
      IF v_hu * 2 > v_h OR (v_created >= v_tie_ge_from AND v_h > 0 AND v_hu * 2 = v_h) THEN
        v_outcome := 'UNDERDETERMINED';
      END IF;
    END IF;

    -- ASK 488 (operator ruling 10:50 CST 2026-11-19, W1 9666 PROPOSAL A): when at least two seats counted and every counted seat's
    -- RESULT word (judgment_result_word, as the TIE rule reads it) is readable and the same, that word is the outcome, even if the tags split.
    -- DEFENDER WINS keeps WEAKENED on a PARTIAL panel (same side). pkgCFO and the citation rule still decide after it.
    IF v_created >= v_agree_from AND v_nc >= 2 THEN
      SELECT array_agg(judgment_result_word(verdict_raw, judge_seat, challenge_standing)) INTO v_words
        FROM debate_judgments WHERE debate_id = p_debate_id AND judge_seat = ANY (v_counted);
      IF cardinality(v_words) = v_nc AND array_position(v_words, NULL) IS NULL
         AND (SELECT count(DISTINCT w) FROM unnest(v_words) w) = 1 THEN
        v_outcome := CASE v_words[1]
          WHEN 'UNDERDETERMINED' THEN 'UNDERDETERMINED'
          WHEN 'CHALLENGER WINS' THEN 'CHALLENGER PREVAILS'
          WHEN 'DEFENDER WINS' THEN CASE WHEN v_outcome = 'DEFENDER PREVAILS, WEAKENED' THEN v_outcome ELSE 'DEFENDER PREVAILS' END
          ELSE v_outcome END;
      END IF;
    END IF;
  END IF;

  -- pkgCFO (ASK 167, ASK 178): a confirmed closing contradiction forfeits the debate for the side that made it.
  -- Both sides: UNDERDETERMINED. The challenger alone: DEFENDER PREVAILS. A review outcome stays. Read before the citation rule.
  IF v_created >= v_cfo_from AND v_outcome IS NOT NULL AND v_outcome <> v_review THEN
    v_cfo := cfo_sides(p_debate_id);
    IF v_created >= v_505_from THEN
      -- ASK 505 C1 (operator card "Both sides (B)", 04:36:09Z 11-20): the forfeit only takes a win away from the side that made it.
      IF v_cfo @> ARRAY['DEFENDER'] AND v_outcome IN ('DEFENDER PREVAILS', 'DEFENDER PREVAILS, WEAKENED') THEN v_outcome := 'UNDERDETERMINED'; END IF;
      IF v_cfo @> ARRAY['CHALLENGER'] AND v_outcome = 'CHALLENGER PREVAILS' THEN v_outcome := 'UNDERDETERMINED'; END IF;
    ELSIF v_cfo @> ARRAY['DEFENDER','CHALLENGER'] THEN v_outcome := 'UNDERDETERMINED';
    ELSIF v_cfo @> ARRAY['CHALLENGER'] AND v_outcome <> 'DEFENDER PREVAILS, WEAKENED' THEN v_outcome := 'DEFENDER PREVAILS';
    ELSIF v_cfo @> ARRAY['DEFENDER'] THEN v_outcome := 'CHALLENGER PREVAILS';
    END IF;
  END IF;

  -- ASK 505 C0 + Wave AR Ruling 112 amendment:
  -- Historical rows (v_505_from .. < v_ruling110_from): PROP-DEPENDENT or COLLAPSED (or ASK 517 BROKEN LINES) on >= 2 seats forces UNDERDETERMINED.
  -- New rows (>= v_ruling110_from): ONLY COLLAPSED (2+ strikes) or ASK 517 BROKEN LINES on >= 2 seats forces UNDERDETERMINED (PROP-DEPENDENT counts as survived).
  IF v_created >= v_505_from AND v_outcome IN ('DEFENDER PREVAILS', 'DEFENDER PREVAILS, WEAKENED', 'CHALLENGER PREVAILS') THEN
    SELECT count(*) INTO v_pd FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[]))
       AND (
         CASE
           WHEN v_created >= v_ruling110_from THEN
             (CASE WHEN v_outcome = 'CHALLENGER PREVAILS' THEN challenge_standing ELSE defense_standing END ~* '^\s*COLLAPSED\M')
           ELSE
             (CASE WHEN v_outcome = 'CHALLENGER PREVAILS' THEN challenge_standing ELSE defense_standing END ~* '^\s*(PROP-DEPENDENT|COLLAPSED)\M')
         END
         OR (
           v_created >= v_517_from
           AND EXISTS (
             SELECT 1
               FROM (
                 SELECT substring(t.x[2] from 'BROKEN LINES ([^;]*)') AS bl
                   FROM regexp_matches(verdict_raw, '\[AUDIT v61: ENGINE RESULT -- SEAT: ([^;\]]*); ([^\]]*)\]', 'g') WITH ORDINALITY AS t(x, n)
                  WHERE t.x[1] = judge_seat
                  ORDER BY t.n DESC
                  LIMIT 1
               ) z
              WHERE position(
                CASE WHEN v_outcome = 'CHALLENGER PREVAILS' THEN 'CHALLENGER LINK BROKEN' ELSE 'DEFENDER LINK BROKEN' END
                IN coalesce(z.bl, '')
              ) > 0
           )
         )
       );
    IF v_pd >= 2 THEN v_outcome := 'UNDERDETERMINED'; END IF;
  END IF;

  -- CITATION RULE (BB-6795 J2; ruled BB-6799, BB-6805, BB-6828, BB-6830). A side that would prevail with a load-bearing quotation
  -- (an [L1] quotation in a LINK block of its link round, the link not conceded) whose wording is NOT FOUND in the book named, or
  -- whose cited verse does not exist, does not prevail: the outcome is the review value and citation_block records why. Same test for
  -- both sides. WORDS ARE AT <ref> does not trip it. A check that did not run holds a prevail to review too (BB-6833). NULL = before J2.
  SELECT citation_check, citation_block INTO v_cc, v_b_block FROM debate_results WHERE id = p_debate_id;
  v_block := NULL;
  v_side := CASE WHEN v_outcome IN ('DEFENDER PREVAILS', 'DEFENDER PREVAILS, WEAKENED') THEN 'DEFENDER'
                 WHEN v_outcome = 'CHALLENGER PREVAILS' THEN 'CHALLENGER' END;
  IF v_cc IS NOT NULL AND v_side IS NOT NULL AND coalesce((v_cc->>'unavailable')::boolean, false) THEN
    v_block := 'citation check unavailable';
    v_outcome := v_review;
  ELSIF v_cc IS NOT NULL THEN
    IF v_side IS NOT NULL THEN
      SELECT string_agg((e->>'ref')||' ('||(e->>'status')||', LINK '||coalesce(e->>'link','?')||', '||(e->>'round')||')', '; ' ORDER BY o)
        INTO v_bad FROM jsonb_array_elements(coalesce(v_cc->'items', '[]'::jsonb)) WITH ORDINALITY AS t(e, o)
       WHERE e->>'side' = v_side AND coalesce((e->>'load_bearing')::boolean, false)
         AND (e->>'status' LIKE 'WORDING NOT FOUND IN %' OR e->>'status' = 'CITED VERSE DOES NOT EXIST');
      IF v_bad IS NOT NULL THEN
        v_block := v_side||' would prevail on load-bearing quotation(s) the KJV citation check could not find: '||v_bad;
        v_outcome := v_review;
      END IF;
    END IF;
  END IF;
  IF v_block IS NOT NULL AND v_block IS DISTINCT FROM v_b_block THEN
    PERFORM log_audit_event('W-D CITATION RULE', format('derive_debate_outcome: debate %s: %s. outcome written as %L.', p_debate_id, v_block, v_outcome), 'W-D', truth_today());
  END IF;

  IF v_outcome IS NULL THEN
    v_unmapped := true;
    v_outcome  := v_review;
    PERFORM log_audit_event(
      'W-D UNMAPPED framework_verdict -- outcome forced to review',
      format('derive_debate_outcome: debate %s produced framework_verdict %L, which the D5 map does not cover. outcome written as the review value so it is never NULL. panel_split %L, rows_total %s.',
             p_debate_id, v_fv, v_split, v_total),
      'W-D', truth_today());
  END IF;

  -- AMENDMENT ONE. FIVE fields: exactly the set aggregate_debate_panel reads.
  -- Option 2 (BB-6971): drv_uncured, which aggregate_debate_panel now also reads, joins the line only when it is not NULL, so every
  -- stamp made before 5B recomputes byte-identical.
  SELECT md5(coalesce(string_agg(
           judge_seat||'|'||coalesce(verdict_tag,'<null>')||'|'||truncated::text
           ||'|'||coalesce(defense_standing,'<null>')||'|'||coalesce(challenge_standing,'<null>')
           ||CASE WHEN drv_uncured IS NOT NULL THEN '|drv='||drv_uncured::text ELSE '' END,
           chr(10) ORDER BY judge_seat, verdict_tag, truncated, defense_standing, challenge_standing),''))
    INTO v_fp FROM debate_judgments WHERE debate_id = p_debate_id;

  -- BB-7397 rev 9 DoD 20 (rulings BB-7607 item 3; amendments BB-7615 and BB-7621): the row's four standings fields carry the COUNTED
  -- seats' majority value for each field (the aggregate's clean=true), written at the FIRST STAMP ONLY in the UPDATE below. A field that no
  -- value holds for more than half of the counted seats stays null, and one line appended to review_notes names each counted seat's four
  -- values. The single judge's values never enter these fields; they stay in independent_verdict_raw. A row stamped before keeps its values.
  SELECT x, true INTO v_ds, v_ds_m FROM (SELECT defense_standing AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE c * 2 > v_nc;
  SELECT x, true INTO v_cl, v_cl_m FROM (SELECT conceded_links AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE c * 2 > v_nc;
  SELECT x, true INTO v_cs, v_cs_m FROM (SELECT challenge_standing AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE c * 2 > v_nc;
  SELECT x, true INTO v_ccl, v_ccl_m FROM (SELECT challenger_conceded_links AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE c * 2 > v_nc;
  IF NOT (COALESCE(v_ds_m, false) AND COALESCE(v_cl_m, false) AND COALESCE(v_cs_m, false) AND COALESCE(v_ccl_m, false)) THEN
    SELECT '[AUDIT v21: PANEL STANDINGS -- no majority among the '||v_nc||' counted seat(s) on '
           ||concat_ws(', ', CASE WHEN NOT COALESCE(v_ds_m, false) THEN 'defense_standing' END, CASE WHEN NOT COALESCE(v_cl_m, false) THEN 'conceded_links' END,
                       CASE WHEN NOT COALESCE(v_cs_m, false) THEN 'challenge_standing' END, CASE WHEN NOT COALESCE(v_ccl_m, false) THEN 'challenger_conceded_links' END)
           ||'; left null. Counted seats (defense standing, conceded, challenge standing, challenger conceded): '
           ||COALESCE(string_agg(judge_seat||' '||COALESCE(defense_standing, 'null')||', '||COALESCE(conceded_links::text, 'null')||', '
                      ||COALESCE(challenge_standing, 'null')||', '||COALESCE(challenger_conceded_links::text, 'null'), '; ' ORDER BY judge_seat), 'none')||'.]'
      INTO v_snote FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[]));
  END IF;

  -- pkgODD (operator 10:14 CST 2026-11-07; W3 2877, rulings item 11): an exact even split of the counted seats on a standing is written TIE, not null.
  IF NOT COALESCE(v_ds_m, false) AND v_nc > 0 AND v_nc % 2 = 0 AND (SELECT count(*) FROM (SELECT defense_standing AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE x IS NOT NULL AND c * 2 = v_nc) = 2 THEN
    v_ds := 'TIE'; v_snote := concat_ws(' ', v_snote, '[pkgODD: defense_standing written TIE, exact split of the '||v_nc||' counted seats.]');
  END IF;
  IF NOT COALESCE(v_cs_m, false) AND v_nc > 0 AND v_nc % 2 = 0 AND (SELECT count(*) FROM (SELECT challenge_standing AS x, count(*) AS c FROM debate_judgments
     WHERE debate_id = p_debate_id AND judge_seat = ANY (COALESCE(v_counted, ARRAY[]::text[])) GROUP BY 1) t WHERE x IS NOT NULL AND c * 2 = v_nc) = 2 THEN
    v_cs := 'TIE'; v_snote := concat_ws(' ', v_snote, '[pkgODD: challenge_standing written TIE, exact split of the '||v_nc||' counted seats.]');
  END IF;

  -- AMENDMENT THREE (BB-7397, ruled BB-7402): framework_verdict is the panel's verdict. W-D writes it at the
  -- FIRST STAMP ONLY, in the same UPDATE and from the same value as panel_verdict, and never again; a row
  -- stamped before this amendment keeps the value it holds (no regrade, BB-7148). The single judge's reading
  -- stays in independent_verdict_raw and is shown as SECOND OPINION. The first stamp is already a trigger of
  -- the condition below (v_b_pv IS NULL), so framework_verdict needs no clause of its own there.
  IF v_b_pv     IS NULL
  OR v_b_split  IS DISTINCT FROM v_split
  OR v_b_out    IS DISTINCT FROM v_outcome
  OR v_b_judged IS DISTINCT FROM v_judged
  OR v_b_ud     IS DISTINCT FROM v_ud
  OR v_b_block  IS DISTINCT FROM v_block THEN
    UPDATE debate_results
       SET panel_split       = v_split,
           outcome           = v_outcome,
           judged_by         = v_judged,
           underdetermined_seats = v_ud,
           citation_block    = v_block,
           panel_verdict     = COALESCE(panel_verdict, v_fv),
           framework_verdict = CASE WHEN panel_verdict IS NULL THEN v_fv ELSE framework_verdict END,
           panel_fingerprint = CASE WHEN panel_verdict IS NULL THEN v_fp ELSE panel_fingerprint END,
           defense_standing  = CASE WHEN panel_verdict IS NULL THEN v_ds ELSE defense_standing END,
           conceded_links    = CASE WHEN panel_verdict IS NULL THEN v_cl ELSE conceded_links END,
           challenge_standing = CASE WHEN panel_verdict IS NULL THEN v_cs ELSE challenge_standing END,
           challenger_conceded_links = CASE WHEN panel_verdict IS NULL THEN v_ccl ELSE challenger_conceded_links END,
           review_notes      = CASE WHEN panel_verdict IS NULL AND v_snote IS NOT NULL THEN concat_ws(' ', review_notes, v_snote) ELSE review_notes END
     WHERE id = p_debate_id;
    v_changed := true;
  END IF;

  RETURN jsonb_build_object(
    'debate_id',                  p_debate_id,
    'debate_date',                v_debate_date,
    'engine',                     v_engine,
    'written',                    true,
    'changed',                    v_changed,
    'framework_verdict',          v_b_fv,
    'panel_verdict',              COALESCE(v_b_pv, v_fv),
    'panel_fingerprint',          COALESCE(v_b_fp, v_fp),
    'panel_fingerprint_recomputed', v_fp,
    'panel_fingerprint_match',    (COALESCE(v_b_fp, v_fp) IS NOT DISTINCT FROM v_fp),
    'panel_split',                v_split,
    'outcome',                    v_outcome,
    'judged_by',                  v_judged,
    'underdetermined_seats',      v_ud,
    'citation_block',             v_block,
    'close_forfeit',              v_cfo,
    'panel_expected',             v_expected,
    'unmapped_framework_verdict', v_unmapped,
    'rows_total',                 v_total,
    'rows_clean',                 (v_panel->>'rows_clean')::int,
    'quorum_met',                 (v_panel->>'quorum_met')::boolean,
    'rows_unreadable',            (v_panel->>'rows_unreadable')::int,
    'unrecognised_verdict_tags',  v_panel->'unrecognised_verdict_tags',
    'seats',                      v_panel->'seats',
    'seats_semantic', 'EVERY judgment row with the aggregate''s own word on whether it COUNTED. A seat with clean=false did NOT count toward the verdict. THREE STATES, NOT TWO: counted; not counted with truncated=true (the write guard quarantined it); not counted with truncated=false (its verdict_tag was unreadable -- either listed in unrecognised_verdict_tags, or UNKNOWN, which the aggregate does NOT list). Read this array, never infer an uncounted seat from truncated alone.',
    'underdetermined_seats_semantic', 'FLAG ONLY (F10, BB-6692). Counted seats that wrote UNDERDETERMINED, as seat:RESULT (its RESULT line) or seat:COLLISION (a collision row). NULL when none. It changes no verdict, outcome, split or fingerprint; it shows how much of a clean outcome the judgment tables left open.',
    'judged_by_semantic', 'EVERY seat that returned a judgment row, clean or not, and it EQUALS panel_expected -- W-D does not reach this point otherwise.',
    'framework_verdict_semantic', 'THE DEBATE''S VERDICT, which is the panel''s (BB-7397, BB-7402). The flow inserts it null; W-D writes the panel verdict at the first stamp, beside panel_verdict and from the same value, and never after. Rows stamped before this amendment keep the single judge''s tag (not regraded). The single judge''s reading is a SECOND OPINION, kept in independent_verdict_raw. The return key framework_verdict above is the value as read before this call.',
    'panel_verdict_semantic', 'THE PANEL''S VERDICT, STAMPED ONCE AND FROZEN at the first complete-panel write. panel_fingerprint is the digest AS STAMPED; panel_fingerprint_recomputed is the digest of the panel AS IT STANDS NOW; panel_fingerprint_match is false when a judgment row has been edited since the stamp. A DELETED judgment row does NOT reach these keys -- it makes the roster incomplete and W-D refuses at the INCOMPLETE PANEL fence, so deletion is caught by the roster, not by the digest. AN INSERTED judgment row does not reach them either: the added seat is undispatched, so W-D refuses at the UNDISPATCHED SEAT PRESENT fence -- insertion is handled by REFUSAL, not by the digest. The ONE path on which an inserted row reaches these keys is a composite edit that ALSO adds the new seat to panel_expected, so that every fence passes; on that path match is FALSE and it is the only thing standing between a silently grown panel and a caller. panel_split, outcome and judged_by are NOT part of the stamp: they are LIVE re-reads of the judgment rows as they stand at each call, and W-D rewrites them on every call where they differ. When panel_fingerprint_match is FALSE those three fields describe a panel that has MOVED since the stamp and NO LONGER describe the stamped panel -- a row reading panel_verdict=HELD beside outcome=CHALLENGER PREVAILS is the footprint of the tamper, kept in the row on purpose so the signal is not confined to a return key nobody stores (Advisor_C BB-1848 s2). panel_fingerprint is a digest of the PANEL CONTENT -- the five fields above -- and is NEVER a debate identifier: two debates whose panels are identical field for field carry IDENTICAL stamps, by design. Scope to one debate is supplied by the WHERE debate_id clause in the recompute, not by the digest. CAVEAT: digest-unchanged implies outcome-unchanged; digest-changed does NOT imply outcome-changed. TIE BRANCH EXCEPTION: on a debate created at or after v_tie_from whose panel verdict is HELD or PARTIAL (or BROKEN, on a debate created at or after v_broken_tie_from, ASK 404), outcome also depends on the RESULT lines in verdict_raw of the seats of that verdict, which the digest does not cover; there, digest-unchanged does NOT imply outcome-unchanged. ASK 488 EXCEPTION: on a debate created at or after v_agree_from, outcome also depends on the RESULT words of every counted seat (agreeing words decide it), which the digest does not cover; there too, digest-unchanged does NOT imply outcome-unchanged. WAVE AR EXCEPTION: on a debate created at or after v_ruling110_from (Rulings 110, 112, 113), outcome is computed by Step 2 strict majority over counted seats'' Step 1 judgment_result_word() values, so digest-unchanged does NOT imply outcome-unchanged.',
    'write_semantic',     'W-D is the SOLE writer of panel_split, outcome, judged_by, and of panel_verdict/panel_fingerprint AT FIRST STAMP ONLY. It writes framework_verdict at FIRST STAMP ONLY, equal to panel_verdict (AMENDMENT THREE). At FIRST STAMP ONLY it also writes defense_standing, conceded_links, challenge_standing and challenger_conceded_links, each the majority of the counted seats, null with a review_notes line where none holds a majority (BB-7397 rev 9 DoD 20). COMPLETE PANEL (this fence) and READABLE PANEL (W-C) are two different measurements and neither can do the other job. WAVE AR + WAVE BB (v_ruling110_from, BUG-R47-3, Ruling 154): Step 2 strict majority over counted seats'' judgment_result_word() decides both outcome and panel_split (matching TS handlers/score_panel.ts), with pkgCFO, COLLAPSED + ASK 517 BROKEN LINES, and KJV Citation Rule applied on top.');
END;
$function$;

-- Function: public.record_debate_row
CREATE OR REPLACE FUNCTION public.record_debate_row(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_cols text;
  v_set_cols text;
  v_id uuid;
  v_existing_quar text;
  v_qid uuid;
  v_marked int := 0;
  v_upd int := 0;
  v_salvage_replaced boolean := false;
BEGIN
  IF payload IS NULL OR jsonb_typeof(payload) <> 'object' THEN
    RAISE EXCEPTION 'record_debate_row: payload must be a json object';
  END IF;
  IF COALESCE(length(payload->>'topic'),0) < 3 THEN
    RAISE EXCEPTION 'record_debate_row: topic required';
  END IF;
  IF COALESCE(length(payload->>'engine'),0) < 1 THEN
    RAISE EXCEPTION 'record_debate_row: engine required';
  END IF;

  SELECT string_agg(quote_ident(k), ', ')
    INTO v_cols
  FROM jsonb_object_keys(payload) k
  WHERE k IN (SELECT column_name FROM information_schema.columns
              WHERE table_schema='public' AND table_name='debate_results')
    AND k NOT IN ('id','created_at');

  IF v_cols IS NULL THEN
    RAISE EXCEPTION 'record_debate_row: payload carried no known debate_results columns';
  END IF;

  EXECUTE format(
    'INSERT INTO debate_results (%s) SELECT %s FROM jsonb_populate_record(null::debate_results, $1) ON CONFLICT (run_token) WHERE run_token IS NOT NULL DO NOTHING RETURNING id',
    v_cols, v_cols)
  USING payload INTO v_id;

  IF v_id IS NULL THEN
    SELECT id, quarantine_reason
      INTO v_id, v_existing_quar
      FROM debate_results
     WHERE run_token = payload->>'run_token';

    IF v_id IS NOT NULL
       AND left(COALESCE(v_existing_quar, ''), 8) = 'SALVAGE:'
       AND left(COALESCE(payload->>'quarantine_reason', ''), 8) <> 'SALVAGE:'
    THEN
      SELECT string_agg(format('%I = src.%I', k, k), ', ')
        INTO v_set_cols
      FROM jsonb_object_keys(payload) k
      WHERE k IN (SELECT column_name FROM information_schema.columns
                  WHERE table_schema='public' AND table_name='debate_results')
        AND k NOT IN ('id', 'created_at', 'run_token', 'quarantine_reason', 'data_class');

      IF v_set_cols IS NOT NULL THEN
        EXECUTE format(
          'UPDATE debate_results AS t SET %s, quarantine_reason = NULL, data_class = COALESCE(NULLIF(btrim($1->>''data_class''), ''''), ''study'') FROM (SELECT * FROM jsonb_populate_record(null::debate_results, $1)) AS src WHERE t.id = $2 AND left(COALESCE(t.quarantine_reason, ''''), 8) = ''SALVAGE:''',
          v_set_cols)
        USING payload, v_id;
      ELSE
        UPDATE debate_results
           SET quarantine_reason = NULL,
               data_class = COALESCE(NULLIF(btrim(payload->>'data_class'), ''), 'study')
         WHERE id = v_id
           AND left(COALESCE(quarantine_reason, ''), 8) = 'SALVAGE:';
      END IF;

      GET DIAGNOSTICS v_upd = ROW_COUNT;
      IF v_upd > 0 THEN
        v_salvage_replaced := true;
      ELSE
        RETURN jsonb_build_object(
          'id', v_id,
          'recorded', true,
          'existing', true,
          'queue_id', NULL,
          'queue_marked', 0
        );
      END IF;
    ELSE
      RETURN jsonb_build_object(
        'id', v_id,
        'recorded', true,
        'existing', true,
        'queue_id', NULL,
        'queue_marked', 0
      );
    END IF;
  END IF;

  BEGIN
    v_qid := NULLIF(payload->>'queue_id','')::uuid;
  EXCEPTION WHEN others THEN
    v_qid := NULL;
  END;

  IF v_qid IS NOT NULL THEN
    UPDATE debate_queue
       SET status         = 'complete',
           completed_at   = now(),
           result_exec_id = COALESCE(result_exec_id, v_id::text)
     WHERE id = v_qid
       AND status IN ('pending','running');
    GET DIAGNOSTICS v_marked = ROW_COUNT;
  END IF;

  IF v_salvage_replaced THEN
    RETURN jsonb_build_object(
      'id', v_id,
      'recorded', true,
      'existing', true,
      'salvage_replaced', true,
      'queue_id', v_qid,
      'queue_marked', v_marked
    );
  END IF;

  RETURN jsonb_build_object(
    'id', v_id,
    'recorded', true,
    'queue_id', v_qid,
    'queue_marked', v_marked
  );
END;
$function$;

-- Function: public.odv1_update_debate_row_post_panel
CREATE OR REPLACE FUNCTION public.odv1_update_debate_row_post_panel(p_debate_id uuid, p_defender_chain_mark text DEFAULT NULL::text, p_challenger_chain_mark text DEFAULT NULL::text, p_conceded_split jsonb DEFAULT NULL::jsonb, p_independent_verdict_raw text DEFAULT NULL::text, p_judge_model text DEFAULT NULL::text, p_review_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_updated integer := 0;
BEGIN
  IF p_debate_id IS NULL THEN
    RAISE EXCEPTION 'odv1_update_debate_row_post_panel requires non-null p_debate_id';
  END IF;

  UPDATE public.debate_results
     SET defender_chain_mark = coalesce(nullif(btrim(p_defender_chain_mark), ''), defender_chain_mark),
         challenger_chain_mark = coalesce(nullif(btrim(p_challenger_chain_mark), ''), challenger_chain_mark),
         conceded_split = coalesce(p_conceded_split, conceded_split),
         independent_verdict_raw = coalesce(nullif(p_independent_verdict_raw, ''), independent_verdict_raw),
         judge_model = coalesce(nullif(btrim(p_judge_model), ''), judge_model),
         review_notes = coalesce(nullif(btrim(p_review_notes), ''), review_notes)
   WHERE id = p_debate_id;

  GET DIAGNOSTICS v_updated = ROW_COUNT;

  RETURN jsonb_build_object(
    'ok', v_updated = 1,
    'written', v_updated = 1,
    'debate_id', p_debate_id,
    'updated', v_updated
  );
END
$function$;

-- Function: public.record_debate_row_tokens
CREATE OR REPLACE FUNCTION public.record_debate_row_tokens(p_run_token text, p_input bigint, p_output bigint, p_cache_write bigint, p_cache_read bigint, p_calls jsonb DEFAULT NULL::jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_n integer; v_c jsonb;
BEGIN
  UPDATE debate_results
     SET input_tokens = p_input,
         output_tokens = p_output,
         cache_write_tokens = p_cache_write,
         cache_read_tokens = p_cache_read
   WHERE run_token = p_run_token
     AND created_at > now() - interval '6 hours'
     AND p_input IS NOT NULL
     AND (
       p_output >= coalesce(output_tokens, 0)
       OR (p_calls IS NOT NULL AND jsonb_typeof(p_calls) = 'array' AND jsonb_array_length(p_calls) > 0)
     );
  GET DIAGNOSTICS v_n = ROW_COUNT;

  IF p_calls IS NOT NULL AND jsonb_typeof(p_calls) = 'array' THEN
    SELECT coalesce(jsonb_agg(e.x || jsonb_build_object('usd', e.usd, 'src', e.src) ORDER BY e.ord), '[]'::jsonb)
      INTO v_c
      FROM (
        SELECT
          c.x,
          c.ord,
          CASE
            WHEN (c.x ? 'b') AND (
              coalesce((c.x->>'b')::numeric, 0) > 0
              OR (coalesce((c.x->>'i')::numeric, 0) = 0 AND coalesce((c.x->>'o')::numeric, 0) = 0)
            ) THEN (c.x->>'b')::numeric
            WHEN p.model IS NOT NULL THEN round(
              (
                coalesce((c.x->>'i')::numeric, 0) * p.input_per_m
                + coalesce((c.x->>'cr')::numeric, 0) * coalesce(p.cache_read_per_m, p.input_per_m)
                + coalesce((c.x->>'w5')::numeric, 0) * coalesce(p.cache_write_5m_per_m, p.input_per_m)
                + coalesce((c.x->>'w1')::numeric, 0) * coalesce(p.cache_write_1h_per_m, p.input_per_m)
                + coalesce((c.x->>'o')::numeric, 0) * p.output_per_m
              ) / 1000000
              * CASE
                  WHEN p.peak_mult IS NULL THEN 1
                  WHEN (c.x->>'t') IS NULL THEN p.peak_mult
                  WHEN extract(isodow FROM to_timestamp((c.x->>'t')::bigint) AT TIME ZONE 'UTC') < 6
                   AND extract(hour FROM to_timestamp((c.x->>'t')::bigint) AT TIME ZONE 'UTC')::int = ANY(p.peak_utc_hours)
                    THEN p.peak_mult
                  ELSE 1
                END,
              6
            )
            ELSE NULL
          END AS usd,
          CASE
            WHEN (c.x ? 'b') AND (
              coalesce((c.x->>'b')::numeric, 0) > 0
              OR (coalesce((c.x->>'i')::numeric, 0) = 0 AND coalesce((c.x->>'o')::numeric, 0) = 0)
            ) THEN 'billed'
            WHEN p.model IS NOT NULL THEN 'price list'
            ELSE 'no price'
          END AS src
        FROM jsonb_array_elements(p_calls) WITH ORDINALITY c(x, ord)
        CROSS JOIN LATERAL (
          SELECT regexp_replace(
                   regexp_replace(
                     regexp_replace(lower(btrim(coalesce(c.x->>'m', ''))), '^models/', ''),
                     '^(?:openai|google|anthropic|x-ai|xiaomi|deepseek|qwen|meta)/', ''
                   ),
                   '^(claude-[a-z-]+-)(\d+)\.(\d+)', '\1\2-\3'
                 ) AS nm
        ) n
        LEFT JOIN LATERAL (
          SELECT mp.*
            FROM model_prices mp
           WHERE n.nm <> ''
             AND mp.model = n.nm
        ) p ON true
      ) e;

    UPDATE debate_results
       SET call_costs = v_c,
           run_cost_usd = (SELECT sum((y->>'usd')::numeric) FROM jsonb_array_elements(v_c) y)
     WHERE run_token = p_run_token
       AND created_at > now() - interval '6 hours';
  END IF;

  RETURN v_n;
END
$function$;

-- Function: public.record_debate_judgment
CREATE OR REPLACE FUNCTION public.record_debate_judgment(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_all  text;
  v_upd  text;
  v_id bigint;
  v_truncated boolean;
  v_was_update boolean;
  v_known int;
BEGIN
  IF payload IS NULL OR jsonb_typeof(payload) <> 'object' THEN
    RAISE EXCEPTION 'record_debate_judgment: payload must be a json object';
  END IF;
  IF COALESCE(length(payload->>'debate_id'),0) < 1 THEN
    RAISE EXCEPTION 'record_debate_judgment: debate_id required';
  END IF;
  IF COALESCE(length(payload->>'judge_seat'),0) < 1 THEN
    RAISE EXCEPTION 'record_debate_judgment: judge_seat required';
  END IF;

  -- Reject a payload carrying no recognised columns (unchanged intent, now measured separately
  -- from the column list, because the column list is no longer payload-derived).
  SELECT count(*) INTO v_known
  FROM jsonb_object_keys(payload) k
  WHERE k IN (SELECT column_name FROM information_schema.columns
              WHERE table_schema='public' AND table_name='debate_judgments')
    AND k NOT IN ('id','created_at','truncated');
  IF v_known = 0 THEN
    RAISE EXCEPTION 'record_debate_judgment: payload carried no known debate_judgments columns';
  END IF;

  -- EVERY caller-settable column, not only the ones the payload mentions. jsonb_populate_record
  -- yields NULL for absent keys, so the proposed row is complete and the SET list is total.
  SELECT string_agg(quote_ident(column_name), ', ' ORDER BY ordinal_position)
    INTO v_all
  FROM information_schema.columns
  WHERE table_schema='public' AND table_name='debate_judgments'
    AND column_name NOT IN ('id','created_at','truncated');

  SELECT string_agg(format('%I = EXCLUDED.%I', column_name, column_name), ', ' ORDER BY ordinal_position)
    INTO v_upd
  FROM information_schema.columns
  WHERE table_schema='public' AND table_name='debate_judgments'
    AND column_name NOT IN ('id','created_at','truncated','debate_id','judge_seat');

  EXECUTE format(
    'INSERT INTO debate_judgments (%s) SELECT %s FROM jsonb_populate_record(null::debate_judgments, $1)
     ON CONFLICT (debate_id, judge_seat) DO UPDATE SET %s
     RETURNING id, truncated, (xmax <> 0)',
    v_all, v_all, v_upd)
  USING payload INTO v_id, v_truncated, v_was_update;

  RETURN jsonb_build_object(
    'id', v_id,
    'recorded', true,
    'operation', CASE WHEN v_was_update THEN 'replaced' ELSE 'inserted' END,
    'truncated', v_truncated,
    'write_semantic', 'REPLACE: a judge row is the complete record of one judgment. Omitted fields are CLEARED, not inherited.',
    'quorum_note', 'This function does NOT determine quorum eligibility. truncated=true is disqualifying, but CLEAN is W-C''s test (verdict_tag, standings vocabulary, and more). A truncated=false row is NOT thereby clean.',
    'note', CASE WHEN v_truncated
              THEN 'Row written and QUARANTINED by the write guard. This row is the evidence the seat failed -- see audit_log.'
              ELSE 'Row written without a guard quarantine.' END
  );
END;
$function$;

-- Function: public.record_debate_result
CREATE OR REPLACE FUNCTION public.record_debate_result(payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_id INT;
BEGIN
  -- Light validation: a real debate row must carry an execution id and a topic
  IF COALESCE(length(payload->>'execution_id'),0) < 1 THEN
    RAISE EXCEPTION 'record_debate_result: execution_id required';
  END IF;
  IF COALESCE(length(payload->>'topic'),0) < 3 THEN
    RAISE EXCEPTION 'record_debate_result: topic required';
  END IF;

  INSERT INTO kb_debate_results
    (execution_id, debate_date, topic, passage, claude_model, challenger_model, challenger_provider,
     rounds, framework_held, round_1_verdict, round_2_verdict, round_3_verdict, overall_verdict,
     challenger_effort, challenger_trap, open_tension, l4_flags, new_l2_finding, drive_file_id,
     needs_follow_up, framework_stress_level, gemini_strongest_arg, gemini_strongest_round,
     verses_cited_gemini, verses_cited_claude, hebrew_greek_terms, round_1_raw, round_2_raw, round_3_raw,
     system_prompt_hash, gemini_system_prompt_hash, call_timestamps)
  VALUES
    (payload->>'execution_id',
     COALESCE(NULLIF(payload->>'debate_date','')::date, (NOW() AT TIME ZONE 'America/Chicago')::date),
     payload->>'topic', payload->>'passage', payload->>'claude_model', payload->>'challenger_model', payload->>'challenger_provider',
     NULLIF(payload->>'rounds','')::int,
     COALESCE(NULLIF(payload->>'framework_held','')::boolean, true),
     payload->>'round_1_verdict', payload->>'round_2_verdict', payload->>'round_3_verdict', payload->>'overall_verdict',
     COALESCE(NULLIF(payload->>'challenger_effort','')::int, 0),
     payload->>'challenger_trap',
     COALESCE(NULLIF(payload->>'open_tension','')::boolean, false),
     payload->>'l4_flags', payload->>'new_l2_finding', payload->>'drive_file_id',
     COALESCE(NULLIF(payload->>'needs_follow_up','')::boolean, false),
     payload->>'framework_stress_level', payload->>'gemini_strongest_arg',
     NULLIF(payload->>'gemini_strongest_round','')::int,
     payload->>'verses_cited_gemini', payload->>'verses_cited_claude', payload->>'hebrew_greek_terms',
     payload->>'round_1_raw', payload->>'round_2_raw', payload->>'round_3_raw',
     payload->>'system_prompt_hash', payload->>'gemini_system_prompt_hash',
     COALESCE(payload->'call_timestamps','{}'::jsonb))
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('id', v_id, 'execution_id', payload->>'execution_id', 'recorded', true);
END;
$function$;

-- Function: public.odv1_record_panel_substitution
CREATE OR REPLACE FUNCTION public.odv1_record_panel_substitution(p_debate_id uuid, p_substitution jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_seats constant text[] := ARRAY[
    'deepseek','chatgpt','mimo','qwen','alt_minimax31','sol','qwen_flash','luna',
    'hydrogen','neon','gemini','argon','spark','ernie','ember','sonnet','opus',
    'sol62','qwen4max','glm','grok','minimax4','glm54','ergo','astra63','ember11','helium','kimi32flash'
  ];
  v_kinds constant text[] := ARRAY['error','timeout','no_usable_judgment','refused'];
  r record; v_f text; v_s text; v_k text; v_at timestamptz; v_n int; v_new text[];
BEGIN
  IF p_debate_id IS NULL THEN RAISE EXCEPTION 'odv1_record_panel_substitution: p_debate_id required'; END IF;
  IF p_substitution IS NULL OR jsonb_typeof(p_substitution) = 'null' THEN
    RETURN jsonb_build_object('ok', true, 'written', false);
  END IF;
  IF jsonb_typeof(p_substitution) <> 'object' OR NOT (p_substitution ?& ARRAY['failed_seat','substitute','failure_kind','at']) THEN
    RAISE EXCEPTION 'odv1_record_panel_substitution: substitution must be an object with failed_seat, substitute, failure_kind and at';
  END IF;
  v_f := p_substitution->>'failed_seat'; v_s := p_substitution->>'substitute'; v_k := p_substitution->>'failure_kind';
  BEGIN
    v_at := (p_substitution->>'at')::timestamptz;
  EXCEPTION WHEN others THEN
    RAISE EXCEPTION 'odv1_record_panel_substitution: at % does not cast to timestamptz', p_substitution->>'at';
  END;
  IF v_k IS NULL OR NOT (v_k = ANY (v_kinds)) THEN RAISE EXCEPTION 'odv1_record_panel_substitution: failure_kind % is not one of %', v_k, v_kinds; END IF;
  IF v_f IS NULL OR NOT (v_f = ANY (v_seats)) THEN RAISE EXCEPTION 'odv1_record_panel_substitution: failed_seat % is not a panel seat', v_f; END IF;
  IF v_s IS NULL OR NOT (v_s = ANY (v_seats)) THEN RAISE EXCEPTION 'odv1_record_panel_substitution: substitute % is not a panel seat', v_s; END IF;
  SELECT id, panel_expected, panel_substitution, defender_engine, challenger_engine INTO r
    FROM debate_results WHERE id = p_debate_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'odv1_record_panel_substitution: no debate_results row %', p_debate_id; END IF;
  IF r.panel_substitution IS NOT NULL THEN RAISE EXCEPTION 'odv1_record_panel_substitution: debate % already holds a substitution; one per run', p_debate_id; END IF;
  SELECT count(*) INTO v_n FROM debate_judgments WHERE debate_id = p_debate_id;
  IF v_n > 0 THEN RAISE EXCEPTION 'odv1_record_panel_substitution: debate % already holds % judgment row(s); panel_expected is rewritten only before any', p_debate_id, v_n; END IF;
  IF r.panel_expected IS NULL OR NOT (v_f = ANY (r.panel_expected)) THEN RAISE EXCEPTION 'odv1_record_panel_substitution: failed_seat % is not in panel_expected %', v_f, r.panel_expected; END IF;
  IF v_s = ANY (r.panel_expected) THEN RAISE EXCEPTION 'odv1_record_panel_substitution: substitute % is already in panel_expected %', v_s, r.panel_expected; END IF;
  IF v_s = r.defender_engine OR v_s = r.challenger_engine THEN RAISE EXCEPTION 'odv1_record_panel_substitution: substitute % is a seated debater on this debate', v_s; END IF;
  v_new := ARRAY(SELECT x FROM unnest(array_replace(r.panel_expected, v_f, v_s)) AS x ORDER BY x);
  UPDATE debate_results SET panel_expected = v_new, panel_substitution = p_substitution WHERE id = p_debate_id;
  RETURN jsonb_build_object('ok', true, 'written', true, 'panel_expected', v_new);
END;
$function$;

-- Function: public.odv1_record_panel_alternates
CREATE OR REPLACE FUNCTION public.odv1_record_panel_alternates(p_debate_id uuid, p_alternates jsonb, p_drv_removed jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  -- BB-6904 (g), step 7; portion H (7126, 7127); updated 2026-12-03 roster v12 (minimax4/glm54), 2026-12-04 roster v16 (amazon/ergo), and 2026-12-26 kimi32flash (moonshotai/moonshot):
  -- records the alternates of one run and rewrites panel_expected to name them, BEFORE any
  -- judgment row is written (derive_debate_outcome FENCE 2b and 4), after odv1_record_panel_substitution (the reserve), whose
  -- panel_expected it reads. It never writes panel_substitution. The alternates are the flow's reserve judges the alternate
  -- call serves: an ACTIVE model_config row of role engine (excluding seat 'mimo'); G1, G-SAME, G2, G3 enforced. Guards, from model_config and
  -- model_config.family, not from the payload: G1 never of a family that debates in this debate (6993); G2 never the model of the seat
  -- it replaces; G3 never a model already on the panel, and the alternates distinct. At most two. Every refusal raises.
DECLARE
  r record; a jsonb; i int; v_n int; v_new text[]; v_used text[] := ARRAY[]::text[];
  v_rm text; v_alt text; v_am text; v_af text; v_rmm text; v_deb_f text[]; v_pan_m text[]; v_deb_m text[];
BEGIN
  IF p_debate_id IS NULL THEN RAISE EXCEPTION 'odv1_record_panel_alternates: p_debate_id required'; END IF;
  IF p_alternates IS NULL OR jsonb_typeof(p_alternates) = 'null' OR (jsonb_typeof(p_alternates) = 'array' AND jsonb_array_length(p_alternates) = 0) THEN
    RETURN jsonb_build_object('ok', true, 'written', false);
  END IF;
  IF jsonb_typeof(p_alternates) <> 'array' OR jsonb_array_length(p_alternates) > 2 THEN
    RAISE EXCEPTION 'odv1_record_panel_alternates: p_alternates must be an array of one or two';
  END IF;
  IF p_drv_removed IS NULL OR jsonb_typeof(p_drv_removed) <> 'array' OR jsonb_array_length(p_drv_removed) <> jsonb_array_length(p_alternates) THEN
    RAISE EXCEPTION 'odv1_record_panel_alternates: p_drv_removed must be an array with one removed ruling per alternate';
  END IF;
  SELECT id, panel_expected, defender_engine, challenger_engine, drv_removed INTO r FROM debate_results WHERE id = p_debate_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'odv1_record_panel_alternates: no debate_results row %', p_debate_id; END IF;
  IF r.drv_removed IS NOT NULL THEN RAISE EXCEPTION 'odv1_record_panel_alternates: debate % already holds alternates; one write per run', p_debate_id; END IF;
  SELECT count(*) INTO v_n FROM debate_judgments WHERE debate_id = p_debate_id;
  IF v_n > 0 THEN RAISE EXCEPTION 'odv1_record_panel_alternates: debate % already holds % judgment row(s); panel_expected is rewritten only before any', p_debate_id, v_n; END IF;
  SELECT array_agg(lower(btrim(mc.family)) ORDER BY e.ord) INTO v_deb_f
    FROM unnest(ARRAY[r.defender_engine, r.challenger_engine]) WITH ORDINALITY AS e(eng, ord)
    LEFT JOIN model_config mc ON mc.seat = CASE e.eng WHEN 'claude' THEN 'claude_synthesis' WHEN 'deepseek' THEN 'deepseek_debate' ELSE e.eng END;
  IF v_deb_f IS NULL OR cardinality(v_deb_f) < 2 OR array_position(v_deb_f, NULL) IS NOT NULL THEN RAISE EXCEPTION 'odv1_record_panel_alternates: the debaters'' families could not be read for debate %', p_debate_id; END IF;
  SELECT array_agg(replace(regexp_replace(lower(btrim(mc.api_model)),'^(?:anthropic|openai|google|x-ai|xiaomi|deepseek|qwen|meta|z-ai|tencent|minimax|baidu|amazon|moonshotai|moonshot)/',''),'.','-')) INTO v_deb_m FROM unnest(ARRAY[r.defender_engine, r.challenger_engine]) AS e(eng)
    JOIN model_config mc ON mc.seat = CASE e.eng WHEN 'claude' THEN 'claude_synthesis' WHEN 'deepseek' THEN 'deepseek_debate' ELSE e.eng END;  -- ASK 601: debaters' models
  SELECT array_agg(mc.api_model) INTO v_pan_m FROM model_config mc WHERE mc.seat = ANY (r.panel_expected);
  v_new := r.panel_expected;
  FOR i IN 0 .. jsonb_array_length(p_alternates) - 1 LOOP
    a := p_alternates -> i; v_rm := a ->> 'removed_seat'; v_alt := a ->> 'alternate_seat';
    IF v_rm IS NULL OR NOT (v_rm = ANY (v_new)) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: removed seat % is not in panel_expected %', v_rm, v_new; END IF;
    v_am := NULL; v_af := NULL;
    SELECT mc.api_model, lower(btrim(mc.family)) INTO v_am, v_af FROM model_config mc
      WHERE mc.seat = v_alt AND mc.active AND mc.role = 'engine' AND mc.seat <> 'mimo';
    IF v_am IS NULL OR v_af IS NULL OR v_af = '' THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % is not an active alternate seat (active=true, role=engine, seat<>mimo) with a family', v_alt; END IF;
    IF v_alt = ANY (v_new) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % already sits on the panel', v_alt; END IF;
    IF (p_drv_removed -> i ->> 'seat') IS DISTINCT FROM v_rm THEN RAISE EXCEPTION 'odv1_record_panel_alternates: removed ruling % does not name seat %', i, v_rm; END IF;
    IF (a ->> 'alternate_api_model') IS DISTINCT FROM v_am THEN RAISE EXCEPTION 'odv1_record_panel_alternates: % is model %, not %', v_alt, v_am, a ->> 'alternate_api_model'; END IF;
    SELECT api_model INTO v_rmm FROM model_config WHERE seat = v_rm;
    IF v_af = ANY (v_deb_f) AND NOT (v_af = 'anthropic' AND v_deb_f <@ ARRAY['anthropic']::text[]) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G1: family % debates in this debate', v_af; END IF;
    IF replace(regexp_replace(lower(btrim(v_am)),'^(?:anthropic|openai|google|x-ai|xiaomi|deepseek|qwen|meta|z-ai|tencent|minimax|baidu|amazon|moonshotai|moonshot)/',''),'.','-') = ANY (coalesce(v_deb_m, ARRAY[]::text[])) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G-SAME: % is the model of a debater in this debate (ASK 601)', v_am; END IF;
    IF v_am IS NOT DISTINCT FROM v_rmm THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G2: % is the model of seat %', v_am, v_rm; END IF;
    IF v_am = ANY (coalesce(v_pan_m, ARRAY[]::text[])) OR v_am = ANY (v_used) THEN RAISE EXCEPTION 'odv1_record_panel_alternates: G3: % already sits on this panel', v_am; END IF;
    v_used := v_used || v_am;
    v_new := array_replace(v_new, v_rm, v_alt);
  END LOOP;
  v_new := ARRAY(SELECT x FROM unnest(v_new) AS x ORDER BY x);
  UPDATE debate_results SET panel_expected = v_new, drv_removed = p_drv_removed WHERE id = p_debate_id;
  RETURN jsonb_build_object('ok', true, 'written', true, 'panel_expected', v_new);
END;
$function$;

-- Function: public.odv1_record_question_round
CREATE OR REPLACE FUNCTION public.odv1_record_question_round(p_run_token text, p_regrade boolean, p_dry boolean, p_status text, p_record jsonb)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare v_id bigint;
begin
  if p_run_token is null or length(p_run_token)=0 then raise exception 'run_token required'; end if;
  insert into public.odv1_question_round_log(run_token,regrade,dry,status,record)
  values (p_run_token,coalesce(p_regrade,false),coalesce(p_dry,false),p_status,coalesce(p_record,'{}'::jsonb)) returning id into v_id;
  return v_id;
end $function$;

-- Function: public.record_early_alternate
CREATE OR REPLACE FUNCTION public.record_early_alternate(p_run_token text, p_seat_for text, p_alt_seat text, p_api_model text, p_payload_sha text, p_reply jsonb, p_error text, p_ms integer)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE n integer;
BEGIN
  IF p_run_token IS NULL OR p_run_token !~ '^ODV1-' THEN RETURN 0; END IF;
  INSERT INTO early_alternate(run_token,seat_for,alt_seat,api_model,payload_sha,reply,error,ms)
  VALUES (p_run_token,p_seat_for,p_alt_seat,p_api_model,p_payload_sha,p_reply,p_error,p_ms)
  ON CONFLICT (run_token,seat_for,payload_sha) DO NOTHING;
  GET DIAGNOSTICS n = ROW_COUNT; RETURN n;
END $function$;

-- Function: public.record_enforcer_log
CREATE OR REPLACE FUNCTION public.record_enforcer_log(p_debate_id uuid, p_run_token text, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_deleted integer := 0;
  v_inserted integer := 0;
BEGIN
  IF p_run_token IS NULL OR btrim(p_run_token) = '' THEN
    RAISE EXCEPTION 'record_enforcer_log: p_run_token required';
  END IF;

  IF p_rows IS NULL OR jsonb_typeof(p_rows) <> 'array' THEN
    RAISE EXCEPTION 'record_enforcer_log: p_rows must be a json array';
  END IF;

  IF jsonb_array_length(p_rows) = 0 THEN
    RETURN jsonb_build_object(
      'ok', true,
      'recorded', true,
      'rows', 0,
      'deleted', 0,
      'inserted', 0
    );
  END IF;

  IF p_debate_id IS NOT NULL THEN
    DELETE FROM public.debate_enforcer_log
     WHERE debate_id = p_debate_id;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
  ELSE
    DELETE FROM public.debate_enforcer_log
     WHERE run_token = p_run_token;
    GET DIAGNOSTICS v_deleted = ROW_COUNT;
  END IF;

  INSERT INTO public.debate_enforcer_log (
    debate_id,
    run_token,
    seat,
    seat_role,
    judge_model,
    kind,
    rule,
    item,
    flagged_line,
    prompt_sent,
    full_reply,
    reply_error,
    response_line,
    cure_status,
    cure_reason,
    at
  )
  SELECT
    p_debate_id,
    p_run_token,
    r->>'seat',
    r->>'seat_role',
    r->>'judge_model',
    COALESCE(r->>'kind','cure'),
    r->>'rule',
    r->>'item',
    r->>'flagged_line',
    r->>'prompt_sent',
    r->>'full_reply',
    r->>'reply_error',
    r->>'response_line',
    public.enforcer_status_stored(r->>'cure_status', r->>'cure_reason'),
    r->>'cure_reason',
    NULLIF(r->>'at','')::timestamptz
  FROM jsonb_array_elements(p_rows) AS r;

  GET DIAGNOSTICS v_inserted = ROW_COUNT;

  RETURN jsonb_build_object(
    'ok', true,
    'recorded', true,
    'rows', v_inserted,
    'deleted', v_deleted,
    'inserted', v_inserted
  );
END
$function$;

-- Function: public.odv1_mark_grading_failed
CREATE OR REPLACE FUNCTION public.odv1_mark_grading_failed(p_cutoff timestamp with time zone)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE n integer;
BEGIN
  UPDATE debate_results
     SET quarantine_reason = 'GRADING FAILED: the rounds were saved but no verdict was stored within 3 hours of the row (watchdog pkgGFM, '
                             || to_char(now() at time zone 'America/Chicago','YYYY-MM-DD HH24:MI') || ' CST). No verdict stands on this row.'
   WHERE outcome IS NULL
     AND quarantine_reason IS NULL
     AND created_at >= p_cutoff
     AND created_at < now() - interval '3 hours'
     AND claude_r1 IS NOT NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  RETURN n;
END $function$;

-- Function: public.record_replay_judgments
CREATE OR REPLACE FUNCTION public.record_replay_judgments(p_rows jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_row jsonb;
  v_debate uuid;
  v_token text;
  v_rulebook text;
  v_ids bigint[] := '{}';
  v_id bigint;
  v_seats text[] := '{}';
begin
  if p_rows is null or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) <> 3 then
    raise exception 'record_replay_judgments: p_rows must be an array of exactly 3 rows';
  end if;
  v_debate := (p_rows->0->>'debate_id')::uuid;
  v_token := p_rows->0->>'run_token';
  v_rulebook := p_rows->0->>'rulebook';
  for v_row in select * from jsonb_array_elements(p_rows) loop
    if (v_row->>'debate_id')::uuid is distinct from v_debate or v_row->>'run_token' is distinct from v_token or v_row->>'rulebook' is distinct from v_rulebook then
      raise exception 'record_replay_judgments: rows differ in debate, run token or rulebook';
    end if;
    if coalesce(v_row->>'judge_seat','') = '' then
      raise exception 'record_replay_judgments: judge_seat required';
    end if;
    v_seats := v_seats || (v_row->>'judge_seat');
  end loop;
  if (select count(distinct s) from unnest(v_seats) s) <> 3 then
    raise exception 'record_replay_judgments: the three rows must carry three distinct judge seats';
  end if;
  if not exists (select 1 from debate_results where id = v_debate and run_token = v_token and variant = 'ORACLE_DEBATE_V1') then
    raise exception 'record_replay_judgments: run token does not match the saved ORACLE_DEBATE_V1 debate';
  end if;
  for v_row in select * from jsonb_array_elements(p_rows) loop
    insert into debate_replay_judgments (exec_id, run_token, debate_id, rulebook, judge_seat, judge_api_model, verdict_tag, defense_standing, challenge_standing, conceded_links, challenger_conceded_links, result_line, exclusivity_line, finish_reason, verdict_raw)
    values (v_row->>'exec_id', v_token, v_debate, v_rulebook, v_row->>'judge_seat', v_row->>'judge_api_model', v_row->>'verdict_tag', v_row->>'defense_standing', v_row->>'challenge_standing', (v_row->>'conceded_links')::int, (v_row->>'challenger_conceded_links')::int, v_row->>'result_line', v_row->>'exclusivity_line', v_row->>'finish_reason', v_row->>'verdict_raw')
    returning id into v_id;
    v_ids := v_ids || v_id;
  end loop;
  return jsonb_build_object('recorded', true, 'n', 3, 'ids', to_jsonb(v_ids));
end;
$function$;

-- ---------------------------------------------------------------------------
-- 7. Live table triggers (save guards, runtime metrics, and ledgers)
-- ---------------------------------------------------------------------------
CREATE TRIGGER snapshot_audit_log AFTER INSERT OR DELETE OR UPDATE ON public.audit_log FOR EACH ROW EXECUTE FUNCTION log_to_snapshot_queue();
CREATE TRIGGER trg_truth_date_audit_log BEFORE INSERT ON public.audit_log FOR EACH ROW EXECUTE FUNCTION truth_date_normalize('session_date');
CREATE TRIGGER snapshot_debate_results AFTER INSERT OR DELETE OR UPDATE ON public.debate_results FOR EACH ROW EXECUTE FUNCTION log_to_snapshot_queue();
CREATE TRIGGER trg_debate_results_reject_w2 BEFORE INSERT ON public.debate_results FOR EACH ROW EXECUTE FUNCTION debate_results_reject_w2();
CREATE TRIGGER trg_debate_results_write_guard BEFORE INSERT ON public.debate_results FOR EACH ROW EXECUTE FUNCTION debate_results_write_guard();
CREATE TRIGGER trg_truth_date_debate_results BEFORE INSERT ON public.debate_results FOR EACH ROW EXECUTE FUNCTION truth_date_normalize('debate_date');
CREATE TRIGGER trg_debate_checkpoints_runtime_sec BEFORE INSERT OR UPDATE OF checkpoint, created_at, updated_at ON public.debate_checkpoints FOR EACH ROW EXECUTE FUNCTION odv1_trg_checkpoint_runtime_sec();
CREATE TRIGGER snapshot_debate_judgments AFTER INSERT OR DELETE OR UPDATE ON public.debate_judgments FOR EACH ROW EXECUTE FUNCTION log_to_snapshot_queue();
CREATE TRIGGER trg_debate_judgments_write_guard BEFORE INSERT OR UPDATE ON public.debate_judgments FOR EACH ROW EXECUTE FUNCTION debate_judgments_write_guard();
CREATE TRIGGER dfl_from_log AFTER INSERT OR UPDATE OF cure_reason, item ON public.debate_enforcer_log FOR EACH ROW WHEN ((new.rule = 'E-CLOSECON'::text)) EXECUTE FUNCTION dfl_from_log();
CREATE TRIGGER jfl_from_log AFTER INSERT OR UPDATE OF cure_status, cure_reason ON public.debate_enforcer_log FOR EACH ROW EXECUTE FUNCTION jfl_from_log();

RESET check_function_bodies;
