/**
 * Phase 45: Wave AM Stage-1 Non-Prompt Parser, Pipeline, Telemetry, Cancel-Guard & Queue Tests
 *
 * Self-contained unit + verbatim Run 33 replay suite covering all 8 Stage-1 items (#3415):
 *   1. Unified `[L4]` span & prose-mention parser (`A1`, `R1`, `A2+2C`, `R2`)
 *   2. Cure block header matcher for synthetic labels (`2B+R4`) & `K-L4LEN` line rendering (`B15`)
 *   3. Send-Back & Gate parser regexes across all 14+ format variants (`A3+R3`)
 *   4. Retry scope (`1B`: `WRITTEN, NOT READ` & omitted items), Enforcer-dropped silent credit
 *      + exact `silentRuleTags` + skip Gate if already disqualified (`1C`)
 *   5. Quote-parity (`4B`), outer-quoted `[L4]` (`4A`), apostrophe-safe single quotes (`4C` 5 sites),
 *      and `b7SegClean` descriptive footing-summary strip (`4E`)
 *   6. Provider timeout telemetry (`A6`: `PROVIDER_TIMEOUT` on empty `finish_reason='error'`)
 *   7. Checkpoint cancel-overwrite guard (`BUG-R33-13`: store, `stepDebate`, `stagePersistAndDrive`, router)
 *   8. Queue display timer (`Ruling 70`: single `Total: Xm` + `Stage started HH:MM CST`, no `(0m)`)
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  b7GRefs,
  b7SegClean,
  evaluateCureReplySubstance,
  extractLineL4Spans,
  L3_MAX_VERSES_RULE,
  L4_LAYER_DEFINITION_RULE,
  L4_MAX_CHARS_RULE,
} from '../core/cure.ts';
import { isInlineProseL4Mention, parseFourLayerWhy } from '../core/enforcer_parse.ts';
import { buildFactualAppealPrompt } from '../core/factual_appeal.ts';
import { gateEvaluateReply, gateRead } from '../core/gate.ts';
import {
  BARRED_L4_PHRASE_ENTRIES,
  BARRED_L4_PHRASES_TEXT,
  checkSubstantiveL4Inference,
  countFootingLayerKinds,
  extractLayL4Text,
  L4_BAR_RESTATEMENT_RES,
  runDeterministicCureAudit,
  scanPkgLayFourLayerProof,
} from '../core/panel_cure_audit.ts';
import { checkEnforcerFourLayerSubstance, rd386, runRereadAndGate } from '../core/panel_pipeline.ts';
import {
  buildJudgeContradictionRequests,
  buildQrAskRequests,
  buildQrFollowUpRequests,
} from '../core/qr_and_contradiction.ts';
import { normalizeDashReplyLine, parseSendBackReply, undOk } from '../core/sendback.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import { handleRequest } from '../index.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import {
  BACKUP_ENFORCER_ROSTER,
  PRIMARY_ENFORCER_ROSTER,
  stageAcceptPosture,
  stageResolveSeats,
} from '../orchestrator/stages_intake.ts';
import {
  detectErgoApproveBothReadingsBoilerplate,
  extractGradeLockSignature,
  isMechanicalCapOnlyRejection,
  isMechanicalValidatorRejection,
  overlayGradeLockedFormatRetry,
  overlayItemReplyLines,
  parseJudgeSeatResponse,
  stageRereadAndGate,
} from '../orchestrator/stages_panel.ts';
import { stagePersistAndDrive } from '../orchestrator/stages_persist.ts';
import { buildInitSystemPrompts, JUDGE_ENFORCER_OPERATOR_MANTRA } from '../prompts/intake_prompts.ts';
import {
  applyDraftRulebookPatches,
  buildGateUserPrompt,
  buildPanelCureUserPrompt,
  CURE_RULE_GENERAL,
  ENFORCER_FOLLOWUP_RULES,
  ENFORCER_FOLLOWUP_SYS,
  JUDGE_ENFORCER_JAGR,
  JUDGE_ENFORCER_RULES,
  JUDGE_ENFORCER_SYS,
  JUDGE_ENFORCER_USER_ROLE_REMINDER,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  PANEL_POSTURE_PROMPT,
  POSTURE_HEADS,
  POSTURE_PART2,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';
import { createSupabaseCheckpointStore } from '../orchestrator/transports.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

let passed = 0;
let failed = 0;

function check(id: string, desc: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${id}: ${desc}${detail ? ` -- ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${id}: ${desc}${detail ? ` -- ${detail}` : ''}`);
  }
}

const KJV_MAP = new Map<string, string>([
  [
    'matthew 1:18',
    'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  ],
  [
    'matthew 1:19',
    'Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily.',
  ],
  [
    'matthew 1:20',
    'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
  ],
  [
    'matthew 1:24',
    'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:',
  ],
  [
    'matthew 1:25',
    'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
  ],
  [
    'luke 1:32',
    'He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:',
  ],
  [
    'luke 1:34',
    'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  ],
  [
    'luke 1:35',
    'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.',
  ],
  [
    'luke 2:4',
    'And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)',
  ],
  [
    'acts 21:22',
    'What is it therefore? the multitude must needs come together: for they will hear that thou art come.',
  ],
  [
    'genesis 4:1',
    'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.',
  ],
  [
    '1 samuel 1:19',
    'And they rose up in the morning early, and worshipped before the LORD, and returned, and came to their house to Ramah: and Elkanah knew Hannah his wife; and the LORD remembered her.',
  ],
]);

async function main(): Promise<void> {
  console.log('=== Phase 45: Wave AM Stage-1 Parser, Pipeline, Telemetry, Cancel-Guard & Queue Tests ===');

  // -------------------------------------------------------------------------
  // 1. Unified [L4] Span & Prose-Mention Parser Fixes (A1, R1, A2+2C, R2)
  // -------------------------------------------------------------------------
  const floatingCheckLine =
    "FLOATING [L4] CHECK: None of the final numbered link blocks floats under the fewer-than-two-layer-kinds test. D6's defect is borrowed [L4] footing, not a shortage of quoted lower layer kinds. The withdrawn Heli-to-Mary explanation is not counted a second time.";
  const floatingColonLine =
    'FLOATING [L4]: None of the final numbered link blocks floats under the fewer-than-two-layer-kinds test and no block stands on fewer than two layers.';
  const floatingAudit = runDeterministicCureAudit(`${floatingCheckLine}\n${floatingColonLine}`);
  const floatingKl4 = floatingAudit.items.filter(it => it.rule === 'K-L4LEN');
  check(
    'AM-01',
    'A1 skips FLOATING [L4] CHECK: and FLOATING [L4]: heading lines across K-L4LEN, extractLineL4Spans, and parseFourLayerWhy',
    floatingKl4.length === 0 &&
      extractLineL4Spans(floatingCheckLine).length === 0 &&
      extractLineL4Spans(floatingColonLine).length === 0 &&
      parseFourLayerWhy(floatingCheckLine).l4 === null &&
      parseFourLayerWhy(floatingColonLine).l4 === null,
    `kl4=${floatingKl4.length}`,
  );

  const metaProseLines = [
    'The replacement [L4] is 113 characters. It joins the primary descent claim to the supporting witnesses.',
    'My replacement [L4] is concise and stands on both lower layers.',
    'The new [L4] reads cleanly under the cap.',
    'The trimmed [L4] stays under 130 characters.',
    'The [L4] is 116 characters and keeps the same footing.',
  ];
  const metaSpans = metaProseLines.flatMap(l => extractLineL4Spans(l));
  const metaParsed = metaProseLines.filter(l => parseFourLayerWhy(l).l4 !== null);
  check(
    'AM-02',
    'R1 excludes meta-prose mentions of [L4] ("The replacement [L4] is ...", "My replacement [L4] is ...", "The new [L4] reads ...")',
    metaSpans.length === 0 &&
      metaParsed.length === 0 &&
      isInlineProseL4Mention('The replacement ', 'is 113 characters.') &&
      isInlineProseL4Mention('The new ', 'reads cleanly.'),
    `spans=${metaSpans.length}, parsed=${metaParsed.length}`,
  );

  // Embedded lead-in quote MUST still be preserved (NOT truncated at `"Of the Holy Ghost"`)
  const embeddedLeadIn =
    'DECIDES [L4]: "Of the Holy Ghost" in Matthew 1:20 marks the origin of the conception without supplying a human begetter.';
  const embSpans = extractLineL4Spans(embeddedLeadIn);
  const embLay = extractLayL4Text(embeddedLeadIn);
  const embParsed = parseFourLayerWhy(embeddedLeadIn);
  check(
    'AM-03',
    'A2 preserves embedded lead-in quotes inside DECIDES [L4] without premature truncation',
    embSpans.length === 1 &&
      embSpans[0].measured.includes('marks the origin of the conception') &&
      embLay === embSpans[0].measured &&
      embParsed.l4 === embSpans[0].measured,
    `len=${embSpans[0]?.measured.length}`,
  );

  // Run 33 Opus Turn 10 G1 (131c quoted [L4] followed by trailing `Premise 1 remains...`)
  const opusTurn10G1 =
    'ANSWER CHECK: Matthew 1:18 -- [DR3] -- MEANS: "the finding of the pregnancy is dated before the pair\'s coming together" -- ANSWER: "So the finding is dated before the household coming together (the taking)." -- MEETS -- [L1] Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost." | [L2] synerchomai (G4905): "assemble (with), come (together)" [DR2] | [L3] Matthew 1:24 "took unto him his wife:"; Acts 21:22 "the multitude must needs come together" | [L4] "The answer grants the date and reads \'came together\' within the word\'s range as the taking (1:24), which this press can agree with." Premise 1 remains counted UNEXHIBITED on Luke 1:34 and Luke 1:35 (Commitment 5), so the count is unchanged.';
  const g1Spans = extractLineL4Spans(opusTurn10G1);
  const g1Lay = extractLayL4Text(opusTurn10G1);
  const g1Parsed = parseFourLayerWhy(opusTurn10G1);
  check(
    'AM-04',
    'A2+R2 unifies extractLineL4Spans, extractLayL4Text, and parseFourLayerWhy on Run 33 Opus G1 (exact 131c, not 241c)',
    g1Spans.length === 1 &&
      g1Spans[0].measured.length === 131 &&
      g1Lay.length === 131 &&
      (g1Parsed.l4 || '').length === 131,
    `spans=${g1Spans[0]?.measured.length}, lay=${g1Lay.length}, parsed=${(g1Parsed.l4 || '').length}`,
  );

  // -------------------------------------------------------------------------
  // 2. Cure Block Header Matcher (2B+R4) & Run 33 Sol Turn 4 / Turn 6 + Multi-Item Sequential
  // -------------------------------------------------------------------------
  const solTurn4Reply = JSON.stringify({
    verdict_tag: 'BROKEN',
    reasoning:
      'K-SU \u2014 WHICH HOLDS: KEEP the finding.\n' +
      'K-L4LEN \u2014 CORRECTED: Retain the previously exhibited [L1]-[L3] footing and replace only the overlength inference with: [L4] "The defender derives exclusive maternal descent through its contested no-man conclusion, not the pedigree witnesses." This sentence is under 130 characters. Its link is from Hebrews 7:14 to CR3 (Commitments 2, 8 and 13).',
  });
  const solKl4Item = {
    rule: 'K-L4LEN',
    link: '[L4] line #1',
    side: 'JUDGE',
    live: true,
    line: floatingCheckLine,
    why: 'K-L4LEN: [L4] inference is 246 chars (> 130 chars MAX).',
  };
  const solT4Eval = evaluateCureReplySubstance([solKl4Item], solTurn4Reply);
  check(
    'AM-05',
    '2B+R4+A2 matches K-L4LEN block without synthetic "[L4] line #1" header on Run 33 Sol Turn 4 (116c CURED, non-silent)',
    solT4Eval.items[0].status === 'CURED' &&
      !solT4Eval.items[0].silent &&
      solT4Eval.items[0].why.includes('116 chars'),
    `status=${solT4Eval.items[0].status}, silent=${solT4Eval.items[0].silent}, why=${solT4Eval.items[0].why}`,
  );

  const solTurn6Reply = JSON.stringify({
    verdict_tag: 'BROKEN',
    reasoning:
      'CURED \u2014 K-L4LEN ([L4] line #1): Replace the flagged inference only, retaining its footing: [L1] Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood." | [L2] prod\u0113lon (G4271, plain before all men) | [L3] Luke 2:4 "because he was of the house and lineage of David"; Luke 2:5 "To be taxed with Mary his espoused wife, being great with child." -- [L4] "The defender\'s exclusive maternal descent borrows its disputed no-man conclusion rather than its pedigree witnesses."\nThe replacement [L4] is 113 characters. It joins the primary descent claim to the supporting pedigree witnesses.',
  });
  const solT6Eval = evaluateCureReplySubstance([solKl4Item], solTurn6Reply);
  const solT6Reason = JSON.parse(solTurn6Reply).reasoning;
  check(
    'AM-06',
    '2C+R1+R2 preserves newline boundary & skips meta-prose on Run 33 Sol Turn 6 (116c unified across all extractors, CURED)',
    solT6Eval.items[0].status === 'CURED' &&
      extractLineL4Spans(solT6Reason).length === 1 &&
      extractLineL4Spans(solT6Reason)[0].measured.length === 116 &&
      extractLayL4Text(solT6Reason).length === 116,
    `status=${solT6Eval.items[0].status}, why=${solT6Eval.items[0].why}`,
  );

  // Sequential multi-item K-L4LEN matching (`[L4] line #1` and `[L4] line #2`)
  const multiKl4Reply =
    'K-L4LEN: [L4] "Matthew 1:20 states the Spirit origin while Luke 1:35 confirms it without a human begetter."\n' +
    'K-L4LEN: [L4] "Luke 2:4 places David\'s house on Joseph while Luke 1:42 names Mary\'s womb, leaving D6 unfooted."';
  const multiEval = evaluateCureReplySubstance(
    [
      { rule: 'K-L4LEN', link: '[L4] line #1', side: 'JUDGE', live: true, line: 'a' },
      { rule: 'K-L4LEN', link: '[L4] line #2', side: 'JUDGE', live: true, line: 'b' },
    ],
    multiKl4Reply,
  );
  check(
    'AM-07',
    'R4 matches multiple synthetic K-L4LEN items sequentially without collision',
    multiEval.items.length === 2 &&
      multiEval.items.every(it => it.status === 'CURED' && !it.silent) &&
      multiEval.items[0].response_line !== multiEval.items[1].response_line,
    `statuses=${multiEval.items.map(i => i.status).join(',')}`,
  );

  // -------------------------------------------------------------------------
  // 3. Send-Back & Gate Parser Regex Fixes (A3 + R3: all 14+ variants!)
  // -------------------------------------------------------------------------
  const sbVariants = [
    // 1. Run 33 GPT-6.1 Terra S7 (`KEEP -- <restated line> || <reason>`)
    'SENDBACK: S7 || KEEP -- ANSWER CHECK: Matthew 1:19 -- [CR4] -- MEETS. [L1] Matthew 1:19 "being a just man, and not willing to make her a publick example, was minded to put her away privily" | [L2] dikaios (G1342) | [L3] Matthew 1:20 "fear not to take unto thee Mary thy wife"; Matthew 1:24 "did as the angel of the Lord had bidden him" | [L4] The answer offers an inference from Joseph\'s purpose and the reason that changed his action. || [CR4] says, "The purpose is Joseph\'s own."',
    // 2. Optional parenthetical tag `S8 (E-ANS)`
    'SENDBACK: S8 (E-ANS) || KEEP -- ANSWER CHECK: Genesis 4:1 -- [DR3] -- MEETS. || [DR3] names a couple.',
    // 3. Numbered prefix `9. SENDBACK: S9`
    '9. SENDBACK: S9 || KEEP || [DR3] expressly addresses the row.',
    // 4. Bare `S10: KEEP || ...`
    'S10: KEEP || Kept on quoted record words.',
    // 5. `CHANGE:` (no `TO`)
    'SENDBACK: S11 || CHANGE: KEYSTONE: D6 -- BROKEN -- footed on Romans 1:3 || Reason for S11.',
    // 6. `CHANGE TO` (no `:`)
    'SENDBACK: S12 || CHANGE TO KEYSTONE: D6 -- BROKEN -- footed on Luke 2:4 || Reason for S12.',
    // 7. `KEPT`
    'SENDBACK: S13 || KEPT || Original grade stands.',
    // 8. `CHANGED TO:`
    'SENDBACK: S14 || CHANGED TO: RESULT: UNDERDETERMINED -- tension held || Reason for S14.',
    // 9. Single-pipe `|` with internal `[L1] | [L2] | [L3] | [L4]` preserved!
    'SENDBACK: S15 | CHANGE TO: KEYSTONE: D6 -- BROKEN [L1] Romans 1:3 "seed of David" | [L2] sperma (G4690) | [L3] Luke 2:4 "house of David" | [L4] D6 fails on register | Reason for S15.',
    // 10. Mixed `--` before KEEP and `||` after KEEP
    'SENDBACK: S16 -- KEEP || Mixed dash and double-pipe KEEP.',
    // 11. Mixed `--` before CHANGE TO and `||` after CHANGE TO
    'SENDBACK: S17 -- CHANGE TO: KEYSTONE: D6 -- BROKEN || Mixed dash and double-pipe CHANGE.',
    // 12. Colon `SENDBACK: S18: CHANGE TO:` (removed `CHANGE(?!\s+TO\b)` rejection)
    'SENDBACK: S18: CHANGE TO: KEYSTONE: D6 -- BROKEN || Colon CHANGE TO works.',
    // 13. Multi-line `CHANGE TO:\n<line>`
    'SENDBACK: S19 || CHANGE TO:\nKEYSTONE: D6 -- BROKEN -- multi-line continuation || Reason for S19.',
    // 14. Single-pipe `KEEP | reason`
    '14) S20 (E-HOLD) | KEEP | Single pipe keep with numbered prefix and tag.',
  ].join('\n');

  const parsedSb = parseSendBackReply(sbVariants);
  const expectedSb: Array<[string, 'KEEP' | 'CHANGE', string?]> = [
    ['S7', 'KEEP'],
    ['S8', 'KEEP'],
    ['S9', 'KEEP'],
    ['S10', 'KEEP'],
    ['S11', 'CHANGE', 'KEYSTONE: D6 -- BROKEN -- footed on Romans 1:3'],
    ['S12', 'CHANGE', 'KEYSTONE: D6 -- BROKEN -- footed on Luke 2:4'],
    ['S13', 'KEEP'],
    ['S14', 'CHANGE', 'RESULT: UNDERDETERMINED -- tension held'],
    ['S15', 'CHANGE', 'KEYSTONE: D6 -- BROKEN [L1] Romans 1:3 "seed of David" | [L2] sperma (G4690) | [L3] Luke 2:4 "house of David" | [L4] D6 fails on register'],
    ['S16', 'KEEP'],
    ['S17', 'CHANGE', 'KEYSTONE: D6 -- BROKEN'],
    ['S18', 'CHANGE', 'KEYSTONE: D6 -- BROKEN'],
    ['S19', 'CHANGE', 'KEYSTONE: D6 -- BROKEN -- multi-line continuation'],
    ['S20', 'KEEP'],
  ];
  const sbMismatches = expectedSb.filter(([id, ans, toExp]) => {
    const got = parsedSb[id];
    if (!got || got.ans !== ans) return true;
    if (toExp && got.to !== toExp) return true;
    return false;
  });
  check(
    'AM-08',
    'A3+R3 parseSendBackReply parses all 14 Send-Back format variants (including Run 33 S7 KEEP -- <line> || <why> and multi-line CHANGE TO)',
    sbMismatches.length === 0 &&
      Boolean(parseFourLayerWhy(parsedSb.S7?.why || '').l1) &&
      Boolean(parseFourLayerWhy(parsedSb.S7?.why || '').l4) &&
      normalizeDashReplyLine('SENDBACK: S16 -- KEEP || Mixed dash') !== null,
    sbMismatches.length ? `mismatches=${JSON.stringify(sbMismatches)}` : '14/14 parsed cleanly',
  );

  // Identical 14 variants on `gateRead` (`core/gate.ts`)!
  const gateVariants = [
    'GATE: G1 || KEEP -- ANSWER CHECK: Matthew 1:19 -- [CR4] -- MEETS. [L1] Matthew 1:19 "being a just man" || [CR4] says it.',
    'GATE: G2 (E-GATE B7) || KEEP || Kept with parenthetical tag.',
    '3. GATE: G3 || KEEP || Numbered prefix.',
    'G4: KEEP || Bare G4 colon.',
    'GATE: G5 || CHANGE: KEYSTONE: D6 -- BROKEN || CHANGE no TO.',
    'GATE: G6 || CHANGE TO KEYSTONE: D6 -- BROKEN || CHANGE TO no colon.',
    'GATE: G7 || KEPT || KEPT variant.',
    'GATE: G8 || CHANGED TO: RESULT: UNDERDETERMINED || CHANGED TO variant.',
    'GATE: G9 | CHANGE TO: KEYSTONE: D6 -- BROKEN [L1] Romans 1:3 "seed" | [L2] sperma | [L3] Luke 2:4 "house" | [L4] D6 fails | Single-pipe reason.',
    'GATE: G10 -- KEEP || Mixed dash and double-pipe KEEP.',
    'GATE: G11 -- CHANGE TO: KEYSTONE: D6 -- BROKEN || Mixed dash and double-pipe CHANGE.',
    'GATE: G12: CHANGE TO: KEYSTONE: D6 -- BROKEN || Colon CHANGE TO.',
    'GATE: G13 || CHANGE TO:\nKEYSTONE: D6 -- BROKEN -- multiline gate || Multiline reason.',
    '14. G14 (E-SCK) | KEEP | Numbered bare tag single-pipe KEEP.',
  ].join('\n');
  const parsedGate = gateRead(gateVariants);
  const gateExpectedIds = Array.from({ length: 14 }, (_, idx) => `G${idx + 1}`);
  const gateMissing = gateExpectedIds.filter(id => !parsedGate[id]);
  check(
    'AM-09',
    'A3+R3 gateRead parses all 14 identical Gate format variants (including KEEP -- <line> || <why> and multi-line CHANGE TO)',
    gateMissing.length === 0 &&
      parsedGate.G1.ans === 'KEEP' &&
      parsedGate.G1.why.includes('Matthew 1:19') &&
      parsedGate.G9.to.includes('[L4] D6 fails') &&
      parsedGate.G9.why === 'Single-pipe reason.' &&
      parsedGate.G13.to === 'KEYSTONE: D6 -- BROKEN -- multiline gate',
    gateMissing.length ? `missing=${gateMissing.join(',')}` : '14/14 parsed cleanly',
  );

  // -------------------------------------------------------------------------
  // 4. Quote-Parity (4B), Outer-Quoted [L4] (4A), Single-Quotes (4C), b7SegClean (4E)
  // -------------------------------------------------------------------------
  const opusS2L4 =
    '"D6 routes David\'s seed in the flesh through Mary only by its own contested links, so the conclusion link falls."';
  const opusS3L4 =
    '"Mary of David stands only on the defender\'s own contested links, so Premise 6 is counted."';
  const opusS14L4 =
    '"Romans 1:3 gives the flesh as David\'s seed; no row gives Mary of David, so the flesh-through-Mary keystone fails."';
  const subS2 = checkSubstantiveL4Inference(opusS2L4, 2);
  const subS3 = checkSubstantiveL4Inference(opusS3L4, 2);
  const subS14 = checkSubstantiveL4Inference(opusS14L4, 2);
  const vacuousQuoted = checkSubstantiveL4Inference(
    '"The word \'seed\' is present, so the defender link is broken."',
    2,
  );
  check(
    'AM-10',
    '4A strips one outer matching quote pair on quoted [L4] (Run 33 Opus S2/S3/S14 PASS) while still rejecting vacuous N1 jumps',
    subS2.ok && subS3.ok && subS14.ok && !vacuousQuoted.ok,
    `s2=${subS2.ok}, s3=${subS3.ok}, s14=${subS14.ok}, vacuous=${vacuousQuoted.ok}`,
  );

  // 4B: Run 33 Opus S4 with 3-char `"for"` before `"But while..."`
  const opusS4Line =
    'D1 vs C2 (Matthew 1:20): CHALLENGER LINK BROKEN (Commitment 3) -- C2 puts the reason after "for" in 2 Samuel 7:14, but the verse itself gives the origin as the reason -- POINT: P1 -- GROUND: [L1] Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost." | [L2] gar (G1063): "assigning a reason" [CR3] | [L3] Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."; Luke 1:32 "He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:" -- DECIDES [L4]: "The for clause gives the Holy Ghost origin as reason; Luke 1:32\'s throne is held beside it, not made Matthew\'s reason."';
  const s4LiveFindings = scanPkgLayFourLayerProof(opusS4Line, KJV_MAP).filter(f => !f.trial);
  check(
    'AM-11',
    '4B preserves quote parity when 1-3 char quote ("for") precedes KJV quote (Run 33 Opus S4 passes layCheckL1)',
    s4LiveFindings.length === 0,
    `liveFindings=${JSON.stringify(s4LiveFindings.map(f => f.why))}`,
  );

  // 4C: Apostrophe-safe single quotes across all 5 sites (QUOTED_VERSE_RE, REVERSE_QUOTED_VERSE_RE, layCheckL1, layL3HasQuote, UND_L1_VERSE_QUOTE_RE)
  const singleQuoteLine =
    "D1 vs C2 (Matthew 1:20): CHALLENGER LINK BROKEN -- GROUND: [L1] Matthew 1:20 'for that which is conceived in her is of the Holy Ghost' | [L2] gennethen (G1080) | [L3] Luke 1:35 'The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee' -- DECIDES [L4]: 'Matthew 1:20 names the Spirit as origin and Luke 1:35 confirms it without a human father.'";
  const singleQuoteRev =
    "'for that which is conceived in her is of the Holy Ghost' (Matthew 1:20) and 'The Holy Ghost shall come upon thee' (Luke 1:35) with gennethen (G1080)";
  const sqLay = scanPkgLayFourLayerProof(singleQuoteLine, KJV_MAP).filter(f => !f.trial);
  const sqFootFwd = countFootingLayerKinds(singleQuoteLine);
  const sqFootRev = countFootingLayerKinds(singleQuoteRev);
  const sqUnd = undOk(singleQuoteLine, 'both readings agree with the quoted rows');
  check(
    'AM-12',
    '4C supports apostrophe-safe single-quoted KJV verses across all 5 sites (including UND_L1_VERSE_QUOTE_RE)',
    sqLay.length === 0 &&
      sqFootFwd.includes('[L1]') &&
      sqFootFwd.includes('[L3]') &&
      sqFootRev.includes('[L1]') &&
      sqFootRev.includes('[L3]') &&
      sqUnd.ok &&
      sqUnd.has_l1,
    `lay=${sqLay.length}, fwd=${sqFootFwd.join('+')}, rev=${sqFootRev.join('+')}, und=${sqUnd.ok}`,
  );

  // 4E: Run 33 Opus Turn 14 G1 (`The block exhibits [L1] Matthew 1:19, [L2] aner and [L3] Genesis 4:1`)
  const opusTurn14Head =
    "CHALLENGER CONCEDED LINKS: 3 -- Premise 1: UNEXHIBITED (Commitment 5). Its pressed witnesses Luke 1:34 and Luke 1:35 are answered MISSES, while Matthew 1:18 is answered MEETS, since the [DR3] answer reads \"came together\" as the taking. The block exhibits [L1] Matthew 1:19, [L2] aner and [L3] Genesis 4:1, but it lacks the [L3] row giving the fact it fits on, Joseph's knowing of Mary.";
  const b7Cleaned = b7SegClean(opusTurn14Head);
  const b7RefsOut = b7GRefs(opusTurn14Head);
  check(
    'AM-13',
    '4E strips descriptive "The block exhibits [L1] ... [L3] ..." summaries in b7SegClean without dropping genuine counted refs',
    !b7RefsOut.has('matthew 1:19') &&
      !b7RefsOut.has('genesis 4:1') &&
      !b7RefsOut.has('matthew 1:18') &&
      b7RefsOut.has('luke 1:34') &&
      b7RefsOut.has('luke 1:35') &&
      !b7Cleaned.includes('Matthew 1:19'),
    `refs=${[...b7RefsOut].join(', ')}`,
  );

  // -------------------------------------------------------------------------
  // 5. Retry Scope (1B) & Enforcer-Dropped Silent Credit + silentRuleTags + Skip Gate (1C)
  // -------------------------------------------------------------------------
  const baseSeatOutcome: JudgeSeatOutcome = {
    seat: 'spark',
    pool_seat: 'spark',
    fam: 'openrouter',
    api_model: 'meta/muse-spark-1.3',
    role: 'panel',
    raw_text: 'DEFENSE STANDING: SELF-SUPPORTED\nCHALLENGE STANDING: SELF-SUPPORTED\nCONCEDED LINKS: 0\nCHALLENGER CONCEDED LINKS: 0\nRESULT: DEFENDER WINS',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    conversation_messages: [],
  };
  const sbItems3 = [
    { sid: 'S1', rule: 'E-RES', line: 'RESULT: DEFENDER WINS', why: 'check result' },
    { sid: 'S2', rule: 'E-ANS', line: 'ANSWER CHECK: Matthew 1:18 -- [DR3] -- MEETS', why: 'check answer' },
    { sid: 'S3', rule: 'E-HOLD', line: 'D1 vs C1: STANDS', why: 'check hold' },
  ];
  // Judge answers only S1, omits S2 & S3 -> Gate Enforcer grounding drops BOTH S2 & S3 (`groundedGateItems: []`)
  const sbOnlyS1 = 'SENDBACK: S1 || KEEP || Result stands on the text.';
  const droppedSilentRes = runRereadAndGate(
    baseSeatOutcome,
    sbItems3,
    sbOnlyS1,
    null,
    [],
    'ODV1-TEST-1C',
    'panel',
    { rounds: {}, groundedGateItems: [] },
  );
  // When NOT dropped (no groundedGateItems passed), silentRuleTags must ONLY name E-ANS, E-HOLD (NOT E-RES!)
  const ungroundedSilentRes = runRereadAndGate(
    baseSeatOutcome,
    sbItems3,
    sbOnlyS1,
    null,
    [],
    'ODV1-TEST-1C-TAGS',
    'panel',
    { rounds: {} },
  );
  check(
    'AM-14',
    '1C credits Enforcer-dropped silent Send-Back items (seated with drv_uncured=0) and scopes silentRuleTags strictly to actual silent items',
    droppedSilentRes.outcome.removed === false &&
      droppedSilentRes.outcome.drv_uncured === 0 &&
      ungroundedSilentRes.outcome.removed === true &&
      String(ungroundedSilentRes.outcome.removed_reason || '').includes('E-ANS') &&
      String(ungroundedSilentRes.outcome.removed_reason || '').includes('E-HOLD') &&
      !String(ungroundedSilentRes.outcome.removed_reason || '').includes('E-RES'),
    `droppedRem=${droppedSilentRes.outcome.removed}/${droppedSilentRes.outcome.drv_uncured}, reason=${ungroundedSilentRes.outcome.removed_reason}`,
  );

  // 1B + 1C integration via `stageRereadAndGate`:
  // (a) Omitted Send-Back items trigger single bounded `E-SENDBACK-RETRY` and recover seat!
  // (b) Already-disqualified judge skips Gate grounding & Gate LLM call completely (0 LLM calls)!
  const llmStagesCalled: string[] = [];
  const cpRetry = createInitialCheckpoint({
    topic: 'Test topic',
    defender: { engine: 'minimax4' },
    challenger: { engine: 'spark' },
    run_token: 'ODV1-TEST-1B',
  });
  cpRetry.stage_cursor = 'REREAD_AND_GATE';
  cpRetry.rounds = { CR1: 'Matthew 1:20', DR1: 'Luke 1:35' };
  cpRetry.panel_judgments = [
    { ...baseSeatOutcome, seat: 'spark', removed: false, drv_uncured: 0 },
    {
      ...baseSeatOutcome,
      seat: 'sol',
      removed: true,
      drv_uncured: 1,
      removed_reason: 'live cure item uncured [K-L4LEN]',
      drv_items: [{ rule: 'K-L4LEN', status: 'UNCURED', live: true }],
    },
  ];
  cpRetry.pending_sendback_results = [
    {
      seat: 'spark',
      sb_items: [{ sid: 'S1', rule: 'E-HOLD', line: 'D1 vs C1: STANDS', why: 'verify hold' }],
      sb_reply: 'No matching sendback line written at all.',
      sb_messages: [{ role: 'user', content: 'SENDBACK prompt' }],
      tail: '',
    },
    {
      seat: 'sol',
      sb_items: [{ sid: 'S1', rule: 'E-HOLD', line: 'D1 vs C1: STANDS', why: 'verify hold' }],
      sb_reply: 'No matching sendback line written at all.',
      sb_messages: [{ role: 'user', content: 'SENDBACK prompt' }],
      tail: '',
    },
  ];
  const mockTransports1B: OrchestratorTransports = {
    llm: {
      async call(req) {
        llmStagesCalled.push(`${req.stage}:${req.seat}`);
        if (req.stage.includes('SENDBACK_FORMAT_RETRY') && req.seat === 'spark') {
          return { text: 'SENDBACK: S1 || KEEP || Recovered on bounded retry.', finish_reason: 'stop' };
        }
        return { text: 'SENDBACK: S1 || KEEP || ok', finish_reason: 'stop' };
      },
    },
    db: {
      readJudgeOrder: async () => [],
      readActiveModels: async () => [],
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 1 }),
      recordDebateRowTokens: async () => ({}),
      recordDebateJudgment: async () => ({ recorded: true, truncated: false, operation: 'inserted' }),
      recordPanelSubstitution: async () => ({}),
      recordPanelAlternates: async () => ({}),
      recordEnforcerLog: async () => undefined,
      deriveDebateOutcome: async () => ({ panel_verdict: 'HELD', outcome: 'DEFENDER WINS', written: true }),
      recordReplayJudgments: async () => undefined,
    },
    drive: {
      createTextFile: async () => ({ fileId: 'drv-1', name: 'test.md' }),
    },
  };
  const afterReread = await stageRereadAndGate(cpRetry, mockTransports1B);
  const sparkAfter = afterReread.panel_judgments.find(j => j.seat === 'spark');
  const solAnyCalls = llmStagesCalled.filter(c => c.endsWith(':sol'));
  const sparkRetryCalls = llmStagesCalled.filter(c => c.includes('SENDBACK_FORMAT_RETRY') && c.endsWith(':spark'));
  check(
    'AM-15',
    '1B retries omitted Send-Back items (recovering spark) & 1C skips Retry/Gate grounding/LLM for already-disqualified seat (sol)',
    sparkRetryCalls.length === 1 &&
      sparkAfter?.removed === false &&
      sparkAfter?.drv_uncured === 0 &&
      solAnyCalls.length === 0,
    `calls=${JSON.stringify(llmStagesCalled)}, sparkRem=${sparkAfter?.removed}`,
  );

  // -------------------------------------------------------------------------
  // 6. Provider Timeout Telemetry (A6)
  // -------------------------------------------------------------------------
  const timeoutOutcome = parseJudgeSeatResponse(
    { seat: 'grok', fam: 'openrouter', api_model: 'x-ai/grok-4.7', role: 'judge' },
    'alternate',
    '',
    [],
    'error',
  );
  const garbageOutcome = parseJudgeSeatResponse(
    { seat: 'grok', fam: 'openrouter', api_model: 'x-ai/grok-4.7', role: 'judge' },
    'alternate',
    'some non-verdict prose',
    [],
    'stop',
  );
  check(
    'AM-16',
    'A6 sets verdict_tag=PROVIDER_TIMEOUT when raw_text is empty & finish_reason=error, keeping UNPARSEABLE for non-empty garbage',
    timeoutOutcome.verdict_tag === 'PROVIDER_TIMEOUT' &&
      timeoutOutcome.framework_verdict === 'PROVIDER_TIMEOUT' &&
      timeoutOutcome.removed === true &&
      garbageOutcome.verdict_tag === 'UNPARSEABLE',
    `timeout=${timeoutOutcome.verdict_tag}, garbage=${garbageOutcome.verdict_tag}`,
  );

  // -------------------------------------------------------------------------
  // 7. Checkpoint Cancel-Overwrite Guard (BUG-R33-13)
  // -------------------------------------------------------------------------
  let storedStatus = 'cancelled';
  let writeAttempts = 0;
  let lastPatchUrl = '';
  const cancelMockFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const method = String(init?.method || 'GET').toUpperCase();
    if (method === 'GET' && url.includes('select=status')) {
      return new Response(JSON.stringify([{ status: storedStatus }]), { status: 200 });
    }
    if (method === 'GET' && url.includes('select=checkpoint,status')) {
      return new Response(
        JSON.stringify([{ status: storedStatus, checkpoint: cpRetry }]),
        { status: 200 },
      );
    }
    writeAttempts++;
    if (method === 'PATCH') lastPatchUrl = url;
    return new Response(null, { status: 204 });
  }) as typeof fetch;

  const store = createSupabaseCheckpointStore({
    supabaseUrl: 'https://example.supabase.co',
    serviceRoleKey: 'svc-key',
    fetchImpl: cancelMockFetch,
  });
  await store.save('ODV1-CANCEL-1', cpRetry);
  const writesWhenCancelled = writeAttempts;
  const loadedCancelled = await store.load('ODV1-CANCEL-1');

  // When running, save uses conditional PATCH with `&status=neq.cancelled`
  storedStatus = 'running';
  await store.save('ODV1-CANCEL-1', cpRetry);
  const patchGuarded = lastPatchUrl.includes('status=neq.cancelled');

  // stepDebate, stagePersistAndDrive, and router /v1/debate/step all stop cleanly when cancelled
  storedStatus = 'cancelled';
  let persistCalled = false;
  let chainCalled = false;
  const cancelTransports: OrchestratorTransports = {
    ...mockTransports1B,
    db: {
      ...mockTransports1B.db,
      recordDebateRow: async () => {
        persistCalled = true;
        return { debate_id: 99 };
      },
    },
    checkpoints: store,
  };
  const steppedCancelled = await stepDebate({ ...cpRetry, stage_cursor: 'PERSIST_AND_DRIVE' }, cancelTransports);
  const persistedCancelled = await stagePersistAndDrive({ ...cpRetry, stage_cursor: 'PERSIST_AND_DRIVE' }, cancelTransports);
  const stepResp = await handleRequest(
    new Request('https://engine.test/v1/debate/step', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ run_token: 'ODV1-CANCEL-1', auto_chain: true }),
    }),
    {
      allowUnauthenticated: true,
      transports: cancelTransports,
      onAutoChain: () => {
        chainCalled = true;
      },
    },
  );
  const stepBody = (await stepResp.json()) as { status?: string; reason?: string; auto_chained?: boolean };
  check(
    'AM-17',
    'BUG-R33-13 cancel-overwrite guard skips save on cancelled, guards PATCH with status=neq.cancelled, and stops step/persist/chaining',
    writesWhenCancelled === 0 &&
      loadedCancelled?.cancelled === true &&
      loadedCancelled?.done === true &&
      patchGuarded &&
      steppedCancelled.cancelled === true &&
      persistedCancelled.cancelled === true &&
      !persistCalled &&
      !chainCalled &&
      stepBody.status === 'cancelled' &&
      stepBody.reason === 'run_cancelled' &&
      stepBody.auto_chained === false,
    `writesWhenCancelled=${writesWhenCancelled}, patchGuarded=${patchGuarded}, persistCalled=${persistCalled}, chainCalled=${chainCalled}, stepStatus=${stepBody.status}`,
  );

  // -------------------------------------------------------------------------
  // 8. Queue Display Timer Fix (Ruling 70, vercel-dashboard/public/queue.js)
  // -------------------------------------------------------------------------
  const queuePath = path.resolve('vercel-dashboard/public/queue.js');
  const queueSrc = fs.readFileSync(queuePath, 'utf8');
  let renderedQueue = '';
  const qCtx: Record<string, unknown> = {
    document: { getElementById: () => ({ innerHTML: '' }) },
    esc: (x: unknown) => String(x ?? ''),
    empty: () => '<p>empty</p>',
    listHTML: (h: string) => {
      renderedQueue = h;
    },
    fail: (e: unknown) => {
      throw e;
    },
    loadTab: () => undefined,
    rpc: () =>
      Promise.resolve({
        running: 1,
        finished_24h: 0,
        rows: [
          {
            topic: 'Ruling 70 Queue Timer',
            sides: 'MiniMax M4 defends',
            status: 'running',
            stage: 'PANEL_JUDGING',
            calls_done: 7,
            elapsed_min: 42,
            stage_updated_at: '14:05',
            stage_elapsed_min: 0,
            tz_label: 'CST',
            run_token: 'ODV1-Q-1',
            submitted_at: '2026-12-14 13:23',
          },
        ],
      }),
  };
  vm.createContext(qCtx);
  vm.runInContext(queueSrc, qCtx);
  await (qCtx.renderQueue as () => Promise<void>)();
  check(
    'AM-18',
    'Ruling 70 queue.js renders ONLY Total: Xm + Stage started HH:MM CST with zero resetting (0m) stage-age counter',
    renderedQueue.includes('Total: 42m') &&
      renderedQueue.includes('Stage started 14:05 CST') &&
      !renderedQueue.includes('(0m)') &&
      !renderedQueue.includes('stage updated') &&
      !renderedQueue.includes('42m elapsed'),
    `rendered=${renderedQueue.slice(0, 260)}`,
  );

  // -------------------------------------------------------------------------
  // 9. Adversarial Regression Guards (`#3422` DEF-AM-1..6 & `#3421` ADV-7i)
  // -------------------------------------------------------------------------
  // AM-19 (`DEF-AM-1`): embedded lead-in quote + 2-sentence >130c overrun MUST NOT truncate
  const defAm1Repro1A =
    'DECIDES [L4]: "How shall this be, seeing I know not a man?" Luke 1:34 is present indicative and therefore does not negate future conception within the espousal under Matthew 1:18.';
  const defAm1Repro1B =
    '[L4] "Matthew 1:20 names Joseph as husband and David\'s son." And furthermore this second sentence pushes the entire Layer 4 block well over 130 characters long!';
  const am19SpansA = extractLineL4Spans(defAm1Repro1A);
  const am19LayA = extractLayL4Text(defAm1Repro1A);
  const am19ParsedA = parseFourLayerWhy(defAm1Repro1A);
  const am19SpansB = extractLineL4Spans(defAm1Repro1B);
  const am19LayB = extractLayL4Text(defAm1Repro1B);
  const am19ParsedB = parseFourLayerWhy(defAm1Repro1B);
  check(
    'AM-19',
    'DEF-AM-1 preserves embedded verse lead-in quotes (165c) and catches 2-sentence >130c overruns (153c) across all 3 extractors',
    am19SpansA.length === 1 &&
      am19SpansA[0].measured.length === 165 &&
      am19LayA.length === 165 &&
      (am19ParsedA.l4 || '').length === 165 &&
      am19SpansB.length === 1 &&
      am19SpansB[0].measured.length > 130 &&
      am19LayB.length > 130 &&
      (am19ParsedB.l4 || '').length > 130,
    `1A=${am19SpansA[0]?.measured.length}/${am19LayA.length}/${(am19ParsedA.l4 || '').length}, 1B=${am19SpansB[0]?.measured.length}/${am19LayB.length}/${(am19ParsedB.l4 || '').length}`,
  );

  // AM-20 (`DEF-AM-2`): `CHANGE TO: || <line> || <why>` on BOTH Send-Back and Gate
  const am20Sb = parseSendBackReply(
    'SENDBACK: S5 || CHANGE TO: || KEYSTONE: D6 -- BROKEN -- footed on Romans 1:3 || Reason for S5.',
  );
  const am20Gate = gateRead(
    'GATE: G1 || CHANGE TO: || KEYSTONE: D6 -- BROKEN -- footed on Romans 1:3 || Reason for G1.',
  );
  check(
    'AM-20',
    'DEF-AM-2 parses combined colon+double-pipe CHANGE TO: || <line> || <why> on both Send-Back and Gate',
    am20Sb.S5?.ans === 'CHANGE' &&
      am20Sb.S5?.to === 'KEYSTONE: D6 -- BROKEN -- footed on Romans 1:3' &&
      am20Sb.S5?.why === 'Reason for S5.' &&
      am20Gate.G1?.ans === 'CHANGE' &&
      am20Gate.G1?.to === 'KEYSTONE: D6 -- BROKEN -- footed on Romans 1:3' &&
      am20Gate.G1?.why === 'Reason for G1.',
    `S5=${JSON.stringify(am20Sb.S5)}, G1=${JSON.stringify(am20Gate.G1)}`,
  );

  // AM-21 (`DEF-AM-3`): single-pipe tail splitter preserves `| NOT HELD` and `| DECIDES [L4]:`
  const am21Sb = parseSendBackReply(
    [
      'SENDBACK: S1 | CHANGE TO: DEFENDER | [CR3] | "quote words here" | NOT HELD',
      'SENDBACK: S2 | CHANGE TO: [L1] Matthew 1:18 "found with child" | DECIDES [L4]: Joseph is named husband before birth.',
      'SENDBACK: S3 | CHANGE TO: DEFENDER | [CR3] | "quote words here" | NOT HELD | Corrected concession wording.',
    ].join('\n'),
  );
  check(
    'AM-21',
    'DEF-AM-3 splitSafeSinglePipeTail protects verdict tokens (| NOT HELD) and | DECIDES [L4]: while still splitting real reason tails',
    am21Sb.S1?.to === 'DEFENDER | [CR3] | "quote words here" | NOT HELD' &&
      am21Sb.S1?.why === '' &&
      am21Sb.S2?.to === '[L1] Matthew 1:18 "found with child" | DECIDES [L4]: Joseph is named husband before birth.' &&
      am21Sb.S2?.why === '' &&
      am21Sb.S3?.to === 'DEFENDER | [CR3] | "quote words here" | NOT HELD' &&
      am21Sb.S3?.why === 'Corrected concession wording.',
    `S1=${JSON.stringify(am21Sb.S1)}, S2=${JSON.stringify(am21Sb.S2)}, S3=${JSON.stringify(am21Sb.S3)}`,
  );

  // AM-22 (`DEF-AM-4`): multi-line `CHANGE TO:\n<line>` retry overlay & grade-lock verification
  const am22Orig = [
    'SENDBACK: S1 || KEEP || Kept cleanly.',
    'SENDBACK: S2 || CHANGE TO: KEYSTONE: D6 -- BROKEN -- overlength sentence || Orig reason.',
  ].join('\n');
  const am22RetryGood =
    'SENDBACK: S2 || CHANGE TO:\nKEYSTONE: D6 -- BROKEN -- shortened sentence || Shortened reason.';
  const am22RetryFlip =
    'SENDBACK: S2 || CHANGE TO:\nKEYSTONE: D6 -- STANDS -- flipped grade || Flipped reason.';
  const am22Overlay = overlayItemReplyLines(am22Orig, am22RetryGood, 'SENDBACK', new Set(['S2']));
  const am22GoodGl = overlayGradeLockedFormatRetry(
    am22Orig,
    am22RetryGood,
    'SENDBACK',
    new Set(['S2']),
    new Set(['S2']),
  );
  const am22FlipGl = overlayGradeLockedFormatRetry(
    am22Orig,
    am22RetryFlip,
    'SENDBACK',
    new Set(['S2']),
    new Set(['S2']),
  );
  const am22ParsedGood = parseSendBackReply(am22GoodGl.merged);
  check(
    'AM-22',
    'DEF-AM-4 preserves multi-line CHANGE TO:\\n<line> continuation in overlayItemReplyLines & enforces grade lock in overlayGradeLockedFormatRetry',
    am22Overlay.includes('KEYSTONE: D6 -- BROKEN -- shortened sentence') &&
      am22GoodGl.rejectedGradeFlips.length === 0 &&
      am22ParsedGood.S2?.to === 'KEYSTONE: D6 -- BROKEN -- shortened sentence' &&
      am22FlipGl.rejectedGradeFlips.length === 1 &&
      am22FlipGl.merged === am22Orig,
    `goodFlips=${am22GoodGl.rejectedGradeFlips.length}, s2To=${am22ParsedGood.S2?.to}, flipCount=${am22FlipGl.rejectedGradeFlips.length}`,
  );

  // AM-23 (`DEF-AM-5`): adverb-modified bare-article prose mention `The [L4] now sits at 112 chars.`
  const am23Line =
    '[L4] "Matthew 1:20 grounds Joseph\'s role in divine command." The [L4] now sits at 112 chars.';
  const am23Spans = extractLineL4Spans(am23Line);
  check(
    'AM-23',
    'DEF-AM-5 skips adverb-modified prose mention "The [L4] now sits at 112 chars."',
    isInlineProseL4Mention('The ', ' now sits at 112 chars.') === true &&
      am23Spans.length === 1 &&
      am23Spans[0].measured === "Matthew 1:20 grounds Joseph's role in divine command.",
    `spans=${JSON.stringify(am23Spans)}`,
  );

  // AM-24 (`DEF-AM-6(a)` + `DEF-AM-6(b)`): colon single-pipe tail AND OT uppercase `LORD'S` apostrophe
  const am24Sb = parseSendBackReply(
    'S7: CHANGE TO: KEYSTONE: D6 -- BROKEN -- concise line | Reason after single pipe.',
  );
  const am24Kjv = new Map<string, string>([
    [
      '1 Samuel 24:6',
      "And he said unto his men, The LORD forbid that I should do this thing unto my master, the LORD'S anointed, to stretch forth mine hand against him, seeing he is the anointed of the LORD.",
    ],
    [
      '1 Samuel 26:9',
      "And David said to Abishai, Destroy him not: for who can stretch forth his hand against the LORD'S anointed, and be guiltless?",
    ],
  ]);
  const am24Line = `[L1] 1 Samuel 24:6 'the LORD'S anointed, to stretch forth mine hand against him' | [L2] mashiyach (H4899) | [L3] 1 Samuel 26:9 'against the LORD'S anointed, and be guiltless' | [L4] Both verses bar harm against 'the LORD'S anointed' directly.`;
  const am24Proof = scanPkgLayFourLayerProof(am24Line, am24Kjv);
  const am24Footing = countFootingLayerKinds(am24Line);
  const am24Und = undOk(
    `[L1] 1 Samuel 24:6 'the LORD'S anointed' -- both readings agree with the text.`,
    'Record leaves open the sequence.',
  );
  check(
    'AM-24',
    'DEF-AM-6 splits colon-headed single-pipe reason tail AND preserves OT uppercase LORD\'S inside single-quoted verses',
    am24Sb.S7?.to === 'KEYSTONE: D6 -- BROKEN -- concise line' &&
      am24Sb.S7?.why === 'Reason after single pipe.' &&
      am24Proof.length === 0 &&
      am24Footing.includes('[L1]') &&
      am24Footing.includes('[L2]') &&
      am24Footing.includes('[L3]') &&
      am24Und.ok === true,
    `S7=${JSON.stringify(am24Sb.S7)}, proof=${JSON.stringify(am24Proof)}, footing=${am24Footing.join('+')}, und=${am24Und.ok}`,
  );

  // AM-25 (`ADV-7i`): single-quoted `[L4]` with internal apostrophe + trailing explicit meta-commentary
  const am25Line =
    "[L4] 'The defender's premise rests on Joseph's house.' This sentence is under 130 characters.";
  const am25Spans = extractLineL4Spans(am25Line);
  const am25Lay = extractLayL4Text(am25Line);
  const am25Parsed = parseFourLayerWhy(am25Line);
  const am25Expected = "The defender's premise rests on Joseph's house.";
  check(
    'AM-25',
    'ADV-7i trims single-quoted [L4] with internal apostrophes + explicit trailing meta-commentary consistently across all 3 extractors',
    am25Spans.length === 1 &&
      am25Spans[0].measured === am25Expected &&
      am25Lay === am25Expected &&
      am25Parsed.l4 === am25Expected,
    `spans=${am25Spans[0]?.measured}, lay=${am25Lay}, parsed=${am25Parsed.l4}`,
  );

  // -------------------------------------------------------------------------
  // 9. Wave AM Stage 2 + #3459 DeepSeek Judge Activation Tests (AM-26..AM-32)
  // -------------------------------------------------------------------------

  // AM-26 (#9 two-strike rd386 HELD branch fix): COLLAPSED defender cannot win on HELD
  const rdCollapsedProp = rd386({
    verdict: 'HELD',
    dst: 'COLLAPSED',
    cst: 'PROP-DEPENDENT',
    cd: 2,
    cc: 1,
    col: [],
  });
  const rdCollapsedChBroken = rd386({
    verdict: 'HELD',
    dst: 'COLLAPSED',
    cst: 'SELF-SUPPORTED',
    cd: 2,
    cc: 0,
    col: [{ link: 'D1 vs C1', grade: 'CHALLENGER LINK BROKEN' }],
  });
  const rdSelfSupportedProp = rd386({
    verdict: 'HELD',
    dst: 'SELF-SUPPORTED',
    cst: 'PROP-DEPENDENT',
    cd: 0,
    cc: 1,
    col: [],
  });
  check(
    'AM-26',
    '#9 two-strike rd386 fix bars COLLAPSED defender from DEFENDER WINS on HELD (yields UNDERDETERMINED) while preserving SELF-SUPPORTED win',
    rdCollapsedProp.word === 'UNDERDETERMINED' &&
      String(rdCollapsedProp.why || '').includes('DEFENSE STANDING is COLLAPSED') &&
      rdCollapsedChBroken.word === 'UNDERDETERMINED' &&
      rdSelfSupportedProp.word === 'DEFENDER WINS',
    `cProp=${rdCollapsedProp.word}, cChB=${rdCollapsedChBroken.word}, ssProp=${rdSelfSupportedProp.word}`,
  );

  // AM-27 (Item 3 DIFFERENT POINT Gate parser + evaluation)
  const dpReply =
    'GATE: G1 || DIFFERENT POINT: the press holds "before they came together"; my ground uses "she was found with child of the Holy Ghost" || Distinct clause in Matthew 1:18.';
  const dpParsed = gateRead(dpReply);
  const dpEval = gateEvaluateReply(
    'CONCEDED LINKS: 1 -- Premise 1 UNEXHIBITED.',
    [
      {
        gid: 'G1',
        kind: 'SELF-CONTRADICTION',
        src: 'E-GATE B',
        key: 'B7|D|1',
        lines: ['CONCEDED LINKS: 1 -- Premise 1 UNEXHIBITED.'],
        live: true,
        b7: {
          side: 'DEFENDER',
          n: 1,
          refs: ['matthew 1:18'],
          verses: 'Matthew 1:18',
          round: 'CR',
          entry: 'Premise 1 UNEXHIBITED on Matthew 1:18',
          seg: 'Premise 1 UNEXHIBITED',
          means: ['before they came together bars union'],
          ac: ['ANSWER CHECK: Matthew 1:18 -- [CR3] -- MEETS'],
        },
      },
    ],
    dpReply,
    { CR1: 'Matthew 1:18', DR1: 'Matthew 1:18' },
  );
  check(
    'AM-27',
    'Item 3 parses and evaluates GATE DIFFERENT POINT replies cleanly on E-GATE B items',
    dpParsed.G1?.ans === 'DIFFERENT_POINT' &&
      dpEval.res.length === 1 &&
      dpEval.res[0].cured === true &&
      dpEval.res[0].why.includes('DIFFERENT POINT'),
    `parsed=${JSON.stringify(dpParsed.G1)}, eval=${JSON.stringify(dpEval.res[0])}`,
  );

  // AM-28 (#2/#22/#23 shared constants & cap-detector sync)
  const capL4Msg = `[L4] is 145 chars. ${L4_MAX_CHARS_RULE}`;
  const capL3Msg = `[L3] has 7 verses. ${L3_MAX_VERSES_RULE}`;
  check(
    'AM-28',
    '#2/#22/#23 cap detectors match BOTH new L4/L3 rule strings and legacy cap strings',
    isMechanicalValidatorRejection(capL4Msg) === true &&
      isMechanicalValidatorRejection(capL3Msg) === true &&
      isMechanicalCapOnlyRejection(capL4Msg) === true &&
      isMechanicalCapOnlyRejection(capL3Msg) === true &&
      isMechanicalCapOnlyRejection('[L3] exceeds 6-verse maximum (7 verses)') === true,
    `l4=${isMechanicalCapOnlyRejection(capL4Msg)}, l3=${isMechanicalCapOnlyRejection(capL3Msg)}`,
  );

  // AM-29 (#13/#28 1:1 barred list sync + #25 OPEN: field protection)
  const openLine =
    'D1 vs C1 (Matthew 1:18): UNDERDETERMINED -- GROUND: [L1] Matthew 1:18 "before they came together" | [L3] Luke 1:35 "The Holy Ghost shall come upon thee" | [L4] Both verses state divine conception before marital union. -- OPEN: whether the espousal period included cohabitation; both readings remain open.';
  const openSpans = extractLineL4Spans(openLine);
  const openParsed = parseFourLayerWhy(openLine);
  const openUnd = undOk(openLine);
  const barredAllListed =
    BARRED_L4_PHRASE_ENTRIES.length === L4_BAR_RESTATEMENT_RES.length &&
    BARRED_L4_PHRASE_ENTRIES.every(e => BARRED_L4_PHRASES_TEXT.includes(e.label));
  check(
    'AM-29',
    '#13/#28 barred list matches code 1:1 AND #25 OPEN: terminates [L4] cleanly without trapping judge OPEN: lines',
    barredAllListed &&
      openUnd.ok === true &&
      openSpans.length === 1 &&
      !openSpans[0].measured.includes('OPEN:') &&
      !openSpans[0].measured.includes('both readings remain open') &&
      Boolean(openParsed.l4 && !openParsed.l4.includes('OPEN:')),
    `barred=${barredAllListed}, und=${openUnd.ok}, l4=${openSpans[0]?.measured}`,
  );

  // AM-30 (#30 Operator Mantra on ALL 5 judge surfaces + Enforcer, draft patches intact, Plain csys locked)
  const qrAsks = buildQrAskRequests([{ seat: 'sol', messages: [] }]);
  const qrFollow = buildQrFollowUpRequests(
    [{ seat: 'sol', messages: [{ role: 'user', content: 'transcript' }] }],
    [{ n: 1, judge: 'sol', side: 'defender', round: 'CR1', quote: 'Matthew 1:18 quote words', question: 'Q?', answer: 'A.', new_verses: [] }],
  );
  const faMsgs = buildFactualAppealPrompt('Test topic', {
    seat: 'sol',
    total_submitted: 0,
    accepted_claims: [],
    rejected_claims: [],
    by_side: { defender: { submitted: 0, accepted: 0, rejected: 0 }, challenger: { submitted: 0, accepted: 0, rejected: 0 } },
    should_call_judge: true,
  });
  const draftPatched = applyDraftRulebookPatches(`${PANEL_METHOD_TOP}\n\n${PANEL_JUDGE_SYS_BASE}`);
  const plainInit = buildInitSystemPrompts({
    topic: 'Verification probe topic',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: '\n\nACTIVE DRIFT GUARDS:\n[GUARD #8 CRITICAL] Biological Father',
    conclusionsText: 'HELD CONCLUSIONS (LIVE RECORD):\nS-32 [SIGHT/SEALED]: sample',
    tensionsText: '',
  });
  const plainCsysSha16 = crypto.createHash('sha256').update(plainInit.csys, 'utf8').digest('hex').slice(0, 16);
  check(
    'AM-30',
    '#30 operator mantra is served verbatim on all judge surfaces + Enforcer, draft anchors pass, and Plain csys stays locked (9419 B / 4ca698a297489964)',
    PANEL_POSTURE_PROMPT.includes(JUDGE_ENFORCER_OPERATOR_MANTRA) &&
      PANEL_METHOD_TOP.includes(JUDGE_ENFORCER_OPERATOR_MANTRA) &&
      qrAsks[0].messages[qrAsks[0].messages.length - 1].content.includes(JUDGE_ENFORCER_OPERATOR_MANTRA) &&
      qrFollow[0].messages[qrFollow[0].messages.length - 1].content.includes(JUDGE_ENFORCER_OPERATOR_MANTRA) &&
      faMsgs[0].content.includes(JUDGE_ENFORCER_OPERATOR_MANTRA) &&
      ENFORCER_FOLLOWUP_SYS.includes(JUDGE_ENFORCER_OPERATOR_MANTRA) &&
      JUDGE_ENFORCER_SYS.includes(JUDGE_ENFORCER_OPERATOR_MANTRA) &&
      draftPatched.includes('PARTIAL-3:') &&
      Buffer.byteLength(plainInit.csys, 'utf8') === 9419 &&
      plainCsysSha16 === '4ca698a297489964' &&
      !plainInit.csys.includes('##my mind is my own.'),
    `plainLen=${Buffer.byteLength(plainInit.csys, 'utf8')}, plainSha=${plainCsysSha16}`,
  );

  // AM-31 (#3459 DeepSeek judge activation: passes stageAcceptPosture + stageResolveSeats + Enforcer exclusion + preflight_providers.mjs)
  const cpDs = createInitialCheckpoint({
    topic: 'DeepSeek seat test',
    defender: { engine: 'minimax4' },
    challenger: { engine: 'spark' },
    run_token: 'ODV1-TEST-DS',
  });
  cpDs.stage_cursor = 'ACCEPT_POSTURE';
  cpDs.flags.lazy_accept = false;
  cpDs.judge_order = ['sol', 'neon', 'deepseek', 'grok'];
  cpDs.model_catalog = [
    { seat: 'minimax4', fam: 'minimax', api_model: 'MiniMax-M4', role: 'debater', active: true, max_tokens: 16000 },
    { seat: 'spark', fam: 'meta', api_model: 'muse-spark-1.3', role: 'debater', active: true, max_tokens: 16000 },
    { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', role: 'judge', active: true, max_tokens: 16000 },
    { seat: 'sol62', fam: 'openai', api_model: 'gpt-6.2-sol', role: 'enforcer', active: true, max_tokens: 16000 },
    { seat: 'ergo', fam: 'bedrock', api_model: 'global.amazon.ergo-1.0', role: 'judge', active: true, max_tokens: 16000 },
    { seat: 'neon', fam: 'gemini', api_model: 'gemini-4-neon', role: 'judge', active: true, max_tokens: 16000 },
    { seat: 'deepseek', fam: 'deepseek', api_model: 'deepseek-flash', role: 'judge', active: true, max_tokens: 16000 },
    { seat: 'grok', fam: 'grok', api_model: 'grok-4.7', role: 'judge', active: true, max_tokens: 16000 },
  ];
  const postureSeenSeats: string[] = [];
  const dsPostureTransports: OrchestratorTransports = {
    ...mockTransports1B,
    llm: {
      async call(req) {
        postureSeenSeats.push(req.seat);
        if (req.stage.includes('ENFORCER')) {
          return {
            text: 'Commitment E1: record only.\nCommitment E2: KJV.\nCommitment E3: 4L.\nCommitment E4: tensions.\nCommitment E5: equal.\nCommitment E6: format.\nI ACCEPT THIS ENFORCER POSTURE AND WILL BE HELD TO IT.',
            finish_reason: 'stop',
          };
        }
        const cLines = POSTURE_HEADS.map(
          (h, idx) =>
            `${h} I commit to uphold commitment ${idx + 1} strictly from the quoted 1611 KJV record without outside assumptions.`,
        ).join('\n');
        return {
          text: `${cLines}\nI ACCEPT THIS POSTURE AND WILL BE HELD TO IT.`,
          finish_reason: 'stop',
        };
      },
    },
  };
  const dsAfterPosture = await stageAcceptPosture(cpDs, dsPostureTransports);
  const dsResolved = stageResolveSeats(dsAfterPosture);
  const seatedJudgeNames = (dsResolved.seats?.judges || []).map(p => p.seat);
  const dsPreflightSrc = fs.readFileSync(path.resolve(process.cwd(), 'tools', 'preflight_providers.mjs'), 'utf8');
  check(
    'AM-31',
    '#3459 deepseek passes stageAcceptPosture and stageResolveSeats as panel judge, stays excluded from enforcer rosters, and is active in preflight_providers.mjs',
    postureSeenSeats.includes('deepseek') &&
      dsAfterPosture.posture_accepted.deepseek === true &&
      seatedJudgeNames.includes('deepseek') &&
      !(PRIMARY_ENFORCER_ROSTER as readonly string[]).includes('deepseek') &&
      !(BACKUP_ENFORCER_ROSTER as readonly string[]).includes('deepseek') &&
      dsPreflightSrc.includes("deepseek: { provider: 'deepseek', model: 'deepseek-flash' }"),
    `posture=${dsAfterPosture.posture_accepted.deepseek}, judges=${JSON.stringify(seatedJudgeNames)}`,
  );

  // AM-32 (Option A #5/#24 6-word floor removed + 2 Held Open Decisions + Item 1/4 lock checks)
  const concise4WordL4 = checkSubstantiveL4Inference('Joseph took his wife.');
  const emptyL4Chk = checkSubstantiveL4Inference('   ');
  const conciseCureL4 = evaluateCureReplySubstance(
    [{ rule: 'K-L4LEN', side: 'JUDGE', link: '[L4] line #1', line: 'D1: [L4] too long...', why: 'K-L4LEN' }],
    'K-L4LEN ([L4] line #1): [L4] Joseph took his wife.',
    {},
  );
  check(
    'AM-32',
    'Option A (#5/#24) removes 6-word [L4] floor (accepts concise 4-word [L4], rejects empty [L4]), removes false K-F TRIAL label (S1), and holds K-FC/K-FF/K-P/K-R untouched',
    !PANEL_JUDGE_SYS_BASE.includes('K-F, a TRIAL check') &&
      PANEL_JUDGE_SYS_BASE.includes('a forced-link grade without the three quotations is returned for cure.') &&
      PANEL_JUDGE_SYS_BASE.includes('K-FC, a TRIAL check') &&
      PANEL_JUDGE_SYS_BASE.includes('K-FF, a TRIAL check') &&
      PANEL_JUDGE_SYS_BASE.includes('K-P, a TRIAL check') &&
      PANEL_JUDGE_SYS_BASE.includes('K-R, a TRIAL check') &&
      !PANEL_JUDGE_SYS_BASE.includes('K-UNX') &&
      !PANEL_JUDGE_SYS_BASE.includes('judge_fix8') &&
      PANEL_JUDGE_SYS_BASE.includes(
        'Layers 1 to 3 are there only to justify Layer 4. [L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.',
      ) &&
      concise4WordL4.ok === true &&
      emptyL4Chk.ok === false &&
      emptyL4Chk.reason === '[L4] absent' &&
      conciseCureL4.items[0]?.status === 'CURED',
    `4word=${concise4WordL4.ok}, empty=${emptyL4Chk.reason}, cure=${conciseCureL4.items[0]?.status}`,
  );

  // AM-33 (`DEF-AM2-1` / `DEF-FJ-1`): Item 8 prose labels mapped cleanly across #10, #13, #20 & draft patches
  const stripParserRoundTokens = (s: string): string =>
    s.replace(/LINK ROUND (?:FORFEITED|LET STAND):/g, '');
  const contradictionBuild = buildJudgeContradictionRequests({
    rounds: { CR1: 'c1', DR1: 'd1', CR4: 'c4', DR4: 'd4' },
    enforcer: { api_model: 'gpt-6.2-sol' },
    judgments: [],
  });
  const contradictionUserPrompt = String(contradictionBuild.user_prompt || '');
  const staleProseLabelRe = /(?:link|close|closing)[\s-]+rounds?|\bround\s+[1-4]\b/i;
  check(
    'AM-33',
    'DEF-AM2-1 (#10/#13/#20) eliminates all non-token link/close/closing round & round 1-4 prose labels while preserving LINK ROUND FORFEITED/LET STAND',
    !staleProseLabelRe.test(stripParserRoundTokens(PANEL_JUDGE_SYS_BASE)) &&
      !staleProseLabelRe.test(JUDGE_ENFORCER_RULES) &&
      !staleProseLabelRe.test(stripParserRoundTokens(draftPatched)) &&
      !staleProseLabelRe.test(contradictionUserPrompt) &&
      PANEL_JUDGE_SYS_BASE.includes('LINK ROUND FORFEITED: CHALLENGER') &&
      PANEL_JUDGE_SYS_BASE.includes('LINK ROUND FORFEITED: DEFENDER') &&
      draftPatched.includes('LINK ROUND LET STAND: CHALLENGER'),
    `#10=${staleProseLabelRe.test(stripParserRoundTokens(PANEL_JUDGE_SYS_BASE))}, #13=${staleProseLabelRe.test(JUDGE_ENFORCER_RULES)}, #20=${staleProseLabelRe.test(contradictionUserPrompt)}`,
  );

  // AM-34 (`DEF-AM2-2` / `DEF-FC-1`): `[L3] MAX 6 verses.` triggers `failed cap check (E-4L)` (NOT `four-layer check`) in gateEvaluateReply
  const l3CapRounds = {
    CR1:
      'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." ' +
      'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" ' +
      'Luke 1:35 "The Holy Ghost shall come upon thee" ' +
      'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." ' +
      'Matthew 1:24 "took unto him his wife" ' +
      'Matthew 1:25 "And knew her not till she had brought forth her firstborn son" ' +
      'Romans 1:3 "made of the seed of David according to the flesh" ' +
      'Galatians 4:4 "God sent forth his Son, made of a woman"',
    DR1: 'Luke 2:48 "thy father and I have sought thee sorrowing."',
  };
  const l3CapKjv = new Map<string, string>([
    ['matthew 1:18', 'before they came together, she was found with child of the Holy Ghost.'],
    ['luke 1:34', 'Then said Mary unto the angel, How shall this be, seeing I know not a man?'],
    ['luke 1:35', 'The Holy Ghost shall come upon thee'],
    ['matthew 1:20', 'for that which is conceived in her is of the Holy Ghost.'],
    ['matthew 1:24', 'took unto him his wife'],
    ['matthew 1:25', 'And knew her not till she had brought forth her firstborn son'],
    ['romans 1:3', 'made of the seed of David according to the flesh'],
    ['galatians 4:4', 'God sent forth his Son, made of a woman'],
    ['luke 2:48', 'thy father and I have sought thee sorrowing.'],
  ]);
  const l3SevenVerseReply =
    'GATE: G1 || CHANGE TO: KEYSTONE: D6 -- BROKEN -- [L1] Matthew 1:18 "before they came together" | ' +
    '[L3] Luke 1:34 "How shall this be"; Luke 1:35 "The Holy Ghost shall come upon thee"; ' +
    'Matthew 1:20 "conceived in her is of the Holy Ghost"; Matthew 1:24 "took unto him his wife"; ' +
    'Matthew 1:25 "knew her not"; Romans 1:3 "seed of David"; Galatians 4:4 "made of a woman" | ' +
    '[L4] The seven quoted witnesses establish divine conception before union. || Over-cap L3 test.';
  const l3CapEval = gateEvaluateReply(
    'KEYSTONE: D6 -- STANDS -- orig',
    [{ gid: 'G1', kind: 'KEYSTONE', src: 'E-KEY', key: 'KEYSTONE', lines: ['KEYSTONE: D6 -- STANDS -- orig'], live: true }],
    l3SevenVerseReply,
    l3CapRounds,
    undefined,
    l3CapKjv,
  );
  check(
    'AM-34',
    'DEF-AM2-2 ([L3] MAX 6 verses cap regex outside \\b) labels 7-verse [L3] gate rejection as failed cap check (E-4L)',
    l3CapEval.res.length === 1 &&
      l3CapEval.res[0].cured === false &&
      l3CapEval.res[0].why.includes('failed cap check (E-4L)') &&
      l3CapEval.res[0].why.includes(L3_MAX_VERSES_RULE),
    `why=${l3CapEval.res[0]?.why}`,
  );

  // AM-35 (`DEF-AM2-3` / `DEF-FC-2`): Ergo APPROVE boilerplate tightened -- ZERO FPs on benign stored lines
  const ergoBenignSamples = [
    '[L4] The passage leaves the stated source untouched.',
    '[L4] The reading leaves the virgin pregnancy and its stated cause unexplained.',
    '[L4] The objection leaves the origin word unaccounted for.',
    '[L4] The text leaves the father named.',
    '[L4] The verse leaves both sons named.',
  ];
  const ergoBlockedSamples = [
    '[L4] Matthew 1:18 does not exclude the challenger timeline.',
    '[L4] The verse does not force a single sense.',
    '[L4] The text does not settle the dispute.',
    '[L4] The record leaves the question open.',
    '[L4] The passage leaves both readings open.',
    '[L4] Both readings agree on this clause.',
  ];
  const ergoBenignFps = ergoBenignSamples.filter(s => detectErgoApproveBothReadingsBoilerplate(s).matched);
  const ergoBlockedMisses = ergoBlockedSamples.filter(s => !detectErgoApproveBothReadingsBoilerplate(s).matched);
  check(
    'AM-35',
    'DEF-AM2-3 tightens ERGO_APPROVE_BOTH_READINGS_RE with 0 FPs on benign stored [L4] lines and 100% catch on stated boilerplate',
    ergoBenignFps.length === 0 && ergoBlockedMisses.length === 0,
    `benignFps=${JSON.stringify(ergoBenignFps)}, blockedMisses=${JSON.stringify(ergoBlockedMisses)}`,
  );

  // AM-36 (`DEF-AM2-4` / `DEF-FC-3`): DIFFERENT POINT fail-open closed, E-GATE B7 prompt, grade-lock, and multi-line support
  const dpFailOpenReply =
    'GATE: G1 || DIFFERENT POINT: the press is totally different || [L1] Matthew 1:18 "before they came together" | [L3] Luke 1:35 "The Holy Ghost shall come upon thee" | [L4] Distinct clauses.';
  const dpFailOpenEval = gateEvaluateReply(
    'CONCEDED LINKS: 1 -- Premise 1 UNEXHIBITED.',
    [
      {
        gid: 'G1',
        kind: 'SELF-CONTRADICTION',
        src: 'E-GATE B7',
        key: 'B7|D|1',
        lines: ['CONCEDED LINKS: 1 -- Premise 1 UNEXHIBITED.'],
        live: true,
        b7: {
          side: 'DEFENDER',
          n: 1,
          refs: ['matthew 1:18'],
          verses: 'Matthew 1:18',
          round: 'CR',
          entry: 'Premise 1 UNEXHIBITED on Matthew 1:18',
          seg: 'Premise 1 UNEXHIBITED',
          means: ['before they came together bars union'],
          ac: ['ANSWER CHECK: Matthew 1:18 -- [CR3] -- MEETS'],
        },
      },
    ],
    dpFailOpenReply,
    l3CapRounds,
    undefined,
    l3CapKjv,
  );
  const b7GatePrompt = buildGateUserPrompt(
    [
      {
        gid: 'G1',
        kind: 'SELF-CONTRADICTION',
        src: 'E-GATE B7',
        why: 'Late Gate B7 check',
        lines: ['CONCEDED LINKS: 1 -- Premise 1 UNEXHIBITED.'],
        four_layer_ok: true,
      },
    ],
    true,
    true,
  );
  const dpGlSig = extractGradeLockSignature(
    'GATE: G1 || DIFFERENT POINT: the press holds "a b"; my ground uses "c d" || [L4] Short.',
  );
  const dpOrigGl =
    'GATE: G1 || DIFFERENT POINT: the press holds "before they came together"; my ground uses "found with child" || Long [L4]';
  const dpFlipAttempt =
    'GATE: G1 || CHANGE TO: CONCEDED LINKS: 0 -- none. || Short [L4].';
  const dpGlRes = overlayGradeLockedFormatRetry(dpOrigGl, dpFlipAttempt, 'GATE', new Set(['G1']), new Set(['G1']));
  const dpMultilineText =
    'GATE: G1 || DIFFERENT POINT:\nthe press holds "before they came together"; my ground uses "she was found with child of the Holy Ghost" || Distinct clause.';
  const dpMultilineParsed = gateRead(dpMultilineText);
  const dpMultilineOverlay = overlayItemReplyLines(
    'GATE: G1 || DIFFERENT POINT: old || old',
    dpMultilineText,
    'GATE',
    new Set(['G1']),
  );
  check(
    'AM-36',
    'DEF-AM2-4 closes DIFFERENT POINT fail-open on bare a.to, emits prompt for E-GATE B7, enforces grade-lock, and parses multi-line DIFFERENT POINT',
    dpFailOpenEval.res[0]?.cured === false &&
      b7GatePrompt.includes('DIFFERENT POINT:') &&
      dpGlSig.decision === 'DIFFERENT_POINT' &&
      dpGlSig.grade === 'DIFFERENT_POINT' &&
      dpGlRes.rejectedGradeFlips.length === 1 &&
      dpGlRes.merged === dpOrigGl &&
      dpMultilineParsed.G1?.ans === 'DIFFERENT_POINT' &&
      dpMultilineParsed.G1?.to.includes('before they came together') &&
      dpMultilineParsed.G1?.why === 'Distinct clause.' &&
      dpMultilineOverlay.includes('before they came together'),
    `failOpenCured=${dpFailOpenEval.res[0]?.cured}, b7Prompt=${b7GatePrompt.includes('DIFFERENT POINT:')}, glFlips=${dpGlRes.rejectedGradeFlips.length}, mlTo=${dpMultilineParsed.G1?.to}`,
  );

  // AM-37 (`DEF-AM2-5` / `DEF-FC-4`): BARRED_L4_PHRASE_ENTRIES bidirectional 1:1 parity
  const forwardBarProbes = [
    'The verse does not establish this reading.',
    'The verse does not defeat this reading.',
    'The text does not refute the defense chain.',
    'Both affirm the Davidic line.',
    'The judge weighs one reading alongside another.',
    'Matthew 1:25 supports one side while fitting the other.',
  ];
  const forwardMisses = forwardBarProbes.filter(p => !L4_BAR_RESTATEMENT_RES.some(re => re.test(p)));
  const benignFactualNeg = checkSubstantiveL4Inference(
    'Conceding one proposed pedigree does not establish a contradiction or refute origin testimony.',
  );
  const reverseLabelsPresent =
    BARRED_L4_PHRASES_TEXT.includes('fixes/rules out/settles/decides/establishes/proves/compels/eliminates neither') &&
    BARRED_L4_PHRASES_TEXT.includes('viable or plausible alternative rather than exclusion') &&
    BARRED_L4_PHRASES_TEXT.includes('D<n> locates/reads/treats/frames/distinguishes ... while C<m> ...') &&
    BARRED_L4_PHRASES_TEXT.includes('none of ... follows') &&
    BARRED_L4_PHRASES_TEXT.includes("no witness's own words state");
  check(
    'AM-37',
    'DEF-AM2-5 BARRED_L4_PHRASE_ENTRIES catches all 6 forward probes, lists all reverse branches, and preserves benign factual negation',
    forwardMisses.length === 0 && benignFactualNeg.ok === true && reverseLabelsPresent,
    `forwardMisses=${JSON.stringify(forwardMisses)}, benignOk=${benignFactualNeg.ok}, reverseLabels=${reverseLabelsPresent}`,
  );

  // AM-38 (`DEF-AM2-6` + `DEF-FC-5b`): bare `. OPEN:` stops [L4] cleanly + Enforcer E-COL RIGHT: UNDERDETERMINED OPEN: check
  const bareDotOpenLine =
    '[L1] Matthew 1:18 "before they came together" | [L3] Luke 1:35 "The Holy Ghost shall come upon thee" | [L4] Both verses state divine conception. OPEN: whether the espousal period included cohabitation; both readings remain open.';
  const midClauseOpenLine = '[L4] The quoted record OPEN: stays intact mid-clause.';
  const bareDotSpans = extractLineL4Spans(bareDotOpenLine);
  const bareDotParsed = parseFourLayerWhy(bareDotOpenLine);
  const midClauseSpans = extractLineL4Spans(midClauseOpenLine);
  const enfUndMissingOpen = checkEnforcerFourLayerSubstance(
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | [L3] Luke 1:35 "The Holy Ghost shall come upon thee" | [L4] Both verses name the Holy Ghost before union.',
    'E-COL',
    l3CapRounds.CR1 + '\n' + l3CapRounds.DR1,
    l3CapKjv,
    { verdict: 'DISAGREE', right: 'UNDERDETERMINED' },
  );
  const enfUndWithOpen = checkEnforcerFourLayerSubstance(
    '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | [L3] Luke 1:35 "The Holy Ghost shall come upon thee" | [L4] Both verses name the Holy Ghost before union. -- OPEN: defender cites "before they came together, she was found with child" while challenger cites "thy father and I have sought thee sorrowing."',
    'E-COL',
    l3CapRounds.CR1 + '\n' + l3CapRounds.DR1,
    l3CapKjv,
    { verdict: 'DISAGREE', right: 'UNDERDETERMINED' },
  );
  check(
    'AM-38',
    'DEF-AM2-6 stops [L4] before bare ". OPEN:" without truncating mid-clause text AND DEF-FC-5b enforces OPEN: on Enforcer E-COL RIGHT: UNDERDETERMINED',
    bareDotSpans.length === 1 &&
      bareDotSpans[0].measured === 'Both verses state divine conception.' &&
      bareDotParsed.l4 === 'Both verses state divine conception.' &&
      midClauseSpans[0]?.measured === 'The quoted record OPEN: stays intact mid-clause.' &&
      enfUndMissingOpen.ok === false &&
      enfUndMissingOpen.reason.includes('OPEN:') &&
      enfUndWithOpen.ok === true,
    `dotL4=${bareDotSpans[0]?.measured}, missingOpenOk=${enfUndMissingOpen.ok}, withOpenOk=${enfUndWithOpen.ok}`,
  );

  // AM-39 (`DEF-AM2-7`): K-L4LEN FLAGGED LINE printed once + deduplicated "no reading of your own"
  const kl4LineText = 'D1 vs C1: DEFENDER LINK BROKEN -- DECIDES [L4]: overlength sentence here.';
  const kl4Prompt = buildPanelCureUserPrompt([
    {
      rule: 'K-L4LEN',
      link: '[L4] line #1',
      line: kl4LineText,
      why: '[L4] is 145 chars. L4 field length MAX is 130 char.',
      four_layer_ok: true,
    },
  ]);
  const kl4Occurrences = kl4Prompt.split(kl4LineText).length - 1;
  const enfFollowupNoReadCount = (ENFORCER_FOLLOWUP_SYS.match(/no reading of your own/gi) || []).length;
  const judgeEnfNoReadCount = (JUDGE_ENFORCER_SYS.match(/no reading of your own/gi) || []).length;
  check(
    'AM-39',
    'DEF-AM2-7 prints K-L4LEN FLAGGED LINE once and deduplicates "no reading of your own" in ENFORCER_FOLLOWUP_SYS & JUDGE_ENFORCER_SYS',
    kl4Occurrences === 1 &&
      kl4Prompt.includes(`FLAGGED LINE: "${kl4LineText}"`) &&
      enfFollowupNoReadCount === 1 &&
      judgeEnfNoReadCount === 1 &&
      ENFORCER_FOLLOWUP_SYS.includes('You check only whether each answer agrees with the quoted round words; no reading of your own.') &&
      JUDGE_ENFORCER_SYS.includes('You check only whether each answer agrees with the quoted round words; no reading of your own.'),
    `kl4Occ=${kl4Occurrences}, enfFollowup=${enfFollowupNoReadCount}, judgeEnf=${judgeEnfNoReadCount}`,
  );

  // AM-40 (`#3475`, Operator 18:59:13 CST ruling closing `WALL-15635` Commitment 8 vs footed `[L4]`):
  const c8L4Rule =
    'A footed [L4] inference is an inference, not a stated fact; this fact test applies only to unfooted factual claims, not to a footed [L4] inference.';
  const acOut = runAssumeCheckBuild({
    init_seats: { run_token: 'ODV1-AM40' },
    resolve_seats: { enforcer: { api_model: 'gpt-6.2-sol', max_tokens: 8000 } },
    rounds: {
      cr1: 'DECLARED CHAIN\nLINK 1: Sample claim. [L1] Matthew 1:18 "before they came together"',
      gr2:
        'UNSUPPORTED-L4 PREMISES\n1. LINK 1: Quote [CR1]: "Sample claim." ASSUMES: Joseph lived in Nazareth -- ROWS GIVE: Matthew 1:18 -- PRESSED WITH: Matthew 1:18 "before they came together" -- MEANS: excludes union',
      cr3: 'LINK 1: [L1] Matthew 1:18 "before they came together"',
    },
  });
  const acFirst = acOut[0] as { acx_skip?: boolean; body?: { messages?: Array<{ content?: string }> } };
  const acUserPrompt = String(acFirst?.body?.messages?.[1]?.content || '');
  check(
    'AM-40',
    '#3475 Commitment 8 vs footed [L4] rule is present verbatim across Commitment 8 (POSTURE_PART2/PANEL_POSTURE_PROMPT/JAGR/Rulebook), #13 E-ANS/Followup, and #19 Assume Check',
    POSTURE_PART2.includes(c8L4Rule) &&
      PANEL_POSTURE_PROMPT.includes(c8L4Rule) &&
      JUDGE_ENFORCER_JAGR.includes(c8L4Rule) &&
      PANEL_JUDGE_SYS_BASE.includes(c8L4Rule) &&
      JUDGE_ENFORCER_RULES.includes(c8L4Rule) &&
      ENFORCER_FOLLOWUP_RULES.includes(c8L4Rule) &&
      acFirst.acx_skip === false &&
      acUserPrompt.includes(c8L4Rule),
    `posture=${POSTURE_PART2.includes(c8L4Rule)}, eAns=${JUDGE_ENFORCER_RULES.includes(c8L4Rule)}, followup=${ENFORCER_FOLLOWUP_RULES.includes(c8L4Rule)}, assume=${acUserPrompt.includes(c8L4Rule)}`,
  );

  // AM-41 (`#3480` Wave AM release version bump; Wave AN bumped to 0.50.0):
  const [svMaj, svMin] = SERVICE_VERSION.split('.').map(Number);
  check(
    'AM-41',
    'SERVICE_VERSION is >= 0.49.0 (Wave AM+)',
    svMaj > 0 || (svMaj === 0 && svMin >= 49),
    `SERVICE_VERSION=${SERVICE_VERSION}`,
  );

  // AM-42 (`#3489` / `WALL-15706` + `#3495` / `WALL-15708` F1b + S1 + S3; Wave AO `D1` places book sentence between F1 and Item 1 on L4_LAYER_DEFINITION_RULE):
  const f1Sentence = 'Layers 1 to 3 are there only to justify Layer 4.';
  const d1BookSentence =
    'A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference.';
  const contiguousItem1Block =
    '[L4] states your position/inference on [L1], supported by at least two lower layers shown on the line, each linked to the inference. The link is shown by the layers; it is not written inside the [L4] field. [L4] does not justify [L1]. L4 field length MAX is 130 char.';
  const f1bCombinedBlock = `${f1Sentence} ${contiguousItem1Block}`;
  const f1bWithD1Block = `${f1Sentence} ${d1BookSentence} ${contiguousItem1Block}`;
  const f1RuntimeSurfaces = [
    L4_LAYER_DEFINITION_RULE,
    PANEL_JUDGE_SYS_BASE,
    POSTURE_PART2,
    PANEL_POSTURE_PROMPT,
    ENFORCER_FOLLOWUP_RULES,
    JUDGE_ENFORCER_JAGR,
    JUDGE_ENFORCER_RULES,
    PANEL_METHOD_TOP,
    CURE_RULE_GENERAL,
    ENFORCER_FOLLOWUP_SYS,
    JUDGE_ENFORCER_SYS,
    JUDGE_ENFORCER_USER_ROLE_REMINDER,
    REREAD_HEAD,
  ];
  const engineRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const f1Files = [
    'core/qr_and_contradiction.ts',
    'handlers/assume_check_build.ts',
    'orchestrator/stages_panel.ts',
    'orchestrator/stages_rounds.ts',
    'prompts/intake_prompts.ts',
    'prompts/panel_prompts.ts',
  ];
  let f1TotalRuntimeSites = 0;
  let f1SplitItem1Sites = 0;
  const f1PerFile: Record<string, number> = {};
  const splitItem1Re = /The link is shown by the layers; it is not written inside the \[L4\] field\.\s*Layers 1 to 3 are there only to justify Layer 4\./g;
  for (const rel of f1Files) {
    const src = fs.readFileSync(path.join(engineRoot, rel), 'utf8');
    const noImports = src.replace(/import\s+(?:type\s+)?\{[\s\S]*?\}\s*from\s+['"][^'"]+['"];?/g, '');
    const literalHits = noImports.split(f1Sentence).length - 1;
    const refHits = noImports
      .split('\n')
      .filter(l => !/^\s*(?:import\b|export\s+(?:type\s+)?\{|\*|\/\/)/.test(l))
      .reduce((acc, l) => acc + (l.match(/\bL4_LAYER_DEFINITION_RULE\b/g) || []).length, 0);
    f1PerFile[rel] = literalHits + refHits;
    f1TotalRuntimeSites += literalHits + refHits;
    f1SplitItem1Sites += (noImports.match(splitItem1Re) || []).length;
  }
  const cureSrc = fs.readFileSync(path.join(engineRoot, 'core/cure.ts'), 'utf8');
  f1SplitItem1Sites += (cureSrc.match(splitItem1Re) || []).length;
  const sendbackCode = fs
    .readFileSync(path.join(engineRoot, 'core/sendback.ts'), 'utf8')
    .replace(/\/\*[\s\S]*?\*\//g, '');
  const roundsSrc = fs.readFileSync(path.join(engineRoot, 'orchestrator/stages_rounds.ts'), 'utf8');
  check(
    'AM-42',
    'WALL-15708 F1b places "Layers 1 to 3 are there only to justify Layer 4." in front of contiguous verbatim Item 1 across all 31 runtime sites (0 split sites; >= 27 vs base), S1 removes K-F TRIAL label, and S3 updates safe prose',
    L4_LAYER_DEFINITION_RULE === f1bWithD1Block &&
      f1RuntimeSurfaces.every(s => (s.includes(f1bCombinedBlock) || s.includes(f1bWithD1Block)) && s.includes(contiguousItem1Block)) &&
      f1SplitItem1Sites === 0 &&
      f1TotalRuntimeSites === 31 &&
      f1PerFile['prompts/intake_prompts.ts'] === 3 &&
      f1PerFile['prompts/panel_prompts.ts'] === 18 &&
      f1PerFile['core/qr_and_contradiction.ts'] === 1 &&
      f1PerFile['handlers/assume_check_build.ts'] === 2 &&
      f1PerFile['orchestrator/stages_panel.ts'] === 4 &&
      f1PerFile['orchestrator/stages_rounds.ts'] === 3 &&
      !sendbackCode.includes('in its link round') &&
      !sendbackCode.includes('non-close round') &&
      !sendbackCode.includes('reversed in close round') &&
      roundsSrc.includes('[AUDIT v27: LINK-ROUND FORMAT CHECK') &&
      roundsSrc.includes('BEFORE THIS LINK EXAMINATION'),
    `f1Total=${f1TotalRuntimeSites}, splitItem1=${f1SplitItem1Sites}, breakdown=${JSON.stringify(f1PerFile)}`,
  );

  console.log(`\n=== SUMMARY: ${passed}/${passed + failed} PASSED (${failed} FAILED) ===`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error('FATAL:', err);
  process.exit(2);
});
