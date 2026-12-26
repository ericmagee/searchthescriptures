import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import {
  EXIT_INTERVIEW_KEEP_STRONGS,
  EXIT_INTERVIEW_VERSE_REFS,
  NO_INTERVIEW_NO_TRADITIONAL_NOTICE,
  NO_INTERVIEW_TOPIC_NOT_SET_NOTICE,
  NO_INTERVIEW_VERSES_UNREADABLE_NOTICE,
  buildExitInterviewPrompt,
  buildExitInterviewRetryPrompt,
  findVerseQuotedRounds,
  formatFallbackVerseWordLines,
  isBioFatherExitInterviewTopic,
  parseAndValidateExitInterviewReply,
  parseOpeningPositionYesNo,
  verseRefLabel,
} from '../core/exit_interview.ts';
import {
  PHASE2_N1_APPROVED_NOTICE,
  getEffectiveReaderPosturePrompt,
  injectReaderPostureMessages,
  parseP6AuditReply,
  renderBadTestimonyDashboardTranscriptSection,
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
import {
  buildStudentBadTestimonyReportForCheckpoint,
  formatDebateMarkdown,
  stagePersistAndDrive,
} from '../orchestrator/stages_persist.ts';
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
    failVerses?: boolean;
    omitVerseKeys?: string[];
    failWordTable?: boolean;
  },
): OrchestratorTransports {
  const omitSet = new Set((extra?.omitVerseKeys || []).map(k => k.toLowerCase()));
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
      readVersesByRefs: async (refs: VerseRef[]) => {
        if (extra?.failVerses) throw new Error('kjv_verses read timeout');
        return refs
          .map(r => {
            const k = `${r.book.toLowerCase()} ${r.chapter}:${r.verse}`;
            if (omitSet.has(k)) return null;
            const text = LIVE_SIX_VERSES[k];
            return text ? { book: r.book, chapter: r.chapter, verse: r.verse, text } : null;
          })
          .filter((x): x is { book: string; chapter: number; verse: number; text: string } => x !== null);
      },
      readOriginalWords: async (refs: VerseRef[]) => {
        if (extra?.originalWordsQueried) extra.originalWordsQueried.push(...refs);
        if (extra?.failWordTable) throw new Error('original_words read error');
        const rows: Array<Record<string, unknown>> = [];
        for (const r of refs) {
          const k = `${r.book.toLowerCase()} ${r.chapter}:${r.verse}`;
          if (k === 'hebrews 7:14') {
            rows.push(
              { book: 'Hebrews', chapter: 7, verse: 14, strongs_number: 'G4271', transliteration: 'prodelos', morph: 'A-NSN' },
              { book: 'Hebrews', chapter: 7, verse: 14, strongs_number: 'G1063', transliteration: 'gar', morph: 'CONJ' },
              { book: 'Hebrews', chapter: 7, verse: 14, strongs_number: 'G1537', transliteration: 'ek', morph: 'PREP' },
              { book: 'Hebrews', chapter: 7, verse: 14, strongs_number: 'G2455', transliteration: 'Ioudas', morph: 'N-GSM' },
              { book: 'Hebrews', chapter: 7, verse: 14, strongs_number: 'G393', transliteration: 'anatello', morph: 'V-RAI-3S' },
              { book: 'Hebrews', chapter: 7, verse: 14, strongs_number: 'G3588', transliteration: 'ho', morph: 'T-NSM' },
              { book: 'Hebrews', chapter: 7, verse: 14, strongs_number: 'G2962', transliteration: 'kurios', morph: 'N-NSM' },
            );
          } else if (k === 'numbers 1:2') {
            rows.push(
              { book: 'Numbers', chapter: 1, verse: 2, strongs_number: 'H5375', transliteration: 'nasa', morph: 'HVqv2mp' },
              { book: 'Numbers', chapter: 1, verse: 2, strongs_number: 'H853', transliteration: 'eth', morph: 'HTo' },
              { book: 'Numbers', chapter: 1, verse: 2, strongs_number: 'H7218', transliteration: 'rosh', morph: 'HNcmsc' },
              { book: 'Numbers', chapter: 1, verse: 2, strongs_number: 'H1004', transliteration: 'bayith', morph: 'HNcmsc' },
              { book: 'Numbers', chapter: 1, verse: 2, strongs_number: 'H1', transliteration: 'ab', morph: 'HNcmpc' },
              { book: 'Numbers', chapter: 1, verse: 2, strongs_number: 'H4940', transliteration: 'mishpachah', morph: 'HNcfpc' },
            );
          } else if (k === 'numbers 1:18') {
            rows.push(
              { book: 'Numbers', chapter: 1, verse: 18, strongs_number: 'H6950', transliteration: 'qahal', morph: 'HVhp3cp' },
              { book: 'Numbers', chapter: 1, verse: 18, strongs_number: 'H3205', transliteration: 'yalad', morph: 'HVtp3cp' },
              { book: 'Numbers', chapter: 1, verse: 18, strongs_number: 'H5921', transliteration: 'al', morph: 'HR' },
              { book: 'Numbers', chapter: 1, verse: 18, strongs_number: 'H1004', transliteration: 'bayith', morph: 'HNcmsc' },
              { book: 'Numbers', chapter: 1, verse: 18, strongs_number: 'H1', transliteration: 'ab', morph: 'HNcmpc' },
              { book: 'Numbers', chapter: 1, verse: 18, strongs_number: 'H1538', transliteration: 'gulgoleth', morph: 'HNcfpc' },
            );
          } else if (k === 'john 3:6') {
            rows.push(
              { book: 'John', chapter: 3, verse: 6, strongs_number: 'G3588', transliteration: 'ho', morph: 'T-NSN' },
              { book: 'John', chapter: 3, verse: 6, strongs_number: 'G1080', transliteration: 'gennao', morph: 'V-RPP-NSN' },
              { book: 'John', chapter: 3, verse: 6, strongs_number: 'G1537', transliteration: 'ek', morph: 'PREP' },
              { book: 'John', chapter: 3, verse: 6, strongs_number: 'G4561', transliteration: 'sarx', morph: 'N-GSF' },
              { book: 'John', chapter: 3, verse: 6, strongs_number: 'G2532', transliteration: 'kai', morph: 'CONJ' },
              { book: 'John', chapter: 3, verse: 6, strongs_number: 'G4151', transliteration: 'pneuma', morph: 'N-GSN' },
            );
          } else if (k === 'hebrews 2:16') {
            rows.push(
              { book: 'Hebrews', chapter: 2, verse: 16, strongs_number: 'G3756', transliteration: 'ou', morph: 'PRT-N' },
              { book: 'Hebrews', chapter: 2, verse: 16, strongs_number: 'G1063', transliteration: 'gar', morph: 'CONJ' },
              { book: 'Hebrews', chapter: 2, verse: 16, strongs_number: 'G32', transliteration: 'aggelos', morph: 'N-GPM' },
              { book: 'Hebrews', chapter: 2, verse: 16, strongs_number: 'G1949', transliteration: 'epilambanomai', morph: 'V-PNI-3S' },
              { book: 'Hebrews', chapter: 2, verse: 16, strongs_number: 'G235', transliteration: 'alla', morph: 'CONJ' },
              { book: 'Hebrews', chapter: 2, verse: 16, strongs_number: 'G4690', transliteration: 'sperma', morph: 'N-GSN' },
              { book: 'Hebrews', chapter: 2, verse: 16, strongs_number: 'G11', transliteration: 'Abraam', morph: 'N-PRI' },
            );
          } else if (k === 'hebrews 2:17') {
            rows.push(
              { book: 'Hebrews', chapter: 2, verse: 17, strongs_number: 'G3606', transliteration: 'hothen', morph: 'ADV' },
              { book: 'Hebrews', chapter: 2, verse: 17, strongs_number: 'G3784', transliteration: 'opheilo', morph: 'V-IAI-3S' },
              { book: 'Hebrews', chapter: 2, verse: 17, strongs_number: 'G2596', transliteration: 'kata', morph: 'PREP' },
              { book: 'Hebrews', chapter: 2, verse: 17, strongs_number: 'G3956', transliteration: 'pas', morph: 'A-APN' },
              { book: 'Hebrews', chapter: 2, verse: 17, strongs_number: 'G3588', transliteration: 'ho', morph: 'T-DPM' },
              { book: 'Hebrews', chapter: 2, verse: 17, strongs_number: 'G80', transliteration: 'adelphos', morph: 'N-DPM' },
              { book: 'Hebrews', chapter: 2, verse: 17, strongs_number: 'G3666', transliteration: 'homoioo', morph: 'V-APN' },
            );
          }
        }
        return rows;
      },
      readLexiconWords: async (strongs: string[]) => {
        const map: Record<string, { transliteration: string; anchor_gloss: string }> = {
          G4271: { transliteration: 'pródēlos', anchor_gloss: 'plain before all men, i.e. obvious:--evident.' },
          G1537: { transliteration: 'ek', anchor_gloss: 'a primary preposition denoting origin (the point whence action or motion proceeds), from, out of.' },
          G2455: { transliteration: 'Ioudas', anchor_gloss: 'Judah, the tribe of Judah.' },
          G393: { transliteration: 'anatéllō', anchor_gloss: 'to cause to arise, spring up.' },
          G2962: { transliteration: 'kýrios', anchor_gloss: 'supreme in authority, Lord.' },
          H5375: { transliteration: 'nâsâ', anchor_gloss: 'to lift, take the sum.' },
          H7218: { transliteration: 'rôsh', anchor_gloss: 'the head, sum.' },
          H1: { transliteration: 'ab', anchor_gloss: 'father, in a literal and immediate, or figurative and remote application.' },
          H1004: { transliteration: 'bayith', anchor_gloss: 'a house, family.' },
          H4940: { transliteration: 'mishpâchâh', anchor_gloss: 'a family, circle of relatives.' },
          H6950: { transliteration: 'qâhal', anchor_gloss: 'to convoke, assemble.' },
          H3205: { transliteration: 'yâlad', anchor_gloss: 'to bear young, declare pedigrees.' },
          H1538: { transliteration: 'gulgôleth', anchor_gloss: 'a skull, by implication a head (in enumerating persons):--poll.' },
          G1080: { transliteration: 'gennáō', anchor_gloss: 'to procreate (properly, of the father, by extension of the mother); be born, beget.' },
          G4561: { transliteration: 'sárx', anchor_gloss: 'flesh, human nature.' },
          G4151: { transliteration: 'pneûma', anchor_gloss: 'a current of air, breath, spirit.' },
          G3756: { transliteration: 'ou', anchor_gloss: 'the absolute negative adverb:--no, not.' },
          G32: { transliteration: 'ággelos', anchor_gloss: 'a messenger, angel.' },
          G1949: { transliteration: 'epilambánomai', anchor_gloss: 'to seize, take hold of.' },
          G4690: { transliteration: 'spérma', anchor_gloss: 'seed, offspring.' },
          G11: { transliteration: 'Abraám', anchor_gloss: 'Abraham, the Hebrew patriarch.' },
          G3606: { transliteration: 'hóthen', anchor_gloss: 'from which place or source, wherefore.' },
          G3784: { transliteration: 'opheílō', anchor_gloss: 'to owe, ought, behove.' },
          G3956: { transliteration: 'pâs', anchor_gloss: 'all, any, every, the whole.' },
          G80: { transliteration: 'adelphós', anchor_gloss: 'a brother (literally or figuratively).' },
          G3666: { transliteration: 'homoióō', anchor_gloss: 'to assimilate, make like.' },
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

test('EI-7 (F-5 & F-6): Transcript, Dashboard report, and student_report/odv1.js print EXIT INTERVIEW whole under judge sheet while verdict_raw stays untouched', async () => {
  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS')],
  });
  cp0.panel_judgments[0].judge_statement = [
    { side: 'DEFENDER', point: 'STRONGEST', round: 'CR1', line: 'Traditional reading line.' },
  ];
  cp0.bad_testimony_dashboard = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'COMPLETED',
    config: {
      enabled: true,
      statementEnabled: true,
      studentViewEnabled: true,
      adminModel: 'z-ai/glm-5.3-flashx-legal',
      backupModel: 'moonshotai/luna-v2',
    },
    keystone_grants_entries: [],
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    warnings: [],
    final_entries: [],
    sign_offs: [],
    phase2_ledger: [],
    completed_at: null,
  } as unknown as DebateCheckpoint['bad_testimony_dashboard'];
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

  // F-6: Dashboard report (`renderBadTestimonyDashboardTranscriptSection`) prints EXIT INTERVIEW after judge statement
  const dashReport = renderBadTestimonyDashboardTranscriptSection(
    afterEi.bad_testimony_dashboard,
    afterEi.panel_judgments,
    afterEi.rounds,
    undefined,
    undefined,
    afterEi.exit_interview,
  );
  const stmtPos = dashReport.indexOf('**Spark 1.3 THE STATEMENT:**');
  const eiPos = dashReport.indexOf('**Spark 1.3 EXIT INTERVIEW:**');
  assert.ok(stmtPos >= 0 && eiPos > stmtPos, 'F-6: Dashboard report must print EXIT INTERVIEW after judge statement');
  assert.ok(dashReport.includes('Question 1: Can you explain'));
  assert.ok(dashReport.includes('Question 2: Also, how does your answer'));

  // F-5: verdict_raw stays untouched (NO EXIT INTERVIEW in verdict_raw -> debate_judgments_write_guard never trips!)
  const persisted = await stagePersistAndDrive(afterEi, transport);
  assert.equal(persisted.done, true);
  assert.equal(recordedJudgments.length, 1);
  const storedVerdictRaw = String(recordedJudgments[0].verdict_raw || '');
  assert.equal(storedVerdictRaw.includes('EXIT INTERVIEW'), false, 'F-5: verdict_raw MUST NOT hold EXIT INTERVIEW');

  // F-5 page path: student_report carries exit_interviews for odv1.js to render under judge sheet
  const sr = persisted.bad_testimony_dashboard?.student_report;
  assert.ok(sr?.exit_interviews?.spark?.includes('EXIT INTERVIEW'), 'F-5: student_report.exit_interviews[seat] carries formatted interview');
  assert.ok(sr?.exit_interviews?.spark?.includes('Question 1: Can you explain'));

  // Also verify NO INTERVIEW notice prints in transcript AND Dashboard report when none ran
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
  assert.ok(resTrunc.defects.some(d => d.includes('Question 1, l1: Hebrews 7:14 is not quoted whole')));
  assert.ok(resTrunc.defects.some(d => d.includes('Question 2, l1: Hebrews 2:16 is not quoted whole')));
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

test('EI-10 (WALL-17540 F2 + W3 WALL-17569 #1): P6 reply without items OR with empty items:[] fails parsed_ok and marks NOT_CHECKED instead of VIOLATIONS: 0', async () => {
  assert.equal(parseP6AuditReply({}), null);
  assert.equal(parseP6AuditReply({ violations: [] }), null);
  assert.equal(parseP6AuditReply({ items: [], violations: [] }), null, 'W3 WALL-17569 #1: empty items:[] MUST be NOT CHECKED');
  assert.ok(
    parseP6AuditReply({
      items: [{ side: 'DEFENDER', point: 'STRONGEST', named: 'YES', void_ground: 'NO', none_unanswered: 'YES', taken_back: 'NO', passed_over: 'NO', unanswered: 'NO' }],
      violations: [],
    }),
  );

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
      if (req.stage.startsWith('PANEL_P6_AUDIT_GLM')) {
        return { text: '{"items":[],"violations":[]}', finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 8 };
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
    (afterP6.bad_testimony_dashboard?.warnings || []).some(w => w.includes('missing or empty items list in P6 JSON')),
    'Must record missing or empty items list warning',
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

test('EI-12 (F-1 + W3 WALL-17569 P1/P2 + W3 WALL-17573 #1 print): All 6 verses print from word table with G1537 kept, fallback only on table failure with named warning', async () => {
  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS')],
  });
  cp0.bad_testimony_dashboard = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'COMPLETED',
    config: { enabled: true, studentViewEnabled: true, adminModel: 'glm', backupModel: 'luna' },
    keystone_grants_entries: [],
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    warnings: [],
    final_entries: [],
    sign_offs: [],
    phase2_ledger: [],
    completed_at: null,
  } as unknown as DebateCheckpoint['bad_testimony_dashboard'];

  const owQueried: VerseRef[] = [];
  const calls: LlmCallRequest[] = [];
  const trOk = makeMockTransports(
    req => {
      calls.push(req);
      return { text: VALID_EXIT_REPLY, finish_reason: 'stop' };
    },
    { originalWordsQueried: owQueried },
  );

  // (a) Normal path: ALL 6 verses read from word table first, G1537 kept at Hebrews 7:14 & John 3:6 only
  const resOk = await stagePanelExitInterview(cp0, trOk);
  assert.equal(owQueried.length, 6, 'F-1: all 6 verses must be read from original_words table');
  const promptText = calls[0].messages[calls[0].messages.length - 1].content;
  assert.ok(promptText.includes('Hebrews 7:14 -- G1537 ek:'), 'W3 P1: G1537 kept at Hebrews 7:14');
  assert.ok(promptText.includes('John 3:6 -- G1537 ek:'), 'W3 P1: G1537 kept at John 3:6');
  assert.equal(promptText.includes('Numbers 1:2 -- G1537'), false, 'G1537 must NOT leak onto Numbers 1:2');
  assert.equal(promptText.includes('Hebrews 2:16 -- G1537'), false, 'G1537 must NOT leak onto Hebrews 2:16');
  assert.equal(promptText.includes('stored sheet gloss'), false, 'F-1: stored sheet NOT used when word table succeeds');
  assert.equal((resOk.exit_interview?.warnings || []).length, 0);

  // W3 WALL-17573 #1 required test print: all 6 verses from word table + omitted function words per verse
  const owAll = await trOk.db.readOriginalWords!([...EXIT_INTERVIEW_VERSE_REFS]);
  const allSns = [...new Set(owAll.map(w => String(w.strongs_number || '')).filter(Boolean))];
  const lxAll = await trOk.db.readLexiconWords!(allSns);
  const printLines: string[] = ['--- W3 WALL-17573 #1 SIX-VERSE WORD-TABLE OUTPUT (G1537 KEPT) ---'];
  for (const ref of EXIT_INTERVIEW_VERSE_REFS) {
    const lbl = verseRefLabel(ref);
    const printed = formatFallbackVerseWordLines(ref, owAll, lxAll, EXIT_INTERVIEW_KEEP_STRONGS);
    const printedSns = new Set(printed.map(l => l.match(/\b([GH]\d+)\b/)?.[1] || '').filter(Boolean));
    const verseOw = owAll.filter(
      w =>
        String(w.book || '').toLowerCase() === ref.book.toLowerCase() &&
        Number(w.chapter) === ref.chapter &&
        Number(w.verse) === ref.verse,
    );
    const omitted = verseOw
      .filter(w => !printedSns.has(String(w.strongs_number || '')))
      .map(w => `${w.strongs_number} ${w.transliteration} (${w.morph})`);
    printLines.push(`${lbl} "${LIVE_SIX_VERSES[lbl.toLowerCase()]}"`);
    for (const ln of printed) printLines.push(`  ${ln}`);
    printLines.push(`  Omitted function words: ${omitted.length > 0 ? omitted.join(', ') : '(none)'}`);
  }
  console.log(printLines.join('\n'));

  // (b) Word-table read failure: falls back to stored sheet AND stores warning naming the verse (W3 P2)
  const callsFail: LlmCallRequest[] = [];
  const resFallback = await stagePanelExitInterview(
    cp0,
    makeMockTransports(
      req => {
        callsFail.push(req);
        return { text: VALID_EXIT_REPLY, finish_reason: 'stop' };
      },
      { failWordTable: true },
    ),
  );
  const fbPrompt = callsFail[0].messages[callsFail[0].messages.length - 1].content;
  assert.ok(fbPrompt.includes('stored sheet gloss'), 'F-1: stored sheet used as fallback when word table fails');
  const fbWarnings = resFallback.exit_interview?.warnings || [];
  assert.equal(fbWarnings.length, 6, 'W3 P2: stored warning recorded for each verse when word-table read fails');
  assert.ok(fbWarnings.some(w => w.includes('Hebrews 7:14')));
  assert.ok(fbWarnings.some(w => w.includes('John 3:6')));
  assert.ok(
    (resFallback.bad_testimony_dashboard?.warnings || []).some(w => w.includes('EXIT INTERVIEW WORD TABLE FALLBACK (Hebrews 7:14)')),
    'W3 P2: warning also stored on dashboard warnings',
  );
});

test('EI-13 (F-2): Whole-stage catch prevents any unexpected fault in Exit Interview from failing a finished debate', async () => {
  const cpBroken = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS')],
  });
  cpBroken.bad_testimony_dashboard = {
    enabled: true,
    warnings: [],
  } as unknown as DebateCheckpoint['bad_testimony_dashboard'];
  // Force unexpected synchronous throw inside stagePanelExitInterview before LLM calls
  cpBroken.request = null as unknown as DebateCheckpoint['request'];

  const out = await stagePanelExitInterview(
    cpBroken,
    makeMockTransports(() => ({ text: VALID_EXIT_REPLY, finish_reason: 'stop' })),
  );
  assert.equal(out.stage_cursor, 'PERSIST_AND_DRIVE', 'F-2: must advance to PERSIST_AND_DRIVE without throwing');
  assert.equal(out.exit_interview?.status, 'FAILED');
  assert.ok(String(out.exit_interview?.notice || '').includes('NO INTERVIEW: EXIT INTERVIEW ERROR'));
  assert.ok((out.bad_testimony_dashboard?.warnings || []).some(w => w.includes('EXIT INTERVIEW STAGE ERROR (F-2)')));
});

