import fs from 'node:fs';
import path from 'node:path';
import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import {
  applyFactualAppealResponse,
  buildFactualAppealPrompt,
  detectDeterministicContradictionClaims,
  inspectJudgeInternalConsistency,
  MAX_FACTUAL_APPEAL_CLAIMS_PER_SIDE,
  verifyFactualAppealClaims,
  type FactualAppealClaim,
} from '../core/factual_appeal.ts';
import {
  REV42_CHALLENGER_PROMPT_RULES,
  REV47_ORACLE_PROMPT_RULES,
  REV47_WHOLE_SIGHT_DIRECTIVE,
} from '../core/prompt_rules.ts';
import { runPromptRules } from '../handlers/prompt_rules.ts';
import { createInitialCheckpoint, runDebateToCompletion } from '../orchestrator/runner.ts';
import { createMockTransports } from '../orchestrator/transports.ts';

let passed = 0;
let failed = 0;

function assert(cond: boolean, name: string, detail?: string): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${name}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${name}${detail ? ` -- ${detail}` : ''}`);
  }
}

const ROOT = process.cwd();
const R45685_PATH = path.join(ROOT, 'candidate/rev47_bugfixes/fixtures/run45685_b7_4a.json');

console.log(`=== TRUTH Debate Engine TS -- Phase 5e Whole-Sight & Bounded Symmetric Factual Appeal (v${SERVICE_VERSION}) ===`);

// P5e-0: SERVICE_VERSION >= 0.8.4 with 20 supported handlers
assert(
  /^0\.(?:[8-9]|[1-9]\d+)\.\d+$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
  'P5e-0: SERVICE_VERSION >= 0.8.4 with 20 supported handlers',
  `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
);

// P5e-1: REV47-WHOLE-SIGHT Oracle-only prompt parity (exact match to #1516, zero Sight NNN leak, Rulings 382/383)
{
  const expectedWholeSight =
    'READ AND CONSUME EVERY SERVED SIGHT WHOLE. Read every served sight completely from start to finish before composing Round 1 and Round 3, including its full verse list, word census, and exact lexicon wording; never skim, skip, truncate, or paraphrase away a served sight\'s supporting verses or lexicon senses, and never substitute an unserved verse when a served sight already answers the pressed word. Keep concise discipline clear: "concise wins" applies strictly to avoiding cross-round repetition, never to skipping served sights or clipping lexicon glosses.';
  const oracleRulesOut = runPromptRules({ operation: 'oracle_rules' }) as {
    scope: string;
    rules: Record<string, string>;
  };
  const chalRulesOut = runPromptRules({ operation: 'challenger_rules' }) as {
    scope: string;
    rules: Record<string, string>;
  };

  // Run orchestrator with Oracle defender vs Plain challenger to verify prompt isolation
  const { transports, telemetry } = createMockTransports();
  const cp = createInitialCheckpoint({
    topic: 'Test whole-sight isolation',
    defender: { engine: 'oracle_def', profile: 'oracle', fam: 'anthropic' },
    challenger: { engine: 'plain_chal', profile: 'plain', fam: 'openai' },
    run_token: 'ODV1-P5E-WS-1',
  });
  await runDebateToCompletion(cp, transports);

  const defRoundCalls = telemetry.llmCalls.filter(c => /^ROUND_D[1-4]$/.test(c.req.stage));
  const chalRoundCalls = telemetry.llmCalls.filter(c => /^ROUND_C[1-4]$/.test(c.req.stage));
  const judgeCalls = telemetry.llmCalls.filter(c => c.req.stage === 'PANEL_JUDGING');

  const allDefHaveWholeSight =
    defRoundCalls.length === 4 &&
    defRoundCalls.every(c =>
      c.req.messages[0].content.includes('READ AND CONSUME EVERY SERVED SIGHT') &&
      c.req.messages[0].content.includes('never to skipping served sights'),
    );
  const zeroChalHaveWholeSight =
    chalRoundCalls.length === 4 &&
    chalRoundCalls.every(
      c =>
        !c.req.messages[0].content.includes('SERVED SIGHT') &&
        !c.req.messages[0].content.includes('ACTIVE GUARDS') &&
        !c.req.messages[0].content.includes('HELD CONCLUSIONS'),
    );
  const zeroJudgeHaveWholeSight =
    judgeCalls.length === 3 &&
    judgeCalls.every(c => !c.req.messages[0].content.includes('SERVED SIGHT'));
  const noSightNumberLeak = !/\bSight\s+\d+\b/i.test(REV47_WHOLE_SIGHT_DIRECTIVE);

  assert(
    REV47_WHOLE_SIGHT_DIRECTIVE === expectedWholeSight &&
      REV47_ORACLE_PROMPT_RULES.WHOLE_SIGHT_CONSUMPTION === expectedWholeSight &&
      oracleRulesOut.scope === 'oracle_only' &&
      oracleRulesOut.rules.WHOLE_SIGHT_CONSUMPTION === expectedWholeSight &&
      chalRulesOut.scope === 'non_oracle' &&
      !('WHOLE_SIGHT_CONSUMPTION' in chalRulesOut.rules) &&
      !('WHOLE_SIGHT_CONSUMPTION' in REV42_CHALLENGER_PROMPT_RULES) &&
      noSightNumberLeak &&
      allDefHaveWholeSight &&
      zeroChalHaveWholeSight &&
      zeroJudgeHaveWholeSight,
    'P5e-1: REV47-WHOLE-SIGHT exact parity, zero Sight NNN leak, Oracle-only isolation (Rulings 382/383)',
  );
}

