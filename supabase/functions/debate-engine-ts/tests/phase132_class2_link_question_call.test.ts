import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  applyClass2LinkQuestionDecisionsToLedger,
  applyP5ResponseUpdates,
  applyPhase2DebaterSystemPrompt,
  buildClass2LinkQuestionUserPrompt,
  checkClass2LinkQuestionItem,
  CLASS2_LINK_QUESTION_LAYERS_ENDING,
  getClass2LinkQuestionSystemPrompt,
  collectClearedClass2LinkQuestionDisplayItems,
  collectHeldClass2LinkQuestionDisplayItems,
  computeLowerLayersShown,
  computePhase2ConcedeCounts,
  formatDashboardPartABlock,
  formatDebaterOpenEntriesBlock,
  getEffectiveOpenEntriesHeader,
  getEffectivePhase2BadTestimonyRule,
  getEffectiveResponseP5Prompt,
  parseClass2LinkQuestionReply,
  PHASE2_B1_BAD_TESTIMONY_RULE,
  PHASE2_RESPONSE_P5_PROMPT,
  renderBadTestimonyDashboardTranscriptSection,
  resolveBadTestimonyDashboardConfig,
  resolveBadTestimonyPrompts,
  type BadTestimonyDashboardState,
  type BadTestimonyHeldLinkQuestion,
} from '../core/bad_testimony_dashboard.ts';
import {
  applyReadersLayersRule,
  buildLayersSendBackPrompt,
  READERS_LAYERS_ENDING_RECORD_ONLY,
} from '../core/readers_layers_rule.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildPhase2JudgeCall2UserPrompt,
} from '../prompts/panel_prompts.ts';
import { circularDraft3Enabled } from '../core/circular_draft3.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  runClass2LinkQuestionCall,
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';

function withEnv(
  vars: Record<string, string | undefined>,
  fn: () => void | Promise<void>,
): Promise<void> {
  const saved: Record<string, string | undefined> = {};
  for (const k of Object.keys(vars)) {
    saved[k] = process.env[k];
    if (vars[k] === undefined) delete process.env[k];
    else process.env[k] = vars[k];
  }
  const restore = () => {
    for (const k of Object.keys(vars)) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  };
  try {
    const res = fn();
    if (res && typeof (res as Promise<void>).then === 'function') {
      return (res as Promise<void>).finally(restore);
    }
    restore();
    return Promise.resolve();
  } catch (err) {
    restore();
    throw err;
  }
}

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: [
    'DECLARED CHAIN:',
    'D1: Acts 2:30 requires the fruit of David\'s loins according to the flesh.',
    'D2: Joseph is the named biological father of Jesus.',
    '',
    '### LINK 1 (D1):',
    '[L1] Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
    '[L2] osphys (G3751) means procreative loins in the KJV lexicon.',
    '[L3] Romans 1:3 "made of the seed of David according to the flesh"',
    '[L4] Therefore the promised seed proceeds from David\'s loins.',
  ].join('\n'),
  CR2: [
    'LINK 2 (D2): Resting on D1 above:',
    '[L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife"',
    '[L2] pater (G3962) means father in Luke 2:48.',
    '[L3] Luke 2:48 "thy father and I have sought thee sorrowing."',
    '[L4] Therefore Joseph is the named father through whom the royal line runs.',
  ].join('\n'),
  DR1: [
    'DECLARED CHAIN:',
    'C1: Matthew 1:20 names the conception of the Holy Ghost.',
    'CK: Jesus had no human biological father.',
  ].join('\n'),
  DR2: [
    'LINK 2 (CK):',
    '[L1] Luke 1:32 "and the Lord God shall give unto him the throne of his father David:"',
    '[L2] sperma (G4690) means seed or offspring in the KJV lexicon.',
    '[L3] Romans 1:3 "made of the seed of David according to the flesh"',
    '[L4] Therefore David\'s flesh reached Christ through Mary alone without Joseph.',
  ].join('\n'),
};

const SERVED_MAP = new Map<string, string>([
  ['G3751', 'G3751 osphys: the loin; internally procreative power'],
  ['G3962', 'G3962 pater: a father'],
  ['G4690', 'G4690 sperma: seed, offspring'],
  ['H9999', 'H9999 unrelated: should not be copied into block lexicon'],
]);

function makeHeldItem(opts: {
  side: 'DEFENDER' | 'CHALLENGER';
  round: 'CR2' | 'DR2';
  quote: string;
  block: string;
  reason?: string;
  establishment?: string;
}): BadTestimonyHeldLinkQuestion {
  return {
    step1_idx: 0,
    orig_step1_idx: 0,
    hold_code: 'CLASS2_HELD_LINK_QUESTION',
    counts: 0,
    enclosing_block: opts.block,
    entry: {
      run: 'p132-test',
      side: opts.side,
      round: opts.round,
      quote: opts.quote,
      class: 'CLASS 2',
      opened_round: opts.round,
      status_at_close: 'OPEN',
      curing_quote: null,
      card: {
        l1_verse: 'Luke 1:32',
        l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
        l3_support: 'Romans 1:3',
        l4_footing: {
          tagged_l4: true,
          lower_layers_shown: 3,
          presupposes_final_answer: false,
          disputed_ground_used: null,
        },
        establishment: opts.establishment ?? 'SECRET_ADMIN_ESTABLISHMENT_NEVER_SEND',
      },
      reason: opts.reason ?? 'SECRET_ADMIN_REASON_NEVER_SEND',
      step1_idx: 0,
      orig_step1_idx: 0,
    },
  };
}

test('P132-1: Switch OFF guarantees 0-byte invariance across all §5 prompt surfaces and skips Link Question call', async () => {
  await withEnv({ CLASS2_LINK_QUESTION_ENABLED: undefined }, async () => {
    assert.equal(getEffectivePhase2BadTestimonyRule(), PHASE2_B1_BAD_TESTIMONY_RULE);
    assert.equal(getEffectiveResponseP5Prompt(), PHASE2_RESPONSE_P5_PROMPT);
    assert.equal(
      getEffectiveOpenEntriesHeader().includes('for a circular line or a marked inference'),
      false,
    );
    assert.equal(getEffectiveOpenEntriesHeader().includes('for a circular line,'), true);

    const cfg = resolveBadTestimonyDashboardConfig({
      enabled: true,
      partAEnabled: true,
      partBEnabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
      debatersEntriesEnabled: true,
    });
    assert.equal(resolveBadTestimonyPrompts(cfg).prompts.responseP5Prompt, PHASE2_RESPONSE_P5_PROMPT);

    const debaterSys = applyPhase2DebaterSystemPrompt('BASE_SYS', 'plain', true);
    assert.ok(debaterSys.includes(PHASE2_B1_BAD_TESTIMONY_RULE));
    assert.equal(debaterSys.includes('finds no link'), false);

    const call2Prompt = buildPhase2JudgeCall2UserPrompt([], {
      acknowledgmentEnabled: true,
      statementHeldAgainstGradesEnabled: true,
      concedeByCountEnabled: true,
    });
    assert.ok(call2Prompt.includes(PHASE2_B1_BAD_TESTIMONY_RULE));
    assert.equal(call2Prompt.includes('finds no link'), false);

    // Zero LLM calls when switch is OFF
    let llmCalls = 0;
    const cp = createInitialCheckpoint({
      run_token: 'p132-off',
      topic: 'Did Jesus have a biological human father?',
    });
    const res = await runClass2LinkQuestionCall({
      cp,
      transports: {
        llm: {
          call: async () => {
            llmCalls++;
            return { ok: true, text: '{"items":[]}', finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 };
          },
        },
      },
      cfg,
      afterRound: 2,
      adminHeldItems: [
        makeHeldItem({
          side: 'CHALLENGER',
          round: 'DR2',
          quote: "Therefore David's flesh reached Christ through Mary alone without Joseph.",
          block: SAMPLE_ROUNDS.DR2,
        }),
      ],
      existingLedger: [],
      cappedRounds: SAMPLE_ROUNDS,
      effectiveChecklist: {
        defender_links: [],
        challenger_links: [],
        pressed_verses: [],
        collisions: [],
      },
      lex: { text: '', servedMap: SERVED_MAP, addedMap: new Map() },
      addedCosts: [],
      stepDeadlineMs: Date.now() + 120_000,
      warnings: [],
    });
    assert.equal(llmCalls, 0);
    assert.equal(res.callRecord, null);
    assert.equal(res.decisions.length, 0);
  });
});

