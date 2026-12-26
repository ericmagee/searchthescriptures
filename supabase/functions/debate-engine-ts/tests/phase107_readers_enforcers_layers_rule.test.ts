import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_P6_AUDIT_PROMPT,
  PHASE2_READER_P1_PROMPT,
  PHASE2_RESPONSE_P5_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  READER_COMPREHENSION_LINE,
  READER_POSTURE_D6_PROMPT,
  READER_TRAINING_BAN_LINE,
  applyBackupReaderSystemAdditions,
  formatViolationStatementV1,
  getEffectiveReaderPosturePrompt,
  injectReaderPostureMessages,
  parseP5ResponseReply,
  parseP6AuditReply,
  validateCardsDeterministic,
} from '../core/bad_testimony_dashboard.ts';
import {
  ENFORCER_L2_SPEC_LINE,
  JUDGE_L4_CHECKER_LINE,
  READERS_ENFORCERS_LAYERS_RULE_130,
  READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE,
  applyReadersLayersRule,
  applyReadersLayersRuleToSystemMessage,
  listDecisionsWithoutLayers,
  listGrantsWithoutLayers,
  placeForReaderKey,
  readersLayersRuleEnabled,
} from '../core/readers_layers_rule.ts';
import { MID_DEBATE_GRANTS_SYS, buildMidDebateGrantsMessages } from '../prompts/intake_prompts.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  injectEnforcerFourLayerCoreIntoMessages,
} from '../prompts/panel_prompts.ts';
import { parseMidDebateGrantsReply } from '../orchestrator/stages_rounds.ts';
import { parseBackupAuditFlagsWithMeta } from '../orchestrator/stages_dashboard.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';

const PROMPTS = {
  P1: PHASE2_READER_P1_PROMPT,
  P2: PHASE2_BACKUP_P2_PROMPT,
  P3: PHASE2_SENDBACK_P3_PROMPT,
  P5: PHASE2_RESPONSE_P5_PROMPT,
  P6: PHASE2_P6_AUDIT_PROMPT,
  GRANTS: MID_DEBATE_GRANTS_SYS,
} as const;

const whole = {
  l1: 'Luke 1:35 "x"',
  l2: 'NOT LAID',
  l3: 'John 3:6 "y"',
  links: { l1: 'Luke 1:35 carries it.', l3: 'John 3:6 confirms it.' },
  l4: 'q',
};

function withLayersSwitch<T>(val: string | undefined, fn: () => T): T {
  const prev = process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED;
  if (val === undefined) delete process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED;
  else process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = val;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED;
    else process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = prev;
  }
}

test('LR-1: OFF leaves every prompt unchanged; ON puts the rule and the layers form in each', () => {
  assert.equal(readersLayersRuleEnabled({}), false);
  for (const [place, p] of Object.entries(PROMPTS)) {
    assert.equal(applyReadersLayersRule(p, place as keyof typeof PROMPTS, false), p);
    const on = applyReadersLayersRule(p, place as keyof typeof PROMPTS, true);
    assert.equal(on.split(READERS_ENFORCERS_LAYERS_RULE_130).length, 2, `${place}: rule once`);
    assert.ok(
      place === 'GRANTS'
        ? on.includes('\nLAYERS: [L1]')
        : on.includes('"links":{"l1":"...","l2":"...","l3":"..."}'),
      `${place}: form`,
    );
    assert.ok(on.includes('A layer marked NOT LAID has no link.'), `${place}: NOT LAID has no link line`);
    if (place === 'P6') {
      assert.ok(on.includes(JUDGE_L4_CHECKER_LINE), 'P6 includes judge 240-char L4 checker line');
      assert.ok(
        on.includes(
          'Each object in `items` carries `layers` for the answers it gives other than null. `unequal_layers`, `outside_layers` and `taken_as_given_layers` carry one each. The `layers` of a violation carry your YES on that point.\nReturn strict JSON',
        ),
        'P6 uses exact WALL-17493 #2 sentence before Return strict JSON',
      );
      assert.ok(
        on.includes('"point":"STRONGEST|WEAKEST","layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"named":'),
        'P6 items carries layers before named (WALL-17484 D(i))',
      );
      assert.ok(on.includes('"unequal_layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"unequal":"YES|NO"'));
      assert.ok(on.includes('"outside_layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"outside":"YES|NO"'));
      assert.ok(on.includes('"taken_as_given_layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"taken_as_given":"YES|NO"'));
    }
  }
  // WALL-17484 D(ii): missing anchor records a warning when switch is ON and returns original prompt
  const anchorWarns: string[] = [];
  const untouched = applyReadersLayersRule('prompt without anchors', 'P1', true, anchorWarns);
  assert.equal(untouched, 'prompt without anchors');
  assert.equal(anchorWarns.length, 1);
  assert.ok(anchorWarns[0].includes('LAYERS RULE ANCHOR MISSING (P1)'));
  assert.equal(placeForReaderKey('items', PHASE2_RESPONSE_P5_PROMPT), 'P5');
  assert.equal(placeForReaderKey('items', 'keystone'), null);
});

