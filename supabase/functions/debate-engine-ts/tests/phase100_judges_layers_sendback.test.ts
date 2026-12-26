/**
 * Phase 100 (`judges-layers-sendback-review`, `WALL-17360 #5(b)-(d)`, `WALL-17364 #2`, `WALL-17368 #1`):
 * Unit & pipeline tests for the Judges' Half of the Layers Rule (Place 1 `240c`) +
 * Dedicated Checkpointed Single Per-ID Send-Back (`PANEL_LAYERS_SENDBACK`).
 */
import assert from 'node:assert/strict';
import { withKeystoneList } from './keystone_list_fixture.ts';
import crypto from 'node:crypto';
import test from 'node:test';

import {
  applyJudgeLayersSendBackReply,
  deriveSeatOutcome,
  extractCanonicalChecklist,
  findJudgeDecisionsMissingLayers,
  hasValidLayerLinks,
  parseJudgeLedgerJson,
  renderLedgerMarkdown,
  resolveJudgesLayersRuleConfig,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  buildJudgeLayersSendBackPrompt,
  buildPhase2JudgeCall2UserPrompt,
  buildVerdictLedgerJudgeMessages,
  JUDGES_LAYERS_RULE_240,
} from '../prompts/panel_prompts.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import {
  buildWaveBjKjvCheckFn,
  DEFAULT_PANEL_MAX_TOKENS,
  parseAndValidateWaveBjPass1,
  runWaveBjStep2RetryInFreshStep,
  stageAltCure,
  stagePanelCuring,
  stagePanelLayersSendBack,
} from '../orchestrator/stages_panel.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import { olderSignedWords } from './older_signed_words.ts';

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: [
    '### DECLARED CHAIN',
    '1. Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."',
    '2. Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L2] synerchomai (G4905); sperma (G4690).',
    '[L3] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
    '[L3] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    '[L3] Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
    '[L3] Numbers 1:2 "Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers"',
    '[L4] Joseph is the named Davidic father.',
  ].join('\n'),
  DR1: [
    '### DECLARED CHAIN',
    '1. Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    '[L3] Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."',
    '[L4] Mary conceived without a man.',
  ].join('\n'),
  CR2: 'Defender rebuttal engaging Luke 1:34 and Matthew 1:25.',
  DR2: [
    'Challenger rebuttal pressing Matthew 1:18 and Luke 1:34.',
    'UNSUPPORTED-L4 PREMISES:',
    '1. LINK 1: "Joseph is the named Davidic father." PRESSED WITH: Luke 1:34',
  ].join('\n'),
  CR3: [
    'LINK 1: SUPPORTED. Luke 1:34 is present indicative.',
    'LINK 2: SUPPORTED. Romans 1:3 and Hebrews 7:14 with Numbers 1:2.',
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
    '1. LINK 1: "Mary conceived without a man." PRESSED WITH: Romans 1:3',
  ].join('\n'),
  DR3: 'LINK 1: SUPPORTED. Matthew 1:18 and Luke 1:34 stand.',
  CR4: 'Defender close on Romans 1:3 and Matthew 1:20.',
  DR4: 'Challenger close on Luke 1:34 and Matthew 1:25.',
};

const SAMPLE_CHECKLIST = extractCanonicalChecklist(SAMPLE_ROUNDS);

const SAMPLE_KJV_ROWS = [
  {
    book: 'Matthew',
    chapter: 1,
    verse: 18,
    text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  },
  {
    book: 'Matthew',
    chapter: 1,
    verse: 20,
    text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
  },
  {
    book: 'Matthew',
    chapter: 1,
    verse: 25,
    text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
  },
  {
    book: 'Romans',
    chapter: 1,
    verse: 3,
    text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  },
  {
    book: 'Luke',
    chapter: 1,
    verse: 34,
    text: 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  },
  {
    book: 'Hebrews',
    chapter: 7,
    verse: 14,
    text: 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
  },
  {
    book: 'Numbers',
    chapter: 1,
    verse: 2,
    text: 'Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of their names, every male by their polls;',
  },
];

const FULL_MATT_1_18 =
  'Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."';
const FULL_ROM_1_3 =
  'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"';
const FULL_LUKE_1_34 =
  'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"';
const FULL_MATT_1_25 =
  'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."';

function makeCleanLedgerObjectLinks(): VerdictLedger {
  return {
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: {
          l1: FULL_MATT_1_18,
          l2: 'synerchomai (G4905) -- come together',
          l3: 'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
          links: {
            l1: 'The verse states the finding before coming together.',
            l2: 'The Greek verb permits a household coming together.',
            l3: 'Matthew 1:20 names Mary as Josephs wife in the same narrative.',
          },
          l4: 'Link D1 rests on laid rows and stands.',
        },
      },
      {
        id: 'D2',
        side: 'DEFENDER',
        status: 'STANDS',
        is_keystone: true,
        reason: 'Romans 1:3 and Hebrews 7:14 remain open.',
        layers: {
          l1: FULL_ROM_1_3,
          l2: 'NOT LAID',
          l3: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
          links: {
            l1: 'Romans 1:3 states Davidic seed according to the flesh.',
            l3: 'Hebrews 7:14 states descent out of Juda.',
          },
          l4: 'Keystone D2 is footed on L1 and L3 and stands.',
        },
      },
      {
        id: 'C1',
        side: 'CHALLENGER',
        status: 'STANDS',
        layers: {
          l1: FULL_LUKE_1_34,
          l2: 'NOT LAID',
          l3: FULL_MATT_1_25,
          links: {
            l1: 'Luke 1:34 gives Marys own question.',
            l3: 'Matthew 1:25 gives the non-knowing span until birth.',
          },
          l4: 'Link C1 is footed on L1 and L3 and stands.',
        },
      },
    ],
    answer_checks: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Luke 1:34',
        grade: 'MEETS',
        layers: {
          l1: FULL_LUKE_1_34,
          l2: 'NOT LAID',
          l3: 'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
          links: {
            l1: 'Luke 1:34 states Marys present state when addressed.',
            l3: 'Matthew 1:20 frames the espousal marriage context.',
          },
          l4: 'Defender engaged Luke 1:34 directly on the laid text.',
        },
      },
    ],
    collisions: [
      {
        id: 'P1',
        target_side: 'DEFENDER',
        def_link: 'D1',
        chal_link: null,
        verse: 'Luke 1:34',
        grade: 'UNDERDETERMINED',
        reason: 'Luke 1:34 and Matthew 1:20 leave both readings open.',
        layers: {
          l1: FULL_LUKE_1_34,
          l2: 'NOT LAID',
          l3: 'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
          links: {
            l1: 'Luke 1:34 states Marys state at the announcement.',
            l3: 'Matthew 1:20 names Joseph and Mary as husband and wife.',
          },
          l4: 'Both links remain open on the quoted verses.',
        },
      },
    ],
  };
}

function makeCleanLedgerStringLinks(): VerdictLedger {
  const base = makeCleanLedgerObjectLinks();
  return {
    links: base.links.map(l => ({
      ...l,
      layers: l.layers
        ? {
            ...l.layers,
            links: 'l1 supplies the primary verse; l3 supplies the supporting witness carrying l4.',
          }
        : undefined,
    })),
    answer_checks: base.answer_checks.map(a => ({
      ...a,
      layers: a.layers
        ? {
            ...a.layers,
            links: 'l1 states the pressed verse; l3 supplies the context showing the answer engages it.',
          }
        : undefined,
    })),
    collisions: base.collisions.map(c => ({
      ...c,
      layers: c.layers
        ? {
            ...c.layers,
            links: 'l1 states the pressed verse and l3 leaves the contested point open.',
          }
        : undefined,
    })),
  };
}

