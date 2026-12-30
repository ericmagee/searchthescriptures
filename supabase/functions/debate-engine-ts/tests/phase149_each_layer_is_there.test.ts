/**
 * W4, Wall 18426 A 1 and A 3: a layer is tested for what must be there (a verse, a word of that verse, another verse),
 * so no other word for a blank passes; and a CONFIRMED forfeit with a layer left out goes back once. No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { givesWordOf, rememberVerseWords, rememberWords } from '../core/original_words.ts';
import { blankLayersLine, hasValidDecisionLayers, layersLeftBlank } from '../core/readers_layers_rule.ts';
import { hasFourValidLayers } from '../core/verdict_ledger.ts';
import { checkEnforcerFourLayerSubstance } from '../core/panel_pipeline.ts';
import { collectClearedClass2LinkQuestionDisplayItems } from '../core/bad_testimony_dashboard.ts';
import { runMidDebateConcededGroundForfeitCheck } from '../orchestrator/stages_rounds.ts';

// This file holds the forfeit check of the three gates; the check on a step taken back has phase341.
for (const k of ['STEP_AGAIN_DEFENDER_ENABLED', 'STEP_AGAIN_CHALLENGER_ENABLED']) process.env[k] = 'false';

const ROWS = JSON.parse(fs.readFileSync(new URL('./fixtures/served_words.json', import.meta.url), 'utf8'));
rememberVerseWords(['matthew 1:18', 'matthew 1:20', 'matthew 1:25'], ROWS.original_words);
rememberWords(ROWS.words, ROWS.words);

const SW = 'FOUR_LAYERS_REQUIRED_ENABLED';
async function on(fn: () => unknown, value = 'true') {
  const prev = process.env[SW];
  process.env[SW] = value;
  try {
    await fn();
  } finally {
    prev === undefined ? delete process.env[SW] : (process.env[SW] = prev);
  }
}
const FULL = {
  l1: 'Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
  l2: 'ginosko (G1097), knew',
  l3: 'Matthew 1:24 "and took unto him his wife"',
  links: { l1: 'The row says he knew her not.', l2: 'The word is the word for the union.', l3: 'The row names the taking.' },
  l4: 'The withholding runs from the taking to the birth.',
};
const blank = (part: Record<string, unknown>) => layersLeftBlank({ ...FULL, ...part });

test('EL-1: no other word for a blank passes, in any lower layer, on either gate', () =>
  on(() => {
    assert.deepEqual(blank({}), []);
    for (const k of ['l1', 'l2', 'l3']) {
      for (const v of ['not applicable', 'not at issue', 'None laid in the record', 'no word is laid', 'the words of the keystone', 'see above', 'omitted by the side']) {
        assert.ok(blank({ [k]: v }).includes(k), `${k}: ${v}`);
        assert.equal(hasFourValidLayers({ ...FULL, [k]: v } as any, { requireLinks: true }), false, `${k}: ${v}`);
        assert.equal(hasValidDecisionLayers({ ...FULL, [k]: v }, true), false, `${k}: ${v}`);
      }
    }
  }));

test('EL-2: `l3` holds a verse other than the `l1` verse', () =>
  on(() => {
    assert.deepEqual(blank({ l3: FULL.l1 }), ['l3']);
    assert.deepEqual(blank({ l3: 'Matt. 1:25 "till she had brought forth"' }), ['l3']);
    assert.deepEqual(blank({ l3: 'Matt. 1:25; Rom. 1:3 "made of the seed of David"' }), []);
    assert.deepEqual(blank({ l3: ['Romans 1:3 "seed of David"', 'Acts 2:30 "fruit of his loins"'] }), []);
    assert.deepEqual(blank({ l3: 'Matthew 1:24-25 "and took unto him his wife: And knew her not"' }), []);
  }));

test('EL-3: `l2` gives a word of the `l1` verse: by number, by spelling, in a changed form; a word of another verse does not pass', () =>
  on(() => {
    for (const l2 of ['G1097', 'eginosken (G1097)', 'ginōskō, to know', 'eginōsken, knew', 'ouk (G3756), not']) assert.deepEqual(blank({ l2 }), [], l2);
    for (const l2 of ['bethulah (H1330)', 'H1330', 'parthenos (G3933), virgin', 'the word knew', 'knew']) assert.deepEqual(blank({ l2 }), ['l2'], l2);
    // The dictionary numbers "was" G2258, the word table G1510: a number that the table never uses is taken as given.
    assert.equal(givesWordOf('en (G2258), was', ['Matthew 1:18']), true);
    // A verse whose words are not known here: a number or Hebrew or Greek letters.
    assert.equal(givesWordOf('karpos (G2590), fruit', ['Acts 2:30']), true);
    assert.equal(givesWordOf('καρπός', ['Acts 2:30']), true);
    assert.equal(givesWordOf('fruit', ['Acts 2:30']), false);
    // A name in the English of the KJV is not the word (Wall 18454 A 3); its number, letters or original spelling is.
    for (const l2 of ['Not needed: Joseph is named', 'Mary and Joseph are named in the row', "Joseph's name stands in the row", 'Christ']) {
      assert.equal(givesWordOf(l2, ['Matthew 1:18']), false, l2);
    }
    for (const l2 of ['Joseph (G2501)', 'Iōsēph, Joseph', 'Ἰωσήφ', 'Maria, Mary', 'Marias, Mary', 'Christou, of Christ']) {
      assert.equal(givesWordOf(l2, ['Matthew 1:18']), true, l2);
    }
  }));

test('EL-4: the send-back names the layer and what is missing', () =>
  on(() => {
    const obj = { entries: [{ layers: { ...FULL, l2: 'H1330', l3: FULL.l1 } }, { layers: { ...FULL, l2: '' } }] };
    assert.equal(
      blankLayersLine(obj, ['entries[0]', 'entries[1]']),
      '\nLeft blank: entries[0]: l2 (gives no Hebrew or Greek word of the `l1` verse), l3 (names no verse other than the `l1` verse); entries[1]: l2.',
    );
  }));

test('EL-5: with nothing set, every one of these is as it was', () =>
  on(() => {
    for (const part of [{ l2: 'not applicable' }, { l3: FULL.l1 }, { l2: 'H1330' }]) {
      assert.deepEqual(blank(part), []);
      assert.equal(hasValidDecisionLayers({ ...FULL, ...part }, true), true);
    }
  }, 'false'));

test('EL-6: an answer LEADS prints only the layers that the side laid, with no mark for one it did not lay', () => {
  const state = {
    class2_link_question_decisions: [
      { side: 'DEFENDER', round: 'CR1', quote: 'a step', answer: 'LEADS', outcome: 'CLEARED_LEADS', layers: { ...FULL, l2: 'NOT LAID' } },
    ],
  } as any;
  return on(() => {
    for (const none of ['NOT LAID', '', 'none', 'N/A', null]) {
      state.class2_link_question_decisions[0].layers.l2 = none;
      const text = collectClearedClass2LinkQuestionDisplayItems(state)[0].layers_text;
      assert.match(text, /^\[L1\] Matthew 1:25 .*\[L3\] .*\[L4\] /);
      assert.doesNotMatch(text, /\[L2\]|MISSING|LEFT BLANK|NOT LAID/);
    }
    state.class2_link_question_decisions[0].layers.l2 = FULL.l2;
    assert.ok(collectClearedClass2LinkQuestionDisplayItems(state)[0].layers_text.includes(`[L2] ${FULL.l2}`));
  });
});

const V = {
  J: 'John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God."',
  R: 'Romans 1:3 "which was made of the seed of David according to the flesh;"',
  M: 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."',
};
const VERSES = [
  { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
  { book: 'John', chapter: 1, verse: 13, text: 'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.' },
  { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
];
const SIDES = {
  DEFENDER: { rounds: ['CR1', 'CR2'], verse: V.J, ref: 'John 1:13', word: 'haima (G129), blood' },
  CHALLENGER: { rounds: ['DR1', 'DR2'], verse: V.R, ref: 'Romans 1:3', word: 'sperma (G4690), seed' },
} as const;
const seat = (s: string, fam: string, api_model: string) => ({ seat: s, fam, api_model, max_tokens: 16000 });

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const x = SIDES[side];
  const line = (l2: string) => `[L1] ${x.verse} | ${l2 ? `[L2] ${l2} | ` : ''}[L3] ${V.M} | [LINKS] L1: The verse is the one the side withdrew. ${l2 ? 'L2: The word is the one the side took from that verse. ' : ''}L3: The second row is the one the side still holds. | [L4] ${x.rounds[1]} rests its claim on ${x.ref}, which the same side withdrew in ${x.rounds[0]}.`;
  const cp = {
    run_token: 't',
    seats: { judges: [], enforcer: seat('sol62', 'openai', 'gpt-6.2-sol'), enforcer2: seat('ergo', 'bedrock', 'amazon.ergo-1.0') },
    enforcer_posture_exchanges: {},
    verse_sheets: { r1: VERSES },
    rounds: {
      CR1: `D1 rests on ${V.M}`,
      DR1: 'C1.',
      CR2: 'D.',
      DR2: 'C.',
      [x.rounds[0]]: `${V.M} The word is ${x.word}. I withdraw ${x.verse} as a witness for the begetting.`,
      [x.rounds[1]]: `${x.ref} proves the begetting directly and establishes the link on ${x.ref}.`,
    },
    mid_debate_grants: {
      after_r2: { seat: 'ergo', skipped: false, error: null, raw_text: '', entries: [{ side, round: x.rounds[0], kind: 'WITHDRAWAL', quote: `I withdraw ${x.ref} as a witness for the begetting.` }] },
    },
  } as any;
  const run = async (first: string, second: string | Error) => {
    const asked: any[] = [];
    const t = {
      llm: {
        call: async (r: any) => {
          asked.push(r);
          if (r.stage === 'FORFEIT_CHECK_R2') return { text: first };
          if (r.stage === 'FORFEIT_CHECK_R2_SENDBACK') {
            if (second instanceof Error) throw second;
            return { text: second };
          }
          return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${line(x.word)}` };
        },
      },
      db: { readVersesByRefs: async () => VERSES },
    } as any;
    return { res: await runMidDebateConcededGroundForfeitCheck(cp, 'R2', t), asked };
  };

  test(`EL-7 (${side}): a CONFIRMED forfeit with [L2] left out goes back once, and stands when the layer is given`, () =>
    on(async () => {
      const { res, asked } = await run(`FORFEIT: F1 -- CONFIRMED -- ${line('')}`, `FORFEIT: F1 -- CONFIRMED -- ${line(x.word)}\nFORFEIT: F9 -- CONFIRMED -- ${line(x.word)}`);
      assert.deepEqual(res.forfeit?.offending_sides, [side]);
      assert.deepEqual(asked.map(a => a.stage), ['FORFEIT_CHECK_R2', 'FORFEIT_CHECK_R2_SENDBACK', 'FORFEIT_CHECK_R2_OVERSIGHT']);
      const last = asked[1].messages.at(-1).content;
      assert.ok(last.includes('[L2] absent') && last.includes('CONFIRMED / NOT CONFIRMED ruling unchanged'));
      assert.equal(asked[1].cache_key, asked[0].cache_key);
      assert.equal(res.costs.length, 3);
    }));

  test(`EL-8 (${side}): whole at the first answer: no second call; still blank, or the second call fails: held, and it is asked once only`, () =>
    on(async () => {
      const whole = await run(`FORFEIT: F1 -- CONFIRMED -- ${line(x.word)}`, new Error('must not be called'));
      assert.deepEqual(whole.res.forfeit?.offending_sides, [side]);
      assert.equal(whole.asked.length, 2);
      for (const second of [`FORFEIT: F1 -- CONFIRMED -- ${line('')}`, '', new Error('down')]) {
        const { res, asked } = await run(`FORFEIT: F1 -- CONFIRMED -- ${line('')}`, second);
        assert.equal(res.forfeit, null);
        assert.equal(asked.length, 2);
        assert.match(res.logs[0].cure_reason!, /FORFEIT HELD .*\[L1\]\+\[L2\]\+\[L3\]\+\[L4\].*\[L2\] absent/);
        assert.equal(res.costs.length, 2);
      }
      // NOT CONFIRMED is a decision too: without its layers it goes back once, and the return never makes a forfeit of it (L8-4 b, Wall 19767 C).
      for (const second of [`FORFEIT: F1 -- NOT CONFIRMED -- ${line(x.word)}`, `FORFEIT: F1 -- CONFIRMED -- ${line(x.word)}`, 'FORFEIT: F1 -- NOT CONFIRMED -- the claim was contested', '', new Error('down')]) {
        const no = await run('FORFEIT: F1 -- NOT CONFIRMED -- the claim was contested', second);
        assert.equal(no.asked.length, 2);
        assert.equal(no.res.forfeit, null);
        assert.match(no.res.logs[0].cure_reason!, /NOT CONFIRMED by Primary Enforcer/);
        const whole = typeof second === 'string' && second.startsWith(`FORFEIT: F1 -- NOT CONFIRMED -- ${line(x.word)}`);
        assert.equal(/its layers are not whole/.test(no.res.logs[0].cure_reason!), !whole);
      }
      const wholeNo = await run(`FORFEIT: F1 -- NOT CONFIRMED -- ${line(x.word)}`, new Error('must not be called'));
      assert.equal(wholeNo.asked.length, 1);
      assert.equal(wholeNo.res.forfeit, null);
    }));
}

test("EL-9: an enforcer's [L2] is a word of its [L1] verse, not any word of the record", () =>
  on(() => {
    const rounds = `${V.M} ${V.R} The word bethulah (H1330) and gennao (G1080).`;
    const map = new Map(VERSES.map(r => [`${r.book.toLowerCase()} ${r.chapter}:${r.verse}`, r.text]));
    const why = (l2: string) => `[L1] ${V.M} | [L2] ${l2} | [L3] ${V.R} | [L4] The finding stands before the taking.`;
    assert.deepEqual(checkEnforcerFourLayerSubstance(why('bethulah (H1330)'), 'E-SYN', rounds, map).missing, ['[L2] gives no Hebrew or Greek word of the [L1] verse']);
    assert.equal(checkEnforcerFourLayerSubstance(why('sunerchomai (G4905)'), 'E-SYN', rounds, map).ok, true);
  }));
