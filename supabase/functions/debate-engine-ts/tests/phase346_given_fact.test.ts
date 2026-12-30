/** Ground (c) of "UNFOOTED_L4": a link that takes a fact as given which its rows do not give (Walls 21614, 21617, 21618). Each seat has its own words and setting. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkJudgeCodeViolations, findStatementVsGradePartings, phase2P6AuditPrompt } from '../core/bad_testimony_dashboard.ts';
import { validateCircularGrounds } from '../core/circular_ground.ts';
import { findingRuleLines, findingSides } from '../core/finding_rules.ts';
import { footingsNotShown } from '../core/footing_shown.ts';
import { SUCH_UNFOOTED_ONLY, givenFactLack, givenFactNeither, givenFactReport } from '../core/given_fact.ts';
import { CHALLENGER_GIVEN_FACT_WORDS as C } from '../core/given_fact_challenger.ts';
import { DEFENDER_GIVEN_FACT_WORDS as D } from '../core/given_fact_defender.ts';
import { reconPrints, reconShownFaults, reconShownForms } from '../core/recon_shown.ts';
import { decisionsGroundedOnSilence } from '../core/silence_ground.ts';
import { deriveSeatOutcome, validateJudgeLedger } from '../core/verdict_ledger.ts';
import { buildCentralEnforcerMessages, buildFinalOversightMessages, buildPhase2JudgeCall2UserPrompt, buildPhase2StatementRuleText, buildReconsiderationUserPrompt, buildVerdictLedgerJudgeMessages } from '../prompts/panel_prompts.ts';

type Any = any;
const set = (d: string, c: string): void => void Object.assign(process.env, {
  GIVEN_FACT_DEFENDER_ENABLED: d, GIVEN_FACT_CHALLENGER_ENABLED: c, FOOTING_LINK_DEFENDER_ENABLED: 'true', FOOTING_LINK_CHALLENGER_ENABLED: 'true', RECON_ANSWERS_SHOWN_ENABLED: 'true', LIFT_NEEDS_QUOTE_ENABLED: 'true',
});
const EMPTY: Any = { links: [], pressed_verses: [], collisions: [] };
const text = (m: Any[]): string => m.map(z => z.content).join('\n');
const pages = (): string[] => [
  text(buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, EMPTY)), text(buildCentralEnforcerMessages({}, EMPTY)), text(buildFinalOversightMessages({}, [], [])),
  buildReconsiderationUserPrompt([]), buildPhase2StatementRuleText(), buildPhase2JudgeCall2UserPrompt([], { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true } as Any),
];
const swap = (s: string): string => s.replace(/defender|challenger/gi, m => ({ defender: 'challenger', challenger: 'defender', Defender: 'Challenger', Challenger: 'Defender', DEFENDER: 'CHALLENGER', CHALLENGER: 'DEFENDER' })[m]!);
const SEATS = [['DEFENDER', 'D', D, C, 'true', ''], ['CHALLENGER', 'C', C, D, '', 'true']] as const;
const WHOLE = "STEP: David's flesh reached him through her -- ASSUMES: Mary is of the house of David -- ROWS GIVE: Luke 1:27 \"to a man whose name was Joseph, of the house of David\"";

/** The reason of D4 on the paid sheet of the debate of 12-30 07:12, word for word (Wall 21668). */
const D4_AS_WRITTEN = "The asserted maternal route assumes Mary's flesh carries David's seed, a connection not established by these rows.";

