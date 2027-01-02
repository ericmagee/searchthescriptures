/**
 * Two readings confirm a contradiction at closing only when both name the same one, by number or by quotations that overlap; and a
 * round label before a judge's quotation is no part of the quoted words (Wall 22521, his yes 2027-01-01 22:09 CST). Both seats.
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase378_same_contradiction_and_round_label.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildJudgeContradictionRequests, recordJudgeContradictionResults } from '../core/qr_and_contradiction.ts';
import { wordsStandIn } from '../core/miss_ground.ts';
import { stagePrePanelCloseChal } from '../orchestrator/stages_rounds.ts';

type Any = any;
type Side = 'DEFENDER' | 'CHALLENGER';
const SIDES: Side[] = ['DEFENDER', 'CHALLENGER'];
const pre = (s: Side): string => (s === 'DEFENDER' ? 'CR' : 'DR');
const A = ['I rest nothing on the tribe of his mother in this debate.', 'From those two rows it follows that her flesh is of the seed of David.'];
const B = ['The word of the angel names no day for the conceiving of the child.', 'The angel fixed the day of the conceiving before he left her.'];
/** The side that is charged holds the words; the other side holds none of them. */
const roundsOf = (side: Side): Record<string, string> => ({
  ...Object.fromEntries(SIDES.flatMap(s => [1, 2, 3, 4].map(n => [`${pre(s)}${n}`, n === 1 ? `DECLARED CHAIN\n1. ${s[0]}1\n2. ${s[0]}2\n3. ${s[0]}3\n\nLuke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David" and Romans 1:3 "made of the seed of David according to the flesh"; sperma (G4690) is "seed"` : n === 3 ? 'LINK 2: it stands.' : 'I stand by my chain.']))),
  [`${pre(side)}2`]: `${A[0]}\n\n${B[0]}`,
  [`${pre(side)}4`]: `${A[1]}\n\n${B[1]}`,
});
const LAYERS = '[L1] Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David" | [L2] sperma (G4690) "seed" | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [LINKS] L1: The verse names the house of David. L2: The word is the seed that the closing claims. L3: The verse names the seed of David. | [L4] The closing claims "the seed of David" where the earlier words rested on none of it.';
const row = (id: string, side: Side, link: number, [e, c]: string[]): string =>
  `CLOSE-CONTRADICTION: ${id} -- ${side} -- LINK ${link} -- CONFIRMED -- EARLIER [${pre(side)}2] "${e}" -- CLOSING [${pre(side)}4] "${c}" -- ${LAYERS}`;
/** The two readings: [number, link, quotes] of each; then how many contradictions they confirm together. */
const CASES: Array<[string, [string, number, string[]], [string, number, string[]], number]> = [
  ['the same quotations, on the same link', ['NEW', 2, A], ['NEW', 2, A], 1],
  ['the same quotations, on two links', ['NEW', 2, A], ['NEW', 3, A], 1],
  ['two contradictions on the same link', ['NEW', 2, A], ['NEW', 2, B], 0],
];

