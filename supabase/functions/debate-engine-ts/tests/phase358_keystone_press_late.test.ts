/** A press on a keystone without footing that comes to "STANDS" after the second call is asked for once at the end of the judge's answers (Wall 21949 A). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lateKeystonePressDefects } from '../core/keystone_press_late.ts';
import { stagePanelOversightAnswers, stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';

type Any = any;
type Side = 'DEFENDER' | 'CHALLENGER';
const BOOK: Record<string, string> = {
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Acts 2:30': 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
  'Hebrews 7:14': 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
};
const A = 'The line through her gives his flesh of the seed of David.';
const layers = (l4 = 'The rows as quoted carry this grade.'): Any => ({
  l1: `Romans 1:3 "${BOOK['Romans 1:3']}"`, l2: 'sperma (G4690), seed', l3: `Acts 2:30 "${BOOK['Acts 2:30']}"`,
  links: { l1: 'Romans 1:3 names the seed.', l2: 'G4690 is the word behind seed.', l3: 'Acts 2:30 names the loins.' }, l4, statement: 'The quoted rows carry this grade.',
});
const NAMES = ['KEYSTONE_PRESS_DEFENDER_ENABLED', 'KEYSTONE_PRESS_CHALLENGER_ENABLED', 'KEYSTONE_PRESS_LATE_DEFENDER_ENABLED', 'KEYSTONE_PRESS_LATE_CHALLENGER_ENABLED'];
async function settings<T>(values: string[], run: () => Promise<T> | T): Promise<T> {
  const before = NAMES.map(n => process.env[n]);
  NAMES.forEach((n, i) => { process.env[n] = values[i]; });
  try { return await run(); } finally { NAMES.forEach((n, i) => { if (before[i] === undefined) delete process.env[n]; else process.env[n] = before[i]; }); }
}
const ON = ['true', 'true', 'true', 'true'];
const other = (s: Side): Side => (s === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER');
const ref = (s: Side): string => (s === 'DEFENDER' ? 'D4' : 'C5');

interface Case { corrected?: string; footed?: boolean; asked?: boolean; reply?: Any; settings?: string[]; otherSide?: boolean; second?: boolean }

/** One judge broke P1 on the keystone of `side`; Final Oversight vetoed it; `corrected` is what the judge answers. */
async function play(side: Side, o: Case = {}) {
  const broken = `${side}_LINK_BROKEN`;
  const col = (id: string, s: Side, grade: string): Any => ({ id, def_link: s === 'DEFENDER' ? 'D4' : null, chal_link: s === 'CHALLENGER' ? 'C5' : null, verse: 'Hebrews 7:14', grade, reason: 'the reason of the press', layers: layers(), ...(grade === broken ? { pressed_verse: 'Hebrews 7:14', quoted_answer: A, why_not_fit: 'the line is taken back' } : {}) });
  const key = (s: Side, none: boolean): Any => ({ id: ref(s), side: s, status: 'STANDS', reason: 'r', layers: layers(), is_keystone: true, keystone_lines: [{ line: 'Hebrews 7:14', words: `[${s === 'DEFENDER' ? 'CR3' : 'DR3'}] "${A}"`, footing: none ? null : { l1: 'Hebrews 7:14', l2: 'G4690', l3: 'Acts 2:30' } }] });
  const ledger: Any = { links: [key(side, !o.footed), key(other(side), false)], answer_checks: [], collisions: [col('P1', side, broken), col('P2', other(side), 'STANDS')], result_statement: 'The result, in my words.' };
  const pages: string[] = [], stages: string[] = [];
  const llm = { call: async (req: Any) => {
    pages.push(req.messages.at(-1).content); stages.push(req.stage);
    if (pages.length === 1) return { usage: {}, cost_usd: 0, text: JSON.stringify({ oversight_answers: [o.corrected === 'KEPT' ? { item_id: 'P1', answer: 'KEPT', words: 'The line is taken back, so the break stays.', layers: layers() } : { item_id: 'P1', answer: 'CORRECTED', grade: o.corrected ?? 'STANDS', words: o.corrected ? 'OPEN: (a) the line is taken back.' : 'It stands.', layers: layers() }], result_statement: 'The result after the finding.' }) };
    if (o.reply === 'fails') throw new Error('Upstream 502');
    return { usage: {}, cost_usd: 0.01, text: typeof o.reply === 'string' ? o.reply : JSON.stringify(o.reply ?? { links: [], answer_checks: [], collisions: [{ ...col('P1', side, broken), why_not_fit: 'the line it rests on is taken back' }] }) };
  } };
  const db = { readVersesByRefs: async () => Object.entries(BOOK).map(([r, text]) => { const [, book, chapter, verse] = r.match(/^(.*) (\d+):(\d+)$/)!; return { book, chapter: Number(chapter), verse: Number(verse), text }; }) };
  const judge = (seat: string): Any => ({ seat, fam: 'openai', api_model: 'm', role: 'panel', raw_text: `the sheet of ${seat}`, removed: false, verdict_ledger: structuredClone(ledger), conversation_messages: [{ role: 'system', content: 's' }] });
  let cp: Any = {
    run_token: 'ODV1-p358', topic: 'a topic', stage_cursor: 'PANEL_OVERSIGHT_ANSWERS',
    rounds: Object.fromEntries(['CR1', 'CR2', 'CR3', 'CR4', 'DR1', 'DR2', 'DR3', 'DR4'].map(r => [r, A])),
    canonical_checklist: { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [{ id: 'P1', target_side: side, def_link: side === 'DEFENDER' ? 'D4' : null, chal_link: side === 'CHALLENGER' ? 'C5' : null, verse: 'Hebrews 7:14' }] },
    bad_testimony_dashboard: { config: {}, phase2_judge_violations: { terra: [] }, phase2_oversight_pending_findings: { terra: [{ seat: 'terra', item_id: 'P1', kind: 'collision', current_grade: broken, verdict: 'VETO', reason: 'the finding', layers: layers() }] } },
    request: { bad_testimony_dashboard: { enabled: true, violationStatementsEnabled: true } },
    seats: { judges: [{ seat: 'terra', fam: 'openai', api_model: 'm' }], alternates: [] },
    panel_judgments: [judge('terra'), judge('other')], call_costs: [], flags: { enableFactualAppeal: false },
    enforcer_log: o.asked ? [{ seat: 'terra', rule: 'STEP2-VALIDATE', cure_status: 'RETRY_PENDING', cure_reason: `P1:KEYSTONE ${ref(side)}: x, and COLLISION P1, a press on this keystone that holds that verse, is graded "STANDS".` }] : [],
  };
  return settings(o.settings ?? ON, async () => {
    let steps = 0;
    while (cp.stage_cursor === 'PANEL_OVERSIGHT_ANSWERS' && steps < 6) { cp = await stagePanelOversightAnswers(cp, { llm, db } as Any); steps++; }
    const j = cp.panel_judgments[0];
    return { steps, pages, stages, cp, j, grade: (id: string): string => j.verdict_ledger.collisions.find((c: Any) => c.id === id).grade, log: cp.enforcer_log.filter((e: Any) => e.rule === 'KEYSTONE-PRESS-LATE') };
  });
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`KL-1 ${side}: a break taken back to STANDS on a keystone without footing is asked for once, in the agreed words, and its answer is the judge's own`, async () => {
    const r = await play(side);
    assert.deepEqual([r.steps, r.pages.length], [2, 2]);
    assert.ok(r.pages[1].includes(`KEYSTONE ${ref(side)} of the ${side === 'DEFENDER' ? 'Defender' : 'Challenger'}: at Hebrews 7:14 the keystone statement reads NO FOOTING, and COLLISION P1, a press on this keystone that holds that verse, is graded "STANDS".`));
    assert.doesNotMatch(r.pages[1], /P2|OVERSIGHT VERDICT/);
    assert.equal(r.grade('P1'), `${side}_LINK_BROKEN`, 'the break given again after the veto stands as the grade of the judge');
    assert.equal(r.grade('P2'), 'STANDS');
    assert.equal(r.cp.stage_cursor, 'SCORE_PANEL');
    assert.equal(r.j.step2_pending_defects, null);
    assert.deepEqual(r.log.map((e: Any) => [e.item, e.cure_status, e.cure_reason]), [['P1', 'REPLIED', `P1: STANDS -> ${side}_LINK_BROKEN`]]);
    assert.equal(r.j.conversation_messages.at(-2).content, r.pages[1]);
    assert.match(r.j.raw_text, /- P1: CORRECTED -> STANDS/, 'the answers to Final Oversight stay printed');
  });
  test(`KL-2 ${side}: nothing is asked where the break is kept, the press is left undecided, the statement has footing, or the press was asked for before`, async () => {
    for (const o of [{ corrected: 'KEPT' }, { corrected: 'UNDERDETERMINED' }, { footed: true }, { asked: true }] as Case[]) {
      const r = await play(side, o);
      assert.deepEqual([r.pages.length, r.log.length, r.cp.stage_cursor], [1, 0, 'SCORE_PANEL'], JSON.stringify(o));
    }
  });
  test(`KL-3 ${side}: each seat has its own setting, and it asks nothing where the first question is off`, async () => {
    const late = side === 'DEFENDER' ? ['true', ''] : ['', 'true'], not = side === 'DEFENDER' ? ['', 'true'] : ['true', ''];
    assert.equal((await play(side, { settings: ['true', 'true', ...late] })).pages.length, 2);
    assert.equal((await play(side, { settings: ['true', 'true', ...not] })).pages.length, 1);
    assert.equal((await play(side, { settings: ['', '', 'true', 'true'] })).pages.length, 1);
  });
  test(`KL-4 ${side}: a failed call or a reply that cannot be read leaves the sheet, removes no judge and charges nothing`, async () => {
    for (const reply of ['fails', 'no sheet at all']) {
      const r = await play(side, { reply });
      assert.deepEqual([r.steps, r.grade('P1'), r.j.removed, r.cp.stage_cursor], [2, 'STANDS', false, 'SCORE_PANEL'], reply);
      assert.equal(r.cp.bad_testimony_dashboard.phase2_judge_violations.terra.length, 0);
    }
  });
  test(`KL-5 ${side}: the answer may keep STANDS, and changes only the press and the keystone it names`, async () => {
    const r = await play(side, { reply: { links: [], answer_checks: [], collisions: [{ id: 'P1', grade: 'STANDS', verse: 'Hebrews 7:14', reason: 'the keystone agrees with it', layers: layers() }, { id: 'P2', grade: 'UNDERDETERMINED', verse: 'Hebrews 7:14', reason: 'OPEN: (a) x', layers: layers() }] } });
    assert.deepEqual([r.grade('P1'), r.grade('P2'), r.steps], ['STANDS', 'STANDS', 2]);
  });
}

