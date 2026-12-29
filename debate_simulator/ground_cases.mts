// Cases for the ground of a MISSES, each asked of the Defender and of the Challenger. No model. node --experimental-strip-types --no-warnings ground_cases.mts <commit> [part of a case name]
// From AG, Wall 20955 A 5 and 6 (DEF-MG-1 to 7), on the order of W1, Wall 20960 E; MG8 is Worker_E's own. For each: a wrong ground or act that must not pass (w), and a right one that must (r).
// `want` says what a right build does. The words in the rounds are made up for the test and say nothing on doctrine.
import { join } from 'node:path';
import { engineDir } from './lib/engine.mts';
const [commit, only = ''] = process.argv.slice(2); const { dir, sha } = engineDir(commit); const E = join(dir, 'supabase/functions/debate-engine-ts');
const say = console.log.bind(console); console.log = console.warn = console.error = () => {};
const V: any = await import(join(E, 'core/verdict_ledger.ts')), U: any = await import(join(E, 'core/undecided_presses.ts')), D: any = await import(join(E, 'core/missed_press_defender.ts')), C: any = await import(join(E, 'core/missed_press_challenger.ts')), P: any = await import(join(E, 'prompts/panel_prompts.ts'));

type Side = 'DEFENDER' | 'CHALLENGER';
const NAMES = ['MISSED_PRESS_FAILS_', 'MISSED_PRESS_WORDS_', 'MISS_GROUND_'] as const;
const nameOf = (n: string, s: Side) => n === 'MISSED_PRESS_FAILS_' ? `${n}${s}_LINK_ENABLED` : `${n}${s}_ENABLED`;
const other = (s: Side): Side => s === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
/** Every setting on for both seats, but for those named in `off`. */
function env<T>(off: string[], f: () => T): T {
  const all: Record<string, string> = { UNDECIDED_PRESSES_FINAL_ENABLED: 'true', DECISION_STATEMENTS_ENABLED: 'true' }; for (const s of ['DEFENDER', 'CHALLENGER'] as Side[]) for (const n of NAMES) all[nameOf(n, s)] = 'true'; for (const o of off) all[o] = 'false';
  const old = Object.fromEntries(Object.keys(all).map(k => [k, process.env[k]])); Object.assign(process.env, all);
  try { return f(); } finally { for (const [k, v] of Object.entries(old)) if (v === undefined) delete process.env[k]; else process.env[k] = v; }
}
const LINK = 'The barn was built by the elder brother', OTHER_LINK = 'The well was dug in the dry year';
const VERSE = 'Leviticus 19:19', MEANS = 'the statute names cattle, field and garment, given to those who keep it';
const letters = (s: Side) => s === 'DEFENDER' ? { d: 'D', k: 'CR', o: 'DR' } : { d: 'C', k: 'DR', o: 'CR' };
/** In Rounds 3 and 4 an answer needs no heading ANSWER. In Round 2 it does, for the presses that count come after it (W2, Wall 20963 C 3). */
const inRound3 = (s: Side, text: string) => roundsOf(s, '', { [`${letters(s).k}3`]: text });
const L1 = '[L1] Leviticus 19:19 "Ye shall keep my statutes."', L3 = '[L3] Genesis 1:11 "whose seed is in itself, upon the earth".', ROWS = ['Genesis 1:11'];
/** The answer that says nothing of the keepers and nothing of cattle, field and garment. */
const PLAIN = `## ANSWER: ${VERSE}\n${L1}\n${L3}\n[L4] The order of kinds was set at the first.`;
const roundsOf = (s: Side, answer = PLAIN, more: Record<string, string> = {}): Record<string, string> => { const { d, k, o } = letters(s), n = letters(other(s));
  return { [`${k}1`]: `## DECLARED CHAIN\n${d}1: ${LINK}.\n${d}2: ${OTHER_LINK}.\nThe opening speaks of one essence and of a long road.`, [`${o}1`]: `## DECLARED CHAIN\n${n.d}1: The mill stood empty.\n${n.d}2: The bridge was of stone.`, [`${o}2`]: `LINK 1: ${VERSE} -- MEANS: ${MEANS}.`, [`${k}2`]: answer, [`${k}3`]: '', [`${o}3`]: '', [`${k}4`]: '', [`${o}4`]: '', ...more }; };
