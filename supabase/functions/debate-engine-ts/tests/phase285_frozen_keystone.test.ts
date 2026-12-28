import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkKeystoneLine,
  keystoneHeadingRows,
  keystoneLinesOfTheOtherSide,
  saysItChangesTheKeystone,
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
  const right = retypedKeystoneLine(LINE, 'MY KEYSTONE, AS DECLARED:\nChrist had no "biological father".');
  assert.equal(right, 'Christ had no "biological father".');
  assert.equal(retypedKeystoneLine(LINE, '\nChrist had no biological father.\nThanks.'), 'Christ had no biological father.');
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

// Walls 20716 and 20718: each case is asked of both sides.
const BOTH = [
  { side: 'DEFENDER', d: 'D', mine: 'CR', theirs: 'DR' },
  { side: 'CHALLENGER', d: 'C', mine: 'DR', theirs: 'CR' },
] as const;
const chainOf = (d: string, claim: string): string => `DECLARED CHAIN\n${d}1: The first claim. [L1] Romans 1:3\n${d}2: The second claim. [L1] Romans 1:4\n${d}3: KEYSTONE: ${claim}`;
const MINE = 'Christ had a biological father, Joseph.';
const THEIRS = 'Christ had no biological father among men.';

test('P285-11: the mark comes off every other link, above the last one or below it, and the bold type stays whole', () => {
  for (const { side, d } of BOTH) {
    const reply = `DECLARED CHAIN\n${d}3: KEYSTONE: ${MINE} [L1] Matthew 1:16`;
    for (const [other, want] of [
      [`1. **${d}1: KEYSTONE:** The first claim.`, `1. **${d}1:** The first claim.`],
      [`${d}1: **KEYSTONE:** The first claim.`, `${d}1: The first claim.`],
      [`${d}1: **KEYSTONE: The first claim.**`, `${d}1: **The first claim.**`],
      [`**${d}1:** KEYSTONE: The first claim.`, `**${d}1:** The first claim.`],
      [`${d}1: KEYSTONE: The first claim.`, `${d}1: The first claim.`],
    ]) {
      const last = `${d}3: Joseph is his father.`;
      for (const order of [[other, `${d}2: The second.`, last], [last, `${d}2: The second.`, other]]) {
        const first = `DECLARED CHAIN\n${order.join('\n')}`;
        const out = withReturnedKeystone(first, reply, side)!;
        assert.deepEqual([out.includes(`\n${want}`), declaredKeystone(out, side).faults, declaredKeystone(out, side).claim], [true, [], MINE], out);
      }
    }
  }
});

test('P285-12: a list mark before the heading and a mark in brackets behind the number are read', () => {
  for (const { side, d } of BOTH) {
    const line = declaredKeystone(chainOf(d, MINE), side).line;
    for (const m of ['1. ', '- ', '**1.** ', '* ', '## 2) ']) assert.equal(checkKeystoneLine(line, `${m}MY KEYSTONE, AS DECLARED: ${MINE}`).state, 'SAME', m);
    for (const l of [`${d}3 (KEYSTONE): ${MINE}`, `**${d}3 (KEYSTONE):** ${MINE}`, `${d}3 (KEYSTONE): KEYSTONE: ${MINE}`]) {
      const k = declaredKeystone(withMarkAfterNumber(chainOf(d, 'x').replace(/.*$/, l)), side);
      assert.deepEqual([k.claim, k.faults], [MINE, []], l);
      const back = declaredKeystone(withReturnedKeystone(chainOf(d, 'Two. Sentences.'), `DECLARED CHAIN\n${l}`, side), side);
      assert.deepEqual([back.claim, back.faults], [MINE, []], l);
    }
  }
});

