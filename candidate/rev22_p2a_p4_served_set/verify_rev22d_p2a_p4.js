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
    if (!open) open = { tag, start: m.index + tag.length };
    else if (open.tag === tag) {
      blocks.push({ tag, body: sql.slice(open.start, m.index) });
      open = null;
    }
  }
  assert.strictEqual(open, null, 'Unclosed dollar-quoted block');
  return blocks;
}

function parenBalance(s) {
  let open = 0, close = 0;
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '(') open++;
    else if (s[i] === ')') close++;
  }
  return { open, close, ok: open === close };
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

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest_rev22d_p2a_p4.json'), 'utf8'));
const fwdSql = fs.readFileSync(path.join(OUT_DIR, 'sql_rev22d_p2a_p4_served_set.sql'), 'utf8');
const revSql = fs.readFileSync(path.join(OUT_DIR, 'revert_sql_rev22d_p2a_p4_served_set.sql'), 'utf8');

const arsenalLivePath = path.join(ROOT, 'live_snapshots', 'sql_debate_arsenal_guarded_live.sql');
const linksLivePath = path.join(ROOT, 'live_snapshots', 'sql_debate_sight_links_live.sql');
const hasLive = fs.existsSync(arsenalLivePath) && fs.existsSync(linksLivePath);

const fwdBlocks = extractDollarBlocks(fwdSql);
const revBlocks = extractDollarBlocks(revSql);
const fwdFns = fwdBlocks.filter(b => b.tag === '$function$');
const revFns = revBlocks.filter(b => b.tag === '$function$');

test('T1: Dollar-quoted paren balance (operational_doc section 21) & hygiene', () => {
  assert.strictEqual(fwdBlocks.length, 4, 'Expected 4 dollar blocks in forward SQL (prior DO, 2 functions, post DO)');
  assert.strictEqual(revBlocks.length, 3, 'Expected 3 dollar blocks in revert SQL (2 functions, post DO)');
  assert.strictEqual(fwdFns.length, 2);
  assert.strictEqual(revFns.length, 2);
  for (const [label, blocks] of [['forward', fwdBlocks], ['revert', revBlocks]]) {
    blocks.forEach((b, i) => {
      const p = parenBalance(b.body);
      assert.strictEqual(p.ok, true, label + ' block ' + i + ' unbalanced: ' + p.open + '/' + p.close);
    });
  }
  assert.strictEqual((fwdSql.match(/\r/g) || []).length, 0, 'CR in forward SQL');
  assert.strictEqual((revSql.match(/\r/g) || []).length, 0, 'CR in revert SQL');
  // Verify NO new em dashes outside the 2 pre-existing live function bodies
  const fwdNonFn = fwdSql.replace(/\$function\$[\s\S]*?\$function\$/g, '');
  const revNonFn = revSql.replace(/\$function\$[\s\S]*?\$function\$/g, '');
  assert.strictEqual((fwdNonFn.match(/\u2014/g) || []).length, 0, 'New raw em dash in forward SQL wrapper');
  assert.strictEqual((revNonFn.match(/\u2014/g) || []).length, 0, 'New raw em dash in revert SQL wrapper');
});

test('T2: Byte-exact diff outside LIMIT 12->18, exact prosrc MD5s, and exact revert round-trip', () => {
  const [fwdArsenal, fwdLinks] = fwdFns.map(b => b.body);
  const [revArsenal, revLinks] = revFns.map(b => b.body);

  assert.strictEqual(md5hex(revArsenal), manifest.functions.debate_arsenal_guarded.prior_prosrc_md5);
  assert.strictEqual(revArsenal.length, manifest.functions.debate_arsenal_guarded.prior_prosrc_len);
  assert.strictEqual(md5hex(fwdArsenal), manifest.functions.debate_arsenal_guarded.new_prosrc_md5);
  assert.strictEqual(fwdArsenal.length, manifest.functions.debate_arsenal_guarded.new_prosrc_len);

  assert.strictEqual(md5hex(revLinks), manifest.functions.debate_sight_links.prior_prosrc_md5);
  assert.strictEqual(revLinks.length, manifest.functions.debate_sight_links.prior_prosrc_len);
  assert.strictEqual(md5hex(fwdLinks), manifest.functions.debate_sight_links.new_prosrc_md5);
  assert.strictEqual(fwdLinks.length, manifest.functions.debate_sight_links.new_prosrc_len);

  // Byte-exact check: reversing LIMIT 18 -> LIMIT 12 reproduces exact prior live prosrc!
  assert.strictEqual(
    fwdArsenal.replace('ORDER BY guard_num, ord LIMIT 18),', 'ORDER BY guard_num, ord LIMIT 12),'),
    revArsenal,
    'debate_arsenal_guarded has changes outside LIMIT 12->18'
  );
  assert.strictEqual(
    fwdLinks.replace('ORDER BY gr.guard_num, gr.ord LIMIT 18),', 'ORDER BY gr.guard_num, gr.ord LIMIT 12),'),
    revLinks,
    'debate_sight_links has changes outside LIMIT 12->18'
  );

  if (hasLive) {
    const liveA = extractDollarBlocks(fs.readFileSync(arsenalLivePath, 'utf8').replace(/\r\n/g, '\n')).find(b => b.tag === '$function$').body;
    const liveL = extractDollarBlocks(fs.readFileSync(linksLivePath, 'utf8').replace(/\r\n/g, '\n')).find(b => b.tag === '$function$').body;
    assert.strictEqual(revArsenal, liveA, 'Revert arsenal does not match live snapshot');
    assert.strictEqual(revLinks, liveL, 'Revert sight_links does not match live snapshot');
  }
});

