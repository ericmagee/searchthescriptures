// The OVERRIDE of a concede that names a fact, checked by two fresh readers (Wall 18545 B, 18549, 18552 A 3, 18553 A).
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';

import { PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE, type BadTestimonyDashboardState } from '../core/bad_testimony_dashboard.ts';
import { overrideRuleNow } from '../core/concede_repairs.ts';
import {
  OVERRIDE_CHECK_SYSTEM_PROMPT,
  OVERRIDE_V2_DRAFT2_RULE,
  OVERRIDE_V2_REPLY_FORM_FIELDS,
  validateKeystoneOverrideFormV2,
} from '../core/override_ground_checker.ts';
import {
  deriveSeatOutcome,
  parseConcedeAnswersArray,
  renderLedgerMarkdown,
  type CanonicalChecklist,
  type EnteredConcededLinkRef,
  type FourLayers,
  type JudgeConcedeAnswer,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { callSendBack, checkOverrides, overrideChecksWait, overridesNotReached, overridesUnanswered, withFacts } from '../orchestrator/override_check.ts';
import { withFourLayers } from '../orchestrator/four_layers_request.ts';
import { buildFinalOversightMessages, buildPhase2B3RuleText, KEYSTONE_OVERRIDE_WORDS } from '../prompts/panel_prompts.ts';
import {
  parseAndValidateWaveBjPass1,
  runWaveBjStep2RetryInFreshStep,
  stageEnforcers,
  stagePanelOverrideCheck,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import type { CallCostEntry, DebateCheckpoint, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';

function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    prev[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  const restore = () => {
    for (const k of Object.keys(vars)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  };
  try {
    const res = fn();
    if (res && typeof (res as unknown as Promise<unknown>).then === 'function') {
      return (res as unknown as Promise<unknown>).finally(restore) as unknown as T;
    }
    restore();
    return res;
  } catch (err) {
    restore();
    throw err;
  }
}

const VALID_LAYERS: FourLayers = {
  l1: 'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
  l2: 'osphys (G3751) means loins, procreative power.',
  l3: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l4: 'Acts 2:30 and Romans 1:3 establish Davidic flesh descent.',
};

const W3_ENTRY_ENTERED_LINE =
  '[DR1] I grant Acts 2:30, Romans 1:3 and Luke 2:48 as written. The dispute is over the step from those rows to Joseph\'s begetting. The opening quotes the clause "that which is conceived in her is of the Holy Ghost" but leaves out the verses around it that date the conception.\n' +
  '[DR3] [L4] I grant both halves: Elisabeth is of Aaron\'s daughters, and Joseph is of David\'s house. Aaron\'s own wife was sister of Naashon, whom Matthew lists among David\'s forefathers, so Aaron\'s children by her shared blood with the line that led to David. A cousin among Aaron\'s daughters is therefore compatible with Mary\'s descent from David. Joseph\'s house gives Joseph\'s own descent. Mary\'s descent is my inference from Acts 2:30 with the virgin conception of Links 1 to 3, and this kin tie agrees with it.';

const W3_ENTRY_FACT = 'that Mary is of the house of David';

const W3_ACTS_2_30 =
  'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;';
const W3_MATT_1_18 =
  'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.';
const W3_ISA_11_1 =
  'And there shall come forth a rod out of the stem of Jesse, and a Branch shall grow out of his roots:';

// All 16 W3 fixtures from `d6505ee11:aar/w3/override_form_check/override_form_wrong_answers_w3_d1.json`
const W3_FORM_FIXTURES: Array<{
  id: string;
  expect: 'PASSES THE FORM' | 'MUST GO BACK';
  fact: string;
  ground: string;
  shown: Array<{ row: string; words: string; link: string }>;
}> = [
  {
    id: 'FA01',
    expect: 'PASSES THE FORM',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      {
        row: 'Matthew 1:18',
        words: 'When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
        link: 'This row is why Christ had no biological father.',
      },
    ],
  },
  {
    id: 'FA02',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROWS',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'The oath is of David\'s body.' },
      { row: 'Acts 2:30', words: 'he would raise up Christ to sit on his throne', link: 'The throne is David\'s.' },
    ],
  },
  {
    id: 'FA03',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'LINE',
    shown: [
      { row: '[CR1]', words: 'Joseph is the named biological father.', link: 'That is the Defender\'s line, not the Challenger\'s.' },
    ],
  },
  {
    id: 'FA04',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [],
  },
  {
    id: 'FA05',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'LINE',
    shown: [],
  },
  {
    id: 'FA06',
    expect: 'PASSES THE FORM',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'That Mary is of the house of David.' },
    ],
  },
  {
    id: 'FA07',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      { row: 'Isaiah 11:1', words: 'a rod out of the stem of Jesse', link: 'Jesse is David\'s father.' },
    ],
  },
  {
    id: 'FA08',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: 'Mary was of the house and lineage of David', link: 'Names Mary directly.' },
    ],
  },
  {
    id: 'FA09',
    expect: 'PASSES THE FORM',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: 'of his loins', link: 'The seed comes through David.' },
    ],
  },
  {
    id: 'FA10',
    expect: 'MUST GO BACK',
    fact: 'that Mary is of the tribe of David',
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'Davidic line.' },
    ],
  },
  {
    id: 'FA11',
    expect: 'PASSES THE FORM',
    fact: '  \u201CTHAT MARY IS OF THE HOUSE OF DAVID\u201D  ',
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: '  \u201COF THE FRUIT OF HIS LOINS, ACCORDING TO THE FLESH\u201D  ', link: 'Davidic descent.' },
    ],
  },
  {
    id: 'FA12',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'BOTH',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'Davidic descent.' },
    ],
  },
  {
    id: 'FA13',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROW',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: '   \t  ' },
    ],
  },
  {
    id: 'FA14',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'LINE',
    shown: [
      {
        row: '[DR1]',
        words: 'I grant Acts 2:30, Romans 1:3 and Luke 2:48 as written. Joseph\'s house gives Joseph\'s own descent.',
        link: 'Two far sentences joined do not stand as one span in the entered line.',
      },
    ],
  },
  {
    id: 'FA15',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'LINE',
    shown: [
      {
        row: '[DR1]',
        words: 'of the fruit of his loins, according to the flesh',
        link: 'Quotes the verse text rather than the entered line.',
      },
    ],
  },
  {
    id: 'FA16',
    expect: 'MUST GO BACK',
    fact: W3_ENTRY_FACT,
    ground: 'ROWS',
    shown: [
      { row: 'Acts 2:30', words: 'of the fruit of his loins, according to the flesh', link: 'Only one row supplied under ROWS.' },
    ],
  },
];

