import { carrierFactsEnabled } from '../core/carrier_facts.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import {
  buildUserPromptOrder7Sort,
  classifyOrder7SortItemLayers,
  coerceOrder7LinksToObject,
  evaluateOrder7KeystoneJoin,
  evaluateOrder7SortAgreement,
  extractOrder7KeystoneRefs,
  formatDashboardPartABlock,
  formatOrder7SortItemLine,
  getEffectiveOrder7KeystoneSystemPrompt,
  getEffectiveOrder7SortSystemPrompt,
  hasValidOrder7Layers,
  ORDER7_LINKS_RULE_LINE,
  ORDER7_V2_KEYSTONE_SYSTEM_PROMPT,
  ORDER7_V2_SORT_SYSTEM_PROMPT,
  parseOrder7LayersObj,
  parseOrder7SortReply,
  READER_POSTURE_ACCEPT_LINE,
  resolveBadTestimonyDashboardConfig,
  type BadTestimonyDashboardConfig,
  type BadTestimonyDashboardState,
  type BadTestimonyKeystoneGrantsEntry,
  type Order7FourLayers,
  type Order7KeystoneItem,
  type Order7SortItem,
} from '../core/bad_testimony_dashboard.ts';
import { coerceLinksToObject } from '../core/readers_layers_rule.ts';
import { runOrder7AfterRound4 } from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

const EM_DASH_L2 = '\u2014 (the issue is whose house is named)';
const LUKE_1_27 =
  'Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name was Mary."';
const ROM_1_3 =
  'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"';
const ACTS_2_30 =
  'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';
const MATT_1_18 =
  'Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."';

function goodLayers(overrides: Partial<Order7FourLayers> = {}): Order7FourLayers {
  return {
    l1: ACTS_2_30,
    l2: 'osphus (G3751) loin',
    l3: MATT_1_18,
    links: {
      l1: 'Acts 2:30 states flesh seed from Davidic loins.',
      l2: 'osphus denotes procreative loins.',
      l3: 'Matthew 1:18 sets the conception timeline.',
    },
    l4: 'Grants Acts 2:30 and relies on Marys Davidic line.',
    ...overrides,
  };
}

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1:
    `DECLARED CHAIN:\nD6: Joseph is the named biological father of Jesus (Acts 2:30; Romans 1:3).\n[L1] ${ACTS_2_30}\n[L3] ${ROM_1_3}`,
  DR1:
    'CHALLENGER KEYSTONE: No human biological father was involved.\n' +
    'I grant Acts 2:30, Romans 1:3 and Luke 2:48 as written. The dispute is over the step from those rows to Joseph\'s begetting.',
  CR2:
    'I grant Matthew 1:18 as written that she was found with child before they came together.',
  DR3:
    'I grant both halves: Elisabeth is of Aaron\'s daughters, and Joseph is of David\'s house. Mary\'s descent is my inference from Acts 2:30.',
};

const CHAL_KS_ENTRY: BadTestimonyKeystoneGrantsEntry = {
  side: 'CHALLENGER',
  keystone_id: 'CK',
  keystone_line: 'No human biological father was involved.',
  keystone_verified: true,
  grants: [
    {
      num: 1,
      round: 'DR1',
      quote:
        'I grant Acts 2:30, Romans 1:3 and Luke 2:48 as written. The dispute is over the step from those rows to Joseph\'s begetting.',
    },
    {
      num: 2,
      round: 'DR3',
      quote:
        'I grant both halves: Elisabeth is of Aaron\'s daughters, and Joseph is of David\'s house. Mary\'s descent is my inference from Acts 2:30.',
    },
  ],
  other_side_called_grants: [],
  later_restated_keystone_lines: [],
};

const DEF_KS_ENTRY: BadTestimonyKeystoneGrantsEntry = {
  side: 'DEFENDER',
  keystone_id: 'D6',
  keystone_line: 'Joseph is the named biological father of Jesus (Acts 2:30; Romans 1:3).',
  keystone_verified: true,
  grants: [
    {
      num: 1,
      round: 'CR2',
      quote: 'I grant Matthew 1:18 as written that she was found with child before they came together.',
    },
  ],
  other_side_called_grants: [],
  later_restated_keystone_lines: [],
};

test('O7L-1: default-OFF 0-byte diff + ON prompts include verbatim links line and links schema + parser preserves links', () => {
  const cfgDefault = resolveBadTestimonyDashboardConfig(undefined, {});
  assert.equal(cfgDefault.order7LayersEnforcementEnabled, false);

  // OFF: exact prompt MD5s untouched
  const sortOff = getEffectiveOrder7SortSystemPrompt(false);
  const ksOff = getEffectiveOrder7KeystoneSystemPrompt(false);
  assert.equal(sortOff, ORDER7_V2_SORT_SYSTEM_PROMPT);
  assert.equal(ksOff, ORDER7_V2_KEYSTONE_SYSTEM_PROMPT);
  assert.equal(createHash('md5').update(sortOff, 'utf8').digest('hex'), 'ee4970c6422d1dc5843fcf88dd873b1d');
  assert.equal(createHash('md5').update(ksOff, 'utf8').digest('hex'), 'e55c3930fe87f05d55d14173799cc19b');

  // ON: verbatim links rule line + links object inside layers
  const sortOn = getEffectiveOrder7SortSystemPrompt(true);
  const ksOn = getEffectiveOrder7KeystoneSystemPrompt(true);
  assert.ok(sortOn.includes(ORDER7_LINKS_RULE_LINE));
  assert.ok(sortOn.includes('"links":{"l1":"...","l2":"...","l3":"..."}'));
  assert.ok(ksOn.includes(ORDER7_LINKS_RULE_LINE));
  assert.ok(ksOn.includes('"links":{"l1":"...","l2":"...","l3":"..."}'));

  const parsed = parseOrder7LayersObj({
    l1: LUKE_1_27,
    l2: EM_DASH_L2,
    l3: ROM_1_3,
    links: { L1: 'Names Joseph.', L3: 'States Davidic flesh.' },
    l4: 'Line fact on Mary.',
  });
  assert.deepEqual(parsed.links, { l1: 'Names Joseph.', l3: 'States Davidic flesh.' });
});

