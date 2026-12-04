'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;

const REV22D_SQL_REL = 'candidate/rev22_p2a_p4_served_set/sql_rev22d_p2a_p4_served_set.sql';

const EXPECTED_ARSENAL_MD5 = '991a5935291e0efa92a6c57a3b23eadb';
const EXPECTED_ARSENAL_LEN = 2134;
const EXPECTED_LINKS_MD5 = 'aa007685c17e73aaab7589a076764560';
const EXPECTED_LINKS_LEN = 3180;

const PRIOR_SIGHTS = [1578, 1822, 519, 10, 8, 9, 32, 23, 25, 50, 55, 266, 6, 1825, 1826, 1824, 1827, 1828];
const ADDED_SIGHT = 24;
const NEW_SIGHTS = [1578, 1822, 519, 10, 8, 9, 32, 23, 24, 25, 50, 55, 266, 6, 1825, 1826, 1824, 1827, 1828];

function md5hex(s) {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}
function sha256hex(bufOrStr) {
  return crypto.createHash('sha256').update(bufOrStr).digest('hex');
}
function extractFunctionBodies(rawSql) {
  const norm = rawSql.replace(/\r\n/g, '\n');
  const tag = '$function$';
  const bodies = [];
  let pos = 0;
  while (true) {
    const a = norm.indexOf('AS ' + tag, pos);
    if (a < 0) break;
    const start = a + ('AS ' + tag).length;
    const b = norm.indexOf(tag + ';', start);
    if (b < 0) throw new Error('Unclosed $function$ block');
    bodies.push(norm.slice(start, b));
    pos = b + (tag + ';').length;
  }
  return bodies;
}

const rev22dBodies = extractFunctionBodies(fs.readFileSync(path.join(ROOT, REV22D_SQL_REL), 'utf8'));
if (rev22dBodies.length !== 2) {
  throw new Error('Expected 2 $function$ bodies in ' + REV22D_SQL_REL + ', got ' + rev22dBodies.length);
}
const [arsenalLive, linksLive] = rev22dBodies;

if (md5hex(arsenalLive) !== EXPECTED_ARSENAL_MD5 || arsenalLive.length !== EXPECTED_ARSENAL_LEN) {
  throw new Error('debate_arsenal_guarded live mismatch: md5=' + md5hex(arsenalLive) + ' len=' + arsenalLive.length);
}
if (md5hex(linksLive) !== EXPECTED_LINKS_MD5 || linksLive.length !== EXPECTED_LINKS_LEN) {
  throw new Error('debate_sight_links live mismatch: md5=' + md5hex(linksLive) + ' len=' + linksLive.length);
}

const ARSENAL_TARGET = '  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 18),';
const ARSENAL_REPL = '  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 19),';
const LINKS_TARGET = '  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 18),';
const LINKS_REPL = '  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 19),';

function replaceExact(src, target, repl, label) {
  const i = src.indexOf(target);
  if (i < 0) throw new Error('Target not found in ' + label);
  if (src.indexOf(target, i + 1) >= 0) throw new Error('Duplicate target in ' + label);
  return src.slice(0, i) + repl + src.slice(i + target.length);
}

const arsenalNew = replaceExact(arsenalLive, ARSENAL_TARGET, ARSENAL_REPL, 'debate_arsenal_guarded');
const linksNew = replaceExact(linksLive, LINKS_TARGET, LINKS_REPL, 'debate_sight_links');

const arsenalNewMd5 = md5hex(arsenalNew);
const linksNewMd5 = md5hex(linksNew);

const RULED_SUFFIX = 'Sight 24 (Isaiah 7:14: Almah vs Bethulah) added between 23 and 25 and limit raised to 19 per Claude Lab and Antigravity team agreement 2026-12-03 (WALL-14059 D(1), operational_doc v152 section 2 and section 32)';