test('T3: Prior/post assertions, grants, and guard_served_sets(8) priority order', () => {
  assert(fwdSql.includes('BEGIN;') && fwdSql.includes('COMMIT;'));
  assert(fwdSql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"));
  assert(fwdSql.includes("IF v_arsenal_md5 IS DISTINCT FROM 'c1c3261ee50c190497e9280ce17c8a7b' THEN"));
  assert(fwdSql.includes("IF v_links_md5 IS DISTINCT FROM 'd47c9ad63fa0f0f60a7c71873cce5516' THEN"));
  assert(fwdSql.includes('ARRAY[1578,1822,519,10,8,9,32,23,25,50,55,266]'));
  assert(fwdSql.includes('ARRAY[1578,1822,519,10,8,9,32,23,25,50,55,266,6,1825,1826,1824,1827,1828]'));
  assert(fwdSql.includes('coalesce(production_safe, true) = true'));
  assert(fwdSql.includes("v_chk IS NULL OR v_chk NOT LIKE '%<= 12%'"), 'Missing prior CHECK <= 12 assertion');
  assert(fwdSql.includes("v_chk IS NULL OR v_chk NOT LIKE '%<= 18%'"), 'Missing post CHECK <= 18 assertion');
  const altIdx = fwdSql.indexOf('ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 18);');
  const updIdx = fwdSql.indexOf('UPDATE public.guard_served_sets');
  assert(altIdx > 0 && updIdx > altIdx, 'ALTER TABLE CHECK <= 18 must precede UPDATE public.guard_served_sets');
  const revUpdIdx = revSql.indexOf('UPDATE public.guard_served_sets');
  const revAltIdx = revSql.indexOf('ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 12);');
  assert(revUpdIdx > 0 && revAltIdx > revUpdIdx, 'Revert UPDATE (18->12) must precede ALTER TABLE CHECK <= 12');
  assert(revSql.includes("v_chk IS NULL OR v_chk NOT LIKE '%<= 12%'"), 'Missing post-revert CHECK <= 12 assertion');
  assert(fwdSql.includes('WALL-13761') && fwdSql.includes('WALL-13758'), 'Missing WALL-13758/13761 ruled_ref provenance');
  assert(fwdSql.includes('REVOKE ALL ON FUNCTION public.debate_arsenal_guarded(text) FROM PUBLIC, authenticated;'));
  assert(fwdSql.includes('GRANT EXECUTE ON FUNCTION public.debate_arsenal_guarded(text) TO anon, service_role, lab_seat;'));
  assert(fwdSql.includes('REVOKE ALL ON FUNCTION public.debate_sight_links(text, integer, integer) FROM PUBLIC, authenticated;'));
  assert(fwdSql.includes('GRANT EXECUTE ON FUNCTION public.debate_sight_links(text, integer, integer) TO anon, service_role, lab_seat;'));
  assert(fwdSql.includes("has_function_privilege('anon', 'public.debate_arsenal_guarded(text)', 'EXECUTE')"));
  assert(fwdSql.includes("has_function_privilege('authenticated', 'public.debate_sight_links(text,integer,integer)', 'EXECUTE')"));
});

test('T4: Init with Guards 40-row cap check & GUARD SET (DG-8) whole-serving check', () => {
  const c = manifest.init_with_guards_cap_check;
  assert.strictEqual(c.guard_set_dg8, 18);
  assert.strictEqual(c.guard_set_dg8 + c.held_conclusions + c.linked_rows + c.sight_link_cap, 35);
  assert(c.total_max <= c.init_cap, 'Exceeded Init with Guards 40-row cap');
  // Verify no duplicates in 18-sight array and exact priority order
  const s = manifest.guard_served_sets_dg8.new_sights;
  assert.strictEqual(s.length, 18);
  assert.strictEqual(new Set(s).size, 18, 'Duplicate sight number in guard_served_sets(8)');
  assert.deepStrictEqual(s.slice(12), [6, 1825, 1826, 1824, 1827, 1828]);
  // Verify debate_arsenal_guarded labels all 18 sights GUARD SET (DG-8) and Init with Guards serves GUARD SET whole
  assert(fwdFns[0].body.includes("('GUARD SET (DG-'||gs.guard_num||')')::text AS link_note"));
});

console.log(JSON.stringify({ live_snapshots_present: hasLive, pass, fail }));
process.exit(fail === 0 ? 0 : 1);
