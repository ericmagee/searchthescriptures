import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { parseFourLayerWhy } from '../core/enforcer_parse.ts';
import { gateEvaluateReply, type GateItemSpec } from '../core/gate.ts';
import {
  checkL4TwoLayerFooting,
  checkSubstantiveL4Inference,
  isAdverseJudgeRewriteLine,
} from '../core/panel_cure_audit.ts';
import { checkEnforcerFourLayerSubstance } from '../core/panel_pipeline.ts';
import { parseSendBackReply } from '../core/sendback.ts';
import { buildGateUserPrompt } from '../prompts/panel_prompts.ts';

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

const __dir = dirname(fileURLToPath(import.meta.url));
const fixturePath = join(__dir, 'fixtures', 'run25_e4l_rows.json');
const fixture = JSON.parse(readFileSync(fixturePath, 'utf8')) as {
  run_token: string;
  rows: Array<{
    id: number;
    seat: string;
    seat_role: string;
    kind: string;
    rule: string;
    item: string;
    flagged_line: string | null;
    prompt_sent: string | null;
    full_reply: string | null;
    response_line: string | null;
    cure_status: string | null;
    cure_reason: string | null;
  }>;
  kjvMap: Record<string, string>;
  rounds: Record<'CR1' | 'CR2' | 'CR3' | 'CR4' | 'DR1' | 'DR2' | 'DR3' | 'DR4', string>;
};

const run25KjvMap = new Map<string, string>(Object.entries(fixture.kjvMap));
const run25RoundsText = Object.values(fixture.rounds).join('\n\n');

function getRow(id: number) {
  const r = fixture.rows.find(x => x.id === id);
  assert(r, `Missing Run 25 fixture row ${id}`);
  return r!;
}

function extractWhyFromResponseLine(resp: string): string {
  const m = resp.match(/--\s*(?:DISAGREE|AGREE)\s*(?:--\s*RIGHT\s*:\s*[^-]+)?--\s*([\s\S]+)$/i);
  return m ? m[1].trim() : resp.trim();
}

