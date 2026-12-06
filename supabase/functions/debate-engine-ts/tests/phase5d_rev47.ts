import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import {
  b7Diff,
  b7EntryFor,
  parseVoidPremiseEntry,
  scanForcedR3WhenR4Answers,
} from '../core/cure.ts';
import {
  checkPlyRequiredVerses,
  checkSynerchomai4b,
  evaluateOracleRequiredVerseResend,
  isMatt118SpiritOriginBlock,
  parsePlyAnswerBlocks,
  WALL_14431_REQ_3C,
} from '../core/round_audit.ts';
import {
  prioritizeSendBackWithCompanions,
  sendBackRulePriority,
  type SendBackQueueItemLike,
} from '../core/sendback.ts';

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
  console.log(`=== TRUTH Debate Engine TS -- Phase 5d Rev 47 Parity (v${SERVICE_VERSION}) ===`);

  // P5d-0: SERVICE_VERSION >= 0.8.3
  assert(
    /^0\.(?:[8-9]|[1-9]\d+)\.\d+$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
    'P5d-0: SERVICE_VERSION >= 0.8.3 with 20 supported handlers',
    `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
  );

  // P5d-1 (4a / BUG-45685-1): b7EntryFor & parseVoidPremiseEntry parse bold "**5.**" headers
  // and b7Diff marks unread entries live=false with RECORD-ONLY prefix (never removing a seat)
  {
    const cr3Bold = [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '**4.** The challenger wrote: [DR1] "The throne promise rests on Luke 1:32."',
      '**5.** The challenger wrote: [DR1] "The Judah descent is also carried by Luke 3:23-31."',
      '**6.** The challenger wrote: [DR1] "Isaiah 7:14 is fulfilled only in Matthew 1:23."',
    ].join('\n');
    const e5 = b7EntryFor({ CR3: cr3Bold }, 'C', 5);
    const v5 = parseVoidPremiseEntry(cr3Bold, 5);

    const judgeText = [
      'CHALLENGER CONCEDED LINKS: 1 -- Premise 5: UNEXHIBITED (borrowed footing on Luke 2:4)',
      'ANSWER CHECK: Luke 2:4 -- [DR3] -- MEANS: "the lineage named at Bethlehem is a paternal descent, Joseph\'s" -- ANSWER: "Luke 2:4 names Joseph\'s house." -- MEETS',
    ].join('\n');

    const withReadable = b7Diff('', judgeText, { CR3: cr3Bold });
    const withUnread = b7Diff('', judgeText, { CR3: 'No premise section here.' });

    assert(
      Boolean(e5) &&
        e5!.includes('The Judah descent is also carried by Luke 3:23-31') &&
        v5 === e5 &&
        withReadable.length === 1 &&
        withReadable[0].live === true &&
        withReadable[0].b7.entry.includes('Luke 3:23-31') &&
        withUnread.length === 1 &&
        withUnread[0].live === false &&
        /^RECORD-ONLY \(premise entry not read; pkgEB7\): /.test(withUnread[0].why),
      'P5d-1 (4a / BUG-45685-1): bold **5.** parsed cleanly by b7EntryFor & VG; unread premise emits live=false RECORD-ONLY',
      JSON.stringify({ e5, withReadableLive: withReadable[0]?.live, withUnreadLive: withUnread[0]?.live, unreadWhy: withUnread[0]?.why?.slice(0, 60) }),
    );
  }

  // P5d-2 (BUG-45685-3): Same-verdict E-ANS demoted to priority 5; pre-slice pkgGRT2 companion pairing
  // preserves E-COL companions (69229) and E-L2G (69259..69264) under 97-item qwen4max overflow
  {
    const queue: SendBackQueueItemLike[] = [];
    for (let i = 0; i < 5; i++) queue.push({ id: `prem-${i}`, rule: 'E-PREM' });
    queue.push({ id: 'col-d5', rule: 'E-COL', forced_pair: 'D5 vs C2' });
    for (let i = 0; i < 3; i++) queue.push({ id: `col-${i}`, rule: 'E-COL' });
    for (let i = 0; i < 3; i++) queue.push({ id: `hold-${i}`, rule: 'E-HOLD' });
    // 65 same-verdict E-ANS noise items
    for (let i = 0; i < 65; i++) {
      queue.push({
        id: `ans-same-${i}`,
        rule: 'E-ANS',
        flagged_line: 'ANSWER CHECK: Luke 1:35 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MEETS',
        cure_reason: 'ENFORCER DISAGREE (right: MEETS) -- minor wording note',
      });
    }
    // 3 real grade-mismatch E-ANS items
    for (let i = 0; i < 3; i++) {
      queue.push({
        id: `ans-diff-${i}`,
        rule: 'E-ANS',
        flagged_line: 'ANSWER CHECK: Matt 1:20 -- [CR3] -- MEANS: "x" -- ANSWER: "y" -- MISSES',
        cure_reason: 'ENFORCER DISAGREE (right: MEETS) -- verse actually answered',
      });
    }
    for (let i = 0; i < 10; i++) queue.push({ id: `lay-${i}`, rule: 'E-LAY' });
    for (let i = 0; i < 6; i++) queue.push({ id: `l2g-${i}`, rule: 'E-L2G' });
    const companions: SendBackQueueItemLike[] = [
      { id: 'comp-69229', rule: 'E-COL', companion_for: 'D5 vs C2' },
    ];

    const samePri = sendBackRulePriority(queue.find(x => x.id === 'ans-same-0')!);
    const diffPri = sendBackRulePriority(queue.find(x => x.id === 'ans-diff-0')!);
    const { selected, overflow } = prioritizeSendBackWithCompanions(queue, companions, 60);
    const selIds = new Set(selected.map(x => String(x.id)));
    const compIdx = selected.findIndex(x => x.id === 'comp-69229');
    const d5Idx = selected.findIndex(x => x.id === 'col-d5');
    const l2gKept = selected.filter(x => x.rule === 'E-L2G').length;

    assert(
      samePri === 5 &&
        diffPri === 2 &&
        selected.length === 60 &&
        overflow.length === 37 &&
        selIds.has('comp-69229') &&
        compIdx === d5Idx + 1 &&
        l2gKept === 6 &&
        overflow.every(x => String(x.id).startsWith('ans-same-')),
      'P5d-2 (BUG-45685-3): same-verdict E-ANS demoted to pri 5; pkgGRT2 companion paired pre-slice; all 6 E-L2G preserved',
      JSON.stringify({ samePri, diffPri, compIdx, d5Idx, l2gKept, overflowLen: overflow.length }),
    );
  }

  // P5d-3 (4c): Narrowed 3c Matthew 1:18 trigger skips pure timing/synerchomai blocks
  // while still catching spirit-origin Matthew 1:18, Matthew 1:20, and John 3:6
  {
    const timingOnlyMatt118 = [
      '### ANSWER: Matthew 1:18 -- D5 --',
      '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      '[L2] synerchomai (G4905, come together); paralambano (G3880, take); ginosko (G1097, know).',
      '[L4] Before they came together dates the finding before the household taking in Matthew 1:24 and withholding in Matthew 1:25.',
    ].join('\n');
    const spiritOriginMatt118 = [
      '### ANSWER: Matthew 1:18 -- D5 --',
      '[L1] Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
      '[L4] The flesh side stands at Romans 1:3, while of the Holy Ghost names the covenant origin.',
    ].join('\n');
    const john36NoRom = [
      '### ANSWER: John 3:6 -- D4 --',
      '[L1] John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."',
      '[L4] Flesh and Spirit are distinct.',
    ].join('\n');

    const timingBlock = parsePlyAnswerBlocks(timingOnlyMatt118)[0];
    const spiritBlock = parsePlyAnswerBlocks(spiritOriginMatt118)[0];
    const timingFires = checkPlyRequiredVerses(timingOnlyMatt118, [WALL_14431_REQ_3C]);
    const spiritFires = checkPlyRequiredVerses(spiritOriginMatt118, [WALL_14431_REQ_3C]);
    const johnFires = checkPlyRequiredVerses(john36NoRom, [WALL_14431_REQ_3C]);

    assert(
      isMatt118SpiritOriginBlock(timingBlock) === false &&
        timingFires.length === 0 &&
        isMatt118SpiritOriginBlock(spiritBlock) === true &&
        spiritFires.length === 1 &&
        spiritFires[0].rule === '3c' &&
        johnFires.length === 1 &&
        johnFires[0].ref === 'John 3:6',
      'P5d-3 (4c): narrowed 3c skips pure timing Matt 1:18 (0 FP) while catching spirit-origin Matt 1:18 and John 3:6',
      JSON.stringify({ timingFires, spiritFires, johnFires }),
    );
  }

  // P5d-4 (4b): synerchomai list-only telemetry flags missing Acts 11:12/21:22 and unpressed 1 Cor 7:5
  {
    const badSyn = [
      '**ANSWER: Matthew 1:18 -- D5 --**',
      '[L1] Matthew 1:18 "before they came together"',
      '[L2] synerchomai (G4905)',
      '[L3] 1 Corinthians 7:5 "and come together again"',
    ].join('\n');
    const goodSyn = [
      '**ANSWER: Matthew 1:18 -- D5 --**',
      '[L1] Matthew 1:18 "before they came together"',
      '[L2] synerchomai (G4905)',
      '[L3] Acts 11:12 "these six brethren accompanied me"; Acts 21:22 "the multitude must needs come together"',
    ].join('\n');

    const badEval = evaluateOracleRequiredVerseResend(badSyn, {
      round: 'D4',
      oracle: true,
      oppRounds: ['Challenger presses Matthew 1:18 synerchomai only.'],
    });
    const oppPressed1Cor75 = checkSynerchomai4b(badSyn, ['Opponent pressed 1 Corinthians 7:5 directly.']);
    const goodFindings = checkSynerchomai4b(goodSyn, ['Challenger presses Matthew 1:18 synerchomai only.']);

    assert(
      badEval.resend === false &&
        badEval.list_only === true &&
        badEval.synerchomai_4b.some(f => f.rule === '4b-acts' && f.missing?.includes('Acts 11:12') && f.missing?.includes('Acts 21:22')) &&
        badEval.synerchomai_4b.some(f => f.rule === '4b-1cor75') &&
        !oppPressed1Cor75.some(f => f.rule === '4b-1cor75') &&
        goodFindings.length === 0,
      'P5d-4 (4b): list-only synerchomai telemetry catches missing Acts 11:12/21:22 & unpressed 1 Cor 7:5, passes clean blocks',
      JSON.stringify({ bad4b: badEval.synerchomai_4b, oppPressed1Cor75, goodFindings }),
    );
  }

  // P5d-5: K-FCR3 parenthesized (CR3) parity (argon 69420 shape)
  {
    const hits = scanForcedR3WhenR4Answers(
      'FORCED: D2 vs C4 -- MEANS (DR2): "Jechonias seed barred" -- ANSWER (CR3): "signet set again" -- FAILS: "bar stands" -- GROUND: [L1] Jeremiah 22:30',
      { CR4: 'ANSWER: Jeremiah 22:30 -- D2 --\n[L1] Jeremiah 22:30 with Haggai 2:23.' },
    );
    assert(
      hits.length === 1 && hits[0].pair === 'D2 vs C4' && hits[0].ref === 'Jeremiah 22:30',
      'P5d-5: K-FCR3 catches parenthesized ANSWER (CR3) (Run 45685 argon 69420 shape)',
    );
  }

  console.log(`\nPhase 5d (Rev 47 Parity v${SERVICE_VERSION}) Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) throw new Error(`Phase 5d suite failed with ${failed} failure(s)`);
}

main();
