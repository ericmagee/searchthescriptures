import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import {
  buildKsuAttributionSentence,
  classifyKsuRule,
  ENF_STATUS,
  enfLive,
  enfSilent,
  filterCurePromptItems,
  hasKsuCompanionInRound,
  hasLiveRuleOnPair,
  isTrialOnlyCollisionRetraction,
  matchCureResponseRule,
  scanForcedR3WhenR4Answers,
} from '../core/cure.ts';
import {
  checkPlyRequiredVerses,
  computeOpenPressesWithR3,
  evaluateOracleRequiredVerseResend,
  expandOracleVerseSheet,
  extractPresslR3Replies,
  parsePlyAnswerBlocks,
  WALL_14431_REQ_2C,
  WALL_14431_REQ_3C,
} from '../core/round_audit.ts';

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`PASS: ${label}`);
  } else {
    failed++;
    console.error(`FAIL: ${label}${detail ? ` -- ${detail}` : ''}`);
  }
}

function main(): void {
  console.log(`=== TRUTH Debate Engine TS -- Phase 5c Rev 46 WALL-14431 Parity (v${SERVICE_VERSION}) ===`);

  // P5c-0: SERVICE_VERSION >= 0.8.2
  assert(
    /^0\.(?:[8-9]|[1-9]\d+)\.\d+$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
    'P5c-0: SERVICE_VERSION >= 0.8.2 with 20 supported handlers',
    `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
  );

  // P5c-1 (Repair 1a): SHEET.plan {oracle} Genesis 24 expansion -- Oracle-only (never on Challenger)
  {
    const oracleSheet = expandOracleVerseSheet(['Genesis 24:16', 'Genesis 24:43', 'Psalms 2:7'], { oracle: true });
    const chalSheet = expandOracleVerseSheet(['Genesis 24:16', 'Genesis 24:43', 'Psalms 2:7'], { oracle: false });
    const defaultSheet = expandOracleVerseSheet(['Genesis 24:43']);
    assert(
      oracleSheet.includes('Genesis 24:15') &&
        oracleSheet.includes('Genesis 24:45') &&
        oracleSheet.includes('Genesis 24:67') &&
        oracleSheet.includes('Hebrews 1:5') &&
        !chalSheet.includes('Genesis 24:15') &&
        !chalSheet.includes('Genesis 24:45') &&
        !chalSheet.includes('Genesis 24:67') &&
        chalSheet.includes('Hebrews 1:5') &&
        !defaultSheet.includes('Genesis 24:15'),
      'P5c-1 (Repair 1a): SHEET.plan {oracle} adds Genesis 24:15/45/67 for Oracle only (never Challenger)',
      JSON.stringify({ oracleSheet, chalSheet }),
    );
  }

  // P5c-2 (Repair 1b & DEFECT-V082-1): PRESSL.openWithR3 extracts R3 Footing / The footing + MEANS [CR3] [L1]/[L3]
  // while excluding multi-line Defender CR3 PRESSED WITH verses and accepting "ANSWER: In <ref>"
  {
    const cr3 = [
      'PRESSED WITH:',
      '- Psalm 2:7 "Thou art my Son" -- MEANS: covenant title',
      '- [L1] Acts 13:33 "raised up Jesus" -- MEANS: resurrection',
      '- 2 Samuel 7:12 "seed after thee" -- MEANS: Davidic loins',
    ].join('\n');
    const dr3 = [
      '## LINK 1',
      '**The footing**',
      '[L1] Matthew 1:23 "Behold, a virgin shall be with child" [L3] Isaiah 7:14 "Behold, a virgin shall conceive"',
      '[L4] Unquoted inference mentioning Romans 8:1 should not enter.',
      'MEANS [CR3]: [L1] Genesis 24:16 "neither had any man known her" [L3] Genesis 24:43 "the virgin which cometh forth" [L1] Psalms 2:7 "already pressed" [L3] Acts 13:33 "already pressed" [L3] 2 Samuel 7:12 "already pressed"',
      '',
      'MEANS [DR2]: [L1] Exodus 2:1 "non-CR3 means block ignored"',
    ].join('\n');
    const r3 = extractPresslR3Replies(dr3, cr3);
    const closeIncomplete = [
      '**ANSWER: In Matthew 1:18 -- D6 --**',
      'KJV text of Matthew 1:18.',
    ].join('\n');
    const open = computeOpenPressesWithR3(['PRESSED WITH: Matthew 1:18 "espoused to Joseph"', '', dr3], closeIncomplete, cr3);
    assert(
      r3.includes('Matthew 1:23') &&
        r3.includes('Isaiah 7:14') &&
        r3.includes('Genesis 24:16') &&
        r3.includes('Genesis 24:43') &&
        !r3.includes('Psalms 2:7') &&
        !r3.includes('Acts 13:33') &&
        !r3.includes('2 Samuel 7:12') &&
        !r3.includes('Romans 8:1') &&
        !r3.includes('Exodus 2:1') &&
        open.includes('Matthew 1:23') &&
        open.includes('Isaiah 7:14') &&
        open.includes('Genesis 24:16') &&
        open.includes('Genesis 24:43') &&
        !open.includes('Matthew 1:18'),
      'P5c-2 (Repair 1b & V082-1): PRESSL.openWithR3 captures Footing/The footing + MEANS [CR3], excludes multi-line CR3 presses, honors ANSWER: In <ref>',
      JSON.stringify({ r3, open }),
    );
  }

  // P5c-3 (Repair 2c & 3c & DEFECT-V082-2): PLY.HEAD ("In <ref>"), PLY.blocks stop, PLY.checkReq
  // (including capitalized word before book name "[L3] In Romans 1:3:"), and ply_resend=false override
  {
    const cr4Missing = [
      '**ANSWER: In Matthew 1:18 -- D6 --**',
      '[L1] Matthew 1:18 "before they came together, she was found with child"',
      '[L4] Therefore the flesh side stands at Romans 1:3 and Matthew 1:24 and Matthew 1:25 agree without quoting them.',
      '---',
      'Summary section mentioning Matthew 1:24, Matthew 1:25, and Romans 1:3 outside the block.',
      '**ANSWER: John 3:6 -- D5 --**',
      '[L1] John 3:6 "That which is born of the flesh is flesh" [L3] Romans 1:3 "made of the seed of David according to the flesh"',
    ].join('\n');
    const blocks = parsePlyAnswerBlocks(cr4Missing);
    const d4Res = evaluateOracleRequiredVerseResend(cr4Missing, { round: 'D4', oracle: true, ply_resend: false });
    const d4Enforced = evaluateOracleRequiredVerseResend(cr4Missing, {
      round: 'D4',
      oracle: true,
      ply_resend: false,
      enforceResend: true,
    });
    const chalRes = evaluateOracleRequiredVerseResend(cr4Missing, {
      round: 'D4',
      oracle: false,
      ply_resend: true,
      enforceResend: true,
    });

    const cr3Missing3c = [
      '**ANSWER: John 3:6 -- D5 --**',
      '[L1] John 3:6 "That which is born of the flesh is flesh"',
    ].join('\n');
    const d3Res = evaluateOracleRequiredVerseResend(cr3Missing3c, { round: 'D3', oracle: true, ply_resend: false });

    const cr4Complete = [
      '**ANSWER: In Matthew 1:18 -- D6 --**',
      '[L1] Matthew 1:18 "before they came together"; Matthew 1:24 "took unto him his wife"; Matthew 1:25 "knew her not till"; Romans 1:3 "seed of David according to the flesh".',
    ].join('\n');
    const d4Clean = checkPlyRequiredVerses(cr4Complete, [WALL_14431_REQ_2C, WALL_14431_REQ_3C]);

    // DEFECT-V082-2 control: capitalized word "In" before book name "Romans 1:3"
    const inPrefixedBlock = [
      'ANSWER: Matthew 1:20 -- D2 --',
      '[L1] In Matthew 1:20: "for that which is conceived in her is of the Holy Ghost."',
      '[L3] In Romans 1:3: "which was made of the seed of David according to the flesh;"',
    ].join('\n');
    const inPrefixedClean = checkPlyRequiredVerses(inPrefixedBlock, [WALL_14431_REQ_3C]);

    assert(
      blocks.length === 2 &&
        blocks[0].ref === 'Matthew 1:18' &&
        d4Res.resend === false &&
        d4Res.list_only === true &&
        d4Res.req_list_count === 2 &&
        d4Res.req_list.some(f => f.rule === '2c' && f.missing.includes('Matthew 1:24') && f.missing.includes('Matthew 1:25')) &&
        d4Res.req_list.some(f => f.rule === '3c' && f.missing.includes('Romans 1:3')) &&
        !d4Res.req_list.some(f => f.ref === 'John 3:6') &&
        d4Enforced.resend === true &&
        d4Enforced.list_only === false &&
        chalRes.resend === false &&
        chalRes.req_list_count === 0 &&
        d3Res.resend === false &&
        d3Res.list_only === true &&
        d3Res.req_list_count === 1 &&
        d3Res.req_list[0].rule === '3c' &&
        d4Clean.length === 0 &&
        inPrefixedClean.length === 0,
      'P5c-3 (Repair 2c/3c F1 list-only & V082-2): PLY.checkReq lists 2c/3c on Oracle with resend=false by default (opt-in enforceResend=true), handles "[L3] In Romans 1:3:", passes complete blocks',
      JSON.stringify({ d4Res, d3Res, d4Clean, inPrefixedClean }),
    );
  }

  // P5c-4 (Repair 2b): K-SU LIVE on deciding lines vs K-SU-AC TRIAL on non-deciding lines + Trim A behavior
  {
    const deciding1 = classifyKsuRule('WHICH HOLDS');
    const deciding2 = classifyKsuRule('D3 vs C5');
    const nonDec1 = classifyKsuRule('ANSWER CHECK');
    const nonDec2 = classifyKsuRule('RESULT');
    const nonDec3 = classifyKsuRule('KEYSTONE');
    const mixed = filterCurePromptItems(
      [
        { rule: deciding1, link: 'SENTENCE WHICH HOLDS', pair: 'WHICH HOLDS' },
        { rule: nonDec1, link: 'SENTENCE ANSWER CHECK Matthew 1:25', pair: 'ANSWER CHECK' },
        { rule: 'K-FCR3', link: 'FORCED R3 D5 vs C2', pair: 'D5 vs C2' },
      ],
      false,
    );
    assert(
      ENF_STATUS['K-SU'] === 'LIVE' &&
        ENF_STATUS['K-SU-AC'] === 'TRIAL' &&
        ENF_STATUS['K-FCR3'] === 'LIVE' &&
        deciding1 === 'K-SU' &&
        deciding2 === 'K-SU' &&
        nonDec1 === 'K-SU-AC' &&
        nonDec2 === 'K-SU-AC' &&
        nonDec3 === 'K-SU-AC' &&
        enfLive({ rule: 'K-SU' }) === true &&
        enfLive({ rule: 'K-SU-AC' }) === false &&
        enfLive({ rule: 'K-FCR3' }) === true &&
        enfSilent({ rule: 'K-SU-AC', silent: true }) === false &&
        mixed.liveItems.length === 2 &&
        mixed.liveItems[0].rule === 'K-SU' &&
        mixed.liveItems[1].rule === 'K-FCR3' &&
        mixed.strippedCount === 1 &&
        mixed.skipLlm === false,
      'P5c-4 (Repair 2b + Rev 48 K-FCR3 LIVE): K-SU & K-FCR3 are LIVE; K-SU-AC stays TRIAL & stripped under Trim A',
      JSON.stringify({ deciding1, nonDec1, liveCount: mixed.liveItems.length, stripped: mixed.strippedCount }),
    );
  }

  // P5c-5 (id=54899 & DEFECT-V082-3): mlsHasComp attribution hardening (incl. "See Luke 1:32-33" & wide-range rejection)
  {
    const unit = { b: 'Luke', c: 1, v1: 32, v2: 32, a: 32, z: 33 };
    const verseMap = {
      'Luke|1|33': 'And he shall reign over the house of Jacob for ever; and of his kingdom there shall be no end.',
    };
    const cr1No33 = 'Luke 1:32 says He shall be great; Luke 1:34 asks how shall this be; Luke 1:35 answers.';
    const cr1With33 = 'Luke 1:32 says He shall be great, and he shall reign over the house of Jacob for ever.';
    const cr1SeeRange = 'See Luke 1:32-33 for context.';
    const cr1WideRange = 'Luke 1:31-35 is referenced broadly without reading 1:32-33 as a unit.';
    const missAtt = buildKsuAttributionSentence('CR1', { CR1: cr1No33 }, unit, verseMap);
    const hitAtt = buildKsuAttributionSentence('CR1', { CR1: cr1With33 }, unit, verseMap);
    assert(
      hasKsuCompanionInRound(cr1No33, unit, verseMap) === false &&
        missAtt.round === null &&
        missAtt.sentence === 'Read with its full sentence in the KJV.' &&
        hasKsuCompanionInRound(cr1With33, unit, verseMap) === true &&
        hitAtt.round === 'CR1' &&
        hitAtt.sentence === 'The answer [CR1] reads them together.' &&
        hasKsuCompanionInRound(cr1SeeRange, unit, verseMap) === true &&
        hasKsuCompanionInRound(cr1WideRange, unit, verseMap) === false,
      'P5c-5 (id=54899 & V082-3): mlsHasComp handles "See Luke 1:32-33", rejects wide range Luke 1:31-35, and withholds unverified round attribution',
      JSON.stringify({ missAtt, hitAtt }),
    );
  }

  // P5c-6 (Item 3b & DEFECT-V082-4): K-FCR3 TRIAL marks FORCED quoting R3 when R4 holds an ANSWER
  // for same or overlapping verse range & link (D<n>/C<n> or LINK <n>)
  {
    const judgeText =
      'FORCED: D5 vs C2 -- MEANS [DR2]: "born of the flesh" -- ANSWER [CR3]: "In John 3:6..." -- FAILS: "incomplete" -- GROUND: [L1] John 3:6';
    const judgeRange =
      'FORCED: D2 vs C1 -- MEANS [DR2]: "conceived" -- ANSWER [CR3]: "In Matt 1:18..." -- FAILS: "incomplete" -- GROUND: [L1] Matthew 1:18-20';
    const judgeParen =
      'FORCED: D2 vs C4 -- MEANS (DR2): "Jechonias seed barred" -- ANSWER (CR3): "signet set again" -- FAILS: "incomplete" -- GROUND: [L1] Jeremiah 22:30';
    const roundsHit = {
      CR4: '**ANSWER: John 3:6 -- D5 --**\n[L1] John 3:6 with Romans 1:3.',
    };
    const roundsRangeHit = {
      CR4: '**ANSWER: Matthew 1:20 -- LINK 2 --**\n[L1] Matthew 1:20 with Romans 1:3.',
    };
    const roundsParenHit = {
      CR4: 'ANSWER: Jeremiah 22:30 -- D2 --\n[L1] Jeremiah 22:30 with Haggai 2:23.',
    };
    const roundsMiss = {
      CR4: '**ANSWER: Matthew 1:20 -- D5 --**\nNo John 3:6 answer here.',
    };
    const hits = scanForcedR3WhenR4Answers(judgeText, roundsHit);
    const rangeHits = scanForcedR3WhenR4Answers(judgeRange, roundsRangeHit);
    const parenHits = scanForcedR3WhenR4Answers(judgeParen, roundsParenHit);
    const misses = scanForcedR3WhenR4Answers(judgeText, roundsMiss);
    assert(
      hits.length === 1 &&
        hits[0].rule === 'K-FCR3' &&
        hits[0].status_class === 'LIVE' &&
        hits[0].pair === 'D5 vs C2' &&
        hits[0].ref === 'John 3:6' &&
        rangeHits.length === 1 &&
        rangeHits[0].pair === 'D2 vs C1' &&
        rangeHits[0].ref === 'Matthew 1:18-20' &&
        parenHits.length === 1 &&
        parenHits[0].pair === 'D2 vs C4' &&
        parenHits[0].ref === 'Jeremiah 22:30' &&
        misses.length === 0,
      'P5c-6 (Item 3b & V082-4 + Rev 48 LIVE): K-FCR3 (LIVE) fires on exact, overlapping GROUND ranges, parenthesized (CR3), and LINK <n> tails',
      JSON.stringify({ hits, rangeHits, parenHits, misses }),
    );
  }

  // P5c-7 (DEFECT-R46-1, R46-2 & V082-4): K-SU pair retraction preservation + case-normalized hyphenated K-SU-AC matching
  {
    const coOccurring = [
      { rule: 'K-SU', link: 'SENTENCE D5 vs C2', pair: 'D5 vs C2' },
      { rule: 'K-FCR3', link: 'FORCED R3 D5 vs C2', pair: 'D5 vs C2' },
      { rule: 'K-GLS', link: 'D5 vs C2', pair: 'D5 vs C2' },
    ];
    const trialOnly = [
      { rule: 'K-SU-AC', link: 'SENTENCE D5 vs C2', pair: 'D5 vs C2' },
      { rule: 'K-ML', link: 'MEANS LAYER D5 vs C2', pair: 'D5 vs C2' },
    ];
    assert(
      isTrialOnlyCollisionRetraction('D5 vs C2', coOccurring) === false &&
        hasLiveRuleOnPair('D5 vs C2', coOccurring) === true &&
        isTrialOnlyCollisionRetraction('D5 vs C2', trialOnly) === true &&
        hasLiveRuleOnPair('D5 vs C2', trialOnly) === false &&
        matchCureResponseRule('RESPONSE: K-SU-AC SENTENCE ANSWER CHECK', 'K-SU-AC') === true &&
        matchCureResponseRule('RESPONSE: K-SU-AC SENTENCE ANSWER CHECK', 'K-SU') === false &&
        matchCureResponseRule('response: k-su-ac sentence answer check', 'K-SU-AC') === true &&
        matchCureResponseRule('response: k-su-ac sentence answer check', 'K-FCR3') === false &&
        matchCureResponseRule('RESPONSE: K-FCR3 D5 vs C2', 'K-FCR3') === true &&
        matchCureResponseRule('RESPONSE: K-SU SENTENCE D5 vs C2', 'K-SU') === true,
      'P5c-7 (DEFECT-R46-1, R46-2 & V082-4): LIVE K-SU retraction preserved under TRIAL co-occurrence; matchCureResponseRule case-normalizes hyphenated rules',
    );
  }

  console.log(`\nPhase 5c (Rev 46 WALL-14431 Parity v${SERVICE_VERSION}) Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) throw new Error(`Phase 5c suite failed with ${failed} failure(s)`);
}

main();
