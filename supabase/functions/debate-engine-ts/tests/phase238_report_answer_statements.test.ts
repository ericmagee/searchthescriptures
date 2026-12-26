/** The statement on the YES or NO of each CHARGE and BAD TESTIMONY line, judges and Final Oversight (Walls 19766 D 1, 19768 B 1, 19776 C). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { collectPageNumberedItems, formatAcknowledgmentTranscriptSection, resolveBadTestimonyDashboardConfig, validateJudgeAcknowledgment, type BadTestimonyDashboardState } from '../core/bad_testimony_dashboard.ts';
import { mergeReportAnswers } from '../core/report_answer_statements.ts';
import { parseAcknowledgmentArray } from '../core/verdict_ledger.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';
import { stagePanelCall1SendBack, stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';
import { buildFinalOversightMessages, buildPhase2JudgeCall1Messages, formatPhase2Call1AckDefectLine } from '../prompts/panel_prompts.ts';

const BASE = { DECISION_STATEMENTS_ENABLED: 'true', JUDGES_REPORT_ANSWER_LAYERS_ENABLED: 'true', FOUR_LAYERS_REQUIRED_ENABLED: 'true' };
const OFF = { ...BASE, REPORT_ANSWER_STATEMENTS_ENABLED: undefined };
const ON = { ...BASE, REPORT_ANSWER_STATEMENTS_ENABLED: 'true' };
async function under<T>(vars: Record<string, string | undefined>, fn: () => T | Promise<T>): Promise<T> {
  const prev = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  const set = (v: Record<string, string | undefined>) => {
    for (const [k, x] of Object.entries(v)) x === undefined ? delete process.env[k] : (process.env[k] = x);
  };
  set(vars);
  try {
    return await fn();
  } finally {
    set(prev);
  }
}

const RULE =
  'An entry for a CHARGE or a BAD TESTIMONY line also gives `statement`, after `layers`: how the words and rows in those layers lead to this decision. It rests on them and on nothing else. The answer said again is not a statement.';
const FORM = ',"statement":"..."}';
const ACTS = 'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';
const LUKE = 'Luke 1:35 "And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."';
const ROMANS = 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"';
const SAID = { DEFENDER: '[CR1] The seed came through the loins of a man.', CHALLENGER: '[DR1] The Holy Ghost came upon her and no man is named.' };
const rounds = { CR1: `${SAID.DEFENDER.slice(6)}\n[L1] ${ACTS}`, DR1: `${SAID.CHALLENGER.slice(6)}\n[L1] ${LUKE}`, CR2: `[L3] ${ROMANS}`, DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' };

/** Lines 1 to 5 stand under the Defender, 6 to 10 under the Challenger: keystone, grant, charge, charge on another link, bad testimony. */
const side = (name: 'DEFENDER' | 'CHALLENGER', first: number, round: string, other: string) => ({
  side: name, keystone_id: name === 'DEFENDER' ? 'D3' : 'C3', keystone_num: first, keystone_round: round, keystone_line: 'The keystone.',
  grants: [{ num: first + 1, round, quote: `[${round}] I grant the point.` }], other_side_called_grants: [], later_restated_keystone_lines: [],
  opponent_contradiction_charges: [{ num: first + 2, round: other, rounds: [other], quote: 'The keystone is contradicted.', verified_source_lines: [] }],
  other_link_charges: [{ num: first + 3, round: other, rounds: [other], quote: 'The link is contradicted.', target_link_id: name === 'DEFENDER' ? 'D1' : 'C1', verified_source_lines: [] }],
});
const dash = (): BadTestimonyDashboardState =>
  ({
    enabled: true, status: 'OK', warnings: [], calls: [], final_entries: [], sign_offs: [], phase2_ledger: [],
    config: resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true, statementEnabled: true, acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, violationStatementsEnabled: true }),
    keystone_grants_entries: [side('DEFENDER', 1, 'CR1', 'DR2'), side('CHALLENGER', 5, 'DR1', 'CR2')],
  }) as unknown as BadTestimonyDashboardState;