function makeSparkRun77ShapeLedger(): VerdictLedger {
  // Mirrors real Spark Run 77: links/collisions carry layers WITHOUT `links`, answer_checks omit `layers` completely.
  return {
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: {
          l1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
          l2: 'synerchomai (G4905) -- come together',
          l3: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
          l4: 'Link D1 stands on L1-L3.',
        },
      },
      {
        id: 'D2',
        side: 'DEFENDER',
        status: 'STANDS',
        is_keystone: true,
        reason: 'Romans 1:3 stands.',
        layers: {
          l1: 'Romans 1:3 "made of the seed of David according to the flesh;"',
          l2: 'NOT LAID',
          l3: 'Hebrews 7:14 "it is evident that our Lord sprang out of Juda"',
          l4: 'Keystone D2 stands on L1 and L3.',
        },
      },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Luke 1:34', grade: 'MEETS' },
      { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS' },
    ],
    collisions: [
      {
        id: 'P1',
        target_side: 'DEFENDER',
        def_link: 'D1',
        chal_link: null,
        verse: 'Luke 1:34',
        grade: 'UNDERDETERMINED',
        reason: 'Luke 1:34 vs Matthew 1:20 remains open.',
        layers: {
          l1: 'Luke 1:34 "How shall this be, seeing I know not a man?"',
          l2: 'NOT LAID',
          l3: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
          l4: 'Both readings remain open.',
        },
      },
    ],
  };
}

function makeJudgeOutcome(seat: string, ledger: VerdictLedger): JudgeSeatOutcome {
  const derived = deriveSeatOutcome(ledger);
  return {
    seat,
    fam: seat === 'meta' ? 'meta' : 'openai',
    api_model: seat === 'meta' ? 'meta-muse-spark-1.3' : 'gpt-6.1-terra',
    role: 'panel',
    raw_text: renderLedgerMarkdown(seat, ledger, derived),
    verdict_tag: derived.verdict_tag,
    framework_verdict: derived.verdict_tag,
    defense_standing: derived.defense_standing,
    challenge_standing: derived.challenge_standing,
    conceded_links: derived.conceded_links,
    challenger_conceded_links: derived.challenger_conceded_links,
    engine_result_word: derived.result_word,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: true,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    verdict_ledger: ledger,
    derived_outcome: derived,
    conversation_messages: [
      { role: 'system', content: 'Judge system prompt' },
      { role: 'user', content: 'Judge user prompt' },
      { role: 'assistant', content: JSON.stringify(ledger) },
    ],
  };
}

function makeTestCheckpoint(
  outcomes: JudgeSeatOutcome[],
  opts?: {
    judgesLayersEnabled?: boolean;
    stageCursor?: DebateCheckpoint['stage_cursor'];
    contradictionChecked?: boolean;
  },
): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    topic: 'Did Jesus have a biological father?',
    defender: { engine: 'minimax', profile: 'oracle' },
    challenger: { engine: 'grok', profile: 'plain' },
    ...(opts?.judgesLayersEnabled !== undefined
      ? { judges_layers_rule: { enabled: opts.judgesLayersEnabled } }
      : {}),
  });
  cp.stage_cursor = opts?.stageCursor || 'PANEL_CURING';
  cp.rounds = { ...SAMPLE_ROUNDS };
  cp.canonical_checklist = SAMPLE_CHECKLIST;
  cp.verse_sheets = { CR1: SAMPLE_KJV_ROWS };
  cp.panel_judgments = outcomes;
  cp.contradiction_checked = opts?.contradictionChecked === true;
  cp.seats = {
    defender: { seat: 'minimax', fam: 'minimax', api_model: 'minimax-m4', active: true },
    challenger: { seat: 'grok', fam: 'grok', api_model: 'grok-4.7', active: true },
    judges: outcomes.map(o => ({ seat: o.seat, fam: o.fam, api_model: o.api_model, active: true })),
    reserve: null,
    alternates: [],
    enforcer: null,
    enforcer2: null,
    single_judge: null,
  };
  return cp;
}

function makeMockTransports(
  onLlmCall: (req: LlmCallRequest) => Promise<string> | string,
): OrchestratorTransports {
  return {
    llm: {
      call: async req => {
        const text = await onLlmCall(req);
        return {
          text,
          finish_reason: 'stop',
          prompt_tokens: 1000,
          completion_tokens: 400,
          call_cost: 0.01,
        };
      },
    },
    db: {
      readModelConfig: async () => [],
      readJudgeOrder: async () => ({ panel: [], alternate: [] }),
      readVersesByRefs: async () => SAMPLE_KJV_ROWS,
      readLexiconByStrongs: async () => [],
      readArsenal: async () => ({
        guards: [],
        conclusions: [],
        tensions: [],
        served_labels: [],
        guards_loaded: 0,
      }),
      recordDebateRow: async () => ({ recorded: true, id: 1 }),
      recordDebateRowTokens: async () => ({ run_cost_usd: 0.01 }),
    } as unknown as OrchestratorTransports['db'],
    drive: {
      uploadTranscript: async () => ({ fileId: 'mock-file' }),
    },
  };
}

test('P100-1: exact Place 1 JUDGES_LAYERS_RULE_240 MD5, default-OFF invariance, and prompt wiring', () => {
  const md5 = crypto.createHash('md5').update(JUDGES_LAYERS_RULE_240, 'utf8').digest('hex');
  assert.equal(
    md5,
    '74c40a37d0c7bb1599bc130aaec136c2',
    'JUDGES_LAYERS_RULE_240 must match verbatim layers_rule_w1_d4.md + WALL-17404 #2 + WALL-17432 #3(a) + 5e95ec08c Chapter 2 Lines Draft 2 Part A',
  );
  assert.ok(JUDGES_LAYERS_RULE_240.includes('`l3`, the supporting verses laid in the record, each whole;'));
  assert.ok(!JUDGES_LAYERS_RULE_240.includes('NO VERSE'), 'NO VERSE sentence must be absent from JUDGES_LAYERS_RULE_240');
  const sbSample = buildJudgeLayersSendBackPrompt(
    [{ id: 'D1', kind: 'link', side: 'DEFENDER', grade: 'STANDS', codes: ['MISSING_LAYERS'], reason: 'missing' }],
    false,
  );
  assert.ok(!sbSample.includes('NO VERSE'), 'NO VERSE sentence must be absent from send-back prompt');

  assert.equal(resolveJudgesLayersRuleConfig(undefined, {}).enabled, false);
  assert.equal(resolveJudgesLayersRuleConfig(undefined, { JUDGES_LAYERS_RULE_ENABLED: 'true' }).enabled, true);
  assert.equal(
    resolveJudgesLayersRuleConfig({ enabled: false }, { JUDGES_LAYERS_RULE_ENABLED: 'true' }).enabled,
    false,
  );
  assert.equal(
    resolveJudgesLayersRuleConfig({ enabled: true }, { JUDGES_LAYERS_RULE_ENABLED: 'false' }).enabled,
    true,
  );

  // One-call prompt: default vs explicit false must be 100% byte-identical
  const oneDefault = buildVerdictLedgerJudgeMessages(
    { topic: 'Test topic', rounds: SAMPLE_ROUNDS },
    SAMPLE_CHECKLIST,
  );
  const oneOff = buildVerdictLedgerJudgeMessages(
    { topic: 'Test topic', rounds: SAMPLE_ROUNDS, judgesLayersRuleEnabled: false },
    SAMPLE_CHECKLIST,
  );
  assert.deepEqual(oneDefault, oneOff);
  assert.ok(oneOff[0].content.includes('COMPACTNESS RULE: For non-adverse items'));
  assert.ok(!oneOff[0].content.includes('LAYERS ON EVERY DECISION:'));

  // One-call prompt ON: replaces COMPACTNESS RULE cleanly, keeps REASON RULE, puts layers+links before status/grade
  const oneOn = buildVerdictLedgerJudgeMessages(
    { topic: 'Test topic', rounds: SAMPLE_ROUNDS, judgesLayersRuleEnabled: true },
    SAMPLE_CHECKLIST,
  );
  const sysOn = oneOn[0].content;
  assert.ok(sysOn.includes(JUDGES_LAYERS_RULE_240));
  assert.ok(!sysOn.includes('COMPACTNESS RULE: For non-adverse items'));
  assert.ok(sysOn.includes('REASON RULE:'));
  assert.ok(sysOn.includes('"links":{"l1":"...","l2":"...","l3":"..."}'));
  // `layers` stands before `status` and `grade` in reply form
  const formIdx = sysOn.indexOf('RETURN STRICT JSON AND NOTHING ELSE');
  const formText = sysOn.slice(formIdx);
  assert.ok(formText.indexOf('"layers":') < formText.indexOf('"status":"STANDS"'));
  assert.ok(formText.indexOf('"layers":', formText.indexOf('"answer_checks":')) < formText.indexOf('"grade":"MEETS"'));
  assert.ok(formText.indexOf('"layers":', formText.indexOf('"collisions":')) < formText.indexOf('"grade":"UNDERDETERMINED"'));

  // Call 2 prompt: default vs explicit false 100% byte-identical; ON replaces COMPACTNESS RULE cleanly
  const c2BaseCfg = {
    acknowledgmentEnabled: true,
    statementHeldAgainstGradesEnabled: true,
    concedeByCountEnabled: true,
    violationStatementsEnabled: true,
  };
  const c2Default = buildPhase2JudgeCall2UserPrompt([], c2BaseCfg);
  const c2Off = buildPhase2JudgeCall2UserPrompt([], { ...c2BaseCfg, judgesLayersRuleEnabled: false });
  assert.equal(c2Default, c2Off);
  assert.ok(c2Off.includes('COMPACTNESS RULE: For non-adverse items'));

  const c2On = buildPhase2JudgeCall2UserPrompt([], { ...c2BaseCfg, judgesLayersRuleEnabled: true });
  assert.ok(c2On.includes(JUDGES_LAYERS_RULE_240));
  assert.ok(!c2On.includes('COMPACTNESS RULE: For non-adverse items'));
  assert.ok(c2On.includes('REASON RULE:'));
  assert.ok(c2On.includes('"links":{"l1":"...","l2":"...","l3":"..."}'));
});