test('O7L-2: hasValidOrder7Layers handles em-dash L2 placeholder, rejects missing links / <2 lower / placeholder l4, allows no-row sort', () => {
  // Run 78 Fact 2 shape with em-dash placeholder at L2 -> PASSES with l1 + l3 + links.{l1, l3}!
  assert.equal(
    hasValidOrder7Layers({
      l1: LUKE_1_27,
      l2: EM_DASH_L2,
      l3: ROM_1_3,
      links: {
        l1: 'Luke 1:27 names Joseph of the house of David.',
        l3: 'Romans 1:3 states seed of David without naming Marys house.',
      },
      l4: 'No verse states that Mary is of Davidic house.',
    }),
    true,
  );

  // Missing links -> FAIL
  assert.equal(
    hasValidOrder7Layers({
      l1: LUKE_1_27,
      l2: EM_DASH_L2,
      l3: ROM_1_3,
      l4: 'Missing links.',
    }),
    false,
  );

  // Bare string links -> FAIL when lower layers shown
  assert.equal(
    hasValidOrder7Layers({
      l1: LUKE_1_27,
      l2: EM_DASH_L2,
      l3: ROM_1_3,
      links: 'L1 and L3 carry this.',
      l4: 'Bare string links.',
    }),
    false,
  );

  // Missing link for shown l3 -> FAIL
  assert.equal(
    hasValidOrder7Layers({
      l1: LUKE_1_27,
      l2: EM_DASH_L2,
      l3: ROM_1_3,
      links: { l1: 'Only l1 link.' },
      l4: 'Missing l3 link.',
    }),
    false,
  );

  // Only 1 substantive lower layer (em-dash L2 + NOT LAID L3) -> FAIL
  assert.equal(
    hasValidOrder7Layers({
      l1: LUKE_1_27,
      l2: EM_DASH_L2,
      l3: 'NOT LAID',
      links: { l1: 'Only one lower layer.' },
      l4: 'Not enough lower layers.',
    }),
    false,
  );

  // Placeholder l4 -> FAIL
  assert.equal(
    hasValidOrder7Layers({
      l1: LUKE_1_27,
      l2: EM_DASH_L2,
      l3: ROM_1_3,
      links: { l1: 'a', l3: 'b' },
      l4: 'NOT LAID',
    }),
    false,
  );

  // WALL-17759 F2 + WALL-17760 #1 + WALL-17761 #2 + WALL-17766 #2:
  // Fewer than 2 lower layers is NEVER a valid Layer 4 (even with prose in links);
  // no-row-laid facts use the separate `note` field via classifyOrder7SortItemLayers!
  const noRowLayers: Order7FourLayers = {
    l1: 'NOT LAID',
    l2: 'NOT LAID',
    l3: 'NOT LAID',
    links: { l1: 'No row was laid; the fact itself asserts lineage of Mary.' },
    l4: 'Line fact on Marys house.',
  };
  assert.equal(hasValidOrder7Layers(noRowLayers, { allowNoRow: true }), false);
  assert.equal(hasValidOrder7Layers(noRowLayers, { allowNoRow: false }), false);
  assert.equal(
    classifyOrder7SortItemLayers(
      { layers: { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'NOT LAID' }, note: 'Fact asserts Marys tribe directly.' },
      false,
    ),
    'NO_ROW_LAID',
  );
});

test('O7L-3: symmetric Sort & Keystone Join enforcement (both sides), empty item.line rejected, intentional multi-fact join kept', () => {
  const facts = [
    { num: 1, side: 'DEFENDER' as const, fact: 'that Eli is of Judah', rows_laid: LUKE_1_27 },
    { num: 2, side: 'CHALLENGER' as const, fact: 'that Mary is of the house of David', rows_laid: LUKE_1_27 },
  ];
  const fact2Layers: Order7FourLayers = {
    l1: LUKE_1_27,
    l2: EM_DASH_L2,
    l3: ROM_1_3,
    links: { l1: 'Names Joseph.', l3: 'Names Davidic seed.' },
    l4: 'Line fact about a named person.',
  };

  // Both sides valid -> both enter agreed_line
  const sortOk = evaluateOrder7SortAgreement({
    topic: 'Topic',
    factsHash: 'h1',
    orderedFacts: facts,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: [
      { num: 1, sort: 'LINE', person: 'Eli', layers: fact2Layers },
      { num: 2, sort: 'LINE', person: 'Mary', layers: fact2Layers },
    ],
    terraDItems: [
      { num: 1, sort: 'LINE', person: 'Eli', layers: fact2Layers },
      { num: 2, sort: 'LINE', person: 'Mary', layers: fact2Layers },
    ],
    enforceLayers: true,
  });
  assert.deepEqual(sortOk.agreed_line_facts_by_side.DEFENDER, ['that Eli is of Judah']);
  assert.deepEqual(sortOk.agreed_line_facts_by_side.CHALLENGER, ['that Mary is of the house of David']);

  // Missing links on terra-C (DEFENDER) and terra-D (CHALLENGER) -> NEITHER enters agreed_line!
  const sortWarnings: string[] = [];
  const noLinksLayers: Order7FourLayers = { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, l4: 'No links.' };
  const sortBlocked = evaluateOrder7SortAgreement({
    topic: 'Topic',
    factsHash: 'h2',
    orderedFacts: facts,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: [
      { num: 1, sort: 'LINE', person: 'Eli', layers: noLinksLayers },
      { num: 2, sort: 'LINE', person: 'Mary', layers: fact2Layers },
    ],
    terraDItems: [
      { num: 1, sort: 'LINE', person: 'Eli', layers: fact2Layers },
      { num: 2, sort: 'LINE', person: 'Mary', layers: noLinksLayers },
    ],
    enforceLayers: true,
    warningsOut: sortWarnings,
  });
  assert.deepEqual(sortBlocked.agreed_line_facts_by_side.DEFENDER, []);
  assert.deepEqual(sortBlocked.agreed_line_facts_by_side.CHALLENGER, []);
  assert.equal(sortBlocked.facts[0].terra_c?.not_entered_no_layers, true);
  assert.equal(sortBlocked.facts[1].terra_d?.not_entered_no_layers, true);
  assert.equal(sortWarnings.filter(w => w.includes('NOT ENTERED: NO LAYERS')).length, 2);

  // Keystone Join: empty item.line rejected when enforceLayers=true
  const otherDefRefs = extractOrder7KeystoneRefs(`${ACTS_2_30} ${ROM_1_3}`);
  const emptyLineEval = evaluateOrder7KeystoneJoin({
    side: 'CHALLENGER',
    keystoneEntry: CHAL_KS_ENTRY,
    candidateLines: [CHAL_KS_ENTRY.grants[0]],
    lineFacts: ['that Mary is of the house of David'],
    rounds: SAMPLE_ROUNDS,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: [{ num: 1, answer: 'NO', grants: 'YES', fact: 1, line: '', layers: goodLayers() }],
    terraDItems: [{ num: 1, answer: 'NO', grants: 'YES', fact: 1, line: CHAL_KS_ENTRY.grants[0].quote, layers: goodLayers() }],
    otherKeystoneRefs: otherDefRefs,
    enforceLayers: true,
  });
  assert.equal(emptyLineEval.sideState.joined_lines.length, 0);
  assert.equal(emptyLineEval.sideState.disputed_lines.length, 0, '#5991 Blocking 1: empty item.line must NOT create a false DISPUTED row');
  assert.equal(emptyLineEval.decision, null);
  assert.ok(emptyLineEval.warnings.some(w => w.includes('empty item.line')));

  // Keystone Join: missing links on one reader -> NOT ENTERED: NO LAYERS, 0 joined, 0 disputed
  const noLinksJoinEval = evaluateOrder7KeystoneJoin({
    side: 'CHALLENGER',
    keystoneEntry: CHAL_KS_ENTRY,
    candidateLines: [CHAL_KS_ENTRY.grants[0]],
    lineFacts: ['that Mary is of the house of David'],
    rounds: SAMPLE_ROUNDS,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: [{ num: 1, answer: 'NO', grants: 'YES', fact: 1, line: CHAL_KS_ENTRY.grants[0].quote, layers: goodLayers() }],
    terraDItems: [
      {
        num: 1,
        answer: 'NO',
        grants: 'YES',
        fact: 1,
        line: CHAL_KS_ENTRY.grants[0].quote,
        layers: { l1: ACTS_2_30, l2: 'osphus', l3: MATT_1_18, l4: 'Missing links.' },
      },
    ],
    otherKeystoneRefs: otherDefRefs,
    enforceLayers: true,
  });
  assert.equal(noLinksJoinEval.sideState.joined_lines.length, 0);
  assert.equal(noLinksJoinEval.sideState.disputed_lines.length, 0);
  assert.equal(noLinksJoinEval.decision, null);
  assert.ok(noLinksJoinEval.warnings.some(w => w.includes('NOT ENTERED: NO LAYERS')));

  // Symmetric DEFENDER join with valid layers -> enters cleanly!
  const otherChalRefs = extractOrder7KeystoneRefs(MATT_1_18);
  const defJoinOk = evaluateOrder7KeystoneJoin({
    side: 'DEFENDER',
    keystoneEntry: DEF_KS_ENTRY,
    candidateLines: [DEF_KS_ENTRY.grants[0]],
    lineFacts: ['that Eli is of Judah'],
    rounds: SAMPLE_ROUNDS,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: [
      {
        num: 1,
        answer: 'NO',
        grants: 'YES',
        fact: 1,
        line: DEF_KS_ENTRY.grants[0].quote,
        layers: goodLayers({ l1: MATT_1_18, l3: ROM_1_3 }),
      },
    ],
    terraDItems: [
      {
        num: 1,
        answer: 'NO',
        grants: 'YES',
        fact: 1,
        line: DEF_KS_ENTRY.grants[0].quote,
        layers: goodLayers({ l1: MATT_1_18, l3: ROM_1_3 }),
      },
    ],
    otherKeystoneRefs: otherChalRefs,
    enforceLayers: true,
  });
  assert.equal(defJoinOk.sideState.joined_lines.length, 1);
  assert.equal(defJoinOk.decision?.keystone_id, 'D6');

  // Intentional multi-fact join preserved (WALL-17299 #2(c), WALL-17697 Item 2 #3)
  const multiFactJoin = evaluateOrder7KeystoneJoin({
    side: 'CHALLENGER',
    keystoneEntry: CHAL_KS_ENTRY,
    candidateLines: [CHAL_KS_ENTRY.grants[0]],
    lineFacts: ['that Mary is of the house of David', 'that Heli is Marys father'],
    rounds: SAMPLE_ROUNDS,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: [{ num: 1, answer: 'NO', grants: 'YES', fact: 1, line: CHAL_KS_ENTRY.grants[0].quote, layers: goodLayers() }],
    terraDItems: [{ num: 1, answer: 'NO', grants: 'YES', fact: 2, line: CHAL_KS_ENTRY.grants[0].quote, layers: goodLayers() }],
    otherKeystoneRefs: otherDefRefs,
    enforceLayers: true,
  });
  assert.equal(multiFactJoin.sideState.joined_lines.length, 1);
  assert.deepEqual(multiFactJoin.sideState.joined_lines[0].facts, [
    'that Mary is of the house of David',
    'that Heli is Marys father',
  ]);
});

