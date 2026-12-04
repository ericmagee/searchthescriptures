-- Revision 39 (REV39-SIGHT24-SERVED-SET: WALL-14059 D(1), Sight 24 added to guard_served_sets(8) between 23 and 25, limit 18 -> 19)
-- Strictly offline staged SQL (NOT executed live).
-- Operational Doc v152 section 20: another executing seat should replace Anti_Neon_C1 with its own fireable session_id in the same call.
-- Operational Doc v152 section 4: if Supabase MCP execute_sql times out on ALTER TABLE ... DROP CONSTRAINT, run sql_editor_ddl_constraint_rev39.sql in Supabase SQL Editor first, then run sql_rev39_sight24_dml_and_funcs_only.sql via execute_sql.
BEGIN;
SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state assertions (both function prosrc_md5 values, guard_served_sets_sight_numbers_check <= 18, guard_served_sets.guard_num=8, and Sight 24 ESTABLISHED + production_safe)
DO $$
DECLARE
  v_arsenal_md5 text;
  v_links_md5 text;
  v_sights integer[];
  v_safe_cnt integer;
  v_chk text;
BEGIN
  SELECT md5(p.prosrc) INTO v_arsenal_md5
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'debate_arsenal_guarded'
     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text';
  IF v_arsenal_md5 IS DISTINCT FROM '991a5935291e0efa92a6c57a3b23eadb' THEN
    RAISE EXCEPTION 'Rev 39 prior-state mismatch on debate_arsenal_guarded: expected 991a5935291e0efa92a6c57a3b23eadb, got %', coalesce(v_arsenal_md5, '<missing>');
  END IF;

  SELECT md5(p.prosrc) INTO v_links_md5
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'debate_sight_links'
     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text, p_sight_cap integer, p_char_cap integer';
  IF v_links_md5 IS DISTINCT FROM 'aa007685c17e73aaab7589a076764560' THEN
    RAISE EXCEPTION 'Rev 39 prior-state mismatch on debate_sight_links: expected aa007685c17e73aaab7589a076764560, got %', coalesce(v_links_md5, '<missing>');
  END IF;

  SELECT pg_get_constraintdef(c.oid) INTO v_chk
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'
     AND c.conname = 'guard_served_sets_sight_numbers_check';
  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 18%' THEN
    RAISE EXCEPTION 'Rev 39 prior-state mismatch on guard_served_sets_sight_numbers_check: expected <= 18, got %', coalesce(v_chk, '<missing>');
  END IF;

  SELECT sight_numbers INTO v_sights FROM public.guard_served_sets WHERE guard_num = 8;
  IF v_sights IS DISTINCT FROM ARRAY[1578,1822,519,10,8,9,32,23,25,50,55,266,6,1825,1826,1824,1827,1828] THEN
    RAISE EXCEPTION 'Rev 39 prior-state mismatch on guard_served_sets(8): got %', coalesce(v_sights::text, '<missing>');
  END IF;

  SELECT count(*) INTO v_safe_cnt FROM public.kb_sights
   WHERE sight_number = 24
     AND status = 'ESTABLISHED'
     AND coalesce(production_safe, true) = true;
  IF v_safe_cnt <> 1 THEN
    RAISE EXCEPTION 'Rev 39 Sight 24 check failed: expected 1 ESTABLISHED production_safe sight for sight_number=24, got %', v_safe_cnt;
  END IF;
END $$;

