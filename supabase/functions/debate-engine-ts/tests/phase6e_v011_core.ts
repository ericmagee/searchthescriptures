/**
 * Phase 6e -- v0.11.0 Core Pipeline & Real Run TS2 (`ODV1-mxcfzigv-32uyyl4x`) Replay Suite:
 * - NEW-TS2-1 (P0): ROUND_D3B / ROUND_C3B full-round reissue prompt + LINK preservation guard
 * - NEW-TS2-2 (P0): b7SegClean post-verse exclusions + b7ChkTo multi-witness Gate fix (Qwen 4 Max G1/G2)
 * - NEW-TS2-3 (P0): runAlternatePass full Stage 15 Judge Enforcer + Send-Back + Reread + Gate parity (Neon 1361)
 * - NEW-TS2-4 (P1): K-KJV tightened quote-intro regex dropping all 310 TS2 false positives to 0 + true-positive catch
 * - NEW-TS2-5 (P1): Runtime wiring verification for 2-message [system, user] Enforcer & Reread cache prefix sharing
 * - NEW-TS2-6 (P2): Post-send-back pkgRCD Challenger/Defender premise cards, stale collision cards, FORCED retractions,
 *                   CLAUSE/Line-1 header sync, and count-0 extractCountedPremiseNumsFromLine short-circuit
 *
 * Strictly offline (zero live DB, Vercel, or n8n writes).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import { b7Cure, b7GRefs, b7Scan, b7SegClean } from '../core/cure.ts';
import { gateEvaluateReply, type GateItemSpec } from '../core/gate.ts';
import {
  extractCountedPremiseNumsFromLine,
  runDeterministicCureAudit,
} from '../core/panel_cure_audit.ts';
import {
  extractJudgeEnforcerItems,
  runRereadAndGate,
  syncPostSendBackJudgmentLines,
} from '../core/panel_pipeline.ts';
import { stageAlternatePass1 } from '../orchestrator/stages_panel.ts';
import {
  guardRetryRoundReplacement,
  stageSingleRound,
  stageSingleRoundRetry,
} from '../orchestrator/stages_rounds.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  ModelSeatConfig,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import { buildJudgeEnforcerMessages, buildRereadMessages } from '../prompts/panel_prompts.ts';

let passed = 0;
let failed = 0;

function check(label: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${label}${detail ? ` -- ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${label}${detail ? ` -- ${detail}` : ''}`);
  }
}

const RUN2_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../../inputs/run_ts2',
);

function readRun2(name: string): string {
  return fs.readFileSync(path.join(RUN2_DIR, name), 'utf8');
}

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], apiModel: string): ModelSeatConfig {
  return {
    seat,
    fam,
    api_model: apiModel,
    active: true,
    max_tokens: 16000,
    can_judge: true,
    can_enforce: true,
    can_debate: true,
  };
}

function makeCheckpoint(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  const def = makeSeat('minimax', 'openrouter', 'minimax/minimax-m4');
  const chal = makeSeat('spark', 'meta', 'muse-spark-1.3');
  const j1 = makeSeat('qwen4max', 'qwen', 'qwen/qwen4-max');
  const j2 = makeSeat('sol', 'openai', 'gpt-6.1-sol');
  const j3 = makeSeat('chatgpt', 'openai', 'gpt-6.1-terra');
  const alt1 = makeSeat('neon', 'gemini', 'gemini-4-neon');
  const alt2 = makeSeat('ergo', 'openrouter', 'amazon/ergo-1.0');
  const enf = makeSeat('sol62', 'openai', 'gpt-6.2-sol');
  const enf2 = makeSeat('grok', 'grok', 'grok-4.7');
  const syn = makeSeat('deepseek', 'deepseek', 'deepseek-flash');

  return {
    schema_version: '2026-12-06.phase6.v1',
    run_token: 'ODV1-v011-test-run',
    stage_cursor: 'ROUND_D3',
    completed_stages: [],
    request: {
      topic: 'Was Joseph the biological father of Jesus?',
      defender: { engine: 'minimax', profile: 'oracle' },
      challenger: { engine: 'spark', profile: 'plain' },
    },
    flags: {
      cure_trial_resend: false,
      layb_resend: false,
      assume_enforce: false,
      ply_resend: false,
      close_enforcer_llm: true,
      lazy_accept: false,
      enable_qr: false,
      enableFactualAppeal: false,
      regrade: false,
      regrade_dry: false,
    },
    topic_gate_ok: true,
    model_catalog: [def, chal, j1, j2, j3, alt1, alt2, enf, enf2, syn],
    judge_order: ['qwen4max', 'sol', 'chatgpt'],
    posture_accepted: { qwen4max: true, sol: true, chatgpt: true, neon: true, ergo: true },
    seats: {
      defender: def,
      challenger: chal,
      judges: [j1, j2, j3],
      reserve: null,
      alternates: [alt1, alt2],
      enforcer: enf,
      enforcer2: enf2,
      single_judge: null,
      synthesis: syn,
      panel_expected: ['qwen4max', 'sol', 'chatgpt'],
    },
    arsenal: {
      guards: [],
      conclusions: [],
      tensions: [],
      oracle_side: 'defender',
    },
    arsenal_raw: {
      guards_text: '[DG-8] Private Oracle guard text never exposed to judges.',
      conclusions_text: '#100 Private Oracle conclusion text.',
      tensions_text: '',
      served_labels: ['S-32', '#100', 'DG-8'],
      guards_loaded: 30,
    },
    rounds: {},
    round_records: [],
    verse_sheets: {},
    synthesis: null,
    grounding_summary: null,
    grounding_full: null,
    close_enforcer: null,
    assume_check: null,
    enforcer_state: null,
    panel_prompts: [],
    panel_meta: null,
    qr_result: null,
    panel_judgments: [],
    panel_substitution: null,
    alt1_judgments: [],
    alt2_judgments: [],
    enforcer_log: [],
    sendback_summary: null,
    contradiction_checked: false,
    factual_appeal_results: [],
    score_result: null,
    call_costs: [],
    debate_id: null,
    save_failed: false,
    drive_file_id: null,
    drive_file_name: null,
    salvage_written: false,
    done: false,
    error: null,
    ...overrides,
  };
}

// Verbatim 1611 KJV text for every verse quoted across all 4 Run TS2 judgments
const TS2_KJV_VERSES: Record<string, string> = {
  'genesis 1:11': 'And God said, Let the earth bring forth grass, the herb yielding seed, [and] the fruit tree yielding fruit after his kind, whose seed [is] in itself, upon the earth: and it was so.',
  'genesis 4:1': 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.',
  'genesis 24:16': 'And the damsel [was] very fair to look upon, a virgin, neither had any man known her: and she went down to the well, and filled her pitcher, and came up.',
  'genesis 24:43': 'Behold, I stand by the well of water; and it shall come to pass, that when the virgin cometh forth to draw [water], and I say to her, Give me, I pray thee, a little water of thy pitcher to drink;',
  'genesis 24:67': 'And Isaac brought her into his mother Sarah\'s tent, and took Rebekah, and she became his wife; and he loved her: and Isaac was comforted after his mother\'s death.',
  'genesis 25:21': 'And Isaac intreated the LORD for his wife, because she [was] barren: and the LORD was intreated of him, and Rebekah his wife conceived.',
  'leviticus 19:19': 'Ye shall keep my statutes. Thou shalt not let thy cattle gender with a diverse kind: thou shalt not sow thy field with mingled seed: neither shall a garment mingled of linen and woollen come upon thee.',
  'numbers 1:18': 'And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls.',
  'ruth 4:13': 'So Boaz took Ruth, and she was his wife: and when he went in unto her, the LORD gave her conception, and she bare a son.',
  '2 samuel 7:12': 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.',
  '1 chronicles 28:6': 'And he said unto me, Solomon thy son, he shall build my house and my courts: for I have chosen him [to be] my son, and I will be his father.',
  'job 14:1': 'Man [that is] born of a woman [is] of few days, and full of trouble.',
  'isaiah 7:14': 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.',
  'isaiah 7:16': 'For before the child shall know to refuse the evil, and choose the good, the land that thou abhorrest shall be forsaken of both her kings.',
  'isaiah 8:3': 'And I went unto the prophetess; and she conceived, and bare a son. Then said the LORD to me, Call his name Maher-shalal-hash-baz.',
  'matthew 1:16': 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.',
  'matthew 1:18': 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  'matthew 1:20': 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]',
  'matthew 1:21': 'And she shall bring forth a son, and thou shalt call his name JESUS: for he shall save his people from their sins.',
  'matthew 1:22': 'Now all this was done, that it might be fulfilled which was spoken of the Lord by the prophet, saying,',
  'matthew 1:23': 'Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us.',
  'matthew 1:24': 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:',
  'matthew 1:25': 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
  'matthew 11:11': 'Verily I say unto you, Among them that are born of women there hath not risen a greater than John the Baptist: notwithstanding he that is least in the kingdom of heaven is greater than he.',
  'luke 1:13': 'But the angel said unto him, Fear not, Zacharias: for thy prayer is heard; and thy wife Elisabeth shall bear thee a son, and thou shalt call his name John.',
  'luke 1:15': 'For he shall be great in the sight of the Lord, and shall drink neither wine nor strong drink; and he shall be filled with the Holy Ghost, even from his mother\'s womb.',
  'luke 1:27': 'To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary.',
  'luke 1:34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  'luke 1:35': 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.',
  'luke 1:36': 'And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren.',
  'luke 2:4': 'And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)',
  'luke 2:27': 'And he came by the Spirit into the temple: and when the parents brought in the child Jesus, to do for him after the custom of the law,',
  'luke 2:33': 'And Joseph and his mother marvelled at those things which were spoken of him.',
  'luke 2:48': 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.',
  'luke 3:23': 'And Jesus himself began to be about thirty years of age, being (as was supposed) the son of Joseph, which was [the son] of Heli,',
  'john 1:14': 'And the Word was made flesh, and dwelt among us, (and we beheld his glory, the glory as of the only begotten of the Father,) full of grace and truth.',
  'john 3:6': 'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.',
  'john 6:42': 'And they said, Is not this Jesus, the son of Joseph, whose father and mother we know? how is it then that he saith, I came down from heaven?',
  'acts 1:8': 'But ye shall receive power, after that the Holy Ghost is come upon you: and ye shall be witnesses unto me both in Jerusalem, and in all Judaea, and in Samaria, and unto the uttermost part of the earth.',
  'acts 2:30': 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
  'acts 11:12': 'And the Spirit bade me go with them, nothing doubting. Moreover these six brethren accompanied me, and we entered into the man\'s house:',
  'acts 21:22': 'What is it therefore? the multitude must needs come together: for they will hear that thou art come.',
  'romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'romans 9:10': 'And not only [this]; but when Rebecca also had conceived by one, [even] by our father Isaac;',
  '1 corinthians 7:4': 'The wife hath not power of her own body, but the husband: and likewise also the husband hath not power of his own body, but the wife.',
  '1 corinthians 7:5': 'Defraud ye not one the other, except [it be] with consent for a time, that ye may give yourselves to fasting and prayer; and come together again, that Satan tempt you not for your incontinency.',
  '1 corinthians 11:34': 'And if any man hunger, let him eat at home; that ye come not together unto condemnation. And the rest will I set in order when I come.',
  '1 corinthians 15:39': 'All flesh [is] not the same flesh: but [there is] one [kind of] flesh of men, another flesh of beasts, another of fishes, [and] another of birds.',
  'galatians 4:4': 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,',
  'hebrews 2:14': 'Forasmuch then as the children are partakers of flesh and blood, he also himself likewise took part of the same; that through death he might destroy him that had the power of death, that is, the devil;',
  'hebrews 2:16': 'For verily he took not on [him the nature of] angels; but he took on [him] the seed of Abraham.',
  'hebrews 2:17': 'Wherefore in all things it behoved him to be made like unto [his] brethren, that he might be a merciful and faithful high priest in things [pertaining] to God, to make reconciliation for the sins of the people.',
  'hebrews 7:14': 'For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
};

async function main(): Promise<void> {
  console.log(`=== Phase 6e: v${SERVICE_VERSION} Core Fixes & Real Run TS2 Replay Suite ===`);

  // P6e-0: Version & handler count
  check(
    'P6e-0: SERVICE_VERSION >= 0.11.0 (0.14.0) with 20 handlers',
    /^0\.(?:1[1-9]|[2-9]\d+)\.\d+$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
    `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
  );

  const ts2Rounds = {
    CR1: readRun2('cr1_defender.txt'),
    DR1: readRun2('dr1_challenger.txt'),
    CR2: readRun2('cr2_defender.txt'),
    DR2: readRun2('dr2_challenger.txt'),
    CR3: readRun2('cr3_defender.txt'),
    DR3: readRun2('dr3_challenger.txt'),
    CR4: readRun2('cr4_defender.txt'),
    DR4: readRun2('dr4_challenger.txt'),
  };
  const sol1359 = readRun2('judgment_1359_sol.txt');
  const terra1360 = readRun2('judgment_1360_chatgpt.txt');
  const neon1361 = readRun2('judgment_1361_neon.txt');
  const qwenEvicted = readRun2('judgment_evicted_qwen4max.txt');
  const panelCp = JSON.parse(readRun2('checkpoint_panel_judgments.json')) as Array<
    JudgeSeatOutcome & {
      gate_items?: GateItemSpec[];
      conversation_messages?: Array<{ role: string; content: string }>;
    }
  >;

  // =========================================================================
  // P6e-1: NEW-TS2-1 (ROUND_D3B / ROUND_C3B Full-Round Reissue & LINK Guard)
  // =========================================================================
  {
    const firstDraftWith6Links = [
      'LINK 1: [L1] 2 Samuel 7:12 "which shall proceed out of thy bowels" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh".',
      'ANSWER: Romans 1:3 -- The verse does not name a separate maternal house.',
      'LINK 2: [L1] Matthew 1:16 "And Jacob begat Joseph the husband of Mary" | [L3] Luke 2:4 "because he was of the house and lineage of David".',
      'LINK 3: [L1] Matthew 1:24 "took unto him his wife" | [L3] Genesis 4:1 "And Adam knew Eve his wife; and she conceived".',
      'LINK 4: [L1] Matthew 1:20 "Joseph, thou son of David" | [L3] Acts 1:8 "ye shall receive power, after that the Holy Ghost is come upon you".',
      'LINK 5: [L1] Hebrews 2:17 "made like unto his brethren" | [L3] 1 Corinthians 15:39 "one kind of flesh of men".',
      'LINK 6: [L1] Luke 2:48 "thy father and I have sought thee sorrowing" | [L3] John 6:42 "the son of Joseph, whose father and mother we know".',
      '',
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '1. Draft challenger premise 1.',
    ].join('\n');

    // Replay real Run TS2 cr3_defender.txt (0 LINK blocks, 73 lines CHALLENGER'S UNSUPPORTED-L4 PREMISES)
    const guarded = guardRetryRoundReplacement('D3', firstDraftWith6Links, ts2Rounds.CR3);
    const hasAll6 = [1, 2, 3, 4, 5, 6].every(n => new RegExp(`^LINK ${n}:`, 'm').test(guarded.text));
    check(
      'P6e-1a (NEW-TS2-1 real Run TS2 CR3 wipe): guardRetryRoundReplacement merges preserved LINK 1..6 with retry CHALLENGER premises',
      guarded.preserved === true &&
        guarded.first_links === 6 &&
        guarded.retry_links === 0 &&
        hasAll6 &&
        /CHALLENGER'S UNSUPPORTED-L4 PREMISES/.test(guarded.text) &&
        /Numbers 1:18/.test(guarded.text),
      `preserved=${guarded.preserved} first=${guarded.first_links} retry=${guarded.retry_links}`,
    );

    // End-to-end stageSingleRound('D3') -> stageSingleRoundRetry('D3')
    let callIdx = 0;
    const cpD3 = makeCheckpoint({
      stage_cursor: 'ROUND_D3',
      rounds: { CR1: ts2Rounds.CR1, DR1: ts2Rounds.DR1, CR2: ts2Rounds.CR2, DR2: ts2Rounds.DR2 },
    });
    const d3Transports: OrchestratorTransports = {
      db: {
        readVersesForTopic: async () => [],
        readVersesByRefs: async () => [],
        readOriginalWords: async () => [],
        readLexiconWords: async () => [],
      } as unknown as OrchestratorTransports['db'],
      llm: {
        async call(): Promise<LlmCallResponse> {
          callIdx++;
          return {
            text: callIdx === 1 ? firstDraftWith6Links : ts2Rounds.CR3,
            prompt_tokens: 1000,
            completion_tokens: 500,
          };
        },
      },
    };
    const queued = await stageSingleRound(cpD3, d3Transports, 'D3');
    const retryPromptText = queued.pending_round_retry?.retry_user_msg.content || '';
    const afterRetry = await stageSingleRoundRetry(queued, d3Transports, 'D3');
    const finalCr3 = afterRetry.rounds.CR3 || '';
    check(
      'P6e-1b (NEW-TS2-1 E2E ROUND_D3 -> ROUND_D3B): retry prompt demands full reissue, guard preserves LINK 1..6, and BAR.strike runs cleanly',
      queued.stage_cursor === 'ROUND_D3B' &&
        /REISSUE THE COMPLETE ROUND IN FULL/i.test(retryPromptText) &&
        /LINK 1\.\.N/i.test(retryPromptText) &&
        /CHALLENGER'S UNSUPPORTED-L4 PREMISES/i.test(retryPromptText) &&
        [1, 2, 3, 4, 5, 6].every(n => new RegExp(`^LINK ${n}:`, 'm').test(finalCr3)) &&
        /\[VOID \(pkgBAR\)/.test(finalCr3) &&
        afterRetry.stage_cursor === 'ROUND_C3',
      `cursor=${afterRetry.stage_cursor} cr3Len=${finalCr3.length}`,
    );

    // Symmetric C3 guard + Known-Good full reissue control
    const c3Drop = guardRetryRoundReplacement('C3', firstDraftWith6Links, 'No links here, only summary.');
    const d3FullGood = guardRetryRoundReplacement('D3', firstDraftWith6Links, firstDraftWith6Links + '\nExtra detail.');
    check(
      'P6e-1c (NEW-TS2-1 controls): C3 link-drop preserves first draft; clean full D3 reissue is accepted unpreserved',
      c3Drop.preserved === true &&
        c3Drop.text === firstDraftWith6Links &&
        d3FullGood.preserved === false &&
        d3FullGood.text.includes('Extra detail.'),
      `c3Preserved=${c3Drop.preserved} d3GoodPreserved=${d3FullGood.preserved}`,
    );
  }

  // =========================================================================
  // P6e-2: NEW-TS2-2 (b7SegClean Post-Verse Exclusions + Multi-Witness b7ChkTo)
  // =========================================================================
  {
    const g1Seg =
      'Premise 4 (LINK 4, C4): UNEXHIBITED (John 3:6, John 3:4, Luke 1:15, Luke 1:13, Matthew 17:5 and 1 Chronicles 28:6 quoted and passed over by "so origin is tied to Spirit with naming following it"; Acts 1:8 answered, not counted).';
    const g1AltSeg =
      'Premise 4 (LINK 4, C4): UNEXHIBITED (John 3:6, John 3:4, Luke 1:15, Luke 1:13, Matthew 17:5 and 1 Chronicles 28:6 are quoted and passed over; Acts 1:8 is answered and is no part of this count).';
    const g2Seg =
      'Premise 5 (LINK 5, C5): UNEXHIBITED (Luke 2:48 "behold, thy father and I have sought thee sorrowing", Isaiah 7:16 "For before the child shall know to refuse the evil, and choose the good" and Isaiah 8:3 "And I went unto the prophetess; and she conceived, and bare a son" quoted and passed over by "so sonship is supposed and marital alongside virgin with child"; Luke 2:27 and Luke 2:33 answered, not counted).';

    const g1Refs = b7GRefs(g1Seg);
    const g1AltRefs = b7GRefs(g1AltSeg);
    const g2Refs = b7GRefs(g2Seg);
    check(
      'P6e-2a (NEW-TS2-2 b7SegClean real Qwen 4 Max strings): strips post-verse exclusions on Acts 1:8 and Luke 2:27/2:33 while keeping remaining witnesses',
      !g1Refs.has('acts 1:8') &&
        g1Refs.size === 6 &&
        !g1AltRefs.has('acts 1:8') &&
        g1AltRefs.size === 6 &&
        !g2Refs.has('luke 2:27') &&
        !g2Refs.has('luke 2:33') &&
        g2Refs.has('isaiah 7:16') &&
        g2Refs.has('isaiah 8:3') &&
        b7SegClean(g1Seg).includes('John 3:6'),
      `g1=${g1Refs.size} g1Alt=${g1AltRefs.size} g2=[${[...g2Refs].join(',')}]`,
    );

    // Full real Run TS2 Qwen 4 Max Gate replay (verbatim gate_items G1..G4 + verbatim Gate reply!)
    const qwenCp = panelCp.find(x => x.seat === 'qwen4max');
    const qwenMsgs = qwenCp?.conversation_messages || [];
    const realGateReply = qwenMsgs[qwenMsgs.length - 1]?.content || '';
    const realGateItems = qwenCp?.gate_items || [];
    // Reconstruct pre-gate T1 by restoring G1/G3/G4 flagged lines before evaluating real Gate reply
    const preGateLine22 = realGateItems[0]?.lines?.[0] || '';
    const preGateDefStand = realGateItems[2]?.lines?.[0] || '';
    const preGateChalStand = realGateItems[3]?.lines?.[0] || '';
    const qwenT1 = qwenEvicted
      .replace(/^CHALLENGER CONCEDED LINKS:.*$/m, preGateLine22)
      .replace(/^DEFENSE STANDING:.*$/m, preGateDefStand)
      .replace(/^CHALLENGE STANDING:.*$/m, preGateChalStand);
    const p6eWhy =
      ' [L1] Isaiah 28:10 "precept must be upon precept" | [L2] tsav (H6673) | [L3] Malachi 3:6 "For I am the LORD, I change not" | [L4] "precept upon precept" (H6673) and "I change not" preserve the standing.';
    const p6eKjv = new Map<string, string>([
      ['isaiah 28:10', 'For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:'],
      ['malachi 3:6', 'For I am the LORD, I change not; therefore ye sons of Jacob are not consumed.'],
    ]);
    const realGateReplyGrounded = realGateReply
      .split('\n')
      .map(ln => (/^GATE:\s*G\d+\s*\|\|\s*CHANGE TO:/i.test(ln) ? `${ln}${p6eWhy}` : ln))
      .join('\n');
    const gateEval = gateEvaluateReply(qwenT1, realGateItems, realGateReplyGrounded, ts2Rounds, [], p6eKjv);
    const all4Cured =
      gateEval.res.length === 4 && gateEval.res.every(r => r.cured === true);
    const b7AfterGate = b7Scan(gateEval.T1, ts2Rounds);
    check(
      'P6e-2b (NEW-TS2-2 real Qwen 4 Max Gate replay #72591/#72592): ALL 4/4 Gate items (G1, G2, G3, G4) evaluate CURED -> zero false eviction',
      all4Cured && b7AfterGate.length === 0,
      gateEval.res.map(r => `${r.gid}=${r.cured ? 'CURED' : 'UNCURED'}`).join(' ') +
        ` postB7=${b7AfterGate.length}`,
    );

    // Known-bad controls (§27)
    const badStillCites = b7Cure(
      { gid: 'G1', b7: { side: 'CHALLENGER', n: 4, refs: ['acts 1:8'], verses: 'Acts 1:8', round: 'DR' } },
      {
        ans: 'CHANGE',
        to: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED (Acts 1:8 and John 3:6 passed over).',
        why: 'kept Acts 1:8',
      },
    );
    const badSingleWitnessDropRef = b7Cure(
      { gid: 'G1', b7: { side: 'CHALLENGER', n: 4, refs: ['acts 1:8'], verses: 'Acts 1:8', round: 'DR' } },
      {
        ans: 'CHANGE',
        to: 'CHALLENGER CONCEDED LINKS: 1 -- Premise 4: UNEXHIBITED (no footing offered).',
        why: 'dropped verse name only',
      },
    );
    check(
      'P6e-2c (NEW-TS2-2 known-bad controls §27): un-excluded MEETS ref and zero-remaining-witness evasion BOTH stay UNCURED',
      badStillCites.status === 'UNCURED' && badSingleWitnessDropRef.status === 'UNCURED',
      `stillCites=${badStillCites.status} dropOnly=${badSingleWitnessDropRef.status}`,
    );
  }

  // =========================================================================
  // P6e-3: NEW-TS2-3 (runAlternatePass Full Judge Enforcer + Send-Back + Gate Parity)
  // =========================================================================
  {
    const neonItems = extractJudgeEnforcerItems([
      {
        seat: 'neon',
        pool_seat: 'neon',
        fam: 'gemini',
        api_model: 'gemini-4-neon',
        role: 'alternate',
        raw_text: neon1361,
        framework_verdict: 'HELD',
        defense_standing: 'SELF-SUPPORTED',
        challenge_standing: 'COLLAPSED',
        conceded_links: 0,
        challenger_conceded_links: 6,
        drv_items: [],
        drv_uncured: 0,
        cure_skipped_trial_only: false,
        cure_llm_called: false,
        fum_called: false,
        removed: false,
      },
    ]);
    check(
      'P6e-3a (NEW-TS2-3 + Wave AQ per-premise E-PREM on real Neon 1361): extracts exact 85 Judge Enforcer items (62 E-ANS, 8 E-COL, 12 per-premise E-PREM, 1 E-HOLD, 1 E-KEY, 1 E-RES)',
      neonItems.length === 85 &&
        neonItems.filter(x => x.rule === 'E-ANS').length === 62 &&
        neonItems.filter(x => x.rule === 'E-COL').length === 8 &&
        neonItems.filter(x => x.rule === 'E-PREM').length === 12 &&
        neonItems.filter(x => x.rule === 'E-HOLD').length === 1 &&
        neonItems.filter(x => x.rule === 'E-KEY').length === 1 &&
        neonItems.filter(x => x.rule === 'E-RES').length === 1,
      `total=${neonItems.length}`,
    );

    // Case A: Alternate receives 1 E-RES DISAGREE -> Send-Back -> Reread DISAGREE -> uncured Gate -> removed & routes to ALTERNATE_PASS_2
    // Wave AJ (`W-AJ-4a`): pre-Wave-AJ Run TS2 Neon 1361 had 11 >130c `[L4]` spans; tighten them to <=120c for
    // the Stage 15 Enforcer -> Send-Back -> Reread -> Gate E2E replay so Cure does not rewrite `RESULT:` before Enforcer.
    const tightenL4Str = (s: string) =>
      s
        .replace(
          /(\[L4\]\s*:\s*")([^"\n]+)(")/g,
          (_m, pfx: string, body: string, sfx: string) =>
            body.length <= 120 ? `${pfx}${body}${sfx}` : `${pfx}${body.slice(0, 115).replace(/\s+\S*$/, '')}.${sfx}`,
        )
        .replace(
          /(\[L4\]\s*:\s*|\[L4\]\s+)([^"\n]+)/g,
          (_m, pfx: string, body: string) => {
            const tailIdx = body.search(/\s*--\s*(?:FROM|MEETS|WHY\s+IT\s+FAILS|POINT|GROUND)\s*:/i);
            const core = tailIdx >= 0 ? body.slice(0, tailIdx) : body;
            const tail = tailIdx >= 0 ? body.slice(tailIdx) : '';
            if (core.length <= 120) return `${pfx}${body}`;
            return `${pfx}${core.slice(0, 115).replace(/\s+\S*$/, '')}.${tail}`;
          },
        );
    const neon1361Tight = (() => {
      try {
        const j = JSON.parse(neon1361) as { reasoning?: string };
        if (typeof j.reasoning === 'string') return JSON.stringify({ ...j, reasoning: tightenL4Str(j.reasoning) });
      } catch { /* plain text */ }
      return tightenL4Str(neon1361);
    })();
    const capturedReqs: LlmCallRequest[] = [];
    const resItem = neonItems.find(x => x.rule === 'E-RES')!;
    const cpAltBad = makeCheckpoint({
      stage_cursor: 'ALTERNATE_PASS_1',
      rounds: ts2Rounds,
      panel_judgments: [
        {
          seat: 'qwen4max',
          pool_seat: 'qwen4max',
          fam: 'qwen',
          api_model: 'qwen/qwen4-max',
          role: 'panel',
          raw_text: qwenEvicted,
          framework_verdict: 'BROKEN',
          defense_standing: 'SELF-SUPPORTED',
          challenge_standing: 'COLLAPSED',
          conceded_links: 0,
          challenger_conceded_links: 5,
          drv_items: [],
          drv_uncured: 2,
          cure_skipped_trial_only: false,
          cure_llm_called: false,
          fum_called: false,
          removed: true,
          removed_reason: 'gate uncured',
        },
        {
          seat: 'sol',
          pool_seat: 'sol',
          fam: 'openai',
          api_model: 'gpt-6.1-sol',
          role: 'panel',
          raw_text: sol1359,
          framework_verdict: 'BROKEN',
          defense_standing: 'PROP-DEPENDENT',
          challenge_standing: 'COLLAPSED',
          conceded_links: 2,
          challenger_conceded_links: 5,
          drv_items: [],
          drv_uncured: 0,
          cure_skipped_trial_only: false,
          cure_llm_called: false,
          fum_called: false,
          removed: false,
        },
        {
          seat: 'chatgpt',
          pool_seat: 'chatgpt',
          fam: 'openai',
          api_model: 'gpt-6.1-terra',
          role: 'panel',
          raw_text: terra1360,
          framework_verdict: 'BROKEN',
          defense_standing: 'COLLAPSED',
          challenge_standing: 'COLLAPSED',
          conceded_links: 6,
          challenger_conceded_links: 4,
          drv_items: [],
          drv_uncured: 0,
          cure_skipped_trial_only: false,
          cure_llm_called: false,
          fum_called: false,
          removed: false,
        },
      ],
    });
    cpAltBad.flags.reread_enabled = true;
    cpAltBad.verse_sheets = {
      D1: [
        { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
        { book: 'Luke', chapter: 2, verse: 48, text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.' },
        { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
      ],
    };
    const altTransportsBad: OrchestratorTransports = {
      db: {} as OrchestratorTransports['db'],
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          capturedReqs.push(req);
          if (req.stage === 'ALTERNATE_PASS_1') {
            return { text: neon1361Tight, prompt_tokens: 50000, completion_tokens: 15000 };
          }
          if (req.stage.includes('_OVERSIGHT')) {
            const promptTxt = String(req.messages[req.messages.length - 1]?.content || '');
            const ids = [...promptTxt.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(\S+)/gm)].map(m => m[1]);
            const ovLines = ids.map(
              id =>
                `OVERSIGHT: ${id} -- APPROVE -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Luke 2:48 "thy father and I have sought thee" | [L4] Primary override rests on the quoted verses.`,
            );
            return { text: ovLines.join('\n'), prompt_tokens: 60000, completion_tokens: 120 };
          }
          if (req.stage === 'ALTERNATE_PASS_1_ENFORCER') {
            const lines = neonItems.map(it =>
              it.id === resItem.id
                ? `ENFORCER: ${it.id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Luke 2:48 "thy father and I have sought thee" | [L4] "seed of David" and "thy father and I" place both claims in textual tension.`
                : `ENFORCER: ${it.id} -- AGREE -- Matches the quoted round text.`,
            );
            return { text: lines.join('\n'), prompt_tokens: 68000, cached_tokens: 66000, completion_tokens: 1200 };
          }
          if (req.stage === 'ALTERNATE_PASS_1_SENDBACK') {
            return {
              text: 'SENDBACK: S1 || CHANGE TO: RESULT: DEFENDER WINS -- Restated after send-back -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Luke 2:48 "thy father and I have sought thee" | [L4] "seed of David" and "thy father and I" uphold the restated defender chain. || Quoted deciding words stand.',
              prompt_tokens: 60000,
              completion_tokens: 200,
            };
          }
          if (req.stage === 'ALTERNATE_PASS_1_REREAD') {
            return {
              text: `ENFORCER: ${resItem.id} -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Matthew 1:18 "before they came together" | [L3] Romans 1:3 "made of the seed of David according to the flesh" | [L4] Separating "seed of David" from "before they came together" breaks the claim.`,
              prompt_tokens: 68000,
              cached_tokens: 66000,
              completion_tokens: 150,
            };
          }
          if (req.stage === 'ALTERNATE_PASS_1_GATE') {
            // Bare KEEP on non-KEEPable E-REREAD gate item fails Rule 2243 -> uncured!
            return {
              text: 'GATE: G1 || KEEP || Keeping line unchanged.',
              prompt_tokens: 61000,
              completion_tokens: 100,
            };
          }
          return { text: 'OK', prompt_tokens: 10, completion_tokens: 10 };
        },
      },
    };

    const altBadOut = await stageAlternatePass1(cpAltBad, altTransportsBad);
    const enfReq = capturedReqs.find(r => r.stage === 'ALTERNATE_PASS_1_ENFORCER');
    const rrReq = capturedReqs.find(r => r.stage === 'ALTERNATE_PASS_1_REREAD');
    const expectedPrefix = buildJudgeEnforcerMessages(ts2Rounds, 'x')[0].content;
    const altEnfRows = altBadOut.enforcer_log.filter(
      r =>
        r.seat === 'neon' &&
        r.seat_role === 'alternate' &&
        r.kind === 'enforcer_check' &&
        !String(r.item || '').startsWith('CURE|') &&
        !String(r.item || '').startsWith('CODE_SB|') &&
        r.rule !== 'E-ERGO-OVERSIGHT' &&
        r.rule !== 'E-ENF-FORMAT-RETRY',
    );
    const altHasDgLeak = capturedReqs.some(r =>
      r.messages.some(m => /\bDG-8\b|Private Oracle guard text/i.test(m.content)),
    );
    const altHasReasoningField = capturedReqs.some(
      r => 'reasoning' in (r as unknown as Record<string, unknown>) || 'reasoning_effort' in (r as unknown as Record<string, unknown>),
    );
    check(
      'P6e-3b (NEW-TS2-3 + NEW-TS2-5 + §27): ALTERNATE_PASS_1 runs 85-item Enforcer -> Send-Back -> Reread -> Gate with 2-msg cached prefix & removes uncured alt',
      Boolean(enfReq) &&
        Boolean(rrReq) &&
        enfReq!.messages.length === 2 &&
        rrReq!.messages.length === 2 &&
        enfReq!.messages[0].content === expectedPrefix &&
        rrReq!.messages[0].content === expectedPrefix &&
        enfReq!.cache_key === `${cpAltBad.run_token}:judge_enforcer:sol62` &&
        rrReq!.cache_key === `${cpAltBad.run_token}:judge_enforcer:sol62` &&
        altEnfRows.length === 85 &&
        altBadOut.alt1_judgments[0]?.removed === true &&
        altBadOut.stage_cursor === 'ALTERNATE_PASS_2' &&
        !altHasDgLeak &&
        !altHasReasoningField,
      `stages=[${capturedReqs.map(r => r.stage).join(',')}] enfRows=${altEnfRows.length} removed=${altBadOut.alt1_judgments[0]?.removed} next=${altBadOut.stage_cursor}`,
    );

    // Case B: Known-good alternate control (0 DISAGREEs -> seated cleanly, 0 send-back calls)
    const goodStages: string[] = [];
    const altTransportsGood: OrchestratorTransports = {
      db: {} as OrchestratorTransports['db'],
      llm: {
        async call(req: LlmCallRequest): Promise<LlmCallResponse> {
          goodStages.push(req.stage);
          if (req.stage === 'ALTERNATE_PASS_1') {
            return { text: neon1361Tight, prompt_tokens: 50000, completion_tokens: 15000 };
          }
          if (req.stage.includes('_OVERSIGHT')) {
            const promptTxt = String(req.messages[req.messages.length - 1]?.content || '');
            const ids = [...promptTxt.matchAll(/REPLY LINE DUE FOR THIS ITEM:\s*(\S+)/gm)].map(m => m[1]);
            const ovLines = ids.map(
              id =>
                `OVERSIGHT: ${id} -- APPROVE -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Luke 2:48 "thy father and I have sought thee" | [L4] Primary override rests on the quoted verses.`,
            );
            return { text: ovLines.join('\n'), prompt_tokens: 60000, completion_tokens: 120 };
          }
          if (req.stage === 'ALTERNATE_PASS_1_ENFORCER') {
            return {
              text: neonItems.map(it => `ENFORCER: ${it.id} -- AGREE -- Matches round record.`).join('\n'),
              prompt_tokens: 68000,
              cached_tokens: 66000,
              completion_tokens: 1000,
            };
          }
          return { text: 'OK', prompt_tokens: 10, completion_tokens: 10 };
        },
      },
    };
    const altGoodOut = await stageAlternatePass1(cpAltBad, altTransportsGood);
    const altGoodRows = altGoodOut.enforcer_log.filter(
      r =>
        r.seat === 'neon' &&
        r.seat_role === 'alternate' &&
        r.kind === 'enforcer_check' &&
        !String(r.item || '').startsWith('CURE|') &&
        !String(r.item || '').startsWith('CODE_SB|') &&
        r.rule !== 'E-ERGO-OVERSIGHT' &&
        r.rule !== 'E-ENF-FORMAT-RETRY',
    );
    check(
      'P6e-3c (NEW-TS2-3 known-good control): 0 DISAGREEs -> 85 alternate enforcer_check rows, 0 send-back calls, neon seated cleanly',
      altGoodRows.length === 85 &&
        !goodStages.includes('ALTERNATE_PASS_1_SENDBACK') &&
        altGoodOut.alt1_judgments[0]?.removed === false &&
        altGoodOut.stage_cursor === 'SCORE_PANEL',
      `stages=[${goodStages.join(',')}] rows=${altGoodRows.length} removed=${altGoodOut.alt1_judgments[0]?.removed}`,
    );
  }

  // =========================================================================
  // P6e-4: NEW-TS2-4 (K-KJV Regex 310 -> 0 False Positives + True-Positive Catch)
  // =========================================================================
  {
    const kjvMap = new Map<string, string>(Object.entries(TS2_KJV_VERSES));
    const solKjv = runDeterministicCureAudit(sol1359, { rounds: ts2Rounds, kjvMap }).items.filter(x => x.rule === 'K-KJV');
    const terraKjv = runDeterministicCureAudit(terra1360, { rounds: ts2Rounds, kjvMap }).items.filter(x => x.rule === 'K-KJV');
    const neonKjv = runDeterministicCureAudit(neon1361, { rounds: ts2Rounds, kjvMap }).items.filter(x => x.rule === 'K-KJV');
    const qwenKjv = runDeterministicCureAudit(qwenEvicted, { rounds: ts2Rounds, kjvMap }).items.filter(x => x.rule === 'K-KJV');
    check(
      'P6e-4a (NEW-TS2-4 ALL 4 real Run TS2 judgments): K-KJV false positives drop from 310 (78/69/73/90) to 0/0/0/0',
      solKjv.length === 0 && terraKjv.length === 0 && neonKjv.length === 0 && qwenKjv.length === 0,
      `sol=${solKjv.length} terra=${terraKjv.length} neon=${neonKjv.length} qwen=${qwenKjv.length}`,
    );

    // Explicit trap-line control covering all 6 #1808 false-positive taxonomy classes (incl. id=72117 closing-quote trap)
    const trapLines = [
      'ANSWER CHECK: Romans 1:3 -- [CR4] -- MEANS: "Seed of David according to flesh is stated without naming a begetting man in the row." -- MEETS',
      'P1: D1 vs C6 -- ([L1] Galatians 4:4; [L3] Romans 1:3) -- AT ISSUE: "Whether the promise\'s own seed words are overturned by the woman row."',
      'ANSWER CHECK: Romans 1:3 -- MEETS -- "which shall proceed out of thy bowels" (2 Samuel 7:12) with "of the fruit of his loins, according to the flesh" (Acts 2:30).',
      'GROUND: [L1] Matthew 1:18 "before they came together" | [L3] Luke 1:34 | [L3] Matthew 1:25 -- MEETS: [CR4] "the husband knowing his wife is the stated means of conception"',
      'the title is given in Luke 1:32, before Mary asks "How shall this be" in Luke 1:34." -- FAILS: "connects back to v.32, not forward"',
    ].join('\n');
    const trapAudit = runDeterministicCureAudit(trapLines, { kjvMap }).items.filter(x => x.rule === 'K-KJV');
    check(
      'P6e-4b (NEW-TS2-4 #1808 trap lines incl. id=72117 closing-quote trap): 0 false K-KJV rows fired',
      trapAudit.length === 0,
      `traps=${trapAudit.length}`,
    );

    // Known-bad true-positive control (§27): genuine KJV misquotes MUST still fire K-KJV
    const misquoteSample = [
      'GROUND: [L1] Matthew 1:18 "before they were married, she was found pregnant by the Spirit"',
      'GROUND: [L3] Isaiah 7:14: "a young woman shall conceive and bear a child"',
    ].join('\n');
    const misquoteAudit = runDeterministicCureAudit(misquoteSample, { kjvMap }).items.filter(x => x.rule === 'K-KJV');
    check(
      'P6e-4c (NEW-TS2-4 known-bad true-positive control §27): genuine KJV misquotes still fire K-KJV (2/2)',
      misquoteAudit.length === 2,
      `caught=${misquoteAudit.map(x => x.link).join(', ')}`,
    );
  }

  // =========================================================================
  // P6e-5: NEW-TS2-6 (Post-Send-Back pkgRCD, Header/CLAUSE Sync, Count-0 Short-Circuit)
  // =========================================================================
  {
    // Count-0 trap on verbatim Qwen 4 Max L20
    const qwenL20 = qwenEvicted.split('\n')[19] || '';
    const counted0 = extractCountedPremiseNumsFromLine(qwenL20);
    const terraL19 = terra1360.split('\n')[18] || '';
    const countedTerraChal = extractCountedPremiseNumsFromLine(terraL19);
    check(
      'P6e-5a (NEW-TS2-6 extractCountedPremiseNumsFromLine): Qwen L20 count-0 short-circuits to [] & Terra L19 extracts [2,4,5,6]',
      counted0.length === 0 &&
        countedTerraChal.join(',') === '2,4,5,6',
      `qwenL20=[${counted0.join(',')}] terraL19=[${countedTerraChal.join(',')}]`,
    );

    // Real Run TS2 GPT-6.1 Terra 1360 stale Challenger premise 1 & 3 cards (L125, L135)
    const terraPreAudit = runDeterministicCureAudit(terra1360, { rounds: ts2Rounds });
    const terraPreLive = terraPreAudit.items.filter(x => x.live && x.rule !== 'K-L4LEN');
    const terraSynced = syncPostSendBackJudgmentLines(terra1360, { origVerdict: 'BROKEN' });
    const terraPostAudit = runDeterministicCureAudit(terraSynced.text, { rounds: ts2Rounds });
    const terraPostLive = terraPostAudit.items.filter(x => x.live && x.rule !== 'K-L4LEN');
    check(
      'P6e-5b (NEW-TS2-6 real Terra 1360 replay): syncs stale Challenger premise 1 & 3 cards (L125/135) -> 2 LIVE K-SC defects drop to 0',
      terraPreLive.length === 2 &&
        terraSynced.updated_cards === 2 &&
        /RULING -- Challenger premise 1 -- SPARED \(pkgRCD\)/.test(terraSynced.text) &&
        /RULING -- Challenger premise 3 -- SPARED \(pkgRCD\)/.test(terraSynced.text) &&
        /RULING -- Challenger premise 2 -- UNEXHIBITED/.test(terraSynced.text) &&
        /RULING -- Defender premise 1 -- UNEXHIBITED/.test(terraSynced.text) &&
        terraPostLive.length === 0,
      `preLive=${terraPreLive.length} updated=${terraSynced.updated_cards} postLive=${terraPostLive.length}`,
    );

    // Real Run TS2 Qwen 4 Max stale L1, L17 CLAUSE, L28/30/33 FORCED, L110/116/122/128/134/140/146 RULING cards
    const qwenSynced = syncPostSendBackJudgmentLines(qwenEvicted, { origVerdict: 'BROKEN' });
    const qwenPostAudit = runDeterministicCureAudit(qwenSynced.text, { rounds: ts2Rounds });
    const qwenPostLive = qwenPostAudit.items.filter(x => x.live && x.rule !== 'K-L4LEN');
    check(
      'P6e-5c (NEW-TS2-6 real Qwen 4 Max replay): syncs CLAUSE HELD-1 k=0, L1 VERDICT SUMMARY: HELD, retracts 3 FORCED, updates 7 stale RULING cards -> 0 LIVE defects',
      qwenSynced.clause_synced === true &&
        qwenSynced.opening_synced === true &&
        qwenSynced.keystone_card_synced === true &&
        qwenSynced.retracted_forced === 3 &&
        qwenSynced.updated_cards >= 7 &&
        /^VERDICT SUMMARY: HELD /m.test(qwenSynced.text) &&
        /^CLAUSE: HELD-1 -- n=6 w=0 k=0$/m.test(qwenSynced.text) &&
        /RULING -- Premise 3 against the defender \(LINK 3, D3\) -- SPARED \(pkgRCD\)/.test(qwenSynced.text) &&
        /RULING -- D3 vs C3 -- UNDERDETERMINED \(pkgRCD\)/.test(qwenSynced.text) &&
        /RULING -- KEYSTONE D6 -- STANDS/.test(qwenSynced.text) &&
        qwenPostLive.length === 0,
      `cards=${qwenSynced.updated_cards} forced=${qwenSynced.retracted_forced} postLive=${qwenPostLive.length}`,
    );

    // End-to-end runRereadAndGate integration: lowering CHALLENGER CONCEDED LINKS 6 -> 4 auto-syncs Challenger premise 1 & 3 cards
    const terraPreSbText = terra1360.replace(
      /^CHALLENGER CONCEDED LINKS: 4 -- .*$/m,
      'CHALLENGER CONCEDED LINKS: 6 -- Premises 1, 2, 3, 4, 5 and 6: UNEXHIBITED.',
    );
    const terraOutcome: JudgeSeatOutcome = {
      seat: 'chatgpt',
      pool_seat: 'chatgpt',
      fam: 'openai',
      api_model: 'gpt-6.1-terra',
      role: 'panel',
      raw_text: terraPreSbText,
      framework_verdict: 'BROKEN',
      defense_standing: 'COLLAPSED',
      challenge_standing: 'COLLAPSED',
      conceded_links: 6,
      challenger_conceded_links: 6,
      drv_items: [],
      drv_uncured: 0,
      cure_skipped_trial_only: false,
      cure_llm_called: false,
      fum_called: false,
      removed: false,
    };
    const terraKjv = new Map<string, string>([
      ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
      ['luke 2:48', 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.'],
    ]);
    const rg = runRereadAndGate(
      terraOutcome,
      [
        {
          sid: 'S66',
          rule: 'E-PREM',
          line: 'CHALLENGER CONCEDED LINKS: 6 -- Premises 1, 2, 3, 4, 5 and 6: UNEXHIBITED.',
        },
      ],
      'SENDBACK: S66 || CHANGE TO: CHALLENGER CONCEDED LINKS: 4 -- Premises 2, 4, 5 and 6: UNEXHIBITED because a proven press was left without an explained fit; premises 1 and 3 are spared. || [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Luke 2:48 "thy father and I have sought thee" | [L4] "seed of David" and "thy father and I" answer premises 1 and 3, sparing both.',
      null,
      [],
      'ODV1-v011-test-run',
      'panel',
      { rounds: ts2Rounds, kjvMap: terraKjv },
    );
    check(
      'P6e-5d (NEW-TS2-6 runRereadAndGate E2E): applying S66 lowering CHALLENGER CONCEDED LINKS 6->4 auto-syncs Challenger premise 1 & 3 cards + scalars',
      rg.outcome.challenger_conceded_links === 4 &&
        /RULING -- Challenger premise 1 -- SPARED \(pkgRCD\)/.test(rg.outcome.raw_text) &&
        /RULING -- Challenger premise 3 -- SPARED \(pkgRCD\)/.test(rg.outcome.raw_text) &&
        runDeterministicCureAudit(rg.outcome.raw_text, { rounds: ts2Rounds }).items.filter(x => x.live && x.rule !== 'K-L4LEN').length === 0,
      `cc=${rg.outcome.challenger_conceded_links} live=${runDeterministicCureAudit(rg.outcome.raw_text, { rounds: ts2Rounds }).items.filter(x => x.live && x.rule !== 'K-L4LEN').length}`,
    );
  }

  // Final check: buildJudgeEnforcerMessages & buildRereadMessages byte-identical 2-msg runtime check
  const jeMsgs = buildJudgeEnforcerMessages(ts2Rounds, 'ITEM S1.1 (E-ANS): sample');
  const rrMsgs = buildRereadMessages(ts2Rounds, 'ITEM S1 (E-ANS): reread');
  check(
    'P6e-6 (NEW-TS2-5 runtime prefix parity): Judge Enforcer & Reread both emit 2-message [system, user] with identical >245k-char messages[0]',
    jeMsgs.length === 2 &&
      rrMsgs.length === 2 &&
      jeMsgs[0].role === 'system' &&
      rrMsgs[0].role === 'system' &&
      jeMsgs[0].content === rrMsgs[0].content &&
      jeMsgs[0].content.length > 245000,
    `len=${jeMsgs[0].content.length}`,
  );

  console.log(`\nPhase 6e (v${SERVICE_VERSION} Core Fixes & Run TS2 Replay) Summary: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