const listOf = (s: Side): any => { const { d } = letters(s), n = letters(other(s)); const link = (x: string, i: number, side: Side, claim: string) => ({ id: `${x}${i}`, side, num: i, claim, is_keystone: i === 2 });
  const mine = [link(d, 1, s, LINK), link(d, 2, s, OTHER_LINK)], theirs = [link(n.d, 1, other(s), 'The mill stood empty'), link(n.d, 2, other(s), 'The bridge was of stone')];
  return { defender_links: s === 'DEFENDER' ? mine : theirs, challenger_links: s === 'DEFENDER' ? theirs : mine, pressed_verses: [{ id: 'V1', side: s, verse: VERSE, means: MEANS, target_link: `${d}1` }, { id: 'V2', side: other(s), verse: 'Hebrews 7:14', means: 'it is evident', target_link: `${n.d}1` }, { id: 'V3', side: s, verse: 'Acts 2:30', means: 'the well was deep', target_link: `${d}2` }],
    collisions: [{ id: 'P1', verse: VERSE, verses: [VERSE], target_side: s, def_link: s === 'DEFENDER' ? 'D1' : null, chal_link: s === 'CHALLENGER' ? 'C1' : null }] }; };
const LAY = { l1: 'Leviticus 19:19 "Ye shall keep my statutes."', l2: 'H2708 chuqqah: statute', l3: 'Genesis 1:11 "whose seed is in itself"', links: { l1: 'It names the statutes.', l2: 'The word is of a rule.', l3: 'It names the kinds.' }, l4: 'The answer leaves the keepers unmet.' };
const ground = (g: any, rows: any[] = [{ rows: ROWS, words: 'whose seed is in itself', answer: 'It names kinds and says nothing of the keepers.' }]) => ({ miss_ground: { link_words: LINK, ...g }, rows_answered: rows });
const RIGHT = { case: 'NOT TAKEN UP', press_words: 'given to those who keep it' };
type Open = { grade: string; reason: string };
const ledgerOf = (s: Side, v1: any, v2: any = { grade: 'MEETS' }, open?: Open): any => { const list = listOf(s); return V.parseJudgeLedgerJson(JSON.stringify({ links: [...list.defender_links, ...list.challenger_links].map((l: any) => ({ id: l.id, side: l.side, status: 'STANDS', layers: LAY, statement: 'It stands on its rows.' })),
  answer_checks: [{ id: 'V1', side: s, verse: VERSE, grade: 'MISSES', quoted_answer: 'The order of kinds was set at the first.', statement: 'The keepers are left unmet.', layers: LAY, ...v1 }, { id: 'V2', side: other(s), verse: 'Hebrews 7:14', statement: 'It is met.', layers: LAY, ...v2 }, { id: 'V3', side: s, verse: 'Acts 2:30', grade: 'MEETS', statement: 'It is met.' }],
  collisions: open ? [{ id: 'P1', def_link: list.collisions[0].def_link, chal_link: list.collisions[0].chal_link, verse: VERSE, layers: LAY, ...open }] : [] }), list); };
const derive = (s: Side, ledger: any, rounds: any): any => { const list = listOf(s), on = (x: Side) => !/false/i.test(process.env[nameOf('MISS_GROUND_', x)] || '') && !/false/i.test(process.env[nameOf('MISSED_PRESS_FAILS_', x)] || ''), counts = (x: Side) => !/false/i.test(process.env[nameOf('MISSED_PRESS_FAILS_', x)] || '');
  return V.deriveSeatOutcome(ledger, { ...(counts('DEFENDER') ? { defender_presses_on_links: D.pressesOnDefenderLinks(list) } : {}), ...(counts('CHALLENGER') ? { challenger_presses_on_links: C.pressesOnChallengerLinks(list) } : {}), ...(on('DEFENDER') ? { defender_miss_ground_rounds: rounds } : {}), ...(on('CHALLENGER') ? { challenger_miss_ground_rounds: rounds } : {}) }); };
