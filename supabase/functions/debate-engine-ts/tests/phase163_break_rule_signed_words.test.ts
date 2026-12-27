/**
 * The break rule in the words the judges signed (Wall 18632, 18637, 18638). No model is called. Each case stands on both sides.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { breakRuleSignedWordsEnabled, NO_OTHER_LINK_NAMED, openCollisionsWithoutOtherLink } from '../core/break_rule.ts';
import { deriveSeatOutcome, hasValidLayerLinks, isWeighFirstFormDefect, renderLedgerMarkdown, stampUnresolvedWeighFirstLacks, validateJudgeLedger } from '../core/verdict_ledger.ts';
import {
  buildCentralEnforcerMessages, buildFinalOversightMessages, buildPhase2OversightFindingPrompt, buildReconsiderationUserPrompt,
  buildVerdictLedgerJudgeMessages, buildVerdictLedgerRetryUserPrompt, POSTURE_PART2,
} from '../prompts/panel_prompts.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';

const SWITCH = 'BREAK_RULE_SIGNED_WORDS_ENABLED';
function withEnv<T>(set: Record<string, string | undefined>, fn: () => T): T {
  const before = Object.fromEntries(Object.keys(set).map(k => [k, process.env[k]]));
  const put = (m: Record<string, string | undefined>) => Object.entries(m).forEach(([k, v]) => (v === undefined ? delete process.env[k] : (process.env[k] = v)));
  put(set);
  try {
    return fn();
  } finally {
    put(before);
  }
}
const on = <T>(fn: () => T): T => withEnv({ [SWITCH]: 'true', JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: undefined }, fn);
const off = <T>(fn: () => T): T => withEnv({ [SWITCH]: undefined, JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: undefined }, fn);

const link = (side: string, id: string) => ({ id, side, num: 1, claim: 'x', is_keystone: false });
const CHECKLIST: any = {
  defender_links: ['D1', 'D2'].map(i => link('DEFENDER', i)),
  challenger_links: ['C1', 'C2', 'CK'].map(i => link('CHALLENGER', i)),
  pressed_verses: [],
  collisions: [
    { id: 'P1', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, premise: 1, verse: 'Matthew 1:18', verses: ['Matthew 1:18'] },
    { id: 'P2', target_side: 'CHALLENGER', def_link: null, chal_link: 'C1', premise: 1, verse: 'Acts 2:30', verses: ['Acts 2:30'] },
  ],
};
const ROUNDS = { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'e', DR3: 'f', CR4: 'g', DR4: 'h' };
const text = (m: Array<{ content: string }>) => m.map(x => x.content).join('\n');
const pages = {
  judge: () => text(buildVerdictLedgerJudgeMessages({ topic: 'T', rounds: ROUNDS } as any, CHECKLIST)),
  enforcer: () => text(buildCentralEnforcerMessages(ROUNDS, CHECKLIST)),
  oversight: () => text(buildFinalOversightMessages(ROUNDS, [], ['sol'])),
  reconsider: () => buildReconsiderationUserPrompt([], false),
  finding: () => buildPhase2OversightFindingPrompt([{ item_id: 'P1', kind: 'collision', current_grade: 'x', verdict: 'VETO', reason: 'r', layers: null } as any]),
};
const count = (t: string, w: string) => t.split(w).length - 1;

const T1_OUT = 'Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated (when both readings remain open on the quoted text, grade "UNDERDETERMINED").';
const SIGNED = [
  "At each collision point I decide which link the pressed verses agree with. I read the meaning each side showed for each verse pressed there, set both links against those verses, and rule: a link that cannot agree with a pressed verse's meaning fails (Commitment 3); a link that agrees with all of them stands. Where the sides show different meanings for one verse, I rule which shown meaning the verse's own layers support (its words, the lexicon line quoted whole, its cross-references), and I quote them; a meaning shown by cutting a lexicon line fails.",
  "A collision is UNDERDETERMINED only when, after that weighing, both links agree with every pressed verse's meaning, and I then quote the words of the verse each link agrees with.",
  'A LINK BROKEN (Defender or Challenger) must meet each step of the answer laid at that point. A break that leaves a laid step unmet is UNDERDETERMINED at most.',
  'That a side answered is not a ground; an answer is weighed for whether it shows the fit, not counted because it was given.',
  '"no verse states it"', '"the text nowhere narrates it"', '"no witness\'s own words state it"',
];
const T1_IN = `COLLISIONS are graded by Commitment 7 of the Judges' Agreement: "${SIGNED.slice(0, 3).join(' ')}" The checklist names the link that is pressed. The other link is the one of the pressing side that rests on the meaning it showed; name it by its number. Two links that can both be true, each read by its whole [L4], do not collide: a pressed link that agrees with every pressed verse then stands. UNDERDETERMINED is for two links that cannot both be true, where each still agrees with every pressed verse. Whether a step has ground is graded at the link, by (a) and (b) above, and never by leaving a collision open.`;
const T2 = ` By Commitment 7: "${SIGNED[3]}" Rule the meaning of the pressed verse before you grade the answer: "MEETS" is given only where the answer shows the fit.`;
const T3 = 'by Commitment 3, "no verse states it", "the text nowhere narrates it" and "no witness\'s own words state it" are never a ground, for either side';
const T8 = ' On an `UNDERDETERMINED` collision `reason` also names the other link by its number, and quotes nothing: the words that each link agrees with stand in `layers`, those of the pressed verse in `layers.l1`, those of any other verse in `layers.l3`.';
const T9 = ' On a link entry, `links` shows for each lower layer "the link from each to the inference": the inference is that side\'s own [L4], and not your grade. Where nothing that side wrote in the block, its [L4] included, joins a layer to that inference, say so in that sentence; a layer without its link does not count toward "at least two of the lower layers".';
const silence = (q: string) => `mere non-statement without proved textual contradiction or exclusion is ${q}UNDERDETERMINED${q}, not a break`;
const FOOTING = [T1_IN, T1_OUT] as const;
const CHANGES: Record<keyof typeof pages, ReadonlyArray<readonly [string, string]>> = {
  judge: [FOOTING, [T2, ''], [T3, silence('"')], ['graded "MEETS" for that side unless', 'graded "MEETS" for that side, or whose collision at that verse you graded "UNDERDETERMINED", unless'], [T8, ''], [T9, '']],
  enforcer: [FOOTING, [T2, ''], [T3, silence('`')], ['graded `MEETS` for that side unless', 'graded `MEETS` for that side, or whose collision at that verse you graded `UNDERDETERMINED`, unless'], [`.${T8}`, ''], [`.${T9}`, '']],
  oversight: [FOOTING, [`-${T9}\n`, ''], ['whose only ground is that no verse states the link. Never VETO a break merely because the point is disputed.', 'that relies on mere non-statement rather than proved textual exclusion.']],
  reconsider: [
    ['ONLY by directly refuting the `[L1]-[L3]` rows of your own grade across all four layers (`layers.l1`..`layers.l4`).', 'with full 4-layer grounding (`layers.l1`..`layers.l4`).'],
    ['- That the Enforcer graded otherwise is never a ground.\n', ''],
  ],
  finding: [[' To correct it, refute the rows of your own grade from the words of the record.', '']],
};

test('BR-1: what is quoted as signed stands word for word in the agreement the judges sign', () => {
  for (const s of SIGNED) assert.equal(count(POSTURE_PART2, s) > 0, true, s);
});

test('BR-2: each page holds each new text once, and with the texts taken out again it is the page of today, byte for byte', () => {
  for (const draft5 of ['true', 'false']) {
    withEnv({ COMMIT12_GROUND_A_DRAFT5_ENABLED: draft5 }, () => {
      for (const [name, page] of Object.entries(pages) as Array<[keyof typeof pages, () => string]>) {
        const today = off(page);
        let now = on(page);
        assert.notEqual(now, today, name);
        for (const [into, out] of CHANGES[name]) {
          assert.equal(count(now, into), 1, `${name}: ${into.slice(0, 60)}`);
          assert.equal(count(today, into), 0, `${name}, off: ${into.slice(0, 60)}`);
          now = now.replace(into, () => out);
        }
        assert.equal(now, today, name);
      }
    });
  }
});

test('BR-3: the bullet of the Enforcer stands straight after HOLD', () => {
  const lines = on(pages.reconsider).split('\n');
  assert.ok(lines[lines.indexOf('- That the Enforcer graded otherwise is never a ground.') - 1].startsWith('- `HOLD`: keep your grade ONLY by directly refuting'));
});

test('BR-4: both this rule and Weigh First stop with an error; Weigh First alone works as today', () => {
  withEnv({ [SWITCH]: 'true', JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true' }, () => {
    assert.throws(() => breakRuleSignedWordsEnabled(), /both on/);
    for (const page of [pages.judge, pages.enforcer, pages.oversight]) assert.throws(page, /both on/);
  });
  withEnv({ [SWITCH]: undefined, JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true' }, () => {
    assert.equal(count(pages.judge(), T1_IN), 0);
    assert.doesNotThrow(pages.enforcer);
  });
});

const CASES = [
  { id: 'P1', pressed: 'DEFENDER', own: 'D1', other: 'C2', of: 'Challenger', verse: 'Matthew 1:18' },
  { id: 'P2', pressed: 'CHALLENGER', own: 'C1', other: 'D2', of: 'Defender', verse: 'Acts 2:30' },
];
const open = (c: (typeof CASES)[number], reason: string | undefined, grade = 'UNDERDETERMINED'): any => ({
  id: c.id, target_side: c.pressed, def_link: c.pressed === 'DEFENDER' ? 'D1' : null, chal_link: c.pressed === 'DEFENDER' ? null : 'C1', verse: c.verse, grade, reason,
});

test('BR-5: an open collision that names no link of the pressing side goes back, both sides alike; no grade is touched', () => {
  on(() => {
    for (const c of CASES) {
      const back = (reason: string | undefined, grade?: string) => openCollisionsWithoutOtherLink([open(c, reason, grade)], CHECKLIST).length;
      assert.equal(back(`${c.verse} | Luke 1:27 | ${c.other}`), 0);
      assert.equal(back(`the other link is ${c.other.toLowerCase()}.`), 0);
      for (const r of [undefined, '', c.verse, 'NONE', `${c.verse} | ${c.own}`, `${c.verse} | ${c.other[0]}9`]) assert.equal(back(r), 1, `${c.id}: ${r}`);
      for (const g of ['STANDS', 'DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN']) assert.equal(back('', g), 0);
      const [d] = openCollisionsWithoutOtherLink([open(c, '')], CHECKLIST);
      const words = `COLLISION ${c.id}: you left it UNDERDETERMINED, and \`reason\` names no link of the ${c.of}. Name by its number the link of that side that rests on the meaning it showed at this verse. If you find none, write NONE, and give your grade again, changed or not.`;
      assert.equal(count(buildVerdictLedgerRetryUserPrompt([d], true, { onlyItemsAtFault: true }), `1. ${words}`), 1);
      assert.ok(isWeighFirstFormDefect(d), 'it goes back once and never removes a judge');
    }
    assert.equal(openCollisionsWithoutOtherLink([open(CASES[0], 'CK')], CHECKLIST).length, 0);
  });
  off(() => assert.deepEqual(openCollisionsWithoutOtherLink(CASES.map(c => open(c, '')), CHECKLIST), []));
});

test('BR-6: after the one send-back the sheet stands and prints NO OTHER LINK NAMED, for NONE and for silence alike', () => {
  on(() => {
    for (const c of CASES) {
      for (const reason of ['NONE', '']) {
        const ledger: any = { links: [], answer_checks: [], collisions: [open(c, reason)] };
        const found = validateJudgeLedger(ledger, ROUNDS, undefined, CHECKLIST).defects.filter(d => d.code === 'OTHER_LINK_NOT_NAMED');
        assert.equal(found.length, 1);
        stampUnresolvedWeighFirstLacks(ledger, found);
        assert.equal(ledger.collisions[0].grade, 'UNDERDETERMINED');
        assert.match(renderLedgerMarkdown('sol', ledger, deriveSeatOutcome(ledger)), new RegExp(`${c.id}: .*UNDERDETERMINED.* -- ${NO_OTHER_LINK_NAMED}`));
      }
    }
  });
});

test('BR-7: another collision left open at the deciding verse no longer sends a break back; MEETS there still does', () => {
  for (const c of CASES) {
    const broken = `${c.pressed}_LINK_BROKEN`;
    const ledger = (grade: string): any => ({
      links: [],
      answer_checks: [{ id: 'V1', side: c.pressed, verse: 'Luke 1:27', grade }],
      collisions: [
        { ...open(c, 'x', broken), pressed_verse: `${c.verse} "x"`, quoted_answer: '', why_not_fit: 'x', layers: { l1: `${c.verse} "x" Luke 1:27 "y"`, l2: 'x', l3: 'Luke 2:4 "z"', l4: 'x' } },
        { ...open(c, c.other), id: 'P9', verse: 'Luke 1:27' },
      ],
    });
    const back = (grade: string) => validateJudgeLedger(ledger(grade), ROUNDS, undefined, CHECKLIST).defects.filter(d => d.code === 'INTERNAL_CONTRADICTION').map(d => d.reason);
    const end = `on deciding verse Luke 1:27, which the same judge graded MEETS`;
    assert.equal(off(() => back('MISSES')).length, 0);
    const today = off(() => back('UNANSWERED'));
    const now = on(() => back('UNANSWERED'));
    assert.equal(today.length, 1, c.id);
    assert.ok(today[0].toLowerCase().endsWith(`${end} or UNDERDETERMINED for ${c.pressed}`.toLowerCase()), today[0]);
    assert.deepEqual(now, []);
    assert.ok(on(() => back('MEETS'))[0].toLowerCase().endsWith(`${end} for ${c.pressed}`.toLowerCase()));
  }
});

test('BR-8: Chapter 2 is quoted by its own words, and a sentence that says no link is laid passes the check of form', () => {
  assert.ok(CHAPTER2_LAYER4_RULE_VERBATIM.includes('shown, with the link from each to the inference.'));
  const l = (l3: string): any => ({ l1: 'Romans 1:3 "x"', l2: 'sperma G4690', l3: 'Luke 1:42 "y"', links: { l1: 'His flesh is of the seed of David.', l2: 'The word is seed, offspring.', l3 }, l4: 'x' });
  for (const says of ['No link is laid from this verse to the inference.', 'That side laid no link for this layer.', 'Not laid: no row leads from her to David.']) assert.equal(hasValidLayerLinks(l(says), true), true, says);
  // Where no layer may be skipped, links from two of the three are enough (Wall 18397 B 2); else each layer shown needs one.
  for (const [required, want] of [['true', true], [undefined, false]] as const) {
    withEnv({ FOUR_LAYERS_REQUIRED_ENABLED: required }, () => {
      for (const empty of ['', 'NOT LAID', 'NONE']) assert.equal(hasValidLayerLinks(l(empty), true), want, `${required}: ${empty}`);
    });
  }
});

test('BR-9: the page of Reconsideration takes both the signed words and the condition on a check graded MEETS (Wall 19902)', () => {
  const page = () => buildReconsiderationUserPrompt([{ item_id: 'V1', kind: 'answer_check', judge_grade: 'MEETS', enforcer_grade: 'MISSES', ref: { reason: 'r', layers: {} } } as any], true);
  withEnv({ DECISION_STATEMENTS_ENABLED: 'true', ANSWER_CHECK_CONDITION_ENABLED: 'true' }, () => {
    const accept = (p: string) => p.split('\n').find(l => l.startsWith('- `ACCEPT`'))!;
    const end = '(`layers.l1`..`layers.l4`) (a check graded MEETS excepted).';
    assert.ok(accept(on(page)).endsWith(`ONLY by directly refuting the \`[L1]-[L3]\` rows of your own grade across all four layers ${end}`));
    assert.ok(accept(off(page)).endsWith(`with full 4-layer grounding ${end}`));
  });
});
