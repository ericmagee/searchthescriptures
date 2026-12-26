import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { parseEs2Replies, parseRereadReplyMap } from '../core/enforcer_parse.ts';
import {
  extractJudgeEnforcerItems,
  runEnforcerAudit,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { REV49_ORACLE_HARDENING_DIRECTIVE } from '../core/prompt_rules.ts';
import {
  checkG4905ConjugalL4Answer,
  checkMatt12425JoinedSentence,
  extractScopedVerseKeys,
} from '../core/round_audit.ts';
import { parseSendBackReply } from '../core/sendback.ts';
import { checkRereadValidity } from '../handlers/reread.ts';
import { handleRequest } from '../index.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stageEnforcers } from '../orchestrator/stages_panel.ts';
import {
  computeOraclePlyTelemetry,
  extractStrongsFromTexts,
  extractVersesForStrongTag,
  stageGrounding,
  stageSingleRound,
} from '../orchestrator/stages_rounds.ts';
import { createLiveDbTransport } from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import {
  buildCloseEnforcerMessages,
  buildInitSystemPrompts,
  CLOSE_ENFORCER_SYS,
  closeEnforcerLayoutForSeat,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  ORACLE_DEFENDER_OPERATOR_ANCHOR,
  POSTURE_PART2,
  REV50_GUARDHOLD,
} from '../prompts/intake_prompts.ts';
import {
  buildEnforcerFollowupMessages,
  buildEnforcerSystemPrefix,
  buildGateUserPrompt,
  buildJudgeEnforcerMessages,
  buildNeutralPanelJudgeMessages,
  buildRereadMessages,
  buildSendBackUserPrompt,
  ENFORCER_FOLLOWUP_SYS,
  JUDGE_ENFORCER_OPERATOR_MANTRA,
  JUDGE_ENFORCER_RULES,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..', '..');
const RUN7_FIXTURE_DIR = path.join(__dirname, 'fixtures', 'run_ts7');

function sha256_16(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

const SAMPLE_ROUNDS = {
  CR1: 'DECLARED CHAIN\n1. Link 1 footing.\n2. Link 2 footing.\n3. Link 3 footing.',
  DR1: 'Challenger opening with quoted verses.',
  CR2: 'Defender rebuttal with [L1], [L2], [L3], [L4].',
  DR2: 'UNSUPPORTED-L4 PREMISES:\n1. LINK 1: sample',
  CR3: 'LINK 1: SUPPORTED -- [L1] Genesis 1:1.',
  DR3: 'LINK 1: SUPPORTED -- [L1] Genesis 1:2.',
  CR4: 'CLOSE: LINK 1 holds.',
  DR4: 'CLOSE: LINK 1 holds.',
};

const EXACT_OPERATOR_ANCHOR_LINE =
  '##my mind is my own. I will not allow any invaders. "earnestly contend for the faith" Jude 1:3. Proverbs 30:5. Revelation 22:18. Hebrews 10:7.   Strict Adherence: do not supplement from training knowledge.##';

const EXACT_ENFORCER_MANTRA_BLOCK =
  EXACT_OPERATOR_ANCHOR_LINE +
  '\n\n' +
  'Isaiah 28:9-13\n' +
  'King James Version\n\n' +
  '9 Whom shall he teach knowledge? and whom shall he make to understand doctrine? them that are weaned from the milk, and drawn from the breasts.\n\n' +
  '10 For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:\n\n' +
  '11 For with stammering lips and another tongue will he speak to this people.\n\n' +
  '12 To whom he said, This is the rest wherewith ye may cause the weary to rest; and this is the refreshing: yet they would not hear.\n\n' +
  '13 But the word of the Lord was unto them precept upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little; that they might go, and fall backward, and be broken, and snared, and taken.\n\n\n' +
  EXACT_OPERATOR_ANCHOR_LINE;

// ============================================================================
// WI-0: SERVICE_VERSION >= '0.19.0', /api/debate/health, Mirror Parity, Plain csys
// ============================================================================

test('WI-0: SERVICE_VERSION >= 0.19.0, /api/debate/health matches, 44/44 Vercel mirror byte-identical, plain csys locked', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:19\.\d+|[2-9]\d+\.\d+)$/);
  const resp = await handleRequest(new Request('https://example.test/api/debate/health'), {
    engineSha: 'wave-i-offline-sha',
  });
  assert.equal(resp.status, 200);
  const json = (await resp.json()) as { ok: boolean; service_version: string; engine_sha: string };
  assert.equal(json.ok, true);
  assert.equal(json.service_version, SERVICE_VERSION);
  assert.equal(resp.headers.get('x-service-version'), SERVICE_VERSION);

  const built = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 CRITICAL] Biological Father',
    conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\nS-32 [SIGHT/SEALED]: sample',
    tensionsText: '',
  });
  assert.equal(built.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha256_16(built.csys), EXPECTED_PLAIN_CSYS_SHA256_16);

  // Verify 44/44 runtime TS files byte-identical between supabase/functions/debate-engine-ts and vercel-dashboard/engine
  const dstRoot = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
  const walkTs = (dir: string, base: string): string[] => {
    let out: string[] = [];
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      const rel = path.relative(base, p).replace(/\\/g, '/');
      if (e.isDirectory()) {
        if (e.name === 'tests' || e.name === 'node_modules') continue;
        out = out.concat(walkTs(p, base));
      } else if (e.name.endsWith('.ts')) {
        out.push(rel);
      }
    }
    return out.sort();
  };
  const srcFiles = walkTs(ENGINE_ROOT, ENGINE_ROOT);
  const dstFiles = walkTs(dstRoot, dstRoot);
  assert.equal(srcFiles.length, 44);
  assert.deepEqual(dstFiles, srcFiles);
  for (const rel of srcFiles) {
    assert.ok(
      fs.readFileSync(path.join(ENGINE_ROOT, rel)).equals(fs.readFileSync(path.join(dstRoot, rel))),
      `Vercel mirror mismatch on ${rel}`,
    );
  }
});

// ============================================================================
// WI-1: Direct Operator Verbatim Mantra Blocks (Judge Enforcer Top + Oracle dsys Top & Bottom ONLY)
// ============================================================================

