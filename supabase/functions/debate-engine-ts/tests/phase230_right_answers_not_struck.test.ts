/** A right answer is not struck, and a return says what is wrong (Walls 19729 A, 19735 A and D, 19744 A). Both sides alike. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyP5ResponseUpdates } from '../core/bad_testimony_dashboard.ts';
import { parseAndValidateExitInterviewReply } from '../core/exit_interview.ts';
import { readOverrideCheckReply } from '../core/override_ground_checker.ts';
import { onlyGroundIsSilence } from '../core/silence_ground.ts';
import { applyJudgeOversightAnswers, applyReconsiderationAndOversight, resolveValidatedReconAcceptGrade } from '../core/verdict_ledger.ts';
import { checkC4Grants, extractVerseRefsFromTexts, harvestSideGrants, stageSingleRound, verseListRefsOf } from '../orchestrator/stages_rounds.ts';
import { ORACLE_DEF_PART_10_ANSWERS } from '../prompts/intake_prompts.ts';

const withEnv = async <T>(env: Record<string, string>, f: () => T | Promise<T>): Promise<T> => {
  const was = Object.keys(env).map(k => [k, process.env[k]] as const);
  Object.assign(process.env, env);
  try { return await f(); } finally { for (const [k, v] of was) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
};
const LINE = 'So he came of the body of that man.';
const ACTS = 'Acts 2:30: "that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';
const LUKE = 'Luke 2:48: "behold, thy father and I have sought thee sorrowing."';
const GEN = 'Genesis 24:54: "And they did eat and drink, he and the men that were with him, and tarried all night;"';
const LAYERS = {
  l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"', l2: 'G4690 sperma: seed, offspring',
  l3: 'Acts 2:30 "that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
  links: { l1: 'It names the seed of David.', l2: 'The word is offspring.', l3: 'It names the loins of David.' }, l4: 'The seed of David stands on both rows.',
};
const SAID = 'The row names the seed of David, so the grade stands.';

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const) {
  const entry = (over: object = {}): any => ({
    num: 4, side, round: `${p}1`, entered_after_round: 2, line_pos_in_round: 5, link_id: null, quote: LINE, class: 'CLASS 1', card: {},
    status: 'OPEN', count: 1, laid_in_rounds: [`${p}1`], laid_quotes: [LINE], ...over,
  });
  const answered = (first: string, reply: string, line = LINE) => withEnv({ ANSWER_ON_TWO_LAYERS_ENABLED: 'true' }, () => {
    const item: any = { num: 4, laid_again: 'NO', laid_quote: null, response: 'ANSWERED', layers_round: `${p}1`, response_quote: 'The rows carry it, as the side says.', carries: 'both lead there', why: 'x' };
    const rounds = { [`${p}1`]: `${first}\n[L4] ${line}`, [`${p}3`]: `**Entry on my first line:** "${line}"\n\nANSWERED.\n${reply}\nSo the rows carry it.` };
    return applyP5ResponseUpdates([entry({ quote: line, laid_quotes: [line] })], [item], [item], 3, rounds)[0].status;
  });

  test(`P230-1 ${side}: a verse and the original word of that verse are two layers, where both stood before with that number`, async () => {
    const loins = '[L2] "loins" is osphys (G3751), procreative power.';
    const father = '[L2] pater (G3962): "father"';
    assert.equal(await answered(`[L1] ${ACTS}\n${loins}`, `[L1] ${ACTS}\n${loins}`), 'ANSWERED');
    assert.equal(await answered(`[L1] ${ACTS}\n[L2] "loins" is osphys (G03751).`, `[L1] ${ACTS}\n${loins}`), 'ANSWERED', 'the same number');
    assert.equal(await answered(`[L1] ${LUKE}\n${father}`, `[L1] ${LUKE}\n${father}`), 'ANSWERED');
    assert.equal(await answered(`[L1] ${LUKE}\n${father}`, `[L1] ${LUKE}\n${father}`, 'So the father she names is his father.'), 'ANSWERED', 'the word stands in the line too');
    assert.equal(await answered(`[L1] ${ACTS}`, `[L1] ${ACTS}\n${loins}`), 'OPEN', 'the word was not laid before');
    assert.equal(await answered(`[L1] ${ACTS}\n${loins}`, `[L1] ${ACTS}\n[L2] "loins" is osphys (G9999).`), 'OPEN', 'another number');
    assert.equal(await answered(`[L1] ${ACTS}\n${loins}`, `[L1] ${ACTS}\n[L2] "seed" is G3751.`), 'OPEN', 'that number, other words');
    assert.equal(await answered(`[L1] ${ACTS}\n${loins}`, loins), 'OPEN', 'one layer');
    assert.equal(await answered(`[L1] ${GEN}`, '[L1] Genesis 24:54: "And they did eat and drink"\n[L2] H9999: "and tarried all night"'), 'OPEN', 'one verse in two parts, under a made number');
    assert.equal(await answered(`[L1] ${GEN}\n[L2] ebed (H5650): "servant"`, '[L1] Genesis 24:54: "And they did eat and drink"\n[L2] H5650: "and tarried all night"'), 'OPEN');
  });

  test(`P230-2 ${side}: an answer to an outside sense or a silent change needs no \`carries\`; NOT CARRIED still refuses`, async () => {
    const status = (cls: string, carries: unknown, response = 'ANSWERED') => {
      const quote = cls === 'CLASS 4' ? 'I said that the step was changed, and I narrowed it there.' : '[L2] ebed (H5650): "servant, bondman"';
      const item: any = { num: 4, laid_again: 'NO', laid_quote: null, response, layers_round: `${p}2`, response_quote: quote, why: 'x', ...(carries === undefined ? {} : { carries }) };
      return applyP5ResponseUpdates([entry({ class: cls })], [item], [{ ...item }], 3, { [`${p}1`]: `[L4] ${LINE}`, [`${p}2`]: quote, [`${p}3`]: `"${LINE}"\n${quote}` })[0];
    };
    for (const cls of ['CLASS 3', 'CLASS 4']) {
      for (const blank of [undefined, null, '', '-', '--', 'null', 'none', 'n/a']) assert.deepEqual([status(cls, blank).status, status(cls, blank).count], ['ANSWERED', 0], `${cls} ${blank}`);
      for (const no of ['NOT CARRIED', 'Not carried.', 'NOT CARRIED: the row is of another word']) assert.equal(status(cls, no).status, 'OPEN', `${cls} ${no}`);
    }
    for (const cls of ['CLASS 1', 'CLASS 2']) {
      for (const blank of [undefined, null, '', '-', 'null', 'none', 'n/a', 'NOT CARRIED', 'NOT CARRIED.']) assert.equal(status(cls, blank).status, 'OPEN', `${cls} ${blank}`);
      assert.equal(status(cls, 'both rows lead there').status, 'ANSWERED');
    }
  });

  test(`P230-3 ${side}: why_not_fit is the sentence of a break only, at Reconsideration and in the answer to a finding`, () => withEnv({ DECISION_STATEMENTS_ENABLED: 'true' }, () => {
    const broken = side === 'DEFENDER' ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN';
    const ledger = (grade: string): any => ({ links: [], answer_checks: [], collisions: [{ id: 'P1', point: 'x', verse: 'Romans 1:3', side, grade, reason: 'first', layers: LAYERS }] });
    const ref = (grade: string): any => ({ id: 'P1', kind: 'collision', grade, layers: LAYERS, reason: 'x' });
    const hold = (own: string, enforcer: string, over: object) => applyReconsiderationAndOversight(ledger(own), 'sol', { items: [ref(enforcer)] } as any, [{ item_id: 'P1', action: 'HOLD', layers: LAYERS, ...over } as any], []);
    assert.equal(hold('STANDS', broken, { why_not_fit: SAID }).refused, 1, 'he holds STANDS: no break is his');
    assert.equal(hold(broken, 'STANDS', { why_not_fit: SAID }).refused, 0, 'he holds his break');
    assert.equal(hold('STANDS', broken, { reason: SAID }).refused, 0);
    for (const own of [{ own_grade: 'collision' }, {}]) {
      const accept = (grade: string, over: object) => resolveValidatedReconAcceptGrade({ item_id: 'P1', action: 'ACCEPT', new_grade: grade, layers: LAYERS, ...own, ...over } as any, ref(grade));
      assert.equal(accept('STANDS', { why_not_fit: SAID }), null);
      assert.equal(accept('STANDS', { reason: SAID }), 'STANDS');
      assert.equal(accept(broken, { why_not_fit: SAID }), broken);
    }
    const finding = (grade: string): any => ({ item_id: 'P1', kind: 'collision', current_grade: grade, reason: 'x', layers: LAYERS });
    const invalid = (current: string, a: object) => applyJudgeOversightAnswers(ledger(current), [finding(current)], [{ item_id: 'P1', words: '', layers: LAYERS, ...a } as any], { rounds: {} } as any).form_invalid_items.filter((x: any) => x.kind === 'LEFT_OUT').length;
    assert.equal(invalid('STANDS', { answer: 'KEPT', why_not_fit: SAID }), 1);
    assert.equal(invalid('STANDS', { answer: 'KEPT', words: SAID }), 0);
    assert.equal(invalid(broken, { answer: 'CORRECTED', grade: 'STANDS', why_not_fit: SAID }), 1);
    assert.equal(invalid(broken, { answer: 'CORRECTED', grade: 'STANDS', words: SAID }), 0);
    assert.equal(invalid('STANDS', { answer: 'CORRECTED', grade: broken, pressed_verse: 'Romans 1:3', quoted_answer: 'x', why_not_fit: SAID }), 0);
  }));
}

test('P230-4: a row that does not say nothing, or that tells of another who says nothing, is no silence', () => {
  for (const t of ['The text says that Zacharias says nothing.', 'The verse does not say nothing about the seed.', 'The text never says nothing of the seed.']) assert.equal(onlyGroundIsSilence([t]), false, t);
  for (const t of ['The verse says nothing about the seed.', 'The rows here say nothing.', 'The text itself says nothing of it.', 'The text does not say so.', 'The verse never says it.']) assert.equal(onlyGroundIsSilence([t]), true, t);
});

test('P230-5: an approver who answers by the page is not sent back', () => {
  const layers = { l1: 'Acts 2:30 "of the fruit of his loins"', l2: 'osphys (G3751), the loin', l3: 'Romans 1:3 "of the seed of David"', links: LAYERS.links, l4: 'So it is.' };
  const row = (r: string): any => [{ row: r, words: 'x', link: 'y' }];
  const read = (over: any = {}, ground: any = 'LINE', shown: any = [], held = { l2: true, l3: true }) =>
    readOverrideCheckReply(JSON.stringify({ answer: 'NOT SHOWN', needs: 'a row', part: 'the house of Mary', other: 'STILL LEADS', names: 'NO NAME JOINED', layers, ...over }), ground, shown, held).sendBack;
  const links = (l: object) => ({ layers: { ...layers, links: l } });
  for (const [a, b] of [['l1', 'l2'], ['l1', 'l3'], ['l2', 'l3']]) for (const blank of [undefined, '', '-', 'none', 'n/a']) {
    const third = ['l1', 'l2', 'l3'].find(k => k !== a && k !== b)!;
    assert.equal(read(links({ [a]: 'It leads there.', [b]: 'It leads there too.', [third]: blank })), null, `${a} ${b} ${blank}`);
  }
  assert.match(read(links({ l1: 'It leads there.' }))!, /layers\.links\.l2.*layers\.links\.l3/s);
  assert.match(read({ layers: { ...layers, l2: '' } })!, /layers\.l2/, 'a layer left out is still asked for');
  for (const [l1, r, taken] of [
    ['Psalm 132:11 "of the fruit of thy body"', 'Psalms 132:11', true], ['Psalms 132:11 "of the fruit of thy body"', 'Psalm 132:11', true], ['1 Samuel 1:19 "and Elkanah knew Hannah"', '1 Samuel 1:19', true],
    ['Romans 1:30 "backbiters"', 'Romans 1:3', false], ['Psalm 132:11 "of the fruit of thy body"', 'Psalms 132:1', false],
  ] as const) assert.equal(read({ layers: { ...layers, l1 } }, 'ROWS', row(r)) === null, taken, `${l1} / ${r}`);
  const rows = (over: object) => read({ layers: { ...layers, l1: 'Romans 1:3 "of the seed of David"' }, ...over }, 'ROWS', row('Romans 1:3'));
  assert.equal(rows({ needs: 'NOTHING', part: 'Mary was of the tribe of Judah' }), null, 'a part is named that no row leads to');
  for (const none of ['NONE', '', 'none']) assert.match(rows({ needs: 'NOTHING', part: none })!, /DOES NOT AGREE WITH ITSELF/);
});

const cpOf = (over: any): any => ({
  schema_version: 'x', run_token: 'T', debate_id: 'd', topic: 't', flags: {}, call_costs: [], round_records: [], verse_sheets: {}, l2_sheets: {}, enforcer_log: [], posture_warnings: [],
  request: { topic: 't', defender: { engine: 'claude', profile: 'plain' }, challenger: { engine: 'claude', profile: 'plain' } },
  seats: { defender: { seat: 'def', fam: 'claude', api_model: 'm' }, challenger: { seat: 'chal', fam: 'claude', api_model: 'm' }, judges: [], alternates: [] },
  arsenal: { guards: [], tensions: [], oracle_side: null, conclusions: [] }, arsenal_raw: { guards_text: '', conclusions_text: '', tensions_text: '', served_labels: [], guards_loaded: [], sight_links: [] }, ...over,
});
const back = async (rounds: object, stage: any, text: string): Promise<string> => {
  const t: any = {
    llm: { call: async () => ({ text, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 }) },
    db: { readVersesByRefs: async () => [], readVersesForTopic: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] },
  };
  return String((await stageSingleRound(cpOf({ rounds }), t, stage)).pending_round_retry?.retry_user_msg.content || '');
};

test('P230-6: the return for a barred move names the move and gives the form that passes', async () => {
  const form = 'write directly under it: NOT A REQUIREMENT -- rebuts [<the other side\'s round>] "<their words, 6 or more, word for word>"';
  for (const [stage, rounds, their, tag] of [
    ['D2', { CR1: 'a', DR1: 'Your verse must state the name of the man who begat him.' }, 'must state the name of the man who begat him', 'DR1'],
    ['C2', { CR1: 'Your verse must state the name of the man who begat him.', DR1: 'b', CR2: 'c' }, 'must state the name of the man who begat him', 'CR1'],
  ] as const) {
    const bad = 'ANSWER: Romans 1:3 -- D1 --\n[L1] Romans 1:3: "x"\nNo verse must say it in one place.';
    const msg = await back(rounds, stage, bad);
    assert.ok(msg.includes('BARRED MOVE (b), a requirement the verse never sets: No verse must say it in one place.') && msg.includes(form), msg);
    assert.doesNotMatch(await back(rounds, stage, `${bad}\nNOT A REQUIREMENT -- rebuts [${tag}] "${their}"`), /BARRED MOVE/, 'the form that is given passes');
    assert.match(await back(rounds, stage, 'ANSWER: Romans 1:3 -- D1 --\nThe text does not say it.'), /BARRED MOVE \(a\), an answer from silence: The text does not say it\./);
  }
});

test('P230-7: the return for the close names a wrong quotation and gives its line', async () => {
  const CR3 = '## LINK 1: x\nI grant that the row names no man at that place.\n[L4] a\n\n## LINK 2: y\nI grant that the word is said of men with fathers.\n[L4] b';
  const rounds = { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3, DR3: 'e', CR4: 'f' };
  const grants = harvestSideGrants([['CR3', CR3]]);
  assert.ok(grants.length >= 2, JSON.stringify(grants));
  const close = (lines: string[]) => `OPPONENT'S GRANTS\n${lines.join('\n')}\n\n---\n\n## CLOSE\n[L4] So.`;
  const right = grants.map(g => `G${g.g} [${g.round}] "${g.text}" -- SUPPORTS: none -- no bearing`);
  const wrong = right.map((l, i) => (i === 0 ? l.replace(grants[0].text, 'I grant that every row names a man at every place.') : l));
  assert.ok(checkC4Grants(close(right), grants, rounds).pass);
  const one = await back(rounds, 'C4', close(wrong));
  assert.ok(one.includes('misquotes G1. ') && one.includes(`\nG1 [CR3] "${grants[0].text}"`) && !one.includes('\nG2 [') && !one.includes('leaves out'), one);
  const both = await back(rounds, 'C4', close(wrong.slice(0, 1)));
  assert.ok(both.includes('leaves out G2. misquotes G1. ') && both.includes('\nG1 [') && both.includes('\nG2 ['), both);
  const extra = await back(rounds, 'C4', close([...right, 'G+ [CR2] "I grant what I never wrote in that round" -- SUPPORTS: none -- x']));
  assert.ok(extra.includes('misquotes G+ ("I grant what I never wrote in that round" not in [CR2]). ') && extra.includes('SUPPORTS: none -- <why>.') && !extra.includes('\nG1 ['), extra);
  assert.doesNotMatch(await back(rounds, 'C4', close(right)), /GRANTS CHECK/);
});

test('P230-8: links from two of three layers are enough at the exit interview; from one they are not', async () => {
  const V: Record<string, string> = { 'hebrews 7:14': 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.', 'john 3:6': 'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.' };
  const reply = (links: object) => JSON.stringify({ answers: [1, 2].map(question => ({ question, layers: { l1: `Hebrews 7:14 "${V['hebrews 7:14']}"`, l2: 'G4271 prodelos: plain before all men.', l3: `John 3:6 "${V['john 3:6']}"`, links, l4: 'The tribe is named.' } })) });
  const links = (on: string, l: object) => withEnv({ FOUR_LAYERS_REQUIRED_ENABLED: on }, () => parseAndValidateExitInterviewReply(reply(l), 'stop', new Map(Object.entries(V))).defects.filter(d => /links\./.test(d)).length);
  const two = { l1: 'It names the tribe openly.', l3: 'It parts flesh from spirit.' };
  assert.equal(await links('true', two), 0);
  for (const blank of ['', '-', 'none', 'n/a']) assert.equal(await links('true', { ...two, l2: blank }), 0, blank);
  assert.equal(await links('true', { l1: two.l1 }), 4);
  assert.equal(await links('false', two), 2, 'as it was before the rule');
});

test('P230-9: the verses of the Part 10 answers are not the first to fall off the list', () => {
  const key = (r: any): string => `${r.book} ${r.chapter}:${r.verse}`;
  const cited = Array.from({ length: 130 }, (_, i) => `Psalms ${1 + Math.floor(i / 6)}:${1 + (i % 6)}`);
  const part10 = extractVerseRefsFromTexts([ORACLE_DEF_PART_10_ANSWERS]).map(key);
  for (const k of ['D2', 'D3', 'D4']) {
    const list = verseListRefsOf(k, [cited.join('; ')], true, true);
    assert.deepEqual(list.slice(0, 130), cited, 'no cited verse falls off');
    assert.deepEqual(part10.slice(0, 50).filter(v => !list.slice(0, 180).includes(v)), [], k);
  }
});