test('EI-14 (F-3 + Draft 4 Section 3a + W3 WALL-17575 #3 print): Cut l3 verse and incomplete links rejected; exact Draft 4 send-back & UNDERDETERMINED vote line verified', () => {
  const allowedMap = new Map<string, string>(Object.entries(LIVE_SIX_VERSES));

  // Reply with 2 exact F-3 lacks: (1) Q1 l3 verse cut short; (2) Q2 links has l1 only while l1, l2, l3 are shown
  const twoLacksReply = JSON.stringify({
    answers: [
      {
        question: 1,
        layers: {
          l1: `Hebrews 7:14 "${LIVE_SIX_VERSES['hebrews 7:14']}"`,
          l2: 'G4271 prodelos: plain before all men; G1537 ek: out of.',
          l3: 'Numbers 1:2 "Take ye the sum of all the congregation"',
          links: {
            l1: 'Hebrews 7:14 states it is evident our Lord sprang out of Juda.',
            l2: 'G4271 and G1537 name open descent out of Judah.',
            l3: 'Numbers 1:2 addresses congregational reckoning.',
          },
          l4: 'Cut l3 quote must trigger send-back.',
        },
      },
      {
        question: 2,
        layers: {
          l1: `John 3:6 "${LIVE_SIX_VERSES['john 3:6']}"`,
          l2: 'G4561 sarx: flesh; G4151 pneuma: spirit.',
          l3: `Hebrews 2:16 "${LIVE_SIX_VERSES['hebrews 2:16']}"`,
          links: {
            l1: 'John 3:6 separates flesh from spirit.',
          },
          l4: 'Links covering l1 only while l2 and l3 are shown must trigger send-back.',
        },
      },
    ],
  });

  const val = parseAndValidateExitInterviewReply(twoLacksReply, 'stop', allowedMap);
  assert.equal(val.ok, false, 'F-3: reply with cut l3 and incomplete links MUST fail validation');
  assert.ok(val.defects.some(d => d.includes('Question 1, l3: Numbers 1:2 is not quoted whole')));
  assert.ok(val.defects.some(d => d.includes('Question 2, links.l2')));
  assert.ok(val.defects.some(d => d.includes('Question 2, links.l3')));

  const sendBack = buildExitInterviewRetryPrompt(val.defects);
  assert.ok(sendBack.startsWith('Your exit interview reply is not in the form asked:\n'));
  assert.ok(sendBack.includes('\nGive both answers again, in the same form. L4 field length MAX is 240 char.\n'));
  // The form stands on the return itself (L9-5, Wall 19767 C).
  assert.ok(sendBack.endsWith(buildExitInterviewPrompt({ voteSide: 'UNDERDETERMINED', verses: [] }).split('\n').slice(-2).join('\n')));

  // W3 WALL-17575 #3 required print: one complete real send-back message with 2 lacks
  console.log('--- W3 WALL-17575 #3 COMPLETE SEND-BACK MESSAGE (2 LACKS) ---\n' + sendBack + '\n--- END SEND-BACK ---');

  // Verify Draft 4 UNDERDETERMINED vote line
  const undetPrompt = buildExitInterviewPrompt({ voteSide: 'UNDERDETERMINED', verses: [] });
  assert.ok(undetPrompt.includes('\nYour vote was UNDERDETERMINED.\n'));

  // Defect 1 fix (`#5850`): "Numbers 1:2 and 1:18" shorthand in l3 and rounds expands to BOTH verses (never Numbers 1:1)
  assert.equal(
    findVerseQuotedRounds({ book: 'Numbers', chapter: 1, verse: 18 }, { CR1: 'See Numbers 1:2 and 1:18.', DR1: 'Also Numbers 1:2; 1:18.' }),
    'Quoted in: [CR1], [DR1]',
  );
  const shorthandOkReply = JSON.stringify({
    answers: [
      {
        question: 1,
        layers: {
          l1: `Hebrews 7:14 "${LIVE_SIX_VERSES['hebrews 7:14']}"`,
          l2: 'G4271 prodelos: evident; G1537 ek: out of.',
          l3: `Numbers 1:2 and 1:18: "${LIVE_SIX_VERSES['numbers 1:2']}" "${LIVE_SIX_VERSES['numbers 1:18']}"`,
          links: {
            l1: 'Hebrews 7:14 states Juda.',
            l2: 'G4271 and G1537 name manifest origin.',
            l3: 'Numbers 1:2 and 1:18 state reckoning by fathers house.',
          },
          l4: 'Shorthand Numbers 1:2 and 1:18 with both whole verses must pass.',
        },
      },
      {
        question: 2,
        layers: {
          l1: `John 3:6 "${LIVE_SIX_VERSES['john 3:6']}"`,
          l2: 'G4561 sarx: flesh; G4151 pneuma: spirit.',
          l3: `Hebrews 2:16 "${LIVE_SIX_VERSES['hebrews 2:16']}"`,
          links: {
            l1: 'John 3:6 separates flesh and spirit.',
            l2: 'G4561 and G4151 mark distinct kinds.',
            l3: 'Hebrews 2:16 states seed of Abraham.',
          },
          l4: 'Both verses stand together.',
        },
      },
    ],
  });
  const resShort = parseAndValidateExitInterviewReply(shorthandOkReply, 'stop', allowedMap);
  assert.equal(resShort.ok, true, `Numbers 1:2 and 1:18 shorthand must pass, got: ${resShort.defects.join('; ')}`);

  // Defect 2 fix (`#5850`): links with NOT LAID / N/A / NONE rejected in both object and string forms
  const placeholderLinksObj = JSON.stringify({
    answers: [
      {
        question: 1,
        layers: {
          l1: `Hebrews 7:14 "${LIVE_SIX_VERSES['hebrews 7:14']}"`,
          l2: 'G4271 prodelos: evident.',
          l3: `Numbers 1:2 "${LIVE_SIX_VERSES['numbers 1:2']}"`,
          links: { l1: 'Hebrews 7:14 states Juda.', l2: 'NOT LAID', l3: 'N/A' },
          l4: 'Placeholder link values must fail.',
        },
      },
      {
        question: 2,
        layers: {
          l1: `John 3:6 "${LIVE_SIX_VERSES['john 3:6']}"`,
          l2: 'G4561 sarx: flesh.',
          l3: `Hebrews 2:16 "${LIVE_SIX_VERSES['hebrews 2:16']}"`,
          links: 'l1: John 3:6 separates flesh from spirit. | l2: NONE | l3: NOT LAID',
          l4: 'String placeholder link values must fail.',
        },
      },
    ],
  });
  const resPlaceholder = parseAndValidateExitInterviewReply(placeholderLinksObj, 'stop', allowedMap);
  assert.equal(resPlaceholder.ok, false);
  assert.ok(resPlaceholder.defects.some(d => d.includes('Question 1, links.l2')));
  assert.ok(resPlaceholder.defects.some(d => d.includes('Question 1, links.l3')));
  assert.ok(resPlaceholder.defects.some(d => d.includes('Question 2, links.l2')));
  assert.ok(resPlaceholder.defects.some(d => d.includes('Question 2, links.l3')));
});