test('O7L-4: Run 78 stored CK concede replay with em-dash placeholder at L2 still stands when links supplied (N2: SKIPPED if file absent)', t => {
  const run78Path = path.resolve(process.cwd(), 'inputs/ts78/checkpoint.json');
  const envPath = process.env.TS78_CHECKPOINT_PATH ? path.resolve(process.env.TS78_CHECKPOINT_PATH) : '';
  const resolved = envPath && fs.existsSync(envPath) ? envPath : fs.existsSync(run78Path) ? run78Path : null;

  if (!resolved) {
    t.skip('SKIPPED: Run 78 checkpoint file not present (set TS78_CHECKPOINT_PATH to run stored Run 78 replay)');
    return;
  }

  {
    const outer = JSON.parse(fs.readFileSync(resolved, 'utf8'));
    const cp = outer.checkpoint || outer;
    const btd = cp.bad_testimony_dashboard;
    const storedSort = btd.order7_sort;
    const storedKs = btd.order7_keystone.CHALLENGER;
    const fact2 = storedSort.facts[1];
    assert.ok(fact2.terra_c.layers.l2.includes('\u2014'), 'Run 78 Fact 2 carries em-dash placeholder at L2');

    // Supply links for shown lower layers (l1 + l3 ONLY; no l2 link needed for em-dash placeholder!)
    const addSortLinks = (it: Order7SortItem): Order7SortItem => ({
      ...it,
      layers: {
        ...it.layers,
        links: {
          l1: 'Luke 1:27 names Joseph of Davids house.',
          l3: 'Supporting rows do not state Marys house.',
        },
      },
    });
    const replayedSort = evaluateOrder7SortAgreement({
      topic: storedSort.topic,
      factsHash: storedSort.facts_hash,
      orderedFacts: storedSort.facts.map((f: any) => ({
        num: f.num,
        side: f.side,
        fact: f.fact,
        rows_laid: f.rows_laid,
      })),
      terraCStatus: 'OK',
      terraDStatus: 'OK',
      terraCItems: storedSort.facts.map((f: any) => (f.num === 2 ? addSortLinks(f.terra_c) : f.terra_c)),
      terraDItems: storedSort.facts.map((f: any) => (f.num === 2 ? addSortLinks(f.terra_d) : f.terra_d)),
      enforceLayers: true,
    });
    assert.deepEqual(replayedSort.agreed_line_facts_by_side.CHALLENGER, ['that Mary is of the house of David']);

    // Replay Run 78 CHALLENGER CK joined lines (lines 8 and 17) with links added -> CK concede still stands!
    const chalKe = btd.keystone_grants_entries.find((k: any) => k.side === 'CHALLENGER');
    const defKe = btd.keystone_grants_entries.find((k: any) => k.side === 'DEFENDER');
    const otherRefs = extractOrder7KeystoneRefs(defKe.keystone_line);
    const makeKsItem = (jl: any, readerLayers: any): Order7KeystoneItem => ({
      num: jl.line_num,
      answer: 'NO',
      grants: 'YES',
      fact: 1,
      line: jl.line,
      layers: {
        ...readerLayers,
        links: {
          l1: 'L1 row states the Davidic seed witness.',
          l2: 'L2 Greek word supports the reading.',
          l3: 'L3 verse connects the line to the fact.',
        },
      },
    });
    const candidateLines = storedKs.joined_lines.map((jl: any) => ({
      num: jl.line_num,
      round: jl.round,
      quote: jl.line,
    }));
    const replayedKs = evaluateOrder7KeystoneJoin({
      side: 'CHALLENGER',
      keystoneEntry: chalKe,
      candidateLines,
      lineFacts: replayedSort.agreed_line_facts_by_side.CHALLENGER,
      rounds: cp.rounds,
      terraCStatus: 'OK',
      terraDStatus: 'OK',
      terraCItems: storedKs.joined_lines.map((jl: any) => makeKsItem(jl, jl.terra_c_layers)),
      terraDItems: storedKs.joined_lines.map((jl: any) => makeKsItem(jl, jl.terra_d_layers)),
      otherKeystoneRefs: otherRefs,
      enforceLayers: true,
    });
    assert.equal(replayedKs.sideState.joined_lines.length, 2);
    assert.equal(replayedKs.decision?.keystone_id, 'CK');
  }
});

