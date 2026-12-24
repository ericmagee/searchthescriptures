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
  '`l4`, your decision. It stands on at least two of the lower layers. L4 field length MAX is 130 char.\n' +
  'A decision without layers is recorded as a violation.';

export const JUDGE_L4_CHECKER_LINE = "A judge's L4 field length MAX is 240 char.";

export const ENFORCER_L2_SPEC_LINE =
  '[L2] the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID';

const LY_OBJ = '{"l1":"...","l2":"...","l3":"...","links":"...","l4":"..."}';
const LY = `"layers":${LY_OBJ}`;

export const READERS_LAYERS_ENDING_RECORD_ONLY =
  'A decision without layers is recorded as a violation.';

/** Exact verbatim ending for readers when Commit 10 consequence switch is ON (`WALL-17550 #4`). */
export const READERS_LAYERS_ENDING_CONSEQUENCE =
  'A decision without layers is sent back once. After that, an entry without layers is not entered, and an objection or a withdrawal without layers changes nothing.';

/** Exact verbatim ending for Central Enforcer, Final Oversight & Mid-Debate Grants when Commit 10 switch is ON (`WALL-17639 #5`, `WALL-17642 #4`). */
export const ENFORCERS_LAYERS_ENDING_CONSEQUENCE =
  'A decision without layers is sent back once. After that, a decision without layers is not entered.';

/** Exact verbatim send-back text for missing/under-footed layers (`WALL-17550 #4`). */
export function buildLayersSendBackPrompt(ids: string[]): string {
  return (
    `These decisions came without their layers, or with an [L4] that stands on fewer than two lower layers: ${ids.join(', ')}. ` +
    'Give `layers` for each, by its ID, in the same form, and nothing else. ' +
    'Do not add, change or take back a decision. Quote only what the record or the served sheet holds. ' +
    'Where you cannot give them, write NONE for that ID.'
  );
}

/**
 * Commit 10 (`WALL-17550`, `WALL-17559`, `WALL-17561`): default-OFF switch for left-out layers
 * send-back & consequence enforcement (OFF when unset/false -> 0-byte behavior change).
 */
