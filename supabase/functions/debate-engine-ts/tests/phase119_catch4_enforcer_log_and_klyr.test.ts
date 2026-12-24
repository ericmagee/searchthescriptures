import assert from 'node:assert/strict';
import test from 'node:test';

import { isHardEvictingCureRule } from '../core/cure.ts';
import { runAlternateMerge } from '../core/panel_pipeline.ts';
import { md5Hex } from '../core/text_utils.ts';
import { deriveSeatOutcome, type CanonicalChecklist, type VerdictLedger } from '../core/verdict_ledger.ts';
import { stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';
import { dedupeEnforcerLogRows } from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint, EnforcerLogEntry, JudgeSeatOutcome, OrchestratorTransports } from '../orchestrator/types.ts';

test('C4-1: compare-before-cut dedupe keeps distinct >4000-char prompts/replies with identical 4000-char prefix and strips internal md5 keys', () => {
  const sharedPrefix = 'A'.repeat(4000);
  const fullPrompt1 = `${sharedPrefix}--DIFF-FOR-SPARK-P1`;
  const fullPrompt2 = `${sharedPrefix}--DIFF-FOR-SOL-P2`;
  const fullReply1 = `${'R'.repeat(4000)}--REPLY-1`;
  const fullReply2 = `${'R'.repeat(4000)}--REPLY-2`;

  const rows: EnforcerLogEntry[] = [
    {
      run_token: 'ODV1-c4',
      seat: 'spark',
      seat_role: 'panel',
      kind: 'send_back',
      rule: 'E-RECON',
      item: 'P1',
      cure_status: 'REPLIED',
      cure_reason: 'ok',
      prompt_sent: fullPrompt1.slice(0, 4000),
      prompt_sent_full_md5: md5Hex(fullPrompt1),
      full_reply: fullReply1.slice(0, 4000),
      full_reply_full_md5: md5Hex(fullReply1),
    },
    {
      run_token: 'ODV1-c4',
      seat: 'sol',
      seat_role: 'panel',
      kind: 'send_back',
      rule: 'E-RECON',
      item: 'P2',
      cure_status: 'REPLIED',
      cure_reason: 'ok',
      prompt_sent: fullPrompt2.slice(0, 4000),
      prompt_sent_full_md5: md5Hex(fullPrompt2),
      full_reply: fullReply2.slice(0, 4000),
      full_reply_full_md5: md5Hex(fullReply2),
    },
    {
      run_token: 'ODV1-c4',
      seat: 'chatgpt',
      seat_role: 'panel',
      kind: 'send_back',
      rule: 'E-RECON',
      item: 'P1',
      cure_status: 'REPLIED',
      cure_reason: 'ok',
      prompt_sent: fullPrompt1.slice(0, 4000),
      prompt_sent_full_md5: md5Hex(fullPrompt1),
      full_reply: fullReply1.slice(0, 4000),
      full_reply_full_md5: md5Hex(fullReply1),
    },
  ];

  // 1) dedupeEnforcerLogRows (stages_persist.ts)
  const deduped = dedupeEnforcerLogRows(rows);
  assert.equal(deduped[0].prompt_sent, sharedPrefix);
  assert.equal(deduped[1].prompt_sent, sharedPrefix, 'Different full prompt beyond 4000 chars MUST NOT collapse to [SAME prompt_sent AS ...]');
  assert.ok(String(deduped[2].prompt_sent).startsWith('[SAME prompt_sent AS row 1'), 'Truly identical full prompt still dedupes');
  assert.equal(deduped[1].full_reply, 'R'.repeat(4000), 'Different full reply beyond 4000 chars MUST NOT collapse to [SAME full_reply AS ...]');
  assert.ok(String(deduped[2].full_reply).startsWith('[SAME full_reply AS row 1'), 'Truly identical full reply still dedupes');
  for (const r of deduped) {
    assert.equal('prompt_sent_full_md5' in r, false, 'Internal prompt_sent_full_md5 must be stripped before DB persist');
    assert.equal('full_reply_full_md5' in r, false, 'Internal full_reply_full_md5 must be stripped before DB persist');
  }

  // 2) Live pipeline chain: SCORE_PANEL (runAlternateMerge) -> PERSIST_AND_DRIVE (dedupeEnforcerLogRows)
  // runAlternateMerge MUST preserve internal *_full_md5 keys so dedupeEnforcerLogRows never falsely
  // collapses distinct >4000-char rows on the second pass; dedupeEnforcerLogRows strips them before DB persist.
  const merged = runAlternateMerge([], [], [], rows);
  assert.equal(merged.deduped_enforcer_log[1].prompt_sent, sharedPrefix);
  assert.ok(String(merged.deduped_enforcer_log[2].prompt_sent).startsWith('[SAME prompt_sent AS row 1'));
  assert.equal(merged.deduped_enforcer_log[0].prompt_sent_full_md5, md5Hex(fullPrompt1), 'SCORE_PANEL preserves prompt_sent_full_md5 for PERSIST');
  assert.equal(merged.deduped_enforcer_log[1].prompt_sent_full_md5, md5Hex(fullPrompt2), 'SCORE_PANEL preserves distinct prompt_sent_full_md5 for PERSIST');
  assert.equal(merged.deduped_enforcer_log[1].full_reply_full_md5, md5Hex(fullReply2), 'SCORE_PANEL preserves distinct full_reply_full_md5 for PERSIST');

  const chainedPersist = dedupeEnforcerLogRows(merged.deduped_enforcer_log);
  assert.equal(chainedPersist[0].prompt_sent, sharedPrefix);
  assert.equal(
    chainedPersist[1].prompt_sent,
    sharedPrefix,
    'Chained SCORE_PANEL -> PERSIST_AND_DRIVE MUST NOT falsely collapse distinct >4000-char prompt_sent',
  );
  assert.ok(String(chainedPersist[2].prompt_sent).startsWith('[SAME prompt_sent AS row 1'));
  assert.equal(
    chainedPersist[1].full_reply,
    'R'.repeat(4000),
    'Chained SCORE_PANEL -> PERSIST_AND_DRIVE MUST NOT falsely collapse distinct >4000-char full_reply',
  );
  assert.ok(String(chainedPersist[2].full_reply).startsWith('[SAME full_reply AS row 1'));
  for (const r of chainedPersist) {
    assert.equal('prompt_sent_full_md5' in r, false, 'PERSIST strips prompt_sent_full_md5 before DB write');
    assert.equal('full_reply_full_md5' in r, false, 'PERSIST strips full_reply_full_md5 before DB write');
  }
});

