import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { gradeWordsDraft3 } from '../core/circular_draft3.ts';

import {
  PHASE2_BACKUP_P2_PROMPT_CLASS3_RULE,
  PHASE2_BACKUP_P2_PROMPT_LEGACY,
  PHASE2_READER_P1_PROMPT,
  PHASE2_SENDBACK_P3_PROMPT,
  READER_POSTURE_D6_PROMPT,
  circularAnswerRule,
} from '../core/bad_testimony_dashboard.ts';
import { L4_LAYER_DEFINITION_RULE, L4_MAX_CHARS_RULE } from '../core/cure.ts';
import { DEBATER_POSTURE_PROMPT } from '../core/debater_posture.ts';
import { buildExitInterviewPrompt, buildExitInterviewRetryPrompt } from '../core/exit_interview.ts';
import { checkEnforcerFourLayerSubstance } from '../core/panel_pipeline.ts';
import {
  CHAPTER2_LAYER4_RULE_VERBATIM,
  REV43_SOURCE_CONNECTIVE_BAR_GUARD,
} from '../core/prompt_rules.ts';
import { hasValidLayerLinks, parseLayersRecord } from '../core/verdict_ledger.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
} from '../prompts/intake_prompts.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  ENFORCER_FOUR_LAYER_CORE,
  ENFORCER_POSTURE_PROMPT,
  getWaveBjL4FootingAndExclusionRule,
  JUDGE_ENFORCER_JAGR,
  JUDGE_FOUR_LAYER_CORE,
  JUDGES_LAYERS_RULE_240,
  PANEL_JUDGE_SYS_BASE,
  PANEL_METHOD_TOP,
  POSTURE_PART2 as PANEL_POSTURE_PART2,
  WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE,
  WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE_DRAFT5,
} from '../prompts/panel_prompts.ts';

// Ground (a) is compared here with the whole stored rule; the words that ask for a quoted ground under (b) have their own test (phase155).
delete process.env.CIRCULAR_GROUND_QUOTED_ENABLED;
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import { olderSignedWords } from './older_signed_words.ts';

const EXPECTED_CHAPTER2_VERBATIM =
  "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding.";

const sha16 = (s: string): string =>
  crypto.createHash('sha256').update(s, 'utf8').digest('hex').slice(0, 16);

const md5 = (s: string): string =>
  crypto.createHash('md5').update(s.replace(/\r\n/g, '\n'), 'utf8').digest('hex');

test('C11-1: CHAPTER2_LAYER4_RULE_VERBATIM matches Follow the Precepts Vol 1 Ch. 2 char-for-char (244 chars, 0 em/en dashes)', () => {
  assert.equal(CHAPTER2_LAYER4_RULE_VERBATIM, EXPECTED_CHAPTER2_VERBATIM);
  assert.equal(CHAPTER2_LAYER4_RULE_VERBATIM.length, 244);
  assert.equal(CHAPTER2_LAYER4_RULE_VERBATIM.includes('\u2014'), false);
  assert.equal(CHAPTER2_LAYER4_RULE_VERBATIM.includes('\u2013'), false);
  assert.equal(CHAPTER2_LAYER4_RULE_VERBATIM.includes('\r'), false);

  // Also verify char-for-char against inputs/kb_book_chapters_123_live.md when present in repo root
  const kbPath = path.resolve(process.cwd(), 'inputs/kb_book_chapters_123_live.md');
  if (fs.existsSync(kbPath)) {
    const kbText = fs.readFileSync(kbPath, 'utf8');
    const ch2Idx = kbText.indexOf('# Chapter 2 The Four Layers');
    assert.ok(ch2Idx >= 0, 'Chapter 2 heading must exist in kb_book_chapters_123_live.md');
    const ch2Slice = kbText.slice(ch2Idx);
    assert.ok(
      ch2Slice.includes(CHAPTER2_LAYER4_RULE_VERBATIM),
      'CHAPTER2_LAYER4_RULE_VERBATIM must stand verbatim in Follow the Precepts Chapter 2',
    );
  }
});

