/** Fault 3 and M4 of Wall 19274, marks of Wall 19282: at Reconsideration the sentence that a judge gives last is the one that counts. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyReconsiderationAndOversight } from '../core/verdict_ledger.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';

const SWITCHES = ['DECISION_STATEMENTS_ENABLED', 'ANSWER_CHECK_CONDITION_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED'];
const LAYERS = { l1: 'Romans 1:3 "made of the seed of David according to the flesh"', l2: 'G4690 sperma: seed, offspring', l3: 'Acts 2:30 "of the fruit of his loins"', links: { l1: 'It names the seed.', l2: 'The word is offspring.', l3: 'It names the loins.' }, l4: 'The seed of David stands on both rows.' };
const ANSWER = 'the seed of David is shown by the row and by the word itself';
const TEXT = '[L1] Romans 1:3: "made of the seed of David according to the flesh"\n[L3] Acts 2:30 "of the fruit of his loins"';
const TRUE_QUOTE = `It answers with "${ANSWER}", which names whose seed he is.`;
const FALSE_QUOTE = 'It answers with "words that no one wrote in any round", and that meets it.';
const OTHER_FALSE = 'It answers with "these words too stand in no round at all", and that meets it.';

for (const [side, id, round] of [['DEFENDER', 'D1', 'CR4'], ['CHALLENGER', 'C1', 'DR4']] as const)
  for (const page of ['true', 'false']) {
    const run = async (was: string, enforcer: string, first: object, second: object, oversight: object[] = []) => {
      const names = [...SWITCHES, 'RECON_ANSWERS_SHOWN_ENABLED'];
      const before = names.map(n => process.env[n]);
      names.forEach(n => (process.env[n] = n === 'RECON_ANSWERS_SHOWN_ENABLED' ? page : 'true'));
      try {
        const rounds: Record<string, string> = { CR1: `D1: x\n${TEXT}`, DR1: `C1: y\n${TEXT}`, CR4: '', DR4: '', [round]: `ANSWER: Romans 1:3\n[L4] Here ${ANSWER}.` };
        const items = [{ id: 'V1', kind: 'answer_check', side, verse: 'Romans 1:3', grade: enforcer, layers: LAYERS, reason: 'It is as graded.' }];
        const cl: any = { defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }], pressed_verses: [{ id: 'V1', side, verse: 'Romans 1:3', target_link: id }], collisions: [] };
        const cp: any = { run_token: 't', rounds, canonical_checklist: cl, central_enforcer_ref: { items }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [] };
        const seat = (name: string, grade: string): any => ({ seat: name, role: 'panel', fam: 'openai', api_model: 'm', removed: false, conversation_messages: [], verdict_ledger: { links: [], answer_checks: [{ id: 'V1', side, verse: 'Romans 1:3', grade, layers: grade === 'MEETS' ? { statement: TRUE_QUOTE } : { ...LAYERS, statement: 'The first sentence.' } }], collisions: [] } });
        const me = seat('sol', was);
        const sent: string[] = [];
        const t: any = { llm: { async call(r: any) {
          sent.push(r.messages.at(-1).content);
          const reply = sent.length === 1 ? { replies: [first] } : second;
          return { text: JSON.stringify(reply), usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
        } } };
        const res = await runWaveBjReconPhaseForOutcomes(cp, [me, seat('other', enforcer)], t, Date.now() + 600_000);
        const out = applyReconsiderationAndOversight(me.verdict_ledger, 'sol', { items } as any, res.repliesBySeat.sol, oversight as any, undefined, { rounds, checklist: cl } as any, { oversightFindingsToJudgeOnly: true });
        return { sent, reply: res.repliesBySeat.sol[0], check: out.ledger.answer_checks[0], found: out.pending_oversight_findings || [] };
      } finally {
        names.forEach((n, i) => (before[i] === undefined ? delete process.env[n] : (process.env[n] = before[i])));
      }
    };
    const accept = (over: object) => ({ item_id: 'V1', action: 'ACCEPT', new_grade: 'MEETS', shown: [{ words: `[${round}] "${ANSWER}"`, verse: 'Romans 1:3 "made of the seed of David"' }], ...over });

    for (const field of ['statement', 'reason']) for (const list of ['answer_checks', 'replies'])
      test(`P209-1 ${side}, answers shown ${page}: the sentence of the return, in \`${field}\` of \`${list}\`, takes the place of the first`, async () => {
        const back = list === 'replies' ? { item_id: 'V1', new_grade: 'MEETS', [field]: TRUE_QUOTE } : { id: 'V1', grade: 'MEETS', [field]: TRUE_QUOTE };
        for (const given of [back, { ...back, grade: undefined, new_grade: undefined }]) {
          const r = await run('MISSES', 'MEETS', accept({ reason: FALSE_QUOTE }), { [list]: [given] });
          assert.equal(r.sent.length, 2);
          assert.match(r.sent[1], /`statement` quotes no words that stand in the rounds of the/);
          assert.deepEqual([r.reply.action, r.check.grade, r.check.layers?.statement, r.check.quote_not_found], ['ACCEPT', 'MEETS', TRUE_QUOTE, undefined]);
        }
      });

    test(`P209-2 ${side}, answers shown ${page}: a blank sentence is named by the field that the form asks, and is heard when it comes`, async () => {
      const r = await run('MISSES', 'MEETS', accept({}), { answer_checks: [{ id: 'V1', grade: 'MEETS', statement: TRUE_QUOTE }] });
      assert.match(r.sent[1], /missing `statement`/);
      assert.doesNotMatch(r.sent[1], /missing `reason`/);
      assert.deepEqual([r.check.grade, r.check.layers?.statement], ['MEETS', TRUE_QUOTE]);
    });

    test(`P209-3 ${side}, answers shown ${page}: a MEETS that is held takes the sentence of the reply, so its quote is marked and a VETO on it is a finding`, async () => {
      // Behind its switch a VETO of any MEETS goes to the judge (Wall 20883 B).
      const was = process.env.CHANGED_CHECK_RETURNS_ENABLED;
      const hold = (reason: string) => accept({ action: 'HOLD', new_grade: undefined, reason });
      const veto = [{ seat: 'sol', item_id: 'V1', verdict: 'VETO', layers: LAYERS, reason: 'The answer does not meet it.' }];
      let r = await run('MEETS', 'MISSES', hold(OTHER_FALSE), { answer_checks: [] }, veto);
      assert.deepEqual([r.check.grade, r.check.layers?.statement, r.check.quote_not_found, r.found.length], ['MEETS', OTHER_FALSE, true, 1]);
      const NEW = `So it stands: "${ANSWER}" is said of him.`;
      r = await run('MEETS', 'MISSES', hold(NEW), { answer_checks: [] }, veto);
      assert.deepEqual([r.check.grade, r.check.layers?.statement, r.check.quote_not_found, r.found.length], ['MEETS', NEW, undefined, /^(1|true|yes|on)$/i.test(was ?? '') ? 1 : 0]);
    });
  }
