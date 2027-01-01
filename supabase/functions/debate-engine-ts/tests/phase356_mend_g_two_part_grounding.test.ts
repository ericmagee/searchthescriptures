/**
 * Mend G (Wall 21936 C): at BAD_TESTIMONY_DASHBOARD_STEP2, when a held Order 7 sort
 * (`order7_beside` or cached R3 `order7_sort`) ran before the check of the quotations
 * (`cp.grounding_full`) and that check is present now, re-rule the split with quoted rows laid:
 * - re-ask the two sort readers once when laying quoted rows changes their page (`factsHash`);
 * - re-rule stored reader answers in code (0 sort model calls) when the page is unchanged;
 * - re-run ORDER7_KEYSTONE only for sides whose agreed LINE facts changed, preserving unchanged
 *   sides and frozen-keystone whole-rounds joins;
 * - where `cp.grounding_full` is still missing, keep OTHER as before.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildKeystoneVsGrantsEntries,
  READER_POSTURE_ACCEPT_LINE,
  resolveBadTestimonyDashboardConfig,
  type BadTestimonySide,
} from '../core/bad_testimony_dashboard.ts';
import { QUOTED_ROWS_LABEL, QUOTED_ROWS_UNAVAILABLE_WHY, ROUND3_SORT_ROWS_SWITCH, TWO_PART_FACT_SWITCH } from '../core/two_part_fact.ts';
import { deriveSeatOutcome } from '../core/verdict_ledger.ts';
import { runScorePanel } from '../handlers/score_panel.ts';
import { stageAfterCloses } from '../orchestrator/after_closes.ts';
import {
  runOrder7PostureAndSort,
  stageBadTestimonyDashboard,
  stageBadTestimonyDashboardStep2,
} from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';

const TOPIC = 'Did Christ have a biological father?';
const SIDES: BadTestimonySide[] = ['DEFENDER', 'CHALLENGER'];

const KJV: Record<string, string> = {
  'Matthew 1:16': 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.',
  'Matthew 1:18': 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  'Luke 1:27': "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary.",
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Luke 1:34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  '2 Samuel 7:12': 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.',
};

const ENV_KEYS = [
  // These cases are the sort that had no verses before the check; with the two settings on, see phase373.
  ROUND3_SORT_ROWS_SWITCH.DEFENDER,
  ROUND3_SORT_ROWS_SWITCH.CHALLENGER,
  TWO_PART_FACT_SWITCH.DEFENDER,
  TWO_PART_FACT_SWITCH.CHALLENGER,
  'KEYSTONE_BESIDE_READINGS_ENABLED',
  'KEYSTONE_OWN_WORDS_CONCEDE_ENABLED',
  'KEYSTONE_FROZEN_ENABLED',
  'LAST_READING_AFTER_CLOSE_ENABLED',
  'WITHDRAWN_STEP_DEFENDER_ENABLED',
  'WITHDRAWN_STEP_CHALLENGER_ENABLED',
];

async function withEnv<T>(given: Record<string, string | undefined>, fn: () => T | Promise<T>): Promise<T> {
  const vars = { [ROUND3_SORT_ROWS_SWITCH.DEFENDER]: 'false', [ROUND3_SORT_ROWS_SWITCH.CHALLENGER]: 'false', ...given };
  const prev = ENV_KEYS.map(k => [k, process.env[k]] as const);
  for (const k of ENV_KEYS) {
    if (k in vars) {
      if (vars[k] === undefined) delete process.env[k];
      else process.env[k] = vars[k];
    }
  }
  try {
    return await fn();
  } finally {
    for (const [k, v] of prev) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const D4_CLAIM = "The child is David's seed in the flesh, born of a virgin, and no man begat him (Luke 1:34).";
const C5_CLAIM = 'Jesus was of the seed of David according to the flesh through Joseph (Romans 1:3).';

const ROUNDS: Record<string, string> = {
  CR1: `## DECLARED CHAIN\n1. D4 (KEYSTONE): ${D4_CLAIM}\n## LINK D4\n[L1] Luke 1:34 "${KJV['Luke 1:34']}"\n[L4] No man begat him.`,
  DR1: `## DECLARED CHAIN\n1. C5 (KEYSTONE): ${C5_CLAIM}\n## LINK C5\n[L1] Romans 1:3 "${KJV['Romans 1:3']}"\n[L4] Joseph is the biological father.`,
  CR2: 'I grant Romans 1:3 that he is of David\'s seed in the flesh.',
  DR2: 'I grant Luke 1:34 that Mary asked how this shall be seeing she knew not a man.',
  CR3: 'Defender holds D4.',
  DR3: 'Challenger holds C5.',
  CR4: 'Defender closing: I grant that he is of David\'s seed in the flesh.',
  DR4: 'Challenger closing: I grant that Mary asked before conception.',
};

const NO_MARY_ROUNDS: Record<string, string> = {
  ...ROUNDS,
  CR1: `## DECLARED CHAIN\n1. D4 (KEYSTONE): The child is David's seed in the flesh, born of a virgin, and no man begat him (2 Samuel 7:12).\n## LINK D4\n[L1] 2 Samuel 7:12 "${KJV['2 Samuel 7:12']}"\n[L4] No man begat him.`,
  DR2: 'I grant 2 Samuel 7:12 that seed proceeds out of David\'s bowels.',
};

const VALID_LAYERS_CHAL = {
  l1: `Luke 1:34 "${KJV['Luke 1:34']}"`,
  l2: 'ginosko G1097, to know',
  l3: `Romans 1:3 "${KJV['Romans 1:3']}"`,
  links: {
    l1: 'The verse states Mary had not known a man.',
    l2: 'The word ginosko carries knowing a man.',
    l3: 'Romans states Davidic seed according to the flesh.',
  },
  l4: 'The rows state Mary knew not a man while affirming Davidic seed.',
};

const VALID_LAYERS_CHAL_NO_MARY = {
  l1: `2 Samuel 7:12 "${KJV['2 Samuel 7:12']}"`,
  l2: 'zera H2233, seed and posterity',
  l3: `Romans 1:3 "${KJV['Romans 1:3']}"`,
  links: {
    l1: 'The verse states seed proceeding out of David\'s bowels.',
    l2: 'The word zera carries seed and posterity.',
    l3: 'Romans states Davidic seed according to the flesh.',
  },
  l4: 'The rows state seed out of David\'s bowels while affirming Davidic seed.',
};

const CHECKLIST: any = {
  defender_links: [{ id: 'D4', side: 'DEFENDER', num: 4, claim: D4_CLAIM, is_keystone: true }],
  challenger_links: [{ id: 'C5', side: 'CHALLENGER', num: 5, claim: C5_CLAIM, is_keystone: true }],
  pressed_verses: [],
  collisions: [],
};

const NO_MARY_CHECKLIST: any = {
  defender_links: [{ id: 'D4', side: 'DEFENDER', num: 4, claim: "The child is David's seed in the flesh, born of a virgin, and no man begat him (2 Samuel 7:12).", is_keystone: true }],
  challenger_links: CHECKLIST.challenger_links,
  pressed_verses: [],
  collisions: [],
};

const VALID_LAYERS = {
  l1: `Romans 1:3 "${KJV['Romans 1:3']}"`,
  l2: 'sperma G4690, seed and offspring',
  l3: `Luke 1:27 "${KJV['Luke 1:27']}"`,
  links: {
    l1: 'The verse states Davidic seed according to the flesh.',
    l2: 'The word sperma carries seed and offspring.',
    l3: 'Luke attaches the house of David to Joseph and names Mary.',
  },
  l4: 'The rows state Davidic seed and name Mary, without stating Mary is of David.',
};

function makeBaseCp(
  bothNotStated: Array<{ side: BadTestimonySide; fact: string; reason: string; premise_num?: number }>,
  extra: Record<string, unknown> = {},
): DebateCheckpoint {
  return {
    run_token: 'T356-MEND-G',
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD',
    completed_stages: [],
    flags: {},
    model_catalog: [],
    seats: { judges: [] },
    request: {
      topic: TOPIC,
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: false,
        readingsEnabled: true,
        acknowledgmentEnabled: true,
        concedeByCountEnabled: true,
        order7KeystoneConcedeEnabled: true,
        order7LayersEnforcementEnabled: true,
      },
    },
    rounds: ROUNDS,
    round_records: [],
    verse_sheets: { all: [] },
    canonical_checklist: CHECKLIST,
    panel_judgments: [],
    call_costs: [],
    enforcer_log: [],
    done: false,
    grounding_full: null,
    assume_check: {
      skipped: false,
      advisory_only: true,
      both_not_stated: bothNotStated.map((f, i) => ({ premise_num: f.premise_num ?? i + 1, ...f })),
      press_checks: [],
    },
    ...extra,
  } as unknown as DebateCheckpoint;
}

function makeGrounding(side: BadTestimonySide, refs: string[]) {
  return {
    items: refs.map(ref => ({ ref, side, status: 'MATCHES' })),
  };
}

function makeDbTransport() {
  return {
    readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
      refs
        .map(r => {
          const text = KJV[`${r.book} ${r.chapter}:${r.verse}`];
          return text ? { ...r, text } : null;
        })
        .filter((x): x is { book: string; chapter: number; verse: number; text: string } => x !== null),
  };
}

/** Runs Step 1 (grounding_full absent), then attaches `groundingAtStep2`, then runs STEP2 to PANEL_BUILD. */
async function runStep1ThenStep2(opts: {
  bothNotStated: Array<{ side: BadTestimonySide; fact: string; reason: string }>;
  groundingAtStep2: unknown;
  sortReply: (req: LlmCallRequest) => Array<{ num: number; sort: string; person: string; split?: string }>;
  keystoneJoinSide?: BadTestimonySide | null;
  wholeRoundsSide?: BadTestimonySide | null;
  roundsOverride?: Record<string, string>;
  sortFailAtStep2?: boolean;
  keystoneFailAtStep2?: boolean;
  extraCp?: Record<string, unknown>;
}) {
  const activeRounds = opts.roundsOverride ?? ROUNDS;
  const activeChecklist = opts.roundsOverride === NO_MARY_ROUNDS ? NO_MARY_CHECKLIST : CHECKLIST;
  const calls: Array<{ step: string; stage: string; seat: string; page: string }> = [];
  let curStep = 'STEP1';
  const transports = {
    db: makeDbTransport(),
    llm: {
      call: async (req: LlmCallRequest) => {
        const page = req.messages.map(m => m.content).join('\n');
        calls.push({ step: curStep, stage: req.stage, seat: req.seat, page });
        let text: string;
        if (req.stage.startsWith('ACCEPT_')) {
          text = READER_POSTURE_ACCEPT_LINE;
        } else if (req.stage.startsWith('ORDER7_SORT_')) {
          if (opts.sortFailAtStep2 && curStep === 'STEP2') {
            throw new Error('simulated second-ask transport loss');
          }
          const items = opts.sortReply(req).map(it => ({
            ...it,
            layers: VALID_LAYERS,
            statement: 'The rows laid lead directly to this sort.',
            note: 'NONE',
          }));
          text = JSON.stringify({ items });
        } else if (req.stage.startsWith('ORDER7_KEYSTONE_')) {
          if (opts.keystoneFailAtStep2 && curStep === 'STEP2') {
            throw new Error('simulated second keystone transport loss');
          }
          const side: BadTestimonySide = req.stage.includes('DEFENDER') ? 'DEFENDER' : 'CHALLENGER';
          const hasNumberedFact = page.includes('NUMBERED FACTS OF THIS SIDE:\nFACT 1. "');
          const ke = buildKeystoneVsGrantsEntries(activeRounds, activeChecklist).find(e => e.side === side)!;
          const lines = [
            ...ke.grants,
            ...ke.other_side_called_grants,
            ...ke.later_restated_keystone_lines.map(r => ({ num: r.num, round: r.round, quote: r.line })),
          ];
          const joinFirst = opts.keystoneJoinSide === side && hasNumberedFact;
          const ksLayers =
            side === 'DEFENDER'
              ? VALID_LAYERS
              : opts.roundsOverride === NO_MARY_ROUNDS
                ? VALID_LAYERS_CHAL_NO_MARY
                : VALID_LAYERS_CHAL;
          text = JSON.stringify({
            items: lines.map((l, idx) => ({
              num: l.num,
              answer: 'NO',
              grants: joinFirst && idx === 0 ? 'YES' : 'NO',
              fact: joinFirst && idx === 0 ? 1 : null,
              line: `[${l.round}] "${l.quote}"`,
              layers: ksLayers,
            })),
          });
        } else if (req.stage.startsWith('KEYSTONE_ROUNDS_WHOLE_')) {
          const side: BadTestimonySide = req.stage.includes('DEFENDER') ? 'DEFENDER' : 'CHALLENGER';
          if (opts.wholeRoundsSide === side) {
            const round = side === 'DEFENDER' ? 'CR4' : 'DR4';
            const quote = side === 'DEFENDER' ? activeRounds.CR4 : activeRounds.DR4;
            text = JSON.stringify({
              changes: [{ num: 1, round, quote, act: 'NARROWS', layers: VALID_LAYERS }],
            });
          } else {
            text = JSON.stringify({ changes: 'NONE' });
          }
        } else {
          text = JSON.stringify({ entries: [], items: [], flags: [], decisions: [] });
        }
        return {
          text,
          finish_reason: 'stop',
          prompt_tokens: 1,
          completion_tokens: 1,
          cached_tokens: 0,
          cache_write_tokens: 0,
          call_cost: 0.001,
          latency_ms: 1,
        };
      },
    },
  } as unknown as OrchestratorTransports;

  let cp = makeBaseCp(opts.bothNotStated, { rounds: activeRounds, canonical_checklist: activeChecklist, ...(opts.extraCp || {}) });
  cp = await stageBadTestimonyDashboard(cp, transports);
  const afterStep1 = JSON.parse(JSON.stringify(cp)) as DebateCheckpoint;
  assert.equal(afterStep1.stage_cursor, 'BAD_TESTIMONY_DASHBOARD_STEP2');

  // Attach grounding_full as happens when GROUNDING merges before STEP2.
  cp = JSON.parse(JSON.stringify({ ...afterStep1, grounding_full: opts.groundingAtStep2 }));
  curStep = 'STEP2';
  for (let i = 0; i < 6 && cp.stage_cursor === 'BAD_TESTIMONY_DASHBOARD_STEP2'; i++) {
    cp = await stageBadTestimonyDashboardStep2(cp, transports);
    cp = JSON.parse(JSON.stringify(cp));
  }
  return { afterStep1, cp, dash: cp.bad_testimony_dashboard!, calls };
}

