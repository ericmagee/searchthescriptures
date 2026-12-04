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
function sha256hex(bufOrStr) {
  return crypto.createHash('sha256').update(bufOrStr).digest('hex');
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

const manifest = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest.json'), 'utf8'));
const fwdSql = fs.readFileSync(path.join(OUT_DIR, 'sql_rev39_sight24_served_set.sql'), 'utf8');
const revSql = fs.readFileSync(path.join(OUT_DIR, 'revert_sql_rev39_sight24_served_set.sql'), 'utf8');
const ddlFwdSql = fs.readFileSync(path.join(OUT_DIR, 'sql_editor_ddl_constraint_rev39.sql'), 'utf8');
const dmlFwdSql = fs.readFileSync(path.join(OUT_DIR, 'sql_rev39_sight24_dml_and_funcs_only.sql'), 'utf8');
const dmlRevSql = fs.readFileSync(path.join(OUT_DIR, 'revert_sql_rev39_sight24_dml_and_funcs_only.sql'), 'utf8');
const ddlRevSql = fs.readFileSync(path.join(OUT_DIR, 'revert_sql_editor_ddl_constraint_rev39.sql'), 'utf8');
const diffMd = fs.readFileSync(path.join(OUT_DIR, 's1_verbatim_diffs.md'), 'utf8');

const ALL_SQL = [
  ['sql_rev39_sight24_served_set.sql', fwdSql, 4, 2],
  ['revert_sql_rev39_sight24_served_set.sql', revSql, 3, 2],
  ['sql_editor_ddl_constraint_rev39.sql', ddlFwdSql, 2, 0],
  ['sql_rev39_sight24_dml_and_funcs_only.sql', dmlFwdSql, 4, 2],
  ['revert_sql_rev39_sight24_dml_and_funcs_only.sql', dmlRevSql, 3, 2],
  ['revert_sql_editor_ddl_constraint_rev39.sql', ddlRevSql, 2, 0],
];

const fwdFns = extractDollarBlocks(fwdSql).filter(b => b.tag === '$function$');
const revFns = extractDollarBlocks(revSql).filter(b => b.tag === '$function$');

test('T1: Dollar-quoted paren balance (operational_doc section 21), zero DELETE, zero CR, zero new em dash', () => {
  for (const [name, sql, expBlocks, expFns] of ALL_SQL) {
    const blocks = extractDollarBlocks(sql);
    assert.strictEqual(blocks.length, expBlocks, name + ' dollar block count');
    assert.strictEqual(blocks.filter(b => b.tag === '$function$').length, expFns, name + ' $function$ count');
    blocks.forEach((b, i) => {
      const p = parenBalance(b.body);
      assert.strictEqual(p.ok, true, name + ' block ' + i + ' unbalanced: ' + p.open + '/' + p.close);
    });
    assert.strictEqual((sql.match(/\r/g) || []).length, 0, 'CR in ' + name);
    assert.strictEqual((sql.match(/\bDELETE\b/gi) || []).length, 0, 'DELETE found in ' + name);
    const nonFn = sql.replace(/\$function\$[\s\S]*?\$function\$/g, '');
    assert.strictEqual((nonFn.match(/\u2014/g) || []).length, 0, 'Raw em dash outside $function$ in ' + name);
    assert.strictEqual((nonFn.match(/\beric\b/gi) || []).length, 0, 'Operator name violation in ' + name);
  }
  assert.strictEqual((diffMd.match(/\r/g) || []).length, 0, 'CR in s1_verbatim_diffs.md');
  assert.strictEqual((diffMd.match(/\u2014/g) || []).length, 0, 'Raw em dash in s1_verbatim_diffs.md');
});

test('T2: Byte-exact diff outside LIMIT 18->19, exact prosrc MD5s, and round-trip to Rev 22D & pre-Rev 22D snapshots', () => {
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

  assert.strictEqual(
    fwdArsenal.replace('ORDER BY guard_num, ord LIMIT 19),', 'ORDER BY guard_num, ord LIMIT 18),'),
    revArsenal,
    'debate_arsenal_guarded has changes outside LIMIT 18->19'
  );
  assert.strictEqual(
    fwdLinks.replace('ORDER BY gr.guard_num, gr.ord LIMIT 19),', 'ORDER BY gr.guard_num, gr.ord LIMIT 18),'),
    revLinks,
    'debate_sight_links has changes outside LIMIT 18->19'
  );

  // Verify against live_snapshots (pre-Rev 22D LIMIT 12) if present
  const aSnap = path.join(ROOT, 'live_snapshots', 'sql_debate_arsenal_guarded_live.sql');
  const lSnap = path.join(ROOT, 'live_snapshots', 'sql_debate_sight_links_live.sql');
  if (fs.existsSync(aSnap) && fs.existsSync(lSnap)) {
    const liveA12 = extractDollarBlocks(fs.readFileSync(aSnap, 'utf8').replace(/\r\n/g, '\n')).find(b => b.tag === '$function$').body;
    const liveL12 = extractDollarBlocks(fs.readFileSync(lSnap, 'utf8').replace(/\r\n/g, '\n')).find(b => b.tag === '$function$').body;
    assert.strictEqual(revArsenal.replace('LIMIT 18),', 'LIMIT 12),'), liveA12, 'Rev 22D arsenal baseline diverged from live_snapshots');
    assert.strictEqual(revLinks.replace('LIMIT 18),', 'LIMIT 12),'), liveL12, 'Rev 22D links baseline diverged from live_snapshots');
  }
});

test('T3: Prior/post assertions, grants, Sight 24 position (between 23 and 25), and safe DDL/DML ordering', () => {
  assert(fwdSql.includes('BEGIN;') && fwdSql.includes('COMMIT;'));
  assert(fwdSql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"));
  assert(fwdSql.includes("IF v_arsenal_md5 IS DISTINCT FROM '991a5935291e0efa92a6c57a3b23eadb' THEN"));
  assert(fwdSql.includes("IF v_links_md5 IS DISTINCT FROM 'aa007685c17e73aaab7589a076764560' THEN"));
  assert(fwdSql.includes('ARRAY[1578,1822,519,10,8,9,32,23,25,50,55,266,6,1825,1826,1824,1827,1828]'));
  assert(fwdSql.includes('ARRAY[1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828]'));
  assert(fwdSql.includes("WHERE sight_number = 24\n     AND status = 'ESTABLISHED'\n     AND coalesce(production_safe, true) = true;"));
  assert(fwdSql.includes("v_chk IS NULL OR v_chk NOT LIKE '%<= 18%'"));
  assert(fwdSql.includes("v_chk IS NULL OR v_chk NOT LIKE '%<= 19%'"));

  const altIdx = fwdSql.indexOf('ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 19);');
  const updIdx = fwdSql.indexOf('UPDATE public.guard_served_sets');
  assert(altIdx > 0 && updIdx > altIdx, 'ALTER TABLE CHECK <= 19 must precede UPDATE public.guard_served_sets');

  const revUpdIdx = revSql.indexOf('UPDATE public.guard_served_sets');
  const revAltIdx = revSql.indexOf('ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 18);');
  assert(revUpdIdx > 0 && revAltIdx > revUpdIdx, 'Revert UPDATE (19->18) must precede ALTER TABLE CHECK <= 18');

  assert(fwdSql.includes('REVOKE ALL ON FUNCTION public.debate_arsenal_guarded(text) FROM PUBLIC, authenticated;'));
  assert(fwdSql.includes('GRANT EXECUTE ON FUNCTION public.debate_arsenal_guarded(text) TO anon, service_role, lab_seat;'));
  assert(fwdSql.includes('REVOKE ALL ON FUNCTION public.debate_sight_links(text, integer, integer) FROM PUBLIC, authenticated;'));
  assert(fwdSql.includes('GRANT EXECUTE ON FUNCTION public.debate_sight_links(text, integer, integer) TO anon, service_role, lab_seat;'));
  assert(fwdSql.includes('WALL-14059 D(1)'));
});

test('T4: SQL Editor DDL split parity (operational_doc v152 section 4)', () => {
  // MCP-safe DML+funcs scripts must contain ZERO executable DROP or ALTER TABLE statements
  for (const [name, sql] of [['sql_rev39_sight24_dml_and_funcs_only.sql', dmlFwdSql], ['revert_sql_rev39_sight24_dml_and_funcs_only.sql', dmlRevSql]]) {
    const noComments = sql.replace(/^--.*$/gm, '');
    assert.strictEqual((noComments.match(/\bDROP\b/gi) || []).length, 0, name + ' must not contain executable DROP');
    assert.strictEqual((noComments.match(/\bALTER\s+TABLE\b/gi) || []).length, 0, name + ' must not contain executable ALTER TABLE');
    assert(sql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"), name + ' missing session_id stamp');
  }
  // Function bodies in split scripts must be byte-identical to combined scripts
  const dmlFwdFns = extractDollarBlocks(dmlFwdSql).filter(b => b.tag === '$function$').map(b => b.body);
  const dmlRevFns = extractDollarBlocks(dmlRevSql).filter(b => b.tag === '$function$').map(b => b.body);
  assert.deepStrictEqual(dmlFwdFns, fwdFns.map(b => b.body));
  assert.deepStrictEqual(dmlRevFns, revFns.map(b => b.body));

  // DDL snippets must contain guarded ALTER TABLE + pre/post checks
  assert(ddlFwdSql.includes('DROP CONSTRAINT guard_served_sets_sight_numbers_check'));
  assert(ddlFwdSql.includes('<= 19);'));
  assert(ddlRevSql.includes('DROP CONSTRAINT guard_served_sets_sight_numbers_check'));
  assert(ddlRevSql.includes('<= 18);'));
  assert(ddlRevSql.includes('IF v_max_len > 18 THEN'), 'Revert DDL must guard against >18 rows');
});

test('T5: Init with Guards 40-row cap, Sight 24 order, and manifest sha256/byte parity', () => {
  const c = manifest.init_with_guards_cap_check;
  assert.strictEqual(c.guard_set_dg8, 19);
  assert.strictEqual(c.guard_set_dg8 + c.held_conclusions + c.linked_rows + c.sight_link_cap, 36);
  assert(c.total_max <= c.init_cap, 'Exceeded Init with Guards 40-row cap');

  const s = manifest.guard_served_sets_dg8.new_sights;
  assert.strictEqual(s.length, 19);
  assert.strictEqual(new Set(s).size, 19, 'Duplicate sight number');
  const idx23 = s.indexOf(23);
  const idx24 = s.indexOf(24);
  const idx25 = s.indexOf(25);
  assert.strictEqual(idx23, 7);
  assert.strictEqual(idx24, 8);
  assert.strictEqual(idx25, 9);

  for (const [fname, meta] of Object.entries(manifest.files)) {
    const buf = fs.readFileSync(path.join(OUT_DIR, fname));
    assert.strictEqual(buf.length, meta.bytes, fname + ' byte length mismatch');
    assert.strictEqual(sha256hex(buf), meta.sha256, fname + ' sha256 mismatch');
  }
});

console.log(JSON.stringify({ pass, fail }));
process.exit(fail === 0 ? 0 : 1);
