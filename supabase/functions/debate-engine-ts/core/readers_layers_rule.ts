/**
 * Layers on every decision: readers' and enforcers' half (WALL-17360, WALL-17470, WALL-17475 C/D/E;
 * text `668d4806e:fairjudge/w1/next_test/layers_rule_w1_d4.md`, 130-character form).
 * Switch `READERS_ENFORCERS_LAYERS_RULE_ENABLED`, default OFF (OFF = every prompt unchanged).
 * Record only: no decision, count or grade is changed by a missing layer.
 */
export const READERS_ENFORCERS_LAYERS_RULE_130 =
  'LAYERS ON EVERY DECISION: every decision you give carries `layers`:\n' +
  '`l1`, the one KJV verse the line or link turns on, whole;\n' +
  '`l2`, the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID;\n' +
  '`l3`, the supporting verses laid in the record, each whole;\n' +
  '`links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your decision;\n' +
  'A layer marked NOT LAID has no link.\n' +
  '`l4`, your decision. It stands on at least two of the lower layers. L4 field length MAX is 130 char.\n' +
  'Where the decision turns on the words of the record and on no verse, write `l1`: NO VERSE, and quote the words of the record with their round tag; `l4` then stands on those quoted words.\n' +
  'A decision without layers is recorded as a violation.';

/**
 * Central Enforcer variant (`WALL-17475 C1 & E(2)`): identical 130-char rule with NO `NO VERSE`
 * escape, because `NO VERSE` is NOT open to a Central Enforcer grade.
 */
export const READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE =
  'LAYERS ON EVERY DECISION: every decision you give carries `layers`:\n' +
  '`l1`, the one KJV verse the line or link turns on, whole;\n' +
  '`l2`, the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID;\n' +
  '`l3`, the supporting verses laid in the record, each whole;\n' +
  '`links`, for each lower layer shown, one sentence: how that layer, in its own words, carries your decision;\n' +
  'A layer marked NOT LAID has no link.\n' +
  '`l4`, your decision. It stands on at least two of the lower layers. L4 field length MAX is 130 char.\n' +
  'A decision without layers is recorded as a violation.';

export const JUDGE_L4_CHECKER_LINE = "A judge's L4 field length MAX is 240 char.";

export const ENFORCER_L2_SPEC_LINE =
  '[L2] the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID';

const LY_OBJ = '{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}';
const LY = `"layers":${LY_OBJ}`;

export function readersLayersRuleEnabled(env?: Record<string, string | undefined>): boolean {
  const e =
    env ??
    ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.READERS_ENFORCERS_LAYERS_RULE_ENABLED ?? '').trim());
}

/** Each edit: [text that must stand once in the prompt, its replacement]. */
const RULE_BLOCK = (tail: string) => `${READERS_ENFORCERS_LAYERS_RULE_130}\n${tail}`;
const CLASS1_LINE = 'A CLASS 1 decision always names its verse.\n';

const P1_EDITS: Array<[string, string]> = [
  [
    'CRITICAL DISCIPLINE:',
    RULE_BLOCK(
      CLASS1_LINE +
        'The card holds the layers the debater showed. `layers` holds your own, for your decision to enter the line.\n\nCRITICAL DISCIPLINE:',
    ),
  ],
  ['that round>","class":', `that round>",${LY},"class":`],
];

const P2_EDITS: Array<[string, string]> = [
  [
    'CRITICAL DISCIPLINE:',
    RULE_BLOCK(
      CLASS1_LINE +
        'Each objection carries layers, and so does each entry you let stand.\n\nCRITICAL DISCIPLINE:',
    ),
  ],
  [
    'omit it from "flags" (emit {"flags":[]} if none trigger).',
    'omit it from "flags" (emit "flags":[] if none trigger) and list it in "stands" with its layers.',
  ],
  ['{"flags":[{"step1_idx":<step1_idx>,"flag_type"', `{"flags":[{"step1_idx":<step1_idx>,${LY},"flag_type"`],
  [
    '"explanation":"<1-2 factual sentences>"}]}',
    `"explanation":"<1-2 factual sentences>"}],"stands":[{"step1_idx":<step1_idx>,${LY}}]}`,
  ],
];