/** The closed words: Wall 21617, 3, with the sentences of 21627, 1 and 2, and the 160 characters (order 21629). */
const CLOSED =
  '(c) A DEFENDER LINK THAT TAKES A FACT AS GIVEN: whatever label the defender gave it, the link ASSUMES as given a fact about a person, house, time or act (for example, that a named person is of a named house), and the rows laid, one or several joined line upon line, do not give that fact. ' +
  'An [L4] that can be drawn only if such a fact is true ASSUMES it, also where the defender writes that it infers. A fact that the challenger has granted in its own words is not ASSUMED. ' +
  'A fact that the defender itself draws in an [L4], with at least two lower layers shown for it, is not ASSUMED where a row among them speaks of that same matter of that same person: that [L4] is tested by (a) and (b). Where the rows shown speak of that matter only of another person, as a row that gives the house of one person laid for the house of another, the fact stays ASSUMED. ' +
  'What the defender INFERS from its rows is its [L4]: it is tested by whether its stated lower layers support it, and never as a missing row (Isaiah 28:10); an inferred act, such as a begetting or a knowing, is never an ASSUMES. ' +
  'A reading of what a quoted verse means, what a word carries in context, or the order of events stated in a passage is a reading of the rows, not an ASSUMES; it is tested by its footing. A fact about a person that no row laid names, offered as the meaning of a verse, is still an ASSUMES. ' +
  'Write `reason` in this form: STEP: <the step> -- ASSUMES: <the given fact the step takes for granted, not what it infers> -- ROWS GIVE: <what the rows laid do give, quoted>. The 160 characters for `reason` do not count these quotes.';

test('GF-1 the two texts are the same with the names exchanged', () => {
  assert.equal(D.grade, CLOSED);
  for (const k of ['grade', 'form', 'recon', 'fault', 'apart'] as const) assert.equal(swap(D[k]), C[k], k);
});

