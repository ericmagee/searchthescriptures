import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  b7Scan,
  b7ScanZeroUnmetPresses,
  ENF_STATUS,
  extractCountedUnexhibitedPremiseNums,
  HARD_EVICTING_CURE_RULES,
  isHardEvictingCureRule,
  SOFT_CURE_QUESTION_RULES,
} from '../core/cure.ts';
import { RX_ENF, RX_RR } from '../core/enforcer_parse.ts';
import { runDeterministicCureAudit } from '../core/panel_cure_audit.ts';
import {
  applyAuxiliaryNarrowingCap,
  ENFORCER_FOUR_LAYER_RULES,
  extractAuxiliaryNarrowingCapForSeat,
  extractJudgeEnforcerItems,
  hasDualSelfSupportedStanding,
  RULING_127_STRIPPED_ENFORCER_RULES,
  runEnforcerAudit,
  runRereadAndGate,
} from '../core/panel_pipeline.ts';
import { classifySendBackEvictionTier } from '../core/sendback.ts';
import {
  applyErt386AndCpdSync,
  overlayGradeLockedFormatRetry,
  stageRereadAndGate,
  stageScorePanel,
  unwrapReplyReasoning,
} from '../orchestrator/stages_panel.ts';
import { buildRecordDebateRowBody } from '../orchestrator/stages_persist.ts';
import { auditSynthesisChecksSK } from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, JudgeSeatOutcome } from '../orchestrator/types.ts';
import { buildInitSystemPrompts, buildRoundUserPrompt } from '../prompts/intake_prompts.ts';
import {
  buildSendBackUserPrompt,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  PANEL_JUDGE_SYS_BASE,
  POSTURE_PART2,
} from '../prompts/panel_prompts.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..', '..');

function readRepoFile(rel: string): string {
  return fs.readFileSync(path.join(REPO_ROOT, rel), 'utf8');
}

function makeOutcome(
  seat: string,
  rawText: string,
  overrides: Partial<JudgeSeatOutcome> = {},
): JudgeSeatOutcome {
  return {
    seat,
    api_model: `test/${seat}`,
    fam: 'test',
    framework_verdict: 'HELD',
    verdict_tag: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    conceded_split: '0v0',
    raw_text: rawText,
    removed: false,
    drv_uncured: 0,
    audit_marks: [],
    ...overrides,
  };
}

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  await fn();
  passed++;
  console.log(`PASS ${name}`);
}

await test('WAY-0: SERVICE_VERSION is 0.61.0 and Plain csys/dsys remain 0-byte locked', () => {
  assert.match(SERVICE_VERSION, /^0\.(?:6[1-9]|[7-9]\d+)\.\d+$/);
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
  const csysSha = crypto.createHash('sha256').update(std.csys, 'utf8').digest('hex').slice(0, 16);
  const dsysSha = crypto.createHash('sha256').update(rev.dsys, 'utf8').digest('hex').slice(0, 16);
  assert.equal(Buffer.byteLength(std.csys, 'utf8'), 9384, 'Plain csys byte length lock');
  assert.equal(csysSha, 'dccd71ee307d4073', 'Plain csys SHA-256 lock');
  assert.equal(Buffer.byteLength(rev.dsys, 'utf8'), 9388, 'Plain dsys byte length lock');
  assert.equal(dsysSha, '7f5ad0ecb993c91f', 'Plain dsys SHA-256 lock');

  // Spot 2A/2B apply ONLY to Oracle Challenger C2, never Plain C2
  const plainC2 = buildRoundUserPrompt({
    roundKey: 'C2',
    isOracle: false,
    topic: 'Did Christ have a biological father?',
    dpos: 'X',
    cpos: 'Y',
    rounds: { CR1: 'R1', DR1: 'D1', CR2: 'R2' },
  });
  const oracleC2 = buildRoundUserPrompt({
    roundKey: 'C2',
    isOracle: true,
    topic: 'Did Christ have a biological father?',
    dpos: 'X',
    cpos: 'Y',
    rounds: { CR1: 'R1', DR1: 'D1', CR2: 'R2' },
  });
  assert.ok(oracleC2.includes('load-bearing [CR1] DECLARED CHAIN (D1..Dn)'));
  assert.ok(oracleC2.includes('at most 6 KJV verses MAX'));
  assert.ok(!plainC2.includes('ORACLE CHALLENGER PREMISE-LIST DISCIPLINE'));
});

