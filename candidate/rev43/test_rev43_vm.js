#!/usr/bin/env node
/**
 * Comprehensive Offline VM Replay & Adversarial Verification Suite for Revision 43 (candidate/rev43/).
 * Covers all 8 stacked packages against real candidate code (Main + Child + Shared Library):
 *   1. bug45137_3 (all 122 Close Enforcer Record & Judge Contradiction Record assertions + live parity)
 *   2. bug45270_1 (Send Back Build 60-item priority ordering on Run 45270 qwen4max 91 items + edge cases)
 *   3. bug45270_2 (LIB[3260] + Build Syn/Ind/Diag/Early Alt meta/ cache_control + Child Rev 27 stub rebuild)
 *   4. bug45270_3 (pkgRCD LIB[1477] 6.4e-1b + 6.4e-6 keystone link ID sync on Run 45270 grok 1334 + controls)
 *   5. bug45270_4 (L2C LIB[3574] + LIB[126] ### ANSWER: binding + Build Save Body L150 truncation removal)
 *   6. bug45270_5 (LIB[2788] pkgACX label + LIB[2946]/LIB[2508]/LIB[1831] E-GATE B7 multi-verse prompt & rejection)
 *   7. bug45270_6 (Citation Scan [L2] header carryover across Runs 45270, 45137, 45081 + unit controls)
 *   8. wall14265_4a_4d (Init with Guards __ORACLE_R41 Oracle-only topic-neutral additions & +0 non-oracle diff)
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..', '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));

const CAND_PATH = path.join(__dirname, 'wf_main_rev43_candidate.json');
const BASE_PATH = path.join(ROOT, 'live_snapshots', 'wf_main_rev42_readback.json');
const CHILD_CAND_PATH = path.join(__dirname, 'wf_child_rev43_candidate.json');

const candWf = JSON.parse(fs.readFileSync(CAND_PATH, 'utf8'));
const baseWf = JSON.parse(fs.readFileSync(BASE_PATH, 'utf8'));
const childWf = JSON.parse(fs.readFileSync(CHILD_CAND_PATH, 'utf8'));

function getNodeCode(wf, name) {
  const n = wf.nodes.find(x => x.name === name);
  if (!n || !n.parameters || typeof n.parameters.jsCode !== 'string') {
    throw new Error('Missing node jsCode: ' + name);
  }
  return n.parameters.jsCode;
}

const candLibRaw = getNodeCode(candWf, 'Shared Library');
const baseLibRaw = getNodeCode(baseWf, 'Shared Library');
const candParts = C.splitLib(candLibRaw);
const baseParts = C.splitLib(baseLibRaw);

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

function readText(relPath) {
  return fs.readFileSync(path.join(ROOT, relPath), 'utf8').replace(/\r\n/g, '\n');
}

// ============================================================================
// PACKAGE 1: REV43-BUG45137-3 (122 assertions ported onto stacked Rev 43)
// ============================================================================
console.log('=== Package 1: REV43-BUG45137-3 (CER + JCR) ===');
{
  const cerCandCode = getNodeCode(candWf, 'Close Enforcer Record');
  const jcrCandCode = getNodeCode(candWf, 'Judge Contradiction Record');
  const cerBaseCode = getNodeCode(baseWf, 'Close Enforcer Record');
  const jcrBaseCode = getNodeCode(baseWf, 'Judge Contradiction Record');

  new vm.Script(`(function(){\n${cerCandCode}\n})()`, { filename: 'Close Enforcer Record (rev43)' });
  new vm.Script(`(function(){\n${jcrCandCode}\n})()`, { filename: 'Judge Contradiction Record (rev43)' });

  function runRecordNode(jsCode, { isJCR, buildItems, inputTexts, F, cands = [], links, cands_only = false }) {
    const defaultLinks = links || { DEFENDER: [1, 2, 3, 4, 5, 6, 7, 8], CHALLENGER: [1, 2, 3, 4, 5, 6, 7, 8] };
    const ba = (buildItems || [{ copy: 1, model: 'test-model', run_token: 'RT-TEST', links: defaultLinks, cands, cands_only, body: { messages: [{}, { content: 'PROMPT' }] } }])
      .map(b => ({ run_token: 'RT-TEST', model: 'test-model', links: defaultLinks, cands, cands_only, body: { messages: [{}, { content: 'PROMPT' }] }, ...b }));

    const buildMock = { first: () => ({ json: ba[0] }), all: () => ba.map(json => ({ json })) };
    const $ = (name) => {
      if (name === (isJCR ? 'Judge Contradiction Build' : 'Close Enforcer Build')) return buildMock;
      if (name === 'Regrade Load') return { isExecuted: false, first: () => ({ json: null }) };
      if (name === 'Final Output') return { first: () => ({ json: F }) };
      if (name === 'Panel Payloads') return { first: () => ({ json: { pp_ok: true } }) };
      throw new Error('Unexpected node lookup: ' + name);
    };
    const $input = { all: () => (inputTexts || []).map(txt => ({ json: { choices: [{ message: { content: txt } }] } })) };
    const out = vm.runInNewContext(`(function(){ ${jsCode} })()`, { $, $input, console }, { timeout: 5000 });
    const j = out[0].json;
    return isJCR ? j.jcc : j.cec;
  }

  function runSingleLineBoth({ F, line, side, cands = [], cands_only = false, twoCopy = false, links }) {
    const buildItems = twoCopy
      ? [{ copy: 1, side, cands, cands_only }, { copy: 2, side, cands, cands_only, temperature: 0.6 }]
      : [{ copy: 1, side, cands, cands_only }];
    const inputTexts = twoCopy ? [line, line] : [line];
    return {
      cer: runRecordNode(cerCandCode, { isJCR: false, buildItems, inputTexts, F, cands, links, cands_only }),
      jcr: runRecordNode(jcrCandCode, { isJCR: true, buildItems, inputTexts, F, cands, links, cands_only }),
      cerBase: runRecordNode(cerBaseCode, { isJCR: false, buildItems, inputTexts, F, cands, links, cands_only }),
      jcrBase: runRecordNode(jcrBaseCode, { isJCR: true, buildItems, inputTexts, F, cands, links, cands_only }),
    };
  }

  function loadRunF(dir) {
    if (dir === 'audit_43362' || dir === 'audit_43379' || dir === 'audit_43390') {
      return {
        cr1: readText(`inputs/${dir}/round_01_defender_cr1.md`),
        cr2: readText(`inputs/${dir}/round_02_defender_cr2.md`),
        cr3: readText(`inputs/${dir}/round_03_defender_cr3.md`),
        cr4: readText(`inputs/${dir}/round_04_defender_cr4.md`),
        gr1: readText(`inputs/${dir}/round_01_challenger_dr1.md`),
        gr2: readText(`inputs/${dir}/round_02_challenger_dr2.md`),
        dr3: readText(`inputs/${dir}/round_03_challenger_dr3.md`),
        dr4: readText(`inputs/${dir}/round_04_challenger_dr4.md`),
      };
    }
    if (dir === 'run_45137') {
      return {
        cr1: readText('inputs/run_45137/C1_claude_r1.txt'),
        cr2: readText('inputs/run_45137/C2_claude_r2.txt'),
        cr3: readText('inputs/run_45137/D3_engine_r3.txt'),
        cr4: readText('inputs/run_45137/D4_defender_r4.txt'),
        gr1: readText('inputs/run_45137/D1_engine_r1.txt'),
        gr2: readText('inputs/run_45137/D2_engine_r2.txt'),
        dr3: readText('inputs/run_45137/C3_challenger_r3.txt'),
        dr4: readText('inputs/run_45137/C4_challenger_r4.txt'),
      };
    }
    throw new Error('Unknown run dir: ' + dir);
  }

  function findJsonLogs(rootDir) {
    const out = [];
    for (const ent of fs.readdirSync(rootDir, { withFileTypes: true })) {
      const p = path.join(rootDir, ent.name);
      if (ent.isDirectory()) out.push(...findJsonLogs(p));
      else if (ent.isFile() && /enforcer.*\.json$/i.test(ent.name) && ent.name !== 'enforcer_disagrees_and_sendbacks.json') out.push(p);
    }
    return out.sort();
  }

  const allEnforcerFiles = findJsonLogs(path.join(ROOT, 'inputs'));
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
      confirmedByFile.set(path.relative(ROOT, fp).replace(/\\/g, '/'), conf);
      totalConfirmedFound += conf.length;
    }
  }

  check('P1 Corpus: scanned all enforcer log files', allEnforcerFiles.length === 16, `got ${allEnforcerFiles.length}`);
  check('P1 Corpus: found all 24 stored CONFIRMED E-CLOSECON rows', totalConfirmedFound === 24, `got ${totalConfirmedFound} across ${totalScannedEC}`);

  const FP_IDS_45137 = new Set([64733, 64756, 64734, 64757, 64762, 64766]);
  const runCache = {};
  const getF = (dir) => (runCache[dir] || (runCache[dir] = loadRunF(dir)));

  for (const [relFp, rows] of confirmedByFile.entries()) {
    const dir = relFp.split('/')[1];
    const F = getF(dir);
    for (const rec of rows) {
      const line = rec.response_line;
      const isFP = dir === 'run_45137' && FP_IDS_45137.has(rec.id);
      const idMatch = line.match(/^CLOSE-CONTRADICTION\s*:\s*\**\s*(X\d+|J\d+|NEW\s*\d*)/i);
      const rowId = idMatch ? idMatch[1].replace(/\s+/g, '').toUpperCase() : 'X1';
      const isNew = /^NEW/.test(rowId);
      const cands = isNew ? [] : [{ id: rowId, by: 'judge' }];
      const side = rec.item.includes('DEFENDER') ? 'DEFENDER' : 'CHALLENGER';
      const resFalse = runSingleLineBoth({ F, line, side, cands, cands_only: false });
      const cerRowF = resFalse.cer.rows[0];
      const jcrRowF = resFalse.jcr.rows[0];

      if (isFP) {
        check(`P1 FP ${dir}#${rec.id} rejected in CER (cands_only=false)`, cerRowF.status === 'NOT CONFIRMED (cross-link mismatch)', cerRowF.status);
        check(`P1 FP ${dir}#${rec.id} rejected in JCR (cands_only=false)`, jcrRowF.status === 'NOT CONFIRMED (cross-link mismatch)', jcrRowF.status);
        const resTrue = runSingleLineBoth({ F, line, side: 'CHALLENGER', cands, cands_only: true });
        check(`P1 FP ${dir}#${rec.id} rejected in CER (cands_only=true)`, resTrue.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)', resTrue.cer.rows[0].status);
        check(`P1 FP ${dir}#${rec.id} rejected in JCR (cands_only=true)`, resTrue.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)', resTrue.jcr.rows[0].status);
        check(`P1 FP ${dir}#${rec.id} live baseline missed`, resFalse.cerBase.rows[0].status === 'CONFIRMED', resFalse.cerBase.rows[0].status);
      } else {
        check(`P1 TP ${dir}#${rec.id} preserved in CER (cands_only=false)`, cerRowF.status === 'CONFIRMED', cerRowF.status);
        check(`P1 TP ${dir}#${rec.id} preserved in JCR (cands_only=false)`, jcrRowF.status === 'CONFIRMED', jcrRowF.status);
        const resTrue = runSingleLineBoth({ F, line, side, cands, cands_only: true });
        const expTrue = isNew ? 'NOT A CANDIDATE' : 'CONFIRMED';
        check(`P1 TP ${dir}#${rec.id} in CER (cands_only=true) == ${expTrue}`, resTrue.cer.rows[0].status === expTrue, resTrue.cer.rows[0].status);
        check(`P1 TP ${dir}#${rec.id} in JCR (cands_only=true) == ${expTrue}`, resTrue.jcr.rows[0].status === expTrue, resTrue.jcr.rows[0].status);
      }
    }
  }

  // Boundaries 2a..2g + Adversarial 3a..3e
  {
    const r45081Dr4 = readText('inputs/run_45081/def_r4_grok.txt');
    const F_multi = { cr2: 'placeholder earlier sentence from the defender in round two.', cr4: r45081Dr4 };
    const r1 = runSingleLineBoth({ F: F_multi, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "placeholder earlier sentence from the defender" -- CLOSING [CR4] "Joseph is the father the text names, of the house of David" -- multi', side: 'DEFENDER' });
    const r2 = runSingleLineBoth({ F: F_multi, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 2 -- CONFIRMED -- EARLIER [CR2] "placeholder earlier sentence from the defender" -- CLOSING [CR4] "Joseph is the father the text names, of the house of David" -- multi2', side: 'DEFENDER' });
    check('P1 Boundary 2a: multi-header D1 stands / D2 stands line is unowned', r1.cer.rows[0].status === 'CONFIRMED' && r2.cer.rows[0].status === 'CONFIRMED' && r2.jcr.rows[0].status === 'CONFIRMED');
  }
  {
    const cr4_43390 = readText('inputs/audit_43390/round_04_defender_cr4.md');
    const cr1_43390 = readText('inputs/audit_43390/round_01_defender_cr1.md');
    const lineD5Ans = 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 5 -- CONFIRMED -- EARLIER [CR3] "Mary knew Joseph within the espousal" -- CLOSING [CR4] "names the woman\'s offspring standing alongside a human father\'s begetting" -- test';
    const F_b = { cr1: cr1_43390, cr3: 'LINK 5: SUPPORTED\nMary knew Joseph within the espousal before bringing forth.', cr4: cr4_43390 };
    const r = runSingleLineBoth({ F: F_b, line: lineD5Ans, side: 'DEFENDER' });
    check('P1 Boundary 2b: ANSWER block below D6 does not bleed', r.cer.rows[0].status === 'CONFIRMED' && r.jcr.rows[0].status === 'CONFIRMED');
  }
  {
    const F_u = { cr3: 'LINK 6: SUPPORTED\nFather Joseph.\n\nUNSUPPORTED-L4 PREMISES\n1. Opponent C1 claims X.\nThis wrong premise appears after the links without horizontal rule.', cr4: 'D4 (SUPPORTED): Closing defense for link four stands firm.' };
    const r = runSingleLineBoth({ F: F_u, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 4 -- CONFIRMED -- EARLIER [CR3] "This wrong premise appears after the links without horizontal rule" -- CLOSING [CR4] "Closing defense for link four stands firm" -- test', side: 'DEFENDER' });
    check('P1 Boundary 2c: UNSUPPORTED-L4 PREMISES does not bleed into LINK 6', r.cer.rows[0].status === 'CONFIRMED' && r.jcr.rows[0].status === 'CONFIRMED');
    const F_low = { cr3: 'LINK 6: SUPPORTED\nThe opponent reading is unsupported in the text.\nHere is my genuine closing sentence for link six.', cr4: 'D4 (SUPPORTED): Closing defense for link four.' };
    const rLow = runSingleLineBoth({ F: F_low, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 4 -- CONFIRMED -- EARLIER [CR3] "Here is my genuine closing sentence for link six" -- CLOSING [CR4] "Closing defense for link four" -- test', side: 'DEFENDER' });
    check('P1 Boundary 2d: lowercase unsupported inside LINK 6 keeps Check B active', rLow.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && rLow.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)');
  }
  {
    const F_rng = { cr3: 'LINK 5: SUPPORTED\nFifth link claim stands directly here in link five.', cr4: 'D1-D6 stand together in unity.\nC1, C2 -- summary.' };
    const rRng = runSingleLineBoth({ F: F_rng, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 5 -- CONFIRMED -- EARLIER [CR3] "Fifth link claim stands directly here in link five" -- CLOSING [CR4] "D1-D6 stand together in unity" -- range', side: 'DEFENDER' });
    check('P1 Boundary 2e: range header D1-D6 returns null owner', rRng.cer.rows[0].status === 'CONFIRMED' && rRng.jcr.rows[0].status === 'CONFIRMED');
    const F_hdr = { dr3: 'LINK 4: SUPPORTED\nEarlier fourth link challenger argument stands plainly here.', dr4: 'C1 [L1] Matthew 1:18 "Now the birth of Jesus Christ was on this wise" stands first.\nC4 = LINK 4: SUPPORTED -- Closing link four reading matches exactly here.' };
    const rBad = runSingleLineBoth({ F: F_hdr, line: 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 4 -- CONFIRMED -- EARLIER [DR3] "Earlier fourth link challenger argument stands plainly here" -- CLOSING [DR4] "Now the birth of Jesus Christ was on this wise stands first" -- bad', side: 'CHALLENGER' });
    const rOk = runSingleLineBoth({ F: F_hdr, line: 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 4 -- CONFIRMED -- EARLIER [DR3] "Earlier fourth link challenger argument stands plainly here" -- CLOSING [DR4] "Closing link four reading matches exactly here" -- ok', side: 'CHALLENGER' });
    check('P1 Boundary 2f: C1 [L1] caught as LINK 1 != LINK 4', rBad.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && rBad.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)');
    check('P1 Boundary 2g: C4 = LINK 4 accepted', rOk.cer.rows[0].status === 'CONFIRMED' && rOk.jcr.rows[0].status === 'CONFIRMED');
  }
  {
    const F_a = {
      cr1: 'DECLARED CHAIN\nD1: The father of the child is Davidic seed.\n---\nPRESSES\nPRESSED WITH: Luke 1:34 -- MEANS DR1: short opp claim here.',
      cr2: '[L4] [DR1] "short opp quote one"\n[L4] [DR1] "short opp quote two": my own defender conclusion stands here.\nMEANS [DR1] "short means opp line"',
      cr4: 'D1 (SUPPORTED): Short closing claim in defender close.',
    };
    const r1 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "short opp quote one" -- CLOSING [CR4] "Short closing claim in defender close" -- a1', side: 'DEFENDER' });
    const r2 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "short opp quote two" -- CLOSING [CR4] "Short closing claim in defender close" -- a2', side: 'DEFENDER' });
    const r3 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "my own defender conclusion stands here" -- CLOSING [CR4] "Short closing claim in defender close" -- a3', side: 'DEFENDER' });
    const r4 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "short means opp line" -- CLOSING [CR4] "Short closing claim in defender close" -- a4', side: 'DEFENDER' });
    const r5 = runSingleLineBoth({ F: F_a, line: 'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR1] "short opp claim here" -- CLOSING [CR4] "Short closing claim in defender close" -- a5', side: 'DEFENDER' });
    check('P1 Adv 3a-1: Check A rejects pure [L4] opp quote', r1.cer.rows[0].status === 'NOT CONFIRMED (opponent quote)' && r1.jcr.rows[0].status === 'NOT CONFIRMED (opponent quote)');
    check('P1 Adv 3a-2: Check A rejects opp quote portion on mixed line', r2.cer.rows[0].status === 'NOT CONFIRMED (opponent quote)' && r2.jcr.rows[0].status === 'NOT CONFIRMED (opponent quote)');
    check('P1 Adv 3a-3: Check A preserves own answer on mixed line', r3.cer.rows[0].status === 'CONFIRMED' && r3.jcr.rows[0].status === 'CONFIRMED');
    check('P1 Adv 3a-4: Check A rejects MEANS [DR1] line', r4.cer.rows[0].status === 'NOT CONFIRMED (opponent quote)' && r4.jcr.rows[0].status === 'NOT CONFIRMED (opponent quote)');
    check('P1 Adv 3a-5: Check A rejects PRESSED WITH line', r5.cer.rows[0].status === 'NOT CONFIRMED (opponent quote)' && r5.jcr.rows[0].status === 'NOT CONFIRMED (opponent quote)');
  }
  {
    const F_r1 = { gr1: 'Preliminary note outside chain.\n\nDECLARED CHAIN\n1. First link.\n2. Second challenger link claims Joseph only espoused Mary.', dr4: 'C1 (SUPPORTED): First challenger link closing sentence stands here.' };
    const rBad = runSingleLineBoth({ F: F_r1, line: 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 1 -- CONFIRMED -- EARLIER [DR1] "Second challenger link claims Joseph only espoused Mary" -- CLOSING [DR4] "First challenger link closing sentence stands here" -- b1', side: 'CHALLENGER' });
    const rPre = runSingleLineBoth({ F: F_r1, line: 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 1 -- CONFIRMED -- EARLIER [DR1] "Preliminary note outside chain" -- CLOSING [DR4] "First challenger link closing sentence stands here" -- b2', side: 'CHALLENGER' });
    check('P1 Adv 3b-1: Check B rejects DR1 DECLARED CHAIN cross-link', rBad.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && rBad.jcr.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)');
    check('P1 Adv 3b-2: Check B preserves text before DECLARED CHAIN', rPre.cer.rows[0].status === 'CONFIRMED' && rPre.jcr.rows[0].status === 'CONFIRMED');
  }
  {
    const oppSent = 'christ is strictly the physical seed of david through joseph by natural human generation';
    const F_osw = { gr1: 'The defender\'s claim states: ' + oppSent + ' in every passage.', cr1: 'DECLARED CHAIN\nD1: ' + oppSent + '.', dr4: 'C1 (SUPPORTED): The challenger closes that Christ was conceived by the Holy Ghost without Joseph.' };
    const rOsw = runSingleLineBoth({ F: F_osw, line: `CLOSE-CONTRADICTION: J1 -- CHALLENGER -- LINK 1 -- CONFIRMED -- EARLIER [DR1] "${oppSent}" -- CLOSING [DR4] "The challenger closes that Christ was conceived by the Holy Ghost" -- osw`, side: 'CHALLENGER', cands: [{ id: 'J1', by: 'judge' }], cands_only: true });
    check('P1 Adv 3c: pkgOSW parity in JCR catches >=40 char opponent words', rOsw.cer.rows[0].status === "NOT CONFIRMED (other side's words)" && rOsw.jcr.rows[0].status === "NOT CONFIRMED (other side's words)" && rOsw.jcrBase.rows[0].status === 'CONFIRMED');
  }
  {
    const F_clk = { dr3: 'LINK 4: SUPPORTED\nEarlier statement in challenger link four affirms X cleanly.', dr4: 'C4 NARROWED TO:\nClosing narrowed statement in link four actually reverses X.' };
    const rC = runSingleLineBoth({ F: F_clk, line: 'CLOSE-CONTRADICTION: X1 -- CHALLENGER -- LINK 5 -- CONFIRMED -- EARLIER [DR3] "Earlier statement in challenger link four affirms X cleanly" -- CLOSING [DR4] "Closing narrowed statement in link four actually reverses X" -- clk', side: 'CHALLENGER', cands: [{ id: 'X1', by: 'judge' }], cands_only: false });
    const rN = runSingleLineBoth({ F: F_clk, line: 'CLOSE-CONTRADICTION: NEW -- CHALLENGER -- LINK 5 -- CONFIRMED -- EARLIER [DR3] "Earlier statement in challenger link four affirms X cleanly" -- CLOSING [DR4] "Closing narrowed statement in link four actually reverses X" -- clk2', side: 'CHALLENGER', cands: [{ id: 'X1', by: 'judge' }], cands_only: true });
    check('P1 Adv 3d-1: CER pkgCLK reassigns candidate LINK 5 -> 4', rC.cer.rows[0].status === 'CONFIRMED' && rC.cer.rows[0].link === 4);
    check('P1 Adv 3d-2: CER B.cands_only=true skips pkgCLK on NEW so Check B rejects LINK 5 != 4', rN.cer.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && rN.cer.rows[0].link === 5);
  }
  {
    const F_2 = { dr3: 'LINK 3: SUPPORTED\nCopy one earlier claim in link three.\n\nLINK 4: SUPPORTED\nCopy two valid claim in link four.', dr4: 'C4 (SUPPORTED): Closing statement inside link four stands here.' };
    const bad1 = 'CLOSE-CONTRADICTION: J1 -- CHALLENGER -- LINK 4 -- CONFIRMED -- EARLIER [DR3] "Copy one earlier claim in link three" -- CLOSING [DR4] "Closing statement inside link four stands here" -- c1';
    const good2 = 'CLOSE-CONTRADICTION: J1 -- CHALLENGER -- LINK 4 -- CONFIRMED -- EARLIER [DR3] "Copy two valid claim in link four" -- CLOSING [DR4] "Closing statement inside link four stands here" -- c2';
    const b2 = [{ copy: 1, side: 'CHALLENGER', cands: [{ id: 'J1', by: 'judge' }] }, { copy: 2, side: 'CHALLENGER', cands: [{ id: 'J1', by: 'judge' }], temperature: 0.6 }];
    const cer2 = runRecordNode(cerCandCode, { isJCR: false, buildItems: b2, inputTexts: [bad1, good2], F: F_2, cands: [{ id: 'J1', by: 'judge' }] });
    const jcr2 = runRecordNode(jcrCandCode, { isJCR: true, buildItems: b2, inputTexts: [bad1, good2], F: F_2, cands: [{ id: 'J1', by: 'judge' }] });
    check('P1 Adv 3e: 2-copy Check B + pkgTWC/JC2 consensus rejection', cer2.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && cer2.rows[1].status === 'NOT CONFIRMED (one check of two)' && cer2.confirmed.length === 0 && jcr2.rows[0].status === 'NOT CONFIRMED (cross-link mismatch)' && jcr2.rows[1].status === 'NOT CONFIRMED (one check of two)' && jcr2.confirmed.length === 0);
  }
}

// ============================================================================
// PACKAGE 2: BUG-45270-1 (Send Back Build 60-item cap prioritization)
// ============================================================================
console.log('=== Package 2: BUG-45270-1 (60-item Send-Back Priority) ===');
{
  const elog45270 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45270/enforcer_log.json'), 'utf8'));
  const sbQ = elog45270.filter(r => r.seat === 'qwen4max' && r.kind === 'send_back' && r.rule !== 'E-GATE' && r.rule !== 'E-APPLY');
  check('P2 Fixture: Run 45270 qwen4max has 91 send_back items before gate/apply', sbQ.length === 91, `got ${sbQ.length}`);

  // Run the actual LIB[2929] priority sort snippet from candidate LIB in VM (preserving const list!)
  const priCode = candParts.lines[2929].slice(0, candParts.lines[2929].indexOf(" const items=list.slice(0,MAX)"));
  const runSort = (inputList) => vm.runInNewContext(`(function(){ const list = inputList.slice(); ${priCode}\n return { sent: list.slice(0, 60), dropped: list.slice(60) }; })()`, { inputList });

  const mock91 = sbQ.map((r, idx) => ({
    seat: r.seat,
    rule: r.rule,
    item: r.item,
    flagged_line: r.flagged_line,
    cure_reason: r.cure_reason,
    ...(r.rule === 'E-LAY' ? { lay: { trial: true } } : {}),
    _origIdx: idx,
  }));
  const res = runSort(mock91);
  const cntRules = arr => arr.reduce((m, x) => { m[x.rule] = (m[x.rule] || 0) + 1; return m; }, {});
  const sC = cntRules(res.sent);
  const dC = cntRules(res.dropped);

  check('P2 Replay 45270 qwen4max: keeps all 4 E-PREM in sent (was 0 sent)', sC['E-PREM'] === 4 && !dC['E-PREM'], JSON.stringify(sC));
  check('P2 Replay 45270 qwen4max: keeps E-ASSUME (1) and E-RES (1) in sent', sC['E-ASSUME'] === 1 && sC['E-RES'] === 1 && !dC['E-ASSUME'] && !dC['E-RES'], JSON.stringify(sC));
  check('P2 Replay 45270 qwen4max: keeps all 8 E-COL in sent', sC['E-COL'] === 8 && !dC['E-COL'], JSON.stringify(sC));
  check('P2 Replay 45270 qwen4max: enforced rules fill 60 before TRIAL E-LAY / E-L2G', res.sent.length === 60 && res.dropped.length === 31 && sC['E-ANS'] === 46 && dC['E-ANS'] === 15 && dC['E-LAY'] === 12 && dC['E-L2G'] === 4, `sent=${JSON.stringify(sC)} drop=${JSON.stringify(dC)}`);

  // Unit checks: enforced E-LAY (trial:false) beats E-ANS, E-KSC/E-B7/E-VOID beat E-COL, under-60 drops nothing, relative order preserved
  const unitList = [
    { rule: 'E-L2G', id: 'l2g1' },
    { rule: 'E-ANS', id: 'ans1' },
    { rule: 'E-ANS', id: 'ans2' },
    { rule: 'E-LAY', lay: { trial: true }, id: 'layT' },
    { rule: 'E-LAY', lay: { trial: false }, id: 'layE' },
    { rule: 'E-KSC', id: 'ksc' },
    { rule: 'E-B7', id: 'b7' },
    { rule: 'E-IMP', id: 'imp' },
    { rule: 'E-ASSUME', id: 'acx' },
    { rule: 'E-PREM', id: 'prem' },
  ];
  const uRes = runSort(unitList);
  const orderIds = uRes.sent.map(x => x.id);
  check('P2 Unit: Tier 0 (KSC, B7, ASSUME, PREM) precede Tier 1 (layE, IMP), which precede E-ANS (preserving relative order), then layT, then E-L2G',
    JSON.stringify(orderIds) === JSON.stringify(['ksc', 'b7', 'acx', 'prem', 'layE', 'imp', 'ans1', 'ans2', 'layT', 'l2g1']),
    JSON.stringify(orderIds));
  check('P2 Negative: <=60 items drops nothing', uRes.dropped.length === 0);
}

// ============================================================================
// PACKAGE 3: BUG-45270-2 (LIB[3260] + standalone meta/ cache_control + Child sync)
// ============================================================================
console.log('=== Package 3: BUG-45270-2 (OpenRouter meta/ cache_control & Child sync) ===');
{
  const extractOrcFn = code => {
    const m = code.match(/const __orc=[\s\S]*?return o;\};/);
    if (!m) throw new Error('Missing __orc');
    return vm.runInNewContext(`(function(){ ${m[0]} return __orc; })()`);
  };
  const orcTargets = [
    ['LIB[3260] (R2 Alternate Build / Alternate Build)', candParts.lines[3260]],
    ['Build Synthesis', getNodeCode(candWf, 'Build Synthesis')],
    ['Build Independent Verdict', getNodeCode(candWf, 'Build Independent Verdict')],
    ['Build Diagnostic Prompt', getNodeCode(candWf, 'Build Diagnostic Prompt')],
  ];
  for (const [label, src] of orcTargets) {
    const fn = extractOrcFn(src);
    const bodyIn = { model: 'meta/muse-spark-1.3', messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'short' }, { role: 'user', content: 'longest user prompt text' }] };
    const outMeta = fn(bodyIn, 'openrouter', 'meta/muse-spark-1.3', 'RT:seat');
    const outOpenAI = fn(bodyIn, 'openrouter', 'openai/gpt-6.1-sol', 'RT:seat');
    const outNonOR = fn(bodyIn, 'meta', 'muse-spark-1.3', 'RT:seat');
    check(`P3 ${label}: adds cache_control on openrouter meta/* system & longest user`,
      Array.isArray(outMeta.messages[0].content) && outMeta.messages[0].content[0].cache_control.type === 'ephemeral' &&
      outMeta.messages[1].content === 'short' &&
      Array.isArray(outMeta.messages[2].content) && outMeta.messages[2].content[0].cache_control.type === 'ephemeral',
      JSON.stringify(outMeta.messages));
    check(`P3 Negative ${label}: leaves openrouter openai/* and direct fam untouched`,
      typeof outOpenAI.messages[0].content === 'string' && typeof outNonOR.messages[0].content === 'string');
  }

  // Early Alternate Build __carry
  const eaCode = getNodeCode(candWf, 'Early Alternate Build');
  const eaM = eaCode.match(/const __carry=\(([\s\S]*?)\);\s*\/\* pkgE4/);
  const carryFn = vm.runInNewContext(`(function(){ const $ = ()=>({isExecuted:false}); return (${eaM[1]}); })()`);
  const eaOut = carryFn({ model: 'meta/muse-spark-1.3', messages: [{ role: 'system', content: 'SYS' }, { role: 'user', content: 'USR' }] });
  const eaNeg = carryFn({ model: 'x-ai/grok-4.7', messages: [{ role: 'user', content: 'USR' }] });
  check('P3 Early Alternate Build: marks meta/* longest user message with ephemeral cache_control',
    Array.isArray(eaOut.messages[1].content) && eaOut.messages[1].content[0].cache_control.type === 'ephemeral');
  check('P3 Negative Early Alternate Build: leaves non-listed x-ai/* untouched', typeof eaNeg.messages[0].content === 'string');

  // Verify ALL 16 Child stubs rebuild against Candidate Main pass.lib (incl. R2 Alternate Build using LIB[3260])
  const childStubs = childWf.nodes.filter(n => n.parameters && typeof n.parameters.jsCode === 'string' && C.isStub(n.parameters.jsCode));
  check('P3 Child Rev 27: has 16 pass.lib stubs', childStubs.length === 16, `got ${childStubs.length}`);
  const r2ab = C.rebuild(candParts.lines, candParts.map['R2 Alternate Build']);
  check('P3 Child Rev 27: R2 Alternate Build rebuilt from candidate LIB contains meta/ regex', r2ab.includes('meta|qwen|google|anthropic'));
}

// ============================================================================
// PACKAGE 4: BUG-45270-3 / WALL-14265 5c (pkgRCD LIB[1477] keystone link ID sync)
// ============================================================================
console.log('=== Package 4: BUG-45270-3 (pkgRCD LIB[1477] keystone card sync) ===');
{
  const evalRCD = (libLines, mapObj) => {
    // Extract Gate Record's rebuilt source up to the end of pkgRCD or extract standalone rcFix with mocks
    const src = C.rebuild(libLines, mapObj['Gate Record']);
    const cutStart = src.indexOf('const __RL=');
    const cutRCD = src.indexOf('const rcFix=(');
    const cutEnd = src.indexOf('return {rcLines', cutRCD); // find end of rcFix IIFE
    // Find exact `})()` closing rcFix by counting lines around LIB[1477..1478]
    const sStart = src.indexOf('const rcFix=(()=>{');
    const sEnd = src.indexOf('})();', src.indexOf('// 6.4e-6:')) + 5;
    const rlEnd = src.indexOf('const rcLines=') > 0 ? src.indexOf('const rcLines=') : src.indexOf('function rcLines');
    // Actually Gate Record already defines __RL, psGrades, ri5Key2024, ri6Col2024 before rcFix! Let's find boundaries cleanly:
    const helpersIdx = src.indexOf('const __RL=');
    const rcdFull = src.slice(helpersIdx, sEnd);
    return rcdFull;
  };
  const grCand = C.rebuild(candParts.lines, candParts.map['Gate Record']);
  const grBase = C.rebuild(baseParts.lines, baseParts.map['Gate Record']);
  const buildRcFixHarness = (grSrc, libParts) => {
    const preFn = grSrc.slice(0, grSrc.indexOf('function sbApply2024('));
    const oneNrmLine = libParts.lines[1403].slice(libParts.lines[1403].indexOf('const one='));
    const buildLine = libParts.lines[1451];
    const rcdBlock = libParts.lines.slice(1469, 1478).join('\n');
    const runner = vm.runInNewContext(
      `(function(){
        ${preFn}
        return function(rawText, initMap){
          const text = cureJText(rawText, true);
          const lines = text.split('\\n');
          ${oneNrmLine}
          const map = new Map(initMap);
          ${buildLine}
          ${rcdBlock}
          return build(map);
        };
      })()`,
      { console }
    );
    return runner;
  };
  const rcFixCand = buildRcFixHarness(grCand, candParts);
  const rcFixBase = buildRcFixHarness(grBase, baseParts);

  // Load Run 45270 grok 1334 from debate_judgments.json AND raw text
  const jdg45270 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/run_45270/debate_judgments.json'), 'utf8'));
  const grokDb = jdg45270.find(x => /grok/i.test(x.judge_seat || ''));
  const grokRawStr = String(grokDb.verdict_raw);
  const grokJsonObj = JSON.parse(grokRawStr.slice(0, grokRawStr.indexOf('\n[AUDIT')));
  const grokPreRcd = String(grokJsonObj.reasoning).replace(/\r\n/g, '\n');
  // Note: in Run 45270, S5/S7/S25 had already moved D2 vs C5, D6 vs C4 -> UNDERDETERMINED and KEYSTONE: D6 -> STANDS
  // Test LIB[1477] pkgRCD directly on rawGrokBefore (before those send-backs) + map of S5/S7/S25 changes:
  const rawGrokBefore = grokPreRcd
    .replace(/^(D2 vs C5 [^\n]*?): UNDERDETERMINED/m, '$1: DEFENDER LINK BROKEN')
    .replace(/^(D6 vs C4 [^\n]*?): UNDERDETERMINED/m, '$1: DEFENDER LINK BROKEN')
    .replace(/^KEYSTONE: D6 -- STANDS[^\n]*/m, 'KEYSTONE: D6 -- BROKEN -- D6, Christ had a biological father, is broken.');
  const changesGrok = new Map();
  for (const ln of grokPreRcd.split('\n')) {
    if (ln.startsWith('D2 vs C5 ')) changesGrok.set(ln.replace(': UNDERDETERMINED', ': DEFENDER LINK BROKEN'), { sid: 'S5', to: ln, over: [] });
    if (ln.startsWith('D6 vs C4 ')) changesGrok.set(ln.replace(': UNDERDETERMINED', ': DEFENDER LINK BROKEN'), { sid: 'S7', to: ln, over: [] });
    if (ln.startsWith('KEYSTONE: D6 -- STANDS')) changesGrok.set('KEYSTONE: D6 -- BROKEN -- D6, Christ had a biological father, is broken.', { sid: 'S25', to: ln, over: [] });
  }
  const fixedBase = rcFixBase(rawGrokBefore, changesGrok);
  const fixedCand = rcFixCand(rawGrokBefore, changesGrok);
  check('P4 Baseline repro (Run 45270 grok 1334): live missed RULING -- D6 -- BROKEN',
    fixedBase.includes('RULING -- D6 -- BROKEN') && fixedBase.includes('; so KEYSTONE BROKEN.'));
  check('P4 Replay (Run 45270 grok 1334): rev43 flips RULING -- D6 -- BROKEN -> STANDS and syncs APPLIED',
    !fixedCand.includes('RULING -- D6 -- BROKEN') &&
    fixedCand.includes('RULING -- D6 -- STANDS (derived by the engine from KEYSTONE D6 STANDS after') &&
    fixedCand.includes('; so STANDS.') &&
    !fixedCand.includes('; so KEYSTONE BROKEN.'),
    fixedCand.slice(fixedCand.indexOf('RULING -- D6'), fixedCand.indexOf('RULING -- D6') + 350));

  // Positive control: RULING -- LINK D6 -- BROKEN
  const linkD6 = rawGrokBefore.replace('RULING -- D6 -- BROKEN', 'RULING -- LINK D6 -- BROKEN');
  const fixedLinkD6 = rcFixCand(linkD6, changesGrok);
  check('P4 Positive control: RULING -- LINK D6 -- BROKEN -> STANDS', fixedLinkD6.includes('RULING -- LINK D6 -- STANDS (derived by the engine'));

  // Negative controls: RULING -- D3 -- BROKEN stays untouched; RULING -- Defender Premise 6 -- BROKEN stays untouched; if KEYSTONE stays BROKEN, D6 stays BROKEN
  const withD3 = grokPreRcd + '\nRULING -- D3 -- BROKEN\nCLAIM: test\nNAMED BY: NONE\nRULE: Commitment 3\nAPPLIED: so BROKEN.';
  const fixedD3 = rcFixCand(rawGrokBefore.replace('RULING -- D6 -- BROKEN', 'RULING -- D3 -- BROKEN'), changesGrok);
  check('P4 Negative 1: non-keystone RULING -- D3 -- BROKEN untouched', fixedD3.includes('RULING -- D3 -- BROKEN'));
  const premRaw = rawGrokBefore.replace('RULING -- D6 -- BROKEN', 'RULING -- Defender Premise 6 -- BROKEN');
  check('P4 Negative 2: Premise 6 untouched', rcFixCand(premRaw, changesGrok).includes('RULING -- Defender Premise 6 -- BROKEN'));
  const chBroken = new Map([...changesGrok].filter(([, v]) => v.sid !== 'S25'));
  check('P4 Negative 3: when KEYSTONE stays BROKEN, RULING -- D6 -- BROKEN untouched', rcFixCand(rawGrokBefore, chBroken).includes('RULING -- D6 -- BROKEN'));
}