export function leftOutLayersConsequenceEnabled(
  env?: Record<string, string | undefined>,
): boolean {
  const e =
    env ??
    ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED ?? '').trim());
}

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
  if (leftOutLayersConsequenceEnabled() && place !== 'READER_POSTURE') {
    const ending =
      place === 'CENTRAL_ENFORCER' || place === 'OVERSIGHT' || place === 'GRANTS'
        ? ENFORCERS_LAYERS_ENDING_CONSEQUENCE
        : READERS_LAYERS_ENDING_CONSEQUENCE;
    out = out.replace(READERS_LAYERS_ENDING_RECORD_ONLY, () => ending);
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

/** Single source of truth for checking whether a decision's `layers` satisfies the four-layer rule. */
export function hasValidDecisionLayers(
  rawLayers: unknown,
  noVerseAllowed: boolean,
): boolean {
  if (!rawLayers || typeof rawLayers !== 'object' || Array.isArray(rawLayers)) return false;
  const l = rawLayers as Record<string, unknown>;
  const v = (k: string) => {
    const val = l[k];
    if (typeof val === 'string') return val.trim();
    if (Array.isArray(val)) return val.length > 0 ? JSON.stringify(val) : '';
    if (val && typeof val === 'object') return Object.keys(val as Record<string, unknown>).length > 0 ? JSON.stringify(val) : '';
    return '';
  };
  const noVerse = (s: string) => /^NO VERSE\b/i.test(s);
  const shown = (s: string) => Boolean(s) && !/^(?:NOT LAID|NONE|null|N\/A)\b/i.test(s);
  const hasSubstantiveLinks = (raw: unknown): boolean => {
    if (typeof raw === 'string') return shown(raw.trim());
    if (Array.isArray(raw)) {
      return raw.some(item => (typeof item === 'string' ? shown(item.trim()) : hasSubstantiveLinks(item)));
    }
    if (raw && typeof raw === 'object') {
      const vals = Object.values(raw as Record<string, unknown>);
      return vals.length > 0 && vals.some(val => (typeof val === 'string' ? shown(val.trim()) : hasSubstantiveLinks(val)));
    }
    return false;
  };
  const lower = ['l1', 'l2', 'l3'].filter(
    k => shown(v(k)) && !(k === 'l1' && noVerse(v(k)) && !/["\u201c]/.test(v(k))),
  ).length;
  const isNoVerse = noVerse(v('l1'));
  const quoted =
    isNoVerse && /["\u201c]/.test(`${v('l1')}${v('l3')}`) && /\[?[CD]R[1-4]\]?/.test(`${v('l1')}${v('l3')}`);
  return shown(v('l4')) && hasSubstantiveLinks(l.links) && (isNoVerse ? noVerseAllowed && quoted : lower >= 2);
}

/** Record only: names each decision of a reader/enforcer reply that shows fewer than two lower layers, no `links` or no `l4`. */
export function listDecisionsWithoutLayers(
  obj: Record<string, unknown>,
  opts?: { disallowNoVerseKeys?: string[]; class1Step1Idxs?: Set<number>; class1Nums?: Set<number> },
): string[] {
  const missing: string[] = [];
  const disallowNoVerse = new Set(opts?.disallowNoVerseKeys || []);
  const class1Step1Idxs = opts?.class1Step1Idxs;
  const class1Nums = opts?.class1Nums;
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
      const sIdx = typeof r.step1_idx === 'number' ? r.step1_idx : Number(r.step1_idx);
      const isClass1ByIdx = Number.isInteger(sIdx) && Boolean(class1Step1Idxs?.has(sIdx));
      const numVal = typeof r.num === 'number' ? r.num : Number(r.num);
      const isClass1ByNum = Number.isInteger(numVal) && Boolean(class1Nums?.has(numVal));
      const noVerseAllowed =
        !disallowNoVerse.has(key) &&
        cls !== 'CLASS 1' &&
        !isClass1ByIdx &&
        !isClass1ByNum &&
        key !== 'missed_class1_decisions';
      if (!hasValidDecisionLayers(r.layers, noVerseAllowed)) missing.push(`${key}[${i}]`);
    });
  }
  // W4 WALL-17484 D(i): P6 top-level YES/NO decisions (`unequal`, `outside`, `taken_as_given`) each carry layers.
  for (const flagKey of ['unequal', 'outside', 'taken_as_given'] as const) {
    if (flagKey in obj && obj[flagKey] !== undefined) {
      if (!hasValidDecisionLayers(obj[`${flagKey}_layers`], !disallowNoVerse.has(flagKey))) {
        missing.push(flagKey);
      }
    }
  }
  return missing;
}

/**
 * Commit 10 (`WALL-17550 #3(a)`): merges ONLY valid `layers` from a single layers send-back reply
 * into `originalObj` for the requested `missingIds`. Never adds, removes, or changes any decision,
 * grade, action, verdict, quote, or other field.
 */
export function mergeLayersSendBackReply(
  originalObj: Record<string, unknown>,
  sendBackObj: Record<string, unknown> | null,
  missingIds: string[],
  opts?: { disallowNoVerseKeys?: string[]; class1Step1Idxs?: Set<number>; class1Nums?: Set<number> },
): {
  mergedObj: Record<string, unknown>;
  filledIds: string[];
  stillMissingIds: string[];
} {
  const mergedObj: Record<string, unknown> = { ...originalObj };
  for (const [k, v] of Object.entries(originalObj)) {
    if (Array.isArray(v)) {
      mergedObj[k] = v.map(item =>
        item && typeof item === 'object' && !Array.isArray(item) ? { ...(item as Record<string, unknown>) } : item,
      );
    }
  }
  if (!sendBackObj || typeof sendBackObj !== 'object' || missingIds.length === 0) {
    return {
      mergedObj,
      filledIds: [],
      stillMissingIds: listDecisionsWithoutLayers(mergedObj, opts),
    };
  }

  // Extract candidate `layers` keyed by decision ID from supported reply layouts.
  const candById = new Map<string, unknown>();
  const recordCand = (idRaw: unknown, layersVal: unknown) => {
    const id = String(idRaw || '').trim();
    if (!id || candById.has(id)) return;
    if (typeof layersVal === 'string' && /^NONE$/i.test(layersVal.trim())) return;
    if (layersVal && typeof layersVal === 'object' && !Array.isArray(layersVal)) {
      candById.set(id, layersVal);
    }
  };

  for (const id of missingIds) {
    if (id in sendBackObj) {
      const v = sendBackObj[id];
      if (v && typeof v === 'object' && !Array.isArray(v) && 'layers' in (v as Record<string, unknown>)) {
        recordCand(id, (v as Record<string, unknown>).layers);
      } else {
        recordCand(id, v);
      }
    }
  }
  const byIdMap =
    (sendBackObj.layers_by_id && typeof sendBackObj.layers_by_id === 'object' && !Array.isArray(sendBackObj.layers_by_id)
      ? (sendBackObj.layers_by_id as Record<string, unknown>)
      : null) ||
    (sendBackObj.layers && typeof sendBackObj.layers === 'object' && !Array.isArray(sendBackObj.layers)
      ? (sendBackObj.layers as Record<string, unknown>)
      : null);
  if (byIdMap) {
    for (const [k, v] of Object.entries(byIdMap)) {
      recordCand(k, v);
    }
  }

  // Check array containers in sendBackObj (`items`, `decisions`, `entries`, `flags`, etc.)
  for (const arrKey of [
    'items',
    'entries',
    'flags',
    'stands',
    'decisions',
    'missed_class1_decisions',
    'concede_answers',
    'violations',
    'violation_reviews',
  ]) {
    const arr = sendBackObj[arrKey];
    if (!Array.isArray(arr)) continue;
    for (let i = 0; i < arr.length; i++) {
      const it = arr[i];
      if (!it || typeof it !== 'object' || Array.isArray(it)) continue;
      const r = it as Record<string, unknown>;
      const explicitId = typeof r.id === 'string' ? r.id.trim() : '';
      if (explicitId) {
        recordCand(explicitId, r.layers);
      }
      const origArr = mergedObj[arrKey];
      const hasExplicitKey =
        Boolean(explicitId) ||
        r.step1_idx !== undefined ||
        r.num !== undefined ||
        typeof r.flag_id === 'string' ||
        (typeof r.seat === 'string' && typeof r.item_id === 'string');
      // Positional fallback ONLY when the item carries no explicit identifier and array lengths match 1-to-1.
      if (!hasExplicitKey && Array.isArray(origArr) && arr.length === origArr.length) {
        recordCand(`${arrKey}[${i}]`, r.layers);
      }
      // Match by step1_idx, num, flag_id, id, or seat+item_id against original items
      if (Array.isArray(origArr)) {
        for (let oi = 0; oi < origArr.length; oi++) {
          const orig = origArr[oi];
          if (!orig || typeof orig !== 'object' || Array.isArray(orig)) continue;
          const o = orig as Record<string, unknown>;
          const matched =
            (r.step1_idx !== undefined && o.step1_idx !== undefined && Number(r.step1_idx) === Number(o.step1_idx)) ||
            (r.num !== undefined && o.num !== undefined && Number(r.num) === Number(o.num)) ||
            (typeof r.flag_id === 'string' && typeof o.flag_id === 'string' && r.flag_id === o.flag_id) ||
            (typeof r.id === 'string' && typeof o.id === 'string' && r.id === o.id) ||
            (typeof r.seat === 'string' &&
              typeof o.seat === 'string' &&
              typeof r.item_id === 'string' &&
              typeof o.item_id === 'string' &&
              r.seat === o.seat &&
              r.item_id === o.item_id);
          if (matched) {
            recordCand(`${arrKey}[${oi}]`, r.layers);
          }
        }
      }
    }
  }

  for (const flagKey of ['unequal', 'outside', 'taken_as_given'] as const) {
    if (`${flagKey}_layers` in sendBackObj) {
      recordCand(flagKey, sendBackObj[`${flagKey}_layers`]);
    }
  }

  const disallowNoVerse = new Set(opts?.disallowNoVerseKeys || []);
  const filledIds: string[] = [];

  for (const id of missingIds) {
    const cand = candById.get(id);
    if (!cand) continue;
    const m = id.match(/^([a-z0-9_]+)\[(\d+)\]$/i);
    if (m) {
      const key = m[1];
      const idx = Number(m[2]);
      const arr = mergedObj[key];
      if (!Array.isArray(arr) || !arr[idx] || typeof arr[idx] !== 'object') continue;
      const target = arr[idx] as Record<string, unknown>;
      const upd =
        target.updated_entry && typeof target.updated_entry === 'object'
          ? (target.updated_entry as Record<string, unknown>)
          : null;
      const acc =
        target.accepted_entry && typeof target.accepted_entry === 'object'
          ? (target.accepted_entry as Record<string, unknown>)
          : null;
      const cls = String(target.class || upd?.class || acc?.class || '').toUpperCase();
      const sIdx = typeof target.step1_idx === 'number' ? target.step1_idx : Number(target.step1_idx);
      const isClass1ByIdx = Number.isInteger(sIdx) && Boolean(opts?.class1Step1Idxs?.has(sIdx));
      const numVal = typeof target.num === 'number' ? target.num : Number(target.num);
      const isClass1ByNum = Number.isInteger(numVal) && Boolean(opts?.class1Nums?.has(numVal));
      const noVerseAllowed =
        !disallowNoVerse.has(key) &&
        cls !== 'CLASS 1' &&
        !isClass1ByIdx &&
        !isClass1ByNum &&
        key !== 'missed_class1_decisions';
      if (hasValidDecisionLayers(cand, noVerseAllowed)) {
        target.layers = cand;
        filledIds.push(id);
      }
    } else if (id === 'unequal' || id === 'outside' || id === 'taken_as_given') {
      const noVerseAllowed = !disallowNoVerse.has(id);
      if (hasValidDecisionLayers(cand, noVerseAllowed)) {
        mergedObj[`${id}_layers`] = cand;
        filledIds.push(id);
      }
    }
  }

  return {
    mergedObj,
    filledIds,
    stillMissingIds: listDecisionsWithoutLayers(mergedObj, opts),
  };
}

/** Parses a Mid-Debate Grants `LAYERS:` line into `{ l1, l2, l3, links, l4 }` or null. */
export function parseGrantLayersLine(
  line: string,
): { l1: string; l2: string; l3: string; links: string; l4: string } | null {
  const s = String(line || '').trim();
  const mPrefix = s.match(
    /^(?:[-*]\s*)?(?:grant\s+line\s+\d+\s*(?:[:|-]|--)\s*)?LAYERS:\s*(.+)$/i,
  );
  if (!mPrefix) return null;
  const body = mPrefix[1].trim();
  // Match `[L1]`/`[L2]`/`[L3]`/`[LINKS]`/`[L4]` ONLY outside quotes and ONLY at delimiter
  // boundaries (start of body or immediately after `|`), so debater quotes containing
  // `[L1]`-`[L4]` tags never truncate `l3` or fabricate a fake `[L4]` (`#5924` Defect 1).
  const hits: Array<{ key: string; idx: number; end: number }> = [];
  let inStraightQuote = false;
  let curlyDepth = 0;
  let atBoundary = true;
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch === '"') {
      inStraightQuote = !inStraightQuote;
      atBoundary = false;
      continue;
    }
    if (ch === '\u201c') {
      curlyDepth++;
      atBoundary = false;
      continue;
    }
    if (ch === '\u201d') {
      if (curlyDepth > 0) curlyDepth--;
      atBoundary = false;
      continue;
    }
    if (inStraightQuote || curlyDepth > 0) continue;
    if (ch === '|') {
      atBoundary = true;
      continue;
    }
    if (/\s/.test(ch)) continue;
    if (atBoundary && ch === '[') {
      const m = body.slice(i).match(/^\[(L1|L2|L3|LINKS|L4)\]/i);
      if (m) {
        hits.push({ key: m[1].toLowerCase(), idx: i, end: i + m[0].length });
        i += m[0].length - 1;
        atBoundary = false;
        continue;
      }
    }
    atBoundary = false;
  }
  if (hits.length < 5) return null;
  const out: Record<string, string> = {};
  for (let i = 0; i < hits.length; i++) {
    const start = hits[i].end;
    const stop = i + 1 < hits.length ? hits[i + 1].idx : body.length;
    const rawVal = body.slice(start, stop).trim().replace(/\|\s*$/, '').trim();
    if (!(hits[i].key in out)) out[hits[i].key] = rawVal;
  }
  if (!('l1' in out && 'l2' in out && 'l3' in out && 'links' in out && 'l4' in out)) {
    return null;
  }
  return { l1: out.l1, l2: out.l2, l3: out.l3, links: out.links, l4: out.l4 };
}

