/**
 * The judges' new signed words: one finding, one grade, and an UNPROVEN side cannot win (order of Wall 19335).
 * The three texts are the operator's page word for word, and W4's list. No model is called; each case stands on both sides.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evaluateOption1ChainSurvival } from '../core/contracts.ts';
import { openGradeLacks, openLinkCauseLines, partsMissingLines } from '../core/open_grade_parts.ts';
import { LINK_WORDS_RULE } from '../core/link_words.ts';
import { RECON_SHOWN_WORDS, reconShownFaults, reconShownForms } from '../core/recon_shown.ts';
import { startSheetParts } from '../core/sheet_parts.ts';
import { COMMITMENT_13, GRADES_LEFT_OPEN, judgesNewSignedWordsEnabled, noFailedLink, reconStepWords } from '../core/signed_words.ts';
import { deriveSeatOutcome, renderLedgerMarkdown, stampUnresolvedWeighFirstLacks, validateJudgeLedger } from '../core/verdict_ledger.ts';
import { stagePreChecks } from '../orchestrator/stages_intake.ts';
import { runWaveBjStep2RetryInFreshStep } from '../orchestrator/stages_panel.ts';
import {
  buildCentralEnforcerMessages, buildFinalOversightMessages, buildPanelPosturePrompt, buildPhase2OversightFindingPrompt, buildReconsiderationUserPrompt, buildSheetPartUserPrompt, buildUnfinishedSheetUserPrompt,
  buildVerdictLedgerJudgeMessages, buildVerdictLedgerRetryUserPrompt, JUDGE_ENFORCER_JAGR, POSTURE_PART2, PANEL_POSTURE_PROMPT,
} from '../prompts/panel_prompts.ts';

const NAMES = ['JUDGES_NEW_SIGNED_WORDS_ENABLED', 'BREAK_RULE_SIGNED_WORDS_ENABLED', 'JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED'];
function withEnv<T>(set: Record<string, string>, fn: () => T): T {
  const was = NAMES.map(n => process.env[n]);
  NAMES.forEach(n => (set[n] === undefined ? delete process.env[n] : (process.env[n] = set[n])));
  try { return fn(); } finally { NAMES.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i]))); }
}
const on = <T>(fn: () => T): T => withEnv({ [NAMES[0]]: 'true' }, fn);
const off = <T>(fn: () => T): T => withEnv({}, fn);

/** Commitments 7, 8 and 17 as the operator read them. */
const NEW = [
  "At each collision point I decide which link the pressed verses agree with. I read the meaning each side showed for each verse pressed there, set both links against those verses, and rule: a link that cannot agree with a pressed verse's meaning fails (Commitment 3); a link that agrees with the meaning of every verse pressed there STANDS, also where the other side's link agrees with it: such a press has shown no fault in the link. I then name the meaning I ruled for each of those verses and quote the link's own words that agree with it. Where the sides show different meanings for one verse, I rule which shown meaning the verse's own layers support (its words, the lexicon line quoted whole, its cross-references), and I quote them; a meaning shown by cutting a lexicon line fails. Whether a link cannot agree is settled by two questions, in this order, under the meaning I rule for the verse. First: does the verse speak of the one the link speaks about, and of the act or the state that the link affirms or denies of that one? A link or a verse that says no, every or only, or that gives a rule or a kind, speaks about each one that its words take in or shut out. A link that names one doer of an act is met by a verse that names another doer only where one alone can have done that act, or where the link or the verse shuts the other out. If the verse does not speak of that, it cannot break the link: the collision reads STANDS. Second, if it does: can the link and that meaning both be true? What the verse's own words and their laid grammar state, or another laid row states, a limit or an event among them, counts as it stands. A limit, a qualifier or a further event that no laid row states counts only where a side laid it in the debate as an inference that stands on at least two of the lower layers, shown, with the link from each to the inference, and those layers support it. I supply none myself (Commitment 2). If both can be true, the link agrees. If they cannot, or can only by something that does not count, it cannot agree. Wherever the collision reads STANDS, I ask also whether the link has lost a verse it stood on. In every case I quote the link's words, and the verse's words that carry the meaning. A weak answer by itself is no ground for a break. Where the verse's layers support two meanings alike, I ask both questions under each. A collision is UNDERDETERMINED only when the two shown meanings differ, the verse's own layers support each of them alike, and the pressed link agrees with one and, under the other, either cannot agree or loses the footing it showed at that verse. I then quote the words of the pressed verse that support each meaning, and I name the lower layer that is missing for a decision. Where the meaning I rule leaves the link unbroken but takes away a verse it stood on, that verse no longer counts for its [L4]. A block that loses its [L1] verse loses its [L2] and its [L3] with it, for there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2. I then count every lower layer the link still has in the record, not only those at this verse; several [L3] verses are one lower layer. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference; a link left with fewer is UNFOOTED_L4, whether it affirms or denies. The collision itself then reads STANDS: the verse does not break the link, it only no longer carries it. While the layers support the two meanings alike, the verse still counts and the collision stays open. A LINK BROKEN (Defender or Challenger) must meet each step of the answer laid at that point. A break that leaves a laid step unmet is not finished: I weigh that step, and then I grade the collision. Explicit [L1]-[L3] Scripture overrides an unproven [L4] inference: I never grade UNDERDETERMINED when one side's link relies on an unstated fact or lineage contradicted by an explicit [L1]-[L3] rule laid in the record. In my LINK TALLY, each contested point P1..Pn strictly records my own collision grade for that point (DEFENDER LINK BROKEN tallies CHALLENGER, CHALLENGER LINK BROKEN tallies DEFENDER, and UNDERDETERMINED or STANDS tallies SPLIT, with no second award on open collisions). ANSWER CHECK counts are recorded for visibility only and do not mechanically decide a point. That a side answered is not a ground; an answer is weighed for whether it shows the fit, not counted because it was given. My rulings show two lower layers, as Commitment 2 requires. My count of premises follows from these rulings and does not replace them.",
  "How the case is judged. To win, the challenger must break the defender's chain, the linked argument the defender builds for the topic, and keep its own chain unbroken, with no link of it left open. Defeating one isolated verse or term does not break the chain. A link fails in one of two ways: the other side shows that it cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and its own side shows no fit (Commitment 3); or its own side concedes it or leaves it without footing. Each narrowing after the second counts as one failed link. A chain breaks when its keystone is broken or conceded, or when two of its links fail, the defender's and the challenger's alike. When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING not COLLAPSED [no more than one failed link], and no EXCLUSIVITY UNMET), the defender's unbroken chain stands under this chain-breaking burden, and it wins when no link of it is left open; and LINK TALLY across P1..Pn records the collision-grade tally on the locked record. A chain that is not broken is not by that alone proven. The pressed link is left open when the press on it is proven and I grade the collision UNDERDETERMINED. A side that is not COLLAPSED and has a link left open is UNPROVEN. An UNPROVEN side cannot win, the defender and the challenger alike. Where neither side can win, the result is UNDERDETERMINED. I grade each collision by its verses and their layers, never to give a win or to take one away.",
  "At the verdict I set the two whole positions side by side, read each with all its witnesses together, and name the one that holds; my grades and LINK TALLY FINAL line agree with it. A side that is UNPROVEN is not named as the one that holds. Where neither side is proven, I say so.",
];
/** What no page of a judge or an enforcer may still say. */
const OLD = [
  'a link that agrees with all of them stands.', "both links agree with every pressed verse's meaning", 'is UNDERDETERMINED at most', 'makes the collision UNDERDETERMINED at most',
  'A chain breaks in one of two ways', '0 DEFENDER LINK BROKEN collisions', 'WHICH HOLDS line is my deciding vote', "naming that seat's deciding vote",
  'when both readings remain open on the quoted text', 'mere non-statement', 'Ruling 185 symmetric matrix',
];
const link = (side: string, id: string, num: number) => ({ id, side, num, claim: 'x', is_keystone: num === 1 });
const CHECKLIST: any = {
  defender_links: [1, 2, 3].map(n => link('DEFENDER', `D${n}`, n)),
  challenger_links: [1, 2, 3].map(n => link('CHALLENGER', `C${n}`, n)),
  pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', means: 'He was not yet her husband.', target_link: 'D2' }, { id: 'V2', side: 'CHALLENGER', verse: 'Acts 2:30', means: 'The seed is of the loins.', target_link: 'C2' }],
  collisions: [
    { id: 'P1', target_side: 'DEFENDER', def_link: 'D2', chal_link: 'C2', premise: 2, verse: 'Matthew 1:18', verses: ['Matthew 1:18'] },
    { id: 'P2', target_side: 'CHALLENGER', def_link: 'D2', chal_link: 'C2', premise: 2, verse: 'Acts 2:30', verses: ['Acts 2:30'] },
  ],
};
const ROUNDS = {
  CR1: 'D1: a\nD2: b\nD3: c', DR1: 'C1: a\nC2: b\nC3: c', CR2: 'c', DR2: 'd',
  CR3: '## LINK 2\n\n[L1] Matthew 1:18 "before they came together"\n[L4] The espousal stood.', DR3: '## LINK 2\n\n[L1] Acts 2:30 "of the fruit of his loins"\n[L4] The oath is of the throne.', CR4: 'g', DR4: 'h',
};
const text = (m: Array<{ content: string }>) => m.map(x => x.content).join('\n');
const pages: Record<string, () => string> = {
  posture: () => buildPanelPosturePrompt(),
  judge: () => text(buildVerdictLedgerJudgeMessages({ topic: 'T', rounds: ROUNDS } as any, CHECKLIST)),
  enforcer: () => text(buildCentralEnforcerMessages(ROUNDS, CHECKLIST)),
  oversight: () => text(buildFinalOversightMessages(ROUNDS, [], ['sol'])),
};
const count = (t: string, w: string) => t.split(w).length - 1;

