import { ANSWER_CHECK_CONDITION, answerCheckConditionEnabled, checkStatementIs, needsNoLayers, OVERSIGHT_OWN_DECISION, QUOTE_NOT_FOUND_LINE } from './answer_check_condition.ts';
import { decisionStatementsEnabled, READER_STATEMENT_RULE, STATEMENT_FORM, statementOf, statementText } from './decision_statements.ts';
import { LAYERS_FORM, checkAt, checksWithoutLayers } from './circular_checks.ts';
import { givesWordOf, VERSE_WHERE_LINE_HAS_NONE } from './original_words.ts';
import { extractNormalizedVerseRefs } from './panel_artifacts.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from './prompt_rules.ts';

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
  `\`l4\`, your decision. ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char.\n` +
  'Where the decision turns on the words of the record and on no verse, write `l1`: NO VERSE, and quote those words with their round tag. `l3` holds other words of the record, quoted with their round tag, or a supporting verse, whole. `links` holds one sentence for each. `l4` stands on both.\n' +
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
  `\`l4\`, your decision. ${CHAPTER2_LAYER4_RULE_VERBATIM} L4 field length MAX is 130 char.\n` +
  'A decision without layers is recorded as a violation.';

export const JUDGE_L4_CHECKER_LINE = "A judge's L4 field length MAX is 240 char.";

export const ENFORCER_L2_SPEC_LINE =
  '[L2] the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID';

/** Verbatim W1 Draft 1 (`5df1d6f81:fairjudge/w1/closeenf/link_words_w1_d1.md` §1) Close Enforcer `[LINKS]` appendix text. */
export const CLOSE_ENFORCER_LINKS_APPENDIX_ADD =
  '\n\nFORM OF THE LINE: between [L3] and [L4] each line carries one more place, [LINKS], with the link from each lower layer shown to the inference, one sentence for each:\n' +
  '[L3] <...> | [LINKS] L1: <the link from [L1] to the inference> L2: <the link from [L2] to the inference> L3: <the link from [L3] to the inference> | [L4] <inference>\n' +
  'A layer marked NOT LAID has no link. A line that lacks the link from a lower layer it shows is sent back once. After that, a line without it is not entered.';

/** Verbatim W1 Draft 1 (`5df1d6f81:fairjudge/w1/closeenf/link_words_w1_d1.md` §2) Close Enforcer send-back `[LINKS]` clause. */
export const CLOSE_ENFORCER_LINKS_RETRY_CLAUSE =
  ' | [LINKS] L1: L2: L3: the link from each lower layer shown to the inference, one sentence for each';

const LY_OBJ = LAYERS_FORM;
const LY = `"layers":${LY_OBJ}`;

export const READERS_LAYERS_ENDING_RECORD_ONLY =
  'A decision without layers is recorded as a violation.';

/** Exact verbatim ending for readers when Commit 10 consequence switch is ON (`WALL-17550 #4`). */
export const READERS_LAYERS_ENDING_CONSEQUENCE =
  'A decision without layers is sent back once. After that, an entry without layers is not entered, and an objection or a withdrawal without layers changes nothing.';

/** Exact verbatim ending for Central Enforcer, Final Oversight & Mid-Debate Grants when Commit 10 switch is ON (`WALL-17639 #5`, `WALL-17642 #4`). */
export const ENFORCERS_LAYERS_ENDING_CONSEQUENCE =
  'A decision without layers is sent back once. After that, a decision without layers is not entered.';

/** Verbatim W1 Draft 1 (`b14c60650:fairjudge/w1/noverse/noverse_words_w1_d1.md` Section 2) Grants-list form line. */
export const GRANTS_LAYERS_FORM_LINE =
  'LAYERS: [L1] <verse whole, or NO VERSE and the quoted words of the record with their round tag> | [L2] <word, or NOT LAID> | [L3] <verses whole, or other quoted words of the record with their round tag> | [LINKS] L1: <the link from [L1] to your decision> L2: <the link from [L2] to your decision> L3: <the link from [L3] to your decision> | [L4] <your decision>';

/**
 * The answers of a reader or enforcer that hold a `statement` beside their layers: an entry the second reader lets stand,
 * and an AGREE to a concede. An OVERRIDE has its own form; a plain reading decides nothing (his ruling, Wall 19215).
 */
const needsStatement = (key: string, item: Record<string, unknown>): boolean =>
  decisionStatementsEnabled() &&
  (key === 'stands' || (key === 'concede_answers' && String(item.answer || '').trim().toUpperCase() === 'AGREE') || reasonIsStatement(key, item));

/** A decision whose `reason` is its statement: one of Final Oversight, its review of a violation too, or a grade of the Central Enforcer (Walls 19282, 2 and 5; 19320). */
const reasonIsStatement = (key: string, item: Record<string, unknown>): boolean =>
  (key === 'decisions' && isOversightVerdict(item.verdict)) ||
  (key === 'violation_reviews' && /^(?:NOT[\s_]+)?UPHELD$/i.test(String(item.verdict ?? '').trim())) ||
  (key === 'items' && /^(?:LINK\s+)?(?:[DCVP]\d+|[DC]K)\s*\*?$/i.test(String(item.id ?? '').trim()) && Boolean(String(item.grade ?? '').trim()));
const isOversightVerdict = (v: unknown): boolean => /^(?:APPROVE|VETO|ENFORCE[\s_-]CONCEDED)$/i.test(String(v ?? '').trim());

/**
 * An answer check graded MEETS by the Central Enforcer, or an APPROVE of one by Final Oversight (`final_grade` is set by
 * the code from the item reviewed): its `reason`, or a `statement`, and no layers.
 */
const isMeetsCheck = (key: string, item: Record<string, unknown>): boolean =>
  key === 'items'
    ? /^V\d+$/i.test(String(item.id ?? '').trim()) && needsNoLayers('answer_check', item.grade)
    : key === 'decisions' && /^APPROVE$/i.test(String(item.verdict ?? '').trim()) && needsNoLayers('answer_check', item.final_grade);
