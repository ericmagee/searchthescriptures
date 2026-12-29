/**
 * Phase 78: Wave BJ Hotfix 12 Code-Only Plumbing (`C1`, `C3`, `C4`, `V1/V4/V5`, `R6`) Verification Suite.
 *
 * Strictly code-only offline verification (0 prompt edits, `deriveSeatOutcome` untouched):
 * - C1 (`core/panel_artifacts.ts`, `orchestrator/stages_rounds.ts`): captures leading
 *   `Granted:` / `Granted ` lines (including `[L1]-[L4]`-prefixed Run 71 `CR4` grants),
 *   skips bare section-header stubs (`"## 0. What I concede (discipline)"`, `"Granted:"`),
 *   and preserves opponent-quote / mid-sentence exclusions.
 * - C3 (`core/verdict_ledger.ts`): `LedgerCollisionEntry.reason` round-trip in
 *   `parseJudgeLedgerJson` and `-- REASON: ...` rendering in `renderLedgerMarkdown`.
 * - C4 / V5 (`orchestrator/stages_rounds.ts`): `mergeErgoNarrowingsIntoText` passes target-side
 *   `REASSERTION` entries symmetrically under a dedicated reassertion sub-heading
 *   (`EARLIER REASSERTIONS OF WITHDRAWN/NARROWED CLAIMS (mid-debate audit, NOT prior narrowings):`),
 *   separate from `EARLIER NARROWINGS`.
 * - V1 (`core/verdict_ledger.ts`): `validateJudgeLedger` enforces `NARROWED_BROKEN_CONTRADICTION`
 *   without any brittle R1-quote-count Step-2 disqualification defect (stored Run 71 `sol62` `D4`
 *   `NARROWED_SPARED` reason passes Step 2 cleanly; `deriveSeatOutcome` `Ruling 184/185` untouched).
 * - R6 / V4 (`core/panel_artifacts.ts`, `orchestrator/stages_rounds.ts`): `OPPONENT'S GRANTS` and
 *   `OPPONENT'S CONTRADICTIONS` blocks stay excluded across R2/R3/R4 in `buildGrantsLists`,
 *   `harvestSideGrants`, and `splitForfeitSentences`, NEVER exiting on bulleted/quoted/round-tagged
 *   opponent lines like `- LINK 3 [CR3]: NARROWED TO "..."` or `LINK 3 [CR3]: NARROWED TO "..."`,
 *   and resume cleanly on `---`, non-excluded markdown headings, or own top-level structural headings.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { buildGrantsLists } from '../core/panel_artifacts.ts';
import {
  deriveSeatOutcome,
  parseJudgeLedgerJson,
  renderLedgerMarkdown,
  validateJudgeLedger,
  type CanonicalChecklist,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  harvestSideGrants,
  mergeErgoNarrowingsIntoText,
  splitForfeitSentences,
  type MidDebateGrantsCheckpoint,
} from '../orchestrator/stages_rounds.ts';
import {
  buildInitSystemPrompts,
  buildRoundUserPrompt,
  CLOSE_ENFORCER_PROMPT,
  ORACLE_CUMULATIVE_GRANTS_CONTRADICTIONS_NOTE,
} from '../prompts/intake_prompts.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildVerdictLedgerJudgeMessages,
} from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>): Promise<void> {
  try {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL: ${name}`);
    console.error('   ', err instanceof Error ? err.stack || err.message : String(err));
  }
}

function loadRun71Rounds(): Record<string, string> {
  const raw = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'inputs/ts71/checkpoint.json'), 'utf8'));
  const row = Array.isArray(raw) ? raw[0] : raw;
  const cp = row.checkpoint ?? row;
  return (cp.rounds || {}) as Record<string, string>;
}

console.log('=== Phase 78: Wave BJ Hotfix 12 Code-Only Plumbing (C1, C3, C4/V5, V1, R6/V4) ===');

await test('C1a: Run 71 CR4 captures all 3 Granted lines and skips bare What I concede stub in buildGrantsLists & harvestSideGrants', () => {
  const r = loadRun71Rounds();
  const gl = buildGrantsLists(r);
  const defSents = gl.defenderGrants.map(g => g.sentence);

  assert.ok(
    !defSents.some(s => /What I concede\s*\(discipline\)/i.test(s)),
    'buildGrantsLists must skip bare "## 0. What I concede (discipline)" heading stub',
  );
  assert.ok(
    defSents.some(s => /Granted as in Numbers 1:2: the pedigree is declared by the father's house/i.test(s)),
    'buildGrantsLists must capture CR4:212 Granted as in Numbers 1:2',
  );
  assert.ok(
    defSents.some(s => /Granted: here "their seed" is tied to "their father's house"/i.test(s)),
    'buildGrantsLists must capture CR4:218 Granted: here "their seed"',
  );
  assert.ok(
    defSents.some(s => /Granted: the loins are a father's/i.test(s)),
    'buildGrantsLists must capture CR4:230 Granted: the loins are a father\'s',
  );
  assert.equal(gl.challengerGrants.length, 0, 'Run 71 Challenger grants remain 0 (no opponent-grant leak)');

  const hd = harvestSideGrants([
    ['CR1', r.CR1],
    ['CR2', r.CR2],
    ['CR3', r.CR3],
    ['CR4', r.CR4],
  ]);
  const hdTexts = hd.map(g => g.text);
  assert.ok(
    !hdTexts.some(s => /What I concede\s*\(discipline\)/i.test(s)),
    'harvestSideGrants must skip bare "## 0. What I concede (discipline)" heading stub',
  );
  assert.ok(
    hdTexts.some(s => /Granted as in Numbers 1:2/i.test(s)),
    'harvestSideGrants must capture CR4:212 Granted line',
  );
  assert.ok(
    hdTexts.some(s => /Granted: here "their seed"/i.test(s)),
    'harvestSideGrants must capture CR4:218 Granted line',
  );
  assert.ok(
    hdTexts.some(s => /Granted: the loins are a father's/i.test(s)),
    'harvestSideGrants must capture CR4:230 Granted line',
  );
});

await test('C1b + F6: Granted regex rejects bare stubs, mid-sentence opponent grants, excluded blocks, and opponent Granted by/in/from [...] lines while keeping own Granted in part / Granted as in lines', () => {
  const cr2Text = [
    '## 0. What I concede (discipline)',
    'Granted:',
    'Granted   ',
    '[L4] Granted:    ',
    'The challenger has granted the origin as I name it.',
    '[L2] hes (G3739), the feminine relative, granted by the challenger.',
    'Granted by the Challenger: Matthew 1:16 passive does not deny Joseph.',
    'Granted in [DR3]: Acts 16:13 uses the same verb form enomizeto.',
    'Granted from [DR2]: Luke 1:27 names Joseph of the house of David.',
    'Granted in part: the phrase stands in Luke 3:23 without deciding paternity.',
    'Granted as in Numbers 1:2: the pedigree is declared by the father\'s house.',
    'Granted: Luke 1:27 names Joseph as of the house of David.',
    "OPPONENT'S GRANTS",
    'Granted: this line is inside an excluded opponent block and must not leak.',
  ].join('\n');

  const gl = buildGrantsLists({ CR2: cr2Text });
  const glSents = gl.defenderGrants.map(g => g.sentence);
  assert.equal(glSents.length, 3, `Expected 3 own grants, got: ${JSON.stringify(glSents)}`);
  assert.ok(glSents.some(s => /^Granted in part:/.test(s)), 'F6: buildGrantsLists must keep "Granted in part:"');
  assert.ok(glSents.some(s => /^Granted as in Numbers 1:2:/.test(s)), 'F6: buildGrantsLists must keep "Granted as in Numbers 1:2:"');
  assert.ok(glSents.some(s => /^Granted: Luke 1:27 names Joseph/.test(s)), 'buildGrantsLists must keep "Granted: Luke 1:27..."');
  assert.ok(
    !glSents.some(s => /Granted by the Challenger|Granted in \[DR3\]|Granted from \[DR2\]/i.test(s)),
    'F6: buildGrantsLists must reject Granted by / Granted in [DR3] / Granted from [DR2]',
  );

  const hd = harvestSideGrants([['CR2', cr2Text]]);
  const hdTexts = hd.map(g => g.text);
  assert.equal(hdTexts.length, 3, `Expected 3 harvested own grants, got: ${JSON.stringify(hdTexts)}`);
  assert.ok(hdTexts.some(s => /^Granted in part:/.test(s)), 'F6: harvestSideGrants must keep "Granted in part:"');
  assert.ok(hdTexts.some(s => /^Granted as in Numbers 1:2:/.test(s)), 'F6: harvestSideGrants must keep "Granted as in Numbers 1:2:"');
  assert.ok(
    !hdTexts.some(s => /Granted by the Challenger|Granted in \[DR3\]|Granted from \[DR2\]/i.test(s)),
    'F6: harvestSideGrants must reject Granted by / Granted in [DR3] / Granted from [DR2]',
  );
});

await test('C3: LedgerCollisionEntry.reason parses in parseJudgeLedgerJson and renders in renderLedgerMarkdown', () => {
  const rawJson = JSON.stringify({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', grade: 'MEETS' },
    ],
    collisions: [
      {
        id: 'P1',
        def_link: 'D1',
        chal_link: 'C1',
        verse: 'Matthew 1:20',
        grade: 'UNDERDETERMINED',
        reason: '  Matthew 1:20 pressed; Romans 1:3 answered; keystone D1 stands on both rows.  ',
      },
      {
        id: 'P2',
        def_link: 'D1',
        chal_link: null,
        verse: 'Luke 1:34',
        grade: 'STANDS',
        reason: '   ',
      },
    ],
  });
  const parsed = parseJudgeLedgerJson(rawJson);
  assert.ok(parsed);
  assert.equal(
    parsed.collisions[0].reason,
    'Matthew 1:20 pressed; Romans 1:3 answered; keystone D1 stands on both rows.',
  );
  assert.equal(parsed.collisions[1].reason, undefined);

  const derived = deriveSeatOutcome(parsed);
  const md = renderLedgerMarkdown('seat1', parsed, derived);
  assert.ok(
    md.includes('-- REASON: Matthew 1:20 pressed; Romans 1:3 answered; keystone D1 stands on both rows.'),
    'renderLedgerMarkdown must emit -- REASON: ... for collisions with reason',
  );
  assert.ok(
    !md.includes('P2: D1 (DEFENDER) (Luke 1:34): STANDS -- REASON:'),
    'renderLedgerMarkdown must not emit -- REASON: when reason is omitted/blank',
  );
});

await test('C4/V5: mergeErgoNarrowingsIntoText partitions REASSERTION under dedicated sub-heading separate from EARLIER NARROWINGS', () => {
  const mdg: MidDebateGrantsCheckpoint = {
    after_r2: {
      raw: '',
      entries: [
        {
          side: 'DEFENDER',
          round: 'CR2',
          kind: 'WITHDRAWAL',
          quote: 'I drop the house-register answer for D5.',
          note: 'withdrawn in R2',
        },
      ],
    },
    after_r3: {
      raw: '',
      entries: [
        {
          side: 'DEFENDER',
          round: 'CR3',
          kind: 'REASSERTION',
          quote: 'Therefore the house-register settles D5 on Numbers 1:18.',
          note: 'reasserted withdrawn D5 claim',
        },
        {
          side: 'CHALLENGER',
          round: 'DR3',
          kind: 'REASSERTION',
          quote: 'Luke 3:23 settles non-paternity by itself.',
          note: 'challenger reassertion',
        },
      ],
    },
  };

  const REASSERT_HEADING =
    'EARLIER REASSERTIONS OF WITHDRAWN/NARROWED CLAIMS (mid-debate audit, NOT prior narrowings; do not treat these lines as prior narrowings):';
  const defMerged = mergeErgoNarrowingsIntoText('', 'DEFENDER', mdg);
  const withdrawalIdx = defMerged.indexOf(
    '[CR2] "I drop the house-register answer for D5." (WITHDRAWAL -- mid-debate audit)',
  );
  const headingIdx = defMerged.indexOf(REASSERT_HEADING);
  const reassertIdx = defMerged.indexOf(
    '[CR3] "Therefore the house-register settles D5 on Numbers 1:18." (REASSERTION -- mid-debate audit)',
  );
  assert.ok(withdrawalIdx >= 0, 'DEFENDER narrowing/withdrawal must remain in the top narrowing list');
  assert.ok(headingIdx > withdrawalIdx, 'REASSERTION sub-heading must follow narrowing lines');
  assert.ok(reassertIdx > headingIdx, 'DEFENDER REASSERTION must render under the dedicated reassertion sub-heading');
  assert.ok(
    !defMerged.includes('Luke 3:23 settles non-paternity by itself.'),
    'DEFENDER merged text must exclude CHALLENGER REASSERTION entry',
  );

  const chalMerged = mergeErgoNarrowingsIntoText('', 'CHALLENGER', mdg);
  assert.ok(
    chalMerged.startsWith('(none)\n\n'),
    'CHALLENGER with only REASSERTION emits (none) under EARLIER NARROWINGS before the reassertion sub-heading',
  );
  const chalHeadingIdx = chalMerged.indexOf(REASSERT_HEADING);
  const chalReassertIdx = chalMerged.indexOf(
    '[DR3] "Luke 3:23 settles non-paternity by itself." (REASSERTION -- mid-debate audit)',
  );
  assert.ok(chalHeadingIdx > 0, 'CHALLENGER reassertion sub-heading follows (none)');
  assert.ok(chalReassertIdx > chalHeadingIdx, 'CHALLENGER REASSERTION must appear under the reassertion sub-heading');
  assert.ok(
    !chalMerged.includes('Therefore the house-register settles D5 on Numbers 1:18.'),
    'CHALLENGER merged text must exclude DEFENDER REASSERTION entry',
  );
});

await test('V1: validateJudgeLedger keeps NARROWED_BROKEN_CONTRADICTION without false Step-2 quote-count disqualification and leaves Ruling 184/185 untouched', () => {
  const r = loadRun71Rounds();
  // Real stored Run 71 sol62 D4 NARROWED_SPARED reason (contains 0 double-quoted R1 sentences) must PASS Step 2 cleanly
  const storedSol62Style: VerdictLedger = {
    links: [
      {
        id: 'D4',
        side: 'DEFENDER',
        status: 'NARROWED_SPARED',
        reason: "CR3 drops the lexical proof and the exclusive 'only if' limb; the retained fulfilment claim is expressly supported.",
      },
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D5', side: 'DEFENDER', status: 'NARROWED_SPARED', is_keystone: true },
    ],
    answer_checks: [],
    collisions: [],
  };
  const valOk = validateJudgeLedger(storedSol62Style, r);
  assert.equal(valOk.valid, true, `Stored sol62 D4 reason must not disqualify seat (defects=${JSON.stringify(valOk.defects)})`);

  // Contradiction between NARROWED_SPARED and DEFENDER_LINK_BROKEN still fails Step 2 cleanly
  const contradictionLedger: VerdictLedger = {
    links: [{ id: 'D4', side: 'DEFENDER', status: 'NARROWED_SPARED', reason: 'narrowed' }],
    answer_checks: [],
    collisions: [
      {
        id: 'P1',
        def_link: 'D4',
        chal_link: null,
        verse: 'Isaiah 7:14',
        grade: 'DEFENDER_LINK_BROKEN',
        layers: {
          l1_verse: 'Isaiah 7:14',
          l1_text: 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.',
          l2: 'almah H5959',
          l3: 'Matthew 1:23',
          l4: 'broken',
        },
      },
    ],
  };
  const valBad = validateJudgeLedger(contradictionLedger, r);
  assert.equal(valBad.valid, false);
  assert.ok(valBad.defects.some(d => d.code === 'NARROWED_BROKEN_CONTRADICTION'));

  // Ruling 184/185 link cap remains completely untouched in deriveSeatOutcome
  const capCheck: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D2', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D3', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D4', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
    ],
    answer_checks: [],
    collisions: [],
  };
  const capOut = deriveSeatOutcome(capCheck);
  assert.equal(capOut.def_breakdown.narrow_cap, 1);
  assert.equal(capOut.defense_standing, 'KEYSTONE NOT CHALLENGED');
});

await test('R6/V4: OPPONENT\'S GRANTS & CONTRADICTIONS do NOT exit on quoted/opponent-tagged LINK lines and resume cleanly on --- or own top-level heading', () => {
  const r2r3Text = [
    "## OPPONENT'S GRANTS",
    '- LINK 3 [CR3]: NARROWED TO "opponent narrowed limb quoted with bullet"',
    'LINK 3 [CR3]: NARROWED TO "opponent narrowed limb quoted without bullet"',
    '> LINK 4: CONCEDED -- opponent blockquoted concession',
    'ANSWER: Luke 1:35 -- D5 -- I grant opponent answer line restated inside excluded block.',
    'Granted: opponent conceded Luke 1:27 names Joseph of the house of David.',
    'I withdraw the earlier house-register claim (opponent text restated verbatim).',
    "OPPONENT'S CONTRADICTIONS",
    'I concede Matthew 1:16 passive does not state non-paternity (opponent contradiction quote).',
    '---',
    'LINK 2: NARROWED TO my own narrowed position after horizontal rule.',
    'I grant that Acts 16:13 uses the same verb enomizeto as Luke 3:23.',
  ].join('\n');

  const gl = buildGrantsLists({ CR2: r2r3Text, DR3: r2r3Text });
  assert.ok(
    !gl.defenderGrants.some(g => /opponent narrowed limb|opponent blockquoted|opponent answer line|opponent conceded Luke 1:27|opponent text restated|opponent contradiction quote/i.test(g.sentence)),
    'buildGrantsLists CR2 must keep all quoted/tagged LINK and ANSWER: lines inside OPPONENT\'S GRANTS excluded',
  );
  assert.ok(
    gl.defenderGrants.some(g => /LINK 2: NARROWED TO my own narrowed position|Acts 16:13 uses the same verb enomizeto/i.test(g.sentence)),
    'buildGrantsLists CR2 must resume cleanly after ---',
  );
  assert.ok(
    !gl.challengerGrants.some(g => /opponent narrowed limb|opponent blockquoted|opponent answer line|opponent conceded Luke 1:27|opponent text restated|opponent contradiction quote/i.test(g.sentence)),
    'buildGrantsLists DR3 must keep all quoted/tagged LINK and ANSWER: lines inside OPPONENT\'S GRANTS excluded',
  );
  assert.ok(
    gl.challengerGrants.some(g => /LINK 2: NARROWED TO my own narrowed position|Acts 16:13 uses the same verb enomizeto/i.test(g.sentence)),
    'buildGrantsLists DR3 must resume cleanly after ---',
  );

  const hDef = harvestSideGrants([['CR2', r2r3Text]]);
  assert.ok(
    !hDef.some(g => /opponent narrowed limb|opponent blockquoted|opponent answer line|opponent conceded Luke 1:27|opponent text restated|opponent contradiction quote/i.test(g.text)),
    'harvestSideGrants CR2 must not exit on quoted/tagged opponent LINK or ANSWER: lines',
  );
  assert.ok(
    hDef.some(g => /LINK 2: NARROWED TO my own narrowed position/i.test(g.text)),
    'harvestSideGrants CR2 must capture own LINK 2: NARROWED TO after ---',
  );
  assert.ok(
    hDef.some(g => /Acts 16:13 uses the same verb enomizeto/i.test(g.text)),
    'harvestSideGrants CR2 must capture own grant after ---',
  );

  const hChal = harvestSideGrants([['DR3', r2r3Text]]);
  assert.ok(
    !hChal.some(g => /opponent narrowed limb|opponent blockquoted|opponent answer line|opponent conceded Luke 1:27|opponent text restated|opponent contradiction quote/i.test(g.text)),
    'harvestSideGrants DR3 must not exit on quoted/tagged opponent LINK or ANSWER: lines',
  );
  assert.ok(
    hChal.some(g => /LINK 2: NARROWED TO my own narrowed position/i.test(g.text)),
    'harvestSideGrants DR3 must capture own LINK 2: NARROWED TO after ---',
  );

  const forfeitSents = splitForfeitSentences(r2r3Text);
  assert.ok(
    !forfeitSents.some(s => /opponent narrowed limb|opponent blockquoted|opponent answer line|opponent conceded Luke 1:27|opponent text restated|opponent contradiction quote/i.test(s)),
    'splitForfeitSentences must not exit on quoted/tagged opponent LINK or ANSWER: lines inside OPPONENT\'S GRANTS',
  );
  assert.ok(
    forfeitSents.some(s => /LINK 2: NARROWED TO my own narrowed position/i.test(s)),
    'splitForfeitSentences must resume cleanly after ---',
  );
  assert.ok(
    forfeitSents.some(s => /Acts 16:13 uses the same verb enomizeto/i.test(s)),
    'splitForfeitSentences must retain own grant after ---',
  );

  // Also verify unheaded top-level own structural headings (DECLARED CHAIN / CLOSING SYNTHESIS / UNSUPPORTED-[L4] PREMISES / FAULT WRAP-UP / FOUNDATIONAL STAMP) exit cleanly (F5)
  const ownHeadingResume = [
    "OPPONENT'S GRANTS",
    'LINK 3 [CR3]: NARROWED TO "still inside opponent block"',
    'CLOSING SYNTHESIS',
    'I grant that Acts 16:13 uses the same verb enomizeto as Luke 3:23.',
  ].join('\n');
  const glResume = buildGrantsLists({ CR4: ownHeadingResume });
  assert.equal(glResume.defenderGrants.length, 1);
  assert.match(glResume.defenderGrants[0].sentence, /Acts 16:13 uses the same verb enomizeto/);

  // F5 (WALL-16305 scope): Plain-text GAPS LEFT OPEN followed by plain-text FAULT WRAP-UP and
  // FOUNDATIONAL STAMP exits ONLY in splitForfeitSentences (NOT in buildGrantsLists / harvestSideGrants
  // where FAULT WRAP-UP can list opponent grants)
  const f5ClosingText = [
    'GAPS LEFT OPEN',
    'GAP: premise 1 [DR2] -- Luke 1:34 -- UNANSWERED',
    'I withdraw the earlier house-register claim (inside GAPS LEFT OPEN block, must stay skipped).',
    'FAULT WRAP-UP',
    'I grant that Luke 1:27 names Joseph as of the house of David inside FAULT WRAP-UP.',
    'GAPS LEFT OPEN',
    'GAP: premise 2 [DR2] -- Matthew 1:20 -- UNANSWERED',
    'FOUNDATIONAL STAMP',
    'I concede that the earlier premise was reasserted inside FOUNDATIONAL STAMP.',
  ].join('\n');
  const f5Forfeit = splitForfeitSentences(f5ClosingText);
  assert.ok(
    !f5Forfeit.some(s => /inside GAPS LEFT OPEN block/i.test(s)),
    'F5: splitForfeitSentences must skip text inside plain-text GAPS LEFT OPEN',
  );
  assert.ok(
    f5Forfeit.some(s => /inside FAULT WRAP-UP/i.test(s)),
    'F5: splitForfeitSentences must exit GAPS LEFT OPEN on plain-text FAULT WRAP-UP',
  );
  assert.ok(
    f5Forfeit.some(s => /inside FOUNDATIONAL STAMP/i.test(s)),
    'F5: splitForfeitSentences must exit GAPS LEFT OPEN on plain-text FOUNDATIONAL STAMP',
  );
  const f5Gl = buildGrantsLists({ CR4: f5ClosingText });
  assert.equal(
    f5Gl.defenderGrants.length,
    0,
    'F5 scope: buildGrantsLists stays excluded across plain-text FAULT WRAP-UP / FOUNDATIONAL STAMP after GAPS LEFT OPEN',
  );
  const f5Harvest = harvestSideGrants([['CR4', f5ClosingText]]);
  assert.equal(
    f5Harvest.length,
    0,
    'F5 scope: harvestSideGrants stays excluded across plain-text FAULT WRAP-UP / FOUNDATIONAL STAMP after GAPS LEFT OPEN',
  );
});

await test('P1a + P2: Blind judge prompt preserves 879/880 BEFORE verbatim and appends W3 Draft 7 KEPT-LIMB, ROUND 1 POSITION DEFINITION, and REASON RULE', () => {
  const checklist: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', claim: 'test', is_keystone: true }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', claim: 'test', is_keystone: false }],
    answer_checks: [],
    collisions: [],
  };
  const msgs = buildVerdictLedgerJudgeMessages(
    {
      topic: 'Did Jesus have a biological father?',
      rounds: { CR1: 'test', DR1: 'test' },
      grantsListsBlock: 'THE GRANTS LISTS\nDEFENDER GRANTS:\n(none)',
    },
    checklist,
  );
  const sys = msgs[0].content;
  assert.ok(
    sys.includes(
      '   - COMPACTNESS RULE: For non-adverse items (`STANDS`, `MEETS`, `UNDERDETERMINED`), OMIT `layers`, `pressed_verse`, `quoted_answer`, and `why_not_fit` (emit only ID/link/verse/status or grade). Emit full four-layer fields ONLY on adverse grades (`CONCEDED`, `UNFOOTED_L4`, `MISSES`, `DEFENDER_LINK_BROKEN`, `CHALLENGER_LINK_BROKEN`). REASON RULE: every `UNDERDETERMINED` collision, and every link and collision on a keystone link, MUST carry `reason`. On these items `reason` field length MAX is 160 char. On any link whose own side heads it "NARROWED TO" (whatever grade you give it), and on every "NARROWED_SPARED" entry, `reason` MUST quote each changed or dropped Round 1 position sentence whole beside its later form (or marked dropped), plus the kept words if you grade it "NARROWED_SPARED". On a keystone graded "CONCEDED" under the KEYSTONE CONCEDE RULE the two quotes are given whole. The rest of `reason` after those quotes: field length MAX is 160 char. On a collision, `reason` names the pressed verse and the answering verse by book, chapter and verse.',
    ),
    'P2 + Draft 5 G2/P2 must be verbatim on line 879',
  );
  assert.ok(
    sys.includes(
      '2. LINKS (`links[]`): Grade every link ID in the shared CANONICAL CHECKLIST as exactly one of: "STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4". A load-bearing drop is "CONCEDED"; an auxiliary narrowing whose kept limb still carries the position is "NARROWED_SPARED" (the engine automatically applies the symmetric 2-narrowing cap under Ruling 184). Every adverse grade ("CONCEDED" or "UNFOOTED_L4") MUST carry four-layer grounding (`layers.l1`..`layers.l4`). KEPT-LIMB RULE (both sides): a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is "CONCEDED". A narrowing is "NARROWED_SPARED" ONLY when the kept limb by itself still carries the touched sentence of that side\'s Round 1 position. Every "NARROWED_SPARED" entry MUST quote, in `reason`, the touched Round 1 position sentence and name the kept words that carry it; an entry without both is "CONCEDED". A link whose text in Round 2, Round 3 or Round 4 replaces the Round 1 link with a different claim under the same link number is "CONCEDED". A link is "CONCEDED" when THE GRANTS LISTS hold that side\'s own grant of a fact a Round 1 position sentence of that link needs, and no kept words of that side carry the sentence without that fact. KEYSTONE CONCEDE RULE (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic); the checklist marks it `is_keystone: true` (D<n> for the defender; C<n> or CK for the challenger). Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED"; no kept words spare it, and the kept-limb test does not apply. Words quoted from the other side are not that side\'s own words. `reason` MUST quote the keystone line and those words, each whole and with its round tag, and `layers` MUST show the rows that set the two apart. Both sides\' keystones take the same link grades ("STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4"); when separate ID CK is graded "UNFOOTED_L4" alongside numbered C<k> links, include `"same_as": {"link":"C<k>","ck_line":"...","link_line":"..."}` or `"same_as":"NONE"`. ROUND 1 POSITION DEFINITION (both sides): A link\'s Round 1 position is its declared line plus its layers: for Defender D<k>, the [CR1] DECLARED CHAIN line for D<k> together with its [L1] to [L4] sentences in [CR1]; for Challenger C<k> (from the Challenger\'s declared [DR1] chain when declared, or [DR3] premise number k when no [DR1] chain was declared), the [DR1] claim sentence(s) together with their [L1] to [L4] sentences in [DR1] on the point charged by link k (including its [DR1] DECLARED CHAIN line plus [L1] to [L4] layers when [DR1] declared one; never a [DR2] sentence).',
    ),
    'P1a + Draft 5 P2a/G1 + Commitment 15 + A5 must be verbatim on line 880',
  );
});

await test('P1b + C2 + P1c: Central Enforcer carries 5b + grantsListsBlock and Oversight carries aligned KEPT-LIMB check', () => {
  const checklist: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', claim: 'test', is_keystone: true }],
    challenger_links: [],
    answer_checks: [],
    collisions: [],
  };
  const grantsBlock = 'THE GRANTS LISTS\nDEFENDER GRANTS:\nG1 [CR4]: "Granted: the loins are a father\'s."';
  const ceMsgs = buildCentralEnforcerMessages({ CR1: 'test' }, checklist, grantsBlock);
  const ceSys = ceMsgs[0].content;
  assert.ok(
    ceSys.includes('5b. Enforce the KEPT-LIMB RULE (both sides): a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once.'),
    'Central Enforcer must include 5b KEPT-LIMB RULE verbatim (Draft 5 P2b)',
  );
  assert.ok(
    ceSys.includes('ROUND 1 POSITION DEFINITION (both sides): A link\'s Round 1 position is its declared line plus its layers:'),
    'Central Enforcer must include ROUND 1 POSITION DEFINITION verbatim',
  );
  assert.ok(
    ceSys.includes('NEUTRAL RECORD REPORTS:\n' + grantsBlock),
    'C2: Central Enforcer must inject grantsListsBlock under NEUTRAL RECORD REPORTS identically to blind judges',
  );

  const stagesPanelSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts'),
    'utf8',
  );
  assert.ok(
    /buildCentralEnforcerMessages\(\s*cp\.rounds,\s*checklist,\s*grantsListsBlock\b[\s\S]{0,200}?\)/.test(stagesPanelSrc),
    'C2: stages_panel.ts must pass grantsListsBlock into buildCentralEnforcerMessages',
  );

  const ovMsgs = buildFinalOversightMessages({ CR1: 'test' }, [], [], grantsBlock);
  const ovSys = ovMsgs[0].content;
  assert.ok(
    ovSys.includes('- KEPT-LIMB & ONE-SENTENCE REWRITE CHECK (both sides): A link\'s Round 1 position is its declared line plus its layers:'),
    'P1c: Final Oversight must include aligned KEPT-LIMB & ONE-SENTENCE REWRITE CHECK',
  );
  assert.ok(
    ovSys.includes('APPROVE a CONCEDED grade (including a Central Enforcer NARROWED_SPARED-to-CONCEDED override)'),
    'P1c: Final Oversight must align APPROVE/VETO to actual Oversight inputs',
  );
  assert.ok(
    ovSys.includes('NEUTRAL RECORD REPORTS:\n' + grantsBlock),
    'F4: Final Oversight must inject grantsListsBlock under NEUTRAL RECORD REPORTS identically to blind judges & Central Enforcer',
  );
  assert.ok(
    /buildFinalOversightMessages\(\s*cp\.rounds,\s*itemsToReview,\s*dualAlarmSeats,\s*grantsListsBlock\b/.test(stagesPanelSrc),
    'F4: stages_panel.ts must pass grantsListsBlock into buildFinalOversightMessages',
  );
});

await test('P3: CLOSE_ENFORCER_PROMPT carries append-only 3A/3B/3C and qr_and_contradiction carries 3A only', () => {
  assert.ok(
    CLOSE_ENFORCER_PROMPT.includes(
      'It is NOT a contradiction when the closing sentence: grants, concedes, narrows or withdraws something WITHOUT still asserting a conflicting claim (a lawful withdrawal, narrowing, or compatible grant that drops any conflicting limb is NOT a contradiction; a closing grant or concession that affirms a point that cannot be true together with a claim or link the same side still asserts unwithdrawn, or while keeping a conflicting link, IS CONFIRMED); states or quotes the other side\'s position;',
    ),
    'P3 3A must be verbatim in CLOSE_ENFORCER_PROMPT',
  );
  assert.ok(
    CLOSE_ENFORCER_PROMPT.includes(
      'a fuller or more exact quotation or gloss of the same word; a close that itself withdraws, drops or grants an earlier claim WITHOUT still asserting a conflicting claim (a closing grant on that verse that cannot be true together with an unwithdrawn earlier claim on that verse IS CONFIRMED); or earlier words that name the verse but state no reading of it.',
    ),
    'P3 3B must keep "itself" and "or grants" verbatim and append-only in CLOSE_ENFORCER_PROMPT',
  );
  assert.ok(
    CLOSE_ENFORCER_PROMPT.includes(
      'Do NOT skip any candidate ID, do NOT leave any statement blank, and do NOT write NO ANSWER. Every NOT A CONTRADICTION ruling MUST name in [L4] (footed on [L1]-[L3]) the concrete basis (the laid row, scope distinction, or explicit narrowing/concession) by which both sentences stand together; a bare "not a contradiction" without naming that basis is invalid.',
    ),
    'P3 3C must be verbatim in CLOSE_ENFORCER_PROMPT',
  );

  const qrSrc = fs.readFileSync(
    path.join(REPO_ROOT, 'supabase/functions/debate-engine-ts/core/qr_and_contradiction.ts'),
    'utf8',
  );
  assert.ok(
    qrSrc.includes(
      'It is NOT a contradiction when the closing sentence: grants, concedes, narrows or withdraws something WITHOUT still asserting a conflicting claim (a lawful withdrawal, narrowing, or compatible grant that drops any conflicting limb is NOT a contradiction; a closing grant or concession that affirms a point that cannot be true together with a claim or link the same side still asserts unwithdrawn, or while keeping a conflicting link, IS CONFIRMED); states or quotes the other side\\\'s position;',
    ),
    'P3 3A must be mirrored verbatim in core/qr_and_contradiction.ts',
  );
});

await test('P4 + P5 + Plain csys/dsys neutrality + SERVICE_VERSION 0.73.13', () => {
  assert.equal(SERVICE_VERSION, '0.73.17');

  const p5Expected =
    "A link's Round 1 position is its Round 1 declared line together with its [L1] to [L4] sentences. A narrowing touches at most one Round 1 position sentence of a link; changing more than one Round 1 sentence of a link is a rewrite and counts as a conceded link. You may narrow at most two of your links (one Round 1 sentence each) across the debate and have them counted as spared; each narrowing after the second counts as a conceded link.";

  for (const rk of ['D1', 'C1', 'D2', 'C2', 'D3', 'C3', 'D4', 'C4'] as const) {
    const oraclePrompt = buildRoundUserPrompt({
      roundKey: rk,
      topic: 'Did Jesus have a biological father?',
      dpos: "the record's reading",
      cpos: 'the standard reading',
      isOracle: true,
      rounds: {},
    });
    const plainPrompt = buildRoundUserPrompt({
      roundKey: rk,
      topic: 'Did Jesus have a biological father?',
      dpos: "the record's reading",
      cpos: 'the standard reading',
      isOracle: false,
      rounds: {},
    });

    const expectP4 = rk.startsWith('D') && rk !== 'D1'; // The Oracle as Challenger has its own prompt: phase320.
    assert.equal(
      oraclePrompt.includes(ORACLE_CUMULATIVE_GRANTS_CONTRADICTIONS_NOTE.trim()),
      expectP4,
      `Oracle ${rk} P4 presence must be ${expectP4}`,
    );
    assert.equal(
      plainPrompt.includes('CUMULATIVE OPPONENT GRANTS & CONTRADICTIONS'),
      false,
      `Plain ${rk} must NEVER receive Oracle-only P4 text`,
    );

    if (rk === 'D3' || rk === 'C3' || rk === 'D4' || rk === 'C4') {
      assert.ok(oraclePrompt.includes(p5Expected), `Oracle ${rk} must include verbatim P5`);
      assert.ok(plainPrompt.includes(p5Expected), `Plain ${rk} must include symmetric verbatim P5`);
    }
  }

  // Locked Plain csys/dsys byte & sha256 neutrality (Rulings 382/383 + Ruling 120)
  const oracleDefPlainChal = buildInitSystemPrompts({
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
  });
  const plainDefOracleChal = buildInitSystemPrompts({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
  });
  const csysSha16 = crypto.createHash('sha256').update(oracleDefPlainChal.csys, 'utf8').digest('hex').slice(0, 16);
  const dsysSha16 = crypto.createHash('sha256').update(plainDefOracleChal.dsys, 'utf8').digest('hex').slice(0, 16);
  assert.equal(Buffer.byteLength(oracleDefPlainChal.csys, 'utf8'), 9407, 'Plain csys must stay 9,407 bytes');
  assert.equal(csysSha16, 'e351ff95d1994608', 'Plain csys sha256_16 must remain e351ff95d1994608');
  assert.equal(Buffer.byteLength(plainDefOracleChal.dsys, 'utf8'), 9411, 'Plain dsys must stay 9,411 bytes');
  assert.equal(dsysSha16, '7fcbf7d1e80532be', 'Plain dsys sha256_16 must remain 7fcbf7d1e80532be');
});

console.log(`\nPhase 78 summary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