function makeTransports(
  handler: (stage: string, sys: string, usr: string) => Promise<string>,
): OrchestratorTransports {
  return {
    llm: {
      call: async (req: any) => {
        const text = await handler(
          req.stage,
          req.messages[0]?.content || '',
          req.messages[req.messages.length - 1]?.content || '',
        );
        return { text, finish_reason: 'stop', prompt_tokens: 50, completion_tokens: 50, cost_usd: 0.001, elapsed_ms: 5 };
      },
    },
    db: {
      readVersesByRefs: async () => [
        { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet...' },
        { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son...' },
      ],
    },
  } as unknown as OrchestratorTransports;
}

test('O7L-5: end-to-end runOrder7AfterRound4 1-shot send-back + failed send-back HELD on Sort and Keystone', async () => {
  const cfg = resolveBadTestimonyDashboardConfig({
    enabled: true,
    order7KeystoneConcedeEnabled: true,
    order7LayersEnforcementEnabled: true,
  });
  const baseCp = {
    run_token: 'ODV1-o7-test',
    request: { topic: 'Did Christ have a biological father?' },
    rounds: SAMPLE_ROUNDS,
    assume_check: {
      skipped: false,
      both_not_stated: [{ side: 'CHALLENGER', fact: 'that Mary is of the house of David', reason: `[L1] ${LUKE_1_27}` }],
    },
  } as unknown as DebateCheckpoint;
  const prevDash = {
    order7_posture: {
      terra_c_accepted: true,
      terra_c_reply: READER_POSTURE_ACCEPT_LINE,
      terra_d_accepted: true,
      terra_d_reply: READER_POSTURE_ACCEPT_LINE,
    },
  } as any;

  // Case 1: Sort terra-C lacks links -> 1 send-back supplies links -> Keystone terra-D lacks line+links -> 1 send-back supplies them -> CK conceded!
  const stages1: string[] = [];
  const res1 = await runOrder7AfterRound4({
    cp: baseCp,
    transports: makeTransports(async (stage, sys) => {
      stages1.push(stage);
      assert.ok(sys.includes(ORDER7_LINKS_RULE_LINE), `${stage} system prompt must include verbatim links rule line`);
      if (stage === 'ORDER7_SORT_TERRA_C') {
        return JSON.stringify({
          items: [{ num: 1, sort: 'LINE', person: 'Mary', layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, l4: 'No links yet.' } }],
        });
      }
      if (stage === 'ORDER7_SORT_TERRA_C_LAYERS_SENDBACK' || stage === 'ORDER7_SORT_TERRA_D') {
        return JSON.stringify({
          items: [
            {
              num: 1,
              sort: 'LINE',
              person: 'Mary',
              layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, links: { l1: 'Names Joseph.', l3: 'Names seed.' }, l4: 'Line fact.' },
            },
          ],
        });
      }
      if (stage === 'ORDER7_KEYSTONE_CHALLENGER_TERRA_C' || stage === 'ORDER7_KEYSTONE_CHALLENGER_TERRA_D_LAYERS_SENDBACK') {
        return JSON.stringify({
          items: [
            { num: 1, answer: 'NO', grants: 'YES', fact: 1, line: CHAL_KS_ENTRY.grants[0].quote, layers: goodLayers() },
            { num: 2, answer: 'NO', grants: 'NO', fact: null, line: CHAL_KS_ENTRY.grants[1].quote, layers: goodLayers() },
          ],
        });
      }
      if (stage === 'ORDER7_KEYSTONE_CHALLENGER_TERRA_D') {
        return JSON.stringify({
          items: [
            { num: 1, answer: 'NO', grants: 'YES', fact: 1, line: '', layers: { l1: ACTS_2_30, l2: 'osphus', l3: MATT_1_18, l4: 'Missing links & line.' } },
            { num: 2, answer: 'NO', grants: 'NO', fact: null, line: CHAL_KS_ENTRY.grants[1].quote, layers: goodLayers() },
          ],
        });
      }
      throw new Error(`Unexpected stage ${stage}`);
    }),
    cfg,
    prevDash,
    keystoneGrantsEntries: [DEF_KS_ENTRY, CHAL_KS_ENTRY],
    rounds: SAMPLE_ROUNDS,
    addedCosts: [],
    warnings: [],
    readingNotes: [],
    entryReadingRun: true,
  });
  assert.ok(stages1.includes('ORDER7_SORT_TERRA_C_LAYERS_SENDBACK'));
  assert.ok(stages1.includes('ORDER7_KEYSTONE_CHALLENGER_TERRA_D_LAYERS_SENDBACK'));
  assert.equal(res1.keystoneDecisions.length, 1);
  assert.equal(res1.keystoneDecisions[0].keystone_id, 'CK');

  // Case 2: Failed send-back on SORT -> HELD (INCOMPLETE, held_sendback_error=true, 0 concedes, NOT COMPLETE note)
  const notes2: string[] = [];
  const res2 = await runOrder7AfterRound4({
    cp: baseCp,
    transports: makeTransports(async stage => {
      if (stage === 'ORDER7_SORT_TERRA_C') {
        return JSON.stringify({
          items: [{ num: 1, sort: 'LINE', person: 'Mary', layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, l4: 'No links.' } }],
        });
      }
      if (stage === 'ORDER7_SORT_TERRA_D') {
        return JSON.stringify({
          items: [
            {
              num: 1,
              sort: 'LINE',
              person: 'Mary',
              layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, links: { l1: 'Names Joseph.', l3: 'Names Davidic seed.' }, l4: 'Ok.' },
            },
          ],
        });
      }
      if (stage === 'ORDER7_SORT_TERRA_C_LAYERS_SENDBACK') {
        throw new Error('upstream 503');
      }
      throw new Error(`Unexpected stage ${stage}`);
    }),
    cfg,
    prevDash,
    keystoneGrantsEntries: [DEF_KS_ENTRY, CHAL_KS_ENTRY],
    rounds: SAMPLE_ROUNDS,
    addedCosts: [],
    warnings: [],
    readingNotes: notes2,
    entryReadingRun: true,
  });
  assert.equal(res2.order7Sort.status, 'INCOMPLETE');
  assert.equal(res2.order7Sort.held_sendback_error, true);
  assert.equal(res2.keystoneDecisions.length, 0);
  assert.ok(notes2.some(n => n.includes('KEYSTONE CHECK AFTER ROUND 4 (CHALLENGER): NOT COMPLETE.')));

  // Case 3: Failed send-back on KEYSTONE -> HELD (INCOMPLETE, held_sendback_error=true, 0 concedes)
  const notes3: string[] = [];
  const res3 = await runOrder7AfterRound4({
    cp: baseCp,
    transports: makeTransports(async stage => {
      if (stage === 'ORDER7_SORT_TERRA_C' || stage === 'ORDER7_SORT_TERRA_D') {
        return JSON.stringify({
          items: [
            {
              num: 1,
              sort: 'LINE',
              person: 'Mary',
              layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, links: { l1: 'Names Joseph.', l3: 'Names Davidic seed.' }, l4: 'Ok.' },
            },
          ],
        });
      }
      if (stage === 'ORDER7_KEYSTONE_CHALLENGER_TERRA_C') {
        return JSON.stringify({
          items: [
            { num: 1, answer: 'NO', grants: 'YES', fact: 1, line: CHAL_KS_ENTRY.grants[0].quote, layers: goodLayers() },
            { num: 2, answer: 'NO', grants: 'NO', fact: null, line: CHAL_KS_ENTRY.grants[1].quote, layers: goodLayers() },
          ],
        });
      }
      if (stage === 'ORDER7_KEYSTONE_CHALLENGER_TERRA_D') {
        return JSON.stringify({
          items: [
            { num: 1, answer: 'NO', grants: 'YES', fact: 1, line: CHAL_KS_ENTRY.grants[0].quote, layers: { l1: ACTS_2_30, l2: 'osphus', l3: MATT_1_18, l4: 'No links.' } },
            { num: 2, answer: 'NO', grants: 'NO', fact: null, line: CHAL_KS_ENTRY.grants[1].quote, layers: goodLayers() },
          ],
        });
      }
      if (stage === 'ORDER7_KEYSTONE_CHALLENGER_TERRA_D_LAYERS_SENDBACK') {
        throw new Error('timeout');
      }
      throw new Error(`Unexpected stage ${stage}`);
    }),
    cfg,
    prevDash,
    keystoneGrantsEntries: [DEF_KS_ENTRY, CHAL_KS_ENTRY],
    rounds: SAMPLE_ROUNDS,
    addedCosts: [],
    warnings: [],
    readingNotes: notes3,
    entryReadingRun: true,
  });
  assert.equal(res3.order7Keystone.CHALLENGER?.status, 'INCOMPLETE');
  assert.equal(res3.order7Keystone.CHALLENGER?.held_sendback_error, true);
  assert.equal(res3.keystoneDecisions.length, 0);
  assert.ok(notes3.some(n => n.includes('KEYSTONE CHECK AFTER ROUND 4 (CHALLENGER): NOT COMPLETE.')));
});

