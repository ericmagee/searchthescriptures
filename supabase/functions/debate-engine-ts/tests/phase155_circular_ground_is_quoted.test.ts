/**
 * A circular strike quotes its ground (Wall 18531, 18527, 18529). Each case stands on a link of the Defender and on the
 * same link of the Challenger. No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCULAR_D3_GROUND, circularDraft3Enabled } from '../core/circular_draft3.ts';
import { CIRCULAR_GROUND_GRADE_RULE, circularGroundStatementRule, CIRCULAR_GROUND_STATEMENT_RULE, NO_GROUND_QUOTED, statementGroundQuoted, validateCircularGrounds } from '../core/circular_ground.ts';
import { findStatementVsGradePartings, renderBadTestimonyDashboardTranscriptSection } from '../core/bad_testimony_dashboard.ts';
import { deriveSeatOutcome, isWeighFirstFormDefect, parseStatementArray, renderLedgerMarkdown, stampUnresolvedWeighFirstLacks, validateJudgeLedger, validateJudgeStatement } from '../core/verdict_ledger.ts';
import { buildPhase2JudgeCall1Messages, buildPhase2JudgeCall2UserPrompt, formatPhase2Call1StmtDefectLine, getWaveBjL4FootingAndExclusionRule } from '../prompts/panel_prompts.ts';

const SWITCH = 'CIRCULAR_GROUND_QUOTED_ENABLED';
function on(fn: () => void, value = 'true') {
  const before = process.env[SWITCH];
  process.env[SWITCH] = value;
  try {
    fn();
  } finally {
    before === undefined ? delete process.env[SWITCH] : (process.env[SWITCH] = before);
  }
}

/** What a return says is missing: the words of the rule in force. */
const NOT_THE_GROUND = () => (circularDraft3Enabled() ? "not the words of the reason that are that side's answer" : 'not the ground that takes the matter in dispute as given');

const SIDES = [
  { side: 'DEFENDER', p: 'D', r: 'CR' },
  { side: 'CHALLENGER', p: 'C', r: 'DR' },
] as const;

/** The same three links laid by one side; the Challenger's carry "premise" as his link rounds do. */
const roundsOf = (r: string): Record<string, string> => ({
  [`${r}1`]: 'No link is laid out here.',
  [`${r}2`]: `ANSWER: Genesis 4:1 -- ${r === 'CR' ? 'D' : 'C'}1\n[L4] Read with the oath, the husband knew his wife in that house, and the child is his.`,
  [`${r}3`]: [
    `## LINK 1 [premise 1]: SUPPORTED`,
    `[L1] Genesis 4:1 "And Adam knew Eve his wife; and she conceived, and bare Cain"`,
    `[L4] The oath asks for seed out of a man's body. The stated means is knowing. So the husband knew his wife in that house.`,
    ``,
    `## LINK 2 [premise 2]: SUPPORTED`,
    `[L1] Luke 2:48 "thy father and I have sought thee sorrowing"`,
    `[L4] The house is counted by the father, since the husband is already the father here. Hence the child is of that house.`,
    ``,
    `## LINK 3 [premise 3]: SUPPORTED`,
    `[L1] Romans 1:3 "made of the seed of David according to the flesh"`,
    `[L4] The verb points to a source. The flesh is received from the one named in the second link.`,
  ].join('\n'),
});
const ROUNDS = { ...roundsOf('CR'), ...roundsOf('DR') };
const CLAIMS = ['The husband knew his wife before the taking', 'The child is of the house', 'The flesh has one source'];
const linksOf = (side: 'DEFENDER' | 'CHALLENGER', p: string) => CLAIMS.map((claim, i) => ({ id: `${p}${i + 1}`, side, num: i + 1, claim, is_keystone: false }));
const CHECKLIST: any = { defender_links: linksOf('DEFENDER', 'D'), challenger_links: linksOf('CHALLENGER', 'C'), pressed_verses: [], collisions: [] };