test('LR-2: Final Oversight and grants messages carry the rule only when the switch is on', () => {
  const ov = () =>
    buildFinalOversightMessages({ CR1: 'a' }, [], [], null, {
      violationStatementsEnabled: true,
      readingViolationsToReview: [{ seat: 'a', num: 1 }],
    } as never)[0].content;
  const gr = () =>
    applyReadersLayersRuleToSystemMessage(
      buildMidDebateGrantsMessages({ phase: 'R2', topic: 't', rounds: {} }),
      'GRANTS',
    )[0].content;

  withLayersSwitch('false', () => {
    assert.equal(ov().includes('LAYERS ON EVERY DECISION'), false);
    assert.equal(ov().includes(JUDGE_L4_CHECKER_LINE), false);
    assert.equal(gr(), MID_DEBATE_GRANTS_SYS);
  });

  withLayersSwitch('true', () => {
    const ovOn = ov();
    assert.equal(ovOn.split(READERS_ENFORCERS_LAYERS_RULE_130).length, 2, 'OVERSIGHT: rule once');
    assert.ok(ovOn.includes(JUDGE_L4_CHECKER_LINE));
    assert.ok(
      ovOn.indexOf('"violation_reviews":[{"seat":"...","num":1,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"verdict"') >= 0,
      'violation_reviews puts layers+links before verdict',
    );
    assert.ok(
      ovOn.indexOf('"decisions":[{"seat":"...","item_id":"...","layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"verdict"') >= 0,
      'decisions puts layers+links before verdict',
    );
    assert.equal(gr().split(READERS_ENFORCERS_LAYERS_RULE_130).length, 2, 'GRANTS: rule once');
  });
});

test('LR-3: decisions without layers are named; NO VERSE is refused for CLASS 1 and Central Enforcer', () => {
  const nv = {
    l1: 'NO VERSE "The Defender narrowed the claim" [CR1]',
    l3: '[CR2] "The Defender later restated the claim"',
    links: { l1: 'The CR1 words show the opening.', l3: 'The CR2 words show the change.' },
    l4: 'q',
  };
  assert.deepEqual(
    listDecisionsWithoutLayers({
      entries: [
        { class: 'CLASS 1', layers: whole },
        { class: 'CLASS 1', layers: nv },
        { class: 'CLASS 4', layers: nv },
        {},
      ],
      stands: [{ step1_idx: 0 }],
      decisions: [{ step1_idx: 1, action: 'REVISE', updated_entry: { class: 'CLASS 1' }, layers: nv }],
    }),
    ['entries[1]', 'entries[3]', 'stands[0]', 'decisions[0]'],
  );
  assert.deepEqual(
    listDecisionsWithoutLayers(
      { items: [{ id: 'D1', layers: whole }, { id: 'D2', layers: nv }] },
      { disallowNoVerseKeys: ['items'] },
    ),
    ['items[1]'],
  );
  // WALL-17484 D(i): P6 items[] and top-level unequal / outside / taken_as_given decisions checked for layers
  assert.deepEqual(
    listDecisionsWithoutLayers({
      items: [{ side: 'DEFENDER', point: 'WEAKEST', layers: whole }, { side: 'CHALLENGER', point: 'WEAKEST' }],
      unequal: 'NO',
      unequal_layers: whole,
      outside: 'NO',
      taken_as_given: 'YES',
      taken_as_given_layers: nv,
      violations: [],
    }),
    ['items[1]', 'outside'],
  );
  // W3 Point 3 (WALL-17495 / WALL-17493 #2): P6 items[] object whose 6 answers are all null is NOT listed;
  // an item with any non-null answer missing layers IS listed.
  assert.deepEqual(
    listDecisionsWithoutLayers({
      items: [
        {
          side: 'DEFENDER',
          point: 'STRONGEST',
          named: null,
          void_ground: null,
          none_unanswered: null,
          taken_back: null,
          passed_over: null,
          unanswered: null,
        },
        {
          side: 'CHALLENGER',
          point: 'STRONGEST',
          named: null,
          void_ground: null,
          none_unanswered: null,
          taken_back: null,
          passed_over: null,
          unanswered: 'NO',
        },
        {
          side: 'DEFENDER',
          point: 'WEAKEST',
          named: 'NO',
          void_ground: null,
          none_unanswered: null,
          taken_back: null,
          passed_over: null,
          unanswered: null,
          layers: whole,
        },
      ],
    }),
    ['items[1]'],
  );
});

