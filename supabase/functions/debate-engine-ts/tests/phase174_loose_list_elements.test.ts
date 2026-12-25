/** A send-back reply whose list holds loose elements is asked once more; the flag of the second reader stands (Wall 18887 D 2, 18888 D 5). */
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';

process.env.ADMIN_STANDS_BY_NO_OBJECTION_ENABLED = 'true';
const stg: any = await import('../orchestrator/stages_dashboard.ts');

const REAL: string = JSON.parse(fs.readFileSync(new URL('./fixtures/sendback_loose_elements.json', import.meta.url), 'utf8')).text;
const LINES = ['parthenos means maiden who has not known a man.', 'parthenos means a maid shut in her house.'];
const V = 'Matthew 1:23 "Behold, a virgin shall be with child"';
const LAYERS = {
  l1: V, l2: 'G3933 parthenos: a maiden:--virgin.', l3: 'Luke 1:27 "To a virgin espoused to a man whose name was Joseph"', l4: 'The gloss adds words.',
  links: { l1: 'The verse holds the word.', l2: 'The entry gives the sense.', l3: 'The same word stands there.' },
};
const entry = (side: string, i: number) => ({
  run: 'R', side, round: side === 'DEFENDER' ? 'CR2' : 'DR2', opened_round: side === 'DEFENDER' ? 'CR2' : 'DR2', quote: LINES[i], class: 'CLASS 3',
  status_at_close: 'OPEN', curing_quote: null, reason: 'r', layers: LAYERS,
  card: {
    l1_verse: 'Matthew 1:23', l2_lexicon: { strong: 'G3933', served_gloss_check: 'OUTSIDE_SHEET', served_gloss_snippet: null }, l3_support: 'NONE_CITED',
    l4_footing: { tagged_l4: false, lower_layers_shown: 2, presupposes_final_answer: false, disputed_ground_used: null }, establishment: 'est.',
  },
});
const flag = (i: number) => ({ step1_idx: i, flag_type: 'FLAG_FALSE_POSITIVE', reason_code: 'LEXICON_IN_SHEET', evidence_quote: 'G3933 parthenos', explanation: 'x', layers: LAYERS });
const dec = (i: number, action: string) => ({ step1_idx: i, action, rationale: 'r', layers: LAYERS });
const loose = (i: number) => ['step1_idx', i, 'action', 'WITHDRAW', 'layers', 'l1', V];
const reply = (decisions: unknown[]) => JSON.stringify({ decisions, missed_class1_decisions: [] });

/** One reading after Round 2: two lines of one side found by the first reader, both flagged by the second, then the send-back replies. */
async function reading(side: string, sendBacks: string[]) {
  const asked: any[] = [];
  const own = `[L1] ${V}\n[L2] G3933 parthenos.\n${LINES.join('\n')}`;
  const cp: any = {
    run_token: 'ODV1-loose', stage_cursor: 'PHASE2_READINGS_R2_STEP1',
    request: { topic: 'T', bad_testimony_dashboard: { enabled: true, readingsEnabled: true, concedeByCountEnabled: true } },
    rounds: { CR1: 'c1', CR2: side === 'DEFENDER' ? own : 'c2', DR1: 'd1', DR2: side === 'CHALLENGER' ? own : 'd2' },
    l2_sheets: { C2: 'G3933 parthenos: a maiden:--virgin.' }, call_costs: [], bad_testimony_dashboard: null,
  };
  const t: any = {
    db: {},
    llm: {
      async call(req: any) {
        const out = (text: string) => ({ text, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, call_cost: 0 });
        if (req.stage.includes('_P1_')) return out(JSON.stringify({ entries: req.seat === 'btd_admin' ? LINES.map((_, i) => entry(side, i)) : [] }));
        if (req.stage.includes('_P2_')) return out(JSON.stringify({ flags: [flag(0), flag(1)], stands: [] }));
        if (req.stage.includes('_P3_')) { asked.push(req); return out(sendBacks[Math.min(asked.length, sendBacks.length) - 1]); }
        return out(JSON.stringify({ items: [], decisions: [], flags: [] }));
      },
    },
  };
  let st = await stg.stagePhase2ReadingsStep1(cp, t, 2, []);
  for (let i = 0; i < 6 && (i === 0 || st.bad_testimony_dashboard.phase2_pending_step); i++) st = await stg.stagePhase2ReadingsStep2(st, t, 2);
  const d = st.bad_testimony_dashboard;
  return { asked, d, ledger: d.phase2_ledger, p3: d.phase2_readings_by_round.R2, warnings: (d.warnings || []).join('\n') };
}

test('P174-1: the real reply of trial 3 holds one whole decision and 18 loose elements', () => {
  const obj = JSON.parse(REAL);
  assert.deepEqual(stg.looseListElements(obj), { loose: 18, whole: 1 });
  assert.deepEqual(stg.looseListElements({ decisions: [dec(0, 'KEEP')], missed_class1_decisions: [['a']] }), { loose: 1, whole: 1 });
  assert.deepEqual(stg.looseListElements({ decisions: [null, dec(0, 'KEEP')] }), { loose: 1, whole: 1 });
  assert.deepEqual(stg.looseListElements({}), { loose: 0, whole: 0 });
});

for (const side of ['DEFENDER', 'CHALLENGER']) {
  test(`P174-2 ${side}: whole replies are asked once, as before`, async () => {
    const r = await reading(side, [reply([dec(0, 'KEEP'), dec(1, 'WITHDRAW')])]);
    assert.equal(r.asked.length, 1);
    assert.ok(!r.warnings.includes('loose element'));
  });

  test(`P174-3 ${side}: a loose element is asked once more with the same words, and the whole second reply is taken`, async () => {
    const r = await reading(side, [reply([dec(0, 'KEEP'), ...loose(1)]), reply([dec(0, 'KEEP'), dec(1, 'WITHDRAW')])]);
    assert.equal(r.asked.length, 2);
    assert.deepEqual(r.asked[1].messages, r.asked[0].messages);
    assert.equal(r.ledger.filter((e: any) => e.quote === LINES[1]).length, 0, 'the withdrawn line is gone');
    assert.equal(r.ledger.find((e: any) => e.quote === LINES[0]).count, 0, 'flagged, kept: not counted');
    assert.ok(!r.warnings.includes('loose element'));
  });

  test(`P174-4 ${side}: two broken replies do not undo the reading; the flag stands and a warning is written`, async () => {
    const r = await reading(side, [reply([dec(0, 'WITHDRAW'), ...loose(1)]), reply([...loose(0), ...loose(1)])]);
    assert.equal(r.asked.length, 2);
    assert.equal(r.ledger.filter((e: any) => e.quote === LINES[0]).length, 0, 'the whole decision of the first reply is taken');
    const left = r.ledger.find((e: any) => e.quote === LINES[1]);
    assert.equal(left.status, 'DISPUTED');
    assert.equal(left.count, 0);
    assert.match(r.warnings, /loose element\(s\) of the decisions list not read; 1 whole decision\(s\) taken/);
    assert.equal(r.p3.p3_admin_sendback.attempt_status, 'OK');
  });
}
