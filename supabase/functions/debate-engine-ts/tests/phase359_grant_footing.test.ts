/** A grant of a side for which its keystone shows no footing (words: Wall 22012). Each seat has its own words and its own setting; no code sets a grade. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerWordsStand, grantFootingWords, grantsWithoutTakenBack, keptByBlocks, withGrantFooting } from '../core/grant_footing.ts';
import { grantFootingLeft, grantFootingReturns, joinKeystoneEntries } from '../core/grant_footing_returns.ts';
import { formatKeystoneLines, keystoneFaults, keystoneLines, parseKeystoneEntries } from '../core/keystone_statement.ts';
import { CHALLENGER_MISS_GROUND_WORDS } from '../core/miss_ground_challenger.ts';
import { DEFENDER_MISS_GROUND_WORDS } from '../core/miss_ground_defender.ts';
import { missGroundLines } from '../core/miss_ground_page.ts';
import { firstFault } from '../core/sheet_mend.ts';
import { isOpenCaseReturnDefect, isUndecidedPressesReturnDefect } from '../core/undecided_presses.ts';
import { extractCanonicalChecklist, mergeLedgerPreservingEarlierValidGrades } from '../core/verdict_ledger.ts';
import { buildVerdictLedgerRetryUserPrompt } from '../prompts/panel_prompts.ts';
import { parseAndValidateWaveBjPass1, runWaveBjStep2RetryInFreshStep } from '../orchestrator/stages_panel.ts';
// The words on where a pressed link STANDS replace lines that this file holds; phase363 holds them, and here they are off.
Object.assign(process.env, { STANDS_SHOWN_DEFENDER_ENABLED: '', STANDS_SHOWN_CHALLENGER_ENABLED: '' });

type Any = any;
const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
type Side = (typeof SIDES)[number];
const seats = (d: boolean, c: boolean): void => void Object.assign(process.env, {
  KEYSTONE_STATEMENT_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true', UNDECIDED_PRESSES_FINAL_ENABLED: 'true', ANSWER_CHECK_CONDITION_ENABLED: 'true',
  MISS_GROUND_DEFENDER_ENABLED: 'true', MISS_GROUND_CHALLENGER_ENABLED: 'true', MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED: 'true', MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true',
  // The sheets here are whole but for the statement: what else a sheet can lack is asked in its own test file.
  STANDS_GROUNDS_DEFENDER_ENABLED: '', STANDS_GROUNDS_CHALLENGER_ENABLED: '', FOOTING_LINK_DEFENDER_ENABLED: '', FOOTING_LINK_CHALLENGER_ENABLED: '', OPEN_WORDS_DEFENDER_ENABLED: '', OPEN_WORDS_CHALLENGER_ENABLED: '',
  GRANT_FOOTING_DEFENDER_ENABLED: d ? 'true' : '', GRANT_FOOTING_CHALLENGER_ENABLED: c ? 'true' : '',
});
const only = (side: Side): void => seats(side === 'DEFENDER', side === 'CHALLENGER');
const other = (side: Side): Side => (side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER');

const KJV: Record<string, string> = {
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Hebrews 7:14': 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
  'Luke 1:34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  'Matthew 1:25': 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
};
const v = (r: string): string => `${r} "${KJV[r]}"`;
const GRANT = 'I grant that he is of the seed of David in the flesh.';
const own = (n: 1 | 2): string => (n === 1 ? 'Romans 1:3' : 'Luke 1:34');
/** Both sides write the same rounds, so that each seat is tried by the same words. */
const side2to4 = (me: string): Record<string, string> => ({
  [`${me}2`]: `## The seed\n\n${GRANT}\n\n[L1] ${v('Romans 1:3')}\n[L4] So I infer that the seed comes through her.\n\n## The words\n\nI agree that she had not known a man then.`,
  [`${me}3`]: `ANSWER: Romans 1:3\n[L1] ${v('Romans 1:3')}\n[L3] ${v('Hebrews 7:14')}\n[L4] The seed is of David, and the two stand together.`,
  [`${me}4`]: `## My open entry\n\n**CURED: I withdraw the line on her.** My grant stays: he is of the fruit of the loins of David.\n\n## The close\n\nThe close.`,
});
const rounds: Record<string, string> = {
  CR1: `### DECLARED CHAIN\n1. ${v('Romans 1:3')}\n2. He is as declared: [L1] ${v('Romans 1:3')} [L3] ${v('Hebrews 7:14')}`,
  DR1: `### DECLARED CHAIN\n1. ${v('Luke 1:34')}\n2. She is as declared: [L1] ${v('Luke 1:34')} [L3] ${v('Matthew 1:25')}`,
  ...side2to4('CR'), ...side2to4('DR'),
};
const KEY = { DEFENDER: 'D2', CHALLENGER: 'C2' } as const;
const CHECK = { DEFENDER: 'V1', CHALLENGER: 'V2' } as const;
const checklist: Any = {
  ...extractCanonicalChecklist(rounds),
  pressed_verses: SIDES.map(side => ({ id: CHECK[side], side, verse: 'Romans 1:3', target_link: KEY[side], means: 'the seed of David is told of a man' })),
  collisions: [],
};
const linesOf = (side: Side): Any => keystoneLines(rounds, checklist).find(l => l.side === side)!;
const count = (text: string, part: string): number => text.split(part).length - 1;