const P3_EDITS: Array<[string, string]> = [
  ['DECISION RULES:', RULE_BLOCK(CLASS1_LINE + '\nDECISION RULES:')],
  ['{"decisions":[{"step1_idx":<step1_idx>,"action"', `{"decisions":[{"step1_idx":<step1_idx>,${LY},"action"`],
  ['[{"flag_id":"<id>","action"', `[{"flag_id":"<id>",${LY},"action"`],
];

const P5_EDITS: Array<[string, string]> = [
  [
    'Return strict JSON and nothing else: {"items":[{"num":<n>,"laid_again"',
    `${RULE_BLOCK('')}Return strict JSON and nothing else: {"items":[{"num":<n>,${LY},"laid_again"`,
  ],
];

const P6_EDITS: Array<[string, string]> = [
  [
    'Return strict JSON and nothing else: {"items":[{"side"',
    `${RULE_BLOCK(JUDGE_L4_CHECKER_LINE + '\n')}Each object in \`items\` carries \`layers\` for the answers it gives other than null. \`unequal_layers\`, \`outside_layers\` and \`taken_as_given_layers\` carry one each. The \`layers\` of a violation carry your YES on that point.\nReturn strict JSON and nothing else: {"items":[{"side"`,
  ],
  [
    '{"items":[{"side":"DEFENDER|CHALLENGER","point":"STRONGEST|WEAKEST","named":',
    `{"items":[{"side":"DEFENDER|CHALLENGER","point":"STRONGEST|WEAKEST",${LY},"named":`,
  ],
  ['"unequal":"YES|NO"', `"unequal_layers":${LY_OBJ},"unequal":"YES|NO"`],
  ['"outside":"YES|NO"', `"outside_layers":${LY_OBJ},"outside":"YES|NO"`],
  ['"taken_as_given":"YES|NO"', `"taken_as_given_layers":${LY_OBJ},"taken_as_given":"YES|NO"`],
  ['"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."} or null}]}', `${LY}}]}`],
];

const OVERSIGHT_EDITS: Array<[string, string]> = [
  [
    '\nRETURN STRICT JSON AND NOTHING ELSE:',
    `\n${RULE_BLOCK(JUDGE_L4_CHECKER_LINE + '\n')}\nRETURN STRICT JSON AND NOTHING ELSE:`,
  ],
  [
    '"decisions":[{"seat":"...","item_id":"...","verdict":"APPROVE|VETO|ENFORCE_CONCEDED","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."}]',
    `"decisions":[{"seat":"...","item_id":"...",${LY},"verdict":"APPROVE|VETO|ENFORCE_CONCEDED","reason":"..."}]`,
  ],
];
const OVERSIGHT_REVIEW_EDIT: [string, string] = [
  '"violation_reviews":[{"seat":"...","num":1,"verdict"',
  `"violation_reviews":[{"seat":"...","num":1,${LY},"verdict"`,
];
const OVERSIGHT_CONCEDE_EDIT: [string, string] = [
  '"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE","lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]',
  `"concede_answers":[{"id":"D2",${LY},"answer":"AGREE|OVERRIDE","lines":["[CR2] ..."]}]`,
];