const sentenceOf = (item: Record<string, unknown>): string | undefined => statementOf(item) ?? statementText(item.reason);
const saidWith = (key: string, item: Record<string, unknown>): string | undefined => (reasonIsStatement(key, item) ? sentenceOf(item) : statementOf(item));

const itemAt = (obj: unknown, id: string): { key: string; item: Record<string, unknown> } | null => {
  const m = id.match(/^([a-z0-9_]+)\[(\d+)\]$/i);
  const arr = m && obj && typeof obj === 'object' ? (obj as Record<string, unknown>)[m[1]] : null;
  const item = Array.isArray(arr) ? arr[Number(m![2])] : null;
  return item && typeof item === 'object' && !Array.isArray(item) ? { key: m![1], item: item as Record<string, unknown> } : null;
};

/** Beside items that are asked again whole, the ban on every other word and change holds for these IDs only (Wall 19717, P1-M1). */
const BESIDE_ITEMS = 'for those IDs only, without changing their decision, in the same JSON object as the items asked again below.';

/** Exact verbatim send-back text for missing/under-footed layers (`WALL-17550 #4`). `obj`: the reply, to name a statement left blank. */
export function buildLayersSendBackPrompt(
  ids: string[],
  obj?: unknown,
  besideItems = false,
  servedKjvMap?: ServedKjvVerseMap | null,
): string {
  const blank = ids.filter(id => {
    const at = itemAt(obj, id);
    return Boolean(at && (isMeetsCheck(at.key, at.item) || (needsStatement(at.key, at.item) && !saidWith(at.key, at.item))));
  });
  const meets = blank.filter(id => isMeetsCheck(itemAt(obj, id)!.key, itemAt(obj, id)!.item));
  const onlyStatement = blank.filter(id => meets.includes(id) || hasValidDecisionLayers(itemAt(obj, id)!.item.layers, true, false, servedKjvMap));
  const rules = [meets.length < blank.length ? READER_STATEMENT_RULE : '', meets.length > 0 ? ANSWER_CHECK_CONDITION : ''];
  const noLayers = ids.filter(id => !onlyStatement.includes(id));
  const statementPart =
    blank.length > 0
      ? `These decisions came without their \`statement\`: ${blank.join(', ')}. Give \`statement\` for each, by its ID. ${rules.filter(Boolean).join(' ')}`
      : '';
  if (noLayers.length === 0 && statementPart) return `${statementPart} ${besideItems ? `Give it ${BESIDE_ITEMS}` : 'Do not add, change or take back a decision.'}`;
  return layersSendBackText(noLayers, besideItems, Boolean(statementPart)) + (statementPart ? `\n${statementPart}` : '');
}

function layersSendBackText(ids: string[], besideItems: boolean, statementToo = false): string {
  return (
    `These decisions came without their layers, or their layers do not meet this rule: "${CHAPTER2_LAYER4_RULE_VERBATIM}" The decisions are: ${ids.join(', ')}. ` +
    (besideItems
      ? `Give \`layers\` for each, by its ID, in the same form, ${BESIDE_ITEMS} `
      : `Give \`layers\` for each, by its ID, in the same form${statementToo ? '' : ', and nothing else'}. Do not add, change or take back a decision. `) +
    'Quote only what the record or the served sheet holds. ' +
    'Where you cannot give them, write NONE for that ID.'
  );
}

/**
 * Grants-list layers send-back prompt (`WALL-17898 #2`, `WALL-17900 #4`):
 * reprints the flat `LAYERS:` form line for the Grants list ONLY (JSON callers keep `buildLayersSendBackPrompt`).
 */
export function buildGrantsLayersSendBackPrompt(ids: string[]): string {
  return `${buildLayersSendBackPrompt(ids)}\n${GRANTS_LAYERS_FORM_LINE}`;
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

/**
 * Close Enforcer `[LINKS]` switch (`WALL-17887 #1`, `WALL-17894 #1`, `WALL-17907`):
 * default OFF when unset/false (0-byte behavior change in Close Enforcer prompt, send-back, and gate).
 */
export function closeEnforcerLinksEnabled(
  env?: Record<string, string | undefined>,
): boolean {
  const e =
    env ??
    ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.CLOSE_ENFORCER_LINKS_ENABLED ?? '').trim());
}

/** The same place `[LINKS]` in the lines of the other enforcers: assumption, press, synthesis, forfeit and closing contradiction checks. */
export function enforcerLinksEverywhereEnabled(
  env?: Record<string, string | undefined>,
): boolean {
  const e =
    env ??
    ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.ENFORCER_LINKS_EVERYWHERE_ENABLED ?? '').trim());
}

export const enforcerLinksForm = (): string => (enforcerLinksEverywhereEnabled() ? CLOSE_ENFORCER_LINKS_APPENDIX_ADD : '');
export const enforcerLinksRetryClause = (): string => (enforcerLinksEverywhereEnabled() ? CLOSE_ENFORCER_LINKS_RETRY_CLAUSE : '');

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
const OVERRIDE_V2_FIELDS =
  '"fact":"<copied exactly>","ground":"ROW|ROWS|LINE","shown":[{"row":"Book Ch:V or the round tag of the entered line","words":"<words quoted>","link":"<how these words lead to the fact>"}]';
