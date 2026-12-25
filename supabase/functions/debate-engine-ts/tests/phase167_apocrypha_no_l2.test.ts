import assert from 'node:assert/strict';
import test from 'node:test';
import { hasValidDecisionLayers, layersNotGiven, NO_L2_FOR_APOCRYPHA } from '../core/readers_layers_rule.ts';
import { findJudgeDecisionsMissingLayers } from '../core/verdict_ledger.ts';
import { fourLayersMessages } from '../orchestrator/four_layers_request.ts';

process.env.FOUR_LAYERS_REQUIRED_ENABLED = 'true';
const layers = (l1: string, l2: string) => ({ l1: `${l1} "the words of the verse"`, l2, l3: 'Genesis 4:1 "And Adam knew Eve his wife"', links: { l1: 'The verse says so.', l3: 'The row says the same.' }, l4: 'The step stands on both.' });

test('AP-1: an Apocrypha verse at l1 needs no l2; l1, l3, l4 and the links stay required; every other book needs its word', () => {
  for (const b of ['Sirach 25:24', 'Ecclesiasticus 25:24', 'Tobit 4:12', '2 Esdras 6:55', 'Wisdom 7:2', '1 Maccabees 2:50', 'Baruch 3:36', 'Judith 5:5', 'Susanna 1:3']) {
    for (const l2 of ['', 'NOT LAID']) {
      assert.deepEqual(layersNotGiven(layers(b, l2)), [], b);
      assert.equal(hasValidDecisionLayers(layers(b, l2), false), true, b);
      const led = (side: string) => ({ links: [{ id: side === 'DEFENDER' ? 'D1' : 'C1', side, status: 'STANDS', layers: layers(b, l2) }], answer_checks: [], collisions: [] }) as never;
      for (const side of ['DEFENDER', 'CHALLENGER']) assert.deepEqual(findJudgeDecisionsMissingLayers(led(side), { consequenceEnabled: true }), [], b);
    }
    assert.deepEqual(layersNotGiven({ ...layers(b, ''), l3: '' }).map(x => x.layer), ['l3']);
    assert.deepEqual(layersNotGiven({ ...layers(b, ''), l4: '' }).map(x => x.layer), ['l4']);
  }
  for (const b of ['Genesis 4:1', 'Esther 2:7', 'Ecclesiastes 1:1', 'Jeremiah 1:1', 'Daniel 3:1']) {
    assert.ok(layersNotGiven(layers(b, 'NOT LAID')).some(x => x.layer === 'l2'), b);
  }
  assert.ok(layersNotGiven(layers('Tobit 4:12 "x"; Genesis 4:17', '')).some(x => x.layer === 'l2'), 'one of the two has its words');
});

test('AP-2: the line stands in a request that names an Apocrypha verse, and in no other', async () => {
  const db = { readOriginalWords: async () => [], readLexiconWords: async () => [], readKjvRenderings: async () => [] } as never;
  const ask = async (v: string) => (await fourLayersMessages([{ role: 'user', content: `[CR1] ${v} "words". Give "l1", "l2", "l3".` }], db))[0].content;
  assert.ok((await ask('Tobit 4:12')).endsWith(NO_L2_FOR_APOCRYPHA));
  assert.ok(!(await ask('Genesis 4:1')).includes(NO_L2_FOR_APOCRYPHA));
});