const OWED: Array<[number, 'DEFENDER' | 'CHALLENGER']> = [[3, 'DEFENDER'], [4, 'DEFENDER'], [7, 'CHALLENGER'], [8, 'CHALLENGER']];
const LEADS = (n: number) => `The oath names the fruit of the loins, and the word for fruit, laid beside it, leads to this answer on line ${n}.`;
const layers = (n: number) => ({
  l1: n < 5 ? ACTS : LUKE, l2: 'karpos (G2590), fruit', l3: ROMANS,
  links: { l1: 'The verse gives the ground of the line.', l3: 'The verse gives the same ground.' }, l4: `The line does not speak against it, ground ${n}.`,
});
const entry = (n: number, more: Record<string, unknown> = {}): Record<string, unknown> => ({
  num: n, against: 'NO', layers: layers(n),
  ...(OWED.some(([o]) => o === n) ? { line: n < 5 ? SAID.DEFENDER : SAID.CHALLENGER, ground: 'NONE STATED', statement: LEADS(n) } : {}), ...more,
});
const sheet = (n = 0, more: Record<string, unknown> = {}) => [2, 3, 4, 6, 7, 8].map(k => entry(k, k === n ? more : {}));
const check = (list: unknown[]) => validateJudgeAcknowledgment(parseAcknowledgmentArray(list), dash(), undefined, undefined, rounds).defects;
const bad = (list: unknown[]) => check(list).map(d => [d.num, d.code]);

const judgePage = () =>
  buildPhase2JudgeCall1Messages({ topic: 'T', rounds } as never, { links: [], pressed_verses: [], collisions: [] } as never, { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true })[0].content;
const oversightPage = () => buildFinalOversightMessages(rounds, [], [], null, { acknowledgmentEnabled: true, concedeByCountEnabled: true, differingAckNums: [3] } as never)[0].content;

