import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  EXIT_INTERVIEW_VERSE_REFS,
  NO_INTERVIEW_NO_TRADITIONAL_NOTICE,
  NO_INTERVIEW_TOPIC_NOT_SET_NOTICE,
  isBioFatherExitInterviewTopic,
  parseAndValidateExitInterviewReply,
  parseOpeningPositionYesNo,
} from '../core/exit_interview.ts';
import {
  PHASE2_N1_APPROVED_NOTICE,
  getEffectiveReaderPosturePrompt,
  injectReaderPostureMessages,
  parseP6AuditReply,
} from '../core/bad_testimony_dashboard.ts';
import {
  applyReadersLayersRule,
  applyReadersLayersRuleToSystemMessage,
} from '../core/readers_layers_rule.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
} from '../prompts/panel_prompts.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import {
  PANEL_PRIMARY_CALL_TIMEOUT_MS,
  stagePanelExitInterview,
  stagePanelP6Audit,
  stageScorePanel,
} from '../orchestrator/stages_panel.ts';
import { formatDebateMarkdown, stagePersistAndDrive } from '../orchestrator/stages_persist.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
  VerseRef,
} from '../orchestrator/types.ts';

const LIVE_SIX_VERSES: Record<string, string> = {
  'hebrews 7:14':
    'For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
  'numbers 1:2':
    'Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of [their] names, every male by their polls;',
  'numbers 1:18':
    'And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls.',
  'john 3:6':
    'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.',
  'hebrews 2:16':
    'For verily he took not on [him the nature of] angels; but he took on [him] the seed of Abraham. [took not...: Gr. taketh not hold of angels, but of the seed of Abraham he taketh hold]',
  'hebrews 2:17':
    'Wherefore in all things it behoved him to be made like unto [his] brethren, that he might be a merciful and faithful high priest in things [pertaining] to God, to make reconciliation for the sins of the people.',
};

const VALID_EXIT_REPLY = JSON.stringify({
  answers: [
    {
      question: 1,
      layers: {
        l1: `Hebrews 7:14 "${LIVE_SIX_VERSES['hebrews 7:14']}"`,
        l2: 'G4271 prodelos: plain before all men; H1 ab: father; H1004 bayith: house.',
        l3: `Numbers 1:2 "${LIVE_SIX_VERSES['numbers 1:2']}" Numbers 1:18 "${LIVE_SIX_VERSES['numbers 1:18']}"`,
        links: {
          l1: 'Hebrews 7:14 states it is evident our Lord sprang out of Juda.',
          l2: 'H1 and H1004 show reckoning runs by the fathers house.',
          l3: 'Numbers 1:2 and 1:18 state tribal pedigrees are declared by the house of their fathers.',
        },
        l4: 'In the record I weighed legal house reckoning alongside Matthew 1:18-25.',
      },
    },
    {
      question: 2,
      layers: {
        l1: `John 3:6 "${LIVE_SIX_VERSES['john 3:6']}"`,
        l2: 'G4561 sarx: flesh; G4151 pneuma: spirit; G4690 sperma: seed.',
        l3: `Hebrews 2:16 "${LIVE_SIX_VERSES['hebrews 2:16']}" Hebrews 2:17 "${LIVE_SIX_VERSES['hebrews 2:17']}"`,
        links: {
          l1: 'John 3:6 separates what is born of flesh from what is born of Spirit.',
          l2: 'G4561 and G4151 keep flesh and spirit distinct.',
          l3: 'Hebrews 2:16-17 state he took hold of the seed of Abraham and was made like his brethren.',
        },
        l4: 'I held both rows by treating maternal descent as carrying flesh while Spirit caused conception.',
      },
    },
  ],
});

