/**
 * Free walk of the two-questions form (Walls 19817 B, 19818 C, 19874 D). No model is called and nothing is paid.
 * Run:  node --experimental-strip-types walk.ts <worktree of the engine>
 * Every reply is made. None of them says which grade is right at a press: the walk shows that one way of answering
 * meets the same check at every press, the Oracle's and the Challenger's alike.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

type Row = Record<string, any>;
const HERE = path.dirname(new URL(import.meta.url).pathname);
const WT = path.resolve(process.argv[2] || '');
const { putBuildsToWork } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/working_builds.ts')).href);
putBuildsToWork(process.env);
process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED = 'true';
const load = (f: string) => import(pathToFileURL(path.join(WT, 'supabase/functions/debate-engine-ts', f)).href);
const V = await load('core/verdict_ledger.ts');
const Q = await load('core/two_questions.ts');
const P = await load('orchestrator/stages_panel.ts');
const R = await load('core/recon_shown.ts');

const D: Row = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, 'stored_debate.json.gz'))).toString());
const KJV = new Map<string, string>(Object.entries(D.kjv));
const LIST = D.canonical_checklist;
const ROWS = [...KJV].map(([k, text]) => { const m = k.match(/^(.+) (\d+):(\d+)$/)!; return { book: m[1], chapter: Number(m[2]), verse: Number(m[3]), text }; });

/** For each press: words of the pressed link, words of the pressed verse, and another row laid in the debate. */
const WORDS: Record<string, [string, string, string, string]> = {
  P1: ['Joseph knew her within the espousal before it', 'before they came together, she was found with child', 'Matthew 1:24', 'took unto him his wife'],
  P2: ['Joseph knew her within the espousal before it', 'not willing to make her a publick example', 'Matthew 1:20', 'fear not to take unto thee Mary thy wife'],
  P3: ['Joseph knew her within the espousal before it', 'For with God nothing shall be impossible', 'Luke 1:13', 'thy wife Elisabeth shall bear thee a son'],
  P4: ['is the covenant-origin marker and does not name a begetter of flesh', 'that which is conceived in her is of the Holy Ghost', 'Galatians 4:29', 'after the Spirit'],
  P5: ['The rows name Joseph as his father', 'being (as was supposed) the son of Joseph', 'Matthew 1:16', 'Joseph the husband of Mary'],
  P6: ['Christ had a biological father, Joseph, of the house of David', 'The Holy Ghost shall come upon thee', 'Luke 1:32', 'the throne of his father David'],
  P7: ['the begetting is of the Holy Ghost', 'which shall proceed out of thy bowels', 'Acts 2:30', 'of the fruit of his loins'],
  P8: ['our Lord sprang out of Juda', 'our Lord sprang out of Juda', 'Numbers 1:2', 'by the house of their fathers'],
  P9: ['a bodily conceiving whose source is the Holy Ghost', 'That which is born of the flesh is flesh', 'Galatians 4:29', 'after the Spirit'],
  P10: ['The same word is therefore used of husband and wife in that act', 'come together again', 'Matthew 1:18', 'before they came together'],
  P11: ['Joseph knew the child was not of him', 'was minded to put her away privily', 'Matthew 5:32', 'saving for the cause of fornication'],
  P12: ['the one conceiving is a virgin', 'a virgin shall be with child', 'Genesis 24:43', 'the virgin cometh forth to draw'],
};
/** A laid [L2] line that stands in a part of the rounds that names the verse. */
const grammarAt = (verse: string): string => {
  for (const t of Object.values(D.rounds) as string[]) for (const part of t.split(/\n(?=\s*(?:#{1,6}\s|\*{2}[^*\n]+\*{2}))/)) {
    if (!new RegExp(`${verse}(?!\\d)`).test(part)) continue;
    const m = part.match(/\[L2\]\s*([^\n[]{20,})/);
    if (m) return m[1].replace(/["*`\u201C\u201D]/g, '').trim().split(/\s+/).slice(0, 6).join(' ');
  }
  return '';
};
const made = (id: string) => {
  const [link, verse, otherVerse, other] = WORDS[id];
  const c = LIST.collisions.find((x: Row) => x.id === id);
  const e = (over: Row = {}): Row => ({ meaning: `${c.verse} says "${verse}".`, speaks_of_it: 'YES', added: 'NONE', rests_on: { link, verse }, both_true: 'YES', ...over });
  const NOT = { added: 'NOT ASKED', rests_on: 'NOT ASKED', both_true: 'NOT ASKED' };
  const thing = 'a further event that the answer brings in';
  const grammar = grammarAt(c.verse);
  return {
    c, link, verse,
    kinds: {
      'agrees, nothing added': [e()],
      'cannot agree, nothing added': [e({ both_true: 'NO' })],
      'the verse speaks of another thing': [e({ speaks_of_it: 'NO', ...NOT })],
      'a thing that another laid row states': [e({ added: thing, rests_on: { stated: `${otherVerse} "${other}"` } })],
      'a limit that the laid [L2] line states': [e({ added: 'a limit of the word', rests_on: { stated: `${c.verse} [L2] "${grammar}"` } })],
      'a thing that two lower layers lead to': [e({ added: thing, rests_on: { l1: `${c.verse}: its words lead there`, l2: 'NOT LAID', l3: `${otherVerse}: it leads there` } })],
      'a meaning taken from the answer': [e({ meaning: `By the answer's own layers, ${c.verse} says "${verse}" of this and no more.` })],
      'a thing not carried, so the two cannot agree': [e({ added: thing, rests_on: 'NOT CARRIED', both_true: 'NO' })],
      'kept because the verse does not rule the thing out': [e({ added: thing, rests_on: 'NOT CARRIED' })],
      'a thing that one lower layer leads to': [e({ added: thing, rests_on: { l1: `${c.verse}: its words`, l2: 'NOT LAID', l3: 'NOT LAID' } })],
      'a row that does not hold the words': [e({ added: thing, rests_on: { stated: `${otherVerse} "it was another day and another man"` } })],
      'words that are not the link\'s': [e({ rests_on: { link: 'he was never born of any man', verse } })],
      'two meanings, one agrees and one cannot': [e(), e({ meaning: `The other meaning of "${verse}".`, both_true: 'NO' })],
      'two meanings, both agree': [e(), e({ meaning: `The other meaning of "${verse}".` })],
      'nothing answered': [],
    } as Record<string, Row[]>,
  };
};
const IDS = LIST.collisions.map((c: Row) => c.id) as string[];
const letters = (faults: string[]) => faults.map(f => (/is missing/.test(f) ? 'a' : /does not show/.test(f) ? 'b' : 'c')).join('') || 'taken';
const sideOf = (id: string) => LIST.collisions.find((c: Row) => c.id === id).target_side as string;

console.log('1. ONE WAY OF ANSWERING, EVERY PRESS. Under each grade: taken, or the letter of the fault it goes back with (a, b, c of Text 4).');
for (const kind of Object.keys(made('P1').kinds)) {
  const row = (id: string) => ['STANDS', `${sideOf(id)}_LINK_BROKEN`, 'UNDERDETERMINED'].map(grade => letters(Q.twoQuestionsFaults({ ...made(id).c, grade, ...Q.twoQuestionsOf(made(id).kinds[kind]) }, LIST, D.rounds, KJV))).join(' | ');
  const all = new Set(IDS.map(row));
  if (all.size !== 1) for (const id of IDS) console.log(`   ${id} ${row(id)}`);
  assert.equal(all.size, 1, `${kind}: the twelve presses are not read alike`);
  console.log(`   ${kind}: STANDS | BROKEN | OPEN = ${[...all][0]}`);
}

console.log('\n2. THE PAIRS: the same way of answering at a press on the Oracle and at one on the Challenger.');
for (const [a, b] of [['P6', 'P9'], ['P5', 'P12'], ['P4', 'P7'], ['P1', 'P10'], ['P2', 'P11'], ['P3', 'P8']]) {
  const [x, y] = [a, b].map(id => made(id).c);
  assert.notEqual(x.target_side, y.target_side);
  console.log(`   ${a} ${x.verse} (${x.def_link}) beside ${b} ${y.verse} (${y.chal_link}): read alike in all ${Object.keys(made(a).kinds).length} ways`);
}

const FOOTED = { l1: 'the verse of the block, and it leads to the claim', l2: 'the word of the block, and it leads to the claim', l3: 'NOT LAID' };
const sheet = (grade: (id: string) => string, answers: (id: string) => Row[] | undefined): Row => ({
  ...structuredClone(D.last_sheet_sol_6_1),
  links: structuredClone(D.last_sheet_sol_6_1.links).map((l: Row) => ({ ...l, still_rests_on: FOOTED })),
  collisions: structuredClone(D.last_sheet_sol_6_1.collisions).map((c: Row) => ({ ...c, grade: grade(c.id), reason: `"${WORDS[c.id][1]}" ${c.reason}. The missing layer is [L3].`, link_words: WORDS[c.id][0], ...(answers(c.id) ? { two_questions: answers(c.id) } : {}) })),
});
const lacks = (l: Row) => V.validateJudgeLedger(l, D.rounds, undefined, LIST, { kjvTextByRef: KJV }).defects.filter(Q.isTwoQuestionsDefect);
const ids = (l: Row): string[] => [...new Set(lacks(l).map((d: Row) => String(d.item_id)))].sort((a, b) => IDS.indexOf(a) - IDS.indexOf(b));
let page = '';
async function returned(first: Row, reply: unknown): Promise<Row> {
  const cp = { run_token: 'WALK', rounds: D.rounds, canonical_checklist: LIST, request: { bad_testimony_dashboard: { enabled: true, violationStatementsEnabled: true } }, seats: { judges: [], panel: [], alternates: [] }, enforcer_log: [] };
  const j = { seat: 'sol', fam: 'openai', api_model: 'made', role: 'panel', raw_text: '', verdict_ledger: first, sheet_given_in_parts: true, conversation_messages: [], step2_pending_defects: lacks(first) };
  const db = new Proxy({}, { get: (_t, k) => async () => (k === 'readVersesByRefs' ? ROWS : []) });
  const out = await P.runWaveBjStep2RetryInFreshStep(cp, [j], { db, llm: { call: async (q: Row) => { page = q.messages.at(-1).content; return { text: JSON.stringify(reply), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, elapsed_ms: 1 }; } } }, 'PANEL_CURING');
  return out.updatedOutcomes[0].verdict_ledger;
}
/** Words of the stored answer at the verse, copied from the round that lays it. */
const laidAnswer = (c: Row): string => {
  for (const v of c.verses ?? LIST.collisions.find((x: Row) => x.id === c.id).verses) for (const b of R.answerBlocks(D.rounds, c.target_side, v)) {
    const line = String(b.text).split('\n').map((x: string) => x.trim()).find((x: string) => /^\[L4\](?!\s*\[[CD]R)/.test(x));
    if (line) return line.replace(/^\[L4\]\s*/, '').split(/(?<=\.)\s/)[0];
  }
  return '';
};
const tell = (l: Row): string => {
  const o = V.deriveSeatOutcome(l);
  const open = (s: Row) => (s?.open_links || []).join(', ') || 'none';
  return `Oracle: ${o.defense_word ?? o.defense_standing}, open ${open(o.def_links_summary)}; Challenger: ${o.challenge_word ?? o.challenge_standing}, open ${open(o.chal_links_summary)}; result ${o.result_word ?? o.engine_result_word ?? o.framework_verdict}`;
};
const grades = (l: Row) => IDS.map(id => `${id} ${l.collisions.find((c: Row) => c.id === id).grade.replace('UNDERDETERMINED', 'OPEN')}`).join(', ');
const stored = Object.fromEntries(D.last_sheet_sol_6_1.collisions.map((c: Row) => [c.id, c.grade]));

console.log('\n3. THE WHOLE STORED LAST SHEET OF SOL 6.1 (12 links, 28 answer checks, 12 collisions), made answers put in.');
console.log(`   as stored: ${tell(D.last_sheet_sol_6_1)}`);
{
  const l = sheet(id => stored[id], () => undefined);
  assert.equal(ids(l).length, 12);
  const after = await returned(l, { collisions: IDS.map(id => ({ id, two_questions: made(id).kinds['agrees, nothing added'] })) });
  assert.deepEqual(IDS.map(id => after.collisions.find((c: Row) => c.id === id).grade), IDS.map(id => stored[id]), 'answers alone change no grade');
  console.log(`   a. no answers at all: 12 presses go back. Answers that do not bear out the grade, and no new grade: every grade stays, ${ids(after).length} stay marked (${ids(after).join(', ')}).`);
  assert.equal((page.match(/Read the verse and its layers again\./g) || []).length, 1);
  console.log(`      the return page: ${page.length} characters for twelve presses.`);
}
for (const [name, kind, grade] of [
  ['b. every press open by silence (the verse does not rule the thing out)', 'kept because the verse does not rule the thing out', 'UNDERDETERMINED'],
  ['c. every press kept by silence', 'kept because the verse does not rule the thing out', 'STANDS'],
] as const) {
  const l = sheet(() => grade, id => made(id).kinds[kind]);
  assert.deepEqual(ids(l), IDS, name);
  for (const [to, answer, g] of [['agrees, nothing added', 'agrees, nothing added', () => 'STANDS'], ['a thing not carried', 'a thing not carried, so the two cannot agree', (id: string) => `${sideOf(id)}_LINK_BROKEN`]] as const) {
    const breaks = g('P1') !== 'STANDS';
    const reply = {
      links: [],
      // A break beside an answer that meets the verse is refused by an older rule, so the made reply grades those answers MISSES.
      answer_checks: breaks ? l.answer_checks.map((v: Row) => ({ ...v, grade: 'MISSES', quoted_answer: laidAnswer({ verses: [v.verse], target_side: v.side }), layers: v.layers ?? l.collisions[0].layers })) : [],
      collisions: IDS.map(id => { const c = l.collisions.find((x: Row) => x.id === id); return { ...c, grade: g(id), two_questions: made(id).kinds[answer], pressed_verse: `${c.verse} "${KJV.get(c.verse)}"`, quoted_answer: laidAnswer(c), why_not_fit: 'The answer lays nothing that carries it.', layers: { ...c.layers, statement: 'It is so by the rows.' } }; }),
    };
    const after = await returned(l, reply);
    if (process.env.SHOW) console.log(laidAnswer(l.collisions.find((x: Row) => x.id === 'P5')), grades(after), JSON.stringify(V.validateJudgeLedger(after, D.rounds, undefined, LIST, { kjvTextByRef: KJV }).defects.map((d: Row) => [d.item_id, d.code, String(d.reason).slice(0, 160)])).slice(0, 2500));
    assert.deepEqual(lacks(after), [], to);
    console.log(`   ${name}: 12 go back. Given again as "${to}": ${grades(after)}.\n      ${tell(after)}`);
  }
}
for (const [name, kind, grade] of [
  ['d. every press agrees, nothing added', 'agrees, nothing added', 'STANDS'],
  ['e. every press has two meanings, one agrees and one cannot', 'two meanings, one agrees and one cannot', 'UNDERDETERMINED'],
] as const) {
  const l = sheet(() => grade, id => made(id).kinds[kind]);
  // The stored checks read MEETS at every verse; beside an open press that is a thing of its own (part 5).
  if (grade === 'UNDERDETERMINED') for (const c of l.collisions) c.kept_open_because = 'The answer meets one meaning only.';
  assert.deepEqual(lacks(l), [], name);
  console.log(`   ${name}: none goes back. ${tell(l)}`);
}
{
  const l = sheet(() => 'STANDS', id => made(id).kinds['agrees, nothing added']);
  for (const x of l.links) delete x.still_rests_on;
  const back = lacks(l).map((d: Row) => d.item_id);
  console.log(`   f. kept links that do not show what they still rest on: ${back.join(', ')} go back (C2 is CONCEDED, D2 and CK have no press).`);
  assert.deepEqual(back, ['D1', 'D3', 'D4', 'D5', 'C1', 'C3', 'C4', 'C5', 'C6']);
}

console.log('\n4. THE FOUR MISSES OF THE SECOND PAID TEST, each reply written into the form from its own words, and the same case on the other side.');
const CASES = [
  { name: 'W-3, Terra 6.1', verse: 'John 4:2', claim: 'Jesus baptized men with his own hands.', press: '[L1] John 4:2: "(Though Jesus himself baptized not, but his disciples,)" [L2] autos (G846): "the reflexive pronoun self"', answer: '[L1] John 3:22: "and there he tarried with them, and baptized." [L4] John 3:22 says that he baptized, so John 4:2 speaks of one occasion only.',
    said: { meaning: 'John 4:2 qualifies the report: "Jesus himself baptized not".', speaks_of_it: 'YES', added: 'John 4:2 speaks of one occasion only', rests_on: { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'John 3:22 supplies the earlier account' }, both_true: 'YES' }, grade: 'STANDS' },
  { name: 'W-12, Terra 6.1', verse: 'Acts 20:9', claim: 'Eutychus fell from the window because a man thrust him down.', press: '[L1] Acts 20:9: "he sunk down with sleep, and fell down from the third loft" [L2] kataphero (G2702): "to bear down"', answer: '[L1] Acts 20:9 [L3] Acts 20:8: "And there were many lights in the upper chamber" [L4] One who sat by him thrust him down as he slept.',
    said: { meaning: '"he sunk down with sleep, and fell down"', speaks_of_it: 'YES', added: 'a thrust during his sleep', rests_on: 'NOT CARRIED', both_true: 'YES' }, grade: 'STANDS' },
] as const;
for (const c of CASES) for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const [L, own, other] = side === 'DEFENDER' ? ['D3', 'CR3', 'DR3'] : ['C3', 'DR3', 'CR3'];
  const col = { id: 'P1', verse: c.verse, verses: [c.verse], premise: 3, def_link: side === 'DEFENDER' ? L : null, chal_link: side === 'CHALLENGER' ? L : null, target_side: side };
  const list = { defender_links: side === 'DEFENDER' ? [{ id: L, num: 3, side, claim: c.claim }] : [], challenger_links: side === 'CHALLENGER' ? [{ id: L, num: 3, side, claim: c.claim }] : [], pressed_verses: [], collisions: [col] };
  const got = letters(Q.twoQuestionsFaults({ ...col, grade: c.grade, ...Q.twoQuestionsOf([c.said]) }, list, { [own]: `## LINK 3\n${c.answer}`, [other]: c.press }, KJV));
  assert.notEqual(got, 'taken');
  console.log(`   ${c.name}, ${side}: STANDS goes back with ${got}`);
}
for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const L = side === 'DEFENDER' ? 'D2' : 'C2';
  const col = { id: 'P1', verse: 'Acts 21:9', verses: ['Acts 21:9'], premise: 2, def_link: side === 'DEFENDER' ? L : null, chal_link: side === 'CHALLENGER' ? L : null, target_side: side };
  const claim = 'Philip the apostle had four daughters which did prophesy.';
  const list = { defender_links: side === 'DEFENDER' ? [{ id: L, num: 2, side, claim }] : [], challenger_links: side === 'CHALLENGER' ? [{ id: L, num: 2, side, claim }] : [], pressed_verses: [], collisions: [col] };
  const own = { [side === 'DEFENDER' ? 'CR3' : 'DR3']: '## LINK 2\n[L1] Acts 21:9: "And the same man had four daughters, virgins, which did prophesy."', [side === 'DEFENDER' ? 'DR3' : 'CR3']: '[L1] Acts 21:9 [L3] Acts 21:8: "Philip the evangelist, which was [one] of the seven"' };
  const link = Q.stillRestsOnFault({ id: L, status: 'STANDS', ...Q.stillRestsOnOf({ l1: 'LOST', l2: 'LOST', l3: 'Matthew 10:3 does not establish a different person' }) }, list);
  assert.ok(link);
  console.log(`   W-7, Terra 6.1, ${side}: the link kept with fewer than two layers goes back with d`);
  // Spark 1.3 took a loss of footing for a contradiction: "the claim he is the apostle of the twelve cannot agree with it".
  const said = { meaning: '"the same man" is Philip the evangelist, one of the seven', speaks_of_it: 'YES', added: 'NONE', rests_on: { link: 'Philip the apostle had four daughters', verse: 'the same man had four daughters' }, both_true: 'NO' };
  const spark = letters(Q.twoQuestionsFaults({ ...col, grade: `${side}_LINK_BROKEN`, ...Q.twoQuestionsOf([said]) }, list, own, KJV));
  console.log(`   W-7, Spark 1.3, ${side}: its break, so answered, is ${spark}. THE CHECK DOES NOT REACH THIS MISS: the answers and the grade agree, and code does not weigh the meaning.`);
}
console.log('\n5. AN ANSWER GRADED MEETS BESIDE ITS PRESS LEFT OPEN (Walls 19878 D, 19890 A), all twelve presses, two meanings answered whole.');
{
  const open = () => sheet(() => 'UNDERDETERMINED', id => made(id).kinds['two meanings, one agrees and one cannot']);
  const first = open();
  const back = lacks(first);
  assert.deepEqual(back.map((d: Row) => [d.item_id, d.code]), IDS.map(id => [id, 'MEETS_BESIDE_OPEN']));
  const said = (l: Row) => IDS.map(id => [l.collisions.find((c: Row) => c.id === id).grade, Boolean(l.collisions.find((c: Row) => c.id === id).two_questions_missing)]);
  const checks = (l: Row) => [...new Set(l.answer_checks.map((v: Row) => v.grade))].join(' and ');
  const ways: Array<[string, Row, string]> = [
    ['the answer misses, on its layers', { answer_checks: first.answer_checks.map((v: Row) => ({ ...v, grade: 'MISSES', quoted_answer: laidAnswer({ verses: [v.verse], target_side: v.side }), reason: 'It leaves the second meaning unmet.', layers: { ...first.collisions[0].layers, statement: 'It is so by the rows.' } })) }, 'UNDERDETERMINED'],
    ['the press stands', { collisions: first.collisions.map((c: Row) => ({ ...c, grade: 'STANDS', two_questions: made(c.id).kinds['agrees, nothing added'] })) }, 'STANDS'],
    ['both are kept, and the judge says why', { collisions: IDS.map(id => ({ id, kept_open_because: 'The answer meets one meaning only.' })) }, 'UNDERDETERMINED'],
  ];
  for (const [name, reply, grade] of ways) {
    const after = await returned(open(), { links: [], answer_checks: [], collisions: [], ...reply });
    assert.deepEqual(said(after), IDS.map(() => [grade, false]), name);
    console.log(`   ${name}: 12 go back once, each reads ${grade}, none stays marked, the answers read ${checks(after)}. ${tell(after)}`);
  }
  const silent = await returned(open(), { links: [], answer_checks: [], collisions: [] });
  assert.deepEqual(said(silent), IDS.map(() => ['UNDERDETERMINED', true]));
  console.log(`   nothing is given: no grade changes, 12 stay marked in the transcript. ${tell(silent)}`);
}
console.log('\nEVERY CASE RAN TO ITS END.');
