'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;

const ARSENAL_REL = 'live_snapshots/sql_debate_arsenal_guarded_live.sql';
const LINKS_REL = 'live_snapshots/sql_debate_sight_links_live.sql';

const EXPECTED_ARSENAL_MD5 = 'c1c3261ee50c190497e9280ce17c8a7b';
const EXPECTED_ARSENAL_LEN = 2134;
const EXPECTED_LINKS_MD5 = 'd47c9ad63fa0f0f60a7c71873cce5516';
const EXPECTED_LINKS_LEN = 3180;

const PRIOR_SIGHTS = [1578, 1822, 519, 10, 8, 9, 32, 23, 25, 50, 55, 266];
const ADDED_SIGHTS = [6, 1825, 1826, 1824, 1827, 1828];
const NEW_SIGHTS = [...PRIOR_SIGHTS, ...ADDED_SIGHTS];

function md5hex(s) {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}
function sha256_16(bufOrStr) {
  return crypto.createHash('sha256').update(bufOrStr).digest('hex').slice(0, 16);
}
function extractProsrc(rawSql) {
  const norm = rawSql.replace(/\r\n/g, '\n');
  const tag = '$function$';
  const a = norm.indexOf('AS ' + tag) + ('AS ' + tag).length;
  const b = norm.lastIndexOf(tag + ';');
  if (a < 0 || b <= a) throw new Error('Failed to extract $function$ body');
  return norm.slice(a, b);
}

const arsenalLive = extractProsrc(fs.readFileSync(path.join(ROOT, ARSENAL_REL), 'utf8'));
const linksLive = extractProsrc(fs.readFileSync(path.join(ROOT, LINKS_REL), 'utf8'));

if (md5hex(arsenalLive) !== EXPECTED_ARSENAL_MD5 || arsenalLive.length !== EXPECTED_ARSENAL_LEN) {
  throw new Error('debate_arsenal_guarded live mismatch: md5=' + md5hex(arsenalLive) + ' len=' + arsenalLive.length);
}
if (md5hex(linksLive) !== EXPECTED_LINKS_MD5 || linksLive.length !== EXPECTED_LINKS_LEN) {
  throw new Error('debate_sight_links live mismatch: md5=' + md5hex(linksLive) + ' len=' + linksLive.length);
}

const ARSENAL_TARGET = '  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 12),';
const ARSENAL_REPL = '  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 18),';
const LINKS_TARGET = '  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 12),';
const LINKS_REPL = '  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 18),';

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

const RULED_SUFFIX = "Sights 6, 1825, 1826, 1824, 1827, 1828 added and limit raised to 18 on the operator''s approval 2026-12-02 14:17-14:18 CST (project chat team-fix ruling, WALL-13761) and 14:34-14:35 CST (Anti_Neon_C1 thread, P2a+P4, WALL-13683, WALL-13734, WALL-13736, WALL-13758)";

