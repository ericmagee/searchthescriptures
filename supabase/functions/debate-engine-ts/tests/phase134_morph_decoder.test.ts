import { test } from 'node:test';
import assert from 'node:assert/strict';

import {
  decodeMorph,
  formatMorphPlain,
  formatWordFormLine,
  stripMorphMetadata,
} from '../core/morph_decoder.ts';

test('P134-1: WALL-18073 #2(a) exact example and WALL-18072 Greek forms decode verbatim with tvm= stripping', () => {
  assert.equal(stripMorphMetadata('V-2AAN tvm=1234'), 'V-2AAN');
  assert.equal(
    formatWordFormLine('Matthew 1:18', 'G4905', 'V-2AAN tvm=1234'),
    'Matthew 1:18 G4905: verb, second aorist, active, infinitive (V-2AAN)',
  );
  assert.equal(
    formatMorphPlain('V-PAI-3S tvm=0001'),
    'verb, present, active, indicative, third person, singular (V-PAI-3S)',
  );
  assert.equal(formatMorphPlain('R-GSF'), 'relative pronoun, genitive, singular, feminine (R-GSF)');
  assert.equal(
    formatMorphPlain('V-PNN'),
    'verb, present, middle or passive deponent, infinitive (V-PNN)',
  );
  assert.equal(
    formatMorphPlain('V-AAI-3S'),
    'verb, aorist, active, indicative, third person, singular (V-AAI-3S)',
  );
  assert.equal(formatMorphPlain('N-NSM'), 'noun, nominative, singular, masculine (N-NSM)');
  assert.equal(formatMorphPlain('T-GSF'), 'definite article, genitive, singular, feminine (T-GSF)');
});

test('P134-2: Full Greek Robinson POS matrix (verbs, participles, pronouns, adjectives, indeclinables, suffixes)', () => {
  const cases: Array<[string, string]> = [
    ['V-IPI-3S', 'verb, imperfect, passive, indicative, third person, singular (V-IPI-3S)'],
    ['V-APP-NSN', 'verb, aorist, passive, participle, nominative, singular, neuter (V-APP-NSN)'],
    ['V-RPP-NPM', 'verb, perfect, passive, participle, nominative, plural, masculine (V-RPP-NPM)'],
    ['V-2ADI-3S', 'verb, second aorist, middle deponent, indicative, third person, singular (V-2ADI-3S)'],
    ['V-PNS-2P', 'verb, present, middle or passive deponent, subjunctive, second person, plural (V-PNS-2P)'],
    ['V-FAM-2P', 'verb, future, active, imperative, second person, plural (V-FAM-2P)'],
    ['V-2AAN-ATT', 'verb, second aorist, active, infinitive, Attic (V-2AAN-ATT)'],
    ['A-NSF-C', 'adjective, nominative, singular, feminine, comparative (A-NSF-C)'],
    ['A-NUI', 'adjective, numeral, indeclinable (A-NUI)'],
    ['N-PRI', 'proper noun, indeclinable (N-PRI)'],
    ['N-LI', 'letter, indeclinable (N-LI)'],
    ['N-OI', 'other noun, indeclinable (N-OI)'],
    ['P-1NS', 'personal pronoun, first person, nominative, singular (P-1NS)'],
    ['P-2GP', 'personal pronoun, second person, genitive, plural (P-2GP)'],
    ['P-3NSM', 'personal pronoun, third person, nominative, singular, masculine (P-3NSM)'],
    ['P-ASM', 'personal pronoun, accusative, singular, masculine (P-ASM)'],
    ['D-NPM', 'demonstrative pronoun, nominative, plural, masculine (D-NPM)'],
    ['C-GPM', 'reciprocal pronoun, genitive, plural, masculine (C-GPM)'],
    ['X-NSM', 'indefinite pronoun, nominative, singular, masculine (X-NSM)'],
    ['I-NSM', 'interrogative pronoun, nominative, singular, masculine (I-NSM)'],
    ['K-NSM', 'correlative pronoun, nominative, singular, masculine (K-NSM)'],
    ['Q-NSM', 'correlative or interrogative pronoun, nominative, singular, masculine (Q-NSM)'],
    ['F-3ASM', 'reflexive pronoun, third person, accusative, singular, masculine (F-3ASM)'],
    ['S-1SNSM', 'possessive pronoun, first person singular, nominative, singular, masculine (S-1SNSM)'],
    ['CONJ', 'conjunction (CONJ)'],
    ['CONJ-N', 'conjunction, negative (CONJ-N)'],
    ['PREP', 'preposition (PREP)'],
    ['ADV', 'adverb (ADV)'],
    ['ADV-I', 'adverb, interrogative (ADV-I)'],
    ['PRT', 'particle (PRT)'],
    ['PRT-N', 'particle, negative (PRT-N)'],
    ['INJ', 'interjection (INJ)'],
    ['HEB', 'Hebrew transliterated word (HEB)'],
    ['ARAM', 'Aramaic transliterated word (ARAM)'],
  ];

  for (const [raw, expected] of cases) {
    const res = decodeMorph(raw);
    assert.equal(res.ok, true, `expected ok=true for ${raw}`);
    assert.equal(res.language, 'greek', `expected language=greek for ${raw}`);
    assert.equal(res.plain, expected, `mismatch for ${raw}`);
  }
});

