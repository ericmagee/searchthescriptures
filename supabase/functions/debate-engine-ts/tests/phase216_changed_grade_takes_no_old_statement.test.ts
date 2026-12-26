/** A judge's return that changes the grade carries nothing of the first argument over (Walls 19391 A, 19404 A 2). Both sides alike. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';

const LAYERS = { l1: 'Romans 1:3 "made of the seed of David"', l2: 'sperma, G4690, "seed"', l3: 'Galatians 4:4 "made of a woman"', l4: 'The step stands on the rows.', links: { l1: 'It says so.', l2: 'It says so.', l3: 'It says so.' } };
const LOWER = [{ layer: '[L1]', words: 'made of the seed of David', link: 'NO LINK', step: 'The seed is his.', verse: 'Romans 1:3 "made of the seed of David"' }];
const FIRST = 'It has no footing.';
const NOTHING = [undefined, null, '', '  ', 'null', 'None', 'n/a', '-', '\u2014'];

async function on(value: string, f: () => Promise<void>): Promise<void> {
  const keys = ['RECON_ANSWERS_SHOWN_ENABLED', 'DECISION_STATEMENTS_ENABLED'];
  const was = keys.map(k => process.env[k]);
  process.env[keys[0]] = 'true';
  process.env[keys[1]] = value;
  try {
    await f();
  } finally {
    keys.forEach((k, i) => { if (was[i] === undefined) delete process.env[k]; else process.env[k] = was[i]; });
  }
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const)
  for (const kind of ['link', 'collision'] as const)
    test(`CG-1 ${side}, ${kind}: a grade that turns in the return keeps nothing of the first argument; the same grade keeps the rest of it`, async () => {
      const link = side === 'DEFENDER' ? 'D1' : 'C1';
      const id = kind === 'link' ? link : 'P1';
      // The grade of the Central Enforcer, and that of the judge. A break is sent only where another judge gave it too.
      const [its, own] = [kind === 'link' ? 'UNFOOTED_L4' : `${side}_LINK_BROKEN`, 'STANDS'];
      const p = side === 'DEFENDER' ? 'CR' : 'DR';
      const rounds: any = { CR1: 'x', DR1: 'x', CR2: 'x', DR2: 'x', CR3: 'x', DR3: 'x', CR4: 'x', DR4: 'x', [`${p}3`]: '## LINK 1 (premise 1): SUPPORTED\n\n[L1] Romans 1:3: "made of the seed of David"\n[L4] The seed is his.' };
      const col = { id: 'P1', target_side: side, def_link: side === 'DEFENDER' ? 'D1' : null, chal_link: side === 'CHALLENGER' ? 'C1' : null, premise: 1, verse: 'Romans 1:3', verses: ['Romans 1:3'] };
      const cl: any = { defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }], pressed_verses: [], collisions: kind === 'collision' ? [col] : [] };
      const cp: any = { run_token: 't', rounds, canonical_checklist: cl, central_enforcer_ref: { items: [{ id, kind, side, grade: its, layers: LAYERS, reason: 'It has no layer.' }] }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [] };
      const judge = (seat: string, grade: string): any => ({
        seat, role: 'panel', fam: 'openai', api_model: 'm', removed: false, conversation_messages: [],
        verdict_ledger: {
          links: [{ id: link, side, status: kind === 'link' ? grade : 'STANDS', layers: LAYERS, reason: 'x' }],
          answer_checks: [],
          collisions: kind === 'collision' ? [{ ...col, grade, layers: LAYERS, reason: 'x' }] : [],
        },
      });
      const first = { item_id: id, action: 'ACCEPT', new_grade: its, layers: { l4: 'The first step.' }, reason: FIRST, statement: FIRST, shown: [] };
      const ask = async (second: object, begins: object = {}): Promise<any> => {
        let n = 0;
        const t: any = { llm: { async call() { return { text: JSON.stringify({ replies: [n++ ? { item_id: id, ...second } : { ...first, ...begins }] }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } } };
        const reply = ((await runWaveBjReconPhaseForOutcomes(cp, [judge('sol', own), judge('spark', its)], t, Date.now() + 600_000)) as any).repliesBySeat.sol[0];
        assert.equal(n, 2, 'the first reply went back for what was missing');
        return reply;
      };
      for (const value of ['true', 'false'])
        await on(value, async () => {
          const held = await ask({ action: 'HOLD', shown: LOWER });
          assert.deepEqual([held.action, held.reason, held.layers?.l4], ['HOLD', undefined, undefined]);
          const other = await ask({ new_grade: own, shown: LOWER, layers: LAYERS });
          assert.deepEqual([other.new_grade, other.reason, other.statement, other.layers.l1], [own, undefined, undefined, LAYERS.l1]);
          const kept = await ask({ shown: LOWER, layers: { ...LAYERS, l4: undefined } });
          assert.deepEqual([kept.action, kept.reason, kept.layers.l1, kept.layers.l4], ['ACCEPT', FIRST, LAYERS.l1, 'The first step.']);
          // Another word than ACCEPT is a HOLD, as the reader of a reply takes it (Wall 19418 B 2).
          for (const action of ['KEEP', 'REJECT', 'HOLD ', ' hold']) {
            const other = await ask({ action, shown: LOWER });
            assert.deepEqual([other.action, other.reason, other.layers?.l4], ['HOLD', undefined, undefined], action);
          }
          // A blank is an absence: the first reply stands where the return gives nothing else (Wall 19418 B 1).
          for (const none of NOTHING) {
            const same = await ask({ new_grade: none, action: none, reason: none, shown: LOWER, layers: { ...LAYERS, l4: undefined } });
            assert.deepEqual([same.action, same.new_grade, same.reason, same.layers.l4], ['ACCEPT', its, FIRST, 'The first step.'], String(none));
          }
          const loud = await ask({ action: ' accept ', shown: LOWER, layers: { ...LAYERS, l4: undefined } });
          assert.deepEqual([loud.action, loud.reason], ['ACCEPT', FIRST]);
          // A first reply may end on a grade of neither: a return that names no grade stays on it (Wall 19430 AG-1).
          const third = kind === 'link' ? 'NARROWED_SPARED' : 'UNDERDETERMINED';
          const rest = { shown: LOWER, layers: { ...LAYERS, l4: undefined } };
          for (const none of NOTHING)
            for (const action of [none, 'ACCEPT']) {
              const kept = await ask({ ...rest, action, new_grade: none }, { new_grade: third });
              assert.deepEqual([kept.action, kept.new_grade, kept.reason, kept.layers.l4], ['ACCEPT', third, FIRST, 'The first step.'], `${action} ${none}`);
            }
          const again = await ask({ ...rest, new_grade: third }, { new_grade: third });
          assert.deepEqual([again.action, again.new_grade, again.reason], ['ACCEPT', third, FIRST]);
          const its3 = await ask({ ...rest, new_grade: its }, { new_grade: third });
          assert.deepEqual([its3.action, its3.new_grade, its3.reason], ['ACCEPT', its, undefined]);
          // A new third grade without an action is an ACCEPT of it (Wall 19437 C); a word that is no grade is a HOLD.
          const own3 = await ask({ new_grade: third, shown: LOWER, layers: LAYERS });
          assert.deepEqual([own3.action, own3.new_grade, own3.reason], ['ACCEPT', third, undefined]);
          assert.equal((await ask({ new_grade: 'MAYBE', shown: LOWER, layers: LAYERS })).action, 'HOLD');
          const said = await ask({ new_grade: own, shown: LOWER, layers: LAYERS, reason: 'It stands on the row.' });
          assert.equal(said.reason, 'It stands on the row.');
        });
    });