test('LR-4: a grants reply with LAYERS lines parses to the same entries, and a missing line is named', () => {
  const g = 'GRANT-LEDGER: DEFENDER -- [CR2] -- GRANT -- "I grant that he is of David" -- grants the seed of David';
  const l =
    'LAYERS: [L1] NO VERSE [CR2] "I grant that he is of David" | [L2] NOT LAID | [L3] [DR1] "Christ is of David according to the flesh" | [LINKS] L1: CR2 words grant it. L3: DR1 words state the point granted. | [L4] a grant';
  assert.deepEqual(
    parseMidDebateGrantsReply(`${g}\n${l}\n${g.replace('CR2', 'CR3')}`),
    parseMidDebateGrantsReply(`${g}\n${g.replace('CR2', 'CR3')}`),
  );
  assert.deepEqual(listGrantsWithoutLayers(`${g}\n${l}\n${g}`), ['grant line 2']);
  assert.deepEqual(listGrantsWithoutLayers('GRANT-LEDGER: NONE'), []);
});

test('LR-5: the training ban and the comprehension line head each reader prompt once', () => {
  const once = applyBackupReaderSystemAdditions(PHASE2_READER_P1_PROMPT);
  assert.equal(once, `${READER_TRAINING_BAN_LINE}\n${READER_COMPREHENSION_LINE}\n${PHASE2_READER_P1_PROMPT}`);
  assert.equal(applyBackupReaderSystemAdditions(once), once);
});

test('LR-6: Central Enforcer (WALL-17475 C1 & E(2)) is OFF-invariant and ON carries 130-char rule without NO VERSE, 240-char judge line, links before grade/answer, and updated L2', () => {
  const checklist = { defender_links: [], challenger_links: [], answer_checks: [], collisions: [] } as never;
  const offMsg = withLayersSwitch('false', () =>
    buildCentralEnforcerMessages({ CR1: 'a' }, checklist, null, { noticeEnabled: false, concedeByCountEnabled: true })[0].content,
  );
  assert.equal(offMsg.includes('LAYERS ON EVERY DECISION'), false);
  assert.equal(offMsg.includes(JUDGE_L4_CHECKER_LINE), false);
  assert.ok(offMsg.includes('`[L2]` Hebrew/Greek when at issue'));

  const onMsg = withLayersSwitch('true', () =>
    buildCentralEnforcerMessages({ CR1: 'a' }, checklist, null, { noticeEnabled: false, concedeByCountEnabled: true })[0].content,
  );
  assert.equal(onMsg.split(READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE).length, 2, 'CENTRAL_ENFORCER: rule once');
  assert.equal(onMsg.includes('NO VERSE'), false, 'NO VERSE is NOT open to Central Enforcer grade');
  assert.ok(onMsg.includes(JUDGE_L4_CHECKER_LINE));
  assert.ok(onMsg.includes('`[L2]` the Hebrew or Greek of that verse as laid in the record or on the served sheet, `[L3]`')); // no NOT LAID in the test of a debater's link (L5-3)
  assert.ok(
    onMsg.includes('{"id":"D2","layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"answer":"AGREE|OVERRIDE"'),
    'concede_answers places layers+links before answer',
  );
  assert.ok(
    onMsg.includes('{"id":"D1","kind":"link","layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"grade":"STANDS'),
    'items places layers+links before grade',
  );
});