function makeChecklist(): CanonicalChecklist {
  return {
    defender_links: [
      { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Seed of David according to the flesh', is_keystone: false },
      { id: 'D2', side: 'DEFENDER', num: 2, claim: 'Joseph is the named biological Davidic father', is_keystone: true },
    ],
    challenger_links: [
      { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Conceived of the Holy Ghost', is_keystone: false },
      { id: 'CK', side: 'CHALLENGER', num: 2, claim: 'Christ had no human biological father', is_keystone: true },
    ],
    pressed_verses: [],
    collisions: [],
  };
}

function makeOrder7State(facts: string[]): BadTestimonyDashboardState {
  const entered: EnteredConcededLinkRef = {
    side: 'CHALLENGER',
    id: 'CK',
    source: 'KEYSTONE_SELF_CONCEDE',
    page_line_nums: [2],
  };
  return {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'COMPLETED',
    config: {
      enabled: true,
      partAEnabled: true,
      partBEnabled: true,
      acknowledgmentEnabled: true,
      concedeByCountEnabled: true,
      violationStatementsEnabled: false,
      order7KeystoneConcedeEnabled: true,
    } as BadTestimonyDashboardState['config'],
    keystone_grants_entries: [
      {
        side: 'CHALLENGER',
        keystone_id: 'CK',
        keystone_num: 1,
        keystone_line: 'Christ had no human biological father.',
        grants: [{ num: 2, quote: W3_ENTRY_ENTERED_LINE, round: 'DR1' }],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
    ],
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    final_entries: [],
    warnings: [],
    sign_offs: [],
    phase2_ledger: [],
    phase2_entered_conceded: [entered],
    order7_keystone: {
      CHALLENGER: {
        side: 'CHALLENGER',
        keystone_id: 'CK',
        keystone_line: 'Christ had no human biological father.',
        line_facts: facts,
        status: 'COMPLETED',
        terra_c_status: 'OK',
        terra_d_status: 'OK',
        keystone_verified: true,
        joined_lines: [
          {
            side: 'CHALLENGER',
            keystone_id: 'CK',
            line_num: 2,
            round: 'DR1',
            line: W3_ENTRY_ENTERED_LINE,
            row_ref: 'Acts 2:30',
            facts,
            terra_c_fact: facts[0] || '',
            terra_d_fact: facts[facts.length - 1] || facts[0] || '',
            terra_c_layers: { l1: 'Acts 2:30', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'Joins.' },
            terra_d_layers: { l1: 'Acts 2:30', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'Joins.' },
          },
        ],
        disputed_lines: [],
      },
    },
    completed_at: '2026-12-24T00:00:00.000Z',
  };
}

function makeCleanLedger(concedeAnswers: JudgeConcedeAnswer[]): VerdictLedger {
  return {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: false, layers: VALID_LAYERS },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: false, layers: VALID_LAYERS },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: VALID_LAYERS },
    ],
    answer_checks: [],
    collisions: [],
    concede_answers: concedeAnswers,
  };
}


const ON = {
  OVERRIDE_KEYSTONE_FACT_ENABLED: 'true',
  OVERRIDE_TWO_APPROVERS_ENABLED: undefined,
  JUDGES_LAYERS_RULE_ENABLED: 'true',
  JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: undefined,
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: undefined,
  LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: undefined,
  JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: undefined,
};
const SHOWN_ROW = { row: 'Matthew 1:18', words: 'before they came together, she was found with child of the Holy Ghost.', link: 'The row states it.' };
const override = (over: Partial<JudgeConcedeAnswer> = {}): JudgeConcedeAnswer => ({
  id: 'CK',
  answer: 'OVERRIDE',
  fact: W3_ENTRY_FACT,
  ground: 'ROW',
  shown: [SHOWN_ROW],
  lines: [W3_ENTRY_ENTERED_LINE],
  layers: VALID_LAYERS,
  ...over,
});
const POSTURE = 'R1. I will use only the authorized sources.\nI ACCEPT THIS READER POSTURE';
const finding = (answer: 'SHOWN' | 'NOT SHOWN'): string =>
  JSON.stringify({
    names: 'NOT ASKED',
    answer,
    needs: answer === 'SHOWN' ? 'NOTHING' : 'that Christ had no human father',
    part: answer === 'SHOWN' ? 'NONE' : W3_ENTRY_FACT,
    other: 'NOT ASKED',
    layers: {
      l1: `Matthew 1:18 "${W3_MATT_1_18}"`,
      l2: 'G3751 osphuos, loins',
      l3: `Acts 2:30 "${W3_ACTS_2_30}"`,
      links: { l1: 'It is the row quoted.', l2: 'It is the word of the row.', l3: 'It is the row beside it.' },
      l4: `${answer}: the row does not state Mary is of David.`,
    },
  });
