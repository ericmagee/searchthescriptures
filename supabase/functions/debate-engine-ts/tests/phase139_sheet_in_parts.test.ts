/**
 * Judge sheet in parts (words W1 draft 5, git 97ba24680, section 6: the thirteen wrong answers, both sides).
 * Switch `JUDGE_SHEET_IN_PARTS_ENABLED`, default OFF. No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  joinSheetParts,
  judgeSheetInPartsEnabled,
  sheetInPartsForModel,
  planSheetParts,
  startSheetParts,
  takeSheetPartReply,
  ungradedOfPart,
  type SheetPartsState,
} from '../core/sheet_parts.ts';
import {
  deriveSeatOutcome,
  parseJudgeLedgerJson,
  renderLedgerMarkdown,
  type CanonicalChecklist,
} from '../core/verdict_ledger.ts';
import {
  stageAltCure,
  stagePanelCuring,
  stagePanelJudgingCall2,
  stagePanelLayersSecondJudging,
  stagePanelUnfinishedSheet,
} from '../orchestrator/stages_panel.ts';
import {
  buildPhase2JudgeCall2UserPrompt,
  buildSheetPartUserPrompt,
  buildVerdictLedgerRetryUserPrompt,
} from '../prompts/panel_prompts.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, OrchestratorTransports } from '../orchestrator/types.ts';

// These tests hold the rule on a break at a "MEETS" as it is without the builds on a break by meaning; phase315 and phase316 test those.
for (const n of ['BREAK_BY_MEANING_DEFENDER_ENABLED', 'BREAK_BY_MEANING_CHALLENGER_ENABLED']) delete process.env[n];

// The older weigh first setting never runs beside the rows of the newest answers (phase291), so a test of the older one turns the newer off.
const NO_WEIGHED = { WEIGH_FIRST_ROWS_DEFENDER_ENABLED: 'false', WEIGH_FIRST_ROWS_CHALLENGER_ENABLED: 'false' };

const KJV: Record<string, string> = {
  'Romans|1|3':
    'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Acts|2|30':
    'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
  'Matthew|1|18':
    'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  'Matthew|1|20':
    'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
  'Luke|1|34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
};
const q = (ref: string): string => {
  const [, b, c, v] = ref.match(/^(\w+) (\d+):(\d+)$/)!;
  return `${ref} "${KJV[`${b}|${c}|${v}`]}"`;
};
const layers = (a = 'Romans 1:3', b = 'Acts 2:30') => ({
  l1: q(a),
  l2: 'the word seed is sperma (G4690)',
  l3: q(b),
  links: { l1: 'States the seed of David according to the flesh.', l3: 'States the fruit of his loins.' },
  l4: 'The quoted rows carry the ruling.',
});
const DV = 'Matthew 1:18';
const CV = 'Romans 1:3';
const lk = (id: string) => ({ id, claim: `Claim ${id}.`, is_keystone: /K$/.test(id) });
/** 5 Defender links with 9 checks, 6 Challenger links with 20 (C2 alone has 16), 3 collisions. */
const CHECKLIST = {
  defender_links: ['D1', 'D2', 'D3', 'D4', 'DK'].map(lk),
  challenger_links: ['C1', 'C2', 'C3', 'C4', 'C5', 'CK'].map(lk),
  pressed_verses: [
    ...['D1', 'D2', 'D2', 'D3', 'D4', 'DK', 'DK', 'D1', 'UNLINKED_D'].map((t, i) => ({
      id: `V${i + 1}`, side: 'DEFENDER', verse: DV, target_link: t,
    })),
    ...['C1', ...Array(16).fill('C2'), 'C3', 'CK', 'UNLINKED_C'].map((t, i) => ({
      id: `V${i + 10}`, side: 'CHALLENGER', verse: CV, target_link: t,
    })),
  ],
  collisions: [
    { id: 'P1', def_link: 'D1', chal_link: 'C1', verse: DV, target_side: 'DEFENDER' },
    { id: 'P2', def_link: 'D2', chal_link: 'CK', verse: CV, target_side: 'CHALLENGER' },
    { id: 'P3', def_link: 'DK', chal_link: 'C3', verse: DV, target_side: 'DEFENDER' },
  ],
} as unknown as CanonicalChecklist;
const ROUNDS = {
  cr1: `D1. ${q('Romans 1:3')} ${q('Acts 2:30')} ${q('Matthew 1:20')}`, dr1: `C1. ${q('Matthew 1:18')} ${q('Luke 1:34')}`,
  cr2: q('Romans 1:3'), dr2: q('Matthew 1:18'), cr3: q('Acts 2:30'), dr3: q('Luke 1:34'),
  cr4: q('Romans 1:3'), dr4: q('Matthew 1:18'),
};
const ALL = [
  ...CHECKLIST.defender_links.map(l => l.id), ...CHECKLIST.challenger_links.map(l => l.id),
  ...CHECKLIST.pressed_verses.map(v => v.id), ...CHECKLIST.collisions.map(c => c.id),
];

const sideOf = (id: string) =>
  id[0] === 'D' ? 'DEFENDER' : id[0] === 'C' ? 'CHALLENGER' : (CHECKLIST.pressed_verses.find(v => v.id === id)?.side as string);
const entry = (id: string, grade?: string, extra: object = {}): any => {
  if (/^[DC]/.test(id)) return { id, side: sideOf(id), status: grade ?? 'STANDS', layers: layers(), ...extra };
  if (id[0] === 'V') {
    return {
      id, side: sideOf(id), verse: sideOf(id) === 'DEFENDER' ? DV : CV, grade: grade ?? 'MEETS',
      layers: layers(sideOf(id) === 'DEFENDER' ? DV : CV, 'Acts 2:30'), ...extra,
    };
  }
  const c = CHECKLIST.collisions.find(x => x.id === id)!;
  return {
    id, target_side: c.target_side, def_link: c.def_link, chal_link: c.chal_link, verse: c.verse,
    grade: grade ?? 'STANDS', reason: 'The rows do not exclude the link.', layers: layers(c.verse, 'Acts 2:30'), ...extra,
  };
};
const reply = (ids: string[], more: object = {}, over: Record<string, any> = {}): string =>
  JSON.stringify({
    links: ids.filter(i => /^[DC]/.test(i)).map(i => over[i] ?? entry(i)),
    answer_checks: ids.filter(i => i[0] === 'V').map(i => over[i] ?? entry(i)),
    collisions: ids.filter(i => i[0] === 'P').map(i => over[i] ?? entry(i)),
    ...more,
  });
const plan = (first = false) => planSheetParts(CHECKLIST, first).map(p => p.items.map(i => i.id));
const start = (first = false) => startSheetParts(CHECKLIST, first)!;
const take = (st: SheetPartsState, raw: string) =>
  takeSheetPartReply(st, raw, st.ask === 'SHORT' ? ungradedOfPart(st) : st.parts[st.index].items, CHECKLIST, ROUNDS);