test('P132-2: Verbatim 2fb8771a2 §1 prompt and §5 switch-ON wording across debaters, judges, enforcers, open entries, and P5 (0 anchor warnings)', async () => {
  // §1 verbatim checks
  const linkQuestionSysPrompt = getClass2LinkQuestionSystemPrompt();
  assert.ok(
    linkQuestionSysPrompt.startsWith(
      'A side of a debate laid the numbered steps below, each marked as its own inference. The question is the same for both sides.',
    ),
  );
  assert.ok(
    linkQuestionSysPrompt.includes(
      circularDraft3Enabled()
        ? '\nTHE QUESTION, for each step: do the lower layers shown, two or more together, lead to the step?'
        : 'THE QUESTION, for each step: set that side\'s own answer to the topic aside. Do the lower layers shown, two or more together, lead to the step? Where the step is itself that answer, ask whether the layers lead to it without taking it as given.',
    ),
  );
  assert.ok(linkQuestionSysPrompt.includes(CLASS2_LINK_QUESTION_LAYERS_ENDING));
  assert.equal(linkQuestionSysPrompt.includes(READERS_LAYERS_ENDING_RECORD_ONLY), false);
  assert.ok(
    linkQuestionSysPrompt.endsWith(
      'Return strict JSON and nothing else: {"items":[{"num":<n>,"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."},"answer":"LEADS|NO LINK SHOWN","unlinked":"<words of the step, whole, or null>"}]}',
    ),
  );

  await withEnv({ CLASS2_LINK_QUESTION_ENABLED: 'true' }, () => {
    const draft3 = circularDraft3Enabled();
    const b1 = getEffectivePhase2BadTestimonyRule();
    assert.ok(
      b1.includes(
        draft3
          ? '(2) relies on a fact no quoted row states, where the step is not marked as inference, or shows fewer than two lower layers, or does not show the link from each of two of them to the inference;'
          : "(2) relies on a fact no quoted row states, where the step is not marked as inference, or shows fewer than two lower layers, or where the layers shown do not lead to it with that side's own answer to the topic set aside or, where the step is itself that answer, without taking it as given;",
      ),
    );
    assert.ok(
      b1.includes(
        'A step marked as inference that stands on at least two of the lower layers, shown, with the link from each to the inference, is not bad testimony for want of a verse that states it.',
      ),
    );
    assert.equal(
      b1.includes('A step marked as inference that shows two lower layers is not bad testimony for want of a verse that states it.'),
      false,
    );
    assert.ok(
      b1.includes(
        'or, for a step under (2) that is marked as inference, when the first reader finds it and the second, shown its block, finds no link;',
      ),
    );
    assert.equal(b1.includes('for a circular line the layers'), false);
    assert.equal((b1.match(draft3 ? /for a marked inference it quotes at least two of the lower layers, shown, with the link from each to the inference; for a circular line, instead,/g : /for a circular line or a marked inference/g) || []).length, 2);

    // Open entries header + formatted block
    const marked = draft3 ? '(for a marked inference, at least two of the lower layers, shown, with the link from each to the inference)' : 'for a circular line or a marked inference,';
    assert.ok(
      getEffectiveOpenEntriesHeader().includes(marked),
    );
    const openState = {
      enabled: true,
      config: resolveBadTestimonyDashboardConfig({
        enabled: true,
        readingsEnabled: true,
        concedeByCountEnabled: true,
        debatersEntriesEnabled: true,
      }),
      phase2_ledger: [
        {
          num: 1,
          side: 'CHALLENGER' as const,
          round: 'DR2' as const,
          entered_after_round: 2 as const,
          line_pos_in_round: 1,
          link_id: 'CK',
          quote: "Therefore David's flesh reached Christ through Mary alone without Joseph.",
          class: 'CLASS 2' as const,
          card: {
            l1_verse: 'Luke 1:32',
            l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE' as const, served_gloss_snippet: null },
            l3_support: 'Romans 1:3',
            l4_footing: { tagged_l4: true, lower_layers_shown: 3, presupposes_final_answer: false, disputed_ground_used: null },
            establishment: 'Unlinked inference.',
          },
          status: 'OPEN' as const,
          count: 1,
          laid_in_rounds: ['DR2' as const],
          laid_quotes: ["Therefore David's flesh reached Christ through Mary alone without Joseph."],
        },
      ],
    } as unknown as BadTestimonyDashboardState;
    const openBlock = formatDebaterOpenEntriesBlock(openState, 'CHALLENGER', 3);
    assert.ok(openBlock.includes(marked));

    // Response reader P5 + readers_layers_rule 0 anchor warnings
    const cfg = resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true });
    const p5 = resolveBadTestimonyPrompts(cfg).prompts.responseP5Prompt!;
    assert.equal((p5.match(/for a circular line or a marked inference/g) || []).length, draft3 ? 0 : 3);
    if (draft3) assert.equal((p5.match(/for a circular line, instead, it /g) || []).length, 2);
    const layerWarnings: string[] = [];
    const p5Layered = applyReadersLayersRule(p5, 'P5', true, layerWarnings);
    assert.equal(layerWarnings.length, 0);
    assert.ok(p5Layered.includes('LAYERS ON EVERY DECISION:'));

    // Debater, Judge Call 2, Central Enforcer, Final Oversight all receive updated §5 B1
    const debaterSys = applyPhase2DebaterSystemPrompt('BASE_SYS', 'oracle', true);
    assert.ok(debaterSys.includes('finds no link;'));
    const call2Prompt = buildPhase2JudgeCall2UserPrompt([], {
      acknowledgmentEnabled: true,
      statementHeldAgainstGradesEnabled: true,
      concedeByCountEnabled: true,
    });
    assert.ok(call2Prompt.includes('finds no link;'));

    const ceMsgs = buildCentralEnforcerMessages(
      SAMPLE_ROUNDS,
      { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] },
      null,
      { noticeEnabled: true, concedeByCountEnabled: true },
    );
    assert.ok(ceMsgs[0].content.includes('finds no link;'));

    const foMsgs = buildFinalOversightMessages(
      SAMPLE_ROUNDS,
      [],
      [],
      null,
      {
        noticeEnabled: true,
        acknowledgmentEnabled: true,
        concedeByCountEnabled: true,
        violationStatementsEnabled: false,
      },
    );
    assert.ok(foMsgs[0].content.includes('finds no link;'));
  });
});

test('P132-3: §2 user prompt sends TOPIC, side answer, step, block, named links, and block lexicon rows while excluding admin reason', () => {
  const held = makeHeldItem({
    side: 'DEFENDER',
    round: 'CR2',
    quote: 'Therefore Joseph is the named father through whom the royal line runs.',
    block: SAMPLE_ROUNDS.CR2,
    reason: 'ADMIN_SECRET_REASON_XYZ',
    establishment: 'ADMIN_SECRET_ESTABLISHMENT_XYZ',
  });
  const { userPrompt, itemContexts } = buildClass2LinkQuestionUserPrompt({
    topic: 'Did Jesus have a biological human father?',
    items: [held],
    rounds: SAMPLE_ROUNDS,
    servedMap: SERVED_MAP,
  });

  assert.equal(itemContexts.length, 1);
  assert.ok(userPrompt.includes('TOPIC: Did Jesus have a biological human father?'));
  assert.ok(userPrompt.includes('STEP 1'));
  assert.ok(userPrompt.includes('SIDE: DEFENDER'));
  assert.ok(userPrompt.includes("SIDE'S ANSWER TO THE TOPIC:"));
  assert.ok(userPrompt.includes('Joseph is the named biological father of Jesus.'));
  assert.ok(userPrompt.includes('STEP (WHOLE): [CR2] "Therefore Joseph is the named father through whom the royal line runs."'));
  assert.ok(userPrompt.includes('BLOCK (WHOLE):'));
  assert.ok(userPrompt.includes('Matthew 1:20'));
  // Named link D1 from CR1 included whole + its lexicon row G3751!
  assert.ok(userPrompt.includes('NAMED LINKS IN BLOCK (WHOLE):'));
  assert.ok(userPrompt.includes('Acts 2:30'));
  assert.ok(userPrompt.includes('G3962 pater: a father'));
  assert.ok(userPrompt.includes('G3751 osphys: the loin; internally procreative power'));
  // Unrelated lexicon row excluded!
  assert.equal(userPrompt.includes('H9999'), false);
  // Admin reason and establishment STRICTLY EXCLUDED!
  assert.equal(userPrompt.includes('ADMIN_SECRET_REASON_XYZ'), false);
  assert.equal(userPrompt.includes('ADMIN_SECRET_ESTABLISHMENT_XYZ'), false);
});

