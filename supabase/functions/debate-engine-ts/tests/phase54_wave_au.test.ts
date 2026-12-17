/**
 * Phase 54 -- Wave AU (`debate-engine-ts v0.57.0`, Ruling 127 + Run 41 code-only fixes)
 * Lean sanity suite covering:
 *  - WAU-1: SERVICE_VERSION === '0.57.0' & /health 200 OK
 *  - WAU-2: Ruling 127 -- E-PREM/E-HOLD/E-RES stripped from extractJudgeEnforcerItems + runEnforcerAudit,
 *           K-N(a) stripped while K-N(b) stays active, E-LAY ADVERSE-PREM UNEXHIBITED-only +
 *           PANEL_CODE_SB_GROUND blocks RIGHT: SPARED/COUNTED/DOES NOT FOLLOW premise re-grades
 *  - WAU-3: BUG-R41-1 -- inline `| WHICH HOLDS:` across all 4 parsers (`whLineRe5b`, `K-SU`,
 *           `syncWhichHoldsAfterCure`, `whl507Read`) on real Run 41 `1491` L9
 *  - WAU-4: BUG-R41-2 -- `extractCountedPremiseNumsFromLine` returns `[4, 5]` on Run 41 `1493` L19
 *           and `[]` on spared plural lists
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { syncWhichHoldsAfterCure } from '../core/cure.ts';
import { whl507Read } from '../core/gate.ts';
import {
  extractCountedPremiseNumsFromLine,
  runDeterministicCureAudit,
  scanPkgLayFourLayerProof,
} from '../core/panel_cure_audit.ts';
import {
  extractJudgeEnforcerItems,
  runEnforcerAudit,
  syncPostSendBackJudgmentLines,
  type JudgeSeatOutcome,
} from '../core/panel_pipeline.ts';
import { handleRequest } from '../index.ts';
import {
  groundSendBackCandidatesWithEnforcer,
  isBlockedPremiseRegradeRight,
  isElayAdversePremCandidate,
} from '../orchestrator/stages_panel.ts';
import type { DebateCheckpoint } from '../orchestrator/checkpoint.ts';
import type { LlmCallRequest, OrchestratorTransports } from '../orchestrator/transports.ts';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(HERE, '..', '..', '..', '..');
const RUN41_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts41');
const HAVE_RUN41 = fs.existsSync(path.join(RUN41_DIR, 'judgment_1491_deepseek.txt'));

function makeSeat(seat: string, raw_text: string): JudgeSeatOutcome {
  return {
    seat,
    pool_seat: seat,
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    role: 'panel',
    raw_text,
    framework_verdict: 'PARTIAL',
    defense_standing: 'COLLAPSED',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 3,
    challenger_conceded_links: 1,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
  };
}

test('WAU-1: SERVICE_VERSION === 0.57.0 and /health returns 0.57.0', async () => {
  assert.equal(SERVICE_VERSION, '0.57.0');
  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as { ok: boolean; service_version: string };
  assert.equal(body.ok, true);
  assert.equal(body.service_version, '0.57.0');
});

test('WAU-2: Ruling 127 strips E-PREM/E-HOLD/E-RES, K-N(a), and E-LAY ADVERSE-PREM re-grade backdoor', async () => {
  // 2a. Real Run 41 judgments extract 0 E-PREM/E-HOLD/E-RES while preserving E-ANS/E-COL/E-KEY
  if (HAVE_RUN41) {
    const seats = [
      makeSeat('deepseek', fs.readFileSync(path.join(RUN41_DIR, 'judgment_1491_deepseek.txt'), 'utf8')),
      makeSeat('sol', fs.readFileSync(path.join(RUN41_DIR, 'judgment_1492_sol.txt'), 'utf8')),
      makeSeat('chatgpt', fs.readFileSync(path.join(RUN41_DIR, 'judgment_1493_chatgpt.txt'), 'utf8')),
    ];
    const items = extractJudgeEnforcerItems(seats);
    assert.equal(items.filter(i => i.rule === 'E-PREM' || i.rule === 'E-HOLD' || i.rule === 'E-RES').length, 0);
    assert.ok(items.some(i => i.rule === 'E-ANS'), 'E-ANS stays intact');
    assert.ok(items.some(i => i.rule === 'E-COL'), 'E-COL stays intact');
    assert.ok(items.some(i => i.rule === 'E-KEY'), 'E-KEY stays intact');
  }

  // 2b. Defense-in-depth in runEnforcerAudit holds E-PREM/E-HOLD/E-RES while passing E-KEY
  const kjv = new Map<string, string>([
    ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
    ['acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
  ]);
  const rds = 'Romans 1:3 "made of the seed of David according to the flesh;" Acts 2:30 "of the fruit of his loins, according to the flesh"';
  const syntheticItems = [
    { id: 'P1.1', seat: 'sol', rule: 'E-PREM' as const, line: 'CONCEDED LINKS: 1 -- Premise 1: UNEXHIBITED.' },
    { id: 'H1.1', seat: 'sol', rule: 'E-HOLD' as const, line: 'WHICH HOLDS: DEFENDER -- sample', grade: 'DEFENDER' },
    { id: 'R1.1', seat: 'sol', rule: 'E-RES' as const, line: 'RESULT: DEFENDER WINS -- sample', grade: 'DEFENDER WINS' },
    { id: 'Z1.1', seat: 'sol', rule: 'E-KEY' as const, line: 'KEYSTONE: D6 -- STANDS -- sample', grade: 'STANDS' },
  ];
  const reply = [
    'ENFORCER: P1.1 -- DISAGREE -- RIGHT: SPARED -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Seed and loins show footing.',
    'ENFORCER: H1.1 -- DISAGREE -- RIGHT: CHALLENGER -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Seed and loins shift the hold.',
    'ENFORCER: R1.1 -- DISAGREE -- RIGHT: CHALLENGER WINS -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Seed and loins shift the result.',
    'ENFORCER: Z1.1 -- DISAGREE -- RIGHT: BROKEN -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Seed and loins break keystone D6.',
  ].join('\n');
  const audit = runEnforcerAudit([makeSeat('sol', 'KEYSTONE: D6 -- STANDS')], syntheticItems, reply, 'WAU-2B', 'panel', rds, {
    kjvMap: kjv,
    skipDeterministicScans: true,
    skipKs3Followup: true,
  });
  assert.deepEqual(audit.disagreements.map(d => d.rule), ['E-KEY']);

  // 2c. K-N(a) stripped while K-N(b) non-1611-KJV stays active
  const knNarrow = runDeterministicCureAudit(
    'CONCEDED LINKS: 1 -- Premise 2: CONCEDED (stated) -- "LINK 2: NARROWED TO: text only".',
    {},
  ).items.filter(i => i.rule === 'K-N');
  assert.equal(knNarrow.length, 0);
  const knLxx = runDeterministicCureAudit(
    'D1 vs C1: STANDS -- GROUND: the ESV and Septuagint confirm the reading.',
    {},
  ).items.filter(i => i.rule === 'K-N');
  assert.equal(knLxx.length, 1);

  // 2d. E-LAY ADVERSE-PREM: UNEXHIBITED-only + blocks RIGHT: SPARED/COUNTED/DOES NOT FOLLOW in PANEL_CODE_SB_GROUND
  const statedOnly =
    "CONCEDED LINKS: 5 -- Premise 1: CONCEDED (stated) ('I drop it'); Premise 6: CONCEDED (stated) ('## LINK 6: CONCEDED').";
  assert.equal(scanPkgLayFourLayerProof(statedOnly, kjv).some(h => h.kind === 'ADVERSE-PREM'), false);
  const unexLine =
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED, because no quoted row gives the negative.';
  assert.equal(scanPkgLayFourLayerProof(unexLine, kjv).some(h => h.kind === 'ADVERSE-PREM'), true);
  assert.equal(isElayAdversePremCandidate('E-LAY', unexLine, 'ADVERSE-PREM'), true);
  assert.equal(isBlockedPremiseRegradeRight('SPARED'), true);
  assert.equal(isBlockedPremiseRegradeRight('COUNTED'), true);
  assert.equal(isBlockedPremiseRegradeRight('DOES NOT FOLLOW'), true);
  assert.equal(isBlockedPremiseRegradeRight('ADD LAYERS'), false);

  const cpStub = {
    run_token: 'WAU-2D',
    rounds: { DR1: rds },
    seats: {
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', max_tokens: 16000, role: 'enforcer' },
      enforcer2: { seat: 'ergo', fam: 'bedrock', api_model: 'amazon.ergo', max_tokens: 16000, role: 'enforcer' },
      panel: [],
      alternates: [],
    },
    verse_sheets: {
      D1: [
        { book: 'Romans', chapter: 1, verse: 3, text: kjv.get('romans 1:3')! },
        { book: 'Acts', chapter: 2, verse: 30, text: kjv.get('acts 2:30')! },
      ],
    },
    enforcer_posture_exchanges: {},
    flags: {},
  } as unknown as DebateCheckpoint;
  const txStub = {
    db: {},
    llm: {
      call: async (req: LlmCallRequest) => {
        if (req.stage.includes('_OVERSIGHT')) {
          return { text: 'OVERSIGHT: O1.1 -- APPROVE -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Seed and loins verify.', prompt_tokens: 10, completion_tokens: 10 };
        }
        return {
          text: 'ENFORCER: S1.1 -- DISAGREE -- RIGHT: SPARED -- [L1] Romans 1:3 "made of the seed of David according to the flesh;" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Seed and loins spare premise 2.',
          prompt_tokens: 10,
          completion_tokens: 10,
        };
      },
    },
  } as unknown as OrchestratorTransports;
  const gRes = await groundSendBackCandidatesWithEnforcer(
    cpStub,
    [{ id: 'deepseek|12|E-LAY', seat: 'deepseek', rule: 'E-LAY', flagged_line: unexLine, detector_note: 'ADVERSE-PREM missing layers' }],
    txStub,
    'panel',
    'PANEL_CODE_SB_GROUND',
  );
  assert.equal(gRes.groundedById.size, 0, 'RIGHT: SPARED premise re-grade on E-LAY ADVERSE-PREM must be HELD');
  assert.ok(gRes.logs.some(l => l.cure_status === 'HELD' && String(l.cure_reason || '').includes('Ruling 127')));
});

test('WAU-3 (BUG-R41-1): inline `| WHICH HOLDS:` parsed cleanly across all 4 active parsers', () => {
  const inlineWh =
    HAVE_RUN41
      ? fs.readFileSync(path.join(RUN41_DIR, 'judgment_1491_deepseek.txt'), 'utf8').split('\n')[8]
      : "DEFENDER'S POSITION: no father. -- RESTS ON: Matthew 1:18. | CHALLENGER'S POSITION: Joseph. -- RESTS ON: Romans 1:3. | WHICH HOLDS: CHALLENGER -- DECIDES [L4]: Romans 1:3 and Acts 2:30 hold.";

  // 1. whl507Read (core/gate.ts)
  const w507 = whl507Read(inlineWh);
  assert.equal(w507.side, 'CHALLENGER');
  assert.ok(w507.w?.startsWith('WHICH HOLDS: CHALLENGER'));

  // 2. syncWhichHoldsAfterCure (core/cure.ts) preserves prefix before `|`
  const syncedCure = syncWhichHoldsAfterCure(inlineWh, 'HELD', 'DEFENDER WINS', false);
  assert.equal(syncedCure.changed, true);
  assert.equal(syncedCure.want_side, 'DEFENDER');
  assert.ok(syncedCure.new_line?.startsWith("DEFENDER'S POSITION:"), 'must preserve DEFENDER POSITION before pipe');
  assert.ok(syncedCure.new_line?.includes("| WHICH HOLDS: DEFENDER"), 'must replace only WHICH HOLDS tail');

  // 3. syncPostSendBackJudgmentLines `whLineRe5b` (core/panel_pipeline.ts) preserves prefix before `|`
  const fullDoc = [
    inlineWh,
    'RESULT: CHALLENGER WINS -- old',
    'KEYSTONE: D6 -- STANDS -- [L1] Matthew 1:18 "she was found with child"',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CONCEDED LINKS: 0 -- none.',
    'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=0',
    'CHALLENGER CONCEDED LINKS: 0 -- none.',
    'D1 vs C1: STANDS -- [L1] Matthew 1:18 "she was found with child"',
    'FINAL: CHALLENGER',
  ].join('\n');
  const sbSynced = syncPostSendBackJudgmentLines(fullDoc, { movedLinks: ['D1'], origVerdict: 'HELD' });
  const updatedL1 = sbSynced.text.split('\n')[0];
  assert.ok(updatedL1.startsWith("DEFENDER'S POSITION:"), 'whLineRe5b must preserve DEFENDER POSITION before pipe');
  assert.ok(updatedL1.includes('| WHICH HOLDS: DEFENDER -- [superseded original CHALLENGER'), `got: ${updatedL1}`);

  // 4. K-SU (core/panel_cure_audit.ts) detects sentence unit on inline `| WHICH HOLDS:`
  const ksuRes = runDeterministicCureAudit(inlineWh, {
    rounds: { DR1: 'Romans 1:3 "made of the seed of David according to the flesh" Romans 1:4 "declared to be the Son of God"' },
    sentenceUnits: [{ b: 'Romans', c: 1, v1: 3, v2: 3, a: 3, z: 4 }],
  });
  assert.ok(
    ksuRes.items.some(i => i.rule === 'K-SU' && i.link === 'SENTENCE WHICH HOLDS'),
    `K-SU must flag inline WHICH HOLDS, got: ${JSON.stringify(ksuRes.items.map(i => ({ r: i.rule, l: i.link })))}`,
  );
});

test('WAU-4 (BUG-R41-2): extractCountedPremiseNumsFromLine parses Run 41 1493 L19 [4, 5] and keeps spared lists []', () => {
  const l19 =
    HAVE_RUN41
      ? fs.readFileSync(path.join(RUN41_DIR, 'judgment_1493_chatgpt.txt'), 'utf8').split('\n')[18]
      : 'CHALLENGER CONCEDED LINKS: 2 -- Premises 4 and 5; CHALLENGE STANDING: COLLAPSED. Premise 4 is UNEXHIBITED because [DR4] reasserts forbidden mixing after dropping Spirit seed.';
  assert.deepEqual(extractCountedPremiseNumsFromLine(l19), [4, 5]);
  assert.deepEqual(extractCountedPremiseNumsFromLine('CONCEDED LINKS: 2 -- Premises 1, 3, 4, 5 spared'), []);
  assert.deepEqual(extractCountedPremiseNumsFromLine('CHALLENGER CONCEDED LINKS: 2 -- Premises 1-4 and 6 are spared.'), []);
  assert.deepEqual(
    extractCountedPremiseNumsFromLine('CONCEDED LINKS: 1 -- Premise 5 (LINK 1), Premise 6 (LINK 2) is UNEXHIBITED'),
    [6],
  );
});
