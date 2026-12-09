/**
 * Phase 18 -- Wave L (`debate-engine-ts v0.21.0`) PART B Verification Suite
 *
 * Covers the four Part B items of the #2418 spec (owner: builder-2), all offline:
 * - WL-B1 (`BUG-TS9-ENFORCER-FOUR-LAYERS`, P0, ASK 427): symmetric RULE FOUR-LAYER PROOF in the
 *   Judge Enforcer prompt (Rulings 382/383 neutral), four-layer reason parsing, and the deterministic
 *   `checkEnforcerFourLayerDisagree` gate inside `runEnforcerAudit` (Run 9 row 76462 prose DISAGREE is
 *   HELD and never reaches Send-Back; valid four-layer DISAGREEs pass for BOTH sides; pkgES2 cannot
 *   resurrect an E-4L hold).
 * - WL-B2 (`BUG-TS9-ZAI-540S`, P0): ALT_JUDGE uses the 660s primary timeout; streaming pre-header
 *   watchdog retries a header stall; a tight stepDeadlineMs stays non-retryable step_deadline_exceeded
 *   (DEF-WK-1); outer-timeout abort logs stream telemetry; `chunks >= reasoning_chunks` (WALL-14998 #12);
 *   non-streaming families never arm the pre-header watchdog.
 * - WL-B3 (`BUG-TS9-ANTHROPIC-FUM-CACHE`, P1): terminal-tail Anthropic stage marks the penultimate turn.
 * - WL-B4 (`BUG-TS9-STALE-TAIL`, P2): real Run 9 ergo 1392 / sol 1391 judgment replays.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

import { normalizeFourLayerWhy, parseFourLayerWhy } from '../core/enforcer_parse.ts';
import {
  checkEnforcerFourLayerDisagree,
  ENFORCER_FOUR_LAYER_HOLD_PREFIX,
  runEnforcerAudit,
  syncPostSendBackJudgmentLines,
  type JudgeEnforcerExtractedItem,
} from '../core/panel_pipeline.ts';
import { runEs2Adjudicate } from '../handlers/enforcer_resend.ts';
import { ENFORCER_WHY_LOG_SLICE, PANEL_PRIMARY_CALL_TIMEOUT_MS } from '../orchestrator/stages_panel.ts';
import {
  createLiveLlmTransport,
  DEFAULT_PROVIDER_URLS,
  DEFAULT_SSE_HEADERS_TIMEOUT_MS,
} from '../orchestrator/transports.ts';
import { JUDGE_ENFORCER_RULES, REREAD_HEAD } from '../prompts/panel_prompts.ts';
import { sanitizeProviderRequest } from '../schemas/provider_adapter.ts';
import type { JudgeSeatOutcome } from '../orchestrator/types.ts';

const ENGINE_ROOT = path.resolve(import.meta.dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '../../..');
const RUN9_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts9');
const HAVE_RUN9 = fs.existsSync(path.join(RUN9_DIR, 'debate_result.json'));

function loadRun9RoundsText(): string {
  const raw = JSON.parse(fs.readFileSync(path.join(RUN9_DIR, 'debate_result.json'), 'utf8'));
  const r = Array.isArray(raw) ? raw[0] : raw;
  return ['claude_r1', 'claude_r2', 'engine_r1', 'engine_r2', 'engine_r3', 'challenger_r3', 'defender_r4', 'challenger_r4']
    .map(k => String(r[k] || ''))
    .join('\n\n');
}

function loadRun9Judgment(id: number): string {
  const rows = JSON.parse(fs.readFileSync(path.join(RUN9_DIR, 'debate_judgments.json'), 'utf8')) as Array<{ id: number; verdict_raw: string }>;
  const row = rows.find(r => Number(r.id) === id);
  assert.ok(row, `Run 9 judgment ${id} present`);
  return row!.verdict_raw;
}

function loadRun9EnforcerRow(id: number): Record<string, unknown> {
  const rows = JSON.parse(fs.readFileSync(path.join(RUN9_DIR, 'debate_enforcer_log.json'), 'utf8')) as Array<Record<string, unknown>>;
  const row = rows.find(r => Number(r.id) === id);
  assert.ok(row, `Run 9 enforcer row ${id} present`);
  return row!;
}

function seat(seatName: string, raw: string): JudgeSeatOutcome {
  return { seat: seatName, raw_text: raw, removed: false, drv_items: [] } as unknown as JudgeSeatOutcome;
}

// ============================================================================
// WL-B1: Enforcer four-layer proof (prompt, parser, gate)
// ============================================================================

test('WL-B1a: JUDGE_ENFORCER_RULES + REREAD_HEAD carry a symmetric RULE FOUR-LAYER PROOF with 0 corpus/topic leaks and 0 em/en dashes', () => {
  assert.ok(JUDGE_ENFORCER_RULES.includes('RULE FOUR-LAYER PROOF'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('for either side alike'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('An AGREE or NO ANSWER line stays one short sentence.'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('[L1] is required; at least one of [L2] or [L3] is required; [L4] is required.'));
  assert.ok(JUDGE_ENFORCER_RULES.includes('for DISAGREE, the four-layer proof on this line'));
  for (const rule of ['E-ANS', 'E-COL', 'E-PREM', 'E-HOLD', 'E-RES', 'E-KEY']) {
    assert.ok(JUDGE_ENFORCER_RULES.slice(JUDGE_ENFORCER_RULES.indexOf('RULE FOUR-LAYER PROOF')).includes(rule), `four-layer rule names ${rule}`);
  }
  assert.ok(REREAD_HEAD.includes('A DISAGREE carries the RULE FOUR-LAYER PROOF on its line'));
  // Rulings 382/383: the same neutrality scans phase15 WI-2 runs on these surfaces.
  const DOCTRINAL_NEUT_RX = /\b(?:DG-(?!61\b)\d+|drift_guards|kb_sights|kb_conclusions|Lo-ammi|Hellenistai|Biological Father)\b/i;
  const TOPIC_LEAK_RX = /\b(?:Sight\s+\d+|DG-\d+|Joseph|Mary|David|virgin|synerchomai|almah)\b/i;
  for (const [label, txt] of [['JUDGE_ENFORCER_RULES', JUDGE_ENFORCER_RULES], ['REREAD_HEAD', REREAD_HEAD]] as const) {
    assert.ok(!DOCTRINAL_NEUT_RX.test(txt), `${label} doctrinal leak`);
    assert.ok(!TOPIC_LEAK_RX.test(txt), `${label} topic leak`);
    assert.ok(!/[\u2014\u2013]/.test(txt), `${label} em/en dash`);
    assert.ok(!/\bdefender\b[^.]{0,80}\bonly\b|\bchallenger\b[^.]{0,80}\bonly\b/i.test(txt.slice(txt.indexOf('RULE FOUR-LAYER PROOF'))), `${label} one-sided wording`);
  }
});

test('WL-B1b: parseFourLayerWhy strips stray markdown around tags and accepts | or ; separators', () => {
  const raw = '**[L1]** Genesis 2:24 "they shall be one flesh"; **[L2]** dabaq (H1692) cling; [ L3 ] Matthew 19:5 "shall cleave to his wife" | __[L4]__ the cleaving is joined to the wife so the grade cannot stand.';
  const norm = normalizeFourLayerWhy(raw);
  assert.ok(!norm.includes('**') && !norm.includes('__'));
  const p = parseFourLayerWhy(raw);
  assert.equal(p.l1, 'Genesis 2:24 "they shall be one flesh"');
  assert.deepEqual(p.l2, ['dabaq (H1692) cling']);
  assert.deepEqual(p.l3, ['Matthew 19:5 "shall cleave to his wife"']);
  assert.equal(p.l4, 'the cleaving is joined to the wife so the grade cannot stand.');
  const none = parseFourLayerWhy('plain prose with no tags');
  assert.equal(none.l1, null);
  assert.equal(none.l4, null);
});

test('WL-B1c: Run 9 row 76462 (GPT-6.2 Sol bare-prose DISAGREE on E-PREM) is HELD (E-4L) and never pushed to Send-Back', { skip: !HAVE_RUN9 }, () => {
  const roundsText = loadRun9RoundsText();
  const row = loadRun9EnforcerRow(76462);
  const flagged = String(row.flagged_line);
  const responseLine = String(row.response_line);
  assert.match(responseLine, /^P5\.1 -- DISAGREE -- RIGHT: SPARED -- /);
  const item: JudgeEnforcerExtractedItem = { id: 'P5.1', seat: 'sol', rule: 'E-PREM', line: flagged };
  const audit = runEnforcerAudit(
    [seat('sol', flagged)],
    [item],
    `ENFORCER: ${responseLine}`,
    'ODV1-mxgaf2ge-9sp1q2kb',
    'panel',
    roundsText,
    { skipDeterministicScans: true, skipKs3Followup: true },
  );
  assert.equal(audit.disagreements.length, 0, '76462 must not reach Send-Back');
  const log = audit.logs.find(l => l.item === 'P5.1');
  assert.ok(log);
  assert.equal(log!.cure_status, 'HELD');
  assert.ok(String(log!.cure_reason).startsWith(ENFORCER_FOUR_LAYER_HOLD_PREFIX), String(log!.cure_reason));
  // All 46 Run 9 DISAGREE reasons were plain prose: every one fails the gate.
  const rows = JSON.parse(fs.readFileSync(path.join(RUN9_DIR, 'debate_enforcer_log.json'), 'utf8')) as Array<Record<string, unknown>>;
  const dis = rows.filter(
    r => r.kind === 'enforcer_check' && / -- DISAGREE -- /.test(String(r.response_line || '')) &&
      ['E-ANS', 'E-COL', 'E-PREM', 'E-HOLD', 'E-RES', 'E-KEY'].includes(String(r.rule)),
  );
  assert.ok(dis.length >= 40, `Run 9 DISAGREE rows: ${dis.length}`);
  for (const d of dis) {
    const why = String(d.response_line).replace(/^\S+ -- DISAGREE -- (?:RIGHT: [A-Z ]+? -- )?/, '');
    assert.equal(checkEnforcerFourLayerDisagree(why, String(d.rule), roundsText).ok, false, `row ${d.id} prose must not pass`);
  }
});

test('WL-B1d: symmetric valid four-layer DISAGREE passes for a DEFENDER-side and a CHALLENGER-side grade; AGREE stays a short sentence', { skip: !HAVE_RUN9 }, () => {
  const roundsText = loadRun9RoundsText();
  const defLine = 'D6 vs C2 (Matthew 1:18): DEFENDER LINK BROKEN -- sample adverse grade against the defender';
  const chalLine = 'D2 vs C1 (Romans 1:3): CHALLENGER LINK BROKEN -- sample adverse grade against the challenger';
  const agreeLine = 'ANSWER CHECK: Romans 1:3 -- [CR3] -- MEANS: sample -- ANSWER: sample -- MEETS';
  const items: JudgeEnforcerExtractedItem[] = [
    { id: 'B1.1', seat: 'sol', rule: 'E-COL', line: defLine },
    { id: 'B2.1', seat: 'sol', rule: 'E-COL', line: chalLine },
    { id: 'S3.1', seat: 'sol', rule: 'E-ANS', line: agreeLine, grade: 'MEETS' },
  ];
  const reply = [
    'ENFORCER: B1.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Matthew 1:24 "took unto him his wife" | [L2] synerchomai (G4905) to convene or cohabit | [L3] Acts 21:22 "the multitude must needs come together" | [L4] the record gives both senses of coming together, so the break does not exclude the defender link.',
    'ENFORCER: B2.1 -- DISAGREE -- RIGHT: UNDERDETERMINED -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Galatians 4:4 "made of a woman" | [L4] both rows stand in the record and the break does not weigh them together against the challenger link.',
    'ENFORCER: S3.1 -- AGREE -- RIGHT: MEETS -- The answer quotes the verse words that fit.',
  ].join('\n');
  const audit = runEnforcerAudit(
    [seat('sol', [defLine, chalLine, agreeLine].join('\n'))],
    items,
    reply,
    'ODV1-test',
    'panel',
    roundsText,
    { skipDeterministicScans: true, skipKs3Followup: true },
  );
  assert.deepEqual(audit.disagreements.map(d => d.id).sort(), ['B1.1', 'B2.1'], 'both sides pass alike');
  assert.equal(audit.logs.find(l => l.item === 'S3.1')?.cure_status, 'AGREE');
  for (const id of ['B1.1', 'B2.1']) {
    assert.match(String(audit.logs.find(l => l.item === id)?.cure_reason), /^ENFORCER DISAGREE \(right: UNDERDETERMINED\)/);
  }
});

test('WL-B1e: gate fail cases (verse absent from the record, quote absent, no L2/L3, short L4) are HELD; exempt rules pass; E-REREAD is gated', { skip: !HAVE_RUN9 }, () => {
  const rt = loadRun9RoundsText();
  const good = '[L1] Matthew 1:24 "took unto him his wife" | [L3] Acts 21:22 "the multitude must needs come together" | [L4] the record gives both senses so the adverse grade does not follow.';
  assert.equal(checkEnforcerFourLayerDisagree(good, 'E-COL', rt).ok, true);
  assert.equal(checkEnforcerFourLayerDisagree(good, 'E-REREAD', rt).ok, true);

  const absentVerse = checkEnforcerFourLayerDisagree(
    '[L1] Revelation 3:7 "he that hath the key" | [L3] Acts 21:22 "the multitude must needs come together" | [L4] the record gives both senses so the adverse grade does not follow.',
    'E-PREM',
    rt,
  );
  assert.equal(absentVerse.ok, false);
  assert.ok(absentVerse.missing.some(m => /Revelation 3:7 not in the record/.test(m)), absentVerse.reason);
  assert.ok(absentVerse.reason.startsWith(ENFORCER_FOUR_LAYER_HOLD_PREFIX));

  const absentQuote = checkEnforcerFourLayerDisagree(
    '[L1] Matthew 1:24 "words that are nowhere in these rounds" | [L3] Acts 21:22 "the multitude must needs come together" | [L4] the record gives both senses so the adverse grade does not follow.',
    'E-COL',
    rt,
  );
  assert.equal(absentQuote.ok, false);
  assert.ok(absentQuote.missing.includes('[L1] quoted words do not stand in the record'));

  const noLower = checkEnforcerFourLayerDisagree(
    '[L1] Matthew 1:24 "took unto him his wife" | [L4] the record gives both senses so the adverse grade does not follow.',
    'E-HOLD',
    rt,
  );
  assert.equal(noLower.ok, false);
  assert.ok(noLower.missing.includes('no counted [L2] or [L3] from the record'));

  const sameVerseL3 = checkEnforcerFourLayerDisagree(
    '[L1] Matthew 1:24 "took unto him his wife" | [L3] Matthew 1:24 "took unto him his wife" | [L4] the record gives both senses so the adverse grade does not follow.',
    'E-KEY',
    rt,
  );
  assert.equal(sameVerseL3.ok, false, '[L3] must be a distinct verse from [L1]');

  const shortL4 = checkEnforcerFourLayerDisagree(
    '[L1] Matthew 1:24 "took unto him his wife" | [L3] Acts 21:22 "the multitude must needs come together" | [L4] so wrong.',
    'E-RES',
    rt,
  );
  assert.equal(shortL4.ok, false);
  assert.ok(shortL4.missing.includes('[L4] absent or under 6 words'));

  const l2Only = checkEnforcerFourLayerDisagree(
    '[L1] Matthew 1:24 "took unto him his wife" | [L2] synerchomai (G4905) convene | [L4] the record gives both senses so the adverse grade does not follow.',
    'E-ANS',
    rt,
  );
  assert.equal(l2Only.ok, true, '[L2] alone satisfies the lower-layer requirement');

  for (const exempt of ['E-VOID', 'K-W', 'K-S3']) {
    const r = checkEnforcerFourLayerDisagree('bare prose', exempt, rt);
    assert.equal(r.ok, true);
    assert.equal(r.exempt, true);
  }
  assert.equal(ENFORCER_WHY_LOG_SLICE, 900, 'E-REREAD reason slice raised 500 -> 900');
});

test('WL-B1f: pkgES2 adjudication cannot resurrect an E-4L-held E-ANS row', () => {
  const flagged = 'ANSWER CHECK: Romans 1:3 -- [CR3] -- MEANS: x -- ANSWER: y -- MEETS';
  const heldReason = `${ENFORCER_FOUR_LAYER_HOLD_PREFIX}: [L1] absent: prose reason`;
  const rows = [
    { seat: 'sol', rule: 'E-ANS', item: 'S9.1', flagged_line: flagged, cure_status: 'HELD', cure_reason: heldReason },
  ];
  const adj = runEs2Adjudicate({
    scope: 'panel',
    s2_build: [{ ids: [{ id: 'S9.1', seat: 'sol', item: 'S9.1', rule: 'E-ANS', flagged_line: flagged }] }],
    s2_responses: [{ choices: [{ message: { content: 'ENFORCER: S9.1 -- DISAGREE -- RIGHT: MISSES -- second sample' } }] }],
    rows,
  });
  assert.equal(adj.rows[0].cure_status, 'HELD');
  assert.equal(adj.rows[0].cure_reason, heldReason);
});

// ============================================================================
// WL-B2: Z.AI 540s / pre-header watchdog / outer-timeout telemetry / chunk counter
// ============================================================================

const enc = new TextEncoder();
const sseOk = (text: string) =>
  `data: ${JSON.stringify({ id: 'z1', model: 'glm-5.4', choices: [{ index: 0, delta: { content: text }, finish_reason: 'stop' }] })}\n\ndata: [DONE]\n\n`;

function captureConsole(): { warns: string[]; logs: string[]; restore: () => void } {
  const warns: string[] = [];
  const logs: string[] = [];
  const ow = console.warn;
  const ol = console.log;
  console.warn = (...a: unknown[]) => { warns.push(a.map(String).join(' ')); };
  console.log = (...a: unknown[]) => { logs.push(a.map(String).join(' ')); };
  return { warns, logs, restore: () => { console.warn = ow; console.log = ol; } };
}

test('WL-B2a: ALT_JUDGE first judge call uses PANEL_PRIMARY_CALL_TIMEOUT_MS (660s, under the 720s step budget)', () => {
  const src = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator', 'stages_panel.ts'), 'utf8');
  const start = src.indexOf('export async function stageAltJudge(');
  assert.ok(start > 0);
  const body = src.slice(start, start + 9000);
  const firstCall = body.slice(body.indexOf('callJudgeWithEmptyRetry('), body.indexOf('callJudgeWithEmptyRetry(') + 700);
  assert.ok(/timeoutMs:\s*PANEL_PRIMARY_CALL_TIMEOUT_MS/.test(firstCall), 'ALT_JUDGE timeoutMs must be PANEL_PRIMARY_CALL_TIMEOUT_MS');
  assert.ok(!/timeoutMs:\s*PANEL_CALL_TIMEOUT_MS\b/.test(firstCall));
  assert.ok(PANEL_PRIMARY_CALL_TIMEOUT_MS <= 660_000 && PANEL_PRIMARY_CALL_TIMEOUT_MS < 720_000);
  assert.equal(DEFAULT_SSE_HEADERS_TIMEOUT_MS, 180_000);
});

test('WL-B2b: streaming pre-header stall aborts at headersTimeoutMs, is retryable past noRetryAbortThresholdMs, and recovers on attempt 2', async () => {
  const cap = captureConsole();
  try {
    let attempts = 0;
    const llm = createLiveLlmTransport({
      fetchImpl: (async (_u: RequestInfo | URL, init?: RequestInit) => {
        attempts++;
        if (attempts === 1) {
          return await new Promise<Response>((_res, rej) => {
            init?.signal?.addEventListener('abort', () => rej(Object.assign(new Error('This operation was aborted'), { name: 'AbortError' })));
          });
        }
        return new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(enc.encode(sseOk('PRE_HEADER_RECOVERED'))); c.close(); } }), {
          status: 200,
          headers: { 'content-type': 'text/event-stream' },
        });
      }) as typeof fetch,
      headersTimeoutMs: 60,
      idleTimeoutMs: 5_000,
      noRetryAbortThresholdMs: 20, // pre-header abort at 60ms is past this cap, so the SSE bypass must apply
      timeoutMs: 10_000,
      maxTries: 3,
      waitBetweenTriesMs: 5,
      endpoints: { zai: { url: DEFAULT_PROVIDER_URLS.zai, apiKey: 'zai-key' } },
    });
    const res = await llm.call({ stage: 'ALTERNATE_PASS_1_JUDGE', seat: 'glm54', fam: 'zai', model: 'z-ai/glm-5.4', messages: [{ role: 'user', content: 'judge' }] });
    assert.equal(attempts, 2);
    assert.equal(res.text, 'PRE_HEADER_RECOVERED');
    assert.ok(cap.warns.some(w => w.includes('provider_pre_header_timeout') && w.includes('headers_timeout_ms=60')));
  } finally {
    cap.restore();
  }
});

test('WL-B2c: pre-header stall with stepDeadlineMs nearer than headersTimeoutMs stays non-retryable step_deadline_exceeded (attempts=1, DEF-WK-1)', async () => {
  const cap = captureConsole();
  try {
    let attempts = 0;
    const llm = createLiveLlmTransport({
      fetchImpl: (async (_u: RequestInfo | URL, init?: RequestInit) => {
        attempts++;
        return await new Promise<Response>((_res, rej) => {
          init?.signal?.addEventListener('abort', () => rej(Object.assign(new Error('This operation was aborted'), { name: 'AbortError' })));
        });
      }) as typeof fetch,
      headersTimeoutMs: 5_000,
      idleTimeoutMs: 5_000,
      timeoutMs: 10_000,
      maxTries: 3,
      waitBetweenTriesMs: 5,
      endpoints: { zai: { url: DEFAULT_PROVIDER_URLS.zai, apiKey: 'zai-key' } },
    });
    await assert.rejects(
      () => llm.call({ stage: 'ALT_JUDGE', seat: 'glm54', fam: 'zai', model: 'z-ai/glm-5.4', messages: [{ role: 'user', content: 'judge' }], stepDeadlineMs: Date.now() + 1_200 }),
      (err: Error) => /step_deadline_exceeded/i.test(err.message) && !/pre_header_timeout/i.test(err.message),
    );
    assert.equal(attempts, 1);
    assert.ok(!cap.warns.some(w => w.includes('provider_pre_header_timeout')));
  } finally {
    cap.restore();
  }
});

test('WL-B2d: outer attempt timeout during an open SSE stream logs provider_stream_outer_timeout_abort with telemetry (WALL-14980 N1)', async () => {
  const cap = captureConsole();
  try {
    const llm = createLiveLlmTransport({
      fetchImpl: (async (_u: RequestInfo | URL, init?: RequestInit) => {
        let timer: ReturnType<typeof setInterval> | null = null;
        const s = new ReadableStream<Uint8Array>({
          start(c) {
            timer = setInterval(() => {
              try {
                c.enqueue(enc.encode(`data: ${JSON.stringify({ id: 'z2', choices: [{ index: 0, delta: { reasoning_content: 'r' }, finish_reason: null }] })}\n\n`));
              } catch { /* closed */ }
            }, 30);
            init?.signal?.addEventListener('abort', () => {
              if (timer) clearInterval(timer);
              try { c.error(new Error('This operation was aborted')); } catch { /* ignore */ }
            });
          },
          cancel() { if (timer) clearInterval(timer); },
        });
        return new Response(s, { status: 200, headers: { 'content-type': 'text/event-stream' } });
      }) as typeof fetch,
      headersTimeoutMs: 5_000,
      idleTimeoutMs: 5_000,
      timeoutMs: 250,
      maxTries: 1,
      endpoints: { zai: { url: DEFAULT_PROVIDER_URLS.zai, apiKey: 'zai-key' } },
    });
    await assert.rejects(
      () => llm.call({ stage: 'ALT_JUDGE', seat: 'glm54', fam: 'zai', model: 'z-ai/glm-5.4', messages: [{ role: 'user', content: 'judge' }] }),
      (err: Error) => /outer attempt timeout/.test(err.message) && /content_chars=/.test(err.message) && /chunks=\d+/.test(err.message),
    );
    const w = cap.warns.find(x => x.includes('provider_stream_outer_timeout_abort'));
    assert.ok(w, 'outer-timeout telemetry logged');
    for (const k of ['ttft_ms=', 'chunks=', 'reasoning_chunks=', 'content_chars=', 'elapsed_ms=']) assert.ok(w!.includes(k), k);
  } finally {
    cap.restore();
  }
});

