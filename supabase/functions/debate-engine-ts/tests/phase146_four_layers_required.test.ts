/**
 * Operator, 19:07 CST 12-24: "the 4 Layers are requirements". A decision that leaves one layer blank is sent back once,
 * then not entered. 19:13 CST: "You cannot skip a step to create or establish a L4 ... to argue, you need to argue from
 * 2 of those lower layers." So no mark stands in place of a layer, and links from two layers are enough. No model is
 * called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  blankGrantLayersLine,
  blankLayersLine,
  fourLayersRequired,
  hasValidDecisionLayers,
  hasValidGrantLayers,
  layersLeftBlank,
  listDecisionsWithoutLayers,
} from '../core/readers_layers_rule.ts';
import { findJudgeDecisionsMissingLayers, hasFourValidLayers, type VerdictLedger } from '../core/verdict_ledger.ts';
import { hasValidOrder7Layers, parseOrder7LayersObj } from '../core/bad_testimony_dashboard.ts';

const SW = 'FOUR_LAYERS_REQUIRED_ENABLED';
function withSwitch(on: boolean, fn: () => void) {
  const prev = process.env[SW];
  process.env[SW] = on ? 'true' : 'false';
  try {
    fn();
  } finally {
    prev === undefined ? delete process.env[SW] : (process.env[SW] = prev);
  }
}
const FULL = {
  l1: 'Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
  l2: 'karpos (G2590), fruit',
  l3: 'Romans 1:3 "made of the seed of David according to the flesh;"',
  links: { l1: 'The row names his loins.', l2: 'The word is fruit.', l3: 'The row names the seed.' },
  l4: 'The link stands on the seed of David.',
};
const less = (k: string, v?: string) => {
  const { [k]: _, ...rest } = FULL as any;
  const { [k]: __, ...links } = FULL.links as any;
  return { ...rest, links, ...(v === undefined ? {} : { [k]: v }) };
};
const all = (ly: any) => [hasFourValidLayers(ly, { requireLinks: true }), hasValidDecisionLayers(ly, true)];

test('FL-1: one lower layer left out, empty, or filled with NONE passes today and fails with the rule; the four pass', () => {
  assert.equal(fourLayersRequired({}), false);
  for (const k of ['l1', 'l2', 'l3']) {
    for (const v of [undefined, '', ' ', 'NONE', 'N/A', '--']) {
      withSwitch(false, () => assert.deepEqual(all(less(k, v)), [true, true], `${k} ${v}`));
      withSwitch(true, () => {
        assert.deepEqual(all(less(k, v)), [false, false], `${k} ${v}`);
        assert.deepEqual(layersLeftBlank(less(k, v)), [k]);
      });
    }
  }
  withSwitch(true, () => {
    assert.deepEqual(all(FULL), [true, true]);
    assert.deepEqual(layersLeftBlank(undefined), ['l1', 'l2', 'l3', 'l4']);
  });
});

test('FL-2: no mark stands in place of a layer: NOT LAID, NONE and NO VERSE are blanks', () => {
  withSwitch(true, () => {
    for (const v of ['NOT LAID', 'Not laid.', 'NOT LAID (no Hebrew in the record)']) {
      assert.deepEqual(all(less('l2', v)), [false, false], v);
      assert.deepEqual(layersLeftBlank(less('l2', v)), ['l2'], v);
    }
    assert.deepEqual(all(less('l3', 'NOT LAID')), [false, false]);
    assert.deepEqual(all(less('l1', 'NOT LAID')), [false, false]);
    assert.deepEqual(layersLeftBlank({ ...FULL, l1: 'NO VERSE [DR2] "I grant that a man was the father"' }), ['l1']);
  });
});

test('FL-3: links from two of the three lower layers are enough, whichever two; from one they are not', () => {
  for (const out of ['l1', 'l2', 'l3']) {
    const { [out]: _, ...two } = FULL.links as any;
    withSwitch(false, () => assert.deepEqual(all({ ...FULL, links: two }), [false, false], out));
    withSwitch(true, () => {
      assert.deepEqual(all({ ...FULL, links: two }), [true, true], out);
      assert.deepEqual(all({ ...FULL, links: { [out]: (FULL.links as any)[out] } }), [false, false], out);
    });
  }
});

test('FL-4: the grants list, with its last line in the send-back', () => {
  const g = { l1: FULL.l1, l2: '', l3: FULL.l3, links: 'L1: The row names his loins. L3: The row names the seed.', l4: FULL.l4 };
  withSwitch(false, () => assert.equal(hasValidGrantLayers(g), true));
  withSwitch(true, () => {
    assert.equal(hasValidGrantLayers(g), false);
    assert.equal(hasValidGrantLayers({ ...g, l2: 'NOT LAID' }), false);
    assert.equal(hasValidGrantLayers({ ...g, l2: FULL.l2 }), true);
    const text = `GRANT-LEDGER: x\nLAYERS: [L1] ${FULL.l1} | [L2] | [L3] ${FULL.l3} | [LINKS] ${g.links} | [L4] ${FULL.l4}\nGRANT-LEDGER: y`;
    assert.equal(blankGrantLayersLine(text, ['grant line 1', 'grant line 2']), '\nLeft blank: grant line 1: l2; grant line 2: l1, l2, l3, l4.');
  });
});

test('FL-5: a reader or enforcer reply: the decision goes back by its ID with the blank layer named; both sides alike', () => {
  for (const side of ['DEFENDER', 'CHALLENGER']) {
    const obj = { entries: [{ side, class: 'CLASS 2', layers: FULL }, { side, class: 'CLASS 2', layers: less('l3') }], unequal: 'NO', unequal_layers: less('l2') };
    withSwitch(false, () => {
      assert.deepEqual(listDecisionsWithoutLayers(obj), []);
      assert.equal(blankLayersLine(obj, ['entries[1]']), '');
    });
    withSwitch(true, () => {
      const ids = listDecisionsWithoutLayers(obj);
      assert.deepEqual(ids, ['entries[1]', 'unequal']);
      assert.equal(blankLayersLine(obj, ids), '\nLeft blank: entries[1]: l3; unequal: l2.');
    });
  }
});

test("FL-6: a judge's sheet: the grade with a blank layer goes back by name, on both sides", () => {
  const ledger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', layers: FULL },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', layers: less('l2') },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', layers: less('l3') },
      { id: 'C2', side: 'CHALLENGER', status: 'STANDS', layers: less('l2', 'NOT LAID') },
      { id: 'C3', side: 'CHALLENGER', status: 'STANDS', layers: { ...FULL, links: { l1: FULL.links.l1, l3: FULL.links.l3 } } },
    ],
    answer_checks: [],
    collisions: [],
  } as unknown as VerdictLedger;
  const run = () => findJudgeDecisionsMissingLayers(ledger, { consequenceEnabled: true });
  withSwitch(true, () => {
    const m = run();
    assert.deepEqual(m.map(x => [x.id, x.codes, x.reason]), [
      ['D2', ['LAYER_LEFT_BLANK'], 'left blank: `l2`'],
      ['C1', ['LAYER_LEFT_BLANK'], 'left blank: `l3`'],
      ['C2', ['LAYER_LEFT_BLANK'], 'left blank: `l2`'],
    ]);
  });
});

test('FL-7: the two calls on the keystone: a blank is no longer printed as NOT LAID by code; the mark itself stands', () => {
  withSwitch(false, () => assert.equal(hasValidOrder7Layers(parseOrder7LayersObj(less('l2'))), true));
  withSwitch(true, () => {
    assert.equal(hasValidOrder7Layers(parseOrder7LayersObj(less('l2'))), false);
    assert.equal(hasValidOrder7Layers(parseOrder7LayersObj(less('l2', 'NOT LAID'))), true);
    assert.equal(hasValidOrder7Layers(parseOrder7LayersObj(FULL)), true);
  });
});

test('FL-8: the link question: LEADS copies the layers of the side, so a layer the side left out sends no reader back', () => {
  withSwitch(true, () => {
    assert.equal(hasValidDecisionLayers(less('l2'), false, true), true);
    assert.equal(hasValidDecisionLayers(less('l2'), false), false);
    assert.equal(hasValidDecisionLayers({ ...less('l2'), l3: '' }, false, true), false);
  });
});