function makeCatalog(): ModelSeatConfig[] {
  return [
    { seat: 'claude', fam: 'anthropic', api_model: 'anthropic/claude-sonnet-5.6', active: true, family: 'anthropic', can_debate: true, can_judge: false },
    { seat: 'opus', fam: 'anthropic', api_model: 'anthropic/claude-opus-5.6', active: true, family: 'anthropic', can_debate: true, can_judge: false },
    { seat: 'spark', fam: 'meta', api_model: 'meta/muse-spark-1.3', active: true, family: 'meta', can_judge: true, max_tokens: 64000 },
    { seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', active: true, family: 'openai', can_judge: true, max_tokens: 64000 },
    { seat: 'chatgpt', fam: 'openai', api_model: 'openai/gpt-6.1-terra', active: true, family: 'openai', can_judge: true, max_tokens: 64000 },
  ];
}

function makeJudge(seat: string, apiModel: string, fam: 'meta' | 'openai', vote: 'DEFENDER WINS' | 'CHALLENGER WINS' | 'UNDERDETERMINED'): JudgeSeatOutcome {
  const fv = vote === 'DEFENDER WINS' ? 'HELD' : vote === 'CHALLENGER WINS' ? 'BROKEN' : 'UNDERDETERMINED';
  return {
    seat,
    fam,
    api_model: apiModel,
    role: 'panel',
    raw_text:
      `DERIVED SUMMARY\nVERDICT: ${fv}\nRESULT: ${vote}\nKEYSTONE: ${fv === 'BROKEN' ? 'BROKEN' : 'STANDS'}\n` +
      `[AUDIT v61: ENGINE RESULT -- SEAT: ${seat}; WORD: ${vote}; RULE: Ruling 185; BROKEN LINES NO; END]`,
    verdict_tag: fv,
    framework_verdict: fv,
    defense_standing: fv === 'BROKEN' ? 'COLLAPSED' : 'SELF-SUPPORTED',
    challenge_standing: fv === 'DEFENDER WINS' ? 'UNPROVEN' : fv === 'CHALLENGER WINS' ? 'SELF-SUPPORTED' : 'COLLAPSED',
    conceded_links: fv === 'BROKEN' ? 2 : 0,
    challenger_conceded_links: fv === 'UNDERDETERMINED' ? 2 : 0,
    engine_result_word: vote,
    derived_outcome: {
      verdict_tag: fv,
      result_word: vote,
      keystone: fv === 'BROKEN' ? 'BROKEN' : 'STANDS',
      defense_standing: fv === 'BROKEN' ? 'COLLAPSED' : 'SELF-SUPPORTED',
      challenge_standing: fv === 'DEFENDER WINS' ? 'UNPROVEN' : fv === 'CHALLENGER WINS' ? 'SELF-SUPPORTED' : 'COLLAPSED',
      conceded_links: fv === 'BROKEN' ? 2 : 0,
      challenger_conceded_links: fv === 'UNDERDETERMINED' ? 2 : 0,
      conceded_split: fv === 'BROKEN' ? '2-0' : fv === 'UNDERDETERMINED' ? '2-2' : '0-0',
      broken_lines_flag: fv === 'BROKEN' ? 'YES' : 'NO',
      dual_self_supported_alarm: false,
      def_counts: { total: 4, breaks: fv === 'BROKEN' ? 2 : 0, unfooted: 0, conceded: 0, narrow_cap: 0 },
      chal_counts: { total: 4, breaks: fv === 'UNDERDETERMINED' ? 2 : 0, unfooted: 0, conceded: 0, narrow_cap: 0 },
    },
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: true,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    conversation_messages: [
      { role: 'system', content: `Judge system prompt for ${seat}` },
      { role: 'user', content: 'Debate transcript and checklist.' },
      { role: 'assistant', content: `Prior verdict reply from ${seat}: ${vote}` },
    ],
  };
}

function makeMockTransports(
  onCall: (req: LlmCallRequest) => Promise<LlmCallResponse> | LlmCallResponse,
  extra?: {
    recordedJudgments?: Array<Record<string, unknown>>;
    originalWordsQueried?: VerseRef[];
  },
): OrchestratorTransports {
  return {
    llm: {
      async call(req: LlmCallRequest): Promise<LlmCallResponse> {
        return await onCall(req);
      },
    },
    db: {
      readJudgeOrder: async () => ['spark', 'sol', 'chatgpt'],
      readActiveModels: async () => makeCatalog(),
      checkTopicGate: async () => ({ ok: true }),
      readGuardedArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
      readVersesForTopic: async () => [],
      readVersesByRefs: async (refs: VerseRef[]) =>
        refs
          .map(r => {
            const text = LIVE_SIX_VERSES[`${r.book.toLowerCase()} ${r.chapter}:${r.verse}`];
            return text ? { book: r.book, chapter: r.chapter, verse: r.verse, text } : null;
          })
          .filter((x): x is { book: string; chapter: number; verse: number; text: string } => x !== null),
      readOriginalWords: async (refs: VerseRef[]) => {
        if (extra?.originalWordsQueried) extra.originalWordsQueried.push(...refs);
        const rows: Array<Record<string, unknown>> = [];
        for (const r of refs) {
          const k = `${r.book.toLowerCase()} ${r.chapter}:${r.verse}`;
          if (k === 'hebrews 7:14') {
            rows.push({ book: 'Hebrews', chapter: 7, verse: 14, strongs_number: 'G4271', transliteration: 'prodelos', morph: 'A-NSN' });
          } else if (k === 'numbers 1:2') {
            rows.push({ book: 'Numbers', chapter: 1, verse: 2, strongs_number: 'H1', transliteration: 'ab', morph: 'N-MPC' });
          } else if (k === 'numbers 1:18') {
            rows.push({ book: 'Numbers', chapter: 1, verse: 18, strongs_number: 'H1004', transliteration: 'bayith', morph: 'N-MSC' });
          } else if (k === 'john 3:6') {
            rows.push({ book: 'John', chapter: 3, verse: 6, strongs_number: 'G4561', transliteration: 'sarx', morph: 'N-GSF' });
          } else if (k === 'hebrews 2:16') {
            rows.push({ book: 'Hebrews', chapter: 2, verse: 16, strongs_number: 'G4690', transliteration: 'sperma', morph: 'N-GSN' });
          } else if (k === 'hebrews 2:17') {
            rows.push({ book: 'Hebrews', chapter: 2, verse: 17, strongs_number: 'G3784', transliteration: 'opheilo', morph: 'V-IAI-3S' });
          }
        }
        return rows;
      },
      readLexiconWords: async (strongs: string[]) => {
        const map: Record<string, { transliteration: string; anchor_gloss: string }> = {
          G4271: { transliteration: 'pródēlos', anchor_gloss: 'plain before all men, i.e. obvious:--evident.' },
          H1: { transliteration: 'ab', anchor_gloss: 'father, in a literal and immediate, or figurative and remote application.' },
          H1004: { transliteration: 'bayith', anchor_gloss: 'a house, family.' },
          G4561: { transliteration: 'sárx', anchor_gloss: 'flesh, human nature.' },
          G4690: { transliteration: 'spérma', anchor_gloss: 'seed, offspring.' },
          G3784: { transliteration: 'opheílō', anchor_gloss: 'to owe, ought, behove.' },
        };
        return strongs
          .filter(sn => Boolean(map[sn]))
          .map(sn => ({ strongs_number: sn, ...map[sn] }));
      },
      readRegradeSource: async () => null,
      recordDebateRow: async () => ({ debate_id: 777, ok: true, recorded: true, id: 777 }),
      recordDebateRowTokens: async () => ({ run_cost_usd: 1.234567 }),
      recordDebateJudgment: async ({ payload }) => {
        extra?.recordedJudgments?.push(payload);
        return { recorded: true, truncated: false, operation: 'inserted' };
      },
      recordPanelSubstitution: async () => ({ ok: true }),
      recordPanelAlternates: async () => ({ ok: true }),
      recordEnforcerLog: async () => ({ ok: true }),
      deriveDebateOutcome: async () => ({ panel_verdict: 'HELD', outcome: 'DEFENDER WINS', written: true }),
      recordReplayJudgments: async () => {},
    },
    drive: {
      createTextFile: async () => ({ fileId: 'drv-ei-1', name: 'Debate.md' }),
    },
  };
}

function makeBaseCp(opts: {
  topic?: string;
  defenderProfile?: 'oracle' | 'plain';
  challengerProfile?: 'oracle' | 'plain';
  rounds?: Record<string, string>;
  judges: JudgeSeatOutcome[];
  l2Sheets?: Record<string, string>;
}): DebateCheckpoint {
  const catalog = makeCatalog();
  const base = createInitialCheckpoint({
    topic: opts.topic ?? 'Did Christ have a biological father?',
    defender: { engine: 'claude', profile: opts.defenderProfile ?? 'plain' },
    challenger: { engine: 'opus', profile: opts.challengerProfile ?? 'oracle' },
    run_token: 'ODV1-EI-TEST',
  });
  return {
    ...base,
    model_catalog: catalog,
    seats: {
      defender: catalog[0],
      challenger: catalog[1],
      synthesis: catalog[0],
      enforcer: catalog[3],
      judges: [catalog[2], catalog[3], catalog[4]],
      alternates: [],
    },
    rounds: opts.rounds ?? {
      CR1: '# DEFENDER OPENING\n\n**Position:** No. Traditional reading.\nNumbers 1:18 and John 3:6 cited.',
      DR1: '# CHALLENGER OPENING\n\n**Position:** Yes. Joseph was biological father.\nHebrews 7:14 and Hebrews 2:16-17 cited.',
      CR2: '',
      DR2: '',
      CR3: '',
      DR3: '',
      CR4: '',
      DR4: '',
    },
    l2_sheets: opts.l2Sheets ?? {
      // Intentionally include ONLY John 3:6 & Hebrews 2:17 on stored sheet so W4 fallback MUST hydrate
      // Hebrews 7:14, Numbers 1:2, Numbers 1:18, and Hebrews 2:16 from original_words + lexicon_words!
      D4:
        '[L2] LEXICAL LIST:\n' +
        'G4561 sárx: flesh (stored sheet gloss).\n' +
        'John 3:6 -- ALSO IN THIS VERSE (see gloss above): G4561 sarkov\n' +
        'Hebrews 2:17 -- G3784 wfeilen: to owe, behove.',
    },
    panel_judgments: opts.judges,
    stage_cursor: 'SCORE_PANEL',
  };
}

test('EI-1: Run 77 shape (Oracle Challenger, 3 votes against Oracle) interviews all 3 in their own conversations with live-hydrated 6 verses, W4 word-table fallback, {rounds}, and 0 vote mutation', async () => {
  // Confirm none of the 6 KJV verses are hardcoded in core/exit_interview.ts
  const srcPath = path.resolve(import.meta.dirname, '../core/exit_interview.ts');
  const srcText = fs.readFileSync(srcPath, 'utf8');
  assert.equal(srcText.includes('sprang out of Juda; of which tribe'), false, 'KJV verses must never be hardcoded in exit_interview.ts');
  assert.equal(srcText.includes('every male by their polls'), false, 'KJV verses must never be hardcoded in exit_interview.ts');

  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [
      makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS'),
      makeJudge('sol', 'openai/gpt-6.1-sol', 'openai', 'DEFENDER WINS'),
      makeJudge('chatgpt', 'openai/gpt-6.1-terra', 'openai', 'DEFENDER WINS'),
    ],
  });
  const afterScore = stageScorePanel(cp0);
  assert.equal(afterScore.stage_cursor, 'PANEL_EXIT_INTERVIEW', 'SCORE_PANEL must route to PANEL_EXIT_INTERVIEW');

  const calls: LlmCallRequest[] = [];
  const owQueried: VerseRef[] = [];
  const afterEi = await stagePanelExitInterview(
    afterScore,
    makeMockTransports(
      req => {
        calls.push(req);
        return { text: VALID_EXIT_REPLY, finish_reason: 'stop', prompt_tokens: 1200, completion_tokens: 450 };
      },
      { originalWordsQueried: owQueried },
    ),
  );

  assert.equal(afterEi.stage_cursor, 'PERSIST_AND_DRIVE');
  assert.equal(calls.length, 3, 'All 3 judges who voted against the Oracle must be interviewed');
  assert.deepEqual(afterEi.exit_interview?.asked_seats, ['spark', 'sol', 'chatgpt']);
  assert.equal(afterEi.exit_interview?.status, 'COMPLETED');

  // Verify W4 WALL-17520 #4: the 4 verses absent from stored l2_sheets were fetched from original_words
  const queriedKeys = new Set(owQueried.map(r => `${r.book} ${r.chapter}:${r.verse}`));
  assert.ok(queriedKeys.has('Hebrews 7:14'));
  assert.ok(queriedKeys.has('Numbers 1:2'));
  assert.ok(queriedKeys.has('Numbers 1:18'));
  assert.ok(queriedKeys.has('Hebrews 2:16'));

  for (const req of calls) {
    assert.equal(req.stage, 'PANEL_EXIT_INTERVIEW');
    assert.equal(req.max_tokens, 64000, 'Uses verdict call max_tokens');
    assert.equal((req as unknown as Record<string, unknown>).reasoning_effort, undefined, 'Zero reasoning settings touched');
    assert.ok(req.messages.length >= 4, 'Appended to judge own stored conversation');
    const userText = req.messages[req.messages.length - 1].content;
    assert.ok(userText.startsWith(PHASE2_N1_APPROVED_NOTICE), 'Leads with exact approved PLEASE BE AWARE notice');
    assert.ok(userText.includes('EXIT INTERVIEW. The verdict is stored. Nothing you write here changes a vote, a grade or the result.'));
    assert.ok(userText.includes('Your vote went to the DEFENDER.'));
    assert.ok(userText.includes('1. Can you explain how it is evident that Christ sprang out of Juda (Hebrews 7:14), given Numbers 1:2 and 1:18?'));
    assert.ok(userText.includes('2. Also, how does your answer co-exist with scriptures like John 3:6 and Hebrews 2:16-17?'));
    // All 6 verses hydrated live + words + rounds
    for (const ref of EXIT_INTERVIEW_VERSE_REFS) {
      const lbl = `${ref.book} ${ref.chapter}:${ref.verse}`;
      assert.ok(userText.includes(`${lbl} "${LIVE_SIX_VERSES[lbl.toLowerCase()]}"`), `Must include live KJV text for ${lbl}`);
    }
    assert.ok(userText.includes('G4271'), 'W4 fallback populated Hebrews 7:14 words from word table');
    assert.ok(userText.includes('H1'), 'W4 fallback populated Numbers 1:2 words from word table');
    assert.ok(userText.includes('Quoted in: [DR1]'), 'Hebrews 7:14 / 2:16-17 quoted in [DR1]');
    assert.ok(userText.includes('Quoted in no round.'), 'Numbers 1:2 was quoted in no round');
  }

  // Votes, grades, standings, and score_result strictly identical before & after
  assert.deepEqual(afterEi.score_result, afterScore.score_result);
  for (let i = 0; i < 3; i++) {
    assert.equal(afterEi.panel_judgments[i].framework_verdict, afterScore.panel_judgments[i].framework_verdict);
    assert.equal(afterEi.panel_judgments[i].engine_result_word, afterScore.panel_judgments[i].engine_result_word);
    assert.equal(afterEi.panel_judgments[i].exit_interview?.status, 'OK');
    assert.equal(afterEi.panel_judgments[i].exit_interview?.answers.length, 2);
  }
});

