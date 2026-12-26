/** Repairs from the review of the debate of 12-25 20:39 CST (Walls 19377 C 1, C 2, C 4 and 19382 B). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { namesBothSides } from '../core/decision_statements.ts';
import { answerBlocks, formatReconPrints, reconPrints, reconShownFaults } from '../core/recon_shown.ts';
import { mergeLedgerPreservingEarlierValidGrades, withResultStatementAfter } from '../core/verdict_ledger.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';
import { buildReconsiderationUserPrompt } from '../prompts/panel_prompts.ts';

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
const LAYERS = { l1: 'Romans 1:3 "made of the seed of David"', l2: 'sperma, G4690, "seed"', l3: 'Galatians 4:4 "made of a woman"', l4: 'The step stands on the rows.', links: { l1: 'It says so.', l2: 'It says so.', l3: 'It says so.' } };
const LOWER = [{ layer: '[L1]', words: 'made of the seed of David', link: 'NO LINK' }];
const FULL = 'DEFENDER: D1 stands on its rows. CHALLENGER: C1 falls, for its reason is its own answer.';

for (const [side, p, q, link] of [['DEFENDER', 'CR', 'DR', 'D1'], ['CHALLENGER', 'DR', 'CR', 'C1']] as const) {
  const rounds: Record<string, string> = {
    CR1: 'x', DR1: 'x', CR2: 'x', DR2: 'x', CR3: 'x', DR3: 'x', CR4: 'x', DR4: 'x',
    [`${p}1`]: `# ROUND 1\n\n[L1] Luke 1:34: "seeing I know not a man?"\n\n[L4] Another matter.\n\n[L1] Romans 1:3: "made of the seed of David"\n\n[L4] ${GROUND}`,
    [`${p}3`]: '## LINK 1 (premise 1): SUPPORTED\n\n[L1] Romans 1:3: "made of the seed of David"\n[L4] The seed is his according to the flesh.',
    [`${q}2`]: 'The other side alone wrote these words in its round.',
  };
  const cl: any = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }], pressed_verses: [], collisions: [],
  };
  const reason = `CIRCULAR: [${p}1] "${GROUND}" makes the answer its ground.`;
  const ask = (r: string, enforcer_grade = 'UNFOOTED_L4') => reconPrints(rounds, cl, [{ kind: 'link', item_id: link, judge_grade: 'STANDS', enforcer_grade, ref: { reason: r } }]);

  test(`RR-1 ${side}: the circular ground is accepted from any round of that side, and its block is printed`, () => on(() => {
    const [print] = ask(reason);
    assert.deepEqual(print.blocks.map(b => b.round), [`${p}3`, `${p}1`]);
    assert.ok(print.blocks[1].text.includes(GROUND) && !print.blocks[1].text.includes('Another matter'));
    assert.match([...formatReconPrints([print]).values()][0], new RegExp(`BLOCK 2, LINK \\(${side}\\), \\[${p}1\\]:`));
    const faults = (words: string) => reconShownFaults(print, 'UNFOOTED_L4', [{ layer: 'CIRCULAR STEP', words }], rounds);
    assert.deepEqual(faults(`[${p}1] "${GROUND}"`), []);
    assert.deepEqual(faults('"The seed is his according to the flesh."'), []);
    for (const no of ['"The other side alone wrote these words in its round."', '"No round holds this."', '']) assert.equal(faults(no).length, 1);
  }));

  test(`RR-2 ${side}: no second block where the ground stands in the printed one, is not circular, is short, or is not found`, () => on(() => {
    for (const r of ['CIRCULAR: "The seed is his according to the flesh."', `"${GROUND}" is weak.`, 'CIRCULAR: "I infer"', 'CIRCULAR: "words that no round of it holds"', '']) assert.equal(ask(r)[0].blocks.length, 1, r);
    assert.equal(ask(reason, 'CONCEDED')[0].blocks.length, 1);
  }));

  test(`RR-6 ${side}: a circular ground that its side took back in a later round is not charged, and is not printed`, () => on(() => {
    const back = { ...rounds, [`${p}4`]: `I withdraw "${GROUND}"` };
    const [print] = reconPrints(back, cl, [{ kind: 'link', item_id: link, judge_grade: 'STANDS', enforcer_grade: 'UNFOOTED_L4', ref: { reason } }]);
    assert.equal(print.blocks.length, 1);
    const faults = (r: Record<string, string>) => reconShownFaults(print, 'UNFOOTED_L4', [{ layer: 'CIRCULAR STEP', words: `[${p}1] "${GROUND}"` }], r);
    assert.deepEqual(faults(back), [`that side withdrew the quoted step in [${p}4]`]);
    assert.deepEqual(faults({ ...rounds, [`${p}4`]: `I do not withdraw "${GROUND}"` }), [], 'a denial takes nothing back');
    assert.deepEqual(faults({ ...rounds, [`${q}4`]: `I withdraw "${GROUND}"` }), [], 'the other side takes nothing back for it');
  }));

  test(`RR-8 ${side}: every set of layers under the head of an answer is printed, under each verse the head names`, () => on(() => {
    const set = (ref: string, n: number) => `[L1] ${ref}: "words ${n}"\n[L2] word ${n}\n[L4] Step ${n}.`;
    const text = [
      '# ANSWERS TO THE PRESSES', set('Mark 1:1', 1), set('Mark 1:2', 2), // a head that names no verse binds nothing
      '### ANSWER: Acts 2:30 and Luke 1:27 -- D1 --', 'MEANS: "it names no man"', set('Acts 2:30', 3), '', set('Luke 1:27', 4), '', set('Romans 1:3', 5),
      '### ANSWER: Luke 1:34', set('Luke 1:34', 6), '## The close', set('Mark 1:3', 7),
    ].join('\n');
    const steps = (n: number, verse: string) => answerBlocks({ ...rounds, [`${p}${n}`]: text }, side, verse).filter(b => b.round === `${p}${n}`).map(b => [...b.text.matchAll(/Step (\d)/g)].map(m => m[1]).join(''));
    for (const n of [2, 3, 4]) {
      for (const verse of ['Acts 2:30', 'Luke 1:27']) assert.deepEqual(steps(n, verse), ['345'], `${n} ${verse}`);
      assert.deepEqual(steps(n, 'Luke 1:34'), ['6']);
    }
    assert.deepEqual([steps(3, 'Mark 1:1'), steps(3, 'Mark 1:2')], [['1'], ['2']]);
    // A MEANS line that quotes the press is a head too, and a rule line ends no answer (Wall 19443 A 1, A 2).
    const press = 'This conception is told of a virgin with child';
    for (const rule of ['', '---', '***'])
      for (const head of [`MEANS [${q}2]: "${press}"`, `**MEANS: "${press}"**`, '### ANSWER: Matthew 1:23']) {
        const own = [head, set('Matthew 1:23', 1), rule, set('Isaiah 7:14', 2), rule, set('Isaiah 8:3', 3), '## Next', set('Mark 1:3', 7)].join('\n');
        const got = answerBlocks({ ...rounds, [`${p}3`]: own }, side, 'Matthew 1:23', press).map(b => [...b.text.matchAll(/Step (\d)/g)].map(m => m[1]).join(''));
        assert.deepEqual(got, ['123'], `${head} ${rule}`);
      }
    // Each MEANS line below the head of an answer belongs to that answer, prose between them or not (Walls 19448 B 2, 19449).
    for (const prose of ['', 'I take the press as it stands.'])
      for (const n of [2, 3]) {
        const own = ['### ANSWER: Matthew 1:23', prose, `MEANS: "${press}"`, set('Isaiah 7:14', 1), 'MEANS: "another word of the press"', set('Isaiah 8:3', 2), '### ANSWER: Luke 1:34', set('Luke 1:34', 3)].filter(Boolean).join('\n');
        const got = answerBlocks({ ...rounds, [`${p}${n}`]: own }, side, 'Matthew 1:23').filter(b => b.round === `${p}${n}`);
        assert.deepEqual(got.map(b => [b.text.split('\n')[0], [...b.text.matchAll(/Step (\d)/g)].map(m => m[1]).join('')]), [['### ANSWER: Matthew 1:23', '12']], `${n} ${prose}`);
      }
  }));

  test(`RR-9 ${side}: a short part of a quote does not make it withdrawn, and the last word of a side decides`, () => on(() => {
    const step = 'The child is of David and his line comes ... of David';
    const said = { ...rounds, [`${p}1`]: 'The child is of David and his line comes down by the promise, a son of David.' };
    const print = { ...ask(reason)[0], blocks: [] };
    const faults = (r: Record<string, string>, words = step) => reconShownFaults(print, 'UNFOOTED_L4', [{ layer: 'CIRCULAR STEP', words: `"${words}"` }], r);
    assert.deepEqual(faults({ ...said, [`${p}2`]: 'I withdraw "Mary is of the house of David".' }), [], 'one short part');
    assert.equal(faults({ ...said, [`${p}2`]: 'I withdraw "The child is of David and his line comes down by the promise".' }).length, 1, 'a long part');
    const gone = { ...said, [`${p}2`]: 'I withdraw "The child is of David and his line comes down by the promise".' };
    assert.deepEqual(faults({ ...gone, [`${p}3`]: said[`${p}1`] }), [], 'laid again');
    assert.equal(faults({ ...gone, [`${p}3`]: said[`${p}1`], [`${p}4`]: gone[`${p}2`] }).length, 1, 'and withdrawn again');
    // A withdrawal that is said again lays nothing (Wall 19443 A 3).
    const x = '"The child is of David and his line comes down by the promise, a son of David."';
    for (const again of [`I withdrew ${x} in Round 2.`, `Withdrawn in [${p}2]: ${x}`, `WITHDRAWN\n\n- ${x}`, `What I withdraw:\n\n- "Another."\n\n- ${x}`, `## Withdrawn\n\nThe words were these.\n\n${x}`, `${x} stays withdrawn.`, `I have withdrawn ${x}.`, `I no longer hold ${x}.`, `I gave up ${x}.`])
      assert.equal(faults({ ...gone, [`${p}3`]: again }).length, 1, again);
    assert.deepEqual(faults({ ...gone, [`${p}3`]: `I withdrew "Another." in Round 2.\n\n## What stands\n\n${x}` }), [], 'laid again beside another withdrawal');
    // A line of a set of layers lays its words, whatever another line or the verse says (Wall 19448 B 1).
    for (const set of [`[L1] Galatians 3:25: "we are no longer under a schoolmaster"\n[L4] ${x}`, `[L1] Romans 1:3\n[L3] The former claim is withdrawn.\n**[L4]** ${x}`, `[L4] The schoolmaster is no longer over us, and ${x}`, `The row says "we are no longer under it", and ${x}`])
      assert.deepEqual(faults({ ...gone, [`${p}3`]: set }), [], set);
    for (const set of [`[L1] Romans 1:3\n[L4] I withdrew ${x} in Round 2.`, `## Withdrawn\n\n[L4] ${x}`]) assert.equal(faults({ ...gone, [`${p}3`]: set }).length, 1, set);
  }));

  const run = async (answers: object[]) => {
    const items = [{ id: link, kind: 'link', side, grade: 'UNFOOTED_L4', layers: LAYERS, reason }];
    const cp: any = { run_token: 't', rounds, canonical_checklist: cl, central_enforcer_ref: { items }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [] };
    const me: any = { seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', removed: false, conversation_messages: [], verdict_ledger: { links: [{ id: link, side, status: 'STANDS', layers: LAYERS, reason: 'x' }], answer_checks: [], collisions: [] } };
    let n = 0;
    const t: any = { llm: { async call() { return { text: JSON.stringify(answers[Math.min(++n, answers.length) - 1]), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } } };
    const res: any = await runWaveBjReconPhaseForOutcomes(cp, [me], t, Date.now() + 600_000);
    const out = res.outcomesWithThreads.find((o: any) => o.seat === 'sol');
    return { n, out, reply: res.repliesBySeat.sol[0] };
  };
  const reply = (words: string) => ({ item_id: link, action: 'ACCEPT', new_grade: 'UNFOOTED_L4', layers: LAYERS, reason: 'Its reason is its own answer.', statement: 'Its reason is its own answer.', shown: [{ layer: 'CIRCULAR STEP', words }] });

  test(`RR-3 ${side}: a remark on what was sent back does not take the place of the statement of the result`, () => on(async () => {
    const mended = await run([{ replies: [reply('no such words here')], result_statement: FULL }, { replies: [reply(GROUND)], result_statement: 'C1 is now quoted. No other grade is changed.' }]);
    assert.deepEqual([mended.n, mended.reply.action, mended.out.recon_result_statement, mended.out.recon_result_statement_older], [2, 'ACCEPT', FULL, undefined]);
    const whole = await run([{ replies: [reply('no such words here')], result_statement: 'Nothing.' }, { replies: [reply(GROUND)], result_statement: FULL }]);
    assert.equal(whole.out.recon_result_statement, FULL);
    // The second reply gives up the grade that the first statement speaks of, and its own remark names one side only.
    const turned = await run([{ replies: [reply('no such words here')], result_statement: FULL }, { replies: [{ ...reply(GROUND), action: 'HOLD', new_grade: 'STANDS', shown: LOWER }], result_statement: 'C1 stands after all.' }]);
    assert.deepEqual([turned.reply.action, turned.out.recon_result_statement, turned.out.recon_result_statement_older], ['HOLD', FULL, true]);
    // Another grade is accepted than at first; or the same grade is said with another word (Wall 19448 A).
    const other = await run([{ replies: [reply('no such words here')], result_statement: FULL }, { replies: [{ ...reply(GROUND), new_grade: 'NARROWED_SPARED' }] }]);
    assert.deepEqual([other.reply.action, other.reply.new_grade, other.out.recon_result_statement, other.out.recon_result_statement_older], ['ACCEPT', 'NARROWED_SPARED', FULL, true]);
    const own = await run([{ replies: [{ ...reply('no such words here'), action: 'HOLD', new_grade: 'STANDS' }], result_statement: FULL }, { replies: [{ ...reply(GROUND), new_grade: 'STANDS' }] }]);
    assert.deepEqual([own.n, own.reply.new_grade, own.out.recon_result_statement, own.out.recon_result_statement_older], [2, 'STANDS', FULL, undefined]);
    // The grade was accepted and in the end not entered: the statement speaks of a grade that does not stand.
    const lost = await run([{ replies: [reply('no such words here')], result_statement: FULL }, { replies: [reply('nor these')] }]);
    assert.deepEqual([lost.reply.action, lost.out.recon_result_statement, lost.out.recon_result_statement_older], ['HOLD', FULL, true]);
  }));
}

for (const [side, link] of [['DEFENDER', 'D1'], ['CHALLENGER', 'C1']] as const)
  test(`RR-7 ${side}: an item of the enforcer whose grade turns in the return keeps nothing of the first argument`, () => on(async () => {
    const p = side === 'DEFENDER' ? 'CR' : 'DR';
    const rounds: any = { CR1: 'x', DR1: 'x', CR2: 'x', DR2: 'x', CR3: 'x', DR3: 'x', CR4: 'x', DR4: 'x', [`${p}3`]: '## LINK 1 (premise 1): SUPPORTED\n\n[L1] Romans 1:3: "made of the seed of David"\n[L4] The seed is his.' };
    const cl: any = { defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }], pressed_verses: [], collisions: [] };
    const cp: any = { run_token: 't', rounds, canonical_checklist: cl, central_enforcer_ref: { items: [{ id: link, kind: 'link', side, grade: 'UNFOOTED_L4', layers: LAYERS, reason: 'It has no layer.' }] }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [] };
    const me: any = { seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', removed: false, conversation_messages: [], verdict_ledger: { links: [{ id: link, side, status: 'STANDS', layers: LAYERS, reason: 'x' }], answer_checks: [], collisions: [] } };
    const first = { item_id: link, action: 'ACCEPT', new_grade: 'UNFOOTED_L4', layers: LAYERS, reason: 'It has no footing.', statement: 'It has no footing.', shown: [] };
    const ask = async (second: object) => {
      let n = 0;
      const t: any = { llm: { async call() { return { text: JSON.stringify({ replies: [n++ ? { item_id: link, ...second } : first] }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } } };
      return ((await runWaveBjReconPhaseForOutcomes(cp, [me], t, Date.now() + 600_000)) as any).repliesBySeat.sol[0];
    };
    const turned = await ask({ action: 'HOLD', shown: LOWER });
    assert.deepEqual([turned.action, turned.reason, turned.layers?.l1], ['HOLD', undefined, undefined]);
    const kept = await ask({ shown: LOWER });
    assert.deepEqual([kept.action, kept.reason, kept.layers.l1], ['ACCEPT', 'It has no footing.', LAYERS.l1]);
  }));

test('RR-4: a statement speaks of both sides by name or by link; an older one keeps its mark on the sheet', () => on(() => {
  for (const yes of [FULL, 'D5 stands; CK conceded.', 'Defender holds, Challenger falls.']) assert.equal(namesBothSides(yes), true, yes);
  for (const no of ['C2 remains STANDS and V7 remains MEETS. The [DR3] paragraph is quoted.', 'D3 stands.', '', undefined]) assert.equal(namesBothSides(no), false, String(no));
  const sheet = (status: string): any => ({ links: [{ id: 'D1', status }], answer_checks: [], collisions: [], result_statement: 'first' });
  const older = withResultStatementAfter(sheet('STANDS'), sheet('CONCEDED'), FULL, true);
  assert.deepEqual([older.result_statement, older.result_statement_older], [FULL, true]);
  assert.equal(withResultStatementAfter(sheet('STANDS'), sheet('CONCEDED'), FULL).result_statement_older, undefined);
}));

test('RR-5: a check graded MEETS without layers prints the reason and no empty line of layers', () => on(() => {
  const page = (layers: object, kind = 'answer_check') =>
    buildReconsiderationUserPrompt([{ item_id: 'V1', kind, judge_grade: 'MISSES', enforcer_grade: 'MEETS', ref: { id: 'V1', kind, grade: 'MEETS', layers, reason: 'The answer meets it.' } }] as any, false);
  assert.doesNotMatch(page({}), /ENFORCER LAYERS/);
  assert.match(page({}), /ENFORCER REASON: The answer meets it\./);
  assert.match(page({ l1: 'Luke 1:35 "x"' }), /ENFORCER LAYERS: \[L1\] Luke 1:35 "x"/);
  assert.match(page({}, 'link'), /ENFORCER LAYERS/);
}));

test('RR-10: an answer on the signed statement that leaves out its link keeps the link of the first (Wall 19430 AG-5)', () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const of = (id: string, grade: string): any => ({ links: [], answer_checks: [], collisions: [], statement_answers: [{ side, point: 'WEAKEST', id, grade, layers: LAYERS }, { side, point: 'STRONGEST', id: 'CK', grade: 'STANDS', layers: LAYERS }] });
    for (const none of ['', '-', 'NULL', 'NONE']) {
      const now = mergeLedgerPreservingEarlierValidGrades(of(`${side[0]}2`, 'STANDS'), of(none, 'UNFOOTED_L4'))!.statement_answers!;
      assert.deepEqual(now.map(s => [s.point, s.id, s.grade]), [['WEAKEST', `${side[0]}2`, 'UNFOOTED_L4'], ['STRONGEST', 'CK', 'STANDS']]);
    }
    assert.equal(mergeLedgerPreservingEarlierValidGrades(of('D2', 'STANDS'), of('D3', 'STANDS'))!.statement_answers![0].id, 'D3');
  }
});