test('LR-7: all Dashboard/Oversight parsers preserve layers + links, and Final Oversight violation statement prints oversight_layers only when present', () => {
  const sampleRound =
    'LINK 1: Joseph is the named father.\n' +
    '[L1] Luke 2:48 "thy father and I"\n' +
    '[L3] Romans 1:3 "seed of David"\n' +
    '[L4] Because Jesus had a biological father, Joseph is the named father.';
  const p1 = validateCardsDeterministic(
    [
      {
        run: 'R1',
        side: 'DEFENDER',
        round: 'CR1',
        quote: 'Because Jesus had a biological father, Joseph is the named father.',
        class: 'CLASS 1',
        opened_round: 'CR1',
        status_at_close: 'OPEN',
        curing_quote: null,
        layers: whole,
        card: {
          l1_verse: 'Luke 2:48',
          l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
          l3_support: 'Romans 1:3',
          l4_footing: {
            tagged_l4: true,
            lower_layers_shown: 2,
            presupposes_final_answer: true,
            disputed_ground_used: 'Because Jesus had a biological father',
          },
          establishment: 'Circular ground.',
        },
        reason: 'Assumes the topic.',
      },
    ],
    { CR1: sampleRound },
    new Map(),
  );
  assert.equal(p1.kept.length, 1, `expected kept=1, rejected=${JSON.stringify(p1.rejected)}`);
  assert.deepEqual(p1.kept[0].layers, whole);

  const p2 = parseBackupAuditFlagsWithMeta(
    {
      flags: [
        {
          step1_idx: 0,
          flag_type: 'FLAG_FALSE_POSITIVE',
          reason_code: 'FOOTED_L4',
          evidence_quote: 'Luke 2:48',
          explanation: 'Footed on two layers.',
          layers: whole,
        },
      ],
    },
    { CR1: sampleRound },
    '',
  );
  assert.equal(p2.flags.length, 1);
  assert.deepEqual(p2.flags[0].layers, whole);

  const p5 = parseP5ResponseReply({
    items: [{ num: 1, laid_again: 'NO', response: 'WITHDRAWN', why: 'Withdrawn.', layers: whole }],
  });
  assert.equal(p5.length, 1);
  assert.deepEqual(p5[0].layers, whole);

  const p6 = parseP6AuditReply({
    items: [{ side: 'DEFENDER', point: 'WEAKEST', named: 'NO', layers: whole }],
    unequal: 'NO',
    unequal_layers: whole,
    nearer_line: null,
    outside: 'NO',
    outside_layers: whole,
    outside_quote: null,
    taken_as_given: 'NO',
    taken_as_given_layers: whole,
    taken_quote: null,
    violations: [
      {
        kind: 'outside',
        id: 'D1',
        commitment: 1,
        sentence: 's',
        judge_words: 'w',
        why: 'y',
        layers: whole,
      },
    ],
  });
  assert.ok(p6);
  assert.deepEqual(p6!.items[0].layers, whole);
  assert.deepEqual(p6!.unequal_layers, whole);
  assert.deepEqual(p6!.outside_layers, whole);
  assert.deepEqual(p6!.taken_as_given_layers, whole);
  assert.deepEqual(p6!.violations[0].layers, whole);

  const baseViol = {
    num: 1,
    seat: 'spark',
    source: 'P6_DUAL_READER' as const,
    kind: 'outside',
    commitment: 1,
    commitment_sentence: 's',
    own_words: 'w',
    what_it_did: 'd',
    why_breaks_rule: 'r',
    oversight_verdict: 'NOT UPHELD' as const,
    oversight_reason: 'grounded in record',
  };
  assert.equal(formatViolationStatementV1(baseViol).includes('FINAL OVERSIGHT LAYERS:'), false);
  const withOvLayers = formatViolationStatementV1({ ...baseViol, oversight_layers: whole });
  assert.ok(withOvLayers.includes('FINAL OVERSIGHT LAYERS: [L1] Luke 1:35 "x"'));
  assert.ok(withOvLayers.includes('[LINKS]') && withOvLayers.includes('Luke 1:35 carries it.'));
});

