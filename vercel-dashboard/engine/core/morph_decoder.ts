/**
 * Pure, zero-dependency morphology decoder for `public.original_words.morph`.
 *
 * Supports:
 * - Greek Robinson codes (`TR-Scrivener1894`), stripping trailing `tvm=...` metadata.
 * - Hebrew (`H...`) and Aramaic (`A...`) OSHB/TAHOT codes (`Leningrad-TAHOT`),
 *   stripping trailing `dstrong=...` and `hw=#...` metadata.
 *
 * Emits plain-English word-form descriptions with the canonical code in parentheses
 * per WALL-18073 #2(a), e.g.:
 *   "verb, second aorist, active, infinitive (V-2AAN)"
 *
 * Fail-closed fallback: never throws and never guesses on unknown codes; returns
 * the cleaned raw code when a token cannot be decoded.
 */

export interface DecodedMorph {
  ok: boolean;
  language: 'greek' | 'hebrew' | 'aramaic' | 'unknown';
  code: string;
  description: string;
  plain: string;
}

const GREEK_INDECLINABLE_POS: Record<string, string> = {
  ADV: 'adverb',
  CONJ: 'conjunction',
  COND: 'conditional particle',
  PREP: 'preposition',
  PRT: 'particle',
  INJ: 'interjection',
  HEB: 'Hebrew transliterated word',
  ARAM: 'Aramaic transliterated word',
};

const GREEK_FIXED_CODES: Record<string, string> = {
  'N-PRI': 'proper noun, indeclinable',
  'N-LI': 'letter, indeclinable',
  'N-OI': 'other noun, indeclinable',
  'A-NUI': 'adjective, numeral, indeclinable',
};

const GREEK_DECLINABLE_POS: Record<string, string> = {
  N: 'noun',
  A: 'adjective',
  T: 'definite article',
  P: 'personal pronoun',
  R: 'relative pronoun',
  D: 'demonstrative pronoun',
  C: 'reciprocal pronoun',
  X: 'indefinite pronoun',
  I: 'interrogative pronoun',
  K: 'correlative pronoun',
  Q: 'correlative or interrogative pronoun',
  F: 'reflexive pronoun',
  S: 'possessive pronoun',
};

const GREEK_CASE: Record<string, string> = {
  N: 'nominative',
  V: 'vocative',
  G: 'genitive',
  D: 'dative',
  A: 'accusative',
};

const GREEK_NUMBER: Record<string, string> = {
  S: 'singular',
  P: 'plural',
};

const GREEK_GENDER: Record<string, string> = {
  M: 'masculine',
  F: 'feminine',
  N: 'neuter',
};

const GREEK_PERSON: Record<string, string> = {
  '1': 'first person',
  '2': 'second person',
  '3': 'third person',
};

const GREEK_VERB_TENSE: Record<string, string> = {
  P: 'present',
  I: 'imperfect',
  F: 'future',
  '2F': 'second future',
  A: 'aorist',
  '2A': 'second aorist',
  R: 'perfect',
  '2R': 'second perfect',
  L: 'pluperfect',
  '2L': 'second pluperfect',
  X: 'no tense stated',
};

const GREEK_VERB_VOICE: Record<string, string> = {
  A: 'active',
  M: 'middle',
  P: 'passive',
  E: 'middle or passive',
  D: 'middle deponent',
  O: 'passive deponent',
  N: 'middle or passive deponent',
  Q: 'impersonal active',
  X: 'no voice stated',
};

const GREEK_VERB_MOOD: Record<string, string> = {
  I: 'indicative',
  S: 'subjunctive',
  O: 'optative',
  M: 'imperative',
  N: 'infinitive',
  P: 'participle',
  R: 'imperative participle',
};

const HEBREW_VERB_STEM: Record<string, string> = {
  q: 'Qal',
  N: 'Niphal',
  p: 'Piel',
  P: 'Pual',
  h: 'Hiphil',
  H: 'Hophal',
  t: 'Hithpael',
  o: 'Polel',
  O: 'Polal',
  r: 'Hithpolel',
  m: 'Poel',
  M: 'Poal',
  k: 'Palel',
  K: 'Pulal',
  Q: 'Qal passive',
  l: 'Pilpel',
  L: 'Polpal',
  f: 'Hithpalpel',
  D: 'Nithpael',
  j: 'Pealal',
  i: 'Pilel',
  u: 'Hothpaal',
  c: 'Tiphil',
  v: 'Hishtaphel',
  w: 'Nithpalel',
  y: 'Nithpoel',
  z: 'Hithpoel',
};