-- 2 & 3. Update both read RPC functions (LIMIT 18 -> LIMIT 19 ONLY) and preserve ASK 494 A2 / Rev 22D grant fence
-- Update public.debate_arsenal_guarded(text): LIMIT 18 -> LIMIT 19 ONLY
CREATE OR REPLACE FUNCTION public.debate_arsenal_guarded(p_topic text)
 RETURNS TABLE(id integer, status text, layer text, passage_anchor text, conclusion_text text, kind text, link_note text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  WITH words AS (
    SELECT DISTINCT lower(w) AS w FROM regexp_split_to_table(coalesce(p_topic,''), '[^A-Za-z]+') AS w WHERE length(w) > 3
  ),
  gs AS (
    SELECT g.guard_num, u.sn, u.ord
    FROM guard_served_sets g CROSS JOIN LATERAL unnest(g.sight_numbers) WITH ORDINALITY AS u(sn, ord)
    WHERE g.active AND EXISTS (SELECT 1 FROM unnest(g.trigger_terms) t WHERE lower(t) IN (SELECT w FROM words))
  ),
  gr AS (
    SELECT DISTINCT ON (s.sight_number) s.sight_number AS id, ('SIGHT/'||coalesce(s.status,'?'))::text AS status,
           coalesce(s.layer_status,'L3') AS layer, s.primary_passage AS passage_anchor,
           (coalesce(s.title,'')||' — '||coalesce(s.summary,''))::text AS conclusion_text,
           ('GUARD SET (DG-'||gs.guard_num||')')::text AS link_note, gs.guard_num, gs.ord
    FROM gs JOIN kb_sights s ON s.sight_number = gs.sn AND coalesce(s.production_safe, true)
    ORDER BY s.sight_number, gs.guard_num, gs.ord
  ),
  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 19),
  sl AS (
    SELECT x.id, x.status, x.layer, x.passage_anchor, x.conclusion_text, x.kind, x.link_note, x.ord
    FROM debate_sight_links(p_topic) WITH ORDINALITY AS x(id, status, layer, passage_anchor, conclusion_text, kind, link_note, ord)
    WHERE x.id NOT IN (SELECT id FROM g8)
  ),
  out AS (
    SELECT g8.id, g8.status, g8.layer, g8.passage_anchor, g8.conclusion_text, 'SIGHT'::text AS kind, g8.link_note,
           0 AS sec, row_number() OVER (ORDER BY g8.guard_num, g8.ord) AS k2
    FROM g8
    UNION ALL
    SELECT sl.id, sl.status, sl.layer, sl.passage_anchor, sl.conclusion_text, sl.kind, sl.link_note,
           1, sl.ord
    FROM sl
    UNION ALL
    SELECT l.id, l.status, l.layer, l.passage_anchor, l.conclusion_text, l.kind, l.link_note,
           2, l.ord
    FROM debate_arsenal_linked(p_topic) WITH ORDINALITY AS l(id, status, layer, passage_anchor, conclusion_text, kind, link_note, ord)
    WHERE NOT (l.kind = 'SIGHT' AND (l.id IN (SELECT id FROM g8) OR l.id IN (SELECT id FROM sl)))
  )
  SELECT id, status, layer, passage_anchor, conclusion_text, kind, link_note FROM out ORDER BY sec, k2;
$function$;

REVOKE ALL ON FUNCTION public.debate_arsenal_guarded(text) FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.debate_arsenal_guarded(text) TO anon, service_role, lab_seat;