function isGrantLedgerLine(line: string): boolean {
  return /^(?:[-*]\s*)?GRANT-LEDGER:/i.test(line) && !/GRANT-LEDGER:\s*NONE\b/i.test(line);
}

/** Names each GRANT-LEDGER line of the grants list that has no valid LAYERS line right under it. */
export function listGrantsWithoutLayers(replyText: string): string[] {
  const lines = String(replyText || '')
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean);
  const missing: string[] = [];
  let n = 0;
  lines.forEach((line, i) => {
    if (!isGrantLedgerLine(line)) return;
    n++;
    const next = lines[i + 1] || '';
    const parsed = parseGrantLayersLine(next);
    if (!parsed || !hasValidDecisionLayers(parsed, true)) missing.push(`grant line ${n}`);
  });
  return missing;
}

/** Formats a parsed layers object into the canonical Mid-Debate Grants `LAYERS:` line. */
function formatGrantLayersLine(l: {
  l1: string;
  l2: string;
  l3: string;
  links: string;
  l4: string;
}): string {
  return `LAYERS: [L1] ${l.l1} | [L2] ${l.l2} | [L3] ${l.l3} | [LINKS] ${l.links} | [L4] ${l.l4}`;
}

/**
 * Commit 10 Addition (`WALL-17639 #5`, `WALL-17642 #4`): merges ONLY valid `LAYERS:` lines from a
 * single Mid-Debate Grants send-back reply onto the requested `missingIds` (`grant line N`).
 * Never adds, removes, or changes any `GRANT-LEDGER:` line.
 */
