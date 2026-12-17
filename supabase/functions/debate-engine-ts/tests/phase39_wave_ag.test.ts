import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { b7GRefs } from '../core/cure.ts';
import { parseFourLayerWhy } from '../core/enforcer_parse.ts';
import {
  isPureStatedConcessionLine,
  layAllRulCards,
  scanPkgLayFourLayerProof,
  verifyL4RefBoundQuotesAgainstKjv,
} from '../core/panel_cure_audit.ts';
import {
  checkEnforcerFourLayerSubstance,
  runRereadAndGate,
} from '../core/panel_pipeline.ts';
import { UND_OPEN_RE, undOk } from '../core/sendback.ts';
import { createInitialCheckpoint, resolveStageErrorEngine, stepDebate } from '../orchestrator/runner.ts';
import {
  buildAvailableAlternateCandidates,
  buildMechanicalFormatRetryPrompt,
  FORMAT_RETRY_MAX_ELAPSED_MS,
  isMechanicalValidatorRejection,
  overlayItemReplyLines,
  stagePanelReserveSub,
} from '../orchestrator/stages_panel.ts';
import {
  computeRoundPromptExtras,
  extractStrongsFromTexts,
  mergeErgoNarrowingsIntoText,
  parseMidDebateGrantsReply,
  stageMidDebateGrants,
  stageSynthesis,
  stripGrantLabelsForStrongs,
} from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, ModelSeatConfig, OrchestratorTransports } from '../orchestrator/types.ts';
import {
  auditMemberSynthesisLeaks,
  buildInitSystemPrompts,
  buildMemberSynthesisUserPrompt,
  buildMidDebateGrantsMessages,
  buildRoundUserPrompt,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
  MEMBER_SYNTHESIS_SYS,
  ORACLE_CHAL_C2_COACHING,
  ORACLE_CHAL_C3_COACHING,
  ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE,
  ORACLE_DEF_R23_FAULT_TRACKING_NOTE,
  ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE,
} from '../prompts/intake_prompts.ts';
import {
  buildGateUserPrompt,
  buildPanelCureUserPrompt,
  buildSendBackUserPrompt,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
} from '../prompts/panel_prompts.ts';
import { isOneShotStage, isTerminalTailStage } from '../schemas/provider_adapter.ts';
import { createMockTransports } from '../orchestrator/transports.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');

const fix27 = JSON.parse(
  fs.readFileSync(path.join(THIS_DIR, 'fixtures', 'wall15568_run27_replay_rows.json'), 'utf8'),
) as {
  run27_kjvMap: Record<string, string>;
  run27_rounds: Record<string, string>;
  rows: Array<{ id: number; seat: string; rule: string; item: string; response_line: string; flagged_line?: string }>;
};

const KJV27 = new Map<string, string>(Object.entries(fix27.run27_kjvMap || {}));
KJV27.set(
  'hebrews 10:5',
  'Wherefore when he cometh into the world, he saith, Sacrifice and offering thou wouldest not, but a body hast thou prepared me:',
);
const ROUNDS27_TEXT = Object.values(fix27.run27_rounds || {}).filter(Boolean).join('\n\n');

const RUN28_LOG_PATH = path.join(REPO_ROOT, 'inputs', 'run_ts28', 'enforcer_log.json');
const RUN28_RES_PATH = path.join(REPO_ROOT, 'inputs', 'run_ts28', 'result.json');
const HAS_RUN28 = fs.existsSync(RUN28_LOG_PATH) && fs.existsSync(RUN28_RES_PATH);

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], api_model: string): ModelSeatConfig {
  return { seat, fam, api_model, active: true, max_tokens: 16000 };
}

test('WAG-0: SERVICE_VERSION is >= 0.43.0 and Plain Challenger csys lock (9384 B / dccd71ee307d4073) is 100% untouched', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:4[3-9]|[5-9]\d)\.\d+$/);
  const init = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-8: private guard text',
    conclusionsText: 'Sight 32: private conclusion',
    tensionsText: 'Tension 1: private tension',
  });
  assert.equal(init.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  const digestBuf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(init.csys));
  const sha16 = Array.from(new Uint8Array(digestBuf))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 16);
  assert.equal(sha16, EXPECTED_PLAIN_CSYS_SHA256_16);
});