function buildPriorAssertions(expectedChkLimit) {
  return [
    'DO $$',
    'DECLARE',
    '  v_arsenal_md5 text;',
    '  v_links_md5 text;',
    '  v_sights integer[];',
    '  v_safe_cnt integer;',
    '  v_chk text;',
    'BEGIN',
    '  SELECT md5(p.prosrc) INTO v_arsenal_md5',
    '    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace',
    "   WHERE n.nspname = 'public' AND p.proname = 'debate_arsenal_guarded'",
    "     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text';",
    "  IF v_arsenal_md5 IS DISTINCT FROM '" + EXPECTED_ARSENAL_MD5 + "' THEN",
    "    RAISE EXCEPTION 'Rev 39 prior-state mismatch on debate_arsenal_guarded: expected " + EXPECTED_ARSENAL_MD5 + ", got %', coalesce(v_arsenal_md5, '<missing>');",
    '  END IF;',
    '',
    '  SELECT md5(p.prosrc) INTO v_links_md5',
    '    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace',
    "   WHERE n.nspname = 'public' AND p.proname = 'debate_sight_links'",
    "     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text, p_sight_cap integer, p_char_cap integer';",
    "  IF v_links_md5 IS DISTINCT FROM '" + EXPECTED_LINKS_MD5 + "' THEN",
    "    RAISE EXCEPTION 'Rev 39 prior-state mismatch on debate_sight_links: expected " + EXPECTED_LINKS_MD5 + ", got %', coalesce(v_links_md5, '<missing>');",
    '  END IF;',
    '',
    '  SELECT pg_get_constraintdef(c.oid) INTO v_chk',
    '    FROM pg_constraint c',
    '    JOIN pg_class t ON t.oid = c.conrelid',
    '    JOIN pg_namespace n ON n.oid = t.relnamespace',
    "   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'",
    "     AND c.conname = 'guard_served_sets_sight_numbers_check';",
    "  IF v_chk IS NULL OR v_chk NOT LIKE '%<= " + expectedChkLimit + "%' THEN",
    "    RAISE EXCEPTION 'Rev 39 prior-state mismatch on guard_served_sets_sight_numbers_check: expected <= " + expectedChkLimit + ", got %', coalesce(v_chk, '<missing>');",
    '  END IF;',
    '',
    '  SELECT sight_numbers INTO v_sights FROM public.guard_served_sets WHERE guard_num = 8;',
    '  IF v_sights IS DISTINCT FROM ARRAY[' + PRIOR_SIGHTS.join(',') + '] THEN',
    "    RAISE EXCEPTION 'Rev 39 prior-state mismatch on guard_served_sets(8): got %', coalesce(v_sights::text, '<missing>');",
    '  END IF;',
    '',
    '  SELECT count(*) INTO v_safe_cnt FROM public.kb_sights',
    '   WHERE sight_number = ' + ADDED_SIGHT,
    "     AND status = 'ESTABLISHED'",
    '     AND coalesce(production_safe, true) = true;',
    '  IF v_safe_cnt <> 1 THEN',
    "    RAISE EXCEPTION 'Rev 39 Sight 24 check failed: expected 1 ESTABLISHED production_safe sight for sight_number=24, got %', v_safe_cnt;",
    '  END IF;',
    'END $$;',
  ];
}

function buildFunctionsAndGrants(arsenalBody, linksBody, limitLabel) {
  return [
    '-- Update public.debate_arsenal_guarded(text): ' + limitLabel + ' ONLY',
    'CREATE OR REPLACE FUNCTION public.debate_arsenal_guarded(p_topic text)',
    ' RETURNS TABLE(id integer, status text, layer text, passage_anchor text, conclusion_text text, kind text, link_note text)',
    ' LANGUAGE sql',
    ' STABLE SECURITY DEFINER',
    " SET search_path TO 'public'",
    'AS $function$' + arsenalBody + '$function$;',
    '',
    'REVOKE ALL ON FUNCTION public.debate_arsenal_guarded(text) FROM PUBLIC, authenticated;',
    'GRANT EXECUTE ON FUNCTION public.debate_arsenal_guarded(text) TO anon, service_role, lab_seat;',
    '',
    '-- Update public.debate_sight_links(text,integer,integer): ' + limitLabel + ' ONLY',
    'CREATE OR REPLACE FUNCTION public.debate_sight_links(p_topic text, p_sight_cap integer DEFAULT 6, p_char_cap integer DEFAULT 50000)',
    ' RETURNS TABLE(id integer, status text, layer text, passage_anchor text, conclusion_text text, kind text, link_note text)',
    ' LANGUAGE sql',
    ' STABLE SECURITY DEFINER',
    " SET search_path TO 'public', 'pg_temp'",
    'AS $function$' + linksBody + '$function$;',
    '',
    'REVOKE ALL ON FUNCTION public.debate_sight_links(text, integer, integer) FROM PUBLIC, authenticated;',
    'GRANT EXECUTE ON FUNCTION public.debate_sight_links(text, integer, integer) TO anon, service_role, lab_seat;',
  ];
}