export function mergeGrantsLayersSendBackReply(
  originalText: string,
  sendBackText: string,
  missingIds: string[],
): {
  mergedText: string;
  filledIds: string[];
  stillMissingIds: string[];
} {
  const origLines = String(originalText || '')
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean);
  const blocks: Array<{ num: number; grantLine: string; layersLine: string | null }> = [];
  const otherLines: string[] = [];
  let n = 0;
  for (let i = 0; i < origLines.length; i++) {
    const line = origLines[i];
    if (isGrantLedgerLine(line)) {
      n++;
      const next = origLines[i + 1] || '';
      const hasLayersNext = /^(?:[-*]\s*)?LAYERS:/i.test(next);
      blocks.push({ num: n, grantLine: line, layersLine: hasLayersNext ? next : null });
      if (hasLayersNext) i++;
    } else {
      otherLines.push(line);
    }
  }
  const reconstruct = () => {
    const out: string[] = [];
    for (const b of blocks) {
      out.push(b.grantLine);
      if (b.layersLine) out.push(b.layersLine);
    }
    for (const o of otherLines) out.push(o);
    return out.join('\n');
  };
  if (!String(sendBackText || '').trim() || missingIds.length === 0) {
    const mergedText = reconstruct();
    return { mergedText, filledIds: [], stillMissingIds: listGrantsWithoutLayers(mergedText) };
  }

  const candById = new Map<string, string>();
  const recordLineCand = (id: string, lineOrObj: unknown) => {
    const key = id.trim().toLowerCase();
    if (!key || candById.has(key)) return;
    if (typeof lineOrObj === 'string') {
      const t = lineOrObj.trim();
      if (!t || /^NONE$/i.test(t)) return;
      const parsed = parseGrantLayersLine(t);
      if (parsed && hasValidDecisionLayers(parsed, true)) {
        candById.set(key, formatGrantLayersLine(parsed));
      }
      return;
    }
    if (lineOrObj && typeof lineOrObj === 'object' && !Array.isArray(lineOrObj)) {
      const o = lineOrObj as Record<string, unknown>;
      const target =
        o.layers && typeof o.layers === 'object' && !Array.isArray(o.layers)
          ? (o.layers as Record<string, unknown>)
          : o;
      if (hasValidDecisionLayers(target, true)) {
        candById.set(
          key,
          formatGrantLayersLine({
            l1: String(target.l1 || '').trim(),
            l2: String(target.l2 || '').trim(),
            l3: String(target.l3 || '').trim(),
            links:
              typeof target.links === 'string' ? target.links.trim() : JSON.stringify(target.links || ''),
            l4: String(target.l4 || '').trim(),
          }),
        );
      }
    }
  };

  // Support JSON reply form if the model responds with a JSON object keyed by `grant line N`.
  const trimmedSb = String(sendBackText || '').trim();
  const jsonMatch = trimmedSb.match(/\{[\s\S]*\}/);
  if (jsonMatch) {
    try {
      const parsedJson = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
      if (parsedJson && typeof parsedJson === 'object' && !Array.isArray(parsedJson)) {
        for (const [k, v] of Object.entries(parsedJson)) {
          const km = k.trim().match(/^grant\s+line\s+(\d+)$/i);
          if (km) recordLineCand(`grant line ${km[1]}`, v);
        }
        const byId = parsedJson.layers_by_id || parsedJson.layers;
        if (byId && typeof byId === 'object' && !Array.isArray(byId)) {
          for (const [k, v] of Object.entries(byId as Record<string, unknown>)) {
            const km = k.trim().match(/^grant\s+line\s+(\d+)$/i);
            if (km) recordLineCand(`grant line ${km[1]}`, v);
          }
        }
      }
    } catch {
      // Fall through to line-based parsing.
    }
  }

  // Line-based parsing: `grant line N: LAYERS: ...` or `grant line N` followed by `LAYERS: ...`.
  const sbLines = trimmedSb
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean);
  const standaloneValidLayers: string[] = [];
  let pendingId: string | null = null;
  for (const line of sbLines) {
    const inlineMatch = line.match(/^(?:[-*]\s*)?grant\s+line\s+(\d+)\s*(?:[:|-]|--)\s*(.+)$/i);
    if (inlineMatch) {
      pendingId = null;
      const id = `grant line ${inlineMatch[1]}`;
      const rest = inlineMatch[2].trim();
      if (!/^NONE$/i.test(rest)) {
        recordLineCand(id, /^LAYERS:/i.test(rest) ? rest : `LAYERS: ${rest}`);
      }
      continue;
    }
    const headerOnly = line.match(/^(?:[-*]\s*)?grant\s+line\s+(\d+)\s*:?$/i);
    if (headerOnly) {
      pendingId = `grant line ${headerOnly[1]}`;
      continue;
    }
    if (/^(?:[-*]\s*)?NONE$/i.test(line)) {
      pendingId = null;
      continue;
    }
    if (/^(?:[-*]\s*)?LAYERS:/i.test(line)) {
      if (pendingId) {
        recordLineCand(pendingId, line);
        pendingId = null;
      } else {
        const parsed = parseGrantLayersLine(line);
        if (parsed && hasValidDecisionLayers(parsed, true)) {
          standaloneValidLayers.push(formatGrantLayersLine(parsed));
        }
      }
      continue;
    }
  }
  if (missingIds.length === 1 && candById.size === 0 && standaloneValidLayers.length === 1) {
    candById.set(missingIds[0].trim().toLowerCase(), standaloneValidLayers[0]);
  }

  const filledIds: string[] = [];
  for (const id of missingIds) {
    const cand = candById.get(id.trim().toLowerCase());
    if (!cand) continue;
    const m = id.match(/^grant\s+line\s+(\d+)$/i);
    if (!m) continue;
    const num = Number(m[1]);
    const blk = blocks.find(b => b.num === num);
    if (!blk) continue;
    blk.layersLine = cand;
    filledIds.push(id);
  }
  const mergedText = reconstruct();
  return {
    mergedText,
    filledIds,
    stillMissingIds: listGrantsWithoutLayers(mergedText),
  };
}

/**
 * Splits a Mid-Debate Grants reply into GRANT-LEDGER lines with valid `LAYERS:` vs those still
 * missing valid `LAYERS:`.
 */
export function splitGrantsByValidLayers(replyText: string): {
  validText: string;
  missingText: string;
  missingIds: string[];
} {
  const lines = String(replyText || '')
    .split(/\r?\n/)
    .map(x => x.trim())
    .filter(Boolean);
  const validOut: string[] = [];
  const missingOut: string[] = [];
  const missingIds: string[] = [];
  let n = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!isGrantLedgerLine(line)) continue;
    n++;
    const next = lines[i + 1] || '';
    const parsed = parseGrantLayersLine(next);
    if (parsed && hasValidDecisionLayers(parsed, true)) {
      validOut.push(line, next);
      i++;
    } else {
      missingOut.push(line);
      missingIds.push(`grant line ${n}`);
      if (/^(?:[-*]\s*)?LAYERS:/i.test(next)) i++;
    }
  }
  return {
    validText: validOut.join('\n'),
    missingText: missingOut.join('\n'),
    missingIds,
  };
}
