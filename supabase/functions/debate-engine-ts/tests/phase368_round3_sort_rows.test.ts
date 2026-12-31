/**
 * BUG-TS93-3 (Walls 22192 E 3, 22220, 6): the sort after Round 3 runs before the check of the quotations, so it laid no row
 * and warned in every debate. With its setting on it lays the verses that the side quoted in its rounds, whole from the
 * King James text. The sort after Round 4 and its second look are not touched.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { READER_POSTURE_ACCEPT_LINE, resolveBadTestimonyDashboardConfig, type BadTestimonySide } from '../core/bad_testimony_dashboard.ts';
import { QUOTED_ROWS_LABEL, QUOTED_ROWS_UNAVAILABLE_WHY, ROUND3_SORT_ROWS_SWITCH, TWO_PART_FACT_SWITCH } from '../core/two_part_fact.ts';
import { runOrder7PostureAndSort } from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';

const SIDES: BadTestimonySide[] = ['DEFENDER', 'CHALLENGER'];
const TOPIC = 'Did Christ have a biological father?';
const FACT = "that Mary's flesh carries David's seed";
const KJV: Record<string, string> = {
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Luke 1:27': "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary.",
  'Matthew 1:16': 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.',
};
async function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void>): Promise<void> {
  const old = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  const put = (v: Record<string, string | undefined>) => { for (const [k, x] of Object.entries(v)) if (x === undefined) delete process.env[k]; else process.env[k] = x; };
  put(vars);
  try { await fn(); } finally { put(old); }
}
const settings = (on: BadTestimonySide[]): Record<string, string | undefined> => ({
  ...Object.fromEntries(SIDES.map(s => [TWO_PART_FACT_SWITCH[s], 'true'])),
  ...Object.fromEntries(SIDES.map(s => [ROUND3_SORT_ROWS_SWITCH[s], on.includes(s) ? 'true' : ''])),
});
const roundsOf = (side: BadTestimonySide, text: string) => ({ [side === 'DEFENDER' ? 'CR3' : 'DR3']: text });
const QUOTED = `[L1] Luke 1:27: "${KJV['Luke 1:27']}" [L3] Matthew 1:16: "${KJV['Matthew 1:16']}"`;

async function sortAfter3(side: BadTestimonySide, over: { rounds?: Record<string, string>; early?: boolean; readFails?: boolean; person?: string } = {}) {
  const warnings: string[] = [];
  const pages: string[] = [];
  const cp = {
    run_token: 'r3', request: { topic: TOPIC }, rounds: over.rounds ?? roundsOf(side, QUOTED), grounding_full: null,
    assume_check: { skipped: false, both_not_stated: [{ side, fact: FACT, premise_num: 1, reason: `[L1] Romans 1:3 "${KJV['Romans 1:3']}" | [L4] not said` }] },
  } as unknown as DebateCheckpoint;
  const layers = { l1: `Romans 1:3 "${KJV['Romans 1:3']}"`, l2: 'sperma G4690, seed', l3: `Luke 1:27 "${KJV['Luke 1:27']}"`, l4: 'The rows laid name the house and the person.', links: { l1: 'The row names the seed of David.', l2: 'The word is seed.', l3: 'The row names the house of David.' } };
  const transports = {
    db: { readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) => {
      if (over.readFails) throw new Error('no answer');
      return refs.map(r => ({ ...r, text: KJV[`${r.book} ${r.chapter}:${r.verse}`] }));
    } },
    llm: { call: async (req: LlmCallRequest) => {
      const sort = req.stage.startsWith('ORDER7_SORT_');
      if (sort) pages.push(req.messages.map(m => m.content).join('\n'));
      return { text: sort ? JSON.stringify({ items: [{ num: 1, sort: 'LINE', person: over.person ?? 'Mary', split: 'YES', layers, statement: 'The rows laid lead to this sort.' }] }) : READER_POSTURE_ACCEPT_LINE, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cached_tokens: 0, cache_write_tokens: 0, call_cost: 0, latency_ms: 1 };
    } },
  } as unknown as OrchestratorTransports;
  const cfg = { ...resolveBadTestimonyDashboardConfig(undefined, process.env as Record<string, string>), order7LayersEnforcementEnabled: true };
  const { order7Sort } = await runOrder7PostureAndSort({ cp, transports, cfg, addedCosts: [], warnings, ...(over.early === false ? {} : { beforeQuotationCheck: true }) });
  return { sort: order7Sort, warnings: warnings.join('\n'), page: pages[0] ?? '' };
}

for (const side of SIDES) {
  const other = SIDES.find(s => s !== side)!;
  test(`R3-1 ${side}: the sort after Round 3 lays the verses quoted in the rounds of that side, with no warning`, () => withEnv(settings([side]), async () => {
    const r = await sortAfter3(side);
    assert.ok(r.page.includes(QUOTED_ROWS_LABEL) && r.page.includes(KJV['Luke 1:27']) && r.page.includes(KJV['Matthew 1:16']));
    assert.equal(r.warnings.includes('could not be laid'), false, r.warnings);
    assert.equal(r.sort.quoted_rows_missing_sides, undefined);
    assert.deepEqual(r.sort.agreed_line_facts_by_side[side], [FACT]);
  }));

  test(`R3-2 ${side}: its setting off, or on for the other side alone, leaves the sort as before`, async () => {
    for (const on of [[], [other]] as BadTestimonySide[][]) {
      await withEnv(settings(on), async () => {
        const r = await sortAfter3(side);
        assert.equal(r.page.includes(QUOTED_ROWS_LABEL), false);
        assert.ok(r.warnings.includes('could not be laid'));
        assert.deepEqual(r.sort.quoted_rows_missing_sides, [side]);
        assert.deepEqual(r.sort.agreed_line_facts_by_side[side], []);
      });
    }
  });

  test(`R3-3 ${side}: a sort that is not the one after Round 3 still waits for the check of the quotations`, () => withEnv(settings(SIDES), async () => {
    const r = await sortAfter3(side, { early: false });
    assert.equal(r.page.includes(QUOTED_ROWS_LABEL), false);
    assert.deepEqual(r.sort.quoted_rows_missing_sides, [side]);
  }));

  test(`R3-4 ${side}: verses of the other side are not laid, a wrong person is refused, and a King James text that cannot be read still warns`, () => withEnv(settings(SIDES), async () => {
    const theirs = await sortAfter3(side, { rounds: roundsOf(other, QUOTED) });
    assert.equal(theirs.page.includes(QUOTED_ROWS_LABEL), false);
    const david = await sortAfter3(side, { person: 'David' });
    assert.deepEqual(david.sort.agreed_line_facts_by_side[side], []);
    assert.equal(david.sort.facts[0].terra_c?.split_refused?.why === QUOTED_ROWS_UNAVAILABLE_WHY, false);
    const lost = await sortAfter3(side, { readFails: true });
    assert.ok(lost.warnings.includes('could not be laid'));
    assert.deepEqual(lost.sort.quoted_rows_missing_sides, [side]);
  }));
}