-- Update public.debate_sight_links(text,integer,integer): LIMIT 18 -> LIMIT 19 ONLY
CREATE OR REPLACE FUNCTION public.debate_sight_links(p_topic text, p_sight_cap integer DEFAULT 6, p_char_cap integer DEFAULT 50000)
 RETURNS TABLE(id integer, status text, layer text, passage_anchor text, conclusion_text text, kind text, link_note text)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  -- BB-6377 Part 2 (design BB-6415, BB-6416; cap ruling BB-6417; fix ruling BB-6442): approved, active link groups whose
  -- trigger terms meet the topic's words (length over 3, as debate_arsenal_guarded); both ends of their approved links, whole.
  -- Sights the guard set serves on this topic are removed first (as debate_arsenal_guarded computes them). Then, in group then
  -- link order, a sight that would pass the character cap is skipped and later sights still fill, to 6 sights and 50,000 chars.
  WITH RECURSIVE words AS (
    SELECT DISTINCT lower(w) AS w FROM regexp_split_to_table(coalesce(p_topic,''), '[^A-Za-z]+') AS w WHERE length(w) > 3
  ),
  caps AS (
    SELECT greatest(least(coalesce(p_sight_cap, 6), 6), 0) AS cs, greatest(least(coalesce(p_char_cap, 50000), 50000), 0) AS cc
  ),
  gs AS (
    SELECT g.guard_num, u.sn, u.ord
    FROM guard_served_sets g CROSS JOIN LATERAL unnest(g.sight_numbers) WITH ORDINALITY AS u(sn, ord)
    WHERE g.active AND EXISTS (SELECT 1 FROM unnest(g.trigger_terms) t WHERE lower(t) IN (SELECT w FROM words))
  ),
  gr AS (
    SELECT DISTINCT ON (s.sight_number) s.sight_number AS gid, gs.guard_num, gs.ord
    FROM gs JOIN kb_sights s ON s.sight_number = gs.sn AND coalesce(s.production_safe, true)
    ORDER BY s.sight_number, gs.guard_num, gs.ord
  ),
  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 19),
  grp AS (
    SELECT g.id FROM kb_sight_link_groups g
    WHERE g.status = 'approved' AND g.active
      AND EXISTS (SELECT 1 FROM unnest(g.trigger_terms) t WHERE t IN (SELECT w FROM words))
  ),
  ends AS (
    SELECT l.group_id, l.id AS link_id, e.sn, e.side, l.relation, l.from_sight, l.to_sight
    FROM kb_sight_links l JOIN grp ON grp.id = l.group_id
    CROSS JOIN LATERAL (VALUES (l.from_sight, 1), (l.to_sight, 2)) AS e(sn, side)
    WHERE l.status = 'approved' AND e.sn NOT IN (SELECT gid FROM g8)
  ),
  firsts AS (
    SELECT DISTINCT ON (e.sn) e.sn, e.group_id, e.link_id, e.side,
           'SIGHT LINK (group ' || e.group_id || ', link ' || e.link_id || ': S-' || e.from_sight || ' ' || e.relation || ' S-' || e.to_sight || ')' AS note
    FROM ends e ORDER BY e.sn, e.group_id, e.link_id, e.side
  ),
  rws AS (
    SELECT s.sight_number AS sid, ('SIGHT/'||coalesce(s.status,'?'))::text AS st,
           coalesce(s.layer_status,'L3') AS ly, s.primary_passage AS pa,
           (coalesce(s.title,'')||' — '||coalesce(s.summary,''))::text AS ct, f.note,
           row_number() OVER (ORDER BY f.group_id, f.link_id, f.side) AS k
    FROM firsts f JOIN kb_sights s ON s.sight_number = f.sn AND coalesce(s.production_safe, true)
  ),
  pick(k, n, used, inc) AS (
    SELECT 0::bigint, 0, 0, false
    UNION ALL
    SELECT r.k,
           CASE WHEN p.n < c.cs AND p.used + length(r.ct) <= c.cc THEN p.n + 1 ELSE p.n END,
           CASE WHEN p.n < c.cs AND p.used + length(r.ct) <= c.cc THEN p.used + length(r.ct) ELSE p.used END,
           (p.n < c.cs AND p.used + length(r.ct) <= c.cc)
    FROM pick p JOIN rws r ON r.k = p.k + 1 CROSS JOIN caps c
  )
  SELECT r.sid, r.st, r.ly, r.pa, r.ct, 'SIGHT'::text, r.note
  FROM rws r JOIN pick p ON p.k = r.k AND p.inc
  ORDER BY r.k;
$function$;

REVOKE ALL ON FUNCTION public.debate_sight_links(text, integer, integer) FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.debate_sight_links(text, integer, integer) TO anon, service_role, lab_seat;