function scoreWithEnteredConcede(enteredConceded: NonNullable<DebateCheckpoint['bad_testimony_dashboard']>['phase2_entered_conceded']) {
  const list = enteredConceded || [];
  const judgments = ['terra', 'sol', 'muse'].map(seat => {
    const ledger: any = {
      links: [
        { id: 'D4', side: 'DEFENDER', num: 4, is_keystone: true, status: 'STANDS' },
        { id: 'C5', side: 'CHALLENGER', num: 5, is_keystone: true, status: 'STANDS' },
      ],
      answer_checks: [],
      collisions: [],
    };
    const derived = deriveSeatOutcome(ledger, {
      entered_conceded_links: list,
      keystone_ids: ['D4', 'C5'],
    });
    const rawText =
      `[LEDGER DETAIL -- v0.73.0 | ` +
      `DEF ${derived.defense_standing} (breaks=${derived.def_breakdown.breaks}, unfooted=${derived.def_breakdown.unfooted}, conceded=${derived.def_breakdown.conceded}, narrow_cap=${derived.def_breakdown.narrow_cap}, KS=${derived.keystone}) | ` +
      `CHAL ${derived.challenge_standing} (breaks=${derived.chal_breakdown.breaks}, unfooted=${derived.chal_breakdown.unfooted}, conceded=${derived.chal_breakdown.conceded}, narrow_cap=${derived.chal_breakdown.narrow_cap}, KS=${derived.chal_keystone ?? 'STANDS'})]`;
    return {
      seat,
      framework_verdict: derived.verdict_tag,
      defense_standing: derived.defense_standing,
      challenge_standing: derived.challenge_standing,
      conceded_links: derived.conceded_links,
      challenger_conceded_links: derived.challenger_conceded_links,
      engine_result_word: derived.result_word,
      raw_text: rawText,
    };
  });
  return runScorePanel({ judgments });
}