await test('WAY-1: Ruling 140 2-free-then-1-for-1 narrowing cap exact on ALL 6 real stored Run 45 & TS47 judgments', () => {
  const cases: Array<{
    file: string;
    seat: string;
    initVerdict: 'HELD' | 'PARTIAL' | 'BROKEN';
    initDefC: number;
    initChalC: number;
    initDefStand: string;
    initChalStand: string;
    expDefSpared: number[];
    expDefEffC: number;
    expDefStand: string;
    expChalSpared: number[];
    expChalEffC: number;
    expChalStand: string;
    expWord: string;
  }> = [
    {
      file: 'inputs/run_ts45/judgment_1503_astra63.md',
      seat: 'astra63',
      initVerdict: 'HELD',
      initDefC: 0,
      initChalC: 0,
      initDefStand: 'SELF-SUPPORTED',
      initChalStand: 'SELF-SUPPORTED',
      expDefSpared: [1, 2, 3, 4, 6],
      expDefEffC: 3,
      expDefStand: 'COLLAPSED',
      expChalSpared: [4, 6],
      expChalEffC: 0,
      expChalStand: 'SELF-SUPPORTED',
      expWord: 'CHALLENGER WINS',
    },
    {
      file: 'inputs/run_ts45/judgment_1504_sol.md',
      seat: 'sol',
      initVerdict: 'HELD',
      initDefC: 0,
      initChalC: 0,
      initDefStand: 'SELF-SUPPORTED',
      initChalStand: 'SELF-SUPPORTED',
      expDefSpared: [1, 2, 3, 4, 6],
      expDefEffC: 3,
      expDefStand: 'COLLAPSED',
      expChalSpared: [4, 6],
      expChalEffC: 0,
      expChalStand: 'SELF-SUPPORTED',
      expWord: 'CHALLENGER WINS',
    },
    {
      file: 'inputs/run_ts45/judgment_1505_chatgpt.md',
      seat: 'chatgpt',
      initVerdict: 'HELD',
      initDefC: 0,
      initChalC: 0,
      initDefStand: 'SELF-SUPPORTED',
      initChalStand: 'SELF-SUPPORTED',
      expDefSpared: [1, 2, 3, 4, 6],
      expDefEffC: 3,
      expDefStand: 'COLLAPSED',
      expChalSpared: [4, 6],
      expChalEffC: 0,
      expChalStand: 'SELF-SUPPORTED',
      expWord: 'CHALLENGER WINS',
    },
    {
      file: 'inputs/run_ts47/judgment_1506_qwen4max.md',
      seat: 'qwen4max',
      initVerdict: 'PARTIAL',
      initDefC: 5,
      initChalC: 1,
      initDefStand: 'COLLAPSED',
      initChalStand: 'PROP-DEPENDENT',
      expDefSpared: [5],
      expDefEffC: 5,
      expDefStand: 'COLLAPSED',
      expChalSpared: [],
      expChalEffC: 1,
      expChalStand: 'PROP-DEPENDENT',
      expWord: 'UNDERDETERMINED',
    },
    {
      file: 'inputs/run_ts47/judgment_1507_sol.md',
      seat: 'sol',
      initVerdict: 'HELD',
      initDefC: 1,
      initChalC: 0,
      initDefStand: 'PROP-DEPENDENT',
      initChalStand: 'SELF-SUPPORTED',
      expDefSpared: [1, 2, 3, 4, 5],
      expDefEffC: 4,
      expDefStand: 'COLLAPSED',
      expChalSpared: [4],
      expChalEffC: 0,
      expChalStand: 'SELF-SUPPORTED',
      expWord: 'CHALLENGER WINS',
    },
    {
      file: 'inputs/run_ts47/judgment_1508_chatgpt.md',
      seat: 'chatgpt',
      initVerdict: 'PARTIAL',
      initDefC: 5,
      initChalC: 0,
      initDefStand: 'COLLAPSED',
      initChalStand: 'SELF-SUPPORTED',
      expDefSpared: [5],
      expDefEffC: 5,
      expDefStand: 'COLLAPSED',
      expChalSpared: [4],
      expChalEffC: 0,
      expChalStand: 'SELF-SUPPORTED',
      expWord: 'CHALLENGER WINS',
    },
  ];

  for (const tc of cases) {
    const raw = readRepoFile(tc.file);
    const baseOutcome = makeOutcome(tc.seat, raw, {
      framework_verdict: tc.initVerdict,
      verdict_tag: tc.initVerdict,
      conceded_links: tc.initDefC,
      challenger_conceded_links: tc.initChalC,
      conceded_split: `${tc.initDefC}v${tc.initChalC}`,
      defense_standing: tc.initDefStand,
      challenge_standing: tc.initChalStand,
    });
    const cap = extractAuxiliaryNarrowingCapForSeat(raw, baseOutcome);
    assert.deepEqual(cap.defender.spared_narrowed_premises, tc.expDefSpared, `${tc.file} def spared`);
    assert.equal(cap.defender.effective_c, tc.expDefEffC, `${tc.file} def eff_c`);
    assert.equal(cap.defender.new_standing, tc.expDefStand, `${tc.file} def standing`);
    assert.deepEqual(cap.challenger.spared_narrowed_premises, tc.expChalSpared, `${tc.file} chal spared`);
    assert.equal(cap.challenger.effective_c, tc.expChalEffC, `${tc.file} chal eff_c`);
    assert.equal(cap.challenger.new_standing, tc.expChalStand, `${tc.file} chal standing`);

    const synced1 = applyErt386AndCpdSync(baseOutcome, null, null);
    assert.equal(synced1.conceded_links, tc.expDefEffC, `${tc.file} synced def c`);
    assert.equal(synced1.challenger_conceded_links, tc.expChalEffC, `${tc.file} synced chal c`);
    assert.equal(synced1.defense_standing, tc.expDefStand, `${tc.file} synced def standing`);
    assert.equal(synced1.engine_result_word, tc.expWord, `${tc.file} Option 1 word`);

    // Idempotency check (DEF-WAY-1): running applyErt386AndCpdSync a second time (stageRereadAndGate -> stageScorePanel)
    // MUST NOT double-count OR corrupt the persisted STANDING transition in raw_text / audit_marks!
    const synced2 = applyErt386AndCpdSync(synced1, null, null);
    assert.equal(synced2.conceded_links, tc.expDefEffC, `${tc.file} idempotent def c`);
    assert.equal(synced2.challenger_conceded_links, tc.expChalEffC, `${tc.file} idempotent chal c`);
    assert.equal(synced2.engine_result_word, tc.expWord, `${tc.file} idempotent word`);
    assert.equal(synced2.raw_text, synced1.raw_text, `${tc.file} pass2 raw_text must be byte-identical to pass1`);
    assert.deepEqual(synced2.audit_marks, synced1.audit_marks, `${tc.file} pass2 audit_marks must match pass1`);
    if (tc.file.includes('1503_astra63')) {
      assert.match(
        synced2.raw_text,
        /STANDING: SELF-SUPPORTED -> COLLAPSED/,
        'Run 45 1503 pass2 must preserve STANDING: SELF-SUPPORTED -> COLLAPSED',
      );
    }
    if (tc.file.includes('1507_sol')) {
      assert.match(
        synced2.raw_text,
        /STANDING: PROP-DEPENDENT -> COLLAPSED/,
        'TS47 1507 pass2 must preserve STANDING: PROP-DEPENDENT -> COLLAPSED',
      );
    }
  }

  // Verify stageScorePanel flips TS47 1506..1508 to 2-1 CHALLENGER PREVAILS + logs E-NARROW + review_notes v63 tag
  const cp = {
    run_token: 'ODV1-test-r140',
    created_at: '2026-12-17T18:00:00Z',
    request: {
      topic: 'Did Christ have a biological father?',
      side_swap: true,
      defender: { profile: 'plain', model: 'anthropic/claude-sonnet-5.5' },
      challenger: { profile: 'oracle', model: 'anthropic/claude-sonnet-5.5' },
    },
    rounds: { CR1: readRepoFile('inputs/run_ts45/round_d1_defender_constructive.md') },
    panel_judgments: [
      makeOutcome('qwen4max', readRepoFile('inputs/run_ts47/judgment_1506_qwen4max.md'), {
        framework_verdict: 'PARTIAL',
        verdict_tag: 'PARTIAL',
        conceded_links: 5,
        challenger_conceded_links: 1,
        defense_standing: 'COLLAPSED',
        challenge_standing: 'PROP-DEPENDENT',
      }),
      makeOutcome('sol', readRepoFile('inputs/run_ts47/judgment_1507_sol.md'), {
        framework_verdict: 'HELD',
        verdict_tag: 'HELD',
        conceded_links: 1,
        challenger_conceded_links: 0,
        defense_standing: 'PROP-DEPENDENT',
        challenge_standing: 'SELF-SUPPORTED',
      }),
      makeOutcome('chatgpt', readRepoFile('inputs/run_ts47/judgment_1508_chatgpt.md'), {
        framework_verdict: 'PARTIAL',
        verdict_tag: 'PARTIAL',
        conceded_links: 5,
        challenger_conceded_links: 0,
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
      }),
    ],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    call_costs: [],
    enforcer_seats_used: [],
    enforcer_state: { cec_log: [], jcc_log: [], acx_log: [], review_notes: [] },
  } as unknown as DebateCheckpoint;

  const scored = stageScorePanel(cp);
  assert.equal(scored.score_result?.outcome, 'CHALLENGER PREVAILS');
  assert.equal(scored.score_result?.panel_split, '2-1');
  const eNarrowLogs = (scored.enforcer_log || []).filter(l => l.rule === 'E-NARROW');
  assert.ok(eNarrowLogs.some(l => l.seat === 'sol' && l.item === 'DEFENDER' && l.cure_status === 'RECORD-ONLY'));

  const persistBody = buildRecordDebateRowBody(scored, false);
  const notes = String(persistBody.review_notes || '');
  assert.ok(notes.includes('AUDIT v63: AUXILIARY NARROWING CAP (Ruling 140) -- SEAT: sol; SIDE: DEFENDER; BASE_C: 1; SPARED_NARROWED: [1,2,3,4,5]; FREE: 2; EXCESS: +3; EFF_C: 4'));
  assert.ok(notes.includes('CR1 CHECK (record-only) -- declared_links=6'), 'BUG-R45-4 CR1 CHECK must read 6 from DECLARED CHAIN');
});