-- 4. Raise table CHECK constraint guard_served_sets_sight_numbers_check (18 -> 19) BEFORE UPDATE
ALTER TABLE public.guard_served_sets
  DROP CONSTRAINT guard_served_sets_sight_numbers_check,
  ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 19);

-- 5. Update public.guard_served_sets (guard_num = 8): 18 -> 19 sights, inserting Sight 24 between 23 and 25
UPDATE public.guard_served_sets
   SET sight_numbers = ARRAY[1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828],
       ruled_ref = CASE
         WHEN coalesce(ruled_ref, '') = '' THEN 'Sight 24 (Isaiah 7:14: Almah vs Bethulah) added between 23 and 25 and limit raised to 19 per Claude Lab and Antigravity team agreement 2026-12-03 (WALL-14059 D(1), operational_doc v152 section 2 and section 32)'
         ELSE ruled_ref || '; Sight 24 (Isaiah 7:14: Almah vs Bethulah) added between 23 and 25 and limit raised to 19 per Claude Lab and Antigravity team agreement 2026-12-03 (WALL-14059 D(1), operational_doc v152 section 2 and section 32)'
       END,
       updated_at = now()
 WHERE guard_num = 8
   AND sight_numbers = ARRAY[1578,1822,519,10,8,9,32,23,25,50,55,266,6,1825,1826,1824,1827,1828];

-- 6. Post-write assertions
DO $$
DECLARE
  v_arsenal_md5 text;
  v_links_md5 text;
  v_sights integer[];
  v_chk text;
BEGIN
  SELECT md5(p.prosrc) INTO v_arsenal_md5
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'debate_arsenal_guarded'
     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text';
  IF v_arsenal_md5 IS DISTINCT FROM '650884473122e7e785077491b5955e15' THEN
    RAISE EXCEPTION 'Rev 39 post-write mismatch on debate_arsenal_guarded: expected 650884473122e7e785077491b5955e15, got %', coalesce(v_arsenal_md5, '<missing>');
  END IF;

  SELECT md5(p.prosrc) INTO v_links_md5
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'debate_sight_links'
     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text, p_sight_cap integer, p_char_cap integer';
  IF v_links_md5 IS DISTINCT FROM 'c6098c2b79abc1690e69f1bd46ecb711' THEN
    RAISE EXCEPTION 'Rev 39 post-write mismatch on debate_sight_links: expected c6098c2b79abc1690e69f1bd46ecb711, got %', coalesce(v_links_md5, '<missing>');
  END IF;

  SELECT pg_get_constraintdef(c.oid) INTO v_chk
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'
     AND c.conname = 'guard_served_sets_sight_numbers_check';
  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 19%' THEN
    RAISE EXCEPTION 'Rev 39 post-write mismatch on guard_served_sets_sight_numbers_check: expected <= 19, got %', coalesce(v_chk, '<missing>');
  END IF;

  SELECT sight_numbers INTO v_sights FROM public.guard_served_sets WHERE guard_num = 8;
  IF v_sights IS DISTINCT FROM ARRAY[1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828] OR array_length(v_sights, 1) <> 19 THEN
    RAISE EXCEPTION 'Rev 39 post-write mismatch on guard_served_sets(8): got %', coalesce(v_sights::text, '<missing>');
  END IF;

  IF NOT has_function_privilege('anon', 'public.debate_arsenal_guarded(text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.debate_arsenal_guarded(text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.debate_arsenal_guarded(text)', 'EXECUTE')
     OR NOT has_function_privilege('lab_seat', 'public.debate_arsenal_guarded(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Rev 39 post-write grant check failed on debate_arsenal_guarded';
  END IF;

  IF NOT has_function_privilege('anon', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')
     OR NOT has_function_privilege('lab_seat', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Rev 39 post-write grant check failed on debate_sight_links';
  END IF;
END $$;

COMMIT;
