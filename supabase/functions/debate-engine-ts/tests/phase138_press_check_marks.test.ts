import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPressedWitnessLedger } from '../core/panel_artifacts.ts';
import { pressCheckMarksEnabled } from '../core/verdict_ledger.ts';

const ROUNDS = {
  CR1: '[L1] Matthew 1:24 "and took unto him his wife"',
  DR1: '[L1] Ruth 4:13 "and he went in unto her"',
  DR2: [
    "DEFENDER'S UNSUPPORTED-L4 PREMISES:",
    '1. LINK 1: the taking is the coming together.',
    'PRESSED WITH: Matthew 1:24 "and took unto him his wife" MEANS: the taking came after the finding.',
  ].join('\n'),
  CR3: [
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
    '1. LINK 1: no union is told.',
    'PRESSED WITH: Ruth 4:13 "he went in unto her" MEANS: the word for the union is another.',
  ].join('\n'),
};
const STORED = [
  { side: 'DEFENDER', premise_num: 1, ref: 'Matthew 1:24', status: 'NOT FOOTED' },
  { side: 'CHALLENGER', premise_num: 1, ref: 'Ruth 4:13', status: 'FOOTED' },
];

test('P138-1: the switch is OFF unless it is set', () => {
  assert.equal(pressCheckMarksEnabled({}), false);
  assert.equal(pressCheckMarksEnabled({ PRESS_CHECK_MARKS_ENABLED: 'false' }), false);
  assert.equal(pressCheckMarksEnabled({ PRESS_CHECK_MARKS_ENABLED: 'true' }), true);
});

test('P138-2: OFF prints no mark; ON prints each stored result beside its own verse, on both sides, and changes nothing else', () => {
  const bare = buildPressedWitnessLedger(ROUNDS, {}).text;
  assert.equal(buildPressedWitnessLedger(ROUNDS, { pressChecks: STORED }).text, bare);
  assert.equal(buildPressedWitnessLedger(ROUNDS, { pressChecks: STORED, readPremiseNum: false }).text, bare);
  const on = buildPressedWitnessLedger(ROUNDS, { pressChecks: STORED, readPremiseNum: true }).text;
  const [def, chal] = on.split('AGAINST THE CHALLENGER');
  assert.match(def, /Matthew 1:24 -- [^\n]*\[E-PRESS: NOT FOOTED\]/);
  assert.match(chal, /Ruth 4:13 -- [^\n]*\[E-PRESS: FOOTED\]/);
  assert.equal(on.replace(/ \[E-PRESS: [^\]]*\]/g, ''), bare);
});

test('P138-3: a result for another side, link or verse marks nothing', () => {
  const bare = buildPressedWitnessLedger(ROUNDS, {}).text;
  const wrong = [
    { ...STORED[0], side: 'CHALLENGER' },
    { ...STORED[0], premise_num: 2 },
    { ...STORED[0], ref: 'Matthew 1:25' },
    { ...STORED[0], premise_num: null },
  ];
  assert.equal(buildPressedWitnessLedger(ROUNDS, { pressChecks: wrong, readPremiseNum: true }).text, bare);
});