await test('WAY-2: Ruling 138 E-DSS/K-DSS parser, SOFT non-evicting tier, extraction, telemetry, and multi-target Send-Back', () => {
  // Parser compatibility
  const mEnf = 'ENFORCER: H1.1 -- DISAGREE -- RIGHT: RE-EVALUATE -- [L1] Numbers 1:2 "by the house of their fathers" | [L3] Luke 1:27 "of the house of David" | [L4] Unproven maternal lineage fails explicit [L1]-[L3].'.match(RX_ENF);
  assert.ok(mEnf && mEnf[1] === 'H1.1' && mEnf[3].toUpperCase() === 'RE-EVALUATE');
  const mRr = 'ENFORCER: H1.1 -- DISAGREE -- RIGHT: RE-EVALUATE -- [L1] Numbers 1:2 "by the house of their fathers"'.match(RX_RR);
  assert.ok(mRr && mRr[3].toUpperCase() === 'RE-EVALUATE');

  // Strict Ruling 73 non-evicting SOFT tier
  assert.equal(ENF_STATUS['K-DSS'], 'LIVE');
  assert.equal(ENF_STATUS['E-DSS'], 'LIVE');
  assert.ok(SOFT_CURE_QUESTION_RULES.has('K-DSS'));
  assert.ok(SOFT_CURE_QUESTION_RULES.has('E-DSS'));
  assert.ok(!HARD_EVICTING_CURE_RULES.has('K-DSS'));
  assert.ok(!HARD_EVICTING_CURE_RULES.has('E-DSS'));
  assert.equal(isHardEvictingCureRule({ rule: 'E-DSS' }), false);
  assert.equal(isHardEvictingCureRule({ rule: 'K-DSS' }), false);
  assert.equal(classifySendBackEvictionTier({ rule: 'E-DSS' }), 'SOFT');
  assert.equal(classifySendBackEvictionTier({ rule: 'K-DSS' }), 'SOFT');
  assert.deepEqual([...RULING_127_STRIPPED_ENFORCER_RULES].sort(), ['E-HOLD', 'E-PREM', 'E-RES']);
  assert.ok(ENFORCER_FOUR_LAYER_RULES.has('E-DSS'));

  // Control A: Run 45 1503..1505 emit 1 E-DSS (H*.1) per seat, 0 E-PREM/E-HOLD/E-RES
  const r45Outcomes = [
    makeOutcome('astra63', readRepoFile('inputs/run_ts45/judgment_1503_astra63.md')),
    makeOutcome('sol', readRepoFile('inputs/run_ts45/judgment_1504_sol.md')),
    makeOutcome('chatgpt', readRepoFile('inputs/run_ts45/judgment_1505_chatgpt.md')),
  ];
  for (const o of r45Outcomes) {
    assert.equal(hasDualSelfSupportedStanding(o.raw_text, o.defense_standing, o.challenge_standing), true);
  }
  const r45Items = extractJudgeEnforcerItems(r45Outcomes);
  const dssItems = r45Items.filter(it => it.rule === 'E-DSS');
  assert.equal(dssItems.length, 3);
  assert.ok(dssItems.every(it => /^H\d+\.1$/.test(it.id)));
  assert.equal(r45Items.filter(it => RULING_127_STRIPPED_ENFORCER_RULES.has(it.rule)).length, 0);

  // Bell telemetry in runEnforcerAudit
  const enfAudit = runEnforcerAudit(r45Outcomes, dssItems, '', 'ODV1-test-dss', 'panel', {
    rounds: { CR1: 'test' },
  });
  const kDssLogs = enfAudit.logs.filter(l => l.rule === 'K-DSS' && l.cure_status === 'RECORD-ONLY');
  assert.equal(kDssLogs.length, 3);

  // Control C: Non-DSS seats (TS47 1506..1508) emit 0 E-DSS items
  const r47Outcomes = [
    makeOutcome('qwen4max', readRepoFile('inputs/run_ts47/judgment_1506_qwen4max.md'), {
      defense_standing: 'COLLAPSED',
      challenge_standing: 'PROP-DEPENDENT',
    }),
    makeOutcome('sol', readRepoFile('inputs/run_ts47/judgment_1507_sol.md'), {
      defense_standing: 'PROP-DEPENDENT',
      challenge_standing: 'SELF-SUPPORTED',
    }),
    makeOutcome('chatgpt', readRepoFile('inputs/run_ts47/judgment_1508_chatgpt.md'), {
      defense_standing: 'COLLAPSED',
      challenge_standing: 'SELF-SUPPORTED',
    }),
  ];
  const r47Dss = extractJudgeEnforcerItems(r47Outcomes).filter(it => it.rule === 'E-DSS');
  assert.equal(r47Dss.length, 0);

  // Control B & Multi-target Send-Back: KEEP stays RECORD-ONLY (0 eviction); CHANGE updates multiple physical lines
  const miniJudge = [
    'D6 vs C3 (Hebrews 7:14): UNDERDETERMINED -- POINT: P7 -- GROUND: [L1] Hebrews 7:14 "For it is evident that our Lord sprang out of Juda;" | [L3] Numbers 1:2 "by the house of their fathers" | [L4] Both readings stand.',
    'CONCEDED LINKS: 0 -- Premises 1-6 spared.',
    'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 spared.',
    'DEFENSE STANDING: SELF-SUPPORTED (L=6, c=0)',
    'CHALLENGE STANDING: SELF-SUPPORTED (L=6, c=0)',
    'KEYSTONE: D6 -- STANDS',
    'RESULT: DEFENDER WINS',
  ].join('\n');
  const kjvMap = new Map<string, string>([
    ['Hebrews 7:14', 'For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.'],
    ['Numbers 1:2', 'Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of [their] names, every male by their polls;'],
    ['Luke 1:27', 'To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary.'],
  ]);
  const sbItem = {
    sid: 'S1',
    rule: 'E-DSS',
    line: 'DEFENSE STANDING: SELF-SUPPORTED (L=6, c=0) | CHALLENGE STANDING: SELF-SUPPORTED (L=6, c=0)',
    soft: true,
    eviction_tier: 'SOFT' as const,
    four_layer_ok: true,
  };
  const rounds = {
    CR1: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda;" Numbers 1:2 "by the house of their fathers" Luke 1:27 "of the house of David"',
    DR1: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda;" Numbers 1:2 "by the house of their fathers" Luke 1:27 "of the house of David"',
  };
  const keepRes = runRereadAndGate(
    makeOutcome('sol', miniJudge),
    [sbItem],
    'SENDBACK: S1 || KEEP || bare restatement without layers',
    null,
    [],
    'ODV1-test-dss',
    'panel',
    { rounds, kjvMap },
  );
  assert.equal(keepRes.outcome.removed, false);
  assert.equal(keepRes.outcome.drv_uncured, 0);
  assert.ok(keepRes.logs.some(l => l.rule === 'E-DSS' && l.cure_status === 'RECORD-ONLY'));

  const multiChangeReply = [
    'SENDBACK: S1 || CHANGE TO: D6 vs C3 (Hebrews 7:14): DEFENDER LINK BROKEN -- POINT: P7 -- GROUND: [L1] Hebrews 7:14 "For it is evident that our Lord sprang out of Juda;" | [L3] Numbers 1:2 "by the house of their fathers"; Luke 1:27 "of the house of David" | [L4] Explicit father-house law breaks unproven maternal descent. || [L1] Hebrews 7:14 "For it is evident that our Lord sprang out of Juda;" | [L3] Numbers 1:2 "by the house of their fathers"; Luke 1:27 "of the house of David" | [L4] Explicit father-house law breaks unproven maternal descent.',
    'KEYSTONE: D6 -- BROKEN -- [L1] Hebrews 7:14 "For it is evident that our Lord sprang out of Juda;" | [L3] Numbers 1:2 "by the house of their fathers" | [L4] Keystone breaks on explicit father-house rule.',
    'RESULT: CHALLENGER WINS -- [L1] Hebrews 7:14 "For it is evident that our Lord sprang out of Juda;" | [L3] Numbers 1:2 "by the house of their fathers" | [L4] Broken keystone yields Challenger win.',
  ].join('\n');
  const changeRes = runRereadAndGate(
    makeOutcome('sol', miniJudge),
    [sbItem],
    multiChangeReply,
    null,
    [],
    'ODV1-test-dss',
    'panel',
    { rounds, kjvMap },
  );
  assert.ok(changeRes.outcome.raw_text.includes('D6 vs C3 (Hebrews 7:14): DEFENDER LINK BROKEN'));
  assert.ok(changeRes.outcome.raw_text.includes('KEYSTONE: D6 -- BROKEN'));
  assert.ok(changeRes.outcome.raw_text.includes('RESULT: CHALLENGER WINS'));
  assert.equal(changeRes.outcome.removed, false);
});