test('WAG-1 (Items 1, 2, 3, 4 & #3244 WALL-15587): Verbatim Run 28 rows + Run 27 HOLD controls + K1/KEEP/pkgEB7/UND_OPEN_RE', () => {
  // 1a. K1 indirect-speech / meta-negation guard & fabricated-quote negative control
  const k1Indirect = verifyL4RefBoundQuotesAgainstKjv(
    'The close repeats that Hebrews 10:5 "does not name" the Holy Ghost while quoting Hebrews 10:5 "a body hast thou prepared me".',
    KJV27,
  );
  assert.equal(k1Indirect.ok, true, `Indirect speech guard failed: ${k1Indirect.reason}`);

  const k1Fabricated = verifyL4RefBoundQuotesAgainstKjv(
    'Matthew 1:20 "he was born in Egypt" proves the reading.',
    KJV27,
  );
  assert.equal(k1Fabricated.ok, false, 'Fabricated KJV quote must STILL fail K1');

  // DEF-WAG-2 negative controls: `that`/`argues that`/`claims` before ref MUST NEVER bypass K1
  const k1BypassArgues = verifyL4RefBoundQuotesAgainstKjv(
    'The close argues that Matthew 1:20 "he was born in Egypt" settles the point.',
    KJV27,
  );
  assert.equal(k1BypassArgues.ok, false, 'DEF-WAG-2: "argues that <Ref> <fabricated>" must FAIL K1');
  const k1BypassClaims = verifyL4RefBoundQuotesAgainstKjv(
    'The close claims Matthew 1:20 "he was born in Egypt" settles it.',
    KJV27,
  );
  assert.equal(k1BypassClaims.ok, false, 'DEF-WAG-2: "claims <Ref> <fabricated>" must FAIL K1');

  // DEF-WAG-3 negative control: unclosed quote on earlier line MUST NOT blind K1 on later lines
  const k1UnclosedLine = verifyL4RefBoundQuotesAgainstKjv(
    'Some note with unclosed "quote here\nMatthew 1:20 "he was born in Egypt" proves it.',
    KJV27,
  );
  assert.equal(k1UnclosedLine.ok, false, 'DEF-WAG-3: unclosed quote on prior line must NOT blind K1 on next line');

  // 1b. K1 escape-aware per-`|` scanner drops inverted parity from `\"`
  const k1Escaped = verifyL4RefBoundQuotesAgainstKjv(
    'Romans 1:3 \\"made of the seed of David according to the flesh\\" | Matthew 1:20 "Joseph, thou son of David"',
    KJV27,
  );
  assert.equal(k1Escaped.ok, true, `Escape-aware per-pipe K1 failed: ${k1Escaped.reason}`);

  // 1c. Item 2: parseFourLayerWhy stops [L1] at inline [L3]
  const inlineL1 = parseFourLayerWhy(
    '[L1] Romans 1:3 "made of the seed of David according to the flesh;" read with [L3] Luke 2:4 "(because he was of the house and lineage of David:)" | [L4] Romans 1:3 ("seed of David") and Luke 2:4 ("house and lineage of David") anchor Davidic descent in Joseph.',
  );
  assert.ok(inlineL1.l1 && !inlineL1.l1.includes('Luke 2:4'), `Inline [L3] leaked into [L1]: ${inlineL1.l1}`);

  // 1d. Item 3: pkgEB7 `not on the Luke 2:4` + scoped `ROWS GIVE:` vs Run 44109/45137 parity
  const opusG8P5 =
    'Premise 5: UNEXHIBITED (Commitments 5, 8) -- STEP: the flesh from the mother is of David\'s seed by Romans 1:3 with Galatians 4:4 -- ASSUMES: Mary is of the house of David -- ROWS GIVE: Luke 1:27 "a man whose name was Joseph, of the house of David", Luke 2:4 "because he was of the house and lineage of David". It is counted on the ASSUMES ground and on the Romans 1:3 press (MISSES), not on the Luke 2:4 press, which MEETS.';
  const g8Refs = b7GRefs(opusG8P5);
  assert.equal(g8Refs.has('luke 2:4'), false, 'opus G8 must exclude luke 2:4');
  assert.equal(g8Refs.has('romans 1:3'), true, 'opus G8 must retain romans 1:3');

  const legacyRowsGive =
    'Premise 5: UNEXHIBITED -- STEP: maternal house -- ASSUMES: Mary is of David -- ROWS GIVE: Luke 1:27 "of the house of David".';
  assert.equal(
    b7GRefs(legacyRowsGive).has('luke 1:27'),
    true,
    'Unexcluded sole ROWS GIVE verse must remain counted for Run 44109/45137 B7.scan parity',
  );

  // 1e. #3244 Item 3 (sol 84156 leaves-room bypass) + Item 4 (strict `does not break`) + Item 8 (`UND_OPEN_RE`)
  const solBypassChk = checkEnforcerFourLayerSubstance(
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L3] Luke 1:34 "How shall this be, seeing I know not a man?" | [L4] The defender construction fits "conceived in her" and "know not a man", while the challenger parallels establish a substantial alternative rather than a demonstrated exclusion.',
    'E-COL',
    ROUNDS27_TEXT,
    KJV27,
  );
  assert.equal(solBypassChk.ok, false, '#3244 Item 3: "substantial alternative rather than a demonstrated exclusion" MUST HOLD');

  const doesNotBreakChk = checkEnforcerFourLayerSubstance(
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | [L3] Luke 1:34 "How shall this be, seeing I know not a man?" | [L4] Because "conceived in her" and "know not a man" stand in the text, the press does not break D6.',
    'E-RES',
    ROUNDS27_TEXT,
    KJV27,
  );
  assert.equal(doesNotBreakChk.ok, false, '#3244 Item 4: "does not break" MUST stay strictly held');

  assert.equal(UND_OPEN_RE.test('the record leaves open whether coming together marks the taking'), true);
  assert.equal(UND_OPEN_RE.test('both readings agree with the quoted words'), true);
  assert.equal(UND_OPEN_RE.test('fits both'), false, '#3244 Item 8: UND_OPEN_RE must not endorse "fits both"');
  assert.equal(UND_OPEN_RE.test('neither reading'), false, '#3244 Item 8: UND_OPEN_RE must not endorse "neither reading"');
  assert.equal(
    undOk('[L1] Matthew 1:18 "before they came together" -- the record leaves open whether coming together marks the taking').ok,
    true,
  );

  // 1f. Item 4: Pure verbatim CONCEDED (stated) record-citation symmetry (never exempting mixed or UNEXHIBITED)
  assert.equal(
    isPureStatedConcessionLine(
      'CONCEDED LINKS: 1 -- Premise 3: CONCEDED (stated) ([CR3] "I concede premise 3 as a floating inference").',
    ),
    true,
  );
  assert.equal(
    isPureStatedConcessionLine(
      'CONCEDED LINKS: 1 -- premise 3, CONCEDED (stated); premises 2, 5 and 6 spared.',
    ),
    false,
    'Mixed stated + spared (chatgpt 84168) MUST NOT be exempted',
  );
  assert.equal(
    isPureStatedConcessionLine('CONCEDED LINKS: 1 -- Premise 3: UNEXHIBITED ([CR3] "I drop it").'),
    false,
    'UNEXHIBITED MUST NEVER be exempted',
  );

  // 1g. Run 27 real HOLD controls (83267, 83346, 83498, 83499, 83500) MUST STILL HOLD
  for (const holdId of [83267, 83346, 83498, 83499, 83500]) {
    const r27 = fix27.rows.find(x => x.id === holdId);
    assert.ok(r27, `Missing Run 27 control row ${holdId}`);
    const chk = checkEnforcerFourLayerSubstance(r27.response_line, r27.rule, ROUNDS27_TEXT, KJV27, {
      flaggedLine: r27.flagged_line,
    });
    assert.equal(chk.ok, false, `Run 27 real HOLD control ${holdId} must STILL HOLD (got ok=true)`);
  }

  // 1h. Full verbatim Run 28 replay when inputs/run_ts28/ is present
  if (HAS_RUN28) {
    const rows28 = JSON.parse(fs.readFileSync(RUN28_LOG_PATH, 'utf8')) as Array<{
      id: number;
      seat: string;
      rule: string;
      item: string;
      response_line: string | null;
      flagged_line: string | null;
      full_reply: string | null;
    }>;
    const res28 = JSON.parse(fs.readFileSync(RUN28_RES_PATH, 'utf8')) as Record<string, string>;
    const rounds28 = [
      res28.engine_r1,
      res28.challenger_r1,
      res28.engine_r2,
      res28.challenger_r2,
      res28.engine_r3,
      res28.challenger_r3,
      res28.defender_r4,
      res28.challenger_r4,
    ]
      .filter(Boolean)
      .join('\n\n');
    const findLine = (seat: string, prefix: string): string => {
      const parent = rows28.find(x => x.seat === seat && x.full_reply && x.full_reply.includes(prefix));
      if (!parent?.full_reply) return '';
      let txt = parent.full_reply;
      try {
        const j = JSON.parse(txt);
        if (typeof j.reasoning === 'string') txt = j.reasoning;
      } catch {
        // plain text reply
      }
      return (txt.split(/\r?\n/).find(l => l.trim().startsWith(prefix)) || '').trim();
    };

    // Fixed Run 28 rows: 83737, 84153, 84155, 84426, 84430.
    // Under Wave AI (`130`-char `[L4]` cap), verbatim pre-cap Run 28 rows whose `[L4]` > 130 chars
    // must fail ONLY on `L4 field length MAX is 130 char.` (zero K1 / [L1] / [L3] / footing regressions!), and pass
    // cleanly when their `[L4]` is tightened <= 130 chars.
    const r83737 = rows28.find(x => x.id === 83737)!;
    const chk83737 = checkEnforcerFourLayerSubstance(r83737.response_line || '', 'E-CLOSECON', rounds28, KJV27);
    assert.ok(
      chk83737.ok || (chk83737.missing.length === 1 && chk83737.missing[0].includes('L4 field length MAX is 130 char.')),
      `Run 28 83737 must have 0 K1/layer errors (got: ${chk83737.reason})`,
    );
    const p83737 = parseFourLayerWhy(r83737.response_line || '');
    assert.equal(verifyL4RefBoundQuotesAgainstKjv(p83737.l4 || '', KJV27).ok, true, 'Run 28 83737 K1 indirect speech still passes');

    for (const [id, seat, prefix] of [
      [84153, 'qwen4max', 'SENDBACK: S5'],
      [84155, 'qwen4max', 'GATE: G2'],
      [84426, 'opus', 'GATE: G2'],
      [84430, 'opus', 'GATE: G6'],
    ] as const) {
      const ln = findLine(seat, prefix);
      assert.ok(ln, `Missing Run 28 reply line for ${id} (${seat} ${prefix})`);
      const parts = ln.split('||').map(s => s.trim());
      const isKeep = /^KEEP$/i.test(parts[1] || '');
      const why = parts.slice(2).join(' || ');
      const chg = (parts[1] || '').replace(/^CHANGE TO:\s*/i, '').trim();
      const evalTxt = isKeep ? why : [chg, why].join(' | ');
      const chk = checkEnforcerFourLayerSubstance(evalTxt, 'E-4L', rounds28, KJV27);
      assert.ok(
        chk.ok || (chk.missing.length === 1 && chk.missing[0].includes('L4 field length MAX is 130 char.')),
        `Run 28 ${id} (${seat} ${prefix}) must have 0 layer/K1/footing errors (only <=130c cap if >130c), got: ${chk.reason}`,
      );
    }

    // Legitimately HELD Run 28 rows: 84156 (sol S1), 84167 (chatgpt S2), 84168 (chatgpt S3), 84172 (chatgpt G1), 84173 (chatgpt G2)
    for (const [id, seat, prefix] of [
      [84156, 'sol', 'SENDBACK: S1'],
      [84167, 'chatgpt', 'SENDBACK: S2'],
      [84168, 'chatgpt', 'SENDBACK: S3'],
      [84172, 'chatgpt', 'GATE: G1'],
      [84173, 'chatgpt', 'GATE: G2'],
    ] as const) {
      const ln = findLine(seat, prefix);
      assert.ok(ln, `Missing Run 28 reply line for ${id} (${seat} ${prefix})`);
      const parts = ln.split('||').map(s => s.trim());
      const chg = (parts[1] || '').replace(/^CHANGE TO:\s*/i, '').trim();
      const why = parts.slice(2).join(' || ');
      const chk = checkEnforcerFourLayerSubstance([chg, why].join(' | '), 'E-4L', rounds28, KJV27);
      assert.equal(chk.ok, false, `Run 28 ${id} (${seat} ${prefix}) must STAY HELD`);
    }
  }
});

