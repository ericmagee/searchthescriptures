/**
 * Phase 279 -- BUG-TS86-7: the forfeit check stored each reason cut at 300 characters, so its Layer 4 was lost.
 * A reason, statement or layer that is stored or printed is whole.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { fourLayersRequired } from '../core/readers_layers_rule.ts';
import { rememberVerseWords, rememberWords } from '../core/original_words.ts';
import { extractDashboardSignOffFromReply } from '../core/bad_testimony_dashboard.ts';
import { runMidDebateConcededGroundForfeitCheck } from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, LlmCallRequest, ModelSeatConfig, OrchestratorTransports, VerseRow } from '../orchestrator/types.ts';

// This file holds the forfeit check of the three gates; the check on a step taken back has phase341.
for (const k of ['STEP_AGAIN_DEFENDER_ENABLED', 'STEP_AGAIN_CHALLENGER_ENABLED']) process.env[k] = 'false';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const KJV_ROWS: VerseRow[] = [
  {
    book: 'Matthew',
    chapter: 1,
    verse: 18,
    text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  },
  {
    book: 'Matthew',
    chapter: 1,
    verse: 20,
    text: 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.',
  },
  {
    book: 'Matthew',
    chapter: 1,
    verse: 25,
    text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
  },
  {
    book: 'Luke',
    chapter: 1,
    verse: 35,
    text: 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.',
  },
  {
    book: 'John',
    chapter: 1,
    verse: 13,
    text: 'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.',
  },
  {
    book: 'Romans',
    chapter: 1,
    verse: 3,
    text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  },
  {
    book: 'Acts',
    chapter: 2,
    verse: 30,
    text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
  },
  {
    book: 'Galatians',
    chapter: 4,
    verse: 4,
    text: 'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,',
  },
];

function makeSeat(seat: string, fam: ModelSeatConfig['fam'], api_model: string): ModelSeatConfig {
  return { seat, fam, api_model, max_tokens: 16000 };
}

function makeCp(overrides: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  return {
    schema_version: '2026-11-28.phase0.v1',
    run_token: 'ODV1-wave-al-test',
    created_at: '2026-12-14T10:00:00.000Z',
    stage_cursor: 'MID_DEBATE_GRANTS_R2',
    completed_stages: [],
    request: {
      topic: 'Did Jesus have a biological human father?',
      defender: { engine: 'claude', profile: 'oracle' },
      challenger: { engine: 'grok', profile: 'plain' },
    },
    flags: {
      regrade: false,
      regrade_dry: false,
      enable_qr: false,
      lazy_accept: true,
      cure_trial_resend: false,
      assume_enforce: false,
      close_enforcer_llm: true,
      enableFactualAppeal: false,
      reread_enabled: true,
    },
    topic_gate_ok: true,
    model_catalog: [],
    judge_order: ['qwen4max', 'sol', 'chatgpt'],
    judge_order_panel: ['qwen4max', 'sol', 'chatgpt'],
    judge_order_alternate: [],
    posture_accepted: {},
    posture_exchanges: {},
    enforcer_posture_exchanges: {},
    seats: {
      defender: makeSeat('claude', 'anthropic', 'claude-sonnet-5-5'),
      challenger: makeSeat('grok', 'grok', 'grok-4.20'),
      judges: [
        makeSeat('qwen4max', 'qwen', 'qwen/qwen-4-max'),
        makeSeat('sol', 'openai', 'gpt-6.1-sol'),
        makeSeat('chatgpt', 'openai', 'gpt-6.1-terra'),
      ],
      reserve: null,
      alternates: [],
      enforcer: makeSeat('sol62', 'openai', 'gpt-6.2-sol'),
      enforcer2: makeSeat('ergo', 'bedrock', 'amazon.ergo-1.0'),
      synthesis: makeSeat('sol', 'openai', 'gpt-6.1-sol'),
      panel_expected: ['qwen4max', 'sol', 'chatgpt'],
    },
    arsenal: null,
    arsenal_raw: null,
    conversation_history: { defender: [], challenger: [] },
    rounds: {
      CR1: 'D1 rests on Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." I withdraw John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God." as a witness for the begetting.',
      DR1: 'C1 rests on Romans 1:3 "which was made of the seed of David according to the flesh;" and Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
      CR2: 'John 1:13 proves the begetting was not of blood nor of the will of man and establishes D1 directly on John 1:13.',
      DR2: 'Challenger rebuttal on Romans 1:3 and Acts 2:30.',
    },
    round_records: [],
    pending_round_retry: null,
    verse_sheets: { r1: KJV_ROWS },
    l2_sheets: {},
    mid_debate_grants: null,
    synthesis: null,
    grounding_summary: null,
    grounding_full: null,
    close_enforcer: null,
    close_enforcer_partial: null,
    assume_check: null,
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
    panel_prompts: [],
    panel_meta: {
      prompts_sent: [],
      panel_effective: [],
      panel_expected: ['qwen4max', 'sol', 'chatgpt'],
      pass_count: 0,
      alt_needed: false,
      panel_failed: null,
      derived_outcome: null,
    },
    l2chk_block: null,
    qr_result: null,
    early_alternate: null,
    judge_contradiction_confirmed: [],
    panel_judgments: [],
    pending_panel_sub: null,
    pending_sendback_results: null,
    pending_late_gate: null,
    panel_substitution: null,
    alt1_judgments: [],
    alt2_judgments: [],
    alt3_judgments: [],
    active_alt_pass: null,
    alt_retry_used: {},
    enforcer_seats_used: [],
    enforcer_log: [],
    sendback_summary: null,
    contradiction_checked: false,
    factual_appeal_results: [],
    score_result: null,
    call_costs: [],
    debate_id: null,
    save_failed: false,
    drive_config: { folder_id: 'folder-test', enabled: true },
    drive_file_id: null,
    drive_file_name: null,
    mid_debate_forfeit: null,
    salvage_written: false,
    done: false,
    error: null,
    ...overrides,
  } as DebateCheckpoint;
}

rememberVerseWords(['john 1:13'], [{ book: 'John', chapter: 1, verse: 13, word_position: 1, strongs_number: 'G1080', morph: 'V-API-3P' }]);
rememberWords([{ strongs_number: 'G1080', transliteration: 'gennao' }], []);
const LAST = 'The later speech reasserts withdrawn John 1:13 as live load-bearing footing for the birth claim.';
const REASON =
  '[L1] John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God." | ' +
  (fourLayersRequired() ? '[L2] G1080 gennao, to beget | ' : '') +
  '[L3] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
  '[LINKS] L1: The verse is the witness that was withdrawn. ' +
  (fourLayersRequired() ? 'L2: The word is that of the begetting. ' : '') +
  'L3: The verse is the claim it is made to carry. | ' +
  `[L4] ${LAST}`;

async function check(decision: string, approve = 'APPROVE', later?: string) {
  const cp = makeCp();
  const withdrawal = 'I withdraw John 1:13 as a witness for the begetting.';
  cp.mid_debate_grants = { after_r2: { skipped: false, entries: [{ side: 'DEFENDER', round: 'CR1', kind: 'WITHDRAWAL', quote: withdrawal }] } } as never;
  if (later) cp.rounds.CR2 = later;
  const pages: string[] = [];
  const transports = {
    llm: {
      call: async (req: LlmCallRequest) => {
        pages.push(req.messages.map(m => String(m.content)).join('\n'));
        return {
          text: /OVERSIGHT/.test(req.stage) ? `OVERSIGHT: O1.1 -- ${approve} -- ${REASON}` : `FORFEIT: F1 -- ${decision} -- ${REASON}`,
          finish_reason: 'stop',
        };
      },
    },
    db: { readVersesByRefs: async () => KJV_ROWS },
  } as unknown as OrchestratorTransports;
  const res = await runMidDebateConcededGroundForfeitCheck(cp, 'R2', transports);
  return { ...res, pages, rows: res.logs.filter(l => l.rule === 'E-FORFEIT') };
}

test('a line that is NOT CONFIRMED keeps its reason whole, with its Layer 4', async () => {
  assert.ok(REASON.length > 300);
  const { rows, forfeit } = await check('NOT CONFIRMED');
  assert.equal(forfeit, null);
  assert.equal(rows.length, 1);
  assert.ok(String(rows[0].cure_reason).includes(REASON), String(rows[0].cure_reason));
  assert.ok(String(rows[0].cure_reason).includes(LAST));
});

test('a line that is CONFIRMED and approved keeps its reason whole, and the outcome is the same', async () => {
  const { rows, forfeit } = await check('CONFIRMED');
  assert.equal(forfeit?.outcome, 'CHALLENGER PREVAILS');
  const row = rows.find(r => r.cure_status === 'UNCURED');
  assert.ok(String(row?.cure_reason).endsWith(REASON), String(row?.cure_reason));
});

test('a sentence of a side over 600 characters is stored whole and shown whole to the enforcer', async () => {
  const long = `John 1:13 proves the begetting was not of blood nor of the will of man and establishes D1 directly on John 1:13${', and so the witness of the begetting stands on that verse'.repeat(12)}, to its last word.`;
  assert.ok(long.length > 600);
  const { rows, pages } = await check('NOT CONFIRMED', 'APPROVE', long);
  assert.equal(rows[0].flagged_line, long);
  assert.ok(pages[0].includes(`LATER SPEECH LINE [CR2]: "${long}"`));
});

test('the note of a judge on the Dashboard page is kept whole', () => {
  const note = `${'The charge is answered at its verse. '.repeat(20)}Last word.`;
  const rec = extractDashboardSignOffFromReply(JSON.stringify({ links: [], dashboard_sign_off: { reviewed: true, note } }), 'sol', 'blind_judge', 'm', 'PANEL_JUDGING', null);
  assert.equal(rec.note, note);
});

test('no stored or printed reason is cut in the code', () => {
  const read = (f: string) => fs.readFileSync(path.join(ROOT, f), 'utf8');
  const all = ['orchestrator/stages_rounds.ts', 'orchestrator/stages_panel.ts', 'orchestrator/stages_intake.ts', 'orchestrator/stages_persist.ts', 'core/panel_pipeline.ts', 'core/verdict_ledger.ts', 'core/cure.ts', 'core/bad_testimony_dashboard.ts'].map(read).join('\n');
  for (const cut of ['hit.why.slice(', 'primaryWhy.slice(', 'v.line.slice(', 'cure_reason.slice(', 'refused_reasons.join(\'; \').slice(', 'remainingFaults.join(\' ; \').slice(', 'reasonText.slice(', 'so.note.trim().slice(', 'rawReply.slice(0, 1500)', 'flaggedDisp.slice(', "whyStr || 'uncured').slice(", 'notes.join(\' | \').slice(', '`${d.item_id}:${d.reason}`).join(\' ; \').slice(', '${d.reason}`).join(\' ; \').slice('])
    assert.ok(!all.includes(cut), cut);
});

test('P279-6: the log keeps each reply of a model whole (Wall 20611 item 7)', () => {
  const src = fs.readFileSync(path.join(ROOT, 'orchestrator/stages_panel.ts'), 'utf8');
  const body = /function wholeLogReply\([^]*?\n\}\n/.exec(src)?.[0] || '';
  const wholeLogReply = new Function(`${body.replace(/\(full: [^)]*\): \{ full_reply: string \}/, '(full)')} return wholeLogReply;`)() as (t: string) => { full_reply: string };
  const reply = `${'A reason that runs on. '.repeat(2000)}THE LAST LAYER.`;
  assert.deepEqual(wholeLogReply(reply), { full_reply: reply });
  assert.equal(/full_reply: [^\n]*\.(?:slice|substring|substr)\(/.test(src), false);
  assert.ok((src.match(/\.\.\.wholeLogReply\(/g) || []).length > 15);
});