test('NS-1: the agreement holds the changed commitments word for word, once each; off it is the text of today', () => {
  assert.equal(off(() => buildPanelPosturePrompt()), PANEL_POSTURE_PROMPT);
  assert.equal(NEW.filter(words => on(() => buildPanelPosturePrompt()).includes(words)).length, 3);
  const [today, page] = [off, on].map(at => at(() => buildPanelPosturePrompt(true, true, true, true)));
  for (const words of NEW) assert.equal(count(page, words), 1, words.slice(0, 40));
  for (const words of OLD) assert.equal(count(page, words), 0, words);
  // Every other commitment stands as it was signed.
  const parts = (t: string) => t.slice(t.indexOf('### Commitment 1. ')).split(/(?=### Commitment \d+\. )/);
  const [was, is] = [parts(today), parts(page)];
  assert.equal(was.length, is.length);
  assert.deepEqual(was.flatMap((c, i) => (c === is[i] ? [] : [c.match(/Commitment (\d+)/)![1]])), ['7', '8', '13', '17']);
});

test('NS-2: no page of a judge, of the Central Enforcer or of Final Oversight says the old rule; each says the new one at its place', () => {
  for (const [name, page] of Object.entries(pages)) {
    const now = on(page);
    for (const words of OLD) assert.equal(count(now, words), 0, `${name}: ${words}`);
    if (name !== 'posture') {
      assert.equal(count(now, 'COLLISIONS are graded by Commitment 7. The pressed link "STANDS" when it agrees'), count(off(page), 'actually contradict or exclude the link -- never merely'), name);
      assert.ok(count(now, 'a block that loses its [L1] verse loses its [L2] and its [L3] with it. Count every lower layer') >= 1, name);
      assert.ok(!/[^.!?"'] A verse that the meaning you ruled/.test(now), `${name}: the sentence before ends with a stop`);
    }
  }
  const quotes = 'field length MAX is 160 char. On a collision, `reason` names the pressed verse and the answering verse by book, chapter and verse. On an `UNDERDETERMINED` collision `reason` quotes the words of the pressed verse that support each meaning and names the missing layer. The quotes stand whole; the rest of `reason` has its 160 characters.';
  const length = 'On these items, outside any quotes required below, `reason` field length MAX is 160 char.';
  const ruled = Object.entries(pages).filter(([, page]) => off(page).includes(' REASON RULE: every `UNDERDETERMINED` collision'));
  assert.ok(ruled.length > 0);
  for (const [name, page] of ruled) assert.deepEqual([count(on(page), quotes), count(on(page), length), count(on(page), 'On these items `reason` field length'), count(off(page), length)], [1, 1, 0, 0], name);
  assert.equal(count(on(pages.oversight), 'that rests on silence alone, or whose layers do not show'), 1);
});

test('NS-2b: an enforcer, who signs its own agreement, is shown every commitment that its rule names, as the judges signed it', () => {
  const signed = on(() => buildPanelPosturePrompt(true, true, true, true));
  const commitment = (n: number) => signed.slice(signed.indexOf(`### Commitment ${n}. `), signed.indexOf(`### Commitment ${n + 1}. `)).trim();
  const shown = `COMMITMENTS 2, 3 AND 7 OF THE JUDGES' AGREEMENT, as the judges signed them:\n${[2, 3, 7].map(commitment).join('\n')}\nFROM COMMITMENT 13, the proof of an adverse grade, as the judges signed it:\n${COMMITMENT_13[1]}\n`;
  assert.ok(commitment(13).includes(COMMITMENT_13[1]));
  for (const page of [pages.enforcer, pages.oversight]) {
    const now = on(page);
    assert.equal(count(now, shown), 1);
    assert.ok(now.indexOf('COLLISIONS are graded by Commitment 7') < now.indexOf(shown));
    assert.equal(count(off(page), "OF THE JUDGES' AGREEMENT, as the judges signed them"), 0);
  }
  // What is shown names no commitment that is not shown.
  for (const [, n] of shown.matchAll(/Commitment (\d+)/g)) assert.ok(['2', '3', '7'].includes(n), `Commitment ${n} is named and not shown`);
});

test('NS-3: the page of Reconsideration and its alarm', () => {
  const page = () => buildReconsiderationUserPrompt([], true);
  assert.equal(count(on(page), 'never to give a win or to take one away.'), 1);
  assert.equal(count(off(page), 'The alarm is no ground for a grade'), 0);
});

test('NS-4: the new words never run beside the older break rule or Weigh First, and never pass over a place', () => {
  for (const other of NAMES.slice(1)) assert.throws(() => withEnv({ [NAMES[0]]: 'true', [other]: 'true' }, () => judgesNewSignedWordsEnabled()), new RegExp(other));
  assert.equal(off(() => judgesNewSignedWordsEnabled()), false);
  assert.ok(JUDGE_ENFORCER_JAGR.length > 0 && POSTURE_PART2.length > 0);
});

const LAYERS = { l1: 'Acts 2:30 "of the fruit of his loins"', l2: 'osphys, G3751, the loin', l3: 'Romans 1:3 "of the seed of David"', links: { l1: 'It names the loins.', l2: 'It is of the body.', l3: 'It says the same.' }, l4: 'The rows lead there.' };
type Mark = 'STANDS' | 'CONCEDED' | 'OPEN';
/** The sheet of one judge: a mark for each link of each side; an open link has a press that is proven and a collision left open. */
function sheet(def: Mark[], chal: Mark[]) {
  const cl = JSON.parse(JSON.stringify(CHECKLIST));
  cl.pressed_verses = [];
  cl.collisions = [];
  const ledger: any = { links: [], answer_checks: [], collisions: [] };
  for (const [side, marks, p] of [['DEFENDER', def, 'D'], ['CHALLENGER', chal, 'C']] as const)
    marks.forEach((m, i) => {
      const id = `${p}${i + 1}`;
      ledger.links.push({ id, side, is_keystone: i === 0, status: m === 'CONCEDED' ? 'CONCEDED' : 'STANDS', reason: 'r', layers: LAYERS });
      if (m !== 'OPEN') return;
      const n = cl.collisions.length + 1;
      cl.collisions.push({ id: `P${n}`, target_side: side, def_link: p === 'D' ? id : null, chal_link: p === 'C' ? id : null, premise: 1, verse: 'Acts 2:30', verses: ['Acts 2:30'] });
      ledger.collisions.push({ id: `P${n}`, target_side: side, def_link: p === 'D' ? id : '', chal_link: p === 'C' ? id : '', verse: 'Acts 2:30', grade: 'UNDERDETERMINED', reason: 'r', layers: LAYERS });
    });
  return { ledger, cl };
}
/** With the statements on, a return names the statement beside the layers. */
const statementsOn = (): boolean => /^(?:1|true|yes|on)$/i.test(process.env.DECISION_STATEMENTS_ENABLED || '');
const TOO = ' and its `statement` (or `reason` where required)';
const leftOpen = statementsOn() ? GRADES_LEFT_OPEN.replace('with its `layers`', at => at + TOO) : GRADES_LEFT_OPEN;
const S: Mark = 'STANDS', X: Mark = 'CONCEDED', O: Mark = 'OPEN';
const derive = (def: Mark[], chal: Mark[]) => {
  const { ledger, cl } = sheet(def, chal);
  const d: any = deriveSeatOutcome(ledger, { checklist: cl } as any);
  return [d.defense_standing, d.challenge_standing, d.result_word];
};

test('NS-5: the result of a sheet: an UNPROVEN side cannot win, on either side; the marks are the same on and off', () => {
  const table: Array<[Mark[], Mark[], string[], string]> = [
    // defender, challenger, standings and result with the new words, result of today
    [[S, S, S], [S, S, S], ['SELF-SUPPORTED', 'SELF-SUPPORTED', 'DEFENDER WINS'], 'DEFENDER WINS'],
    [[S, O, S], [S, S, S], ['UNPROVEN', 'SELF-SUPPORTED', 'UNDERDETERMINED'], 'DEFENDER WINS'],
    [[S, S, S], [S, O, S], ['SELF-SUPPORTED', 'UNPROVEN', 'DEFENDER WINS'], 'DEFENDER WINS'],
    [[S, X, S], [S, S, S], ['PROP-DEPENDENT', 'SELF-SUPPORTED', 'DEFENDER WINS'], 'DEFENDER WINS'],
    [[S, X, O], [S, S, S], ['UNPROVEN', 'SELF-SUPPORTED', 'UNDERDETERMINED'], 'DEFENDER WINS'],
    [[X, S, S], [S, S, S], ['COLLAPSED', 'SELF-SUPPORTED', 'CHALLENGER WINS'], 'CHALLENGER WINS'],
    [[X, S, S], [S, O, S], ['COLLAPSED', 'UNPROVEN', 'UNDERDETERMINED'], 'CHALLENGER WINS'],
    [[S, X, X], [S, X, O], ['COLLAPSED', 'UNPROVEN', 'UNDERDETERMINED'], 'CHALLENGER WINS'],
    [[S, X, X], [S, X, S], ['COLLAPSED', 'PROP-DEPENDENT', 'CHALLENGER WINS'], 'CHALLENGER WINS'],
    [[S, X, X], [X, S, O], ['COLLAPSED', 'COLLAPSED', 'UNDERDETERMINED'], 'UNDERDETERMINED'],
  ];
  for (const [def, chal, want, today] of table) {
    assert.deepEqual(on(() => derive(def, chal)), want, `${def} | ${chal}`);
    assert.equal(off(() => derive(def, chal))[2], today, `today: ${def} | ${chal}`);
  }
});

test('NS-6: an UNPROVEN side with a failed link is no side without one', () => {
  assert.equal(on(() => noFailedLink('UNPROVEN', 1)), false);
  assert.equal(on(() => noFailedLink('UNPROVEN', 0)), true);
  assert.equal(off(() => noFailedLink('UNPROVEN', 1)), true);
  assert.equal(on(() => noFailedLink('SELF-SUPPORTED')), true);
});

test('NS-7: an open grade has its parts only with the words of the pressed verse and the layer that is missing', () => {
  const verse = 'When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.';
  const c = (reason: string): any => ({ id: 'P1', grade: 'UNDERDETERMINED', reason, layers: null });
  const whole = '"before they came together" carries the one and "was espoused to Joseph" the other; no [L3] row decides.';
  assert.deepEqual(openGradeLacks(c(whole), verse), []);
  assert.deepEqual(openGradeLacks({ ...c('Open.'), layers: { l2: 'no lexicon line decides', l3: whole, l4: whole, statement: whole } }, verse), ['the words of the pressed verse', 'the missing layer'], 'read in the reason alone');
  // One quote of two words or more is enough: both meanings may rest on the same words. One word, or words of another place, are none.
  for (const good of [whole.replace('was espoused to Joseph', 'before they came together'), whole.replace('was espoused to Joseph', 'she'), whole.replace('was espoused to Joseph', 'words of another place')]) assert.deepEqual(openGradeLacks(c(good), verse), [], good);
  for (const bad of ['"she" stands on both sides; no [L3] row decides.', '"words of another place" stand; no [L3] row decides.', 'Both stand; no [L3] row decides.']) assert.deepEqual(openGradeLacks(c(bad), verse), ['the words of the pressed verse'], bad);
  const says = (tail: string) => openGradeLacks(c(whole.replace('no [L3] row decides', tail)), verse);
  for (const good of ['the [L2] line does not settle it', 'an [L3] row is missing', 'missing layer: [L2]', 'neither the lexicon nor a cross-reference decides', "the Greek doesn't exclude either", 'no lexicon line is laid that settles it']) assert.deepEqual(says(good), [], good);
  for (const bad of ['no Greek word at issue', 'the lexicon is quoted', 'not of the flesh', '"not willing" stands in [L1]']) assert.deepEqual(says(bad), ['the missing layer'], bad);
  // Two reasons of the debate of 12-25 20:39 CST that passed while the layers beside the reason were read.
  for (const reason of ['P5 Matthew 1:23 with Isaiah 7:14 and Genesis 24:43 leaves timing open, UNDERDETERMINED.', "Luke 1:35 answers Luke 1:34; Genesis 21:1–2 supplies the compatibility analogy. V7's failure does not alone prove exclusion."])
    assert.equal(openGradeLacks({ ...c(reason), layers: { l2: 'not settled by lexicon', l3: whole } }, verse).length, 2);
  assert.deepEqual(openGradeLacks(c(whole.replace('no [L3] row decides', 'both stand')), verse), ['the missing layer']);
  assert.deepEqual(openGradeLacks(c('Both readings remain open.'), verse), ['the words of the pressed verse', 'the missing layer']);
});

for (const [side, id, p, d] of [['DEFENDER', 'P1', 'V1', 'D2'], ['CHALLENGER', 'P2', 'V2', 'C2']] as const)
  test(`NS-8 ${side}: an open grade without its parts goes back once with the words of W4 and the record; no grade is named as wanted`, () => {
    const ledger = (reason: string): any => ({
      links: [...CHECKLIST.defender_links, ...CHECKLIST.challenger_links].map((l: any) => ({ id: l.id, side: l.side, status: 'STANDS', reason: 'r', layers: LAYERS })),
      answer_checks: CHECKLIST.pressed_verses.map((v: any) => ({ id: v.id, side: v.side, verse: v.verse, grade: 'MISSES', reason: 'r', layers: LAYERS })),
      collisions: CHECKLIST.collisions.map((x: any) => ({ ...x, grade: x.id === id ? 'UNDERDETERMINED' : 'STANDS', reason: x.id === id ? reason : 'r', layers: LAYERS })),
    });
    const kjv = { 'MATTHEW 1:18': 'before they came together, she was found with child', 'ACTS 2:30': 'of the fruit of his loins, according to the flesh, he would raise up Christ' };
    const back = (reason: string) => validateJudgeLedger(ledger(reason), ROUNDS, undefined, CHECKLIST, { kjvTextByRef: kjv } as any).defects.filter(x => x.code === ('OPEN_WITHOUT_ITS_PARTS' as string));
    assert.equal(off(() => back('Both stand.')).length, 0);
    const [defect, ...more] = on(() => back('Both stand.'));
    assert.equal(more.length, 0);
    const page = on(() => buildVerdictLedgerRetryUserPrompt([defect], true, { onlyItemsAtFault: true }));
    assert.ok(page.includes(`COLLISION ${id}: you left it UNDERDETERMINED. Rule first which shown meaning the verse's own layers support: its words, the lexicon line quoted whole, its cross-references. If they support one, grade the link by that meaning. If they support both alike, quote the words of the pressed verse that support each and name the missing layer. The same words may stand for both meanings. Write the quotes and the missing layer in \`reason\`. The quotes stand whole; the rest of \`reason\` has its 160 characters.`));
    assert.ok(page.includes(`${leftOpen}\n1. COLLISION`) && !/MECHANICAL|Fix ONLY|Do not repeat them/.test(page), 'its own opening, and no fault of form');
    const kinds = 'Where there is no item of a kind, that array is empty.';
    assert.ok(page.includes('holds only these items, and each link and answer check whose grade your ruling changes, each in the form required before') && page.includes(kinds), 'the close of the page leaves room for the changed link and the judge\'s own mark at the verse');
    const formOnly = on(() => buildVerdictLedgerRetryUserPrompt([{ item_id: 'D1', code: 'MISSING_FOUR_PARTS', reason: 'no layers' }], true, { onlyItemsAtFault: true }));
    assert.ok(formOnly.includes('holds only these items, each in the form required before') && formOnly.includes('Where the list has no item of a kind') && !formOnly.includes('your ruling changes'));
    const both = on(() => buildVerdictLedgerRetryUserPrompt([{ item_id: 'D1', code: 'MISSING_FOUR_PARTS', reason: 'no layers' }, defect], true, { onlyItemsAtFault: true }));
    assert.ok(/MECHANICAL VALIDATION FAILED on [^\n]*\n1\. D1: no layers\n\nAnswer the open grade\(s\) and fix the mechanical\/citation\/schema defect\(s\) listed above\. Return/.test(both) && !both.includes('Fix ONLY') && both.includes(`${leftOpen}\n1. COLLISION`));
    const sheetNow = ledger('Both stand.');
    stampUnresolvedWeighFirstLacks(sheetNow, [defect]);
    assert.deepEqual(partsMissingLines(sheetNow.collisions).map(x => x.replace(/^.*?PARTS/, 'PARTS')), ['PARTS MISSING: the words of the pressed verse; the missing layer']);
    assert.doesNotMatch(on(() => renderLedgerMarkdown('sol', sheetNow, deriveSeatOutcome(sheetNow))), /PARTS MISSING/, 'no page that a model reads holds the mark');
    stampUnresolvedWeighFirstLacks(sheetNow, []);
    assert.deepEqual(partsMissingLines(sheetNow.collisions), []);
    assert.ok(page.includes(CHECKLIST.pressed_verses.find((v: any) => v.id === p).means), 'the meaning of the pressing side is printed');
    assert.ok(page.includes(side === 'DEFENDER' ? 'The espousal stood.' : 'The oath is of the throne.'), 'the pressed link is printed');
    assert.ok(!/exclude/i.test(defect.send_line!));
    assert.match(defect.reason, new RegExp(`\\(LINK ${d}, ${p}\\)$`));
  });

for (const [side, id, link, other] of [['DEFENDER', 'P1', 'D2', 'D1'], ['CHALLENGER', 'P2', 'C2', 'C1']] as const)
  test(`NS-9 ${side}: from a sheet in parts and from a whole sheet the return takes the open grade and the pressed link that its ruling changes, and nothing that only the printed answer names`, async () => {
    const named = CHECKLIST.collisions.find((x: any) => x.id === id);
    const all: any = {
      links: [...CHECKLIST.defender_links, ...CHECKLIST.challenger_links].map((l: any) => ({ id: l.id, side: l.side, status: 'STANDS', reason: 'r', layers: LAYERS })),
      answer_checks: CHECKLIST.pressed_verses.map((v: any) => ({ id: v.id, side: v.side, verse: v.verse, grade: 'MEETS', layers: LAYERS })),
      collisions: CHECKLIST.collisions.map((x: any) => ({ ...x, grade: x.id === id ? 'UNDERDETERMINED' : 'STANDS', reason: 'r', layers: LAYERS })),
    };
    let asked = '';
    const run = async (reply: any, parts: boolean) => {
      const cp: any = { run_token: 't', rounds: ROUNDS, canonical_checklist: CHECKLIST, request: {}, seats: { judges: [], panel: [], alternates: [] }, enforcer_log: [] };
      const j: any = { seat: 'sol', fam: 'openai', api_model: 'm', role: 'panel', raw_text: '', verdict_ledger: structuredClone(all), sheet_given_in_parts: parts, conversation_messages: [], step2_pending_defects: [{ item_id: id, code: 'OPEN_WITHOUT_ITS_PARTS', reason: `COLLISION ${id} (LINK ${link})`, send_line: `COLLISION ${id}: open.`, send_print: `BLOCK 1, LINK (${side}), [CR3]: LINK ${other}`, parts_missing: 'the missing layer' }] };
      const kjv = { readVersesByRefs: async () => [] };
      const out = await runWaveBjStep2RetryInFreshStep(cp, [j], { db: new Proxy(kjv, { get: (x: any, k) => x[k] ?? (async () => []) }), llm: { call: async (q: any) => (asked = q.messages.at(-1).content, { text: JSON.stringify(reply), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, elapsed_ms: 1 }) } } as any, 'PANEL_CURING');
      return out.updatedOutcomes[0].verdict_ledger!;
    };
    const was = NAMES.concat('DECISION_STATEMENTS_ENABLED').map(n => [n, process.env[n]] as const);
    Object.assign(process.env, { [NAMES[0]]: 'true', DECISION_STATEMENTS_ENABLED: 'true' });
    NAMES.slice(1).forEach(n => delete process.env[n]);
    try {
      const lost = { id: link, side, status: 'UNFOOTED_L4', reason: `${named.verse} takes the verse away.`, layers: LAYERS };
      const untold = { id: other, side, status: 'UNFOOTED_L4', reason: 'r', layers: LAYERS };
      for (const parts of [true, false]) {
        const now = await run({ links: [lost, untold], answer_checks: [], collisions: [{ ...named, grade: 'STANDS', reason: 'r', layers: LAYERS }] }, parts);
        const status = (x: string) => now.links.find((y: any) => y.id === x)!.status;
        assert.deepEqual([status(link), status(other), now.collisions.find(c => c.id === id)!.grade], ['UNFOOTED_L4', 'STANDS', 'STANDS'], `in parts: ${parts}`);
        assert.equal(now.links.length, all.links.length);
        assert.ok(/holds only these items/.test(asked) && !/complete strict JSON object/.test(asked));
        const said = `The words "one" and "two"; the [L3] is missing. ${'x'.repeat(300)}`;
        const kept = await run({ links: [], answer_checks: [], collisions: [{ ...named, grade: 'UNDERDETERMINED', reason: said, kept_open_because: 'The answer meets one meaning only.', layers: LAYERS }] }, parts);
        assert.equal(kept.collisions.find(c => c.id === id)!.reason, said, 'the reason is kept whole');
      }
    } finally {
      was.forEach(([n, v]) => (v === undefined ? delete process.env[n] : (process.env[n] = v)));
    }
  });

test('NS-10: a link that is open for want of a grade is told apart from one that the judge left open, on both sides', () => {
  const { ledger, cl } = sheet([S, O, S], [S, O, S]);
  for (const x of ledger.links) if (/3$/.test(x.id)) x.status = 'UNREADABLE';
  const lines = on(() => openLinkCauseLines(ledger, deriveSeatOutcome(ledger, { checklist: cl } as any)));
  assert.deepEqual(lines, ['Defender', 'Challenger'].map(s => `- ${s} links open for want of a grade: ${s[0]}3. Links that the judge left open: ${s[0]}2.`));
  assert.deepEqual(off(() => openLinkCauseLines(ledger, deriveSeatOutcome(ledger, { checklist: cl } as any))), []);
  ledger.collisions.forEach((c: any) => (c.grade = 'UNREADABLE'));
  assert.match(on(() => openLinkCauseLines(ledger, deriveSeatOutcome(ledger, { checklist: cl } as any)))[0], /want of a grade: D2, D3\. Links that the judge left open: none/);
  const clean = sheet([S, O, S], [S, S]);
  assert.deepEqual(on(() => openLinkCauseLines(clean.ledger, deriveSeatOutcome(clean.ledger, { checklist: clean.cl } as any))), []);
});

test('NS-11: with an older switch beside the new one a debate stops at its first step, before anything is read or paid', async () => {
  let used = 0;
  const count: any = new Proxy({}, { get: () => () => { used++; return Promise.resolve({ ok: true, panel: [], alternate: [] }); } });
  for (const other of NAMES.slice(1)) {
    const was = NAMES.map(n => process.env[n]);
    NAMES.forEach(n => delete process.env[n]);
    process.env[NAMES[0]] = process.env[other] = 'true';
    try { await assert.rejects(stagePreChecks({ request: { topic: 't' }, flags: {}, seats: {} } as any, { db: count, llm: count } as any), new RegExp(other)); }
    finally { NAMES.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i]))); }
  }
  assert.equal(used, 0);
});