function buildPostAssertions(expectedArsenalMd5, expectedLinksMd5, expectedSights, expectedLen, expectedChkLimit, label) {
  const lines = [
    'DO $$',
    'DECLARE',
    '  v_arsenal_md5 text;',
    '  v_links_md5 text;',
    '  v_sights integer[];',
    '  v_chk text;',
    'BEGIN',
    '  SELECT md5(p.prosrc) INTO v_arsenal_md5',
    '    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace',
    "   WHERE n.nspname = 'public' AND p.proname = 'debate_arsenal_guarded'",
    "     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text';",
    "  IF v_arsenal_md5 IS DISTINCT FROM '" + expectedArsenalMd5 + "' THEN",
    "    RAISE EXCEPTION '" + label + " mismatch on debate_arsenal_guarded: expected " + expectedArsenalMd5 + ", got %', coalesce(v_arsenal_md5, '<missing>');",
    '  END IF;',
    '',
    '  SELECT md5(p.prosrc) INTO v_links_md5',
    '    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace',
    "   WHERE n.nspname = 'public' AND p.proname = 'debate_sight_links'",
    "     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text, p_sight_cap integer, p_char_cap integer';",
    "  IF v_links_md5 IS DISTINCT FROM '" + expectedLinksMd5 + "' THEN",
    "    RAISE EXCEPTION '" + label + " mismatch on debate_sight_links: expected " + expectedLinksMd5 + ", got %', coalesce(v_links_md5, '<missing>');",
    '  END IF;',
    '',
    '  SELECT pg_get_constraintdef(c.oid) INTO v_chk',
    '    FROM pg_constraint c',
    '    JOIN pg_class t ON t.oid = c.conrelid',
    '    JOIN pg_namespace n ON n.oid = t.relnamespace',
    "   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'",
    "     AND c.conname = 'guard_served_sets_sight_numbers_check';",
    "  IF v_chk IS NULL OR v_chk NOT LIKE '%<= " + expectedChkLimit + "%' THEN",
    "    RAISE EXCEPTION '" + label + " mismatch on guard_served_sets_sight_numbers_check: expected <= " + expectedChkLimit + ", got %', coalesce(v_chk, '<missing>');",
    '  END IF;',
    '',
    '  SELECT sight_numbers INTO v_sights FROM public.guard_served_sets WHERE guard_num = 8;',
    '  IF v_sights IS DISTINCT FROM ARRAY[' + expectedSights.join(',') + '] OR array_length(v_sights, 1) <> ' + expectedLen + ' THEN',
    "    RAISE EXCEPTION '" + label + " mismatch on guard_served_sets(8): got %', coalesce(v_sights::text, '<missing>');",
    '  END IF;',
    '',
    "  IF NOT has_function_privilege('anon', 'public.debate_arsenal_guarded(text)', 'EXECUTE')",
    "     OR has_function_privilege('authenticated', 'public.debate_arsenal_guarded(text)', 'EXECUTE')",
    "     OR NOT has_function_privilege('service_role', 'public.debate_arsenal_guarded(text)', 'EXECUTE')",
    "     OR NOT has_function_privilege('lab_seat', 'public.debate_arsenal_guarded(text)', 'EXECUTE') THEN",
    "    RAISE EXCEPTION '" + label + " grant check failed on debate_arsenal_guarded';",
    '  END IF;',
    '',
    "  IF NOT has_function_privilege('anon', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')",
    "     OR has_function_privilege('authenticated', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')",
    "     OR NOT has_function_privilege('service_role', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')",
    "     OR NOT has_function_privilege('lab_seat', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE') THEN",
    "    RAISE EXCEPTION '" + label + " grant check failed on debate_sight_links';",
    '  END IF;',
    'END $$;',
  ];
  return lines;
}

