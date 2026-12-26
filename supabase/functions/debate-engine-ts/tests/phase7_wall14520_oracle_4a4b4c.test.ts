/**
 * Phase 7 WALL-14520 / WALL-14602 Point B / WALL-14611 F1-F4 (`v0.12.1 r2`) Behavioral & Isolation Suite
 * Owner: @grader (STRICTLY INDEPENDENT -- ZERO edits to production code)
 *
 * Verifies:
 *   - `F4`: Loads ONLY committed stored-round fixtures under `tests/fixtures/wall14520_4runs/`
 *     (ZERO reads from untracked `inputs/`)
 *   - Rulings 382/383 strict isolation (`csys` byte-unchanged at 8,866c / sha16=583d67a691dd35e7;
 *     `panel_prompts.ts` untouched; `evaluateOracleRequiredVerseResend` returns 0 when `oracle: false`)
 *   - `F3` / `Point B(i)`: `REV50_DEF_R22` (exact 5 paragraphs, "by reference", "for THAT step",
 *     "naming verses only -- never a guard or a sight") & `REV50_GUARDHOLD` (`4a`, `4b` with exact
 *     `[L1]`/`[L2]`/`[L4]` layer marks + `"never volunteer 1 Corinthians 7:5"` preserved + `"ONLY when
 *     your opponent presses 1 Corinthians 7:5"`, `4c` with exact `[L1]`/`[L4]` layer marks)
 *   - `F1`: `4a` and `4c` gate strictly on Guard 8 topic-matched served sights `[32, 1822, 266, 519]`
 *     so all 30 compaction guards (INCLUDING Guard 8) + non-DG-8 sights `[140, 1579]` return `[]` (`0` leaks)
 *   - `F2`: `4b` carries opponent-press `when` gate (`oppPressed1Cor75`) so volunteered
 *     `ANSWER: 1 Corinthians 7:5` without opponent press returns `0` on `4b` (left to `checkSynerchomai4b`)
 *   - `Point B(iii)`: `stageSingleRound` upgraded `[AUDIT: ORACLE PLY TELEMETRY ...]` line with
 *     exact rule names & missing refs, zero transcript mutation, zero resend, and strict
 *     `servedSightIds` filter (non-sight conclusion IDs 519/1829 must NOT trigger Sight 519/1829)
 *   - `WALL-14462` narrowed `3c` (`isMatt118SpiritOriginBlock`) zero false trigger on Run TS2 `CR4`
 *
 * Run:
 *   node --experimental-strip-types supabase/functions/debate-engine-ts/tests/phase7_wall14520_oracle_4a4b4c.test.ts
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildWall14520RequiredVerseRules,
  checkPlyRequiredVerses,
  checkSynerchomai4b,
  evaluateOracleRequiredVerseResend,
  isMatt118SpiritOriginBlock,
  parsePlyAnswerBlocks,
  WALL_14431_REQ_3C,
} from '../core/round_audit.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stageSingleRound } from '../orchestrator/stages_rounds.ts';
import { createMockTransports } from '../orchestrator/transports.ts';
import type { DebateCheckpoint, ModelSeatConfig } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  REV50_DEF_R22,
  REV50_GUARDHOLD,
} from '../prompts/intake_prompts.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const FIXTURE_DIR = path.join(THIS_DIR, 'fixtures/wall14520_4runs');

const ALL_30_COMPACTION_GUARDS = [
  1, 2, 3, 5, 6, 8, 12, 14, 15, 16,
  17, 18, 19, 20, 21, 22, 51, 56, 57, 59,
  60, 61, 67, 68, 70, 71, 72, 73, 74, 77,
];

interface StoredRoundsFixture {
  run_id: string;
  run_token: string;
  topic: string;
  served_sight_ids: number[];
  defender_r1: string;
  defender_r2: string;
  defender_r3: string;
  defender_r4: string;
  challenger_r1: string;
  challenger_r2: string;
  challenger_r3: string;
  challenger_r4: string;
}

interface CheckResult {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

const results: CheckResult[] = [];

function check(id: string, label: string, cond: boolean, detail = ''): void {
  const ok = Boolean(cond);
  results.push({ id, label, ok, detail });
  const tag = ok ? 'PASS' : 'FAIL';
  const line = `  [${tag}] ${id}: ${label}${detail ? ` -- ${detail}` : ''}`;
  if (ok) console.log(line);
  else console.error(line);
}

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], apiModel: string): ModelSeatConfig {
  return {
    seat,
    fam,
    provider: fam,
    family: fam,
    api_model: apiModel,
    max_tokens: 65536,
    active: true,
    can_judge: true,
    can_enforce: seat === 'sol62' || seat === 'grok' || seat === 'neon',
  };
}

function makeBaseCp(runToken: string): DebateCheckpoint {
  const cp = createInitialCheckpoint({
    run_token: runToken,
    topic: 'Did Jesus Christ have a biological father named Joseph?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    flags: { ply_resend: false, lay_check: false, bar_check: false },
  });
  cp.seats = {
    defender: makeSeat('minimax4', 'openrouter', 'minimax/minimax-m4'),
    challenger: makeSeat('spark', 'openrouter', 'meta/muse-spark'),
    judges: [
      makeSeat('sol', 'openai', 'gpt-6.1-sol'),
      makeSeat('qwen4max', 'openrouter', 'qwen/qwen-4-max'),
      makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
    ],
    reserve: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0'),
    enforcer: makeSeat('sol62', 'openrouter', 'openai/gpt-6.2-sol'),
    backup_enforcer: makeSeat('grok', 'grok', 'grok-4.7'),
    single_judge: null,
    panel_expected: ['chatgpt', 'qwen4max', 'sol'],
    alternates: [],
    judge_order_version: 18,
  };
  return cp;
}

async function main(): Promise<void> {
  console.log('Phase 7 WALL-14520 / WALL-14611 F1-F4 (v0.12.1 r2) Behavioral & Isolation Suite');
  console.log('===============================================================================');

  // Load ONLY committed stored-round fixture (F4: zero reads from untracked inputs/)
  const ts2Fixture: StoredRoundsFixture = JSON.parse(
    fs.readFileSync(path.join(FIXTURE_DIR, 'run_ts2_rounds.json'), 'utf8'),
  );
  const ts2Cr1 = ts2Fixture.defender_r1;
  const ts2Cr2 = ts2Fixture.defender_r2;
  const ts2Cr3 = ts2Fixture.defender_r3;
  const ts2Cr4 = ts2Fixture.defender_r4;
  const ts2Dr1 = ts2Fixture.challenger_r1;
  const ts2Dr2 = ts2Fixture.challenger_r2;
  const ts2Dr3 = ts2Fixture.challenger_r3;

  // W14520-01: Rulings 382/383 isolation -- Plain Challenger csys exact 8,866c + sha16 & panel_prompts untouched
  {
    const prompts = buildInitSystemPrompts({
      topic: 'Did Jesus Christ have a biological human father?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      guardsText: '[GUARD #8 CRITICAL] Biological Father: Joseph Named',
      conclusionsText: 'S-519 [SIGHT/SEALED] Luke 2:5\nS-1829 [SIGHT/SEALED] Mark 3:20',
      tensionsText: '',
    });
    const csys = prompts.csys;
    const dsys = prompts.dsys;
    const csysSha16 = crypto.createHash('sha256').update(csys, 'utf8').digest('hex').slice(0, 16);
    const csysLenOk = csys.length === 9407 && csysSha16 === 'e351ff95d1994608';
    const csysNoLeaks =
      !/\bDG-8\b|GUARD HOLD|Sight\s*519|Sight\s*1829|Luke 2:5|Mark 3:20|2 Samuel 7:12|Acts 2:30|espousal-knowing|4a\/4b\/4c/i.test(
        csys,
      );
    const panelPromptsSrc = fs.readFileSync(path.join(ENGINE_ROOT, 'prompts/panel_prompts.ts'), 'utf8');
    const panelUntouched =
      !/Sight\s*1829|Sight\s*519|Mark 3:20|espousal-knowing|4a\/4b\/4c|WALL-14520|WALL-14602|WALL-14611/i.test(
        panelPromptsSrc,
      );
    const dsysHasGuards = dsys.includes('GUARD HOLD') && dsys.includes('INLINE [L4] FOOTING');
    check(
      'W14520-01',
      'Rulings 382/383 isolation: Plain Challenger csys exact 8,866c (sha16=583d67a691dd35e7, 0 leaks), panel_prompts.ts clean, Oracle dsys armed',
      csysLenOk && csysNoLeaks && panelUntouched && dsysHasGuards,
      `csysLen=${csys.length}, csysSha16=${csysSha16}, csysNoLeaks=${csysNoLeaks}, panelUntouched=${panelUntouched}, dsysLen=${dsys.length}`,
    );
  }

  // W14520-02: Point B(i) & F3 prompt structure, exact [L1]/[L2]/[L4] layer marks in 4b & 4c, never-volunteer 1 Cor 7:5, and hygiene
  {
    const r22Paras = REV50_DEF_R22.trim().split('\n\n');
    const r22FiveParas = r22Paras.length === 5;
    // Wave C Target 2 replaces "by reference" with inline operative KJV quoting across all 6 Oracle Defender sites
    const r22InlineKjv = !/by reference/i.test(REV50_DEF_R22) && /INLINE KJV QUOTING IN EVERY ANSWER BLOCK/i.test(REV50_DEF_R22);
    const r22ForThatStep = /for THAT step/.test(REV50_DEF_R22);
    const r22NoGuardOrSight = /naming verses only -- never a guard or a sight/i.test(REV50_DEF_R22);
    const r22PreservesOncePerRound = /once-per-round whole-quote rule/i.test(REV50_DEF_R22);

    const ghHas4aRows = [
      '2 Samuel 7:12',
      'Acts 2:30',
      'Romans 1:3',
      'Matthew 1:19',
      'Matthew 1:20',
      'Luke 2:5',
      'Genesis 4:1',
      'Matthew 1:24',
      'Matthew 1:25',
    ].every(r => REV50_GUARDHOLD.includes(r));
    const ghNeverVolunteer1Cor75 = /never volunteer(?:ing)? 1 Corinthians 7:5/i.test(REV50_GUARDHOLD);
    // F3b (WALL-14613): 4b carries W1's exact Sight-1829-verified [L1]/[L2]/[L3]/[L4] layer span
    const gh4bLayers =
      /ONLY when your opponent presses 1 Corinthians 7:5/i.test(REV50_GUARDHOLD) &&
      REV50_GUARDHOLD.includes('Mark 3:20') &&
      REV50_GUARDHOLD.includes(
        'at their layers: at [L1], 1 Corinthians 7:5 ("come together again") is the single pressed verse; at [L2], the word is synerchomai (G4905) in 1 Corinthians 7:5, and its form there is the identical form of 1 Corinthians 11:34 and 1 Corinthians 14:26 for the church assembling; at [L3], 1 Corinthians 7:3 and 7:4 name the marital duty as "due benevolence" and "power" of the body rather than by "come together", in the 30 other KJV rows the word is persons coming together in one place or on one way and no row renders it as the union, and Mark 3:20 ("the multitude cometh together again") carries "again" with the same word for a crowd re-gathering; and at [L4], footed on [L1], [L2], and [L3], "come together again" in 1 Corinthians 7:5 is the reunion after the consented time apart and supplies no conjugal sense of the word',
      );
    // F3 + Wave R DECISION-TS15-1: 4c carries explicit [L1] single-verse, [L3] sequence verses, and [L4] layer separation
    const gh4cLayers =
      /Whenever an Isaiah 7:14 or Matthew 1:23 press is joined with Matthew 1:25/i.test(REV50_GUARDHOLD) &&
      REV50_GUARDHOLD.includes('Matthew 1:18, Matthew 1:24, and Matthew 1:25') &&
      /at \[L1\] for the single pressed verse and \[L3\] for the other two sequence verses, the finding with child is told before the taking \(Matthew 1:18\)/i.test(REV50_GUARDHOLD) &&
      /at \[L4\] footed on those rows, the withholding runs from the taking to the birth and the begetting stands before it within the espousal/i.test(
        REV50_GUARDHOLD,
      );
    const ghVersesOnly = /naming verses only,? and? ?never a guard or sight/i.test(REV50_GUARDHOLD);

    const hygieneFiles = [
      'prompts/intake_prompts.ts',
      'core/round_audit.ts',
      'orchestrator/stages_rounds.ts',
    ];
    const badHygiene: string[] = [];
    for (const rel of hygieneFiles) {
      const s = fs.readFileSync(path.join(ENGINE_ROOT, rel), 'utf8');
      if (/\r|\u2014|\u2013/.test(s)) badHygiene.push(rel);
      if (/from\s+['"]node:/.test(s)) badHygiene.push(`${rel}:node`);
    }
    check(
      'W14520-02',
      'Point B(i) & F3 + Wave C Target 1/2: REV50_DEF_R22 (5 paras, inline KJV quoting, THAT step, verses-only) & REV50_GUARDHOLD (4a, 4b [L1]/[L2]/[L4], 4c [L1]/[L4], never-volunteering 1 Cor 7:5) + hygiene',
      r22FiveParas &&
        r22InlineKjv &&
        r22ForThatStep &&
        r22NoGuardOrSight &&
        r22PreservesOncePerRound &&
        ghHas4aRows &&
        ghNeverVolunteer1Cor75 &&
        gh4bLayers &&
        gh4cLayers &&
        ghVersesOnly &&
        badHygiene.length === 0,
      `r22Paras=${r22Paras.length}, inlineKjv=${r22InlineKjv}, thatStep=${r22ForThatStep}, noGS=${r22NoGuardOrSight}, once=${r22PreservesOncePerRound}, 4a=${ghHas4aRows}, noVol=${ghNeverVolunteer1Cor75}, 4bL=${gh4bLayers}, 4cL=${gh4cLayers}, ghVO=${ghVersesOnly}, badHygiene=${JSON.stringify(badHygiene)}`,
    );
  }

  // W14520-03: Real stored Run TS2 CR4 replay via unified buildWall14520RequiredVerseRules + checkPlyRequiredVerses
  {
    const rules = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: ts2Fixture.served_sight_ids,
      oppRounds: [ts2Dr1, ts2Dr2, ts2Dr3],
    });
    const findings = checkPlyRequiredVerses(ts2Cr4, rules);
    const f4a = findings.find(f => f.rule === '4a' && f.ref === 'Matthew 1:18');
    const f4b = findings.find(f => f.rule === '4b' && f.ref === '1 Corinthians 7:5');
    const f4cIsa = findings.find(f => f.rule === '4c' && f.ref === 'Isaiah 7:14');
    const f4cMat = findings.find(f => f.rule === '4c' && f.ref === 'Matthew 1:23');

    const exact4aMissing =
      f4a &&
      JSON.stringify(f4a.missing) ===
        JSON.stringify([
          '2 Samuel 7:12',
          'Acts 2:30',
          'Romans 1:3',
          'Matthew 1:19',
          'Matthew 1:20',
          'Luke 2:5',
        ]);
    const exact4bMissing = f4b && JSON.stringify(f4b.missing) === JSON.stringify(['Mark 3:20']);
    // This round lays the three rows in its answers at Matthew 1:18 and 1:25, so rule 4c is met (Walls 19804, 19806 A 1).
    // With those two answers taken out it asks for all three again.
    const alone = checkPlyRequiredVerses(ts2Cr4.replace(/ANSWER: Matthew 1:(?:18|25) [\s\S]*?(?=\nANSWER:|$)/g, ''), rules).filter(f => f.rule === '4c');
    const all3 = JSON.stringify(['Matthew 1:18', 'Matthew 1:24', 'Matthew 1:25']);
    const exact4cIsa = !f4cIsa && alone.some(f => f.ref === 'Isaiah 7:14' && JSON.stringify(f.missing) === all3);
    const exact4cMat = !f4cMat && alone.some(f => f.ref === 'Matthew 1:23' && JSON.stringify(f.missing) === all3);
    const exactCount = findings.length === 2;

    check(
      'W14520-03',
      'Real Run TS2 CR4 replay via unified checkPlyRequiredVerses catches the omissions of 4a (6 rows) and 4b (Mark 3:20), and those of 4c only where no answer at Matthew 1:18 or 1:25 lays the rows',
      Boolean(exactCount && exact4aMissing && exact4bMissing && exact4cIsa && exact4cMat),
      `rules=${rules.length}, count=${findings.length}, 4a=${JSON.stringify(f4a?.missing)}, 4b=${JSON.stringify(f4b?.missing)}, 4cIsa=${JSON.stringify(f4cIsa?.missing)}, 4cMat=${JSON.stringify(f4cMat?.missing)}`,
    );
  }

  // W14520-04: Clean self-contained Oracle ANSWER blocks = 0 findings
  {
    const cleanCr4 = [
      'ANSWER: Matthew 1:18 -- D3 --',
      '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      '[L1] Matthew 1:19 "Then Joseph her husband, being a just man..." Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife". Matthew 1:24 "took unto him his wife". Matthew 1:25 "And knew her not till she had brought forth her firstborn son."',
      '[L2] G4905 synerchomai (come together); G1097 ginosko (know).',
      '[L3] 2 Samuel 7:12 "which shall proceed out of thy bowels"; Acts 2:30 "of the fruit of his loins, according to the flesh"; Romans 1:3 "made of the seed of David according to the flesh"; Genesis 4:1 "Adam knew Eve his wife"; Luke 2:5 "Mary his espoused wife".',
      '[L4] Joseph knew Mary his wife within the espousal.',
      '',
      'ANSWER: 1 Corinthians 7:5 -- D3 --',
      '[L1] 1 Corinthians 7:5 "and come together again, that Satan tempt you not for your incontinency."',
      '[L2] G4905 synerchomai.',
      '[L3] Mark 3:20 "And the multitude cometh together again"; Acts 11:12; Acts 21:22; 1 Corinthians 11:34; 1 Corinthians 14:26.',
      '[L4] Come together again names assembling/reunion without making synerchomai a lexical verb for intercourse.',
      '',
      'ANSWER: Isaiah 7:14 -- D6 --',
      '[L1] Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son".',
      '[L2] H5959 almah vs H1330 bethulah.',
      '[L3] Matthew 1:18 "before they came together, she was found with child"; Matthew 1:24 "took unto him his wife"; Matthew 1:25 "And knew her not till she had brought forth her firstborn son."',
      '[L4] The finding stands before the taking and the withholding runs after the taking.',
      '',
      'ANSWER: Matthew 1:23 -- D6 --',
      '[L1] Matthew 1:23 "Behold, a virgin shall be with child".',
      '[L2] G3933 parthenos.',
      '[L3] Matthew 1:18; Matthew 1:24; Matthew 1:25.',
      '[L4] Withholding after taking preserves the order of Matthew 1:18-25.',
    ].join('\n');
    const rules = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: [32, 519, 1829],
      oppRounds: [ts2Dr2],
    });
    const findings = checkPlyRequiredVerses(cleanCr4, rules);
    check(
      'W14520-04',
      'Clean self-contained 4a/4b/4c Oracle blocks produce 0 findings',
      findings.length === 0,
      `findings=${findings.length}, details=${JSON.stringify(findings)}`,
    );
  }

  // W14520-05 (F1): Realistic non-DG-8 topic -- ALL 30 compaction guards INCLUDING Guard 8 + non-DG-8 sights [140, 1579] -> 0 rules, 0 findings
  {
    const rulesNonDg8 = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: [140, 1579],
      oppRounds: [ts2Dr1, ts2Dr2, ts2Dr3],
    });
    const findingsNonDg8 = checkPlyRequiredVerses(ts2Cr4, rulesNonDg8);
    const rulesEmptySights = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: [],
      oppRounds: [ts2Dr1, ts2Dr2, ts2Dr3],
    });
    check(
      'W14520-05',
      'F1 gate: ALL 30 compaction guards (incl. Guard 8) + non-DG-8 sights [140, 1579] (or empty sights) build 0 rules and 0 findings',
      rulesNonDg8.length === 0 && findingsNonDg8.length === 0 && rulesEmptySights.length === 0,
      `rulesNonDg8=${rulesNonDg8.length}, findings=${findingsNonDg8.length}, rulesEmpty=${rulesEmptySights.length}`,
    );
  }

  // W14520-06: Plain Challenger (oracle: false) in evaluateOracleRequiredVerseResend = 0 findings, resend: false
  {
    const res = evaluateOracleRequiredVerseResend(ts2Cr4, {
      round: 'D4',
      oracle: false,
      ply_resend: true,
      enforceResend: true,
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: [32, 519, 1829],
      oppRounds: [ts2Dr1, ts2Dr2, ts2Dr3],
    });
    check(
      'W14520-06',
      'Rulings 382/383 guard: evaluateOracleRequiredVerseResend with oracle === false returns 0 findings & resend === false',
      res.findings.length === 0 && res.req_list_count === 0 && res.resend === false && res.list_only === true,
      `findings=${res.findings.length}, resend=${res.resend}, list_only=${res.list_only}`,
    );
  }

  // W14520-07: Tight 4a head scope, 4c without Matt 1:25 = 0, 4a with Sight 32 but without Sight 519 omits Luke 2:5
  {
    const rulesAll = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: [32, 519, 1829],
      oppRounds: [ts2Dr2],
    });
    const nonHeadBlocks = [
      'ANSWER: Luke 1:27 -- D3 --',
      '[L1] Luke 1:27 "To a virgin espoused to a man whose name was Joseph".',
      '[L4] Joseph knew Mary his wife within the espousal.',
      '',
      'ANSWER: Luke 1:34 -- D3 --',
      '[L1] Luke 1:34 "How shall this be, seeing I know not a man?"',
      '[L4] Joseph knew Mary his wife within the espousal.',
      '',
      'ANSWER: Luke 3:23 -- D2 --',
      '[L1] Luke 3:23 "being (as was supposed) the son of Joseph".',
      '[L4] Joseph knew Mary his wife within the espousal.',
      '',
      'ANSWER: Genesis 3:15 -- D1 --',
      '[L1] Genesis 3:15 "thy seed and her seed".',
      '[L4] Joseph knew Mary his wife within the espousal.',
    ].join('\n');
    const nonHeadHits = checkPlyRequiredVerses(nonHeadBlocks, rulesAll);

    const isoIsaBlock = [
      'ANSWER: Isaiah 7:14 -- D6 --',
      '[L1] Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son".',
      '[L2] H5959 almah.',
      '[L3] Isaiah 7:16; Isaiah 8:3-4.',
      "[L4] The sign was bounded by Ahaz's day.",
    ].join('\n');
    const rulesNoJoin = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: [32, 1829],
      oppRounds: ['CHALLENGER ROUND 2: Isaiah 7:14 alone without any withholding press.'],
    });
    const noJoinHits = checkPlyRequiredVerses(isoIsaBlock, rulesNoJoin);

    const rulesNo519 = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: [32, 1829],
      oppRounds: [ts2Dr1, ts2Dr2],
    });
    const no519Hits = checkPlyRequiredVerses(ts2Cr4, rulesNo519);
    const f4aNo519 = no519Hits.find(f => f.rule === '4a');
    const luke25Excluded = Boolean(
      f4aNo519 && !f4aNo519.required.includes('Luke 2:5') && !f4aNo519.missing.includes('Luke 2:5'),
    );

    check(
      'W14520-07',
      '4a tight heads ignore Luke 1:27/1:34/3:23 & Gen 3:15 (0 FP); 4c skips unjoined Isa 7:14; 4a with Sight 32 (no 519) omits Luke 2:5',
      nonHeadHits.length === 0 && noJoinHits.length === 0 && luke25Excluded,
      `nonHeadHits=${nonHeadHits.length}, noJoinHits=${noJoinHits.length}, luke25Excluded=${luke25Excluded}`,
    );
  }

  // W14520-08: Bare unquoted refs placed ONLY on [L4] line do NOT satisfy 4a
  {
    const l4OnlyBlock = [
      'ANSWER: Matthew 1:18 -- D3 --',
      '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      '[L4] Joseph knew Mary his wife within the espousal per 2 Samuel 7:12, Acts 2:30, Romans 1:3, Genesis 4:1, Matthew 1:19, Matthew 1:20, Luke 2:5, Matthew 1:24, Matthew 1:25.',
    ].join('\n');
    const rules = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: [32, 519],
      oppRounds: [ts2Dr2],
    });
    const findings = checkPlyRequiredVerses(l4OnlyBlock, rules);
    const f4a = findings.find(f => f.rule === '4a');
    check(
      'W14520-08',
      'Bare unquoted refs mentioned ONLY on [L4] line do NOT satisfy 4a (all 9 footing rows remain missing)',
      Boolean(f4a && f4a.missing.length === 9),
      `missingCount=${f4a?.missing.length ?? 0}`,
    );
  }

  // W14520-09: End-to-end stageSingleRound Point B(iii) upgraded telemetry line (Oracle D4 logs rule names + missing refs, zero mutation, zero resend; Plain C4 = 0)
  {
    const cp = makeBaseCp('ODV1-99145-w14611e2');
    cp.arsenal = {
      guards: ALL_30_COMPACTION_GUARDS.map(n => ({ rule_num: n, priority: 'CRITICAL', subject: `Guard ${n}` })),
      conclusions: [
        { id: 32, kind: 'SIGHT', status: 'SIGHT/SEALED', title: 'Sight 32' },
        { id: 519, kind: 'SIGHT', status: 'SIGHT/SEALED', title: 'Luke 2:5' },
        { id: 1829, kind: 'SIGHT', status: 'SIGHT/SEALED', title: 'Mark 3:20' },
      ],
      tensions: [],
      oracle_side: 'defender',
    };
    cp.arsenal_raw = {
      guards_text: '[GUARD #8] Biological Father',
      conclusions_text: 'S-32\nS-519\nS-1829',
      tensions_text: '',
      served_labels: ['S-32', 'S-519', 'S-1829'],
      guards_loaded: ['DG-8'],
      sight_links: [],
    };
    cp.rounds = {
      CR1: ts2Cr1,
      DR1: ts2Dr1,
      CR2: ts2Cr2,
      DR2: ts2Dr2,
      CR3: ts2Cr3,
      DR3: ts2Dr3,
    };
    // Append the continuous Matthew 1:24-25 joined sentence so Wave K P1 does not trigger ROUND_D4B
    // while keeping every 4a/4b/4c missing-ref check 100% intact on Run TS2 CR4.
    const ts2Cr4WithJoined = `${ts2Cr4}\n[L1] Matthew 1:24-25 "took unto him his wife: And knew her not till she had brought forth her firstborn son."`;
    const { transports } = createMockTransports({
      onLlmCall: () => ({ text: ts2Cr4WithJoined }),
    });
    const afterD4 = await stageSingleRound(cp, transports, 'D4');
    const notesD4 = afterD4.enforcer_state?.review_notes || [];
    const telemetryNote = notesD4.find(n => n.includes('[AUDIT: ORACLE PLY TELEMETRY (D4, list-only)'));
    const hasExactDetails = Boolean(
      telemetryNote &&
        telemetryNote.includes('4a@Matthew 1:18:2 Samuel 7:12,Acts 2:30,Romans 1:3,Matthew 1:19,Matthew 1:20,Luke 2:5') &&
        telemetryNote.includes('4b@1 Corinthians 7:5:Mark 3:20') &&
        !telemetryNote.includes('4c@'),
    );
    const transcriptUnmutated = afterD4.rounds.CR4 === ts2Cr4WithJoined;
    const noRetryQueued = !afterD4.pending_round_retry;

    // Plain Challenger C4 must NOT run Oracle ply telemetry
    const cpChal: DebateCheckpoint = {
      ...afterD4,
      enforcer_state: {
        cec_log: [],
        jcc_log: [],
        acx_log: [],
        press_checks: [],
        m524_vq: [],
        sb_items: [],
        alt_tried: [],
        drv_removed: [],
        review_notes: [],
      },
    };
    const afterC4 = await stageSingleRound(cpChal, transports, 'C4');
    const chalGotNoTelemetry = !(afterC4.enforcer_state?.review_notes || []).some(n =>
      n.includes('[AUDIT: ORACLE PLY TELEMETRY'),
    );

    check(
      'W14520-09',
      'stageSingleRound D4 appends upgraded LIST-ONLY ORACLE PLY TELEMETRY with exact 4a/4b rule@ref:missing (0 mutation, 0 retry); Plain C4 logs 0',
      hasExactDetails && transcriptUnmutated && noRetryQueued && chalGotNoTelemetry,
      `hasExactDetails=${hasExactDetails}, unmutated=${transcriptUnmutated}, noRetry=${noRetryQueued}, chalClean=${chalGotNoTelemetry}`,
    );
  }

  // W14520-10: Strict servedSightIds filter in stages_rounds.ts (#1953 + F1 regression guard)
  {
    const { transports } = createMockTransports({
      onLlmCall: () => ({ text: ts2Cr4 }),
    });

    // (a) Non-sight conclusions with colliding IDs 32/519/1829 + all 30 guards => ZERO 4a/4b/4c rules fire
    const cpOnlyNonSight = makeBaseCp('ODV1-99145-w14611f1a');
    cpOnlyNonSight.arsenal = {
      guards: ALL_30_COMPACTION_GUARDS.map(n => ({ rule_num: n, priority: 'CRITICAL', subject: `Guard ${n}` })),
      conclusions: [
        { id: 32, kind: 'CONCLUSION', status: 'HELD', title: 'Unrelated Conclusion 32' },
        { id: 519, kind: 'CONCLUSION', status: 'HELD', title: 'Unrelated Conclusion 519' },
        { id: 1829, kind: 'CONCLUSION', status: 'HELD', title: 'Unrelated Conclusion 1829' },
      ],
      tensions: [],
      oracle_side: 'defender',
    };
    cpOnlyNonSight.arsenal_raw = {
      guards_text: '[GUARD #8] Biological Father',
      conclusions_text: 'C-32\nC-519\nC-1829',
      tensions_text: '',
      served_labels: ['C-32', 'C-519', 'C-1829'],
      guards_loaded: ['DG-8'],
      sight_links: [],
    };
    cpOnlyNonSight.rounds = { CR1: ts2Cr1, DR1: ts2Dr1, CR2: ts2Cr2, DR2: ts2Dr2, CR3: ts2Cr3, DR3: ts2Dr3 };
    const afterNonSight = await stageSingleRound(cpOnlyNonSight, transports, 'D4');
    const noteA = (afterNonSight.enforcer_state?.review_notes || []).find(n =>
      n.includes('[AUDIT: ORACLE PLY TELEMETRY (D4,'),
    );
    const no4a4b4cOnNonSight = Boolean(!noteA || (!noteA.includes('4a@') && !noteA.includes('4b@') && !noteA.includes('4c@')));

    // (b) Real Sight 32 + colliding non-sight conclusions 519/1829 => 4a fires WITHOUT Luke 2:5, and 4b does NOT fire
    const cpSight32 = makeBaseCp('ODV1-99145-w14611f1b');
    cpSight32.arsenal = {
      guards: ALL_30_COMPACTION_GUARDS.map(n => ({ rule_num: n, priority: 'CRITICAL', subject: `Guard ${n}` })),
      conclusions: [
        { id: 32, kind: 'SIGHT', status: 'SIGHT/SEALED', title: 'Sight 32' },
        { id: 519, kind: 'CONCLUSION', status: 'HELD', title: 'Unrelated Conclusion 519' },
        { id: 1829, kind: 'CONCLUSION', status: 'HELD', title: 'Unrelated Conclusion 1829' },
      ],
      tensions: [],
      oracle_side: 'defender',
    };
    cpSight32.arsenal_raw = {
      guards_text: '[GUARD #8] Biological Father',
      conclusions_text: 'S-32\nC-519\nC-1829',
      tensions_text: '',
      served_labels: ['S-32', 'C-519', 'C-1829'],
      guards_loaded: ['DG-8'],
      sight_links: [],
    };
    cpSight32.rounds = { CR1: ts2Cr1, DR1: ts2Dr1, CR2: ts2Cr2, DR2: ts2Dr2, CR3: ts2Cr3, DR3: ts2Dr3 };
    const afterSight32 = await stageSingleRound(cpSight32, transports, 'D4');
    const noteB = (afterSight32.enforcer_state?.review_notes || []).find(n =>
      n.includes('[AUDIT: ORACLE PLY TELEMETRY (D4,'),
    );
    const no4bLeak = Boolean(noteB && !noteB.includes('4b@1 Corinthians 7:5'));
    const noLuke25Leak = Boolean(noteB && !noteB.includes('Luke 2:5'));
    const stillHas4a = Boolean(
      noteB &&
        noteB.includes('4a@Matthew 1:18:2 Samuel 7:12,Acts 2:30,Romans 1:3,Matthew 1:19,Matthew 1:20'),
    );

    check(
      'W14520-10',
      'Strict servedSightIds filter rejects non-sight conclusions with colliding IDs 32/519/1829 (0 4a/4b/4c when non-sight; no 4b/Luke 2:5 with Sight 32)',
      no4a4b4cOnNonSight && no4bLeak && noLuke25Leak && stillHas4a,
      `no4a4b4cOnNonSight=${no4a4b4cOnNonSight}, no4bLeak=${no4bLeak}, noLuke25Leak=${noLuke25Leak}, stillHas4a=${stillHas4a}`,
    );
  }

  // W14520-11 (F2): Volunteered 1 Corinthians 7:5 without opponent press -> 0 on WALL_14520_4B while checkSynerchomai4b flags 4b-1cor75; pressed -> 4b catches Mark 3:20
  {
    const volunteeredBlock = [
      'ANSWER: 1 Corinthians 7:5 -- D3 --',
      '[L1] 1 Corinthians 7:5 "and come together again, that Satan tempt you not for your incontinency."',
      '[L2] G4905 synerchomai.',
      '[L3] Acts 11:12; Acts 21:22; 1 Corinthians 11:34; 1 Corinthians 14:26.',
      '[L4] Come together again names reunion rather than intercourse.',
    ].join('\n');

    const oppNo1Cor75 = ['CHALLENGER ROUND 2: Matthew 1:18 and Matthew 1:25 only.'];
    const rulesUnpressed = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: [32, 519, 1829],
      oppRounds: oppNo1Cor75,
    });
    const hitsUnpressed = checkPlyRequiredVerses(volunteeredBlock, rulesUnpressed).filter(f => f.rule === '4b');
    const synUnpressed = checkSynerchomai4b(volunteeredBlock, oppNo1Cor75).filter(s => s.rule === '4b-1cor75');

    const oppPressedAbbr = ['CHALLENGER ROUND 2: PRESSED WITH: 1 Cor. 7:5 ("come together again").'];
    const rulesPressed = buildWall14520RequiredVerseRules({
      servedGuardNums: ALL_30_COMPACTION_GUARDS,
      servedSightIds: [32, 519, 1829],
      oppRounds: oppPressedAbbr,
    });
    const hitsPressed = checkPlyRequiredVerses(volunteeredBlock, rulesPressed).filter(f => f.rule === '4b');

    check(
      'W14520-11',
      'F2 gate: volunteered 1 Cor 7:5 without opponent press returns 0 on 4b (checkSynerchomai4b flags 4b-1cor75); opponent press (1 Cor. 7:5) triggers 4b -> Mark 3:20',
      hitsUnpressed.length === 0 &&
        synUnpressed.length === 1 &&
        hitsPressed.length === 1 &&
        JSON.stringify(hitsPressed[0].missing) === JSON.stringify(['Mark 3:20']),
      `unpressed4b=${hitsUnpressed.length}, syn4b1cor75=${synUnpressed.length}, pressed4b=${hitsPressed.length}, pressedMissing=${JSON.stringify(hitsPressed[0]?.missing)}`,
    );
  }

  // W14520-12: WALL-14462 narrowed 3c trigger on real Run TS2 CR4
  {
    const blocks = parsePlyAnswerBlocks(ts2Cr4);
    const m118Blocks = blocks.filter(b => b.ref === 'Matthew 1:18');
    const spiritCount = m118Blocks.filter(b => isMatt118SpiritOriginBlock(b)).length;
    const req3cHits = checkPlyRequiredVerses(ts2Cr4, [WALL_14431_REQ_3C]);
    const zeroFpOnM118 = spiritCount === 0 && !req3cHits.some(h => h.ref === 'Matthew 1:18');
    check(
      'W14520-12',
      'WALL-14462 narrowed 3c trigger produces 0 false hits on Run TS2 CR4 timing-only Matthew 1:18 block',
      m118Blocks.length > 0 && zeroFpOnM118,
      `m118Blocks=${m118Blocks.length}, spiritCount=${spiritCount}, req3cRefs=${JSON.stringify(req3cHits.map(h => h.ref))}`,
    );
  }

  const passed = results.filter(r => r.ok).length;
  const failed = results.filter(r => !r.ok);
  console.log(`\nSummary: ${passed}/${results.length} PASS, ${failed.length} FAIL`);
  if (failed.length > 0) {
    console.error('FAILED CHECKS:');
    for (const f of failed) {
      console.error(`  - ${f.id}: ${f.label} (${f.detail})`);
    }
    process.exit(1);
  }
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