for (const [side, d] of [['DEFENDER', 'D'], ['CHALLENGER', 'C']] as const)
  test(`NS-15 ${side}: a grade not entered for want of layers is an open one, at a link and at a collision; today it counts as neither (Wall 19401 B 2)`, () => {
    const marks = (m: Mark): [Mark[], Mark[]] => (side === 'DEFENDER' ? [[S, m, S], [S, S, S]] : [[S, S, S], [S, m, S]]);
    const read = (ledger: any, cl: any) => {
      const o: any = deriveSeatOutcome(ledger, { checklist: cl } as any);
      return [side === 'DEFENDER' ? o.defense_standing : o.challenge_standing, (side === 'DEFENDER' ? o.def_links_summary : o.chal_links_summary).open_links];
    };
    const atLink = sheet(...marks(S));
    atLink.ledger.links.find((l: any) => l.id === `${d}2`).not_entered_no_layers = true;
    assert.deepEqual(on(() => read(atLink.ledger, atLink.cl)), ['UNPROVEN', [`${d}2`]]);
    assert.deepEqual(off(() => read(atLink.ledger, atLink.cl)), ['SELF-SUPPORTED', []]);
    for (const grade of ['STANDS', `${side}_LINK_BROKEN`]) {
      const at = sheet(...marks(O));
      Object.assign(at.ledger.collisions[0], { grade, not_entered_no_layers: true });
      assert.deepEqual(on(() => read(at.ledger, at.cl)), ['UNPROVEN', [`${d}2`]], grade);
      const lines = on(() => openLinkCauseLines(at.ledger, deriveSeatOutcome(at.ledger, { checklist: at.cl } as any)));
      assert.deepEqual(lines, [`- ${side === 'DEFENDER' ? 'Defender' : 'Challenger'} links open for want of a grade: ${d}2. Links that the judge left open: none.`]);
    }
  });

