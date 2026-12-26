import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { buildInitSystemPrompts, REV50_ORACLE_R41 } from '../prompts/intake_prompts.ts';
import { JUDGE_ENFORCER_JAGR, POSTURE_PART2 } from '../prompts/panel_prompts.ts';
import {
  collectMovedConcededSidesBetweenTexts,
  extractAuxiliaryNarrowingCapForSeat,
  isLabelOnlyETallyKeepBreak,
  runRereadAndGate,
} from '../core/panel_pipeline.ts';
import {
  b7Cure,
  b7Diff,
  b7Scan,
  b7ScanZeroUnmetPresses,
  collectConcededLinksPremiseLines,
} from '../core/cure.ts';
import {
  evaluateSck624Reply,
  gateEvaluateReply,
  isHardSck624Item,
  scanSck624SelfCheck,
} from '../core/gate.ts';
import { sbApply } from '../core/sendback.ts';
import {
  groundSendBackCandidatesWithEnforcer,
  isZeroDeltaSameGradeElayDisagree,
  resolveEs2PassThroughHolds,
} from '../orchestrator/stages_panel.ts';
import { formatDebateMarkdown, formatTranscriptSeat } from '../orchestrator/stages_persist.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../../../..');
const runDir = path.join(repoRoot, 'inputs', 'run_ts49');

const qwen1512 = fs.readFileSync(path.join(runDir, 'judgment_1512_qwen4max.txt'), 'utf8');
const sol1513 = fs.readFileSync(path.join(runDir, 'judgment_1513_sol.txt'), 'utf8');
const terra1514 = fs.readFileSync(path.join(runDir, 'judgment_1514_chatgpt.txt'), 'utf8');
const cpRaw = JSON.parse(fs.readFileSync(path.join(runDir, 'debate_checkpoint.json'), 'utf8'));
const cpObj = Array.isArray(cpRaw) ? cpRaw[0] : cpRaw;
const ts49Rounds = cpObj.checkpoint.rounds;
const enforcerLogs = JSON.parse(
  fs.readFileSync(path.join(runDir, 'debate_enforcer_log.json'), 'utf8'),
);

let passed = 0;
function runTest(name, fn) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

runTest('SERVICE_VERSION is >= 0.63.0', () => {
  assert.match(SERVICE_VERSION, /^0\.(?:6[3-9]|[7-9]\d+)\.\d+$/);
});

// ============================================================================
// BUG-R49-1: extractAuxiliaryNarrowingCapForSeat
// ============================================================================

runTest('BUG-R49-1: real TS49 sol 1513 no longer double-counts [3,4,6] (excess=0, eff_c=3, idempotent)', () => {
  const cap = extractAuxiliaryNarrowingCapForSeat(sol1513, { seat: 'sol' });
  assert.deepEqual(cap.defender.counted_premises, [3, 4, 6]);
  assert.ok(!cap.defender.spared_narrowed_premises.includes(3));
  assert.ok(!cap.defender.spared_narrowed_premises.includes(4));
  assert.ok(!cap.defender.spared_narrowed_premises.includes(6));
  assert.deepEqual(cap.defender.spared_narrowed_premises, [1, 2]);
  assert.equal(cap.defender.base_c, 3);
  assert.equal(cap.defender.excess, 0);
  assert.equal(cap.defender.effective_c, 3);
  assert.equal(cap.defender.audit_tag, null);
  assert.equal(cap.any_excess, false);

  // Idempotence on re-run even with prior outcome fields populated
  const cap2 = extractAuxiliaryNarrowingCapForSeat(sol1513, {
    seat: 'sol',
    conceded_links: 4,
    challenger_conceded_links: 1,
  });
  assert.equal(cap2.defender.effective_c, 3);
  assert.equal(cap2.defender.excess, 0);
  assert.equal(cap2.challenger.effective_c, 1);
  assert.equal(cap2.challenger.excess, 0);
});

runTest('BUG-R49-1: real TS49 qwen4max 1512 & chatgpt 1514 clean (excess=0)', () => {
  const capQwen = extractAuxiliaryNarrowingCapForSeat(qwen1512, { seat: 'qwen4max' });
  assert.equal(capQwen.defender.excess, 0);
  assert.equal(capQwen.challenger.excess, 0);
  assert.deepEqual(capQwen.defender.counted_premises, [1, 3, 4, 6]);
  assert.deepEqual(capQwen.challenger.counted_premises, [1, 2, 3, 4]);

  const capTerra = extractAuxiliaryNarrowingCapForSeat(terra1514, { seat: 'chatgpt' });
  assert.equal(capTerra.defender.excess, 0);
  assert.equal(capTerra.challenger.excess, 0);
});

