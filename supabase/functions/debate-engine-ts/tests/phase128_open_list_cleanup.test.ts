import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { isHardEvictingCureRule } from '../core/cure.ts';
import { eLayGateCure2024, isHardEvictingGateItem } from '../core/gate.ts';
import {
  applyCureReplyEdits,
  isAdverseJudgeRewriteLine,
  isSubstantiveJudgeRewriteLine,
  scanPkgLayFourLayerProof,
} from '../core/panel_cure_audit.ts';
import {
  checkEnforcerFourLayerSubstance,
  ks586,
  rcLines386,
} from '../core/panel_pipeline.ts';
import { classifySendBackEvictionTier } from '../core/sendback.ts';
import {
  deriveSeatOutcome,
  renderLedgerMarkdown,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import type { DebateCheckpoint, JudgeSeatOutcome } from '../orchestrator/checkpoint.ts';
import {
  isBlockedElayRegradeRight,
  isElayResultOrKeystoneCandidate,
  isZeroDeltaSameGradeElayDisagree,
  stageScorePanel,
} from '../orchestrator/stages_panel.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..', '..', '..');

function loadTs76(): { roundsText: string; kjvMap: Map<string, string> } {
  const cp = JSON.parse(
    fs.readFileSync(path.resolve(REPO_ROOT, 'inputs', 'ts76', 'checkpoint.json'), 'utf8'),
  ) as {
    rounds?: Record<string, string>;
    verse_sheets?: Record<string, Array<{ book?: string; chapter?: number; verse?: number; text?: string }>>;
  };
  const roundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
  const kjvMap = new Map<string, string>();
  for (const rows of Object.values(cp.verse_sheets || {})) {
    for (const row of rows || []) {
      if (row && row.book && row.text) {
        kjvMap.set(`${row.book} ${row.chapter}:${row.verse}`.toLowerCase(), String(row.text));
      }
    }
  }
  return { roundsText, kjvMap };
}

const TS76 = loadTs76();

test('OLC-1 (WALL-17928): [L2] KJV-word exclusion prevents English words beside Strongs (house/numbered) from passing as laid Hebrew/Greek when wordAtIssue=true while keeping Strongs/transliterations/WL-B5b intact', () => {
  const r77LikeRounds =
    `${TS76.roundsText}\n` +
    '[CR2] Numbers 1:2 names house (H1004) and word numbered H2504 with oikos (G3624).';
  const r77LikeKjv = new Map(TS76.kjvMap);
  r77LikeKjv.set(
    'numbers 1:2',
    'Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of their names, every male by their polls;',
  );

  const mkLine = (l2: string, side: 'DEFENDER' | 'CHALLENGER') =>
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" | ' +
    `[L2] ${l2} | ` +
    '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | ' +
    `[L4] ${side} claim tested directly against Romans 1:3 and Acts 2:30.`;

  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    // 1. "house" and "numbered" in [L2]: left out when !wordAtIssue (PASS), HELD when wordAtIssue=true!
    for (const kjvWord of ['house', 'numbered']) {
      const noWordIssue = checkEnforcerFourLayerSubstance(
        mkLine(kjvWord, side),
        'E-ASSUME',
        r77LikeRounds,
        r77LikeKjv,
        { verdict: 'AGREE', flaggedLine: `${side} cites fleshly descent.` },
      );
      assert.equal(
        noWordIssue.ok,
        true,
        `${side} "[L2] ${kjvWord}" with !wordAtIssue should be left out (PASS); got: ${noWordIssue.reason}`,
      );

      const wordIssue = checkEnforcerFourLayerSubstance(
        mkLine(kjvWord, side),
        'E-COL',
        r77LikeRounds,
        r77LikeKjv,
        { verdict: 'DISAGREE', flaggedLine: `${side} presses Hebrew bayith (H1004).` },
      );
      assert.equal(
        wordIssue.ok,
        false,
        `${side} "[L2] ${kjvWord}" with wordAtIssue=true MUST BE HELD (WALL-17928)`,
      );
    }

    // 2. "house (H1004)" (explicit Strong's standing in rounds) STILL PASSES with wordAtIssue=true!
    const strongsPass = checkEnforcerFourLayerSubstance(
      mkLine('house (H1004)', side),
      'E-COL',
      r77LikeRounds,
      r77LikeKjv,
      { verdict: 'DISAGREE', flaggedLine: `${side} presses Hebrew bayith (H1004).` },
    );
    assert.equal(
      strongsPass.ok,
      true,
      `${side} "[L2] house (H1004)" with laid Strong's MUST PASS; got: ${strongsPass.reason}`,
    );

    // 3. Genuine laid transliterations ("sperma", "oikos") STILL PASS with wordAtIssue=true!
    for (const laidTranslit of ['sperma', 'oikos']) {
      const trPass = checkEnforcerFourLayerSubstance(
        mkLine(laidTranslit, side),
        'E-COL',
        r77LikeRounds,
        r77LikeKjv,
        { verdict: 'DISAGREE', flaggedLine: `${side} presses Greek ${laidTranslit}.` },
      );
      assert.equal(
        trPass.ok,
        true,
        `${side} laid transliteration "[L2] ${laidTranslit}" MUST PASS; got: ${trPass.reason}`,
      );
    }

    // 4. Made-up/unlaid named words (WL-B5b) STAY HELD even when !wordAtIssue!
    for (const bogus of [
      'the word inventedterm means whatever I claim',
      'the Greek word bogusfake means nothing',
      'ekklesia',
    ]) {
      const bogusRes = checkEnforcerFourLayerSubstance(
        mkLine(bogus, side),
        'E-ASSUME',
        r77LikeRounds,
        r77LikeKjv,
        { verdict: 'AGREE', flaggedLine: `${side} cites fleshly descent.` },
      );
      assert.equal(bogusRes.ok, false, `${side} WL-B5b "[L2] ${bogus}" MUST STAY HELD`);
    }
  }
});