// --- The five places of the second review (Walls 19727, 19728 C) ---
const FEW: any = { ...CHECKLIST, collisions: CHECKLIST.collisions };
const partPages = (first: boolean): string[] => {
  const s = startSheetParts(FEW, first)!;
  return s.parts.map((_, index) => buildSheetPartUserPrompt({ ...s, index }, FEW));
};
const COME_FIRST = 'The links come first in this sheet: change the link in `changed` at the part of the collisions.';

test('NS-14: the rule on a verse taken away fits every page: no array is named, and the collisions are asked first', () => {
  for (const [name, page] of Object.entries(pages)) assert.equal(count(on(page), 'before you write `links[]`'), 0, name);
  for (const page of [pages.judge, pages.enforcer, pages.oversight]) assert.ok(count(on(page), "rule the collisions before you grade the links, so that the link's grade there carries it.") >= 1);
  // The collisions are asked first (Wall 19817 B), so no page says that the links come first, and each later part offers a change of a collision.
  assert.ok(!on(() => [...partPages(false), ...partPages(true)]).some(p => p.includes(COME_FIRST)));
  const kinds = startSheetParts(FEW, true)!.parts.map(p => p.kind);
  assert.equal(kinds[0], 'collisions');
  assert.deepEqual(on(() => partPages(true)).map(p => count(p, '"changed":{')), kinds.map(k => (k === 'links' ? 1 : 0)));
  assert.deepEqual(off(() => partPages(true)).map(p => count(p, '"changed":{')), kinds.map(() => 0));
});

