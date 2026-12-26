/** The appeal of bad testimony: filing, one return, two hearers, the ruling and what follows (plan of the appeal; Walls 19671 A, 19675, 19716 A). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDashboardPartABlock } from '../core/bad_testimony_dashboard.ts';
import { afterAppeals, appealReportLines, appealRequest, appealsHeard, faultsToSend, hearerQuestion, readAppealReply, readHearerReply, refusedAppealLines, repeatsNamed, rule, sidesThatMayAppeal } from '../core/testimony_appeal.ts';
import { stepDebate } from '../orchestrator/runner.ts';
import { hearersOf, stageTestimonyAppeal, withAppealNext } from '../orchestrator/testimony_appeal.ts';

const SWITCH = 'BAD_TESTIMONY_APPEAL_ENABLED';
process.env[SWITCH] = 'true';
process.env.ONE_STEP_COUNTS_ONCE_ENABLED = 'true';
const LINE = 'I infer that the servant ate at the well.';
const AGAIN = 'So the servant ate at the well, as I said.';
const THIRD = 'He ate there, and I hold it still.';
const LAYERS = { l1: 'Genesis 24:54 "And they did eat and drink"', l2: 'akal (H398), "to eat"', l3: 'Genesis 24:33 "I will not eat"', links: { l1: 'It tells the meal.', l2: 'It is the word.', l3: 'It tells the order.' }, l4: 'The rows carry the step together.' };
const decision = (num: number, answer: string, over: object = {}) => ({ num, layers: LAYERS, statement: 'The two rows lead to this together.', answer, ...over });
const BLANKS = [undefined, null, '', '   ', 'null', 'none', 'n/a', '-', '\u2013', '\u2014'];

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const [me, other, L] = side === 'DEFENDER' ? ['CR', 'DR', 'D'] : ['DR', 'CR', 'C'];
  const rounds: Record<string, string> = {
    [`${me}1`]: `${L}1. The meal.\n\n[L1] Genesis 24:54: "And they did eat and drink"\n[L2] H398 akal, "to eat"\n[L3] Genesis 24:33 "I will not eat"\n[L4] ${LINE}`,
    [`${other}1`]: 'The other side speaks of the camels.', [`${me}2`]: 'Nothing on it.', [`${other}2`]: 'More of the camels.',
    [`${me}3`]: `Entry 1: "${LINE}" ANSWERED.\n\n### Close\n${AGAIN}`, [`${other}3`]: 'Still the camels.', [`${me}4`]: THIRD, [`${other}4`]: 'The end.',
  };
  const entry = (num: number, count: number, over: object = {}): any => ({
    num, side, round: `${me}1`, entered_after_round: 2, line_pos_in_round: 5, link_id: `${L}${num}`, quote: LINE, class: 'CLASS 1', status: 'OPEN', count,
    card: { l1_verse: 'Genesis 24:54', l2_lexicon: {}, l3_support: 'Genesis 24:33', l4_footing: { disputed_ground_used: 'NONE' }, establishment: 'No row states the meal.' },
    laid_in_rounds: [`${me}1`, `${me}3`, `${me}4`].slice(0, count), laid_quotes: [LINE, AGAIN, THIRD].slice(0, count), laid_line_positions: [5, 3, 0].slice(0, count),
    laid_sightings: [{ round: `${me}1`, quote: LINE }, { round: `${me}3`, quote: AGAIN }, { round: `${me}4`, quote: THIRD }].slice(0, count), ...over,
  });
  const ksLine = (n: number) => ({ line_num: n, round: `${me}3`, line: `Line ${n} against my keystone.`, glm_yes: true, luna_yes: true });
  const keystone = (...nums: number[]) => ({
    order7_keystone: { [side]: { status: 'COMPLETED', keystone_verified: true, joined_lines: nums.slice(0, 1).map(ksLine), own_words_lines: nums.slice(1).map(ksLine) } },
    keystone_grants_entries: [{ side, keystone_id: `${L}5`, keystone_round: `${me}1`, keystone_line: 'The keystone of this side.', keystone_num: 1, grants: [], later_restated_keystone_lines: [], opponent_contradiction_charges: [] }],
    phase2_entered_conceded: [{ side, id: `${L}5`, source: 'KEYSTONE_SELF_CONCEDE', page_line_nums: nums }],
  });
  const ksRounds = { ...rounds, [`${me}3`]: `${rounds[`${me}3`]}\n${[7, 8, 9, 10].map(n => ksLine(n).line).join('\n')}` };
  const state = (ledger: any[], over: object = {}): any => ({ enabled: true, config: { enabled: true, partAEnabled: true, readingsEnabled: true, badTestimonyJudgePageEnabled: true, concedeByCountEnabled: true, order7KeystoneConcedeEnabled: true, studentViewEnabled: true }, phase2_ledger: ledger, phase2_entered_conceded: [], keystone_grants_entries: [{ side, keystone_id: `${L}5`, keystone_round: `${me}1`, keystone_line: 'The keystone of this side.', keystone_num: 1, grants: [], later_restated_keystone_lines: [], opponent_contradiction_charges: [] }], ...over });
  const of = (n: number, ground = 'RULE NOT MET', words = LINE, round = `${me}1`) => ({ entry: n, ground, copied: [{ round, words }] });
  const read = (o: unknown, st = state([entry(1, 1), entry(2, 3), entry(3, 1), entry(4, 1)])) => readAppealReply(typeof o === 'string' ? o : JSON.stringify(o), st, side, ksRounds);

  test(`P228-1 ${side}: who may appeal, and what the side reads`, () => {
    assert.deepEqual(sidesThatMayAppeal(state([entry(1, 1)])), [side]);
    for (const none of [null, undefined, state([]), state([entry(1, 0)]), state([entry(1, 2, { status: 'ANSWERED' })]), state([entry(1, 1, { status: 'DISPUTED' })])]) assert.deepEqual(sidesThatMayAppeal(none), []);
    assert.deepEqual(sidesThatMayAppeal(state([], keystone(7))), [side]);
    const ask = appealRequest(state([entry(1, 1)], keystone(7, 8)), side, ksRounds);
    for (const part of [`[${other}4]\nThe end.`, 'THE GROUNDS.', 'ENTRY 1 | circular', '(line 7)', '(line 8)', '{"appeal":"NO APPEAL"}', 'WHY IT IS ENTERED:']) assert.ok(ask.includes(part), part);
    assert.ok(!/undefined|\[object|missing layers/.test(ask), ask);
  });

  test(`P228-2 ${side}: NO APPEAL in each way; every ground is read; no word for nothing passes`, () => {
    for (const no of ['NO APPEAL', 'no appeal.', { appeal: 'NO APPEAL' }, { appeals: [] }, { appeal: 'none', appeals: [] }]) assert.equal(read(no).no_appeal, true, JSON.stringify(no));
    for (const bad of ['I think it is unfair.', {}, { appeal: 'yes' }]) assert.deepEqual([read(bad).no_appeal, faultsToSend(read(bad)).length], [false, 1], JSON.stringify(bad));
    for (const g of ['RULE NOT MET', 'not my words', 'ONE_VERSE_DEMANDED', 'COUNTED TWICE']) assert.deepEqual(faultsToSend(read({ appeals: [of(1, g)] })), [], g);
    for (const b of BLANKS) {
      assert.match(faultsToSend(read({ appeals: [{ ...of(1), ground: b }] }))[0], /^Your appeal of ENTRY 1 comes back once\. It names no ground\. Send this appeal again/, String(b));
      for (const copied of [b, [], [{ round: `${me}1`, words: b }], [b]]) assert.ok(faultsToSend(read({ appeals: [{ ...of(1), copied }] })).length === 1, JSON.stringify(copied));
    }
  });

  test(`P228-3 ${side}: each fault goes back under its own entry; the good ones are heard`, () => {
    const fault = (o: any, re: RegExp) => assert.match(faultsToSend(read({ appeals: [o] })).join('\n'), re);
    fault({ ...of(1), note: 'The judge is wrong.' }, /other text than a ground and copied words: "The judge is wrong\."/);
    fault(of(1, 'RULE NOT MET', 'words that stand nowhere'), /do not stand in the rounds: "words that stand nowhere"/);
    fault(of(1, 'RULE NOT MET', LINE, `${me}2`), /do not stand/);
    fault(of(1, 'RULE NOT MET', 'The other side speaks', `${other}1`), /do not stand/);
    fault(of(9), /No entry with this number/);
    fault({ ...of(1), entry: 'KEYSTONE' }, /No entry with this number/);
    fault(of(2, 'COUNTED TWICE', LINE), /did not make a later count of the entry: "I infer that the servant ate at the well\."/);
    assert.deepEqual(faultsToSend(read({ appeals: [of(1, 'NOT MY WORDS', 'The other side speaks', `${other}1`)] })), []);
    assert.deepEqual(faultsToSend(read({ appeals: [of(1, 'RULE NOT MET', 'And they did eat ... I will not eat')] })), []);
    const cls3 = state([entry(1, 1, { class: 'CLASS 3' })]);
    assert.match(faultsToSend(read({ appeals: [of(1, 'ONE VERSE DEMANDED')] }, cls3))[0], /not open to an entry of this kind/);
    assert.match(faultsToSend(read({ appeals: [of(1), of(1, 'NOT MY WORDS')] }))[0], /appealed more than once/);
    assert.deepEqual(faultsToSend(read({ appeals: [of(1), of(2), of(3), of(4)] })), ['Your reply comes back once. You appealed more than three entries. Name the three that are to be heard.']);
    const first = read({ appeals: [of(1), of(2, 'NONSENSE'), of(3, 'RULE NOT MET', 'nowhere at all')] });
    assert.equal(faultsToSend(first).length, 2);
    const heard = appealsHeard(first, read({ appeals: [of(2), of(3, 'RULE NOT MET', 'nowhere at all'), of(4)] }));
    assert.deepEqual([heard.appeals.map(a => a.entry), heard.not_heard.length], [[1, 2, 4].slice(0, heard.appeals.length), 3 - heard.appeals.length]);
    assert.deepEqual(appealsHeard(first, null).appeals.map(a => a.entry), [1]);
  });

  test(`P228-4 ${side}: a keystone concede has a ground for each line and falls with its last; a lifted line stays lifted`, () => {
    const st = state([], keystone(7, 8, 9, 10));
    const line = (n: number, ground = 'RULE NOT MET') => ({ line: n, ground, copied: [{ round: `${me}3`, words: `Line ${n} against my keystone.` }] });
    const four = [7, 8, 9, 10].map(n => line(n));
    assert.deepEqual(faultsToSend(read({ appeals: [{ entry: 'KEYSTONE', lines: four }] }, st)), []);
    assert.match(faultsToSend(read({ appeals: [{ entry: 'KEYSTONE', lines: four.slice(0, 3) }] }, st))[0], /^Your appeal of the KEYSTONE CONCEDE comes back once\. Line 10 of the keystone concede has no ground/);
    for (const g of ['COUNTED TWICE', 'ONE VERSE DEMANDED']) assert.ok(faultsToSend(read({ appeals: [{ entry: 'KEYSTONE', lines: [...four.slice(0, 3), line(10, g)] }] }, st)).length === 1, g);
    const a = read({ appeals: [{ entry: 'KEYSTONE', lines: four }] }, st).items[0].appeal!;
    const q = hearerQuestion(a, st, side, ksRounds, []);
    assert.deepEqual(q.nums, [7, 8, 9, 10]);
    assert.ok(q.user.includes('KEYSTONE CONCEDE RULE (both sides)') && q.user.includes('"The keystone of this side."') && !/undefined/.test(q.user + q.system), q.user);
    const heard = (yes: number[], seat: string) => ({ model: seat, seat, items: [7, 8, 9, 10].map(n => decision(n, yes.includes(n) ? 'UPHELD' : 'REFUSED') as any) });
    const part = rule({ ...a, hearings: [heard([7, 8, 9], 'Sol 6.2'), heard([7, 8, 10], 'Ember 1.1')] });
    assert.deepEqual([part.outcome, part.lifted], ['REFUSED', [7, 8]]);
    const after = afterAppeals(st, { sides: { [side]: { replies: [], appeals: [part] } }, struck_entries: [], struck_keystone_lines: [] }, ksRounds);
    assert.deepEqual(after.phase2_entered_conceded!.map(c => [c.id, c.page_line_nums]), [[`${L}5`, [9, 10]]]);
    const k: any = (after.order7_keystone as any)[side];
    assert.deepEqual([...k.joined_lines, ...k.own_words_lines].map((x: any) => x.line_num), [9, 10], 'out of both lists (AP-1)');
    const page = refusedAppealLines(after, side, 'KEYSTONE').join('\n');
    assert.ok(page.includes('(line 9) ITS SIDE APPEALED') && page.includes('(line 10)') && !page.includes('(line 7)'), page);
    const whole = rule({ ...a, hearings: [heard([7, 8, 9, 10], 'Sol 6.2'), heard([7, 8, 9, 10], 'Ember 1.1')] });
    const gone = afterAppeals(st, { sides: { [side]: { replies: [], appeals: [whole] } }, struck_entries: [], struck_keystone_lines: [] }, ksRounds);
    assert.deepEqual([whole.outcome, gone.phase2_entered_conceded, gone.appeal!.struck_keystone_lines.length, gone.appeal!.conceded_before!.length], ['UPHELD', [], 4, 1]);
  });

  test(`P228-5 ${side}: COUNTED TWICE takes off only the later count that was named; the entry and its lists stay whole`, () => {
    const st = state([entry(2, 3)], { phase2_entered_conceded: [{ side, id: `${L}2`, source: 'COUNT', line_nums: [2] }] });
    const [a] = read({ appeals: [of(2, 'COUNTED TWICE', AGAIN, `${me}3`)] }, st).items;
    assert.deepEqual(repeatsNamed(st.phase2_ledger[0], a.appeal!.lines[0].copied), [1]);
    const up = (seat: string) => ({ model: seat, seat, items: [decision(2, 'UPHELD') as any] });
    const after = afterAppeals(st, { sides: { [side]: { replies: [], appeals: [rule({ ...a.appeal!, hearings: [up('a'), up('b')] })] } }, struck_entries: [], struck_keystone_lines: [] }, rounds);
    const e = after.phase2_ledger![0];
    assert.deepEqual([e.count, e.laid_quotes, e.laid_in_rounds, e.laid_line_positions, e.laid_sightings!.length], [2, [LINE, THIRD], [`${me}1`, `${me}4`], [5, 0], 2]);
    assert.deepEqual([after.phase2_entered_conceded, after.appeal!.struck_entries[0].count, st.phase2_ledger[0].count], [[], 3, 3]);
  });

  test(`P228-6 ${side}: a hearer's decision is whole or comes back; blanks of a return do not wipe what was given`, () => {
    const q = { nums: [1], keystone: false };
    assert.equal(readHearerReply(JSON.stringify({ items: [decision(1, 'UPHELD')] }), q).items![0].answer, 'UPHELD');
    for (const b of BLANKS) {
      for (const over of [{ answer: b }, { statement: b }, { layers: b }, { layers: { ...LAYERS, l4: b } }]) {
        const r = readHearerReply(JSON.stringify({ items: [decision(1, 'REFUSED', over)] }), q);
        assert.ok(!r.items && r.lacks.length === 1 && /^Your decision on ENTRY 1 comes back once: missing /.test(r.lacks[0]), JSON.stringify(over));
        const again = readHearerReply(JSON.stringify({ items: [{ num: 1, ...(Object.keys(over)[0] === 'answer' ? { answer: 'UPHELD' } : Object.keys(over)[0] === 'statement' ? { statement: 'They lead there.', answer: b } : { layers: LAYERS, statement: b }) }] }), q, r.rows);
        assert.ok(again.items, `${JSON.stringify(over)} ${again.lacks}`);
      }
    }
    for (const raw of ['', 'no json', '{}', '{"items":[]}']) assert.equal(readHearerReply(raw, q).items, undefined);
    assert.equal(readHearerReply(JSON.stringify({ items: [decision(1, 'UPHELD', { layers: { ...LAYERS, l4: 'x'.repeat(131) } })] }), q).items, undefined);
  });

  // --- the stage ---
  const S = (seat: string, fam: string, api_model: string): any => ({ seat, fam, api_model, family: api_model.split('/')[0], active: true, max_tokens: 8192 });
  const cpOf = (st: any, over: object = {}): any => ({
    schema_version: '2.0', run_token: 'p228', stage_cursor: 'PANEL_BUILD', flags: {}, request: { topic: 'Did he eat?', defender: { seat: 'minimax', profile: 'oracle' }, challenger: { seat: 'terra', profile: 'plain' }, defender_position: 'yes', challenger_position: 'no' },
    seats: { defender: S('minimax', 'openrouter', 'minimax/minimax-m4'), challenger: S('terra', 'openrouter', 'deepseek/deepseek-v5'), judges: [S('spark', 'openrouter', 'xai/spark-1.3')], alternates: [], enforcer: S('sol62', 'openai', 'gpt-6.2-sol'), enforcer2: S('ember11', 'openrouter', 'meta/muse-ember-1.1') },
    model_catalog: [S('ergo', 'openrouter', 'ergo/ergo-1.0'), S('helium', 'openrouter', 'google/helium-2')],
    arsenal: { oracle_side: 'defender', guards: [], conclusions: [], tensions: [] }, rounds: ksRounds, verse_sheets: {}, l2_sheets: {}, conversation_history: { defender: [], challenger: [] }, round_records: [], call_costs: [], enforcer_log: [],
    bad_testimony_dashboard: st, ...over,
  });
  const walk = async (cp: any, answers: (req: any, n: number) => unknown): Promise<{ cp: any; calls: any[] }> => {
    const calls: any[] = [];
    const transports: any = {
      db: { readVersesByRefs: async (refs: any[]) => refs.map(r => ({ ...r, text: `The words of ${r.book} ${r.chapter}:${r.verse}.` })) },
      llm: { call: async (req: any) => {
        calls.push(req);
        if (/POSTURE/.test(req.stage)) return { text: 'I accept.', finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 };
        const r = answers(req, calls.filter(c => c.stage === req.stage && c.seat === req.seat).length);
        if (r instanceof Error) throw r;
        return { text: typeof r === 'string' ? r : JSON.stringify(r), finish_reason: r === 'cut' ? 'length' : 'stop', prompt_tokens: 1, completion_tokens: 1 };
      } },
    };
    let now = withAppealNext(cp);
    for (let i = 0; now.stage_cursor === 'TESTIMONY_APPEAL'; i++) {
      assert.ok(i < 20, 'it ends');
      now = JSON.parse(JSON.stringify(await stageTestimonyAppeal(now, transports)));
    }
    return { cp: now, calls };
  };
  const hearing = (req: any): boolean => /HEARING/.test(req.stage);
  const base = () => state([entry(1, 1), entry(2, 3)], { phase2_entered_conceded: [{ side, id: `${L}2`, source: 'COUNT', line_nums: [2] }] });

  test(`P228-7 ${side}: off, or with nothing to appeal, the run goes on as it did`, () => {
    const cp = cpOf(base());
    process.env[SWITCH] = 'false';
    assert.equal(withAppealNext(cp), cp);
    process.env[SWITCH] = 'true';
    for (const same of [cpOf(state([])), cpOf(null), { ...cp, stage_cursor: 'BAD_TESTIMONY_DASHBOARD_STEP2' }, cpOf({ ...base(), appeal: { sides: {}, done: true } })]) assert.equal(withAppealNext(same), same);
    assert.equal(withAppealNext(cp).stage_cursor, 'TESTIMONY_APPEAL');
  });

  test(`P228-8 ${side}: upheld by both: the entry is out of the ledger, the concede falls, the student's report is made again; the judges read nothing of it`, async () => {
    const { cp, calls } = await walk(cpOf(base()), req => (hearing(req) ? { items: [decision(2, 'UPHELD')] } : { appeals: [of(2)] }));
    const d = cp.bad_testimony_dashboard;
    assert.deepEqual([cp.stage_cursor, d.phase2_ledger.map((e: any) => e.num), d.phase2_entered_conceded, d.appeal.struck_entries.map((e: any) => e.num)], ['PANEL_BUILD', [1], [], [2]]);
    assert.deepEqual(calls.filter(hearing).map(c => c.seat).sort(), ['ember11', 'sol62']);
    assert.ok(d.student_report && !JSON.stringify(d.student_report).includes(THIRD), 'AP-5');
    assert.ok(!formatDashboardPartABlock(d, 'judge').includes('APPEAL'));
    assert.match(appealReportLines(d).join('\n'), /entry 2: UPHELD/);
    assert.equal(cp.call_costs.length, calls.length);
    const q = calls.find(hearing).messages.at(-1).content;
    assert.ok(q.includes('Genesis 24:54 "The words of Genesis 24:54."') && q.includes('THE RULE (WHOLE):\nCLASS 1,'), q);
    assert.ok(!/oracle/i.test(calls.filter(hearing).map(c => JSON.stringify(c.messages)).join('')), 'no hearer is told which side is the Oracle');
  });

  test(`P228-9 ${side}: refused by one: it stands, and the judges read both decisions under the entry`, async () => {
    const { cp } = await walk(cpOf(base()), req => (hearing(req) ? { items: [decision(2, req.seat === 'sol62' ? 'REFUSED' : 'UPHELD')] } : { appeals: [of(2)] }));
    const d = cp.bad_testimony_dashboard;
    assert.deepEqual([d.phase2_ledger.length, d.phase2_entered_conceded.length, d.appeal.struck_entries], [2, 1, []]);
    const page = formatDashboardPartABlock(d, 'judge');
    for (const part of [`ITS SIDE APPEALED THIS ENTRY. GROUND: RULE NOT MET. WORDS COPIED: [${me}1] "${LINE}"`, 'SOL 6.2: REFUSED. The two rows', 'EMBER 1.1: UPHELD. The two rows', `ITS SIDE HAD ANSWERED THE ENTRY IN [${me}3].`, 'The appeal was refused. Weigh the entry from the rounds and its layers.']) assert.ok(page.includes(part), `${part}\n${page}`);
  });

  test(`P228-10 ${side}: a faulty appeal goes back once and the rest is heard; NO APPEAL and no reply end it`, async () => {
    const back = await walk(cpOf(base()), req => (hearing(req) ? { items: [decision(/ENTRY 1 /.test(req.messages.at(-1).content) ? 1 : 2, 'REFUSED')] } : /AGAIN/.test(req.stage) ? { appeals: [of(2, 'nonsense')] } : { appeals: [of(1), of(2, 'nonsense')] }));
    const s = back.cp.bad_testimony_dashboard.appeal.sides[side];
    assert.deepEqual([s.appeals.map((a: any) => [a.entry, a.outcome]), s.not_heard.length, back.calls.filter(c => /_AGAIN$/.test(c.stage)).length], [[[1, 'REFUSED']], 1, 1]);
    const no = await walk(cpOf(base()), () => 'NO APPEAL');
    assert.deepEqual([no.calls.length, no.cp.bad_testimony_dashboard.phase2_ledger.length, no.cp.bad_testimony_dashboard.appeal.sides[side].no_appeal], [1, 2, true]);
    for (const bad of [new Error('down'), '', 'cut']) {
      const dead = await walk(cpOf(base()), () => bad);
      assert.deepEqual([dead.calls.length, dead.cp.stage_cursor, dead.cp.bad_testimony_dashboard.phase2_ledger.length], [2, 'PANEL_BUILD', 2]);
    }
    const lost = await walk(cpOf(base()), req => (hearing(req) ? { items: [decision(1, 'UPHELD')] } : /AGAIN/.test(req.stage) ? new Error('down') : { appeals: [of(1), of(2, 'nonsense')] }));
    assert.deepEqual(lost.cp.bad_testimony_dashboard.appeal.sides[side].appeals.map((a: any) => [a.entry, a.outcome]), [[1, 'UPHELD']], 'the good one is heard');
  });

  test(`P228-11 ${side}: a hearer that fails twice gives its place to a spare of another maker; a decision without layers does not; none left is NOT CHECKED`, async () => {
    const spare = await walk(cpOf(base()), req => (!hearing(req) ? { appeals: [of(2)] } : req.seat === 'sol62' ? new Error('down') : { items: [decision(2, 'UPHELD')] }));
    const a = spare.cp.bad_testimony_dashboard.appeal.sides[side].appeals[0];
    assert.deepEqual([a.outcome, a.hearings.map((h: any) => h.seat), spare.calls.filter(c => c.stage === 'TESTIMONY_APPEAL_HEARING' && c.seat === 'sol62').length, a.places], ['UPHELD', ['helium', 'ember11'], 2, undefined]);
    const bare = await walk(cpOf(base()), req => (!hearing(req) ? { appeals: [of(2)] } : { items: [decision(2, 'UPHELD', req.seat === 'sol62' ? { layers: null } : {})] }));
    const b = bare.cp.bad_testimony_dashboard.appeal.sides[side].appeals[0];
    assert.deepEqual([b.outcome, b.hearings.map((h: any) => [h.seat, Boolean(h.items)]), bare.calls.filter(c => /HEARING_AGAIN/.test(c.stage)).length], ['REFUSED', [['sol62', false], ['ember11', true]], 1]);
    const none = await walk(cpOf(base()), req => (!hearing(req) ? { appeals: [of(2)] } : new Error('down')));
    const n = none.cp.bad_testimony_dashboard;
    assert.deepEqual([n.appeal.sides[side].appeals[0].outcome, n.phase2_ledger.length, none.cp.stage_cursor], ['NOT CHECKED', 2, 'PANEL_BUILD']);
    assert.match(formatDashboardPartABlock(n, 'judge'), /THE APPEAL WAS NOT CHECKED: .*The entry stands\./);
    const mended = await walk(cpOf(base()), req => (!hearing(req) ? { appeals: [of(2)] } : /AGAIN/.test(req.stage) ? { items: [{ num: 2, statement: 'They lead there.' }] } : { items: [decision(2, 'UPHELD', { statement: '' })] }));
    assert.equal(mended.cp.bad_testimony_dashboard.appeal.sides[side].appeals[0].outcome, 'UPHELD');
  });

  test(`P228-12 ${side}: no debater, judge or reader of the entry hears it`, () => {
    const cp = cpOf({ ...base(), config: { adminModel: 'helium-2', backupModel: 'luna' } });
    assert.deepEqual(hearersOf(cp).map(m => m.seat), ['sol62', 'ember11', 'ergo']);
    cp.seats[side === 'DEFENDER' ? 'defender' : 'challenger'].api_model = 'openai/gpt-6.2-sol';
    assert.deepEqual(hearersOf(cp).map(m => m.seat), ['ember11', 'ergo']);
  });

  test(`P228-13 ${side}: the runner runs the stage by its name; an error in it leaves every entry as it stood, with a warning`, async () => {
    const cp = { ...cpOf(base()), stage_cursor: 'TESTIMONY_APPEAL', completed_stages: [], stage_timings: [] };
    const seen: string[] = [];
    const transports: any = { db: { readVersesByRefs: async () => [], saveCheckpoint: async () => undefined, writeCheckpoint: async () => undefined }, llm: { call: async (req: any) => { seen.push(req.stage); return { text: 'NO APPEAL', finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 }; } } };
    const out: any = await stepDebate(cp, transports);
    assert.deepEqual([seen, out.bad_testimony_dashboard.appeal.sides[side].no_appeal], [[`TESTIMONY_APPEAL_${side}`], true]);
    const broken: any = await stageTestimonyAppeal({ ...cp, rounds: null } as any, transports);
    const d = broken.bad_testimony_dashboard;
    assert.deepEqual([broken.stage_cursor, d.phase2_ledger, d.phase2_entered_conceded, d.warnings.length], ['PANEL_BUILD', cp.bad_testimony_dashboard.phase2_ledger, cp.bad_testimony_dashboard.phase2_entered_conceded, 1]);
    assert.match(d.warnings[0], /^THE APPEAL WAS NOT FINISHED, EVERY ENTRY STANDS: /);
    assert.equal(withAppealNext(broken), broken, 'it is not held a second time');
  });

  test(`P228-14 ${side}: WALL-19869 B repairs -- single entry per appeal, link-prefixed entry number, and 4-word/whole-line minimum`, async () => {
    // 1. Multiple entry numbers (incl. ; / or / + / space after keyword, DEF-APPEAL-1) trigger FAULT.oneEntry and go back once.
    for (const multi of [
      '4 and 5', '1, 2', '1-2', `${L}1, entries 1 and 2`, 'entry 1 and entry 2', 'entries 1, 2, and 3',
      'entries 1 or 2', 'entry 1; 2', 'entries 1 + 2', 'entries 1 2', `${L}1, entries 1 or 2`, `${L}1, entry 1; 2`,
    ]) {
      const r = read({ appeals: [{ ...of(1), entry: multi }] });
      const sent = faultsToSend(r);
      assert.equal(sent.length, 1, multi);
      assert.match(sent[0], /Name one entry per appeal, not more than one\./, multi);
      assert.doesNotMatch(sent[0], /appealed more than once/, multi);
    }
    // Two separate multi-entry appeals get distinct #0 / #1 keys (never collide as FAULT.twice).
    const twoMulti = read({ appeals: [{ ...of(1), entry: '1 and 2' }, { ...of(3), entry: '3 and 4' }] });
    assert.equal(faultsToSend(twoMulti).length, 2);
    assert.ok(faultsToSend(twoMulti).every(s => /Name one entry per appeal/.test(s) && !/appealed more than once/.test(s)));

    // 2. Link-prefixed single entry ("C1, entry 4", "D3 - Entry #4", "entry 4, C1", "entry 4 and C1") resolves to entry 4, not 1 or 3.
    for (const prefixed of [`${L}1, entry 4`, `${L}3 - Entry #4`, `entry 4, ${L}1`, `entry 4 and ${L}1`]) {
      const r = read({ appeals: [{ ...of(4), entry: prefixed }] });
      assert.deepEqual(faultsToSend(r), [], prefixed);
      assert.equal(r.items[0].appeal?.entry, 4, prefixed);
    }
    // Bare link ID ("C1" / "D3") and negative string ("-1", DEF-APPEAL-1) trigger FAULT.none rather than resolving to entry 1 or 3.
    for (const badSingle of [`${L}1`, `${L}3`, '-1', 'entry -1']) {
      const sent = faultsToSend(read({ appeals: [{ ...of(1), entry: badSingle }] }));
      assert.equal(sent.length, 1, badSingle);
      assert.match(sent[0], /No entry with this number/, badSingle);
    }
    // Two bare link tags ("C1" and "C2") keep distinct #0/#1 keys and both report FAULT.none (never collide on "NaN" -> FAULT.twice, DEF-APPEAL-2).
    const twoBare = read({ appeals: [{ ...of(1), entry: `${L}1` }, { ...of(2), entry: `${L}2` }] });
    assert.equal(faultsToSend(twoBare).length, 2);
    assert.ok(faultsToSend(twoBare).every(s => /No entry with this number/.test(s) && !/appealed more than once/.test(s)));

    // 3. Copied words: < 4 contiguous words in every piece (incl. 1-word or 2-word fragments joined by "...", WALL-20005) -> FAULT.short without stacking FAULT.copied.
    for (const tiny of ['the', 'the servant', 'the servant ate', 'And ... eat', 'the ... ate ... at ... well', 'And they ... will not']) {
      const sent = faultsToSend(read({ appeals: [of(1, 'RULE NOT MET', tiny)] }));
      assert.equal(sent.length, 1, tiny);
      assert.match(sent[0], /These words are too short; copy at least four words, or the whole line where shorter:/, tiny);
      assert.doesNotMatch(sent[0], /It copies no words\./, tiny);
    }
    // Short quote that IS the whole line ("Nothing on it." in me2; "The end." in other4 for NOT MY WORDS) is accepted.
    assert.deepEqual(faultsToSend(read({ appeals: [of(1, 'RULE NOT MET', 'Nothing on it.', `${me}2`)] })), []);
    assert.deepEqual(faultsToSend(read({ appeals: [of(1, 'NOT MY WORDS', 'The end.', `${other}4`)] })), []);
    // Ellipsis quote with at least one contiguous >= 4-word piece ("And they did eat ... well") is accepted.
    assert.deepEqual(faultsToSend(read({ appeals: [of(1, 'RULE NOT MET', 'And they did eat ... well', `${me}1`)] })), []);

    // 4. WALL-20005 multi-entry return slots + not_heard overflow:
    // (a) 0 good + "1 and 4" -> second sends 2 -> both heard, not_heard = [].
    const multiZeroGood = read({ appeals: [{ ...of(1), entry: '1 and 4' }] });
    const multiZeroHeard = appealsHeard(multiZeroGood, read({ appeals: [of(1), of(4)] }));
    assert.deepEqual(multiZeroHeard.appeals.map(a => a.entry), [1, 4]);
    assert.deepEqual(multiZeroHeard.not_heard, []);
    // (b) 2 good + "3 and 4" -> second sends 3 and 4 -> entry 3 heard (3rd slot), entry 4 recorded in not_heard.
    const multiTwoGood = read({ appeals: [of(1), of(2), { ...of(3), entry: '3 and 4' }] });
    const multiTwoHeard = appealsHeard(multiTwoGood, read({ appeals: [of(3), of(4)] }));
    assert.deepEqual(multiTwoHeard.appeals.map(a => a.entry), [1, 2, 3]);
    assert.equal(multiTwoHeard.not_heard.length, 1);
    assert.match(multiTwoHeard.not_heard[0], /^ENTRY 4: no appeal place was left \(at most 3 entries may be appealed\)\.$/);
    // (c) Non-multi-entry fault keeps places = faulty.length and records overflow in not_heard.
    const singleFault = read({ appeals: [of(1), of(2, 'NONSENSE')] });
    const singleFaultHeard = appealsHeard(singleFault, read({ appeals: [of(2), of(4)] }));
    assert.deepEqual(singleFaultHeard.appeals.map(a => a.entry), [1, 2]);
    assert.equal(singleFaultHeard.not_heard.length, 1);
    assert.match(singleFaultHeard.not_heard[0], /^ENTRY 4: no appeal place was left\.$/);
    // (d) Multi-entry fault with no second reply keeps the original FAULT.oneEntry in not_heard.
    const multiNoReply = appealsHeard(multiZeroGood, null);
    assert.deepEqual(multiNoReply.appeals, []);
    assert.equal(multiNoReply.not_heard.length, 1);
    assert.match(multiNoReply.not_heard[0], /Name one entry per appeal, not more than one\./);

    // Keystone line with short quote keeps FAULT.short rather than replacing with FAULT.line.
    const stKs = state([], keystone(7));
    const ksShort = faultsToSend(read({ appeals: [{ entry: 'KEYSTONE', lines: [{ line: 'line 7', ground: 'RULE NOT MET', copied: [{ round: `${me}3`, words: 'against my keystone' }] }] }] }, stKs));
    assert.equal(ksShort.length, 1);
    assert.match(ksShort[0], /These words are too short/);
    assert.doesNotMatch(ksShort[0], /has no ground or no copied words/);

    // End-to-end send-back once for "1 and 2" -> side resubmits single entry 2 -> upheld cleanly.
    const res = await walk(cpOf(base()), req => (
      hearing(req)
        ? { items: [decision(2, 'UPHELD')] }
        : /AGAIN/.test(req.stage)
          ? { appeals: [{ ...of(2), entry: `${L}1, entry 2` }] }
          : { appeals: [{ ...of(2), entry: '1 and 2' }] }
    ));
    assert.equal(res.calls.filter(c => /_AGAIN$/.test(c.stage)).length, 1);
    assert.equal(res.cp.bad_testimony_dashboard.appeal.sides[side].appeals[0].entry, 2);
    assert.equal(res.cp.bad_testimony_dashboard.appeal.sides[side].appeals[0].outcome, 'UPHELD');

    // Symmetric hearer reply num parsing accepts "C1, entry 2" and rejects multi-number "1 and 2" when multiple items are asked.
    const hOk = readHearerReply(JSON.stringify({ items: [decision(2, 'UPHELD', { num: `${L}1, entry 2` })] }), { nums: [2], keystone: false });
    assert.equal(hOk.items?.[0].num, 2);
    const hMulti = readHearerReply(JSON.stringify({ items: [decision(1, 'UPHELD', { num: 'lines 1 and 2' })] }), { nums: [1, 2], keystone: false });
    assert.equal(hMulti.items, undefined);
  });
}