const ARAMAIC_VERB_STEM: Record<string, string> = {
  q: 'Peal',
  Q: 'Peil',
  u: 'Hithpeel',
  p: 'Pael',
  P: 'Ithpaal',
  M: 'Hithpaal',
  a: 'Aphel',
  h: 'Haphel',
  s: 'Saphel',
  e: 'Shaphel',
  H: 'Hophal',
  i: 'Ithpeel',
  t: 'Hishtaphel',
  v: 'Ishtaphel',
  w: 'Hithaphel',
  o: 'Polel',
  z: 'Ithpoel',
  r: 'Hithpolel',
  f: 'Hithpalpel',
  b: 'Hephal',
  c: 'Tiphil',
  m: 'Poel',
  l: 'Palpel',
  L: 'Ithpalpel',
  O: 'Ophal',
  G: 'Ittaphal',
};

const OSHB_VERB_CONJ: Record<string, string> = {
  p: 'perfect',
  q: 'sequential perfect',
  i: 'imperfect',
  w: 'sequential imperfect',
  h: 'cohortative',
  j: 'jussive',
  v: 'imperative',
  r: 'active participle',
  s: 'passive participle',
  a: 'infinitive absolute',
  c: 'infinitive construct',
};

const OSHB_NOUN_TYPE: Record<string, string> = {
  c: 'common',
  g: 'gentilic',
  p: 'proper',
};

const OSHB_ADJ_TYPE: Record<string, string> = {
  a: 'adjective',
  c: 'cardinal number',
  g: 'gentilic adjective',
  o: 'ordinal number',
};

const OSHB_PRON_TYPE: Record<string, string> = {
  d: 'demonstrative pronoun',
  f: 'indefinite pronoun',
  i: 'interrogative pronoun',
  p: 'personal pronoun',
  r: 'relative pronoun',
};

const OSHB_PARTICLE_TYPE: Record<string, string> = {
  a: 'affirmation particle',
  d: 'definite article',
  e: 'exhortation particle',
  i: 'interrogative particle',
  j: 'interjection',
  m: 'demonstrative particle',
  n: 'negative particle',
  o: 'direct object marker',
  r: 'relative particle',
};

const OSHB_PERSON: Record<string, string> = {
  '1': 'first person',
  '2': 'second person',
  '3': 'third person',
};

const OSHB_GENDER: Record<string, string> = {
  m: 'masculine',
  f: 'feminine',
  b: 'both genders',
  c: 'common',
};

const OSHB_NUMBER: Record<string, string> = {
  s: 'singular',
  p: 'plural',
  d: 'dual',
};

const OSHB_STATE: Record<string, string> = {
  a: 'absolute',
  c: 'construct',
  d: 'determined',
};

/**
 * Strips trailing metadata annotations stored in `original_words.morph`
 * (e.g. Greek `tvm=NNNN`, Hebrew/Aramaic `dstrong=... hw=#NN`).
 */
export function stripMorphMetadata(raw: unknown): string {
  const s = String(raw ?? '').trim();
  if (!s) return '';
  return s.replace(/\s+(?:tvm|dstrong|hw)=.*$/i, '').trim();
}

function decodeGreekSuffix(pos: string, suffix: string): string | null {
  switch (suffix) {
    case 'ATT':
      return 'Attic';
    case 'K':
      return 'crasis';
    case 'ABB':
      return 'abbreviated';
    case 'N':
      return pos === 'PRT' || pos === 'CONJ' || pos === 'ADV' ? 'negative' : null;
    case 'I':
      return pos === 'ADV' || pos === 'PRT' ? 'interrogative' : null;
    case 'C':
      return pos === 'A' || pos === 'ADV' ? 'comparative' : pos === 'CONJ' ? 'crasis' : null;
    case 'S':
      return pos === 'A' || pos === 'ADV' ? 'superlative' : null;
    case 'P':
      return pos === 'R' || pos === 'D' || pos === 'I' || pos === 'X' || pos === 'K' || pos === 'Q'
        ? 'particle attached'
        : null;
    case 'T':
      return pos === 'A' || pos === 'N' ? 'transliterated' : null;
    default:
      return null;
  }
}

