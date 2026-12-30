/**
 * Shrunken Repair 3 (Wall 21516 B): single marks beside double marks and the named part
 * of MEANS in the judge's own words (`core/recon_shown.ts`), one setting per seat.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  answerBlocks,
  CHALLENGER_RECON_SHOWN_PART_SWITCH,
  DEFENDER_RECON_SHOWN_PART_SWITCH,
  partNamed,
  reconPrints,
  reconShownFaults,
  reconShownPartOnFor,
} from '../core/recon_shown.ts';
import { pressesOnChallengerLinks } from '../core/missed_press_challenger.ts';
import { pressesOnDefenderLinks } from '../core/missed_press_defender.ts';
import { applyReconsiderationAndOversight, deriveSeatOutcome } from '../core/verdict_ledger.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';

async function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T | Promise<T>): Promise<T> {
  const prev = new Map<string, string | undefined>();
  for (const [k, v] of Object.entries(vars)) {
    prev.set(k, process.env[k]);
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return await fn();
  } finally {
    for (const [k, v] of prev.entries()) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const MEANS_V1 = 'The child of Joseph is brought by the Holy Ghost upon the mother, bringing the conception.';
const MEANS_V2 = 'The child of Joseph was born only after Joseph abstained from marital union.';
const MEANS_V3 = 'The child of Joseph followed when Joseph took Mary his wife into one household.';

const ANS_V1 = 'The "for" grounds the command: the Holy Ghost acts in covenant anointing without replacing Joseph.';
const ANS_V1_SINGLE = "The 'for' grounds the command: the Holy Ghost acts in covenant anointing without replacing Joseph.";
const ANS_V1_CURLY = 'The \u2018for\u2019 grounds the command: the Holy Ghost acts in covenant anointing without replacing Joseph.';

const KEYSTONE_CIRC = 'The angel addressed him as "son of David" and called Mary "thy wife" directly.';
const KEYSTONE_CIRC_SINGLE = "The angel addressed him as 'son of David' and called Mary 'thy wife' directly.";
const KEYSTONE_CIRC_CURLY = 'The angel addressed him as \u2018son of David\u2019 and called Mary \u2018thy wife\u2019 directly.';

const SIDES = [
  ['DEFENDER', 'CR', 'DR', 'D5', DEFENDER_RECON_SHOWN_PART_SWITCH, CHALLENGER_RECON_SHOWN_PART_SWITCH],
  ['CHALLENGER', 'DR', 'CR', 'C5', CHALLENGER_RECON_SHOWN_PART_SWITCH, DEFENDER_RECON_SHOWN_PART_SWITCH],
] as const;

function makeRounds(p: string, q: string): Record<string, string> {
  return {
    CR1: 'x',
    DR1: 'x',
    CR2: 'x',
    DR2: 'x',
    CR3: 'x',
    DR3: 'x',
    CR4: 'x',
    DR4: 'x',
    [`${p}1`]: `## KEYSTONE\n\n[L1] Matthew 1:20: "Joseph, thou son of David"\n[L4] ${KEYSTONE_CIRC}`,
    [`${p}2`]: [
      '## Answers',
      '',
      '### Answer to Luke 1:35',
      `[L1] Luke 1:35: "The Holy Ghost shall come upon thee"`,
      `[L4] ${ANS_V1}`,
      '',
      '### Answer to Matthew 1:25',
      `[L4] Abstinence runs from taking to birth.`,
      '',
      '### Answer to Matthew 1:24',
      `[L4] Taking into one household follows the dream.`,
    ].join('\n'),
    [`${p}3`]: [
      '## LINK 5 (KEYSTONE): SUPPORTED',
      `[L1] Matthew 1:20: "Joseph, thou son of David, fear not to take unto thee Mary thy wife"`,
      `[L3] Romans 1:3: "made of the seed of David according to the flesh"`,
      `[L4] ${KEYSTONE_CIRC}`,
    ].join('\n'),
    [`${q}3`]: '## LINK 1: SUPPORTED\n[L1] Luke 1:35\n[L4] Other side text.',
  };
}

function makeChecklist(side: 'DEFENDER' | 'CHALLENGER', keystoneId: 'D5' | 'C5', includeIdenticalV4 = false): any {
  const other = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  const pressed_verses = [
    { id: 'V1', side, verse: 'Luke 1:35', means: MEANS_V1, target_link: keystoneId },
    { id: 'V2', side, verse: 'Matthew 1:25', means: MEANS_V2, target_link: keystoneId },
    { id: 'V3', side: other, verse: 'Matthew 1:24', means: MEANS_V3, target_link: other === 'DEFENDER' ? 'D1' : 'C1' },
    ...(includeIdenticalV4 ? [{ id: 'V4', side, verse: 'Luke 1:35', means: MEANS_V1, target_link: keystoneId }] : []),
  ];
  return {
    defender_links: [
      { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Davidic line stands.', is_keystone: false },
      { id: 'D5', side: 'DEFENDER', num: 5, claim: 'Joseph is the biological father.', is_keystone: true },
    ],
    challenger_links: [
      { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Text excludes no man.', is_keystone: false },
      { id: 'C5', side: 'CHALLENGER', num: 5, claim: 'No biological father was involved.', is_keystone: true },
    ],
    pressed_verses,
    collisions: [
      {
        id: 'P1',
        target_side: side,
        def_link: 'D5',
        chal_link: 'C5',
        premise: 1,
        verse: 'Luke 1:35',
        verses: ['Luke 1:35'],
      },
    ],
  };
}

const LAYERS = {
  l1: 'Luke 1:35 "The Holy Ghost shall come upon thee"',
  l2: 'eperchomai, G1904, "to come upon"',
  l3: 'Acts 1:8 "after that the Holy Ghost is come upon you"',
  l4: 'The answer addresses the anointing without denying Joseph.',
  links: { l1: 'Verse states the verb.', l2: 'Lexicon defines the verb.', l3: 'Cross-reference matches the verb.' },
};

test('R3P-1: OFF parity and strict per-seat switch isolation (DEFENDER vs CHALLENGER)', async () => {
  const roundsDef = makeRounds('CR', 'DR');
  const roundsChal = makeRounds('DR', 'CR');
  const clDef = makeChecklist('DEFENDER', 'D5');
  const clChal = makeChecklist('CHALLENGER', 'C5');

  const runCheck = (env: Record<string, string>) =>
    withEnv({ RECON_ANSWERS_SHOWN_ENABLED: 'true', ...env }, () => {
      const pDef = reconPrints(roundsDef, clDef, [{ kind: 'answer_check', item_id: 'V1', judge_grade: 'MISSES', enforcer_grade: 'MEETS' }])[0];
      const pChal = reconPrints(roundsChal, clChal, [{ kind: 'answer_check', item_id: 'V1', judge_grade: 'MISSES', enforcer_grade: 'MEETS' }])[0];
      const sDef = [{ means: `"${MEANS_V1}"`, part: 'divine agency in conception', words: `[CR2] "${ANS_V1_SINGLE}"` }];
      const sChal = [{ means: `"${MEANS_V1}"`, part: 'divine agency in conception', words: `[DR2] "${ANS_V1_SINGLE}"` }];
      return {
        defOn: reconShownPartOnFor('DEFENDER'),
        chalOn: reconShownPartOnFor('CHALLENGER'),
        defFaults: reconShownFaults(pDef, 'MEETS', sDef, roundsDef),
        chalFaults: reconShownFaults(pChal, 'MEETS', sChal, roundsChal),
      };
    });

  // Both OFF: both seats fail both Hunk 1 (single quotes) and Hunk 2 (own-words part) identically to live
  const bothOff = await runCheck({ [DEFENDER_RECON_SHOWN_PART_SWITCH]: 'false', [CHALLENGER_RECON_SHOWN_PART_SWITCH]: 'false' });
  assert.equal(bothOff.defOn, false);
  assert.equal(bothOff.chalOn, false);
  assert.equal(bothOff.defFaults.length, 2);
  assert.equal(bothOff.chalFaults.length, 2);

  // DEFENDER ON, CHALLENGER OFF: Defender passes; Challenger unchanged
  const defOnly = await runCheck({ [DEFENDER_RECON_SHOWN_PART_SWITCH]: 'true', [CHALLENGER_RECON_SHOWN_PART_SWITCH]: 'false' });
  assert.equal(defOnly.defOn, true);
  assert.equal(defOnly.chalOn, false);
  assert.deepEqual(defOnly.defFaults, []);
  assert.equal(defOnly.chalFaults.length, 2);

  // DEFENDER OFF, CHALLENGER ON: Challenger passes; Defender unchanged
  const chalOnly = await runCheck({ [DEFENDER_RECON_SHOWN_PART_SWITCH]: 'false', [CHALLENGER_RECON_SHOWN_PART_SWITCH]: 'true' });
  assert.equal(chalOnly.defOn, false);
  assert.equal(chalOnly.chalOn, true);
  assert.equal(chalOnly.defFaults.length, 2);
  assert.deepEqual(chalOnly.chalFaults, []);

  // Both ON: both pass
  const bothOn = await runCheck({ [DEFENDER_RECON_SHOWN_PART_SWITCH]: 'true', [CHALLENGER_RECON_SHOWN_PART_SWITCH]: 'true' });
  assert.deepEqual(bothOn.defFaults, []);
  assert.deepEqual(bothOn.chalFaults, []);
});

for (const [side, p, q, keystoneId, ownSwitch, otherSwitch] of SIDES) {
  test(`R3P-2 (${side}): Condition 2 wrong cases refused & right cases pass for BOTH MEETS and MISSES`, async () => {
    const rounds = makeRounds(p, q);
    const cl = makeChecklist(side, keystoneId);
    const clWithDup = makeChecklist(side, keystoneId, true);

    await withEnv(
      {
        RECON_ANSWERS_SHOWN_ENABLED: 'true',
        [ownSwitch]: 'true',
        [otherSwitch]: 'false',
      },
      () => {
        const print = reconPrints(rounds, cl, [{ kind: 'answer_check', item_id: 'V1', judge_grade: 'MISSES', enforcer_grade: 'MEETS' }])[0];
        const printWithDup = reconPrints(rounds, clWithDup, [{ kind: 'answer_check', item_id: 'V1', judge_grade: 'MISSES', enforcer_grade: 'MEETS' }])[0];
        assert.ok(print.other_means && print.other_means.includes(MEANS_V2) && print.other_means.includes(MEANS_V3));

        for (const grade of ['MEETS', 'MISSES'] as const) {
          const base = {
            means: `"${MEANS_V1}"`,
            words: `[${p}2] "${ANS_V1}"`,
            verse: grade === 'MISSES' ? 'Luke 1:35 "The Holy Ghost shall come upon thee"' : '',
          };
          const faultsFor = (part: string, targetPrint = print) =>
            reconShownFaults(targetPrint, grade, [{ ...base, part }], rounds);

          // Wrong case (a): blank
          for (const blank of ['', '   ', '\t\n']) {
            assert.ok(faultsFor(blank).includes('no part of the MEANS line is named'), `${side}/${grade} blank must fail`);
          }

          // Wrong case (b): stubs and placeholders
          for (const stub of [
            '<the part of it>',
            '<unmet portion>',
            'the first part of the MEANS line',
            'NONE',
            'n/a',
            'the cause',
            'know know',
            'the whole text',
          ]) {
            assert.ok(
              faultsFor(stub).includes('no part of the MEANS line is named'),
              `${side}/${grade} stub "${stub}" must fail`,
            );
          }

          // Wrong case (c): word that EVERY MEANS line holds (function, boilerplate, or universal content word)
          for (const universal of ['the', 'of', 'means', 'child', 'Joseph', 'the child of Joseph']) {
            assert.ok(
              faultsFor(universal).includes('no part of the MEANS line is named'),
              `${side}/${grade} universal MEANS word "${universal}" must fail`,
            );
          }

          // Wrong case (d): part of ANOTHER press's MEANS line (same-side V2 and cross-side V3, verbatim or prefixed/reordered)
          for (const otherPart of [
            'abstained from marital union',
            'born only after Joseph abstained',
            'the clause abstained from marital union',
            'marital union abstained',
            'took Mary his wife into one household',
            'into one household',
          ]) {
            assert.ok(
              faultsFor(otherPart).includes('no part of the MEANS line is named'),
              `${side}/${grade} other press MEANS part "${otherPart}" must fail`,
            );
          }

          // Right cases: verbatim own part, own-words paraphrase, 1-word 4-letter stem match, and identical V4 does not block V1
          for (const rightPart of [
            'bringing the conception',
            'divine agency in maternal conception',
            'The Judean connection.',
            'Its public evidentness.',
            'conceiving',
          ]) {
            assert.deepEqual(faultsFor(rightPart), [], `${side}/${grade} right part "${rightPart}" must pass`);
            assert.deepEqual(faultsFor(rightPart, printWithDup), [], `${side}/${grade} right part with identical V4 must pass`);
          }
        }
      },
    );

    // Direct unit check on partNamed helper
    assert.equal(partNamed('Joseph', [MEANS_V1], [MEANS_V2, MEANS_V3]), false);
    assert.equal(partNamed('abstained from marital union', [MEANS_V1], [MEANS_V2, MEANS_V3]), false);
    assert.equal(partNamed('bringing the conception', [MEANS_V1], [MEANS_V2, MEANS_V3]), true);
    assert.equal(partNamed('divine agency in conception', [MEANS_V1], [MEANS_V2, MEANS_V3]), true);
  });

  test(`R3P-3 (${side}): Hunk 1 single marks beside double marks on answer_check, Keystone link (${keystoneId}), collision, and answerBlocks`, async () => {
    const rounds = makeRounds(p, q);
    const cl = makeChecklist(side, keystoneId);

    // OFF: single marks fail on answer_check, Keystone link, and collision
    await withEnv(
      {
        RECON_ANSWERS_SHOWN_ENABLED: 'true',
        LIFT_NEEDS_QUOTE_ENABLED: 'true',
        [ownSwitch]: 'false',
        [otherSwitch]: 'true',
      },
      () => {
        const pAns = reconPrints(rounds, cl, [{ kind: 'answer_check', item_id: 'V1', judge_grade: 'MISSES', enforcer_grade: 'MEETS' }])[0];
        const pKey = reconPrints(rounds, cl, [{ kind: 'link', item_id: keystoneId, judge_grade: 'UNFOOTED_L4', enforcer_grade: 'STANDS' }])[0];
        const pCol = reconPrints(rounds, cl, [{ kind: 'collision', item_id: 'P1', judge_grade: 'UNDERDETERMINED', enforcer_grade: `${side}_LINK_BROKEN` }])[0];

        assert.equal(reconShownFaults(pAns, 'MEETS', [{ means: `"${MEANS_V1}"`, part: 'bringing the conception', words: `[${p}2] "${ANS_V1_SINGLE}"` }], rounds).length, 1);
        assert.ok(
          reconShownFaults(pKey, 'UNFOOTED_L4', [{ layer: 'CIRCULAR STEP', words: KEYSTONE_CIRC_CURLY }], rounds)
            .includes('the circular step is not quoted from the rounds of that side'),
        );
        assert.equal(
          reconShownFaults(pCol, `${side}_LINK_BROKEN`, [{ step: `[${p}2] "${ANS_V1_SINGLE}"`, verse: 'Luke 1:35 "The Holy Ghost"' }], rounds).length,
          1,
        );
      },
    );

    // ON: straight and curly single marks pass on answer_check, Keystone link, collision; internal apostrophe preserved; wrong quote still refused
    await withEnv(
      {
        RECON_ANSWERS_SHOWN_ENABLED: 'true',
        LIFT_NEEDS_QUOTE_ENABLED: 'true',
        [ownSwitch]: 'true',
        [otherSwitch]: 'false',
      },
      () => {
        const pAns = reconPrints(rounds, cl, [{ kind: 'answer_check', item_id: 'V1', judge_grade: 'MISSES', enforcer_grade: 'MEETS' }])[0];
        const pKey = reconPrints(rounds, cl, [{ kind: 'link', item_id: keystoneId, judge_grade: 'UNFOOTED_L4', enforcer_grade: 'STANDS' }])[0];
        const pCol = reconPrints(rounds, cl, [{ kind: 'collision', item_id: 'P1', judge_grade: 'UNDERDETERMINED', enforcer_grade: `${side}_LINK_BROKEN` }])[0];

        assert.deepEqual(
          reconShownFaults(pAns, 'MEETS', [{ means: `"${MEANS_V1}"`, part: 'bringing the conception', words: `[${p}2] "${ANS_V1_SINGLE}"` }], rounds),
          [],
        );
        assert.deepEqual(
          reconShownFaults(pAns, 'MEETS', [{ means: `"${MEANS_V1}"`, part: 'bringing the conception', words: `[${p}2] "${ANS_V1_CURLY}"` }], rounds),
          [],
        );
        // Fabricated answer quote still refused
        assert.equal(
          reconShownFaults(pAns, 'MEETS', [{ means: `"${MEANS_V1}"`, part: 'bringing the conception', words: `[${p}2] "Not in any round."` }], rounds).length,
          1,
        );

        // Keystone link CIRCULAR STEP with straight & curly single quotes passes; fabricated circular step still refused
        assert.deepEqual(
          reconShownFaults(pKey, 'UNFOOTED_L4', [{ layer: 'CIRCULAR STEP', words: KEYSTONE_CIRC_SINGLE }], rounds),
          [],
        );
        assert.deepEqual(
          reconShownFaults(pKey, 'UNFOOTED_L4', [{ layer: 'CIRCULAR STEP', words: KEYSTONE_CIRC_CURLY }], rounds),
          [],
        );
        assert.ok(
          reconShownFaults(pKey, 'UNFOOTED_L4', [{ layer: 'CIRCULAR STEP', words: 'The angel never spoke to him.' }], rounds)
            .includes('the circular step is not quoted from the rounds of that side'),
        );

        // Keystone lift OWN WORDS with single quotes passes
        assert.deepEqual(
          reconShownFaults(
            pKey,
            'STANDS',
            [
              { layer: 'CIRCULAR STEP', words: KEYSTONE_CIRC_CURLY },
              { layer: 'OWN WORDS', words: `[${p}3] "${KEYSTONE_CIRC_SINGLE}"` },
            ],
            rounds,
          ),
          [],
        );

        // Collision step with single quotes passes; fabricated step still refused
        assert.deepEqual(
          reconShownFaults(pCol, `${side}_LINK_BROKEN`, [{ step: `[${p}2] "${ANS_V1_CURLY}"`, verse: 'Luke 1:35 "The Holy Ghost"' }], rounds),
          [],
        );
        assert.equal(
          reconShownFaults(pCol, `${side}_LINK_BROKEN`, [{ step: `[${p}2] "Words never said."`, verse: 'Luke 1:35 "The Holy Ghost"' }], rounds).length,
          1,
        );

        // Internal apostrophe preserved (David's != Davids)
        const roundsApos = { ...rounds, [`${p}2`]: `### Answer to Luke 1:35\n[L4] The seed is David's line.` };
        const pApos = reconPrints(roundsApos, cl, [{ kind: 'answer_check', item_id: 'V1', judge_grade: 'MISSES', enforcer_grade: 'MEETS' }])[0];
        assert.deepEqual(
          reconShownFaults(pApos, 'MEETS', [{ means: `"${MEANS_V1}"`, part: 'bringing the conception', words: `"David's line"` }], roundsApos),
          [],
        );
        assert.equal(
          reconShownFaults(pApos, 'MEETS', [{ means: `"${MEANS_V1}"`, part: 'bringing the conception', words: `"Davids line"` }], roundsApos).length,
          1,
        );

        // answerBlocks matches single-quoted MEANS header when seat switch is ON
        const roundsHdr = { ...rounds, [`${p}3`]: `MEANS [${q}2] LINK 5: "The 'child' of Joseph is brought by the Holy Ghost upon the mother, bringing the conception."\n[L4] Answer text.` };
        const blks = answerBlocks(roundsHdr, side, 'Luke 1:35', MEANS_V1);
        assert.ok(blks.some(b => b.round === `${p}3`));
      },
    );
  });

  test(`R3P-4 (${side}): End-to-end Keystone (${keystoneId}) trace from Reconsideration to final standing & verdict (MEETS and MISSES)`, async () => {
    const rounds = makeRounds(p, q);
    const cl = makeChecklist(side, keystoneId);
    const runRecon = async (
      startGrade: 'MISSES' | 'MEETS',
      enfGrade: 'MEETS' | 'MISSES',
      shown: any[],
      switchOn: boolean,
    ) => {
      const items = [
        {
          id: 'V1',
          kind: 'answer_check',
          side,
          verse: 'Luke 1:35',
          grade: enfGrade,
          layers: LAYERS,
          reason: enfGrade === 'MEETS' ? `"${ANS_V1}" answers the verse.` : 'The answer misses the press.',
        },
      ];
      const cp: any = {
        run_token: `r3p4-${side}`,
        rounds,
        canonical_checklist: cl,
        central_enforcer_ref: { items },
        request: {},
        seats: { judges: [], enforcer: null, reserve: null, alternates: [] },
        call_costs: [],
        enforcer_log: [],
      };
      const mkSeat = (name: string, v1Grade: 'MEETS' | 'MISSES'): any => ({
        seat: name,
        role: 'panel',
        fam: 'openai',
        api_model: 'm',
        removed: false,
        conversation_messages: [],
        verdict_ledger: {
          links: [
            { id: 'D1', side: 'DEFENDER', status: 'SUPPORTED', layers: LAYERS },
            { id: 'D5', side: 'DEFENDER', status: 'SUPPORTED', layers: LAYERS },
            { id: 'C1', side: 'CHALLENGER', status: 'SUPPORTED', layers: LAYERS },
            { id: 'C5', side: 'CHALLENGER', status: 'SUPPORTED', layers: LAYERS },
          ],
          answer_checks: [
            { id: 'V1', side, verse: 'Luke 1:35', grade: v1Grade, layers: LAYERS },
            { id: 'V2', side, verse: 'Matthew 1:25', grade: 'MEETS', layers: LAYERS },
            { id: 'V3', side: side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER', verse: 'Matthew 1:24', grade: 'MEETS', layers: LAYERS },
          ],
          collisions: [{ id: 'P1', verse: 'Luke 1:35', grade: 'STANDS', layers: LAYERS }],
        },
      });
      const judge = mkSeat('sol', startGrade);
      const replyObj = {
        replies: [
          {
            item_id: 'V1',
            action: 'ACCEPT',
            new_grade: enfGrade,
            ...(enfGrade === 'MISSES' ? { quoted_answer: ANS_V1 } : {}),
            shown,
            layers: LAYERS,
            reason: enfGrade === 'MEETS' ? `"${ANS_V1}" meets the press.` : 'The answer misses the press.',
          },
        ],
      };
      let calls = 0;
      const transports: any = {
        llm: {
          async call() {
            calls++;
            return { text: JSON.stringify(replyObj), usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
          },
        },
      };
      return await withEnv(
        {
          RECON_ANSWERS_SHOWN_ENABLED: 'true',
          MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED: 'true',
          MISSED_PRESS_FAILS_CHALLENGER_LINK_ENABLED: 'true',
          [ownSwitch]: switchOn ? 'true' : 'false',
          [otherSwitch]: 'false',
        },
        async () => {
          const res = await runWaveBjReconPhaseForOutcomes(cp, [judge, mkSeat('other', enfGrade)], transports, Date.now() + 600_000);
          const applied = applyReconsiderationAndOversight(
            judge.verdict_ledger,
            'sol',
            { items } as any,
            res.repliesBySeat.sol,
            [],
            undefined,
            { rounds, checklist: cl } as any,
            { oversightFindingsToJudgeOnly: true },
          );
          const outcome = deriveSeatOutcome(applied.ledger, {
            keystone_ids: ['D5', 'C5'],
            defender_presses_on_links: pressesOnDefenderLinks(cl),
            challenger_presses_on_links: pressesOnChallengerLinks(cl),
          });
          const log = res.logs.find(l => l.rule === 'E-RECON-SHOWN');
          return {
            calls,
            grade: applied.ledger.answer_checks.find(a => a.id === 'V1')?.grade,
            cureStatus: log?.cure_status,
            outcome,
          };
        },
      );
    };

    const goodMeetsShown = [{ means: `"${MEANS_V1}"`, part: 'divine agency in conception', words: `[${p}2] "${ANS_V1_SINGLE}"` }];
    const badOtherPressShown = [{ means: `"${MEANS_V1}"`, part: 'abstained from marital union', words: `[${p}2] "${ANS_V1}"` }];

    // 1. ACCEPT -> MEETS on Keystone press (MISSES -> MEETS flips Keystone standing & verdict!)
    const offMeets = await runRecon('MISSES', 'MEETS', goodMeetsShown, false);
    assert.equal(offMeets.calls, 2, 'OFF sends back and drops valid own-words/single-quote MEETS');
    assert.equal(offMeets.grade, 'MISSES');
    assert.equal(offMeets.cureStatus, 'FIRST_GRADE_STANDS');
    assert.equal(
      side === 'DEFENDER' ? offMeets.outcome.defense_standing : offMeets.outcome.challenge_standing,
      'KEYSTONE BROKEN',
    );
    assert.equal(offMeets.outcome.verdict_tag, side === 'DEFENDER' ? 'BROKEN' : 'HELD');

    const onMeets = await runRecon('MISSES', 'MEETS', goodMeetsShown, true);
    assert.equal(onMeets.calls, 1, 'ON accepts valid own-words/single-quote MEETS on Reply 1 with 0 send-back');
    assert.equal(onMeets.grade, 'MEETS');
    assert.equal(onMeets.cureStatus, 'SHOWN');
    assert.equal(
      side === 'DEFENDER' ? onMeets.outcome.defense_standing : onMeets.outcome.challenge_standing,
      'SELF-SUPPORTED',
    );
    assert.equal(onMeets.outcome.verdict_tag, 'HELD');

    // 2. Wrong part (taken from ANOTHER press's MEANS line V2) is STILL sent back & refused even when ON
    const onBadMeets = await runRecon('MISSES', 'MEETS', badOtherPressShown, true);
    assert.equal(onBadMeets.calls, 2, 'ON still sends back part lifted from another press MEANS line');
    assert.equal(onBadMeets.grade, 'MISSES');
    assert.equal(onBadMeets.cureStatus, 'FIRST_GRADE_STANDS');

    // 3. Symmetric ACCEPT -> MISSES on Keystone press (MEETS -> MISSES)
    const goodMissesShown = [
      {
        means: `"${MEANS_V1}"`,
        part: 'divine agency in conception',
        words: `[${p}2] "${ANS_V1_SINGLE}"`,
        verse: 'Luke 1:35 "The Holy Ghost shall come upon thee"',
      },
    ];
    const onMisses = await runRecon('MEETS', 'MISSES', goodMissesShown, true);
    assert.equal(onMisses.calls, 1);
    assert.equal(onMisses.grade, 'MISSES');
    assert.equal(onMisses.cureStatus, 'SHOWN');
    assert.equal(
      side === 'DEFENDER' ? onMisses.outcome.defense_standing : onMisses.outcome.challenge_standing,
      'KEYSTONE BROKEN',
    );

    const onBadMisses = await runRecon(
      'MEETS',
      'MISSES',
      [{ ...badOtherPressShown[0], verse: 'Luke 1:35 "The Holy Ghost shall come upon thee"' }],
      true,
    );
    assert.equal(onBadMisses.calls, 2);
    assert.equal(onBadMisses.grade, 'MEETS');
    assert.equal(onBadMisses.cureStatus, 'FIRST_GRADE_STANDS');
    assert.equal(
      side === 'DEFENDER' ? onBadMisses.outcome.defense_standing : onBadMisses.outcome.challenge_standing,
      'SELF-SUPPORTED',
    );
  });
}