const OVERSIGHT_CONCEDE_EDIT: [string, string] = [
  '"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE","lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]',
  `"concede_answers":[{"id":"D2",${LY},"answer":"AGREE|OVERRIDE","lines":["[CR2] ..."]}]`,
];
const OVERSIGHT_CONCEDE_V2_EDIT: [string, string] = [
  `"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE",${OVERRIDE_V2_FIELDS},"lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}]`,
  `"concede_answers":[{"id":"D2",${LY},"answer":"AGREE|OVERRIDE",${OVERRIDE_V2_FIELDS},"lines":["[CR2] ..."]}]`,
];
const OVERSIGHT_CONCEDE_V2_SIMPLE_EDIT: [string, string] = [
  `"concede_answers":[{"id":"D2","answer":"AGREE|OVERRIDE",${OVERRIDE_V2_FIELDS},"lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}]`,
  `"concede_answers":[{"id":"D2",${LY},"answer":"AGREE|OVERRIDE",${OVERRIDE_V2_FIELDS},"lines":["[CR2] ..."]}]`,
];

/** With one item for each line, the same edits by the fields that stand between the answer and its lines. */
const withLayersFirst = (prompt: string, anchor: string, tails: string[]): [string, string] | null => {
  const from = prompt.indexOf(`${anchor}"answer":"AGREE|OVERRIDE","counts":[`);
  const to = from < 0 ? -1 : prompt.indexOf('"lines":["[CR2] ..."]', from);
  const tail = tails.find(t => to > 0 && prompt.startsWith(t, to));
  if (!tail) return null;
  const old = prompt.slice(from, to) + tail;
  return [old, `${anchor}${LY},${prompt.slice(from + anchor.length, to)}"lines":["[CR2] ..."]}`];
};
const CONCEDE_TAILS = [
  '"lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","links":{"l1":"...","l2":"...","l3":"..."},"l4":"..."}}',
  '"lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}',
];