// 1. Full combined forward SQL (matches Rev 22D v2 proven pattern; safe if stopped after any statement per operational_doc v152 section 4)
const forwardSql = [
  '-- Revision 39 (REV39-SIGHT24-SERVED-SET: WALL-14059 D(1), Sight 24 added to guard_served_sets(8) between 23 and 25, limit 18 -> 19)',
  '-- Strictly offline staged SQL (NOT executed live).',
  '-- Operational Doc v152 section 20: another executing seat should replace Anti_Neon_C1 with its own fireable session_id in the same call.',
  '-- Operational Doc v152 section 4: if Supabase MCP execute_sql times out on ALTER TABLE ... DROP CONSTRAINT, run sql_editor_ddl_constraint_rev39.sql in Supabase SQL Editor first, then run sql_rev39_sight24_dml_and_funcs_only.sql via execute_sql.',
  'BEGIN;',
  "SET LOCAL truth.session_id = 'Anti_Neon_C1';",
  '',
  '-- 1. Prior-state assertions (both function prosrc_md5 values, guard_served_sets_sight_numbers_check <= 18, guard_served_sets.guard_num=8, and Sight 24 ESTABLISHED + production_safe)',
  ...buildPriorAssertions(18),
  '',
  '-- 2 & 3. Update both read RPC functions (LIMIT 18 -> LIMIT 19 ONLY) and preserve ASK 494 A2 / Rev 22D grant fence',
  ...buildFunctionsAndGrants(arsenalNew, linksNew, 'LIMIT 18 -> LIMIT 19'),
  '',
  '-- 4. Raise table CHECK constraint guard_served_sets_sight_numbers_check (18 -> 19) BEFORE UPDATE',
  'ALTER TABLE public.guard_served_sets',
  '  DROP CONSTRAINT guard_served_sets_sight_numbers_check,',
  '  ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 19);',
  '',
  '-- 5. Update public.guard_served_sets (guard_num = 8): 18 -> 19 sights, inserting Sight 24 between 23 and 25',
  'UPDATE public.guard_served_sets',
  '   SET sight_numbers = ARRAY[' + NEW_SIGHTS.join(',') + '],',
  '       ruled_ref = CASE',
  "         WHEN coalesce(ruled_ref, '') = '' THEN '" + RULED_SUFFIX + "'",
  "         ELSE ruled_ref || '; " + RULED_SUFFIX + "'",
  '       END,',
  '       updated_at = now()',
  ' WHERE guard_num = 8',
  '   AND sight_numbers = ARRAY[' + PRIOR_SIGHTS.join(',') + '];',
  '',
  '-- 6. Post-write assertions',
  ...buildPostAssertions(arsenalNewMd5, linksNewMd5, NEW_SIGHTS, 19, 19, 'Rev 39 post-write'),
  '',
  'COMMIT;',
  '',
].join('\n');

