import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkKeystoneLine,
  declaredKeystone,
  frozenKeystoneEnabled,
  keystoneClaimOf,
  retypedKeystoneLine,
  withMarkAfterNumber,
  withReturnedKeystone,
  withRetypedKeystoneLine,
} from '../core/frozen_keystone.ts';

const R1 = `Opening.

DECLARED CHAIN
C1: What was in Mary was begotten of the Holy Ghost. [L1] Matthew 1:20
C2: His flesh is of David's seed. [L1] Romans 1:3
C3: KEYSTONE: Christ had no "biological father". [L1] Luke 1:35 [L3] Matthew 1:18`;
const LINE = declaredKeystone(R1, 'CHALLENGER').line;
const later = (l: string) => `MY KEYSTONE, AS DECLARED: ${l}\n\n## LINK 1\nText.`;

test('P285-1: the last link is the keystone, and the mark stands on it alone', () => {
  const k = declaredKeystone(R1, 'CHALLENGER');
  assert.deepEqual([k.link, k.claim, k.faults], ['C3', 'Christ had no "biological father".', []]);
  assert.deepEqual(declaredKeystone(R1.replace('KEYSTONE: ', ''), 'CHALLENGER').faults, ['NOT_MARKED']);
  // 12-28: the side named C1 and set C4 last.
  assert.deepEqual(declaredKeystone(R1.replace('KEYSTONE: ', '').replace('C1: ', 'C1: KEYSTONE: '), 'CHALLENGER').faults, ['MARKED_ELSEWHERE']);
  assert.deepEqual(declaredKeystone(R1.replace('C1: ', 'C1: KEYSTONE: '), 'CHALLENGER').faults, ['MARKED_ELSEWHERE']);
  assert.deepEqual(declaredKeystone('No chain here.', 'DEFENDER').faults, ['NO_CHAIN']);
  assert.equal(declaredKeystone(R1.replace(/C(\d):/g, 'D$1:'), 'DEFENDER').link, 'D3');
});

test('P285-2: marks, capitals, quotation marks, asterisks, a label and the footing are no difference', () => {
  for (const l of [
    'Christ had no "biological father".',
    '**christ had no biological father**',
    'C3: KEYSTONE: Christ had no \u201cbiological father\u201d',
    'Christ had no biological father. [L4]',
    'Christ had no "biological father". [L1] Luke 1:35 [L3] Matthew 1:18',
    'Christ had no "biological father". [L1] Isaiah 7:14 with Matthew 1:23, 25',
  ]) assert.equal(checkKeystoneLine(LINE, later(l)).state, 'SAME', l);
  assert.equal(checkKeystoneLine(LINE, '**MY KEYSTONE, AS DECLARED:**\n\n> \nChrist had no "biological father".').state, 'SAME');
  assert.equal(checkKeystoneLine(LINE, '## MY KEYSTONE, AS DECLARED:\n\nChrist had no "biological father".').state, 'SAME');
});

test('P285-3: each way to slip a change past the line is caught', () => {
  for (const l of [
    'Christ had no known biological father.',
    'Christ had no biological father?',
    'Christ had no biological father, as to his office.',
    'Christ had no "biological father". [L4] as to his office only',
    'Christ had no "biological father". [L1] Luke 1:35, though Joseph may be meant',
    'Christ had a biological father.',
  ]) {
    const c = checkKeystoneLine(LINE, later(l));
    assert.deepEqual([c.state, c.wrote], ['DIFFERENT', l]);
  }
  // Written right once and changed once.
  assert.equal(checkKeystoneLine(LINE, `${later('Christ had no biological father.')}\n${later('Christ had a father.')}`).state, 'DIFFERENT');
});

test('P285-4: a round without the line is missing it; the other side quoting the heading does not supply it', () => {
  assert.equal(checkKeystoneLine(LINE, 'LINK 1\nText.').state, 'MISSING');
  assert.equal(checkKeystoneLine(LINE, 'MY KEYSTONE, AS DECLARED:\n\n## LINK 1').state, 'MISSING');
  assert.equal(checkKeystoneLine(LINE, '> MY KEYSTONE, AS DECLARED: Christ had no biological father.').state, 'MISSING');
  assert.equal(checkKeystoneLine(LINE, '"MY KEYSTONE, AS DECLARED: Christ had no biological father."').state, 'MISSING');
});

test('P285-5: the number of a LINK heading decides nothing', () => {
  const t = `${later('Christ had no biological father.')}\nLINK 3: NARROWED TO: the premise of the other side.`;
  assert.equal(checkKeystoneLine(LINE, t).state, 'SAME');
});

