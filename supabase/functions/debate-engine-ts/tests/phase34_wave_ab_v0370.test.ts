import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { SERVICE_VERSION, type DebateCheckpoint, type LlmCallRequest } from '../core/contracts.ts';
import { handleRequest } from '../index.ts';
import { kconReplyEngagesFlaggedPair } from '../core/cure.ts';
import { applyCureReplyEdits } from '../core/panel_cure_audit.ts';
import {
  collectMovedConcededSidesBetweenTexts,
  STALE_TAIL_ZERO_CONCEDED_PROSE_RE,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { auditCloseNewVerses, stripCloseRoundOpponentGrantQuotes } from '../core/round_audit.ts';
import { parseSendBackReply } from '../core/sendback.ts';
import { ES2_RULES, runEs2Adjudicate, runResendBuild } from '../handlers/enforcer_resend.ts';
import {
  resolveEnforcerSecondSampleChain,
  stageEnforcers,
} from '../orchestrator/stages_panel.ts';
import {
  extractStrongsFromTexts,
  harvestCloseEnforcerCandidates,
  stripGrantLabelsForStrongs,
} from '../orchestrator/stages_rounds.ts';
import type { OrchestratorTransports } from '../orchestrator/transports.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
} from '../prompts/intake_prompts.ts';

const RUN24_DIR = path.resolve(process.cwd(), 'inputs', 'run_ts24');
const HAS_RUN24 =
  process.env.WAVE_AB_SKIP_RUN24_FILES !== '1' &&
  fs.existsSync(path.join(RUN24_DIR, 'DR4_challenger_r4.txt'));

// ============================================================================
// WAB-0: Version bump (0.37.0), health 200 OK, and hard locks preserved
// ============================================================================

test('WAB-0: SERVICE_VERSION >= 0.37.0, health 200 OK, Plain csys/dsys hard locks preserved', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:3[7-9]|[4-9]\d)\./);
  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.service_version, SERVICE_VERSION);
  assert.equal(res.headers.get('x-service-version'), SERVICE_VERSION);

  const init = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'plain',
    challengerProfile: 'plain',
    includeRev49SummaryTag: true,
  });
  assert.equal(Buffer.byteLength(init.csys, 'utf8'), EXPECTED_PLAIN_CSYS_LENGTH);
  const csysSha = crypto.createHash('sha256').update(init.csys, 'utf8').digest('hex').slice(0, 16);
  assert.equal(csysSha, EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.equal(Buffer.byteLength(init.dsys, 'utf8'), 9423);
});

// ============================================================================
// WAB-1 (BUG-TS24-ES2 / WALL-15493 B1): Dual-model pkgES2 on all 6 substantive rules
// ============================================================================

