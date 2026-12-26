/** A judge lifts CONCEDED or UNFOOTED_L4 to STANDS only with that side's own words (Walls 19109 C 1, 19150 A). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIFT_WORDS, RECON_SHOWN_WORDS, reconPrints, reconShownFaults } from '../core/recon_shown.ts';
import { reconStepWords } from '../core/signed_words.ts';
import { reconWordsDraft3 } from '../core/circular_draft3.ts';
import { applyReconsiderationAndOversight } from '../core/verdict_ledger.ts';
import { PANEL_JUDGE_SYS_BASE } from '../prompts/panel_prompts.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';

async function on<T>(f: () => T | Promise<T>, lift = 'true', shown = 'true'): Promise<T> {
  const names = ['LIFT_NEEDS_QUOTE_ENABLED', 'RECON_ANSWERS_SHOWN_ENABLED'];
  const was = names.map(n => process.env[n]);
  [process.env[names[0]], process.env[names[1]]] = [lift, shown];
  try {
    return await f();
  } finally {
    names.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i])));
  }
}
const OWN = 'The seed rows require seed out of a body. This is inference, and these are its rows.';
const OTHER = 'The other side says this and no more.';
const SIDES = [['DEFENDER', 'CR', 'DR', 'D1'], ['CHALLENGER', 'DR', 'CR', 'C1']] as const;
const LAYERS = { l1: 'Luke 1:34 "seeing I know not a man?"', l2: 'ginosko, G1097, "to know"', l3: 'Luke 1:36 "she hath also conceived a son"', l4: 'The step stands on the rows.', links: { l1: 'It says so.', l2: 'It says so.', l3: 'It says so.' } };
const ROWS = [
  { layer: '[L1]', words: '"seeing I know not a man?"', link: 'NO LINK' },
  { layer: '[L3]', words: '"she hath also conceived a son"', link: 'NO LINK' },
];
const LINKED = ROWS.map(x => ({ ...x, link: '"The seed rows require seed out of a body."' }));
const own = (words: string) => ({ layer: 'OWN WORDS', words });

test('the words are those he read, and the second sentence is the signed one', () => {
  const signed = 'A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.';
  assert.ok(LIFT_WORDS.endsWith(`Without them your earlier grade stands. ${signed}`));
  assert.ok(PANEL_JUDGE_SYS_BASE.includes(signed));
});

for (const [side, p, q, id] of SIDES) {
  const rounds: Record<string, string> = {
    CR1: 'x', DR1: 'x', CR2: 'x', DR2: 'x', CR4: 'x', DR4: 'x',
    [`${p}3`]: `## LINK 1 (premise 1): SUPPORTED\n\n[L1] Luke 1:34: "seeing I know not a man?"\n[L3] Luke 1:36: "she hath also conceived a son"\n[L4] ${OWN}`,
    [`${q}3`]: `## LINK 1 (premise 1): SUPPORTED\n\n[L1] Luke 1:35: "The Holy Ghost shall come upon thee"\n[L4] ${OTHER}`,
  };
  const checklist: any = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }],
    pressed_verses: [], collisions: [],
  };
  const print = (judge_grade: string, enforcer_grade: string, noGround: string[] = []) =>
    reconPrints(rounds, checklist, [{ kind: 'link', item_id: id, judge_grade, enforcer_grade }], noGround)[0];

  test(`which changes ask for the words: ${side}`, async () => {
    for (const g of ['CONCEDED', 'UNFOOTED_L4']) assert.equal((await on(() => print(g, 'STANDS'))).lift, true);
    for (const [a, b] of [['UNFOOTED_L4', 'NARROWED_SPARED'], ['STANDS', 'UNFOOTED_L4'], ['STANDS', 'CONCEDED'], ['UNFOOTED_L4', 'CONCEDED']]) {
      assert.equal((await on(() => print(a, b))).lift, false, `${a} to ${b}`);
    }
    assert.equal((await on(() => print('UNFOOTED_L4', 'STANDS', [id]))).lift, false, 'NO GROUND QUOTED keeps its exception');
    assert.equal((await on(() => print('UNFOOTED_L4', 'STANDS'), 'false')).lift, false);
  });

  test(`what is asked at the lift, and nothing where the grade is held: ${side}`, async () => {
    const x = await on(() => print('UNFOOTED_L4', 'STANDS'));
    const missing = ["the side's own words are not quoted"];
    assert.deepEqual(reconShownFaults(x, 'STANDS', LINKED, rounds), missing);
    assert.deepEqual(reconShownFaults(x, 'STANDS', [...LINKED, own('')], rounds), missing);
    assert.deepEqual(reconShownFaults(x, 'STANDS', [...LINKED, own(`[${q}3] "${OTHER}"`)], rounds), missing, 'words of the other side');
    assert.deepEqual(reconShownFaults(x, 'STANDS', [...LINKED, own(`[${p}3] "${OWN}"`)], rounds), []);
    const fewer = ['STANDS is given, and fewer than two of the lower layers are quoted, each with its link to the step'];
    const words = own(`[${p}3] "${OWN}"`);
    for (const rows of [ROWS, [LINKED[0], ROWS[1]], [LINKED[0], LINKED[0], ROWS[1]]]) assert.deepEqual(reconShownFaults(x, 'STANDS', [...rows, words], rounds), fewer);
    const circular = { layer: 'CIRCULAR STEP', words: `"${OWN}"` };
    assert.deepEqual(reconShownFaults(x, 'STANDS', [circular, words], rounds), [], 'circular footing keeps its own test');
    assert.deepEqual(reconShownFaults(await on(() => print('CONCEDED', 'STANDS')), 'STANDS', [words], rounds), [], 'the links are asked only of a lift from UNFOOTED_L4');
    assert.deepEqual(reconShownFaults(x, 'UNFOOTED_L4', ROWS, rounds), [], 'the grade is held');
    assert.deepEqual(reconShownFaults(await on(() => print('UNFOOTED_L4', 'STANDS'), 'false'), 'STANDS', ROWS, rounds), []);
  });

  const run = async (from: string, answers: any[], lift = 'true', ground_check?: string) => {
    const items = [{ id, kind: 'link', side, grade: 'STANDS', layers: LAYERS, reason: 'x' }];
    const cp: any = { run_token: 't', rounds, canonical_checklist: checklist, central_enforcer_ref: { items }, request: {}, seats: { judges: [], enforcer: null, reserve: null, alternates: [] }, call_costs: [], enforcer_log: [] };
    const seat = (name: string, status: string): any => ({
      seat: name, role: 'panel', fam: 'openai', api_model: 'm', removed: false, conversation_messages: [],
      verdict_ledger: { links: [{ id, side, status, reason: 'first', layers: LAYERS, ...(ground_check ? { ground_check } : {}) }], answer_checks: [], collisions: [] },
    });
    const me = seat('sol', from);
    const sent: string[] = [];
    const t: any = { llm: { async call(r: any) {
      sent.push(r.messages.at(-1).content);
      return { text: JSON.stringify(answers[Math.min(sent.length, answers.length) - 1]), usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
    } } };
    const res = await on(() => runWaveBjReconPhaseForOutcomes(cp, [me, seat('other', 'STANDS')], t, Date.now() + 600_000), lift);
    const out = applyReconsiderationAndOversight(me.verdict_ledger, 'sol', { items } as any, res.repliesBySeat.sol, [], undefined, { rounds, checklist } as any, { oversightFindingsToJudgeOnly: true });
    return { sent, status: out.ledger.links[0].status, log: res.logs.filter(l => l.rule === 'E-RECON-SHOWN').map(l => l.cure_status) };
  };
  const accept = (shown: any[]) => ({ replies: [{ item_id: id, action: 'ACCEPT', new_grade: 'STANDS', shown, layers: LAYERS, reason: 'Its own words show the step.' }] });
  const full = [...LINKED, own(`[${p}3] "${OWN}"`)];

  for (const from of ['UNFOOTED_L4', 'CONCEDED']) {
    test(`${from} to STANDS: with the words at once, after one return, or not at all: ${side}`, async () => {
      const first = await run(from, [accept(full)]);
      assert.deepEqual([first.sent.length, first.status, first.log], [1, 'STANDS', ['SHOWN']]);
      assert.ok(first.sent[0].includes(`${reconStepWords(reconWordsDraft3(RECON_SHOWN_WORDS))}\n${LIFT_WORDS}\n`));
      const back = await run(from, [accept(LINKED), accept(full)]);
      assert.deepEqual([back.sent.length, back.status, back.log], [2, 'STANDS', ['SHOWN']]);
      assert.match(back.sent[1], /the side's own words are not quoted/);
      const never = await run(from, [accept(ROWS), accept(ROWS)]);
      assert.deepEqual([never.sent.length, never.status, never.log], [2, from, ['FIRST_GRADE_STANDS']]);
    });
  }

  test(`with the switch off, or at a strike without its ground, the page and the grade are as before: ${side}`, async () => {
    for (const r of [await run('UNFOOTED_L4', [accept(ROWS)], 'false'), await run('UNFOOTED_L4', [accept(ROWS)], 'true', 'NO GROUND QUOTED')]) {
      assert.deepEqual([r.sent.length, r.status, r.log], [1, 'STANDS', ['SHOWN']]);
      assert.ok(!r.sent[0].includes(LIFT_WORDS));
    }
  });
}
