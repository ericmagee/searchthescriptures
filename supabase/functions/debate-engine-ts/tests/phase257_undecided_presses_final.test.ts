/**
 * Phase 257: Undecided Presses, Final Text (WALL-20020 B-C, WALL-20021 A-B,
 * WALL-19998 Text 7, WALL-20030 B, WALL-20041 B 1-4).
 *
 * Verifies all 4 WALL-20041 B build checks:
 *  1. Every old sentence is found and replaced in every place named; swapExact throws if missing.
 *  2. Switch OFF -> every prompt surface is byte-for-byte identical to live 5f1322e87.
 *  3. Refuses to run when paired with WEIGH FIRST (`JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED`),
 *     the new signed words (`JUDGES_NEW_SIGNED_WORDS_ENABLED`), or the break rule
 *     (`BREAK_RULE_SIGNED_WORDS_ENABLED`), including `panel_prompts.ts:1178` pair test.
 *  4. Code C (1 six-word quote in place of 2; barred L4 split by grade; Oversight scope;
 *     Text 10 ONE targeted return for Judge and Central Enforcer without changing any grade).
 */
import test from 'node:test';
import assert from 'node:assert/strict';

import {
  applyUndecidedToTempLayerPrompt,
  findUndecidedPressesEnforcerReturns,
  findUndecidedPressesJudgeDefects,
  formatText10CaseA,
  formatText10CaseB,
  getEffectiveIntakePosturePart2,
  getEffectiveIntakePosturePrompt,
  isLinkBreakingOversightOverride,
  mergeCentralEnforcerUndecidedReturn,
  swapExact,
  TEXT_1_NEW,
  TEXT_1_OLD,
  TEXT_2_NEW,
  TEXT_2_OLD,
  TEXT_3_PANEL_NEW,
  TEXT_3_PANEL_OLD,
  TEXT_3_RECON_NEW,
  TEXT_3_RECON_OLD,
  TEXT_4_NEW,
  TEXT_4_OLD,
  TEXT_5A_INTAKE_NEW,
  TEXT_5A_INTAKE_OLD,
  TEXT_5A_PANEL_NEW,
  TEXT_5A_PANEL_OLD,
  TEXT_5B_NEW,
  TEXT_5B_OLD,
  TEXT_5C_NEW,
  TEXT_5C_OLD,
  TEXT_6A_NEW,
  TEXT_6A_OLD,
  TEXT_6B_1_NEW,
  TEXT_6B_1_OLD,
  TEXT_6B_2_NEW,
  TEXT_6B_2_OLD,
  TEXT_6C_NEW,
  TEXT_6C_OLD,
  TEXT_6D_NEW,
  TEXT_6D_OLD,
  TEXT_7_INSERT,
  TEXT_8_ENFORCER_OLD,
  TEXT_8_JUDGE_OLD,
  TEXT_11_NEW,
  TEXT_11_OLD,
  TEXT_12B_NEW,
  TEXT_12B_OLD,
  TEXT_12C_NEW_PREFIX,
  undecidedPressesFinalEnabled,
} from '../core/undecided_presses.ts';
import { breakRuleSignedWordsEnabled } from '../core/break_rule.ts';
import {
  BARRED_L4_PHRASES_TEXT,
  checkSubstantiveL4Inference,
  getEffectiveBarredL4PhrasesText,
  scanPkgLayFourLayerProof,
} from '../core/panel_cure_audit.ts';
import {
  checkEnforcerFourLayerSubstance,
  judgesWeighFirstOverrideEnabled,
} from '../core/panel_pipeline.ts';
import { getEffectiveReconShownWords, RECON_SHOWN_WORDS } from '../core/recon_shown.ts';
import { undOk } from '../core/sendback.ts';
import { validateJudgeLedger, type CanonicalChecklist, type VerdictLedger } from '../core/verdict_ledger.ts';
import {
  POSTURE_PART2 as INTAKE_POSTURE_PART2,
  POSTURE_PROMPT as INTAKE_POSTURE_PROMPT,
} from '../prompts/intake_prompts.ts';
import {
  buildCentralEnforcerMessages,
  buildEnforcerSystemPrefix,
  buildNeutralPanelJudgeMessages,
  buildPanelPosturePrompt,
  buildVerdictLedgerJudgeMessages,
  buildWaveBjLedgerRules1To4Lines,
  getEffectiveWaveBjL4FootingRule,
  getPhase2CommitmentsText,
  getPhase2EnforcerJagrText,
  getWaveBjL4FootingAndExclusionRule,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  PANEL_POSTURE_PROMPT,
  POSTURE_PART2,
} from '../prompts/panel_prompts.ts';
import {
  buildMechanicalFormatRetryPrompt,
  buildTempLayerStatementPrompt,
  detectErgoApproveBothReadingsBoilerplate,
  runErgoOversightGate,
} from '../orchestrator/stages_panel.ts';
import {
  leftOutLayersConsequenceEnabled,
  readersLayersRuleEnabled,
} from '../core/readers_layers_rule.ts';
import { putBuildsToWork, WORKING_BUILDS } from '../../../../vercel-dashboard/lib/working_builds.ts';

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: '[CR1]\nDECLARED CHAIN:\nD1: Romans 1:3 "made of the seed of David according to the flesh."\nD2: Matthew 1:16 "Joseph the husband of Mary, of whom was born Jesus."',
  DR1: '[DR1]\nDECLARED CHAIN:\nC1: Matthew 1:20 "that which is conceived in her is of the Holy Ghost."',
  CR2: '[CR2]\nPRESSED WITH: Matthew 1:20',
  DR2: '[DR2]\nPRESSED WITH: Matthew 1:20 "that which is conceived in her is of the Holy Ghost."',
  CR3: '[CR3]\nANSWER TO Matthew 1:20: Matthew 1:20 explains conception by the Holy Ghost without negating legal fatherhood.',
  DR3: '[DR3]\nANSWER TO Romans 1:3: Romans 1:3 speaks of Davidic descent through Mary and not through Joseph.',
  CR4: '[CR4]\nClosing statement of defender.',
  DR4: '[DR4]\nClosing statement of challenger.',
};