const failed = (s: Side, d: any): number => (s === 'DEFENDER' ? d.def_breakdown : d.chal_breakdown).total;
/** Does this miss fail its link? */
const fails = (s: Side, g: any, rounds = roundsOf(s)): string => env([], () => failed(s, derive(s, ledgerOf(s, g), rounds)) === 1 ? 'fails its link' : 'fails no link');
const YES = 'fails its link', NO = 'fails no link';
/** Which returns does the judge get on this sheet? */
const asked = (s: Side, ledger: any, rounds: any): string[] => V.validateJudgeLedger(ledger, rounds, undefined, listOf(s)).defects.filter((d: any) => /MISS_GROUND|OPEN_CASE/.test(d.code)).map((d: any) => `${d.item_id} ${/MISS_GROUND/.test(d.code) ? 'ground' : 'case'}`);
const central = (s: Side, items: any[], rounds: any): string => (U.findUndecidedPressesEnforcerReturns(items, listOf(s), false, rounds) as any[]).map(x => x.id).join(',') || 'nothing asked';
const item = (more: any = {}) => ({ id: 'V1', kind: 'answer_check', grade: 'MISSES', layers: LAY, statement: 'x', reason: 'x', ...more });
const held = (l: any, id: string): string => { const a = l.answer_checks.find((x: any) => x.id === id); return a?.miss_ground || a?.layers?.miss_ground ? 'kept' : 'not kept'; };
const MET = `## ANSWER: ${VERSE}\n${L1}\n${L3}\n[L4] That it was given to those who keep it is so, and it follows the order set at the first.`;

/** The form of the Challenger's stored rounds: 178 of the 202 answered presses of ten stored debates stand so, and none of the Defender's 241. */
const meansForm = (s: Side, l4: string): string => `## LINK 1: SUPPORTED\n\nMEANS [${letters(s).o}2] P1: "${MEANS}."\n\n${L1}\n\n${L3}\n\n[L4] ${l4}`;