test('P285-13: the other side quoted bare under its heading is not the side\'s own line, and its words stay', () => {
  for (const { side, d, mine, theirs } of BOTH) {
    const line = declaredKeystone(chainOf(d, MINE), side).line;
    const changed = 'Christ had no father of the seed of men.';
    const rounds: Record<string, string> = {
      [`${mine}1`]: chainOf(d, MINE), [`${theirs}1`]: chainOf(d === 'D' ? 'C' : 'D', THEIRS),
      [`${mine}2`]: later(MINE), [`${theirs}2`]: later(changed),
    };
    for (const quoted of [THEIRS, changed]) {
      const with3 = { ...rounds, [`${mine}3`]: `${later(MINE)}\nThe other side wrote:\n${later(quoted)}` };
      const seen = keystoneLinesOfTheOtherSide(with3, `${mine}3`);
      assert.equal(checkKeystoneLine(line, with3[`${mine}3`], seen).state, 'SAME', quoted);
      assert.equal(keystoneHeadingRows(line, with3[`${mine}3`], seen).length, 1);
      const wrong = with3[`${mine}3`].replace(MINE, 'Christ had a biologcal father, Joseph.');
      const mended = withRetypedKeystoneLine(line, wrong, MINE, seen);
      assert.equal(mended, with3[`${mine}3`]);
    }
    // The side's own changed line stays its own, also where the other side quoted it bare in between.
    const own = 'Joseph was his father before the law.';
    const loop = { ...rounds, [`${mine}3`]: later(own), [`${theirs}${d === 'D' ? 3 : 4}`]: `${later(changed)}\n${later(own)}`, [`${mine}4`]: later(own) };
    assert.equal(checkKeystoneLine(line, loop[`${mine}4`], keystoneLinesOfTheOtherSide(loop, `${mine}4`)).state, 'DIFFERENT');
  }
});

test('P285-14: a word of no change is no change; taking back a part is one', () => {
  for (const no of ['(repeated without change)', 'I cannot change it.', "I can't narrow it.", 'I refuse to narrow it.', 'I decline to change it.', 'It is not changed.', 'without any change'])
    assert.equal(saysItChangesTheKeystone(MINE, `${MINE} ${no}`), false, no);
  for (const yes of ['I take part of it back.', 'I take it back.', 'I retract my keystone.', 'I take back my keystone.', 'I narrow it.', 'I do not hold it whole, and I change it.'])
    assert.equal(saysItChangesTheKeystone(MINE, `${MINE} ${yes}`), true, yes);
});

test('P285-15: a reply that is no such line is no answer', () => {
  for (const { side, d } of BOTH) {
    const line = declaredKeystone(chainOf(d, MINE), side).line;
    assert.equal(retypedKeystoneLine(line, 'I will comply with this request.'), '');
    assert.equal(retypedKeystoneLine(line, `Here it is.\n${MINE}`), MINE);
    assert.equal(retypedKeystoneLine(line, later('Joseph raised him.')), 'Joseph raised him.');
  }
});

test('P285-16: a gloss of the number or a list mark hides no last link, in Round 1 and in the returned chain; both sides', () => {
  for (const [L, side] of [['D', 'DEFENDER'], ['C', 'CHALLENGER']] as const) {
    for (const label of ['5. **#5 and conclusion:** @', '**#5 and conclusion:** @', '#5 and conclusion: @', '**#5 (conclusion):** @', '**#5, my conclusion:** @',
      '- #5 (my keystone): @', '- **#5:** @', '\u2022 #5: @', '* **#5:** @', '**#5 (KEYSTONE and conclusion):** @', '5. #5 (and conclusion): @', '**#5 and my keystone** \u2014 @']) {
      const chain = (claim: string): string => withMarkAfterNumber(
        `## DECLARED CHAIN\n${L}1: One thing is so. Footing: Luke 1:1\n${L}4: The rows name Joseph. Footing: Luke 2:48\n${label.replace('#', L).replace('@', claim)}`);
      const round = `${chain('Christ had a father. Footing: Acts 2:30')}\n\n### Proof for ${L}5 and conclusion: Christ had a father`;
      const first = declaredKeystone(round, side);
      assert.deepEqual([first.link, first.claim], [`${L}5`, 'Christ had a father.'], label);
      const back = withReturnedKeystone(round, chain('KEYSTONE: Christ had a father. Footing: Acts 2:30'), side);
      const now = declaredKeystone(back, side);
      assert.deepEqual([now.link, now.claim, now.faults], [`${L}5`, 'Christ had a father.', []], label);
      assert.ok(back!.includes(`### Proof for ${L}5 and conclusion: Christ had a father`), label);
      assert.ok(back!.includes(`${L}4: The rows name Joseph.`), label);
    }
  }
});
test('P285-17: a returned chain that breaks off above the last link brings no keystone; both sides', () => {
  for (const [L, side] of [['D', 'DEFENDER'], ['C', 'CHALLENGER']] as const) {
    const round = `## DECLARED CHAIN\n${L}1: One thing is so. Footing: Luke 1:1\n${L}2: The rows name Joseph. Footing: Luke 2:48\n${L}3: Christ had a father. Footing: Acts 2:30`;
    assert.equal(withReturnedKeystone(round, `DECLARED CHAIN\n${L}1: One thing is so. Footing: Luke 1:1\n${L}2: The rows name Joseph. Foot`, side), null);
    assert.equal(declaredKeystone(withReturnedKeystone(round, `${L}3: KEYSTONE: Christ had a father. Footing: Acts 2:30`, side), side).claim, 'Christ had a father.');
  }
});

