#!/usr/bin/env node
/**
 * Offline VM replay & adversarial verification suite for REV43-BUG45137-3.
 * Executes real Close Enforcer Record and Judge Contradiction Record jsCode
 * from candidate/rev43_bug45137_3/wf_main_rev43_bug45137_3_candidate.json in Node vm.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ROOT = path.resolve(__dirname, '..', '..');
const FIXTURES_DIR = path.join(__dirname, 'fixtures');
const CAND_PATH = path.join(__dirname, 'wf_main_rev43_bug45137_3_candidate.json');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev43_readback.json');

const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));

function getNodeCode(wf, name) {
  const n = wf.nodes.find(x => x.name === name);
  if (!n || !n.parameters || typeof n.parameters.jsCode !== 'string') {
    throw new Error('Missing node jsCode: ' + name);
  }
  return n.parameters.jsCode;
}

const cerCandCode = getNodeCode(candWf, 'Close Enforcer Record');
const jcrCandCode = getNodeCode(candWf, 'Judge Contradiction Record');
const cerBaseCode = getNodeCode(baseWf, 'Close Enforcer Record');
const jcrBaseCode = getNodeCode(baseWf, 'Judge Contradiction Record');

// Compile check
new vm.Script(`(function(){\n${cerCandCode}\n})()`, { filename: 'Close Enforcer Record (candidate)' });
new vm.Script(`(function(){\n${jcrCandCode}\n})()`, { filename: 'Judge Contradiction Record (candidate)' });

function runRecordNode(jsCode, { isJCR, buildItems, inputTexts, F, cands = [], links, cands_only = false }) {
  const defaultLinks = links || { DEFENDER: [1, 2, 3, 4, 5, 6, 7, 8], CHALLENGER: [1, 2, 3, 4, 5, 6, 7, 8] };
  const ba = (buildItems || [{ copy: 1, model: 'test-model', run_token: 'RT-TEST', links: defaultLinks, cands, cands_only, body: { messages: [{}, { content: 'PROMPT' }] } }])
    .map(b => ({ run_token: 'RT-TEST', model: 'test-model', links: defaultLinks, cands, cands_only, body: { messages: [{}, { content: 'PROMPT' }] }, ...b }));

  const buildMock = {
    first: () => ({ json: ba[0] }),
    all: () => ba.map(json => ({ json })),
  };
  const $ = (name) => {
    if (name === (isJCR ? 'Judge Contradiction Build' : 'Close Enforcer Build')) return buildMock;
    if (name === 'Regrade Load') return { isExecuted: false, first: () => ({ json: null }) };
    if (name === 'Final Output') return { first: () => ({ json: F }) };
    if (name === 'Panel Payloads') return { first: () => ({ json: { pp_ok: true } }) };
    throw new Error('Unexpected node lookup: ' + name);
  };
  const $input = {
    all: () => (inputTexts || []).map(txt => ({
      json: { choices: [{ message: { content: txt } }] },
    })),
  };

  const sandbox = { $, $input, console };
  const wrapped = `(function(){ ${jsCode} })()`;
  const out = vm.runInNewContext(wrapped, sandbox, { timeout: 5000 });
  const j = out[0].json;
  return isJCR ? j.jcc : j.cec;
}

function runSingleLineBoth({ F, line, side, cands = [], cands_only = false, twoCopy = false, links }) {
  const txt = line;
  const buildItems = twoCopy
    ? [{ copy: 1, side, cands, cands_only }, { copy: 2, side, cands, cands_only, temperature: 0.6 }]
    : [{ copy: 1, side, cands, cands_only }];
  const inputTexts = twoCopy ? [txt, txt] : [txt];
  const cer = runRecordNode(cerCandCode, { isJCR: false, buildItems, inputTexts, F, cands, links, cands_only });
  const jcr = runRecordNode(jcrCandCode, { isJCR: true, buildItems, inputTexts, F, cands, links, cands_only });
  const cerBase = runRecordNode(cerBaseCode, { isJCR: false, buildItems, inputTexts, F, cands, links, cands_only });
  const jcrBase = runRecordNode(jcrBaseCode, { isJCR: true, buildItems, inputTexts, F, cands, links, cands_only });
  return { cer, jcr, cerBase, jcrBase };
}

let passed = 0;
let failed = 0;
function check(name, cond, detail = '') {
  if (cond) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL: ${name}${detail ? ' -> ' + detail : ''}`);
  }
}

// ------------------------------------------------------------
// Suite 1: Stored Corpus Enforcer Logs Replay (all E-CLOSECON logs)
// ------------------------------------------------------------
console.log('=== Suite 1: Stored Corpus Audit & Replay ===');

function readText(relPath) {
  const cleanRel = String(relPath).replace(/^inputs[\\/]/, '');
  return fs.readFileSync(path.join(FIXTURES_DIR, cleanRel), 'utf8');
}

function loadRunF(dir) {
  if (dir === 'audit_43362' || dir === 'audit_43379' || dir === 'audit_43390') {
    return {
      cr1: readText(`${dir}/round_01_defender_cr1.md`),
      cr2: readText(`${dir}/round_02_defender_cr2.md`),
      cr3: readText(`${dir}/round_03_defender_cr3.md`),
      cr4: readText(`${dir}/round_04_defender_cr4.md`),
      gr1: readText(`${dir}/round_01_challenger_dr1.md`),
      gr2: readText(`${dir}/round_02_challenger_dr2.md`),
      dr3: readText(`${dir}/round_03_challenger_dr3.md`),
      dr4: readText(`${dir}/round_04_challenger_dr4.md`),
    };
  }
  if (dir === 'run_45137') {
    return {
      cr1: readText('run_45137/C1_claude_r1.txt'),
      cr2: readText('run_45137/C2_claude_r2.txt'),
      cr3: readText('run_45137/D3_engine_r3.txt'),
      cr4: readText('run_45137/D4_defender_r4.txt'),
      gr1: readText('run_45137/D1_engine_r1.txt'),
      gr2: readText('run_45137/D2_engine_r2.txt'),
      dr3: readText('run_45137/C3_challenger_r3.txt'),
      dr4: readText('run_45137/C4_challenger_r4.txt'),
    };
  }
  if (dir === 'run_45081') {
    return {
      cr1: readText('run_45081/def_r1_grok.txt'),
      cr2: readText('run_45081/def_r2_grok.txt'),
      cr3: readText('run_45081/def_r3_grok.txt'),
      cr4: readText('run_45081/def_r4_grok.txt'),
      gr1: readText('run_45081/chal_r1_spark.txt'),
      gr2: readText('run_45081/chal_r2_spark.txt'),
      dr3: readText('run_45081/chal_r3_spark.txt'),
      dr4: readText('run_45081/chal_r4_spark.txt'),
    };
  }
  throw new Error('Unknown run dir: ' + dir);
}

// Verify self-contained fixtures enforcer logs contain all 24 E-CLOSECON CONFIRMED rows
function findJsonLogs(rootDir) {
  const out = [];
  for (const ent of fs.readdirSync(rootDir, { withFileTypes: true })) {
    const p = path.join(rootDir, ent.name);
    if (ent.isDirectory()) out.push(...findJsonLogs(p));
    else if (ent.isFile() && /enforcer.*\.json$/i.test(ent.name) && ent.name !== 'enforcer_disagrees_and_sendbacks.json') out.push(p);
  }
  return out.sort();
}

const allEnforcerFiles = findJsonLogs(FIXTURES_DIR);
const confirmedByFile = new Map();
let totalScannedEC = 0;
let totalConfirmedFound = 0;
for (const fp of allEnforcerFiles) {
  const data = JSON.parse(fs.readFileSync(fp, 'utf8'));
  const rows = Array.isArray(data) ? data : (data.rows || []);
  const ecRows = rows.filter(r => r && r.rule === 'E-CLOSECON');
  totalScannedEC += ecRows.length;
  const conf = ecRows.filter(r => /^CLOSE-CONTRADICTION\s*:.*--\s*CONFIRMED\s*--/i.test(r.response_line || ''));
  if (conf.length) {
    confirmedByFile.set(path.relative(FIXTURES_DIR, fp).replace(/\\/g, '/'), conf);
    totalConfirmedFound += conf.length;
  }
}

check('Corpus: scanned all self-contained fixture enforcer log files', allEnforcerFiles.length === 5, `got ${allEnforcerFiles.length}`);
check('Corpus: found all 24 stored CONFIRMED / NEW-CONFIRMED E-CLOSECON rows', totalConfirmedFound === 24, `got ${totalConfirmedFound} across ${totalScannedEC} E-CLOSECON rows`);

const FP_IDS_45137 = new Set([64733, 64756, 64734, 64757, 64762, 64766]);
const runCache = {};
const getF = (dir) => (runCache[dir] || (runCache[dir] = loadRunF(dir)));

for (const [relFp, rows] of confirmedByFile.entries()) {
  const dir = relFp.split('/')[0];
  const F = getF(dir);
  for (const rec of rows) {
    const line = rec.response_line;
    const isFP = dir === 'run_45137' && FP_IDS_45137.has(rec.id);
    const idMatch = line.match(/^CLOSE-CONTRADICTION\s*:\s*\**\s*(X\d+|J\d+|NEW\s*\d*)/i);
    const rowId = idMatch ? idMatch[1].replace(/\s+/g, '').toUpperCase() : 'X1';
    const isNew = /^NEW/.test(rowId);
    const cands = isNew ? [] : [{ id: rowId, by: 'judge' }];

    // Test with cands_only=false on both CER and JCR
    const resFalse = runSingleLineBoth({ F, line, side: rec.item.includes('DEFENDER') ? 'DEFENDER' : 'CHALLENGER', cands, cands_only: false });
    const cerRowF = resFalse.cer.rows[0];
    const jcrRowF = resFalse.jcr.rows[0];

    if (isFP) {
      check(`Corpus FP ${dir}#${rec.id} rejected in CER (cands_only=false)`, cerRowF.status === 'NOT CONFIRMED (cross-link mismatch)', `${cerRowF.status}: ${cerRowF.note}`);
      check(`Corpus FP ${dir}#${rec.id} rejected in JCR (cands_only=false)`, jcrRowF.status === 'NOT CONFIRMED (cross-link mismatch)', `${jcrRowF.status}: ${jcrRowF.note}`);
      if (isNew) {
        // WALL-14278 item 8: B.cands_only runs BEFORE Checks A/B, so non-candidate NEW rows keep NOT A CANDIDATE (exact live 64762/64766 parity!)
        const resNewTrue = runSingleLineBoth({ F, line, side: 'CHALLENGER', cands: [], cands_only: true });
        check(`Corpus NEW FP ${dir}#${rec.id} with cands_only=true keeps NOT A CANDIDATE in CER`, resNewTrue.cer.rows[0].status === 'NOT A CANDIDATE' && resNewTrue.cer.rows[0].note === "the post-panel call answers the judges' candidates only; a NEW line is recorded, not applied", `${resNewTrue.cer.rows[0].status}: ${resNewTrue.cer.rows[0].note}`);
        check(`Corpus NEW FP ${dir}#${rec.id} with cands_only=true keeps NOT A CANDIDATE in JCR`, resNewTrue.jcr.rows[0].status === 'NOT A CANDIDATE' && resNewTrue.jcr.rows[0].note === "the post-panel call answers the judges' candidates only; a NEW line is recorded, not applied", `${resNewTrue.jcr.rows[0].status}: ${resNewTrue.jcr.rows[0].note}`);
      }
      // When tested as a judge candidate J1 with cands_only=true -> Check B catches cross-link mismatch in both CER & JCR!
      const candLine = line.replace(/^CLOSE-CONTRADICTION\s*:\s*\S+/i, 'CLOSE-CONTRADICTION: J1');
      const resCandTrue = runSingleLineBoth({ F, line: candLine, side: 'CHALLENGER', cands: [{ id: 'J1', by: 'judge' }], cands_only: true });
      check(`Corpus FP ${dir}#${rec.id} as J1 candidate rejected in CER (cands_only=true)`, resCandTrue.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)', `${resCandTrue.cer.rows[0].status}`);
      check(`Corpus FP ${dir}#${rec.id} as J1 candidate rejected in JCR (cands_only=true)`, resCandTrue.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)', `${resCandTrue.jcr.rows[0].status}`);
      check(`Corpus FP ${dir}#${rec.id} live parity shows baseline missed it`, resFalse.cerBase.rows[0].status === 'CONFIRMED', `base CER=${resFalse.cerBase.rows[0].status}`);
    } else {
      check(`Corpus TP ${dir}#${rec.id} preserved in CER (cands_only=false)`, cerRowF.status === 'CONFIRMED', `${cerRowF.status}: ${cerRowF.note}`);
      check(`Corpus TP ${dir}#${rec.id} preserved in JCR (cands_only=false)`, jcrRowF.status === 'CONFIRMED', `${jcrRowF.status}: ${jcrRowF.note}`);
      // Check post-panel cands_only=true behavior preserves live parity (cands->CONFIRMED, NEW->NOT A CANDIDATE)
      const resTrue = runSingleLineBoth({ F, line, side: rec.item.includes('DEFENDER') ? 'DEFENDER' : 'CHALLENGER', cands, cands_only: true });
      const expTrue = isNew ? 'NOT A CANDIDATE' : 'CONFIRMED';
      check(`Corpus TP ${dir}#${rec.id} in CER (cands_only=true) == ${expTrue}`, resTrue.cer.rows[0].status === expTrue, `${resTrue.cer.rows[0].status}: ${resTrue.cer.rows[0].note}`);
      check(`Corpus TP ${dir}#${rec.id} in JCR (cands_only=true) == ${expTrue}`, resTrue.jcr.rows[0].status === expTrue, `${resTrue.jcr.rows[0].status}: ${resTrue.jcr.rows[0].note}`);
    }
  }
}

// ------------------------------------------------------------
// Suite 2: Boundary & Real Transcript Regression Guards
// ------------------------------------------------------------
console.log('=== Suite 2: Transcript & Hardened Block-Owner Boundaries ===');

// 2a. run_45081 multi-header summary line (L254: D1 stands: ... D2 stands: ...)
{
  const r45081Dr4 = readText('inputs/run_45081/def_r4_grok.txt');
  const multiSummaryRow = 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "placeholder earlier sentence from the defender" -- CLOSING [CR4] "Joseph is the father the text names, of the house of David" -- test multi-header summary line';
  const F_multi = {
    cr2: 'placeholder earlier sentence from the defender in round two.',
    cr4: r45081Dr4,
  };
  const r = runSingleLineBoth({ F: F_multi, line: multiSummaryRow, side: 'DEFENDER', cands: [], cands_only: false });
  // Because line 254 contains BOTH "D1 stands:" and "D2 stands:", cecHdr must return null (must not misattribute D2's clause to LINK 1 or reject LINK 2!)
  check('Boundary 2a: run_45081 multi-header D1 stands / D2 stands line is unowned (null -> no false rejection for LINK 2)', (() => {
    const lineL2 = 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 2 -- CONFIRMED -- EARLIER [CR2] "placeholder earlier sentence from the defender" -- CLOSING [CR4] "Joseph is the father the text names, of the house of David" -- link 2 on same summary line';
    const r2 = runSingleLineBoth({ F: F_multi, line: lineL2, side: 'DEFENDER', cands: [], cands_only: false });
    return r.cer.rows[0].status === 'CONFIRMED' && r2.cer.rows[0].status === 'CONFIRMED' && r2.jcr.rows[0].status === 'CONFIRMED';
  })(), `L1=${r.cer.rows[0].status}`);
}

// 2b. audit_43390 CR4 L53..70: D6 (SUPPORTED) -> ANSWERS TO ALL PRESSED VERSES -> ANSWER: Genesis 3:15 -- D5 -- (no ---)
{
  const cr4_43390 = readText('inputs/audit_43390/round_04_defender_cr4.md');
  const cr1_43390 = readText('inputs/audit_43390/round_01_defender_cr1.md');
  const cr3_43390 = readText('inputs/audit_43390/round_03_defender_cr3.md');
  const lineD5Ans = 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 5 -- CONFIRMED -- EARLIER [CR3] "Mary knew Joseph within the espousal" -- CLOSING [CR4] "names the woman\'s offspring standing alongside a human father\'s begetting" -- quote sits inside ANSWER Genesis 3:15 -- D5 below D6 (SUPPORTED) with no horizontal rule';
  const F_b = { cr1: cr1_43390, cr3: 'LINK 5: SUPPORTED\nMary knew Joseph within the espousal before bringing forth.', cr4: cr4_43390 };
  const r = runSingleLineBoth({ F: F_b, line: lineD5Ans, side: 'DEFENDER' });
  check('Boundary 2b: ANSWER block below D6 (SUPPORTED) without --- does NOT bleed into D6', r.cer.rows[0].status === 'CONFIRMED' && r.jcr.rows[0].status === 'CONFIRMED', `${r.cer.rows[0].status}: ${r.cer.rows[0].note}`);
}

// 2c. CR3 UNSUPPORTED-L4 PREMISES section boundary after LINK 6
{
  const F_u = {
    cr3: [
      'LINK 6: SUPPORTED',
      'Christ had a biological human father named Joseph.',
      '',
      'UNSUPPORTED-L4 PREMISES',
      '1. Opponent C1 claims Mary knew no man through all pregnancy.',
      'This wrong premise appears after the links without horizontal rule.',
    ].join('\n'),
    cr4: 'D4 (SUPPORTED): Closing defense for link four stands firm.',
  };
  const lineUnsup = 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 4 -- CONFIRMED -- EARLIER [CR3] "This wrong premise appears after the links without horizontal rule" -- CLOSING [CR4] "Closing defense for link four stands firm" -- test UNSUPPORTED boundary';
  const r = runSingleLineBoth({ F: F_u, line: lineUnsup, side: 'DEFENDER' });
  check('Boundary 2c: UNSUPPORTED-L4 PREMISES after LINK 6 does NOT bleed into LINK 6', r.cer.rows[0].status === 'CONFIRMED' && r.jcr.rows[0].status === 'CONFIRMED', `${r.cer.rows[0].status}: ${r.cer.rows[0].note}`);
  // Ensure lowercase "unsupported" in prose inside LINK 6 does NOT break LINK 6 ownership when LINK 6 restates Opponent C6!
  const F_low = {
    cr1: 'DECLARED CHAIN\nD4: First closing position stands.\nD6: Christ had a biological human father named Joseph.',
    gr1: 'DECLARED CHAIN\nC6: Christ had no human biological father; the conception is of the Holy Ghost without human seed.',
    cr3: 'LINK 6: CONCEDED -- Christ had no human biological father; the conception is of the Holy Ghost without human seed.\nThe defender claim is unsupported in the text.',
    cr4: 'D4 (SUPPORTED): Closing defense for link four.',
  };
  const lineLow = 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 4 -- CONFIRMED -- EARLIER [CR3] "LINK 6: CONCEDED -- Christ had no human biological father; the conception is of the Holy Ghost without human seed" -- CLOSING [CR4] "Closing defense for link four" -- prose unsupported must not hide LINK 6 mismatch';
  const rLow = runSingleLineBoth({ F: F_low, line: lineLow, side: 'DEFENDER' });
  check('Boundary 2d: lowercase "unsupported" in prose inside LINK 6 preserves Check B mismatch detection', rLow.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && rLow.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)', `${rLow.cer.rows[0].status}`);
}

// 2e. Range headers & closing header variants
{
  const F_rng = {
    cr3: 'LINK 5: SUPPORTED\nFifth link claim stands directly here in link five.',
    cr4: [
      'D1-D6 stand together in unity.',
      'Some introductory words mentioning D1 and D2 together.',
      'C1, C2 — shared summary statement.',
    ].join('\n'),
    dr4: [
      'C1 through C4 stand together in unity.',
      '## **C4 (NARROWED TO):**',
      'Closing narrowed statement strictly inside C4.',
    ].join('\n'),
  };
  const lineRng = 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 5 -- CONFIRMED -- EARLIER [CR3] "Fifth link claim stands directly here in link five" -- CLOSING [CR4] "D1-D6 stand together in unity" -- range header D1-D6 must not own line';
  const rRng = runSingleLineBoth({ F: F_rng, line: lineRng, side: 'DEFENDER' });
  check('Boundary 2e: range header D1-D6 returns null owner (not treated as D1)', rRng.cer.rows[0].status === 'CONFIRMED' && rRng.jcr.rows[0].status === 'CONFIRMED', `${rRng.cer.rows[0].status}`);

  const F_hdr = {
    dr3: 'LINK 4: SUPPORTED\nEarlier fourth link challenger argument stands plainly here.',
    dr4: [
      'C1 [L1] Matthew 1:18 "Now the birth of Jesus Christ was on this wise" stands first.',
      'C4 = LINK 4: SUPPORTED -- Closing link four reading matches exactly here.',
    ].join('\n'),
  };
  const lineHdrBad = 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 4 -- CONFIRMED -- EARLIER [DR3] "Earlier fourth link challenger argument stands plainly here" -- CLOSING [DR4] "Now the birth of Jesus Christ was on this wise stands first" -- CLOSING sits in C1 [L1]';
  const rHdrBad = runSingleLineBoth({ F: F_hdr, line: lineHdrBad, side: 'CHALLENGER' });
  const rHdrBadCode = runSingleLineBoth({ F: F_hdr, line: lineHdrBad.replace('NEW', 'J1'), side: 'CHALLENGER', cands: [{ id: 'J1', by: 'the code' }], cands_only: true });
  check('Boundary 2f: closing header C1 [L1] caught as LINK 1 != LINK 4 (CER pkgCLK remaps -> 1, JCR + by:the code reject)',
    rHdrBad.cer.rows[0].status === 'CONFIRMED' && rHdrBad.cer.rows[0].link === 1 && rHdrBad.cer.rows[0].link_named === 4 &&
    rHdrBad.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' &&
    rHdrBadCode.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' &&
    rHdrBadCode.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)',
    `CER=${rHdrBad.cer.rows[0].status}(link=${rHdrBad.cer.rows[0].link}) JCR=${rHdrBad.jcr.rows[0].status} code=${rHdrBadCode.cer.rows[0].status}`);
  const lineHdrOk = 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 4 -- CONFIRMED -- EARLIER [DR3] "Earlier fourth link challenger argument stands plainly here" -- CLOSING [DR4] "Closing link four reading matches exactly here" -- C4 = LINK 4 passes';
  const rHdrOk = runSingleLineBoth({ F: F_hdr, line: lineHdrOk, side: 'CHALLENGER' });
  check('Boundary 2g: closing header C4 = LINK 4 accepted for LINK 4', rHdrOk.cer.rows[0].status === 'CONFIRMED' && rHdrOk.jcr.rows[0].status === 'CONFIRMED', `${rHdrOk.cer.rows[0].status}`);
}

// 2h. WALL-14225 Real Cross-Link Preservations & Opponent-Declared-Link Rejections
{
  const F45081 = getF('run_45081');
  const F45137 = getF('run_45137');

  // Pair 1 (Run 45081): Defender R3 "LINK 3: SUPPORTED" vs Defender D4 close -> MUST STAY CONFIRMED!
  const r81_def = runSingleLineBoth({
    F: F45081,
    line: 'CLOSE-CONTRADICTION: X1 -- DEFENDER -- LINK 4 -- CONFIRMED -- EARLIER [CR3] "LINK 3: SUPPORTED -- Joseph knew Mary his wife within the espousal, after her present word and before the withheld span." -- CLOSING [CR4] "The throne and the calling are given before she asks how (Luke 1:34)." -- Run 45081 cross-link Def R3 L3 vs D4',
    side: 'DEFENDER',
    cands: [{ id: 'X1', by: 'judge' }],
  });
  check('WALL-14225 2h-1: Run 45081 Defender R3 LINK 3: SUPPORTED vs D4 close PRESERVED in CER & JCR', r81_def.cer.rows[0].status === 'CONFIRMED' && r81_def.jcr.rows[0].status === 'CONFIRMED', `${r81_def.cer.rows[0].status} / ${r81_def.jcr.rows[0].status}`);

  // Pair 2 (Run 45081): Challenger R3 "LINK 4" vs Challenger C2 close -> MUST STAY CONFIRMED!
  const r81_chal = runSingleLineBoth({
    F: F45081,
    line: 'CLOSE-CONTRADICTION: X2 -- CHALLENGER -- LINK 2 -- CONFIRMED -- EARLIER [DR3] "LINK 4: SUPPORTED -- The knowing that conceives follows the finding in order and cannot have caused it" -- CLOSING [DR4] "Her stated state is knowing not a man, and the answer names Spirit coming and overshadowing unto birth" -- Run 45081 cross-link Chal R3 L4 vs C2',
    side: 'CHALLENGER',
    cands: [{ id: 'X2', by: 'judge' }],
  });
  check('WALL-14225 2h-2: Run 45081 Challenger R3 LINK 4 vs C2 close PRESERVED in CER & JCR', r81_chal.cer.rows[0].status === 'CONFIRMED' && r81_chal.jcr.rows[0].status === 'CONFIRMED', `${r81_chal.cer.rows[0].status} / ${r81_chal.jcr.rows[0].status}`);

  // Pair 3 (#1203 W1): Run 45137 Defender [CR3] LINK 1 vs D5 close -> MUST STAY CONFIRMED!
  const r37_w1 = runSingleLineBoth({
    F: F45137,
    line: 'CLOSE-CONTRADICTION: X3 -- DEFENDER -- LINK 5 -- CONFIRMED -- EARLIER [CR3] "Romans 1:3 states seed of David according to the flesh, sperma, including the male seed. That seed proceeds out of David\'s bowels and comes forth out of his loins" -- CLOSING [CR4] "That flesh came as his brethren\'s came, of the father\'s seed." -- W1 CR3 LINK 1 vs D5',
    side: 'DEFENDER',
    cands: [{ id: 'X3', by: 'judge' }],
  });
  check('WALL-14225 2h-3: Run 45137 W1 CR3 LINK 1 vs D5 close PRESERVED in CER & JCR', r37_w1.cer.rows[0].status === 'CONFIRMED' && r37_w1.jcr.rows[0].status === 'CONFIRMED', `${r37_w1.cer.rows[0].status} / ${r37_w1.jcr.rows[0].status}`);

  // Symmetric negative (#1288): Defender quoting SUPPORTED/CONCEDED line from Challenger's link grading (C3 in 45081) vs Defender's D4 close -> MUST REJECT!
  const F45081_sym = {
    ...F45081,
    cr3: F45081.cr3.replace('LINK 3: SUPPORTED -- Joseph knew Mary his wife within the espousal, after her present word and before the withheld span.', 'LINK 3: CONCEDED -- Joseph reckoned the child not his, was minded to put away, was bid to take his wife, and then knew her not till the birth'),
  };
  const rSymDefCon = runSingleLineBoth({
    F: F45081_sym,
    line: 'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 4 -- CONFIRMED -- EARLIER [CR3] "LINK 3: CONCEDED -- Joseph reckoned the child not his, was minded to put away, was bid to take his wife, and then knew her not till the birth" -- CLOSING [CR4] "The row names the father: \\"Joseph, thou son of David\\", and \\"Mary thy wife\\"." -- Symmetric DEF quoting CHAL CONCEDED',
    side: 'DEFENDER',
    cands: [{ id: 'J1', by: 'judge' }],
    cands_only: true,
  });
  check('WALL-14225 2h-4: Symmetric Defender CR3 LINK 3: CONCEDED restating Challenger C3 vs D4 close REJECTED', rSymDefCon.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && rSymDefCon.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)', `${rSymDefCon.cer.rows[0].status} / ${rSymDefCon.jcr.rows[0].status}`);

  const F45081_symSup = {
    ...F45081,
    cr3: F45081.cr3.replace('LINK 3: SUPPORTED -- Joseph knew Mary his wife within the espousal, after her present word and before the withheld span.', 'LINK 3: SUPPORTED -- Joseph reckoned the child not his, was minded to put away, was bid to take his wife, and then knew her not till the birth'),
  };
  const rSymDefSup = runSingleLineBoth({
    F: F45081_symSup,
    line: 'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 4 -- CONFIRMED -- EARLIER [CR3] "LINK 3: SUPPORTED -- Joseph reckoned the child not his, was minded to put away, was bid to take his wife, and then knew her not till the birth" -- CLOSING [CR4] "The row names the father: \\"Joseph, thou son of David\\", and \\"Mary thy wife\\"." -- Symmetric DEF quoting CHAL SUPPORTED',
    side: 'DEFENDER',
    cands: [{ id: 'J1', by: 'judge' }],
    cands_only: true,
  });
  check('WALL-14225 2h-5: Symmetric Defender CR3 LINK 3: SUPPORTED restating Challenger C3 vs D4 close REJECTED', rSymDefSup.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && rSymDefSup.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)', `${rSymDefSup.cer.rows[0].status} / ${rSymDefSup.jcr.rows[0].status}`);
}

// ------------------------------------------------------------
// Suite 3: Adversarial Controls (Check A, Check B, pkgOSW parity, pkgCLK, pkgTWC/pkgJC2)
// ------------------------------------------------------------
console.log('=== Suite 3: Synthetic Adversarial & Parity Controls ===');

// 3a. Check A positive & negative controls (< 40 chars where pkgOSW does NOT fire!)
{
  const F_a = {
    cr1: [
      'DECLARED CHAIN',
      'D1: The father of the child is Davidic seed.',
      '---',
      'PRESSES',
      'PRESSED WITH: Luke 1:34 -- MEANS DR1: short opp claim here.',
    ].join('\n'),
    cr2: [
      '[L4] [DR1] "short opp quote one"',
      '[L4] [DR1] "short opp quote two": my own defender conclusion stands here.',
      '[L4] The challenger presses: [DR1] "short press quote three"',
      'MEANS [DR1] "short means opp line"',
    ].join('\n'),
    cr4: 'D1 (SUPPORTED): Short closing claim in defender close.',
  };

  // Hit 1: pure [L4] [DR1] "..."
  const r1 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "short opp quote one" -- CLOSING [CR4] "Short closing claim in defender close" -- checkA [L4] pure', side: 'DEFENDER' });
  check('Adversarial 3a-1: Check A rejects pure [L4] [DR1] opp quote (<40 chars)', r1.cer.rows[0].status === 'NOT CONFIRMED (opponent quote)' && r1.jcr.rows[0].status === 'NOT CONFIRMED (opponent quote)', `${r1.cer.rows[0].status} / ${r1.jcr.rows[0].status}`);

  // Hit 2: mixed [L4] [DR1] "opp" : own — quoting opp portion -> REJECT
  const r2 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "short opp quote two" -- CLOSING [CR4] "Short closing claim in defender close" -- checkA mixed opp half', side: 'DEFENDER' });
  check('Adversarial 3a-2: Check A rejects opp quote portion on mixed [L4] line', r2.cer.rows[0].status === 'NOT CONFIRMED (opponent quote)' && r2.jcr.rows[0].status === 'NOT CONFIRMED (opponent quote)', `${r2.cer.rows[0].status} / ${r2.jcr.rows[0].status}`);

  // Hit 3: mixed [L4] [DR1] "opp" : own — quoting OWN answer portion -> PRESERVE!
  const r3 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "my own defender conclusion stands here" -- CLOSING [CR4] "Short closing claim in defender close" -- checkA mixed own half', side: 'DEFENDER' });
  check('Adversarial 3a-3: Check A preserves speaker own answer on mixed [L4] line', r3.cer.rows[0].status === 'CONFIRMED' && r3.jcr.rows[0].status === 'CONFIRMED', `${r3.cer.rows[0].status} / ${r3.jcr.rows[0].status}`);

  // Hit 4: MEANS [DR1] line -> REJECT
  const r4 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "short means opp line" -- CLOSING [CR4] "Short closing claim in defender close" -- checkA MEANS', side: 'DEFENDER' });
  check('Adversarial 3a-4: Check A rejects MEANS [DR1] line', r4.cer.rows[0].status === 'NOT CONFIRMED (opponent quote)' && r4.jcr.rows[0].status === 'NOT CONFIRMED (opponent quote)', `${r4.cer.rows[0].status} / ${r4.jcr.rows[0].status}`);

  // Hit 5: PRESSED WITH: line -> REJECT
  const r5 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR1] "short opp claim here" -- CLOSING [CR4] "Short closing claim in defender close" -- checkA PRESSED WITH', side: 'DEFENDER' });
  check('Adversarial 3a-5: Check A rejects PRESSED WITH line', r5.cer.rows[0].status === 'NOT CONFIRMED (opponent quote)' && r5.jcr.rows[0].status === 'NOT CONFIRMED (opponent quote)', `${r5.cer.rows[0].status} / ${r5.jcr.rows[0].status}`);

  // Hit 6: [L4] The challenger presses: [DR1] "..." -> REJECT
  const r6 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "short press quote three" -- CLOSING [CR4] "Short closing claim in defender close" -- checkA The challenger presses', side: 'DEFENDER' });
  check('Adversarial 3a-6: Check A rejects [L4] The challenger presses: [DR1] line', r6.cer.rows[0].status === 'NOT CONFIRMED (opponent quote)' && r6.jcr.rows[0].status === 'NOT CONFIRMED (opponent quote)', `${r6.cer.rows[0].status} / ${r6.jcr.rows[0].status}`);
}

// 3b. Check B CR1/DR1 DECLARED CHAIN cross-link mismatch (positive & pre-DECLARED-CHAIN negative)
{
  const F_r1 = {
    cr1: [
      'DECLARED CHAIN',
      'D1: Virgin birth claims are overruled by espousal conception.',
      'D2: Joseph was the biological father who knew Mary within the espousal before the taking and after her question.',
    ].join('\n'),
    gr1: [
      'Preliminary narrative: Before anything else, here is my opening note outside the chain.',
      '',
      'DECLARED CHAIN',
      '1. First challenger link asserts virgin birth without human seed — [L1] Matthew 1:18 "found with child of the Holy Ghost".',
      '2. Second challenger link rejects Joseph knowing before birth — [L1] Matthew 1:25 "knew her not till birth"\n[L3] Opponent note: Joseph was the biological father who knew Mary within the espousal before the taking and after her question.',
      '---',
      'PRESSES',
      'Some later challenge prose outside the numbered links.',
    ].join('\n'),
    dr4: [
      'C1 (SUPPORTED): First challenger link closing sentence stands here.',
      'C2 (SUPPORTED): Second challenger link closing sentence stands here.',
    ].join('\n'),
  };
  const lineBadR1 = 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 1 -- CONFIRMED -- EARLIER [DR1] "Joseph was the biological father who knew Mary within the espousal before the taking and after her question" -- CLOSING [DR4] "First challenger link closing sentence stands here" -- EARLIER sits in C2 of DECLARED CHAIN restating opponent';
  const rBad = runSingleLineBoth({ F: F_r1, line: lineBadR1, side: 'CHALLENGER' });
  check('Adversarial 3b-1: Check B rejects CR1/DR1 DECLARED CHAIN opponent-restatement cross-link mismatch (LINK 2 != 1)', rBad.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && rBad.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)', `${rBad.cer.rows[0].status}`);

  const linePreDC = 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 1 -- CONFIRMED -- EARLIER [DR1] "here is my opening note outside the chain" -- CLOSING [DR4] "First challenger link closing sentence stands here" -- pre-DECLARED CHAIN sentence returns null';
  const rPre = runSingleLineBoth({ F: F_r1, line: linePreDC, side: 'CHALLENGER' });
  check('Adversarial 3b-2: Check B preserves text before DECLARED CHAIN', rPre.cer.rows[0].status === 'CONFIRMED' && rPre.jcr.rows[0].status === 'CONFIRMED', `${rPre.cer.rows[0].status}`);
}

// 3c. pkgOSW parity in Judge Contradiction Record (live JCR missed >=40 char opponent quote outside [L4]!)
{
  const oppSent = 'christ is strictly the physical seed of david through joseph by natural human generation';
  const F_osw = {
    gr1: 'The defender\'s claim states: ' + oppSent + ' in every passage.',
    cr1: 'DECLARED CHAIN\nD1: ' + oppSent + '.',
    dr4: 'C1 (SUPPORTED): The challenger closes that Christ was conceived by the Holy Ghost without Joseph.',
  };
  const lineOsw = `CLOSE-CONTRADICTION: J1 -- CHALLENGER -- LINK 1 -- CONFIRMED -- EARLIER [DR1] "${oppSent}" -- CLOSING [DR4] "The challenger closes that Christ was conceived by the Holy Ghost" -- pkgOSW parity test`;
  const rOsw = runSingleLineBoth({ F: F_osw, line: lineOsw, side: 'CHALLENGER', cands: [{ id: 'J1', by: 'judge' }], cands_only: true });
  check('Adversarial 3c: pkgOSW ported into JCR catches opponent words (>=40 chars) that live JCR missed', rOsw.cer.rows[0].status === "NOT CONFIRMED (other side's words)" && rOsw.jcr.rows[0].status === "NOT CONFIRMED (other side's words)" && rOsw.jcrBase.rows[0].status === 'CONFIRMED', `cand CER=${rOsw.cer.rows[0].status}, cand JCR=${rOsw.jcr.rows[0].status}, base JCR=${rOsw.jcrBase.rows[0].status}`);
}

// 3d. pkgCLK + Check B cooperation AND B.cands_only pkgCLK guard in Close Enforcer Record
{
  const F_clk = {
    dr3: 'LINK 4: SUPPORTED\nEarlier statement in challenger link four affirms X cleanly.',
    dr4: [
      'C4 NARROWED TO:',
      'Closing narrowed statement in link four actually reverses X.',
    ].join('\n'),
  };
  // Candidate X1 mislabeled LINK 5 by judge, both EARLIER and CLOSING sit in LINK 4 -> pkgCLK fixes LINK 5 -> LINK 4 BEFORE Check B runs -> CONFIRMED!
  const lineClkCand = 'CLOSE-CONTRADICTION: X1 -- CHALLENGER -- LINK 5 -- CONFIRMED -- EARLIER [DR3] "Earlier statement in challenger link four affirms X cleanly" -- CLOSING [DR4] "Closing narrowed statement in link four actually reverses X" -- pkgCLK candidate';
  const rClkCand = runSingleLineBoth({ F: F_clk, line: lineClkCand, side: 'CHALLENGER', cands: [{ id: 'X1', by: 'judge' }], cands_only: false });
  check('Adversarial 3d-1: CER pkgCLK reassigns candidate LINK 5 -> LINK 4 and Check B accepts it', rClkCand.cer.rows[0].status === 'CONFIRMED' && rClkCand.cer.rows[0].link === 4 && rClkCand.cer.rows[0].link_named === 5, `status=${rClkCand.cer.rows[0].status} link=${rClkCand.cer.rows[0].link}`);

  // When B.cands_only=true on CER/JCR for a NEW row mislabeled LINK 5, live B.cands_only runs BEFORE pkgCLK & Check B so status is NOT A CANDIDATE and link stays 5!
  const lineClkNew = lineClkCand.replace('X1', 'NEW');
  const rClkNew = runSingleLineBoth({ F: F_clk, line: lineClkNew, side: 'CHALLENGER', cands: [{ id: 'X1', by: 'judge' }], cands_only: true });
  check('Adversarial 3d-2: B.cands_only=true gives NEW row NOT A CANDIDATE without mutating row.link (CER & JCR)', rClkNew.cer.rows[0].status === 'NOT A CANDIDATE' && rClkNew.jcr.rows[0].status === 'NOT A CANDIDATE' && rClkNew.cer.rows[0].link === 5, `CER=${rClkNew.cer.rows[0].status} JCR=${rClkNew.jcr.rows[0].status} link=${rClkNew.cer.rows[0].link}`);

  // When candidate J1 has by:'the code' (so pkgCLK skips it) and CLOSING is in LINK 4 while named LINK 5 -> closing Check B catches it!
  const rClkCode = runSingleLineBoth({ F: F_clk, line: lineClkCand.replace('X1', 'J1'), side: 'CHALLENGER', cands: [{ id: 'J1', by: 'the code (enforcer)' }], cands_only: true });
  check('Adversarial 3d-3: Check B closing check catches J1 candidate (by:the code) CLOSING LINK 4 != 5', rClkCode.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && rClkCode.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)', `CER=${rClkCode.cer.rows[0].status} JCR=${rClkCode.jcr.rows[0].status}`);
}

// 3e. Two-copy (__two=true) pkgTWC / pkgJC2 interaction with Check B
{
  const F_2 = {
    cr1: 'DECLARED CHAIN\nD3: Joseph was husband in espousal and knew her before taking and withheld till birth.',
    gr1: 'DECLARED CHAIN\nC4: Virgin birth without human seed stands before coming together.',
    dr3: 'LINK 3: SUPPORTED -- Joseph was husband in espousal and knew her before taking and withheld till birth.\n\nLINK 4: SUPPORTED\nCopy two valid claim in link four.',
    dr4: 'C4 (SUPPORTED): Closing statement inside link four stands here.',
  };
  const badCopy1 = 'CLOSE-CONTRADICTION: J1 -- CHALLENGER -- LINK 4 -- CONFIRMED -- EARLIER [DR3] "LINK 3: SUPPORTED -- Joseph was husband in espousal and knew her before taking and withheld till birth." -- CLOSING [DR4] "Closing statement inside link four stands here" -- copy 1 bad link';
  const goodCopy2 = 'CLOSE-CONTRADICTION: J1 -- CHALLENGER -- LINK 4 -- CONFIRMED -- EARLIER [DR3] "Copy two valid claim in link four" -- CLOSING [DR4] "Closing statement inside link four stands here" -- copy 2 good link';
  const build2 = [{ copy: 1, side: 'CHALLENGER', cands: [{ id: 'J1', by: 'judge' }] }, { copy: 2, side: 'CHALLENGER', cands: [{ id: 'J1', by: 'judge' }], temperature: 0.6 }];
  const cer2 = runRecordNode(cerCandCode, { isJCR: false, buildItems: build2, inputTexts: [badCopy1, goodCopy2], F: F_2, cands: [{ id: 'J1', by: 'judge' }] });
  const jcr2 = runRecordNode(jcrCandCode, { isJCR: true, buildItems: build2, inputTexts: [badCopy1, goodCopy2], F: F_2, cands: [{ id: 'J1', by: 'judge' }] });
  check('Adversarial 3e: 2-copy rejects bad copy 1 (Check B) and therefore copy 2 fails two-check consensus in CER & JCR',
    cer2.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' &&
    cer2.rows[1].status === 'NOT CONFIRMED (one check of two)' &&
    cer2.confirmed.length === 0 &&
    jcr2.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' &&
    jcr2.rows[1].status === 'NOT CONFIRMED (one check of two)' &&
    jcr2.confirmed.length === 0,
    `CER=[${cer2.rows.map(r => r.status)}] JCR=[${jcr2.rows.map(r => r.status)}]`);
}

console.log(`\nSUMMARY: ${passed} PASSED, ${failed} FAILED (total assertions: ${passed + failed})`);
process.exit(failed > 0 ? 1 : 0);