// 2. Full combined revert SQL
const revertSql = [
  '-- Revert Revision 39 (REV39-SIGHT24-SERVED-SET): Restore exact prior live Rev 22D v2 state',
  '-- Restores debate_arsenal_guarded (991a5935291e0efa92a6c57a3b23eadb), debate_sight_links (aa007685c17e73aaab7589a076764560), guard_served_sets(8) (18 sights), and guard_served_sets_sight_numbers_check (<= 18).',
  '-- Operational Doc v152 section 20: another executing seat should replace Anti_Neon_C1 with its own fireable session_id in the same call.',
  '-- Operational Doc v152 section 4: if Supabase MCP execute_sql times out on ALTER TABLE ... DROP CONSTRAINT, run revert_sql_rev39_sight24_dml_and_funcs_only.sql via execute_sql first, then run revert_sql_editor_ddl_constraint_rev39.sql in Supabase SQL Editor.',
  'BEGIN;',
  "SET LOCAL truth.session_id = 'Anti_Neon_C1';",
  '',
  ...buildFunctionsAndGrants(arsenalLive, linksLive, 'LIMIT 19 -> LIMIT 18'),
  '',
  '-- Revert sight_numbers (19 -> 18) FIRST so restoring CHECK (<= 18) succeeds cleanly',
  'UPDATE public.guard_served_sets',
  '   SET sight_numbers = ARRAY[' + PRIOR_SIGHTS.join(',') + '],',
  "       ruled_ref = replace(replace(coalesce(ruled_ref, ''), '; " + RULED_SUFFIX + "', ''), '" + RULED_SUFFIX + "', ''),",
  '       updated_at = now()',
  ' WHERE guard_num = 8',
  '   AND sight_numbers = ARRAY[' + NEW_SIGHTS.join(',') + '];',
  '',
  'ALTER TABLE public.guard_served_sets',
  '  DROP CONSTRAINT guard_served_sets_sight_numbers_check,',
  '  ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 18);',
  '',
  ...buildPostAssertions(EXPECTED_ARSENAL_MD5, EXPECTED_LINKS_MD5, PRIOR_SIGHTS, 18, 18, 'Rev 39 revert'),
  '',
  'COMMIT;',
  '',
].join('\n');

// 3. Split Path B — Step 1: Standalone SQL Editor DDL snippet (forward CHECK 18 -> 19)
const ddlForwardSql = [
  '-- Revision 39 (REV39-SIGHT24-SERVED-SET) Split Step 1: Supabase SQL Editor DDL Snippet',
  '-- Operational Doc v152 section 4: run this single ALTER TABLE DDL in Supabase SQL Editor if MCP execute_sql times out on DROP CONSTRAINT.',
  '-- Safe if execution stops after this snippet: existing 18-sight row satisfies <= 19.',
  'DO $$',
  'DECLARE',
  '  v_chk text;',
  'BEGIN',
  '  SELECT pg_get_constraintdef(c.oid) INTO v_chk',
  '    FROM pg_constraint c',
  '    JOIN pg_class t ON t.oid = c.conrelid',
  '    JOIN pg_namespace n ON n.oid = t.relnamespace',
  "   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'",
  "     AND c.conname = 'guard_served_sets_sight_numbers_check';",
  "  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 18%' THEN",
  "    RAISE EXCEPTION 'Rev 39 DDL prior-state mismatch on guard_served_sets_sight_numbers_check: expected <= 18, got %', coalesce(v_chk, '<missing>');",
  '  END IF;',
  'END $$;',
  '',
  'ALTER TABLE public.guard_served_sets',
  '  DROP CONSTRAINT guard_served_sets_sight_numbers_check,',
  '  ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 19);',
  '',
  'DO $$',
  'DECLARE',
  '  v_chk text;',
  'BEGIN',
  '  SELECT pg_get_constraintdef(c.oid) INTO v_chk',
  '    FROM pg_constraint c',
  '    JOIN pg_class t ON t.oid = c.conrelid',
  '    JOIN pg_namespace n ON n.oid = t.relnamespace',
  "   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'",
  "     AND c.conname = 'guard_served_sets_sight_numbers_check';",
  "  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 19%' THEN",
  "    RAISE EXCEPTION 'Rev 39 DDL post-write mismatch on guard_served_sets_sight_numbers_check: expected <= 19, got %', coalesce(v_chk, '<missing>');",
  '  END IF;',
  'END $$;',
  '',
].join('\n');