test('P285-18: a no holds for each word joined by "or" or "nor", not for one after a comma alone (Wall 20731 C 2, C 4)', () => {
  const claim = 'Christ had a father.';
  for (const no of ['I have not narrowed, changed or withdrawn it.', '(neither narrowed nor changed)', 'neither narrowed, changed, nor withdrawn', 'I concede nothing in it.',
    "I haven't changed it.", 'No part of it is withdrawn.', 'I will not give it up.', 'never narrowed, never changed']) assert.equal(saysItChangesTheKeystone(claim, `${claim} ${no}`), false, no);
  for (const yes of ['It is not withdrawn, narrowed to this.', 'not changed but narrowed', 'I do not change it and narrow it', 'I concede nothing but the last word', 'I limit it to this.',
    'I give up the rest.', 'I give the rest up.', 'I drop the rest.', 'I restrict it.', 'I abandon it.']) assert.equal(saysItChangesTheKeystone(claim, `${claim} ${yes}`), true, yes);
});
test('P285-19: the retyped line is read in quotation marks, behind ">" and beside the wrong one it corrects (Wall 20731 C 1)', () => {
  const [declared, right, wrong] = ['D2: KEYSTONE: Christ had a father. Footing: Luke 2:48', 'MY KEYSTONE, AS DECLARED: Christ had a father.', 'MY KEYSTONE, AS DECLARED: Joseph was a just man.'];
  for (const reply of [`"${right}"`, `\u201c${right}\u201d`, `> ${right}`, `> "${right}"`, `I had written:\n${wrong}\nCorrected:\n${right}`, `MY KEYSTONE, AS DECLARED:\n"Christ had a father."`]) {
    assert.equal(checkKeystoneLine(declared, `MY KEYSTONE, AS DECLARED: ${retypedKeystoneLine(declared, reply)}`).state, 'SAME', reply);
  }
  assert.equal(retypedKeystoneLine(declared, `> ${wrong}`), 'Joseph was a just man.');
  assert.equal(checkKeystoneLine(declared, 'MY KEYSTONE, AS DECLARED: Christ had ~~a father~~.').state, 'DIFFERENT');
});

test('P285-20: words before a verse in the footing are no name of a book (Wall 20731 X14)', () => {
  const declared = 'D2: KEYSTONE: Christ had a father. Footing: Luke 2:48';
  const state = (footing: string): string => checkKeystoneLine(declared, `MY KEYSTONE, AS DECLARED: Christ had a father. ${footing}`).state;
  for (const same of ['Footing: Luke 2:48', '[L1] 2 Samuel 7:12', '[L1] Song of Solomon 1:1, 2', '[L1 Matthew 1:16; L3 Romans 1:3]', 'Footing: Wisdom of Solomon 2:13']) assert.equal(state(same), 'SAME', same);
  for (const other of ['[L1] Before The Law Only Matthew 1:16', '[L1] Only Matthew 1:16', 'Footing: By Name Luke 2:48']) assert.equal(state(other), 'DIFFERENT', other);
});
