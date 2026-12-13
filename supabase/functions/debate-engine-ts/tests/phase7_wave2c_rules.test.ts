/**
 * Wave 2C & Wave 2D Real-Data Parity Verification Suite
 *
 * Uses REAL stored Run 45808 (`inputs/run_45808_judgments.json`) and Run TS2
 * (`inputs/run_ts2/debate_judgments.json`, `inputs/run_ts2/cr1..dr4`) artifacts
 * plus adversarial negative controls (ZERO self-comparing mocks) to verify:
 * 1. `scanPkgLayFourLayerProof` (`K-LYR` / `pkgLAY`)
 * 2. `evaluateCureReplySubstance` (`LIB[701..1311]`): naive "CURED" fails; reasoned cure passes
 * 3. `runRechk2024` (`K-RECHK`)
 * 4. `K-N`, `K-S`, `K-G3`/`pkgKG7`, `K-UNX-A`, and `ENF_STATUS` `LIB[513..514]` parity
 * 5. `SCK624` (`scanSck624SelfCheck`, `evaluateSck624Reply` with ASK 624.5 `KEEP` uncured)
 * 6. `evaluateHoldUnaUnd` (`E-HOLD-UND`, `E-HOLD-UNA`)
 * 7. `scanPkgOorCloseConcessions` (`pkgOOR` / `E-OOR`)
 * 8. `scanEChainFootedMark` (`E-CHAIN`)
 * 9. `vercel-dashboard/lib/vercel_adapter.ts` `onAutoChain` fail-closed `debate_errors` + `debate_checkpoints`
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ENF_STATUS,
  evaluateCureReplySubstance,
  k7cc2024,
  krulSuSrc,
  mlsCure,
  cureReasoned,
} from '../core/cure.ts';
import {
  runDeterministicCureAudit,
  runRechk2024,
  scanPkgLayFourLayerProof,
} from '../core/panel_cure_audit.ts';
import {
  evaluateSck624Reply,
  scanSck624SelfCheck,
} from '../core/gate.ts';
import {
  evaluateHoldUnaUnd,
  scanEChainFootedMark,
  scanPkgOorCloseConcessions,
} from '../core/sendback.ts';
import { runEnforcerAudit } from '../core/panel_pipeline.ts';
import { buildVercelRouterOptions } from '../../../../vercel-dashboard/lib/vercel_adapter.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

interface StoredJudgment {
  id: number;
  judge_seat: string;
  verdict_tag: string;
  verdict_raw: string;
}

const run45808Judgments: StoredJudgment[] = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_45808_judgments.json'), 'utf8'),
);
const runTs2Judgments: StoredJudgment[] = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_ts2/debate_judgments.json'), 'utf8'),
);
const ts2Rounds = {
  CR1: fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_ts2/cr1_defender.txt'), 'utf8'),
  DR1: fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_ts2/dr1_challenger.txt'), 'utf8'),
  CR2: fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_ts2/cr2_defender.txt'), 'utf8'),
  DR2: fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_ts2/dr2_challenger.txt'), 'utf8'),
  CR3: fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_ts2/cr3_defender.txt'), 'utf8'),
  DR3: fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_ts2/dr3_challenger.txt'), 'utf8'),
  CR4: fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_ts2/cr4_defender.txt'), 'utf8'),
  DR4: fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_ts2/dr4_challenger.txt'), 'utf8'),
};

let passed = 0;
let failed = 0;

function check(id: string, desc: string, ok: boolean, detail = ''): void {
  if (ok) {
    passed++;
    console.log(`  [PASS] ${id}: ${desc}${detail ? ` -- ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${id}: ${desc}${detail ? ` -- ${detail}` : ''}`);
  }
}

async function main(): Promise<void> {
  console.log('=== Phase 7 Wave 2C & 2D Rules Verification (Real Stored Rows + Adversarial Controls) ===');

  // 1. ENF_STATUS LIB[513..514] key parity
  const requiredLive = ['K-B', 'K-C', 'K-G1', 'K-G3', 'K-G4', 'K-G6', 'K-G7', 'K-G8', 'K-N', 'K-S', 'K-SC', 'K-LYR', 'K-V', 'K-F', 'K-S3', 'K-CON', 'K-SU', 'K-FCR3'];
  const missingLive = requiredLive.filter(k => ENF_STATUS[k] !== 'LIVE');
  check(
    'W2C-01',
    'ENF_STATUS carries all LIB[513..514] LIVE keys + K-LYR',
    missingLive.length === 0 && ENF_STATUS['K-UNX-A'] === 'TRIAL' && ENF_STATUS['K-RECHK'] === 'TRIAL',
    missingLive.length ? `missing=${missingLive.join(',')}` : `${requiredLive.length}/${requiredLive.length} LIVE`,
  );

  // 2. scanPkgLayFourLayerProof on real stored Run 45808 & Run TS2 judgments + adversarial missing DECIDES [L4]
  const realAll = [...run45808Judgments, ...runTs2Judgments];
  const realLayCounts = realAll.map(j => ({
    id: j.id,
    seat: j.judge_seat,
    hits: scanPkgLayFourLayerProof(j.verdict_raw).length,
  }));
  const badCol =
    'D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- bare claim without layers.\n' +
    'D2 vs C2 (Romans 1:3): STANDS -- bare assertion without KJV quote.';
  const goodCol =
    'D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:18 "before they came together" | [L2] G4905 synerchomai | [L3] Matthew 1:24 "took unto him his wife" -- DECIDES [L4]: "Because Matthew 1:18 dates the finding before they came together and Matthew 1:24 names taking his wife, the defender link breaks." -- FROM: [L1] Matthew 1:18 | [L2] G4905 -- MEETS: [CR3] "came together means cohabitation" -- WHY IT FAILS: [L1] Matthew 1:18\n' +
    'D2 vs C2 (Romans 1:3): STANDS -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh"';
  const badLay = scanPkgLayFourLayerProof(badCol);
  const goodLay = scanPkgLayFourLayerProof(goodCol);
  check(
    'W2C-02',
    'scanPkgLayFourLayerProof (K-LYR / pkgLAY) runs cleanly over 6/6 real stored judgments and distinguishes bad vs complete 4-layer lines',
    realLayCounts.length === 6 && badLay.length === 2 && goodLay.length === 0,
    `real6=${realLayCounts.map(x => `${x.id}:${x.hits}`).join(',')}, bad=${badLay.length}, good=${goodLay.length}`,
  );

  // 3. evaluateCureReplySubstance: naive "CURED" / "FIXED" MUST FAIL; reasoned cure PASSES
  const cureItems = [
    {
      rule: 'K-LYR',
      link: 'D1 vs C1',
      pair: 'D1 vs C1',
      line: 'D1 vs C1: DEFENDER LINK BROKEN -- bare claim',
    },
    {
      rule: 'K-C',
      link: 'D2 vs C2',
      pair: 'D2 vs C2',
      line: 'D2 vs C2: DEFENDER LINK BROKEN -- no verse states it',
    },
    {
      rule: 'K-G4',
      link: 'D3 vs C3',
      pair: 'D3 vs C3',
      line: 'D3 vs C3: DEFENDER LINK BROKEN [AUDIT: LINK 3 BROKEN BY A CONFIRMED CLOSING CONTRADICTION]',
    },
    {
      rule: 'K-SU',
      link: 'SENTENCE D4 vs C4',
      pair: 'D4 vs C4',
      line: 'D4 vs C4 cites Isaiah 7:14 without Isaiah 7:16',
    },
    {
      rule: 'K-CMT',
      link: 'D1 vs C1',
      pair: 'D1 vs C1',
      trial_skipped: true,
      line: 'D1 vs C1 missing (Commitment 13)',
    },
  ];
  const naiveReply = 'Item 1: CURED. Item 2: FIXED. Item 4: CURED.';
  const naiveEval = evaluateCureReplySubstance(cureItems, naiveReply, { cureTrialResend: false });

  const reasonedReply = [
    'RESTATED (K-LYR): D1 vs C1: DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:18 "before they came together" | [L2] G4905 | [L3] Luke 1:35 "the power of the Highest" -- DECIDES [L4]: "fits" -- FROM: [L1] Matthew 1:18 | [L2] G4905 | [L3] Luke 1:35 -- MEETS: [CR3] "came together" -- WHY IT FAILS: [L1] Matthew 1:18',
    'RESTATED (K-C): D2 vs C2: DEFENDER LINK BROKEN -- GROUND: [L1] Romans 1:3 "seed of David" | [L3] Acts 2:30 "fruit of his loins"',
    'RESTATED (K-SU): D4 vs C4: read Isaiah 7:14 together with Isaiah 7:16 "For before the child shall know to refuse the evil"',
  ].join('\n');
  const reasonedEval = evaluateCureReplySubstance(cureItems, reasonedReply, {
    cureTrialResend: false,
    rounds: ts2Rounds,
    sentenceUnits: [{ b: 'Isaiah', c: 7, v1: 14, v2: 14, a: 14, z: 16 }],
  });
  check(
    'W2C-03a',
    'evaluateCureReplySubstance REJECTS naive "CURED"/"FIXED" reply without substance (k7cc2024 auto-cures D3 vs C3; trial_skipped K-CMT stays non-blocking)',
    naiveEval.uncured_count === 3 &&
      naiveEval.items.find(x => x.rule === 'K-G4')?.status === 'CURED' &&
      naiveEval.items.find(x => x.rule === 'K-CMT')?.trial_skipped === true,
    `naiveUncured=${naiveEval.uncured_count}`,
  );
  check(
    'W2C-03b',
    'evaluateCureReplySubstance ACCEPTS substantive 4-layer restatement, K-C same-side already-broken guard, k7cc2024, and K-SU companion verse',
    reasonedEval.uncured_count === 0 &&
      reasonedEval.reasoned_pairs.includes('D1 vs C1') &&
      reasonedEval.su_source_text.includes('Isaiah 7:14'),
    `reasonedUncured=${reasonedEval.uncured_count}, reasonedPairs=${reasonedEval.reasoned_pairs.join(',')}`,
  );

  // Also verify direct helpers k7cc2024 / krulSuSrc / cureReasoned / mlsCure
  check(
    'W2C-03c',
    'Direct LIB helpers (k7cc2024, krulSuSrc, cureReasoned, mlsCure) behave deterministically',
    k7cc2024(cureItems[2]) === true &&
      k7cc2024(cureItems[0]) === false &&
      krulSuSrc(cureItems).includes('Isaiah 7:14') &&
      cureReasoned(reasonedReply).length >= 2 &&
      mlsCure(cureItems[3], 'RETRACTED (K-SU): D4 vs C4', cureItems)?.st === 'CURED',
    'all 4 helpers verified',
  );

  // 4. K-N, K-S, K-G3/pkgKG7, K-UNX in runDeterministicCureAudit + E-LAY (pkgLAY LIB[2912]) in runEnforcerAudit
  const rulesText = [
    'D1 vs C1 (Isaiah 7:14): DEFENDER LINK BROKEN -- the ESV and Septuagint render it young woman, standing alone by itself.',
    'D2 vs C2 (Matthew 1:18): DEFENDER LINK BROKEN -- answered in [CR3] but fails.',
    'CONCEDED LINKS: 1 (Premise 1 UNEXHIBITED).',
  ].join('\n');
  const ruleAudit = runDeterministicCureAudit(rulesText, { rounds: ts2Rounds });
  const ruleSet = new Set(ruleAudit.items.map(i => i.rule));
  const enfELayRes = runEnforcerAudit(
    [
      {
        seat: 'sol',
        api_model: 'openai/gpt-6.1-sol',
        raw_text: rulesText,
        framework_verdict: 'BROKEN',
        defense_standing: 'COLLAPSED',
        challenge_standing: 'SELF-SUPPORTED',
        conceded_links: 1,
        challenger_conceded_links: 0,
        drv_items: [],
        drv_uncured: 0,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
      },
    ],
    [],
    '',
    'ODV1-W2C-04',
    'panel',
    undefined,
    { rounds: ts2Rounds },
  );
  const hasELayInSendBack = enfELayRes.disagreements.some(d => d.rule === 'E-LAY');
  check(
    'W2C-04',
    'runDeterministicCureAudit emits K-N, K-S, K-G4 (P2-S3-2 no duplicate K-G3), K-UNX AND runEnforcerAudit emits E-LAY (exact LIB[2912] Send-Back placement)',
    ruleSet.has('K-N') && ruleSet.has('K-S') && ruleSet.has('K-G4') && !ruleSet.has('K-G3') && ruleSet.has('K-UNX') && hasELayInSendBack,
    `cureRules=[${[...ruleSet].join(', ')}] eLayInSendBack=${hasELayInSendBack}`,
  );

  // 5. runRechk2024 (K-RECHK) + E-LAY detection on edited violating line
  const origClean =
    'D1 vs C1 (Romans 1:3): STANDS -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh"';
  const editedBad =
    'D1 vs C1 (Romans 1:3): DEFENDER LINK BROKEN -- no verse states it.';
  const rechk = runRechk2024(origClean, editedBad, { rounds: ts2Rounds });
  const editedLayHits = scanPkgLayFourLayerProof(editedBad, ts2Rounds);
  check(
    'W2C-05',
    'runRechk2024 (K-RECHK) flags newly introduced K-C/K-B violations on edited lines and pkgLAY flags missing 4-layer proof',
    rechk.some(h => h.rule === 'K-C' && h.status === 'NEW') &&
      rechk.some(h => h.rule === 'K-B' && h.status === 'NEW') &&
      editedLayHits.some(h => h.kind === 'ADVERSE-COL'),
    `newHits=${rechk.map(h => h.rule).join(',')} layKinds=${editedLayHits.map(h => h.kind).join(',')}`,
  );

  // 6. SCK624 (E-GCA, E-RTL, E-WHL) + ASK 624.5 KEEP uncured
  const badSckText = [
    'D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:18 "before they came together"',
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CONCEDED LINKS: 2',
    'RESULT: HELD',
    'WHICH HOLDS: CHALLENGER',
  ].join('\n');
  const sckItems = scanSck624SelfCheck(badSckText);
  const sckRules = sckItems.map(x => x.rule);
  const sckKeepEval = evaluateSck624Reply(sckItems, 'GATE: G1 || KEEP || keeping original\nGATE: G2 || KEEP || keeping\nGATE: G3 || KEEP || keeping');
  const sck4l = ' [L1] Matthew 1:18 "before they came together" | [L2] synerchomai (G4905) | [L3] Matthew 1:25 "knew her not till" | [L4] Because Matthew 1:18 and Matthew 1:25 constrain the union timing, the standing aligns with the broken link.';
  const sckChangeEval = evaluateSck624Reply(
    sckItems,
    `GATE: G1 || CHANGE TO: DEFENSE STANDING: PROP-DEPENDENT || synced.${sck4l}\nGATE: G2 || CHANGE TO: RESULT: BROKEN || synced.${sck4l}\nGATE: G3 || CHANGE TO: WHICH HOLDS: CHALLENGER || synced.${sck4l}`,
  );
  check(
    'W2C-06',
    'SCK624 detects E-GCA, E-RTL, E-WHL and enforces ASK 624.5 (KEEP uncured, CHANGE TO cured)',
    sckRules.includes('E-GCA') &&
      sckRules.includes('E-RTL') &&
      sckRules.includes('E-WHL') &&
      sckKeepEval.uncured === sckItems.length &&
      sckChangeEval.uncured === 0,
    `rules=${sckRules.join(',')}, keepUncured=${sckKeepEval.uncured}, changeUncured=${sckChangeEval.uncured}`,
  );

  // 7. evaluateHoldUnaUnd (E-HOLD-UND & E-HOLD-UNA)
  const undKeep = evaluateHoldUnaUnd({ und: { kind: 'E-HOLD-UND' } }, 'D1 vs C1: UNDERDETERMINED -- leaves open');
  const undFix = evaluateHoldUnaUnd({ und: { kind: 'E-HOLD-UND' } }, 'D1 vs C1: DEFENDER LINK BROKEN -- GROUND: [L1] ...');
  const unaKeep = evaluateHoldUnaUnd({ und: { kind: 'E-HOLD-UNA' } }, 'D2 vs C2: UNDERDETERMINED -- disputed');
  const unaFix = evaluateHoldUnaUnd({ und: { kind: 'E-HOLD-UNA' } }, 'D2 vs C2: CHALLENGER LINK BROKEN -- unanswered');
  check(
    'W2C-07',
    'evaluateHoldUnaUnd rejects UNDERDETERMINED on E-HOLD-UND/E-HOLD-UNA and accepts LINK BROKEN',
    !undKeep.cured && undFix.cured && !unaKeep.cured && unaFix.cured,
    `undKeep=${undKeep.cured}, undFix=${undFix.cured}, unaKeep=${unaKeep.cured}, unaFix=${unaFix.cured}`,
  );

  // 8. scanPkgOorCloseConcessions (pkgOOR / E-OOR)
  const oorRounds = {
    CR4: 'LINK 2: CONCEDED -- defender withdraws link 2 in close.',
    DR4: 'Challenger closing words without concession.',
  };
  const oorMiss = scanPkgOorCloseConcessions('OUT-OF-ROUND CONCESSIONS: NONE', oorRounds);
  const oorCaptured = scanPkgOorCloseConcessions(
    'OUT-OF-ROUND CONCESSIONS:\nDEFENDER | [CR4] | LINK 2: CONCEDED -- defender withdraws link 2 in close. COUNTED',
    oorRounds,
  );
  check(
    'W2C-08',
    'scanPkgOorCloseConcessions (pkgOOR / E-OOR) catches omitted close concession and clears when captured',
    oorMiss.length === 1 && oorMiss[0].rule === 'E-OOR' && oorCaptured.length === 0,
    `miss=${oorMiss.length}, captured=${oorCaptured.length}`,
  );

  // 9. scanEChainFootedMark (E-CHAIN)
  const eChainBad = scanEChainFootedMark('DEFENDER CHAIN MARK: FOOTED -- LINK 1 stands', {
    CR3: 'LINK 1: SUPPORTED -- bare assertion with no layer tags.',
  });
  const eChainGood = scanEChainFootedMark('DEFENDER CHAIN MARK: FOOTED -- LINK 1 stands', {
    CR3: 'LINK 1: SUPPORTED -- [L1] Romans 1:3 "seed of David" [L2] G4690 sperma [L3] Acts 2:30',
  });
  check(
    'W2C-09',
    'scanEChainFootedMark (E-CHAIN) flags FOOTED claim with <2 layers in link round and passes >=2 layers',
    eChainBad.length === 1 && eChainBad[0].rule === 'E-CHAIN' && eChainGood.length === 0,
    `bad=${eChainBad.length}, good=${eChainGood.length}`,
  );

  // 10. Wave 2D: vercel_adapter.ts onAutoChain writes debate_errors + marks debate_checkpoints failed on 3x relay failure
  const calls: Array<{ url: string; method: string; body: string }> = [];
  const opts = buildVercelRouterOptions({
    env: {
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_SERVICE_ROLE_KEY: 'svc-test-key',
    },
    chainRetryDelaysMs: [0, 0],
    fetchImpl: (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const method = String(init?.method || 'GET').toUpperCase();
      const body = String(init?.body || '');
      calls.push({ url, method, body });
      if (url.includes('odv1_chain_ts_step')) {
        return new Response('upstream 503', { status: 503 });
      }
      return new Response(null, { status: 204 });
    }) as typeof fetch,
  });

  let relayThrew = false;
  try {
    await opts.onAutoChain!('ODV1-RELAY-FAIL-TEST', 'https://app.test/step', 'Bearer x', 'PANEL_JUDGING');
  } catch {
    relayThrew = true;
  }
  const rpcCalls = calls.filter(c => c.url.includes('odv1_chain_ts_step'));
  const errCalls = calls.filter(c => c.url.includes('/rest/v1/debate_errors') && c.method === 'POST');
  const cpCalls = calls.filter(c => c.url.includes('/rest/v1/debate_checkpoints') && c.method === 'PATCH');
  check(
    'W2D-01',
    'vercel_adapter.ts onAutoChain exhausts 3 attempts then writes debate_errors + marks debate_checkpoints status=failed',
    relayThrew &&
      rpcCalls.length === 3 &&
      errCalls.length === 1 &&
      errCalls[0].body.includes('ODV1-RELAY-FAIL-TEST') &&
      cpCalls.length === 1 &&
      cpCalls[0].body.includes('"status":"failed"'),
    `threw=${relayThrew}, rpc=${rpcCalls.length}, err=${errCalls.length}, cp=${cpCalls.length}`,
  );

  console.log(`\n=== SUMMARY: ${passed}/${passed + failed} PASSED (${failed} FAILED) ===`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(2);
});
