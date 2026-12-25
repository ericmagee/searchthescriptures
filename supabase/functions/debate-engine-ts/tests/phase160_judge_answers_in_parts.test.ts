/**
 * Terra 6.1's report and violation answers in parts (Wall 18565 R6): the send-back lines and the violations go to a judge
 * that is asked in parts a few at a time, in one conversation, with the words of today. Every other judge is asked as before.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { resolveBadTestimonyDashboardConfig } from '../core/bad_testimony_dashboard.ts';
import { callInParts, inParts, joinReplies, ITEMS_PER_REQUEST } from '../orchestrator/parts_call.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { parseWaveBjJsonObject, stageAltCure, stagePanelCall1SendBack, stagePanelV2ViolationReply } from '../orchestrator/stages_panel.ts';
import { buildPhase2Call1SendBackPrompt, buildPhase2ViolationSendBackPrompt } from '../prompts/panel_prompts.ts';

process.env.JUDGE_SHEET_IN_PARTS_ENABLED = 'true';
process.env.JUDGE_SHEET_IN_PARTS_MODELS = 'gpt-6.1-terra';
const TERRA = 'gpt-6.1-terra-2026';
const OTHER = 'gpt-6.2-sol';

const viol = (num: number) => ({
  num, seat: 'terra', source: 'CODE', kind: 'unanswered_dispute', commitment: 4, commitment_sentence: 's', own_words: `w${num}`,
  what_it_did: 'd', why_breaks_rule: 'r', layers: null, item_id: `D${num}`, judge_action: 'DID NOT ANSWER',
});
const viols = (n: number) => Array.from({ length: n }, (_, i) => viol(i + 1)) as any[];
const nums = (text: string) => [...text.matchAll(/^VIOLATION (\d+):/gm)].map(m => Number(m[1]));

function checkpoint(model: string, over: Record<string, unknown>, dash: Record<string, unknown>, alternate = false): any {
  const cp = createInitialCheckpoint({
    topic: 'T', side: 'framework', defender_model: 'a', challenger_model: 'b',
    bad_testimony_dashboard: {
      enabled: true, acknowledgmentEnabled: true, statementEnabled: true,
      violationStatementsEnabled: true, statementHeldAgainstGradesEnabled: true,
    },
  } as any) as any;
  const seat = {
    seat: 'terra', fam: 'openai', api_model: model, role: 'panel', raw_text: '{}', verdict_tag: 'HELD', framework_verdict: 'HELD',
    defense_standing: 'STANDING', challenge_standing: 'STANDING', conceded_links: 0, challenger_conceded_links: 0, drv_items: [],
    drv_uncured: 0, cure_skipped_trial_only: true, cure_llm_called: false, fum_called: false, removed: false,
    verdict_ledger: { links: [], answer_checks: [], collisions: [] }, derived_outcome: null,
    conversation_messages: [{ role: 'system', content: 'sys' }], ...over,
  };
  return {
    ...cp, rounds: { CR1: 'x', DR1: 'y' }, canonical_checklist: { links: [], verses: [], pressed_points: [] },
    bad_testimony_dashboard: { side_a: {}, side_b: {}, disputes: [], ...dash },
    panel_judgments: alternate ? [] : [seat],
    ...(alternate
      ? { active_alt_pass: { stage_name: 'ALT1', alt_num: 1, wave_bj_phase: 'ALT_V2', outcomes: [seat], step_index: 0, started_at_ms: Date.now() } }
      : {}),
  };
}

/** Answers each violation it is shown; `fail` says which call throws. */
function transports(seen: any[], fail: (call: number) => boolean = () => false): any {
  return {
    db: { readVersesByRefs: async () => [] },
    llm: {
      call: async (req: any) => {
        seen.push(req);
        if (fail(seen.length)) throw new Error('HTTP 503');
        const shown = nums(req.messages.at(-1).content);
        return { text: JSON.stringify({ violation_answers: shown.map(num => ({ num, answer: 'ANSWERED', words: `answer ${num}` })) }), ms: 1 };
      },
    },
  };
}
const actions = (cp: any) => Object.fromEntries((cp.bad_testimony_dashboard.phase2_judge_violations.terra || []).map((v: any) => [v.num, v.judge_action]));

