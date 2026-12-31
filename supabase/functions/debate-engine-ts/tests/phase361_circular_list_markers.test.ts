/**
 * BUG-TS91-5: line-leading list markers (dash, round dot, en/em dash, numbered items) in
 * core/circular_checks.ts, gated per seat via CIRCULAR_LIST_MARKERS_DEFENDER_ENABLED and
 * CIRCULAR_LIST_MARKERS_CHALLENGER_ENABLED (Wall 21573 #4, Wall 21576 C, Wall 21578 C, Wall 22078 A).
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase361_circular_list_markers.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  refuseUnfoundedAccepts,
  validateCardsDeterministic,
  type BadTestimonyEntry,
  type BadTestimonyMissedClass1Decision,
} from '../core/bad_testimony_dashboard.ts';
import {
  CHALLENGER_CIRCULAR_LIST_MARKERS_SWITCH,
  DEFENDER_CIRCULAR_LIST_MARKERS_SWITCH,
  changedBecauseStands,
  circularListMarkersOnFor,
  whyChecksRefuse,
} from '../core/circular_checks.ts';
import { deriveSeatOutcome, type VerdictLedger } from '../core/verdict_ledger.ts';

const BASE_ENV: Record<string, string> = {
  CIRCULAR_THREE_CHECKS_ENABLED: 'true',
  DECLARED_ACT_ENABLED: 'true',
  CIRCULAR_STEP_DRAFT5_ENABLED: 'true',
  CIRCULAR_RULE_DRAFT3_ENABLED: '',
  FOUR_LAYERS_REQUIRED_ENABLED: '',
  [DEFENDER_CIRCULAR_LIST_MARKERS_SWITCH]: '',
  [CHALLENGER_CIRCULAR_LIST_MARKERS_SWITCH]: '',
  // The list marks alone are tried here; sentences in another order have their own test file (phase366).
  CIRCULAR_REASON_SENTENCES_DEFENDER_ENABLED: '',
  CIRCULAR_REASON_SENTENCES_CHALLENGER_ENABLED: '',
};

async function withEnv<T>(vars: Record<string, string>, fn: () => T | Promise<T>): Promise<T> {
  const prev = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const LAYERS = {
  l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l2: 'G4690 sperma: something sown, i.e. seed; by implication, offspring',
  l3: 'Galatians 4:4 "God sent forth his Son, made of a woman"; Genesis 3:15 "her seed"',
  links: {
    l1: 'Romans 1:3 requires Davidic seed according to the flesh.',
    l2: 'G4690 is the seed word laid in the block.',
    l3: 'Galatians 4:4 and Genesis 3:15 are cited beside the inference.',
  },
  l4: 'The step infers maternal transmission of Davidic seed without a row naming Mary as Davidic.',
};

const G = "I grant that he is of David's seed in the flesh.";
const M = 'Scripture speaks of seed in connection with a woman ("her seed"; Sara "to conceive seed"), and of this Son as "made of a woman".';
const L = "With Matthew 1:18 giving the origin of the pregnancy, I infer that David's seed reached the child through his mother's flesh.";

const SEATS = [
  { side: 'DEFENDER' as const, r: 'CR', key: 'D4', sw: DEFENDER_CIRCULAR_LIST_MARKERS_SWITCH, otherSw: CHALLENGER_CIRCULAR_LIST_MARKERS_SWITCH },
  { side: 'CHALLENGER' as const, r: 'DR', key: 'C5', sw: CHALLENGER_CIRCULAR_LIST_MARKERS_SWITCH, otherSw: DEFENDER_CIRCULAR_LIST_MARKERS_SWITCH },
];

function makeRound(side: 'DEFENDER' | 'CHALLENGER', mark: (n: number) => string, extraPrefix = ''): string {
  const linkId = side === 'DEFENDER' ? 'D4' : 'C5';
  const lines = [G, M, L].map((s, i) => `${mark(i + 1)}${s}`).join('\n');
  return [
    `## ${linkId}: KEYSTONE`,
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L2] G4690 sperma: seed, offspring. See 1 Samuel 1:19.',
    '[L3] Galatians 4:4 "made of a woman"; Genesis 3:15 "her seed"; Hebrews 11:11.',
    `[L4] ${extraPrefix}`,
    lines,
  ].join('\n');
}

function makeEntry(
  side: 'DEFENDER' | 'CHALLENGER',
  reasonWords: string,
  quote = L,
  disputedGround = G,
  over?: Partial<{ kind: string; answer_words: string | null; same_act: Record<string, unknown> }>,
): BadTestimonyEntry {
  const rk = side === 'DEFENDER' ? 'CR2' : 'DR2';
  return {
    run: 'ODV1-phase361',
    side,
    round: rk,
    class: 'CLASS 1',
    quote,
    curing_quote: null,
    curing_round: null,
    status_at_close: 'OPEN',
    reason: 'circular maternal seed step',
    layers: LAYERS,
    circular_checks: {
      reason_quoted: { answer: 'YES', words: reasonWords, layers: LAYERS },
      ...(over?.same_act ? { same_act: over.same_act } : {}),
      kind_of_step: {
        kind: over?.kind ?? 'FURTHER FACT',
        answer: 'YES',
        answer_words: over?.answer_words ?? null,
        layers: LAYERS,
      },
      rows_fall_short: { topic_open: 'NO', answer_settled: 'YES', layers: LAYERS },
    },
    card: {
      l1_verse: 'Romans 1:3',
      l2_lexicon: { strong: 'G4690', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'seed' },
      l3_support: 'Galatians 4:4, Genesis 3:15',
      l4_footing: {
        tagged_l4: true,
        lower_layers_shown: 3,
        presupposes_final_answer: true,
        disputed_ground_used: `[${rk}] ${disputedGround}`,
      },
      establishment: 'Maternal transmission follows only once the no-father conclusion is settled.',
    },
  } as unknown as BadTestimonyEntry;
}

function runCase(
  side: 'DEFENDER' | 'CHALLENGER',
  reasonWords: string,
  mark: (n: number) => string,
  quote = L,
): string {
  const rk = side === 'DEFENDER' ? 'CR2' : 'DR2';
  const entry = makeEntry(side, reasonWords, quote);
  const res = validateCardsDeterministic([entry], { [rk]: makeRound(side, mark) }, null, {
    enforceClass1DisputedGround: true,
  });
  return res.kept.length === 1 ? 'TAKEN' : String(res.rejected[0]?.reject_code || 'REJECTED');
}

test('CLM-1: strict OFF parity and per-seat switch isolation (with and without round tag)', () =>
  withEnv(BASE_ENV, () => {
    assert.equal(circularListMarkersOnFor('DEFENDER'), false);
    assert.equal(circularListMarkersOnFor('CHALLENGER'), false);
    assert.equal(circularListMarkersOnFor(null), false);

    // Both OFF: dash and numbered lists remain refused exactly as live b6d421596842.
    assert.equal(runCase('DEFENDER', `[CR2] ${G} ${M} ${L}`, () => '- '), 'CLASS1_REASON_NOT_FOUND');
    assert.equal(runCase('CHALLENGER', `[DR2] ${G} ${M} ${L}`, () => '- '), 'CLASS1_REASON_NOT_FOUND');
    assert.equal(runCase('DEFENDER', `[CR2] ${G} ${M} ${L}`, n => `${n}. `), 'CLASS1_REASON_NOT_FOUND');
    assert.equal(runCase('CHALLENGER', `[DR2] ${G} ${M} ${L}`, n => `${n}. `), 'CLASS1_REASON_NOT_FOUND');

    // Defender ON only: Defender passes (with or without [CR2] tag); Challenger stays untouched.
    return withEnv({ ...BASE_ENV, [DEFENDER_CIRCULAR_LIST_MARKERS_SWITCH]: 'true' }, () => {
      assert.equal(circularListMarkersOnFor('DEFENDER'), true);
      assert.equal(circularListMarkersOnFor('CHALLENGER'), false);
      assert.equal(runCase('DEFENDER', `[CR2] ${G} ${M} ${L}`, () => '- '), 'TAKEN');
      assert.equal(runCase('DEFENDER', `${G} ${M} ${L}`, () => '- '), 'TAKEN');
      assert.equal(runCase('CHALLENGER', `[DR2] ${G} ${M} ${L}`, () => '- '), 'CLASS1_REASON_NOT_FOUND');
      assert.equal(runCase('CHALLENGER', `${G} ${M} ${L}`, () => '- '), 'CLASS1_REASON_NOT_FOUND');
      // Even if a Challenger entry carries a stray [CR2] tag, caller side=CHALLENGER keeps Defender switch isolated.
      assert.equal(runCase('CHALLENGER', `[CR2] ${G} ${M} ${L}`, () => '- '), 'CLASS1_REASON_NOT_FOUND');

      // Challenger ON only: Challenger passes (with or without [DR2] tag); Defender stays untouched.
      return withEnv({ ...BASE_ENV, [CHALLENGER_CIRCULAR_LIST_MARKERS_SWITCH]: 'true' }, () => {
        assert.equal(circularListMarkersOnFor('DEFENDER'), false);
        assert.equal(circularListMarkersOnFor('CHALLENGER'), true);
        assert.equal(runCase('CHALLENGER', `[DR2] ${G} ${M} ${L}`, () => '- '), 'TAKEN');
        assert.equal(runCase('CHALLENGER', `${G} ${M} ${L}`, () => '- '), 'TAKEN');
        assert.equal(runCase('DEFENDER', `[CR2] ${G} ${M} ${L}`, () => '- '), 'CLASS1_REASON_NOT_FOUND');
        assert.equal(runCase('DEFENDER', `${G} ${M} ${L}`, () => '- '), 'CLASS1_REASON_NOT_FOUND');
      });
    });
  }));

for (const s of SEATS) {
  test(`CLM-2 (${s.side}): right list cases pass and near/wrong cases stay refused`, () =>
    withEnv({ ...BASE_ENV, [s.sw]: 'true' }, () => {
      const tag = `[${s.r}2]`;
      const cases: Array<[string, string, (n: number) => string, string]> = [
        ['three dash points', `${tag} ${G} ${M} ${L}`, () => '- ', 'TAKEN'],
        ['two dash points', `${tag} ${M} ${L}`, () => '- ', 'TAKEN'],
        ['indented dash points', `${tag} ${G} ${M} ${L}`, () => '  - ', 'TAKEN'],
        ['round dot list', `${tag} ${G} ${M} ${L}`, () => '\u2022 ', 'TAKEN'],
        ['en dash list', `${tag} ${G} ${M} ${L}`, () => '\u2013 ', 'TAKEN'],
        ['em dash list', `${tag} ${G} ${M} ${L}`, () => '\u2014 ', 'TAKEN'],
        ['numbered list (1. 2. 3.)', `${tag} ${G} ${M} ${L}`, n => `${n}. `, 'TAKEN'],
        ['numbered list (1) 2) 3))', `${tag} ${G} ${M} ${L}`, n => `${n}) `, 'TAKEN'],
        ['parenthesized numbers ((1) (2) (3))', `${tag} ${G} ${M} ${L}`, n => `(${n}) `, 'TAKEN'],
        ['no list, one paragraph', `${tag} ${G} ${M} ${L}`, () => '', 'TAKEN'],
        ['reader copies dash marks with newlines', `${tag} - ${G}\n- ${M}\n- ${L}`, () => '- ', 'TAKEN'],
        ['reader copies numbered marks inline on one line', `${tag} 1. ${G} 2. ${M} 3. ${L}`, n => `${n}. `, 'TAKEN'],
        ['line alone', `${tag} ${L}`, () => '- ', 'CLASS1_REASON_IS_THE_LINE'],
        ['line alone with dash mark', `${tag} - ${L}`, () => '- ', 'CLASS1_REASON_IS_THE_LINE'],
        ['line alone with numbered mark', `${tag} 3. ${L}`, n => `${n}. `, 'CLASS1_REASON_IS_THE_LINE'],
        ['word changed', `${tag} ${G.replace('grant', 'deny')} ${M} ${L}`, () => '- ', 'CLASS1_REASON_NOT_FOUND'],
        ['points in another order', `${tag} ${M} ${G} ${L}`, () => '- ', 'CLASS1_REASON_NOT_FOUND'],
        ['middle point omitted unmarked', `${tag} ${G} ${L}`, () => '- ', 'CLASS1_REASON_NOT_FOUND'],
        ['reader sentence prepended before line', `${tag} The answer is already settled here. ${L}`, () => '- ', 'CLASS1_REASON_NOT_FOUND'],
      ];
      for (const [label, words, mark, want] of cases) {
        const got = runCase(s.side, words, mark);
        assert.equal(got, want, `${s.side} / ${label}: got ${got}, want ${want}`);
      }

      // Book-name numbers ("1 Samuel 1:19") at line start are NEVER stripped as list markers.
      const bookChecks = {
        reason_quoted: { answer: 'YES', words: `${tag} Samuel 1:19 names the knowing. 2 Samuel 7:12 promises the seed.`, layers: LAYERS },
        kind_of_step: { kind: 'FURTHER FACT', answer: 'YES', answer_words: null, layers: LAYERS },
        rows_fall_short: { topic_open: 'NO', answer_settled: 'YES', layers: LAYERS },
      };
      // Matching full "1 Samuel 1:19 ..." works; dropping "1 " mid-quote fails when preceded by another word.
      const bookRoundWithLead = `[L4]\nCompare the witnesses:\n1 Samuel 1:19 names the knowing.\n2 Samuel 7:12 promises the seed.`;
      const dropBookNum = {
        ...bookChecks,
        reason_quoted: { answer: 'YES', words: `${tag} Compare the witnesses: Samuel 1:19 names the knowing.`, layers: LAYERS },
      };
      assert.equal(
        whyChecksRefuse(dropBookNum, '2 Samuel 7:12 promises the seed.', [bookRoundWithLead], () => true, null, s.side),
        'CLASS1_REASON_NOT_FOUND',
      );
      const keepBookNum = {
        ...bookChecks,
        reason_quoted: { answer: 'YES', words: `${tag} Compare the witnesses: 1 Samuel 1:19 names the knowing. 2 Samuel 7:12 promises the seed.`, layers: LAYERS },
      };
      assert.equal(
        whyChecksRefuse(keepBookNum, '2 Samuel 7:12 promises the seed.', [bookRoundWithLead], () => true, null, s.side),
        null,
      );
    }));

  test(`CLM-3 (${s.side}): all other circular_checks callers (changedBecauseStands, refuseUnfoundedAccepts, same_act, answer_words)`, () =>
    withEnv(BASE_ENV, () => {
      const rk = `${s.r}2`;
      const dashRound = makeRound(s.side, () => '- ');
      const numRound = makeRound(s.side, n => `${n}. `);
      const cbWords = `[${rk}] ${G} ${M}`;

      // OFF: changedBecauseStands and refuseUnfoundedAccepts reject multi-bullet/numbered quotes.
      assert.equal(changedBecauseStands(cbWords, [dashRound], s.side), false);
      assert.equal(changedBecauseStands(cbWords, [numRound], s.side), false);
      const dec: BadTestimonyMissedClass1Decision = {
        flag_id: 'f1',
        action: 'ACCEPT',
        rationale: 're-read list',
        changed_because: cbWords,
        accepted_entry: { side: s.side } as unknown as BadTestimonyEntry,
      };
      const ownSteps = [{ side: s.side, round: rk, link_id: s.key, status: 'CLEARED' }] as unknown as Parameters<typeof refuseUnfoundedAccepts>[1];
      const offOut = refuseUnfoundedAccepts([dec], ownSteps, { [rk]: dashRound });
      assert.equal(offOut[0].action, 'REJECT');
      assert.equal(offOut[0].refused_by_code, 'CHANGED_BECAUSE_MISSING');

      // ON for this seat: changedBecauseStands & refuseUnfoundedAccepts pass for dash and numbered lists, still refuse mutated words.
      return withEnv({ ...BASE_ENV, [s.sw]: 'true' }, () => {
        assert.equal(changedBecauseStands(cbWords, [dashRound], s.side), true);
        assert.equal(changedBecauseStands(cbWords, [numRound], s.side), true);
        assert.equal(changedBecauseStands(`[${rk}] ${G.replace('grant', 'deny')} ${M}`, [dashRound], s.side), false);
        const onOut = refuseUnfoundedAccepts([dec], ownSteps, { [rk]: numRound });
        assert.equal(onOut[0].action, 'ACCEPT');

        // same_act with a bulleted marked act sentence + answer_words check on a list block.
        const actSent = `- THE ACT (${s.key}): Joseph knew Mary his wife within the espousal.`;
        const actBlock = `[L1] Romans 1:3 "made of the seed of David"\n[L4]\n- Christ had a biological father, Joseph.\n${actSent}`;
        const actRaw = {
          reason_quoted: { answer: 'YES', words: `[${rk}] Christ had a biological father, Joseph. Joseph knew Mary his wife within the espousal.`, layers: LAYERS },
          same_act: { answer: 'YES', words: `[${rk}] Joseph knew Mary his wife within the espousal.`, layers: LAYERS },
          kind_of_step: { kind: 'ACT', answer: 'YES', answer_words: `[${rk}] Christ had a biological father, Joseph.`, layers: LAYERS },
          rows_fall_short: { topic_open: 'NO', answer_settled: 'YES', layers: LAYERS },
        };
        assert.equal(
          whyChecksRefuse(actRaw, 'Joseph knew Mary his wife within the espousal.', [actBlock], () => true, { sentence: actSent, alsoUnmarked: false }, s.side),
          null,
        );
        // Row words from [L1] still refused as answer_words.
        const rowWordsBad = {
          ...actRaw,
          reason_quoted: { answer: 'YES', words: `[${rk}] made of the seed of David. Joseph knew Mary his wife within the espousal.`, layers: LAYERS },
          kind_of_step: { kind: 'ACT', answer: 'YES', answer_words: `[${rk}] made of the seed of David`, layers: LAYERS },
        };
        assert.equal(
          whyChecksRefuse(
            rowWordsBad,
            'Joseph knew Mary his wife within the espousal.',
            [`[L1] Romans 1:3 "made of the seed of David"\n[L4]\n- made of the seed of David.\n${actSent}`],
            () => true,
            { sentence: actSent, alsoUnmarked: false },
            s.side,
          ),
          'CLASS1_ANSWER_WORDS_ARE_NO_ANSWER',
        );
      });
    }));

  test(`CLM-4 (${s.side}): keystone (${s.key}) end-to-end trace from bulleted/numbered circular entry to final standing and verdict`, () =>
    withEnv(BASE_ENV, () => {
      const rk = `${s.r}2`;
      const makeLedger = (conceded: boolean): VerdictLedger => ({
        version: 'v2',
        links: [
          { id: 'D1', side: 'DEFENDER', status: 'STANDS', reason: 'ok' },
          { id: 'D4', side: 'DEFENDER', status: s.side === 'DEFENDER' && conceded ? 'CONCEDED' : 'STANDS', reason: conceded ? 'circular keystone' : 'ok' },
          { id: 'C1', side: 'CHALLENGER', status: 'STANDS', reason: 'ok' },
          { id: 'C5', side: 'CHALLENGER', status: s.side === 'CHALLENGER' && conceded ? 'CONCEDED' : 'STANDS', reason: conceded ? 'circular keystone' : 'ok' },
        ],
        collisions: [],
        answer_checks: [],
        verdict_note: '',
      }) as unknown as VerdictLedger;

      const offKept = validateCardsDeterministic([makeEntry(s.side, `[${rk}] ${G} ${M} ${L}`)], { [rk]: makeRound(s.side, () => '- ') }, null, {
        enforceClass1DisputedGround: true,
      }).kept.length;
      assert.equal(offKept, 0);
      const offOutcome = deriveSeatOutcome(makeLedger(offKept > 0), { keystone_ids: ['D4', 'C5'] });
      assert.equal(offOutcome.verdict_tag, 'HELD');
      assert.equal(s.side === 'DEFENDER' ? offOutcome.defense_standing : offOutcome.challenge_standing, 'SELF-SUPPORTED');

      return withEnv({ ...BASE_ENV, [s.sw]: 'true' }, () => {
        const onDashKept = validateCardsDeterministic([makeEntry(s.side, `[${rk}] ${G} ${M} ${L}`)], { [rk]: makeRound(s.side, () => '- ') }, null, {
          enforceClass1DisputedGround: true,
        }).kept.length;
        const onNumKept = validateCardsDeterministic([makeEntry(s.side, `[${rk}] ${G} ${M} ${L}`)], { [rk]: makeRound(s.side, n => `${n}. `) }, null, {
          enforceClass1DisputedGround: true,
        }).kept.length;
        assert.equal(onDashKept, 1);
        assert.equal(onNumKept, 1);
        const onOutcome = deriveSeatOutcome(makeLedger(onDashKept > 0), { keystone_ids: ['D4', 'C5'] });
        if (s.side === 'DEFENDER') {
          assert.equal(onOutcome.defense_standing, 'KEYSTONE BROKEN');
          assert.equal(onOutcome.verdict_tag, 'BROKEN');
        } else {
          assert.equal(onOutcome.challenge_standing, 'KEYSTONE BROKEN');
          assert.equal(onOutcome.verdict_tag, 'HELD');
        }
      });
    }));
}
