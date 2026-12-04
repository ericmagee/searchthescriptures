-- Revision 43 (REV43-DG8-SERVED-SET / Option 1) Split Step 2: MCP-Safe Functions + DML Only (ZERO DROP / ALTER TABLE statements)
-- Precondition: sql_editor_ddl_constraint_rev43.sql has already raised guard_served_sets_sight_numbers_check to <= 25 in Supabase SQL Editor.
-- Operator approved Option 1 (2026-12-04 15:36:09 CST, "1"; WALL-14251 & WALL-14265 item 5a): adds Sights 1829, 31, 38, 561, 830, 831 to DG-8; excludes Sight 560 (production_safe = false) and Sight 7.
-- Operational Doc v152 section 20: another executing seat should replace Anti_Neon_C1 with its own fireable session_id in the same call.
BEGIN;
SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- 1. Prior-state assertions (CHECK <= 25 applied in SQL Editor, both functions at Rev 39, guard_served_sets(8) at exact 19 sights, all 6 added sights production_safe)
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
  IF v_arsenal_md5 IS DISTINCT FROM '650884473122e7e785077491b5955e15' THEN
    RAISE EXCEPTION 'Rev 43 prior-state mismatch on debate_arsenal_guarded: expected 650884473122e7e785077491b5955e15, got %', coalesce(v_arsenal_md5, '<missing>');
  END IF;

  SELECT md5(p.prosrc) INTO v_links_md5
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'debate_sight_links'
     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text, p_sight_cap integer, p_char_cap integer';
  IF v_links_md5 IS DISTINCT FROM 'c6098c2b79abc1690e69f1bd46ecb711' THEN
    RAISE EXCEPTION 'Rev 43 prior-state mismatch on debate_sight_links: expected c6098c2b79abc1690e69f1bd46ecb711, got %', coalesce(v_links_md5, '<missing>');
  END IF;

  SELECT pg_get_constraintdef(c.oid) INTO v_chk
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'
     AND c.conname = 'guard_served_sets_sight_numbers_check';
  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 25%' THEN
    RAISE EXCEPTION 'Rev 43 prior-state mismatch on guard_served_sets_sight_numbers_check: expected <= 25, got %', coalesce(v_chk, '<missing>');
  END IF;

  SELECT sight_numbers INTO v_sights FROM public.guard_served_sets WHERE guard_num = 8;
  IF v_sights IS NULL OR array_length(v_sights, 1) <> 19
     OR v_sights IS DISTINCT FROM ARRAY[1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828] THEN
    RAISE EXCEPTION 'Rev 43 prior-state mismatch on guard_served_sets(8): expected 19 Rev 39 sights, got %', coalesce(v_sights::text, '<missing>');
  END IF;

  SELECT count(*) INTO v_safe_cnt FROM public.kb_sights
   WHERE sight_number IN (1829, 31, 38, 561, 830, 831)
     AND coalesce(production_safe, true) = true;
  IF v_safe_cnt <> 6 THEN
    RAISE EXCEPTION 'Rev 43 added sights check failed: expected 6 production_safe sights for (1829,31,38,561,830,831), got %', v_safe_cnt;
  END IF;
END $$;

-- 2. Update public.debate_arsenal_guarded(text): LIMIT 19 -> LIMIT 25 ONLY (preserves exact Rev 39 body and ASK 494 A2 grants)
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
  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 25),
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

-- 3. Update public.debate_sight_links(text,integer,integer): LIMIT 19 -> LIMIT 25 ONLY (preserves exact Rev 39 body and ASK 494 A2 grants)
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
  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 25),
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

-- 4. Update public.guard_served_sets (guard_num = 8): 19 -> 25 sights preserving Rev 39 priority ordinality (positions 1..19 unchanged; appends 1829, 31, 38, 561, 830, 831; Sight 560 and Sight 7 excluded)
UPDATE public.guard_served_sets
   SET sight_numbers = ARRAY[1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828,1829,31,38,561,830,831],
       ruled_ref = CASE
         WHEN coalesce(ruled_ref, '') = '' THEN 'Option 1 approved 2026-12-04 15:36:09 CST ("1"): Sights 1829, 31, 38, 561, 830, 831 added (Sight 560 production_safe=false and Sight 7 held out) and served-set cap raised 19 -> 25 per WALL-14251 & WALL-14265 item 5a'
         ELSE ruled_ref || '; Option 1 approved 2026-12-04 15:36:09 CST ("1"): Sights 1829, 31, 38, 561, 830, 831 added (Sight 560 production_safe=false and Sight 7 held out) and served-set cap raised 19 -> 25 per WALL-14251 & WALL-14265 item 5a'
       END,
       updated_at = now()
 WHERE guard_num = 8
   AND sight_numbers = ARRAY[1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828];

