import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPressedWitnessLedger, PRESS_MARKS_SENTENCE } from '../core/panel_artifacts.ts';
import { pressCheckMarksEnabled } from '../core/verdict_ledger.ts';

const ROUNDS = {
  CR1: '[L1] Matthew 1:24 "and took unto him his wife"',
  DR1: '[L1] Ruth 4:13 "and he went in unto her"',
  DR2: [
    "DEFENDER'S UNSUPPORTED-L4 PREMISES:",
    '1. LINK 1: the taking is the coming together.',
    'PRESSED WITH: Matthew 1:24 "and took unto him his wife" MEANS: the taking came after the finding. | [L2] paralambano, G3880 | [L3] Matthew 1:25',
  ].join('\n'),
  CR3: [
    "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
    '1. LINK 1: no union is told.',
    'PRESSED WITH: Ruth 4:13 "he went in unto her" MEANS: the word for the union is another. | [L2] bow, H935 | [L3] Ruth 4:12',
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
  assert.equal(on.split(PRESS_MARKS_SENTENCE).length, 2, 'the sentence stands once');
  assert.ok(on.indexOf(PRESS_MARKS_SENTENCE) < on.indexOf('AGAINST THE DEFENDER'));
  assert.equal(on.replace(`${PRESS_MARKS_SENTENCE}\n\n`, '').replace(/ \[E-PRESS: [^\]]*\]/g, ''), bare);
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

test('P138-4: a HELD result, and any other word, prints no mark and no sentence, on both sides', () => {
  const bare = buildPressedWitnessLedger(ROUNDS, {}).text;
  for (const status of ['HELD', 'NOT CHECKED', '']) {
    const held = STORED.map(x => ({ ...x, status }));
    assert.equal(buildPressedWitnessLedger(ROUNDS, { pressChecks: held, readPremiseNum: true }).text, bare);
  }
  const one = buildPressedWitnessLedger(ROUNDS, { pressChecks: [{ ...STORED[0], status: 'HELD' }, STORED[1]], readPremiseNum: true }).text;
  assert.equal([...one.matchAll(/ -- [^\n]*\[E-PRESS: /g)].length, 1);
});

const pressLines = (one: string, n: number, proof: string) => ({
  ...ROUNDS,
  DR2: ROUNDS.DR2.replace(/PRESSED WITH: .*/, `PRESSED WITH: ${Array(n).fill(`${one} MEANS: x. ${proof}`).join('\n')}`),
  CR3: ROUNDS.CR3.replace(/PRESSED WITH: .*/, `PRESSED WITH: ${Array(n).fill(`${one} MEANS: x. ${proof}`).join('\n')}`),
});

test('P138-5: OVER CAP and UNPROVEN lines get no mark; a proven witness does, on both sides', () => {
  const press = 'Matthew 1:24 "and took unto him his wife"';
  const marks = ['DEFENDER', 'CHALLENGER'].map(side => ({ side, premise_num: 1, ref: 'Matthew 1:24', status: 'FOOTED' }));
  for (const n of [1, 9]) {
    for (const proof of ['', '| [L2] paralambano, G3880 | [L3] Ruth 4:13']) {
      const r = buildPressedWitnessLedger(pressLines(press, n, proof) as any, { pressChecks: marks, readPremiseNum: true });
      for (const side of ['DEFENDER', 'CHALLENGER']) {
        const heading = `AGAINST THE ${side}`;
        const lines = r.text.slice(r.text.indexOf(heading)).split('\n\n')[0].split('\n').slice(1);
        for (const l of lines) assert.equal(l.includes('[E-PRESS: FOOTED]'), !l.includes('not a witness'), l);
      }
      const proven = r.entries.filter(e => e.status !== 'OVER CAP' && e.status !== 'UNPROVEN').length;
      assert.equal(r.text.includes(PRESS_MARKS_SENTENCE), proven > 0);
      if (proof) assert.ok(proven > 0);
      if (n === 9) assert.ok(r.entries.some(e => e.status === 'OVER CAP'));
    }
  }
});