test('WAG-2 (Item 5): Single Targeted Mechanical-Feedback Retry helpers (only failed IDs, verbatim error, 480s cap)', () => {
  assert.equal(FORMAT_RETRY_MAX_ELAPSED_MS, 480_000);
  assert.equal(
    isMechanicalValidatorRejection(
      'ENFORCER HELD (E-4L: lacks substantive [L1]+[L3]+[L4] from quoted record): [L4] stands on fewer than 2 shown lower layers (linked: [L3])',
    ),
    true,
  );
  assert.equal(
    isMechanicalValidatorRejection('the CHANGE TO still counts premise 5 UNEXHIBITED on luke 2:4 (pkgEB7)'),
    true,
  );
  // DEF-WAG-5: real Gate E-LAY, K-F, and self-contradiction failure strings MUST match while BNS/no-answer stay excluded
  assert.equal(isMechanicalValidatorRejection('E-LAY still missing: no [L2]', 'E-GATE'), true);
  assert.equal(isMechanicalValidatorRejection('E-LAY STANDS-L1 still uncured: missing [L1]', 'E-GATE'), true);
  assert.equal(isMechanicalValidatorRejection('FORCED line failed K-F test: missing CARRIED BY', 'E-GATE'), true);
  assert.equal(
    isMechanicalValidatorRejection('the gate change did not clear the self-contradiction on the corrected text (still at MEETS)', 'E-GATE'),
    true,
  );
  assert.equal(isMechanicalValidatorRejection('NO ANSWER on G2 (pkgBNS)', 'E-GATE'), false);
  assert.equal(isMechanicalValidatorRejection(''), false);

  const retryPrompt = buildMechanicalFormatRetryPrompt('GATE', [
    {
      id: 'G2',
      reason: 'ENFORCER HELD (E-4L): [L4] stands on fewer than 2 shown lower layers (linked: [L3])',
    },
  ]);
  assert.ok(retryPrompt.includes('- G2:'));
  assert.ok(retryPrompt.includes('[L4] stands on fewer than 2 shown lower layers (linked: [L3])'));
  assert.ok(retryPrompt.includes('all other passing items are already preserved'));
  assert.ok(retryPrompt.includes('Suspend all outside training knowledge'));
  assert.ok(!/\b(?:DG-\d+|Sight\s+\d+|DEFENDER\s+WINS|CHALLENGER\s+WINS)\b/i.test(retryPrompt));

  const orig = [
    'GATE: G1 || KEEP || passed line 1',
    'GATE: G2 || KEEP || failed line 2',
    'GATE: G3 || KEEP || passed line 3',
  ].join('\n');
  const retry = 'GATE: G2 || KEEP || fixed line 2 with [L1]+[L3]+[L4]\nGATE: G1 || KEEP || should not overwrite G1';
  const merged = overlayItemReplyLines(orig, retry, 'GATE', new Set(['G2']));
  assert.ok(merged.includes('GATE: G1 || KEEP || passed line 1'), 'Passed G1 must NOT be overwritten');
  assert.ok(merged.includes('GATE: G2 || KEEP || fixed line 2 with [L1]+[L3]+[L4]'), 'Failed G2 must be replaced');
  assert.ok(merged.includes('GATE: G3 || KEEP || passed line 3'), 'Passed G3 must stay untouched');
});