-- 5. Post-write assertions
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
  IF v_arsenal_md5 IS DISTINCT FROM '8e18b6e4f0e68e0e9ecbce4fe933588f' THEN
    RAISE EXCEPTION 'Rev 43 post-write mismatch on debate_arsenal_guarded: expected 8e18b6e4f0e68e0e9ecbce4fe933588f, got %', coalesce(v_arsenal_md5, '<missing>');
  END IF;

  SELECT md5(p.prosrc) INTO v_links_md5
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.proname = 'debate_sight_links'
     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text, p_sight_cap integer, p_char_cap integer';
  IF v_links_md5 IS DISTINCT FROM '295fe6f7d07fb27853ae64fcf156f82b' THEN
    RAISE EXCEPTION 'Rev 43 post-write mismatch on debate_sight_links: expected 295fe6f7d07fb27853ae64fcf156f82b, got %', coalesce(v_links_md5, '<missing>');
  END IF;

  SELECT pg_get_constraintdef(c.oid) INTO v_chk
    FROM pg_constraint c
    JOIN pg_class t ON t.oid = c.conrelid
    JOIN pg_namespace n ON n.oid = t.relnamespace
   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'
     AND c.conname = 'guard_served_sets_sight_numbers_check';
  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 25%' THEN
    RAISE EXCEPTION 'Rev 43 post-write mismatch on guard_served_sets_sight_numbers_check: expected <= 25, got %', coalesce(v_chk, '<missing>');
  END IF;

  SELECT sight_numbers INTO v_sights FROM public.guard_served_sets WHERE guard_num = 8;
  IF v_sights IS DISTINCT FROM ARRAY[1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828,1829,31,38,561,830,831]
     OR array_length(v_sights, 1) <> 25 THEN
    RAISE EXCEPTION 'Rev 43 post-write mismatch on guard_served_sets(8): got %', coalesce(v_sights::text, '<missing>');
  END IF;

  IF NOT has_function_privilege('anon', 'public.debate_arsenal_guarded(text)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.debate_arsenal_guarded(text)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.debate_arsenal_guarded(text)', 'EXECUTE')
     OR NOT has_function_privilege('lab_seat', 'public.debate_arsenal_guarded(text)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Rev 43 post-write grant check failed on debate_arsenal_guarded';
  END IF;

  IF NOT has_function_privilege('anon', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')
     OR has_function_privilege('authenticated', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')
     OR NOT has_function_privilege('service_role', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')
     OR NOT has_function_privilege('lab_seat', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE') THEN
    RAISE EXCEPTION 'Rev 43 post-write grant check failed on debate_sight_links';
  END IF;
END $$;

-- 6. Log build inline per operational_doc v152 section 4
SELECT * FROM public.log_build(
  'Rev 43 DG-8 Option 1 served-set expansion (19 -> 25 sights: +1829,31,38,561,830,831)',
  'rev43_dg8_served_set',
  'Operator Option 1 approval 2026-12-04 15:36:09 CST ("1"; WALL-14251 & WALL-14265 item 5a): lifted guard_served_sets_sight_numbers_check 19 -> 25, appended Sights 1829, 31, 38, 561, 830, 831 to guard_served_sets(8) preserving Rev 39 priority ordinality (25 sights; Sight 560 production_safe=false and Sight 7 excluded), updated debate_arsenal_guarded (prosrc md5 8e18b6e4f0e68e0e9ecbce4fe933588f) and debate_sight_links (prosrc md5 295fe6f7d07fb27853ae64fcf156f82b) LIMIT 19 -> 25 preserving ASK 494 A2 grants.'
);

COMMIT;
