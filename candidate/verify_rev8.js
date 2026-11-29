#!/usr/bin/env node
'use strict';
/**
 * candidate/verify_rev8.js
 *
 * Independent verification & executable 4-run replay suite for REV8-V4A-KUNX:
 *   (A) Packaging, MD5/SHA-256 hashes, unpack V1..V5, verify_manual_pointers.py,
 *       ASK 445 revert parity back to live Rev 7 (04d665da / ff37b161), crlf=0 / em_dash=0.
 *   (B) Executable positive & negative controls for Fixes 8.1..8.5 across Main & Child MAP entries.
 *   (C) Full 4-run historical non-regression & rescue verification (43236, 43279, 43296, 43310).
 *
 * Strictly read-only on live snapshots, inputs/, n8n, and Supabase DB.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execFileSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const C = require(path.join(ROOT, 'tools', 'libcore'));
const { unpack } = require(path.join(ROOT, 'tools', 'unpack_lib'));

const BASE_MAIN = path.join(ROOT, 'live_snapshots', 'wf_main_rev7_readback.json');
const BASE_CHILD = path.join(ROOT, 'live_snapshots', 'wf_child_rev7_readback.json');
const PATCH_PATH = path.join(ROOT, 'candidate', 'patch_rev8.json');
const CAND_MAIN = path.join(ROOT, 'candidate', 'wf_main_rev8_candidate.json');
const CAND_CHILD = path.join(ROOT, 'candidate', 'wf_child_rev8_candidate.json');
const REVERT_PATH = path.join(ROOT, 'candidate', 'revert_rev8.json');

let passed = 0;
let failed = 0;
function check(id, desc, cond, detail = '') {
  const ok = !!cond;
  if (ok) passed++; else failed++;
  console.log((ok ? 'PASS ' : 'FAIL ') + '[' + id + '] ' + desc + (detail ? ' :: ' + detail : ''));
}

function md5hex(buf) {
  return crypto.createHash('md5').update(buf).digest('hex');
}

function mkDollar(map = {}) {
  return name => {
    if (name in map) {
      const v = map[name];
      const items = Array.isArray(v) ? v : [v];
      return {
        isExecuted: v !== null,
        first: () => ({ json: items[0] }),
        all: () => items.map(j => ({ json: j })),
        itemMatching: i => ({ json: items[i] }),
        params: {},
      };
    }
    return {
      isExecuted: false,
      first: () => ({ json: { bodies: [], judges: [], summary: [], sb_items: [], run_token: 'REPLAY', guard_texts: [], text: '' } }),
      all: () => [],
      itemMatching: () => ({ json: {} }),
      params: {},
    };
  };
}

const EXEC = { id: 'verify_rev8', customData: { set() {}, get() { return null; } } };

function harvestCitedFromRounds(roundsObj = {}, extraTexts = []) {
  const byKey = new Map();
  const rx = /\b((?:[1-3]\s)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?)\s+(\d{1,3}):(\d{1,3})(?:[-–—]\d{1,3})?\b[^\n"“]{0,60}?["“]([^"”\n]{4,500})["”]/g;
  for (const s of [...Object.values(roundsObj || {}), ...(extraTexts || [])]) {
    let m;
    const t = String(s || '').replace(/\\n/g, '\n').replace(/\\"/g, '"');
    rx.lastIndex = 0;
    while ((m = rx.exec(t))) {
      const book = m[1].replace(/\s+/g, ' ').trim();
      const ch = +m[2], vs = +m[3], q = m[4].trim();
      const k = `${book}|${ch}|${vs}`;
      const prev = byKey.get(k);
      if (!prev) byKey.set(k, { book, chapter: ch, verse: vs, text: q });
      else if (!prev.text.includes(q)) prev.text += ' ... ' + q;
    }
  }
  return [...byKey.values()];
}

function compileMapEntry(sl, mapKey, exportExpr, stopNeedleRegex = null, dm = {}, inputItems = [{}]) {
  const rawSrc = C.rebuild(sl.lines, sl.map[mapKey]);
  const lines = rawSrc.split('\n');
  let replaced = false;
  if (stopNeedleRegex) {
    for (let i = lines.length - 1; i >= 0; i--) {
      if (stopNeedleRegex.test(lines[i])) {
        lines.splice(i, 0, `return (${exportExpr});`);
        replaced = true;
        break;
      }
    }
    if (!replaced) throw new Error('Could not find needle ' + stopNeedleRegex + ' in ' + mapKey);
  } else {
    lines.push(`return (${exportExpr});`);
  }
  return new Function('$', '$input', '$execution', lines.join('\n'))(
    mkDollar(dm),
    { first: () => ({ json: inputItems[0] || {} }), all: () => inputItems.map(j => ({ json: j })) },
    EXEC
  );
}

function compileCure(sl, mapKey, R = {}, extraTexts = []) {
  const dm = {
    'Panel Cure Normalize 1': [], 'Panel Cure Normalize 2': [], 'Panel Cure Normalize 3': [],
    'Panel Cure Check': null, 'Panel Payloads': { bodies: [], summary: [], judges: [] },
    'Cited Verses': harvestCitedFromRounds(R, extraTexts), 'L2 Words': [], 'L2 Lexicon': [],
    'Final Output': { cr1: R.CR1 || '', cr2: R.CR2 || '', cr3: R.CR3 || '', cr4: R.CR4 || '', gr1: R.DR1 || '', gr2: R.DR2 || '', dr3: R.DR3 || '', dr4: R.DR4 || '' },
    'Build Synthesis': { text: '' },
  };
  return compileMapEntry(
    sl,
    mapKey,
    `{ cureLines, cureVerdicts, cureRecompute: typeof cureRecompute!=='undefined'?cureRecompute:null, cureUnwrap, __RL: typeof __RL!=='undefined'?__RL:null }`,
    /^return \[\{json:\{\.\.\.PP,bodies,summary,alt_needed,enforcer_log\}\}\];|^return \$input\.all\(\)\.map\(|^if\(!c \|\| !r/,
    dm
  );
}

async function runSbNode(sl, mapKey, batch, replyText, bodies, R = {}, acx = null) {
  const src = C.rebuild(sl.lines, sl.map[mapKey]);
  const input = replyText == null ? [{ error: { message: 'no reply' } }] : [{ choices: [{ message: { content: replyText } }] }];
  const cited = harvestCitedFromRounds(R, [replyText || '', ...(bodies || [])]);
  const map = {
    'Send Back Build': [batch],
    'R2 Alt Send Back Build': [batch],
    'Panel Cure Check': { bodies: bodies || [], summary: [], run_token: batch.run_token || 'REPLAY' },
    'R2 Alternate Cure Normalize': [{ bodies: bodies || [], summary: [], run_token: batch.run_token || 'REPLAY' }],
    'Panel Cure Normalize 1': [{ cure: { rounds: R || {} } }],
    'Assume Check Record': acx ? { acx } : null,
    'Cited Verses': cited, 'L2 Words': [], 'L2 Lexicon': [],
    'Judge Enforcer Record': { je_rows: [] },
  };
  return (await new Function('$', '$input', '$execution', 'return (async()=>{\n' + src + '\n})();')(
    mkDollar(map),
    { first: () => ({ json: input[0] }), all: () => input.map(j => ({ json: j })) },
    EXEC
  ))[0].json;
}

function compileGateHelpers(sl, mapKey) {
  const raw = C.rebuild(sl.lines, sl.map[mapKey]);
  const cut = raw.indexOf('\nconst skip=(why');
  const altCut = raw.indexOf('\nconst PASS=dlu523RR(');
  const idx = cut >= 0 ? cut : altCut;
  if (idx < 0) throw new Error('Could not find cut point in ' + mapKey);
  const head = raw.slice(0, idx) + '\nreturn { kunxLines, unxaCheck, unxaL1, lbBlockText, lbFoot, gateRead2024: typeof gateRead2024!=="undefined"?gateRead2024:null, gateItems2024: typeof gateItems2024!=="undefined"?gateItems2024:null, sbApply2024: typeof sbApply2024!=="undefined"?sbApply2024:null, UND: typeof UND!=="undefined"?UND:null, unxaL1s: typeof unxaL1s!=="undefined"?unxaL1s:null };';
  return new Function('$', '$input', '$execution', head)(mkDollar({}), { first: () => ({ json: {} }), all: () => [{}] }, EXEC);
}

function loadRounds(run) {
  const dir = path.join(ROOT, 'inputs', `audit_${run}`);
  if (run === '43236') {
    const c = i => fs.readFileSync(path.join(dir, `c${i}.md`), 'utf8');
    const d = i => fs.readFileSync(path.join(dir, `d${i}.md`), 'utf8');
    return { CR1: d(1), CR2: d(2), CR3: d(3), CR4: d(4), DR1: c(1), DR2: c(2), DR3: c(3), DR4: c(4) };
  }
  if (run === '43279') {
    const fsL = fs.readdirSync(dir);
    return {
      CR1: fs.readFileSync(path.join(dir, fsL.find(f => f.startsWith('round_01_defender_'))), 'utf8'),
      CR2: fs.readFileSync(path.join(dir, fsL.find(f => f.startsWith('round_02_defender_'))), 'utf8'),
      CR3: fs.readFileSync(path.join(dir, fsL.find(f => f.startsWith('round_03_defender_'))), 'utf8'),
      CR4: fs.readFileSync(path.join(dir, fsL.find(f => f.startsWith('round_04_defender_'))), 'utf8'),
      DR1: fs.readFileSync(path.join(dir, fsL.find(f => f.startsWith('round_01_challenger_'))), 'utf8'),
      DR2: fs.readFileSync(path.join(dir, fsL.find(f => f.startsWith('round_02_challenger_'))), 'utf8'),
      DR3: fs.readFileSync(path.join(dir, fsL.find(f => f.startsWith('round_03_challenger_'))), 'utf8'),
      DR4: fs.readFileSync(path.join(dir, fsL.find(f => f.startsWith('round_04_challenger_'))), 'utf8'),
    };
  }
  if (run === '43296') {
    const e96 = JSON.parse(fs.readFileSync(path.join(dir, 'enforcer_log.json'), 'utf8'));
    const t = e96.find(r => r.id === 56518).prompt_sent;
    const tags = ['CR1', 'CR2', 'CR3', 'CR4', 'DR1', 'DR2', 'DR3', 'DR4'];
    const pos = tags.map(k => {
      const m = t.match(new RegExp(`===\\s*\\[${k}(?:\\s*--[^\\]]*)?\\]\\s*===`));
      return { k, i: m ? m.index + m[0].length : -1, start: m ? m.index : -1 };
    }).sort((a, b) => a.start - b.start);
    const R = {};
    pos.forEach((p, idx) => {
      const end = idx + 1 < pos.length ? pos[idx + 1].start : t.indexOf('\n\nTASK:', p.i);
      R[p.k] = t.slice(p.i, end > p.i ? end : t.length).trim();
    });
    return R;
  }
  const cr = [1, 2, 3, 4].map(i => fs.readFileSync(path.join(dir, `round_0${i}_defender_cr${i}.md`), 'utf8'));
  const dr = [1, 2, 3, 4].map(i => fs.readFileSync(path.join(dir, `round_0${i}_challenger_cr${i}.md`), 'utf8'));
  return { CR1: cr[0], CR2: cr[1], CR3: cr[2], CR4: cr[3], DR1: dr[0], DR2: dr[1], DR3: dr[2], DR4: dr[3] };
}

function extractBodyText(raw) {
  const noAud = String(raw || '').split('\n[AUDIT')[0].trim();
  if (/^\s*\{/.test(noAud)) {
    try {
      const p = JSON.parse(noAud);
      const q = p.payload || p;
      const body = q.verdict_raw || q.reasoning || '';
      return String(body).replace(/\\n/g, '\n').replace(/\\"/g, '"').split('\n').filter(l => !/^\[(?:AUDIT|EXTRACTOR)\b/.test(l)).join('\n');
    } catch (e) {}
  }
  return String(raw || '').replace(/\\n/g, '\n').replace(/\\"/g, '"').split('\n').filter(l => !/^\[(?:AUDIT|EXTRACTOR)\b/.test(l)).join('\n');
}

async function main() {
  const baseMainRaw = fs.readFileSync(BASE_MAIN, 'utf8');
  const baseChildRaw = fs.readFileSync(BASE_CHILD, 'utf8');
  const candMainRaw = fs.readFileSync(CAND_MAIN, 'utf8');
  const candChildRaw = fs.readFileSync(CAND_CHILD, 'utf8');
  const patchRaw = fs.readFileSync(PATCH_PATH, 'utf8');
  const revRaw = fs.readFileSync(REVERT_PATH, 'utf8');

  const hashes = {};
  for (const [k, p, raw] of [
    ['patch_rev8.json', PATCH_PATH, patchRaw],
    ['wf_main_rev8_candidate.json', CAND_MAIN, candMainRaw],
    ['wf_child_rev8_candidate.json', CAND_CHILD, candChildRaw],
    ['revert_rev8.json', REVERT_PATH, revRaw],
  ]) {
    hashes[k] = { bytes: Buffer.byteLength(raw, 'utf8'), md5: md5hex(raw), sha256: C.sha256hex(raw) };
  }
  console.log('Artifact hashes:', JSON.stringify(hashes, null, 2));

  // === A. PACKAGING, INTEGRITY, HYGIENE & ASK 445 REVERT PARITY ===
  const upMain = unpack(CAND_MAIN, path.join(ROOT, 'scratch_tmp', 'rev8_build', 'verify_unpack_main'));
  const upChild = unpack(CAND_CHILD, path.join(ROOT, 'scratch_tmp', 'rev8_build', 'verify_unpack_child'), { libFrom: CAND_MAIN });
  check('A1-unpack-main', 'unpack_lib V1..V5 pass on wf_main_rev8_candidate.json (3946 lines, 82 MAP)',
    upMain.report.ok && upMain.report.lib_lines === 3946 && Object.keys(upMain.report.map_entries).length === 82,
    `sha16=${upMain.report.lib_sha16} mapSha=${upMain.report.map_sha16_engine}`);
  check('A2-unpack-child', 'unpack_lib V4b/V5 pass on wf_child_rev8_candidate.json with --lib Main',
    upChild.report.ok && upChild.report.stub_nodes === 16,
    `stubs=${upChild.report.stub_nodes}`);

  const ptrOut = JSON.parse(execFileSync('python', [
    path.join(ROOT, 'tools', 'verify_manual_pointers.py'),
    '--opdoc', path.join(ROOT, 'inputs', 'operational_doc_v148.md'),
    '--manual-dir', path.join(ROOT, 'inputs', 'manual_all_v341'),
    '--main-wf', CAND_MAIN,
  ], { encoding: 'utf8' }));
  check('A3-pointers', 'verify_manual_pointers.py passes with 0 findings and valid library integrity',
    ptrOut.ok && ptrOut.pointer_findings_count === 0 && ptrOut.library_integrity.ok,
    `sha=${ptrOut.library_integrity.computed_lib_sha}`);

  const hygieneOk = ![candMainRaw, candChildRaw, revRaw].some(s => /\r|\u2014/.test(s));
  check('A4-hygiene', 'Zero CR and zero raw UTF-8 em-dash across candidate & revert JSONs', hygieneOk);

  const baseMainObj = C.loadWorkflow(baseMainRaw);
  const baseChildObj = C.loadWorkflow(baseChildRaw);
  const candMainObj = C.loadWorkflow(candMainRaw);
  const candChildObj = C.loadWorkflow(candChildRaw);
  const revObj = JSON.parse(revRaw);

  // Simulate ASK 445 revert onto loaded candMainObj
  const revertedMainWf = JSON.parse(JSON.stringify(candMainObj.wf));
  for (const rn of revObj.main.nodes) {
    const n = revertedMainWf.nodes.find(x => x.name === rn.node);
    if (C.sha256hex(n.parameters.jsCode) !== rn.cand_sha256) throw new Error('cand_sha256 mismatch on ' + rn.node);
    n.parameters.jsCode = rn.base_jsCode;
  }
  const revertMainExact = JSON.stringify(revertedMainWf) === JSON.stringify(baseMainObj.wf);
  const childUnchangedExact = JSON.stringify(candChildObj.wf) === JSON.stringify(baseChildObj.wf);
  check('A5-revert-parity', 'ASK 445 revert restores 100% byte-identical Rev 7 Main (04d665da) and Child (ff37b161) matches Rev 7 Child',
    revertMainExact && childUnchangedExact && revObj.main.nodes.length === 1 && revObj.child.nodes.length === 0,
    `mainRestored=${revertMainExact} childUnchanged=${childUnchangedExact}`);

  const slRev7 = C.splitLib(baseMainObj.wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);
  const slRev8 = C.splitLib(candMainObj.wf.nodes.find(n => n.name === 'Shared Library').parameters.jsCode);

  const R43236 = loadRounds('43236');
  const R43279 = loadRounds('43279');
  const R43296 = loadRounds('43296');
  const R43310 = loadRounds('43310');

  // === B. POSITIVE & NEGATIVE CONTROLS FOR FIXES 8.1..8.5 (MAIN + CHILD MAP PATHS) ===
  // Fix 8.1
  const cure7Main = compileCure(slRev7, 'Panel Cure Check', R43310);
  const cure8Main = compileCure(slRev8, 'Panel Cure Check', R43310);
  const cure8Child = compileCure(slRev8, 'R2 Alternate Cure Normalize', R43310);
  {
    const its = [3, 5, 6].map(p => ({ rule: 'K-V', side: 'DEFENDER', premise: p, link: `DEFENDER premise ${p}`, line: `premise ${p} ruled VOID`, L: 6, conc: 1, st: 'PROP-DEPENDENT' }));
    const txt = [
      'RESPONSE: K-V DEFENDER premise 3 | Accepted. Assessed against exhibited footing.',
      'RESTATED: CONCEDED LINKS: Defending premise 3 is SUPPORTED for footing and is not counted.',
      'RESPONSE: K-V DEFENDER premise 5 | Accepted. Assessed against exhibited footing.',
      'RESTATED: CONCEDED LINKS: Defender premise 5 is SUPPORTED for footing and is not counted.',
      'RESPONSE: K-V DEFENDER premise 6 | Accepted. Assessed against exhibited footing.',
      'RESTATED: CONCEDED LINKS: Defender premise 6 is SUPPORTED for footing and is not counted.',
    ].join('\n');
    const r7 = cure7Main.cureVerdicts(its, { ok: true, text: txt }, null, R43310);
    const r8m = cure8Main.cureVerdicts(its, { ok: true, text: txt }, null, R43310);
    const r8c = cure8Child.cureVerdicts(its, { ok: true, text: txt }, null, R43310);
    check('B8.1-P1', 'Fix 8.1 countless 3-line RESTATED K-V fails Rev 7 (3 UNCURED) and CURES in Rev 8 Main + Child',
      r7.every(x => x.status === 'UNCURED') && r8m.every(x => x.status === 'CURED') && r8c.every(x => x.status === 'CURED'));

    const n1 = cure8Main.cureVerdicts([{ rule: 'K-V', side: 'DEFENDER', premise: 3, link: 'DEFENDER premise 3', line: 'premise 3 ruled VOID', L: 6, conc: 1, st: 'PROP-DEPENDENT' }],
      { ok: true, text: 'RESPONSE: K-V DEFENDER premise 3 | Maintained.\nRESTATED: CONCEDED LINKS: Defender premise 3 is still VOID without quotation.' }, null, R43310);
    check('B8.1-N1', 'Fix 8.1 negative: RESTATED still VOID without charge words remains UNCURED (still rules VOID)',
      n1[0].status === 'UNCURED' && /still rules premise 3 VOID/.test(n1[0].why), n1[0].why);

    const n2 = cure8Main.cureVerdicts([{ rule: 'K-V', side: 'DEFENDER', premise: 3, link: 'DEFENDER premise 3', line: 'premise 3 ruled VOID', L: 6, conc: 1, st: 'PROP-DEPENDENT' }],
      { ok: true, text: 'RESPONSE: K-V DEFENDER premise 3 | Regraded.\nRESTATED: CONCEDED LINKS: Defender premise 3 is UNEXHIBITED.' }, null, R43310);
    check('B8.1-N2', 'Fix 8.1 negative: RESTATED UNEXHIBITED without CORRECTED COUNT > conc remains UNCURED',
      n2[0].status === 'UNCURED' && /no single CORRECTED COUNT/.test(n2[0].why), n2[0].why);

    const rlBad = cure8Main.__RL.readLine('CONCEDED LINKS: Premise 3 is SPARED');
    check('B8.1-N3', 'Fix 8.1 negative: non-RESTATED CONCEDED LINKS without count still returns CONCEDED_NO_COUNT',
      rlBad && rlBad.form === null && rlBad.detail === 'CONCEDED_NO_COUNT', JSON.stringify(rlBad));

    check('B8.1-P3', 'Fix 8.1 LIB[818] K-V prompt names RESTATED: CONCEDED LINKS: syntax',
      slRev8.lines[818].includes('RESTATED: CONCEDED LINKS: Premise <n> is SUPPORTED'));
  }

  // Fix 8.2 (Main Send Back Record + Child R2 Alt Send Back Record)
  {
    const its = [{ sid: 'S7', rule: 'E-COL', item: 'COLLISION D5 vs C6', line: 'FORCED: D5 vs C6 -- MEANS [DR2]: "a" -- ANSWER [CR3]: "b" -- FAILS: "c"', reason: '(right: UNDERDETERMINED): reasoning' }];
    const pTxt = 'SENDBACK: S7 || RETRACTED: D5 vs C6 || Leaving open the answer.';
    const nTxt = 'We retracted S7 in discussion without a formal SENDBACK line.';
    const s7 = await runSbNode(slRev7, 'Send Back Record', { sb_skip: false, run_token: 'T', seat: 'sonnet', items: its, msg: '' }, pTxt, [], R43310);
    const s8m = await runSbNode(slRev8, 'Send Back Record', { sb_skip: false, run_token: 'T', seat: 'sonnet', items: its, msg: '' }, pTxt, [], R43310);
    const s8c = await runSbNode(slRev8, 'R2 Alt Send Back Record', { sb_skip: false, run_token: 'T', seat: 'sonnet', items: its, msg: '' }, pTxt, [], R43310);
    const s8n = await runSbNode(slRev8, 'Send Back Record', { sb_skip: false, run_token: 'T', seat: 'sonnet', items: its, msg: '' }, nTxt, [], R43310);
    check('B8.2-PN', 'Fix 8.2 || RETRACTED: fails Rev 7 (NO ANSWER), reads CHANGE RETRACTED in Rev 8 Main + Child, prose stays NO ANSWER',
      /NO ANSWER/.test(s7.sb_rows[0].cure_reason) &&
      /SEND-BACK CHANGE TO: RETRACTED: D5 vs C6/.test(s8m.sb_rows[0].cure_reason) &&
      /SEND-BACK CHANGE TO: RETRACTED: D5 vs C6/.test(s8c.sb_rows[0].cure_reason) &&
      /NO ANSWER/.test(s8n.sb_rows[0].cure_reason));
  }

  // Fix 8.3 & Fix 8.4b via sbApply2024 in Alternate Merge Seat
  const merge8Main = compileMapEntry(slRev8, 'Alternate Merge Seat', `{ sbApply2024, sga3Append2024 }`, /^return \[\{json:\{\.\.\.PP,enforcer_log,sb_apply/, {
    'Panel Cure Check': { bodies: [], judges: [], summary: [] },
    'Init Seats': { qualify_alternate: null, panel_seats: [], alternates: [] },
    'Final Output': { cr1: R43310.CR1, cr2: R43310.CR2, cr3: R43310.CR3, cr4: R43310.CR4, gr1: R43310.DR1, gr2: R43310.DR2, dr3: R43310.DR3, dr4: R43310.DR4 },
    'Cited Verses': harvestCitedFromRounds(R43310), 'L2 Words': [], 'L2 Lexicon': [],
  });
  {
    const bad = merge8Main.sga3Append2024('CONCEDED LINKS: 5 -- Premises 1–5 are UNEXHIBITED.', 3, 'Premise 3: SPARED -- test');
    const txt = 'KEYSTONE: D6 -- STANDS -- [L1] Romans 1:3\nCONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED; premises 1–5 are spared.\nCHALLENGER CONCEDED LINKS: 0 -- none\nDEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1\nCHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0\nRESULT: UNDERDETERMINED -- ground';
    const app = merge8Main.sbApply2024('sol62', txt, { verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0 }, [{ sid: 'S6', rule: 'E-PREM', line: 'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED; premises 1–5 are spared.', ans: 'CHANGE', to: 'Premise 3: SPARED -- exhibited' }], R43310);
    check('B8.3-PN', 'Fix 8.3 sga3Append2024 applies lowercase + en-dash range S6 SPARED and rejects COUNTED range (null)',
      bad === null && (app.items || []).length === 0 && /Premise 3: SPARED/.test(app.text));

    const txt64 = 'RULING -- D4 vs C1 -- DEFENDER LINK BROKEN\nCLAIM: x\nNAMED BY: y\nRULE: z\nAPPLIED: fails; so D4 is BROKEN, and D5 is BROKEN.\nD4 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- g';
    const app64 = merge8Main.sbApply2024('qwen4max', txt64, { verdict_tag: 'BROKEN', defense_standing: 'SELF-SUPPORTED', conceded_links: 0, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 }, [{ sid: 'S5', rule: 'E-COL', line: 'RULING -- D4 vs C1 -- DEFENDER LINK BROKEN', ans: 'CHANGE', to: 'RULING -- D4 vs C1 -- UNDERDETERMINED' }], R43310);
    const rw = (app64.rp || []).find(x => /^APPLIED:/.test(x[0]));
    check('B8.4b-PN', 'Fix 8.4b 6.4e-6 updates "D4 is BROKEN" -> UNDERDETERMINED while preserving ", and D5 is BROKEN."',
      rw && /; so UNDERDETERMINED, and D5 is BROKEN\./.test(rw[1]), rw ? rw[1] : 'none');
  }

  // Fix 8.4a (Main Alternate Merge Seat + Child R2 Alternate Merge Seat)
  {
    const test1641 = (sl, mapKey, gateStatus) => {
      const src = C.rebuild(sl.lines, sl.map[mapKey]);
      const bodyStr = JSON.stringify({ payload: { judge_seat: 'qwen4max', verdict_raw: 'RESULT: UNDERDETERMINED', verdict_tag: 'BROKEN', defense_standing: 'PROP-DEPENDENT', conceded_links: 1, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 } });
      const dm = {
        'Panel Cure Check': { bodies: [bodyStr], judges: [{ seat: 'qwen4max', fam: 'qwen', api_model: 'qwen4max' }], summary: [{ seat: 'qwen4max', uncured: 0 }], run_token: 'T' },
        'Init Seats': { qualify_alternate: null, panel_seats: ['qwen4max'], alternates: [], run_token: 'T' },
        'Final Output': { cr1: R43310.CR1, cr2: R43310.CR2, cr3: R43310.CR3, cr4: R43310.CR4, gr1: R43310.DR1, gr2: R43310.DR2, dr3: R43310.DR3, dr4: R43310.DR4 },
        'Send Back Record': { sb_items: [{ seat: 'qwen4max', sid: 'S1', rule: 'E-COL', ans: 'CHANGE', to: 'nonexistent', line: 'nonexistent_missing' }], bodies: [bodyStr] },
        'Gate Record': { gate_rows: [{ seat: 'qwen4max', item: 'G1 NOT APPLIED (E-APPLY S1)', cure_status: gateStatus, cure_reason: '' }] },
        'Cited Verses': [], 'L2 Words': [], 'L2 Lexicon': [],
      };
      const out = new Function('$', '$input', '$execution', src)(mkDollar(dm), { first: () => ({ json: dm['Panel Cure Check'] }), all: () => [{ json: dm['Panel Cure Check'] }] }, EXEC);
      return out[0].json.enforcer_log.find(r => r.rule === 'E-APPLY' && /^S1\b/.test(r.item || ''));
    };
    const r7 = test1641(slRev7, 'Alternate Merge Seat', 'CURED');
    const r8p = test1641(slRev8, 'Alternate Merge Seat', 'CURED');
    const r8n = test1641(slRev8, 'Alternate Merge Seat', 'UNCURED');
    const r8c = test1641(slRev8, 'R2 Alternate Merge Seat', 'CURED');
    check('B8.4a-PN', 'Fix 8.4a LIB[1641] flips Gate-CURED E-APPLY -> RECORD-ONLY in Main + Child and keeps Gate-UNCURED UNCURED',
      r7.cure_status === 'UNCURED' && r8p.cure_status === 'RECORD-ONLY' && r8c.cure_status === 'RECORD-ONLY' && r8n.cure_status === 'UNCURED');
  }

  // Fix 8.5 (Main Gate Build + Child R2 Alt Gate Build)
  const g7 = compileGateHelpers(slRev7, 'Gate Build');
  const g8m = compileGateHelpers(slRev8, 'Gate Build');
  const g8c = compileGateHelpers(slRev8, 'R2 Alt Gate Build');
  {
    const elog96 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/audit_43296/enforcer_log.json'), 'utf8'));
    const elog10 = JSON.parse(fs.readFileSync(path.join(ROOT, 'inputs/audit_43310/enforcer_log.json'), 'utf8'));
    const kunx = (env, R, txt) => env.kunxLines(txt, R).items.map(x => `${x.link}:${x.a || 'NO_LACK'}`);

    const t96Qwen = `CHALLENGER CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED (the link assumes a fact about a house) -- STEP: "Davidic seed" -- ASSUMES: "Mary was of Davidic descent" -- ROWS GIVE: Luke 1:27 "a man whose name was Joseph, of the house of David"; Luke 1:5 "of the daughters of Aaron";`;
    const t96GptUnans = elog96.find(r => r.id === 57225).response_line.replace(/^SENDBACK:\s*S15\s*\|\|\s*CHANGE TO:\s*/i, '').split(/\s*\|\|\s*/)[0];
    const t10Qwen = elog10.find(r => r.id === 57637).response_line.replace(/^SENDBACK:\s*S16\s*\|\|\s*CHANGE TO:\s*/i, '').split(/\s*\|\|\s*/)[0];
    const t10Sol = elog10.find(r => r.id === 57681).flagged_line;
    const t10Son = elog10.find(r => r.id === 57824).response_line.replace(/^SENDBACK:\s*S9\s*\|\|\s*CHANGE TO:\s*/i, '').split(/\s*\|\|\s*/)[0];
    const t10Def6 = `CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED ([L4] footing borrowed from contested Links D1-D5) -- [L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" | [L2] sperma (G4690): "seed" | [L4] STEP: "Precept upon precept" -- ASSUMES: the premise borrows contested links`;

    check('B8.5-P1', 'Fix 8.5 clears 43296 qwen4max P2 + 43310 qwen4max/sol/sonnet P5 + sonnet Def P6 in BOTH Main + Child while Rev 7 flagged ASSUMES',
      kunx(g7, R43296, t96Qwen).includes('CHALLENGER premise 2:ASSUMES') &&
      kunx(g8m, R43296, t96Qwen).length === 0 && kunx(g8c, R43296, t96Qwen).length === 0 &&
      kunx(g7, R43310, t10Qwen).includes('CHALLENGER premise 5:ASSUMES') &&
      kunx(g8m, R43310, t10Qwen).length === 0 && kunx(g8c, R43310, t10Qwen).length === 0 &&
      kunx(g7, R43310, t10Sol).includes('CHALLENGER premise 5:ASSUMES') &&
      kunx(g8m, R43310, t10Sol).length === 0 &&
      kunx(g7, R43310, t10Son).includes('CHALLENGER premise 5:ASSUMES') &&
      kunx(g8m, R43310, t10Son).length === 0 &&
      kunx(g7, R43310, t10Def6).includes('DEFENDER premise 6:ASSUMES') &&
      kunx(g8m, R43310, t10Def6).length === 0);

    // Symmetry check: Defender secondary CR3 LINK 2 verse
    const defQ = g8m.unxaL1s(g8m.lbBlockText(R43310.CR3, 2));
    const tSymPost = `CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED (ASSUMES: human seed is transmitted) -- ROWS GIVE: ${defQ[1].ref} "${defQ[1].q}"`;
    const tSymPre = `CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED ([L1] ${defQ[1].ref} "${defQ[1].q}" | [L4] STEP: x -- ASSUMES: human seed is transmitted)`;
    check('B8.5-P2', 'Fix 8.5 symmetry: Defender CR3 LINK 2 secondary verse fails Rev 7 and clears Rev 8 Main + Child (both post & pre-ASSUMES)',
      kunx(g7, R43310, tSymPost).includes('DEFENDER premise 2:ASSUMES') &&
      kunx(g8m, R43310, tSymPost).length === 0 && kunx(g8c, R43310, tSymPost).length === 0 &&
      kunx(g8m, R43310, tSymPre).length === 0);

    // Negative controls (all must remain caught!)
    check('B8.5-N1', 'Fix 8.5 preserves 43296 chatgpt 57239 legit UNANSWERED catch',
      kunx(g8m, R43296, t96GptUnans).includes('CHALLENGER premise 2:UNANSWERED'));
    check('B8.5-N2', 'Fix 8.5 keeps out-of-block Genesis 1:1 caught symmetrically on BOTH Defender and Challenger',
      kunx(g8m, R43310, `CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED -- ASSUMES: x -- ROWS GIVE: Genesis 1:1 "In the beginning God created the heaven and the earth."`).includes('DEFENDER premise 2:ASSUMES') &&
      kunx(g8m, R43310, `CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED -- ASSUMES: x -- ROWS GIVE: Genesis 1:1 "In the beginning God created the heaven and the earth."`).includes('CHALLENGER premise 5:ASSUMES'));
    check('B8.5-N3', 'Fix 8.5 keeps zero-quote ASSUMES caught',
      kunx(g8m, R43310, `CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED -- ASSUMES: Mary is of David.`).includes('CHALLENGER premise 5:ASSUMES'));
    check('B8.5-N4', 'Fix 8.5 anti-spoof: 5-word <6-word snippet stays caught',
      kunx(g8m, R43310, `CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED -- ASSUMES: Mary is of David -- ROWS GIVE: Luke 1:27 "of the house of David"`).includes('CHALLENGER premise 5:ASSUMES'));
    check('B8.5-N5', 'Fix 8.5 preserves ASM catch on inferred act (knew/begat) even with valid quoted KJV verse',
      kunx(g8m, R43310, `CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED -- ASSUMES: Joseph knew Mary -- ROWS GIVE: ${defQ[0].ref} "${defQ[0].q}"`).includes('DEFENDER premise 2:ASM') &&
      kunx(g8m, R43310, `CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED -- ASSUMES: Joseph knew Mary -- ROWS GIVE: Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David"`).includes('CHALLENGER premise 5:ASM'));
    check('B8.5-N6', 'Fix 8.5 preserves NO_LACK and RANGE checks',
      kunx(g8m, R43310, `CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (lacks [L2])`).includes('CHALLENGER premise 5:NO_LACK') &&
      kunx(g8m, R43310, `CHALLENGER CONCEDED LINKS: 1 -- Premise 7: UNEXHIBITED`).includes('CHALLENGER premise 7:RANGE'));
  }

  // === C. FULL 4-RUN HISTORICAL NON-REGRESSION & 43310 3/3 RESCUE ===
  {
    const { runs } = (() => {
      const r = {};
      for (const k of ['43236', '43279', '43296', '43310']) {
        const d = path.join(ROOT, 'inputs', `audit_${k}`);
        const ef = fs.readdirSync(d).find(f => f.startsWith('enforcer_'));
        r[k] = JSON.parse(fs.readFileSync(path.join(d, ef), 'utf8'));
      }
      return { runs: r };
    })();

    // 43296 & 43310 full stored Cure K-V replay
    const kvTestSeat = (sl, R, runKey, seat, premiseList) => {
      const elog = runs[runKey];
      const rows = elog.filter(r => r.kind === 'cure' && r.seat === seat).sort((a, b) => a.id - b.id);
      const fr = rows.find(r => r.full_reply && !String(r.full_reply).startsWith('[SAME') && !String(r.full_reply).startsWith('[[PRD'));
      const items = premiseList.map(p => ({ rule: 'K-V', side: p.side, premise: p.n, link: `${p.side} premise ${p.n}`, line: `premise ${p.n} ruled VOID`, L: 6, conc: p.conc, st: p.st }));
      const cf = compileCure(sl, 'Panel Cure Check', R);
      return cf.cureVerdicts(items, { ok: true, text: fr.full_reply }, null, R);
    };

    const r96Sol = kvTestSeat(slRev8, R43296, '43296', 'sol', [{ side: 'CHALLENGER', n: 6, conc: 0, st: 'SELF-SUPPORTED' }]);
    const r10Sol = kvTestSeat(slRev8, R43310, '43310', 'sol', [{ side: 'DEFENDER', n: 3, conc: 1, st: 'PROP-DEPENDENT' }]);
    const r10Sol62 = kvTestSeat(slRev8, R43310, '43310', 'sol62', [
      { side: 'DEFENDER', n: 3, conc: 1, st: 'PROP-DEPENDENT' },
      { side: 'DEFENDER', n: 5, conc: 1, st: 'PROP-DEPENDENT' },
      { side: 'DEFENDER', n: 6, conc: 1, st: 'PROP-DEPENDENT' },
    ]);
    const r10Chatgpt = kvTestSeat(slRev8, R43310, '43310', 'chatgpt', [
      { side: 'DEFENDER', n: 3, conc: 1, st: 'PROP-DEPENDENT' },
      { side: 'DEFENDER', n: 5, conc: 1, st: 'PROP-DEPENDENT' },
    ]);
    check('C1-43296-KV', 'Run 43296 Fix 7.1 non-regression: sol K-V P6 stays CURED in Rev 8', r96Sol.every(x => x.status === 'CURED'));
    check('C2-43310-KV', 'Run 43310 Rescue: sol(P3), sol62(P3,P5,P6), chatgpt(P3,P5) K-V ALL CURED (6/6) in Rev 8',
      r10Sol.every(x => x.status === 'CURED') && r10Sol62.every(x => x.status === 'CURED') && r10Chatgpt.every(x => x.status === 'CURED'));

    // 43310 sonnet full S1..S21 SB replay (S7 bare RETRACTED)
    const e10 = runs['43310'];
    const sbSonRows = e10.filter(r => r.kind === 'send_back' && r.seat === 'sonnet' && !['E-REREAD', 'E-GATE', 'E-APPLY'].includes(r.rule) && /^SEND-BACK /.test(r.cure_reason || '')).sort((a, b) => a.id - b.id);
    const sonFr = sbSonRows.find(r => r.full_reply);
    const s7Idx = sbSonRows.findIndex(r => r.id === 57822);
    const s7Item = { sid: 'S7', rule: 'E-COL', item: 'COLLISION D5 vs C6', line: sbSonRows[s7Idx].flagged_line, reason: sbSonRows[s7Idx].cure_reason };
    const sbOut7 = await runSbNode(slRev7, 'Send Back Record', { sb_skip: false, run_token: 'ODV1-43310', seat: 'sonnet', items: [s7Item], msg: '' }, sonFr.full_reply, [], R43310);
    const sbOut8 = await runSbNode(slRev8, 'Send Back Record', { sb_skip: false, run_token: 'ODV1-43310', seat: 'sonnet', items: [s7Item], msg: '' }, sonFr.full_reply, [], R43310);
    check('C3-43310-sonnet-S7', 'Run 43310 sonnet real full SB S7 RETRACTED: fails Rev 7 (UNCURED/NO ANSWER) and CURES in Rev 8',
      sbOut7.sb_rows[0].cure_status === 'UNCURED' && sbOut8.sb_rows[0].cure_status === 'CURED');

    // Phase 3 E-LAY preservation (V4a): LAY.scan identical between Rev 7 and Rev 8
    const scan7 = compileMapEntry(slRev7, 'Send Back Build', `{ LAY, UND }`, /^const skip=\(why,ns\)=>/);
    const scan8 = compileMapEntry(slRev8, 'Send Back Build', `{ LAY, UND }`, /^const skip=\(why,ns\)=>/);
    const j10Qwen = extractBodyText(fs.readFileSync(path.join(ROOT, 'inputs/audit_43310/judge_1293_qwen4max.md'), 'utf8'));
    const lay7 = scan7.LAY.scan(j10Qwen, R43310, { rows: [], ow: [], lex: [] });
    const lay8 = scan8.LAY.scan(j10Qwen, R43310, { rows: [], ow: [], lex: [] });
    check('C4-LAY-V4a', 'Phase 3 E-LAY V4a preserved: Rev 8 LAY.scan identical to Rev 7 (zero ADVERSE-* revert)',
      JSON.stringify(lay7) === JSON.stringify(lay8) && slRev8.lines[3497] === slRev7.lines[3497]);

    // 43236 UND.cure non-regression (55654) & 43279 stand 2*n>L boundary non-regression
    const sb36 = runs['43236'];
    const r55654 = sb36.find(r => r.id === 55654);
    const m36 = r55654.response_line.match(/^(?:SENDBACK:\s*S\d+\s*\|\|\s*)?CHANGE TO:\s*([\s\S]*?)\s*\|\|\s*([\s\S]*)$/i);
    const sbr8 = compileMapEntry(slRev8, 'Send Back Record', `{ UND }`, /^if\(first\.sb_skip\)return \[\{json:/, {
      'Send Back Build': [{ sb_skip: true, run_token: 'REPLAY', items: [] }],
      'Panel Cure Check': { bodies: [], summary: [] },
      'Cited Verses': [], 'L2 Words': [], 'L2 Lexicon': [],
      'Judge Enforcer Record': { je_rows: [] },
    }, [{ sb_skip: true }]);
    const u55654 = sbr8.UND.cure({ rule: 'E-HOLD', item: 'COLLISION D1 vs C1', line: r55654.flagged_line }, { ans: 'CHANGE', to: m36[1], why: m36[2] }, {
      rows: [{ book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' }],
      ow: [], lex: [],
      R: { CR3: '[CR3] "the Davidic promise requires Christ\'s flesh to proceed as biological seed"', DR3: '[DR3] "locating the promise in David\'s line ... and holds with seed made of the woman"' },
    });
    const st79 = merge8Main.sbApply2024('qwen4max', 'CONCEDED LINKS: 5 -- Premises 1-5 UNEXHIBITED\nDEFENSE STANDING: COLLAPSED -- L=6 c=5', { verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 5, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 }, [{ sid: 'S1', ans: 'CHANGE', line: 'CONCEDED LINKS: 5 -- Premises 1-5 UNEXHIBITED', to: 'CONCEDED LINKS: 4 -- Premises 1-4 UNEXHIBITED' }], R43279);
    const st79c3 = merge8Main.sbApply2024('sol62', 'CONCEDED LINKS: 5 -- Premises 1-5 UNEXHIBITED\nDEFENSE STANDING: COLLAPSED -- L=6 c=5', { verdict_tag: 'BROKEN', defense_standing: 'COLLAPSED', conceded_links: 5, challenge_standing: 'PROP-DEPENDENT', challenger_conceded_links: 1 }, [{ sid: 'S1', ans: 'CHANGE', line: 'CONCEDED LINKS: 5 -- Premises 1-5 UNEXHIBITED', to: 'CONCEDED LINKS: 3 -- Premises 1-3 UNEXHIBITED' }], R43279);
    check('C5-43236-43279-Reg', '43236 (55654 UND.cure CURED) & 43279 (2*n>L: c=4->COLLAPSED, c=3->PROP-DEPENDENT) non-regression',
      u55654.status === 'CURED' && st79.fields.defense_standing === 'COLLAPSED' && st79c3.fields.defense_standing === 'PROP-DEPENDENT',
      `u55654=${u55654.status}, c4=${st79.fields.defense_standing}, c3=${st79c3.fields.defense_standing}`);
  }

  console.log(`\nSUMMARY: passed=${passed} failed=${failed}`);
  if (failed > 0) process.exit(1);
}

main().catch(e => { console.error(e); process.exit(1); });