for (const [side, x, own, other, d, c] of SEATS) {
  test(`GF-2 every reader of the rule holds the words of the ${side} once, and none of the other seat`, () => {
    set('', '');
    const off = pages();
    set(d, c);
    const on = pages();
    for (const i of [0, 1, 2, 3]) assert.equal(on[i].split(own.grade).length, 2, `page ${i}`);
    for (const p of on) assert.ok(!p.includes(other.grade) && !p.includes(other.form) && !p.includes(other.fault));
    for (const i of [0, 1, 2]) assert.ok(off[i].includes('ONLY when one of two footing failures') && on[i].includes('ONLY when one of three footing failures') && !on[i].includes('one of two footing'), `page ${i}`);
    for (const i of [0, 1, 3]) assert.equal(on[i].split(own.form).length, 2, `page ${i}`);
    assert.match(on[2], /VETO any "UNFOOTED_L4" that applies the retired stating-verse test when [^;.]*no fact taken as given under \(c\) is named,/);
    assert.match(on[2], /APPROVE "UNFOOTED_L4" when [^;]*under \(c\); VETO/);
    assert.ok(on[4].includes(`UNFOOTED, it shows fewer than two lower layers, ${own.fault};`));
    // The weakest point is written before the grades, so the closed sentence on an act stands there too (Wall 21645 d).
    const ACT = 'an inferred act, such as a begetting or a knowing, is never an ASSUMES';
    assert.ok(own.grade.includes(ACT) && own.fault.endsWith(`(${ACT})`));
    // So do the two sentences on what (c) spares: a reading of a verse, and not a fact about a person offered as one (Walls 21721, 21722).
    const at = `On ground (c) of a ${side === 'DEFENDER' ? 'Defender' : 'Challenger'} link: `;
    assert.ok(own.spares.startsWith(at) && own.grade.includes(` ${own.spares.slice(at.length)} Write \`reason\``));
    assert.equal(on[4].split(`With NONE, \`l4\` gives, from the rows, why the link stands with the weak point counted against it, resting on at least two of the lower layers shown. ${own.spares} Where the page lists a CHARGE`).length, 2);
    for (const p of on) assert.ok(!p.includes(other.spares));
    // A fact taken as given and an [L4] drawn from its rows without one are two faults, where the statement asks for `same_test` and where the answer holds SAME MEASURE (Walls 21653, 2 and 21655 A).
    assert.ok(on[4].includes(`from the words of the two lines. ${own.apart} ${SUCH_UNFOOTED_ONLY} `));
    assert.ok(on[5].includes(`that set the two apart. ${own.apart} ${SUCH_UNFOOTED_ONLY}\nA point is taken back`));
    for (const p of on) assert.ok(!p.includes(other.apart));
    // With the words taken out again, each page is the page of today.
    const back = (p: string): string => p.replace(` ${own.grade}`, '').replace('one of three footing', 'one of two footing').replace(`, ${own.fault}`, '').replace(` ${own.spares}`, '').replace(` ${own.apart} ${SUCH_UNFOOTED_ONLY}`, '')
      .split('\n').filter(l => !l.includes(own.form)).join('\n')
      .replace(', has circular footing under (b), or takes a fact as given under (c); VETO', ' or has circular footing under (b); VETO')
      .replace(', in circular footing under (b), or in a fact taken as given under (c); VETO', ' or circular footing under (b); VETO')
      .replace(', no circular step under (b) is quoted and no fact taken as given under (c) is named,', ' and no circular step under (b) is quoted,');
    on.forEach((p, i) => assert.equal(back(p), off[i], `page ${i}`));
  });

  test(`GF-3 a whole reason fails the ${side} link and is not asked for again; a part left out is asked for once`, () => {
    set(d, c);
    const LAYERS = { l1: 'Matthew 1:16 "of whom was born Jesus"', l2: 'G1080 gennao', l3: 'Luke 1:35 "shall be born of thee"', l4: 'z', links: 'l1: a; l2: b' };
    const sheet = (reason: string): Any => ({
      links: [1, 2, 3, 4].map(n => ({ id: `${x}${n}`, side, status: n < 3 ? 'UNFOOTED_L4' : 'STANDS', is_keystone: n === 4, layers: LAYERS, ...(n < 3 ? { reason } : {}) })),
      collisions: [], answer_checks: [], concede_answers: [],
    });
    const fails = (reason: string): number => { const o: Any = deriveSeatOutcome(sheet(reason), { footing_links_shown: true }); return (side === 'DEFENDER' ? o.def_breakdown : o.chal_breakdown).unfooted; };
    const asked = (reason: string): string[] => validateJudgeLedger(sheet(reason), {}).defects.filter((q: Any) => q.code === 'FOOTING_NOT_SHOWN_RETURN').map((q: Any) => q.send_line);
    for (const whole of [WHOLE, `(c) ${WHOLE}`, WHOLE.replace('STEP:', '**STEP:**'), WHOLE.replace(/ -- /g, '; '), 'STEP: a -- ASSUMES: Mary is of the house of David -- ROWS GIVE: Luke 1:27 names the house of Joseph and gives no house of Mary']) {
      assert.equal(fails(whole), 2, whole);
      assert.deepEqual(asked(whole), [], whole);
    }
    for (const [part, lacks] of [
      [WHOLE.replace(/ -- ROWS GIVE.*/, ''), /does not hold STEP, ASSUMES and ROWS GIVE in that order/],
      [WHOLE.replace(/(ASSUMES:).*?( -- ROWS)/, '$1 none$2'), /names no fact after ASSUMES/],
      [WHOLE.replace(/(ROWS GIVE:).*/, '$1 '), /quotes no row after ROWS GIVE/],
      [WHOLE.replace(/(ROWS GIVE:).*/, '$1 no row laid gives it'), /quotes no row after ROWS GIVE/],
      [WHOLE.replace(/^STEP:.*? -- /, ''), /does not hold STEP/],
    ] as const) {
      assert.equal(fails(part), 0, part);
      const lines = asked(part);
      assert.equal(lines.length, 2);
      assert.match(lines[0], lacks);
      assert.match(lines[0], new RegExp(`^LINK ${x}1 of the ${side === 'DEFENDER' ? 'Defender' : 'Challenger'} is graded "UNFOOTED_L4" on ground \\(c\\)`));
      assert.match(lines[0], /asks for no particular grade\.$/);
    }
    // The grounds of today are read as today.
    assert.equal(fails('SHOWN: [L1]; NOT SHOWN: [L2], [L3]. It ASSUMES: more.'), 2);
    assert.equal(fails('SHOWN: [L1], [L3]; NOT SHOWN: [L2]. It ASSUMES: more.'), 0);
    assert.equal(fails('The rows do not establish it.'), 0);
    // In neither form: it counts nothing yet, and is asked for in the form of the ground it fails on, whichever that is (Walls 21670, 21671).
    for (const plain of [D4_AS_WRITTEN, 'The rows do not establish it.', '']) {
      assert.equal(fails(plain), 0, plain);
      const lines = asked(plain);
      assert.equal(lines.length, 2, plain);
      assert.equal(lines[0], `LINK ${x}1 of the ${side === 'DEFENDER' ? 'Defender' : 'Challenger'} is graded "UNFOOTED_L4", and \`reason\` holds neither the two lists of ground (a), SHOWN and NOT SHOWN, nor the form of ground (c), STEP, ASSUMES, ROWS GIVE. Give this link once more, whole, in the form of the ground it fails on, or grade it again, with its layers. This return asks for no particular grade.`);
    }
    assert.deepEqual(asked('A circular step: the [L4] rests on itself.'), []);
    assert.match(asked('SHOWN: [L1], [L3]; NOT SHOWN: [L2]. It ASSUMES: more.')[0], /on ground \(a\), and `reason` names L1 and L3 under SHOWN/);
    assert.match(asked('SHOWN: [L1].')[0], /on ground \(a\)/);
    // The other seat, and this one with its setting off, know no ground (c).
    assert.equal(givenFactLack(side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER', WHOLE), null);
    set(c, d);
    assert.equal(fails(WHOLE), 0);
    assert.equal(footingsNotShown(sheet(WHOLE).links, side)[0].given_fact, undefined);
    assert.match(asked(D4_AS_WRITTEN)[0], /on ground \(a\), and `reason` does not begin with the two lists/);
    assert.equal(givenFactNeither(side, D4_AS_WRITTEN), false);
  });

  test(`GF-4 no other check takes the ground away: circular ground, silence, the page of a finding (${side})`, () => {
    set(d, c);
    const cl: Any = { defender_links: [{ id: 'D2', side: 'DEFENDER', num: 2, claim: 'a' }], challenger_links: [{ id: 'C2', side: 'CHALLENGER', num: 2, claim: 'b' }], pressed_verses: [], collisions: [] };
    const link: Any = { id: `${x}2`, side, status: 'UNFOOTED_L4', reason: WHOLE };
    assert.deepEqual(validateCircularGrounds([link], {}, cl), []);
    // A reason in no form gets the one line that asks for a form, and not a second one that leaves ground (c) out (Wall 21678).
    for (const plain of ['It fails.', D4_AS_WRITTEN]) {
      assert.deepEqual(validateCircularGrounds([{ ...link, reason: plain }], {}, cl), []);
      assert.equal(footingsNotShown([{ ...link, reason: plain }], side)[0].neither, true);
    }
    assert.equal(validateCircularGrounds([{ ...link, reason: 'The step is circular.' }], {}, cl).length, 1);
    set(c, d);
    assert.equal(validateCircularGrounds([{ ...link, reason: D4_AS_WRITTEN }], {}, cl).length, 1);
    set(d, c);
    const silent = WHOLE.replace(/(ROWS GIVE:).*/, '$1 Luke 1:27 does not state it');
    assert.deepEqual(decisionsGroundedOnSilence({ links: [{ ...link, reason: silent }], answer_checks: [], collisions: [] } as Any), []);
    const ledger: Any = { links: [{ id: 'D2', side: 'DEFENDER' }, { id: 'C2', side: 'CHALLENGER' }], answer_checks: [], collisions: [] };
    const page = (id: string): string => findingRuleLines(findingSides([{ item_id: id, kind: 'link' }], ledger)).join('\n');
    assert.ok(page(`${x}2`).includes(own.grade.replaceAll('`reason`', '`words`')));
    assert.doesNotMatch(page(side === 'DEFENDER' ? 'C2' : 'D2'), /TAKES A FACT AS GIVEN/);
    assert.match(givenFactReport(), new RegExp(`^ A link of the ${side === 'DEFENDER' ? 'Defender' : 'Challenger'} is graded UNFOOTED_L4 as well`));
  });

  test(`GF-5 at Reconsideration the ground is shown by the words that take the fact, and falls only by words laid (${side})`, () => {
    set(d, c);
    const [p, q] = side === 'DEFENDER' ? ['CR', 'DR'] : ['DR', 'CR'];
    const TAKES = "David's flesh reached him through her, for she is of that house.";
    const rounds: Record<string, string> = {
      CR1: 'x', DR1: 'x', CR2: 'x', DR2: 'x', CR4: 'x', DR4: 'x',
      [`${p}3`]: `## LINK 2 (premise 2): SUPPORTED\n\n[L1] Luke 1:27: "of the house of David"\n[L3] Romans 1:3: "made of the seed of David"\n[L4] ${TAKES}`,
      [`${q}3`]: '## LINK 1 (premise 1): SUPPORTED\n\nI grant that she is of the house of David.',
    };
    const cl: Any = { defender_links: [{ id: 'D2', side: 'DEFENDER', num: 2, claim: 'a' }], challenger_links: [{ id: 'C2', side: 'CHALLENGER', num: 2, claim: 'b' }], pressed_verses: [], collisions: [] };
    const print = (judge: string, enforcer: string): Any => reconPrints(rounds, cl, [{ kind: 'link', item_id: `${x}2`, judge_grade: judge, enforcer_grade: enforcer } as Any])[0];
    assert.match(reconShownForms([print('STANDS', 'UNFOOTED_L4')]), /CIRCULAR STEP\|GIVEN FACT\|OWN WORDS.*NO LINK\|NO ROW"/);
    const given = { layer: 'GIVEN FACT', words: `[${p}3] "${TAKES}"`, link: 'NO ROW' };
    const ownWords = { layer: 'OWN WORDS', words: `"${TAKES}"` };
    const faults = (judge: string, enforcer: string, grade: string, shown: Any[]): string[] => reconShownFaults(print(judge, enforcer), grade, shown, rounds);
    assert.deepEqual(faults('STANDS', 'UNFOOTED_L4', 'UNFOOTED_L4', [given]), []);
    assert.match(faults('STANDS', 'UNFOOTED_L4', 'UNFOOTED_L4', [{ ...given, words: '"words of no one"' }])[0], /not quoted from the rounds of that side/);
    assert.match(faults('STANDS', 'UNFOOTED_L4', 'UNFOOTED_L4', [{ ...given, link: '' }])[0], /NO ROW is not written/);
    assert.match(faults('UNFOOTED_L4', 'STANDS', 'STANDS', [given, ownWords])[0], /STANDS is given, and no words laid/);
    assert.deepEqual(faults('UNFOOTED_L4', 'STANDS', 'STANDS', [{ ...given, link: `[${q}3] "I grant that she is of the house of David."` }, ownWords]), []);
    assert.deepEqual(faults('UNFOOTED_L4', 'STANDS', 'STANDS', [{ ...given, link: 'Luke 1:27 "of the house of David"' }, ownWords]), []);
    set('', '');
    assert.ok(faults('STANDS', 'UNFOOTED_L4', 'UNFOOTED_L4', [given]).length > 0);
    assert.doesNotMatch(reconShownForms([print('STANDS', 'UNFOOTED_L4')]), /GIVEN FACT/);
  });
}

test('GF-6 a link failed on ground (c) is not sent back with the other side\'s link; that link answers for its own fault (Walls 21624 B 3, 21646)', () => {
  const pt = (side: string, id: string, fault: string): Any => ({ side, point: 'WEAKEST', id, fault, round: side === 'DEFENDER' ? 'CR3' : 'DR3', line: 'a line', layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' } });
  const link = (id: string, side: string, status: string, reason = ''): Any => ({ id, side, status, reason, is_keystone: false });
  const kinds = (df: string, dl: Any, cf: string, cl: Any, sameTest = 'NO'): string[] => {
    const same_test = { weakens: sameTest, why: 'x' };
    const st = [{ ...pt('DEFENDER', 'D4', df), same_test }, { ...pt('CHALLENGER', 'C3', cf), same_test }];
    const led: Any = { links: [dl, cl], statement_answers: [], concede_answers: [] };
    const first = findStatementVsGradePartings(st, led, {}).map((q: Any) => q.item_id);
    const second = checkJudgeCodeViolations({ seat: 'sol', ledger: led, sealedStatement: st, rounds: {} } as Any).map((v: Any) => v.item_id).filter((i: Any) => /^(?:D4|C3|D4_vs_C3)$/.test(i));
    assert.deepEqual([...new Set(second)].sort(), [...first].sort(), 'the check of the sheet and the report on the judge agree');
    return first;
  };
  const [d, c] = [link('D4', 'DEFENDER', 'UNFOOTED_L4', WHOLE), link('C3', 'CHALLENGER', 'UNFOOTED_L4', WHOLE)];
  const spared = (l: Any): Any => ({ ...l, status: 'STANDS', reason: '' });
  set('true', 'true');
  // The case of 12-30: the fault is filed as CIRCULAR on both sides. The other link still owes the grade of its own charge, and nothing more.
  assert.deepEqual(kinds('CIRCULAR', d, 'CIRCULAR', spared(c)), ['C3']);
  assert.deepEqual(kinds('CIRCULAR', spared(d), 'CIRCULAR', c), ['D4']);
  assert.deepEqual(kinds('UNFOOTED', d, 'CIRCULAR', c), []);
  // The first paid sheet of 12-30: UNFOOTED on both sides, D4 failed on (c), and C3, an act, spared. C3 alone is asked for.
  assert.deepEqual(kinds('UNFOOTED', d, 'UNFOOTED', spared(c)), ['C3']);
  assert.deepEqual(kinds('UNFOOTED', spared(d), 'UNFOOTED', c), ['D4']);
  // A link failed on ground (a), and the same fault spared on the other side: two measures, as today.
  assert.ok(kinds('UNFOOTED', { ...d, reason: 'SHOWN: [L1]; NOT SHOWN: [L2], [L3]. None.' }, 'UNFOOTED', spared(c)).includes('D4_vs_C3'));
  assert.deepEqual(kinds('UNFOOTED', d, 'UNFOOTED', c), []);
  // Whatever the fault of the other link, where the same-fault test reads YES (Wall 21670), and while the failed link is out for its form.
  for (const reason of [WHOLE, WHOLE.replace(/ -- ROWS GIVE.*/, ''), D4_AS_WRITTEN]) {
    for (const f of ['NONE', 'OTHER', 'CHANGED']) {
      assert.ok(!kinds('UNFOOTED', { ...d, reason }, f, spared(c), 'YES').includes('D4_vs_C3'), `${f}: ${reason}`);
      assert.ok(!kinds(f, spared(d), 'UNFOOTED', { ...c, reason }, 'YES').includes('D4_vs_C3'), `${f}: ${reason}`);
    }
    assert.deepEqual(kinds('UNFOOTED', { ...d, reason }, 'NONE', spared(c), 'YES'), []);
    assert.deepEqual(kinds('UNFOOTED', { ...d, reason }, 'UNFOOTED', spared(c)), ['C3']);
  }
  for (const reason of ['SHOWN: [L1]; NOT SHOWN: [L2], [L3]. None.', 'A circular step.']) assert.ok(kinds('UNFOOTED', { ...d, reason }, 'NONE', spared(c), 'YES').includes('D4_vs_C3'), reason);
  assert.ok(kinds('UNFOOTED', { ...d, reason: D4_AS_WRITTEN, not_entered_no_layers: true }, 'NONE', spared(c), 'YES').includes('D4_vs_C3'));
  // With the setting off, as today.
  set('', '');
  assert.ok(kinds('UNFOOTED', { ...d, reason: D4_AS_WRITTEN }, 'NONE', spared(c), 'YES').includes('D4_vs_C3'));
  assert.ok(kinds('CIRCULAR', d, 'CIRCULAR', spared(c)).includes('D4_vs_C3'));
});

test('GF-7 the reader who judges the judge knows the ground, each seat by its own setting (Wall 21625 B 3)', () => {
  set('', '');
  const off = phase2P6AuditPrompt();
  for (const [, , own, other, d, c] of SEATS) {
    set(d, c);
    const page = phase2P6AuditPrompt();
    assert.equal(page.split(`\nGROUND ${own.grade}\n`).length, 2);
    assert.ok(!page.includes(other.grade));
    assert.equal(page.replace(`GROUND ${own.grade}\n`, '').replace(' a fact taken as given under ground (c),', '').replace(' Ground (c) is not that ground.', ''), off);
  }
});
