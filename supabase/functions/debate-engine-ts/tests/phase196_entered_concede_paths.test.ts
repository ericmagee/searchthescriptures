/** An entered concede stops counting only by an OVERRIDE that both approvers let through (Walls 19198 part 1, 19200 B). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyJudgesLeftOutLayersConsequence, concedesThatStand, deriveSeatOutcome } from '../core/verdict_ledger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { parseAndValidateWaveBjPass1, runWaveBjStatementRetryForOutcomes } from '../orchestrator/stages_panel.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

const LAYERS = { l1: 'Acts 2:30 "of the fruit of his loins"', l2: 'osphys (G3751), the loin', l3: 'Romans 1:3 "of the seed of David"', links: { l1: 'It says of whom.', l2: 'It is of the body.', l3: 'It says the same.' }, l4: 'The rows lead there.' };
const SIDES = [['DEFENDER', 'D', 'D6'], ['CHALLENGER', 'C', 'CK']] as const;
const link = (id: string, over = {}): any => ({ id, side: id[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', num: Number(id.slice(1)) || 0, status: 'STANDS', reason: 'x', layers: LAYERS, ...over });
const sheet = (links: any[], concede_answers: any[] = []): any => ({ links, answer_checks: [], collisions: [], concede_answers });

const SPARK = { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3', max_tokens: 16384 } as never;
const PROSE = 'DEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: SELF-SUPPORTED\nRESULT: DEFENDER WINS';
/** A debate of two links on each side, with the keystone of `side` entered conceded. */
function debate(side: string, key: string, entered = true, config = {}): DebateCheckpoint {
  const dashboard = { enabled: true, partAEnabled: true, partBEnabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true, ...config };
  const cp = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?', defender_profile: 'plain', challenger_profile: 'plain', panel_size: 3, bad_testimony_dashboard: dashboard,
  } as DebateCheckpoint['request'], `p196-${side}`);
  cp.rounds = { CR1: 'D1: Seed.', DR1: 'C1: Holy Ghost.' } as DebateCheckpoint['rounds'];
  const l = (s: string, id: string, is_keystone: boolean) => ({ id, side: s, num: 1, text: 'x', is_keystone });
  cp.canonical_checklist = {
    defender_links: [l('DEFENDER', 'D1', false), l('DEFENDER', 'D6', true)],
    challenger_links: [l('CHALLENGER', 'C1', false), l('CHALLENGER', 'CK', true)], pressed_verses: [], collisions: [],
  } as never;
  cp.bad_testimony_dashboard = {
    config: dashboard, page: [], phase2_ledger: [],
    phase2_entered_conceded: entered ? [{ side, id: key, source: 'KEYSTONE_SELF_CONCEDE', page_line_nums: [3] }] : [],
  } as never;
  return cp;
}
const silent = { llm: async () => { throw new Error('no call is expected'); } } as unknown as OrchestratorTransports;

