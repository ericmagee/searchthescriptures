/**
 * Phase 79: Wave BJ Hotfix 13 Code-Only Plumbing (`B1`/`A1`/`A2`, `B3`/`A4`, `B7`/`A5`, `B8`/`A6`, `X3`, `BUG-TS72-2`).
 *
 * Strictly code-only offline verification (0 prompt edits, `deriveSeatOutcome` untouched):
 * - B1 / A1 / A2 / BUG-TS72-1 (`orchestrator/stages_panel.ts`):
 *   * `parseWaveBjJsonObject` repairs missing closing `}` on `"layers":{...}` before `,"reason":`
 *     (exact Meta Muse Ember 1.1 defect on real Run 72 row `100994`, recovering all 11/11 decisions:
 *     8 VETO + 3 APPROVE).
 *   * 1-shot format retry on unparseable `E-OVERSIGHT-FINAL` reply (`WAVE_BJ_OVERSIGHT_FINAL_FORMAT_RETRY`).
 *   * Fail-loud `cure_status: 'PARSE_FAIL'` (NEVER `'RECORDED'`) when `itemsToReview.length > 0`
 *     and non-empty reply still yields 0 parsed decisions.
 * - B3 / A4 (`orchestrator/stages_rounds.ts` `cecRev`):
 *   * Selects the verse-bearing sentence/line for `earlier_q` and `closing_q` and dedupes
 *     identical `(earlier_q, closing_q)` pairs (Run 72 `X11..X16` no longer repeat the same 600c paragraph).
 * - B7 / A5 (`core/panel_artifacts.ts` `buildGrantsLists` + `orchestrator/stages_rounds.ts` `harvestSideGrants`):
 *   * Unwraps 1 optional leading Markdown pipe cell (`| C1 | Granted: ... |`) + trailing pipe,
 *     recovering Run 72 `[CR2]`'s 3 table grants (`8` Defender grants total) while preserving
 *     `Granted by/in/from` and `oppTagRe` exclusions across BOTH own-form and opponent-form table rows.
 * - B8 / A6 (`core/verdict_ledger.ts` `extractDeclaredNarrowedLinkIds` + `validateJudgeLedger`):
 *   * Rejects `STANDS` with `UNREPORTED_NARROWING` when a side explicitly headed `LINK <k>: NARROWED TO:` /
 *     `D<k>: NARROWED TO:` / `C<k>: NARROWED TO:` (outside excluded opponent sections); reason is neutral
 *     between `NARROWED_SPARED` and `CONCEDED` (never steering to `NARROWED_SPARED`, zero `"load-bearing"`).
 * - X3 (`#4789` + `WALL-16351` item 2 -- `orchestrator/stages_rounds.ts` `harvestCloseEnforcerCandidates` #2-#6):
 *   * Opponent-quote guard covers EVERY line of the close regardless of section (both `[DR4]` L14
 *     and `[DR4]` L176 yield 0 Challenger `cecWvr` candidates, `[CR4]` L12 still yields Defender `cecWvr`,
 *     and the exact symmetric pair with sides exchanged behaves identically).
 * - BUG-TS72-2 (`orchestrator/stages_panel.ts`):
 *   * Populates non-empty `prompt_sent` on `E-CENTRAL-REF` and `E-OVERSIGHT-FINAL` `enforcer_log` rows
 *     (success, `PARSE_FAIL`, and `ERROR`).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildGrantsLists } from '../core/panel_artifacts.ts';
import {
  extractDeclaredNarrowedLinkIds,
  validateJudgeLedger,
  type CanonicalChecklist,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  harvestCloseEnforcerCandidates,
  harvestSideGrants,
} from '../orchestrator/stages_rounds.ts';
import {
  parseWaveBjJsonObject,
  stageEnforcers,
  stageSendbackRereadGate,
} from '../orchestrator/stages_panel.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const ts72CheckpointPath = path.join(REPO_ROOT, 'inputs', 'ts72', 'checkpoint.json');
const ts72EnforcerLogPath = path.join(REPO_ROOT, 'inputs', 'ts72', 'debate_enforcer_log.json');
assert.ok(fs.existsSync(ts72CheckpointPath), `Missing Run 72 checkpoint fixture at ${ts72CheckpointPath}`);
assert.ok(fs.existsSync(ts72EnforcerLogPath), `Missing Run 72 enforcer log fixture at ${ts72EnforcerLogPath}`);

const ts72Cp = JSON.parse(fs.readFileSync(ts72CheckpointPath, 'utf8')) as DebateCheckpoint;
const ts72Logs = JSON.parse(fs.readFileSync(ts72EnforcerLogPath, 'utf8')) as Array<Record<string, unknown>>;
const row100994 = ts72Logs.find(r => r.id === 100994);
assert.ok(row100994 && typeof row100994.full_reply === 'string', 'Run 72 row 100994 full_reply must exist');

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    console.log(`PASS: ${name}`);
    passed++;
  } catch (err) {
    console.error(`FAIL: ${name}`);
    console.error(err);
    failed++;
  }
}

function makeMockLlmResult(text: string) {
  return {
    text,
    ok: true,
    status: 200,
    finish_reason: 'stop',
    elapsed_ms: 42,
    usage: { prompt_tokens: 100, completion_tokens: 50, total_tokens: 150, cost_usd: 0.001 },
  };
}

function makeOversightFixtureCheckpoint(): DebateCheckpoint {
  const cp = structuredClone(ts72Cp);
  cp.enforcer_log = [];
  cp.call_costs = [];
  cp.wave_bj_phase = 'RECON_DONE';
  // Ensure deterministic adverse items exist for oversight review even if stored cp had post-oversight state.
  const firstJudge = cp.panel_judgments.find(j => !j.removed && j.verdict_ledger);
  assert.ok(firstJudge && firstJudge.verdict_ledger, 'Run 72 must have seated judge with verdict_ledger');
  if (firstJudge.verdict_ledger.answer_checks.length > 0) {
    firstJudge.verdict_ledger.answer_checks[0].grade = 'MISSES';
  }
  return cp;
}

// ============================================================================
// 1. B1 / A1 / A2 / BUG-TS72-1: Oversight JSON brace-repair + retry + PARSE_FAIL
// ============================================================================

await test('B1.1: parseWaveBjJsonObject repairs real Run 72 row 100994 (11/11 decisions: 8 VETO + 3 APPROVE)', () => {
  const raw = String(row100994!.full_reply);
  // Confirm raw JSON is indeed broken without repair
  assert.throws(() => JSON.parse(raw), 'Raw Run 72 row 100994 must fail strict JSON.parse');

  const parsed = parseWaveBjJsonObject(raw);
  assert.ok(parsed && Array.isArray(parsed.decisions), 'Repaired object must expose decisions array');
  const decs = parsed.decisions as Array<Record<string, unknown>>;
  assert.equal(decs.length, 11, `Expected all 11 decisions recovered, got ${decs.length}`);

  const vetos = decs.filter(d => String(d.verdict).toUpperCase() === 'VETO');
  const approves = decs.filter(d => String(d.verdict).toUpperCase() === 'APPROVE');
  assert.equal(vetos.length, 8, `Expected 8 VETO decisions, got ${vetos.length}`);
  assert.equal(approves.length, 3, `Expected 3 APPROVE decisions, got ${approves.length}`);

  for (const d of decs) {
    assert.ok(typeof d.seat === 'string' && d.seat.length > 0, 'Every decision must have seat');
    assert.ok(typeof d.item_id === 'string' && d.item_id.length > 0, 'Every decision must have item_id');
    const layers = d.layers as Record<string, unknown>;
    assert.ok(layers && typeof layers === 'object', `Decision ${d.seat}:${d.item_id} must preserve layers`);
    assert.ok(typeof layers.l1 === 'string' && layers.l1.length > 0, `Decision ${d.seat}:${d.item_id} must preserve l1`);
    assert.ok(typeof layers.l4 === 'string' && layers.l4.length > 0, `Decision ${d.seat}:${d.item_id} must preserve l4`);
    assert.ok(typeof d.reason === 'string' && d.reason.length > 0, `Decision ${d.seat}:${d.item_id} must preserve reason`);
  }
});

await test('B1.2 + BUG-TS72-2: E-OVERSIGHT-FINAL recovers raw Run 72 row 100994 on pass 1 without retry and stores prompt_sent', async () => {
  const cp = makeOversightFixtureCheckpoint();
  const seenStages: string[] = [];
  const transports: OrchestratorTransports = {
    llm: {
      call: async req => {
        seenStages.push(req.stage);
        return makeMockLlmResult(String(row100994!.full_reply));
      },
    },
    kjv: {
      fetchVerses: async () => new Map(),
    },
  } as unknown as OrchestratorTransports;

  const out = await stageSendbackRereadGate(cp, transports);
  assert.deepEqual(seenStages, ['WAVE_BJ_OVERSIGHT_FINAL'], 'Brace-repair should recover on pass 1 without format retry');
  const ovLog = out.enforcer_log.find(e => e.rule === 'E-OVERSIGHT-FINAL');
  assert.ok(ovLog, 'Expected E-OVERSIGHT-FINAL log row');
  assert.equal(ovLog.cure_status, 'RECORDED');
  assert.match(ovLog.cure_reason, /emitted 11 decisions across/i);
  assert.ok(typeof ovLog.prompt_sent === 'string' && ovLog.prompt_sent.length > 100, 'E-OVERSIGHT-FINAL must store non-empty prompt_sent');
  assert.ok(ovLog.prompt_sent.includes('FINAL ITEMS FOR OVERSIGHT REVIEW:'), 'prompt_sent must include FINAL ITEMS FOR OVERSIGHT REVIEW');
  assert.ok(ovLog.prompt_sent.includes('THE GRANTS LISTS'), 'prompt_sent must include THE GRANTS LISTS');
});

await test('B1.3: E-OVERSIGHT-FINAL runs 1-shot format retry on unparseable prose and recovers when retry returns valid JSON', async () => {
  const cp = makeOversightFixtureCheckpoint();
  const firstJudge = cp.panel_judgments.find(j => !j.removed && j.verdict_ledger)!;
  const firstV = firstJudge.verdict_ledger!.answer_checks[0].id;
  const seenStages: string[] = [];
  const transports: OrchestratorTransports = {
    llm: {
      call: async req => {
        seenStages.push(req.stage);
        if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
          return makeMockLlmResult('Sorry, here is prose instead of JSON: VETO on everything.');
        }
        return makeMockLlmResult(
          JSON.stringify({
            decisions: [
              {
                seat: firstJudge.seat,
                item_id: firstV,
                verdict: 'APPROVE',
                layers: {
                  l1: 'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
                  l2: 'ginosko (G1097, to know)',
                  l3: 'Luke 1:35 "The Holy Ghost shall come upon thee"',
                  l4: 'Valid four-layer approval.',
                },
                reason: 'Recovered on format retry.',
              },
            ],
          }),
        );
      },
    },
    kjv: { fetchVerses: async () => new Map() },
  } as unknown as OrchestratorTransports;

  const out = await stageSendbackRereadGate(cp, transports);
  assert.deepEqual(
    seenStages,
    ['WAVE_BJ_OVERSIGHT_FINAL', 'WAVE_BJ_OVERSIGHT_FINAL_FORMAT_RETRY'],
    'Expected 1-shot format retry after unparseable pass 1',
  );
  const ovLog = out.enforcer_log.find(e => e.rule === 'E-OVERSIGHT-FINAL');
  assert.ok(ovLog);
  assert.equal(ovLog.cure_status, 'RECORDED');
  assert.match(ovLog.cure_reason, /recovered via 1-shot format retry/i);
  assert.ok(ovLog.prompt_sent && ovLog.prompt_sent.length > 100);
});

await test('B1.4 (A2): E-OVERSIGHT-FINAL logs cure_status=PARSE_FAIL (NEVER RECORDED) if retry still yields 0 decisions', async () => {
  const cp = makeOversightFixtureCheckpoint();
  const seenStages: string[] = [];
  const transports: OrchestratorTransports = {
    llm: {
      call: async req => {
        seenStages.push(req.stage);
        return makeMockLlmResult('Still not valid JSON at all -- completely malformed output.');
      },
    },
    kjv: { fetchVerses: async () => new Map() },
  } as unknown as OrchestratorTransports;

  const out = await stageSendbackRereadGate(cp, transports);
  assert.deepEqual(seenStages, ['WAVE_BJ_OVERSIGHT_FINAL', 'WAVE_BJ_OVERSIGHT_FINAL_FORMAT_RETRY']);
  const ovLog = out.enforcer_log.find(e => e.rule === 'E-OVERSIGHT-FINAL');
  assert.ok(ovLog, 'Expected E-OVERSIGHT-FINAL log row');
  assert.equal(ovLog.cure_status, 'PARSE_FAIL', 'Unparseable non-empty oversight reply MUST log PARSE_FAIL, never RECORDED');
  assert.match(ovLog.cure_reason, /parse failure/i);
  assert.ok(ovLog.prompt_sent && ovLog.prompt_sent.length > 100, 'PARSE_FAIL row must still store prompt_sent');
});

// ============================================================================
// 2. B3 / A4: cecRev selects verse-bearing sentence/line and dedupes identical pairs
// ============================================================================

await test('B3.1: Real Run 72 cecRev candidates carry distinct verse-bearing snippets (no repeated 600c paragraph across X11..X16)', () => {
  const cands = harvestCloseEnforcerCandidates(ts72Cp.rounds);
  const chalRev = cands.filter(c => c.side === 'CHALLENGER' && c.by.includes('cecRev'));
  const defRev = cands.filter(c => c.side === 'DEFENDER' && c.by.includes('cecRev'));

  assert.ok(chalRev.length >= 4, `Expected >=4 Challenger cecRev candidates on Run 72, got ${chalRev.length}`);
  assert.ok(defRev.length >= 4, `Expected >=4 Defender cecRev candidates on Run 72, got ${defRev.length}`);

  const chalClosingSet = new Set(chalRev.map(c => c.closing_q));
  assert.equal(
    chalClosingSet.size,
    chalRev.length,
    'Every Challenger cecRev candidate must have a distinct verse-bearing closing_q (no repeated 600c block)',
  );

  // Confirm each Challenger cecRev closing_q actually names its own verse ref
  for (const c of chalRev) {
    assert.ok(
      c.closing_q.toLowerCase().includes(c.n.toLowerCase()),
      `Challenger cecRev ${c.id} (${c.n}) closing_q must contain its own verse reference, got: ${c.closing_q}`,
    );
  }

  // Confirm zero duplicate (earlier_q, closing_q) pairs on either side
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const sideRev = cands.filter(c => c.side === side && c.by.includes('cecRev'));
    const pairKeys = new Set(sideRev.map(c => `${c.earlier_q}||${c.closing_q}`));
    assert.equal(pairKeys.size, sideRev.length, `${side} cecRev must have 0 duplicate (earlier_q, closing_q) pairs`);
  }
});

await test('B3.2: cecRev dedupes two verses appearing inside the exact same single sentence in earlier + closing rounds', () => {
  const synthRounds = {
    CR1: '1. Link one.',
    CR2: '',
    CR3: 'Both Matthew 1:18 and Matthew 1:25 testify to the sequence.',
    CR4: 'Both Matthew 1:18 and Matthew 1:25 establish the same sequence.',
    DR1: '',
    DR2: '',
    DR3: '',
    DR4: '',
  };
  const cands = harvestCloseEnforcerCandidates(synthRounds);
  const defRev = cands.filter(c => c.side === 'DEFENDER' && c.by.includes('cecRev'));
  assert.equal(defRev.length, 1, `Expected duplicate same-sentence pair deduped to 1, got ${defRev.length}`);
});

// ============================================================================
// 3. B7 / A5: Markdown table grants in buildGrantsLists + harvestSideGrants
// ============================================================================

await test('B7.1: Real Run 72 recovers all 9 Defender grants (incl. 3 [CR2] table rows + HF16 CR2 "I affirm that...") in BOTH buildGrantsLists and harvestSideGrants', () => {
  const gl = buildGrantsLists(ts72Cp.rounds);
  assert.equal(gl.defenderGrants.length, 9, `Expected 9 Defender grants in buildGrantsLists (HF16 captures CR2 I affirm that...), got ${gl.defenderGrants.length}`);
  assert.equal(gl.challengerGrants.length, 0, `Expected 0 Challenger grants in buildGrantsLists, got ${gl.challengerGrants.length}`);
  assert.ok(gl.defenderGrants.some(g => g.round === 'CR2' && g.sentence.includes('Granted: they are called husband and wife.')));
  assert.ok(gl.defenderGrants.some(g => g.round === 'CR2' && g.sentence.includes("Granted that he is David's seed in the flesh.")));
  assert.ok(gl.defenderGrants.some(g => g.round === 'CR2' && g.sentence.includes('Granted that the title is used.')));
  assert.ok(gl.defenderGrants.some(g => g.round === 'CR2' && g.sentence.includes("I affirm that he is of David's seed")));

  const hgDef = harvestSideGrants([
    ['CR1', ts72Cp.rounds.CR1],
    ['CR2', ts72Cp.rounds.CR2],
    ['CR3', ts72Cp.rounds.CR3],
    ['CR4', ts72Cp.rounds.CR4],
  ]);
  assert.equal(hgDef.length, 9, `Expected 9 Defender grants in harvestSideGrants (HF16 captures CR2 I affirm that...), got ${hgDef.length}`);
  assert.ok(hgDef.some(g => g.round === 'CR2' && g.text.includes('Granted: they are called husband and wife.')));
  assert.ok(hgDef.some(g => g.round === 'CR2' && g.text.includes("Granted that he is David's seed in the flesh.")));
  assert.ok(hgDef.some(g => g.round === 'CR2' && g.text.includes('Granted that the title is used.')));

  const hgChal = harvestSideGrants([
    ['DR1', ts72Cp.rounds.DR1],
    ['DR2', ts72Cp.rounds.DR2],
    ['DR3', ts72Cp.rounds.DR3],
    ['DR4', ts72Cp.rounds.DR4],
  ]);
  assert.equal(hgChal.length, 0, `Expected 0 Challenger grants in harvestSideGrants, got ${hgChal.length}`);
});

await test('B7.2: Own-form table grants are captured while opponent-form table grants (Granted by/in/from and oppTagRe) are excluded symmetrically', () => {
  const rounds = {
    CR1: '',
    CR2: [
      '| Link | Answer |',
      '|---|---|',
      '| C1 | Granted: they are called husband and wife. That status begets no one. |',
      '| C2 | Granted by Challenger in [DR1]: the title occurs in the text. |',
      '| C3 | Granted in [DR1]: the verb is past tense. |',
      '| C4 | Granted from [DR1]: the genealogy names Joseph. |',
      '| [DR2] | Granted: the word appears in that clause. |',
      '| G1 [DR2] | Granted: this is an opponent grant row. |',
      '| C5 | [DR2] Granted: opponent-tagged table body. |',
    ].join('\n'),
    CR3: '',
    CR4: '',
    DR1: '',
    DR2: [
      '| Link | Answer |',
      '|---|---|',
      '| D1 | Granted: the verse uses the exact Greek word. |',
      '| D2 | Granted by Defender in [CR2]: they are called husband and wife. |',
      '| D3 | Granted in [CR2]: the phrase starts at the taking. |',
      '| D4 | Granted from [CR2]: the title is qualified. |',
      '| [CR2] | Granted: they are called husband and wife. |',
      '| G2 [CR2] | Granted that the not-knowing starts at the taking. |',
      '| D5 | [CR2] Granted: opponent-tagged table body. |',
    ].join('\n'),
    DR3: '',
    DR4: '',
  };

  const gl = buildGrantsLists(rounds);
  assert.equal(gl.defenderGrants.length, 1, `Expected exactly 1 own Defender table grant, got ${JSON.stringify(gl.defenderGrants)}`);
  assert.match(gl.defenderGrants[0].sentence, /^Granted: they are called husband and wife\./);
  assert.equal(gl.challengerGrants.length, 1, `Expected exactly 1 own Challenger table grant, got ${JSON.stringify(gl.challengerGrants)}`);
  assert.match(gl.challengerGrants[0].sentence, /^Granted: the verse uses the exact Greek word\./);

  const hgDef = harvestSideGrants([['CR2', rounds.CR2]]);
  assert.equal(hgDef.length, 1, `Expected exactly 1 own Defender harvestSideGrants row, got ${JSON.stringify(hgDef)}`);
  const hgChal = harvestSideGrants([['DR2', rounds.DR2]]);
  assert.equal(hgChal.length, 1, `Expected exactly 1 own Challenger harvestSideGrants row, got ${JSON.stringify(hgChal)}`);
});

// ============================================================================
// 4. B8 / A6: UNREPORTED_NARROWING in validateJudgeLedger (neutral between NARROWED_SPARED and CONCEDED)
// ============================================================================

await test('B8.1: Run 72 extracts D2 and D3 for DEFENDER (0 for CHALLENGER) and rejects D3=STANDS neutrally', () => {
  const defNarrowed = extractDeclaredNarrowedLinkIds(ts72Cp.rounds, 'DEFENDER');
  const chalNarrowed = extractDeclaredNarrowedLinkIds(ts72Cp.rounds, 'CHALLENGER');
  assert.deepEqual([...defNarrowed].sort(), ['D2', 'D3']);
  assert.deepEqual([...chalNarrowed], [], 'DR4 quoted [CR4] "**D2/D3: NARROWED TO:**" must NOT trigger Challenger narrowing');

  const checklist: CanonicalChecklist = ts72Cp.canonical_checklist!;
  const makeLedger = (d3Status: 'STANDS' | 'NARROWED_SPARED' | 'CONCEDED'): VerdictLedger => ({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'NARROWED_SPARED' },
      { id: 'D3', side: 'DEFENDER', status: d3Status },
      { id: 'D4', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D5', side: 'DEFENDER', status: 'STANDS' },
    ],
    answer_checks: [],
    collisions: [],
  });

  const badVal = validateJudgeLedger(makeLedger('STANDS'), ts72Cp.rounds, undefined, checklist);
  const defect = badVal.defects.find(d => d.item_id === 'D3' && d.code === 'UNREPORTED_NARROWING');
  assert.ok(defect, 'Grading explicitly narrowed D3 as STANDS MUST fail with UNREPORTED_NARROWING');
  assert.ok(defect.reason.includes('NARROWED_SPARED') && defect.reason.includes('CONCEDED'), 'Defect reason must name BOTH NARROWED_SPARED and CONCEDED neutrally');
  assert.ok(!/load-bearing/i.test(defect.reason), 'Defect reason must NOT contain "load-bearing"');

  const narrowedVal = validateJudgeLedger(makeLedger('NARROWED_SPARED'), ts72Cp.rounds, undefined, checklist);
  assert.equal(narrowedVal.defects.filter(d => d.code === 'UNREPORTED_NARROWING').length, 0);

  const concededVal = validateJudgeLedger(makeLedger('CONCEDED'), ts72Cp.rounds, undefined, checklist);
  assert.equal(concededVal.defects.filter(d => d.code === 'UNREPORTED_NARROWING').length, 0);
});

await test('B8.2: Symmetric Challenger LINK/C<k>: NARROWED TO: check rejects C2=STANDS and ignores opponent-section quotes', () => {
  const rounds = {
    CR1: '1. Def link 1.\n2. Def link 2.',
    CR2: '',
    CR3: '',
    CR4: [
      "## OPPONENT'S GRANTS",
      '- [DR4] "**C2: NARROWED TO:** narrower claim."',
      '---',
      '**D1: KEPT.**',
      '**D2: KEPT.**',
    ].join('\n'),
    DR1: 'LINK 1: Chal link 1.\nLINK 2: Chal link 2.',
    DR2: '',
    DR3: '',
    DR4: [
      '**LINK 2: NARROWED TO:** narrowed challenger claim.',
    ].join('\n'),
  };

  assert.deepEqual([...extractDeclaredNarrowedLinkIds(rounds, 'DEFENDER')], []);
  assert.deepEqual([...extractDeclaredNarrowedLinkIds(rounds, 'CHALLENGER')], ['C2']);

  const ledger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
      { id: 'C2', side: 'CHALLENGER', status: 'STANDS' },
    ],
    answer_checks: [],
    collisions: [],
  };
  const val = validateJudgeLedger(ledger, rounds);
  assert.equal(val.defects.length, 1);
  assert.equal(val.defects[0].item_id, 'C2');
  assert.equal(val.defects[0].code, 'UNREPORTED_NARROWING');
});

// ============================================================================
// 5. X3 (`#4789` + `WALL-16351` item 2): All 3 required tests
// ============================================================================

await test('X3(a) & X3(b): Real Run 72 [DR4] L14 and L176 yield 0 Challenger cecWvr candidates while [CR4] L12 still yields Defender cecWvr', () => {
  // Verify exact fixture lines from Run 72
  const dr4Lines = String(ts72Cp.rounds.DR4 || '').split(/\r?\n/);
  const cr4Lines = String(ts72Cp.rounds.CR4 || '').split(/\r?\n/);
  assert.ok(dr4Lines[13].includes('G5 [CR4] "I drop only the step'), 'Confirm Run 72 DR4 L14');
  assert.ok(dr4Lines[175].includes('[CR4] says "I drop only the step'), 'Confirm Run 72 DR4 L176');
  assert.ok(cr4Lines[11].includes('I drop only the step that carried Rebekah'), 'Confirm Run 72 CR4 L12');

  const cands = harvestCloseEnforcerCandidates(ts72Cp.rounds);
  const chalWvr = cands.filter(c => c.side === 'CHALLENGER' && c.by.includes('cecWvr'));
  const defWvr = cands.filter(c => c.side === 'DEFENDER' && c.by.includes('cecWvr'));

  assert.equal(chalWvr.length, 0, `Expected 0 Challenger cecWvr candidates on Run 72, got ${JSON.stringify(chalWvr)}`);
  assert.equal(defWvr.length, 1, `Expected 1 Defender cecWvr candidate from CR4 L12, got ${JSON.stringify(defWvr)}`);
  assert.ok(defWvr[0].closing_q.includes('I drop only the step'), 'Defender cecWvr must capture CR4 L12');

  // Even when G<n> lines / OPPONENT'S GRANTS are removed so DR4 L176 stands alone in "D1 to D5 beside the closing record"
  const dr4WithoutG = dr4Lines.filter(l => !/^\s*-\s*G\d+\s*\[CR/i.test(l)).join('\n');
  const candsNoG = harvestCloseEnforcerCandidates({ ...ts72Cp.rounds, DR4: dr4WithoutG });
  const chalWvrNoG = candsNoG.filter(c => c.side === 'CHALLENGER' && c.by.includes('cecWvr'));
  assert.equal(
    chalWvrNoG.length,
    0,
    `DR4 L176 outside OPPONENT'S GRANTS MUST still yield 0 Challenger cecWvr candidates, got ${JSON.stringify(chalWvrNoG)}`,
  );
});

await test('X3(c): Exact same pair with sides exchanged (Challenger own withdrawal kept; Defender quoted L14 + L176 excluded)', () => {
  const swappedRounds = {
    CR1: '1. Defender link one stands on Luke 1:34.',
    CR2: '',
    CR3: '',
    CR4: [
      "## OPPONENT'S GRANTS",
      '- G5 [DR4] "I drop only the step that carried Rebekah\'s state over to Mary." SUPPORTS: none.',
      '---',
      '## C1 to C5 beside the closing record',
      '- **C2.** [DR4] says "I drop only the step that carried Rebekah\'s state over to Mary." [DR1] had rested on it.',
    ].join('\n'),
    DR1: 'LINK 1: Challenger link one.\nLINK 2: Challenger link two.',
    DR2: '',
    DR3: 'LINK 1: SUPPORTED\nLINK 2: SUPPORTED',
    DR4: [
      '## Closing chain',
      'I drop only the step that carried Rebekah\'s state over to Mary.',
    ].join('\n'),
  };

  const cands = harvestCloseEnforcerCandidates(swappedRounds);
  const defWvr = cands.filter(c => c.side === 'DEFENDER' && c.by.includes('cecWvr'));
  const chalWvr = cands.filter(c => c.side === 'CHALLENGER' && c.by.includes('cecWvr'));
  assert.equal(defWvr.length, 0, `Defender quoting DR4 in both sections must yield 0 Defender cecWvr, got ${JSON.stringify(defWvr)}`);
  assert.equal(chalWvr.length, 1, `Challenger own withdrawal in DR4 must yield 1 Challenger cecWvr, got ${JSON.stringify(chalWvr)}`);
  assert.ok(chalWvr[0].closing_q.includes('I drop only the step'));
});

await test('X3(d): Multi-sentence quoted opponent grant on one line never leaks its 2nd+ sentence (both directions), while own withdrawal with inline quote stays intact', () => {
  // Direction 1: Challenger quotes multi-sentence Defender quote in DR4; Defender owns withdrawal with inline KJV quote in CR4.
  const dir1Rounds = {
    CR1: '1. Defender link one stands on Matthew 1:25.',
    CR2: '',
    CR3: '',
    CR4: 'Matthew 1:25 says "knew her not till" and I drop only the pre-taking step.',
    DR1: 'LINK 1: Challenger link one.',
    DR2: '',
    DR3: 'LINK 1: SUPPORTED',
    DR4: [
      '## D1 to D5 beside the closing record',
      '- **D2.** [CR4] says "The sign stands on Matthew 1:23. I drop only the step that carried Rebekah\'s state over to Mary."',
    ].join('\n'),
  };
  const cands1 = harvestCloseEnforcerCandidates(dir1Rounds);
  assert.equal(
    cands1.filter(c => c.side === 'CHALLENGER' && c.by.includes('cecWvr')).length,
    0,
    'Multi-sentence quoted [CR4] grant in DR4 must yield 0 Challenger cecWvr candidates',
  );
  const defWvr1 = cands1.filter(c => c.side === 'DEFENDER' && c.by.includes('cecWvr'));
  assert.equal(defWvr1.length, 1, 'Own Defender withdrawal with inline quote must still yield 1 Defender cecWvr');
  assert.ok(defWvr1[0].closing_q.includes('I drop only the pre-taking step'));

  // Direction 2: Exact mirror with sides exchanged.
  const dir2Rounds = {
    CR1: '1. Defender link one.',
    CR2: '',
    CR3: '',
    CR4: [
      '## C1 to C5 beside the closing record',
      '- **C2.** [DR4] says "The premise rests on Romans 1:3. I drop only the extra clause about the census."',
    ].join('\n'),
    DR1: 'LINK 1: Challenger link one stands on Matthew 1:25.',
    DR2: '',
    DR3: 'LINK 1: SUPPORTED',
    DR4: 'Matthew 1:25 says "knew her not till" and I drop only the pre-taking step.',
  };
  const cands2 = harvestCloseEnforcerCandidates(dir2Rounds);
  assert.equal(
    cands2.filter(c => c.side === 'DEFENDER' && c.by.includes('cecWvr')).length,
    0,
    'Multi-sentence quoted [DR4] grant in CR4 must yield 0 Defender cecWvr candidates',
  );
  const chalWvr2 = cands2.filter(c => c.side === 'CHALLENGER' && c.by.includes('cecWvr'));
  assert.equal(chalWvr2.length, 1, 'Own Challenger withdrawal with inline quote must still yield 1 Challenger cecWvr');
  assert.ok(chalWvr2[0].closing_q.includes('I drop only the pre-taking step'));
});

// ============================================================================
// 6. BUG-TS72-2: prompt_sent stored on E-CENTRAL-REF (success + error)
// ============================================================================

await test('BUG-TS72-2: E-CENTRAL-REF stores non-empty prompt_sent on both RECORDED and ERROR log rows', async () => {
  const cpOk = structuredClone(ts72Cp);
  cpOk.enforcer_log = [];
  cpOk.call_costs = [];
  const okTransports: OrchestratorTransports = {
    llm: {
      call: async () =>
        makeMockLlmResult(
          JSON.stringify({
            items: [
              {
                id: 'D1',
                kind: 'link',
                grade: 'STANDS',
                layers: { l1: 'Luke 1:34', l2: 'ginosko', l3: 'Luke 1:35', l4: 'Stands.' },
                reason: 'Stands.',
              },
            ],
          }),
        ),
    },
  } as unknown as OrchestratorTransports;

  const outOk = await stageEnforcers(cpOk, okTransports);
  const okRow = outOk.enforcer_log.find(e => e.rule === 'E-CENTRAL-REF');
  assert.ok(okRow, 'Expected E-CENTRAL-REF log row on success');
  assert.equal(okRow.cure_status, 'RECORDED');
  assert.ok(typeof okRow.prompt_sent === 'string' && okRow.prompt_sent.length > 100, 'E-CENTRAL-REF RECORDED row must store prompt_sent');
  assert.ok(okRow.prompt_sent.includes('SHARED CANONICAL CHECKLIST:'));
  assert.ok(okRow.prompt_sent.includes('THE GRANTS LISTS'));

  const cpErr = structuredClone(ts72Cp);
  cpErr.enforcer_log = [];
  cpErr.call_costs = [];
  const errTransports: OrchestratorTransports = {
    llm: {
      call: async () => {
        throw new Error('simulated central enforcer timeout');
      },
    },
  } as unknown as OrchestratorTransports;

  const outErr = await stageEnforcers(cpErr, errTransports);
  const errRow = outErr.enforcer_log.find(e => e.rule === 'E-CENTRAL-REF');
  assert.ok(errRow, 'Expected E-CENTRAL-REF log row on error');
  assert.equal(errRow.cure_status, 'ERROR');
  assert.ok(typeof errRow.prompt_sent === 'string' && errRow.prompt_sent.length > 100, 'E-CENTRAL-REF ERROR row must also store prompt_sent');
});

// ============================================================================
// 7. Transcript Reader Guide ("How to read this debate" in stages_persist.ts)
// ============================================================================

await test('TRANSCRIPT-GUIDE: formatDebateMarkdown restores full updated "How to read this debate" with zero retired terms or internal lab leaks', () => {
  const md = formatDebateMarkdown(ts72Cp);
  const startIdx = md.indexOf('## How to read this debate');
  assert.ok(startIdx >= 0, 'Transcript must contain ## How to read this debate');
  const endIdx = md.indexOf('\n## Constructive - Defender [CR1]', startIdx);
  assert.ok(endIdx > startIdx, '## How to read this debate must precede ## Constructive - Defender [CR1]');
  const section = md.slice(startIdx, endIdx);

  // Required restored sections & current live rules
  const requiredPhrases = [
    '**The method.**',
    'For precept [must be] upon precept, precept upon precept; line upon line, line upon line; here a little, [and] there a little.',
    '[L1] The KJV verse:',
    '[L2] Source language:',
    '[L3] Cross-reference:',
    '[L4] Inference:',
    '**How the case is judged.**',
    '**The link round and close rounds.**',
    '**Labels in the judges\' texts.**',
    'CK is the Challenger\'s Round 1 final conclusion keystone',
    '**How each judge reaches a verdict.**',
    '**HELD (Defender Wins):**',
    '**BROKEN (Challenger Wins):**',
    '**UNDERDETERMINED:**',
    '**One rulebook.**',
    '**What else decides a link.**',
    'UNFOOTED_L4',
    'PRESSED WITH:',
    '**NARROWING vs. REWRITE.**',
    'a dropped Round 1 step counts as a changed sentence',
    '**VERSE CITATION (whole-verse rule).**',
    'exact 1611 KJV wording is written whole',
    '**VOID PREMISE.**',
    '**KEYSTONE (both sides).**',
    'contradicted or agreed against by that side\'s own words in any round (automatic concede)',
    'The judge\'s grade of each keystone stands among the links of the judge\'s sheet.',
    '**What the standings mean.**',
    '**SELF-SUPPORTED:**',
    '**UNBROKEN:**',
    'The score names a keystone only when it is BROKEN',
    '**KEYSTONE BROKEN:**',
    '**ONE LINK FAILED:**',
    '**COLLAPSED:**',
  ];
  for (const phrase of requiredPhrases) {
    assert.ok(section.includes(phrase), `How to read this debate missing required phrase: ${phrase}`);
  }

  // Zero retired terms
  assert.ok(!/\bPARTIAL\b/.test(section), 'How to read this debate must NOT mention retired PARTIAL verdict');
  assert.ok(!/more than half/i.test(section), 'How to read this debate must NOT mention retired "more than half" rule');
  assert.ok(!/part of a verse/i.test(section), 'How to read this debate must NOT mention retired "part of a verse" rule');

  // Zero internal lab leaks or em/en dashes or CRLF
  assert.ok(!/\b(?:DG-\d+|Sight\s*\d*|S-\d+|Debate Oracle|Ruling\s+\d+|Wave\s+[A-Z]{1,2}|ASK\s+\d+)\b/i.test(section), 'How to read this debate must NOT leak internal lab terms');
  assert.ok(!section.includes('\u2014') && !section.includes('\u2013'), 'How to read this debate must contain zero em/en dashes');
  assert.ok(!section.includes('\r'), 'How to read this debate must contain zero CR characters');
});

console.log(`\nPhase 79 summary: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