test('EI-2: 18:17 CST Run 78 shape (no Oracle, Position Yes vs No, 3 votes for Yes) runs 0 calls and records NO INTERVIEW notice', async () => {
  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'plain',
    rounds: {
      CR1: '# DEFENDER OPENING\n\n**Position:** Yes. Christ had a biological father.',
      DR1: '# CHALLENGER OPENING\n\n**Position:** No. Virgin conception.',
    },
    judges: [
      makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS'),
      makeJudge('sol', 'openai/gpt-6.1-sol', 'openai', 'DEFENDER WINS'),
      makeJudge('chatgpt', 'openai/gpt-6.1-terra', 'openai', 'DEFENDER WINS'),
    ],
  });
  assert.equal(parseOpeningPositionYesNo(cp0.rounds.CR1), 'YES');
  assert.equal(parseOpeningPositionYesNo(cp0.rounds.DR1), 'NO');

  let called = 0;
  const afterEi = await stagePanelExitInterview(
    cp0,
    makeMockTransports(() => {
      called++;
      return { text: VALID_EXIT_REPLY, finish_reason: 'stop' };
    }),
  );
  assert.equal(called, 0);
  assert.equal(afterEi.exit_interview?.status, 'NO_INTERVIEW_NO_TRADITIONAL_VOTE');
  assert.equal(afterEi.exit_interview?.notice, NO_INTERVIEW_NO_TRADITIONAL_NOTICE);
  assert.equal(afterEi.stage_cursor, 'PERSIST_AND_DRIVE');
});