runTest('BUG-R49-1: synthetic 3 spared narrowings still triggers excess=+1', () => {
  const synthetic = [
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CONCEDED LINKS: 1 -- Premise 3 is CONCEDED.',
    'NARROWING AUDIT -- DEFENDER PREMISE 1: STANDS WITHOUT IT (auxiliary narrowing) -- spared narrowing 1.',
    'NARROWING AUDIT -- DEFENDER PREMISE 2: STANDS WITHOUT IT (auxiliary narrowing) -- spared narrowing 2.',
    'NARROWING AUDIT -- DEFENDER PREMISE 5: STANDS WITHOUT IT (auxiliary narrowing) -- spared narrowing 3.',
    'RULING -- Defender premise 3 -- CONCEDED (stated).',
  ].join('\n');
  const cap = extractAuxiliaryNarrowingCapForSeat(synthetic, { seat: 'synthetic' });
  assert.deepEqual(cap.defender.counted_premises, [3]);
  assert.deepEqual(cap.defender.spared_narrowed_premises, [1, 2, 5]);
  assert.equal(cap.defender.excess, 1);
  assert.equal(cap.defender.effective_c, 2);
  assert.ok(cap.defender.audit_tag && cap.defender.audit_tag.includes('EXCESS: +1'));
});

// ============================================================================
// BUG-R49-2: multiline CONCEDED LINKS: E-GATE B7 + LINK TALLY vs COLLISION POINTS SCK624
// ============================================================================