const CENTRAL_ENFORCER_EDITS: Array<[string, string]> = [
  [
    '\nYou are the CENTRAL ENFORCER (`E-CENTRAL-REF`).',
    `\n${READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE}\n${JUDGE_L4_CHECKER_LINE}\nYou are the CENTRAL ENFORCER (\`E-CENTRAL-REF\`).`,
  ],
  [
    '`[L2]` Hebrew/Greek when at issue',
    '`[L2]` the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID',
  ],
  [
    '{"id":"D1","kind":"link","grade":"STANDS|NARROWED_SPARED|CONCEDED|UNFOOTED_L4","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."}',
    `{"id":"D1","kind":"link",${LY},"grade":"STANDS|NARROWED_SPARED|CONCEDED|UNFOOTED_L4","reason":"..."}`,
  ],
  [
    '{"id":"V1","kind":"answer_check","grade":"MEETS|MISSES|UNANSWERED","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."}',
    `{"id":"V1","kind":"answer_check",${LY},"grade":"MEETS|MISSES|UNANSWERED","reason":"..."}`,
  ],
  [
    '{"id":"P1","kind":"collision","grade":"STANDS|DEFENDER_LINK_BROKEN|CHALLENGER_LINK_BROKEN|UNDERDETERMINED","layers":{"l1":"...","l2":"...","l3":"...","l4":"..."},"reason":"..."}',
    `{"id":"P1","kind":"collision",${LY},"grade":"STANDS|DEFENDER_LINK_BROKEN|CHALLENGER_LINK_BROKEN|UNDERDETERMINED","reason":"..."}`,
  ],
];
const CENTRAL_ENFORCER_CONCEDE_EDIT: [string, string] = [
  '{"id":"D2","answer":"AGREE|OVERRIDE","lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}',
  `{"id":"D2",${LY},"answer":"AGREE|OVERRIDE","lines":["[CR2] ..."]}`,
];

const GRANTS_EDITS: Array<[string, string]> = [
  [
    'If neither side made any explicit grant',
    'Under each GRANT-LEDGER line write one more line, the layers of that decision, in this exact format:\n' +
      'LAYERS: [L1] <verse whole, or NO VERSE> | [L2] <word, or NOT LAID> | [L3] <verses whole, or the words of the record with their round tag> | [LINKS] <one sentence for each layer shown> | [L4] <your decision>\n' +
      `${RULE_BLOCK('')}If neither side made any explicit grant`,
  ],
  [
    'Reply with ONE line per extracted entry and nothing else, in this exact format:',
    'Reply with one GRANT-LEDGER line per extracted entry, in this exact format:',
  ],
];

const READER_POSTURE_EDITS: Array<[string, string]> = [
  [
    'Where the fault stands, leave the entry as it is.',
    'Where the fault stands, leave the entry as it is, and give the layers of your decision.',
  ],
];

export type ReadersLayersPlace =
  | 'P1'
  | 'P2'
  | 'P3'
  | 'P5'
  | 'P6'
  | 'OVERSIGHT'
  | 'CENTRAL_ENFORCER'
  | 'GRANTS'
  | 'READER_POSTURE';

const EDITS: Record<ReadersLayersPlace, Array<[string, string]>> = {
  P1: P1_EDITS,
  P2: P2_EDITS,
  P3: P3_EDITS,
  P5: P5_EDITS,
  P6: P6_EDITS,
  OVERSIGHT: OVERSIGHT_EDITS,
  CENTRAL_ENFORCER: CENTRAL_ENFORCER_EDITS,
  GRANTS: GRANTS_EDITS,
  READER_POSTURE: READER_POSTURE_EDITS,
};

/** Returns the prompt with the rule in, or the prompt unchanged when the switch is off or any anchor is not there exactly once. */
export function applyReadersLayersRule(
  prompt: string,
  place: ReadersLayersPlace,
  enabled = readersLayersRuleEnabled(),
  warningsOut?: string[],
): string {
  if (!enabled) return prompt;
  let out = prompt;
  const edits = [...EDITS[place]];
  if (place === 'OVERSIGHT' && prompt.includes(OVERSIGHT_REVIEW_EDIT[0])) edits.push(OVERSIGHT_REVIEW_EDIT);
  if (place === 'OVERSIGHT' && prompt.includes(OVERSIGHT_CONCEDE_EDIT[0])) edits.push(OVERSIGHT_CONCEDE_EDIT);
  if (place === 'CENTRAL_ENFORCER' && prompt.includes(CENTRAL_ENFORCER_CONCEDE_EDIT[0])) {
    edits.push(CENTRAL_ENFORCER_CONCEDE_EDIT);
  }
  for (const [from, to] of edits) {
    const parts = out.split(from);
    if (parts.length !== 2) {
      const warn = `LAYERS RULE ANCHOR MISSING (${place}): rule was not placed (anchor matches=${parts.length - 1}).`;
      warningsOut?.push(warn);
      console.warn(`[debate-engine-ts] ${warn}`);
      return prompt;
    }
    out = out.replace(from, () => to);
  }
  return out;
}

