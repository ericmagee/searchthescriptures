'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const assert = require('assert');

const OUT_DIR = __dirname;
const ROOT = path.resolve(__dirname, '..', '..');

function md5hex(s) {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}

function extractDollarBlocks(sql) {
  const blocks = [];
  const re = /\$([A-Za-z_]*)\$/g;
  let m;
  let open = null;
  while ((m = re.exec(sql)) !== null) {
    const tag = m[0];
    if (!open) {
      open = { tag, start: m.index + tag.length };
    } else if (open.tag === tag) {
      blocks.push({ tag, body: sql.slice(open.start, m.index) });
      open = null;
    }
  }
  assert.strictEqual(open, null, 'Unclosed dollar-quoted block: ' + (open && open.tag));
  return blocks;
}

function checkParenBalance(text) {
  let open = 0;
  let close = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === '(') open++;
    else if (text[i] === ')') close++;
  }
  return { open, close, balanced: open === close };
}

let pass = 0;
let fail = 0;
function test(name, fn) {
  try {
    fn();
    console.log('[PASS]', name);
    pass++;
  } catch (err) {
    console.error('[FAIL]', name, '-', err && err.stack ? err.stack : err);
    fail++;
  }
}

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev22c_ask701.json'), 'utf8'));
const fwdSql = fs.readFileSync(path.join(OUT_DIR, 'sql_record_debate_row_tokens_rev22c.sql'), 'utf8');
const revSql = fs.readFileSync(path.join(OUT_DIR, 'revert_sql_record_debate_row_tokens_rev22c.sql'), 'utf8');

const livePath = path.join(ROOT, 'live_snapshots', 'sql_record_debate_row_tokens_live.sql');
const hasLive = fs.existsSync(livePath);
const liveSql = hasLive ? fs.readFileSync(livePath, 'utf8').replace(/\r\n/g, '\n') : null;

const fwdBlocks = extractDollarBlocks(fwdSql);
const revBlocks = extractDollarBlocks(revSql);
const fwdFn = fwdBlocks.find(b => b.tag === '$function$');
const revFn = revBlocks.find(b => b.tag === '$function$');

test('T1: Dollar-quoted parenthesis balance (operational_doc section 21) & hygiene', () => {
  assert.strictEqual(fwdBlocks.length, 3, 'Expected 3 dollar-quoted blocks in forward SQL (prior DO, function, post DO)');
  assert.strictEqual(revBlocks.length, 2, 'Expected 2 dollar-quoted blocks in revert SQL (function, post DO)');
  for (const [label, blocks] of [['forward', fwdBlocks], ['revert', revBlocks]]) {
    blocks.forEach((b, i) => {
      const p = checkParenBalance(b.body);
      assert.strictEqual(p.balanced, true, label + ' block ' + i + ' (' + b.tag + ') unbalanced parens: ' + p.open + '/' + p.close);
    });
  }
  for (const [label, s] of [['forward', fwdSql], ['revert', revSql]]) {
    assert.strictEqual((s.match(/\u2014/g) || []).length, 0, label + ' has raw em dash');
    assert.strictEqual((s.match(/\r/g) || []).length, 0, label + ' has CR');
    assert.strictEqual((s.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort)\b/gi) || []).length, 0, label + ' has 04.0 key');
  }
});