const forwardSql = [
  '-- Revision 22D v2 (P2a + P4 Served-Set Expansion: WALL-13683, WALL-13733..13738, WALL-13758, WALL-13761)',
  '-- Strictly offline staged SQL (NOT executed live).',
  '-- Operational Doc v151 section 20: another executing seat should replace Anti_Neon_C1 with its own fireable session_id in the same call.',
  'BEGIN;',
  "SET LOCAL truth.session_id = 'Anti_Neon_C1';",
  '',
  '-- 1. Prior-state assertions (both function prosrc_md5 values, guard_served_sets_sight_numbers_check <= 12, guard_served_sets.guard_num=8, and production_safe on all 6 added sights)',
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
  "    RAISE EXCEPTION 'Rev 22D prior-state mismatch on debate_arsenal_guarded: expected " + EXPECTED_ARSENAL_MD5 + ", got %', coalesce(v_arsenal_md5, '<missing>');",
  '  END IF;',
  '',
  '  SELECT md5(p.prosrc) INTO v_links_md5',
  '    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace',
  "   WHERE n.nspname = 'public' AND p.proname = 'debate_sight_links'",
  "     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text, p_sight_cap integer, p_char_cap integer';",
  "  IF v_links_md5 IS DISTINCT FROM '" + EXPECTED_LINKS_MD5 + "' THEN",
  "    RAISE EXCEPTION 'Rev 22D prior-state mismatch on debate_sight_links: expected " + EXPECTED_LINKS_MD5 + ", got %', coalesce(v_links_md5, '<missing>');",
  '  END IF;',
  '',
  '  SELECT pg_get_constraintdef(c.oid) INTO v_chk',
  '    FROM pg_constraint c',
  '    JOIN pg_class t ON t.oid = c.conrelid',
  '    JOIN pg_namespace n ON n.oid = t.relnamespace',
  "   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'",
  "     AND c.conname = 'guard_served_sets_sight_numbers_check';",
  "  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 12%' THEN",
  "    RAISE EXCEPTION 'Rev 22D prior-state mismatch on guard_served_sets_sight_numbers_check: expected <= 12, got %', coalesce(v_chk, '<missing>');",
  '  END IF;',
  '',
  '  SELECT sight_numbers INTO v_sights FROM public.guard_served_sets WHERE guard_num = 8;',
  '  IF v_sights IS DISTINCT FROM ARRAY[' + PRIOR_SIGHTS.join(',') + '] THEN',
  "    RAISE EXCEPTION 'Rev 22D prior-state mismatch on guard_served_sets(8): got %', coalesce(v_sights::text, '<missing>');",
  '  END IF;',
  '',
  '  SELECT count(*) INTO v_safe_cnt FROM public.kb_sights',
  '   WHERE sight_number = ANY(ARRAY[' + ADDED_SIGHTS.join(',') + '])',
  '     AND coalesce(production_safe, true) = true;',
  '  IF v_safe_cnt <> 6 THEN',
  "    RAISE EXCEPTION 'Rev 22D production_safe check failed: expected 6 safe sights among (6,1825,1826,1824,1827,1828), got %', v_safe_cnt;",
  '  END IF;',
  'END $$;',
  '',
  '-- 2. Update public.debate_arsenal_guarded(text): LIMIT 12 -> LIMIT 18 ONLY',
  'CREATE OR REPLACE FUNCTION public.debate_arsenal_guarded(p_topic text)',
  ' RETURNS TABLE(id integer, status text, layer text, passage_anchor text, conclusion_text text, kind text, link_note text)',
  ' LANGUAGE sql',
  ' STABLE SECURITY DEFINER',
  " SET search_path TO 'public'",
  'AS $function$' + arsenalNew + '$function$;',
  '',
  'REVOKE ALL ON FUNCTION public.debate_arsenal_guarded(text) FROM PUBLIC, authenticated;',
  'GRANT EXECUTE ON FUNCTION public.debate_arsenal_guarded(text) TO anon, service_role, lab_seat;',
  '',
  '-- 3. Update public.debate_sight_links(text,integer,integer): LIMIT 12 -> LIMIT 18 ONLY',
  'CREATE OR REPLACE FUNCTION public.debate_sight_links(p_topic text, p_sight_cap integer DEFAULT 6, p_char_cap integer DEFAULT 50000)',
  ' RETURNS TABLE(id integer, status text, layer text, passage_anchor text, conclusion_text text, kind text, link_note text)',
  ' LANGUAGE sql',
  ' STABLE SECURITY DEFINER',
  " SET search_path TO 'public', 'pg_temp'",
  'AS $function$' + linksNew + '$function$;',
  '',
  'REVOKE ALL ON FUNCTION public.debate_sight_links(text, integer, integer) FROM PUBLIC, authenticated;',
  'GRANT EXECUTE ON FUNCTION public.debate_sight_links(text, integer, integer) TO anon, service_role, lab_seat;',
  '',
  '-- 4. Raise table CHECK constraint guard_served_sets_sight_numbers_check (12 -> 18) BEFORE UPDATE',
  'ALTER TABLE public.guard_served_sets',
  '  DROP CONSTRAINT guard_served_sets_sight_numbers_check,',
  '  ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 18);',
  '',
  '-- 5. Update public.guard_served_sets (guard_num = 8): 12 -> 18 sights in priority order',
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
  "  IF v_arsenal_md5 IS DISTINCT FROM '" + arsenalNewMd5 + "' THEN",
  "    RAISE EXCEPTION 'Rev 22D post-write mismatch on debate_arsenal_guarded: expected " + arsenalNewMd5 + ", got %', coalesce(v_arsenal_md5, '<missing>');",
  '  END IF;',
  '',
  '  SELECT md5(p.prosrc) INTO v_links_md5',
  '    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace',
  "   WHERE n.nspname = 'public' AND p.proname = 'debate_sight_links'",
  "     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text, p_sight_cap integer, p_char_cap integer';",
  "  IF v_links_md5 IS DISTINCT FROM '" + linksNewMd5 + "' THEN",
  "    RAISE EXCEPTION 'Rev 22D post-write mismatch on debate_sight_links: expected " + linksNewMd5 + ", got %', coalesce(v_links_md5, '<missing>');",
  '  END IF;',
  '',
  '  SELECT pg_get_constraintdef(c.oid) INTO v_chk',
  '    FROM pg_constraint c',
  '    JOIN pg_class t ON t.oid = c.conrelid',
  '    JOIN pg_namespace n ON n.oid = t.relnamespace',
  "   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'",
  "     AND c.conname = 'guard_served_sets_sight_numbers_check';",
  "  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 18%' THEN",
  "    RAISE EXCEPTION 'Rev 22D post-write mismatch on guard_served_sets_sight_numbers_check: expected <= 18, got %', coalesce(v_chk, '<missing>');",
  '  END IF;',
  '',
  '  SELECT sight_numbers INTO v_sights FROM public.guard_served_sets WHERE guard_num = 8;',
  '  IF v_sights IS DISTINCT FROM ARRAY[' + NEW_SIGHTS.join(',') + '] OR array_length(v_sights, 1) <> 18 THEN',
  "    RAISE EXCEPTION 'Rev 22D post-write mismatch on guard_served_sets(8): got %', coalesce(v_sights::text, '<missing>');",
  '  END IF;',
  '',
  "  IF NOT has_function_privilege('anon', 'public.debate_arsenal_guarded(text)', 'EXECUTE')",
  "     OR has_function_privilege('authenticated', 'public.debate_arsenal_guarded(text)', 'EXECUTE')",
  "     OR NOT has_function_privilege('service_role', 'public.debate_arsenal_guarded(text)', 'EXECUTE')",
  "     OR NOT has_function_privilege('lab_seat', 'public.debate_arsenal_guarded(text)', 'EXECUTE') THEN",
  "    RAISE EXCEPTION 'Rev 22D grant check failed on debate_arsenal_guarded';",
  '  END IF;',
  '',
  "  IF NOT has_function_privilege('anon', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')",
  "     OR has_function_privilege('authenticated', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')",
  "     OR NOT has_function_privilege('service_role', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')",
  "     OR NOT has_function_privilege('lab_seat', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE') THEN",
  "    RAISE EXCEPTION 'Rev 22D grant check failed on debate_sight_links';",
  '  END IF;',
  'END $$;',
  '',
  'COMMIT;',
  '',
].join('\n');

