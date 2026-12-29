/** Phase 296 -- the bad testimony of a side whose keystone is NULL reaches the judges (Worker_E, Wall 20798). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildKeystoneVsGrantsEntries, collectPageNumberedItems, evaluatePhase1DashboardOutcome, extractDashboardSignOffFromReply, formatDashboardPartABlock,
  getRequiredDashboardSignOffIds, keystonesToRead, lastPartANumber, resolveBadTestimonyDashboardConfig, withNullSides,
} from '../core/bad_testimony_dashboard.ts';
import type { BadTestimonyDashboardState } from '../core/bad_testimony_dashboard.ts';
import { KEYSTONE_NONE_LINE, KEYSTONE_NULL_LINE } from '../core/verdict_ledger.ts';
import type { LedgerSide, NullKeystone } from '../core/verdict_ledger.ts';

process.env.KEYSTONE_FROZEN_ENABLED = 'true';
const SIDES = [{ d: 'D', up: 'DEFENDER', other: 'CHALLENGER' }, { d: 'C', up: 'CHALLENGER', other: 'DEFENDER' }] as const;
const chain = (d: string): string => `DECLARED CHAIN\n${d}1: The first claim of ${d}. [L1] Romans 1:3\n${d}2: KEYSTONE: The keystone of ${d} stands. Footing: [L1] Romans 1:3`;
const ROUNDS = {
  CR1: chain('D'), DR1: chain('C'),
  CR3: 'The Challenger contradicts itself on C2: "The keystone of C stands." and "I grant the keystone of C."\nI grant that the keystone of D is an inference.',
  DR3: 'The Defender contradicts itself on D2: "The keystone of D stands." and "I grant the keystone of D."\nI grant that the keystone of C is an inference.',
};
const entry = (num: number, side: LedgerSide, link: string) => ({
  num, side, round: side === 'DEFENDER' ? 'CR2' : 'DR2', entered_after_round: 2, line_pos_in_round: num, link_id: link, quote: `Bad line ${num} of ${side}.`, class: 'CLASS 1',
  card: { l1_verse: 'Romans 1:3', l2_lexicon: {}, l3_support: 'Luke 1:32', establishment: '' }, status: 'OPEN', count: 1, laid_in_rounds: [side === 'DEFENDER' ? 'CR2' : 'DR2'], laid_quotes: [],
});
const LEDGER = (['DEFENDER', 'CHALLENGER'] as const).flatMap((s, i) => [1, 2, 3].map(n => entry(i * 3 + n, s, `${s[0]}1`)));
const stateWith = (nulls: NullKeystone[], ledger: unknown[] = LEDGER): BadTestimonyDashboardState => ({
  enabled: true, config: resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true, readingsEnabled: true, concedeByCountEnabled: true, acknowledgmentEnabled: true } as never),
  keystone_grants_entries: withNullSides(nulls, buildKeystoneVsGrantsEntries(ROUNDS)), phase2_ledger: ledger, final_entries: [], warnings: [], sign_offs: [],
  phase2_entered_conceded: (['DEFENDER', 'CHALLENGER'] as const).map((side, i) => ({ side, id: `${side[0]}1`, source: 'COUNT', line_nums: [1, 2, 3].map(n => i * 3 + n) })), facts_marked_not_stated: ['DEFENDER: A fact of the Defender.', 'CHALLENGER: A fact of the Challenger.'],
}) as unknown as BadTestimonyDashboardState;
const partOf = (page: string, side: string): string => {
  const [a, b] = [page.indexOf('\nDEFENDER KEYSTONE\n'), page.indexOf('\nCHALLENGER KEYSTONE\n')];
  return side === 'DEFENDER' ? page.slice(a, b) : page.slice(b);
};
const numbers = (page: string): number[] => [...page.matchAll(/^(?:CHARGE )?(\d+)(?:\. |$)/gm)].map(m => Number(m[1]));

test('P296-1: the side of a NULL keystone has its line, its bad testimony, its count and its concede on the page, and no line of its keystone', () => {
  const sound = formatDashboardPartABlock(stateWith([]), 'judge');
  for (const s of SIDES) for (const [nulls, line] of [[{ side: s.up, ids: [`${s.d}2`] }, KEYSTONE_NULL_LINE], [{ side: s.up, ids: [], none_declared: true }, KEYSTONE_NONE_LINE]] as const) {
    const page = formatDashboardPartABlock(stateWith([nulls as unknown as NullKeystone]), 'judge');
    const own = partOf(page, s.up);
    assert.ok(own.startsWith(`\n${s.up} KEYSTONE\n${line}\n`), own.slice(0, 300));
    for (const n of [1, 2, 3]) assert.ok(own.includes(`Bad line ${n + (s.up === 'CHALLENGER' ? 3 : 0)} of ${s.up}.`));
    assert.match(own, new RegExp(`COUNT: 3 of 2 allowed\\nENTERED CONCEDED: LINK ${s.d}1, by lines \\d+, \\d+, \\d+`));
    assert.ok(own.includes(`A fact of the ${s.up === 'DEFENDER' ? 'Defender' : 'Challenger'}.`));
    assert.ok(!/ITS OWN WORDS OF GRANT|LINES THE OTHER SIDE CALLS|ITS KEYSTONE STATED LATER|NOT FOUND IN ROUND 1/.test(own));
    // The other side's own part differs in nothing but its numbers.
    const plain = (t: string): string => t.replace(/\d+/g, 'n').trim();
    assert.equal(plain(partOf(page, s.other)), plain(partOf(sound, s.other)));
  }
});

test('P296-2: both NULL: the page is printed, and the judges are asked for the numbers that stand on it, and no other', () => {
  for (const nulls of [[], ...SIDES.map(s => [{ side: s.up, ids: [`${s.d}2`] }]), ...SIDES.map(s => [{ side: s.up, ids: [], none_declared: true }]), SIDES.map(s => ({ side: s.up, ids: [`${s.d}2`] })), SIDES.map(s => ({ side: s.up, ids: [], none_declared: true }))] as NullKeystone[][]) {
    const state = stateWith(nulls);
    const page = formatDashboardPartABlock(state, 'judge');
    const items = collectPageNumberedItems(state);
    assert.ok(page.startsWith('THE POSITIONS'));
    assert.deepEqual(numbers(page).sort((a, b) => a - b), items.all_items.map(i => i.num).sort((a, b) => a - b));
    assert.equal(new Set(numbers(page)).size, numbers(page).length, 'each number stands once');
    assert.equal(items.all_items.filter(i => i.kind === 'BAD_TESTIMONY').length, 6);
    assert.deepEqual(items.all_items.filter(i => i.kind === 'KEYSTONE').map(i => i.side), SIDES.map(s => s.up).filter(up => !nulls.some(k => k.side === up)));
  }
});

test('P296-3: no reader gets a NULL keystone, no judge must sign for it, and it is no keystone "not found"', () => {
  for (const s of SIDES) {
    const state = stateWith([{ side: s.up, ids: [`${s.d}2`] }], []);
    assert.deepEqual(keystonesToRead(state.keystone_grants_entries).map(k => k.side), [s.other]);
    assert.equal(lastPartANumber(state.keystone_grants_entries) >= lastPartANumber(keystonesToRead(state.keystone_grants_entries)), true);
    const own = state.keystone_grants_entries.find(k => k.side === s.up)!;
    assert.deepEqual([own.grants, own.opponent_contradiction_charges, own.later_restated_keystone_lines, own.keystone_line], [[], [], [], '']);
    assert.deepEqual(evaluatePhase1DashboardOutcome(state, []).not_tested_sides, []);
    assert.notEqual(extractDashboardSignOffFromReply('x', 'sol', 'judge', 'made', 'made', state, false, 'PART_A').status, 'NOT_TESTED');
    assert.ok(getRequiredDashboardSignOffIds(state, 'PART_A').every(id => !id.includes('undefined')));
  }
});

test('P296-4: where none was declared, a charge on the last link stands under OTHER CHARGES; without a NULL side nothing changes', () => {
  const made = buildKeystoneVsGrantsEntries(ROUNDS);
  assert.deepEqual(withNullSides([], made), made);
  const charge = { num: 40, quote: 'A charge on the last link.', round: 'CR3', rounds: ['CR3'], verified_source_lines: [] };
  for (const s of SIDES) {
    const laid = made.map(e => (e.side === s.up ? { ...e, opponent_contradiction_charges: [charge] } : e)) as never;
    const of = (n: NullKeystone) => withNullSides([n], laid).find(e => e.side === s.up)!.other_link_charges.some(c => c.num === 40);
    assert.deepEqual([of({ side: s.up, ids: [], none_declared: true }), of({ side: s.up, ids: [`${s.d}2`] })], [true, false]);
  }
});