test('GF-1 the rule stands once, before the sentence it binds before, on the page of its own seat; with both off every page is as before', () => {
  seats(false, false);
  const off = missGroundLines('', true).join('\n');
  assert.ok(off.includes(DEFENDER_MISS_GROUND_WORDS) && off.includes(CHALLENGER_MISS_GROUND_WORDS) && !off.includes('WITHOUT FOOTING. This binds'));
  const block = formatKeystoneLines(keystoneLines(rounds, checklist));
  assert.ok(!block.includes('NOT ON THE POINT'));
  for (const side of SIDES) {
    only(side);
    const { rule, entry } = grantFootingWords(side);
    const on = missGroundLines('', true).join('\n');
    assert.equal(count(on, `${rule} An answer that takes up the words, and to which none of the three grounds applies, is graded "MEETS"`), 1);
    assert.equal(on.replace(`${rule} `, () => ''), off);
    assert.ok(!on.includes(grantFootingWords(other(side)).rule));
    const page = formatKeystoneLines(keystoneLines(rounds, checklist));
    assert.equal(count(page, entry), 1);
    assert.equal(page.split('\n\n').find(p => p.startsWith(`KEYSTONE ${KEY[other(side)]}`)), block.split('\n\n').find(p => p.startsWith(`KEYSTONE ${KEY[other(side)]}`)));
    assert.match(page, new RegExp(`for ${KEY[side]}: \\{"id".*NONE\\|NOT ON THE POINT.*"l4"`));
    assert.match(page, new RegExp(`for ${KEY[other(side)]}: \\{"id"(?!.*"l4":"<only)`));
  }
  assert.throws(() => withGrantFooting('no such sentence', 'CHALLENGER'), /does not hold once/);
});

test('GF-2 a line that takes back is no grant, what its block keeps is one under a new number, and the others keep theirs', () => {
  seats(false, false);
  for (const side of SIDES) assert.deepEqual(linesOf(side).grants.map((g: Any) => g.id), ['G1', 'G2', 'G3']);
  for (const side of SIDES) {
    only(side);
    assert.deepEqual(linesOf(side).grants.map((g: Any) => [g.id, g.round.slice(1), g.sentence]), [
      ['G1', 'R2', GRANT], ['G2', 'R2', 'I agree that she had not known a man then.'], ['G4', 'R4', 'My grant stays: he is of the fruit of the loins of David.'],
    ]);
    assert.deepEqual(linesOf(other(side)).grants.map((g: Any) => g.id), ['G1', 'G2', 'G3']);
  }
  assert.deepEqual(keptByBlocks('## A\nI withdraw it. I keep it. I keep D1 to D5. My keystone stays. The child remains the fruit of David.\n[L3] The word remains.\nI still affirm the oath.\n## B\nI still affirm the rest.', 'DEFENDER'), ['The child remains the fruit of David.', 'I still affirm the oath.']);
  assert.deepEqual(keptByBlocks('G9 [CR4] "CURED: I withdraw the line. My grant stays: he is of David."', 'CHALLENGER'), [], 'the words of the other side');
  const mixed = [{ id: 'G1', round: 'CR2', sentence: 'I grant the oath, and I withdraw the word.' }];
  assert.deepEqual(grantsWithoutTakenBack(mixed, {}, 'DEFENDER'), mixed);
});

