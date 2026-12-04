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

const PRIOR_19 = [1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828];
const ADDED_6  = [1829,31,38,561,830,831];
const PRIORITY_25 = [1578,1822,519,10,8,9,32,23,24,25,50,55,266,6,1825,1826,1824,1827,1828,1829,31,38,561,830,831];

const PRIOR_ARSENAL_MD5 = '650884473122e7e785077491b5955e15';
const NEW_ARSENAL_MD5   = '8e18b6e4f0e68e0e9ecbce4fe933588f';
const PRIOR_LINKS_MD5   = 'c6098c2b79abc1690e69f1bd46ecb711';
const NEW_LINKS_MD5     = '295fe6f7d07fb27853ae64fcf156f82b';

const ddlFwdSql = fs.readFileSync(path.join(OUT_DIR, 'sql_editor_ddl_constraint_rev43.sql'), 'utf8');
const dmlFwdSql = fs.readFileSync(path.join(OUT_DIR, 'sql_rev43_dg8_dml_and_funcs.sql'), 'utf8');
const revSql    = fs.readFileSync(path.join(OUT_DIR, 'revert_rev43_dg8_served_set.sql'), 'utf8');
const dmlRevSql = fs.readFileSync(path.join(OUT_DIR, 'revert_rev43_dg8_dml_and_funcs_only.sql'), 'utf8');
const ddlRevSql = fs.readFileSync(path.join(OUT_DIR, 'revert_sql_editor_ddl_constraint_rev43.sql'), 'utf8');
const manifest  = JSON.parse(fs.readFileSync(path.join(OUT_DIR, 'manifest.json'), 'utf8'));

const ALL_SQL = [
  ['sql_editor_ddl_constraint_rev43.sql', ddlFwdSql, 2, 0],
  ['sql_rev43_dg8_dml_and_funcs.sql', dmlFwdSql, 4, 2],
  ['revert_rev43_dg8_served_set.sql', revSql, 3, 2],
  ['revert_rev43_dg8_dml_and_funcs_only.sql', dmlRevSql, 3, 2],
  ['revert_sql_editor_ddl_constraint_rev43.sql', ddlRevSql, 2, 0],
];

const fwdFns = extractDollarBlocks(dmlFwdSql).filter(b => b.tag === '$function$');
const revFns = extractDollarBlocks(revSql).filter(b => b.tag === '$function$');
const dmlRevFns = extractDollarBlocks(dmlRevSql).filter(b => b.tag === '$function$');

test('T1: Dollar-quoted paren balance (operational_doc section 21), zero DELETE, zero CR, zero new em dash, zero operator name', () => {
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
});

test('T2: Byte-exact diff outside LIMIT 19->25, exact prosrc MD5s, and exact Rev 39 round-trip', () => {
  const [fwdArsenal, fwdLinks] = fwdFns.map(b => b.body);
  const [revArsenal, revLinks] = revFns.map(b => b.body);
  const [dmlRevArsenal, dmlRevLinks] = dmlRevFns.map(b => b.body);

  assert.strictEqual(md5hex(revArsenal), PRIOR_ARSENAL_MD5);
  assert.strictEqual(revArsenal.length, 2134);
  assert.strictEqual(md5hex(fwdArsenal), NEW_ARSENAL_MD5);
  assert.strictEqual(fwdArsenal.length, 2134);
  assert.strictEqual(dmlRevArsenal, revArsenal);

  assert.strictEqual(md5hex(revLinks), PRIOR_LINKS_MD5);
  assert.strictEqual(revLinks.length, 3180);
  assert.strictEqual(md5hex(fwdLinks), NEW_LINKS_MD5);
  assert.strictEqual(fwdLinks.length, 3180);
  assert.strictEqual(dmlRevLinks, revLinks);

  assert.strictEqual(
    fwdArsenal.replace('ORDER BY guard_num, ord LIMIT 25),', 'ORDER BY guard_num, ord LIMIT 19),'),
    revArsenal,
    'debate_arsenal_guarded has changes outside LIMIT 19->25'
  );
  assert.strictEqual(
    fwdLinks.replace('ORDER BY gr.guard_num, gr.ord LIMIT 25),', 'ORDER BY gr.guard_num, gr.ord LIMIT 19),'),
    revLinks,
    'debate_sight_links has changes outside LIMIT 19->25'
  );

  // Cross-check against Rev 39 staged template
  const rev39Path = path.join(ROOT, 'candidate', 'rev39_sight24_served_set', 'sql_rev39_sight24_dml_and_funcs_only.sql');
  const rev39Fns = extractDollarBlocks(fs.readFileSync(rev39Path, 'utf8')).filter(b => b.tag === '$function$').map(b => b.body);
  assert.strictEqual(revArsenal, rev39Fns[0], 'Rev 43 revert arsenal diverges from Rev 39 template');
  assert.strictEqual(revLinks, rev39Fns[1], 'Rev 43 revert links diverges from Rev 39 template');
});

