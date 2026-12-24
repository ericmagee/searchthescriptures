/**
 * Unfinished judge sheet (`WALL-18227`, words and rule draft 3, git 413241720; wrong answers WA01 to WA21, git 027a27f88).
 * Switch `UNFINISHED_SHEET_NOT_COUNTED_ENABLED`, default OFF. No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregatePanelOutcomes,
  applyUnfinishedSheetReply,
  buildUnfinishedSheetNotCountedLine,
  deriveSeatOutcome,
  dropConflictingDuplicateGrades,
  findUngradedChecklistItems,
  isSeatNotCounted,
  parseJudgeLedgerJson,
  renderLedgerMarkdown,
  unfinishedSheetNotCountedEnabled,
  type CanonicalChecklist,
  type FourLayers,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { pairPrimaryRemovedWithAlternates } from '../core/panel_pipeline.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import {
  stageAltCure,
  stagePanelCuring,
  stagePanelLayersSecondJudging,
  stagePanelUnfinishedSheet,
} from '../orchestrator/stages_panel.ts';
import { buildUnfinishedSheetUserPrompt, buildVerdictLedgerRetryUserPrompt } from '../prompts/panel_prompts.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, OrchestratorTransports } from '../orchestrator/types.ts';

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
const layers = (a = 'Romans 1:3', b = 'Acts 2:30'): FourLayers => ({
  l1: q(a),
  l2: 'NOT LAID',
  l3: q(b),
  links: { l1: 'States the seed of David according to the flesh.', l3: 'States the fruit of his loins.' },
  l4: 'The quoted rows carry the ruling.',
});

const CHECKLIST = {
  defender_links: [
    { id: 'D1', claim: 'Seed of David according to the flesh.', is_keystone: false },
    { id: 'D2', claim: 'Joseph is the named father.', is_keystone: false },
    { id: 'DK', claim: 'Christ had a father according to the flesh.', is_keystone: true },
  ],
  challenger_links: [
    { id: 'C1', claim: 'Mary knew not a man.', is_keystone: false },
    { id: 'CK', claim: 'No father according to the flesh.', is_keystone: true },
  ],
  pressed_verses: [
    { id: 'V5', side: 'DEFENDER', verse: 'Matthew 1:18' },
    { id: 'V21', side: 'DEFENDER', verse: 'Luke 1:34' },
    { id: 'V30', side: 'CHALLENGER', verse: 'Romans 1:3' },
  ],
  collisions: [
    { id: 'P1', def_link: 'D1', chal_link: 'C1', verse: 'Matthew 1:18', target_side: 'DEFENDER' },
    { id: 'P7', def_link: 'D2', chal_link: 'CK', verse: 'Romans 1:3', target_side: 'CHALLENGER' },
  ],
} as unknown as CanonicalChecklist;

const link = (id: string, side: string, status = 'STANDS') => ({ id, side, status, layers: layers() });
const ans = (id: string, side: string, verse: string, grade: unknown = 'MEETS') => ({
  id, side, verse, grade, reason: 'The rows laid meet it.', layers: layers(verse, 'Acts 2:30'),
});
const col = (id: string, side: string, d: string, c: string, verse: string, grade: unknown = 'STANDS') => ({
  id, target_side: side, def_link: d, chal_link: c, verse, grade, reason: 'The rows do not exclude the link.',
  layers: layers(verse, 'Acts 2:30'),
});
const right = () => ({
  links: [link('D2', 'DEFENDER')] as any[],
  answer_checks: [ans('V5', 'DEFENDER', 'Matthew 1:18'), ans('V30', 'CHALLENGER', 'Romans 1:3')] as any[],
  collisions: [
    col('P1', 'DEFENDER', 'D1', 'C1', 'Matthew 1:18'),
    col('P7', 'CHALLENGER', 'D2', 'CK', 'Romans 1:3'),
  ] as any[],
});
/** What the judge gave before: every item but D2, V5, V30, P1 and P7. */
const partial = () => ({
  links: [link('D1', 'DEFENDER'), link('DK', 'DEFENDER'), link('C1', 'CHALLENGER'), link('CK', 'CHALLENGER')] as any[],
  answer_checks: [ans('V21', 'DEFENDER', 'Luke 1:34')] as any[],
  collisions: [] as any[],
});
const whole = () => {
  const p = partial();
  const r = right();
  return {
    links: [...p.links, ...r.links],
    answer_checks: [...p.answer_checks, ...r.answer_checks],
    collisions: [...r.collisions],
  };
};
const read = (o: unknown): VerdictLedger =>
  parseJudgeLedgerJson(JSON.stringify(o), CHECKLIST, { noDefaultGradeOnInvalid: true })!;
