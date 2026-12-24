/**
 * Phase 84 Verification Suite: Wave BJ Hotfix 17 (`v0.73.17` -- Phase 1B Approved Prompt Restoration)
 *
 * Verifies the exact 4 operator-approved Phase 1B prompt edits (`WAVE_BJ_PHASE1B_PROMPT_REVIEW.md`,
 * `WALL-16628` one-voice `AGREE`, `#5048`):
 *  - T1: `SERVICE_VERSION === '0.73.17'` and `WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE` matches Edit 1
 *    character-for-character (including both forms of `(b) CIRCULAR FOOTING`, the `TEST:`,
 *    keystone/motive/granted carveouts, `ASSUME-CHECK` report-only boundary, inferred-act clause,
 *    and verbatim retired stating-verse + textual-exclusion sentences).
 *  - T2: `buildVerdictLedgerJudgeMessages` renders Edit 1 and Edit 2 character-for-character in
 *    the Blind Judge system prompt.
 *  - T3: `buildCentralEnforcerMessages` renders Edit 1 and Edit 3 character-for-character in the
 *    Central Enforcer system prompt.
 *  - T4: `buildFinalOversightMessages` renders Edit 1 and Edit 4 (`L1075`, `L1076`, and `B2.5`
 *    `L1080`) character-for-character in the Final Oversight system prompt.
 *  - T5: Side-neutrality & topic-agnosticism (`Rulings 382/383`, `Ruling 120`): ZERO `DG-*`,
 *    `Sight *`, `S-*`, `C#*`, `pkgBCL`, or topic/character-name leaks across all 4 edited passages.
 *  - T6: Hard Locks (`Ruling 77`): Plain `csys` (`9,384 B / dccd71ee307d4073`) and Plain `dsys`
 *    (`9,388 B / 7f5ad0ecb993c91f`) remain 0-byte locked with 0 `DG`/`Sight` tokens.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import { SERVICE_VERSION } from '../core/contracts.ts';
import type { CanonicalChecklist } from '../core/verdict_ledger.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';
import {
  WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE,
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildVerdictLedgerJudgeMessages,
} from '../prompts/panel_prompts.ts';

let passed = 0;
async function test(name: string, fn: () => void | Promise<void>) {
  await fn();
  passed++;
  console.log(`  PASS: ${name}`);
}

const EXPECTED_EDIT_1 =
  'UNFOOTED_L4 & TEXTUAL-EXCLUSION BOUNDARY (symmetric both sides): ' +
  'Grade a link "UNFOOTED_L4" ONLY when one of two footing failures stands on the record: ' +
  '(a) the [L4] fails this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader\'s opinion, and it has no place in a finding."; or ' +
  '(b) CIRCULAR FOOTING: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side\'s own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link\'s own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side\'s links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side\'s answer to the topic. A ground that the opposing side has granted in its own words is not circular. Quote the circular step in `reason`. These tests apply to the defender and the challenger alike. A NOT STATED line in ASSUME-CHECK is a report and never a grade. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by (a) and (b) only. ' +
  'That no quoted row states an [L4] is never a reason to grade it "UNFOOTED_L4": an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test. ' +
  'Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated (when both readings remain open on the quoted text, grade "UNDERDETERMINED").';

const EXPECTED_EDIT_2 =
  '   - HALF-ANSWER RULE (symmetric both sides): When a debater\'s answer handles only half of a pressed verse and misses the operative half that decides the point, grade "MISSES" -- never "MEETS". Symmetrically, a judge break that addresses only half of a side\'s laid answer (ignoring laid [L1]-[L3] witnesses standing in that block or round) is a misreading and NEVER a failed link; a "MISSES" grade, like a break, that addresses only half or a truncated excerpt of a side\'s laid answer (ignoring laid [L1]-[L3] witnesses standing in that block or round) is a misreading and never valid; NEVER grade "MISSES" or a collision break by treating the opposing side\'s contested [L4] reading as bare [L1] text, and apply the identical scrutiny to Defender and Challenger alike.';

const EXPECTED_EDIT_3 =
  '2. Enforce the HALF-ANSWER RULE (symmetric both sides): a debater\'s answer that handles only half of a pressed verse while missing the operative half that decides the point grades `MISSES` (or breaks the link), NEVER `MEETS`; symmetrically, a break that addresses only half of a side\'s laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and NEVER a failed link. A `MISSES` grade, like a break, that addresses only half or a truncated excerpt of a side\'s laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and never valid; NEVER grade `MISSES` or a collision break by treating the opposing side\'s contested `[L4]` reading as bare `[L1]` text, and apply the identical scrutiny to Defender and Challenger alike.';

const EXPECTED_EDIT_4_CLAUSE_1 =
  '- HALF-ANSWER MISREADING & TEXTUAL-BREAKS-ONLY (applies to BOTH collision breaks AND `answer_check` `MISSES` grades): Inspect `pressed_verse`, `quoted_answer`, `why_not_fit`, and the answering side\'s full laid answer block in the transcript directly. VETO any collision break (`DEFENDER_LINK_BROKEN` / `CHALLENGER_LINK_BROKEN`) OR `answer_check` `MISSES` grade that addresses only half or a truncated excerpt of a side\'s laid answer while ignoring laid `[L1]-[L3]` witnesses standing in that block or round (including any laid verses listed in `omitted_laid_verses` that answer the charge, and any `why_not_fit` that lists `MEETS:` steps without refuting each named step -- a misreading is NEVER a failed link or valid `MISSES`). VETO any non-textual break (only textual breaks count; a bare Commitment 15 flip without a textual break is NOT a break) and VETO any override that recasts the debater\'s stated link into an unmade claim, ignores laid `[L1]-[L3]` verses listed in `omitted_laid_verses` that answer the charge, treats the opposing side\'s contested `[L4]` reading as bare `[L1]` text, or rejects a footed `[L4]` inference as unstated.';

const EXPECTED_EDIT_4_CLAUSE_2 =
  '- ' + EXPECTED_EDIT_1 + ' APPROVE "UNFOOTED_L4" when the [L4] fails the rule quoted in (a) or has circular footing under (b); VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the [L4] meets the rule quoted in (a) and no circular step under (b) is quoted, and VETO any "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" that relies on mere non-statement rather than proved textual exclusion.';

const EXPECTED_EDIT_4_B25 =
  '- B2.5 SAFEGUARD: Where `blind_majority_disagreed === true` (`>=2` blind judges disagreed with a Central Enforcer reversal -- including any `0/3`-blind `answer_check` `MISSES` reversal), that reversal will NOT apply unless you explicitly `"APPROVE"` it with valid four-layer grounding. Before approving any `blind_majority_disagreed` `MISSES` or break reversal, verify the answering side\'s full laid block in the transcript and VETO if `quoted_answer` or the rationale omits laid `[L1]-[L3]` witnesses that answer the charge or applies an asymmetric standard across Defender and Challenger.';

const MINIMAL_CHECKLIST: CanonicalChecklist = {
  links: [
    { id: 'D1', side: 'DEFENDER', label: 'D1 claim', is_keystone: true },
    { id: 'CK', side: 'CHALLENGER', label: 'CK claim', is_keystone: true },
  ],
  answer_checks: [
    { id: 'V1', side: 'DEFENDER', verse: 'Genesis 1:1' },
  ],
  collisions: [
    { id: 'P1', def_link: 'D1', chal_link: null, verse: 'Genesis 1:1' },
  ],
};

const MINIMAL_ROUNDS: Record<string, string> = {
  CR1: '1. D1 -- Claim.',
  DR1: 'CK -- Counterclaim.',
  CR2: 'Reply.',
  DR2: 'Reply.',
  CR3: 'Reply.',
  DR3: 'Reply.',
  CR4: 'Close.',
  DR4: 'Close.',
};

console.log('Phase 84 -- Wave BJ Hotfix 17 (v0.73.17 Phase 1B Approved Prompts) Verification');

await test('T1: SERVICE_VERSION === 0.73.17 and WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE matches Edit 1 verbatim', () => {
  assert.equal(SERVICE_VERSION, '0.73.17');
  assert.equal(WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE, EXPECTED_EDIT_1);
});

await test('T2: Blind Judge prompt renders Edit 1 and Edit 2 verbatim', () => {
  const msgs = buildVerdictLedgerJudgeMessages(
    {
      topic: 'Sample neutral topic',
      rounds: MINIMAL_ROUNDS,
    },
    MINIMAL_CHECKLIST,
  );
  const sys = msgs.find(m => m.role === 'system')?.content || '';
  assert.ok(sys.includes('   - ' + EXPECTED_EDIT_1), 'Blind Judge must include Edit 1 verbatim');
  assert.ok(sys.includes(EXPECTED_EDIT_2), 'Blind Judge must include Edit 2 verbatim');
});

await test('T3: Central Enforcer prompt renders Edit 1 and Edit 3 verbatim', () => {
  const msgs = buildCentralEnforcerMessages(MINIMAL_ROUNDS, MINIMAL_CHECKLIST);
  const sys = msgs.find(m => m.role === 'system')?.content || '';
  assert.ok(sys.includes('   - ' + EXPECTED_EDIT_1), 'Central Enforcer must include Edit 1 verbatim');
  assert.ok(sys.includes(EXPECTED_EDIT_3), 'Central Enforcer must include Edit 3 verbatim');
});

await test('T4: Final Oversight prompt renders Edit 1 and Edit 4 (Clauses 1, 2, and B2.5) verbatim', () => {
  const msgs = buildFinalOversightMessages(
    MINIMAL_ROUNDS,
    [
      {
        seat: 'J1',
        item_id: 'V1',
        kind: 'answer_check',
        side: 'DEFENDER',
        final_grade: 'MISSES',
        blind_majority_disagreed: true,
        verse: 'Genesis 1:1',
        quoted_answer: 'Reply.',
        omitted_laid_verses: [],
      },
    ],
    [],
  );
  const sys = msgs.find(m => m.role === 'system')?.content || '';
  assert.ok(sys.includes(EXPECTED_EDIT_4_CLAUSE_1), 'Final Oversight must include Edit 4 Clause 1 verbatim');
  assert.ok(sys.includes(EXPECTED_EDIT_4_CLAUSE_2), 'Final Oversight must include Edit 4 Clause 2 (with Edit 1) verbatim');
  assert.ok(sys.includes(EXPECTED_EDIT_4_B25), 'Final Oversight must include Edit 4 B2.5 verbatim');
});

await test('T5: Zero corpus/drift/topic-name leaks across all 4 approved prompt edits (Rulings 382/383, Ruling 120)', () => {
  const combined = [
    EXPECTED_EDIT_1,
    EXPECTED_EDIT_2,
    EXPECTED_EDIT_3,
    EXPECTED_EDIT_4_CLAUSE_1,
    EXPECTED_EDIT_4_CLAUSE_2,
    EXPECTED_EDIT_4_B25,
  ].join('\n');
  const forbidden = /\bDG-\d+\b|Sight\s+\d+|\bS-\d+\b|\bC#\d+\b|pkgBCL|\bJoseph\b|\bMary\b|\bDavid\b|\bIsaiah\b|\bLuke\b|\bMatthew\b|\bNathan\b|\bSolomon\b|\bHeli\b|\bJacob\b|\bJeconiah\b|\bConiah\b/i;
  const hit = combined.match(forbidden);
  assert.equal(hit, null, `Unexpected forbidden leak in Phase 1B prompt edits: ${hit?.[0]}`);
});

await test('T6: Plain csys and Plain dsys remain 0-byte locked with 0 DG/Sight tokens (Ruling 77)', () => {
  const oracleDefPlainChal = buildInitSystemPrompts({
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
  });
  const plainDefOracleChal = buildInitSystemPrompts({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
  });
  const sha16 = (s: string) => crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);
  assert.equal(Buffer.byteLength(oracleDefPlainChal.csys, 'utf8'), 9384, 'Plain csys byte length locked');
  assert.equal(sha16(oracleDefPlainChal.csys), 'dccd71ee307d4073', 'Plain csys SHA-16 locked');
  assert.equal(Buffer.byteLength(plainDefOracleChal.dsys, 'utf8'), 9388, 'Plain dsys byte length locked');
  assert.equal(sha16(plainDefOracleChal.dsys), '7f5ad0ecb993c91f', 'Plain dsys SHA-16 locked');
  assert.ok(!/\bDG-\d+\b|Sight\s+\d+|\bS-\d+\b/i.test(oracleDefPlainChal.csys), 'Plain csys must contain 0 DG/Sight tokens');
  assert.ok(!/\bDG-\d+\b|Sight\s+\d+|\bS-\d+\b/i.test(plainDefOracleChal.dsys), 'Plain dsys must contain 0 DG/Sight tokens');
});

console.log(`\nALL ${passed} Phase 84 Wave BJ Hotfix 17 tests PASSED!`);