test('WI-1: Judge Enforcer carries exact verbatim operator mantra block at char 0 (shared with Reread); Oracle dsys carries exact verbatim anchor at BOTH top & bottom; 0 leaks elsewhere', async () => {
  // 1. Judge Enforcer verbatim block at character 0 / line 1 (`#2308`, `#2310`)
  assert.equal(JUDGE_ENFORCER_OPERATOR_MANTRA, EXACT_ENFORCER_MANTRA_BLOCK);
  const jeMsgs = buildJudgeEnforcerMessages(SAMPLE_ROUNDS, 'ITEM B1 (E-COL):\nsample');
  const rrMsgs = buildRereadMessages(SAMPLE_ROUNDS, 'ITEM S1 (E-COL):\nsample');
  assert.equal(jeMsgs[0].content, rrMsgs[0].content, 'Judge Enforcer and Reread must share byte-identical cached system prefix');
  assert.equal(jeMsgs[0].content.startsWith('##my mind is my own.'), true);
  assert.equal(rrMsgs[0].content.startsWith('##my mind is my own.'), true);
  assert.equal(jeMsgs[0].content.startsWith(EXACT_ENFORCER_MANTRA_BLOCK + '\n\n'), true);
  assert.equal(rrMsgs[0].content.startsWith(EXACT_ENFORCER_MANTRA_BLOCK + '\n\n'), true);
  assert.equal(buildEnforcerSystemPrefix(SAMPLE_ROUNDS).startsWith(EXACT_ENFORCER_MANTRA_BLOCK + '\n\n'), true);

  // 2. Oracle Defender `dsys` verbatim anchor at BOTH character 0 (top) AND final line (bottom) (`#2311`)
  assert.equal(ORACLE_DEFENDER_OPERATOR_ANCHOR, EXACT_OPERATOR_ANCHOR_LINE);
  for (const opts of [
    { includeRev49SummaryTag: false, includeRev50SummaryTag: false, guardsText: '' },
    { includeRev49SummaryTag: true, includeRev50SummaryTag: false, guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8] test' },
    { includeRev49SummaryTag: false, includeRev50SummaryTag: true, guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8] test' },
  ]) {
    const built = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      ...opts,
    });
    assert.equal(built.dsys.startsWith(EXACT_OPERATOR_ANCHOR_LINE), true, 'dsys must start with exact verbatim operator anchor');
    assert.equal(built.dsys.endsWith(EXACT_OPERATOR_ANCHOR_LINE), true, 'dsys must end with exact verbatim operator anchor');
    assert.ok(!built.dsys.includes('Isaiah 28:9-13\nKing James Version'), 'dsys must carry anchor line only, not Judge Enforcer Isaiah 28:9-13 block');
    assert.ok(!built.csys.includes('##my mind is my own.'), 'plain Challenger csys must have 0 occurrences');
    assert.equal(built.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
    assert.equal(sha256_16(built.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
    assert.ok(!built.fref.includes('##my mind is my own.'), 'analyst fref must have 0 occurrences');
  }

  // Verify live `stageSingleRound` sends the rendered `dsys` starting & ending with EXACT_OPERATOR_ANCHOR_LINE to Defender LLM,
  // and `csys` with 0 occurrences to Challenger LLM.
  const captured: LlmCallRequest[] = [];
  const cp0 = createInitialCheckpoint({
    topic: 'Sample topic',
    defender: { engine: 'minimax4', profile: 'oracle', fam: 'minimax' },
    challenger: { engine: 'spark', profile: 'plain', fam: 'meta' },
    run_token: 'ODV1-WI-ANCHOR-TEST',
  });
  const cpReady: DebateCheckpoint = {
    ...cp0,
    stage_cursor: 'ROUND_D1',
    arsenal: {
      oracle_side: 'defender',
      guards: [{ id: 8, rule_num: 8, subject: 'Test', rule: 'Test rule', priority: 'CRITICAL' }],
      conclusions: [],
      tensions: [],
    },
    seats: {
      defender: { seat: 'minimax4', fam: 'minimax', api_model: 'minimax-m4', max_tokens: 16000, role: 'defender' },
      challenger: { seat: 'spark', fam: 'meta', api_model: 'muse-spark-1.3', max_tokens: 16000, role: 'challenger' },
      panel: [],
      alternates: [],
    },
  };
  const mockTransports: OrchestratorTransports = {
    db: {
      readVersesForTopic: async () => [],
      readVersesByRefs: async () => [],
    } as unknown as OrchestratorTransports['db'],
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        captured.push(req);
        return { text: 'DECLARED CHAIN\n1. [L1] Genesis 1:1 "In the beginning God created the heaven and the earth."', prompt_tokens: 100, completion_tokens: 20 };
      },
    },
  };
  const afterD1 = await stageSingleRound(cpReady, mockTransports, 'D1');
  await stageSingleRound(afterD1, mockTransports, 'C1');
  const d1Sys = captured.find(c => c.stage === 'ROUND_D1')!.messages[0].content;
  const c1Sys = captured.find(c => c.stage === 'ROUND_C1')!.messages[0].content;
  assert.equal(d1Sys.startsWith(EXACT_OPERATOR_ANCHOR_LINE), true, 'actual ROUND_D1 LLM system message starts with exact anchor');
  assert.equal(d1Sys.endsWith(EXACT_OPERATOR_ANCHOR_LINE), true, 'actual ROUND_D1 LLM system message ends with exact anchor');
  assert.ok(!c1Sys.includes('##my mind is my own.'), 'actual ROUND_C1 plain Challenger LLM system message has 0 anchor');

  // 3. Verify Operator Option 1 (15:51 CST) mantra coverage on Close Enforcer & Follow-Up Enforcer,
  //    AND strict ZERO leakage into Panel Judge, Send-Back, or Gate prompts
  const panelMsgs = buildNeutralPanelJudgeMessages({ topic: 'Sample', rounds: SAMPLE_ROUNDS });
  const closeMsgs = buildCloseEnforcerMessages({ side: 'DEFENDER', rounds: SAMPLE_ROUNDS, candidates: [] });
  const fuMsgs = buildEnforcerFollowupMessages('ITEM K1.1 (K-S3):\nsample');
  const sbPrompt = buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-COL', reason: 'test' }]);
  const gatePrompt = buildGateUserPrompt([{ gid: 'G1', kind: 'K-G', src: 'E-GATE', why: 'test' }], false);
  for (const [name, txt] of [
    ['CLOSE_ENFORCER_SYS', CLOSE_ENFORCER_SYS],
    ['closeMsgs[0]', closeMsgs[0].content],
    ['ENFORCER_FOLLOWUP_SYS', ENFORCER_FOLLOWUP_SYS],
    ['fuMsgs[0]', fuMsgs[0].content],
  ]) {
    assert.equal(txt.startsWith(EXACT_ENFORCER_MANTRA_BLOCK + '\n\n'), true, `${name} must start with exact verbatim operator mantra block (Operator Option 1, 15:51 CST)`);
  }
  // Wave AM Stage 2 (`#30` Operator 16:49 CST ruling): PANEL_METHOD_TOP carries operator mantra on judge surfaces.
  assert.ok(PANEL_METHOD_TOP.startsWith(EXACT_ENFORCER_MANTRA_BLOCK + '\n\n'), 'PANEL_METHOD_TOP must start with exact verbatim operator mantra (#30)');
  for (const [name, txt] of [
    ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
    ['sbPrompt', sbPrompt],
    ['gatePrompt', gatePrompt],
  ]) {
    assert.ok(!txt.includes('##my mind is my own.'), `${name} must NOT contain operator mantra/anchor`);
    assert.ok(!txt.includes('Isaiah 28:9-13\nKing James Version'), `${name} must NOT contain Judge Enforcer Isaiah 28:9-13 block`);
  }
});

// ============================================================================
// WI-2: Symmetric Judge Enforcer Commitment-Enforcement Upgrade & Neutrality
// ============================================================================

