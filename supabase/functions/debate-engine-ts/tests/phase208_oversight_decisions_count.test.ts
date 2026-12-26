/** Fault 2 of Wall 19274, marks of Wall 19282: what Final Oversight decides is not dropped for a form that its page does not ask. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANSWER_CHECK_CONDITION, OVERSIGHT_OWN_DECISION } from '../core/answer_check_condition.ts';
import { stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';
import { buildFinalOversightMessages } from '../prompts/panel_prompts.ts';

const SWITCHES = ['DECISION_STATEMENTS_ENABLED', 'ANSWER_CHECK_CONDITION_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED'];
async function on<T>(f: () => T | Promise<T>): Promise<T> {
  const was = SWITCHES.map(n => process.env[n]);
  SWITCHES.forEach(n => (process.env[n] = 'true'));
  try {
    return await f();
  } finally {
    SWITCHES.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i])));
  }
}
const ROMANS = 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
const LAYERS = { l1: `Romans 1:3 "${ROMANS}"`, l2: 'G4690 sperma: seed, offspring', l3: 'Acts 2:30 "of the fruit of his loins"', links: { l1: 'It names the seed.', l2: 'The word is offspring.', l3: 'It names the loins.' }, l4: 'The seed of David stands on both rows.' };
const SAID = 'The row names the seed of David, so the answer does meet the press.';
const FALSE_QUOTE = 'It answers with "words that no one wrote in any round", and that meets it.';
const TEXT = `[L1] Romans 1:3: "${ROMANS}"\n[L3] Acts 2:30 "of the fruit of his loins"`;
const rounds = { CR1: `D1: a\n${TEXT}`, DR1: `C1: b\n${TEXT}`, CR4: `ANSWER: Romans 1:3\n${TEXT}`, DR4: `ANSWER: Romans 1:3\n${TEXT}` };

for (const [side, target] of [['DEFENDER', 'D1'], ['CHALLENGER', 'C1']] as const) {
  // V1 is a MEETS whose quote stands nowhere, V2 a MISSES: Final Oversight reads both.
  const run = async (...replies: object[][]) => {
    const link = (id: string, s: string) => ({ id, side: s, status: 'STANDS', is_keystone: false, layers: { ...LAYERS, statement: SAID } });
    const checks = [
      { id: 'V1', side, verse: 'Romans 1:3', grade: 'MEETS', layers: { statement: FALSE_QUOTE } },
      { id: 'V2', side, verse: 'Acts 2:30', grade: 'MISSES', layers: { ...LAYERS, statement: SAID } },
    ];
    const cp: any = {
      run_token: 't', rounds, stage_cursor: 'SENDBACK_REREAD_GATE', wave_bj_phase: 'RECON_DONE', wave_bj_recon_replies: {}, wave_bj_blind_majority_disagreed: [],
      canonical_checklist: { defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }], pressed_verses: checks.map(c => ({ id: c.id, side, verse: c.verse, target_link: target })), collisions: [] },
      central_enforcer_ref: { items: [] }, request: { topic: 't', bad_testimony_dashboard: { enabled: true, partAEnabled: true, phase2Enabled: true, violationStatementsEnabled: true } },
      flags: {}, seats: { judges: [], alternates: [], reserve: null, enforcer: null, enforcer2: { seat: 'ember11', fam: 'openai', api_model: 'm', active: true } }, call_costs: [], enforcer_log: [], stage_times: {}, bad_testimony_dashboard: { enabled: true, config: { enabled: true, partAEnabled: true, phase2Enabled: true, violationStatementsEnabled: true } },
      panel_judgments: [{ seat: 'sol', role: 'panel', fam: 'openai', api_model: 'm', removed: false, raw_text: '', conversation_messages: [], verdict_ledger: { links: [link('D1', 'DEFENDER'), link('C1', 'CHALLENGER')], answer_checks: checks, collisions: [] } }],
    };
    const sent: string[] = [];
    const t: any = {
      db: { readVersesByRefs: async () => [{ book: 'Romans', chapter: 1, verse: 3, text: ROMANS }] },
      llm: { async call(r: any) {
        sent.push(r.messages.at(-1).content);
        const said = replies[Math.min(sent.length, replies.length) - 1].map(d => ({ seat: 'sol', ...d }));
        return { text: JSON.stringify({ decisions: said.filter(d => !('num' in d)), violation_reviews: said.filter(d => 'num' in d) }), usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
      } },
    };
    const out: any = await on(() => stageSendbackRereadGate(cp, t));
    return { sent, reviews: (out.bad_testimony_dashboard?.phase2_oversight_violation_reviews || []).map((v: any) => [v.num, v.verdict, v.reason]), log: out.enforcer_log.find((l: any) => l.rule === 'E-OVERSIGHT-FINAL').cure_reason as string, found: (out.bad_testimony_dashboard?.phase2_oversight_pending_findings?.sol || []).map((f: any) => [f.item_id, f.reason]) };
  };
  const grounds = { layers: LAYERS };
  // Only V1 and V2 are looked at here; the two keystones of the sheet are approved whole.
  const keys = ['D1', 'C1'].map(item_id => ({ item_id, verdict: 'APPROVE', reason: SAID, ...grounds }));
  const veto = (over: object) => ({ item_id: 'V2', verdict: 'VETO', ...over });
  const approve = (over: object) => ({ item_id: 'V1', verdict: 'APPROVE', ...over });

  for (const field of ['reason', 'statement']) test(`P208-1 ${side}: an APPROVE of a MEETS holds its sentence alone, in \`${field}\`; nothing is sent back and nothing dropped`, async () => {
    const r = await run([...keys, approve({ [field]: SAID }), veto({ [field]: SAID, ...grounds })]);
    assert.equal(r.sent.length, 1, r.sent[1]);
    assert.match(r.log, /emitted 4 decisions/);
    assert.doesNotMatch(r.log, /decisions_without_layers|NOT REVIEWED/);
    assert.deepEqual(r.found, [['V2', SAID]], 'the VETO reaches the judge with its sentence');
  });

  test(`P208-2 ${side}: a VETO on a MEETS whose quote is not found acts with its sentence in \`statement\``, async () => {
    const r = await run([...keys, approve({ verdict: 'VETO', statement: SAID, ...grounds })]);
    assert.deepEqual([r.sent.length, r.found], [1, [['V1', SAID]]]);
  });

  test(`P208-3 ${side}: a VETO without layers, or without its sentence, is asked for once; what then comes counts, what stays blank does not act`, async () => {
    let r = await run([...keys, veto({ reason: SAID })], [veto({ ...grounds, reason: SAID })]);
    assert.deepEqual([r.sent.length, r.found], [2, [['V2', SAID]]]);
    r = await run([...keys, veto({ reason: SAID })], [veto({ reason: SAID })]);
    assert.deepEqual([r.sent.length, r.found], [2, []]);
    for (const field of ['reason', 'statement']) {
      r = await run([...keys, veto(grounds)], [veto({ [field]: SAID, ...grounds })]);
      assert.deepEqual([r.sent.length, r.found], [2, [['V2', SAID]]], field);
    }
    r = await run([...keys, veto(grounds)], [veto(grounds)]);
    assert.deepEqual([r.sent.length, r.found], [2, []]);
  });

  test(`P208-6 ${side}: a review of a violation without its sentence is asked for once; blank twice, it is not entered`, async () => {
    const review = (over: object) => ({ num: 1, verdict: 'NOT UPHELD', ...grounds, ...over });
    let r = await run([...keys, review({ reason: SAID })]);
    assert.deepEqual([r.sent.length, r.reviews], [1, [[1, 'NOT UPHELD', SAID]]]);
    for (const bare of [{}, { reason: 'wrong' }]) {
      for (const field of ['reason', 'statement']) {
        r = await run([...keys, review(bare)], [review({ [field]: SAID })]);
        assert.deepEqual([r.sent.length, r.reviews], [2, [[1, 'NOT UPHELD', SAID]]], field);
      }
      r = await run([...keys, review(bare)], [review(bare)]);
      assert.deepEqual([r.sent.length, r.reviews], [2, []]);
    }
  });

  test(`P208-4 ${side}: an APPROVE of a MISSES needs its layers as before`, async () => {
    const r = await run([...keys, veto({ verdict: 'APPROVE', reason: SAID })]);
    assert.equal(r.sent.length, 2);
    assert.match(r.log, /NOT REVIEWED|decisions_without_layers/);
  });
}

test('P208-5: the page of Final Oversight says once what its own decision holds', () => on(() => {
  const page = buildFinalOversightMessages(rounds as any, [{ seat: 'sol', item_id: 'V1', kind: 'answer_check', final_grade: 'MEETS', blind_majority_disagreed: false }] as any, []).map(m => m.content).join('\n');
  assert.equal(page.split(OVERSIGHT_OWN_DECISION).length, 2);
  assert.ok(page.includes(`${ANSWER_CHECK_CONDITION} ${OVERSIGHT_OWN_DECISION}`));
}));