test('P238-1 the pages: one sentence and one field, for the judges and for Final Oversight; without the switches nothing', async () => {
  const was = await under(OFF, judgePage);
  const now = await under(ON, judgePage);
  assert.equal(now.split(RULE).length, 2);
  assert.match(now, /graded UNFOOTED_L4\. An entry for a CHARGE or a BAD TESTIMONY line also gives `statement`.* is not a statement\. Every other entry gives `layers`/);
  assert.match(now, /\{"num":1,"against":"YES\|NO","line":"\[CR1\] \.\.\.","ground":"\.\.\.","layers":\{"l1".*?"l4":"\.\.\."\},"statement":"\.\.\."\},\{"num":2,/);
  assert.equal(now.replace(`${RULE} `, '').replace(`${FORM},{"num":2`, '},{"num":2'), was);
  const ovWas = await under(OFF, oversightPage);
  const ovNow = await under(ON, oversightPage);
  assert.equal(ovNow.split(RULE).length, 2);
  assert.match(ovNow, /"dashboard_acknowledgment":\[\{"num":1,"against":"YES\|NO","line":"\[CR1\] \.\.\.","ground":"\.\.\.","layers":\{.*?\},"statement":"\.\.\."\},\.\.\.\],/);
  assert.equal(ovNow.replace(`${RULE} `, '').replace(/"dashboard_acknowledgment":\[\{.*?\},\.\.\.\],/, () => '"dashboard_acknowledgment":[...],'), ovWas);
  assert.equal(await under({ ...ON, DECISION_STATEMENTS_ENABLED: undefined }, judgePage), await under({ ...OFF, DECISION_STATEMENTS_ENABLED: undefined }, judgePage));
});

test('P238-2 every charge and bad testimony line needs it, on both sides, YES and NO; no other line does', async () => {
  await under(ON, () => {
    assert.deepEqual(bad(sheet()), []);
    for (const [n] of OWED) {
      for (const against of ['YES', 'NO']) {
        for (const statement of [undefined, null, '', ' ', 'null', 'none', 'n/a', '-', '--', '- -', against]) assert.deepEqual(bad(sheet(n, { against, statement })), [[n, 'MISSING_STATEMENT']], `${n} ${statement}`);
        assert.deepEqual(bad(sheet(n, { against, statement: undefined, layers: { ...layers(n), statement: LEADS(n) } })), [], 'inside the layers it is read too');
      }
      assert.equal(formatPhase2Call1AckDefectLine(check(sheet(n, { statement: '' }))[0]), `Line ${n}: ${RULE}`);
    }
    assert.deepEqual(bad(sheet(3, { statement: '', layers: { ...layers(3), l3: '' } })), [[3, 'MISSING_LAYERS'], [3, 'MISSING_STATEMENT']], 'both faults go back at once');
    for (const [n, name] of [[3, 'DEFENDER'], [7, 'CHALLENGER']] as const) {
      const state = dash();
      const card = { num: 1, side: name, round: name === 'DEFENDER' ? 'CR1' : 'DR1', class: 'CLASS 1', link_id: 'D1', quote: SAID[name].slice(6) };
      state.config = { ...state.config, concedeByCountEnabled: true };
      state.keystone_grants_entries = [];
      state.phase2_ledger = [{ ...card, card, entered_after_round: 1, status: 'OPEN', count: 1 }] as never;
      const line = collectPageNumberedItems(state).all_items;
      assert.deepEqual(line.map(i => i.kind), ['BAD_TESTIMONY']);
      const run = (statement: string) => validateJudgeAcknowledgment(parseAcknowledgmentArray([entry(n, { num: line[0].num, statement })]), state, undefined, undefined, rounds).defects.map(d => d.code);
      assert.deepEqual([run(LEADS(n)), run('')], [[], ['MISSING_STATEMENT']], name);
    }
  });
  await under(OFF, () => {
    assert.deepEqual(bad(sheet(3, { statement: '' })), []);
    assert.equal(JSON.stringify(parseAcknowledgmentArray(sheet())).includes('statement'), false);
  });
});

test('P238-3 a return that gives the statement alone keeps the layers first given; another answer stands by itself', async () => {
  await under(ON, () => {
    const first = parseAcknowledgmentArray(sheet(7, { statement: '' }))!;
    const joined = mergeReportAnswers(first, parseAcknowledgmentArray([{ num: 7, against: 'NO', statement: LEADS(7) }])!);
    assert.deepEqual(joined, parseAcknowledgmentArray(sheet()));
    assert.deepEqual(mergeReportAnswers(joined, parseAcknowledgmentArray([entry(7, { statement: undefined })])!), joined, 'and the other way');
    const turned = mergeReportAnswers(joined, parseAcknowledgmentArray([{ num: 7, against: 'YES', statement: 'It speaks against the link.' }])!);
    assert.deepEqual(turned.find(e => e.num === 7), { num: 7, against: 'YES', layers: { statement: 'It speaks against the link.' } });
    const twice = [{ ...first[1], layers: { ...first[1].layers, given_twice: ['l1', 'l2'] } }];
    assert.deepEqual(mergeReportAnswers(twice, [{ num: 3, against: 'NO', layers: { l1: ACTS } }])[0].layers?.given_twice, ['l2']);
  });
  await under(OFF, () => {
    const back = parseAcknowledgmentArray([{ num: 7, against: 'NO', reason: 'It does not.' }])!;
    assert.deepEqual(mergeReportAnswers(parseAcknowledgmentArray(sheet())!, back).find(e => e.num === 7), back[0]);
  });
});

test('P238-4 the record prints it whole, and names by number where it is left out', async () => {
  const print = (list: unknown[]) => formatAcknowledgmentTranscriptSection('SEAT', parseAcknowledgmentArray(list)!, [], 'DID NOT ACKNOWLEDGE', dash());
  await under(ON, () => {
    const whole = print(sheet());
    for (const [n] of OWED) assert.ok(whole.includes(` | statement=${LEADS(n)}`), String(n));
    assert.doesNotMatch(whole, /LEFT OUT/);
    assert.match(print(sheet(8, { statement: '' })), /^STATEMENT LEFT OUT \(SEAT\): lines 8\n/);
  });
  await under(OFF, () => assert.doesNotMatch(print(sheet(8, { statement: '' })), /STATEMENT|statement=/));
});

const GPT = { fam: 'openai', api_model: 'gpt-6.2-sol' };
const checkpoint = (state: BadTestimonyDashboardState): DebateCheckpoint => ({
  ...createInitialCheckpoint({ topic: 'T', defender: { engine: 'minimax4', profile: 'oracle' }, challenger: { engine: 'sonnet', profile: 'plain' }, bad_testimony_dashboard: state.config } as never),
  rounds,
  canonical_checklist: { defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'A claim.', is_keystone: true }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'A claim.', is_keystone: false }], pressed_verses: [], collisions: [] } as never,
  bad_testimony_dashboard: state,
  seats: {
    defender: { seat: 'def', ...GPT }, challenger: { seat: 'chal', ...GPT }, judges: [{ seat: 'sol', ...GPT }, { seat: 'two', ...GPT }], reserve: null, alternates: [],
    enforcer: { seat: 'enf1', ...GPT }, enforcer2: { seat: 'enf2', fam: 'deepseek', api_model: 'deepseek-flash' }, single_judge: null,
  } as never,
});
const transport = (asked: Array<{ stage: string; page: string }>, reply: (stage: string) => unknown): OrchestratorTransports =>
  ({
    db: { readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
        refs.flatMap(r => {
          const row = [ACTS, LUKE, ROMANS].find(v => v.startsWith(`${r.book} ${r.chapter}:${r.verse} `));
          return row ? [{ ...r, text: row.slice(row.indexOf('"') + 1, -1) }] : [];
        }) },
    llm: {
      call: async (req: { stage: string; model: string; messages: Array<{ content: string }> }) => {
        asked.push({ stage: req.stage, page: req.messages.at(-1)!.content });
        return { text: JSON.stringify(reply(req.stage)), usage: { input_tokens: 1, output_tokens: 1, cache_read_tokens: 0, cache_write_tokens: 0 }, elapsed_ms: 1, model: req.model, finish_reason: 'stop' };
      },
    },
  }) as unknown as OrchestratorTransports;