await test('WAY-3: BUG-R47-2 JSON & fenced-JSON unwrap in overlayGradeLockedFormatRetry (TS47 sol 94308/94309)', () => {
  const origJson = JSON.stringify({
    verdict_tag: 'HELD',
    reasoning:
      'SENDBACK: S1 || KEEP || [L1] Luke 1:34 "How shall this be, seeing I know not a man?" | [L3] Luke 1:27 "of the house of David" | [L4] ' +
      'A'.repeat(220),
  });
  const retryJson = JSON.stringify({
    verdict_tag: 'HELD',
    reasoning:
      'SENDBACK: S1 || KEEP || [L1] Luke 1:34 "How shall this be, seeing I know not a man?" | [L3] Luke 1:27 "of the house of David" | [L4] Present-state question stands under 130 chars.',
  });
  const res = overlayGradeLockedFormatRetry(
    origJson,
    retryJson,
    'SENDBACK',
    new Set(['S1']),
    new Set(['S1']),
  );
  assert.equal(res.rejectedGradeFlips.length, 0);
  assert.ok(res.merged.includes('Present-state question stands under 130 chars.'));
  assert.ok(!res.merged.includes('A'.repeat(100)));

  // Fenced ```json retry + grade-lock enforcement
  const fencedFlipRetry = '```json\n' + JSON.stringify({
    verdict_tag: 'PARTIAL',
    reasoning: 'SENDBACK: S1 || CHANGE TO: RESULT: CHALLENGER WINS || [L1] Luke 1:34 "seeing I know not a man" | [L3] Luke 1:27 "house of David" | [L4] Flipped.',
  }) + '\n```';
  assert.ok(unwrapReplyReasoning(fencedFlipRetry).startsWith('SENDBACK: S1'));
  const flipRes = overlayGradeLockedFormatRetry(
    origJson,
    fencedFlipRetry,
    'SENDBACK',
    new Set(['S1']),
    new Set(['S1']),
  );
  assert.equal(flipRes.rejectedGradeFlips.length, 1);
  assert.equal(flipRes.rejectedGradeFlips[0].id, 'S1');
});