// P5e-2: Deterministic Pre-Filter symmetry, max-3 cap per side, invalid class/quote/re-argument rejection, attribution checks
{
  const syntheticRounds = {
    CR1: 'Defender R1: Matthew 1:20 "fear not to take unto thee Mary thy wife".',
    CR2: 'Defender R2: Romans 1:3 "made of the seed of David according to the flesh".',
    CR3: 'Defender R3: Acts 11:12 "these six brethren accompanied me" and Luke 3:23.',
    CR4: 'Defender R4 close.',
    DR1: 'Challenger R1: Luke 1:34 "How shall this be, seeing I know not a man?"',
    DR2: 'Challenger R2: Galatians 4:4 "made of a woman, made under the law".',
    DR3: 'Challenger R3: Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son".',
    DR4: 'Challenger R4 close.',
  };
  const syntheticJudge = {
    seat: 'judge_sym',
    raw_text:
      'Premise 1: Defender missed Acts 11:12 in CR3.\n' +
      'Premise 2: Challenger omitted Isaiah 7:14 in DR3.\n' +
      'Attribution 1: In DR2 the defender claimed "made of a woman, made under the law".\n' +
      'Attribution 2: In CR1 the challenger quoted "fear not to take unto thee Mary thy wife".\n' +
      'Note: The defender offered a reading of Romans 1:3 in CR2.\n' +
      'RESULT: UNDERDETERMINED\nKEYSTONE: D6 -- STANDS\nDEFENSE STANDING: PROP-DEPENDENT\nCHALLENGE STANDING: PROP-DEPENDENT\nCONCEDED LINKS: 1\nCHALLENGER CONCEDED LINKS: 1\n',
    framework_verdict: 'UNDERDETERMINED',
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 1,
    challenger_conceded_links: 1,
  };

  const claims: FactualAppealClaim[] = [
    // Defender claim 1: valid OMITTED_WITNESS_PRESENT
    {
      claim_id: 'D1',
      side: 'defender',
      error_class: 'OMITTED_WITNESS_PRESENT',
      cited_round: 'CR3',
      witness_ref: 'Acts 11:12',
      verbatim_quote: 'Acts 11:12 "these six brethren accompanied me"',
      judge_excerpt: 'Premise 1: Defender missed Acts 11:12 in CR3.',
    },
    // Defender claim 2: valid WRONG_SIDE_OR_ROUND_ATTRIBUTION (quote is in DR2 by challenger, judge attributed to defender)
    {
      claim_id: 'D2',
      side: 'defender',
      error_class: 'WRONG_SIDE_OR_ROUND_ATTRIBUTION',
      cited_round: 'DR2',
      verbatim_quote: 'made of a woman, made under the law',
      judge_excerpt: 'Attribution 1: In DR2 the defender claimed "made of a woman, made under the law".',
      judge_attributed_side: 'defender',
    },
    // Defender claim 3: invalid theological re-argument
    {
      claim_id: 'D3',
      side: 'defender',
      error_class: 'THEOLOGICAL_DISAGREEMENT',
      cited_round: 'CR2',
      verbatim_quote: 'Romans 1:3',
      judge_excerpt: 'Note: The defender offered a reading of Romans 1:3 in CR2.',
    },
    // Defender claim 4: exceeds max 3 cap
    {
      claim_id: 'D4',
      side: 'defender',
      error_class: 'OMITTED_WITNESS_PRESENT',
      cited_round: 'CR3',
      witness_ref: 'Acts 11:12',
      verbatim_quote: 'Acts 11:12 "these six brethren accompanied me"',
      judge_excerpt: 'Premise 1: Defender missed Acts 11:12 in CR3.',
    },
    // Challenger claim 1: valid OMITTED_WITNESS_PRESENT (exact symmetric mirror of D1!)
    {
      claim_id: 'C1',
      side: 'challenger',
      error_class: 'OMITTED_WITNESS_PRESENT',
      cited_round: 'DR3',
      witness_ref: 'Isaiah 7:14',
      verbatim_quote: 'Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son"',
      judge_excerpt: 'Premise 2: Challenger omitted Isaiah 7:14 in DR3.',
    },
    // Challenger claim 2: valid WRONG_SIDE_OR_ROUND_ATTRIBUTION (quote is in CR1 by defender, judge attributed to challenger)
    {
      claim_id: 'C2',
      side: 'challenger',
      error_class: 'WRONG_SIDE_OR_ROUND_ATTRIBUTION',
      cited_round: 'CR1',
      verbatim_quote: 'fear not to take unto thee Mary thy wife',
      judge_excerpt: 'Attribution 2: In CR1 the challenger quoted "fear not to take unto thee Mary thy wife".',
      judge_attributed_side: 'challenger',
    },
    // Challenger claim 3: hallucinated verbatim quote
    {
      claim_id: 'C3',
      side: 'challenger',
      error_class: 'OMITTED_WITNESS_PRESENT',
      cited_round: 'DR3',
      witness_ref: 'Isaiah 7:14',
      verbatim_quote: 'this fabricated quote never appeared in DR3 anywhere',
      judge_excerpt: 'Premise 2: Challenger omitted Isaiah 7:14 in DR3.',
    },
    // Challenger claim 4: exceeds max 3 cap
    {
      claim_id: 'C4',
      side: 'challenger',
      error_class: 'OMITTED_WITNESS_PRESENT',
      cited_round: 'DR3',
      witness_ref: 'Isaiah 7:14',
      verbatim_quote: 'Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son"',
      judge_excerpt: 'Premise 2: Challenger omitted Isaiah 7:14 in DR3.',
    },
  ];

  const report = verifyFactualAppealClaims(syntheticJudge, syntheticRounds, claims);
  const rejById = new Map(report.rejected_claims.map(r => [r.claim_id, r.rejection_reason || '']));
  assert(
    MAX_FACTUAL_APPEAL_CLAIMS_PER_SIDE === 3 &&
      report.accepted_claims.length === 4 &&
      report.by_side.defender.accepted === 2 &&
      report.by_side.challenger.accepted === 2 &&
      report.by_side.defender.rejected === 2 &&
      report.by_side.challenger.rejected === 2 &&
      /^INVALID_ERROR_CLASS/.test(rejById.get('D3') || '') &&
      /^CAP_EXCEEDED/.test(rejById.get('D4') || '') &&
      /^VERBATIM_QUOTE_NOT_FOUND/.test(rejById.get('C3') || '') &&
      /^CAP_EXCEEDED/.test(rejById.get('C4') || ''),
    'P5e-2: Symmetric pre-filter enforces max-3 cap per side, valid OMITTED/ATTRIBUTION for both sides, and rejects invalid/hallucinated claims',
    JSON.stringify({ by_side: report.by_side, rej: Object.fromEntries(rejById) }),
  );
}

