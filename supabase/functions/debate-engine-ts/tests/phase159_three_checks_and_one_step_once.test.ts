import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyP5ResponseUpdates,
  buildUserPromptStep1,
  CIRCULAR_STEP_D5_CLASS1_RULE,
  computePhase2ConcedeCounts,
  matchDualReaderEntries,
  parseP5ResponseReply,
  refuseUnfoundedAccepts,
  resolveBadTestimonyDashboardConfig,
  resolveBadTestimonyPrompts,
  validateCardsDeterministic,
  type BadTestimonyEntry,
} from '../core/bad_testimony_dashboard.ts';
import {
  LAID_AGAIN_ADD,
  onlyTheFinalAnswer,
  MISSED_CLASS1_RULE,
  NOT_CIRCULAR_RESPONSE,
  REPEATS_FIELD,
  THREE_CHECKS_RULE,
  whyChecksRefuse,
  SECOND_LET_IT_STAND,
  SECOND_OBJECTED,
} from '../core/circular_checks.ts';
import { applyReadersLayersRule, listDecisionsWithoutLayers, mergeLayersSendBackReply } from '../core/readers_layers_rule.ts';

const BASE = { CIRCULAR_STEP_DRAFT5_ENABLED: 'true', CLASS2_LINK_QUESTION_ENABLED: 'true', FOUR_LAYERS_REQUIRED_ENABLED: undefined };
const ON = { ...BASE, CIRCULAR_THREE_CHECKS_ENABLED: 'true', ONE_STEP_COUNTS_ONCE_ENABLED: 'true' };
const OFF = { ...BASE, CIRCULAR_THREE_CHECKS_ENABLED: undefined, ONE_STEP_COUNTS_ONCE_ENABLED: undefined };

function under<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const was = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  const put = (all: Record<string, string | undefined>) => {
    for (const [k, v] of Object.entries(all)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  };
  put(vars);
  try { return fn(); } finally { put(was); }
}

const LAYERS = {
  l1: 'Genesis 4:1 "And Adam knew Eve his wife"',
  l2: 'Genesis 4:1 knew (H3045) "to know"',
  l3: 'Genesis 4:17 "And Cain knew his wife"',
  links: { l1: 'The verse names the act.', l2: 'The word names the act.', l3: 'A second row names the same act.' },
  l4: 'The step rests on the side\'s own answer.',
};
const SIDES = [
  { side: 'DEFENDER', r: 'CR' },
  { side: 'CHALLENGER', r: 'DR' },
] as const;
const REASON = 'The child had no man for his father.';
const STEP = 'So the mother alone gave him his line.';
const AGAIN = 'His line is therefore from the mother alone.';
const CARD = {
  l1_verse: 'Genesis 4:1',
  l2_lexicon: { strong: 'H3045', served_gloss_check: 'NOT_AT_ISSUE' },
  l3_support: 'Genesis 4:17',
  l4_footing: { tagged_l4: true, lower_layers_shown: 2, presupposes_final_answer: true, disputed_ground_used: REASON },
  establishment: 'the step rests on the matter in dispute',
};
const roundsOf = (r: string): Record<string, string> => ({
  [`${r}1`]: `LINK 1: the line of the child\n[L1] Genesis 4:1 "And Adam knew Eve his wife"\n[L4] ${REASON} ${STEP}`,
  [`${r}2`]: `LINK 1: the line of the child\n[L4] ${REASON} ${AGAIN}`,
  [`${r}3`]: `LINK 1: the line of the child\n[L4] The rows name the mother and her line. ${AGAIN}`,
});
const ROUNDS = { ...roundsOf('CR'), ...roundsOf('DR') };