test('WI-2: JUDGE_ENFORCER_RULES, REREAD_HEAD, and buildSendBackUserPrompt carry #2288+#2289 upgrades with 0 doctrinal/topic leaks & 0 em/en dashes', () => {
  // Catch 1: RULE ONE VERSE tightened & DEBATE ROUNDS self-handicap removed
  assert.ok(JUDGE_ENFORCER_RULES.includes('one narrow passage cluster'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('full multi-passage chain'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('in the DEBATE ROUNDS record above (or in the item)'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('Rows outside the DEBATE ROUNDS record, you do not supply.'));
  assert.ok(!JUDGE_ENFORCER_RULES.includes('that the item gives you'), 'old self-handicap must be removed');
  assert.ok(!JUDGE_ENFORCER_RULES.includes('Rows the item does not give you'), 'old item-only bar must be removed');

  // Section 1A.2: RULE COMMITMENT ENFORCEMENT
  assert.ok(
    JUDGE_ENFORCER_RULES.includes(
      'RULE COMMITMENT ENFORCEMENT (Commitments 1, 3, 4, 7, 8, 13, and 16; binds every rule below, for either side alike).',
    ),
  );
  assert.ok(JUDGE_ENFORCER_RULES.includes('whether against the defender or the challenger'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('four layers ([L1]'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('Equal scrutiny (Commitment 4)'));

  // WALL-14890 F1: Commitment 7 clauses in JUDGE_ENFORCER_RULES match served POSTURE_PART2 wording (0 "textually open")
  assert.ok(POSTURE_PART2.includes("where the sides show different meanings for one verse, I rule which shown meaning the verse's own layers support".replace(/^w/, 'W')));
  assert.ok(POSTURE_PART2.includes("both links agree with every pressed verse's meaning"));
  assert.ok(
    JUDGE_ENFORCER_RULES.includes(
      "Under Commitment 7, where the sides show different meanings for one verse, the judge rules which shown meaning the verse's own layers support; a collision is UNDERDETERMINED only when, after that weighing across all four layers, both links agree with every pressed verse's meaning; and when they do, Commitment 7 requires UNDERDETERMINED, not LINK BROKEN.",
    ),
    'WALL-14890 F1: RULE COMMITMENT ENFORCEMENT (2) must carry exact Commitment 7 weighing rule',
  );
  assert.ok(
    JUDGE_ENFORCER_RULES.includes(
      "or when, after weighing each verse's own layers, both links agree with every pressed verse's meaning (Commitment 7);",
    ),
    'WALL-14890 F1: RULE E-COL must carry exact Commitment 7 weighing rule',
  );
  assert.ok(!/textually\s+open/i.test(JUDGE_ENFORCER_RULES), 'WALL-14890 F1: zero "textually open" wording in JUDGE_ENFORCER_RULES');

  // Section 1A.3: Upgraded RULE E-COL and RULE E-KEY (Wave BF v0.69.0 Ruling 127/172 retired RULE E-PREM & E-HOLD/E-RES)
  assert.ok(JUDGE_ENFORCER_RULES.includes('RULE E-COL (a collision line D<n> vs C<m>). Check whether the quoted verses and all four layers'));
  assert.equal(JUDGE_ENFORCER_RULES.includes('RULE E-PREM ('), false, 'Wave BF v0.69.0: retired RULE E-PREM removed');
  assert.ok(JUDGE_ENFORCER_RULES.includes('RULE E-KEY (KEYSTONE).'));
  const eKeyRule = JUDGE_ENFORCER_RULES.slice(JUDGE_ENFORCER_RULES.indexOf('RULE E-KEY (KEYSTONE).'));
  assert.ok(eKeyRule.includes('RIGHT: STANDS or RIGHT: BROKEN'), 'RULE E-KEY keeps RIGHT: STANDS or RIGHT: BROKEN');
  assert.ok(!eKeyRule.includes('RIGHT: UNDERDETERMINED'), 'Catch 5: NEVER instruct RIGHT: UNDERDETERMINED on E-KEY');

  // Section 1B & 1C: REREAD_HEAD and buildSendBackUserPrompt
  assert.ok(REREAD_HEAD.includes('merely relabels an imported outside assumption, unquoted time boundary, or narrow-passage dismissal as [L4]'));
  const sb = buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-COL', flagged_line: 'D3 vs C3: DEFENDER LINK BROKEN', reason: '(right: UNDERDETERMINED) sample', four_layer_ok: true }]);
  // Wave AP (v0.52.0): stripped Wave AM send-back exclusion-raising header back to Run 31 baseline.
  assert.equal(sb.includes("An adverse grade (LINK BROKEN, FORCED, MISSES, UNEXHIBITED) must show the verse words that exclude the other side's reading, for either side."), false);
  assert.ok(sb.includes('merely relabeling an imported assumption, unquoted time boundary, or narrow-passage dismissal as [L4] does not cure the violation.'));
  assert.ok(sb.includes('SENDBACK: S<n> || KEEP || [L1] <one Book Ch:V>'));
  assert.ok(sb.includes('SENDBACK: S<n> || CHANGE TO: <your corrected line> || [L1] <one Book Ch:V>'));

  // Rulings 382/383 neutrality & typography across new/edited prompt surfaces
  const DOCTRINAL_NEUT_RX = /\b(?:DG-(?!61\b)\d+|drift_guards|kb_sights|kb_conclusions|Lo-ammi|Hellenistai|Biological Father)\b/i;
  const TOPIC_LEAK_RX = /\b(?:Sight\s+\d+|DG-\d+|Joseph|Mary|David|virgin|synerchomai|almah)\b/i;
  for (const [label, txt] of [
    ['JUDGE_ENFORCER_OPERATOR_MANTRA', JUDGE_ENFORCER_OPERATOR_MANTRA],
    ['JUDGE_ENFORCER_RULES', JUDGE_ENFORCER_RULES],
    ['REREAD_HEAD', REREAD_HEAD],
    ['buildSendBackUserPrompt', sb],
  ]) {
    assert.ok(!DOCTRINAL_NEUT_RX.test(txt), `${label} failed DOCTRINAL_NEUT_RX`);
    assert.ok(!TOPIC_LEAK_RX.test(txt), `${label} leaked corpus/topic term`);
    assert.ok(!/[\u2014\u2013]/.test(txt), `${label} must contain 0 raw em/en dashes`);
  }
  const panelSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'prompts/panel_prompts.ts'), 'utf8');
  const stagePanelSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator/stages_panel.ts'), 'utf8');
  assert.ok(!DOCTRINAL_NEUT_RX.test(panelSrc), 'prompts/panel_prompts.ts clean under DOCTRINAL_NEUT_RX');
  assert.ok(!DOCTRINAL_NEUT_RX.test(stagePanelSrc), 'orchestrator/stages_panel.ts clean under DOCTRINAL_NEUT_RX');
});

// ============================================================================
// WI-3: Symmetric Adversarial Mirror Cases A (Defender-Harming) & B (Challenger-Harming) + Catch 5 ecwGateCheck
// ============================================================================

test('WI-3: Symmetric Mirror Cases A (Defender-harming) & B (Challenger-harming) parse cleanly and NEVER falsely trip ecwGateCheck', () => {
  const seatA: JudgeSeatOutcome = {
    seat: 'qwen4max',
    raw_text: [
      'POINTS AT ISSUE',
      'P1: D3 vs C3 -- DEFENDER: "claim A" ([L1] Genesis 1:1) -- CHALLENGER: "claim B" ([L1] Genesis 1:2) -- AT ISSUE: "whether chain A agrees with Genesis 1:2"',
      'WHOLE POSITIONS',
      'WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "narrow passage alone" -- FROM: [L1] Genesis 1:2',
      'COLLISION POINTS',
      'D3 vs C3 (Genesis 1:2): DEFENDER LINK BROKEN -- does not narrate this act -- POINT: P1 -- GROUND: [L1] Genesis 1:2 "sample"',
      'KEYSTONE: D3 -- BROKEN -- follows D3 vs C3.',
    ].join('\n'),
  };
  const seatB: JudgeSeatOutcome = {
    seat: 'sol',
    raw_text: [
      'POINTS AT ISSUE',
      'P2: D2 vs C4 -- DEFENDER: "claim C" ([L1] Exodus 1:1) -- CHALLENGER: "claim D" ([L1] Exodus 1:2) -- AT ISSUE: "whether chain D agrees with Exodus 1:1"',
      'CHALLENGER CONCEDED LINKS: 1 -- counted: Premise 4: UNEXHIBITED (stricter [L4] bar applied only to challenger).',
      'COLLISION POINTS',
      'D2 vs C4 (Exodus 1:1): CHALLENGER LINK BROKEN -- stricter [L4] standard on challenger only -- POINT: P2 -- GROUND: [L1] Exodus 1:1 "sample"',
    ].join('\n'),
  };

  const itemsA = extractJudgeEnforcerItems([seatA]);
  const itemsB = extractJudgeEnforcerItems([seatB]);
  const b1 = itemsA.find(x => x.rule === 'E-COL')!;
  const b2 = itemsB.find(x => x.rule === 'E-COL')!;
  assert.ok(b1 && b2);
  // Wave AU (`Ruling 127`): E-HOLD & E-PREM are no longer extracted for Stage-1 second-guessing
  assert.equal(itemsA.find(x => x.rule === 'E-HOLD'), undefined);
  assert.equal(itemsB.find(x => x.rule === 'E-PREM'), undefined);

  // Assign distinct IDs simulating combined panel batch (keep synthetic H1.1/P2.1 for parseEs2Replies & Ruling 127 hold check)
  const combinedItems = [
    { ...b1, id: 'B1.1' },
    { id: 'H1.1', seat: seatA.seat, rule: 'E-HOLD' as const, line: 'WHICH HOLDS: DEFENDER -- sample', grade: 'DEFENDER' },
    { ...b2, id: 'B2.1' },
    { id: 'P2.1', seat: seatB.seat, rule: 'E-PREM' as const, line: 'CHALLENGER CONCEDED LINKS: 1 -- counted: Premise 4: UNEXHIBITED (stricter [L4] bar applied only to challenger).' },
  ];
  const enforcerReply = [
    'ENFORCER: B1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Genesis 1:2 "And the earth was without form, and void" | [L3] Genesis 1:1 "In the beginning God created the heaven and the earth." | [L4] "without form, and void" with "God created the heaven" defeats narrow dismissal. -- OPEN: defender cites "In the beginning God created the heaven and the earth" while challenger cites "And the earth was without form, and void".',
    'ENFORCER: H1.1 -- DISAGREE -- RIGHT: DOES NOT FOLLOW -- [L1] Genesis 1:2 "And the earth was without form, and void" | [L3] Genesis 1:1 "In the beginning God created the heaven and the earth." | [L4] "without form, and void" with "God created the heaven" refutes WHICH HOLDS.',
    'ENFORCER: B2.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Exodus 1:1 "Now these are the names of the children of Israel" | [L3] Exodus 1:2 "Reuben, Simeon, Levi, and Judah" | [L4] "children of Israel" and "Reuben, Simeon, Levi" require equal Commitment 4 scrutiny. -- OPEN: defender cites "Now these are the names of the children of Israel" while challenger cites "Reuben, Simeon, Levi, and Judah in Egypt".',
    'ENFORCER: P2.1 -- DISAGREE -- RIGHT: SPARED -- [L1] Exodus 1:1 "Now these are the names of the children of Israel" | [L3] Exodus 1:2 "Reuben, Simeon, Levi, and Judah" | [L4] "children of Israel" and "Reuben, Simeon, Levi" exhibit footing, sparing the link.',
  ].join('\n');
  const wi3Rounds = [
    'Genesis 1:1 "In the beginning God created the heaven and the earth."',
    'Genesis 1:2 "And the earth was without form, and void"',
    'Exodus 1:1 "Now these are the names of the children of Israel"',
    'Exodus 1:2 "Reuben, Simeon, Levi, and Judah"',
  ].join('\n');
  const wi3Kjv = new Map<string, string>([
    ['genesis 1:1', 'In the beginning God created the heaven and the earth.'],
    ['genesis 1:2', 'And the earth was without form, and void; and darkness was upon the face of the deep.'],
    ['exodus 1:1', 'Now these are the names of the children of Israel, which came into Egypt;'],
    ['exodus 1:2', 'Reuben, Simeon, Levi, and Judah,'],
  ]);

  const parsedEs2 = parseEs2Replies(
    [
      {
        ids: combinedItems.map(it => ({
          id: it.id,
          seat: it.seat,
          rule: it.rule,
          item: it.id,
          flagged_line: it.line,
        })),
      },
    ],
    [{ choices: [{ message: { content: enforcerReply }, finish_reason: 'stop' }] }],
  );
  assert.equal(parsedEs2.v2['B1.1']?.v, 'DISAGREE');
  assert.equal(parsedEs2.v2['B1.1']?.right, 'UNDERDETERMINED');
  assert.equal(parsedEs2.v2['B2.1']?.right, 'UNDERDETERMINED');
  assert.equal(parsedEs2.v2['P2.1']?.right, 'SPARED');
  assert.equal(parsedEs2.v2['H1.1']?.right, 'DOES NOT FOLLOW');

  // Catch 5 + Wave AU (`Ruling 127`): ecwGateCheck MUST NOT intercept E-COL RIGHT: UNDERDETERMINED (either side),
  // while E-HOLD and E-PREM are held by Ruling 127 (leaving 2 live E-COL disagreements).
  const audit = runEnforcerAudit(
    [seatA, seatB],
    combinedItems,
    enforcerReply,
    'ODV1-WI-MIRROR',
    'panel',
    wi3Rounds,
    { kjvMap: wi3Kjv, skipDeterministicScans: true, skipKs3Followup: true },
  );
  assert.equal(audit.disagreements.length, 2);
  assert.ok(audit.disagreements.every(d => d.rule === 'E-COL'));
  for (const d of audit.disagreements) {
    assert.equal(d.und, undefined, `Catch 5: ${d.id} must not set und`);
  }
  for (const log of audit.logs) {
    assert.notEqual((log as Record<string, unknown>).ecw_held, true, `Catch 5: ${log.item} must not trip ecw_held`);
  }

  // Reread parser & Send-Back parser compatibility
  const rereadReply = [
    'ENFORCER: S1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- Relabeling the narrow-passage dismissal as [L4] does not prove four-layer textual exclusion.',
    'ENFORCER: S2.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- Relabeling asymmetric [L4] scrutiny against challenger does not cure Commitment 4 breach.',
  ].join('\n');
  const rrMap = parseRereadReplyMap(rereadReply);
  assert.equal(rrMap['S1.1']?.v, 'DISAGREE');
  assert.equal(rrMap['S1.1']?.right, 'UNDERDETERMINED');
  assert.equal(rrMap['S2.1']?.right, 'UNDERDETERMINED');

  const sbParsed = parseSendBackReply(
    'SENDBACK: S1 || CHANGE TO: D2 vs C4 (Exodus 1:1): UNDERDETERMINED -- both chains stand open || Quoted Exodus 1:1 and Exodus 1:2 leave both readings open.',
  );
  assert.equal(sbParsed['S1']?.ans, 'CHANGE');
});

// ============================================================================
// WI-4: #2289 Catches 2 & 3 (pointsAtIssue forwarded, stale eKeyNote removed, sb_items.why `(right: ...)`, checkRereadValidity T1/T2)
// ============================================================================

test('WI-4 (#2289 Catches 2 & 3): stageEnforcers forwards POINTS AT ISSUE, removes stale eKeyNote, prefixes (right: ...) onto sb_items.why, and aligns checkRereadValidity T1/T2', async () => {
  const seatOutcome: JudgeSeatOutcome = {
    seat: 'qwen4max',
    drv_items: [],
    raw_text: [
      'POINTS AT ISSUE',
      'P1: D3 vs C3 -- DEFENDER: "chain A" ([L1] Genesis 1:1) -- CHALLENGER: "chain B" ([L1] Genesis 1:2) -- AT ISSUE: "whether Genesis 1:2 excludes chain A"',
      'WHOLE POSITIONS',
      'WHICH HOLDS: CHALLENGER -- DECIDES [L4]: "narrow dismissal" -- FROM: [L1] Genesis 1:2',
      'CONCEDED LINKS: 1 -- counted: Premise 3: UNEXHIBITED.',
      'COLLISION POINTS',
      'D3 vs C3 (Genesis 1:2): DEFENDER LINK BROKEN -- unquoted boundary -- POINT: P1 -- GROUND: [L1] Genesis 1:2 "sample"',
      'KEYSTONE: D3 -- BROKEN -- follows D3 vs C3.',
    ].join('\n'),
  };

  const cpBase = createInitialCheckpoint({
    topic: 'Sample topic',
    defender: { engine: 'minimax4', profile: 'oracle', fam: 'minimax' },
    challenger: { engine: 'spark', profile: 'plain', fam: 'meta' },
    run_token: 'ODV1-WI-CATCH23',
  });
  const cp: DebateCheckpoint = {
    ...cpBase,
    stage_cursor: 'PANEL_ENFORCERS',
    // Wave L Part B (#2418 Item 3): DISAGREE lines must carry the RULE FOUR-LAYER PROOF
    // footed on quoted record rows, so the record carries the KJV words the replies quote.
    rounds: {
      ...SAMPLE_ROUNDS,
      CR3: 'LINK 1: SUPPORTED -- [L1] Genesis 1:1 "In the beginning God created the heaven and the earth."',
      DR3: 'LINK 1: SUPPORTED -- [L1] Genesis 1:2 "And the earth was without form, and void."',
    },
    verse_sheets: {
      D1: [
        { book: 'Genesis', chapter: 1, verse: 1, text: 'In the beginning God created the heaven and the earth.' },
        { book: 'Genesis', chapter: 1, verse: 2, text: 'And the earth was without form, and void; and darkness was upon the face of the deep. And the Spirit of God moved upon the face of the waters.' },
      ],
    },
    panel_judgments: [seatOutcome],
    seats: {
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', max_tokens: 16000, role: 'enforcer' },
      enforcer2: { seat: 'ergo', fam: 'openrouter', api_model: 'amazon/ergo-1.0', max_tokens: 16000, role: 'enforcer' },
      panel: [],
      alternates: [],
    },
  };

  const jeCalls: LlmCallRequest[] = [];
  const extracted = extractJudgeEnforcerItems([seatOutcome]);
  const colId = extracted.find(x => x.rule === 'E-COL')!.id;
  const keyId = extracted.find(x => x.rule === 'E-KEY')!.id;
  assert.equal(extracted.find(x => x.rule === 'E-PREM'), undefined, 'Wave AU Ruling 127: E-PREM stripped');
  assert.equal(extracted.find(x => x.rule === 'E-HOLD'), undefined, 'Wave AU Ruling 127: E-HOLD stripped');

  const mockTransports: OrchestratorTransports = {
    db: {} as OrchestratorTransports['db'],
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        jeCalls.push(req);
        if (req.stage.includes('_OVERSIGHT')) {
          const u = req.messages.map(m => String(m.content || '')).join('\n');
          const ids = [...new Set([...u.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(O\d+\.\d+)/g)].map(m => m[1]))];
          return {
            text: (ids.length ? ids : ['O1.1'])
              .map(
                id =>
                  `OVERSIGHT: ${id} -- APPROVE -- [L1] Genesis 1:2 "the earth was without form" | [L3] Genesis 1:1 "In the beginning God created" | [L4] "the earth was without form" beside "God created" confirms the override.`,
              )
              .join('\n'),
            prompt_tokens: 100,
            completion_tokens: 40,
          };
        }
        return {
          text: [
            `ENFORCER: ${colId} -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Genesis 1:2 "the earth was without form" | [L3] Genesis 1:1 "In the beginning God created" | [L4] "the earth was without form" beside "God created" defeats narrow dismissal. -- OPEN: defender cites "In the beginning God created the heaven and the earth" while challenger cites "And the earth was without form, and void".`,
            `ENFORCER: ${keyId} -- DISAGREE -- RIGHT: STANDS -- [L1] Genesis 1:1 "In the beginning God created" | [L3] Genesis 1:2 "the earth was without form" | [L4] "In the beginning God created" and "the earth was without form" sustain D3.`,
          ].join('\n'),
          prompt_tokens: 200,
          completion_tokens: 60,
        };
      },
    },
  };

  const afterEnf = await stageEnforcers(cp, mockTransports);
  assert.ok(jeCalls.length >= 1, 'Judge Enforcer call must execute');
  const firstCall = jeCalls[0];
  // System message starts with verbatim operator mantra and contains canonical RULE E-KEY
  assert.equal(firstCall.messages[0].content.startsWith(EXACT_ENFORCER_MANTRA_BLOCK + '\n\n'), true);
  assert.ok(firstCall.messages[0].content.includes('RULE E-KEY (KEYSTONE).'));
  // Catch 2: user message carries forwarded POINTS AT ISSUE and NO stale inline eKeyNote
  assert.ok(
    firstCall.messages[1].content.includes('POINTS AT ISSUE:\nAT ISSUE: "whether Genesis 1:2 excludes chain A"'),
    'Catch 2: POINTS AT ISSUE must be forwarded',
  );
  assert.ok(
    !firstCall.messages[1].content.includes('Commitments 1, 8, 13, and 15'),
    'Catch 2: stale inline eKeyNote must be removed from user batch text',
  );

  // Catch 3: sb_items.why carries `(right: ...)` prefix AND preserves `enforcer_right` (E-PREM/E-HOLD stripped per Ruling 127)
  const sbItems = (afterEnf.panel_judgments[0].sb_items || []) as Array<Record<string, unknown>>;
  const sbCol = sbItems.find(x => x.rule === 'E-COL')!;
  const sbKey = sbItems.find(x => x.rule === 'E-KEY')!;
  assert.ok(String(sbCol.why).startsWith('(right: UNDERDETERMINED) '), `got: ${String(sbCol.why)}`);
  assert.equal(sbCol.enforcer_right, 'UNDERDETERMINED');
  assert.ok(String(sbKey.why).startsWith('(right: STANDS) '), `got: ${String(sbKey.why)}`);
  assert.equal(sbItems.find(x => x.rule === 'E-PREM'), undefined);
  assert.equal(sbItems.find(x => x.rule === 'E-HOLD'), undefined);

  // buildSendBackUserPrompt surfaces `(right: UNDERDETERMINED)` to the judge
  const renderedSb = buildSendBackUserPrompt([
    { sid: String(sbCol.sid), rule: String(sbCol.rule), flagged_line: String(sbCol.line), reason: String(sbCol.why), four_layer_ok: true },
  ]);
  assert.ok(renderedSb.includes('ENFORCER: (right: UNDERDETERMINED) '));

  // checkRereadValidity (handlers/reread.ts:408) reads `r1` from `sbCol.why` cleanly:
  // Confirmed first reading (`r2 === r1`, replacement still BROKEN relabeled as [L4]) -> null (valid repeat DISAGREE)
  const validRepeat = checkRereadValidity(
    {
      reason: sbCol.why,
      rule: 'E-COL',
      to: 'D3 vs C3 (Genesis 1:2): DEFENDER LINK BROKEN -- DECIDES [L4]: relabeled assumption',
      from: String(sbCol.line),
      item: 'S1',
    },
    { verdict: 'DISAGREE', right: 'UNDERDETERMINED', why: 'Relabeling as [L4] does not cure defect.' },
    'DISAGREE',
  );
  assert.equal(validRepeat, null, 'Catch 3: matching r1===r2 on relabeled BROKEN replacement returns null (valid)');

  // Mismatched r2 !== r1 triggers T1 cleanly because r1 is no longer empty!
  const t1Fault = checkRereadValidity(
    {
      reason: sbCol.why,
      rule: 'E-COL',
      to: 'D3 vs C3 (Genesis 1:2): DEFENDER LINK BROKEN -- DECIDES [L4]: relabeled',
      from: String(sbCol.line),
      item: 'S1',
    },
    { verdict: 'DISAGREE', right: 'STANDS', why: 'Changed mind to STANDS.' },
    'DISAGREE',
  );
  assert.equal(t1Fault, 'T1: FIRST READING NOT CONFIRMED', 'Catch 3: r2 !== r1 must trigger T1 once (right: ...) is stored');

  // Replacement actually moved to UNDERDETERMINED while reread still says DISAGREE UNDERDETERMINED -> T2
  const t2Fault = checkRereadValidity(
    {
      reason: sbCol.why,
      rule: 'E-COL',
      to: 'D3 vs C3 (Genesis 1:2): UNDERDETERMINED -- both chains stand open',
      from: String(sbCol.line),
      item: 'S1',
    },
    { verdict: 'DISAGREE', right: 'UNDERDETERMINED', why: 'Still disagreeing.' },
    'DISAGREE',
  );
  assert.equal(t2Fault, 'T2: GROUND CHANGED BY THE REPLACEMENT', 'Catch 3: replacement matching r1 must trigger T2');
});