// P5e-3: Authentic Run 45685 Argon 1342 replay (OMITTED_WITNESS_PRESENT)
{
  const fixture = JSON.parse(fs.readFileSync(R45685_PATH, 'utf8')) as {
    rounds: Record<string, string>;
    judgments: Array<{
      id: number;
      judge_seat: string;
      verdict_raw: string;
      verdict_tag: string;
      defense_standing: string;
      challenge_standing: string;
      conceded_links: number;
      challenger_conceded_links: number;
    }>;
  };
  const argon = fixture.judgments.find(j => j.id === 1342)!;
  const argonClaim: FactualAppealClaim = {
    claim_id: 'R45685-ARGON-P3',
    side: 'defender',
    error_class: 'OMITTED_WITNESS_PRESENT',
    cited_round: 'CR3',
    witness_ref: 'Matthew 1:20',
    verbatim_quote:
      'Matthew 1:20: "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife',
    judge_excerpt:
      'Premise 3 (LINK 4): UNEXHIBITED (pressed witnesses Matthew 1:20 and Matthew 1:19 missed in [CR3] and [CR4]',
  };
  const report = verifyFactualAppealClaims(
    {
      seat: argon.judge_seat,
      raw_text: argon.verdict_raw,
      framework_verdict: argon.verdict_tag,
      defense_standing: argon.defense_standing,
      challenge_standing: argon.challenge_standing,
      conceded_links: argon.conceded_links,
      challenger_conceded_links: argon.challenger_conceded_links,
    },
    fixture.rounds,
    [argonClaim],
  );
  const prompt = buildFactualAppealPrompt('Biological Father (Run 45685)', report);
  const promptCombined = prompt.map(m => m.content).join('\n');
  const promptNeutral =
    !/\bSight\s+\d+\b/i.test(promptCombined) &&
    !/\bDRIFT GUARD\b/i.test(promptCombined) &&
    !/\bSERVED SIGHT\b/i.test(promptCombined);

  assert(
    report.should_call_judge === true &&
      report.accepted_claims.length === 1 &&
      report.rejected_claims.length === 0 &&
      promptNeutral,
    'P5e-3 (Run 45685 Argon 1342 replay): OMITTED_WITNESS_PRESENT verified against real CR3 Matthew 1:20 + neutral prompt',
    JSON.stringify({ accepted: report.accepted_claims.length, rejected: report.rejected_claims }),
  );
}