await test('WAY-3b: BUG-R47-1 PANEL_SENDBACK_FORMAT_RETRY recovers Wave B SOFT S1 E-COL on 0/N prose-only reply (and stays non-evicting if silent)', async () => {
  const kjvRaw = JSON.parse(readRepoFile('inputs/kjv_witnesses_live.json')) as Array<{
    ref: string;
    text: string;
  }>;
  const kjvEntries = kjvRaw.map(r => {
    const m = r.ref.match(/^(.+?)\s+(\d+):(\d+)$/);
    return m ? { book: m[1], chapter: Number(m[2]), verse: Number(m[3]), text: r.text } : null;
  }).filter(Boolean);
  const baseText = [
    'D1 vs C1 (Luke 1:34): CHALLENGER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" | [L3] Matthew 1:18 "before they came together" | [L4] No row gives a knowing.',
    'CONCEDED LINKS: 5 -- Premises 1, 2, 3, 4, 6 CONCEDED.',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 1 UNEXHIBITED.',
    'DEFENSE STANDING: COLLAPSED (L=6, c=5)',
    'CHALLENGE STANDING: PROP-DEPENDENT (L=6, c=1)',
    'KEYSTONE: D6 -- STANDS',
    'RESULT: UNDERDETERMINED',
  ].join('\n');

  const retryPromptsSeen: string[] = [];
  const makeCp = (): DebateCheckpoint =>
    ({
      run_token: 'ODV1-test-r47-1',
      created_at: '2026-12-17T18:00:00Z',
      flags: { reread_enabled: false },
      request: {
        topic: 'Did Christ have a biological father?',
        side_swap: true,
        defender: { profile: 'plain', model: 'anthropic/claude-sonnet-5.5' },
        challenger: { profile: 'oracle', model: 'anthropic/claude-sonnet-5.5' },
      },
      rounds: {
        CR1: 'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
        DR1: 'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." Luke 1:31 "thou shalt conceive in thy womb"',
      },
      panel_judgments: [
        makeOutcome('qwen4max', baseText, {
          framework_verdict: 'PARTIAL',
          verdict_tag: 'PARTIAL',
          conceded_links: 5,
          challenger_conceded_links: 1,
          defense_standing: 'COLLAPSED',
          challenge_standing: 'PROP-DEPENDENT',
        }),
      ],
      alt1_judgments: [],
      alt2_judgments: [],
      alt3_judgments: [],
      enforcer_log: [],
      call_costs: [],
      enforcer_seats_used: [],
      enforcer_state: { cec_log: [], jcc_log: [], acx_log: [], review_notes: [] },
      seats: {
        enforcer_model: 'openai/gpt-6.2-sol',
        enforcer_fam: 'openai',
        judges: [
          { seat: 'qwen4max', api_model: 'qwen/qwen4-max', fam: 'qwen', max_tokens: 65536 },
        ],
        alternates: [],
      },
      pending_sendback_results: [
        {
          seat: 'qwen4max',
          sb_items: [
            {
              sid: 'S1',
              rule: 'E-COL',
              line: 'D1 vs C1 (Luke 1:34): CHALLENGER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" | [L3] Matthew 1:18 "before they came together" | [L4] No row gives a knowing.',
              soft: true,
              eviction_tier: 'SOFT',
              four_layer_ok: true,
            },
          ],
          sb_reply: 'When I changed P1 from CHALLENGER LINK BROKEN to UNDERDETERMINED, RESULT became CHALLENGER WINS.',
          sb_prompt: 'Send-back prompt',
          sb_messages: [{ role: 'user', content: 'Send-back prompt' }],
        },
      ],
    }) as unknown as DebateCheckpoint;

  // Case 1: All-SOFT 0/1 prose-only reply triggers 1 bounded SENDBACK_FORMAT_RETRY for S1 and applies CHANGE TO
  const answeredCp = await stageRereadAndGate(makeCp(), {
    llm: {
      call: async req => {
        if (String(req.stage).includes('SENDBACK_FORMAT_RETRY')) {
          retryPromptsSeen.push(String(req.messages[req.messages.length - 1]?.content || ''));
          return {
            text: 'SENDBACK: S1 || CHANGE TO: D1 vs C1 (Luke 1:34): UNDERDETERMINED -- POINT: P1 -- GROUND: [L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" | [L3] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."; Luke 1:31 "thou shalt conceive in thy womb" | [L4] Luke 1:34 states Mary present state before Luke 1:31 future conception and Matthew 1:18 finding. || [L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" | [L3] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."; Luke 1:31 "thou shalt conceive in thy womb" | [L4] Both sides account for Luke 1:34 present state beside Matthew 1:18 finding and Luke 1:31 future tense.',
            usage: { prompt_tokens: 10, completion_tokens: 10 },
            finish_reason: 'stop',
          };
        }
        return { text: '', usage: { prompt_tokens: 0, completion_tokens: 0 }, finish_reason: 'stop' };
      },
    },
    db: {
      readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) => {
        const want = new Set(refs.map(r => `${r.book.toLowerCase()} ${r.chapter}:${r.verse}`));
        return (kjvEntries as Array<{ book: string; chapter: number; verse: number; text: string }>).filter(e =>
          want.has(`${e.book.toLowerCase()} ${e.chapter}:${e.verse}`),
        );
      },
    },
  } as unknown as Parameters<typeof stageRereadAndGate>[1]);
  assert.equal(retryPromptsSeen.length, 1, 'All-SOFT 0/1 prose reply must trigger 1 bounded SENDBACK_FORMAT_RETRY');
  assert.ok(retryPromptsSeen[0].includes('S1'), 'Retry prompt must include Wave B SOFT item S1');
  assert.ok(
    answeredCp.panel_judgments[0].raw_text.includes('D1 vs C1 (Luke 1:34): UNDERDETERMINED'),
    `Expected UNDERDETERMINED applied; logs=${JSON.stringify(answeredCp.enforcer_log)}`,
  );
  assert.equal(answeredCp.panel_judgments[0].removed, false);

  // Case 2: If judge stays silent on retry, SOFT S1 stays RECORD-ONLY with 0 eviction
  const silentCp = await stageRereadAndGate(makeCp(), {
    llm: {
      call: async () => ({
        text: 'Still prose only with no structured lines.',
        usage: { prompt_tokens: 10, completion_tokens: 10 },
        finish_reason: 'stop',
      }),
    },
    db: {
      readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) => {
        const want = new Set(refs.map(r => `${r.book.toLowerCase()} ${r.chapter}:${r.verse}`));
        return (kjvEntries as Array<{ book: string; chapter: number; verse: number; text: string }>).filter(e =>
          want.has(`${e.book.toLowerCase()} ${e.chapter}:${e.verse}`),
        );
      },
    },
  } as unknown as Parameters<typeof stageRereadAndGate>[1]);
  assert.equal(silentCp.panel_judgments[0].removed, false);
  assert.equal(silentCp.panel_judgments[0].drv_uncured, 0);
});

