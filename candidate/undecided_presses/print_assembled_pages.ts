#!/usr/bin/env node
/**
 * Generates `candidate/undecided_presses/ASSEMBLED_PAGES_SWITCH_ON.md` (WALL-20041 B check 4):
 * Prints the actual assembled pages of a Judge, the Central Enforcer, and Final Oversight
 * with `UNDECIDED_PRESSES_FINAL_ENABLED=true` (+ all live WORKING_BUILDS switches ON)
 * for letter-for-letter review by W4 and AG second seats.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { putBuildsToWork, WORKING_BUILDS } from '../../vercel-dashboard/lib/working_builds.ts';
import {
  buildCentralEnforcerUndecidedReturnPrompt,
  formatText10CaseA,
  formatText10CaseB,
  getEffectiveIntakePosturePart2,
  getEffectiveIntakePosturePrompt,
  TEXT_12C_NEW_PREFIX,
} from '../../supabase/functions/debate-engine-ts/core/undecided_presses.ts';
import { getEffectiveReconShownWords } from '../../supabase/functions/debate-engine-ts/core/recon_shown.ts';
import {
  buildCentralEnforcerMessages,
  buildEnforcerSystemPrefix,
  buildNeutralPanelJudgeMessages,
  buildPanelPosturePrompt,
  buildVerdictLedgerJudgeMessages,
  buildVerdictLedgerRetryUserPrompt,
  JUDGES_NOTICE,
} from '../../supabase/functions/debate-engine-ts/prompts/panel_prompts.ts';
import {
  buildTempLayerStatementPrompt,
  detectErgoApproveBothReadingsBoilerplate,
  runErgoOversightGate,
} from '../../supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts';
import type { CanonicalChecklist, LedgerDefect } from '../../supabase/functions/debate-engine-ts/core/verdict_ledger.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Turn ON all live WORKING_BUILDS switches + live Vercel layers flags + UNDECIDED_PRESSES_FINAL_ENABLED, keeping mutually exclusive switches OFF.
putBuildsToWork(process.env);
process.env.JUDGES_LAYERS_RULE_ENABLED = 'true';
process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = 'true';
process.env.UNDECIDED_PRESSES_FINAL_ENABLED = 'true';
delete process.env.JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED;
delete process.env.JUDGES_NEW_SIGNED_WORDS_ENABLED;
delete process.env.BREAK_RULE_SIGNED_WORDS_ENABLED;

const PLACEHOLDER_ROUNDS: Record<string, string> = {
  CR1: '[CR1 PLACEHOLDER ROUND TEXT]',
  DR1: '[DR1 PLACEHOLDER ROUND TEXT]',
  CR2: '[CR2 PLACEHOLDER ROUND TEXT]',
  DR2: '[DR2 PLACEHOLDER ROUND TEXT]',
  CR3: '[CR3 PLACEHOLDER ROUND TEXT]',
  DR3: '[DR3 PLACEHOLDER ROUND TEXT]',
  CR4: '[CR4 PLACEHOLDER ROUND TEXT]',
  DR4: '[DR4 PLACEHOLDER ROUND TEXT]',
};

const SAMPLE_CHECKLIST: CanonicalChecklist = {
  defender_links: [{ id: 'D1', text: '[D1 PLACEHOLDER]', is_keystone: true }],
  challenger_links: [{ id: 'C1', text: '[C1 PLACEHOLDER]', is_keystone: true }],
  pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', target_link: 'D1' }],
  collisions: [{ id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20' }],
};

// 1. Judge pages
const judgePosturePage = buildPanelPosturePrompt(true, true, true, true);
const judgeLedgerSysPage = buildVerdictLedgerJudgeMessages(
  {
    rounds: PLACEHOLDER_ROUNDS,
    statementEnabled: true,
    partAEnabled: true,
    judgesLayersRuleEnabled: true,
    judgesLeftOutLayersConsequenceEnabled: true,
  },
  SAMPLE_CHECKLIST,
)[0].content;
const judgeLegacySysPage = buildNeutralPanelJudgeMessages({ rounds: PLACEHOLDER_ROUNDS })[0].content;
const reconShownPage = getEffectiveReconShownWords();
const tempLayerPage = buildTempLayerStatementPrompt(
  [{ id: 'P1', kind: 'collision', link_label: 'D1', verse: 'Matthew 1:20', first_grade: 'UNDERDETERMINED' }],
  true,
);
const sampleJudgeText10Defects: LedgerDefect[] = [
  { item_id: 'P1', code: 'UNDECIDED_PRESSES_RETURN', reason: formatText10CaseA('P1', 'Matthew 1:20'), send_line: formatText10CaseA('P1', 'Matthew 1:20') },
  { item_id: 'P2', code: 'UNDECIDED_PRESSES_RETURN', reason: formatText10CaseB('P2'), send_line: formatText10CaseB('P2') },
];
const judgeText10ReturnPage = buildVerdictLedgerRetryUserPrompt(sampleJudgeText10Defects, true, {
  onlyItemsAtFault: true,
  resultStatement: false,
});

// 2. Central Enforcer pages
const enforcerSysPrefixFull = buildEnforcerSystemPrefix(PLACEHOLDER_ROUNDS, {
  statementHeldAgainstGradesEnabled: true,
  concedeByCountEnabled: true,
  acknowledgmentEnabled: true,
});
const enforcerSysPrefix = enforcerSysPrefixFull.split('\n\nDEBATE ROUNDS (cached full record')[0];
const centralEnforcerSysPage = buildCentralEnforcerMessages(
  PLACEHOLDER_ROUNDS,
  SAMPLE_CHECKLIST,
  null,
  {
    noticeEnabled: true,
    concedeByCountEnabled: true,
  },
)[0].content;
const centralEnforcerText10Page = buildCentralEnforcerUndecidedReturnPrompt(
  [
    { id: 'P1', verse: 'Matthew 1:20', caseKind: 'a', line: formatText10CaseA('P1', 'Matthew 1:20') },
    { id: 'P2', verse: 'Romans 1:3', caseKind: 'b', line: formatText10CaseB('P2') },
  ],
  true,
);

// 3. Final Oversight pages (captured live from runErgoOversightGate with mock transport)
const oversightPrompts: string[] = [];
const kjvMap = new Map<string, string>([
  ['matthew 1:20', 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.'],
  ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
]);
let ovCalls = 0;
await runErgoOversightGate(
  {
    run_token: 'ASSEMBLED-PAGES-PREVIEW',
    rounds: {
      ...PLACEHOLDER_ROUNDS,
      CR1: 'Romans 1:3 "made of the seed of David according to the flesh"',
      DR1: 'Matthew 1:20 "that which is conceived in her is of the Holy Ghost" (gennao, G1080)',
    },
    seats: {
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol' },
      enforcer2: { seat: 'ergo', fam: 'meta', api_model: 'meta/muse-ember-1.1' },
    },
  } as never,
  [
    {
      id: 'P1',
      seat: 'spark',
      rule: 'E-COL',
      right: 'DEFENDER LINK BROKEN',
      flagged_line: 'D1 vs C1: STANDS',
      why: 'DISAGREE -- RIGHT: DEFENDER LINK BROKEN -- [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
    },
  ],
  {
    llm: {
      call: async (req: { messages: Array<{ role: string; content: string }> }) => {
        ovCalls++;
        oversightPrompts.push(req.messages[req.messages.length - 1].content);
        if (ovCalls === 1) {
          return {
            text: 'OVERSIGHT: O1.1 -- APPROVE -- [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L2] gennao (G1080, to beget) | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] Matthew 1:20 does not exclude Romans 1:3 on Davidic descent',
            prompt_tokens: 100,
            completion_tokens: 40,
            cost_usd: 0,
          };
        }
        return {
          text: 'OVERSIGHT: O1.1 -- VETO -- [L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | [L2] gennao (G1080, to beget) | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] Matthew 1:20 and Romans 1:3 require proved textual exclusion.',
          prompt_tokens: 120,
          completion_tokens: 40,
          cost_usd: 0,
        };
      },
    },
  } as never,
  'panel',
  'PANEL',
  { kjvMap },
);

const text12aSample = detectErgoApproveBothReadingsBoilerplate(
  '[L1] Matthew 1:20 "of the Holy Ghost" | [L3] Romans 1:3 "seed of David" | [L4] Matthew 1:20 does not exclude Romans 1:3',
  true,
).reason;

// 4. Intake posture copies (WALL-20021 A)
const extractSlice = (txt: string, startMarker: string, endMarker: string): string => {
  const s = txt.indexOf(startMarker);
  const e = txt.indexOf(endMarker, s);
  if (s < 0 || e < 0) throw new Error(`Missing slice ${startMarker}..${endMarker}`);
  return txt.slice(s, e).trim();
};
const intakeP2 = getEffectiveIntakePosturePart2();
const intakePrompt = getEffectiveIntakePosturePrompt();

const outMd = [
  '# Undecided Presses Final Text: Assembled Pages (Switch ON)',
  '',
  '- **Build Check:** `WALL-20041 B (4)`',
  `- **Active Switches:** \`UNDECIDED_PRESSES_FINAL_ENABLED=true\` + all ${WORKING_BUILDS.length} live \`WORKING_BUILDS\` switches ON (mutually exclusive switches OFF).`,
  '- **Transcript Placeholder:** Debate rounds replaced with `[CR1..DR4 PLACEHOLDER ROUND TEXT]` so every rule word can be inspected letter-for-letter.',
  '',
  '---',
  '',
  '## 1. JUDGE PAGES',
  '',
  '### 1A. Judge Posture Acceptance Page (`buildPanelPosturePrompt`, Texts 1, 2, 3, 5a)',
  '````text',
  judgePosturePage,
  '````',
  '',
  '### 1B. Judge Phase 1 Verdict Ledger System Prompt (`buildVerdictLedgerJudgeMessages`, Texts 4, 7, 8, 9)',
  '````text',
  judgeLedgerSysPage,
  '````',
  '',
  '### 1C. Judge Legacy System Prompt (`PANEL_JUDGE_SYS_BASE` via `buildNeutralPanelJudgeMessages`, Texts 3, 5b, 5c)',
  '````text',
  judgeLegacySysPage,
  '````',
  '',
  '### 1D. Reconsideration Shown-Answers Rule (`core/recon_shown.ts`, Text 3)',
  '````text',
  reconShownPage,
  '````',
  '',
  '### 1E. Temp Layer Statement Prompt (`buildTempLayerStatementPrompt`, Text 11)',
  '````text',
  tempLayerPage,
  '````',
  '',
  '### 1F. Judge Text 10 Return Prompt (`buildVerdictLedgerRetryUserPrompt`, `onlyItemsAtFault=true`, Cases (a) and (b))',
  '````text',
  judgeText10ReturnPage,
  '````',
  '',
  '---',
  '',
  '## 2. CENTRAL ENFORCER & JUDGE ENFORCER PAGES',
  '',
  '### 2A. Central Enforcer System Prompt (`buildCentralEnforcerMessages`, Texts 4, 7, 8)',
  '````text',
  centralEnforcerSysPage,
  '````',
  '',
  '### 2B. Central Enforcer Text 10 Return Prompt (`buildCentralEnforcerUndecidedReturnPrompt`, Cases (a) and (b))',
  '````text',
  centralEnforcerText10Page,
  '````',
  '',
  '### 2C. Judge Enforcer / Oversight System Prefix (`buildEnforcerSystemPrefix` before DEBATE ROUNDS, Texts 1, 2, 3, 5a, 6a-6d)',
  '````text',
  enforcerSysPrefix,
  '````',
  '',
  '---',
  '',
  '## 3. FINAL OVERSIGHT PAGES (`runErgoOversightGate`, Texts 12a, 12b, 12c + Split Barred L4 Text)',
  '',
  '### 3A. Final Oversight User Prompt (Text 12b + Split Barred L4 Text)',
  '````text',
  oversightPrompts[0] || '(missing)',
  '````',
  '',
  '### 3B. Final Oversight Mechanical Format Retry Prompt (Text 12c + Split Barred L4 Text)',
  '````text',
  oversightPrompts[1] || '(missing)',
  '````',
  '',
  '### 3C. Final Oversight Boilerplate Detector Reason (`detectErgoApproveBothReadingsBoilerplate`, Text 12a)',
  '````text',
  text12aSample,
  '````',
  '',
  '---',
  '',
  '## 4. INTAKE POSTURE COPIES (`WALL-20021 A`: `intake_prompts.ts` `POSTURE_PART2` & `POSTURE_PROMPT`, Texts 1, 2, 5a Form 2)',
  '',
  '### 4A. `getEffectiveIntakePosturePart2()` Commitment 7 & Commitment 13',
  '````text',
  extractSlice(intakeP2, '### Commitment 7. ', '### Commitment 8. '),
  '',
  extractSlice(intakeP2, '### Commitment 13. ', '### Commitment 14. '),
  '````',
  '',
  '### 4B. `getEffectiveIntakePosturePrompt()` Commitment 7 & Commitment 13',
  '````text',
  extractSlice(intakePrompt, '### Commitment 7. ', '### Commitment 8. '),
  '',
  extractSlice(intakePrompt, '### Commitment 13. ', '### Commitment 14. '),
  '````',
  '',
].join('\n');

if (!oversightPrompts[1]?.includes(TEXT_12C_NEW_PREFIX)) {
  throw new Error('Section 3B failed to render TEXT_12C_NEW_PREFIX verbatim.');
}
if (!centralEnforcerSysPage.includes(JUDGES_NOTICE) || !centralEnforcerSysPage.includes('"concede_answers"') || !centralEnforcerSysPage.includes('`links`')) {
  throw new Error('Section 2A failed to render live Phase 2 notice, concede_answers, or layers links rule.');
}

const outPath = path.join(__dirname, 'ASSEMBLED_PAGES_SWITCH_ON.md');
fs.writeFileSync(outPath, outMd, 'utf8');
console.log(`Wrote ${outPath} (${Buffer.byteLength(outMd, 'utf8')} bytes, ${outMd.split('\n').length} lines)`);
