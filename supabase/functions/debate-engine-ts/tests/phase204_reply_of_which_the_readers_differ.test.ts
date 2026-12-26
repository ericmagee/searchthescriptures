/** A reply that one reader takes and the other does not is kept, with what each took; words that are no reply are not printed as one (Walls 19274 fault 6, M6, M7; 19282 points 6, 8). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyP5ResponseUpdates, buildStudentBadTestimonyReportJson } from '../core/bad_testimony_dashboard.ts';
import { answerRefusedLine, refusedLineOf } from '../core/entry_reply.ts';
import { entryOf } from '../orchestrator/override_approval.ts';

process.env.REFUSED_ANSWER_KEPT_ENABLED = 'true';
const LINE = 'So the act falls within the espousal of the two.';
const LAYERS = { l1: 'a', l2: 'b', l3: 'c', l4: 'd' };

for (const [side, p] of [['DEFENDER', 'CR'], ['CHALLENGER', 'DR']] as const) {
  const REPLY = `**Entry on my [${p}3] line:** "${LINE}"\n\nI withdraw it.`;
  const entry = (over = {}): any => ({ num: 6, side, round: `${p}3`, entered_after_round: 3, line_pos_in_round: 0, link_id: null, quote: LINE, class: 'CLASS 1', card: { establishment: 'x' }, status: 'OPEN', count: 1, laid_in_rounds: [`${p}3`], laid_quotes: [LINE], ...over });
  const says = (response: string, over = {}): any => ({ num: 6, laid_again: 'NO', laid_quote: null, response, layers_round: null, response_quote: null, carries: 'NOT CARRIED', why: `it says ${response.toLowerCase()}`, layers: LAYERS, ...over });
  const read = (a: any, b: any, text = REPLY, e = entry()) => applyP5ResponseUpdates([e], [a], [b], 4, { [`${p}1`]: '[L4] First.', [`${p}2`]: '[L4] In the second round.', [`${p}3`]: LINE, [`${p}4`]: text } as any)[0];

  test(`P204-1 ${side}: one reader takes the reply, the other does not: the reply is kept, with what each took`, () => {
    for (const took of ['WITHDRAWN', 'NARROWED']) {
      const a = read(says(took), says('NONE'));
      assert.deepEqual([a.status, a.count], ['OPEN', 1]);
      assert.equal(refusedLineOf(a), `ITS SIDE REPLIED IN [${p}4]: "**Entry on my [${p}3] line:** "${LINE}" I withdraw it.". TAKEN BY THE DASHBOARD ADMIN AS ${took}: it says ${took.toLowerCase()}. NOT TAKEN BY THE BACKUP: it says none.`);
      const b = read(says('NONE'), says(took));
      assert.match(refusedLineOf(b)!, new RegExp(`NOT TAKEN BY THE DASHBOARD ADMIN: it says none\\. TAKEN BY THE BACKUP AS ${took}: `));
    }
    const shown = read(says('LAYERS SHOWN', { carries: 'both rows lead there' }), says('ANSWERED', { layers_round: `${p}3`, response_quote: 'words of no round', carries: 'so it is' }));
    assert.match(refusedLineOf(shown)!, /TAKEN BY THE DASHBOARD ADMIN AS LAYERS SHOWN: .* NOT TAKEN BY THE BACKUP: it says answered\. The layers it names were not found/);
  });

  test(`P204-2 ${side}: the reply of the round before is not wiped by a later round`, () => {
    const had = { round: `${p}3`, words: 'the first reply', admin: { reason: 'no.' }, backup: { reason: 'no.' } };
    assert.equal(read(says('NONE'), says('NONE'), 'Of another matter.', entry({ answer_refused: had })).answer_refused!.words, 'the first reply');
    // Taken by both, nothing is kept; and one that finds no words says only what each took.
    assert.equal(read(says('WITHDRAWN'), says('NARROWED'), REPLY, entry({ answer_refused: had })).answer_refused, undefined);
    assert.match(refusedLineOf(read(says('WITHDRAWN'), says('NONE'), 'Of another matter.'))!, /^TAKEN BY THE DASHBOARD ADMIN AS WITHDRAWN: .* NOT TAKEN BY THE BACKUP: /);
  });

  test(`P204-6 ${side}: no words found and one reader takes it: the words of the round before stay with it, also on an entry withdrawn before`, () => {
    const had = { round: `${p}3`, words: 'the first reply', admin: { reason: 'no.' }, backup: { reason: 'no.' } };
    for (const [a, b] of [['WITHDRAWN', 'NONE'], ['NONE', 'NARROWED']]) {
      const e = read(says(a), says(b), 'Of another matter.', entry({ answer_refused: had }));
      assert.deepEqual([e.answer_refused!.round, e.answer_refused!.words], [`${p}3`, 'the first reply']);
      // Both rounds are named: the one of the words, and the later one of which the readers speak (Wall 19329 C 3).
      assert.match(refusedLineOf(e)!, /^ITS SIDE REPLIED IN \[.R3\]: "the first reply"\. ON \[.R4\]: .*TAKEN BY THE (?:DASHBOARD ADMIN|BACKUP) AS /);
      for (const status of ['WITHDRAWN', 'NARROWED']) {
        const gone = read(says(a), says(b), 'Of another matter.', entry({ status, response_quote: 'I withdraw it.', response_round: `${p}3` }));
        assert.deepEqual([gone.status, gone.count], [status, 1]);
        assert.match(refusedLineOf(gone)!, /TAKEN BY THE .* AS .*NOT TAKEN BY THE |NOT TAKEN BY THE .* TAKEN BY THE .* AS /);
      }
    }
  });

  test(`P204-3 ${side}: NONE and words of an earlier round are no reply in this round`, () => {
    for (const response_quote of ['NONE', '"None."', 'N/A', 'No reply.', 'None stated', 'none given', 'In the second round.']) {
      const e = read(says('NONE', { response_quote }), says('NONE'), 'Of another matter. No reply. None stated, none given.');
      assert.equal(refusedLineOf(e), 'NO REPLY FOUND TO THIS LINE.', response_quote);
    }
    assert.equal(read(says('NONE', { response_quote: 'Of another ... matter.' }), says('NONE'), 'Of another matter.').answer_refused!.words, 'Of another ... matter.');
  });

  test(`P204-4 ${side}: an entry withdrawn before that still counts keeps its refused reply; silence adds nothing`, () => {
    const gone = (over = {}) => entry({ status: 'WITHDRAWN', response_quote: 'I withdraw it.', response_round: `${p}3`, ...over });
    const e = read(says('NONE'), says('NONE'), REPLY, gone());
    assert.deepEqual([e.status, e.count, e.answer_refused!.words], ['WITHDRAWN', 1, REPLY]);
    assert.equal(refusedLineOf(e), answerRefusedLine(e.answer_refused!));
    assert.equal(read(says('NONE'), says('NONE'), 'Of another matter.', gone()).answer_refused, undefined);
    const of = entryOf({ side, id: `${p === 'CR' ? 'D' : 'C'}1`, source: 'COUNT', line_nums: [6] } as any, { phase2_ledger: [e], page: [] } as any).counted[0];
    assert.equal(of.refused, answerRefusedLine(e.answer_refused!));
  });

  test(`P204-5 ${side}: the student report does not say "said nothing" of a side whose reply was refused`, () => {
    const act = (e: any) => buildStudentBadTestimonyReportJson({ enabled: true, config: { studentViewEnabled: true }, phase2_ledger: [e] } as any)!.items[0].side_action;
    const e = read(says('NONE'), says('NONE'));
    assert.equal(act(e), answerRefusedLine(e.answer_refused!));
    assert.equal(act(read(says('NONE'), says('NONE'), 'Of another matter.')), 'said nothing');
  });
}
