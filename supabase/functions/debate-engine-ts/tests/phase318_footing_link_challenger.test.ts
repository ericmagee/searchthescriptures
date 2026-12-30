/** THE CHALLENGER'S OWN RULE on ground (a) of "UNFOOTED_L4" (Walls 20916, 20921 B, 20968, 20969 A). Nothing of it reaches the Defender. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findingRuleLines, findingSides } from '../core/finding_rules.ts';
import { CHALLENGER_FOOTING_LINK_WORDS as W, challengerFootingLinkOn } from '../core/footing_link_challenger.ts';
import { footingsNotShown } from '../core/footing_shown.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';
import { isUndecidedPressesReturnDefect } from '../core/undecided_presses.ts';
import { deriveSeatOutcome, renderLedgerMarkdown, validateJudgeLedger } from '../core/verdict_ledger.ts';
import { buildCentralEnforcerMessages, buildFinalOversightMessages, buildReconsiderationUserPrompt, buildVerdictLedgerJudgeMessages } from '../prompts/panel_prompts.ts';

type Any = any;
/** Ground (c) has its own test, phase346. */
const set = (v: string): void => void Object.assign(process.env, { FOOTING_LINK_CHALLENGER_ENABLED: v, FOOTING_LINK_DEFENDER_ENABLED: '', GIVEN_FACT_DEFENDER_ENABLED: '', GIVEN_FACT_CHALLENGER_ENABLED: '' });
const EMPTY: Any = { links: [], pressed_verses: [], collisions: [] };
const text = (m: Any[]): string => m.map(z => z.content).join('\n');
const pages = (): string[] => [text(buildVerdictLedgerJudgeMessages({ rounds: {} } as Any, EMPTY)), text(buildCentralEnforcerMessages({}, EMPTY)), text(buildFinalOversightMessages({}, [], [])), buildReconsiderationUserPrompt([])];

test('FLC-1 each reader has its own words, once, beside the rule of Chapter 2, and none on a Defender link; off, every page is as before', () => {
  set('');
  const off = pages();
  set('true');
  const on = pages();
  [W.grade, W.grade, W.oversight, W.grade].forEach((w, i) => {
    assert.equal(on[i].split(w).length, 2, `page ${i}`);
    if (i < 3) assert.ok(on[i].includes(CHAPTER2_LAYER4_RULE_VERBATIM));
    assert.equal(on[i].split('\n').filter(z => !z.includes(w)).join('\n'), off[i]);
    assert.doesNotMatch(w, /Defender/i);
  });
  assert.equal(challengerFootingLinkOn({ FOOTING_LINK_DEFENDER_ENABLED: 'true' }), false);
});

test('FLC-2 the sentences of Chapter 2 and the two agreed by the team stand word for word', () => {
  // One sentence frees the two lists and the quotes from the limit on `reason` (Wall 21034 C).
  assert.ok(W.grade.endsWith(' The 160 characters for `reason` do not count the two lists and these quotes.'));
  const chapter2 = CHAPTER2_LAYER4_RULE_VERBATIM.split(" It is the reader's opinion")[0];
  for (const w of [W.grade, W.oversight]) for (const q of [chapter2, 'That the lower layers do not establish the inference is never the reason, for Layer 4 is inference.', 'The reason is that the link from a named layer to the inference is not shown.']) assert.ok(w.includes(q), q);
});

const LAYERS = { l1: 'Matthew 1:16 "of whom was born Jesus"', l2: 'G1080 gennao', l3: 'Luke 1:35 "shall be born of thee"', l4: 'z', links: 'l1: a; l2: b' };
const GOOD = 'SHOWN: [L1]; NOT SHOWN: [L2], [L3]. There is no sentence that joins them.';
/** Four links a side; links 1 and 2 of both seats are unfooted for `reason`. */
const sheet = (reason: string): Any => ({
  links: ['D', 'C'].flatMap(x => [1, 2, 3, 4].map(n => ({ id: `${x}${n}`, side: x === 'D' ? 'DEFENDER' : 'CHALLENGER', status: n < 3 ? 'UNFOOTED_L4' : 'STANDS', is_keystone: n === 4, layers: LAYERS, ...(n < 3 ? { reason } : {}) }))),
  collisions: [], answer_checks: [], concede_answers: [],
});
const unfooted = (d: Any): number[] => [d.chal_breakdown.unfooted, d.def_breakdown.unfooted];

