/**
 * The two questions of Commitment 7 and `link_words` at every collision (Walls 19526 C, 19530 D, 19532 C, 19540 A, 19542 B).
 * No model is called; each case stands on both sides, and with the switch off no page and no sheet changes.
 */
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { LINK_WORDS_RULE, linkWordsFault, linkWordsOf } from '../core/link_words.ts';
import { partsMissingLines } from '../core/open_grade_parts.ts';
import { TWO_QUESTIONS } from '../core/signed_words.ts';
import { deriveSeatOutcome, renderLedgerMarkdown, stampUnresolvedWeighFirstLacks, validateJudgeLedger } from '../core/verdict_ledger.ts';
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
  assert.ok(enforcer.includes('"kind":"collision","link_words":"...","layers":{"l1"'), 'the layers rule stands in the form');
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
      for (const s of [good, `"${good}"`, `\u201C${good}\u201D.`, good.toUpperCase(), `${pressed}: "${good}"`, `LINK ${pressed}: ${good}`, at4, `"${good}" and "${at4}"`, `${good.split(' ').slice(0, 3).join(' ')} ... ${good.split(' ').slice(-2).join(' ')}`]) assert.equal(fault(s), null, s);
      for (const s of [pressed, `LINK ${pressed}`, 'words that nobody wrote', `"${good}" and "words that nobody wrote"`, 'The link says so.']) assert.ok(fault(s), s);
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
    const item = (over: object) => ({ id, kind: 'collision', side, verse, grade: 'STANDS', layers: LAYERS, reason: SAID, ...over });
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
      return { sent, reply: res.repliesBySeat.sol[0] };
    };
    const accept = { action: 'ACCEPT', new_grade: 'UNDERDETERMINED' };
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
      }
    });
    const r = await off(() => run(accept, {}));
    assert.equal(r.sent.length, 1);
  });

  test(`LW-10 ${side}, answers to Final Oversight: CORRECTED takes the words it gives and keeps the others`, async () => {
    const run = async (answer: object) => {
      const ledger = sheet('UNDERDETERMINED', good);
      const config = { enabled: true, partAEnabled: true, phase2Enabled: true, violationStatementsEnabled: true };
      const cp: any = {
        run_token: 'T219', stage_cursor: 'PANEL_OVERSIGHT_ANSWERS', request: { topic: 'T', bad_testimony_dashboard: config }, flags: {}, rounds: ROUNDS, call_costs: [], enforcer_log: [], stage_times: {}, canonical_checklist: CHECKLIST,
        panel_judgments: [{ seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', raw_text: '', removed: false, verdict_ledger: ledger, derived_outcome: deriveSeatOutcome(ledger), conversation_messages: [] }],
        bad_testimony_dashboard: { enabled: true, config, phase2_oversight_pending_findings: { sol: [{ ...finding('collision', id), current_grade: 'UNDERDETERMINED' }] } },
        seats: { judges: [{ seat: 'sol', fam: 'openai', api_model: 'm', active: true }], alternates: [], enforcer: null, enforcer2: null },
      };
      let sent = '';
      const out: any = await stagePanelOversightAnswers(cp, { llm: { async call(q: any) { sent ||= q.messages.at(-1).content; return { text: JSON.stringify({ oversight_answers: [{ item_id: id, layers: LAYERS, answer: 'CORRECTED', grade: 'STANDS', words: SAID, ...answer }] }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } }, db: { readVersesByRefs: async () => ROWS } } as any);
      const c = out.panel_judgments[0].verdict_ledger.collisions.find((x: any) => x.id === id);
      return [c.grade, c.link_words, sent.includes('"link_words":"')];
    };
    const other = side === 'DEFENDER' ? 'The espousal stood' : 'The oath is of the throne';
    await on(async () => {
      assert.deepEqual(await run({ link_words: other }), ['STANDS', other, true]);
      for (const raw of ABSENT) assert.deepEqual(await run({ link_words: raw }), ['STANDS', good, true], String(raw));
    });
    assert.equal((await off(() => run({})))[2], false);
  });
}