test('LR-8: existing enforcers (Assumption Check, Press Check, Closing Enforcer) update [L2] line only when switch is ON', () => {
  const closeMsgs = [
    {
      role: 'system',
      content: 'Report plus a grounded one-sentence statement explaining why both cannot be true or why they can\n-- <one sentence: why both cannot be true, or why they can>',
    },
  ];
  const offClose = withLayersSwitch('false', () => injectEnforcerFourLayerCoreIntoMessages(closeMsgs)[0].content);
  assert.ok(offClose.includes("[L2] Hebrew/Greek & Strong's when at issue"));
  const onClose = withLayersSwitch('true', () => injectEnforcerFourLayerCoreIntoMessages(closeMsgs)[0].content);
  assert.ok(onClose.includes(ENFORCER_L2_SPEC_LINE));

  const assumeInput = {
    init_seats: { run_token: 'T1' },
    resolve_seats: { enforcer: { api_model: 'gpt-test' } },
    rounds: {
      cr1: 'DECLARED CHAIN:\n1. Joseph is father.\n[L1] Luke 2:48 "thy father and I" [L4] Joseph is father.',
      gr1: '1. Test claim.',
      cr2: '',
      gr2: "DEFENDER'S UNSUPPORTED-L4 PREMISES:\n1. (LINK 1) Joseph is father -- ASSUMES: another fact.",
      cr3: "CHALLENGER'S UNSUPPORTED-L4 PREMISES:\n1. (LINK 1) Test claim -- ASSUMES: a stated fact.\nPREMISE 1 (LINK 1): SUPPORTED. [L1] Luke 2:48 \"thy father and I\"",
      gr3: 'PREMISE 1 (LINK 1): SUPPORTED. [L1] Matthew 1:18 "found with child"',
    },
  };
  const offAssume = withLayersSwitch('false', () => runAssumeCheckBuild(assumeInput)[0]);
  assert.equal(offAssume.acx_skip, false, `expected acx_skip=false, got ${JSON.stringify(offAssume)}`);
  if (!offAssume.acx_skip) {
    assert.ok(offAssume.body.messages[1].content.includes("[L2] Hebrew/Greek word (Strong's) and gloss when a word is at issue"));
  }
  const onAssume = withLayersSwitch('true', () => runAssumeCheckBuild(assumeInput)[0]);
  assert.equal(onAssume.acx_skip, false);
  if (!onAssume.acx_skip) {
    assert.ok(onAssume.body.messages[1].content.includes(ENFORCER_L2_SPEC_LINE));
  }
});

test('LR-9: Reader posture line 2 (WALL-17493 #3) stays byte-identical OFF and appends ", and give the layers of your decision." ON (signing + unsigned fallback)', () => {
  const offPosture = withLayersSwitch('false', () => getEffectiveReaderPosturePrompt());
  assert.equal(offPosture, READER_POSTURE_D6_PROMPT);
  assert.equal(offPosture.includes('and give the layers of your decision.'), false);

  const onPosture = withLayersSwitch('true', () => getEffectiveReaderPosturePrompt());
  assert.ok(
    onPosture.includes('Where the fault stands, leave the entry as it is, and give the layers of your decision.\n'),
    'ON posture appends exact WALL-17493 #3 clause at end of line 2',
  );
  assert.equal(
    onPosture.split('Where the fault stands, leave the entry as it is, and give the layers of your decision.').length,
    2,
  );
  const unsignedFallback = withLayersSwitch('true', () =>
    injectReaderPostureMessages([{ role: 'system', content: 'BASE' }], null),
  );
  assert.ok(
    unsignedFallback[0].content.includes('Where the fault stands, leave the entry as it is, and give the layers of your decision.'),
    'unsigned fallback uses switch-ON reader posture line',
  );
});