/** The state at the last part, every earlier part whole. */
const atLast = (over: Record<string, any> = {}): SheetPartsState => {
  let st = start();
  while (st.index < st.parts.length - 1) {
    st = take(st, reply(st.parts[st.index].items.map(i => i.id), {}, over));
    st = { ...st, index: st.index + 1 };
  }
  return st;
};
const gradeOf = (st: SheetPartsState, id: string) => st.entries[id]?.status ?? st.entries[id]?.grade;

async function withEnv(vars: Record<string, string>, fn: () => Promise<void> | void) {
  const prev = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try {
    await fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}
// No model named: every judge gives its sheet in parts.
const ON = { UNFINISHED_SHEET_NOT_COUNTED_ENABLED: 'true', STANDS_GROUNDS_DEFENDER_ENABLED: '', STANDS_GROUNDS_CHALLENGER_ENABLED: '', JUDGE_SHEET_IN_PARTS_ENABLED: 'true', JUDGE_SHEET_IN_PARTS_MODELS: '', JUDGE_GOES_ON_WITH_PARTS_ENABLED: 'false' };

// --- the cut -----------------------------------------------------------------------------------

test('SP-1: the switch is OFF by default and only a plain yes turns it on', () => {
  assert.equal(judgeSheetInPartsEnabled({}), false);
  for (const v of ['', '0', 'false', 'off', 'maybe']) assert.equal(judgeSheetInPartsEnabled({ JUDGE_SHEET_IN_PARTS_ENABLED: v }), false);
  assert.equal(judgeSheetInPartsEnabled({ JUDGE_SHEET_IN_PARTS_ENABLED: 'true' }), true);
});

test('SP-2: every item stands in one part, once; one side a part; one to four links; at most fifteen items', () => {
  for (const first of [false, true]) {
    const parts = planSheetParts(CHECKLIST, first);
    assert.deepEqual(parts.flatMap(p => p.items.map(i => i.id)).sort(), [...ALL].sort());
    for (const p of parts.filter(x => x.kind === 'links')) {
      const links = p.items.filter(i => i.kind === 'link');
      assert.equal(new Set(p.items.map(i => i.side)).size, 1);
      assert.ok(links.length <= 4);
      if (p.items.length > 15) assert.equal(links.length, 1, 'only a link that has more is over fifteen');
      for (const v of CHECKLIST.pressed_verses) {
        if (links.some(l => l.id === v.target_link)) assert.ok(p.items.some(i => i.id === v.id), `${v.id} with ${v.target_link}`);
      }
    }
    const cols = parts.map(p => p.kind === 'collisions');
    assert.equal(cols.indexOf(true), first ? 0 : parts.length - 1);
  }
  // The Challenger has more parts here, so it begins, and the sides take turns.
  assert.deepEqual(
    planSheetParts(CHECKLIST, false).filter(p => p.kind === 'links').map(p => p.items[0].side![0]),
    ['C', 'D', 'C', 'D', 'C'],
  );
});

test('SP-3: equal sides begin with the Defender; sixteen collisions make two parts; fewer than two parts is the live form', () => {
  const few = {
    defender_links: [lk('D1')], challenger_links: [lk('C1')], pressed_verses: [],
    collisions: Array.from({ length: 16 }, (_, i) => ({ id: `P${i + 1}`, verse: DV, target_side: 'DEFENDER' })),
  } as unknown as CanonicalChecklist;
  assert.deepEqual(planSheetParts(few, false).map(p => [p.items[0].id, p.items.length]), [['D1', 1], ['C1', 1], ['P1', 15], ['P16', 1]]);
  assert.equal(startSheetParts({ ...few, challenger_links: [], collisions: [] } as CanonicalChecklist, false), null);
});

test('SP-4: the words are those of draft 5, and hold the list, the earlier grades and the rulings', () => {
  const p1 = buildSheetPartUserPrompt(start(), CHECKLIST);
  assert.ok(p1.startsWith(`YOUR SHEET IS ASKED FOR IN ${plan().length} PARTS. THIS IS PART 1. Its items are:\n`));
  assert.ok(p1.includes('\nLink C1\n'));
  assert.ok(p1.includes(`Answer check V10 (${CV})`));
  assert.ok(p1.includes('Grade every item in this list, and no other.'));
  const last = buildSheetPartUserPrompt(atLast({ D2: entry('D2', 'UNFOOTED_L4') }), CHECKLIST);
  assert.ok(last.includes('THIS IS THE LAST PART. Your grades from the earlier parts, as you gave them:'));
  assert.ok(last.includes('D2: UNFOOTED_L4. l4: The quoted rows carry the ruling.'));
  assert.ok(last.includes(`Collision P1 (${DV})`));
  for (const id of ALL.filter(i => i[0] !== 'P')) assert.ok(last.includes(`\n${id}: `), id);
  let st = start(true);
  const meanings = [
    { side: 'DEFENDER', meaning: 'A father is named.', ruling: 'RULED AGAINST' },
    { side: 'CHALLENGER', meaning: 'No man is named.', ruling: 'AGREES' },
  ];
  st = take(st, reply(['P1', 'P2', 'P3'], {}, { P1: entry('P1', 'STANDS', { meanings }) }));
  const second = buildSheetPartUserPrompt({ ...st, index: 1 }, CHECKLIST);
  assert.ok(second.includes('Your rulings on the collisions, as you gave them, each at its own verse and at no other:'));
  assert.ok(second.includes('DEFENDER: meaning: A father is named. ruling: RULED AGAINST'));
  assert.ok(second.indexOf('Your rulings') < second.indexOf('Grade every item in this list'));
});

// --- the wrong answers -------------------------------------------------------------------------

test('SP-W1: all items given in part 1: only those asked are taken', () => {
  const st = take(start(), reply(ALL));
  assert.deepEqual(Object.keys(st.entries).sort(), [...plan()[0]].sort());
  assert.match(st.notes.join(), /not asked for, not taken/);
});

test('SP-W2: links but no answer checks: the checks are found missing, on both sides', () => {
  for (const index of [0, 1]) {
    const st0 = { ...start(), index };
    const ids = plan()[index];
    const st = take(st0, reply(ids.filter(i => i[0] !== 'V')));
    assert.deepEqual(ungradedOfPart(st).map(i => i.id), ids.filter(i => i[0] === 'V'));
    assert.ok(ungradedOfPart(st).length > 0);
  }
});

test('SP-W3 to W5: a change is taken only for a graded item, whole, with quoted words of the record', () => {
  const why = 'The row says "of the fruit of his loins, according to the flesh".';
  for (const [id, to] of [['D2', 'UNFOOTED_L4'], ['C3', 'UNFOOTED_L4'], ['V2', 'UNANSWERED'], ['V10', 'UNANSWERED']]) {
    const key = id[0] === 'V' ? 'answer_checks' : 'links';
    const run = (x: any, from = atLast()) => take(from, reply(['P1', 'P2', 'P3'], { changed: { links: [], answer_checks: [], [key]: [x].flat() } }));
    const before = gradeOf(atLast(), id);
    const good = run(entry(id, to, { why }));
    assert.equal(gradeOf(good, id), to);
    assert.deepEqual(good.changes.map(c => [c.id, c.from, c.to, c.taken]), [[id, before, to, true]]);
    const bad: Array<[any, RegExp]> = [
      [{ id, status: to, grade: to }, /not whole/],
      [{ id, status: to, grade: to, why }, /not whole/],
      [entry(id, to), /quotes no words/],
      [entry(id, to, { why: 'The rows decide it.' }), /quotes no words/],
      [entry(id, to, { why: 'The row says "Joseph begat Jesus of Mary".' }), /do not stand in the record/],
      [entry(id, to, { why: `${why} And "Joseph begat Jesus of Mary".` }), /do not stand in the record/],
      [entry(id, 'WEAK', { why }), /no one grade/],
      [[entry(id, to, { why }), entry(id, before as string, { why })], /no one grade/],
    ];
    for (const [x, reason] of bad) {
      const st = run(x);
      assert.equal(gradeOf(st, id), before);
      assert.equal(st.changes.length, 1);
      assert.equal(st.changes[0].taken, false);
      assert.match(st.changes[0].reason!, reason);
    }
    const never = atLast();
    delete never.entries[id];
    const st = run(entry(id, to, { why }), never);
    assert.equal(st.entries[id], undefined);
    assert.match(st.changes[0].reason!, /no earlier grade/);
    assert.equal(run(entry(id, before as string, { why })).changes.length, 0, 'the same grade is no change');
    assert.equal(run(entry(id === 'D2' ? 'D9' : 'C9', to, { why })).changes.length, 0);
  }
  // `changed` is not read before the last part.
  const st = take({ ...start(), index: 1, entries: { C1: entry('C1') } }, reply(plan()[1], { changed: { links: [entry('C1', 'CONCEDED', { why })] } }));
  assert.equal(gradeOf(st, 'C1'), 'STANDS');
});

test('SP-W7: an item given twice with two grades has none; with one grade it has that grade', () => {
  for (const index of [0, 1]) {
    const ids = plan()[index];
    const o = JSON.parse(reply(ids));
    o.links.push(entry(ids[0], 'CONCEDED'));
    assert.deepEqual(ungradedOfPart(take({ ...start(), index }, JSON.stringify(o))).map(i => i.id), [ids[0]]);
    o.links[o.links.length - 1] = entry(ids[0]);
    assert.deepEqual(ungradedOfPart(take({ ...start(), index }, JSON.stringify(o))), []);
  }
});

test('SP-W8: a reply that is cut keeps its whole items; another part answered, or no JSON, gives nothing', () => {
  for (const index of [0, 1]) {
    const st = { ...start(), index };
    const ids = plan()[index];
    const lastId = ids[ids.length - 1];
    assert.equal(lastId[0], 'V');
    const cut = reply(ids);
    const kept = take(st, cut.slice(0, cut.indexOf(`"id":"${lastId}"`)));
    assert.deepEqual(ungradedOfPart(kept).map(i => i.id), [lastId]);
    assert.equal(ungradedOfPart(take(st, reply(plan()[1 - index]))).length, ids.length);
    assert.equal(ungradedOfPart(take({ ...st, ask: 'SHORT' }, 'I cannot answer.')).length, ids.length);
  }
});

test('SP-W9: a debate where one side has every answer check', () => {
  for (const side of ['DEFENDER', 'CHALLENGER']) {
    const cl = { ...CHECKLIST, pressed_verses: CHECKLIST.pressed_verses.filter(v => v.side === side) } as CanonicalChecklist;
    const parts = planSheetParts(cl, false);
    assert.ok(parts.some(p => p.kind === 'links' && p.items[0].side !== side));
    assert.equal(parts.flatMap(p => p.items).length, 11 + cl.pressed_verses.length + 3);
  }
});

test('SP-5: answers to the count and to the statement: with their link, the first stays, the last part gives the rest', () => {
  const ca = (id: string, answer = 'AGREE') => ({ id, answer, lines: ['[CR2] x'], layers: layers() });
  const sa = (side: string, point: string, id: string) => ({ side, point, id, grade: 'STANDS', layers: layers() });
  const first = plan()[0];
  let st = take(start(), reply(first, { concede_answers: [ca('C1'), ca('D1')], statement_answers: [sa('CHALLENGER', 'WEAKEST', 'C1')] }));
  assert.deepEqual(st.concede_answers.map((x: any) => x.id), ['C1'], 'D1 is asked for in its own part');
  st = { ...atLast(), concede_answers: st.concede_answers, statement_answers: st.statement_answers };
  st = take(st, reply(['P1', 'P2', 'P3'], {
    concede_answers: [ca('C1', 'OVERRIDE'), ca('D1')],
    statement_answers: [sa('CHALLENGER', 'WEAKEST', 'C1'), sa('DEFENDER', 'STRONGEST', 'D1')],
  }));
  assert.deepEqual(st.concede_answers.map((x: any) => [x.id, x.answer]), [['C1', 'AGREE'], ['D1', 'AGREE']]);
  assert.equal(st.statement_answers.length, 2);
  const sheet = parseJudgeLedgerJson(joinSheetParts(st, CHECKLIST), CHECKLIST, { noDefaultGradeOnInvalid: true })!;
  assert.deepEqual([...sheet.links, ...sheet.answer_checks, ...sheet.collisions].map(x => x.id), ALL);
  assert.equal(sheet.concede_answers!.length, 2);
  assert.equal(sheet.statement_answers!.length, 2);
});

// --- the steps ---------------------------------------------------------------------------------

const lastUser = (req: any): string => req.messages[req.messages.length - 1].content;
/** The items that the present request names. */
const askedIds = (req: any): string[] => {
  const t = lastUser(req);
  const from = Math.max(t.indexOf('YOUR SHEET IS ASKED FOR'), t.indexOf('YOUR SHEET IS NOT FINISHED'));
  return [...t.slice(from).matchAll(/^(?:Link|Answer check|Collision) ([DCVP](?:\d+|K))/gm)].map(m => m[1]);
};
type Judge = (req: any, ids: string[]) => string | Error;
const honest: Judge = (_r, ids) => reply(ids);
function transports(judge: Judge, seen: any[] = []): OrchestratorTransports {
  return {
    llm: {
      call: async (req: any) => {
        seen.push(req);
        const next = judge(req, askedIds(req));
        if (next instanceof Error) throw next;
        return { text: next, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cost_usd: 0, elapsed_ms: 1 };
      },
    },
    db: {
      readVersesByRefs: async (refs: any[]) =>
        (refs || []).map(r => ({ ...r, text: KJV[`${r.book}|${r.chapter}|${r.verse}`] })).filter(r => r.text),
    },
  } as unknown as OrchestratorTransports;
}
const pendingSeat = (seat: string, role = 'panel'): JudgeSeatOutcome =>
  ({
    seat, fam: 'openai', api_model: `model-${seat}`, role, raw_text: 'CALL1', removed: false, drv_items: [],
    verdict_tag: 'PENDING_CALL2', framework_verdict: 'PENDING_CALL2', verdict_ledger: null,
    phase2_call1_ack: [{ num: 1, against: 'NO', reason: 'It does not weaken D1.' }],
    conversation_messages: [{ role: 'user', content: 'RECORD' }, { role: 'assistant', content: 'CALL1' }],
  }) as unknown as JudgeSeatOutcome;
function checkpoint(outs: JudgeSeatOutcome[], more: object = {}): DebateCheckpoint {
  return {
    run_token: 'ODV1-test-sp',
    request: {
      topic: 'Did Christ have a father according to the flesh?',
      judges_layers_rule: { enabled: false, consequence_enabled: false },
      bad_testimony_dashboard: { enabled: true, acknowledgmentEnabled: true, twoCallEnabled: true },
    },
    flags: { lazy_accept: false },
    seats: {
      defender: { seat: 'x', fam: 'openai', api_model: 'x' }, challenger: { seat: 'y', fam: 'openai', api_model: 'y' },
      judges: outs.map(j => ({ seat: j.seat, fam: j.fam, api_model: j.api_model, active: true })),
      reserve: null, alternates: [], enforcer: null, enforcer2: null, single_judge: null,
    },
    rounds: ROUNDS, canonical_checklist: CHECKLIST,
    panel_judgments: outs, alt1_judgments: [], alt2_judgments: [], alt3_judgments: [],
    call_costs: [], enforcer_log: [], posture_exchanges: {}, posture_accepted: {}, stage_cursor: 'PANEL_JUDGING_CALL2',
    ...more,
  } as unknown as DebateCheckpoint;
}
async function walk(cp: DebateCheckpoint, t: OrchestratorTransports, path: string[] = []) {
  for (let i = 0; i < 40; i++) {
    // The checkpoint is stored as JSON between two steps.
    cp = JSON.parse(JSON.stringify(cp));
    path.push(cp.stage_cursor);
    if (cp.stage_cursor === 'PANEL_JUDGING_CALL2') cp = await stagePanelJudgingCall2(cp, t);
    else if (cp.stage_cursor === 'PANEL_CURING') cp = await stagePanelCuring(cp, t);
    else if (cp.stage_cursor === 'PANEL_UNFINISHED_SHEET') cp = await stagePanelUnfinishedSheet(cp, t);
    else if (cp.stage_cursor === 'PANEL_LAYERS_SECOND_JUDGING') cp = await stagePanelLayersSecondJudging(cp, t);
    else return { cp, path };
    if (cp.done) return { cp, path };
  }
  throw new Error(`no end: ${path.join(' > ')}`);
}
const N = plan().length;

test('SP-6: one part a step, one call a judge in each step, one conversation, and one whole sheet at the end', async () => {
  await withEnv(ON, async () => {
    const seen: any[] = [];
    const r = await walk(checkpoint([pendingSeat('sol'), pendingSeat('spark')]), transports(honest, seen));
    assert.equal(r.path.filter(p => p === 'PANEL_JUDGING_CALL2').length, N);
    assert.equal(seen.length, 2 * N);
    const mine = seen.filter(s => s.seat === 'sol');
    assert.deepEqual(mine.map(s => s.stage), plan().map((_, i) => `PANEL_JUDGING_CALL2_PART${i + 1}`));
    assert.ok(mine.every(s => s.cache_key === 'ODV1-test-sp:judge:sol'));
    for (let i = 1; i < mine.length; i++) {
      assert.deepEqual(mine[i].messages.slice(0, mine[i - 1].messages.length), mine[i - 1].messages, 'nothing earlier is altered');
    }
    const other = seen.filter(s => s.seat === 'spark');
    assert.deepEqual(mine.map(askedIds), other.map(askedIds), 'every judge has the same parts in the same order');
    const j = r.cp.panel_judgments[0];
    assert.equal(j.removed, false, j.removed_reason || '');
    assert.equal(j.sheet_parts ?? null, null);
    const lg = j.verdict_ledger!;
    assert.deepEqual([...lg.links, ...lg.answer_checks, ...lg.collisions].map(x => x.id), ALL);
    assert.equal(lg.dashboard_acknowledgment!.length, 1);
    assert.equal(j.conversation_messages!.length, 2 + 2 * N);
  });
});

test('SP-7: OFF, or the unfinished sheet switch OFF: the live check, to the letter', async () => {
  for (const env of [
    { ...ON, JUDGE_SHEET_IN_PARTS_ENABLED: 'false' },
    { ...ON, UNFINISHED_SHEET_NOT_COUNTED_ENABLED: 'false' },
  ]) {
    await withEnv(env, async () => {
      const seen: any[] = [];
      const cp = checkpoint([pendingSeat('sol')]);
      await stagePanelJudgingCall2(cp, transports(() => reply(ALL), seen));
      assert.deepEqual(seen.map(s => s.stage), ['PANEL_JUDGING_CALL2']);
      assert.ok(!lastUser(seen[0]).includes('PARTS'));
    });
  }
  const d = [{ item_id: 'D1', code: 'MISSING_ITEM', reason: 'x' }] as any;
  assert.ok(buildVerdictLedgerRetryUserPrompt(d, true).includes('re-emit the complete strict JSON object'));
  assert.ok(buildPhase2JudgeCall2UserPrompt([], {} as any).length > 0);
});

test('SP-W2 step: a short part is asked for once more, then printed and not counted, with no further part', async () => {
  await withEnv(ON, async () => {
    for (const index of [0, 1]) {
      const leaveOut = plan()[index].filter(i => i[0] === 'V');
      const short: Judge = (req, ids) => reply(req.stage.includes(`PART${index + 1}`) ? ids.filter(i => !leaveOut.includes(i)) : ids);
      const seen: any[] = [];
      const r = await walk(checkpoint([pendingSeat('sol'), pendingSeat('spark'), pendingSeat('terra')]), transports((q2, ids) => (q2.seat === 'sol' ? short : honest)(q2, ids), seen));
      const mine = seen.filter(s => s.seat === 'sol');
      assert.equal(mine[mine.length - 1].stage, `PANEL_JUDGING_CALL2_PART${index + 1}_SHORT`);
      assert.deepEqual(askedIds(mine[mine.length - 1]), leaveOut);
      assert.equal(mine.length, index + 2);
      const j = r.cp.panel_judgments[0];
      assert.equal(j.not_counted_unfinished_sheet, true);
      assert.match(j.raw_text, /^NOT COUNTED: \d+ ITEMS WITHOUT A GRADE/);
      assert.ok(j.raw_text.includes(leaveOut[0]));
      assert.equal(j.unfinished_sheet!.status, 'DONE');
      assert.ok(r.path.includes('PANEL_UNFINISHED_SHEET'));
      assert.ok(!seen.some(s => s.stage === 'PANEL_UNFINISHED_SHEET'), 'no third ask');
      assert.ok(r.cp.panel_judgments.slice(1).every(o => !o.removed));
      // Filled on the second ask: the sheet goes on and counts.
      const ok = await walk(checkpoint([pendingSeat('sol')]), transports((q2, ids) => (q2.stage.endsWith('_SHORT') ? honest : short)(q2, ids)));
      assert.equal(ok.cp.panel_judgments[0].removed, false);
      assert.equal(ok.path.filter(p => p === 'PANEL_JUDGING_CALL2').length, N + 1);
    }
  });
});

test('SP-W6: the last part breaks a link at a verse marked MEETS earlier: the live check catches it on the joined sheet', async () => {
  await withEnv(ON, async () => {
    for (const [p, link, grade, verse] of [['P1', 'D1', 'DEFENDER_LINK_BROKEN', DV], ['P2', 'CK', 'CHALLENGER_LINK_BROKEN', CV]]) {
      const broken = entry(p, grade, { pressed_verse: q(verse), quoted_answer: 'x y z', why_not_fit: 'It does not fit.' });
      const seen: any[] = [];
      const judge: Judge = (req, ids) =>
        req.stage.endsWith('STEP2_RETRY')
          ? reply([p, link, 'D3'], {}, { D3: entry('D3', 'CONCEDED') })
          : reply(ids, {}, { [p]: broken });
      const r = await walk(checkpoint([pendingSeat('sol')]), transports(judge, seen));
      const back = seen.find(s => s.stage.endsWith('STEP2_RETRY'));
      assert.ok(back, 'the fault is sent back');
      assert.ok(lastUser(back).includes('holds only these items'));
      assert.ok(!lastUser(back).includes('re-emit the complete'));
      assert.match(lastUser(back), new RegExp(`\\b${p}\\b`));
      const lg = r.cp.panel_judgments[0].verdict_ledger!;
      assert.equal(lg.collisions.find(c => c.id === p)!.grade, 'STANDS');
      assert.equal(lg.links.find(l => l.id === 'D3')!.status, 'STANDS', 'an item that no fault names is not taken');
      assert.equal(r.cp.panel_judgments[0].removed, false);
    }
  });
});

test('SP-8: a change is printed beside the earlier grade; a change not taken is printed with its reason', async () => {
  await withEnv(ON, async () => {
    const why = 'The row says "of the fruit of his loins, according to the flesh".';
    const judge: Judge = (_r, ids) =>
      reply(ids, ids[0] === 'P1' ? { changed: { links: [entry('D2', 'UNFOOTED_L4', { why, reason: 'No row carries it.' }), entry('C3', 'CONCEDED', { why: 'I see.' })], answer_checks: [] } } : {});
    const r = await walk(checkpoint([pendingSeat('sol')]), transports(judge));
    const j = r.cp.panel_judgments[0];
    assert.equal(j.removed, false, j.removed_reason || '');
    const line = (id: string) => j.raw_text.split('\n').find(l => new RegExp(`^- \\w+ ${id}\\b`).test(l))!;
    assert.ok(line('D2').startsWith('- DEFENDER D2: UNFOOTED_L4'));
    assert.ok(line('D2').endsWith(` -- CHANGED FROM STANDS TO UNFOOTED_L4: ${why}`));
    assert.ok(line('C3').startsWith('- CHALLENGER C3: STANDS'));
    assert.match(line('C3'), /CHANGE NOT TAKEN \(CONCEDED\): /);
  });
});

test('SP-W8 step: no reply is asked once more in a further step, then the judge is a failed judge', async () => {
  await withEnv(ON, async () => {
    for (const none of ['', new Error('timeout')] as const) {
      let n = 0;
      const seen: any[] = [];
      const once = await walk(checkpoint([pendingSeat('sol')]), transports((req, ids) => (req.stage.includes('PART2') && n++ === 0 ? none : reply(ids)), seen));
      assert.equal(once.cp.panel_judgments[0].removed, false);
      const two = seen.filter(s => s.stage.includes('PART2'));
      assert.deepEqual(two.map(s => s.stage), ['PANEL_JUDGING_CALL2_PART2', 'PANEL_JUDGING_CALL2_PART2_RETRY']);
      assert.deepEqual(two[0].messages, two[1].messages);
      const twice = await walk(checkpoint([pendingSeat('sol')]), transports((req, ids) => (req.stage.includes('PART2') ? none : reply(ids))));
      assert.equal(twice.cp.panel_judgments[0].removed, true);
      assert.match(twice.cp.panel_judgments[0].removed_reason!, /PART 2 OF \d+ of the sheet failed twice/);
    }
  });
});

test('SP-9: a failed judge goes to the reserve; the parts of the other judges are kept', async () => {
  await withEnv(ON, async () => {
    const cp = checkpoint([pendingSeat('sol'), pendingSeat('spark')]);
    (cp.seats as any).reserve = { seat: 'terra', fam: 'openai', api_model: 'model-terra', active: true };
    let c = cp;
    const t = transports((req, ids) => (req.seat === 'spark' ? '' : reply(ids)));
    for (let i = 0; i < 2; i++) c = await stagePanelJudgingCall2(c, t);
    assert.equal(c.stage_cursor, 'PANEL_RESERVE_SUB');
    assert.equal(c.pending_panel_sub!.slot_outcomes![0]!.sheet_parts!.index, 2);
    assert.equal(c.pending_panel_sub!.slot_outcomes![1], null);
  });
});

test('SP-10: a spare judge is asked in the same parts, each in a pass of its own', async () => {
  await withEnv(ON, async () => {
    for (const bad of [false, true]) {
      const seen: any[] = [];
      let cp = checkpoint([], {
        stage_cursor: 'ALT_CURE',
        active_alt_pass: {
          pass_num: 1, stage_name: 'ALTERNATE_PASS_1', outcomes: [pendingSeat('luna', 'alternate')],
          completed_sub_stages: ['ALT_ACCEPT', 'ALT_JUDGE'], wave_bj_phase: 'ALT_CALL2',
        },
      });
      const t = transports((_r, ids) => (bad ? '{"links":[]}' : reply(ids)), seen);
      for (let i = 0; i < (bad ? 3 : N); i++) {
        assert.equal(cp.stage_cursor, 'ALT_CURE');
        cp = await stageAltCure(JSON.parse(JSON.stringify(cp)), t);
      }
      const j = cp.active_alt_pass!.outcomes[0];
      if (bad) {
        assert.deepEqual(seen.map(s => s.stage), ['ALTERNATE_PASS_1_CALL2_PART1', 'ALTERNATE_PASS_1_CALL2_PART1_SHORT']);
        assert.equal(j.not_counted_unfinished_sheet, true);
      } else {
        assert.deepEqual(seen.map(askedIds), plan());
        assert.equal(cp.active_alt_pass!.wave_bj_phase ?? null, null);
        assert.equal(j.verdict_ledger!.answer_checks.length, 29);
      }
    }
  });
});

test('SP-11: a second judging is given in parts, in its own conversation; the first sheet stays until it is joined', async () => {
  await withEnv({ ...ON, JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    for (const bad of [false, true]) {
      const ledger = parseJudgeLedgerJson(reply(ALL), CHECKLIST, { noDefaultGradeOnInvalid: true })!;
      ledger.links[0] = { ...ledger.links[0], not_entered_no_layers: true } as any;
      const d = deriveSeatOutcome(ledger);
      const first = {
        ...pendingSeat('spark'), verdict_ledger: ledger, derived_outcome: d, verdict_tag: d.verdict_tag,
        framework_verdict: d.verdict_tag, raw_text: renderLedgerMarkdown('spark', ledger, d),
      } as JudgeSeatOutcome;
      const cp = checkpoint([first], { stage_cursor: 'PANEL_LAYERS_SECOND_JUDGING' });
      (cp.request as any).judges_layers_rule = { enabled: true, consequence_enabled: true };
      const seen: any[] = [];
      const judge: Judge = (req, ids) =>
        req.stage.endsWith('SECOND_CALL1')
          ? '{"statement":[],"dashboard_acknowledgment":[]}'
          : req.stage.includes('_PART')
            ? bad ? '{"links":[]}' : reply(ids)
            : '{"items":[]}';
      const r = await walk(cp, transports(judge, seen));
      assert.equal(seen[0].stage, 'PANEL_LAYERS_SECOND_CALL1');
      assert.equal(seen[1].stage, 'PANEL_LAYERS_SECOND_CALL2_PART1');
      assert.ok(seen.every(s => s.cache_key.includes(':judge2:')));
      assert.ok(!JSON.stringify(seen[1].messages).includes('DERIVED SUMMARY'), 'the first sheet is not shown');
      const j = r.cp.panel_judgments[0];
      assert.equal(j.first_judging_sheet, first.raw_text);
      assert.equal(j.second_sheet_parts ?? null, null);
      assert.equal(Boolean(j.not_counted_unfinished_sheet), bad);
      if (!bad) assert.deepEqual(seen.slice(1, 1 + N).map(askedIds), plan());
    }
  });
});

test('SP-W12: weigh first ON: a collision with no meanings goes back before the next part, once', async () => {
  await withEnv({ ...ON, JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true', ...NO_WEIGHED, JUDGES_LAYERS_RULE_ENABLED: 'true' }, async () => {
    const m = (d = 'AGREES', c = 'AGREES') => [
      { side: 'DEFENDER', meaning: 'It names the birth.', laid: [], ruling: d },
      { side: 'CHALLENGER', meaning: 'It names the birth.', laid: [], ruling: c },
    ];
    const good = (id: string) => entry(id, 'UNDERDETERMINED', { meanings: m(), both_agree: 'The birth is told.' });
    const goodAll = { P1: good('P1'), P2: good('P2'), P3: good('P3') };
    for (const [id, wrong] of [['P1', entry('P1', 'UNDERDETERMINED')], ['P2', entry('P2', 'UNDERDETERMINED')]] as const) {
      for (const mend of [true, false]) {
        const seen: any[] = [];
        const judge: Judge = (req, ids) =>
          req.stage.endsWith('_RULINGS')
            ? mend ? reply([id], {}, goodAll) : 'no'
            : reply(ids, {}, { ...goodAll, [id]: wrong });
        const r = await walk(checkpoint([pendingSeat('sol')]), transports(judge, seen));
        assert.deepEqual(seen.slice(0, 3).map(s => s.stage), [
          'PANEL_JUDGING_CALL2_PART1', 'PANEL_JUDGING_CALL2_PART1_RULINGS', 'PANEL_JUDGING_CALL2_PART2',
        ]);
        assert.deepEqual(askedIds(seen[0]), ['P1', 'P2', 'P3']);
        assert.match(lastUser(seen[1]), new RegExp(`\\b${id}\\b`));
        assert.ok(lastUser(seen[2]).includes('Your rulings on the collisions'));
        assert.equal(seen.filter(s => s.stage.endsWith('_RULINGS')).length, 1);
        assert.ok(!seen.some(s => s.stage.endsWith('STEP2_RETRY')), 'the same fault is not sent back twice');
        const c = r.cp.panel_judgments[0].verdict_ledger!.collisions.find(x => x.id === id)!;
        assert.equal(c.grade, 'UNDERDETERMINED');
        assert.equal(Boolean(c.weigh_first_lacks?.length), !mend);
        assert.equal(r.cp.panel_judgments[0].removed, false);
      }
    }
  });
});

const WEIGH = { ...ON, UNDECIDED_PRESSES_FINAL_ENABLED: 'false', JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true', ...NO_WEIGHED, JUDGES_LAYERS_RULE_ENABLED: 'true' };
const ruled = (d: string, c: string) => [
  { side: 'DEFENDER', meaning: 'It names the birth.', laid: [], ruling: d },
  { side: 'CHALLENGER', meaning: 'It names the birth.', laid: [], ruling: c },
];
const evenCols = () =>
  Object.fromEntries(
    ['P1', 'P2', 'P3'].map(id => [id, entry(id, 'UNDERDETERMINED', { meanings: ruled('AGREES', 'AGREES'), both_agree: 'The birth is told.' })]),
  );

test('SP-W10: a meaning ruled against in the first part and MEETS there later: the send-back names both, and takes either', async () => {
  await withEnv(WEIGH, async () => {
    for (const [p, v, side] of [['P1', 'V1', 'DEFENDER'], ['P2', 'V10', 'CHALLENGER']] as const) {
      const against = entry(p, `${side}_LINK_BROKEN`, {
        meanings: ruled(side === 'DEFENDER' ? 'RULED AGAINST' : 'AGREES', side === 'CHALLENGER' ? 'RULED AGAINST' : 'AGREES'),
        pressed_verse: q(sideOf(v) === 'DEFENDER' ? DV : CV), quoted_answer: 'x y z', why_not_fit: 'It does not fit.',
      });
      const seen: any[] = [];
      const judge: Judge = (req, ids) =>
        /_RULINGS|STEP2_RETRY/.test(req.stage)
          ? req.stage.endsWith('_RULINGS') ? reply([p], {}, { [p]: against }) : reply([p], {}, evenCols())
          : reply(ids, {}, { ...evenCols(), [p]: against });
      const r = await walk(checkpoint([pendingSeat('sol')]), transports(judge, seen));
      const back = seen.filter(s => s.stage.endsWith('STEP2_RETRY'));
      assert.equal(back.length, 1);
      const line = lastUser(back[0]).split('\n').find(l => new RegExp(`^\\d+\\. ${v}: MEETS`).test(l));
      assert.ok(line, `${v} is named`);
      assert.match(line!, new RegExp(`Collision ${p} \\(`));
      assert.equal(r.cp.panel_judgments[0].verdict_ledger!.collisions.find(c => c.id === p)!.grade, 'UNDERDETERMINED');
      assert.equal(r.cp.panel_judgments[0].removed, false);
    }
  });
});

test('SP-W11: a ruling at one verse is no ground at another verse', async () => {
  await withEnv(WEIGH, async () => {
    for (const [p, v, side, other] of [['P2', 'V1', 'DEFENDER', DV], ['P1', 'V10', 'CHALLENGER', CV]] as const) {
      const key = side === 'DEFENDER' ? 'defender_laid_rows' : 'challenger_laid_rows';
      const cl = {
        ...CHECKLIST,
        pressed_verses: CHECKLIST.pressed_verses.map(x => (x.id === v ? { ...x, [key]: ['Acts 2:30'] } : x)),
      } as unknown as CanonicalChecklist;
      const elsewhere = entry(p, 'UNDERDETERMINED', {
        meanings: ruled(side === 'DEFENDER' ? 'UNFOOTED' : 'AGREES', side === 'CHALLENGER' ? 'UNFOOTED' : 'AGREES'), both_agree: '',
      });
      const misses = entry(v, 'MISSES', { layers: { ...layers(other, 'Acts 2:30'), l4: `I ruled so at ${p}.` } });
      for (const given of [misses, entry(v)]) {
        const seen: any[] = [];
        const judge: Judge = (_r, ids) => reply(ids, {}, { ...evenCols(), [p]: elsewhere, [v]: given });
        await walk(checkpoint([pendingSeat('sol')], { canonical_checklist: cl }), transports(judge, seen));
        const back = seen.filter(s => s.stage.endsWith('STEP2_RETRY')).map(lastUser).join('\n');
        if (given === misses) assert.match(back, new RegExp(`\\. ${v}: `), 'the rows laid at its own verse are still owed');
        else assert.ok(!new RegExp(`\\. ${v}: `).test(back), 'a ruling at another verse is not held against MEETS here');
      }
    }
  });
});

test('SP-12: sixteen collisions, weigh first OFF: the last part lists no earlier collision, and a collision in `changed` is not taken', () => {
  const cl = {
    ...CHECKLIST,
    collisions: Array.from({ length: 16 }, (_, i) => ({ id: `P${i + 1}`, def_link: 'D1', chal_link: 'C1', verse: DV, target_side: 'DEFENDER' })),
  } as unknown as CanonicalChecklist;
  const col = (id: string, grade = 'STANDS') => ({ ...entry('P1', grade), id });
  let st = startSheetParts(cl, false)!;
  while (st.index < st.parts.length - 1) {
    const items = st.parts[st.index].items;
    const raw = items[0].kind === 'collision' ? JSON.stringify({ collisions: items.map(i => col(i.id)) }) : reply(items.map(i => i.id));
    st = takeSheetPartReply(st, raw, items, cl, ROUNDS);
    assert.deepEqual(ungradedOfPart(st), []);
    st = { ...st, index: st.index + 1 };
  }
  const first = buildSheetPartUserPrompt({ ...st, index: st.index - 1 }, cl);
  assert.ok(first.includes(`THIS IS PART ${st.index}. Your grades from the earlier parts`));
  const last = buildSheetPartUserPrompt(st, cl);
  assert.ok(last.includes('THIS IS THE LAST PART.'));
  assert.ok(!/^P\d+: /m.test(last));
  assert.ok(last.includes('\nD1: STANDS. l4: '));
  const raw = JSON.stringify({ collisions: [col('P16')], changed: { links: [], answer_checks: [], collisions: [{ ...col('P1', 'UNDERDETERMINED'), why: 'x' }] } });
  st = takeSheetPartReply(st, raw, st.parts[st.index].items, cl, ROUNDS);
  assert.equal(gradeOf(st, 'P1'), 'STANDS');
  assert.match(st.notes.join(), /a collision was given in it/);
});

test('SP-13: weigh first ON, answers to the count and to the statement left out: asked for once more by name, on both sides', async () => {
  await withEnv(WEIGH, async () => {
    const points = [['DEFENDER', 'STRONGEST', 'D1'], ['DEFENDER', 'WEAKEST', 'DK'], ['CHALLENGER', 'STRONGEST', 'C1'], ['CHALLENGER', 'WEAKEST', 'CK']];
    const sa = points.map(([side, point, id]) => ({ side, point, id, grade: 'STANDS', layers: layers() }));
    const ca = ['D1', 'C1'].map(id => ({ id, answer: 'AGREE', lines: [1], layers: layers() }));
    const sealed = points.map(([side, point, id]) => ({ side, point, id, round: side === 'DEFENDER' ? 'CR1' : 'DR1', line: 'x', layers: layers() }));
    const more = {
      request: {
        topic: 'Did Christ have a father according to the flesh?',
        judges_layers_rule: { enabled: true, consequence_enabled: false },
        bad_testimony_dashboard: {
          enabled: true, acknowledgmentEnabled: true, twoCallEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true,
        },
      },
      bad_testimony_dashboard: {
        phase2_ledger: [], phase2_sealed_statements: { sol: sealed }, phase2_judge_acknowledgments: { sol: [] },
        phase2_entered_conceded: ['D1', 'C1'].map(id => ({ id, side: id[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', source: 'COUNT', line_nums: [1] })),
      },
    };
    for (const out of ['none', 'DEFENDER', 'CHALLENGER']) {
      const keep = (id: string) => out !== 'none' && sideOf(id) !== out;
      const seen: any[] = [];
      const judge: Judge = (req, ids) =>
        /STEP2_RETRY/.test(req.stage)
          ? JSON.stringify({ concede_answers: ca, statement_answers: sa, links: [], answer_checks: [], collisions: [] })
          : reply(ids, {
              concede_answers: ca.filter(x => ids.includes(x.id) && keep(x.id)),
              statement_answers: sa.filter(x => ids.includes(x.id) && keep(x.id)),
            }, evenCols());
      const r = await walk(checkpoint([pendingSeat('sol')], more), transports(judge, seen));
      const back = seen.filter(s => s.stage.endsWith('STEP2_RETRY'));
      assert.equal(back.length, 1, `left out: ${out}`);
      const text = lastUser(back[0]);
      for (const [side, point, id] of points) {
        const named = new RegExp(`${side}[ _]${point}`).test(text);
        assert.equal(named, !keep(id), `${side} ${point}, left out: ${out}`);
      }
      for (const id of ['D1', 'C1']) assert.equal(new RegExp(`LINK ${id}\\b`).test(text), !keep(id), `${id}, left out: ${out}`);
      const j = r.cp.panel_judgments[0];
      assert.equal(j.removed, false, j.removed_reason || '');
      assert.deepEqual(j.verdict_ledger!.concede_answers!.map(x => x.id).sort(), ['C1', 'D1']);
      assert.equal(j.verdict_ledger!.statement_answers!.length, 4);
      assert.deepEqual([...j.verdict_ledger!.links, ...j.verdict_ledger!.answer_checks, ...j.verdict_ledger!.collisions].map(x => x.id), ALL);
    }
  });
});

test('SP-14: one judge named by its model is asked in parts, the others for the whole sheet, in the same step', async () => {
  const NAMED = { ...ON, JUDGE_SHEET_IN_PARTS_MODELS: 'gpt-6.1-terra' };
  assert.equal(sheetInPartsForModel('openai/gpt-6.1-terra', NAMED), true);
  for (const m of ['openai/gpt-6.1-sol', 'openai/gpt-6.2-sol', 'meta/muse-spark-1.3', '']) assert.equal(sheetInPartsForModel(m, NAMED), false, m);
  assert.equal(sheetInPartsForModel('meta/muse-spark-1.3', ON), true, 'no name set: every judge');
  await withEnv(NAMED, async () => {
    const terra = { ...pendingSeat('chatgpt'), api_model: 'openai/gpt-6.1-terra' };
    const sol = { ...pendingSeat('sol'), api_model: 'openai/gpt-6.1-sol' };
    const seen: any[] = [];
    const judge: Judge = (req, ids) => (req.stage.includes('_PART') ? honest(req, ids) : reply(ALL));
    const r = await walk(checkpoint([sol, terra] as JudgeSeatOutcome[]), transports(judge, seen));
    assert.deepEqual(seen.filter(s => s.seat === 'chatgpt').map(s => s.stage), plan().map((_, i) => `PANEL_JUDGING_CALL2_PART${i + 1}`));
    assert.deepEqual(seen.filter(s => s.seat === 'sol').map(s => s.stage), ['PANEL_JUDGING_CALL2']);
    for (const j of r.cp.panel_judgments) {
      assert.equal(j.removed, false, `${j.seat} ${j.removed_reason || ''}`);
      const lg = j.verdict_ledger!;
      assert.deepEqual([...lg.links, ...lg.answer_checks, ...lg.collisions].map(x => x.id).sort(), [...ALL].sort(), j.seat);
    }
  });
});

// --- a judge goes on with its own parts (Walls 19248 A 2, 19262 D 3) ------------------------------
const GO_ON = { ...ON, JUDGE_GOES_ON_WITH_PARTS_ENABLED: 'true' };
/** Each call moves the clock by `took`; the clock of the step is read from it. */
async function clocked<T>(took: number, f: (tick: () => void) => Promise<T>): Promise<T> {
  const real = Date.now;
  let now = real();
  Date.now = () => now;
  try { return await f(() => { now += took; }); } finally { Date.now = real; }
}
const seatRecord = (cp: DebateCheckpoint) => cp.panel_judgments.map(j => JSON.stringify([j.seat, j.removed, j.verdict_ledger, j.verdict_tag, j.conversation_messages]));

test('SP-15: the parts of a judge in one step, or cut after any part: the same requests and the same sheet', async () => {
  const seatsOf = () => checkpoint([pendingSeat('sol'), pendingSeat('spark')]);
  let one: any[] = [], oneByOne: any;
  await withEnv(ON, async () => { oneByOne = await walk(seatsOf(), transports(honest, one)); });
  const asked = (l: any[]) => l.map(r => JSON.stringify([r.seat, r.stage, r.messages])).sort();
  await withEnv(GO_ON, async () => {
    // 1 ms a call: one step. Longer calls cut the step after one, two, three parts and so on.
    for (const [took, steps] of [[1, 1], [600_000, N], [260_000, Math.ceil(N / 1)], [130_000, Math.ceil(N / 2)], [90_000, Math.ceil(N / 3)]]) {
      const seen: any[] = [];
      const r = await clocked(took, tick => walk(seatsOf(), transports((q, ids) => { tick(); return reply(ids); }, seen)));
      assert.equal(r.path.filter(p => p === 'PANEL_JUDGING_CALL2').length, steps, `${took} ms`);
      assert.deepEqual(asked(seen), asked(one));
      assert.deepEqual(seatRecord(r.cp), seatRecord(oneByOne.cp));
      assert.equal(r.cp.call_costs.length, seen.length);
    }
  });
});

test('SP-16: a part begun beside the clock without a reply is asked anew in the next step, and still has its two attempts there', async () => {
  await withEnv(GO_ON, async () => {
    for (const [times, removed] of [[1, false], [2, false], [3, true]] as const) {
      let n = 0;
      const seen: any[] = [];
      const r = await walk(checkpoint([pendingSeat('sol')]), transports((q, ids) => (q.stage.includes('PART2') && n++ < times ? new Error('step_deadline_exceeded') : reply(ids)), seen));
      assert.equal(r.cp.panel_judgments[0].removed, removed, `${times}`);
      const two = seen.filter(s => s.stage.includes('PART2')).map(s => s.stage.replace('PANEL_JUDGING_CALL2_', ''));
      assert.deepEqual(two, ['PART2', 'PART2', 'PART2_RETRY'].slice(0, Math.min(times + 1, 3)));
      assert.equal(r.cp.call_costs.length, seen.length, 'a call without a reply keeps its cost row');
    }
  });
});

test('SP-16b: a part lost for another reason than the clock has used its first attempt: one more, then a failed judge', async () => {
  await withEnv(GO_ON, async () => {
    for (const [times, removed] of [[1, false], [2, true]] as const) {
      let n = 0;
      const seen: any[] = [];
      const r = await walk(checkpoint([pendingSeat('sol')]), transports((q, ids) => (q.stage.includes('PART2') && n++ < times ? new Error('HTTP 500') : reply(ids)), seen));
      assert.equal(r.cp.panel_judgments[0].removed, removed, `${times}`);
      const two = seen.filter(s => s.stage.includes('PART2')).map(s => s.stage.replace('PANEL_JUDGING_CALL2_', ''));
      assert.deepEqual(two, ['PART2', 'PART2_RETRY']);
      assert.equal(r.cp.call_costs.length, seen.length);
    }
  });
});

test('SP-16c: a ruling sent back beside the clock and cut by it is sent back once more in the next step; cut there too, the grades stand as cast', async () => {
  await withEnv({ ...WEIGH, JUDGE_GOES_ON_WITH_PARTS_ENABLED: 'true' }, async () => {
    for (const times of [1, 2]) {
      let n = 0;
      const seen: any[] = [];
      const judge: Judge = (req, ids) =>
        req.stage.endsWith('_RULINGS')
          ? n++ < times ? (new Error('step_deadline_exceeded') as any) : reply(['P1'], {}, evenCols())
          : reply(ids, {}, { ...evenCols(), P1: entry('P1', 'UNDERDETERMINED') });
      const r = await walk(checkpoint([pendingSeat('sol')]), transports(judge, seen));
      assert.equal(seen.filter(s => s.stage.endsWith('_RULINGS')).length, 2);
      const c = r.cp.panel_judgments[0].verdict_ledger!.collisions.find(x => x.id === 'P1')!;
      assert.equal(Boolean(c.weigh_first_lacks?.length), times === 2);
      assert.equal(r.cp.panel_judgments[0].removed, false);
      assert.equal(r.cp.call_costs.length, seen.length);
    }
  });
});

test('SP-17: a judge that fails goes to the reserve; the finished sheet of the other stands and is not asked again', async () => {
  await withEnv(GO_ON, async () => {
    const cp = checkpoint([pendingSeat('sol'), pendingSeat('spark')]);
    (cp.seats as any).reserve = { seat: 'terra', fam: 'openai', api_model: 'model-terra', active: true };
    const t = transports((req, ids) => (req.seat === 'spark' ? '' : reply(ids)));
    let c = await stagePanelJudgingCall2(cp, t);
    assert.equal(c.stage_cursor, 'PANEL_JUDGING_CALL2');
    c = await stagePanelJudgingCall2(c, t);
    assert.equal(c.stage_cursor, 'PANEL_RESERVE_SUB');
    const [a, b] = c.pending_panel_sub!.slot_outcomes!;
    assert.deepEqual([...a!.verdict_ledger!.links, ...a!.verdict_ledger!.answer_checks, ...a!.verdict_ledger!.collisions].map(x => x.id), ALL);
    assert.equal(b, null);
  });
});