test('P100-2: clean replies with BOTH string and object layers.links shapes trigger 0 send-backs', async () => {
  const objLedger = makeCleanLedgerObjectLinks();
  const strLedger = makeCleanLedgerStringLinks();

  // Round-trip through parseJudgeLedgerJson preserves BOTH links shapes AND array-valued l3 (GPT-6.1 Sol shape)
  const rawObjWithArrayL3 = JSON.parse(JSON.stringify(objLedger));
  rawObjWithArrayL3.answer_checks[0].layers.l3 = [
    'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
    'Romans 1:3 "made of the seed of David according to the flesh;"',
  ];
  const parsedObj = parseJudgeLedgerJson(JSON.stringify(rawObjWithArrayL3), SAMPLE_CHECKLIST);
  const parsedStr = parseJudgeLedgerJson(JSON.stringify(strLedger), SAMPLE_CHECKLIST);
  assert.ok(parsedObj && parsedStr);
  assert.ok(parsedObj.answer_checks[0].layers?.l3?.includes('Matthew 1:20'));
  assert.ok(parsedObj.answer_checks[0].layers?.l3?.includes('Romans 1:3'));
  assert.equal(typeof parsedObj.links[0].layers?.links, 'object');
  assert.equal(typeof parsedStr.links[0].layers?.links, 'string');
  assert.equal(hasValidLayerLinks(parsedObj.links[1].layers), true, 'NOT LAID l2 omitted from links object is valid');
  assert.equal(hasValidLayerLinks(parsedStr.links[0].layers), true, 'non-empty string links is valid');

  assert.deepEqual(findJudgeDecisionsMissingLayers(parsedObj, { rounds: SAMPLE_ROUNDS }), []);
  assert.deepEqual(findJudgeDecisionsMissingLayers(parsedStr, { rounds: SAMPLE_ROUNDS }), []);

  // Pipeline: PANEL_CURING skips PANEL_LAYERS_SENDBACK when all judges are clean
  let llmCalls = 0;
  const transports = makeMockTransports(() => {
    llmCalls++;
    return '{}';
  });
  const cp = makeTestCheckpoint(
    [makeJudgeOutcome('chatgpt', parsedObj), makeJudgeOutcome('meta', parsedStr)],
    { judgesLayersEnabled: true, stageCursor: 'PANEL_CURING' },
  );
  const afterCuring = await stagePanelCuring(cp, transports);
  assert.equal(afterCuring.stage_cursor, 'JUDGE_CONTRADICTION');
  assert.equal(llmCalls, 0);

  // Even direct stagePanelLayersSendBack makes 0 calls on clean seats
  const direct = await stagePanelLayersSendBack(
    { ...cp, stage_cursor: 'PANEL_LAYERS_SENDBACK' },
    transports,
  );
  assert.equal(direct.stage_cursor, 'JUDGE_CONTRADICTION');
  assert.equal(llmCalls, 0);
});

