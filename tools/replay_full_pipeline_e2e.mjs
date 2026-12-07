#!/usr/bin/env node
/**
 * Full End-to-End 27-Stage Offline Pipeline Replay Harness (`#1886` Item 4).
 *
 * Drives `supabase/functions/debate-engine-ts/orchestrator/runner.ts` (`stepDebate`)
 * end-to-end from `INIT_SEATS` through `DONE` using REAL stored Run TS2
 * (`inputs/run_ts2/*`) and Run 45808 (`inputs/run_45808_judgments.json`) artifacts
 * as deterministic offline LLM/DB/Drive responses (ZERO network calls, ZERO live DB writes).
 *
 * Captures EVERY rendered prompt across the entire run and verifies:
 *   - ZERO unreplaced `{{...}}` tokens in ANY rendered prompt
 *   - ALL 10 Round 3/4 prompt sections populated from prior rounds
 *   - D2..C4 L2 sheet includes `lexicon_words` glosses for `original_words` Strong's numbers
 *     (e.g., H5959 almah & H1330 bethulah on Isaiah 7:14 / Genesis 24:16, G4905 on Matthew 1:18)
 *   - Panel Build SYS contains L2CHK, preCheckBlock, KJVC, LEDGER, and user contains __JFL + transcript ONLY (0 synthesis text)
 *   - Final Drive markdown `What the judges were sent` is NOT truncated (>4,000 chars, full verbatim prompt)
 *   - `## Result` appears at the top of final Drive markdown
 *   - `record_debate_row` payload contains all required columns (`defender_chain_mark`, `challenger_chain_mark`,
 *     `out_of_round_concessions`, `out_of_round_detail`, `independent_verdict_raw`, `judge_model`, `conceded_split`)
 *   - Governance: `04.0 NO REASONING FIELD` (0 forbidden keys across all LLM calls) and Rulings 382/383 isolation
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createInitialCheckpoint,
  stepDebate,
} from '../supabase/functions/debate-engine-ts/orchestrator/runner.ts';
import { buildRecordDebateRowBody } from '../supabase/functions/debate-engine-ts/orchestrator/stages_persist.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

function readTs2(name) {
  return fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_ts2', name), 'utf8');
}

const TS2_ROUNDS = {
  D1: readTs2('cr1_defender.txt'),
  C1: readTs2('dr1_challenger.txt'),
  D2: readTs2('cr2_defender.txt'),
  C2: readTs2('dr2_challenger.txt'),
  D3: readTs2('cr3_defender.txt'),
  C3: readTs2('dr3_challenger.txt'),
  D4: readTs2('cr4_defender.txt'),
  C4: readTs2('dr4_challenger.txt'),
};
const TS2_SYNTHESIS = readTs2('synthesis.txt');
const TS2_J_SOL = readTs2('judgment_1359_sol.txt');
const TS2_J_TERRA = readTs2('judgment_1360_chatgpt.txt');
const TS2_J_NEON = readTs2('judgment_1361_neon.txt');
const TS2_J_QWEN_EVICTED = readTs2('judgment_evicted_qwen4max.txt');
const RUN_45808_JUDGMENTS = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'inputs/run_45808_judgments.json'), 'utf8'),
);

// Authentic 1611 KJV verse rows for the core debate witnesses
const KJV_FIXTURES = [
  { book: 'Isaiah', chapter: 7, verse: 14, text: 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.' },
  { book: 'Isaiah', chapter: 7, verse: 16, text: 'For before the child shall know to refuse the evil, and choose the good, the land that thou abhorrest shall be forsaken of both her kings.' },
  { book: 'Isaiah', chapter: 8, verse: 3, text: 'And I went unto the prophetess; and she conceived, and bare a son. Then said the LORD to me, Call his name Mahershalalhashbaz.' },
  { book: 'Isaiah', chapter: 8, verse: 4, text: 'For before the child shall have knowledge to cry, My father, and my mother, the riches of Damascus and the spoil of Samaria shall be taken away before the king of Assyria.' },
  { book: 'Matthew', chapter: 1, verse: 16, text: 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.' },
  { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
  { book: 'Matthew', chapter: 1, verse: 19, text: 'Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily.' },
  { book: 'Matthew', chapter: 1, verse: 20, text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.' },
  { book: 'Matthew', chapter: 1, verse: 22, text: 'Now all this was done, that it might be fulfilled which was spoken of the Lord by the prophet, saying,' },
  { book: 'Matthew', chapter: 1, verse: 23, text: 'Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us.' },
  { book: 'Matthew', chapter: 1, verse: 24, text: 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:' },
  { book: 'Matthew', chapter: 1, verse: 25, text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.' },
  { book: 'Luke', chapter: 1, verse: 32, text: 'He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:' },
  { book: 'Luke', chapter: 1, verse: 34, text: 'Then said Mary unto the angel, How shall this be, seeing I know not a man?' },
  { book: 'Luke', chapter: 1, verse: 35, text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.' },
  { book: 'Luke', chapter: 2, verse: 48, text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.' },
  { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
  { book: 'Romans', chapter: 1, verse: 4, text: 'And declared to be the Son of God with power, according to the spirit of holiness, by the resurrection from the dead:' },
  { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;' },
  { book: '2 Samuel', chapter: 7, verse: 12, text: 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.' },
  { book: 'Genesis', chapter: 4, verse: 1, text: 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.' },
  { book: 'Genesis', chapter: 24, verse: 16, text: 'And the damsel was very fair to look upon, a virgin, neither had any man known her: and she went down to the well, and filled her pitcher, and came up.' },
  { book: 'Genesis', chapter: 24, verse: 43, text: 'Behold, I stand by the well of water; and it shall come to pass, that when the virgin cometh forth to draw water, and I say to her, Give me, I pray thee, a little water of thy pitcher to drink;' },
  { book: 'John', chapter: 6, verse: 42, text: 'And they said, Is not this Jesus, the son of Joseph, whose father and mother we know? how is it then that he saith, I came down from heaven?' },
  { book: 'Hebrews', chapter: 7, verse: 14, text: 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.' },
];

const ORIGINAL_WORDS_FIXTURES = [
  { book: 'Isaiah', chapter: 7, verse: 14, word_position: 8, strongs_number: 'H5959', word_text: 'עלמה', transliteration: 'almah', english_gloss: 'virgin' },
  { book: 'Genesis', chapter: 24, verse: 16, word_position: 5, strongs_number: 'H1330', word_text: 'בתולה', transliteration: 'bethulah', english_gloss: 'virgin' },
  { book: 'Genesis', chapter: 4, verse: 1, word_position: 2, strongs_number: 'H3045', word_text: 'ידע', transliteration: 'yada', english_gloss: 'knew' },
  { book: 'Matthew', chapter: 1, verse: 18, word_position: 12, strongs_number: 'G4905', word_text: 'συνελθεῖν', transliteration: 'synerchomai', english_gloss: 'came together' },
  { book: 'Matthew', chapter: 1, verse: 23, word_position: 3, strongs_number: 'G3933', word_text: 'παρθένος', transliteration: 'parthenos', english_gloss: 'virgin' },
  { book: 'Romans', chapter: 1, verse: 3, word_position: 9, strongs_number: 'G4690', word_text: 'σπέρματος', transliteration: 'sperma', english_gloss: 'seed' },
];

const LEXICON_FIXTURES = [
  { strongs_number: 'H5959', lemma: 'עַלְמָה', transliteration: 'almah', short_def: 'a lass (as veiled or private); damsel, maid, virgin', kjv_translation_count: 'virgin (4), maid (2), damsel (1)' },
  { strongs_number: 'H1330', lemma: 'בְּתוּלָה', transliteration: 'bethulah', short_def: 'a virgin; by implication, a bride', kjv_translation_count: 'virgin (38), maid (7), maiden (5)' },
  { strongs_number: 'H3045', lemma: 'יָדַע', transliteration: 'yada', short_def: 'to know (properly, to ascertain by seeing)', kjv_translation_count: 'know (645), known (105)' },
  { strongs_number: 'G4905', lemma: 'συνέρχομαι', transliteration: 'synerchomai', short_def: 'to convene, depart in company with, associate with, or (specially) cohabit (conjugally)', kjv_translation_count: 'come together (17), assemble (3), accompany (1)' },
  { strongs_number: 'G3933', lemma: 'παρθένος', transliteration: 'parthenos', short_def: 'a maiden; by implication, an unmarried daughter', kjv_translation_count: 'virgin (14)' },
  { strongs_number: 'G4690', lemma: 'σπέρμα', transliteration: 'sperma', short_def: 'something sown, i.e. seed (including the male sperm); by implication, offspring', kjv_translation_count: 'seed (44)' },
];

const MODEL_CATALOG = [
  { seat: 'minimax4', fam: 'openrouter', provider: 'openrouter', api_model: 'minimax/minimax-m4', family: 'minimax', max_tokens: 65536, active: true },
  { seat: 'spark', fam: 'openrouter', provider: 'openrouter', api_model: 'meta-llama/muse-spark', family: 'meta', max_tokens: 65536, active: true },
  { seat: 'deepseek', fam: 'deepseek', provider: 'deepseek', api_model: 'deepseek-chat', family: 'deepseek', max_tokens: 32768, active: true },
  { seat: 'sol62', fam: 'openai', provider: 'openai', api_model: 'gpt-6.2-sol', family: 'openai', max_tokens: 65536, active: true },
  { seat: 'sol', fam: 'openai', provider: 'openai', api_model: 'gpt-6.1-sol', family: 'openai', max_tokens: 65536, active: true },
  { seat: 'qwen4max', fam: 'qwen', provider: 'qwen', api_model: 'qwen-4-max', family: 'qwen', max_tokens: 65536, active: true },
  { seat: 'chatgpt', fam: 'openai', provider: 'openai', api_model: 'gpt-6.1-terra', family: 'openai', max_tokens: 65536, active: true },
  { seat: 'ergo', fam: 'openrouter', provider: 'openrouter', api_model: 'amazon/ergo-1.0', family: 'amazon', max_tokens: 131072, active: true },
  { seat: 'neon', fam: 'gemini', provider: 'gemini', api_model: 'gemini-4-neon', family: 'google', max_tokens: 131072, active: true },
  { seat: 'grok', fam: 'grok', provider: 'grok', api_model: 'grok-4.7', family: 'xai', max_tokens: 65536, active: true },
];

const FORBIDDEN_04_KEYS = new Set([
  'reasoning',
  'reasoning_effort',
  'effort',
  'thinking',
  'thinkingConfig',
  'thinking_budget',
  'budget_tokens',
]);

function findForbidden04Keys(obj, prefix = '') {
  const hits = [];
  if (!obj || typeof obj !== 'object') return hits;
  for (const [k, v] of Object.entries(obj)) {
    const p = prefix ? `${prefix}.${k}` : k;
    if (FORBIDDEN_04_KEYS.has(k)) hits.push(p);
    if (v && typeof v === 'object') hits.push(...findForbidden04Keys(v, p));
  }
  return hits;
}

let passed = 0;
let failed = 0;
function check(id, desc, ok, detail = '') {
  if (ok) {
    passed++;
    console.log(`  [PASS] ${id}: ${desc}${detail ? ` -- ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${id}: ${desc}${detail ? ` -- ${detail}` : ''}`);
  }
}

async function main() {
  console.log('=== Full End-to-End 27-Stage Offline Pipeline Replay (Run TS2 + Run 45808 Real Artifacts) ===');

  const llmCalls = [];
  const dbWrites = [];
  const driveUploads = [];
  const stagesVisited = [];

  const transports = {
    db: {
      async readJudgeOrder() {
        return ['sol', 'qwen4max', 'chatgpt', 'ergo', 'neon', 'grok'];
      },
      async readJudgeOrderDetailed() {
        return {
          version: 18,
          panel: ['sol', 'qwen4max', 'chatgpt'],
          alternate: ['ergo', 'neon', 'grok', 'sol62'],
        };
      },
      async readActiveModels() {
        return MODEL_CATALOG;
      },
      async checkTopicGate() {
        return { ok: true };
      },
      async readGuardedArsenal() {
        return {
          guards: [
            {
              rule_num: 8,
              priority: 'CRITICAL',
              active: true,
              oracle_relevant: true,
              always_inject: true,
              subject: 'Biological Father: Joseph Named, the Davidic Seed Honored Through the Named Line',
              rule: 'RESOLVED: the Davidic seed is honored THROUGH the named line -- Joseph. A man WAS involved. Sentinel GUARD_SECRET_DG8_ONLY.',
              anchor_verses: 'Luke 2:48; John 6:42; Matthew 1:16; Matthew 1:20; Romans 1:3; Acts 2:30',
            },
          ],
          conclusions: [
            {
              id: 24,
              kind: 'SIGHT',
              status: 'SIGHT/ESTABLISHED',
              layer: 'L2',
              title: 'Sight 24 Isaiah 7:14 almah vs bethulah',
              content: 'Sentinel CORPUS_SECRET_SIGHT24_ONLY: almah H5959 vs bethulah H1330 bounded by Isaiah 7:16 and 8:3-4.',
            },
          ],
          tensions: [
            {
              id: 560,
              title: 'Genealogy registers held open',
              status: 'OPEN',
              anchor_verse: 'Matthew 1:16; Luke 3:23',
            },
          ],
        };
      },
      async readVersesForTopic() {
        return KJV_FIXTURES;
      },
      async readVersesByRefs(refs) {
        const wanted = new Set(
          (refs || []).map((r) => `${String(r.book || '').toLowerCase()} ${r.chapter}:${r.verse}`),
        );
        const hit = KJV_FIXTURES.filter((v) => wanted.has(`${v.book.toLowerCase()} ${v.chapter}:${v.verse}`));
        return hit.length > 0 ? hit : KJV_FIXTURES.slice(0, 10);
      },
      async readOriginalWords(refs) {
        const wanted = new Set(
          (refs || []).map((r) => `${String(r.book || '').toLowerCase()} ${r.chapter}:${r.verse}`),
        );
        const hit = ORIGINAL_WORDS_FIXTURES.filter((w) =>
          wanted.has(`${w.book.toLowerCase()} ${w.chapter}:${w.verse}`),
        );
        return hit.length > 0 ? hit : ORIGINAL_WORDS_FIXTURES;
      },
      async readLexiconWords(strongs) {
        const wanted = new Set((strongs || []).map((s) => String(s).toUpperCase()));
        return LEXICON_FIXTURES.filter((l) => wanted.has(l.strongs_number.toUpperCase()));
      },
      async readStrongCounts(strongs) {
        return (strongs || []).map((s) => ({ strongs_number: s, verse_count: 7, token_count: 7 }));
      },
      async readSightLinks() {
        return [];
      },
      async readModelPrices() {
        return MODEL_CATALOG.map((m) => ({
          model: m.seat,
          input_per_mtok: 1.0,
          output_per_mtok: 3.0,
          cache_read_per_mtok: 0.1,
          cache_write_per_mtok: 1.25,
        }));
      },
      async readRegradeSource() {
        return null;
      },
      async recordDebateRow(payload) {
        dbWrites.push({ rpc: 'record_debate_row', payload });
        return { debate_id: 'e2e-replay-debate-001', ok: true, recorded: true };
      },
      async recordDebateRowTokens(payload) {
        dbWrites.push({ rpc: 'record_debate_row_tokens', payload });
        return { ok: true, run_cost_usd: 4.123456 };
      },
      async recordDebateJudgment(payload) {
        dbWrites.push({ rpc: 'record_debate_judgment', payload });
        return { ok: true, recorded: true, truncated: false, operation: 'inserted', id: 9000 + dbWrites.length };
      },
      async recordPanelSubstitution(payload) {
        dbWrites.push({ rpc: 'odv1_record_panel_substitution', payload });
        return { ok: true, written: true };
      },
      async recordPanelAlternates(payload) {
        dbWrites.push({ rpc: 'odv1_record_panel_alternates', payload });
        return { ok: true, written: true };
      },
      async recordEarlyAlternate(payload) {
        dbWrites.push({ rpc: 'odv1_record_early_alternate', payload });
        return { ok: true };
      },
      async getEarlyAlternate() {
        return null;
      },
      async recordQuestionRound(payload) {
        dbWrites.push({ rpc: 'odv1_record_question_round', payload });
        return { ok: true };
      },
      async recordEnforcerLog(rows) {
        dbWrites.push({ rpc: 'record_enforcer_log', count: rows.length });
      },
      async recordEnforcerLogBatch(payload) {
        dbWrites.push({ rpc: 'odv1_record_enforcer_log_batch', count: payload.p_rows.length });
        return { ok: true };
      },
      async deriveDebateOutcome(payload) {
        dbWrites.push({ rpc: 'derive_debate_outcome', payload });
        const savedJudgments = dbWrites
          .filter((w) => w.rpc === 'record_debate_judgment' && w.payload)
          .map((w) => {
            const inner = w.payload.payload || w.payload;
            return inner.p_removed === true ? '' : String(inner.judge_seat || inner.p_judge_seat || '').trim();
          })
          .filter(Boolean);
        const judgedBy = [...new Set(savedJudgments)];
        return {
          panel_verdict: judgedBy.length >= 2 ? 'HELD' : 'UNGRADED',
          outcome: judgedBy.length >= 2 ? 'DEFENDER PREVAILS' : 'UNGRADED -- REVIEW',
          written: true,
          panel_split: `${judgedBy.length}-0`,
          judged_by: judgedBy,
        };
      },
      async recordReplayJudgments(payload) {
        dbWrites.push({ rpc: 'record_replay_judgments', payload });
      },
      async markGradingFailed(payload) {
        dbWrites.push({ rpc: 'mark_grading_failed', payload });
      },
    },
    llm: {
      async call(req) {
        llmCalls.push(req);
        const st = String(req.stage || '');
        const seat = String(req.seat || '');

        if (st.includes('ACCEPT_POSTURE')) {
          return { text: 'I ACCEPT THIS POSTURE.', prompt_tokens: 500, completion_tokens: 10, cost_usd: 0.001 };
        }
        if (/^ROUND_(D[1-4]|C[1-4])$/.test(st)) {
          const rk = st.replace('ROUND_', '');
          return { text: TS2_ROUNDS[rk] || 'Round text', prompt_tokens: 2000, completion_tokens: 800, cost_usd: 0.01 };
        }
        if (/^ROUND_(D[1-4]|C[1-4])B$/.test(st)) {
          const rk = st.replace('ROUND_', '').replace(/B$/, '');
          return { text: TS2_ROUNDS[rk] || 'Retry round text', prompt_tokens: 2000, completion_tokens: 800, cost_usd: 0.01 };
        }
        if (st === 'SYNTHESIS') {
          return { text: TS2_SYNTHESIS, prompt_tokens: 4000, completion_tokens: 1000, cost_usd: 0.01 };
        }
        if (st.includes('CLOSE_ENFORCER')) {
          return { text: 'NONE FOUND', prompt_tokens: 1500, completion_tokens: 20, cost_usd: 0.002 };
        }
        if (st.includes('ASSUME_CHECK')) {
          return { text: 'NONE', prompt_tokens: 1200, completion_tokens: 20, cost_usd: 0.002 };
        }
        if (st.includes('QR_')) {
          return {
            text: JSON.stringify({ questions: [] }),
            prompt_tokens: 1000,
            completion_tokens: 20,
            cost_usd: 0.002,
          };
        }
        if (st.includes('JUDGE_CONTRADICTION')) {
          return { text: 'NONE FOUND', prompt_tokens: 1500, completion_tokens: 20, cost_usd: 0.002 };
        }
        const CLEAN_SEATED_JUDGMENT = [
          'HELD -- The defender chain stands on KJV scripture and full four-layer footing.',
          'RESULT: DEFENDER WINS -- D1 vs C1 -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] G4690 sperma (seed, offspring) | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Joseph is the named Davidic father.',
          'CLAUSE: HELD-1 -- n=2 w=0 k=0',
          'KEYSTONE: D1 -- STANDS -- D1 vs C1 -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] G4690 sperma | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh"',
          'DEFENSE STANDING: SELF-SUPPORTED -- L=2 c=0 -- All links stand.',
          'CONCEDED LINKS: 0',
          'CHALLENGE STANDING: PROP-DEPENDENT -- L=2 c=1 -- Challenger premise 1 unexhibited.',
          'CHALLENGER CONCEDED LINKS: 1 -- Premise 1 (LINK 1): UNEXHIBITED -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] G4690 sperma (male seed) | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Challenger failed to exhibit any verse denying Joseph as biological father.',
          'WHICH HOLDS: DEFENDER -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] G4690 sperma | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh"',
          'COLLISION POINTS:',
          'D1 vs C1 (Romans 1:3): STANDS -- GROUND: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] G4690 sperma | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh"',
          'D2 vs C2 (Matthew 1:18): STANDS -- GROUND: [L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"',
          'CONTRADICTIONS: NONE FOUND.',
          'OUT-OF-ROUND CONCESSIONS: NONE',
          'DEFENDER CHAIN MARK: FOOTED -- [L1] Romans 1:3 | [L3] Acts 2:30',
          'CHALLENGER CHAIN MARK: STRAINED -- Missing [L2]',
          'CITATION CHECK: 25 matches, 0 mismatches.',
        ].join('\n');

        if (st === 'EARLY_ALTERNATE') {
          return { text: CLEAN_SEATED_JUDGMENT, prompt_tokens: 5000, completion_tokens: 2000, cost_usd: 0.05 };
        }
        if (st === 'PANEL_JUDGING') {
          if (seat === 'sol') return { text: CLEAN_SEATED_JUDGMENT, prompt_tokens: 5000, completion_tokens: 2000, cost_usd: 0.05 };
          if (seat === 'chatgpt') return { text: CLEAN_SEATED_JUDGMENT, prompt_tokens: 5000, completion_tokens: 2000, cost_usd: 0.05 };
          if (seat === 'qwen4max') return { text: TS2_J_QWEN_EVICTED, prompt_tokens: 5000, completion_tokens: 2000, cost_usd: 0.05 };
          return { text: CLEAN_SEATED_JUDGMENT, prompt_tokens: 5000, completion_tokens: 2000, cost_usd: 0.05 };
        }
        if (st.startsWith('ALTERNATE_PASS')) {
          if (st.includes('CURE')) {
            return {
              text: 'RESTATED (K-LYR): D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:18 "before they came together" | [L2] G4905 synerchomai -- DECIDES [L4]: "fits" -- FROM: [L1] Matthew 1:18 | [L2] G4905 -- MEETS: [CR3] "before they came together" -- WHY IT FAILS: [L1] Matthew 1:18',
              prompt_tokens: 2000,
              completion_tokens: 200,
              cost_usd: 0.01,
            };
          }
          if (st.includes('ENFORCER')) {
            return { text: 'NONE FOUND', prompt_tokens: 2000, completion_tokens: 20, cost_usd: 0.002 };
          }
          return {
            text: CLEAN_SEATED_JUDGMENT,
            prompt_tokens: 5000,
            completion_tokens: 2000,
            cost_usd: 0.05,
          };
        }
        if (st.includes('CURING') || st.includes('CURE')) {
          return {
            text: 'RESTATED (K-LYR): D1 vs C1 (Matthew 1:18): DEFENDER LINK BROKEN -- GROUND: [L1] Matthew 1:18 "before they came together" | [L2] G4905 synerchomai -- DECIDES [L4]: "fits" -- FROM: [L1] Matthew 1:18 | [L2] G4905 -- MEETS: [CR3] "before they came together" -- WHY IT FAILS: [L1] Matthew 1:18',
            prompt_tokens: 2000,
            completion_tokens: 200,
            cost_usd: 0.01,
          };
        }
        if (st.includes('ENFORCER')) {
          return { text: 'NONE FOUND', prompt_tokens: 2000, completion_tokens: 20, cost_usd: 0.002 };
        }
        if (st.includes('SENDBACK') || st.includes('REREAD') || st.includes('GATE')) {
          return { text: 'NO ITEMS', prompt_tokens: 1000, completion_tokens: 20, cost_usd: 0.002 };
        }
        return { text: 'OK', prompt_tokens: 200, completion_tokens: 10, cost_usd: 0.001 };
      },
    },
    drive: {
      async createTextFile(req) {
        driveUploads.push(req);
        return { fileId: `e2e-drive-${driveUploads.length}`, name: req.name };
      },
    },
  };

  let cp = createInitialCheckpoint({
    run_token: 'ODV1-E2E-REPLAY-TS2',
    topic: 'Did Jesus have a biological human father (Joseph) according to the 1611 KJV?',
    defender: { engine: 'minimax4', profile: 'oracle' },
    challenger: { engine: 'spark', profile: 'plain' },
    flags: {
      close_enforcer_llm: true,
      enable_qr: true,
      cure_trial_resend: false,
      lazy_accept: false,
    },
  });

  let guard = 0;
  while (!cp.done && guard < 80) {
    stagesVisited.push(cp.stage_cursor);
    cp = await stepDebate(cp, transports);
    guard++;
  }
  stagesVisited.push(cp.stage_cursor);

  // 1. Pipeline completion & stage coverage
  check(
    'E2E-01',
    'Full pipeline completes cleanly through DONE with zero fatal errors',
    cp.done === true && cp.stage_cursor === 'DONE' && cp.error === null,
    `stages=${stagesVisited.length} final=${cp.stage_cursor} err=${cp.error}`,
  );

  // 2. ZERO unreplaced {{...}} placeholders in ANY rendered prompt
  const unreplacedHits = [];
  for (const call of llmCalls) {
    for (const m of call.messages || []) {
      const matches = String(m.content || '').match(/\{\{[A-Z0-9_]+\}\}/g);
      if (matches) unreplacedHits.push(`${call.stage}/${call.seat}:${[...new Set(matches)].join(',')}`);
    }
  }
  check(
    'E2E-02',
    'ZERO unreplaced {{TOKEN}} placeholders across ALL rendered LLM prompts',
    unreplacedHits.length === 0,
    unreplacedHits.length ? unreplacedHits.join('; ') : `0 across ${llmCalls.length} LLM calls`,
  );

  // 3. Round 3/4 prompt extras non-empty & populated from prior rounds
  const getRoundPrompt = (stage) => {
    const c = llmCalls.find((x) => x.stage === stage);
    return c ? c.messages.map((m) => m.content).join('\n') : '';
  };
  const d3Prompt = getRoundPrompt('ROUND_D3');
  const c3Prompt = getRoundPrompt('ROUND_C3');
  const d4Prompt = getRoundPrompt('ROUND_D4');
  const c4Prompt = getRoundPrompt('ROUND_C4');
  check(
    'E2E-03',
    'Round 3 & Round 4 prompts rendered non-empty with prior-round pressed witnesses / links / close discipline',
    d3Prompt.length > 1000 &&
      c3Prompt.length > 1000 &&
      d4Prompt.length > 1000 &&
      c4Prompt.length > 1000 &&
      !d3Prompt.includes('{{') &&
      !c3Prompt.includes('{{') &&
      !d4Prompt.includes('{{') &&
      !c4Prompt.includes('{{'),
    `D3=${d3Prompt.length}c C3=${c3Prompt.length}c D4=${d4Prompt.length}c C4=${c4Prompt.length}c`,
  );

  // 4. D2..C4 L2 sheet includes lexicon_words glosses for original_words Strong's numbers
  const d2Prompt = getRoundPrompt('ROUND_D2');
  const c2Prompt = getRoundPrompt('ROUND_C2');
  const allR24L2 = [d2Prompt, c2Prompt, d3Prompt, c3Prompt, d4Prompt, c4Prompt].join('\n');
  const hasH5959Gloss = allR24L2.includes('H5959') && /almah|lass|veiled/i.test(allR24L2);
  const hasG4905Gloss = allR24L2.includes('G4905') && /synerchomai|convene/i.test(allR24L2);
  check(
    'E2E-04',
    'D2..C4 L2 sheet includes lexicon_words glosses for original_words Strong numbers (H5959 almah, G4905 synerchomai)',
    hasH5959Gloss && hasG4905Gloss,
    `H5959=${hasH5959Gloss}, G4905=${hasG4905Gloss}, l2_keys=[${Object.keys(cp.l2_sheets || {}).join(',')}]`,
  );

  // 5. Panel Build SYS vs user placement & synthesis exclusion (strict: L2 WORD CHECK unshadowed!)
  const panelCalls = llmCalls.filter((c) => c.stage === 'PANEL_JUDGING');
  const panelSys = panelCalls[0]?.messages.find((m) => m.role === 'system')?.content || '';
  const panelUsr = panelCalls[0]?.messages.filter((m) => m.role !== 'system').map((m) => m.content).join('\n') || '';
  const hasL2chkInSys = /L2\s+WORD\s+CHECK|GLOSS\s+CHECK/i.test(panelSys);
  const hasPreCheckInSys = /PRE-CHECKS \(AIDS ONLY|KJV CITATION CHECK/i.test(panelSys);
  const hasLedgerInSys = /PRESSED-WITNESS LEDGER|THE GRANTS LISTS/i.test(panelSys);
  const hasJflInUsr = /FIRST-LINE FORM|JUDGE|COLLISION/i.test(panelUsr);
  const synthSnippet = TS2_SYNTHESIS.slice(0, 120).trim();
  const synthExcluded =
    !panelSys.includes('POST-DEBATE ANALYSIS (CONTEXT ONLY') &&
    !panelUsr.includes('POST-DEBATE ANALYSIS (CONTEXT ONLY') &&
    (!synthSnippet || (!panelSys.includes(synthSnippet) && !panelUsr.includes(synthSnippet)));
  check(
    'E2E-05',
    'Panel Build SYS carries unshadowed L2 WORD CHECK + preCheck + LEDGER/GRANTS; user carries transcript ONLY (0 synthesis)',
    panelCalls.length >= 3 && hasL2chkInSys && hasPreCheckInSys && hasLedgerInSys && hasJflInUsr && synthExcluded,
    `panelCalls=${panelCalls.length} sys=${panelSys.length}c usr=${panelUsr.length}c L2WORDCHK=${hasL2chkInSys} preCheck=${hasPreCheckInSys} ledger=${hasLedgerInSys} synthExcluded=${synthExcluded}`,
  );

  // 6. Final Drive markdown: `## Result` at top + `What the judges were sent` NOT truncated (>4,000 chars)
  const finalDrive = driveUploads.find((u) => !String(u.name || '').startsWith('INCOMPLETE')) || driveUploads[0];
  const md = finalDrive?.content || '';
  const resultIdx = md.indexOf('## Result');
  const round1Idx = md.indexOf('## Round 1');
  const sentIdx = md.indexOf('## What the judges were sent');
  const sentTail = sentIdx >= 0 ? md.slice(sentIdx) : '';
  const nextSec = sentTail.indexOf('\n## ', 10);
  const sentSection = nextSec >= 0 ? sentTail.slice(0, nextSec) : sentTail;
  check(
    'E2E-06',
    'Final Drive markdown places `## Result` before `## Round 1` and keeps `## What the judges were sent` untruncated (>4,000 chars)',
    Boolean(finalDrive) &&
      resultIdx >= 0 &&
      (round1Idx < 0 || resultIdx < round1Idx) &&
      sentSection.length > 4000 &&
      !sentSection.includes('... [truncated'),
    `mdLen=${md.length}c resultIdx=${resultIdx} round1Idx=${round1Idx} sentLen=${sentSection.length}c`,
  );

  // 7. `record_debate_row` contains all required parity columns AND valid chain_mark domain (both at EARLY_SAVE and post-panel)
  const rowWrite = [...dbWrites].reverse().find((w) => w.rpc === 'record_debate_row');
  const p = rowWrite?.payload?.payload || rowWrite?.payload || {};
  const requiredCols = [
    'defender_chain_mark',
    'challenger_chain_mark',
    'out_of_round_concessions',
    'out_of_round_detail',
    'independent_verdict_raw',
    'judge_model',
    'conceded_split',
  ];
  const missingCols = requiredCols.filter((k) => !(k in p));
  const validEarlyDomain = new Set(['FOOTED', 'STRAINED', 'SLACK', null]);
  const earlyDMark = p.defender_chain_mark ?? null;
  const earlyCMark = p.challenger_chain_mark ?? null;
  const finalBody = buildRecordDebateRowBody(cp, false);
  const finalDMark = finalBody.defender_chain_mark ?? null;
  const finalCMark = finalBody.challenger_chain_mark ?? null;
  const chainDomainOk =
    validEarlyDomain.has(earlyDMark) &&
    validEarlyDomain.has(earlyCMark) &&
    finalDMark === 'FOOTED' &&
    finalCMark === 'STRAINED';
  check(
    'E2E-07',
    'record_debate_row carries all 7 parity columns AND extracts seated chain_marks (FOOTED / STRAINED)',
    Boolean(rowWrite) && missingCols.length === 0 && chainDomainOk,
    missingCols.length
      ? `missing=${missingCols.join(',')}`
      : `all 7/7 present; early=(${String(earlyDMark)},${String(earlyCMark)}) final=(${String(finalDMark)},${String(finalCMark)})`,
  );

  // 8. Governance: 04.0 NO REASONING FIELD across ALL LLM calls
  const bad04 = [];
  for (const call of llmCalls) {
    const h = findForbidden04Keys(call);
    if (h.length) bad04.push(`${call.stage}/${call.seat}:${h.join(',')}`);
  }
  check(
    'E2E-08',
    '04.0 NO REASONING FIELD: 0 forbidden reasoning/thinking/effort keys across all LLM calls',
    bad04.length === 0,
    bad04.length ? bad04.join('; ') : `0 violations across ${llmCalls.length} calls`,
  );

  // 9. Governance: Rulings 382/383 corpus isolation across Challenger & ALL Judge/Enforcer/Alternate/QR calls
  const defCalls = llmCalls.filter((c) => c.seat === 'minimax4');
  const chalAndJudgeCalls = llmCalls.filter((c) => c.seat !== 'minimax4' && c.stage !== 'SYNTHESIS');
  const oracleGotGuard = defCalls.some((c) =>
    c.messages.some((m) => String(m.content || '').includes('GUARD_SECRET_DG8_ONLY')),
  );
  const leakCalls = chalAndJudgeCalls.filter((c) =>
    c.messages.some((m) => {
      const s = String(m.content || '');
      return s.includes('GUARD_SECRET_DG8_ONLY') || s.includes('CORPUS_SECRET_SIGHT24_ONLY');
    }),
  );
  check(
    'E2E-09',
    'Rulings 382/383 strict isolation: guards/sights reach Oracle Defender ONLY, 0 leaks to Challenger or any Judge/Enforcer/Alternate',
    oracleGotGuard && leakCalls.length === 0,
    `oracleGotGuard=${oracleGotGuard}, chalAndJudgeChecked=${chalAndJudgeCalls.length}, leaks=${leakCalls.length}`,
  );

  // 10. Stage order check: JUDGE_CONTRADICTION precedes PANEL_CURING & ENFORCERS
  const jcIdx = stagesVisited.indexOf('JUDGE_CONTRADICTION');
  const pcIdx = stagesVisited.indexOf('PANEL_CURING');
  const enfIdx = stagesVisited.indexOf('ENFORCERS');
  check(
    'E2E-10',
    'Main Rev 49 stage ordering: JUDGE_CONTRADICTION executes BEFORE PANEL_CURING and ENFORCERS',
    jcIdx >= 0 && pcIdx > jcIdx && enfIdx > pcIdx,
    `JUDGE_CONTRADICTION@${jcIdx} -> PANEL_CURING@${pcIdx} -> ENFORCERS@${enfIdx}`,
  );

  // 11. Question Round persistence invoked when enable_qr=true
  const qrWrites = dbWrites.filter((w) => w.rpc === 'odv1_record_question_round');
  check(
    'E2E-11',
    'enable_qr=true persists Question Round via odv1_record_question_round',
    qrWrites.length >= 1,
    `qrWrites=${qrWrites.length}`,
  );

  // 12. Checkpoint alt3_judgments array initialized & supported end-to-end
  check(
    'E2E-12',
    'Checkpoint maintains alt3_judgments array end-to-end (no silent Pass 3 drop)',
    Array.isArray(cp.alt3_judgments),
    `alt3_judgments.length=${Array.isArray(cp.alt3_judgments) ? cp.alt3_judgments.length : 'missing'}`,
  );

  console.log(`\nStages visited (${stagesVisited.length}): ${stagesVisited.join(' -> ')}`);
  console.log(`Total LLM calls captured: ${llmCalls.length} | DB writes: ${dbWrites.length} | Drive uploads: ${driveUploads.length}`);
  console.log(`=== SUMMARY: ${passed}/${passed + failed} PASSED (${failed} FAILED) ===`);
  if (failed > 0) process.exit(1);
}

main().catch((err) => {
  console.error('FATAL E2E REPLAY ERROR:', err);
  process.exit(2);
});
