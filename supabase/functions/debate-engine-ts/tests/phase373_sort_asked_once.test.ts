/**
 * The sort of the facts is asked once, not three times (Walls 22279 B, 22282, 22283). The reading beside the closing check
 * lays the verses that the side quoted in its rounds, as the sort after Round 3 does. At the last reading it is looked at
 * again: the same page asks nobody, a page that the check of the quotations has changed is asked once more, and where that
 * check never came no split is taken, as before. Each seat by its own setting. The harness is that of phase356.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildKeystoneVsGrantsEntries,
  READER_POSTURE_ACCEPT_LINE,
  type BadTestimonySide,
} from '../core/bad_testimony_dashboard.ts';
import { QUOTED_ROWS_LABEL, ROUND3_SORT_ROWS_SWITCH, rowsFromRoundsAlone, TWO_PART_FACT_SWITCH } from '../core/two_part_fact.ts';
import { stageBadTestimonyDashboard, stageBadTestimonyDashboardStep2 } from '../orchestrator/stages_dashboard.ts';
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

async function withEnv(vars: Record<string, string>, fn: () => Promise<void>): Promise<void> {
  const prev = Object.keys(vars).map(k => [k, process.env[k]] as const);
  Object.assign(process.env, vars);
  try {
    await fn();
  } finally {
    for (const [k, v] of prev) if (v === undefined) delete process.env[k]; else process.env[k] = v;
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

const FACT = "that Mary's flesh carries David's seed";
const REASON = `[L1] Romans 1:3 "${KJV['Romans 1:3']}" | [L4] assigns David's seed to Mary`;
const QUOTED = `\n[L1] Luke 1:27: "${KJV['Luke 1:27']}" [L3] Matthew 1:16: "${KJV['Matthew 1:16']}"`;
/** All that each side quoted, in the order of its rounds, each found right. */
const REFS: Record<BadTestimonySide, string[]> = { DEFENDER: ['Luke 1:34', 'Luke 1:27', 'Matthew 1:16'], CHALLENGER: ['Romans 1:3', 'Luke 1:27', 'Matthew 1:16'] };

/** The rounds of the debate with the two verses quoted in Round 3 of this side. */
const roundsWith = (side: BadTestimonySide, text = QUOTED): Record<string, string> => {
  const key = side === 'DEFENDER' ? 'CR3' : 'DR3';
  return { ...ROUNDS, [key]: ROUNDS[key] + text };
};
const settings = (on: BadTestimonySide[]): Record<string, string> => ({
  ...Object.fromEntries(SIDES.map(s => [TWO_PART_FACT_SWITCH[s], 'true'])),
  ...Object.fromEntries(SIDES.map(s => [ROUND3_SORT_ROWS_SWITCH[s], on.includes(s) ? 'true' : 'false'])),
  KEYSTONE_BESIDE_READINGS_ENABLED: 'true',
  KEYSTONE_OWN_WORDS_CONCEDE_ENABLED: 'true',
  KEYSTONE_FROZEN_ENABLED: 'false',
  WITHDRAWN_STEP_DEFENDER_ENABLED: 'false',
  WITHDRAWN_STEP_CHALLENGER_ENABLED: 'false',
});
type Run = Awaited<ReturnType<typeof runStep1ThenStep2>>;
const sorts = (r: Run, step: string) => r.calls.filter(c => c.step === step && c.stage.startsWith('ORDER7_SORT_'));
const conceded = (r: Run) => (r.dash.phase2_entered_conceded || []).map(e => ({ id: e.id, side: e.side }));