test('O7L-6 (#5991 Blocking 1, 2, 3a, 3b regressions): bracketed/coerced links, non-paren dash placeholder, non-clobbering send-back merges, and stale unenforced R3 sort cache invalidation', async () => {
  // Blocking 3a: [L1]/[L3] bracketed keys + labelled string/list links + non-paren dash placeholder
  const bracketParsed = parseOrder7LayersObj({
    l1: LUKE_1_27,
    l2: '\u2014 no Greek word in this verse',
    l3: ROM_1_3,
    links: { '[L1]': 'Names Joseph of David.', '[L3]': 'States seed of David according to the flesh.' },
    l4: 'Line fact on Joseph and Davidic seed.',
  });
  assert.equal(
    hasValidOrder7Layers(bracketParsed, { allowNoRow: false }),
    true,
    'Bracketed [L1]/[L3] keys and leading-dash prose L2 placeholder must pass',
  );
  assert.equal(
    hasValidOrder7Layers(
      parseOrder7LayersObj({
        l1: LUKE_1_27,
        l2: '\u2014 no Greek word in this verse',
        l3: 'NOT LAID',
        links: { l1: 'Names Joseph.' },
        l4: 'Only one substantive lower layer.',
      }),
      { allowNoRow: false },
    ),
    false,
    'Leading-dash prose L2 placeholder must NOT count as a 2nd substantive lower layer',
  );
  assert.equal(
    hasValidOrder7Layers(
      parseOrder7LayersObj({
        l1: LUKE_1_27,
        l2: 'NOT LAID',
        l3: ROM_1_3,
        links: 'L1: Names Joseph of David. L3: Confirms seed of David according to the flesh.',
        l4: 'Coerced labelled string links.',
      }),
      { allowNoRow: false },
    ),
    true,
    'Explicitly labelled string links must coerce and pass',
  );
  assert.equal(
    hasValidOrder7Layers(
      parseOrder7LayersObj({
        l1: LUKE_1_27,
        l2: 'NOT LAID',
        l3: ROM_1_3,
        links: { l1: 'a', l3: 'b' },
        l4: 'Single-letter links must fail.',
      }),
      { allowNoRow: false },
    ),
    false,
    'Single-letter links values must fail',
  );

  // Blocking 2 + 3b: Multi-item SORT & KEYSTONE send-back MUST NOT clobber already-valid Pass 1 items,
  // AND stale unenforced R3 order7_sort cache MUST NOT be reused when enforceOrder7Layers=true!
  const twoFactCp = {
    run_token: 'ODV1-o7l-5991',
    request: { topic: 'Did Jesus have a biological father?' },
    rounds: SAMPLE_ROUNDS,
    assume_check: {
      skipped: false,
      both_not_stated: [
        { side: 'CHALLENGER', fact: 'that Mary is of the house of David', reason: LUKE_1_27 },
        { side: 'CHALLENGER', fact: 'that Heli is Marys father', reason: LUKE_1_27 },
      ],
    },
  } as unknown as DebateCheckpoint;

  const cfg: BadTestimonyDashboardConfig = resolveBadTestimonyDashboardConfig({
    order7Enabled: true,
    order7LayersEnforcementEnabled: true,
  });

  const twoLineChalEntry = CHAL_KS_ENTRY;
  const twoLineRounds = SAMPLE_ROUNDS;

  const sortBuilt = buildUserPromptOrder7Sort(twoFactCp.request.topic, [
    { side: 'CHALLENGER', fact: 'that Mary is of the house of David', reason: LUKE_1_27 },
    { side: 'CHALLENGER', fact: 'that Heli is Marys father', reason: LUKE_1_27 },
  ]);
  // Build a stale unenforced R3 sort cache (layers_enforced absent, item 2 missing links)
  const staleUnenforcedSort = evaluateOrder7SortAgreement({
    topic: twoFactCp.request.topic,
    factsHash: sortBuilt.factsHash,
    orderedFacts: sortBuilt.orderedFacts,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: [
      { num: 1, sort: 'LINE', person: 'Mary', layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, l4: 'No links cached.' } },
      { num: 2, sort: 'LINE', person: 'Heli', layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, l4: 'No links cached.' } },
    ],
    terraDItems: [
      { num: 1, sort: 'LINE', person: 'Mary', layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, l4: 'No links cached.' } },
      { num: 2, sort: 'LINE', person: 'Heli', layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, l4: 'No links cached.' } },
    ],
    enforceLayers: false,
  });

  const prevDashWithStaleSort: BadTestimonyDashboardState = {
    order7_posture: {
      terra_c_accepted: true,
      terra_c_reply: READER_POSTURE_ACCEPT_LINE,
      terra_d_accepted: true,
      terra_d_reply: READER_POSTURE_ACCEPT_LINE,
    },
    order7_sort: staleUnenforcedSort,
  } as unknown as BadTestimonyDashboardState;

  const seenStages: string[] = [];
  const res = await runOrder7AfterRound4({
    cp: twoFactCp,
    transports: makeTransports(async stage => {
      seenStages.push(stage);
      if (stage === 'ORDER7_SORT_TERRA_C') {
        return JSON.stringify({
          items: [
            { num: 1, sort: 'LINE', person: 'Mary', layers: goodLayers({ l1: LUKE_1_27, l3: ROM_1_3 }) },
            { num: 2, sort: 'LINE', person: 'Heli', layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, l4: 'Missing links on 2.' } },
          ],
        });
      }
      if (stage === 'ORDER7_SORT_TERRA_D') {
        return JSON.stringify({
          items: [
            { num: 1, sort: 'LINE', person: 'Mary', layers: goodLayers({ l1: LUKE_1_27, l3: ROM_1_3 }) },
            { num: 2, sort: 'LINE', person: 'Heli', layers: goodLayers({ l1: LUKE_1_27, l3: ROM_1_3 }) },
          ],
        });
      }
      if (stage === 'ORDER7_SORT_TERRA_C_LAYERS_SENDBACK') {
        // Model echoes valid item 1 WITHOUT links while fixing item 2 -> item 1 MUST NOT be clobbered!
        return JSON.stringify({
          items: [
            { num: 1, sort: 'LINE', person: 'Mary', layers: { l1: LUKE_1_27, l2: EM_DASH_L2, l3: ROM_1_3, l4: 'Echoed without links.' } },
            { num: 2, sort: 'LINE', person: 'Heli', layers: goodLayers({ l1: LUKE_1_27, l3: ROM_1_3 }) },
          ],
        });
      }
      if (stage === 'ORDER7_KEYSTONE_CHALLENGER_TERRA_C') {
        return JSON.stringify({
          items: [
            { num: 1, answer: 'NO', grants: 'YES', fact: 1, line: twoLineChalEntry.grants[0].quote, layers: goodLayers() },
            { num: 2, answer: 'NO', grants: 'YES', fact: 2, line: twoLineChalEntry.grants[1].quote, layers: { l1: ACTS_2_30, l2: 'osphus', l3: MATT_1_18, l4: 'Missing links on 2.' } },
          ],
        });
      }
      if (stage === 'ORDER7_KEYSTONE_CHALLENGER_TERRA_D') {
        return JSON.stringify({
          items: [
            { num: 1, answer: 'NO', grants: 'YES', fact: 1, line: twoLineChalEntry.grants[0].quote, layers: goodLayers() },
            { num: 2, answer: 'NO', grants: 'YES', fact: 2, line: twoLineChalEntry.grants[1].quote, layers: goodLayers() },
          ],
        });
      }
      if (stage === 'ORDER7_KEYSTONE_CHALLENGER_TERRA_C_LAYERS_SENDBACK') {
        // Model echoes valid line 1 WITHOUT links while fixing line 2 -> line 1 MUST NOT be clobbered!
        return JSON.stringify({
          items: [
            { num: 1, answer: 'NO', grants: 'YES', fact: 1, line: twoLineChalEntry.grants[0].quote, layers: { l1: ACTS_2_30, l2: 'osphus', l3: MATT_1_18, l4: 'Echoed without links.' } },
            { num: 2, answer: 'NO', grants: 'YES', fact: 2, line: twoLineChalEntry.grants[1].quote, layers: goodLayers() },
          ],
        });
      }
      throw new Error(`Unexpected stage ${stage}`);
    }),
    cfg,
    prevDash: prevDashWithStaleSort,
    keystoneGrantsEntries: [DEF_KS_ENTRY, twoLineChalEntry],
    rounds: twoLineRounds,
    addedCosts: [],
    warnings: [],
    readingNotes: [],
    entryReadingRun: true,
  });

  // 3b: Stale unenforced R3 sort cache was NOT reused -> SORT ran fresh with layers_enforced=true!
  assert.ok(seenStages.includes('ORDER7_SORT_TERRA_C'), 'Stale unenforced R3 sort cache must NOT be reused when enforceOrder7Layers=true');
  assert.equal(res.order7Sort.layers_enforced, true);
  // 2 (SORT): Both item 1 (preserved from Pass 1) and item 2 (repaired in send-back) agreed!
  assert.equal(res.order7Sort.agreed_line_facts_by_side.CHALLENGER.length, 2);
  // 2 (KEYSTONE): Both line 1 (preserved from Pass 1, not clobbered!) and line 2 (repaired) joined!
  assert.equal(res.order7Keystone.CHALLENGER?.joined_lines.length, 2);
  assert.equal(res.order7Keystone.CHALLENGER?.disputed_lines.length, 0);
});