test('OLC-2 (WALL-17904 a): panel_cure_audit.ts handles UNPROVEN standing and symmetric Defender/Challenger keystones (D<n>/C<n>/CK)', () => {
  // 1. applyCureReplyEdits syncs CORRECTED STANDING with UNPROVEN in both directions on both sides
  const rawJudgment = [
    'DEFENSE STANDING: SELF-SUPPORTED',
    'CHALLENGE STANDING: UNPROVEN',
  ].join('\n');
  const cureReply = [
    'CORRECTED STANDING: DEFENDER UNPROVEN',
    'CORRECTED STANDING: CHALLENGER SELF-SUPPORTED',
  ].join('\n');
  const edited = applyCureReplyEdits(rawJudgment, cureReply, [
    { rule: 'K-G7', link: 'DEFENSE STANDING' },
    { rule: 'K-G7', link: 'CHALLENGE STANDING' },
  ]);
  assert.equal(edited.applied_count, 2);
  assert.equal(edited.text.includes('DEFENSE STANDING: UNPROVEN'), true);
  assert.equal(edited.text.includes('CHALLENGE STANDING: SELF-SUPPORTED'), true);

  // 2. isAdverseJudgeRewriteLine: symmetric D<n>/C<n>/CK broken/conceded keystones + UNPROVEN standings
  for (const adv of [
    'KEYSTONE: D6 -- BROKEN',
    'KEYSTONE: C5 -- BROKEN',
    'KEYSTONE: CK -- CONCEDED',
    'CHALLENGER KEYSTONE: CK -- BROKEN',
    'KEYSTONE: C2 -- CHALLENGER LINK BROKEN',
    'DEFENSE STANDING: UNPROVEN',
    'CHALLENGE STANDING: UNPROVEN',
  ]) {
    assert.equal(isAdverseJudgeRewriteLine(adv), true, `Expected adverse rewrite line: ${adv}`);
    assert.equal(isSubstantiveJudgeRewriteLine(adv), true, `Expected substantive rewrite line: ${adv}`);
  }

  // 3. isSubstantiveJudgeRewriteLine: symmetric D<n>/C<n>/CK STANDS/HOLDS
  for (const sub of [
    'KEYSTONE: D6 -- STANDS',
    'KEYSTONE: C5 -- STANDS',
    'KEYSTONE: CK -- STANDS',
    'CHALLENGER KEYSTONE: CK -- STANDS',
  ]) {
    assert.equal(isAdverseJudgeRewriteLine(sub), false, `Expected non-adverse STANDS line: ${sub}`);
    assert.equal(isSubstantiveJudgeRewriteLine(sub), true, `Expected substantive rewrite line: ${sub}`);
  }
});

