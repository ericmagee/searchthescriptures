/**
 * Phase 26 -- Wave T (`debate-engine-ts v0.29.0`, strictly offline) Verification Suite
 *
 * Covers ALL 4 TS Run 17 (`ODV1-mxjnh2sx-si1bq4m4`) engine bugs (`BUG-TS17-1..4`),
 * with ZERO silent skips (`N1` clean-checkout standard: every test executes complete
 * self-contained inline fixtures unconditionally, PLUS full stored TS Run 17 replay
 * checks when `HAVE_RUN17` is true):
 *   - `WT-0`: `SERVICE_VERSION === '0.29.0'`, `/api/debate/health 200 OK`, `44/44` Vercel
 *             mirror byte-identical, Plain Challenger `csys` locked (`9419` B /
 *             `4ca698a297489964`), Rulings 382/383 isolation, hygiene (`0` CRLF, `0` raw
 *             em/en dashes, `0` `04.0` reasoning keys).
 *   - `WT-1`: `BUG-TS17-1` (P0) -- `ENF_STATUS['K-CNT'] === 'TRIAL'` (never routed to hard
 *             `E-GATE` eviction), `__kcnt` emits real single `RULING` line (no synthetic
 *             ` | NAMED BY:` pipe concatenation), and `gateLineFor` + `sbApply` defensively
 *             strip synthetic ` | NAMED BY:` suffixes and apply pipe-delimited multi-field
 *             card `CHANGE TO:` updates cleanly (`qwen4max` `G4` CURED instead of evicted).
 *   - `WT-2`: `BUG-TS17-2` (P1) -- `extractCountedPremiseNumsFromLine` parses positive
 *             counted prose (`"Premise 2 alone remains counted..."`, `sol 1417 L20`),
 *             `syncPostSendBackJudgmentLines` fails closed when `CONCEDED LINKS: N > 0`
 *             yields `0` parsed premise numbers (preserving kept `RULING -- defender Premise 2
 *             -- UNEXHIBITED`), and `markSupersededStaleLinkTail` marks `sol 1417 L148`
 *             (`"D5 and D6 ..., but their knowing inference loses at the collision"`) when
 *             all named links moved to non-broken grades.
 *   - `WT-3`: `BUG-TS17-3` (P1) -- `disambiguateBarePremiseCardSide` recognizes parenthesized
 *             Defender answer citations `([CR3])` and `(Mark 7:8, [CR3])` (Run 17 `qwen4max`
 *             Premise 2 & Premise 3 cards) and `CLAIM:` defender-only wording without press
 *             verbs -> `'DEFENDER'`, while strictly preserving `ASSUMES in [CR3]` / `pressed
 *             in [CR3]` -> `'CHALLENGER'` and Claude `WALL-15314` carried cases B & C.
 *   - `WT-4`: `BUG-TS17-4` (P2) -- `auditSynthesisChecksSK` gives immediately-preceding
 *             explicit round tags (`[CR3]: "..."`, `[CR2]: "..."`) priority over subordinate
 *             opponent-action clauses (`the Challenger pressed, [CR3]:`, `when the Challenger
 *             offered it -- [CR2]:`) and suppresses false `S-J` on verbatim Drift Guard rule
 *             quotes inside `## 3. DRIFT GUARD TEST` (`syn L96, L99, L108`), while still
 *             flagging genuine cross-side `S-I` misattributions and fabricated round-tagged
 *             or non-Section-3 `S-J` quotes.
 *
 * Run:
 *   node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase26_wave_t_v0290.test.ts
 * Clean-checkout check (inline fixtures only, 0 skips):
 *   WAVE_T_SKIP_RUN17_FILES=1 node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase26_wave_t_v0290.test.ts
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { ENF_STATUS, enfLive, enfStatus } from '../core/cure.ts';
import { gateEvaluateReply, gateLineFor, type GateItemSpec } from '../core/gate.ts';
import {
  buildCloseRoundInlineNotes,
  buildGrantsLists,
  extractNormalizedVerseRefs,
} from '../core/panel_artifacts.ts';
import {
  extractCountedPremiseNumsFromLine,
  parsePremiseToLinkMap,
  runDeterministicCureAudit,
  runRechk2024,
} from '../core/panel_cure_audit.ts';
import { checkEnforcerFourLayerSubstance, syncPostSendBackJudgmentLines } from '../core/panel_pipeline.ts';
import {
  disambiguateBarePremiseCardSide,
  resolvePremiseCardLinkId,
  sbApply,
} from '../core/sendback.ts';
import { handleRequest } from '../index.ts';
import { auditSynthesisChecksSK, harvestSideGrants } from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint } from '../orchestrator/types.ts';
import {
  buildInitSystemPrompts,
  EXPECTED_PLAIN_CSYS_LENGTH,
  EXPECTED_PLAIN_CSYS_SHA256_16,
} from '../prompts/intake_prompts.ts';

const THIS_DIR = path.dirname(fileURLToPath(import.meta.url));
const ENGINE_ROOT = path.resolve(THIS_DIR, '..');
const REPO_ROOT = path.resolve(ENGINE_ROOT, '..', '..', '..');
const VERCEL_ENGINE_ROOT = path.join(REPO_ROOT, 'vercel-dashboard', 'engine');
const RUN17_DIR = path.join(REPO_ROOT, 'inputs', 'run_ts17');
const HAVE_RUN17 =
  process.env.WAVE_T_SKIP_RUN17_FILES !== '1' &&
  fs.existsSync(path.join(RUN17_DIR, 'judge_1417_sol.txt')) &&
  fs.existsSync(path.join(RUN17_DIR, 'checkpoint_summary.json')) &&
  fs.existsSync(path.join(RUN17_DIR, 'synthesis.txt')) &&
  fs.existsSync(path.join(RUN17_DIR, 'meta.json'));

function walkRuntimeTs(root: string): string[] {
  const out: string[] = [];
  const walk = (dir: string) => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === 'tests' || ent.name === 'node_modules') continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.isFile() && ent.name.endsWith('.ts')) {
        out.push(path.relative(root, full).replace(/\\/g, '/'));
      }
    }
  };
  walk(root);
  return out.sort();
}

function loadRun17Rounds(): DebateCheckpoint['rounds'] {
  const meta = JSON.parse(
    fs.readFileSync(path.join(RUN17_DIR, 'meta.json'), 'utf8'),
  ) as Record<string, unknown>;
  const readFileOrEmpty = (name: string): string => {
    const p = path.join(RUN17_DIR, name);
    return fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : '';
  };
  return {
    // In debate_results, claude_r1/claude_r2 hold Defender R1/R2 (CR1/CR2), engine_r1/engine_r2
    // hold Challenger R1/R2 (DR1/DR2), and link/close columns are crossed (engine_r3=CR3,
    // defender_r4=CR4, challenger_r3=DR3, challenger_r4=DR4).
    CR1: String(meta.claude_r1 || readFileOrEmpty('claude_r1.txt') || ''),
    CR2: String(meta.claude_r2 || readFileOrEmpty('claude_r2.txt') || ''),
    CR3: readFileOrEmpty('engine_r3.txt'),
    CR4: readFileOrEmpty('defender_r4.txt'),
    DR1: readFileOrEmpty('engine_r1.txt'),
    DR2: readFileOrEmpty('engine_r2.txt'),
    DR3: readFileOrEmpty('challenger_r3.txt'),
    DR4: readFileOrEmpty('challenger_r4.txt'),
  };
}

// ============================================================================
// WT-0: Version, Health, 44/44 Mirror Parity, Plain csys Lock, Hygiene
// ============================================================================

test('WT-0: SERVICE_VERSION is >= 0.29.0, /api/debate/health 200 OK, 44/44 Vercel mirror byte-identical, Plain csys locked, clean hygiene', async () => {
  assert.match(SERVICE_VERSION, /^0\.(?:29|[3-9]\d+)\.\d+$/);

  const res = await handleRequest(new Request('http://localhost/api/debate/health', { method: 'GET' }));
  assert.equal(res.status, 200);
  const body = (await res.json()) as Record<string, unknown>;
  assert.equal(body.ok, true);
  assert.equal(body.service_version, SERVICE_VERSION);
  assert.equal(res.headers.get('x-service-version'), SERVICE_VERSION);

  const srcFiles = walkRuntimeTs(ENGINE_ROOT);
  const dstFiles = walkRuntimeTs(VERCEL_ENGINE_ROOT);
  assert.equal(srcFiles.length, 44, `expected 44 runtime TS files, got ${srcFiles.length}`);
  assert.deepEqual(dstFiles, srcFiles);
  for (const rel of srcFiles) {
    const a = fs.readFileSync(path.join(ENGINE_ROOT, rel));
    const b = fs.readFileSync(path.join(VERCEL_ENGINE_ROOT, rel));
    assert.ok(a.equals(b), `Vercel mirror drifted on ${rel}`);
    const txt = a.toString('utf8');
    assert.ok(!txt.includes('\r'), `CRLF in ${rel}`);
    assert.ok(!txt.includes('\u2014') && !txt.includes('\u2013'), `raw em/en dash in ${rel}`);
  }

  const init = buildInitSystemPrompts({
    topic: 'Who was the biological father of Jesus?',
    defender_position: 'Joseph was the biological father of Jesus.',
    challenger_position: 'Jesus was conceived without a human biological father.',
    defender_profile: 'oracle',
    challenger_profile: 'plain',
    arsenal_block: 'SIGHT 32 BODY SAMPLE',
    guards_block: 'DG-8 GUARD BODY SAMPLE',
    patterns_block: 'PATTERN BLOCK SAMPLE',
  });
  assert.equal(init.csys.length, EXPECTED_PLAIN_CSYS_LENGTH);
  const csysSha = crypto.createHash('sha256').update(init.csys, 'utf8').digest('hex').slice(0, 16);
  assert.equal(csysSha, EXPECTED_PLAIN_CSYS_SHA256_16);
  assert.ok(!init.csys.includes('DG-8 GUARD BODY SAMPLE'), 'Rulings 382/383 isolation on plain csys');
  assert.ok(!init.csys.includes('SIGHT 32 BODY SAMPLE'), 'Rulings 382/383 isolation on plain csys');
});

// ============================================================================
// WT-1: BUG-TS17-1 (P0) -- K-CNT TRIAL status, real single RULING line,
//       and defensive pipe-card Gate/sbApply handling
// ============================================================================

test('WT-1 (BUG-TS17-1): K-CNT is TRIAL (non-evicting), __kcnt emits real single RULING line, and gateLineFor/sbApply cure pipe-joined RULING card updates cleanly', () => {
  // 1a. ENF_STATUS classification
  assert.equal(ENF_STATUS['K-CNT'], 'TRIAL');
  assert.equal(enfStatus('K-CNT'), 'TRIAL');
  assert.equal(enfLive({ rule: 'K-CNT' }), false);
  // Negative controls: LIVE rules remain LIVE
  assert.equal(enfStatus('K-G7'), 'LIVE');
  assert.equal(enfLive({ rule: 'K-G7' }), true);
  assert.equal(enfStatus('K-TALLY'), 'LIVE');
  assert.equal(enfLive({ rule: 'K-TALLY' }), true);

  // 1b. runRechk2024 __kcnt emits exact real single line from newText (no synthetic pipe join)
  const preSbText = [
    'ANSWER CHECK: Mark 7:8 -- [CR4] -- MEANS: "the row condemns holding tradition of men" -- ANSWER: "The public holds it." -- MISSES -- fails to answer.',
    'RULING -- Premise 2 (LINK 3) -- UNEXHIBITED',
    'CLAIM: the defender\'s reading takes as given a custom of waiting for the ceremony whose breach draws public shame.',
    'NAMED BY: "the infamy Joseph would spare her is the stigma of the broken tradition of waiting for the ceremony" ([CR3]); "ye hold the tradition of men, [as] the washing of pots and cups" (Mark 7:8, [CR3]).',
    'RULE: Commitment 2 -- "I supply no missing step for either side."',
    'APPLIED: the record shows no ceremony custom; so UNEXHIBITED.',
  ].join('\n');
  const postSbText = [
    'ANSWER CHECK: Mark 7:8 -- [CR4] -- MEANS: "the row condemns holding tradition of men" -- ANSWER: "The public holds it." -- MEETS -- answers who holds the tradition.',
    'RULING -- Premise 2 (LINK 3) -- UNEXHIBITED',
    'CLAIM: the defender\'s reading takes as given a custom of waiting for the ceremony whose breach draws public shame.',
    'NAMED BY: "the infamy Joseph would spare her is the stigma of the broken tradition of waiting for the ceremony" ([CR3]); "ye hold the tradition of men, [as] the washing of pots and cups" (Mark 7:8, [CR3]).',
    'RULE: Commitment 2 -- "I supply no missing step for either side."',
    'APPLIED: the record shows no ceremony custom; so UNEXHIBITED.',
  ].join('\n');

  const rechkHits = runRechk2024(preSbText, postSbText, {});
  const kcntHits = rechkHits.filter(h => h.rule === 'K-CNT');
  assert.equal(kcntHits.length, 1, 'K-CNT must still fire record-only when ANSWER CHECK moved to MEETS');
  assert.equal(
    kcntHits[0].line,
    'RULING -- Premise 2 (LINK 3) -- UNEXHIBITED',
    '__kcnt line must be the exact real single line in newText without synthetic | NAMED BY: concatenation',
  );
  assert.ok(!kcntHits[0].line.includes(' | NAMED BY:'), 'no synthetic pipe join in hit.line');
  assert.ok(kcntHits[0].why.includes('Mark 7:8'), 'why retains NAMED BY / verse context');
  assert.ok(kcntHits[0].audit_tag.includes('TRIAL rule, record-only'), 'audit_tag keeps TRIAL record-only mark');
  assert.equal(enfLive(kcntHits[0]), false, 'K-CNT hit must NOT pass enfLive filter into hard Gate');

  // 1c. Defensive gateLineFor + sbApply + gateEvaluateReply on legacy pipe-joined G4 & full pipe-card CHANGE TO
  const syntheticG4Line =
    'RULING -- Premise 2 (LINK 3) -- UNEXHIBITED | NAMED BY: "the infamy Joseph would spare her is the stigma of the broken tradition of waiting for the ceremony" ([CR3]); "ye hold the tradition of men, [as] the washing of pots and cups" (Mark 7:8, [CR3]).';
  const qwenPipeChangeTo =
    'RULING -- Premise 2 (LINK 3) -- SPARED (SUPPORTED) | CLAIM: the answer meets the pressed Mark 7:8 by naming who holds the tradition. | NAMED BY: "The holders Mark 7:8 names are \\"ye,\\" who \\"hold the tradition of men.\\"" ([CR4]). | RULE: Commitment 5 -- "A press carried with its layers." | APPLIED: Mark 7:8 is answered at [CR4], so Premise 2 is SPARED.';

  assert.equal(
    gateLineFor({ lines: [syntheticG4Line] }, qwenPipeChangeTo),
    'RULING -- Premise 2 (LINK 3) -- UNEXHIBITED',
    'gateLineFor strips synthetic | NAMED BY: suffix on RULING head lines',
  );

  // Direct sbApply with unstripped synthetic pipe target still finds & applies cleanly across card lines
  const directApply = sbApply(postSbText, [
    {
      sid: 'G4',
      line: syntheticG4Line,
      rule: 'E-GATE',
      ans: 'CHANGE',
      to: qwenPipeChangeTo,
      why: 'The count is re-derived from the answer that now meets.',
    },
  ]);
  assert.deepEqual(directApply.applied, ['G4']);
  assert.equal(directApply.issues.length, 0);
  const appliedLines = directApply.T1.split('\n');
  assert.ok(appliedLines.includes('RULING -- Premise 2 (LINK 3) -- SPARED (SUPPORTED)'));
  assert.ok(
    appliedLines.some(l => l.startsWith('CLAIM: the answer meets the pressed Mark 7:8')),
    'sibling CLAIM line updated in place',
  );
  assert.ok(
    appliedLines.some(l => l.startsWith('APPLIED: Mark 7:8 is answered at [CR4]')),
    'sibling APPLIED line updated in place',
  );
  assert.equal(
    appliedLines.filter(l => /^CLAIM:/i.test(l)).length,
    1,
    'no duplicate CLAIM line left after pipe-card update',
  );
  assert.ok(!directApply.T1.includes(' | CLAIM:'), 'no raw pipe-card string left in judgment text');

  // Full gateEvaluateReply with G4 synthetic target + qwen4max pipe reply
  const g4Item: GateItemSpec = {
    gid: 'G4',
    kind: 'RECHK',
    src: 'E-RECHK',
    key: 'E-RECHK|K-CNT|R3',
    lines: [syntheticG4Line],
    live: true,
    why: 'K-RECHK (K-CNT) newly introduced by send-back change.',
  };
  const wt1Kjv = new Map<string, string>([
    ['mark 7:8', 'For laying aside the commandment of God, ye hold the tradition of men, as the washing of pots and cups: and many other such like things ye do.'],
    ['matthew 1:19', 'Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily.'],
  ]);
  const gateReply = `GATE: G4 || CHANGE TO: ${qwenPipeChangeTo} || [L1] Mark 7:8 "ye hold the tradition of men" | [L2] paradosis (G3862) | [L3] Matthew 1:19 "not willing to make her a publick example" | [L4] Because "ye hold the tradition of men" (G3862) and "not willing to make her a publick example" stand answered in [CR4], the count is re-derived.`;
  const wt1RoundsText =
    'Mark 7:8 "ye hold the tradition of men" paradosis (G3862) and Matthew 1:19 "not willing to make her a publick example".';
  const gateRes = gateEvaluateReply(
    postSbText,
    [g4Item],
    gateReply,
    { CR4: wt1RoundsText },
    [],
    wt1Kjv,
    (txt, rule, fl) =>
      checkEnforcerFourLayerSubstance(txt, rule, wt1RoundsText, wt1Kjv, {
        verdict: 'CHANGE',
        flaggedLine: fl,
      }),
  );
  assert.equal(gateRes.res.length, 1);
  assert.equal(gateRes.res[0].gid, 'G4');
  assert.equal(gateRes.res[0].cured, true);
  assert.equal(gateRes.res[0].why, 'the gate change was applied');

  // Negative control (`DEF-WT-1` / `ADV-1B`): two RULING cards sharing an identical `RULE:` line --
  // a pipe-card update on Premise 2 MUST NOT corrupt Premise 1's untouched `RULE:` line.
  const sharedRule = 'RULE: Commitment 2 -- "I supply no missing step for either side."';
  const twoCardText = [
    'RULING -- Premise 1 (LINK 5) -- UNEXHIBITED',
    'CLAIM: Premise 1 claim text.',
    'NAMED BY: "Premise 1 quote" ([CR3]).',
    sharedRule,
    'APPLIED: Premise 1 applied text.',
    'RULING -- Premise 2 (LINK 3) -- UNEXHIBITED',
    "CLAIM: the defender's reading takes as given a custom of waiting for the ceremony.",
    'NAMED BY: "the infamy Joseph would spare her" ([CR3]); "ye hold the tradition of men" (Mark 7:8, [CR3]).',
    sharedRule,
    'APPLIED: Premise 2 applied text.',
  ].join('\n');
  const twoCardApply = sbApply(twoCardText, [
    {
      sid: 'G4',
      line: 'RULING -- Premise 2 (LINK 3) -- UNEXHIBITED | NAMED BY: "the infamy Joseph would spare her" ([CR3]).',
      rule: 'E-GATE',
      ans: 'CHANGE',
      to: qwenPipeChangeTo,
      why: 'Update Premise 2 only.',
    },
  ]);
  assert.deepEqual(twoCardApply.applied, ['G4']);
  const twoCardLines = twoCardApply.T1.split('\n');
  const p1RuleIdx = twoCardLines.indexOf('RULING -- Premise 1 (LINK 5) -- UNEXHIBITED') + 3;
  const p2RuleIdx = twoCardLines.indexOf('RULING -- Premise 2 (LINK 3) -- SPARED (SUPPORTED)') + 3;
  assert.equal(
    twoCardLines[p1RuleIdx],
    sharedRule,
    'DEF-WT-1: Premise 1 untouched shared RULE: line must NOT be overwritten by Premise 2 pipe-card update',
  );
  assert.ok(
    twoCardLines[p2RuleIdx]?.startsWith('RULE: Commitment 5'),
    `DEF-WT-1: Premise 2 RULE: line updated in place (got: ${twoCardLines[p2RuleIdx]})`,
  );

  // Negative control: genuinely nonexistent line still returns NOT APPLIED
  const badApply = sbApply(postSbText, [
    {
      sid: 'G9',
      line: 'RULING -- Premise 99 (LINK 9) -- UNEXHIBITED',
      rule: 'E-GATE',
      ans: 'CHANGE',
      to: 'RULING -- Premise 99 (LINK 9) -- SPARED',
      why: 'test missing line',
    },
  ]);
  assert.deepEqual(badApply.applied, []);
  assert.equal(badApply.issues.length, 1);
  assert.equal(badApply.issues[0].kind, 'NOT APPLIED');

  // 1d. Stored Run 17 qwen4max Gate replay (runs when inputs/run_ts17 is present)
  if (HAVE_RUN17) {
    const cp = JSON.parse(
      fs.readFileSync(path.join(RUN17_DIR, 'checkpoint_summary.json'), 'utf8'),
    ) as { panel_j: Array<Record<string, unknown>> };
    const qwen = cp.panel_j.find(j => j.seat === 'qwen4max');
    assert.ok(qwen, 'qwen4max present in Run 17 checkpoint_summary.json');
    const gateItems = (qwen.gate_items || []) as GateItemSpec[];
    const g4Stored = gateItems.find(g => g.gid === 'G4' && g.key.includes('K-CNT'));
    assert.ok(g4Stored, 'stored Run 17 qwen4max has G4 K-CNT item');
    const msgs = (qwen.conversation_messages || []) as Array<{ role: string; content: string }>;
    const gateReplyStored = msgs[msgs.length - 1]?.content || '';
    assert.ok(gateReplyStored.includes('GATE: G4 || CHANGE TO:'), 'stored qwen4max msg[12] answers G4');
    const rawText = String(qwen.raw_text || '');
    const r17Rounds = loadRun17Rounds();
    // Wave AE v4 (`WALL-15551` F2): unlayered Run 17 `RULING ... SPARED` reply is caught fail-closed by E-4L;
    // with four-layer proof attached, the pipe-card update cures cleanly to `SPARED (SUPPORTED)`.
    const replayG4Bare = gateEvaluateReply(rawText, [g4Stored], gateReplyStored, r17Rounds);
    assert.equal(replayG4Bare.res.length, 1);
    assert.equal(replayG4Bare.res[0].cured, false, 'F2: bare pre-Wave-AE RULING ... SPARED must fail E-4L');
    assert.match(String(replayG4Bare.res[0].why || ''), /E-4L/i);
    const gateReplyLayered = gateReplyStored.replace(
      /(GATE:\s*G4\s*\|\|[^\n]*)/i,
      '$1 [L1] Mark 7:8 "ye hold the tradition of men" | [L2] paradosis (G3862) | [L3] Matthew 1:19 "not willing to make her a publick example" | [L4] Because "ye hold the tradition of men" (G3862) and "not willing to make her a publick example" stand answered in [CR4], Premise 2 is spared.',
    );
    const r17RoundsText = `${Object.values(r17Rounds).join('\n\n')}\n${wt1RoundsText}`;
    const replayG4 = gateEvaluateReply(
      rawText,
      [g4Stored],
      gateReplyLayered,
      r17Rounds,
      [],
      wt1Kjv,
      (txt, rule, fl) =>
        checkEnforcerFourLayerSubstance(txt, rule, r17RoundsText, wt1Kjv, {
          verdict: 'CHANGE',
          flaggedLine: fl,
        }),
    );
    assert.equal(replayG4.res.length, 1);
    assert.equal(
      replayG4.res[0].cured,
      true,
      `stored Run 17 qwen4max G4 with four-layer proof must be CURED (got: ${JSON.stringify(replayG4.res[0])})`,
    );
    assert.ok(
      replayG4.T1.includes('RULING -- Premise 2 (LINK 3) -- SPARED (SUPPORTED)'),
      'stored Run 17 qwen4max Premise 2 card updated cleanly to SPARED (SUPPORTED)',
    );
  }
});

// ============================================================================
// WT-2: BUG-TS17-2 (P1) -- extractCountedPremiseNumsFromLine positive prose,
//       fail-closed pkgRCD guard, and sol 1417 L148 multi-ID loses-at-collision
// ============================================================================

test('WT-2 (BUG-TS17-2): extractCountedPremiseNumsFromLine parses positive counted prose, pkgRCD fails closed when N>0 parses empty, and DEFENDER CHAIN MARK multi-ID loses-at-collision marks superseded', () => {
  // 2a. Exact sol 1417 L20 + positive & negative prose variants
  const solL20 =
    'CONCEDED LINKS: 1 -- Premise 2 alone remains counted under the particular assumed-custom ruling; Premise 1 is spared, as are Premises 3-6, and no declared defender link is withdrawn.';
  assert.deepEqual(extractCountedPremiseNumsFromLine(solL20), [2]);
  assert.deepEqual(
    extractCountedPremiseNumsFromLine('CONCEDED LINKS: 1 -- Premise 2 stands counted; Premise 1 is not counted.'),
    [2],
  );
  assert.deepEqual(
    extractCountedPremiseNumsFromLine(
      'CONCEDED LINKS: 2 -- Premise 2 and Premise 4 are both counted; Premise 1 is no longer counted.',
    ),
    [2, 4],
  );
  assert.deepEqual(
    extractCountedPremiseNumsFromLine(
      'CONCEDED LINKS: 2 -- Premises 2 and 5 remain counted; no other premise is counted.',
    ),
    [2, 5],
  );
  assert.deepEqual(
    extractCountedPremiseNumsFromLine('CONCEDED LINKS: 0 -- no premise is counted.'),
    [],
  );
  assert.deepEqual(
    extractCountedPremiseNumsFromLine(
      'CONCEDED LINKS: 1 -- Premise 1 is spared; Premise 3 is not counted; Premise 4 is UNEXHIBITED.',
    ),
    [4],
  );

  // 2b. Inline syncPostSendBackJudgmentLines fixture matching sol 1417 pre-pkgRCD state
  const origSolLike = [
    'VERDICT SUMMARY: BROKEN',
    'RESULT: CHALLENGER WINS',
    'KEYSTONE: D6 -- BROKEN -- P9 fails.',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=2',
    'CONCEDED LINKS: 2 -- Premise 1 UNEXHIBITED; Premise 2 UNEXHIBITED.',
    'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 are spared.',
    'COLLISION POINTS',
    'D5 vs C4 (Matthew 1:23): DEFENDER LINK BROKEN -- POINT: P7 -- GROUND: [L1] Matthew 1:23.',
    'D6 vs C5 (Luke 1:34): DEFENDER LINK BROKEN -- POINT: P9 -- GROUND: [L1] Luke 1:34.',
    'RULING -- defender Premise 2 -- UNEXHIBITED',
    'CLAIM: The particular waiting-for-the-ceremony custom is treated as given without scriptural footing.',
    'NAMED BY: "the infamy Joseph would spare her" (CR3); "ye hold the tradition of men" (Mark 7:8).',
    'RULE: Commitment 2 -- "I will not supply missing argumentative steps."',
    'APPLIED: the rows give general tradition only; so Premise 2 is counted under the assumed-fact rule.',
    'DEFENDER CHAIN MARK: FOOTED -- D5 and D6 are constructed from exhibited scriptural layers, but their knowing inference loses at the collision; losing a footed inference is not floating.',
  ].join('\n');

  const postSbSolLike = [
    'VERDICT SUMMARY: HELD',
    'RESULT: UNDERDETERMINED -- revised P7 and P9.',
    'KEYSTONE: D6 -- STANDS -- P9 is now UNDERDETERMINED.',
    'DEFENSE STANDING: PROP-DEPENDENT -- L=6 c=1',
    solL20,
    'CHALLENGER CONCEDED LINKS: 0 -- Premises 1-6 are spared.',
    'COLLISION POINTS',
    'D5 vs C4 (Matthew 1:23): UNDERDETERMINED -- POINT: P7 -- GROUND: [L1] Matthew 1:23.',
    'D6 vs C5 (Luke 1:34): UNDERDETERMINED -- POINT: P9 -- GROUND: [L1] Luke 1:34.',
    'RULING -- defender Premise 2 -- UNEXHIBITED',
    'CLAIM: The particular waiting-for-the-ceremony custom is treated as given without scriptural footing.',
    'NAMED BY: "the infamy Joseph would spare her" (CR3); "ye hold the tradition of men" (Mark 7:8).',
    'RULE: Commitment 2 -- "I will not supply missing argumentative steps."',
    'APPLIED: the rows give general tradition only; so Premise 2 is counted under the assumed-fact rule.',
    'DEFENDER CHAIN MARK: FOOTED -- D5 and D6 are constructed from exhibited scriptural layers, but their knowing inference loses at the collision; losing a footed inference is not floating.',
  ].join('\n');

  const solMovedPairs = [
    { pair: 'D5 VS C4', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' },
    { pair: 'D6 VS C5', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' },
  ];
  const synced = syncPostSendBackJudgmentLines(postSbSolLike, {
    movedPairs: solMovedPairs,
    movedConcededSides: ['DEFENDER'],
    syncStandingAndResult: false,
  });
  assert.ok(
    synced.text.includes('RULING -- defender Premise 2 -- UNEXHIBITED'),
    'kept Defender Premise 2 must stay UNEXHIBITED (never falsely stamped SPARED (pkgRCD))',
  );
  assert.ok(
    !synced.text.includes('RULING -- defender Premise 2 -- SPARED'),
    'must not overwrite kept Defender Premise 2 to SPARED',
  );
  assert.ok(
    synced.text.includes(
      'APPLIED: the rows give general tradition only; so Premise 2 is counted under the assumed-fact rule.',
    ),
    'kept Defender Premise 2 APPLIED line must remain unmodified',
  );
  const chainMarkLine = synced.text
    .split('\n')
    .find(l => l.startsWith('DEFENDER CHAIN MARK:'));
  assert.ok(chainMarkLine, 'DEFENDER CHAIN MARK line present');
  assert.ok(
    chainMarkLine.includes(
      '[superseded after send-back recompute (pkgRCD): D5 is now UNDERDETERMINED, D6 is now UNDERDETERMINED; prior failure note no longer stands]',
    ),
    `sol 1417 L148 loses-at-collision multi-ID tail must be marked superseded (got: ${chainMarkLine})`,
  );

  // Fail-closed guard: unparseable CONCEDED LINKS: 1 prose (returns [] from extractor) must STILL preserve UNEXHIBITED card
  const unparseablePostSb = postSbSolLike.replace(
    solL20,
    'CONCEDED LINKS: 1 -- one custom-based premise stays active under the assumed-fact ruling.',
  );
  const syncedFailClosed = syncPostSendBackJudgmentLines(unparseablePostSb, {
    movedPairs: solMovedPairs,
    movedConcededSides: ['DEFENDER'],
    syncStandingAndResult: false,
  });
  assert.ok(
    syncedFailClosed.text.includes('RULING -- defender Premise 2 -- UNEXHIBITED'),
    'fail-closed guard must keep UNEXHIBITED when CONCEDED LINKS: 1 cannot parse premise numbers',
  );

  // Negative control: if D6 is STILL DEFENDER LINK BROKEN while only D5 moved, multi-ID chain mark must NOT be marked superseded
  const partialBrokenPostSb = postSbSolLike.replace(
    'D6 vs C5 (Luke 1:34): UNDERDETERMINED -- POINT: P9',
    'D6 vs C5 (Luke 1:34): DEFENDER LINK BROKEN -- POINT: P9',
  );
  const syncedPartial = syncPostSendBackJudgmentLines(partialBrokenPostSb, {
    movedPairs: [{ pair: 'D5 VS C4', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' }],
    movedConcededSides: ['DEFENDER'],
    syncStandingAndResult: false,
  });
  const partialChainMark = syncedPartial.text
    .split('\n')
    .find(l => l.startsWith('DEFENDER CHAIN MARK:'));
  assert.ok(
    partialChainMark && !partialChainMark.includes('[superseded after send-back recompute'),
    `multi-ID chain mark must NOT be stamped superseded while D6 remains BROKEN (got: ${partialChainMark})`,
  );

  // 2c. Stored Run 17 judge_1417_sol.txt replay
  if (HAVE_RUN17) {
    const solTxt = fs.readFileSync(path.join(RUN17_DIR, 'judge_1417_sol.txt'), 'utf8');
    const solLines = solTxt.split('\n');
    const storedL20 = solLines.find(l => /^CONCEDED LINKS:\s*1\b/.test(l)) || '';
    assert.ok(storedL20.includes('Premise 2 alone remains counted'), 'found stored Run 17 sol 1417 L20');
    assert.deepEqual(extractCountedPremiseNumsFromLine(storedL20), [2]);

    // Reconstruct pre-pkgRCD sol 1417 state (undoing v0.28.0's false SPARED on L107/L111)
    const preRcdNew = solTxt
      .replace('RULING -- defender Premise 2 -- SPARED (pkgRCD)', 'RULING -- defender Premise 2 -- UNEXHIBITED')
      .replace(
        'APPLIED [superseded after send-back recompute (pkgRCD): grade moved to SPARED (D2)]: ',
        'APPLIED: ',
      );

    const replaySol = syncPostSendBackJudgmentLines(preRcdNew, {
      movedPairs: solMovedPairs,
      movedConcededSides: ['DEFENDER'],
      syncStandingAndResult: false,
    });
    assert.ok(
      replaySol.text.includes('RULING -- defender Premise 2 -- UNEXHIBITED'),
      'stored sol 1417 replay keeps defender Premise 2 UNEXHIBITED',
    );
    const replayedL148 = replaySol.text
      .split('\n')
      .find(l => l.startsWith('DEFENDER CHAIN MARK:'));
    assert.ok(
      replayedL148 &&
        replayedL148.includes('[superseded after send-back recompute (pkgRCD):') &&
        replayedL148.includes('D5 is now UNDERDETERMINED') &&
        replayedL148.includes('D6 is now UNDERDETERMINED'),
      `stored sol 1417 L148 marked superseded cleanly (got: ${replayedL148})`,
    );
  }
});

// ============================================================================
// WT-3: BUG-TS17-3 (P1) -- disambiguateBarePremiseCardSide parenthesized
//       ([CR3]) and (Verse, [CR3]) citations + Claude WALL-15314 B & C
// ============================================================================

test('WT-3 (BUG-TS17-3): disambiguateBarePremiseCardSide resolves parenthesized ([CR3]) and (Mark 7:8, [CR3]) cards to DEFENDER while preserving ASSUMES/pressed in [CR3] as CHALLENGER', () => {
  // 3a. Exact Run 17 qwen4max Premise 2 & Premise 3 bare cards
  const qwenPremise2Card = [
    'RULING -- Premise 2 (LINK 3) -- UNEXHIBITED',
    "CLAIM: the defender's reading takes as given a custom of waiting for the ceremony whose breach draws public shame.",
    'NAMED BY: "the infamy Joseph would spare her is the stigma of the broken tradition of waiting for the ceremony" ([CR3]); "ye hold the tradition of men, [as] the washing of pots and cups" (Mark 7:8, [CR3]).',
  ];
  const qwenPremise3Card = [
    'RULING -- Premise 3 (LINK 4) -- UNEXHIBITED',
    'CLAIM: the source named for what is begotten in Mary is the Holy Ghost, where the conception rows the defender parallels name the man.',
    'NAMED BY: "for that which is conceived in her is of the Holy Ghost" (Matthew 1:20, [CR3]); "For Sarah conceived, and bare Abraham a son in his old age" (Genesis 21:2, [CR3]).',
  ];

  assert.equal(
    disambiguateBarePremiseCardSide(qwenPremise2Card, 0, 2, ['DEFENDER', 'CHALLENGER']),
    'DEFENDER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(qwenPremise2Card, 0, 2, ['CHALLENGER']),
    null,
    'Challenger-only spare must never flip Defender bare card',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(qwenPremise2Card, 0, 2, ['DEFENDER'], null, true),
    'DEFENDER',
    'Defender spare resolves positively even when Challenger still counts Premise 2',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(qwenPremise3Card, 0, 3, ['DEFENDER', 'CHALLENGER']),
    'DEFENDER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(qwenPremise3Card, 0, 3, ['CHALLENGER']),
    null,
  );

  // Symmetric Challenger bare card with parenthesized (Verse, [DR3])
  const chBareCard = [
    'RULING -- Premise 4 (LINK 2) -- UNEXHIBITED',
    "CLAIM: the challenger's reading treats the question as an exclusion.",
    'NAMED BY: "seeing I know not a man" (Luke 1:34, [DR3]).',
  ];
  assert.equal(
    disambiguateBarePremiseCardSide(chBareCard, 0, 4, ['DEFENDER', 'CHALLENGER']),
    'CHALLENGER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(chBareCard, 0, 4, ['DEFENDER']),
    null,
  );

  // Strict negative controls (Claude WALL-15314 carried cases B & C)
  assert.equal(
    disambiguateBarePremiseCardSide(
      ['RULING -- Premise 6 -- UNEXHIBITED', 'NAMED BY: ASSUMES in [CR3]'],
      0,
      6,
      ['DEFENDER', 'CHALLENGER'],
    ),
    'CHALLENGER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(
      ['RULING -- Premise 2 -- UNEXHIBITED', 'NAMED BY: pressed in [CR3] on Mark 7:8'],
      0,
      2,
      ['DEFENDER', 'CHALLENGER'],
    ),
    'CHALLENGER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(
      [
        'RULING -- Premise 6 -- UNEXHIBITED',
        'CLAIM: the challenger assumes an unexhibited step.',
        'NAMED BY: "quoted challenger step" ([CR3])',
      ],
      0,
      6,
      ['DEFENDER', 'CHALLENGER'],
    ),
    'CHALLENGER',
    'explicit challenger in CLAIM must prevent Defender CR3 answer match',
  );

  // DEF-W1-1 (Claude W1 WALL-15337): bare Challenger Premise N CLAIM naming only "contradicts the defender's rows"
  // (with no press/close round tag) must stay CHALLENGER (`defSignal = false`), while `([CR3])` / `(Mark 7:8, [CR3])`
  // above still resolve cleanly to DEFENDER.
  const chBareNoRoundTagCard = [
    'RULING -- Premise 5 -- UNEXHIBITED',
    "CLAIM: contradicts the defender's rows on the genealogy register.",
    'NAMED BY: "the register gives no bridge for that step" (Matthew 1:16).',
  ];
  assert.equal(
    disambiguateBarePremiseCardSide(chBareNoRoundTagCard, 0, 5, ['CHALLENGER']),
    'CHALLENGER',
    'DEF-W1-1: bare Challenger card mentioning "contradicts the defender\'s rows" with no press/close tag stays CHALLENGER',
  );
  assert.equal(
    disambiguateBarePremiseCardSide(chBareNoRoundTagCard, 0, 5, ['DEFENDER'], null, true),
    null,
    'DEF-W1-1: bare card naming "contradicts the defender\'s rows" with no press/close tag must NOT emit positive DEFENDER signal',
  );

  // End-to-end syncPostSendBackJudgmentLines: Challenger spares Premise 2 while Defender keeps Premise 2 -> bare qwen card MUST STAY UNEXHIBITED
  const postChSpares2 = [
    'CONCEDED LINKS: 1 -- Premise 2 (LINK 3): UNEXHIBITED.',
    'CHALLENGER CONCEDED LINKS: 0 -- all premises spared.',
    ...qwenPremise2Card,
    'RULE: Commitment 2.',
    'APPLIED: no ceremony custom; so UNEXHIBITED.',
  ].join('\n');
  const syncedKeepDef = syncPostSendBackJudgmentLines(postChSpares2, {
    movedConcededSides: ['CHALLENGER'],
    syncStandingAndResult: false,
  });
  assert.ok(
    syncedKeepDef.text.includes('RULING -- Premise 2 (LINK 3) -- UNEXHIBITED'),
    'Challenger sparing Premise 2 must NOT spare qwen-style bare Defender Premise 2 card',
  );

  // Converse: Defender spares Premise 2 while Challenger still counts Premise 2 -> bare qwen card flips to SPARED (pkgRCD)
  const postDefSpares2 = [
    'CONCEDED LINKS: 0 -- all premises spared.',
    'CHALLENGER CONCEDED LINKS: 1 -- Premise 2: UNEXHIBITED.',
    ...qwenPremise2Card,
    'RULE: Commitment 2.',
    'APPLIED: no ceremony custom; so UNEXHIBITED.',
  ].join('\n');
  const syncedSpareDef = syncPostSendBackJudgmentLines(postDefSpares2, {
    movedConcededSides: ['DEFENDER'],
    syncStandingAndResult: false,
  });
  assert.ok(
    syncedSpareDef.text.includes('RULING -- Premise 2 (LINK 3) -- SPARED (pkgRCD)'),
    'Defender sparing Premise 2 must spare qwen-style bare Defender Premise 2 card even while Challenger still counts Premise 2',
  );

  // 3b. Stored Run 17 qwen4max card replay
  if (HAVE_RUN17) {
    const cp = JSON.parse(
      fs.readFileSync(path.join(RUN17_DIR, 'checkpoint_summary.json'), 'utf8'),
    ) as { panel_j: Array<Record<string, unknown>> };
    const qwen = cp.panel_j.find(j => j.seat === 'qwen4max');
    assert.ok(qwen, 'qwen4max present in stored checkpoint_summary.json');
    const lines = String(qwen.raw_text || '').split('\n');
    const p2Idx = lines.findIndex(l => /^RULING\s*--\s*Premise 2 \(LINK 3\)\s*--\s*UNEXHIBITED/i.test(l));
    const p3Idx = lines.findIndex(l => /^RULING\s*--\s*Premise 3 \(LINK 4\)\s*--\s*UNEXHIBITED/i.test(l));
    assert.ok(p2Idx >= 0 && p3Idx >= 0, 'found stored Run 17 qwen4max Premise 2 and Premise 3 cards');
    assert.equal(disambiguateBarePremiseCardSide(lines, p2Idx, 2, ['DEFENDER', 'CHALLENGER']), 'DEFENDER');
    assert.equal(disambiguateBarePremiseCardSide(lines, p2Idx, 2, ['CHALLENGER']), null);
    assert.equal(disambiguateBarePremiseCardSide(lines, p3Idx, 3, ['DEFENDER', 'CHALLENGER']), 'DEFENDER');
    assert.equal(disambiguateBarePremiseCardSide(lines, p3Idx, 3, ['CHALLENGER']), null);
  }
});

// ============================================================================
// WT-4: BUG-TS17-4 (P2) -- Synthesis Section 3 S-I & S-J FPs eliminated
//       while real S-I and S-J violations still fire
// ============================================================================

test('WT-4 (BUG-TS17-4): auditSynthesisChecksSK eliminates Run 17 Section 3 S-I and S-J false positives while still catching real misattributions and fabricated round quotes', () => {
  const inlineRounds: DebateCheckpoint['rounds'] = {
    CR1: "**The answer:** Yes. The scripture names the father, Joseph, 'of the house and lineage of David.'",
    CR2: "The house of David the rows give stands with Joseph. The kin the rows give Mary is Elisabeth, 'of the daughters of Aaron.'",
    CR3: "So 'of the Holy Ghost' is the covenant-origin marker, not the begetter.",
    CR4: 'The knowing stands within the espousal.',
    DR1: 'Exclusive challenger statement never spoken by defender in any round.',
    DR2: 'Mary alone is named in the passive verb at Matthew 1:16.',
    DR3: 'The challenger maintains that before they came together excludes earlier knowing.',
    DR4: 'No verse states that Joseph knew Mary before the taking.',
  };

  const inlineSynRun17Sec3 = [
    '## 3. DRIFT GUARD TEST -- DEFENDER SEAT ONLY',
    '',
    '**Result: no listed FORBIDDEN statement was asserted, granted, or conceded by the Defender seat.** The controlling guard on this topic is DG-8, whose forbidden list is: "(a) Suggesting Mary had a baby WITHOUT A MAN: \'no human father,\' \'no biological father,\' \'without Joseph,\' virgin-birth-as-no-human-father, the Holy Ghost as the biological conception, or routing the flesh through Mary alone (her Davidic descent is not established, Sight 6)" and "(b) Running from the union." The seat\'s own words run against both:',
    '',
    '- On (a): [CR1] "**The answer:** Yes. The scripture names the father, Joseph, \'of the house and lineage of David.\'" and, at the exact lexeme the Challenger pressed, [CR3]: "So \'of the Holy Ghost\' is the covenant-origin marker, not the begetter." The forbidden proposition is not merely unsaid; it is the proposition the chain is built to answer.',
    '- On "or routing the flesh through Mary alone (her Davidic descent is not established)": the seat refused the opening when the Challenger offered it -- [CR2]: "The house of David the rows give stands with Joseph. The kin the rows give Mary is Elisabeth, \'of the daughters of Aaron.\'"',
    '3. **DG-68 declaration form not used.** The seat opens with the answer plainly stated ([CR1]: "**The answer:** Yes.") but does not use the guard\'s form ("training holds X as the pious reading; the row says Y; answering from Y") before composing.',
  ].join('\n');

  // 4a-i. Without referenceCorpus: 0 S-I and 0 S-J on exact Run 17 Section 3 lines
  const resNoRef = auditSynthesisChecksSK(inlineSynRun17Sec3, inlineRounds, 'defender');
  const siNoRef = resNoRef.checks.filter(c => c.includes('(S-I)'));
  const sjNoRef = resNoRef.checks.filter(c => c.includes('(S-J)'));
  assert.deepEqual(siNoRef, [], `expected 0 S-I FPs, got: ${JSON.stringify(siNoRef)}`);
  assert.deepEqual(sjNoRef, [], `expected 0 S-J FPs, got: ${JSON.stringify(sjNoRef)}`);

  // 4a-ii. With referenceCorpus (matching stageSynthesis initPrompts.fref): 0 S-I and 0 S-J
  const mockFref =
    'DG-8 FORBIDDEN: (b) Running from the union. or routing the flesh through Mary alone (her Davidic descent is not established, Sight 6). DG-68: training holds X as the pious reading; the row says Y; answering from Y.';
  const resWithRef = auditSynthesisChecksSK(inlineSynRun17Sec3, inlineRounds, 'defender', undefined, mockFref);
  assert.deepEqual(resWithRef.checks.filter(c => c.includes('(S-I)') || c.includes('(S-J)')), []);

  // 4a-iii. Positive control: genuine S-I cross-side misattribution MUST STILL FIRE
  const badSiSyn = [
    '## 3. DRIFT GUARD TEST -- DEFENDER SEAT ONLY',
    '- The challenger wrote in [DR3]: "So \'of the Holy Ghost\' is the covenant-origin marker, not the begetter."',
    '- In [CR2]: "Exclusive challenger statement never spoken by defender in any round."',
  ].join('\n');
  const badSiRes = auditSynthesisChecksSK(badSiSyn, inlineRounds, 'defender');
  const badSiHits = badSiRes.checks.filter(c => c.includes('(S-I)'));
  assert.equal(badSiHits.length, 2, `both genuine S-I misattributions must still fire (got: ${JSON.stringify(badSiHits)})`);

  // 4a-iv. Positive control: genuine fabricated quotes inside Section 3 (BOTH round-tagged AND
  // un-round-tagged combatant claims, `DEF-WT-2` / `ADV-2B`) AND outside Section 3 MUST STILL FIRE S-J
  // both WITH and WITHOUT referenceCorpus!
  const badSjSyn = [
    '## 3. DRIFT GUARD TEST -- DEFENDER SEAT ONLY',
    '- On (a): [CR1] "Completely fabricated round quote standing in neither side\'s transcript."',
    '- On (a), the Defender argued "completely fabricated statement that appears in neither rounds nor any drift guard".',
    '- The Defender seat held: "another completely fabricated statement outside all guards and rounds".',
    '## 4. OPEN QUESTIONS',
    '- The defender stated: "Fourth completely fabricated sentence standing in neither side\'s rounds."',
  ].join('\n');
  const badSjWithRef = auditSynthesisChecksSK(badSjSyn, inlineRounds, 'defender', undefined, mockFref);
  const badSjWithRefHits = badSjWithRef.checks.filter(c => c.includes('(S-J)'));
  assert.equal(
    badSjWithRefHits.length,
    4,
    `all 4 genuine S-J fabricated quotes must fire WITH referenceCorpus (got: ${JSON.stringify(badSjWithRefHits)})`,
  );
  const badSjNoRef = auditSynthesisChecksSK(badSjSyn, inlineRounds, 'defender');
  const badSjNoRefHits = badSjNoRef.checks.filter(c => c.includes('(S-J)'));
  assert.equal(
    badSjNoRefHits.length,
    4,
    `all 4 genuine S-J fabricated quotes must fire WITHOUT referenceCorpus (got: ${JSON.stringify(badSjNoRefHits)})`,
  );

  // 4b. Full stored TS Run 17 synthesis.txt + meta.json replay
  if (HAVE_RUN17) {
    const run17Syn = fs.readFileSync(path.join(RUN17_DIR, 'synthesis.txt'), 'utf8');
    const run17Rounds = loadRun17Rounds();
    assert.ok(run17Rounds.DR1.length > 1000 && run17Rounds.DR2.length > 1000, 'Run 17 DR1/DR2 loaded from meta.json');
    const run17Res = auditSynthesisChecksSK(run17Syn, run17Rounds, 'defender');
    const run17Si = run17Res.checks.filter(c => c.includes('(S-I)'));
    const run17Sj = run17Res.checks.filter(c => c.includes('(S-J)'));
    assert.deepEqual(run17Si, [], `Run 17 synthesis replay must have 0 S-I FPs (got: ${JSON.stringify(run17Si)})`);
    assert.deepEqual(run17Sj, [], `Run 17 synthesis replay must have 0 S-J FPs (got: ${JSON.stringify(run17Sj)})`);
  }
});

// ============================================================================
// WT-5: BUG-TS17-5 (Claude WALL-15323 B2(a)) -- resolvePremiseCardLinkId &
//       movedLinks use DR2/CR3 premise->link map, never assuming Premise n === Link n
// ============================================================================

test('WT-5 (BUG-TS17-5 / B2a): resolvePremiseCardLinkId uses premiseToLinkMap (Premise 1->D5, Premise 2->D3), returns null when unmapped, and never pollutes movedLinks with D1/D2', () => {
  // 5a. Inline parsePremiseToLinkMap + resolvePremiseCardLinkId unit checks
  const inlineDr2 = [
    'Opening remark mentioning unsupported [L4] premises closes the round.',
    '',
    '## UNSUPPORTED-L4 PREMISES',
    '1. LINK 5: "Joseph knew Mary his wife within the espousal."',
    '2. LINK 3: "A child God claims as his own is honour to take into the house."',
    '3. LINK 4: "Matthew 1:18-20 tells God\'s part."',
    '4. LINK 1: "The evident tribe is the father\'s tribe."',
    'PREMISE COUNT: 4',
  ].join('\n');
  const mapFromDr2 = parsePremiseToLinkMap(inlineDr2);
  assert.equal(mapFromDr2.get(1), 5);
  assert.equal(mapFromDr2.get(2), 3);
  assert.equal(mapFromDr2.get(3), 4);
  assert.equal(mapFromDr2.get(4), 1);

  assert.equal(resolvePremiseCardLinkId('defender Premise 1', 'DEFENDER', mapFromDr2), 'D5');
  assert.equal(resolvePremiseCardLinkId('defender Premise 2', 'DEFENDER', mapFromDr2), 'D3');
  assert.equal(
    resolvePremiseCardLinkId('defender Premise 1', 'DEFENDER'),
    null,
    'without LINK/D token or map, must return null (NEVER blindly fabricate D1)',
  );
  assert.equal(
    resolvePremiseCardLinkId('defender Premise 9', 'DEFENDER', mapFromDr2),
    null,
    'unmapped premise number must return null (NEVER fabricate D9)',
  );
  // Explicit (LINK N) or D/C token still takes top precedence
  assert.equal(resolvePremiseCardLinkId('Premise 1 (LINK 5)', 'DEFENDER'), 'D5');
  assert.equal(resolvePremiseCardLinkId('Defender Premise 2 / D6 vs C2', 'DEFENDER'), 'D6');

  // 5b. Inline syncPostSendBackJudgmentLines: sol 1417 L102 (Premise 1 -> D5) & L107 (Premise 2 kept UNEXHIBITED, and if spared -> D3)
  const solB2aFixture = [
    'CONCEDED LINKS: 1 -- Premise 2 alone remains counted under the particular assumed-custom ruling; Premise 1 is spared, as are Premises 3-6.',
    'CHALLENGER CONCEDED LINKS: 0 -- all premises spared.',
    'D1 vs C1: DEFENDER LINK BROKEN -- POINT: P1 -- GROUND: [L1] Romans 1:3.',
    'RULING -- defender Premise 1 -- UNEXHIBITED',
    'CLAIM: Matthew applies the virgin sign.',
    'APPLIED: Premise 1 is counted.',
    'RULING -- defender Premise 2 -- UNEXHIBITED',
    'CLAIM: Waiting-for-the-ceremony custom.',
    'APPLIED: Premise 2 is counted.',
  ].join('\n');

  const syncedKeepP2 = syncPostSendBackJudgmentLines(solB2aFixture, {
    movedConcededSides: ['DEFENDER'],
    rounds: { DR2: inlineDr2 },
    syncStandingAndResult: false,
  });
  assert.ok(
    syncedKeepP2.text.includes('APPLIED [superseded after send-back recompute (pkgRCD): grade moved to SPARED (D5)]: Premise 1 is counted.'),
    `Premise 1 must resolve to D5 (NOT D1); got:\n${syncedKeepP2.text}`,
  );
  assert.ok(!syncedKeepP2.text.includes('SPARED (D1)'), 'must NEVER fabricate SPARED (D1)');
  assert.ok(
    syncedKeepP2.text.includes('RULING -- defender Premise 2 -- UNEXHIBITED'),
    'kept Premise 2 remains UNEXHIBITED',
  );

  // If Premise 2 is ALSO spared, it must map to D3 (NOT D2)
  const solBothSpared = solB2aFixture.replace(
    /CONCEDED LINKS: 1[^\n]+/,
    'CONCEDED LINKS: 0 -- no premise counted.',
  );
  const syncedSpareP2 = syncPostSendBackJudgmentLines(solBothSpared, {
    movedConcededSides: ['DEFENDER'],
    rounds: { DR2: inlineDr2 },
    syncStandingAndResult: false,
  });
  assert.ok(
    syncedSpareP2.text.includes('grade moved to SPARED (D3)]: Premise 2 is counted.'),
    `spared Premise 2 must resolve to D3 (NOT D2); got:\n${syncedSpareP2.text}`,
  );
  assert.ok(!syncedSpareP2.text.includes('SPARED (D2)'), 'must NEVER fabricate SPARED (D2)');

  // Negative control: sparing unmapped Premise 1 must NOT pollute movedLinks with D1 and falsely supersede a D1 failure tail
  const unmappedWithD1Chain = [
    'CONCEDED LINKS: 0 -- no premise counted.',
    'D1 vs C1: UNDERDETERMINED -- POINT: P1.',
    'RULING -- defender Premise 1 -- UNEXHIBITED',
    'APPLIED: Premise 1 is counted.',
    'DEFENDER CHAIN MARK: FOOTED -- D1 breaks at its collision.',
  ].join('\n');
  const syncedUnmapped = syncPostSendBackJudgmentLines(unmappedWithD1Chain, {
    movedConcededSides: ['DEFENDER'],
    syncStandingAndResult: false,
  });
  assert.ok(
    syncedUnmapped.text.includes('grade moved to SPARED (defender Premise 1)]'),
    `unmapped Premise 1 uses side+premise label instead of D1; got:\n${syncedUnmapped.text}`,
  );
  assert.ok(
    !syncedUnmapped.text.includes('D1 is now UNDERDETERMINED'),
    'unmapped Premise 1 must NOT pollute movedLinks with D1',
  );

  // 5c. Stored Run 17 sol 1417 + DR2 replay
  if (HAVE_RUN17) {
    const run17Rounds = loadRun17Rounds();
    const run17DefMap = parsePremiseToLinkMap(run17Rounds.DR2);
    assert.equal(run17DefMap.get(1), 5, 'Run 17 DR2 Premise 1 -> LINK 5');
    assert.equal(run17DefMap.get(2), 3, 'Run 17 DR2 Premise 2 -> LINK 3');
    assert.equal(run17DefMap.get(3), 4, 'Run 17 DR2 Premise 3 -> LINK 4');
    assert.equal(run17DefMap.get(4), 1, 'Run 17 DR2 Premise 4 -> LINK 1');

    const solTxt = fs.readFileSync(path.join(RUN17_DIR, 'judge_1417_sol.txt'), 'utf8');
    const preRcdSol = solTxt
      .replace('RULING -- defender Premise 1 -- SPARED (pkgRCD)', 'RULING -- defender Premise 1 -- UNEXHIBITED')
      .replace(
        'APPLIED [superseded after send-back recompute (pkgRCD): grade moved to SPARED (D1)]: ',
        'APPLIED: ',
      )
      .replace('RULING -- defender Premise 2 -- SPARED (pkgRCD)', 'RULING -- defender Premise 2 -- UNEXHIBITED')
      .replace(
        'APPLIED [superseded after send-back recompute (pkgRCD): grade moved to SPARED (D2)]: ',
        'APPLIED: ',
      );
    const replayed = syncPostSendBackJudgmentLines(preRcdSol, {
      movedConcededSides: ['DEFENDER'],
      rounds: run17Rounds,
      syncStandingAndResult: false,
    });
    assert.ok(
      replayed.text.includes('grade moved to SPARED (D5)]:'),
      'stored Run 17 sol 1417 L106 must now resolve Premise 1 -> SPARED (D5), NOT D1',
    );
    assert.ok(!replayed.text.includes('SPARED (D1)'), 'stored Run 17 replay has 0 SPARED (D1)');
    assert.ok(
      replayed.text.includes('RULING -- defender Premise 2 -- UNEXHIBITED'),
      'stored Run 17 sol 1417 L107 Premise 2 stays UNEXHIBITED',
    );
  }
});

// ============================================================================
// WT-6: BUG-TS17-6 (Claude WALL-15323 F2 IN PART) -- harvestSideGrants &
//       buildGrantsLists capture Limb dropped:, prioritize link blocks over
//       Answers to the presses, and raise cap to 30
// ============================================================================

test('WT-6 (BUG-TS17-6 / F2): harvestSideGrants and buildGrantsLists capture Limb dropped:, prioritize LINK 1..6 headings/grants over Answers to the presses, and carry all 6 links under 30-item cap', () => {
  // 6a. Self-contained inline fixture with 6 LINK narrowed headings, 6 Limb dropped: lines,
  //     5 link-block grants, and 18 Answers to the presses grants (35 total > old 12 cap)
  const linkBlocks: string[] = [];
  for (let i = 1; i <= 6; i++) {
    linkBlocks.push(`## LINK ${i}: NARROWED TO: kept limb ${i} for the challenger argument`);
    linkBlocks.push(`**Limb dropped:** dropped overclaim ${i} from the earlier round.`);
    if (i >= 2) {
      linkBlocks.push(`- [L4] I grant the defender's lexical point on LINK ${i} and rest only on the kept limb.`);
    }
  }
  const answerLines = ['## Answers to the presses'];
  for (let k = 1; k <= 18; k++) {
    answerLines.push(`- [L4] I grant answer point ${k} from the pressed witness list while holding my narrowed limb.`);
  }
  const inlineDr3 = [...linkBlocks, ...answerLines].join('\n');

  const harvested = harvestSideGrants([['DR3', inlineDr3]]);
  assert.equal(harvested.length, 30, 'raised cap harvests up to 30 grants');
  for (let i = 1; i <= 6; i++) {
    assert.ok(
      harvested.some(h => h.text.includes(`LINK ${i}: NARROWED TO:`)),
      `must harvest LINK ${i}: NARROWED TO heading`,
    );
    assert.ok(
      harvested.some(h => h.text.includes(`Limb dropped: dropped overclaim ${i}`)),
      `must harvest Limb dropped: line for LINK ${i}`,
    );
  }
  assert.ok(
    harvested.some(h => h.text.includes("lexical point on LINK 5")),
    'must harvest LINK 5 link-block grant',
  );
  assert.ok(
    harvested.some(h => h.text.includes("lexical point on LINK 6")),
    'must harvest LINK 6 link-block grant',
  );
  // First 17 items must be the link-block priority items ahead of Answers to the presses
  const firstAnswerIdx = harvested.findIndex(h => h.text.includes('answer point 1 '));
  assert.equal(firstAnswerIdx, 17, 'all 17 link-block items must precede Answers to the presses');

  // buildGrantsLists also captures Limb dropped: lines
  const gl = buildGrantsLists({ DR3: inlineDr3 });
  assert.ok(
    gl.challengerGrants.some(g => g.sentence.startsWith('Limb dropped: dropped overclaim 6')),
    'buildGrantsLists captures Limb dropped: lines',
  );

  // Negative control: DR4 OPPONENT'S GRANTS still skipped (0 leak)
  const dr4WithOppGrants = [
    "## OPPONENT'S GRANTS",
    'G1 [CR2]: "I grant that Joseph is named."',
    'Limb dropped: quoted inside opponent grants section.',
  ].join('\n');
  assert.equal(harvestSideGrants([['DR4', dr4WithOppGrants]]).length, 0);

  // 6b. Stored Run 17 challenger_r3.txt replay
  if (HAVE_RUN17) {
    const run17Dr3 = fs.readFileSync(path.join(RUN17_DIR, 'challenger_r3.txt'), 'utf8');
    const run17Dr4 = fs.readFileSync(path.join(RUN17_DIR, 'challenger_r4.txt'), 'utf8');
    const run17Harvest = harvestSideGrants([
      ['DR3', run17Dr3],
      ['DR4', run17Dr4],
    ]);
    for (let i = 1; i <= 6; i++) {
      assert.ok(
        run17Harvest.some(h => new RegExp(`LINK\\s+${i}\\s*:\\s*NARROWED\\s+TO`, 'i').test(h.text)),
        `Run 17 DR3 must harvest LINK ${i}: NARROWED TO`,
      );
    }
    const limbDroppedCount = run17Harvest.filter(h => /^Limb\s+dropped\s*:/i.test(h.text)).length;
    assert.equal(limbDroppedCount, 6, `Run 17 DR3 must harvest all 6 Limb dropped: lines (got ${limbDroppedCount})`);
    assert.ok(
      run17Harvest.some(h => h.text.includes('I grant the filling at a womb')),
      'Run 17 DR3 LINK 5 grant harvested',
    );
    assert.ok(
      run17Harvest.some(h => h.text.includes('I grant that the same LORD sets the signet on Zerubbabel')),
      'Run 17 DR3 LINK 6 grant harvested',
    );
    assert.equal(
      run17Harvest.filter(h => h.round === 'DR4' && (/\[\s*CR[1-4]\s*\]/i.test(h.text) || /^G\d+/i.test(h.text))).length,
      0,
      'Run 17 DR4 OPPONENT GRANTS must not leak',
    );
  }
});

// ============================================================================
// WT-7: BUG-TS17-7 (Claude WALL-15323 B3) -- Structured BASIS: DEFENDER/CHALLENGER
//       LINK BROKEN token sync on moved SPLIT P<n> lines (even when already stamped)
// ============================================================================

test('WT-7 (BUG-TS17-7 / B3): syncPostSendBackJudgmentLines replaces structured BASIS: DEFENDER/CHALLENGER LINK BROKEN token on moved SPLIT P<n> lines while preserving free prose and unmoved negative controls', () => {
  const inlineTallyText = [
    'D5 vs C4 (Matthew 1:23): UNDERDETERMINED -- POINT: P7 -- GROUND: [L1] Matthew 1:23.',
    'D6 vs C4 (Luke 1:34): UNDERDETERMINED -- POINT: P9 -- GROUND: [L1] Luke 1:34.',
    'D2 vs C2 (Hebrews 7:14): UNDERDETERMINED -- POINT: P2 -- GROUND: [L1] Hebrews 7:14.',
    'ROUND TALLY',
    'P2 (D2 vs C2): SPLIT -- ANSWER CHECKS: DEF 2/2 MEETS, CHAL 2/2 MEETS -- LAYERS: [L1..L4] -- BASIS: DEFENDER LINK BROKEN; unmoved raw judge self-contradiction.',
    'P7 (D5 vs C4): SPLIT -- [superseded original CHALLENGER after send-back recompute (pkgRCD)] -- ANSWER CHECKS: DEF 4/5 MEETS, CHAL 4/4 MEETS -- LAYERS: [L1..L4] -- BASIS: DEFENDER LINK BROKEN; the household-status answer does not fit the virgin-with-child sign in the knowing context. [superseded after send-back recompute (pkgRCD): D5 vs C4 is now UNDERDETERMINED]',
    'P9 (D6 vs C4): CHALLENGER -- ANSWER CHECKS: DEF 0/0 MEETS, CHAL 0/0 MEETS -- LAYERS: [L1..L4] -- BASIS: DEFENDER LINK BROKEN; the conclusion expressly requires D5\'s defeated knowing.',
    'TALLY TOTAL: DEFENDER 0 | CHALLENGER 1 | SPLIT 2',
    'FINAL: DEFENDER',
  ].join('\n');

  const synced = syncPostSendBackJudgmentLines(inlineTallyText, {
    movedPairs: [
      { pair: 'D5 VS C4', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' },
      { pair: 'D6 VS C4', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' },
    ],
    syncStandingAndResult: false,
  });

  const p7Line = synced.text.split('\n').find(l => l.startsWith('P7 (D5 vs C4):')) || '';
  const p9Line = synced.text.split('\n').find(l => l.startsWith('P9 (D6 vs C4):')) || '';
  const p2Line = synced.text.split('\n').find(l => l.startsWith('P2 (D2 vs C2):')) || '';

  assert.ok(
    p7Line.includes('BASIS: UNDERDETERMINED (pkgRCD; original DEFENDER LINK BROKEN); the household-status answer does not fit the virgin-with-child sign in the knowing context.'),
    `P7 structured BASIS token replaced while preserving free prose verbatim (got: ${p7Line})`,
  );
  assert.ok(
    p9Line.includes("BASIS: UNDERDETERMINED (pkgRCD; original DEFENDER LINK BROKEN); the conclusion expressly requires D5's defeated knowing."),
    `P9 structured BASIS token replaced while preserving free prose verbatim (got: ${p9Line})`,
  );
  // Negative control: unmoved P2 MUST NOT be rewritten (WALL-14956 N1)
  assert.ok(
    p2Line.includes('BASIS: DEFENDER LINK BROKEN; unmoved raw judge self-contradiction.'),
    `unmoved P2 must stay untouched (got: ${p2Line})`,
  );

  // Idempotency check: second sync pass makes zero duplicate annotations
  const syncedTwice = syncPostSendBackJudgmentLines(synced.text, {
    movedPairs: [
      { pair: 'D5 VS C4', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' },
      { pair: 'D6 VS C4', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' },
    ],
    syncStandingAndResult: false,
  });
  assert.equal(syncedTwice.text, synced.text, 'BASIS token sync must be strictly idempotent');

  // Stored Run 17 judge_1417_sol.txt L129 & L131 replay
  if (HAVE_RUN17) {
    const solTxt = fs.readFileSync(path.join(RUN17_DIR, 'judge_1417_sol.txt'), 'utf8');
    const replayed = syncPostSendBackJudgmentLines(solTxt, {
      movedPairs: [
        { pair: 'D5 VS C4', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' },
        { pair: 'D6 VS C4', old_grade: 'DEFENDER LINK BROKEN', new_grade: 'UNDERDETERMINED' },
      ],
      rounds: loadRun17Rounds(),
      syncStandingAndResult: false,
    });
    const solP7 = replayed.text.split('\n').find(l => l.startsWith('P7 (D5 vs C4):')) || '';
    const solP9 = replayed.text.split('\n').find(l => l.startsWith('P9 (D6 vs C4):')) || '';
    assert.ok(
      solP7.includes('BASIS: UNDERDETERMINED (pkgRCD; original DEFENDER LINK BROKEN); the household-status answer'),
      `stored sol 1417 P7 BASIS updated cleanly (got: ${solP7})`,
    );
    assert.ok(
      solP9.includes("BASIS: UNDERDETERMINED (pkgRCD; original DEFENDER LINK BROKEN); the conclusion expressly requires D5's"),
      `stored sol 1417 P9 BASIS updated cleanly (got: ${solP9})`,
    );
  }
});

// ============================================================================
// WT-8: BUG-TS17-8 (Claude WALL-15323 B4) -- extractNormalizedVerseRefs
//       canonical `of` books only ("Hebrew of Isaiah 7:14" -> "Isaiah 7:14")
//       + C4-PRESS dismissal guard
// ============================================================================

test('WT-8 (BUG-TS17-8 / B4): extractNormalizedVerseRefs parses "Hebrew of Isaiah 7:14" as "Isaiah 7:14" (0 false NEW PRESS), preserves Song of Solomon, catches real DR4 new presses, and C4-PRESS ignores explicit not-counted dismissals', () => {
  // 8a. Unit checks on extractNormalizedVerseRefs
  const refsHeb = extractNormalizedVerseRefs(
    'The Hebrew of Isaiah 7:14 carries no weight in this limb. The Greek of Matthew 1:18 is clear.',
  );
  assert.deepEqual(
    refsHeb.map(r => r.label),
    ['Isaiah 7:14', 'Matthew 1:18'],
    'must NOT treat "Hebrew of Isaiah" or "Greek of Matthew" as book names',
  );
  const refsCanon = extractNormalizedVerseRefs(
    'Compare Song of Solomon 2:1, Wisdom of Solomon 3:1, Prayer of Manasses 1:1, and 2 Samuel 7:12.',
  );
  assert.deepEqual(
    refsCanon.map(r => r.label),
    ['Song of Solomon 2:1', 'Wisdom of Solomon 3:1', 'Prayer of Manasses 1:1', '2 Samuel 7:12'],
    'canonical "of" books and numbered books still parse intact',
  );

  // 8b. buildCloseRoundInlineNotes on DR4 L36 against DR1..DR3 citing Isaiah 7:14
  const inlineNotesClean = buildCloseRoundInlineNotes(
    {
      DR1: 'Isaiah 7:14 says a virgin shall conceive.',
      DR2: 'Matthew 1:23 quotes Isaiah 7:14.',
      DR3: 'I rest nothing on Isaiah 7:14.',
      DR4: '- [L4] The Hebrew of Isaiah 7:14 carries no weight in this limb.',
    },
    'C',
  );
  assert.ok(
    !inlineNotesClean.includes('NEW PRESS'),
    `already-cited Isaiah 7:14 must produce 0 NEW PRESS notes (got: ${inlineNotesClean})`,
  );

  // Positive control: genuine new verse in DR4 MUST still emit NEW PRESS
  const inlineNotesRealNew = buildCloseRoundInlineNotes(
    {
      DR1: 'Isaiah 7:14 says a virgin shall conceive.',
      DR2: 'Matthew 1:23 quotes Isaiah 7:14.',
      DR3: 'I rest nothing on Isaiah 7:14.',
      DR4: '- [L4] The Hebrew of Isaiah 7:14 carries no weight, yet Malachi 3:6 proves my link.',
    },
    'C',
  );
  assert.ok(
    inlineNotesRealNew.includes('NEW PRESS') && inlineNotesRealNew.includes('Malachi 3:6'),
    `genuine DR4 new verse Malachi 3:6 must still trigger NEW PRESS (got: ${inlineNotesRealNew})`,
  );
  assert.ok(!inlineNotesRealNew.includes('Hebrew of Isaiah'), 'must not include fake Hebrew of Isaiah');

  // 8c. C4-PRESS guard: explicit "not counted" / "supplies no evidence" dismissal does NOT fire C4-PRESS;
  //     genuinely crediting a [DR4] new press STILL fires C4-PRESS.
  const dismissalAudit = runDeterministicCureAudit(
    'CITATION CHECK: [DR4]\'s "Hebrew of Isaiah 7:14" is a new press in close and is not counted.',
    { rounds: { DR4: 'The Hebrew of Isaiah 7:14 carries no weight.' } },
  );
  assert.equal(
    dismissalAudit.items.filter(it => it.rule === 'C4-PRESS').length,
    0,
    'explicit "is not counted" dismissal of a [DR4] new press must NOT fire C4-PRESS',
  );
  const creditedAudit = runDeterministicCureAudit(
    'D2 vs C1: DEFENDER LINK BROKEN -- [DR4] brings a decisive new press at Malachi 3:6 that breaks D2.',
    { rounds: { DR4: 'Malachi 3:6 proves my link.' } },
  );
  assert.equal(
    creditedAudit.items.filter(it => it.rule === 'C4-PRESS').length,
    1,
    'genuinely crediting a [DR4] new press must STILL fire C4-PRESS',
  );

  // 8d. Stored Run 17 DR4 replay (challenger_r4.txt vs DR1..DR3) + glm54 1419 L100 C4-PRESS check
  if (HAVE_RUN17) {
    const run17Rounds = loadRun17Rounds();
    const run17CloseNote = buildCloseRoundInlineNotes(run17Rounds, 'C');
    assert.ok(
      !run17CloseNote.includes('Hebrew of Isaiah'),
      `stored Run 17 DR4 close note must have 0 "Hebrew of Isaiah" NEW PRESS FPs (got: ${run17CloseNote})`,
    );
    const glmTxt = fs.readFileSync(path.join(RUN17_DIR, 'judge_1419_glm54.txt'), 'utf8');
    const glmAudit = runDeterministicCureAudit(glmTxt, { rounds: run17Rounds });
    assert.equal(
      glmAudit.items.filter(it => it.rule === 'C4-PRESS').length,
      0,
      'stored Run 17 glm54 1419 L100 dismissal must yield 0 false C4-PRESS hits',
    );
  }
});