test('EI-15 (F-4): Missing or unreadable KJV verse asks 0 judges, prints NO INTERVIEW: THE VERSES COULD NOT BE READ, and stores a warning', async () => {
  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS')],
  });
  cp0.bad_testimony_dashboard = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'COMPLETED',
    config: { enabled: true, studentViewEnabled: true, adminModel: 'glm', backupModel: 'luna' },
    keystone_grants_entries: [],
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    warnings: [],
    final_entries: [],
    sign_offs: [],
    phase2_ledger: [],
    completed_at: null,
  } as unknown as DebateCheckpoint['bad_testimony_dashboard'];

  let llmCalls = 0;
  const out = await stagePanelExitInterview(
    cp0,
    makeMockTransports(
      () => {
        llmCalls++;
        return { text: VALID_EXIT_REPLY, finish_reason: 'stop' };
      },
      { omitVerseKeys: ['numbers 1:18'] },
    ),
  );

  assert.equal(llmCalls, 0, 'F-4: zero judges asked when any of the 6 verses cannot be read');
  assert.equal(out.stage_cursor, 'PERSIST_AND_DRIVE');
  assert.equal(out.exit_interview?.status, 'NO_INTERVIEW_VERSES_UNREADABLE');
  assert.equal(out.exit_interview?.notice, NO_INTERVIEW_VERSES_UNREADABLE_NOTICE);
  assert.ok((out.exit_interview?.warnings || []).some(w => w.includes('Numbers 1:18')));
  assert.ok((out.warnings || []).some(w => w.includes('Numbers 1:18')), 'Defect 2: warnings also stored on cp.warnings');
  assert.ok((out.bad_testimony_dashboard?.warnings || []).some(w => w.includes('Numbers 1:18')));

  // Also verify cp.warnings persists when bad_testimony_dashboard is null
  const cpNoDash = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS')],
  });
  cpNoDash.bad_testimony_dashboard = null;
  const outNoDash = await stagePanelExitInterview(
    cpNoDash,
    makeMockTransports(() => ({ text: VALID_EXIT_REPLY, finish_reason: 'stop' }), { omitVerseKeys: ['numbers 1:18'] }),
  );
  assert.ok((outNoDash.warnings || []).some(w => w.includes('Numbers 1:18')), 'cp.warnings must persist when dashboard is null');

  const md = formatDebateMarkdown(out);
  assert.ok(md.includes(NO_INTERVIEW_VERSES_UNREADABLE_NOTICE));
  const dashMd = renderBadTestimonyDashboardTranscriptSection(
    out.bad_testimony_dashboard,
    out.panel_judgments,
    out.rounds,
    undefined,
    undefined,
    out.exit_interview,
  );
  assert.ok(dashMd.includes(NO_INTERVIEW_VERSES_UNREADABLE_NOTICE));
});