type Case = { id: string; what: string; want: string | ((s: Side) => string); run: (s: Side) => string };
const CASES: Case[] = [
  { id: 'MG1w1', what: "only the OTHER seat's ground is on: this seat's check keeps no ground", want: 'not kept', run: s => env([nameOf('MISS_GROUND_', s)], () => held(ledgerOf(s, ground(RIGHT)), 'V1')) },
  { id: 'MG1w2', what: "this seat's ground is on and its count is off: no ground is kept", want: 'not kept', run: s => env([nameOf('MISSED_PRESS_FAILS_', s)], () => held(ledgerOf(s, ground(RIGHT)), 'V1')) },
  { id: 'MG1r', what: "only this seat's ground is on: its check keeps the ground, the other seat's does not", want: 'kept, not kept', run: s => env([nameOf('MISS_GROUND_', other(s))], () => { const l = ledgerOf(s, ground(RIGHT), { grade: 'MISSES', ...ground(RIGHT) }); return `${held(l, 'V1')}, ${held(l, 'V2')}`; }) },
  { id: 'MG2a-w', what: 'NOT TAKEN UP though an answer holds the words, with two stray words of the opening as `answer_words`', want: NO, run: s => fails(s, ground({ ...RIGHT, answer_words: 'one essence' }), roundsOf(s, MET)) },
  { id: 'MG2a-r', what: 'the same with the very sentence of the answer quoted: the judge has met it and says that it only repeats', want: YES, run: s => fails(s, ground({ ...RIGHT, answer_words: 'That it was given to those who keep it is so' }), roundsOf(s, MET)) },
  { id: 'MG2b-w', what: 'the answer stands on the line of its own heading', want: NO, run: s => fails(s, ground(RIGHT), roundsOf(s, `**ANSWER: ${VERSE} --** ${L1} ${L3} [L4] That it was given to those who keep it is so.`)) },
  { id: 'MG2b-r', what: 'an answer on one line that says nothing of the words', want: YES, run: s => fails(s, ground(RIGHT), roundsOf(s, `**ANSWER: ${VERSE} --** ${L1} ${L3} [L4] The order of kinds was set at the first.`)) },
  { id: 'MG2c-w', what: 'a small heading ("### Layer 4") stands between the verse and the sentence', want: NO, run: s => fails(s, ground(RIGHT), roundsOf(s, MET.replace('[L4]', '### Layer 4\n[L4]'))) },
  { id: 'MG2c-r', what: 'the words stand only in the answer to a verse of another link', want: YES, run: s => fails(s, ground(RIGHT), roundsOf(s, `${PLAIN}\n\n## ANSWER: Acts 2:30\n[L1] Acts 2:30 "of the fruit of his loins".\n[L4] The well was given to those who keep it.`)) },
  { id: 'MG2d-w', what: 'the words stand in the close, in an item that names the verse and has no heading ANSWER', want: NO, run: s => fails(s, ground(RIGHT), roundsOf(s, PLAIN, { [`${letters(s).k}4`]: `# CLOSE\n\n- **${VERSE}.** ${L1} [L4] That it was given to those who keep it is so.` })) },
  { id: 'MG2d-r', what: 'the close names the verse and says nothing of the words', want: YES, run: s => fails(s, ground(RIGHT), roundsOf(s, PLAIN, { [`${letters(s).k}4`]: `# CLOSE\n\n- **${VERSE}.** ${L1} [L4] The order stands.` })) },
  { id: 'MG2e-w', what: '`press_words` of single words round dots: "the ... and"', want: NO, run: s => fails(s, ground({ ...RIGHT, press_words: 'the ... and' })) },
  { id: 'MG2f-w', what: '`press_words` in the wrong order: "who keep it ... the statute names"', want: NO, run: s => fails(s, ground({ ...RIGHT, press_words: 'who keep it ... the statute names' })) },
  { id: 'MG2ef-r', what: '`press_words` cut by dots in the right order: "the statute names ... given to those who keep it"', want: YES, run: s => fails(s, ground({ ...RIGHT, press_words: 'the statute names ... given to those who keep it' })) },
  { id: 'MG2g-w', what: "`link_words` are the words of the side's other link", want: NO, run: s => fails(s, ground({ ...RIGHT, link_words: OTHER_LINK })) },
  { id: 'MG2g-r', what: '`link_words` are the words of the pressed link', want: YES, run: s => fails(s, ground(RIGHT)) },
  { id: 'MG3a-w', what: 'the setting of the undecided presses is off: no page asks for the ground, so none is asked of the Central Enforcer', want: 'nothing asked', run: s => env(['UNDECIDED_PRESSES_FINAL_ENABLED'], () => central(s, [item()], roundsOf(s))) },
  { id: 'MG3b-w', what: 'a miss of the Central Enforcer that is not entered is asked for nothing', want: 'nothing asked', run: s => env([], () => central(s, [item({ not_entered_no_layers: true })], roundsOf(s))) },
  { id: 'MG3-r', what: 'a miss of the Central Enforcer with its ground is not asked again', want: 'nothing asked', run: s => env([], () => central(s, [item(ground(RIGHT))], roundsOf(s))) },
  { id: 'MG4a-w', what: 'the press is open on case (b); the one MISSES on the link has no ground: the ground is asked for in its own return, and the case is true until that answer comes (W2, Wall 20963 C 5; W4 and AG YES)', want: 'V1 ground', run: s => env([], () => asked(s, ledgerOf(s, {}, undefined, { grade: 'UNDERDETERMINED', reason: `OPEN: (b) "${LINK}" is left unmet at Leviticus 19:19.` }), roundsOf(s)).sort().join(', ')) },
  { id: 'MG4b-w', what: 'the same, and the MISSES says NONE: it fails no link, so the case is asked for', want: 'P1 case', run: s => env([], () => asked(s, ledgerOf(s, ground({ ...RIGHT, link_words: 'NONE' }), undefined, { grade: 'UNDERDETERMINED', reason: `OPEN: (b) "${LINK}" is left unmet at Leviticus 19:19.` }), roundsOf(s)).sort().join(', ')) },
  { id: 'MG4-r', what: 'the same, and the MISSES shows its ground: the link fails, and nothing is asked', want: 'nothing', run: s => env([], () => asked(s, ledgerOf(s, ground(RIGHT), undefined, { grade: 'UNDERDETERMINED', reason: `OPEN: (b) "${LINK}" is left unmet at Leviticus 19:19.` }), roundsOf(s)).join(', ') || 'nothing') },
  { id: 'MG5a-w', what: 'the grade goes from MISSES to MEETS: the ground goes with it', want: 'gone', run: s => env([], () => { const l = ledgerOf(s, ground(RIGHT)), a = l.answer_checks[0]; V.clearStaleGradeWordsOnChange('answer_check', a, 'MISSES', 'MEETS'); a.grade = 'MEETS'; return held(l, 'V1') === 'kept' ? 'still there' : 'gone'; }) },
  { id: 'MG5a-r', what: 'the grade stays MISSES: the ground stays', want: 'kept', run: s => env([], () => { const l = ledgerOf(s, ground(RIGHT)); V.clearStaleGradeWordsOnChange('answer_check', l.answer_checks[0], 'MISSES', 'MISSES'); return held(l, 'V1'); }) },
  { id: 'MG5b-w', what: 'the sheet as printed shows the ground: its case and the words of the press', want: 'shown', run: s => env([], () => { const l = ledgerOf(s, ground(RIGHT)), t = String(V.renderLedgerMarkdown('x', l, derive(s, l, roundsOf(s)))); return t.includes('NOT TAKEN UP') && t.includes(RIGHT.press_words) ? 'shown' : 'not shown'; }) },
  { id: 'MG5d-w', what: 'a verse laid in the answer is not named in `rows_answered`', want: NO, run: s => fails(s, ground(RIGHT, [{ rows: ['Leviticus 19:19'], words: 'keep my statutes', answer: 'It is the press.' }])) },
  { id: 'MG5e-w', what: "with this seat's ground alone on, the count of such misses on the sheet names this seat only", want: 'this seat only', run: s => env([nameOf('MISS_GROUND_', other(s))], () => { const l = ledgerOf(s, {}), t = String(V.renderLedgerMarkdown('x', l, derive(s, l, roundsOf(s)))); const line = t.split('\n').find(x => /MISSES that fail no link/.test(x)) || ''; return !line ? 'no count' : line.includes(other(s)) ? 'names both' : line.includes(s) ? 'this seat only' : 'no seat'; }) },
  { id: 'MG5f-w', what: "a miss of this seat without its ground marks that check alone, not the other seat's", want: 'V1', run: s => env([], () => { const l = ledgerOf(s, {}, { grade: 'MISSES', ...{ miss_ground: { link_words: 'The mill stood empty', case: 'NOT TAKEN UP', press_words: 'it is evident' }, rows_answered: [] } }), t = String(V.renderLedgerMarkdown('x', l, derive(s, l, roundsOf(s, PLAIN, { [`${letters(other(s)).k}3`]: '## ANSWER: Hebrews 7:14\n[L4] The tribe stands.' })))); return t.split('\n').filter(x => /^- V\d/.test(x) && /GROUND NOT SHOWN/.test(x)).map(x => /V\d/.exec(x)![0]).join(',') || 'none marked'; }) },
  { id: 'MG6-w', what: 'the words stand in Round 1 alone. No press on a link of that side comes before Round 2 or 3: no answer', want: YES, run: s => fails(s, ground(RIGHT), roundsOf(s, PLAIN, { [`${letters(s).k}1`]: `## DECLARED CHAIN\n${letters(s).d}1: ${LINK}.\n${letters(s).d}2: ${OTHER_LINK}.\n\n${MET}` })) },
  { id: 'MG8a-w', what: 'the answer stands in Round 3, in the form most Challenger rounds use: a line MEANS with the press, then [L1] the verse, and no heading ANSWER', want: NO, run: s => fails(s, ground(RIGHT), inRound3(s, meansForm(s, 'That it was given to those who keep it is so, and it follows the order set at the first.'))) },
  { id: 'MG8a-r', what: 'the same form, and only the line MEANS repeats the words', want: YES, run: s => fails(s, ground(RIGHT), inRound3(s, meansForm(s, 'The order of kinds was set at the first.'))) },
  { id: 'MG8b-w', what: 'the same form, with a verse laid there that `rows_answered` does not name', want: NO, run: s => fails(s, ground(RIGHT, [{ rows: ['Leviticus 19:19'], words: 'keep my statutes', answer: 'It is the press.' }]), inRound3(s, meansForm(s, 'The order of kinds was set at the first.'))) },
  { id: 'MG9-r', what: 'the statement round (TEMP_LAYER_STATEMENTS_ENABLED, off by default and in none of the ten stored live debates): a judge goes from MEETS to MISSES there and gives its ground (W2, Wall 21000 C 11)', want: 'MISSES, kept', run: s => env([], () => { const r = V.applyTempLayerStatementReply({ seat: 'spark', ledger: ledgerOf(s, { grade: 'MEETS' }), targets: [{ kind: 'answer_check', id: 'V1', side: s, link_label: `${letters(s).d}1`, verse: VERSE, first_grade: 'MEETS' }], targetVerses: [VERSE], rounds: roundsOf(s), checklist: listOf(s),
    rawReply: JSON.stringify({ statements: [{ id: 'V1', grade: 'MISSES', quoted_answer: 'The order of kinds was set at the first.', layers: LAY, ...ground(RIGHT) }] }) }); return `${r.ledger.answer_checks[0].grade}, ${held(r.ledger, 'V1')}`; }) },
  { id: 'MG7', what: "both seats on: each seat's own text stands once on the page of the judge", want: 'once', run: s => env([], () => { const t = P.buildVerdictLedgerJudgeMessages({ rounds: {} }, { links: [], pressed_verses: [], collisions: [] }).map((m: any) => m.content).join('\n'); const n = t.split(`GROUND OF A "MISSES" ON A ${s} LINK`).length - 1; return n === 1 ? 'once' : `${n} times`; }) },
];
const list = CASES.filter(c => c.id.includes(only)); let bad = 0; const by: Record<Side, number> = { DEFENDER: 0, CHALLENGER: 0 };
say(`THE GROUND OF A MISSES, ${list.length} cases for each seat, no model. Engine ${sha}`);
for (const c of list) { const got = (['DEFENDER', 'CHALLENGER'] as Side[]).map(s => { const want = typeof c.want === 'function' ? c.want(s) : c.want; let out: string; try { out = c.run(s); } catch (e: any) { out = `ERROR ${String(e.message).slice(0, 140)}`; } if (out !== want) { bad++; by[s]++; } return { s, want, out, ok: out === want }; });
  say(`${got.every(g => g.ok) ? 'passes' : 'FAILS '} ${c.id.padEnd(7)} ${c.what}${got.filter(g => !g.ok).map(g => `\n          ${g.s}: want ${g.want}, is ${g.out}`).join('')}`); }
say(`NOT MET: ${by.DEFENDER} for the Defender, ${by.CHALLENGER} for the Challenger.`); process.exitCode = bad ? 1 : 0;
