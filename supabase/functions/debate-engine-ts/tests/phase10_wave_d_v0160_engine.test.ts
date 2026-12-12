import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { extractCountedPremiseNumsFromLine } from '../core/panel_cure_audit.ts';
import { syncPostSendBackJudgmentLines } from '../core/panel_pipeline.ts';
import { resolvePremiseCardLinkId } from '../core/sendback.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import {
  auditSynthesisChecksSK,
  extractSynthesisGiveGroundClaims,
  extractVersesForStrongTag,
  scanAndVerifyCitations,
  stageGrounding,
  stagePrePanelCloseChal,
  stagePrePanelCloseDef,
} from '../orchestrator/stages_rounds.ts';
import { buildRecordDebateRowBody } from '../orchestrator/stages_persist.ts';
import { buildDebateRowTokensPayload } from '../orchestrator/transports.ts';
import type { DebateCheckpoint, ModelSeatConfig, OrchestratorTransports } from '../orchestrator/types.ts';

const RUN5_DIR = path.resolve(process.cwd(), 'inputs', 'run_ts5');
const hasRun5 = fs.existsSync(path.join(RUN5_DIR, 'synthesis.txt'));

function readRun5(name: string): string {
  return fs.readFileSync(path.join(RUN5_DIR, name), 'utf8');
}

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], api_model: string): ModelSeatConfig {
  return {
    seat,
    fam,
    api_model,
    provider: fam === 'grok' ? 'xai' : fam,
    max_tokens: 32768,
    active: true,
    can_judge: true,
    can_debate: false,
    can_enforce: true,
  };
}

function makeBaseCp(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  const base = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    run_token: 'ODV1-waved-test0001',
  });
  return {
    ...base,
    seats: {
      defender: makeSeat('minimax4', 'openrouter', 'minimax/minimax-m4'),
      challenger: makeSeat('spark', 'meta', 'muse-spark-1.3'),
      judges: [
        makeSeat('qwen4max', 'qwen', 'qwen4-max'),
        makeSeat('sol', 'openai', 'gpt-6.1-sol'),
        makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      ],
      reserve: makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0'),
      alternates: [],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('grok', 'grok', 'grok-4.7'),
      single_judge: null,
      synthesis: makeSeat('deepseek', 'deepseek', 'deepseek-flash'),
    },
    ...overrides,
  };
}

test('WD-0: SERVICE_VERSION >= 0.16.0', () => {
  assert.match(SERVICE_VERSION, /^0\.(?:1[6-9]|[2-9]\d+)\.\d+$/);
});