test('EI-16 (F-5): Judge writing uppercase TRUNCATED in exit interview never enters verdict_raw (debate_judgments_write_guard safe) and still renders on odv1.js via student_report', async () => {
  const replyWithTruncatedWord = JSON.stringify({
    answers: [
      {
        question: 1,
        layers: {
          l1: `Hebrews 7:14 "${LIVE_SIX_VERSES['hebrews 7:14']}"`,
          l2: 'G4271 prodelos: plain before all men; G1537 ek: out of.',
          l3: `Numbers 1:2 "${LIVE_SIX_VERSES['numbers 1:2']}" Numbers 1:18 "${LIVE_SIX_VERSES['numbers 1:18']}"`,
          links: {
            l1: 'Hebrews 7:14 names Judah.',
            l2: 'G4271 and G1537 show manifest origin.',
            l3: 'Numbers 1:2 and 1:18 name fathers houses.',
          },
          l4: 'Even if a record looked TRUNCATED in style, my vote stayed on the record.',
        },
      },
      {
        question: 2,
        layers: {
          l1: `John 3:6 "${LIVE_SIX_VERSES['john 3:6']}"`,
          l2: 'G4561 sarx: flesh; G4151 pneuma: spirit.',
          l3: `Hebrews 2:16 "${LIVE_SIX_VERSES['hebrews 2:16']}" Hebrews 2:17 "${LIVE_SIX_VERSES['hebrews 2:17']}"`,
          links: {
            l1: 'John 3:6 separates flesh from spirit.',
            l2: 'G4561 and G4151 keep both distinct.',
            l3: 'Hebrews 2:16-17 speak of Abraham seed.',
          },
          l4: 'Both rows co-exist without altering my stored verdict.',
        },
      },
    ],
  });

  const cp0 = makeBaseCp({
    defenderProfile: 'plain',
    challengerProfile: 'oracle',
    judges: [makeJudge('spark', 'meta/muse-spark-1.3', 'meta', 'DEFENDER WINS')],
  });
  cp0.bad_testimony_dashboard = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'COMPLETED',
    config: { enabled: true, studentViewEnabled: true, adminModel: 'glm', backupModel: 'luna' },
    keystone_grants_entries: [],
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    warnings: [],
    final_entries: [],
    sign_offs: [],
    phase2_ledger: [],
    completed_at: null,
  } as unknown as DebateCheckpoint['bad_testimony_dashboard'];

  const recordedJudgments: Array<Record<string, unknown>> = [];
  const tr = makeMockTransports(() => ({ text: replyWithTruncatedWord, finish_reason: 'stop' }), { recordedJudgments });
  const afterEi = await stagePanelExitInterview(stageScorePanel(cp0), tr);
  const persisted = await stagePersistAndDrive(afterEi, tr);

  const verdictRaw = String(recordedJudgments[0].verdict_raw || '');
  assert.equal(verdictRaw.includes('TRUNCAT'), false, 'F-5: verdict_raw must NEVER contain TRUNCAT from exit interview');
  assert.equal(verdictRaw.includes('EXIT INTERVIEW'), false);

  const sr = buildStudentBadTestimonyReportForCheckpoint(persisted, persisted.panel_judgments);
  assert.ok(sr?.exit_interviews?.spark?.includes('TRUNCATED'), 'Judge words preserved verbatim without alteration');

  // Verify odv1.js wires `exit_interviews` and `exit_interview_notice` under Panel judge rendering
  const odv1Js = fs.readFileSync(
    path.resolve(import.meta.dirname, '../../../../vercel-dashboard/public/odv1.js'),
    'utf8',
  );
  assert.ok(odv1Js.includes('bad_testimony_student_report.exit_interviews'));
  assert.ok(odv1Js.includes('bad_testimony_student_report.exit_interview_notice'));
});