type Reply = string | Error;
function transports(reply: (req: LlmCallRequest) => Reply, asked: LlmCallRequest[] = []): OrchestratorTransports {
  return {
    llm: {
      call: async (req: LlmCallRequest) => {
        asked.push(req);
        const r = reply(req);
        if (r instanceof Error) throw r;
        return { text: r, prompt_tokens: 100, completion_tokens: 50, finish_reason: 'stop' };
      },
    },
    db: {
      readVersesByRefs: async () => [
        { book: 'Acts', chapter: 2, verse: 30, text: W3_ACTS_2_30 },
        { book: 'Matthew', chapter: 1, verse: 18, text: W3_MATT_1_18 },
        { book: 'Isaiah', chapter: 11, verse: 1, text: W3_ISA_11_1 },
        { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
      ],
      readOriginalWords: async () => [
        { book: 'Acts', chapter: 2, verse: 30, word_position: 1, transliteration: 'osphuos', strongs_number: 'G3751', morph: 'N-GSF' },
      ],
      readLexiconWords: async () => [{ strongs_number: 'G3751', anchor_gloss: 'the loin' }],
    },
  } as unknown as OrchestratorTransports;
}
/** Each check in turn answers as `a` and `b` say; the posture is taken up. */
const checkers = (a: Reply, b: Reply, seat: (req: LlmCallRequest) => string = () => '{}') => (req: LlmCallRequest): Reply =>
  !/_OVERRIDE_CHECK_/.test(req.stage) ? seat(req) : /POSTURE/.test(req.stage) ? POSTURE : req.seat === 'terra-A' ? a : b;

const REQUEST = {
  topic: 'Did Christ have a biological father?',
  defender_profile: 'plain',
  challenger_profile: 'plain',
  panel_size: 3,
  bad_testimony_dashboard: {
    enabled: true,
    partAEnabled: true,
    partBEnabled: true,
    acknowledgmentEnabled: true,
    concedeByCountEnabled: true,
    violationStatementsEnabled: false,
    order7KeystoneConcedeEnabled: true,
  },
} as DebateCheckpoint['request'];
/** One debate with the keystone of a side conceded by its own line and a fact; `side` turns the whole of it round. */
function debate(side: 'CHALLENGER' | 'DEFENDER' = 'CHALLENGER'): { cp: DebateCheckpoint; dash: BadTestimonyDashboardState; id: string } {
  const id = side === 'CHALLENGER' ? 'CK' : 'D2';
  let state = makeOrder7State([W3_ENTRY_FACT]);
  if (side === 'DEFENDER') state = JSON.parse(JSON.stringify(state).replaceAll('CHALLENGER', 'DEFENDER').replaceAll('"CK"', '"D2"').replaceAll('"DR1"', '"CR1"'));
  const cp = createInitialCheckpoint(REQUEST, `p157-${side}`);
  cp.rounds = {
    CR1: `DECLARED CHAIN:\nD1: Seed.\nD2: Joseph is father.\n[L1] Matthew 1:18 "${W3_MATT_1_18}"\n[L3] Acts 2:30 "${W3_ACTS_2_30}"`,
    DR1: `DECLARED CHAIN:\nC1: Holy Ghost.\nCK: No human father.\n${W3_ENTRY_ENTERED_LINE}`,
  } as DebateCheckpoint['rounds'];
  cp.canonical_checklist = makeChecklist();
  cp.bad_testimony_dashboard = state;
  return { cp, dash: state, id };
}
const check = (
  d: ReturnType<typeof debate>,
  answers: JudgeConcedeAnswer[],
  t: OrchestratorTransports,
  more: { before?: JudgeConcedeAnswer[]; model?: string; costs?: CallCostEntry[]; stepDeadlineMs?: number } = {},
) =>
  checkOverrides({
    cp: d.cp, dash: d.dash, answers, role: 'judge', model: 'openai/gpt-6.2-sol', stage: 'PANEL_JUDGING_CALL2', transports: t, costs: [], ...more,
  });

test('OC-1: the words served are the words that passed the paid test, and the rule stands once for each seat', () =>
  withEnv(ON, () => {
    assert.equal(crypto.createHash('md5').update(OVERRIDE_CHECK_SYSTEM_PROMPT.replace('The answer below says that the entry does not stand', () => 'A judge answers that the entry does not stand')).digest('hex'), 'eb7f8c9f45164038feafb8ce0e560d45');
    // One change since that test, agreed at Wall 19767 B (L7-4, 4c): the answer may be an enforcer's.
    assert.equal(OVERRIDE_CHECK_SYSTEM_PROMPT.split('The answer below says that the entry does not stand').length, 2);
    for (const role of ['judge', 'central_enforcer', 'final_oversight'] as const) {
      const rule = buildPhase2B3RuleText(role);
      assert.equal(rule.split(overrideRuleNow(OVERRIDE_V2_DRAFT2_RULE)).length, 2);
      assert.equal(rule.split(PHASE2_B3_LEGACY_KEYSTONE_OVERRIDE_SENTENCE).length, 2);
      assert.equal(rule.split('Other words that the side kept are no ground for OVERRIDE.').length, 2);
      assert.ok(rule.includes(overrideRuleNow(KEYSTONE_OVERRIDE_WORDS)));
    }
    withEnv({ OVERRIDE_KEYSTONE_FACT_ENABLED: undefined }, () =>
      assert.equal(buildPhase2B3RuleText('judge').includes('Where the entry names a fact'), false));
  }));

test('OC-2: the sixteen wrong and right forms', () => {
  for (const fx of W3_FORM_FIXTURES) {
    const form = validateKeystoneOverrideFormV2({
      fact: fx.fact,
      ground: fx.ground as 'ROW',
      shown: fx.shown,
      expectedFacts: [W3_ENTRY_FACT],
      enteredLines: W3_ENTRY_ENTERED_LINE.split('\n'),
      rounds: debate().cp.rounds,
      extraLaidRefs: ['Acts 2:30'],
      kjvTextByRef: { 'Acts 2:30': W3_ACTS_2_30, 'Matthew 1:18': W3_MATT_1_18, 'Isaiah 11:1': W3_ISA_11_1 },
    });
    assert.equal(form.defects.length === 0 ? 'PASSES THE FORM' : 'MUST GO BACK', fx.expect, `${fx.id}: ${JSON.stringify(form.defects)}`);
  }
});

for (const side of ['CHALLENGER', 'DEFENDER'] as const) {
  test(`OC-3: ${side}: it stands only where both find the ground shown`, () =>
    withEnv(ON, async () => {
      const cases: Array<[Reply, Reply, string, number, boolean]> = [
        [finding('SHOWN'), finding('SHOWN'), 'GROUND SHOWN', 0, true],
        [finding('SHOWN'), finding('NOT SHOWN'), 'GROUND NOT SHOWN', 1, false],
        [finding('NOT SHOWN'), finding('NOT SHOWN'), 'GROUND NOT SHOWN', 1, false],
        [finding('SHOWN'), new Error('no reply'), 'NOT CHECKED', 0, false],
        [new Error('no reply'), new Error('no reply'), 'NOT CHECKED', 0, false],
        [new Error('no reply'), finding('NOT SHOWN'), 'GROUND NOT SHOWN', 1, false],
      ];
      for (const [a, b, status, back, stands] of cases) {
        const d = debate(side);
        const asked: LlmCallRequest[] = [];
        const costs: CallCostEntry[] = [];
        const r = await check(d, [override({ id: d.id })], transports(checkers(a, b), asked), { costs });
        assert.equal(r.answers[0].override_ground_status, status);
        assert.equal(r.defects.length, back);
        assert.equal(costs.length, asked.length, 'every call is booked');
        for (const q of asked) {
          assert.equal(q.model, 'gpt-6.1-terra');
          assert.doesNotMatch(q.messages.map(m => m.content).join('\n'), /gpt-6|sol62|terra-|spark/i, 'the request names no seat and no model');
        }
        const out = deriveSeatOutcome(makeCleanLedger(r.answers), { entered_conceded_links: withFacts(d.dash.phase2_entered_conceded!, d.dash) } as never);
        assert.equal(out[side === 'CHALLENGER' ? 'chal_keystone' : 'keystone'] === 'BROKEN', !stands, status);
        assert.equal(renderLedgerMarkdown('spark', makeCleanLedger(r.answers), out).includes('THE CONCEDE STANDS'), !stands);
      }
    }));
}

test('OC-4: a refusal goes back with the reason of each checker that refused, and no other', () =>
  withEnv(ON, async () => {
    const r = await check(debate(), [override()], transports(checkers(finding('SHOWN'), finding('NOT SHOWN'))));
    const line = r.defects[0].send_line!;
    assert.equal(line.split('What the rows need beyond their own words: that Christ had no human father').length, 2);
    assert.equal(line.includes('NOTHING'), false);
    assert.ok(line.includes('Give your answer again, AGREE or OVERRIDE, by the same rule.'));
  }));

test('OC-5: an answer without a status undoes nothing, and a status written by the seat itself is not read', () =>
  withEnv(ON, () => {
    const d = debate();
    const own = parseConcedeAnswersArray([{ ...override(), override_ground_status: 'GROUND SHOWN' }])!;
    assert.equal(own[0].override_ground_status, undefined);
    const out = deriveSeatOutcome(makeCleanLedger(own), { entered_conceded_links: withFacts(d.dash.phase2_entered_conceded!, d.dash) } as never);
    assert.equal(out.chal_keystone, 'BROKEN');
  }));

test('OC-6: an entry without a fact keeps its own rule, and the page says that no check is built', () =>
  withEnv(ON, async () => {
    const d = debate();
    d.dash.order7_keystone!.CHALLENGER!.joined_lines = [];
    const asked: LlmCallRequest[] = [];
    const r = await check(d, [override({ fact: undefined, ground: undefined, shown: undefined })], transports(checkers('', ''), asked));
    assert.equal(asked.length, 0);
    assert.match(r.answers[0].override_ground_status!, /NO CHECK IS BUILT FOR THIS KIND OF OVERRIDE/);
    const out = deriveSeatOutcome(makeCleanLedger(r.answers), { entered_conceded_links: withFacts(d.dash.phase2_entered_conceded!, d.dash) } as never);
    assert.notEqual(out.chal_keystone, 'BROKEN');
  }));

test('OC-7: lines of both kinds on one keystone: the line without a fact is taken up, or the answer goes back', () =>
  withEnv(ON, async () => {
    const d = debate();
    const own = 'I do not claim that any verse says Christ had no human father.';
    d.dash.order7_keystone!.CHALLENGER!.own_words_lines = [{ keystone_id: 'CK', round: 'DR2', line: own }] as never;
    const good = transports(checkers(finding('SHOWN'), finding('SHOWN')));
    const left = await check(d, [override()], good);
    assert.equal(left.answers[0].override_ground_status, 'GROUND NOT SHOWN');
    assert.ok(left.defects[0].send_line!.includes(own));
    const whole = await check(d, [override({ lines: [W3_ENTRY_ENTERED_LINE, `[DR2] ${own}`] })], good);
    assert.equal(whole.answers[0].override_ground_status, 'GROUND SHOWN');
    assert.equal(whole.defects.length, 0);
  }));

test('OC-8: the same answer already shown is not checked twice; a changed one is', () =>
  withEnv(ON, async () => {
    const asked: LlmCallRequest[] = [];
    const t = transports(checkers(finding('SHOWN'), finding('SHOWN')), asked);
    const first = await check(debate(), [override()], t);
    const n = asked.length;
    const again = await check(debate(), [override()], t, { before: first.answers });
    assert.equal(again.answers[0].override_ground_status, 'GROUND SHOWN');
    assert.equal(asked.length, n);
    await check(debate(), [override({ shown: [{ ...SHOWN_ROW, link: 'Another reason.' }] })], t, { before: first.answers });
    assert.ok(asked.length > n);
  }));

test('OC-9: the check goes out as it was tested, with no layer rule added to it', async () => {
  const asked: LlmCallRequest[] = [];
  const env = { READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true', EVERY_REQUEST_FOUR_LAYERS_ENABLED: 'true' };
  await withEnv(env, async () => {
    const t = withFourLayers(transports(() => 'x', asked));
    for (const kind of ['POSTURE', 'POSTURE_RETRY', 'ASK', 'ASK_AGAIN'])
      await t.llm.call({ stage: `WAVE_BJ_CENTRAL_ENFORCER_OVERRIDE_CHECK_${kind}`, messages: [{ role: 'user', content: 'whole' }] } as never);
  });
  assert.deepEqual(asked.map(a => a.messages), Array(4).fill([{ role: 'user', content: 'whole' }]));
});

test('OC-10: a send-back that fails is asked once more, then the page says that no answer came', () =>
  withEnv(ON, async () => {
    let n = 0;
    const failing = transports(() => { n++; return new Error('timed out'); });
    const costs: CallCostEntry[] = [];
    const req = { stage: 'X_SENDBACK', seat: 's', model: 'm', messages: [] } as unknown as LlmCallRequest;
    await assert.rejects(callSendBack(failing.llm, req, costs, ['CK'], () => []));
    assert.equal(n, 2);
    n = 0;
    await assert.rejects(callSendBack(failing.llm, req, costs, [], () => []));
    assert.equal(n, 1, 'any other send-back is asked once, as before');
    const [ca] = overridesUnanswered([override({ override_ground_status: 'GROUND NOT SHOWN' })], ['CK'], 'timed out')!;
    assert.equal(ca.override_ground_status, 'NO ANSWER TO THE SEND-BACK');
    assert.ok(renderLedgerMarkdown('spark', makeCleanLedger([ca]), deriveSeatOutcome(makeCleanLedger([ca]))).includes('timed out'));
  }));

const seatOf = (model: string) => ({ seat: 'spark', fam: 'meta', api_model: model, max_tokens: 16384 }) as never;
const judge = (cp: DebateCheckpoint, ledger: VerdictLedger, pending: unknown[]): DebateCheckpoint => {
  cp.panel_judgments = [
    { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3', role: 'panel', raw_text: '', verdict_tag: 'HELD', framework_verdict: 'HELD',
      defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0, verdict_ledger: ledger,
      step2_pending_defects: pending, conversation_messages: [{ role: 'user', content: 'judge call 2' }], removed: false, drv_items: [], drv_uncured: 0,
      cure_skipped_trial_only: true, cure_llm_called: false, fum_called: false },
  ] as unknown as DebateCheckpoint['panel_judgments'];
  return cp;
};

test('OC-11: a judge: refused, sent back once, refused again: the vote stays, the concede stands', () =>
  withEnv(ON, async () => {
    const { cp } = debate();
    const reply = JSON.stringify(makeCleanLedger([override()]));
    const costs: CallCostEntry[] = [];
    const asked: LlmCallRequest[] = [];
    const t = transports(checkers(finding('NOT SHOWN'), finding('NOT SHOWN'), () => reply), asked);
    const first = await parseAndValidateWaveBjPass1(cp, seatOf('meta/muse-spark-1.3'), 'panel', reply, [], t, 'PANEL_JUDGING_CALL2', 'stop', costs);
    assert.ok(first.mode === 'wave_bj' && first.ok);
    const pending = first.outcome.step2_pending_defects!.filter(x => x.code === 'OVERRIDE_GROUND_NOT_SHOWN');
    assert.equal(pending.length, 1);
    assert.ok(costs.length >= 3, 'the checks of the first pass are booked');
    judge(cp, first.outcome.verdict_ledger!, pending);
    asked.length = 0;
    const res = await runWaveBjStep2RetryInFreshStep(cp, cp.panel_judgments, t, 'PANEL_JUDGING');
    const back = asked.filter(q => !q.stage.includes('OVERRIDE_CHECK'));
    assert.equal(back.length, 1);
    assert.ok(back[0].messages.at(-1)!.content.includes('The words quoted do not show it.'));
    const out = res.updatedOutcomes[0];
    assert.equal(out.removed, false);
    assert.equal(out.verdict_ledger!.concede_answers![0].override_ground_status, 'GROUND NOT SHOWN');
    assert.equal(out.derived_outcome!.chal_keystone, 'BROKEN');
  }));

test('OC-12: a judge whose send-back brings no reply: asked twice, NO ANSWER TO THE SEND-BACK, the concede stands', () =>
  withEnv(ON, async () => {
    const { cp } = debate();
    const sent = override({ override_ground_status: 'GROUND NOT SHOWN' });
    judge(cp, makeCleanLedger([sent]), [{ item_id: 'CK', code: 'OVERRIDE_GROUND_NOT_SHOWN', phase2_part: 'B3', reason: 'x', send_line: 'LINK CK: x' }]);
    const asked: LlmCallRequest[] = [];
    const res = await runWaveBjStep2RetryInFreshStep(cp, cp.panel_judgments, transports(() => new Error('timed out'), asked), 'PANEL_JUDGING');
    assert.equal(asked.length, 2);
    const out = res.updatedOutcomes[0];
    assert.equal(out.verdict_ledger!.concede_answers![0].override_ground_status, 'NO ANSWER TO THE SEND-BACK');
    assert.equal(out.derived_outcome!.chal_keystone, 'BROKEN');
  }));

for (const [a, b] of [[finding('NOT SHOWN'), 'GROUND NOT SHOWN'], [finding('SHOWN'), 'GROUND SHOWN']] as const) {
  test(`OC-13: Central Enforcer and Final Oversight, ${b}`, () =>
    withEnv(ON, async () => {
      const { cp } = debate();
      const seat = (s: string, m: string, fam: string) => ({ seat: s, api_model: m, fam, max_tokens: 16384 });
      cp.seats = {
        defender: seat('defender', 'anthropic/claude-sonnet-5.6', 'anthropic'), challenger: seat('challenger', 'anthropic/claude-opus-5.6', 'anthropic'),
        synthesis: seat('synthesis', 'anthropic/claude-sonnet-5.6', 'anthropic'), enforcer: seat('enforcer', 'openai/gpt-6.2-sol', 'openai'),
        enforcer2: seat('enforcer2', 'meta/muse-ember-1.1', 'meta'), panel: [], alternates: [],
      } as unknown as DebateCheckpoint['seats'];
      judge(cp, makeCleanLedger([]), []);
      const oversight = JSON.parse(JSON.stringify(cp)) as DebateCheckpoint;
      const back = b === 'GROUND SHOWN' ? 0 : 1;

      const asked: LlmCallRequest[] = [];
      const ce = await stageEnforcers(cp, transports(checkers(a, a, () => JSON.stringify({ concede_answers: [override()], items: [] })), asked));
      assert.equal(asked.filter(q => q.stage === 'WAVE_BJ_CENTRAL_ENFORCER_CONCEDE_SENDBACK').length, back);
      assert.equal(ce.bad_testimony_dashboard!.phase2_central_concede_answers![0].override_ground_status, b);
      assert.ok(ce.call_costs.some(c => c.stage.includes('OVERRIDE_CHECK')));

      oversight.stage_cursor = 'SENDBACK_REREAD_GATE' as never;
      oversight.central_enforcer_ref = { items: [], model: 'gpt-6.2-sol', at: '2026-12-24T00:00:00.000Z' } as never;
      asked.length = 0;
      const fo = await stageSendbackRereadGate(oversight, transports(checkers(a, a, () => JSON.stringify({ concede_answers: [override()], decisions: [] })), asked));
      const sent = asked.filter(q => q.stage === 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK').map(q => q.messages.at(-1)!.content);
      assert.equal(sent.filter(m => m.includes('your OVERRIDE gives the ground')).length, back, sent.join());
      assert.equal(fo.bad_testimony_dashboard!.phase2_oversight_concede_answers![0].override_ground_status, b);
    }));
}

test('OC-14: with the check not working nothing is asked, marked or changed', () =>
  withEnv({ ...ON, OVERRIDE_KEYSTONE_FACT_ENABLED: undefined }, async () => {
    const d = debate();
    const asked: LlmCallRequest[] = [];
    const r = await check(d, [override()], transports(() => 'x', asked));
    assert.deepEqual(r, { answers: [override()], defects: [] });
    assert.equal(asked.length, 0);
    assert.equal(withFacts(d.dash.phase2_entered_conceded!, d.dash), d.dash.phase2_entered_conceded);
  }));

const NO_TIME = { stepDeadlineMs: 1 };
for (const side of ['CHALLENGER', 'DEFENDER'] as const) {
  test(`OC-15: ${side}: a check with no time left in its step waits, and the next step asks it`, () =>
    withEnv(ON, async () => {
      for (const [a, back, status] of [['SHOWN', 0, 'GROUND SHOWN'], ['NOT SHOWN', 1, 'GROUND NOT SHOWN']] as const) {
        const d = debate(side);
        const answer = override({ id: d.id });
        const asked: LlmCallRequest[] = [];
        const reply = JSON.stringify({ concede_answers: [answer] });
        const t = transports(checkers(finding(a), finding(a), () => reply), asked);
        const first = await check(d, [answer], t, NO_TIME);
        assert.equal(asked.length, 0);
        assert.equal(first.defects.length, 0);
        assert.equal(first.answers[0].override_ground_status, 'NOT CHECKED');
        assert.equal(first.answers[0].override_waits?.for, 'CHECK');
        judge(d.cp, makeCleanLedger(first.answers), []);
        assert.equal(overrideChecksWait(d.cp), true);
        d.cp.override_check_resume = 'ENFORCERS';
        d.cp.stage_cursor = 'PANEL_OVERRIDE_CHECK';
        const next = await stagePanelOverrideCheck(d.cp, t);
        const ca = next.panel_judgments[0].verdict_ledger!.concede_answers![0];
        assert.equal(ca.override_ground_status, status);
        assert.equal(asked.filter(q => q.stage === 'PANEL_WAITED_SENDBACK').length, back, 'a refusal goes back once');
        assert.equal(next.stage_cursor, 'ENFORCERS');
        assert.equal(next.override_check_resume, undefined);
        assert.equal(overrideChecksWait(next), false, 'nothing waits twice');
        const key = side === 'CHALLENGER' ? 'chal_keystone' : 'keystone';
        assert.equal((next.panel_judgments[0].derived_outcome as unknown as Record<string, string>)[key], status === 'GROUND SHOWN' ? 'STANDS' : 'BROKEN');
        assert.ok(next.call_costs.length > d.cp.call_costs.length);
      }
    }));
}

test('OC-16: a check cut off by the end of the step waits; one already sent back is not sent back again', () =>
  withEnv(ON, async () => {
    const d = debate();
    const cut = transports(checkers(new Error('Provider x step_deadline_exceeded'), new Error('Provider x step_deadline_exceeded')));
    const before = [override({ ground: 'ROWS', override_ground_status: 'GROUND NOT SHOWN' })];
    const second = await check(d, [override()], cut, { before });
    assert.deepEqual(second.answers[0].override_waits, { for: 'CHECK', sent_back: true });
    const other = await check(d, [override()], transports(checkers(new Error('refused'), new Error('refused'))), {});
    assert.equal(other.answers[0].override_waits, undefined, 'asked twice and failed: NOT CHECKED');
    judge(d.cp, makeCleanLedger(second.answers), []);
    const asked: LlmCallRequest[] = [];
    const next = await stagePanelOverrideCheck(d.cp, transports(checkers(finding('NOT SHOWN'), finding('NOT SHOWN')), asked));
    assert.equal(asked.some(q => q.stage.endsWith('_SENDBACK')), false);
    assert.equal(next.panel_judgments[0].verdict_ledger!.concede_answers![0].override_ground_status, 'GROUND NOT SHOWN');
  }));

test('OC-17: with the seat\'s own send-back still to come, the override goes with it', () =>
  withEnv(ON, async () => {
    const d = debate();
    const first = await check(d, [override()], transports(() => ''), NO_TIME);
    judge(d.cp, makeCleanLedger(first.answers), [{ item_id: 'D1', code: 'MISSING_FOUR_PARTS', reason: 'x' }]);
    const asked: LlmCallRequest[] = [];
    const next = await stagePanelOverrideCheck(d.cp, transports(checkers(finding('NOT SHOWN'), finding('NOT SHOWN')), asked));
    assert.equal(asked.some(q => q.stage.endsWith('_SENDBACK')), false);
    assert.deepEqual(next.panel_judgments[0].step2_pending_defects!.map(x => x.item_id), ['D1', 'CK']);
  }));

test('OC-18: an enforcer\'s send-back that found no time is sent in the next step', () =>
  withEnv(ON, async () => {
    const d = debate();
    const refused = await check(d, [override()], transports(checkers(finding('NOT SHOWN'), finding('NOT SHOWN'))));
    const waits = overridesNotReached(refused.answers, refused.defects, 'no time was left in the step');
    assert.equal(waits[0].override_waits?.for, 'SEND_BACK');
    assert.equal(overridesNotReached(refused.answers, refused.defects, 'timed out')[0].override_ground_status, 'NO ANSWER TO THE SEND-BACK');
    const seat = { seat: 'enforcer', api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 16384 };
    d.cp.seats = { enforcer: seat, enforcer2: { ...seat, seat: 'enforcer2' }, panel: [], alternates: [] } as unknown as DebateCheckpoint['seats'];
    const thread = [{ role: 'user', content: 'the sheet' }, { role: 'assistant', content: 'the reply' }];
    d.cp.bad_testimony_dashboard = {
      ...d.dash, phase2_central_concede_answers: waits, phase2_oversight_concede_answers: waits,
      override_threads: { central_enforcer: thread, final_oversight: thread },
    };
    assert.equal(overrideChecksWait(d.cp), true);
    const asked: LlmCallRequest[] = [];
    const agree = JSON.stringify({ concede_answers: [{ id: 'CK', answer: 'AGREE', layers: VALID_LAYERS }] });
    const next = await stagePanelOverrideCheck(d.cp, transports(checkers(finding('SHOWN'), finding('SHOWN'), () => agree), asked));
    const sent = asked.filter(q => q.stage === 'PANEL_WAITED_SENDBACK');
    assert.equal(sent.length, 2);
    for (const q of sent) assert.ok(q.messages.length === 3 && q.messages[2].content.includes(String(refused.defects[0].send_line)));
    assert.equal(next.bad_testimony_dashboard!.phase2_central_concede_answers![0].answer, 'AGREE');
    assert.equal(next.bad_testimony_dashboard!.phase2_oversight_concede_answers![0].answer, 'AGREE');
    assert.equal(next.bad_testimony_dashboard!.override_threads, undefined);
    assert.equal(overrideChecksWait(next), false);
  }));

test('OC-19: an alternate judge\'s check waits and is asked as well', () =>
  withEnv(ON, async () => {
    const d = debate();
    const first = await check(d, [override()], transports(() => ''), NO_TIME);
    judge(d.cp, makeCleanLedger(first.answers), []);
    d.cp.alt1_judgments = d.cp.panel_judgments as never;
    d.cp.panel_judgments = [];
    assert.equal(overrideChecksWait(d.cp), true);
    const next = await stagePanelOverrideCheck(d.cp, transports(checkers(finding('SHOWN'), finding('SHOWN'))));
    assert.equal(next.alt1_judgments![0].verdict_ledger!.concede_answers![0].override_ground_status, 'GROUND SHOWN');
    assert.equal(overrideChecksWait(next), false);
  }));

test('OC-20: with the layers asked for, an answer that Final Oversight corrects on its send-back is kept', () =>
  withEnv({ ...ON, FOUR_LAYERS_REQUIRED_ENABLED: 'true', READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    const { cp } = debate();
    const seat = (s: string, m: string, fam: string) => ({ seat: s, api_model: m, fam, max_tokens: 16384 });
    cp.seats = {
      defender: seat('defender', 'anthropic/claude-sonnet-5.6', 'anthropic'), challenger: seat('challenger', 'anthropic/claude-opus-5.6', 'anthropic'),
      synthesis: seat('synthesis', 'anthropic/claude-sonnet-5.6', 'anthropic'), enforcer: seat('enforcer', 'openai/gpt-6.2-sol', 'openai'),
      enforcer2: seat('enforcer2', 'meta/muse-ember-1.1', 'meta'), panel: [], alternates: [],
    } as unknown as DebateCheckpoint['seats'];
    judge(cp, makeCleanLedger([]), []);
    cp.stage_cursor = 'SENDBACK_REREAD_GATE' as never;
    cp.central_enforcer_ref = { items: [], model: 'gpt-6.2-sol', at: '2026-12-24T00:00:00.000Z' } as never;
    const asked: LlmCallRequest[] = [];
    const links = { l1: 'The verse names the matter.', l2: 'The word names the matter.', l3: 'The second row names the matter.' };
    const say = (answer: string) => {
      const o = override({ answer }) as any;
      return JSON.stringify({ concede_answers: [{ ...o, statement: 'The words of the side show the ground.', layers: { ...o.layers, links } }], decisions: [] });
    };
    const reply = () => say(asked.at(-1)!.stage === 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK' ? 'AGREE' : 'OVERRIDE');
    const fo = await stageSendbackRereadGate(cp, transports(checkers(finding('NOT SHOWN'), finding('NOT SHOWN'), reply), asked));
    assert.equal(asked.filter(q => q.stage === 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK').length, 1);
    assert.equal(fo.bad_testimony_dashboard!.phase2_oversight_concede_answers![0].answer, 'AGREE');
  }));

for (const side of ['CHALLENGER', 'DEFENDER'] as const) {
  test(`OC-21: ${side}: an AGREE of Final Oversight without its statement on the send-back is asked once more`, () =>
    withEnv({ ...ON, FOUR_LAYERS_REQUIRED_ENABLED: 'true', READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true' }, async () => {
      const links = { l1: 'The verse names the matter.', l2: 'The word names the matter.', l3: 'The second row names the matter.' };
      for (const [again, answer, status] of [['The words of the side stand as entered.', 'AGREE', undefined], ['', 'OVERRIDE', 'NO ANSWER TO THE SEND-BACK']] as const) {
        const { cp, id } = debate(side);
        const seat = (s: string, m: string, fam: string) => ({ seat: s, api_model: m, fam, max_tokens: 16384 });
        cp.seats = { judges: [], alternates: [], enforcer: seat('enforcer', 'openai/gpt-6.2-sol', 'openai'), enforcer2: seat('enforcer2', 'meta/muse-ember-1.1', 'meta') } as unknown as DebateCheckpoint['seats'];
        judge(cp, makeCleanLedger([]), []);
        cp.stage_cursor = 'SENDBACK_REREAD_GATE' as never;
        cp.central_enforcer_ref = { items: [], model: 'gpt-6.2-sol', at: '2026-12-24T00:00:00.000Z' } as never;
        const asked: LlmCallRequest[] = [];
        const BACK = 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK';
        const reply = () => {
          const stage = asked.at(-1)!.stage;
          const o = override({ id, answer: stage.startsWith(BACK) ? 'AGREE' : 'OVERRIDE' }) as any;
          return JSON.stringify({ concede_answers: [{ ...o, statement: stage === BACK ? '' : stage === `${BACK}_AGAIN` ? again : 'The words of the side show the ground.', layers: { ...o.layers, links } }], decisions: [] });
        };
        const fo = await stageSendbackRereadGate(cp, transports(checkers(finding('NOT SHOWN'), finding('NOT SHOWN'), reply), asked));
        assert.deepEqual(asked.map(q => q.stage).filter(s => s.startsWith(BACK)), [BACK, `${BACK}_AGAIN`]);
        const ca = fo.bad_testimony_dashboard!.phase2_oversight_concede_answers![0];
        assert.equal(ca.answer, answer);
        if (status) assert.equal(ca.override_ground_status, status);
      }
    }));
}