test('WD-1 (BUG-TS5-2): stageGrounding passes ONLY debater-cited strongs (<=36) to readStrongCounts, not 722 original_words strongs', async () => {
  let strongCountsCalledWith: string[] = [];
  let lexiconCalledWith: string[] = [];

  const cp = makeBaseCp({
    rounds: {
      CR1: '[L1] Matthew 1:18: "before they came together"\n[L2] synerchomai (G4905) at Matthew 1:18.',
      DR1: '[L1] Matthew 1:25: "And knew her not till"',
      CR2: 'The KJV distribution of synerchomai (G4905), as served, is 30 of 32 rows.',
      DR2: '',
      CR3: '[L2] synerchomai (G4905): 0 of 32 KJV rows render it as conjugal union.',
      DR3: '',
      CR4: '',
      DR4: '',
    },
  });

  const transports: OrchestratorTransports = {
    llm: {
      call: async () => ({ text: '', prompt_tokens: 0, completion_tokens: 0 }),
    },
    db: {
      readJudgeOrder: async () => [],
      readActiveModels: async () => [],
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readVersesByRefs: async () => [
        { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
        { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
      ],
      readOriginalWords: async () => [
        { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', lemma: 'synerchomai' },
        { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G3588', lemma: 'ho' },
        { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G2532', lemma: 'kai' },
        { book: 'Matthew', chapter: 1, verse: 25, strongs_number: 'H853', lemma: 'et' },
      ],
      readLexiconWords: async strongs => {
        lexiconCalledWith = strongs;
        return [{ strongs_number: 'G4905', transliteration: 'synerchomai', anchor_gloss: 'come together' }];
      },
      readStrongCounts: async strongs => {
        strongCountsCalledWith = strongs;
        return [{ strongs_number: 'G4905', verses: 32, tokens: 32 }];
      },
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 1, ok: true }),
    },
  };

  const out = await stageGrounding(cp, transports);
  assert.deepEqual(strongCountsCalledWith, ['G4905']);
  assert.ok(!strongCountsCalledWith.includes('G3588'), 'must exclude stop-word G3588 from odv1_strong_counts');
  assert.ok(!strongCountsCalledWith.includes('G2532'), 'must exclude stop-word G2532 from odv1_strong_counts');
  assert.ok(lexiconCalledWith.includes('G3588'), 'readLexiconWords still receives allL2Strongs');
  const l2Block = String(out.grounding_full?.citation_check?.l2chk_block || '');
  assert.match(l2Block, /L2 COUNT CLAIMS:\s*\d+\s+checked\s*\(0 DIFFERS\)/);

  // Wrong-If: empty strongs skips readStrongCounts cleanly (0 RPC calls)
  let emptyCalls = 0;
  const emptyCp = makeBaseCp({
    rounds: { CR1: '[L1] Matthew 1:18: "before they came together"', DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
  });
  await stageGrounding(emptyCp, {
    ...transports,
    db: {
      ...transports.db!,
      readStrongCounts: async () => {
        emptyCalls++;
        return [];
      },
    },
  });
  assert.equal(emptyCalls, 0);

  // Wrong-If: readStrongCounts failure degrades fail-soft to NOT CHECKED without throwing
  const failOut = await stageGrounding(cp, {
    ...transports,
    db: {
      ...transports.db!,
      readStrongCounts: async () => {
        throw new Error('57014 statement timeout');
      },
    },
  });
  assert.match(String(failOut.grounding_full?.citation_check?.l2chk_block || ''), /L2 COUNT CLAIMS: NOT CHECKED/);
});

test('WD-2 (BUG-TS5-3 / B1): extractVersesForStrongTag binds 5th verse 1 John 2:27 for G5545 on Run 5 lines', () => {
  const sampleLine =
    '[L1] 1 John 2:27: "But the anointing which ye have received of him abideth in you"\n' +
    '[L2] Christos (G5547) at Matthew 1:18 and Luke 2:11; chrio (G5548) at Acts 10:38 and Acts 4:27; chrisma (G5545), anointing, at 1 John 2:27.';
  const refs = extractVersesForStrongTag(sampleLine, 'G5545');
  assert.ok(refs.includes('1 John 2:27'), `expected 1 John 2:27 in ${JSON.stringify(refs)}`);
  assert.equal(refs.length, 1, 'clause-scoped extraction should bind strictly 1 John 2:27');

  // Wrong-If: null/empty line returns []
  assert.deepEqual(extractVersesForStrongTag('', 'G5545'), []);

  // Stored Run 5 replay: under Wave R v2 (`WALL-15214` Fix 1 / `DECISION-TS15-1`), `1 John 2:27`
  // appears ONLY on `[L3]` in Run 5 CR1 & CR3 (not `[L1]`), so `[L2] G5545` properly returns `[]`
  // (NOT COUNTED) rather than binding to an `[L3]` supporting verse.
  if (hasRun5) {
    const cr1 = readRun5('claude_r1.txt');
    const cr3 = readRun5('engine_r3.txt');
    const r1 = extractVersesForStrongTag(cr1, 'G5545');
    const r3 = extractVersesForStrongTag(cr3, 'G5545');
    assert.deepEqual(r1, [], `Run 5 CR1 G5545 ([L3]-only 1 John 2:27) must not bind [L3], got ${JSON.stringify(r1)}`);
    assert.deepEqual(r3, [], `Run 5 CR3 G5545 ([L3]-only 1 John 2:27) must not bind [L3], got ${JSON.stringify(r3)}`);
  }
});

test('WD-3 (W4 B2): L2 COUNT CLAIMS catches lemma-only and qualified KJV counts, rejects false counts, ignores non-lexical numerals', async () => {
  const cp = makeBaseCp({
    rounds: {
      CR1: '[L2] synerchomai (G4905) at Matthew 1:18. The 6 links answer 48 presses in 2 grounds.',
      DR1: '',
      CR2: 'The KJV distribution of synerchomai, as served, is 30 of 32 rows (0 of 32 KJV rows conjugal).',
      DR2: '',
      CR3: '[L2] G4905 appears in 99 KJV rows.',
      DR3: '',
      CR4: '',
      DR4: '',
    },
  });
  const transports: OrchestratorTransports = {
    llm: { call: async () => ({ text: '', prompt_tokens: 0, completion_tokens: 0 }) },
    db: {
      readJudgeOrder: async () => [],
      readActiveModels: async () => [],
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readVersesByRefs: async () => [
        { book: 'Matthew', chapter: 1, verse: 18, text: 'before they came together' },
      ],
      readOriginalWords: async () => [
        { book: 'Matthew', chapter: 1, verse: 18, strongs_number: 'G4905', lemma: 'synerchomai' },
      ],
      readLexiconWords: async () => [
        { strongs_number: 'G4905', transliteration: 'synerchomai', anchor_gloss: 'come together' },
      ],
      readStrongCounts: async () => [{ strongs_number: 'G4905', verses: 32, tokens: 32 }],
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 1, ok: true }),
    },
  };
  const out = await stageGrounding(cp, transports);
  const block = String(out.grounding_full?.citation_check?.l2chk_block || '');
  assert.match(block, /L2 COUNT CLAIMS: \d+ checked \(1 DIFFERS\)/);
  assert.match(block, /\[CR3\] G4905: claimed 99 verses, record has 32 \(DIFFERS\)/);
  assert.doesNotMatch(block, /claimed 30/);
  assert.doesNotMatch(block, /claimed 6/);
  assert.doesNotMatch(block, /claimed 48/);
});

test('WD-4 (BUG-TS5-1 / W4 B4): pkgRCD comma-list extraction + sol 1380 ordinal D4/D6 card resolution', () => {
  // Positive: Run 5 qwen4max:17 comma-list with shared trailing "each UNEXHIBITED"
  const qwenLine =
    'CONCEDED LINKS: 4 -- counted: Premise 1 (LINK 4), Premise 2 (LINK 6), Premise 3 (LINK 3), Premise 4 (LINK 5), each UNEXHIBITED; SPARED: Premises 5, 6.';
  assert.deepEqual(extractCountedPremiseNumsFromLine(qwenLine), [1, 2, 3, 4]);

  // Wrong-If 1: explicitly SPARED segment MUST NOT be pulled into counted
  assert.deepEqual(
    extractCountedPremiseNumsFromLine('CONCEDED LINKS: 1 -- Premise 1 (LINK 4) SPARED, Premise 2 (LINK 6) UNEXHIBITED'),
    [2],
  );
  // Positive (WALL-14758 A3 cases (a) & (b)): trailing reason prose containing "not answered" or "stands on no row"
  // AFTER "each UNEXHIBITED" MUST NOT block plural back-propagation onto Premise 1.
  assert.deepEqual(
    extractCountedPremiseNumsFromLine(
      'CONCEDED LINKS: 2 -- counted: Premise 1 (LINK 4), Premise 2 (LINK 6), each UNEXHIBITED because the pressed meaning is not answered',
    ),
    [1, 2],
  );
  assert.deepEqual(
    extractCountedPremiseNumsFromLine(
      'CONCEDED LINKS: 2 -- counted: Premise 1 (LINK 4), Premise 2 (LINK 6), each UNEXHIBITED because the step stands on no row',
    ),
    [1, 2],
  );
  // Wrong-If 1b (WALL-14755/14758 A3 case (c)): singular trailing UNEXHIBITED MUST NOT back-propagate onto "Premise 5 (LINK 1) holds"
  assert.deepEqual(
    extractCountedPremiseNumsFromLine('CONCEDED LINKS: 1 -- Premise 5 (LINK 1) holds, Premise 6 (LINK 2) UNEXHIBITED'),
    [6],
  );
  assert.deepEqual(
    extractCountedPremiseNumsFromLine('CONCEDED LINKS: 1 -- Premise 5 (LINK 1) holds, Premise 6 (LINK 2) is UNEXHIBITED'),
    [6],
  );
  // Wrong-If 1c (WALL-14755 A3): unmarked singular trailing UNEXHIBITED without plural (each|all|both) MUST NOT pull in Premise 5
  assert.deepEqual(
    extractCountedPremiseNumsFromLine('CONCEDED LINKS: 1 -- Premise 5 (LINK 1), Premise 6 (LINK 2) is UNEXHIBITED'),
    [6],
  );
  // Wrong-If 2: leading 0 short-circuits even with trailing UNEXHIBITED prose
  assert.deepEqual(
    extractCountedPremiseNumsFromLine('CONCEDED LINKS: 0 -- no premise is UNEXHIBITED'),
    [],
  );
  // Wrong-If 3: empty string returns []
  assert.deepEqual(extractCountedPremiseNumsFromLine(''), []);

  // Positive: resolvePremiseCardLinkId handles sol 1380 `Defender Premise 1 / D4 vs C1` & `Premise 2 / D6 vs C2`
  assert.equal(resolvePremiseCardLinkId('RULING -- Defender Premise 1 / D4 vs C1', 'DEFENDER'), 'D4');
  assert.equal(resolvePremiseCardLinkId('RULING -- Defender Premise 2 / D6 vs C2 / KEYSTONE D6', 'DEFENDER'), 'D6');
  assert.equal(resolvePremiseCardLinkId('RULING -- Challenger Premise 1 / C4 vs D1', 'CHALLENGER'), 'C4');
  // Wave T v3 (`BUG-TS17-5` / Claude `WALL-15323 B2(a)`): never blindly assume `Premise n === Link n`;
  // return null when unmapped, and resolve via explicit premiseToLinkMap when provided.
  assert.equal(resolvePremiseCardLinkId('RULING -- Premise 2 -- UNEXHIBITED', 'CHALLENGER'), null);
  assert.equal(resolvePremiseCardLinkId('RULING -- Premise 2 -- UNEXHIBITED', 'CHALLENGER', new Map([[2, 4]])), 'C4');

  // Stored Run 5 qwen4max replay: syncPostSendBackJudgmentLines must NOT stamp SPARED (pkgRCD) on counted P1..P4
  if (hasRun5) {
    const qwenTxt = readRun5('judge_qwen4max_1379.txt');
    const l17 = qwenTxt.split(/\r?\n/).find(l => /CONCEDED LINKS:\s*4\b/i.test(l) && !/CHALLENGER/i.test(l)) || '';
    assert.deepEqual(extractCountedPremiseNumsFromLine(l17), [1, 2, 3, 4]);
    const synced = syncPostSendBackJudgmentLines(qwenTxt.replace(/SPARED \(pkgRCD\)/g, 'UNEXHIBITED'));
    assert.doesNotMatch(synced.text, /RULING -- Premise 1 \(LINK 4\) -- SPARED \(pkgRCD\)/);
  }
});

test('WD-5 (WALL-14755 F3 + Wave H 4msg + E-CLOSECON D1/1 + WALL-14726 c N-b): 2-call grok Close Enforcer preserved (4msg), normalizes LINK D1===1, no double costing', async () => {
  const calls: Array<{ stage: string; seat: string; messages: Array<{ role: string; content: string }> }> = [];
  let solDefAttempts = 0;

  const cp = makeBaseCp({
    stage_cursor: 'PRE_PANEL_CLOSE_DEF',
    rounds: {
      CR1: 'DECLARED CHAIN\n1. [L4] Joseph is the biological father.\n[L1] Matthew 1:18: "before they came together"',
      DR1: 'THE STANDARD READING: NO\n1. [L1] Matthew 1:25: "And knew her not till"',
      CR2: '[L4] Joseph knew Mary within the espousal.',
      DR2: '[L4] Mary had no union before birth.',
      CR3: 'LINK 1: [L4] Joseph is the biological father.',
      DR3: 'LINK 1: [L4] No man was involved.',
      CR4: 'ANSWER: Matthew 1:18 -- D1 -- Joseph knew Mary before the finding.',
      DR4: 'ANSWER: Matthew 1:25 -- C1 -- Knowing was withheld until birth.',
    },
  });

  const transports: OrchestratorTransports = {
    llm: {
      call: async req => {
        calls.push({ stage: req.stage, seat: req.seat, messages: req.messages });
        // Test WALL-14726 c (N-b): force 1 empty reply on sol62 DEF then succeed on retry
        if (req.seat === 'sol62' && req.stage === 'CLOSE_ENFORCER') {
          solDefAttempts++;
          if (solDefAttempts === 1) {
            return { text: '   ', prompt_tokens: 100, completion_tokens: 10, cost_usd: 0.01 };
          }
        }
        if (req.seat === 'grok' && req.stage === 'CLOSE_ENFORCER_COPY2') {
          return {
            text: 'CLOSE-CONTRADICTION: K1 -- DEFENDER -- LINK D1 -- CONFIRMED -- EARLIER [CR1] "Joseph is the biological father." -- CLOSING [CR4] "Joseph knew Mary before the finding." -- Test contradiction.',
            prompt_tokens: 500,
            completion_tokens: 50,
            cost_usd: 0.05,
          };
        }
        if (req.stage === 'CLOSE_ENFORCER_CHAL' || req.stage === 'CLOSE_ENFORCER_CHAL_COPY2') {
          return {
            text: 'CLOSE-CONTRADICTION: K2 -- CHALLENGER -- LINK C1 -- NOT A CONTRADICTION -- EARLIER [DR1] "And knew her not till" -- CLOSING [DR4] "Knowing was withheld until birth." -- Consistent.',
            prompt_tokens: 500,
            completion_tokens: 50,
            cost_usd: 0.05,
          };
        }
        return {
          text: 'CLOSE-CONTRADICTION: K1 -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR1] "Joseph is the biological father." -- CLOSING [CR4] "Joseph knew Mary before the finding." -- Test contradiction.',
          prompt_tokens: 500,
          completion_tokens: 50,
          cost_usd: 0.05,
        };
      },
    },
  };

  const afterDef = await stagePrePanelCloseDef(cp, transports);
  const grokDefCall = calls.find(c => c.seat === 'grok' && c.stage === 'CLOSE_ENFORCER_COPY2');
  assert.ok(grokDefCall, 'grok Copy 2 called in PRE_PANEL_CLOSE_DEF');
  assert.equal(grokDefCall!.messages.length, 4, 'Wave H: grok Copy 2 uses 4msg layout for /v1/responses input[0..1] prefix cache');

  // Verify WALL-14726 c (N-b): sol62 empty attempt billed once as CLOSE_ENFORCER_EMPTY, retry billed ONCE as CLOSE_ENFORCER
  const emptyCostRows = afterDef.call_costs.filter(c => c.stage === 'CLOSE_ENFORCER_EMPTY');
  const retryCostRows = afterDef.call_costs.filter(c => c.stage === 'CLOSE_GROUP_RETRY');
  assert.equal(emptyCostRows.length, 1, 'empty attempt billed once');
  assert.equal(retryCostRows.length, 0, 'retryRes NOT double-billed inside callCloseGroupWithRetry');

  const afterChal = await stagePrePanelCloseChal(afterDef, transports);
  const grokChalCall = calls.find(c => c.seat === 'grok' && c.stage === 'CLOSE_ENFORCER_CHAL_COPY2');
  assert.ok(grokChalCall, 'F3: grok CLOSE_ENFORCER_CHAL_COPY2 executes normally in PRE_PANEL_CLOSE_CHAL');
  assert.equal(grokChalCall!.messages.length, 4, 'Wave H: grok CHAL Copy 2 uses 4msg layout for /v1/responses input[0..1] prefix cache');

  // Verify E-CLOSECON LINK D1 / C1 normalized to 1 matches sol62 LINK 1
  const cecEntries = afterChal.enforcer_log.filter(e => e.rule === 'E-CLOSECON');
  assert.ok(cecEntries.every(e => !/LINK [DC]\d/.test(e.item)), `expected normalized numeric LINK, got ${JSON.stringify(cecEntries.map(e => e.item))}`);
});

test('WD-7 (BUG-TS5-4 / W4 B7): Run 5 synthesis replay yields 0 S-E, 0 S-I, 0 S-J, 0 KJV prose-quote FPs; genuine defects still fire & store items', () => {
  // Wrong-If: genuine concession, genuine placeholder, genuine KJV misquote MUST fire
  const badSyn =
    'The defender conceded D4.\n' +
    'Defender said: "Noted. Not conceding here. Goes to review."\n' +
    'Matthew 1:18: "she was found with a daughter of Joseph"';
  const badGiveGround = extractSynthesisGiveGroundClaims(badSyn, { CR1: 'x', DR1: 'y' });
  assert.equal(badGiveGround.length, 1, 'genuine defender concession must fire S-E');
  const badSK = auditSynthesisChecksSK(badSyn, { CR1: 'x', DR1: 'y' }, 'DEFENDER');
  assert.ok(badSK.checks.some(c => c.includes('(S-J)')), 'unnegated placeholder must fire S-J');
  const badCite = scanAndVerifyCitations(
    { CR1: badSyn },
    [{ book: 'Matthew', chapter: 1, verse: 18, text: 'before they came together, she was found with child of the Holy Ghost.' }],
    [{ book: 'Matthew', chapter: 1, verse: 18 }],
    null,
    { isSynthesis: true, allRoundTexts: ['[L1] Matthew 1:18: "before they came together"'] },
  );
  assert.equal(badCite.mismatches, 1, 'genuine KJV misquote in synthesis must still fail');

  // Stored Run 5 synthesis replay
  if (hasRun5) {
    const syn = readRun5('synthesis.txt');
    const rounds = {
      CR1: readRun5('claude_r1.txt'),
      CR2: readRun5('claude_r2.txt'),
      CR3: readRun5('engine_r3.txt'),
      CR4: readRun5('defender_r4.txt'),
      DR1: readRun5('engine_r1.txt'),
      DR2: readRun5('engine_r2.txt'),
      DR3: readRun5('challenger_r3.txt'),
      DR4: readRun5('challenger_r4.txt'),
    };
    const giveGround = extractSynthesisGiveGroundClaims(syn, rounds);
    assert.ok(
      !giveGround.some(g => /nothing in the defender's list was conceded/i.test(g.sentence)),
      'S-E must NOT fire on "Nothing in the defender\'s list was conceded"',
    );
    const sk = auditSynthesisChecksSK(syn, rounds, 'DEFENDER');
    assert.equal(sk.checks.filter(c => c.includes('(S-I)')).length, 0, `expected 0 S-I on Run 5 synthesis, got ${JSON.stringify(sk.checks)}`);
    assert.equal(sk.checks.filter(c => c.includes('(S-J)')).length, 0, `expected 0 S-J on Run 5 synthesis, got ${JSON.stringify(sk.checks)}`);

    // L63 Defender prose quotes must be filtered out as debater prose, not KJV misquotes
    const l63 = syn.split(/\r?\n/)[62];
    const l63Cite = scanAndVerifyCitations(
      { CR1: l63 },
      [
        { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
        { book: 'John', chapter: 1, verse: 13, text: 'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.' },
      ],
      [
        { book: 'Matthew', chapter: 1, verse: 18 },
        { book: 'John', chapter: 1, verse: 13 },
      ],
      null,
      { isSynthesis: true, allRoundTexts: Object.values(rounds) },
    );
    assert.equal(l63Cite.mismatches, 0, `L63 Defender prose quotes must not be flagged as KJV mismatches: ${JSON.stringify(l63Cite.items)}`);
  }
});

test('WD-8 (BUG-TS5-8 CR1 CHECK + John 3:7 not_checked): Run 5 CR1 bare numbered chain counts 6; synthesis range does not inflate round not_checked', async () => {
  // John 3:7 synthesis range leak check
  const cp = makeBaseCp({
    rounds: {
      CR1: '[L1] John 3:6: "That which is born of the flesh is flesh"',
      DR1: '',
      CR2: '',
      DR2: '',
      CR3: '',
      DR3: '',
      CR4: '',
      DR4: '',
    },
    synthesis: 'Both sides discuss John 3:5-8.',
  });
  const out = await stageGrounding(cp, {
    llm: { call: async () => ({ text: '', prompt_tokens: 0, completion_tokens: 0 }) },
    db: {
      readJudgeOrder: async () => [],
      readActiveModels: async () => [],
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readVersesByRefs: async () => [
        { book: 'John', chapter: 3, verse: 6, text: 'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.' },
      ],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
      readStrongCounts: async () => [],
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 1, ok: true }),
    },
  });
  assert.equal(out.grounding_full?.not_checked, 0, 'synthesis-only John 3:5-8 range must not inflate transcript not_checked');

  // CR1 CHECK on Run 5 claude_r1.txt (bare 1. [L4]..6. [L4] under DECLARED CHAIN)
  if (hasRun5) {
    const persistCp = makeBaseCp({
      stage_cursor: 'PERSIST_AND_DRIVE',
      rounds: { CR1: readRun5('claude_r1.txt'), DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
    });
    const body = buildRecordDebateRowBody(persistCp) as Record<string, unknown>;
    const savedReviewNotes = String(body.p_review_notes ?? body.review_notes ?? '');
    assert.match(savedReviewNotes, /CR1 CHECK \(record-only\) -- declared_links=6\b/);
  }
});

test('WD-9 (WALL-14745 P4): stepDebate stamps stage_times & buildDebateRowTokensPayload preserves elapsed_ms/reasoning_tokens/grok_conv_id', async () => {
  const cp = makeBaseCp({ stage_cursor: 'INIT_SEATS' });
  const next = await stepDebate(cp, {
    llm: { call: async () => ({ text: '', prompt_tokens: 0, completion_tokens: 0 }) },
  });
  assert.ok(next.stage_times?.INIT_SEATS, 'stage_times.INIT_SEATS must be stamped');
  assert.equal(typeof next.stage_times?.INIT_SEATS.elapsed_ms, 'number');
  assert.ok(next.stage_times!.INIT_SEATS.elapsed_ms >= 0);

  const tokPayload = buildDebateRowTokensPayload('ODV1-waved-test0001', [
    {
      stage: 'CLOSE_ENFORCER_COPY2',
      seat: 'grok',
      model: 'grok-4.7',
      prompt_tokens: 85000,
      completion_tokens: 16000,
      cost_usd: 0.33,
      n: 'CLOSE_ENFORCER_COPY2',
      k: 0,
      m: 'grok-4.7',
      f: 'xai',
      i: 85000,
      o: 16000,
      cr: 1152,
      w5: 0,
      elapsed_ms: 42100,
      reasoning_tokens: 14200,
      grok_conv_id: 'ODV1-waved-test0001-close-enforcer-c2-grok',
    },
  ]);
  assert.equal(tokPayload.p_calls.length, 1);
  assert.equal(tokPayload.p_calls[0].elapsed_ms, 42100);
  assert.equal(tokPayload.p_calls[0].reasoning_tokens, 14200);
  assert.equal(tokPayload.p_calls[0].grok_conv_id, 'ODV1-waved-test0001-close-enforcer-c2-grok');
});