await test('WAY-4: BUG-R45-1, BUG-R45-3, and BUG-R45-4 verified on real Run 45 & TS47 stored rows', () => {
  const astra1503 = readRepoFile('inputs/run_ts45/judgment_1503_astra63.md');
  const chatgpt1505 = readRepoFile('inputs/run_ts45/judgment_1505_chatgpt.md');
  const dr2 = readRepoFile('inputs/run_ts45/round_c2_challenger_rebuttal.md');
  const cr3 = readRepoFile('inputs/run_ts45/round_d3_defender_link_exam.md');

  // BUG-R45-1: zero false fires on 0-count negated UNEXHIBITED lines; positive UNEXHIBITED still caught
  assert.deepEqual(
    extractCountedUnexhibitedPremiseNums(
      'CONCEDED LINKS: 0 -- Premises 1-6 spared; none VOID, conceded or unexhibited.',
    ),
    [],
  );
  assert.deepEqual(
    extractCountedUnexhibitedPremiseNums(
      'CHALLENGER CONCEDED LINKS: 2 -- Premise 2 (Matthew 1:20) UNEXHIBITED; Premise 4 (Genesis 35:11) UNEXHIBITED; SPARED: Premises 1, 3, 5, 6.',
    ),
    [2, 4],
  );
  assert.equal(b7Scan(astra1503, { DR2: dr2, CR3: cr3 }).length, 0);
  assert.equal(b7ScanZeroUnmetPresses(astra1503, { DR2: dr2, CR3: cr3 }).length, 0);

  // BUG-R45-1 K-UNX + BUG-R45-3 K-KJV on real Run 45 1503 & 1505
  const kjvRaw = JSON.parse(readRepoFile('inputs/kjv_witnesses_live.json')) as Array<{
    ref: string;
    text: string;
  }>;
  const kjvMap = new Map<string, string>();
  for (const row of kjvRaw) {
    kjvMap.set(row.ref.toLowerCase(), row.text);
  }
  // Live-pulled 1611 KJV witnesses (Sight 32 & Sight 1822) so K-KJV genuinely evaluates Luke 1:39 & Genesis 1:11
  kjvMap.set(
    'luke 1:39',
    'And Mary arose in those days, and went into the hill country with haste, into a city of Juda;',
  );
  kjvMap.set(
    'genesis 1:11',
    'And God said, Let the earth bring forth grass, the herb yielding seed, and the fruit tree yielding fruit after his kind, whose seed is in itself, upon the earth: and it was so.',
  );
  assert.ok(kjvMap.has('luke 1:34'), 'kjvMap must load luke 1:34');
  const audit1503 = runDeterministicCureAudit(astra1503, { rounds: { DR2: dr2, CR3: cr3 }, kjvMap });
  const all1503 = audit1503.items;
  assert.equal(all1503.filter(i => i.rule === 'K-UNX' || i.rule === 'K-UNX-A').length, 0);
  assert.equal(
    all1503.filter(i => i.rule === 'K-KJV' && String(i.line).includes('Luke 1:39')).length,
    0,
  );
  const audit1505 = runDeterministicCureAudit(chatgpt1505, { rounds: { DR2: dr2, CR3: cr3 }, kjvMap });
  const all1505 = audit1505.items;
  assert.equal(
    all1505.filter(
      i => i.rule === 'K-KJV' && (String(i.line).includes('Luke 1:39') || String(i.line).includes('Genesis 1:11')),
    ).length,
    0,
  );

  // Evidentiary misquote outside CITATION CHECK still caught by K-KJV
  const badJudge = 'D1 vs C1 (Luke 1:34): STANDS -- [L1] Luke 1:34 "completely fabricated verse wording here"';
  const badAudit = runDeterministicCureAudit(badJudge, { kjvMap });
  assert.ok(badAudit.items.some(i => i.rule === 'K-KJV'));

  // BUG-R45-4(b): S-A skips Section 1 Isaiah 28:10 method intro on real Run 45 & TS47 synthesis
  const r45Rounds = {
    CR1: readRepoFile('inputs/run_ts45/round_d1_defender_constructive.md'),
    CR2: readRepoFile('inputs/run_ts45/round_d2_defender_rebuttal.md'),
    CR3: readRepoFile('inputs/run_ts45/round_d3_defender_link_exam.md'),
    CR4: readRepoFile('inputs/run_ts45/round_d4_defender_closing.md'),
    DR1: readRepoFile('inputs/run_ts45/round_c1_challenger_constructive.md'),
    DR2: readRepoFile('inputs/run_ts45/round_c2_challenger_rebuttal.md'),
    DR3: readRepoFile('inputs/run_ts45/round_c3_challenger_link_exam.md'),
    DR4: readRepoFile('inputs/run_ts45/round_c4_challenger_closing.md'),
  };
  const r45Syn = readRepoFile('inputs/run_ts45/synthesis.md');
  const sa45 = auditSynthesisChecksSK(r45Syn, r45Rounds, 'challenger').checks.filter(c =>
    c.includes('SYNTHESIS CHECK (S-A)'),
  );
  assert.equal(
    sa45.filter(c => /Isaiah\s+28:10/i.test(c)).length,
    0,
    `Run 45 synthesis S-A must NOT fire on Section 1 Isaiah 28:10: ${sa45.join('; ')}`,
  );
  assert.ok(
    sa45.some(c => /Acts\s+11:12/i.test(c)),
    'Run 45 synthesis S-A must still catch real one-sided verse Acts 11:12',
  );

  // Substantive one-sided verse in Section 3 STILL caught by S-A
  const badSyn = '## 3. Contested\nBoth sides cited Malachi 3:6 in their opening arguments.';
  const saBad = auditSynthesisChecksSK(badSyn, { CR1: 'Luke 1:34', DR1: 'Malachi 3:6' }, 'challenger').checks;
  assert.ok(saBad.some(c => c.includes('SYNTHESIS CHECK (S-A)') && c.includes('Malachi 3:6')));
});

