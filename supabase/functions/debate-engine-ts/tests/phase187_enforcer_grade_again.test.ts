/** An Enforcer's item whose grade stands in the wrong field goes back once and is not lost (Wall 18994, 6 a; 19005 C 4). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { enforcerItemsWithoutGrade, filterCentralEnforcerReference, takeEnforcerGrades } from '../core/verdict_ledger.ts';
import { stageEnforcers } from '../orchestrator/stages_panel.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';

process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = 'true';
process.env.LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED = 'true';

const layers = {
  l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  l2: 'G4690 sperma: seed, offspring.',
  l3: 'Acts 2:30 "that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
  links: { l1: 'It names the seed of David.', l2: 'The word is offspring.', l3: 'It names the loins of David.' },
  l4: 'The seed of David stands on both rows.',
};
const D1 = { id: 'D1', kind: 'link', grade: 'STANDS', layers, reason: 'The rows name the seed.' };
const P5 = { id: 'P5', kind: 'UNDERDETERMINED', layers, reason: 'The rows name the seed.' };
const C2 = { id: 'C2', kind: 'link', grade: 'UNDERDETERMINED', layers, reason: 'The rows name the seed.' };
const line = 'Unrecognized collision grade "" on P5 (allowed: STANDS, DEFENDER_LINK_BROKEN, CHALLENGER_LINK_BROKEN, UNDERDETERMINED)';

test('the items without a readable grade are named with the line that a judge gets', () => {
  assert.deepEqual(enforcerItemsWithoutGrade([D1, P5, C2, null, 'x', { id: '' }]).map(x => x.id), ['P5', 'C2']);
  assert.equal(enforcerItemsWithoutGrade([P5])[0].line, line);
  assert.match(
    enforcerItemsWithoutGrade([{ id: 'CK', grade: 'UNDERDETERMINED' }])[0].line,
    /allowed: STANDS, NARROWED_SPARED, CONCEDED, UNFOOTED_L4\)$/,
  );
  assert.deepEqual(enforcerItemsWithoutGrade(undefined), []);
});

test('only the grades of the items asked for are taken; two different grades for one item are none', () => {
  const take = (...items: object[]) => takeEnforcerGrades([D1, P5, C2], { items }, ['P5', 'C2']) as any[];
  const got = take({ id: 'P5', grade: 'STANDS', reason: 'other' }, { id: 'D1', grade: 'CONCEDED' }, { id: 'C2', grade: 'MEETS' });
  assert.deepEqual(got, [D1, { ...P5, kind: 'collision', grade: 'STANDS' }, C2]);
  assert.deepEqual(filterCentralEnforcerReference(got).items.map(x => `${x.id}=${x.grade}`), ['D1=STANDS', 'P5=STANDS']);
  assert.deepEqual(take({ id: 'P5', grade: 'STANDS' }, { id: 'P5', grade: 'UNDERDETERMINED' })[1], P5);
  assert.deepEqual(takeEnforcerGrades([P5], null, ['P5']), [P5]);
});

const run = async (items: object[], again: string | Error) => {
  const seat = (name: string, model: string) => ({ seat: name, fam: 'openai', api_model: model, family: 'openai', active: true, can_judge: true });
  const cp: any = createInitialCheckpoint({ topic: 't', defender: { engine: 'claude', profile: 'plain' }, challenger: { engine: 'opus', profile: 'plain' }, run_token: 'T187' } as any);
  Object.assign(cp, {
    seats: { ...cp.seats, enforcer: seat('sol62', 'openai/gpt-6.2-sol'), judges: [seat('sol', 'openai/gpt-6.1-sol')], alternates: [] },
    model_catalog: [], rounds: { CR1: '## LINK 1: x\n[L4] a', DR1: '## LINK 1 (C1): y\n[L4] b' },
    canonical_checklist: { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] },
    panel_judgments: [{ seat: 'sol', fam: 'openai', api_model: 'openai/gpt-6.1-sol', role: 'panel', raw_text: '{}', removed: false, drv_items: [], verdict_ledger: { links: [{ id: 'D1', side: 'DEFENDER', status: 'STANDS' }], answer_checks: [], collisions: [] } }],
  });
  const asked: string[] = [];
  const llm = { async call(r: any) {
    if (r.stage !== 'WAVE_BJ_CENTRAL_ENFORCER_LAYERS_SENDBACK') return { text: JSON.stringify({ items }), finish_reason: 'stop' };
    asked.push(r.messages.at(-1).content);
    if (again instanceof Error) throw again;
    return { text: again, finish_reason: 'stop' };
  } };
  const after = await stageEnforcers(cp, { llm, db: { readVersesByRefs: async () => [], readOriginalWords: async () => [], readLexiconWords: async () => [] } } as any);
  const note = after.enforcer_log.map(l => l.cure_reason || '').join(' ');
  return { asked, note, items: (after.central_enforcer_ref?.items || []).map(x => `${x.id}=${x.grade}`) };
};

test('one send-back, and the item is entered with the grade given', async () => {
  const { asked, items, note } = await run([D1, P5], '{"items":[{"id":"P5","grade":"UNDERDETERMINED"}]}');
  assert.deepEqual(asked, [`${line}\nGive \`grade\` for each: {"items":[{"id":"P5","grade":"..."}]}`]);
  assert.deepEqual(items, ['D1=STANDS', 'P5=UNDERDETERMINED']);
  assert.doesNotMatch(note, /grade_not_readable/);
});

test('missing layers and a missing grade go back in one call', async () => {
  const { asked, items } = await run([{ ...D1, layers: undefined }, P5], JSON.stringify({ 'items[0]': { layers }, items: [{ id: 'P5', grade: 'STANDS' }] }));
  assert.equal(asked.length, 1);
  assert.match(asked[0], /The decisions are: items\[0\]\.[\s\S]+\n\nUnrecognized collision grade "" on P5/);
  assert.doesNotMatch(asked[0], /nothing else|Do not add, change or take back a decision/, 'the grade is asked for beside the layers (Wall 19729 A 4)');
  assert.deepEqual(items, ['D1=STANDS', 'P5=STANDS']);
});

test('no grade again, or a failed call: the item is left out as before, and the log names it', async () => {
  for (const again of ['{"items":[{"id":"P5","kind":"UNDERDETERMINED"}]}', 'no json', new Error('504')]) {
    const { items, note } = await run([D1, P5], again);
    assert.deepEqual(items, ['D1=STANDS']);
    assert.match(note, /grade_not_readable=\[P5\]/);
  }
});

test('where every grade can be read, nothing goes back', async () => {
  assert.deepEqual((await run([D1], '')).asked, []);
});