const checks = (over: Record<string, Record<string, unknown>> = {}) => ({
  reason_quoted: { answer: 'YES', words: REASON, layers: LAYERS, ...over.reason_quoted },
  kind_of_step: { kind: 'FURTHER FACT', answer: 'YES', answer_words: null, layers: LAYERS, ...over.kind_of_step },
  rows_fall_short: { topic_open: 'NO', answer_settled: 'YES', layers: LAYERS, ...over.rows_fall_short },
});
const card = (side: string, round: string, quote: string, more: Record<string, unknown> = {}): BadTestimonyEntry =>
  ({
    side, round, class: 'CLASS 1', quote, curing_quote: null, curing_round: null,
    status_at_close: 'OPEN', reason: 'the step rests on the matter in dispute', layers: LAYERS, circular_checks: checks(), card: CARD, ...more,
  }) as unknown as BadTestimonyEntry;

const promptsNow = () => resolveBadTestimonyPrompts(resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true })).prompts;

test('TC-1: the agreed words stand once in each request, and nothing changes while the builds are not named', () => {
  const off = under(OFF, promptsNow);
  const on = under(ON, promptsNow);
  const count = (t: string | null | undefined, w: string) => String(t || '').split(w).length - 1;
  for (const k of ['step1SystemPrompt', 'backupAuditSystemPrompt', 'adminSendBackSystemPrompt', 'responseP5Prompt'] as const) {
    assert.equal(count(on[k], THREE_CHECKS_RULE), 1, k);
    assert.equal(count(off[k], 'THREE CHECKS'), 0, k);
  }
  assert.equal(count(on.adminSendBackSystemPrompt, MISSED_CLASS1_RULE), 1);
  assert.equal(count(on.step1SystemPrompt, REPEATS_FIELD), 1);
  assert.equal(count(on.responseP5Prompt, NOT_CIRCULAR_RESPONSE), 1);
  assert.equal(count(on.responseP5Prompt, LAID_AGAIN_ADD), 1);
  const rule = CIRCULAR_STEP_D5_CLASS1_RULE.split('\nA CLASS 1 entry gives');
  for (const part of rule) assert.ok(String(on.responseP5Prompt).includes(part), 'the whole rule for a circular line stands in the question after the entry');
  assert.equal(under({ ...ON, CIRCULAR_STEP_DRAFT5_ENABLED: undefined }, promptsNow).step1SystemPrompt.includes('THREE CHECKS'), false);
});

test('TC-2: every place of the layers rule is still found in the requests with the checks', () => {
  under({ ...ON, READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true' }, () => {
    const p = promptsNow();
    for (const [label, text] of [['P1', p.step1SystemPrompt], ['P2', p.backupAuditSystemPrompt], ['P3', p.adminSendBackSystemPrompt], ['P5', p.responseP5Prompt]] as const) {
      const warnings: string[] = [];
      applyReadersLayersRule(String(text), label, undefined, warnings);
      assert.deepEqual(warnings, [], label);
    }
  });
});

test('TC-3: one NO, a check left out, or a reason from elsewhere, and there is no entry; alike for both sides', () => {
  under(ON, () => {
    for (const { side, r } of SIDES) {
      const code = (over?: Record<string, Record<string, unknown>> | null) => {
        const res = validateCardsDeterministic([card(side, `${r}1`, STEP, { circular_checks: over === null ? undefined : checks(over) })], ROUNDS, null, { enforceClass1DisputedGround: true });
        return res.kept.length === 1 ? 'KEPT' : String(res.rejected[0].reject_code);
      };
      assert.equal(code(), 'KEPT', side);
      assert.match(code(null), /CLASS1_CHECK_MISSING/);
      assert.match(code({ reason_quoted: { answer: 'NO' } }), /CLASS1_CHECK_NO: REASON QUOTED/);
      assert.match(code({ kind_of_step: { kind: 'ACT', answer: 'NO' } }), /CLASS1_CHECK_NO: KIND OF STEP/);
      assert.equal(code({ kind_of_step: { answer: 'NO' } }), 'KEPT', 'for a FURTHER FACT the rule says YES, and code draws it');
      for (const [topic_open, answer_settled] of [['YES', 'YES'], ['NO', 'NO'], ['YES', 'NO']]) {
        assert.match(code({ rows_fall_short: { topic_open, answer_settled } }), /CLASS1_CHECK_NO: THE ROWS FALL SHORT/, `${topic_open}, ${answer_settled}`);
      }
      assert.match(code({ rows_fall_short: { topic_open: undefined, answer: 'YES' } }), /CLASS1_CHECK_MISSING/, 'a YES of the reader does not stand in for its two answers');
      assert.match(code({ rows_fall_short: { layers: null } }), /CLASS1_CHECK_WITHOUT_LAYERS/);
      assert.match(code({ reason_quoted: { words: 'The rows name the mother and her line.' } }), /CLASS1_REASON_NOT_FOUND/);
      assert.match(code({ reason_quoted: { words: STEP } }), /CLASS1_REASON_IS_THE_LINE/);
      assert.match(code({ kind_of_step: { kind: 'ACT', answer_words: null } }), /CLASS1_ANSWER_WORDS_NOT_IN_REASON/);
      assert.match(code({ kind_of_step: { kind: 'ACT', answer_words: 'Adam knew his wife' } }), /CLASS1_ANSWER_WORDS_NOT_IN_REASON/);
      assert.equal(code({ kind_of_step: { kind: 'ACT', answer_words: 'no man for his father' } }), 'KEPT');
      assert.equal(code({ reason_quoted: { words: `[${r}1] "${REASON}"` } }), 'KEPT', 'the round tag and the marks are not part of the words');
    }
  });
  under(OFF, () => assert.equal(validateCardsDeterministic([card('DEFENDER', 'CR1', STEP, { circular_checks: undefined })], ROUNDS, null, { enforceClass1DisputedGround: true }).kept.length, 1));
});