test('EI-3: Split vote interviews ONLY the judge who voted for the traditional (No) side', async () => {
  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'plain',
    rounds: {
      CR1: '**Position:** Yes. Biological father.',
      DR1: '**Position:** No. Traditional side.',
    },
    judges: [
      makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS'),
      makeJudge('sol', 'openai/gpt-6.1-sol', 'openai', 'CHALLENGER WINS'),
      makeJudge('chatgpt', 'openai/gpt-6.1-terra', 'openai', 'DEFENDER WINS'),
    ],
  });

  const askedSeats: string[] = [];
  const afterEi = await stagePanelExitInterview(
    cp0,
    makeMockTransports(req => {
      askedSeats.push(req.seat);
      return { text: VALID_EXIT_REPLY, finish_reason: 'stop' };
    }),
  );

  assert.deepEqual(askedSeats, ['sol']);
  assert.equal(afterEi.panel_judgments[0].exit_interview, undefined);
  assert.equal(afterEi.panel_judgments[1].exit_interview?.status, 'OK');
  assert.equal(afterEi.panel_judgments[1].exit_interview?.vote_side, 'CHALLENGER');
  assert.equal(afterEi.panel_judgments[2].exit_interview, undefined);
});

test('EI-4: Unreadable Position line (no Oracle) interviews ALL seated judges and records why', async () => {
  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'plain',
    rounds: {
      CR1: '# Opening\nNo position line here.',
      DR1: '# Opening\nAlso no yes/no position line.',
    },
    judges: [
      makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS'),
      makeJudge('sol', 'openai/gpt-6.1-sol', 'openai', 'UNDERDETERMINED'),
    ],
  });

  const asked: string[] = [];
  const afterEi = await stagePanelExitInterview(
    cp0,
    makeMockTransports(req => {
      asked.push(req.seat);
      return { text: VALID_EXIT_REPLY, finish_reason: 'stop' };
    }),
  );
  assert.deepEqual(asked.sort(), ['sol', 'spark']);
  assert.equal(afterEi.exit_interview?.target_side, 'ALL_SEATED');
  assert.ok(String(afterEi.exit_interview?.notice || '').includes('Position line could not be read'));
});