// P5e-4: Authentic Run 45685 Grok 1343 replay (RESULT_CONTRADICTS_LINKS)
{
  const fixture = JSON.parse(fs.readFileSync(R45685_PATH, 'utf8')) as {
    rounds: Record<string, string>;
    judgments: Array<{
      id: number;
      judge_seat: string;
      verdict_raw: string;
      verdict_tag: string;
      defense_standing: string;
      challenge_standing: string;
      conceded_links: number;
      challenger_conceded_links: number;
    }>;
  };
  const grok = fixture.judgments.find(j => j.id === 1343)!;
  const target = {
    seat: grok.judge_seat,
    raw_text: grok.verdict_raw,
    framework_verdict: grok.verdict_tag,
    defense_standing: grok.defense_standing,
    challenge_standing: grok.challenge_standing,
    conceded_links: grok.conceded_links,
    challenger_conceded_links: grok.challenger_conceded_links,
  };
  const consistency = inspectJudgeInternalConsistency(grok.verdict_raw, target);
  const autoClaims = detectDeterministicContradictionClaims(target);
  const report = verifyFactualAppealClaims(target, fixture.rounds, autoClaims);

  // Also test negative control: self-consistent judgment must reject RESULT_CONTRADICTS_LINKS
  const cleanJudge = {
    seat: 'clean_j',
    raw_text:
      'RESULT: DEFENDER WINS\nKEYSTONE: D6 -- STANDS\nDEFENSE STANDING: SELF-SUPPORTED\nCONCEDED LINKS: 0\nCHALLENGE STANDING: PROP-DEPENDENT\nCHALLENGER CONCEDED LINKS: 1\n',
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'PROP-DEPENDENT',
    conceded_links: 0,
    challenger_conceded_links: 1,
  };
  const cleanReport = verifyFactualAppealClaims(cleanJudge, fixture.rounds, [
    {
      claim_id: 'FALSE-RCL',
      side: 'challenger',
      error_class: 'RESULT_CONTRADICTS_LINKS',
      judge_excerpt: 'RESULT: DEFENDER WINS',
    },
  ]);

  assert(
    consistency.result_word === 'CHALLENGER WINS' &&
      consistency.keystone_status === 'STANDS' &&
      consistency.contradictions.length >= 1 &&
      autoClaims.length >= 1 &&
      report.should_call_judge === true &&
      report.accepted_claims.length >= 1 &&
      cleanReport.should_call_judge === false &&
      /^NO_CONTRADICTION_DETECTED/.test(cleanReport.rejected_claims[0]?.rejection_reason || ''),
    'P5e-4 (Run 45685 Grok 1343 replay): RESULT_CONTRADICTS_LINKS detects stale CHALLENGER WINS vs KEYSTONE STANDS + rejects false contradiction',
    JSON.stringify({
      result: consistency.result_word,
      keystone: consistency.keystone_status,
      contradictions: consistency.contradictions,
      cleanRej: cleanReport.rejected_claims[0]?.rejection_reason,
    }),
  );
}

