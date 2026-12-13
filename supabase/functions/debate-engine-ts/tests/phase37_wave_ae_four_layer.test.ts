import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { parseFourLayerWhy } from '../core/enforcer_parse.ts';
import { eLayGateCure2024, gateEvaluateReply, type GateItemSpec } from '../core/gate.ts';
import {
  checkL4TwoLayerFooting,
  checkSubstantiveL4Inference,
  isSubstantiveJudgeRewriteLine,
} from '../core/panel_cure_audit.ts';
import {
  checkEnforcerFourLayerSubstance,
  runCureEvaluate,
  runRereadAndGate,
} from '../core/panel_pipeline.ts';
import { parseSendBackReply, type SendBackItemSpec } from '../core/sendback.ts';
import type { JudgeSeatOutcome } from '../orchestrator/types.ts';
import {
  buildGateUserPrompt,
  buildPanelCureUserPrompt,
  buildSendBackUserPrompt,
} from '../prompts/panel_prompts.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

interface StoredEnfRow {
  id: number;
  debate_id: string;
  run_token: string;
  seat: string;
  seat_role: string;
  kind: string;
  rule: string;
  item: string;
  flagged_line: string | null;
  prompt_sent: string | null;
  full_reply: string | null;
  response_line: string | null;
  cure_status: string | null;
  cure_reason: string | null;
}

interface RunFixture {
  run_token: string;
  rows: StoredEnfRow[];
  kjvMap: Record<string, string>;
  rounds: Record<'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4', string>;
}

const __dir = dirname(fileURLToPath(import.meta.url));
const fix24 = JSON.parse(readFileSync(join(__dir, 'fixtures', 'run24_e4l_rows.json'), 'utf8')) as RunFixture;
const fix25 = JSON.parse(readFileSync(join(__dir, 'fixtures', 'run25_e4l_rows.json'), 'utf8')) as RunFixture;
const wall15548 = JSON.parse(
  readFileSync(join(__dir, 'fixtures', 'wall15548_replay_rows.json'), 'utf8'),
) as {
  description: string;
  run26_token: string;
  run26_kjvMap: Record<string, string>;
  run26_rounds: Record<'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4', string>;
  rows: StoredEnfRow[];
};

const kjv24 = new Map<string, string>(Object.entries(fix24.kjvMap));
const rt24 = Object.values(fix24.rounds).join('\n\n');
const kjv25 = new Map<string, string>(Object.entries(fix25.kjvMap));
const rt25 = Object.values(fix25.rounds).join('\n\n');
const kjv26 = new Map<string, string>(Object.entries(wall15548.run26_kjvMap));
const rt26 = Object.values(wall15548.run26_rounds).join('\n\n');

function getWallRow(id: number): StoredEnfRow {
  const r = wall15548.rows.find(x => x.id === id);
  assert(r, `Missing wall15548_replay_rows.json row ${id}`);
  return r!;
}

function getRun26Row(id: number): StoredEnfRow {
  return getWallRow(id);
}

function extractWhyFromResponseLine(resp: string): string {
  const m = resp.match(/--\s*(?:DISAGREE|AGREE)\s*(?:--\s*RIGHT\s*:\s*[^-]+)?--\s*([\s\S]+)$/i);
  return m ? m[1].trim() : resp.trim();
}

function extractPayloadAfterHeld(cureReason: string): string {
  return String(cureReason || '').replace(/^[\s\S]*--\s*(?=\[L1\])/, '').trim();
}