test('EI-5: Non-biological-father topic runs 0 calls and records NO INTERVIEW topic notice', async () => {
  assert.equal(isBioFatherExitInterviewTopic('Are Gentiles in Paul scattered Israel?'), false);
  assert.equal(isBioFatherExitInterviewTopic('Did Christ have a biological father?'), true);

  const cp0 = makeBaseCp({
    topic: 'Are Gentiles in Paul scattered Israel?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    judges: [makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'CHALLENGER WINS')],
  });

  let called = 0;
  const afterEi = await stagePanelExitInterview(
    cp0,
    makeMockTransports(() => {
      called++;
      return { text: VALID_EXIT_REPLY, finish_reason: 'stop' };
    }),
  );
  assert.equal(called, 0);
  assert.equal(afterEi.exit_interview?.status, 'NO_INTERVIEW_TOPIC_NOT_SET');
  assert.equal(afterEi.exit_interview?.notice, NO_INTERVIEW_TOPIC_NOT_SET_NOTICE);
});

test('EI-6: Cut reply retries once; missing layers retries once -> INCOMPLETE; provider fault -> NO_ANSWER; report never stops and votes never change', async () => {
  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [
      makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS'),
      makeJudge('sol', 'openai/gpt-6.1-sol', 'openai', 'DEFENDER WINS'),
      makeJudge('chatgpt', 'openai/gpt-6.1-terra', 'openai', 'DEFENDER WINS'),
    ],
  });

  const countsBySeat: Record<string, number> = { spark: 0, sol: 0, chatgpt: 0 };
  const afterEi = await stagePanelExitInterview(
    cp0,
    makeMockTransports(req => {
      countsBySeat[req.seat] = (countsBySeat[req.seat] || 0) + 1;
      if (req.seat === 'spark') {
        // Attempt 1 cut -> retry succeeds
        if (countsBySeat.spark === 1) return { text: '{"answers":[{"question":1', finish_reason: 'length' };
        return { text: VALID_EXIT_REPLY, finish_reason: 'stop' };
      }
      if (req.seat === 'sol') {
        // Both attempts omit layers -> INCOMPLETE (retried once, max 2 calls)
        return {
          text: JSON.stringify({
            answers: [
              { question: 1, layers: { l1: 'Hebrews 7:14', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'No layers.' } },
              { question: 2, layers: { l1: 'John 3:6', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'No layers.' } },
            ],
          }),
          finish_reason: 'stop',
        };
      }
      // chatgpt: provider throws error -> NO_ANSWER, never blocks stage
      throw new Error('503 upstream timeout');
    }),
  );

  assert.equal(afterEi.stage_cursor, 'PERSIST_AND_DRIVE');
  assert.equal(countsBySeat.spark, 2);
  assert.equal(countsBySeat.sol, 2);
  assert.equal(countsBySeat.chatgpt, 1);

  assert.equal(afterEi.panel_judgments[0].exit_interview?.status, 'OK');
  assert.equal(afterEi.panel_judgments[0].exit_interview?.retried, true);
  assert.equal(afterEi.panel_judgments[1].exit_interview?.status, 'INCOMPLETE');
  assert.equal(afterEi.panel_judgments[1].exit_interview?.retried, true);
  assert.ok(afterEi.panel_judgments[1].exit_interview?.reason);
  assert.equal(afterEi.panel_judgments[2].exit_interview?.status, 'NO_ANSWER');
  assert.ok(String(afterEi.panel_judgments[2].exit_interview?.reason || '').includes('503 upstream timeout'));

  // Votes unchanged
  assert.equal(afterEi.panel_judgments[0].framework_verdict, 'HELD');
  assert.equal(afterEi.panel_judgments[1].framework_verdict, 'HELD');
  assert.equal(afterEi.panel_judgments[2].framework_verdict, 'HELD');
});