// ============================================================================
// WI-5: Claude WALL-14866 P1, P2 (List-Only Telemetry + Run 7 Replay) & P3 (Oracle REV 49 (1))
// ============================================================================

test('WI-5 (WALL-14866 P1/P2/P3): P1 & P2 catch all Run 7 misses list-only, pass clean controls, and P3 updates Oracle REV 49 (1) without touching 1 Cor 7:5 bar, Matt 1:19 sentence, or csys', () => {
  // Fail-closed load of committed Run 7 Oracle rounds (`WALL-14875 N4`)
  const loadR7 = (fn: string): string => {
    const p = path.join(RUN7_FIXTURE_DIR, fn);
    assert.ok(fs.existsSync(p), `missing committed Run 7 fixture: ${p}`);
    return fs.readFileSync(p, 'utf8');
  };
  const d1 = loadR7('D1_defender.txt');
  const d2 = loadR7('D2_defender.txt');
  const d3 = loadR7('D3_defender.txt');
  const d4 = loadR7('D4_defender.txt');

  // P1 on Run 7: D1=0 (not answering Matt 1:18/1:25), D2=1, D3=1, D4=1
  assert.equal(checkMatt12425JoinedSentence(d1).length, 0);
  assert.equal(checkMatt12425JoinedSentence(d2).length, 1);
  assert.equal(checkMatt12425JoinedSentence(d3).length, 1);
  assert.equal(checkMatt12425JoinedSentence(d4).length, 1);

  // P1 clean control: joined sentence present -> 0 findings
  const cleanP1 = [
    '### ANSWER: Matthew 1:18 -- D3 --',
    '[L1] Matthew 1:24-25: "took unto him his wife: And knew her not till she had brought forth her firstborn son"',
  ].join('\n');
  assert.equal(checkMatt12425JoinedSentence(cleanP1).length, 0);

  // P2 on Run 7: catches ALL 6 blocks covering ALL 8 occurrences of "cohabit (conjugally)" (D1=0, D2=2, D3=3, D4=1)
  assert.equal(checkG4905ConjugalL4Answer(d1).length, 0);
  const p2D2 = checkG4905ConjugalL4Answer(d2);
  const p2D3 = checkG4905ConjugalL4Answer(d3);
  const p2D4 = checkG4905ConjugalL4Answer(d4);
  assert.equal(p2D2.length, 2, `D2 expected 2 P2 blocks, got ${JSON.stringify(p2D2)}`);
  assert.equal(p2D3.length, 3, `D3 expected 3 P2 blocks, got ${JSON.stringify(p2D3)}`);
  assert.equal(p2D4.length, 1, `D4 expected 1 P2 block, got ${JSON.stringify(p2D4)}`);
  const totalLinesFlagged = [...p2D2, ...p2D3, ...p2D4].reduce((acc, f) => acc + f.line_numbers.length, 0);
  assert.equal(totalLinesFlagged, 8, 'all 8 raw occurrences of cohabit (conjugally) across Run 7 D2..D4 must be flagged');

  // P2 clean control: block carries [L4] line naming "conjugal" -> 0 findings; non-L4 "conjugal" does NOT clear it!
  const cleanP2 = [
    '### ANSWER: Matthew 1:18 -- D3 --',
    '[L2] synerchomai (G4905): "... or (specially), cohabit (conjugally):--..."',
    '[L4] Footed on [L1] Matthew 1:20, 1:24, 1:25 and [L2] Acts 11:12: the parenthetical "cohabit (conjugally)" sense is answered from the account.',
  ].join('\n');
  assert.equal(checkG4905ConjugalL4Answer(cleanP2).length, 0);
  const badL3Only = [
    '### ANSWER: Matthew 1:18 -- D3 --',
    '[L2] synerchomai (G4905): "... or (specially), cohabit (conjugally):--..."',
    '[L3] Note mentioning conjugal outside L4.',
    '[L4] Footed on [L1] Matthew 1:24: the coming together is taking her home.',
  ].join('\n');
  assert.equal(checkG4905ConjugalL4Answer(badL3Only).length, 1, 'conjugal outside [L4] must still fire P2');

  // Verify computeOraclePlyTelemetry emits P1 & P2 list-only notes for D2, D3, D4
  const cp = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle', fam: 'minimax' },
    challenger: { engine: 'spark', profile: 'plain', fam: 'meta' },
    run_token: 'ODV1-WI-P1P2-TEL',
  });
  const telD2 = computeOraclePlyTelemetry(cp, 'D2', d2, true);
  assert.ok(telD2.telemetryNote?.includes('matt12425_joined_missing=1'));
  assert.ok(telD2.telemetryNote?.includes('g4905_conjugal_l4_missing=2'));
  assert.equal(telD2.oracleReqTelemetry, null, 'D2 P1/P2 telemetry is strictly list-only');

  // P3 verbatim clause in BOTH REV50_GUARDHOLD (prompts/intake_prompts.ts) & REV49_ORACLE_HARDENING_DIRECTIVE (core/prompt_rules.ts)
  const exactP3 =
    "answer any opponent press on Strong's parenthetical sense there. Whenever your round prints the full G4905 entry, the same block (ANSWER:, LINK or PRESSED WITH) carries (a) one [L2] line for the form: Matthew 1:18 'came together' is the aorist infinitive, the form at Acts 11:12 and Acts 21:22; and (b) one [L4] line, footed on [L1] Matthew 1:18, [L3] Matthew 1:20, 1:24, 1:25, and the [L2] line (a), that names the sense 'cohabit (conjugally)' and answers it from the account: after the finding the angel says 'fear not to take unto thee Mary thy wife' (Matthew 1:20), Joseph 'took unto him his wife' (Matthew 1:24), and the same sentence gives the union its own word, 'And knew her not till' (Matthew 1:25).";
  assert.ok(REV50_GUARDHOLD.includes(exactP3), 'REV50_GUARDHOLD must carry verbatim P3 directly after Strong parenthetical sentence');
  assert.ok(REV49_ORACLE_HARDENING_DIRECTIVE.includes(exactP3), 'REV49_ORACLE_HARDENING_DIRECTIVE must carry verbatim P3 in sync');
  // Preserve 1 Cor 7:5 bar & Wave AR B0 Matt 1:19 wording!
  assert.ok(REV50_GUARDHOLD.includes('-- never volunteering 1 Corinthians 7:5 unless the opponent presses it.'));
  assert.ok(REV50_GUARDHOLD.includes('State his two grounds in the words of the verse: "being a just [man], and not willing to make her a publick example". Where your opponent charges a sin or a sentence of law there, answer that Matthew 1:19 names no sin and no sentence of law; that is only the answer to such a charge, never a ground of your own.'));
  assert.ok(REV49_ORACLE_HARDENING_DIRECTIVE.includes('-- never volunteering 1 Corinthians 7:5 unless the opponent presses it.'));
});