/** Applies `applyReadersLayersRule` to the leading system message of a message array without mutating locked prompt builders. */
export function applyReadersLayersRuleToSystemMessage<T extends { role: string; content: string }>(
  messages: T[],
  place: ReadersLayersPlace,
  enabled = readersLayersRuleEnabled(),
  warningsOut?: string[],
): T[] {
  if (!enabled || !messages.length || messages[0].role !== 'system') return messages;
  const updated = applyReadersLayersRule(String(messages[0].content || ''), place, enabled, warningsOut);
  if (updated === messages[0].content) return messages;
  return messages.map((m, i) => (i === 0 ? { ...m, content: updated } : m));
}

export function placeForReaderKey(key: string, prompt = ''): ReadersLayersPlace | null {
  if (key === 'items') return prompt.includes('"laid_again"') ? 'P5' : null;
  return key === 'entries' ? 'P1' : key === 'flags' ? 'P2' : key === 'decisions' ? 'P3' : null;
}

const LINK_PLACEHOLDER_RE =
  /^(?:NONE|NOT\s+LAID|NULL|N\/A|NA|OMITTED|MISSING|UNSTATED|UNKNOWN)(?:[\s.,:;!?\-\u2013\u2014()[\]]*)$/i;

/**
 * Checks whether a single `links.<layer>` value is substantive (non-empty, non-placeholder,
 * and at least 2 alphanumeric characters per `WALL-17733 item 2`).
 */
export function isSubstantiveLinkValue(s: string): boolean {
  const t = String(s || '').trim();
  if (!t || LINK_PLACEHOLDER_RE.test(t)) return false;
  return t.replace(/[^a-zA-Z0-9]/g, '').length >= 2;
}

function normalizeLayerKey(raw: string): 'l1' | 'l2' | 'l3' | null {
  const m = String(raw || '').trim().toLowerCase().match(/^\[?(?:l|layer\s*)([123])\]?$/);
  return m ? (`l${m[1]}` as 'l1' | 'l2' | 'l3') : null;
}