function decodeGreekCaseNumGen(seg: string): string[] | null {
  if (seg.length !== 3) return null;
  const c = GREEK_CASE[seg[0]];
  const n = GREEK_NUMBER[seg[1]];
  const g = GREEK_GENDER[seg[2]];
  if (!c || !n || !g) return null;
  return [c, n, g];
}

function decodeGreekVerb(parts: string[]): string | null {
  if (parts.length < 2 || parts.length > 4) return null;
  const tvm = parts[1];
  let idx = 0;
  let tenseKey = '';
  if (tvm.startsWith('2') && tvm.length === 4) {
    tenseKey = tvm.slice(0, 2);
    idx = 2;
  } else if (tvm.length === 3) {
    tenseKey = tvm[0];
    idx = 1;
  } else {
    return null;
  }

  const tense = GREEK_VERB_TENSE[tenseKey];
  const voice = GREEK_VERB_VOICE[tvm[idx]];
  const moodKey = tvm[idx + 1];
  const mood = GREEK_VERB_MOOD[moodKey];
  if (!tense || !voice || !mood) return null;

  const out: string[] = ['verb', tense, voice, mood];

  if (moodKey === 'N') {
    if (parts.length === 3) {
      const suf = decodeGreekSuffix('V', parts[2]);
      if (!suf) return null;
      out.push(suf);
    } else if (parts.length > 3) {
      return null;
    }
    return out.join(', ');
  }

  if (parts.length < 3) return null;
  const formSeg = parts[2];

  if (moodKey === 'P' || moodKey === 'R') {
    const cng = decodeGreekCaseNumGen(formSeg);
    if (!cng) return null;
    out.push(...cng);
  } else {
    if (formSeg.length !== 2) return null;
    const person = GREEK_PERSON[formSeg[0]];
    const num = GREEK_NUMBER[formSeg[1]];
    if (!person || !num) return null;
    out.push(person, num);
  }

  if (parts.length === 4) {
    const suf = decodeGreekSuffix('V', parts[3]);
    if (!suf) return null;
    out.push(suf);
  }

  return out.join(', ');
}

function decodeGreekCode(code: string): string | null {
  if (GREEK_FIXED_CODES[code]) return GREEK_FIXED_CODES[code];

  const parts = code.split('-');
  const pos = parts[0];

  if (GREEK_INDECLINABLE_POS[pos]) {
    const out = [GREEK_INDECLINABLE_POS[pos]];
    for (let i = 1; i < parts.length; i++) {
      const suf = decodeGreekSuffix(pos, parts[i]);
      if (!suf) return null;
      out.push(suf);
    }
    return out.join(', ');
  }

  if (pos === 'V') return decodeGreekVerb(parts);

  const declLabel = GREEK_DECLINABLE_POS[pos];
  if (!declLabel || parts.length < 2 || parts.length > 3) return null;

  const detail = parts[1];
  const out: string[] = [declLabel];

  if (pos === 'P') {
    if (detail.length === 3 && GREEK_PERSON[detail[0]] && GREEK_CASE[detail[1]] && GREEK_NUMBER[detail[2]]) {
      out.push(GREEK_PERSON[detail[0]], GREEK_CASE[detail[1]], GREEK_NUMBER[detail[2]]);
    } else if (detail.length === 4 && GREEK_PERSON[detail[0]]) {
      const cng = decodeGreekCaseNumGen(detail.slice(1));
      if (!cng) return null;
      out.push(GREEK_PERSON[detail[0]], ...cng);
    } else if (detail.length === 3) {
      const cng = decodeGreekCaseNumGen(detail);
      if (!cng) return null;
      out.push(...cng);
    } else {
      return null;
    }
  } else if (pos === 'F') {
    if (detail.length !== 4 || !GREEK_PERSON[detail[0]]) return null;
    const cng = decodeGreekCaseNumGen(detail.slice(1));
    if (!cng) return null;
    out.push(GREEK_PERSON[detail[0]], ...cng);
  } else if (pos === 'S') {
    if (detail.length === 5 && GREEK_PERSON[detail[0]] && GREEK_NUMBER[detail[1]]) {
      const cng = decodeGreekCaseNumGen(detail.slice(2));
      if (!cng) return null;
      out.push(`${GREEK_PERSON[detail[0]]} ${GREEK_NUMBER[detail[1]]}`, ...cng);
    } else if (detail.length === 3) {
      const cng = decodeGreekCaseNumGen(detail);
      if (!cng) return null;
      out.push(...cng);
    } else {
      return null;
    }
  } else {
    const cng = decodeGreekCaseNumGen(detail);
    if (!cng) return null;
    out.push(...cng);
  }

  if (parts.length === 3) {
    const suf = decodeGreekSuffix(pos, parts[2]);
    if (!suf) return null;
    out.push(suf);
  }

  return out.join(', ');
}