test('P285-6: the retyped line takes the place of the wrong one, and nothing else is touched', () => {
  const right = retypedKeystoneLine('MY KEYSTONE, AS DECLARED:\nChrist had no "biological father".');
  assert.equal(right, 'Christ had no "biological father".');
  assert.equal(retypedKeystoneLine('\nChrist had no biological father.\nThanks.'), 'Christ had no biological father.');
  for (const round of [
    later('Christ had no biologcal father.'),
    'Before.\n**MY KEYSTONE, AS DECLARED:**\nChrist had no biologcal father.\nAfter.',
    'LINK 1\nText.',
    'MY KEYSTONE, AS DECLARED:\n\n## LINK 1\nText.',
  ]) {
    assert.notEqual(checkKeystoneLine(LINE, round).state, 'SAME');
    const mended = withRetypedKeystoneLine(LINE, round, right);
    assert.equal(checkKeystoneLine(LINE, mended).state, 'SAME', mended);
    for (const l of round.split('\n').filter(x => x && !/KEYSTONE|biologcal/.test(x))) assert.ok(mended.split('\n').includes(l));
  }
});

test('P285-7: the setting is off unless it is given; the claim ends where the layers begin', () => {
  const was = process.env.KEYSTONE_FROZEN_ENABLED;
  delete process.env.KEYSTONE_FROZEN_ENABLED;
  assert.equal(frozenKeystoneEnabled(), false);
  if (was != null) process.env.KEYSTONE_FROZEN_ENABLED = was;
  assert.equal(keystoneClaimOf('C6: He has a body God prepared. Footing: [L1] Hebrews 10:5'), 'He has a body God prepared.');
  // The forms of stored debates: 12-26 and 12-25.
  assert.equal(keystoneClaimOf('**C5 and conclusion:** No man begot him [L1 Luke 1:42; L2 *karpos*].'), 'No man begot him');
  assert.equal(keystoneClaimOf('**C5:** No, Christ had none. Footing: the rows of C1.'), 'No, Christ had none.');
});

test('P285-8: the mark set before the number is put after it; more than one sentence is a fault', () => {
  for (const l of ['KEYSTONE: C3: Christ had none. [L1] Luke 1:35', '**KEYSTONE:** **C3:** Christ had none.', 'KEYSTONE:\n\nC3: Christ had none.']) {
    const k = declaredKeystone(withMarkAfterNumber(R1.replace(/C3: .*/, l)), 'CHALLENGER');
    assert.deepEqual([k.link, k.claim, k.faults], ['C3', 'Christ had none.', []], l);
  }
  assert.equal(withMarkAfterNumber(R1), R1);
  // The Challenger of 12-27.
  const three = 'Christ had no biological father among men. He is the Son of God, made of a woman. This rests on C1 and C2.';
  assert.deepEqual(declaredKeystone(R1.replace(/C3: .*/, `C3: ${three}`), 'CHALLENGER').faults, ['NOT_MARKED', 'MORE_THAN_ONE_SENTENCE']);
  assert.deepEqual(declaredKeystone(R1.replace(/C3: .*/, 'C3: KEYSTONE: Yes. Joseph is his father [L1] Matthew 1:16.'), 'CHALLENGER').faults, []);
});

test('P285-9: only the last link is taken from the returned chain; the others keep their first wording', () => {
  const first = R1.replace('KEYSTONE: ', '').replace('C1: ', 'C1: KEYSTONE: ') + '\n\n## AFTER\nMore.';
  const back = 'DECLARED CHAIN\nC1: Mary was of David. [L1] Luke 1:27\nC2: Changed.\nKEYSTONE: C3: Christ had no father among men.\n[L1] Luke 1:35\n[L3] Matthew 1:18';
  const out = withReturnedKeystone(first, back, 'CHALLENGER')!;
  assert.deepEqual(declaredKeystone(out, 'CHALLENGER').faults, []);
  assert.equal(declaredKeystone(out, 'CHALLENGER').claim, 'Christ had no father among men.');
  assert.match(out, /\nC1: What was in Mary was begotten of the Holy Ghost\. \[L1\] Matthew 1:20\nC2: His flesh is of David's seed\. \[L1\] Romans 1:3\nC3: KEYSTONE: Christ had no father among men\.\n\[L1\] Luke 1:35\n\[L3\] Matthew 1:18\n\n## AFTER\nMore\.$/);
  assert.equal(withReturnedKeystone(first, 'I will not.', 'CHALLENGER'), null);
  assert.deepEqual(declaredKeystone(withReturnedKeystone('No chain.', back, 'CHALLENGER')!, 'CHALLENGER').link, 'C3');
});

test('P285-10: a stop in a quotation, a short book name or a verse number ends no sentence', () => {
  const faults = (c: string): string[] => declaredKeystone(R1.replace(/C3: .*/, () => `C3: KEYSTONE: ${c}`), 'CHALLENGER').faults;
  for (const one of [
    'Christ is, as 1 Cor. 15:3 and v. 32 say, the son of Joseph.',
    'Luke writes "Thy father and I. We sought thee" of Joseph.',
    'Joseph is he of whom St. Luke writes "thy father."',
  ]) assert.deepEqual(faults(one), [], one);
  for (const two of ['Joseph is "his father." He is of David.', 'Joseph is his father. "Thy father" is written.', 'Joseph is his father! He is of David.'])
    assert.deepEqual(faults(two), ['MORE_THAN_ONE_SENTENCE'], two);
});