test('P100-3: Spark Run 77 shape triggers 1 dedicated-step per-ID send-back and merges layers with ZERO vote change', async () => {
  const sparkLedger = makeSparkRun77ShapeLedger();
  const terraClean = makeCleanLedgerObjectLinks();

  const missing = findJudgeDecisionsMissingLayers(sparkLedger, { rounds: SAMPLE_ROUNDS });
  assert.deepEqual(
    missing.map(m => m.id),
    ['D1', 'D2', 'V1', 'V2', 'P1'],
    'All 5 incomplete decisions (2 links missing links, 2 bare answer_checks, 1 collision missing links) must be caught',
  );
  assert.deepEqual(missing.find(m => m.id === 'D1')?.codes, ['MISSING_LINKS']);
  assert.deepEqual(missing.find(m => m.id === 'V1')?.codes, ['MISSING_LAYERS']);
  assert.deepEqual(missing.find(m => m.id === 'P1')?.codes, ['MISSING_LINKS']);

  const prompt = buildJudgeLayersSendBackPrompt(missing, false);
  assert.ok(prompt.includes(JUDGES_LAYERS_RULE_240));
  for (const id of ['D1', 'D2', 'V1', 'V2', 'P1']) {
    assert.ok(prompt.includes(id), `send-back prompt must name exact missing ID ${id}`);
  }

  const seenCalls: LlmCallRequest[] = [];
  const transports = makeMockTransports(req => {
    seenCalls.push(req);
    // Deliberately attempt to flip grades in the send-back JSON to prove code NEVER alters judge votes!
    return JSON.stringify({
      items: [
        {
          id: 'D1',
          status: 'CONCEDED',
          layers: {
            l1: FULL_MATT_1_18,
            l2: 'synerchomai (G4905) -- come together',
            l3: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
            links: 'l1 gives the finding; l2 permits household coming together; l3 confirms marriage.',
            l4: 'D1 stands on L1-L3.',
          },
        },
        {
          id: 'D2',
          status: 'CONCEDED',
          layers: {
            l1: FULL_ROM_1_3,
            l2: 'NOT LAID',
            l3: 'Hebrews 7:14 "it is evident that our Lord sprang out of Juda"',
            links: {
              l1: 'Romans 1:3 states Davidic flesh seed.',
              l3: 'Hebrews 7:14 states tribe of Juda.',
            },
            l4: 'Keystone D2 stands on L1 and L3.',
          },
        },
        {
          id: 'V1',
          grade: 'MISSES',
          layers: {
            l1: FULL_LUKE_1_34,
            l2: 'NOT LAID',
            l3: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
            links: {
              l1: 'Luke 1:34 states Marys present state.',
              l3: 'Matthew 1:20 sets the espousal context.',
            },
            l4: 'Defender addressed Luke 1:34 directly.',
          },
        },
        {
          id: 'V2',
          grade: 'MISSES',
          layers: {
            l1: FULL_MATT_1_25,
            l2: 'NOT LAID',
            l3: FULL_MATT_1_18,
            links: 'l1 bounds abstinence until birth and l3 dates the finding before coming together.',
            l4: 'Defender engaged Matthew 1:25 directly.',
          },
        },
        {
          id: 'P1',
          grade: 'DEFENDER_LINK_BROKEN',
          layers: {
            l1: FULL_LUKE_1_34,
            l2: 'NOT LAID',
            l3: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
            links: {
              l1: 'Luke 1:34 raises Marys question.',
              l3: 'Matthew 1:20 names her Josephs wife.',
            },
            l4: 'Both readings remain open on L1 and L3.',
          },
        },
      ],
    });
  });

  const sparkBefore = makeJudgeOutcome('meta', sparkLedger);
  const terraBefore = makeJudgeOutcome('chatgpt', terraClean);
  const cp0 = makeTestCheckpoint([sparkBefore, terraBefore], {
    judgesLayersEnabled: true,
    stageCursor: 'PANEL_CURING',
  });

  // Step 1: PANEL_CURING yields cleanly to dedicated checkpointed step PANEL_LAYERS_SENDBACK (0 send-back calls in curing!)
  const cp1 = await stepDebate(cp0, transports);
  assert.equal(cp1.stage_cursor, 'PANEL_LAYERS_SENDBACK');
  assert.equal(seenCalls.length, 0, 'Send-back must run in its own dedicated checkpointed step, not inside PANEL_CURING');

  // Step 2: PANEL_LAYERS_SENDBACK runs ONCE for meta ONLY (0 calls for already-clean chatgpt) and transitions to JUDGE_CONTRADICTION
  const cp2 = await stepDebate(cp1, transports);
  assert.equal(cp2.stage_cursor, 'JUDGE_CONTRADICTION');
  assert.equal(seenCalls.length, 1);
  assert.equal(seenCalls[0].stage, 'PANEL_LAYERS_SENDBACK');
  assert.equal(seenCalls[0].seat, 'meta');

  const sparkAfter = cp2.panel_judgments.find(j => j.seat === 'meta')!;
  const terraAfter = cp2.panel_judgments.find(j => j.seat === 'chatgpt')!;

  assert.equal(terraAfter.layers_sendback, undefined, 'Clean seat must not receive a send-back');
  assert.ok(sparkAfter.layers_sendback);
  assert.equal(sparkAfter.layers_sendback.sent, true);
  assert.deepEqual(sparkAfter.layers_sendback.target_ids, ['D1', 'D2', 'V1', 'V2', 'P1']);
  assert.deepEqual(sparkAfter.layers_sendback.filled_ids, ['D1', 'D2', 'V1', 'V2', 'P1']);
  assert.deepEqual(sparkAfter.layers_sendback.still_missing_ids, []);
  assert.deepEqual(sparkAfter.layers_sendback.violations, []);

  // HARD VOTE-PRESERVATION INVARIANT: every grade/status/verdict/standing is 100% unchanged!
  assert.deepEqual(
    sparkAfter.verdict_ledger!.links.map(l => [l.id, l.status]),
    sparkBefore.verdict_ledger!.links.map(l => [l.id, l.status]),
  );
  assert.deepEqual(
    sparkAfter.verdict_ledger!.answer_checks.map(a => [a.id, a.grade]),
    sparkBefore.verdict_ledger!.answer_checks.map(a => [a.id, a.grade]),
  );
  assert.deepEqual(
    sparkAfter.verdict_ledger!.collisions.map(c => [c.id, c.grade]),
    sparkBefore.verdict_ledger!.collisions.map(c => [c.id, c.grade]),
  );
  assert.equal(sparkAfter.verdict_tag, sparkBefore.verdict_tag);
  assert.equal(sparkAfter.defense_standing, sparkBefore.defense_standing);
  assert.equal(sparkAfter.challenge_standing, sparkBefore.challenge_standing);
  assert.equal(sparkAfter.engine_result_word, sparkBefore.engine_result_word);
  assert.equal(sparkAfter.removed, false);
  assert.ok(!sparkAfter.raw_text.includes('LAYERS RULE VIOLATIONS'));
  assert.ok(sparkAfter.raw_text.includes('[LINKS]'));
});

test('P100-4: still missing / NO VERSE / l4>240 / unlaid verse / KJV mismatch / error after 1 send-back -> NO 2nd send-back, violations recorded, vote unchanged', async () => {
  const sparkLedger = makeSparkRun77ShapeLedger();
  const brokenSeatLedger = makeSparkRun77ShapeLedger();

  const longL4 = 'x'.repeat(245);
  let callCount = 0;
  const transports = makeMockTransports(req => {
    callCount++;
    if (req.seat === 'chatgpt') {
      throw new Error('Simulated provider timeout on send-back');
    }
    return JSON.stringify({
      items: [
        // D1: illegal NO VERSE on judge grade
        {
          id: 'D1',
          layers: {
            l1: 'NO VERSE -- [CR1] "Joseph is the named Davidic father."',
            l2: 'NOT LAID',
            l3: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
            links: 'l1 quotes CR1 and l3 supports.',
            l4: 'D1 stands.',
          },
        },
        // D2: l4 > 240 chars
        {
          id: 'D2',
          layers: {
            l1: 'Romans 1:3 "made of the seed of David according to the flesh;"',
            l2: 'NOT LAID',
            l3: 'Hebrews 7:14 "it is evident that our Lord sprang out of Juda"',
            links: { l1: 'Romans 1:3 carries seed.', l3: 'Hebrews 7:14 carries Juda.' },
            l4: longL4,
          },
        },
        // V1: verse not laid in any debate round
        {
          id: 'V1',
          layers: {
            l1: 'Revelation 12:1 "And there appeared a great wonder in heaven"',
            l2: 'NOT LAID',
            l3: 'Luke 1:34 "How shall this be, seeing I know not a man?"',
            links: { l1: 'Rev 12:1 sign.', l3: 'Luke 1:34 question.' },
            l4: 'Defender meets press.',
          },
        },
        // V2: KJV text mismatch on laid verse
        {
          id: 'V2',
          layers: {
            l1: 'Matthew 1:25 "And he never knew her at any point forever"',
            l2: 'NOT LAID',
            l3: 'Luke 1:34 "How shall this be, seeing I know not a man?"',
            links: { l1: 'Misquoted verse.', l3: 'Luke 1:34.' },
            l4: 'Defender meets press.',
          },
        },
        // P1: intentionally omitted from reply -> still MISSING_LINKS
      ],
    });
  });

  const sparkBefore = makeJudgeOutcome('meta', sparkLedger);
  const errBefore = makeJudgeOutcome('chatgpt', brokenSeatLedger);
  const cp = makeTestCheckpoint([sparkBefore, errBefore], {
    judgesLayersEnabled: true,
    stageCursor: 'PANEL_LAYERS_SENDBACK',
  });

  const cpAfter = await stepDebate(cp, transports);
  assert.equal(cpAfter.stage_cursor, 'JUDGE_CONTRADICTION');
  assert.equal(callCount, 2, 'Exactly 1 send-back attempt per incomplete judge');

  const sparkAfter = cpAfter.panel_judgments.find(j => j.seat === 'meta')!;
  const errAfter = cpAfter.panel_judgments.find(j => j.seat === 'chatgpt')!;

  assert.equal(sparkAfter.removed, false, 'Violations after 1 send-back NEVER evict the judge');
  assert.equal(errAfter.removed, false, 'Send-back error NEVER evicts the judge');
  assert.equal(sparkAfter.verdict_tag, sparkBefore.verdict_tag);
  assert.equal(errAfter.verdict_tag, errBefore.verdict_tag);

  const byId = new Map((sparkAfter.layers_sendback?.violations || []).map(v => [v.id, v]));
  assert.ok(byId.get('D1')?.codes.includes('NO_VERSE_DISALLOWED'));
  assert.ok(byId.get('D2')?.codes.includes('L4_TOO_LONG'));
  assert.ok(byId.get('V1')?.codes.includes('VERSE_NOT_IN_ROUNDS'));
  assert.ok(byId.get('V2')?.codes.includes('KJV_MISMATCH'));
  assert.ok(byId.get('P1')?.codes.includes('MISSING_LINKS'));
  assert.ok(sparkAfter.raw_text.includes('LAYERS RULE VIOLATIONS (AFTER 1 SEND-BACK)'));

  assert.equal(errAfter.layers_sendback?.sent, true);
  assert.ok(errAfter.layers_sendback?.error?.includes('Simulated provider timeout'));
  assert.equal(errAfter.layers_sendback?.violations.length, 5);

  // Strict 1 send-back cap: re-running PANEL_CURING or PANEL_LAYERS_SENDBACK triggers ZERO further calls!
  const cpRetryCuring = await stagePanelCuring({ ...cpAfter, stage_cursor: 'PANEL_CURING' }, transports);
  assert.equal(cpRetryCuring.stage_cursor, 'JUDGE_CONTRADICTION');
  const cpRetryDirect = await stagePanelLayersSendBack(
    { ...cpAfter, stage_cursor: 'PANEL_LAYERS_SENDBACK' },
    transports,
  );
  assert.equal(cpRetryDirect.stage_cursor, 'JUDGE_CONTRADICTION');
  assert.equal(callCount, 2, 'NO second send-back may ever fire');
});

