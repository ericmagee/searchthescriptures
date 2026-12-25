import assert from 'node:assert/strict';
import test from 'node:test';

import { PRESS_WORD_REPLY_ENTRY, PRESS_WORD_REPLY_NOTE, PRESS_WORD_RULE, parsePressSense, pressSenseFaults, pressSenseNote, withoutPressSense } from '../core/press_word.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import { checkPressLine, parseAssumeAndPressReply } from '../orchestrator/stages_rounds.ts';

const WORD = 'PRESS_WORD_QUESTION_ENABLED';
function withSwitch<T>(on: boolean, fn: () => T): T {
  process.env[WORD] = String(on);
  try {
    return fn();
  } finally {
    delete process.env[WORD];
  }
}
const RECORD =
  'Matthew 1:18 "before they came together, she was found with child" Matthew 1:24 "and took unto him his wife" ' +
  'Mark 3:20 "the multitude cometh together again" [L2] sunerchomai (G4905) | John 3:6 "That which is born of the flesh is flesh"';
const LAYERS =
  '[L1] Matthew 1:24 "and took unto him his wife" | [L2] sunerchomai (G4905) | [L3] Mark 3:20 "the multitude cometh together again" | [L4] the word is used of coming to one place.';
const line = (status: string, sense: string, side = 'DEFENDER') =>
  `PRESS-CHECK: ${side} PREMISE 2 -- Matthew 1:18 -- ${status} -- ${sense}${sense ? ' -- ' : ''}${LAYERS}`;
const reasonOf = (status: string, sense: string, side?: string) => {
  const [pc] = parseAssumeAndPressReply(line(status, sense, side), 'stop').press_checks;
  assert.equal(pc.status, status);
  assert.equal(pc.ref, 'Matthew 1:18');
  return String(pc.reason);
};
const faults = (status: string, sense: string, side?: string) => pressSenseFaults(status, reasonOf(status, sense, side), 'Matthew 1:18', RECORD);
const GOOD = 'SENSE "came together: gathered in one place" = Mark 3:20 "the multitude cometh together again"';

function prompt(): string {
  const press =
    '## PREMISES\n\n1. LINK 1: "A step."\nSTEP: a step -- ASSUMES: a fact -- ROWS GIVE: Luke 3:23 "as was supposed"\nPRESSED WITH:\n' +
    'Luke 3:23 "as was supposed" -- MEANS: The word has this sense. -- [L2] word (G3543, "sense") | PROVEN IN [DR1]\n';
  const out = runAssumeCheckBuild({
    init_seats: { run_token: 'p142' },
    resolve_seats: { enforcer: { api_model: 'm', max_tokens: 8000 } },
    rounds: { cr1: 'a', gr1: 'b', cr2: 'c', gr2: press.replace('PREMISES', 'UNSUPPORTED-L4 PREMISES'), cr3: press.replace('PREMISES', "CHALLENGER'S UNSUPPORTED-L4 PREMISES"), dr3: 'd' },
    l2_sheets: {},
  })[0];
  return (out as { body: { messages: Array<{ content: string }> } }).body.messages.map(m => m.content).join('\n');
}

test('P142-1: ON only adds the agreed words; with them taken out again the prompt is the live one', () => {
  const off = withSwitch(false, prompt);
  const on = withSwitch(true, prompt);
  assert.ok(!off.includes('SENSE'));
  assert.equal(on.split(PRESS_WORD_REPLY_ENTRY).length, 3, 'both reply lines');
  assert.equal(on.replace(`${PRESS_WORD_RULE}\n`, '').replaceAll(` ${PRESS_WORD_REPLY_ENTRY}`, '').replace(`${PRESS_WORD_REPLY_NOTE}\n`, ''), off);
});

test('P142-2: a FOOTED line, both sides: good, not at issue, NONE, absent, invented words, no verse', () => {
  for (const side of ['DEFENDER', 'CHALLENGER']) {
    assert.deepEqual(faults('FOOTED', GOOD, side), []);
    assert.deepEqual(faults('FOOTED', 'SENSE NOT AT ISSUE', side), []);
    assert.equal(faults('FOOTED', 'SENSE "came together: the union" = NONE', side).length, 1);
    assert.deepEqual(faults('FOOTED', '', side), ['SENSE absent']);
    assert.equal(faults('FOOTED', 'SENSE "came together: the union" = Ruth 4:13 "they came together as one"', side).length, 1);
    assert.equal(faults('FOOTED', 'SENSE "came together: the union" = the usual sense', side).length, 1);
    assert.deepEqual(faults('NOT FOOTED', 'FACT "the sense" -- SENSE "came together: the union" = NONE', side), []);
  }
});

test('P142-3: a NONE is found among several entries, with or without the word SENSE before each', () => {
  for (const joint of [' -- SENSE ', '; ', ', SENSE ']) {
    const reason = reasonOf('FOOTED', `${GOOD}${joint}"virgin: a state already left" = NONE`);
    assert.equal(parsePressSense(reason, 'Matthew 1:18').entries.length, 2);
    assert.equal(pressSenseFaults('FOOTED', reason, 'Matthew 1:18', RECORD).length, 1);
  }
});

test('P142-4: words from the pressed verse are named and not sent back', () => {
  const reason = reasonOf('FOOTED', 'SENSE "came together: one household" = Matthew 1:18 "before they came together"');
  assert.deepEqual(pressSenseFaults('FOOTED', reason, 'Matthew 1:18', RECORD), []);
  assert.match(pressSenseNote(reason, 'Matthew 1:18'), /from the pressed verse/);
  assert.equal(pressSenseNote(reasonOf('FOOTED', GOOD), 'Matthew 1:18'), '');
});

test('P142-5: a sense quote never counts for a layer, and OFF the check is the live one', () => {
  const opts = { verdict: 'FOOTED', flaggedLine: 'Matthew 1:18 came together' };
  const kjv = new Map([['Matthew 1:24', 'and took unto him his wife'], ['Mark 3:20', 'the multitude cometh together again']]);
  const plain = reasonOf('FOOTED', '');
  const full = reasonOf('FOOTED', GOOD);
  assert.equal(withoutPressSense(full).replace(/^[\s-]+/, ''), plain);
  const live = withSwitch(false, () => checkPressLine(plain, 'Matthew 1:18', RECORD, kjv, opts));
  assert.equal(live.ok, true, live.reason);
  assert.deepEqual(withSwitch(true, () => checkPressLine(full, 'Matthew 1:18', RECORD, kjv, opts)), live);
  const noLayers = withSwitch(true, () => checkPressLine(`${GOOD} -- [L1] [L4] x`, 'Matthew 1:18', RECORD, kjv, opts));
  assert.equal(noLayers.ok, false);
  assert.equal(withSwitch(true, () => checkPressLine(plain, 'Matthew 1:18', RECORD, kjv, opts)).ok, false);
});