test('WL-B2e: chunks counts SSE events so chunks >= reasoning_chunks even when one network read carries many events (WALL-14998 #12)', async () => {
  const cap = captureConsole();
  try {
    const events = [
      ...[1, 2, 3].map(i => `data: ${JSON.stringify({ id: 'z3', choices: [{ index: 0, delta: { reasoning_content: `r${i}` }, finish_reason: null }] })}\n\n`),
      `data: ${JSON.stringify({ id: 'z3', choices: [{ index: 0, delta: { content: 'CHUNK_OK' }, finish_reason: 'stop' }] })}\n\n`,
      'data: [DONE]\n\n',
    ].join('');
    const llm = createLiveLlmTransport({
      fetchImpl: (async () =>
        new Response(new ReadableStream<Uint8Array>({ start(c) { c.enqueue(enc.encode(events)); c.close(); } }), {
          status: 200,
          headers: { 'content-type': 'text/event-stream' },
        })) as typeof fetch,
      idleTimeoutMs: 5_000,
      maxTries: 1,
      endpoints: { zai: { url: DEFAULT_PROVIDER_URLS.zai, apiKey: 'zai-key' } },
    });
    const res = await llm.call({ stage: 'ROUND_D1', seat: 'glm54', fam: 'zai', model: 'z-ai/glm-5.4', messages: [{ role: 'user', content: 'x' }] });
    assert.equal(res.text, 'CHUNK_OK');
    const done = cap.logs.find(l => l.includes('provider_stream_done'));
    assert.ok(done);
    const chunks = Number((done!.match(/ chunks=(\d+)/) || [])[1]);
    const rc = Number((done!.match(/reasoning_chunks=(\d+)/) || [])[1]);
    assert.equal(rc, 3);
    assert.equal(chunks, 4);
    assert.ok(chunks >= rc);
  } finally {
    cap.restore();
  }
});