test('T2: Exact prosrc MD5s, prior-state assertion, ASK 494 A2 grants, and live snapshot match', () => {
  assert(fwdFn && revFn, 'Missing $function$ block');
  assert.strictEqual(md5hex(revFn.body), manifest.prior_prosrc_md5, 'Revert prosrc_md5 mismatch');
  assert.strictEqual(revFn.body.length, manifest.prior_prosrc_len, 'Revert prosrc_len mismatch');
  assert.strictEqual(md5hex(fwdFn.body), manifest.new_prosrc_md5, 'Forward prosrc_md5 mismatch');
  assert.strictEqual(fwdFn.body.length, manifest.new_prosrc_len, 'Forward prosrc_len mismatch');

  if (hasLive) {
    const liveFn = extractDollarBlocks(liveSql).find(b => b.tag === '$function$');
    assert(liveFn, 'Missing $function$ in live snapshot');
    assert.strictEqual(revFn.body, liveFn.body, 'Revert prosrc is not byte-identical to live snapshot');
    assert.strictEqual(md5hex(liveFn.body), '92a05caa3d86fb2ec94e97376bf9b055');
  }

  assert(fwdSql.includes('BEGIN;') && fwdSql.includes('COMMIT;'), 'Missing BEGIN/COMMIT');
  assert(fwdSql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"), 'Missing SET LOCAL truth.session_id');
  assert(fwdSql.includes("IF v_md5 IS DISTINCT FROM '92a05caa3d86fb2ec94e97376bf9b055' THEN"), 'Missing prior-state assertion');
  assert(fwdSql.includes('SECURITY DEFINER'), 'Missing SECURITY DEFINER');
  assert(fwdSql.includes("SET search_path TO 'public', 'pg_temp'"), 'Missing search_path');
  assert(fwdSql.includes('REVOKE ALL ON FUNCTION public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb) FROM PUBLIC, anon, authenticated;'), 'Missing ASK 494 A2 REVOKE');
  assert(fwdSql.includes('GRANT EXECUTE ON FUNCTION public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb) TO service_role, lab_seat;'), 'Missing ASK 494 A2 GRANT');
  assert(revSql.includes('REVOKE ALL ON FUNCTION public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb) FROM PUBLIC, anon, authenticated;'), 'Revert missing ASK 494 A2 REVOKE');
  assert(revSql.includes('GRANT EXECUTE ON FUNCTION public.record_debate_row_tokens(text, bigint, bigint, bigint, bigint, jsonb) TO service_role, lab_seat;'), 'Revert missing ASK 494 A2 GRANT');
});

test('T3: Pricing/cost block byte-for-byte identical to live snapshot', () => {
  const marker = "  IF p_calls IS NOT NULL AND jsonb_typeof(p_calls) = 'array' THEN";
  const revP = revFn.body.slice(revFn.body.indexOf(marker));
  const fwdP = fwdFn.body.slice(fwdFn.body.indexOf(marker));
  assert(revP.length > 2000, 'Pricing block too short');
  assert.strictEqual(fwdP, revP, 'Pricing/cost block was modified');
  assert.strictEqual(fwdP.length, manifest.pricing_block_len);
});

test('T4: Behavioral trace (BEFORE vs AFTER) on Run 44407, Salvage Write Tokens, and edge cases', () => {
  const coal = v => (v == null ? 0 : v);
  const beforeMatches = (row, p) => {
    if (p.p_input == null || p.p_output == null || p.p_cache_write == null || p.p_cache_read == null) return false;
    return (
      p.p_input >= coal(row.input_tokens) &&
      p.p_output >= coal(row.output_tokens) &&
      p.p_cache_write >= coal(row.cache_write_tokens) &&
      p.p_cache_read >= coal(row.cache_read_tokens)
    );
  };
  const afterMatches = (row, p) => {
    if (p.p_input == null) return false;
    const hasCalls = Array.isArray(p.p_calls) && p.p_calls.length > 0;
    const outOk = p.p_output != null && p.p_output >= coal(row.output_tokens);
    return outOk || hasCalls;
  };
  const apply = (matcher, row, p) => {
    const out = { ...row };
    let v_n = 0;
    if (matcher(row, p)) {
      out.input_tokens = p.p_input;
      out.output_tokens = p.p_output;
      out.cache_write_tokens = p.p_cache_write;
      out.cache_read_tokens = p.p_cache_read;
      v_n = 1;
    }
    if (Array.isArray(p.p_calls)) out.call_costs_updated = true;
    return { v_n, row: out };
  };

  // Case 1: Run 44407 exact trace
  const row44407 = { input_tokens: 1028549, output_tokens: 102594, cache_write_tokens: 230941, cache_read_tokens: 454495 };
  const p44407 = { p_input: 1104139, p_output: 640285, p_cache_write: 0, p_cache_read: 517919, p_calls: new Array(22).fill({}) };
  const b1 = apply(beforeMatches, row44407, p44407);
  const a1 = apply(afterMatches, row44407, p44407);
  assert.strictEqual(b1.v_n, 0, 'BEFORE must reproduce Run 44407 silent refusal (ROW_COUNT=0)');
  assert.strictEqual(b1.row.output_tokens, 102594);
  assert.strictEqual(a1.v_n, 1, 'AFTER must update Run 44407 cleanly (ROW_COUNT=1)');
  assert.strictEqual(a1.row.input_tokens, 1104139);
  assert.strictEqual(a1.row.output_tokens, 640285);
  assert.strictEqual(a1.row.cache_write_tokens, 0);
  assert.strictEqual(a1.row.cache_read_tokens, 517919);

  // Case 2: Salvage Write Tokens (p_input=NULL -> no-op on first UPDATE, still updates call_costs)
  const pSalvage = { p_input: null, p_output: null, p_cache_write: null, p_cache_read: null, p_calls: [{}] };
  const b2 = apply(beforeMatches, row44407, pSalvage);
  const a2 = apply(afterMatches, row44407, pSalvage);
  assert.strictEqual(b2.v_n, 0);
  assert.strictEqual(a2.v_n, 0);
  assert.strictEqual(a2.row.call_costs_updated, true);
  assert.strictEqual(a2.row.input_tokens, 1028549);

  // Case 3: High-cache run where uncached p_input < total input_tokens, p_output >= output_tokens
  const pHighCache = { p_input: 600000, p_output: 200000, p_cache_write: 0, p_cache_read: 700000, p_calls: [{}] };
  assert.strictEqual(apply(beforeMatches, row44407, pHighCache).v_n, 0);
  assert.strictEqual(apply(afterMatches, row44407, pHighCache).v_n, 1);

  // Case 4: Stale call with p_calls=NULL and p_output < output_tokens -> still rejected
  const pStale = { p_input: 1104139, p_output: 50000, p_cache_write: 0, p_cache_read: 517919, p_calls: null };
  assert.strictEqual(apply(afterMatches, row44407, pStale).v_n, 0);
});

console.log(JSON.stringify({ live_snapshot_present: hasLive, pass, fail }));
process.exit(fail === 0 ? 0 : 1);