test('FLC-3 a Challenger link falls only where the reason shows the ground; the Defender is counted as before', () => {
  set('true');
  const cases: Array<[string, number]> = [
    [GOOD, 2], ['SHOWN: none; NOT SHOWN: L1, L2, L3. There is none.', 2], ['**SHOWN:** Layer 1; **NOT SHOWN:** Layer 2. "words"', 2],
    ['SHOWN: [L1], [L3]; NOT SHOWN: [L2]. There is none.', 0], ['The quoted rows do not establish the inference.', 0], ['', 0],
    ['CIRCULAR: "words of the side" takes the matter in dispute as given.', 2], ['SHOWN: [L1], [L3]; NOT SHOWN: none. The step is not circular.', 0],
  ];
  for (const [reason, n] of cases) {
    assert.deepEqual(unfooted(deriveSeatOutcome(sheet(reason), { footing_links_shown: true })), [n, 2], reason);
    assert.deepEqual(unfooted(deriveSeatOutcome(sheet(reason), {})), [2, 2], reason);
  }
});

test('FLC-4 the grade is asked for once, by the Challenger\'s own line, and the sheet says that it fails no link', () => {
  set('true');
  const asked = (reason: string): Any[] => validateJudgeLedger(sheet(reason), {}).defects.filter((d: Any) => d.code === 'FOOTING_NOT_SHOWN_RETURN');
  assert.deepEqual(asked(GOOD), []);
  const two = asked('SHOWN: [L1], [L3]; NOT SHOWN: [L2]. There is none.');
  assert.deepEqual(two.map(d => d.item_id), ['C1', 'C2']);
  assert.equal(two[0].send_line, 'LINK C1 of the Challenger is graded "UNFOOTED_L4" on ground (a), and `reason` names L1 and L3 under SHOWN, so the link is footed by that rule. Give this link once more, whole, with both lists, or grade it again by the rule of Chapter 2, with its layers. This return asks for no particular grade.');
  assert.ok(two.every(isUndecidedPressesReturnDefect));
  const s = sheet('The rows do not establish it.');
  const page = renderLedgerMarkdown('sol', s, deriveSeatOutcome(s, { footing_links_shown: true }) as Any);
  assert.match(page, /CHALLENGER C1[^\n]*UNFOOTED_L4 \[FOOTING FAULT NOT SHOWN: it fails no link\]/);
  assert.doesNotMatch(page, /DEFENDER D1[^\n]*FOOTING FAULT/);
  assert.match(page, /fail no link, ground not shown: CHALLENGER 2\n/);
  set('');
  assert.deepEqual(asked('The rows do not establish it.'), []);
});

test('FLC-5 the page that returns a finding on a Challenger link holds the rule; on a Defender link it does not', () => {
  const ledger: Any = { links: [{ id: 'D2', side: 'DEFENDER' }, { id: 'C2', side: 'CHALLENGER' }], answer_checks: [], collisions: [] };
  const page = (item_id: string): string => findingRuleLines(findingSides([{ item_id, kind: 'link' }], ledger)).join('\n');
  set('true');
  assert.equal(page('C2'), W.grade.replaceAll('`reason`', '`words`')); // the name of the field on that page
  assert.equal(page('D2'), '');
  set('');
  assert.equal(page('C2'), '');
});

test('FLC-6 every form of naming the layers is read alike, and a verse is no layer', () => {
  set('true');
  const side = 'CHALLENGER', id = 'C2';
  const lacks = (shown: string): string => footingsNotShown([{ id, side, status: 'UNFOOTED_L4', reason: `SHOWN: ${shown}; NOT SHOWN: the rest.` } as Any], side)[0]?.lacks ?? '';
  for (const two of ['Layers 1 and 3', 'Layer 1 and 3', 'L1, 3', '[L1], [L3]', '[L1] and [L3]', 'L1 & L3', 'Layer 1, Layer 3', 'L1 (Luke 1:35) and L3 (1 John 3:9)', 'Layers [1] and [3]']) assert.match(lacks(two), /names L1 and L3 under SHOWN/, two);
  for (const all of ['Layers 1, 2, 3', 'Layers 1, 2 and 3', 'Layers 1 to 3', 'L1-L3', '[L1] through [L3]', 'L1/L2/L3']) assert.match(lacks(all), /names L1 and L2 and L3 under SHOWN/, all);
  for (const fewer of ['none', 'L1', '[L2]', 'Layer 3', 'Layer 1 (Luke 1:3)', 'L1 (Matthew 1:16, Luke 2:7)', '[L1] Luke 2:3', '[L1], 2 Samuel 7:12', 'L3, 1 John 3:9', 'none of the 3 layers']) assert.equal(lacks(fewer), '', fewer);
});