const revertSql = [
  '-- Revert Revision 22D v2 (P2a + P4 Served-Set Expansion): Restore exact prior live state',
  '-- Restores debate_arsenal_guarded (c1c3261ee50c190497e9280ce17c8a7b), debate_sight_links (d47c9ad63fa0f0f60a7c71873cce5516), guard_served_sets(8) (12 sights), and guard_served_sets_sight_numbers_check (<= 12).',
  '-- Operational Doc v151 section 20: another executing seat should replace Anti_Neon_C1 with its own fireable session_id in the same call.',
  'BEGIN;',
  "SET LOCAL truth.session_id = 'Anti_Neon_C1';",
  '',
  'CREATE OR REPLACE FUNCTION public.debate_arsenal_guarded(p_topic text)',
  ' RETURNS TABLE(id integer, status text, layer text, passage_anchor text, conclusion_text text, kind text, link_note text)',
  ' LANGUAGE sql',
  ' STABLE SECURITY DEFINER',
  " SET search_path TO 'public'",
  'AS $function$' + arsenalLive + '$function$;',
  '',
  'REVOKE ALL ON FUNCTION public.debate_arsenal_guarded(text) FROM PUBLIC, authenticated;',
  'GRANT EXECUTE ON FUNCTION public.debate_arsenal_guarded(text) TO anon, service_role, lab_seat;',
  '',
  'CREATE OR REPLACE FUNCTION public.debate_sight_links(p_topic text, p_sight_cap integer DEFAULT 6, p_char_cap integer DEFAULT 50000)',
  ' RETURNS TABLE(id integer, status text, layer text, passage_anchor text, conclusion_text text, kind text, link_note text)',
  ' LANGUAGE sql',
  ' STABLE SECURITY DEFINER',
  " SET search_path TO 'public', 'pg_temp'",
  'AS $function$' + linksLive + '$function$;',
  '',
  'REVOKE ALL ON FUNCTION public.debate_sight_links(text, integer, integer) FROM PUBLIC, authenticated;',
  'GRANT EXECUTE ON FUNCTION public.debate_sight_links(text, integer, integer) TO anon, service_role, lab_seat;',
  '',
  '-- Revert sight_numbers (18 -> 12) FIRST so restoring CHECK (<= 12) succeeds cleanly',
  'UPDATE public.guard_served_sets',
  '   SET sight_numbers = ARRAY[' + PRIOR_SIGHTS.join(',') + '],',
  "       ruled_ref = replace(replace(coalesce(ruled_ref, ''), '; " + RULED_SUFFIX + "', ''), '" + RULED_SUFFIX + "', ''),",
  '       updated_at = now()',
  ' WHERE guard_num = 8;',
  '',
  'ALTER TABLE public.guard_served_sets',
  '  DROP CONSTRAINT guard_served_sets_sight_numbers_check,',
  '  ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 12);',
  '',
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
  "  IF v_arsenal_md5 IS DISTINCT FROM '" + EXPECTED_ARSENAL_MD5 + "' THEN",
  "    RAISE EXCEPTION 'Rev 22D revert mismatch on debate_arsenal_guarded: got %', coalesce(v_arsenal_md5, '<missing>');",
  '  END IF;',
  '',
  '  SELECT md5(p.prosrc) INTO v_links_md5',
  '    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace',
  "   WHERE n.nspname = 'public' AND p.proname = 'debate_sight_links'",
  "     AND pg_get_function_identity_arguments(p.oid) = 'p_topic text, p_sight_cap integer, p_char_cap integer';",
  "  IF v_links_md5 IS DISTINCT FROM '" + EXPECTED_LINKS_MD5 + "' THEN",
  "    RAISE EXCEPTION 'Rev 22D revert mismatch on debate_sight_links: got %', coalesce(v_links_md5, '<missing>');",
  '  END IF;',
  '',
  '  SELECT sight_numbers INTO v_sights FROM public.guard_served_sets WHERE guard_num = 8;',
  '  IF v_sights IS DISTINCT FROM ARRAY[' + PRIOR_SIGHTS.join(',') + '] THEN',
  "    RAISE EXCEPTION 'Rev 22D revert mismatch on guard_served_sets(8): got %', coalesce(v_sights::text, '<missing>');",
  '  END IF;',
  '',
  '  SELECT pg_get_constraintdef(c.oid) INTO v_chk',
  '    FROM pg_constraint c',
  '    JOIN pg_class t ON t.oid = c.conrelid',
  '    JOIN pg_namespace n ON n.oid = t.relnamespace',
  "   WHERE n.nspname = 'public' AND t.relname = 'guard_served_sets'",
  "     AND c.conname = 'guard_served_sets_sight_numbers_check';",
  "  IF v_chk IS NULL OR v_chk NOT LIKE '%<= 12%' THEN",
  "    RAISE EXCEPTION 'Rev 22D revert mismatch on guard_served_sets_sight_numbers_check: expected <= 12, got %', coalesce(v_chk, '<missing>');",
  '  END IF;',
  'END $$;',
  '',
  'COMMIT;',
  '',
].join('\n');