for (const [side, p, key] of SIDES) {
  const own = [1, 2, 3].map(n => link(`${p}${n}`));
  const other = side === 'DEFENDER' ? [link('C1'), link('CK', { is_keystone: true })] : [link('D1'), link('D2', { is_keystone: true })];
  const keystoneOf = (o: any): unknown => (side === 'DEFENDER' ? o.keystone : o.chal_keystone);

  test(`P196-1 ${side}: a keystone conceded breaks its side also where the sheet leaves the link out (item 8)`, () => {
    const by: Array<[string, any, any]> = [
      ['its own words', { side, id: key, source: 'KEYSTONE_SELF_CONCEDE', page_line_nums: [3] }, {}],
      ['a count', { side, id: key, source: 'COUNT', line_nums: [3] }, { keystone_ids: ['D6', 'CK'] }],
    ];
    for (const [how, entered, more] of by) {
      const out = deriveSeatOutcome(sheet([...own, ...other]), { entered_conceded_links: [entered], concede_answers: [], ...more } as any);
      assert.equal(keystoneOf(out), 'BROKEN', how);
      const full = deriveSeatOutcome(sheet([...own, link(key, { is_keystone: true }), ...other]), { entered_conceded_links: [entered], concede_answers: [], ...more } as any);
      assert.deepEqual([out.result_word, keystoneOf(out), out.defense_standing, out.challenge_standing], [full.result_word, keystoneOf(full), full.defense_standing, full.challenge_standing], how);
    }
    // An ordinary link conceded, or a keystone whose OVERRIDE stands, breaks no keystone.
    const plain = deriveSeatOutcome(sheet([...own, ...other]), { entered_conceded_links: [{ side, id: `${p}1`, source: 'COUNT', line_nums: [3] }], concede_answers: [], keystone_ids: ['D6', 'CK'] } as any);
    assert.notEqual(keystoneOf(plain), 'BROKEN');
    const lifted = deriveSeatOutcome(sheet([...own, ...other]), { entered_conceded_links: [by[0][1]], concede_answers: [{ id: key, answer: 'OVERRIDE', layers: LAYERS }], keystone_ids: ['D6', 'CK'] } as any);
    assert.notEqual(keystoneOf(lifted), 'BROKEN');
  });

  test(`P196-2 ${side}: an OVERRIDE that is not entered for want of layers lifts nothing in the same reading (item 2)`, () => {
    const answers = [{ id: `${p}1`, answer: 'OVERRIDE', lines: ['x'], layers: { ...LAYERS, links: {} } }];
    const r = applyJudgesLeftOutLayersConsequence({
      ledger: sheet([...own, ...other], answers),
      deriveOpts: { entered_conceded_links: [{ side, id: `${p}1`, source: 'COUNT', line_nums: [3] }], concede_answers: answers } as any,
    });
    assert.equal(r.ledger.concede_answers![0].not_entered_no_layers, true);
    assert.equal(side === 'DEFENDER' ? r.derived.conceded_links : r.derived.challenger_conceded_links, 1);
  });

  test(`P196-3 ${side}: a reply in prose is not counted past an entered concede (item 9a)`, async () => {
    const read = (entered: boolean) => parseAndValidateWaveBjPass1(debate(side, key, entered), SPARK, 'panel', PROSE, [], silent, 'PANEL_JUDGING', 'stop');
    const res = await read(true);
    assert.equal(res.mode, 'wave_bj');
    assert.notEqual(res.mode === 'wave_bj' && res.ok && !res.outcome.step2_pending_defects?.length, true, 'the sheet is not taken as whole');
    assert.equal((await read(false)).mode, 'legacy', 'with no concede entered nothing changes');
  });

  test(`P196-4 ${side}: a concede of the keystone counts with the count switch off, and in the retry of a statement (items 9b, 9d)`, async () => {
    const cp = debate(side, key, true, { concedeByCountEnabled: false, order7KeystoneConcedeEnabled: true, statementEnabled: true });
    cp.panel_judgments = [{
      seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3', role: 'panel', raw_text: '', removed: false, conversation_messages: [], judge_statement: [],
      statement_defects: [], verdict_ledger: { ...sheet([...own, ...other]), statement: [] },
    }] as never;
    const llm = async () => ({ text: '{"statement":[]}', finish_reason: 'stop', costs: [] });
    const res = await runWaveBjStatementRetryForOutcomes(cp, cp.panel_judgments, { llm } as unknown as OrchestratorTransports, 'PANEL_JUDGING');
    const line = side === 'DEFENDER' ? /DEFENSE STANDING: KEYSTONE BROKEN/ : /CHALLENGE STANDING: KEYSTONE BROKEN/;
    assert.match(JSON.stringify(res), line);
  });

  test(`P196-5 ${side}: with two approvers asked, an OVERRIDE that no one checked lifts nothing (item 9c)`, () => {
    const ref: any = { side, id: `${p}1`, source: 'COUNT', line_nums: [3], two_approvers: true };
    const answer = (status?: string): any => [{ id: `${p}1`, answer: 'OVERRIDE', layers: LAYERS, override_ground_status: status }];
    assert.equal(concedesThatStand([ref], answer()).size, 1);
    assert.equal(concedesThatStand([ref], answer('GROUND SHOWN')).size, 0);
  });
}