test('C11-2: Unified prompt places carry CHAPTER2_LAYER4_RULE_VERBATIM with 0 template leaks and all 130/240 char caps preserved', () => {
  const exitUser = buildExitInterviewPrompt({
    voteSide: 'CHALLENGER',
    verses: [
      {
        refLabel: 'Hebrews 7:14',
        kjvText: 'For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
        wordsText: 'G4271 prodelos: plain before all men',
        roundsText: '[CR1]',
      },
    ],
  });
  const exitRetry = buildExitInterviewRetryPrompt(['question 1: missing layers']);
  const assumeOut = runAssumeCheckBuild({
    init_seats: { run_token: 'ODV1-C11-TEST' },
    resolve_seats: { enforcer: { api_model: 'openai/gpt-6.2-sol', max_tokens: 16384 } },
    rounds: {
      cr1: '[CR1] Matthew 1:20 "Joseph, thou son of David"',
      cr2: '[CR2] Luke 2:48 "thy father and I"',
      cr3: '[CR3] LINK 1: SUPPORTED\nCHALLENGER\'S UNSUPPORTED-L4 PREMISES\n1. LINK 1: "Joseph was not father" -- ASSUMES: Joseph was not father -- ROWS GIVE: Luke 2:48 -- PRESSED WITH: Luke 2:48 "thy father and I" -- MEANS: Mary calls Joseph father',
      gr1: '[DR1] Matthew 1:18 "before they came together"',
      gr2: '[DR2] UNSUPPORTED-L4 PREMISES\n1. LINK 1: "Joseph knew Mary" -- ASSUMES: Joseph knew Mary -- ROWS GIVE: Matthew 1:25 -- PRESSED WITH: Matthew 1:25 "knew her not till" -- MEANS: Joseph abstained',
      dr3: '[DR3] LINK 1: SUPPORTED',
    },
  });
  const assumePromptBlob = JSON.stringify(assumeOut);
  const centralEnf = buildCentralEnforcerMessages(
    'Topic',
    '=== ROUNDS ===',
    '=== CHECKLIST ===',
    {},
    {},
  );
  const oversight = buildFinalOversightMessages(
    { CR1: '=== ROUNDS ===' },
    [],
    [],
    null,
  );
  const cp = createInitialCheckpoint({
    run_token: 'ODV1-C11-MD',
    topic: 'Test topic',
    dpos: 'YES',
    cpos: 'NO',
    defender_profile: 'oracle',
    challenger_profile: 'plain',
    catalog: [],
  });
  cp.request = {
    topic: 'Test topic',
    defender: { seat: 'claude', profile: 'oracle' },
    challenger: { seat: 'opus', profile: 'plain' },
  } as never;
  cp.seats = {
    defender: { seat: 'claude', fam: 'anthropic', api_model: 'anthropic/claude-sonnet-5.6', profile: 'oracle' },
    challenger: { seat: 'opus', fam: 'anthropic', api_model: 'anthropic/claude-opus-5.6', profile: 'plain' },
    judges: [],
    alternates: [],
  } as never;
  const md = formatDebateMarkdown(cp);

  const unifiedTexts: Array<[string, string]> = [
    ['REV43_SOURCE_CONNECTIVE_BAR_GUARD', REV43_SOURCE_CONNECTIVE_BAR_GUARD],
    ['L4_LAYER_DEFINITION_RULE', L4_LAYER_DEFINITION_RULE],
    ['DEBATER_POSTURE_PROMPT', DEBATER_POSTURE_PROMPT],
    ['buildExitInterviewUserPrompt', exitUser],
    ['runAssumeCheckBuild', assumePromptBlob],
    ['ENFORCER_FOUR_LAYER_CORE', ENFORCER_FOUR_LAYER_CORE],
    ['JUDGE_FOUR_LAYER_CORE', JUDGE_FOUR_LAYER_CORE],
    ['ENFORCER_POSTURE_PROMPT', ENFORCER_POSTURE_PROMPT],
    ['PANEL_METHOD_TOP', PANEL_METHOD_TOP],
    ['PANEL_JUDGE_SYS_BASE', PANEL_JUDGE_SYS_BASE],
    ['PANEL_POSTURE_PART2', PANEL_POSTURE_PART2],
    ['JUDGE_ENFORCER_JAGR', JUDGE_ENFORCER_JAGR],
    ['buildCentralEnforcerMessages[0]', centralEnf[0].content],
    ['buildFinalOversightMessages[0]', oversight[0].content],
    ['PHASE2_READER_P1_PROMPT', PHASE2_READER_P1_PROMPT],
    ['PHASE2_BACKUP_P2_PROMPT_LEGACY', PHASE2_BACKUP_P2_PROMPT_LEGACY],
    ['PHASE2_BACKUP_P2_PROMPT_CLASS3_RULE', PHASE2_BACKUP_P2_PROMPT_CLASS3_RULE],
    ['PHASE2_SENDBACK_P3_PROMPT', PHASE2_SENDBACK_P3_PROMPT],
    ['READER_POSTURE_D6_PROMPT', READER_POSTURE_D6_PROMPT],
    ['formatDebateMarkdown', md],
  ];

  for (const [label, txt] of unifiedTexts) {
    assert.ok(
      txt.includes(CHAPTER2_LAYER4_RULE_VERBATIM),
      `${label} must include CHAPTER2_LAYER4_RULE_VERBATIM`,
    );
    assert.equal(
      txt.includes('${CHAPTER2_LAYER4_RULE_VERBATIM}'),
      false,
      `${label} must never contain uninterpolated template literal`,
    );
  }

  // Verify 130 / 240 char caps preserved everywhere (WALL-17600 #4)
  assert.ok(L4_LAYER_DEFINITION_RULE.includes(L4_MAX_CHARS_RULE));
  assert.ok(L4_LAYER_DEFINITION_RULE.includes('The link is shown by the layers; it is not written inside the [L4] field.'));
  assert.ok(ENFORCER_FOUR_LAYER_CORE.includes('L4 field length MAX is 130 char.'));
  assert.ok(JUDGE_FOUR_LAYER_CORE.includes('L4 field length MAX is 240 char.'));
  assert.ok(ENFORCER_POSTURE_PROMPT.includes('L4 field length MAX is 130 char.'));
  assert.ok(PANEL_METHOD_TOP.includes('L4 field length MAX is 240 char.'));
  assert.ok(exitUser.includes('L4 field length MAX is 240 char.'));
  assert.ok(exitRetry.includes('L4 field length MAX is 240 char.'));
  assert.ok(centralEnf[0].content.includes('`[L4] <= 130` char cap'));

  // Verify qr_and_contradiction.ts, stages_panel.ts, and stages_rounds.ts reference CHAPTER2_LAYER4_RULE_VERBATIM cleanly
  const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
  for (const rel of [
    'supabase/functions/debate-engine-ts/core/qr_and_contradiction.ts',
    'supabase/functions/debate-engine-ts/orchestrator/stages_panel.ts',
    'supabase/functions/debate-engine-ts/orchestrator/stages_rounds.ts',
  ]) {
    const src = fs.readFileSync(path.resolve(repoRoot, rel), 'utf8');
    assert.ok(src.includes('CHAPTER2_LAYER4_RULE_VERBATIM'), `${rel} must use CHAPTER2_LAYER4_RULE_VERBATIM`);
    assert.equal(
      src.includes('a conclusion drawn from at least two prior layers ([L1]-[L3])'),
      false,
      `${rel} must not leave paraphrased Layer 4 definition behind`,
    );
  }
});