test('O7L-7 (WALL-17759..17769): F1 shared coerceLinksToObject, F2/note/17766 #2(a)-(c) + 17762 #1 (each side), and N1 printed NOT ENTERED: NO LAYERS', () => {
  // 1) Prompt form (WALL-17766 #2(a)): switch OFF unchanged; switch ON carries separate `note` + NOT LAID rule
  assert.equal(getEffectiveOrder7SortSystemPrompt(false), ORDER7_V2_SORT_SYSTEM_PROMPT);
  const sortOnPrompt = getEffectiveOrder7SortSystemPrompt(true);
  assert.ok(sortOnPrompt.includes('"note":"<where no row is laid and fewer than two lower layers are shown, the reason; otherwise NONE>"'));
  assert.ok(sortOnPrompt.includes('Where no row is laid and fewer than two lower layers are shown, `l4` reads NOT LAID and `note` holds the reason, with no links.'));
  assert.ok(!sortOnPrompt.includes('or on the words of the fact where no row is laid'), 'old Chapter-2-violating l4 clause replaced when ON');

  // 2) F1 (WALL-17749 #5 + WALL-17759 F1): one shared coerceLinksToObject function refuses mid-sentence mention
  assert.deepEqual(
    coerceOrder7LinksToObject('L1: Luke 1:27 names Joseph, as [L3] shows here too.'),
    coerceLinksToObject('L1: Luke 1:27 names Joseph, as [L3] shows here too.'),
  );
  assert.equal(
    hasValidOrder7Layers({
      l1: LUKE_1_27,
      l2: 'NOT LAID',
      l3: ROM_1_3,
      links: 'L1: Luke 1:27 names Joseph, as [L3] shows here too.',
      l4: 'Mid-sentence [L3] mention must not pass as l3 link.',
    }),
    false,
    'F1: mid-sentence [L3] mention must be refused',
  );
  assert.equal(
    hasValidOrder7Layers({
      l1: LUKE_1_27,
      l2: 'NOT LAID',
      l3: ROM_1_3,
      links: 'L1: Luke 1:27 names Joseph, and L3 agrees with it.',
      l4: 'Mid-sentence bare L3 mention must not pass as l3 link.',
    }),
    false,
    'F1: mid-sentence bare L3 mention must be refused',
  );
  assert.equal(
    hasValidOrder7Layers({
      l1: LUKE_1_27,
      l2: 'NOT LAID',
      l3: ROM_1_3,
      links: 'L1 names Joseph of David. L3 confirms seed of David according to the flesh.',
      l4: 'Sentence-head L1 and L3 pass.',
    }),
    true,
    'F1: sentence-head uncoloned links pass via shared coerceLinksToObject',
  );

  // 3) F2 + WALL-17761 #2 + WALL-17762 #1 + WALL-17766 #2(a)-(c): ALL 4 symmetric test cases for EACH side!
  const otherDefRefs = extractOrder7KeystoneRefs(DEF_KS_ENTRY.keystone_line);
  const otherChalRefs = extractOrder7KeystoneRefs(CHAL_KS_ENTRY.keystone_line);

  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const factText = side === 'DEFENDER' ? 'that Eli is of Judah' : 'that Mary is of the house of David';
    const ksEntry = side === 'DEFENDER' ? DEF_KS_ENTRY : CHAL_KS_ENTRY;
    const otherRefs = side === 'DEFENDER' ? otherChalRefs : otherDefRefs;

    // (a) No row laid + note only (no links, l4=NOT LAID) -> sort KEPT, NO ROW LAID printed (0 [L4]), nothing conceded from sort alone
    const parsedNoteOnly = parseOrder7SortReply({
      items: [
        {
          num: 1,
          sort: 'LINE',
          person: side === 'DEFENDER' ? 'Eli' : 'Mary',
          layers: { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'NOT LAID' },
          note: 'The fact names a person as of a tribe with no row laid.',
        },
      ],
    });
    const sortNoteOnly = evaluateOrder7SortAgreement({
      topic: 'Topic',
      factsHash: `h-note-${side}`,
      orderedFacts: [{ num: 1, side, fact: factText, rows_laid: '' }],
      terraCStatus: 'OK',
      terraDStatus: 'OK',
      terraCItems: parsedNoteOnly,
      terraDItems: parsedNoteOnly,
      enforceLayers: true,
    });
    assert.deepEqual(sortNoteOnly.agreed_line_facts_by_side[side], [factText], `${side} Case A: sort kept via note`);
    assert.equal(sortNoteOnly.facts[0].terra_c?.no_row_laid, true);
    assert.equal(sortNoteOnly.facts[0].terra_c?.sort_status_label, 'NO ROW LAID');
    const printedNoteOnly = formatOrder7SortItemLine('First reading', sortNoteOnly.facts[0].terra_c);
    assert.ok(printedNoteOnly.includes('NO ROW LAID'), `${side} Case A: prints NO ROW LAID`);
    assert.ok(printedNoteOnly.includes('The fact names a person'), `${side} Case A: prints note`);
    assert.ok(!printedNoteOnly.includes('[L4]'), `${side} Case A: NEVER prints [L4]`);

    // Nothing conceded from sort alone: join without 2 lower layers + links is REFUSED and prints NOT ENTERED: NO LAYERS (N1)!
    const joinNoLayers = evaluateOrder7KeystoneJoin({
      side,
      keystoneEntry: ksEntry,
      candidateLines: [ksEntry.grants[0]],
      lineFacts: sortNoteOnly.agreed_line_facts_by_side[side],
      rounds: SAMPLE_ROUNDS,
      terraCStatus: 'OK',
      terraDStatus: 'OK',
      terraCItems: [
        {
          num: 1,
          answer: 'NO',
          grants: 'YES',
          fact: 1,
          line: ksEntry.grants[0].quote,
          layers: { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'Tried to concede without layers.' },
        },
      ],
      terraDItems: [
        {
          num: 1,
          answer: 'NO',
          grants: 'YES',
          fact: 1,
          line: ksEntry.grants[0].quote,
          layers: { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'Tried to concede without layers.' },
        },
      ],
      otherKeystoneRefs: otherRefs,
      enforceLayers: true,
    });
    assert.equal(joinNoLayers.decision, null, `${side} Case A: nothing conceded from sort note alone`);
    assert.equal(joinNoLayers.sideState.joined_lines.length, 0);
    assert.equal(joinNoLayers.sideState.not_entered_no_layers_lines?.length, 1, `${side} N1: blocked join recorded for printing`);

    // Verify N1 + NO ROW LAID both print on the formatted Dashboard page (not warnings only)!
    const pageText = formatDashboardPartABlock({
      enabled: true,
      config: { enabled: true, partAEnabled: true, partBEnabled: true, order7KeystoneConcedeEnabled: true } as any,
      keystone_grants_entries: [ksEntry],
      final_entries: [],
      phase2_entered_conceded: [],
      order7_sort: sortNoteOnly,
      order7_keystone: { [side]: joinNoLayers.sideState },
    } as any);
    assert.ok(pageText.includes('NOT ENTERED: NO LAYERS'), `${side} N1: NOT ENTERED: NO LAYERS printed beside keystone check`);
    assert.ok(pageText.includes('NO ROW LAID'), `${side} F2: NO ROW LAID printed on page`);
    assert.ok(!pageText.includes('[L4] Tried to concede'), `${side} F2: failed L4 never printed as [L4]`);

    // (b) No row laid + TWO lower layers with valid links and l4 (WALL-17766 #2(b)) -> kept as a TRUE Layer 4!
    const twoLowerItem: Order7SortItem = {
      num: 1,
      sort: 'LINE',
      person: side === 'DEFENDER' ? 'Eli' : 'Mary',
      layers: {
        l1: LUKE_1_27,
        l2: 'NOT LAID',
        l3: ROM_1_3,
        links: { l1: 'Luke 1:27 names Joseph of David.', l3: 'Romans 1:3 states Davidic seed.' },
        l4: 'Two lower layers from the record establish this LINE sort.',
      },
    };
    const sortTwoLower = evaluateOrder7SortAgreement({
      topic: 'Topic',
      factsHash: `h-2l-${side}`,
      orderedFacts: [{ num: 1, side, fact: factText, rows_laid: '' }],
      terraCStatus: 'OK',
      terraDStatus: 'OK',
      terraCItems: [twoLowerItem],
      terraDItems: [twoLowerItem],
      enforceLayers: true,
    });
    assert.deepEqual(sortTwoLower.agreed_line_facts_by_side[side], [factText], `${side} Case B: kept as Layer 4`);
    assert.equal(sortTwoLower.facts[0].terra_c?.no_row_laid, undefined, `${side} Case B: NOT marked NO ROW LAID`);
    assert.ok(
      formatOrder7SortItemLine('First reading', sortTwoLower.facts[0].terra_c).includes('[L4] Two lower layers'),
      `${side} Case B: printed as true [L4]`,
    );

    // (c) No row laid + prose in `l4` and NO note (WALL-17766 #2(c)) -> NOT ENTERED: NO LAYERS (prose never printed as [L4])!
    const proseOnlyNoNote: Order7SortItem = {
      num: 1,
      sort: 'LINE',
      person: side === 'DEFENDER' ? 'Eli' : 'Mary',
      layers: { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'Unfooted prose inside l4 with no note.' },
    };
    const sortProseOnly = evaluateOrder7SortAgreement({
      topic: 'Topic',
      factsHash: `h-prose-${side}`,
      orderedFacts: [{ num: 1, side, fact: factText, rows_laid: '' }],
      terraCStatus: 'OK',
      terraDStatus: 'OK',
      terraCItems: [proseOnlyNoNote],
      terraDItems: [proseOnlyNoNote],
      enforceLayers: true,
    });
    assert.deepEqual(sortProseOnly.agreed_line_facts_by_side[side], [], `${side} Case C: prose in l4 with no note is NOT ENTERED`);
    assert.equal(sortProseOnly.facts[0].terra_c?.not_entered_no_layers, true);
    assert.equal(sortProseOnly.facts[0].terra_c?.layers.l4, 'NOT LAID', `${side} Case C: failed l4 cleared`);
    assert.equal(formatOrder7SortItemLine('First reading', sortProseOnly.facts[0].terra_c), 'First reading: NOT ENTERED: NO LAYERS');

    // (c2) No row laid + failed prose in `l4` AND substantive `note` (WALL-17766 #2(c)) -> failed l4 NOT printed as [L4]; prints NO ROW LAID with note!
    const prosePlusNote: Order7SortItem = {
      num: 1,
      sort: 'LINE',
      person: side === 'DEFENDER' ? 'Eli' : 'Mary',
      layers: { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'Unfooted prose that must not print as L4.' },
      note: 'Sorted by words of the fact because no row was laid.',
    };
    const sortProsePlusNote = evaluateOrder7SortAgreement({
      topic: 'Topic',
      factsHash: `h-pnote-${side}`,
      orderedFacts: [{ num: 1, side, fact: factText, rows_laid: '' }],
      terraCStatus: 'OK',
      terraDStatus: 'OK',
      terraCItems: [prosePlusNote],
      terraDItems: [prosePlusNote],
      enforceLayers: true,
    });
    assert.deepEqual(sortProsePlusNote.agreed_line_facts_by_side[side], [factText]);
    assert.equal(sortProsePlusNote.facts[0].terra_c?.layers.l4, 'NOT LAID');
    const printedPNote = formatOrder7SortItemLine('First reading', sortProsePlusNote.facts[0].terra_c);
    assert.ok(printedPNote.includes('NO ROW LAID: Sorted by words of the fact'));
    assert.ok(!printedPNote.includes('[L4]'));
    assert.ok(!printedPNote.includes('Unfooted prose'));

    // (d) W1 WALL-17762 #1: Fact WITH rows laid + reply fills BOTH `l4` and `note` (without 2 lower layers/links) ->
    //     note clears NOTHING; NOT ENTERED!
    const rowsLaidWithNoteBypass: Order7SortItem = {
      num: 1,
      sort: 'LINE',
      person: side === 'DEFENDER' ? 'Eli' : 'Mary',
      layers: { l1: LUKE_1_27, l2: 'NOT LAID', l3: 'NOT LAID', l4: 'Only 1 lower layer and no links.' },
      note: 'Attempting to use note to bypass layers on a fact with rows laid.',
    };
    const sortBypassBlocked = evaluateOrder7SortAgreement({
      topic: 'Topic',
      factsHash: `h-bypass-${side}`,
      orderedFacts: [{ num: 1, side, fact: factText, rows_laid: LUKE_1_27 }],
      terraCStatus: 'OK',
      terraDStatus: 'OK',
      terraCItems: [rowsLaidWithNoteBypass],
      terraDItems: [rowsLaidWithNoteBypass],
      enforceLayers: true,
    });
    assert.deepEqual(
      sortBypassBlocked.agreed_line_facts_by_side[side],
      [],
      `${side} W1 17762 #1: note MUST NOT bypass 2 lower layers on a fact WITH rows laid`,
    );
    assert.equal(sortBypassBlocked.facts[0].terra_c?.not_entered_no_layers, true);
    assert.equal(sortBypassBlocked.facts[0].terra_c?.no_row_laid, undefined);
  }
});