test('WAG-3 (Item 6): PANEL_RESERVE_SUB persists rejected sub seats to cp.enforcer_state.alt_tried and excludes them from alternates', async () => {
  const seatBad = makeSeat('alt_bad', 'openai', 'gpt-bad');
  const seatGood = makeSeat('alt_good', 'openai', 'gpt-good');
  const seatFresh = makeSeat('alt_fresh', 'grok', 'grok-fresh');
  const baseCp = createInitialCheckpoint({
    run_token: 'ODV1-wag-6',
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  });
  const cp: DebateCheckpoint = {
    ...baseCp,
    stage_cursor: 'PANEL_RESERVE_SUB',
    posture_accepted: { j1: true, j2: true, alt_good: true, alt_fresh: true },
    seats: {
      defender: makeSeat('minimax4', 'minimax', 'MiniMax-M4'),
      challenger: makeSeat('spark', 'meta', 'meta-muse-spark'),
      judges: [makeSeat('j1', 'openai', 'm1'), makeSeat('j2', 'grok', 'm2'), makeSeat('j3_fail', 'anthropic', 'm3')],
      reserve: seatBad,
      alternates: [seatGood, seatFresh],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0'),
      single_judge: null,
    },
    panel_prompts: [
      { seat: 'j1', fam: 'openai', api_model: 'm1', messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }] },
      { seat: 'j2', fam: 'grok', api_model: 'm2', messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }] },
      { seat: 'j3_fail', fam: 'anthropic', api_model: 'm3', messages: [{ role: 'system', content: 's' }, { role: 'user', content: 'u' }] },
    ],
    pending_panel_sub: {
      failed_slot_idx: 2,
      failed_seat: 'j3_fail',
      failed_reason: 'HTTP 500',
      succeeded_outcomes: [
        { seat: 'j1', fam: 'openai', api_model: 'm1', role: 'panel', ok: true, raw_text: 'HELD', verdict_tag: 'HELD' },
        { seat: 'j2', fam: 'grok', api_model: 'm2', role: 'panel', ok: true, raw_text: 'HELD', verdict_tag: 'HELD' },
      ],
      tried_seats: ['alt_bad'],
      rejected_subs: ['alt_bad: HTTP 502'],
    },
  };
  const { transports } = createMockTransports({
    onLlmCall(req) {
      if (req.seat === 'alt_good' && req.stage.includes('LAZY_ACCEPT')) {
        return { text: 'I ACCEPT THIS POSTURE.', prompt_tokens: 10, completion_tokens: 5, finish_reason: 'stop' };
      }
      if (req.seat === 'alt_good') {
        return {
          text: JSON.stringify({
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'SELF-SUPPORTED',
            conceded_links: 0,
            challenger_conceded_links: 0,
            counted_premises_defender: [],
            counted_premises_challenger: [],
            reasoning:
              'HELD\nRESULT: DEFENDER WINS -- unbroken.\nCLAUSE: HELD-1 -- n=3 w=0 k=0\nKEYSTONE: D3 -- STANDS -- stands.\nDEFENSE STANDING: SELF-SUPPORTED -- L=0 c=0 -- ok.\nCONCEDED LINKS: 0 -- none.\nCHALLENGE STANDING: SELF-SUPPORTED -- L=0 c=0 -- ok.\nCHALLENGER CONCEDED LINKS: 0 -- none.',
          }),
          prompt_tokens: 20,
          completion_tokens: 40,
          finish_reason: 'stop',
        };
      }
      return { text: 'ok', prompt_tokens: 5, completion_tokens: 5, finish_reason: 'stop' };
    },
  });

  const out = await stagePanelReserveSub(cp, transports);
  const triedSeatNames = (out.enforcer_state?.alt_tried || []).map(x =>
    String((x as { seat?: string })?.seat || ''),
  );
  assert.ok(
    triedSeatNames.includes('alt_bad'),
    `Failed reserve sub alt_bad must be persisted in alt_tried: ${JSON.stringify(out.enforcer_state?.alt_tried)}`,
  );
  assert.ok(
    !triedSeatNames.includes('alt_good'),
    'Successful seated reserve sub alt_good must NOT be in alt_tried',
  );
  const avail = buildAvailableAlternateCandidates(out, out.posture_accepted);
  assert.equal(avail.some(s => s.seat === 'alt_bad'), false, 'alt_bad must be excluded from available alternates');
  assert.equal(avail.some(s => s.seat === 'alt_fresh'), true, 'Unused alt_fresh must remain available');
});

