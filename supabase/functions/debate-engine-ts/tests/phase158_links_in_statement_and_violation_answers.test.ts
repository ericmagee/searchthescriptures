/**
 * The links of the layers are asked for in the judge's signed statement and in its answer to a statement of violation,
 * as at a grade (Wall 18520, W3 point 3; 18521; 18524 item 5; 18525 D 4). No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateJudgeStatement, type JudgeStatementEntry } from '../core/verdict_ledger.ts';
import { buildPhase2ViolationSendBackPrompt, formatPhase2Call1StmtDefectLine, VERBATIM_LINKS_RULE_LINE } from '../prompts/panel_prompts.ts';

const BUILD = 'FOUR_LAYERS_REQUIRED_ENABLED';
function on(fn: () => void, value = 'true') {
  const before = process.env[BUILD];
  process.env[BUILD] = value;
  try {
    fn();
  } finally {
    before === undefined ? delete process.env[BUILD] : (process.env[BUILD] = before);
  }
}

const LINE = { DEFENDER: 'The seed is of his loins.', CHALLENGER: 'The conception is of the Holy Ghost.' };
const ROUNDS = {
  CR1: `${LINE.DEFENDER}\n\n[L1] Romans 1:3 "which was made of the seed of David according to the flesh;"\n[L3] Matthew 1:20`,
  DR1: `${LINE.CHALLENGER}\n\n[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."\n[L3] Romans 1:3`,
};
const LINKS = { l1: 'It names whose seed he is.', l2: 'The word is the word of offspring.' };

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const lacks = (layers: Record<string, unknown>, s1 = true) =>
    validateJudgeStatement(
      [{ side, point: 'WEAKEST', round: side === 'DEFENDER' ? 'CR1' : 'DR1', line: LINE[side], layers } as unknown as JudgeStatementEntry],
      ROUNDS,
      undefined,
      { phase2S1Enabled: s1 },
    ).defects.filter(d => d.code === 'MISSING_LINKS');
  const three = { l1: 'Romans 1:3 "which was made of the seed of David according to the flesh;"', l2: 'sperma (G4690)', l3: 'Matthew 1:20', l4: 'x' };

  test(`VL-1 ${side}: a point of the statement without links goes back; two links are enough; it is one fault, not two`, () => {
    on(() => {
      assert.equal(lacks(three).length, 1);
      assert.equal(lacks({ ...three, links: { l1: LINKS.l1 } }).length, 1, 'one link');
      assert.equal(lacks({ ...three, links: { l1: 'NONE', l2: 'NONE' } }).length, 1, 'marks in place of links');
      assert.equal(lacks({ ...three, links: LINKS }).length, 0);
      assert.equal(lacks({ ...three, l3: '' }).length, 0, 'a missing layer is named by its own line');
      assert.equal(formatPhase2Call1StmtDefectLine(lacks(three)[0]), `${side} WEAKEST: ${VERBATIM_LINKS_RULE_LINE.slice(0, -1)}.`);
      assert.equal(lacks(three, false).length, 0, 'an older statement is not read by this rule');
    });
    on(() => assert.equal(lacks(three).length, 0), 'false');
  });
}

test('VL-2: the form of the answer to a statement of violation shows the links, in both requests', () => {
  const v = [{ num: 1, seat: 'terra', source: 'CODE', kind: 'x', commitment: 9, commitment_sentence: 's', own_words: 'o', what_it_did: 'w', why_breaks_rule: 'y' }] as any;
  const form = '"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]';
  for (const call of [1, 2] as const) {
    on(() => assert.equal(buildPhase2ViolationSendBackPrompt(v, call).split(form).length, 2));
    on(() => assert.equal(buildPhase2ViolationSendBackPrompt(v, call).includes('"links":{'), false), 'false');
  }
});
