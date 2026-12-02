'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;
const LIVE_SQL_REL = 'live_snapshots/sql_record_debate_row_tokens_live.sql';
const EXPECTED_PRIOR_MD5 = '92a05caa3d86fb2ec94e97376bf9b055';
const EXPECTED_PRIOR_LEN = 3420;

function md5hex(s) {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}
function sha256_16(bufOrStr) {
  return crypto.createHash('sha256').update(bufOrStr).digest('hex').slice(0, 16);
}

const liveRaw = fs.readFileSync(path.join(ROOT, LIVE_SQL_REL), 'utf8').replace(/\r\n/g, '\n');
const TAG = '$function$';
const a = liveRaw.indexOf('AS ' + TAG) + ('AS ' + TAG).length;
const b = liveRaw.lastIndexOf(TAG + ';');
if (a < 0 || b <= a) throw new Error('Could not locate $function$ body in ' + LIVE_SQL_REL);
const liveProsrc = liveRaw.slice(a, b);
const liveMd5 = md5hex(liveProsrc);
if (liveMd5 !== EXPECTED_PRIOR_MD5 || liveProsrc.length !== EXPECTED_PRIOR_LEN) {
  throw new Error('Live prosrc mismatch: md5=' + liveMd5 + ' len=' + liveProsrc.length);
}

const TARGET_WHERE = [
  "   WHERE run_token = p_run_token",
  "     AND created_at > now() - interval '6 hours'",
  "     AND p_input >= coalesce(input_tokens, 0)",
  "     AND p_output >= coalesce(output_tokens, 0)",
  "     AND p_cache_write >= coalesce(cache_write_tokens, 0)",
  "     AND p_cache_read >= coalesce(cache_read_tokens, 0);",
].join('\n');

const REPL_WHERE = [
  "   WHERE run_token = p_run_token",
  "     AND created_at > now() - interval '6 hours'",
  "     AND p_input IS NOT NULL",
  "     AND (",
  "       p_output >= coalesce(output_tokens, 0)",
  "       OR (p_calls IS NOT NULL AND jsonb_typeof(p_calls) = 'array' AND jsonb_array_length(p_calls) > 0)",
  "     );",
].join('\n');

const idx = liveProsrc.indexOf(TARGET_WHERE);
if (idx < 0) throw new Error('Target WHERE clause not found in live prosrc');
if (liveProsrc.indexOf(TARGET_WHERE, idx + 1) >= 0) throw new Error('Duplicate target WHERE clause');

const newProsrc = liveProsrc.slice(0, idx) + REPL_WHERE + liveProsrc.slice(idx + TARGET_WHERE.length);
const newMd5 = md5hex(newProsrc);

// Verify pricing/cost block is 100% byte-identical
const pricingMarker = '  IF p_calls IS NOT NULL AND jsonb_typeof(p_calls) = \'array\' THEN';
const pOld = liveProsrc.slice(liveProsrc.indexOf(pricingMarker));
const pNew = newProsrc.slice(newProsrc.indexOf(pricingMarker));
if (!pOld || pOld !== pNew) throw new Error('Pricing/cost block diverged');

const FN_SIG = 'public.record_debate_row_tokens(p_run_token text, p_input bigint, p_output bigint, p_cache_write bigint, p_cache_read bigint, p_calls jsonb DEFAULT NULL::jsonb)';
const FN_ID_SIG = 'public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb)';