const QUOTES: Array<[string, number, string, boolean]> = [
  ['a ground', 1, "The oath asks for seed out of a man's body.", true],
  ['the declared claim', 1, 'The husband knew his wife before the taking', false],
  ['the sentence that opens with So', 1, 'So the husband knew his wife in that house.', false],
  ['a part of it', 1, 'the husband knew his wife', false],
  ['the same conclusion told without So in another round', 1, 'Read with the oath, the husband knew his wife in that house, and the child is his.', false],
  ['the whole [L4], which holds its grounds', 1, "The oath asks for seed out of a man's body. The stated means is knowing. So the husband knew his wife in that house.", true],
  ['a last sentence without one of the five words', 3, 'The flesh is received from the one named in the second link.', true],
  ['the whole of an [L4] without one of the five words', 3, 'The verb points to a source. The flesh is received from the one named in the second link.', false],
  ['the words of the other link that it rests on', 3, 'since the husband is already the father here', true],
  ['the conclusion of the other link', 3, 'Hence the child is of that house.', false],
  ['words that no block holds', 1, 'the moon was turned into blood', false],
  ['no words', 1, '', false],
];

test('CG-1: what counts as a ground, by the rule a) to e), alike for both sides', () => {
  for (const { side, p, r } of SIDES) {
    for (const [what, n, words, ground] of QUOTES) {
      assert.equal(statementGroundQuoted({ id: `${p}${n}`, circular_ground: words && `[${r}3] "${words}"` }, ROUNDS, CHECKLIST), ground, `${side}: ${what}`);
      const lacks = validateCircularGrounds([{ id: `${p}${n}`, side, status: 'UNFOOTED_L4', reason: `CIRCULAR: [${r}3] "${words}"` }], ROUNDS, CHECKLIST);
      assert.equal(lacks.length, ground ? 0 : 1, `${side}, reason: ${what}`);
    }
  }
});

test("CG-2: the other side's words are no ground, and a claim declared in several sentences keeps its grounds", () => {
  const own = { ...ROUNDS, DR3: ROUNDS.DR3.replace('The stated means is knowing.', 'A maid was asked for in the gate.') };
  assert.equal(statementGroundQuoted({ id: 'D1', circular_ground: '[DR3] "A maid was asked for in the gate."' }, own, CHECKLIST), false);
  assert.equal(statementGroundQuoted({ id: 'C1', circular_ground: '[DR3] "A maid was asked for in the gate."' }, own, CHECKLIST), true);
  const claim = "The oath asks for seed out of a man's body. The stated means is knowing. So the husband knew his wife in that house.";
  for (const { side, p, r } of SIDES) {
    const key = side === 'DEFENDER' ? 'defender_links' : 'challenger_links';
    const list = { ...CHECKLIST, [key]: CHECKLIST[key].map((l: any) => (l.num === 1 ? { ...l, claim } : l)) };
    assert.equal(statementGroundQuoted({ id: `${p}1`, circular_ground: `[${r}3] "The stated means is knowing."` }, ROUNDS, list), true, side);
    assert.equal(statementGroundQuoted({ id: `${p}1`, circular_ground: `[${r}3] "So the husband knew his wife in that house."` }, ROUNDS, list), false, side);
  }
});

