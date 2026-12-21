/**
 * Phase 72: Wave BJ Hotfix 6 (`debate-engine-ts v0.73.6`) Verification Suite.
 *
 * Covers all 3 Run 67 bugs (`#4559`) against real stored `inputs/ts67/checkpoint.json`:
 * - T1 (`BUG-TS67-1`): `parseLinkRoundBlocks` + sibling link-heading regexes (`splitRe`,
 *   `nonConclSplitRe`, `extractCr3DefenderAuditBlock`) accept both `[premise N]` and
 *   `(premise N)`; replayed on real TS67 `DR3` (`## LINK 1 (premise 1):`..`## LINK 6 (premise 6):`),
 *   yielding `6` Challenger links (`C1..C6`), `0` `CR3` `CHECKLIST_UNNAMED_TARGET` drops,
 *   `6` Challenger collisions linked to `C1..C6`, and `V24` linked cleanly.
 * - T2 (`BUG-TS67-2`): `applyReconsiderationAndOversight` clears stale `pressed_verse`,
 *   `quoted_answer`, and `why_not_fit` when downgrading a collision away from `*_LINK_BROKEN`
 *   to `UNDERDETERMINED` or `STANDS` (and on Oversight `VETO`); replayed on real TS67 `1564 sol`
 *   blind ledger + `E-RECON` `P1 ACCEPT -> UNDERDETERMINED`, verifying clean stored ledger and
 *   `renderLedgerMarkdown` output.
 * - T3 (`BUG-TS67-3`): `diffLedgerAgainstReference`, `buildReconsiderationUserPrompt`, and
 *   `E-OVERSIGHT-FINAL` (`itemsToReview`) include explicit `side` (`DEFENDER` / `CHALLENGER`) +
 *   `verse` on `answer_check` items, cleanly distinguishing TS67 `V2` (`DEFENDER Matthew 1:25`)
 *   from `V24` (`CHALLENGER Matthew 1:25`).
 * - T4 (Scope Lock): `SERVICE_VERSION === '0.73.6'`, Plain `csys`/`dsys` hashes byte-identical,
 *   and zero `prompts/intake_prompts.ts` edits.
 */

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import {
  applyReconsiderationAndOversight,
  extractCanonicalChecklist,
  deriveSeatOutcome,
  diffLedgerAgainstReference,
  extractAnswerBlocksForVerse,
  renderLedgerMarkdown,
  type EnforcerReferenceTable,
  type ReconsiderationReply,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { stageSendbackRereadGate } from '../orchestrator/stages_panel.ts';
import {
  checkC3Presses,
  extractCr3DefenderAuditBlock,
  harvestSideGrants,
  parseChallengerLinkBlocks,
  runLayCheck,
} from '../orchestrator/stages_rounds.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  OrchestratorTransports,
} from '../orchestrator/types.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';
import { buildReconsiderationUserPrompt } from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function sha16(text: string): string {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex').slice(0, 16);
}

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL: ${name}`);
    console.error(err);
  }
}

function loadTs67Checkpoint(): DebateCheckpoint {
  const raw = JSON.parse(
    fs.readFileSync(path.join(REPO_ROOT, 'inputs/ts67/checkpoint.json'), 'utf8'),
  );
  return (Array.isArray(raw) ? raw[0].checkpoint : raw) as DebateCheckpoint;
}

function extractSolBlindAndReconFromTs67(cp: DebateCheckpoint): {
  blindLedger: VerdictLedger;
  reconReplies: ReconsiderationReply[];
} {
  const sol = cp.panel_judgments.find(j => j.seat === 'sol');
  if (!sol) throw new Error('Missing sol seat in TS67 checkpoint');
  const msgs = sol.conversation_messages || [];
  let blindLedger: VerdictLedger | null = null;
  let reconReplies: ReconsiderationReply[] | null = null;
  for (const m of msgs) {
    if (m.role !== 'assistant') continue;
    const txt = String(m.content || '');
    if (txt.includes('"collisions"') && !txt.includes('"replies"')) {
      blindLedger = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)) as VerdictLedger;
    } else if (txt.includes('"replies"')) {
      const obj = JSON.parse(txt.slice(txt.indexOf('{'), txt.lastIndexOf('}') + 1)) as {
        replies: ReconsiderationReply[];
      };
      reconReplies = obj.replies;
    }
  }
  if (!blindLedger || !reconReplies) {
    throw new Error('Could not extract sol blind ledger or recon replies from TS67 checkpoint');
  }
  return { blindLedger, reconReplies };
}

async function main() {
  console.log('=== Phase 72: Wave BJ Hotfix 6 (v0.73.6) Verification Suite ===\n');

  // -------------------------------------------------------------------------
  // T1: BUG-TS67-1 -- Parenthesized (premise N) Link Headings (Real TS67 Replay)
  // -------------------------------------------------------------------------
  await test('T1 (BUG-TS67-1): Real TS67 DR3 parses all 6 Challenger links (C1..C6), 0 CR3 unnamed-target drops, and sibling regexes accept [premise N] & (premise N)', () => {
    const ts67 = loadTs67Checkpoint();
    const cl = extractCanonicalChecklist(ts67.rounds);

    assert.deepEqual(
      cl.challenger_links.map(l => l.id),
      ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
      `Expected TS67 DR3 to parse C1..C6; got ${JSON.stringify(cl.challenger_links.map(l => l.id))}`,
    );
    const cr3Skipped = (cl.skipped_unlinked || []).filter(s => /CR3 premise/i.test(s));
    assert.equal(
      cr3Skipped.length,
      0,
      `Expected 0 CR3 CHECKLIST_UNNAMED_TARGET drops on TS67; got ${JSON.stringify(cr3Skipped)}`,
    );

    const chalCollisions = cl.collisions.filter(c => c.target_side === 'CHALLENGER');
    assert.equal(
      chalCollisions.length,
      6,
      `Expected 6 Challenger collisions on TS67; got ${chalCollisions.length}`,
    );
    assert.deepEqual(
      chalCollisions.map(c => c.chal_link),
      ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
      'All 6 Challenger collisions must link to C1..C6',
    );

    const v24 = cl.pressed_verses.find(v => v.side === 'CHALLENGER' && /Matthew 1:25/i.test(v.verse));
    assert.ok(v24, 'Expected CHALLENGER Matthew 1:25 pressed verse in TS67 checklist');
    assert.match(v24.target_link, /^C[1-6]$/, `CHALLENGER Matthew 1:25 must link to C1..C6, not ${v24.target_link}`);

    // Verify bracketed, parenthesized, and bold markdown headers all parse cleanly
    const syntheticRounds = {
      CR1: 'DECLARED CHAIN\n1. Def claim one.\n2. Def claim two.',
      CR3: 'LINK 1 [premise 1]: SUPPORTED\nMatthew 1:20 answer.\nLINK 2 (premise 2): NARROWED TO: Narrowed claim.\nLuke 1:34 answer.',
      DR3: '**LINK 1 (premise 1):** SUPPORTED\nClaim C1.\n## LINK 2 [premise 2]: SUPPORTED\nClaim C2.',
    };
    const synCl = extractCanonicalChecklist(syntheticRounds);
    assert.deepEqual(synCl.challenger_links.map(l => l.id), ['C1', 'C2']);

    // Sibling splitRe in extractAnswerBlocksForVerse splits un-hashed `LINK 2 (premise 2):` cleanly
    const cr3Blocks = extractAnswerBlocksForVerse(syntheticRounds, 'DEFENDER', 'Luke 1:34');
    assert.equal(cr3Blocks.length, 1);
    assert.ok(cr3Blocks[0].includes('LINK 2 (premise 2):'), 'Block must start cleanly at un-hashed LINK 2 (premise 2):');
    assert.ok(!cr3Blocks[0].includes('Matthew 1:20'), 'Block split must isolate LINK 2 from LINK 1');

    // Sibling extractCr3DefenderAuditBlock parses both `[premise N]` and `(premise N)`
    const auditBlock = extractCr3DefenderAuditBlock(syntheticRounds.CR3, syntheticRounds.CR1);
    assert.ok(auditBlock.includes('LINK 2') && auditBlock.includes('NARROWED'), `Expected LINK 2 NARROWED in CR3 audit block; got:\n${auditBlock}`);

    // DEF-HF6-1: 4 live sibling parsers in stages_rounds.ts on real TS67 DR3 & CR3
    const dr3Text = String(ts67.rounds.DR3 || '');
    const cr3Text = String(ts67.rounds.CR3 || '');

    // (1) parseChallengerLinkBlocks on real TS67 DR3 -> all 6 links C1..C6
    const chalBlocks = parseChallengerLinkBlocks(dr3Text);
    assert.equal(chalBlocks.length, 6, `Expected parseChallengerLinkBlocks(TS67 DR3) to return 6 blocks; got ${chalBlocks.length}`);
    assert.ok(chalBlocks[0].head.startsWith('C1 (LINK 1): NARROWED TO:'), `Unexpected C1 head: ${chalBlocks[0].head}`);
    assert.ok(chalBlocks[5].head.startsWith('C6 (LINK 6): SUPPORTED'), `Unexpected C6 head: ${chalBlocks[5].head}`);
    assert.equal(parseChallengerLinkBlocks(syntheticRounds.DR3).length, 2, 'Bold **LINK 1 (premise 1):** and ## LINK 2 [premise 2]: must both parse');

    // (2) checkC3Presses on real TS67 DR3 + synthetic (premise N) / [premise N] CONCEDED
    const dr3PressCheck = checkC3Presses(dr3Text, [
      { id: 'P1', n: '1', ref: 'Romans 1:3', means: 'seed of David according to the flesh' },
      { id: 'P6', n: '6', ref: 'Matthew 1:23', means: 'virgin shall be with child' },
    ]);
    assert.equal(dr3PressCheck.missing.length, 0, `Expected 0 missing presses on TS67 DR3; got ${JSON.stringify(dr3PressCheck)}`);
    const concededPressCheck = checkC3Presses(
      '## LINK 1 (premise 1): CONCEDED\nDropped.\n**LINK 2 [premise 2]:** CONCEDED\nDropped.',
      [
        { id: 'P1', n: '1', ref: 'Luke 1:34', means: 'present state' },
        { id: 'P2', n: '2', ref: 'Matthew 1:25', means: 'until birth' },
      ],
    );
    assert.deepEqual(concededPressCheck.conceded, ['P1', 'P2'], 'checkC3Presses must detect CONCEDED on both (premise N) and [premise N] headers');

    // (3) runLayCheck on real TS67 DR3 & CR3 + layerless (premise N) block detection & CONCEDED exemption
    const dr3Lay = runLayCheck('DR3', dr3Text);
    assert.equal(dr3Lay.missing_layers, false, `Real TS67 DR3 has layers on all 6 (premise N) blocks; got ${dr3Lay.note}`);
    const cr3Lay = runLayCheck('CR3', cr3Text);
    assert.equal(cr3Lay.missing_layers, false, `Real TS67 CR3 has layers on all [premise N] blocks; got ${cr3Lay.note}`);
    const badLay = runLayCheck(
      'DR3',
      '## LINK 1 (premise 1): SUPPORTED\nUnlayered prose without any tags.\n## LINK 2 (premise 2): CONCEDED\nConceded without layers.',
    );
    assert.equal(badLay.missing_layers, true, 'runLayCheck must catch layerless (premise 1) block');
    assert.equal(badLay.missing_blocks.length, 1, `Only LINK 1 (premise 1) should flag (LINK 2 CONCEDED exempt); got ${JSON.stringify(badLay.missing_blocks)}`);
    assert.ok(badLay.missing_blocks[0].includes('LINK 1 (premise 1)'), `Flagged head mismatch: ${badLay.missing_blocks[0]}`);

    // (4) harvestSideGrants on real TS67 DR3 -> captures ## LINK 1 (premise 1): NARROWED TO: as priority grant
    const dr3Grants = harvestSideGrants([['DR3', dr3Text]]);
    assert.ok(
      dr3Grants.some(g => /LINK\s+1\s*\(premise\s+1\)\s*:\s*NARROWED\s+TO\s*:/i.test(g.text)),
      `harvestSideGrants(TS67 DR3) must harvest LINK 1 (premise 1): NARROWED TO:; got ${JSON.stringify(dr3Grants.slice(0, 5))}`,
    );
  });

  // -------------------------------------------------------------------------
  // T2: BUG-TS67-2 -- Clear Stale Break Fields on Collision Downgrade (Real TS67 1564 sol P1)
  // -------------------------------------------------------------------------
  await test('T2 (BUG-TS67-2): Real TS67 1564 sol P1 downgrade to UNDERDETERMINED clears pressed_verse, quoted_answer, why_not_fit (plus STANDS & Oversight VETO)', () => {
    const ts67 = loadTs67Checkpoint();
    const { blindLedger, reconReplies } = extractSolBlindAndReconFromTs67(ts67);
    const blindP1 = blindLedger.collisions.find(c => c.id === 'P1');
    assert.ok(blindP1, 'Blind sol ledger must contain P1');
    assert.equal(blindP1.grade, 'DEFENDER_LINK_BROKEN', 'Precondition: blind sol P1 was DEFENDER_LINK_BROKEN');
    assert.ok(blindP1.pressed_verse && blindP1.quoted_answer && blindP1.why_not_fit, 'Precondition: blind sol P1 carries all 3 break fields');

    const res = applyReconsiderationAndOversight(
      blindLedger,
      'sol',
      ts67.central_enforcer_ref!,
      reconReplies,
      [],
    );
    const afterP1 = res.ledger.collisions.find(c => c.id === 'P1')!;
    assert.equal(afterP1.grade, 'UNDERDETERMINED', 'Replayed sol P1 must downgrade to UNDERDETERMINED');
    assert.equal(afterP1.pressed_verse, undefined, 'Stale pressed_verse must be cleared on downgrade');
    assert.equal(afterP1.quoted_answer, undefined, 'Stale quoted_answer must be cleared on downgrade');
    assert.equal(afterP1.why_not_fit, undefined, 'Stale why_not_fit must be cleared on downgrade');

    const derived = deriveSeatOutcome(res.ledger);
    const md = renderLedgerMarkdown('sol', res.ledger, derived);
    const p1Line = md.split('\n').find(l => l.startsWith('- P1:')) || '';
    assert.ok(p1Line.includes('UNDERDETERMINED'), `Rendered P1 line must show UNDERDETERMINED: ${p1Line}`);
    assert.ok(!p1Line.includes('-- ANSWER:'), `Rendered P1 line must NOT carry stale ANSWER prose: ${p1Line}`);
    assert.ok(!p1Line.includes('-- WHY:'), `Rendered P1 line must NOT carry stale WHY prose: ${p1Line}`);
    assert.ok(!p1Line.includes('The exclusion is not'), `Rendered P1 line must NOT carry contradicted Pass-1 prose: ${p1Line}`);

    // Verify STANDS downgrade also clears all 3 fields, and Oversight VETO clears stale Pass-1 fields
    const validLayers = {
      l1: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      l2: 'synerchomai (G4905) aorist infinitive.',
      l3: 'Matthew 1:24-25 taking and withholding.',
      l4: 'Both scopes stand without textual exclusion.',
    };
    const standsLedger: VerdictLedger = {
      links: [{ id: 'D4', side: 'DEFENDER', status: 'STANDS', is_keystone: true }],
      answer_checks: [],
      collisions: [
        {
          id: 'P1',
          def_link: 'D4',
          chal_link: null,
          verse: 'Matthew 1:18',
          grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Matthew 1:18 "before they came together"',
          quoted_answer: 'stale answer',
          why_not_fit: 'stale break prose',
          layers: validLayers,
        },
      ],
    };
    const standsRes = applyReconsiderationAndOversight(
      standsLedger,
      'sol',
      { items: [{ id: 'P1', kind: 'collision', grade: 'STANDS', layers: validLayers, reason: 'Stands' }] },
      [{ item_id: 'P1', action: 'ACCEPT', new_grade: 'STANDS', layers: validLayers, reason: 'Accepting STANDS' }],
      [],
    );
    assert.equal(standsRes.ledger.collisions[0].grade, 'STANDS');
    assert.equal(standsRes.ledger.collisions[0].pressed_verse, undefined);
    assert.equal(standsRes.ledger.collisions[0].quoted_answer, undefined);
    assert.equal(standsRes.ledger.collisions[0].why_not_fit, undefined);

    // Oversight VETO clears stale pressed_verse & quoted_answer (replaces why_not_fit when ov.reason given, deletes if empty)
    const vetoWithReason = applyReconsiderationAndOversight(
      standsLedger,
      'sol',
      { items: [] },
      [],
      [{ seat: 'sol', item_id: 'P1', verdict: 'VETO', layers: validLayers, reason: 'Half-answer misread' }],
    );
    assert.equal(vetoWithReason.ledger.collisions[0].grade, 'UNDERDETERMINED');
    assert.equal(vetoWithReason.ledger.collisions[0].pressed_verse, undefined);
    assert.equal(vetoWithReason.ledger.collisions[0].quoted_answer, undefined);
    assert.equal(vetoWithReason.ledger.collisions[0].why_not_fit, 'OVERSIGHT VETO: Half-answer misread');

    const vetoNoReason = applyReconsiderationAndOversight(
      standsLedger,
      'sol',
      { items: [] },
      [],
      [{ seat: 'sol', item_id: 'P1', verdict: 'VETO', layers: validLayers, reason: '' }],
    );
    assert.equal(vetoNoReason.ledger.collisions[0].why_not_fit, undefined);
  });

  // -------------------------------------------------------------------------
  // T3: BUG-TS67-3 -- Explicit `side` + `verse` on `answer_check` in E-RECON & E-OVERSIGHT-FINAL
  // -------------------------------------------------------------------------
  await test('T3 (BUG-TS67-3): E-RECON and E-OVERSIGHT-FINAL payloads explicitly distinguish TS67 V2 (DEFENDER Matthew 1:25) vs V24 (CHALLENGER Matthew 1:25)', async () => {
    const ts67 = loadTs67Checkpoint();
    const { blindLedger } = extractSolBlindAndReconFromTs67(ts67);

    // Real TS67 ref has V24 = MISSES while blind sol had V24 = MEETS; add V2 = MISSES too to test both sides together
    const baseRef = ts67.central_enforcer_ref!;
    const v2RefOrig = baseRef.items.find(i => i.id === 'V2')!;
    const v24RefOrig = baseRef.items.find(i => i.id === 'V24')!;
    assert.ok(v2RefOrig && v24RefOrig, 'TS67 central_enforcer_ref must contain both V2 and V24');

    const dualRef: EnforcerReferenceTable = {
      items: [
        { ...v2RefOrig, grade: 'MISSES' },
        { ...v24RefOrig, grade: 'MISSES' },
      ],
    };

    const diffs = diffLedgerAgainstReference(blindLedger, dualRef);
    const v2Diff = diffs.find(d => d.item_id === 'V2');
    const v24Diff = diffs.find(d => d.item_id === 'V24');
    assert.ok(v2Diff && v24Diff, 'Both V2 and V24 must appear in diffs');
    assert.equal(v2Diff.side, 'DEFENDER');
    assert.equal(v2Diff.verse, 'Matthew 1:25');
    assert.equal(v24Diff.side, 'CHALLENGER');
    assert.equal(v24Diff.verse, 'Matthew 1:25');

    const reconPrompt = buildReconsiderationUserPrompt(diffs, false);
    assert.ok(
      reconPrompt.includes('ITEM V2 (answer_check -- DEFENDER Matthew 1:25):'),
      `E-RECON prompt must label V2 with DEFENDER Matthew 1:25:\n${reconPrompt}`,
    );
    assert.ok(
      reconPrompt.includes('ITEM V24 (answer_check -- CHALLENGER Matthew 1:25):'),
      `E-RECON prompt must label V24 with CHALLENGER Matthew 1:25:\n${reconPrompt}`,
    );

    // End-to-end Phase 4 E-OVERSIGHT-FINAL payload check via stageSendbackRereadGate
    let capturedOversightUserMsg = '';
    const testLedger: VerdictLedger = {
      links: [{ id: 'D4', side: 'DEFENDER', status: 'STANDS', is_keystone: true }],
      answer_checks: [
        {
          id: 'V2',
          side: 'DEFENDER',
          verse: 'Matthew 1:25',
          grade: 'MISSES',
          quoted_answer: 'Defender quote on Matthew 1:25',
          layers: v2RefOrig.layers,
        },
        {
          id: 'V24',
          side: 'CHALLENGER',
          verse: 'Matthew 1:25',
          grade: 'MISSES',
          quoted_answer: 'Challenger quote on Matthew 1:25',
          layers: v24RefOrig.layers,
        },
      ],
      collisions: [],
    };
    const seatOutcome: JudgeSeatOutcome = {
      seat: 'sol',
      fam: 'openai',
      api_model: 'gpt-6.1-sol',
      raw_text: '{}',
      verdict_ledger: testLedger,
      derived_outcome: deriveSeatOutcome(testLedger),
      conversation_messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u' }, { role: 'assistant', content: '{}' }],
    };
    const cp: DebateCheckpoint = {
      ...ts67,
      stage_cursor: 'SENDBACK_REREAD_GATE',
      wave_bj_phase: 'RECON_DONE',
      wave_bj_recon_replies: { sol: [] },
      wave_bj_blind_majority_disagreed: [],
      central_enforcer_ref: { items: [] },
      panel_judgments: [seatOutcome],
    };
    const transports: OrchestratorTransports = {
      llm: {
        async call(req: LlmCallRequest) {
          if (req.stage === 'WAVE_BJ_OVERSIGHT_FINAL') {
            capturedOversightUserMsg = String(req.messages[req.messages.length - 1]?.content || '');
            return {
              text: JSON.stringify({ decisions: [] }),
              provider: 'meta',
              model: req.model,
              input_tokens: 100,
              output_tokens: 20,
              cost_usd: 0.001,
              latency_ms: 10,
            };
          }
          throw new Error(`Unexpected LLM stage ${req.stage}`);
        },
      },
      db: {} as any,
      drive: {} as any,
    };

    await stageSendbackRereadGate(cp, transports);
    assert.ok(capturedOversightUserMsg.length > 0, 'E-OVERSIGHT-FINAL must be invoked on V2/V24 MISSES');

    // Parse exact itemsToReview JSON array from the user prompt
    const marker = 'FINAL ITEMS FOR OVERSIGHT REVIEW:\n';
    const startIdx = capturedOversightUserMsg.indexOf(marker);
    assert.ok(startIdx >= 0, 'Oversight prompt must contain items marker');
    const afterMarker = capturedOversightUserMsg.slice(startIdx + marker.length);
    const endIdx = afterMarker.indexOf('\n\nDEBATE TRANSCRIPT:');
    const items = JSON.parse(afterMarker.slice(0, endIdx)) as Array<Record<string, unknown>>;

    const ovV2 = items.find(i => i.item_id === 'V2');
    const ovV24 = items.find(i => i.item_id === 'V24');
    assert.ok(ovV2 && ovV24, `Oversight itemsToReview must contain V2 and V24; got ${JSON.stringify(items)}`);
    assert.equal(ovV2.kind, 'answer_check');
    assert.equal(ovV2.side, 'DEFENDER', 'Oversight V2 must carry side=DEFENDER');
    assert.equal(ovV2.verse, 'Matthew 1:25', 'Oversight V2 must carry verse=Matthew 1:25');
    assert.equal(ovV24.kind, 'answer_check');
    assert.equal(ovV24.side, 'CHALLENGER', 'Oversight V24 must carry side=CHALLENGER');
    assert.equal(ovV24.verse, 'Matthew 1:25', 'Oversight V24 must carry verse=Matthew 1:25');
  });

  // -------------------------------------------------------------------------
  // T4: Version & Locked Plain Prompt Non-Regression
  // -------------------------------------------------------------------------
  await test('T4 (Scope Lock): SERVICE_VERSION is 0.73.6 and locked Plain csys/dsys hashes remain 100% byte-identical', () => {
    assert.equal(SERVICE_VERSION, '0.73.6');
    const stdPlainChal = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'oracle',
      challengerProfile: 'plain',
      guardsText: 'GUARD',
    });
    const revPlainDef = buildInitSystemPrompts({
      topic: 'Did Christ have a biological father?',
      defenderProfile: 'plain',
      challengerProfile: 'oracle',
      guardsText: 'GUARD',
    });
    assert.equal(Buffer.byteLength(stdPlainChal.csys, 'utf8'), 9384);
    assert.equal(sha16(stdPlainChal.csys), 'dccd71ee307d4073', 'Plain csys hash must remain locked');
    assert.equal(Buffer.byteLength(revPlainDef.dsys, 'utf8'), 9388);
    assert.equal(sha16(revPlainDef.dsys), '7f5ad0ecb993c91f', 'Plain dsys hash must remain locked');
  });

  console.log(`\nPhase 72 complete: ${passed} passed, ${failed} failed.`);
  if (failed > 0) process.exit(1);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