test('OLC-3 (WALL-17904 b): renderLedgerMarkdown emits Defender & Challenger keystone link names and stays 100% compatible with ks586, rcLines386, score_panel, and cure_audit readers', () => {
  const makeLedger = (defKsStatus: 'STANDS' | 'CONCEDED', chalKsStatus: 'STANDS' | 'CONCEDED'): VerdictLedger => ({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D6', side: 'DEFENDER', status: defKsStatus, is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'CK', side: 'CHALLENGER', status: chalKsStatus, is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
  });

  // Case A: Defender D6 NOT CHALLENGED (unpressed, not broken), Challenger CK BROKEN (conceded)
  const ledA = makeLedger('STANDS', 'CONCEDED');
  const derA = deriveSeatOutcome(ledA);
  const mdA = renderLedgerMarkdown('sol', ledA, derA);
  assert.equal(mdA.includes('\nKEYSTONE: D6 -- NOT CHALLENGED\n'), true, `Expected Defender keystone link name; got:\n${mdA.slice(0, 300)}`);
  assert.equal(mdA.includes('\nCHALLENGER KEYSTONE: CK -- BROKEN\n'), true, `Expected Challenger keystone link name; got:\n${mdA.slice(0, 300)}`);

  const rcA = rcLines386(mdA);
  assert.equal(rcA.key?.raw, 'KEYSTONE: D6 -- NOT CHALLENGED', 'rcLines386 must capture Defender KEYSTONE line without Challenger clobbering it');
  assert.equal(ks586(rcA.key?.raw), 'STANDS', 'ks586 must normalize NOT CHALLENGED to STANDS');
  assert.equal(isSubstantiveJudgeRewriteLine('KEYSTONE: D6 -- STANDS'), true);
  assert.equal(isAdverseJudgeRewriteLine('CHALLENGER KEYSTONE: CK -- BROKEN'), true);

  const scoreA = runScorePanel({
    run_token: 'ODV1-olc3-a',
    expected_panel_size: 3,
    judgments: ['sol', 'spark', 'chatgpt'].map(seat => ({
      seat,
      framework_verdict: derA.verdict_tag,
      defense_standing: derA.defense_standing,
      challenge_standing: derA.challenge_standing,
      conceded_links: derA.conceded_links,
      challenger_conceded_links: derA.challenger_conceded_links,
      engine_result_word: derA.result_word,
      raw_text: renderLedgerMarkdown(seat, ledA, derA),
    })),
  });
  assert.equal(scoreA.outcome, 'DEFENDER PREVAILS');
  assert.equal(scoreA.panel_verdict, 'HELD');

  // Case B: Defender D6 BROKEN (conceded), Challenger CK NOT CHALLENGED (unpressed, not broken)
  const ledB = makeLedger('CONCEDED', 'STANDS');
  const derB = deriveSeatOutcome(ledB);
  const mdB = renderLedgerMarkdown('sol', ledB, derB);
  assert.equal(mdB.includes('\nKEYSTONE: D6 -- BROKEN\n'), true);
  assert.equal(mdB.includes('\nCHALLENGER KEYSTONE: CK -- NOT CHALLENGED\n'), true);

  const rcB = rcLines386(mdB);
  assert.equal(rcB.key?.raw, 'KEYSTONE: D6 -- BROKEN');
  assert.equal(ks586(rcB.key?.raw), 'BROKEN');

  const scoreB = runScorePanel({
    run_token: 'ODV1-olc3-b',
    expected_panel_size: 3,
    judgments: ['sol', 'spark', 'chatgpt'].map(seat => ({
      seat,
      framework_verdict: derB.verdict_tag,
      defense_standing: derB.defense_standing,
      challenge_standing: derB.challenge_standing,
      conceded_links: derB.conceded_links,
      challenger_conceded_links: derB.challenger_conceded_links,
      engine_result_word: derB.result_word,
      raw_text: renderLedgerMarkdown(seat, ledB, derB),
    })),
  });
  assert.equal(scoreB.outcome, 'CHALLENGER PREVAILS');
  assert.equal(scoreB.panel_verdict, 'BROKEN');
});