const ask = (rawReply: string) => {
  const ledger = read(partial());
  const asked = findUngradedChecklistItems(ledger, CHECKLIST);
  return { asked, ledger, ...applyUnfinishedSheetReply({ ledger, checklist: CHECKLIST, asked, rawReply }) };
};
const missingIds = (rawReply: string) => ask(rawReply).still_missing.map(m => m.id).join(',');

async function withEnv(vars: Record<string, string>, fn: () => Promise<void> | void) {
  const prev = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try {
    await fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}
const ON = { UNFINISHED_SHEET_NOT_COUNTED_ENABLED: 'true' };

test('US-1: the switch is OFF by default and only a plain yes turns it on', () => {
  assert.equal(unfinishedSheetNotCountedEnabled({}), false);
  for (const v of ['', '0', 'false', 'off', 'no', 'maybe']) {
    assert.equal(unfinishedSheetNotCountedEnabled({ UNFINISHED_SHEET_NOT_COUNTED_ENABLED: v }), false, v);
  }
  assert.equal(unfinishedSheetNotCountedEnabled({ UNFINISHED_SHEET_NOT_COUNTED_ENABLED: 'true' }), true);
});

test('US-2: the message lists the items in checklist order and opens as the present send-back opens', () => {
  const asked = findUngradedChecklistItems(read(partial()), CHECKLIST);
  assert.deepEqual(asked.map(a => a.id), ['D2', 'V5', 'V30', 'P1', 'P7']);
  for (const [phase2, n5] of [[false, false], [true, false], [true, true]] as const) {
    const msg = buildUnfinishedSheetUserPrompt(asked, phase2, n5);
    const present = buildVerdictLedgerRetryUserPrompt([], phase2, { n5Active: n5 });
    const at = msg.indexOf('YOUR SHEET IS NOT FINISHED.');
    assert.ok(at > 0 && present.startsWith(msg.slice(0, at)), 'same opening as the present send-back');
    assert.equal(
      msg.slice(at),
      [
        'YOUR SHEET IS NOT FINISHED. These items of the shared checklist have no grade from you:',
        'Link D2',
        'Answer check V5 (Matthew 1:18)',
        'Answer check V30 (Romans 1:3)',
        'Collision P1 (Matthew 1:18)',
        'Collision P7 (Romans 1:3)',
        '',
        'Grade every item in this list. Return one strict JSON object that holds only these items, each in the form required before, with its `layers`: `{"links":[...],"answer_checks":[...],"collisions":[...]}`. Where the list has no item of a kind, that array is empty.',
        'Your other grades stay as given. Do not repeat them or change them.',
        'If an item in this list has no grade after this reply, your sheet is not counted.',
      ].join('\n'),
    );
  }
});

test('US-3: the 21 wrong answers of W3', () => {
  assert.equal(missingIds(JSON.stringify(right())), '', 'the right reply is whole');
  const at = { V5: 0, V30: 1 } as const;
  for (const id of ['V5', 'V30'] as const) {
    const withGrade = (g: unknown, extra: object = {}) => {
      const r = right();
      r.answer_checks[at[id]] = { ...r.answer_checks[at[id]], grade: g, ...extra };
      return JSON.stringify(r);
    };
    assert.equal(missingIds(withGrade('')), id, `WA01 ${id}`);
    assert.equal(missingIds(withGrade(null)), id, `WA02 ${id}`);
    assert.equal(missingIds(withGrade(undefined)), id, `WA03 ${id}`);
    assert.equal(missingIds(withGrade('STANDS')), id, `WA04 ${id}`);
    for (const w of ['PARTLY MEETS', 'N/A', 'UNGRADED', 'SEE ABOVE', 'MEETS/MISSES']) {
      assert.equal(missingIds(withGrade(w)), id, `WA06 ${id} ${w}`);
    }
    assert.equal(missingIds(withGrade('', { reason: 'I grade this MEETS' })), id, `WA07 ${id}`);
  }
  for (const [i, id] of [[0, 'P1'], [1, 'P7']] as const) {
    const wa05 = right();
    wa05.collisions[i].grade = 'MEETS';
    assert.equal(missingIds(JSON.stringify(wa05)), id, `WA05 ${id}`);
  }

  const wa08 = right();
  wa08.answer_checks.push(ans('V21', 'DEFENDER', 'Luke 1:34', 'MISSES'));
  const r08 = ask(JSON.stringify(wa08));
  assert.equal(r08.still_missing.length, 0, 'WA08');
  assert.equal(r08.ledger.answer_checks.find(a => a.id === 'V21')!.grade, 'MEETS', 'WA08: an earlier grade stands');
  assert.equal(r08.ledger.answer_checks.filter(a => a.id === 'V21').length, 1);

  const wa09 = right();
  wa09.answer_checks.splice(1, 1);
  assert.equal(missingIds(JSON.stringify(wa09)), 'V30', 'WA09');
  const wa10 = right();
  wa10.links = [];
  wa10.answer_checks.splice(0, 1);
  assert.equal(missingIds(JSON.stringify(wa10)), 'D2,V5', 'WA10');

  const wa11 = right();
  wa11.answer_checks.push(ans('V99', 'DEFENDER', 'Luke 1:34'));
  const r11 = ask(JSON.stringify(wa11));
  assert.equal(r11.still_missing.length, 0, 'WA11');
  assert.ok(!r11.ledger.answer_checks.some(a => a.id === 'V99'), 'WA11: V99 is not entered');

  const wa12 = right();
  wa12.answer_checks[0].id = 'V05';
  assert.equal(missingIds(JSON.stringify(wa12)), 'V5', 'WA12');
  const wa13 = right();
  wa13.answer_checks[0].id = ' v5 ';
  assert.equal(missingIds(JSON.stringify(wa13)), '', 'WA13');
  const wa14 = right();
  wa14.answer_checks.push(wa14.collisions.shift());
  assert.equal(missingIds(JSON.stringify(wa14)), 'P1', 'WA14');
  assert.equal(missingIds('{"links":[],"answer_checks":[],"collisions":[]}'), 'D2,V5,V30,P1,P7', 'WA15');
  const wa16 = right();
  wa16.links[0].layers = {} as any;
  assert.equal(missingIds(JSON.stringify(wa16)), '', 'WA16: missing layers are under their own rule');

  for (const [kind, i, id, other] of [
    ['answer_checks', 0, 'V5', 'MISSES'],
    ['answer_checks', 1, 'V30', 'MISSES'],
    ['collisions', 0, 'P1', 'UNDERDETERMINED'],
  ] as const) {
    const twice = right();
    twice[kind].push({ ...twice[kind][i], grade: other });
    assert.equal(missingIds(JSON.stringify(twice)), id, `WA17 ${id}`);
    const same = right();
    same[kind].push({ ...same[kind][i] });
    assert.equal(missingIds(JSON.stringify(same)), '', `the same grade twice is one grade: ${id}`);
  }

  const r18 = ask(JSON.stringify({ ...right(), error: 'This sheet is not complete.' }));
  assert.equal(r18.still_missing.length, 0, 'WA18');
  assert.equal(r18.reply_note, 'error: This sheet is not complete.', 'WA18: the note is kept to be printed');

  const full19 = JSON.stringify(right());
  assert.equal(missingIds(full19.slice(0, full19.indexOf('"P7"') + 60)), 'P7', 'WA19: whole items of a cut reply');
  assert.equal(missingIds('Here it is:\n```json\n' + full19.slice(0, full19.indexOf('"P7"') + 60)), 'P7', 'WA19 in a fence');

  const wa20 = right();
  wa20.answer_checks[0].side = 'CHALLENGER';
  wa20.collisions[0].target_side = 'CHALLENGER';
  const r20 = ask(JSON.stringify(wa20));
  assert.equal(r20.still_missing.length, 0, 'WA20');
  assert.equal(r20.ledger.answer_checks.find(a => a.id === 'V5')!.side, 'DEFENDER', 'WA20: the checklist decides the side');
  assert.equal(r20.ledger.collisions.find(c => c.id === 'P1')!.target_side, 'DEFENDER');
  assert.equal(missingIds('Here are the grades.\n```json\n' + full19 + '\n```'), '', 'WA21');
});

test('US-4: one blank of each kind on each side is found; an item is not charged twice; the line names both sides', () => {
  for (const [kind, id, side] of [
    ['links', 'D2', 'DEFENDER'], ['links', 'C1', 'CHALLENGER'],
    ['answer_checks', 'V5', 'DEFENDER'], ['answer_checks', 'V30', 'CHALLENGER'],
    ['collisions', 'P1', 'DEFENDER'], ['collisions', 'P7', 'CHALLENGER'],
  ] as const) {
    const s: any = whole();
    s[kind] = s[kind].filter((x: any) => x.id !== id);
    const miss = findUngradedChecklistItems(read(s), CHECKLIST);
    assert.deepEqual(miss.map(m => [m.id, m.side]), [[id, side]]);
    assert.equal(buildUnfinishedSheetNotCountedLine(miss), `NOT COUNTED: 1 ITEMS WITHOUT A GRADE: ${side}: ${id}`);
  }
  assert.deepEqual(findUngradedChecklistItems(read(whole()), CHECKLIST), []);
  const w = read(whole());
  assert.equal(dropConflictingDuplicateGrades(w), w, 'a sheet with no conflict is returned as it is');
  assert.equal(
    buildUnfinishedSheetNotCountedLine(findUngradedChecklistItems(read(partial()), CHECKLIST)),
    'NOT COUNTED: 5 ITEMS WITHOUT A GRADE: DEFENDER: D2, V5, P1 | CHALLENGER: V30, P7',
  );
});

// --- the steps -------------------------------------------------------------------------------

type Reply = string | Error;
function transports(replies: Record<string, Reply[]>, seen: any[] = []): OrchestratorTransports {
  return {
    llm: {
      call: async (req: any) => {
        seen.push(req);
        const next = (replies[`${req.stage}:${req.seat}`] || replies[req.stage] || []).shift();
        if (next === undefined) throw new Error(`Unexpected call ${req.stage}:${req.seat}`);
        if (next instanceof Error) throw next;
        return { text: next, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cost_usd: 0, elapsed_ms: 1 };
      },
    },
    db: {
      readVersesByRefs: async (refs: any[]) =>
        (refs || [])
          .map(r => ({ ...r, text: KJV[`${r.book}|${r.chapter}|${r.verse}`] }))
          .filter(r => r.text),
    },
  } as unknown as OrchestratorTransports;
}
function seatOf(seat: string, sheet: any, pending = false): JudgeSeatOutcome {
  const ledger = read(sheet);
  const d = deriveSeatOutcome(ledger);
  return {
    seat, fam: 'openai', api_model: `model-${seat}`, role: 'panel',
    raw_text: renderLedgerMarkdown(seat, ledger, d),
    verdict_tag: d.verdict_tag, framework_verdict: d.verdict_tag,
    defense_standing: d.defense_standing, challenge_standing: d.challenge_standing,
    conceded_links: d.conceded_links, challenger_conceded_links: d.challenger_conceded_links,
    engine_result_word: d.result_word, finish_reason: 'stop', drv_items: [], drv_uncured: 0,
    cure_skipped_trial_only: false, cure_llm_called: false, fum_called: false, removed: false,
    verdict_ledger: ledger, derived_outcome: d,
    step2_pending_defects: pending ? [{ item_id: 'D2', code: 'MISSING_ITEM', reason: 'D2 is missing' }] : null,
    conversation_messages: [{ role: 'user', content: 'JUDGE' }, { role: 'assistant', content: 'SHEET' }],
  } as unknown as JudgeSeatOutcome;
}
function checkpoint(outs: JudgeSeatOutcome[], o: { violations?: boolean; layers?: boolean } = {}): DebateCheckpoint {
  const cfg = o.violations ? { enabled: true, violationStatementsEnabled: true } : { enabled: false };
  return {
    run_token: 'ODV1-test-us',
    request: {
      topic: 'Did Christ have a father according to the flesh?',
      judges_layers_rule: { enabled: Boolean(o.layers), consequence_enabled: Boolean(o.layers) },
      bad_testimony_dashboard: cfg,
    },
    flags: { lazy_accept: false },
    seats: {
      defender: { seat: 'x', fam: 'openai', api_model: 'x' }, challenger: { seat: 'y', fam: 'openai', api_model: 'y' },
      judges: outs.map(j => ({ seat: j.seat, fam: j.fam, api_model: j.api_model, active: true })),
      reserve: null, alternates: [], enforcer: null, enforcer2: null, single_judge: null,
    },
    rounds: {
      cr1: `D1. ${q('Romans 1:3')} ${q('Acts 2:30')} ${q('Matthew 1:20')}`, dr1: `C1. ${q('Matthew 1:18')} ${q('Luke 1:34')}`,
      cr2: q('Romans 1:3'), dr2: q('Matthew 1:18'), cr3: q('Acts 2:30'), dr3: q('Luke 1:34'),
      cr4: q('Romans 1:3'), dr4: q('Matthew 1:18'),
    },
    canonical_checklist: CHECKLIST,
    panel_judgments: outs, alt1_judgments: [], alt2_judgments: [], alt3_judgments: [],
    call_costs: [], enforcer_log: [], posture_exchanges: {}, posture_accepted: {}, stage_cursor: 'PANEL_CURING',
  } as unknown as DebateCheckpoint;
}
async function walk(cp: DebateCheckpoint, t: OrchestratorTransports, path: string[] = []) {
  for (let i = 0; i < 12; i++) {
    path.push(cp.stage_cursor);
    if (cp.stage_cursor === 'PANEL_CURING') cp = await stagePanelCuring(cp, t);
    else if (cp.stage_cursor === 'PANEL_UNFINISHED_SHEET') cp = await stagePanelUnfinishedSheet(cp, t);
    else if (cp.stage_cursor === 'PANEL_LAYERS_SECOND_JUDGING') cp = await stagePanelLayersSecondJudging(cp, t);
    else return { cp, path };
  }
  throw new Error(`no end: ${path.join(' > ')}`);
}
const EMPTY = '{"links":[],"answer_checks":[],"collisions":[]}';

test('US-5: an unfinished sheet is asked once more in its own step, in both settings; whole = counted, else not counted', async () => {
  for (const violations of [false, true]) {
    await withEnv(ON, async () => {
      const seen: any[] = [];
      const good = await walk(
        checkpoint([seatOf('sol', whole()), seatOf('spark', partial(), true)], { violations }),
        transports({ PANEL_CURING_STEP2_RETRY: [EMPTY], PANEL_UNFINISHED_SHEET: [JSON.stringify(right())] }, seen),
      );
      assert.equal(good.path.slice(0, 3).join('>'), 'PANEL_CURING>PANEL_UNFINISHED_SHEET>PANEL_CURING');
      assert.equal(seen.length, 2, 'one present send-back and one further ask, no call for the whole sheet');
      assert.ok(seen[1].messages.at(-1).content.includes('Link D2\nAnswer check V5 (Matthew 1:18)'));
      const j = good.cp.panel_judgments[1];
      assert.equal(j.removed, false, j.removed_reason || '');
      assert.deepEqual(findUngradedChecklistItems(j.verdict_ledger, CHECKLIST), []);
      assert.deepEqual(j.unfinished_sheet!.filled_ids, ['D2', 'V5', 'V30', 'P1', 'P7']);
      assert.ok(!j.raw_text.includes('NOT COUNTED'));

      const bad = await walk(
        checkpoint([seatOf('sol', whole()), seatOf('spark', partial(), true)], { violations }),
        transports({ PANEL_CURING_STEP2_RETRY: [EMPTY], PANEL_UNFINISHED_SHEET: [EMPTY.replace('{', '{"error":"Too long.",')] }),
      );
      const n = bad.cp.panel_judgments[1];
      const line = 'NOT COUNTED: 5 ITEMS WITHOUT A GRADE: DEFENDER: D2, V5, P1 | CHALLENGER: V30, P7';
      assert.equal(n.removed, true);
      assert.equal(n.not_counted_unfinished_sheet_line, line);
      assert.ok(n.raw_text.includes(line), 'the sheet is printed under its line');
      assert.ok(n.raw_text.includes('V21'), 'the sheet is printed whole');
      assert.ok(n.raw_text.includes("NOTE IN THE JUDGE'S REPLY TO THE UNGRADED ITEMS: error: Too long."));
      assert.ok(isSeatNotCounted(n));
      assert.equal(bad.cp.panel_judgments[0].removed, false);
      const alt = { ...seatOf('luna', whole()), role: 'alternate' } as JudgeSeatOutcome;
      assert.equal(pairPrimaryRemovedWithAlternates([n], [alt])[0]?.alternate ?? null, null, 'no spare is paired with it');
    });
  }
});

test('US-6: a call with no reply is made once more in a further step, then the judge is a failed judge', async () => {
  await withEnv(ON, async () => {
    const once = await walk(
      checkpoint([seatOf('spark', partial(), true)]),
      transports({
        PANEL_CURING_STEP2_RETRY: [EMPTY],
        PANEL_UNFINISHED_SHEET: [new Error('timeout')],
        PANEL_UNFINISHED_SHEET_RETRY: [JSON.stringify(right())],
      }),
    );
    assert.equal(
      once.path.slice(0, 4).join('>'),
      'PANEL_CURING>PANEL_UNFINISHED_SHEET>PANEL_UNFINISHED_SHEET>PANEL_CURING',
    );
    assert.equal(once.cp.panel_judgments[0].removed, false);
    const twice = await walk(
      checkpoint([seatOf('sol', whole()), seatOf('spark', partial(), true)]),
      transports({
        PANEL_CURING_STEP2_RETRY: [EMPTY],
        PANEL_UNFINISHED_SHEET: [' '],
        PANEL_UNFINISHED_SHEET_RETRY: [new Error('timeout')],
      }),
    );
    const f = twice.cp.panel_judgments[1];
    assert.equal(f.removed, true);
    assert.ok(f.removed_reason!.startsWith('NOT COMPLETE: unfinished sheet call failed twice'));
    assert.equal(isSeatNotCounted(f), false, 'a failed judge is not a not counted judge: a spare may sit');
    assert.equal(f.engine_result_word, null);
  });
});

test('US-7: a failed present send-back also leads to the ask; faults of form on a whole sheet are handled as today', async () => {
  await withEnv(ON, async () => {
    for (const violations of [false, true]) {
      const r = await walk(
        checkpoint([seatOf('sol', whole()), seatOf('spark', partial(), true)], { violations }),
        transports({ PANEL_CURING_STEP2_RETRY: [new Error('down')], PANEL_UNFINISHED_SHEET: [JSON.stringify(right())] }),
      );
      assert.equal(r.cp.panel_judgments[1].removed, false);
      assert.deepEqual(r.cp.panel_judgments[1].phase2_unresolved_step2_defects || [], []);

      const faulty = right();
      faulty.collisions[0].reason = '';
      delete faulty.collisions[0].layers;
      faulty.collisions[0].grade = 'DEFENDER_LINK_BROKEN';
      const u = await walk(
        checkpoint([seatOf('sol', whole()), seatOf('spark', partial(), true)], { violations }),
        transports({ PANEL_CURING_STEP2_RETRY: [EMPTY], PANEL_UNFINISHED_SHEET: [JSON.stringify(faulty)] }),
      );
      const j = u.cp.panel_judgments[1];
      assert.equal(j.not_counted_unfinished_sheet, undefined, 'a fault of form is not a missing item');
      if (violations) {
        assert.equal(j.removed, false);
        assert.ok(j.phase2_unresolved_step2_defects!.some(d => d.item_id === 'P1'), 'the fault is recorded');
      } else {
        assert.equal(j.removed, true);
        assert.ok(j.removed_reason!.startsWith('STEP2_VALIDATION_FAILED: '), j.removed_reason || '');
      }
    }
  });
});

test('US-8: switch OFF: no further step, and an unfinished sheet is treated as before', async () => {
  const on = await walk(
    checkpoint([seatOf('sol', whole()), seatOf('spark', partial(), true)], { violations: true }),
    transports({ PANEL_CURING_STEP2_RETRY: [EMPTY] }),
  );
  assert.ok(!on.path.includes('PANEL_UNFINISHED_SHEET'));
  assert.equal(on.cp.panel_judgments[1].removed, false, 'the present fault: it is counted');
  assert.equal(on.cp.panel_judgments[1].unfinished_sheet, undefined);
  const off = await walk(
    checkpoint([seatOf('sol', whole()), seatOf('spark', partial(), true)]),
    transports({ PANEL_CURING_STEP2_RETRY: [EMPTY] }),
  );
  assert.ok(off.cp.panel_judgments.some(j => j.seat === 'spark' && j.removed && /STEP2_VALIDATION_FAILED/.test(j.removed_reason || '')));
});

test('US-9: an item graded twice with two grades is asked for; the sheet is not decided by its order', async () => {
  await withEnv(ON, async () => {
    const twice: any = whole();
    twice.answer_checks.push(ans('V30', 'CHALLENGER', 'Romans 1:3', 'MISSES'));
    const r = await walk(
      checkpoint([seatOf('spark', twice)]),
      transports({ PANEL_UNFINISHED_SHEET: [JSON.stringify({ links: [], answer_checks: [right().answer_checks[1]], collisions: [] })] }),
    );
    const v30 = r.cp.panel_judgments[0].verdict_ledger!.answer_checks.filter(a => a.id === 'V30');
    assert.deepEqual(v30.map(a => a.grade), ['MEETS']);
    assert.equal(r.cp.panel_judgments[0].removed, false);
  });
});

test('US-10: second judging: its sheet is asked for in a step of its own, then its layers send-back runs', async () => {
  await withEnv({ ...ON, JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, async () => {
    const start = (): DebateCheckpoint => {
      const j = seatOf('spark', whole());
      j.verdict_ledger = {
        ...j.verdict_ledger!,
        links: j.verdict_ledger!.links.map(l => (l.id === 'D1' ? { ...l, not_entered_no_layers: true } : l)) as any,
      };
      return { ...checkpoint([seatOf('sol', whole()), j], { layers: true }), stage_cursor: 'PANEL_LAYERS_SECOND_JUDGING' };
    };
    for (const [reply, removed] of [[JSON.stringify(right()), false], [EMPTY, true]] as const) {
      const seen: any[] = [];
      const r = await walk(
        start(),
        transports(
          {
            PANEL_LAYERS_SECOND_JUDGING: [JSON.stringify(partial())],
            PANEL_LAYERS_SECOND_STEP2_RETRY: [EMPTY],
            PANEL_UNFINISHED_SHEET: [reply],
            PANEL_LAYERS_SECOND_LAYERS_SENDBACK: ['{"items":[]}'],
          },
          seen,
        ),
      );
      assert.equal(
        r.path.slice(0, 3).join('>'),
        'PANEL_LAYERS_SECOND_JUDGING>PANEL_UNFINISHED_SHEET>PANEL_LAYERS_SECOND_JUDGING',
      );
      const j = r.cp.panel_judgments[1];
      assert.equal(j.second_judging_used, true);
      assert.ok(j.first_judging_sheet, 'the first sheet is kept');
      assert.equal(Boolean(j.not_counted_unfinished_sheet), removed);
      assert.equal(j.removed, removed, j.removed_reason || '');
      assert.ok(seen.find(s => s.stage === 'PANEL_UNFINISHED_SHEET').cache_key.includes(':judge2:'));
    }
  });
});

test('US-11: a seated alternate is asked in its own pass; not whole = not counted', async () => {
  await withEnv(ON, async () => {
    for (const [reply, removed] of [[JSON.stringify(right()), false], [EMPTY, true]] as const) {
      const alt = { ...seatOf('luna', partial(), true), role: 'alternate' } as JudgeSeatOutcome;
      let cp = {
        ...checkpoint([seatOf('sol', whole()), seatOf('spark', whole())], { violations: true }),
        stage_cursor: 'ALT_CURE',
        active_alt_pass: { pass_num: 1, stage_name: 'ALTERNATE_PASS_1', outcomes: [alt], completed_sub_stages: ['ALT_ACCEPT', 'ALT_JUDGE'] },
      } as unknown as DebateCheckpoint;
      const seen: any[] = [];
      const t = transports({ ALTERNATE_PASS_1_CURE_STEP2_RETRY: [EMPTY], ALTERNATE_PASS_1_UNFINISHED_SHEET: [reply] }, seen);
      cp = await stageAltCure(cp, t);
      cp = await stageAltCure(cp, t);
      const j = cp.active_alt_pass!.outcomes[0];
      assert.deepEqual(seen.map(s => s.stage), ['ALTERNATE_PASS_1_CURE_STEP2_RETRY', 'ALTERNATE_PASS_1_UNFINISHED_SHEET']);
      assert.equal(j.removed, removed);
      assert.equal(cp.stage_cursor, removed ? 'ALT_FINALIZE' : 'ALT_CURE');
    }
  });
});

test('US-12: count: the other two decide; if they differ, or fewer than two are left, there is no verdict', () => {
  const s = (seat: string, tag: string, word: string, extra: object = {}) => {
    const d = word === 'DEFENDER WINS' ? 'SELF-SUPPORTED' : 'COLLAPSED';
    const c = word === 'CHALLENGER WINS' ? 'SELF-SUPPORTED' : 'COLLAPSED';
    const n = (x: string) => (x === 'COLLAPSED' ? 2 : 0);
    return {
      seat, framework_verdict: tag, defense_standing: d, challenge_standing: c,
      conceded_links: n(d), challenger_conceded_links: n(c), engine_result_word: word, removed: false,
      raw_text: `[LEDGER DETAIL -- v0.73.17 | DEF ${d} (breaks=0, unfooted=0, conceded=${n(d)}, narrow_cap=0, KS=${n(d) ? 'BROKEN' : 'STANDS'}) | CHAL ${c} (breaks=0, unfooted=0, conceded=${n(c)}, narrow_cap=0)]`,
      ...extra,
    };
  };
  const out = { removed: true, not_counted_unfinished_sheet: true };
  const run = (js: any[]) =>
    runScorePanel({ run_token: 't', expected_panel_size: 3, cfo_sides: [], citation_check: null, judgments: js } as any);
  const agree = run([s('a', 'HELD', 'DEFENDER WINS'), s('b', 'HELD', 'DEFENDER WINS'), s('c', 'BROKEN', 'CHALLENGER WINS', out)]);
  assert.equal(agree.panel_verdict, 'HELD');
  assert.equal(agree.outcome, 'DEFENDER PREVAILS');
  const layersSame = (js: any[]) => {
    const swap = js.map(j => (j.not_counted_unfinished_sheet ? { ...j, not_counted_unfinished_sheet: undefined, not_counted_missing_layers: true } : j));
    assert.deepEqual({ ...run(js) }, { ...run(swap) }, 'both kinds of not counted seat are counted by one rule');
    return run(js);
  };
  const ref = layersSame([s('a', 'HELD', 'DEFENDER WINS'), s('b', 'BROKEN', 'CHALLENGER WINS'), s('c', 'HELD', 'DEFENDER WINS', out)]);
  assert.equal(ref.outcome, 'NO VERDICT');
  const words = layersSame([s('a', 'PARTIAL', 'CHALLENGER WINS'), s('b', 'PARTIAL', 'UNDERDETERMINED'), s('c', 'HELD', 'DEFENDER WINS', out)]);
  assert.equal(words.outcome, 'NO VERDICT', 'one verdict word with two result words is no verdict');
  const one = layersSame([s('a', 'HELD', 'DEFENDER WINS'), s('b', 'HELD', 'DEFENDER WINS', out), s('c', 'HELD', 'DEFENDER WINS', out)]);
  assert.equal(one.outcome, 'NO VERDICT', 'one judge left is no verdict');

  const clean = deriveSeatOutcome(read(whole()));
  const other = { ...clean, verdict_tag: 'BROKEN', result_word: 'UNDERDETERMINED' } as typeof clean;
  const agg = (d2: typeof clean) =>
    aggregatePanelOutcomes([
      { seat: 'a', removed: false, derived: clean },
      { seat: 'b', removed: false, derived: d2 },
      { seat: 'c', removed: true, not_counted_unfinished_sheet: true, derived: clean },
    ]).outcome;
  assert.equal(agg(other), 'NO VERDICT');
  assert.notEqual(agg(clean), 'NO VERDICT');
});