test('C11-3: Joined Commit 11+12 Ground (a) Draft 5 default-OFF switch, short schema lines untouched, and Plain Debater prompts 0-byte locked (Rulings 382/383)', t => {
  olderSignedWords(t);
  const prevC12 = process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED;
  try {
    // Switch OFF (default): live d22cc7e2e Ground (a) + Final Oversight clause
    delete process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED;
    assert.ok(
      getWaveBjL4FootingAndExclusionRule().includes(
        '(a) the block stating the [L4] exhibits fewer than two prior layers ([L1]-[L3]) for it; or ',
      ),
      'Switch OFF must print exact live Ground (a)',
    );
    const oversightOff = buildFinalOversightMessages({ CR1: 'ROUNDS' }, [], [], null)[0].content;
    assert.ok(
      oversightOff.includes(
        'APPROVE "UNFOOTED_L4" when grounded in fewer than two prior layers ([L1]-[L3]) or circular footing under (b); VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the block exhibits >=2 prior layers ([L1]-[L3]) and no circular step under (b) is quoted',
      ),
      'Switch OFF Final Oversight must print exact live clause',
    );

    // Switch ON: exact Commit 12 Draft 5 (`27e40fad6`) from shared CHAPTER2_LAYER4_RULE_VERBATIM
    process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED = 'true';
    assert.equal(getWaveBjL4FootingAndExclusionRule(), gradeWordsDraft3(WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE_DRAFT5, circularAnswerRule()));
    assert.ok(
      getWaveBjL4FootingAndExclusionRule().includes(
        `(a) the [L4] fails this rule: "${CHAPTER2_LAYER4_RULE_VERBATIM}"; or `,
      ),
      'Switch ON Ground (a) must carry exact Commit 12 Draft 5 wording',
    );
    const oversightOn = buildFinalOversightMessages({ CR1: 'ROUNDS' }, [], [], null)[0].content;
    assert.ok(
      oversightOn.includes(
        'APPROVE "UNFOOTED_L4" when the [L4] fails the rule quoted in (a) or has circular footing under (b); VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the [L4] meets the rule quoted in (a) and no circular step under (b) is quoted',
      ),
      'Switch ON Final Oversight Ground (a) sentence must carry exact Commit 12 Draft 5 wording',
    );
  } finally {
    if (prevC12 === undefined) delete process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED;
    else process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED = prevC12;
  }

  // JUDGES_LAYERS_RULE_240 stays MD5-locked (5e95ec08c Chapter 2 Lines Draft 2 Part A)
  assert.equal(md5(JUDGES_LAYERS_RULE_240), '74c40a37d0c7bb1599bc130aaec136c2');

  // Plain Debater prompts & locked prompts/intake_prompts.ts stay 0-byte locked (Rulings 382/383)
  const plainBuilt = buildInitSystemPrompts({
    topic: 'Did Christ have a biological father?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    guardsText: 'DG-8 PRIVATE GUARD',
  });
  assert.equal(Buffer.byteLength(plainBuilt.csys, 'utf8'), EXPECTED_PLAIN_CSYS_LENGTH);
  assert.equal(sha16(plainBuilt.csys), EXPECTED_PLAIN_CSYS_SHA256_16);
});