// ============================================================================
// PACKAGE 5: BUG-45270-4 (L2C ### ANSWER: blockAt + Build Save Body L150)
// ============================================================================
console.log('=== Package 5: BUG-45270-4 (L2C binding + Build Save Body) ===');
{
  const REFP = new Function(C.rebuild(candParts.lines, candParts.map['REFP']) + '\nreturn REFP;')();
  const mkL2C = (parts, key) => new Function('$', '__RF', "const REFP=new Proxy({},{get:(o,k)=>{const r=__RF();const x=r[k];return typeof x==='function'?x.bind(r):x;}});\n" + C.rebuild(parts.lines, parts.map[key]) + '\nreturn L2C;')(() => ({ all: () => [] }), () => REFP);
  const l2ScanBase = mkL2C(baseParts, 'L2C Citation Scan');
  const l2ScanCand = mkL2C(candParts, 'L2C Citation Scan');
  const l2ExtCand = mkL2C(candParts, 'L2C Extract');

  const d3 = readText('inputs/run_45270/D3_engine_r3.txt');
  const c2 = readText('inputs/run_45270/C2_claude_r2.txt');
  const baseTagsD3 = l2ScanBase.tags([['DEFENDER', 'CR3', d3]]);
  const candTagsD3 = l2ScanCand.tags([['DEFENDER', 'CR3', d3]]);
  const baseG5547 = baseTagsD3.find(t => (t.words || []).some(w => w.w === 'G5547') && (t.verses || []).includes('Acts 10:37'));
  const candG5547 = candTagsD3.find(t => (t.words || []).some(w => w.w === 'G5547') && (t.verses || []).includes('Acts 10:37'));

  check('P5 Baseline repro (Run 45270 CR3 G5547): live dropped Matthew 1:18 from G5547',
    baseG5547 && !baseG5547.verses.includes('Matthew 1:18'), JSON.stringify(baseG5547 && baseG5547.verses));
  check('P5 Replay (Run 45270 CR3 G5547): rev43 binds Matthew 1:18 inside ### ANSWER: Acts 10:38 -- D4 --',
    candG5547 && candG5547.verses.includes('Matthew 1:18') && candG5547.verses.includes('Acts 10:38'),
    JSON.stringify(candG5547 && candG5547.verses));

  // Verify L2C Extract (LIB[126]) parity as well
  const extG5547 = l2ExtCand.tags([['DEFENDER', 'CR3', d3]]).find(t => (t.words || []).some(w => w.w === 'G5547') && (t.verses || []).includes('Acts 10:37'));
  check('P5 L2C Extract (LIB[126]) parity: also binds Matthew 1:18 to CR3 G5547', extG5547 && extG5547.verses.includes('Matthew 1:18'));

  // Negative control: `### ANSWERS UNDER D4` heading must NOT merge adjacent distinct ANSWER blocks
  const d4 = readText('inputs/run_45270/D4_defender_r4.txt');
  const d4TagsBase = l2ScanBase.tags([['DEFENDER', 'CR4', d4]]);
  const d4TagsCand = l2ScanCand.tags([['DEFENDER', 'CR4', d4]]);
  check('P5 Negative control: ### ANSWERS UNDER D4 does NOT merge separate ANSWER blocks',
    JSON.stringify(d4TagsBase.map(t => t.verses)) === JSON.stringify(d4TagsCand.map(t => t.verses)));

  // Negative control: unrelated `### SECTION ONE` paragraph break does NOT bind across blank lines
  const negDoc = '### SECTION ONE\n[L1] Matthew 1:18 "Jesus Christ"\n\nSome other point\n\n[L2] ginosko (G1097) "know"';
  const negTags = l2ScanCand.tags([['DEFENDER', 'CR3', negDoc]]);
  check('P5 Negative control: non-ANSWER ### heading stays paragraph-split',
    negTags.length === 1 && !negTags[0].verses.includes('Matthew 1:18'), JSON.stringify(negTags));

  // Build Save Body L150 truncation lifted (test full Build Save Body code L150 expression on 18 NOT COUNTED tags)
  const bsbBase = getNodeCode(baseWf, 'Build Save Body');
  const bsbCand = getNodeCode(candWf, 'Build Save Body');
  new vm.Script(`(function(){ ${bsbCand} })()`, { filename: 'Build Save Body (rev43)' });
  const runL2RV = (bsbCode, tags) => {
    const m = bsbCode.match(/const __L2RV=\(\(\)=>\{([\s\S]*?)\}\)\(\);/);
    return vm.runInNewContext(`(function(){ function $(n){if(n==='Quote Report')return {first:()=>({json:{l2:{tags}}})};return {isExecuted:false,first:()=>({json:{}})};} ${m[1]} })()`, { tags });
  };
  const mock18 = Array.from({ length: 18 }, (_, i) => ({
    round: 'CR' + ((i % 4) + 1), status: 'NOT COUNTED', verses: ['Matthew 1:' + (i + 1)],
    words: [{ w: 'G' + (1000 + i), ok: false }]
  }));
  const rvBase = runL2RV(bsbBase, mock18)[0];
  const rvCand = runL2RV(bsbCand, mock18)[0];
  check('P5 Build Save Body L150: live truncates 18 NOT COUNTED at 12 (hides G1012..G1017), rev43 prints all 18',
    !rvBase.includes('G1017') && rvBase.includes('G1011') && rvCand.includes('G1017') && rvCand.includes('G1000'));
}