const SPLIT_FACT = "that Mary's flesh carries David's seed";
const SPLIT_REASON = `[L1] Romans 1:3 "${KJV['Romans 1:3']}" | [L4] assigns David's seed to Mary`;

for (const side of SIDES) {
  const other: BadTestimonySide = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  const keystoneId = side === 'DEFENDER' ? 'D4' : 'C5';
  const expectedWinner = side === 'DEFENDER' ? 'CHALLENGER PREVAILS' : 'DEFENDER PREVAILS';

  test(`MG-1 ${side}: held sort made without grounding is re-asked once at STEP2 with quoted rows laid, concedes ${keystoneId}, and flips winner 3-0`, () =>
    withEnv(
      {
        [TWO_PART_FACT_SWITCH.DEFENDER]: 'true',
        [TWO_PART_FACT_SWITCH.CHALLENGER]: 'true',
        KEYSTONE_BESIDE_READINGS_ENABLED: 'true',
        KEYSTONE_OWN_WORDS_CONCEDE_ENABLED: 'true',
        KEYSTONE_FROZEN_ENABLED: 'false',
        WITHDRAWN_STEP_DEFENDER_ENABLED: 'false',
        WITHDRAWN_STEP_CHALLENGER_ENABLED: 'false',
      },
      async () => {
        const res = await runStep1ThenStep2({
          bothNotStated: [{ side, fact: SPLIT_FACT, reason: SPLIT_REASON }],
          groundingAtStep2: makeGrounding(side, ['Romans 1:3', 'Matthew 1:16', 'Matthew 1:18', 'Luke 1:27']),
          sortReply: () => [{ num: 1, sort: 'LINE', person: 'Mary', split: 'YES' }],
          keystoneJoinSide: side,
        });

        // Step 1 lacked grounding -> held sort refused the split to OTHER and lacked ROWS THAT SIDE QUOTED.
        const held = res.afterStep1.bad_testimony_dashboard?.order7_beside;
        assert.ok(held, 'order7_beside held after Step 1');
        assert.deepEqual(held.order7Sort.quoted_rows_missing_sides, [side]);
        assert.equal(held.order7Sort.facts[0].terra_c?.sort, 'OTHER');
        assert.equal(held.order7Sort.facts[0].terra_c?.split_refused?.why, QUOTED_ROWS_UNAVAILABLE_WHY);
        assert.deepEqual(held.order7Sort.agreed_line_facts_by_side[side], []);
        assert.equal(held.keystoneDecisions.length, 0);

        const step1SortPages = res.calls.filter(c => c.step === 'STEP1' && c.stage.startsWith('ORDER7_SORT_'));
        const step2SortPages = res.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_SORT_'));
        assert.equal(step1SortPages.length, 2);
        assert.equal(step2SortPages.length, 2, 'readers asked once more when quoted rows change their page');
        for (const p of step1SortPages) assert.equal(p.page.includes(QUOTED_ROWS_LABEL), false);
        for (const p of step2SortPages) {
          assert.ok(p.page.includes(QUOTED_ROWS_LABEL));
          assert.ok(p.page.includes(KJV['Luke 1:27']));
          assert.ok(p.page.includes(KJV['Matthew 1:16']));
        }

        // Only the changed side's KEYSTONE was re-run at STEP2; unchanged other side was NOT re-asked.
        const step2KsChanged = res.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith(`ORDER7_KEYSTONE_${side}_`));
        const step2KsOther = res.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith(`ORDER7_KEYSTONE_${other}_`));
        assert.equal(step2KsChanged.length, 2);
        assert.equal(step2KsOther.length, 0, 'unchanged side must not be re-asked KEYSTONE');

        // Final dashboard state: order7_beside cleared, split taken, keystone conceded, stale warnings removed.
        assert.equal(res.cp.stage_cursor, 'PANEL_BUILD');
        assert.equal(res.dash.order7_beside, undefined);
        assert.equal(res.dash.order7_sort?.quoted_rows_missing_sides, undefined);
        assert.deepEqual(res.dash.order7_sort?.agreed_line_facts_by_side[side], [SPLIT_FACT]);
        assert.equal(res.dash.order7_sort?.facts[0].terra_c?.sort, 'LINE');
        assert.equal(res.dash.order7_sort?.facts[0].terra_c?.split_refused, undefined);
        assert.equal(
          (res.dash.warnings || []).some(w => w.includes(QUOTED_ROWS_UNAVAILABLE_WHY)),
          false,
          'stale missing-grounding warnings cleared once rows are laid',
        );
        const conceded = (res.dash.phase2_entered_conceded || []).map(e => ({ id: e.id, side: e.side }));
        assert.deepEqual(conceded, [{ id: keystoneId, side }]);

        // End-to-end winner trace (Rule 6) using the actual phase2_entered_conceded record from STEP2.
        const scored = scoreWithEnteredConcede(res.dash.phase2_entered_conceded);
        assert.equal(scored.outcome, expectedWinner);
        assert.equal(scored.panel_split, '3-0');
      },
    ));

  test(`MG-2 ${side}: when quoted rows add nothing to the sort page (factsHash unchanged), stored answers are re-ruled in code with 0 extra SORT calls`, () =>
    withEnv(
      {
        [TWO_PART_FACT_SWITCH.DEFENDER]: 'true',
        [TWO_PART_FACT_SWITCH.CHALLENGER]: 'true',
        KEYSTONE_BESIDE_READINGS_ENABLED: 'true',
        KEYSTONE_OWN_WORDS_CONCEDE_ENABLED: 'true',
        KEYSTONE_FROZEN_ENABLED: 'false',
        WITHDRAWN_STEP_DEFENDER_ENABLED: 'false',
        WITHDRAWN_STEP_CHALLENGER_ENABLED: 'false',
      },
      async () => {
        // Side quoted only Romans 1:3 (no verse naming Mary in grounding or rounds -> layQuotedRows adds nothing -> factsHash unchanged).
        const res = await runStep1ThenStep2({
          bothNotStated: [{ side, fact: SPLIT_FACT, reason: SPLIT_REASON }],
          groundingAtStep2: makeGrounding(side, ['Romans 1:3']),
          sortReply: () => [{ num: 1, sort: 'LINE', person: 'Mary', split: 'YES' }],
          keystoneJoinSide: side,
          roundsOverride: NO_MARY_ROUNDS,
        });

        assert.equal(res.calls.filter(c => c.step === 'STEP1' && c.stage.startsWith('ORDER7_SORT_')).length, 2);
        assert.equal(res.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_SORT_')).length, 0, '0 new SORT calls when page is unchanged');
        assert.equal(res.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith(`ORDER7_KEYSTONE_${side}_`)).length, 2);
        assert.equal(res.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith(`ORDER7_KEYSTONE_${other}_`)).length, 0);
        assert.deepEqual(res.dash.order7_sort?.agreed_line_facts_by_side[side], [SPLIT_FACT]);
        assert.deepEqual(
          (res.dash.phase2_entered_conceded || []).map(e => ({ id: e.id, side: e.side })),
          [{ id: keystoneId, side }],
        );
      },
    ));

  test(`MG-3 ${side}: wrong two-part cases (refused owner/beside, STATED first part, grounding still missing, switch off) stay OTHER/STATED with 0 concedes`, () =>
    withEnv(
      {
        [TWO_PART_FACT_SWITCH.DEFENDER]: 'true',
        [TWO_PART_FACT_SWITCH.CHALLENGER]: 'true',
        KEYSTONE_BESIDE_READINGS_ENABLED: 'true',
        KEYSTONE_OWN_WORDS_CONCEDE_ENABLED: 'true',
        KEYSTONE_FROZEN_ENABLED: 'false',
        WITHDRAWN_STEP_DEFENDER_ENABLED: 'false',
        WITHDRAWN_STEP_CHALLENGER_ENABLED: 'false',
      },
      async () => {
        // (a) Wrong person (house owner David): must stay OTHER even with grounding_full present.
        const ownerRes = await runStep1ThenStep2({
          bothNotStated: [{ side, fact: SPLIT_FACT, reason: SPLIT_REASON }],
          groundingAtStep2: makeGrounding(side, ['Romans 1:3', 'Luke 1:27']),
          sortReply: () => [{ num: 1, sort: 'LINE', person: 'David', split: 'YES' }],
          keystoneJoinSide: side,
        });
        assert.equal(ownerRes.dash.order7_sort?.facts[0].terra_c?.sort, 'OTHER');
        assert.match(ownerRes.dash.order7_sort?.facts[0].terra_c?.split_refused?.why || '', /house or line is named after/);
        assert.deepEqual(ownerRes.dash.order7_sort?.agreed_line_facts_by_side[side], []);
        assert.equal(ownerRes.dash.phase2_entered_conceded?.length, 0);
        assert.equal(ownerRes.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_KEYSTONE_')).length, 0);

        // (b) First part STATED once quoted rows (Luke 1:27) are laid at STEP2: readers sort STATED -> 0 concedes.
        const josephFact = "David's seed reaches Jesus through Joseph";
        const statedRes = await runStep1ThenStep2({
          bothNotStated: [{ side, fact: josephFact, reason: SPLIT_REASON }],
          groundingAtStep2: makeGrounding(side, ['Romans 1:3', 'Luke 1:27']),
          sortReply: req => {
            const page = req.messages.map(m => m.content).join('\n');
            const hasLuke = page.includes(KJV['Luke 1:27']);
            return [{ num: 1, sort: hasLuke ? 'STATED' : 'LINE', person: 'Joseph', split: 'YES' }];
          },
          keystoneJoinSide: side,
        });
        assert.equal(statedRes.dash.order7_sort?.facts[0].terra_c?.sort, 'STATED');
        assert.deepEqual(statedRes.dash.order7_sort?.agreed_line_facts_by_side[side], []);
        assert.equal(statedRes.dash.phase2_entered_conceded?.length, 0);

        // (c) grounding_full STILL missing at STEP2 (Wall 21936 C point 3): stays OTHER, 0 extra calls.
        const stillMissing = await runStep1ThenStep2({
          bothNotStated: [{ side, fact: SPLIT_FACT, reason: SPLIT_REASON }],
          groundingAtStep2: null,
          sortReply: () => [{ num: 1, sort: 'LINE', person: 'Mary', split: 'YES' }],
          keystoneJoinSide: side,
        });
        assert.equal(stillMissing.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_')).length, 0);
        assert.equal(stillMissing.dash.order7_sort?.facts[0].terra_c?.sort, 'OTHER');
        assert.equal(stillMissing.dash.order7_sort?.facts[0].terra_c?.split_refused?.why, QUOTED_ROWS_UNAVAILABLE_WHY);
        assert.equal(stillMissing.dash.phase2_entered_conceded?.length, 0);

        // (d) Only the other side's two-part switch is ON: this side's split stays OTHER, 0 STEP2 Order 7 calls.
        await withEnv({ [TWO_PART_FACT_SWITCH[side]]: 'false', [TWO_PART_FACT_SWITCH[other]]: 'true' }, async () => {
          const swOff = await runStep1ThenStep2({
            bothNotStated: [{ side, fact: SPLIT_FACT, reason: SPLIT_REASON }],
            groundingAtStep2: makeGrounding(side, ['Romans 1:3', 'Luke 1:27']),
            sortReply: () => [{ num: 1, sort: 'LINE', person: 'Mary', split: 'YES' }],
            keystoneJoinSide: side,
          });
          assert.equal(swOff.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_')).length, 0);
          assert.equal(swOff.dash.order7_sort?.facts[0].terra_c?.sort, 'OTHER');
          assert.equal(swOff.dash.phase2_entered_conceded?.length, 0);
        });
      },
    ));
}

test('MG-4: debate without a split fact and Run 92 shape (direct LINE fact) end identically with 0 extra KEYSTONE calls', () =>
  withEnv(
    {
      [TWO_PART_FACT_SWITCH.DEFENDER]: 'true',
      [TWO_PART_FACT_SWITCH.CHALLENGER]: 'true',
      KEYSTONE_BESIDE_READINGS_ENABLED: 'true',
      KEYSTONE_OWN_WORDS_CONCEDE_ENABLED: 'true',
      KEYSTONE_FROZEN_ENABLED: 'false',
      WITHDRAWN_STEP_DEFENDER_ENABLED: 'false',
      WITHDRAWN_STEP_CHALLENGER_ENABLED: 'false',
    },
    async () => {
      // (a) No split fact, no named person in facts -> 0 extra SORT calls and 0 extra KEYSTONE calls at STEP2.
      const noSplit = await runStep1ThenStep2({
        bothNotStated: [{ side: 'DEFENDER', fact: 'the origin in the Spirit displaces a father of the flesh', reason: SPLIT_REASON }],
        groundingAtStep2: makeGrounding('DEFENDER', ['Romans 1:3', 'Luke 1:27']),
        sortReply: () => [{ num: 1, sort: 'OTHER', person: 'NONE', split: 'NO' }],
        keystoneJoinSide: null,
      });
      assert.equal(noSplit.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_')).length, 0);
      assert.equal(noSplit.dash.phase2_entered_conceded?.length, 0);

      // (b) Run 92 shape: direct non-split LINE fact ("Mary is of David's seed") already agreed at Step 1;
      // STEP2 re-sorts with quoted rows laid, agreed_line_facts_by_side is unchanged -> 0 extra KEYSTONE calls, 0 concedes.
      const directLineFact = "Mary is of David's seed";
      const run92Like = await runStep1ThenStep2({
        bothNotStated: [{ side: 'DEFENDER', fact: directLineFact, reason: SPLIT_REASON }],
        groundingAtStep2: makeGrounding('DEFENDER', ['Romans 1:3', 'Matthew 1:16', 'Luke 1:27']),
        sortReply: () => [{ num: 1, sort: 'LINE', person: 'Mary', split: 'NO' }],
        keystoneJoinSide: null,
      });
      assert.equal(run92Like.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_SORT_')).length, 2);
      assert.equal(run92Like.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_KEYSTONE_')).length, 0);
      assert.deepEqual(run92Like.dash.order7_sort?.agreed_line_facts_by_side.DEFENDER, [directLineFact]);
      assert.equal(run92Like.dash.phase2_entered_conceded?.length, 0);
    },
  ));

test('MG-5: all callers verified (direct R3->R4 cache, KEYSTONE_FROZEN wholeRounds preservation, and stageAfterCloses live handoff)', () =>
  withEnv(
    {
      [TWO_PART_FACT_SWITCH.DEFENDER]: 'true',
      [TWO_PART_FACT_SWITCH.CHALLENGER]: 'true',
      KEYSTONE_BESIDE_READINGS_ENABLED: 'true',
      KEYSTONE_OWN_WORDS_CONCEDE_ENABLED: 'true',
      KEYSTONE_FROZEN_ENABLED: 'true',
      LAST_READING_AFTER_CLOSE_ENABLED: 'true',
      WITHDRAWN_STEP_DEFENDER_ENABLED: 'true',
      WITHDRAWN_STEP_CHALLENGER_ENABLED: 'true',
    },
    async () => {
      // (a) Direct runOrder7PostureAndSort caller (R3 -> R4 without order7_beside, unchanged factsHash -> pure code re-rule).
      const cfg = {
        ...resolveBadTestimonyDashboardConfig(undefined, process.env as Record<string, string>),
        order7KeystoneConcedeEnabled: true,
        order7LayersEnforcementEnabled: true,
      };
      let sortCalls = 0;
      const directTransports = {
        db: makeDbTransport(),
        llm: {
          call: async (req: LlmCallRequest) => {
            if (req.stage.startsWith('ORDER7_SORT_')) sortCalls++;
            const text = req.stage.startsWith('ACCEPT_')
              ? READER_POSTURE_ACCEPT_LINE
              : JSON.stringify({
                  items: [{ num: 1, sort: 'LINE', person: 'Mary', split: 'YES', layers: VALID_LAYERS, statement: 'The rows laid lead directly to this sort.', note: 'NONE' }],
                });
            return { text, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cached_tokens: 0, cache_write_tokens: 0, call_cost: 0.001, latency_ms: 1 };
          },
        },
      } as unknown as OrchestratorTransports;
      const r3Cp = makeBaseCp([{ side: 'DEFENDER', fact: SPLIT_FACT, reason: SPLIT_REASON }], { rounds: NO_MARY_ROUNDS });
      const r3Res = await runOrder7PostureAndSort({ cp: r3Cp, transports: directTransports, cfg, addedCosts: [], warnings: [] });
      assert.equal(sortCalls, 2);
      assert.deepEqual(r3Res.order7Sort.agreed_line_facts_by_side.DEFENDER, []);
      assert.deepEqual(r3Res.order7Sort.quoted_rows_missing_sides, ['DEFENDER']);

      const r4Cp = { ...r3Cp, grounding_full: makeGrounding('DEFENDER', ['Romans 1:3']) } as DebateCheckpoint;
      const r4Res = await runOrder7PostureAndSort({
        cp: r4Cp,
        transports: directTransports,
        cfg,
        prevDash: { order7_posture: r3Res.order7Posture, order7_sort: r3Res.order7Sort } as any,
        addedCosts: [],
        warnings: [],
      });
      assert.equal(sortCalls, 2, 'direct R3->R4 caller re-ruled unchanged page in code with 0 extra SORT calls');
      assert.deepEqual(r4Res.order7Sort.agreed_line_facts_by_side.DEFENDER, [SPLIT_FACT]);
      assert.equal(r4Res.order7Sort.quoted_rows_missing_sides, undefined);

      // (b) KEYSTONE_FROZEN wholeRounds join preserved when STEP2 re-runs ORDER7_KEYSTONE for the changed side (0 duplicate KEYSTONE_ROUNDS_WHOLE calls).
      const frozenRes = await runStep1ThenStep2({
        bothNotStated: [{ side: 'DEFENDER', fact: SPLIT_FACT, reason: SPLIT_REASON }],
        groundingAtStep2: makeGrounding('DEFENDER', ['Romans 1:3', 'Matthew 1:16', 'Luke 1:27']),
        sortReply: () => [{ num: 1, sort: 'LINE', person: 'Mary', split: 'YES' }],
        keystoneJoinSide: 'DEFENDER',
        wholeRoundsSide: 'DEFENDER',
        extraCp: { keystone_lines: [{ round_key: 'D1', line: D4_CLAIM }, { round_key: 'C1', line: C5_CLAIM }] },
      });
      assert.equal(frozenRes.calls.filter(c => c.step === 'STEP1' && c.stage.startsWith('KEYSTONE_ROUNDS_WHOLE_DEFENDER_')).length, 2);
      assert.equal(frozenRes.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('KEYSTONE_ROUNDS_WHOLE_')).length, 0, 'whole-rounds not re-run at STEP2');
      assert.ok((frozenRes.dash.order7_keystone?.DEFENDER?.joined_lines?.length ?? 0) >= 1, 'new split-fact joined line entered');
      assert.ok((frozenRes.dash.order7_keystone?.DEFENDER?.own_words_lines?.length ?? 0) >= 1, 'frozen whole-rounds own-words line preserved');

      // (c) Live stageAfterCloses handoff: SYNTHESIS->GROUNDING beside BAD_TESTIMONY_DASHBOARD -> STEP2 concedes D4.
      const handoffCalls: string[] = [];
      const handoffTransports = {
        db: makeDbTransport(),
        llm: {
          call: async (req: LlmCallRequest) => {
            handoffCalls.push(req.stage);
            let text: string;
            if (req.stage.startsWith('ACCEPT_')) text = READER_POSTURE_ACCEPT_LINE;
            else if (req.stage.startsWith('ORDER7_SORT_')) {
              text = JSON.stringify({
                items: [{ num: 1, sort: 'LINE', person: 'Mary', split: 'YES', layers: VALID_LAYERS, statement: 'The rows laid lead directly to this sort.', note: 'NONE' }],
              });
            } else if (req.stage.startsWith('ORDER7_KEYSTONE_DEFENDER_')) {
              const page = req.messages.map(m => m.content).join('\n');
              const hasFact = page.includes('NUMBERED FACTS OF THIS SIDE:\nFACT 1. "');
              const ke = buildKeystoneVsGrantsEntries(ROUNDS, CHECKLIST).find(e => e.side === 'DEFENDER')!;
              const lines = [...ke.grants, ...ke.other_side_called_grants];
              text = JSON.stringify({
                items: lines.map((l, idx) => ({
                  num: l.num,
                  answer: 'NO',
                  grants: hasFact && idx === 0 ? 'YES' : 'NO',
                  fact: hasFact && idx === 0 ? 1 : null,
                  line: `[${l.round}] "${l.quote}"`,
                  layers: VALID_LAYERS,
                })),
              });
            } else if (req.stage.startsWith('KEYSTONE_ROUNDS_WHOLE_')) {
              text = JSON.stringify({ changes: 'NONE' });
            } else {
              text = JSON.stringify({ entries: [], items: [], flags: [], decisions: [], steps: [] });
            }
            return { text, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cached_tokens: 0, cache_write_tokens: 0, call_cost: 0.001, latency_ms: 1 };
          },
        },
      } as unknown as OrchestratorTransports;
      const synCp = makeBaseCp([{ side: 'DEFENDER', fact: SPLIT_FACT, reason: SPLIT_REASON }], {
        stage_cursor: 'SYNTHESIS',
      });
      const checks = {
        SYNTHESIS: async (c: DebateCheckpoint) => ({ ...c, stage_cursor: 'GROUNDING' as const }),
        GROUNDING: async (c: DebateCheckpoint) => ({
          ...c,
          grounding_full: makeGrounding('DEFENDER', ['Romans 1:3', 'Matthew 1:16', 'Luke 1:27']) as any,
          stage_cursor: 'BAD_TESTIMONY_DASHBOARD' as const,
        }),
      };
      const reading = {
        BAD_TESTIMONY_DASHBOARD: (c: DebateCheckpoint, t: OrchestratorTransports, d?: number) =>
          stageBadTestimonyDashboard(c, t, d),
        BAD_TESTIMONY_DASHBOARD_STEP2: (c: DebateCheckpoint, t: OrchestratorTransports, d?: number) =>
          stageBadTestimonyDashboardStep2(c, t, d),
      };
      let after = await stageAfterCloses(synCp, handoffTransports, checks, reading);
      assert.equal(after.stage_cursor, 'BAD_TESTIMONY_DASHBOARD_STEP2');
      assert.ok(after.grounding_full, 'GROUNDING merged onto checkpoint');
      assert.ok(after.bad_testimony_dashboard?.order7_beside, 'order7_beside held from Step 1');
      for (let i = 0; i < 6 && after.stage_cursor === 'BAD_TESTIMONY_DASHBOARD_STEP2'; i++) {
        after = await stageBadTestimonyDashboardStep2(after, handoffTransports);
      }
      assert.equal(after.stage_cursor, 'PANEL_BUILD');
      assert.deepEqual(
        (after.bad_testimony_dashboard?.phase2_entered_conceded || []).map(e => ({ id: e.id, side: e.side })),
        [{ id: 'D4', side: 'DEFENDER' }],
      );
      assert.ok(handoffCalls.filter(s => s === 'ORDER7_SORT_TERRA_C').length === 2);
    },
  ));

const DIRECT_LINE_FACT = "that Mary is of David's seed";

test('MG-6 (WALL-22014 C 1 / A 3, Defender & Challenger): direct LINE agreed in held reading stays LINE and keeps keystone concede when STEP2 re-ask returns OTHER', () =>
  withEnv(
    {
      TWO_PART_FACT_DEFENDER_ENABLED: 'true',
      TWO_PART_FACT_CHALLENGER_ENABLED: 'true',
      KEYSTONE_BESIDE_READINGS_ENABLED: 'true',
    },
    async () => {
      for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
        const res = await runStep1ThenStep2({
          bothNotStated: [{ side, fact: DIRECT_LINE_FACT, reason: 'Mary is not stated to be of David.' }],
          groundingAtStep2: makeGrounding(side, ['Romans 1:3', 'Matthew 1:16', 'Luke 1:27']),
          sortReply: req => {
            const page = req.messages.map(m => m.content).join('\n');
            const isStep2 = page.includes('ROWS THAT SIDE QUOTED');
            return [{ num: 1, sort: isStep2 ? 'OTHER' : 'LINE', person: 'Mary' }];
          },
          keystoneJoinSide: side,
        });

        assert.equal(res.cp.stage_cursor, 'PANEL_BUILD', `${side}: completes STEP2`);
        assert.equal(res.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_SORT_')).length, 2, `${side}: STEP2 re-asked sort readers`);
        assert.equal(res.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_KEYSTONE_')).length, 0, `${side}: held keystone decisions reused with 0 extra KEYSTONE calls`);
        assert.deepEqual(res.dash.order7_sort?.agreed_line_facts_by_side[side], [DIRECT_LINE_FACT], `${side}: held direct LINE kept over STEP2 OTHER`);
        assert.equal(res.dash.order7_sort?.facts[0]?.agreed_line, true);
        assert.equal(res.dash.order7_sort?.facts[0]?.terra_c?.sort, 'LINE');
        assert.equal(res.dash.order7_sort?.facts[0]?.terra_d?.sort, 'LINE');
        const expectedId = side === 'DEFENDER' ? 'D4' : 'C5';
        assert.deepEqual(
          (res.dash.phase2_entered_conceded || []).map(e => ({ id: e.id, side: e.side })),
          [{ id: expectedId, side }],
          `${side}: held keystone concede kept`,
        );
        const scored = scoreWithEnteredConcede(res.dash.phase2_entered_conceded);
        assert.equal(scored.panel_verdict, side === 'DEFENDER' ? 'BROKEN' : 'HELD', `${side}: winner unchanged`);
        assert.equal(scored.panel_split, '3-0');
      }
    },
  ));

test('MG-7 (WALL-22014 C 2 / A 3, Defender & Challenger): when STEP2 re-ask is lost (INCOMPLETE), held reading and keystone concede stay whole with one warning', () =>
  withEnv(
    {
      TWO_PART_FACT_DEFENDER_ENABLED: 'true',
      TWO_PART_FACT_CHALLENGER_ENABLED: 'true',
      KEYSTONE_BESIDE_READINGS_ENABLED: 'true',
    },
    async () => {
      for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
        const res = await runStep1ThenStep2({
          bothNotStated: [{ side, fact: DIRECT_LINE_FACT, reason: 'Mary is not stated to be of David.' }],
          groundingAtStep2: makeGrounding(side, ['Romans 1:3', 'Matthew 1:16', 'Luke 1:27']),
          sortReply: () => [{ num: 1, sort: 'LINE', person: 'Mary' }],
          sortFailAtStep2: true,
          keystoneJoinSide: side,
        });

        assert.equal(res.cp.stage_cursor, 'PANEL_BUILD', `${side}: completes STEP2`);
        assert.equal(res.dash.order7_sort?.status, 'COMPLETED', `${side}: held COMPLETED sort preserved`);
        assert.deepEqual(res.dash.order7_sort?.agreed_line_facts_by_side[side], [DIRECT_LINE_FACT], `${side}: held LINE preserved`);
        const expectedId = side === 'DEFENDER' ? 'D4' : 'C5';
        assert.deepEqual(
          (res.dash.phase2_entered_conceded || []).map(e => ({ id: e.id, side: e.side })),
          [{ id: expectedId, side }],
          `${side}: held keystone concede kept whole`,
        );
        const lostWarns = (res.dash.warnings || []).filter(w =>
          w.includes('second reading with the rows quoted was not complete; the held reading stands without weighing the rows quoted'),
        );
        assert.equal(lostWarns.length, 1, `${side}: exactly one warning that rows quoted were not weighed`);
        assert.equal(
          (res.dash.phase2_reading_notes || []).some(n => n.includes('NOT COMPLETE')),
          false,
          `${side}: no spurious NOT COMPLETE note replacing held reading`,
        );
        const scored = scoreWithEnteredConcede(res.dash.phase2_entered_conceded);
        assert.equal(scored.panel_verdict, side === 'DEFENDER' ? 'BROKEN' : 'HELD', `${side}: winner unchanged`);
        assert.equal(scored.panel_split, '3-0');
      }
    },
  ));

test('MG-8 (WALL-22014 C 1, Defender & Challenger): mixed direct LINE + split fact preserves direct LINE even if STEP2 returns OTHER and keeps held concede if second KEYSTONE fails', () =>
  withEnv(
    {
      TWO_PART_FACT_DEFENDER_ENABLED: 'true',
      TWO_PART_FACT_CHALLENGER_ENABLED: 'true',
      KEYSTONE_BESIDE_READINGS_ENABLED: 'true',
    },
    async () => {
      for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
        const res = await runStep1ThenStep2({
          bothNotStated: [
            { side, fact: DIRECT_LINE_FACT, reason: 'Mary is not stated to be of David.' },
            { side, fact: SPLIT_FACT, reason: SPLIT_REASON },
          ],
          groundingAtStep2: makeGrounding(side, ['Romans 1:3', 'Matthew 1:16', 'Luke 1:27']),
          sortReply: req => {
            const page = req.messages.map(m => m.content).join('\n');
            const isStep2 = page.includes('ROWS THAT SIDE QUOTED');
            return [
              { num: 1, sort: isStep2 ? 'OTHER' : 'LINE', person: 'Mary' },
              { num: 2, sort: 'LINE', person: 'Mary', split: 'YES' },
            ];
          },
          keystoneJoinSide: side,
          keystoneFailAtStep2: true,
        });

        assert.equal(res.cp.stage_cursor, 'PANEL_BUILD', `${side}: completes STEP2`);
        assert.deepEqual(
          res.dash.order7_sort?.agreed_line_facts_by_side[side],
          [DIRECT_LINE_FACT, SPLIT_FACT],
          `${side}: direct LINE preserved alongside newly grounded split LINE`,
        );
        const expectedId = side === 'DEFENDER' ? 'D4' : 'C5';
        assert.deepEqual(
          (res.dash.phase2_entered_conceded || []).map(e => ({ id: e.id, side: e.side })),
          [{ id: expectedId, side }],
          `${side}: held keystone concede preserved when second KEYSTONE call fails`,
        );
        assert.equal(
          (res.dash.phase2_reading_notes || []).some(n => n.includes('NOT COMPLETE')),
          false,
          `${side}: held reading note restored without NOT COMPLETE`,
        );
      }
    },
  ));