const SAMPLE_CHECKLIST: CanonicalChecklist = {
  defender_links: [
    { id: 'D1', text: 'seed of David according to the flesh', is_keystone: false },
    { id: 'D2', text: 'Joseph the husband of Mary', is_keystone: true },
  ],
  challenger_links: [
    { id: 'C1', text: 'conceived of the Holy Ghost', is_keystone: true },
  ],
  pressed_verses: [
    { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', target_link: 'D1' },
    { id: 'V2', side: 'CHALLENGER', verse: 'Romans 1:3', target_link: 'C1' },
  ],
  collisions: [
    { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20' },
    { id: 'P2', def_link: null, chal_link: 'C1', verse: 'Romans 1:3' },
  ],
};

function withEnv<T>(overrides: Record<string, string | undefined>, fn: () => T): T {
  const saved: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(overrides)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

async function withEnvAsync<T>(overrides: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const saved: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(overrides)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const OFF_ENV: Record<string, string | undefined> = {
  ...Object.fromEntries(WORKING_BUILDS.map(k => [k, undefined])),
  UNDECIDED_PRESSES_FINAL_ENABLED: undefined,
  JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: undefined,
  JUDGES_NEW_SIGNED_WORDS_ENABLED: undefined,
  BREAK_RULE_SIGNED_WORDS_ENABLED: undefined,
};

const ON_ENV: Record<string, string | undefined> = {
  ...Object.fromEntries(WORKING_BUILDS.map(k => [k, undefined])),
  UNDECIDED_PRESSES_FINAL_ENABLED: 'true',
  JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: undefined,
  JUDGES_NEW_SIGNED_WORDS_ENABLED: undefined,
  BREAK_RULE_SIGNED_WORDS_ENABLED: undefined,
};

test('UP-1 (WALL-20041 B1): every old sentence is found and replaced in every named place, and swapExact throws if missing', () => {
  assert.throws(() => swapExact('plain text', 'NOT PRESENT', 'NEW', 'test-missing'), /anchor error/);
  assert.throws(() => swapExact('dup dup', 'dup', 'NEW', 'test-dup'), /anchor error/);

  withEnv(ON_ENV, () => {
    assert.equal(undecidedPressesFinalEnabled(), true);

    // Texts 1, 2, 3, 5a (panel_prompts POSTURE_PART2 & JUDGE_ENFORCER_JAGR)
    const p2 = getPhase2CommitmentsText(false, false, false);
    const jagr = getPhase2EnforcerJagrText(false, false, false);
    const panelPosture = buildPanelPosturePrompt(false, false, false, false);
    for (const txt of [p2, jagr, panelPosture]) {
      assert.ok(!txt.includes(TEXT_1_OLD) && txt.includes(TEXT_1_NEW), 'Text 1 replaced');
      assert.ok(!txt.includes(TEXT_2_OLD) && txt.includes(TEXT_2_NEW), 'Text 2 replaced');
      assert.ok(!txt.includes(TEXT_3_PANEL_OLD) && txt.includes(TEXT_3_PANEL_NEW), 'Text 3 replaced');
      assert.ok(!txt.includes(TEXT_5A_PANEL_OLD) && txt.includes(TEXT_5A_PANEL_NEW), 'Text 5a panel replaced');
    }

    // Texts 1, 2, 5a Form 2 (WALL-20021 A: intake_prompts POSTURE_PART2 & POSTURE_PROMPT)
    for (const txt of [getEffectiveIntakePosturePart2(), getEffectiveIntakePosturePrompt()]) {
      assert.ok(!txt.includes(TEXT_1_OLD) && txt.includes(TEXT_1_NEW), 'Text 1 intake replaced');
      assert.ok(!txt.includes(TEXT_2_OLD) && txt.includes(TEXT_2_NEW), 'Text 2 intake replaced');
      assert.ok(!txt.includes(TEXT_5A_INTAKE_OLD) && txt.includes(TEXT_5A_INTAKE_NEW), 'Text 5a intake replaced');
    }

    // Text 3 in recon_shown.ts
    const recon = getEffectiveReconShownWords();
    assert.ok(!recon.includes(TEXT_3_RECON_OLD) && recon.includes(TEXT_3_RECON_NEW), 'Text 3 recon replaced');

    // Texts 3, 5b, 5c in PANEL_JUDGE_SYS_BASE
    const judgeLegacySys = buildNeutralPanelJudgeMessages({ rounds: SAMPLE_ROUNDS })[0].content;
    assert.ok(!judgeLegacySys.includes(TEXT_3_PANEL_OLD) && judgeLegacySys.includes(TEXT_3_PANEL_NEW), 'Text 3 sys');
    assert.ok(!judgeLegacySys.includes(TEXT_5B_OLD) && judgeLegacySys.includes(TEXT_5B_NEW), 'Text 5b sys');
    assert.ok(!judgeLegacySys.includes(TEXT_5C_OLD) && judgeLegacySys.includes(TEXT_5C_NEW), 'Text 5c sys');

    // Text 4 in shared footing rule (both base and Draft 5)
    for (const d5 of [undefined, 'true']) {
      withEnv({ COMMIT12_GROUND_A_DRAFT5_ENABLED: d5 }, () => {
        const footing = getWaveBjL4FootingAndExclusionRule();
        assert.ok(!footing.includes(TEXT_4_OLD) && footing.includes(TEXT_4_NEW), `Text 4 footing d5=${String(d5)}`);
      });
    }

    // Texts 6a, 6b (both swaps), 6c, 6d in JUDGE_ENFORCER_RULES via buildEnforcerSystemPrefix
    const enfSys = buildEnforcerSystemPrefix(SAMPLE_ROUNDS);
    assert.ok(!enfSys.includes(TEXT_6A_OLD) && enfSys.includes(TEXT_6A_NEW), 'Text 6a');
    assert.ok(!enfSys.includes(TEXT_6B_1_OLD) && enfSys.includes(TEXT_6B_1_NEW), 'Text 6b-1');
    assert.ok(!enfSys.includes(TEXT_6B_2_OLD) && enfSys.includes(TEXT_6B_2_NEW), 'Text 6b-2');
    assert.ok(!enfSys.includes(TEXT_6C_OLD) && enfSys.includes(TEXT_6C_NEW), 'Text 6c');
    assert.ok(!enfSys.includes(TEXT_6D_OLD) && enfSys.includes(TEXT_6D_NEW), 'Text 6d');

    // Texts 7, 8, 9 in Judge ledger & Central Enforcer
    const judgeRules = buildWaveBjLedgerRules1To4Lines({ judgesLayersRuleEnabled: true }).join('\n');
    assert.ok(judgeRules.includes(TEXT_7_INSERT), 'Text 7 judge');
    assert.ok(!judgeRules.includes(TEXT_8_JUDGE_OLD), 'Text 8 judge old gone');

    const judgeMsgs = buildVerdictLedgerJudgeMessages(
      { rounds: SAMPLE_ROUNDS, judgesLayersRuleEnabled: true },
      SAMPLE_CHECKLIST,
    );
    assert.ok(judgeMsgs[0].content.includes('"id":"P3"') && judgeMsgs[0].content.includes('"grade":"STANDS"'), 'Text 9 judge layers');
    const judgeMsgsPlain = buildVerdictLedgerJudgeMessages(
      { rounds: SAMPLE_ROUNDS, judgesLayersRuleEnabled: false },
      SAMPLE_CHECKLIST,
    );
    assert.ok(judgeMsgsPlain[0].content.includes('"id":"P3"') && judgeMsgsPlain[0].content.includes('"grade":"STANDS"'), 'Text 9 judge plain');

    const ceMsgs = buildCentralEnforcerMessages(SAMPLE_ROUNDS, SAMPLE_CHECKLIST);
    assert.ok(ceMsgs[0].content.includes(TEXT_7_INSERT), 'Text 7 central enforcer');
    assert.ok(!ceMsgs[0].content.includes(TEXT_8_ENFORCER_OLD), 'Text 8 central enforcer old gone');
    assert.ok(ceMsgs[0].content.includes(TEXT_4_NEW), 'Text 4 central enforcer');

    // Text 11 in buildTempLayerStatementPrompt
    const tempPrompt = buildTempLayerStatementPrompt([
      { id: 'P1', kind: 'collision', link_label: 'D1', verse: 'Matthew 1:20', first_grade: 'UNDERDETERMINED' },
    ]);
    assert.ok(!tempPrompt.includes(TEXT_11_OLD) && tempPrompt.includes(TEXT_11_NEW), 'Text 11 temp layer');
    assert.ok(getEffectiveBarredL4PhrasesText().includes('and on a line that breaks a link, also'), 'Split barred L4 text');
  });
});

test('UP-2 (WALL-20041 B2): switch OFF keeps every prompt byte-for-byte identical to live 5f1322e87', () => {
  withEnv(OFF_ENV, () => {
    assert.equal(undecidedPressesFinalEnabled(), false);
    assert.equal(getPhase2CommitmentsText(false, false, false), POSTURE_PART2);
    assert.equal(getPhase2EnforcerJagrText(false, false, false), JUDGE_ENFORCER_JAGR);
    assert.equal(buildPanelPosturePrompt(false, false, false, false), PANEL_POSTURE_PROMPT);
    assert.equal(getEffectiveIntakePosturePart2(), INTAKE_POSTURE_PART2);
    assert.equal(getEffectiveIntakePosturePrompt(), INTAKE_POSTURE_PROMPT);
    assert.equal(getEffectiveReconShownWords(), RECON_SHOWN_WORDS);
    assert.equal(getEffectiveBarredL4PhrasesText(), BARRED_L4_PHRASES_TEXT);
    assert.ok(buildEnforcerSystemPrefix(SAMPLE_ROUNDS).includes(JUDGE_ENFORCER_RULES));
    assert.ok(getWaveBjL4FootingAndExclusionRule().includes(TEXT_4_OLD));
    const judgeMsgs = buildVerdictLedgerJudgeMessages({ rounds: SAMPLE_ROUNDS }, SAMPLE_CHECKLIST);
    assert.ok(!judgeMsgs[0].content.includes('"id":"P3"'));
    assert.ok(!judgeMsgs[0].content.includes(TEXT_7_INSERT));
    assert.ok(judgeMsgs[0].content.includes(TEXT_8_JUDGE_OLD));
    const ceMsgs = buildCentralEnforcerMessages(SAMPLE_ROUNDS, SAMPLE_CHECKLIST);
    assert.ok(!ceMsgs[0].content.includes(TEXT_7_INSERT));
    assert.ok(ceMsgs[0].content.includes(TEXT_8_ENFORCER_OLD));
    const tempPrompt = buildTempLayerStatementPrompt([
      { id: 'P1', kind: 'collision', link_label: 'D1', verse: 'Matthew 1:20', first_grade: 'UNDERDETERMINED' },
    ]);
    assert.ok(tempPrompt.includes(TEXT_11_OLD));
    assert.ok(!tempPrompt.includes(TEXT_11_NEW));
    // A deployed version sets it (package of Wall 20357); BUILDS_STOPPED still stops it by name.
    assert.equal(WORKING_BUILDS.includes('UNDECIDED_PRESSES_FINAL_ENABLED'), true);
  });
});

test('UP-3 (WALL-20041 B3 & WALL-20021 B): refuses to run when paired with WEIGH FIRST, new signed words, or break rule', () => {
  // Pair 1: WEIGH FIRST (including panel_prompts.ts:1178 getEffectiveWaveBjL4FootingRule)
  withEnv({
    UNDECIDED_PRESSES_FINAL_ENABLED: 'true',
    JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true',
    JUDGES_LAYERS_RULE_ENABLED: 'true',
  }, () => {
    assert.throws(() => undecidedPressesFinalEnabled(), /JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED/);
    assert.throws(() => judgesWeighFirstOverrideEnabled(), /UNDECIDED_PRESSES_FINAL_ENABLED/);
    assert.throws(() => getEffectiveWaveBjL4FootingRule(), /UNDECIDED_PRESSES_FINAL_ENABLED/);
  });

  // Explicit enabled=true call to panel_prompts.ts:1178 while UNDECIDED_PRESSES_FINAL_ENABLED is ON
  withEnv(ON_ENV, () => {
    assert.throws(() => getEffectiveWaveBjL4FootingRule(true), /JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED/);
  });

  // Pair 2: JUDGES_NEW_SIGNED_WORDS_ENABLED
  withEnv({
    UNDECIDED_PRESSES_FINAL_ENABLED: 'true',
    JUDGES_NEW_SIGNED_WORDS_ENABLED: 'true',
  }, () => {
    assert.throws(() => undecidedPressesFinalEnabled(), /JUDGES_NEW_SIGNED_WORDS_ENABLED/);
  });

  // Pair 3: BREAK_RULE_SIGNED_WORDS_ENABLED
  withEnv({
    UNDECIDED_PRESSES_FINAL_ENABLED: 'true',
    BREAK_RULE_SIGNED_WORDS_ENABLED: 'true',
  }, () => {
    assert.throws(() => undecidedPressesFinalEnabled(), /BREAK_RULE_SIGNED_WORDS_ENABLED/);
    assert.throws(() => breakRuleSignedWordsEnabled(), /UNDECIDED_PRESSES_FINAL_ENABLED/);
  });

  // All 39 WORKING_BUILDS switches ON alongside UNDECIDED_PRESSES_FINAL_ENABLED=true -> NO conflict
  const workingOn: Record<string, string> = { UNDECIDED_PRESSES_FINAL_ENABLED: 'true' };
  for (const k of WORKING_BUILDS) workingOn[k] = 'true';
  withEnv(workingOn, () => {
    assert.equal(undecidedPressesFinalEnabled(), true);
    assert.ok(getEffectiveWaveBjL4FootingRule());
  });
  // The words on a broken link change this text at four places (tests/phase347 holds them), and those on where a pressed link STANDS at five (phase363); without them it stands as written.
  withEnv({ ...workingOn, BROKEN_LINK_WORDS_DEFENDER_ENABLED: '', BROKEN_LINK_WORDS_CHALLENGER_ENABLED: '', STANDS_SHOWN_DEFENDER_ENABLED: '', STANDS_SHOWN_CHALLENGER_ENABLED: '' }, () => {
    // The words on a missed press stand inside this text at two places (core/missed_press_page.ts): its three parts stand whole.
    const parts = TEXT_4_NEW.split(/(?<=misses the press, and no rows exclude the link\.|lay that ground whole, with the link from each lower layer\.)/);
    assert.equal(parts.length, 3);
    for (const part of parts) assert.ok(getEffectiveWaveBjL4FootingRule().includes(part));
    assert.ok(buildVerdictLedgerJudgeMessages({ rounds: SAMPLE_ROUNDS, judgesLayersRuleEnabled: true }, SAMPLE_CHECKLIST)[0].content.includes(TEXT_7_INSERT));
  });
});

test('UP-4 (Code C): 1 six-word quote on UNDERDETERMINED, split barred L4 list, and Oversight scope + Text 12a-c', async () => {
  const kjvMap = new Map<string, string>([
    ['matthew 1:20', 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.'],
    ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
  ]);
  const roundsText = `${SAMPLE_ROUNDS.CR1}\n${SAMPLE_ROUNDS.DR1}\n${SAMPLE_ROUNDS.CR3}\n${SAMPLE_ROUNDS.DR3}`;
  const oneQuoteUndWhy =
    'RIGHT: UNDERDETERMINED -- [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L2] NOT LAID | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] Romans 1:3 and Matthew 1:20 show no conflict with legal sonship yet leave open the disputed mechanism -- OPEN: "Joseph the husband of Mary, of whom was born Jesus" conflicts with Matthew 1:20';

  // Switch OFF: 1 quote FAILS and "show no conflict" / "leaves open" FAILS on UNDERDETERMINED
  withEnv(OFF_ENV, () => {
    const chk = checkEnforcerFourLayerSubstance(oneQuoteUndWhy, 'E-COL', roundsText, kjvMap, {
      right: 'UNDERDETERMINED',
    });
    assert.equal(chk.ok, false);
    assert.ok(chk.missing.some(m => m.includes('2 distinct >=6-word quotes')));

    const undFault = undOk('D1 vs C1: UNDERDETERMINED -- [L1] Matthew 1:20 "of the Holy Ghost"');
    assert.ok(undFault.why.includes('from each side'));

    const mechRetry = buildMechanicalFormatRetryPrompt('SENDBACK', [{ id: 'S1', reason: 'UNDERDETERMINED OPEN: missing' }]);
    assert.ok(mechRetry.includes('from each side'));

    const bpOff = detectErgoApproveBothReadingsBoilerplate(
      '[L1] Matthew 1:20 "of the Holy Ghost" | [L3] Romans 1:3 "seed of David" | [L4] both readings remain open on Matthew 1:20 and Romans 1:3',
      false,
    );
    assert.equal(bpOff.matched, true);
    assert.ok(bpOff.reason.includes('prove the override grade directly'));
  });

  // Switch ON: 1 quote PASSES; "shows no conflict" / "both readings" PASS on STANDS/UNDERDETERMINED,
  // while "no verse states it" / "none follows" STILL FAIL on STANDS/UNDERDETERMINED, and ALL 10 entries
  // STILL FAIL on link-breaking lines!
  await withEnvAsync(ON_ENV, async () => {
    const chkUnd = checkEnforcerFourLayerSubstance(oneQuoteUndWhy, 'E-COL', roundsText, kjvMap, {
      right: 'UNDERDETERMINED',
    });
    assert.equal(chkUnd.ok, true, `Expected 1-quote UNDERDETERMINED to pass, got: ${chkUnd.reason}`);

    const l4WithNonBreakingPhrase = 'Romans 1:3 and Matthew 1:20 show no conflict and both readings remain compatible here.';
    assert.equal(checkSubstantiveL4Inference(l4WithNonBreakingPhrase, 2, null, 240, true).ok, true);
    assert.equal(checkSubstantiveL4Inference(l4WithNonBreakingPhrase, 2, null, 240, false).ok, false);

    // Always-barred entries (kept part of Entry 8 + Entry 9) STILL fail on STANDS/UNDERDETERMINED
    assert.equal(
      checkSubstantiveL4Inference('Romans 1:3 shows no verse states that Joseph begat Jesus.', 2, null, 240, true).ok,
      false,
    );
    assert.equal(
      checkSubstantiveL4Inference('Matthew 1:20 and Romans 1:3 so RESULT DEFENDER WINS.', 2, null, 240, true).ok,
      false,
    );

    const undFaultOn = undOk('D1 vs C1: UNDERDETERMINED -- [L1] Matthew 1:20 "of the Holy Ghost"');
    assert.ok(undFaultOn.why.includes('6 quoted words in a row of it'));

    const mechRetryOn = buildMechanicalFormatRetryPrompt('SENDBACK', [{ id: 'S1', reason: 'UNDERDETERMINED OPEN: missing' }]);
    assert.ok(mechRetryOn.includes('6 quoted words in a row of it'));

    // UND-SIDES in scanPkgLayFourLayerProof: 1 side's 6-word quote passes when ON
    const undLine =
      'D1 vs C1 (Matthew 1:20): UNDERDETERMINED -- GROUND: [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L3] Romans 1:3 "made of the seed of David according to the flesh" -- OPEN: "Matthew 1:20 explains conception by the Holy Ghost without negating"';
    const findingsOn = scanPkgLayFourLayerProof(undLine, kjvMap, SAMPLE_ROUNDS);
    assert.equal(findingsOn.some(f => f.kind === 'UND-SIDES'), false);

    // Oversight scope + Text 12a-c
    assert.equal(isLinkBreakingOversightOverride({ right: 'STANDS' }), false);
    assert.equal(isLinkBreakingOversightOverride({ right: 'UNDERDETERMINED' }), false);
    assert.equal(isLinkBreakingOversightOverride({ right: 'DEFENDER LINK BROKEN' }), true);

    const bothReadingsWhy =
      '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] both readings remain open on Matthew 1:20 and Romans 1:3';
    assert.equal(detectErgoApproveBothReadingsBoilerplate(bothReadingsWhy, false).matched, false);
    const bpBreak = detectErgoApproveBothReadingsBoilerplate(bothReadingsWhy, true);
    assert.equal(bpBreak.matched, true);
    assert.ok(bpBreak.reason.includes('on a link-breaking override'));
    assert.ok(bpBreak.reason.includes('prove the break directly'));

    // Capture Oversight userPrompt (Text 12b) and retryUserPrompt (Text 12c) via mock transport
    const ergoApproveBpWhy =
      '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] Matthew 1:20 does not exclude Romans 1:3 on Davidic descent';
    const capturedPrompts: string[] = [];
    let callNum = 0;
    const mockTransport = {
      llm: {
        call: async (req: { messages: Array<{ role: string; content: string }> }) => {
          callNum++;
          capturedPrompts.push(req.messages[req.messages.length - 1].content);
          if (callNum === 1) {
            return {
              text: `OVERSIGHT: O1.1 -- APPROVE -- ${ergoApproveBpWhy}`,
              prompt_tokens: 100,
              completion_tokens: 40,
              cost_usd: 0,
            };
          }
          return {
            text: 'OVERSIGHT: O1.1 -- VETO -- [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] Matthew 1:20 and Romans 1:3 require explicit textual exclusion rather than bare restatement.',
            prompt_tokens: 120,
            completion_tokens: 40,
            cost_usd: 0,
          };
        },
      },
    };
    const fakeCp = {
      run_token: 'TEST-UP-OV',
      rounds: SAMPLE_ROUNDS,
      seats: {
        enforcer: { seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol' },
        enforcer2: { seat: 'ergo', fam: 'meta', api_model: 'meta/muse-ember-1.1' },
      },
    } as never;
    await runErgoOversightGate(
      fakeCp,
      [
        {
          id: 'P1',
          seat: 'spark',
          rule: 'E-COL',
          right: 'DEFENDER LINK BROKEN',
          flagged_line: 'D1 vs C1: STANDS',
          why: 'DISAGREE -- RIGHT: DEFENDER LINK BROKEN -- [L1] Matthew 1:20 "of the Holy Ghost"',
        },
      ],
      mockTransport as never,
      'panel',
      'PANEL',
      { kjvMap },
    );
    assert.equal(capturedPrompts.length, 2);
    assert.ok(!capturedPrompts[0].includes(TEXT_12B_OLD) && capturedPrompts[0].includes(TEXT_12B_NEW), 'Text 12b');
    assert.ok(capturedPrompts[1].includes(TEXT_12C_NEW_PREFIX), 'Text 12c');
  });
});

test('UP-5 (Text 10): exact WALL-19998 Text 7 (a)-(b) return on Judge and Central Enforcer without changing any grade', () => {
  withEnv({ ...ON_ENV, JUDGES_LAYERS_RULE_ENABLED: 'true' }, () => {
    const ledgerCaseA: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
        { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MEETS' },
        { id: 'V2', side: 'CHALLENGER', verse: 'Romans 1:3', grade: 'MEETS' },
      ],
      collisions: [
        {
          id: 'P1',
          def_link: 'D1',
          chal_link: null,
          verse: 'Matthew 1:20',
          grade: 'UNDERDETERMINED',
          reason: 'Both readings stay possible on Matthew 1:20.',
          layers: {
            l1: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
            l2: 'NOT LAID',
            l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
            links: { l1: 'Shows conception.', l3: 'Shows Davidic flesh.' },
            l4: 'Both readings fit.',
          },
        },
        {
          id: 'P2',
          def_link: null,
          chal_link: 'C1',
          verse: 'Romans 1:3',
          grade: 'UNDERDETERMINED',
          reason: 'OPEN: "conceived in her is of the Holy Ghost" conflicts with Romans 1:3',
          layers: {
            l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
            l2: 'NOT LAID',
            l3: '',
            l4: '',
          },
        },
      ],
    };

    const jDefects = findUndecidedPressesJudgeDefects(ledgerCaseA, SAMPLE_CHECKLIST, true);
    assert.equal(jDefects.length, 2);
    assert.equal(jDefects[0].code, 'UNDECIDED_PRESSES_RETURN');
    assert.equal(jDefects[0].send_line, formatText10CaseA('P1', 'Matthew 1:20'));
    assert.equal(jDefects[1].code, 'UNDECIDED_PRESSES_RETURN');
    assert.equal(jDefects[1].send_line, formatText10CaseB('P2'));

    // Grade is NEVER changed by validateJudgeLedger
    const val = validateJudgeLedger(ledgerCaseA, SAMPLE_ROUNDS, undefined, SAMPLE_CHECKLIST);
    assert.ok(val.defects.some(d => d.code === 'UNDECIDED_PRESSES_RETURN' && d.item_id === 'P1'));
    assert.ok(val.defects.some(d => d.code === 'UNDECIDED_PRESSES_RETURN' && d.item_id === 'P2'));
    assert.equal(ledgerCaseA.collisions[0].grade, 'UNDERDETERMINED');
    assert.equal(ledgerCaseA.collisions[1].grade, 'UNDERDETERMINED');

    // Central Enforcer Text 10 check + targeted merge
    const rawEnfItems = [
      { id: 'V1', kind: 'answer_check', grade: 'MEETS' },
      { id: 'V2', kind: 'answer_check', grade: 'MEETS' },
      {
        id: 'P1',
        kind: 'collision',
        grade: 'UNDERDETERMINED',
        reason: 'Both readings fit.',
        layers: { l1: 'Matthew 1:20 "of the Holy Ghost"', l2: 'NOT LAID', l3: 'Romans 1:3 "seed of David"', links: { l1: 'a', l3: 'b' }, l4: 'c' },
      },
      {
        id: 'P2',
        kind: 'collision',
        grade: 'UNDERDETERMINED',
        reason: 'OPEN: "Joseph the husband of Mary" conflicts with Matthew 1:20',
        layers: { l1: 'Romans 1:3 "seed of David"', l2: 'NOT LAID', l3: '', l4: '' },
      },
    ];
    const ceRets = findUndecidedPressesEnforcerReturns(rawEnfItems, SAMPLE_CHECKLIST, true);
    assert.equal(ceRets.length, 2);
    assert.equal(ceRets[0].line, formatText10CaseA('P1', 'Matthew 1:20'));
    assert.equal(ceRets[1].line, formatText10CaseB('P2'));

    // Merging reply updates ONLY asked IDs and never alters untouched items
    const merged = mergeCentralEnforcerUndecidedReturn(
      rawEnfItems,
      {
        items: [
          { id: 'P1', kind: 'collision', grade: 'STANDS', reason: 'Fits pressed verse.' },
          { id: 'V1', kind: 'answer_check', grade: 'MISSES' }, // must be ignored!
        ],
      },
      ['P1'],
    );
    assert.deepEqual(merged.updatedIds, ['P1']);
    assert.equal((merged.items.find((x: unknown) => (x as { id: string }).id === 'P1') as { grade: string }).grade, 'STANDS');
    assert.equal((merged.items.find((x: unknown) => (x as { id: string }).id === 'V1') as { grade: string }).grade, 'MEETS');
    assert.equal((merged.items.find((x: unknown) => (x as { id: string }).id === 'P2') as { grade: string }).grade, 'UNDERDETERMINED');
  });
});

test('UP-6 (#7259 #1): multi-verse collision checks ALL cl.verses on Judge and Central Enforcer (mixed MEETS+MISSES never false-fires Case a)', () => {
  const multiChecklist = {
    defender_links: [{ id: 'D5', text: 'Joseph knew Mary within the espousal', is_keystone: false }],
    challenger_links: [],
    pressed_verses: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', target_link: 'D5' },
      { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', target_link: 'D5' },
      { id: 'V3', side: 'DEFENDER', verse: 'Luke 1:34', target_link: 'D5' },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D5',
        chal_link: null,
        verse: 'Matthew 1:18',
        verses: ['Matthew 1:18', 'Matthew 1:25', 'Luke 1:34'],
      },
    ],
  } as unknown as CanonicalChecklist;

  const baseCollision = {
    id: 'P1',
    def_link: 'D5',
    chal_link: null,
    verse: 'Matthew 1:18',
    grade: 'UNDERDETERMINED',
    reason: 'Both readings stay possible across the pressed verses.',
    layers: {
      l1: 'Matthew 1:18 "before they came together"',
      l2: 'NOT LAID',
      l3: 'Matthew 1:25 "knew her not till"',
      links: { l1: 'Dates the finding.', l3: 'Bounds abstinence.' },
      l4: 'Both readings stay open.',
    },
  };

  withEnv({ ...ON_ENV, JUDGES_LAYERS_RULE_ENABLED: 'true' }, () => {
    // Mixed MEETS + MISSES -> Case (a) MUST NOT fire on Judge OR Central Enforcer!
    const mixedLedger: VerdictLedger = {
      links: [{ id: 'D5', side: 'DEFENDER', status: 'STANDS' }],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', grade: 'MEETS' },
        { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MISSES' },
        { id: 'V3', side: 'DEFENDER', verse: 'Luke 1:34', grade: 'MEETS' },
      ],
      collisions: [baseCollision],
    };
    assert.deepEqual(findUndecidedPressesJudgeDefects(mixedLedger, multiChecklist, true), []);

    const mixedCeItems = [
      { id: 'V1', kind: 'answer_check', grade: 'MEETS' },
      { id: 'V2', kind: 'answer_check', grade: 'MISSES' },
      { id: 'V3', kind: 'answer_check', grade: 'MEETS' },
      { id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', reason: baseCollision.reason, layers: baseCollision.layers },
    ];
    assert.deepEqual(findUndecidedPressesEnforcerReturns(mixedCeItems, multiChecklist, true), []);

    // Missing expected pressed verse (V3 omitted) -> Case (a) MUST NOT fire!
    const missingVerseLedger: VerdictLedger = {
      links: [{ id: 'D5', side: 'DEFENDER', status: 'STANDS' }],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', grade: 'MEETS' },
        { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS' },
      ],
      collisions: [baseCollision],
    };
    assert.deepEqual(findUndecidedPressesJudgeDefects(missingVerseLedger, multiChecklist, true), []);

    // ALL pressed verses MEETS -> Case (a) MUST fire on BOTH Judge and Central Enforcer!
    const allMeetsLedger: VerdictLedger = {
      links: [{ id: 'D5', side: 'DEFENDER', status: 'STANDS' }],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', grade: 'MEETS' },
        { id: 'V2', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS' },
        { id: 'V3', side: 'DEFENDER', verse: 'Luke 1:34', grade: 'MEETS' },
      ],
      collisions: [baseCollision],
    };
    const jAll = findUndecidedPressesJudgeDefects(allMeetsLedger, multiChecklist, true);
    assert.equal(jAll.length, 1);
    assert.equal(jAll[0].send_line, formatText10CaseA('P1', 'Matthew 1:18, Matthew 1:25, Luke 1:34'));

    const allMeetsCeItems = [
      { id: 'V1', kind: 'answer_check', grade: 'MEETS' },
      { id: 'V2', kind: 'answer_check', grade: 'MEETS' },
      { id: 'V3', kind: 'answer_check', grade: 'MEETS' },
      { id: 'P1', kind: 'collision', grade: 'UNDERDETERMINED', reason: baseCollision.reason, layers: baseCollision.layers },
    ];
    const ceAll = findUndecidedPressesEnforcerReturns(allMeetsCeItems, multiChecklist, true);
    assert.equal(ceAll.length, 1);
    assert.equal(ceAll[0].line, formatText10CaseA('P1', 'Matthew 1:18, Matthew 1:25, Luke 1:34'));
  });
});

test('UP-7 (#7262 Defect A): putBuildsToWork() alone (without manual JUDGES/READERS_LAYERS_RULE_ENABLED) requires links on Case (b)', () => {
  const envCopy: Record<string, string | undefined> = {
    ...OFF_ENV,
    JUDGES_LAYERS_RULE_ENABLED: undefined,
    READERS_ENFORCERS_LAYERS_RULE_ENABLED: undefined,
    UNDECIDED_PRESSES_FINAL_ENABLED: 'true',
  };
  putBuildsToWork(envCopy);

  withEnv(envCopy, () => {
    assert.equal(process.env.JUDGES_LAYERS_RULE_ENABLED, undefined);
    assert.equal(process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED, undefined);
    assert.equal(process.env.JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED, 'true');
    assert.equal(process.env.LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED, 'true');

    // OPEN: UNDERDETERMINED with l1, l2, l3, l4 present, ONLY `links` omitted -> Case (b) MUST fire!
    const openMissingLinksLedger: VerdictLedger = {
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
        { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
        { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      ],
      answer_checks: [
        { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MEETS' },
        { id: 'V2', side: 'CHALLENGER', verse: 'Romans 1:3', grade: 'MEETS' },
      ],
      collisions: [
        {
          id: 'P1',
          def_link: 'D1',
          chal_link: null,
          verse: 'Matthew 1:20',
          grade: 'UNDERDETERMINED',
          reason: 'OPEN: "Joseph the husband of Mary, of whom was born Jesus" conflicts with Matthew 1:20',
          layers: {
            l1: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
            l2: 'NOT LAID',
            l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
            l4: 'Both texts leave the point open without further resolution.',
          },
        },
        {
          id: 'P2',
          def_link: null,
          chal_link: 'C1',
          verse: 'Romans 1:3',
          grade: 'STANDS',
          reason: 'Fits Romans 1:3.',
          layers: {
            l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
            l2: 'NOT LAID',
            l3: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
            links: { l1: 'Shows Davidic flesh.', l3: 'Shows Spirit origin.' },
            l4: 'C1 stands on Romans 1:3.',
          },
        },
      ],
    };

    const val = validateJudgeLedger(openMissingLinksLedger, SAMPLE_ROUNDS, undefined, SAMPLE_CHECKLIST);
    const p1Und = val.defects.find(d => d.code === 'UNDECIDED_PRESSES_RETURN' && d.item_id === 'P1');
    assert.ok(p1Und, 'Judge validateJudgeLedger MUST flag missing links under WORKING_BUILDS alone');
    assert.equal(p1Und?.send_line, formatText10CaseB('P1'));

    // Central Enforcer using exact stages_panel.ts guard: readersLayersRuleEnabled() || leftOutLayersConsequenceEnabled()
    const ceRequireLinks = readersLayersRuleEnabled() || leftOutLayersConsequenceEnabled();
    assert.equal(ceRequireLinks, true);
    const ceItems = [
      { id: 'V1', kind: 'answer_check', grade: 'MEETS' },
      {
        id: 'P1',
        kind: 'collision',
        grade: 'UNDERDETERMINED',
        reason: 'OPEN: "Joseph the husband of Mary, of whom was born Jesus" conflicts with Matthew 1:20',
        layers: {
          l1: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
          l2: 'NOT LAID',
          l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
          l4: 'Both texts leave the point open.',
        },
      },
    ];
    const ceRets = findUndecidedPressesEnforcerReturns(ceItems, SAMPLE_CHECKLIST, ceRequireLinks);
    assert.equal(ceRets.length, 1);
    assert.equal(ceRets[0].caseKind, 'b');
    assert.equal(ceRets[0].line, formatText10CaseB('P1'));
  });
});

test('UP-8 (WALL-20074 A): mergeCentralEnforcerUndecidedReturn accepts ONLY the 4 valid collision grades and leaves MAYBE items untouched (all 12 presses)', () => {
  const originalItems = Array.from({ length: 12 }, (_, idx) => ({
    id: `P${idx + 1}`,
    kind: 'collision',
    grade: 'UNDERDETERMINED',
    reason: `Original reason for P${idx + 1}`,
    layers: {
      l1: `Verse ${idx + 1}`,
      l2: 'NOT LAID',
      l3: `Support ${idx + 1}`,
      l4: `Original L4 ${idx + 1}`,
    },
  }));
  const all12Ids = originalItems.map(it => it.id);

  // 1. All 12 presses answered with invalid grade "MAYBE" -> 0 updates, all 12 items untouched.
  const maybeReply = {
    items: all12Ids.map(id => ({
      id,
      kind: 'collision',
      grade: 'MAYBE',
      reason: 'Bogus maybe reason',
      layers: { l1: 'changed', l2: 'NOT LAID', l3: 'changed', l4: 'changed' },
    })),
  };
  const maybeMerged = mergeCentralEnforcerUndecidedReturn(originalItems, maybeReply, all12Ids);
  assert.deepEqual(maybeMerged.updatedIds, []);
  assert.deepEqual(maybeMerged.items, originalItems);

  // 2. Other invalid words (BROKEN, MEETS, UNKNOWN, empty) are also rejected;
  //    ONLY the 4 valid collision grades merge while invalid grades stay untouched.
  const mixedReply = {
    items: [
      { id: 'P1', kind: 'collision', grade: 'STANDS', reason: 'Updated to STANDS' },
      { id: 'P2', kind: 'collision', grade: 'UNDERDETERMINED', reason: 'Updated to UNDERDETERMINED' },
      { id: 'P3', kind: 'collision', grade: 'DEFENDER_LINK_BROKEN', reason: 'Updated to DEFENDER_LINK_BROKEN' },
      { id: 'P4', kind: 'collision', grade: 'CHALLENGER_LINK_BROKEN', reason: 'Updated to CHALLENGER_LINK_BROKEN' },
      { id: 'P5', kind: 'collision', grade: 'MAYBE', reason: 'Must not overwrite P5' },
      { id: 'P6', kind: 'collision', grade: 'BROKEN', reason: 'Must not overwrite P6' },
      { id: 'P7', kind: 'collision', grade: 'MEETS', reason: 'Must not overwrite P7' },
      { id: 'P8', kind: 'collision', grade: '', reason: 'Must not overwrite P8' },
    ],
  };
  const mixedMerged = mergeCentralEnforcerUndecidedReturn(originalItems, mixedReply, all12Ids);
  assert.deepEqual(mixedMerged.updatedIds, ['P1', 'P2', 'P3', 'P4']);
  const byId = new Map((mixedMerged.items as Array<Record<string, unknown>>).map(it => [String(it.id), it]));
  assert.equal(byId.get('P1')?.grade, 'STANDS');
  assert.equal(byId.get('P2')?.grade, 'UNDERDETERMINED');
  assert.equal(byId.get('P3')?.grade, 'DEFENDER_LINK_BROKEN');
  assert.equal(byId.get('P4')?.grade, 'CHALLENGER_LINK_BROKEN');
  for (let i = 5; i <= 12; i++) {
    assert.deepEqual(byId.get(`P${i}`), originalItems[i - 1], `P${i} MUST remain untouched`);
  }
});
