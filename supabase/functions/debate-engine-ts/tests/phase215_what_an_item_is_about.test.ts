/** What an item is about is never lost by a reply that leaves it out (Walls 19399 SW-3b, 19401 B 1). Both sides alike. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deriveSeatOutcome, mergeLedgerPreservingEarlierValidGrades, parseJudgeLedgerJson } from '../core/verdict_ledger.ts';

const LAYERS = { l1: 'Acts 2:30 "of the fruit of his loins"', l2: 'osphys, G3751, the loin', l3: 'Romans 1:3 "of the seed of David"', links: { l1: 'It names the loins.', l2: 'It is of the body.', l3: 'It says the same.' }, l4: 'The rows lead there.' };
const link = (side: string, n: number) => ({ id: `${side[0]}${n}`, side, num: n, claim: 'x', is_keystone: n === 3 });
const CHECKLIST: any = {
  defender_links: [1, 2, 3].map(n => link('DEFENDER', n)),
  challenger_links: [1, 2, 3].map(n => link('CHALLENGER', n)),
  pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:18', means: 'm' }, { id: 'V2', side: 'CHALLENGER', verse: 'Acts 2:30', means: 'm' }],
  collisions: [
    { id: 'P1', target_side: 'DEFENDER', def_link: 'D2', chal_link: null, premise: 1, verse: 'Matthew 1:18', verses: ['Matthew 1:18'] },
    { id: 'P2', target_side: 'CHALLENGER', def_link: null, chal_link: 'C2', premise: 2, verse: 'Acts 2:30', verses: ['Acts 2:30'] },
  ],
};
const sheet = (): any => ({
  links: [...CHECKLIST.defender_links, ...CHECKLIST.challenger_links].map((l: any) => ({ id: l.id, side: l.side, status: 'STANDS', ...(l.is_keystone ? { is_keystone: true } : {}), reason: 'r', layers: LAYERS })),
  answer_checks: CHECKLIST.pressed_verses.map((v: any) => ({ id: v.id, side: v.side, verse: v.verse, grade: 'MEETS', layers: LAYERS })),
  collisions: CHECKLIST.collisions.map((c: any) => ({ id: c.id, target_side: c.target_side, def_link: c.def_link, chal_link: c.chal_link, verse: c.verse, grade: 'STANDS', reason: 'r', layers: LAYERS })),
});

for (const listed of [CHECKLIST, null])
  for (const [side, d, v, p, other] of [['DEFENDER', 'D', 'V1', 'P1', 'chal'], ['CHALLENGER', 'C', 'V2', 'P2', 'def']] as const)
    test(`WL-1 ${side}, ${listed ? 'with' : 'without'} the checklist: a return with the grade alone keeps the side, the keystone, the link and the verse`, () => {
      const back = parseJudgeLedgerJson(JSON.stringify({
        links: [{ id: `${d}1`, status: 'UNFOOTED_L4', reason: 'n', layers: LAYERS }, { id: `${d}3`, status: 'CONCEDED', reason: 'n', layers: LAYERS }],
        answer_checks: [{ id: v, grade: 'MISSES', layers: LAYERS }],
        collisions: [{ id: p, grade: 'UNDERDETERMINED', reason: 'n', layers: LAYERS }],
      }), listed)!;
      const now = mergeLedgerPreservingEarlierValidGrades(sheet(), back)!;
      const at = (list: any[], id: string) => list.find(x => x.id === id);
      assert.deepEqual([at(now.links, `${d}1`).side, at(now.links, `${d}1`).status, at(now.links, `${d}3`).is_keystone], [side, 'UNFOOTED_L4', true]);
      const verse = side === 'DEFENDER' ? 'Matthew 1:18' : 'Acts 2:30';
      assert.deepEqual([at(now.answer_checks, v).side, at(now.answer_checks, v).verse, at(now.answer_checks, v).grade], [side, verse, 'MISSES']);
      const c = at(now.collisions, p);
      assert.deepEqual([c.target_side, side === 'DEFENDER' ? c.def_link : c.chal_link, c[`${other}_link`], c.verse, c.grade], [side, `${d}2`, null, verse, 'UNDERDETERMINED']);
      const out: any = deriveSeatOutcome(now);
      const [own, its] = side === 'DEFENDER' ? [out.def_links_summary, out.chal_links_summary] : [out.chal_links_summary, out.def_links_summary];
      assert.deepEqual([own.failed_links.sort(), own.open_links, its.failed_links, its.open_links], [[`${d}1`, `${d}3`], [`${d}2`], [], []]);
    });

test('WL-2: a whole sheet reads as before; the link of the other side is never filled in', () => {
  const s = sheet();
  const read = parseJudgeLedgerJson(JSON.stringify(s), CHECKLIST)!;
  for (const k of ['links', 'answer_checks', 'collisions'] as const) assert.deepEqual(JSON.parse(JSON.stringify(read[k])), s[k]);
  const both = JSON.parse(JSON.stringify(CHECKLIST));
  both.collisions[0].chal_link = 'C1';
  const c = parseJudgeLedgerJson(JSON.stringify({ ...s, collisions: [{ ...s.collisions[0], chal_link: null }] }), both)!.collisions[0];
  assert.deepEqual([c.def_link, c.chal_link], ['D2', null]);
});

for (const listed of [CHECKLIST, null])
  for (const [side, d, v, p, wrong] of [['DEFENDER', 'D', 'V1', 'P1', 'CHALLENGER'], ['CHALLENGER', 'C', 'V2', 'P2', 'DEFENDER']] as const)
    test(`WL-3 ${side}, ${listed ? 'with' : 'without'} the checklist: a blank, a dash or the other side in a return changes nothing of what the item is about (Wall 19418 B 3, B 4)`, () => {
      const whole = mergeLedgerPreservingEarlierValidGrades(sheet(), parseJudgeLedgerJson(JSON.stringify(sheet()), listed)!)!;
      for (const none of ['', '  ', 'null', 'NULL', '-', wrong]) {
        const link = none === wrong ? null : none;
        const back = parseJudgeLedgerJson(JSON.stringify({
          links: [{ id: `${d}1`, side: none, status: 'STANDS', reason: 'r', layers: LAYERS }, { id: `${d}3`, side: none, is_keystone: none, status: 'STANDS', reason: 'r', layers: LAYERS }],
          answer_checks: [{ id: v, side: none, verse: link, grade: 'MEETS', layers: LAYERS }],
          collisions: [{ id: p, target_side: none, def_link: link, chal_link: link, verse: link, grade: 'STANDS', reason: 'r', layers: LAYERS }],
        }), listed)!;
        const now = mergeLedgerPreservingEarlierValidGrades(sheet(), back)!;
        const bare = (x: any) => JSON.parse(JSON.stringify([x.links.map((l: any) => [l.id, l.side, l.is_keystone]), x.answer_checks.map((a: any) => [a.id, a.side, a.verse]), x.collisions.map((c: any) => [c.id, c.target_side, c.def_link, c.chal_link, c.verse])]));
        assert.deepEqual(bare(now), bare(whole), JSON.stringify(none));
        assert.deepEqual(deriveSeatOutcome(now), deriveSeatOutcome(whole), JSON.stringify(none));
        // A first sheet, with no earlier one, is held by the checklist.
        if (listed) assert.deepEqual([back.links[0].side, back.links[1].is_keystone, back.answer_checks[0].side, back.collisions[0].target_side, back.collisions[0].def_link ?? back.collisions[0].chal_link], [side, true, side, side, `${d}2`]);
      }
    });

for (const [side, i, wrong, own, other] of [['DEFENDER', 0, 'chal_link', 'def_link', 'C1'], ['CHALLENGER', 1, 'def_link', 'chal_link', 'D1']] as const)
  test(`WL-4 ${side}: a link of the other side on the earlier sheet is not brought back at a merge (Walls 19428 B, 19430 AG-4)`, () => {
    const was = sheet();
    was.collisions[i][wrong] = other;
    for (const none of [undefined, null, '', ' ', 'null', 'none', 'n/a', '-', '\u2014']) {
      const c = { id: was.collisions[i].id, grade: 'UNDERDETERMINED', reason: 'r', layers: LAYERS, [wrong]: none, [own]: none };
      const now = mergeLedgerPreservingEarlierValidGrades(was, parseJudgeLedgerJson(JSON.stringify({ links: [], answer_checks: [], collisions: [c] }), CHECKLIST)!)!;
      assert.deepEqual([now.collisions[i][own], now.collisions[i][wrong]], [`${side[0]}2`, null], String(none));
      const out: any = deriveSeatOutcome(now);
      assert.deepEqual((side === 'DEFENDER' ? out.chal_links_summary : out.def_links_summary).open_links, [], String(none));
    }
  });