test('P100-5: default-OFF switch leaves bare ledgers untouched with 0 send-backs and 0 routing change', async () => {
  let calls = 0;
  const transports = makeMockTransports(() => {
    calls++;
    return '{}';
  });
  const cpOff = makeTestCheckpoint([makeJudgeOutcome('meta', makeSparkRun77ShapeLedger())], {
    // judgesLayersEnabled omitted -> defaults to false
    stageCursor: 'PANEL_CURING',
  });
  const afterCuring = await stagePanelCuring(cpOff, transports);
  assert.equal(afterCuring.stage_cursor, 'JUDGE_CONTRADICTION');
  assert.equal(calls, 0);

  const afterDirect = await stagePanelLayersSendBack(
    { ...cpOff, stage_cursor: 'PANEL_LAYERS_SENDBACK' },
    transports,
  );
  assert.equal(afterDirect.stage_cursor, 'JUDGE_CONTRADICTION');
  assert.equal(afterDirect.panel_judgments[0].layers_sendback, undefined);
  assert.equal(calls, 0);
});

test('P100-6: applyJudgeLayersSendBackReply supports full-ledger fallback shape while preserving every vote', () => {
  const ledger = makeSparkRun77ShapeLedger();
  const missing = findJudgeDecisionsMissingLayers(ledger, { rounds: SAMPLE_ROUNDS });
  // Judge replies with full-ledger shape instead of {items:[...]} AND tries to flip D1 -> CONCEDED, V1 -> MISSES
  const fallbackReply = JSON.stringify({
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'CONCEDED',
        layers: {
          l1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
          l2: 'synerchomai (G4905)',
          l3: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
          links: { l1: 'Finding dated.', l2: 'Household sense open.', l3: 'Named wife.' },
          l4: 'D1 stands.',
        },
      },
    ],
    answer_checks: [
      {
        id: 'V1',
        side: 'DEFENDER',
        verse: 'Luke 1:34',
        grade: 'MISSES',
        layers: {
          l1: 'Luke 1:34 "How shall this be, seeing I know not a man?"',
          l2: 'NOT LAID',
          l3: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
          links: 'l1 gives the pressed verse and l3 supplies the marriage context.',
          l4: 'Defender engages Luke 1:34.',
        },
      },
    ],
    collisions: [],
  });

  const applied = applyJudgeLayersSendBackReply({
    seat: 'meta',
    ledger,
    missingItems: missing,
    rawReply: fallbackReply,
    rounds: SAMPLE_ROUNDS,
  });
  assert.deepEqual(applied.report.filled_ids, ['D1', 'V1']);
  assert.deepEqual(applied.report.still_missing_ids, ['D2', 'V2', 'P1']);
  // Votes MUST remain original STANDS / MEETS
  assert.equal(applied.ledger.links.find(l => l.id === 'D1')?.status, 'STANDS');
  assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MEETS');
});