test('PA-1: only a judge named for parts, and only with more items than one request holds; lines of one number stay together', () => {
  const items = Array.from({ length: 20 }, (_, i) => `Line ${i + 1}: rule`);
  const key = (l: string) => l.split(':')[0];
  assert.deepEqual(inParts(items, OTHER, key), [items]);
  process.env.JUDGE_SHEET_IN_PARTS_MODELS = 'gpt-6.1-terra,gpt-6.1-sol';
  assert.deepEqual(inParts(items, 'gpt-6.1-sol', key), [items]);
  process.env.JUDGE_SHEET_IN_PARTS_MODELS = 'gpt-6.1-terra';
  assert.deepEqual(inParts(items.slice(0, ITEMS_PER_REQUEST), TERRA, key), [items.slice(0, ITEMS_PER_REQUEST)]);
  assert.deepEqual(inParts(items, TERRA, key).map(p => p.length), [8, 8, 4]);
  assert.deepEqual(inParts(items, TERRA, key).flat(), items);
  const twice = [...items.slice(0, 8), 'Line 8: a second rule', ...items.slice(8)];
  assert.deepEqual(inParts(twice, TERRA, key).map(p => p.length), [9, 8, 4]);
  process.env.JUDGE_SHEET_IN_PARTS_ENABLED = 'false';
  assert.deepEqual(inParts(items, TERRA, key), [items]);
  process.env.JUDGE_SHEET_IN_PARTS_ENABLED = 'true';
});

test('PA-2: the replies are joined list by list, and one reply stays as it was given', () => {
  assert.equal(joinReplies(['  {"a":[1]} tail'], parseWaveBjJsonObject), '  {"a":[1]} tail');
  assert.equal(joinReplies([], parseWaveBjJsonObject), '');
  const point = (l4: string) => ({ side: 'DEFENDER', point: 'WEAKEST', l4 });
  const joined = JSON.parse(joinReplies(
    [JSON.stringify({ x: [1], statement: [point('one')] }), 'no object', JSON.stringify({ x: [2], y: [3], statement: [point('two')] })],
    parseWaveBjJsonObject,
  ));
  assert.deepEqual(joined, { x: [1, 2], y: [3], statement: [point('two')] });
});

test('PA-3: a part that fails is asked once more; then the rest stays unasked, and without time nothing more is asked', async () => {
  const run = async (bad: (n: number) => boolean, deadline?: number) => {
    const seen: any[] = [];
    const got = await callInParts({
      llm: transports(seen, bad).llm,
      req: { stage: 'S', seat: 'terra', fam: 'openai', model: TERRA, max_tokens: 1, timeout_ms: 1, stepDeadlineMs: deadline } as any,
      base: [{ role: 'system', content: 'sys' }],
      parts: inParts(viols(20), TERRA, v => String(v.num)),
      promptOf: v => buildPhase2ViolationSendBackPrompt(v, 2, true),
      parse: parseWaveBjJsonObject,
      costs: [],
    });
    return { got, seen };
  };
  const once = await run(n => n === 2);
  assert.equal(once.seen.length, 4);
  assert.equal(once.got.error, null);
  assert.equal(once.got.answered.length, 20);
  const twice = await run(n => n === 2 || n === 3);
  assert.equal(twice.seen.length, 3);
  assert.equal(twice.got.error, 'HTTP 503');
  assert.deepEqual(twice.got.answered.map((v: any) => v.num), [1, 2, 3, 4, 5, 6, 7, 8]);
  const late = await run(() => false, Date.now() + 1000);
  assert.equal(late.seen.length, 1);
  assert.match(String(late.got.error), /no time/);
});

