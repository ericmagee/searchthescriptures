/** The setting of the declared act and its two marks; read by files that core/declared_act.ts itself reads. */
export const declaredActEnabled = (env?: Record<string, string | undefined>): boolean => {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.DECLARED_ACT_ENABLED ?? '').trim());
};

/** "THE ACT (D2):" names the Round 1 link of the act, and not the link that its line belongs to (Wall 21335). */
export const withoutActMark = (text: string): string =>
  declaredActEnabled() ? text.replace(/\bTHE\s+ACT\s*[*_`]*\s*\(\s*[CD]\d{1,2}\s*\)\s*[*_`]*\s*:?[*_`]*/g, ' ') : text;

/** The same, and without the label DECLARED ACT: of the Round 1 chain with the numbers before it: the words of the sentence alone. */
export const withoutActLabels = (text: string): string =>
  declaredActEnabled() ? withoutActMark(text).replace(/(?:(?:LINK\s+\d+|[CD]\d+|\d+)[\s*_`]*[.):\u2013\u2014-]+[\s*_`]*){0,2}\bDECLARED\s+ACT[\s*_`]*:[*_`]*/gi, ' ') : text;

const LINK_HEAD = String.raw`[*_\`]*(?:LINK\s+\d+|[CD]\d+|\d+)[*_\`]*\s*(?:[.):]|--|[\u2013\u2014])[*_\`]*\s*`;
const BEFORE_LINK_RE = new RegExp(String.raw`^([\s>#\u2022-]*)[*_\`]*DECLARED\s+ACT[*_\`]*\s*:[*_\`]*\s*((?:${LINK_HEAD}){1,2})(?=\S)`, 'i');
const IN_BRACKETS_RE = /^([\s>*_`\u2022-]*(?:\d+\s*[.)][\s*_`]*)?(?:LINK\s+\d+|[CD]\d+|\d+))\s*\(\s*DECLARED\s+ACT\s*\)([*_`]*\s*(?:[.):]|--|[\u2013\u2014])[*_`]*)\s*(?:DECLARED\s+ACT\s*:\s*)?/i;
/** The mark of the act after the number of its link, as the mark KEYSTONE: is set; on the keystone's own line it goes out. */
export function withActMarkAfterNumber(line: string): string {
  if (!declaredActEnabled()) return line;
  const s = line.replace(BEFORE_LINK_RE, '$1$2DECLARED ACT: ').replace(IN_BRACKETS_RE, '$1$2 DECLARED ACT: ');
  return /\bKEYSTONE\s*[*_`]*\s*:/i.test(s)
    ? s.replace(/^([\s>#\u2022*_`-]*(?:\d+\s*[.)][\s*_`]*)?(?:LINK\s+\d+|[CD]\d+|\d+)[^A-Za-z]*(?:KEYSTONE\s*[*_`]*\s*:[\s*_`]*)?)DECLARED\s+ACT\s*[*_`]*\s*:[ \t]*/i, '$1')
    : s;
}