test('NS-15: the returns name the statement beside the layers, and an unfinished sheet asks for the words of the link', () => {
  const said = process.env.DECISION_STATEMENTS_ENABLED;
  try {
    for (const statements of ['true', 'false']) {
      process.env.DECISION_STATEMENTS_ENABLED = statements;
      const items = (kind: string) => [{ id: kind === 'collision' ? 'P1' : 'D1', kind, side: 'DEFENDER', verse: 'Matthew 1:18' }] as any;
      const unfinished = (kind: string) => buildUnfinishedSheetUserPrompt(items(kind), true);
      const retry = () => buildVerdictLedgerRetryUserPrompt([{ item_id: 'D1', code: 'MISSING_FOUR_PARTS', reason: 'no layers' }] as any, true, { onlyItemsAtFault: true });
      const open = () => buildVerdictLedgerRetryUserPrompt([{ item_id: 'P1', code: 'OPEN_WITHOUT_ITS_PARTS', reason: 'x' }] as any, true, { onlyItemsAtFault: true });
      const n = statements === 'true' ? 1 : 0;
      assert.deepEqual([on(() => unfinished('link')), on(retry), on(open)].map(p => count(p, `with its \`layers\`${TOO}`)), [n, n, 2 * n]);
      assert.deepEqual([unfinished('link'), retry()].map(p => count(off(() => p), TOO)), [0, 0].map(() => (judgesNewSignedWordsEnabled() ? n : 0)));
      assert.deepEqual([on(() => unfinished('collision')), on(() => unfinished('link')), off(() => unfinished('collision'))].map(p => count(p, LINK_WORDS_RULE)), [1, 0, 0]);
    }
  } finally {
    if (said === undefined) delete process.env.DECISION_STATEMENTS_ENABLED; else process.env.DECISION_STATEMENTS_ENABLED = said;
  }
});