test('C11-4 (WALL-17600 #2 mandatory 12-14 ruling test): block showing its layers with NO separate linking prose inside [L4] MUST STAND', () => {
  const matt120 =
    'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.';
  const rom13 =
    'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';
  const acts230 =
    'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;';
  const sampleRecord =
    `Matthew 1:20 "${matt120}" ` +
    `Romans 1:3 "${rom13}" sperma (G4690): seed, offspring. ` +
    `Acts 2:30 "${acts230}"`;
  const kjvMap = new Map<string, string>([
    ['matthew 1:20', matt120],
    ['romans 1:3', rom13],
    ['acts 2:30', acts230],
  ]);

  // [L4] contains ONLY the concise inference (63 chars, NO separate linking prose inside [L4] itself)
  const enforcerLine =
    'AGREE -- [L1] Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife" ' +
    '| [L2] sperma (G4690): seed, offspring ' +
    '| [L3] Romans 1:3 "made of the seed of David according to the flesh"; Acts 2:30 "of the fruit of his loins, according to the flesh" ' +
    '| [L4] The Davidic flesh seed comes through Joseph, the named husband.';
  const enfRes = checkEnforcerFourLayerSubstance(enforcerLine, 'E-COL', sampleRecord, kjvMap, { verdict: 'AGREE' });
  assert.equal(
    enfRes.ok,
    true,
    `Enforcer block with shown layers and concise [L4] (no separate linking prose inside [L4]) must stand; got missing=${JSON.stringify(enfRes.missing)}`,
  );

  // Structured JSON layers with separate `links` field and concise `l4` (no linking prose inside `l4`) must also stand
  const structuredLayers = {
    l1: 'Matthew 1:20 "Joseph, thou son of David, fear not to take unto thee Mary thy wife"',
    l2: 'sperma (G4690): seed, offspring',
    l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
    links: {
      l1: 'Matthew 1:20 names Joseph as son of David and Mary as his wife.',
      l2: 'G4690 sperma denotes physical seed and offspring.',
      l3: 'Romans 1:3 requires Christ to be made of the seed of David according to the flesh.',
    },
    l4: 'The Davidic flesh seed comes through Joseph, the named husband.',
  };
  assert.equal(hasValidLayerLinks(structuredLayers), true, 'Structured layers with concise l4 and links must pass hasValidLayerLinks');
  const parsed = parseLayersRecord(structuredLayers);
  assert.ok(parsed && parsed.l4 === structuredLayers.l4);
  assert.ok(structuredLayers.l4.length <= 130);
});