test('P132-4: §3 deterministic checks verify LEADS (2 block/named-link lower layers + link sentences) and NO LINK SHOWN (unlinked in step + valid layers)', () => {
  const stepQuote = "Therefore David's flesh reached Christ through Mary alone without Joseph.";
  const blockAndNamed = `${SAMPLE_ROUNDS.DR2}\n\n${SAMPLE_ROUNDS.CR1}`;

  // Valid LEADS (2 lower layers in block + substantive links)
  const validLeadsMap = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'LEADS',
        unlinked: null,
        layers: {
          l1: 'Luke 1:32 "and the Lord God shall give unto him the throne of his father David:"',
          l2: 'sperma (G4690) seed, offspring',
          l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
          links: {
            l1: 'Luke 1:32 sets the Davidic throne promise.',
            l2: 'G4690 sperma names fleshly offspring.',
            l3: 'Romans 1:3 names seed of David according to the flesh.',
          },
          l4: 'The three block layers together lead to the step.',
        },
      },
    ],
  });
  assert.equal(checkClass2LinkQuestionItem(validLeadsMap.get(1), stepQuote, blockAndNamed).valid, true);

  // Invalid LEADS: verses NOT found in block/named links
  const outsideLeadsMap = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'LEADS',
        unlinked: null,
        layers: {
          l1: 'Genesis 1:1 "In the beginning God created the heaven and the earth."',
          l2: 'NOT LAID',
          l3: 'John 1:1 "In the beginning was the Word"',
          links: {
            l1: 'Genesis 1:1 is outside the block.',
            l3: 'John 1:1 is outside the block.',
          },
          l4: 'Neither verse appears in the block.',
        },
      },
    ],
  });
  assert.equal(
    checkClass2LinkQuestionItem(outsideLeadsMap.get(1), stepQuote, SAMPLE_ROUNDS.DR2).reason,
    'leads_fewer_than_two_layers_in_block',
  );

  // Invalid LEADS: missing link sentence for a shown layer
  const noLinksLeadsMap = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'LEADS',
        unlinked: null,
        layers: {
          l1: 'Luke 1:32 "throne of his father David"',
          l2: 'NOT LAID',
          l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
          links: { l1: 'Luke 1:32 carries it.' },
          l4: 'Missing l3 link sentence.',
        },
      },
    ],
  });
  assert.equal(
    checkClass2LinkQuestionItem(noLinksLeadsMap.get(1), stepQuote, SAMPLE_ROUNDS.DR2).valid,
    false,
  );

  // Valid NO LINK SHOWN (unlinked verbatim in step + valid layers)
  const validNoLinkMap = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'NO LINK SHOWN',
        unlinked: 'through Mary alone without Joseph',
        layers: {
          l1: 'Luke 1:32 "and the Lord God shall give unto him the throne of his father David:"',
          l2: 'NOT LAID',
          l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
          links: {
            l1: 'Luke 1:32 does not name Mary as Davidic.',
            l3: 'Romans 1:3 does not state descent through Mary alone.',
          },
          l4: 'Neither lower layer leads to the Mary-alone clause.',
        },
      },
    ],
  });
  assert.equal(checkClass2LinkQuestionItem(validNoLinkMap.get(1), stepQuote, SAMPLE_ROUNDS.DR2).valid, true);

  // Invalid NO LINK SHOWN: unlinked not found in step
  const badUnlinkedMap = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'NO LINK SHOWN',
        unlinked: 'some invented words not in the step',
        layers: {
          l1: 'Luke 1:32 "throne of his father David"',
          l2: 'NOT LAID',
          l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
          links: { l1: 'Luke 1:32 does not state it.', l3: 'Romans 1:3 does not state it.' },
          l4: 'Unlinked clause was not copied from step.',
        },
      },
    ],
  });
  assert.equal(
    checkClass2LinkQuestionItem(badUnlinkedMap.get(1), stepQuote, SAMPLE_ROUNDS.DR2).reason,
    'no_link_shown_unlinked_not_in_step',
  );
});