test('P100-7: DEFAULT_PANEL_MAX_TOKENS floor is 49152 while preserving higher stored seat ceilings (64000)', async () => {
  assert.equal(DEFAULT_PANEL_MAX_TOKENS, 49152);
  const capturedMaxTokens = new Map<string, number>();
  const cleanJson = JSON.stringify(makeCleanLedgerObjectLinks());
  const transports: OrchestratorTransports = {
    ...makeMockTransports(req => {
      capturedMaxTokens.set(req.seat, Number(req.max_tokens || 0));
      return cleanJson;
    }),
  };

  const pendingMeta: JudgeSeatOutcome = {
    ...makeJudgeOutcome('meta', makeCleanLedgerObjectLinks()),
    verdict_tag: 'PENDING_STEP2',
    framework_verdict: 'PENDING_STEP2',
    defense_standing: 'PENDING_STEP2',
    challenge_standing: 'PENDING_STEP2',
    verdict_ledger: null,
    derived_outcome: null,
    step2_pending_defects: [
      { item_id: 'LEDGER', code: 'MISSING_FOUR_PARTS', reason: 'Truncated judge reply (finish_reason=length)' },
    ],
  };
  const pendingSol: JudgeSeatOutcome = {
    ...pendingMeta,
    seat: 'sol',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
  };
  const cp = makeTestCheckpoint([pendingMeta, pendingSol], { judgesLayersEnabled: true });
  cp.seats!.judges = [
    { seat: 'meta', fam: 'meta', api_model: 'meta-muse-spark-1.3', active: true },
    { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', max_tokens: 64000, active: true },
  ];

  const retryRes = await runWaveBjStep2RetryInFreshStep(cp, cp.panel_judgments, transports, 'PANEL_CURING');
  assert.equal(retryRes.ranRetryCount, 2);
  assert.equal(capturedMaxTokens.get('meta'), 49152);
  assert.equal(capturedMaxTokens.get('sol'), 64000);
});

test('P100-8: cut-reply guard keeps whole reply (stop) and refuses cut reply (length/max_tokens) as PENDING_STEP2 then DISQUALIFIED on cut retry', async t => {
  olderSignedWords(t);
  const seatCfg = { seat: 'meta', fam: 'meta', api_model: 'meta-muse-spark-1.3', active: true };
  const baseMsgs = [
    { role: 'system', content: 'Judge system prompt' },
    { role: 'user', content: 'Judge user prompt' },
  ];

  // (a) Whole reply (`finish_reason='stop'`) is KEPT cleanly (`ok: true`, NOT `PENDING_STEP2`).
  const cpBase = makeTestCheckpoint([], { judgesLayersEnabled: true });
  // Align checklist to the exact items emitted by `makeCleanLedgerObjectLinks()` so unconditional checklist completeness passes on the whole reply.
  cpBase.canonical_checklist = {
    defender_links: [
      { id: 'D1', side: 'DEFENDER', num: 1, is_keystone: false, claim: 'Matthew 1:18 finding before coming together' },
      { id: 'D2', side: 'DEFENDER', num: 2, is_keystone: true, claim: 'Romans 1:3 seed of David' },
    ],
    challenger_links: [
      { id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: false, claim: 'Luke 1:34' },
    ],
    pressed_verses: [
      { id: 'V1', side: 'DEFENDER', verse: 'Luke 1:34', round: 'CR2' },
    ],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: null, point: 'Luke 1:34' },
    ],
  };
  const wholeJson = JSON.stringify(withKeystoneList(makeCleanLedgerObjectLinks(), cpBase.rounds, cpBase.canonical_checklist));
  const transportsStop = makeMockTransports(() => wholeJson);
  const wholeEval = await parseAndValidateWaveBjPass1(
    cpBase,
    seatCfg,
    'panel',
    wholeJson,
    baseMsgs,
    transportsStop,
    'PANEL_JUDGING',
    'stop',
  );
  assert.equal(wholeEval.mode, 'wave_bj');
  assert.equal(wholeEval.ok, true);
  assert.equal(wholeEval.outcome.removed, false);
  assert.equal(wholeEval.outcome.verdict_tag, 'HELD');
  assert.equal(wholeEval.outcome.step2_pending_defects, null);
  assert.equal(wholeEval.outcome.finish_reason, 'stop');

  // (b) Cut reply (`finish_reason='length'`, even syntactically closed JSON!) is REFUSED as `PENDING_STEP2`
  //     (NOT `ok: false`), logs `finish_reason=length`, clears `verdict_ledger`, and does NOT remove the judge yet.
  const cutEval = await parseAndValidateWaveBjPass1(
    cpBase,
    seatCfg,
    'panel',
    wholeJson,
    baseMsgs,
    transportsStop,
    'PANEL_JUDGING',
    'length',
  );
  assert.equal(cutEval.mode, 'wave_bj');
  assert.equal(cutEval.ok, true, 'cut Pass 1 must queue PENDING_STEP2 instead of returning ok:false');
  assert.equal(cutEval.outcome.removed, false);
  assert.equal(cutEval.outcome.verdict_tag, 'PENDING_STEP2');
  assert.equal(cutEval.outcome.verdict_ledger, null);
  assert.equal(cutEval.outcome.finish_reason, 'length');
  assert.equal(cutEval.outcome.step2_pending_defects?.length, 1);
  assert.ok(cutEval.outcome.step2_pending_defects?.[0].reason.includes('finish_reason=length'));
  assert.ok(cutEval.logs.some(l => l.cure_status === 'RETRY_PENDING' && l.item === 'TRUNCATED:length' && l.cure_reason?.includes('finish_reason=length')));

  // (c) Dedicated Step-2 retry succeeds when the judge returns a whole sheet (`finish_reason='stop'`).
  const cpRetryPass = makeTestCheckpoint([cutEval.outcome], { judgesLayersEnabled: true });
  cpRetryPass.canonical_checklist = cpBase.canonical_checklist;
  const retryPass = await runWaveBjStep2RetryInFreshStep(cpRetryPass, cpRetryPass.panel_judgments, transportsStop, 'PANEL_CURING');
  assert.equal(retryPass.ranRetryCount, 1);
  assert.equal(retryPass.disqualifiedSlots.length, 0);
  assert.equal(retryPass.updatedOutcomes[0].removed, false);
  assert.equal(retryPass.updatedOutcomes[0].verdict_tag, 'HELD');
  assert.equal(retryPass.updatedOutcomes[0].finish_reason, 'stop');

  // (d) Dedicated Step-2 retry ALSO refuses a cut reply (`finish_reason='max_tokens'`, even valid JSON!)
  //     and removes the judge with `finish_reason=max_tokens` logged (both with V3 OFF and V3 ON).
  const transportsCutRetry: OrchestratorTransports = {
    ...transportsStop,
    llm: {
      call: async () => ({
        text: wholeJson,
        finish_reason: 'max_tokens',
        prompt_tokens: 1000,
        completion_tokens: 49152,
        call_cost: 0.05,
      }),
    },
  };
  for (const v3On of [false, true]) {
    const cpRetryFail = makeTestCheckpoint([cutEval.outcome], { judgesLayersEnabled: true });
    if (v3On) {
      cpRetryFail.request.bad_testimony_dashboard = { violation_statements_enabled: true };
    }
    const retryFail = await runWaveBjStep2RetryInFreshStep(
      cpRetryFail,
      cpRetryFail.panel_judgments,
      transportsCutRetry,
      'PANEL_CURING',
    );
    assert.equal(retryFail.ranRetryCount, 1);
    assert.equal(retryFail.disqualifiedSlots.length, 1);
    assert.ok(retryFail.disqualifiedSlots[0].reason.includes('finish_reason=max_tokens'));
    assert.equal(retryFail.updatedOutcomes[0].removed, true);
    assert.equal(retryFail.updatedOutcomes[0].parse_failed, true);
    assert.equal(retryFail.updatedOutcomes[0].verdict_tag, 'UNPARSED');
    assert.equal(retryFail.updatedOutcomes[0].finish_reason, 'max_tokens');
    assert.ok(retryFail.updatedOutcomes[0].removed_reason?.includes('finish_reason=max_tokens'));
    assert.ok(
      retryFail.logs.some(
        l =>
          l.cure_status === 'DISQUALIFIED' &&
          l.item === 'TRUNCATED:max_tokens' &&
          l.cure_reason?.includes('finish_reason=max_tokens'),
      ),
    );
  }
});

