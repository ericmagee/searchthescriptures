import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { applyFactualAppealResponse, type FactualAppealPreFilterReport } from '../core/factual_appeal.ts';
import { gateEvaluateReply, type GateItemSpec } from '../core/gate.ts';
import {
  checkSubstantiveL4Inference,
  isAdverseJudgeRewriteLine,
  scanPkgLayFourLayerProof,
} from '../core/panel_cure_audit.ts';
import {
  checkEnforcerFourLayerSubstance,
  ENFORCER_FOUR_LAYER_RULES,
  runCureEvaluate,
  runEnforcerAudit,
  runRereadAndGate,
  runSendBackBuild,
} from '../core/panel_pipeline.ts';
import { evaluateHoldUnaUnd, type SendBackItemSpec } from '../core/sendback.ts';
import {
  groundSendBackCandidatesWithEnforcer,
  stageAltCure,
  stageAltFum,
  stageEnforcers,
  stageJudgeContradiction,
  stageLateGate,
  stagePanelCuring,
  stageRereadAndGate,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import {
  stagePrePanelAssumeAndSyn,
  stagePrePanelCloseChal,
  stagePrePanelCloseDef,
} from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, LlmCallRequest, LlmCallResponse, OrchestratorTransports } from '../orchestrator/types.ts';
import { buildGateUserPrompt, buildPanelCureUserPrompt, buildSendBackUserPrompt } from '../prompts/panel_prompts.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

const __dir = dirname(fileURLToPath(import.meta.url));
const fixturePath = join(__dir, 'fixtures', 'run24_e4l_rows.json');
const fixture = JSON.parse(readFileSync(fixturePath, 'utf8')) as {
  run_token: string;
  rows: Array<{
    id: number;
    seat: string;
    seat_role: string;
    kind: string;
    rule: string;
    item: string;
    flagged_line: string | null;
    response_line: string | null;
    cure_status: string | null;
    cure_reason: string | null;
  }>;
  kjvMap: Record<string, string>;
  rounds: Record<'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4', string>;
};

const run24KjvMap = new Map<string, string>(Object.entries(fixture.kjvMap));
const run24RoundsText = Object.values(fixture.rounds).join('\n\n');

function extractWhyFromResponseLine(resp: string): string {
  const m = resp.match(/--\s*(?:DISAGREE|AGREE)\s*(?:--\s*RIGHT\s*:\s*[^-]+)?--\s*([\s\S]+)$/i);
  return m ? m[1].trim() : resp.trim();
}