function decodeOshbGns(rest: string, out: string[]): boolean {
  let idx = 0;
  if (idx < rest.length) {
    const ch = rest[idx];
    if (ch !== 'x') {
      const g = OSHB_GENDER[ch];
      if (!g) return false;
      out.push(g);
    }
    idx++;
  }
  if (idx < rest.length) {
    const ch = rest[idx];
    if (ch !== 'x') {
      const n = OSHB_NUMBER[ch];
      if (!n) return false;
      out.push(n);
    }
    idx++;
  }
  if (idx < rest.length) {
    const ch = rest[idx];
    if (ch !== 'x') {
      const st = OSHB_STATE[ch];
      if (!st) return false;
      out.push(st);
    }
    idx++;
  }
  return idx === rest.length;
}

function decodeOshbPgn(rest: string, out: string[]): boolean {
  let idx = 0;
  if (idx < rest.length) {
    const ch = rest[idx];
    if (ch !== 'x') {
      const p = OSHB_PERSON[ch];
      if (!p) return false;
      out.push(p);
    }
    idx++;
  }
  if (idx < rest.length) {
    const ch = rest[idx];
    if (ch !== 'x') {
      const g = OSHB_GENDER[ch];
      if (!g) return false;
      out.push(g);
    }
    idx++;
  }
  if (idx < rest.length) {
    const ch = rest[idx];
    if (ch !== 'x') {
      const n = OSHB_NUMBER[ch];
      if (!n) return false;
      out.push(n);
    }
    idx++;
  }
  return idx === rest.length;
}

function decodeOshbSegment(seg: string, lang: 'hebrew' | 'aramaic'): string | null {
  if (!seg) return null;
  const pos = seg[0];

  if (pos === 'C' || pos === 'c') {
    return seg.length === 1 ? 'conjunction' : null;
  }
  if (pos === 'D') {
    return seg.length === 1 ? 'adverb' : null;
  }
  if (pos === 'R') {
    if (seg === 'R') return 'preposition';
    if (seg === 'Rd') return 'preposition with definite article';
    return null;
  }
  if (pos === 'T') {
    if (seg.length !== 2) return null;
    return OSHB_PARTICLE_TYPE[seg[1]] ?? null;
  }
  if (pos === 'S') {
    if (seg.length < 2) return null;
    const kind = seg[1];
    if (kind === 'd' && seg.length === 2) return 'directional he suffix';
    if (kind === 'h' && seg.length === 2) return 'paragogic he suffix';
    if (kind === 'n' && seg.length === 2) return 'paragogic nun suffix';
    if (kind === 'p') {
      const out = ['pronominal suffix'];
      if (!decodeOshbPgn(seg.slice(2), out)) return null;
      return out.join(', ');
    }
    return null;
  }
  if (pos === 'P') {
    if (seg.length < 2) return null;
    const pType = OSHB_PRON_TYPE[seg[1]];
    if (!pType) return null;
    const out = [pType];
    if (seg.length > 2) {
      const rest = seg.slice(2);
      if (OSHB_PERSON[rest[0]] || rest[0] === 'x') {
        if (!decodeOshbPgn(rest, out)) return null;
      } else if (!decodeOshbGns(rest, out)) {
        return null;
      }
    }
    return out.join(', ');
  }
  if (pos === 'N') {
    if (seg.length < 2) return null;
    const nType = OSHB_NOUN_TYPE[seg[1]];
    if (!nType) return null;
    if (seg[1] === 'p') {
      // Proper nouns: `Np` (OSHB) or `Npt` (TAHOT proper-noun extension); optional gender/number/state.
      if (seg === 'Np' || seg === 'Npt') return 'proper noun';
      const out = ['proper noun'];
      if (!decodeOshbGns(seg.slice(2), out)) return null;
      return out.join(', ');
    }
    const out = ['noun', nType];
    if (seg.length > 2 && !decodeOshbGns(seg.slice(2), out)) return null;
    return out.join(', ');
  }
  if (pos === 'A') {
    if (seg.length < 2) return null;
    const aType = OSHB_ADJ_TYPE[seg[1]];
    if (!aType) return null;
    const out = [aType];
    if (seg.length > 2 && !decodeOshbGns(seg.slice(2), out)) return null;
    return out.join(', ');
  }
  if (pos === 'V') {
    if (seg.length < 3) return null;
    const stems = lang === 'aramaic' ? ARAMAIC_VERB_STEM : HEBREW_VERB_STEM;
    const stem = stems[seg[1]];
    const conjKey = seg[2];
    const conj = OSHB_VERB_CONJ[conjKey];
    if (!stem || !conj) return null;
    const out = ['verb', stem, conj];
    const rest = seg.slice(3);
    if (conjKey === 'r' || conjKey === 's') {
      if (rest.length > 0 && !decodeOshbGns(rest, out)) return null;
    } else if (conjKey === 'a' || conjKey === 'c') {
      // `original_words` repeats the state after an infinitive (`Vqcc`, `Vqaa`): the same letter only.
      if (rest.length > 0 && rest !== conjKey) return null;
    } else {
      if (rest.length > 0 && !decodeOshbPgn(rest, out)) return null;
    }
    return out.join(', ');
  }

  return null;
}

