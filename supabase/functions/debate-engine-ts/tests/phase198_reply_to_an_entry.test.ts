/** What a side replies to an entry: not counted as the line laid again, and kept where neither reader took it (Walls 19203 D 1, 19222 D, 19223 B). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyP5ResponseUpdates } from '../core/bad_testimony_dashboard.ts';
import { answerRefusedLine } from '../core/entry_reply.ts';
import { lineQuestion } from '../core/override_approval.ts';
import { entryOf } from '../orchestrator/override_approval.ts';
// `fails` alone is tested here; the two fields beside it have their own settings and stand in phase329.
for (const side of ['DEFENDER', 'CHALLENGER']) for (const k of ['READ_TOGETHER', 'GROUND']) process.env[`ANSWER_${k}_${side}_ENABLED`] = 'false';

async function on<T>(name: string, f: () => T | Promise<T>, value = 'true'): Promise<T> {
  const was = process.env[name];
  process.env[name] = value;
  try {
    return await f();
  } finally {
    if (was === undefined) delete process.env[name];
    else process.env[name] = was;
  }
}
const LINE = 'So the act falls within the espousal of the two.';
const STEP = 'The act that brings the flesh to the child therefore belongs before the taking.';
const ROWS = '[L1] Romans 1:3: "made of the seed of David according to the flesh"\n[L3] Matthew 1:24: "and took unto him his wife"';
const REPLY = `**Entry on my line:** "${LINE}"\n\n**ANSWERED.** The line stood on these layers.\n\n${ROWS}\n[L4] ${STEP}`;
const LAYERS = { l1: 'a', l2: 'b', l3: 'c', l4: 'd' };
/** The layer that a refusal names (switch REFUSED_ANSWER_NAMES_LAYER_ENABLED, tested in phase224). */
const FAILS = { layer: 'Romans 1:3', words: 'made of the seed of David' };
const SIDES = [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const;
const entry = (side: string, p: string, over = {}): any => ({
  num: 6, side, round: `${p}3`, entered_after_round: 3, line_pos_in_round: 0, link_id: null, quote: LINE, class: 'CLASS 1', card: { establishment: 'x' }, status: 'OPEN', count: 1,
  laid_in_rounds: [`${p}3`], laid_quotes: [LINE], ...over,
});
const none = (laid_quote: string | null, over = {}): any => ({
  num: 6, laid_again: laid_quote ? 'YES' : 'NO', laid_quote, response: 'NONE', layers_round: null, response_quote: null, carries: 'NOT CARRIED', why: 'the rows do not state the act', layers: LAYERS, fails: FAILS, ...over,
});

for (const [side, p] of SIDES) {
  const read = (text: string, a: any, b: any = a, e = entry(side, p)) => applyP5ResponseUpdates([e], [a], [b], 4, { [`${p}1`]: '[L4] First.', [`${p}3`]: LINE, [`${p}4`]: text } as any)[0];

  test(`P198-1 ${side}: words of the reply to the entry are not the line laid again; the same words elsewhere are`, () => on('ANSWER_NOT_LAID_AGAIN_ENABLED', () => {
    const text = `## Links\n\n${REPLY}\n\n## Next part\n\nOther words.`;
    assert.equal(read(text, none(STEP)).count, 1);
    assert.equal(read(text, none(LINE)).count, 1, 'the entry quoted in the reply');
    assert.equal(read(text.replace(/\n/g, '\r\n'), none(`[L4] ${STEP}`), none('The act that brings the flesh ... belongs before the taking')).count, 1);
    // The reply in one block, and the step relied on in another.
    const both = `${text}\n[L4] ${STEP}`;
    assert.deepEqual([read(both, none(STEP)).count, read(both, none(STEP)).laid_in_rounds], [2, [`${p}3`, `${p}4`]]);
    assert.equal(read(text, none('Other words.')).count, 2);
    // Laid again with no reply; and ANSWERED over a bare repeat, with no layers, or with one.
    assert.equal(read(`## Links\n\n[L4] ${LINE}`, none(LINE)).count, 2);
    assert.equal(read(`**Entry:** "${LINE}"\n**ANSWERED.** ${LINE}`, none(LINE)).count, 2);
    assert.equal(read(REPLY.replace(/\[L3\][^\n]*\n/, ''), none(STEP)).count, 2);
  }));

  test(`P198-2 ${side}: with the switch off the count is as before`, () => on('ANSWER_NOT_LAID_AGAIN_ENABLED', () => assert.equal(read(REPLY, none(STEP)).count, 2), 'false'));

  test(`P198-3 ${side}: a reply that neither reader takes is kept with both reasons; it changes no status and no count`, () => on('REFUSED_ANSWER_KEPT_ENABLED', () => {
    const a = none(null, { why: 'No row states the act.' });
    const b = none(null, { why: 'It needs the answer first.' });
    const kept = read(`## Links\n\n${REPLY}`, a, b);
    assert.deepEqual([kept.status, kept.count, kept.answer_refused!.round, kept.answer_refused!.words, kept.answer_refused!.backup.layers], ['OPEN', 1, `${p}4`, REPLY, LAYERS]);
    const line = answerRefusedLine(kept.answer_refused!);
    assert.ok(line.startsWith(`ITS SIDE REPLIED IN [${p}4]: "**Entry on my line:**`) && line.includes(STEP));
    assert.ok(line.endsWith('". NOT TAKEN BY THE DASHBOARD ADMIN: No row states the act. NOT TAKEN BY THE BACKUP: It needs the answer first.'));
    // A reply in another form: the words that a reader gave. No words at all: no reply is claimed.
    const other = read('[L4] I hold it still, for the row says so.', none(null, { response_quote: 'I hold it still, for the row says so.' }), b);
    assert.match(answerRefusedLine(other.answer_refused!), /REPLIED IN \[.R4\]: "I hold it still, for the row says so\."/);
    const nothing = read('[L4] Of another matter.', a, b);
    assert.equal(answerRefusedLine(nothing.answer_refused!), 'NO REPLY FOUND TO THIS LINE.');
    // The line laid again with no reply to the entry: the words laid again are no reply (Wall 19231 A 1).
    const again = read(`## Links\n\n[L4] ${LINE}`, none(LINE), none(LINE));
    assert.deepEqual([again.count, again.answer_refused!.words, answerRefusedLine(again.answer_refused!)], [2, null, 'NO REPLY FOUND TO THIS LINE.']);
    // Each reason ends with one point.
    const ends = answerRefusedLine(read(REPLY, none(null, { why: 'No row states the act' }), none(null, { why: 'The row says "in time past."' })).answer_refused!);
    assert.ok(ends.endsWith('ADMIN: No row states the act. NOT TAKEN BY THE BACKUP: The row says "in time past."'), ends);
    // The line laid again beside a reply is counted, and the reply is kept.
    const both = read(`${REPLY}\n\n## Next\n\n[L4] ${LINE} It stands.`, none(`${LINE} It stands.`));
    assert.deepEqual([both.count, both.answer_refused!.words], [2, REPLY]);
    // A round with no reply does not wipe out the reply of the round before.
    assert.equal(read('[L4] Of another matter.', a, b, kept).answer_refused!.words, REPLY);
  }));

  test(`P198-4 ${side}: taken by one or by both, or withdrawn, nothing is kept`, () => on('REFUSED_ANSWER_KEPT_ENABLED', () => {
    const yes = none(null, { response: 'ANSWERED', layers_round: `${p}3`, response_quote: LINE, carries: 'both rows lead there' });
    const e = entry(side, p, { answer_refused: { round: `${p}4`, words: 'x', admin: { reason: 'y' }, backup: { reason: 'z' } } });
    const one = read(REPLY, yes, none(null), e);
    assert.deepEqual([one.status, one.answer_refused], ['DISPUTED', undefined]);
    const two = read(REPLY, yes, yes, e);
    assert.deepEqual([two.status, two.count, two.answer_refused], ['ANSWERED', 0, undefined]);
    const gone = none(null, { response: 'WITHDRAWN', response_quote: 'I withdraw it.' });
    assert.deepEqual([read(REPLY, gone, gone, e).status, read(REPLY, gone, gone, e).answer_refused], ['WITHDRAWN', undefined]);
    // Both say ANSWERED and the code finds no such layers: neither is taken, and the line says why.
    const unproved = none(null, { response: 'ANSWERED', layers_round: `${p}3`, response_quote: 'words of no round at all', carries: 'so it is' });
    assert.match(answerRefusedLine(read(REPLY, unproved).answer_refused!), /The layers it names were not found in an earlier round\./);
  }));

  test(`P198-5 ${side}: the approvers read it under the later answer; off, nothing is kept`, async () => {
    const kept = await on('REFUSED_ANSWER_KEPT_ENABLED', () => read(REPLY, none(null)));
    const of = (e: any) => entryOf({ side, id: `${p === 'CR' ? 'D' : 'C'}1`, source: 'COUNT', line_nums: [6] } as any, { phase2_ledger: [e], page: [] } as any).counted[0];
    const line = of({ ...kept, count: 1 });
    assert.equal(line.refused, answerRefusedLine(kept.answer_refused!));
    const q = lineQuestion({ topic: 't', side, sideAnswer: 'YES', otherSideAnswer: 'NO', keystone: 'k', line, item: { num: 6, line: 'x', layers: LAYERS } as any, blocks: [LINE], answered: 'NONE', before: [], verses: [] }, { kjv: [], original_words: [], lexicon_words: [] } as any);
    assert.ok(q.text.includes(`LATER ANSWER TO THE ENTRY:\nNONE\n\n${line.refused}`));
    assert.equal(await on('REFUSED_ANSWER_KEPT_ENABLED', () => read(REPLY, none(null)).answer_refused, 'false'), undefined);
  });
}