test('P100-9: W4 l1 check refuses missing KJV verse and cut l1 verse, and accepts whole l1 verse (with/without 1611 margin)', () => {
  const kjvMap = new Map<string, string>();
  for (const r of SAMPLE_KJV_ROWS) {
    kjvMap.set(`${r.book} ${r.chapter}:${r.verse}`, r.text);
  }
  // Include a verse carrying a 1611 margin note to verify wholeVerse allows optional margin notes.
  kjvMap.set(
    'Matthew 1:20',
    'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]',
  );
  const cp = makeTestCheckpoint([], { judgesLayersEnabled: true });
  const kjvCheckFn = buildWaveBjKjvCheckFn(cp, { kjvMap, engineFaults: [], hydrateAttempted: true, hydrateFailed: false });
  assert.ok(kjvCheckFn);

  // (a) l1 names NO KJV verse at all (plain text without "NO VERSE" prefix) -> NO_VERSE_DISALLOWED
  const noVerseLedger: VerdictLedger = {
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: {
          l1: '[CR1] The defender stated Joseph is the named father.',
          l2: 'NOT LAID',
          l3: FULL_MATT_1_18,
          links: { l1: 'States the record claim.', l3: 'Supports with Matthew 1:18.' },
          l4: 'D1 stands.',
        },
      },
    ],
    answer_checks: [],
    collisions: [],
  };
  const noVerseMissing = findJudgeDecisionsMissingLayers(noVerseLedger, { rounds: SAMPLE_ROUNDS, kjvCheckFn });
  assert.equal(noVerseMissing.length, 1);
  assert.ok(noVerseMissing[0].codes.includes('NO_VERSE_DISALLOWED'));
  assert.ok(noVerseMissing[0].reason.includes('`l1` names no KJV verse'));

  // (b) l1 quotes a CUT verse (only second half of Romans 1:3) -> KJV_MISMATCH via wholeVerse=true
  const cutVerseLedger: VerdictLedger = {
    links: [
      {
        id: 'D2',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: {
          l1: 'Romans 1:3 "made of the seed of David according to the flesh;"',
          l2: 'NOT LAID',
          l3: FULL_MATT_1_18,
          links: { l1: 'States Davidic flesh seed.', l3: 'Supports with Matthew 1:18.' },
          l4: 'D2 stands.',
        },
      },
    ],
    answer_checks: [],
    collisions: [],
  };
  const cutMissing = findJudgeDecisionsMissingLayers(cutVerseLedger, { rounds: SAMPLE_ROUNDS, kjvCheckFn });
  assert.equal(cutMissing.length, 1);
  assert.ok(cutMissing[0].codes.includes('KJV_MISMATCH'));
  assert.ok(
    cutMissing[0].reason.includes('`l1` must be the whole verse as the KJV gives it: Romans 1:3'),
    `expected exact W1 reason text, got: ${cutMissing[0].reason}`,
  );

  // (c) Whole l1 verse WITHOUT margin note and WITH 1611 margin note -> BOTH KEPT (0 defects)
  const wholeBothLedger: VerdictLedger = {
    links: [
      {
        id: 'D1',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: {
          l1: 'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost."',
          l2: 'NOT LAID',
          l3: FULL_ROM_1_3,
          links: { l1: 'Angel names Joseph son of David.', l3: 'Romans 1:3 confirms flesh seed.' },
          l4: 'D1 stands.',
        },
      },
      {
        id: 'D2',
        side: 'DEFENDER',
        status: 'STANDS',
        layers: {
          l1: 'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"',
          l2: 'NOT LAID',
          l3: FULL_ROM_1_3,
          links: { l1: 'Angel names Joseph son of David.', l3: 'Romans 1:3 confirms flesh seed.' },
          l4: 'D2 stands.',
        },
      },
    ],
    answer_checks: [],
    collisions: [],
  };
  assert.deepEqual(findJudgeDecisionsMissingLayers(wholeBothLedger, { rounds: SAMPLE_ROUNDS, kjvCheckFn }), []);
});

test('P100-10: alternate judges (WALL-17427 #1): missing layers sent back ONCE before Recon, vote preserved, violations recorded; clean alternate costs 0 extra passes', async () => {
  // (a) Alternate WITHOUT layers -> sent back ONCE in ALT_CURE (wave_bj_phase='ALT_LAYERS_DONE'),
  //     grade flips ignored, still-missing recorded as violations, NO 2nd send-back on next pass.
  const altIncompleteLedger = makeSparkRun77ShapeLedger();
  const altOutcomeBefore: JudgeSeatOutcome = {
    ...makeJudgeOutcome('alt_spark', altIncompleteLedger),
    role: 'alternate',
  };
  const altCalls: LlmCallRequest[] = [];
  const transportsAlt = makeMockTransports(req => {
    altCalls.push(req);
    // Reply fills D1, D2, V1 (attempting to flip D1 -> CONCEDED and V1 -> MISSES), omits V2 & P1!
    return JSON.stringify({
      items: [
        {
          id: 'D1',
          status: 'CONCEDED',
          layers: {
            l1: FULL_MATT_1_18,
            l2: 'synerchomai (G4905)',
            l3: FULL_MATT_1_25,
            links: { l1: 'Finding dated.', l2: 'Household sense.', l3: 'Withholding span.' },
            l4: 'D1 stands on L1-L3.',
          },
        },
        {
          id: 'D2',
          status: 'CONCEDED',
          layers: {
            l1: FULL_ROM_1_3,
            l2: 'NOT LAID',
            l3: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
            links: { l1: 'Davidic seed.', l3: 'Out of Juda.' },
            l4: 'D2 stands on L1 and L3.',
          },
        },
        {
          id: 'V1',
          grade: 'MISSES',
          layers: {
            l1: FULL_LUKE_1_34,
            l2: 'NOT LAID',
            l3: FULL_MATT_1_25,
            links: { l1: 'Present state.', l3: 'Withholding span.' },
            l4: 'V1 engages Luke 1:34.',
          },
        },
      ],
    });
  });

  const cpAlt0 = makeTestCheckpoint([], { judgesLayersEnabled: true, stageCursor: 'ALT_CURE' });
  cpAlt0.request.bad_testimony_dashboard = { statement_enabled: false };
  cpAlt0.seats!.alternates = [
    { seat: 'alt_spark', fam: 'meta', api_model: 'meta-muse-spark-1.3', active: true },
  ];
  cpAlt0.active_alt_pass = {
    pass_num: 1,
    role: 'alternate',
    stage_name: 'ALTERNATE_PASS_1',
    pool: [{ seat: 'alt_spark', pe: null }],
    outcomes: [altOutcomeBefore],
    pending_sb: [],
    pending_late: [],
    wave_bj_phase: 'ALT_P6_DONE',
  };

  // Pass 1: runs single per-ID layers send-back and yields ALT_CURE with wave_bj_phase='ALT_LAYERS_DONE'
  const cpAlt1 = await stageAltCure(cpAlt0, transportsAlt);
  assert.equal(cpAlt1.stage_cursor, 'ALT_CURE');
  assert.equal(cpAlt1.active_alt_pass?.wave_bj_phase, 'ALT_LAYERS_DONE');
  assert.equal(altCalls.length, 1);
  assert.equal(altCalls[0].stage, 'ALTERNATE_PASS_1_LAYERS_SENDBACK');
  assert.equal(altCalls[0].seat, 'alt_spark');

  const altAfter1 = cpAlt1.active_alt_pass!.outcomes[0];
  assert.equal(altAfter1.removed, false);
  assert.ok(altAfter1.layers_sendback);
  assert.deepEqual(altAfter1.layers_sendback.filled_ids, ['D1', 'D2', 'V1']);
  assert.deepEqual(altAfter1.layers_sendback.still_missing_ids, ['V2', 'P1']);
  assert.equal(altAfter1.layers_sendback.violations.length, 2);
  // HARD VOTE PRESERVATION: attempted flips D1->CONCEDED / V1->MISSES MUST be ignored!
  assert.equal(altAfter1.verdict_ledger!.links.find(l => l.id === 'D1')?.status, 'STANDS');
  assert.equal(altAfter1.verdict_ledger!.answer_checks.find(a => a.id === 'V1')?.grade, 'MEETS');
  assert.equal(altAfter1.verdict_tag, altOutcomeBefore.verdict_tag);
  assert.ok(altAfter1.raw_text.includes('LAYERS RULE VIOLATIONS (AFTER 1 SEND-BACK)'));

  // Pass 2: NO second layers send-back fires; advances directly to Reconsideration (`RECON_DONE`) or `ALT_FINALIZE`
  const cpAlt2 = await stageAltCure(cpAlt1, transportsAlt);
  assert.ok(
    cpAlt2.stage_cursor === 'ALT_FINALIZE' || cpAlt2.active_alt_pass?.wave_bj_phase === 'RECON_DONE',
    `expected ALT_FINALIZE or RECON_DONE after ALT_LAYERS_DONE, got stage=${cpAlt2.stage_cursor} phase=${cpAlt2.active_alt_pass?.wave_bj_phase}`,
  );
  assert.equal(
    altCalls.filter(c => c.stage.includes('LAYERS_SENDBACK')).length,
    1,
    'Alternate must NEVER receive a second layers send-back',
  );

  // (b) Clean alternate WITH all layers costs 0 layers send-back calls AND 0 extra ALT_CURE passes!
  const cleanAltStages: string[] = [];
  const transportsCleanAlt = makeMockTransports(req => {
    cleanAltStages.push(req.stage);
    return '{}';
  });
  const cpAltClean = makeTestCheckpoint([], { judgesLayersEnabled: true, stageCursor: 'ALT_CURE' });
  cpAltClean.request.bad_testimony_dashboard = { statement_enabled: false };
  cpAltClean.seats!.alternates = [
    { seat: 'alt_terra', fam: 'openai', api_model: 'gpt-6.1-terra', active: true },
  ];
  cpAltClean.active_alt_pass = {
    pass_num: 1,
    role: 'alternate',
    stage_name: 'ALTERNATE_PASS_1',
    pool: [{ seat: 'alt_terra', pe: null }],
    outcomes: [{ ...makeJudgeOutcome('alt_terra', makeCleanLedgerObjectLinks()), role: 'alternate' }],
    pending_sb: [],
    pending_late: [],
    wave_bj_phase: 'ALT_P6_DONE',
  };
  const cpAltCleanAfter = await stageAltCure(cpAltClean, transportsCleanAlt);
  assert.notEqual(
    cpAltCleanAfter.active_alt_pass?.wave_bj_phase,
    'ALT_LAYERS_DONE',
    'Clean alternate must NOT spend an extra ALT_LAYERS_DONE pass',
  );
  assert.equal(
    cleanAltStages.filter(s => s.includes('LAYERS_SENDBACK')).length,
    0,
    'Clean alternate must fire 0 layers send-back calls',
  );
  assert.equal(cpAltCleanAfter.active_alt_pass?.outcomes[0].layers_sendback, undefined);
});