for (const gives of [true, false]) {
  test(`P238-5 a judge asked again ${gives ? 'gives it, and the entry is whole' : 'and silent keeps its answer, and the want is on its record'}`, async () => {
    await under(ON, async () => {
      const first = parseAcknowledgmentArray(sheet(3, { statement: '' }))!;
      const faults = check(sheet(3, { statement: '' })).map(d => formatPhase2Call1AckDefectLine(d));
      const cp = checkpoint(dash());
      cp.stage_cursor = 'PANEL_CALL1_SENDBACK' as never;
      cp.phase2_call1_pass = 1;
      cp.panel_judgments = [{ seat: 'sol', ...GPT, role: 'panel', raw_text: '{}', verdict_tag: 'PENDING_CALL2', verdict_ledger: null, conversation_messages: [{ role: 'system', content: 's' }], judge_statement: [], phase2_call1_ack: first, phase2_call1_ack_missing: [], phase2_call1_sendback_pass: 0, phase2_call1_pending_faults: faults, statement_defects: [] }] as never;
      const asked: Array<{ stage: string; page: string }> = [];
      const after = await stagePanelCall1SendBack(cp, transport(asked, () => ({ dashboard_acknowledgment: gives ? [{ num: 3, against: 'NO', statement: LEADS(3) }] : [] })));
      assert.ok(asked[0].page.includes(`Line 3: ${RULE}`), 'the page of the return');
      const ack = after.panel_judgments[0].phase2_call1_ack!;
      assert.deepEqual(ack.find(e => e.num === 3), gives ? parseAcknowledgmentArray([entry(3)])![0] : first.find(e => e.num === 3));
      const wants = (after.panel_judgments[0].phase2_call1_ack_defects || []).filter(d => d.num === 3).map(d => d.code);
      assert.deepEqual(wants, gives ? [] : ['MISSING_STATEMENT']);
      if (gives) return;
      const second = await stagePanelCall1SendBack({ ...after, stage_cursor: 'PANEL_CALL1_SENDBACK' as never, phase2_call1_pass: 2 }, transport(asked, () => ({ violation_answers: [{ num: 1, answer: 'CORRECTED', words: 'Given now.' }], dashboard_acknowledgment: [{ num: 3, against: 'NO', statement: LEADS(3) }] })));
      assert.ok(asked[1].page.includes('The item line 3 on this sheet was sent back once for its statement left out, how the words and rows in its layers lead to the decision'), asked[1].page);
      assert.deepEqual(second.panel_judgments[0].phase2_call1_ack!.find(e => e.num === 3), parseAcknowledgmentArray([entry(3)])![0]);
    });
  });
}

test('P238-6 Final Oversight: asked again once, its first layers kept, its statement in the record', async () => {
  await under(ON, async () => {
    const state = dash();
    state.phase2_judge_acknowledgments = { sol: parseAcknowledgmentArray(sheet())!, two: parseAcknowledgmentArray(sheet(3, { against: 'YES' }))! };
    const cp = checkpoint(state);
    cp.stage_cursor = 'SENDBACK_REREAD_GATE' as never;
    cp.wave_bj_phase = 'RECON_DONE' as never;
    cp.panel_judgments = ['sol', 'two'].map(seat => ({
      seat, ...GPT, role: 'panel', raw_text: 'RESULT: DEFENDER WINS', framework_verdict: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', phase2_call1_sendback_pass: 2,
      verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS', reason: 'r' }], answer_checks: [], collisions: [] },
    })) as never;
    const asked: Array<{ stage: string; page: string }> = [];
    const after = await stageSendbackRereadGate(cp, transport(asked, stage => ({
      decisions: [], dashboard_acknowledgment: stage === 'WAVE_BJ_OVERSIGHT_FINAL' ? [entry(3, { statement: '' })] : [{ num: 3, against: 'NO', statement: LEADS(3) }],
    })));
    const back = asked.filter(a => a.stage === 'WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK');
    assert.equal(back.length, 1);
    assert.ok(back[0].page.includes(`Line 3: ${RULE}`));
    assert.deepEqual(after.bad_testimony_dashboard!.phase2_oversight_ack, parseAcknowledgmentArray([entry(3)]));
  });
});
