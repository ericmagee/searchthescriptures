/**
 * The two questions of Commitment 7 as a form (Walls 19817 A and B, 19818 A, 19820 C, 19822, 19832 A, 19874 D).
 * No model is called; each case stands on both sides, and with the switch off no page and no sheet changes.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { startSheetParts, takeSheetPartReply, joinSheetParts } from '../core/sheet_parts.ts';
import { MEETS_BESIDE_OPEN_RULE, QUESTIONS_CLOSING, RESTS_ON_FORMS, STILL_RESTS_ON_RULE, TWO_QUESTIONS_RULE, askTwoQuestions, checksAt, enforcerItemsWithoutQuestions, isTwoQuestionsDefect, keptOpenOf, twoQuestionsFaults, twoQuestionsMissingLines, twoQuestionsOf, stillRestsOnFault, stillRestsOnOf, takeEnforcerQuestions } from '../core/two_questions.ts';
import { WITHDRAWN_ANSWER_MARKS } from '../core/withdrawn_answer.ts';
import { applyReconsiderationAndOversight, deriveSeatOutcome, renderLedgerMarkdown, stampUnresolvedWeighFirstLacks, validateJudgeLedger } from '../core/verdict_ledger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { runWaveBjReconPhaseForOutcomes, runWaveBjStep2RetryInFreshStep, stageEnforcers, stagePanelOversightAnswers } from '../orchestrator/stages_panel.ts';
import {
  buildCentralEnforcerMessages, buildFinalOversightMessages, buildPhase2JudgeCall2UserPrompt, buildPhase2OversightFindingPrompt,
  buildReconsiderationUserPrompt, buildSheetPartUserPrompt, buildVerdictLedgerJudgeMessages, buildVerdictLedgerRetryUserPrompt,
} from '../prompts/panel_prompts.ts';

const SW = 'JUDGES_NEW_SIGNED_WORDS_ENABLED';
const ENV: Record<string, string> = {
  [SW]: 'true', DECISION_STATEMENTS_ENABLED: 'true', READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true',
  JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true', BREAK_RULE_SIGNED_WORDS_ENABLED: 'false', JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false', RECON_ANSWERS_SHOWN_ENABLED: 'false',
  UNFINISHED_SHEET_NOT_COUNTED_ENABLED: 'true',
};
async function at<T>(value: 'true' | 'false', f: () => T | Promise<T>): Promise<T> {
  const was = Object.keys(ENV).map(n => [n, process.env[n]] as const);
  Object.assign(process.env, ENV, { [SW]: value });
  try { return await f(); } finally { was.forEach(([n, v]) => (v === undefined ? delete process.env[n] : (process.env[n] = v))); }
}
const on = <T>(f: () => T | Promise<T>) => at('true', f);
const off = <T>(f: () => T | Promise<T>) => at('false', f);
const count = (t: string, w: string) => t.split(w).length - 1;
const text = (m: Array<{ content: string }>) => m.map(x => x.content).join('\n');

const LAYERS = { l1: 'Acts 2:30 "of the fruit of his loins"', l2: 'osphys, G3751, the loin', l3: 'Romans 1:3 "of the seed of David"', links: { l1: 'It names the loins.', l2: 'It is of the body.', l3: 'It says the same.' }, l4: 'The rows lead there.' };
const SAID = 'The row names the loins of David, so the grade stands.';
const FOOTED = { l1: 'the verse tells the time', l2: 'the word is laid', l3: 'NOT LAID' };
const CLAIM = { DEFENDER: 'Joseph begat the child within the espousal', CHALLENGER: 'The throne is his by the oath and not by the flesh' } as const;
const link = (side: 'DEFENDER' | 'CHALLENGER', id: string, num: number, claim: string) => ({ id, side, num, claim, is_keystone: num === 1 });
const CHECKLIST: any = {
  defender_links: [link('DEFENDER', 'D1', 1, 'The seed is his'), link('DEFENDER', 'D2', 2, CLAIM.DEFENDER)],
  challenger_links: [link('CHALLENGER', 'C1', 1, 'The birth is told'), link('CHALLENGER', 'C2', 2, CLAIM.CHALLENGER)],
  pressed_verses: [],
  collisions: [
    { id: 'P1', target_side: 'DEFENDER', def_link: 'D2', chal_link: null, premise: 2, verse: 'Matthew 1:18', verses: ['Matthew 1:18'] },
    { id: 'P2', target_side: 'CHALLENGER', def_link: null, chal_link: 'C2', premise: 2, verse: 'Acts 2:30', verses: ['Acts 2:30'] },
  ],
};
const ROUNDS: any = {
  CR1: 'D1: a\nD2: b', DR1: 'C1: a\nC2: b', CR2: 'c', DR2: 'd',
  CR3: '## LINK 2\n\n[L1] Matthew 1:18 "before they came together"\n[L2] synerchomai, G4905, to convene, in the aorist\n[L3] Romans 1:3 "of the seed of David"\n[L4] The espousal stood before the taking.',
  DR3: '## LINK 2\n\n[L1] Acts 2:30 "of the fruit of his loins"\n[L2] osphys, G3751, the loin\n[L4] The oath is of the throne alone.', CR4: 'g', DR4: 'h',
};
const ROWS = [
  { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;' },
  { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
  { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
];
const KJV = new Map(ROWS.map(r => [`${r.book} ${r.chapter}:${r.verse}`, r.text]));
const GRADES = ['STANDS', 'DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN', 'UNDERDETERMINED'] as const;
const ABSENT: unknown[] = [undefined, null, '', '   ', 'null', '"null"', 'n/a', 'N/A', 'undefined', '-', '--', '\u2013', '\u2014', '...'];
const A = /is missing, or a field/, B = /does not show what/, C = /do not agree by Commitment 7/, D = /fewer than two lower layers/;
const which = (faults: string[]) => faults.map(f => [[A, 'a'], [B, 'b'], [C, 'c'], [D, 'd']].find(([r]) => (r as RegExp).test(f))![1]).join('');

const SIDES = [
  { side: 'DEFENDER', id: 'P1', pressed: 'D2', verse: 'Matthew 1:18', linkWords: 'begat the child within the espousal', verseWords: 'before they came together', grammar: 'to convene, in the aorist', otherVerse: 'Romans 1:3', otherWords: 'of the seed of David' },
  { side: 'CHALLENGER', id: 'P2', pressed: 'C2', verse: 'Acts 2:30', linkWords: 'by the oath and not by the flesh', verseWords: 'of the fruit of his loins', grammar: 'osphys, G3751, the loin', otherVerse: 'Romans 1:3', otherWords: 'of the seed of David' },
] as const;

const PAGES: Record<string, () => string> = {
  judge: () => text(buildVerdictLedgerJudgeMessages({ topic: 'T', rounds: ROUNDS } as any, CHECKLIST)),
  call2: () => buildPhase2JudgeCall2UserPrompt([], { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true, judgesLayersRuleEnabled: true, judgesLeftOutLayersConsequenceEnabled: true }),
  enforcer: () => text(buildCentralEnforcerMessages(ROUNDS, CHECKLIST)),
  recon: () => buildReconsiderationUserPrompt([{ item_id: 'P1', kind: 'collision', side: 'DEFENDER', verse: 'Matthew 1:18', judge_grade: 'STANDS', enforcer_grade: 'DEFENDER_LINK_BROKEN', ref: { id: 'P1', kind: 'collision', side: 'DEFENDER', grade: 'DEFENDER_LINK_BROKEN', layers: LAYERS, reason: SAID } }] as any, true),
  oversight: () => text(buildFinalOversightMessages(ROUNDS, [], ['sol'])),
  finding: () => buildPhase2OversightFindingPrompt([{ seat: 'sol', item_id: 'P1', kind: 'collision', current_grade: 'STANDS', verdict: 'VETO', reason: 'It is not so.', layers: LAYERS }] as any),
};

test('TQ-1: with it off no page names the fields; with it on the rule, the forms and the fields stand once on each page that asks for them, and no page leaves a press open for silence', async () => {
  for (const [name, page] of Object.entries(PAGES)) assert.ok(!/two_questions|still_rests_on|kept_open_because/.test(await off(page)), name);
  for (const name of ['judge', 'call2', 'enforcer', 'recon']) {
    const page = await on(PAGES[name]);
    for (const rule of [TWO_QUESTIONS_RULE, RESTS_ON_FORMS]) assert.equal(count(page, rule), 1, name);
    if (name !== 'recon') assert.equal(count(page, STILL_RESTS_ON_RULE), 1, name);
    for (const [form] of page.matchAll(/\{"id":"P\d+"[^\n]*?"grade":"/g)) assert.equal(count(form, '"two_questions":['), 1, `${name}: ${form}`);
    assert.ok(!/"still_rests_on":\{[^}]*\},"still_rests_on"/.test(page) && count(page, '"still_rests_on":{') >= (name === 'recon' ? 0 : 1), name);
  }
  for (const name of ['judge', 'call2']) {
    const page = await on(PAGES[name]);
    assert.equal(count(page, '"grade":"UNDERDETERMINED","kept_open_because":"..."'), 1, `${name}: UNDERDETERMINED JSON example carries optional kept_open_because`);
    assert.equal(count(page, '"kept_open_because":"..."'), 1, `${name}: kept_open_because appears only on the UNDERDETERMINED sample collision`);
  }
  assert.ok((await on(PAGES.judge)).includes('(emit only ID/link/verse/status or grade, `link_words` and `two_questions` on a collision, and `still_rests_on` on a kept link that has a collision)'), 'the rule on what a short entry holds leaves none of them out');
  for (const [name, page] of Object.entries(PAGES)) assert.ok(!/when both readings remain open|mere non-statement/.test(await on(page)), name);
});

for (const s of SIDES) {
  const broken = `${s.side}_LINK_BROKEN`;
  const own = CHECKLIST.collisions.find((c: any) => c.id === s.id);
  const none = { link: s.linkWords, verse: s.verseWords };
  const e = (over: object = {}) => ({ meaning: `The verse says "${s.verseWords}".`, speaks_of_it: 'YES', added: 'NONE', rests_on: none, both_true: 'YES', ...over });
  const NO = { meaning: 'It tells another thing.', speaks_of_it: 'NO', added: 'NOT ASKED', rests_on: 'NOT ASKED', both_true: 'NOT ASKED' };
  const CARRIED = e({ added: 'a time before the finding', rests_on: { l1: 'the verse names the time', l2: 'the word is an aorist', l3: 'NOT LAID' } });
  const NOT_CARRIED = e({ added: 'a time before the finding', rests_on: 'NOT CARRIED', both_true: 'NO' });
  const CANNOT = e({ both_true: 'NO' });
  const answersOf: Record<string, unknown[]> = { STANDS: [e()], UNDERDETERMINED: [e(), NOT_CARRIED], [broken]: [NOT_CARRIED] };
  const col = (grade: string, two_questions?: unknown): any => ({ ...own, grade, reason: `"${s.verseWords}" ${SAID}`, layers: LAYERS, link_words: s.linkWords, ...on2(two_questions) });
  const on2 = (raw: unknown) => (raw === undefined ? {} : { two_questions: raw });
  const faults = (grade: string, raw: unknown) => which(twoQuestionsFaults({ ...own, grade, ...twoQuestionsOf(raw) } as any, CHECKLIST, ROUNDS, KJV));
  const sheet = (grade: string, two_questions?: unknown, still: unknown = FOOTED): any => ({
    links: [...CHECKLIST.defender_links, ...CHECKLIST.challenger_links].map((l: any) => ({ id: l.id, side: l.side, status: 'STANDS', reason: 'r', layers: LAYERS, ...(still ? { still_rests_on: still } : {}) })), answer_checks: [],
    collisions: CHECKLIST.collisions.map((c: any) => (c.id === s.id ? col(grade, two_questions) : { ...c, grade: 'STANDS', reason: 'r', layers: LAYERS, link_words: c.id === 'P1' ? 'begat the child' : 'by the oath', two_questions: [NO] })),
  });
  const back = (l: any) => validateJudgeLedger(l, ROUNDS, undefined, CHECKLIST, { kjvTextByRef: KJV }).defects.filter(isTwoQuestionsDefect);

  test(`TQ-2 ${s.side}: each way of answering goes with its grades and with no other`, () => on(() => {
    const table: Array<[string, unknown[], string[]]> = [
      ['the verse speaks of another thing', [NO], ['STANDS']],
      ['nothing added, both can be true', [e()], ['STANDS']],
      ['nothing added, they cannot', [CANNOT], [broken]],
      ['an added thing that is carried', [CARRIED], ['STANDS']],
      ['an added thing that is not carried', [NOT_CARRIED], [broken]],
      ['two meanings, one that agrees and one that cannot', [e(), NOT_CARRIED], ['UNDERDETERMINED']],
      ['two meanings, both agree: the link stands, or loses the verse under one of them', [e(), NO], ['STANDS', 'UNDERDETERMINED']],
      ['two meanings, neither agrees', [CANNOT, NOT_CARRIED], [broken]],
    ];
    for (const [name, list, may] of table) for (const grade of GRADES) {
      const other = /_LINK_BROKEN$/.test(grade) && grade !== broken;
      if (other) continue;
      assert.equal(faults(grade, list), may.includes(grade) ? '' : 'c', `${name}: ${grade}`);
    }
    assert.equal(faults('STANDS', [e({ added: 'a time', rests_on: 'NOT CARRIED', both_true: 'YES' })]), 'c', 'what is not carried does not count, so it makes nothing agree');
    assert.equal(faults(broken, [e({ added: 'a time', rests_on: 'NOT CARRIED', both_true: 'YES' })]), 'c');
  }));

  test(`TQ-3 ${s.side}: what an answer rests on is looked for in the link, in the verse, and in the laid rows`, () => on(() => {
    const may = (rests_on: unknown, added = 'NONE') => faults('STANDS', [e({ added, rests_on })]);
    for (const v of [s.verseWords, `"${s.verseWords}"`, `${s.verse} "${s.verseWords}"`, s.grammar]) assert.equal(may({ link: s.linkWords, verse: v }), '', v);
    for (const bad of [{ link: s.linkWords }, { verse: s.verseWords }, { link: 'words of nobody', verse: s.verseWords }, { link: s.linkWords, verse: 'words of nobody' }, { link: 'the', verse: s.verseWords }, { link: s.linkWords, verse: 'of' }]) assert.equal(may(bad), 'b', JSON.stringify(bad));
    assert.equal(may('NOT CARRIED'), 'bc', 'nothing was added, so nothing is missing');
    const added = 'a time before it';
    for (const good of [{ stated: `${s.verse} "${s.verseWords}"` }, { stated: `${s.otherVerse} "${s.otherWords}"` }, { stated: `${s.verse} [L2] "${s.grammar}"` }, `${s.otherVerse} "${s.otherWords}"`, { l1: 'the time', l2: 'the word', l3: 'NOT LAID' }, { l1: 'the time', l3: 'the seed' }]) assert.equal(may(good, added), '', JSON.stringify(good));
    for (const bad of [{ stated: `${s.verse} "words of nobody"` }, { stated: `Genesis 1:1 "In the beginning"` }, { stated: s.verse }, { stated: `"${s.verseWords}"` }, { l1: 'the time', l2: 'NOT LAID', l3: 'NOT LAID' }, { l1: 'the time', l2: 'LOST', l3: 'none' }, { link: s.linkWords, verse: s.verseWords }]) assert.equal(may(bad, added), 'b', JSON.stringify(bad));
    assert.equal(may({ stated: 'NOT CARRIED' }, added), 'c', 'the word inside the object is the word');
  }));

  test(`TQ-4 ${s.side}: an absent, blank or unreadable field is asked for, "none" is an answer in \`added\` alone, and a verse that does not speak of it is asked no more`, () => on(() => {
    for (const grade of GRADES.filter(g => !/_LINK_BROKEN$/.test(g) || g === broken)) {
      for (const raw of [...ABSENT, 'none', [], {}, [{}], 'STANDS', 7]) assert.equal(faults(grade, raw), 'a', `${grade} ${JSON.stringify(raw)}`);
      for (const field of ['meaning', 'speaks_of_it', 'added', 'rests_on', 'both_true']) for (const raw of ABSENT) assert.equal(faults(grade, (answersOf[grade] as any[]).map((x, i) => (i ? x : { ...x, [field]: raw }))), 'a', `${grade} ${field} ${String(raw)}`);
      assert.equal(faults(grade, [e(), e(), e()]), 'a', 'three');
    }
    for (const field of ['meaning', 'rests_on', 'both_true', 'speaks_of_it']) assert.equal(faults('STANDS', [e({ [field]: 'none' })]), 'a', field);
    for (const said of ['none', 'None.', '"NONE"']) assert.equal(faults('STANDS', [e({ added: said })]), '', said);
    assert.equal(faults('STANDS', e()), '', 'one entry that is not in a list');
    assert.equal(faults('STANDS', [e({ speaks_of_it: true, both_true: true })]), '', 'true and false are read');
    assert.equal(faults('STANDS', [e({ speaks_of_it: 'yes', both_true: 'Yes.' })]), '');
    for (const field of ['added', 'rests_on', 'both_true']) assert.equal(faults('STANDS', [{ ...NO, [field]: field === 'both_true' ? 'YES' : 'NONE' }]), 'a', field);
  }));

  test(`TQ-5 ${s.side}: a kept link that has a collision shows two lower layers; an adverse grade and a link that nothing presses do not`, () => on(() => {
    const f = (status: string, raw: unknown, id: string = s.pressed) => stillRestsOnFault({ id, status, ...stillRestsOnOf(raw) } as any, CHECKLIST);
    for (const status of ['STANDS', 'NARROWED_SPARED']) {
      for (const ok of [FOOTED, { l1: 'a verse', l3: 'a row' }, { l2: 'a word', l3: 'a row' }]) assert.equal(f(status, ok), null);
      for (const raw of [...ABSENT, 'none', {}, [], { l1: 'a verse' }, { l1: 'a verse', l2: 'LOST', l3: 'NOT LAID' }, { l1: 'a verse', l2: 'none', l3: '-' }]) assert.match(String(f(status, raw)), D, JSON.stringify(raw));
      assert.equal(f(status, undefined, s.side === 'DEFENDER' ? 'D1' : 'C1'), null, 'no collision');
    }
    for (const status of ['UNFOOTED_L4', 'CONCEDED', 'UNREADABLE']) assert.equal(f(status, undefined), null, status);
  }));

  test(`TQ-6 ${s.side}: the sheet goes back once, by name and with the closing line; what comes back is taken, and the grade is entered as given`, async () => {
    let asked = '';
    let calls = 0;
    const run = async (first: any, reply: any, parts: boolean) => {
      const cp: any = { run_token: 't', rounds: ROUNDS, canonical_checklist: CHECKLIST, request: {}, seats: { judges: [], panel: [], alternates: [] }, enforcer_log: [] };
      const j: any = { seat: 'sol', fam: 'openai', api_model: 'm', role: 'panel', raw_text: '', verdict_ledger: first, sheet_given_in_parts: parts, conversation_messages: [], step2_pending_defects: back(first) };
      const db = new Proxy({} as any, { get: (_: any, k) => async () => (k === 'readVersesByRefs' ? ROWS : []) });
      calls = 0;
      const out = await runWaveBjStep2RetryInFreshStep(cp, [j], { db, llm: { call: async (q: any) => { calls++; asked = q.messages.at(-1).content; if (reply instanceof Error) throw reply; return { text: typeof reply === 'string' ? reply : JSON.stringify(reply), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, elapsed_ms: 1 }; } } } as any, 'PANEL_CURING');
      const o: any = out.updatedOutcomes[0];
      assert.equal(o.removed ?? false, false, 'the judge keeps its seat');
      const l = o.verdict_ledger;
      return { c: l.collisions.find((c: any) => c.id === s.id), k: l.links.find((x: any) => x.id === s.pressed), l };
    };
    await on(async () => {
      // Each way in which a first sheet can end.
      const firsts: Array<[string, unknown, string]> = [
        ['STANDS', undefined, 'a'], ['UNDERDETERMINED', undefined, 'a'], ['STANDS', [e({ meaning: '' })], 'a'],
        ['STANDS', [e({ rests_on: { link: s.linkWords, verse: 'words of nobody' } })], 'b'], ['STANDS', [NOT_CARRIED], 'c'], ['UNDERDETERMINED', [e()], 'c'],
      ];
      for (const parts of [true, false]) for (const [grade, first, code] of firsts) {
        const name = `${grade} ${code} in parts ${parts}`;
        const start = () => sheet(grade, first === undefined ? undefined : twoQuestionsOf(first).two_questions);
        assert.equal(which(back(start()).map(d => String(d.parts_missing))), code, name);
        let r = await run(start(), { collisions: [{ id: s.id, two_questions: answersOf[grade] }] }, parts);
        assert.deepEqual([calls, r.c.grade, r.c.two_questions_missing], [1, grade, undefined], name);
        assert.equal(r.c.two_questions.length, answersOf[grade].length);
        assert.ok(asked.includes(QUESTIONS_CLOSING) && asked.includes(`${s.id}: `) && asked.includes('holds only these items'), asked);
        // The other grade that its answers bear out, with the link that rests on it.
        const to = grade === 'STANDS' ? 'UNDERDETERMINED' : 'STANDS';
        r = await run(start(), { links: [], answer_checks: [], collisions: [col(to, answersOf[to])] }, parts);
        assert.deepEqual([r.c.grade, r.c.two_questions_missing], [to, undefined], `${name} to ${to}`);
        r = await run(start(), { links: [], answer_checks: [], collisions: [col(to)] }, parts);
        assert.deepEqual([r.c.grade, r.c.two_questions, Boolean(r.c.two_questions_missing)], [to, undefined, true], 'answers given for another grade do not stand beside the new one');
        for (const raw of [...ABSENT.slice(1), 'none', [], {}]) {
          r = await run(start(), { collisions: [{ id: s.id, two_questions: raw }] }, parts);
          assert.deepEqual([r.c.grade, Boolean(r.c.two_questions_missing)], [grade, true], `${name}: ${JSON.stringify(raw)}`);
        }
        for (const lost of ['no json', new Error('504'), {}]) {
          r = await run(start(), lost, parts);
          assert.deepEqual([r.c.grade, Boolean(r.c.two_questions_missing)], [grade, true], `${name}: ${String(lost)}`);
        }
        assert.ok(twoQuestionsMissingLines(r.l).some(x => x.startsWith(`- Collision ${s.id} (${s.verse}): `)));
      }
      for (const parts of [true, false]) {
        const start = () => sheet('STANDS', twoQuestionsOf(answersOf.STANDS).two_questions, null);
        let r = await run(start(), { links: CHECKLIST.collisions.map((c: any) => ({ id: c.def_link || c.chal_link, still_rests_on: FOOTED })) }, parts);
        assert.deepEqual([r.k.status, r.k.still_rests_on, r.k.still_rests_on_missing], ['STANDS', FOOTED, undefined]);
        r = await run(start(), { links: [{ id: s.pressed, side: s.side, status: 'UNFOOTED_L4', reason: 'It lost its verse.', layers: LAYERS, statement: SAID }] }, parts);
        assert.deepEqual([r.k.status, r.k.still_rests_on_missing], ['UNFOOTED_L4', undefined]);
        for (const raw of [...ABSENT.slice(1), 'none', {}]) {
          r = await run(start(), { links: [{ id: s.pressed, still_rests_on: raw }] }, parts);
          assert.deepEqual([r.k.status, Boolean(r.k.still_rests_on_missing)], ['STANDS', true], JSON.stringify(raw));
        }
      }
    });
  });

  test(`TQ-7 ${s.side}: the sheet prints the answers to every reader; the mark of what is missing stands in the transcript alone; off, nothing is asked`, async () => {
    await on(() => {
      const l = sheet('STANDS', twoQuestionsOf(answersOf.STANDS).two_questions);
      const page = renderLedgerMarkdown('sol', l, deriveSeatOutcome(l));
      assert.ok(page.includes(' -- THE TWO QUESTIONS: meaning: ') && page.includes(' -- STILL RESTS ON: [L1] the verse tells the time'), page);
      const bad = sheet('STANDS');
      stampUnresolvedWeighFirstLacks(bad, back(bad));
      assert.equal(twoQuestionsMissingLines(bad).length, 1);
      assert.ok(!renderLedgerMarkdown('sol', bad, deriveSeatOutcome(bad)).includes('two_questions'));
    });
    await off(() => {
      const l = sheet('STANDS', undefined, null);
      for (const c of l.collisions) delete c.two_questions; // the reader of a sheet takes none while it is off
      assert.deepEqual(back(l), []);
      assert.ok(!/TWO QUESTIONS|STILL RESTS ON/.test(renderLedgerMarkdown('sol', l, deriveSeatOutcome(l))));
    });
  });

  test(`TQ-8 ${s.side}, Central Enforcer: one return, together with what else is missing; no grade is lost, and an item not sent back stays`, async () => {
    const seat = (name: string, model: string) => ({ seat: name, fam: 'openai', api_model: model, family: 'openai', active: true, can_judge: true });
    const run = async (items: object[], reply: unknown) => {
      const cp: any = createInitialCheckpoint({ topic: 't', defender: { engine: 'claude', profile: 'plain' }, challenger: { engine: 'opus', profile: 'plain' }, run_token: 'T242' } as any);
      Object.assign(cp, {
        seats: { ...cp.seats, enforcer: seat('sol62', 'openai/gpt-6.2-sol'), judges: [seat('sol', 'openai/gpt-6.1-sol')], alternates: [] }, model_catalog: [], rounds: ROUNDS, canonical_checklist: CHECKLIST,
        panel_judgments: [{ seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', role: 'panel', raw_text: '{}', removed: false, drv_items: [], verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }], answer_checks: [], collisions: [] } }],
      });
      const asked: string[] = [];
      const llm = { async call(r: any) {
        const again = r.stage === 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK';
        if (again) { asked.push(r.messages.at(-1).content); if (reply instanceof Error) throw reply; }
        return { text: again ? (typeof reply === 'string' ? reply : JSON.stringify(reply)) : JSON.stringify({ items }), finish_reason: 'stop' };
      } };
      const after = await stageEnforcers(cp, { llm, db: { readVersesByRefs: async () => ROWS, readOriginalWords: async () => [], readLexiconWords: async () => [] } } as any);
      return { asked, items: (after.central_enforcer_ref?.items || []) as any[], note: after.enforcer_log.map(l => l.cure_reason || '').join(' ') };
    };
    const item = (over: object = {}) => ({ id: s.id, kind: 'collision', side: s.side, verse: s.verse, grade: 'STANDS', layers: LAYERS, reason: SAID, link_words: s.linkWords, two_questions: answersOf.STANDS, ...over });
    const kept = (over: object = {}) => ({ id: s.pressed, kind: 'link', side: s.side, grade: 'STANDS', layers: LAYERS, reason: SAID, still_rests_on: FOOTED, ...over });
    await on(async () => {
      let r = await run([item(), kept()], {});
      assert.deepEqual([r.asked.length, r.items.map(x => x.grade)], [0, ['STANDS', 'STANDS']], r.asked[0]);
      for (const raw of [...ABSENT, 'none']) {
        r = await run([item({ two_questions: raw }), kept({ still_rests_on: raw })], { items: [{ id: s.id, two_questions: answersOf.STANDS }, { id: s.pressed, still_rests_on: FOOTED }] });
        assert.deepEqual([r.asked.length, r.items.map(x => x.grade), r.items[0].two_questions?.length, r.items[1].still_rests_on], [1, ['STANDS', 'STANDS'], 1, FOOTED], String(raw));
        assert.ok(r.asked[0].includes(QUESTIONS_CLOSING) && r.asked[0].includes(`${s.id}: `) && r.asked[0].includes(`${s.pressed}: `), r.asked[0]);
        assert.doesNotMatch(r.note, /two_questions_missing/);
        r = await run([item({ two_questions: raw }), kept()], { items: [{ id: s.id, two_questions: raw }] });
        assert.deepEqual([r.asked.length, r.items.map(x => x.grade)], [1, ['STANDS', 'STANDS']], String(raw));
        assert.match(r.note, new RegExp(`two_questions_missing=\\[${s.id}: `));
      }
      r = await run([item({ two_questions: undefined }), kept()], { items: [item({ grade: broken, two_questions: answersOf[broken] }), kept({ grade: 'UNFOOTED_L4', still_rests_on: undefined })] });
      assert.deepEqual(r.items.map(x => x.grade), [broken, 'UNFOOTED_L4'], 'the ruling is changed, and the link that rests on it');
      for (const lost of ['no json', new Error('504'), {}]) {
        r = await run([item({ two_questions: undefined }), kept()], lost);
        assert.deepEqual(r.items.map(x => x.grade), ['STANDS', 'STANDS'], String(lost));
      }
      r = await run([item({ two_questions: undefined, layers: undefined })], { items: [item()] });
      assert.deepEqual([r.asked.length, r.items[0]?.grade, r.items[0]?.two_questions?.length], [1, 'STANDS', 1], 'missing layers and missing answers in one return');
    });
    const quiet = await off(() => run([item({ two_questions: undefined }), kept({ still_rests_on: undefined })], {}));
    assert.equal(quiet.asked.length, 0);
  });

  // The answer pressed at the verse, graded by the same judge (Wall 19878 D).
  const V = s.side === 'DEFENDER' ? 'V1' : 'V2';
  const LIST: any = { ...CHECKLIST, pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18' }, { id: 'V2', side: 'CHALLENGER', verse: 'Acts 2:30' }] };
  const mark = (grade: string, id: string = V): any => ({ id, side: LIST.pressed_verses.find((v: any) => v.id === id).side, verse: LIST.pressed_verses.find((v: any) => v.id === id).verse, grade, reason: SAID, layers: LAYERS });
  const marked = (grade: string, own: string, over: object = {}): any => {
    const l = sheet(grade, twoQuestionsOf(answersOf[grade]).two_questions);
    l.answer_checks = LIST.pressed_verses.map((v: any) => mark(v.id === V ? own : 'MEETS', v.id));
    Object.assign(l.collisions.find((c: any) => c.id === s.id), over);
    return l;
  };
  const E = 'MEETS_BESIDE_OPEN';
  const codes = (l: any) => validateJudgeLedger(l, ROUNDS, undefined, LIST, { kjvTextByRef: KJV }).defects.filter(isTwoQuestionsDefect).map(d => `${d.item_id} ${d.code}`);

  test(`TQ-13 ${s.side}: an answer graded MEETS beside its press left open goes back once; each of the three ways out is taken, and code changes no grade`, async () => {
    const run = async (first: any, reply: any, parts: boolean, faults?: any[]) => {
      let asked = '';
      const cp: any = { run_token: 't', rounds: ROUNDS, canonical_checklist: LIST, request: { bad_testimony_dashboard: { enabled: true, violationStatementsEnabled: true } }, seats: { judges: [], panel: [], alternates: [] }, enforcer_log: [] };
      const j: any = { seat: 'sol', fam: 'openai', api_model: 'm', role: 'panel', raw_text: '', verdict_ledger: first, sheet_given_in_parts: parts, conversation_messages: [], step2_pending_defects: faults ?? validateJudgeLedger(first, ROUNDS, undefined, LIST, { kjvTextByRef: KJV }).defects.filter(isTwoQuestionsDefect) };
      const db = new Proxy({} as any, { get: (_: any, k) => async () => (k === 'readVersesByRefs' ? ROWS : []) });
      const out = await runWaveBjStep2RetryInFreshStep(cp, [j], { db, llm: { call: async (q: any) => { asked = q.messages.at(-1).content; if (reply instanceof Error) throw reply; return { text: typeof reply === 'string' ? reply : JSON.stringify(reply), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, elapsed_ms: 1 }; } } } as any, 'PANEL_CURING');
      const l = out.updatedOutcomes[0].verdict_ledger as any;
      const c = l.collisions.find((x: any) => x.id === s.id);
      return { asked, l, c, got: [c.grade, l.answer_checks.find((a: any) => a.id === V).grade, Boolean(c.two_questions_missing)] };
    };
    const page = await on(PAGES.judge);
    assert.equal(count(page, MEETS_BESIDE_OPEN_RULE), 1);
    assert.equal(count(await on(PAGES.enforcer), MEETS_BESIDE_OPEN_RULE), 1);
    assert.ok(!(await off(PAGES.judge)).includes('kept_open_because'));
    await on(async () => {
      assert.deepEqual(codes(marked('UNDERDETERMINED', 'MEETS')), [`${s.id} ${E}`]);
      for (const own of ['MISSES', 'UNREADABLE']) assert.deepEqual(codes(marked('UNDERDETERMINED', own)), [], own);
      assert.deepEqual(codes(marked('STANDS', 'MEETS')), []);
      assert.deepEqual(codes(marked('UNDERDETERMINED', 'MEETS', { kept_open_because: SAID })), []);
      for (const parts of [true, false]) {
        const start = () => marked('UNDERDETERMINED', 'MEETS');
        let r = await run(start(), { links: [], answer_checks: [{ ...mark('MISSES'), quoted_answer: s.side === 'DEFENDER' ? 'The espousal stood before the taking.' : 'The oath is of the throne alone.' }], collisions: [] }, parts);
        assert.deepEqual(r.got, ['UNDERDETERMINED', 'MISSES', false], 'one: the answer misses');
        assert.ok(r.asked.includes(`${s.id}: you graded the answer at this verse "MEETS"`) && r.asked.includes(WITHDRAWN_ANSWER_MARKS) && !/\(LINK /.test(r.asked), r.asked);
        r = await run(start(), { links: [], answer_checks: [], collisions: [col('STANDS', answersOf.STANDS)] }, parts);
        assert.deepEqual(r.got, ['STANDS', 'MEETS', false], 'two: the press stands');
        r = await run(start(), { collisions: [{ id: s.id, kept_open_because: 'The answer meets one meaning only.' }] }, parts);
        assert.deepEqual([...r.got, r.c.kept_open_because], ['UNDERDETERMINED', 'MEETS', false, 'The answer meets one meaning only.'], 'three: both are kept');
        assert.ok(renderLedgerMarkdown('sol', r.l, deriveSeatOutcome(r.l)).includes(' -- KEPT OPEN BECAUSE: The answer meets one meaning only.'));
        for (const raw of [...ABSENT.slice(1), 'none']) {
          r = await run(start(), { collisions: [{ id: s.id, kept_open_because: raw }] }, parts);
          assert.deepEqual(r.got, ['UNDERDETERMINED', 'MEETS', true], String(raw));
        }
        for (const lost of ['no json', new Error('504'), {}]) assert.deepEqual((await run(start(), lost, parts)).got, ['UNDERDETERMINED', 'MEETS', true], String(lost));
        assert.ok(twoQuestionsMissingLines(r.l).some(x => x.startsWith(`- Collision ${s.id} (${s.verse}): you graded the answer`)));
        // Another judge's item at another verse is not taken with it.
        const other = V === 'V1' ? 'V2' : 'V1';
        r = await run(start(), { answer_checks: [mark('MISSES', other)], collisions: [{ id: s.id, kept_open_because: SAID }] }, parts);
        assert.equal(r.l.answer_checks.find((a: any) => a.id === other).grade, 'MEETS');
        // A break given in the return for want of the answers: with its own mark at the verse it is taken.
        const bare = marked('STANDS', 'MEETS', { two_questions: undefined });
        const answer = s.side === 'DEFENDER' ? 'The espousal stood before the taking.' : 'The oath is of the throne alone.';
        const breaks = { ...col(broken, answersOf[broken]), pressed_verse: `${s.verse} "${KJV.get(s.verse)}"`, quoted_answer: answer, why_not_fit: 'It carries no time.', layers: { ...LAYERS, statement: SAID } };
        r = await run(bare, { answer_checks: [{ ...mark('MISSES'), quoted_answer: answer }], collisions: [breaks] }, parts);
        assert.deepEqual(r.got, [broken, 'MISSES', false], 'a break with its own mark');
      }
    });
    await on(() => {
      const l = marked('UNDERDETERMINED', 'MEETS', { reason: 'Both stand.' });
      const all = validateJudgeLedger(l, ROUNDS, undefined, LIST, { kjvTextByRef: KJV }).defects.filter(d => d.item_id === s.id);
      assert.deepEqual(all.map(d => d.code).sort(), [E, 'OPEN_WITHOUT_ITS_PARTS'], 'both are found');
      const page = buildVerdictLedgerRetryUserPrompt(all, true, { onlyItemsAtFault: true });
      assert.ok(count(page, '\n1. COLLISION ') === 1 && !/\n2\. /.test(page) && page.includes(`\n${s.id}: you graded the answer`), page);
      assert.equal(count(page, QUESTIONS_CLOSING), 1);
      assert.ok(page.includes('and each link and answer check whose grade your ruling changes') && !/MECHANICAL/.test(page));
    });
    // A press left open at one collision bars no break at another one that rests on the same verse (Wall 19890 B).
    for (const page of [await on(PAGES.judge), await on(PAGES.enforcer)]) assert.ok(!/MEETS["`] or ["`]UNDERDETERMINED["`] for that side/.test(page) && count(page, 'is given only where the answer shows the fit.') === 1);
    assert.match(await off(PAGES.judge), /MEETS["`] or ["`]UNDERDETERMINED["`] for that side/);
    await off(() => assert.deepEqual(codes(marked('UNDERDETERMINED', 'MEETS')), []));
  });

  test(`TQ-14 ${s.side}, Central Enforcer: the same three ways, in its one return`, () => on(() => {
    const items = (grade: string, own: string, over: object = {}) => [{ id: s.id, kind: 'collision', grade, two_questions: answersOf[grade], ...over }, { id: V, kind: 'answer_check', grade: own }, { id: s.pressed, kind: 'link', grade: 'STANDS', still_rests_on: FOOTED }];
    const left = (l: unknown) => enforcerItemsWithoutQuestions(l, LIST, ROUNDS, KJV).map(d => d.code);
    const first = items('UNDERDETERMINED', 'MEETS');
    const faults = enforcerItemsWithoutQuestions(first, LIST, ROUNDS, KJV);
    assert.deepEqual(faults.map(d => d.code), [E]);
    assert.ok(askTwoQuestions(faults).includes(WITHDRAWN_ANSWER_MARKS));
    for (const [reply, grades] of [
      [[{ id: V, grade: 'MISSES', layers: LAYERS }], ['UNDERDETERMINED', 'MISSES']],
      [[{ id: s.id, grade: 'STANDS', two_questions: answersOf.STANDS, layers: LAYERS }], ['STANDS', 'MEETS']],
      [[{ id: s.id, kept_open_because: SAID }], ['UNDERDETERMINED', 'MEETS']],
    ] as Array<[object[], string[]]>) {
      const now = takeEnforcerQuestions(first, { items: reply }, faults, LIST) as any[];
      assert.deepEqual([now.slice(0, 2).map(x => x.grade), left(now)], [grades, []]);
    }
    for (const raw of [...ABSENT, 'none']) assert.deepEqual(left(takeEnforcerQuestions(first, { items: [{ id: s.id, kept_open_because: raw }] }, faults, LIST)), [E], String(raw));
    for (const own of ['MISSES', '']) assert.deepEqual(left(items('UNDERDETERMINED', own)), [], own);
  }));

  test(`TQ-9 ${s.side}, Reconsideration: ACCEPT brings the answers of the new grade, with one return; HOLD keeps those of the sheet`, async () => {
    const run = async (first: object, second: unknown) => {
      const cp: any = { run_token: 't', rounds: ROUNDS, canonical_checklist: CHECKLIST, central_enforcer_ref: { items: [{ id: s.id, kind: 'collision', side: s.side, verse: s.verse, grade: 'UNDERDETERMINED', layers: LAYERS, reason: SAID, link_words: s.linkWords }] }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [], flags: {}, stage_times: {} };
      const me: any = { seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', removed: false, conversation_messages: [], verdict_ledger: sheet('STANDS', twoQuestionsOf(answersOf.STANDS).two_questions) };
      const sent: string[] = [];
      const llm = { async call(q: any) { sent.push(q.messages.at(-1).content); if (sent.length > 1 && second instanceof Error) throw second; return { text: JSON.stringify(sent.length > 1 ? second : { replies: [{ item_id: s.id, layers: LAYERS, link_words: s.linkWords, reason: `"${s.verseWords}" ${SAID}`, statement: SAID, ...first }] }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } };
      const res: any = await runWaveBjReconPhaseForOutcomes(cp, [me], { llm } as any, Date.now() + 600_000);
      return { sent, reply: res.repliesBySeat.sol[0], after: applyReconsiderationAndOversight(me.verdict_ledger, 'sol', cp.central_enforcer_ref, res.repliesBySeat.sol, [], undefined, { rounds: ROUNDS, checklist: CHECKLIST, kjvCheckFn: () => true } as any).ledger.collisions.find((x: any) => x.id === s.id)! as any };
    };
    const accept = { action: 'ACCEPT', new_grade: 'UNDERDETERMINED' };
    await on(async () => {
      let r = await run({ ...accept, two_questions: answersOf.UNDERDETERMINED }, {});
      assert.deepEqual([r.sent.length, r.after.grade, r.after.two_questions?.length], [1, 'UNDERDETERMINED', 2], r.sent[1]);
      r = await run({ action: 'HOLD' }, {});
      assert.deepEqual([r.sent.length, r.after.grade, r.after.two_questions?.length], [1, 'STANDS', 1], r.sent[1]);
      for (const raw of [...ABSENT, 'none']) {
        r = await run({ ...accept, two_questions: raw }, { collisions: [{ id: s.id, two_questions: answersOf.UNDERDETERMINED }] });
        assert.deepEqual([r.sent.length, r.reply.action, r.after.grade, r.after.two_questions?.length, Boolean(r.after.two_questions_missing)], [2, 'ACCEPT', 'UNDERDETERMINED', 2, false], String(raw));
        for (const lost of [{ collisions: [{ id: s.id, two_questions: raw }] }, {}, new Error('504')]) {
          r = await run({ ...accept, two_questions: raw }, lost);
          assert.deepEqual([r.sent.length, r.after.grade, r.after.two_questions, Boolean(r.after.two_questions_missing)], [2, 'UNDERDETERMINED', undefined, true], `${String(raw)} ${String(lost)}`);
        }
      }
    });
    assert.equal((await off(() => run(accept, {}))).sent.length, 1);
  });

  test(`TQ-10 ${s.side}, answers to Final Oversight: with another grade the old answers do not stand, and the answer is entered as given`, () => on(async () => {
    const ledger = sheet('UNDERDETERMINED', twoQuestionsOf(answersOf.UNDERDETERMINED).two_questions);
    const config = { enabled: true, partAEnabled: true, phase2Enabled: true, violationStatementsEnabled: true };
    const run = async (answer: object) => {
      const cp: any = {
        run_token: 'T242', stage_cursor: 'PANEL_OVERSIGHT_ANSWERS', request: { topic: 'T', bad_testimony_dashboard: config }, flags: {}, rounds: ROUNDS, call_costs: [], enforcer_log: [], stage_times: {}, canonical_checklist: CHECKLIST,
        panel_judgments: [{ seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', raw_text: '', removed: false, verdict_ledger: structuredClone(ledger), derived_outcome: deriveSeatOutcome(ledger), conversation_messages: [] }],
        bad_testimony_dashboard: { enabled: true, config, phase2_oversight_pending_findings: { sol: [{ seat: 'sol', item_id: s.id, kind: 'collision', verdict: 'VETO', reason: 'It is not so.', layers: LAYERS, current_grade: 'UNDERDETERMINED' }] } },
        seats: { judges: [{ seat: 'sol', fam: 'openai', api_model: 'm', active: true }], alternates: [], enforcer: null, enforcer2: null },
      };
      const out: any = await stagePanelOversightAnswers(cp, { llm: { async call() { return { text: JSON.stringify({ oversight_answers: [{ item_id: s.id, layers: LAYERS, words: SAID, link_words: s.linkWords, ...answer }] }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } }, db: { readVersesByRefs: async () => ROWS } } as any);
      return out.panel_judgments[0].verdict_ledger.collisions.find((x: any) => x.id === s.id);
    };
    const c = await run({ answer: 'CORRECTED', grade: 'STANDS' });
    assert.deepEqual([c.grade, c.two_questions], ['STANDS', undefined]);
    const same = await run({ answer: 'KEPT', grade: 'UNDERDETERMINED' });
    assert.deepEqual([same.grade, same.two_questions?.length], ['UNDERDETERMINED', 2]);
  }));

  test(`TQ-11 ${s.side}, a sheet in parts: the collisions come first, a later part may change one, and nothing given before is lost`, () => on(() => {
    const state = startSheetParts(CHECKLIST, true)!;
    assert.ok(state, 'the sheet is given in parts');
    assert.equal(state.parts[0].kind, 'collisions');
    assert.ok(state.parts.some(p => p.kind === 'links'));
    let st = state;
    const reply = (kind: string, index: number): any => ({
      ...(index === 0 ? { concede_answers: [{ id: 'D2', answer: 'AGREE' }] } : {}),
      ...(kind === 'collisions' ? { collisions: sheet('STANDS', answersOf.STANDS).collisions.filter((c: any) => state.parts[index].items.some((i: any) => i.id === c.id)) } : {}),
      ...(kind === 'links' ? { links: sheet('STANDS').links.filter((l: any) => state.parts[index].items.some((i: any) => i.id === l.id)), changed: { collisions: [{ ...col('UNDERDETERMINED', answersOf.UNDERDETERMINED), layers: { ...LAYERS, statement: SAID }, why: `The row says "${s.verseWords}".` }] } } : {}),
    });
    state.parts.forEach((p, index) => {
      const page = buildSheetPartUserPrompt({ ...st, index }, CHECKLIST);
      assert.equal(count(page, '"changed":{') > 0, p.kind === 'links', `part ${index + 1}`);
      assert.ok(!page.includes('undefined'));
      st = takeSheetPartReply({ ...st, index }, JSON.stringify(reply(p.kind, index)), p.items, CHECKLIST, ROUNDS);
    });
    const joined = JSON.parse(joinSheetParts(st, CHECKLIST));
    const c = joined.collisions.find((x: any) => x.id === s.id);
    assert.ok(st.changes.some(x => x.id === s.id && x.taken), JSON.stringify([st.changes, st.notes]));
    assert.deepEqual([c.grade, c.two_questions.length, joined.collisions.length], ['UNDERDETERMINED', 2, 2]);
    assert.deepEqual(joined.links.map((l: any) => Boolean(l.still_rests_on)), [true, true, true, true]);
  }));
}

test('TQ-12: the return names each lack, and its closing line stands once', () => on(() => {
  const l = { links: [{ id: 'D2', side: 'DEFENDER', status: 'STANDS', reason: 'r', layers: LAYERS }], answer_checks: [], collisions: [{ ...CHECKLIST.collisions[0], grade: 'STANDS', reason: 'r', layers: LAYERS, link_words: 'begat the child' }] } as any;
  const defects = validateJudgeLedger(l, ROUNDS, undefined, CHECKLIST).defects.filter(isTwoQuestionsDefect);
  assert.deepEqual(defects.map(d => [d.item_id, d.code]), [['D2', 'STILL_RESTS_ON_NOT_SHOWN'], ['P1', 'TWO_QUESTIONS_NOT_SHOWN']].sort((a, b) => defects.findIndex(d => d.item_id === a[0]) - defects.findIndex(d => d.item_id === b[0])));
  const page = buildVerdictLedgerRetryUserPrompt(defects, true, { onlyItemsAtFault: true });
  assert.equal(count(page, QUESTIONS_CLOSING), 1);
  assert.ok(!page.includes('(LINK D2)'), 'the name of the link is for the engine');
}));

test('TQ-13: hardening (laidGrammar scoping, checksAt canonical refs/ranges, keptOpenOf minimum words)', () => on(() => {
  // 1. laidGrammar must not leak [L2] from an ANSWER block into verses cited only in [L3]/[L4] or another PRESSED WITH line.
  const crossRounds: any = {
    CR1: 'D1: Joseph knew Mary.',
    DR2: [
      'PRESSED WITH:',
      'Matthew 1:20 "for that which is conceived in her" -- MEANS: origin -- [L2] ek (G1537, out of) | [L3] Matthew 1:18 "she was found with child"',
      'Luke 1:35 "The Holy Ghost shall come upon thee" -- MEANS: power -- [L2] eperchomai (G1904, come upon) | [L3] Luke 1:34 "seeing I know not a man"',
    ].join('\n'),
    CR3: [
      'ANSWER: Matthew 1:18',
      '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      '[L2] synerchomai (G4905, to convene, come together)',
      '[L3] Matthew 1:20 "fear not to take unto thee Mary thy wife"',
      '[L4] Luke 1:35 and Matthew 1:20 stand together with Matthew 1:18.',
    ].join('\n'),
  };
  const crossList: any = {
    defender_links: [link('DEFENDER', 'D1', 1, 'Joseph knew Mary.')],
    challenger_links: [],
    pressed_verses: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20' },
      { id: 'V2', side: 'DEFENDER', verse: 'Luke 1:35' },
      { id: 'V3', side: 'DEFENDER', verse: 'Luke 1:34' },
    ],
    collisions: [
      { id: 'P4', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, premise: 1, verse: 'Matthew 1:20', verses: ['Matthew 1:20'] },
      { id: 'P6', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, premise: 1, verse: 'Luke 1:35', verses: ['Luke 1:35'] },
    ],
  };
  const crossKjv = new Map([
    ...KJV.entries(),
    ['Matthew 1:20', 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.'],
    ['Luke 1:35', 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.'],
  ]);
  const leakP4 = twoQuestionsFaults({
    ...crossList.collisions[0],
    grade: 'STANDS',
    ...twoQuestionsOf([{ meaning: 'm', speaks_of_it: 'YES', added: 'a limit', rests_on: { stated: 'Matthew 1:20 [L2] "synerchomai G4905"' }, both_true: 'YES' }]),
  } as any, crossList, crossRounds, crossKjv);
  assert.equal(which(leakP4), 'b', 'Matthew 1:20 must not borrow G4905 from Matthew 1:18 ANSWER block');

  const leakP4NoKjv = twoQuestionsFaults({
    ...crossList.collisions[0],
    grade: 'STANDS',
    ...twoQuestionsOf([{ meaning: 'm', speaks_of_it: 'YES', added: 'a limit', rests_on: { stated: 'Matthew 1:20 [L2] "synerchomai G4905"' }, both_true: 'YES' }]),
  } as any, crossList, crossRounds, KJV);
  assert.equal(which(leakP4NoKjv), 'b', 'explicit [L2] claim must not bypass laidGrammar when KJV map lacks the verse');

  const leakP6 = twoQuestionsFaults({
    ...crossList.collisions[1],
    grade: 'STANDS',
    ...twoQuestionsOf([{ meaning: 'm', speaks_of_it: 'YES', added: 'a limit', rests_on: { stated: 'Luke 1:35 [L2] "synerchomai G4905"' }, both_true: 'YES' }]),
  } as any, crossList, crossRounds, crossKjv);
  assert.equal(which(leakP6), 'b', 'Luke 1:35 must not borrow G4905 from Matthew 1:18 [L4] mention');

  const validP4 = twoQuestionsFaults({
    ...crossList.collisions[0],
    grade: 'STANDS',
    ...twoQuestionsOf([{ meaning: 'm', speaks_of_it: 'YES', added: 'a limit', rests_on: { stated: 'Matthew 1:20 [L2] "G1537, out of"' }, both_true: 'YES' }]),
  } as any, crossList, crossRounds, crossKjv);
  assert.equal(which(validP4), '', 'Matthew 1:20 must accept its own PRESSED WITH [L2]');

  const validP6 = twoQuestionsFaults({
    ...crossList.collisions[1],
    grade: 'STANDS',
    ...twoQuestionsOf([{ meaning: 'm', speaks_of_it: 'YES', added: 'a limit', rests_on: { stated: 'Luke 1:35 [L2] "G1904, come upon"' }, both_true: 'YES' }]),
  } as any, crossList, crossRounds, crossKjv);
  assert.equal(which(validP6), '', 'Luke 1:35 must accept its own PRESSED WITH [L2] after prior line [L3]');

  // 2. checksAt resolves abbreviated refs and verse ranges canonically.
  const abbrList: any = {
    defender_links: crossList.defender_links,
    challenger_links: [],
    pressed_verses: crossList.pressed_verses,
    collisions: [
      { id: 'P4', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, premise: 1, verse: 'Matt 1:20', verses: ['Matt 1:20'] },
      { id: 'P6', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, premise: 1, verse: 'Luke 1:34-35', verses: ['Luke 1:34-35'] },
    ],
  };
  assert.deepEqual(checksAt(abbrList.collisions[0], abbrList), ['V1'], 'abbreviated Matt 1:20 matches Matthew 1:20');
  assert.deepEqual(checksAt(abbrList.collisions[1], abbrList), ['V2', 'V3'], 'range Luke 1:34-35 matches both Luke 1:34 and Luke 1:35');

  // 3. keptOpenOf rejects punctuation and 1-word stubs while accepting >=2 real words.
  for (const stub of ['?', '!', 'x', 'ok', 'yes', 'open', 'kept', '  ...  ']) {
    assert.deepEqual(keptOpenOf(stub), {}, `stub rejected: ${JSON.stringify(stub)}`);
  }
  assert.deepEqual(keptOpenOf('Two meanings stand.'), { kept_open_because: 'Two meanings stand.' });
}));
