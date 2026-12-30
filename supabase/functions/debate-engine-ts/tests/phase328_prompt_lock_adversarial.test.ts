/**
 * ADVERSARIAL OFFLINE TESTS FOR THE PROMPT LOCK (WALL-21154 B.2, WALL-21134 #6 a..g, WALL-21137 h..k, WALL-21160 A 4).
 * Strictly offline: 0 paid calls, 0 live DB writes, 0 repo mutations (all tamper tests run in isolated os.tmpdir() copies).
 *
 * Covers every gate independently from W2's phase327_prompt_lock.test.ts:
 * - GATE-A: As-sent verification across both Oracle seats, both topics, R1..R4, rule ON/OFF, open-entry shapes (incl. cure line ON/OFF), and structural refusals.
 * - GATE-B + WALL-21160 A 4: 1-letter tamper in EACH of all 9 locked files refuses start with llmCalls===0; unchanged copy starts cleanly.
 * - GATE-C: Sweep of all live WORKING_BUILDS + all *_ENABLED flags (ALL_OFF, LIVE_ON, ALL_ON) produces 0-byte identical Oracle pages.
 * - GATE-D: Two distinct debates differ ONLY in named debate-data slots (including live corpus slots); fixed letterhead is 0-byte identical.
 * - GATE-E: 0-byte Supabase vs Vercel mirror parity on all 9 locked files + lock/orchestrator files + sync_vercel_engine.mjs --check.
 * - GATE-F: Cross-seat isolation -- mutating 1 seat's file alters ONLY that seat's SHA-256 and leaves all other seats unchanged.
 * - GATE-G: tools/check_prompt_lock.mjs refuses renewed/deleted sums without a new dated operator order and names moved files.
 * - GATE-H: Downstream post-file wrapper tamper (all 9 raw fixed files untouched) still refuses with PROMPT LOCK and llmCalls===0.
 * - GATE-I: Web Crypto == node:crypto (LF, CRLF, CR), zero node:* imports, resumed checkpoints (R2..R4, RETRY, POSTURE, KEYSTONE_LINE), checkSentAgain, and checkpoint receipts.
 * - GATE-J: Placeholder allow-list, 0 unreplaced {{ tokens, fail-closed missing slot, and hostile slot-injection preservation ($&, $1, $$, {{...}}).
 * - GATE-K: Independent node:crypto disk re-hash of all 39 PROMPT_SUMS rows, dated operator order format (incl. 15:46 CST CURE_LINE card), and static hygiene (0 imports/env/CR/em-en dashes).
 * - WALL-21173 E PROBE: Earlier-round conversation_history probe (documents checkSentPage boundary vs checkSentAgain full-history lock on both Oracle seats).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as challenger from '../prompts/oracle_challenger_page.ts';
import * as defender from '../prompts/oracle_defender_page.ts';
import * as defenderOther from '../prompts/oracle_defender_page_other_topics.ts';
import * as challengerAdded from '../prompts/oracle_challenger_added_texts.ts';
import * as defenderAdded from '../prompts/oracle_defender_added_texts.ts';
import * as plainChallenger from '../prompts/plain_challenger_page.ts';
import * as plainChallengerAdded from '../prompts/plain_challenger_added_texts.ts';
import * as plainDefender from '../prompts/plain_defender_page.ts';
import * as plainDefenderAdded from '../prompts/plain_defender_added_texts.ts';
import { PROMPT_SUMS } from '../prompts/prompt_sums.ts';
import { checkFixedTexts, checkSentAgain, checkSentPage, sumOf } from '../core/prompt_lock.ts';
import { formatDebaterOpenEntriesBlock } from '../core/bad_testimony_dashboard.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import { computeRoundPromptExtras, stageSingleRound, stageSingleRoundRetry } from '../orchestrator/stages_rounds.ts';

const ENGINE = fileURLToPath(new URL('..', import.meta.url));
const REPO = path.resolve(ENGINE, '../../..');
const VERCEL_ENGINE = path.join(REPO, 'vercel-dashboard/engine');
const readEngine = (rel: string): string => fs.readFileSync(path.join(ENGINE, rel), 'utf8');
const nodeSha = (s: string): string => createHash('sha256').update(s.replace(/\r\n?/g, '\n'), 'utf8').digest('hex');

const LOCKED_FILES: Record<string, Record<string, unknown>> = {
  'prompts/oracle_challenger_page.ts': challenger,
  'prompts/oracle_defender_page.ts': defender,
  'prompts/oracle_defender_page_other_topics.ts': defenderOther,
  'prompts/oracle_challenger_added_texts.ts': challengerAdded,
  'prompts/oracle_defender_added_texts.ts': defenderAdded,
  'prompts/plain_challenger_page.ts': plainChallenger,
  'prompts/plain_challenger_added_texts.ts': plainChallengerAdded,
  'prompts/plain_defender_page.ts': plainDefender,
  'prompts/plain_defender_added_texts.ts': plainDefenderAdded,
};

const HOST_LIVE_SETTINGS_FALLBACK: Record<string, string> = {
  BAD_TESTIMONY_DASHBOARD_ENABLED: 'true',
  BAD_TESTIMONY_STATEMENT_ENABLED: 'true',
  BAD_TESTIMONY_ACKNOWLEDGMENT_ENABLED: 'true',
  BAD_TESTIMONY_STATEMENT_HELD_ENABLED: 'true',
  BAD_TESTIMONY_VIOLATIONS_ENABLED: 'true',
  BAD_TESTIMONY_READINGS_ENABLED: 'true',
  BAD_TESTIMONY_CONCEDE_BY_COUNT_ENABLED: 'true',
  BAD_TESTIMONY_DEBATERS_ENTRIES_ENABLED: 'true',
  BAD_TESTIMONY_STUDENT_VIEW_ENABLED: 'true',
  ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true',
  ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true',
  JUDGES_LAYERS_RULE_ENABLED: 'true',
  ADMIN_STANDS_BY_NO_OBJECTION_ENABLED: 'true',
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
  BREAK_RULE_SIGNED_WORDS_ENABLED: 'false',
  CIRCULAR_RULE_DRAFT3_ENABLED: 'false',
  JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
  LAST_WORDS_CHECK_ENABLED: 'false',
  PRESS_CHECK_MARKS_ENABLED: 'false',
  TEMP_LAYER_STATEMENTS_ENABLED: 'true',
};

function loadHostLiveSettings(): Record<string, string> {
  const p = path.join(REPO, 'debate_simulator/material/live_settings.json');
  if (!fs.existsSync(p)) return HOST_LIVE_SETTINGS_FALLBACK;
  const parsed = JSON.parse(fs.readFileSync(p, 'utf8')) as Record<string, unknown>;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(parsed)) {
    if (k.endsWith('_ENABLED') && typeof v === 'string') out[k] = v;
  }
  return out;
}

const HOST_LIVE_SETTINGS = loadHostLiveSettings();

const ALL_SWITCHES = [
  ...new Set([
    ...[...fs.readFileSync(path.join(REPO, 'vercel-dashboard/lib/working_builds.ts'), 'utf8').matchAll(/^\s*'([A-Z0-9_]+_ENABLED)',/gm)].map(m => m[1]),
    ...Object.keys(HOST_LIVE_SETTINGS),
    ...[...readEngine('prompts/intake_prompts.ts').matchAll(/\b[A-Z0-9_]+_ENABLED\b/g)].map(m => m[0]),
    ...[...readEngine('core/bad_testimony_dashboard.ts').matchAll(/\b[A-Z0-9_]+_ENABLED\b/g)].map(m => m[0]),
  ]),
];

async function withSwitchValues<T>(mode: 'OFF' | 'LIVE_ON' | 'ALL_ON', fn: () => Promise<T>): Promise<T> {
  const saved = new Map<string, string | undefined>(ALL_SWITCHES.map(k => [k, process.env[k]]));
  const liveSet = new Set(
    [...fs.readFileSync(path.join(REPO, 'vercel-dashboard/lib/working_builds.ts'), 'utf8').matchAll(/^\s*'([A-Z0-9_]+_ENABLED)',/gm)].map(m => m[1]),
  );
  for (const k of ALL_SWITCHES) {
    if (mode === 'OFF') delete process.env[k];
    else if (mode === 'ALL_ON') process.env[k] = 'true';
    else if (k in HOST_LIVE_SETTINGS) process.env[k] = HOST_LIVE_SETTINGS[k];
    else if (liveSet.has(k)) process.env[k] = 'true';
    else delete process.env[k];
  }
  try {
    return await fn();
  } finally {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const RULE_ON = { enabled: true, readingsEnabled: true, concedeByCountEnabled: true, debatersEntriesEnabled: true };
const MOCK_SEATS = [
  { seat: 'terra', fam: 'openai', family: 'openai', api_model: 'gpt-6.1-terra', active: true, max_tokens: 32000 },
  { seat: 'sonnet', fam: 'anthropic', family: 'anthropic', api_model: 'claude-sonnet-5-5', active: true, max_tokens: 32000 },
];

function makeRequest(side: 'C' | 'D', rule = true, topic = 'Did Christ have a biological father?') {
  return {
    topic,
    defender: { engine: 'sonnet', profile: side === 'D' ? 'oracle' : 'plain' },
    challenger: { engine: 'terra', profile: side === 'C' ? 'oracle' : 'plain' },
    bad_testimony_dashboard: rule ? RULE_ON : { enabled: false },
  };
}

const BASE_ROUNDS = {
  CR1: 'Defender R1.\nDECLARED CHAIN\nD1. Seed claim.\nD2. KEYSTONE: Davidic seed holds.\n\n[L1] Romans 1:3',
  DR1: 'Challenger R1.\nDECLARED CHAIN\nC1. Counter claim.\nC2. KEYSTONE: Counter holds.\n\n[L1] Matthew 1:18',
  CR2: 'Defender R2. I grant that Matthew 1:18 stands.',
  DR2: 'Challenger R2. Press on D1.',
  CR3: 'LINK 1: SUPPORTED\n[L1] Romans 1:3',
  DR3: 'LINK 1: SUPPORTED\n[L1] Matthew 1:18',
  CR4: 'Defender R4 close.',
  DR4: '',
};

function makeCheckpointAt(
  stage: string,
  side: 'C' | 'D',
  opts: { rule?: boolean; rounds?: Record<string, string>; labels?: string[]; guards?: string; conclusions?: string; tensions?: string; topic?: string; ledger?: any[] } = {},
): any {
  const cp: any = createInitialCheckpoint(makeRequest(side, opts.rule ?? true, opts.topic) as any);
  cp.stage_cursor = stage;
  cp.seats = { defender: MOCK_SEATS[1], challenger: MOCK_SEATS[0], judges: [] };
  cp.arsenal = { oracle_side: side === 'C' ? 'challenger' : 'defender', guards: [], conclusions: [], tensions: [] };
  cp.arsenal_raw = {
    guards_text: opts.guards ?? '\n\nGUARDS_BODY',
    conclusions_text: opts.conclusions ?? 'CONCLUSIONS_BODY',
    tensions_text: opts.tensions ?? '\n\nTENSIONS_PARA_1\n\nTENSIONS_PARA_2',
    served_labels: opts.labels ?? ['DG-8'],
    guards_loaded: 1,
    sight_links: [],
  };
  const rds = opts.rounds ?? BASE_ROUNDS;
  const rm = /^ROUND_([CD])([1-4])$/.exec(stage);
  if (rm) {
    const n = Number(rm[2]);
    cp.rounds = {
      ...cp.rounds,
      ...Object.fromEntries(Object.entries(rds).filter(([k]) => Number(k[2]) < n || (rm[1] === 'C' && k === `CR${n}`))),
    };
  } else {
    cp.rounds = { ...cp.rounds, ...rds };
  }
  if (opts.ledger) {
    cp.bad_testimony_dashboard = { phase2_ledger: opts.ledger };
  }
  return cp;
}

function makeTransports(asked: any[], replyText = 'Model reply.', failOnCall = false): any {
  return {
    db: {
      readVersesByRefs: async (refs: any[]) => refs.map(r => ({ ...r, text: 'KJV words' })),
      readVersesForTopic: async () => [],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
      readModelConfig: async () => MOCK_SEATS,
      readActiveArsenal: async () => ({ guards: [], conclusions: [], tensions: [] }),
    },
    drive: { createTextFile: async () => ({ fileId: 'mock-id', name: 'mock' }) },
    llm: {
      call: async (req: any) => {
        asked.push(req);
        if (failOnCall) throw new Error('UNEXPECTED_LLM_CALL_ON_LOCKED_ENGINE');
        return { text: replyText, prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop', ms: 1 };
      },
    },
  };
}

async function withTempEngine(
  edits: Array<[relPath: string, find: string, replace: string]>,
  fn: (loaded: { dir: string; runner: any; rounds: any; lock: any }) => Promise<void>,
): Promise<void> {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-lock-b2-'));
  try {
    fs.writeFileSync(path.join(dir, 'package.json'), '{"type":"module"}', 'utf8');
    for (const part of ['core', 'orchestrator', 'prompts', 'schemas', 'handlers', 'index.ts']) {
      fs.cpSync(path.join(ENGINE, part), path.join(dir, part), { recursive: true });
    }
    for (const [rel, find, replace] of edits) {
      const full = path.join(dir, rel);
      const raw = fs.readFileSync(full, 'utf8');
      assert.ok(raw.includes(find), `temp edit target missing in ${rel}: ${find.slice(0, 60)}`);
      fs.writeFileSync(full, raw.replace(find, () => replace), 'utf8');
    }
    const load = (rel: string) => import(pathToFileURL(path.join(dir, rel)).href);
    await fn({
      dir,
      runner: await load('orchestrator/runner.ts'),
      rounds: await load('orchestrator/stages_rounds.ts'),
      lock: await load('core/prompt_lock.ts'),
    });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

test('GATE-A (WALL-21134 #6 a): checkSentPage accepts valid Oracle pages across seats/topics/open-entries and refuses structural or wording drift', async () => {
  await withSwitchValues('LIVE_ON', async () => {
    const ledgerShapes = [
      [],
      [{ num: 1, side: 'CHALLENGER', status: 'OPEN', class: 'CLASS 1', link_id: 'C2', round: 'DR1', quote: 'Quoted claim.', count: 1, card: { l1_verse: 'Matthew 1:18', l3_support: 'Matthew 1:24', establishment: 'Reason.' } }],
      [
        { num: 1, side: 'CHALLENGER', status: 'OPEN', class: 'CLASS 1', link_id: 'C2', round: 'DR1', quote: 'Q1.', count: 2, card: { l1_verse: 'Matthew 1:18', l3_support: 'Matthew 1:24', establishment: 'R1.' } },
        { num: 2, side: 'CHALLENGER', status: 'OPEN', class: 'CLASS 1', link_id: 'C3', round: 'DR2', quote: 'Q2.', count: 3, card: { l1_verse: 'Luke 1:34', l3_support: 'Luke 1:35', establishment: 'R2.' } },
      ],
    ];
    for (const side of ['C', 'D'] as const) {
      for (const labels of [['DG-8'], ['Sight 999']]) {
        for (const rule of [false, true]) {
          for (const n of [1, 2, 3, 4]) {
            const roundKey = `${side}${n}`;
            const asked: any[] = [];
            const sideUpper = side === 'C' ? 'CHALLENGER' : 'DEFENDER';
            const ledger = ledgerShapes[n === 4 ? 2 : n === 3 ? 1 : 0].map(e => ({ ...e, side: sideUpper, link_id: `${side}2` }));
            const cp = makeCheckpointAt(`ROUND_${roundKey}`, side, { rule, labels, ledger });
            const next = await stageSingleRound(cp, makeTransports(asked), roundKey as any);
            assert.equal(asked.length, 1, `${side}${n} rule=${rule}`);
            assert.equal(next.prompt_lock?.sent?.round_key, roundKey);
            assert.match(next.prompt_lock?.sent?.sha256 || '', /^[0-9a-f]{64}$/);
          }
        }
      }
    }

    // Direct negative controls on checkSentPage: duplicate system, wrong posture, tampered open-entries header/count/R4 tail, and tampered signed posture exchange.
    const asked: any[] = [];
    const cp = makeCheckpointAt('ROUND_C4', 'C', { rule: true, rounds: { CR1: '', DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: 'Defender close.', DR4: '' } });
    await stageSingleRound(cp, makeTransports(asked), 'C4');
    const validMsgs = asked[0].messages as Array<{ role: string; content: string }>;
    const openBlock = formatDebaterOpenEntriesBlock(
      { phase2_ledger: [{ num: 1, side: 'CHALLENGER', status: 'OPEN', class: 'CLASS 1', link_id: 'C2', round: 'DR1', quote: 'Q.', count: 1, card: { l1_verse: 'Matthew 1:18', l3_support: 'Matthew 1:24', establishment: 'R.' } }] } as any,
      'CHALLENGER',
      4,
      undefined,
      undefined,
      undefined,
      [],
      challengerAdded.ADDED_TEXTS,
    );
    const openBlockCure = formatDebaterOpenEntriesBlock(
      { phase2_ledger: [{ num: 1, side: 'CHALLENGER', status: 'OPEN', class: 'CLASS 1', link_id: 'C2', round: 'DR1', quote: 'Q.', count: 1, card: { l1_verse: 'Matthew 1:18', l3_support: 'Matthew 1:24', establishment: 'R.' } }] } as any,
      'CHALLENGER',
      4,
      undefined,
      undefined,
      undefined,
      [],
      { ...challengerAdded.ADDED_TEXTS, OPEN_ENTRIES: challengerAdded.OPEN_ENTRIES_WITH_CURE_LINE },
    );
    const badOpenTail = openBlock.replace('responding to an entry is not a new answer.', 'responding to an entry is not a fresh answer.');
    const badOpenHead = openBlock.replace('YOUR OPEN ENTRIES', 'YOUR OPEN ITEMS');
    const badOpenCount = openBlock.replace('of 2 allowed.', 'of 3 allowed.');
    const badOpenCure = openBlockCure.replace('THE ENTERED LINE, NARROWED TO:', 'THE ENTERED LINE NARROWED TO:');
    assert.notEqual(badOpenTail, openBlock);
    assert.notEqual(badOpenHead, openBlock);
    assert.notEqual(badOpenCount, openBlock);
    assert.notEqual(badOpenCure, openBlockCure);
    assert.notEqual(openBlockCure, openBlock);
    const baseCall = {
      standing: { dpos: 'the standard reading', cpos: "the record's reading", guards: '\n\nGUARDS_BODY', conclusions: 'CONCLUSIONS_BODY', tensions: '\n\nTENSIONS_PARA_1\n\nTENSIONS_PARA_2' },
      page: {
        round: 'C4' as const,
        topic: 'Did Christ have a biological father?',
        dpos: 'the standard reading',
        cpos: "the record's reading",
        otherRound: 'Defender close.',
        extras: computeRoundPromptExtras('C4', cp.rounds, validMsgs[0].content, true).extras,
      },
      fatherTopic: true,
      rule: true,
    };
    await assert.rejects(
      checkSentPage({ ...baseCall, messages: [{ role: 'system', content: validMsgs[0].content }, ...validMsgs] }),
      /PROMPT LOCK:.*not one standing page/,
    );
    await assert.rejects(
      checkSentPage({ ...baseCall, messages: [validMsgs[0], { role: 'user', content: validMsgs[1].content + ' extra' }, ...validMsgs.slice(2)] }),
      /PROMPT LOCK:.*posture is not the text of this seat/,
    );
    const lastIdx = validMsgs.length - 1;
    const rawNoOpen = validMsgs[lastIdx].content.replace(/\n\nYOUR OPEN ENTRIES: NONE\.$/, '');
    // Positive controls for both cureLine=false and cureLine=true heads.
    assert.match(
      await checkSentPage({ ...baseCall, cureLine: false, openEntries: openBlock, messages: [...validMsgs.slice(0, lastIdx), { role: 'user', content: `${rawNoOpen}\n\n${openBlock}` }] }),
      /^[0-9a-f]{64}$/,
    );
    assert.match(
      await checkSentPage({ ...baseCall, cureLine: true, openEntries: openBlockCure, messages: [...validMsgs.slice(0, lastIdx), { role: 'user', content: `${rawNoOpen}\n\n${openBlockCure}` }] }),
      /^[0-9a-f]{64}$/,
    );
    // Negative controls: tampered open entries and cureLine/head cross-mismatches must refuse.
    for (const [cureLine, badOpen] of [
      [false, badOpenTail],
      [false, badOpenHead],
      [false, badOpenCount],
      [false, openBlockCure],
      [true, openBlock],
      [true, badOpenCure],
    ] as const) {
      await assert.rejects(
        checkSentPage({
          ...baseCall,
          cureLine,
          openEntries: badOpen,
          messages: [...validMsgs.slice(0, lastIdx), { role: 'user', content: `${rawNoOpen}\n\n${badOpen}` }],
        }),
        /PROMPT LOCK:.*open entries are not the text of this seat/,
      );
    }

    // Tampered debater_posture_exchanges.exchange[0] must fail closed inside stageSingleRound with 0 LLM calls.
    const cpBadPosture = makeCheckpointAt('ROUND_D2', 'D', { rule: true });
    cpBadPosture.debater_posture_exchanges = {
      defender: {
        placed: true,
        status: 'ACCEPT',
        exchange: [
          { role: 'user', content: 'TAMPERED POSTURE PROMPT' },
          { role: 'assistant', content: 'I ACCEPT THIS POSTURE.' },
        ],
      },
    };
    const postureAsked: any[] = [];
    await assert.rejects(stageSingleRound(cpBadPosture, makeTransports(postureAsked, 'ok', true), 'D2'), /PROMPT LOCK:.*posture is not the text of this seat/);
    assert.equal(postureAsked.length, 0);

    // Untampered signed posture + multi-turn conversation_history must pass cleanly (0 false refusals).
    const cpMulti = makeCheckpointAt('ROUND_D2', 'D', { rule: true });
    cpMulti.debater_posture_exchanges = {
      defender: {
        placed: true,
        status: 'ACCEPT',
        exchange: [
          { role: 'user', content: defenderAdded.ADDED_TEXTS.POSTURE },
          { role: 'assistant', content: 'I ACCEPT THIS POSTURE.' },
        ],
      },
    };
    cpMulti.conversation_history = {
      defender: [
        { role: 'user', content: 'Earlier D1 user prompt.' },
        { role: 'assistant', content: BASE_ROUNDS.CR1 },
      ],
      challenger: [],
    };
    const multiAsked: any[] = [];
    await stageSingleRound(cpMulti, makeTransports(multiAsked), 'D2');
    assert.equal(multiAsked.length, 1);
    assert.equal(multiAsked[0].messages.length, 6);
  });
});

test('GATE-B + WALL-21160 A 4: 1-letter tamper in EACH of all 9 locked files refuses start (llmCalls===0); unchanged copy starts cleanly', async () => {
  await withSwitchValues('LIVE_ON', async () => {
    // Positive control: unchanged temp copy starts cleanly on BOTH Oracle seats.
    await withTempEngine([], async ({ runner }) => {
      for (const side of ['C', 'D'] as const) {
        const asked: any[] = [];
        const cp0 = runner.createInitialCheckpoint(makeRequest(side, true));
        const res = await runner.stepDebate(cp0, makeTransports(asked, 'ok', true));
        assert.notEqual(res.stage_cursor, 'FAILED', `unchanged copy failed on side=${side}: ${res.error}`);
        assert.equal(Object.keys(res.prompt_lock?.sums || {}).length, PROMPT_SUMS.length);
        assert.equal(asked.length, 0);
      }
    });

    // Negative control: 1-letter flip in EACH of all 9 locked files, one at a time.
    const nineTampers: Array<[file: string, find: string, replace: string]> = [
      ['prompts/oracle_challenger_page.ts', 'Challenge every claim with verse-level precision.', 'Challenge every claim with verse-level precisiom.'],
      ['prompts/oracle_defender_page.ts', 'THE JOINED STEP.', 'THE JOINED STEQ.'],
      ['prompts/oracle_defender_page_other_topics.ts', 'Open the debate. Full L1-L2-L3.', 'Open the debate. Full L1-L2-L4.'],
      ['prompts/oracle_challenger_added_texts.ts', 'The text is my only evidence.', 'The text is my only evidencf.'],
      ['prompts/oracle_defender_added_texts.ts', 'The text is my only evidence.', 'The text is my only evidencf.'],
      ['prompts/plain_challenger_page.ts', 'Challenge this. Verse-level precision.', 'Challengf this. Verse-level precision.'],
      ['prompts/plain_challenger_added_texts.ts', 'The text is my only evidence.', 'The text is my only evidencf.'],
      ['prompts/plain_defender_page.ts', 'Open the debate. Full L1-L2-L3. Tag every claim.', 'Open the debate. Full L1-L2-L4. Tag every claim.'],
      ['prompts/plain_defender_added_texts.ts', 'The text is my only evidence.', 'The text is my only evidencf.'],
    ];
    assert.equal(nineTampers.length, Object.keys(LOCKED_FILES).length);

    for (const [file, find, replace] of nineTampers) {
      await withTempEngine([[file, find, replace]], async ({ runner }) => {
        for (const side of ['C', 'D'] as const) {
          const asked: any[] = [];
          const end = await runner.stepDebate(runner.createInitialCheckpoint(makeRequest(side, true)), makeTransports(asked, 'ok', true));
          assert.equal(end.stage_cursor, 'FAILED', `expected FAILED for ${file} side=${side}`);
          assert.equal(end.done, true, `expected done=true for ${file} side=${side}`);
          assert.match(end.error, /^PROMPT LOCK: /, `missing PROMPT LOCK prefix for ${file}`);
          assert.ok(end.error.includes(`${file}: `), `error did not name ${file}: ${end.error}`);
          assert.equal(asked.length, 0, `LLM call leaked on tampered ${file} side=${side}`);
        }
      });
    }
  });
});

test('GATE-C (WALL-21134 #6 c): all 60 WORKING_BUILDS + all *_ENABLED flags (OFF vs LIVE_ON vs ALL_ON) leave Oracle pages 0-byte identical', async () => {
  const capture = async (): Promise<string[]> => {
    const out: string[] = [];
    for (const side of ['C', 'D'] as const) {
      for (const labels of [['DG-8'], ['Sight 999']]) {
        for (const rule of [false, true]) {
          for (const n of [1, 2, 3, 4]) {
            const rk = `${side}${n}`;
            const asked: any[] = [];
            await stageSingleRound(makeCheckpointAt(`ROUND_${rk}`, side, { rule, labels }), makeTransports(asked), rk as any);
            out.push(JSON.stringify(asked[0].messages));
          }
        }
      }
    }
    return out;
  };
  const off = await withSwitchValues('OFF', capture);
  const live = await withSwitchValues('LIVE_ON', capture);
  const allOn = await withSwitchValues('ALL_ON', capture);
  assert.deepEqual(live, off);
  assert.deepEqual(allOn, off);
  for (const rel of ['core/prompt_lock.ts', 'prompts/prompt_sums.ts']) {
    const src = readEngine(rel);
    assert.ok(!/\b(?:process\.|Deno\.|globalThis\b)|_ENABLED\b/.test(src), `${rel} references env/switch`);
  }
});

test('GATE-D (WALL-21134 #6 d): two completely distinct debates differ ONLY in named data slots (including live corpus slots)', async () => {
  await withSwitchValues('LIVE_ON', async () => {
    const d1 = {
      topic: 'TOPIC_ALPHA_111',
      guards: '\n\nGUARDS_ALPHA_111',
      conclusions: 'CONCL_ALPHA_111',
      tensions: '\n\nTENS_ALPHA_111',
      rounds: { CR1: 'A_CR1', DR1: 'DECLARED CHAIN\nC1: A_DR1', CR2: 'A_CR2', DR2: 'A_DR2', CR3: 'A_CR3', DR3: 'A_DR3', CR4: 'A_CR4', DR4: '' },
    };
    const d2 = {
      topic: 'TOPIC_BETA_222',
      guards: '\n\nGUARDS_BETA_222',
      conclusions: 'CONCL_BETA_222',
      tensions: '\n\nTENS_BETA_222',
      rounds: { CR1: 'B_CR1', DR1: 'DECLARED CHAIN\nC1: B_DR1', CR2: 'B_CR2', DR2: 'B_DR2', CR3: 'B_CR3', DR3: 'B_DR3', CR4: 'B_CR4', DR4: '' },
    };
    const mask = (s: string, d: typeof d1): string =>
      s
        .replaceAll(d.topic, '<T>')
        .replaceAll(d.guards, '<G>')
        .replaceAll(d.conclusions, '<C>')
        .replaceAll(d.tensions, '<X>')
        .replaceAll('A_CR1', '<R>').replaceAll('B_CR1', '<R>')
        .replaceAll('A_DR1', '<R>').replaceAll('B_DR1', '<R>')
        .replaceAll('A_CR2', '<R>').replaceAll('B_CR2', '<R>')
        .replaceAll('A_DR2', '<R>').replaceAll('B_DR2', '<R>')
        .replaceAll('A_CR3', '<R>').replaceAll('B_CR3', '<R>')
        .replaceAll('A_DR3', '<R>').replaceAll('B_DR3', '<R>')
        .replaceAll('A_CR4', '<R>').replaceAll('B_CR4', '<R>');

    for (const side of ['C', 'D'] as const) {
      for (const n of [1, 2, 3, 4]) {
        const rk = `${side}${n}`;
        const a1: any[] = [];
        const a2: any[] = [];
        await stageSingleRound(makeCheckpointAt(`ROUND_${rk}`, side, { ...d1, rule: true }), makeTransports(a1), rk as any);
        await stageSingleRound(makeCheckpointAt(`ROUND_${rk}`, side, { ...d2, rule: true }), makeTransports(a2), rk as any);
        assert.notEqual(a1[0].messages[0].content, a2[0].messages[0].content, `${rk} live corpus should differ`);
        assert.equal(mask(a1[0].messages[0].content, d1), mask(a2[0].messages[0].content, d2), `${rk} masked standing differs`);
        assert.equal(a1[0].messages[1].content, a2[0].messages[1].content, `${rk} posture differs`);
        assert.equal(mask(a1[0].messages.at(-1).content, d1), mask(a2[0].messages.at(-1).content, d2), `${rk} masked user prompt differs`);
      }
    }
  });
});

test('GATE-E (WALL-21134 #6 e): 0-byte Supabase vs Vercel mirror parity on all locked and lock-wiring files + sync check', () => {
  const mustMirror = [
    ...Object.keys(LOCKED_FILES),
    'core/prompt_lock.ts',
    'prompts/prompt_sums.ts',
    'core/debater_added_texts.ts',
    'prompts/intake_prompts.ts',
    'orchestrator/runner.ts',
    'orchestrator/stages_rounds.ts',
    'orchestrator/types.ts',
  ];
  for (const rel of mustMirror) {
    const a = fs.readFileSync(path.join(ENGINE, rel));
    const b = fs.readFileSync(path.join(VERCEL_ENGINE, rel));
    assert.ok(a.equals(b), `mirror mismatch: ${rel}`);
  }
  const syncRes = spawnSync(process.execPath, [path.join(REPO, 'tools/sync_vercel_engine.mjs'), '--check'], { cwd: REPO, encoding: 'utf8' });
  assert.equal(syncRes.status, 0, syncRes.stdout + syncRes.stderr);
});

test('GATE-F (WALL-21134 #6 f): editing 1 seat file changes ONLY that seat hash and leaves all other seats unchanged', async () => {
  const baseline = await checkFixedTexts();
  const keySet = new Set(PROMPT_SUMS.map(r => `${r.file} ${r.name}`));
  assert.equal(keySet.size, PROMPT_SUMS.length, 'duplicate (file, name) in PROMPT_SUMS');

  for (const targetFile of Object.keys(LOCKED_FILES)) {
    const rows = PROMPT_SUMS.filter(r => r.file === targetFile);
    assert.ok(rows.length > 0, `no rows for ${targetFile}`);
    const first = rows[0];
    const orig = LOCKED_FILES[targetFile][first.name];
    const flipStr = (s: string) => s.slice(0, 10) + (s[10] === 'Z' ? 'Q' : 'Z') + s.slice(11);
    const mutated =
      typeof orig === 'string'
        ? flipStr(orig)
        : Array.isArray(orig)
          ? [...orig, 'X9']
          : { ...(orig as Record<string, string>), [Object.keys(orig as object)[0]]: flipStr(Object.values(orig as Record<string, string>)[0]) };
    const mutatedFiles = { ...LOCKED_FILES, [targetFile]: { ...LOCKED_FILES[targetFile], [first.name]: mutated } };
    await assert.rejects(checkFixedTexts(baseline, mutatedFiles), new RegExp(`PROMPT LOCK: ${targetFile}: ${first.name} was changed`));

    // Recompute every OTHER file's entries against mutatedFiles -> 0 movement outside targetFile.
    for (const row of PROMPT_SUMS) {
      if (row.file === targetFile) continue;
      const val = mutatedFiles[row.file][row.name];
      const text = typeof val === 'string' ? val : JSON.stringify(val);
      assert.equal(await sumOf(text), row.sha256, `unexpected cross-file movement on ${row.file} ${row.name}`);
    }
  }
});

test('GATE-G (WALL-21134 #6 g): tools/check_prompt_lock.mjs enforces operator order on every renewed/deleted sum and names moved files', () => {
  if (fs.existsSync(path.join(REPO, '.git'))) {
    const baseRef = '7e38c974992a0f7b009c81cf9dc76ea59811901a';
    const hasBase = spawnSync('git', ['rev-parse', '--verify', baseRef], { cwd: REPO, stdio: 'ignore' }).status === 0;
    const realCheck = spawnSync(
      process.execPath,
      [path.join(REPO, 'tools/check_prompt_lock.mjs'), '--base', hasBase ? baseRef : 'HEAD'],
      { cwd: REPO, encoding: 'utf8' },
    );
    assert.equal(realCheck.status, 0, realCheck.stdout + realCheck.stderr);
  }

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ag-lock-gate-g-'));
  try {
    const sumsRel = 'supabase/functions/debate-engine-ts/prompts/prompt_sums.ts';
    fs.mkdirSync(path.join(dir, path.dirname(sumsRel)), { recursive: true });
    fs.mkdirSync(path.join(dir, 'tools'), { recursive: true });
    fs.copyFileSync(path.join(REPO, 'tools/check_prompt_lock.mjs'), path.join(dir, 'tools/check_prompt_lock.mjs'));
    const orig = readEngine('prompts/prompt_sums.ts');
    fs.writeFileSync(path.join(dir, sumsRel), orig, 'utf8');
    const git = (...args: string[]) =>
      execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, stdio: 'ignore' });
    git('init', '-q');
    git('add', '-A');
    git('commit', '-qm', 'base');

    const run = (content: string) => {
      fs.writeFileSync(path.join(dir, sumsRel), content, 'utf8');
      return spawnSync(process.execPath, [path.join(dir, 'tools/check_prompt_lock.mjs'), '--base', 'HEAD'], { cwd: dir, encoding: 'utf8' });
    };

    const cRow = PROMPT_SUMS.find(r => r.name === 'CHALLENGER_ROUND_3')!;
    const dRow = PROMPT_SUMS.find(r => r.name === 'DEFENDER_ROUND_1')!;
    const cNeedle = `name: 'CHALLENGER_ROUND_3', sha256: '${cRow.sha256}', order: WITHDRAWN_STEP`;
    const dNeedle = `name: 'DEFENDER_ROUND_1', sha256: '${dRow.sha256}', order: WITHDRAWN_STEP`;
    assert.ok(orig.includes(cNeedle) && orig.includes(dNeedle));

    assert.equal(run(orig).status, 0);
    assert.equal(run(orig.replace(cNeedle, `name: 'CHALLENGER_ROUND_3', sha256: '${'a'.repeat(64)}', order: WITHDRAWN_STEP`)).status, 1);
    assert.equal(run(orig.replace(cNeedle, `name: 'CHALLENGER_ROUND_3', sha256: '${'a'.repeat(64)}', order: 'approved verbally'`)).status, 1);
    assert.equal(run(orig.replace(/^.*DEFENDER_ROUND_1'.*\n/m, '')).status, 1);

    const goodOrder = `'2027-01-05 09:30 CST: "Update Challenger Round 3 wording."'`;
    const goodRes = run(orig.replace(cNeedle, `name: 'CHALLENGER_ROUND_3', sha256: '${'a'.repeat(64)}', order: ${goodOrder}`));
    assert.equal(goodRes.status, 0, goodRes.stdout + goodRes.stderr);
    assert.ok(goodRes.stdout.includes('prompts/oracle_challenger_page.ts'), goodRes.stdout);

    const twoSeat = run(
      orig
        .replace(cNeedle, `name: 'CHALLENGER_ROUND_3', sha256: '${'a'.repeat(64)}', order: ${goodOrder}`)
        .replace(dNeedle, `name: 'DEFENDER_ROUND_1', sha256: '${'b'.repeat(64)}', order: '2027-01-05 09:31 CST: "Update Defender Round 1 wording."'`),
    );
    assert.equal(twoSeat.status, 0);
    assert.ok(twoSeat.stdout.includes('prompts/oracle_challenger_page.ts') && twoSeat.stdout.includes('prompts/oracle_defender_page.ts'), twoSeat.stdout);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('GATE-H (WALL-21137 h): downstream post-file wrapper tamper (all 9 raw files untouched) refuses before call 1 (llmCalls===0)', async () => {
  await withSwitchValues('LIVE_ON', async () => {
    const wrapperTampers: Array<[label: string, rel: string, find: string, replace: string, side: 'C' | 'D']> = [
      ['intake_prompts Challenger standing', 'prompts/intake_prompts.ts', 'return challengerStandingPage({', "return 'TAMPER ' + challengerStandingPage({", 'C'],
      ['intake_prompts Defender standing', 'prompts/intake_prompts.ts', 'return standingPage({', "return 'TAMPER ' + standingPage({", 'D'],
      ['debater_added_texts standing rule', 'core/debater_added_texts.ts', '${rules}${end}` :', '${rules} TAMPER${end}` :'],
      ['bad_testimony_dashboard open entries', 'core/bad_testimony_dashboard.ts', "return userPrompt + '\\n\\n' + block;", "return userPrompt + '\\n\\nTAMPER\\n\\n' + block;", 'C'],
      ['debater_posture injection', 'core/debater_posture.ts', 'return injectRolePostureMessages(messages, exchange, posture);', "return injectRolePostureMessages(messages, exchange, posture + ' TAMPER');", 'D'],
      ['stages_rounds userPrompt', 'orchestrator/stages_rounds.ts', '{ role: \'user\', content: userPrompt },', "{ role: 'user', content: userPrompt + ' TAMPER' },", 'C'],
    ] as any;

    for (const [label, rel, find, replace, side] of wrapperTampers) {
      await withTempEngine([[rel, find, replace]], async ({ runner, rounds }) => {
        const asked: any[] = [];
        const targetSide = side || 'C';
        const res = label === 'stages_rounds userPrompt'
          ? await runner.stepDebate(makeCheckpointAt(`ROUND_${targetSide}1`, targetSide, { rule: true }), makeTransports(asked, 'ok', true))
          : await runner.stepDebate(runner.createInitialCheckpoint(makeRequest(targetSide, true)), makeTransports(asked, 'ok', true));
        assert.equal(res.stage_cursor, 'FAILED', `wrapper tamper did not fail: ${label}`);
        assert.match(res.error, /^PROMPT LOCK: /, `missing PROMPT LOCK prefix for ${label}: ${res.error}`);
        assert.equal(asked.length, 0, `LLM call leaked on wrapper tamper: ${label}`);
        void rounds;
      });
    }
  });
});

test('GATE-I (WALL-21137 i): Web Crypto == node:crypto (LF/CRLF/CR), Deno+Node portable, resumed checkpoints & checkSentAgain fail closed', async () => {
  for (const rel of ['core/prompt_lock.ts', 'prompts/prompt_sums.ts']) {
    assert.ok(!/from\s+['"]node:/.test(readEngine(rel)), `${rel} imports node:* (breaks Deno Edge)`);
  }
  for (const row of PROMPT_SUMS) {
    const val = LOCKED_FILES[row.file][row.name];
    const text = typeof val === 'string' ? val : JSON.stringify(val);
    const expected = nodeSha(text);
    assert.equal(await sumOf(text), expected, `${row.file} ${row.name} LF`);
    assert.equal(await sumOf(text.replace(/\n/g, '\r\n')), expected, `${row.file} ${row.name} CRLF`);
    assert.equal(await sumOf(text.replace(/\n/g, '\r')), expected, `${row.file} ${row.name} CR`);
  }

  await withSwitchValues('LIVE_ON', async () => {
    // Resumed mid-debate stages (ROUND_D2..C4, ROUND_*B retries, ACCEPT_POSTURE, KEYSTONE_LINE) refuse on 1-letter file tamper with 0 calls.
    await withTempEngine([['prompts/oracle_defender_page.ts', 'THE JOINED STEP.', 'THE JOINED STEQ.']], async ({ runner }) => {
      for (const stage of ['ACCEPT_POSTURE', 'KEYSTONE_LINE', 'ROUND_D2', 'ROUND_C2', 'ROUND_D3', 'ROUND_C3', 'ROUND_D4', 'ROUND_C4', 'ROUND_C2B', 'ROUND_C3B']) {
        const asked: any[] = [];
        const cp = makeCheckpointAt(stage, 'D', { rule: true });
        const end = await runner.stepDebate(cp, makeTransports(asked, 'ok', true));
        assert.equal(end.stage_cursor, 'FAILED', `resumed ${stage} did not fail`);
        assert.match(end.error, /^PROMPT LOCK: .*DEFENDER_STANDING_PAGE was changed/, `bad error on ${stage}: ${end.error}`);
        assert.equal(asked.length, 0, `LLM call leaked on resumed ${stage}`);
      }
    });

    // Mid-debate checkpoint sums mismatch refuses before LLM call.
    const asked: any[] = [];
    const cpMismatch = makeCheckpointAt('ROUND_D3', 'D', { rule: true });
    cpMismatch.prompt_lock = { sums: { 'prompts/oracle_defender_page.ts DEFENDER_ROUND_3': '0'.repeat(64) } };
    const endMismatch = await stepDebate(cpMismatch, makeTransports(asked, 'ok', true));
    assert.equal(endMismatch.stage_cursor, 'FAILED');
    assert.match(endMismatch.error!, /is not the text that this debate began with/);
    assert.equal(asked.length, 0);

    // checkSentAgain negative controls: missing record, wrong round_key, mutated message.
    const sampleMsgs = [{ role: 'system', content: 'S' }, { role: 'user', content: 'U' }];
    await assert.rejects(checkSentAgain(null, 'C2', sampleMsgs), /PROMPT LOCK: ROUND_C2B/);
    await assert.rejects(checkSentAgain({ sums: {}, sent: { round_key: 'C1', sha256: '0'.repeat(64) } }, 'C2', sampleMsgs), /PROMPT LOCK: ROUND_C2B/);
    const cpR = await stageSingleRound(makeCheckpointAt('ROUND_C2', 'C', { rule: true }), makeTransports([], 'I am the Debate Oracle.'), 'C2');
    assert.ok(cpR.pending_round_retry);
    const badRetry = structuredClone(cpR);
    badRetry.pending_round_retry!.call_messages[0].content += ' TAMPER';
    const retryAsked: any[] = [];
    await assert.rejects(stageSingleRoundRetry(badRetry, makeTransports(retryAsked, 'ok', true), 'C2'), /PROMPT LOCK: ROUND_C2B/);
    assert.equal(retryAsked.length, 0);
  });
});

test('GATE-J (WALL-21137 j): placeholder allow-list, 0 unreplaced {{ tokens, and hostile slot-injection preservation', async () => {
  for (const [rel, mod] of Object.entries(LOCKED_FILES)) {
    for (const [name, val] of Object.entries(mod)) {
      if (typeof val === 'function') continue;
      const text = typeof val === 'string' ? val : JSON.stringify(val);
      const badBraces = [...text.matchAll(/\{\{([^}]*)\}\}/g)].filter(m => !/^[A-Z0-9_]+$/.test(m[1]));
      assert.deepEqual(badBraces, [], `non-allowlisted placeholder in ${rel} ${name}`);
    }
  }

  await withSwitchValues('LIVE_ON', async () => {
    const hostile = 'HOSTILE $& $1 $$ $\` $\' {{TOPIC}} {{DPOS}} {{CPOS}} {{GUARDS}} {{DEFENDER_ROUND}} {{CHALLENGER_ROUND}} {{UNKNOWN}}';
    const hostileRounds = {
      CR1: `R1 ${hostile}`,
      DR1: `DECLARED CHAIN\nC1: ${hostile}`,
      CR2: `R2 ${hostile}`,
      DR2: `R2 ${hostile}`,
      CR3: `R3 ${hostile}`,
      DR3: `R3 ${hostile}`,
      CR4: `R4 ${hostile}`,
      DR4: '',
    };
    for (const side of ['C', 'D'] as const) {
      for (const n of [1, 2, 3, 4]) {
        const rk = `${side}${n}`;
        const asked: any[] = [];
        const cp = makeCheckpointAt(`ROUND_${rk}`, side, {
          rule: true,
          topic: hostile,
          guards: `\n\n${hostile}`,
          conclusions: hostile,
          tensions: `\n\n${hostile}`,
          rounds: hostileRounds,
        });
        await stageSingleRound(cp, makeTransports(asked), rk as any);
        assert.equal(asked.length, 1);
        assert.ok(asked[0].messages[0].content.includes(hostile), `${rk} hostile payload corrupted in standing`);
        if (rk !== 'D2') assert.ok(asked[0].messages.at(-1).content.includes(hostile), `${rk} hostile payload corrupted in user`);

        // Empty-data render must leave 0 unreplaced {{ tokens.
        const askedEmpty: any[] = [];
        const cpEmpty = makeCheckpointAt(`ROUND_${rk}`, side, {
          rule: true,
          guards: '',
          conclusions: '',
          tensions: '',
          rounds: { CR1: '', DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' },
        });
        await stageSingleRound(cpEmpty, makeTransports(askedEmpty), rk as any);
        assert.ok(!/\{\{/.test(askedEmpty[0].messages[0].content), `${rk} unreplaced {{ in empty standing`);
        assert.ok(!/\{\{/.test(askedEmpty[0].messages.at(-1).content), `${rk} unreplaced {{ in empty user`);
      }
    }
  });
});

test('GATE-K (WALL-21137 k): independent node:crypto disk re-hash of all PROMPT_SUMS rows, dated orders, and static file hygiene', () => {
  const ORDER_RE = /\d{4}-\d{2}-\d{2} \d{2}:\d{2} C[SD]T: "[^"]{10,}"/;
  const expectedLockedCount = Object.values(LOCKED_FILES).reduce(
    (acc, mod) => acc + Object.values(mod).filter(v => typeof v !== 'function').length,
    0,
  );
  assert.equal(PROMPT_SUMS.length, expectedLockedCount, `PROMPT_SUMS length ${PROMPT_SUMS.length} != locked exports ${expectedLockedCount}`);
  assert.ok(PROMPT_SUMS.length >= 39, `unexpected PROMPT_SUMS length ${PROMPT_SUMS.length}`);
  for (const row of PROMPT_SUMS) {
    assert.match(row.sha256, /^[0-9a-f]{64}$/, row.name);
    assert.match(row.order, ORDER_RE, `${row.file} ${row.name} order format`);
    if (!(row.file in LOCKED_FILES)) continue;
    const val = LOCKED_FILES[row.file][row.name];
    assert.notEqual(val, undefined, `missing export ${row.file} ${row.name}`);
    const text = typeof val === 'string' ? val : JSON.stringify(val);
    assert.equal(nodeSha(text), row.sha256, `independent sha256 mismatch on ${row.file} ${row.name}`);
  }
  for (const rel of Object.keys(LOCKED_FILES)) {
    const raw = readEngine(rel);
    assert.ok(!raw.includes('\r'), `${rel} has CR`);
    assert.ok(!/[\u2013\u2014]/.test(raw), `${rel} has em/en dash`);
    const stripped = raw.replace(/"(?:[^"\\]|\\.)*"/g, '""');
    assert.ok(!/^\s*(?:import|export \*|export \{)/m.test(stripped), `${rel} has import/re-export`);
    assert.ok(!/\b(?:import|require)\s*\(|\b(?:process|Deno|globalThis)\b/.test(stripped), `${rel} reads runtime/env`);
  }
});

test('WALL-21173 E PROBE: earlier-round conversation_history boundary (checkSentPage scope vs checkSentAgain full-history lock)', async () => {
  await withSwitchValues('LIVE_ON', async () => {
    for (const side of ['C', 'D'] as const) {
      const roundKey = `${side}3` as 'C3' | 'D3';
      const histKey = side === 'C' ? 'challenger' : 'defender';
      const cp = makeCheckpointAt(`ROUND_${roundKey}`, side, { rule: true });
      cp.conversation_history = {
        defender: [],
        challenger: [],
        [histKey]: [
          { role: 'user', content: 'PRIOR_ROUND_USER_PAGE' },
          { role: 'assistant', content: 'PRIOR_ROUND_ASSISTANT_REPLY' },
        ],
      };

      // 1. Baseline multi-turn send with 5 messages ([system, posture_user, hist_user, hist_asst, current_user]).
      const askedOk: any[] = [];
      const afterOk = await stageSingleRound(cp, makeTransports(askedOk, 'I am the Debate Oracle.'), roundKey);
      assert.equal(askedOk.length, 1, `${roundKey} baseline call`);
      assert.equal(askedOk[0].messages.length, 5, `${roundKey} expected 5 messages with earlier history`);
      assert.equal(askedOk[0].messages[2].content, 'PRIOR_ROUND_USER_PAGE');
      assert.ok(afterOk.pending_round_retry, `${roundKey} should trigger retry for checkSentAgain probe`);

      // 2. Documented WALL-21173 E boundary: mutating an earlier history turn in conversation_history is NOT rejected by checkSentPage today
      //    because checkSentPage checks messages[0] (standing), messages[1] (posture), and messages[last] (current round) only.
      //    When WALL-21173 E is closed in a later commit, flip this assertion to assert.rejects(/PROMPT LOCK:/).
      const cpTamperedHist = structuredClone(cp);
      cpTamperedHist.conversation_history[histKey][0].content = 'TAMPERED_EARLIER_ROUND_PAGE';
      const askedHist: any[] = [];
      await stageSingleRound(cpTamperedHist, makeTransports(askedHist), roundKey);
      assert.equal(askedHist.length, 1, `${roundKey} WALL-21173 E boundary changed: checkSentPage now inspects earlier history`);
      assert.equal(askedHist[0].messages[2].content, 'TAMPERED_EARLIER_ROUND_PAGE');

      // 3. Returned round (ROUND_*B): mutating that SAME earlier history turn IS caught by checkSentAgain (sumOfMessages hashes all turns).
      const cpBadRetry = structuredClone(afterOk);
      cpBadRetry.pending_round_retry!.call_messages[2].content = 'TAMPERED_EARLIER_ROUND_PAGE';
      const askedRetry: any[] = [];
      await assert.rejects(
        stageSingleRoundRetry(cpBadRetry, makeTransports(askedRetry, 'ok', true), roundKey),
        new RegExp(`PROMPT LOCK: ROUND_${roundKey}B`),
      );
      assert.equal(askedRetry.length, 0, `${roundKey}B leaked LLM call on earlier-history tamper`);
    }
  });
});