const e = (line: string, words = `[R2] "${GRANT}"`, footing: Any = { l1: v('Romans 1:3'), l2: 'NOT LAID', l3: v('Hebrews 7:14') }): Any => ({ line, words, footing });
const OFF_POINT = e('G2', 'NOT ON THE POINT', { l1: 'x y', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'It speaks of another matter.' });
const NOF = (line: string): Any => e(line, `"${GRANT}"`, 'NO FOOTING');
const given = (side: Side, grants: Any[]): Any[] => [...linesOf(side).verses.map((r: string) => e(r)), ...grants];
const faults = (side: Side, grants: Any[]): string[] => keystoneFaults([{ id: KEY[side], keystone_lines: parseKeystoneEntries(given(side, grants)) }], [linesOf(side)], rounds).map(f => `${f.line}: ${f.reason}`);

test('GF-3 each printed grant has its entry, and one that is off the point gives its four layers', () => {
  for (const side of SIDES) {
    only(side);
    assert.deepEqual(faults(side, [e('G1'), OFF_POINT, e('G4')]), []);
    const end = ` ${grantFootingWords(side).leftOut}`;
    assert.deepEqual(faults(side, [e('G1')]), [`G2, G4: no entry for these printed grants.${end}`]);
    assert.deepEqual(faults(side, [e('NO GRANT', 'NONE')]), [`G1, G2, G4: no entry for these printed grants.${end}`]);
    for (const footing of ['NO FOOTING', { ...OFF_POINT.footing, l4: '' }, { ...OFF_POINT.footing, l4: 'NOT LAID' }, { ...OFF_POINT.footing, l2: '' }]) assert.match(faults(side, [e('G1'), e('G2', 'NOT ON THE POINT', footing), e('G4')]).join(), /^G2: NOT ON THE POINT is written without the four layers/);
    only(other(side));
    assert.deepEqual(faults(side, [e('G1')]), [], 'the other seat is as before');
  }
});

const asked = (side: Side, grants: Any[], list: Any = checklist): Any[] => grantFootingReturns([{ id: KEY[side], keystone_lines: parseKeystoneEntries(given(side, grants)) }], list, rounds);
test('GF-4 one return for each grant that reads NO FOOTING or NONE, with its blocks, each printed once; none where no verse is pressed', () => {
  for (const side of SIDES) {
    only(side);
    const r = side === 'DEFENDER' ? 'CR' : 'DR';
    const back = asked(side, [NOF('G1'), OFF_POINT, e('G4', 'NONE', 'NO FOOTING')]);
    assert.deepEqual(back.map(b => [b.id, b.grant, b.reads, b.also]), [[KEY[side], 'G1', 'NO FOOTING', [CHECK[side]]], [KEY[side], 'G4', 'NONE', [CHECK[side]]]]);
    assert.ok(back[0].line.startsWith(`The statement of ${KEY[side]} reads NO FOOTING on G1. The words of that grant stand in [${r}2], in this block, with the layers laid there: `));
    for (const part of [`[${r}2], block 1:\n## The seed`, `[${r}3], block 2:\nANSWER: Romans 1:3`, `[${r}4], block 3:\n## My open entry`]) assert.equal(count(back[0].line, part), 1, part);
    assert.match(back[1].line, /stand in \[.R4\], in this block, with the layers laid there: block 1, 2, 3 above\. Words that only set/);
    assert.ok(back.every(b => b.line.endsWith('This return asks for no particular grade.')));
    assert.deepEqual(asked(side, [NOF('G1')], { ...checklist, pressed_verses: [] }), []);
    assert.deepEqual(asked(side, [e('G1'), OFF_POINT, NOF('G3'), e('NO GRANT', 'NONE')]), [], 'shown, off the point, taken back');
    // A block is printed whole, as its side wrote it: the words of the other side that it quotes stay in it. A checklist with no links asks nothing.
    const quoted = `MEANS [${side === 'DEFENDER' ? 'DR' : 'CR'}2] P1: "The seed is told of the father."`;
    const whole = grantFootingReturns([{ id: KEY[side], keystone_lines: parseKeystoneEntries(given(side, [NOF('G1')])) }], checklist, { ...rounds, [`${r}3`]: rounds[`${r}3`].replace('\n', () => `\n${quoted}\n`) });
    assert.equal(count(whole[0].line, quoted), 1);
    assert.deepEqual(asked(side, [NOF('G1')], { links: [] }), []);
    only(other(side));
    assert.deepEqual(asked(side, [NOF('G1')]), []);
  }
});

