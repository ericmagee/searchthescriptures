import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  gateEvaluateReply,
  extractAnchoredStandingOrConcededClause,
  extractEmbeddedResultAndKeystoneClauses,
  splitCompoundStandingConcededChange,
  type GateItemSpec,
} from '../core/gate.ts';
import {
  applyErt386AndCpdSync,
  applyVetoedRechkLogDowngrade,
  collectEnforcerSeatsUsed,
  isMechanicalValidatorRejection,
} from '../orchestrator/stages_panel.ts';
import {
  BACKUP_ENFORCER_ROSTER,
  PRIMARY_ENFORCER_ROSTER,
  stageAcceptPosture,
  stageResolveSeats,
} from '../orchestrator/stages_intake.ts';
import {
  parseAssumeAndPressReply,
  parseCloseEnforcerReply,
  parseMidDebateGrantsReply,
} from '../orchestrator/stages_rounds.ts';
import {
  buildJudgeContradictionRequests,
  recordJudgeContradictionResults,
} from '../core/qr_and_contradiction.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { POSTURE_HEADS } from '../prompts/panel_prompts.ts';
import type { ModelSeatConfig, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  collectChangedAnswerChecksBetweenTexts,
  collectMovedConcededSidesBetweenTexts,
  collectMovedLinksBetweenTexts,
  extractWhichHoldsSide,
  runRereadAndGate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import type { DebateRounds, JudgeSeatOutcome } from '../core/types.ts';

function loadTs48Data() {
  const dir = path.resolve(process.cwd(), 'inputs/run_ts48');
  const res = JSON.parse(fs.readFileSync(path.join(dir, 'debate_results.json'), 'utf8'));
  const jud = JSON.parse(fs.readFileSync(path.join(dir, 'debate_judgments.json'), 'utf8'));
  const enf = JSON.parse(fs.readFileSync(path.join(dir, 'debate_enforcer_log.json'), 'utf8'));
  const kjvArr = JSON.parse(
    fs.readFileSync(path.resolve(process.cwd(), 'inputs/kjv_witnesses_live.json'), 'utf8'),
  );
  const kjvMap = new Map<string, string>();
  for (const row of kjvArr) {
    if (row?.ref && row?.text) kjvMap.set(String(row.ref).toLowerCase(), String(row.text));
  }
  const rounds: DebateRounds = {
    CR1: res.claude_r1 || '',
    DR1: res.engine_r1 || '',
    CR2: res.claude_r2 || '',
    DR2: res.engine_r2 || '',
    CR3: res.engine_r3 || '',
    DR3: res.challenger_r3 || '',
    CR4: res.defender_r4 || '',
    DR4: res.challenger_r4 || '',
  };
  return { res, jud, enf, rounds, kjvMap };
}

// =========================================================================
// Test 1: SERVICE_VERSION bump to 0.62.0
// =========================================================================
assert.match(SERVICE_VERSION, /^0\.(?:6[2-9]|[7-9]\d+)\.\d+$/, `SERVICE_VERSION must be >= 0.62.0 (got ${SERVICE_VERSION})`);

// =========================================================================
// Test 2: BUG-R48-1 -- Replay real TS48 GPT-6.1 Terra (1511) Gate [94682..94684]
// =========================================================================
{
  const { jud, enf, rounds, kjvMap } = loadTs48Data();
  const qwen = jud.find((j: any) => j.id === 1509);
  const sol = jud.find((j: any) => j.id === 1510);
  const terra = jud.find((j: any) => j.id === 1511);
  const g1Row = enf.find((e: any) => e.id === 94682);
  const g2Row = enf.find((e: any) => e.id === 94683);
  const g3Row = enf.find((e: any) => e.id === 94684);
  assert.ok(qwen && sol && terra && g1Row && g2Row && g3Row, 'TS48 fixture rows must exist');

  // Reconstruct Terra's exact pre-Gate judgment text by restoring L11 & L18 from the stored flagged_line
  // and removing trailing [AUDIT v61...] / [AUDIT v63...] lines added at final scoring.
  const preGateLines = String(terra.verdict_raw)
    .split('\n')
    .filter(l => !/^\s*\[AUDIT\s+v(?:61|63):/i.test(l));
  const l11Idx = preGateLines.findIndex(l => /^\s*WHICH\s+HOLDS\s*:/i.test(l));
  const l18Idx = preGateLines.findIndex(l => /Premise\s+5\s+is\s+spared/i.test(l));
  assert.ok(l11Idx >= 0 && l18Idx >= 0, 'Expected corrupted L11 and L18 in stored TS48 1511');
  preGateLines[l11Idx] = g3Row.flagged_line;
  preGateLines[l18Idx] = g1Row.flagged_line;
  const preGateText = preGateLines.join('\n');

  const gateItems: GateItemSpec[] = [
    {
      gid: 'G1',
      kind: 'E-GATE B7',
      src: 'E-GATE B7',
      key: 'E-GATE B7|CHALLENGER|1',
      lines: [g1Row.flagged_line],
      live: true,
      soft: true,
      eviction_tier: 'SOFT',
      b7: { side: 'CHALLENGER', prem: 1, tag: 'UNEXHIBITED' },
      why: 'Premise 1 answered',
      four_layer_ok: true,
    },
    {
      gid: 'G2',
      kind: 'E-GATE B7',
      src: 'E-GATE B7',
      key: 'E-GATE B7|CHALLENGER|5',
      lines: [g2Row.flagged_line],
      live: true,
      soft: true,
      eviction_tier: 'SOFT',
      b7: { side: 'CHALLENGER', prem: 5, tag: 'UNEXHIBITED' },
      why: 'Premise 5 answered',
      four_layer_ok: true,
    },
    {
      gid: 'G3',
      kind: 'SCK624 E-WHL',
      src: 'E-SCK',
      key: 'SCK624|E-WHL|S5',
      lines: [g3Row.flagged_line],
      live: true,
      soft: true,
      eviction_tier: 'SOFT',
      why: 'WHICH HOLDS disagrees with standing',
      four_layer_ok: true,
    },
  ];

  // Run gateEvaluateReply with Terra's EXACT verbatim TS48 Gate reply (g1Row.full_reply)
  const evalRes = gateEvaluateReply(preGateText, gateItems, String(g1Row.full_reply), rounds);
  assert.equal(evalRes.res.find(r => r.gid === 'G1')?.cured, true, 'G1 must cure');
  assert.equal(evalRes.res.find(r => r.gid === 'G2')?.cured, true, 'G2 must cure');
  assert.equal(evalRes.res.find(r => r.gid === 'G3')?.cured, true, 'G3 must cure');

  // WALL-15895 Item 1: Immediately after gateEvaluateReply (BEFORE syncPostSendBackJudgmentLines),
  // G3's embedded RESULT: CHALLENGER WINS and KEYSTONE: D6 -- STANDS on WHICH HOLDS: MUST already
  // sync standalone RESULT: (L12) and standalone KEYSTONE: (L14) with 0 contradictory lines remaining.
  const postGateRawLines = evalRes.T1.split('\n').map(l => l.trim());
  assert.ok(
    postGateRawLines.some(l => /^WHICH\s+HOLDS\s*:\s*CHALLENGER\b/i.test(l)),
    'WALL-15895 Item 1: WHICH HOLDS must hold CHALLENGER immediately after gateEvaluateReply',
  );
  assert.ok(
    postGateRawLines.some(l => /^RESULT\s*:\s*CHALLENGER\s+WINS\b/i.test(l)),
    'WALL-15895 Item 1: standalone RESULT line must sync to RESULT: CHALLENGER WINS immediately after gateEvaluateReply',
  );
  assert.ok(
    !postGateRawLines.some(l => /^RESULT\s*:\s*UNDERDETERMINED\b/i.test(l)),
    'WALL-15895 Item 1: stale standalone RESULT: UNDERDETERMINED must not remain after gateEvaluateReply',
  );
  assert.ok(
    postGateRawLines.some(l => /^KEYSTONE\s*:\s*D6\s*--\s*STANDS\b/i.test(l)),
    'WALL-15895 Item 1: standalone KEYSTONE line must sync to KEYSTONE: D6 -- STANDS immediately after gateEvaluateReply',
  );
  assert.ok(
    !postGateRawLines.some(l => /^KEYSTONE\s*:\s*D6\s*--\s*BROKEN\b/i.test(l)),
    'WALL-15895 Item 1: stale standalone KEYSTONE: D6 -- BROKEN must not remain after gateEvaluateReply',
  );

  const movedLinks = new Set(collectMovedLinksBetweenTexts(preGateText, evalRes.T1));
  const movedConcededSides = new Set(collectMovedConcededSidesBetweenTexts(preGateText, evalRes.T1));
  const changedAcs = collectChangedAnswerChecksBetweenTexts(preGateText, evalRes.T1);
  assert.ok(movedConcededSides.has('CHALLENGER'), 'CHALLENGER must be detected in movedConcededSides');

  const synced = syncPostSendBackJudgmentLines(evalRes.T1, {
    movedLinks,
    movedConcededSides,
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
    whichHoldsChanged: extractWhichHoldsSide(preGateText) !== extractWhichHoldsSide(evalRes.T1),
    changedAnswerChecks: changedAcs,
    rounds,
  }).text;

  // Verify anchored L18, updated L17, reconciled L14 KEYSTONE STANDS, and RESULT: CHALLENGER WINS
  const syncedLines = synced.split('\n');
  assert.ok(
    syncedLines.some(l => /^CHALLENGER CONCEDED LINKS:\s*1\b/i.test(l.trim())),
    'L18 must start cleanly with CHALLENGER CONCEDED LINKS: 1',
  );
  assert.ok(
    syncedLines.some(l => /^CHALLENGE STANDING:\s*PROP-DEPENDENT\b/i.test(l.trim())),
    'L17 must update to CHALLENGE STANDING: PROP-DEPENDENT',
  );
  assert.ok(
    !syncedLines.some(l => /^CHALLENGE STANDING:\s*COLLAPSED\b/i.test(l.trim())),
    'Stale CHALLENGE STANDING: COLLAPSED must be gone',
  );
  assert.ok(
    syncedLines.some(l => /^KEYSTONE:\s*D6\s*--\s*STANDS\b/i.test(l.trim())),
    'Stale standalone KEYSTONE: D6 -- BROKEN must reconcile to STANDS (BUG-R48-3)',
  );
  assert.ok(
    syncedLines.some(l => /^RESULT:\s*CHALLENGER WINS\b/i.test(l.trim())),
    'Stale L12 RESULT: UNDERDETERMINED must sync to RESULT: CHALLENGER WINS',
  );

  // Run applyErt386AndCpdSync (pass 1 + pass 2 idempotency) + runScorePanel across all 3 TS48 seats
  const mkOutcome = (j: any, rawText: string): JudgeSeatOutcome => ({
    seat: j.seat === 'chatgpt' || j.judge_model?.includes('terra') ? 'chatgpt' : j.judge_model?.includes('qwen') ? 'qwen4max' : 'sol',
    api_model: j.judge_model,
    status: 'SEATED',
    framework_verdict: j.verdict_tag,
    defense_standing: j.defense_standing,
    conceded_links: j.conceded_links,
    challenge_standing: j.challenge_standing,
    challenger_conceded_links: j.challenger_conceded_links,
    drv_uncured: 0,
    raw_text: rawText,
    audit_marks: [],
  });

  // Run full production runRereadAndGate end-to-end on TS48 Terra pre-Gate text + exact Gate reply!
  const rgTerra = runRereadAndGate(
    mkOutcome(terra, preGateText),
    [],
    null,
    String(g1Row.full_reply),
    [],
    'ODV1-mxrzhh7p-zdpe3226',
    'panel',
    { rounds, kjvMap, groundedGateItems: gateItems, isLateGate: false },
  );
  const p1 = applyErt386AndCpdSync(rgTerra.outcome, [], null, rounds);
  const p2 = applyErt386AndCpdSync(p1, [], null, rounds);
  assert.equal(p2.raw_text, p1.raw_text, 'applyErt386AndCpdSync must remain byte-idempotent');
  assert.equal(p1.defense_standing, 'COLLAPSED');
  assert.equal(p1.conceded_links, 4);
  assert.equal(p1.challenge_standing, 'PROP-DEPENDENT');
  assert.equal(p1.challenger_conceded_links, 1);
  assert.match(p1.raw_text, /\[AUDIT v61:[^\]]*WORD:\s*CHALLENGER WINS\b/i);

  const qwenSeat = applyErt386AndCpdSync(mkOutcome(qwen, qwen.verdict_raw), [], null, rounds);
  const solSeat = applyErt386AndCpdSync(mkOutcome(sol, sol.verdict_raw), [], null, rounds);
  const score = runScorePanel({
    run_token: 'ODV1-mxrzhh7p-zdpe3226',
    judgments: [qwenSeat, solSeat, p1],
  });
  assert.equal(score.outcome, 'CHALLENGER PREVAILS', 'TS48 replay must be CHALLENGER PREVAILS');
  assert.equal(score.panel_split, '2-1', 'TS48 replay split must be 2-1');
  assert.equal(score.defender_conceded_total, 14);
  assert.equal(score.challenger_conceded_total, 4);
  assert.deepEqual(score.consistency_flags, []);
}

// =========================================================================
// Test 3: BUG-R48-1 -- Label-preserving dedup & single-header anchor extraction
// =========================================================================
{
  const extracted = extractAnchoredStandingOrConcededClause(
    'Premise 5 is spared: [DR3] distinguishes filled with from of. CHALLENGER CONCEDED LINKS: 1 -- premise 6',
    'CHALLENGER CONCEDED LINKS',
  );
  assert.equal(extracted, 'CHALLENGER CONCEDED LINKS: 1 -- premise 6');

  const compound = splitCompoundStandingConcededChange(
    'Premise 5 is spared: [DR3] exhibits layers. CHALLENGER CONCEDED LINKS: 1 -- premise 6; CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1.',
  );
  assert.ok(compound && compound.length === 2);
  assert.equal(compound[0].label, 'CHALLENGER CONCEDED LINKS');
  assert.match(compound[0].line, /^CHALLENGER CONCEDED LINKS:\s*1/i);
  assert.equal(compound[1].label, 'CHALLENGE STANDING');
  assert.match(compound[1].line, /^CHALLENGE STANDING:\s*PROP-DEPENDENT/i);

  // Even if G2 has NO embedded label at all (pure prose), it MUST NOT overwrite G1's anchored header
  const baseText = [
    'CHALLENGE STANDING: COLLAPSED -- L=6 c=3',
    'CHALLENGER CONCEDED LINKS: 3 -- Premise 1: UNEXHIBITED. Premise 5: UNEXHIBITED. Premise 6: UNEXHIBITED.',
  ].join('\n');
  const items: GateItemSpec[] = [
    {
      gid: 'G1',
      kind: 'E-GATE B7',
      src: 'E-GATE B7',
      key: 'E-GATE B7|CHALLENGER|1',
      lines: ['CHALLENGER CONCEDED LINKS: 3 -- Premise 1: UNEXHIBITED. Premise 5: UNEXHIBITED. Premise 6: UNEXHIBITED.'],
      b7: { side: 'CHALLENGER', prem: 1, tag: 'UNEXHIBITED' },
      why: 'P1 spared',
      four_layer_ok: true,
    },
    {
      gid: 'G2',
      kind: 'E-GATE B7',
      src: 'E-GATE B7',
      key: 'E-GATE B7|CHALLENGER|5',
      lines: ['CHALLENGER CONCEDED LINKS: 3 -- Premise 1: UNEXHIBITED. Premise 5: UNEXHIBITED. Premise 6: UNEXHIBITED.'],
      b7: { side: 'CHALLENGER', prem: 5, tag: 'UNEXHIBITED' },
      why: 'P5 spared',
      four_layer_ok: true,
    },
  ];
  const reply = [
    'GATE: G1 || CHANGE TO: CHALLENGER CONCEDED LINKS: 1 -- Premise 1 and 5 spared; premise 6 remains. || [L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." | [L2] ginosko (G1097) | [L3] Matthew 1:24 "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:" | [L4] Premise 1 answered with full sequence.',
    'GATE: G2 || CHANGE TO: Premise 5 is spared because DR3 distinguishes the prepositions cleanly. || [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L2] ek (G1537) | [L3] Luke 1:15 "and he shall be filled with the Holy Ghost, even from his mother\'s womb." | [L4] Premise 5 distinguishes origin from filling.',
  ].join('\n');
  const ev = gateEvaluateReply(baseText, items, reply, {});
  assert.ok(
    ev.T1.split('\n').some(l => /^CHALLENGER CONCEDED LINKS:\s*1\b/i.test(l)),
    'Unanchored G2 prose must NEVER overwrite anchored G1 CHALLENGER CONCEDED LINKS line',
  );
  assert.equal(ev.res.find(r => r.gid === 'G1')?.cured, true);
  assert.equal(ev.res.find(r => r.gid === 'G2')?.cured, true);
}

// =========================================================================
// Test 4: BUG-R48-2 -- isMechanicalValidatorRejection ignores E-LAY KEEP handoffs
// =========================================================================
{
  assert.equal(
    isMechanicalValidatorRejection('SEND-BACK KEEP rejected on E-LAY (routed to Gate E-LAY)', 'E-LAY'),
    false,
    'Valid E-LAY KEEP Gate handoff must NOT trigger mechanical format retry',
  );
  assert.equal(
    isMechanicalValidatorRejection('SEND-BACK KEEP rejected on E-LAY (routed to Gate E-LAY)', 'E-GATE'),
    false,
  );
  assert.equal(
    isMechanicalValidatorRejection('[L4] is 155 chars. L4 field length MAX is 130 char.', 'E-LAY'),
    true,
    'Genuine L4 cap violation on E-LAY must still retry',
  );
  assert.equal(
    isMechanicalValidatorRejection('lacks substantive [L1]+[L3]+[L4] four-layer grounding', 'E-LAY'),
    true,
    'Genuine missing layers violation on E-LAY must still retry',
  );
}

// =========================================================================
// Test 5: BUG-R48-3 -- Post-Gate K-RECHK (K-SC) -> lateGateItems & genuine BROKEN untouched
// =========================================================================
{
  // (a) Genuine DEFENDER LINK BROKEN on D6 keeps KEYSTONE: D6 -- BROKEN untouched
  const brokenText = [
    'P5: D6 vs C6 -- DEFENDER LINK BROKEN',
    'D6 vs C6: DEFENDER LINK BROKEN -- textual collision broken.',
    'KEYSTONE: D6 -- BROKEN -- P5 broke D6.',
    'CLAUSE: BROKEN-1 -- n=6 w=0 k=1',
  ].join('\n');
  const kept = syncPostSendBackJudgmentLines(brokenText, {
    movedLinks: new Set(),
    movedConcededSides: new Set(),
    origVerdict: 'BROKEN',
    syncStandingAndResult: true,
  }).text;
  assert.ok(
    kept.split('\n').some(l => /^KEYSTONE:\s*D6\s*--\s*BROKEN\b/i.test(l)),
    'Genuine DEFENDER LINK BROKEN on D6 must NEVER flip KEYSTONE BROKEN to STANDS',
  );

  // (b) Post-Gate K-RECHK (K-SC) newly introduced on a Gate rewrite queues into lateGateItems as SOFT
  const preGateClean = [
    'P1: D1 vs C1',
    'D1 vs C1: UNDERDETERMINED -- neither side breaks the other.',
    'P5: D6 vs C6',
    'D6 vs C6: UNDERDETERMINED -- neither side breaks the other.',
    'WHICH HOLDS: CHALLENGER',
    'RESULT: CHALLENGER WINS',
    'CLAUSE: PARTIAL-2 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- no collision broke D6.',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CONCEDED LINKS: 2 -- Premise 1: CONCEDED (stated). Premise 2: CONCEDED (stated).',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
  ].join('\n');
  const dummyOutcome: JudgeSeatOutcome = {
    seat: 'chatgpt',
    api_model: 'openai/gpt-6.1-terra',
    status: 'SEATED',
    framework_verdict: 'PARTIAL',
    defense_standing: 'COLLAPSED',
    conceded_links: 2,
    challenge_standing: 'SELF-SUPPORTED',
    challenger_conceded_links: 0,
    drv_uncured: 0,
    raw_text: preGateClean,
    audit_marks: [],
  };
  const gateInputItems: GateItemSpec[] = [
    {
      gid: 'G1',
      kind: 'E-LAY',
      src: 'E-LAY',
      key: 'E-LAY|KEYSTONE|D6',
      lines: ['KEYSTONE: D6 -- STANDS -- no collision broke D6.'],
      live: true,
      soft: true,
      eviction_tier: 'SOFT',
      why: 'Add layers to KEYSTONE',
      four_layer_ok: true,
    },
  ];
  const badGateReply =
    'GATE: G1 || CHANGE TO: KEYSTONE: D6 -- BROKEN -- P5; [L1] Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda" | [L2] prodelos (G4271) | [L3] Luke 2:4 "of the house and lineage of David" | [L4] D6 fails. || [L1] Hebrews 7:14 | [L3] Luke 2:4 | [L4] Updated keystone.';
  const { rounds: ts48Rounds, kjvMap: ts48KjvMap } = loadTs48Data();
  const rg = runRereadAndGate(
    dummyOutcome,
    [],
    null,
    badGateReply,
    [],
    'ODV1-test',
    'panel',
    { rounds: ts48Rounds, kjvMap: ts48KjvMap, groundedGateItems: gateInputItems, isLateGate: false },
  );
  const lateKsc = rg.late_gate_items.find(x => x.key.startsWith('LATE_RECHK|K-SC|'));
  assert.ok(lateKsc, 'Post-Gate K-RECHK (K-SC) must be queued into lateGateItems');
  assert.equal(lateKsc.soft, true);
  assert.equal(lateKsc.eviction_tier, 'SOFT');
  assert.equal(lateKsc.four_layer_ok, false);
}

// =========================================================================
// Test 6: TRUTH App Dashboard Card Fix (vercel-dashboard/public/odv1.js)
// =========================================================================
{
  const { res, jud } = loadTs48Data();
  const odv1Code = fs.readFileSync(
    path.resolve(process.cwd(), 'vercel-dashboard/public/odv1.js'),
    'utf8',
  );
  let lastSheetHtml = '';
  let lastListHtml = '';
  const sandbox: any = {
    TABS: [['challenger', 'Challenger']],
    cur: 'odv1',
    setupCtl: () => {},
    loadTab: () => {},
    clrErr: () => {},
    esc: (s: unknown) =>
      String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;'),
    turn: (title: string, cls: string, body: string) => `<div class="${cls}"><h4>${title}</h4><div>${body}</div></div>`,
    empty: () => '<div>empty</div>',
    listHTML: (h: string) => {
      lastListHtml = h;
    },
    fail: () => {},
    sheetFail: () => {},
    showErr: () => {},
    document: {
      getElementById: (id: string) =>
        id === 'sheet'
          ? {
              set innerHTML(v: string) {
                lastSheetHtml = v;
              },
            }
          : { classList: { add: () => {} }, innerHTML: '', value: '' },
    },
    window: {},
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    rpc: (name: string) => {
      if (name === 'odv1_by_id') {
        return Promise.resolve({
          id: res.id,
          topic: res.topic,
          defender_engine: 'claude',
          defender_profile: 'plain',
          defender_model: 'claude-sonnet-5-5',
          challenger_engine: 'claude',
          challenger_profile: 'oracle',
          challenger_model: 'claude-sonnet-5-5',
          outcome: res.outcome,
          panel_verdict: res.panel_verdict,
          panel_split: res.panel_split,
          created_at: res.created_at,
          run_token: res.run_token,
          def_r1: 'd1',
          cha_r1: 'c1',
          def_r2: 'd2',
          cha_r2: 'c2',
          def_r3: 'd3',
          cha_r3: 'c3',
          def_r4: 'd4',
          cha_r4: 'c4',
          judges: jud.map((j: any) => {
            const jm = String(j.judge_model || j.model || '');
            return {
              seat: j.judge_seat || j.seat || (jm.includes('qwen') ? 'qwen4max' : jm.includes('terra') ? 'chatgpt' : 'sol'),
              model: jm,
              verdict: j.verdict_tag,
              defense_standing: j.defense_standing,
              challenge_standing: j.challenge_standing,
              verdict_raw: j.verdict_raw,
            };
          }),
        });
      }
      if (name === 'odv1_debates') {
        return Promise.resolve([
          {
            id: 9001,
            topic: '3-0 Broken List Card Test',
            defender_engine: 'minimax4',
            defender_profile: 'oracle',
            defender_model: 'minimax/minimax-m4',
            challenger_engine: 'spark',
            challenger_profile: 'plain',
            challenger_model: 'meta/muse-spark',
            panel_verdict: 'BROKEN',
            created_at: '2026-12-17T12:00:00Z',
            judges: [
              { seat: 'sol', model: 'openai/gpt-6.1-sol', verdict: 'BROKEN' },
              { seat: 'qwen4max', model: 'qwen/qwen4-max', verdict: 'BROKEN' },
              { seat: 'chatgpt', model: 'openai/gpt-6.1-terra', verdict: 'BROKEN' },
            ],
          },
          {
            id: 9002,
            topic: 'Mixed Partial List Card Test',
            defender_engine: 'minimax4',
            defender_profile: 'plain',
            defender_model: 'minimax/minimax-m4',
            challenger_engine: 'spark',
            challenger_profile: 'oracle',
            challenger_model: 'meta/muse-spark',
            panel_verdict: 'PARTIAL',
            created_at: '2026-12-17T13:00:00Z',
            judges: [
              { seat: 'sol', model: 'openai/gpt-6.1-sol', verdict: 'HELD' },
              { seat: 'qwen4max', model: 'qwen/qwen4-max', verdict: 'PARTIAL' },
              { seat: 'chatgpt', model: 'openai/gpt-6.1-terra', verdict: 'BROKEN' },
            ],
          },
        ]);
      }
      return Promise.resolve([]);
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(odv1Code, sandbox);

  const ts48Judges = jud.map((j: any) => {
    const jm = String(j.judge_model || j.model || '');
    return {
      seat: j.judge_seat || j.seat || (jm.includes('qwen') ? 'qwen4max' : jm.includes('terra') ? 'chatgpt' : 'sol'),
      model: jm,
      verdict: j.verdict_tag,
      defense_standing: j.defense_standing,
      challenge_standing: j.challenge_standing,
      verdict_raw: j.verdict_raw,
    };
  });

  const words = ts48Judges.map((j: any) => sandbox.odJudgeWord(j));
  assert.deepEqual(words, ['UNDERDETERMINED', 'CHALLENGER WINS', 'UNDERDETERMINED']);
  assert.equal(sandbox.odOutcomeSplit(ts48Judges, '2-1'), '0-1-2', 'TS48 split must be 0-1-2, not stale 2-1');

  // TS47 1-1-1 split
  const ts47Mock = [
    { verdict: 'PARTIAL', verdict_raw: '[AUDIT v61: ENGINE RESULT -- WORD: UNDERDETERMINED]' },
    { verdict: 'HELD', verdict_raw: '[AUDIT v61: ENGINE RESULT -- WORD: DEFENDER WINS]' },
    { verdict: 'PARTIAL', verdict_raw: '[AUDIT v61: ENGINE RESULT -- WORD: CHALLENGER WINS]' },
  ];
  assert.equal(sandbox.odOutcomeSplit(ts47Mock, '2-1'), '1-1-1');

  // Post-BUG-R48-1 2-1 CHALLENGER PREVAILS split
  const fixedMock = [
    { verdict: 'PARTIAL', verdict_raw: '[AUDIT v61: ENGINE RESULT -- WORD: UNDERDETERMINED]' },
    { verdict: 'BROKEN', verdict_raw: '[AUDIT v61: ENGINE RESULT -- WORD: CHALLENGER WINS]' },
    { verdict: 'BROKEN', verdict_raw: '[AUDIT v61: ENGINE RESULT -- WORD: CHALLENGER WINS]' },
  ];
  assert.equal(sandbox.odOutcomeSplit(fixedMock, '2-1'), '2-1');

  // Zero PARTIAL badges in odPanelDisp / odJudgeWord / odTagCls
  assert.equal(sandbox.odPanelDisp({ outcome: '', panel_verdict: 'PARTIAL' }), 'UNDERDETERMINED');
  assert.equal(sandbox.odTagCls('DEFENDER WINS'), 't-green');
  assert.equal(sandbox.odTagCls('CHALLENGER WINS'), 't-red');
  assert.equal(sandbox.odTagCls('UNDERDETERMINED'), 't-gold');

  // Render full modal HTML via odOpen and check rendered badges & copy
  sandbox.odOpen(res.id);
  await new Promise(resolve => setImmediate(resolve));
  assert.match(lastSheetHtml, /Panel:\s*UNDERDETERMINED\s*\(0-1-2\)/);
  assert.match(lastSheetHtml, />CHALLENGER WINS<\/span>/);
  assert.match(lastSheetHtml, />UNDERDETERMINED<\/span>/);
  assert.match(lastSheetHtml, /each judge&#39;s chain-survival outcome|each judge's chain-survival outcome/);
  assert.ok(!/>PARTIAL<\/span>/i.test(lastSheetHtml), 'Rendered modal must contain ZERO PARTIAL badges');
  assert.ok(!/Panel:\s*(?:BROKEN|PARTIAL)\s*\(2-1\)/i.test(lastSheetHtml), 'Rendered modal must NOT show stale BROKEN (2-1)');
  assert.ok(!/a grade of the defender's chain/i.test(lastSheetHtml), 'Obsolete pre-Option-1 card copy must be removed');

  // DEF-WAZ-2: loadOdv1List (where odv1_debates returns only {seat, model, verdict} with NO verdict_raw/standings)
  // must preserve BROKEN (never falsely mislabel 3-0 BROKEN judges as UNDERDETERMINED) while still sanitizing PARTIAL -> UNDERDETERMINED.
  sandbox.loadOdv1List('');
  await new Promise(resolve => setImmediate(resolve));
  assert.match(lastListHtml, /GPT-6\.1 Sol BROKEN &middot; Qwen 4 Max BROKEN &middot; GPT-6\.1 Terra BROKEN/);
  assert.match(lastListHtml, /Panel: BROKEN<\/span>/);
  assert.match(lastListHtml, /GPT-6\.1 Sol DEFENDER WINS &middot; Qwen 4 Max UNDERDETERMINED &middot; GPT-6\.1 Terra BROKEN/);
  assert.match(lastListHtml, /Panel: UNDERDETERMINED<\/span>/);
  assert.ok(!/\bPARTIAL\b/.test(lastListHtml), 'List cards must contain ZERO PARTIAL tokens');
}

// =========================================================================
// Test 7: DEF-WAZ-1 -- Ergo-vetoed E-RECHK log downgrade persists across postGate/finalNoGate & never re-queues into lateGateItems
// =========================================================================
{
  // (a) Direct applyVetoedRechkLogDowngrade targets ONLY vetoed item ID, preserves grounded sibling, and is idempotent
  const mockLogs: any[] = [
    {
      kind: 'send_back',
      rule: 'K-RECHK',
      item: 'R1',
      cure_status: 'RECORD-ONLY',
      cure_reason: 'K-RECHK (K-SC, SOFT non-evicting) newly introduced on send-back rewrite (routed to Gate): KEYSTONE BROKEN',
    },
    {
      kind: 'send_back',
      rule: 'K-RECHK',
      item: 'R2',
      cure_status: 'RECORD-ONLY',
      cure_reason: 'K-RECHK (K-SC, SOFT non-evicting) newly introduced on send-back rewrite (routed to Gate): KEYSTONE BROKEN',
    },
  ];
  assert.equal(applyVetoedRechkLogDowngrade(mockLogs, ['E-RECHK|K-SC|R1']), 1);
  assert.match(mockLogs[0].cure_reason, /^GATE CANDIDATE HELD\/VETOED \(E-ERGO-OVERSIGHT\):/);
  assert.ok(!/\(routed to Gate\)/i.test(mockLogs[0].cure_reason));
  assert.match(mockLogs[1].cure_reason, /\(routed to Gate\)/i, 'Grounded sibling K-RECHK row must remain untouched');
  assert.equal(applyVetoedRechkLogDowngrade(mockLogs, ['E-RECHK|K-SC|R1']), 0, 'Second pass must be idempotent');

  // (b) End-to-end runRereadAndGate: Send-Back introduces K-RECHK (K-SC); Ergo vetoes it via vetoedPrimaryGateKeys.
  // Both postGate (another Gate item runs) AND finalNoGate (groundedGateItems: []) must emit downgraded K-RECHK telemetry
  // and postGateTotalRechk must NOT re-queue the vetoed K-SC item into late_gate_items.
  const { rounds: ts48Rounds, kjvMap: ts48KjvMap } = loadTs48Data();
  const baseJudgment = [
    'P1: D1 vs C1',
    'D1 vs C1: UNDERDETERMINED -- neither side breaks the other.',
    'P5: D6 vs C6',
    'D6 vs C6: UNDERDETERMINED -- neither side breaks the other.',
    'WHICH HOLDS: CHALLENGER',
    'RESULT: CHALLENGER WINS',
    'CLAUSE: PARTIAL-2 -- n=6 w=0 k=0',
    'KEYSTONE: D6 -- STANDS -- no collision broke D6.',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=2',
    'CONCEDED LINKS: 2 -- Premise 1: CONCEDED (stated). Premise 2: CONCEDED (stated).',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
  ].join('\n');
  const seatOutcome: JudgeSeatOutcome = {
    seat: 'chatgpt',
    api_model: 'openai/gpt-6.1-terra',
    status: 'SEATED',
    framework_verdict: 'PARTIAL',
    defense_standing: 'COLLAPSED',
    conceded_links: 2,
    challenge_standing: 'SELF-SUPPORTED',
    challenger_conceded_links: 0,
    drv_uncured: 0,
    raw_text: baseJudgment,
    audit_marks: [],
  };
  const sbItems = [
    {
      sid: 'S1',
      rule: 'E-LAY',
      line: 'KEYSTONE: D6 -- STANDS -- no collision broke D6.',
      why: 'Add four layers to KEYSTONE',
      four_layer_ok: true,
    },
  ];
  const sbReplyIntroducingKsc =
    'SENDBACK: S1 || CHANGE TO: KEYSTONE: D6 -- BROKEN -- D6 vs C6; [L1] Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda" | [L2] prodelos (G4271) | [L3] Luke 2:4 "of the house and lineage of David" | [L4] D6 fails. || [L1] Hebrews 7:14 | [L3] Luke 2:4 | [L4] Updated keystone.';

  const preGate = runRereadAndGate(
    seatOutcome,
    sbItems,
    sbReplyIntroducingKsc,
    null,
    [],
    'ODV1-test-veto',
    'panel',
    { rounds: ts48Rounds, kjvMap: ts48KjvMap },
  );
  const kscGateCand = preGate.gate_items.find(g => g.src === 'E-RECHK' && g.key.startsWith('E-RECHK|K-SC|'));
  assert.ok(kscGateCand, 'Pre-Gate must detect newly introduced K-RECHK (K-SC) candidate from Send-Back');

  // Case 1: finalNoGate (all Gate candidates vetoed -> groundedGateItems: [])
  const finalNoGate = runRereadAndGate(
    seatOutcome,
    sbItems,
    sbReplyIntroducingKsc,
    null,
    [],
    'ODV1-test-veto',
    'panel',
    {
      rounds: ts48Rounds,
      kjvMap: ts48KjvMap,
      groundedGateItems: [],
      vetoedPrimaryGateKeys: [kscGateCand.key],
    },
  );
  const noGateRechkRows = finalNoGate.logs.filter(l => l.rule === 'K-RECHK');
  assert.ok(noGateRechkRows.length > 0, 'finalNoGate must still record K-RECHK row');
  for (const row of noGateRechkRows) {
    assert.match(String(row.cure_reason || ''), /^GATE CANDIDATE HELD\/VETOED \(E-ERGO-OVERSIGHT\):/);
    assert.ok(!/\(routed to Gate\)/i.test(String(row.cure_reason || '')), 'finalNoGate K-RECHK row must not claim (routed to Gate)');
  }

  // Case 2: postGate (another unrelated Gate item runs while K-SC was vetoed by Ergo)
  const unrelatedGateItem: GateItemSpec = {
    gid: 'G1',
    kind: 'E-LAY',
    src: 'E-LAY',
    key: 'E-LAY|D1|C1',
    lines: ['D1 vs C1: UNDERDETERMINED -- neither side breaks the other.'],
    live: true,
    soft: true,
    eviction_tier: 'SOFT',
    why: 'Add layers to D1 vs C1',
    four_layer_ok: true,
  };
  const unrelatedGateReply =
    'GATE: G1 || CHANGE TO: D1 vs C1: UNDERDETERMINED -- [L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L2] ginosko (G1097) | [L3] Matthew 1:24 "and took unto him his wife" | [L4] Neither link broken. || [L1] Matthew 1:25 | [L3] Matthew 1:24 | [L4] Added layers.';
  const postGate = runRereadAndGate(
    seatOutcome,
    sbItems,
    sbReplyIntroducingKsc,
    unrelatedGateReply,
    [],
    'ODV1-test-veto',
    'panel',
    {
      rounds: ts48Rounds,
      kjvMap: ts48KjvMap,
      groundedGateItems: [unrelatedGateItem],
      vetoedPrimaryGateKeys: [kscGateCand.key],
    },
  );
  const postGateRechkRows = postGate.logs.filter(l => l.rule === 'K-RECHK');
  assert.ok(postGateRechkRows.length > 0, 'postGate must still record K-RECHK row');
  for (const row of postGateRechkRows) {
    assert.match(String(row.cure_reason || ''), /^GATE CANDIDATE HELD\/VETOED \(E-ERGO-OVERSIGHT\):/);
    assert.ok(!/\(routed to Gate\)/i.test(String(row.cure_reason || '')), 'postGate K-RECHK row must not claim (routed to Gate)');
  }
  assert.equal(
    postGate.late_gate_items.some(lg => lg.key.startsWith('LATE_RECHK|K-SC|')),
    false,
    'Ergo-vetoed primary E-RECHK (K-SC) must NOT be re-queued into late_gate_items by postGateTotalRechk',
  );
}

// =========================================================================
// Test 8: Ruling 145 -- DeepSeek V4.1 Flash 1214 as Backup/Oversight Enforcer (enforcer2) + Em/En Dash Hardening + Offline SQL
// =========================================================================
{
  assert.deepEqual(
    [...PRIMARY_ENFORCER_ROSTER],
    ['sol62', 'deepseek', 'ergo', 'spark', 'qwen4max', 'minimax4', 'neon', 'grok'],
  );
  assert.deepEqual([...BACKUP_ENFORCER_ROSTER], [...PRIMARY_ENFORCER_ROSTER]);

  const liveShapeCatalog: ModelSeatConfig[] = [
    { seat: 'claude_synthesis', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, can_judge: false, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'sol', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-sol', active: true, can_judge: true, can_debate: true, jfl_move: true, max_tokens: 32000 },
    { seat: 'qwen4max', fam: 'qwen', family: 'qwen', api_model: 'qwen-4-max', active: true, can_judge: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'chatgpt', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-terra', active: true, can_judge: true, jfl_move: true, max_tokens: 32000 },
    { seat: 'grok', fam: 'grok', family: 'grok', api_model: 'grok-4.7', active: true, can_judge: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'deepseek', fam: 'deepseek', family: 'deepseek', api_model: 'deepseek-flash', active: true, can_judge: true, jfl_move: false, max_tokens: 384000 },
    { seat: 'spark', fam: 'meta', family: 'meta', api_model: 'meta-muse-spark', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 32000 },
    { seat: 'glm54', fam: 'zai', family: 'zai', api_model: 'glm-5.4', active: true, can_judge: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'minimax4', fam: 'minimax', family: 'minimax', api_model: 'minimax-m4', active: true, can_judge: true, can_debate: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'ergo', fam: 'bedrock', family: 'amazon', api_model: 'global.amazon.ergo-1.0', active: true, can_judge: true, jfl_move: false, max_tokens: 131072 },
    { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-6.2-sol', active: true, can_judge: true, can_enforce: true, jfl_move: false, max_tokens: 32000 },
  ];
  const v43Panel = ['sol', 'qwen4max', 'chatgpt'];
  const v43Alt = ['grok', 'deepseek', 'spark', 'glm54', 'minimax4', 'ergo', 'sol62'];

  const mkPostureTransports = (enfMaxTokBySeat: Record<string, number>): OrchestratorTransports => ({
    llm: {
      async call(req) {
        if (req.stage === 'ACCEPT_ENFORCER_POSTURE') {
          enfMaxTokBySeat[req.seat] = Number(req.max_tokens || 0);
          return {
            text: 'Commitment E1: record.\nCommitment E2: KJV.\nCommitment E3: 4L.\nCommitment E4: tensions.\nCommitment E5: equal.\nCommitment E6: format.\nI ACCEPT THIS ENFORCER POSTURE AND WILL BE HELD TO IT.',
            finish_reason: 'stop',
          };
        }
        const cLines = POSTURE_HEADS.map(
          (h, idx) =>
            `${h} I commit to uphold commitment ${idx + 1} strictly from the quoted 1611 KJV record.`,
        ).join('\n');
        return {
          text: `${cLines}\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.`,
          finish_reason: 'stop',
        };
      },
    },
    db: {
      async rpc() {
        return {};
      },
    },
  });

  // (a) sonnet vs sonnet (both lazy_accept=true and lazy_accept=false): enforcer=sol62, enforcer2=deepseek, deepseek excluded from reserve/alternates
  for (const lazyAccept of [true, false]) {
    const cp = createInitialCheckpoint({
      run_token: `ODV1-r145-ss-${lazyAccept ? 'lazy' : 'eager'}`,
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'claude', profile: 'plain' },
      challenger: { engine: 'claude', profile: 'oracle' },
    });
    cp.flags.lazy_accept = lazyAccept;
    cp.model_catalog = liveShapeCatalog;
    cp.judge_order = [...v43Panel, ...v43Alt];
    cp.judge_panel_order = [...v43Panel];
    cp.judge_alt_order = [...v43Alt];
    const enfMaxTokBySeat: Record<string, number> = {};
    const afterPosture = await stageAcceptPosture(cp, mkPostureTransports(enfMaxTokBySeat));
    assert.equal(enfMaxTokBySeat.sol62, 8192, 'sol62 ACCEPT_ENFORCER_POSTURE max_tokens must use raised 8192 cap');
    assert.equal(enfMaxTokBySeat.deepseek, 8192, `deepseek ACCEPT_ENFORCER_POSTURE must run (lazy=${lazyAccept}) with raised 8192 cap`);
    assert.equal(afterPosture.enforcer_posture_exchanges?.deepseek?.placed, true);

    const resolved = stageResolveSeats(afterPosture);
    assert.equal(resolved.seats?.enforcer?.seat, 'sol62');
    assert.equal(resolved.seats?.enforcer2?.seat, 'deepseek');
    const seatedPanel = (resolved.seats?.judges || []).map(j => j.seat);
    const altNames = (resolved.seats?.alternates || []).map(a => a.seat);
    assert.ok(!seatedPanel.includes('deepseek'), 'deepseek must not sit on panel when seated as enforcer2');
    assert.notEqual(resolved.seats?.reserve?.seat, 'deepseek', 'deepseek must be excluded from reserve when seated as enforcer2');
    assert.ok(!altNames.includes('deepseek'), 'deepseek must be excluded from alternates when seated as enforcer2');

    // (c) collectEnforcerSeatsUsed bars unused enforcer2 even before call_costs
    const used = collectEnforcerSeatsUsed({ ...resolved, call_costs: [], enforcer_seats_used: [] });
    assert.ok(used.has('sol62'), 'collectEnforcerSeatsUsed must include primary enforcer');
    assert.ok(used.has('deepseek'), 'collectEnforcerSeatsUsed must include unused enforcer2');
  }

  // (b) sol vs spark (openai + meta debaters): enforcer=deepseek, enforcer2=ergo
  {
    const cp = createInitialCheckpoint({
      run_token: 'ODV1-r145-sol-spark',
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'sol', profile: 'plain' },
      challenger: { engine: 'spark', profile: 'oracle' },
    });
    cp.flags.lazy_accept = true;
    cp.model_catalog = liveShapeCatalog;
    cp.judge_order = [...v43Panel, ...v43Alt];
    cp.judge_panel_order = [...v43Panel];
    cp.judge_alt_order = [...v43Alt];
    const enfMaxTokBySeat: Record<string, number> = {};
    const afterPosture = await stageAcceptPosture(cp, mkPostureTransports(enfMaxTokBySeat));
    assert.equal(enfMaxTokBySeat.deepseek, 8192);
    assert.equal(enfMaxTokBySeat.ergo, 8192);
    const resolved = stageResolveSeats(afterPosture);
    assert.equal(resolved.seats?.enforcer?.seat, 'deepseek');
    assert.equal(resolved.seats?.enforcer2?.seat, 'ergo');
    const allJudgeRoles = [
      ...(resolved.seats?.judges || []).map(j => j.seat),
      resolved.seats?.reserve?.seat,
      ...(resolved.seats?.alternates || []).map(a => a.seat),
    ];
    assert.ok(!allJudgeRoles.includes('deepseek'), 'deepseek primary enforcer must never appear in judge roles');
    assert.ok(!allJudgeRoles.includes('ergo'), 'ergo backup enforcer must never appear in judge roles');
  }

  // (d) Em-dash (\u2014) and en-dash (\u2013) parsing on ALL 4 enforcer2 parsers
  {
    const grants = parseMidDebateGrantsReply(
      [
        'GRANT-LEDGER: DEFENDER \u2014 [CR2] \u2014 GRANT \u2014 "No verse names Mary\'s tribe explicitly" \u2014 keeps Luke 1:35',
        'GRANT-LEDGER: CHALLENGER \u2013 [DR2] \u2013 NARROWING \u2013 "Luke 1:34 is present state only"',
      ].join('\n'),
    );
    assert.equal(grants.length, 2, 'parseMidDebateGrantsReply must parse em-dash and en-dash lines');
    assert.equal(grants[0].detail, 'keeps Luke 1:35');
    assert.equal(grants[1].kind, 'NARROWING');

    const closeCon = parseCloseEnforcerReply(
      [
        'CLOSE-CONTRADICTION: X1 \u2014 DEFENDER \u2014 LINK D2 \u2014 CONFIRMED \u2014 EARLIER [CR2] "Mary tribe unstated" \u2014 CLOSING [CR4] "Mary is of Judah" \u2014 reverses earlier grant',
        'CLOSE-CONTRADICTION: X2 \u2013 CHALLENGER \u2013 LINK 3 \u2013 NOT A CONTRADICTION \u2013 EARLIER [DR1] "Matthew 1:20 names Joseph" \u2013 CLOSING [DR4] "Matthew 1:20 addresses Joseph"',
      ].join('\n'),
    );
    assert.equal(closeCon.length, 2, 'parseCloseEnforcerReply must parse em-dash and en-dash lines');
    assert.equal(closeCon[0].link, '2');
    assert.equal(closeCon[0].status, 'CONFIRMED');
    assert.equal(closeCon[1].status, 'NOT A CONTRADICTION');

    const assumeRes = parseAssumeAndPressReply(
      [
        'ASSUME-CHECK: DEFENDER PREMISE 1 \u2014 FACT 1 "Mary belonged to Judah" \u2014 NOT STATED \u2014 No verse states Mary is of Judah.',
        'PRESS-CHECK: CHALLENGER PREMISE 2 \u2013 Matthew 1:18-25 \u2013 FOOTED \u2013 Quoted verbatim in DR1.',
      ].join('\n'),
      'stop',
    );
    assert.equal(assumeRes.assume_facts.length, 1, 'parseAssumeAndPressReply ASSUME-CHECK must parse em-dash');
    assert.equal(assumeRes.both_not_stated.length, 1);
    assert.equal(assumeRes.press_checks.length, 1, 'parseAssumeAndPressReply PRESS-CHECK must parse en-dash and hyphenated verse range');
    assert.equal(assumeRes.press_checks[0].ref, 'Matthew 1:18-25');
    assert.equal(assumeRes.press_checks[0].status, 'FOOTED');

    const jcRounds = {
      CR1: 'DECLARED CHAIN\n1. Joseph is legal guardian.\n2. Mary tribe is unstated in KJV.',
      DR1: 'CHALLENGER R1: Joseph is son of David.',
      CR2: 'DEFENDER R2: No verse states Mary tribe.',
      DR2: 'CHALLENGER R2: Matthew 1:20 addresses Joseph.',
      CR3: 'DEFENDER R3: Luke 1:35 holds.',
      DR3: 'LINK 1: Romans 1:3 holds.',
      CR4: 'DEFENDER R4: Mary is explicitly of Judah.',
      DR4: 'CHALLENGER R4: Joseph is named father.',
    };
    const jcBuild = buildJudgeContradictionRequests({
      run_token: 'ODV1-r145-jc',
      rounds: jcRounds,
      enforcer: { api_model: 'gpt-6.2-sol', fam: 'openai', max_tokens: 32000 },
      enforcer2: { api_model: 'deepseek-flash', fam: 'deepseek', max_tokens: 384000 },
      panelJudgments: [],
      qrQa: [
        {
          judge: 'sol',
          side: 'DEFENDER',
          earlier_round: 'CR2',
          earlier_quote: 'No verse states Mary tribe.',
          round: 'CR4',
          quote: 'Mary is explicitly of Judah.',
        },
      ],
    });
    assert.ok(jcBuild.cands.length >= 1, 'Expected at least 1 judge contradiction candidate');
    const jcId = jcBuild.cands[0].id;
    const jcRec = recordJudgeContradictionResults(jcBuild, jcRounds, [
      {
        copy: 1,
        model: 'gpt-6.2-sol',
        text: `CLOSE-CONTRADICTION: ${jcId} -- DEFENDER -- LINK 2 -- CONFIRMED -- EARLIER [CR2] "No verse states Mary tribe." -- CLOSING [CR4] "Mary is explicitly of Judah." -- reversed`,
      },
      {
        copy: 2,
        model: 'deepseek-flash',
        text: `CLOSE-CONTRADICTION: ${jcId} \u2014 DEFENDER \u2014 LINK 2 \u2014 CONFIRMED \u2014 EARLIER [CR2] "No verse states Mary tribe." \u2014 CLOSING [CR4] "Mary is explicitly of Judah." \u2014 reversed`,
      },
    ]);
    assert.equal(jcRec.cec.confirmed.length, 1, 'CLOSE_CONTRADICTION_PARSE_RE must parse DeepSeek em-dash Copy 2 reply for consensus');
    assert.equal(
      jcRec.cec.rows.some(r => r.copy === 2 && r.answer === 'UNREADABLE'),
      false,
      'Copy 2 DeepSeek em-dash reply must not be marked UNREADABLE',
    );
  }

  // (e) Offline SQL candidate check (candidate/wave_az_v0620/dash_judge_lineup_v0620.sql)
  {
    const sqlPath = path.resolve(process.cwd(), 'candidate/wave_az_v0620/dash_judge_lineup_v0620.sql');
    const sqlText = fs.readFileSync(sqlPath, 'utf8');
    assert.ok(sqlText.includes("SET LOCAL truth.session_id = 'Anti_Neon_C1';"));
    assert.ok(sqlText.includes("6cfea494f7845753f4968f0dab052152"));
    assert.ok(sqlText.includes("ARRAY['sol62','deepseek','ergo','spark','qwen4max','minimax4','neon','grok']"));
    assert.ok(sqlText.includes("NOT_PANEL constant text[] := ARRAY['qwen','mimo'];"));
    const fnBodyM = sqlText.match(/AS \$function\$([\s\S]*?)END \$function\$;/);
    assert.ok(fnBodyM, 'Function body must exist');
    const openParens = (fnBodyM[1].match(/\(/g) || []).length;
    const closeParens = (fnBodyM[1].match(/\)/g) || []).length;
    assert.equal(openParens, closeParens, `SQL function body must have balanced parentheses (${openParens} vs ${closeParens})`);
  }
}

// =========================================================================
// Test 9: Judge Order Tab (vercel-dashboard/public/judge591.js) -- Mirror Matchup + Enforcer Badges + Display Name
// =========================================================================
{
  const odv1Code = fs.readFileSync(
    path.resolve(process.cwd(), 'vercel-dashboard/public/odv1.js'),
    'utf8',
  );
  const judge591Code = fs.readFileSync(
    path.resolve(process.cwd(), 'vercel-dashboard/public/judge591.js'),
    'utf8',
  );
  const els: Record<string, { innerHTML: string; value: string; disabled?: boolean; textContent?: string }> = {
    jolists: { innerHTML: '', value: '' },
    jolineup: { innerHTML: '', value: '' },
    jodef: { innerHTML: '', value: 'claude' },
    joch: { innerHTML: '', value: 'claude' },
    ctl: { innerHTML: '', value: '' },
  };
  let lineupCalls: Array<{ p_def: string; p_ch: string }> = [];
  const sandbox: any = {
    TABS: [['challenger', 'Challenger']],
    cur: 'judges',
    setupCtl: () => {},
    loadTab: () => {},
    clrErr: () => {},
    esc: (s: unknown) =>
      String(s == null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;'),
    empty: () => '<div>empty</div>',
    listHTML: () => {},
    fail: (e: unknown) => {
      throw e;
    },
    showErr: () => {},
    document: {
      createElement: () => ({ textContent: '' }),
      head: { appendChild: () => {} },
      getElementById: (id: string) => els[id] || null,
    },
    window: {},
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    rpc: (name: string, args?: any) => {
      if (name === 'judge_lineup') {
        lineupCalls.push(args);
        return Promise.resolve({
          panel: ['sol', 'qwen4max', 'chatgpt'],
          reserve: 'grok',
          enforcer: 'sol62',
          enforcer2: 'deepseek',
          alternates: ['spark', 'ergo'],
          dropped: {
            sol: 'sits on the panel',
            qwen4max: 'sits on the panel',
            chatgpt: 'sits on the panel',
            sol62: 'is the enforcer seat',
            deepseek: 'is the backup enforcer seat',
          },
          moved: [],
          note: 'Preview note.',
        });
      }
      return Promise.resolve([]);
    },
  };
  vm.createContext(sandbox);
  vm.runInContext(odv1Code, sandbox);
  vm.runInContext(judge591Code, sandbox);

  // Display name clarity check
  assert.equal(sandbox.odMName('deepseek-flash'), 'DeepSeek Flash');

  // Seed Judge Order state with v43-shape seats
  sandbox.joLoad({
    version: 43,
    saved_at: '2026-12-17T18:00:00Z',
    seats: [
      { seat: 'sol', list: 'panel', ord: 1, api_model: 'gpt-6.1-sol', family: 'openai', active: true },
      { seat: 'qwen4max', list: 'panel', ord: 2, api_model: 'qwen-4-max', family: 'qwen', active: true },
      { seat: 'chatgpt', list: 'panel', ord: 3, api_model: 'gpt-6.1-terra', family: 'openai', active: true },
      { seat: 'grok', list: 'alternate', ord: 1, api_model: 'grok-4.7', family: 'grok', active: true },
      { seat: 'deepseek', list: 'alternate', ord: 2, api_model: 'deepseek-flash', family: 'deepseek', active: true },
      { seat: 'spark', list: 'alternate', ord: 3, api_model: 'meta-muse-spark', family: 'meta', active: true },
      { seat: 'ergo', list: 'alternate', ord: 4, api_model: 'amazon/ergo-1.0', family: 'amazon', active: true },
      { seat: 'sol62', list: 'alternate', ord: 5, api_model: 'gpt-6.2-sol', family: 'openai', active: true },
    ],
  });

  // Mark dirty before calling joLineup to verify dirty state is preserved across joDraw refresh
  sandbox.JO.dirty = true;
  sandbox.joLineup();
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(lineupCalls.length, 1, 'Mirror matchup claude vs claude must invoke judge_lineup RPC');
  assert.equal(lineupCalls[0].p_def, 'claude');
  assert.equal(lineupCalls[0].p_ch, 'claude');
  assert.equal(sandbox.JO.enforcer, 'sol62');
  assert.equal(sandbox.JO.enforcer2, 'deepseek');
  assert.equal(sandbox.JO.dirty, true, 'joLineup re-draw must preserve JO.dirty state');

  // Verify lineup preview renders all roles including Primary/Backup Enforcer
  assert.match(els.jolineup.innerHTML, /<span class="tag t-blue">Primary Enforcer<\/span>[\s\S]*?GPT-6\.2 Sol/);
  assert.match(els.jolineup.innerHTML, /<span class="tag t-mut">Backup Enforcer<\/span>[\s\S]*?DeepSeek Flash/);
  assert.match(els.jolineup.innerHTML, /Left out, and why[\s\S]*?is the backup enforcer seat/);

  // Verify Judge Order list cards display Primary Enforcer & Backup Enforcer badges and updated copy
  assert.match(els.jolists.innerHTML, /GPT-6\.2 Sol[\s\S]*?<span class="tag t-blue">Primary Enforcer<\/span>/);
  assert.match(els.jolists.innerHTML, /DeepSeek Flash[\s\S]*?<span class="tag t-mut">Backup Enforcer<\/span>/);
  assert.match(els.jolists.innerHTML, /selected as primary or backup enforcer/);
  assert.match(els.jolists.innerHTML, /<b>Not saved\.<\/b>/, 'Dirty state notice must be preserved');

  // Verify missing debater shows "Pick both debaters."
  els.joch.value = '';
  sandbox.joLineup();
  assert.match(els.jolineup.innerHTML, /Pick both debaters\./);
}

// =========================================================================
// Test 10: WALL-15895 Item 1 -- Embedded RESULT:/KEYSTONE: sync guards (explicit Gate fix preserved + quoted text ignored)
// =========================================================================
{
  // (a) Quoted "RESULT: HELD" / "KEYSTONE: D6 -- BROKEN" AND unquoted mid-sentence prose mentions (DEF-W15895-1) must NOT extract
  assert.deepEqual(
    extractEmbeddedResultAndKeystoneClauses('CONCEDED LINKS: 1 -- quotes "RESULT: HELD" and "KEYSTONE: D6 -- BROKEN" verbatim.'),
    [],
  );
  assert.deepEqual(
    extractEmbeddedResultAndKeystoneClauses('LINK 3: CONCEDED -- judge previously wrote RESULT: UNDERDETERMINED before gate.'),
    [],
    'DEF-W15895-1: unquoted mid-sentence RESULT: mention must NOT extract',
  );
  assert.deepEqual(
    extractEmbeddedResultAndKeystoneClauses('WHICH HOLDS: CHALLENGER -- not KEYSTONE: D6 -- BROKEN.'),
    [],
    'DEF-W15895-1: unquoted mid-sentence KEYSTONE: mention must NOT extract',
  );

  // (b) Explicit direct Gate fix on RESULT: / KEYSTONE: is NEVER overwritten by an embedded clause from WHICH HOLDS:
  const baseVerdict = [
    'WHICH HOLDS: DEFENDER -- old.',
    'RESULT: UNDERDETERMINED -- old.',
    'KEYSTONE: D6 -- BROKEN -- old.',
  ].join('\n');
  const gateItemsDirect: GateItemSpec[] = [
    {
      gid: 'G1',
      kind: 'SCK624 E-WHL',
      src: 'E-SCK',
      key: 'SCK624|E-WHL|S1',
      lines: ['WHICH HOLDS: DEFENDER -- old.'],
      live: true,
      soft: true,
      eviction_tier: 'SOFT',
      why: 'Update WHICH HOLDS',
      four_layer_ok: true,
    },
    {
      gid: 'G2',
      kind: 'E-KEY',
      src: 'E-KEY',
      key: 'E-KEY|D6',
      lines: ['KEYSTONE: D6 -- BROKEN -- old.'],
      live: true,
      soft: true,
      eviction_tier: 'SOFT',
      why: 'Update KEYSTONE directly',
      four_layer_ok: true,
    },
  ];
  const replyDirect = [
    'GATE: G1 || CHANGE TO: WHICH HOLDS: CHALLENGER; RESULT: CHALLENGER WINS; KEYSTONE: D6 -- STANDS. || [L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L2] ginosko (G1097) | [L3] Matthew 1:24 "and took unto him his wife" | [L4] Standing favors challenger.',
    'GATE: G2 || CHANGE TO: KEYSTONE: D6 -- WITHDRAWN -- explicit direct gate edit. || [L1] Hebrews 7:14 "our Lord sprang out of Juda" | [L2] prodelos (G4271) | [L3] Luke 2:4 "of the house and lineage of David" | [L4] Keystone directly withdrawn.',
  ].join('\n');
  const evDirect = gateEvaluateReply(baseVerdict, gateItemsDirect, replyDirect, {});
  const outLines = evDirect.T1.split('\n').map(l => l.trim());
  assert.ok(
    outLines.some(l => /^RESULT:\s*CHALLENGER WINS\b/i.test(l)),
    'Embedded RESULT from G1 must sync standalone RESULT line when no direct RESULT gate edit exists',
  );
  assert.ok(
    outLines.some(l => /^KEYSTONE:\s*D6\s*--\s*WITHDRAWN\b/i.test(l)),
    'Explicit direct Gate edit on KEYSTONE (G2) must NEVER be overwritten by embedded KEYSTONE in G1',
  );
  assert.ok(
    !outLines.some(l => /^KEYSTONE:\s*D6\s*--\s*STANDS\b/i.test(l)),
    'Embedded KEYSTONE from G1 must not replace explicit G2 KEYSTONE line',
  );
}

console.log('ALL 10 WAVE AZ TESTS PASSED');