function makeBaseCheckpoint(): DebateCheckpoint {
  const kjvRows = Object.entries(fixture.kjvMap).map(([key, text]) => {
    const m = key.match(/^(.+?)\s+(\d+):(\d+)$/);
    const bookRaw = m ? m[1] : 'Matthew';
    const book = bookRaw
      .split(' ')
      .map(w => (w.length ? w[0].toUpperCase() + w.slice(1) : w))
      .join(' ');
    return {
      book,
      chapter: m ? Number(m[2]) : 1,
      verse: m ? Number(m[3]) : 1,
      text,
    };
  });
  return {
    run_token: fixture.run_token,
    stage_cursor: 'ENFORCERS',
    request: {
      topic: 'Did Christ have a biological father?',
      defender: 'claude',
      challenger: 'spark',
    },
    flags: {
      regrade: false,
      regrade_dry: false,
      enable_qr: false,
      lazy_accept: false,
      cure_trial_resend: false,
      assume_enforce: false,
      close_enforcer_llm: true,
      enableFactualAppeal: true,
    },
    model_catalog: [],
    seats: {
      defender: { seat: 'claude', fam: 'anthropic', api_model: 'claude-sonnet-5-5', max_tokens: 16000 },
      challenger: { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark', max_tokens: 16000 },
      judges: [
        { seat: 'qwen4max', fam: 'qwen', api_model: 'qwen/qwen-4-max', max_tokens: 16000 },
        { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', max_tokens: 16000 },
        { seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-terra', max_tokens: 16000 },
      ],
      reserve: null,
      alternates: [],
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', max_tokens: 16000 },
      enforcer2: { seat: 'grok', fam: 'grok', api_model: 'grok-4.7', max_tokens: 16000 },
      synthesis: { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', max_tokens: 16000 },
    },
    rounds: { ...fixture.rounds },
    verse_sheets: { run24: kjvRows },
    synthesis: '',
    panel_prompts: [],
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    call_costs: [],
    enforcer_seats_used: [],
  } as unknown as DebateCheckpoint;
}

function makeMockTransports(
  onLlm: (req: LlmCallRequest) => Promise<LlmCallResponse> | LlmCallResponse,
): OrchestratorTransports {
  return {
    llm: {
      call: async req => await onLlm(req),
    },
    db: {
      readKjvVerses: async refs =>
        refs
          .map(r => {
            const key = `${r.book} ${r.chapter}:${r.verse}`.toLowerCase();
            const text = run24KjvMap.get(key);
            return text ? { book: r.book, chapter: r.chapter, verse: r.verse, text } : null;
          })
          .filter((x): x is { book: string; chapter: number; verse: number; text: string } => x !== null),
    },
  } as unknown as OrchestratorTransports;
}

const VALID_FOUR_LAYER_WHY =
  '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | ' +
  '[L3] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" ; ' +
  'Romans 1:3 "which was made of the seed of David according to the flesh" | ' +
  '[L4] Matthew 1:20 names the Holy Ghost and Matthew 1:18 dates the finding before union.';

const BAR_RESTATING_FOUR_LAYER_WHY =
  '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | ' +
  '[L3] Romans 1:3 "which was made of the seed of David according to the flesh" | ' +
  '[L4] These rows do not establish that the declared link breaks, leaving room for the chain to stand.';

async function main(): Promise<void> {
  let passed = 0;
  const runTest = async (name: string, fn: () => Promise<void> | void) => {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  console.log('=== Phase 35: Wave AC v3 Four-Layer Enforcement & Run 24 Empirical Suite ===');

  // 1. SERVICE_VERSION and ENFORCER_FOUR_LAYER_RULES completeness
  await runTest('1. SERVICE_VERSION is >= 0.39.0 and ENFORCER_FOUR_LAYER_RULES covers all 25 rules', () => {
    assert(/^0\.(?:39|[4-9]\d+)\.\d+$/.test(SERVICE_VERSION), `Expected SERVICE_VERSION >= 0.39.0, got ${SERVICE_VERSION}`);
    const required = [
      'E-ANS', 'E-COL', 'E-PREM', 'E-HOLD', 'E-RES', 'E-KEY', 'E-TALLY', 'E-REREAD',
      'E-SYN', 'E-ASSUME', 'E-PRESS', 'E-CLOSECON', 'K-S3',
      'E-HOLD-UNA', 'E-HOLD-UND', 'E-OOR', 'E-CHAIN', 'E-LAY', 'E-R398',
      'E-GATE', 'E-SCK', 'E-RECHK', 'K-G7', 'K-CNT', 'E-LATE-GATE',
    ];
    for (const r of required) {
      assert(ENFORCER_FOUR_LAYER_RULES.has(r), `Missing rule ${r} in ENFORCER_FOUR_LAYER_RULES`);
    }
  });

  // 2. Run 24 Empirical 18 DISAGREE rows: Wave AF (`WALL-15568` both-readings bar) additionally
  // holds `82348` ("support D2's distinction ..., while ... support C3's naming argument"), yielding
  // exact 1/18 PASS (82438) & 17/18 HOLD (incl. 82348, 82349, 82343, 82350, 82352, 82434, 82435).
  await runTest('2. Run 24 empirical 18 DISAGREE rows: 1/18 PASS (82438) & 17/18 HOLD (incl. 82348/82349/82343/82350/82352/82434/82435)', () => {
    const disagreeRows = fixture.rows.filter(
      r => r.response_line && /--\s*DISAGREE\b/i.test(r.response_line),
    );
    assert(disagreeRows.length === 18, `Expected 18 Run 24 DISAGREE rows, got ${disagreeRows.length}`);
    const passIds: number[] = [];
    const holdIds: number[] = [];
    const wrongIfLog: string[] = [];
    for (const row of disagreeRows) {
      const why = extractWhyFromResponseLine(row.response_line!);
      const res = checkEnforcerFourLayerSubstance(why, row.rule, run24RoundsText, run24KjvMap, {
        verdict: 'DISAGREE',
        flaggedLine: row.flagged_line || '',
      });
      if (res.ok) passIds.push(row.id);
      else holdIds.push(row.id);
      if ([82343, 82348, 82349, 82350, 82352, 82434, 82435, 82438].includes(row.id)) {
        wrongIfLog.push(`WRONG-IF DISAGREE row ${row.id} (${row.rule} ${row.item}): ${res.ok ? 'PASS' : 'HOLD'} -- ${res.reason}`);
      }
    }
    for (const ln of wrongIfLog) console.log(`    ${ln}`);
    // Under Wave AI (`130`-char `[L4]` cap), Run 24 row 82438 (pre-cap 241c `[L4]`) fails ONLY
    // on `130-character maximum` (0 layer/substance defects), while all 17 bad rows still HOLD.
    const r82438 = disagreeRows.find(r => r.id === 82438)!;
    const chk82438 = checkEnforcerFourLayerSubstance(extractWhyFromResponseLine(r82438.response_line!), r82438.rule, run24RoundsText, run24KjvMap, {
      verdict: 'DISAGREE',
      flaggedLine: r82438.flagged_line || '',
    });
    assert(
      chk82438.ok || (chk82438.missing.length === 1 && chk82438.missing[0].includes('L4 field length MAX is 130 char.')),
      `Expected Run 24 row 82438 to pass or fail ONLY on 130-char cap, got: ${chk82438.reason}`,
    );
    assert(holdIds.length >= 17, `Expected >=17 HOLD rows (17 bad + pre-cap 82438), got ${holdIds.length}`);
    for (const mustHold of [82343, 82348, 82349, 82350, 82352, 82434, 82435]) {
      assert(holdIds.includes(mustHold), `Expected Run 24 row ${mustHold} to HOLD`);
    }
  });

  // 3. Run 24 Empirical 4 Bare AGREE rows (82351, 82387..82389): ALL 4 HOLD; substantive AGREE PASSES
  await runTest('3. Run 24 empirical 4 bare AGREE rows (82351, 82387-82389) HOLD; four-layer AGREE PASSES', () => {
    const agreeRows = fixture.rows.filter(
      r => r.response_line && /--\s*AGREE\b/i.test(r.response_line),
    );
    assert(agreeRows.length === 4, `Expected 4 Run 24 bare AGREE rows, got ${agreeRows.length}`);
    for (const row of agreeRows) {
      const why = extractWhyFromResponseLine(row.response_line!);
      const res = checkEnforcerFourLayerSubstance(why, row.rule, run24RoundsText, run24KjvMap, {
        verdict: 'AGREE',
        flaggedLine: row.flagged_line || '',
      });
      console.log(`    WRONG-IF AGREE row ${row.id} (${row.rule} ${row.item}): ${res.ok ? 'PASS' : 'HOLD'} -- ${res.reason}`);
      assert(!res.ok, `Expected bare AGREE row ${row.id} to HOLD`);
    }

    // Verify runEnforcerAudit holds bare AGREE and passes four-layer AGREE
    const dummySeat = {
      seat: 'sol',
      raw_text: 'RESULT: HELD',
      drv_items: [],
      removed: false,
    } as unknown as JudgeSeatOutcome;
    const reply =
      `ENFORCER: V1.1 -- AGREE -- RIGHT: FOLLOWS -- Matches the rounds.\n` +
      `ENFORCER: V2.1 -- AGREE -- RIGHT: FOLLOWS -- ${VALID_FOUR_LAYER_WHY}`;
    const audit = runEnforcerAudit(
      [dummySeat],
      [
        { id: 'V1.1', seat: 'sol', rule: 'E-ANS', line: 'ANSWER CHECK: HELD' },
        { id: 'V2.1', seat: 'sol', rule: 'E-ANS', line: 'ANSWER CHECK: HELD' },
      ],
      reply,
      fixture.run_token,
      'panel',
      run24RoundsText,
      { kjvMap: run24KjvMap, skipDeterministicScans: true, skipKs3Followup: true },
    );
    const r1 = audit.logs.find(l => l.item === 'V1.1');
    const r2 = audit.logs.find(l => l.item === 'V2.1');
    assert(r1?.cure_status === 'HELD', `Expected bare AGREE V1.1 HELD, got ${r1?.cure_status}`);
    assert(r2?.cure_status === 'AGREE', `Expected grounded AGREE V2.1 AGREE, got ${r2?.cure_status}`);
  });

  // 4. Run 24 Empirical 3 pkgUNA Null Rows (82479..82481): fail-closed unless Enforcer grounds with four layers
  await runTest('4. Run 24 3 pkgUNA null rows (82479-82481): HOLD ungrounded, SENT only when Enforcer grounds four layers', async () => {
    const unaRows = fixture.rows.filter(
      r => r.response_line === null && /pkgUNA/i.test(String(r.cure_reason || '')),
    );
    assert(unaRows.length === 3, `Expected 3 Run 24 pkgUNA null rows, got ${unaRows.length}`);
    for (const r of unaRows) {
      assert(r.response_line === null, `Expected null response_line on ${r.id}`);
    }

    // Direct fail-closed check on runSendBackBuild & buildSendBackUserPrompt
    const ungroundedSpecs: SendBackItemSpec[] = unaRows.map((r, i) => ({
      sid: `S${i + 1}`,
      rule: 'E-HOLD-UNA',
      line: r.flagged_line || '',
      why: r.cure_reason || 'pkgUNA candidate',
      four_layer_ok: false,
    }));
    const sbDrop = runSendBackBuild(ungroundedSpecs, { assume_enforce: false });
    assert(sbDrop.items.length === 0, `Expected 0 items sent from ungrounded pkgUNA, got ${sbDrop.items.length}`);
    assert((sbDrop.held_ungrounded?.length || 0) === 3, 'Expected 3 held_ungrounded items');
    const emptyPrompt = buildSendBackUserPrompt(
      ungroundedSpecs.map(s => ({ sid: s.sid, rule: s.rule, flagged_line: s.line, reason: s.why, four_layer_ok: false })),
      '',
    );
    assert(emptyPrompt === '', 'Expected empty send-back prompt when all items have four_layer_ok: false');

    // Grounding helper: no transport -> all 3 HELD
    const cp = makeBaseCheckpoint();
    const cands = unaRows.map(r => ({
      id: String(r.id),
      seat: r.seat,
      rule: r.rule,
      flagged_line: r.flagged_line || '',
      detector_note: r.cure_reason || 'pkgUNA candidate',
    }));
    const noTxRes = await groundSendBackCandidatesWithEnforcer(cp, cands, undefined, 'panel', 'TEST_UNA_NOTX');
    assert(noTxRes.groundedById.size === 0, 'Expected 0 grounded without transport');
    assert(noTxRes.logs.every(l => l.cure_status === 'HELD'), 'Expected all HELD without transport');

    // Grounding helper: 82479 declines (AGREE), 82480 bar-restates [L4], 82481 genuine four-layer DISAGREE
    const mockTx = makeMockTransports(req => {
      if (req.stage.includes('_OVERSIGHT')) {
        const u = req.messages.map(m => String(m.content || '')).join('\n');
        const ids = [...new Set([...u.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(O\d+\.\d+)/g)].map(m => m[1]))];
        return {
          text: (ids.length ? ids : ['O1.1'])
            .map(id => `OVERSIGHT: ${id} -- APPROVE -- ${VALID_FOUR_LAYER_WHY}`)
            .join('\n'),
          finish_reason: 'stop',
        };
      }
      return {
        text:
          `ENFORCER: S1.1 -- AGREE -- RIGHT: FOLLOWS -- ${VALID_FOUR_LAYER_WHY}\n` +
          `ENFORCER: S2.1 -- DISAGREE -- RIGHT: UNANSWERED -- ${BAR_RESTATING_FOUR_LAYER_WHY}\n` +
          `ENFORCER: S3.1 -- DISAGREE -- RIGHT: UNANSWERED -- ${VALID_FOUR_LAYER_WHY}`,
        finish_reason: 'stop',
      };
    });
    const groundedRes = await groundSendBackCandidatesWithEnforcer(cp, cands, mockTx, 'panel', 'TEST_UNA_GROUND');
    assert(!groundedRes.groundedById.has('82479'), 'Expected 82479 declined -> HELD');
    assert(!groundedRes.groundedById.has('82480'), 'Expected 82480 bar-restating -> HELD');
    assert(groundedRes.groundedById.get('82481')?.four_layer_ok === true, 'Expected 82481 grounded -> SENT');
    for (const r of unaRows) {
      const st = groundedRes.groundedById.has(String(r.id)) ? 'SENT (four_layer_ok=true)' : 'HELD (not sent)';
      console.log(`    WRONG-IF pkgUNA row ${r.id} (${r.seat} ${r.item}): ${st}`);
    }

    // End-to-end stageSendbackRereadGate: ungrounded sb_item declined by Enforcer -> judge NOT called!
    let judgeCalled = false;
    const declineTx = makeMockTransports(req => {
      if (req.stage.includes('SENDBACK_GROUND')) {
        return { text: `ENFORCER: S1.1 -- AGREE -- RIGHT: FOLLOWS -- ${VALID_FOUR_LAYER_WHY}`, finish_reason: 'stop' };
      }
      judgeCalled = true;
      return { text: 'S1: KEEP -- ...', finish_reason: 'stop' };
    });
    const cpSb = makeBaseCheckpoint();
    cpSb.panel_judgments = [
      {
        seat: 'qwen4max',
        pool_seat: 'qwen4max',
        fam: 'qwen',
        api_model: 'qwen/qwen-4-max',
        role: 'panel',
        raw_text: unaRows[0].flagged_line || 'WHICH HOLDS: CHALLENGER',
        verdict_tag: 'BROKEN',
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 1,
        challenger_conceded_links: 1,
        drv_items: [],
        drv_uncured: 0,
        removed: false,
        sb_items: [
          {
            sid: 'S1',
            rule: 'E-HOLD-UNA',
            line: unaRows[0].flagged_line || '',
            why: unaRows[0].cure_reason || '',
            four_layer_ok: false,
          },
        ],
      } as unknown as JudgeSeatOutcome,
    ];
    const afterSb = await stageSendbackRereadGate(cpSb, declineTx);
    assert(!judgeCalled, 'Judge MUST NOT be called when Enforcer declines code-made send-back candidate');
    assert(afterSb.sendback_summary?.items_sent === 0, 'Expected items_sent=0 when all candidates held');
  });

  // 5. Run 24 Empirical 4 E-GATE rows (82487/82488/82493/82494) + E-SCK/K-G7/K-CNT Gate & Late-Gate grounding
  await runTest('5. Run 24 4 E-GATE rows (82487/82488/82493/82494) & E-SCK/K-G7/K-CNT Gate + Late-Gate grounding (fail-closed, 0 false no-answer)', async () => {
    const gateRows = fixture.rows.filter(r => r.rule === 'E-GATE');
    assert(gateRows.length === 4, `Expected 4 Run 24 E-GATE rows, got ${gateRows.length}`);

    // buildGateUserPrompt fails closed when four_layer_ok: false (even for E-SCK / K-G7 / K-CNT)
    const blockedGatePrompt = buildGateUserPrompt(
      gateRows.map((r, i) => ({
        gid: `G${i + 1}`,
        kind: 'STANDING VS COUNT',
        src: i % 2 === 0 ? 'E-SCK' : 'K-G7',
        why: r.cure_reason || 'standing vs count',
        lines: [r.flagged_line || ''],
        four_layer_ok: false,
      })),
      true,
      false,
      '',
    );
    assert(blockedGatePrompt === '', 'Expected buildGateUserPrompt to return empty string on four_layer_ok:false E-SCK/K-G7 items');

    // Trigger real preGate standing-vs-count mismatch (`DEFENSE STANDING: SELF-SUPPORTED` with `CONCEDED LINKS: 2`)
    const mismatchJudgeText =
      `DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=2 -- Two links broken.\n` +
      `CHALLENGE STANDING: SELF-SUPPORTED -- L=5 c=0 -- None broken.\n` +
      `CONCEDED LINKS: 2 (D1, D2)\n` +
      `CHALLENGER CONCEDED LINKS: 0\n` +
      `RESULT: HELD`;
    const baseOutcome = {
      seat: 'sol',
      pool_seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      role: 'panel' as const,
      raw_text: mismatchJudgeText,
      verdict_tag: 'HELD',
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 2,
      challenger_conceded_links: 0,
      drv_items: [],
      drv_uncured: 0,
      removed: false,
      conversation_messages: [{ role: 'assistant', content: mismatchJudgeText }],
    } as unknown as JudgeSeatOutcome;

    // 5a: Enforcer declines E-SCK/K-G7 Gate item -> Gate LLM NOT called, 0 no-answer, seat stays NOT removed!
    const cpGateDecline = makeBaseCheckpoint();
    cpGateDecline.panel_judgments = [baseOutcome];
    cpGateDecline.pending_sendback_results = [
      {
        seat: 'sol',
        sb_items: [{ sid: 'S1', rule: 'E-ANS', line: 'RESULT: HELD', why: VALID_FOUR_LAYER_WHY, four_layer_ok: true }],
        sb_reply: `SENDBACK: S1 || KEEP || ${VALID_FOUR_LAYER_WHY}`,
        sb_messages: [{ role: 'assistant', content: mismatchJudgeText }, { role: 'user', content: 'S1' }],
        tail: '',
      },
    ];
    let gateJudgeCallsDecline = 0;
    const declineGateTx = makeMockTransports(req => {
      if (req.stage.includes('GATE_GROUND')) {
        return {
          text:
            `ENFORCER: S1.1 -- AGREE -- RIGHT: FOLLOWS -- ${VALID_FOUR_LAYER_WHY}\n` +
            `ENFORCER: S2.1 -- AGREE -- RIGHT: FOLLOWS -- ${VALID_FOUR_LAYER_WHY}`,
          finish_reason: 'stop',
        };
      }
      if (req.stage.includes('_GATE')) gateJudgeCallsDecline++;
      return { text: 'G1: KEEP -- ...', finish_reason: 'stop' };
    });
    const afterGateDecline = await stageRereadAndGate(cpGateDecline, declineGateTx);
    assert(gateJudgeCallsDecline === 0, `Expected 0 Gate judge calls when Enforcer declined E-SCK/K-G7, got ${gateJudgeCallsDecline}`);
    assert(!afterGateDecline.panel_judgments[0].removed, 'Expected seat NOT removed when Gate item held');
    const hasFalseNoAns = afterGateDecline.enforcer_log.some(
      l => l.rule === 'E-GATE' && /no answer to gate item/i.test(String(l.cure_reason || '')),
    );
    assert(!hasFalseNoAns, 'Expected ZERO false no-answer penalties for held Gate items');

    // 5b: Enforcer grounds G1 (four_layer_ok=true) and declines any G2 -> ONLY G1 sent & evaluated in postGate!
    const cpGatePartial = makeBaseCheckpoint();
    cpGatePartial.panel_judgments = [baseOutcome];
    cpGatePartial.pending_sendback_results = cpGateDecline.pending_sendback_results;
    let sentGatePromptText = '';
    const partialGateTx = makeMockTransports(req => {
      if (req.stage.includes('_OVERSIGHT')) {
        const u = req.messages.map(m => String(m.content || '')).join('\n');
        const ids = [...new Set([...u.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(O\d+\.\d+)/g)].map(m => m[1]))];
        return {
          text: (ids.length ? ids : ['O1.1'])
            .map(id => `OVERSIGHT: ${id} -- APPROVE -- ${VALID_FOUR_LAYER_WHY}`)
            .join('\n'),
          finish_reason: 'stop',
        };
      }
      if (req.stage.includes('GATE_GROUND')) {
        return {
          text:
            `ENFORCER: S1.1 -- DISAGREE -- RIGHT: PROP-DEPENDENT -- ${VALID_FOUR_LAYER_WHY}\n` +
            `ENFORCER: S2.1 -- AGREE -- RIGHT: FOLLOWS -- ${VALID_FOUR_LAYER_WHY}`,
          finish_reason: 'stop',
        };
      }
      if (req.stage.includes('_GATE')) {
        sentGatePromptText = req.messages[req.messages.length - 1]?.content || '';
        return {
          text:
            `GATE: G1 || CHANGE TO: DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2 -- ${VALID_FOUR_LAYER_WHY} || ${VALID_FOUR_LAYER_WHY}`,
          finish_reason: 'stop',
        };
      }
      return { text: '', finish_reason: 'stop' };
    });
    const afterGatePartial = await stageRereadAndGate(cpGatePartial, partialGateTx);
    assert(sentGatePromptText.includes('G1 ('), 'Expected grounded G1 in Gate prompt');
    assert(!sentGatePromptText.includes('G2 ('), 'Expected declined G2 omitted from Gate prompt');
    const falseNoAnsPartial = afterGatePartial.enforcer_log.some(
      l => l.rule === 'E-GATE' && /no answer to gate item/i.test(String(l.cure_reason || '')),
    );
    assert(!falseNoAnsPartial, 'Expected ZERO false no-answer penalty on declined G2 inside postGate');

    for (const r of gateRows) {
      console.log(`    WRONG-IF E-GATE row ${r.id} (${r.seat} ${r.item}): fail-closed unless Enforcer grounds with four layers`);
    }

    // 5c: Late-Gate grounding (fail-closed when Enforcer declines, sent when grounded)
    const lateItem: GateItemSpec = {
      gid: 'G1',
      kind: 'SCK624 E-GCA',
      src: 'E-SCK',
      key: 'E-SCK|SCK624|L1',
      lines: [gateRows[0].flagged_line || 'DEFENSE STANDING: SELF-SUPPORTED'],
      why: 'Late-gate E-SCK candidate',
      live: true,
      four_layer_ok: false,
    };
    const cpLate = makeBaseCheckpoint();
    cpLate.panel_judgments = [baseOutcome];
    cpLate.pending_late_gate = [
      {
        seat: 'sol',
        role: 'panel',
        stage_prefix: 'PANEL',
        tail: '',
        late_items: [lateItem as unknown as Record<string, unknown>],
      },
    ];
    let lateJudgeCalls = 0;
    const lateDeclineTx = makeMockTransports(req => {
      if (req.stage.includes('LATE_GATE_GROUND')) {
        return { text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: PROP-DEPENDENT -- ${BAR_RESTATING_FOUR_LAYER_WHY}`, finish_reason: 'stop' };
      }
      if (req.stage.includes('LATE_GATE')) lateJudgeCalls++;
      return { text: 'G1: KEEP -- ok', finish_reason: 'stop' };
    });
    const afterLateDecline = await stageLateGate(cpLate, lateDeclineTx);
    assert(lateJudgeCalls === 0, 'Expected 0 Late-Gate judge calls when Enforcer returned bar-restating [L4]');
    assert(
      afterLateDecline.enforcer_log.some(l => l.cure_status === 'HELD'),
      'Expected HELD log for bar-restating Late-Gate candidate',
    );
  });

  // 6. Adverse Judge CHANGE TO gating (ZERO isBookkeeping exemption: E-SCK, K-G7, K-CNT, Send-Back, Cure, Appeal)
  await runTest('6. Adverse judge CHANGE TO gating on E-SCK/K-G7/K-CNT, Send-Back, Cure, and Appeal', () => {
    const t2Base =
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All links hold.\n' +
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=5 c=0 -- All links hold.';
    const flCheck = (txt: string, rule: string, line: string) =>
      checkEnforcerFourLayerSubstance(txt, rule, run24RoundsText, run24KjvMap, {
        verdict: 'CHANGE',
        flaggedLine: line,
      });

    // 6a. Gate E-SCK / K-G7 / K-CNT adverse CHANGE TO WITHOUT four layers -> BLOCKED (T2 unchanged!)
    for (const [src, kind] of [
      ['E-SCK', 'STANDING VS COUNT'],
      ['E-RECHK', 'RULE K-G7'],
      ['E-RECHK', 'RULE K-CNT'],
    ] as const) {
      const gItem: GateItemSpec = {
        gid: 'G1',
        kind,
        src,
        key: `${src}|${kind}|1`,
        lines: ['DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All links hold.'],
        why: VALID_FOUR_LAYER_WHY,
        live: true,
        four_layer_ok: true,
      };
      const bareChange = 'GATE: G1 || CHANGE TO: DEFENSE STANDING: COLLAPSED -- L=6 c=2 -- Broken because I say so. || No layers.';
      const resBare = gateEvaluateReply(t2Base, [gItem], bareChange, fixture.rounds, [], run24KjvMap, flCheck);
      assert(resBare.res.length === 1 && !resBare.res[0].cured, `Expected bare adverse ${src}/${kind} CHANGE TO to be UNCURED`);
      assert(!resBare.T1.includes('COLLAPSED'), `Expected T2 NOT mutated on bare adverse ${src}/${kind} CHANGE TO`);

      const groundedChange = `GATE: G1 || CHANGE TO: DEFENSE STANDING: COLLAPSED -- L=6 c=2 -- ${VALID_FOUR_LAYER_WHY} || ${VALID_FOUR_LAYER_WHY}`;
      const resGrounded = gateEvaluateReply(t2Base, [gItem], groundedChange, fixture.rounds, [], run24KjvMap, flCheck);
      assert(resGrounded.res.length === 1 && resGrounded.res[0].cured, `Expected grounded adverse ${src}/${kind} CHANGE TO to be CURED, got: ${resGrounded.res[0]?.why}`);
      assert(resGrounded.T1.includes('COLLAPSED'), `Expected T2 mutated on grounded adverse ${src}/${kind} CHANGE TO`);
    }

    // 6b. Send-Back adverse CHANGE TO via evaluateHoldUnaUnd
    const sbItem: SendBackItemSpec = {
      sid: 'S1',
      rule: 'E-HOLD-UNA',
      line: 'D1 vs C1: UNDERDETERMINED -- Open.',
      why: VALID_FOUR_LAYER_WHY,
      four_layer_ok: true,
    };
    const unaBare = evaluateHoldUnaUnd(
      sbItem,
      'D1 vs C1: DEFENDER LINK BROKEN -- Because it failed without layers.',
      {
        ans: 'CHANGE',
        why: 'Because it failed.',
        fourLayerCheck: txt => checkEnforcerFourLayerSubstance(txt, 'E-HOLD-UNA', run24RoundsText, run24KjvMap, { verdict: 'CHANGE' }),
      },
    );
    assert(!unaBare.cured, 'Expected bare adverse Send-Back CHANGE TO rejected');
    const unaGood = evaluateHoldUnaUnd(
      sbItem,
      `D1 vs C1: DEFENDER LINK BROKEN -- ${VALID_FOUR_LAYER_WHY}`,
      {
        ans: 'CHANGE',
        why: VALID_FOUR_LAYER_WHY,
        fourLayerCheck: txt => checkEnforcerFourLayerSubstance(txt, 'E-HOLD-UNA', run24RoundsText, run24KjvMap, { verdict: 'CHANGE' }),
      },
    );
    assert(unaGood.cured, `Expected grounded adverse Send-Back CHANGE TO accepted, got: ${unaGood.why}`);

    // 6c. Cure adverse CHANGE TO via runCureEvaluate
    const cureOutcome = {
      seat: 'sol',
      raw_text: 'D1 vs C1: UNDERDETERMINED -- Open.\nRESULT: HELD',
      verdict_tag: 'HELD',
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
      drv_items: [
        {
          rule: 'K-B',
          link: 'D1 vs C1',
          line: 'D1 vs C1: UNDERDETERMINED -- Open.',
          why: 'Defect on D1 vs C1',
          live: true,
          status: 'UNCURED',
        },
      ],
      drv_uncured: 1,
      removed: false,
    } as unknown as JudgeSeatOutcome;
    const cureBare = runCureEvaluate(
      cureOutcome,
      'D1 vs C1: DEFENDER LINK BROKEN -- Fails without layers.',
      { cure_trial_resend: false },
      fixture.rounds,
      { kjvMap: run24KjvMap },
    );
    assert(cureBare.outcome.drv_uncured >= 1, 'Expected bare adverse Cure rewrite blocked (UNCURED)');
    const cureGood = runCureEvaluate(
      cureOutcome,
      `D1 vs C1: DEFENDER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Luke 2:48 "behold, thy father and I have sought thee sorrowing." | [L3] Romans 1:3 "which was made of the seed of David according to the flesh" -- DECIDES [L4]: "Luke 2:48 names Joseph father and Romans 1:3 requires Davidic seed, breaking the link." -- FROM: [L1] Luke 2:48 | [L3] Romans 1:3 -- MEETS: [CR1] "no human father" -- WHY IT FAILS: [L1] Luke 2:48`,
      { cure_trial_resend: false },
      fixture.rounds,
      { kjvMap: run24KjvMap },
    );
    assert(cureGood.outcome.drv_uncured === 0, `Expected grounded adverse Cure rewrite CURED, got drv_uncured=${cureGood.outcome.drv_uncured} items=${JSON.stringify(cureGood.outcome.drv_items)}`);

    // 6d. Factual Appeal adverse move via applyFactualAppealResponse
    const preFilter = {
      seat: 'sol',
      accepted_claims: [{ claim_id: 'C-FA-1', side: 'challenger', error_class: 'INTERNAL_CONTRADICTION', accepted: true }],
      rejected_claims: [],
      should_call_judge: true,
      by_side: { defender: { submitted: 0, accepted: 0, rejected: 0 }, challenger: { submitted: 1, accepted: 1, rejected: 0 } },
    } as unknown as FactualAppealPreFilterReport;
    const appealBase = {
      seat: 'sol',
      raw_text: 'RESULT: HELD',
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
    };
    const bareAppealJson = JSON.stringify({
      appeal_rulings: [{ claim_id: 'C-FA-1', ruling: 'UPHELD', reason: 'Unstated without layers.' }],
      verdict_tag: 'BROKEN',
      defense_standing: 'COLLAPSED',
      conceded_links: 1,
      reasoning: 'No four-layer proof provided.',
    });
    const appBare = applyFactualAppealResponse(appealBase, preFilter, bareAppealJson, txt =>
      checkEnforcerFourLayerSubstance(txt, 'E-GATE', run24RoundsText, run24KjvMap, { verdict: 'CHANGE' }),
    );
    assert(appBare.updated.framework_verdict === 'HELD', 'Expected bare adverse appeal move blocked');
    const goodAppealJson = JSON.stringify({
      appeal_rulings: [{ claim_id: 'C-FA-1', ruling: 'UPHELD', reason: VALID_FOUR_LAYER_WHY }],
      verdict_tag: 'BROKEN',
      defense_standing: 'COLLAPSED',
      conceded_links: 1,
      reasoning: VALID_FOUR_LAYER_WHY,
    });
    const appGood = applyFactualAppealResponse(appealBase, preFilter, goodAppealJson, txt =>
      checkEnforcerFourLayerSubstance(txt, 'E-GATE', run24RoundsText, run24KjvMap, { verdict: 'CHANGE' }),
    );
    assert(appGood.updated.framework_verdict === 'BROKEN', 'Expected grounded adverse appeal move applied');
    assert(isAdverseJudgeRewriteLine('DEFENSE STANDING: COLLAPSED'), 'Expected isAdverseJudgeRewriteLine positive');
  });

  // 7. NARROWING exemption removed + Lawful Ruling 421 / Commitment 8 absence form preserved + LAY_UNANS/LAY_ECBF preserved!
  await runTest('7. NARROWING requires four layers; Ruling 421 absence form preserved; LAY_UNANS_RE & LAY_ECBF_RE skips preserved (0 E6 breaks)', () => {
    // 7a. NARROWING without four layers MUST now be flagged by scanPkgLayFourLayerProof
    const narrowingText =
      'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED (NARROWING (1) LOAD-BEARING DROP without any exhibited layers here).\n' +
      'KEYSTONE: D1 -- STANDS -- [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | [L3] Romans 1:3 "which was made of the seed of David according to the flesh" | [L4] Because Matthew 1:20 names the Spirit while Romans 1:3 names Davidic seed, the link stands.';
    const layFindings = scanPkgLayFourLayerProof(narrowingText, run24KjvMap);
    assert(
      layFindings.some(f => /NARROWING/i.test(f.line)),
      `Expected NARROWING UNEXHIBITED line without four-layer proof to be flagged (NARROWING blanket exemption removed), got ${JSON.stringify(layFindings)}`,
    );

    // 7b. Lawful Ruling 421 / Commitment 8 absence form with >= 2 exhibited verses + named absent fact PASSES!
    const r421 = checkSubstantiveL4Inference(
      "Scripture, read precept upon precept, does not give Mary's Davidic lineage across the quoted rows.",
      2,
    );
    assert(r421.ok, `Expected lawful Ruling 421 absence form to PASS, got: ${r421.reason}`);

    // 7c. LAY_UNANS_RE & LAY_ECBF_RE skips PRESERVED on first-pass judge text (ZERO E6 breaks!)
    const firstPassUnansEcbf =
      'D2 vs C2 (Matthew 1:20): DEFENDER LINK BROKEN -- unanswered press left by defender (Commitment 5).\n' +
      'D3 vs C3 (Luke 1:34): CHALLENGER LINK BROKEN -- no footing exhibited in link round (pkgECB).';
    const e6Check = scanPkgLayFourLayerProof(firstPassUnansEcbf, run24KjvMap);
    assert(
      e6Check.length === 0,
      `Expected 0 E-LAY findings on first-pass LAY_UNANS_RE / LAY_ECBF_RE lines (0 E6 breaks), got ${e6Check.length}: ${JSON.stringify(e6Check)}`,
    );
  });

  // 8. Pre-Panel Enforcers (E-ASSUME, E-PRESS, E-SYN, E-CLOSECON) & Post-Panel stageJudgeContradiction
  await runTest('8. Pre-panel enforcers (E-ASSUME/E-PRESS/E-SYN/E-CLOSECON) & stageJudgeContradiction enforce four layers', async () => {
    // 8a. stagePrePanelAssumeAndSyn: bare E-ASSUME / E-PRESS / E-SYN HOLD; four-layer versions PASS!
    const cpPre = makeBaseCheckpoint();
    cpPre.flags.assume_enforce = true;
    cpPre.rounds.DR2 =
      'UNSUPPORTED-L4 PREMISES\n' +
      '1. LINK 1: Quote [CR1]: "Christ sprang out of Judah through Mary alone." ASSUMES: Mary was of the house of David\n' +
      'ROWS GIVE: Luke 1:27\n' +
      'PRESSED WITH: Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David" -- MEANS: Joseph is of David';
    cpPre.synthesis = 'The defender conceded that no verse explicitly names Mary as of the house of David.';

    const barePreTx = makeMockTransports(req => {
      if (req.stage === 'ASSUME_CHECK') {
        return {
          text:
            'ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Mary was of the house of David" -- NOT STATED -- No quoted verse states it.\n' +
            'PRESS-CHECK: DEFENDER PREMISE 1 -- Luke 1:27 -- NOT FOOTED -- FACT "Mary house" -- Missing verse.',
          finish_reason: 'stop',
        };
      }
      if (req.stage === 'SYNTHESIS_ENFORCER') {
        return {
          text: 'ENFORCER: Y1.1 -- AGREE -- RIGHT: TRUE -- The defender conceded this in CR2.',
          finish_reason: 'stop',
        };
      }
      return { text: '', finish_reason: 'stop' };
    });
    const afterBarePre = await stagePrePanelAssumeAndSyn(cpPre, barePreTx);
    assert(
      (afterBarePre.assume_check?.both_not_stated?.length || 0) === 0,
      'Expected bare E-ASSUME NOT STATED to be HELD (0 consensus both_not_stated)',
    );
    assert(
      afterBarePre.enforcer_log.some(l => l.rule === 'E-ASSUME' && l.cure_status === 'HELD'),
      'Expected E-ASSUME HELD log on bare reason',
    );
    assert(
      afterBarePre.enforcer_log.some(l => l.rule === 'E-PRESS' && l.cure_status === 'HELD'),
      'Expected E-PRESS HELD log on bare reason',
    );
    assert(
      afterBarePre.enforcer_log.some(l => l.rule === 'E-SYN' && l.cure_status === 'HELD'),
      'Expected E-SYN HELD log on bare AGREE',
    );

    const groundedPreTx = makeMockTransports(req => {
      if (req.stage === 'ASSUME_CHECK') {
        return {
          text:
            `ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Mary was of the house of David" -- NOT STATED -- ${VALID_FOUR_LAYER_WHY}\n` +
            `PRESS-CHECK: DEFENDER PREMISE 1 -- Luke 1:27 -- FOOTED -- ${VALID_FOUR_LAYER_WHY}`,
          finish_reason: 'stop',
        };
      }
      if (req.stage === 'SYNTHESIS_ENFORCER') {
        return {
          text: `ENFORCER: Y1.1 -- AGREE -- RIGHT: TRUE -- ${VALID_FOUR_LAYER_WHY}`,
          finish_reason: 'stop',
        };
      }
      return { text: '', finish_reason: 'stop' };
    });
    const afterGoodPre = await stagePrePanelAssumeAndSyn(cpPre, groundedPreTx);
    assert(
      (afterGoodPre.assume_check?.both_not_stated?.length || 0) === 1,
      'Expected four-layer E-ASSUME NOT STATED consensus to PASS',
    );
    assert(
      afterGoodPre.enforcer_log.some(l => l.rule === 'E-SYN' && l.cure_status === 'CURED'),
      'Expected four-layer E-SYN AGREE to be CURED',
    );

    // 8b. stagePrePanelCloseDef + stagePrePanelCloseChal: bare CONFIRMED HELD; four-layer CONFIRMED passes; deterministic Check A stays NOT A CONTRADICTION
    const cpClose = makeBaseCheckpoint();
    const earlierSnip = 'The account comes first in plain order so no reader brings another reading to it.';
    const closingSnip = 'The defender failed to answer the Davidic seed chain in closing.';
    cpClose.rounds.CR1 = `${cpClose.rounds.CR1}\n${earlierSnip}`;
    cpClose.rounds.CR4 = `${cpClose.rounds.CR4}\n${closingSnip}`;
    const bareCloseTx = makeMockTransports(req => {
      if (req.stage.startsWith('CLOSE_ENFORCER')) {
        // Verify four-layer appendix was appended to final user turn without editing intake_prompts.ts
        const lastUser = req.messages[req.messages.length - 1]?.content || '';
        assert(lastUser.includes('FOUR-LAYER REASONING REQUIREMENT'), 'Expected Close Enforcer user-turn four-layer appendix');
        return {
          text:
            `CLOSE-CONTRADICTION: X1 -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR1] "${earlierSnip}" -- CLOSING [CR4] "${closingSnip}" -- Contradicts earlier claim without layers.\n` +
            `CLOSE-CONTRADICTION: X2 -- DEFENDER -- LINK 2 -- CONFIRMED -- EARLIER [CR1] "nonexistent fabricated quote that fails Check A" -- CLOSING [CR4] "${closingSnip}" -- Bare note.`,
          finish_reason: 'stop',
        };
      }
      return { text: '', finish_reason: 'stop' };
    });
    const afterDefBare = await stagePrePanelCloseDef(cpClose, bareCloseTx);
    const afterChalBare = await stagePrePanelCloseChal(afterDefBare, bareCloseTx, { grokSettleDelayMs: 0 });
    assert(
      (afterChalBare.close_enforcer?.confirmed?.length || 0) === 0,
      'Expected 0 confirmed close contradictions when four-layer proof is missing',
    );
    assert(
      afterChalBare.enforcer_log.some(l => l.rule === 'E-CLOSECON' && l.cure_status === 'HELD'),
      'Expected E-CLOSECON HELD log on bare CONFIRMED',
    );
    assert(
      afterChalBare.enforcer_log.some(
        l => l.rule === 'E-CLOSECON' && l.cure_status === 'NOT A CONTRADICTION' && /Check A/i.test(String(l.cure_reason || '')),
      ),
      'Expected deterministic Check A rejection preserved as NOT A CONTRADICTION',
    );

    // 8c. stageJudgeContradiction: bare CONFIRMED HELD; four-layer CONFIRMED accepted
    const cpJcc = makeBaseCheckpoint();
    cpJcc.rounds.CR1 = cpClose.rounds.CR1;
    cpJcc.rounds.CR4 = cpClose.rounds.CR4;
    cpJcc.panel_judgments = [
      {
        seat: 'sol',
        raw_text: `CONTRADICTION -- DEFENDER -- EARLIER ([CR1], "${earlierSnip}") -- LATER ([CR4], "${closingSnip}")`,
        drv_items: [],
        removed: false,
      } as unknown as JudgeSeatOutcome,
    ];
    const bareJccTx = makeMockTransports(() => ({
      text: `CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR1] "${earlierSnip}" -- CLOSING [CR4] "${closingSnip}" -- Bare contradiction without layers.`,
      finish_reason: 'stop',
    }));
    const afterJccBare = await stageJudgeContradiction(cpJcc, bareJccTx);
    assert(
      (afterJccBare.judge_contradiction_confirmed?.length || 0) === 0,
      'Expected 0 JCC confirmed when four-layer proof is missing',
    );
    assert(
      afterJccBare.enforcer_log.some(l => l.rule === 'E-CLOSECON' && l.cure_status === 'HELD'),
      'Expected E-4L JCC HELD log',
    );
  });

  // 9. E-TALLY, ks3Audit, and E-REREAD (AGREE + DISAGREE) four-layer enforcement
  await runTest('9. E-TALLY, ks3Audit, and E-REREAD (AGREE + DISAGREE) enforce substantive four layers', async () => {
    const dummySeat = {
      seat: 'sol',
      pool_seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      role: 'panel' as const,
      raw_text: 'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
      verdict_tag: 'HELD',
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
      drv_items: [{ rule: 'K-S3', line: 'FLAGGED K-S3 SENTENCE', response_line: 'JUDGE K-S3 ANSWER', live: true }],
      drv_uncured: 0,
      removed: false,
    } as unknown as JudgeSeatOutcome;

    // 9a. E-TALLY bare DISAGREE & bare AGREE both HOLD
    const tallyAudit = runEnforcerAudit(
      [dummySeat],
      [
        { id: 'T1.1', seat: 'sol', rule: 'E-TALLY', line: 'CONCEDED LINKS: 0' },
        { id: 'T2.1', seat: 'sol', rule: 'E-TALLY', line: 'CHALLENGER CONCEDED LINKS: 0' },
      ],
      'ENFORCER: T1.1 -- DISAGREE -- RIGHT: 1 -- Count is wrong.\nENFORCER: T2.1 -- AGREE -- RIGHT: FOLLOWS -- Count matches.',
      fixture.run_token,
      'panel',
      run24RoundsText,
      { kjvMap: run24KjvMap, skipDeterministicScans: true, skipKs3Followup: true },
    );
    assert(tallyAudit.disagreements.length === 0, 'Expected bare E-TALLY DISAGREE held');
    assert(tallyAudit.logs.every(l => l.cure_status === 'HELD'), 'Expected both bare E-TALLY DISAGREE and AGREE HELD');

    // 9b. stageEnforcers ks3Audit holds bare K-S3 DISAGREE
    const cpKs3 = makeBaseCheckpoint();
    cpKs3.panel_judgments = [dummySeat];
    const ks3Tx = makeMockTransports(() => ({
      text: 'ENFORCER: K1.1 -- DISAGREE -- RIGHT: BROKEN -- Bare K-S3 without four layers.',
      finish_reason: 'stop',
    }));
    const afterKs3 = await stageEnforcers(cpKs3, ks3Tx);
    assert(
      afterKs3.enforcer_log.some(l => l.rule === 'K-S3' && l.cure_status === 'HELD'),
      'Expected bare K-S3 DISAGREE to be HELD in ks3Audit',
    );

    // 9c. E-REREAD bare AGREE HELD while four-layer AGREE CURED
    const cpRr = makeBaseCheckpoint();
    cpRr.flags = { ...cpRr.flags, reread_enabled: true } as DebateCheckpoint['flags'];
    cpRr.panel_judgments = [dummySeat];
    cpRr.pending_sendback_results = [
      {
        seat: 'sol',
        sb_items: [
          {
            sid: 'S1',
            rule: 'E-RES',
            line: 'RESULT: HELD',
            why: `(right: BROKEN) ${VALID_FOUR_LAYER_WHY}`,
            four_layer_ok: true,
          },
        ],
        sb_reply: `SENDBACK: S1 || CHANGE TO: RESULT: BROKEN -- ${VALID_FOUR_LAYER_WHY} || ${VALID_FOUR_LAYER_WHY}`,
        sb_messages: [{ role: 'assistant', content: dummySeat.raw_text }, { role: 'user', content: 'S1' }],
        tail: '',
      },
    ];
    const bareRrTx = makeMockTransports(req => {
      if (req.stage.includes('REREAD')) {
        return { text: 'ENFORCER: S1.1 -- AGREE -- RIGHT: FOLLOWS -- Looks fine.', finish_reason: 'stop' };
      }
      return { text: '', finish_reason: 'stop' };
    });
    const afterBareRr = await stageRereadAndGate(cpRr, bareRrTx);
    assert(
      afterBareRr.enforcer_log.some(l => l.rule === 'E-REREAD' && l.cure_status === 'HELD'),
      'Expected bare E-REREAD AGREE to be HELD',
    );
  });

  // 10. Wave AC v3.1 (DEF-WAC3-1, DEF-WAC3-2, DEF-WAC3-3, CLN-WAC3-1) regression suite
  await runTest('10. DEF-WAC3-1/2/3 & CLN-WAC3-1: SCK624 E-4L, zero unknown-rule exemption, Cure non-mutation, clean JCC HELD logs', async () => {
    // 10a. DEF-WAC3-1: runRereadAndGate SCK624 (E-RTL) rejects unlayered adverse CHANGE TO & never mutates raw_text
    const sckBaseRaw = [
      'D1 vs C1: DEFENDER LINK BROKEN -- [L1] Matthew 1:18 "before they came together" | [L2] synerchomai (G4905) | [L3] Matthew 1:25 "knew her not till" | [L4] Because Matthew 1:18 and Matthew 1:25 stand, D1 breaks.',
      'RESULT: HELD -- Holds.',
    ].join('\n');
    const sckOutcome = {
      seat: 'sol',
      pool_seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      role: 'panel' as const,
      raw_text: sckBaseRaw,
      verdict_tag: 'HELD',
      framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
      drv_items: [],
      drv_uncured: 0,
      removed: false,
    } as unknown as JudgeSeatOutcome;
    const sckSb: SendBackItemSpec[] = [
      { sid: 'S1', rule: 'E-RES', line: 'RESULT: HELD -- Holds.', why: VALID_FOUR_LAYER_WHY, four_layer_ok: true },
    ];
    const sckSbReply = `SENDBACK: S1 || CHANGE TO: RESULT: HELD -- ${VALID_FOUR_LAYER_WHY} || Kept held line with four-layer proof.`;
    const sckPre = runRereadAndGate(sckOutcome, sckSb, sckSbReply, null, [], fixture.run_token, 'panel', {
      rounds: fixture.rounds,
      kjvMap: run24KjvMap,
    });
    assert(
      sckPre.gate_items.some(g => g.key.startsWith('SCK624|E-RTL|')),
      `Expected SCK624 E-RTL gate item, got ${JSON.stringify(sckPre.gate_items.map(g => g.key))}`,
    );
    const sckPost = runRereadAndGate(
      sckOutcome,
      sckSb,
      sckSbReply,
      'GATE: G1 || CHANGE TO: RESULT: CHALLENGER WINS -- Because defender link broke with zero layers. || Bare prose.',
      [],
      fixture.run_token,
      'panel',
      {
        rounds: fixture.rounds,
        kjvMap: run24KjvMap,
        groundedGateItems: sckPre.gate_items.map(g => ({ ...g, four_layer_ok: true })),
      },
    );
    assert(
      !sckPost.outcome.raw_text.includes('CHALLENGER WINS'),
      `DEF-WAC3-1: unlayered adverse SCK624 CHANGE TO must NOT mutate raw_text; got ${sckPost.outcome.raw_text}`,
    );
    assert(
      sckPost.gate_cured_count === 0 &&
        sckPost.logs.some(l => l.rule === 'E-SCK' && l.cure_status !== 'CURED' && /E-4L/i.test(l.cure_reason)) &&
        !sckPost.logs.some(l => l.cure_status === 'CURED'),
      `DEF-WAC3-1: unlayered adverse SCK624 CHANGE TO must NOT cure and must log E-4L rejection; logs=${JSON.stringify(sckPost.logs)}`,
    );

    // 10b. DEF-WAC3-2: ZERO unknown-rule exemption on E-APPLY S1, E-GATE B7, E-GATE B, E-GATE M, K-RECHK, E-REVCLOSE
    for (const rule of ['E-APPLY S1', 'E-GATE B7', 'E-GATE B', 'E-GATE M', 'K-RECHK', 'E-REVCLOSE']) {
      const r = checkEnforcerFourLayerSubstance('Bare prose with zero verses and zero layers.', rule, run24RoundsText, run24KjvMap);
      assert(r.ok === false && r.exempt === false, `DEF-WAC3-2: rule=${rule} must fail closed (exempt=false), got ${JSON.stringify(r)}`);
    }
    const cpGrd = makeBaseCheckpoint();
    const bareGrdTx = makeMockTransports(() => ({
      text: [
        'ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- Bare prose with zero verses and zero layers.',
        'ENFORCER: S2.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- Bare prose with zero verses and zero layers.',
      ].join('\n'),
      finish_reason: 'stop',
    }));
    const grdRes = await groundSendBackCandidatesWithEnforcer(
      cpGrd,
      [
        { id: 'G1', seat: 'sol', rule: 'E-APPLY S1', flagged_line: 'RESULT: HELD', detector_note: 'not applied' },
        { id: 'G2', seat: 'sol', rule: 'E-GATE B7', flagged_line: 'CONCEDED LINKS: 1', detector_note: 'b7 mismatch' },
      ],
      bareGrdTx,
      'panel',
      'PANEL_GATE_GROUND',
    );
    assert(
      grdRes.groundedById.size === 0,
      `DEF-WAC3-2: E-APPLY S1 & E-GATE B7 bare prose must NOT ground; got ${grdRes.groundedById.size}`,
    );
    const flFn = (text: string, rule: string, flaggedLine?: string) => {
      const c = checkEnforcerFourLayerSubstance(text, rule, run24RoundsText, run24KjvMap, { verdict: 'DISAGREE', flaggedLine });
      return { ok: c.ok, reason: c.reason };
    };
    const eApplyEval = gateEvaluateReply(
      'RESULT: DEFENDER WINS -- Holds.',
      [{ gid: 'G1', kind: 'NOT APPLIED', src: 'E-APPLY S1', key: 'NOT APPLIED|S1', lines: ['RESULT: DEFENDER WINS -- Holds.'], live: true, four_layer_ok: true }],
      'GATE: G1 || CHANGE TO: RESULT: CHALLENGER WINS -- Bare adverse rewrite. || Bare prose.',
      fixture.rounds,
      [],
      run24KjvMap,
      flFn,
    );
    assert(
      eApplyEval.res[0]?.cured === false && !eApplyEval.T1.includes('CHALLENGER WINS'),
      `DEF-WAC3-2: bare adverse CHANGE TO on src="E-APPLY S1" must be rejected without mutating T1; got ${JSON.stringify(eApplyEval.res[0])}`,
    );

    // 10c. DEF-WAC3-3: runCureEvaluate rejects K-G7 adverse Cure rewrites WITH OR WITHOUT `CHANGE TO:` and NEVER mutates raw_text
    const kg7Orig = [
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All premises spared.',
      'CONCEDED LINKS: 2 -- Premise 1: UNEXHIBITED; Premise 2: UNEXHIBITED.',
    ].join('\n');
    const kg7Outcome = {
      ...sckOutcome,
      raw_text: kg7Orig,
      drv_items: [
        {
          rule: 'K-G7',
          link: 'DEFENSE STANDING',
          line: 'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All premises spared.',
          why: 'standing disagrees with 2 conceded links',
          live: true,
        },
      ],
    } as unknown as JudgeSeatOutcome;
    const cureNoPrefix = runCureEvaluate(
      kg7Outcome,
      'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2 -- Two premises unexhibited with zero layers.',
      { cure_trial_resend: false },
      fixture.rounds,
      { kjvMap: run24KjvMap },
    );
    assert(
      cureNoPrefix.outcome.drv_items[0]?.status === 'UNCURED' &&
        /E-4L/i.test(String(cureNoPrefix.outcome.drv_items[0]?.why || '')) &&
        !cureNoPrefix.outcome.raw_text.includes('PROP-DEPENDENT'),
      `DEF-WAC3-3a: K-G7 no-prefix adverse Cure rewrite must be UNCURED (E-4L) and NOT mutate raw_text; got status=${cureNoPrefix.outcome.drv_items[0]?.status} why=${cureNoPrefix.outcome.drv_items[0]?.why} mutated=${cureNoPrefix.outcome.raw_text.includes('PROP-DEPENDENT')}`,
    );
    const cureWithPrefix = runCureEvaluate(
      kg7Outcome,
      'CHANGE TO: DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2 -- Two premises unexhibited with zero layers.',
      { cure_trial_resend: false },
      fixture.rounds,
      { kjvMap: run24KjvMap },
    );
    assert(
      cureWithPrefix.outcome.drv_items[0]?.status === 'UNCURED' &&
        /E-4L/i.test(String(cureWithPrefix.outcome.drv_items[0]?.why || '')) &&
        !cureWithPrefix.outcome.raw_text.includes('PROP-DEPENDENT'),
      `DEF-WAC3-3b: K-G7 CHANGE TO adverse Cure rewrite must be UNCURED (E-4L) and NOT mutate raw_text; got status=${cureWithPrefix.outcome.drv_items[0]?.status} mutated=${cureWithPrefix.outcome.raw_text.includes('PROP-DEPENDENT')}`,
    );

    // 10d. CLN-WAC3-1: stageJudgeContradiction logs clean HELD status on bare CONFIRMED & bare NOT A CONTRADICTION (zero cure_status:null bare CONFIRMED rows)
    const cpJccCln = makeBaseCheckpoint();
    const eSnip = 'Joseph is named the biological father of Jesus through the Davidic line';
    const cSnip = 'We do not claim Joseph is the biological father of Jesus at all';
    const eSnip2 = 'Mary was espoused to Joseph before they came together';
    const cSnip2 = 'Mary was never espoused to Joseph before coming together';
    cpJccCln.rounds.CR1 = `${cpJccCln.rounds.CR1}\n${eSnip}\n${eSnip2}`;
    cpJccCln.rounds.CR4 = `${cpJccCln.rounds.CR4}\n${cSnip}\n${cSnip2}`;
    cpJccCln.panel_judgments = [
      {
        ...sckOutcome,
        raw_text: [
          `CONTRADICTION -- DEFENDER -- EARLIER ([CR1], "${eSnip}") -- LATER ([CR4], "${cSnip}")`,
          `CONTRADICTION -- DEFENDER -- EARLIER ([CR1], "${eSnip2}") -- LATER ([CR4], "${cSnip2}")`,
        ].join('\n'),
      },
    ];
    const jccClnTx = makeMockTransports(() => ({
      text: [
        `CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR1] "${eSnip}" -- CLOSING [CR4] "${cSnip}" -- Bare contradiction without four layers.`,
        `CLOSE-CONTRADICTION: J2 -- DEFENDER -- LINK 2 -- NOT A CONTRADICTION -- EARLIER [CR1] "${eSnip2}" -- CLOSING [CR4] "${cSnip2}" -- Bare denial without four layers.`,
      ].join('\n'),
      finish_reason: 'stop',
    }));
    const afterJccCln = await stageJudgeContradiction(cpJccCln, jccClnTx);
    assert(
      (afterJccCln.judge_contradiction_confirmed || []).length === 0,
      'CLN-WAC3-1: bare JCC CONFIRMED must not enter judge_contradiction_confirmed',
    );
    const jccLogs = afterJccCln.enforcer_log.filter(l => l.rule === 'E-CLOSECON');
    assert(
      jccLogs.length === 4 &&
        jccLogs.every(l => l.cure_status === 'HELD') &&
        !jccLogs.some(l => l.cure_status === null),
      `CLN-WAC3-1: all bare JCC logs must carry cure_status="HELD" with zero null bare rows; got ${JSON.stringify(jccLogs.map(l => ({ item: l.item, st: l.cure_status, why: l.cure_reason?.slice(0, 60) })))}`,
    );
  });

  // 11. Wave AC v3.2 (`WALL-15516 C1`): Panel/Reserve & Alternate Cure/FUM Enforcer Four-Layer Grounding
  await runTest('11. WALL-15516 C1: Panel/Reserve & Alternate Cure/FUM route drv_items through Enforcer grounding fail-closed', async () => {
    // 11a. Defense-in-depth buildPanelCureUserPrompt drops ungrounded items & emits grounded K-B/K-G7 proof
    const droppedPrompt = buildPanelCureUserPrompt([
      { rule: 'K-B', link: 'D1 vs C1', line: 'D1 vs C1: DEFENDER LINK BROKEN', why: 'bare detector note' },
      { rule: 'K-G7', link: 'DEFENSE STANDING', line: 'DEFENSE STANDING: SELF-SUPPORTED', why: 'ungrounded', four_layer_ok: false },
    ]);
    assert(droppedPrompt === '', `Expected empty Cure prompt when four_layer_ok !== true, got ${droppedPrompt.slice(0, 120)}`);

    const groundedPrompt = buildPanelCureUserPrompt([
      { rule: 'K-B', link: 'D1 vs C1', line: 'D1 vs C1: DEFENDER LINK BROKEN', why: `ENFORCER (right: HELD): ${VALID_FOUR_LAYER_WHY}`, four_layer_ok: true },
      { rule: 'K-G7', link: 'DEFENSE STANDING', line: 'DEFENSE STANDING: SELF-SUPPORTED', why: `ENFORCER (right: PROP-DEPENDENT): ${VALID_FOUR_LAYER_WHY}`, four_layer_ok: true },
    ]);
    assert(
      groundedPrompt.includes('ENFORCER (right: HELD):') &&
        groundedPrompt.includes('[L1] Matthew 1:20') &&
        groundedPrompt.includes('ENFORCER (right: PROP-DEPENDENT):'),
      `Expected grounded Cure prompt to carry Enforcer four-layer proof for K-B and K-G7, got ${groundedPrompt.slice(0, 200)}`,
    );

    const makeCureOutcome = (seat: string, role: 'panel' | 'alternate' = 'panel'): JudgeSeatOutcome =>
      ({
        seat,
        pool_seat: seat,
        fam: 'openai',
        api_model: 'gpt-6.1-sol',
        role,
        raw_text: [
          'D1 vs C1: DEFENDER LINK BROKEN -- [L1] Matthew 1:18 "before they came together" | [L2] synerchomai (G4905) | [L3] Matthew 1:25 "knew her not till" | [L4] Because Matthew 1:18 and Matthew 1:25 stand, D1 breaks.',
          'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All premises spared.',
          'RESULT: HELD -- Holds.',
        ].join('\n'),
        verdict_tag: 'HELD',
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 0,
        challenger_conceded_links: 0,
        drv_items: [
          {
            rule: 'K-B',
            link: 'D1 vs C1',
            line: 'D1 vs C1: DEFENDER LINK BROKEN -- Bare line.',
            why: 'bare break without four layers',
            live: true,
          },
          {
            rule: 'K-G7',
            link: 'DEFENSE STANDING',
            line: 'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All premises spared.',
            why: 'standing mismatch',
            live: true,
          },
        ],
        drv_uncured: 2,
        removed: false,
      }) as unknown as JudgeSeatOutcome;

    // 11b. Panel stagePanelCuring: ungrounded/declined Cure items HELD record-only, judge LLM NOT called, drv_uncured=0, removed=false
    const cpPanelHold = makeBaseCheckpoint();
    cpPanelHold.panel_judgments = [makeCureOutcome('sol', 'panel')];
    const panelHoldCalls: string[] = [];
    const panelHoldTx = makeMockTransports(req => {
      panelHoldCalls.push(req.stage);
      if (req.stage === 'PANEL_CURING_GROUND' || req.stage === 'PANEL_CURING_GROUND_FORMAT_RETRY') {
        return {
          text: [
            'ENFORCER: S1.1 -- DISAGREE -- RIGHT: HELD -- Bare prose restating the evidentiary bar without verses or layers.',
            `ENFORCER: S2.1 -- AGREE -- RIGHT: FOLLOWS -- ${VALID_FOUR_LAYER_WHY}`,
          ].join('\n'),
          finish_reason: 'stop',
        };
      }
      throw new Error(`Unexpected judge/LLM call when 0 Cure items grounded: ${req.stage}`);
    });
    const afterPanelHold = await stagePanelCuring(cpPanelHold, panelHoldTx);
    assert(
      panelHoldCalls.length >= 1 &&
        panelHoldCalls.length <= 2 &&
        panelHoldCalls.every(c => c.startsWith('PANEL_CURING_GROUND')),
      `Expected ONLY PANEL_CURING_GROUND (+ at most 1 FORMAT_RETRY, 0 judge calls), got ${JSON.stringify(panelHoldCalls)}`,
    );
    const heldPanelSeat = afterPanelHold.panel_judgments[0];
    assert(
      heldPanelSeat.drv_uncured === 0 &&
        heldPanelSeat.removed === false &&
        heldPanelSeat.drv_items.every(it => it.live === false && it.status === 'HELD' && (it as { four_layer_ok?: boolean }).four_layer_ok === false),
      `Expected held Panel Cure seat drv_uncured=0 removed=false and all items HELD; got drv_uncured=${heldPanelSeat.drv_uncured} removed=${heldPanelSeat.removed} items=${JSON.stringify(heldPanelSeat.drv_items)}`,
    );
    assert(
      afterPanelHold.enforcer_log.some(l => l.kind === 'cure' && l.cure_status === 'HELD') &&
        afterPanelHold.enforcer_log.some(l => l.kind === 'enforcer_check' && l.cure_status === 'HELD'),
      'Expected HELD logs for both enforcer_check and cure rows',
    );

    // 11c. Panel stagePanelCuring: grounded Cure 1 -> FUM sends Enforcer four-layer proof to judge (no duplicate FUM ground call)
    const cpPanelSend = makeBaseCheckpoint();
    const oneKbSeat = makeCureOutcome('sol', 'panel');
    oneKbSeat.drv_items = [oneKbSeat.drv_items[0]];
    oneKbSeat.drv_uncured = 1;
    cpPanelSend.panel_judgments = [oneKbSeat];
    const panelSendCalls: Array<{ stage: string; userPrompt: string }> = [];
    const panelSendTx = makeMockTransports(req => {
      const lastUser = [...req.messages].reverse().find(m => m.role === 'user')?.content || '';
      panelSendCalls.push({ stage: req.stage, userPrompt: lastUser });
      if (req.stage === 'PANEL_CURING_GROUND') {
        return {
          text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: HELD -- ${VALID_FOUR_LAYER_WHY}`,
          finish_reason: 'stop',
        };
      }
      if (req.stage === 'PANEL_CURING_GROUND_OVERSIGHT') {
        return {
          text: `OVERSIGHT: O1.1 -- APPROVE -- ${VALID_FOUR_LAYER_WHY}`,
          finish_reason: 'stop',
        };
      }
      if (req.stage === 'PANEL_CURING') {
        return {
          text: 'Unresponsive reply that leaves D1 vs C1 uncured so FUM triggers.',
          finish_reason: 'stop',
        };
      }
      if (req.stage === 'PANEL_CURING_FUM') {
        return {
          text: `D1 vs C1: DEFENDER LINK HELD -- ${VALID_FOUR_LAYER_WHY}`,
          finish_reason: 'stop',
        };
      }
      throw new Error(`Unexpected stage in 11c: ${req.stage}`);
    });
    const afterPanelSend = await stagePanelCuring(cpPanelSend, panelSendTx);
    assert(
      panelSendCalls.map(c => c.stage).join(',') ===
        'PANEL_CURING_GROUND,PANEL_CURING_GROUND_OVERSIGHT,PANEL_CURING,PANEL_CURING_FUM',
      `Expected PANEL_CURING_GROUND -> PANEL_CURING_GROUND_OVERSIGHT -> PANEL_CURING -> PANEL_CURING_FUM (reusing four_layer_ok on FUM), got ${JSON.stringify(panelSendCalls.map(c => c.stage))}`,
    );
    const cure1Call = panelSendCalls.find(c => c.stage === 'PANEL_CURING')!;
    const fumCall = panelSendCalls.find(c => c.stage === 'PANEL_CURING_FUM')!;
    assert(
      cure1Call.userPrompt.includes('ENFORCER (') &&
        cure1Call.userPrompt.includes('[L1] Matthew 1:20') &&
        cure1Call.userPrompt.includes('[L4] Matthew 1:20') &&
        fumCall.userPrompt.includes('ENFORCER (') &&
        fumCall.userPrompt.includes('[L1] Matthew 1:20') &&
        fumCall.userPrompt.includes('[L4] Matthew 1:20'),
      `Expected BOTH Cure 1 and FUM prompts to deliver Enforcer four-layer proof to judge; cure1=${cure1Call?.userPrompt?.slice(0, 300)} || fum=${fumCall?.userPrompt?.slice(0, 300)}`,
    );
    assert(
      afterPanelSend.panel_judgments[0].fum_called === true &&
        (afterPanelSend.enforcer_seats_used || []).includes('sol62'),
      `Expected fum_called=true and enforcer_seats_used to include sol62; got fum=${afterPanelSend.panel_judgments[0].fum_called} seats=${JSON.stringify(afterPanelSend.enforcer_seats_used)}`,
    );

    // 11d. Alternate stageAltCure & stageAltFum: ungrounded HELD (0 judge calls, drv_uncured=0, removed=false) AND grounded SENT
    const makeAltCp = (outcome: JudgeSeatOutcome, fumSeats: string[] = []): DebateCheckpoint => {
      const cp = makeBaseCheckpoint();
      cp.active_alt_pass = {
        pass_num: 1,
        stage_name: 'ALTERNATE_PASS_1',
        role: 'alternate',
        slots_needed: 1,
        candidates: [{ seat: outcome.seat, fam: outcome.fam, api_model: outcome.api_model }],
        outcomes: [outcome],
        cure_prompts: {},
        fum_seats: fumSeats,
        completed_sub_stages: ['ALT_JUDGE'],
      };
      return cp;
    };

    // 11d-i: stageAltCure ungrounded -> HELD, 0 judge calls, drv_uncured=0, removed=false
    const altHoldCalls: string[] = [];
    const altHoldTx = makeMockTransports(req => {
      altHoldCalls.push(req.stage);
      if (req.stage === 'ALTERNATE_PASS_1_CURE_GROUND' || req.stage === 'ALTERNATE_PASS_1_CURE_GROUND_FORMAT_RETRY') {
        return {
          text: 'ENFORCER: S1.1 -- DISAGREE -- RIGHT: HELD -- Bare prose with zero layers.\nENFORCER: S2.1 -- DISAGREE -- RIGHT: PROP-DEPENDENT -- Bare prose with zero layers.',
          finish_reason: 'stop',
        };
      }
      throw new Error(`Unexpected judge call on ungrounded Alt Cure: ${req.stage}`);
    });
    const afterAltCureHold = await stageAltCure(makeAltCp(makeCureOutcome('ergo', 'alternate')), altHoldTx);
    assert(
      altHoldCalls.length >= 1 &&
        altHoldCalls.length <= 2 &&
        altHoldCalls.every(c => c.startsWith('ALTERNATE_PASS_1_CURE_GROUND')) &&
        afterAltCureHold.stage_cursor === 'ALT_ENFORCE' &&
        afterAltCureHold.active_alt_pass?.outcomes[0]?.drv_uncured === 0 &&
        afterAltCureHold.active_alt_pass?.outcomes[0]?.removed === false,
      `Expected ungrounded Alt Cure HELD with 0 judge calls & cursor=ALT_ENFORCE; calls=${JSON.stringify(altHoldCalls)} cursor=${afterAltCureHold.stage_cursor}`,
    );

    // 11d-ii: stageAltCure grounded -> SENT with Enforcer proof
    const altSendPrompts: string[] = [];
    const altSendTx = makeMockTransports(req => {
      if (req.stage.includes('_OVERSIGHT')) {
        return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${VALID_FOUR_LAYER_WHY}`, finish_reason: 'stop' };
      }
      if (req.stage === 'ALTERNATE_PASS_1_CURE_GROUND') {
        return { text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: HELD -- ${VALID_FOUR_LAYER_WHY}`, finish_reason: 'stop' };
      }
      if (req.stage === 'ALTERNATE_PASS_1_CURE') {
        altSendPrompts.push([...req.messages].reverse().find(m => m.role === 'user')?.content || '');
        return { text: `D1 vs C1: DEFENDER LINK HELD -- ${VALID_FOUR_LAYER_WHY}`, finish_reason: 'stop' };
      }
      throw new Error(`Unexpected stage in 11d-ii: ${req.stage}`);
    });
    const altOneKb = makeCureOutcome('ergo', 'alternate');
    altOneKb.drv_items = [altOneKb.drv_items[0]];
    altOneKb.drv_uncured = 1;
    const afterAltCureSend = await stageAltCure(makeAltCp(altOneKb), altSendTx);
    assert(
      altSendPrompts.length === 1 &&
        altSendPrompts[0].includes('ENFORCER (') &&
        altSendPrompts[0].includes('[L1] Matthew 1:20') &&
        altSendPrompts[0].includes('[L4] Matthew 1:20') &&
        (afterAltCureSend.enforcer_seats_used || []).includes('sol62'),
      'Expected grounded Alt Cure to send Enforcer four-layer proof and track enforcer_seats_used',
    );

    // 11d-iii: stageAltFum ungrounded direct entry -> HELD, 0 judge calls, drv_uncured=0, removed=false
    const altFumHoldOutcome = makeCureOutcome('ergo', 'alternate');
    altFumHoldOutcome.drv_items = [{ ...altFumHoldOutcome.drv_items[0], status: 'UNCURED' }];
    altFumHoldOutcome.drv_uncured = 1;
    const altFumHoldCalls: string[] = [];
    const altFumHoldTx = makeMockTransports(req => {
      altFumHoldCalls.push(req.stage);
      if (req.stage === 'ALTERNATE_PASS_1_CURE_FUM_GROUND' || req.stage === 'ALTERNATE_PASS_1_CURE_FUM_GROUND_FORMAT_RETRY') {
        return { text: 'ENFORCER: S1.1 -- DISAGREE -- RIGHT: HELD -- Bare unlayered FUM note.', finish_reason: 'stop' };
      }
      throw new Error(`Unexpected judge call on ungrounded Alt FUM: ${req.stage}`);
    });
    const afterAltFumHold = await stageAltFum(makeAltCp(altFumHoldOutcome, ['ergo']), altFumHoldTx);
    assert(
      altFumHoldCalls.length >= 1 &&
        altFumHoldCalls.length <= 2 &&
        altFumHoldCalls.every(c => c.startsWith('ALTERNATE_PASS_1_CURE_FUM_GROUND')) &&
        afterAltFumHold.active_alt_pass?.outcomes[0]?.drv_uncured === 0 &&
        afterAltFumHold.active_alt_pass?.outcomes[0]?.removed === false,
      `Expected ungrounded Alt FUM HELD with 0 judge calls; calls=${JSON.stringify(altFumHoldCalls)}`,
    );

    // 11d-iv: stageAltFum grounded direct entry -> SENT with Enforcer four-layer proof
    const altFumSendOutcome = makeCureOutcome('ergo', 'alternate');
    altFumSendOutcome.drv_items = [{ ...altFumSendOutcome.drv_items[0], status: 'UNCURED' }];
    altFumSendOutcome.drv_uncured = 1;
    const altFumSendPrompts: string[] = [];
    const altFumSendTx = makeMockTransports(req => {
      if (req.stage.includes('_OVERSIGHT')) {
        return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${VALID_FOUR_LAYER_WHY}`, finish_reason: 'stop' };
      }
      if (req.stage === 'ALTERNATE_PASS_1_CURE_FUM_GROUND') {
        return { text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: HELD -- ${VALID_FOUR_LAYER_WHY}`, finish_reason: 'stop' };
      }
      if (req.stage === 'ALTERNATE_PASS_1_CURE_FUM') {
        altFumSendPrompts.push([...req.messages].reverse().find(m => m.role === 'user')?.content || '');
        return { text: `D1 vs C1: DEFENDER LINK HELD -- ${VALID_FOUR_LAYER_WHY}`, finish_reason: 'stop' };
      }
      throw new Error(`Unexpected stage in 11d-iv: ${req.stage}`);
    });
    const afterAltFumSend = await stageAltFum(makeAltCp(altFumSendOutcome, ['ergo']), altFumSendTx);
    assert(
      altFumSendPrompts.length === 1 &&
        altFumSendPrompts[0].includes('ENFORCER (') &&
        altFumSendPrompts[0].includes('[L1] Matthew 1:20') &&
        altFumSendPrompts[0].includes('[L4] Matthew 1:20') &&
        afterAltFumSend.active_alt_pass?.outcomes[0]?.fum_called === true,
      'Expected grounded Alt FUM to send Enforcer four-layer proof to judge',
    );

    // 11e. DEF-WAC32-1: HELD item & bold/unlayered UNCURED adverse rewrite & K-ML-before-K-G7 index offset NEVER mutate raw_text; HELD item never enables hasNonTallyLive
    const heldMixRaw = [
      'D1 vs C1: DEFENDER LINK HELD -- Original held line.',
      'D2 vs C2: DEFENDER LINK BROKEN -- Original broken line.',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All premises spared.',
      'RESULT: HELD -- Holds.',
    ].join('\n');
    const heldMixOutcome = {
      ...makeCureOutcome('sol', 'panel'),
      raw_text: heldMixRaw,
      drv_items: [
        {
          rule: 'K-B',
          link: 'D1 vs C1',
          line: 'D1 vs C1: DEFENDER LINK HELD -- Original held line.',
          why: 'ENFORCER HELD (E-4L cure/fum candidate not grounded)',
          live: false,
          silent: false,
          status: 'HELD',
          four_layer_ok: false,
        },
        {
          rule: 'K-B',
          link: 'D2 vs C2',
          line: 'D2 vs C2: DEFENDER LINK BROKEN -- Original broken line.',
          why: `ENFORCER (four-layer proof): ${VALID_FOUR_LAYER_WHY}`,
          live: true,
          four_layer_ok: true,
        },
      ],
    } as unknown as JudgeSeatOutcome;
    // Proof 1: HELD item0 must NEVER mutate D1 vs C1 even when item1 cures D2 vs C2
    const proof1Res = runCureEvaluate(
      heldMixOutcome,
      [
        'CHANGE TO: D1 vs C1: DEFENDER LINK BROKEN -- Bare assertion on held item.',
        `CHANGE TO: D2 vs C2: DEFENDER LINK HELD -- ${VALID_FOUR_LAYER_WHY}`,
      ].join('\n'),
      { cure_trial_resend: false },
      fixture.rounds,
      { kjvMap: run24KjvMap },
    );
    assert(
      proof1Res.outcome.raw_text.includes('D1 vs C1: DEFENDER LINK HELD -- Original held line.') &&
        !proof1Res.outcome.raw_text.includes('Bare assertion on held item') &&
        proof1Res.outcome.drv_items[0]?.status === 'HELD',
      `DEF-WAC32-1 Proof 1: HELD item must NEVER mutate raw_text; got raw=${proof1Res.outcome.raw_text}`,
    );

    // Proof 2a: Bold unlayered UNCURED K-B rewrite must NEVER mutate raw_text
    const proof2aRes = runCureEvaluate(
      heldMixOutcome,
      '**CHANGE TO: D2 vs C2: DEFENDER LINK BROKEN -- Bare assertion without any scripture or layers.**',
      { cure_trial_resend: false },
      fixture.rounds,
      { kjvMap: run24KjvMap },
    );
    assert(
      proof2aRes.outcome.raw_text.includes('D2 vs C2: DEFENDER LINK BROKEN -- Original broken line.') &&
        !proof2aRes.outcome.raw_text.includes('Bare assertion without any scripture or layers') &&
        proof2aRes.outcome.drv_items[1]?.status === 'UNCURED',
      `DEF-WAC32-1 Proof 2a: bold unlayered UNCURED K-B must NEVER mutate raw_text; got raw=${proof2aRes.outcome.raw_text}`,
    );

    // Proof 2b: K-ML (trial) at idx 0 + K-G7 (grounded) at idx 1 with bold unlayered adverse CHANGE TO must NEVER mutate raw_text
    const trialOffsetOutcome = {
      ...makeCureOutcome('sol', 'panel'),
      raw_text: heldMixRaw,
      drv_items: [
        {
          rule: 'K-ML',
          link: 'D1 vs C1',
          line: 'D1 vs C1: DEFENDER LINK HELD -- Original held line.',
          why: 'trial rule before live K-G7',
          live: false,
        },
        {
          rule: 'K-G7',
          link: 'DEFENSE STANDING',
          line: 'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All premises spared.',
          why: 'standing mismatch',
          live: true,
          four_layer_ok: true,
        },
      ],
    } as unknown as JudgeSeatOutcome;
    const proof2bRes = runCureEvaluate(
      trialOffsetOutcome,
      '**CHANGE TO: DEFENSE STANDING: PROP-DEPENDENT -- Bare assertion without verses.**',
      { cure_trial_resend: false },
      fixture.rounds,
      { kjvMap: run24KjvMap },
    );
    assert(
      proof2bRes.outcome.raw_text.includes('DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0 -- All premises spared.') &&
        !proof2bRes.outcome.raw_text.includes('PROP-DEPENDENT') &&
        proof2bRes.outcome.drv_items[1]?.status === 'UNCURED' &&
        Boolean((proof2bRes.outcome.drv_items[1] as { e4l_rejected?: boolean })?.e4l_rejected),
      `DEF-WAC32-1 Proof 2b: K-ML trial offset + bold unlayered K-G7 must NEVER mutate raw_text; got raw=${proof2bRes.outcome.raw_text}`,
    );

    // Proof 3: HELD non-tally item alongside K-TALLY must NEVER allow hasNonTallyLive retraction on K-TALLY-only Cure
    const tallyHeldOutcome = {
      ...makeCureOutcome('sol', 'panel'),
      raw_text: 'D1 vs C1: DEFENDER LINK BROKEN -- Original -- POINT: P1\nCONCEDED LINKS: 0\nRESULT: HELD',
      drv_items: [
        {
          rule: 'K-B',
          link: 'D1 vs C1',
          line: 'D1 vs C1: DEFENDER LINK BROKEN -- Original -- POINT: P1',
          why: 'ENFORCER HELD (E-4L cure/fum candidate not grounded)',
          live: false,
          silent: false,
          status: 'HELD',
          four_layer_ok: false,
        },
        {
          rule: 'K-TALLY',
          link: 'CONCEDED LINKS',
          line: 'CONCEDED LINKS: 0',
          why: 'tally check',
          live: true,
          four_layer_ok: true,
        },
      ],
    } as unknown as JudgeSeatOutcome;
    const proof3Res = runCureEvaluate(
      tallyHeldOutcome,
      'K-TALLY: CONCEDED LINKS: 0\nRETRACT D1 vs C1',
      { cure_trial_resend: false },
      fixture.rounds,
      { kjvMap: run24KjvMap },
    );
    assert(
      !proof3Res.outcome.raw_text.includes('RETRACTED --'),
      `DEF-WAC32-1 Proof 3: HELD non-tally item must NOT enable hasNonTallyLive retraction on K-TALLY-only Cure; got raw=${proof3Res.outcome.raw_text}`,
    );

    // Proof 4 (`WALL-15518 X1`): non-K-CON, non-HELD, non-e4l_rejected item graded UNCURED for a non-E-4L reason
    // (e.g. non-adverse K-F rewrite missing PRESSED/FORCED fields) REMAINS editable per exact live d385479 parity!
    const x1Outcome = {
      ...makeCureOutcome('sol', 'panel'),
      raw_text: heldMixRaw,
      drv_items: [
        {
          rule: 'K-F',
          link: 'D2 vs C2',
          line: 'D2 vs C2: DEFENDER LINK BROKEN -- Original broken line.',
          why: 'missing witness',
          live: true,
          four_layer_ok: true,
        },
      ],
    } as unknown as JudgeSeatOutcome;
    const proof4Res = runCureEvaluate(
      x1Outcome,
      'CHANGE TO: D2 vs C2: DEFENDER LINK HELD -- Benign non-adverse revision without PRESSED/FORCED fields.',
      { cure_trial_resend: false },
      fixture.rounds,
      { kjvMap: run24KjvMap },
    );
    assert(
      proof4Res.outcome.drv_items[0]?.status === 'UNCURED' &&
        !(proof4Res.outcome.drv_items[0] as { e4l_rejected?: boolean })?.e4l_rejected &&
        proof4Res.outcome.raw_text.includes('D2 vs C2: DEFENDER LINK HELD -- Benign non-adverse revision without PRESSED/FORCED fields.'),
      `WALL-15518 X1 Proof 4: non-K-CON non-HELD non-e4l_rejected UNCURED item must remain editable; got status=${proof4Res.outcome.drv_items[0]?.status} raw=${proof4Res.outcome.raw_text}`,
    );
  });

  console.log(`\n=== Phase 35 Wave AC v3 Suite: ${passed}/11 PASS ===`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
