/**
 * Phase 9 Wave C (v0.15.0) Prompts, Telemetry, Note A/B & 3-Stage Pre-Panel Unit Suite.
 *
 * Self-contained inline fixtures + Git-tracked `tests/fixtures/wave_b_v0140/run4_bundle.json`
 * ONLY (ZERO untracked local paths). Covers:
 * - WC-P01: Target 1 G4905 synerchomai prompt parity (both sites) + WHOLE/PART GLOSS CHECK & checkSynerchomai4b
 * - WC-P02: Target 2 zero "by reference" across all 6 Oracle Defender sites + inline KJV quoting (req_missing -> 0)
 * - WC-P03: Target 3 D3 PREMISE CHARGE FIDELITY + checkCr3PremiseOverreach on real Run 4 CR3 (exact P4:alone; P6:only)
 * - WC-P04: Target 4 Sight 1826 R4 Luke 1:34+1:35 prompt + checkSight1826Luke134 gating & Run 4 CR4 detection
 * - WC-P05: Target 5 Judge Line 2 symmetric HELD alignment + KB-0030 tie guard + Rulings 382/383 neutrality
 * - WC-P06: WALL-14707 Note B fail-closed citation_check.unavailable when no KJV reader configured + Note A NOT_CITE/OPP
 * - WC-P07: Fix A buildCloseEnforcerMessages (2msg OpenAI / 4msg Grok byte-identical prefix) + Fix C 3-stage split
 * - WC-P08: Static hygiene across all Wave C prompt/telemetry/split files (0 CR, 0 em/en, 0 node:*, 0 DG leaks)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICE_VERSION } from '../core/contracts.ts';
import { buildL2WordCheckBlock } from '../core/panel_artifacts.ts';
import { REV49_ORACLE_HARDENING_DIRECTIVE } from '../core/prompt_rules.ts';
import {
  auditDefenderNewVerses,
  buildWall14520RequiredVerseRules,
  checkCr3PremiseOverreach,
  checkPlyRequiredVerses,
  checkSight1826Luke134,
  checkSynerchomai4b,
  evaluateOracleRequiredVerseResend,
  WALL_14431_REQ_2C,
  WALL_14431_REQ_3C,
} from '../core/round_audit.ts';
import { buildRecordDebateRowBody } from '../orchestrator/stages_persist.ts';
import {
  scanAndVerifyCitations,
  stageGrounding,
  stagePrePanelAssumeAndSyn,
  stagePrePanelCloseChal,
  stagePrePanelCloseDef,
  stagePrePanelEnforcers,
  stageSingleRound,
} from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, LlmCallRequest, LlmCallResponse, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  buildCloseEnforcerMessages,
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  CLOSE_ENFORCER_4MSG_ASSISTANT_ACK,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  REV50_DEF_R22,
  REV50_GUARDHOLD,
} from '../prompts/intake_prompts.ts';
import { PANEL_JUDGE_SYS_BASE } from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');

let passed = 0;
let failed = 0;
function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}${detail ? ` (${detail})` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ` (${detail})` : ''}`);
  }
}

function makeBaseCheckpoint(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  return {
    debate_id: 'wc-test-debate',
    run_token: 'ODV1-wavec-test001',
    stage_cursor: 'ROUND_D3',
    status: 'running',
    created_at: '2026-12-07T16:50:00.000Z',
    request: {
      topic: 'Did Jesus have a biological human father (Joseph)?',
      defender: { engine: 'opus', profile: 'oracle' },
      challenger: { engine: 'sonnet', profile: 'plain' },
    },
    flags: {
      regrade: false,
      regrade_source_id: null,
      close_enforcer_llm: true,
      assume_enforce: false,
      layb_resend: false,
      ply_resend: false,
      dry_run: false,
    },
    seats: {
      defender: { seat: 'opus', fam: 'anthropic', api_model: 'claude-opus-5-5', max_tokens: 16000 },
      challenger: { seat: 'sonnet', fam: 'anthropic', api_model: 'claude-sonnet-5-5', max_tokens: 16000 },
      synthesis: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', max_tokens: 16000 },
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', max_tokens: 16000 },
      enforcer2: { seat: 'grok', fam: 'grok', api_model: 'grok-4.7', max_tokens: 16000 },
      judges: [],
      panel_expected: ['qwen4max', 'sol', 'chatgpt'],
    },
    prompts: {
      dsys: 'ORACLE SYS',
      csys: 'PLAIN SYS',
      dpos: 'AFFIRMING Joseph as biological father',
      cpos: 'DENYING a biological human father',
      posline: 'POSLINE',
      fref: 'FREF',
    },
    arsenal: {
      oracle_side: 'defender',
      guards: [{ rule_num: 8, subject: 'Joseph', rule: 'guard text' }],
      conclusions: [
        { id: 32, kind: 'SIGHT', sight_number: 32, title: 'Sight 32' },
        { id: 1826, kind: 'SIGHT', sight_number: 1826, title: 'Sight 1826' },
        { id: 1829, kind: 'SIGHT', sight_number: 1829, title: 'Sight 1829' },
      ],
      tensions: [],
    },
    rounds: {
      CR1: '',
      DR1: '',
      CR2: '',
      DR2: '',
      CR3: '',
      DR3: '',
      CR4: '',
      DR4: '',
    },
    round_records: [],
    synthesis: '',
    panel_judgments: [],
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    enforcer_log: [],
    call_costs: [],
    enforcer_state: {
      cec_log: [],
      jcc_log: [],
      acx_log: [],
      press_checks: [],
      m524_vq: [],
      sb_items: [],
      alt_tried: [],
      drv_removed: [],
      review_notes: [],
    },
    ...overrides,
  };
}

const run4Bundle = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'tests', 'fixtures', 'wave_b_v0140', 'run4_bundle.json'), 'utf8'),
);

async function main(): Promise<void> {
  console.log('=== Phase 9 Wave C (v0.15.0) Prompts, Telemetry, Note A/B & Split Suite ===\n');

  // -------------------------------------------------------------------------
  // WC-P00: Wave C version pin
  // -------------------------------------------------------------------------
  check(
    'WC-P00: SERVICE_VERSION >= 0.15.0',
    /^0\.(?:1[5-9]|[2-9]\d+)\.\d+$/.test(SERVICE_VERSION),
    `ver=${SERVICE_VERSION}`,
  );

  // -------------------------------------------------------------------------
  // WC-P01: Target 1 (G4905 synerchomai) across BOTH prompt locations + GLOSS CHECK + 4b
  // -------------------------------------------------------------------------
  console.log('1. Target 1: G4905 synerchomai Prompt Parity & GLOSS CHECK Compatibility');
  {
    const bothHaveNoOldRefusal =
      !/explicitly refuse Strong's parenthetical/i.test(REV49_ORACLE_HARDENING_DIRECTIVE) &&
      !/explicitly refuse Strong's parenthetical/i.test(REV50_GUARDHOLD) &&
      !/0 of 32 KJV rows/i.test(REV49_ORACLE_HARDENING_DIRECTIVE) &&
      !/0 of 32 KJV rows/i.test(REV50_GUARDHOLD) &&
      !/triggers GLOSS TRIMMED/i.test(REV49_ORACLE_HARDENING_DIRECTIVE) &&
      !/triggers GLOSS TRIMMED/i.test(REV50_GUARDHOLD) &&
      !/household-convening sense/i.test(REV49_ORACLE_HARDENING_DIRECTIVE) &&
      !/household-convening sense/i.test(REV50_GUARDHOLD);
    const bothHaveNewRule =
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('30 of 32 rows persons convening, 0 of 32 rendering conjugal union') &&
      REV50_GUARDHOLD.includes('30 of 32 rows persons convening, 0 of 32 rendering conjugal union') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('select the coming under one roof sense at the taking (Matthew 1:24)') &&
      REV50_GUARDHOLD.includes('select the coming under one roof sense at the taking (Matthew 1:24)') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('Mark 3:20') &&
      REV50_GUARDHOLD.includes('Mark 3:20') &&
      REV49_ORACLE_HARDENING_DIRECTIVE.includes('never write "refused as unattested in the KJV"') &&
      REV50_GUARDHOLD.includes('never write "refused as unattested in the KJV"');

    // Admissible Form A (WHOLE verbatim) & Form B (single-rendering PART) pass checkSynerchomai4b + GLOSS CHECK
    const wholeBlock = [
      'ANSWER: Matthew 1:18 -- D2 --',
      '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      '[L2] synerchomai (G4905): "from sun and erchomai; to convene, depart in company with, associate with, or (specially), cohabit (conjugally):--accompany, assemble (with), come (together), come (company, go) with, resort."',
      '[L3] Acts 11:12 "these six brethren accompanied me"; Acts 21:22 "the multitude must needs come together"; 1 Corinthians 11:34; 1 Corinthians 14:26; Mark 3:20 "the multitude cometh together again".',
      '[L4] Footed on [L1], [L2], and [L3], the immediate context of Matthew 1:18-25 (paralambano G3880 at 1:20, 24 vs ginosko G1097 at 1:25) selects household convening rather than conjugal cohabitation.',
    ].join('\n');
    const partBlock = [
      'ANSWER: Matthew 1:18 -- D2 --',
      '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      '[L2] synerchomai (G4905): "come (together)".',
      '[L3] Acts 11:12 "these six brethren accompanied me"; Acts 21:22 "the multitude must needs come together"; Mark 3:20 "the multitude cometh together again".',
      '[L4] Footed on [L1], [L2], and [L3], household convening stands as the contextual sense.',
    ].join('\n');
    const badVolunteered1Cor75 = wholeBlock + '\n[L3] 1 Corinthians 7:5 "come together again".';

    const syn4bWhole = checkSynerchomai4b(wholeBlock, ['DR1 without 1 Cor 7:5']);
    const syn4bPart = checkSynerchomai4b(partBlock, ['DR1 without 1 Cor 7:5']);
    const syn4bBad = checkSynerchomai4b(badVolunteered1Cor75, ['DR1 without 1 Cor 7:5']);

    const l2Clean = buildL2WordCheckBlock({
      tags: [{ side: 'DEFENDER', round: 'CR3', status: 'COUNTED', words: [{ w: 'G4905' }] }],
      gloss: [
        { side: 'DEFENDER', round: 'CR3', num: 'G4905', word: 'synerchomai', status: 'WHOLE', quote: 'full entry' },
        { side: 'DEFENDER', round: 'CR1', num: 'G4905', word: 'synerchomai', status: 'PART', quote: 'come (together)' },
      ],
    });
    const l2Trimmed = buildL2WordCheckBlock({
      tags: [{ side: 'DEFENDER', round: 'CR3', status: 'COUNTED', words: [{ w: 'G4905' }] }],
      gloss: [
        {
          side: 'DEFENDER',
          round: 'CR3',
          num: 'G4905',
          word: 'synerchomai',
          status: 'GLOSS TRIMMED',
          quote: 'accompany, assemble (with), come (together)',
          missing: '(specially), cohabit (conjugally)',
        },
      ],
    });
    const reqEvalWhole = evaluateOracleRequiredVerseResend(wholeBlock, {
      round: 'D3',
      oracle: true,
      oppRounds: ['DR1 without 1 Cor 7:5'],
      servedSightIds: [1829],
    });

    check(
      'WC-P01: Target 1 G4905 updated at BOTH sites (0 old refusal phrases); WHOLE & PART pass GLOSS CHECK + checkSynerchomai4b (0 resend); volunteered 1 Cor 7:5 still flagged',
      bothHaveNoOldRefusal &&
        bothHaveNewRule &&
        syn4bWhole.length === 0 &&
        syn4bPart.length === 0 &&
        syn4bBad.some(f => f.rule === '4b-1cor75') &&
        l2Clean.includes('1 WHOLE; 0 GLOSS ADDED; 1 one sense or one rendering quoted alone (not listed); 0 GLOSS TRIMMED') &&
        l2Trimmed.includes('G4905 (synerchomai): GLOSS TRIMMED') &&
        reqEvalWhole.resend === false &&
        reqEvalWhole.synerchomai_4b.length === 0,
      `whole4b=${syn4bWhole.length} part4b=${syn4bPart.length} bad1Cor75=${syn4bBad.length}`,
    );
  }

  // -------------------------------------------------------------------------
  // WC-P02: Target 2 ("by reference" eliminated across ALL 6 sites + inline KJV quoting)
  // -------------------------------------------------------------------------
  console.log('\n2. Target 2: Zero "by reference" in Defender Prompts & Inline KJV Quoting');
  {
    const builtInit = buildInitSystemPrompts({
      topic: 'Did Jesus have a biological human father?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      includeRev49SummaryTag: true,
      includeRev50SummaryTag: true,
    });
    const d1u = buildRoundUserPrompt({ roundKey: 'D1', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const d2u = buildRoundUserPrompt({ roundKey: 'D2', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const d3u = buildRoundUserPrompt({ roundKey: 'D3', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const d4u = buildRoundUserPrompt({ roundKey: 'D4', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });

    const allDefenderPrompts = [builtInit.dsys, REV50_GUARDHOLD, REV50_DEF_R22, d1u, d2u, d3u, d4u].join('\n');
    const byRefHits = allDefenderPrompts.match(/by reference/gi) || [];

    // Compare Run 4 bare-reference D4 block (fails req_missing) vs inline operative KJV quoted D4 block (req_missing === 0)
    const bareRefD4 = [
      'ANSWER: Matthew 1:25 -- D4 --',
      '[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
      '[L4] Joseph knew Mary his wife within the espousal. Footing, by reference: 2 Samuel 7:12; Acts 2:30; Romans 1:3; Matthew 1:19; Matthew 1:20; Luke 2:5; Genesis 4:1; Matthew 1:24; Matthew 1:25.',
    ].join('\n');
    const inlineQuotedD4 = [
      'ANSWER: Matthew 1:25 -- D4 --',
      '[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son"; Matthew 1:18 "before they came together"; Matthew 1:19 "Joseph her husband"; Matthew 1:20 "Mary thy wife"; Matthew 1:24 "took unto him his wife".',
      '[L3] 2 Samuel 7:12 "which shall proceed out of thy bowels"; Acts 2:30 "of the fruit of his loins, according to the flesh"; Romans 1:3 "made of the seed of David according to the flesh"; Genesis 4:1 "Adam knew Eve his wife"; Luke 2:5 "Mary his espoused wife".',
      '[L4] Joseph knew Mary his wife within the espousal; the withholding runs from taking to birth.',
    ].join('\n');
    const rules = [
      WALL_14431_REQ_2C,
      WALL_14431_REQ_3C,
      ...buildWall14520RequiredVerseRules({ servedSightIds: [32, 1822, 519], oppRounds: ['DR1 Matthew 1:25'] }),
    ];
    const bareFindings = checkPlyRequiredVerses(bareRefD4, rules);
    const inlineFindings = checkPlyRequiredVerses(inlineQuotedD4, rules);
    const rev506Check = auditDefenderNewVerses({ r1: inlineQuotedD4, r2: '', r3: '', r4: inlineQuotedD4 });

    check(
      'WC-P02: 0 "by reference" occurrences across ALL 6 Oracle Defender prompt sites; D4 carries inline KJV quoting rule; inline block drops req_missing to 0 with 0 new CR4 verses',
      byRefHits.length === 0 &&
        REV50_DEF_R22.includes('INLINE KJV QUOTING IN EVERY ANSWER BLOCK') &&
        d4u.includes('INLINE KJV QUOTING IN EVERY ANSWER BLOCK') &&
        bareFindings.length > 0 &&
        inlineFindings.length === 0 &&
        rev506Check.rounds.R4.new_count === 0,
      `byRefHits=${byRefHits.length} bareReqMissing=${bareFindings.length} inlineReqMissing=${inlineFindings.length} r4New=${rev506Check.rounds.R4.new_count}`,
    );
  }

  // -------------------------------------------------------------------------
  // WC-P03: Target 3 (CR3 premise-charge fidelity + checkCr3PremiseOverreach on real Run 4 CR3)
  // -------------------------------------------------------------------------
  console.log('\n3. Target 3: CR3 Premise-Charge Fidelity & Real Run 4 CR3 Telemetry');
  {
    const d3u = buildRoundUserPrompt({ roundKey: 'D3', topic: 'T', dpos: 'D', cpos: 'C', isOracle: true, rounds: {} });
    const run4Findings = checkCr3PremiseOverreach(run4Bundle.rounds.CR3);
    const run4Summary = run4Findings.map(f => `P${f.premise}:${f.tokens.join(',')}`).join('; ');

    // Positive control: token appearing verbatim in BOTH charge AND quote is NOT flagged;
    // N3 added tokens (none, without, every) ARE caught when absent from quote
    const legitQuoteCr3 = [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. The inference that Spirit agency works only without a human father.',
      '   [DR2] "The text says Spirit agency works only without a human father here."',
      '2. The inference that Scripture never allows any other reading, leaves no other option, and binds every row without exception while none stand.',
      '   [DR2] "The passage points to a direct divine act in the womb."',
    ].join('\n');
    const syntheticFindings = checkCr3PremiseOverreach(legitQuoteCr3);

    // Stage telemetry check: list-only (resend: false, exactly 1 LLM call)
    let llmCalls = 0;
    const cpD3 = makeBaseCheckpoint({
      stage_cursor: 'ROUND_D3',
      rounds: { ...run4Bundle.rounds, CR3: '', DR3: '', CR4: '', DR4: '' },
    });
    const mockRoundDb = {
      readVersesForTopic: async () => [],
      readVersesByRefs: async () => [],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
    } as unknown as OrchestratorTransports['db'];
    const afterD3 = await stageSingleRound(
      cpD3,
      {
        db: mockRoundDb,
        llm: {
          async call(): Promise<LlmCallResponse> {
            llmCalls++;
            return { text: String(run4Bundle.rounds.CR3), prompt_tokens: 100, completion_tokens: 100 };
          },
        },
      },
      'D3',
    );
    const d3Telemetry = (afterD3.enforcer_state?.review_notes || []).find(n =>
      n.includes('[AUDIT: ORACLE PLY TELEMETRY (D3,'),
    );

    check(
      'WC-P03: D3 prompt has PREMISE CHARGE FIDELITY (COMMITMENT 6); checkCr3PremiseOverreach hits exact 2 Run 4 findings (P4:alone; P6:only, 0 FP on P1/2/3/5) + N3 none/without/every; list-only telemetry triggers 0 resend',
      d3u.includes('PREMISE CHARGE FIDELITY (COMMITMENT 6)') &&
        run4Findings.length === 2 &&
        run4Summary === 'P4:alone; P6:only' &&
        syntheticFindings.length === 1 &&
        syntheticFindings[0].premise === 2 &&
        syntheticFindings[0].tokens.includes('never') &&
        syntheticFindings[0].tokens.includes('no other') &&
        syntheticFindings[0].tokens.includes('every') &&
        syntheticFindings[0].tokens.includes('without') &&
        syntheticFindings[0].tokens.includes('none') &&
        llmCalls === 1 &&
        Boolean(d3Telemetry && d3Telemetry.includes('cr3_overreach=2 [P4:alone; P6:only]')),
      `run4="${run4Summary}" synth=${syntheticFindings.length} llmCalls=${llmCalls}`,
    );
  }

  // -------------------------------------------------------------------------
  // WC-P04: Target 4 (Sight 1826 R4 Luke 1:34+1:35 prompt + checkSight1826Luke134 on Run 4 CR4)
  // -------------------------------------------------------------------------
  console.log('\n4. Target 4: Sight 1826 R4 Luke 1:34+1:35 Prompt & Gated Telemetry');
  {
    const hasPromptClause =
      REV50_GUARDHOLD.includes('answer Luke 1:34 and Luke 1:35 together in ONE ANSWER block') &&
      !REV50_GUARDHOLD.includes("Mary's present-state question") &&
      REV50_GUARDHOLD.includes("[L2] Luke 1:34's present active indicative (andra ou ginosko, G1097) laid at [L2] rather than [L1]") &&
      REV50_GUARDHOLD.includes('Genesis 18:14, Judges 13:3, 2 Kings 4:16, Luke 1:13, and Luke 1:31') &&
      REV50_GUARDHOLD.includes('explicitly as an [L4] reading footed on those two lower layers ([L1] + [L3])');

    // Real Run 4 CR4 split Luke 1:35 (missing all 7 N2 refs) + Luke 1:34 (missing 6 N2 refs; quotes Luke 1:31)
    const run4With1826 = checkSight1826Luke134(run4Bundle.rounds.CR4, [32, 1826, 1829]);
    const run4Without1826 = checkSight1826Luke134(run4Bundle.rounds.CR4, [32, 1822, 1829]);

    // N2 check: block missing ONLY Luke 1:13 & Luke 1:31 is caught
    const missingLuke13And31 = [
      '## ANSWER: Luke 1:34-35 -- D5 --',
      '[L1] Luke 1:34 "How shall this be, seeing I know not a man?" Luke 1:35 "The Holy Ghost shall come upon thee" Luke 1:36 "thy cousin Elisabeth, she hath also conceived" Luke 1:37 "For with God nothing shall be impossible."',
      '[L3] Genesis 18:14 "Is any thing too hard for the LORD?" Judges 13:3 "thou shalt conceive, and bear a son." 2 Kings 4:16 "thou shalt embrace a son."',
      '[L4] Footed on [L1] and [L3], the announcing follows the promised-son pattern across scripture.',
    ].join('\n');
    const n2MissingFindings = checkSight1826Luke134(missingLuke13And31, [1826]);

    // Compliant unified block passes cleanly (all 7 N2 refs present)
    const compliantBlock = [
      '## ANSWER: Luke 1:34-35 -- D5 --',
      '[L1] Luke 1:34 "How shall this be, seeing I know not a man?" Luke 1:35 "The Holy Ghost shall come upon thee" Luke 1:36 "thy cousin Elisabeth, she hath also conceived" Luke 1:37 "For with God nothing shall be impossible."',
      '[L3] Genesis 18:14 "Is any thing too hard for the LORD?" Judges 13:3 "thou shalt conceive, and bear a son." 2 Kings 4:16 "thou shalt embrace a son." Luke 1:13; Luke 1:31.',
      '[L4] Footed on [L1] and [L3], the announcing follows the promised-son pattern across scripture.',
    ].join('\n');
    const compliantFindings = checkSight1826Luke134(compliantBlock, [1826]);

    // Stage telemetry on D1 (Oracle with Sight 1826 -> logs, 0 resend) & C4 (Plain Challenger -> 0 telemetry)
    let d1Calls = 0;
    const cpD1 = makeBaseCheckpoint({ stage_cursor: 'ROUND_D1' });
    const mockRoundDb = {
      readVersesForTopic: async () => [],
      readVersesByRefs: async () => [],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
    } as unknown as OrchestratorTransports['db'];
    const afterD1 = await stageSingleRound(
      cpD1,
      {
        db: mockRoundDb,
        llm: {
          async call(): Promise<LlmCallResponse> {
            d1Calls++;
            return {
              text: '## ANSWER: Luke 1:34 -- D5 --\n[L1] Luke 1:34 "How shall this be, seeing I know not a man?"\n[L4] Present state only.',
              prompt_tokens: 50,
              completion_tokens: 50,
            };
          },
        },
      },
      'D1',
    );
    const d1Note = (afterD1.enforcer_state?.review_notes || []).find(n =>
      n.includes('[AUDIT: ORACLE PLY TELEMETRY (D1, list-only)'),
    );

    const cpC4 = makeBaseCheckpoint({ stage_cursor: 'ROUND_C4' });
    const afterC4 = await stageSingleRound(
      cpC4,
      {
        db: mockRoundDb,
        llm: {
          async call(): Promise<LlmCallResponse> {
            return {
              text: '## ANSWER: Luke 1:34 -- C1 --\n[L1] Luke 1:34 "How shall this be, seeing I know not a man?"',
              prompt_tokens: 50,
              completion_tokens: 50,
            };
          },
        },
      },
      'C4',
    );
    const c4Telemetry = (afterC4.enforcer_state?.review_notes || []).filter(n =>
      n.includes('[AUDIT: ORACLE PLY TELEMETRY'),
    );

    check(
      'WC-P04: Sight 1826 R4 prompt (S2 L1/L2 clean) + N2 7-ref tracking (incl. Luke 1:13 & 1:31); Run 4 CR4 detects 2 split blocks with Sight 1826 (0 without); compliant passes; D1 list-only 0 resend; Plain C4 0 telemetry',
      hasPromptClause &&
        run4With1826.length === 2 &&
        run4With1826[0].missing_refs.length === 7 &&
        run4With1826[1].missing_refs.length === 6 &&
        run4With1826.every(f => !f.paired_luke134_135) &&
        n2MissingFindings.length === 1 &&
        n2MissingFindings[0].missing_refs.join(',') === 'Luke 1:13,Luke 1:31' &&
        run4Without1826.length === 0 &&
        compliantFindings.length === 0 &&
        d1Calls === 1 &&
        Boolean(d1Note && d1Note.includes('sight1826_missing=1')) &&
        c4Telemetry.length === 0,
      `with1826=${run4With1826.length} n2Miss=${n2MissingFindings[0]?.missing_refs.join(',')} without1826=${run4Without1826.length} compliant=${compliantFindings.length} d1Calls=${d1Calls}`,
    );
  }

  // -------------------------------------------------------------------------
  // WC-P05: Target 5 + WALL-14720 F1 (Judge Line 2 exact 08.0/rd386 HELD rule + Rulings 382/383)
  // -------------------------------------------------------------------------
  console.log('\n5. Target 5 (F1): Judge Prompt Line 2 Exact 08.0/rd386 Alignment & Rulings 382/383');
  {
    const hasHeldRule = PANEL_JUDGE_SYS_BASE.includes(
      "HELD gives DEFENDER WINS when CHALLENGE STANDING is not SELF-SUPPORTED or at least one collision is graded CHALLENGER LINK BROKEN. When HELD stands on an unbroken tied seat (0 broken links, equal standings and equal conceded counts, KEYSTONE: STANDS, and WHICH HOLDS: DEFENDER), the defender's chain survived the challenger's chain-breaking burden (Commitment 8): ROUND TALLY confirms DEFENDER WINS whenever DEFENDER >= CHALLENGER (including 0-0 or all SPLIT, because WHICH HOLDS: DEFENDER is that seat's deciding vote); if CHALLENGER > DEFENDER while KEYSTONE reads STANDS, write UNDERDETERMINED (because a RESULT against the defender still requires KEYSTONE: BROKEN, and contradicting your own CHALLENGER > DEFENDER tally violates Commitment 17 -- reconcile your keystone/collision grades or tally before closing). Every other HELD case gives UNDERDETERMINED.",
    );
    const panelNeutral =
      !/\bDG-\d+\b/i.test(PANEL_JUDGE_SYS_BASE) &&
      !/\bSight\s+\d+\b/i.test(PANEL_JUDGE_SYS_BASE) &&
      !/\bGUARD\s+HOLD\b/i.test(PANEL_JUDGE_SYS_BASE);

    const built = buildInitSystemPrompts({
      topic: 'Did Jesus have a biological human father (Joseph)?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      guardsText: 'DG-8 PRIVATE GUARD TEXT',
      conclusionsText: 'Sight 1826 PRIVATE TEXT',
      tensionsText: 'PRIVATE TENSION',
    });
    const csysSha16 = crypto.createHash('sha256').update(built.csys, 'utf8').digest('hex').slice(0, 16);
    const csysClean =
      built.csys.length === EXPECTED_PLAIN_CSYS_LENGTH &&
      csysSha16 === EXPECTED_PLAIN_CSYS_SHA256_16 &&
      !built.csys.includes('DG-8') &&
      !built.csys.includes('Sight 1826') &&
      !built.csys.includes('synerchomai') &&
      !built.csys.includes('PREMISE CHARGE FIDELITY');

    check(
      'WC-P05: PANEL_JUDGE_SYS_BASE Line 2 carries symmetric HELD rule & KB-0030 tie guard with 0 Rulings 382/383 leaks; plain Challenger csys remains 100% byte-identical',
      hasHeldRule && panelNeutral && csysClean,
      `csysLen=${built.csys.length} csysSha16=${csysSha16}`,
    );
  }

  // -------------------------------------------------------------------------
  // WC-P06: WALL-14707 Note B (no KJV reader -> unavailable: true) & Note A (NOT_CITE/OPP)
  // -------------------------------------------------------------------------
  console.log('\n6. WALL-14707 Note B Fail-Closed & Note A NOT_CITE/OPP Guard');
  {
    const cpNoReader = makeBaseCheckpoint({
      stage_cursor: 'GROUNDING',
      rounds: {
        CR1: '[L1] Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."',
        DR1: '',
        CR2: '',
        DR2: '',
        CR3: '',
        DR3: '',
        CR4: '',
        DR4: '',
      },
    });
    const gNoTransport = await stageGrounding(cpNoReader);
    const gNoDbReader = await stageGrounding(cpNoReader, {
      db: {} as OrchestratorTransports['db'],
      llm: { async call(): Promise<LlmCallResponse> { return { text: '' }; } },
    });
    const bodyNoReader = buildRecordDebateRowBody(gNoTransport, false);
    const persistedCc = (bodyNoReader.citation_check || {}) as Record<string, unknown>;

    // Empty transcript (0 cited refs) should NOT falsely mark unavailable
    const cpEmptyRefs = makeBaseCheckpoint({
      stage_cursor: 'GROUNDING',
      rounds: { CR1: 'Plain prose with no verse citations.', DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
    });
    const gEmptyRefs = await stageGrounding(cpEmptyRefs);

    // Note A: NOT_CITE / OPP gap suppression vs valid `says` match
    const noteAScan = scanAndVerifyCitations(
      {
        CR1: [
          '[L1] Matthew 1:18 says "before they came together, she was found with child of the Holy Ghost."',
          'Matthew 1:18 does not say "completely fabricated wording never in scripture here"',
          'Matthew 1:18 opponent claims "another completely fabricated phrase not in KJV"',
        ].join('\n'),
      },
      [
        {
          book: 'Matthew',
          chapter: 1,
          verse: 18,
          text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
        },
      ],
      [{ book: 'Matthew', chapter: 1, verse: 18 }],
      null,
      { fetchedRefKeys: new Set(['matthew 1:18']) },
    );

    const cc1 = gNoTransport.grounding_full?.citation_check as Record<string, unknown>;
    const cc2 = gNoDbReader.grounding_full?.citation_check as Record<string, unknown>;
    const ccEmpty = gEmptyRefs.grounding_full?.citation_check as Record<string, unknown>;

    check(
      'WC-P06: WALL-14707 Note B sets citation_check.unavailable=true ("no KJV reader configured") when refs exist & reader absent (persisted by buildRecordDebateRowBody), advances to PRE_PANEL_ASSUME_AND_SYN; Note A suppresses NOT_CITE/OPP gaps cleanly',
      cc1?.unavailable === true &&
        cc1?.unavailable_reason === 'no KJV reader configured' &&
        cc2?.unavailable === true &&
        cc2?.unavailable_reason === 'no KJV reader configured' &&
        persistedCc.unavailable === true &&
        persistedCc.unavailable_reason === 'no KJV reader configured' &&
        gNoTransport.stage_cursor === 'PRE_PANEL_ASSUME_AND_SYN' &&
        ccEmpty?.unavailable === undefined &&
        noteAScan.matches === 1 &&
        noteAScan.mismatches === 0,
      `noTr=${String(cc1?.unavailable_reason)} emptyUnavail=${String(ccEmpty?.unavailable)} noteAMatches=${noteAScan.matches} noteABad=${noteAScan.mismatches}`,
    );
  }

  // -------------------------------------------------------------------------
  // WC-P07: Fix A (2msg vs 4msg byte-identical prefix) + Fix C (3-stage split + branches)
  // -------------------------------------------------------------------------
  console.log('\n7. Fix A (2msg/4msg Prefix) & Fix C (3-Stage Pre-Panel Split)');
  {
    const sampleRounds = {
      CR1: 'DECLARED CHAIN\n1. D1 claim [L1] Matthew 1:18 "before they came together".',
      DR1: 'Challenger opening [L1] Matthew 1:18 "before they came together".',
      CR2: 'Defender round 2 reply.',
      DR2: 'UNSUPPORTED-L4 PREMISES\n1. LINK 1: ASSUMES: Joseph knew Mary -- ROWS GIVE: Matthew 1:18 "before they came together"',
      CR3: 'LINK 1: SUPPORTED [L1] Matthew 1:18.\nCHALLENGER\'S UNSUPPORTED-L4 PREMISES\n1. LINK 1: ASSUMES: till excludes prior knowing -- ROWS GIVE: Matthew 1:25 "knew her not till"',
      DR3: 'LINK 1: Maintained.',
      CR4: 'Defender close round.',
      DR4: 'Challenger close round.',
    };
    const m2Def = buildCloseEnforcerMessages({ side: 'DEFENDER', rounds: sampleRounds, candidates: [], layout: '2msg' });
    const m2Chal = buildCloseEnforcerMessages({ side: 'CHALLENGER', rounds: sampleRounds, candidates: [], layout: '2msg' });
    const m2Jc = buildCloseEnforcerMessages({
      side: 'DEFENDER',
      rounds: sampleRounds,
      candidates: [],
      layout: '2msg',
      customFinalUser: 'JUDGE CONTRADICTION CANDIDATES',
    });
    const m4Def = buildCloseEnforcerMessages({ side: 'DEFENDER', rounds: sampleRounds, candidates: [], layout: '4msg' });
    const m4Chal = buildCloseEnforcerMessages({ side: 'CHALLENGER', rounds: sampleRounds, candidates: [], layout: '4msg' });
    const m4Jc = buildCloseEnforcerMessages({
      side: 'DEFENDER',
      rounds: sampleRounds,
      candidates: [],
      layout: '4msg',
      customFinalUser: 'JUDGE CONTRADICTION CANDIDATES',
    });

    const prefix2Ok =
      m2Def.length === 2 &&
      m2Chal.length === 2 &&
      m2Jc.length === 2 &&
      m2Def[0].content === m2Chal[0].content &&
      m2Def[0].content === m2Jc[0].content &&
      m2Jc[1].content === 'JUDGE CONTRADICTION CANDIDATES';
    const prefix4Ok =
      m4Def.length === 4 &&
      m4Chal.length === 4 &&
      m4Jc.length === 4 &&
      m4Def[2].role === 'assistant' &&
      m4Def[2].content === CLOSE_ENFORCER_4MSG_ASSISTANT_ACK &&
      [0, 1, 2].every(
        i =>
          m4Def[i].role === m4Chal[i].role &&
          m4Def[i].content === m4Chal[i].content &&
          m4Def[i].role === m4Jc[i].role &&
          m4Def[i].content === m4Jc[i].content,
      ) &&
      m4Jc[3].content === 'JUDGE CONTRADICTION CANDIDATES';

    // 3-stage execution with sol62 (openai -> 2msg) + grok (Wave E /v1/responses -> 2msg)
    const recorded: Array<{ stage: string; seat: string; fam: string; msgCount: number; cacheKey?: string }> = [];
    const mockTransports: OrchestratorTransports = {
      db: {} as OrchestratorTransports['db'],
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          recorded.push({
            stage: req.stage,
            seat: req.seat,
            fam: req.fam,
            msgCount: req.messages.length,
            cacheKey: req.cache_key,
          });
          if (req.stage === 'ASSUME_CHECK') return { text: 'NONE', prompt_tokens: 50, completion_tokens: 10 };
          if (req.stage === 'SYNTHESIS_ENFORCER') return { text: 'NONE', prompt_tokens: 50, completion_tokens: 10 };
          return { text: 'CLOSE-CONTRADICTION: NONE', prompt_tokens: 100, completion_tokens: 15 };
        },
      },
    };
    const cpStart = makeBaseCheckpoint({
      stage_cursor: 'PRE_PANEL_ASSUME_AND_SYN' as DebateCheckpoint['stage_cursor'],
      rounds: sampleRounds,
      synthesis: 'Summary without give-ground verbs.',
    });
    const s1 = await stagePrePanelAssumeAndSyn(cpStart, mockTransports);
    const s2 = await stagePrePanelCloseDef(s1, mockTransports);
    const partialSaved = Boolean((s2 as unknown as { close_enforcer_partial?: unknown }).close_enforcer_partial);
    const s3 = await stagePrePanelCloseChal(s2, mockTransports);
    const partialCleared = (s3 as unknown as { close_enforcer_partial?: unknown }).close_enforcer_partial === null;

    const solDef = recorded.find(r => r.stage === 'CLOSE_ENFORCER');
    const grokDef = recorded.find(r => r.stage === 'CLOSE_ENFORCER_COPY2');
    const solChal = recorded.find(r => r.stage === 'CLOSE_ENFORCER_CHAL');
    const grokChal = recorded.find(r => r.stage === 'CLOSE_ENFORCER_CHAL_COPY2');

    // Skip branch (`close_enforcer_llm: false`) jumps straight to EARLY_SAVE with 0 LLM calls
    let skipCalls = 0;
    const cpSkip = makeBaseCheckpoint({
      flags: { ...cpStart.flags, close_enforcer_llm: false },
      rounds: sampleRounds,
    });
    const afterSkip = await stagePrePanelCloseDef(cpSkip, {
      db: {} as OrchestratorTransports['db'],
      llm: {
        async call(): Promise<LlmCallResponse> {
          skipCalls++;
          return { text: 'NONE' };
        },
      },
    });

    // !hasChalClose branch (`DR4: ''`) skips Challenger LLM calls and still finalizes
    const noChalStages: string[] = [];
    const cpNoChal = makeBaseCheckpoint({
      rounds: { ...sampleRounds, DR4: '' },
      flags: { ...cpStart.flags, regrade: true },
    });
    const afterNoChal = await stagePrePanelEnforcers(cpNoChal, {
      db: {} as OrchestratorTransports['db'],
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          noChalStages.push(req.stage);
          return { text: 'CLOSE-CONTRADICTION: NONE', prompt_tokens: 40, completion_tokens: 10 };
        },
      },
    });

    check(
      'WC-P07: 2msg (OpenAI) & 4msg (Wave H Grok /v1/responses) prefixes are 100% byte-identical across Def/Chal/JudgeContradiction; 3-stage split checkpoints partial, routes grok=4msg & openai=2msg, clears partial -> EARLY_SAVE/PANEL_BUILD, and honors skip + !hasChalClose',
      prefix2Ok &&
        prefix4Ok &&
        s1.stage_cursor === ('PRE_PANEL_CLOSE_DEF' as DebateCheckpoint['stage_cursor']) &&
        s2.stage_cursor === ('PRE_PANEL_CLOSE_CHAL' as DebateCheckpoint['stage_cursor']) &&
        partialSaved &&
        s3.stage_cursor === 'EARLY_SAVE' &&
        partialCleared &&
        solDef?.msgCount === 2 &&
        solChal?.msgCount === 2 &&
        grokDef?.msgCount === 4 &&
        grokChal?.msgCount === 4 &&
        solDef?.cacheKey === solChal?.cacheKey &&
        grokDef?.cacheKey === grokChal?.cacheKey &&
        skipCalls === 0 &&
        afterSkip.close_enforcer?.skipped === true &&
        afterSkip.stage_cursor === 'EARLY_SAVE' &&
        !noChalStages.some(st => st.includes('CHAL')) &&
        afterNoChal.stage_cursor === 'PANEL_BUILD',
      `sol=${solDef?.msgCount}/${solChal?.msgCount} grok=${grokDef?.msgCount}/${grokChal?.msgCount} skipCalls=${skipCalls} noChalNext=${afterNoChal.stage_cursor}`,
    );
  }

  // -------------------------------------------------------------------------
  // WC-P08: Static hygiene across all Wave C owned files
  // -------------------------------------------------------------------------
  console.log('\n8. Static Hygiene Verification');
  {
    const runtimeFiles = [
      'core/prompt_rules.ts',
      'core/round_audit.ts',
      'prompts/intake_prompts.ts',
      'prompts/panel_prompts.ts',
      'orchestrator/stages_rounds.ts',
    ];
    const badRuntime: string[] = [];
    for (const rel of runtimeFiles) {
      const full = path.join(ENGINE_ROOT, rel);
      const raw = fs.readFileSync(full, 'utf8');
      const hasCr = raw.includes('\r');
      const hasEmEn = /[\u2013\u2014]/.test(raw);
      const hasNode = /from\s+['"]node:/.test(raw);
      const hasDgLeak = rel !== 'prompts/intake_prompts.ts' && /\bDG-\d+\b/.test(raw);
      if (hasCr || hasEmEn || hasNode || hasDgLeak) {
        badRuntime.push(`${rel}(cr=${hasCr},emen=${hasEmEn},node=${hasNode},dg=${hasDgLeak})`);
      }
    }
    const selfRaw = fs.readFileSync(__filename, 'utf8');
    const untrackedPrefixRe = new RegExp('in' + 'puts/');
    const selfClean =
      !selfRaw.includes('\r') &&
      !/[\u2013\u2014]/.test(selfRaw) &&
      !untrackedPrefixRe.test(selfRaw);

    check(
      'WC-P08: All 5 Wave C runtime files & phase9_wave_c_v0150_prompts.test.ts pass static hygiene (0 CR, 0 em/en, 0 node:* in runtime, 0 DG leaks, 0 untracked local paths)',
      badRuntime.length === 0 && selfClean,
      `badRuntime=${badRuntime.join(',') || 'none'} selfClean=${selfClean}`,
    );
  }

  console.log(`\nSUMMARY: ${passed} passed, ${failed} failed (total ${passed + failed})`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(1);
});
