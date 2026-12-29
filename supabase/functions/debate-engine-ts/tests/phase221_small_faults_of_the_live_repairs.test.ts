/** The small faults left in the repairs that went live on 12-26 (Walls 19462 LOW 1 to 3, 19579 B 4, 19585 C 1, 2 and 4). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { withPlainItemIds } from '../core/verdict_ledger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { answerBlocks, reconPrints, reconShownFaults } from '../core/recon_shown.ts';
import { belongsTo, withdrawnAnswerItems } from '../core/withdrawn_answer.ts';
import { runWaveBjReconPhaseForOutcomes, stageEnforcers, stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';

const SWITCHES = ['RECON_ANSWERS_SHOWN_ENABLED', 'DECISION_STATEMENTS_ENABLED'];
async function on<T>(f: () => T | Promise<T>): Promise<T> {
  const was = SWITCHES.map(k => process.env[k]);
  for (const k of SWITCHES) process.env[k] = 'true';
  try {
    return await f();
  } finally {
    SWITCHES.forEach((k, i) => { if (was[i] === undefined) delete process.env[k]; else process.env[k] = was[i]; });
  }
}
const GROUND = 'With the first links showing his answer to be so, I infer the way of the descent.';
const LAYERS = { l1: 'Romans 1:3 "made of the seed of David"', l2: 'G4690 sperma: seed, offspring', l3: 'Galatians 4:4 "made of a woman"', l4: 'The step stands on the rows.', links: { l1: 'It names the seed.', l2: 'The word is offspring.', l3: 'It names the birth.' } };
const EMPTY = { CR1: 'x', DR1: 'x', CR2: 'x', DR2: 'x', CR3: 'x', DR3: 'x', CR4: 'x', DR4: 'x' };
const checklist = (): any => ({ defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }], pressed_verses: [], collisions: [] });
const judge = (): any => ({ seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', removed: false, raw_text: '', conversation_messages: [], verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: LAYERS, reason: 'x' }, { id: 'C1', side: 'CHALLENGER', status: 'STANDS', layers: LAYERS, reason: 'x' }], answer_checks: [], collisions: [], result_statement: 'The first statement.' } });

for (const [side, p, link, other] of [['DEFENDER', 'CR', 'D1', 'C1'], ['CHALLENGER', 'DR', 'C1', 'D1']] as const) {
  test(`SF-1 ${side}: a title above the head of an answer does not part the MEANS line and the layers from that head`, () => {
    const tail = `\n\nHere is my answer.\n\nMEANS: "the seed is his"\n\n[L1] Romans 1:3: "made of the seed of David"\n[L4] The seed is his.`;
    for (const head of ['### ANSWER: Romans 1:3', '**ANSWER: Romans 1:3**', 'Answer to Romans 1:3']) {
      for (const title of ['', '## PART 2: ANSWERS\n\n', '# ROUND 4\n## ANSWERS\n']) {
        const got = answerBlocks({ ...EMPTY, [`${p}4`]: `${title}${head}${tail}` }, side, 'Romans 1:3');
        assert.equal(got.length, 1, `${title}${head}`);
        for (const part of ['Here is my answer', 'MEANS:', '[L1]', '[L4]']) assert.ok(got[0].text.includes(part), `${title}${head}: ${part}`);
      }
    }
    const two = answerBlocks({ ...EMPTY, [`${p}4`]: `## PART 2: ANSWERS\n\nOf two verses.\n\nMEANS: "another press"\n\n[L1] Acts 2:30: "of the fruit of his loins"` }, side, 'Romans 1:3');
    assert.deepEqual(two, [], 'a title alone binds nothing');
  });

  test(`SF-2 ${side}: a row of layers that ends in a colon opens no list of withdrawn words; a lead of its own does`, () => on(() => {
    const [print] = reconPrints({ ...EMPTY, [`${p}1`]: GROUND }, checklist(), [{ kind: 'link', item_id: link, judge_grade: 'STANDS', enforcer_grade: 'UNFOOTED_L4', ref: { reason: `CIRCULAR: "${GROUND}"` } }]);
    const faults = (r4: string) => reconShownFaults(print, 'UNFOOTED_L4', [{ layer: 'CIRCULAR STEP', words: `[${p}1] "${GROUND}"` }], { ...EMPTY, [`${p}1`]: `[L4] ${GROUND}`, [`${p}3`]: `I withdraw "${GROUND}"`, [`${p}4`]: r4 });
    const row = 'Galatians 3:25, we are no longer under a schoolmaster:';
    for (const l of ['[L1]', '**[L1]**', '- [L3]']) assert.deepEqual(faults(`${l} ${row}\n\n[L4] ${GROUND}`), [], `${l}: the step is laid again`);
    for (const lead of ['What I no longer hold:', 'My [L4] step no longer stands:']) assert.deepEqual(faults(`${lead}\n\n[L4] ${GROUND}`), [`that side withdrew the quoted step in [${p}3]`], lead);
  }));

  const applied = async (replies: object[], ref = ['D1', 'C1']) => {
    const cp: any = {
      run_token: 't', rounds: EMPTY, stage_cursor: 'SENDBACK_REREAD_GATE', wave_bj_phase: 'RECON_DONE', wave_bj_recon_replies: { sol: replies }, wave_bj_blind_majority_disagreed: [], canonical_checklist: checklist(),
      central_enforcer_ref: { items: ref.map(id => ({ id, kind: 'link', side: id === 'D1' ? 'DEFENDER' : 'CHALLENGER', grade: 'UNFOOTED_L4', layers: LAYERS, reason: 'It has no layer.' })) }, request: { topic: 't' }, flags: {},
      seats: { judges: [], alternates: [], reserve: null, enforcer: null, enforcer2: null }, call_costs: [], enforcer_log: [], stage_times: {}, panel_judgments: [{ ...judge(), recon_result_statement: 'The new statement.' }],
    };
    const t: any = { db: { readVersesByRefs: async () => [] }, llm: { call: async () => ({ text: '{"decisions":[]}', usage: {}, elapsed_ms: 1, finish_reason: 'stop' }) } };
    const l = ((await on(() => stageSendbackRereadGate(cp, t))) as any).panel_judgments[0].verdict_ledger;
    return [l.links.map((x: any) => `${x.id} ${x.status}`).join(', '), l.result_statement, l.result_statement_older];
  };
  const said = { reason: 'SHOWN: none; NOT SHOWN: [L1], [L2], [L3]. It has no footing.', statement: 'It has no footing.', layers: LAYERS };
  const now = (one: string, two: string) => [[link, one], [other, two]].sort((a, b) => Number(b[0] === 'D1') - Number(a[0] === 'D1')).map(x => x.join(' ')).join(', ');
  test(`SF-3 ${side}: where one of two grades of a reply is refused, the statement of the result is marked older`, async () => {
    const yes = { item_id: link, action: 'ACCEPT', new_grade: 'UNFOOTED_L4', ...said };
    const hold = { item_id: other, action: 'HOLD', ...said };
    assert.deepEqual(await applied([yes, { ...yes, item_id: other, layers: undefined }]), [now('UNFOOTED_L4', 'STANDS'), 'The new statement.', true]);
    assert.deepEqual(await applied([yes, { ...yes, item_id: other }]), [now('UNFOOTED_L4', 'UNFOOTED_L4'), 'The new statement.', undefined]);
    assert.deepEqual(await applied([yes, hold]), [now('UNFOOTED_L4', 'STANDS'), 'The new statement.', undefined]);
    for (const new_grade of [undefined, '', null]) assert.deepEqual(await applied([{ ...yes, new_grade }, hold]), [now('UNFOOTED_L4', 'STANDS'), 'The new statement.', undefined], String(new_grade));
    assert.deepEqual(await applied([hold]), ['D1 STANDS, C1 STANDS', 'The first statement.', undefined]);
  });

  test(`SF-4 ${side}: the log of a reply names the grade that the judge ended on`, () => on(async () => {
    const cp: any = { run_token: 't', rounds: { ...EMPTY, [`${p}3`]: '## LINK 1 (premise 1): SUPPORTED\n\n[L1] Romans 1:3: "made of the seed of David"\n[L4] The seed is his.\nI give this link up.' }, canonical_checklist: checklist(), central_enforcer_ref: { items: [{ id: link, kind: 'link', side, grade: 'UNFOOTED_L4', layers: LAYERS, reason: 'It has no layer.' }] }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [] };
    const log = async (reply: object): Promise<string> => {
      const t: any = { llm: { call: async () => ({ text: JSON.stringify({ replies: [{ item_id: link, ...said, ...reply }] }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }) } };
      const r: any = await runWaveBjReconPhaseForOutcomes(cp, [judge()], t, Date.now() + 600_000);
      return r.logs.find((l: any) => l.rule === 'E-RECON-SHOWN').cure_reason.split(' | ')[0];
    };
    const shown = [{ layer: '[L1]', words: 'made of the seed of David', link: 'NO LINK' }];
    assert.equal(await log({ action: 'ACCEPT', new_grade: 'CONCEDED', shown }), 'STANDS -> CONCEDED');
    assert.equal(await log({ action: 'ACCEPT', new_grade: 'UNFOOTED_L4', shown }), 'STANDS -> UNFOOTED_L4');
    assert.equal(await log({ action: 'ACCEPT', shown }), 'STANDS -> UNFOOTED_L4');
    assert.equal(await log({ action: 'HOLD', shown }), 'STANDS -> STANDS');
  }));
}

test('SF-5: an item that the Central Enforcer names as the page prints it is entered as that item, at the first reply and at each return', async () => {
  const run = async (name: (id: string) => string, ...later: object[]) => {
    const cp = createInitialCheckpoint({ topic: 'T', defender_profile: 'plain', challenger_profile: 'plain', panel_size: 3 } as any, 'run-p221');
    const seat = (s: string) => ({ seat: s, api_model: 'm', fam: 'openai', max_tokens: 16384 });
    cp.rounds = EMPTY as any;
    cp.canonical_checklist = { ...checklist(), pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Romans 1:3', target_link: 'D1' }], collisions: [{ id: 'P1', verse: 'Romans 1:3', target_side: 'DEFENDER', target_link: 'D1' }] };
    cp.seats = { defender: seat('defender'), challenger: seat('challenger'), synthesis: seat('synthesis'), enforcer: seat('enforcer'), enforcer2: seat('enforcer2'), panel: [], alternates: [] } as any;
    cp.panel_judgments = [judge()];
    const items = [['D1', 'STANDS'], ['C1', 'STANDS'], ['V1', 'MEETS'], ['P1', 'UNDERDETERMINED']].map(([id, grade]) => ({ id: name(id), grade, layers: LAYERS, reason: 'It names the seed.' }));
    const replies = [{ items }, ...later];
    let n = 0;
    const t: any = { llm: { call: async () => ({ text: JSON.stringify(replies[Math.min(n++, replies.length - 1)]), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 }) }, db: { readVersesByRefs: async () => [] }, drive: {} };
    const out = await on(() => stageEnforcers(cp, t));
    return { n, items: out.central_enforcer_ref!.items.map(i => `${i.id} ${i.kind} ${i.grade}`) };
  };
  const word: Record<string, string> = { D: 'LINK', C: 'LINK', V: 'ANSWER CHECK', P: 'COLLISION' };
  const bare = await run(id => id);
  assert.deepEqual(bare.items, ['D1 link STANDS', 'C1 link STANDS', 'V1 answer_check MEETS', 'P1 collision UNDERDETERMINED']);
  for (const form of [(id: string) => `${word[id[0]]} ${id}`, (id: string) => `${word[id[0]]} ${id}:`, (id: string) => `${id}:`, (id: string) => ` ${word[id[0]].toLowerCase()} ${id} `]) assert.deepEqual(await run(form), bare, form('P1'));
  const ids = (...x: unknown[]) => withPlainItemIds({ items: x.map(id => ({ id })) })!.items.map((i: any) => i.id);
  assert.deepEqual(ids('LINK CK (KEYSTONE)', 'LINK D2 (KEYSTONE):', 'ANSWER V3'), ['CK', 'D2', 'V3']);
  // What names no single item stays as it was written.
  const odd = ['LINK', 'LINK 2', 'COLLISION P1 and P2', 'P1 of D2', '', '-', 'n/a', 'null', 'KEYSTONE', null, 7];
  assert.deepEqual(ids(...odd), odd);
  assert.equal(withPlainItemIds(null), null);
  assert.deepEqual(withPlainItemIds({ items: ['x', null] } as any), { items: ['x', null] });
});

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const)
  test(`SF-6 ${side}: a withdrawn answer is found under its head, with a title above it and its layers at another verse (Wall 19618 C 3)`, () => {
    const was = process.env.WITHDRAWN_ANSWER_AT_COLLISION_ENABLED;
    process.env.WITHDRAWN_ANSWER_AT_COLLISION_ENABLED = 'true';
    try {
      const cl: any = { ...checklist(), collisions: [{ id: 'P1', target_side: side, def_link: 'D1', chal_link: 'C1', verse: 'Matthew 1:20', verses: ['Matthew 1:20'] }] };
      const found = (r2: string) => withdrawnAnswerItems({ ...EMPTY, [`${p}2`]: r2, [`${p}3`]: 'I withdraw "the word tells whose seed the child is".' }, cl).map(i => i.answer.text);
      const layers = 'MEANS (Matthew 1:20): "it names the begetter"\n\n[L1] Romans 1:3: "made of the seed of David"\n[L4] So the word tells whose seed the child is.';
      for (const title of ['', '# ROUND 2\n\n', '# ROUND 2\n## ANSWERS\n\n'])
        for (const head of ['Answer to Matthew 1:20', '1. Answer to Matthew 1:20', '**ANSWER: Matthew 1:20**', '### ANSWER: Matthew 1:20']) {
          const [text, ...more] = found(`${title}${head}\n\nHere it is.\n\n${layers}`);
          assert.equal(more.length, 0);
          assert.ok(text?.includes(head) && text.includes('[L4] So the word'), `${title}${head}`);
        }
      // A sentence that leads to the head does not hide it (Wall 19663 B 1).
      for (const head of ['Answer to Matthew 1:20', '1. Answer to Matthew 1:20']) assert.ok(found(`Here is my reply:\n${head}\n\n${layers}`)[0]?.includes('[L4] So the word'), head);
      assert.equal(found('Here is my reply:\nANSWERED \u2014 Entry 6 (Matthew 1:20)\nSo the word tells whose seed the child is.').length, 1);
      // Prose under a title is no head: it takes up no verse.
      assert.deepEqual(found('# ROUND 2\n\nI come to Matthew 1:20 later. So the word tells whose seed the child is.'), []);
    } finally {
      if (was === undefined) delete process.env.WITHDRAWN_ANSWER_AT_COLLISION_ENABLED;
      else process.env.WITHDRAWN_ANSWER_AT_COLLISION_ENABLED = was;
    }
  });

test('SF-7: a blank block before a MEANS line binds nothing and stops nothing (Wall 19614)', () => {
  for (const before of [undefined, '', '   ', '\n\n']) assert.equal(belongsTo('MEANS: "x"', before), false);
});