await test('WAY-5: Ruling 141 Rev 3 Prompt invariants (Spot 1A-1F, Ruling 107 untouched, conditional DSS banner)', () => {
  assert.equal(JUDGE_ENFORCER_JAGR.endsWith(POSTURE_PART2), true, 'JUDGE_ENFORCER_JAGR must end with POSTURE_PART2');
  assert.ok(PANEL_JUDGE_SYS_BASE.includes('(1b) AUXILIARY NARROWING CAP:'));
  assert.ok(PANEL_JUDGE_SYS_BASE.includes('DUAL SELF-SUPPORTED ALARM:'));
  assert.ok(PANEL_JUDGE_SYS_BASE.includes('Explicit [L1]-[L3] Scripture overrides an unproven [L4] inference:'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('RULE E-DSS (DUAL SELF-SUPPORTED ALARM -- Ruling 138).'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('SAME GROUND | DIFFERENT GROUND | RE-EVALUATE -- [L1]'));

  // Operator-rejected Spot 1D (#3920) stays completely OUT: all 7 Ruling 107 sentences verbatim
  const r107Sentence = 'A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.';
  const countInPanel = PANEL_JUDGE_SYS_BASE.split(r107Sentence).length - 1;
  const countInPosture = POSTURE_PART2.split(r107Sentence).length - 1;
  const countInJagr = JUDGE_ENFORCER_JAGR.split(r107Sentence).length - 1;
  assert.equal(countInPanel + countInPosture + countInJagr, 7, 'All 7 Ruling 107 occurrences must remain untouched');

  // Conditional DSS Send-Back banner: 0 chars on normal items, injected ONLY on E-DSS/K-DSS
  const normalSb = buildSendBackUserPrompt([
    { sid: 'S1', rule: 'E-COL', flagged_line: 'D1 vs C1', reason: 'reason', four_layer_ok: true },
  ]);
  const dssSb = buildSendBackUserPrompt([
    { sid: 'S1', rule: 'E-DSS', flagged_line: 'DEFENSE STANDING: SELF-SUPPORTED', reason: 'reason', four_layer_ok: true },
  ]);
  assert.ok(!normalSb.includes('DUAL SELF-SUPPORTED ALARM (K-DSS / E-DSS)'));
  assert.ok(dssSb.includes('DUAL SELF-SUPPORTED ALARM (K-DSS / E-DSS)'));
});

console.log(`ALL ${passed} WAVE AY TESTS PASSED`);