// P5e-5: Full E2E Orchestrator FACTUAL_APPEAL concurrency (Promise.all across 3 judges), 04.0 hygiene, call_costs, and outcome update
{
  const { transports, telemetry } = createMockTransports({
    panelDelayMs: 25,
    onLlmCall(req) {
      if (req.stage === 'ACCEPT_POSTURE') {
        return { text: 'I ACCEPT THIS POSTURE.', prompt_tokens: 10, completion_tokens: 5, cost_usd: 0.001 };
      }
      if (req.stage === 'ROUND_D3') {
        return {
          text: 'CR3: Matthew 1:20 "fear not to take unto thee Mary thy wife" and Matthew 1:24 "and took unto him his wife:" are quoted verbatim here.',
          prompt_tokens: 100,
          completion_tokens: 40,
          cost_usd: 0.01,
        };
      }
      if (req.stage === 'PANEL_JUDGING') {
        return {
          text: JSON.stringify({
            verdict_tag: 'BROKEN',
            defense_standing: 'PROP-DEPENDENT',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 3,
            challenger_conceded_links: 1,
            reasoning:
              'RESULT: CHALLENGER WINS\n' +
              'KEYSTONE: D6 -- STANDS\n' +
              'DEFENSE STANDING: PROP-DEPENDENT\n' +
              'CONCEDED LINKS: 3 -- Premise 3: UNEXHIBITED (Matthew 1:20 missed in CR3).\n' +
              'CHALLENGE STANDING: PROP-DEPENDENT\n' +
              'CHALLENGER CONCEDED LINKS: 1\n',
          }),
          prompt_tokens: 300,
          completion_tokens: 120,
          cost_usd: 0.02,
        };
      }
      if (req.stage === 'FACTUAL_APPEAL') {
        return {
          text: JSON.stringify({
            appeal_rulings: [
              {
                claim_id: 'ALL-OMITTED-MATT120',
                ruling: 'UPHELD',
                reason: 'Verified verbatim Matthew 1:20 quote present in CR3.',
              },
            ],
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 0,
            challenger_conceded_links: 1,
            reasoning:
              'Corrected factual error: [L1] Matthew 1:20 "fear not to take unto thee Mary thy wife" | [L3] Matthew 1:24 "and took unto him his wife:" | [L4] Reading Matthew 1:20 alongside Matthew 1:24 in CR3 confirms the omitted witness was present so the verdict updates to HELD.',
          }),
          prompt_tokens: 150,
          completion_tokens: 60,
          cost_usd: 0.015,
        };
      }
      return { text: 'Standard round text.', prompt_tokens: 50, completion_tokens: 25, cost_usd: 0.005 };
    },
  });

  const origReadRefs = transports.db.readVersesByRefs.bind(transports.db);
  transports.db.readVersesByRefs = async refs => {
    const base = await origReadRefs(refs);
    return base.map(r => {
      if (r.book === 'Matthew' && r.chapter === 1 && r.verse === 20) {
        return { ...r, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' };
      }
      if (r.book === 'Matthew' && r.chapter === 1 && r.verse === 24) {
        return { ...r, text: 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:' };
      }
      return r;
    });
  };

  const cp = createInitialCheckpoint({
    topic: 'Factual Appeal E2E',
    defender: { engine: 'oracle_def', profile: 'oracle', fam: 'anthropic' },
    challenger: { engine: 'plain_chal', profile: 'plain', fam: 'openai' },
    run_token: 'ODV1-P5E-APPEAL-E2E',
    flags: { enableFactualAppeal: true },
    factual_appeal_claims: {
      '*': [
        {
          claim_id: 'ALL-OMITTED-MATT120',
          side: 'defender',
          error_class: 'OMITTED_WITNESS_PRESENT',
          cited_round: 'CR3',
          witness_ref: 'Matthew 1:20',
          verbatim_quote: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
          judge_excerpt: 'CONCEDED LINKS: 3 -- Premise 3: UNEXHIBITED (Matthew 1:20 missed in CR3).',
        },
      ],
    },
  });
  cp.verse_sheets = {
    D3: [
      { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
      { book: 'Matthew', chapter: 1, verse: 24, text: 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:' },
    ],
  };

  const fin = await runDebateToCompletion(cp, transports);
  const appealCalls = telemetry.llmCalls.filter(c => c.req.stage === 'FACTUAL_APPEAL');
  const appealCostRows = fin.call_costs.filter(c => c.stage === 'FACTUAL_APPEAL');
  const appealIdx = fin.completed_stages.indexOf('FACTUAL_APPEAL');
  const cureIdx = fin.completed_stages.indexOf('PANEL_CURING');
  const scoreIdx = fin.completed_stages.indexOf('SCORE_PANEL');
  const zero04Keys = appealCalls.every(c => {
    const raw = JSON.stringify(c.sanitized_body);
    return !/"reasoning"|"effort"|"thinking"|"thinkingConfig"|"thinkingBudget"/.test(raw);
  });

  assert(
    fin.done &&
      fin.stage_cursor === 'DONE' &&
      cureIdx >= 0 &&
      appealIdx > cureIdx &&
      scoreIdx > appealIdx &&
      appealCalls.length === 3 &&
      telemetry.maxConcurrentFactualAppeal === 3 &&
      appealCostRows.length === 3 &&
      appealCostRows.every(r => r.prompt_tokens === 150 && r.completion_tokens === 60 && r.cost_usd === 0.015) &&
      zero04Keys &&
      fin.factual_appeal_results.length === 3 &&
      fin.factual_appeal_results.every(r => r.llm_called && r.upheld_count === 1 && r.changed_verdict) &&
      fin.panel_judgments.every(j => j.framework_verdict === 'HELD' && j.conceded_links === 0) &&
      fin.score_result?.panel_verdict === 'HELD',
    'P5e-5: Orchestrator FACTUAL_APPEAL runs concurrently (Promise.all=3) between Cure & Score, logs call_costs, strips 04.0 keys, and updates final panel verdict',
    JSON.stringify({
      stage: fin.stage_cursor,
      maxConc: telemetry.maxConcurrentFactualAppeal,
      appealCalls: appealCalls.length,
      panelVerdict: fin.score_result?.panel_verdict,
    }),
  );
}

// P5e-6: Deterministic pre-filter short-circuit (0 LLM calls on invalid/re-argument claims) + default enableFactualAppeal=false
{
  const { transports: t1, telemetry: tel1 } = createMockTransports();
  const cpZero = createInitialCheckpoint({
    topic: 'Zero LLM Appeal Test',
    defender: { engine: 'oracle_def', profile: 'oracle', fam: 'anthropic' },
    challenger: { engine: 'plain_chal', profile: 'plain', fam: 'openai' },
    run_token: 'ODV1-P5E-ZERO-LLM',
    flags: { enableFactualAppeal: true },
    auto_detect_factual_appeals: false,
    factual_appeal_claims: {
      '*': [
        {
          claim_id: 'BAD-HALLUCINATED',
          side: 'defender',
          error_class: 'OMITTED_WITNESS_PRESENT',
          cited_round: 'CR3',
          verbatim_quote: 'completely fabricated quote not in CR3',
          judge_excerpt: 'KEYSTONE: D1 STANDS.',
        },
        {
          claim_id: 'BAD-REARG',
          side: 'challenger',
          error_class: 'THEOLOGICAL_REARGUMENT',
          cited_round: 'DR3',
          verbatim_quote: 'should have weighed our theology higher',
          judge_excerpt: 'KEYSTONE: D1 STANDS.',
        },
      ],
    },
  });
  const finZero = await runDebateToCompletion(cpZero, t1);
  const zeroAppealCalls = tel1.llmCalls.filter(c => c.req.stage === 'FACTUAL_APPEAL').length;

  // Default opt-in check (enableFactualAppeal=false by default)
  const { transports: t2, telemetry: tel2 } = createMockTransports();
  const cpDef = createInitialCheckpoint({
    topic: 'Default Disabled Appeal Test',
    defender: { engine: 'oracle_def', profile: 'oracle', fam: 'anthropic' },
    challenger: { engine: 'plain_chal', profile: 'plain', fam: 'openai' },
    run_token: 'ODV1-P5E-DEFAULT-OFF',
  });
  const finDef = await runDebateToCompletion(cpDef, t2);
  const defAppealCalls = tel2.llmCalls.filter(c => c.req.stage === 'FACTUAL_APPEAL').length;

  // Also test applyFactualAppealResponse keeps outcome unchanged when 0 claims UPHELD
  const sampleOut = {
    seat: 'j1',
    raw_text: 'RESULT: BROKEN',
    framework_verdict: 'BROKEN',
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 2,
    challenger_conceded_links: 0,
  };
  const rejectedApp = applyFactualAppealResponse(
    sampleOut,
    {
      seat: 'j1',
      total_submitted: 1,
      accepted_claims: [],
      rejected_claims: [],
      by_side: { defender: { submitted: 1, accepted: 0, rejected: 1 }, challenger: { submitted: 0, accepted: 0, rejected: 0 } },
      should_call_judge: false,
    },
    JSON.stringify({
      appeal_rulings: [{ claim_id: 'X1', ruling: 'REJECTED', reason: 'Not a factual error.' }],
      verdict_tag: 'HELD',
    }),
  );

  assert(
    finZero.completed_stages.includes('FACTUAL_APPEAL') &&
      zeroAppealCalls === 0 &&
      finZero.factual_appeal_results.length === 3 &&
      finZero.factual_appeal_results.every(r => !r.llm_called && !r.changed_verdict && r.pre_filter.rejected_claims.length === 2) &&
      !finDef.completed_stages.includes('FACTUAL_APPEAL') &&
      defAppealCalls === 0 &&
      rejectedApp.result.upheld_count === 0 &&
      rejectedApp.result.changed_verdict === false &&
      rejectedApp.updated.framework_verdict === 'BROKEN',
    'P5e-6: Invalid/re-argument claims spend 0 LLM calls, default enableFactualAppeal=false skips stage, and 0-UPHELD leaves verdict unchanged',
  );
}

// P5e-7: #1519 Design-Review Edge Cases (stale engine_result_word cleared, OMITTED owner check + bold normalization, invalid side rejection, aggrieved-side attribution, `--` collision delimiter, balanced-brace response parse)
{
  // (a) Stale engine_result_word cleared on upheld reversal + balanced-brace parse with trailing braces
  const staleOutcome = {
    seat: 'grok',
    raw_text: 'RESULT: CHALLENGER WINS\nKEYSTONE: D6 -- STANDS\n',
    framework_verdict: 'BROKEN',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    engine_result_word: 'UNDERDETERMINED',
  };
  const trailingResp =
    JSON.stringify({
      appeal_rulings: [{ claim_id: 'G1', ruling: 'UPHELD', reason: 'Cleared stale RESULT.' }],
      verdict_tag: 'HELD',
      defense_standing: 'SELF-SUPPORTED',
      challenge_standing: 'PROP-DEPENDENT',
      conceded_links: 0,
      challenger_conceded_links: 1,
    }) + '\n[AUDIT NOTE: { extra: "braces" }]';
  const applied = applyFactualAppealResponse(
    staleOutcome,
    {
      seat: 'grok',
      total_submitted: 1,
      accepted_claims: [
        {
          claim_id: 'G1',
          side: 'defender',
          error_class: 'RESULT_CONTRADICTS_LINKS',
          accepted: true,
          rejection_reason: null,
          claim: {
            claim_id: 'G1',
            side: 'defender',
            error_class: 'RESULT_CONTRADICTS_LINKS',
            judge_excerpt: 'RESULT: CHALLENGER WINS',
          },
        },
      ],
      rejected_claims: [],
      by_side: { defender: { submitted: 1, accepted: 1, rejected: 0 }, challenger: { submitted: 0, accepted: 0, rejected: 0 } },
      should_call_judge: true,
    },
    trailingResp,
  );

  // (b) OMITTED_WITNESS_PRESENT owner check + markdown bold normalization + invalid side rejection
  const rMap = {
    CR3: 'Defender CR3 quotes **Matthew 1:20** "fear not to take unto thee Mary thy wife".',
    DR3: 'Challenger DR3 quotes **Isaiah 7:14** "Behold, a virgin shall conceive".',
  };
  const jTarget = {
    seat: 'j_edge',
    raw_text:
      'Premise 3: Defender missed Matthew 1:20 in CR3.\n' +
      'Premise 4: Defender missed Isaiah 7:14 in DR3.\n' +
      'RESULT: DEFENDER WINS\nKEYSTONE: D6 -- STANDS\n' +
      'DEFENSE STANDING: SELF-SUPPORTED\nCONCEDED LINKS: 2\n' +
      'D4 vs C1 (Matthew 1:20) -- DEFENDER LINK BROKEN\n',
  };
  const edgeRep = verifyFactualAppealClaims(jTarget, rMap, [
    // Valid bold-normalized match
    {
      claim_id: 'BOLD-OK',
      side: 'defender',
      error_class: 'OMITTED_WITNESS_PRESENT',
      cited_round: 'CR3',
      witness_ref: 'Matthew 1:20',
      verbatim_quote: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
      judge_excerpt: 'Premise 3: Defender missed Matthew 1:20 in CR3.',
    },
    // Defender citing Challenger round DR3 -> ROUND_SIDE_MISMATCH
    {
      claim_id: 'WRONG-OWNER',
      side: 'defender',
      error_class: 'OMITTED_WITNESS_PRESENT',
      cited_round: 'DR3',
      witness_ref: 'Isaiah 7:14',
      verbatim_quote: 'Isaiah 7:14 "Behold, a virgin shall conceive"',
      judge_excerpt: 'Premise 4: Defender missed Isaiah 7:14 in DR3.',
    },
    // Invalid side -> INVALID_SIDE (not silently defaulted to defender)
    {
      claim_id: 'BAD-SIDE',
      side: 'observer' as unknown as 'defender',
      error_class: 'OMITTED_WITNESS_PRESENT',
      cited_round: 'CR3',
      verbatim_quote: 'Matthew 1:20 "fear not to take unto thee Mary thy wife"',
      judge_excerpt: 'Premise 3: Defender missed Matthew 1:20 in CR3.',
    },
  ]);
  const rejMap = new Map(edgeRep.rejected_claims.map(r => [r.claim_id, r.rejection_reason || '']));

  // (c) `--` collision delimiter + aggrieved-side attribution (DEFENSE STANDING SELF-SUPPORTED with DEFENDER LINK BROKEN aggrieves challenger)
  const cons = inspectJudgeInternalConsistency(jTarget.raw_text);
  const autoC = detectDeterministicContradictionClaims(jTarget);

  assert(
    applied.result.upheld_count === 1 &&
      applied.result.changed_verdict === true &&
      applied.updated.framework_verdict === 'HELD' &&
      applied.updated.engine_result_word === null &&
      edgeRep.accepted_claims.length === 1 &&
      edgeRep.accepted_claims[0].claim_id === 'BOLD-OK' &&
      /^ROUND_SIDE_MISMATCH/.test(rejMap.get('WRONG-OWNER') || '') &&
      /^INVALID_SIDE/.test(rejMap.get('BAD-SIDE') || '') &&
      cons.defender_broken_lines === 1 &&
      autoC.length === 1 &&
      autoC[0].side === 'challenger',
    'P5e-7 (#1519 review hardening): clears stale engine_result_word, parses balanced JSON with trailing braces, enforces round owner & side validation, normalizes bold, detects `--` broken lines & aggrieved side',
    JSON.stringify({
      engWord: applied.updated.engine_result_word,
      rej: Object.fromEntries(rejMap),
      broken: cons.defender_broken_lines,
      autoSide: autoC[0]?.side,
    }),
  );
}

// P5e-8: #1524 Pre-grade hardening (LAST matching standing/result line, strict attrRound allowlist, accepted claim_id allowlist + non-negative conceded + allowed verdict_tag)
{
  // (a) LAST matching CHALLENGE STANDING / RESULT line selected in detectDeterministicContradictionClaims
  const multiStandingJudge = {
    seat: 'j_multi',
    raw_text:
      'DEFENSE STANDING: SELF-SUPPORTED -- L=6 c=0\n' +
      'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1\n' +
      'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=1\n' +
      'CHALLENGER CONCEDED LINKS: 1\n' +
      'RESULT: DEFENDER WINS\n' +
      'RESULT: UNDERDETERMINED\n',
  };
  const autoClaims = detectDeterministicContradictionClaims(multiStandingJudge);

  // (b) Invalid/metacharacter judge_attributed_round rejected cleanly with INVALID_ATTRIBUTED_ROUND
  const badAttrRep = verifyFactualAppealClaims(
    {
      seat: 'j_attr',
      raw_text: 'In the round, defender quoted Matthew 1:20.',
    },
    { CR3: 'Matthew 1:20 "fear not to take unto thee Mary thy wife".' },
    [
      {
        claim_id: 'BAD-ATTR-WORD',
        side: 'defender',
        error_class: 'WRONG_SIDE_OR_ROUND_ATTRIBUTION',
        cited_round: 'CR3',
        verbatim_quote: 'Matthew 1:20',
        judge_excerpt: 'In the round, defender quoted Matthew 1:20.',
        judge_attributed_round: 'the',
      },
      {
        claim_id: 'BAD-ATTR-REGEX',
        side: 'defender',
        error_class: 'WRONG_SIDE_OR_ROUND_ATTRIBUTION',
        cited_round: 'CR3',
        verbatim_quote: 'Matthew 1:20',
        judge_excerpt: 'In the round, defender quoted Matthew 1:20.',
        judge_attributed_round: '[invalid(',
      },
    ],
  );
  const badAttrRejs = new Map(badAttrRep.rejected_claims.map(r => [r.claim_id, r.rejection_reason || '']));

  // (c) applyFactualAppealResponse ignores unaccepted claim_ids, negative conceded counts, and invalid verdict_tag
  const baseOut = {
    seat: 'j_guard',
    raw_text: 'RESULT: BROKEN',
    framework_verdict: 'BROKEN',
    defense_standing: 'PROP-DEPENDENT',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 2,
    challenger_conceded_links: 0,
    engine_result_word: 'CHALLENGER WINS',
  };
  const preFilter1 = {
    seat: 'j_guard',
    total_submitted: 1,
    accepted_claims: [
      {
        claim_id: 'REAL-ID',
        side: 'defender' as const,
        error_class: 'RESULT_CONTRADICTS_LINKS',
        accepted: true,
        rejection_reason: null,
        claim: {
          claim_id: 'REAL-ID',
          side: 'defender' as const,
          error_class: 'RESULT_CONTRADICTS_LINKS',
          judge_excerpt: 'RESULT: BROKEN',
        },
      },
    ],
    rejected_claims: [],
    by_side: { defender: { submitted: 1, accepted: 1, rejected: 0 }, challenger: { submitted: 0, accepted: 0, rejected: 0 } },
    should_call_judge: true,
  };
  const fakeIdRes = applyFactualAppealResponse(
    baseOut,
    preFilter1,
    JSON.stringify({
      appeal_rulings: [{ claim_id: 'FABRICATED-ID', ruling: 'UPHELD', reason: 'Spoofed' }],
      verdict_tag: 'HELD',
      conceded_links: 0,
    }),
  );
  const badFieldsRes = applyFactualAppealResponse(
    baseOut,
    preFilter1,
    JSON.stringify({
      appeal_rulings: [{ claim_id: 'REAL-ID', ruling: 'UPHELD', reason: 'Upheld' }],
      verdict_tag: 'BOGUS_VERDICT',
      defense_standing: 'BOGUS_STANDING',
      conceded_links: -5,
      challenger_conceded_links: -1,
    }),
  );

  assert(
    autoClaims.length === 1 &&
      autoClaims[0].side === 'defender' &&
      autoClaims[0].judge_excerpt === 'CHALLENGE STANDING: SELF-SUPPORTED -- L=6 c=1' &&
      /^INVALID_ATTRIBUTED_ROUND/.test(badAttrRejs.get('BAD-ATTR-WORD') || '') &&
      /^INVALID_ATTRIBUTED_ROUND/.test(badAttrRejs.get('BAD-ATTR-REGEX') || '') &&
      fakeIdRes.result.upheld_count === 0 &&
      fakeIdRes.result.changed_verdict === false &&
      fakeIdRes.updated.framework_verdict === 'BROKEN' &&
      fakeIdRes.updated.engine_result_word === 'CHALLENGER WINS' &&
      badFieldsRes.result.upheld_count === 1 &&
      badFieldsRes.updated.framework_verdict === 'BROKEN' &&
      badFieldsRes.updated.defense_standing === 'PROP-DEPENDENT' &&
      badFieldsRes.updated.conceded_links === 2 &&
      badFieldsRes.updated.challenger_conceded_links === 0,
    'P5e-8 (#1524 pre-grade hardening): LAST matching standing line, attrRound allowlist, accepted claim_id allowlist, non-negative conceded & allowed verdict_tag',
    JSON.stringify({
      autoEx: autoClaims[0]?.judge_excerpt,
      badAttr: Object.fromEntries(badAttrRejs),
      fakeUpheld: fakeIdRes.result.upheld_count,
    }),
  );
}

console.log(`\nPhase 5e (Whole-Sight & Factual Appeal v${SERVICE_VERSION}) Summary: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