// 4. Split Path B — Step 2: MCP-safe DML + Functions ONLY (zero DROP / ALTER TABLE statements)
const dmlFuncsForwardSql = [
  '-- Revision 39 (REV39-SIGHT24-SERVED-SET) Split Step 2: MCP-Safe Functions + DML Only (ZERO DROP / ALTER TABLE statements)',
  '-- Precondition: sql_editor_ddl_constraint_rev39.sql has already raised guard_served_sets_sight_numbers_check to <= 19 in Supabase SQL Editor.',
  '-- Operational Doc v152 section 20: another executing seat should replace Anti_Neon_C1 with its own fireable session_id in the same call.',
  'BEGIN;',
  "SET LOCAL truth.session_id = 'Anti_Neon_C1';",
  '',
  '-- 1. Prior-state assertions (asserts CHECK <= 19 already applied in SQL Editor, both functions at Rev 22D v2, guard_served_sets(8) at 18 sights, Sight 24 ESTABLISHED + production_safe)',
  ...buildPriorAssertions(19),
  '',
  '-- 2 & 3. Update both read RPC functions (LIMIT 18 -> LIMIT 19 ONLY) and preserve ASK 494 A2 / Rev 22D grant fence',
  ...buildFunctionsAndGrants(arsenalNew, linksNew, 'LIMIT 18 -> LIMIT 19'),
  '',
  '-- 4. Update public.guard_served_sets (guard_num = 8): 18 -> 19 sights, inserting Sight 24 between 23 and 25',
  'UPDATE public.guard_served_sets',
  '   SET sight_numbers = ARRAY[' + NEW_SIGHTS.join(',') + '],',
  '       ruled_ref = CASE',
  "         WHEN coalesce(ruled_ref, '') = '' THEN '" + RULED_SUFFIX + "'",
  "         ELSE ruled_ref || '; " + RULED_SUFFIX + "'",
  '       END,',
  '       updated_at = now()',
  ' WHERE guard_num = 8',
  '   AND sight_numbers = ARRAY[' + PRIOR_SIGHTS.join(',') + '];',
  '',
  '-- 5. Post-write assertions',
  ...buildPostAssertions(arsenalNewMd5, linksNewMd5, NEW_SIGHTS, 19, 19, 'Rev 39 post-write'),
  '',
  'COMMIT;',
  '',
].join('\n');

// 5. Split Path B — Revert Step 1: MCP-safe Revert DML + Functions ONLY (zero DROP / ALTER TABLE statements)
const dmlFuncsRevertSql = [
  '-- Revert Revision 39 (REV39-SIGHT24-SERVED-SET) Split Step 1: MCP-Safe Functions + DML Revert Only (ZERO DROP / ALTER TABLE statements)',
  '-- Run this via execute_sql BEFORE running revert_sql_editor_ddl_constraint_rev39.sql in Supabase SQL Editor.',
  '-- Operational Doc v152 section 20: another executing seat should replace Anti_Neon_C1 with its own fireable session_id in the same call.',
  'BEGIN;',
  "SET LOCAL truth.session_id = 'Anti_Neon_C1';",
  '',
  ...buildFunctionsAndGrants(arsenalLive, linksLive, 'LIMIT 19 -> LIMIT 18'),
  '',
  'UPDATE public.guard_served_sets',
  '   SET sight_numbers = ARRAY[' + PRIOR_SIGHTS.join(',') + '],',
  "       ruled_ref = replace(replace(coalesce(ruled_ref, ''), '; " + RULED_SUFFIX + "', ''), '" + RULED_SUFFIX + "', ''),",
  '       updated_at = now()',
  ' WHERE guard_num = 8',
  '   AND sight_numbers = ARRAY[' + NEW_SIGHTS.join(',') + '];',
  '',
  '-- Post-revert assertions (CHECK remains <= 19 until revert_sql_editor_ddl_constraint_rev39.sql runs in SQL Editor)',
  ...buildPostAssertions(EXPECTED_ARSENAL_MD5, EXPECTED_LINKS_MD5, PRIOR_SIGHTS, 18, 19, 'Rev 39 split revert'),
  '',
  'COMMIT;',
  '',
].join('\n');

