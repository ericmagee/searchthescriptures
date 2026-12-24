import assert from 'node:assert/strict';
import test from 'node:test';

import { eLayGateCure2024, isHardEvictingGateItem } from '../core/gate.ts';
import { scanPkgLayFourLayerProof } from '../core/panel_cure_audit.ts';
import {
  buildRuling176SeatTrail,
  extractJudgeEnforcerItems,
  runPanelPayloadsForSeat,
  runRereadAndGate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { STAND } from '../core/rl.ts';
import { classifySendBackEvictionTier } from '../core/sendback.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import type { JudgeSeatOutcome } from '../orchestrator/types.ts';

function mkEmptyOutcome(overrides: Partial<JudgeSeatOutcome> = {}): JudgeSeatOutcome {
  return {
    seat: 'sol',
    fam: 'openai',
    api_model: 'openai/gpt-6.1-sol',
    role: 'panel',
    raw_text: 'No standing lines written here.',
    verdict_tag: 'HELD',
    framework_verdict: 'HELD',
    defense_standing: '',
    challenge_standing: '',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: true,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    ...overrides,
  } as JudgeSeatOutcome;
}

test('WALL-17881 #3(a): syncOutcomeScalarsFromText (via runRereadAndGate) and runPanelPayloadsForSeat leave missing standings empty (never SELF-SUPPORTED/PROP-DEPENDENT) and printers emit NOT STORED symmetrically', () => {
  const empty = mkEmptyOutcome();

  const rereaded = runRereadAndGate(
    empty,
    [],
    '',
    '',
    [],
    'ODV1-P123',
    'panel',
    { rounds: { CR1: 'Defender R1', DR1: 'Challenger R1' } },
  );
  assert.equal(rereaded.outcome.defense_standing, '', 'syncOutcomeScalarsFromText must not default empty defense_standing to SELF-SUPPORTED');
  assert.equal(rereaded.outcome.challenge_standing, '', 'syncOutcomeScalarsFromText must not default empty challenge_standing to PROP-DEPENDENT');

  const audited = runPanelPayloadsForSeat(
    empty,
    { CR1: 'Defender R1', DR1: 'Challenger R1' },
    { kjvMap: new Map() },
  );
  assert.equal(audited.outcome.defense_standing, '', 'runPanelPayloads must not default empty defense_standing to SELF-SUPPORTED');
  assert.equal(audited.outcome.challenge_standing, '', 'runPanelPayloads must not default empty challenge_standing to PROP-DEPENDENT');

  // Printers emit NOT STORED symmetrically on both sides when empty
  const trail = buildRuling176SeatTrail(audited.outcome, []);
  assert.ok(trail.includes('DEF NOT STORED(0)/CHAL NOT STORED(0)'), `Expected symmetric NOT STORED in trail: ${trail}`);

  const enfItems = extractJudgeEnforcerItems([
    {
      ...audited.outcome,
      raw_text: 'DEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: SELF-SUPPORTED',
      defense_standing: '',
      challenge_standing: '',
    },
  ]);
  const dss = enfItems.find(it => it.rule === 'E-DSS');
  assert.ok(dss, 'E-DSS item should be emitted when raw_text has dual SELF-SUPPORTED');
  assert.equal(dss?.grade, 'DEFENSE NOT STORED / CHALLENGE NOT STORED');

  const scored = runScorePanel({
    judgments: [
      {
        ...audited.outcome,
        raw_text: 'DEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: SELF-SUPPORTED',
        defense_standing: '',
        challenge_standing: '',
      },
    ],
  });
  const r176Flag = scored.consistency_flags.find(f => f.issue.includes('RULING-176'));
  assert.ok(r176Flag, 'Expected RULING-176 flag');
  assert.ok(
    r176Flag!.issue.includes('DEFENSE NOT STORED / CHALLENGE NOT STORED'),
    `Expected symmetric NOT STORED in score_panel flag: ${r176Flag!.issue}`,
  );
});

test('WALL-17881 #3(b): panel_pipeline standing sync reads all 4 words from core/rl.ts STAND (preserving UNPROVEN on both sides and never fabricating PROP-DEPENDENT)', () => {
  assert.ok(new RegExp(`^(${STAND})$`).test('UNPROVEN'), 'core/rl.ts STAND must include UNPROVEN');
  assert.ok(new RegExp(`^(${STAND})$`).test('SELF-SUPPORTED'));
  assert.ok(new RegExp(`^(${STAND})$`).test('PROP-DEPENDENT'));
  assert.ok(new RegExp(`^(${STAND})$`).test('COLLAPSED'));

  // Case 1: sheet with CLAUSE + CHALLENGE STANDING: UNPROVEN -> RESULT trailer keeps UNPROVEN (never flips to PROP-DEPENDENT)
  const rawWithUnprovenChal = [
    'D1 vs C1 -- UNDERDETERMINED -- [L1] Romans 1:3 "seed of David" | [L2] none | [L3] Acts 2:30 "fruit of his loins" | [L4] Remains open.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=2 c=0',
    'CHALLENGE STANDING: UNPROVEN -- L=2 c=0',
    'KEYSTONE: D2 -- STANDS',
    'CLAUSE: BROKEN-1 -- n=2 w=0 k=1',
    'RESULT: BROKEN -- Rule: BROKEN-1, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING PROP-DEPENDENT.',
  ].join('\n');

  const out1 = syncPostSendBackJudgmentLines(rawWithUnprovenChal, {
    syncStandingAndResult: true,
    movedLinks: ['D1'],
  });
  assert.ok(
    out1.text.includes('CHALLENGE STANDING UNPROVEN'),
    `RESULT trailer must preserve CHALLENGE STANDING UNPROVEN, got:\n${out1.text}`,
  );
  assert.equal(
    out1.text.includes('CHALLENGE STANDING PROP-DEPENDENT'),
    false,
    `RESULT trailer must NOT rewrite UNPROVEN into PROP-DEPENDENT, got:\n${out1.text}`,
  );

  // Case 2: sheet with CLAUSE + DEFENSE STANDING: UNPROVEN + CHALLENGE STANDING: UNPROVEN -> both stay UNPROVEN
  const rawBothUnproven = [
    'D1 vs C1 -- UNDERDETERMINED -- [L1] Romans 1:3 "seed of David" | [L2] none | [L3] Acts 2:30 "fruit of his loins" | [L4] Remains open.',
    'DEFENSE STANDING: UNPROVEN -- L=2 c=0',
    'CHALLENGE STANDING: UNPROVEN -- L=2 c=0',
    'KEYSTONE: D2 -- STANDS',
    'CLAUSE: BROKEN-1 -- n=2 w=0 k=1',
    'RESULT: BROKEN -- Rule: BROKEN-1, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING PROP-DEPENDENT.',
  ].join('\n');

  const out2 = syncPostSendBackJudgmentLines(rawBothUnproven, {
    syncStandingAndResult: true,
    movedLinks: ['D1'],
  });
  assert.ok(
    out2.text.includes('DEFENSE STANDING UNPROVEN, CHALLENGE STANDING UNPROVEN'),
    `RESULT trailer must preserve UNPROVEN on BOTH sides, got:\n${out2.text}`,
  );

  // Case 3: sheet with CLAUSE + missing CHALLENGE STANDING line -> must NOT fabricate CHALLENGE STANDING PROP-DEPENDENT
  const rawMissingChalStand = [
    'D1 vs C1 -- UNDERDETERMINED -- [L1] Romans 1:3 "seed of David" | [L2] none | [L3] Acts 2:30 "fruit of his loins" | [L4] Remains open.',
    'DEFENSE STANDING: SELF-SUPPORTED -- L=2 c=0',
    'KEYSTONE: D2 -- STANDS',
    'CLAUSE: BROKEN-1 -- n=2 w=0 k=1',
    'RESULT: BROKEN -- Rule: BROKEN-1, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING UNPROVEN.',
  ].join('\n');

  const out3 = syncPostSendBackJudgmentLines(rawMissingChalStand, {
    syncStandingAndResult: true,
    movedLinks: ['D1'],
  });
  assert.equal(
    out3.text.includes('CHALLENGE STANDING PROP-DEPENDENT'),
    false,
    `Missing CHALLENGE STANDING must never fabricate PROP-DEPENDENT, got:\n${out3.text}`,
  );
});

test('WALL-17884 #2 + WALL-17887 #4: K-LYR auditor, Gate cure, HARD eviction, and Send-Back tier handle D<n>, C<n>, and CK symmetrically and keep STANDS SOFT', () => {
  const kjvMap = new Map<string, string>([
    ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
    ['acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
  ]);

  // 1. scanPkgLayFourLayerProof (`core/panel_cure_audit.ts` part 5) catches missing layers symmetrically on D6, C6, and CK
  for (const keyId of ['D6', 'C6', 'CK'] as const) {
    const colLine = keyId === 'C6' ? 'D1 vs C6 -- CHALLENGER LINK BROKEN' : 'D6 vs C1 -- DEFENDER LINK BROKEN';
    const rawBroken = `${colLine}\nKEYSTONE: ${keyId} -- BROKEN -- No layers shown.`;
    const hitsBroken = scanPkgLayFourLayerProof(rawBroken, kjvMap);
    const kHitBroken = hitsBroken.find(h => h.kind === 'KEYSTONE' && h.link === keyId);
    assert.ok(kHitBroken, `scanPkgLayFourLayerProof must audit adverse KEYSTONE: ${keyId} -- BROKEN`);
    assert.equal(kHitBroken?.adv, true, `KEYSTONE: ${keyId} -- BROKEN must be adv=true`);

    const rawStands = `${colLine}\nKEYSTONE: ${keyId} -- STANDS -- No layers shown.`;
    const hitsStands = scanPkgLayFourLayerProof(rawStands, kjvMap);
    const kHitStands = hitsStands.find(h => h.kind === 'KEYSTONE' && h.link === keyId);
    assert.ok(kHitStands, `scanPkgLayFourLayerProof must audit non-adverse KEYSTONE: ${keyId} -- STANDS`);
    assert.equal(kHitStands?.adv, false, `KEYSTONE: ${keyId} -- STANDS must be adv=false`);
  }

  // 2. eLayGateCure2024 (`core/gate.ts:2780-2795`) validates collision labels and adverse status symmetrically on D6, C6, and CK
  const fourLayerSuffix =
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" ' +
    '| [L2] G4690 sperma (seed, offspring) | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" ' +
    '| [L4] Because Romans 1:3 and Acts 2:30 join Davidic seed and loins, the keystone fails.';

  for (const [keyId, goodCol, badCol] of [
    ['D6', 'D6 vs C2', 'D1 vs C2'],
    ['C6', 'D2 vs C6', 'D2 vs C1'],
    ['CK', 'D6 vs C6', 'no collision label'],
  ] as const) {
    const passCure = eLayGateCure2024(
      { lay: { kind: 'KEYSTONE', link: keyId, nocol: false } },
      {
        ans: 'CHANGE',
        to: `KEYSTONE: ${keyId} -- BROKEN -- ${goodCol} -- ${fourLayerSuffix}`,
        why: '',
      } as never,
      { kjvMap },
    );
    assert.equal(passCure.cured, true, `eLayGateCure2024 must cure ${keyId} BROKEN with matching ${goodCol} + 4 layers: ${passCure.why}`);

    const failCol = eLayGateCure2024(
      { lay: { kind: 'KEYSTONE', link: keyId, nocol: false } },
      {
        ans: 'CHANGE',
        to: `KEYSTONE: ${keyId} -- BROKEN -- ${badCol} -- ${fourLayerSuffix}`,
        why: '',
      } as never,
      { kjvMap },
    );
    assert.equal(failCol.cured, false, `eLayGateCure2024 must reject ${keyId} BROKEN with non-matching collision "${badCol}"`);
  }

  // 3. WALL-17887 #4: isHardEvictingGateItem (`core/gate.ts:1757`) and classifySendBackEvictionTier (`core/sendback.ts:1169`)
  //    must treat D6, C6, and CK identically AND treat STANDS right after the keystone name as SOFT even if prose mentions BROKEN!
  for (const keyId of ['D6', 'C6', 'CK'] as const) {
    for (const advWord of ['BROKEN', 'WITHDRAWN', 'CONCEDED'] as const) {
      const advLine = `KEYSTONE: ${keyId} -- ${advWord}`;
      assert.equal(
        isHardEvictingGateItem({ src: 'E-LAY', kind: 'LAYERS', lines: [advLine], lay: { kind: 'KEYSTONE' } }),
        true,
        `Gate HARD check must be true for "${advLine}"`,
      );
      assert.equal(
        classifySendBackEvictionTier({ rule: 'E-LAY', kind: 'LAYERS', line: advLine, lay: { kind: 'KEYSTONE' } }),
        'HARD',
        `Send-back tier must be HARD for "${advLine}"`,
      );
    }

    const standsMentioningBroken = `KEYSTONE: ${keyId} -- STANDS, the BROKEN charge fails`;
    assert.equal(
      isHardEvictingGateItem({ src: 'E-LAY', kind: 'LAYERS', lines: [standsMentioningBroken], lay: { kind: 'KEYSTONE' } }),
      false,
      `Gate HARD check must be SOFT (false) for "${standsMentioningBroken}"`,
    );
    assert.equal(
      classifySendBackEvictionTier({ rule: 'E-LAY', kind: 'LAYERS', line: standsMentioningBroken, lay: { kind: 'KEYSTONE' } }),
      'SOFT',
      `Send-back tier must be SOFT for "${standsMentioningBroken}"`,
    );
  }
});