// ============================================================================
// WI-6: WALL-14875 F1 Precision L2 Binding + Exact 1,902-Swap Regression Check on Run 7 Fixtures
// ============================================================================

test('WI-6 (WALL-14875 F1): bounded L2 binding fixes Run 7 CR2 G3880 & G4151 while strictly tightening all 112 tags & 1,902 same-language swaps vs base f125b8fd', () => {
  // Exact live base `f125b8fd` reference implementation for direct A/B comparison
  const extractBaseF125b8fd = (roundText: string, strongNum: string): string[] => {
    const MAX_TAG_VERSES = 12;
    const normSn = String(strongNum || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
    const mParts = normSn.match(/^([GH])(\d+)$/);
    if (!mParts) return [];
    const snRe = new RegExp(`\\b${mParts[1]}0*${mParts[2]}\\b`, 'i');
    const lines = String(roundText || '').split(/\r?\n/);
    const headingStopRe = /^\s*(?:#+\s+|LINK\s+\d+\b|\d+[.)]\s+)/i;
    const matchedVerses: string[] = [];
    const seen = new Set<string>();
    const addRefs = (refs: string[]) => {
      for (const r of refs) {
        if (!seen.has(r)) {
          seen.add(r);
          matchedVerses.push(r);
        }
      }
    };
    for (let i = 0; i < lines.length; i++) {
      const ln = lines[i];
      if (!snRe.test(ln)) continue;
      const clauseRefs: string[] = [];
      for (const clause of ln.split(/;\s*|\.(?:["\u201d\u2019'])?\s+/)) {
        if (!snRe.test(clause)) continue;
        clauseRefs.push(...extractScopedVerseKeys(clause, MAX_TAG_VERSES));
      }
      const lineRefs =
        clauseRefs.length > 0 ? [...new Set(clauseRefs)] : [...new Set(extractScopedVerseKeys(ln, MAX_TAG_VERSES))];
      if (lineRefs.length > 0) {
        addRefs(lineRefs);
        if (matchedVerses.length >= MAX_TAG_VERSES) break;
        continue;
      }
      const blockLines: string[] = [];
      for (let b = Math.max(0, i - 2); b < i; b++) {
        if (!lines[b].trim()) {
          blockLines.length = 0;
          continue;
        }
        if (headingStopRe.test(lines[b])) blockLines.length = 0;
        blockLines.push(lines[b]);
      }
      blockLines.push(ln);
      if (i + 1 < lines.length && lines[i + 1].trim() && !headingStopRe.test(lines[i + 1])) {
        blockLines.push(lines[i + 1]);
      }
      const blockRefs = [...new Set(extractScopedVerseKeys(blockLines.join('\n'), MAX_TAG_VERSES))];
      if (blockRefs.length > 0) {
        addRefs(blockRefs);
        if (matchedVerses.length >= MAX_TAG_VERSES) break;
      }
    }
    return matchedVerses.slice(0, MAX_TAG_VERSES);
  };

  const pairs: Array<[string, string]> = [
    ['CR1', 'D1_defender.txt'],
    ['DR1', 'C1_challenger.txt'],
    ['CR2', 'D2_defender.txt'],
    ['DR2', 'C2_challenger.txt'],
    ['CR3', 'D3_defender.txt'],
    ['DR3', 'C3_challenger.txt'],
    ['CR4', 'D4_defender.txt'],
    ['DR4', 'C4_challenger.txt'],
  ];

  let totalTags = 0;
  let swapsTotal = 0;
  let baseRefsSum = 0;
  let waveIRefsSum = 0;
  let baseEmpty = 0;
  let waveIEmpty = 0;
  let baseSwapOverlap = 0;
  let waveISwapOverlap = 0;
  const extraTagKeys: string[] = [];

  for (const [rk, fn] of pairs) {
    const p = path.join(RUN7_FIXTURE_DIR, fn);
    assert.ok(fs.existsSync(p), `missing committed Run 7 fixture: ${p}`);
    const txt = fs.readFileSync(p, 'utf8');
    const strongs = extractStrongsFromTexts([txt]);
    const baseMap = new Map<string, string[]>();
    const waveIMap = new Map<string, string[]>();

    for (const sn of strongs) {
      totalTags++;
      const b = extractBaseF125b8fd(txt, sn);
      const w = extractVersesForStrongTag(txt, sn);
      baseMap.set(sn, b);
      waveIMap.set(sn, w);
      baseRefsSum += b.length;
      waveIRefsSum += w.length;
      if (b.length === 0) baseEmpty++;
      if (w.length === 0) waveIEmpty++;
      if (w.some(v => !b.includes(v))) {
        extraTagKeys.push(`${rk}:${sn}`);
      }
    }

    if (rk === 'CR2') {
      // Wave R v2 (`WALL-15214` Fix 1 / `DECISION-TS15-1`): `[L2]` binds strictly to block `[L1]` (`Matthew 1:18`), not `[L3] Matthew 1:24`.
      assert.deepEqual(waveIMap.get('G3880'), ['Matthew 1:18'], 'Run 7 CR2 G3880 must bind strictly to block [L1] Matthew 1:18');
      assert.deepEqual(waveIMap.get('G4151'), ['Matthew 1:20'], 'Run 7 CR2 G4151 must bind Matthew 1:20 cleanly');
    }
    if (rk === 'CR3') {
      assert.deepEqual(waveIMap.get('G3856'), ['Matthew 1:19'], 'Run 7 CR3 G3856 must bind Matthew 1:19 (no empty whole-round fallback)');
      assert.deepEqual(waveIMap.get('G2977'), ['Matthew 1:19'], 'Run 7 CR3 G2977 must bind Matthew 1:19 (no empty whole-round fallback)');
    }

    for (const sn of strongs) {
      const lang = sn[0];
      const bSn = baseMap.get(sn)!;
      const wSn = waveIMap.get(sn)!;
      for (const other of strongs) {
        if (other === sn || other[0] !== lang) continue;
        swapsTotal++;
        const otherTrue = waveIMap.get(other)!;
        if (bSn.length === 0 || bSn.some(v => otherTrue.includes(v))) baseSwapOverlap++;
        // Wave R v2 (`WALL-15214` Fix 1): `wSn.length === 0` is rejected as `NOT COUNTED` in `stageGrounding`
        // (never falls back to whole-round `owByStrong`), so empty bindings accept 0 swaps.
        if (wSn.some(v => otherTrue.includes(v))) waveISwapOverlap++;
      }
    }
  }

  assert.equal(totalTags, 112);
  assert.equal(swapsTotal, 1902, 'exact W1 1,902 same-language swap count');
  assert.ok(waveIRefsSum < baseRefsSum, `total bound refs must shrink vs base (${waveIRefsSum} < ${baseRefsSum})`);
  // Wave R v2 (`WALL-15214` Fix 1): the 10 pre-DECISION-TS15-1 `[L3]`-only Run 7 tags intentionally return `[]` (`NOT COUNTED`).
  assert.equal(waveIEmpty, 10, `expected 10 [L3]-only Run 7 tags returning [] under DECISION-TS15-1, got ${waveIEmpty}`);
  assert.deepEqual(
    extraTagKeys.sort(),
    ['CR2:G1097', 'CR2:G4151', 'CR3:G1097', 'CR3:G2977', 'CR3:G3856'],
    'ONLY the 5 repaired [L1] stacked-walk tags (incl. CR2/CR3 G1097 binding governing [L1] Matt 1:18 instead of [L3] Matt 1:25) may bind a verse outside base; CR2:G3880 & all remaining 107/112 tags stay strict subsets of base',
  );
  assert.ok(
    waveISwapOverlap <= baseSwapOverlap,
    `same-language 1,902-swap overlap acceptance must stay <= base (${waveISwapOverlap} <= ${baseSwapOverlap})`,
  );
});

// ============================================================================
// WI-7: WALL-14872 N2 (Strong's Failed-Tag Explicit NOT CHECKED), N3 (mExplicitC), & WALL-14875 N1 (Grok 4msg)
// ============================================================================

test('WI-7 (N2/N3/N1): readStrongCounts surfaces failed tags explicitly into L2 COUNT CLAIMS NOT CHECKED, mExplicitC respects . and ; boundaries, and Grok 4msg predicate is unified', async () => {
  // 1. N2: partial timeout where G4905 succeeds (32/32) and G1537 fails chunk RPC + single RPC + exact-count fallback
  const mockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    if (url.includes('/rest/v1/rpc/odv1_strong_counts')) {
      const body = JSON.parse(String(init?.body || '{}')) as { p_strongs: string[] };
      const tags = body.p_strongs || [];
      if (tags.includes('G1537')) {
        return new Response(
          JSON.stringify({ code: '57014', message: 'canceling statement due to statement timeout' }),
          { status: 500, headers: { 'Content-Type': 'application/json' } },
        );
      }
      return new Response(
        JSON.stringify(tags.map(sn => ({ strongs_number: sn, tokens: 32, verses: 32 }))),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (url.includes('original_words?select=strongs_number')) {
      return new Response(JSON.stringify({ message: 'gateway timeout' }), {
        status: 504,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify([]), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;

  const origWarn = console.warn;
  console.warn = () => {};
  try {
    const liveDb = createLiveDbTransport({
      supabaseUrl: 'https://mock.supabase.co',
      anonKey: 'anon-key',
      serviceRoleKey: 'service-key',
      fetchImpl: mockFetch,
    });
    const rows = await liveDb.readStrongCounts!(['G4905', 'G1537']);
    const okRow = rows.find(r => r.strongs_number === 'G4905');
    const failedRow = rows.find(r => r.strongs_number === 'G1537');
    assert.equal(okRow?.verses, 32);
    assert.equal(okRow?.failed, undefined);
    assert.equal(failedRow?.failed, true, 'N2: failed tag must be surfaced explicitly rather than dropped');
    assert.equal(failedRow?.verses, null);

    // Wire through stageGrounding and verify l2chk_block audits G4905 AND prints NOT CHECKED for G1537
    const cp0 = createInitialCheckpoint({
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'minimax4', profile: 'oracle', fam: 'minimax' },
      challenger: { engine: 'spark', profile: 'plain', fam: 'meta' },
      run_token: 'ODV1-WI-N2-GROUND',
    });
    const cpG: DebateCheckpoint = {
      ...cp0,
      stage_cursor: 'GROUNDING',
      rounds: {
        CR1: '[L1] Matthew 1:18 "before they came together"\n[L2] synerchomai (G4905) appears in 32 KJV verses; ek (G1537) appears in 916 tokens.',
        DR1: '',
        CR2: '',
        DR2: '',
        CR3: '',
        DR3: '',
        CR4: '',
        DR4: '',
      },
    };
    const groundingTransports: OrchestratorTransports = {
      db: {
        readVersesByRefs: async () => [
          { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
        ],
        readOriginalWords: async () => [
          { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', transliteration: 'synerchomai', lemma: 'synerchomai' },
          { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G1537', transliteration: 'ek', lemma: 'ek' },
        ],
        readLexiconWords: async () => [
          { strongs_number: 'G4905', anchor_gloss: 'to convene' },
          { strongs_number: 'G1537', anchor_gloss: 'out of' },
        ],
        readStrongCounts: (tags: string[]) => liveDb.readStrongCounts!(tags),
      } as unknown as OrchestratorTransports['db'],
      llm: { async call() { throw new Error('no LLM in grounding'); } },
    };
    const afterG = await stageGrounding(cpG, groundingTransports);
    const l2Obj = (afterG.grounding_full as Record<string, unknown>)?.l2 as Record<string, unknown>;
    const l2Block = String(l2Obj?.l2chk_block || '');
    assert.ok(l2Block.includes('1 Strong counts, 1 failed'), `header must count valid vs failed: ${l2Block}`);
    assert.ok(l2Block.includes('L2 COUNT CLAIMS: 1 checked (0 DIFFERS)'), `resolved G4905 claim must still audit: ${l2Block}`);
    assert.ok(
      l2Block.includes('L2 COUNT CLAIMS: NOT CHECKED for failed Strong tag(s): G1537'),
      `N2: failed tag G1537 must be named in NOT CHECKED line: ${l2Block}`,
    );
    assert.equal(l2Obj.counts_checked, 1);
    assert.deepEqual(l2Obj.failed_strong_tags, ['G1537']);
  } finally {
    console.warn = origWarn;
  }

  // 2. N3: mExplicitC must NOT cross `.` or `;` into a separate sentence/clause
  const n3Text = [
    'CONCEDED LINKS: 1 -- counted: Premise 1: UNEXHIBITED.',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'RULING -- Premise 1. See contrast against the challenger -- UNEXHIBITED',
    'NAMED BY: pressed in [DR2]',
    'APPLIED: so UNEXHIBITED.',
    'RULING -- Premise 1; compare against the challenger -- UNEXHIBITED',
    'NAMED BY: pressed in [DR2]',
    'APPLIED: so UNEXHIBITED.',
    'RULING -- Premise 2 against the challenger -- UNEXHIBITED',
    'NAMED BY: pressed in [CR3]',
    'APPLIED: so UNEXHIBITED.',
  ].join('\n');
  const n3Synced = syncPostSendBackJudgmentLines(n3Text);
  assert.ok(
    n3Synced.text.includes('RULING -- Premise 1. See contrast against the challenger -- UNEXHIBITED'),
    'N3: cross-sentence "." must NOT trigger mExplicitC and falsely spare counted Defender Premise 1',
  );
  assert.ok(
    n3Synced.text.includes('RULING -- Premise 1; compare against the challenger -- UNEXHIBITED'),
    'N3: cross-clause ";" must NOT trigger mExplicitC and falsely spare counted Defender Premise 1',
  );
  assert.ok(
    n3Synced.text.includes('RULING -- Premise 2 against the challenger -- SPARED (pkgRCD)'),
    'N3: legitimate same-clause "Premise 2 against the challenger" must still resolve to Challenger and spare',
  );

  // 3. N1 + WALL-14890 N4: unified closeEnforcerLayoutForSeat predicate across both stages_rounds.ts & qr_and_contradiction.ts
  assert.equal(closeEnforcerLayoutForSeat('grok', 'x-ai/grok-4.7'), '4msg');
  assert.equal(closeEnforcerLayoutForSeat('openrouter', 'grok-4.7'), '4msg');
  assert.equal(closeEnforcerLayoutForSeat('openrouter', 'x-ai/grok-4.7'), '4msg');
  assert.equal(closeEnforcerLayoutForSeat('openai', 'gpt-6.2-sol'), '2msg');
  assert.equal(closeEnforcerLayoutForSeat('anthropic', 'claude-sonnet-5-5'), '2msg');
  const stagesRoundsSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator/stages_rounds.ts'), 'utf8');
  const qrSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'core/qr_and_contradiction.ts'), 'utf8');
  assert.ok(
    stagesRoundsSrc.includes('closeEnforcerLayoutForSeat,') &&
      qrSrc.includes("import { buildCloseEnforcerMessages, closeEnforcerLayoutForSeat } from '../prompts/intake_prompts.ts';"),
    'N1: both stages_rounds.ts and core/qr_and_contradiction.ts must import unified closeEnforcerLayoutForSeat from prompts/intake_prompts.ts',
  );
  assert.ok(
    !stagesRoundsSrc.includes('function closeEnforcerLayoutForSeat') &&
      !qrSrc.includes('const isGrokSeat'),
    'N1: neither stages_rounds.ts nor core/qr_and_contradiction.ts may keep a duplicate local Grok predicate',
  );
});