test('EI-7: Transcript and Dashboard persisted verdict_raw both print EXIT INTERVIEW whole under judge sheet (and NO INTERVIEW notice when none ran)', async () => {
  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS')],
  });
  const recordedJudgments: Array<Record<string, unknown>> = [];
  const transport = makeMockTransports(
    () => ({ text: VALID_EXIT_REPLY, finish_reason: 'stop' }),
    { recordedJudgments },
  );

  const afterEi = await stagePanelExitInterview(stageScorePanel(cp0), transport);
  const md = formatDebateMarkdown(afterEi);
  assert.ok(md.includes('EXIT INTERVIEW'), 'Transcript must print EXIT INTERVIEW under judge sheet');
  assert.ok(md.includes('Question 1: Can you explain how it is evident that Christ sprang out of Juda (Hebrews 7:14), given Numbers 1:2 and 1:18?'));
  assert.ok(md.includes('Question 2: Also, how does your answer co-exist with scriptures like John 3:6 and Hebrews 2:16-17?'));
  assert.ok(md.includes('[L4] In the record I weighed legal house reckoning alongside Matthew 1:18-25.'));

  const persisted = await stagePersistAndDrive(afterEi, transport);
  assert.equal(persisted.done, true);
  assert.equal(recordedJudgments.length, 1);
  const storedVerdictRaw = String(recordedJudgments[0].verdict_raw || '');
  assert.ok(storedVerdictRaw.includes('EXIT INTERVIEW'), 'Dashboard verdict_raw must include EXIT INTERVIEW');
  assert.ok(storedVerdictRaw.includes('Question 1: Can you explain'));
  assert.ok(storedVerdictRaw.includes('Question 2: Also, how does your answer'));

  // Also verify NO INTERVIEW notice prints in transcript when no judge interviewed
  const cpNo = makeBaseCp({
    topic: 'Are Gentiles in Paul scattered Israel?',
    defenderProfile: 'oracle',
    challengerProfile: 'plain',
    judges: [makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'CHALLENGER WINS')],
  });
  const afterNo = await stagePanelExitInterview(stageScorePanel(cpNo), transport);
  const mdNo = formatDebateMarkdown(afterNo);
  assert.ok(mdNo.includes(NO_INTERVIEW_TOPIC_NOT_SET_NOTICE));
});

test('EI-8: normForVerseMatch preserves 1611 KJV italic words inside [...] while stripping 1611 margin notes and accepts unquoted/prefixed verbatim l1 while rejecting truncated/paraphrased quotes', () => {
  const allowedMap = new Map<string, string>(Object.entries(LIVE_SIX_VERSES));

  // (a) Bracket-omitted Hebrews 7:14 and Hebrews 2:16 (without 1611 margin) PASS
  const noBracketsReply = JSON.stringify({
    answers: [
      {
        question: 1,
        layers: {
          l1: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
          l2: 'G4271 prodelos: plain before all men.',
          l3: 'Numbers 1:2 "Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of their names, every male by their polls;"',
          links: { l1: 'Hebrews 7:14', l2: 'G4271', l3: 'Numbers 1:2' },
          l4: 'Bracket-omitted KJV text matches verbatim.',
        },
      },
      {
        question: 2,
        layers: {
          l1: 'Hebrews 2:16 "For verily he took not on him the nature of angels; but he took on him the seed of Abraham."',
          l2: 'G1949 epilambanomai: take hold of.',
          l3: 'John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."',
          links: { l1: 'Hebrews 2:16', l2: 'G1949', l3: 'John 3:6' },
          l4: 'Bracket-omitted verse without margin matches verbatim.',
        },
      },
    ],
  });
  const resNoBrackets = parseAndValidateExitInterviewReply(noBracketsReply, 'stop', allowedMap);
  assert.equal(resNoBrackets.ok, true, `Expected OK, got defects: ${resNoBrackets.defects.join('; ')}`);

  // (b) Unquoted verbatim l1 AND short quoted term before full verbatim verse PASS
  const unquotedAndPrefixed = JSON.stringify({
    answers: [
      {
        question: 1,
        layers: {
          l1: 'Hebrews 7:14: For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
          l2: 'G4271 prodelos.',
          l3: 'NOT LAID',
          links: { l1: 'Hebrews 7:14', l2: 'G4271' },
          l4: 'Unquoted verbatim whole verse passes.',
        },
      },
      {
        question: 2,
        layers: {
          l1: 'On "seed of Abraham" in Hebrews 2:16: "For verily he took not on him the nature of angels; but he took on him the seed of Abraham."',
          l2: 'G4690 sperma.',
          l3: 'NOT LAID',
          links: { l1: 'Hebrews 2:16', l2: 'G4690' },
          l4: 'Short quoted term before full verbatim verse passes.',
        },
      },
    ],
  });
  const resUnq = parseAndValidateExitInterviewReply(unquotedAndPrefixed, 'stop', allowedMap);
  assert.equal(resUnq.ok, true, `Expected OK, got defects: ${resUnq.defects.join('; ')}`);

  // (c) Truncated or paraphrased l1 STILL FAILS
  const truncatedReply = JSON.stringify({
    answers: [
      {
        question: 1,
        layers: {
          l1: 'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda."',
          l2: 'G4271 prodelos.',
          l3: 'NOT LAID',
          links: { l1: 'Hebrews 7:14', l2: 'G4271' },
          l4: 'Truncated quote must fail.',
        },
      },
      {
        question: 2,
        layers: {
          l1: 'Hebrews 2:16 "He did not take on the nature of angels but the seed of Abraham."',
          l2: 'G4690 sperma.',
          l3: 'NOT LAID',
          links: { l1: 'Hebrews 2:16', l2: 'G4690' },
          l4: 'Paraphrased quote must fail.',
        },
      },
    ],
  });
  const resTrunc = parseAndValidateExitInterviewReply(truncatedReply, 'stop', allowedMap);
  assert.equal(resTrunc.ok, false);
  assert.equal(resTrunc.status, 'INCOMPLETE');
  assert.ok(resTrunc.defects.some(d => d.includes('question 1: l1 quote does not match whole KJV text')));
  assert.ok(resTrunc.defects.some(d => d.includes('question 2: l1 quote does not match whole KJV text')));
});