for (const side of SIDES) {
  const other = SIDES.find(s => s !== side)!;
  const keystone = { id: side === 'DEFENDER' ? 'D4' : 'C5', side };
  const play = (over: Partial<Parameters<typeof runStep1ThenStep2>[0]> = {}) =>
    runStep1ThenStep2({
      bothNotStated: [{ side, fact: FACT, reason: REASON }],
      groundingAtStep2: makeGrounding(side, REFS[side]),
      sortReply: () => [{ num: 1, sort: 'LINE', person: 'Mary', split: 'YES' }],
      keystoneJoinSide: side,
      roundsOverride: roundsWith(side),
      ...over,
    });

  test(`SO-1 ${side}: the two readers are asked once, on the page with the verses, and that answer stands after the check`, () =>
    withEnv(settings([side]), async () => {
      const r = await play();
      assert.equal(sorts(r, 'STEP1').length, 2);
      for (const c of sorts(r, 'STEP1')) assert.ok(c.page.includes(QUOTED_ROWS_LABEL) && c.page.includes(KJV['Luke 1:27']) && c.page.includes(KJV['Matthew 1:16']));
      assert.equal(sorts(r, 'STEP2').length, 0);
      assert.equal(r.calls.filter(c => c.step === 'STEP2' && c.stage.startsWith('ORDER7_KEYSTONE_')).length, 0);
      assert.deepEqual(r.dash.order7_sort?.agreed_line_facts_by_side[side], [FACT]);
      assert.deepEqual(conceded(r), [keystone]);
      assert.equal(r.dash.order7_beside, undefined);
    }));

  test(`SO-2 ${side}: a check that changes the page has the readers asked once more, and the new answer stands over the first`, () =>
    withEnv(settings([side]), async () => {
      const before = `\n[L1] Luke 1:27: "${KJV['Luke 1:27']}" and "${KJV['Matthew 1:16']}" so it is written in Matthew 1:16.`;
      const r = await play({
        roundsOverride: roundsWith(side, before),
        sortReply: req => [{ num: 1, sort: req.messages.some(m => m.content.includes(KJV['Matthew 1:16'])) ? 'OTHER' : 'LINE', person: 'Mary', split: 'YES' }],
      });
      assert.equal(sorts(r, 'STEP1').length, 2);
      for (const c of sorts(r, 'STEP1')) assert.ok(c.page.includes(KJV['Luke 1:27']) && !c.page.includes(KJV['Matthew 1:16']));
      assert.deepEqual(r.afterStep1.bad_testimony_dashboard?.order7_beside?.order7Sort.agreed_line_facts_by_side[side], [FACT]);
      assert.equal(sorts(r, 'STEP2').length, 2);
      for (const c of sorts(r, 'STEP2')) assert.ok(c.page.includes(KJV['Matthew 1:16']));
      assert.deepEqual(r.dash.order7_sort?.agreed_line_facts_by_side[side], []);
      assert.deepEqual(conceded(r), []);
    }));

  test(`SO-3 ${side}: a check that takes a quotation away has the readers asked once more; the page never holds the wrong words, only the King James text`, () =>
    withEnv(settings([side]), async () => {
      const wrong = { items: REFS[side].map(ref => ({ ref, side, status: ref === 'Luke 1:27' ? 'DOES NOT MATCH' : 'MATCHES' })) };
      const r = await play({ groundingAtStep2: wrong, roundsOverride: roundsWith(side, QUOTED.replace('a virgin espoused', 'a maid promised')) });
      assert.deepEqual([sorts(r, 'STEP1').length, sorts(r, 'STEP2').length], [2, 2]);
      for (const c of r.calls.filter(x => x.stage.startsWith('ORDER7_SORT_'))) assert.ok(c.page.includes(KJV['Luke 1:27']) && !c.page.includes('a maid promised'));
      assert.deepEqual(r.dash.order7_sort?.agreed_line_facts_by_side[side], [FACT]);
    }));

  test(`SO-4 ${side}: where the check never came, no split is taken, as before`, () =>
    withEnv(settings([side]), async () => {
      const r = await play({ groundingAtStep2: null });
      assert.deepEqual(r.dash.order7_sort?.agreed_line_facts_by_side[side], []);
      assert.deepEqual(r.dash.order7_sort?.quoted_rows_missing_sides, [side]);
      assert.deepEqual(conceded(r), []);
    }));

  test(`SO-5 ${side}: its setting off, the other side's on, reads as before: no verse beside the closing check, asked again after it`, () =>
    withEnv(settings([other]), async () => {
      const r = await play();
      assert.equal(sorts(r, 'STEP1').some(c => c.page.includes(QUOTED_ROWS_LABEL)), false);
      assert.deepEqual([sorts(r, 'STEP1').length, sorts(r, 'STEP2').length], [2, 2]);
      assert.deepEqual(r.dash.order7_sort?.agreed_line_facts_by_side[side], [FACT]);
      assert.equal(rowsFromRoundsAlone([{ side }]), false);
      assert.equal(rowsFromRoundsAlone([{ side }, { side: other }]), true);
    }));
}