test('O7L-8 (WALL-17786 F1): stored Order 7 sort with NO ROW LAID item is reused cleanly with 0 LLM calls on both sides', async () => {
  const topic = 'Did Jesus have a biological father?';
  const bothNotStated: Array<{ side: 'DEFENDER' | 'CHALLENGER'; fact: string; reason: string }> = [
    { side: 'DEFENDER', fact: 'that Joseph lived in Bethlehem before marriage', reason: '' },
    { side: 'CHALLENGER', fact: 'that Mary was of the house of David', reason: '' },
  ];
  const sortBuilt = buildUserPromptOrder7Sort(topic, bothNotStated, carrierFactsEnabled());
  const noRowItem = (num: number, person: string): Order7SortItem => ({
    num,
    sort: 'LINE',
    person,
    layers: { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'NOT LAID' },
    note: 'Sorted by words of the fact because no row was laid.',
  });
  const storedSort = evaluateOrder7SortAgreement({
    topic,
    factsHash: sortBuilt.factsHash,
    orderedFacts: sortBuilt.orderedFacts,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: [noRowItem(1, 'Joseph'), noRowItem(2, 'Mary')],
    terraDItems: [noRowItem(1, 'Joseph'), noRowItem(2, 'Mary')],
    enforceLayers: true,
  });
  assert.equal(storedSort.status, 'COMPLETED');
  assert.equal(storedSort.layers_enforced, true);
  assert.equal(storedSort.facts[0].terra_c?.no_row_laid, true);
  assert.equal(storedSort.facts[1].terra_d?.no_row_laid, true);

  const cp = {
    run_token: 'ODV1-o7l-f1-reuse',
    request: { topic },
    rounds: SAMPLE_ROUNDS,
    assume_check: {
      skipped: false,
      both_not_stated: bothNotStated,
    },
  } as unknown as DebateCheckpoint;
  const cfg: BadTestimonyDashboardConfig = resolveBadTestimonyDashboardConfig({
    order7Enabled: true,
    order7LayersEnforcementEnabled: true,
  });
  const prevDash: BadTestimonyDashboardState = {
    enabled: true,
    order7_posture: {
      terra_c_accepted: true,
      terra_d_accepted: true,
      terra_c_messages: [],
      terra_d_messages: [],
    },
    order7_sort: storedSort,
  };
  let llmCalls = 0;
  const res = await runOrder7AfterRound4({
    cp,
    transports: makeTransports(async stage => {
      llmCalls++;
      throw new Error(`Expected 0 LLM calls on cached NO ROW LAID sort, got ${stage}`);
    }),
    cfg,
    prevDash,
    keystoneGrantsEntries: [],
    rounds: SAMPLE_ROUNDS,
    addedCosts: [],
    warnings: [],
    readingNotes: [],
    entryReadingRun: true,
  });
  assert.equal(llmCalls, 0, 'Stored sort with NO ROW LAID items must be reused with 0 LLM calls');
  assert.equal(res.order7Sort?.status, 'COMPLETED');
  assert.equal(res.order7Sort?.facts[0].terra_c?.no_row_laid, true);
  assert.equal(res.order7Sort?.facts[1].terra_d?.no_row_laid, true);
});