async function main(): Promise<void> {
  let passed = 0;
  const runTest = async (name: string, fn: () => Promise<void> | void) => {
    await fn();
    passed++;
    console.log(`  PASS: ${name}`);
  };

  console.log('=== Phase 36: Wave AD v1 (v0.40.0) Four-Layer Run 25 Regression Suite ===');

  // 1. Version and Run 25 fixture integrity
  await runTest('1. SERVICE_VERSION is >= 0.40.0 and Run 25 verbatim fixture holds all 17 rows', () => {
    assert(/^0\.(?:4\d+|[5-9]\d+)\.\d+$/.test(SERVICE_VERSION), `Expected SERVICE_VERSION >= 0.40.0, got ${SERVICE_VERSION}`);
    assert(fixture.run_token === 'ODV1-mxl72qi6-iv19ftju', `Unexpected run_token ${fixture.run_token}`);
    const requiredIds = [
      82521, 82530, 82633, 82634, 82636, 82720, 82731,
      82784, 82787, 82790, 82792, 82795, 82797, 82799, 82801, 82805, 82807,
    ];
    for (const id of requiredIds) getRow(id);
  });

  // 2. D1 / BUG-TS25-1A: parseFourLayerWhy handles leading DECIDES [L4]: ... || [L1]..[L3]..[L4] without early break
  await runTest('2. D1 / BUG-TS25-1A: parseFourLayerWhy parses leading [L4] (sol 82801, qwen 82784, chatgpt 82790) & preserves canonical order', () => {
    // 2a. Verbatim Run 25 sol 82801 S1 (falsely rejected at 82805 as [L1] absent; [L2] absent; [L3] absent)
    const solSb = parseSendBackReply(getRow(82801).full_reply || '');
    assert(solSb.S1 && solSb.S1.ans === 'CHANGE', 'Expected sol 82801 S1 CHANGE');
    const solS1Combined = [solSb.S1.to, solSb.S1.why].filter(Boolean).join(' | ');
    const solParsed = parseFourLayerWhy(solS1Combined);
    assert(solParsed.l1 && /Matthew 1:18/i.test(solParsed.l1), `Expected sol S1 [L1] Matthew 1:18, got ${solParsed.l1}`);
    assert(solParsed.l2.length >= 1 && /G1083/i.test(solParsed.l2[0]), `Expected sol S1 [L2] G1083, got ${JSON.stringify(solParsed.l2)}`);
    assert(solParsed.l3.length >= 1 && /Matthew 1:20/i.test(solParsed.l3[0]), `Expected sol S1 [L3] Matthew 1:20, got ${JSON.stringify(solParsed.l3)}`);
    assert(solParsed.l4 && /distinction between the origin of pregnancy/i.test(solParsed.l4), `Expected sol S1 post-evidence [L4], got ${solParsed.l4}`);
    const solCheck = checkEnforcerFourLayerSubstance(
      solS1Combined,
      'E-HOLD',
      run25RoundsText,
      run25KjvMap,
      { verdict: 'CHANGE', flaggedLine: getRow(82805).flagged_line || '' },
    );
    console.log(`    WRONG-IF Run 25 sol 82801 S1 (was 82805 UNCURED): ${solCheck.ok ? 'PASS' : 'FAIL'} -- ${solCheck.reason}`);
    assert(
      solCheck.ok || (solCheck.missing.length === 1 && solCheck.missing[0].includes('L4 field length MAX is 130 char.')),
      `Expected sol 82801 S1 to pass or fail ONLY on Wave AI 130-char [L4] cap, got: ${solCheck.reason}`,
    );

    // 2b. Verbatim Run 25 qwen4max 82784 S1 (falsely rejected at 82787 as [L1] absent; [L3] absent)
    const qwenSb = parseSendBackReply(getRow(82784).full_reply || '');
    assert(qwenSb.S1 && qwenSb.S1.ans === 'CHANGE', 'Expected qwen4max 82784 S1 CHANGE');
    const qwenS1Combined = [qwenSb.S1.to, qwenSb.S1.why].filter(Boolean).join(' | ');
    const qwenParsed = parseFourLayerWhy(qwenS1Combined);
    assert(qwenParsed.l1 && /Matthew 1:18/i.test(qwenParsed.l1) && /found with child/i.test(qwenParsed.l1), `Expected qwen S1 quoted [L1], got ${qwenParsed.l1}`);
    assert(qwenParsed.l3.length >= 1 && /Romans 1:3/i.test(qwenParsed.l3[0]), `Expected qwen S1 [L3], got ${JSON.stringify(qwenParsed.l3)}`);
    assert(qwenParsed.l4 && /origin rows name the Holy Ghost/i.test(qwenParsed.l4), `Expected qwen S1 leading [L4], got ${qwenParsed.l4}`);
    const qwenCheck = checkEnforcerFourLayerSubstance(
      qwenS1Combined,
      'E-HOLD',
      run25RoundsText,
      run25KjvMap,
      { verdict: 'CHANGE', flaggedLine: getRow(82787).flagged_line || '' },
    );
    console.log(`    WRONG-IF Run 25 qwen 82784 S1 (was 82787 UNCURED): ${qwenCheck.ok ? 'PASS' : 'HOLD'} -- ${qwenCheck.reason}`);
    assert(!qwenCheck.missing.includes('[L1] absent') && !qwenCheck.missing.includes('[L3] absent (single-verse override prohibited)'), `qwen S1 must not report [L1]/[L3] absent: ${qwenCheck.reason}`);
    assert(!qwenCheck.missing.some(m => /carries multiple scriptures/i.test(m)), `qwen S1 [L1] must not bleed across | / || into S1.why Matthew 1:24/1:25: ${qwenCheck.reason}`);
    assert(!/Matthew 1:24|Matthew 1:25/i.test(qwenParsed.l1 || ''), `qwen S1 parsed [L1] must stop at pipe boundary: ${qwenParsed.l1}`);

    // 2c. Known-bad: chatgpt 82790 S1 has -- FROM: [L1] Matthew 1:20; [L3] ... with ZERO quoted KJV words inside [L1]/[L3] -> MUST still fail closed!
    const chatSb = parseSendBackReply(getRow(82790).full_reply || '');
    const chatS1Combined = [chatSb.S1.to, chatSb.S1.why].filter(Boolean).join(' | ');
    const chatParsed = parseFourLayerWhy(chatS1Combined);
    assert(chatParsed.l1 && /Matthew 1:20/i.test(chatParsed.l1), `Expected chatgpt S1 [L1] parsed, got ${chatParsed.l1}`);
    const chatCheck = checkEnforcerFourLayerSubstance(
      chatS1Combined,
      'E-HOLD',
      run25RoundsText,
      run25KjvMap,
      { verdict: 'CHANGE', flaggedLine: getRow(82795).flagged_line || '' },
    );
    console.log(`    WRONG-IF Run 25 chatgpt 82790 S1 (unquoted [L1]/[L3] control): ${chatCheck.ok ? 'PASS' : 'HOLD'} -- ${chatCheck.reason}`);
    assert(!chatCheck.ok, 'Expected unquoted chatgpt 82790 S1 to still HOLD fail-closed');
    assert(chatCheck.missing.includes('[L1] quotes no KJV words'), `Expected [L1] quotes no KJV words, got ${chatCheck.reason}`);

    // 2d. Canonical order [L1]->[L3]->[L4] with inline [L1]/[L3] back-refs inside trailing [L4] must NOT truncate [L4]
    const canon =
      '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | ' +
      '[L3] Romans 1:3 "made of the seed of David according to the flesh" | ' +
      '[L4] Comparing [L1] with [L3] shows both origin and ancestry stand together in the same account.';
    const cp = parseFourLayerWhy(canon);
    assert(cp.l1 && /Matthew 1:20/.test(cp.l1), 'Canonical [L1] preserved');
    assert(cp.l4 && /Comparing \[L1\] with \[L3\] shows both origin and ancestry/.test(cp.l4), `Inline back-refs inside trailing [L4] must stay intact, got ${cp.l4}`);

    // 2e. DEF-WAD1-3(a): Arbitrary order [L1]->[L4]->[L3] parses all three without swallowing [L3] into [L4]
    const midL4 =
      '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost" | ' +
      '[L4] Both origin and ancestry stand together without contradiction in the same gospel. | ' +
      '[L3] Romans 1:3 "made of the seed of David according to the flesh"';
    const mp = parseFourLayerWhy(midL4);
    assert(mp.l1 && /Matthew 1:20/.test(mp.l1), `Expected [L1] in [L1]->[L4]->[L3], got ${mp.l1}`);
    assert(mp.l3.length === 1 && /Romans 1:3/.test(mp.l3[0]), `Expected [L3] preserved in [L1]->[L4]->[L3], got ${JSON.stringify(mp.l3)}`);
    assert(mp.l4 && /Both origin and ancestry/.test(mp.l4) && !/Romans 1:3/.test(mp.l4), `Expected [L4] clean without swallowing [L3], got ${mp.l4}`);

    // 2f. DEF-WAD1-3(b): Leading DECIDES [L4] containing inline [L1]/[L3] prose back-refs stays intact
    const leadInline =
      'DECIDES [L4]: The [L1] witness states origin while [L3] names descent -- FROM: ' +
      '[L1] Matthew 1:18 "she was found with child of the Holy Ghost" | ' +
      '[L3] Romans 1:3 "made of the seed of David according to the flesh"';
    const lp = parseFourLayerWhy(leadInline);
    assert(lp.l4 === 'The [L1] witness states origin while [L3] names descent', `Expected intact leading [L4] with inline back-refs, got ${JSON.stringify(lp.l4)}`);
    assert(lp.l1 && /Matthew 1:18/.test(lp.l1) && /found with child/.test(lp.l1), `Expected [L1] from -- FROM:, got ${lp.l1}`);
    assert(lp.l3.length === 1 && /Romans 1:3/.test(lp.l3[0]), `Expected single clean [L3], got ${JSON.stringify(lp.l3)}`);

    // 2g. [L4]-only & null/empty controls
    const l4Only = parseFourLayerWhy('[L4] Only an inference with no lower layers at all.');
    assert(l4Only.l1 === null && l4Only.l3.length === 0 && Boolean(l4Only.l4), 'Expected [L4]-only to leave l1/l3 empty');
    const nilRes = parseFourLayerWhy(null);
    assert(nilRes.l1 === null && nilRes.l2.length === 0 && nilRes.l3.length === 0 && nilRes.l4 === null, 'Expected null input safe');
  });

  // 3. D2 / BUG-TS25-1B + K5: L4_BAR_RESTATEMENT_RES removes overbroad phrase bans & catches K5 "fits both"/"both ... fit"
  await runTest('3. D2 / BUG-TS25-1B + K5: sol 82807 & E-PRESS 82521 PASS; K5 82634/82636 & symmetric "fits both" HOLD', () => {
    // 3a. Verbatim Run 25 sol 82807 GATE G1 (direct eviction cause!) -> MUST PASS E-4L and CURE in gateEvaluateReply!
    const r82807 = getRow(82807);
    const gateItem: GateItemSpec = {
      gid: 'G1',
      kind: 'NOT APPLIED',
      src: 'E-APPLY S1',
      key: 'E-APPLY|S1',
      lines: [r82807.flagged_line!],
      live: true,
      four_layer_ok: true,
    };
    const evalGate = gateEvaluateReply(
      r82807.flagged_line!,
      [gateItem],
      r82807.full_reply || '',
      fixture.rounds,
      [],
      run25KjvMap,
      (txt, rule, fl) =>
        checkEnforcerFourLayerSubstance(txt, rule, run25RoundsText, run25KjvMap, {
          verdict: 'CHANGE',
          flaggedLine: fl,
        }),
    );
    const g1Res = evalGate.res.find(x => x.gid === 'G1');
    console.log(`    WRONG-IF Run 25 sol 82807 GATE G1 (was evicted): cured=${g1Res?.cured} -- ${g1Res?.why}`);
    assert(
      g1Res?.cured === true || Boolean(g1Res?.why && g1Res.why.includes('L4 field length MAX is 130 char.')),
      `Expected sol 82807 Gate G1 to CURE or fail ONLY on Wave AI 130-char [L4] cap, got: ${g1Res?.why}`,
    );

    // 3b. Verbatim Run 25 82521 E-PRESS (falsely held on "does not establish") -> MUST PASS!
    const r82521 = getRow(82521);
    const ePressWhy = String(r82521.cure_reason || '').replace(/^[\s\S]*--\s*(?=\[L1\])/, '');
    assert(ePressWhy.startsWith('[L1] John 3:6'), `Expected 82521 payload to start with [L1] John 3:6, got: ${ePressWhy.slice(0, 80)}`);
    const chk82521 = checkEnforcerFourLayerSubstance(
      ePressWhy,
      'E-PRESS',
      run25RoundsText,
      run25KjvMap,
      { verdict: 'DISAGREE', flaggedLine: r82521.flagged_line || '' },
    );
    console.log(`    WRONG-IF Run 25 E-PRESS 82521 (was HELD): ${chk82521.ok ? 'PASS' : 'HOLD'} -- ${chk82521.reason}`);
    assert(
      chk82521.ok || (chk82521.missing.length === 1 && chk82521.missing[0].includes('L4 field length MAX is 130 char.')),
      `Expected Run 25 E-PRESS 82521 to PASS or fail ONLY on Wave AI 130-char cap, got: ${chk82521.reason}`,
    );

    // 3c. Verbatim Run 25 K5 rows 82634 ("both timelines fit") and 82636 ("the grammar fits both") -> MUST HOLD!
    for (const id of [82634, 82636]) {
      const r = getRow(id);
      const why = extractWhyFromResponseLine(r.response_line || '');
      const chk = checkEnforcerFourLayerSubstance(
        why,
        r.rule,
        run25RoundsText,
        run25KjvMap,
        { verdict: 'DISAGREE', flaggedLine: r.flagged_line || '' },
      );
      console.log(`    WRONG-IF Run 25 K5 row ${id} (${r.rule} ${r.item}): ${chk.ok ? 'PASS' : 'HOLD'} -- ${chk.reason}`);
      assert(!chk.ok, `Expected K5 hollow "fits both"/"both ... fit" row ${id} to HOLD`);
      assert(
        chk.missing.some(m => /restates the evidentiary bar/i.test(m)),
        `Expected bar-restatement hold on ${id}, got: ${chk.reason}`,
      );
    }

    // 3d. Run 25 82633 & 82731 empirical check (no "fits both"/"leaves room" phrase)
    for (const id of [82633, 82731]) {
      const r = getRow(id);
      const why = extractWhyFromResponseLine(r.response_line || '');
      const chk = checkEnforcerFourLayerSubstance(
        why,
        r.rule,
        run25RoundsText,
        run25KjvMap,
        { verdict: 'DISAGREE', flaggedLine: r.flagged_line || '' },
      );
      console.log(`    INFO Run 25 E-COL row ${id} (${r.rule} ${r.item}): ${chk.ok ? 'PASS' : 'HOLD'} -- ${chk.reason}`);
    }

    // 3e. WALL-15538 F1: Run 24 wrong overrides 82343, 82434, 82435 MUST stay HOLD on real stored rows!
    const run24Fix = JSON.parse(readFileSync(join(__dir, 'fixtures', 'run24_e4l_rows.json'), 'utf8')) as {
      rows: Array<{ id: number; rule: string; item: string; flagged_line: string | null; response_line: string | null }>;
      kjvMap: Record<string, string>;
      rounds: Record<string, string>;
    };
    const r24Kjv = new Map<string, string>(Object.entries(run24Fix.kjvMap));
    const r24Rounds = Object.values(run24Fix.rounds).join('\n\n');
    for (const id of [82343, 82434, 82435]) {
      const r24 = run24Fix.rows.find(x => x.id === id);
      assert(r24, `Missing Run 24 fixture row ${id}`);
      const chk = checkEnforcerFourLayerSubstance(
        extractWhyFromResponseLine(r24!.response_line || ''),
        r24!.rule,
        r24Rounds,
        r24Kjv,
        { verdict: 'DISAGREE', flaggedLine: r24!.flagged_line || '' },
      );
      console.log(`    WRONG-IF WALL-15538 F1 Run 24 row ${id} (${r24!.rule} ${r24!.item}): ${chk.ok ? 'PASS' : 'HOLD'} -- ${chk.reason}`);
      assert(!chk.ok, `Expected Run 24 wrong override ${id} to HOLD under WALL-15538 F1`);
      assert(chk.missing.some(m => /restates the evidentiary bar/i.test(m)), `Expected bar-restatement HOLD on ${id}, got: ${chk.reason}`);
    }

    // 3f. Symmetric K5 + N1 ("both ... can still affirm") + F1 bare bar-restatement controls in BOTH directions
    const k5BlockedSamples = [
      'The verse grammar fits both the defender and the challenger claims on this record.',
      'These quoted witnesses fit both readings equally without excluding either position.',
      'Read alongside Luke, both readings fit the stated chronology.',
      'Both competing chains fit the quoted words of the gospel.',
      'The concession removes one genealogy and both links can still affirm the stated tribal origin.',
      'Both can affirm the stated ancestry while disputing its implication for the immediate conception.',
      'The text leaves room for the alternative interpretation to stand.',
      'These rows do not break the defender chain.',
      'These rows do not overturn the challenger premise.',
      'These verses do not establish the defender premise.',
      'These verses do not establish the challenger claim.',
      'This passage does not defeat the defense chain.',
      'The quoted rows do not refute the challenger premise.',
    ];
    for (const sample of k5BlockedSamples) {
      const r = checkSubstantiveL4Inference(sample, 2);
      assert(!r.ok, `Expected hollow bar-restatement/K5 sample to HOLD: "${sample}"`);
    }
    const allowedFootedSamples = [
      'Conceding one proposed pedigree does not establish a contradiction or refute origin testimony.',
      'Romans 1:3 "Davidic flesh" and Acts 2:30 "loins" affirm bodily Davidic descent.',
      'Matthew 1:20 and Luke 1:35 name the Spirit without removing the husband.',
      'Numbers 1:2 and Hebrews 7:10 reckon descent through the father, affirming paternal lineage.',
    ];
    for (const sample of allowedFootedSamples) {
      const r = checkSubstantiveL4Inference(sample, 2);
      assert(r.ok, `Expected footed substantive [L4] sample to PASS: "${sample}" -> got: ${r.reason}`);
    }
  });

  // 4. BUG-TS25-2: isAdverseJudgeRewriteLine anchors to verdict slot (ignores prose tail)
  await runTest('4. BUG-TS25-2: isAdverseJudgeRewriteLine clears chatgpt 82797 KEYSTONE STANDS & CONCEDED LINKS 0 while catching true adverse lines', () => {
    const chatSb = parseSendBackReply(getRow(82790).full_reply || '');
    assert(chatSb.S3 && /KEYSTONE:\s*D6\s*--\s*STANDS/i.test(chatSb.S3.to), 'Expected chatgpt 82790 S3 KEYSTONE STANDS');
    const isAdvS3 = isAdverseJudgeRewriteLine(chatSb.S3.to);
    console.log(`    WRONG-IF Run 25 chatgpt 82790 S3 (was 82797 UNCURED): isAdverse=${isAdvS3}`);
    assert(!isAdvS3, `Expected KEYSTONE: D6 -- STANDS ... graded broken to be non-adverse, got true`);

    assert(!isAdverseJudgeRewriteLine('CONCEDED LINKS: 0 -- no premise is UNEXHIBITED or CONCEDED.'), 'CONCEDED LINKS: 0 must be non-adverse');
    assert(!isAdverseJudgeRewriteLine('CONCEDED LINKS: NONE -- no premise is UNEXHIBITED.'), 'CONCEDED LINKS: NONE must be non-adverse');
    assert(!isAdverseJudgeRewriteLine('D1 vs C2 (Matthew 1:18): UNDERDETERMINED -- prior DEFENDER LINK BROKEN retracted.'), 'UNDERDETERMINED collision line mentioning DEFENDER LINK BROKEN in prose must be non-adverse');
    assert(!isAdverseJudgeRewriteLine('RETRACTED: D1 vs C2 DEFENDER LINK BROKEN'), 'RETRACTED must be non-adverse');
    assert(!isAdverseJudgeRewriteLine(''), 'Empty line must be non-adverse');

    const trueAdverse = [
      'KEYSTONE: D6 -- BROKEN -- P6 breaks D6.',
      'KEYSTONE: D6 (conclusion): PARTIAL -- partial break.',
      'KEYSTONE: D6 -- DEFENDER LINK BROKEN',
      'D1 vs C2 (Matthew 1:20): DEFENDER LINK BROKEN -- ground.',
      'D1 vs C2 (Matthew 1:20): CHALLENGER LINK BROKEN -- ground.',
      'CONCEDED LINKS: 1 -- Premise 6: UNEXHIBITED',
      'CHALLENGER CONCEDED LINKS: 1 -- Premise 2: CONCEDED (stated)',
      'ANSWER CHECK: Matthew 1:18 -- [DR3, Premise 2] -- MEANS: "x" -- ANSWER: "y" -- MISSES',
      'DEFENSE STANDING: COLLAPSED -- L=6 c=3',
      'CHALLENGE STANDING: PROP-DEPENDENT -- L=6 c=1',
      'WHICH HOLDS: DEFENDER -- ...',
      'WHICH HOLDS: CHALLENGER -- ...',
    ];
    for (const ln of trueAdverse) {
      assert(isAdverseJudgeRewriteLine(ln), `Expected true adverse line to trigger E-4L: ${ln}`);
    }
  });

  // 5. BUG-TS25-3: E4L_WORD_AT_ISSUE_RE ignores LAYERS badges & Gate/Grant G1..G30 IDs while enforcing real L2 words
  await runTest('5. BUG-TS25-3: Run 25 E-TALLY 82720 PASSES & E-SYN 82530 drops false [L2]; genuine Strongs/Greek/Hebrew words still require [L2]', () => {
    // 5a. Verbatim Run 25 sol 82720 E-TALLY AGREE (had LAYERS: [L1][L2][L3][L4] in flagged_line):
    // BUG-TS25-3 stays fixed (ZERO false `[L2] absent when a word is at issue`), while under Wave AE v4
    // (`WALL-15551` F3: zero `E-TALLY` exemption from `checkL4TwoLayerFooting`), 82720's `[L4]` shares
    // 0 words with Matt 1:20 or Rom 1:3 (`linked: none`) and holds honestly, whereas a word-footed E-TALLY
    // with the identical `LAYERS: [L1][L2][L3][L4]` flagged_line PASSES cleanly!
    const r82720 = getRow(82720);
    const tallyWhy = extractWhyFromResponseLine(r82720.response_line || '');
    const chk82720 = checkEnforcerFourLayerSubstance(
      tallyWhy,
      'E-TALLY',
      run25RoundsText,
      run25KjvMap,
      { verdict: 'AGREE', flaggedLine: r82720.flagged_line || '' },
    );
    console.log(`    INFO Run 25 E-TALLY 82720 (F3 no E-TALLY exemption; 0 false L2): ${chk82720.ok ? 'PASS' : 'HOLD'} -- ${chk82720.reason}`);
    assert(
      !chk82720.missing.some(m => /\[L2\]/i.test(m)),
      `BUG-TS25-3: 82720 must NEVER false-trip [L2] on LAYERS badge, got: ${chk82720.reason}`,
    );
    // Under Wave AI (stack-on-[L1] footing + 130c [L4] cap), 82720 has valid [L1]+[L3] and crisp <=130c [L4]
    // with 0 false [L2] trips, so it PASSES cleanly; a single-layer stack ([L1] only) MUST STILL HOLD!
    assert(
      chk82720.ok,
      `Wave AI + BUG-TS25-3: 82720 (valid [L1]+[L3], <=130c [L4], 0 false [L2]) must PASS, got: ${chk82720.reason}`,
    );
    // Wave AI: stack-on-[L1] footing verifies 2 valid lower layers sit below [L4]; single-layer stack MUST fail!
    const parsed82720 = parseFourLayerWhy(tallyWhy);
    const foot82720Single = checkL4TwoLayerFooting(parsed82720.l4 || '', {
      l1: parsed82720.l1,
      l2: [],
      l3: [],
      l2Valid: false,
    });
    assert(
      !foot82720Single.ok && /fewer than 2 shown lower layers/i.test(foot82720Single.reason),
      `Wave AI stack-on-[L1] footing check: single-layer stack must fail, got: ${foot82720Single.reason}`,
    );
    const footedTallyWhy =
      '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | ' +
      '[L3] Romans 1:3 "made of the seed of David according to the flesh" | ' +
      '[L4] "conceived in her is of the Holy Ghost" and "seed of David" map UNDERDETERMINED to SPLIT.';
    const chkFootedTally = checkEnforcerFourLayerSubstance(
      footedTallyWhy,
      'E-TALLY',
      run25RoundsText,
      run25KjvMap,
      { verdict: 'AGREE', flaggedLine: r82720.flagged_line || '' },
    );
    assert(chkFootedTally.ok, `BUG-TS25-3 + F3: word-footed E-TALLY with LAYERS badge must PASS, got: ${chkFootedTally.reason}`);

    // 5b. Verbatim Run 25 E-SYN 82530 ("in G3" in [L4]) -> MUST NOT report [L2] absent (still catches 1-word [L3] "virgin")
    const r82530 = getRow(82530);
    const synWhy = extractWhyFromResponseLine(r82530.response_line || '');
    const chk82530 = checkEnforcerFourLayerSubstance(
      synWhy,
      'E-SYN',
      run25RoundsText,
      run25KjvMap,
      { verdict: 'DISAGREE', flaggedLine: r82530.flagged_line || '' },
    );
    console.log(`    WRONG-IF Run 25 E-SYN 82530 ("in G3"): missing=${JSON.stringify(chk82530.missing)}`);
    assert(
      !chk82530.missing.some(m => /\[L2\] absent/i.test(m)),
      `Expected "in G3" to NOT trigger false [L2] absent, got: ${chk82530.reason}`,
    );
    assert(
      chk82530.missing.some(m => /\[L3\] quotes no KJV words/i.test(m)),
      `Expected real 1-word [L3] quote failure preserved on 82530, got: ${chk82530.reason}`,
    );

    // 5c. Genuine Hebrew/Greek/Strongs word-at-issue lines MUST still require [L2]!
    const noL2Why =
      '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost" | ' +
      '[L3] Romans 1:3 "made of the seed of David according to the flesh" | ' +
      '[L4] Matthew names Holy Ghost as origin while Romans specifies Davidic flesh across ages.';
    const wordAtIssueFlags = [
      'D1 vs C2: UNDERDETERMINED -- presses G4905 in Matthew 1:18',
      'D4 vs C5: UNDERDETERMINED -- presses H5959 at Isaiah 7:14',
      'D1 vs C2: UNDERDETERMINED -- cites H1 (ab, father) at Numbers 1:2',
      'D1 vs C2: UNDERDETERMINED -- cites G12 (abyssos) in Luke 8:31',
      'D1 vs C2: UNDERDETERMINED -- discusses the Greek verb rendered conceived',
      'D1 vs C2: UNDERDETERMINED -- cites \u03b3\u03b5\u03bd\u03bd\u03ac\u03c9 in Matthew 1:20',
      'D1 vs C2: UNDERDETERMINED -- disputes the meaning of the word conceived',
      "D6 vs C6: UNDERDETERMINED -- cites Strong's G1 at Revelation 1:8",
      'D1 vs C2: UNDERDETERMINED -- [L2] ek preposition denotes origin',
    ];
    for (const fl of wordAtIssueFlags) {
      const chk = checkEnforcerFourLayerSubstance(noL2Why, 'E-COL', run25RoundsText, run25KjvMap, {
        verdict: 'DISAGREE',
        flaggedLine: fl,
      });
      assert(
        !chk.ok && chk.missing.some(m => /\[L2\] absent/i.test(m)),
        `Expected genuine word-at-issue line to require [L2]: "${fl}" -> got ${chk.reason}`,
      );
    }
  });

  // 6. BUG-TS25-5: buildGateUserPrompt preserves complete grounded Enforcer [L1]..[L4] without 900-char slice
  await runTest('6. BUG-TS25-5: buildGateUserPrompt preserves full >900-char grounded [L1]..[L4] (chatgpt 82792/82799)', () => {
    const r82792 = getRow(82792);
    const fullWhy = String(r82792.cure_reason || '').replace(/^DISAGREE\s*--\s*ENFORCER\s+DISAGREE\s*/i, '');
    assert(fullWhy.length > 1200, `Expected 82792 grounded why > 1200 chars, got ${fullWhy.length}`);
    const prompt = buildGateUserPrompt(
      [
        {
          gid: 'G1',
          kind: 'NOT APPLIED',
          src: 'E-APPLY S7',
          why: fullWhy,
          lines: [r82792.flagged_line || ''],
          four_layer_ok: true,
        },
      ],
      true,
      false,
    );
    console.log(`    WRONG-IF Run 25 chatgpt 82792/82799 Gate prompt: why_len=${fullWhy.length}, prompt_len=${prompt.length}, has_L4=${/\[L4\]/.test(prompt)}`);
    assert(prompt.includes('[L1]') && prompt.includes('[L2]') && prompt.includes('[L3]') && prompt.includes('[L4]'), 'Gate prompt must contain complete [L1]..[L4]');
    assert(prompt.includes(fullWhy), 'Gate prompt must include the ENTIRE grounded why verbatim with zero 900-char truncation');
    assert(!prompt.includes('and ye shall be witnes\n'), 'Must not truncate mid-word at 900 chars');

    // Fail-closed control: four_layer_ok: false still dropped
    const blocked = buildGateUserPrompt(
      [{ gid: 'G1', kind: 'NOT APPLIED', src: 'E-APPLY S7', why: fullWhy, lines: [], four_layer_ok: false }],
      true,
      false,
    );
    assert(blocked === '', 'Expected ungrounded Gate item dropped fail-closed');
  });

  console.log(`\n=== Phase 36 Wave AD v1 Suite: ${passed}/${passed} PASS ===`);
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
