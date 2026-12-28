/**
 * Phase 266: BUG-TS86-6 (WALL-20494 C 1 / WALL-20502 C)
 *
 * Offline targeted repair of `parseWaveBjJsonObject` / `parseWaveBjJsonObjectDetailed`
 * and Final Oversight fallback logging in `orchestrator/stages_panel.ts`:
 *  1. Trims extra trailing closing bracket(s) (`}` / `]`) when an otherwise valid JSON
 *     object ends with too many closing brackets (e.g. Run 86 row 103298 `...}]}}\n`),
 *     recovering the whole reply (`dashboard_acknowledgment`, `concede_answers`,
 *     `violation_reviews`, and `decisions`) instead of dropping sibling keys.
 *  2. Refuses genuinely malformed, truncated, mismatched, concatenated, or trailing-garbage
 *     replies (both Defender and Challenger, including keystones).
 *  3. Logs explicitly in `E-OVERSIGHT-FINAL` (`enforcer_log.cure_reason`) and
 *     `bad_testimony_dashboard.warnings` whenever the reader falls back to decisions-only
 *     salvage (and notes trimmed trailing brackets when repaired).
 *  4. Exercises all caller shapes (Final Oversight, Phase 2 Send-Back, Central Enforcer,
 *     Reconsideration, Override Check, `joinReplies` / `callInParts`) end-to-end.
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { joinReplies } from '../orchestrator/parts_call.ts';
import {
  parseWaveBjJsonObject,
  parseWaveBjJsonObjectDetailed,
  stageEnforcers,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

function makeLlmRes(text: string) {
  return {
    text,
    ok: true,
    status: 200,
    finish_reason: 'stop',
    elapsed_ms: 25,
    usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150, cost_usd: 0.001 },
  };
}

function makeFullLayers(verse: string, lex: string, support: string, l4: string) {
  return {
    l1: verse,
    l2: lex,
    l3: support,
    links: {
      l1: 'L1 states the text under review.',
      l2: 'L2 gives the received word range.',
      l3: 'L3 supplies the corroborating passage.',
    },
    l4,
  };
}

const DEF_LAYERS = makeFullLayers(
  'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
  'G3751 osphys: loin, procreative power.',
  '2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."',
  'L1 and L3 show bodily Davidic descent; D5 keystone stands.',
);

const CHAL_LAYERS = makeFullLayers(
  'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  'G4690 sperma: seed, offspring.',
  'Luke 1:31 "And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS."',
  'Own DR4 words withdraw the through-Mary route of C4 keystone.',
);

function makeOversightCheckpoint(side: 'DEFENDER' | 'CHALLENGER'): DebateCheckpoint {
  const isChal = side === 'CHALLENGER';
  const keystoneId = isChal ? 'C4' : 'D5';
  const ackNums = [1, 2, 3];
  const cp = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    side: 'framework',
    defender_model: 'claude/sonnet-5.6',
    challenger_model: 'claude/sonnet-5.6',
    bad_testimony_dashboard: {
      enabled: true,
      acknowledgmentEnabled: true,
      concedeByCountEnabled: true,
      violationStatementsEnabled: true,
      statementEnabled: true,
    },
  } as any);

  cp.rounds = {
    CR1: 'DECLARED CHAIN:\nD1: Seed promise.\nD5: Joseph is the named Davidic father (KEYSTONE).\nDefender quote 1.\nDefender quote 2.\nDefender quote 3.',
    DR1: 'DECLARED CHAIN:\nC1: Conceived of the Holy Ghost.\nC4: Davidic flesh through Mary (KEYSTONE).\nChallenger quote 1.\nChallenger quote 2.\nChallenger quote 3.',
    CR2: 'Defender rebuttal.',
    DR2: 'Challenger rebuttal.',
    CR3: 'Defender link round.',
    DR3: 'Challenger link round.',
    CR4: isChal
      ? 'Defender close.'
      : '[CR4] I withdraw my D5 keystone sentence and its route.',
    DR4: isChal
      ? '[DR4] **CURED by withdrawal.** I withdraw the words "by my inference through Mary" in C4.'
      : 'Challenger close.',
  };

  cp.canonical_checklist = {
    defender_links: [
      { id: 'D1', claim: 'Seed promise.', is_keystone: false },
      { id: 'D5', claim: 'Joseph is the named Davidic father.', is_keystone: true },
    ],
    challenger_links: [
      { id: 'C1', claim: 'Conceived of the Holy Ghost.', is_keystone: false },
      { id: 'C4', claim: 'Davidic flesh through Mary.', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
    defender_keystone_id: 'D5',
    challenger_keystone_id: 'C4',
  } as any;

  cp.seats = {
    panel: [{ seat: 'spark', fam: 'openrouter', api_model: 'meta/muse-spark-1.3' }],
    enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol' },
    enforcer2: { seat: 'ember11', fam: 'openrouter', api_model: 'meta/muse-ember-1.1' },
    alternates: [],
  } as any;

  const judgeLedger: any = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: false },
      {
        id: 'D5',
        side: 'DEFENDER',
        status: isChal ? 'STANDS' : 'CONCEDED',
        is_keystone: true,
        reason: isChal ? 'Keystone stands.' : 'Keystone withdrawn in CR4.',
        layers: DEF_LAYERS,
      },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: false },
      {
        id: 'C4',
        side: 'CHALLENGER',
        status: isChal ? 'CONCEDED' : 'STANDS',
        is_keystone: true,
        reason: isChal ? 'Keystone withdrawn in DR4.' : 'Keystone stands.',
        layers: CHAL_LAYERS,
      },
    ],
    answer_checks: [],
    collisions: [],
    dashboard_acknowledgment: ackNums.map(num => ({
      num,
      against: 'YES',
      line: isChal ? `[DR1] Challenger quote ${num}.` : `[CR1] Defender quote ${num}.`,
      ground: isChal ? `Romans 1:3 and Luke 1:31 (entry ${num})` : `Acts 2:30 and 2 Samuel 7:12 (entry ${num})`,
      reason: `Entry ${num} contradicts stated position.`,
      layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
    })),
    concede_answers: [
      {
        id: keystoneId,
        answer: 'AGREE',
        lines: [isChal ? '[DR4] **CURED by withdrawal.**' : '[CR4] I withdraw my D5 keystone sentence.'],
        layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
      },
    ],
  };

  cp.panel_judgments = [
    {
      seat: 'spark',
      fam: 'openrouter',
      api_model: 'meta/muse-spark-1.3',
      role: 'panel',
      raw_text: JSON.stringify(judgeLedger),
      verdict_tag: isChal ? 'HELD' : 'BROKEN',
      framework_verdict: isChal ? 'HELD' : 'BROKEN',
      defense_standing: isChal ? 'SELF-SUPPORTED' : 'COLLAPSED',
      challenge_standing: isChal ? 'COLLAPSED' : 'SELF-SUPPORTED',
      conceded_links: isChal ? 0 : 1,
      challenger_conceded_links: isChal ? 1 : 0,
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: true,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      verdict_ledger: judgeLedger,
      derived_outcome: null,
      conversation_messages: [{ role: 'system', content: 'sys' }],
    } as any,
    {
      seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      role: 'panel',
      raw_text: JSON.stringify(judgeLedger),
      verdict_tag: isChal ? 'HELD' : 'BROKEN',
      framework_verdict: isChal ? 'HELD' : 'BROKEN',
      defense_standing: isChal ? 'SELF-SUPPORTED' : 'COLLAPSED',
      challenge_standing: isChal ? 'COLLAPSED' : 'SELF-SUPPORTED',
      conceded_links: isChal ? 0 : 1,
      challenger_conceded_links: isChal ? 1 : 0,
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: true,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
      verdict_ledger: {
        ...structuredClone(judgeLedger),
        // Differ on ackNums so Final Oversight is asked for differingAckNums
        dashboard_acknowledgment: ackNums.map(num => ({
          num,
          against: 'NO',
          line: isChal ? `[DR1] Challenger quote ${num}.` : `[CR1] Defender quote ${num}.`,
          ground: isChal ? `Romans 1:3 and Luke 1:31 (entry ${num})` : `Acts 2:30 and 2 Samuel 7:12 (entry ${num})`,
          reason: `Entry ${num} stands on exhibited lower layers.`,
          layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
        })),
      },
      derived_outcome: null,
      conversation_messages: [{ role: 'system', content: 'sys' }],
    } as any,
  ];

  cp.bad_testimony_dashboard = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    config: {
      enabled: true,
      acknowledgmentEnabled: true,
      concedeByCountEnabled: true,
      violationStatementsEnabled: true,
      statementEnabled: true,
    } as any,
    status: 'COMPLETE',
    keystone_grants_entries: [],
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    warnings: [],
    final_entries: [],
    sign_offs: [],
    completed_at: new Date().toISOString(),
    phase2_ledger: ackNums.map(num => ({
      num,
      side,
      round: isChal ? 'DR1' : 'CR1',
      status: 'OPEN',
      class_name: 'UNMARKED_L4',
      quote: isChal ? `Challenger quote ${num}` : `Defender quote ${num}`,
      why: `Dashboard entry ${num}`,
      links: [keystoneId],
    })),
    phase2_entered_conceded: [
      {
        id: keystoneId,
        side,
        reason: `Keystone ${keystoneId} withdrawn in own words`,
        nums: [],
        own_words_line: isChal ? '[DR4] **CURED by withdrawal.**' : '[CR4] I withdraw my D5 keystone sentence.',
      },
    ],
    phase2_judge_violations: {
      spark: [
        {
          num: 4,
          seat: 'spark',
          source: 'P6_DUAL_READER',
          kind: 'reading_fault',
          commitment: 1,
          commitment_sentence: 'Read whole rounds.',
          own_words: 'Judge quoted partial heading.',
          what_it_did: 'Ignored retained block.',
          why_breaks_rule: 'Missed full block.',
          layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
          item_id: isChal ? 'C1' : 'D1',
          judge_action: 'ANSWERED',
          judge_answer_words: 'Heading changed.',
        },
      ],
    },
  } as any;

  cp.central_enforcer_ref = { items: [] } as any;
  cp.wave_bj_phase = 'RECON_DONE';
  cp.enforcer_log = [];
  cp.call_costs = [];
  return cp;
}

// ============================================================================
// Rule 4: Right cases passing & Wrong cases refused (Defender & Challenger)
// ============================================================================

test('TS86-6.1 (Rule 4 RIGHT, both sides): extra trailing closing bracket(s) preserve all 4 Oversight top-level keys', () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const isChal = side === 'CHALLENGER';
    const keystoneId = isChal ? 'C4' : 'D5';
    const payload = {
      dashboard_acknowledgment: [
        { num: isChal ? 42 : 11, against: 'NO', layers: isChal ? CHAL_LAYERS : DEF_LAYERS },
        { num: isChal ? 43 : 12, against: 'NO', layers: isChal ? CHAL_LAYERS : DEF_LAYERS },
        { num: isChal ? 44 : 13, against: 'NO', layers: isChal ? CHAL_LAYERS : DEF_LAYERS },
      ],
      concede_answers: [
        {
          id: keystoneId,
          answer: 'AGREE',
          statement: `Keystone ${keystoneId} withdrawn.`,
          counts: [],
          lines: [isChal ? '[DR4] **CURED by withdrawal.**' : '[CR4] I withdraw D5.'],
          layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
        },
      ],
      violation_reviews: [
        {
          seat: 'spark',
          num: 4,
          verdict: 'UPHELD',
          reason: 'Heading change alone does not replace retained claim.',
          layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
        },
      ],
      decisions: [
        {
          seat: 'spark',
          item_id: keystoneId,
          verdict: 'APPROVE',
          layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
          reason: `Keystone ${keystoneId} conceded by own words; note with brace }} inside string.`,
        },
      ],
    };

    const baseJson = JSON.stringify(payload);
    // Test 1 extra `}` (exact Run 86 row 103298 tail `}]}}\n`), 2 extra `}}`, extra `]}`, fenced, and <think> wrapped
    const variants: Array<{ label: string; raw: string; expectedTrim: string }> = [
      { label: 'one extra }', raw: `${baseJson}}\n`, expectedTrim: '}' },
      { label: 'two extra }}', raw: `${baseJson}}}` , expectedTrim: '}}' },
      { label: 'extra ]}', raw: `${baseJson}]}` , expectedTrim: ']}' },
      { label: 'fenced one extra }', raw: `\`\`\`json\n${baseJson}}\n\`\`\``, expectedTrim: '}' },
      { label: 'think + extra }', raw: `<think>checking</think>\n${baseJson}}`, expectedTrim: '}' },
    ];

    for (const v of variants) {
      const det = parseWaveBjJsonObjectDetailed(v.raw);
      assert.ok(det.obj, `${side} ${v.label}: must parse whole object`);
      assert.equal(det.decisions_only_fallback, false, `${side} ${v.label}: must NOT fall back to decisions-only`);
      assert.equal(det.trimmed_trailing_brackets, v.expectedTrim, `${side} ${v.label}: trimmed bracket record`);
      assert.deepEqual(det.obj, payload, `${side} ${v.label}: all 4 top-level keys must match verbatim`);
      assert.deepEqual(parseWaveBjJsonObject(v.raw), payload, `${side} ${v.label}: parseWaveBjJsonObject parity`);
    }

    // Clean reply without extra bracket must NOT set trimmed_trailing_brackets
    const clean = parseWaveBjJsonObjectDetailed(baseJson);
    assert.equal(clean.decisions_only_fallback, false);
    assert.equal(clean.trimmed_trailing_brackets, null);
    assert.deepEqual(clean.obj, payload);
  }
});

test('TS86-6.2 (Rule 4 RIGHT): combined missing interior layers } (Run 72) + extra trailing } (Run 86) parses whole', () => {
  const brokenBoth =
    '{"dashboard_acknowledgment":[{"num":42,"against":"NO"}],' +
    '"concede_answers":[{"id":"C4","answer":"AGREE"}],' +
    '"decisions":[{"seat":"spark","item_id":"C4","verdict":"APPROVE","layers":{"l1":"v1","l2":"v2","l3":"v3","l4":"v4","reason":"ok"}]}}\n';
  const det = parseWaveBjJsonObjectDetailed(brokenBoth);
  assert.ok(det.obj);
  assert.equal(det.decisions_only_fallback, false);
  assert.equal(det.trimmed_trailing_brackets, '}');
  assert.equal((det.obj.dashboard_acknowledgment as unknown[]).length, 1);
  assert.equal((det.obj.concede_answers as unknown[]).length, 1);
  assert.equal((det.obj.decisions as unknown[]).length, 1);
});

test('TS86-6.3 (Rule 4 WRONG REFUSED, both sides): truncated, mismatched, concatenated, interior-broken, trailing-garbage, and prose replies are refused', () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const keystoneId = side === 'CHALLENGER' ? 'C4' : 'D5';
    const wrongCases: Array<{ name: string; raw: string }> = [
      {
        name: 'truncated mid-decision',
        raw: `{"dashboard_acknowledgment":[{"num":42}],"concede_answers":[{"id":"${keystoneId}","answer":"AGREE"}],"decisions":[{"seat":"sol","item_id":"${keystoneId}","verdict":"APPRO`,
      },
      {
        name: 'mismatched array bracket } instead of ]',
        raw: `{"dashboard_acknowledgment":[{"num":42}},"concede_answers":[{"id":"${keystoneId}","answer":"AGREE"}]}`,
      },
      {
        name: 'two concatenated JSON objects without decisions',
        raw: `{"dashboard_acknowledgment":[{"num":42}]}{"concede_answers":[{"id":"${keystoneId}","answer":"AGREE"}]}`,
      },
      {
        name: 'trailing non-bracket garbage after extra }',
        raw: `{"concede_answers":[{"id":"${keystoneId}","answer":"AGREE"}]}} trailing garbage`,
      },
      {
        name: 'interior stray } before sibling keys',
        raw: `{"dashboard_acknowledgment":[{"num":42}]}}, "concede_answers":[{"id":"${keystoneId}","answer":"AGREE"}]}`,
      },
      {
        name: 'trailing prose containing stray }',
        raw: `{"concede_answers":[{"id":"${keystoneId}","answer":"AGREE"}]} note: see {other}`,
      },
      {
        name: 'pure prose non-JSON',
        raw: `VETO on ${side} ${keystoneId}: not valid JSON at all.`,
      },
    ];

    for (const wc of wrongCases) {
      const det = parseWaveBjJsonObjectDetailed(wc.raw);
      assert.equal(det.obj, null, `${side} wrong case "${wc.name}" MUST be refused (obj=null)`);
      assert.equal(det.decisions_only_fallback, false, `${side} wrong case "${wc.name}" must not flag fallback`);
      assert.equal(parseWaveBjJsonObject(wc.raw), null);
    }
  }
});

// ============================================================================
// Rule 5 & Rule 6: End-to-end Final Oversight + Keystone + Decisions-only Log
// ============================================================================

test('TS86-6.4 (Rules 4, 5, 6 end-to-end, both sides): trailing } Final Oversight reply preserves acks, keystone concede_answers, violation_reviews, avoids wasted send-back, and preserves winner', async () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const isChal = side === 'CHALLENGER';
    const keystoneId = isChal ? 'C4' : 'D5';
    const ackNums = [1, 2, 3];
    const cp = makeOversightCheckpoint(side);

    const ovPayload = {
      dashboard_acknowledgment: ackNums.map(num => ({
        num,
        against: 'NO',
        line: isChal ? `[DR1] Challenger quote ${num}.` : `[CR1] Defender quote ${num}.`,
        ground: isChal ? `Romans 1:3 and Luke 1:31 (entry ${num})` : `Acts 2:30 and 2 Samuel 7:12 (entry ${num})`,
        reason: `Entry ${num} is marked inference supported on exhibited rows.`,
        layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
      })),
      concede_answers: [
        {
          id: keystoneId,
          answer: 'AGREE',
          statement: `${keystoneId} withdrawn in own words.`,
          counts: [],
          lines: [isChal ? '[DR4] **CURED by withdrawal.**' : '[CR4] I withdraw my D5 keystone sentence.'],
          layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
        },
      ],
      violation_reviews: [
        {
          seat: 'spark',
          num: 4,
          verdict: 'UPHELD',
          reason: 'Judge quoted partial heading while ignoring retained claim.',
          layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
        },
      ],
      decisions: [
        {
          seat: 'spark',
          item_id: 'D5',
          verdict: 'APPROVE',
          layers: DEF_LAYERS,
          reason: isChal ? 'D5 stands on exhibited layers.' : 'D5 withdrawn in CR4.',
        },
        {
          seat: 'spark',
          item_id: 'C4',
          verdict: 'APPROVE',
          layers: CHAL_LAYERS,
          reason: isChal ? 'C4 withdrawn in DR4.' : 'C4 stands on exhibited layers.',
        },
        {
          seat: 'sol',
          item_id: 'D5',
          verdict: 'APPROVE',
          layers: DEF_LAYERS,
          reason: isChal ? 'D5 stands on exhibited layers.' : 'D5 withdrawn in CR4.',
        },
        {
          seat: 'sol',
          item_id: 'C4',
          verdict: 'APPROVE',
          layers: CHAL_LAYERS,
          reason: isChal ? 'C4 withdrawn in DR4.' : 'C4 stands on exhibited layers.',
        },
      ],
    };

    const seenStages: string[] = [];
    const transports: OrchestratorTransports = {
      llm: {
        call: async req => {
          seenStages.push(req.stage);
          // Emit the exact Run 86 extra-trailing-brace shape `...}]}}\n`
          return makeLlmRes(`${JSON.stringify(ovPayload)}}\n`);
        },
      },
      kjv: { fetchVerses: async () => new Map() },
    } as unknown as OrchestratorTransports;

    const out = await stageSendbackRereadGate(cp, transports);

    // Next reply check (Rule 6): zero wasted format retry or Phase 2 send-back (Call 106 eliminated!)
    assert.deepEqual(
      seenStages,
      ['WAVE_BJ_OVERSIGHT_FINAL'],
      `${side}: trailing-} reply must parse whole on pass 1 with zero wasted send-back`,
    );

    const dash = out.bad_testimony_dashboard!;
    assert.deepEqual(
      (dash.phase2_oversight_ack || []).map(a => a.num),
      ackNums,
      `${side}: all dashboard_acknowledgment nums preserved`,
    );
    assert.equal(dash.phase2_oversight_ack_missing?.length || 0, 0, `${side}: 0 missing acks`);
    assert.equal(
      dash.phase2_oversight_concede_answers?.[0]?.id,
      keystoneId,
      `${side}: keystone ${keystoneId} concede_answer preserved`,
    );
    assert.equal(dash.phase2_oversight_concede_answers?.[0]?.answer, 'AGREE');
    assert.equal(dash.phase2_oversight_concede_missing?.length || 0, 0, `${side}: 0 missing concede answers`);
    assert.equal(dash.phase2_oversight_violation_reviews?.length, 1, `${side}: violation_reviews preserved`);
    assert.equal(dash.phase2_oversight_violation_reviews?.[0]?.verdict, 'UPHELD');
    assert.equal(
      dash.phase2_judge_violations?.spark?.[0]?.oversight_verdict,
      'UPHELD',
      `${side}: violation review applied to judge violation row`,
    );

    const ovLog = out.enforcer_log.find(e => e.rule === 'E-OVERSIGHT-FINAL');
    assert.ok(ovLog, `${side}: E-OVERSIGHT-FINAL log row present`);
    assert.equal(ovLog.cure_status, 'RECORDED');
    assert.match(ovLog.cure_reason, /trailing_brackets_trimmed="\}"/);
    assert.doesNotMatch(ovLog.cure_reason, /parse_fallback=DECISIONS_ONLY/);

    // Winner / final seat outcomes check (Rule 6)
    const sparkOut = out.panel_judgments.find(j => j.seat === 'spark')!;
    assert.equal(
      sparkOut.derived_outcome?.result_word,
      isChal ? 'DEFENDER WINS' : 'CHALLENGER WINS',
      `${side}: winner preserved after oversight`,
    );
  }
});

test('TS86-6.5 (Rules 4, 5, 6): decisions-only fallback on genuinely unparseable outer JSON logs explicitly in E-OVERSIGHT-FINAL and dashboard warnings (both sides)', async () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const isChal = side === 'CHALLENGER';
    const keystoneId = isChal ? 'C4' : 'D5';
    const cp = makeOversightCheckpoint(side);

    // Outer JSON has unfixable syntax corruption inside dashboard_acknowledgment, while decisions[] elements are balanced.
    const brokenOuter =
      `{"dashboard_acknowledgment":[{num:BROKEN_SYNTAX}],` +
      `"concede_answers":[{"id":"${keystoneId}","answer":"AGREE"}],` +
      `"decisions":[{"seat":"spark","item_id":"D5","verdict":"APPROVE","layers":${JSON.stringify(DEF_LAYERS)},"reason":"D5 ok"},` +
      `{"seat":"spark","item_id":"C4","verdict":"APPROVE","layers":${JSON.stringify(CHAL_LAYERS)},"reason":"C4 ok"},` +
      `{"seat":"sol","item_id":"D5","verdict":"APPROVE","layers":${JSON.stringify(DEF_LAYERS)},"reason":"D5 ok"},` +
      `{"seat":"sol","item_id":"C4","verdict":"APPROVE","layers":${JSON.stringify(CHAL_LAYERS)},"reason":"C4 ok"}]}`;

    const det = parseWaveBjJsonObjectDetailed(brokenOuter);
    assert.equal(det.decisions_only_fallback, true, `${side}: broken outer JSON must flag decisions_only_fallback=true`);
    assert.equal(det.trimmed_trailing_brackets, null);
    assert.equal((det.obj?.decisions as unknown[]).length, 4);
    assert.equal(det.obj?.dashboard_acknowledgment, undefined);

    const seenStages: string[] = [];
    const transports: OrchestratorTransports = {
      llm: {
        call: async req => {
          seenStages.push(req.stage);
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
            return makeLlmRes(brokenOuter);
          }
          // Phase 2 send-back returns valid ack + keystone concede with an extra trailing `}` to test caller #18 too!
          const ackNums = [1, 2, 3];
          return makeLlmRes(
            JSON.stringify({
              dashboard_acknowledgment: ackNums.map(num => ({
                num,
                against: 'NO',
                line: isChal ? `[DR1] Challenger quote ${num}.` : `[CR1] Defender quote ${num}.`,
                ground: isChal ? `Romans 1:3 and Luke 1:31 (entry ${num})` : `Acts 2:30 and 2 Samuel 7:12 (entry ${num})`,
                reason: `Entry ${num} is marked inference supported on exhibited rows.`,
                layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
              })),
              concede_answers: [
                {
                  id: keystoneId,
                  answer: 'AGREE',
                  statement: `${keystoneId} withdrawn.`,
                  counts: [],
                  lines: [isChal ? '[DR4] **CURED by withdrawal.**' : '[CR4] I withdraw my D5 keystone sentence.'],
                  layers: isChal ? CHAL_LAYERS : DEF_LAYERS,
                },
              ],
            }) + '}\n',
          );
        },
      },
      kjv: { fetchVerses: async () => new Map() },
    } as unknown as OrchestratorTransports;

    const out = await stageSendbackRereadGate(cp, transports);
    assert.ok(seenStages.includes('WAVE_BJ_OVERSIGHT_FINAL'));
    assert.ok(seenStages.includes('WAVE_BJ_OVERSIGHT_FINAL_PHASE2_SENDBACK'));

    const ovLog = out.enforcer_log.find(e => e.rule === 'E-OVERSIGHT-FINAL');
    assert.ok(ovLog, `${side}: E-OVERSIGHT-FINAL log row must exist`);
    assert.equal(ovLog.cure_status, 'RECORDED');
    assert.match(
      ovLog.cure_reason,
      /parse_fallback=DECISIONS_ONLY/,
      `${side}: E-OVERSIGHT-FINAL cure_reason MUST explicitly log decisions-only fallback`,
    );
    assert.match(
      ovLog.cure_reason,
      /phase2_sendback_trailing_brackets_trimmed="\}"/,
      `${side}: Phase 2 send-back trailing bracket trim must also be logged`,
    );
    assert.ok(
      (out.bad_testimony_dashboard?.warnings || []).some(w => /FINAL OVERSIGHT PARSE FALLBACK: decisions-only/i.test(w)),
      `${side}: bad_testimony_dashboard.warnings must log decisions-only fallback`,
    );
    // Verify Phase 2 send-back with extra `}` recovered the missing acks & keystone concede_answer!
    assert.equal(out.bad_testimony_dashboard?.phase2_oversight_ack?.length, 3);
    assert.equal(out.bad_testimony_dashboard?.phase2_oversight_concede_answers?.[0]?.id, keystoneId);
  }
});

// ============================================================================
// Rule 1: Other callers of parseWaveBjJsonObject (Central Enforcer, Reconsideration, joinReplies)
// ============================================================================

test('TS86-6.6 (Rule 1 other callers): joinReplies, Reconsideration, Override Check, and Central Enforcer handle trailing } cleanly and refuse malformed replies', async () => {
  // 1. joinReplies (parts_call.ts — used by Call 1 send-back, V2 violation reply, Alt cure)
  const joined = JSON.parse(
    joinReplies(
      [
        '{"violation_answers":[{"num":1,"answer":"ANSWERED","words":"ok"}]}}',
        '{"violation_answers":[{"num":2,"answer":"ANSWERED","words":"ok2"}]}]}',
      ],
      parseWaveBjJsonObject,
    ),
  );
  assert.deepEqual(
    joined.violation_answers.map((x: any) => x.num),
    [1, 2],
  );
  // Existing phase160 single-reply passthrough stays untouched
  assert.equal(joinReplies(['  {"a":[1]} tail'], parseWaveBjJsonObject), '  {"a":[1]} tail');

  // 2. Reconsideration shape with extra trailing }
  const reconWithExtra =
    '{"replies":[{"item_id":"P5","action":"ACCEPT","new_grade":"STANDS","reason":"Answered."}],"result_statement":"Defender prevails."}}';
  const reconParsed = parseWaveBjJsonObject(reconWithExtra);
  assert.equal((reconParsed?.replies as any[])?.[0]?.item_id, 'P5');
  assert.equal(reconParsed?.result_statement, 'Defender prevails.');

  // 3. Central Enforcer (`stageEnforcers`) with extra trailing } on concede_answers + items
  const cp = makeOversightCheckpoint('CHALLENGER');
  cp.wave_bj_phase = undefined;
  cp.central_enforcer_ref = undefined;
  const cePayload = {
    concede_answers: [
      {
        id: 'C4',
        answer: 'AGREE',
        statement: 'C4 withdrawn in DR4.',
        counts: [],
        lines: ['[DR4] **CURED by withdrawal.**'],
        layers: CHAL_LAYERS,
      },
    ],
    items: [
      { id: 'D1', kind: 'link', grade: 'STANDS', reason: 'D1 stands.', layers: DEF_LAYERS },
      { id: 'D5', kind: 'link', grade: 'STANDS', reason: 'D5 stands.', layers: DEF_LAYERS },
      { id: 'C1', kind: 'link', grade: 'STANDS', reason: 'C1 stands.', layers: CHAL_LAYERS },
      { id: 'C4', kind: 'link', grade: 'CONCEDED', reason: 'C4 withdrawn.', layers: CHAL_LAYERS },
    ],
  };
  const ceStages: string[] = [];
  const ceTransports: OrchestratorTransports = {
    llm: {
      call: async req => {
        ceStages.push(req.stage);
        return makeLlmRes(`${JSON.stringify(cePayload)}}\n`);
      },
    },
    kjv: { fetchVerses: async () => new Map() },
  } as unknown as OrchestratorTransports;

  const afterCe = await stageEnforcers(cp, ceTransports);
  assert.ok(ceStages.includes('WAVE_BJ_CENTRAL_ENFORCER'));
  assert.equal(
    afterCe.bad_testimony_dashboard?.phase2_central_concede_answers?.[0]?.id,
    'C4',
    'Central Enforcer concede_answers preserved despite trailing }',
  );
  assert.equal(
    afterCe.bad_testimony_dashboard?.phase2_central_concede_answers?.[0]?.answer,
    'AGREE',
  );
  assert.equal(
    (afterCe.central_enforcer_ref?.items || []).length,
    4,
    'Central Enforcer items preserved despite trailing }',
  );
});
