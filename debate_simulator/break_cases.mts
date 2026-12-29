// Cases for a break at a verse whose answer is graded MEETS (D 1), each asked of the Defender and of the Challenger. No model. node --experimental-strip-types --no-warnings break_cases.mts <commit> [part of a case name]
// From W4, Wall 20952 E, and W2, Wall 20963 E; BM5 to BM8 are Worker_E's own; BM9 is from AG, Wall 20974 B 4, and W4, Wall 20976 B; BM10 to BM13 from AG, Wall 20987 B 2 to 5, asked by W4, Wall 20988 A; BM14 and BM15 from AG, Wall 20995 A 3; BM16 asked by W2, Wall 21000 C; BM17 from AG, Wall 21002; BM18 from AG, Wall 21014. (r) is a right break that must stand and fail its link; (w) one that must be asked for and fail no link.
// The words in the rounds are made up and say nothing on doctrine: the press says the barn stood before the elder brother was born, so the link that he built it cannot agree with it, and the answer (he mended it) takes the press up and leaves it standing.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { engineDir } from './lib/engine.mts';
const [commit, only = ''] = process.argv.slice(2); const { dir, sha } = engineDir(commit); const E = join(dir, 'supabase/functions/debate-engine-ts');
const say = console.log.bind(console); console.log = console.warn = console.error = () => {};
const load = (p: string) => import(pathToFileURL(join(E, p)).href);
const U: any = await load('core/undecided_presses.ts'); const V: any = await load('core/verdict_ledger.ts'), D: any = await load('core/missed_press_defender.ts'), C: any = await load('core/missed_press_challenger.ts');

