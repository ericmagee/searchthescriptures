/**
 * A press that a judge turns undecided at Reconsideration is read by Final Oversight, also when that judge alone was sent
 * the change (Wall 20820 C 1). On 12-28 MiniMax 4 turned P1 and P6 undecided; the guard had taken the two other judges
 * out of the count, so neither press was read there, and both links stayed open. Each case is asked for both sides.
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase299_undecided_press_to_oversight.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
const layers = {
  l1: 'Matthew 1:19 "Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily."',
  l2: 'paradeigmatisai (G3856), to make a publick example',
  l3: 'Hebrews 6:6 "seeing they crucify to themselves the Son of God afresh, and put him to an open shame."',
  links: { l1: 'Matthew 1:19 names his purpose.', l2: 'G3856 is the word behind publick example.', l3: 'Hebrews 6:6 uses the same word.' },
  l4: 'The quoted rows leave the step open.',
};

/** The presses on the page of Final Oversight. */
async function read(side: Side, o: { from?: string; to?: string; accept?: boolean; layers?: unknown; conceded?: boolean } = {}): Promise<string[]> {
  const link = side === 'DEFENDER' ? 'D1' : 'C1';
  const col = { id: 'P1', def_link: side === 'DEFENDER' ? link : null, chal_link: side === 'CHALLENGER' ? link : null, verse: 'Matthew 1:19' };
  const to = o.to || 'UNDERDETERMINED';
  const seat = (name: string, grade: string) => ({
    seat: name, fam: 'openai', api_model: `${name}-model`, role: 'panel', raw_text: '', removed: false,
    verdict_ledger: { links: [{ id: link, side, status: o.conceded ? 'CONCEDED' : 'STANDS', layers }], answer_checks: [], collisions: [{ ...col, grade, reason: 'its own reason', layers }], concede_answers: [] },
  });
  let page: string | null = null;
  const llm = { call: async (req: { messages: Array<{ content: string }> }) => {
    page = req.messages.map(m => m.content).join('\n');
    return { text: '{"decisions":[]}', usage: {}, cost_usd: 0 };
  } };
  await stageSendbackRereadGate({
    run_token: 'ODV1-p299', topic: 'a topic', stage_cursor: 'SENDBACK_REREAD_GATE', wave_bj_phase: 'RECON_DONE',
    rounds: { CR1: '', CR2: '', CR3: '', CR4: '', DR1: '', DR2: '', DR3: '', DR4: '' },
    canonical_checklist: { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [{ ...col, target_side: side }] },
    central_enforcer_ref: { items: [{ id: 'P1', kind: 'collision', grade: to, layers, reason: 'the reason of the Enforcer' }] },
    wave_bj_recon_replies: { one: o.accept === false ? [] : [{ item_id: 'P1', action: 'ACCEPT', new_grade: to, layers: o.layers ?? layers, reason: 'the rows do not settle it' }] },
    wave_bj_blind_majority_disagreed: [],
    bad_testimony_dashboard: { config: { concedeByCountEnabled: true }, phase2_entered_conceded: o.conceded ? [{ id: link, side }] : [] },
    seats: { enforcer: { seat: 'sol62', fam: 'openai', api_model: 'm' }, enforcer2: { seat: 'ember', fam: 'meta', api_model: 'n' } },
    panel_judgments: [seat('one', o.from || `${side}_LINK_BROKEN`), seat('two', 'STANDS'), seat('three', 'STANDS')],
    call_costs: [], enforcer_log: [], flags: { enableFactualAppeal: false },
  } as any, { llm } as any);
  const sent = page === null ? [] : JSON.parse((page as string).match(/FINAL ITEMS FOR OVERSIGHT REVIEW:\n([\s\S]*?)\n\nDEBATE TRANSCRIPT:/)![1]);
  return sent.filter((x: any) => x.kind === 'collision').map((x: any) => `${x.seat} ${x.item_id} ${x.final_grade}`);
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`P299-1 ${side}: broken turned undecided by one judge alone is read by Final Oversight`, async () => {
    assert.deepEqual(await read(side), ['one P1 UNDERDETERMINED']);
  });
  test(`P299-2 ${side}: STANDS turned undecided by one judge alone is read too`, async () => {
    assert.deepEqual(await read(side, { from: 'STANDS' }), ['one P1 UNDERDETERMINED']);
  });
  test(`P299-3 ${side}: a press that the judge itself graded undecided, and nobody disputed, is not sent for it`, async () => {
    assert.deepEqual(await read(side, { from: 'UNDERDETERMINED', accept: false }), []);
  });
  test(`P299-4 ${side}: undecided turned STANDS by one judge is not sent, as before`, async () => {
    assert.deepEqual(await read(side, { from: 'UNDERDETERMINED', to: 'STANDS' }), []);
  });
  test(`P299-5 ${side}: a reply without its layers turns no grade, so the break is read as it stands`, async () => {
    assert.deepEqual(await read(side, { layers: {} }), [`one P1 ${side}_LINK_BROKEN`]);
  });
  test(`P299-6 ${side}: where the link stands conceded the press counts nothing and is not sent for it`, async () => {
    assert.deepEqual(await read(side, { conceded: true }), []);
  });
}
