/**
 * Phase 101 (`lexicon-sheet-fix-review`, W1 `3e7a70e0e:fairjudge/w1/lexicon_sheet/lexicon_sheet_fix_w1.diff`,
 * `WALL-17385 #3`, `WALL-17386 #2`):
 * Verifies `dedupServedLexiconSheet` recovers Tier-2 verse-prefixed gloss lines (such as Run 72 `H2708`),
 * preserves every Tier-1 dictionary headword line unchanged (e.g. `H3045 yada` never overwritten by a
 * longer verse-prefixed inflected form), omits `-- ALSO IN THIS VERSE` lines, and lets
 * `class3WordInServedSheet` admit recovered codes (`H2708`) while still refusing absent ones (`G4773`, `H3610`).
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import {
  class3WordInServedSheet,
  dedupServedLexiconSheet,
} from '../core/bad_testimony_dashboard.ts';

const RUN72_H2708_LINE =
  'Leviticus 19:19 -- H2708 chu.ko.Ta/i: feminine of \u05D7\u05B9\u05E7, and meaning substantially the same; {an enactment; hence, an appointment (of time, space, quantity, labor or usage)}; appointed, custom, manner, ordinance, site, statute.';

const RUN72_H2708_EXPECTED =
  'H2708 chu.ko.Ta/i: feminine of \u05D7\u05B9\u05E7, and meaning substantially the same; {an enactment; hence, an appointment (of time, space, quantity, labor or usage)}; appointed, custom, manner, ordinance, site, statute.';

test('LS-1: recovers Run 72 H2708 and numbered-book verse-prefixed glosses while omitting ALSO IN THIS VERSE lines', () => {
  const l2Sheets = {
    C2: [
      'H5959 almah: a lass (as veiled or private); damsel, maid, virgin.',
      'Genesis 4:1 -- ALSO IN THIS VERSE (see gloss above): H3045 ya.Da\', H3205 va./Te.led',
      '1 Samuel 1:19 -- H2142 va/i.Yiz.ke.Re./ha: properly, to mark (so as to be recognized), i.e. to remember.',
    ].join('\n'),
    C3: [
      RUN72_H2708_LINE,
      '2 Samuel 7:12 -- H4578 mi./Me.\'Ei./kha: used only in plural the intestines, or (collectively) the abdomen; belly, bowels.',
      '1 Corinthians 15:38 -- G4983 swma: the body (as a sound whole), used in a very wide application.',
      'Leviticus 19:19 -- ALSO IN THIS VERSE (see gloss above): H853 \'et-',
    ].join('\n'),
  };

  const res = dedupServedLexiconSheet(l2Sheets);
  assert.equal(res.count, 5);
  assert.equal(res.map.get('H2708'), RUN72_H2708_EXPECTED);
  assert.equal(
    res.map.get('H2142'),
    'H2142 va/i.Yiz.ke.Re./ha: properly, to mark (so as to be recognized), i.e. to remember.',
  );
  assert.equal(
    res.map.get('H4578'),
    'H4578 mi./Me.\'Ei./kha: used only in plural the intestines, or (collectively) the abdomen; belly, bowels.',
  );
  assert.equal(
    res.map.get('G4983'),
    'G4983 swma: the body (as a sound whole), used in a very wide application.',
  );
  assert.equal(res.text.includes('ALSO IN THIS VERSE'), false);
  assert.equal(res.map.has('H853'), false);
});

test('LS-2: preserves Tier-1 dictionary form unchanged even when a verse-prefixed line for the same code is longer', () => {
  const tier1H3045 = 'H3045 yada: a primitive root; to know; acknowledge, know.';
  const longerVerseH3045 =
    '1 Samuel 1:19 -- H3045 va/i.Ye.da\': a primitive root; to know (properly, to ascertain by seeing); used in a great variety of senses, figuratively, literally, euphemistically and inferentially; acknowledge, know, perceive.';
  const shortVerseH2708 = 'Leviticus 19:19 -- H2708 chu.ko.Ta/i: statute.';

  const res = dedupServedLexiconSheet({
    C2: tier1H3045,
    C3: [longerVerseH3045, shortVerseH2708].join('\n'),
    D3: RUN72_H2708_LINE,
  });

  assert.equal(res.count, 2);
  assert.equal(
    res.map.get('H3045'),
    tier1H3045,
    'Tier-1 plain dictionary line H3045 yada must NEVER be replaced by a longer verse-prefixed inflected form',
  );
  assert.equal(
    res.map.get('H2708'),
    RUN72_H2708_EXPECTED,
    'When a code only appears in verse-prefixed lines, the longest verse-prefixed gloss is kept',
  );
});

test('LS-3: class3WordInServedSheet admits recovered H2708 and refuses absent G4773 and H3610', () => {
  const res = dedupServedLexiconSheet({
    C3: [
      'H5959 almah: a lass (as veiled or private); damsel, maid, virgin.',
      RUN72_H2708_LINE,
    ].join('\n'),
  });

  assert.equal(class3WordInServedSheet('H2708', res.map), true);
  assert.equal(class3WordInServedSheet('WORD: chukotai', res.map), true);
  assert.equal(class3WordInServedSheet('H5959', res.map), true);
  assert.equal(class3WordInServedSheet('G4773', res.map), false);
  assert.equal(class3WordInServedSheet('H3610', res.map), false);
});

test('LS-4: Run 72 scale parity (37 Tier-1 + 107 Tier-2 = 144 entries, 0 Tier-1 replaced, sorted G then H)', () => {
  const tier1Lines: string[] = [];
  const tier1Expected = new Map<string, string>();
  for (let i = 1; i <= 37; i++) {
    const code = i <= 18 ? `G${1000 + i}` : `H${3000 + i}`;
    const line = `${code} word${i}: dictionary gloss ${i}.`;
    tier1Lines.push(line);
    tier1Expected.set(code, line);
  }

  // Add longer verse-prefixed duplicates for 7 Tier-1 codes + 107 distinct Tier-2 entries (including H2708)
  const tier2Lines: string[] = [
    'Genesis 4:1 -- ALSO IN THIS VERSE (see gloss above): H3045 ya.Da\'',
    RUN72_H2708_LINE,
  ];
  for (let i = 1; i <= 7; i++) {
    const code = `H${3020 + i}`;
    tier2Lines.push(
      `Genesis 1:${i} -- ${code} inflected.${i}: much longer verse-prefixed gloss that must not overwrite tier 1 dictionary entry ${i}.`,
    );
  }
  for (let i = 1; i <= 106; i++) {
    const code = i <= 53 ? `G${2000 + i}` : `H${4000 + i}`;
    const ref = i % 2 === 0 ? `1 Samuel 1:${(i % 25) + 1}` : `Matthew 1:${(i % 25) + 1}`;
    tier2Lines.push(`${ref} -- ${code} form.${i}: verse-prefixed gloss ${i}.`);
  }

  const res = dedupServedLexiconSheet({
    C2: tier1Lines.join('\n'),
    C3: tier2Lines.join('\n'),
  });

  assert.equal(res.count, 144);
  assert.equal(res.map.get('H2708'), RUN72_H2708_EXPECTED);
  assert.equal(res.text.includes('ALSO IN THIS VERSE'), false);
  for (const [code, expectedLine] of tier1Expected.entries()) {
    assert.equal(res.map.get(code), expectedLine, `Tier-1 entry ${code} must not be replaced`);
  }
  assert.equal(class3WordInServedSheet('H2708', res.map), true);
  assert.equal(class3WordInServedSheet('G4773', res.map), false);
  assert.equal(class3WordInServedSheet('H3610', res.map), false);

  // Verify rendered text lists G codes before H codes in ascending numeric order
  const renderedCodes = res.text
    .split('\n')
    .slice(1)
    .map(ln => ln.split(/\s+/)[0]);
  const sorted = [...renderedCodes].sort((a, b) =>
    a[0] !== b[0] ? a.localeCompare(b) : Number(a.slice(1)) - Number(b.slice(1)),
  );
  assert.deepEqual(renderedCodes, sorted);
});