test('CG-3: the reason of an UNFOOTED_L4 goes back once, by the agreed lines, and then the grade stands', t => {
  // Where a seat knows ground (c), a reason in no form is asked for by the one line of `footing_shown.ts` (phase346, GF-4).
  for (const seat of ['DEFENDER', 'CHALLENGER']) {
    const name = `GIVEN_FACT_${seat}_ENABLED`, before = process.env[name];
    process.env[name] = '';
    t.after(() => { if (before === undefined) delete process.env[name]; else process.env[name] = before; });
  }
  on(() => {
    for (const { side, p, r } of SIDES) {
      const link = (reason: string, status = 'UNFOOTED_L4') => ({ id: `${p}1`, side, status, reason }) as any;
      const read = (reason: string, status?: string) => validateCircularGrounds([link(reason, status)], ROUNDS, CHECKLIST).map(d => d.reason);
      assert.deepEqual(read('CIRCULAR: it assumes the answer.'), [
        `${p}1: the \`reason\` says that a step is circular and quotes no words of a block of the ${side} for this link or the link it rests on`,
      ]);
      assert.deepEqual(read(`CIRCULAR: [${r}3] "So the husband knew his wife in that house."`), [
        `${p}1: the \`reason\` says that a step is circular and quotes only the conclusion of the link, ${NOT_THE_GROUND()}`,
      ]);
      assert.deepEqual(read(`[${r}3] "So the husband knew his wife in that house."`), [
        `${p}1: the \`reason\` for UNFOOTED_L4 names neither a lower layer that is missing or does not support the [L4], nor a circular step`,
      ]);
      assert.deepEqual(read('Only [L1] is given; no [L2] or [L3] stands in the block.'), []);
      assert.deepEqual(read('Its [L3] speaks of another matter and does not support the [L4].'), []);
      assert.deepEqual(read('It assumes the answer.', 'STANDS'), []);

      const ledger: any = { links: [link('It assumes the answer.')], answer_checks: [], collisions: [] };
      const found = validateJudgeLedger(ledger, ROUNDS, undefined, CHECKLIST).defects.filter(d => d.code === 'CIRCULAR_GROUND_NOT_QUOTED');
      assert.equal(found.length, 1);
      assert.ok(isWeighFirstFormDefect(found[0]), 'it goes back once and never removes a judge');
      stampUnresolvedWeighFirstLacks(ledger, found);
      assert.equal(ledger.links[0].status, 'UNFOOTED_L4');
      assert.match(renderLedgerMarkdown('sol', ledger, deriveSeatOutcome(ledger)), new RegExp(`${p}1: UNFOOTED_L4 -- ${NO_GROUND_QUOTED}`));
      stampUnresolvedWeighFirstLacks(ledger, []);
      assert.equal(ledger.links[0].ground_check, undefined);
    }
  });
});

const point = (side: 'DEFENDER' | 'CHALLENGER', p: string, r: string, circular_ground: string | null) => ({
  side, point: 'WEAKEST', id: `${p}1`, fault: 'CIRCULAR', circular_ground, round: `${r}3`, line: 'x',
  same_test: { line: 'x', weakens: 'YES', why: 'x' }, layers: { l1: 'x', l2: 'x', l3: 'x', l4: 'x' },
});

test('CG-4: in the first request a CIRCULAR point without its ground goes back; unmended it binds no grade on either side', () => {
  on(() => {
    for (const { side, p, r } of SIDES) {
      const other = SIDES.find(x => x.side !== side)!;
      const signed = (ground: string | null) => {
        const st = parseStatementArray([point(side, p, r, ground), { ...point(other.side, other.p, other.r, null), fault: 'NONE', same_test: { line: 'x', weakens: 'NO', why: 'x' } }])!;
        const defects = validateJudgeStatement(st, ROUNDS, undefined, { phase2S1Enabled: true, checklist: CHECKLIST }).defects.filter(d => d.code === 'CIRCULAR_GROUND_NOT_QUOTED');
        return { st, defects };
      };
      const ledger: any = {
        links: [{ id: `${p}1`, side, status: 'STANDS' }, { id: `${other.p}1`, side: other.side, status: 'UNFOOTED_L4' }],
        answer_checks: [], collisions: [], statement_answers: [],
      };
      const good = signed(`[${r}3] "The oath asks for seed out of a man's body."`);
      assert.equal(good.defects.length, 0);
      assert.ok(findStatementVsGradePartings(good.st, ledger, ROUNDS).length > 0, 'a point with its ground still binds the grade');

      for (const ground of [null, `[${r}3] "So the husband knew his wife in that house."`]) {
        const bad = signed(ground);
        assert.deepEqual(bad.defects.map(d => d.slot), [`${side}:WEAKEST`]);
        assert.ok(formatPhase2Call1StmtDefectLine(bad.defects[0]).endsWith(circularGroundStatementRule()));
        assert.deepEqual(findStatementVsGradePartings(bad.st, ledger, ROUNDS), []);
        const page = renderBadTestimonyDashboardTranscriptSection(null, [{ seat: 'sol', judge_statement: bad.st, statement_defects: [] } as any], ROUNDS);
        assert.ok(page.includes(NO_GROUND_QUOTED));
      }
    }
  });
});