test('KL-6 the question is read for the judge that was asked, not for another, and for that press alone', () => settings(ON, () => {
  const links: Any = [{ id: 'D4', side: 'DEFENDER', keystone_lines: [{ line: 'Hebrews 7:14', words: 'NONE', footing: null }] }];
  const presses = ['P1', 'P12'].map(id => ({ id, side: 'DEFENDER', link: 'D4', verses: ['Hebrews 7:14'], grade: 'STANDS' }));
  const ids = (log: Any[]): string[] => lateKeystonePressDefects('terra', links, presses, log).map(d => d.item_id);
  const row = (seat: string, id: string): Any => ({ seat, cure_status: 'RETRY_PENDING', cure_reason: `COLLISION ${id}, a press on this keystone that holds that verse` });
  assert.deepEqual(ids([]), ['P1', 'P12']);
  assert.deepEqual(ids([row('sol', 'P1')]), ['P1', 'P12']);
  assert.deepEqual(ids([row('terra', 'P1')]), ['P12']);
  assert.deepEqual(ids([row('terra', 'P12')]), ['P1']);
}));

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`KL-7 ${side}: a break given up at the Reconsideration, with no finding of Final Oversight, is asked for too, that judge alone`, async () => {
    const seat = (name: string, grade: string, footed: boolean): Any => {
      const col: Any = { id: 'P1', def_link: side === 'DEFENDER' ? 'D4' : null, chal_link: side === 'CHALLENGER' ? 'C5' : null, verse: 'Hebrews 7:14', grade, reason: 'its own reason', layers: layers() };
      return { seat: name, fam: 'openai', api_model: `${name}-model`, role: 'panel', raw_text: '', removed: false, verdict_ledger: { links: [{ id: ref(side), side, status: 'STANDS', layers: layers(), is_keystone: true, keystone_lines: [{ line: 'Hebrews 7:14', words: A, footing: footed ? { l1: 'Hebrews 7:14', l2: 'G4690', l3: 'Acts 2:30' } : null }] }], answer_checks: [], collisions: [col], concede_answers: [] } };
    };
    const run = (values: string[], next: string): Promise<Any> => settings(values, () => stageSendbackRereadGate({
      run_token: 'ODV1-p358', topic: 'a topic', stage_cursor: 'SENDBACK_REREAD_GATE', wave_bj_phase: 'RECON_DONE',
      rounds: Object.fromEntries(['CR1', 'CR2', 'CR3', 'CR4', 'DR1', 'DR2', 'DR3', 'DR4'].map(r => [r, ''])),
      canonical_checklist: { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [{ id: 'P1', target_side: side, def_link: side === 'DEFENDER' ? 'D4' : null, chal_link: side === 'CHALLENGER' ? 'C5' : null, verse: 'Hebrews 7:14' }] },
      central_enforcer_ref: { items: [{ id: 'P1', kind: 'collision', grade: next, layers: layers(), reason: 'the reason of the Enforcer' }] },
      wave_bj_recon_replies: { one: [{ item_id: 'P1', action: 'ACCEPT', new_grade: next, layers: layers(), reason: 'the rows agree' }] },
      wave_bj_blind_majority_disagreed: [], bad_testimony_dashboard: { config: {} },
      seats: { enforcer: { seat: 'sol62', fam: 'openai', api_model: 'm' }, enforcer2: { seat: 'ember', fam: 'meta', api_model: 'n' } },
      panel_judgments: [seat('one', `${side}_LINK_BROKEN`, false), seat('two', 'STANDS', true)], call_costs: [], enforcer_log: [], flags: { enableFactualAppeal: false },
    } as Any, { llm: { call: async () => ({ text: '{"decisions":[]}', usage: {}, cost_usd: 0 }) } } as Any) as Any);
    const cp = await run(ON, 'STANDS');
    assert.equal(cp.panel_judgments[0].verdict_ledger.collisions[0].grade, 'STANDS');
    assert.deepEqual([cp.stage_cursor, ...cp.panel_judgments.map((j: Any) => (j.step2_pending_defects || []).map((d: Any) => d.item_id).join())], ['PANEL_OVERSIGHT_ANSWERS', 'P1', '']);
    assert.equal((await run(ON, 'UNDERDETERMINED')).stage_cursor, 'SCORE_PANEL');
    assert.equal((await run(['true', 'true', '', ''], 'STANDS')).stage_cursor, 'SCORE_PANEL');
  });
}
