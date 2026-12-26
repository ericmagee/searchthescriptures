/** Fault 5 of Wall 19274, marks of Wall 19282: a decision of any kind without its statement goes back once at all three places; blank twice, the earlier grade stands. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildLayersSendBackPrompt, listDecisionsWithoutLayers, mergeLayersSendBackReply } from '../core/readers_layers_rule.ts';
import { applyReconsiderationAndOversight, deriveSeatOutcome, oversightAnswersOfReturn } from '../core/verdict_ledger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { runWaveBjReconPhaseForOutcomes, stageEnforcers, stagePanelOversightAnswers } from '../orchestrator/stages_panel.ts';

const SWITCHES = ['DECISION_STATEMENTS_ENABLED', 'ANSWER_CHECK_CONDITION_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED', 'RECON_ANSWERS_SHOWN_ENABLED'];
async function on<T>(f: () => T | Promise<T>, ...off: string[]): Promise<T> {
  const was = SWITCHES.map(n => process.env[n]);
  SWITCHES.forEach(n => (process.env[n] = off.includes(n) ? 'false' : 'true'));
  try {
    return await f();
  } finally {
    SWITCHES.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i])));
  }
}
const ROMANS = 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
const HEBREWS = 'For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.';
const ROWS = [{ book: 'Romans', chapter: 1, verse: 3, text: ROMANS }, { book: 'Hebrews', chapter: 7, verse: 14, text: HEBREWS }];
const LAYERS = { l1: `Romans 1:3 "${ROMANS}"`, l2: 'G4690 sperma: seed, offspring', l3: `Hebrews 7:14 "${HEBREWS}"`, links: { l1: 'It names the seed.', l2: 'The word is offspring.', l3: 'It names the tribe.' }, l4: 'The seed of David stands on both rows.' };
const { links: _links, ...NO_LINKS } = LAYERS;
const SAID = 'The two rows name the seed and the tribe, and so the grade follows.';
const FIRST = 'The first sentence of this judge.';
const ANSWER = 'the seed of David is shown by the row and by the word itself';
const TEXT = `[L1] Romans 1:3: "${ROMANS}"\n[L3] Hebrews 7:14 "${HEBREWS}"`;
const llmOf = (answers: ((r: any) => object)[], sent: string[], stages: string[] = []) => ({
  async call(r: any) {
    sent.push(r.messages.at(-1).content);
    stages.push(r.stage);
    return { text: JSON.stringify(answers[Math.min(sent.length, answers.length) - 1](r)), usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
  },
});

for (const [side, id, p] of [['DEFENDER', 'D1', 'CR'], ['CHALLENGER', 'C1', 'DR']] as const) {
  const rounds: Record<string, string> = { CR1: `D1: x\n${TEXT}`, DR1: `C1: y\n${TEXT}`, CR4: '', DR4: '', [`${p}4`]: `ANSWER: Romans 1:3\n[L4] Here ${ANSWER}.` };
  const checklist: any = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }],
    pressed_verses: [{ id: 'V1', side, verse: 'Romans 1:3', target_link: id }],
    collisions: [{ id: 'P1', target_side: side, def_link: side === 'DEFENDER' ? 'D1' : null, chal_link: side === 'DEFENDER' ? null : 'C1', premise: 1, verse: 'Romans 1:3', verses: ['Romans 1:3'] }],
  };
  const col = (grade: string) => ({ ...checklist.collisions[0], grade, layers: LAYERS, reason: FIRST });

  test(`P210-1 ${side}, Central Enforcer: every kind of item without a sentence, or with one word, goes back once`, () => on(() => {
    const kinds: [string, string, string][] = [[id, 'link', 'STANDS'], ['V1', 'answer_check', 'MISSES'], ['V2', 'answer_check', 'UNANSWERED'], ['P1', 'collision', 'UNDERDETERMINED'], [side === 'DEFENDER' ? 'DK' : 'CK', 'link', 'STANDS']];
    for (const [x, kind, grade] of kinds) {
      const o = (over: object) => ({ items: [{ id: x, kind, grade, layers: LAYERS, ...over }] });
      for (const whole of [{ reason: SAID }, { statement: SAID }]) assert.deepEqual(listDecisionsWithoutLayers(o(whole)), [], `${x} ${grade}`);
      for (const bare of [{}, { reason: '' }, { reason: 'wrong' }]) {
        assert.deepEqual(listDecisionsWithoutLayers(o(bare)), ['items[0]'], `${x} ${grade}`);
        const page = buildLayersSendBackPrompt(['items[0]'], o(bare));
        assert.match(page, /came without their `statement`: items\[0\]/);
        for (const back of [{ statement: SAID }, { reason: SAID }]) {
          const m = mergeLayersSendBackReply(o(bare), { 'items[0]': back } as any, ['items[0]']);
          assert.deepEqual([m.stillMissingIds, (m.mergedObj.items as any[])[0].layers], [[], LAYERS]);
        }
      }
    }
    // An item named with its star, or with the word LINK, is the same item.
    for (const x of [`${id}*`, `LINK ${id}`, `link ${id} *`]) {
      const o = (reason: string) => ({ items: [{ id: x, kind: 'link', grade: 'STANDS', layers: LAYERS, reason }] });
      assert.deepEqual([listDecisionsWithoutLayers(o('')), listDecisionsWithoutLayers(o(SAID))], [['items[0]'], []], x);
    }
    // The answers of the auditor and of the reader of answers are no grades of this kind: they ask nothing new.
    assert.deepEqual(listDecisionsWithoutLayers({ items: [{ num: 1, laid_again: 'NO', layers: LAYERS }, { side, point: 'WEAKEST', named: 'NO', layers: LAYERS }] }), []);
  }));

  test(`P210-7 ${side}, Final Oversight: its review of a violation holds a sentence; each comes to its own seat`, () => on(() => {
    const o = (over: object) => ({ violation_reviews: ['sol', 'spark'].map(seat => ({ seat, num: 1, layers: LAYERS, ...over })) });
    const ids = ['violation_reviews[0]', 'violation_reviews[1]'];
    for (const verdict of ['UPHELD', 'NOT UPHELD', 'NOT_UPHELD']) {
      for (const said of [{ reason: SAID }, { statement: SAID }]) assert.deepEqual(listDecisionsWithoutLayers(o({ verdict, ...said })), []);
      for (const bare of [{}, { reason: 'Yes' }]) {
        assert.deepEqual(listDecisionsWithoutLayers(o({ verdict, ...bare })), ids);
        const back = { violation_reviews: ['spark', 'sol'].map(seat => ({ seat, num: 1, verdict, statement: `${SAID} So says the review of ${seat}.` })) };
        const m = mergeLayersSendBackReply(o({ verdict, ...bare }), back, ids);
        assert.deepEqual([m.stillMissingIds, (m.mergedObj.violation_reviews as any[]).map(r => r.statement.split(' ').at(-1))], [[], ['sol.', 'spark.']]);
        const one = mergeLayersSendBackReply(o({ verdict, ...bare }), { violation_reviews: [{ seat: 'spark', num: 1, reason: SAID }] }, ids);
        assert.deepEqual(one.stillMissingIds, [ids[0]]);
      }
    }
  }));

  test(`P210-2 ${side}, Central Enforcer: what comes back is the reason of the item; blank twice, the item is not entered`, async () => {
    const seat = (name: string, model: string) => ({ seat: name, fam: 'openai', api_model: model, family: 'openai', active: true, can_judge: true });
    const run = async (back: object) => {
      const cp: any = createInitialCheckpoint({ topic: 't', defender: { engine: 'claude', profile: 'plain' }, challenger: { engine: 'opus', profile: 'plain' }, run_token: 'T210' } as any);
      Object.assign(cp, {
        seats: { ...cp.seats, enforcer: seat('sol62', 'openai/gpt-6.2-sol'), judges: [seat('sol', 'openai/gpt-6.1-sol')], alternates: [] }, model_catalog: [], rounds, canonical_checklist: checklist,
        panel_judgments: [{ seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', role: 'panel', raw_text: '{}', removed: false, drv_items: [], verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }], answer_checks: [], collisions: [] } }],
      });
      const stages: string[] = [];
      const first = { items: [{ id: 'V1', kind: 'answer_check', grade: 'MISSES', layers: LAYERS, reason: 'wrong' }, { id, kind: 'link', grade: 'STANDS', layers: LAYERS, reason: SAID }] };
      const llm = llmOf([r => (/LAYERS_SENDBACK/.test(r.stage) ? back : first)], [], stages);
      const after = await on(() => stageEnforcers(cp, { llm, db: { readVersesByRefs: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] } } as any));
      return { backs: stages.filter(s => /LAYERS_SENDBACK/.test(s)).length, items: (after.central_enforcer_ref?.items || []).map((x: any) => [x.id, x.reason]) };
    };
    assert.deepEqual(await run({ 'items[0]': { statement: SAID } }), { backs: 1, items: [['V1', SAID], [id, SAID]] });
    assert.deepEqual(await run({}), { backs: 1, items: [[id, SAID]] });
  });

  // [item, kind, grade of the judge, grade of the Enforcer, the field that is named, the place in the sheet]
  const cases = [
    ['V1', 'answer_check', 'MEETS', 'MISSES', 'statement', 'answer_checks'],
    ['V1', 'answer_check', 'MISSES', 'UNANSWERED', 'statement', 'answer_checks'],
    [id, 'link', 'STANDS', 'UNFOOTED_L4', 'statement', 'links'],
    ['P1', 'collision', side === 'DEFENDER' ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN', 'UNDERDETERMINED', 'reason', 'collisions'],
  ] as const;
  for (const [item, kind, was, to, field, list] of cases) {
    const run = async (first: object, second: object, ...off: string[]) => {
      const items = [{ id: item, kind, side, verse: 'Romans 1:3', grade: to, layers: LAYERS, reason: SAID }];
      const cp: any = { run_token: 't', rounds, canonical_checklist: checklist, central_enforcer_ref: { items }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [] };
      const seat = (name: string, g: string): any => ({ seat: name, role: 'panel', fam: 'openai', api_model: 'm', removed: false, conversation_messages: [], verdict_ledger: {
        links: [{ id, side, status: kind === 'link' ? g : 'STANDS', layers: { ...LAYERS, statement: FIRST } }],
        answer_checks: kind === 'answer_check' ? [{ id: 'V1', side, verse: 'Romans 1:3', grade: g, layers: g === 'MEETS' ? { statement: `It says "${ANSWER}".` } : { ...LAYERS, statement: FIRST } }] : [],
        collisions: kind === 'collision' ? [col(g)] : [],
      } });
      const me = seat('sol', was);
      const sent: string[] = [];
      // Answers shown stands off: what it asks beside is tried in phase197 and phase209.
      const res = await on(() => runWaveBjReconPhaseForOutcomes(cp, [me, seat('other', to)], { llm: llmOf([() => ({ replies: [{ item_id: item, ...first }] }), () => second], sent) } as any, Date.now() + 600_000), 'RECON_ANSWERS_SHOWN_ENABLED', ...off);
      const out = await on(() => applyReconsiderationAndOversight(me.verdict_ledger, 'sol', { items } as any, res.repliesBySeat.sol, [], undefined, undefined, { oversightFindingsToJudgeOnly: true }), 'RECON_ANSWERS_SHOWN_ENABLED', ...off);
      const e: any = (out.ledger as any)[list].find((x: any) => x.id === item);
      return { sent, grade: e.grade ?? e.status, said: e.reason ?? e.why_not_fit ?? e.layers?.statement, why: out.refused_reasons || [] };
    };
    const name = `${side}, Reconsideration, ${kind} ${was} to ${to}`;
    const entry = (over: object) => ({ [list]: [{ id: item, ...over }] });

    test(`P210-3 ${name}: without its sentence it goes back once, by the name of its field; what comes is entered`, async () => {
      let r = await run({ action: 'ACCEPT', new_grade: to, reason: SAID, layers: LAYERS }, {});
      assert.deepEqual([r.sent.length, r.grade, r.said], [1, to, SAID], 'a whole reply asks nothing');
      for (const bare of [{}, { reason: 'wrong' }]) for (const given of ['reason', 'statement']) {
        r = await run({ action: 'ACCEPT', new_grade: to, layers: LAYERS, ...bare }, entry({ [given]: SAID }));
        assert.deepEqual([r.sent.length, r.grade, r.said], [2, to, SAID], `${JSON.stringify(bare)} ${given}`);
        assert.ok(r.sent[1].includes(`${item}: missing \`${field}\``) || r.sent[1].includes(`ITEM ${item} [MISSING_FOUR_PARTS]: missing \`${field}\``), r.sent[1].slice(0, 3000));
      }
      r = await run({ action: 'ACCEPT', new_grade: to, layers: LAYERS }, entry({}));
      assert.deepEqual([r.sent.length, r.grade, r.why], [2, was, [`${item}:MISSING_STATEMENT`]], 'blank twice: the earlier grade stands');
      r = await run({ action: 'ACCEPT', new_grade: to, layers: LAYERS }, {}, 'DECISION_STATEMENTS_ENABLED', 'ANSWER_CHECK_CONDITION_ENABLED');
      assert.deepEqual([r.sent.length, r.grade], [1, to], 'with the switch off nothing is new');
    });

    test(`P210-4 ${name}: links and sentence missing are asked for in one return, not in two`, async () => {
      const r = await run({ action: 'ACCEPT', new_grade: to, layers: NO_LINKS }, entry({ [field]: SAID, layers: { links: LAYERS.links } }));
      assert.deepEqual([r.sent.length, r.grade, r.said], [2, to, SAID]);
      assert.match(r.sent[1], /; `links` are missing in `layers`/);
    });

    test(`P210-5 ${name}: a HOLD without a sentence is asked once; the grade and the first statement stand either way`, async () => {
      for (const back of [entry({ [field]: SAID }), {}]) {
        const r = await run({ action: 'HOLD', layers: LAYERS }, back);
        assert.deepEqual([r.sent.length, r.grade], [2, was]);
      }
    });
  }

  test(`P210-6 ${side}, answers to Final Oversight: CORRECTED and KEPT of every kind hold \`words\`; asked once, blank twice changes nothing`, async () => {
    const link = (x: string, s: string, status = 'STANDS') => ({ id: x, side: s, status, layers: { ...LAYERS, statement: FIRST } });
    const run = async (kind: string, item: string, was: string, answers: object[]) => {
      const ledger: any = {
        links: [link('D1', 'DEFENDER', kind === 'link' && id === 'D1' ? was : undefined), link('C1', 'CHALLENGER', kind === 'link' && id === 'C1' ? was : undefined)],
        answer_checks: [{ id: 'V1', side, verse: 'Romans 1:3', grade: kind === 'answer_check' ? was : 'MISSES', layers: was === 'MEETS' ? { statement: `It says "${ANSWER}".` } : { ...LAYERS, statement: FIRST }, quoted_answer: ANSWER }],
        collisions: [col('UNDERDETERMINED')],
      };
      const config = { enabled: true, partAEnabled: true, phase2Enabled: true, violationStatementsEnabled: true };
      const cp: any = {
        run_token: 'T210', stage_cursor: 'PANEL_OVERSIGHT_ANSWERS', request: { topic: 'T', bad_testimony_dashboard: config }, flags: {}, rounds, call_costs: [], enforcer_log: [], stage_times: {}, canonical_checklist: checklist,
        panel_judgments: [{ seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', raw_text: '', removed: false, verdict_ledger: ledger, derived_outcome: deriveSeatOutcome(ledger), conversation_messages: [] }],
        bad_testimony_dashboard: { enabled: true, config, phase2_oversight_pending_findings: { sol: [{ seat: 'sol', item_id: item, kind, current_grade: was, verdict: 'VETO', reason: 'It is not so.', layers: LAYERS }] } },
        seats: { judges: [{ seat: 'sol', fam: 'openai', api_model: 'm', active: true }], alternates: [], enforcer: null, enforcer2: null },
      };
      const sent: string[] = [];
      const out: any = await on(() => stagePanelOversightAnswers(cp, { llm: llmOf(answers.map(a => () => ({ oversight_answers: [{ item_id: item, layers: LAYERS, ...a }] })), sent), db: { readVersesByRefs: async () => ROWS } } as any));
      const l = out.panel_judgments[0].verdict_ledger;
      const e = [...l.links, ...l.answer_checks, ...l.collisions].find((x: any) => x.id === item);
      return { sent, grade: e.grade ?? e.status, said: e.reason ?? e.layers?.statement, log: out.enforcer_log.at(-1).cure_reason as string, raw: out.panel_judgments[0].raw_text, blamed: (out.bad_testimony_dashboard.phase2_judge_violations?.sol || []).length };
    };
    for (const [kind, item, was, to, more] of [
      ['answer_check', 'V1', 'MEETS', 'MISSES', { quoted_answer: ANSWER, missed_half: 'Whose seed he is.' }],
      ['link', id, 'UNFOOTED_L4', 'STANDS', {}],
    ] as const) for (const blank of ['', 'no']) {
      let r = await run(kind, item, was, [{ answer: 'CORRECTED', grade: to, words: blank, ...more }, { answer: 'CORRECTED', grade: to, words: SAID, ...more }]);
      assert.deepEqual([r.sent.length, r.grade, r.said, r.blamed], [2, to, SAID, 0], r.raw);
      assert.ok(r.sent[1].includes(`${item} CORRECTED must give \`words\``));
      r = await run(kind, item, was, [{ answer: 'CORRECTED', grade: to, words: blank, ...more }]);
      assert.deepEqual([r.sent.length, r.grade], [2, was], 'blank twice: the earlier grade stands');
      if (kind === 'answer_check') continue;
      r = await run(kind, item, was, [{ answer: 'KEPT', words: blank }, { answer: 'KEPT', words: SAID }]);
      assert.deepEqual([r.sent.length, r.grade, r.blamed], [2, was, 0]);
      assert.match(r.sent[1], /KEPT answer must state words/);
    }
    // A return with nothing but what was asked for: the rest stands as first given. Another grade needs layers of its own (Wall 19311 D).
    const bare = { layers: undefined };
    for (const back of [{ ...bare, words: SAID }, { ...bare, answer: 'CORRECTED', words: SAID }, { ...bare, answer: 'CORRECTED', grade: 'STANDS', words: SAID }]) {
      const r = await run('link', id, 'UNFOOTED_L4', [{ answer: 'CORRECTED', grade: 'STANDS', words: '' }, back]);
      assert.deepEqual([r.sent.length, r.grade, r.said, r.blamed], [2, 'STANDS', SAID, 0], r.raw);
    }
    let r = await run('link', id, 'UNFOOTED_L4', [{ answer: 'KEPT', words: '' }, { ...bare, words: SAID }]);
    assert.deepEqual([r.sent.length, r.grade, r.blamed], [2, 'UNFOOTED_L4', 0]);
    r = await run('link', id, 'UNFOOTED_L4', [{ answer: 'CORRECTED', grade: 'STANDS', words: SAID, ...bare }, { layers: LAYERS }]);
    assert.deepEqual([r.sent.length, r.grade, r.said], [2, 'STANDS', SAID], 'layers alone, where the sentence was given first');
    const twice = [{ item_id: 'D1', answer: 'KEPT', words: SAID, layers: { l2: 'b', l3: 'c', given_twice: ['l1'] } }] as any;
    assert.deepEqual(oversightAnswersOfReturn(JSON.stringify({ oversight_answers: [{ item_id: 'd1', layers: { l1: 'a' } }] }), twice)[0].layers, { l1: 'a', l2: 'b', l3: 'c', given_twice: undefined });
    r = await run('link', id, 'STANDS', [{ answer: 'CORRECTED', grade: 'UNFOOTED_L4', words: '' }, { ...bare, answer: 'CORRECTED', grade: 'BROKEN', words: SAID }]);
    assert.equal(r.grade, 'STANDS', 'another grade without layers changes nothing');
    r = await run('link', id, 'UNFOOTED_L4', [{ answer: 'KEPT', words: '' }, { ...bare, answer: 'CORRECTED', grade: 'STANDS', words: SAID }]);
    assert.equal(r.grade, 'UNFOOTED_L4', 'another answer without layers changes nothing');
  });
}