test('C4-2 (End-to-end E-RECON -> dedupeEnforcerLogRows): two seats with >4000-char prompts differing only past char 4000 never falsely dedupe', async () => {
  const longReason = 'Context detail '.repeat(260); // > 3900 chars so item 2 falls past char 4000
  const mkOutcome = (seat: string, p2Grade: 'STANDS' | 'UNDERDETERMINED'): JudgeSeatOutcome => {
    const ledger: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
        { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
      ],
      answer_checks: [],
      collisions: [
        { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:19', grade: 'STANDS' },
        { id: 'P2', def_link: null, chal_link: 'CK', verse: 'Luke 1:34', grade: p2Grade },
      ],
    };
    const derived = deriveSeatOutcome(ledger);
    return {
      seat,
      role: 'panel',
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      raw_text: 'HELD',
      verdict_tag: derived.verdict_tag,
      framework_verdict: derived.verdict_tag,
      defense_standing: derived.defense_standing,
      challenge_standing: derived.challenge_standing,
      conceded_links: derived.conceded_links,
      challenger_conceded_links: derived.challenger_conceded_links,
      engine_result_word: derived.result_word,
      verdict_ledger: ledger,
      derived_outcome: derived,
      conversation_messages: [{ role: 'system', content: 'sys' }],
    };
  };

  const checklist: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'D1', is_keystone: true }],
    challenger_links: [{ id: 'CK', side: 'CHALLENGER', num: 1, claim: 'CK', is_keystone: true }],
    pressed_verses: [],
    collisions: [
      { id: 'P1', target_side: 'DEFENDER', def_link: 'D1', chal_link: null, premise: 1, verse: 'Matthew 1:19', verses: ['Matthew 1:19'] },
      { id: 'P2', target_side: 'CHALLENGER', def_link: null, chal_link: 'CK', premise: 1, verse: 'Luke 1:34', verses: ['Luke 1:34'] },
    ],
  };

  const cp = {
    run_token: 'ODV1-c4-e2e',
    stage_cursor: 'SENDBACK_REREAD_GATE',
    request: { topic: 'Test topic' },
    flags: { lazy_accept: false },
    rounds: { CR1: 'D1', DR1: 'CK' },
    canonical_checklist: checklist,
    central_enforcer_ref: {
      items: [
        { id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', layers: { l1: 'Matthew 1:19', l3: 'Hebrews 6:6', l4: 'Open.' }, reason: longReason },
        { id: 'P2', kind: 'collision', grade: 'CHALLENGER_LINK_BROKEN', layers: { l1: 'Luke 1:34', l3: 'Luke 1:31', l4: 'Broken.' }, reason: 'Tail difference past 4000 chars.' },
      ],
    },
    panel_judgments: [
      mkOutcome('spark', 'STANDS'),
      mkOutcome('sol', 'UNDERDETERMINED'),
      mkOutcome('chatgpt', 'STANDS'),
    ],
    call_costs: [],
    enforcer_log: [],
    stage_times: {},
    seats: {
      judges: [
        { seat: 'spark', fam: 'openai', api_model: 'gpt-6.1-sol', active: true },
        { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', active: true },
        { seat: 'chatgpt', fam: 'openai', api_model: 'gpt-6.1-sol', active: true },
      ],
      alternates: [],
      enforcer: { seat: 'enforcer', fam: 'openai', api_model: 'gpt-6.2-sol', active: true },
      enforcer2: { seat: 'enforcer2', fam: 'openai', api_model: 'gpt-6.1-sol', active: true },
    },
  } as unknown as DebateCheckpoint;

  const transports = {
    llm: {
      async call() {
        return {
          text: JSON.stringify({
            replies: [
              { item_id: 'P1', action: 'HOLD', layers: { l1: 'Matthew 1:19', l3: 'Hebrews 6:6', l4: 'Hold.' }, reason: 'Hold.' },
              { item_id: 'P2', action: 'HOLD', layers: { l1: 'Luke 1:34', l3: 'Luke 1:31', l4: 'Hold.' }, reason: 'Hold.' },
            ],
          }),
          prompt_tokens: 100,
          completion_tokens: 50,
          cost_usd: 0.001,
          finish_reason: 'stop',
        };
      },
    },
  } as unknown as OrchestratorTransports;

  const afterRecon = await stageSendbackRereadGate(cp, transports);
  const reconLogs = (afterRecon.enforcer_log || []).filter(l => l.rule === 'E-RECON');
  assert.equal(reconLogs.length, 3);
  assert.ok(reconLogs[0].prompt_sent_full_md5, 'spark >4000-char prompt records full md5');
  assert.notEqual(reconLogs[0].prompt_sent_full_md5, reconLogs[1].prompt_sent_full_md5, 'spark vs sol differ past char 4000');
  assert.equal(reconLogs[0].prompt_sent_full_md5, reconLogs[2].prompt_sent_full_md5, 'spark vs chatgpt share identical full prompt');

  const mergedAfterRecon = runAlternateMerge([], [], [], reconLogs);
  assert.ok(!String(mergedAfterRecon.deduped_enforcer_log[1].prompt_sent).startsWith('[SAME prompt_sent AS'), 'SCORE_PANEL keeps sol distinct prompt');
  assert.ok(mergedAfterRecon.deduped_enforcer_log[1].prompt_sent_full_md5, 'SCORE_PANEL retains full md5 for PERSIST');

  const deduped = dedupeEnforcerLogRows(mergedAfterRecon.deduped_enforcer_log);
  assert.ok(!String(deduped[1].prompt_sent).startsWith('[SAME prompt_sent AS'), 'Chained E-RECON -> SCORE_PANEL -> PERSIST MUST NOT falsely dedupe sol to spark');
  assert.ok(String(deduped[2].prompt_sent).startsWith('[SAME prompt_sent AS row 1'), 'chatgpt identical prompt still dedupes to spark');
  for (const r of deduped) {
    assert.equal('prompt_sent_full_md5' in r, false);
    assert.equal('full_reply_full_md5' in r, false);
  }
});

