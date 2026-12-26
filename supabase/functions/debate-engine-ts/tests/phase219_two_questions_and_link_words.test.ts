/**
 * The two questions of Commitment 7 and `link_words` at every collision (Walls 19526 C, 19530 D, 19532 C, 19540 A, 19542 B).
 * No model is called; each case stands on both sides, and with the switch off no page and no sheet changes.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { LINK_WORDS_RULE, linkWordsFault, linkWordsOf, soundLinkWords } from '../core/link_words.ts';
import { TWO_QUESTIONS_FORM } from '../core/two_questions.ts';
import { partsMissingLines } from '../core/open_grade_parts.ts';
import { COMMITMENT_13, TWO_QUESTIONS } from '../core/signed_words.ts';
import { applyReconsiderationAndOversight, deriveSeatOutcome, renderLedgerMarkdown, stampUnresolvedWeighFirstLacks, validateJudgeLedger } from '../core/verdict_ledger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { runWaveBjReconPhaseForOutcomes, runWaveBjStep2RetryInFreshStep, stageEnforcers, stagePanelOversightAnswers } from '../orchestrator/stages_panel.ts';
import {
  buildCentralEnforcerMessages, buildFinalOversightMessages, buildPanelPosturePrompt, buildPhase2JudgeCall2UserPrompt, buildPhase2OversightFindingPrompt,
  buildReconsiderationUserPrompt, buildVerdictLedgerJudgeMessages, buildVerdictLedgerRetryUserPrompt,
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
const CLAIM = { DEFENDER: 'Joseph begat the child within the espousal', CHALLENGER: 'The throne is his by the oath and not by the flesh' } as const;
const link = (side: 'DEFENDER' | 'CHALLENGER', id: string, num: number, claim: string) => ({ id, side, num, claim, is_keystone: num === 1 });
const CHECKLIST: any = {
  defender_links: [link('DEFENDER', 'D1', 1, 'The seed is his'), link('DEFENDER', 'D2', 2, CLAIM.DEFENDER)],
  challenger_links: [link('CHALLENGER', 'C1', 1, 'The birth is told'), link('CHALLENGER', 'C2', 2, CLAIM.CHALLENGER)],
  pressed_verses: [],
  collisions: [
    { id: 'P1', target_side: 'DEFENDER', def_link: 'D2', chal_link: 'C2', premise: 2, verse: 'Matthew 1:18', verses: ['Matthew 1:18'] },
    { id: 'P2', target_side: 'CHALLENGER', def_link: 'D2', chal_link: 'C2', premise: 2, verse: 'Acts 2:30', verses: ['Acts 2:30'] },
  ],
};
const ROUNDS: any = {
  CR1: 'D1: a\nD2: b', DR1: 'C1: a\nC2: b', CR2: 'c', DR2: 'd',
  CR3: '## LINK 2\n\n[L1] Matthew 1:18 "before they came together"\n[L4] The espousal stood before the taking.', DR3: '## LINK 2\n\n[L1] Acts 2:30 "of the fruit of his loins"\n[L4] The oath is of the throne alone.', CR4: 'g', DR4: 'h',
};
const ROWS = [
  { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;' },
  { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
  { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
];
const GRADES = ['STANDS', 'DEFENDER_LINK_BROKEN', 'CHALLENGER_LINK_BROKEN', 'UNDERDETERMINED'] as const;
const ABSENT: unknown[] = [undefined, null, '', '   ', 'null', '"null"', 'none', 'None.', 'n/a', 'N/A', 'undefined', '-', '--', '\u2013', '\u2014', '...'];
/** Answers under the two questions that go with a grade (phase242 holds their own cases). */
const CAN = { meaning: 'The row tells the birth.', speaks_of_it: 'NO', added: 'NOT ASKED', rests_on: 'NOT ASKED', both_true: 'NOT ASKED' };
const CANNOT = { meaning: 'The row tells the birth.', speaks_of_it: 'YES', added: 'a later time', rests_on: 'NOT CARRIED', both_true: 'NO' };
const answers = (grade: string) => ({ two_questions: grade === 'STANDS' ? [CAN] : grade === 'UNDERDETERMINED' ? [CAN, CANNOT] : [CANNOT] });
const SIDES = [['DEFENDER', 'P1', 'D2', 'begat the child within the espousal', 'by the oath and not by the flesh'], ['CHALLENGER', 'P2', 'C2', 'by the oath and not by the flesh', 'begat the child within the espousal']] as const;