async function close(side: Side, one: string, two: string): Promise<Any> {
  const k = side === 'DEFENDER' ? 'def' : 'chal';
  const seat = (name: string, fam: string): Any => ({ seat: name, fam, api_model: `${fam}-test`, max_tokens: 4000 });
  const sheet = [{ book: 'Luke', chapter: 1, verse: 27, text: "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name was Mary." }, { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' }];
  const cp: Any = {
    run_token: 'test-378', topic: 'T', rounds: roundsOf(side), verse_sheets: { D1: sheet, C1: sheet }, flags: { close_enforcer_llm: true, regrade: false },
    seats: { enforcer: seat('enforcer', 'openai'), enforcer2: seat('enforcer2', 'openai2') }, call_costs: [], enforcer_log: [], enforcer_state: { review_notes: [], cec_log: [] },
    close_enforcer_partial: {
      def_r1_text: 'CLOSE-CONTRADICTION: NONE', def_r2_text: 'CLOSE-CONTRADICTION: NONE', ...(k === 'def' ? { def_r1_text: one, def_r2_text: two } : {}),
      cands: [{ id: 'X1', side: 'CHALLENGER', kind: 'LINK', n: '1', earlier_round: 'DR2', earlier_q: 'words that no reading takes up', closing_round: 'DR4', closing_q: 'words that no reading takes up' }], model: 'openai-test', model2: 'grok-test',
    },
  };
  let call = 0;
  const llm = { call: async () => ({ text: k === 'chal' ? [one, two][call++] ?? 'CLOSE-CONTRADICTION: NONE' : 'CLOSE-CONTRADICTION: NONE', finish_reason: 'stop', usage: { input_tokens: 1, output_tokens: 1 } }) };
  return (await stagePrePanelCloseChal(cp, { llm } as Any)).close_enforcer;
}

test('SC-1 the check before the panel: the same link alone confirms nothing', async () => {
  for (const side of SIDES) for (const [name, a, b, want] of CASES) {
    const got = await close(side, row(a[0], side, a[1], a[2]), row(b[0], side, b[1], b[2]));
    assert.equal((got?.confirmed || []).filter((c: Any) => c.side === side).length, want, `${side}: ${name}`);
  }
});

test('SC-2 the check after the panel: the same link alone confirms nothing, the same number does', () => {
  // Two judges each charge one contradiction: J1 and J2, both on link 2. One reading confirms the first, the other the second.
  const judge = (side: Side, [e, c]: string[]): string => `CONTRADICTION -- ${side} -- EARLIER ([${pre(side)}2], "${e}") -- LATER ([${pre(side)}4], "${c}")`;
  for (const side of SIDES) {
    const rounds = roundsOf(side);
    const build = buildJudgeContradictionRequests({ run_token: 't', rounds, enforcer: { api_model: 'a', fam: 'grok' }, enforcer2: { api_model: 'b', fam: 'openai' }, panelJudgments: [A, B].map((q, i) => ({ seat: `s${i}`, verdict_raw: judge(side, q) })) } as Any);
    assert.deepEqual(build.cands.map((c: Any) => c.id), ['J1', 'J2']);
    const cases: typeof CASES = [
      ['the same number, on the same link', ['J1', 2, A], ['J1', 2, A], 1],
      ['the same number, on two links', ['J1', 2, A], ['J1', 3, A], 1],
      ['two contradictions on the same link', ['J1', 2, A], ['J2', 2, B], 0],
    ];
    for (const [name, a, b, want] of cases) {
      const rec = recordJudgeContradictionResults(build, rounds, [{ copy: 1, model: 'a', text: row(a[0], side, a[1], a[2]) }, { copy: 2, model: 'b', text: row(b[0], side, b[1], b[2]) }] as Any);
      assert.equal(rec.cec.confirmed.length, want, `${side}: ${name}: ${rec.cec.rows.map((r: Any) => r.status).join(', ')}`);
    }
  }
});

test('RL-1 a round label before the quotation, or before a piece of it, is no part of the quoted words', () => {
  const text = 'He is the son of Joseph. I read the seed of David as his own. [DR2] stands in my text.';
  for (const side of [...SIDES, undefined]) {
    for (const w of ['the seed of David', '[CR1] the seed of David', '"[DR3] the seed of David"', '[CR2]: "the seed of David"', '[cr4] the son of Joseph ... [CR3] the seed of David', '[CR1] ... the seed of David']) assert.equal(wordsStandIn(w, text, side), true, w);
    for (const w of ['[CR1]', '[CR1] David', '[CR1] the seed of Levi', '[CR3] the seed of David ... [CR1] the son of Joseph', '[CR7] the seed of David', 'the seed [CR1] of David']) assert.equal(wordsStandIn(w, text, side), false, w);
    assert.equal(wordsStandIn('[DR2] stands in my text', text, side), true); // words of the debater that hold a label are still found
  }
});