test('KLYR-1: K-LYR KEYSTONE STANDS non-evicting check is symmetric across Defender (D<n>) and Challenger (CK / C<n>)', () => {
  // Non-evicting STANDS on both sides
  assert.equal(
    isHardEvictingCureRule({ rule: 'K-LYR', enf: 'LIVE', line: 'KEYSTONE: D5 STANDS', why: 'missing L4' }),
    false,
    'Defender KEYSTONE: D5 STANDS is non-evicting',
  );
  assert.equal(
    isHardEvictingCureRule({ rule: 'K-LYR', enf: 'LIVE', line: 'KEYSTONE: CK STANDS', why: 'missing L4' }),
    false,
    'Challenger KEYSTONE: CK STANDS is symmetrically non-evicting',
  );
  assert.equal(
    isHardEvictingCureRule({ rule: 'K-LYR', enf: 'LIVE', line: 'KEYSTONE: C1 STANDS', why: 'missing L4' }),
    false,
    'Challenger KEYSTONE: C1 STANDS is symmetrically non-evicting',
  );

  // Hard-evicting BROKEN on both sides
  assert.equal(
    isHardEvictingCureRule({ rule: 'K-LYR', enf: 'LIVE', line: 'KEYSTONE: D5 BROKEN', why: 'broken without layers' }),
    true,
    'Defender KEYSTONE: D5 BROKEN stays hard-evicting',
  );
  assert.equal(
    isHardEvictingCureRule({ rule: 'K-LYR', enf: 'LIVE', line: 'KEYSTONE: CK BROKEN', why: 'broken without layers' }),
    true,
    'Challenger KEYSTONE: CK BROKEN stays hard-evicting',
  );
});