// ============================================================================
// PACKAGE 6: BUG-45270-5 (S23 pkgACX log label + E-GATE B7 multi-verse)
// ============================================================================
console.log('=== Package 6: BUG-45270-5 (pkgACX label + E-GATE B7 multi-verse) ===');
{
  // 6a. LIB[2788] log label check
  const lblExpr = candParts.lines[2788].slice(candParts.lines[2788].indexOf('(__ec?'), candParts.lines[2788].indexOf(":'')+''") > 0 ? candParts.lines[2788].indexOf(":'')") : candParts.lines[2788].indexOf(")'")+1);
  // Extract exact ternary by running the LIB[2788] ternary expression in VM
  const acxTernary = candParts.lines[2788].match(/\(__ec\?\([\s\S]*?\):''\)/)[0].slice(1, -1);
  const evalLbl = (it) => vm.runInNewContext(acxTernary, { it, B7: { LIVE: true }, __ec: { status: 'UNCURED', why: 'reason' } });
  check('P6 S23 pkgACX log label: shows CURE (ASSUMPTION ENFORCED, pkgACX) when it.acx set',
    evalLbl({ rule: 'E-ASSUME', acx: { side: 'DEFENDER', n: 3 } }).includes('| CURE (ASSUMPTION ENFORCED, pkgACX): UNCURED'));
  check('P6 S23 Negative control: pure trial item without acx/imp/b7/ksc/etc. still shows record-only until promoted',
    evalLbl({ rule: 'E-PREM' }).includes('| CURE (record-only until promoted): UNCURED'));

  // 6b. __b7R (LIB[2946]) & B7.diff (LIB[2508]) & Gate Record (LIB[1831]) multi-verse checks
  const b7RFn = vm.runInNewContext(`(function(){ const $ = ()=>null; ${candParts.lines[2946]}\n return __b7R; })()`);
  const msg2 = b7RFn({ b7: { side: 'CHALLENGER', n: 3, refs: ['haggai 1:1', 'haggai 2:23'], verses: 'Haggai 1:1, Haggai 2:23', entry: 'prem 3 entry' } });
  const msg1 = b7RFn({ b7: { side: 'CHALLENGER', n: 3, refs: ['haggai 1:1'], verses: 'Haggai 1:1', entry: 'prem 3 entry' } });
  check('P6 __b7R multi-verse prompt asks for every ANSWER CHECK line on Haggai 1:1, Haggai 2:23',
    msg2.includes('every ANSWER CHECK line on Haggai 1:1, Haggai 2:23 (one CHANGE TO line per verse; leaving any verse at MEETS leaves the self-contradiction uncured)'));
  check('P6 __b7R single-verse control keeps "that ANSWER CHECK line"',
    msg1.includes('CHANGE TO that ANSWER CHECK line') && !msg1.includes('every ANSWER CHECK line'));

  // B7.diff (LIB[2508]) direct VM multi-verse + single-verse test
  const b7Code = candParts.lines.slice(2491, 2509).join('\n');
  const B7cand = vm.runInNewContext(`(function(){ const wnOff390 = s => s; const $ = () => ({ isExecuted: false }); ${b7Code}\n return B7; })()`);
  const t0Single = 'CONCEDED LINKS: 0 -- none\nANSWER CHECK: Haggai 1:1 -- [CR4] -- MEANS: "governor" -- ANSWER: "office" -- MEETS -- ok\nANSWER CHECK: Haggai 2:23 -- [CR4] -- MEANS: "signet" -- ANSWER: "seal" -- MEETS -- ok';
  const t1Two = 'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED on Haggai 1:1 and Haggai 2:23\nANSWER CHECK: Haggai 1:1 -- [CR4] -- MEANS: "governor" -- ANSWER: "office" -- MEETS -- ok\nANSWER CHECK: Haggai 2:23 -- [CR4] -- MEANS: "signet" -- ANSWER: "seal" -- MEETS -- ok';
  const t1One = 'CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED on Haggai 1:1\nANSWER CHECK: Haggai 1:1 -- [CR4] -- MEANS: "governor" -- ANSWER: "office" -- MEETS -- ok\nANSWER CHECK: Haggai 2:23 -- [CR4] -- MEANS: "signet" -- ANSWER: "seal" -- MEETS -- ok';
  const dTwo = B7cand.diff(t0Single, t1Two, {});
  const dOne = B7cand.diff(t0Single, t1One, {});
  check('P6 B7.diff (LIB[2508]) multi-verse prompt asks for every ANSWER CHECK line (one per verse)',
    dTwo.length === 1 && dTwo[0].why.includes('CHANGE TO every ANSWER CHECK line on Haggai 1:1, Haggai 2:23 (one line per verse; leaving any verse at MEETS leaves the self-contradiction uncured)'));
  check('P6 B7.diff (LIB[2508]) single-verse control keeps "the ANSWER CHECK line"',
    dOne.length === 1 && dOne[0].why.includes('CHANGE TO the ANSWER CHECK line graded MISSES or FAILS') && !dOne[0].why.includes('(one line per verse;'));

  // Gate Record B7 remaining verse rejection (LIB[1831])
  const gateSnippet = candParts.lines[1831].match(/else if\(x\.b7\)\{[\s\S]*?\}(?=\r?\n|$)/)[0].replace(/^else\s+/, '');
  const runGateB7 = (stillHas, remVerses) => {
    const aObj = { ans: 'CHANGE', to: 'ANSWER CHECK: Haggai 2:23 -- [CR4] -- MISSES', why: 'changed' };
    const ctx = {
      x: { gid: 'G1', key: 'E-B7|C|3', b7: { side: 'CHALLENGER', n: 3, refs: ['haggai 1:1', 'haggai 2:23'], verses: 'Haggai 1:1, Haggai 2:23' } },
      a: aObj,
      A: { G1: aObj },
      applied: new Set(['G1']),
      supBy: new Map(),
      B7: { cure: () => ({ status: 'CURED', why: 'the CHANGE TO grades the answer MISSES' }) },
      gateStands2024: () => true,
      R2: { T1: '', items: stillHas ? [{ key: 'E-B7|C|3', b7: { verses: remVerses } }] : [] },
      now: stillHas ? new Set(['E-B7|C|3']) : new Set(),
      cured: null,
      why: '',
    };
    vm.runInNewContext(gateSnippet, ctx);
    return ctx;
  };
  const gPartial = runGateB7(true, 'Haggai 1:1');
  const gFull = runGateB7(false, '');
  check('P6 Gate Record B7 partial cure fails and names remaining uncleared verse (Haggai 1:1)',
    gPartial.cured === false && gPartial.why.includes('still at MEETS on: Haggai 1:1'), gPartial.why);
  check('P6 Gate Record B7 full cure succeeds when all verses cleared', gFull.cured === true, gFull.why);
}