test('T3: Priority-ordered 25-sight unique array (Rev 39 prefix 1..19 preserved), Sights 560 & 7 excluded, exact prior 19-sight assertion, grants, session_id, log_build', () => {
  const computed = [...PRIOR_19, ...ADDED_6];
  assert.deepStrictEqual(computed, PRIORITY_25);
  assert.strictEqual(PRIORITY_25.length, 25);
  assert.strictEqual(new Set(PRIORITY_25).size, 25, 'Duplicate sight number in PRIORITY_25');
  assert.deepStrictEqual(PRIORITY_25.slice(0, 19), PRIOR_19, 'Rev 39 priority ordinality (1..19) must not be disturbed');
  assert.strictEqual(PRIORITY_25.includes(560), false, 'Sight 560 (production_safe=false) must be excluded');
  assert.strictEqual(PRIORITY_25.includes(7), false, 'Sight 7 must remain held out per WALL-14265 item 5a');

  const priorArrSql = 'ARRAY[' + PRIOR_19.join(',') + ']';
  const newArrSql   = 'ARRAY[' + PRIORITY_25.join(',') + ']';

  assert(dmlFwdSql.includes('BEGIN;') && dmlFwdSql.includes('COMMIT;'));
  assert(dmlFwdSql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"));
  assert(dmlFwdSql.includes("IF v_arsenal_md5 IS DISTINCT FROM '" + PRIOR_ARSENAL_MD5 + "' THEN"));
  assert(dmlFwdSql.includes("IF v_links_md5 IS DISTINCT FROM '" + PRIOR_LINKS_MD5 + "' THEN"));
  assert(dmlFwdSql.includes("IF v_arsenal_md5 IS DISTINCT FROM '" + NEW_ARSENAL_MD5 + "' THEN"));
  assert(dmlFwdSql.includes("IF v_links_md5 IS DISTINCT FROM '" + NEW_LINKS_MD5 + "' THEN"));
  assert(dmlFwdSql.includes('array_length(v_sights, 1) <> 19'));
  assert(dmlFwdSql.includes('array_length(v_sights, 1) <> 25'));
  assert(dmlFwdSql.includes(priorArrSql));
  assert(dmlFwdSql.includes(newArrSql));
  assert(dmlFwdSql.includes('WHERE sight_number IN (1829, 31, 38, 561, 830, 831)'));
  assert(dmlFwdSql.includes('2026-12-04 15:36:09 CST'));
  assert(dmlFwdSql.includes('SELECT * FROM public.log_build('));

  assert(dmlFwdSql.includes('REVOKE ALL ON FUNCTION public.debate_arsenal_guarded(text) FROM PUBLIC, authenticated;'));
  assert(dmlFwdSql.includes('GRANT EXECUTE ON FUNCTION public.debate_arsenal_guarded(text) TO anon, service_role, lab_seat;'));
  assert(dmlFwdSql.includes('REVOKE ALL ON FUNCTION public.debate_sight_links(text, integer, integer) FROM PUBLIC, authenticated;'));
  assert(dmlFwdSql.includes('GRANT EXECUTE ON FUNCTION public.debate_sight_links(text, integer, integer) TO anon, service_role, lab_seat;'));

  const revUpdIdx = revSql.indexOf('UPDATE public.guard_served_sets');
  const revAltIdx = revSql.indexOf('ADD CONSTRAINT guard_served_sets_sight_numbers_check CHECK (cardinality(sight_numbers) >= 1 AND cardinality(sight_numbers) <= 19);');
  assert(revUpdIdx > 0 && revAltIdx > revUpdIdx, 'Revert UPDATE (25->19) must precede ALTER TABLE CHECK <= 19');
  assert(revSql.includes('SELECT * FROM public.log_build('));
});

test('T4: SQL Editor DDL safety & idempotency, MCP-safe DML+funcs split (operational_doc v152 section 4)', () => {
  for (const [name, sql] of [['sql_rev43_dg8_dml_and_funcs.sql', dmlFwdSql], ['revert_rev43_dg8_dml_and_funcs_only.sql', dmlRevSql]]) {
    const noComments = sql.replace(/^--.*$/gm, '');
    assert.strictEqual((noComments.match(/\bDROP\b/gi) || []).length, 0, name + ' must not contain executable DROP');
    assert.strictEqual((noComments.match(/\bALTER\s+TABLE\b/gi) || []).length, 0, name + ' must not contain executable ALTER TABLE');
    assert(sql.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"), name + ' missing session_id stamp');
  }
  // Forward DDL idempotency + guard
  assert(ddlFwdSql.includes("IF v_chk IS NOT NULL AND v_chk LIKE '%<= 25%' THEN"));
  assert(ddlFwdSql.includes("IF v_chk IS NULL OR v_chk NOT LIKE '%<= 19%' THEN"));
  assert(ddlFwdSql.includes('DROP CONSTRAINT guard_served_sets_sight_numbers_check,'));
  assert(ddlFwdSql.includes('<= 25);'));
  // Revert DDL idempotency + guard
  assert(ddlRevSql.includes("IF v_chk IS NOT NULL AND v_chk LIKE '%<= 19%' THEN"));
  assert(ddlRevSql.includes('IF v_max_len > 19 THEN'));
  assert(ddlRevSql.includes('<= 19);'));
});

test('T5: Manifest sha256 and byte-length parity', () => {
  for (const [fname, meta] of Object.entries(manifest.files)) {
    const buf = fs.readFileSync(path.join(OUT_DIR, fname));
    assert.strictEqual(buf.length, meta.bytes, fname + ' byte length mismatch');
    assert.strictEqual(sha256hex(buf), meta.sha256, fname + ' sha256 mismatch');
  }
});

console.log(JSON.stringify({ pass, fail }));
process.exit(fail === 0 ? 0 : 1);