test('GF-5 a grant in `answer_words` stands with its number or its round before it, for its own seat alone', () => {
  for (const side of SIDES) for (const on of [true, false]) {
    only(on ? side : other(side));
    const whole = `${rounds.CR2}`;
    assert.equal(answerWordsStand(GRANT, whole, rounds, side), true);
    for (const w of [`G1 "${GRANT}"`, `G1 [CR2]: ${GRANT}`, `[DR2] "${GRANT}"`]) assert.equal(answerWordsStand(w, whole, rounds, side), on || w.startsWith('['), w); // a round label alone is taken off by every word check since WALL-22521
    assert.equal(answerWordsStand('G1 "I grant that he is of the seed of Levi"', whole, rounds, side), false);
  }
});

test('GF-6 one entry that comes back leaves the others as they were given, and the mender of a sheet knows the fourth layer', () => {
  const was = given('DEFENDER', [NOF('G1'), e('G4')]);
  for (const side of SIDES) {
    only(side);
    const all = parseKeystoneEntries(was);
    assert.deepEqual(joinKeystoneEntries(all, parseKeystoneEntries([e('G1 [CR2]')])).map(x => [x.line, !!x.footing]), [...all.slice(0, -2).map(x => [x.line, true]), ['G1 [CR2]', true], ['G4', true]]);
    const merged = (s: Side): number => mergeLedgerPreservingEarlierValidGrades({ links: [{ id: KEY[s], side: s, status: 'STANDS', keystone_lines: all }], answer_checks: [], collisions: [] } as Any, { links: [{ id: KEY[s], side: s, status: 'STANDS', keystone_lines: parseKeystoneEntries([e('G1')]) }], answer_checks: [], collisions: [] } as Any)!.links[0].keystone_lines!.length;
    assert.deepEqual([merged(side), merged(other(side))], [all.length, 1]);
  }
  const text = JSON.stringify({ links: [{ id: 'D2', keystone_lines: [OFF_POINT], status: 'STANDS' }] });
  assert.equal(firstFault(text), null);
  seats(false, false);
  assert.equal(firstFault(text)?.kind, 'PLACE');
});