test('LW-1: the text of Commitment 7 is the one that was agreed, letter for letter, and stands after the sentence on the cut lexicon line', async () => {
  assert.equal(createHash('md5').update(TWO_QUESTIONS).digest('hex'), '864d9659c05f7ec9e489910de241de34');
  const page = () => buildPanelPosturePrompt(true, true, true, true);
  assert.equal(count(await on(page), `a meaning shown by cutting a lexicon line fails. ${TWO_QUESTIONS}`), 1);
  assert.equal(count(await off(page), 'two questions'), 0);
});

/** Every page of a judge or an enforcer that holds a form or a rule for a collision. */
const finding = (kind: string, item_id: string): any => ({ seat: 'sol', item_id, kind, current_grade: 'STANDS', verdict: 'VETO', reason: 'It is not so.', layers: LAYERS });
const diff = (kind: string, id: string): any => ({ item_id: id, kind, side: 'DEFENDER', verse: 'Matthew 1:18', judge_grade: 'STANDS', enforcer_grade: 'DEFENDER_LINK_BROKEN', ref: { id, kind, side: 'DEFENDER', grade: 'DEFENDER_LINK_BROKEN', layers: LAYERS, reason: SAID, link_words: 'begat the child' } });
const PAGES: Record<string, () => string> = {
  judge: () => text(buildVerdictLedgerJudgeMessages({ topic: 'T', rounds: ROUNDS } as any, CHECKLIST)),
  call2: () => buildPhase2JudgeCall2UserPrompt([], { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true, judgesLayersRuleEnabled: true, judgesLeftOutLayersConsequenceEnabled: true }),
  enforcer: () => text(buildCentralEnforcerMessages(ROUNDS, CHECKLIST)),
  oversight: () => text(buildFinalOversightMessages(ROUNDS, [], ['sol'])),
  retry: () => buildVerdictLedgerRetryUserPrompt([{ item_id: 'P1', code: 'MISSING_FOUR_PARTS', reason: 'no layers' }], true),
  recon: () => buildReconsiderationUserPrompt([diff('collision', 'P1')], true),
  finding: () => buildPhase2OversightFindingPrompt([finding('collision', 'P1')] as any),
};
test('LW-2: with the switch off no page names the field', async () => {
  for (const [name, page] of Object.entries(PAGES)) assert.equal(count(await off(page), 'link_words'), 0, name);
});
test('LW-3: with it on, each form that shows a collision holds the field once, and the rule stands on the page that asks for it', async () => {
  for (const name of ['judge', 'call2', 'enforcer', 'recon', 'finding']) {
    const page = await on(PAGES[name]);
    assert.ok(count(page, '"link_words":"') >= 1, `${name}: the form`);
    assert.ok(!/"link_words":"[^"]*",[^}\n]{0,400}"link_words":"/.test(page.replace(/\\"/g, "'")), `${name}: twice in one form`);
    for (const [form] of page.matchAll(/\{"id":"P\d+"[^\n]*?"grade":"/g)) assert.equal(count(form, '"link_words":"'), 1, `${name}: ${form}`);
    if (name !== 'call2') assert.equal(count(page, LINK_WORDS_RULE), 1, `${name}: the rule`);
  }
  // The field takes no other rule off a page: without its own words each page is the page that the field was set in.
  const warnings: string[] = [];
  const enforcer = await on(() => text(buildCentralEnforcerMessages(ROUNDS, CHECKLIST, undefined, undefined, warnings)));
  assert.deepEqual(warnings.filter(w => /ANCHOR MISSING/.test(w)), []);
  assert.ok(enforcer.includes(`"kind":"collision","link_words":"...",${TWO_QUESTIONS_FORM},"layers":{"l1"`), 'the layers rule stands in the form');
  assert.ok(/`why_not_fit`, `link_words`, and the answering/.test(await on(PAGES.oversight)));
  assert.ok(/link_words/.test(await on(PAGES.retry)));
  const others = await on(() => buildReconsiderationUserPrompt([diff('link', 'D2')], true));
  assert.equal(count(others, LINK_WORDS_RULE), 0, 'no collision, no rule');
  assert.equal(count(await on(() => buildPhase2OversightFindingPrompt([finding('link', 'D2')] as any)), 'link_words'), 0);
  assert.ok((await on(PAGES.recon)).includes('ENFORCER LINK WORDS: begat the child'));
});

for (const [side, id, pressed, good, wrong] of SIDES) {
  const own = CHECKLIST.collisions.find((c: any) => c.id === id);
  const broken = `${side}_LINK_BROKEN`;
  const verse = own.verse;
  const col = (grade: string, link_words?: unknown): any => ({ ...own, grade, reason: 'r', layers: LAYERS, ...(link_words === undefined ? {} : { link_words }) });
  const sheet = (grade: string, link_words?: unknown): any => ({
    links: [...CHECKLIST.defender_links, ...CHECKLIST.challenger_links].map((l: any) => ({ id: l.id, side: l.side, status: 'STANDS', reason: 'r', layers: LAYERS })), answer_checks: [],
    collisions: CHECKLIST.collisions.map((c: any) => (c.id === id ? col(grade, link_words) : { ...c, grade: 'STANDS', reason: 'r', layers: LAYERS, link_words: c.id === 'P1' ? 'begat the child' : 'by the oath' })),
  });
  const back = (l: any) => validateJudgeLedger(l, ROUNDS, undefined, CHECKLIST).defects.filter(d => d.code === 'LINK_WORDS_MISSING');

  test(`LW-4 ${side}: at every grade the field is asked for when absent, and its words are looked for in the pressed link`, async () => {
    for (const grade of GRADES) {
      for (const raw of ABSENT) {
        assert.deepEqual(await on(() => linkWordsOf(raw)), {}, String(raw));
        const d = await on(() => back(sheet(grade, raw)));
        assert.deepEqual(d.map(x => x.send_line), [`COLLISION ${id} (${verse}): \`link_words\` is missing.`], `${grade} ${String(raw)}`);
      }
      const asks = grade.endsWith('BROKEN') && grade !== broken ? wrong : good;
      assert.deepEqual(await on(() => back(sheet(grade, asks))), [], grade);
      assert.equal((await on(() => back(sheet(grade, asks === good ? wrong : good))))[0]?.parts_missing, '`link_words` does not stand in the pressed link.', grade);
    }
    assert.deepEqual(await on(() => back(sheet('UNREADABLE'))), [], 'a grade that cannot be read is asked for by itself');
    assert.deepEqual(await off(() => back(sheet('STANDS'))), []);
  });

  test(`LW-5 ${side}: quotes, marks, parts and words of the laid block pass; the name of the link, words of the verse or of no one do not`, async () => {
    const at4 = side === 'DEFENDER' ? 'The espousal stood before the taking' : 'The oath is of the throne alone';
    const fault = (s: string) => linkWordsFault(col('STANDS', s), CHECKLIST, ROUNDS);
    await on(() => {
      for (const s of [good, `"${good}"`, `\u201C${good}\u201D.`, good.toUpperCase(), `${pressed}: "${good}"`, `LINK ${pressed}: ${good}`, at4, `"${good}" and "${at4}"`, `${good.split(' ').slice(0, 3).join(' ')} ... ${good.split(' ').slice(-2).join(' ')}`, `LINK 2: ${good}`, `The link says "${good}"`, `LINK 2 (KEYSTONE): "${good}" and "${at4}"`]) assert.equal(fault(s), null, s);
      for (const s of [pressed, `LINK ${pressed}`, 'words that nobody wrote', `"${good}" and "words that nobody wrote"`, 'The link says so.', 'LINK 2', 'LINK 2 (KEYSTONE)', '## LINK 2:', `${pressed} (keystone)`, '**LINK 2**']) assert.ok(fault(s), s);
      // Of a field that does not stand there whole, the quoted words alone are checked and kept.
      const kept = (s: string, list = CHECKLIST) => soundLinkWords(col('STANDS', s), list, ROUNDS).link_words;
      for (const s of [`The link says "${good}"`, `He was never born at all, "${good}"`, `"${good}" which shows that no man was there`]) assert.equal(kept(s), `"${good}"`, s);
      assert.equal(kept(`It says "${good}", and then "${at4}".`), `"${good}" ... "${at4}"`);
      // A link that holds quotation marks of its own.
      const claim = side === 'DEFENDER' ? '"Of the Holy Ghost" and the angel\'s words mark the origin of the child' : '"By the oath" and the words of the prophet carry the throne';
      const key = side === 'DEFENDER' ? 'defender_links' : 'challenger_links';
      const list = { ...CHECKLIST, [key]: CHECKLIST[key].map((l: any) => (l.id === pressed ? { ...l, claim } : l)) };
      for (const s of [claim, `LINK 2: ${claim}`, claim.replace(/"/g, ''), claim.split(' ').slice(0, 9).join(' ')]) assert.equal(kept(s, list), s, s);
      const bad = claim.replace('words', 'silence');
      assert.equal(kept(bad, list), claim.slice(0, claim.indexOf('"', 1) + 1), 'words that are not the link\'s are not kept beside the quoted ones');
    });
  });

  test(`LW-11 ${side}: the list says which link is pressed, not the reply; a side with no link there has the other's (AG, Wall 19561 B 2)`, async () => {
    await on(() => {
      const key = side === 'DEFENDER' ? 'def_link' : 'chal_link';
      const first = side === 'DEFENDER' ? ['D1', 'The seed is his'] : ['C1', 'The birth is told'];
      assert.ok(linkWordsFault({ ...col(broken, first[1]), [key]: first[0] }, CHECKLIST, ROUNDS), 'words of a link that the reply names in place of the pressed one');
      const single = { ...own, def_link: null, chal_link: null, [key]: pressed };
      const list = { ...CHECKLIST, collisions: [single] };
      for (const grade of GRADES) {
        assert.ok(linkWordsFault({ ...single, grade, link_words: 'nonsense that nobody wrote' } as any, list, ROUNDS), grade);
        assert.equal(linkWordsFault({ ...single, grade, link_words: good } as any, list, ROUNDS), null, grade);
      }
    });
  });

  test(`LW-6 ${side}: the first sheet is sent back once; words alone keep the grade, a grade alone keeps the words; nothing changes a grade`, async () => {
    const line = `COLLISION ${id} (${verse}): \`link_words\` is missing.`;
    let asked = '';
    let violations = false;
    const run = async (first: any, reply: any, parts: boolean, defects: any[]) => {
      const cp: any = { run_token: 't', rounds: ROUNDS, canonical_checklist: CHECKLIST, request: violations ? { bad_testimony_dashboard: { enabled: true, partAEnabled: true, phase2Enabled: true, violationStatementsEnabled: true } } : {}, seats: { judges: [], panel: [], alternates: [] }, enforcer_log: [] };
      const j: any = { seat: 'sol', fam: 'openai', api_model: 'm', role: 'panel', raw_text: '', verdict_ledger: first, sheet_given_in_parts: parts, conversation_messages: [], step2_pending_defects: defects };
      const db = new Proxy({} as any, { get: (_: any, k) => async () => (k === 'readVersesByRefs' ? ROWS : []) });
      const out = await runWaveBjStep2RetryInFreshStep(cp, [j], { db, llm: { call: async (q: any) => { asked = q.messages.at(-1).content; if (reply instanceof Error) throw reply; return { text: typeof reply === 'string' ? reply : JSON.stringify(reply), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, elapsed_ms: 1 }; } } } as any, 'PANEL_CURING');
      const o: any = out.updatedOutcomes[0];
      assert.deepEqual([o.removed ?? false, o.verdict_ledger?.collisions.length, (o.phase2_unresolved_step2_defects || []).map((d: any) => d.code)], [false, 2, violations && reply === 'no json' ? ['MISSING_FOUR_PARTS'] : []], `the judge keeps its seat, and nothing is charged: ${JSON.stringify(reply)}`);
      return o.verdict_ledger.collisions.find((c: any) => c.id === id)!;
    };
    await on(async () => {
      for (violations of [false, true]) for (const grade of ['STANDS', 'UNDERDETERMINED']) for (const parts of [true, false]) {
        const defects = back(sheet(grade));
        let c = await run(sheet(grade), { collisions: [{ id, link_words: good }] }, parts, defects);
        assert.deepEqual([c.grade, c.link_words, c.link_words_missing], [grade, good, undefined], `${grade} words alone, in parts ${parts}`);
        assert.ok(asked.includes(line) && asked.includes('holds only these items') && !asked.includes('complete strict JSON object'), asked);
        c = await run(sheet(grade), { links: [], answer_checks: [], collisions: [{ ...col(grade), link_words: `"${good}"` }] }, parts, defects);
        assert.deepEqual([c.grade, c.link_words], [grade, `"${good}"`]);
        for (const name of [`COLLISION ${id}`, `${id}:`]) {
          c = await run(sheet(grade), { collisions: [{ id: name, link_words: good }] }, parts, defects);
          assert.deepEqual([c.grade, c.link_words], [grade, good], name);
        }
        const to = grade === 'STANDS' ? 'UNDERDETERMINED' : 'STANDS';
        c = await run(sheet(grade, good), { links: [], answer_checks: [], collisions: [col(to)] }, parts, [{ item_id: id, code: 'MISSING_FOUR_PARTS', reason: `${id}: no layers` }]);
        assert.deepEqual([c.grade, c.link_words], [to, undefined], 'words chosen for another grade are not kept');
        c = await run(sheet('UNREADABLE', good), { links: [], answer_checks: [], collisions: [col(grade)] }, parts, [{ item_id: id, code: 'MISSING_GRADE', reason: `${id}: no grade` }]);
        assert.deepEqual([c.grade, c.link_words], [grade, good], 'a grade alone');
        for (const raw of ABSENT.slice(1)) {
          c = await run(sheet(grade), { links: [], answer_checks: [], collisions: [{ ...col(grade), link_words: raw }] }, parts, defects);
          assert.deepEqual([c.grade, c.link_words, c.link_words_missing], [grade, undefined, '`link_words` is missing.'], String(raw));
          c = await run(sheet(grade), { collisions: [{ id, link_words: raw }] }, parts, defects);
          assert.deepEqual([c.grade, c.link_words], [grade, undefined], `no grade and no words: ${String(raw)}`);
        }
        for (const lost of ['no json', new Error('504')]) {
          c = await run(sheet(grade), lost, parts, defects);
          assert.deepEqual([c.grade, c.link_words_missing], [grade, '`link_words` is missing.'], String(lost));
        }
      }
    });
  });

  test(`LW-7 ${side}: the sheet prints the words to every reader; the mark of what is missing stands in the transcript alone`, async () => {
    await on(() => {
      const l = sheet('STANDS', good);
      assert.ok(renderLedgerMarkdown('sol', l, deriveSeatOutcome(l)).includes(` -- LINK WORDS: ${good}`));
      const none = sheet('STANDS');
      stampUnresolvedWeighFirstLacks(none, back(none));
      assert.deepEqual(partsMissingLines(none.collisions), [`- Collision ${id} (${verse}): \`link_words\` is missing.`]);
      assert.ok(!/link_words|LINK WORDS: *\n/.test(renderLedgerMarkdown('sol', none, deriveSeatOutcome(none)).split('\n').filter(x => x.startsWith(`- ${id}:`)).join('\n')));
      stampUnresolvedWeighFirstLacks(none, []);
      assert.deepEqual(partsMissingLines(none.collisions), []);
      const led = sheet('STANDS', `nonsense around "${good}"`);
      assert.deepEqual(back(led), []);
      assert.ok(renderLedgerMarkdown('sol', led, deriveSeatOutcome(led)).includes(` -- LINK WORDS: "${good}"`) && !JSON.stringify(led).includes('nonsense'));
      const bad = sheet('STANDS', 'nonsense that nobody wrote');
      stampUnresolvedWeighFirstLacks(bad, back(bad));
      assert.ok(!renderLedgerMarkdown('sol', bad, deriveSeatOutcome(bad)).includes('nonsense'), 'words that are not the link\'s are read by no one');
      assert.equal(partsMissingLines(bad.collisions).length, 1);
    });
  });

  test(`LW-8 ${side}, Central Enforcer: one return for the words, together with a missing grade or layers; no grade is lost for them`, async () => {
    const seat = (name: string, model: string) => ({ seat: name, fam: 'openai', api_model: model, family: 'openai', active: true, can_judge: true });
    const run = async (item: object, reply: object) => {
      const cp: any = createInitialCheckpoint({ topic: 't', defender: { engine: 'claude', profile: 'plain' }, challenger: { engine: 'opus', profile: 'plain' }, run_token: 'T219' } as any);
      Object.assign(cp, {
        seats: { ...cp.seats, enforcer: seat('sol62', 'openai/gpt-6.2-sol'), judges: [seat('sol', 'openai/gpt-6.1-sol')], alternates: [] }, model_catalog: [], rounds: ROUNDS, canonical_checklist: CHECKLIST,
        panel_judgments: [{ seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', role: 'panel', raw_text: '{}', removed: false, drv_items: [], verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }], answer_checks: [], collisions: [] } }],
      });
      const asked: string[] = [];
      const llm = { async call(r: any) {
        const again = r.stage === 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK';
        if (again) asked.push(r.messages.at(-1).content);
        return { text: JSON.stringify(again ? reply : { items: [item] }), finish_reason: 'stop' };
      } };
      const after = await stageEnforcers(cp, { llm, db: { readVersesByRefs: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] } } as any);
      const x: any = (after.central_enforcer_ref?.items || [])[0];
      return { asked, x: x && [x.grade, x.link_words], note: after.enforcer_log.map(l => l.cure_reason || '').join(' ') };
    };
    const item = (over: object) => ({ id, kind: 'collision', side, verse, grade: 'STANDS', layers: LAYERS, reason: SAID, ...answers((over as any).grade || 'STANDS'), ...over });
    await on(async () => {
      let r = await run(item({ link_words: good }), {});
      assert.deepEqual([r.asked.length, r.x], [0, ['STANDS', good]]);
      for (const grade of ['STANDS', broken, 'UNDERDETERMINED']) {
        r = await run(item({ grade }), { items: [{ id, link_words: good, grade: 'CHALLENGER_LINK_BROKEN' }] });
        assert.deepEqual([r.asked.length, r.x], [1, [grade, good]], 'the words are taken and nothing else');
        assert.ok(r.asked[0].includes(`COLLISION ${id} (${verse}): \`link_words\` is missing.\n${LINK_WORDS_RULE}\nGive \`link_words\` for each: {"items":[{"id":"${id}","link_words":"..."}]}`), r.asked[0]);
        assert.doesNotMatch(r.note, /link_words_missing/);
      }
      for (const raw of ABSENT) {
        r = await run(item({ link_words: raw }), { items: [{ id, link_words: raw }] });
        assert.deepEqual([r.asked.length, r.x], [1, ['STANDS', undefined]], String(raw));
        assert.match(r.note, new RegExp(`link_words_missing=\\[${id}\\]`));
      }
      r = await run(item({ link_words: `nonsense around "${good}"` }), {});
      assert.deepEqual([r.asked.length, r.x], [0, ['STANDS', `"${good}"`]], 'the quoted words alone are printed');
      r = await run(item({ link_words: 'nonsense one' }), { items: [{ id, link_words: 'nonsense two' }] });
      assert.deepEqual([r.asked.length, r.x], [1, ['STANDS', undefined]], 'words that are not the link\'s reach no judge');
      assert.match(r.note, new RegExp(`link_words_missing=\\[${id}\\]`));
      for (const name of [`COLLISION ${id}`, `${id}:`, `collision ${id.toLowerCase()} :`]) assert.deepEqual((await run(item({}), { items: [{ id: name, link_words: good }] })).x, ['STANDS', good], name);
      for (const n of ['LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED']) {
        process.env[n] = 'false';
        r = await run(item({}), { items: [{ id, link_words: good }] });
        assert.deepEqual([r.asked.length, r.x], [1, ['STANDS', good]], `the return needs no ${n}`);
        r = await run(item({ link_words: good, layers: undefined }), {});
        assert.equal(r.asked.length, 0, 'and asks for nothing else');
        r = await run(item({ layers: undefined }), { items: [{ id, link_words: good }] });
        assert.ok(r.asked.length === 1 && !/layers/i.test(r.asked[0]), r.asked[0]);
        process.env[n] = 'true';
      }
      r = await run(item({ grade: undefined }), { items: [{ id, grade: 'STANDS', link_words: good }] });
      assert.deepEqual([r.asked.length, r.x], [1, ['STANDS', good]], 'grade and words in one return');
      r = await run(item({ layers: undefined }), { 'items[0]': { layers: LAYERS }, items: [{ id, link_words: good }] });
      assert.deepEqual([r.asked.length, r.x], [1, ['STANDS', good]], 'layers and words in one return');
    });
    const r = await off(() => run(item({}), {}));
    assert.deepEqual([r.asked.length, r.x], [0, ['STANDS', undefined]]);
  });

  test(`LW-9 ${side}, Reconsideration: ACCEPT brings the words, with one return; HOLD keeps those of the sheet; a grade is entered with or without them`, async () => {
    const run = async (first: object, second: object) => {
      const to = 'UNDERDETERMINED';
      const cp: any = { run_token: 't', rounds: ROUNDS, canonical_checklist: CHECKLIST, central_enforcer_ref: { items: [{ id, kind: 'collision', side, verse, grade: to, layers: LAYERS, reason: SAID, link_words: good }] }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [] };
      const me: any = { seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', removed: false, conversation_messages: [], verdict_ledger: sheet('STANDS', good) };
      const sent: string[] = [];
      const llm = { async call(q: any) { sent.push(q.messages.at(-1).content); return { text: JSON.stringify(sent.length > 1 ? second : { replies: [{ item_id: id, layers: LAYERS, reason: `"${verse}" ${SAID}`, statement: SAID, ...first }] }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } };
      const res: any = await runWaveBjReconPhaseForOutcomes(cp, [me], { llm } as any, Date.now() + 600_000);
      return { sent, reply: res.repliesBySeat.sol[0], after: applyReconsiderationAndOversight(me.verdict_ledger, 'sol', cp.central_enforcer_ref, res.repliesBySeat.sol, [], undefined, { rounds: ROUNDS, checklist: CHECKLIST, kjvCheckFn: () => true } as any).ledger.collisions.find((x: any) => x.id === id)! };
    };
    const accept = { action: 'ACCEPT', new_grade: 'UNDERDETERMINED', ...answers('UNDERDETERMINED') };
    const other = side === 'DEFENDER' ? 'The espousal stood' : 'The oath is of the throne';
    await on(async () => {
      let r = await run({ ...accept, link_words: other }, {});
      assert.deepEqual([r.sent.length, r.reply.action, r.reply.link_words], [1, 'ACCEPT', other], r.sent[1]);
      r = await run({ action: 'HOLD' }, {});
      assert.deepEqual([r.sent.length, r.reply.action], [1, 'HOLD'], r.sent[1]);
      for (const raw of [...ABSENT, 'words that nobody wrote']) {
        r = await run({ ...accept, link_words: raw }, { collisions: [{ id, link_words: other }] });
        assert.deepEqual([r.sent.length, r.reply.action, r.reply.new_grade, r.reply.link_words], [2, 'ACCEPT', 'UNDERDETERMINED', other], String(raw));
        assert.ok(r.sent[1].includes(`COLLISION ${id} (${verse}): \`link_words\``), r.sent[1]);
        r = await run({ ...accept, link_words: raw }, { collisions: [{ id, link_words: raw }] });
        assert.deepEqual([r.sent.length, r.reply.action, r.reply.new_grade], [2, 'ACCEPT', 'UNDERDETERMINED'], `blank twice: ${String(raw)}`);
        assert.deepEqual([r.after.grade, r.after.link_words === good, Boolean(r.after.link_words_missing)], ['UNDERDETERMINED', false, true], 'words chosen for the old grade do not stand beside the new one');
      }
    });
    const r = await off(() => run(accept, {}));
    assert.equal(r.sent.length, 1);
  });

  test(`LW-10 ${side}, answers to Final Oversight: a corrected collision with another grade brings its own words, with one return; the answer is kept as given`, async () => {
    const run = async (answer: object, second: unknown = {}, sheetWords: string | undefined = good) => {
      const ledger = sheet('UNDERDETERMINED', sheetWords);
      const config = { enabled: true, partAEnabled: true, phase2Enabled: true, violationStatementsEnabled: true };
      const cp: any = {
        run_token: 'T219', stage_cursor: 'PANEL_OVERSIGHT_ANSWERS', request: { topic: 'T', bad_testimony_dashboard: config }, flags: {}, rounds: ROUNDS, call_costs: [], enforcer_log: [], stage_times: {}, canonical_checklist: CHECKLIST,
        panel_judgments: [{ seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', raw_text: '', removed: false, verdict_ledger: ledger, derived_outcome: deriveSeatOutcome(ledger), conversation_messages: [] }],
        bad_testimony_dashboard: { enabled: true, config, phase2_oversight_pending_findings: { sol: [{ ...finding('collision', id), current_grade: 'UNDERDETERMINED' }] } },
        seats: { judges: [{ seat: 'sol', fam: 'openai', api_model: 'm', active: true }], alternates: [], enforcer: null, enforcer2: null },
      };
      const sent: string[] = [];
      const out: any = await stagePanelOversightAnswers(cp, { llm: { async call(q: any) {
        sent.push(q.messages.at(-1).content);
        if (sent.length > 1 && second instanceof Error) throw second;
        return { text: sent.length > 1 ? (typeof second === 'string' ? second : JSON.stringify(second)) : JSON.stringify({ oversight_answers: [{ item_id: id, layers: LAYERS, answer: 'CORRECTED', grade: 'STANDS', words: SAID, ...answer }] }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
      } }, db: { readVersesByRefs: async () => ROWS } } as any);
      const c = out.panel_judgments[0].verdict_ledger.collisions.find((x: any) => x.id === id);
      return { got: [c.grade, c.link_words, Boolean(c.link_words_missing), sent.length], c, sent, page: renderLedgerMarkdown('sol', out.panel_judgments[0].verdict_ledger, deriveSeatOutcome(out.panel_judgments[0].verdict_ledger)), viol: JSON.stringify(out.bad_testimony_dashboard) };
    };
    const other = side === 'DEFENDER' ? 'The espousal stood' : 'The oath is of the throne';
    const again = (words: unknown, over: object = {}) => ({ oversight_answers: [{ item_id: id, link_words: words, ...over }] });
    await on(async () => {
      let r = await run({ link_words: other });
      assert.deepEqual(r.got, ['STANDS', other, false, 1]);
      assert.ok(r.sent[0].includes('"link_words":"'));
      for (const raw of [...ABSENT, 'nonsense that nobody wrote']) {
        const lack = raw === 'nonsense that nobody wrote' ? 'does not stand in the pressed link.' : 'is missing.';
        for (const reply of [again(other), again(other, { item_id: `COLLISION ${id}` }), again(other, { answer: 'CORRECTED', grade: 'STANDS', words: SAID, layers: LAYERS }), again(other, { answer: 'KEPT' }), { collisions: [{ id, link_words: other }] }]) {
          r = await run({ link_words: raw }, reply);
          assert.deepEqual(r.got, ['STANDS', other, false, 2], `${String(raw)} ${JSON.stringify(reply)}`);
          assert.equal(r.sent[1], `COLLISION ${id} (${verse}): \`link_words\` ${lack}\n${LINK_WORDS_RULE}\nGive \`link_words\` for each: {"oversight_answers":[{"item_id":"${id}","link_words":"..."}]}`);
          assert.deepEqual(r.c.layers.l1, LAYERS.l1);
        }
        for (const lost of [again(raw), {}, 'no json', new Error('504')]) {
          r = await run({ link_words: raw }, lost);
          assert.deepEqual([r.got[0], r.got[2], r.got[3]], ['STANDS', true, 2], `the grade is entered: ${String(raw)} ${String(lost)}`);
          assert.ok(r.c.link_words !== good && !r.page.includes('nonsense') && !new RegExp(`- ${id}[^\\n]*LINK WORDS`).test(r.page), r.page);
        }
      }
      r = await run({ link_words: `nonsense around "${other}"` });
      assert.deepEqual(r.got, ['STANDS', `"${other}"`, false, 1], 'the quoted words alone are kept');
      assert.ok(!r.page.includes('nonsense'));
      // The same grade keeps the words of the sheet, and nothing goes back.
      assert.deepEqual((await run({ grade: 'UNDERDETERMINED' })).got.slice(0, 2), ['UNDERDETERMINED', good]);
      // Another fault of the same answer and the words go back together, once; the whole answer is then taken.
      r = await run({ layers: null }, again(other, { answer: 'CORRECTED', grade: 'STANDS', words: SAID, layers: LAYERS }));
      assert.deepEqual(r.got, ['STANDS', other, false, 2]);
      assert.ok(r.sent[1].includes('`link_words` is missing.') && r.sent[1].includes('"layers":{'), r.sent[1]);
      r = await run({ layers: null, link_words: other }, again(undefined, { answer: 'CORRECTED', grade: 'STANDS', words: SAID, layers: LAYERS }));
      assert.deepEqual(r.got, ['STANDS', other, false, 2], 'words given at first are kept');
    });
    const r = await off(() => run({}));
    assert.deepEqual([r.sent.length, r.sent[0].includes('"link_words":"'), r.c.grade], [1, false, 'STANDS']);
  });
}

test('C13-1: Commitment 13 stands once in its new words where the judges sign and on the page of the enforcer, and no page of today says "textual exclusion"', async () => {
  assert.deepEqual(COMMITMENT_13.map(t => createHash('md5').update(t).digest('hex')), ['32faa9bfe50dd409a7e871c744eab7f6', '0fe53f09b02cc2e62f4284eead8d3699'], 'the two texts of the file with the yes, letter for letter');
  const [was, now] = COMMITMENT_13;
  const pages = { ...PAGES, sign: () => buildPanelPosturePrompt(true, true, true, true) };
  const signed = await on(pages.sign);
  assert.deepEqual([count(signed, now), count(signed, was)], [1, 0]);
  assert.deepEqual([count(await off(pages.sign), now), count(await off(pages.sign), was)], [0, 1]);
  for (const [name, page] of Object.entries(pages)) {
    assert.doesNotMatch(await on(page), /textual[ -]exclusion|prove textual/i, name);
    assert.equal(count(await off(page), 'UNFOOTED_L4 & TEXTUAL-EXCLUSION BOUNDARY'), count(await on(page), 'UNFOOTED_L4 & COLLISION BOUNDARY'), name);
  }
  assert.ok(count(await on(PAGES.judge), 'UNFOOTED_L4 & COLLISION BOUNDARY') === 1 && count(await on(PAGES.enforcer), 'UNFOOTED_L4 & COLLISION BOUNDARY') === 1);
});