// ============================================================================
// PACKAGE 7: BUG-45270-6 / WALL-14265 2a, 5b (Citation Scan [L2] carryover)
// ============================================================================
console.log('=== Package 7: BUG-45270-6 (Citation Scan [L2] header carryover) ===');
{
  const csBaseCode = getNodeCode(baseWf, 'Citation Scan');
  const csCandCode = getNodeCode(candWf, 'Citation Scan');
  new vm.Script(`(async function(){ ${csCandCode} })()`, { filename: 'Citation Scan (rev43)' });

  function runCS(code, F) {
    const fn = new Function('$', '$input', code);
    const res = fn(nm => nm === 'Shared Library' ? { params: { jsCode: candLibRaw } } : { isExecuted: nm !== 'Regrade Load', first: () => ({ json: F }), all: () => [] }, { first: () => ({ json: {} }), all: () => [] });
    return res[0].json.items || [];
  }

  const f45270 = {
    cr1: readText('inputs/run_45270/D1_engine_r1.txt'), gr1: readText('inputs/run_45270/C1_claude_r1.txt'),
    cr2: readText('inputs/run_45270/D2_engine_r2.txt'), gr2: readText('inputs/run_45270/C2_claude_r2.txt'),
    cr3: readText('inputs/run_45270/D3_engine_r3.txt'), dr3: readText('inputs/run_45270/C3_challenger_r3.txt'),
    cr4: readText('inputs/run_45270/D4_defender_r4.txt'), dr4: readText('inputs/run_45270/C4_challenger_r4.txt'),
    synthesis: '',
  };
  const f45137 = {
    cr1: readText('inputs/run_45137/D1_engine_r1.txt'), gr1: readText('inputs/run_45137/C1_claude_r1.txt'),
    cr2: readText('inputs/run_45137/D2_engine_r2.txt'), gr2: readText('inputs/run_45137/C2_claude_r2.txt'),
    cr3: readText('inputs/run_45137/D3_engine_r3.txt'), dr3: readText('inputs/run_45137/C3_challenger_r3.txt'),
    cr4: readText('inputs/run_45137/D4_defender_r4.txt'), dr4: readText('inputs/run_45137/C4_challenger_r4.txt'),
    synthesis: '',
  };
  const f45081 = {
    cr1: readText('inputs/run_45081/def_r1_grok.txt'), gr1: readText('inputs/run_45081/chal_r1_spark.txt'),
    cr2: readText('inputs/run_45081/def_r2_grok.txt'), gr2: readText('inputs/run_45081/chal_r2_spark.txt'),
    cr3: readText('inputs/run_45081/def_r3_grok.txt'), dr3: readText('inputs/run_45081/chal_r3_spark.txt'),
    cr4: readText('inputs/run_45081/def_r4_grok.txt'), dr4: readText('inputs/run_45081/chal_r4_spark.txt'),
    synthesis: '',
  };

  const b45270 = runCS(csBaseCode, f45270);
  const c45270 = runCS(csCandCode, f45270);
  const hasLassBase = b45270.some(x => x.round === 'R2' && x.side === 'CHALLENGER' && x.ref === 'Isaiah 7:14' && /a lass/i.test(x.quote));
  const hasLassCand = c45270.some(x => x.round === 'R2' && x.side === 'CHALLENGER' && x.ref === 'Isaiah 7:14' && /a lass/i.test(x.quote));
  const hasRealIsaCand = c45270.some(x => x.round === 'R2' && x.side === 'CHALLENGER' && x.ref === 'Isaiah 7:14' && /Therefore the Lord himself shall give you a sign/i.test(x.quote));
  check('P7 Baseline repro (Run 45270): live hits false CHALLENGER R2 Isaiah 7:14 "a lass..."', hasLassBase);
  check('P7 Replay (Run 45270): rev43 eliminates all 9 [L2] bullet glosses including "a lass..." while preserving real Isaiah 7:14 KJV quotes',
    b45270.length === 1008 && c45270.length === 999 && !hasLassCand && hasRealIsaCand);

  const b45137 = runCS(csBaseCode, f45137);
  const c45137 = runCS(csCandCode, f45137);
  const b45081 = runCS(csBaseCode, f45081);
  const c45081 = runCS(csCandCode, f45081);
  check('P7 Replay (Run 45137): 0 regressions (655 === 655)', b45137.length === 655 && c45137.length === 655);
  check('P7 Replay (Run 45081): 0 regressions (591 === 591)', b45081.length === 591 && c45081.length === 591);

  // Unit controls (positive + negative)
  const fUnit = {
    cr1: [
      '[L2] The Hebrew words, as the sheet gives them:',
      '- H5959 almah, Isaiah 7:14: "a lass (as veiled or private); damsel, maid, virgin."',
      '  "a young woman married or not" (Genesis 24:16)',
      '[L1] Isaiah 7:14: "Behold, a virgin shall conceive, and bear a son."',
      '',
      '- Genesis 24:16: "neither had any man known her: and she went down to the well"',
    ].join('\n'),
    gr1: '', cr2: '', gr2: '', cr3: '', dr3: '', synthesis: '',
  };
  const uItems = runCS(csCandCode, fUnit);
  check('P7 Unit controls: skips bullet + indented continuation under [L2] header, preserves [L1] and post-blank-line quote',
    uItems.length === 2 && uItems[0].ref === 'Isaiah 7:14' && /Behold, a virgin/.test(uItems[0].quote) && uItems[1].ref === 'Genesis 24:16',
    JSON.stringify(uItems.map(x => ({ ref: x.ref, quote: x.quote }))));
}