test('WAB-1 (BUG-TS24-ES2): ES2_RULES covers all 6 rules, holds single-sample non-E-ANS overrides, confirms 2-of-2, and routes second sample to independent family', async () => {
  for (const r of ['E-ANS', 'E-COL', 'E-PREM', 'E-KEY', 'E-HOLD', 'E-RES']) {
    assert.ok(ES2_RULES.has(r), `ES2_RULES must include ${r}`);
  }

  // 1. Unit test runResendBuild + runEs2Adjudicate on E-PREM, E-COL, E-KEY, E-HOLD, E-RES + E-ANS
  const hdr = 'RULE BLOCK HEADER';
  const userContent = [
    hdr,
    'ITEM P96 (E-PREM; seat chatgpt):\nYOUR LINE: CONCEDED LINKS: 3 -- Premise 6 UNEXHIBITED.\nREPLY LINE DUE FOR THIS ITEM: P96.1',
    'ITEM B103 (E-COL; seat chatgpt):\nYOUR LINE: D6 vs C5: DEFENDER LINK BROKEN.\nREPLY LINE DUE FOR THIS ITEM: B103.1',
    'ITEM Z95 (E-KEY; seat chatgpt):\nYOUR LINE: KEYSTONE: D6 -- BROKEN.\nREPLY LINE DUE FOR THIS ITEM: Z95.1',
    'ITEM H93 (E-HOLD; seat chatgpt):\nYOUR LINE: WHICH HOLDS: CHALLENGER.\nREPLY LINE DUE FOR THIS ITEM: H93.1',
    'ITEM R94 (E-RES; seat chatgpt):\nYOUR LINE: RESULT: CHALLENGER WINS.\nREPLY LINE DUE FOR THIS ITEM: R94.1',
    'ITEM S104 (E-ANS; seat chatgpt):\nYOUR LINE: ANSWER CHECK: Romans 1:3 -- MISSES.\nREPLY LINE DUE FOR THIS ITEM: S104.1',
  ].join('\n\n');

  const buildBatches = [
    {
      model: 'openai/gpt-6.2-sol',
      run_token: 'test-es2',
      body: {
        model: 'openai/gpt-6.2-sol',
        max_tokens: 16000,
        messages: [
          { role: 'system', content: 'SYS' },
          { role: 'user', content: userContent },
        ],
      },
      ids: [
        { id: 'P96.1', seat: 'chatgpt', rule: 'E-PREM', item: 'P96.1', grade: 'CONCEDED', flagged_line: 'CONCEDED LINKS: 3 -- Premise 6 UNEXHIBITED.' },
        { id: 'B103.1', seat: 'chatgpt', rule: 'E-COL', item: 'B103.1', grade: 'DEFENDER LINK BROKEN', flagged_line: 'D6 vs C5: DEFENDER LINK BROKEN.' },
        { id: 'Z95.1', seat: 'chatgpt', rule: 'E-KEY', item: 'Z95.1', grade: 'BROKEN', flagged_line: 'KEYSTONE: D6 -- BROKEN.' },
        { id: 'H93.1', seat: 'chatgpt', rule: 'E-HOLD', item: 'H93.1', grade: 'CHALLENGER', flagged_line: 'WHICH HOLDS: CHALLENGER.' },
        { id: 'R94.1', seat: 'chatgpt', rule: 'E-RES', item: 'R94.1', grade: 'CHALLENGER WINS', flagged_line: 'RESULT: CHALLENGER WINS.' },
        { id: 'S104.1', seat: 'chatgpt', rule: 'E-ANS', item: 'S104.1', grade: 'MISSES', flagged_line: 'ANSWER CHECK: Romans 1:3 -- MISSES.' },
      ],
    },
  ];
  const sample1Text = [
    'ENFORCER: P96.1 -- DISAGREE -- RIGHT: SPARED -- Romans 1:3 and Luke 1:35 are cited.',
    'ENFORCER: B103.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- competing readings.',
    'ENFORCER: Z95.1 -- DISAGREE -- RIGHT: STANDS -- keystone survives.',
    'ENFORCER: H93.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- chain not broken.',
    'ENFORCER: R94.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- verdict does not follow.',
    'ENFORCER: S104.1 -- DISAGREE -- RIGHT: MEETS -- Romans 1:3 addressed.',
  ].join('\n');

  const resend = runResendBuild({
    scope: 'panel',
    enforcer_build: buildBatches,
    enforcer_call_executed: true,
    enforcer_responses: [{ choices: [{ message: { content: sample1Text } }] }],
  });
  const s2Tasks = resend.filter(x => x.ers_resend === true && 'ers_s2' in x && x.ers_s2 === true);
  assert.equal(s2Tasks.length, 1, 'All 6 ES2_RULES DISAGREE items must be enqueued into pkgES2');
  assert.equal(s2Tasks[0].ids.length, 6, 'All 6 items (E-PREM/E-COL/E-KEY/E-HOLD/E-RES/E-ANS) must be asked');

  // Sample 2 AGREES with the judge on P96.1, B103.1, Z95.1, H93.1, S104.1 (HOLD!), and CONFIRMS DISAGREE on R94.1
  const sample2Text = [
    'ENFORCER: P96.1 -- AGREE -- RIGHT: COUNTED -- Mary descent is unrowed.',
    'ENFORCER: B103.1 -- AGREE -- RIGHT: DEFENDER LINK BROKEN -- carrier step missing.',
    'ENFORCER: Z95.1 -- AGREE -- RIGHT: BROKEN -- keystone breaks on D6.',
    'ENFORCER: H93.1 -- AGREE -- RIGHT: FOLLOWS -- challenger holds.',
    'ENFORCER: R94.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- result mismatch confirmed.',
    'ENFORCER: S104.1 -- AGREE -- RIGHT: MISSES -- Romans 1:3 unanswered.',
  ].join('\n');
  const rows = [
    { seat: 'chatgpt', rule: 'E-PREM', item: 'P96.1', flagged_line: 'CONCEDED LINKS: 3 -- Premise 6 UNEXHIBITED.', cure_reason: 'ENFORCER DISAGREE (right: SPARED): sample1 (judge wrote CONCEDED)' },
    { seat: 'chatgpt', rule: 'E-COL', item: 'B103.1', flagged_line: 'D6 vs C5: DEFENDER LINK BROKEN.', cure_reason: 'ENFORCER DISAGREE (right: UNDERDETERMINED): sample1 (judge wrote DEFENDER LINK BROKEN)' },
    { seat: 'chatgpt', rule: 'E-KEY', item: 'Z95.1', flagged_line: 'KEYSTONE: D6 -- BROKEN.', cure_reason: 'ENFORCER DISAGREE (right: STANDS): sample1 (judge wrote BROKEN)' },
    { seat: 'chatgpt', rule: 'E-HOLD', item: 'H93.1', flagged_line: 'WHICH HOLDS: CHALLENGER.', cure_reason: 'ENFORCER DISAGREE (right: DOES NOT FOLLOW): sample1 (judge wrote CHALLENGER)' },
    { seat: 'chatgpt', rule: 'E-RES', item: 'R94.1', flagged_line: 'RESULT: CHALLENGER WINS.', cure_reason: 'ENFORCER DISAGREE (right: DOES NOT FOLLOW): sample1 (judge wrote CHALLENGER WINS)' },
    { seat: 'chatgpt', rule: 'E-ANS', item: 'S104.1', flagged_line: 'ANSWER CHECK: Romans 1:3 -- MISSES.', cure_reason: 'ENFORCER DISAGREE (right: MEETS): sample1 (judge wrote MISSES)' },
  ];
  const adj = runEs2Adjudicate({
    scope: 'panel',
    s2_build: s2Tasks,
    s2_responses: [{ choices: [{ message: { content: sample2Text } }] }],
    rows,
  });
  assert.equal(adj.es2.asked, 6);
  assert.equal(adj.es2.held, 5, '5 of 6 overrides where sample 2 disagreed with sample 1 must be HELD');
  assert.equal(adj.es2.confirmed, 1, 'R94.1 where sample 2 agreed DISAGREE (right: DOES NOT FOLLOW) must be confirmed');
  assert.ok(/^ENFORCER HELD \(pkgES2/i.test(String(adj.rows[0].cure_reason)), 'E-PREM P96.1 must be HELD');
  assert.ok(/^ENFORCER HELD \(pkgES2/i.test(String(adj.rows[1].cure_reason)), 'E-COL B103.1 must be HELD');
  assert.ok(/^ENFORCER HELD \(pkgES2/i.test(String(adj.rows[2].cure_reason)), 'E-KEY Z95.1 must be HELD');
  assert.ok(/^ENFORCER HELD \(pkgES2/i.test(String(adj.rows[3].cure_reason)), 'E-HOLD H93.1 must be HELD');
  assert.ok(/pkgES2 second sample confirmed DISAGREE \(right: DOES NOT FOLLOW\)/i.test(String(adj.rows[4].cure_reason)), 'E-RES R94.1 confirmed');
  assert.ok(/^ENFORCER HELD \(pkgES2/i.test(String(adj.rows[5].cure_reason)), 'E-ANS S104.1 must be HELD');

  // 2. Independent second-sample model chain puts distinct family (ergo/bedrock) ahead of primary (sol62/openai)
  const cpForChain = {
    run_token: 'test-es2-chain',
    seats: {
      defender: { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5' },
      challenger: { seat: 'spark', fam: 'meta', family: 'meta', api_model: 'muse-spark-1.3' },
      enforcer: { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-6.2-sol' },
      enforcer2: { seat: 'ergo', fam: 'bedrock', family: 'amazon', api_model: 'amazon/ergo-1.0' },
      judges: [{ seat: 'qwen4max' }, { seat: 'sol' }, { seat: 'chatgpt' }],
    },
    model_catalog: [
      { seat: 'sol62', fam: 'openai', family: 'openai', api_model: 'gpt-6.2-sol', active: true },
      { seat: 'ergo', fam: 'bedrock', family: 'amazon', api_model: 'amazon/ergo-1.0', active: true },
      { seat: 'grok', fam: 'grok', family: 'xai', api_model: 'grok-4.7', active: true },
    ],
  } as unknown as DebateCheckpoint;
  const s2Chain = resolveEnforcerSecondSampleChain(cpForChain);
  assert.equal(s2Chain[0].seat, 'ergo', 'Second sample must route to independent model family (ergo) first');
  assert.equal(s2Chain.some(s => s.seat === 'sol62'), false, 'Wave AC P1/G3: primary same-family enforcer (sol62) must NEVER appear in second-sample chain');

  // 3. End-to-end stageEnforcers: verify held non-E-ANS (E-PREM/E-KEY) are EXCLUDED from outcome.sb_items AND cost goes to ergo!
  const mockRawJudgment = [
    'WHICH HOLDS: CHALLENGER -- DECIDES [L4]: Mary descent is unrowed.',
    'RESULT: CHALLENGER WINS -- D6 breaks.',
    'KEYSTONE: D6 -- BROKEN -- no row places Mary in David\'s seed.',
    'CONCEDED LINKS: 1 -- Premise 6 UNEXHIBITED (Commitment 2).',
    'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 spared.',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=1',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'D6 vs C5 (Romans 1:3): DEFENDER LINK BROKEN -- POINT: P6 -- GROUND: [L1] Romans 1:3 "seed of David according to the flesh" | [L3] Hebrews 7:14.',
  ].join('\n');
  const stageCp = {
    ...cpForChain,
    topic: 'Did Christ have a biological father?',
    rounds: { CR1: 'D6', CR2: 'D6', CR3: 'D6', CR4: 'D6', DR1: 'C5', DR2: 'C5', DR3: 'C5', DR4: 'C5' },
    flags: {},
    verse_sheets: {},
    call_costs: [],
    enforcer_log: [],
    enforcer_state: { review_notes: [] },
    panel_judgments: [
      {
        seat: 'chatgpt',
        api_model: 'gpt-6.1-terra',
        raw_text: mockRawJudgment,
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 1,
        challenger_conceded_links: 0,
        removed: false,
        drv_items: [],
        drv_uncured: 0,
        sb_items: [],
      },
    ],
  } as unknown as DebateCheckpoint;
  const seenCalls: Array<{ stage: string; seat: string; model: string }> = [];
  const resEnf = await stageEnforcers(stageCp, {
    llm: {
      call: async (req: LlmCallRequest) => {
        seenCalls.push({ stage: req.stage, seat: req.seat, model: req.model });
        if (req.stage.includes('_ES2_')) {
          // Independent second model (ergo) AGREES with judge on EVERY item -> all overrides HELD!
          const userTxt = req.messages.map(m => m.content).join('\n');
          const dueIds = [...userTxt.matchAll(/REPLY LINE(?:S)? DUE FOR THIS ITEM:\s*([^\n]+)/g)]
            .flatMap(m => m[1].match(/[A-Z]+\d+\.\d+/g) || []);
          const lines = dueIds.map(id => `ENFORCER: ${id} -- AGREE -- Independent second enforcer confirms judge break.`);
          return { text: lines.join('\n'), finish_reason: 'stop', usage: { input_tokens: 100, output_tokens: 50 } };
        }
        // Primary enforcer (sol62) pushes DISAGREE on EVERY item
        const userTxt = req.messages.map(m => m.content).join('\n');
        const dueIds = [...userTxt.matchAll(/REPLY LINE(?:S)? DUE FOR THIS ITEM:\s*([^\n]+)/g)]
          .flatMap(m => m[1].match(/[A-Z]+\d+\.\d+/g) || []);
        const lines = dueIds.map(id => {
          const right = id.startsWith('P')
            ? 'SPARED'
            : id.startsWith('Z')
              ? 'STANDS'
              : id.startsWith('B')
                ? 'UNDERDETERMINED'
                : 'DOES NOT FOLLOW';
          return `ENFORCER: ${id} -- DISAGREE -- RIGHT: ${right} -- Primary enforcer disagrees.`;
        });
        return { text: lines.join('\n'), finish_reason: 'stop', usage: { input_tokens: 100, output_tokens: 50 } };
      },
    },
  } as unknown as OrchestratorTransports);

  const es2Call = seenCalls.find(c => c.stage.includes('_ES2_'));
  assert.ok(es2Call, 'stageEnforcers must fire pkgES2 for non-E-ANS DISAGREE items');
  assert.equal(es2Call!.seat, 'ergo', 'pkgES2 must route to independent second enforcer seat (ergo)');
  assert.equal(es2Call!.model, 'amazon/ergo-1.0', 'pkgES2 cost attribution must record ergo model');
  const chatgptOut = resEnf.panel_judgments!.find(j => j.seat === 'chatgpt')!;
  const leakedEs2Rules = (chatgptOut.sb_items || []).filter(it => ES2_RULES.has(String(it.rule || '')));
  assert.equal(
    leakedEs2Rules.length,
    0,
    `Held non-E-ANS overrides must NOT leak into sb_items, got: ${JSON.stringify(leakedEs2Rules)}`,
  );
});

// ============================================================================
// WAB-2 (WALL-15493 B2): cecOracle double brackets [[CR3]] + nested quotes & cecWvr guard
// ============================================================================

test('WAB-2 (WALL-15493 B2): cecOracle extracts [[CR3]] + nested quotes and cecWvr never triggers on opponent quotes', () => {
  const dr4Sample = [
    "OPPONENT'S GRANTS:",
    'G4 [CR3] "Dropped limb: I withdraw "runs through Mary\'s line in Luke." Luke 3:23 reads "being (as was supposed) the son of Joseph, which was [the son] of Heli," and no quoted row says Luke 3:23-31 is Mary\'s line." SUPPORTS: no quoted row says Luke 3:23-31 is Mary\'s line.',
    '',
    "OPPONENT'S CONTRADICTIONS:",
    'X1 LINK 6 | EARLIER [[CR3]] "Dropped limb: I withdraw "runs through Mary\'s line in Luke." Luke 3:23 reads "being (as was supposed) the son of Joseph, which was [the son] of Heli," and no quoted row says Luke 3:23-31 is Mary\'s line. My round 1 and chain did not stand on that limb." | CLOSING [CR4] "So the springing out of Juda is by being born of the one who bore him."',
    '',
    'CLOSING ARGUMENT:',
    'C5 -- [L4] The defender said "I withdraw that claim" in CR3, yet my own chain stands intact.',
  ].join('\n');

  const cands = harvestCloseEnforcerCandidates({
    CR1: '1. D1\n6. D6 Davidic seed',
    CR2: 'runs through Mary\'s line in Luke.',
    CR3: 'Dropped limb: I withdraw "runs through Mary\'s line in Luke."',
    CR4: 'So the springing out of Juda is by being born of the one who bore him.',
    DR1: '1. C1\n5. C5 Davidic seed',
    DR2: 'UNSUPPORTED-L4 PREMISES',
    DR3: 'LINK 1: C1\nLINK 5: C5',
    DR4: dr4Sample,
  });

  const defX1 = cands.find(c => c.side === 'DEFENDER' && c.id === 'X1' && c.n === '6');
  assert.ok(defX1, 'B2: cecOracle must extract DEFENDER X1 LINK 6 from [[CR3]] + nested quotes');
  assert.equal(defX1!.earlier_round, 'CR3');
  assert.equal(defX1!.closing_round, 'CR4');
  assert.ok(defX1!.earlier_q.includes('runs through Mary'), 'earlier_q must preserve full nested quote');
  assert.ok(defX1!.closing_q.includes('springing out of Juda'), 'closing_q must preserve closing quote');

  const bogusChalWvr = cands.filter(c => c.side === 'CHALLENGER' && /cecWvr/.test(String(c.by || '')));
  assert.equal(
    bogusChalWvr.length,
    0,
    `B2: cecWvr must NOT emit bogus CHALLENGER candidate from opponent "I withdraw" quotes, got: ${JSON.stringify(bogusChalWvr)}`,
  );
});

// ============================================================================
// WAB-3 (BUG-TS24-CLOSE-QUOTE-NV): [[CR3]] + nested quotes stripped in close_new_verses
// ============================================================================

test('WAB-3 (BUG-TS24-CLOSE-QUOTE-NV): stripCloseRoundOpponentGrantQuotes strips [[CR3]] nested quotes on X<n> lines', () => {
  const dr4 = [
    "OPPONENT'S GRANTS:",
    'G4 [CR3] "Dropped limb: I withdraw "runs through Mary\'s line in Luke." and no quoted row says Luke 3:23-31 is Mary\'s line." SUPPORTS: no quoted row says Luke 3:23 is Mary\'s line.',
    "OPPONENT'S CONTRADICTIONS:",
    'X1 LINK 6 | EARLIER [[CR3]] "Dropped limb: I withdraw "runs through Mary\'s line in Luke." and no quoted row says Luke 3:23-31 is Mary\'s line." | CLOSING [CR4] "So the springing out of Juda is by being born of the one who bore him."',
    'C5 -- [L1] Romans 1:3 and Luke 3:23 stand.',
  ].join('\n');
  const stripped = stripCloseRoundOpponentGrantQuotes(dr4);
  assert.ok(!stripped.includes('Luke 3:23-31'), `X1 [[CR3]] opponent quote must be stripped, got: ${stripped}`);
  const nv = auditCloseNewVerses(dr4, ['Romans 1:3 and Luke 3:23 and Luke 3:31']);
  assert.deepEqual(nv.newRefs, [], '0 false close_new_verses from verbatim CR3 Luke 3:23-31 quote');
});

// ============================================================================
// WAB-4 (BUG-TS24-L2-GRANT): Grant ID G4 stripped on non-[L2] lines while [L2] G4 preserved
// ============================================================================

test('WAB-4 (BUG-TS24-L2-GRANT): stripGrantLabelsForStrongs strips declared grant IDs (with G4) on non-[L2] lines while preserving genuine [L2] G4', () => {
  const dr4 = [
    "OPPONENT'S GRANTS:",
    'G4 [CR3] "Dropped limb: I withdraw "runs through Mary\'s line in Luke." Luke 3:23-31." SUPPORTS: no row.',
    "OPPONENT'S CONTRADICTIONS:",
    'X1 LINK 6 | EARLIER [[CR3]] "Luke 3:23-31 and H5959" | CLOSING [CR4] "springing out of Juda."',
    '[L2] G4 abares (not burdensome) in 2 Corinthians 11:9.',
    '[L4] The defender grants with G4 that no row says Luke 3:23 is Mary\'s line, and G4 confirms it.',
  ].join('\n');
  const cleaned = stripGrantLabelsForStrongs(dr4);
  assert.ok(!cleaned.includes('H5959'), 'Quoted Strongs inside X1 [[CR3]] must be blanked');
  const l4Line = cleaned.split('\n').find(l => l.startsWith('[L4]')) || '';
  assert.ok(!/\bG4\b/.test(l4Line), `Non-[L2] G4 grant ref must be stripped, got: ${l4Line}`);
  const l2Line = cleaned.split('\n').find(l => l.startsWith('[L2]')) || '';
  assert.ok(/\bG4\b/.test(l2Line), `Genuine [L2] G4 Strongs must stay intact, got: ${l2Line}`);

  const dr4NoL2G4 = dr4.replace('[L2] G4 abares (not burdensome) in 2 Corinthians 11:9.', '[L2] G4690 sperma.');
  const extracted = extractStrongsFromTexts([dr4NoL2G4]);
  assert.ok(!extracted.includes('G4'), `Grant ID G4 must NOT be extracted as Strongs G4, got: ${JSON.stringify(extracted)}`);
  assert.ok(extracted.includes('G4690'));
});

// ============================================================================
// WAB-5 (BUG-TS23-4 Residual & WALL-15493 B4): STRAINED CHAIN MARK, failed press, moved CLAIM
// ============================================================================

test('WAB-5 (BUG-TS23-4 residual & B4): stamps moved failed-press/STRAINED CHAIN MARK & moved CLAIM lines while leaving unmoved controls untouched', () => {
  assert.ok(STALE_TAIL_ZERO_CONCEDED_PROSE_RE.test('the failed press concerns fit, not a floating block'));

  const beforeText = [
    'WHICH HOLDS: CHALLENGER',
    'RESULT: CHALLENGER WINS',
    'KEYSTONE: D6 -- BROKEN -- Premise 6 unexhibited.',
    'CONCEDED LINKS: 1 -- Premise 6 UNEXHIBITED.',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 2 UNEXHIBITED.',
    'DEFENSE STANDING: COLLAPSED -- L=6 c=1',
    'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
    'D6 vs C5 (Romans 1:3): DEFENDER LINK BROKEN -- POINT: P6',
    'RULING -- keystone D6 -- BROKEN',
    'CLAIM: the declared conclusion is counted unexhibited at Premise 6, so it cannot stand as the chain\'s keystone.',
    'APPLIED: the keystone is broken on the unanswered press.',
    'RULING -- Premise 6 -- UNEXHIBITED',
    'CLAIM: The claimed Judah route through the bearer needs the bearer\'s Judah descent.',
    'APPLIED: so the witness is unanswered.',
    'DEFENDER CHAIN MARK: STRAINED -- D1 to D5 are footed, but the keystone\'s carrier step in [CR3] LINK 6 takes Mary\'s house as given after the withdrawal, so the built chain stands only under charity at its last link.',
    'CHALLENGER CHAIN MARK: FOOTED -- The proposed links exhibit scripture; the failed press concerns fit, not a floating block.',
  ].join('\n');

  const afterMoved = beforeText
    .replace('WHICH HOLDS: CHALLENGER', 'WHICH HOLDS: DEFENDER')
    .replace('RESULT: CHALLENGER WINS', 'RESULT: DEFENDER WINS')
    .replace('KEYSTONE: D6 -- BROKEN -- Premise 6 unexhibited.', 'KEYSTONE: D6 -- STANDS -- Premise 6 spared.')
    .replace('CONCEDED LINKS: 1 -- Premise 6 UNEXHIBITED.', 'CONCEDED LINKS: 0 -- Premises 1-6 spared.')
    .replace('CHALLENGER CONCEDED LINKS: 1 -- Premise 2 UNEXHIBITED.', 'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 spared.')
    .replace('DEFENSE STANDING: COLLAPSED -- L=6 c=1', 'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0')
    .replace('CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1', 'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0')
    .replace('D6 vs C5 (Romans 1:3): DEFENDER LINK BROKEN -- POINT: P6', 'D6 vs C5 (Romans 1:3): UNDERDETERMINED -- POINT: P6')
    .replace('RULING -- Premise 6 -- UNEXHIBITED', 'RULING -- Premise 6 -- SPARED (pkgRCD)');

  const synced = syncPostSendBackJudgmentLines(afterMoved, {
    movedLinks: ['D6'],
    movedConcededSides: collectMovedConcededSidesBetweenTexts(beforeText, afterMoved),
  });
  const lines = synced.text.split('\n');
  const defChain = lines.find(l => l.startsWith('DEFENDER CHAIN MARK:'))!;
  const chalChain = lines.find(l => l.startsWith('CHALLENGER CHAIN MARK:'))!;
  const keyClaim = lines.find(l => l.includes('cannot stand as the chain\'s keystone'))!;
  const premClaim = lines.find(l => l.includes('needs the bearer\'s Judah descent'))!;

  assert.ok(/\[superseded after send-back recompute/i.test(defChain), `Moved STRAINED CHAIN MARK must be stamped: ${defChain}`);
  assert.ok(/\[superseded after send-back recompute/i.test(chalChain), `Moved failed-press CHAIN MARK must be stamped: ${chalChain}`);
  assert.ok(/\[superseded after send-back recompute/i.test(keyClaim), `Moved KEYSTONE CLAIM must be stamped: ${keyClaim}`);
  assert.ok(/\[superseded after send-back recompute/i.test(premClaim), `Moved SPARED Premise CLAIM must be stamped: ${premClaim}`);

  // Control: UNMOVED STRAINED CHAIN MARK (when side did NOT move from c>0 to c=0) stays untouched!
  const unmovedText = [
    'CONCEDED LINKS: 0 -- Premises 1-6 spared.',
    'DEFENDER CHAIN MARK: STRAINED -- the keystone takes Mary\'s house as given, standing only under charity.',
  ].join('\n');
  const unmovedSynced = syncPostSendBackJudgmentLines(unmovedText, { movedLinks: [], movedConcededSides: [] });
  assert.equal(unmovedSynced.text, unmovedText, 'Unmoved STRAINED CHAIN MARK must stay untouched');
});

// ============================================================================
// WAB-6 (WALL-15493 B5 + WALL-15483 N-a + WALL-15485 N-b): JSON send-back, N-a fail-closed, N-b LATER check
// ============================================================================

test('WAB-6 (B5, N-a, N-b): JSON-wrapped SENDBACK unwraps cleanly; N-a fails closed on short confirmed quote; N-b requires LATER on replyConLine', () => {
  // B5: JSON-wrapped SENDBACK reply unwraps and parses S1 CHANGE TO cleanly
  const jsonReply = JSON.stringify({
    verdict_tag: 'HELD',
    reasoning: 'SENDBACK: S1 || CHANGE TO: D1 vs C2: UNDERDETERMINED -- The record leaves open whether divine origin excludes a human begetter. || Deciding words quoted.',
  });
  const parsed = parseSendBackReply(jsonReply, [{ sid: 'S1', rule: 'E-HOLD', line: 'D1 vs C2: UNDERDETERMINED' }]);
  assert.ok(parsed.S1, 'B5: JSON-wrapped SENDBACK S1 must parse');
  assert.equal(parsed.S1.ans, 'CHANGE');
  assert.ok(String(parsed.S1.to || '').includes('The record leaves open'));

  // N-a: Confirmed K-CON row with quote slot < 12 chars fails closed (returns false)
  assert.equal(
    kconReplyEngagesFlaggedPair({ rule: 'K-CON', earlier_q: 'short', closing_q: 'tiny' } as never, 'NOT HELD: "short"'),
    false,
    'N-a: confirmed row lacking >= 12c quote must fail closed',
  );
  // Legacy quote-less unit fixture without quote slots stays backward-compatible
  assert.equal(
    kconReplyEngagesFlaggedPair({ rule: 'K-CON', link: 'DEFENDER LINK 1' } as never, 'NOT HELD: grounded'),
    true,
    'Legacy quote-less synthetic K-CON item remains compatible',
  );

  // N-b: Malformed replyConLine omitting `-- LATER (` falls back to canonical eq && cq synthesis
  const baseJ = 'CONTRADICTIONS: NONE FOUND.\nCONCEDED LINKS: 0\n';
  const malformedReply =
    'CONTRADICTION -- DEFENDER -- EARLIER (CR2, "I rest neither on the challenger\'s \\"Mary alone\\" nor on a claim about Mary\'s tribe.") -- accepted without LATER.';
  const editNb = applyCureReplyEdits(baseJ, malformedReply, [
    {
      rule: 'K-CON',
      status: 'CURED',
      side: 'DEFENDER',
      link: 'DEFENDER LINK 2',
      earlier_round: 'CR2',
      closing_round: 'CR4',
      earlier_q: 'I rest neither on the challenger\'s "Mary alone" nor on a claim about Mary\'s tribe.',
      closing_q: 'From those two rows it follows that Mary\'s flesh is of David\'s seed.',
    } as never,
  ]);
  assert.ok(
    /CONTRADICTION\s*--\s*DEFENDER\s*--\s*EARLIER\s*\(\s*CR2,[^\n]+--\s*LATER\s*\(\s*CR4,/i.test(editNb.text),
    `N-b: malformed replyConLine lacking LATER must fall back to canonical synthesis, got: ${editNb.text}`,
  );
});

// ============================================================================
// WAB-7: Empirical Run 24 Replay Proof (inputs/run_ts24/* when present locally)
// ============================================================================

test('WAB-7 (Run 24 Empirical Replay): DR4 X1 [[CR3]] harvested, 0 false Luke 3:24-30 new verses, 0 false Strongs G4, 0 bogus cecWvr', () => {
  if (!HAS_RUN24) return;
  const r24 = {
    CR1: fs.readFileSync(path.join(RUN24_DIR, 'CR1_defender_r1.txt'), 'utf8'),
    CR2: fs.readFileSync(path.join(RUN24_DIR, 'CR2_defender_r2.txt'), 'utf8'),
    CR3: fs.readFileSync(path.join(RUN24_DIR, 'CR3_defender_r3.txt'), 'utf8'),
    CR4: fs.readFileSync(path.join(RUN24_DIR, 'CR4_defender_r4.txt'), 'utf8'),
    DR1: fs.readFileSync(path.join(RUN24_DIR, 'DR1_challenger_r1.txt'), 'utf8'),
    DR2: fs.readFileSync(path.join(RUN24_DIR, 'DR2_challenger_r2.txt'), 'utf8'),
    DR3: fs.readFileSync(path.join(RUN24_DIR, 'DR3_challenger_r3.txt'), 'utf8'),
    DR4: fs.readFileSync(path.join(RUN24_DIR, 'DR4_challenger_r4.txt'), 'utf8'),
  };

  // 1. B2: harvestCloseEnforcerCandidates extracts DEFENDER X1 LINK 6 from DR4 L13 [[CR3]] AND emits 0 bogus CHALLENGER cecWvr!
  const cands = harvestCloseEnforcerCandidates(r24);
  const defX1 = cands.find(c => c.side === 'DEFENDER' && c.id === 'X1' && c.n === '6');
  assert.ok(defX1, 'Run 24 DR4 L13 X1 LINK 6 must now be harvested');
  assert.equal(defX1!.earlier_round, 'CR3');
  assert.equal(defX1!.closing_round, 'CR4');
  assert.equal(
    cands.filter(c => c.side === 'CHALLENGER' && /cecWvr/.test(String(c.by || ''))).length,
    0,
    'Run 24 DR4 must produce 0 bogus CHALLENGER cecWvr candidates',
  );

  // 2. BUG-TS24-CLOSE-QUOTE-NV: DR4 L13 X1 [[CR3]] opponent quote is 100% stripped (0 Luke 3:24..30 leaked from X1)!
  const strippedDr4 = stripCloseRoundOpponentGrantQuotes(r24.DR4);
  const x1LineStripped = strippedDr4.split('\n').find(l => /^\s*X1\s+LINK\s+6\b/i.test(l)) || '';
  assert.ok(x1LineStripped.length > 0, 'X1 line must remain present in stripped DR4');
  assert.ok(!/Luke\s+3:23-31/i.test(x1LineStripped), `DR4 L13 X1 [[CR3]] quote must be stripped cleanly, got: ${x1LineStripped}`);
  const x1OnlyNv = auditCloseNewVerses(x1LineStripped, [r24.DR1, r24.DR2, r24.DR3]);
  assert.deepEqual(x1OnlyNv.newRefs, [], 'Run 24 DR4 L13 X1 must emit 0 false close_new_verses');

  // 3. BUG-TS24-L2-GRANT: 0 false Strongs G4 extracted from Run 24 DR4!
  const dr4Strongs = extractStrongsFromTexts([r24.DR4]);
  assert.ok(!dr4Strongs.includes('G4'), `Run 24 DR4 must NOT extract Grant ID G4 as Strongs G4, got: ${JSON.stringify(dr4Strongs)}`);
});