test('P132-5: Full stagePhase2ReadingsStep1/Step2 executes standalone backup Link Question call after signed posture, sends back once on missing layers, clears LEADS, enters NO LINK SHOWN, and holds failed/no-reply items at counts=0', async () => {
  await withEnv(
    {
      CLASS2_LINK_QUESTION_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false',
      LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'false',
    },
    async () => {
      const buildCp = (): DebateCheckpoint => {
        const base = createInitialCheckpoint({
          run_token: 'p132-pipeline',
          topic: 'Did Jesus have a biological human father?',
          bad_testimony_dashboard: {
            enabled: true,
            partAEnabled: true,
            partBEnabled: true,
            readingsEnabled: true,
            concedeByCountEnabled: true,
          },
        });
        return {
          ...base,
          rounds: { ...SAMPLE_ROUNDS },
          debate_lexicon_sheet: [
            'G3751 osphys: the loin; internally procreative power',
            'G3962 pater: a father',
            'G4690 sperma: seed, offspring',
          ].join('\n'),
          reader_posture_exchanges: {
            btd_admin: {
              placed: true,
              exchange: [
                { role: 'user', content: 'ADMIN_POSTURE_PROMPT' },
                { role: 'assistant', content: 'I ACCEPT' },
              ],
            },
            btd_backup: {
              placed: true,
              exchange: [
                { role: 'user', content: 'BACKUP_SIGNED_POSTURE_PROMPT' },
                { role: 'assistant', content: 'BACKUP_SIGNED_POSTURE_ACCEPT' },
              ],
            },
          },
        };
      };

      const p1AdminJson = JSON.stringify({
        entries: [
          // Step 1 (DEFENDER): will be cleared via LEADS
          {
            run: 'p132-pipeline',
            side: 'DEFENDER',
            round: 'CR2',
            quote: 'Therefore Joseph is the named father through whom the royal line runs.',
            class: 'CLASS 2',
            opened_round: 'CR2',
            status_at_close: 'OPEN',
            curing_quote: null,
            card: {
              l1_verse: 'Matthew 1:20',
              l2_lexicon: { strong: 'G3962', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
              l3_support: 'Luke 2:48',
              l4_footing: { tagged_l4: true, lower_layers_shown: 3, presupposes_final_answer: false, disputed_ground_used: null },
              establishment: 'SECRET_ADMIN_EST_1',
            },
            reason: 'SECRET_ADMIN_REASON_1',
          },
          // Step 2 (CHALLENGER): will be confirmed via NO LINK SHOWN -> enters ledger!
          {
            run: 'p132-pipeline',
            side: 'CHALLENGER',
            round: 'DR2',
            quote: "Therefore David's flesh reached Christ through Mary alone without Joseph.",
            class: 'CLASS 2',
            opened_round: 'DR2',
            status_at_close: 'OPEN',
            curing_quote: null,
            card: {
              l1_verse: 'Luke 1:32',
              l2_lexicon: { strong: 'G4690', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
              l3_support: 'Romans 1:3',
              l4_footing: { tagged_l4: true, lower_layers_shown: 3, presupposes_final_answer: false, disputed_ground_used: null },
              establishment: 'SECRET_ADMIN_EST_2',
            },
            reason: 'SECRET_ADMIN_REASON_2',
          },
          // Step 3 (DEFENDER CR1): missing layers on initial + still missing after 1 send-back -> HELD (counts 0)
          {
            run: 'p132-pipeline',
            side: 'DEFENDER',
            round: 'CR1',
            quote: "Therefore the promised seed proceeds from David's loins.",
            class: 'CLASS 2',
            opened_round: 'CR1',
            status_at_close: 'OPEN',
            curing_quote: null,
            card: {
              l1_verse: 'Acts 2:30',
              l2_lexicon: { strong: 'G3751', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
              l3_support: 'Romans 1:3',
              l4_footing: { tagged_l4: true, lower_layers_shown: 3, presupposes_final_answer: false, disputed_ground_used: null },
              establishment: 'SECRET_ADMIN_EST_3',
            },
            reason: 'SECRET_ADMIN_REASON_3',
          },
        ],
      });

      const recordedCalls: LlmCallRequest[] = [];
      const transports: OrchestratorTransports = {
        llm: {
          call: async (req: LlmCallRequest) => {
            recordedCalls.push(req);
            if (req.stage.includes('_P1_') && req.seat === 'btd_admin') {
              return { ok: true, text: p1AdminJson, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 80 };
            }
            if (req.stage.includes('_P1_') && req.seat === 'btd_backup') {
              return { ok: true, text: '{"entries":[]}', finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 10 };
            }
            if (req.stage === 'BAD_TESTIMONY_LINK_Q_R2_LUNA') {
              return {
                ok: true,
                finish_reason: 'stop',
                prompt_tokens: 120,
                completion_tokens: 90,
                text: JSON.stringify({
                  items: [
                    {
                      num: 1,
                      answer: 'LEADS',
                      unlinked: null,
                      layers: {
                        l1: 'Matthew 1:20 "Joseph, thou son of David"',
                        l2: 'pater (G3962) father',
                        l3: 'Luke 2:48 "thy father and I have sought thee sorrowing."',
                        links: {
                          l1: 'Matthew 1:20 names Joseph as son of David.',
                          l2: 'G3962 pater means father.',
                          l3: 'Luke 2:48 names Joseph as father.',
                        },
                        l4: 'All three block layers lead to the royal-line step.',
                      },
                    },
                    {
                      num: 2,
                      answer: 'NO LINK SHOWN',
                      unlinked: 'through Mary alone without Joseph',
                      layers: {
                        l1: 'Luke 1:32 "give unto him the throne of his father David"',
                        l2: 'NOT LAID',
                        l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
                        links: {
                          l1: 'Luke 1:32 does not state descent through Mary alone.',
                          l3: 'Romans 1:3 does not state descent through Mary alone.',
                        },
                        l4: 'Neither lower layer shown leads to Mary alone without Joseph.',
                      },
                    },
                    {
                      num: 3,
                      answer: 'NO LINK SHOWN',
                      unlinked: "proceeds from David's loins",
                      layers: { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', links: {}, l4: 'Missing layers.' },
                    },
                  ],
                }),
              };
            }
            if (req.stage === 'BAD_TESTIMONY_LINK_Q_R2_LUNA_SENDBACK') {
              // Still missing valid layers -> must be HELD (counts 0), NEVER sent back a 2nd time!
              return {
                ok: true,
                finish_reason: 'stop',
                prompt_tokens: 140,
                completion_tokens: 30,
                text: JSON.stringify({
                  items: [
                    {
                      num: 3,
                      answer: 'NO LINK SHOWN',
                      unlinked: "proceeds from David's loins",
                      layers: { l1: 'NONE', l2: 'NONE', l3: 'NONE', links: {}, l4: 'NONE' },
                    },
                  ],
                }),
              };
            }
            throw new Error(`Unexpected LLM stage called: ${req.stage}`);
          },
        },
      };

      let cur = await stagePhase2ReadingsStep1(buildCp(), transports, 2, []);
      while (cur.stage_cursor === 'PHASE2_READINGS_R2_STEP1') {
        cur = await stagePhase2ReadingsStep1(cur, transports, 2, []);
      }
      cur = await stagePhase2ReadingsStep2(cur, transports, 2);
      while (cur.stage_cursor === 'PHASE2_READINGS_R2_STEP2') {
        cur = await stagePhase2ReadingsStep2(cur, transports, 2);
      }

      const stagesCalled = recordedCalls.map(c => c.stage);
      // Ordinary P2 and P3 were NEVER called (held entries excluded per §0)!
      assert.equal(stagesCalled.some(s => s.includes('_P2_')), false);
      assert.equal(stagesCalled.some(s => s.includes('_P3_')), false);
      // Standalone Link Question + exactly 1 send-back fired!
      const linkQCall = recordedCalls.find(c => c.stage === 'BAD_TESTIMONY_LINK_Q_R2_LUNA');
      const sbCalls = recordedCalls.filter(c => c.stage === 'BAD_TESTIMONY_LINK_Q_R2_LUNA_SENDBACK');
      assert.ok(linkQCall);
      assert.equal(sbCalls.length, 1);

      // Signed posture turns placed right after system prompt (§0)!
      assert.equal(linkQCall!.messages[0].role, 'system');
      assert.ok(linkQCall!.messages[0].content.includes(CLASS2_LINK_QUESTION_LAYERS_ENDING));
      assert.equal(linkQCall!.messages[1].content, 'BACKUP_SIGNED_POSTURE_PROMPT');
      assert.equal(linkQCall!.messages[2].content, 'BACKUP_SIGNED_POSTURE_ACCEPT');
      assert.equal(linkQCall!.messages[3].role, 'user');
      // Admin reasons NEVER sent (§2)!
      const userBody = linkQCall!.messages[3].content;
      assert.equal(userBody.includes('SECRET_ADMIN_REASON'), false);
      assert.equal(userBody.includes('SECRET_ADMIN_EST'), false);

      // Send-back uses exact live buildLayersSendBackPrompt words (§3(c))!
      assert.equal(
        sbCalls[0].messages[sbCalls[0].messages.length - 1].content,
        buildLayersSendBackPrompt(['step 3']),
      );

      // Verify outcomes & ledger!
      const dash = cur.bad_testimony_dashboard!;
      assert.equal(dash.class2_link_question_decisions?.length, 3);
      assert.deepEqual(
        dash.class2_link_question_decisions!.map(d => ({
          num: d.num,
          side: d.side,
          outcome: d.outcome,
          counts: d.counts,
          sendback_used: d.sendback_used,
        })),
        [
          { num: 1, side: 'DEFENDER', outcome: 'CLEARED_LEADS', counts: 0, sendback_used: false },
          { num: 2, side: 'CHALLENGER', outcome: 'CONFIRMED_NO_LINK_SHOWN', counts: 1, sendback_used: false },
          { num: 3, side: 'DEFENDER', outcome: 'HELD', counts: 0, sendback_used: true },
        ],
      );

      // ONLY Step 2 entered phase2_ledger (same path as circular line)!
      const ledger = dash.phase2_ledger || [];
      assert.equal(ledger.length, 1);
      assert.equal(ledger[0].side, 'CHALLENGER');
      assert.equal(ledger[0].class, 'CLASS 2');
      assert.equal(ledger[0].status, 'OPEN');
      assert.equal(ledger[0].count, 1);
      assert.equal(ledger[0].entry_source, 'LINK_QUESTION');

      const counts = computePhase2ConcedeCounts(ledger, [], {
        concedeByCountEnabled: true,
        order7KeystoneConcedeEnabled: false,
      });
      assert.equal(counts.counts_by_side.DEFENDER, 0);
      assert.equal(counts.counts_by_side.CHALLENGER, 1);

      // Scenario B: No-reply / failed call -> HELD (counts 0), nothing entered!
      const failRes = await runClass2LinkQuestionCall({
        cp: buildCp(),
        transports: {
          llm: {
            call: async () => {
              throw new Error('simulated network failure');
            },
          },
        },
        cfg: resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true }),
        afterRound: 2,
        adminHeldItems: [
          makeHeldItem({
            side: 'DEFENDER',
            round: 'CR2',
            quote: 'Therefore Joseph is the named father through whom the royal line runs.',
            block: SAMPLE_ROUNDS.CR2,
          }),
        ],
        existingLedger: [],
        cappedRounds: SAMPLE_ROUNDS,
        effectiveChecklist: {
          defender_links: [],
          challenger_links: [],
          pressed_verses: [],
          collisions: [],
        },
        lex: { text: '', servedMap: SERVED_MAP, addedMap: new Map() },
        addedCosts: [],
        stepDeadlineMs: Date.now() + 120_000,
        warnings: [],
      });
      assert.equal(failRes.ledger.length, 0);
      assert.equal(failRes.decisions.length, 1);
      assert.equal(failRes.decisions[0].outcome, 'HELD');
      assert.equal(failRes.decisions[0].counts, 0);
      assert.equal(failRes.decisions[0].reason_held, 'no_reply');
    },
  );
});

test('P132-6 (WALL-18060 limit b): Held Class 2 link questions print on THE POSITIONS page and transcript when switch ON (0-byte diff when OFF)', async () => {
  const heldItem = makeHeldItem({
    side: 'CHALLENGER',
    round: 'DR2',
    quote: 'Therefore Davidic descent reached the flesh solely through Mary.',
    block: SAMPLE_ROUNDS.DR2,
  });
  const baseState = {
    enabled: true,
    status: 'OK',
    prompts_status: 'RESOLVED',
    config: resolveBadTestimonyDashboardConfig({
      enabled: true,
      partAEnabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
    }),
    missed_class1_candidates: [],
    backup_audit_flags: [],
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    keystone_grants_entries: [
      {
        side: 'DEFENDER',
        keystone_id: 'D2',
        keystone_num: 1,
        keystone_round: 'CR1',
        keystone_line: 'Joseph is the named Davidic father.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
      {
        side: 'CHALLENGER',
        keystone_id: 'CK',
        keystone_num: 2,
        keystone_round: 'DR1',
        keystone_line: 'Christ had no human biological father.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
    ],
    final_entries: [],
    sign_offs: [],
    warnings: [],
    class2_held_link_questions: [heldItem],
    class2_link_question_decisions: [
      {
        num: 1,
        after_round: 2,
        side: 'CHALLENGER',
        round: 'DR2',
        quote: heldItem.entry.quote,
        answer: null,
        unlinked: null,
        layers: null,
        outcome: 'HELD',
        counts: 0,
        sendback_used: true,
        reason_held: 'sendback_failed',
      },
    ],
  } as unknown as BadTestimonyDashboardState;

  await withEnv({ CLASS2_LINK_QUESTION_ENABLED: 'false' }, () => {
    const pageOff = formatDashboardPartABlock(baseState, 'judge');
    const txOff = renderBadTestimonyDashboardTranscriptSection(baseState, undefined, SAMPLE_ROUNDS);
    assert.equal(pageOff.includes('HELD LINK QUESTIONS'), false);
    assert.equal(txOff.includes('Held Class 2 Link Questions'), false);
  });

  await withEnv({ CLASS2_LINK_QUESTION_ENABLED: 'true' }, () => {
    const items = collectHeldClass2LinkQuestionDisplayItems(baseState);
    assert.equal(items.length, 1);
    assert.equal(items[0].reason, 'sendback_failed');
    const pageOn = formatDashboardPartABlock(baseState, 'judge');
    const txOn = renderBadTestimonyDashboardTranscriptSection(baseState, undefined, SAMPLE_ROUNDS);
    assert.ok(pageOn.includes('HELD LINK QUESTIONS (counts 0):'));
    assert.ok(pageOn.includes(heldItem.entry.quote));
    assert.ok(pageOn.includes('sendback_failed'));
    assert.ok(txOn.includes('### Held Class 2 Link Questions (counts=0) (1)'));
    assert.ok(txOn.includes(heldItem.entry.quote));
  });
});

test('P132-7 (WALL-18060 limit c -- Plan D cure check): LINK_QUESTION cure requires a verified later quoted line giving the link in both P5 LAYERS SHOWN and CURED entry path', () => {
  const quote = 'Therefore Davidic descent reached the flesh solely through Mary.';
  const validLaterLine = 'In DR3 we show Acts 2:30 and Luke 3:23 together to link the genealogy step explicitly.';
  const rounds = {
    ...SAMPLE_ROUNDS,
    DR3: `[DR3] ${validLaterLine}`,
  };
  const held = makeHeldItem({
    side: 'CHALLENGER',
    round: 'DR2',
    quote,
    block: SAMPLE_ROUNDS.DR2,
  });
  const decision = {
    num: 1,
    after_round: 2 as const,
    side: 'CHALLENGER' as const,
    round: 'DR2' as const,
    quote,
    answer: 'NO LINK SHOWN' as const,
    unlinked: 'reached the flesh solely through Mary',
    layers: {
      l1: 'Luke 1:34 "How shall this be, seeing I know not a man?"',
      l2: 'NOT LAID',
      l3: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son:"',
      links: { l1: 'States Marys present state.', l3: 'Bounds non-knowing to the pregnancy.' },
      l4: 'Neither layer states Marys tribal descent.',
    },
    outcome: 'CONFIRMED_NO_LINK_SHOWN' as const,
    counts: 1 as const,
    sendback_used: false,
  };

  // 1. Entry with status_at_close=OPEN enters as OPEN count=1
  const openLedger = applyClass2LinkQuestionDecisionsToLedger({
    existingLedger: [],
    confirmed: [{ held, decision }],
    afterRound: 2,
    rounds,
  });
  assert.equal(openLedger.length, 1);
  assert.equal(openLedger[0].status, 'OPEN');
  assert.equal(openLedger[0].count, 1);
  assert.equal(openLedger[0].entry_source, 'LINK_QUESTION');

  // 2. P5 LAYERS SHOWN WITHOUT a verified later quoted line standing in DR3 -> coerced to NONE (stays OPEN!)
  const p5NoQuote = applyP5ResponseUpdates(
    openLedger,
    [
      {
        num: 1,
        laid_again: 'NO',
        laid_quote: null,
        response: 'LAYERS SHOWN',
        layers_round: null,
        response_quote: 'Fabricated quote not standing in DR3 at all.',
        carries: 'Two lower layers now link to the step.',
        why: 'Claims cured without real quote.',
      },
    ],
    [
      {
        num: 1,
        laid_again: 'NO',
        laid_quote: null,
        response: 'LAYERS SHOWN',
        layers_round: null,
        response_quote: 'Fabricated quote not standing in DR3 at all.',
        carries: 'Two lower layers now link to the step.',
        why: 'Claims cured without real quote.',
      },
    ],
    3,
    rounds,
  );
  assert.equal(p5NoQuote[0].status, 'OPEN', 'Unverified LAYERS SHOWN quote must NOT cure a LINK_QUESTION entry');

  // 3. P5 LAYERS SHOWN WITH a verified later quoted line standing in DR3 -> upgrades to LAYERS_SHOWN (count stays 1)
  const p5Verified = applyP5ResponseUpdates(
    openLedger,
    [
      {
        num: 1,
        laid_again: 'NO',
        laid_quote: null,
        response: 'LAYERS SHOWN',
        layers_round: null,
        response_quote: validLaterLine,
        carries: 'Acts 2:30 and Luke 3:23 linked explicitly in DR3.',
        why: 'Later line gives the link.',
      },
    ],
    [
      {
        num: 1,
        laid_again: 'NO',
        laid_quote: null,
        response: 'LAYERS SHOWN',
        layers_round: null,
        response_quote: validLaterLine,
        carries: 'Acts 2:30 and Luke 3:23 linked explicitly in DR3.',
        why: 'Later line gives the link.',
      },
    ],
    3,
    rounds,
  );
  assert.equal(p5Verified[0].status, 'LAYERS_SHOWN');
  assert.equal(p5Verified[0].response_quote, validLaterLine);

  // 4. Entry marked CURED with verified later curing_quote enters as CORRECTED_BY_SIDE (count=0); unverified stays OPEN (count=1)
  const heldCuredValid: BadTestimonyHeldLinkQuestion = {
    ...held,
    entry: { ...held.entry, status_at_close: 'CURED', curing_quote: validLaterLine },
  };
  const curedLedger = applyClass2LinkQuestionDecisionsToLedger({
    existingLedger: [],
    confirmed: [{ held: heldCuredValid, decision }],
    afterRound: 3,
    rounds,
  });
  assert.equal(curedLedger[0].status, 'CORRECTED_BY_SIDE');
  assert.equal(curedLedger[0].count, 0);

  const heldCuredBogus: BadTestimonyHeldLinkQuestion = {
    ...held,
    entry: { ...held.entry, status_at_close: 'CURED', curing_quote: 'Not in any later round.' },
  };
  const bogusCuredLedger = applyClass2LinkQuestionDecisionsToLedger({
    existingLedger: [],
    confirmed: [{ held: heldCuredBogus, decision }],
    afterRound: 3,
    rounds,
  });
  assert.equal(bogusCuredLedger[0].status, 'OPEN');
  assert.equal(bogusCuredLedger[0].count, 1);
});

test('P132-8 (WALL-18066 #3 & WALL-18071 #1(g)): computeLowerLayersShown rejects NOT LAID lines while keeping a subsequent real layer line', () => {
  const notLaidBlock = [
    'CLAIM 1',
    '[L1] NOT LAID -- Romans 1:3 was mentioned elsewhere, not quoted here.',
    '[L2] NOT LAID -- no Greek lexicon entry laid for sperma (G4690).',
    '[L3] NOT LAID -- Acts 2:30 cross-reference was omitted in this block.',
    '[L4] Therefore the lineage step stands without lower layers.',
  ].join('\n');
  const auditNotLaid = computeLowerLayersShown(
    notLaidBlock,
    'Therefore the lineage step stands without lower layers.',
  );
  assert.equal(auditNotLaid.has_l1, false);
  assert.equal(auditNotLaid.has_l2, false);
  assert.equal(auditNotLaid.has_l3, false);
  assert.equal(auditNotLaid.computed_lower_layers, 0);

  // WALL-18071 #1(g): first line NOT LAID + second line lays a real layer -> counts the real layer across [L1], [L2], [L3]
  const mixedBlock = [
    'CLAIM 2',
    '[L1] NOT LAID for the opening premise.',
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L2] NOT LAID for the first term.',
    '[L2] sperma (G4690) seed, offspring.',
    '[L3] NOT LAID for the first witness.',
    '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
    '[L4] Therefore Davidic descent runs through fleshly seed.',
  ].join('\n');
  const auditMixed = computeLowerLayersShown(
    mixedBlock,
    'Therefore Davidic descent runs through fleshly seed.',
  );
  assert.equal(auditMixed.has_l1, true);
  assert.equal(auditMixed.has_l2, true);
  assert.equal(auditMixed.has_l3, true);
  assert.equal(auditMixed.computed_lower_layers, 3);
});

test('P132-9 (WALL-18120 F1, F2, N2 & WALL-18121 #1/#3): cleared steps print layers+links beside held; W3 F2 l2 probe fails; empty block -> HELD (never NO LINK SHOWN)', async () => {
  // 1. W3 WALL-18120 F2 probe (WALL-18121 #3 permanent wrong-answer test):
  // l2 "the word flesh is used of the body here" must NOT match just because the block holds "flesh"
  const blockWithFleshOnly = [
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L4] Therefore Christ descended from David through Mary alone.',
  ].join('\n');
  const w3F2Probe = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'LEADS',
        unlinked: null,
        layers: {
          l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
          l2: 'the word flesh is used of the body here',
          l3: 'NOT LAID',
          links: {
            l1: 'Romans 1:3 names fleshly descent from David.',
            l2: 'Flesh refers to bodily descent.',
          },
          l4: 'Both layers together establish bodily descent.',
        },
      },
    ],
  });
  const f2Res = checkClass2LinkQuestionItem(
    w3F2Probe.get(1),
    'Therefore Christ descended from David through Mary alone.',
    blockWithFleshOnly,
  );
  assert.equal(f2Res.valid, false, 'W3 F2 probe: unlaid l2 containing single word "flesh" must FAIL');
  assert.equal(f2Res.reason, 'leads_fewer_than_two_layers_in_block');

  // Also reject l2 that only cites the L1 verse ref without Strongs/quoted span/whole value
  const l2VerseRefOnly = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'LEADS',
        unlinked: null,
        layers: {
          l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
          l2: 'In Romans 1:3 the word flesh refers to bodily lineage.',
          l3: 'NOT LAID',
          links: {
            l1: 'Romans 1:3 names fleshly descent.',
            l2: 'Romans 1:3 uses flesh for bodily lineage.',
          },
          l4: 'Both layers together establish bodily descent.',
        },
      },
    ],
  });
  assert.equal(
    checkClass2LinkQuestionItem(
      l2VerseRefOnly.get(1),
      'Therefore Christ descended from David through Mary alone.',
      blockWithFleshOnly,
    ).valid,
    false,
    'F2: l2 must not pass on a bare verse ref alone without Strongs, quoted span, or whole value',
  );

  // #6325 adversarial probes: bare verse ref ("Romans 1:3") AND copied L1 KJV quote in l2 MUST FAIL on zero-L2 block
  const l2BareRef = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'LEADS',
        unlinked: null,
        layers: {
          l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
          l2: 'Romans 1:3',
          l3: 'NOT LAID',
          links: { l1: 'Romans 1:3 names fleshly descent.', l2: 'Romans 1:3 repeats ref.' },
          l4: 'Tries to pass bare ref as l2.',
        },
      },
    ],
  });
  assert.equal(
    checkClass2LinkQuestionItem(
      l2BareRef.get(1),
      'Therefore Christ descended from David through Mary alone.',
      blockWithFleshOnly,
    ).valid,
    false,
    '#6325: bare verse ref "Romans 1:3" must NOT pass as l2',
  );

  const l2CopiesL1 = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'LEADS',
        unlinked: null,
        layers: {
          l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
          l2: 'Romans 1:3 "made of the seed of David according to the flesh"',
          l3: 'NOT LAID',
          links: { l1: 'Romans 1:3 names fleshly descent.', l2: 'Repeats L1 quote as L2.' },
          l4: 'Tries to double-count L1 as L2.',
        },
      },
    ],
  });
  assert.equal(
    checkClass2LinkQuestionItem(
      l2CopiesL1.get(1),
      'Therefore Christ descended from David through Mary alone.',
      blockWithFleshOnly,
    ).valid,
    false,
    '#6325: copying L1 KJV quote verbatim into l2 must NOT satisfy foundLowerWithLink=2',
  );

  const l2SubstringCopiesL1 = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'LEADS',
        unlinked: null,
        layers: {
          l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
          l2: 'The phrase "seed of David according to the flesh" is in the verse.',
          l3: 'NOT LAID',
          links: { l1: 'Romans 1:3 names fleshly descent.', l2: 'Repeats L1 quoted span as L2.' },
          l4: 'Tries to double-count L1 quoted span as L2.',
        },
      },
    ],
  });
  assert.equal(
    checkClass2LinkQuestionItem(
      l2SubstringCopiesL1.get(1),
      'Therefore Christ descended from David through Mary alone.',
      blockWithFleshOnly,
    ).valid,
    false,
    '#6325: quoted span copied verbatim from L1 without Strongs must NOT satisfy l2',
  );

  // Genuine l2 with shared Strongs / quoted span / whole value still PASSES
  const blockWithL2 = `${blockWithFleshOnly}\n[L2] sarx (G4561) means flesh, body.`;
  const validL2Strongs = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'LEADS',
        unlinked: null,
        layers: {
          l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
          l2: 'sarx (G4561) means flesh, body.',
          l3: 'NOT LAID',
          links: {
            l1: 'Romans 1:3 names fleshly descent.',
            l2: 'G4561 sarx confirms bodily flesh.',
          },
          l4: 'Both layers stand in the block.',
        },
      },
    ],
  });
  assert.equal(
    checkClass2LinkQuestionItem(
      validL2Strongs.get(1),
      'Therefore Christ descended from David through Mary alone.',
      blockWithL2,
    ).valid,
    true,
  );

  // 2. WALL-18120 N2 / WALL-18121 #1: empty/missing block -> HELD (never NO LINK SHOWN, 0 LLM calls)
  const validNoLinkReply = parseClass2LinkQuestionReply({
    items: [
      {
        num: 1,
        answer: 'NO LINK SHOWN',
        unlinked: 'through Mary alone',
        layers: {
          l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
          l2: 'NOT LAID',
          l3: 'Acts 2:30 "of the fruit of his loins"',
          links: {
            l1: 'Romans 1:3 does not name Mary.',
            l3: 'Acts 2:30 does not name Mary.',
          },
          l4: 'Neither row states Mary alone.',
        },
      },
    ],
  });
  const emptyBlockChk = checkClass2LinkQuestionItem(
    validNoLinkReply.get(1),
    'Therefore Christ descended from David through Mary alone.',
    '   ',
  );
  assert.equal(emptyBlockChk.valid, false, 'N2: NO LINK SHOWN must NOT pass when block is empty');
  assert.equal(emptyBlockChk.reason, 'block_not_found');

  await withEnv({ CLASS2_LINK_QUESTION_ENABLED: 'true' }, async () => {
    let llmCalls = 0;
    const cp = createInitialCheckpoint(
      {
        topic: 'Did Christ have a biological father?',
        defender_profile: 'plain',
        challenger_profile: 'plain',
        panel_size: 3,
      } as DebateCheckpoint['request'],
      'p132-n2',
    );
    const missingBlockHeld = makeHeldItem({
      side: 'CHALLENGER',
      round: 'DR2',
      quote: 'A step whose quote does not appear in DR2 at all.',
      block: '',
    });
    const res = await runClass2LinkQuestionCall({
      cp,
      transports: {
        llm: {
          call: async () => {
            llmCalls++;
            throw new Error('Must not call LLM when block is missing');
          },
        },
      } as unknown as OrchestratorTransports,
      cfg: resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true }),
      afterRound: 2,
      adminHeldItems: [missingBlockHeld],
      existingLedger: [],
      cappedRounds: { DR2: 'Unrelated round text without the quoted step.' },
      effectiveChecklist: null,
      lex: { text: '', servedMap: new Map(), addedMap: new Map(), addedTerms: [] },
      addedCosts: [],
      stepDeadlineMs: Date.now() + 60_000,
      warnings: [],
    });
    assert.equal(llmCalls, 0, 'N2: missing block makes 0 LLM calls');
    assert.equal(res.ledger.length, 0, 'N2: missing block is NEVER entered into ledger');
    assert.equal(res.decisions.length, 1);
    assert.equal(res.decisions[0].outcome, 'HELD');
    assert.equal(res.decisions[0].reason_held, 'block_not_found');
    assert.equal(res.decisions[0].counts, 0);
  });

  // 3. WALL-18120 F1: Cleared (LEADS) steps print WITH their layers & links beside held steps on BOTH page and transcript
  const clearedQuote = 'Therefore the throne promise runs through Davidic lineage.';
  const heldQuote = 'Therefore Mary alone carried the Davidic flesh.';
  const stateWithClearedAndHeld = {
    enabled: true,
    status: 'OK',
    prompts_status: 'RESOLVED',
    config: resolveBadTestimonyDashboardConfig({
      enabled: true,
      partAEnabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
    }),
    missed_class1_candidates: [],
    backup_audit_flags: [],
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    keystone_grants_entries: [
      {
        side: 'DEFENDER',
        keystone_id: 'D2',
        keystone_num: 1,
        keystone_round: 'CR1',
        keystone_line: 'Joseph is the named Davidic father.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
      {
        side: 'CHALLENGER',
        keystone_id: 'CK',
        keystone_num: 2,
        keystone_round: 'DR1',
        keystone_line: 'Christ had no human biological father.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [],
        other_link_charges: [],
      },
    ],
    final_entries: [],
    sign_offs: [],
    warnings: [],
    class2_held_link_questions: [],
    class2_link_question_decisions: [
      {
        num: 1,
        after_round: 2,
        side: 'DEFENDER',
        round: 'CR2',
        quote: clearedQuote,
        answer: 'LEADS',
        unlinked: null,
        layers: {
          l1: 'Luke 1:32 "give unto him the throne of his father David"',
          l2: 'sperma (G4690) seed, offspring',
          l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
          links: {
            l1: 'Luke 1:32 establishes the Davidic throne promise.',
            l2: 'G4690 confirms seed descent.',
            l3: 'Romans 1:3 confirms fleshly Davidic seed.',
          },
          l4: 'The laid lower layers carry the lineage step.',
        },
        outcome: 'CLEARED_LEADS',
        counts: 0,
        sendback_used: false,
      },
      {
        num: 2,
        after_round: 2,
        side: 'CHALLENGER',
        round: 'DR2',
        quote: heldQuote,
        answer: null,
        unlinked: null,
        layers: null,
        outcome: 'HELD',
        counts: 0,
        sendback_used: false,
        reason_held: 'block_not_found',
      },
    ],
  } as unknown as BadTestimonyDashboardState;

  await withEnv({ CLASS2_LINK_QUESTION_ENABLED: 'false' }, () => {
    const pageOff = formatDashboardPartABlock(stateWithClearedAndHeld, 'judge');
    const txOff = renderBadTestimonyDashboardTranscriptSection(stateWithClearedAndHeld, undefined, SAMPLE_ROUNDS);
    assert.equal(pageOff.includes('CLEARED LINK QUESTIONS'), false);
    assert.equal(txOff.includes('Cleared Class 2 Link Questions'), false);
  });

  await withEnv({ CLASS2_LINK_QUESTION_ENABLED: 'true' }, () => {
    const cleared = collectClearedClass2LinkQuestionDisplayItems(stateWithClearedAndHeld);
    assert.equal(cleared.length, 1);
    assert.equal(cleared[0].layers_text.includes('[object Object]'), false);
    assert.ok(cleared[0].layers_text.includes('[L1] Luke 1:32'));
    assert.ok(cleared[0].layers_text.includes('[LINKS] L1: Luke 1:32 establishes the Davidic throne promise.'));
    assert.ok(cleared[0].layers_text.includes('[L4] The laid lower layers carry the lineage step.'));

    const pageOn = formatDashboardPartABlock(stateWithClearedAndHeld, 'judge');
    const txOn = renderBadTestimonyDashboardTranscriptSection(stateWithClearedAndHeld, undefined, SAMPLE_ROUNDS);
    assert.ok(pageOn.includes('HELD LINK QUESTIONS (counts 0):'));
    assert.ok(pageOn.includes('CLEARED LINK QUESTIONS (counts 0):'));
    assert.ok(pageOn.includes(clearedQuote));
    assert.ok(pageOn.includes('[LINKS] L1: Luke 1:32 establishes the Davidic throne promise.'));
    assert.equal(pageOn.includes('[object Object]'), false);
    assert.ok(txOn.includes('### Held Class 2 Link Questions (counts=0) (1)'));
    assert.ok(txOn.includes('### Cleared Class 2 Link Questions (counts=0) (1)'));
    assert.ok(txOn.includes(clearedQuote));
    assert.ok(txOn.includes('[LINKS] L1: Luke 1:32 establishes the Davidic throne promise.'));
    assert.equal(txOn.includes('[object Object]'), false);
  });
});