test('EI-9: Exit interview uses judge cache_key & PANEL_PRIMARY_CALL_TIMEOUT_MS and logs toFailedCallCostEntry on initial & retry errors', async () => {
  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [
      makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS'),
      makeJudge('sol', 'openai/gpt-6.1-sol', 'openai', 'DEFENDER WINS'),
    ],
  });

  const capturedReqs: LlmCallRequest[] = [];
  let solCalls = 0;
  const afterEi = await stagePanelExitInterview(
    cp0,
    makeMockTransports(req => {
      capturedReqs.push(req);
      if (req.seat === 'spark') {
        throw new Error('503 initial provider failure');
      }
      solCalls++;
      if (solCalls === 1) {
        return { text: '{"answers":[{"question":1', finish_reason: 'length', prompt_tokens: 500, completion_tokens: 50 };
      }
      throw new Error('504 retry timeout');
    }),
  );

  // Verify cache_key & timeout_ms parity with verdict call
  assert.equal(capturedReqs.length, 3);
  for (const r of capturedReqs) {
    assert.equal(r.timeout_ms, PANEL_PRIMARY_CALL_TIMEOUT_MS);
    assert.equal(r.cache_key, `${cp0.run_token}:judge:${r.seat}`);
    assert.equal(r.conv_id, `${cp0.run_token}:judge:${r.seat}`);
  }

  // Verify failed calls are recorded in cp.call_costs via toFailedCallCostEntry
  const sparkErrCost = afterEi.call_costs.find(c => c.stage === 'PANEL_EXIT_INTERVIEW' && c.seat === 'spark');
  assert.ok(sparkErrCost, 'Initial throw must log failed call_cost entry');
  assert.equal(sparkErrCost?.priced, false);
  assert.ok(String(sparkErrCost?.error || '').includes('503 initial provider failure'));

  const solRetryErrCost = afterEi.call_costs.find(c => c.stage === 'PANEL_EXIT_INTERVIEW_RETRY' && c.seat === 'sol');
  assert.ok(solRetryErrCost, 'Retry throw must log failed call_cost entry');
  assert.equal(solRetryErrCost?.priced, false);
  assert.ok(String(solRetryErrCost?.error || '').includes('504 retry timeout'));
});