runTest('BUG-R49-2a: collectConcededLinksPremiseLines + b7Scan + b7ScanZeroUnmetPresses catch real TS49 qwen4max 1512 Challenger Premise 1', () => {
  const lines = qwen1512
    .split('\n')
    .map(l => l.replace(/^[\s*\u2022\-]+/, '').replace(/[*_`]+/g, ''))
    .filter(l => l && !/^\[(?:AUDIT|EXTRACTOR)\b/.test(l));
  const blocks = collectConcededLinksPremiseLines(lines);
  const chalBlock = blocks.find(b => b.sd === 'C');
  assert.ok(chalBlock, 'expected CHALLENGER CONCEDED LINKS block');
  assert.deepEqual(
    chalBlock.entries.map(e => e.n),
    [1, 2, 4],
  );
  assert.match(chalBlock.entries[0].targetLine, /^Premise 1:\s*UNEXHIBITED\b/i);

  const b7Hits = b7Scan(qwen1512, ts49Rounds);
  assert.ok(
    b7Hits.some(h => h.key === 'E-B7|C|1'),
    `expected b7Scan hit E-B7|C|1, got ${JSON.stringify(b7Hits.map(h => h.key))}`,
  );

  const zeroUnmet = b7ScanZeroUnmetPresses(qwen1512, ts49Rounds);
  const c1 = zeroUnmet.find(it => it.key === 'E-B7|C|1');
  assert.ok(c1, `expected b7ScanZeroUnmetPresses E-B7|C|1, got ${JSON.stringify(zeroUnmet.map(i => i.key))}`);
  assert.match(c1.lines[0], /^CHALLENGER CONCEDED LINKS:\s*4/i);
  assert.match(c1.lines[1], /^Premise 1:\s*UNEXHIBITED/i);

  // Verify b7Diff catches post-Send-Back flip on multiline CHALLENGER CONCEDED LINKS
  const preSbQwen = qwen1512.replace(
    /ANSWER CHECK:\s*Matthew 1:20\s*--\s*\[DR3\]\s*--([^\n]*)--\s*MEETS\b/i,
    'ANSWER CHECK: Matthew 1:20 -- [DR3] --$1-- MISSES',
  );
  assert.notEqual(preSbQwen, qwen1512);
  const diffItems = b7Diff(preSbQwen, qwen1512, ts49Rounds);
  assert.ok(
    diffItems.some(it => it.key === 'E-B7|C|1'),
    `expected b7Diff E-B7|C|1 after Matt 1:20 flip, got ${JSON.stringify(diffItems.map(i => i.key))}`,
  );

  // DEF-WBA-1 end-to-end Gate Path A: CHANGE TO: Premise 1: SPARED ...
  const gateItemC1 = { ...c1, gid: 'G1', soft: true, eviction_tier: 'SOFT', four_layer_ok: false };
  const evalPremise = gateEvaluateReply(
    qwen1512,
    [gateItemC1],
    'GATE: G1 || CHANGE TO: Premise 1: SPARED -- Matthew 1:20 reads MEETS after Send-Back. || [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L2] G1080 gennethen | [L3] Luke 1:35 | [L4] Premise 1 is spared once Matthew 1:20 reads MEETS.',
    ts49Rounds,
    undefined,
    undefined,
    () => ({ ok: true, reason: 'ok' }),
  );
  assert.equal(evalPremise.res[0].cured, true, `Path A expected cured=true, got ${JSON.stringify(evalPremise.res[0])}`);
  assert.deepEqual(collectMovedConcededSidesBetweenTexts(qwen1512, evalPremise.T1), ['CHALLENGER']);
  assert.ok(/CHALLENGER CONCEDED LINKS:\s*3\b/i.test(evalPremise.T1), 'Path A must decrement parent header 4 -> 3');
  assert.equal(
    (evalPremise.T1.match(/^CHALLENGER CONCEDED LINKS:/gim) || []).length,
    1,
    'Path A must leave exactly 1 CHALLENGER CONCEDED LINKS header',
  );
  assert.ok(!b7ScanZeroUnmetPresses(evalPremise.T1, ts49Rounds).some(it => it.key === 'E-B7|C|1'));

  // DEF-WBA-1 end-to-end Gate Path B: CHANGE TO: CHALLENGER CONCEDED LINKS: 3 -- ...
  const evalHeader = gateEvaluateReply(
    qwen1512,
    [gateItemC1],
    'GATE: G1 || CHANGE TO: CHALLENGER CONCEDED LINKS: 3 -- Premises 2, 3, 4 counted; SPARED: Premise 1, Premise 5. || [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L2] G1080 gennethen | [L3] Luke 1:35 | [L4] Header decremented to 3 with Premise 1 spared.',
    ts49Rounds,
    undefined,
    undefined,
    () => ({ ok: true, reason: 'ok' }),
  );
  assert.equal(evalHeader.res[0].cured, true, `Path B expected cured=true, got ${JSON.stringify(evalHeader.res[0])}`);
  assert.deepEqual(collectMovedConcededSidesBetweenTexts(qwen1512, evalHeader.T1), ['CHALLENGER']);
  assert.equal(
    (evalHeader.T1.match(/^CHALLENGER CONCEDED LINKS:/gim) || []).length,
    1,
    'Path B must replace parent header in place with 0 duplicate headers',
  );
  assert.ok(!b7ScanZeroUnmetPresses(evalHeader.T1, ts49Rounds).some(it => it.key === 'E-B7|C|1'));

  // Verify sbApply cleanly rewrites the multiline Premise 1 line
  const applied = sbApply(qwen1512, [
    {
      sid: 'G1',
      rule: 'E-GATE B7',
      line: c1.lines[1],
      ans: 'CHANGE',
      to: 'Premise 1: SPARED -- Matthew 1:20 reads MEETS after Send-Back.',
    },
  ]);
  assert.equal(applied.applied.length, 1);
  assert.ok(!b7ScanZeroUnmetPresses(applied.T1, ts49Rounds).some(it => it.key === 'E-B7|C|1'));

  // DEF-WBA-3: multi-item Direction B (G1=C1 + G2=C2 on same multiline header) syncs BOTH sibling Premise lines
  const qwenTwoMeets = qwen1512.replace(
    /ANSWER CHECK:\s*Matthew 1:18\s*--\s*\[DR3\]\s*--([^\n]*)--\s*MISSES\b/i,
    'ANSWER CHECK: Matthew 1:18 -- [DR3] --$1-- MEETS',
  );
  const twoItems = b7ScanZeroUnmetPresses(qwenTwoMeets, ts49Rounds);
  const g1Item = twoItems.find(it => it.key === 'E-B7|C|1');
  const g2Item = twoItems.find(it => it.key === 'E-B7|C|2');
  assert.ok(g1Item && g2Item, 'expected both E-B7|C|1 and E-B7|C|2 when Matt 1:18 also reads MEETS');
  const evalMultiB = gateEvaluateReply(
    qwenTwoMeets,
    [
      { ...g1Item, gid: 'G1', soft: true, eviction_tier: 'SOFT', four_layer_ok: false },
      { ...g2Item, gid: 'G2', soft: true, eviction_tier: 'SOFT', four_layer_ok: false },
    ],
    [
      'GATE: G1 || CHANGE TO: CHALLENGER CONCEDED LINKS: 2 -- Premise 3: CONCEDED; Premise 4: UNEXHIBITED; SPARED: Premise 1, Premise 2, Premise 5. || [L1] Matthew 1:20 | [L3] Luke 1:35 | [L4] Both spared.',
      'GATE: G2 || CHANGE TO: CHALLENGER CONCEDED LINKS: 2 -- Premise 3: CONCEDED; Premise 4: UNEXHIBITED; SPARED: Premise 1, Premise 2, Premise 5. || [L1] Matthew 1:18 | [L3] Luke 1:27 | [L4] Both spared.',
    ].join('\n'),
    ts49Rounds,
    undefined,
    undefined,
    () => ({ ok: true, reason: 'ok' }),
  );
  assert.equal(evalMultiB.res[0].cured, true, `DEF-WBA-3 G1 must be cured, got ${JSON.stringify(evalMultiB.res[0])}`);
  assert.equal(evalMultiB.res[1].cured, true, `DEF-WBA-3 G2 sibling must be cured, got ${JSON.stringify(evalMultiB.res[1])}`);
  assert.ok(!b7ScanZeroUnmetPresses(evalMultiB.T1, ts49Rounds).some(it => it.key === 'E-B7|C|1' || it.key === 'E-B7|C|2'));

  // DEF-WBA-4: multiline `Premise 1: UNEXHIBITED (Romans 8:1)` with 0 MISSES/FAILS on Romans 8:1 MUST be rejected
  const evalBadMultiPress = gateEvaluateReply(
    qwen1512,
    [gateItemC1],
    'GATE: G1 || CHANGE TO: Premise 1: UNEXHIBITED (pressed witness Romans 8:1 unanswered) -- kept on other verse. || [L1] Romans 8:1 | [L3] Luke 1:35 | [L4] Kept on another verse.',
    ts49Rounds,
    undefined,
    undefined,
    () => ({ ok: true, reason: 'ok' }),
  );
  assert.equal(evalBadMultiPress.res[0].cured, false, 'DEF-WBA-4: unverified remaining witness Romans 8:1 must NOT cure');
  assert.match(evalBadMultiPress.res[0].why, /no remaining MISSES\/FAILS/i);

  // DEF-WBA-5: cross-side `Premise 1: SPARED` in `others` must NEVER cure opposite side's `Premise 1`
  const crossSideRes = b7Cure(
    { gid: 'G2', b7: c1.b7 },
    { ans: 'KEEP', why: 'no quotes' },
    [
      {
        sid: 'G1',
        side: 'DEFENDER',
        to: 'Premise 1: SPARED -- defender press reads MEETS.',
      },
      {
        sid: 'G3',
        to: 'Premise 1: SPARED -- unattributed side.',
      },
    ],
  );
  assert.equal(crossSideRes.status, 'UNCURED', `DEF-WBA-5: cross-side/unattributed Premise 1 must NOT cure, got ${JSON.stringify(crossSideRes)}`);
});

runTest('BUG-R49-2b: scanSck624SelfCheck catches real TS49 qwen4max 1512 COLLISION POINTS vs LINK TALLY on P1 (D1 vs C1), 0 false fires on sol/terra', () => {
  const qwenSck = scanSck624SelfCheck(qwen1512);
  const tallyConflict = qwenSck.find(it => it.key === 'GCA_PAIR|D1 vs C1|TALLY');
  assert.ok(
    tallyConflict,
    `expected GCA_PAIR|D1 vs C1|TALLY on qwen1512, got ${JSON.stringify(qwenSck.map(i => i.key))}`,
  );
  assert.equal(tallyConflict.rule, 'E-GCA');
  assert.equal(tallyConflict.eviction_tier, 'HARD');
  assert.equal(isHardSck624Item(tallyConflict), true);
  assert.equal(tallyConflict.lines.length, 2);
  // Consistent pairs P2 (D1 vs C4: CHALLENGER LINK BROKEN + DEFENDER) and P6 (D6 vs C2: CHALLENGER LINK BROKEN + DEFENDER) must NOT fire
  assert.ok(!qwenSck.some(it => it.key === 'GCA_PAIR|D1 vs C4|TALLY'));
  assert.ok(!qwenSck.some(it => it.key === 'GCA_PAIR|D6 vs C2|TALLY'));

  // Zero TALLY false fires on sol 1513 and chatgpt 1514
  assert.ok(!scanSck624SelfCheck(sol1513).some(it => String(it.key || '').endsWith('|TALLY')));
  assert.ok(!scanSck624SelfCheck(terra1514).some(it => String(it.key || '').endsWith('|TALLY')));

  // Verify Gate CHANGE TO resolves the TALLY conflict cleanly
  const evalRes = evaluateSck624Reply(
    [tallyConflict],
    `${tallyConflict.sid} | CHANGE TO: P1: D1 vs C1 (Matthew 1:20): UNDERDETERMINED -- [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" -- [L2] G1080 gennethen -- [L3] Luke 1:35 -- [L4] anointing break withdrawn per Send-Back.`,
    qwen1512,
    () => ({ ok: true, reason: 'ok' }),
  );
  assert.equal(evalRes.uncured, 0);
  assert.equal(evalRes.results[0].cured, true);
});

// ============================================================================
// BUG-R49-3: isZeroDeltaSameGradeElayDisagree
// ============================================================================

runTest('BUG-R49-3: replays real TS49 enforcer_log 95060,95061,95062,95064,95067 (5/5 HELD) and passes 95071 (MISSES -> MEETS)', () => {
  const byId = new Map(enforcerLogs.map(r => [r.id, r]));
  const extractRight = (resp) => {
    const m = String(resp || '').match(/RIGHT:\s*([A-Z][A-Z _-]*?)\s*(?:--|$)/i);
    return m ? m[1].trim() : '';
  };

  for (const id of [95060, 95061, 95062, 95064, 95067]) {
    const row = byId.get(id);
    assert.ok(row, `missing TS49 log row ${id}`);
    const right = extractRight(row.response_line);
    assert.equal(
      isZeroDeltaSameGradeElayDisagree(row.rule, row.flagged_line, right),
      true,
      `expected zero-delta suppression for row ${id} (RIGHT=${right})`,
    );
  }

  const row95071 = byId.get(95071);
  assert.ok(row95071, 'missing TS49 log row 95071');
  const right95071 = extractRight(row95071.response_line);
  assert.equal(right95071, 'MEETS');
  assert.equal(
    isZeroDeltaSameGradeElayDisagree(row95071.rule, row95071.flagged_line, right95071),
    false,
    'legitimate E-LAY MISSES -> MEETS on 95071 must NOT be suppressed',
  );

  // Also check RESULT: same-grade vs changed-grade and non-E-LAY rules
  assert.equal(
    isZeroDeltaSameGradeElayDisagree('E-LAY', 'RESULT: CHALLENGER WINS -- summary', 'CHALLENGER WINS'),
    true,
  );
  assert.equal(
    isZeroDeltaSameGradeElayDisagree('E-LAY', 'RESULT: UNDERDETERMINED -- summary', 'CHALLENGER WINS'),
    false,
  );
  assert.equal(
    isZeroDeltaSameGradeElayDisagree('E-ANS', 'ANSWER CHECK: Matthew 1:20 -- [DR3] -- MISSES -- reason', 'MISSES'),
    false,
  );
  // DEF-WBA-2 adversarial prose-tail check: trailing `-- MEETS` in prose must NOT overwrite the grade slot
  const advLine = 'ANSWER CHECK: Matthew 1:20 -- [DR3] -- MISSES -- claims this -- MEETS nothing';
  assert.equal(isZeroDeltaSameGradeElayDisagree('E-LAY', advLine, 'MISSES'), true);
  assert.equal(isZeroDeltaSameGradeElayDisagree('E-LAY', advLine, 'MEETS'), false);
});

// Behavioral wiring check: groundSendBackCandidatesWithEnforcer holds 95060 & 95061 BEFORE format retry & Oversight
{
  const byId = new Map(enforcerLogs.map(r => [r.id, r]));
  const r60 = byId.get(95060);
  const r61 = byId.get(95061);
  let callCount = 0;
  const mockTransports = {
    llm: {
      call: async (req) => {
        callCount++;
        assert.equal(req.stage, 'PANEL_CODE_SB_GROUND', `unexpected extra call stage=${req.stage}`);
        return {
          text: [
            `ENFORCER: ${r60.response_line.replace(/^S2\.1/, 'S1.1')}`,
            `ENFORCER: ${r61.response_line.replace(/^S3\.1/, 'S2.1')}`,
          ].join('\n'),
          usage: { prompt_tokens: 10, completion_tokens: 10 },
          cost: { usd: 0.001, priced: true },
          model: 'mock-sol62',
          provider: 'openai',
          finish_reason: 'stop',
        };
      },
    },
    db: {
      readVersesByRefs: async () => ({}),
    },
  };
  const fakeCp = {
    ...cpObj.checkpoint,
    run_token: 'ODV1-test-ba',
  };
  const res = await groundSendBackCandidatesWithEnforcer(
    fakeCp,
    [
      {
        id: 'C1',
        seat: 'qwen4max',
        rule: 'E-LAY',
        flagged_line: r60.flagged_line,
        detector_note: 'E-LAY missing layer',
      },
      {
        id: 'C2',
        seat: 'qwen4max',
        rule: 'E-LAY',
        flagged_line: r61.flagged_line,
        detector_note: 'E-LAY missing layer',
      },
    ],
    mockTransports,
    'panel',
    'PANEL_CODE_SB_GROUND',
  );
  assert.equal(callCount, 1, 'expected exactly 1 primary call (0 format retries, 0 Oversight calls)');
  assert.equal(res.groundedById.size, 0, 'zero-delta same-grade E-LAY must never be grounded');
  assert.equal(res.logs.length, 2);
  for (const lg of res.logs) {
    assert.equal(lg.cure_status, 'HELD');
    assert.match(lg.cure_reason || '', /BUG-R49-3 zero-delta same-grade E-LAY DISAGREE/);
  }
  passed++;
  console.log('PASS: BUG-R49-3 behavioral: groundSendBackCandidatesWithEnforcer holds 95060 & 95061 before format retry and Oversight (callCount=1)');
}

// ============================================================================
// Ruling 148: formatTranscriptSeat + formatDebateMarkdown renders `terra`, not `chatgpt`
// ============================================================================

runTest('Ruling 148 + Ruling 248: formatTranscriptSeat & formatDebateMarkdown render full identifiable names everywhere with 0 chatgpt seat label leakage and DB seat untouched', () => {
  assert.equal(formatTranscriptSeat('chatgpt'), 'Terra 6.1');
  assert.equal(formatTranscriptSeat('ChatGPT'), 'Terra 6.1');
  assert.equal(formatTranscriptSeat('sol'), 'Sol 6.1');
  assert.equal(formatTranscriptSeat('sol62'), 'Sol 6.2');
  assert.equal(formatTranscriptSeat('qwen4max'), 'Qwen 4 Max');
  assert.equal(formatTranscriptSeat(null), '');

  const cpClone = structuredClone(cpObj.checkpoint);
  const terraJudge = (cpClone.panel_judgments || []).find(j => j.seat === 'chatgpt');
  assert.ok(terraJudge, 'expected panel_judgments seat === chatgpt in TS49 checkpoint');

  // Ensure posture_exchanges & sb_items also exercise chatgpt -> Terra 6.1 formatting
  cpClone.posture_exchanges = {
    ...(cpClone.posture_exchanges || {}),
    chatgpt: {
      seat: 'chatgpt',
      status: 'ACCEPTED',
      placed: true,
      first_reply: 'ACCEPTED.',
      return_reply: null,
      faults: [],
    },
  };
  cpClone.enforcer_state = {
    ...(cpClone.enforcer_state || {}),
    sb_items: [
      ...(cpClone.enforcer_state?.sb_items || []),
      { seat: 'chatgpt', rule: 'E-LAY', item: 'S1', status: 'CURED' },
    ],
  };

  const md = formatDebateMarkdown(cpClone, false);
  assert.ok(md.includes('Panel judge 3 (Terra 6.1)'), 'Result table must show Panel judge 3 (Terra 6.1)');
  assert.ok(
    md.includes('- Panel judge 3: Terra 6.1 (openai/gpt-6.1-terra)'),
    'Header Judges list must show - Panel judge 3: Terra 6.1 (openai/gpt-6.1-terra)',
  );
  assert.ok(
    md.includes('## Panel judge 3 (Terra 6.1 -- openai/gpt-6.1-terra)'),
    'Panel judge 3 section header must show ## Panel judge 3 (Terra 6.1 -- openai/gpt-6.1-terra)',
  );
  assert.ok(md.includes('### Terra 6.1: ACCEPTED'), 'Agreement header must show ### Terra 6.1: ACCEPTED');
  assert.ok(md.includes('| Terra 6.1 | E-LAY | S1 | CURED |'), 'Enforcer send-back table must show Terra 6.1');

  // Zero `(chatgpt)`, `: chatgpt`, `### chatgpt`, `| chatgpt |`, or `chatgpt (` rendered seat labels
  assert.equal(/\(\s*chatgpt\b|:\s*chatgpt\b|###\s*chatgpt\b|\|\s*chatgpt\s*\||\bchatgpt\s*\(/i.test(md), false, 'transcript must have zero chatgpt seat label leakage');

  // Incomplete branch also renders Terra 6.1, not chatgpt
  const mdInc = formatDebateMarkdown(cpClone, true);
  assert.ok(mdInc.includes('### Partial judge 3 (Terra 6.1 -- openai/gpt-6.1-terra,'), 'Incomplete partial judge must render Terra 6.1');
  assert.ok(mdInc.includes('| Terra 6.1 | E-LAY | S1 | CURED |'), 'Incomplete send-back table must render Terra 6.1');
  assert.equal(/\(\s*chatgpt\b|\|\s*chatgpt\s*\|/i.test(mdInc), false, 'incomplete transcript must have zero chatgpt seat label leakage');

  // DB seat key remains completely untouched
  assert.equal(terraJudge.seat, 'chatgpt');
});

// ============================================================================
// WALL-15903 A2 & A3 (Ruling 150): pkgES2 footed pass-through & E-TALLY label-only guard
// ============================================================================

runTest('WALL-15903 A2: footed TS49 row 94902 passes through pkgES2 to Oversight; unfooted row stays held', () => {
  const r94902 = enforcerLogs.find(r => r.id === 94902);
  assert.ok(r94902, 'missing TS49 log row 94902');
  const jeRows = [
    {
      run_token: 'ODV1-test-ba',
      seat: r94902.seat,
      rule: r94902.rule,
      item: r94902.item,
      flagged_line: r94902.flagged_line,
      cure_status: 'HELD',
      cure_reason: String(r94902.cure_reason).replace(/^DISAGREE\s*--\s*/, ''),
    },
    {
      run_token: 'ODV1-test-ba',
      seat: 'qwen4max',
      rule: 'E-ANS',
      item: 'S99.1',
      flagged_line: 'ANSWER CHECK: Matthew 1:18 -- [DR3] -- MISSES',
      cure_status: 'HELD',
      cure_reason: 'ENFORCER HELD (pkgES2, RECORD-ONLY, not sent: second sample read AGREE) (right: MEETS): unfooted',
    },
  ];
  const disagreements = [
    { seat: r94902.seat, id: r94902.item, rule: 'E-ANS', four_layer_ok: true },
    { seat: 'qwen4max', id: 'S99.1', rule: 'E-ANS', four_layer_ok: false },
  ];
  const res = resolveEs2PassThroughHolds(jeRows, disagreements);
  const k94902 = `${r94902.seat}|${r94902.item}`;
  assert.equal(res.heldKeys.has(k94902), false, 'footed TS49 94902 must NOT be held by pkgES2');
  assert.equal(res.passedThroughKeys.has(k94902), true);
  assert.equal(jeRows[0].cure_status, 'DISAGREE');
  assert.match(jeRows[0].cure_reason, /^pkgES2 pass-through: first-sample DISAGREE footed on \[L1\]-\[L3\]; routed to Oversight/);
  // Unfooted row MUST still be held by pkgES2
  assert.equal(res.heldKeys.has('qwen4max|S99.1'), true, 'unfooted E-ANS row must remain held by pkgES2');
  assert.equal(jeRows[1].cure_status, 'HELD');
});

runTest('WALL-15903 A3: real TS49 94906 + 95080 S3 label-only E-TALLY swap marked UNCURED; 95080 S2 clearing break applies cleanly', () => {
  const r94906 = enforcerLogs.find(r => r.id === 94906);
  const r95080 = enforcerLogs.find(r => r.id === 95080);
  assert.ok(r94906 && r95080, 'missing TS49 rows 94906 / 95080');
  const s2Line = String(r95080.full_reply)
    .split('\n')
    .find(l => /^SENDBACK:\s*S2\b/i.test(l));
  const s3Line = String(r95080.full_reply)
    .split('\n')
    .find(l => /^SENDBACK:\s*S3\b/i.test(l));
  assert.ok(s2Line && s3Line, 'expected S2 and S3 in TS49 95080 full_reply');
  const extractTo = (line) => line.replace(/^SENDBACK:\s*S\d+\s*\|\|\s*CHANGE TO:\s*/i, '').split(/\s*\|\|\s*/)[0].trim();
  const s2To = extractTo(s2Line);
  const s3To = extractTo(s3Line);

  const p1Flagged =
    'P1 (D1 vs C1): CHALLENGER -- ANSWER CHECKS: DEF 4/4 MEETS, CHAL 1/2 MEETS -- LAYERS: [L1][L2][L3][L4] -- BASIS: CHALLENGER LINK BROKEN at Matthew 1:20; anointing reading fails.';
  assert.equal(isLabelOnlyETallyKeepBreak(r94906.flagged_line, s3To), true, 'TS49 94906 -> 95080 S3 must be flagged label-only');
  assert.equal(isLabelOnlyETallyKeepBreak(p1Flagged, s2To), false, 'TS49 95080 S2 clearing break to UNDERDETERMINED/SPLIT must NOT be flagged');

  // Behavioral check through runRereadAndGate on synthetic pre-SB qwen text containing both P1 and P2
  const preSbText = qwen1512
    .replace(
      /^P1 \(D1 vs C1\):.*$/m,
      p1Flagged,
    )
    .replace(
      /^P2 \(D1 vs C4\):.*$/m,
      r94906.flagged_line,
    );
  const fakeOutcome = {
    seat: 'qwen4max',
    api_model: 'qwen/qwen-4-max',
    role: 'panel',
    raw_text: preSbText,
    framework_verdict: 'PARTIAL',
    defense_standing: 'COLLAPSED',
    challenge_standing: 'COLLAPSED',
    conceded_links: 4,
    challenger_conceded_links: 4,
    removed: false,
    drv_uncured: 0,
    drv_items: [],
  };
  const kjvMap = {
    'matthew 1:20':
      'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]',
    'john 3:6': 'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.',
    'matthew 1:18':
      'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
    'luke 1:15':
      "For he shall be great in the sight of the Lord, and shall drink neither wine nor strong drink; and he shall be filled with the Holy Ghost, even from his mother's womb.",
    'acts 10:38':
      'How God anointed Jesus of Nazareth with the Holy Ghost and with power: who went about doing good, and healing all that were oppressed of the devil; for God was with him.',
    '1 corinthians 7:5':
      'Defraud ye not one the other, except [it be] with consent for a time, that ye may give yourselves to fasting and prayer; and come together again, that Satan tempt you not for your incontinency.',
    '1 corinthians 7:3':
      'Let the husband render unto the wife due benevolence: and likewise also the wife unto the husband.',
    '1 corinthians 7:4':
      'The wife hath not power of her own body, but the husband: and likewise also the husband hath not power of his own body, but the wife.',
    'matthew 1:25':
      'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
  };
  const rg = runRereadAndGate(
    fakeOutcome,
    [
      { sid: 'S2', rule: 'E-TALLY', line: p1Flagged, four_layer_ok: true },
      { sid: 'S3', rule: 'E-TALLY', line: r94906.flagged_line, four_layer_ok: true },
    ],
    `${s2Line}\n${s3Line}`,
    null,
    [],
    'ODV1-test-ba',
    'panel',
    { rounds: ts49Rounds, kjvMap },
  );
  const s3Log = rg.logs.find(l => l.item === 'S3' && l.rule === 'E-TALLY');
  assert.ok(s3Log, 'expected E-TALLY log for S3');
  assert.equal(s3Log.cure_status, 'UNCURED');
  assert.match(s3Log.cure_reason || '', /WALL-15903 A3/);
  // S3 label-only swap MUST NOT overwrite P2 in final text, while S2 MUST apply cleanly onto P1
  assert.ok(rg.outcome.raw_text.includes(r94906.flagged_line), 'S3 label-only swap must not overwrite P2');
  assert.ok(rg.outcome.raw_text.includes('P1 (D1 vs C1): SPLIT'), 'S2 clearing break must apply onto P1');
  // Non-evicting safety (WALL-15099 V1): S3 UNCURED must NOT queue a NOT APPLIED gate item
  assert.ok(!rg.gate_items.some(g => g.kind === 'NOT APPLIED' && g.src.includes('S3')));
});

// ============================================================================
// Ruling 151 (WALL-15903 A1 + WALL-15910): Approved verbatim prompt additions + 0-byte Plain lock
// ============================================================================

runTest('Ruling 151: exact Commitment 1 & REV50_ORACLE_R41 sentences present, 0 leakage into Plain csys/dsys', () => {
  const c1Sentence =
    'Every DECIDES [L4] or WHY IT FAILS line must quote the round line carrying the meaning it applies; a meaning no round argued is a training import and is struck.';
  assert.ok(POSTURE_PART2.includes(c1Sentence), 'POSTURE_PART2 missing Ruling 151 Commitment 1 sentence');
  assert.ok(JUDGE_ENFORCER_JAGR.includes(c1Sentence), 'JUDGE_ENFORCER_JAGR missing Ruling 151 Commitment 1 sentence');

  const qwtvLine =
    'QUOTED WORDS TO THEIR VERSE. Cite quoted words to the verse that holds them; where a served row cites them by a range, cite that range.';
  const spoLine =
    'SERVED PRESS ORDER. When a served sight gives an answering order for a press, answer in the answering order that sight gives.';
  assert.ok(REV50_ORACLE_R41.includes(qwtvLine), 'REV50_ORACLE_R41 missing QUOTED WORDS TO THEIR VERSE line');
  assert.ok(REV50_ORACLE_R41.includes(spoLine), 'REV50_ORACLE_R41 missing SERVED PRESS ORDER line');

  // Verify Oracle prompts carry both lines while Plain csys/dsys remain 100% byte-identical and leak-free
  const std = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-8: guard text',
    conclusionsText: 'Sight 32: sight text',
  });
  const rev = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    guardsText: 'DG-8: guard text',
    conclusionsText: 'Sight 32: sight text',
  });
  assert.ok(std.dsys.includes(qwtvLine) && std.dsys.includes(spoLine), 'Oracle Defender dsys must include Ruling 151 lines');
  assert.ok(rev.csys.includes(qwtvLine) && rev.csys.includes(spoLine), 'Oracle Challenger csys must include Ruling 151 lines');

  assert.equal(std.csys.includes(qwtvLine), false, 'Plain Challenger csys must NOT contain Ruling 151 Oracle line');
  assert.equal(std.csys.includes(spoLine), false, 'Plain Challenger csys must NOT contain Ruling 151 Oracle line');
  assert.equal(rev.dsys.includes(qwtvLine), false, 'Plain Defender dsys must NOT contain Ruling 151 Oracle line');
  assert.equal(rev.dsys.includes(spoLine), false, 'Plain Defender dsys must NOT contain Ruling 151 Oracle line');

  const sha16 = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
  assert.equal(Buffer.byteLength(std.csys, 'utf8'), 9384, 'Plain csys byte length must stay locked at 9384');
  assert.equal(sha16(std.csys), 'dccd71ee307d4073', 'Plain csys SHA-256 must stay 0-byte locked');
  assert.equal(Buffer.byteLength(rev.dsys, 'utf8'), 9388, 'Plain dsys byte length must stay locked at 9388');
  assert.equal(sha16(rev.dsys), '7f5ad0ecb993c91f', 'Plain dsys SHA-256 must stay 0-byte locked');
});

console.log(`ALL ${passed} WAVE BA v0.63.0 TESTS PASSED`);
