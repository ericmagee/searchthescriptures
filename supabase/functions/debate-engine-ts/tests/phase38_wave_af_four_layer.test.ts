import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { extractMultilineCureBlocks } from '../core/cure.ts';
import { parseFourLayerWhy } from '../core/enforcer_parse.ts';
import { eLayGateCure2024, gateEvaluateReply, type GateItemSpec } from '../core/gate.ts';
import {
  checkL4TwoLayerFooting,
  checkSubstantiveL4Inference,
  scanPkgLayFourLayerProof,
  verifyL4RefBoundQuotesAgainstKjv,
} from '../core/panel_cure_audit.ts';
import {
  checkEnforcerFourLayerSubstance,
  extractFourLayerVerseRefs,
  runCureEvaluate,
  runRereadAndGate,
} from '../core/panel_pipeline.ts';
import type { JudgeSeatOutcome } from '../orchestrator/types.ts';
import {
  buildEnforcerFollowupMessages,
  buildJudgeEnforcerMessages,
  buildRereadMessages,
  CURE_RULE_GENERAL,
  REREAD_HEAD,
} from '../prompts/panel_prompts.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

interface StoredRow {
  id: number;
  debate_id: string;
  run_token: string;
  seat: string;
  seat_role: string;
  judge_model: string;
  kind: string;
  rule: string;
  item: string;
  flagged_line: string | null;
  response_line: string | null;
  cure_status: string | null;
  cure_reason: string | null;
  full_reply?: string | null;
}

interface Run27Fixture {
  description: string;
  run27_token: string;
  run27_kjvMap: Record<string, string>;
  run27_rounds: Record<'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4', string>;
  judge_stands_lines: {
    '1447_sol': string;
    '1448_chatgpt': string;
  };
  rows: StoredRow[];
}

interface Wall15548Fixture {
  run26_kjvMap: Record<string, string>;
  run26_rounds: Record<'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4', string>;
  rows: StoredRow[];
}

const __dir = dirname(fileURLToPath(import.meta.url));
const fix27 = JSON.parse(
  readFileSync(join(__dir, 'fixtures', 'wall15568_run27_replay_rows.json'), 'utf8'),
) as Run27Fixture;
const fix26 = JSON.parse(
  readFileSync(join(__dir, 'fixtures', 'wall15548_replay_rows.json'), 'utf8'),
) as Wall15548Fixture;

const kjv27 = new Map<string, string>(Object.entries(fix27.run27_kjvMap));
const rt27 = Object.values(fix27.run27_rounds).filter(Boolean).join('\n\n');
const kjv26 = new Map<string, string>(Object.entries(fix26.run26_kjvMap));
const rt26 = Object.values(fix26.run26_rounds).filter(Boolean).join('\n\n');

function getRow27(id: number): StoredRow {
  const r = fix27.rows.find(x => x.id === id);
  assert(r, `Missing Run 27 fixture row ${id}`);
  return r!;
}

function getRow26(id: number): StoredRow {
  const r = fix26.rows.find(x => x.id === id);
  assert(r, `Missing Run 26 fixture row ${id}`);
  return r!;
}

function extractWhyFromResponseLine(resp: string): string {
  const m = String(resp || '').match(/--\s*(?:DISAGREE|AGREE)\s*(?:--\s*RIGHT\s*:\s*[^-]+)?--\s*([\s\S]+)$/i);
  return m ? m[1].trim() : String(resp || '').trim();
}

function makeOutcome(seat: string, rawText: string, drvItems: Record<string, unknown>[] = []): JudgeSeatOutcome {
  return {
    seat,
    pool_seat: seat,
    fam: 'openai',
    api_model: seat,
    role: 'panel',
    raw_text: rawText,
    framework_verdict: 'HELD',
    defense_standing: 'SELF-SUPPORTED',
    challenge_standing: 'SELF-SUPPORTED',
    conceded_links: 0,
    challenger_conceded_links: 0,
    drv_items: drvItems,
    drv_uncured: drvItems.length,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
  } as unknown as JudgeSeatOutcome;
}