function decodeOshbCode(code: string): { language: 'hebrew' | 'aramaic'; description: string } | null {
  if (code.length < 2) return null;
  const langChar = code[0];
  if (langChar !== 'H' && langChar !== 'A') return null;
  const language = langChar === 'H' ? 'hebrew' : 'aramaic';
  const segments = code.slice(1).split('/');
  if (segments.length === 0 || segments.some(s => !s)) return null;

  const decoded: string[] = [];
  for (const seg of segments) {
    const part = decodeOshbSegment(seg, language);
    if (!part) return null;
    decoded.push(part);
  }
  return { language, description: decoded.join(' + ') };
}

/**
 * Decodes an `original_words.morph` value into plain English plus its canonical code.
 * Never throws; returns `{ ok: false, plain: code }` on unrecognized inputs.
 */
export function decodeMorph(raw: unknown): DecodedMorph {
  const code = stripMorphMetadata(raw);
  if (!code) {
    return { ok: false, language: 'unknown', code: '', description: '', plain: '' };
  }

  // Greek Robinson codes (`HEB` and `ARAM` are Greek NT transliteration tags, NOT OSHB Hebrew/Aramaic).
  const isOshbCandidate =
    (code.startsWith('H') || code.startsWith('A')) &&
    code !== 'HEB' &&
    code !== 'ARAM' &&
    !code.startsWith('ADV') &&
    !code.startsWith('A-');

  if (isOshbCandidate) {
    const oshb = decodeOshbCode(code);
    if (oshb) {
      return {
        ok: true,
        language: oshb.language,
        code,
        description: oshb.description,
        plain: `${oshb.description} (${code})`,
      };
    }
    return { ok: false, language: 'unknown', code, description: '', plain: code };
  }

  const greekDesc = decodeGreekCode(code);
  if (greekDesc) {
    return {
      ok: true,
      language: 'greek',
      code,
      description: greekDesc,
      plain: `${greekDesc} (${code})`,
    };
  }

  return { ok: false, language: 'unknown', code, description: '', plain: code };
}

/**
 * Convenience wrapper returning `"<plain description> (<CODE>)"` when recognized,
 * or the cleaned raw code on fallback (empty string for empty input).
 */
export function formatMorphPlain(raw: unknown): string {
  return decodeMorph(raw).plain;
}

/**
 * Formats one WALL-18073 #2(a) word-form line:
 *   "Matthew 1:18 G4905: verb, second aorist, active, infinitive (V-2AAN)"
 * Returns `null` when `rawMorph` is empty after stripping metadata.
 */
export function formatWordFormLine(ref: string, strongs: string, rawMorph: unknown): string | null {
  const plain = formatMorphPlain(rawMorph);
  if (!plain) return null;
  const cleanRef = String(ref || '').trim();
  const cleanSn = String(strongs || '').trim();
  const head = [cleanRef, cleanSn].filter(Boolean).join(' ');
  return head ? `${head}: ${plain}` : plain;
}