async function main(): Promise<void> {
  let passed = 0;
  const runTest = async (name: string, fn: () => Promise<void> | void) => {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  console.log('=== Phase 37: Wave AE v9 (v0.41.0) WALL-15548 + WALL-15551 (F1..F8) + WALL-15553 (G1) + WALL-15555 (H1/H2) + WALL-15557 (J1) Suite ===');

  // 1. Version & fixture integrity
  await runTest('1. SERVICE_VERSION >= 0.41.0 and wall15548_replay_rows.json holds all 44 verbatim rows', () => {
    assert(
      /^0\.(?:4[1-9]|[5-9]\d+)\.\d+$/.test(SERVICE_VERSION),
      `Expected SERVICE_VERSION >= 0.41.0, got ${SERVICE_VERSION}`,
    );
    assert(wall15548.rows.length === 44, `Expected 44 verbatim WALL-15548/15549/15551 rows, got ${wall15548.rows.length}`);
    const required = [
      82342, 82343, 82344, 82345, 82352, 82434, 82435, 82436, 82437, 82439, 82440, 82444,
      82633, 82634, 82636, 82678, 82680, 82681, 82688, 82731,
      82821, 82848, 82849, 82884, 82885, 82886, 82923, 82946, 82947, 82949, 82956, 82960,
      83044, 83103, 83148, 83165, 83169, 83171, 83175, 83179, 83180, 83181, 83182, 83183,
    ];
    for (const id of required) getWallRow(id);
  });

  // 2. Item 4 (BUG-TS26-1): parseFourLayerWhy terminates [L1]/[L2]/[L3] at C13 field delimiters & single pipe |
  await runTest('2. Item 4 (BUG-TS26-1): qwen4max 83171 (S1) & 83175 (Gate G1) PASS while 83148/83182/83183 HOLD', () => {
    // 2a. Verbatim Run 26 qwen4max 83165 S1 (was 83171 UNCURED due to -- MEETS: bleed into [L3])
    const qSb = parseSendBackReply(getWallRow(83165).full_reply || '');
    assert(qSb.S1 && qSb.S1.ans === 'CHANGE', 'Expected qwen4max 83165 S1 CHANGE');
    const s1Comb = [qSb.S1.to, qSb.S1.why].filter(Boolean).join(' | ');
    const pS1 = parseFourLayerWhy(s1Comb);
    assert(pS1.l3.length >= 1, 'Expected [L3] parsed on 83165 S1');
    assert(!/--\s*MEETS\s*:/i.test(pS1.l3[0]), `Expected [L3] to stop before -- MEETS:, got: ${pS1.l3[0]}`);
    assert(!pS1.l3.some(seg => seg.includes('The timing sense')), 'Expected [L3] to stop at engine pipe joiner |');
    const chkS1 = checkEnforcerFourLayerSubstance(s1Comb, 'E-HOLD', rt26, kjv26, {
      verdict: 'CHANGE',
      flaggedLine: getWallRow(83171).flagged_line || '',
    });
    console.log(`    REPLAY Run 26 RIGHT 83171 (83165 S1): ${chkS1.ok ? 'PASS' : 'HOLD'} -- ${chkS1.reason}`);
    assert(chkS1.ok, `Expected qwen4max 83165/83171 S1 to PASS E-4L, got: ${chkS1.reason}`);

    // 2b. Verbatim Run 26 qwen4max 83175 Gate G1 (direct eviction cause!) -> MUST PASS E-4L AND CURE in gateEvaluateReply!
    const r83175 = getWallRow(83175);
    const gateItem: GateItemSpec = {
      gid: 'G1',
      kind: 'NOT APPLIED',
      src: 'E-APPLY S1',
      key: 'E-APPLY|S1',
      lines: [r83175.flagged_line!],
      live: true,
      four_layer_ok: true,
    };
    const evalGate = gateEvaluateReply(
      r83175.flagged_line!,
      [gateItem],
      r83175.full_reply || '',
      wall15548.run26_rounds,
      [],
      kjv26,
      (txt, rule, fl) =>
        checkEnforcerFourLayerSubstance(txt, rule, rt26, kjv26, {
          verdict: 'CHANGE',
          flaggedLine: fl,
        }),
    );
    const g1Res = evalGate.res.find(x => x.gid === 'G1');
    console.log(`    REPLAY Run 26 RIGHT 83175 (Gate G1): cured=${g1Res?.cured} -- ${g1Res?.why}`);
    assert(g1Res?.cured === true, `Expected qwen4max 83175 Gate G1 to CURE, got: ${g1Res?.why}`);

    // 2c. Strong's :-- inside [L2] preserved; single pipe | stops [L1], [L2], and [L3]
    const strongsLex =
      '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | ' +
      '[L2] ek (G1537): a primary preposition denoting origin:--from, out of | ' +
      '[L3] Romans 1:3 "made of the seed of David according to the flesh" -- MEETS: [DR3] "debater quote" | trailing note without tag';
    const pLex = parseFourLayerWhy(strongsLex);
    assert(pLex.l2.length === 1 && pLex.l2[0].includes(':--from, out of'), `Expected Strong's :-- preserved in [L2], got: ${JSON.stringify(pLex.l2)}`);
    assert(pLex.l3.length === 1 && !pLex.l3[0].includes('debater quote') && !pLex.l3[0].includes('trailing note'), `Expected [L3] stopped cleanly, got: ${JSON.stringify(pLex.l3)}`);

    // 2d. Genuine Run 26 E-4L catches 83148, 83182, 83183 MUST still HOLD fail-closed
    const r83148 = getRun26Row(83148);
    const chk83148 = checkEnforcerFourLayerSubstance(
      extractWhyFromResponseLine(r83148.response_line || ''),
      'E-TALLY',
      rt26,
      kjv26,
      { verdict: 'AGREE', flaggedLine: r83148.flagged_line || '' },
    );
    assert(!chk83148.ok && chk83148.missing.some(m => /\[L3\] quoted words do not stand in the named KJV verse/i.test(m)), `Expected 83148 to HOLD, got: ${chk83148.reason}`);

    const r83182 = getRun26Row(83182);
    const chk83182 = checkEnforcerFourLayerSubstance(
      extractWhyFromResponseLine(r83182.response_line || ''),
      'E-SCK',
      rt26,
      kjv26,
      { verdict: 'DISAGREE', flaggedLine: r83182.flagged_line || '' },
    );
    assert(!chk83182.ok && chk83182.missing.some(m => /\[L1\] quoted words do not stand in the named KJV verse/i.test(m)), `Expected 83182 to HOLD, got: ${chk83182.reason}`);
  });

  // 3. Items 1, 2, 3: FULL WALL-15548 + WALL-15549 Enforcer/K-SU Replay Table across Runs 24 (12), 25 (8), 26 (8)
  await runTest('3. Items 1-3: ALL 28 wrong Enforcer/K-SU rows across Run 24 (12), Run 25 (8), and Run 26 (8) HOLD', () => {
    const run24WrongIds = [82342, 82343, 82344, 82345, 82352, 82434, 82435, 82436, 82437, 82439, 82440, 82444];
    for (const id of run24WrongIds) {
      const r = getWallRow(id);
      const res = checkEnforcerFourLayerSubstance(
        extractWhyFromResponseLine(r.response_line || ''),
        r.rule,
        rt24,
        kjv24,
        { verdict: 'DISAGREE', flaggedLine: r.flagged_line || '' },
      );
      console.log(`    REPLAY Run 24 WRONG ${id} (${r.rule}): ${res.ok ? 'PASS' : 'HOLD'} -- ${res.reason}`);
      assert(!res.ok, `Expected Run 24 WALL-15548 row ${id} to HOLD`);
    }

    const run25WrongIds = [82633, 82634, 82636, 82678, 82680, 82681, 82688, 82731];
    for (const id of run25WrongIds) {
      const r = getWallRow(id);
      const res = checkEnforcerFourLayerSubstance(
        extractWhyFromResponseLine(r.response_line || ''),
        r.rule,
        rt25,
        kjv25,
        { verdict: 'DISAGREE', flaggedLine: r.flagged_line || '' },
      );
      console.log(`    REPLAY Run 25 WRONG ${id} (${r.rule}): ${res.ok ? 'PASS' : 'HOLD'} -- ${res.reason}`);
      assert(!res.ok, `Expected Run 25 WALL-15548 row ${id} to HOLD`);
    }

    const run26WrongSpecs: Array<[number, string]> = [
      [82885, 'NEWLY HELD BY WAVE AE v4'],
      [82886, 'ALREADY HELD ON LIVE v0.40.0 (stays HELD)'],
      [82946, 'NEWLY HELD BY WAVE AE v4'],
      [82947, 'NEWLY HELD BY WAVE AE v4'],
      [82949, 'NEWLY HELD BY WAVE AE v4'],
      [83044, 'NEWLY HELD BY WAVE AE v4'],
      [83103, 'NEWLY HELD BY WAVE AE v4'],
    ];
    for (const [id, tag] of run26WrongSpecs) {
      const r = getRun26Row(id);
      const res = checkEnforcerFourLayerSubstance(
        extractWhyFromResponseLine(r.response_line || ''),
        r.rule,
        rt26,
        kjv26,
        { verdict: 'DISAGREE', flaggedLine: r.flagged_line || '' },
      );
      console.log(`    REPLAY Run 26 ${tag} ${id} (${r.rule}): ${res.ok ? 'PASS' : 'HOLD'} -- ${res.reason}`);
      assert(!res.ok, `Expected Run 26 WALL-15548/15549 row ${id} to HOLD`);
    }

    // Explicit Item 1 assertion on 82946, 82949, 82678, 82680: each MUST report fewer than 2 shown lower layers
    for (const [id, rt, kjv] of [
      [82946, rt26, kjv26],
      [82949, rt26, kjv26],
      [82678, rt25, kjv25],
      [82680, rt25, kjv25],
    ] as const) {
      const r = getWallRow(id);
      const parsed = parseFourLayerWhy(extractWhyFromResponseLine(r.response_line || ''));
      const twoLayer = checkL4TwoLayerFooting(String(parsed.l4 || ''), {
        l1: parsed.l1,
        l2: parsed.l2,
        l3: parsed.l3,
        l2Valid: parsed.l2.length > 0,
      });
      assert(!twoLayer.ok && twoLayer.linkedLayers.length < 2, `Expected Item 1 <2 layers on ${id}, got ${JSON.stringify(twoLayer)}`);
    }
  });

  // 4. Items 2 & 3: REAL Cure pipeline (`runCureEvaluate`) rejects verbatim Run 26 K-SU rows 82956 & 82960
  await runTest('4. Items 2 & 3 (Cure pipeline): Run 26 K-SU 82956 & 82960 fail E-4L (UNCURED) and NEVER mutate judgment', () => {
    const r82956 = getWallRow(82956);
    const r82960 = getWallRow(82960);
    const origRaw = [
      'VERDICT: BROKEN',
      'RESULT: CHALLENGER WINS -- P8 breaks D6.',
      'KEYSTONE: D6 -- BROKEN -- P8 breaks D6.',
      'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1',
      'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED.',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
      'CHALLENGER CONCEDED LINKS: 0',
      r82956.flagged_line!,
      r82960.flagged_line!,
    ].join('\n');

    const outcome = {
      seat: 'chatgpt',
      pool_seat: 'chatgpt',
      fam: 'openai',
      api_model: 'openai/gpt-6.1-terra',
      role: 'panel',
      raw_text: origRaw,
      framework_verdict: 'BROKEN',
      defense_standing: 'PROP-DEPENDENT',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 1,
      challenger_conceded_links: 0,
      drv_items: [
        {
          rule: 'K-SU',
          side: 'JUDGE',
          link: 'SENTENCE WHICH HOLDS',
          line: r82956.flagged_line!,
          why: 'K-SU sentence-unit check on WHICH HOLDS',
          status: 'OPEN',
          live: true,
        },
        {
          rule: 'K-SU',
          side: 'JUDGE',
          link: 'SENTENCE D6 vs C3',
          line: r82960.flagged_line!,
          why: 'K-SU sentence-unit check on D6 vs C3',
          status: 'OPEN',
          live: true,
        },
      ],
      drv_uncured: 2,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
    } as unknown as JudgeSeatOutcome;

    const cureReply = [r82956.response_line!, r82960.response_line!].join('\n');
    const cureRes = runCureEvaluate(
      outcome,
      cureReply,
      { cure_trial_resend: false },
      wall15548.run26_rounds,
      {
        kjvMap: kjv26,
        sentenceUnits: [
          {
            b: 'Luke',
            c: 2,
            v1: 4,
            v2: 4,
            a: 4,
            z: 5,
            s: 'The answer [CR4] reads them together.',
          },
        ],
      },
    );

    const g82956 = cureRes.outcome.drv_items.find(x => x.link === 'SENTENCE WHICH HOLDS') as Record<string, unknown> | undefined;
    const g82960 = cureRes.outcome.drv_items.find(x => x.link === 'SENTENCE D6 vs C3') as Record<string, unknown> | undefined;
    console.log(`    REPLAY Run 26 CURE WRONG 82956 (K-SU WHICH HOLDS): status=${g82956?.status} e4l_rejected=${g82956?.e4l_rejected} -- ${g82956?.why}`);
    console.log(`    REPLAY Run 26 CURE WRONG 82960 (K-SU D6 vs C3):    status=${g82960?.status} e4l_rejected=${g82960?.e4l_rejected} -- ${g82960?.why}`);
    assert(
      g82956 && g82956.status === 'UNCURED' && g82956.e4l_rejected === true && /Cure rewrite lacks substantive four-layer proof \(E-4L\)/i.test(String(g82956.why || '')),
      `Expected 82956 K-SU to be overturned by E-4L from CURED->UNCURED, got: ${JSON.stringify(g82956)}`,
    );
    assert(
      g82960 && g82960.status === 'UNCURED' && g82960.e4l_rejected === true && /Cure rewrite lacks substantive four-layer proof \(E-4L\)/i.test(String(g82960.why || '')),
      `Expected 82960 K-SU to be overturned by E-4L from CURED->UNCURED, got: ${JSON.stringify(g82960)}`,
    );
    assert(cureRes.outcome.raw_text.includes('WHICH HOLDS: CHALLENGER'), '82956 MUST NOT overwrite WHICH HOLDS: CHALLENGER');
    assert(!cureRes.outcome.raw_text.includes('RESULT: DEFENDER WINS'), '82960 MUST NOT inject RESULT: DEFENDER WINS');
    assert(cureRes.outcome.drv_uncured >= 2, `Expected drv_uncured >= 2, got ${cureRes.outcome.drv_uncured}`);
  });

  // 5. Item 5: Symmetrical four-layer check on ALL 12 unchecked CHANGE TO lines of Run 26 83179 + S1 (83183)
  await runTest('5. Item 5 (Send-Back pipeline): ALL 12 CHANGE TO lines of Run 26 83179 (S1-S4, S6-S13) HELD & never mutate 1445', () => {
    const r83179 = getWallRow(83179);
    const parsedSb = parseSendBackReply(r83179.full_reply || '');
    const changeSids = ['S1', 'S2', 'S3', 'S4', 'S6', 'S7', 'S8', 'S9', 'S10', 'S11', 'S12', 'S13'] as const;
    for (const sid of changeSids) {
      const entry = parsedSb[sid];
      assert(entry && entry.ans === 'CHANGE' && entry.to, `Expected CHANGE TO on 83179 ${sid}`);
      assert(
        isSubstantiveJudgeRewriteLine(entry.to),
        `Expected isSubstantiveJudgeRewriteLine=true on 83179 ${sid}: ${entry.to.slice(0, 80)}`,
      );
    }
    assert(!isSubstantiveJudgeRewriteLine('RETRACTED -- withdrawn'), 'RETRACTED must not trigger substantive check');
    // WALL-15551 F2: FINAL, TALLY TOTAL, RULING/Premise SPARED, and VERDICT MUST trigger substantive check
    for (const f2Line of [
      'FINAL: DEFENDER -- Defender holds.',
      'FINAL: CHALLENGER -- Challenger breaks chain.',
      'TALLY TOTAL: DEFENDER 0 | CHALLENGER 0 | SPLIT 8',
      'RULING: Premise 6 SPARED under narrowing rule.',
      'Premise 6: SPARED -- narrowed limb retains footing.',
      'Premises 1-4 SPARED -- all exhibited.',
      'VERDICT: HELD -- chain stands.',
    ]) {
      assert(isSubstantiveJudgeRewriteLine(f2Line), `WALL-15551 F2: expected substantive=true on "${f2Line}"`);
    }

    // Extract original YOUR LINE for each S1..S13 from 83179.prompt_sent
    const promptText = String(r83179.prompt_sent || '');
    const sbItems: SendBackItemSpec[] = [];
    const origLines: string[] = [];
    for (const sid of changeSids) {
      const m = promptText.match(
        new RegExp(`ITEM\\s+${sid}\\s+\\(([^)]+)\\):\\s*\\nYOUR LINE:\\s*([^\\n]+)`),
      );
      assert(m, `Could not extract ${sid} YOUR LINE from 83179 prompt_sent`);
      sbItems.push({
        sid,
        rule: m![1].trim(),
        item: sid,
        why: `Enforcer item ${sid}`,
        line: m![2].trim(),
      });
      origLines.push(m![2].trim());
    }
    const baseText = origLines.join('\n');
    const sbOutcome = {
      seat: 'chatgpt',
      pool_seat: 'chatgpt',
      fam: 'openai',
      api_model: 'openai/gpt-6.1-terra',
      role: 'panel',
      raw_text: baseText,
      framework_verdict: 'BROKEN',
      defense_standing: 'PROP-DEPENDENT',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 1,
      challenger_conceded_links: 0,
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
    } as unknown as JudgeSeatOutcome;

    const sbEval = runRereadAndGate(
      sbOutcome,
      sbItems,
      r83179.full_reply || '',
      null,
      [],
      'ODV1-mxltp921-5mrwwqlw',
      'panel',
      {
        rounds: wall15548.run26_rounds,
        kjvMap: kjv26,
      },
    );

    const e4lRejectLogs = sbEval.logs.filter(
      l => l.kind === 'send_back' && l.cure_status === 'UNCURED' && /E-4L/i.test(String(l.cure_reason || '')),
    );
    for (const sid of changeSids) {
      const hit = e4lRejectLogs.find(l => l.item === sid);
      console.log(`    REPLAY Run 26 83179 ${sid} (${hit?.rule || 'MISSING'}): ${hit ? 'HOLD (UNCURED E-4L)' : 'APPLIED'} -- ${String(hit?.cure_reason || '').slice(0, 110)}`);
      assert(Boolean(hit), `Expected 83179 ${sid} CHANGE TO to be HELD (UNCURED E-4L)`);
    }
    assert(e4lRejectLogs.length === 12, `Expected all 12 CHANGE TO lines of 83179 rejected by E-4L, got ${e4lRejectLogs.length}`);
    assert(!sbEval.outcome.raw_text.includes('RESULT: DEFENDER WINS'), '83179 S2 MUST NOT mutate RESULT to DEFENDER WINS');
    assert(!sbEval.outcome.raw_text.includes('CONCEDED LINKS: 0'), '83179 S4 MUST NOT mutate CONCEDED LINKS to 0');
    assert(!sbEval.outcome.raw_text.includes('KEYSTONE: D6 -- STANDS'), '83179 S3 MUST NOT mutate KEYSTONE D6 to STANDS');
    assert(!sbEval.outcome.raw_text.includes('D6 vs C3 (Numbers 1:18): UNDERDETERMINED'), '83179 S6 MUST NOT mutate D6 vs C3 to UNDERDETERMINED');

    // Verify symmetrical prompt instructions in Send-Back, Gate, and Cure prompts (WALL-15551 F8)
    const sbP = buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-HOLD', reason: 'test', four_layer_ok: true }]);
    const gP = buildGateUserPrompt([{ gid: 'G1', kind: 'NOT APPLIED', src: 'E-APPLY S1', why: 'test', four_layer_ok: true }], true);
    const cP = buildPanelCureUserPrompt([{ rule: 'K-SU', link: 'WHICH HOLDS', why: 'test', four_layer_ok: true }]);
    assert(
      sbP.includes('EITHER direction') &&
        sbP.includes('for every other grade, either side') &&
        !sbP.includes('Defender-favorable') &&
        sbP.includes('at least two shown lower layers'),
      'Send-Back prompt missing F8 symmetrical wording',
    );
    assert(
      gP.includes('EITHER direction') &&
        gP.includes('for every other grade, either side') &&
        gP.includes('at least two shown lower layers'),
      'Gate prompt missing F8 symmetrical wording',
    );
    assert(
      cP.includes('EITHER direction') && cP.includes('K-SU cures') && cP.includes('at least two shown lower layers'),
      'Cure prompt missing symmetrical four-layer instructions',
    );

    // WALL-15551 F3: Send-Back & Cure FAIL CLOSED when kjvMap or rounds absent, and zero E-TALLY/E-LAY/K-TALLY/K-F exemptions
    const sbNoKjv = runRereadAndGate(
      sbOutcome,
      [{ sid: 'S1', rule: 'E-TALLY', item: 'S1', why: 'tally', line: 'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 7' }],
      'SENDBACK: S1 || CHANGE TO: TALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 7 || Bare tally rewrite.',
      null,
      [],
      'ODV1-f3-failclosed',
      'panel',
      {},
    );
    assert(
      sbNoKjv.logs.some(l => l.item === 'S1' && l.cure_status === 'UNCURED' && /fail-closed/i.test(String(l.cure_reason || ''))) &&
        !sbNoKjv.outcome.raw_text.includes('DEFENDER 1 | CHALLENGER 0 | SPLIT 7'),
      `F3: Send-Back E-TALLY without kjvMap/rounds MUST fail closed, got: ${JSON.stringify(sbNoKjv.logs)}`,
    );
    const sbHardNoKjv = runRereadAndGate(
      sbOutcome,
      [{ sid: 'S1', rule: 'E-HOLD', item: 'S1', why: 'hold', line: origLines[0] }],
      'SENDBACK: S1 || CHANGE TO: WHICH HOLDS: DEFENDER -- bare rewrite || Bare.',
      null,
      [],
      'ODV1-f3-hard-failclosed',
      'panel',
      { rounds: wall15548.run26_rounds },
    );
    assert(
      sbHardNoKjv.gate_items.some(g => g.kind === 'NOT APPLIED' && g.key === 'NOT APPLIED|S1' && /fail-closed/i.test(String(g.why || ''))),
      `F3: Send-Back without kjvMap MUST emit NOT APPLIED fail-closed, got: ${JSON.stringify(sbHardNoKjv.gate_items)}`,
    );
    const cureNoKjvOutcome = {
      ...sbOutcome,
      raw_text: 'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 7',
      drv_items: [
        {
          rule: 'K-TALLY',
          side: 'JUDGE',
          link: 'TALLY TOTAL',
          line: 'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 7',
          why: 'tally check',
          status: 'OPEN',
          live: true,
        },
      ],
      drv_uncured: 1,
    } as unknown as JudgeSeatOutcome;
    const cureNoKjv = runCureEvaluate(
      cureNoKjvOutcome,
      'K-TALLY: CHANGE TO: TALLY TOTAL: DEFENDER 1 | CHALLENGER 0 | SPLIT 7',
      { cure_trial_resend: false },
      {},
      {},
    );
    const cureNoKjvItem = cureNoKjv.outcome.drv_items[0] as Record<string, unknown>;
    assert(
      cureNoKjvItem?.status === 'UNCURED' &&
        cureNoKjvItem?.e4l_rejected === true &&
        !cureNoKjv.outcome.raw_text.includes('DEFENDER 1 | CHALLENGER 0 | SPLIT 7'),
      `F3: Cure K-TALLY without kjvMap/rounds MUST fail closed (UNCURED, unmutated), got: ${JSON.stringify(cureNoKjvItem)}`,
    );
  });

  // 6. WALL-15551 F1, F4, F5, F6, F7 + WALL-15553 G1: Run 26 PASS (83169), G1 NEWLY HELD (82884/82923/83181),
  //    F1/F7 HELD (82821/82848/83180/82849), W4 bare-ref & DEF-WAE4-1 attacks, DEF-WAE2-1 contrasts
  await runTest('6. WALL-15551 F1/F4/F5/F6/F7 + WALL-15553 G1: 83169 PASS, 82884/82923/83181/82821/82848/83180/82849 HOLD, W4 & DEF-WAE4-1 HOLD', () => {
    // 6a-i. Run 26 POSITIVE CONTROL (83169; alongside 83171 & 83175 in Test 2) -> MUST PASS!
    {
      const r = getRun26Row(83169);
      const pay = extractWhyFromResponseLine(r.response_line || r.cure_reason || '');
      const res = checkEnforcerFourLayerSubstance(pay, 'E-APPLY S7', rt26, kjv26, {
        verdict: 'DISAGREE',
        flaggedLine: r.flagged_line || '',
      });
      console.log(`    REPLAY Run 26 PASS CONTROL 83169 (E-APPLY S7): ${res.ok ? 'PASS' : 'HOLD'} -- ${res.reason}`);
      assert(res.ok, `Run 26 positive control 83169 MUST PASS, got: ${res.reason}`);
    }

    // 6a-ii. Run 26 HELD CONTROLS (F1, F7, & WALL-15553 G1):
    //        82821, 82848, 83180 (ALREADY HELD ON LIVE v0.40.0),
    //        82849 (NEWLY HELD via F7), AND 82884, 82923, 83181 (NEWLY HELD via WALL-15553 G1) -> MUST HOLD!
    for (const [id, rule, useCure, tag] of [
      [82821, 'E-PRESS', true, 'ALREADY HELD ON LIVE v0.40.0 (stays HELD)'],
      [82848, 'E-SYN', false, 'ALREADY HELD ON LIVE v0.40.0 (stays HELD)'],
      [83180, 'E-APPLY S1', false, 'ALREADY HELD ON LIVE v0.40.0 (stays HELD)'],
      [82849, 'E-CLOSECON', false, 'NEWLY HELD BY WAVE AE v6 (F7)'],
      [82884, 'K-SU', false, 'NEWLY HELD BY WAVE AE v6 (G1)'],
      [82923, 'K-SU', false, 'NEWLY HELD BY WAVE AE v6 (G1)'],
      [83181, 'E-RECHK', false, 'NEWLY HELD BY WAVE AE v6 (G1)'],
    ] as const) {
      const r = getRun26Row(id);
      const pay = useCure
        ? extractPayloadAfterHeld(r.cure_reason || '')
        : extractWhyFromResponseLine(r.response_line || r.cure_reason || '');
      const res = checkEnforcerFourLayerSubstance(pay, rule, rt26, kjv26, {
        verdict: 'DISAGREE',
        flaggedLine: r.flagged_line || '',
      });
      console.log(`    REPLAY Run 26 ${tag} ${id} (${rule}): ${res.ok ? 'PASS' : 'HOLD'} -- ${res.reason}`);
      assert(!res.ok, `WALL-15551/15553 F1/F7/G1: Run 26 row ${id} MUST HOLD`);
      assert(
        res.missing.some(m => /restates the evidentiary bar/i.test(m)),
        `WALL-15551/15553 F1/F7/G1: Run 26 row ${id} MUST trip L4_BAR_RESTATEMENT_RES, got: ${res.reason}`,
      );
    }

    // 6b. Symmetric split-clause, shared-verb (83044), accommodate, neither-excluded, concession-route, burden-survival -> HOLD
    const blockedSamples = [
      "Together they fit the challenger's pedigree claim and also fit the defender's origin account.",
      "The quoted lines fit the defense chain while still fitting the challenge reading.",
      "These witnesses fit one reading while they also fit the other reading on this record.",
      "Their divine-sonship and origin language fits the defender's distinction between father-role and begetting and the challenger's distinction between covenant sonship and the paternity people assume.",
      "The cited rows accommodate a distinction between public reckoning and begetting as well as the challenger's appeal to ancestry.",
      'Neither reading is excluded by the exhibited rows.',
      'The open timing grade must account for both readings rather than citing the endpoint alone.',
      'Both put the finding before the event they identify while differing about what that reason says.',
      'The contrast answers a mere analogy rather than excluding the competing distinction.',
      'Abandoning one proposed route withdraws that route rather than putting the surviving argument in conflict with the ancestry.',
      'The surviving keystone draws on the separate birth clauses rather than on the conceded reconstruction.',
      "The defender's chain survives the challenger's chain-breaking burden; this does not prove every step.",
      "Adam and Eve's account can stand alongside the limited claim without excluding it.",
      "The grade must weigh D4's reading alongside C1's appeal rather than citing one clause alone.",
      "The timing inference assumes the very sense it needs to decide alongside the competing readings.",
      "The loins comparison supports descent across generations, so premise 6 is spared and the standing is SELF-SUPPORTED with c=0.",
      "The cited witnesses support the lineage limb, therefore KEYSTONE D6 STANDS and RESULT is DEFENDER WINS.",
      // WALL-15555 H2 probes: bare `because` without quoted [L1]/[L2]/[L3] words MUST HOLD!
      "Mary's bearing supplies the maternal limb, so premise 6 is spared because the defender says so.",
      "Mary's bearing supplies the maternal limb, so premise 6 is spared because Mary bore the child.",
    ];
    for (const s of blockedSamples) {
      const r = checkSubstantiveL4Inference(s, 2);
      assert(!r.ok, `Expected hollow [L4] to HOLD: "${s}"`);
    }

    // 6c. DEF-WAE2-1 winner-picking contrasts, same-side two-limb fits, Berean convergence, and Ruling 421 absence -> PASS
    const allowedPositive = [
      "Remote fatherhood fits the challenger's account because the throne belongs to the same David whose fleshly seed Paul names.",
      "These verses fit the defender's Davidic-house limb and also fit the defender's maternal-birth limb.",
      "These rows fit the challenger's seed limb while still fitting the challenger's pedigree limb.",
      'The lexicon sense fits one verse in Matthew and also fits the other verse in Luke.',
      "The answer fits the defender's reading and refutes the challenger's objection.",
      "These verses fit the defender's account while the challenger's claim omits Matthew 1:20.",
      "These verses fit the defender's account, but the challenger's reading breaks on Romans 1:3.",
      "The grammar fits the defender's reading, yet the challenger's premise adds an unquoted event.",
      "The rows fit the challenger's seed limb while the defender's claim drops Acts 2:30.",
      "These verses fit the defender's account and the challenger's claim fails on Matthew 1:20.",
      "These verses fit the defender's account and the challenger's reading on Matthew 1:20 breaks the chain.",
      'Because Romans 1:3 names Davidic flesh and Acts 2:30 names fruit of his loins, both verses affirm bodily Davidic descent.',
      'Matthew 1:20 and Luke 1:35 name the Holy Ghost, and both passages affirm the child is anointed rather than removing the husband.',
      'The full answer joins Davidic flesh in Paul to Mary bearing the child and uses remote loins to explain how those descriptions fit together.',
      'Scripture, read precept upon precept, does not give a maternal tribe for Mary when Numbers 1:18 and Luke 2:4 are read together.',
      // WALL-15555 H1 probes: weighing VERSES/ROWS alongside one another MUST PASS!
      'Weighing Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" alongside Matthew 1:18 "before they came together" shows the child was found of the Holy Ghost before any coming together.',
      "When we weigh Numbers 1:18 'by the house of their fathers' alongside Luke 2:4 'of the house and lineage of David', the pedigree runs through the father, so the defender link breaks.",
    ];
    for (const s of allowedPositive) {
      const r = checkSubstantiveL4Inference(s, 2);
      assert(r.ok, `Expected valid substantive [L4] to PASS: "${s}" -> got: ${r.reason}`);
    }

    // WALL-15555 H2 end-to-end probes with full [L1]/[L3] layers:
    // Both bare `because` probes HOLD even with real layers; quoting a genuine [L1]/[L3] word after `because` PASSES!
    const h2Layers = parseFourLayerWhy(
      '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] placeholder',
    );
    for (const h2Bad of [
      "Mary's bearing supplies the maternal limb, so premise 6 is spared because the defender says so.",
      "Mary's bearing supplies the maternal limb, so premise 6 is spared because Mary bore the child.",
      'Mary\'s bearing supplies the maternal limb, so premise 6 is spared because "the" appears in the text.',
    ]) {
      const rBad = checkSubstantiveL4Inference(h2Bad, 2, h2Layers);
      assert(!rBad.ok, `WALL-15555 H2: bare/stopword because MUST HOLD: "${h2Bad}"`);
      console.log(`    REPLAY H2 HOLD: "${h2Bad.slice(0, 80)}..." -> HOLD`);
    }
    const h2Good =
      'The loins comparison supports descent across generations, so premise 6 is spared because Romans 1:3 states "made of the seed of David according to the flesh" and Acts 2:30 states "of the fruit of his loins".';
    const rH2Good = checkSubstantiveL4Inference(h2Good, 2, h2Layers);
    assert(rH2Good.ok, `WALL-15555 H2 positive control (quoted [L1]/[L3] words after because) MUST PASS, got: ${rH2Good.reason}`);
    console.log(`    REPLAY H2 PASS (quoted layer words after because): PASS`);

    // DEF-WAE7-2: Verbatim KJV quotes containing `;` or `.` inside quotes after `because` MUST STAY INTACT and PASS,
    // while an apostrophe possessive (`Mary's`) before an unquoted `.` MUST NOT bleed into a later sentence's quote!
    const h2SemiLayers = parseFourLayerWhy(
      '[L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L2] G4690 sperma (seed, offspring) | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh;" | [L4] placeholder',
    );
    const h2SemiGood =
      'The loins comparison supports descent across generations, so premise 6 is spared because Romans 1:3 states "made of the seed of David according to the flesh;" and Acts 2:30 states "of the fruit of his loins, according to the flesh;".';
    const rH2Semi = checkSubstantiveL4Inference(h2SemiGood, 2, h2SemiLayers);
    assert(rH2Semi.ok, `DEF-WAE7-2: verbatim KJV quote containing ';' after because MUST PASS, got: ${rH2Semi.reason}`);
    const h2DotLayers = parseFourLayerWhy(
      '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L3] Matthew 1:18 "before they came together," | [L4] placeholder',
    );
    const h2DotGood =
      'The conception texts govern the parentage claim, so premise 6 is spared because Matthew 1:20 states "for that which is conceived in her is of the Holy Ghost." and Matthew 1:18 states "before they came together,".';
    const rH2Dot = checkSubstantiveL4Inference(h2DotGood, 2, h2DotLayers);
    assert(rH2Dot.ok, `DEF-WAE7-2: verbatim KJV quote containing '.' after because MUST PASS, got: ${rH2Dot.reason}`);
    const h2PossessiveBleed =
      'The loins comparison supports descent across generations, so premise 6 is spared because Mary\'s claim holds. Joseph\'s verse mentions "seed of David".';
    const rH2Poss = checkSubstantiveL4Inference(h2PossessiveBleed, 2, h2SemiLayers);
    assert(!rH2Poss.ok, `DEF-WAE7-2: bare possessive before unquoted '.' MUST NOT bleed into next sentence quote`);
    console.log(`    REPLAY DEF-WAE7-2 (KJV ';' and '.' inside quotes PASS; possessive bleed HOLD): PASS`);

    // DEF-WAE7-1: eLayGateCure2024 (core/gate.ts gateLayCheckL4) MUST pass layers to checkSubstantiveL4Inference
    // so the H2 positive control (with KJV ';') CURES, while bare-because H2 probes stay HELD!
    const h2GateKjv = new Map<string, string>([
      [
        'romans 1:3',
        'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
      ],
      [
        'acts 2:30',
        'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
      ],
    ]);
    const h2GateItem = {
      gid: 'G-H2',
      key: 'D6 vs C6',
      lines: ['D6 vs C6: LINK BROKEN'],
      lay: { kind: 'ADVERSE-COL' },
    };
    const h2GateGoodAns = {
      id: 'G-H2',
      ans: 'CHANGE TO' as const,
      to: 'D6 vs C6: LINK BROKEN -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L2] G4690 sperma (seed, offspring) | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh;" | [L4] The loins comparison supports descent across generations, so premise 6 is spared because Romans 1:3 states "made of the seed of David according to the flesh;" and Acts 2:30 states "of the fruit of his loins, according to the flesh;".',
      why: '',
    };
    const rGateGood = eLayGateCure2024(h2GateItem, h2GateGoodAns, { kjvMap: h2GateKjv });
    assert(rGateGood.cured, `DEF-WAE7-1: eLayGateCure2024 MUST CURE valid H2 positive control, got: ${rGateGood.why}`);
    for (const badL4 of [
      "Mary's bearing supplies the maternal limb, so premise 6 is spared because the defender says so.",
      "Mary's bearing supplies the maternal limb, so premise 6 is spared because Mary bore the child.",
    ]) {
      const rGateBad = eLayGateCure2024(
        h2GateItem,
        {
          id: 'G-H2',
          ans: 'CHANGE TO',
          to: `D6 vs C6: LINK BROKEN -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L2] G4690 sperma (seed, offspring) | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh;" | [L4] ${badL4}`,
          why: '',
        },
        { kjvMap: h2GateKjv },
      );
      assert(!rGateBad.cured, `DEF-WAE7-1: eLayGateCure2024 MUST HOLD bare-because H2 probe: "${badL4}"`);
    }
    console.log(`    REPLAY DEF-WAE7-1 (eLayGateCure2024 H2 positive CURE + bare-because HOLD): PASS`);

    // 6d. Item 1 + WALL-15551 F4 unit controls: W4 bare-ref attack MUST yield 0 linked layers (HOLD);
    //     word-grounded 2-layer ([L1]+[L3], [L2]+[L3]) PASS; 0-layer & 1-layer HOLD; invalid [L2] cannot count!
    const l1Sample = 'Numbers 1:18 "and they declared their pedigrees after their families, by the house of their fathers"';
    const l2Sample = 'bayith (H1004), a house in the greatest variation of applications, especially family';
    const l3Sample = 'Luke 2:4 "because he was of the house and lineage of David"';
    const w4BareRef = checkL4TwoLayerFooting(
      'Numbers 1:18 and Luke 2:4 establish that the defender wins the debate.',
      { l1: l1Sample, l2: [l2Sample], l3: [l3Sample], l2Valid: true },
    );
    console.log(`    REPLAY F4 W4 bare-ref attack: ok=${w4BareRef.ok} linked=${JSON.stringify(w4BareRef.linkedLayers)}`);
    assert(
      !w4BareRef.ok && w4BareRef.linkedLayers.length === 0,
      `WALL-15551 F4: W4 bare-ref attack MUST yield 0 linked layers, got ${JSON.stringify(w4BareRef)}`,
    );
    // DEF-WAE4-1: shared-word / stopword quote double-credit attacks MUST HOLD (both without and with [L2])!
    for (const [label, attackL4] of [
      ['shared-word "house"', 'The word "house" proves the defender wins the debate.'],
      ['stopword "the"', 'The word "the" proves the defender wins the debate.'],
      ['stopword-phrase "of the"', 'The phrase "of the" proves the defender wins the debate.'],
    ] as const) {
      const noL2 = checkL4TwoLayerFooting(attackL4, { l1: l1Sample, l2: [], l3: [l3Sample], l2Valid: false });
      assert(
        !noL2.ok && noL2.linkedLayers.length === 0,
        `DEF-WAE4-1 (${label}, no L2): MUST yield 0 linked layers, got ${JSON.stringify(noL2)}`,
      );
      const withL2 = checkL4TwoLayerFooting(attackL4, { l1: l1Sample, l2: [l2Sample], l3: [l3Sample], l2Valid: true });
      assert(
        !withL2.ok && withL2.linkedLayers.length < 2,
        `DEF-WAE4-1 (${label}, with L2): MUST HOLD (<2 layers), got ${JSON.stringify(withL2)}`,
      );
      console.log(`    REPLAY DEF-WAE4-1 ${label}: noL2=${JSON.stringify(noL2.linkedLayers)} withL2=${JSON.stringify(withL2.linkedLayers)} -> HOLD`);
    }
    assert(
      checkL4TwoLayerFooting('Declaring pedigrees by the house of their fathers connects to the Davidic lineage.', { l1: l1Sample, l2: [l2Sample], l3: [l3Sample], l2Valid: true }).ok,
      'Expected [L1]+[L3] word-grounded footing to PASS',
    );
    assert(
      checkL4TwoLayerFooting('Because bayith (H1004) covers family reckoning and ties Joseph to the Davidic lineage, the house rule applies.', { l1: l1Sample, l2: [l2Sample], l3: [l3Sample], l2Valid: true }).ok,
      'Expected [L2]+[L3] valid footing to PASS',
    );
    assert(
      !checkL4TwoLayerFooting('Because bayith (H1004) covers family reckoning and ties Joseph to the Davidic lineage, the house rule applies.', { l1: l1Sample, l2: [l2Sample], l3: [l3Sample], l2Valid: false }).ok,
      'Invalid [L2] (l2Valid=false) MUST NOT count toward the 2-layer minimum',
    );
    assert(
      !checkL4TwoLayerFooting('Luke 2:4 ties Joseph to the Davidic lineage and public household reckoning.', { l1: l1Sample, l2: [l2Sample], l3: [l3Sample], l2Valid: true }).ok,
      '[L3]-only footing MUST HOLD',
    );

    // 6e. WALL-15557 J1: ref+quote pairing credits each named layer even when the quoted words also appear
    //     in another layer (82884's layers), while keeping single-quote double-credit and stopword attacks HELD!
    const j1Ev82884 = {
      l1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"',
      l2: [],
      l3: [
        'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost"; Matthew 1:24 "took unto him his wife"; Matthew 1:25 "knew her not till she had brought forth her firstborn son"',
      ],
      l2Valid: false,
    };
    const j1Probe1 =
      'Weighing Matthew 1:20 "of the Holy Ghost" alongside Matthew 1:18 "before they came together" shows the child was found of the Holy Ghost before any coming together.';
    const rJ1P1 = checkL4TwoLayerFooting(j1Probe1, j1Ev82884);
    assert(
      rJ1P1.ok && rJ1P1.linkedLayers.includes('[L1]') && rJ1P1.linkedLayers.includes('[L3]'),
      `WALL-15557 J1 probe 1 MUST PASS with [L1]+[L3], got ${JSON.stringify(rJ1P1)}`,
    );
    const j1Probe1Full = checkEnforcerFourLayerSubstance(
      `[L1] ${j1Ev82884.l1} | [L3] ${j1Ev82884.l3[0]} | [L4] ${j1Probe1}`,
      'K-SU',
      rt26,
      kjv26,
      { verdict: 'DISAGREE' },
    );
    assert(j1Probe1Full.ok, `WALL-15557 J1 probe 1 end-to-end MUST PASS, got: ${j1Probe1Full.reason}`);

    const j1Probe2 =
      'Weighing Matthew 1:20 "that which is conceived in her is of the Holy Ghost" alongside Matthew 1:18 "before they came together" shows the child was found of the Holy Ghost before any coming together.';
    const rJ1P2 = checkL4TwoLayerFooting(j1Probe2, j1Ev82884);
    assert(
      rJ1P2.ok && rJ1P2.linkedLayers.includes('[L1]') && rJ1P2.linkedLayers.includes('[L3]'),
      `WALL-15557 J1 probe 2 MUST PASS with [L1]+[L3], got ${JSON.stringify(rJ1P2)}`,
    );
    const j1Probe2Full = checkEnforcerFourLayerSubstance(
      `[L1] ${j1Ev82884.l1} | [L3] ${j1Ev82884.l3[0]} | [L4] ${j1Probe2}`,
      'K-SU',
      rt26,
      kjv26,
      { verdict: 'DISAGREE' },
    );
    assert(j1Probe2Full.ok, `WALL-15557 J1 probe 2 end-to-end MUST PASS, got: ${j1Probe2Full.reason}`);

    // J1 anti-bypass guards: single shared quote cannot double-credit two layers (both with and without [L2]),
    // and stopword-only ref+quote earns zero credit!
    for (const bypassText of [
      'Numbers 1:18 and Luke 2:4 both mention "house", so the defender wins.',
      'Numbers 1:18 "house" Luke 2:4 proves the defender wins.',
    ]) {
      const rNoL2 = checkL4TwoLayerFooting(bypassText, { l1: l1Sample, l2: [], l3: [l3Sample], l2Valid: false });
      assert(!rNoL2.ok, `WALL-15557 J1 anti-bypass (no L2) MUST HOLD: "${bypassText}" -> ${JSON.stringify(rNoL2)}`);
      const rWithL2 = checkL4TwoLayerFooting(bypassText, { l1: l1Sample, l2: [l2Sample], l3: [l3Sample], l2Valid: true });
      assert(!rWithL2.ok, `WALL-15557 J1 anti-bypass (with L2) MUST HOLD: "${bypassText}" -> ${JSON.stringify(rWithL2)}`);
    }
    const j1Stop = checkL4TwoLayerFooting(
      'Weighing Matthew 1:20 "of the" alongside Matthew 1:18 "the" shows the defender wins.',
      j1Ev82884,
    );
    assert(
      !j1Stop.ok && j1Stop.linkedLayers.length === 0,
      `WALL-15557 J1 stopword ref+quote MUST HOLD with 0 layers, got ${JSON.stringify(j1Stop)}`,
    );
    console.log(
      `    REPLAY J1 (probe1=${JSON.stringify(rJ1P1.linkedLayers)} PASS, probe2=${JSON.stringify(rJ1P2.linkedLayers)} PASS, single-quote & stopword anti-bypass HOLD): PASS`,
    );
  });

  console.log(`\n=== Phase 37 Wave AE v9 Suite: ${passed}/${passed} PASS ===`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