test('WL-B2f: non-streaming families never arm the pre-header watchdog (slow JSON headers still succeed on attempt 1)', async () => {
  let attempts = 0;
  const llm = createLiveLlmTransport({
    fetchImpl: (async () => {
      attempts++;
      await new Promise(r => setTimeout(r, 120));
      return new Response(JSON.stringify({ id: 'o1', choices: [{ index: 0, message: { role: 'assistant', content: 'OPENAI_SLOW_OK' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1 } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }) as typeof fetch,
    headersTimeoutMs: 30,
    maxTries: 2,
    waitBetweenTriesMs: 5,
    endpoints: { openai: { url: DEFAULT_PROVIDER_URLS.openai, apiKey: 'oa-key' } },
  });
  const res = await llm.call({ stage: 'PANEL_JUDGING', seat: 'chatgpt', fam: 'openai', model: 'gpt-6.1-terra', messages: [{ role: 'user', content: 'x' }] });
  assert.equal(res.text, 'OPENAI_SLOW_OK');
  assert.equal(attempts, 1);
});

// ============================================================================
// WL-B3: Anthropic terminal-tail FUM cache placement
// ============================================================================

function countBreakpoints(req: Record<string, unknown>): number {
  let n = 0;
  const sys = Array.isArray(req.system) ? (req.system as Array<Record<string, unknown>>) : [];
  n += sys.filter(b => b && b.cache_control).length;
  for (const m of (req.messages as Array<{ content: unknown }>) || []) {
    if (Array.isArray(m.content)) n += (m.content as Array<Record<string, unknown>>).filter(b => b && b.cache_control).length;
  }
  return n;
}

test('WL-B3: ALTERNATE_PASS_2_CURE_FUM marks the penultimate turn (1h) plus system, leaves the final user turn unmarked, <= 4 breakpoints', () => {
  const messages = [
    { role: 'user', content: 'u0 debate record and posture' },
    { role: 'assistant', content: 'a1 judgment' },
    { role: 'user', content: 'u2 cure request' },
    { role: 'assistant', content: [{ type: 'text', text: 'a3 cure reply' }] },
    { role: 'user', content: 'u4 FUM follow-up' },
  ];
  const out = sanitizeProviderRequest({
    fam: 'anthropic',
    model: 'claude-opus-5-5',
    stage: 'ALTERNATE_PASS_2_CURE_FUM',
    body: { model: 'claude-opus-5-5', max_tokens: 4000, system: 'SYSTEM PROMPT TEXT', messages },
  });
  const req = out.req_body as Record<string, unknown>;
  assert.equal(out.is_terminal_tail, true);
  assert.equal(req.cache_control, undefined);
  const msgs = req.messages as Array<{ role: string; content: Array<Record<string, unknown>> | string }>;
  const pen = msgs[3].content as Array<Record<string, unknown>>;
  assert.deepEqual(pen[pen.length - 1].cache_control, { type: 'ephemeral', ttl: '1h' });
  const last = msgs[4].content;
  assert.ok(typeof last === 'string' || !(last as Array<Record<string, unknown>>).some(b => b.cache_control), 'final user turn unmarked');
  const sys = req.system as Array<Record<string, unknown>>;
  assert.deepEqual(sys[sys.length - 1].cache_control, { type: 'ephemeral', ttl: '1h' });
  assert.ok(countBreakpoints(req) <= 4);

  // String penultimate content is converted to a single marked text block.
  const out2 = sanitizeProviderRequest({
    fam: 'anthropic',
    model: 'claude-sonnet-5-5',
    stage: 'ALTERNATE_PASS_2_CURE_FUM',
    body: { model: 'claude-sonnet-5-5', max_tokens: 4000, system: 'S', messages: messages.map(m => ({ ...m, content: typeof m.content === 'string' ? m.content : 'a3 cure reply' })) },
  });
  const m2 = (out2.req_body as Record<string, unknown>).messages as Array<{ content: unknown }>;
  assert.deepEqual((m2[3].content as Array<Record<string, unknown>>)[0].cache_control, { type: 'ephemeral', ttl: '1h' });

  // Non-terminal stages keep the prior top-level cache_control path untouched.
  const out3 = sanitizeProviderRequest({
    fam: 'anthropic',
    model: 'claude-opus-5-5',
    stage: 'PANEL_JUDGING',
    body: { model: 'claude-opus-5-5', max_tokens: 4000, system: 'SYSTEM PROMPT TEXT', messages },
  });
  assert.deepEqual((out3.req_body as Record<string, unknown>).cache_control, { type: 'ephemeral', ttl: '1h' });
  assert.equal(out3.is_terminal_tail, false);
});

// ============================================================================
// WL-B4: stale tails on real Run 9 judgments
// ============================================================================

const STAMP_RE = /\s*\[superseded after send-back recompute \(pkgRCD\):[^\]]*\]/g;

test('WL-B4a: ergo 1392 L164 noun-phrase tail and L165 stale count are stamped; L15 KEYSTONE STANDS is not over-stamped; idempotent', { skip: !HAVE_RUN9 }, () => {
  const lines = loadRun9Judgment(1392).split('\n');
  assert.match(lines[163], /^DEFENDER CHAIN MARK: FOOTED -- .*D6's collision failure does not change/);
  assert.match(lines[164], /^CHALLENGER CHAIN MARK: FOOTED -- .*the four UNEXHIBITED grades/);
  assert.ok(lines[14].includes('[superseded after send-back recompute'), 'stored L15 carries the old over-stamp');
  lines[14] = lines[14].replace(STAMP_RE, '');
  const text = lines.join('\n');
  const res = syncPostSendBackJudgmentLines(text, { movedLinks: ['D6', 'C1', 'C6'] });
  const out = res.text.split('\n');
  assert.ok(!out[14].includes('[superseded after send-back recompute'), `L15 must not be over-stamped: ${out[14]}`);
  assert.ok(out[163].endsWith('[superseded after send-back recompute (pkgRCD): D6 is now UNDERDETERMINED; prior failure note no longer stands]'), out[163]);
  assert.ok(out[164].endsWith('[superseded after send-back recompute (pkgRCD): count is now 3]'), out[164]);
  const again = syncPostSendBackJudgmentLines(res.text, { movedLinks: ['D6', 'C1', 'C6'] });
  assert.equal(again.text.split('\n')[163], out[163]);
  assert.equal(again.text.split('\n')[164], out[164]);
});

test('WL-B4b: sol 1391 L136 "fails at collision P6" tail is still stamped after the change', { skip: !HAVE_RUN9 }, () => {
  const lines = loadRun9Judgment(1391).split('\n');
  assert.match(lines[135], /^DEFENDER CHAIN MARK: FOOTED -- .*fails at collision P6/);
  lines[135] = lines[135].replace(STAMP_RE, '');
  const res = syncPostSendBackJudgmentLines(lines.join('\n'), { movedLinks: ['D6'] });
  assert.ok(res.text.split('\n')[135].endsWith('[superseded after send-back recompute (pkgRCD): D6 is now UNDERDETERMINED; prior failure note no longer stands]'));
});

test('WL-B4c: nothing moved (N1) means the noun-phrase tail and the count tail stay unstamped; moving the links stamps them', () => {
  const synth = [
    'D6 vs C2 (Matthew 1:18): UNDERDETERMINED -- both links fit the quoted rows',
    'D1 vs C1 (Romans 1:3): UNDERDETERMINED -- both links fit the quoted rows',
    'CONCEDED LINKS: 0 -- Premises 1-6 are spared.',
    'CHALLENGER CONCEDED LINKS: 3 -- Premises 2, 4, 5 are UNEXHIBITED.',
    "DEFENDER CHAIN MARK: FOOTED -- D1-D6 each exhibit L1-L3; D6's collision failure does not change the fact that its construction was exhibited.",
    'CHALLENGER CHAIN MARK: FOOTED -- C1-C6 each exhibit L1-L3; the four UNEXHIBITED grades concern missing given facts.',
    'KEYSTONE: D6 -- STANDS -- D6 vs C2 is UNDERDETERMINED, so no collision or conceded-link rule breaks the keystone.',
  ].join('\n');
  const unmoved = syncPostSendBackJudgmentLines(synth, { movedLinks: [] });
  assert.ok(!unmoved.text.includes('[superseded after send-back recompute'), unmoved.text);
  const moved = syncPostSendBackJudgmentLines(synth, { movedLinks: ['D6', 'C1'] }).text.split('\n');
  assert.ok(moved[4].endsWith('D6 is now UNDERDETERMINED; prior failure note no longer stands]'), moved[4]);
  assert.ok(moved[5].endsWith('[superseded after send-back recompute (pkgRCD): count is now 3]'), moved[5]);
  assert.ok(!moved[6].includes('[superseded after send-back recompute'), `negated KEYSTONE must not be stamped: ${moved[6]}`);
});

// ============================================================================
// WL-B5: DEF-WL-1 & DEF-WL-2 adversarial regression probes (ADV-1a..1e, ADV-2a..2c)
// ============================================================================

test('WL-B5a (DEF-WL-1): Canonical KJV book extraction ignores leading prose words, normalizes Psalms?, and matches enclosing ranges & comma lists', () => {
  const rec = [
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" synerchomai (G4905)',
    'Matthew 1:24-25 "took unto him his wife: And knew her not till she had brought forth her firstborn son"',
    'Numbers 1:2, 18 "by the house of their fathers" bayith (H1004)',
    'Acts 2:30 "of the fruit of his loins, according to the flesh"',
    'Psalms 132:11 "Of the fruit of thy body will I set upon thy throne"',
  ].join('\n');

  // ADV-1a: leading "In" before Matthew 1:18
  const adv1a = checkEnforcerFourLayerDisagree(
    '[L1] In Matthew 1:18 "before they came together, she was found with child" | [L2] synerchomai (G4905) | [L4] the judge omitted the quoted timing clause in Matthew 1:18 so RIGHT: UNDERDETERMINED follows.',
    'E-COL',
    rec,
  );
  assert.equal(adv1a.ok, true, `ADV-1a must pass: ${adv1a.reason}`);

  // ADV-1b: leading "At" and "Also" before Numbers 1:2 and Acts 2:30
  const adv1b = checkEnforcerFourLayerDisagree(
    '[L1] At Numbers 1:2 "by the house of their fathers" | [L3] Also Acts 2:30 "of the fruit of his loins" | [L4] both quoted witnesses establish paternal house and loins so RIGHT: COUNTED follows.',
    'E-PREM',
    rec,
  );
  assert.equal(adv1b.ok, true, `ADV-1b must pass: ${adv1b.reason}`);

  // ADV-1c: Psalm 132:11 normalized against Psalms 132:11 in record
  const adv1c = checkEnforcerFourLayerDisagree(
    '[L1] Psalm 132:11 "Of the fruit of thy body will I set upon thy throne" | [L3] Acts 2:30 "of the fruit of his loins" | [L4] both quoted verses require bodily seed from David so RIGHT: STANDS follows.',
    'E-COL',
    rec,
  );
  assert.equal(adv1c.ok, true, `ADV-1c must pass: ${adv1c.reason}`);

  // ADV-1d: Matthew 1:25 matched against enclosing joined range Matthew 1:24-25 in record
  const adv1d = checkEnforcerFourLayerDisagree(
    '[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L3] Matthew 1:18 "before they came together" | [L4] reading the joined sentence bounds withholding after taking so RIGHT: UNDERDETERMINED follows.',
    'E-COL',
    rec,
  );
  assert.equal(adv1d.ok, true, `ADV-1d must pass: ${adv1d.reason}`);

  // ADV-1e: comma-listed verse Numbers 1:18 matched against "Numbers 1:2, 18" in record
  const adv1e = checkEnforcerFourLayerDisagree(
    '[L1] Read Numbers 1:18 "by the house of their fathers" | [L3] See Numbers 1:2 | [L4] both numbered verses place tribal house under the fathers so RIGHT: COUNTED follows.',
    'E-PREM',
    rec,
  );
  assert.equal(adv1e.ok, true, `ADV-1e must pass: ${adv1e.reason}`);
});

test('WL-B5b (DEF-WL-2): Fabricated Strongs numbers and stopword/prose-only [L2] segments cannot bypass E-4L', () => {
  const rec = [
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost"',
    'The defender quotes synerchomai (G4905) and Joseph is named.',
  ].join('\n');

  // ADV-2a: fabricated Strong's G99999 with English stopword "the" present in record -> MUST FAIL
  const adv2a = checkEnforcerFourLayerDisagree(
    '[L1] Matthew 1:18 "before they came together" | [L2] the Greek word bogusfake (G99999) means nothing | [L4] the judge misread this verse so RIGHT: UNDERDETERMINED follows from the quoted text.',
    'E-COL',
    rec,
  );
  assert.equal(adv2a.ok, false, 'ADV-2a fabricated Strongs G99999 must be HELD');
  assert.ok(adv2a.missing.some(m => m.includes('no counted [L2] or [L3]')));

  // ADV-2b: stopword + invented lexical term with no Strong's -> MUST FAIL
  const adv2b = checkEnforcerFourLayerDisagree(
    '[L1] Matthew 1:18 "before they came together" | [L2] the word inventedterm means whatever I claim | [L4] the judge misread this verse so RIGHT: UNDERDETERMINED follows from the quoted text.',
    'E-COL',
    rec,
  );
  assert.equal(adv2b.ok, false, 'ADV-2b stopword/invented lexical term must be HELD');

  // ADV-2c: invented headword mentioning a real record name after "applies to" -> MUST FAIL
  const adv2c = checkEnforcerFourLayerDisagree(
    '[L1] Matthew 1:18 "before they came together" | [L2] the word inventedterm applies to Joseph | [L4] the judge misread this verse so RIGHT: UNDERDETERMINED follows from the quoted text.',
    'E-COL',
    rec,
  );
  assert.equal(adv2c.ok, false, 'ADV-2c invented headword with trailing record word must be HELD');

  // Positive control: genuine non-Strong's lexical headword standing in record -> PASSES
  const adv2Pos = checkEnforcerFourLayerDisagree(
    '[L1] Matthew 1:18 "before they came together" | [L2] the Greek word synerchomai means to come together | [L4] the lexical range in the record allows taking under one roof so RIGHT: UNDERDETERMINED follows.',
    'E-COL',
    rec,
  );
  assert.equal(adv2Pos.ok, true, `real headword synerchomai must pass: ${adv2Pos.reason}`);
});