const forwardSql = [
  '-- Revision 22C (ASK 701 / BUG-44407-2): Fix record_debate_row_tokens silent cache-write refusal',
  '-- Strictly offline staged SQL (NOT executed live).',
  '-- Operational Doc v151 section 20: another executing seat should replace Anti_Neon_C1 with its own fireable session_id in the same call.',
  'BEGIN;',
  "SET LOCAL truth.session_id = 'Anti_Neon_C1';",
  '',
  'DO $$',
  'DECLARE v_md5 text;',
  'BEGIN',
  '  SELECT md5(p.prosrc) INTO v_md5',
  '    FROM pg_proc p',
  '    JOIN pg_namespace n ON n.oid = p.pronamespace',
  "   WHERE n.nspname = 'public'",
  "     AND p.proname = 'record_debate_row_tokens'",
  "     AND pg_get_function_identity_arguments(p.oid) = 'p_run_token text, p_input bigint, p_output bigint, p_cache_write bigint, p_cache_read bigint, p_calls jsonb';",
  "  IF v_md5 IS DISTINCT FROM '" + EXPECTED_PRIOR_MD5 + "' THEN",
  "    RAISE EXCEPTION 'ASK 701 prior-state mismatch: expected " + EXPECTED_PRIOR_MD5 + ", got %', coalesce(v_md5, '<missing>');",
  '  END IF;',
  'END $$;',
  '',
  'CREATE OR REPLACE FUNCTION ' + FN_SIG,
  ' RETURNS integer',
  ' LANGUAGE plpgsql',
  ' SECURITY DEFINER',
  " SET search_path TO 'public', 'pg_temp'",
  'AS $function$' + newProsrc + '$function$;',
  '',
  '-- ASK 494 A2 privilege fence preserved explicitly',
  'REVOKE ALL ON FUNCTION ' + FN_ID_SIG + ' FROM PUBLIC, anon, authenticated;',
  'GRANT EXECUTE ON FUNCTION ' + FN_ID_SIG + ' TO service_role, lab_seat;',
  '',
  'DO $$',
  'DECLARE v_md5 text;',
  'BEGIN',
  '  SELECT md5(p.prosrc) INTO v_md5',
  '    FROM pg_proc p',
  '    JOIN pg_namespace n ON n.oid = p.pronamespace',
  "   WHERE n.nspname = 'public'",
  "     AND p.proname = 'record_debate_row_tokens'",
  "     AND pg_get_function_identity_arguments(p.oid) = 'p_run_token text, p_input bigint, p_output bigint, p_cache_write bigint, p_cache_read bigint, p_calls jsonb';",
  "  IF v_md5 IS DISTINCT FROM '" + newMd5 + "' THEN",
  "    RAISE EXCEPTION 'ASK 701 post-write mismatch: expected " + newMd5 + ", got %', coalesce(v_md5, '<missing>');",
  '  END IF;',
  'END $$;',
  '',
  'COMMIT;',
  '',
].join('\n');

const revertSql = [
  '-- Revert Revision 22C (ASK 701): Restore exact prior live public.record_debate_row_tokens',
  '-- Restores prosrc_md5 = ' + EXPECTED_PRIOR_MD5 + ' (len = ' + EXPECTED_PRIOR_LEN + ').',
  '-- Operational Doc v151 section 20: another executing seat should replace Anti_Neon_C1 with its own fireable session_id in the same call.',
  'BEGIN;',
  "SET LOCAL truth.session_id = 'Anti_Neon_C1';",
  '',
  'CREATE OR REPLACE FUNCTION ' + FN_SIG,
  ' RETURNS integer',
  ' LANGUAGE plpgsql',
  ' SECURITY DEFINER',
  " SET search_path TO 'public', 'pg_temp'",
  'AS $function$' + liveProsrc + '$function$;',
  '',
  '-- ASK 494 A2 privilege fence preserved explicitly',
  'REVOKE ALL ON FUNCTION ' + FN_ID_SIG + ' FROM PUBLIC, anon, authenticated;',
  'GRANT EXECUTE ON FUNCTION ' + FN_ID_SIG + ' TO service_role, lab_seat;',
  '',
  'DO $$',
  'DECLARE v_md5 text;',
  'BEGIN',
  '  SELECT md5(p.prosrc) INTO v_md5',
  '    FROM pg_proc p',
  '    JOIN pg_namespace n ON n.oid = p.pronamespace',
  "   WHERE n.nspname = 'public'",
  "     AND p.proname = 'record_debate_row_tokens'",
  "     AND pg_get_function_identity_arguments(p.oid) = 'p_run_token text, p_input bigint, p_output bigint, p_cache_write bigint, p_cache_read bigint, p_calls jsonb';",
  "  IF v_md5 IS DISTINCT FROM '" + EXPECTED_PRIOR_MD5 + "' THEN",
  "    RAISE EXCEPTION 'ASK 701 revert mismatch: expected " + EXPECTED_PRIOR_MD5 + ", got %', coalesce(v_md5, '<missing>');",
  '  END IF;',
  'END $$;',
  '',
  'COMMIT;',
  '',
].join('\n');