function extractLabelledLinksFromString(raw: string, out: Record<string, string>): void {
  const t = String(raw || '').trim();
  if (!t || LINK_PLACEHOLDER_RE.test(t)) return;
  // WALL-17749 #5 + WALL-17753 #1a/#1b + WALL-17790 #2 + WALL-17791 R3:
  // A layer's name (`L1`/`L2`/`L3` or `Layer 1`/`Layer 2`/`Layer 3`, optional brackets `[L1]`) opens a link ONLY:
  //   (a) at the head of the string, of a list item (newline / `;` / `|`, optional bullet),
  //       or of a sentence (after `.` `!` `?` + whitespace), including possessive `'s` (`L3's laid rows`), OR
  //   (b) anywhere when a colon follows it (`L1:`, `[L2]:`, `Layer 1:`).
  // A layer name inside a sentence without a colon (e.g. "as [L3] shows here" or "as L3's rows show")
  // is a mention and does NOT open a link. Known limit (`WALL-17753 #1a`): a sentence-opening mention
  // ("L3 agrees.") still counts as a link.
  const layerToken = '(?:L|Layer\\s*)[123]';
  const headBoundary = '(?:(?:^|[\\n;|])\\s*(?:[-*\\u2022]\\s*|\\d+[.)]\\s*)?|(?:[.!?]["\'\\)\\]]*\\s+))';
  const headLayer = `${headBoundary}(?:\\[\\s*(${layerToken})\\s*\\](?:['\\u2019]s)?\\s*[:=\\-]?\\s*|\\b(${layerToken})(?:['\\u2019]s)?\\b(?:\\s*[:=\\-]\\s*|\\s+))`;
  const colonLayer = `(?:^|[\\s;|(\\-\\u2013\\u2014,.])(?:\\[\\s*(${layerToken})\\s*\\]|\\b(${layerToken})\\b)\\s*:\\s*`;
  const labelRe = new RegExp(`${headLayer}|${colonLayer}`, 'gi');
  const matches: Array<{ key: 'l1' | 'l2' | 'l3'; matchStart: number; valStart: number }> = [];
  let m: RegExpExecArray | null;
  while ((m = labelRe.exec(t)) !== null) {
    const key = normalizeLayerKey(m[1] || m[2] || m[3] || m[4] || '');
    if (key) {
      const sentEnd = m[0].match(/^[.!?]["'\)\]]*/);
      const splitAt = m.index + (sentEnd ? sentEnd[0].length : 0);
      matches.push({ key, matchStart: splitAt, valStart: m.index + m[0].length });
    }
  }
  for (let i = 0; i < matches.length; i++) {
    const end = i + 1 < matches.length ? matches[i + 1].matchStart : t.length;
    const val = t.slice(matches[i].valStart, end).replace(/[\s;|]+$/, '').trim();
    if (val) out[matches[i].key] = val;
  }
}

/**
 * Shared `WALL-17733 item 2` + `WALL-17749 #5` + `WALL-17753 #1b` + `WALL-17790 #2` + `WALL-17791 R3`
 * `links` reader used across Readers, Enforcers, Final Oversight, and Judges. Coerces a plain object,
 * a labelled string (opening at head of string/list item/sentence including possessive `'s`, or anywhere
 * with a colon, for `L1`/`L2`/`L3` and `Layer 1`/`Layer 2`/`Layer 3`), or a labelled string list into
 * `{ l1?, l2?, l3? }`. Returns `null` when no explicit layer link opens.
 */
export function coerceLinksToObject(rawLinks: unknown): Record<string, string> | null {
  if (!rawLinks) return null;
  const out: Record<string, string> = {};
  if (typeof rawLinks === 'string') {
    extractLabelledLinksFromString(rawLinks, out);
  } else if (Array.isArray(rawLinks)) {
    for (const item of rawLinks) {
      if (typeof item === 'string') {
        extractLabelledLinksFromString(item, out);
      }
    }
  } else if (typeof rawLinks === 'object') {
    for (const [lk, lv] of Object.entries(rawLinks as Record<string, unknown>)) {
      const normKey = normalizeLayerKey(lk);
      if (normKey && typeof lv === 'string') {
        out[normKey] = lv.trim();
      }
    }
  } else {
    return null;
  }
  return Object.keys(out).length > 0 ? out : null;
}

/** Record only: names each decision of a reader/enforcer reply that shows fewer than two lower layers, no `links` or no `l4`. */
export function listDecisionsWithoutLayers(
  obj: Record<string, unknown>,
  opts?: { disallowNoVerseKeys?: string[] },
): string[] {
  const missing: string[] = [];
  const noVerse = (s: string) => /^NO VERSE\b/i.test(s);
  const disallowNoVerse = new Set(opts?.disallowNoVerseKeys || []);
  const hasValidLayers = (
    rawLayers: unknown,
    noVerseAllowed: boolean,
  ): boolean => {
    const l = (rawLayers && typeof rawLayers === 'object' ? rawLayers : {}) as Record<string, unknown>;
    const v = (k: string) =>
      typeof l[k] === 'string' ? String(l[k]).trim() : l[k] ? JSON.stringify(l[k]) : '';
    const shown = (s: string) => Boolean(s) && !/^(?:NOT LAID|NONE|null)\b/i.test(s);
    const shownLowerKeys = (['l1', 'l2', 'l3'] as const).filter(
      k => shown(v(k)) && !(k === 'l1' && noVerse(v(k)) && !/["\u201c]/.test(v(k))),
    );
    const isNoVerse = noVerse(v('l1'));
    const quoted =
      isNoVerse && /["\u201c]/.test(`${v('l1')}${v('l3')}`) && /\[?[CD]R[1-4]\]?/.test(`${v('l1')}${v('l3')}`);
    const lowerOk = isNoVerse ? noVerseAllowed && quoted : shownLowerKeys.length >= 2;
    if (!lowerOk || !shown(v('l4'))) return false;
    const coercedLinks = coerceLinksToObject(l.links);
    if (coercedLinks) {
      const requiredKeys: Array<'l1' | 'l2' | 'l3'> = isNoVerse
        ? (Array.from(new Set(['l1', ...shownLowerKeys])) as Array<'l1' | 'l2' | 'l3'>)
        : [...shownLowerKeys];
      return requiredKeys.length > 0 && requiredKeys.every(k => isSubstantiveLinkValue(coercedLinks[k] || ''));
    }
    return false;
  };
  const p6ItemAnswerKeys = [
    'named',
    'void_ground',
    'none_unanswered',
    'taken_back',
    'passed_over',
    'unanswered',
  ] as const;
  for (const key of [
    'entries',
    'flags',
    'stands',
    'decisions',
    'missed_class1_decisions',
    'items',
    'concede_answers',
    'violations',
    'violation_reviews',
  ]) {
    const arr = obj[key];
    if (!Array.isArray(arr)) continue;
    arr.forEach((raw, i) => {
      const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
      // W3 Point 3 (WALL-17495 / WALL-17493 #2): skip a P6 items[] object whose answers are all null.
      if (key === 'items' && p6ItemAnswerKeys.some(k => k in r)) {
        const hasNonNullAnswer = p6ItemAnswerKeys.some(k => {
          const val = r[k];
          if (val === null || val === undefined) return false;
          const s = String(val).trim();
          return Boolean(s) && s.toLowerCase() !== 'null';
        });
        if (!hasNonNullAnswer) return;
      }
      const upd =
        r.updated_entry && typeof r.updated_entry === 'object'
          ? (r.updated_entry as Record<string, unknown>)
          : null;
      const acc =
        r.accepted_entry && typeof r.accepted_entry === 'object'
          ? (r.accepted_entry as Record<string, unknown>)
          : null;
      const cls = String(r.class || upd?.class || acc?.class || '').toUpperCase();
      const noVerseAllowed = !disallowNoVerse.has(key) && cls !== 'CLASS 1' && key !== 'missed_class1_decisions';
      if (!hasValidLayers(r.layers, noVerseAllowed)) missing.push(`${key}[${i}]`);
    });
  }
  // W4 WALL-17484 D(i): P6 top-level YES/NO decisions (`unequal`, `outside`, `taken_as_given`) each carry layers.
  for (const flagKey of ['unequal', 'outside', 'taken_as_given'] as const) {
    if (flagKey in obj && obj[flagKey] !== undefined) {
      if (!hasValidLayers(obj[`${flagKey}_layers`], !disallowNoVerse.has(flagKey))) {
        missing.push(flagKey);
      }
    }
  }
  return missing;
}

/** Record only: names each GRANT-LEDGER line of the grants list that has no whole LAYERS line right under it. */
export function listGrantsWithoutLayers(replyText: string): string[] {
  const lines = String(replyText || '')
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean);
  const missing: string[] = [];
  let n = 0;
  lines.forEach((line, i) => {
    if (!/^(?:[-*]\s*)?GRANT-LEDGER:/i.test(line) || /GRANT-LEDGER:\s*NONE\b/i.test(line)) return;
    n++;
    const next = lines[i + 1] || '';
    const whole =
      /^(?:[-*]\s*)?LAYERS:/i.test(next) && ['[L1]', '[L2]', '[L3]', '[LINKS]', '[L4]'].every(t => next.includes(t));
    if (!whole) missing.push(`grant line ${n}`);
  });
  return missing;
}
