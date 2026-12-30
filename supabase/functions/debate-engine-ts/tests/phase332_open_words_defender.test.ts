/** THE DEFENDER'S OWN RULE on the words of an "UNDERDETERMINED" (Walls 21317, 21321 B, 21322, 21325, 21326). Nothing of it reaches the Challenger. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withStatementOf } from '../core/decision_statements.ts';
import { DEFENDER_OPEN_WORDS as WORDS, defenderOpenWordsOn } from '../core/open_words_defender.ts';
import { sixWordsStand } from '../core/open_words.ts';
import { buildCentralEnforcerUndecidedReturnPrompt, findUndecidedPressesEnforcerReturns, findUndecidedPressesJudgeDefects, isOpenCaseReturnDefect, isUndecidedPressesReturnDefect, mergeCentralEnforcerUndecidedReturn } from '../core/undecided_presses.ts';
import { pressStandsAsCast } from '../core/verdict_ledger.ts';
import { buildCentralEnforcerMessages, buildFinalOversightMessages, buildPhase2JudgeCall2UserPrompt, buildReconsiderationUserPrompt, buildVerdictLedgerJudgeMessages } from '../prompts/panel_prompts.ts';

type Any = any;
const OWN = 'OPEN_WORDS_DEFENDER_ENABLED', OTHER = 'OPEN_WORDS_CHALLENGER_ENABLED';
const BASE = ['UNDECIDED_PRESSES_FINAL_ENABLED', 'MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED', 'MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED', 'MISSED_PRESS_WORDS_DEFENDER_ENABLED', 'MISSED_PRESS_WORDS_CHALLENGER_ENABLED'];
const AWAY = ['JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED', 'JUDGES_NEW_SIGNED_WORDS_ENABLED', 'BREAK_RULE_SIGNED_WORDS_ENABLED', 'MISS_GROUND_DEFENDER_ENABLED', 'MISS_GROUND_CHALLENGER_ENABLED'];
function on<T>(names: string[], f: () => T): T {
  const all = [OWN, OTHER, ...BASE, ...AWAY];
  const was = all.map(n => process.env[n]);
  all.forEach(n => (BASE.includes(n) || names.includes(n) ? (process.env[n] = 'true') : delete process.env[n]));
  try { return f(); } finally { all.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i]))); }
}

const STEP = '"Of the Holy Ghost" marks the child\'s covenant origin in the Spirit and leaves Joseph as the begetter of his flesh to stand.';
const PRESS = 'The angel names the source of what is conceived in her, and that source is the Holy Ghost alone.';
const ROUNDS = { CR1: `D4: ${STEP}`, CR2: 'x', CR3: 'As Matthew 1:20 and Luke 1:35 and John 3:6 with Galatians 4:29 say.', CR4: '', DR1: 'y', DR2: `MEANS: ${PRESS}`, DR3: '', DR4: '' };
const CHECKLIST: Any = {
  defender_links: [{ id: 'D4', side: 'DEFENDER', num: 4, claim: STEP }], challenger_links: [{ id: 'C4', side: 'CHALLENGER', num: 4, claim: 'z' }], links: [],
  pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', target_link: 'D4' }, { id: 'V2', side: 'CHALLENGER', verse: 'Matthew 1:20', target_link: 'C4' }],
  collisions: [{ id: 'P1', target_side: 'DEFENDER', def_link: 'D4', chal_link: null, verse: 'Matthew 1:20' }, { id: 'P2', target_side: 'CHALLENGER', def_link: null, chal_link: 'C4', verse: 'Matthew 1:20' }],
};
const LAYERS = { l1: 'Matthew 1:20 "of the Holy Ghost"', l2: 'G1537 ek', l3: 'Luke 1:35', links: { l1: 'a', l2: 'b', l3: 'c' }, l4: 'z' };
const sheet = (reason: string, open_words?: string, id = 'P1', layers: Any = LAYERS, check = 'MEETS'): Any => ({
  links: [], answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: check, layers: LAYERS }, { id: 'V2', side: 'CHALLENGER', verse: 'Matthew 1:20', grade: check, layers: LAYERS }],
  collisions: [{ ...CHECKLIST.collisions.find((c: Any) => c.id === id), grade: 'UNDERDETERMINED', reason, layers: { ...layers, ...(open_words ? { open_words } : {}) } }],
});
const judge = (s: Any, rounds: Any = ROUNDS): Any[] => findUndecidedPressesJudgeDefects(s, CHECKLIST, false, rounds);
const central = (s: Any): Any[] => findUndecidedPressesEnforcerReturns([...s.answer_checks.map((a: Any) => ({ ...a, kind: 'answer_check' })), ...s.collisions.map((c: Any) => ({ ...c, kind: 'collision' }))], CHECKLIST, false, ROUNDS);
const both = (s: Any): number[] => [judge(s).length, central(s).length];
const text = (m: Any[]): string => m.map(z => z.content).join('\n');
const FIELD = '"open_words":"... on UNDERDETERMINED",';
const EMPTY: Any = { links: [], pressed_verses: [], collisions: [] };

test('OWD-1 the words stand once on the page of a judge and of the Central Enforcer, and on no other; off, every page is as before', () => {
  const pages = () => [text(buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, EMPTY)), text(buildCentralEnforcerMessages({}, EMPTY)), text(buildFinalOversightMessages({}, [], [])), buildReconsiderationUserPrompt([], true)];
  const off = on([], pages), now = on([OWN], pages);
  [2, 2, 1, 1].forEach((n, i) => {
    assert.equal(now[i].split(WORDS).length, n, `page ${i}`);
    assert.equal(now[i].split('\n').filter(z => !z.includes(WORDS)).join('\n').replace(FIELD, ''), off[i]);
  });
  assert.equal(on([OTHER], () => defenderOpenWordsOn()), false);
  assert.equal(defenderOpenWordsOn({ [OWN]: 'true' }), false, 'it needs the words that name the cases');
});

test('OWD-2 the ground of 12-29, 17:31 CST: words that the side never wrote go back once, from a judge and from the Central Enforcer, and no grade is named', () => {
  on([OWN], () => {
    const s = sheet("OPEN: (a) D4's covenant-only reading meets a textual tension: Matthew makes the origin clause describe what is conceived in her.");
    const [d] = judge(s), [c] = central(s);
    assert.equal(d.code, 'OPEN_WORDS_RETURN');
    assert.equal(d.send_line, c.line);
    assert.match(c.line, /^COLLISION P1, on a Defender link, .* from the rounds of the Defender\. .*the step of the Defender link.* This return asks for no particular grade\.$/);
    assert.doesNotMatch(c.line, /STANDS|BROKEN/);
    const page = buildCentralEnforcerUndecidedReturnPrompt([c], false);
    assert.match(page, /"layers":\{"open_words":"/);
    assert.equal(s.collisions[0].grade, 'UNDERDETERMINED');
  });
});

test('OWD-3 six words of the step under (a), of the press under (b), in `open_words` or in `reason`, are enough', () => {
  on([OWN], () => {
    const a = 'leaves Joseph as the begetter of his flesh to stand', b = 'that source is the Holy Ghost alone';
    for (const s of [sheet('OPEN: (a) the step', a), sheet(`OPEN: (a) the rows conflict with "${a}"`), sheet('OPEN: (b) unmet', b, 'P1', LAYERS, 'MISSES'), sheet('OPEN: (a) the step', `**${a.toUpperCase()}**`)]) assert.deepEqual(both(s), [0, 0]);
  });
});

test('OWD-4 the words of the other side do not serve: the press under (a), the step under (b)', () => {
  on([OWN], () => {
    const a = 'leaves Joseph as the begetter of his flesh to stand', b = 'that source is the Holy Ghost alone';
    for (const s of [sheet('OPEN: (a) the step', b), sheet('OPEN: (b) unmet', a, 'P1', LAYERS, 'MISSES'), sheet('OPEN: (a) the step', 'leaves Joseph as the begetter'), sheet('OPEN: (a) the step', 'leaves Joseph ... his flesh to stand')]) assert.deepEqual(both(s), [1, 1]);
    assert.match(judge(sheet('OPEN: (b) unmet', a, 'P1', LAYERS, 'MISSES'))[0].send_line, /from the rounds of the side that pressed\. .*the part of the press left unmet/);
  });
});

test('OWD-5 a run of verse references does not count, and words beside a reference do', () => {
  const r = [ROUNDS.CR3];
  assert.equal(sixWordsStand('Matthew 1:20 and Luke 1:35 and John 3:6 with Galatians 4:29', r), false);
  assert.equal(sixWordsStand('As Matthew 1:20 and Luke 1', r), false);
  assert.equal(sixWordsStand('the seed of David in 2 Samuel 7:12 stands', ['He says the seed of David in 2 Samuel 7:12 stands.']), true);
  for (const x of ['', null, undefined, 'one two three four five']) assert.equal(sixWordsStand(x, r), false);
});

test('OWD-6 one return for one press: what is asked of it already keeps its place, and the words are asked for beside it', () => {
  on([OWN], () => {
    for (const s of [sheet('OPEN: (a) the step', undefined, 'P1', { l4: 'z' }), sheet('OPEN: the step', undefined), sheet('Both readings remain.', undefined)]) {
      const d = judge(s), c = central(s);
      assert.deepEqual([d.length, c.length], [1, 1]);
      assert.notEqual(d[0].code, 'OPEN_WORDS_RETURN');
      assert.match(d[0].send_line, /This return asks for no particular grade\. COLLISION P1, on a Defender link, is graded "UNDERDETERMINED"/);
      assert.equal(d[0].reason, d[0].send_line);
      assert.equal(c[0].line, d[0].send_line);
    }
  });
});

test('OWD-7 nothing goes back for a Challenger link, for another grade, for a press of no known side, without rounds, or with the setting off', () => {
  const bad = 'OPEN: (a) the step';
  on([OWN], () => {
    assert.deepEqual(both(sheet(bad, undefined, 'P2')), [0, 0]);
    const other = sheet(bad); other.collisions[0].grade = 'STANDS';
    assert.deepEqual(both(other), [0, 0]);
    assert.deepEqual(judge(sheet(bad), null), []);
    assert.deepEqual(findUndecidedPressesJudgeDefects({ ...sheet(bad), collisions: [{ id: 'P9', verse: 'x', grade: 'UNDERDETERMINED', reason: bad, layers: LAYERS }] } as Any, CHECKLIST, false, ROUNDS), []);
  });
  on([OTHER], () => assert.deepEqual(both(sheet(bad)), [0, 0]));
  on([], () => {
    assert.deepEqual(both(sheet(bad)), [0, 0]);
    assert.doesNotMatch(buildCentralEnforcerUndecidedReturnPrompt([{ id: 'P1', verse: 'x', caseKind: 'b', line: 'l' }], false), /open_words/);
  });
});

test('OWD-8 the return refuses no change of a grade, and an answer that stays as it was keeps its grade', () => {
  const d: Any = { item_id: 'P1', code: 'OPEN_WORDS_RETURN', reason: 'x' };
  assert.equal(isUndecidedPressesReturnDefect(d) && isOpenCaseReturnDefect(d), true);
  assert.equal(pressStandsAsCast(d, sheet('a'), sheet('a'), [{ idKey: 'P1' }]), true);
  const items = [{ id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', reason: 'OPEN: (a) x', layers: LAYERS }];
  const again = mergeCentralEnforcerUndecidedReturn(items, { items: [{ id: 'P1', grade: 'UNDERDETERMINED', reason: 'OPEN: (a) x', layers: { ...LAYERS, open_words: 'w' } }] }, ['P1']).items as Any[];
  assert.deepEqual([again[0].grade, again[0].layers.open_words], ['UNDERDETERMINED', 'w']);
  assert.equal((mergeCentralEnforcerUndecidedReturn(items, null, ['P1']).items as Any[])[0].grade, 'UNDERDETERMINED');
});

test('OWD-9 the words go with the layers of an "UNDERDETERMINED" alone, and the judge reads them beside the grade of the Central Enforcer', () => {
  on([OWN], () => {
    const it = { layers: { ...LAYERS, open_words: 'the words' } };
    assert.equal((withStatementOf({ l1: 'a' } as Any, it, { grade: 'UNDERDETERMINED' }) as Any).open_words, 'the words');
    assert.equal((withStatementOf({ l1: 'a' } as Any, it, { grade: 'STANDS' }) as Any).open_words, undefined);
    const diff = (layers: Any): Any => [{ item_id: 'P1', kind: 'collision', judge_grade: 'STANDS', enforcer_grade: 'UNDERDETERMINED', ref: { id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', layers, reason: 'OPEN: (a) x' } }];
    assert.match(buildReconsiderationUserPrompt(diff(it.layers), false), /\n {3}ENFORCER WORDS LEFT OPEN: "the words"\n {3}ENFORCER REASON: OPEN: \(a\) x/);
    assert.doesNotMatch(buildReconsiderationUserPrompt(diff(LAYERS), false), /WORDS LEFT OPEN/);
    // A ground that is kept back from every judge keeps its words back too.
    assert.doesNotMatch(buildReconsiderationUserPrompt(diff(it.layers).map((d: Any) => ({ ...d, ground_kept_back: true })), false), /WORDS LEFT OPEN|OPEN: \(a\) x/);
  });
  on([], () => assert.equal((withStatementOf({ l1: 'a' } as Any, { layers: { open_words: 'w' } }, { grade: 'UNDERDETERMINED' }) as Any).open_words, undefined));
});

test('OWD-10 the form of the first asking shows the field once, in the layers of the undecided collision, to a judge and to the Central Enforcer', () => {
  const RULES = ['JUDGES_LAYERS_RULE_ENABLED', 'DECISION_STATEMENTS_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED'];
  const was = RULES.map(n => process.env[n]);
  RULES.forEach(n => (process.env[n] = 'true'));
  try {
    const pages = () => [text(buildVerdictLedgerJudgeMessages({ rounds: {}, judgesLayersRuleEnabled: true } as Any, EMPTY)), text(buildCentralEnforcerMessages({}, EMPTY)), buildPhase2JudgeCall2UserPrompt([], { judgesLayersRuleEnabled: true } as Any)];
    const off = on([], pages), now = on([OWN], pages);
    now.forEach((page, i) => {
      assert.equal(page.split(FIELD).length, 2, `page ${i}`);
      assert.equal(off[i].includes('open_words'), false);
      const at = page.indexOf(FIELD), item = page.slice(page.lastIndexOf('{"id":"P', at));
      assert.match(item, /^\{"id":"P1",[^\n]*?"layers":\{"open_words"/);
      assert.match(item.split(/\{"id":"|\]/)[1] ?? '', /UNDERDETERMINED/);
    });
  } finally { RULES.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i]))); }
});