for (const alternate of [false, true]) {
  const who = alternate ? 'alternate' : 'panel';
  const stage = (cp: any, t: any) => (alternate ? stageAltCure(cp, t) : stagePanelV2ViolationReply(cp, t));

  test(`PA-4 (${who}): 20 violations go in three requests on one conversation and every one is answered; another judge gets one request, as before`, async () => {
    for (const model of [TERRA, OTHER]) {
      const seen: any[] = [];
      const cp = checkpoint(model, {}, { phase2_judge_violations: { terra: viols(20) } }, alternate);
      const cfg = resolveBadTestimonyDashboardConfig(cp.request.bad_testimony_dashboard);
      const after: any = await stage(cp, transports(seen));
      const out = alternate ? (after.active_alt_pass?.outcomes?.[0] ?? after.alt1_judgments?.[0]) : after.panel_judgments[0];
      assert.deepEqual(new Set(Object.values(actions(after))), new Set(['ANSWERED']));
      if (model === OTHER) {
        assert.equal(seen.length, 1);
        assert.equal(seen[0].messages.at(-1).content, buildPhase2ViolationSendBackPrompt(viols(20), 2, true, cfg));
        assert.ok(!/_PART/.test(seen[0].stage));
        assert.equal(out.conversation_messages.length, 3);
      } else {
        assert.deepEqual(seen.map(r => nums(r.messages.at(-1).content).length), [8, 8, 4]);
        assert.deepEqual(seen.map(r => r.messages.length), [2, 4, 6]);
        assert.equal(seen[0].messages.at(-1).content, buildPhase2ViolationSendBackPrompt(viols(20).slice(0, 8), 2, true, cfg));
        assert.equal(out.conversation_messages.length, 7);
      }
    }
  });

  test(`PA-5 (${who}): a violation whose part never came back is NOT REACHED, never DID NOT ANSWER`, async () => {
    const cp = () => checkpoint(TERRA, {}, { phase2_judge_violations: { terra: viols(20) } }, alternate);
    const some = actions(await stage(cp(), transports([], n => n === 2 || n === 3)));
    assert.equal(some[8], 'ANSWERED');
    for (const n of [9, 20]) assert.equal(some[n], 'NOT REACHED (TRANSPORT ERROR)');
    const none = actions(await stage(cp(), transports([], () => true)));
    assert.deepEqual(new Set(Object.values(none)), new Set(['NOT REACHED (TRANSPORT ERROR)']));
  });
}

test("PA-6: the first report's open lines go in parts with today's words, and what one part brings is kept when a later part fails", async () => {
  const faults = Array.from({ length: 20 }, (_, i) => `Line ${i + 1}: rule`);
  const cp = () => checkpoint(
    TERRA,
    { verdict_tag: 'PENDING_CALL2', verdict_ledger: null, phase2_call1_pending_faults: faults, phase2_call1_ack: [], judge_statement: [] },
    {},
  );
  const cfg = resolveBadTestimonyDashboardConfig(cp().request.bad_testimony_dashboard);
  const reply = (seen: any[], bad: (n: number) => boolean) => ({
    db: { readVersesByRefs: async () => [] },
    llm: {
      call: async (req: any) => {
        seen.push(req);
        if (bad(seen.length)) throw new Error('HTTP 503');
        const shown = [...req.messages.at(-1).content.matchAll(/^Line (\d+):/gm)].map(m => Number(m[1]));
        return { text: JSON.stringify({ dashboard_acknowledgment: shown.map(num => ({ num, against: 'NO', reason: 'a reason' })) }), ms: 1 };
      },
    },
  }) as any;
  const seen: any[] = [];
  const whole: any = await stagePanelCall1SendBack({ ...cp(), stage_cursor: 'PANEL_CALL1_SENDBACK', phase2_call1_pass: 1 }, reply(seen, () => false));
  assert.equal(seen.length, 3);
  assert.equal(seen[0].messages.at(-1).content, buildPhase2Call1SendBackPrompt(faults.slice(0, 8), cfg.violationStatementsEnabled && cfg.statementHeldAgainstGradesEnabled, cfg));
  assert.equal(whole.panel_judgments[0].phase2_call1_ack.length, 20);
  const part: any = await stagePanelCall1SendBack({ ...cp(), stage_cursor: 'PANEL_CALL1_SENDBACK', phase2_call1_pass: 1 }, reply([], n => n > 1));
  assert.equal(part.panel_judgments[0].phase2_call1_ack.length, 8);
  assert.ok(part.enforcer_log.some((l: any) => l.cure_status === 'TRANSPORT_ERROR'));
});