const CENTRAL_ENFORCER_EDITS: Array<[string, string]> = [
  [
    '\nYou are the CENTRAL ENFORCER (`E-CENTRAL-REF`).',
    `\n${READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE}\n${JUDGE_L4_CHECKER_LINE}\nYou are the CENTRAL ENFORCER (\`E-CENTRAL-REF\`).`,
  ],
  [
    '`[L2]` Hebrew/Greek when at issue',
    '`[L2]` the Hebrew or Greek of that verse as laid in the record or on the served sheet',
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
const CENTRAL_ENFORCER_CONCEDE_V2_EDIT: [string, string] = [
  `{"id":"D2","answer":"AGREE|OVERRIDE",${OVERRIDE_V2_FIELDS},"lines":["[CR2] ..."],"layers":{"l1":"...","l2":"...","l3":"...","l4":"..."}}`,
  `{"id":"D2",${LY},"answer":"AGREE|OVERRIDE",${OVERRIDE_V2_FIELDS},"lines":["[CR2] ..."]}`,
];

const GRANTS_EDITS: Array<[string, string]> = [
  [
    'If neither side made any explicit grant',
    'Under each GRANT-LEDGER line write one more line, the layers of that decision, in this exact format:\n' +
      `${GRANTS_LAYERS_FORM_LINE}\n` +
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

/** The rule and the field `statement` for the answers of `needsStatement`; the prompt unchanged where it asks for none. */
function withStatementRule(prompt: string, place: ReadersLayersPlace): string {
  if (place === 'P2') {
    const line = 'Each objection carries layers, and so does each entry you let stand.\n';
    const stands = `"stands":[{"step1_idx":<step1_idx>,${LY}}]`;
    return prompt
      .replace(line, () => `${line}In \`stands\`: ${READER_STATEMENT_RULE}\n`)
      .replace(stands, () => `${stands.slice(0, -2)},${STATEMENT_FORM}}]`);
  }
  if (place !== 'OVERSIGHT' && place !== 'CENTRAL_ENFORCER') return prompt;
  const anchor = `${JUDGE_L4_CHECKER_LINE}\n`;
  const field = `{"id":"D2",${LY},`;
  if (!prompt.includes(anchor)) return prompt;
  // `reason` is asked and read as the statement of these entries, so the page says it (L5-2, Walls 19733, 19767 A).
  const entries = place === 'CENTRAL_ENFORCER' ? '`items`' : prompt.includes('"violation_reviews"') ? '`decisions` and in `violation_reviews`' : '`decisions`';
  const out = prompt.replace(anchor, () => `${anchor}In ${entries}, \`reason\` is the statement: ${READER_STATEMENT_RULE.slice(READER_STATEMENT_RULE.indexOf(': ') + 2)}\n`);
  if (!prompt.includes(field)) return out;
  return out
    .replace(anchor, () => `${anchor}In \`concede_answers\`, on AGREE: ${READER_STATEMENT_RULE}\n${place === 'CENTRAL_ENFORCER' && fourLayersRequired() ? `In \`concede_answers\`: ${VERSE_WHERE_LINE_HAS_NONE}\n` : ''}`)
    .replace(field, () => `${field}${STATEMENT_FORM},`);
}

/** The condition on answer checks for the two enforcers; the Central Enforcer's `reason` is its statement and stands first. */
function withCheckConditionRule(prompt: string, place: ReadersLayersPlace): string {
  const anchor = `${JUDGE_L4_CHECKER_LINE}\n`;
  if ((place !== 'OVERSIGHT' && place !== 'CENTRAL_ENFORCER') || !prompt.includes(anchor)) return prompt;
  if (place === 'OVERSIGHT') return prompt.replace(anchor, () => `${anchor}${ANSWER_CHECK_CONDITION} ${OVERSIGHT_OWN_DECISION}\n${QUOTE_NOT_FOUND_LINE}\n`);
  const check = `"kind":"answer_check",${LY},"grade":"MEETS|MISSES|UNANSWERED","reason":"..."`;
  if (!prompt.includes(check)) return prompt;
  return prompt
    .replace(anchor, () => `${anchor}${ANSWER_CHECK_CONDITION} ${checkStatementIs('reason')}\n`)
    .replace(check, () => `"kind":"answer_check","reason":"...",${LY},"grade":"MEETS|MISSES|UNANSWERED"`);
}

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
  if (place === 'OVERSIGHT') {
    if (prompt.includes(OVERSIGHT_CONCEDE_EDIT[0])) edits.push(OVERSIGHT_CONCEDE_EDIT);
    else if (prompt.includes(OVERSIGHT_CONCEDE_V2_EDIT[0])) edits.push(OVERSIGHT_CONCEDE_V2_EDIT);
    else if (prompt.includes(OVERSIGHT_CONCEDE_V2_SIMPLE_EDIT[0])) edits.push(OVERSIGHT_CONCEDE_V2_SIMPLE_EDIT);
  }
  if (place === 'CENTRAL_ENFORCER') {
    if (prompt.includes(CENTRAL_ENFORCER_CONCEDE_EDIT[0])) edits.push(CENTRAL_ENFORCER_CONCEDE_EDIT);
    else if (prompt.includes(CENTRAL_ENFORCER_CONCEDE_V2_EDIT[0])) edits.push(CENTRAL_ENFORCER_CONCEDE_V2_EDIT);
  }
  if (place === 'OVERSIGHT' || place === 'CENTRAL_ENFORCER') {
    const counts = withLayersFirst(prompt, '"concede_answers":[{"id":"D2",', CONCEDE_TAILS);
    if (counts) edits.push(counts);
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
  if (decisionStatementsEnabled()) out = withStatementRule(out, place);
  if (answerCheckConditionEnabled()) out = withCheckConditionRule(out, place);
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

const LINK_PLACEHOLDER_RE =
  /^(?:NONE|NOT\s+LAID|NULL|N\/A|NA|OMITTED|MISSING|UNSTATED|UNKNOWN|NO\s+VERSE)(?:[\s.,:;!?\-\u2013\u2014()[\]]*)$/i;

function isSubstantiveLayerString(s: string, isLowerLayer = false): boolean {
  const t = String(s || '').trim();
  if (!t) return false;
  if (/^[\s\-\u2013\u2014.,:;()[\]{}]+$/.test(t)) return false;
  // Whole-value placeholders are always refused on any layer (l1..l4, links).
  if (LINK_PLACEHOLDER_RE.test(t)) return false;
  // On lower layers (l1/l2/l3), leading NOT LAID / NO VERSE tags (e.g. "NOT LAID -- no Greek") are
  // placeholders, while ordinary prose on l4/links ("No verse was laid...", "None of the...") stays valid.
  if (isLowerLayer && /^(?:NOT\s+LAID|NO\s+VERSE)\b/i.test(t)) return false;
  return true;
}

/**
 * Checks whether a single `links.<layer>` value is substantive (non-empty, non-placeholder,
 * and at least 2 alphanumeric characters per `WALL-17733 item 2`).
 */
export function isSubstantiveLinkValue(s: string): boolean {
  if (!isSubstantiveLayerString(s, false)) return false;
  return String(s || '').replace(/[^a-zA-Z0-9]/g, '').length >= 2;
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
 * `links` reader used across Readers, Enforcers, Final Oversight, Judges, and Order 7. Coerces a plain object,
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

/**
 * Normalizes a quoted span for `NO VERSE` two-quote distinctness checks (`WALL-17897 #2`, `WALL-17900 #2`):
 * strips round tags (`[CR1]`..`[DR4]`), smart/straight quotes, punctuation, and collapses whitespace.
 */
export function normalizeNoVerseQuoteText(raw: string): string {
  return String(raw || '')
    .replace(/\[?(?:CR|DR)[1-4]\]?/gi, ' ')
    .replace(/[\u2018\u2019\u201b\u2032]/g, "'")
    .replace(/[\u201c\u201d\u201f\u2033]/g, '"')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

const NO_VERSE_ROUND_TAG_RE = /\[?(?:CR|DR)[1-4]\]?/i;

function extractNoVersePieceQuoteBounds(piece: string): { start: number; end: number } | null {
  const s = String(piece || '');
  const dStart = s.search(/["\u201c]/);
  const dEnd = Math.max(s.lastIndexOf('"'), s.lastIndexOf('\u201d'));
  if (dStart >= 0 && dEnd > dStart) return { start: dStart, end: dEnd };
  const sM = s.match(/(?:^|[\s(:|])['\u2018]([^'\u2018\u2019]{2,}?)['\u2019](?=$|[\s),.;:|])/);
  if (sM && sM.index !== undefined) {
    const start = sM.index + sM[0].indexOf(sM[1]) - 1;
    const end = start + 1 + sM[1].length;
    return { start, end };
  }
  return null;
}

function extractNoVerseQuotedSpans(seg: string): string[] {
  const out: string[] = [];
  for (const piece of String(seg || '').split(NO_VERSE_ROUND_TAG_RE)) {
    const b = extractNoVersePieceQuoteBounds(piece);
    if (!b) continue;
    const norm = normalizeNoVerseQuoteText(piece.slice(b.start + 1, b.end));
    if (norm.length >= 2) out.push(norm);
  }
  return out;
}

function stripNoVerseQuotedSpans(seg: string): string {
  return String(seg || '')
    .split(NO_VERSE_ROUND_TAG_RE)
    .map(piece => {
      const b = extractNoVersePieceQuoteBounds(piece);
      if (!b) return piece;
      return `${piece.slice(0, b.start)} ${piece.slice(b.end + 1)}`;
    })
    .join(' ');
}

function containsWholeWords(haystack: string, needle: string): boolean {
  if (!haystack || !needle) return false;
  return ` ${haystack} `.includes(` ${needle} `);
}

/**
 * Checks whether `[L1]` and `[L3]` carry two genuinely distinct quoted texts (`WALL-17900 #2`, `WALL-17938 F1`):
 * identical normalized text OR one quote standing whole inside the other by whole words counts as ONE quote (returns `false`).
 */
export function areDistinctNoVerseQuotes(l1Quotes: string[], l3Quotes: string[]): boolean {
  const q1 = l1Quotes.map(normalizeNoVerseQuoteText).filter(q => q.length >= 2);
  const q3 = l3Quotes.map(normalizeNoVerseQuoteText).filter(q => q.length >= 2);
  if (q1.length === 0 || q3.length === 0) return false;
  return q3.some(a => q1.every(b => a !== b && !containsWholeWords(b, a) && !containsWholeWords(a, b)));
}

/**
 * Validates two-lower-layer `NO VERSE` footing (`WALL-17897 #2`, `WALL-17900 #2`, `WALL-17938 F1`):
 * - `[L1]` starts with `NO VERSE` AND carries quoted words + a round tag (`[CR1]`..`[DR4]`);
 * - `[L3]` is substantive AND carries EITHER:
 *   (a) a supporting canonical KJV verse (`Book Ch:V` outside the quotes + quoted words, no round tag required), OR
 *   (b) a distinct quoted line of the record with its round tag (identical or whole-word-contained quote rejected).
 */
function hasValidNoVerseTwoLayers(l1: string, l3: string): boolean {
  if (!/^NO\s+VERSE\b/i.test(l1.trim())) return false;
  if (!NO_VERSE_ROUND_TAG_RE.test(l1)) return false;
  const l1Quotes = extractNoVerseQuotedSpans(l1);
  if (l1Quotes.length === 0) return false;
  if (!isSubstantiveLayerString(l3, true)) return false;
  const l3Quotes = extractNoVerseQuotedSpans(l3);
  if (l3Quotes.length === 0) return false;
  const l3OutsideQuotes = stripNoVerseQuotedSpans(l3);
  if (extractNormalizedVerseRefs(l3OutsideQuotes).length > 0) return true;
  if (!NO_VERSE_ROUND_TAG_RE.test(l3)) return false;
  return areDistinctNoVerseQuotes(l1Quotes, l3Quotes);
}

/**
 * Operator, 19:07 CST 12-24: "the 4 Layers are requirements". With this switch a layer left blank sends a decision
 * back, also where two others are shown.
 */
export function fourLayersRequired(env?: Record<string, string | undefined>): boolean {
  const e =
    env ??
    ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.FOUR_LAYERS_REQUIRED_ENABLED ?? '').trim());
}

/** The verses a layer names; "Rom. 1:3" is read as "Rom 1:3". */
const versesNamed = (text: string): string[] => [
  ...new Set(
    extractNormalizedVerseRefs(text.replace(/([A-Za-z])\.(?=\s*\d)/g, '$1 ').replace(/ {2,}/g, ' '))
      .flatMap(r => r.keys)
      .filter(k => /\d:\d+$/.test(k)),
  ),
];

export type ServedKjvVerseMap = ReadonlyMap<string, string> | Readonly<Record<string, string>>;

function normWholeServedVerseText(raw: string): string {
  let out = String(raw || '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/\s+/g, ' ')
    .trim();
  if (
    (out.startsWith('"') && out.endsWith('"') && out.length >= 2) ||
    (out.startsWith("'") && out.endsWith("'") && out.length >= 2)
  ) {
    out = out.slice(1, -1).trim();
  }
  return out;
}

function buildServedKjvUniqueIndex(servedKjvMap: ServedKjvVerseMap): Map<string, string[]> {
  const byText = new Map<string, Set<string>>();
  const entries: Array<[string, string]> =
    servedKjvMap instanceof Map
      ? [...servedKjvMap.entries()]
      : Object.entries(servedKjvMap as Record<string, string>);
  for (const [rawRef, rawVerse] of entries) {
    const norm = normWholeServedVerseText(rawVerse);
    if (!norm) continue;
    const refKeys = versesNamed(rawRef);
    const canonicalKey =
      refKeys.length === 1 ? refKeys[0] : String(rawRef || '').trim().replace(/\s+/g, ' ').toLowerCase();
    if (!canonicalKey) continue;
    let set = byText.get(norm);
    if (!set) {
      set = new Set<string>();
      byText.set(norm, set);
    }
    set.add(canonicalKey);
  }
  const out = new Map<string, string[]>();
  for (const [text, keys] of byText) {
    out.set(text, [...keys]);
  }
  return out;
}

/**
 * WALL-20824 C / WALL-20826 A (2):
 * Resolves canonical verse keys for a layer (`l1` or `l3`) WITHOUT changing a single word of the
 * reader's text. Where the layer (or a `|` / newline segment of `l3`) names no explicit reference,
 * matches its whole words against the served 1611 KJV text and resolves ONLY where those exact
 * whole-verse words match ONE verse alone. Partial clauses or ambiguous matches resolve nothing.
 */
export function resolveUniqueServedVerseRefs(
  text: string,
  servedKjvMap?: ServedKjvVerseMap | null,
  allowMultiSegment = false,
): string[] {
  const explicit = versesNamed(text);
  if (!servedKjvMap) return explicit;
  const segments = allowMultiSegment
    ? String(text || '')
        .split(/\s*\|\s*|\r?\n+/)
        .map(s => s.trim())
        .filter(Boolean)
    : [String(text || '').trim()].filter(Boolean);
  if (segments.length === 0) return explicit;

  const segmentsMissingRef = segments.filter(seg => versesNamed(seg).length === 0);
  if (segmentsMissingRef.length === 0) return explicit;

  const index = buildServedKjvUniqueIndex(servedKjvMap);
  if (index.size === 0) return explicit;

  const resolved = new Set<string>(explicit);
  for (const seg of segmentsMissingRef) {
    const norm = normWholeServedVerseText(seg);
    if (!norm) continue;
    const hits = index.get(norm);
    if (hits && hits.length === 1) {
      resolved.add(hits[0]);
    }
  }
  return [...resolved];
}

/** Wall 18497 A 3, 18500 item 4; operator, 20:07 CST 12-24: "no L2 to apply here." */
export const NO_L2_FOR_APOCRYPHA =
  'Where the [L1] is an Apocrypha verse, no [L2] is asked for, since the record holds no original word there.';
const APOCRYPHA =
  /^(?:[12] (?:esd|macc)|baruch|bar |bel and the dragon|judith|jdt|letter of jeremiah|prayer of (?:azariah|manass)|rest of esther|sirach|susanna|tob|wisdom)/i;
export const isApocryphaKey = (key: string): boolean => APOCRYPHA.test(key);

/**
 * The layers a decision does not give, each with what is missing. Tested is what must be there, not a list of marks
 * (W4, Wall 18426 A 1): `l1` names a verse, `l2` gives a Hebrew or Greek word of that verse, `l3` names a verse other
 * than that verse (operator, 19:13 CST 12-24: "You can't have a layer 4 without the supporting 3"). Always empty
 * while the switch is not on.
 */
export function layersNotGiven(
  rawLayers: unknown,
  servedKjvMap?: ServedKjvVerseMap | null,
): Array<{ layer: 'l1' | 'l2' | 'l3' | 'l4'; why: string }> {
  if (!fourLayersRequired()) return [];
  const l = (rawLayers && typeof rawLayers === 'object' && !Array.isArray(rawLayers) ? rawLayers : {}) as Record<string, unknown>;
  const v = (k: string) => (l[k] && typeof l[k] === 'object' ? JSON.stringify(l[k]).replace(/^(?:\[\]|\{\}|\[""\])$/, '') : String(l[k] ?? '')).trim();
  const out: ReturnType<typeof layersNotGiven> = [];
  const l1Verses = resolveUniqueServedVerseRefs(v('l1'), servedKjvMap, false);
  if (!isSubstantiveLayerString(v('l1'), true)) out.push({ layer: 'l1', why: '' });
  else if (l1Verses.length === 0) out.push({ layer: 'l1', why: 'names no verse' });
  if (l1Verses.length > 0 && l1Verses.every(isApocryphaKey)) { /* no original word to ask for */ }
  else if (!isSubstantiveLayerString(v('l2'), true)) out.push({ layer: 'l2', why: '' });
  else if (!givesWordOf(v('l2'), l1Verses)) out.push({ layer: 'l2', why: 'gives no Hebrew or Greek word of the `l1` verse' });
  if (!isSubstantiveLayerString(v('l3'), true)) out.push({ layer: 'l3', why: '' });
  else if (!resolveUniqueServedVerseRefs(v('l3'), servedKjvMap, true).some(k => !l1Verses.includes(k))) out.push({ layer: 'l3', why: 'names no verse other than the `l1` verse' });
  if (!isSubstantiveLayerString(v('l4'), false)) out.push({ layer: 'l4', why: '' });
  return out;
}

export const layersLeftBlank = (rawLayers: unknown, servedKjvMap?: ServedKjvVerseMap | null): string[] =>
  layersNotGiven(rawLayers, servedKjvMap).map(x => x.layer);

/** What a page prints where a layer is missing: a mark that reads like an answer hides the gap. */
export const missingLayerMark = (): string => (fourLayersRequired() ? 'MISSING' : 'NOT LAID');

/** "l2, l3 (names no verse other than the `l1` verse)"; '' where every layer is given. */
export const layersNotGivenText = (rawLayers: unknown, servedKjvMap?: ServedKjvVerseMap | null): string =>
  layersNotGiven(rawLayers, servedKjvMap).map(x => (x.why ? `${x.layer} (${x.why})` : x.layer)).join(', ');

/**
 * The links a decision needs. With no layer to skip, all three lower layers are shown and the decision is argued
 * from at least two of them, so links from two different shown layers are enough (Wall 18397 B 2).
 */
export function linksAreEnough(shown: ReadonlyArray<'l1' | 'l2' | 'l3'>, links: Record<string, string>): boolean {
  const held = shown.filter(k => isSubstantiveLinkValue(links[k] || ''));
  return fourLayersRequired() ? held.length >= 2 : held.length === shown.length;
}

/** The blank layers of each decision named in a send-back, for its last line; '' while the switch is not on. */
export function blankLayersLine(
  obj: unknown,
  ids: string[],
  servedKjvMap?: ServedKjvVerseMap | null,
): string {
  if (!fourLayersRequired()) return '';
  const o = (obj && typeof obj === 'object' ? obj : {}) as Record<string, unknown>;
  const parts: string[] = [];
  for (const id of ids) {
    const m = id.match(/^([a-z0-9_]+)\[(\d+)\]$/i);
    const arr = m ? o[m[1]] : null;
    const check = m ? null : checkAt(structuredClone(o), id);
    const ly = check ? check.layers : m ? (Array.isArray(arr) ? (arr[Number(m[2])] as Record<string, unknown> | undefined)?.layers : undefined) : o[`${id}_layers`] ?? o[id];
    const blank = layersNotGivenText(ly, servedKjvMap);
    if (blank) parts.push(`${id}: ${blank}`);
  }
  return parts.length > 0 ? `\nLeft blank: ${parts.join('; ')}.` : '';
}

/** `blankLayersLine` for the lines of the grants list. */
export function blankGrantLayersLine(replyText: string, ids: string[]): string {
  const byId: Record<string, unknown> = {};
  const lines = String(replyText || '').split(/\r?\n/).map(x => x.trim()).filter(Boolean);
  let n = 0;
  lines.forEach((line, i) => {
    if (isGrantLedgerLine(line)) byId[`grant line ${++n}`] = parseGrantLayersLine(lines[i + 1] || '');
  });
  return blankLayersLine(byId, ids);
}

/**
 * Single source of truth for checking whether a JSON decision's `layers` satisfies the four-layer rule.
 * `copiedFromSide`: the layers are a side's own, copied by a reader who answers LEADS; a layer that the side
 * left out is that side's fault, not the reader's, so the reader is not sent back for it.
 */
export function hasValidDecisionLayers(
  rawLayers: unknown,
  noVerseAllowed: boolean,
  copiedFromSide = false,
  servedKjvMap?: ServedKjvVerseMap | null,
): boolean {
  if (!rawLayers || typeof rawLayers !== 'object' || Array.isArray(rawLayers)) return false;
  const l = rawLayers as Record<string, unknown>;
  const v = (k: string) => {
    const val = l[k];
    if (typeof val === 'string') return val.trim();
    if (Array.isArray(val)) {
      if (val.length === 0) return '';
      if (val.every(item => typeof item === 'string')) {
        return val.map(item => String(item).trim()).filter(Boolean).join(' ');
      }
      return JSON.stringify(val);
    }
    if (val && typeof val === 'object') return Object.keys(val as Record<string, unknown>).length > 0 ? JSON.stringify(val) : '';
    return '';
  };
  const noVerse = (s: string) => /^NO VERSE\b/i.test(s);
  const shownLower = (s: string) => isSubstantiveLayerString(s, true);
  const shownProse = (s: string) => isSubstantiveLayerString(s, false);
  const l1Val = v('l1');
  const l3Val = v('l3');
  const isNoVerse = noVerse(l1Val);
  const shownLowerKeys = (['l1', 'l2', 'l3'] as const).filter(k => shownLower(v(k)));
  const lowerOk = isNoVerse ? noVerseAllowed && hasValidNoVerseTwoLayers(l1Val, l3Val) : shownLowerKeys.length >= 2;
  if (!lowerOk || !shownProse(v('l4'))) return false;
  if (!copiedFromSide && layersLeftBlank(l, servedKjvMap).length > 0) return false;

  // WALL-17702 A.2 + WALL-17733 item 2 + WALL-17897 #2: coerce plain object OR explicitly L1/L2/L3-labelled
  // string/list into `{ l1, l2, l3 }`, and require a substantive (>=2 alnum, non-placeholder)
  // sentence for EVERY shown lower layer (and both `l1` and `l3` whenever `isNoVerse`).
  const coercedLinks = coerceLinksToObject(l.links);
  if (!coercedLinks) return false;
  const requiredLinkKeys: Array<'l1' | 'l2' | 'l3'> = isNoVerse
    ? (Array.from(new Set(['l1', 'l3', ...shownLowerKeys])) as Array<'l1' | 'l2' | 'l3'>)
    : shownLowerKeys;
  if (requiredLinkKeys.length === 0) return false;
  return linksAreEnough(requiredLinkKeys, coercedLinks);
}

/**
 * Validates a flat Mid-Debate Grants `LAYERS: [L1] ... | [L2] ... | [L3] ... | [LINKS] ... | [L4] ...` line
 * (`WALL-17897 #2/#3`, `WALL-17900 #2/#3`): reads `[LINKS]` via shared `coerceLinksToObject` and requires a
 * substantive link for every lower layer shown (and both `l1` and `l3` on two-layer `NO VERSE`).
 */
export function hasValidGrantLayers(
  parsed: { l1: string; l2: string; l3: string; links: string; l4: string },
): boolean {
  const noVerse = (s: string) => /^NO VERSE\b/i.test(s);
  const shownLower = (s: string) => isSubstantiveLayerString(s, true);
  const shownProse = (s: string) => isSubstantiveLayerString(s, false);
  const isNoVerse = noVerse(parsed.l1);
  const shownLowerKeys = (['l1', 'l2', 'l3'] as const).filter(k => shownLower(parsed[k]));
  const lowerOk = isNoVerse ? hasValidNoVerseTwoLayers(parsed.l1, parsed.l3) : shownLowerKeys.length >= 2;
  if (!lowerOk || !shownProse(parsed.l4)) return false;
  if (layersLeftBlank(parsed).length > 0) return false;

  const coercedLinks = coerceLinksToObject(parsed.links);
  if (!coercedLinks) return false;
  const requiredLinkKeys: Array<'l1' | 'l2' | 'l3'> = isNoVerse
    ? (Array.from(new Set(['l1', 'l3', ...shownLowerKeys])) as Array<'l1' | 'l2' | 'l3'>)
    : shownLowerKeys;
  if (requiredLinkKeys.length === 0) return false;
  return linksAreEnough(requiredLinkKeys, coercedLinks);
}
/** Record only: names each decision of a reader/enforcer reply that shows fewer than two lower layers, no `links` or no `l4`. */
export function listDecisionsWithoutLayers(
  obj: Record<string, unknown>,
  opts?: {
    disallowNoVerseKeys?: string[];
    class1Step1Idxs?: Set<number>;
    class1Nums?: Set<number>;
    servedKjvMap?: ServedKjvVerseMap | null;
  },
): string[] {
  const missing: string[] = [];
  const disallowNoVerse = new Set(opts?.disallowNoVerseKeys || []);
  const class1Step1Idxs = opts?.class1Step1Idxs;
  const class1Nums = opts?.class1Nums;
  const servedKjvMap = opts?.servedKjvMap;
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
      // WALL-17702 A.5: ignore stray non-object array elements (e.g. stray strings from a reader);
      // never send a stray string back or default it to DEFENDER.
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return;
      const r = raw as Record<string, unknown>;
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
      const whole = isMeetsCheck(key, r)
        ? Boolean(sentenceOf(r))
        : hasValidDecisionLayers(r.layers, noVerseAllowed, false, servedKjvMap) && !(needsStatement(key, r) && !saidWith(key, r));
      if (!whole) missing.push(`${key}[${i}]`);
      missing.push(...checksWithoutLayers(`${key}[${i}]`, r, l => hasValidDecisionLayers(l, false, false, servedKjvMap)));
    });
  }
  // W4 WALL-17484 D(i): P6 top-level YES/NO decisions (`unequal`, `outside`, `taken_as_given`) each carry layers.
  for (const flagKey of ['unequal', 'outside', 'taken_as_given'] as const) {
    if (flagKey in obj && obj[flagKey] !== undefined) {
      if (!hasValidDecisionLayers(obj[`${flagKey}_layers`], !disallowNoVerse.has(flagKey), false, servedKjvMap)) {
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
  opts?: {
    disallowNoVerseKeys?: string[];
    class1Step1Idxs?: Set<number>;
    class1Nums?: Set<number>;
    servedKjvMap?: ServedKjvVerseMap | null;
  },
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

  /** A name without its star or the word LINK, capitals or not; taken only where one item alone bears it (Wall 19329 C 2). */
  const bare = (v: unknown): string => String(v ?? '').trim().replace(/^LINK\s+/i, '').replace(/\s*\*$/, '').toUpperCase();
  const sameItem = (r: Record<string, unknown>, all: unknown[]): Record<string, unknown> | undefined => {
    const of = (f: (o: Record<string, unknown>) => boolean) =>
      all.filter((o): o is Record<string, unknown> => Boolean(o) && typeof o === 'object' && !Array.isArray(o) && f(o as Record<string, unknown>));
    const has = (k: string, o: Record<string, unknown>): boolean => typeof r[k] === 'string' && typeof o[k] === 'string' && Boolean(bare(r[k])) && bare(r[k]) === bare(o[k]);
    const by =
      typeof r.id === 'string' ? ['id'] : typeof r.item_id === 'string' && typeof r.seat === 'string' ? ['seat', 'item_id'] : r.num !== undefined && typeof r.seat === 'string' ? ['seat'] : [];
    const numbered = (o: Record<string, unknown>): boolean => r.num === undefined || Number(r.num) === Number(o.num);
    if (!decisionStatementsEnabled() || by.length === 0 || of(o => numbered(o) && by.every(k => r[k] === o[k])).length > 0) return undefined;
    const found = of(o => numbered(o) && by.every(k => has(k, o)));
    return found.length === 1 ? found[0] : undefined;
  };

  // Extract candidate `layers` keyed by decision ID from supported reply layouts.
  const candById = new Map<string, unknown>();
  const statementById = new Map<string, string>();
  const reasonOf = (item: unknown): string | undefined =>
    decisionStatementsEnabled() ? statementText((item as { reason?: unknown } | undefined)?.reason) : undefined;
  const recordCand = (idRaw: unknown, layersVal: unknown, item?: unknown) => {
    const id = String(idRaw || '').trim();
    const statement = decisionStatementsEnabled() ? statementOf(item ?? layersVal) ?? statementOf({ statement: layersVal, layers: layersVal }) ?? reasonOf(item) : undefined;
    if (id && statement && !statementById.has(id)) statementById.set(id, statement);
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
        recordCand(id, (v as Record<string, unknown>).layers, v);
      } else {
        recordCand(id, v, v ?? undefined);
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
        recordCand(explicitId, r.layers, r);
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
        recordCand(`${arrKey}[${i}]`, r.layers, r);
      }
      // Match by step1_idx, num, flag_id, id, or seat+item_id against original items
      if (Array.isArray(origArr)) {
        const alone = sameItem(r, origArr);
        for (let oi = 0; oi < origArr.length; oi++) {
          const orig = origArr[oi];
          if (!orig || typeof orig !== 'object' || Array.isArray(orig)) continue;
          const o = orig as Record<string, unknown>;
          const matched =
            o === alone ||
            (r.step1_idx !== undefined && o.step1_idx !== undefined && Number(r.step1_idx) === Number(o.step1_idx)) ||
            (r.num !== undefined && o.num !== undefined && Number(r.num) === Number(o.num) && (arrKey !== 'violation_reviews' || r.seat === undefined || r.seat === o.seat)) ||
            (typeof r.flag_id === 'string' && typeof o.flag_id === 'string' && r.flag_id === o.flag_id) ||
            (typeof r.id === 'string' && typeof o.id === 'string' && r.id === o.id) ||
            (typeof r.seat === 'string' &&
              typeof o.seat === 'string' &&
              typeof r.item_id === 'string' &&
              typeof o.item_id === 'string' &&
              r.seat === o.seat &&
              r.item_id === o.item_id);
          if (matched) {
            recordCand(`${arrKey}[${oi}]`, r.layers, r);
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
    const at = itemAt(mergedObj, id);
    if (at && isMeetsCheck(at.key, at.item)) {
      if (!statementById.has(id)) continue;
      at.item.statement = statementById.get(id);
      filledIds.push(id);
      continue;
    }
    if (at && needsStatement(at.key, at.item) && !saidWith(at.key, at.item) && statementById.has(id)) {
      at.item.statement = statementById.get(id);
      if (hasValidDecisionLayers(at.item.layers, true, false, opts?.servedKjvMap)) {
        filledIds.push(id);
        continue;
      }
    }
    if (!cand) continue;
    const check = checkAt(mergedObj, id);
    if (check) {
      if (hasValidDecisionLayers(cand, false, false, opts?.servedKjvMap)) {
        check.layers = cand;
        filledIds.push(id);
      }
      continue;
    }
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
      if (hasValidDecisionLayers(cand, noVerseAllowed, false, opts?.servedKjvMap)) {
        target.layers = cand;
        filledIds.push(id);
      }
    } else if (id === 'unequal' || id === 'outside' || id === 'taken_as_given') {
      const noVerseAllowed = !disallowNoVerse.has(id);
      if (hasValidDecisionLayers(cand, noVerseAllowed, false, opts?.servedKjvMap)) {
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
    if (!parsed || !hasValidGrantLayers(parsed)) missing.push(`grant line ${n}`);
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
      if (parsed && hasValidGrantLayers(parsed)) {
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
        if (parsed && hasValidGrantLayers(parsed)) {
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
    if (parsed && hasValidGrantLayers(parsed)) {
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