test('WAG-4 (Item 7 B7): stripGrantLabelsForStrongs strips unparenthesized G1..G30 grant labels on non-[L2] lines while preserving [L2] & Abba (G5)', () => {
  const sample = [
    '[L4] G1, "I grant that Joseph is named" and G2 -- "no verse states it" plus G15 confirm C1.',
    '[L4] Both G3: "we withdraw this limb" and G11 stand on the record.',
    '[L2] Romans 8:15 uses Abba (G5) and Revelation 1:8 uses Alpha (G1); Luke 8:31 has abyssos (G12).',
    'The defender granted that Abba (G5) and abyssos (G12) stand in the Greek.',
    'In the Greek lexicon, G2 names Aaron and G4690 is sperma.',
  ].join('\n');
  const cleaned = stripGrantLabelsForStrongs(sample);
  assert.ok(!/\bG15\b/.test(cleaned), 'Unparenthesized grant G15 on non-[L2] line must be stripped');
  assert.ok(!/\bG11\b/.test(cleaned), 'Unparenthesized grant G11 on non-[L2] line must be stripped');
  assert.ok(!/\bG3\b/.test(cleaned), 'Unparenthesized grant G3: "..." must be stripped');
  const strongs = extractStrongsFromTexts([sample]);
  for (const keep of ['G1', 'G2', 'G5', 'G12', 'G4690']) {
    assert.ok(strongs.includes(keep), `Legitimate Strong's ${keep} must survive, got ${JSON.stringify(strongs)}`);
  }
  for (const drop of ['G3', 'G11', 'G15']) {
    assert.ok(!strongs.includes(drop), `Grant label ${drop} must be stripped, got ${JSON.stringify(strongs)}`);
  }
});

test('WAG-5 (Item 8 WALL-15572 + Wave AU Ruling 127): ADVERSE-PREM fires on UNEXHIBITED only, layAllRulCards is symmetric, Section 5 header intact', () => {
  // 5a. Wave AU (`Ruling 127`): ADVERSE-PREM fires on unlayered UNEXHIBITED (> 0) ONLY, NOT on CONCEDED-only lines
  const unlayeredConceded = [
    'CONCEDED LINKS: 1 -- Premise 2: CONCEDED (narrowing drop) -- kept words fail to carry the claim.',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=3 c=1 -- one conceded premise.',
  ].join('\n');
  assert.equal(
    scanPkgLayFourLayerProof(unlayeredConceded, KJV27).some(h => h.kind === 'ADVERSE-PREM'),
    false,
    'Wave AU Ruling 127: ADVERSE-PREM must NOT fire on non-UNEXHIBITED CONCEDED lines',
  );
  const unlayeredUnex = [
    'CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED -- no verse footing provided.',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=3 c=1 -- one unexhibited premise.',
  ].join('\n');
  const hits = scanPkgLayFourLayerProof(unlayeredUnex, KJV27);
  assert.ok(
    hits.some(h => h.kind === 'ADVERSE-PREM'),
    `ADVERSE-PREM must fire on unlayered UNEXHIBITED (> 0), got: ${JSON.stringify(hits.map(h => h.kind))}`,
  );

  // 5b. Pure stated concession is NOT falsely hit by ADVERSE-PREM
  const pureStated =
    'CONCEDED LINKS: 1 -- Premise 3: CONCEDED (stated) ([CR3] "I concede premise 3 as a floating inference").';
  const pureHits = scanPkgLayFourLayerProof(pureStated, KJV27);
  assert.equal(
    pureHits.some(h => h.kind === 'ADVERSE-PREM'),
    false,
    'Pure stated concession with verbatim round quote must NOT trigger ADVERSE-PREM',
  );

  // 5c. layAllRulCards collects all RULING cards for symmetric E-PREM KEEP (explicit side arg per DEF-WAG-6)
  const txtWithCards = [
    'RULING -- Premise 1: UNEXHIBITED [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] 2 Samuel 7:12 "I will set up thy seed after thee"',
    '',
    'RULING -- Premise 2: SPARED [L1] Luke 1:34 "How shall this be, seeing I know not a man?"',
    '',
    'RULING -- CHALLENGER Premise 1: SPARED [L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
  ].join('\n');
  assert.equal(layAllRulCards(txtWithCards, 'DEFENDER').length, 2);
  assert.equal(layAllRulCards(txtWithCards, 'CHALLENGER').length, 1);

  // 5d. Section 4 & Section 5 header comments updated in panel_cure_audit.ts (Wave AU Ruling 127 + WALL-15572)
  const auditSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'core', 'panel_cure_audit.ts'), 'utf8');
  assert.ok(
    auditSrc.includes('// 4. ADVERSE-PREM (CONCEDED LINKS / CHALLENGER CONCEDED LINKS with UNEXHIBITED > 0; Wave AU Ruling 127: UNEXHIBITED lines ONLY)'),
    'Section 4 header comment must document ADVERSE-PREM on UNEXHIBITED lines ONLY',
  );
  assert.ok(
    auditSrc.includes('// 5. KEYSTONE & RESULT (symmetric full 4-layer proof + collision label in BOTH directions, Wave AF B3 / WALL-15572)'),
    'Section 5 header comment must document symmetric full 4-layer proof in BOTH directions',
  );

  // 5e. Symmetric E-PREM KEEP in runRereadAndGate requires 4L (no longer bypassed by rule !== E-PREM)
  const outcome = {
    seat: 'sol',
    fam: 'openai' as const,
    api_model: 'gpt-6.1-sol',
    role: 'panel' as const,
    ok: true,
    raw_text:
      'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED -- no footing shown.\nDEFENSE STANDING: PROP-DEPENDENT -- L=1 c=1 -- ok.',
    verdict_tag: 'HELD' as const,
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 1,
    challenger_conceded_links: 0,
  };
  const sbRes = runRereadAndGate(
    outcome,
    [{ sid: 'S1', rule: 'E-PREM', line: 'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED -- no footing shown.', reason: 'test', four_layer_ok: true }],
    'SENDBACK: S1 || KEEP || Still keeping premise 1 unexhibited without layers.',
    '',
    [],
    'ODV1-wag-8',
    'panel',
    { rounds: { CR1: 'test' }, kjvMap: KJV27 },
  );
  assert.ok(
    sbRes.gate_items.some(g => /E-4L|NOT APPLIED/i.test(`${g.kind || ''} ${g.why || ''}`)),
    `Bare unlayered E-PREM KEEP must emit a NOT APPLIED / E-4L Gate item symmetrically on Send-Back, got: ${JSON.stringify(sbRes.gate_items)}`,
  );
});