for (const [side, p, q, id] of [['DEFENDER', 'CR', 'DR', 'D2'], ['CHALLENGER', 'DR', 'CR', 'C2']] as const) test(`NS-12 ${side}: at Reconsideration a layer counts only where its verse still stands`, () => {
  const rounds: Record<string, string> = {
    [`${p}3`]: '## LINK 2\n\n[L1] Matthew 1:18 "before they came together"\n[L3] Luke 2:5 "his espoused wife"\n[L3] Acts 2:30 "of the fruit of his loins"\n[L4] The first row tells the time, and the second names the wife.',
    [`${q}3`]: 'MEANS: the coming together is the taking into one house.',
  };
  const print = (judge_grade: string, enforcer_grade: string): any => ({
    item_id: id, kind: 'link', judge_grade, enforcer_grade, sides: [side], means: [], lift: judge_grade === 'UNFOOTED_L4' && enforcer_grade === 'STANDS',
    blocks: [{ side, round: `${p}3`, text: rounds[`${p}3`] }],
  });
  const row = (layer: string, words: string, link: string) => ({ layer, words: `[${p}3] "${words}"`, link: `"${link}"` });
  const shown = [row('[L1]', 'Matthew 1:18 "before they came together"', 'The first row tells the time'), row('[L3]', 'Luke 2:5 "his espoused wife"', 'the second names the wife'), { layer: 'OWN WORDS', words: `[${p}3] "The first row tells the time"` }];
  const gone = (verse: string, words = `[${q}3] "the coming together is the taking into one house"`) => ({ layer: 'TAKEN AWAY', words, verse });
  const lift = print('UNFOOTED_L4', 'STANDS');
  const faults = (at: typeof on, extra: any[], pr = lift, grade = 'STANDS') => at(() => reconShownFaults(pr, grade, [...shown, ...extra], rounds));
  const FEWER = 'STANDS is given, and fewer than two of the lower layers are quoted, each with its link to the step';
  assert.deepEqual(faults(on, []), []);
  assert.deepEqual(faults(on, [gone('Matthew 1:18, [L1]')]), [FEWER], 'with its [L1] the block loses its [L3]');
  assert.deepEqual(faults(on, [gone('Luke 2:5, [L3]')]), [FEWER]);
  assert.deepEqual(faults(on, [gone('Acts 2:30, [L3]')]), [], 'another [L3] verse still carries the layer');
  assert.deepEqual(faults(off, [gone('Matthew 1:18, [L1]')]), [], 'off: as today');
  // Several sets of layers in one link (Walls 19752 B, 19754 B).
  const second = '[L1] Matthew 1:19 "Then Joseph her husband"\n\n[L1] Matthew 1:20 "Mary thy wife"\n[L2] aner (G435), "husband"\n[L3] "And Adam knew Eve his wife" (Genesis 4:1); "of the seed of David" (Romans 1:3)\n[L4] The row names him husband, and the word is the word for a man, and the third tells the means.';
  const more = [row('[L1]', 'Then Joseph her husband', 'The row names him husband'), row('[L2]', 'aner (G435)', 'the word is the word for a man'), row('[L3]', 'And Adam knew Eve his wife', 'the third tells the means'), { layer: 'OWN WORDS', words: `[${p}3] "The row names him husband"` }];
  const first = rounds[`${p}3`];
  const twoSets = (rows: any[], extra: any[], blocks = [`${first}\n\n${second}`]) => {
    const all = { ...rounds, [`${p}3`]: blocks.join('\n\n') };
    const pr = { ...lift, blocks: blocks.map(text => ({ side, round: `${p}3`, text })) };
    return on(() => reconShownFaults(pr, 'STANDS', [...rows, ...extra], all));
  };
  const lost = gone('Matthew 1:18, [L1]');
  for (const blocks of [undefined, [first, second]]) {
    assert.deepEqual(twoSets([...shown, ...more], [lost], blocks), [], 'the other set stands');
    assert.deepEqual(twoSets(shown, [lost], blocks), ['the [L2] of the block is not quoted', FEWER], 'only the lost set is shown');
    assert.deepEqual(twoSets(more, [gone('Matthew 1:19, [L1]')], blocks), [], 'one [L1] of two is taken: the set stands on the other');
    assert.deepEqual(twoSets(more, [gone('Matthew 1:19, [L1]'), gone('Matthew 1:20, [L1]')], blocks), [FEWER], 'both [L1] taken: the set falls');
  }
  // Words quoted without the name of their verse fall with it; those beside them in one line stand.
  assert.deepEqual(twoSets([more[0], { ...more[1], link: 'NO LINK' }, more[2], more[3]], [gone('Genesis 4:1, [L3]')]), [FEWER]);
  assert.deepEqual(twoSets([more[0], { ...more[1], link: 'NO LINK' }, row('[L3]', 'of the seed of David', 'the third tells the means'), more[3]], [gone('Genesis 4:1, [L3]')]), []);
  // The grade that rests on the loss.
  const press = print('STANDS', 'UNFOOTED_L4');
  assert.deepEqual(faults(on, [gone('Matthew 1:18, [L1]')], press, 'UNFOOTED_L4'), []);
  for (const b of [undefined, '', 'null', 'none', 'n/a', '-', '\u2014']) {
    assert.deepEqual(faults(on, [gone(b as any)], press, 'UNFOOTED_L4'), ['the verse taken away and its layer are not named'], String(b));
    assert.deepEqual(faults(on, [{ ...gone('Matthew 1:18, [L1]'), words: b }], press, 'UNFOOTED_L4'), ['the words that take the verse away are not quoted from the rounds'], String(b));
  }
  // The page.
  const form = '{"layer":"TAKEN AWAY"';
  assert.deepEqual([on, off].map(at => count(at(() => reconShownForms([press])), form)), [1, 0]);
  assert.equal(count(on(() => reconShownForms([print('CONCEDED', 'STANDS')])), form), 0, 'asked for only where the footing is in question');
  const still = 'Where two or more still stand, each with its link, ground (a) does not stand.';
  assert.deepEqual([on, off].map(at => at(() => [count(reconStepWords(RECON_SHOWN_WORDS), still), count(reconStepWords(RECON_SHOWN_WORDS), 'Where two or more are shown')])), [[1, 0], [0, 1]]);
  assert.equal(count(on(() => reconStepWords(RECON_SHOWN_WORDS)), 'a set of layers that loses its [L1] loses its [L2] and [L3] with it, and the other sets of the link stand.'), 1);
});

test('NS-13: where the words of the link are owed, on the pages that do not ask for every collision whole', () => {
  const diff = (kind: string): any => ({ item_id: 'P1', kind, judge_grade: 'STANDS', enforcer_grade: 'DEFENDER_LINK_BROKEN', ref: { reason: 'r', layers: LAYERS } });
  const owed = `${LINK_WORDS_RULE} (required on ACCEPT at a collision; on HOLD your sheet's words stand)`;
  assert.equal(count(on(() => buildReconsiderationUserPrompt([diff('collision')], false)), owed), 1);
  assert.equal(count(on(() => buildReconsiderationUserPrompt([{ ...diff('link'), item_id: 'D2', enforcer_grade: 'UNFOOTED_L4' }], false)), LINK_WORDS_RULE), 0);
  const finding: any = { item_id: 'P1', kind: 'collision', seat: 'sol', action: 'VETO', reason: 'r', layers: LAYERS, judge_grade: 'STANDS' };
  assert.equal(count(on(() => buildPhase2OversightFindingPrompt([finding])), `${LINK_WORDS_RULE} (required on a corrected collision)`), 1);
  assert.equal(count(off(() => buildPhase2OversightFindingPrompt([finding])), LINK_WORDS_RULE), 0);
});