test('TC-3b: the reason and the step in one sentence: the ground named in the card is the reason, where the card says that the step presupposes the final answer', () => {
  const LINE = 'With no man for his father, the child has his line through his mother alone.';
  const GROUND = 'With no man for his father';
  under(ON, () => {
    for (const { side, r } of SIDES) {
      const rounds = { ...ROUNDS, [`${r}1`]: `LINK 1: the line of the child\n[L1] Genesis 4:1 "And Adam knew Eve his wife"\n[L4] ${LINE}` };
      const code = (ground: string, presupposes_final_answer: boolean) => {
        const c = card(side, `${r}1`, LINE, {
          circular_checks: checks({ reason_quoted: { words: `${LINE} [${r}1]` } }),
          card: { ...CARD, l4_footing: { ...CARD.l4_footing, presupposes_final_answer, disputed_ground_used: `${ground} [${r}1]` } },
        });
        const res = validateCardsDeterministic([c], rounds, null, { enforceClass1DisputedGround: true });
        return res.kept.length === 1 ? 'KEPT' : String(res.rejected[0].reject_code);
      };
      assert.equal(code(GROUND, true), 'KEPT', side);
      assert.equal(code(GROUND, false), 'CLASS1_GROUND_NOT_THE_ANSWER', side);
      assert.match(code('His mother is not named', true), /CLASS1_GROUND_OUTSIDE_BLOCK/);
      assert.match(code(LINE, true), /CLASS1_GROUND_EQUALS_QUOTE|CLASS1_REASON_IS_THE_LINE/);
    }
  });
});