test('P132-10 (WALL-18271 C): one step never stands on the page with two answers; LEADS is not asked again, HELD may be', async () => {
  const quote = "Therefore David's flesh reached Christ through Mary alone without Joseph.";
  const SHORT = "David's flesh reached Christ through Mary alone";
  const LONG = "David's flesh reached Christ through Mary alone, and so no man begat him.";
  const layers = {
    l1: 'Luke 1:32 "and the Lord God shall give unto him the throne of his father David:"',
    l2: 'sperma (G4690) means seed or offspring in the KJV lexicon.',
    l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
    links: { l1: 'It names David his father.', l2: 'It means seed.', l3: 'It names the flesh.' },
    l4: 'The rows are laid.',
  };
  const dec = (outcome: string, after_round: number, over: Record<string, unknown> = {}) => ({
    num: 1,
    after_round,
    side: 'CHALLENGER',
    round: 'DR2',
    quote,
    answer: outcome === 'HELD' ? null : outcome === 'CLEARED_LEADS' ? 'LEADS' : 'NO LINK SHOWN',
    unlinked: outcome === 'CONFIRMED_NO_LINK_SHOWN' ? 'through Mary alone' : null,
    layers: outcome === 'HELD' ? null : layers,
    outcome,
    counts: outcome === 'CONFIRMED_NO_LINK_SHOWN' ? 1 : 0,
    sendback_used: false,
    ...(outcome === 'HELD' ? { reason_held: `no_reply_${after_round}` } : {}),
    ...over,
  });
  const shown = (decisions: unknown[], held: unknown[] = []) => {
    const state = {
      class2_link_question_decisions: decisions,
      class2_held_link_questions: held,
    } as unknown as BadTestimonyDashboardState;
    return {
      cleared: collectClearedClass2LinkQuestionDisplayItems(state),
      held: collectHeldClass2LinkQuestionDisplayItems(state),
    };
  };

  // a) HELD, then LEADS: cleared only.
  let s = shown([dec('HELD', 2), dec('CLEARED_LEADS', 3)]);
  assert.deepEqual([s.held.length, s.cleared.length], [0, 1]);
  // b) LEADS, then NO LINK SHOWN (a record stored before the repair): neither held nor cleared.
  s = shown([dec('CLEARED_LEADS', 2), dec('CONFIRMED_NO_LINK_SHOWN', 3)]);
  assert.deepEqual([s.held.length, s.cleared.length], [0, 0]);
  // c) HELD twice: printed once, with the last reason.
  s = shown([dec('HELD', 2), dec('HELD', 3)]);
  assert.deepEqual([s.held.length, s.cleared.length, s.held[0].reason], [1, 0, 'no_reply_3']);
  // WALL-18284 B 7, both ways round, both sides. The shorter lies wholly inside the longer.
  for (const [side, round] of [['CHALLENGER', 'DR2'], ['DEFENDER', 'CR2']]) {
    const short = { side, round, quote: SHORT };
    const long = { side, round, quote: LONG };
    // Longer HELD, then shorter LEADS: the HELD claim stays on the page.
    s = shown([dec('HELD', 2, long), dec('CLEARED_LEADS', 3, short)]);
    assert.deepEqual([s.held.map(x => x.quote), s.cleared.map(x => x.quote)], [[LONG], [SHORT]], side);
    // Shorter answered, then the longer: the last answer stands for both.
    s = shown([dec('HELD', 2, short), dec('CLEARED_LEADS', 3, long)]);
    assert.deepEqual([s.held.length, s.cleared.map(x => x.quote)], [0, [LONG]], side);
    s = shown([dec('CLEARED_LEADS', 2, short), dec('HELD', 3, long)]);
    assert.deepEqual([s.held.map(x => x.quote), s.cleared.length], [[LONG], 0], side);
    // The same words in another round are the same step; a part of them in another round is not.
    s = shown([dec('HELD', 2, long), dec('CLEARED_LEADS', 3, { ...long, round: round === 'DR2' ? 'DR3' : 'CR3' })]);
    assert.deepEqual([s.held.length, s.cleared.length], [0, 1], side);
    s = shown([dec('HELD', 2, short), dec('CLEARED_LEADS', 3, { ...long, round: round === 'DR2' ? 'DR3' : 'CR3' })]);
    assert.deepEqual([s.held.length, s.cleared.length], [1, 1], side);
  }
  // Another step, and the other side, keep their own answers.
  s = shown([
    dec('HELD', 2),
    dec('CLEARED_LEADS', 3, { quote: 'Therefore the throne came by promise only.' }),
    dec('CLEARED_LEADS', 3, { side: 'DEFENDER' }),
  ]);
  assert.deepEqual([s.held.length, s.cleared.length], [1, 2]);

  // The call itself.
  const runWith = async (prior: unknown[], items: BadTestimonyHeldLinkQuestion[]) => {
    const prompts: string[] = [];
    const cp = createInitialCheckpoint(
      { topic: 'Did Christ have a biological father?', panel_size: 3 } as DebateCheckpoint['request'],
      'p132-10',
    );
    cp.bad_testimony_dashboard = { class2_link_question_decisions: prior } as unknown as BadTestimonyDashboardState;
    const res = await runClass2LinkQuestionCall({
      cp,
      transports: {
        llm: {
          call: async (req: LlmCallRequest) => {
            prompts.push(String(req.messages[req.messages.length - 1].content));
            return {
              text: JSON.stringify({ items: items.map((_, i) => ({ num: i + 1, answer: 'NO LINK SHOWN', unlinked: 'through Mary alone', layers })) }),
              finish_reason: 'stop',
            };
          },
        },
      } as unknown as OrchestratorTransports,
      cfg: resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true }),
      afterRound: 3,
      adminHeldItems: items,
      existingLedger: [],
      cappedRounds: SAMPLE_ROUNDS,
      effectiveChecklist: null,
      lex: { text: '', servedMap: SERVED_MAP, addedMap: new Map(), addedTerms: [] },
      addedCosts: [],
      stepDeadlineMs: Date.now() + 60_000,
      warnings: [],
    } as unknown as Parameters<typeof runClass2LinkQuestionCall>[0]);
    return { prompts, res };
  };
  const item = (q: string) => makeHeldItem({ side: 'CHALLENGER', round: 'DR2', quote: q, block: SAMPLE_ROUNDS.DR2 });

  await withEnv({ CLASS2_LINK_QUESTION_ENABLED: 'true' }, async () => {
    const afterLeads = await runWith([dec('CLEARED_LEADS', 2)], [item(quote)]);
    assert.deepEqual([afterLeads.prompts.length, afterLeads.res.ledger.length, afterLeads.res.decisions.length], [0, 0, 0]);

    const afterHeld = await runWith([dec('HELD', 2)], [item(quote)]);
    assert.equal(afterHeld.prompts.length, 1);
    assert.equal(afterHeld.res.ledger.length, 1);

    // LEADS on one step does not close another step.
    const other = await runWith([dec('CLEARED_LEADS', 2, { quote: 'Therefore the throne came by promise only.' })], [item(quote)]);
    assert.equal(other.prompts.length, 1);

    // WALL-18284 B 7: a longer claim is asked after a shorter one was answered LEADS; a shorter one is not
    // asked after the longer was answered LEADS. Both sides.
    for (const [side, round] of [['CHALLENGER', 'DR2'], ['DEFENDER', 'CR2']] as const) {
      const at = (q: string) => makeHeldItem({ side, round, quote: q, block: `${LONG} ${quote}` });
      const longer = await runWith([dec('CLEARED_LEADS', 2, { side, round, quote: SHORT })], [at(LONG)]);
      assert.deepEqual([longer.prompts.length, longer.res.decisions.map(d => d.quote)], [1, [LONG]], side);
      const shorter = await runWith([dec('CLEARED_LEADS', 2, { side, round, quote: LONG })], [at(SHORT)]);
      assert.equal(shorter.prompts.length, 0, side);
      // Raised twice in one round, in either order: asked once, with the longer words.
      for (const pair of [[at(SHORT), at(LONG)], [at(LONG), at(SHORT)]]) {
        const twice = await runWith([], pair);
        assert.deepEqual(twice.res.decisions.map(d => d.quote), [LONG], side);
        assert.ok(twice.prompts[0].includes('and so no man begat him'), side);
      }
    }
  });
});