test('CG-5: the words stand in the requests once, word for word, and nowhere while the build is not named', () => {
  const said =
    "TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. With CIRCULAR, `circular_ground` quotes, whole with its round tag, the words of that side for that link in which the matter in dispute is taken as given, or, where the step rests on another link of that side, the words of that other link that take it so, or that rest back on this one. What the [L4] concludes is not its ground. Where no such words can be quoted, the step is not circular, and `fault` does not read CIRCULAR.";
  const graded =
    'For a circular step, the `reason` of the strike begins with CIRCULAR and quotes its ground: the words of that side for that link in which the matter in dispute is taken as given, or, where the step rests on another link of that side, the words of that other link that take it so, or that rest back on this one. What the [L4] concludes is not its ground. Where no such words can be quoted, the step is not circular.';
  assert.equal(CIRCULAR_GROUND_STATEMENT_RULE, said);
  assert.equal(CIRCULAR_GROUND_GRADE_RULE, graded);
  const draft3 = circularDraft3Enabled();
  const saidNow = draft3 ? circularGroundStatementRule() : said;
  if (draft3) assert.ok(saidNow.includes(CIRCULAR_D3_GROUND) && !/TEST: set|taken as given/.test(saidNow));
  const gradedNow = draft3 ? `begins with CIRCULAR and quotes its ground: ${CIRCULAR_D3_GROUND}` : graded;
  const first = () =>
    buildPhase2JudgeCall1Messages({ topic: 'T', rounds: ROUNDS } as any, CHECKLIST, {
      acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, violationStatementsEnabled: true, concedeByCountEnabled: true,
    }).map(m => m.content).join('\n');
  const count = (t: string, w: string) => t.split(w).length - 1;
  for (const draft5 of ['true', 'false']) {
    const before = process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED;
    process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED = draft5;
    on(() => {
      assert.equal(count(first(), `or NONE. ${saidNow} With NONE,`), 1);
      assert.equal(count(first(), '"circular_ground":'), 1);
      assert.equal(count(getWaveBjL4FootingAndExclusionRule(), gradedNow), 1);
      assert.equal(count(getWaveBjL4FootingAndExclusionRule(), 'Quote the circular step in `reason`.'), 0);
    });
    on(() => {
      assert.equal(count(first(), 'circular_ground'), 0);
      assert.equal(count(getWaveBjL4FootingAndExclusionRule(), 'Quote the circular step in `reason`.'), 1);
    }, 'false');
    before === undefined ? delete process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED : (process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED = before);
  }
});