test('TC-4: a check without its layers goes back once and is filled in at its place', () => {
  under({ ...ON, READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, () => {
    const reply = { entries: [card('DEFENDER', 'CR1', STEP, { circular_checks: checks({ kind_of_step: { layers: undefined } }) })] };
    const place = 'entries[0].kind_of_step';
    assert.deepEqual(listDecisionsWithoutLayers(reply as never), [place]);
    const merged = mergeLayersSendBackReply(reply as never, { [place]: { layers: LAYERS } }, [place]);
    assert.deepEqual(merged.filledIds, [place]);
    assert.deepEqual(merged.stillMissingIds, []);
  });
});

test('TC-5: an accept of a missed flag needs the words now read otherwise, where the admin had read that side', () => {
  const dec = (side: string, changed_because?: string) =>
    [{ flag_id: 'F1', action: 'ACCEPT', rationale: 'x', accepted_entry: { side }, ...(changed_because ? { changed_because } : {}) }] as never;
  under(ON, () => {
    for (const { side, r } of SIDES) {
      const steps = [{ side, link: 1 }] as never;
      assert.equal(refuseUnfoundedAccepts(dec(side), steps, ROUNDS)[0].action, 'REJECT');
      assert.equal(refuseUnfoundedAccepts(dec(side, 'words that stand nowhere'), steps, ROUNDS)[0].refused_by_code, 'CHANGED_BECAUSE_MISSING');
      assert.equal(refuseUnfoundedAccepts(dec(side, `[${r}1] ${REASON}`), steps, ROUNDS)[0].action, 'ACCEPT');
      assert.equal(refuseUnfoundedAccepts(dec(side), [], ROUNDS)[0].action, 'ACCEPT', 'its own reading had not cleared that side');
    }
  });
  under(OFF, () => assert.equal(refuseUnfoundedAccepts(dec('DEFENDER'), [{ side: 'DEFENDER' }] as never, ROUNDS)[0].action, 'ACCEPT'));
});

const twoLines = (side: string, r: string, repeats: number | undefined) => [
  card(side, `${r}1`, STEP, { entry_num: 1 }),
  card(side, `${r}2`, AGAIN, { entry_num: 2, ...(repeats ? { repeats } : {}) }),
];
const countOf = (ledger: Parameters<typeof computePhase2ConcedeCounts>[0], side: 'DEFENDER' | 'CHALLENGER') =>
  computePhase2ConcedeCounts(ledger, [], { concedeByCountEnabled: true, rounds: ROUNDS }).counts_by_side[side];

test('TC-6: one step in two rounds before its side was shown the entry counts once; one reader is enough to say so', () => {
  under(ON, () => {
    for (const { side, r } of SIDES) {
      const apart = matchDualReaderEntries(twoLines(side, r, undefined), twoLines(side, r, undefined), [], 2, ROUNDS);
      assert.equal(countOf(apart, side), 2, `${side}: two steps are two`);
      const one = matchDualReaderEntries(twoLines(side, r, 1), twoLines(side, r, undefined), [], 2, ROUNDS);
      assert.equal(one.filter(e => e.side === side).length, 1);
      assert.equal(countOf(one, side), 1, `${side}: one step is one`);
      assert.ok(one[0].laid_quotes.length === 2, 'both lines stay on the record');
      assert.ok(one[0].glm_circular_checks && one[0].luna_circular_checks);
      // Shown the entry, the side lays it again: that is a new laying.
      const say = { num: one[0].num, laid_again: 'YES', laid_quote: AGAIN, response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'x' } as never;
      const later = applyP5ResponseUpdates(one, [say], [say], 3, ROUNDS);
      assert.equal(countOf(later, side), 2, `${side}: laid again after it was shown`);
    }
  });
  under(OFF, () => assert.equal(countOf(matchDualReaderEntries(twoLines('DEFENDER', 'CR', 1), twoLines('DEFENDER', 'CR', 1), [], 2, ROUNDS), 'DEFENDER'), 2));
});

test('TC-6b: a circular line of the first reader alone says what the second did when it was shown it; no count, alike for both sides', () => {
  const NOTE = { ...ON, SECOND_READER_SHOWN_LINE_ENABLED: 'true' };
  const read = (side: string, r: string, flagged: number[], shown: number[] = [0], before: never[] = []) =>
    matchDualReaderEntries([card(side, `${r}1`, STEP, { step1_idx: 0 })], [], before, 2, ROUNDS, null, { ok: true, shownStep1Idxs: new Set(shown), flaggedStep1Idxs: new Set(flagged) });
  for (const { side, r } of SIDES) {
    under(NOTE, () => {
      const stood = read(side, r, []);
      assert.equal(stood[0].dispute_note, SECOND_LET_IT_STAND);
      assert.equal(countOf(stood, side), 0);
      const objected = read(side, r, [0]);
      assert.equal(objected[0].dispute_note, SECOND_OBJECTED);
      assert.equal(countOf(objected, side), 0);
      assert.match(String(read(side, r, [], [])[0].dispute_note), /Luna did not match/, 'a line that was not shown is not called shown');
      const later = read(side, r, [0], [0], stood as never);
      assert.equal(later.length, 1);
      assert.equal(later[0].dispute_note, SECOND_OBJECTED, 'shown again and refused, the record says the later answer');
    });
    under({ ...ON, SECOND_READER_SHOWN_LINE_ENABLED: undefined }, () => assert.match(String(read(side, r, [])[0].dispute_note), /Luna did not match/));
  }
});

test('TC-7: NOT CIRCULAR by both readers takes the count away; by one alone it is disputed; without a check it says nothing', () => {
  under(ON, () => {
    for (const { side, r } of SIDES) {
      const made = matchDualReaderEntries([card(side, `${r}1`, STEP)], [card(side, `${r}1`, STEP)], [], 2, ROUNDS);
      assert.equal(countOf(made, side), 1);
      const item = (response: string, check: string | null) =>
        parseP5ResponseReply({ items: [{ num: made[0].num, laid_again: 'NO', laid_quote: null, response, check, why: 'x', layers: LAYERS }] });
      const both = applyP5ResponseUpdates(made, item('NOT CIRCULAR', '(3) THE ROWS FALL SHORT'), item('NOT CIRCULAR', 'KIND OF STEP'), 3, ROUNDS);
      assert.equal(countOf(both, side), 0);
      assert.equal(both[0].not_circular?.check, 'THE ROWS FALL SHORT');
      const one = applyP5ResponseUpdates(made, item('NOT CIRCULAR', 'KIND OF STEP'), item('NONE', null), 3, ROUNDS);
      assert.equal(one[0].status, 'DISPUTED');
      assert.equal(countOf(one, side), 0);
      const bare = applyP5ResponseUpdates(made, item('NOT CIRCULAR', null), item('NOT CIRCULAR', null), 3, ROUNDS);
      assert.equal(countOf(bare, side), 1, 'no check named');
    }
  });
  under(OFF, () => assert.equal(parseP5ResponseReply({ items: [{ num: 1, laid_again: 'NO', response: 'NOT CIRCULAR' }] })[0]?.response ?? 'NONE', 'NONE'));
});

test('TC-8: the earlier entries are shown to the readers with their numbers, and only with the build named', () => {
  const cp = { run_token: 't', request: { topic: 'x' }, rounds: ROUNDS };
  const made = under(ON, () => matchDualReaderEntries([card('DEFENDER', 'CR1', STEP)], [card('DEFENDER', 'CR1', STEP)], [], 2, ROUNDS));
  const on = under(ON, () => buildUserPromptStep1(cp, { maxRound: 3, ledger: made }));
  assert.ok(on.includes(`ENTRIES OF EARLIER READINGS\n${made[0].num}. DEFENDER [CR1] CLASS 1: "${STEP}"`));
  assert.ok(on.includes(`The first new entry is number ${made[0].num + 1}.`));
  assert.equal(under(OFF, () => buildUserPromptStep1(cp, { maxRound: 3, ledger: made })), under(OFF, () => buildUserPromptStep1(cp, { maxRound: 3 })));
});

test('TC-9: a reply with nothing in it is no check', () => {
  for (const raw of [null, undefined, '', [], {}, { reason_quoted: null }, checks({ reason_quoted: { words: null } })]) {
    assert.ok(whyChecksRefuse(raw, STEP, [ROUNDS.CR1], () => true));
  }
});

test("TC-12: a side's final yes or no, said again, is not the line laid again; a step beside it is", () => {
  const YES1 = '6. C6: Yes, Christ had a biological father, Joseph the husband of Mary, of whose loins he came as the seed of David according to the flesh ([L1] Acts 2:30).';
  const NO1 = '5. No, Christ did not have a biological father, for no man begat him: [L1] Matthew 1:20.';
  const yes = '**Yes, Christ had a biological father: Joseph the husband of Mary, through whom he is the seed of David according to the flesh.**';
  const no = '- **D5:** **No, Christ did not have a biological father, for no man begat him.**';
  under(ON, () => {
    assert.equal(onlyTheFinalAnswer(yes, YES1), true);
    assert.equal(onlyTheFinalAnswer(`[L4] ${yes}`, YES1), true);
    assert.equal(onlyTheFinalAnswer(no, NO1), true);
    for (const [step, first] of [
      ['He knew her within the espousal.', YES1], ['Yes, Joseph knew Mary his wife within the espousal.', YES1],
      ['Yes, Christ had a biological father, Joseph. He knew her within the espousal.', YES1],
      // W4, Wall 18592 C: the answer first, then the charged step laid again.
      ['Yes, Christ had a biological father, Joseph, who knew Mary within the espousal.', YES1],
      ['No, Christ did not have a biological father, for Mary, of the house of David, knew no man.', NO1],
      ['Yes, Christ had a biological father, Joseph, who lay with her.', YES1],
      ['Mary comes of the line of David.', NO1], ['No, Christ did not have a biological father. Mary comes of the line of David.', NO1],
    ]) assert.equal(onlyTheFinalAnswer(step, first), false, step);
    for (const { side, r } of SIDES) {
      const answer = side === 'DEFENDER' ? no : yes;
      const rounds = { ...ROUNDS, [`${r}1`]: `${ROUNDS[`${r}1` as keyof typeof ROUNDS]}\n${side === 'DEFENDER' ? NO1 : YES1}` };
      const say = (laid_quote: string) => ({ num: 1, laid_again: 'YES', laid_quote, response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'x' }) as never;
      const made = () => matchDualReaderEntries([card(side, `${r}1`, STEP, { entry_num: 1 })], [card(side, `${r}1`, STEP, { entry_num: 1 })], [], 2, rounds);
      assert.equal(countOf(applyP5ResponseUpdates(made(), [say(answer)], [say(AGAIN)], 3, rounds), side), 1, side);
      assert.equal(countOf(applyP5ResponseUpdates(made(), [say(AGAIN)], [say(AGAIN)], 3, rounds), side), 2, side);
    }
  });
  under(OFF, () => assert.equal(onlyTheFinalAnswer(no, NO1), false));
});

test('TC-10: a reader whose checks are broken loses that entry alone; its other entries stand, on both sides', () => {
  under(ON, () => {
    for (const { side, r } of SIDES) {
      for (const broken of [undefined, null, 'YES', [], {}, { reason_quoted: 'YES' }, { ...checks(), kind_of_step: null }, checks({ rows_fall_short: { layers: 'x' } })]) {
        const res = validateCardsDeterministic(
          [card(side, `${r}1`, STEP, { circular_checks: broken }), card(side, `${r}2`, AGAIN)], ROUNDS, null, { enforceClass1DisputedGround: true });
        assert.deepEqual(res.kept.map((e: { round: string }) => e.round), [`${r}2`], JSON.stringify(broken));
        assert.match(String(res.rejected[0].reject_code), /^CLASS1_CHECK/);
      }
    }
  });
});

test('TC-11: the count works without the three checks: the words on an answer stand, the checks and NOT CIRCULAR do not', () => {
  under({ ...ON, CIRCULAR_THREE_CHECKS_ENABLED: undefined }, () => {
    const p = promptsNow();
    assert.ok(String(p.responseP5Prompt).includes(LAID_AGAIN_ADD));
    for (const k of ['step1SystemPrompt', 'backupAuditSystemPrompt', 'adminSendBackSystemPrompt', 'responseP5Prompt'] as const) {
      assert.ok(!/THREE CHECKS|NOT CIRCULAR|circular_checks/.test(String(p[k])), k);
    }
    for (const { side, r } of SIDES) {
      const plainCard = (round: string, quote: string, more = {}) => card(side, round, quote, { circular_checks: undefined, ...more });
      assert.equal(validateCardsDeterministic([plainCard(`${r}1`, STEP)], ROUNDS, null, { enforceClass1DisputedGround: true }).kept.length, 1);
      const two = [plainCard(`${r}1`, STEP, { entry_num: 1 }), plainCard(`${r}2`, AGAIN, { entry_num: 2, repeats: 1 })];
      assert.equal(countOf(matchDualReaderEntries(two, two, [], 2, ROUNDS), side), 1);
    }
  });
});