test('P100-W2: a seated spare whose layers send-back is done goes to its second judging, not back into the statement step (WALL-18257 item 9)', async () => {
  const stages: string[] = [];
  const transports = makeMockTransports(req => {
    stages.push(req.stage);
    return '{}';
  });
  let cp = makeTestCheckpoint([], { stageCursor: 'ALT_CURE' });
  cp.request.judges_layers_rule = { enabled: true, consequence_enabled: true };
  cp.request.bad_testimony_dashboard = {
    enabled: true,
    statementEnabled: false,
    acknowledgmentEnabled: true,
    violationStatementsEnabled: true,
  };
  cp.seats!.alternates = [{ seat: 'alt_spark', fam: 'meta', api_model: 'meta-muse-spark-1.3', active: true }];
  cp.active_alt_pass = {
    pass_num: 1,
    role: 'alternate',
    stage_name: 'ALTERNATE_PASS_1',
    pool: [{ seat: 'alt_spark', pe: null }],
    outcomes: [{ ...makeJudgeOutcome('alt_spark', makeSparkRun77ShapeLedger()), role: 'alternate', phase2_call1_ack_missing: [1] }],
    pending_sb: [],
    pending_late: [],
    wave_bj_phase: 'ALT_P6_DONE',
  };
  // The statement step ran before the layers send-back; one line of it is still open for this spare.
  const path: string[] = [];
  for (let i = 0; i < 8 && cp.stage_cursor === 'ALT_CURE'; i++) {
    cp = await stageAltCure(cp, transports);
    path.push(String(cp.active_alt_pass?.wave_bj_phase ?? cp.stage_cursor));
  }
  assert.deepEqual(path.slice(0, 2), ['ALT_LAYERS_SENDBACK_DONE', 'ALT_LAYERS_DONE'], `path: ${path.join(' -> ')}`);
  assert.equal(cp.stage_cursor, 'ALT_FINALIZE', `path: ${path.join(' -> ')}`);
  assert.equal(stages.filter(s => s.endsWith('_V2')).length, 0, 'the statement step must not run after the layers send-back');
  assert.ok(stages.some(s => s.includes('SECOND')), `second judging must be called: ${stages.join(', ')}`);
});

test('P100-W3: one closing mark too many costs no judge its seat; a sheet that stays unreadable goes back with the place, and both replies are kept (Wall 18698)', async t => {
  olderSignedWords(t);
  const names = ['JUDGE_SHEET_CLOSING_MARKS_MENDED_ENABLED', 'JUDGE_SHEET_FAULT_PLACE_NAMED_ENABLED'];
  const was = names.map(n => process.env[n]);
  names.forEach(n => (process.env[n] = 'true'));
  try {
    const seatCfg = { seat: 'meta', fam: 'meta', api_model: 'meta-muse-spark-1.3', active: true };
    const cp = makeTestCheckpoint([], { judgesLayersEnabled: true });
    cp.canonical_checklist = {
      defender_links: [
        { id: 'D1', side: 'DEFENDER', num: 1, is_keystone: false, claim: 'a' },
        { id: 'D2', side: 'DEFENDER', num: 2, is_keystone: true, claim: 'b' },
      ],
      challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: false, claim: 'c' }],
      pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Luke 1:34', round: 'CR2' }],
      collisions: [{ id: 'P1', def_link: 'D1', chal_link: null, point: 'Luke 1:34' }],
    };
    const whole = JSON.stringify(withKeystoneList(makeCleanLedgerObjectLinks(), cp.rounds, cp.canonical_checklist));
    const at = whole.indexOf('}],"answer_checks"');
    assert.ok(at > 0);
    const surplus = `${whole.slice(0, at)}}${whole.slice(at)}`;
    const broken = whole.replace('"side":"DEFENDER",', '"side":"DEFENDER"');
    const base = [{ role: 'user', content: 'Judge user prompt' }];
    const asked: string[] = [];
    const answer = (text: string) => makeMockTransports(req => (asked.push(String(req.messages[req.messages.length - 1].content)), text));

    const read = await parseAndValidateWaveBjPass1(cp, seatCfg, 'panel', surplus, base, answer(''), 'PANEL_JUDGING', 'stop');
    assert.equal(read.mode, 'wave_bj');
    if (read.mode !== 'wave_bj') return;
    assert.equal(read.outcome.verdict_tag, 'HELD');
    assert.equal(read.outcome.raw_reply_as_given, surplus);
    assert.equal(read.outcome.raw_text.includes(surplus), false);
    const line = read.logs.find(l => l.item === 'CLOSING_MARK_MENDED');
    assert.ok(line?.cure_reason?.startsWith('CLOSING MARK MENDED BY CODE: } TAKEN OUT at links, item C1'), line?.cure_reason);

    const cut = await parseAndValidateWaveBjPass1(cp, seatCfg, 'panel', surplus, base, answer(''), 'PANEL_JUDGING', 'length');
    assert.equal(cut.mode === 'wave_bj' && cut.outcome.verdict_ledger, null, 'a cut reply is not mended');

    const first = await parseAndValidateWaveBjPass1(cp, seatCfg, 'panel', broken, base, answer(''), 'PANEL_JUDGING', 'stop');
    assert.ok(first.mode === 'wave_bj' && first.outcome.step2_pending_defects?.length);
    if (first.mode !== 'wave_bj') return;
    const curing = { ...cp, panel_judgments: [first.outcome], stage_cursor: 'PANEL_CURING' as const };
    curing.seats!.alternates = [{ seat: 'spare', fam: 'openai', api_model: 'gpt-6.1-sol', active: true }];
    const mended = await stagePanelCuring(curing, answer(surplus));
    assert.ok(asked[0].includes('The first fault is in "links", item D1'), asked[0].slice(0, 900));
    assert.equal(mended.panel_judgments[0]?.retry_reply_as_given, surplus);
    assert.equal(mended.removed_judge_replies, undefined);

    const lost = await stagePanelCuring({ ...curing, panel_judgments: [first.outcome] }, answer(broken));
    assert.equal(lost.stage_cursor, 'PANEL_RESERVE_SUB');
    assert.deepEqual(lost.removed_judge_replies?.map(r => [r.seat, r.first_reply, r.last_reply]), [['meta', broken, broken]]);
  } finally {
    names.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i])));
  }
});