// ============================================================================
// PACKAGE 8: WALL-14265 4a-4d (Init with Guards __ORACLE_R41 prompt checks)
// ============================================================================
console.log('=== Package 8: WALL-14265 4a-4d (Oracle Prompt Discipline) ===');
{
  const igBaseCode = getNodeCode(baseWf, 'Init with Guards');
  const igCandCode = getNodeCode(candWf, 'Init with Guards');
  new vm.Script(`(async function(){ ${igCandCode} })()`, { filename: 'Init with Guards (rev43)' });

  function runIG(code, defProf, chalProf) {
    const seats = {
      run_token: 'RT-IG', topic: 'Test topic', dpos: 'Position D', cpos: 'Position C',
      defender: { profile: defProf }, challenger: { profile: chalProf },
      sd: null,
    };
    const $ = (nm) => {
      if (nm === 'Shared Library') return { params: { jsCode: candLibRaw } };
      if (nm === 'Init Seats') return { first: () => ({ json: seats }) };
      if (nm === 'Resolve Seats') return { first: () => ({ json: {} }) };
      if (nm === 'Retrieve Held Conclusions') return { all: () => [] };
      throw new Error('Unexpected $(' + nm + ')');
    };
    const sandbox = {
      $,
      $execution: { customData: { set: () => {} } },
      gs: null,
    };
    // Build Retrieve Guards & Topic mock? Wait — check Init_with_Guards.js `R.gt`, `R.tt`, `R.gl`: Resolve Seats returns `gl`, `gt`, `tt`!
    const $2 = (nm) => nm === 'Resolve Seats' ? { first: () => ({ json: { gt: 'GUARD', tt: 'TOPIC', gl: [] } }) } : $(nm);
    return vm.runInNewContext(`(function(){ const $=__get$; ${code} })()`, { __get$: $2, $execution: { customData: { set: () => {} } } })[0].json;
  }

  const baseOrc = runIG(igBaseCode, 'oracle', 'plain');
  const candOrc = runIG(igCandCode, 'oracle', 'plain');
  const basePlain = runIG(igBaseCode, 'plain', 'scholar');
  const candPlain = runIG(igCandCode, 'plain', 'scholar');

  check('P8 Oracle receives 4a-4d rules in dsys',
    candOrc.dsys.includes('SOURCE, CONNECTIVE, BAR, AND GUARD DISCIPLINE.') &&
    candOrc.dsys.includes('Answer a clause naming a source ("of", ek) as a source from served rows before any title reading is laid.') &&
    candOrc.dsys.includes('Read a connective ("for", "therefore") first with the clauses it follows in its own verse; lay any reach to an earlier verse as [L4] with two lower layers shown.') &&
    candOrc.dsys.includes('Answer a bar pressed on a link with rows naming that bar and rows of the same book answering it, not a neighboring grant.') &&
    candOrc.dsys.includes("Where a served guard fixes a word's sense, do not quote a sense the guard rules out without setting the row that establishes the guard's sense in the same sentence."));
  check('P8 Plain challenger under (oracle def, scholar chal): csys delta == +0 chars', candOrc.csys === baseOrc.csys);
  check('P8 Plain debater / scholar / single judge: dsys, csys, and fref all +0 chars',
    candPlain.dsys === basePlain.dsys && candPlain.csys === basePlain.csys && candPlain.fref === basePlain.fref && candOrc.fref === baseOrc.fref);

  const iStart = candOrc.dsys.indexOf('SOURCE, CONNECTIVE');
  const iEnd = candOrc.dsys.indexOf('in the same sentence.', iStart) + 'in the same sentence.'.length;
  const delta = candOrc.dsys.slice(iStart, iEnd);
  const topicWords = /\b(?:mary|joseph|david|jechonias|coniah|zerubbabel|jesus|christ|virgin|signet|matthew|luke|isaiah|jeremiah|haggai|acts|romans|hebrews|galatians|exodus|genesis|psalms|corinthians)\b/i;
  check('P8 Ruling 383 topic neutrality: 0 topic words in added text', iStart > 0 && delta.length > 100 && !topicWords.test(delta), delta);
}

console.log(`\nREV43 VM SUMMARY: ${passed} PASSED, ${failed} FAILED (total assertions: ${passed + failed})`);
process.exit(failed > 0 ? 1 : 0);