const layers = (a: string, b: string): Any => ({ l1: v(a), l2: 'NOT LAID', l3: v(b), links: { l1: 'It states it.', l3: 'It says the same.' }, l4: 'The step stands on the two rows.', statement: 'It stands on the two rows.' });
const sheet = (grants: Record<Side, Any[]>): Any => ({
  links: [...checklist.defender_links, ...checklist.challenger_links].map((l: Any) => ({ id: l.id, side: l.side, status: 'STANDS', layers: l.side === 'DEFENDER' ? layers('Romans 1:3', 'Hebrews 7:14') : layers('Luke 1:34', 'Matthew 1:25'), ...(l.is_keystone ? { keystone_lines: given(l.side, grants[l.side as Side]) } : {}) })),
  answer_checks: SIDES.map(side => ({ id: CHECK[side], side, verse: 'Romans 1:3', grade: 'MEETS', layers: layers('Romans 1:3', 'Hebrews 7:14') })),
  collisions: [],
});
async function judge(first: Any, back: Any, parts = false): Promise<{ sent: string[]; outcome: Any; logs: Any[] }> {
  const sent: string[] = [];
  const cfg = { seat: 'sol', fam: 'openai', api_model: 'judge-model' };
  const cp: Any = {
    run_token: 't', topic: 'x', rounds, canonical_checklist: checklist, call_costs: [], enforcer_log: [], bad_testimony_dashboard: null,
    request: { panel: { verdict_ledger_enabled: true, judge_statement: { enabled: false } } }, seats: { judges: [cfg], enforcer: null, reserve: null, alternates: [] },
    verse_sheets: { CR1: Object.entries(KJV).map(([r, text]) => ({ book: r.split(' ')[0], chapter: Number(r.match(/(\d+):/)![1]), verse: Number(r.split(':')[1]), text })) },
  };
  const transports: Any = {
    db: { rpc: async () => null, select: async () => [] },
    llm: { call: async (x: Any) => { sent.push(x.messages.at(-1).content); if (back instanceof Error) throw back; return { text: JSON.stringify(back), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } },
  };
  const p1: Any = await parseAndValidateWaveBjPass1(cp, cfg as Any, 'panel', JSON.stringify(first), [{ role: 'user', content: 'x' }], transports, 'PANEL_JUDGING', 'stop');
  if (!p1.outcome.step2_pending_defects?.length) return { sent, outcome: p1.outcome, logs: p1.logs };
  const r = await runWaveBjStep2RetryInFreshStep(cp, [{ ...p1.outcome, ...(parts ? { sheet_given_in_parts: true } : {}) }], transports, 'PANEL_JUDGING');
  return { sent, outcome: r.updatedOutcomes[0], logs: [...p1.logs, ...r.logs] };
}
const ALL = (first: Any = e('G1')): Any[] => [first, OFF_POINT, e('G4')];
const MISS = (side: Side): Any => ({
  id: CHECK[side], side, verse: 'Romans 1:3', grade: 'MISSES', layers: layers('Romans 1:3', 'Hebrews 7:14'),
  miss_ground: { link_words: side === 'DEFENDER' ? 'He is as declared' : 'She is as declared', case: 'NOT FOOTED', answer_words: `G1: "${GRANT}"`, not_shown: 'G1: no layer shows how the keystone agrees with it' },
  rows_answered: [{ rows: ['Romans 1:3', 'Hebrews 7:14'], answer: 'They give the seed.' }],
});
const linkBack = (side: Side, g: Any): Any => ({ id: KEY[side], side, status: 'STANDS', layers: side === 'DEFENDER' ? layers('Romans 1:3', 'Hebrews 7:14') : layers('Luke 1:34', 'Matthew 1:25'), keystone_lines: [g] });
const gradeOf = (o: Any, id: string): string => [...o.verdict_ledger.links, ...o.verdict_ledger.answer_checks].find((x: Any) => x.id === id).status ?? o.verdict_ledger.answer_checks.find((x: Any) => x.id === id).grade;
const both = (side: Side, mine: Any[]): Record<Side, Any[]> => ({ [side]: mine, [other(side)]: [e('G1'), e('G2'), e('G3')] }) as Record<Side, Any[]>;

test('GF-7 asked once: the miss and its entry are taken though no number was named, nothing else of the reply is, and the vote stays', async () => {
  for (const side of SIDES) for (const parts of [false, true]) {
    only(side);
    const more = { id: CHECK[other(side)], side: other(side), verse: 'Romans 1:3', grade: 'UNANSWERED', layers: layers('Romans 1:3', 'Hebrews 7:14') };
    const r = await judge(sheet(both(side, ALL(NOF('G1')))), { links: [linkBack(side, NOF('G1'))], answer_checks: [MISS(side), more], collisions: [] }, parts);
    assert.equal(r.sent.length, 1);
    assert.equal(count(r.sent[0], 'The statement of '), 1);
    assert.deepEqual([r.outcome.removed, gradeOf(r.outcome, CHECK[side]), gradeOf(r.outcome, CHECK[other(side)]), gradeOf(r.outcome, KEY[side])], [false, 'MISSES', 'MEETS', 'STANDS']);
    assert.equal(r.outcome.verdict_ledger.links.find((l: Any) => l.id === KEY[side]).keystone_lines.length, given(side, ALL()).length);
    assert.ok(r.logs.some(l => l.rule === 'STEP2-VALIDATE' && String(l.cure_reason).includes(`a grant without footing on: ${KEY[side]} G1`)));
    const broken = (s: Side): number => r.outcome.derived_outcome[s === 'DEFENDER' ? 'def_breakdown' : 'chal_breakdown'].total;
    assert.deepEqual([broken(side), broken(other(side))], [1, 0], 'the miss fails its keystone, once');
    const shown = await judge(sheet(both(side, ALL(NOF('G1')))), { links: [linkBack(side, e('G1'))], answer_checks: [], collisions: [] }, parts);
    assert.deepEqual([gradeOf(shown.outcome, CHECK[side]), shown.outcome.removed], ['MEETS', false]);
    const lost = await judge(sheet(both(side, ALL(NOF('G1')))), new Error('socket hang up'), parts);
    assert.deepEqual([gradeOf(lost.outcome, CHECK[side]), lost.outcome.removed], ['MEETS', false]);
  }
});

test('GF-8 a grant that was left out is asked for with the check on its point, and what it then reads does not throw the reply away', async () => {
  for (const side of SIDES) for (const parts of [false, true]) {
    only(side);
    const first = sheet(both(side, [OFF_POINT, e('G4')]));
    const r = await judge(first, { links: [linkBack(side, NOF('G1'))], answer_checks: [MISS(side)], collisions: [] }, parts);
    assert.ok(r.sent[0].includes(`no entry for this printed grant. ${grantFootingWords(side).leftOut}`));
    assert.deepEqual([r.outcome.removed, gradeOf(r.outcome, CHECK[side])], [false, 'MISSES']);
    const bare = await judge(first, { links: [linkBack(side, NOF('G1'))], answer_checks: [], collisions: [] }, parts);
    assert.deepEqual([bare.outcome.removed, gradeOf(bare.outcome, CHECK[side])], [false, 'MEETS']);
  }
});

test('GF-10 a left-out grant beside a fault of form at another item: the entry and its miss are taken, and the keystone fails', async () => {
  for (const side of SIDES) for (const parts of [false, true]) {
    only(side);
    process.env.CIRCULAR_GROUND_QUOTED_ENABLED = 'true';
    const first = sheet(both(side, [OFF_POINT, e('G4')]));
    const sound = first.links.find((l: Any) => l.side === side && l.id !== KEY[side]);
    const faulty = { ...first, links: first.links.map((l: Any) => (l === sound ? { ...l, status: 'UNFOOTED_L4', reason: 'The step is circular.' } : l)) };
    const r = await judge(faulty, { links: [sound, linkBack(side, NOF('G1'))], answer_checks: [MISS(side)], collisions: [] }, parts);
    process.env.CIRCULAR_GROUND_QUOTED_ENABLED = '';
    assert.ok(r.sent[0].includes('says that a step is circular') && r.sent[0].includes('no entry for this printed grant.'));
    const entry = r.outcome.verdict_ledger.links.find((l: Any) => l.id === KEY[side]).keystone_lines.find((x: Any) => x.line === 'G1');
    assert.deepEqual([r.outcome.removed, gradeOf(r.outcome, sound.id), gradeOf(r.outcome, CHECK[side]), entry?.footing], [false, 'STANDS', 'MISSES', null]);
    assert.equal(r.outcome.derived_outcome[side === 'DEFENDER' ? 'def_breakdown' : 'chal_breakdown'].total, 1, 'the miss fails its keystone');
  }
});

test('GF-9 the return is an ask and no fault: no vote is lost by it, and its form holds the answer checks', () => {
  const d: Any = { item_id: 'D2', code: 'GRANT_FOOTING_RETURN', reason: 'The statement of D2 reads NONE on G1. x', send_line: 'x', also_ids: ['V1'] };
  assert.ok(isOpenCaseReturnDefect(d) && isUndecidedPressesReturnDefect(d));
  assert.equal(grantFootingLeft([d]), '; a grant without footing on: D2 G1');
  assert.equal(grantFootingLeft([]), '');
  const page = (x: Any): string => buildVerdictLedgerRetryUserPrompt([x], true, { onlyItemsAtFault: true, resultStatement: false });
  assert.notEqual(page(d), page({ ...d, also_ids: undefined }));
});