const fwdPath = path.join(OUT_DIR, 'sql_rev22d_p2a_p4_served_set.sql');
const revPath = path.join(OUT_DIR, 'revert_sql_rev22d_p2a_p4_served_set.sql');
fs.writeFileSync(fwdPath, forwardSql, 'utf8');
fs.writeFileSync(revPath, revertSql, 'utf8');

const diffMd = [
  '# Revision 22D (`P2a` + `P4` Served-Set Expansion) Verbatim SQL Diffs',
  '',
  '- Scope: `WALL-13683`, `WALL-13733..13738` (engine-side SQL served-set cap `12 -> 18` + 6 DG-8 sights `6, 1825, 1826, 1824, 1827, 1828`).',
  '- Workflow changes required: **NONE** (`0` n8n nodes modified; `Init with Guards` 40-row cap holds comfortably: `18` `GUARD SET (DG-8)` + `1` conclusion + `10` linked + `6` `SIGHT LINK` = `35 <= 40`).',
  '- Grants preserved explicitly on both functions: `anon=true, authenticated=false, public=false, service_role=true, lab_seat=true`.',
  '',
  '## 1. `public.debate_arsenal_guarded(text)`',
  '- Prior `prosrc_md5`: `' + EXPECTED_ARSENAL_MD5 + '` (`' + EXPECTED_ARSENAL_LEN + '` chars)',
  '- Candidate `prosrc_md5`: `' + arsenalNewMd5 + '` (`' + arsenalNew.length + '` chars)',
  '- Only change (existing body including its existing `\' — \'` separator preserved byte-for-byte):',
  '```sql',
  '-  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 12),',
  '+  g8 AS (SELECT * FROM gr ORDER BY guard_num, ord LIMIT 18),',
  '```',
  '',
  '## 2. `public.debate_sight_links(text, integer, integer)`',
  '- Prior `prosrc_md5`: `' + EXPECTED_LINKS_MD5 + '` (`' + EXPECTED_LINKS_LEN + '` chars)',
  '- Candidate `prosrc_md5`: `' + linksNewMd5 + '` (`' + linksNew.length + '` chars)',
  '- Only change (existing body including its existing `\' — \'` separator preserved byte-for-byte):',
  '```sql',
  '-  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 12),',
  '+  g8 AS (SELECT gr.gid FROM gr ORDER BY gr.guard_num, gr.ord LIMIT 18),',
  '```',
  '',
  '## 3. `public.guard_served_sets` CHECK constraint + `guard_num = 8`',
  '- Prior CHECK constraint (`guard_served_sets_sight_numbers_check`): `cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 12`',
  '- Candidate CHECK constraint (`guard_served_sets_sight_numbers_check`, altered BEFORE `UPDATE`, restored AFTER revert `UPDATE`): `cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 18`',
  '- Prior `sight_numbers` (12): `ARRAY[' + PRIOR_SIGHTS.join(',') + ']`',
  '- Candidate `sight_numbers` (18): `ARRAY[' + NEW_SIGHTS.join(',') + ']`',
  '- Appended `ruled_ref` provenance (zero operator name per section 0(7)): `' + RULED_SUFFIX.replace(/''/g, "'") + '`',
  '',
].join('\n');