const fwdPath = path.join(OUT_DIR, 'sql_record_debate_row_tokens_rev22c.sql');
const revPath = path.join(OUT_DIR, 'revert_sql_record_debate_row_tokens_rev22c.sql');
fs.writeFileSync(fwdPath, forwardSql, 'utf8');
fs.writeFileSync(revPath, revertSql, 'utf8');

const diffMd = [
  '# Revision 22C (`ASK 701` / `BUG-44407-2`) Verbatim SQL Diff',
  '',
  '- Target function: `public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb)`',
  '- Prior live `prosrc_md5`: `' + EXPECTED_PRIOR_MD5 + '` (`' + EXPECTED_PRIOR_LEN + '` chars, `live_snapshots/sql_record_debate_row_tokens_live.sql`)',
  '- Candidate `prosrc_md5`: `' + newMd5 + '` (`' + newProsrc.length + '` chars)',
  '- Pricing/cost block (`IF p_calls IS NOT NULL ... END IF;`): **100% byte-for-byte identical** (`' + pNew.length + '` chars)',
  '- `ASK 494 A2` grants: `REVOKE ALL FROM PUBLIC, anon, authenticated; GRANT EXECUTE TO service_role, lab_seat;` preserved explicitly.',
  '- Workflow changes required: **NONE** (`0` n8n nodes modified).',
  '',
  '## Verbatim `WHERE` Clause Diff (First `UPDATE debate_results`)',
  '',
  'Before:',
  '```sql',
  TARGET_WHERE,
  '```',
  '',
  'After:',
  '```sql',
  REPL_WHERE,
  '```',
  '',
  '## Companion `Build Save Body` `__normU` Parity Note',
  '',
  'This SQL fix stands cleanly on its own without requiring any `Build Save Body` workflow change:',
  '- Every completed or post-panel fail-closed run (including Run `44407`) reaches `Panel Tokens -> Write Tokens`, which supplies the authoritative normalized post-panel totals (`p_input`, `p_output`, `p_cache_write`, `p_cache_read`, `p_calls`) and now updates all four top-level columns cleanly.',
  '- `Salvage Write Tokens` passes `p_input = NULL` and remains a clean no-op on the first `UPDATE` while still updating `call_costs` and `run_cost_usd`.',
  '- An optional future follow-up aligning `Build Save Body` `__normU` with `Panel Tokens` `ov` / `__oaDir` normalization would only affect rows that abort mid-debate *before* `Panel Tokens` runs, and is not required to close `ASK 701` / `BUG-44407-2`.',
  '',
].join('\n');

const diffPath = path.join(OUT_DIR, 's1_verbatim_diffs.md');
fs.writeFileSync(diffPath, diffMd, 'utf8');

const manifest = {
  package: 'REVISION 22C (REV22C-ASK701-TOKENS)',
  ask: 'ASK 701 / BUG-44407-2',
  workflow_changed: false,
  function: FN_ID_SIG,
  prior_prosrc_md5: EXPECTED_PRIOR_MD5,
  prior_prosrc_len: EXPECTED_PRIOR_LEN,
  new_prosrc_md5: newMd5,
  new_prosrc_len: newProsrc.length,
  pricing_block_identical: true,
  pricing_block_len: pNew.length,
  files: {
    'sql_record_debate_row_tokens_rev22c.sql': {
      bytes: fs.statSync(fwdPath).size,
      sha256_16: sha256_16(fs.readFileSync(fwdPath)),
    },
    'revert_sql_record_debate_row_tokens_rev22c.sql': {
      bytes: fs.statSync(revPath).size,
      sha256_16: sha256_16(fs.readFileSync(revPath)),
    },
    's1_verbatim_diffs.md': {
      bytes: fs.statSync(diffPath).size,
      sha256_16: sha256_16(fs.readFileSync(diffPath)),
    },
  },
};

const manifestPath = path.join(OUT_DIR, 'manifest_rev22c_ask701.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  prior_prosrc_md5: EXPECTED_PRIOR_MD5,
  new_prosrc_md5: newMd5,
  new_prosrc_len: newProsrc.length,
  pricing_block_identical: true,
}, null, 2));