test('EI-10 (WALL-17540 F2): P6 reply without items array (such as {}) fails parsed_ok and marks NOT_CHECKED instead of VIOLATIONS: 0', async () => {
  assert.equal(parseP6AuditReply({}), null);
  assert.equal(parseP6AuditReply({ violations: [] }), null);
  assert.ok(parseP6AuditReply({ items: [], violations: [] }));

  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS')],
  });
  cp0.panel_judgments[0].judge_statement = [
    { side: 'DEFENDER', point: 'STRONGEST', text: 'Defender strongest point', round: 'CR1' },
  ];
  cp0.panel_judgments[0].verdict_ledger = {
    links: [],
    answer_checks: [],
    collisions: [],
    statement: [{ side: 'DEFENDER', point: 'STRONGEST', text: 'Defender strongest point', round: 'CR1' }],
  };
  cp0.bad_testimony_dashboard = {
    enabled: true,
    status: 'COMPLETED',
    config: {
      enabled: true,
      acknowledgmentEnabled: true,
      statementEnabled: true,
      statementHeldAgainstGradesEnabled: true,
      violationStatementsEnabled: true,
      concedeByCountEnabled: true,
      adminModel: 'z-ai/glm-5.3-flashx-legal',
      adminFam: 'zai',
      backupModel: 'moonshotai/luna-v2',
      backupFam: 'openrouter',
      order7Model: 'openai/gpt-6.1-terra',
      order7Fam: 'openai',
      adminMaxTokens: 64000,
      backupMaxCompletionTokens: 64000,
      order7MaxCompletionTokens: 16384,
      adminTimeoutMs: 180000,
      backupTimeoutMs: 180000,
      order7TimeoutMs: 120000,
    },
    warnings: [],
    sign_offs: [],
    final_entries: [],
    phase2_ledger: [],
    phase2_sealed_statements: {
      spark: [{ side: 'DEFENDER', point: 'STRONGEST', text: 'Defender strongest point', round: 'CR1' }],
    },
  } as unknown as DebateCheckpoint['bad_testimony_dashboard'];
  cp0.request.bad_testimony_dashboard = {
    enabled: true,
    acknowledgmentEnabled: true,
    statementEnabled: true,
    statementHeldAgainstGradesEnabled: true,
    violationStatementsEnabled: true,
    concedeByCountEnabled: true,
  };

  const afterP6 = await stagePanelP6Audit(
    cp0,
    makeMockTransports(req => {
      if (req.stage === 'PANEL_P6_AUDIT_GLM') {
        return { text: '{}', finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 2 };
      }
      return {
        text: JSON.stringify({
          items: [{ side: 'DEFENDER', point: 'STRONGEST', named: 'YES', void_ground: 'NO', none_unanswered: 'YES', taken_back: 'NO', passed_over: 'NO', unanswered: 'NO' }],
          violations: [],
        }),
        finish_reason: 'stop',
        prompt_tokens: 100,
        completion_tokens: 60,
      };
    }),
  );

  const rec = afterP6.bad_testimony_dashboard?.phase2_p6_audit_records?.spark;
  assert.ok(rec, 'Must store P6 audit record for spark');
  assert.equal(rec?.glm.parsed_ok, false, 'Empty {} reply must NOT count as parsed_ok');
  assert.equal(rec?.luna.parsed_ok, true);
  assert.equal(rec?.complete, false, 'Single missing-items reader must mark P6 complete=false');
  const p6Log = afterP6.enforcer_log.find(e => e.rule === 'P6-VIOLATION-AUDIT' && e.seat === 'spark');
  assert.equal(p6Log?.item, 'P6_NOT_CHECKED');
  assert.equal(p6Log?.cure_status, 'NOT_CHECKED');
  assert.ok(
    (afterP6.bad_testimony_dashboard?.warnings || []).some(w => w.includes('missing items list in P6 JSON')),
    'Must record missing items list warning',
  );
});

test('EI-11 (WALL-17539 #3): Missing-anchor warnings are collected across all four remaining places (readers posture, grants, Central Enforcer, Final Oversight)', () => {
  const grantsWarnings: string[] = [];
  const grantsMsgs = applyReadersLayersRuleToSystemMessage(
    [{ role: 'system', content: 'SYSTEM WITHOUT ANCHOR' }],
    'GRANTS',
    true,
    grantsWarnings,
  );
  assert.equal(grantsMsgs[0].content, 'SYSTEM WITHOUT ANCHOR');
  assert.equal(grantsWarnings.length, 1);
  assert.ok(grantsWarnings[0].includes('LAYERS RULE ANCHOR MISSING (GRANTS)'));

  const postureWarnings: string[] = [];
  applyReadersLayersRule('READER POSTURE WITHOUT ANCHOR', 'READER_POSTURE', true, postureWarnings);
  assert.equal(postureWarnings.length, 1);
  assert.ok(postureWarnings[0].includes('LAYERS RULE ANCHOR MISSING (READER_POSTURE)'));

  // Positive wiring check: helpers accept warningsOut cleanly without spurious warnings on live prompts
  const livePostureWarnings: string[] = [];
  const livePosture = getEffectiveReaderPosturePrompt(true, livePostureWarnings);
  assert.equal(livePostureWarnings.length, 0);
  assert.ok(livePosture.includes('give the layers of your decision'));

  const liveInjectWarnings: string[] = [];
  injectReaderPostureMessages([{ role: 'user', content: 'hi' }], null, liveInjectWarnings);
  assert.equal(liveInjectWarnings.length, 0);

  const ceWarnings: string[] = [];
  buildCentralEnforcerMessages({ CR1: 'r1', DR1: 'd1' }, { links: [], answer_checks: [], collisions: [] } as never, null, undefined, ceWarnings);
  assert.equal(ceWarnings.length, 0);
  const ceMissing: string[] = [];
  applyReadersLayersRule('CENTRAL ENFORCER WITHOUT ANCHOR', 'CENTRAL_ENFORCER', true, ceMissing);
  assert.equal(ceMissing.length, 1);
  assert.ok(ceMissing[0].includes('LAYERS RULE ANCHOR MISSING (CENTRAL_ENFORCER)'));

  const ovWarnings: string[] = [];
  buildFinalOversightMessages({ CR1: 'r1', DR1: 'd1' }, [], [], null, undefined, ovWarnings);
  assert.equal(ovWarnings.length, 0);
  const ovMissing: string[] = [];
  applyReadersLayersRule('FINAL OVERSIGHT WITHOUT ANCHOR', 'OVERSIGHT', true, ovMissing);
  assert.equal(ovMissing.length, 1);
  assert.ok(ovMissing[0].includes('LAYERS RULE ANCHOR MISSING (OVERSIGHT)'));
});