const diffPath = path.join(OUT_DIR, 's1_verbatim_diffs.md');
fs.writeFileSync(diffPath, diffMd, 'utf8');

const manifest = {
  package: 'REVISION 22D (REV22D-P2A-P4-SERVED-SET)',
  scope: 'WALL-13683, WALL-13733..13738',
  workflow_changed: false,
  init_with_guards_cap_check: {
    guard_set_dg8: 18,
    held_conclusions: 1,
    linked_rows: 10,
    sight_link_cap: 6,
    total_max: 35,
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
    added_sights: ADDED_SIGHTS,
    new_count: NEW_SIGHTS.length,
    new_sights: NEW_SIGHTS,
  },
  files: {
    'sql_rev22d_p2a_p4_served_set.sql': {
      bytes: fs.statSync(fwdPath).size,
      sha256_16: sha256_16(fs.readFileSync(fwdPath)),
    },
    'revert_sql_rev22d_p2a_p4_served_set.sql': {
      bytes: fs.statSync(revPath).size,
      sha256_16: sha256_16(fs.readFileSync(revPath)),
    },
    's1_verbatim_diffs.md': {
      bytes: fs.statSync(diffPath).size,
      sha256_16: sha256_16(fs.readFileSync(diffPath)),
    },
  },
};

const manifestPath = path.join(OUT_DIR, 'manifest_rev22d_p2a_p4.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  arsenal_md5: EXPECTED_ARSENAL_MD5 + ' -> ' + arsenalNewMd5,
  links_md5: EXPECTED_LINKS_MD5 + ' -> ' + linksNewMd5,
  sights_count: PRIOR_SIGHTS.length + ' -> ' + NEW_SIGHTS.length,
  cap_check: '35 <= 40',
}, null, 2));