// 6. Split Path B — Revert Step 2: Standalone SQL Editor Revert DDL snippet (CHECK 19 -> 18)
const ddlRevertSql = [
  '-- Revert Revision 39 (REV39-SIGHT24-SERVED-SET) Split Step 2: Supabase SQL Editor Revert DDL Snippet',
  '-- Precondition: revert_sql_rev39_sight24_dml_and_funcs_only.sql has already reverted guard_served_sets(8) back to 18 sights.',
  'DO $$',
  'DECLARE',
  '  v_max_len integer;',
  'BEGIN',
  '  SELECT coalesce(max(cardinality(sight_numbers)), 0) INTO v_max_len FROM public.guard_served_sets;',
  '  IF v_max_len > 18 THEN',
  "    RAISE EXCEPTION 'Rev 39 revert DDL blocked: guard_served_sets still has row with cardinality % (> 18); run revert_sql_rev39_sight24_dml_and_funcs_only.sql first', v_max_len;",
  '  END IF;',
  'END $$;',
  '',
  'ALTER TABLE public.guard_served_sets',
  '  DROP CONSTRAINT guard_served_sets_sight_numbers_check,',
  '  ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 18);',
  '',
  'DO $$',
  'DECLARE',
  '  v_chk text;',
  'BEGIN',
  '  SELECT pg_get_constraintdef(c.oid) INTO v_chk',
  '    FROM pg_constraint c',
  '    JOIN pg_class t ON t.oid = c.conrelid',
  '    JOIN pg_namespace n ON n.oid = t.relnamespace',
  "   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'",
  "     AND c.conname = 'guard_served_sets_sight_numbers_check';",
  "  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 18%' THEN",
  "    RAISE EXCEPTION 'Rev 39 revert DDL post-write mismatch on guard_served_sets_sight_numbers_check: expected <= 18, got %', coalesce(v_chk, '<missing>');",
  '  END IF;',
  'END $$;',
  '',
].join('\n');

const outputs = [
  ['sql_rev39_sight24_served_set.sql', forwardSql],
  ['revert_sql_rev39_sight24_served_set.sql', revertSql],
  ['sql_editor_ddl_constraint_rev39.sql', ddlForwardSql],
  ['sql_rev39_sight24_dml_and_funcs_only.sql', dmlFuncsForwardSql],
  ['revert_sql_rev39_sight24_dml_and_funcs_only.sql', dmlFuncsRevertSql],
  ['revert_sql_editor_ddl_constraint_rev39.sql', ddlRevertSql],
];

for (const [name, content] of outputs) {
  fs.writeFileSync(path.join(OUT_DIR, name), content, 'utf8');
}

const diffMd = [
  '# Revision 39 (`REV39-SIGHT24-SERVED-SET`) Verbatim SQL Diffs',
  '',
  '- Scope: `WALL-14059 D(1)` (add Sight 24 `"Isaiah 7:14: Almah vs Bethulah"`, `ESTABLISHED`, `628` chars to `guard_served_sets(8)` right between `23` and `25`; raise served-set cap `18 -> 19`).',
  '- Workflow changes required for served-set cap: **NONE** (`Init with Guards` `40`-row cap holds comfortably: `19` `GUARD SET (DG-8)` + `1` conclusion + `10` linked + `6` `SIGHT LINK` = `36 <= 40`).',
  '- Grants preserved explicitly on both read RPCs (`ASK 494 A2` / Rev 22D parity): `anon=true, authenticated=false, public=false, service_role=true, lab_seat=true`.',
  '- `operational_doc v152 section 4` SQL Editor DDL split provided: if Supabase MCP `execute_sql` times out on `ALTER TABLE ... DROP CONSTRAINT`, run `sql_editor_ddl_constraint_rev39.sql` in Supabase SQL Editor first, then `sql_rev39_sight24_dml_and_funcs_only.sql` via `execute_sql` (zero `DROP` statements). Revert symmetrically: `revert_sql_rev39_sight24_dml_and_funcs_only.sql` first, then `revert_sql_editor_ddl_constraint_rev39.sql`.',
  '',
  '## 1. `public.debate_arsenal_guarded(text)`',
  '- Prior live `prosrc_md5` (Rev 22D v2, `audit 44499`): `' + EXPECTED_ARSENAL_MD5 + '` (`' + EXPECTED_ARSENAL_LEN + '` chars)',
  '- Candidate `prosrc_md5`: `' + arsenalNewMd5 + '` (`' + arsenalNew.length + '` chars)',
  '- Only change (existing body preserved byte-for-byte):',
  '```sql',
  '-  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 18),',
  '+  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 19),',
  '```',
  '',
  '## 2. `public.debate_sight_links(text, integer, integer)`',
  '- Prior live `prosrc_md5` (Rev 22D v2, `audit 44499`): `' + EXPECTED_LINKS_MD5 + '` (`' + EXPECTED_LINKS_LEN + '` chars)',
  '- Candidate `prosrc_md5`: `' + linksNewMd5 + '` (`' + linksNew.length + '` chars)',
  '- Only change (existing body preserved byte-for-byte):',
  '```sql',
  '-  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 18),',
  '+  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 19),',
  '```',
  '',
  '## 3. `public.guard_served_sets` CHECK constraint + `guard_num = 8`',
  '- Prior CHECK constraint (`guard_served_sets_sight_numbers_check`): `cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 18`',
  '- Candidate CHECK constraint (`guard_served_sets_sight_numbers_check`, altered BEFORE `UPDATE`, restored AFTER revert `UPDATE`): `cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 19`',
  '- Prior `sight_numbers` (18): `ARRAY[' + PRIOR_SIGHTS.join(',') + ']`',
  '- Candidate `sight_numbers` (19): `ARRAY[' + NEW_SIGHTS.join(',') + ']`',
  '- Appended `ruled_ref` provenance (zero operator name per section 0(7)): `' + RULED_SUFFIX + '`',
  '',
].join('\n');

