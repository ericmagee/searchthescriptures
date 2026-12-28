/**
 * Phase 275: Partner repair of Repair 3 (WALL-20516, WALL-20520 #5).
 *
 * Where a Reconsideration ACCEPT ends on UNDERDETERMINED and its `reason` has no ground
 * after `OPEN:` (so `applyReconsiderationAndOversight` would refuse it later as
 * `UNDECIDED_PRESSES_RETURN`), include that item in `toReturn` so it is asked ONCE in the
 * same return with the exact Text 10 words the page already has for it.
 * No second return is added. No grade is written by code.
 *
 * Covers every case of WALL-20516 and Ruling 312 Rules 1-6 for BOTH Defender and Challenger,
 * including keystones (`D5` and `CK`), `12-27 Sol 6.1 P1`, and `12-25 Spark 1.3 P2 & P5`.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatText10CaseA, UNDECIDED_PRESSES_SWITCH } from '../core/undecided_presses.ts';
import {
  applyReconsiderationAndOversight,
  deriveSeatOutcome,
  type CanonicalChecklist,
  type LedgerSide,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';

async function withEnv<T>(overrides: Record<string, string | undefined>, fn: () => T | Promise<T>): Promise<T> {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(overrides)) {
    prev[k] = process.env[k];
    const v = overrides[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return await fn();
  } finally {
    for (const k of Object.keys(prev)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  }
}

const LIVE_ENV: Record<string, string | undefined> = {
  [UNDECIDED_PRESSES_SWITCH]: 'true',
  RECON_ANSWERS_SHOWN_ENABLED: 'true',
  DECISION_STATEMENTS_ENABLED: 'true',
  ANSWER_CHECK_CONDITION_ENABLED: 'true',
  JUDGES_LAYERS_RULE_ENABLED: 'true',
  JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true',
  JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'false',
  JUDGES_NEW_SIGNED_WORDS_ENABLED: 'false',
  BREAK_RULE_SIGNED_WORDS_ENABLED: 'false',
};

const GOOD_LAYERS_MATT123 = {
  l1: 'Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."',
  l2: 'G3933 parthenos: a maiden; by implication, an unmarried daughter:--virgin.',
  l3: 'Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son"; Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
  links: {
    l1: 'Virgin designates the subject of a future pregnancy.',
    l2: 'Parthenos range leaves timing anchor to context.',
    l3: 'Isaiah sign and Matthew 1:25 withholding supply the paired witnesses.',
  },
  l4: 'L1 and L3 show disputed timing on the designation; break does not stand.',
};

const GOOD_LAYERS_LUKE135 = {
  l1: 'Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."',
  l2: 'G1904 eperchomai: to supervene, come upon.',
  l3: 'Acts 1:8 "after that the Holy Ghost is come upon you"; Genesis 21:2 "For Sarah conceived, and bare Abraham a son"',
  links: {
    l1: 'Divine act answers Mary without excluding a human father.',
    l2: 'Eperchomai names divine power coming upon a person.',
    l3: 'Acts 1:8 and Genesis 21:2 parallel divine visitation with human agency.',
  },
  l4: 'L1-L3 show parallel divine power without excluding the line.',
};

const MEANS_MATT123 = 'The woman who is with child is a virgin, so no man had known her.';
const ANS_MATT123 = "At the angel's coming that is her state. The conceiving follows.";
const MEANS_LUKE135 = 'The Holy Ghost comes upon Mary as the direct agent of conception.';
const ANS_LUKE135 = "Luke 1:35 tells God's part, God's power and presence, as the LORD visited Sarah.";

function makeRounds(side: LedgerSide): Record<string, string> {
  const p = side === 'DEFENDER' ? 'CR' : 'DR';
  const q = side === 'DEFENDER' ? 'DR' : 'CR';
  return {
    CR1: 'DECLARED CHAIN:\nD1: Davidic seed is biological.\nD5: Joseph is the named Davidic father (KEYSTONE).',
    DR1: 'DECLARED CHAIN:\nC1: Conceived of the Holy Ghost.\nCK: No human father was involved (KEYSTONE).',
    CR2: 'Defender rebuttal.',
    DR2: 'Challenger rebuttal.',
    [`${p}3`]: [
      '## LINK 1: SUPPORTED',
      `MEANS [${q}2] LINK 1: "${MEANS_MATT123}"`,
      '[L1] Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son"',
      `[L4] ${ANS_MATT123}`,
      '',
      '## LINK 2: SUPPORTED',
      `MEANS [${q}2] LINK 2: "${MEANS_LUKE135}"`,
      '[L1] Luke 1:35 "The Holy Ghost shall come upon thee"',
      `[L4] ${ANS_LUKE135}`,
    ].join('\n'),
    [`${q}3`]: '## LINK 1: SUPPORTED\n[L1] Matthew 1:23 "Behold, a virgin shall be with child"\n[L4] Press stands.',
    CR4: 'Defender closing.',
    DR4: 'Challenger closing.',
  };
}

function makeFixture(
  side: LedgerSide,
  opts: {
    multiCollisions?: boolean;
    v1JudgeGrade?: 'MEETS' | 'MISSES';
    p1JudgeGrade?: 'DEFENDER_LINK_BROKEN' | 'CHALLENGER_LINK_BROKEN' | 'STANDS' | 'UNDERDETERMINED';
    enforcerP1Grade?: 'UNDERDETERMINED' | 'STANDS';
    targetKeystone?: boolean;
  } = {},
) {
  const isDef = side === 'DEFENDER';
  const breakGrade = isDef ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN';
  const linkId = opts.targetKeystone ? (isDef ? 'D5' : 'CK') : (isDef ? 'D1' : 'C1');
  const pfx = isDef ? 'CR' : 'DR';
  const rounds = makeRounds(side);
  const v1JudgeGrade = opts.v1JudgeGrade ?? 'MISSES';
  const p1JudgeGrade = opts.p1JudgeGrade ?? breakGrade;
  const enforcerP1Grade = opts.enforcerP1Grade ?? 'UNDERDETERMINED';

  const collisionsChecklist: CanonicalChecklist['collisions'] = [
    {
      id: 'P1',
      def_link: isDef ? linkId : null,
      chal_link: isDef ? null : linkId,
      verse: 'Matthew 1:23',
      target_side: side,
    } as any,
    ...(opts.multiCollisions
      ? [
          {
            id: 'P2',
            def_link: isDef ? 'D1' : null,
            chal_link: isDef ? null : 'C1',
            verse: 'Luke 1:35',
            target_side: side,
          } as any,
          {
            id: 'P5',
            def_link: isDef ? linkId : null,
            chal_link: isDef ? null : linkId,
            verse: 'Matthew 1:23',
            target_side: side,
          } as any,
        ]
      : []),
  ];

  const checklist: CanonicalChecklist = {
    defender_links: [
      { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Davidic seed is biological.', is_keystone: false },
      { id: 'D5', side: 'DEFENDER', num: 5, claim: 'Joseph is the named Davidic father.', is_keystone: true },
    ],
    challenger_links: [
      { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Conceived of the Holy Ghost.', is_keystone: false },
      { id: 'CK', side: 'CHALLENGER', num: 2, claim: 'No human father was involved.', is_keystone: true },
    ],
    pressed_verses: [
      { id: 'V1', side, verse: 'Matthew 1:23', means: MEANS_MATT123, target_link: linkId } as any,
      ...(opts.multiCollisions
        ? [{ id: 'V5', side, verse: 'Luke 1:35', means: MEANS_LUKE135, target_link: isDef ? 'D1' : 'C1' } as any]
        : []),
    ],
    collisions: collisionsChecklist,
  };

  const makeLedger = (seatKind: 'judge' | 'peer'): VerdictLedger => ({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: false, layers: GOOD_LAYERS_MATT123, reason: 'Stands.' },
      { id: 'D5', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: GOOD_LAYERS_MATT123, reason: 'Keystone stands.' },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: false, layers: GOOD_LAYERS_MATT123, reason: 'Stands.' },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: GOOD_LAYERS_MATT123, reason: 'Keystone stands.' },
    ],
    answer_checks: [
      {
        id: 'V1',
        side,
        verse: 'Matthew 1:23',
        grade: seatKind === 'judge' ? v1JudgeGrade : 'MEETS',
        quoted_answer: ANS_MATT123,
        layers:
          seatKind === 'judge' && v1JudgeGrade === 'MISSES'
            ? GOOD_LAYERS_MATT123
            : { statement: `[${pfx}3] "${ANS_MATT123}" meets the press.` },
      },
      ...(opts.multiCollisions
        ? [
            {
              id: 'V5',
              side,
              verse: 'Luke 1:35',
              grade: seatKind === 'judge' ? v1JudgeGrade : 'MEETS',
              quoted_answer: ANS_LUKE135,
              layers:
                seatKind === 'judge' && v1JudgeGrade === 'MISSES'
                  ? GOOD_LAYERS_LUKE135
                  : { statement: `[${pfx}3] "${ANS_LUKE135}" meets the press.` },
            },
          ]
        : []),
    ],
    collisions: [
      {
        id: 'P1',
        def_link: isDef ? linkId : null,
        chal_link: isDef ? null : linkId,
        verse: 'Matthew 1:23',
        grade: seatKind === 'judge' ? p1JudgeGrade : enforcerP1Grade,
        pressed_verse: p1JudgeGrade === breakGrade && seatKind === 'judge' ? 'Matthew 1:23 "Behold, a virgin shall be with child"' : undefined,
        quoted_answer: p1JudgeGrade === breakGrade && seatKind === 'judge' ? ANS_MATT123 : undefined,
        why_not_fit: p1JudgeGrade === breakGrade && seatKind === 'judge' ? 'Does not fit virgin timing.' : undefined,
        reason:
          seatKind === 'judge'
            ? 'Prior judge collision reason.'
            : enforcerP1Grade === 'UNDERDETERMINED'
              ? 'OPEN: Matthew 1:23 timing step remains unresolved across laid rows.'
              : 'Link agrees with Matthew 1:23.',
        layers: GOOD_LAYERS_MATT123,
      },
      ...(opts.multiCollisions
        ? [
            {
              id: 'P2',
              def_link: isDef ? 'D1' : null,
              chal_link: isDef ? null : 'C1',
              verse: 'Luke 1:35',
              grade: seatKind === 'judge' ? breakGrade : 'UNDERDETERMINED',
              pressed_verse: seatKind === 'judge' ? 'Luke 1:35 "The Holy Ghost shall come upon thee"' : undefined,
              quoted_answer: seatKind === 'judge' ? ANS_LUKE135 : undefined,
              why_not_fit: seatKind === 'judge' ? 'Does not fit divine act.' : undefined,
              reason: seatKind === 'judge' ? 'Prior P2 break.' : 'OPEN: Luke 1:35 parallel remains open.',
              layers: GOOD_LAYERS_LUKE135,
            },
            {
              id: 'P5',
              def_link: isDef ? linkId : null,
              chal_link: isDef ? null : linkId,
              verse: 'Matthew 1:23',
              grade: seatKind === 'judge' ? breakGrade : 'UNDERDETERMINED',
              pressed_verse: seatKind === 'judge' ? 'Matthew 1:23 "Behold, a virgin shall be with child"' : undefined,
              quoted_answer: seatKind === 'judge' ? ANS_MATT123 : undefined,
              why_not_fit: seatKind === 'judge' ? 'Does not fit timing.' : undefined,
              reason: seatKind === 'judge' ? 'Prior P5 break.' : 'OPEN: Matthew 1:23 timing remains open.',
              layers: GOOD_LAYERS_MATT123,
            },
          ]
        : []),
    ],
  });

  const refItems = [
    ...(v1JudgeGrade === 'MISSES'
      ? [{ id: 'V1', kind: 'answer_check' as const, grade: 'MEETS', layers: GOOD_LAYERS_MATT123, reason: `[${pfx}3] "${ANS_MATT123}" meets.` }]
      : []),
    {
      id: 'P1',
      kind: 'collision' as const,
      grade: enforcerP1Grade,
      layers: GOOD_LAYERS_MATT123,
      reason:
        enforcerP1Grade === 'UNDERDETERMINED'
          ? 'OPEN: Matthew 1:23 timing step remains unresolved across laid rows.'
          : 'Link agrees with Matthew 1:23.',
    },
    ...(opts.multiCollisions
      ? [
          ...(v1JudgeGrade === 'MISSES'
            ? [{ id: 'V5', kind: 'answer_check' as const, grade: 'MEETS', layers: GOOD_LAYERS_LUKE135, reason: `[${pfx}3] "${ANS_LUKE135}" meets.` }]
            : []),
          { id: 'P2', kind: 'collision' as const, grade: 'UNDERDETERMINED', layers: GOOD_LAYERS_LUKE135, reason: 'OPEN: Luke 1:35 parallel remains open.' },
          { id: 'P5', kind: 'collision' as const, grade: 'UNDERDETERMINED', layers: GOOD_LAYERS_MATT123, reason: 'OPEN: Matthew 1:23 timing remains open.' },
        ]
      : []),
  ];

  const cp: any = {
    run_token: 'ODV1-phase275',
    rounds,
    canonical_checklist: checklist,
    central_enforcer_ref: { items: refItems },
    request: { judges_layers_rule: { enabled: true, consequence_enabled: true } },
    seats: {
      judges: [
        { seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol' },
        { seat: 'peer', fam: 'openai', api_model: 'gpt-6.1-terra' },
      ],
      alternates: [],
    },
  };

  const solSeat: any = {
    seat: 'sol',
    role: 'panel',
    fam: 'openai',
    api_model: 'gpt-6.1-sol',
    removed: false,
    verdict_ledger: makeLedger('judge'),
    conversation_messages: [{ role: 'user', content: 'judge' }],
  };
  const peerSeat: any = {
    seat: 'peer',
    role: 'panel',
    fam: 'openai',
    api_model: 'gpt-6.1-terra',
    removed: false,
    verdict_ledger: makeLedger('peer'),
    conversation_messages: [{ role: 'user', content: 'judge' }],
  };

  const validV1Reply = {
    item_id: 'V1',
    action: 'ACCEPT',
    new_grade: 'MEETS',
    shown: [{ means: MEANS_MATT123, part: 'a virgin, so no man had known her', words: `[${pfx}3] "${ANS_MATT123}"` }],
    reason: `[${pfx}3] "${ANS_MATT123}" meets the press on virgin timing.`,
  };
  const validV5Reply = {
    item_id: 'V5',
    action: 'ACCEPT',
    new_grade: 'MEETS',
    shown: [{ means: MEANS_LUKE135, part: 'direct agent of conception', words: `[${pfx}3] "${ANS_LUKE135}"` }],
    reason: `[${pfx}3] "${ANS_LUKE135}" meets the press on Luke 1:35.`,
  };

  return { cp, solSeat, peerSeat, ref: { items: refItems }, rounds, checklist, pfx, breakGrade, validV1Reply, validV5Reply };
}

test('DP-1 (Rules 3, 4, 5, 6 -- 12-27 Sol P1 & 12-25 Spark P2/P5 shapes, both sides incl. keystones): ACCEPT->UNDERDETERMINED without OPEN: goes into toReturn ONCE with exact Text 10 words; ground given on return -> correction stands and updates winner', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      // 1A. 12-27 Sol 6.1 P1 shape (single keystone collision P1 + V1 MISSES->MEETS in same recon reply)
      const f = makeFixture(side, { v1JudgeGrade: 'MISSES', targetKeystone: true });
      const beforeOutcome = deriveSeatOutcome(f.solSeat.verdict_ledger);
      // Before fix: Defender keystone D5 broken -> CHALLENGER WINS; Challenger keystone CK broken -> DEFENDER WINS.
      assert.equal(beforeOutcome.result_word, side === 'DEFENDER' ? 'CHALLENGER WINS' : 'DEFENDER WINS');

      const seenStages: string[] = [];
      const seenPrompts: string[] = [];
      const t: any = {
        llm: {
          async call(req: any) {
            seenStages.push(req.stage);
            const lastMsg = req.messages?.[req.messages.length - 1]?.content || '';
            seenPrompts.push(lastMsg);
            if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
              return {
                text: JSON.stringify({
                  replies: [
                    f.validV1Reply,
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      // Exact 12-27 Sol 6.1 P1 shape: NO OPEN: prefix!
                      reason: "Matthew 1:23 and answering Luke 1:34 leave the designation's disputed temporal application unresolved.",
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            if (req.stage === 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK') {
              return {
                text: JSON.stringify({
                  links: [],
                  answer_checks: [],
                  collisions: [
                    {
                      id: 'P1',
                      grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'OPEN: the step on virgin timing in Matthew 1:23 conflicts with the laid answer rows and cannot yet be ruled excluded.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            throw new Error(`Unexpected extra stage: ${req.stage}`);
          },
        },
      };

      const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
      assert.deepEqual(seenStages, ['WAVE_BJ_RECONSIDERATION', 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK'], `${side}: asked ONCE only, no second return`);
      // Rule 3: return prompt carries the exact Text 10 words the page already has
      const expectedLine = formatText10CaseA('P1', 'Matthew 1:23');
      assert.ok(seenPrompts[1].includes(expectedLine), `${side}: return prompt must carry exact Text 10 Case A words`);

      const sbLog = res.logs.find(l => l.rule === 'E-RECON-UNDECIDED-SENDBACK');
      assert.ok(sbLog, `${side}: logs E-RECON-UNDECIDED-SENDBACK`);
      assert.equal(sbLog.cure_status, 'FILLED', `${side}: ground supplied -> FILLED`);
      assert.ok(sbLog.cure_reason.includes('P1[UNDECIDED_PRESSES_RETURN]'), `${side}: cure_reason names P1[UNDECIDED_PRESSES_RETURN]`);

      const applied = applyReconsiderationAndOversight(
        f.solSeat.verdict_ledger,
        'sol',
        f.ref as any,
        res.repliesBySeat.sol,
        [],
        undefined,
        { rounds: f.rounds, checklist: f.checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      assert.equal(applied.refused, 0, `${side}: 0 refusals after return supplies OPEN: ground`);
      assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED', `${side}: P1 correction stands`);
      assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MEETS', `${side}: V1 MEETS stands`);

      // Rule 6: winner & standing update cleanly when keystone break is lifted
      const afterOutcome = deriveSeatOutcome(applied.ledger);
      if (side === 'DEFENDER') {
        assert.equal(afterOutcome.defense_standing, 'UNBROKEN', 'Defender keystone break lifted -> UNBROKEN');
        assert.equal(afterOutcome.result_word, 'DEFENDER WINS', 'Defender winner restored');
      } else {
        assert.equal(afterOutcome.challenge_standing, 'UNBROKEN', 'Challenger keystone break lifted -> UNBROKEN');
        assert.equal(afterOutcome.result_word, 'DEFENDER WINS', 'Unbroken Defender wins over unbroken Challenger');
      }

      // 1B. 12-25 Spark 1.3 P2 & P5 shape (multiple breaks P2 non-keystone + P5 keystone accepted to UNDERDETERMINED without OPEN:)
      const f2 = makeFixture(side, { multiCollisions: true, v1JudgeGrade: 'MISSES', targetKeystone: true });
      const stages2: string[] = [];
      let returnPrompt2 = '';
      const t2: any = {
        llm: {
          async call(req: any) {
            stages2.push(req.stage);
            if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
              return {
                text: JSON.stringify({
                  replies: [
                    f2.validV1Reply,
                    f2.validV5Reply,
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'OPEN: P1 already carries explicit ground after OPEN:.',
                    },
                    {
                      item_id: 'P2',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_LUKE135,
                      reason: 'P2 Luke 1:35 with Luke 1:34 and Genesis 21:2 leaves parallel open, UNDERDETERMINED.',
                    },
                    {
                      item_id: 'P5',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'P5 Matthew 1:23 with Isaiah 7:14 and Genesis 24:43 leaves timing open, UNDERDETERMINED.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            returnPrompt2 = req.messages?.[req.messages.length - 1]?.content || '';
            return {
              text: JSON.stringify({
                links: [],
                answer_checks: [],
                collisions: [
                  { id: 'P2', grade: 'UNDERDETERMINED', layers: GOOD_LAYERS_LUKE135, reason: 'OPEN: Luke 1:35 parallel step remains unresolved across Genesis 21:2 and Acts 1:8.' },
                  { id: 'P5', grade: 'UNDERDETERMINED', layers: GOOD_LAYERS_MATT123, reason: 'OPEN: Matthew 1:23 virgin-timing step remains unresolved across Isaiah 7:14.' },
                ],
              }),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };
      const res2 = await runWaveBjReconPhaseForOutcomes(f2.cp, [f2.solSeat, f2.peerSeat], t2, Date.now() + 600_000);
      assert.deepEqual(stages2, ['WAVE_BJ_RECONSIDERATION', 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK']);
      assert.ok(!returnPrompt2.includes('COLLISION P1:'), `${side}: P1 already has OPEN: so NOT asked`);
      assert.ok(returnPrompt2.includes(formatText10CaseA('P2', 'Luke 1:35')), `${side}: P2 asked with exact Text 10 words`);
      assert.ok(returnPrompt2.includes(formatText10CaseA('P5', 'Matthew 1:23')), `${side}: P5 asked with exact Text 10 words`);
      const applied2 = applyReconsiderationAndOversight(
        f2.solSeat.verdict_ledger,
        'sol',
        f2.ref as any,
        res2.repliesBySeat.sol,
        [],
        undefined,
        { rounds: f2.rounds, checklist: f2.checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      assert.equal(applied2.refused, 0, `${side}: P1, P2, P5 all stand cleanly`);
      assert.equal(applied2.ledger.collisions.find(c => c.id === 'P2')?.grade, 'UNDERDETERMINED');
      assert.equal(applied2.ledger.collisions.find(c => c.id === 'P5')?.grade, 'UNDERDETERMINED');
    }
  });
});

test('DP-2 (Rules 4, 5, 6 WRONG REFUSED, both sides incl. keystones): return STILL lacks ground after OPEN: -> refused as live, prior break stands, no grade written by code, and logs say so', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      for (const badReturnReason of [
        'Still leaves the timing unresolved without prefix.',
        'OPEN:   ',
        'OPEN: no',
      ]) {
        const f = makeFixture(side, { v1JudgeGrade: 'MEETS', targetKeystone: true });
        const seenStages: string[] = [];
        const t: any = {
          llm: {
            async call(req: any) {
              seenStages.push(req.stage);
              if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
                return {
                  text: JSON.stringify({
                    replies: [
                      {
                        item_id: 'P1',
                        action: 'ACCEPT',
                        new_grade: 'UNDERDETERMINED',
                        layers: GOOD_LAYERS_MATT123,
                        reason: 'Leaves timing open without prefix.',
                      },
                    ],
                  }),
                  usage: {},
                  elapsed_ms: 1,
                  finish_reason: 'stop',
                };
              }
              return {
                text: JSON.stringify({
                  links: [],
                  answer_checks: [],
                  collisions: [
                    {
                      id: 'P1',
                      grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      reason: badReturnReason,
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            },
          },
        };

        const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
        assert.deepEqual(seenStages, ['WAVE_BJ_RECONSIDERATION', 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK'], `${side} (${badReturnReason}): asked ONCE only`);
        const sbLog = res.logs.find(l => l.rule === 'E-RECON-UNDECIDED-SENDBACK');
        assert.ok(sbLog, `${side}: send-back log present`);
        assert.equal(sbLog.cure_status, 'NOT_ENTERED', `${side} (${badReturnReason}): log must say NOT_ENTERED`);

        const applied = applyReconsiderationAndOversight(
          f.solSeat.verdict_ledger,
          'sol',
          f.ref as any,
          res.repliesBySeat.sol,
          [],
          undefined,
          { rounds: f.rounds, checklist: f.checklist } as any,
          { oversightFindingsToJudgeOnly: true },
        );
        assert.equal(applied.refused, 1, `${side} (${badReturnReason}): still refused as live`);
        if (badReturnReason.trim() === 'OPEN:') {
          // Bare "OPEN:" with only whitespace also fails statement/OPEN check
          assert.ok(
            (applied.refused_reasons || []).some(
              r => r.includes('P1:VALIDATE_FAIL(P1:UNDECIDED_PRESSES_RETURN)') || r.includes('P1:MISSING_STATEMENT'),
            ),
            `${side} (${badReturnReason}): refused_reasons names refusal (${JSON.stringify(applied.refused_reasons)})`,
          );
        } else {
          assert.ok(
            (applied.refused_reasons || []).some(r => r.includes('P1:VALIDATE_FAIL(P1:UNDECIDED_PRESSES_RETURN)')),
            `${side} (${badReturnReason}): refused_reasons names P1:UNDECIDED_PRESSES_RETURN (${JSON.stringify(applied.refused_reasons)})`,
          );
        }
        assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, f.breakGrade, `${side}: prior break stays; no grade written by code`);
        const afterOutcome = deriveSeatOutcome(applied.ledger);
        assert.equal(afterOutcome.result_word, side === 'DEFENDER' ? 'CHALLENGER WINS' : 'DEFENDER WINS');
      }
    }
  });
});

test('DP-3 (Rule 4 RIGHT NOT RE-ASKED, both sides): ACCEPT with OPEN: ground, ACCEPT to STANDS, pre-existing UNDERDETERMINED, and MISSES-answered collision are NOT asked again', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      // 3A. ACCEPT -> UNDERDETERMINED with OPEN: ground -> NOT asked again
      {
        const f = makeFixture(side, { v1JudgeGrade: 'MEETS', targetKeystone: true });
        const stages: string[] = [];
        const t: any = {
          llm: {
            async call(req: any) {
              stages.push(req.stage);
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'OPEN: Matthew 1:23 timing step conflicts with the laid answer rows.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            },
          },
        };
        const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
        assert.deepEqual(stages, ['WAVE_BJ_RECONSIDERATION'], `${side} 3A: already has OPEN: -> NOT asked again`);
        const applied = applyReconsiderationAndOversight(
          f.solSeat.verdict_ledger,
          'sol',
          f.ref as any,
          res.repliesBySeat.sol,
          [],
          undefined,
          { rounds: f.rounds, checklist: f.checklist } as any,
          { oversightFindingsToJudgeOnly: true },
        );
        assert.equal(applied.refused, 0);
        assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED');
      }

      // 3B. ACCEPT -> STANDS (no OPEN:) -> NOT touched
      {
        const f = makeFixture(side, { v1JudgeGrade: 'MEETS', enforcerP1Grade: 'STANDS', targetKeystone: true });
        const stages: string[] = [];
        const t: any = {
          llm: {
            async call(req: any) {
              stages.push(req.stage);
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'STANDS',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'The link agrees with the meaning of Matthew 1:23.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            },
          },
        };
        const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
        assert.deepEqual(stages, ['WAVE_BJ_RECONSIDERATION'], `${side} 3B: ACCEPT->STANDS -> NOT touched`);
        const applied = applyReconsiderationAndOversight(
          f.solSeat.verdict_ledger,
          'sol',
          f.ref as any,
          res.repliesBySeat.sol,
          [],
          undefined,
          { rounds: f.rounds, checklist: f.checklist } as any,
          { oversightFindingsToJudgeOnly: true },
        );
        assert.equal(applied.refused, 0);
        assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'STANDS');
      }

      // 3C. Pre-existing UNDERDETERMINED collision -> NOT re-asked (pressStandsAsCast)
      {
        const f = makeFixture(side, { v1JudgeGrade: 'MEETS', p1JudgeGrade: 'UNDERDETERMINED', enforcerP1Grade: 'STANDS' });
        const stages: string[] = [];
        const t: any = {
          llm: {
            async call(req: any) {
              stages.push(req.stage);
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'P1',
                      action: 'HOLD',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'Keeping prior undecided grade.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            },
          },
        };
        await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
        assert.deepEqual(stages, ['WAVE_BJ_RECONSIDERATION'], `${side} 3C: HOLD on pre-existing UNDERDETERMINED -> NOT asked`);
      }

      // 3D. Pressed verse remains MISSES (not MEETS) -> NOT asked (findUndecidedPressesJudgeDefects does not fire)
      {
        const f = makeFixture(side, { v1JudgeGrade: 'MISSES', targetKeystone: false });
        // Remove V1 from ref so V1 stays MISSES
        f.cp.central_enforcer_ref.items = f.cp.central_enforcer_ref.items.filter((i: any) => i.id !== 'V1');
        f.ref.items = f.ref.items.filter((i: any) => i.id !== 'V1');
        const stages: string[] = [];
        const t: any = {
          llm: {
            async call(req: any) {
              stages.push(req.stage);
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'Answer missed press, no rows exclude link.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            },
          },
        };
        const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
        assert.deepEqual(stages, ['WAVE_BJ_RECONSIDERATION'], `${side} 3D: V1 stays MISSES -> NOT asked`);
        const applied = applyReconsiderationAndOversight(
          f.solSeat.verdict_ledger,
          'sol',
          f.ref as any,
          res.repliesBySeat.sol,
          [],
          undefined,
          { rounds: f.rounds, checklist: f.checklist } as any,
          { oversightFindingsToJudgeOnly: true },
        );
        assert.equal(applied.refused, 0);
        assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED');
      }
    }
  });
});

test('DP-4 (Rules 1 & 6): combined notShown (V1) + missing OPEN: (P1) share ONE return call (no second return); switch OFF stays 100% invariant', async () => {
  // 4A. Combined single return on BOTH sides
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      const f = makeFixture(side, { v1JudgeGrade: 'MISSES', targetKeystone: true });
      const stages: string[] = [];
      let returnPrompt = '';
      const t: any = {
        llm: {
          async call(req: any) {
            stages.push(req.stage);
            if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'V1',
                      action: 'ACCEPT',
                      new_grade: 'MEETS',
                      // Intentionally bad shown on V1 (missing MEANS quote) -> triggers notShown()
                      shown: [{ means: 'wrong means', part: 'none', words: `[${f.pfx}3] "${ANS_MATT123}"` }],
                      reason: `[${f.pfx}3] "${ANS_MATT123}" meets the press.`,
                    },
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      // Intentionally lacks OPEN: -> triggers undecidedOpenFaults()
                      reason: 'Disputed timing unresolved.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            returnPrompt = req.messages?.[req.messages.length - 1]?.content || '';
            return {
              text: JSON.stringify({
                links: [],
                answer_checks: [
                  {
                    id: 'V1',
                    grade: 'MEETS',
                    statement: `For MEANS "${MEANS_MATT123}", [${f.pfx}3] "${ANS_MATT123}" answers "is a virgin".`,
                  },
                ],
                collisions: [
                  {
                    id: 'P1',
                    grade: 'UNDERDETERMINED',
                    layers: GOOD_LAYERS_MATT123,
                    reason: 'OPEN: Matthew 1:23 timing step conflicts with the laid answer rows.',
                  },
                ],
              }),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };

      const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
      assert.deepEqual(stages, ['WAVE_BJ_RECONSIDERATION', 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK'], `${side}: BOTH V1 and P1 asked in ONE return`);
      assert.ok(returnPrompt.includes('V1') && returnPrompt.includes(formatText10CaseA('P1', 'Matthew 1:23')));
      const sbLog = res.logs.find(l => l.rule === 'E-RECON-SHOWN-SENDBACK');
      assert.equal(sbLog?.cure_status, 'FILLED', `${side}: combined return filled both V1 and P1`);

      const applied = applyReconsiderationAndOversight(
        f.solSeat.verdict_ledger,
        'sol',
        f.ref as any,
        res.repliesBySeat.sol,
        [],
        undefined,
        { rounds: f.rounds, checklist: f.checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      assert.equal(applied.refused, 0);
      assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MEETS');
      assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED');
    }
  });

  // 4B. Switch OFF invariance
  await withEnv({ ...LIVE_ENV, [UNDECIDED_PRESSES_SWITCH]: 'false' }, async () => {
    const f = makeFixture('DEFENDER', { v1JudgeGrade: 'MEETS', targetKeystone: true });
    const stages: string[] = [];
    const t: any = {
      llm: {
        async call(req: any) {
          stages.push(req.stage);
          return {
            text: JSON.stringify({
              replies: [
                {
                  item_id: 'P1',
                  action: 'ACCEPT',
                  new_grade: 'UNDERDETERMINED',
                  layers: GOOD_LAYERS_MATT123,
                  reason: 'Leaves timing open without prefix.',
                },
              ],
            }),
            usage: {},
            elapsed_ms: 1,
            finish_reason: 'stop',
          };
        },
      },
    };
    const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
    assert.deepEqual(stages, ['WAVE_BJ_RECONSIDERATION'], 'Switch OFF: 0 extra returns');
    const applied = applyReconsiderationAndOversight(
      f.solSeat.verdict_ledger,
      'sol',
      f.ref as any,
      res.repliesBySeat.sol,
      [],
      undefined,
      { rounds: f.rounds, checklist: f.checklist } as any,
      { oversightFindingsToJudgeOnly: true },
    );
    assert.equal(applied.refused, 0);
    assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED');
  });
});

test('DP-5 (Rule 11 Fix 1: single send-back when ACCEPT -> UNDERDETERMINED lacks BOTH links and OPEN:, Defender & Challenger keystones)', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as LedgerSide[]) {
      const f = makeFixture(side, { v1JudgeGrade: 'MEETS', targetKeystone: true });
      const stages: string[] = [];
      let returnPrompt = '';
      const layersNoLinks = {
        l1: GOOD_LAYERS_MATT123.l1,
        l2: GOOD_LAYERS_MATT123.l2,
        l3: GOOD_LAYERS_MATT123.l3,
        l4: GOOD_LAYERS_MATT123.l4,
      };
      const t: any = {
        llm: {
          async call(req: any) {
            stages.push(req.stage);
            if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: layersNoLinks,
                      reason: 'Both readings remain possible without OPEN prefix.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            returnPrompt = req.messages?.[req.messages.length - 1]?.content || '';
            return {
              text: JSON.stringify({
                links: [],
                answer_checks: [],
                collisions: [
                  {
                    id: 'P1',
                    grade: 'UNDERDETERMINED',
                    layers: GOOD_LAYERS_MATT123,
                    reason: 'OPEN: Matthew 1:23 timing remains open across laid rows.',
                  },
                ],
              }),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };

      const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
      assert.deepEqual(
        stages,
        ['WAVE_BJ_RECONSIDERATION', 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK'],
        `${side}: MUST fire ONE send-back only (ZERO WAVE_BJ_RECONSIDERATION_LINKS_SENDBACK)`,
      );
      assert.ok(returnPrompt.includes(formatText10CaseA('P1', 'Matthew 1:23')));
      assert.equal(res.logs.filter(l => l.rule === 'E-RECON-LINKS-SENDBACK').length, 0);
      const sbLog = res.logs.find(l => l.rule === 'E-RECON-UNDECIDED-SENDBACK');
      assert.equal(sbLog?.cure_status, 'FILLED');

      const applied = applyReconsiderationAndOversight(
        f.solSeat.verdict_ledger,
        'sol',
        f.ref as any,
        res.repliesBySeat.sol,
        [],
        undefined,
        { rounds: f.rounds, checklist: f.checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      assert.equal(applied.refused, 0);
      assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED');
    }
  });
});

test('DP-6 (Rule 11 Fix 2: dualAlarm 0-vs-0 judge sheet logs E-RECON-UNDECIDED-SENDBACK, not E-ALARM-OWN-GRADE-SENDBACK)', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as LedgerSide[]) {
      const f = makeFixture(side, { v1JudgeGrade: 'MEETS', p1JudgeGrade: 'STANDS', targetKeystone: true });
      const stages: string[] = [];
      const t: any = {
        llm: {
          async call(req: any) {
            stages.push(req.stage);
            if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'Both readings stand without OPEN prefix.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            return {
              text: JSON.stringify({
                links: [],
                answer_checks: [],
                collisions: [
                  {
                    id: 'P1',
                    grade: 'UNDERDETERMINED',
                    layers: GOOD_LAYERS_MATT123,
                    reason: 'OPEN: Matthew 1:23 timing remains open on both sides.',
                  },
                ],
              }),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };

      const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
      assert.deepEqual(stages, ['WAVE_BJ_RECONSIDERATION', 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK']);
      const sbLog = res.logs.find(l => l.kind === 'sendback' && l.item === 'P1');
      assert.equal(sbLog?.rule, 'E-RECON-UNDECIDED-SENDBACK', `${side}: 0-vs-0 sheet with only undecidedOpenFaults stamps E-RECON-UNDECIDED-SENDBACK`);
      assert.equal(sbLog?.cure_status, 'FILLED');
    }
  });
});

test('DP-7 (Rule 11 Fix 3: Text 10 "or another" returning grounded STANDS enters cleanly on both keystones; ungrounded STANDS logs NOT_ENTERED and is refused)', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as LedgerSide[]) {
      // 7A. Grounded STANDS on Text 10 return -> FILLED, accepted, flips KEYSTONE BROKEN -> SELF-SUPPORTED
      const fGood = makeFixture(side, { v1JudgeGrade: 'MEETS', targetKeystone: true });
      const tGood: any = {
        llm: {
          async call(req: any) {
            if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'Leaving open without OPEN prefix.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            return {
              text: JSON.stringify({
                links: [],
                answer_checks: [],
                collisions: [
                  {
                    id: 'P1',
                    grade: 'STANDS',
                    layers: GOOD_LAYERS_MATT123,
                    reason: 'By Commitment 7 the answered link stands on Matthew 1:23.',
                  },
                ],
              }),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };
      const resGood = await runWaveBjReconPhaseForOutcomes(fGood.cp, [fGood.solSeat, fGood.peerSeat], tGood, Date.now() + 600_000);
      const logGood = resGood.logs.find(l => l.rule === 'E-RECON-UNDECIDED-SENDBACK');
      assert.equal(logGood?.cure_status, 'FILLED', `${side}: grounded STANDS on Text 10 logs FILLED`);
      const appliedGood = applyReconsiderationAndOversight(
        fGood.solSeat.verdict_ledger,
        'sol',
        fGood.ref as any,
        resGood.repliesBySeat.sol,
        [],
        undefined,
        { rounds: fGood.rounds, checklist: fGood.checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      assert.equal(appliedGood.refused, 0, `${side}: grounded STANDS must NOT be refused as GRADE_MISMATCH`);
      assert.equal(appliedGood.ledger.collisions.find(c => c.id === 'P1')?.grade, 'STANDS');
      const outGood = deriveSeatOutcome(appliedGood.ledger, { checklist: fGood.checklist });
      if (side === 'DEFENDER') {
        assert.equal(outGood.defense_standing, 'SELF-SUPPORTED');
        assert.equal(outGood.result_word, 'DEFENDER WINS');
      } else {
        assert.equal(outGood.challenge_standing, 'SELF-SUPPORTED');
      }

      // 7B. Ungrounded STANDS (missing layers) on Text 10 return -> NOT_ENTERED and refused (prior break stands)
      const fBad = makeFixture(side, { v1JudgeGrade: 'MEETS', targetKeystone: true });
      const tBad: any = {
        llm: {
          async call(req: any) {
            if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'Leaving open without OPEN prefix.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            return {
              text: JSON.stringify({
                links: [],
                answer_checks: [],
                collisions: [
                  {
                    id: 'P1',
                    grade: 'STANDS',
                    reason: 'Link stands without layers.',
                  },
                ],
              }),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };
      const resBad = await runWaveBjReconPhaseForOutcomes(fBad.cp, [fBad.solSeat, fBad.peerSeat], tBad, Date.now() + 600_000);
      const logBad = resBad.logs.find(l => l.rule === 'E-RECON-UNDECIDED-SENDBACK');
      assert.equal(logBad?.cure_status, 'NOT_ENTERED', `${side}: ungrounded STANDS logs NOT_ENTERED`);
      const appliedBad = applyReconsiderationAndOversight(
        fBad.solSeat.verdict_ledger,
        'sol',
        fBad.ref as any,
        resBad.repliesBySeat.sol,
        [],
        undefined,
        { rounds: fBad.rounds, checklist: fBad.checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      assert.equal(appliedBad.refused, 1);
      assert.equal(
        appliedBad.ledger.collisions.find(c => c.id === 'P1')?.grade,
        side === 'DEFENDER' ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN',
      );
    }
  });
});

test('DP-8 (Rule 11 Fix 4: paired V1 MISSES->MEETS + P1 *_LINK_BROKEN->UNDERDETERMINED still missing OPEN: refuses BOTH and keeps keystone broken on Defender & Challenger)', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as LedgerSide[]) {
      const f = makeFixture(side, { v1JudgeGrade: 'MISSES', targetKeystone: true });
      const stages: string[] = [];
      const t: any = {
        llm: {
          async call(req: any) {
            stages.push(req.stage);
            if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'V1',
                      action: 'ACCEPT',
                      new_grade: 'MEETS',
                      shown: [
                        {
                          means: MEANS_MATT123,
                          part: 'is a virgin',
                          words: `[${f.pfx}3] "${ANS_MATT123}"`,
                          verse: 'Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."',
                        },
                      ],
                      statement: `[${f.pfx}3] "${ANS_MATT123}" answers "is a virgin".`,
                    },
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: GOOD_LAYERS_MATT123,
                      reason: 'Disputed timing unresolved without OPEN prefix.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            return {
              text: JSON.stringify({
                links: [],
                answer_checks: [],
                collisions: [
                  {
                    id: 'P1',
                    grade: 'UNDERDETERMINED',
                    layers: GOOD_LAYERS_MATT123,
                    reason: 'Still unresolved without OPEN prefix.',
                  },
                ],
              }),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };

      const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
      assert.deepEqual(stages, ['WAVE_BJ_RECONSIDERATION', 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK']);
      const sbLog = res.logs.find(l => l.rule === 'E-RECON-UNDECIDED-SENDBACK');
      assert.equal(sbLog?.cure_status, 'NOT_ENTERED', `${side}: uncured paired return logs NOT_ENTERED`);

      const applied = applyReconsiderationAndOversight(
        f.solSeat.verdict_ledger,
        'sol',
        f.ref as any,
        res.repliesBySeat.sol,
        [],
        undefined,
        { rounds: f.rounds, checklist: f.checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      assert.equal(applied.applied, 0, `${side}: neither uncured P1 nor contradicted V1 may enter`);
      assert.equal(applied.refused, 2, `${side}: both V1 and P1 must be refused`);
      assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MISSES');
      assert.equal(
        applied.ledger.collisions.find(c => c.id === 'P1')?.grade,
        side === 'DEFENDER' ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN',
      );
      const out = deriveSeatOutcome(applied.ledger, { checklist: f.checklist });
      if (side === 'DEFENDER') {
        assert.equal(out.defense_standing, 'KEYSTONE BROKEN');
        assert.equal(out.result_word, 'CHALLENGER WINS');
      } else {
        assert.equal(out.challenge_standing, 'KEYSTONE BROKEN');
        assert.equal(out.result_word, 'DEFENDER WINS');
      }
    }
  });
});

test('DP-9 (Rule 11 Fix 4 regression guard: baseline UNDERDETERMINED pressStandsAsCast still lets paired V1 MISSES->MEETS enter)', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as LedgerSide[]) {
      const f = makeFixture(side, {
        v1JudgeGrade: 'MISSES',
        p1JudgeGrade: 'UNDERDETERMINED',
        enforcerP1Grade: 'UNDERDETERMINED',
        targetKeystone: true,
      });
      // Pre-recon P1 already stands as UNDERDETERMINED without OPEN: (cast before recon)
      f.solSeat.verdict_ledger.collisions[0].reason = 'Cast undecided before recon without OPEN prefix.';
      const applied = applyReconsiderationAndOversight(
        f.solSeat.verdict_ledger,
        'sol',
        f.ref as any,
        [
          {
            item_id: 'V1',
            action: 'ACCEPT',
            new_grade: 'MEETS',
            layers: GOOD_LAYERS_MATT123,
            reason: `[${f.pfx}3] "${ANS_MATT123}" meets.`,
          },
        ],
        [],
        undefined,
        { rounds: f.rounds, checklist: f.checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      assert.equal(applied.refused, 0, `${side}: pressStandsAsCast against pre-recon ledger must allow V1 -> MEETS`);
      assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MEETS');
      assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED');
    }
  });
});

test('DP-10 (Rule 11 v3 Fix 1: shared V1 across P1 keystone and broken P2 non-keystone prunes uncommittable V1 so P1 -> UNDERDETERMINED without OPEN: commits and preserves winner on both sides)', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as LedgerSide[]) {
      const f = makeFixture(side, { v1JudgeGrade: 'MISSES', targetKeystone: true });
      const brokenGrade = side === 'DEFENDER' ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN';
      const nonKeyLink = side === 'DEFENDER' ? 'D1' : 'C1';
      // Add sibling collision P2 on non-keystone link sharing the exact same pressed verse as V1/P1,
      // and staying broken (not in recon replies), so V1 -> MEETS permanently fails P2:INTERNAL_CONTRADICTION.
      f.checklist.collisions.push({
        id: 'P2',
        def_link: side === 'DEFENDER' ? nonKeyLink : null,
        chal_link: side === 'DEFENDER' ? null : nonKeyLink,
        verse: 'Matthew 1:23',
        target_side: side,
      } as any);
      f.solSeat.verdict_ledger.collisions.push({
        id: 'P2',
        def_link: side === 'DEFENDER' ? nonKeyLink : null,
        chal_link: side === 'DEFENDER' ? null : nonKeyLink,
        verse: 'Matthew 1:23',
        grade: brokenGrade,
        pressed_verse: 'Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."',
        quoted_answer: ANS_MATT123,
        why_not_fit: `${nonKeyLink} fails to account for parthenos.`,
        reason: `${nonKeyLink} fails to account for parthenos.`,
        layers: GOOD_LAYERS_MATT123,
      });

      const applied = applyReconsiderationAndOversight(
        f.solSeat.verdict_ledger,
        'sol',
        f.ref as any,
        [
          {
            item_id: 'V1',
            action: 'ACCEPT',
            new_grade: 'MEETS',
            layers: GOOD_LAYERS_MATT123,
            reason: `[${f.pfx}3] "${ANS_MATT123}" meets.`,
          },
          {
            item_id: 'P1',
            action: 'ACCEPT',
            new_grade: 'UNDERDETERMINED',
            layers: GOOD_LAYERS_MATT123,
            reason: 'Unresolved without OPEN prefix; V1 stays MISSES due to P2.',
          },
        ],
        [],
        undefined,
        { rounds: f.rounds, checklist: f.checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );

      assert.equal(applied.applied, 1, `${side}: P1 must commit once uncommittable V1 is pruned`);
      assert.equal(applied.refused, 1, `${side}: only V1 may be refused`);
      assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MISSES');
      assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED');
      assert.equal(applied.ledger.collisions.find(c => c.id === 'P2')?.grade, brokenGrade);
      const out = deriveSeatOutcome(applied.ledger, { checklist: f.checklist });
      if (side === 'DEFENDER') {
        assert.equal(out.defense_standing, 'KEYSTONE HELD');
        assert.equal(out.result_word, 'DEFENDER WINS');
      } else {
        assert.equal(out.challenge_standing, 'ONE LINK FAILED');
        assert.equal(out.result_word, 'DEFENDER WINS');
      }
    }
  });
});

test('DP-11 (Rule 11 v3 Fix 2: return supplying OPEN: but STILL missing links under consequence switch stamps NOT_ENTERED and refuses P1 via MISSING_4L on both sides)', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as LedgerSide[]) {
      const f = makeFixture(side, { v1JudgeGrade: 'MEETS', targetKeystone: true });
      const stages: string[] = [];
      const noLinksLayers = {
        l1: GOOD_LAYERS_MATT123.l1,
        l2: GOOD_LAYERS_MATT123.l2,
        l3: GOOD_LAYERS_MATT123.l3,
        l4: GOOD_LAYERS_MATT123.l4,
      };
      const t: any = {
        llm: {
          async call(req: any) {
            stages.push(req.stage);
            if (req.stage === 'WAVE_BJ_RECONSIDERATION') {
              return {
                text: JSON.stringify({
                  replies: [
                    {
                      item_id: 'P1',
                      action: 'ACCEPT',
                      new_grade: 'UNDERDETERMINED',
                      layers: noLinksLayers,
                      reason: 'Unresolved timing without OPEN prefix and without links.',
                    },
                  ],
                }),
                usage: {},
                elapsed_ms: 1,
                finish_reason: 'stop',
              };
            }
            return {
              text: JSON.stringify({
                links: [],
                answer_checks: [],
                collisions: [
                  {
                    id: 'P1',
                    grade: 'UNDERDETERMINED',
                    layers: noLinksLayers,
                    reason: 'OPEN: Matthew 1:23 and Isaiah 7:14 leave both readings open, still missing links.',
                  },
                ],
              }),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };

      const res = await runWaveBjReconPhaseForOutcomes(f.cp, [f.solSeat, f.peerSeat], t, Date.now() + 600_000);
      assert.deepEqual(stages, ['WAVE_BJ_RECONSIDERATION', 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK']);
      const sbLog = res.logs.find(l => l.rule === 'E-RECON-UNDECIDED-SENDBACK');
      assert.ok(sbLog, `${side}: E-RECON-UNDECIDED-SENDBACK must be logged`);
      assert.equal(sbLog.cure_status, 'NOT_ENTERED', `${side}: missing links on return must log NOT_ENTERED, never FILLED`);

      const applied = applyReconsiderationAndOversight(
        f.solSeat.verdict_ledger,
        'sol',
        f.ref as any,
        res.repliesBySeat.sol,
        [],
        undefined,
        { rounds: f.rounds, checklist: f.checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      assert.equal(applied.refused, 1, `${side}: P1 missing links must be refused`);
      assert.ok(applied.refused_reasons.some(r => r.includes('P1:MISSING_4L')), `${side}: expected P1:MISSING_4L`);
      assert.equal(
        applied.ledger.collisions.find(c => c.id === 'P1')?.grade,
        side === 'DEFENDER' ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN',
      );
    }
  });
});

test('DP-12 (Rule 11 v4 DEF-R9-V3-1: multi-verse keystone P1 {V1,V2} with sibling broken P2 {V1} commits BOTH P1->UNDERDETERMINED and unpruned V2->MEETS, while keeping V2 refused if paired with uncured P3 {V2}, on both sides)', async () => {
  await withEnv(LIVE_ENV, async () => {
    for (const side of ['DEFENDER', 'CHALLENGER'] as LedgerSide[]) {
      const brokenGrade = side === 'DEFENDER' ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN';
      const nonKeyLink = side === 'DEFENDER' ? 'D1' : 'C1';
      const keyLink = side === 'DEFENDER' ? 'D5' : 'CK';

      const buildMultiVerseFixture = (withUncuredP3: boolean) => {
        const f = makeFixture(side, { v1JudgeGrade: 'MISSES', targetKeystone: true });
        // Make P1 press TWO verses: Matthew 1:23 (V1) and Luke 1:35 (V2)
        f.checklist.collisions[0].verse = 'Matthew 1:23; Luke 1:35';
        (f.checklist.collisions[0] as any).verses = ['Matthew 1:23', 'Luke 1:35'];
        f.solSeat.verdict_ledger.collisions[0].verse = 'Matthew 1:23; Luke 1:35';
        (f.solSeat.verdict_ledger.collisions[0] as any).verses = ['Matthew 1:23', 'Luke 1:35'];
        f.solSeat.verdict_ledger.collisions[0].pressed_verse =
          'Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."';
        f.solSeat.verdict_ledger.collisions[0].quoted_answer = ANS_LUKE135;
        f.solSeat.verdict_ledger.collisions[0].layers = GOOD_LAYERS_LUKE135;

        // Add V2 (Luke 1:35) initially MISSES, Enforcer ref = MEETS
        f.checklist.pressed_verses.push({
          id: 'V2',
          side,
          verse: 'Luke 1:35',
          means: MEANS_LUKE135,
          target_link: keyLink,
        } as any);
        f.solSeat.verdict_ledger.answer_checks.push({
          id: 'V2',
          side,
          verse: 'Luke 1:35',
          grade: 'MISSES',
          quoted_answer: ANS_LUKE135,
          layers: GOOD_LAYERS_LUKE135,
        });
        f.ref.items.push({
          id: 'V2',
          kind: 'answer_check',
          grade: 'MEETS',
          layers: { statement: `[${f.pfx}3] "${ANS_LUKE135}" meets the press.` },
          reason: `[${f.pfx}3] "${ANS_LUKE135}" meets the press.`,
        });

        // Sibling non-keystone P2 on Matthew 1:23 (V1), permanently broken (not in recon replies)
        f.checklist.collisions.push({
          id: 'P2',
          def_link: side === 'DEFENDER' ? nonKeyLink : null,
          chal_link: side === 'DEFENDER' ? null : nonKeyLink,
          verse: 'Matthew 1:23',
          target_side: side,
        } as any);
        f.solSeat.verdict_ledger.collisions.push({
          id: 'P2',
          def_link: side === 'DEFENDER' ? nonKeyLink : null,
          chal_link: side === 'DEFENDER' ? null : nonKeyLink,
          verse: 'Matthew 1:23',
          grade: brokenGrade,
          pressed_verse:
            'Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us."',
          quoted_answer: ANS_MATT123,
          why_not_fit: `${nonKeyLink} fails to account for parthenos.`,
          reason: `${nonKeyLink} fails to account for parthenos.`,
          layers: GOOD_LAYERS_MATT123,
        });

        if (withUncuredP3) {
          // Uncured P3 pressing ONLY Luke 1:35 (V2), in recon replies as UNDERDETERMINED without OPEN:
          f.checklist.collisions.push({
            id: 'P3',
            def_link: side === 'DEFENDER' ? nonKeyLink : null,
            chal_link: side === 'DEFENDER' ? null : nonKeyLink,
            verse: 'Luke 1:35',
            target_side: side,
          } as any);
          f.solSeat.verdict_ledger.collisions.push({
            id: 'P3',
            def_link: side === 'DEFENDER' ? nonKeyLink : null,
            chal_link: side === 'DEFENDER' ? null : nonKeyLink,
            verse: 'Luke 1:35',
            grade: brokenGrade,
            pressed_verse:
              'Luke 1:35 "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."',
            quoted_answer: ANS_LUKE135,
            why_not_fit: `${nonKeyLink} fails to account for overshadowing.`,
            reason: `${nonKeyLink} fails to account for overshadowing.`,
            layers: GOOD_LAYERS_LUKE135,
          });
          f.ref.items.push({
            id: 'P3',
            kind: 'collision',
            grade: 'UNDERDETERMINED',
            layers: GOOD_LAYERS_LUKE135,
            reason: 'OPEN: Luke 1:35 remains unresolved.',
          });
        }
        return f;
      };

      // 12A. Core DEF-R9-V3-1 fix: V1 pruned by P2 -> P1 commits UNDERDETERMINED AND unpruned V2 commits MEETS!
      {
        const f = buildMultiVerseFixture(false);
        const applied = applyReconsiderationAndOversight(
          f.solSeat.verdict_ledger,
          'sol',
          f.ref as any,
          [
            {
              item_id: 'V1',
              action: 'ACCEPT',
              new_grade: 'MEETS',
              layers: GOOD_LAYERS_MATT123,
              reason: `[${f.pfx}3] "${ANS_MATT123}" meets.`,
            },
            {
              item_id: 'V2',
              action: 'ACCEPT',
              new_grade: 'MEETS',
              layers: GOOD_LAYERS_LUKE135,
              reason: `[${f.pfx}3] "${ANS_LUKE135}" meets.`,
            },
            {
              item_id: 'P1',
              action: 'ACCEPT',
              new_grade: 'UNDERDETERMINED',
              layers: GOOD_LAYERS_LUKE135,
              reason: 'Unresolved without OPEN prefix; V1 stays MISSES due to P2 while V2 meets.',
            },
          ],
          [],
          undefined,
          { rounds: f.rounds, checklist: f.checklist } as any,
          { oversightFindingsToJudgeOnly: true },
        );

        assert.equal(applied.applied, 2, `${side} 12A: BOTH P1 and unpruned V2 must commit (got reasons=${JSON.stringify(applied.refused_reasons)})`);
        assert.equal(applied.refused, 1, `${side} 12A: only pruned V1 may be refused`);
        assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MISSES');
        assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V2')?.grade, 'MEETS');
        assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED');
        assert.equal(applied.ledger.collisions.find(c => c.id === 'P2')?.grade, brokenGrade);
        assert.ok(
          applied.refused_reasons.every(r => r.startsWith('V1:')),
          `${side} 12A: no stale V2 refusal allowed (${JSON.stringify(applied.refused_reasons)})`,
        );
        const out = deriveSeatOutcome(applied.ledger, { checklist: f.checklist });
        if (side === 'DEFENDER') {
          assert.equal(out.defense_standing, 'KEYSTONE HELD');
          assert.equal(out.result_word, 'DEFENDER WINS');
        } else {
          assert.equal(out.challenge_standing, 'ONE LINK FAILED');
          assert.equal(out.result_word, 'DEFENDER WINS');
        }
      }

      // 12B. Safety guard: if V2 is ALSO paired with uncured P3 -> UNDERDETERMINED (no OPEN:, pressing ONLY V2),
      // P1 still commits, while P3 AND V2 stay refused (zero leak).
      {
        const f = buildMultiVerseFixture(true);
        const applied = applyReconsiderationAndOversight(
          f.solSeat.verdict_ledger,
          'sol',
          f.ref as any,
          [
            {
              item_id: 'V1',
              action: 'ACCEPT',
              new_grade: 'MEETS',
              layers: GOOD_LAYERS_MATT123,
              reason: `[${f.pfx}3] "${ANS_MATT123}" meets.`,
            },
            {
              item_id: 'V2',
              action: 'ACCEPT',
              new_grade: 'MEETS',
              layers: GOOD_LAYERS_LUKE135,
              reason: `[${f.pfx}3] "${ANS_LUKE135}" meets.`,
            },
            {
              item_id: 'P1',
              action: 'ACCEPT',
              new_grade: 'UNDERDETERMINED',
              layers: GOOD_LAYERS_LUKE135,
              reason: 'Unresolved without OPEN prefix; V1 stays MISSES due to P2.',
            },
            {
              item_id: 'P3',
              action: 'ACCEPT',
              new_grade: 'UNDERDETERMINED',
              layers: GOOD_LAYERS_LUKE135,
              reason: 'Unresolved without OPEN prefix on single-verse V2.',
            },
          ],
          [],
          undefined,
          { rounds: f.rounds, checklist: f.checklist } as any,
          { oversightFindingsToJudgeOnly: true },
        );

        assert.equal(applied.applied, 1, `${side} 12B: only P1 may commit; P3 and V2 stay refused`);
        assert.equal(applied.refused, 3, `${side} 12B: V1, V2, and P3 must be refused`);
        assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V1')?.grade, 'MISSES');
        assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V2')?.grade, 'MISSES');
        assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')?.grade, 'UNDERDETERMINED');
        assert.equal(applied.ledger.collisions.find(c => c.id === 'P2')?.grade, brokenGrade);
        assert.equal(applied.ledger.collisions.find(c => c.id === 'P3')?.grade, brokenGrade);
      }
    }
  });
});