test('CG-6: the words of a verse are no ground, quoted in marks or not; what a side writes in its own [L4] is', () => {
  const kjv = { 'genesis 4:1': 'and adam knew eve his wife and she conceived and bare cain and said i have gotten a man from the lord' } as Record<string, string>;
  const check = (ref: string, words: string) => ((kjv[ref.toLowerCase()] || '').includes(words.replace(/"/g, '').trim()) ? 'OK' : 'MISMATCH');
  for (const { side, p, r } of SIDES) {
    const goes = (words: string, rounds = ROUNDS, c?: typeof check) => {
      const ground = statementGroundQuoted({ id: `${p}1`, circular_ground: `[${r}3] ${words}` }, rounds, CHECKLIST, c);
      const lacks = validateCircularGrounds([{ id: `${p}1`, side, status: 'UNFOOTED_L4', reason: `CIRCULAR: [${r}3] ${words}` } as any], rounds, CHECKLIST, c);
      assert.equal(lacks.length, ground ? 0 : 1, words);
      return ground ? 'GROUND' : lacks[0].reason;
    };
    const verse = `${p}1: the \`reason\` says that a step is circular and quotes only a verse, ${NOT_THE_GROUND()}`;
    assert.equal(goes('"And Adam knew Eve his wife; and she conceived"'), verse, side);
    assert.equal(goes('"Genesis 4:1 And Adam knew Eve his wife; and she conceived"'), verse, side);
    assert.match(goes('"And Adam knew Eve his wife" and "So the husband knew his wife in that house."'), /quotes only the conclusion/);
    assert.equal(goes('"And Adam knew Eve his wife" and "The stated means is knowing."'), 'GROUND');

    const bare = { ...ROUNDS, [`${r}3`]: ROUNDS[`${r}3`].replace(/"(And Adam knew[^"]*)"/, '$1') };
    assert.equal(goes('"And Adam knew Eve his wife"', bare, check), verse, `${side}: a verse without marks`);

    const echo = { ...ROUNDS, [`${r}3`]: ROUNDS[`${r}3`].replace('The stated means is knowing.', 'What Adam knew Eve his wife for is seed (Genesis 4:1). The row "and she conceived, and bare Cain" says it.') };
    assert.equal(goes('"Adam knew Eve his wife"', echo, check), 'GROUND', `${side}: its own words that echo a verse`);
    assert.equal(goes('"What Adam knew Eve his wife for is seed (Genesis 4:1)."', echo, check), 'GROUND', side);
    assert.equal(goes('"and she conceived, and bare Cain"', echo, check), verse, `${side}: a verse quoted inside its [L4]`);

    const nested = { ...ROUNDS, [`${r}3`]: ROUNDS[`${r}3`].replace('The stated means is knowing.', 'Against "So "and she conceived, and bare Cain" dates it" stands the oath. He knew Eve his wife there.') };
    assert.equal(goes('"and she conceived, and bare Cain"', nested, check), verse, `${side}: marks within marks`);
    assert.equal(goes('"And Adam ... knew Eve his wife"', nested, check), 'GROUND', side);
    assert.equal(goes('"And Adam knew Eve ... knew Eve his wife"', nested, check), verse, `${side}: the verse, of which a part is echoed`);
  }
});

test('CG-7: a reason that denies a circular step names none', () => {
  for (const { side, p } of SIDES) {
    const lacks = (reason: string) => validateCircularGrounds([{ id: `${p}1`, side, status: 'UNFOOTED_L4', reason } as any], ROUNDS, CHECKLIST);
    for (const no of ['the step is not circular', "it isn't circular", 'this is not a circular step', 'no circular step', 'not because it is circular', 'it cannot be circular', 'nor is it circular', 'not a circular step']) {
      assert.deepEqual(lacks(`Its [L2] does not support the [L4]; ${no}.`), [], no);
    }
    for (const yes of ['not only circular', 'not footed, circular', 'the [L4] is not shown and circular', 'the step is not circular in [L2], and it is circular in [L4]', 'this is not a link because it is circular', 'without this step it is circular']) {
      assert.match(lacks(`Its [L2] does not support the [L4]; ${yes}.`)[0].reason, /says that a step is circular/, yes);
    }
  }
});

test('CG-8: the second request says that a point without its ground binds no grade', () => {
  const said =
    'A point whose `ground_check` reads NO GROUND QUOTED binds no grade, here or by "a fault I name in a link is graded on that link" in Commitment 4: grade the link by the rules above. That point carries no fault to the other side\'s link.';
  const second = () =>
    buildPhase2JudgeCall2UserPrompt([], { statementHeldAgainstGradesEnabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true } as any);
  on(() => assert.equal(second().split(`OWN WORDS, NARROWED_SPARED or CONCEDED, and on a keystone CONCEDED. ${said}\nSTRONGEST:`).length, 2));
  on(() => assert.ok(second().includes('OWN WORDS, NARROWED_SPARED or CONCEDED, and on a keystone CONCEDED.\nSTRONGEST:')), 'false');
});