async function main(): Promise<void> {
  let passed = 0;
  const runTest = async (name: string, fn: () => Promise<void> | void) => {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  console.log('=== Phase 38: Wave AF v2 (v0.42.0) WALL-15564 (N1/K1) + WALL-15568 (B1/B2/B3/B5) Four-Layer Suite ===');

  // 1. Version & fixture integrity
  await runTest('1. SERVICE_VERSION is >= 0.42.0 and wall15568_run27_replay_rows.json holds all required Run 27 rows', () => {
    assert(
      /^0\.(?:4[2-9]|[5-9]\d)\.\d+$/.test(SERVICE_VERSION),
      `Expected SERVICE_VERSION >= 0.42.0, got ${SERVICE_VERSION}`,
    );
    assert(fix27.rows.length === 39, `Expected 39 Run 27 rows in fixture, got ${fix27.rows.length}`);
    assert(kjv27.size >= 150, `Expected Run 27 kjvMap loaded (>=150 verses), got ${kjv27.size}`);
    assert(Boolean(fix27.judge_stands_lines['1447_sol']), 'Missing 1447_sol judge STANDS line');
    assert(Boolean(fix27.judge_stands_lines['1448_chatgpt']), 'Missing 1448_chatgpt judge STANDS line');
  });

  // 2. WALL-15564 N1: Substantive reasoning step from quoted layer words in [L4]
  await runTest('2. WALL-15564 N1: all 3 verbatim N1 probes HOLD; 83169, J1 probes, H1 weigh probes, and H2 positive controls PASS', () => {
    const n1BaseLayers = parseFourLayerWhy(
      '[L1] Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost." | ' +
      '[L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
      '[L3] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;" | [L4] placeholder',
    );
    const n1Probes: Array<[string, string]> = [
      [
        'N1-P1 (1-word ref+quote + bare verdict jump)',
        'Matthew 1:20 "Ghost" and Matthew 1:18 "found" decide it, so the defender link is broken.',
      ],
      [
        'N1-P2 (bare occurrence after because)',
        'The loins comparison supports descent across generations, so premise 6 is spared because "seed" is used.',
      ],
      [
        'N1-P3 (both readings remain possible)',
        'Both readings remain possible on these rows, so the grade is UNDERDETERMINED.',
      ],
      [
        'DEF-WAF1-3 N1-BYP1 (verdict-first bare occurrence)',
        'The defender link is broken because Matthew 1:20 "Ghost" and Matthew 1:18 "found" appear in the text.',
      ],
      [
        'DEF-WAF1-3 N1-BYP2 (verdict-first bare spared)',
        'Premise 6 is spared because "seed" is used.',
      ],
    ];
    for (const [label, l4] of n1Probes) {
      const sub = checkSubstantiveL4Inference(l4, 2, n1BaseLayers);
      const fullPayload =
        '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
        '[L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."; Romans 1:3 "made of the seed of David according to the flesh;" | ' +
        `[L4] ${l4}`;
      const e4l = checkEnforcerFourLayerSubstance(fullPayload, 'K-SU', rt27, kjv27, { verdict: 'DISAGREE' });
      console.log(`    N1 HOLD ${label}: sub=${sub.ok} e4l=${e4l.ok} -- ${e4l.reason}`);
      assert(!sub.ok, `N1 probe MUST HOLD in checkSubstantiveL4Inference: ${label}`);
      assert(!e4l.ok, `N1 probe MUST HOLD in checkEnforcerFourLayerSubstance: ${label}`);
    }

    // DEF-WAF1-3 N1-FALSE-HOLD1: substantive post-`so` `because`/`for` explanation MUST PASS (<= 100c),
    // while bare prepositional `for the defender` MUST STILL HOLD!
    const n1PostSoGood =
      'Matthew 1:20 "Holy Ghost" and Matthew 1:18 "came together", so it breaks because divine origin precedes union.';
    const n1PostSoShort =
      'Matt 1:20 "Holy Ghost" & Matt 1:18 "came together", so it breaks because divine origin precedes.';
    const rPostSoGood = checkSubstantiveL4Inference(n1PostSoShort, 2, n1BaseLayers);
    assert(rPostSoGood.ok, `DEF-WAF1-3 N1-FALSE-HOLD1 MUST PASS, got: ${rPostSoGood.reason}`);
    const rPostSoFull = checkEnforcerFourLayerSubstance(
      '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
        '[L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
        `[L4] ${n1PostSoShort}`,
      'K-SU',
      rt27,
      kjv27,
      { verdict: 'DISAGREE' },
    );
    assert(rPostSoFull.ok, `DEF-WAF1-3 N1-FALSE-HOLD1 end-to-end MUST PASS, got: ${rPostSoFull.reason}`);
    const n1PostSoForGood =
      'Matt 1:20 "Holy Ghost" & Matt 1:18 "came together", so it breaks for divine origin precedes it.';
    const rPostSoForGood = checkSubstantiveL4Inference(n1PostSoForGood, 2, n1BaseLayers);
    assert(rPostSoForGood.ok, `DEF-WAF1-3 causal-for MUST PASS, got: ${rPostSoForGood.reason}`);
    const n1ForDefenderBare =
      'Matthew 1:20 "Ghost" and Matthew 1:18 "found", so the link is broken for the defender.';
    const rForDefenderBare = checkSubstantiveL4Inference(n1ForDefenderBare, 2, n1BaseLayers);
    assert(!rForDefenderBare.ok, `DEF-WAF1-3 bare "for the defender" MUST HOLD`);
    assert(n1PostSoGood.length > 100, 'Over-100c control kept for clarity');
    console.log(
      `    N1 DEF-WAF1-3: N1-FALSE-HOLD1=${rPostSoGood.ok}/${rPostSoFull.ok} causal-for=${rPostSoForGood.ok} bare-for-defender=${rForDefenderBare.ok}`,
    );

    // Positive controls MUST PASS: Run 26 83169 (0 layer/N1 defects; >100c pre-cap), both J1 probes, both H1 weigh probes, H2 positive control
    const r83169 = getRow26(83169);
    const chk83169 = checkEnforcerFourLayerSubstance(
      extractWhyFromResponseLine(r83169.response_line || ''),
      'E-APPLY S7',
      rt26,
      kjv26,
      { verdict: 'DISAGREE', flaggedLine: r83169.flagged_line || '' },
    );
    assert(
      chk83169.ok || (chk83169.missing.length === 1 && chk83169.missing[0].includes('100-character maximum')),
      `N1 control 83169 must PASS or fail ONLY on Wave AH 100-char cap, got: ${chk83169.reason}`,
    );

    const j1Base =
      '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" | ' +
      '[L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost"; Matthew 1:24 "took unto him his wife"; Matthew 1:25 "knew her not till she had brought forth her firstborn son" | [L4] ';
    for (const [label, l4] of [
      [
        'J1-P1',
        'Weighing Matthew 1:20 "of the Holy Ghost" with Matthew 1:18 "before they came together" dates it.',
      ],
      [
        'J1-P2',
        'Weighing Matthew 1:20 "conceived in her" with Matthew 1:18 "before they came together" dates it.',
      ],
    ] as const) {
      const r = checkEnforcerFourLayerSubstance(`${j1Base}${l4}`, 'K-SU', rt26, kjv26, { verdict: 'DISAGREE' });
      assert(r.ok, `N1 control ${label} MUST PASS, got: ${r.reason}`);
    }
    for (const h1 of [
      'Weighing Matthew 1:20 "of the Holy Ghost" with Matthew 1:18 "before they came together" dates it.',
      "Weighing Numbers 1:18 'house of their fathers' with Luke 2:4 'house of David' breaks D6.",
    ]) {
      const r = checkSubstantiveL4Inference(h1, 2, n1BaseLayers);
      assert(r.ok, `N1 control H1 weigh probe MUST PASS, got: ${r.reason}`);
    }
    const h2Layers = parseFourLayerWhy(
      '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] placeholder',
    );
    const h2Good =
      'Ancestral loins fit, so premise 6 is spared because Romans 1:3 states "seed of David".';
    const rH2 = checkSubstantiveL4Inference(h2Good, 2, h2Layers);
    assert(rH2.ok, `N1 control H2 positive control MUST PASS, got: ${rH2.reason}`);
    console.log('    N1 CONTROLS (83169, J1-P1, J1-P2, H1x2, H2): ALL PASS');
  });

  // 3. WALL-15564 K1: Verse-bound [L4] quote verification against kjvMap across ALL 3 paths + fail-closed
  await runTest('3. WALL-15564 K1: wrong-verse [L4] quote HOLDS across E-4L, Gate, and pkgLAY (and fails closed without kjvMap); J1 PASSES', () => {
    const k1WrongL4 =
      'Weighing Matthew 1:20 "before they came together" with Matthew 1:18 "found with child" dates it.';
    const k1Direct = verifyL4RefBoundQuotesAgainstKjv(k1WrongL4, kjv27);
    assert(!k1Direct.ok && /Matthew 1:20/i.test(k1Direct.reason), `K1 direct MUST HOLD wrong-verse quote, got: ${JSON.stringify(k1Direct)}`);

    const k1NoMap = verifyL4RefBoundQuotesAgainstKjv(
      'Weighing Matthew 1:20 "of the Holy Ghost" alongside Matthew 1:18 "before they came together" shows the child was found of the Holy Ghost.',
      null,
    );
    assert(!k1NoMap.ok && /fail-closed/i.test(k1NoMap.reason), `K1 MUST fail closed when kjvMap absent, got: ${JSON.stringify(k1NoMap)}`);

    const k1MissingVerse = verifyL4RefBoundQuotesAgainstKjv(
      'Weighing Matthew 1:20 "of the Holy Ghost" shows origin.',
      new Map([['Matthew 1:18', kjv27.get('Matthew 1:18')!]]),
    );
    assert(!k1MissingVerse.ok && /not loaded in kjvMap/i.test(k1MissingVerse.reason), `K1 MUST fail closed when verse missing from kjvMap, got: ${JSON.stringify(k1MissingVerse)}`);

    const k1Full =
      '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." | ' +
      '[L2] gennao (G1080), to procreate | ' +
      '[L3] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost." | ' +
      `[L4] ${k1WrongL4}`;
    const k1E4l = checkEnforcerFourLayerSubstance(k1Full, 'K-SU', rt27, kjv27, { verdict: 'DISAGREE' });
    assert(!k1E4l.ok && /Matthew 1:20/i.test(k1E4l.reason), `K1 E-4L MUST HOLD wrong-verse quote, got: ${k1E4l.reason}`);

    const k1Gate = eLayGateCure2024(
      { gid: 'G-K1', key: 'D1 vs C1', lines: ['D1 vs C1: LINK BROKEN'], lay: { kind: 'ADVERSE-COL' } },
      { id: 'G-K1', ans: 'CHANGE TO', to: `D1 vs C1: CHALLENGER LINK BROKEN -- ${k1Full}`, why: '' },
      { kjvMap: kjv27 },
    );
    assert(!k1Gate.cured && /Matthew 1:20/i.test(k1Gate.why), `K1 Gate MUST HOLD wrong-verse quote, got: ${JSON.stringify(k1Gate)}`);

    const k1Lay = scanPkgLayFourLayerProof(`D1 vs C1: CHALLENGER LINK BROKEN -- ${k1Full}`, kjv27, fix27.run27_rounds);
    assert(
      k1Lay.some(h => /Matthew 1:20/i.test(h.why)),
      `K1 pkgLAY MUST flag wrong-verse quote in [L4], got: ${JSON.stringify(k1Lay)}`,
    );

    // Verify extractFourLayerVerseRefs also extracts verses named in [L4] for live hydration
    const hydratedRefs = extractFourLayerVerseRefs('[L1] Matthew 1:18 "before they came together" | [L4] Luke 2:5 "espoused wife"');
    assert(
      hydratedRefs.some(r => r.book === 'Luke' && r.chapter === 2 && r.verse === 5),
      `extractFourLayerVerseRefs MUST include [L4] canonical verse refs, got: ${JSON.stringify(hydratedRefs)}`,
    );

    // DEF-WAF1-2: cross-clause unattributed quotes MUST NOT falsely bind to clause 1's verse ref (K1-POS1/POS2),
    // while `Ref (G1080) says "..."` (K1-NEG4) MUST still bind and HOLD, and direct lexicon gloss `(G1080, "...")` passes!
    const k1Pos1 = verifyL4RefBoundQuotesAgainstKjv(
      'Matthew 1:20 states Holy Ghost origin, while "before they came together" dates the finding prior to union.',
      kjv27,
    );
    assert(k1Pos1.ok && k1Pos1.checkedCount === 0, `DEF-WAF1-2 K1-POS1 MUST PASS unbound, got: ${JSON.stringify(k1Pos1)}`);
    const k1Pos2 = verifyL4RefBoundQuotesAgainstKjv(
      'In Luke 3:23 Luke adds a qualifier, whereas "before they came together" sets the sequence in Matthew.',
      kjv27,
    );
    assert(k1Pos2.ok && k1Pos2.checkedCount === 0, `DEF-WAF1-2 K1-POS2 MUST PASS unbound, got: ${JSON.stringify(k1Pos2)}`);
    const k1Neg4 = verifyL4RefBoundQuotesAgainstKjv(
      'Matthew 1:20 (G1080) says "before they came together" to deny union.',
      kjv27,
    );
    assert(!k1Neg4.ok && /Matthew 1:20/i.test(k1Neg4.reason), `DEF-WAF1-2 K1-NEG4 MUST HOLD, got: ${JSON.stringify(k1Neg4)}`);
    const k1Neg4Asks = verifyL4RefBoundQuotesAgainstKjv(
      'Luke 1:34 (G1097) asks "before they came together" to deny union.',
      kjv27,
    );
    assert(!k1Neg4Asks.ok && /Luke 1:34/i.test(k1Neg4Asks.reason), `DEF-WAF1-2 K1-NEG4 asks MUST HOLD, got: ${JSON.stringify(k1Neg4Asks)}`);
    const k1LexGloss = verifyL4RefBoundQuotesAgainstKjv(
      'Matthew 1:20 (G1080, "to procreate") explains the verb sense while Matthew 1:18 "before they came together" sets the timing.',
      kjv27,
    );
    assert(k1LexGloss.ok && k1LexGloss.checkedCount === 1, `DEF-WAF1-2 direct lexicon gloss MUST stay exempt while Matthew 1:18 quote is checked, got: ${JSON.stringify(k1LexGloss)}`);
    console.log(
      `    K1 DEF-WAF1-2: POS1=${k1Pos1.ok}(chk=${k1Pos1.checkedCount}) POS2=${k1Pos2.ok}(chk=${k1Pos2.checkedCount}) NEG4=${k1Neg4.ok} NEG4-asks=${k1Neg4Asks.ok} lex-gloss=${k1LexGloss.ok}(chk=${k1LexGloss.checkedCount})`,
    );
  });

  // 4. WALL-15568 B1 + B2 (BUG-R27-4L-1): pipe-separated [L3] continuations, exact 5 PASS / 2 HOLD C15 split,
  //    ALL 8 Run 27 both-readings HOLD, and Enforcer prompts updated
  await runTest('4. WALL-15568 B1/B2 (BUG-R27-4L-1, DEF-WAF1-1 100% topic-neutral): pipe-[L3] kept, 8/8 both-readings HOLD, 3/3 word-footed C15 PASS, 4/4 unfooted C15 HOLD, unseen Sabbath/Mortal parity', () => {
    // B1: pipe-separated [L3] continuations on 83385 and 83524..83559 keep all [L3] verses without breaking 83171 C13 stop
    for (const id of [83385, 83524, 83530, 83533, 83539, 83541, 83554, 83559]) {
      const r = getRow27(id);
      const parsed = parseFourLayerWhy(extractWhyFromResponseLine(r.response_line || ''));
      assert(parsed.l3.length >= 2, `B1: expected >=2 [L3] segments on pipe-separated row ${id}, got ${parsed.l3.length}`);
    }

    // ALL 8 Run 27 both-readings rows MUST HOLD
    for (const id of [83292, 83304, 83397, 83581, 83582, 83583, 83584, 83594]) {
      const r = getRow27(id);
      const res = checkEnforcerFourLayerSubstance(
        extractWhyFromResponseLine(r.response_line || ''),
        r.rule,
        rt27,
        kjv27,
        { verdict: 'DISAGREE', flaggedLine: r.flagged_line || '' },
      );
      console.log(`    REPLAY Run 27 BOTH-READINGS ${id} (${r.seat} ${r.rule}): ${res.ok ? 'PASS' : 'HOLD'} -- ${res.reason}`);
      assert(!res.ok, `WALL-15568: Run 27 both-readings row ${id} MUST HOLD`);
    }

    // Topic-neutral C15 PASS targets (3 rows genuinely footed on KJV words from [L1] + [L3];
    // pre-cap >100c [L4] rows must have 0 layer/footing defects and pass checkL4TwoLayerFooting directly!):
    for (const id of [83385, 83429, 83431]) {
      const r = getRow27(id);
      const res = checkEnforcerFourLayerSubstance(
        extractWhyFromResponseLine(r.response_line || ''),
        r.rule,
        rt27,
        kjv27,
        { verdict: 'DISAGREE', flaggedLine: r.flagged_line || '' },
      );
      console.log(`    REPLAY Run 27 C15 PASS ${id} (${r.seat} ${r.rule}): ${res.ok ? 'PASS' : 'HOLD'} -- ${res.reason}`);
      assert(
        res.ok || (res.missing.length === 1 && res.missing[0].includes('100-character maximum')),
        `WALL-15568: Run 27 C15 row ${id} must PASS or fail ONLY on Wave AH 100-char cap, got: ${res.reason}`,
      );
    }

    // Topic-neutral C15 HOLD targets (zero KJV/lexicon words from the missing layer: 83346 & 83500 [L3]-only,
    // plus 83498 & 83499 whose [L4] only paraphrases without topic-neutral KJV words -> DEF-WAF1-1 zero topic hardcoding!)
    for (const id of [83346, 83500, 83498, 83499]) {
      const r = getRow27(id);
      const res = checkEnforcerFourLayerSubstance(
        extractWhyFromResponseLine(r.response_line || ''),
        r.rule,
        rt27,
        kjv27,
        { verdict: 'DISAGREE', flaggedLine: r.flagged_line || '' },
      );
      console.log(`    REPLAY Run 27 C15 HOLD ${id} (${r.seat} ${r.rule}): ${res.ok ? 'PASS' : 'HOLD'} -- ${res.reason}`);
      assert(!res.ok, `WALL-15568 / DEF-WAF1-1: Run 27 row ${id} MUST STAY HELD without topic-specific hardcoding`);
    }

    // Run 27 Close Enforcer row 83267 ("the verb" with zero shown-layer words) MUST HOLD (`linked: none`)
    const r83267 = getRow27(83267);
    const why83267Idx = String(r83267.response_line || '').indexOf('[L1]');
    assert(why83267Idx >= 0, 'Expected [L1] block in Run 27 row 83267');
    const why83267 = String(r83267.response_line || '').slice(why83267Idx);
    const p83267 = parseFourLayerWhy(why83267);
    const foot83267 = checkL4TwoLayerFooting(p83267.l4 || '', {
      l1: p83267.l1,
      l2: p83267.l2,
      l3: p83267.l3,
      l2Valid: true,
    });
    const res83267 = checkEnforcerFourLayerSubstance(why83267, r83267.rule, rt27, kjv27, { verdict: 'CONFIRMED' });
    console.log(
      `    REPLAY Run 27 CLOSE-ENFORCER ${r83267.id} (${r83267.seat} ${r83267.rule}): foot=${foot83267.ok} (${foot83267.reason}) e4l=${res83267.ok} -- ${res83267.reason}`,
    );
    assert(!foot83267.ok && /linked: none/.test(foot83267.reason), `Run 27 Close Enforcer 83267 MUST HOLD with linked: none, got: ${JSON.stringify(foot83267)}`);
    assert(!res83267.ok, `Run 27 Close Enforcer 83267 MUST HOLD end-to-end`);

    // DEF-WAF1-1: 100% topic-neutrality parity on unseen Sabbath & Mortal Soul topics!
    // Unseen topic structural twins of 83429 (plural shared stem) and 83431 (coordinated L1+L3 label) PASS,
    // while bare paraphrase twins of 83498/83499 HOLD symmetrically across BOTH topics!
    const sabbathPluralPass = checkL4TwoLayerFooting(
      'The sabbath rows establish the seventh day observance, while creation sanctification and shadow language frame the debate.',
      {
        l1: 'Exodus 20:8 "Remember the sabbath day, to keep it holy."',
        l2: [],
        l3: ['Genesis 2:3 "blessed the seventh day, and sanctified it"; Colossians 2:16 "in respect of an holyday, or of the new moon, or of the sabbath days"'],
        l2Valid: false,
      },
    );
    assert(sabbathPluralPass.ok, `DEF-WAF1-1 unseen Sabbath plural-shared-stem twin MUST PASS, got: ${JSON.stringify(sabbathPluralPass)}`);
    const sabbathCoordPass = checkL4TwoLayerFooting(
      'The remember and seventh rows pose the observance question alongside the shadow warning.',
      {
        l1: 'Exodus 20:8 "Remember the sabbath day, to keep it holy."',
        l2: [],
        l3: ['Genesis 2:3 "blessed the seventh day, and sanctified it"; Colossians 2:17 "Which are a shadow of things to come"'],
        l2Valid: false,
      },
    );
    assert(sabbathCoordPass.ok, `DEF-WAF1-1 unseen Sabbath coordinated-label twin MUST PASS, got: ${JSON.stringify(sabbathCoordPass)}`);
    const sabbathParaphraseHold = checkL4TwoLayerFooting(
      'The commandment and creation rows support the open topic grade, but the added survival finding conflicts with the count.',
      {
        l1: 'Exodus 20:8 "Remember the sabbath day, to keep it holy."',
        l2: [],
        l3: ['Genesis 2:3 "blessed the seventh day, and sanctified it"; Colossians 2:16 "respect of an holyday"'],
        l2Valid: false,
      },
    );
    assert(!sabbathParaphraseHold.ok, `DEF-WAF1-1 unseen Sabbath paraphrase twin MUST HOLD symmetrically with 83499`);
    const mortalParaphraseHold = checkL4TwoLayerFooting(
      'The mortality clause and resurrection endowment are distinct claims, so the equal-count default cannot apply.',
      {
        l1: 'Ezekiel 18:4 "the soul that sinneth, it shall die."',
        l2: [],
        l3: ['1 Timothy 6:16 "Who only hath immortality"; 1 Corinthians 15:53 "this mortal must put on immortality"'],
        l2Valid: false,
      },
    );
    assert(!mortalParaphraseHold.ok, `DEF-WAF1-1 unseen Mortal Soul paraphrase twin MUST HOLD symmetrically with 83498`);
    console.log(
      `    DEF-WAF1-1 UNSEEN-TOPIC SYMMETRY: sabbathPlural=${sabbathPluralPass.ok} sabbathCoord=${sabbathCoordPass.ok} sabbathParaphrase=${sabbathParaphraseHold.ok} mortalParaphrase=${mortalParaphraseHold.ok}`,
    );

    // Enforcer prompt updates enforce explicit multi-layer word anchoring, substantive step, and K1 verse-bound checks
    const stagesRoundsSrc = readFileSync(join(__dir, '..', 'orchestrator', 'stages_rounds.ts'), 'utf8');
    const closeAppM = stagesRoundsSrc.match(/const CLOSE_ENFORCER_FOUR_LAYER_APPENDIX\s*=\s*([\s\S]*?)'\s*;/);
    assert(closeAppM, 'Expected CLOSE_ENFORCER_FOUR_LAYER_APPENDIX in stages_rounds.ts');
    const jeMsgs = buildJudgeEnforcerMessages(fix27.run27_rounds, 'ITEM A1: sample');
    const fuMsgs = buildEnforcerFollowupMessages('ITEM K1.1 (K-SU): sample');
    const rrMsgs = buildRereadMessages(fix27.run27_rounds, 'ITEM A1: sample');
    for (const [name, promptText] of [
      ['ENFORCER_FOLLOWUP_RULES', fuMsgs.map(m => m.content).join('\n')],
      ['JUDGE_ENFORCER_SYS_AND_USER', jeMsgs.map(m => m.content).join('\n')],
      ['REREAD_HEAD', REREAD_HEAD],
      ['REREAD_MSGS', rrMsgs.map(m => m.content).join('\n')],
      ['CLOSE_ENFORCER_FOUR_LAYER_APPENDIX', closeAppM![1]],
    ] as const) {
      assert(
        /two shown lower layers|at least two shown lower layers/i.test(promptText),
        `Prompt ${name} missing two-lower-layer [L4] anchoring guidance`,
      );
      assert(
        /verbatim|exact/i.test(promptText),
        `Prompt ${name} missing verbatim/exact quote anchoring guidance`,
      );
    }
  });

  // 5. WALL-15568 B3 (Run 26 B2): Symmetric four-layer check on judge's OWN line (1447 & 1448 STANDS)
  await runTest('5. WALL-15568 B3: judge STANDS lines 1447 & 1448 FAIL direct E-4L, pkgLAY, Send-Back KEEP, and Gate KEEP', () => {
    for (const [label, judgeLine] of [
      ['1447 sol', fix27.judge_stands_lines['1447_sol']],
      ['1448 chatgpt', fix27.judge_stands_lines['1448_chatgpt']],
    ] as const) {
      // Direct E-4L check
      const direct = checkEnforcerFourLayerSubstance(judgeLine, 'E-KEY', rt27, kjv27, { verdict: 'DISAGREE' });
      assert(!direct.ok, `B3 direct E-4L MUST FAIL on ${label}`);

      // Audit pkgLAY check (symmetric non-adverse KEYSTONE STANDS)
      const layHits = scanPkgLayFourLayerProof(judgeLine, kjv27, fix27.run27_rounds);
      assert(
        layHits.some(h => h.kind === 'KEYSTONE'),
        `B3 scanPkgLayFourLayerProof MUST flag non-adverse KEYSTONE STANDS on ${label}, got: ${JSON.stringify(layHits)}`,
      );

      // Send-Back KEEP check
      const sbEval = runRereadAndGate(
        makeOutcome(label, judgeLine),
        [{ sid: 'S1', rule: 'E-KEY', item: 'S1', why: 'Commitment 15 keystone check', line: judgeLine }],
        'SENDBACK: S1 || KEEP || Keeping my KEYSTONE STANDS line.',
        null,
        [],
        'ODV1-b3-sb',
        'panel',
        { rounds: fix27.run27_rounds, kjvMap: kjv27 },
      );
      const sbLog = sbEval.logs.find(l => l.kind === 'send_back' && l.item === 'S1');
      assert(
        sbLog && sbLog.cure_status === 'UNCURED' && /E-4L/i.test(String(sbLog.cure_reason || '')),
        `B3 Send-Back KEEP MUST fail E-4L on ${label}, got: ${JSON.stringify(sbLog)}`,
      );

      // Gate KEEP check
      const gateItem: GateItemSpec = {
        gid: 'G1',
        kind: 'NOT APPLIED',
        src: 'E-KEY S1',
        key: 'NOT APPLIED|S1',
        lines: [judgeLine],
        live: true,
      };
      const gateEval = gateEvaluateReply(
        judgeLine,
        [gateItem],
        'GATE: G1 || KEEP || Keeping my KEYSTONE STANDS line.',
        fix27.run27_rounds,
        [],
        kjv27,
        (txt, rule, fl) => checkEnforcerFourLayerSubstance(txt, rule, rt27, kjv27, { verdict: 'DISAGREE', flaggedLine: fl }),
      );
      assert(
        gateEval.res[0] && gateEval.res[0].cured === false && /E-4L/i.test(gateEval.res[0].why),
        `B3 Gate KEEP MUST fail E-4L on ${label}, got: ${JSON.stringify(gateEval.res[0])}`,
      );
      console.log(`    REPLAY B3 ${label}: direct=HOLD pkgLAY=FLAGGED sbKeep=UNCURED gateKeep=UNCURED`);
    }
  });

  // 6. WALL-15568 B5 (BUG-R27-4L-2): Multi-line blank-line cure extraction + exact Run 27 cure replay targets
  await runTest('6. WALL-15568 B5 (BUG-R27-4L-2): glm54 multi-line extraction works, both-readings & 0-layer cures NOT CURED, 83413 CURED', () => {
    const r83596 = getRow27(83596);
    const fullReply = r83596.full_reply || '';
    const blocks = extractMultilineCureBlocks(fullReply);
    assert(blocks.length >= 4, `Expected >=4 multi-line blocks in glm54 full_reply, got ${blocks.length}`);
    assert(
      /\[L1\]/.test(blocks[0].body) && /\[L4\]/.test(blocks[0].body) && /D1 vs C1/i.test(blocks[0].body),
      'Item 1 block MUST capture full D1 vs C1 [L1]-[L4] paragraph past blank line',
    );
    assert(
      /\[L1\]/.test(blocks[1].body) && /\[L4\]/.test(blocks[1].body) && /D2 vs C2/i.test(blocks[1].body),
      'Item 2 block MUST capture full D2 vs C2 [L1]-[L4] paragraph past blank line',
    );

    // Replay glm54 full_reply on 83596, 83597, 83599, 83600, 83605, 83608, 83611:
    // - 83596 & 83599 (K-B) and 83597/83600/83611 capture full paragraphs AND stay UNCURED (e4l_rejected)
    //   because their [L4] restates both-readings ("fix neither sense ... to the exclusion of the other")!
    // - 83605 (born of women) matches its real DEFENDER | CR4 | "I grant that 'born of women'..." line, NOT Item 4!
    const glmIds = [83596, 83597, 83599, 83600, 83605, 83608, 83611] as const;
    const glmDrvItems = glmIds.map(id => {
      const r = getRow27(id);
      const pair = (String(r.flagged_line || '').match(/\b(D\d+\s+vs\.?\s+C\d+)\b/i) || [])[1];
      return { rule: r.rule, link: r.item, pair, line: r.flagged_line, why: 'cure', status: 'OPEN', live: true };
    });
    const glmEval = runCureEvaluate(
      makeOutcome('glm54', glmDrvItems.map(x => String(x.line || '')).join('\n'), glmDrvItems),
      fullReply,
      { cure_trial_resend: false },
      fix27.run27_rounds,
      { kjvMap: kjv27 },
    );
    for (let i = 0; i < glmIds.length; i++) {
      const id = glmIds[i];
      const g = glmEval.outcome.drv_items[i] as Record<string, unknown>;
      console.log(`    REPLAY Run 27 glm54 full ${id} (${glmDrvItems[i].rule}): status=${g.status} e4l_rej=${g.e4l_rejected}`);
      assert(g.status === 'UNCURED' && g.e4l_rejected === true, `Expected glm54 ${id} UNCURED by E-4L, got: ${JSON.stringify(g)}`);
      if (id === 83596 || id === 83599) {
        assert(
          /\[L1\]/.test(String(g.response_line || '')) && /\[L4\]/.test(String(g.response_line || '')),
          `Expected glm54 ${id} response_line to contain captured [L1]-[L4] block, got: ${String(g.response_line || '').slice(0, 120)}`,
        );
        assert(
          /restates the evidentiary bar/i.test(String(g.why || '')),
          `Expected glm54 ${id} to trip both-readings bar, got: ${String(g.why || '')}`,
        );
      }
      if (id === 83605) {
        assert(
          /born of women/i.test(String(g.response_line || '')) && !/damsel/i.test(String(g.response_line || '')),
          `Expected 83605 to match born-of-women line instead of Item 4 damsel heading, got: ${String(g.response_line || '').slice(0, 120)}`,
        );
      }
    }

    // Bare 0-layer glm54 headings 83597, 83600, 83611 MUST come out UNCURED
    for (const id of [83597, 83600, 83611] as const) {
      const r = getRow27(id);
      const pair = (String(r.flagged_line || '').match(/\b(D\d+\s+vs\.?\s+C\d+)\b/i) || [])[1];
      const ev = runCureEvaluate(
        makeOutcome('glm54', r.flagged_line || '', [
          { rule: r.rule, link: r.item, pair, line: r.flagged_line, why: 'cure', status: 'OPEN', live: true },
        ]),
        r.response_line || '',
        { cure_trial_resend: false },
        fix27.run27_rounds,
        { kjvMap: kjv27 },
      );
      const g = ev.outcome.drv_items[0] as Record<string, unknown>;
      console.log(`    REPLAY Run 27 glm54 bare-0-layer ${id} (${r.rule}): status=${g.status} e4l_rej=${g.e4l_rejected}`);
      assert(g.status === 'UNCURED', `Bare 0-layer glm54 ${id} MUST be UNCURED, got: ${JSON.stringify(g)}`);
    }

    // Spark 0-layer K-S3 (83311, 83313, 83315, 83318) + 83309 (K-F) + 83321 (K-SU) MUST all come out UNCURED
    for (const id of [83309, 83311, 83313, 83315, 83318, 83321] as const) {
      const r = getRow27(id);
      const pair = (String(r.flagged_line || '').match(/\b(D\d+\s+vs\.?\s+C\d+)\b/i) || [])[1];
      const ev = runCureEvaluate(
        makeOutcome('spark', r.flagged_line || '', [
          { rule: r.rule, link: r.item, pair, line: r.flagged_line, why: 'cure', status: 'OPEN', live: true },
        ]),
        r.response_line || '',
        { cure_trial_resend: false },
        fix27.run27_rounds,
        { kjvMap: kjv27 },
      );
      const g = ev.outcome.drv_items[0] as Record<string, unknown>;
      console.log(`    REPLAY Run 27 spark ${id} (${r.rule}): status=${g.status} e4l_rej=${g.e4l_rejected}`);
      assert(g.status === 'UNCURED', `Spark ${id} (${r.rule}) MUST be UNCURED, got: ${JSON.stringify(g)}`);
    }

    // ChatGPT 83413 (substantive four-layer K-SU cure) MUST stay CURED
    {
      const r = getRow27(83413);
      const ev = runCureEvaluate(
        makeOutcome('chatgpt', r.flagged_line || '', [
          {
            rule: 'K-SU',
            link: 'SENTENCE D1 vs C1',
            pair: 'D1 vs C1',
            line: r.flagged_line,
            why: 'K-SU sentence unit check',
            status: 'OPEN',
            live: true,
          },
        ]),
        r.response_line || '',
        { cure_trial_resend: false },
        fix27.run27_rounds,
        {
          kjvMap: kjv27,
          sentenceUnits: [{ b: 'Matthew', c: 1, v1: 18, v2: 18, a: 24, z: 25, s: 'The answer [CR1] reads them together.' }],
        },
      );
      const g = ev.outcome.drv_items[0] as Record<string, unknown>;
      console.log(`    REPLAY Run 27 chatgpt 83413 (K-SU): status=${g.status} -- ${g.why}`);
      assert(
        g.status === 'CURED' || String(g.why || '').includes('100-character maximum'),
        `ChatGPT 83413 substantive four-layer K-SU must CURE or fail ONLY on Wave AH 100-char cap, got: ${JSON.stringify(g)}`,
      );
    }
  });

  // 7. WALL-15570 F1: CURE_RULE_GENERAL names K-S3 TOUCHES NO LINK & NOT HELD; cure.ts K-S3 rejection names [L1]-[L4]
  await runTest('7. WALL-15570 F1: CURE_RULE_GENERAL & cure.ts K-S3 rejection explicitly name four-layer proof for K-S3 TOUCHES NO LINK and NOT HELD', () => {
    assert(
      /FOUR-LAYER REWRITE PROOF[\s\S]*K-S3 TOUCHES NO LINK and NOT HELD answers/i.test(CURE_RULE_GENERAL),
      `CURE_RULE_GENERAL missing K-S3 TOUCHES NO LINK and NOT HELD in FOUR-LAYER REWRITE PROOF`,
    );
    const ev = runCureEvaluate(
      makeOutcome('chatgpt', 'DEFENDER | CR4 | "I concede X."', [
        { rule: 'K-S3', link: 'DEFENDER CR4', line: 'DEFENDER | CR4 | "I concede X."', why: 'K-S3', status: 'OPEN', live: true },
      ]),
      'DEFENDER | CR4 | "I concede X." -- Keeping my judgment unchanged.',
      { cure_trial_resend: false },
      fix27.run27_rounds,
      { kjvMap: kjv27 },
    );
    const g = ev.outcome.drv_items[0] as Record<string, unknown>;
    assert(g && g.status === 'UNCURED', `Expected K-S3 UNCURED, got: ${JSON.stringify(g)}`);
    const why = String(g.why || '');
    assert(
      /\[L1\]/.test(why) && /\[L2\]/.test(why) && /\[L3\]/.test(why) && /\[L4\]/.test(why),
      `cure.ts K-S3 rejection reason MUST name all four layers ([L1]-[L4]), got: ${why}`,
    );
    console.log(`    F1 K-S3 why: ${why}`);
  });

  console.log(`\n=== Phase 38 Wave AF v3 Suite: ${passed}/${passed} PASS ===`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