test('OLC-4 (WALL-17902 #5 / 17907 #3): stageScorePanel review_notes ASK 517 standing rule check applies symmetrically to Challenger and Defender', () => {
  const makeCp = (judgePatch: Partial<JudgeSeatOutcome>): DebateCheckpoint =>
    ({
      run_token: 'ODV1-olc4',
      request: { topic: 'Test topic' },
      rounds: {},
      panel_judgments: [
        {
          seat: 'sol',
          role: 'panel',
          api_model: 'gpt-6.2-sol',
          framework_verdict: 'HELD',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'SELF-SUPPORTED',
          conceded_links: 0,
          challenger_conceded_links: 0,
          engine_result_word: 'DEFENDER WINS',
          raw_text: 'DERIVED SUMMARY\nVERDICT: HELD\nRESULT: DEFENDER WINS\nKEYSTONE: D1 -- STANDS',
          derived_outcome: { verdict_tag: 'HELD' } as never,
          removed: false,
          ...judgePatch,
        } as JudgeSeatOutcome,
      ],
      alt1_judgments: [],
      alt2_judgments: [],
      alt3_judgments: [],
      enforcer_log: [],
      call_costs: [],
    }) as unknown as DebateCheckpoint;

  const hasAsk517Note = (cp: DebateCheckpoint) =>
    (cp.enforcer_state?.review_notes || []).some(n => n.startsWith('ASK 517 standing rule check:'));

  // 1. Both 0 conceded with SELF-SUPPORTED / UNPROVEN -> NO ASK 517 mismatch note
  const cleanSelf = stageScorePanel(makeCp({ defense_standing: 'SELF-SUPPORTED', challenge_standing: 'UNPROVEN' }));
  assert.equal(hasAsk517Note(cleanSelf), false, '0 conceded + SELF-SUPPORTED/UNPROVEN must NOT emit ASK 517 mismatch note');

  // 2. Defender 0 conceded with PROP-DEPENDENT -> emits ASK 517 mismatch note
  const defMismatch = stageScorePanel(makeCp({ conceded_links: 0, defense_standing: 'PROP-DEPENDENT', challenge_standing: 'SELF-SUPPORTED' }));
  assert.equal(hasAsk517Note(defMismatch), true, 'Defender 0 conceded + PROP-DEPENDENT must emit ASK 517 note');

  // 3. Challenger 0 conceded with PROP-DEPENDENT -> MUST ALSO emit ASK 517 mismatch note (parity!)
  const chalMismatch = stageScorePanel(makeCp({ conceded_links: 0, defense_standing: 'SELF-SUPPORTED', challenger_conceded_links: 0, challenge_standing: 'PROP-DEPENDENT' }));
  assert.equal(hasAsk517Note(chalMismatch), true, 'Challenger 0 conceded + PROP-DEPENDENT must emit ASK 517 note (WALL-17902 #5 / 17907 #3)');
});

