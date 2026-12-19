/**
 * Phase 6d -- v0.10.0 TS Engine Parity Suite (`NEW-TS1-1`, `NEW-TS1-2` wiring,
 * `NEW-TS1-3`, `NEW-TS1-4`, `NEW-TS1-5`, `NEW-TS1-8`, `NEW-TS1-9` part 2, `NEW-TS1-10`).
 *
 * Includes unit controls AND real Run TS1 (`ODV1-mxc7kxss-4598eb3a`, `inputs/run_ts1_mxc7kxss/*`)
 * artifact replays across judgments 1353 (`qwen4max`), 1354 (`sol`), 1355 (`chatgpt`),
 * rounds `CR1..DR4`, and `synthesis_deepseek.txt`.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import { filterCurePromptItems } from '../core/cure.ts';
import {
  applyCureReplyEdits,
  checkStandingCountSync,
  countFootingLayerKinds,
  runDeterministicCureAudit,
} from '../core/panel_cure_audit.ts';
import {
  extractJudgeEnforcerItems,
  runCureEvaluate,
  runPanelPayloadsForSeat,
  runRereadAndGate,
} from '../core/panel_pipeline.ts';
import { runParseJudgment } from '../handlers/parse_judgment.ts';
import {
  stageEnforcers,
  stagePanelBuild,
  stagePanelCuring,
  stageRereadAndGate,
} from '../orchestrator/stages_panel.ts';
import {
  extractSynthesisGiveGroundClaims,
  extractVerseRefsFromTexts,
  parseAssumeAndPressReply,
  scanAndVerifyCitations,
  stageGrounding,
  stagePrePanelEnforcers,
} from '../orchestrator/stages_rounds.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
  VerseRow,
} from '../orchestrator/types.ts';

let passed = 0;
let failed = 0;

function check(label: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${label}${detail ? ` -- ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${label}${detail ? ` -- ${detail}` : ''}`);
  }
}

const RUN1_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../inputs/run_ts1_mxc7kxss',
);

function readRun1(name: string): string {
  return fs.readFileSync(path.join(RUN1_DIR, name), 'utf8');
}

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], apiModel: string): ModelSeatConfig {
  return {
    seat,
    fam,
    api_model: apiModel,
    active: true,
    max_tokens: 16000,
    can_judge: true,
    can_enforce: true,
    can_debate: true,
  };
}

function makeBaseCheckpoint(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  const def = makeSeat('minimax', 'openrouter', 'minimax/minimax-m4');
  const chal = makeSeat('spark', 'meta', 'muse-spark-1.3');
  const j1 = makeSeat('qwen4max', 'qwen', 'qwen/qwen4-max');
  const j2 = makeSeat('sol', 'openai', 'gpt-6.1-sol');
  const j3 = makeSeat('chatgpt', 'openai', 'gpt-6.1-terra');
  const enf = makeSeat('sol62', 'openai', 'gpt-6.2-sol');
  const enf2 = makeSeat('grok', 'grok', 'grok-4.7');
  const syn = makeSeat('deepseek', 'deepseek', 'deepseek-flash');

  return {
    schema_version: '2026-12-06.phase6.v1',
    run_token: 'ODV1-v010-test-run',
    stage_cursor: 'PANEL_BUILD',
    completed_stages: [],
    request: {
      topic: 'Was Joseph the biological father of Jesus?',
      defender: { engine: 'minimax', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
    },
    flags: {
      cure_trial_resend: false,
      layb_resend: false,
      assume_enforce: false,
      ply_resend: false,
      close_enforcer_llm: true,
      lazy_accept: false,
      enable_qr: false,
      enableFactualAppeal: false,
      regrade: false,
      regrade_dry: false,
    },
    topic_gate_ok: true,
    model_catalog: [def, chal, j1, j2, j3, enf, enf2, syn],
    judge_order: ['qwen4max', 'sol', 'chatgpt'],
    posture_accepted: { qwen4max: true, sol: true, chatgpt: true },
    seats: {
      defender: def,
      challenger: chal,
      judges: [j1, j2, j3],
      reserve: null,
      alternates: [],
      enforcer: enf,
      enforcer2: enf2,
      single_judge: null,
      synthesis: syn,
      panel_expected: ['qwen4max', 'sol', 'chatgpt'],
    },
    arsenal: {
      guards: [],
      conclusions: [],
      tensions: [],
      oracle_side: 'defender',
    },
    arsenal_raw: {
      guards_text: '[DG-61] Never expose guard text to judges.',
      conclusions_text: '#100 Secret held conclusion text.',
      tensions_text: '',
      served_labels: ['S-41', 'S-42', '#100', 'DG-61'],
      guards_loaded: 30,
    },
    rounds: {},
    round_records: [],
    verse_sheets: {},
    synthesis: null,
    grounding_summary: null,
    grounding_full: null,
    close_enforcer: null,
    assume_check: null,
    enforcer_state: null,
    panel_prompts: [],
    panel_meta: null,
    qr_result: null,
    panel_judgments: [],
    panel_substitution: null,
    alt1_judgments: [],
    alt2_judgments: [],
    enforcer_log: [],
    sendback_summary: null,
    contradiction_checked: false,
    factual_appeal_results: [],
    score_result: null,
    call_costs: [],
    debate_id: null,
    save_failed: false,
    drive_file_id: null,
    drive_file_name: null,
    salvage_written: false,
    done: false,
    error: null,
    ...overrides,
  };
}

function makeJudgeOutcome(
  seat: string,
  rawText: string,
  overrides: Partial<JudgeSeatOutcome> = {},
): JudgeSeatOutcome {
  return {
    seat,
    pool_seat: seat,
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    role: 'panel',
    raw_text: rawText,
    framework_verdict: 'BROKEN',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: 'UNDERDETERMINED',
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    removed_reason: null,
    audit_marks: [],
    ...overrides,
  };
}

// Wave L (`v0.21.0`, `BUG-TS9-ENFORCER-FOUR-LAYERS`): an Enforcer/second-reading DISAGREE is only acted
// on when it proves its right grade in [L1] + ([L2] | [L3]) + [L4] from the quoted rounds, so the
// E-REREAD pkgDLU fixtures below carry rounds with quotable rows and a four-layer reason.
const WL_FOUR_LAYER_ROUNDS = {
  CR1: 'R1 LINK 1: [L1] Genesis 2:24 "they shall be one flesh" [L2] sarx (G4561)',
  DR1: 'R1 PRESS: [L1] Matthew 19:5 "shall cleave to his wife"',
};
const WL_FOUR_LAYER_VERSE_SHEETS = {
  D1: [
    { book: 'Genesis', chapter: 2, verse: 24, text: 'Therefore shall a man leave his father and his mother, and shall cleave unto his wife: and they shall be one flesh.' },
    { book: 'Matthew', chapter: 19, verse: 5, text: 'And said, For this cause shall a man leave father and mother, and shall cleave to his wife: and they twain shall be one flesh?' },
  ],
};
const WL_FOUR_LAYER_WHY =
  '[L1] Genesis 2:24 "they shall be one flesh" | [L2] sarx (G4561) | [L3] Matthew 19:5 "shall cleave to his wife" | [L4] "one flesh" (G4561) and "cleave to his wife" require RESULT: UNDERDETERMINED.';

async function runTests(): Promise<void> {
  console.log(`=== Phase 6d: v0.10.0 TS Engine Parity & Run TS1 Replay Suite (v${SERVICE_VERSION}) ===`);

  // P6d-0: Version check (>= 0.10.0)
  check(
    'P6d-0: SERVICE_VERSION is >= 0.10.0 with 20 handlers',
    /^0\.(?:1\d+|[2-9]\d+)\.\d+$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
    `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
  );

  // Load real Run TS1 artifacts
  const run1Rounds = {
    CR1: readRun1('round_d1_minimax4.txt'),
    DR1: readRun1('round_c1_spark.txt'),
    CR2: readRun1('round_d2_minimax4.txt'),
    DR2: readRun1('round_c2_spark.txt'),
    CR3: readRun1('round_d3_minimax4.txt'),
    DR3: readRun1('round_c3_spark.txt'),
    CR4: readRun1('round_d4_minimax4.txt'),
    DR4: readRun1('round_c4_spark.txt'),
  };
  const run1Synth = readRun1('synthesis_deepseek.txt');
  const run1J1353 = readRun1('judgment_1353_qwen4max.txt');
  const run1J1354 = readRun1('judgment_1354_sol.txt');
  const run1J1355 = readRun1('judgment_1355_chatgpt.txt');

  // -------------------------------------------------------------------------
  // P6d-1: NEW-TS1-1 Full Deterministic K-* Cure Audit Chain + Cure Edits + Log Rows
  // -------------------------------------------------------------------------
  {
    const defectiveJudge = [
      'BROKEN -- The defender chain fails.',
      'RESULT: CHALLENGER WINS -- D1 is broken.',
      'CLAUSE: BROKEN-1 -- n=2 w=0 k=2',
      'KEYSTONE: D2 -- STANDS -- D2 holds.',
      'DEFENSE STANDING: SELF-SUPPORTED -- L=2 c=0 -- All links stand.',
      'CONCEDED LINKS: 1 -- Premise 2 (LINK 2): UNEXHIBITED (missing footing).',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=2 c=0 -- All clean.',
      'CHALLENGER CONCEDED LINKS: 0 -- Premise 1 VOID.',
      'COLLISION POINTS:',
      'D2 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- unanswered witness -- GROUND: no single verse states Joseph was the biological father.',
      'CONTRADICTIONS: NONE FOUND.',
      'OUT-OF-ROUND CONCESSIONS:',
      'DEFENDER | [CR4] | I withdraw link 1.',
    ].join('\n');

    const audit = runDeterministicCureAudit(defectiveJudge, {
      rounds: {
        CR3: 'LINK 1: [L1] Matthew 1:18 "before they came together"\nLINK 2: claim only',
        DR2: 'UNSUPPORTED-L4 PREMISES\n1. LINK 1: claim\n2. LINK 2: keystone claim',
      },
      closeEnforcerConfirmed: [{ side: 'DEFENDER', link: '5', closing_q: 'four uses of gennao' }],
      askedCitationCheck: true,
    });
    const rules = new Set(audit.items.map(x => x.rule));
    check(
      'P6d-1a (NEW-TS1-1): K-* audit detects K-B, K-C, K-SC, K-G4/K-G1, K-G6, K-G7, K-V, K-CON, K-S3, K-RUL',
      rules.has('K-B') &&
        rules.has('K-C') &&
        rules.has('K-SC') &&
        rules.has('K-G6') &&
        rules.has('K-G7') &&
        rules.has('K-V') &&
        rules.has('K-CON') &&
        rules.has('K-S3') &&
        rules.has('K-RUL') &&
        audit.live_count >= 7,
      `rules=[${[...rules].join(',')}] live=${audit.live_count} trial=${audit.trial_count}`,
    );

    // Count footing layer kinds control (positive & negative)
    const kinds2 = countFootingLayerKinds(
      'GROUND: [L1] Matthew 1:23 "Behold, a virgin shall be with child" | [L3] Luke 1:34 "seeing I know not a man"',
    );
    const kinds1 = countFootingLayerKinds('GROUND: [L1] Matthew 1:23 "Behold, a virgin shall be with child"');
    check(
      'P6d-1b (NEW-TS1-1): countFootingLayerKinds distinguishes 2-layer ([L1]+[L3]) vs 1-layer ([L1] only)',
      kinds2.length === 2 && kinds1.length === 1,
      `2-layer=${kinds2.join('+')} 1-layer=${kinds1.join('+')}`,
    );

    // Real Run TS1 replay on judgment 1353 (qwen4max): catches K-FCR3 (ANSWER [CR3] when CR4 answers) & K-CON (NONE FOUND vs confirmed E-CLOSECON)
    const r1Audit1353 = runDeterministicCureAudit(run1J1353, {
      rounds: run1Rounds,
      closeEnforcerConfirmed: [{ side: 'DEFENDER', link: '5', closing_q: 'John 1:13 fourfold verb' }],
    });
    const r1Rules1353 = new Set(r1Audit1353.items.map(x => x.rule));
    check(
      'P6d-1c (NEW-TS1-1 Run 1 1353 replay): detects K-FCR3 (CR3 cited when CR4 answers) & K-CON',
      r1Rules1353.has('K-FCR3') && r1Rules1353.has('K-CON'),
      `1353 rules=[${[...r1Rules1353].join(',')}] live=${r1Audit1353.live_count}`,
    );

    // Real Run TS1 replay on judgment 1354 (sol): catches K-G7 (CHALLENGE STANDING SELF-SUPPORTED with CHALLENGER CONCEDED LINKS: 5)
    const r1Audit1354 = runDeterministicCureAudit(run1J1354, { rounds: run1Rounds });
    const r1Rules1354 = new Set(r1Audit1354.items.map(x => x.rule));
    check(
      'P6d-1d (NEW-TS1-1 Run 1 1354 replay): detects K-G7 on sol SELF-SUPPORTED vs cc=5',
      r1Rules1354.has('K-G7'),
      `1354 rules=[${[...r1Rules1354].join(',')}]`,
    );

    // Cure reply edits + stagePanelCuring emits kind='cure' rows
    const editRes = applyCureReplyEdits(
      defectiveJudge,
      'CORRECTED STANDING: DEFENDER PROP-DEPENDENT\nCHANGE TO: KEYSTONE: D2 -- BROKEN -- D2 counted unexhibited.',
      audit.items,
    );
    check(
      'P6d-1e (NEW-TS1-1): applyCureReplyEdits rewrites STANDING and KEYSTONE before re-parse',
      editRes.applied_count >= 2 &&
        /DEFENSE STANDING: PROP-DEPENDENT/.test(editRes.text) &&
        /KEYSTONE: D2 -- BROKEN/.test(editRes.text),
      `applied=${editRes.applied_count}`,
    );

    const p6d1fRounds = {
      CR3: 'LINK 1: [L1] Matthew 1:18 "before they came together" synerchomai (G4905) and [L3] Matthew 1:24 "took unto him his wife"',
      DR2: 'UNSUPPORTED-L4 PREMISES\n1. LINK 1: claim\n2. LINK 2: keystone claim',
    };
    const p6d1fKjv = new Map<string, string>([
      ['matthew 1:18', 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.'],
      ['matthew 1:24', 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:'],
    ]);
    const p6d1f4l =
      '[L1] Matthew 1:18 "before they came together" | [L2] G4905 synerchomai | [L3] Matthew 1:24 "took unto him his wife" -- DECIDES [L4]: "Before coming together (G4905) precedes taking his wife, breaking the link."';
    const outcome = runPanelPayloadsForSeat(makeJudgeOutcome('sol', defectiveJudge), p6d1fRounds).outcome;
    const curedEval = runCureEvaluate(
      outcome,
      [
        `RESTATED (K-B): D2 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- GROUND: ${p6d1f4l} -- FROM: [L1] Matthew 1:18 | [L2] G4905 -- MEETS: [CR3] "before they came together" -- WHY IT FAILS: [L1] Matthew 1:18`,
        `RESTATED (K-C): D2 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- GROUND: ${p6d1f4l}`,
        `RESTATED (K-LYR): D2 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- GROUND: ${p6d1f4l} -- FROM: [L1] Matthew 1:18 | [L2] G4905 -- MEETS: [CR3] "before they came together" -- WHY IT FAILS: [L1] Matthew 1:18`,
        `FORCED (K-G4): D2 vs C1 -- MEANS [DR2]: "claim" -- ANSWER [CR3]: "before they came together" -- FAILS: "before they came together" -- GROUND: ${p6d1f4l}`,
        'RESTATED (K-V): Premise 1 VOID -- "beyond quote" makes a stronger claim not in the quote.',
        'RESTATED (K-S3): DEFENDER | [CR4] | I withdraw link 1. COUNTED',
        `CHANGE TO: KEYSTONE: D2 -- BROKEN -- D2 vs C1 -- GROUND: ${p6d1f4l}`,
        'CHANGE TO: CLAUSE: BROKEN-1 -- n=2 w=0 k=1',
        'CORRECTED STANDING: DEFENDER PROP-DEPENDENT',
      ].join('\n'),
      { cure_trial_resend: false },
      p6d1fRounds,
      { kjvMap: p6d1fKjv },
    );
    check(
      'P6d-1f (NEW-TS1-1): runCureEvaluate applies cure rewrite and re-parses defense_standing -> PROP-DEPENDENT',
      curedEval.outcome.defense_standing === 'PROP-DEPENDENT' && curedEval.outcome.drv_uncured === 0,
      `standing=${curedEval.outcome.defense_standing} uncured=${curedEval.outcome.drv_uncured} left=${(curedEval.outcome.drv_items || []).filter(x => x.status !== 'CURED' && !x.trial_skipped).map(x => x.rule + ':' + (x.cure_why || x.why || '')).join('|')}`,
    );

    const cpCure = makeBaseCheckpoint({
      rounds: run1Rounds,
      panel_judgments: [outcome],
    });
    const mockCureTransports: OrchestratorTransports = {
      db: {} as OrchestratorTransports['db'],
      llm: {
        async call(): Promise<LlmCallResponse> {
          return {
            text: 'CURED all items.\nCORRECTED STANDING: DEFENDER PROP-DEPENDENT',
            prompt_tokens: 100,
            completion_tokens: 50,
          };
        },
      },
    };
    const afterCure = await stagePanelCuring(cpCure, mockCureTransports);
    const cureLogs = afterCure.enforcer_log.filter(r => r.kind === 'cure');
    check(
      'P6d-1g (NEW-TS1-1): stagePanelCuring emits kind="cure" rows for audited K-* items',
      cureLogs.length >= 5 && cureLogs.every(r => r.kind === 'cure' && r.seat === 'sol'),
      `cure_rows=${cureLogs.length}`,
    );
  }

  // -------------------------------------------------------------------------
  // P6d-2: NEW-TS1-2 Panel Prompt Artifact Wiring + Rulings 382/383 Isolation
  // -------------------------------------------------------------------------
  {
    const cpPanel = makeBaseCheckpoint({
      rounds: run1Rounds,
      synthesis: run1Synth,
      grounding_summary: {
        citations_found: 52,
        defender_new_verses_audit: '[AUDIT P6b: R4: 1 new (Acts 10:37)]',
        l2_words_checked: 100,
      },
      grounding_full: {
        checked: 40,
        matches: 40,
        not_checked: 5,
        items: [],
        citation_check: {
          citation_block: 'KJV CITATION CHECK (1611 KJV): 40 verse quote(s) checked (40 match(es), 0 wording difference(s)).',
        },
      },
      close_enforcer: {
        skipped: false,
        why: '',
        confirmed: [{ side: 'DEFENDER', id: 'NEW', reason: 'John 1:13 fourfold verb overclaim' }],
        rows: [],
        no_answer: [],
        errors: [],
      },
    });
    const built = stagePanelBuild(cpPanel);
    const sys0 = built.panel_prompts[0].messages[0].content;
    const usr0 = built.panel_prompts[0].messages[1].content;
    check(
      'P6d-2a (NEW-TS1-2 / Rev 49 parity): stagePanelBuild injects served labels (S-41, S-42, #100), citation_block, Pressed-Witness Ledger, Grants Lists, and Pre-Check in SYS, and excludes POST-DEBATE ANALYSIS synthesis',
      sys0.includes('S-41, S-42, #100') &&
        sys0.includes('KJV CITATION CHECK (1611 KJV)') &&
        !usr0.includes('POST-DEBATE ANALYSIS (CONTEXT ONLY') &&
        !sys0.includes('POST-DEBATE ANALYSIS (CONTEXT ONLY') &&
        sys0.includes('PRESSED-WITNESS LEDGER') &&
        sys0.includes('THE GRANTS LISTS') &&
        sys0.includes('PRE-CHECKS (AIDS ONLY') &&
        sys0.includes('Acts 10:37'),
      `sys_len=${sys0.length} usr_len=${usr0.length}`,
    );
    check(
      'P6d-2b (Rulings 382/383): ZERO DG-* IDs, guard body text, or held-conclusion text leak into judge prompts',
      !sys0.includes('DG-61') &&
        !usr0.includes('DG-61') &&
        !sys0.includes('Secret held conclusion text') &&
        !usr0.includes('Secret held conclusion text'),
      'strict isolation verified',
    );
  }

  // -------------------------------------------------------------------------
  // P6d-3: NEW-TS1-4 Post-Send-Back Scalar Re-Parse, b7Diff, and E-SCK on Run 1 (1353 & 1354)
  // -------------------------------------------------------------------------
  {
    // Replay sol 1354: stale scalar cc=0 -> re-parsed to cc=5, AND E-SCK raised because CHALLENGE STANDING is SELF-SUPPORTED!
    const solStart = makeJudgeOutcome('sol', run1J1354, {
      framework_verdict: 'BROKEN',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'SELF-SUPPORTED',
      conceded_links: 0,
      challenger_conceded_links: 0,
    });
    const sbItems = [
      {
        sid: 'S1',
        rule: 'E-PREM',
        line: 'CHALLENGER CONCEDED LINKS: 5 -- Premises 2, 3, 4, 5, and 6 are UNEXHIBITED through unanswered pressed meanings, not missing layer kinds; Premise 1 is spared. (Commitments 2 and 5)',
        why: 'check',
      },
    ];
    const solPreGate = runRereadAndGate(
      solStart,
      sbItems,
      'SENDBACK: S1 || KEEP || Keeping updated 5 conceded premises.',
      null,
      [],
      'ODV1-test',
      'panel',
      { rounds: run1Rounds },
    );
    check(
      'P6d-3a (NEW-TS1-4 Run 1 1354 replay): re-parses challenger_conceded_links 0 -> 5, keeps framework_verdict=BROKEN, raises E-SCK Gate item for SELF-SUPPORTED vs cc=5',
      solPreGate.outcome.challenger_conceded_links === 5 &&
        solPreGate.outcome.framework_verdict === 'BROKEN' &&
        solPreGate.outcome.conceded_split?.challenger_conceded === 5 &&
        solPreGate.gate_items.some(g => g.src === 'E-SCK' && g.key === 'E-SCK|CHALLENGER'),
      `cc=${solPreGate.outcome.challenger_conceded_links} verdict=${solPreGate.outcome.framework_verdict} gate=[${solPreGate.gate_items.map(g => g.key).join(',')}]`,
    );

    // When Gate cures E-SCK on sol 1354, challenge_standing updates to COLLAPSED and gate_cured_count === 1
    const solPostGate = runRereadAndGate(
      solStart,
      sbItems,
      'SENDBACK: S1 || KEEP || [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] sperma (G4690) | [L3] 2 Samuel 7:12 "I will set up thy seed after thee" | [L4] "seed of David" (G4690) and "set up thy seed" leave five premises unexhibited.',
      'GATE: G1 || CHANGE TO: CHALLENGE STANDING: COLLAPSED -- L=6 c=5 -- Premises 2-6 are unexhibited (5 of 6) -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] sperma (G4690) | [L3] 2 Samuel 7:12 "I will set up thy seed after thee" | [L4] "seed of David" (G4690) and "set up thy seed" leave five premises unexhibited, collapsing it. || Updated standing to match count 5.',
      [],
      'ODV1-test',
      'panel',
      {
        rounds: run1Rounds,
        kjvMap: new Map<string, string>([
          ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
          ['2 samuel 7:12', 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.'],
        ]),
      },
    );
    check(
      'P6d-3b (NEW-TS1-4 Run 1 1354 Gate cure): E-SCK Gate cure updates challenge_standing -> COLLAPSED & drv_uncured=0',
      solPostGate.outcome.challenge_standing === 'COLLAPSED' &&
        solPostGate.outcome.challenger_conceded_links === 5 &&
        solPostGate.gate_cured_count === 1 &&
        solPostGate.gate_uncured_count === 0,
      `standing=${solPostGate.outcome.challenge_standing} cc=${solPostGate.outcome.challenger_conceded_links} cured=${solPostGate.gate_cured_count}`,
    );

    // Replay qwen4max 1353: stale scalar cc=1 -> re-parsed to cc=3, AND E-SCK detects c=1 vs cc=3 drift!
    const qwenStart = makeJudgeOutcome('qwen4max', run1J1353, {
      framework_verdict: 'BROKEN',
      defense_standing: 'PROP-DEPENDENT',
      challenge_standing: 'PROP-DEPENDENT',
      conceded_links: 1,
      challenger_conceded_links: 1,
    });
    const qwenRes = runRereadAndGate(
      qwenStart,
      [{ sid: 'S1', rule: 'E-PREM', line: 'CONCEDED LINKS: 1', why: 'check' }],
      'SENDBACK: S1 || KEEP || Keeping line.',
      null,
      [],
      'ODV1-test',
      'panel',
      { rounds: run1Rounds },
    );
    const qwenMismatches = checkStandingCountSync(run1J1353);
    check(
      'P6d-3c (NEW-TS1-4 Run 1 1353 replay): re-parses challenger_conceded_links 1 -> 3 & flags c=1 vs cc=3 drift',
      qwenRes.outcome.challenger_conceded_links === 3 &&
        qwenRes.outcome.framework_verdict === 'BROKEN' &&
        qwenMismatches.some(m => m.side === 'CHALLENGER' && m.c_mismatch && m.conceded_count === 3),
      `cc=${qwenRes.outcome.challenger_conceded_links} c_drift=${qwenMismatches.length}`,
    );

    // Replay chatgpt 1355: clean standing (COLLAPSED L=6 c=5, cc=5) -> 0 E-SCK mismatches!
    const chatgptMismatches = checkStandingCountSync(run1J1355);
    check(
      'P6d-3d (NEW-TS1-4 Run 1 1355 negative control): consistent standing/count produces 0 E-SCK mismatches',
      chatgptMismatches.length === 0,
      `mismatches=${chatgptMismatches.length}`,
    );

    // Post-send-back b7Diff test: introducing MEETS on a verse while premise stays UNEXHIBITED raises E-GATE B7
    const b7Base = [
      'RESULT: UNDERDETERMINED -- Open.',
      'CLAUSE: BROKEN-1 -- n=1 w=0 k=1',
      'DEFENSE STANDING: PROP-DEPENDENT -- L=1 c=1 -- Premise 1 unexhibited.',
      'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED on Matthew 1:18.',
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0 -- Clean.',
      'CHALLENGER CONCEDED LINKS: 0 -- None.',
      'ANSWER CHECK: Matthew 1:18 -- [CR2] -- MEANS: "found with child before coming together" -- ANSWER: "espoused means married" -- MISSES -- "does not fit".',
    ].join('\n');
    const b7Outcome = makeJudgeOutcome('sol', b7Base, {
      defense_standing: 'PROP-DEPENDENT',
      conceded_links: 1,
    });
    const b7Res = runRereadAndGate(
      b7Outcome,
      [
        {
          sid: 'S1',
          rule: 'E-ANS',
          line: 'ANSWER CHECK: Matthew 1:18 -- [CR2] -- MEANS: "found with child before coming together" -- ANSWER: "espoused means married" -- MISSES -- "does not fit".',
          why: 'Reconsider CR2 answer.',
        },
      ],
      'SENDBACK: S1 || CHANGE TO: ANSWER CHECK: Matthew 1:18 -- [CR2] -- MEANS: "found with child before coming together" -- ANSWER: "espoused means married" -- MEETS -- "fits the link". || [L1] Matthew 1:18 "before they came together" | [L3] Matthew 1:24 "took unto him his wife" | [L4] "before they came together" and "took unto him his wife" in CR2 meet the press.',
      null,
      [],
      'ODV1-test',
      'panel',
      {
        rounds: {
          CR2: 'Matthew 1:18 "before they came together" and Matthew 1:24 "took unto him his wife".',
          DR2: 'UNSUPPORTED-L4 PREMISES\n1. LINK 1: Joseph knew Mary before Matthew 1:18.',
        },
        kjvMap: new Map<string, string>([
          ['matthew 1:18', 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.'],
          ['matthew 1:24', 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:'],
        ]),
      },
    );
    check(
      'P6d-3e (NEW-TS1-4): post-send-back b7Diff detects newly introduced E-GATE B7 self-contradiction',
      b7Res.gate_items.some(g => g.src === 'E-GATE B7' && g.key === 'E-B7|D|1'),
      `gate_keys=[${b7Res.gate_items.map(g => g.key).join(',')}]`,
    );
  }

  // -------------------------------------------------------------------------
  // P6d-4: NEW-TS1-5 + NEW-TS1-3 Staggered PANEL_REREAD + parseRereadReplyMap + pkgDLU Gate routing
  // -------------------------------------------------------------------------
  {
    const callOrder: string[] = [];
    const callKeys: Array<{ stage: string; key?: string; conv?: string }> = [];
    let activeRereads = 0;
    let firstSeatFinishedBeforeSecondStarted = false;
    let firstRereadDone = false;

    const j1 = makeJudgeOutcome('qwen4max', 'RESULT: DEFENDER WINS -- Holds.\nCLAUSE: HELD-1 -- n=1 w=0 k=0\nDEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0\nCONCEDED LINKS: 0\nCHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0\nCHALLENGER CONCEDED LINKS: 0', {
      framework_verdict: 'HELD',
      engine_result_word: 'DEFENDER WINS',
    });
    const j2 = makeJudgeOutcome('sol', 'RESULT: UNDERDETERMINED -- Open.\nCLAUSE: BROKEN-1 -- n=1 w=0 k=1\nDEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0\nCONCEDED LINKS: 0\nCHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0\nCHALLENGER CONCEDED LINKS: 0');
    const j3 = makeJudgeOutcome('chatgpt', 'RESULT: UNDERDETERMINED -- Open.\nCLAUSE: BROKEN-1 -- n=1 w=0 k=1\nDEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0\nCONCEDED LINKS: 0\nCHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0\nCHALLENGER CONCEDED LINKS: 0');

    const cpRr = makeBaseCheckpoint({
      rounds: WL_FOUR_LAYER_ROUNDS,
      verse_sheets: WL_FOUR_LAYER_VERSE_SHEETS,
      panel_judgments: [j1, j2, j3],
      pending_sendback_results: [
        {
          seat: 'qwen4max',
          sb_items: [
            {
              sid: 'S1',
              rule: 'E-RES',
              line: 'RESULT: DEFENDER WINS -- Holds.',
              why: '(right: UNDERDETERMINED) clashes with broken keystone',
              four_layer_ok: true,
            },
          ],
          sb_reply: `SENDBACK: S1 || CHANGE TO: RESULT: CHALLENGER WINS -- Changed without self-supported challenger. || ${WL_FOUR_LAYER_WHY}`,
          sb_messages: [],
          tail: '',
        },
        {
          seat: 'sol',
          sb_items: [{ sid: 'S2', rule: 'E-ANS', line: 'RESULT: UNDERDETERMINED -- Open.', why: '(right: MEETS) check', four_layer_ok: true }],
          sb_reply: `SENDBACK: S2 || CHANGE TO: RESULT: UNDERDETERMINED -- Revised cleanly. || ${WL_FOUR_LAYER_WHY}`,
          sb_messages: [],
          tail: '',
        },
        {
          seat: 'chatgpt',
          sb_items: [{ sid: 'S3', rule: 'E-ANS', line: 'RESULT: UNDERDETERMINED -- Open.', why: '(right: MEETS) check', four_layer_ok: true }],
          sb_reply: `SENDBACK: S3 || CHANGE TO: RESULT: UNDERDETERMINED -- Revised cleanly. || ${WL_FOUR_LAYER_WHY}`,
          sb_messages: [],
          tail: '',
        },
      ],
    });
    cpRr.flags.reread_enabled = true;

    const mockRrTransports: OrchestratorTransports = {
      db: {} as OrchestratorTransports['db'],
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          callOrder.push(`${req.stage}:${req.seat}`);
          callKeys.push({ stage: req.stage, key: req.cache_key, conv: req.conv_id });
          if (req.stage === 'PANEL_REREAD') {
            activeRereads++;
            const userMsg = req.messages[req.messages.length - 1]?.content || '';
            if (userMsg.includes('S1.1')) {
              await new Promise(r => setTimeout(r, 15));
              firstRereadDone = true;
              activeRereads--;
              return {
                text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${WL_FOUR_LAYER_WHY}`,
                prompt_tokens: 100,
                completion_tokens: 40,
              };
            }
            if (firstRereadDone) firstSeatFinishedBeforeSecondStarted = true;
            activeRereads--;
            if (userMsg.includes('S2.1')) {
              return {
                text: `ENFORCER: S2.1 -- AGREE -- RIGHT: FOLLOWS -- ${WL_FOUR_LAYER_WHY}`,
                prompt_tokens: 100,
                completion_tokens: 20,
              };
            }
            return {
              text: `ENFORCER: S3.1 -- AGREE -- RIGHT: FOLLOWS -- ${WL_FOUR_LAYER_WHY}`,
              prompt_tokens: 100,
              completion_tokens: 20,
            };
          }
          if (req.stage.includes('_OVERSIGHT')) {
            const u = req.messages.map(m => String(m.content || '')).join('\n');
            const ids = [...new Set([...u.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(O\d+\.\d+)/g)].map(m => m[1]))];
            return {
              text: (ids.length ? ids : ['O1.1'])
                .map(id => `OVERSIGHT: ${id} -- APPROVE -- ${WL_FOUR_LAYER_WHY}`)
                .join('\n'),
              prompt_tokens: 50,
              completion_tokens: 20,
            };
          }
          if (req.stage === 'PANEL_GATE') {
            return {
              text: `GATE: G1 || CHANGE TO: RESULT: UNDERDETERMINED -- Corrected to UNDERDETERMINED -- ${WL_FOUR_LAYER_WHY} || Fixed deciding line.`,
              prompt_tokens: 100,
              completion_tokens: 30,
            };
          }
          return { text: '', prompt_tokens: 10, completion_tokens: 10 };
        },
      },
    };

    const afterRr = await stageRereadAndGate(cpRr, mockRrTransports);
    const rrLogs = afterRr.enforcer_log.filter(r => r.rule === 'E-REREAD');
    const qwenOut = afterRr.panel_judgments.find(j => j.seat === 'qwen4max')!;
    check(
      'P6d-4a (NEW-TS1-3): stageRereadAndGate staggers seat #1 before remaining seats for prefix cache warming',
      firstSeatFinishedBeforeSecondStarted && activeRereads === 0,
      `calls=[${callOrder.join(', ')}]`,
    );
    check(
      'P6d-4b (NEW-TS1-5 + #1778 Blocking #4): E-REREAD routes actionable E-RES DISAGREE (pkgDLU) to Gate, Gate cures RESULT -> UNDERDETERMINED, and intermediate E-REREAD downgrades to RECORD-ONLY',
      rrLogs.length === 3 &&
        rrLogs.some(
          r =>
            r.seat === 'qwen4max' &&
            r.cure_status === 'RECORD-ONLY' &&
            /pkgDLU/.test(r.cure_reason) &&
            /cured at E-GATE/.test(r.cure_reason),
        ) &&
        rrLogs.some(r => r.seat === 'sol' && r.cure_status === 'CURED') &&
        callOrder.includes('PANEL_GATE:qwen4max') &&
        qwenOut.engine_result_word === 'UNDERDETERMINED' &&
        qwenOut.drv_uncured === 0,
      `rr_rows=${rrLogs.length} qwen_word=${qwenOut.engine_result_word} uncured=${qwenOut.drv_uncured}`,
    );
  }

  // -------------------------------------------------------------------------
  // P6d-5: NEW-TS1-8 (E-KEY extraction + E-SYN) & NEW-TS1-3 (CLOSE_ENFORCER cache keys) & NEW-TS1-9 part 2 (per-fact E-ASSUME)
  // -------------------------------------------------------------------------
  {
    const jeItems = extractJudgeEnforcerItems([
      makeJudgeOutcome('qwen4max', run1J1353),
      makeJudgeOutcome('sol', run1J1354),
      makeJudgeOutcome('chatgpt', run1J1355),
    ]);
    const eKeyItems = jeItems.filter(it => it.rule === 'E-KEY');
    check(
      'P6d-5a (NEW-TS1-8 Run 1 replay): extractJudgeEnforcerItems extracts E-KEY (Z*.1) on all 3/3 Run 1 judgments',
      eKeyItems.length === 3 && eKeyItems.every(it => /^Z\d+\.1$/.test(it.id)),
      `eKey=${eKeyItems.map(x => `${x.seat}:${x.id}`).join(', ')} total_je=${jeItems.length}`,
    );

    // Stage enforcers prompt contains RULE E-KEY when E-KEY items exist
    let jePromptSent = '';
    const cpEnf = makeBaseCheckpoint({
      rounds: { CR1: 'R1' },
      panel_judgments: [makeJudgeOutcome('chatgpt', run1J1355)],
    });
    let jeSysSent = '';
    await stageEnforcers(cpEnf, {
      db: {} as OrchestratorTransports['db'],
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          if (req.stage === 'JUDGE_ENFORCER') {
            jeSysSent = req.messages[0]?.content || '';
            jePromptSent = req.messages[req.messages.length - 1]?.content || '';
          }
          return { text: 'ENFORCER: Z1.1 -- AGREE -- RIGHT: BROKEN -- Matches D6 vs C4.', prompt_tokens: 50, completion_tokens: 20 };
        },
      },
    });
    check(
      'P6d-5b (NEW-TS1-8 / Wave I Catch 2 / Wave BF Spot 3B): stageEnforcers carries canonical E-KEY guidance in cached system prefix alongside E-KEY items',
      (jeSysSent.includes('RULE E-KEY (KEYSTONE).') || jePromptSent.includes('RULE E-KEY')) &&
        jePromptSent.includes('(E-KEY; seat chatgpt)'),
      'RULE E-KEY present',
    );

    // E-SYN extractor: Run 1 synthesis has 0 false give-ground claims; synthetic overstated synthesis catches 2 claims
    const run1SynClaims = extractSynthesisGiveGroundClaims(run1Synth, run1Rounds);
    const synthTestClaims = extractSynthesisGiveGroundClaims(
      'The defender conceded Link 6 in round 3. The challenger withdrew its objection on Luke 1:34. The defender did not concede Link 1.',
      { CR3: 'LINK 6: SUPPORTED.', DR3: 'LINK 4: MAINTAINED.' },
    );
    check(
      'P6d-5c (NEW-TS1-8): extractSynthesisGiveGroundClaims yields 0 false positives on Run 1 synthesis & catches 2 positive claims (skipping negated "did not concede")',
      run1SynClaims.length === 0 &&
        synthTestClaims.length === 2 &&
        synthTestClaims[0].id === 'Y1.1' &&
        synthTestClaims[0].side === 'DEFENDER' &&
        synthTestClaims[1].id === 'Y2.1' &&
        synthTestClaims[1].side === 'CHALLENGER',
      `run1=${run1SynClaims.length} synthetic=${synthTestClaims.length}`,
    );

    // parseAssumeAndPressReply captures STATED, NOT STATED, and INFERRED ACT per-fact
    const assumeSample = [
      'ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Joseph knew Mary before Matthew 1:18" -- NOT STATED -- No verse states this.',
      'ASSUME-CHECK: DEFENDER PREMISE 2 -- FACT 1 "Jesus was of the house of David" -- STATED -- Stated in Luke 1:32.',
      'ASSUME-CHECK: CHALLENGER PREMISE 1 -- FACT 1 "the till of Matthew 1:25 excludes prior knowing" -- NOT STATED -- Not stated explicitly.',
      'ASSUME-CHECK: CHALLENGER PREMISE 2 -- FACT 1 "divine begetting occurred" -- INFERRED ACT -- Inferred act.',
      'PRESS-CHECK: DEFENDER PREMISE 1 -- Matthew 1:18 -- FOOTED -- Matches KJV.',
    ].join('\n');
    const parsedAcx = parseAssumeAndPressReply(assumeSample, 'stop');
    check(
      'P6d-5d (NEW-TS1-9 part 2): parseAssumeAndPressReply retains all 4 E-ASSUME facts (STATED/NOT STATED/INFERRED ACT) plus 2 both_not_stated',
      parsedAcx.assume_facts.length === 4 &&
        parsedAcx.both_not_stated.length === 2 &&
        parsedAcx.press_checks.length === 1,
      `facts=${parsedAcx.assume_facts.length} bns=${parsedAcx.both_not_stated.length}`,
    );

    // stagePrePanelEnforcers: verify CLOSE_ENFORCER cache_key/conv_id + def->chal order + per-fact E-ASSUME + E-SYN!
    const prePanelCalls: Array<{ stage: string; seat: string; cache_key?: string; conv_id?: string }> = [];
    const cpPre = makeBaseCheckpoint({
      rounds: {
        CR1: 'LINK 1: [L1] Matthew 1:18 "before they came together"',
        DR1: '[L1] Matthew 1:18 "before they came together"',
        CR2: 'Reply',
        DR2: 'UNSUPPORTED-L4 PREMISES\n1. LINK 1: ASSUMES: Joseph knew Mary -- ROWS GIVE: Matthew 1:18 "before they came together"\nPRESSED WITH: Matthew 1:18 "before they came together" -- MEANS: prior union excluded -- PROVEN IN [DR1].',
        CR3: 'LINK 1: [L1] Matthew 1:18 "before they came together"\nCHALLENGER\'S UNSUPPORTED-L4 PREMISES\n1. LINK 1: ASSUMES: till excludes prior knowing -- ROWS GIVE: Matthew 1:25 "knew her not till"',
        DR3: 'LINK 1: Maintained.',
        CR4: 'Close defender.',
        DR4: 'Close challenger.',
      },
      synthesis: 'The defender conceded Link 1 during cross-examination.',
    });
    const afterPre = await stagePrePanelEnforcers(cpPre, {
      db: {} as OrchestratorTransports['db'],
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          prePanelCalls.push({
            stage: req.stage,
            seat: req.seat,
            cache_key: req.cache_key,
            conv_id: req.conv_id,
          });
          if (req.stage === 'ASSUME_CHECK') {
            return { text: assumeSample, prompt_tokens: 100, completion_tokens: 80 };
          }
          if (req.stage === 'SYNTHESIS_ENFORCER') {
            return {
              text: 'ENFORCER: Y1.1 -- DISAGREE -- RIGHT: OVERSTATED -- Defender never conceded Link 1.',
              prompt_tokens: 80,
              completion_tokens: 30,
            };
          }
          return { text: 'NONE', prompt_tokens: 100, completion_tokens: 10 };
        },
      },
    });
    const c1Def = prePanelCalls.findIndex(c => c.stage === 'CLOSE_ENFORCER');
    const c1Chal = prePanelCalls.findIndex(c => c.stage === 'CLOSE_ENFORCER_CHAL');
    const c2Def = prePanelCalls.findIndex(c => c.stage === 'CLOSE_ENFORCER_COPY2');
    const c2Chal = prePanelCalls.findIndex(c => c.stage === 'CLOSE_ENFORCER_CHAL_COPY2');
    const closeCalls = prePanelCalls.filter(c => c.stage.startsWith('CLOSE_ENFORCER'));
    const assumeRows = afterPre.enforcer_log.filter(r => r.rule === 'E-ASSUME');
    const synRows = afterPre.enforcer_log.filter(r => r.rule === 'E-SYN');

    check(
      'P6d-5e (NEW-TS1-3): CLOSE_ENFORCER sets stable cache_key/conv_id per family and runs def -> chal sequentially',
      closeCalls.length === 4 &&
        closeCalls.every(c => Boolean(c.cache_key && c.conv_id && c.cache_key === c.conv_id)) &&
        prePanelCalls[c1Def].cache_key === prePanelCalls[c1Chal].cache_key &&
        prePanelCalls[c2Def].cache_key === prePanelCalls[c2Chal].cache_key &&
        c1Def < c1Chal &&
        c2Def < c2Chal,
      `c1=${c1Def}->${c1Chal} c2=${c2Def}->${c2Chal}`,
    );
    check(
      'P6d-5f (NEW-TS1-9 part 2 + NEW-TS1-8): stagePrePanelEnforcers emits 4 per-fact E-ASSUME rows & neutral E-SYN row (seat_role="synthesis")',
      assumeRows.length === 4 &&
        synRows.length === 1 &&
        synRows[0].seat_role === 'synthesis' &&
        /OVERSTATED/.test(synRows[0].cure_reason),
      `assume_rows=${assumeRows.length} syn_rows=${synRows.length}`,
    );
  }

  // -------------------------------------------------------------------------
  // P6d-6: NEW-TS1-10 Citation Scanner ([L1]/[L3]-only, 1611 margin/ellipsis, unique not_checked, citation_block)
  // -------------------------------------------------------------------------
  {
    const sampleKjv: VerseRow[] = [
      {
        book: 'Genesis',
        chapter: 4,
        verse: 1,
        text: 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.',
      },
      {
        book: 'Matthew',
        chapter: 1,
        verse: 18,
        text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
      },
      {
        book: 'Matthew',
        chapter: 1,
        verse: 23,
        text: 'Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us. [or, his name shall be called]',
      },
      {
        book: 'Luke',
        chapter: 1,
        verse: 34,
        text: 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
      },
    ];
    const sampleRounds = {
      CR1: [
        '[L1] Genesis 4:1 "And Adam knew Eve his wife; and she conceived, and bare Cain"',
        '[L2] Genesis 4:1 H3045 yada means "to know, perceive, learn by experience" (lexicon gloss must NOT be KJV-checked)',
        '[L3] Matthew 1:18 "before they came together ... she was found with child of the Holy Ghost" (ellipsis quote)',
        '[L4] Matthew 1:23 shows "the prophetic sign of a future marriage birth" (inference prose must NOT be KJV-checked)',
        'STEP: Matthew 1:23 -- ASSUMES: "Joseph knew Mary before espousal" -- MEANS: "non-verse prose quote"',
        'PRESSED WITH: Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son" -- MEANS: "applied to Mary without human father"',
        'Also see Luke 1:34 without quoting it.',
      ].join('\n'),
    };
    const refs = extractVerseRefsFromTexts([sampleRounds.CR1]);
    const cite = scanAndVerifyCitations(sampleRounds, sampleKjv, refs, '[AUDIT P6b: R4: 0 new]');

    check(
      'P6d-6a (NEW-TS1-10): skips [L2]/[L4]/STEP/ASSUMES/MEANS quotes, verifies ellipsis & 1611 margin verses, computes unique not_checked=1 (Luke 1:34)',
      cite.checked === 3 &&
        cite.matches === 3 &&
        cite.mismatches === 0 &&
        cite.unique_refs_cited === 4 &&
        cite.unique_refs_checked === 3 &&
        cite.not_checked === 1 &&
        cite.citation_block.includes('KJV CITATION CHECK (1611 KJV): 3 verse quote(s) checked (3 match(es), 0 wording difference(s)'),
      `checked=${cite.checked} matches=${cite.matches} not_checked=${cite.not_checked}/${cite.unique_refs_cited}`,
    );

    // Real Run 1 rounds replay with 4 key KJV rows: verifies massive drop in false non-matches (0 false [L2]/[L4] hits!)
    const run1Refs = extractVerseRefsFromTexts(Object.values(run1Rounds), 200);
    const run1Cite = scanAndVerifyCitations(run1Rounds, sampleKjv, run1Refs, null, {
      fetchedRefKeys: new Set(sampleKjv.map(v => `${v.book} ${v.chapter}:${v.verse}`.toLowerCase())),
    });
    check(
      'P6d-6b (NEW-TS1-10 Run 1 replay): clean match rate on Run 1 quotes for Gen 4:1, Matt 1:18, Matt 1:23, Luke 1:34 with unique not_checked > 0',
      run1Cite.checked > 0 &&
        run1Cite.matches / run1Cite.checked >= 0.9 &&
        run1Cite.not_checked === run1Cite.unique_refs_cited - run1Cite.unique_refs_checked &&
        run1Cite.not_checked > 0,
      `checked=${run1Cite.checked} matches=${run1Cite.matches} rate=${Math.round((100 * run1Cite.matches) / Math.max(1, run1Cite.checked))}% not_checked=${run1Cite.not_checked}/${run1Cite.unique_refs_cited}`,
    );

    // stageGrounding stores citation_block inside grounding_full.citation_check
    const cpG = makeBaseCheckpoint({ rounds: sampleRounds });
    const afterG = await stageGrounding(cpG, {
      llm: {} as OrchestratorTransports['llm'],
      db: {
        readVersesByRefs: async () => sampleKjv,
        readOriginalWords: async () => [],
        readLexiconWords: async () => [],
        readStrongCounts: async () => [],
      } as unknown as OrchestratorTransports['db'],
    });
    const storedBlock = (afterG.grounding_full?.citation_check as { citation_block?: string })?.citation_block || '';
    check(
      'P6d-6c (NEW-TS1-10): stageGrounding stores formatted citation_block in grounding_full.citation_check',
      storedBlock.includes('KJV CITATION CHECK (1611 KJV): 3 verse quote(s) checked'),
      `block_len=${storedBlock.length}`,
    );
  }

  // -------------------------------------------------------------------------
  // P6d-7: #1778 Blocking #1-#4 Dedicated Regression Checks on Real Run TS1 Artifacts
  // -------------------------------------------------------------------------
  {
    // Blocking #1: runParseJudgment() directly on plain-text Run TS1 judgments 1353, 1354, 1355
    const p1353 = runParseJudgment({ seat: 'qwen4max', raw_payload: run1J1353, rounds: run1Rounds }).summary;
    const p1354 = runParseJudgment({ seat: 'sol', raw_payload: run1J1354, rounds: run1Rounds }).summary;
    const p1355 = runParseJudgment({ seat: 'chatgpt', raw_payload: run1J1355, rounds: run1Rounds }).summary;
    check(
      'P6d-7a (#1778 Blocking #1): runParseJudgment extracts exact plain-text summaries on Run TS1 1353, 1354, 1355',
      p1353.verdict_tag === 'BROKEN' &&
        p1353.engine_result_word === 'UNDERDETERMINED' &&
        p1353.defense_standing === 'PROP-DEPENDENT' &&
        p1353.challenge_standing === 'PROP-DEPENDENT' &&
        p1353.conceded_links === 1 &&
        p1353.challenger_conceded_links === 3 &&
        p1353.keystone_status === 'BROKEN' &&
        p1354.verdict_tag === 'BROKEN' &&
        p1354.engine_result_word === 'UNDERDETERMINED' &&
        p1354.defense_standing === 'SELF-SUPPORTED' &&
        p1354.challenge_standing === 'SELF-SUPPORTED' &&
        p1354.conceded_links === 0 &&
        p1354.challenger_conceded_links === 5 &&
        p1354.keystone_status === 'BROKEN' &&
        p1355.verdict_tag === 'BROKEN' &&
        p1355.engine_result_word === 'UNDERDETERMINED' &&
        p1355.defense_standing === 'PROP-DEPENDENT' &&
        p1355.challenge_standing === 'COLLAPSED' &&
        p1355.conceded_links === 1 &&
        p1355.challenger_conceded_links === 5 &&
        p1355.keystone_status === 'BROKEN',
      `1353=(${p1353.verdict_tag},c=${p1353.conceded_links},cc=${p1353.challenger_conceded_links}) 1354=(${p1354.verdict_tag},c=${p1354.conceded_links},cc=${p1354.challenger_conceded_links}) 1355=(${p1355.verdict_tag},c=${p1355.conceded_links},cc=${p1355.challenger_conceded_links})`,
    );

    // Blocking #2a & #2b: real 1353 catches stale L121 RULING D5 vs C3, L111 RULING Premise 6 (challenger), and L18 K-G7 c=1 vs cc=3 as LIVE cure items (surviving Trim A)
    const a1353 = runDeterministicCureAudit(run1J1353, { rounds: run1Rounds });
    const live1353 = filterCurePromptItems(a1353.items, false).liveItems;
    const hasL121 = live1353.some(it => it.rule === 'K-SC' && String(it.link || '').includes('D5 vs C3'));
    const hasL111 = live1353.some(
      it => it.rule === 'K-SC' && String(it.link || '').toUpperCase().includes('CHALLENGER PREMISE 6'),
    );
    const hasKg7Drift = live1353.some(
      it => it.rule === 'K-G7' && String(it.link || '').toUpperCase().includes('CHALLENGER STANDING'),
    );
    check(
      'P6d-7b (#1778 Blocking #2a/#2b): Run TS1 1353 fires LIVE K-SC (L121 D5 vs C3 + L111 Premise 6) and LIVE K-G7 (c=1 vs cc=3), all surviving Trim A',
      hasL121 && hasL111 && hasKg7Drift,
      `L121=${hasL121} L111=${hasL111} KG7=${hasKg7Drift} live_count=${live1353.length}`,
    );

    // Blocking #3: ZERO K-V false positives on real Run TS1 1353, 1354 ("None is VOID"), and 1355 (and 0 false K-SC on 1354/1355)
    const a1354 = runDeterministicCureAudit(run1J1354, { rounds: run1Rounds });
    const a1355 = runDeterministicCureAudit(run1J1355, { rounds: run1Rounds });
    const kv1353 = a1353.items.filter(it => it.rule === 'K-V').length;
    const kv1354 = a1354.items.filter(it => it.rule === 'K-V').length;
    const kv1355 = a1355.items.filter(it => it.rule === 'K-V').length;
    const ksc1355 = a1355.items.filter(it => it.rule === 'K-SC').length;
    check(
      'P6d-7c (#1778 Blocking #3): ZERO K-V false positives across Run TS1 1353, 1354 ("None is VOID"), and 1355 (and 0 K-SC FP on 1355)',
      kv1353 === 0 && kv1354 === 0 && kv1355 === 0 && ksc1355 === 0,
      `kv=[${kv1353},${kv1354},${kv1355}] ksc1355=${ksc1355}`,
    );

    // Blocking #4 negative control: when Gate FAILS to cure E-REREAD pkgDLU, E-REREAD stays UNCURED
    const jFail = makeJudgeOutcome(
      'qwen4max',
      'RESULT: DEFENDER WINS -- Holds.\nCLAUSE: HELD-1 -- n=1 w=0 k=0\nDEFENSE STANDING: SELF-SUPPORTED -- L=1 c=0\nCONCEDED LINKS: 0\nCHALLENGE STANDING: SELF-SUPPORTED -- L=1 c=0\nCHALLENGER CONCEDED LINKS: 0',
      { framework_verdict: 'HELD', engine_result_word: 'DEFENDER WINS' },
    );
    const cpRrFail = makeBaseCheckpoint({
      rounds: WL_FOUR_LAYER_ROUNDS,
      verse_sheets: WL_FOUR_LAYER_VERSE_SHEETS,
      panel_judgments: [jFail],
      pending_sendback_results: [
        {
          seat: 'qwen4max',
          sb_items: [
            {
              sid: 'S1',
              rule: 'E-RES',
              line: 'RESULT: DEFENDER WINS -- Holds.',
              why: '(right: UNDERDETERMINED) clashes with broken keystone',
            },
          ],
          sb_reply: `SENDBACK: S1 || CHANGE TO: RESULT: CHALLENGER WINS -- Bad change. || ${WL_FOUR_LAYER_WHY}`,
          sb_messages: [],
          tail: '',
        },
      ],
    });
    cpRrFail.flags.reread_enabled = true;
    const afterRrFail = await stageRereadAndGate(cpRrFail, {
      db: {} as OrchestratorTransports['db'],
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          if (req.stage === 'PANEL_REREAD') {
            return {
              text: `ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- ${WL_FOUR_LAYER_WHY}`,
              prompt_tokens: 50,
              completion_tokens: 20,
            };
          }
          if (req.stage.includes('_OVERSIGHT')) {
            return {
              text: `OVERSIGHT: O1.1 -- APPROVE -- ${WL_FOUR_LAYER_WHY}`,
              prompt_tokens: 50,
              completion_tokens: 20,
            };
          }
          // Judge refuses with bare KEEP on non-KEEPable REREAD DISAGREE gate item -> UNCURED
          return {
            text: 'GATE: G1 || KEEP || Refusing to change.',
            prompt_tokens: 50,
            completion_tokens: 15,
          };
        },
      },
    });
    const rrFailRow = afterRrFail.enforcer_log.find(r => r.rule === 'E-REREAD');
    const gateFailRow = afterRrFail.enforcer_log.find(r => r.rule === 'E-GATE');
    check(
      'P6d-7d (#1778 Blocking #4 negative control): E-REREAD pkgDLU stays UNCURED when E-GATE fails to cure',
      rrFailRow?.cure_status === 'UNCURED' &&
        gateFailRow?.cure_status === 'UNCURED' &&
        afterRrFail.panel_judgments[0].drv_uncured > 0,
      `e_reread=${rrFailRow?.cure_status} e_gate=${gateFailRow?.cure_status} uncured=${afterRrFail.panel_judgments[0].drv_uncured}`,
    );
  }

  console.log(`\nPhase 6d (v${SERVICE_VERSION} Parity & Run TS1 Replay) Summary: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
