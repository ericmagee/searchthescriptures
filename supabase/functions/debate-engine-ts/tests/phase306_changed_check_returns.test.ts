/**
 * A judge that changes an answer check gets back, once, its own presses that no longer agree with that check, and a veto
 * of a MEETS goes to its judge (Wall 20876). On 12-28 Terra 6.1 changed Luke 1:15 to MEETS and C4 stayed undecided for that
 * one miss; Spark 1.3 changed 2 Samuel 7:12 and Hebrews 7:10 to MISSES and its presses stayed STANDS. Asked for both sides.
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase306_changed_check_returns.test.ts
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { stagePanelOversightAnswers } from '../orchestrator/stages_panel.ts';
import { applyReconsiderationAndOversight } from '../core/verdict_ledger.ts';
import { changedCheckItem, pressesOfChangedChecks } from '../core/changed_checks.ts';

const NAME = 'CHANGED_CHECK_RETURNS_ENABLED';
async function on<T>(value: string, run: () => Promise<T> | T): Promise<T> {
  const before = process.env[NAME];
  process.env[NAME] = value;
  try { return await run(); } finally { if (before === undefined) delete process.env[NAME]; else process.env[NAME] = before; }
}

type Side = 'DEFENDER' | 'CHALLENGER';
const KJV: Record<string, string> = {
  'Matthew 1:20': 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
  'Luke 1:15': "For he shall be great in the sight of the Lord, and shall drink neither wine nor strong drink; and he shall be filled with the Holy Ghost, even from his mother's womb.",
  'Hebrews 7:14': 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
};
const layers = (l4 = 'The rows as quoted carry this grade.') => ({
  l1: `Matthew 1:20 "${KJV['Matthew 1:20']}"`,
  l2: 'gennao (G1080), to procreate',
  l3: `Hebrews 7:14 "${KJV['Hebrews 7:14']}"`,
  links: { l1: 'Matthew 1:20 names what is conceived.', l2: 'G1080 is the word behind conceived.', l3: 'Hebrews 7:14 names the tribe.' },
  l4,
  statement: 'The quoted rows carry this grade.',
});

interface Case { from?: string; to?: string; press?: string; reason?: string; checkLink?: string; conceded?: boolean; alsoAnswered?: boolean; second?: object | null | 'fails'; setting?: string }

async function play(side: Side, o: Case = {}) {
  const [own, L] = side === 'DEFENDER' ? ['DR3', 'D'] : ['CR3', 'C'];
  const answer = 'The same angel names his father Zacharias beside that filling.';
  const from = o.from ?? 'MISSES', to = o.to ?? 'MEETS';
  const press = { id: 'P1', def_link: side === 'DEFENDER' ? `${L}4` : null, chal_link: side === 'CHALLENGER' ? `${L}4` : null, verse: 'Matthew 1:20' };
  const ledger = {
    links: ['1', '4'].map(n => ({ id: L + n, side, status: o.conceded && n === '4' ? 'CONCEDED' : 'STANDS', reason: 'r', layers: layers() })),
    answer_checks: [{ id: 'V1', side, verse: 'Luke 1:15', grade: from, quoted_answer: answer, layers: layers() }],
    collisions: [
      { ...press, grade: o.press ?? 'UNDERDETERMINED', reason: o.reason ?? 'OPEN: the filling press remains unmet.', layers: layers() },
      { ...press, id: 'P2', def_link: press.def_link && `${L}1`, chal_link: press.chal_link && `${L}1`, grade: o.press ?? 'UNDERDETERMINED', reason: 'OPEN: another matter.', layers: layers() },
    ],
  };
  const pages: string[] = [];
  const llm = { call: async (req: { messages: Array<{ role: string; content: string }>; stage: string }) => {
    pages.push(req.messages[req.messages.length - 1].content);
    if (pages.length === 1) {
      return { usage: {}, cost_usd: 0, text: JSON.stringify({ oversight_answers: [
        { item_id: 'V1', answer: 'CORRECTED', grade: to, quoted_answer: answer, words: `[${own}] "${answer}" is its answer.`, layers: layers() },
        ...(o.alsoAnswered ? [{ item_id: 'P1', answer: 'KEPT', words: 'OPEN: it stays open.', layers: layers() }] : []),
      ], result_statement: 'The result, in my words.' }) };
    }
    if (o.second === 'fails') throw new Error('Upstream 502');
    return { usage: {}, cost_usd: 0, text: JSON.stringify({ oversight_answers: o.second === null ? [] : [{ item_id: 'P1', answer: 'CORRECTED', grade: 'STANDS', words: 'The answer meets the press.', layers: layers('The link stands as answered.'), ...(o.second as object || {}) }], result_statement: 'The result, in my words.' }) };
  } };
  const text = `${answer}`;
  const finding = (item_id: string, kind: string, current_grade: string) => ({ seat: 'terra', item_id, kind, current_grade, verdict: 'VETO', reason: 'the finding', layers: layers() });
  let cp: any = {
    run_token: 'ODV1-p306', topic: 'a topic', stage_cursor: 'PANEL_OVERSIGHT_ANSWERS', wave_bj_phase: 'RECON_DONE',
    rounds: { CR1: text, CR2: text, CR3: text, CR4: text, DR1: text, DR2: text, DR3: text, DR4: text },
    canonical_checklist: {
      defender_links: [], challenger_links: [], collisions: [],
      pressed_verses: [{ id: 'V1', side, verse: 'Luke 1:15', means: '', target_link: o.checkLink ?? `${L}4` }],
    },
    bad_testimony_dashboard: {
      config: {}, phase2_judge_violations: { terra: [] },
      phase2_oversight_pending_findings: { terra: [finding('V1', 'answer_check', from), ...(o.alsoAnswered ? [finding('P1', 'collision', 'UNDERDETERMINED')] : [])] },
    },
    request: { bad_testimony_dashboard: { enabled: true, violationStatementsEnabled: true } },
    seats: { judges: [{ seat: 'terra', fam: 'openai', api_model: 'm' }], alternates: [] },
    panel_judgments: [
      { seat: 'terra', fam: 'openai', api_model: 'm', role: 'panel', raw_text: '', removed: false, verdict_ledger: ledger, conversation_messages: [{ role: 'system', content: 's' }] },
      { seat: 'other', fam: 'openai', api_model: 'm', role: 'panel', raw_text: 'its sheet', removed: false, verdict_ledger: structuredClone(ledger), conversation_messages: [] },
    ],
    call_costs: [], enforcer_log: [], flags: { enableFactualAppeal: false },
  };
  const db = { readVersesByRefs: async () => Object.entries(KJV).map(([ref, text]) => {
    const [, book, chapter, verse] = ref.match(/^(.*) (\d+):(\d+)$/)!;
    return { book, chapter: Number(chapter), verse: Number(verse), text };
  }) };
  return on(o.setting ?? 'true', async () => {
    let steps = 0;
    while (cp.stage_cursor === 'PANEL_OVERSIGHT_ANSWERS' && steps < 5) { cp = await stagePanelOversightAnswers(cp, { llm, db } as any); steps++; }
    const j = cp.panel_judgments[0];
    return { steps, pages, cp, grade: (id: string) => j.verdict_ledger.collisions.find((c: any) => c.id === id).grade, sheet: j.raw_text as string, violations: cp.bad_testimony_dashboard.phase2_judge_violations.terra };
  });
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`P306-1 ${side}: a miss that is gone returns the undecided press on its link, and no other`, async () => {
    const r = await play(side);
    assert.equal(r.steps, 2);
    assert.equal(r.pages.length, 2);
    assert.match(r.pages[1], /ITEM P1 \(collision\) \| YOUR GRADE: UNDERDETERMINED \| YOUR CHECK V1 \(Luke 1:15\): MISSES, now MEETS\nYOUR REASON: OPEN: the filling press remains unmet\.\nYOUR CHECK AS IT NOW STANDS: (?:\[L1\] Matthew 1:20|\[[DC]R3\] "The same angel names his father Zacharias beside that filling\." is its answer\.)/);
    assert.doesNotMatch(r.pages[1], /ITEM P2|FINAL OVERSIGHT'S FINDING|OVERSIGHT VERDICT/);
    assert.equal(r.grade('P1'), 'STANDS');
    assert.equal(r.grade('P2'), 'UNDERDETERMINED');
    assert.match(r.sheet, /- V1: CORRECTED -> MEETS[\s\S]*- P1: CORRECTED -> STANDS/);
  });
  test(`P306-2 ${side}: a check that now misses returns the press that STANDS, though its reason names no miss`, async () => {
    const r = await play(side, { from: 'MEETS', to: 'MISSES', press: 'STANDS', reason: 'It stands.', second: { grade: 'UNDERDETERMINED', words: 'OPEN: the filling press is unmet.' } });
    assert.match(r.pages[1] ?? '', /YOUR GRADE: STANDS \| YOUR CHECK V1 \(Luke 1:15\): MEETS, now MISSES/);
    assert.equal(r.grade('P1'), 'UNDERDETERMINED');
  });
  test(`P306-3 ${side}: the judge may keep its grade`, async () => {
    const r = await play(side, { second: { answer: 'KEPT', grade: null, words: 'OPEN: another part stays unmet.' } });
    assert.equal(r.grade('P1'), 'UNDERDETERMINED');
    assert.equal(r.violations.length, 0);
  });
  test(`P306-4 ${side}: a press on another link that names the verse goes back too`, async () => {
    const r = await play(side, { checkLink: side === 'DEFENDER' ? 'D9' : 'C9', reason: "OPEN: Luke 1:15's filling press remains unmet." });
    assert.match(r.pages[1] ?? '', /ITEM P1 /);
    assert.doesNotMatch(r.pages[1] ?? '', /ITEM P2 /);
  });
  test(`P306-5 ${side}: nothing goes back where the grade agrees, the link is conceded, or the press was answered in the same reply`, async () => {
    assert.equal((await play(side, { press: 'STANDS' })).pages.length, 1);
    assert.equal((await play(side, { conceded: true })).pages.length, 1);
    assert.equal((await play(side, { alsoAnswered: true })).pages.length, 1);
    assert.equal((await play(side, { to: 'MISSES' })).pages.length, 1);
  });
  test(`P306-6 ${side}: no answer is charged as silence, a failed call is not, and the first answers stay`, async () => {
    const silent = await play(side, { second: null });
    assert.equal(silent.grade('P1'), 'UNDERDETERMINED');
    assert.match(silent.violations[0].what_it_did, /left the return for a changed check on P1 unanswered/);
    const failed = await play(side, { second: 'fails' });
    assert.equal(failed.steps, 2);
    assert.equal(failed.violations.length, 0);
    assert.match(failed.sheet, /- V1: CORRECTED -> MEETS/);
  });
  test(`P306-7 ${side}: with the setting off nothing goes back`, async () => {
    const r = await play(side, { setting: 'false' });
    assert.equal(r.pages.length, 1);
    assert.equal(r.grade('P1'), 'UNDERDETERMINED');
  });
  test(`P306-8 ${side}: a veto of a MEETS goes to its judge; without a reason it does not`, async () => {
    const ledger: any = { links: [], collisions: [], answer_checks: [{ id: 'V1', side, verse: 'Luke 1:15', grade: 'MEETS', layers: layers() }] };
    const findings = (value: string, reason: string) => on(value, () => applyReconsiderationAndOversight(
      ledger, 'sol', { items: [] } as any, [], [{ seat: 'sol', item_id: 'V1', verdict: 'VETO', reason, layers: layers() }] as any, undefined, undefined, { oversightFindingsToJudgeOnly: true },
    ).pending_oversight_findings!.map(f => `${f.item_id} ${f.current_grade}`));
    assert.deepEqual(await findings('true', 'the answer does not meet the press'), ['V1 MEETS']);
    assert.deepEqual(await findings('true', ''), []);
    assert.deepEqual(await findings('false', 'the answer does not meet the press'), []);
  });
  test(`P306-9 ${side}: the judge's own statement takes the grade it gives its link`, async () => {
    const { applyJudgeOversightAnswers } = await import('../core/verdict_ledger.ts');
    const id = side === 'DEFENDER' ? 'D1' : 'C1';
    const ledger: any = {
      links: [{ id, side, status: 'UNFOOTED_L4', reason: 'r', layers: layers() }], answer_checks: [], collisions: [],
      statement_answers: [{ side, point: 'STRONGEST', id, grade: 'UNFOOTED_L4', layers: layers('old') }, { side, point: 'WEAKEST', id, grade: 'NARROWED_SPARED', layers: layers('own') }],
    };
    const grades = (value: string) => on(value, () => applyJudgeOversightAnswers(
      ledger, [{ seat: 's', item_id: id, kind: 'link', current_grade: 'UNFOOTED_L4', verdict: 'VETO', reason: 'x' }],
      [{ item_id: id, answer: 'CORRECTED', grade: 'STANDS', words: 'It has its footing.', layers: layers('new') } as any],
    ).ledger.statement_answers!.map(s => `${s.grade} ${s.layers.l4}`));
    assert.deepEqual(await grades('true'), ['STANDS new', 'NARROWED_SPARED own']);
    assert.deepEqual(await grades('false'), ['UNFOOTED_L4 old', 'NARROWED_SPARED own']);
  });
  test(`P306-10 ${side}: two changed checks on one press are one item; a press without a stored reason has no empty line`, () => {
    const link = side === 'DEFENDER' ? 'D4' : 'C4';
    const sheet = (grade: string): any => ({
      links: [{ id: link, side, status: 'STANDS' }],
      answer_checks: ['V1', 'V2'].map((id, i) => ({ id, side, verse: `Luke 1:1${i + 3}`, grade, layers: { statement: `words of ${id}` } })),
      collisions: [{ id: 'P1', def_link: side === 'DEFENDER' ? link : null, chal_link: side === 'CHALLENGER' ? link : null, verse: 'Matthew 1:20', grade: 'STANDS' }],
    });
    const checklist: any = { collisions: [], pressed_verses: ['V1', 'V2'].map(id => ({ id, side, target_link: link })) };
    const back = pressesOfChangedChecks('s', sheet('MEETS'), sheet('MISSES'), checklist, new Set());
    assert.equal(back.length, 1);
    assert.equal(changedCheckItem(back[0]), [
      'ITEM P1 (collision) | YOUR GRADE: STANDS | YOUR CHECK V1 (Luke 1:13): MEETS, now MISSES | YOUR CHECK V2 (Luke 1:14): MEETS, now MISSES',
      'YOUR CHECK V1 AS IT NOW STANDS: words of V1',
      'YOUR CHECK V2 AS IT NOW STANDS: words of V2',
    ].join('\n'));
    assert.deepEqual(pressesOfChangedChecks('s', sheet('MEETS'), sheet('MEETS'), checklist, new Set()), []);
  });
  test(`P306-11 ${side}: every veto that becomes no finding is told, with its item, grade and reason`, () => {
    const id = side === 'DEFENDER' ? 'D1' : 'C1';
    const ledger: any = { links: [{ id, side, status: 'STANDS', layers: layers() }], collisions: [], answer_checks: [{ id: 'V1', side, verse: 'Luke 1:15', grade: 'MISSES', layers: layers() }] };
    const veto = (item_id: string, o: object = {}) => ({ seat: 'sol', item_id, verdict: 'VETO', reason: 'The answer names no row for this.', layers: layers(), ...o });
    const told = (...vetoes: object[]) => (applyReconsiderationAndOversight(ledger, 'sol', { items: [] } as any, [], vetoes as any, undefined, undefined, { oversightFindingsToJudgeOnly: true }).vetoes_without_finding || []).map(v => `${v.item_id} ${v.grade}: ${v.why} (${v.reason})`);
    assert.deepEqual(told(veto('V1')), []);
    assert.deepEqual(told(veto(id), veto('V1', { layers: undefined }), veto('V9'), veto(id, { seat: 'other' })), [
      `${id} STANDS: a veto of STANDS is not put to the judge (The answer names no row for this.)`, 'V1 MISSES: the veto lacks its four layers (The answer names no row for this.)', 'V9 : no such item on the sheet (The answer names no row for this.)',
    ]);
  });
}