test('OLC-5 (#6188 Defect 1): CHALLENGER KEYSTONE symmetry across scanPkgLayFourLayerProof, eLayGateCure2024, isHardEvictingGateItem, classifySendBackEvictionTier, and isHardEvictingCureRule (K-LYR)', () => {
  // 1. scanPkgLayFourLayerProof audits Defender KEYSTONE and Challenger CHALLENGER KEYSTONE symmetrically
  const scanOut = scanPkgLayFourLayerProof(
    [
      'D1 vs C1 -- UNDERDETERMINED',
      'KEYSTONE: D6 -- STANDS',
      'CHALLENGER KEYSTONE: C6 -- STANDS',
      'CHALLENGER KEYSTONE: CK -- BROKEN',
      'RESULT: HELD',
    ].join('\n'),
  );
  const ksFindings = scanOut.filter(it => it.kind === 'KEYSTONE');
  assert.deepEqual(
    ksFindings.map(it => ({ link: it.link, adv: Boolean(it.adv) })),
    [
      { link: 'D6', adv: false },
      { link: 'C6', adv: false },
      { link: 'CK', adv: true },
    ],
    'scanPkgLayFourLayerProof must audit D6, C6, and CK symmetrically with exact adv flags',
  );

  // 2. isHardEvictingGateItem: BROKEN -> HARD (true), STANDS (even mentioning BROKEN charge) -> SOFT (false)
  for (const hardLine of [
    'KEYSTONE: D6 -- BROKEN',
    'CHALLENGER KEYSTONE: C6 -- BROKEN',
    'CHALLENGER KEYSTONE: CK -- BROKEN',
  ]) {
    assert.equal(
      isHardEvictingGateItem({ src: 'E-LAY', kind: 'LAYERS', lines: [hardLine], lay: { kind: 'KEYSTONE' } }),
      true,
      `Gate HARD expected for ${hardLine}`,
    );
    assert.equal(
      classifySendBackEvictionTier({ rule: 'E-LAY', kind: 'LAYERS', line: hardLine, lay: { kind: 'KEYSTONE' } }),
      'HARD',
      `Send-Back HARD expected for ${hardLine}`,
    );
    assert.equal(
      isHardEvictingCureRule({ rule: 'K-LYR', line: hardLine, why: 'missing layers' }),
      true,
      `K-LYR HARD expected for ${hardLine}`,
    );
  }

  for (const softLine of [
    'KEYSTONE: D6 -- STANDS',
    'CHALLENGER KEYSTONE: C6 -- STANDS',
    'CHALLENGER KEYSTONE: CK -- STANDS',
    'KEYSTONE: D6 -- STANDS, the BROKEN charge fails',
    'CHALLENGER KEYSTONE: C6 -- STANDS, the BROKEN charge fails',
    'CHALLENGER KEYSTONE: CK -- STANDS, the BROKEN charge fails',
  ]) {
    assert.equal(
      isHardEvictingGateItem({ src: 'E-LAY', kind: 'LAYERS', lines: [softLine], lay: { kind: 'KEYSTONE' } }),
      false,
      `Gate SOFT expected for ${softLine}`,
    );
    assert.equal(
      classifySendBackEvictionTier({ rule: 'E-LAY', kind: 'LAYERS', line: softLine, lay: { kind: 'KEYSTONE' } }),
      'SOFT',
      `Send-Back SOFT expected for ${softLine}`,
    );
    assert.equal(
      isHardEvictingCureRule({ rule: 'K-LYR', line: softLine, why: 'missing layers' }),
      false,
      `K-LYR non-evicting expected for ${softLine}`,
    );
  }

  // 3. eLayGateCure2024 infers KEYSTONE kind for CHALLENGER KEYSTONE (forbids RETRACTED) and grades STANDS vs BROKEN symmetrically
  for (const ksLine of ['KEYSTONE: D6 -- BROKEN', 'CHALLENGER KEYSTONE: C6 -- BROKEN', 'CHALLENGER KEYSTONE: CK -- BROKEN']) {
    const retractRes = eLayGateCure2024(
      { gid: 'G1', lines: [ksLine] },
      { ans: 'CHANGE', to: 'RETRACTED', why: '' },
    );
    assert.equal(retractRes.cured, false, `RETRACTED must be forbidden on ${ksLine}`);
    assert.equal(retractRes.why.includes('on KEYSTONE'), true, `Must infer KEYSTONE kind for ${ksLine}; got: ${retractRes.why}`);
  }

  const rom13 = TS76.kjvMap.get('romans 1:3') || 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
  const acts230 = TS76.kjvMap.get('acts 2:30') || 'of the fruit of his loins, according to the flesh';
  const kjvMini = new Map<string, string>([
    ['romans 1:3', rom13],
    ['acts 2:30', acts230],
  ]);
  for (const [ksLine, colLabel] of [
    ['KEYSTONE: D6 -- STANDS, the BROKEN charge fails', 'D6 vs C1'],
    ['CHALLENGER KEYSTONE: C6 -- STANDS, the BROKEN charge fails', 'D1 vs C6'],
    ['CHALLENGER KEYSTONE: CK -- STANDS, the BROKEN charge fails', 'D1 vs C1'],
  ] as const) {
    const cureRes = eLayGateCure2024(
      { gid: 'G2', lines: [ksLine] },
      {
        ans: 'CHANGE',
        to: `${ksLine} (${colLabel}) [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] The keystone stands directly on Romans 1:3 and Acts 2:30.`,
        why: '',
      },
      { kjvMap: kjvMini },
    );
    assert.equal(cureRes.cured, true, `eLayGateCure2024 must cure non-adverse ${ksLine}; got: ${cureRes.why}`);
  }

  // 4. Ruling 127 & Wave BA E-LAY KEYSTONE guards apply symmetrically to CHALLENGER KEYSTONE
  for (const ksLine of ['KEYSTONE: D6 -- BROKEN', 'CHALLENGER KEYSTONE: C6 -- BROKEN', 'CHALLENGER KEYSTONE: CK -- BROKEN']) {
    assert.equal(isElayResultOrKeystoneCandidate('E-LAY', ksLine), true, `E-LAY candidate expected for ${ksLine}`);
    assert.equal(isBlockedElayRegradeRight('E-LAY', ksLine, 'STANDS'), true, `Opposite-grade regrade blocked for ${ksLine}`);
    assert.equal(isBlockedElayRegradeRight('E-LAY', ksLine, 'BROKEN'), false, `Same-grade RIGHT not treated as regrade for ${ksLine}`);
    assert.equal(isZeroDeltaSameGradeElayDisagree('E-LAY', ksLine, 'BROKEN'), true, `Zero-delta same-grade suppressed for ${ksLine}`);
    assert.equal(isZeroDeltaSameGradeElayDisagree('E-LAY', ksLine, 'STANDS'), false, `Different-grade not zero-delta for ${ksLine}`);
  }
});