type Side = 'DEFENDER' | 'CHALLENGER';
const BOTH: Side[] = ['DEFENDER', 'CHALLENGER'];
const own = (s: Side) => `BREAK_BY_MEANING_${s}_ENABLED`;
const other = (s: Side): Side => s === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
/** Every setting on for both seats, but for those named in `off`. */
function env<T>(off: string[], f: () => T): T {
  const all: Record<string, string> = { UNDECIDED_PRESSES_FINAL_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true' };
  for (const s of BOTH) Object.assign(all, { [`MISSED_PRESS_FAILS_${s}_LINK_ENABLED`]: 'true', [`MISSED_PRESS_WORDS_${s}_ENABLED`]: 'true', [`MISS_GROUND_${s}_ENABLED`]: 'true', [own(s)]: 'true' });
  for (const o of off) all[o] = 'false';
  const old = Object.fromEntries(Object.keys(all).map(k => [k, process.env[k]])); Object.assign(process.env, all);
  try { return f(); } finally { for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
}
const LINK = 'The barn was built by the elder brother', LINK2 = 'The well was dug in the dry year', MEANS = 'the barn stood before the elder brother was born', SAID = 'The elder brother mended the barn in that year';
const PRESS = 'Leviticus 19:19', L1V = 'Deuteronomy 22:9';
const letters = (s: Side) => s === 'DEFENDER' ? { d: 'D', k: 'CR', o: 'DR' } : { d: 'C', k: 'DR', o: 'CR' };
const roundsOf = (s: Side, more: Record<string, string> = {}): Record<string, string> => { const { d, k, o } = letters(s), n = letters(other(s));
  return { [`${k}1`]: `## DECLARED CHAIN\n${d}1: ${LINK}.\n${d}2: ${LINK2}.\n`, [`${o}1`]: `## DECLARED CHAIN\n${n.d}1: The mill stood empty.\n${n.d}2: The bridge was of stone.\n`,
    [`${o}2`]: `LINK 1: ${PRESS} -- MEANS: ${MEANS}.\n\nLINK 1: ${L1V} -- MEANS: the field was sown before the barn.\n`,
    [`${k}2`]: `## ANSWER: ${PRESS}\n[L1] Leviticus 19:19 "Ye shall keep my statutes."\n[L3] Genesis 1:24 "after his kind".\n[L4] ${SAID}.\n\n## ANSWER: ${L1V}\n[L1] Deuteronomy 22:9 "Thou shalt not sow thy vineyard with divers seeds".\n[L3] Genesis 1:12 "herb yielding seed after his kind".\n[L4] The field was sown in the same year as the barn.\n`,
    [`${k}3`]: `## ANSWER: ${PRESS}\n[L1] Leviticus 19:19 "Ye shall keep my statutes."\n[L3] 1 Corinthians 15:39 "All flesh is not the same flesh".\n`, [`${o}3`]: '', [`${k}4`]: '', [`${o}4`]: '', ...more }; };
/** With `twice` the pressed verse is pressed on the second link of the same side too, as V4. */
let twice = false; const WELL = 'the well was full before the dry year';
const both = <T,>(f: () => T): T => { twice = true; try { return f(); } finally { twice = false; } };
const listOf = (s: Side): any => { const { d } = letters(s), n = letters(other(s)); const link = (x: string, i: number, side: Side, claim: string) => ({ id: `${x}${i}`, side, num: i, claim, is_keystone: i === 2 });
  const mine = [link(d, 1, s, LINK), link(d, 2, s, LINK2)], theirs = [link(n.d, 1, other(s), 'The mill stood empty'), link(n.d, 2, other(s), 'The bridge was of stone')];
  const col = (id: string, side: Side, l: string, verse: string) => ({ id, verse, verses: [verse], target_side: side, def_link: side === 'DEFENDER' ? l : null, chal_link: side === 'CHALLENGER' ? l : null });
  return { defender_links: s === 'DEFENDER' ? mine : theirs, challenger_links: s === 'DEFENDER' ? theirs : mine,
    pressed_verses: [{ id: 'V1', side: s, verse: PRESS, means: MEANS, target_link: `${d}1` }, { id: 'V2', side: s, verse: L1V, means: 'the field was sown before the barn', target_link: `${d}1` }, { id: 'V3', side: other(s), verse: PRESS, means: 'the mill was full', target_link: `${n.d}1` }, ...(twice ? [{ id: 'V4', side: s, verse: PRESS, means: WELL, target_link: `${d}2` }] : [])],
    collisions: [col('P1', s, `${d}1`, PRESS), col('P2', s, `${d}2`, PRESS), col('P3', other(s), `${n.d}1`, PRESS)] }; };
const LAY = { l1: 'Leviticus 19:19 "Ye shall keep my statutes."', l2: 'H2708 chuqqah: statute', l3: 'Genesis 1:11 "whose seed is in itself"', links: { l1: 'It names the statutes.', l2: 'The word is of a rule.', l3: 'It names the kinds.' }, l4: 'What stood before his birth was not built by him.' };
const ROWS = [{ rows: ['Genesis 1:24', '1 Corinthians 15:39'], answer: 'They name kinds, and neither gives a builder before his birth.' }];
const ROWS_L1 = [...ROWS, { rows: ['Genesis 1:12'], answer: 'It names the herb of the field, and no builder.' }];
const WHOLE = { rows_answered: ROWS };
const brk = (s: Side, p: any = {}, id = 'P1', l = 1): any => { const x = `${letters(s).d}${l}`; return { id, grade: `${s}_LINK_BROKEN`, def_link: s === 'DEFENDER' ? x : null, chal_link: s === 'CHALLENGER' ? x : null, verse: PRESS, pressed_verse: 'Leviticus 19:19 "Ye shall keep my statutes."', quoted_answer: SAID,
  why_not_fit: `The meaning shown is that ${MEANS}. A builder is born before he builds, so the link cannot agree with it. That he mended the barn meets nothing of this.`, layers: LAY, statement: 'The link cannot agree with the verse.', ...p }; };
const sheetOf = (s: Side, cols: any[], g: Record<string, any> = {}): any => { const list = listOf(s); const check = (v: any) => ({ id: v.id, side: v.side, verse: v.verse, grade: 'MEETS', quoted_answer: SAID, statement: 'It takes the press up.', layers: LAY, ...(typeof g[v.id] === 'string' ? { grade: g[v.id] } : g[v.id]) });
  return V.parseJudgeLedgerJson(JSON.stringify({ links: [...list.defender_links, ...list.challenger_links].map((l: any) => ({ id: l.id, side: l.side, status: 'STANDS', layers: LAY, statement: 'It stands on its rows.' })), answer_checks: list.pressed_verses.map(check).filter((v: any) => v.grade), collisions: cols }), list); };
const isOn = (n: string) => process.env[n] === 'true';
const derive = (s: Side, l: any, r: any): any => { const list = listOf(s); return V.deriveSeatOutcome(l, { ...(isOn('MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED') ? { defender_presses_on_links: D.pressesOnDefenderLinks(list) } : {}), ...(isOn('MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED') ? { challenger_presses_on_links: C.pressesOnChallengerLinks(list) } : {}),
  ...(isOn('MISS_GROUND_DEFENDER_ENABLED') ? { defender_miss_ground_rounds: r } : {}), ...(isOn('MISS_GROUND_CHALLENGER_ENABLED') ? { challenger_miss_ground_rounds: r } : {}), ...(isOn(own('DEFENDER')) ? { defender_break_rounds: r } : {}), ...(isOn(own('CHALLENGER')) ? { challenger_break_rounds: r } : {}),
  // The name AG proposes (Wall 20995): the presses for the rule on a break, whether or not the count of a missed press is on. A build that names it otherwise needs this line changed.
  ...(isOn(own('DEFENDER')) ? { defender_break_presses: D.pressesOnDefenderLinks(list) } : {}), ...(isOn(own('CHALLENGER')) ? { challenger_break_presses: C.pressesOnChallengerLinks(list) } : {}) }); };
const total = (d: any, s: Side): number => (s === 'DEFENDER' ? d.def_breakdown : d.chal_breakdown).total;
const returns = (s: Side, l: any, r: any): any[] => V.validateJudgeLedger(l, r, undefined, listOf(s)).defects.filter((d: any) => /INTERNAL_CONTRADICTION|BREAK_NOT_SHOWN/.test(d.code));
/** What the sheet gets back, and how many links of the seat fail. */
const out = (s: Side, l: any, r = roundsOf(s)): string => `${returns(s, l, r).map(d => `${d.item_id} ${/NOT_SHOWN/.test(d.code) ? 'asked' : 'REFUSED'}`).join(', ') || 'nothing asked'}; ${total(derive(s, l, r), s)} failed`;
const STANDS = 'nothing asked; 1 failed', ASKED = 'P1 asked; 0 failed';
const open = (s: Side): any => brk(s, { grade: 'UNDERDETERMINED', reason: `OPEN: (a) ${MEANS}, and the well is of another year.`, why_not_fit: '' }, 'P2', 2);
/** The break rests on Deuteronomy 22:9 at its [L1], graded MEETS; the pressed verse has no grade of its own on the sheet. */
const atL1 = (p: any = {}): any => ({ layers: { ...LAY, l1: 'Deuteronomy 22:9 "Thou shalt not sow thy vineyard with divers seeds"' }, ...p });
const NO_V1 = { V1: { grade: '' } };
const NONE = { grade: 'MISSES', miss_ground: { link_words: 'NONE' }, rows_answered: [] };

const missOn = (link_words: string, press_words: string) => ({ grade: 'MISSES', miss_ground: { link_words, case: 'NOT TAKEN UP', press_words }, rows_answered: [{ rows: ROWS[0].rows, words: 'after his kind', answer: 'It names kinds.' }] });
const MISS1 = missOn(LINK, 'before the elder brother was born'), MISS2 = missOn(LINK2, WELL);
/** The same sheet, with one of its entries marked as not entered for want of layers. */
const notEntered = (l: any, kind: 'links' | 'answer_checks' | 'collisions', id: string): any => { l[kind].find((x: any) => x.id === id).not_entered_no_layers = true; return l; };
const linkAs = (s: Side, status: string): any => { const l = sheetOf(s, [brk(s)]); l.links.find((x: any) => x.id === `${letters(s).d}1`).status = status; return l; };

const centralRows = (s: Side, rows: any[]): string => { const it = (grade: string, more: any = {}) => ({ id: 'P1', kind: 'collision', grade, layers: LAY, reason: 'x', ...more });
  const got = U.mergeCentralEnforcerUndecidedReturn([it('UNDERDETERMINED')], { items: [it(`${s}_LINK_BROKEN`, { rows_answered: rows })] }, ['P1']).items[0]; return (got.rows_answered || []).flatMap((r: any) => r.rows).join(', ') || 'none'; };

/** What the sheet holds after the judge's answer to Final Oversight, and after its one return. */
const overseen = (s: Side, id: string, kind: string, from: string, one: any, two?: any): any => { const list = listOf(s), read = (x: any) => JSON.stringify({ oversight_answers: [{ item_id: id, ...x }] }); const first = V.parseJudgeOversightAnswersJson(read(one), list), last = two ? V.oversightAnswersOfReturn(read(two), first, list) : first;
  const sheet = kind === 'collision' ? sheetOf(s, [brk(s, { grade: from })]) : sheetOf(s, [], { V1: from }); const r = V.applyJudgeOversightAnswers(sheet, [{ seat: 'spark', item_id: id, kind, current_grade: from, verdict: 'VETO', reason: 'x' }], last, { rounds: roundsOf(s), checklist: list });
  const x = [...r.ledger.answer_checks, ...r.ledger.collisions].find((y: any) => y.id === id); return `${x.grade}: ${(x.layers?.rows_answered || ['none']).join(', ')}`.replace(s, 'THIS'); };
const WORDS = { words: 'The link cannot agree with the verse, on the rows laid beside it.' }, NAMED = 'THIS_LINK_BROKEN: Genesis 1:24, 1 Corinthians 15:39';

type Case = { id: string; what: string; want: string; run: (s: Side) => string };
const CASES: Case[] = [
  { id: 'BM1-r', what: 'the sound break at a MEETS, shown whole: it stands and fails its link', want: STANDS, run: s => env([], () => out(s, sheetOf(s, [brk(s, WHOLE)]))) },
  { id: 'BM1-off', what: "the same with this seat's rule off and the other seat's on: refused, as on live", want: 'P1 REFUSED; 1 failed', run: s => env([own(s)], () => out(s, sheetOf(s, [brk(s, WHOLE)]))) },
  { id: 'BM2-r', what: 'the same verse is open on a second link (20952 E i): the break stands and fails the one link', want: STANDS, run: s => env([], () => out(s, sheetOf(s, [brk(s, WHOLE), open(s)]))) },
  { id: 'BM2-w', what: 'the same, and the break names none of the laid rows', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s), open(s)]))) },
  { id: 'BM3-r', what: 'the [L1] verse is not the pressed verse and is graded MEETS (20952 E ii); the rows laid at both verses are named', want: STANDS, run: s => env([], () => out(s, sheetOf(s, [brk(s, atL1({ rows_answered: ROWS_L1 }))], NO_V1))) },
  { id: 'BM3-w1', what: 'the same without `why_not_fit`', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s, atL1({ rows_answered: ROWS_L1, why_not_fit: '' }))], NO_V1))) },
  { id: 'BM3-w2', what: 'the same, and the row laid at the [L1] verse, the one graded MEETS, is not named', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s, atL1({ rows_answered: ROWS }))], NO_V1))) },
  { id: 'BM3-w3', what: 'the return names the verse that was graded MEETS, not one that was not', want: L1V, run: s => env([], () => { const l = sheetOf(s, [brk(s, atL1({ why_not_fit: '' }))], NO_V1); return /at (.+?), where you graded/.exec(returns(s, l, roundsOf(s))[0]?.send_line || '')?.[1] || 'no return'; }) },
  { id: 'BM3-w4', what: 'the pressed verse and the [L1] verse are both graded MEETS, and only the rows of the pressed verse are named', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s, atL1({ rows_answered: ROWS }))]))) },
  { id: 'BM3-r2', what: 'the same with the rows of both named', want: STANDS, run: s => env([], () => out(s, sheetOf(s, [brk(s, atL1({ rows_answered: ROWS_L1 }))]))) },
  { id: 'BM5-r3', what: 'the row laid only in the close is named too: a break that names every row laid stands', want: STANDS, run: s => env([], () => out(s, sheetOf(s, [brk(s, { rows_answered: [...ROWS, { rows: ['Genesis 1:12'], answer: 'It names the herb.' }] })]), roundsOf(s, { [`${letters(s).k}4`]: `## ANSWER: ${PRESS}\n[L1] Leviticus 19:19 "Ye shall keep my statutes."\n[L3] Genesis 1:12 "herb yielding seed after his kind".\n` }))) },
  { id: 'BM6-w4', what: 'the [L1] verse is graded MISSES with a whole ground whose words are those of the other link: that miss fails nothing here, so it carries no break here', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s, atL1())], { V2: { grade: 'MISSES', miss_ground: { link_words: LINK2, case: 'NOT TAKEN UP', press_words: 'the field was sown before the barn' }, rows_answered: [{ rows: ['Genesis 1:12'], words: 'herb yielding seed after his kind', answer: 'It names the herb.' }] } }))) },
  { id: 'BM4-w1', what: 'no `why_not_fit`', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s, { ...WHOLE, why_not_fit: '' })]))) },
  { id: 'BM4-w2', what: 'no `quoted_answer`', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s, { ...WHOLE, quoted_answer: '' })]))) },
  { id: 'BM4-w3', what: 'the row laid in Round 3 is left out', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s, { rows_answered: [{ rows: ['Genesis 1:24'], answer: 'It names a kind.' }] })]))) },
  { id: 'BM4-w4', what: 'the rows are named with no answer beside them', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s, { rows_answered: [{ rows: ROWS[0].rows, answer: '' }] })]))) },
  { id: 'BM4-r', what: 'the rows are named one by one, with their words quoted after the reference', want: STANDS, run: s => env([], () => out(s, sheetOf(s, [brk(s, { rows_answered: [{ rows: ['Genesis 1:24 "after his kind"'], answer: 'It names a kind.' }, { rows: ['1 Corinthians 15:39 "All flesh is not the same flesh"'], answer: 'It names flesh.' }] })]))) },
  { id: 'BM5-r1', what: 'two rows of one chapter named the short way, "Numbers 1:2, 18": a sound break does not fall for the way it is written', want: STANDS, run: s => env([], () => out(s, sheetOf(s, [brk(s, { rows_answered: [...ROWS, { rows: ['Numbers 1:2, 18'], answer: 'They name the count of the house.' }] })]), roundsOf(s, { [`${letters(s).k}3`]: `## ANSWER: ${PRESS}\n[L1] Leviticus 19:19 "Ye shall keep my statutes."\n[L3] 1 Corinthians 15:39 "All flesh is not the same flesh".\n[L3] Numbers 1:2 "by the house of their fathers".\n[L3] Numbers 1:18 "they declared their pedigrees".\n` }))) },
  { id: 'BM5-r2', what: 'the verse was never answered: the break needs no rows', want: STANDS, run: s => env([], () => out(s, sheetOf(s, [brk(s, { quoted_answer: 'UNANSWERED' })], { V1: 'UNANSWERED' }), roundsOf(s, { [`${letters(s).k}2`]: '', [`${letters(s).k}3`]: '' }))) },
  { id: 'BM6-w1', what: 'the pressed verse is graded MEETS; the break is not shown, and rests on an [L1] verse graded MISSES with ground NONE, a miss that fails no link', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s, atL1())], { V2: NONE }))) },
  { id: 'BM6-w2', what: 'the pressed verse itself is graded MISSES with ground NONE, and the break there is not shown', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s)], { V1: NONE }))) },
  { id: 'BM6-w3', what: 'the same where the groundless MISSES stands at a verse of the [L3] of the break (W4, Wall 20979 B 1)', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s, { layers: { ...LAY, l3: 'Deuteronomy 22:9 "Thou shalt not sow thy vineyard with divers seeds"' } })], { V2: NONE }))) },
  { id: 'BM6-off', what: "the same as BM6-w1 with this seat's ground setting off: a MISSES carries the break as on live (W4, Wall 20979 B 3)", want: STANDS, run: s => env([`MISS_GROUND_${s}_ENABLED`, `MISSED_PRESS_FAILS_${s}_LINK_ENABLED`], () => out(s, sheetOf(s, [brk(s, atL1())], { V2: 'MISSES' }))) },
  { id: 'BM6-r', what: 'the same, and that MISSES shows its ground: it carries the break', want: STANDS, run: s => env([], () => out(s, sheetOf(s, [brk(s, atL1())], { V2: { grade: 'MISSES', miss_ground: { link_words: LINK, case: 'NOT TAKEN UP', press_words: 'the field was sown before the barn' }, rows_answered: [{ rows: ['Genesis 1:12'], words: 'herb yielding seed after his kind', answer: 'It names the herb.' }] } }))) },
  { id: 'BM9-w1', what: 'the break is not shown, and the [L1] verse is graded MISSES in a check that is not entered: that check clears nothing', want: ASKED, run: s => env([], () => { const l = sheetOf(s, [brk(s, atL1())], { V2: 'MISSES' }); l.answer_checks.find((a: any) => a.id === 'V2').not_entered_no_layers = true; return out(s, l); }) },
  { id: 'BM9-r1', what: 'the verse has no answer check on the sheet and is open on a second link: a break shown whole stands on the first', want: STANDS, run: s => env([], () => out(s, sheetOf(s, [brk(s, WHOLE), open(s)], NO_V1))) },
  { id: 'BM9-r2', what: 'a break on a link that is conceded already: the judge is asked for nothing, and the link counts once', want: STANDS, run: s => env([], () => { const l = sheetOf(s, [brk(s)]); l.links.find((x: any) => x.id === `${letters(s).d}1`).status = 'CONCEDED'; return out(s, l); }) },
  { id: 'BM10-r', what: 'one verse pressed on two links: MISSES with its ground on the link of the break, MEETS on the other: that miss carries the break', want: STANDS, run: s => both(() => env([], () => out(s, sheetOf(s, [brk(s)], { V1: MISS1 })))) },
  { id: 'BM10-w', what: 'the same turned round: MEETS on the link of the break, MISSES with its ground on the other: the break is asked for, and only the other link fails', want: 'P1 asked; 1 failed', run: s => both(() => env([], () => out(s, sheetOf(s, [brk(s)], { V4: MISS2 })))) },
  { id: 'BM11-w1', what: 'the link is graded UNFOOTED_L4 in an entry that was not entered: it carries no break', want: ASKED, run: s => env([], () => out(s, notEntered(linkAs(s, 'UNFOOTED_L4'), 'links', `${letters(s).d}1`))) },
  { id: 'BM11-w2', what: 'the same with CONCEDED', want: ASKED, run: s => env([], () => out(s, notEntered(linkAs(s, 'CONCEDED'), 'links', `${letters(s).d}1`))) },
  { id: 'BM12-w', what: 'no check at the verse, and it is open on a second link: a break that is not shown is asked for', want: ASKED, run: s => env([], () => out(s, sheetOf(s, [brk(s), open(s)], NO_V1))) },
  { id: 'BM12-r', what: 'the same, and that open press was not entered: it locks nothing', want: STANDS, run: s => env([], () => out(s, notEntered(sheetOf(s, [brk(s), open(s)], NO_V1), 'collisions', 'P2'))) },
  { id: 'BM13-r', what: 'the MEETS at the verse was not entered, and the break is shown whole: it is not refused as a contradiction', want: STANDS, run: s => env([], () => out(s, notEntered(sheetOf(s, [brk(s, WHOLE)]), 'answer_checks', 'V1'))) },
  { id: 'BM14-r', what: "BM10-r with this seat's count of a missed press off: what the judge is asked and what the count does agree", want: STANDS, run: s => both(() => env([`MISSED_PRESS_FAILS_${s}_LINK_ENABLED`], () => out(s, sheetOf(s, [brk(s)], { V1: MISS1 })))) },
  { id: 'BM15-r', what: 'the judge breaks the link in its answer to Final Oversight, and gives the rows on the return, without the grade again: the rows are kept', want: 'Genesis 1:24, 1 Corinthians 15:39', run: s => env([], () => { const ask = (x: any) => JSON.stringify({ oversight_answers: [{ item_id: 'P1', ...x }] }), list = listOf(s);
    const first = V.parseJudgeOversightAnswersJson(ask({ answer: 'CORRECTED', grade: `${s}_LINK_BROKEN`, quoted_answer: SAID, why_not_fit: brk(s).why_not_fit, layers: LAY }), list);
    return (V.oversightAnswersOfReturn(ask({ words: 'The link cannot agree with the verse.', layers: LAY, rows_answered: ROWS }), first, list)[0]?.layers?.rows_answered || ['none']).join(', '); }) },
  { id: 'BM16-r', what: 'the Central Enforcer leaves the press undecided, is asked again and breaks the link with its rows named: they are kept (W2, Wall 21000 C 4). It is never asked again about a break', want: 'Genesis 1:24, 1 Corinthians 15:39', run: s => env([], () => centralRows(s, ROWS)) },
  { id: 'BM17-w', what: "a break of this seat's link becomes a break of the other seat's: the rows named for this seat do not go with it (AG, Wall 21002, 3)", want: 'none', run: s => env([], () => { const c: any = brk(s, { layers: { ...LAY, rows_answered: ROWS[0].rows } }); V.clearStaleGradeWordsOnChange('collision', c, `${s}_LINK_BROKEN`, `${other(s)}_LINK_BROKEN`); return (c.layers.rows_answered || ['none']).join(', '); }) },
  { id: 'BM18a-r', what: 'Final Oversight: KEPT with its layers and another grade beside it; on the return KEPT again, a third grade beside it, and the rows without the layers: both stand (AG, Wall 21014, 2)', want: NAMED, run: s => env([], () => overseen(s, 'P1', 'collision', `${s}_LINK_BROKEN`, { answer: 'KEPT', grade: 'STANDS', layers: LAY }, { answer: 'KEPT', grade: 'UNDERDETERMINED', ...WORDS, ...WHOLE })) },
  { id: 'BM18b-r', what: 'the same with no grade named beside either', want: NAMED, run: s => env([], () => overseen(s, 'P1', 'collision', `${s}_LINK_BROKEN`, { answer: 'KEPT', layers: LAY }, { answer: 'KEPT', ...WORDS, ...WHOLE })) },
  { id: 'BM18c-r', what: 'Final Oversight: CORRECTED to a break, with a stray `new_grade` beside the grade: the rows stand (AG, Wall 21014, 1b)', want: NAMED, run: s => env([], () => overseen(s, 'P1', 'collision', 'UNDERDETERMINED', { answer: 'CORRECTED', grade: `${s}_LINK_BROKEN`, new_grade: 'STANDS', pressed_verse: 'Leviticus 19:19 "Ye shall keep my statutes."', quoted_answer: SAID, why_not_fit: brk(s).why_not_fit, layers: LAY, ...WORDS, ...WHOLE })) },
  { id: 'BM18-w', what: 'KEPT on a MISSES, with a break named beside it and rows: the rows of a break do not come to stand on an answer check (AG, Wall 21014, 1c)', want: 'MISSES: none', run: s => env([], () => overseen(s, 'V1', 'answer_check', 'MISSES', { answer: 'KEPT', grade: `${s}_LINK_BROKEN`, layers: LAY, ...WORDS, ...WHOLE })) },
  { id: 'BM7-w', what: "each seat has an unshown break: this seat's return and mark name its own break; with its own rule alone on, the other seat's is refused as on live", want: 'P1 asked, P3 REFUSED', run: s => env([own(other(s))], () => { const l = sheetOf(s, [brk(s), brk(other(s), {}, 'P3')]); return returns(s, l, roundsOf(s)).map(d => `${d.item_id} ${/NOT_SHOWN/.test(d.code) ? 'asked' : 'REFUSED'}`).sort().join(', '); }) },
  { id: 'BM7-s', what: "the other seat's count is the same with this seat's rule on and off", want: 'same', run: s => { const n = (off: string[]) => env(off, () => total(derive(s, sheetOf(s, [brk(s), brk(other(s), {}, 'P3')]), roundsOf(s)), other(s))); return n([own(other(s))]) === n([own(s), own(other(s))]) ? 'same' : 'moved'; } },
  { id: 'BM8-w', what: 'an unshown break is marked on the sheet and counted for this seat alone', want: 'marked; counted 1', run: s => env([], () => { const l = sheetOf(s, [brk(s)]), t: string = V.renderLedgerMarkdown('x', l, derive(s, l, roundsOf(s))); return `${/P1: .*\[BREAK NOT SHOWN/.test(t) ? 'marked' : 'not marked'}; ${new RegExp(`BREAKS that fail no link, not shown: ${s} 1$`, 'm').test(t) ? 'counted 1' : 'not counted'}`; }) },
];
const list = CASES.filter(c => c.id.includes(only)); let bad = 0; const by: Record<Side, number> = { DEFENDER: 0, CHALLENGER: 0 };
say(`A BREAK AT A MEETS, ${list.length} cases for each seat, no model. Engine ${sha}`);
for (const c of list) { const got = BOTH.map(s => { let r: string; try { r = c.run(s); } catch (e: any) { r = `ERROR ${String(e.message).slice(0, 160)}`; } if (r !== c.want) { bad++; by[s]++; } return { s, r, ok: r === c.want }; });
  say(`${got.every(g => g.ok) ? 'passes' : 'FAILS '} ${c.id.padEnd(8)} ${c.what}${got.filter(g => !g.ok).map(g => `\n           ${g.s}: want ${c.want}, is ${g.r}`).join('')}`); }
say(`NOT MET: ${by.DEFENDER} for the Defender, ${by.CHALLENGER} for the Challenger.`); process.exitCode = bad ? 1 : 0;