test('WAG-6 (Item 9): Amazon Ergo 1.0 MID_DEBATE_GRANTS_R2/R3 stages, ledger injection, Close Enforcer merge, & timeout fallback', async () => {
  assert.equal(isOneShotStage('MID_DEBATE_GRANTS_R2'), true);
  assert.equal(isOneShotStage('MID_DEBATE_GRANTS_R3'), true);
  assert.equal(isTerminalTailStage('LATE_GATE_FORMAT_RETRY'), true);

  const baseCp = createInitialCheckpoint({
    run_token: 'ODV1-wag-9',
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  });
  const cp: DebateCheckpoint = {
    ...baseCp,
    stage_cursor: 'MID_DEBATE_GRANTS_R2',
    seats: {
      defender: makeSeat('minimax4', 'minimax', 'MiniMax-M4'),
      challenger: makeSeat('spark', 'meta', 'meta-muse-spark'),
      judges: [makeSeat('j1', 'openai', 'm1')],
      reserve: null,
      alternates: [],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0'),
      single_judge: null,
    },
    rounds: {
      CR1: 'Defender R1 opening.',
      DR1: 'Challenger R1 opening.',
      CR2: 'I grant that Luke 1:27 names Joseph of the house of David.',
      DR2: 'I withdraw my claim about Matthew 1:16.',
      CR3: 'Defender R3 link round.',
      DR3: 'Matthew 1:16 proves my earlier point anyway.',
    },
  };

  assert.equal(resolveStageErrorEngine(cp, 'MID_DEBATE_GRANTS_R2'), 'ergo');
  assert.equal(resolveStageErrorEngine(cp, 'MID_DEBATE_GRANTS_R3'), 'ergo');

  // Verify transcript-only prompt carries ZERO corpus/DG terms
  const msgsR2 = buildMidDebateGrantsMessages({ phase: 'R2', topic: cp.request.topic, rounds: cp.rounds });
  assert.ok(!/\bDG-\d+\b|Sight\s+\d+|held\s+conclusions/i.test(msgsR2.map(m => m.content).join('\n')));

  // Run MID_DEBATE_GRANTS_R2 via stepDebate
  let calledSeat = '';
  const { transports } = createMockTransports({
    onLlmCall(req) {
      calledSeat = req.seat;
      if (req.stage === 'MID_DEBATE_GRANTS_R2') {
        return {
          text: [
            'GRANT-LEDGER: DEFENDER -- [CR2] -- GRANT -- "I grant that Luke 1:27 names Joseph of the house of David." -- Defender granted Joseph\'s house in Luke 1:27.',
            'GRANT-LEDGER: CHALLENGER -- [DR2] -- WITHDRAWAL -- "I withdraw my claim about Matthew 1:16." -- Challenger withdrew Matthew 1:16 claim.',
          ].join('\n'),
          prompt_tokens: 120,
          completion_tokens: 45,
          cost_usd: 0.0005,
          finish_reason: 'stop',
        };
      }
      if (req.stage === 'MID_DEBATE_GRANTS_R3') {
        return {
          text:
            'GRANT-LEDGER: CHALLENGER -- [DR3] -- REASSERTION -- "Matthew 1:16 proves my earlier point anyway." -- Challenger reasserted withdrawn Matthew 1:16 claim.',
          prompt_tokens: 150,
          completion_tokens: 35,
          cost_usd: 0.0006,
          finish_reason: 'stop',
        };
      }
      return { text: 'GRANT-LEDGER: NONE', prompt_tokens: 10, completion_tokens: 5, finish_reason: 'stop' };
    },
  });

  const afterR2 = await stepDebate(cp, transports);
  assert.equal(calledSeat, 'ergo', 'MID_DEBATE_GRANTS_R2 must run on enforcer2 (ergo)');
  assert.equal(afterR2.stage_cursor, 'ROUND_D3');
  assert.equal(afterR2.mid_debate_grants?.after_r2?.entries.length, 2);
  assert.ok(afterR2.call_costs.some(c => c.stage === 'MID_DEBATE_GRANTS_R2' && c.seat === 'ergo'));
  assert.ok((afterR2.enforcer_seats_used || []).includes('ergo'));

  // Symmetric injection into D3 & C3
  const d3Ex = computeRoundPromptExtras('D3', afterR2.rounds, '', true, afterR2.mid_debate_grants);
  const c3Ex = computeRoundPromptExtras('C3', afterR2.rounds, '', false, afterR2.mid_debate_grants);
  assert.ok(d3Ex.extras.mdg && d3Ex.extras.mdg.includes('I withdraw my claim about Matthew 1:16.'));
  assert.equal(d3Ex.extras.mdg, c3Ex.extras.mdg, 'D3 and C3 must receive symmetric mid-debate grants ledger');

  // Run MID_DEBATE_GRANTS_R3 via stepDebate -> ROUND_D4 + Close Enforcer narrowing merge
  const afterR3 = await stepDebate({ ...afterR2, stage_cursor: 'MID_DEBATE_GRANTS_R3' }, transports);
  assert.equal(afterR3.stage_cursor, 'ROUND_D4');
  assert.equal(afterR3.mid_debate_grants?.after_r3?.entries[0]?.kind, 'REASSERTION');
  const d4Ex = computeRoundPromptExtras('D4', afterR3.rounds, '', true, afterR3.mid_debate_grants);
  const c4Ex = computeRoundPromptExtras('C4', afterR3.rounds, '', false, afterR3.mid_debate_grants);
  assert.ok(d4Ex.extras.mdg && d4Ex.extras.mdg.includes('(REASSERTION)'));
  assert.equal(d4Ex.extras.mdg, c4Ex.extras.mdg, 'D4 and C4 must receive symmetric R1-R3 grants ledger');

  const mergedDefNarrow = mergeErgoNarrowingsIntoText('', 'DEFENDER', afterR3.mid_debate_grants);
  assert.ok(mergedDefNarrow.includes('I grant that Luke 1:27 names Joseph of the house of David.'));

  // Bounded timeout / error fallback advances cleanly to ROUND_D3 without throwing
  const slowTransport: OrchestratorTransports = {
    ...transports,
    llm: {
      async call() {
        await new Promise(resolve => setTimeout(resolve, 250));
        return { text: 'late', prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop' };
      },
    },
  };
  const timedOut = await stageMidDebateGrants(cp, slowTransport, 'R2', { timeoutMs: 60 });
  assert.equal(timedOut.stage_cursor, 'ROUND_D3', 'Timed-out MID_DEBATE_GRANTS_R2 must advance to ROUND_D3');
  assert.equal(timedOut.mid_debate_grants?.after_r2?.skipped, true);
  assert.ok(
    (timedOut.enforcer_state?.review_notes || []).some(n => n.includes('MID_DEBATE_GRANTS_R2 SKIPPED')),
    'Timeout fallback must log AUDIT SKIPPED note',
  );
  assert.equal(parseMidDebateGrantsReply('GRANT-LEDGER: NONE').length, 0);
});

test('WAG-7 (Items 10 & 11): Oracle-only Round/Closing upgrades (100% topic-neutral) & Universal Judge Training-Knowledge Ban', () => {
  // Item 10: Oracle-only notes are 100% topic-neutral and NEVER leak to Plain seats
  for (const note of [ORACLE_DEF_R23_FAULT_TRACKING_NOTE, ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE]) {
    assert.ok(!/\b\d+:\d+\b/.test(note), `Hardcoded verse ref in Oracle note: ${note}`);
    assert.ok(!/\b(?:DG-\d+|Sight\s+\d+|S-\d+|Joseph|Mary|David|virgin|almah|synerchomai)\b/i.test(note));
    assert.ok(!/[\u2014\u2013]/.test(note));
  }
  assert.ok(ORACLE_DEF_R23_FAULT_TRACKING_NOTE.includes('OPPONENT FAULT & GRANT TRACKING'));
  assert.ok(ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE.includes('FULL OPPONENT FAULT WRAP-UP'));
  assert.ok(ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE.includes('FOUNDATIONAL ROUND 1 CLOSING STAMP'));
  assert.ok(ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE.includes('CLOSING REMINDER TO THE PANEL'));
  assert.ok(ORACLE_CHAL_C2_COACHING.includes('OPPONENT FAULT & GRANT TRACKING'));
  assert.ok(ORACLE_CHAL_C3_COACHING.includes('OPPONENT FAULT & GRANT TRACKING'));
  assert.ok(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.includes('Round 1 core foundational opening witness set'));
  assert.ok(ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE.includes('CLOSING REMINDER TO THE PANEL'));

  const d4Oracle = buildRoundUserPrompt({
    roundKey: 'D4',
    topic: 'Test topic',
    dpos: 'YES',
    cpos: 'NO',
    isOracle: true,
    rounds: {},
  });
  const d4Plain = buildRoundUserPrompt({
    roundKey: 'D4',
    topic: 'Test topic',
    dpos: 'YES',
    cpos: 'NO',
    isOracle: false,
    rounds: {},
  });
  assert.ok(d4Oracle.includes('CLOSING REMINDER TO THE PANEL'));
  assert.equal(d4Plain.includes('CLOSING REMINDER TO THE PANEL'), false, 'Plain Defender D4 must NOT get Oracle note');
  assert.equal(d4Plain.includes('FOUNDATIONAL ROUND 1 CLOSING STAMP'), false);

  // Item 11: Universal Training-Knowledge Ban across Judge Initial, Cure, Send-Back, and Gate
  assert.ok(/suspend all outside training knowledge/i.test(PANEL_METHOD_TOP));
  assert.ok(/EXPLICIT TRAINING-KNOWLEDGE BAN:/i.test(PANEL_JUDGE_SYS_BASE));
  const cureP = buildPanelCureUserPrompt([{ rule: 'K-G4', line: 'x', why: 'y', four_layer_ok: true }]);
  const sbP = buildSendBackUserPrompt([{ sid: 'S1', rule: 'E-COL', reason: 'r', four_layer_ok: true }]);
  const gateP = buildGateUserPrompt([{ gid: 'G1', kind: 'E-HOLD', src: 'E-4L', why: 'w', four_layer_ok: true }], true);
  assert.ok(/TRAINING-KNOWLEDGE BAN:/i.test(cureP));
  assert.ok(/TRAINING-KNOWLEDGE BAN:/i.test(sbP));
  assert.ok(/TRAINING-KNOWLEDGE BAN:/i.test(gateP));
  for (const txt of [PANEL_METHOD_TOP, PANEL_JUDGE_SYS_BASE, cureP, sbP, gateP]) {
    assert.ok(!/\b(?:DG-\d+|Sight\s+\d+|held\s+conclusions?)\b/i.test(txt), 'Zero Rulings 382/383 leaks in judge prompts');
  }
});

test('WAG-8 (Item 12 B1): Agnostic Four-Layer Member Synthesis replaces debug synthesis with 0 corpus leaks & deterministic leak audit', async () => {
  assert.ok(MEMBER_SYNTHESIS_SYS.includes('STRICT NEUTRALITY & TRAINING-KNOWLEDGE BAN'));
  const userP = buildMemberSynthesisUserPrompt({
    topic: 'Did Christ have a biological father?',
    posline: 'DEFENDER: YES | CHALLENGER: NO',
    rounds: { CR1: 'd1', DR1: 'c1', CR2: 'd2', DR2: 'c2', CR3: 'd3', DR3: 'c3', CR4: 'd4', DR4: 'c4' },
  });
  for (const h of [
    '## 1. How to Read This Debate (The Four-Layer Method)',
    '## 2. Opening Chains (Defender & Challenger)',
    '## 3. Agreements, Grants, Narrowings, and Withdrawals',
    '## 4. Key Scriptural Collisions ([L1]-[L4])',
    '## 5. Open Questions Left on the Record',
  ]) {
    assert.ok(userP.includes(h), `Member synthesis prompt missing heading: ${h}`);
  }
  assert.ok(!/\bDG-\d+\b|Sight\s+#?\d+|S-\d{2,4}\b|Debate\s+Oracle/i.test(MEMBER_SYNTHESIS_SYS + userP));

  // Leak detector catches internal corpus/lab leaks and clears clean agnostic text
  assert.equal(auditMemberSynthesisLeaks('## 1. How to Read This Debate\nBoth sides quoted Romans 1:3.').length, 0);
  const leaks = auditMemberSynthesisLeaks(
    'The Debate Oracle violated DG-8 and cited Sight 32 (S-1578) and Conclusion #1 under its drift guards and held conclusions.',
  );
  assert.ok(leaks.length >= 6, `Expected >= 6 leak categories caught, got: ${JSON.stringify(leaks)}`);

  // End-to-end stageSynthesis sends corpus-free prompt and records leak audit note when model leaks
  let sentSys = '';
  let sentUser = '';
  const baseCp = createInitialCheckpoint({
    run_token: 'ODV1-wag-12',
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
  });
  const cp: DebateCheckpoint = {
    ...baseCp,
    stage_cursor: 'SYNTHESIS',
    arsenal_raw: {
      guards_text: 'DG-999 SECRET GUARD TEXT',
      conclusions_text: 'Sight 999 SECRET CONCLUSION TEXT',
      tensions_text: 'SECRET TENSION',
      served_labels: ['DG-999'],
      guards_loaded: ['DG-999'],
    },
    seats: {
      defender: makeSeat('minimax4', 'minimax', 'MiniMax-M4'),
      challenger: makeSeat('spark', 'meta', 'meta-muse-spark'),
      synthesis: makeSeat('deepseek_debate', 'deepseek', 'deepseek-flash'),
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0'),
      judges: [makeSeat('j1', 'openai', 'm1')],
      reserve: null,
      alternates: [],
      single_judge: null,
    },
    rounds: { CR1: 'd1', DR1: 'c1', CR2: 'd2', DR2: 'c2', CR3: 'd3', DR3: 'c3', CR4: 'd4', DR4: 'c4' },
  };
  const { transports } = createMockTransports({
    onLlmCall(req) {
      sentSys = String(req.messages[0]?.content || '');
      sentUser = String(req.messages[1]?.content || '');
      return {
        text: '## 1. How to Read This Debate\nAccidental leak of DG-8 and Sight 32.',
        prompt_tokens: 100,
        completion_tokens: 30,
        finish_reason: 'stop',
      };
    },
  });
  const out = await stageSynthesis(cp, transports);
  assert.equal(out.stage_cursor, 'GROUNDING');
  assert.equal(sentSys.includes('DG-999'), false, 'stageSynthesis MUST NEVER pass private corpus fref to LLM');
  assert.equal(sentSys.includes('Sight 999'), false);
  assert.equal(sentUser.includes('DG-999'), false);
  assert.ok(
    (out.enforcer_state?.review_notes || []).some(n => n.includes('MEMBER SYNTHESIS LEAK')),
    'stageSynthesis must log deterministic MEMBER SYNTHESIS LEAK audit note on leak',
  );
});