test('P134-3: Hebrew (H...) and Aramaic (A...) OSHB/TAHOT codes decode cleanly with metadata stripping and compounds', () => {
  assert.equal(stripMorphMetadata('Hc/Vqw3ms dstrong=H559 hw=#04'), 'Hc/Vqw3ms');

  const cases: Array<[string, 'hebrew' | 'aramaic', string]> = [
    [
      'Hc/Vqw3ms dstrong=H559 hw=#04',
      'hebrew',
      'conjunction + verb, Qal, sequential imperfect, third person, masculine, singular (Hc/Vqw3ms)',
    ],
    ['HR dstrong=H9003 hw=#02', 'hebrew', 'preposition (HR)'],
    ['HTo', 'hebrew', 'direct object marker (HTo)'],
    ['HNpt', 'hebrew', 'proper noun (HNpt)'],
    ['HNp', 'hebrew', 'proper noun (HNp)'],
    ['HNcfsa dstrong=H2233A hw=#07', 'hebrew', 'noun, common, feminine, singular, absolute (HNcfsa)'],
    [
      'HR/Ncmsc/Sp3ms',
      'hebrew',
      'preposition + noun, common, masculine, singular, construct + pronominal suffix, third person, masculine, singular (HR/Ncmsc/Sp3ms)',
    ],
    ['HTd/Aamsa', 'hebrew', 'definite article + adjective, masculine, singular, absolute (HTd/Aamsa)'],
    ['HPp3ms', 'hebrew', 'personal pronoun, third person, masculine, singular (HPp3ms)'],
    ['HVhc', 'hebrew', 'verb, Hiphil, infinitive construct (HVhc)'],
    ['HVpcc', 'hebrew', 'verb, Piel, infinitive construct (HVpcc)'],
    ['HR/Vqcc', 'hebrew', 'preposition + verb, Qal, infinitive construct (HR/Vqcc)'],
    [
      'HR/Vqcc/Sp3ms',
      'hebrew',
      'preposition + verb, Qal, infinitive construct + pronominal suffix, third person, masculine, singular (HR/Vqcc/Sp3ms)',
    ],
    ['HVqaa', 'hebrew', 'verb, Qal, infinitive absolute (HVqaa)'],
    [
      'AVqrmsa',
      'aramaic',
      'verb, Peal, active participle, masculine, singular, absolute (AVqrmsa)',
    ],
    [
      'ANcbsd/Ta',
      'aramaic',
      'noun, common, both genders, singular, determined + affirmation particle (ANcbsd/Ta)',
    ],
    [
      'Ac/Vhp3mp',
      'aramaic',
      'conjunction + verb, Haphel, perfect, third person, masculine, plural (Ac/Vhp3mp)',
    ],
  ];

  for (const [raw, lang, expected] of cases) {
    const res = decodeMorph(raw);
    assert.equal(res.ok, true, `expected ok=true for ${raw}`);
    assert.equal(res.language, lang, `expected language=${lang} for ${raw}`);
    assert.equal(res.plain, expected, `mismatch for ${raw}`);
  }
});

test('P134-4: Safe fallback never throws or guesses on empty or unknown tokens', () => {
  assert.deepEqual(decodeMorph(''), {
    ok: false,
    language: 'unknown',
    code: '',
    description: '',
    plain: '',
  });
  assert.equal(formatWordFormLine('Matthew 1:18', 'G4905', ''), null);
  assert.equal(formatWordFormLine('Matthew 1:18', 'G4905', null), null);

  for (const raw of ['ZZZ-999', 'V-ZZZ-9Z', 'HZZZ', 'A999', 'N-XYZ tvm=99']) {
    const res = decodeMorph(raw);
    assert.equal(res.ok, false, `expected ok=false for ${raw}`);
    assert.equal(res.language, 'unknown');
    assert.equal(res.plain, stripMorphMetadata(raw));
  }
});

test('P134-5 (WALL-18271 B 5): an infinitive with a state letter that differs from its own form stays a bare code', () => {
  for (const code of ['HVqca', 'HVqac', 'HVqccc']) assert.equal(decodeMorph(code).ok, false, code);
});
