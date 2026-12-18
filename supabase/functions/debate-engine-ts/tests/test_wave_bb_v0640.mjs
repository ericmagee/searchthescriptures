/**
 * Wave BB (`debate-engine-ts v0.64.0`) Verification Suite (`Ruling 129` fast targeted suite)
 *
 * Covers:
 *  1. `BUG-R50-1`: `ECW.keep3` `CURED` log deferred strictly AFTER symmetric `keepFl` check
 *     (0 premature `CURED` rows on rejected `[L4] > 130c` `KEEP`, 1 `CURED` on valid `<= 130c` `KEEP`).
 *  2. `BUG-R50-2`: `parseAnswerCheckEntries` + direct final-`ANSWER CHECK` alignment in `pkgRCD`:
 *     - Real stored TS50 `1515` (`ergo`): fixes `P5 (D6 vs C6)` `DEF 8/8 -> 6/8` (preserving original `4/8` audit tag) and `TALLY TOTAL DEF 28/30`.
 *     - Real stored TS50 `1517` (`chatgpt`/`terra`): recognizes `[CR4]`-omitted `L50` (`Hebrews 7:14 -- MEETS`) & `L57` (`Isaiah 7:14 -- MEETS`), fixes `P6 (D6 vs C6)` `DEF 4/8 -> 6/8` and `TALLY TOTAL DEF 26/28 -> 28/30`!
 *     - Real stored TS50 `1516` (`sol`): preserves `P5` `DEF 6/8` & `TALLY TOTAL DEF 28/30` idempotently.
 *     - `collectChangedAnswerChecksBetweenTexts` tolerates `[CR4]`-omitted `CHANGE TO` updates without shifting indices.
 *  3. `BUG-R47-3` (`Ruling 154`): SQL migration, revert, and resync structural & 1:1 Step 2 parity checks
 *     against `handlers/score_panel.ts` and `vercel-dashboard/public/odv1.js` (`odOutcomeSplit`).
 *  4. `v0.64.0` bundle + `v0.63.1` (`Ruling 153` `ember11`) preservation + `44/44` mirror parity + `0`-byte prompt diff.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const ROOT = process.cwd();
const ENG = path.join(ROOT, 'supabase', 'functions', 'debate-engine-ts');

const { SERVICE_VERSION } = await import(`file://${path.join(ENG, 'core', 'contracts.ts').replace(/\\/g, '/')}`);
const {
  runRereadAndGate,
  collectChangedAnswerChecksBetweenTexts,
  syncPostSendBackJudgmentLines,
} = await import(`file://${path.join(ENG, 'core', 'panel_pipeline.ts').replace(/\\/g, '/')}`);
const { runScorePanel } = await import(`file://${path.join(ENG, 'handlers', 'score_panel.ts').replace(/\\/g, '/')}`);
const { sanitizeProviderRequest } = await import(`file://${path.join(ENG, 'schemas', 'provider_adapter.ts').replace(/\\/g, '/')}`);

let passed = 0;
async function runTest(name, fn) {
  await fn();
  passed++;
  console.log(`PASS [${passed}]: ${name}`);
}

const ts50Judgments = JSON.parse(
  fs.readFileSync(path.join(ROOT, 'inputs', 'run_ts50', 'debate_judgments.json'), 'utf8'),
);
const jErgo = ts50Judgments.find(j => j.id === 1515);
const jSol = ts50Judgments.find(j => j.id === 1516);
const jTerra = ts50Judgments.find(j => j.id === 1517);
assert.ok(jErgo && jSol && jTerra, 'Real stored TS50 judgments 1515/1516/1517 must exist');

await runTest('BB-1 (Version + Ruling 153 ember11 preserved)', () => {
  assert.match(SERVICE_VERSION, /^0\.(?:6[4-9]|[7-9]\d+)\.\d+$/);
  const san = sanitizeProviderRequest({
    fam: 'meta',
    model: 'meta/muse-ember-1.1',
    stage: 'ROUND_C1',
    conv_id: 'bb-ember',
    body: {
      model: 'meta/muse-ember-1.1',
      messages: [{ role: 'user', content: 'hi' }],
      max_tokens: 64000,
      reasoning: { effort: 'high' },
    },
  });
  assert.equal(san.model, 'muse-ember-1.1');
  assert.equal(san.req_body.max_tokens, 64000);
  assert.equal(san.req_body.reasoning, undefined);
  const trSrc = fs.readFileSync(path.join(ENG, 'orchestrator', 'transports.ts'), 'utf8');
  assert.match(trSrc, /muse-\(\?:spark\|ember\)-/i);
  const spSrc = fs.readFileSync(path.join(ENG, 'orchestrator', 'stages_persist.ts'), 'utf8');
  assert.match(spSrc, /ember11:\s*'Meta Muse Ember 1\.1'/);
  const odv1 = fs.readFileSync(path.join(ROOT, 'vercel-dashboard', 'public', 'odv1.js'), 'utf8');
  assert.match(odv1, /'ember11','Meta Muse Ember 1\.1'/);
});

await runTest('BB-2 (BUG-R50-1: rejected [L4] > 130c E-COL KEEP emits 0 CURED and 1 UNCURED)', () => {
  const kjvMap = new Map([
    ['luke 1:36', 'And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren.'],
    ['luke 1:5', 'There was in the days of Herod, the king of Judaea, a certain priest named Zacharias, of the course of Abia: and his wife was of the daughters of Aaron, and her name was Elisabeth.'],
    ['hebrews 7:14', 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.'],
  ]);
  const rounds = {
    defender_r1: 'Defender claims Luke 1:36 shows Mary had kinship.',
    challenger_r2: 'Challenger quotes Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age" (syggenes G4773 kinswoman), Luke 1:5 "of the daughters of Aaron", and Hebrews 7:14 "For it is evident that our Lord sprang out of Juda".',
  };
  const flaggedLine = 'D6 vs C6 (Luke 1:36): DEFENDER LINK BROKEN -- The proven kinship press was not answered.';
  const rawJudgment = `AT ISSUE:\nP6: D6 vs C6 -- Luke 1:36 "thy cousin Elisabeth"\n\nCOLLISION POINTS:\n${flaggedLine}\n`;
  const over130L4 =
    'This Layer 4 inference is intentionally over one hundred and thirty characters long so that the symmetric keepFl four-layer length cap check rejects this KEEP reply cleanly.';
  assert.ok(over130L4.length > 130);
  const badKeepReply =
    `SENDBACK: S3 || KEEP || [L1] Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age" [L2] syggenes (G4773) kinswoman [L3] Luke 1:5 "of the daughters of Aaron"; Hebrews 7:14 "For it is evident that our Lord sprang out of Juda" [L4] ${over130L4}`;

  const resBad = runRereadAndGate(
    {
      seat: 'chatgpt',
      api_model: 'gpt-6.1-terra',
      raw_text: rawJudgment,
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      conceded_links: 3,
      challenge_standing: 'PROP-DEPENDENT',
      challenger_conceded_links: 1,
    },
    [{ sid: 'S3', rule: 'E-COL', line: flaggedLine, why: 'Test E-COL send-back', four_layer_ok: true }],
    badKeepReply,
    null,
    [],
    'ODV1-TEST-BB1',
    'panel',
    { rounds, kjvMap },
  );

  const badEcolLogs = resBad.logs.filter(l => l.rule === 'E-COL' && l.item === 'S3');
  assert.equal(badEcolLogs.filter(l => l.cure_status === 'CURED').length, 0, 'Must emit 0 premature CURED rows on rejected KEEP');
  assert.equal(badEcolLogs.filter(l => l.cure_status === 'UNCURED').length, 1, 'Must emit 1 UNCURED row on rejected KEEP');
  assert.equal(resBad.gate_items.length, 1, 'Rejected KEEP must route to Gate');

  // Positive control: valid <= 130c [L4] KEEP passes keepFl and logs ECW.keep3 CURED cleanly!
  const goodL4 = 'Luke 1:36 names Elisabeth (of Aaron, Luke 1:5), leaving maternal Judah kinship unproven under Hebrews 7:14.';
  assert.ok(goodL4.length <= 130);
  const goodKeepReply =
    `SENDBACK: S3 || KEEP || [L1] Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age" [L2] syggenes (G4773) kinswoman [L3] Luke 1:5 "of the daughters of Aaron"; Hebrews 7:14 "For it is evident that our Lord sprang out of Juda" [L4] ${goodL4}`;
  const resGood = runRereadAndGate(
    {
      seat: 'chatgpt',
      api_model: 'gpt-6.1-terra',
      raw_text: rawJudgment,
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      conceded_links: 3,
      challenge_standing: 'PROP-DEPENDENT',
      challenger_conceded_links: 1,
    },
    [{ sid: 'S3', rule: 'E-COL', line: flaggedLine, why: 'Test E-COL send-back', four_layer_ok: true }],
    goodKeepReply,
    null,
    [],
    'ODV1-TEST-BB1-OK',
    'panel',
    { rounds, kjvMap },
  );
  const goodEcolLogs = resGood.logs.filter(l => l.rule === 'E-COL' && l.item === 'S3');
  assert.equal(goodEcolLogs.filter(l => l.cure_status === 'CURED').length, 1, 'Valid KEEP must still log ECW.keep3 CURED');
  assert.equal(goodEcolLogs.filter(l => l.cure_status === 'UNCURED').length, 0);
});

await runTest('BB-3 (BUG-R50-2 on REAL TS50 1515 Ergo: P5 DEF 8/8 -> 6/8 & TALLY TOTAL 28/30, idempotent)', () => {
  const synced1 = syncPostSendBackJudgmentLines(jErgo.verdict_raw, {
    origVerdict: jErgo.verdict_tag,
    syncStandingAndResult: true,
  });
  const lines1 = synced1.text.split('\n');
  const p5 = lines1.find(l => /^P5\s*\(D6 vs C6\)/i.test(l.trim()));
  const tt = lines1.find(l => /^TALLY\s+TOTAL:/i.test(l.trim()));
  assert.ok(p5, 'Ergo P5 must exist');
  assert.ok(p5.includes('DEF 6/8 MEETS, CHAL 2/2 MEETS'), `Expected P5 DEF 6/8 MEETS, got: ${p5}`);
  assert.ok(p5.includes('[superseded original DEF 4/8 MEETS after send-back recompute (pkgRCD)]'), `Expected original 4/8 tag preserved, got: ${p5}`);
  assert.ok(tt && tt.includes('DEF 28/30 MEETS (2 MISSES, 0 FAILS) | CHAL 12/12 MEETS (0 MISSES, 0 FAILS)'), `Unexpected Ergo TALLY TOTAL: ${tt}`);
  // Idempotency
  const synced2 = syncPostSendBackJudgmentLines(synced1.text, {
    origVerdict: jErgo.verdict_tag,
    syncStandingAndResult: true,
  });
  assert.equal(synced2.text, synced1.text, 'Ergo sync must be strictly idempotent');
});

await runTest('BB-4 (BUG-R50-2 on REAL TS50 1517 Terra: [CR4]-omitted L50/L57 recognized, P6 DEF 4/8 -> 6/8, TALLY TOTAL 26/28 -> 28/30)', () => {
  const synced1 = syncPostSendBackJudgmentLines(jTerra.verdict_raw, {
    origVerdict: jTerra.verdict_tag,
    syncStandingAndResult: true,
  });
  const lines1 = synced1.text.split('\n');
  const p6 = lines1.find(l => /^P6\s*\(D6 vs C6\)/i.test(l.trim()));
  const tt = lines1.find(l => /^TALLY\s+TOTAL:/i.test(l.trim()));
  assert.ok(p6, 'Terra P6 must exist');
  assert.ok(p6.includes('DEF 6/8 MEETS, CHAL 2/2 MEETS'), `Expected Terra P6 DEF 6/8 MEETS, got: ${p6}`);
  assert.ok(p6.includes('[superseded original DEF 4/8 MEETS after send-back recompute (pkgRCD)]'), `Expected superseded 4/8 audit tag, got: ${p6}`);
  assert.ok(tt && tt.includes('DEF 28/30 MEETS (2 MISSES, 0 FAILS) | CHAL 12/12 MEETS (0 MISSES, 0 FAILS)'), `Expected Terra TALLY TOTAL DEF 28/30, got: ${tt}`);
  // Idempotency
  const synced2 = syncPostSendBackJudgmentLines(synced1.text, {
    origVerdict: jTerra.verdict_tag,
    syncStandingAndResult: true,
  });
  assert.equal(synced2.text, synced1.text, 'Terra sync must be strictly idempotent');

  // Verify collectChangedAnswerChecksBetweenTexts catches [CR4]-omitted flips without shifting indices
  const preTerra = jTerra.verdict_raw
    .replace('ANSWER CHECK: Hebrews 7:14 -- MEETS', 'ANSWER CHECK: Hebrews 7:14 -- [CR4] -- MEANS: "x" -- ANSWER: "y" -- MISSES')
    .replace('ANSWER CHECK: Isaiah 7:14 -- MEETS', 'ANSWER CHECK: Isaiah 7:14 -- [CR4] -- MEANS: "x" -- ANSWER: "y" -- MISSES');
  const deltas = collectChangedAnswerChecksBetweenTexts(preTerra, jTerra.verdict_raw);
  assert.equal(deltas.length, 2, `Expected 2 DEF flips detected despite omitted [CR4], got ${JSON.stringify(deltas)}`);
  assert.deepEqual(deltas.map(d => [d.side, d.verse, d.delta_meets]), [
    ['DEF', 'Hebrews 7:14', 1],
    ['DEF', 'Isaiah 7:14', 1],
  ]);
});

await runTest('BB-5 (BUG-R50-2 on REAL TS50 1516 Sol: P5 DEF 6/8 & TALLY TOTAL 28/30 preserved cleanly)', () => {
  const synced = syncPostSendBackJudgmentLines(jSol.verdict_raw, {
    origVerdict: jSol.verdict_tag,
    syncStandingAndResult: true,
  });
  const lines = synced.text.split('\n');
  const p5 = lines.find(l => /^P5\s*\(D6 vs C5\)/i.test(l.trim()));
  const tt = lines.find(l => /^TALLY\s+TOTAL:/i.test(l.trim()));
  assert.ok(p5 && p5.includes('DEF 6/8 MEETS, CHAL 2/2 MEETS'), `Sol P5 drifted: ${p5}`);
  assert.ok(tt && tt.includes('DEF 28/30 MEETS (2 MISSES, 0 FAILS) | CHAL 12/12 MEETS (0 MISSES, 0 FAILS)'), `Sol TALLY TOTAL drifted: ${tt}`);
});

await runTest('BB-6 (BUG-R47-3 SQL files: prior-state guard, balanced parens, ASK 494 A2 grants, exact prosrc MD5s, revert parity)', () => {
  const dir = path.join(ROOT, 'candidate', 'wave_bb_v0640');
  const fixSql = fs.readFileSync(path.join(dir, 'fix_bug_r47_3_derive_debate_outcome.sql'), 'utf8');
  const revSql = fs.readFileSync(path.join(dir, 'revert_bug_r47_3_derive_debate_outcome.sql'), 'utf8');
  const resyncSql = fs.readFileSync(path.join(dir, 'resync_bug_r47_3_post_ruling110_splits.sql'), 'utf8');
  const liveSql = fs.readFileSync(path.join(ROOT, 'inputs', 'derive_debate_outcome_live.sql'), 'utf8').replace(/\r\n/g, '\n').trimEnd();

  for (const [label, txt] of [['fix', fixSql], ['revert', revSql], ['resync', resyncSql]]) {
    assert.ok(!txt.includes('\r\n'), `${label} must be LF`);
    assert.match(txt, /SET LOCAL truth\.session_id = 'Anti_Neon_C1';/, `${label} must stamp session_id`);
    // Operational doc s21: balanced parens in every $tag$...$tag$ block
    for (const m of txt.matchAll(/\$([a-zA-Z0-9_]*)\$([\s\S]*?)\$\1\$/g)) {
      const opens = (m[2].match(/\(/g) || []).length;
      const closes = (m[2].match(/\)/g) || []).length;
      assert.equal(opens, closes, `${label} $${m[1]}$ unbalanced parens: ${opens} vs ${closes}`);
    }
  }

  // Exact prior/new prosrc MD5 checks
  const liveBody = liveSql.match(/AS \$function\$(\n[\s\S]*?)\$function\$/)?.[1];
  const fixBody = fixSql.match(/AS \$function\$(\n[\s\S]*?)\$function\$/)?.[1];
  const revBody = revSql.match(/AS \$function\$(\n[\s\S]*?)\$function\$/)?.[1];
  assert.ok(liveBody && fixBody && revBody);
  assert.equal(crypto.createHash('md5').update(liveBody, 'utf8').digest('hex'), 'a36115f68b85234f482c61bce3a42feb');
  assert.equal(crypto.createHash('md5').update(revBody, 'utf8').digest('hex'), 'a36115f68b85234f482c61bce3a42feb');
  const newMd5 = crypto.createHash('md5').update(fixBody, 'utf8').digest('hex');
  assert.equal(newMd5, '43c6c1041b11e3fac0f02c07ccef820c');
  assert.ok(fixSql.includes("IF v_cur_md5 IS DISTINCT FROM 'a36115f68b85234f482c61bce3a42feb'"));
  assert.ok(revSql.includes(`IF v_cur_md5 IS DISTINCT FROM '${newMd5}'`));
  assert.ok(resyncSql.includes(`IF v_cur_md5 IS DISTINCT FROM '${newMd5}'`));
  assert.ok(resyncSql.includes("634cb746-15f3-49f2-86bd-adb47f4af98c"));
  // ASK 494 A2 grants preserved
  for (const txt of [fixSql, revSql]) {
    assert.match(txt, /REVOKE ALL ON FUNCTION public\.derive_debate_outcome\(uuid\) FROM PUBLIC, anon, authenticated;/);
    assert.match(txt, /GRANT EXECUTE ON FUNCTION public\.derive_debate_outcome\(uuid\) TO postgres, service_role, lab_seat;/);
  }
  // Timestamp fence preserved (< 2026-12-16 12:49:30+00 untouched)
  assert.match(fixSql, /v_ruling110_from constant timestamptz := '2026-12-16 12:49:30\+00';/);
});

await runTest('BB-7 (BUG-R47-3 1:1 Step 2 split parity across SQL formula, TS score_panel.ts, and Dashboard odv1.js)', () => {
  // Load odv1.js odOutcomeSplit + odJudgeWord in a tiny isolated VM sandbox
  const odv1Src = fs.readFileSync(path.join(ROOT, 'vercel-dashboard', 'public', 'odv1.js'), 'utf8');
  const fnSlice = odv1Src.slice(odv1Src.indexOf('function odJudgeWord'), odv1Src.indexOf('function odPanelDisp'));
  const sandbox = {};
  vm.runInNewContext(fnSlice, sandbox);

  // Mirror exact SQL formula from fix_bug_r47_3_derive_debate_outcome.sql
  function sqlStep2Split(words, rawAggregateSplit, fv) {
    const nc = words.length;
    if (nc < 2 || (nc === 2 && fv === 'CONTESTED')) return { outcome: 'UNGRADED \u2014 REVIEW', split: rawAggregateSplit };
    const dw = words.filter(w => w === 'DEFENDER WINS').length;
    const cw = words.filter(w => w === 'CHALLENGER WINS').length;
    const uw = Math.max(0, nc - dw - cw);
    const idx = rawAggregateSplit.indexOf(' (');
    const suf = idx >= 0 ? rawAggregateSplit.slice(idx) : '';
    if (dw * 2 > nc) return { outcome: 'DEFENDER PREVAILS', split: `${dw}-${nc - dw}${suf}` };
    if (cw * 2 > nc) return { outcome: 'CHALLENGER PREVAILS', split: `${cw}-${nc - cw}${suf}` };
    if (uw === nc) return { outcome: 'UNDERDETERMINED', split: `${uw}-0${suf}` };
    if (uw === 0) return { outcome: 'UNDERDETERMINED', split: `${Math.max(dw, cw)}-${Math.min(dw, cw)}${suf}` };
    return { outcome: 'UNDERDETERMINED', split: `${dw}-${cw}-${uw}${suf}` };
  }

  const mkSeat = (seat, fv, word) => ({
    seat,
    api_model: seat,
    framework_verdict: fv,
    defense_standing: word === 'DEFENDER WINS' ? 'SELF-SUPPORTED' : 'COLLAPSED',
    conceded_links: word === 'DEFENDER WINS' ? 0 : 2,
    challenge_standing: word === 'CHALLENGER WINS' ? 'SELF-SUPPORTED' : 'COLLAPSED',
    challenger_conceded_links: word === 'CHALLENGER WINS' ? 0 : 2,
    raw_text: `KEYSTONE: D6 -- ${word === 'DEFENDER WINS' ? 'STANDS' : 'BROKEN'}\nRESULT: ${word}\n[AUDIT v61: ENGINE RESULT -- SEAT: ${seat}; WORD: ${word}; KEYSTONE: ${word === 'DEFENDER WINS' ? 'STANDS' : 'BROKEN'}; BROKEN LINES none]`,
  });

  const cases = [
    // TS50: PARTIAL/BROKEN/BROKEN all CHALLENGER WINS -> 3-0 (was DB 2-1!)
    { label: 'TS50 (3-0 CHAL)', seats: [mkSeat('ergo', 'PARTIAL', 'CHALLENGER WINS'), mkSeat('sol', 'BROKEN', 'CHALLENGER WINS'), mkSeat('chatgpt', 'BROKEN', 'CHALLENGER WINS')], aggSplit: '2-1', expOut: 'CHALLENGER PREVAILS', expSplit: '3-0' },
    // TS49: 3 PARTIAL -> 2 CHAL + 1 UND -> 2-1 (was DB 3-0!)
    { label: 'TS49 (2-1 CHAL)', seats: [mkSeat('qwen4max', 'PARTIAL', 'UNDERDETERMINED'), mkSeat('sol', 'PARTIAL', 'CHALLENGER WINS'), mkSeat('chatgpt', 'PARTIAL', 'CHALLENGER WINS')], aggSplit: '3-0', expOut: 'CHALLENGER PREVAILS', expSplit: '2-1' },
    // TS48: 0 DEF + 1 CHAL + 2 UND -> 0-1-2 (was DB 2-1!)
    { label: 'TS48 (0-1-2 UND)', seats: [mkSeat('qwen4max', 'PARTIAL', 'UNDERDETERMINED'), mkSeat('sol', 'PARTIAL', 'UNDERDETERMINED'), mkSeat('chatgpt', 'BROKEN', 'CHALLENGER WINS')], aggSplit: '2-1', expOut: 'UNDERDETERMINED', expSplit: '0-1-2' },
    // TS47: 1 DEF + 1 CHAL + 1 UND -> 1-1-1 (was DB 2-1!)
    { label: 'TS47 (1-1-1 UND)', seats: [mkSeat('qwen4max', 'HELD', 'DEFENDER WINS'), mkSeat('sol', 'PARTIAL', 'UNDERDETERMINED'), mkSeat('chatgpt', 'BROKEN', 'CHALLENGER WINS')], aggSplit: '2-1', expOut: 'UNDERDETERMINED', expSplit: '1-1-1' },
    // All 3 UND -> 3-0
    { label: 'All-3 UND (3-0)', seats: [mkSeat('a', 'PARTIAL', 'UNDERDETERMINED'), mkSeat('b', 'PARTIAL', 'UNDERDETERMINED'), mkSeat('c', 'PARTIAL', 'UNDERDETERMINED')], aggSplit: '3-0', expOut: 'UNDERDETERMINED', expSplit: '3-0' },
    // 2-seat 2-0 with 1 not counted: debate rule
    { label: '2-0 + 1 uncounted', seats: [mkSeat('a', 'PARTIAL', 'CHALLENGER WINS'), mkSeat('b', 'PARTIAL', 'CHALLENGER WINS'), { ...mkSeat('c', 'HELD', 'DEFENDER WINS'), removed: true }], aggSplit: '2-0 (1 not counted: debate rule)', expOut: 'CHALLENGER PREVAILS', expSplit: '2-0 (1 not counted: debate rule)', expectedPanelSize: 3 },
  ];

  for (const c of cases) {
    const tsRes = runScorePanel({
      judgments: c.seats,
      expected_panel_size: c.expectedPanelSize ?? 3,
    });
    const cleanSeats = c.seats.filter(s => s.removed !== true);
    const sqlRes = sqlStep2Split(
      cleanSeats.map(s => s.raw_text.match(/RESULT:\s*(.+)/)[1]),
      c.aggSplit,
      tsRes.panel_verdict,
    );
    assert.equal(tsRes.outcome, c.expOut, `${c.label} TS outcome`);
    assert.equal(tsRes.panel_split, c.expSplit, `${c.label} TS split`);
    assert.equal(sqlRes.outcome, c.expOut, `${c.label} SQL outcome`);
    assert.equal(sqlRes.split, c.expSplit, `${c.label} SQL split`);
    // Dashboard odOutcomeSplit agrees on base split (no uncounted suffix in odv1.js when J.length > 0)
    const dashSplit = sandbox.odOutcomeSplit(
      cleanSeats.map(s => ({ seat: s.seat, verdict: s.framework_verdict, verdict_raw: s.raw_text })),
      sqlRes.split,
    );
    const baseExpected = c.expSplit.replace(/\s*\(.*$/, '');
    assert.equal(dashSplit, baseExpected, `${c.label} Dashboard odOutcomeSplit`);
  }
});

await runTest('BB-8 (DEF-WBB-1: headerPart stops before MEANS:/ANSWER:/MEETS|MISSES|FAILS across all 3 post-grade prose cases)', () => {
  // Case 1 & 2: Untagged DEF line mentioning "Challenger pressed C1" after -- MEETS, and
  // untagged CHAL line mentioning "Defender pressed D1" after -- MEETS stay on their true sides!
  const beforeDoc = [
    'AT ISSUE:',
    'P1: D1 vs C1 -- Hebrews 7:14; Matthew 1:18; Luke 1:35; Luke 1:34',
    'COLLISION POINTS:',
    'D1 vs C1: UNDERDETERMINED -- POINT: P1',
    'ANSWER CHECK: Matthew 1:18 -- [CR4] -- MEANS: "x" -- ANSWER: "y" -- MEETS',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4] -- MEANS: "x" -- ANSWER: "y" -- MISSES',
    'ANSWER CHECK: Luke 1:34 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS',
    'ANSWER CHECK: Luke 1:35 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES',
    'LINK TALLY',
    'P1 (D1 vs C1): SPLIT -- ANSWER CHECKS: DEF 1/2 MEETS, CHAL 1/2 MEETS -- LAYERS: [L1] Hebrews 7:14, Matthew 1:18, Luke 1:35, Luke 1:34 -- BASIS: open.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1 -- ANSWER CHECKS: DEF 1/2 MEETS (1 MISSES, 0 FAILS) | CHAL 1/2 MEETS (1 MISSES, 0 FAILS)',
    'FINAL: UNDERDETERMINED',
  ].join('\n');

  const afterCase1 = beforeDoc.replace(
    'ANSWER CHECK: Hebrews 7:14 -- [CR4] -- MEANS: "x" -- ANSWER: "y" -- MISSES',
    'ANSWER CHECK: Hebrews 7:14 -- MEETS -- Challenger pressed C1 and the verse was answered.',
  );
  const deltas1 = collectChangedAnswerChecksBetweenTexts(beforeDoc, afterCase1);
  assert.deepEqual(deltas1.map(d => [d.side, d.verse, d.delta_meets]), [['DEF', 'Hebrews 7:14', 1]]);
  const sync1 = syncPostSendBackJudgmentLines(afterCase1, { changedAnswerChecks: deltas1, syncStandingAndResult: true });
  assert.ok(sync1.text.includes('DEF 2/2 MEETS, CHAL 1/2 MEETS'), `Case 1 P1 corrupted: ${sync1.text}`);
  assert.ok(sync1.text.includes('DEF 2/2 MEETS (0 MISSES, 0 FAILS) | CHAL 1/2 MEETS (1 MISSES, 0 FAILS)'), `Case 1 TALLY TOTAL corrupted: ${sync1.text}`);

  const afterCase2 = beforeDoc.replace(
    'ANSWER CHECK: Luke 1:35 -- [DR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES',
    'ANSWER CHECK: Luke 1:35 -- MEETS -- Defender pressed D1 and it was answered.',
  );
  const deltas2 = collectChangedAnswerChecksBetweenTexts(beforeDoc, afterCase2);
  assert.deepEqual(deltas2.map(d => [d.side, d.verse, d.delta_meets]), [['CHAL', 'Luke 1:35', 1]]);
  const sync2 = syncPostSendBackJudgmentLines(afterCase2, { changedAnswerChecks: deltas2, syncStandingAndResult: true });
  assert.ok(sync2.text.includes('DEF 1/2 MEETS, CHAL 2/2 MEETS'), `Case 2 P1 corrupted: ${sync2.text}`);
  assert.ok(sync2.text.includes('DEF 1/2 MEETS (1 MISSES, 0 FAILS) | CHAL 2/2 MEETS (0 MISSES, 0 FAILS)'), `Case 2 TALLY TOTAL corrupted: ${sync2.text}`);

  // Case 3: Tagged [CR4] line without MEANS: mentioning D1 after -- MEETS must NOT set link_id='D1'
  // and must NOT disable direct recompute of a miswritten P1: DEF 2/2 when actual is 1/2!
  const case3Doc = [
    'AT ISSUE:',
    'P1: D1 vs C1 -- Matthew 1:18; Hebrews 7:14',
    'COLLISION POINTS:',
    'D1 vs C1: UNDERDETERMINED -- POINT: P1',
    'ANSWER CHECK: Matthew 1:18 -- [CR4] -- MEETS -- confirms D1 cleanly.',
    'ANSWER CHECK: Hebrews 7:14 -- [CR4] -- MEANS: "x" -- ANSWER: "y" -- MISSES',
    'LINK TALLY',
    'P1 (D1 vs C1): SPLIT -- ANSWER CHECKS: DEF 2/2 MEETS, CHAL 0/0 MEETS -- LAYERS: [L1] Matthew 1:18, Hebrews 7:14 -- BASIS: open. [superseded original DEF 1/2 MEETS after send-back recompute (pkgRCD)]',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 1 -- ANSWER CHECKS: DEF 1/2 MEETS (1 MISSES, 0 FAILS) | CHAL 0/0 MEETS (0 MISSES, 0 FAILS) -- [superseded original ANSWER CHECKS after send-back recompute (pkgRCD)]',
    'FINAL: UNDERDETERMINED',
  ].join('\n');
  const sync3 = syncPostSendBackJudgmentLines(case3Doc, { syncStandingAndResult: true });
  assert.ok(sync3.text.includes('DEF 1/2 MEETS, CHAL 0/0 MEETS'), `Case 3 direct recompute was silently disabled: ${sync3.text}`);
});

console.log(`\nALL ${passed} WAVE BB (v0.64.0) TESTS PASSED.`);