fs.writeFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), diffMd, 'utf8');

const filesMeta = {};
for (const name of [...outputs.map(o => o[0]), 's1_verbatim_diffs.md']) {
  const p = path.join(OUT_DIR, name);
  const buf = fs.readFileSync(p);
  filesMeta[name] = {
    bytes: buf.length,
    sha256: sha256hex(buf),
  };
}

const manifest = {
  package: 'REVISION 39 (REV39-SIGHT24-SERVED-SET)',
  scope: 'WALL-14059 D(1): Add Sight 24 between 23 and 25 in guard_served_sets(8); raise cap 18 -> 19',
  workflow_changed: false,
  sql_editor_ddl_split_provided: true,
  init_with_guards_cap_check: {
    guard_set_dg8: 19,
    held_conclusions: 1,
    linked_rows: 10,
    sight_link_cap: 6,
    total_max: 36,
    init_cap: 40,
    within_cap: true,
  },
  functions: {
    debate_arsenal_guarded: {
      prior_prosrc_md5: EXPECTED_ARSENAL_MD5,
      prior_prosrc_len: EXPECTED_ARSENAL_LEN,
      new_prosrc_md5: arsenalNewMd5,
      new_prosrc_len: arsenalNew.length,
    },
    debate_sight_links: {
      prior_prosrc_md5: EXPECTED_LINKS_MD5,
      prior_prosrc_len: EXPECTED_LINKS_LEN,
      new_prosrc_md5: linksNewMd5,
      new_prosrc_len: linksNew.length,
    },
  },
  guard_served_sets_dg8: {
    prior_count: PRIOR_SIGHTS.length,
    prior_sights: PRIOR_SIGHTS,
    added_sight: ADDED_SIGHT,
    inserted_between: [23, 25],
    new_count: NEW_SIGHTS.length,
    new_sights: NEW_SIGHTS,
  },
  files: filesMeta,
};

fs.writeFileSync(path.join(OUT_DIR, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');

console.log(JSON.stringify({
  ok: true,
  arsenal_md5: EXPECTED_ARSENAL_MD5 + ' -> ' + arsenalNewMd5,
  links_md5: EXPECTED_LINKS_MD5 + ' -> ' + linksNewMd5,
  sights_count: PRIOR_SIGHTS.length + ' -> ' + NEW_SIGHTS.length,
  cap_check: '36 <= 40',
  files: Object.keys(filesMeta).length,
}, null, 2));
