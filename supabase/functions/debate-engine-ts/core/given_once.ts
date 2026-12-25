/**
 * A judge's answer that gives one field twice (Wall 18703 E, 18704 item 2, 18705 B). JSON.parse keeps the last and says
 * nothing. With this switch, where the two differ, code takes neither: the field counts as not given, so the item goes
 * back once by the way a missing layer or a missing grade goes back. Two that are the same are no fault. Read are the
 * fields a decision rests on: its layers, each layer, the links, and the grade.
 */
type Obj = Record<string, unknown>;
const GRADES = ['status', 'grade', 'answer'];
const PARTS = ['layers', 'links', 'l1', 'l2', 'l3', 'l4'];

export function fieldGivenOnceEnabled(env?: Record<string, string | undefined>): boolean {
  const e = env ?? ((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env || {});
  return /^(?:1|true|yes|on)$/i.test(String(e.JUDGE_FIELD_GIVEN_ONCE_ENABLED ?? '').trim());
}

/** W1's words, Wall 18705 B. */
export const givenTwiceLine = (item: string, field: string): string =>
  `Your answer on ${item} gives the field "${field}" twice, with different content. Give the item once, whole, with each field once.`;

/** The fields given twice that a parsed object or layers record carries. */
export const givenTwice = (o: unknown): string[] => {
  const t = o && typeof o === 'object' ? (o as Obj).given_twice : null;
  return Array.isArray(t) ? t.map(String) : [];
};

/** `JSON.parse`, with each field given twice taken out of its item and named in the item's `given_twice`. Throws as it does. */
export function parseGivenOnce(text: string, takeGrades: boolean): unknown {
  const whole = JSON.parse(text) as unknown;
  if (!fieldGivenOnceEnabled()) return whole;
  let i = 0;
  const token = /\s*("(?:[^"\\]|\\.)*"|[{}[\],:]|[^\s{}[\],:"]+)\s*/y;
  const next = (): string => {
    token.lastIndex = i;
    const m = token.exec(text)!;
    i = token.lastIndex;
    return m[1];
  };
  const value = (depth: number): unknown => {
    const t = next();
    if (t === '[') {
      const arr: unknown[] = [];
      if (/^\s*\]/.test(text.slice(i, i + 200))) return next(), arr;
      do arr.push(value(depth + 1)); while (next() === ',');
      return arr;
    }
    if (t !== '{') return JSON.parse(t);
    const obj: Obj = {};
    const twice = new Set<string>();
    if (/^\s*\}/.test(text.slice(i, i + 200))) return next(), obj;
    do {
      const key = JSON.parse(next()) as string;
      next();
      const v = value(depth + 1);
      const counts = depth > 0 && (PARTS.includes(key) || (takeGrades && GRADES.includes(key)));
      if (counts && Object.hasOwn(obj, key) && JSON.stringify(obj[key]) !== JSON.stringify(v)) twice.add(key);
      obj[key] = v;
    } while (next() === ',');
    // A layer given twice inside `links` leaves the links of that decision open as a whole.
    if (givenTwice(obj.links).length > 0) twice.add('links');
    for (const k of twice) obj[k] = k === 'layers' ? { given_twice: ['layers'] } : undefined;
    return twice.size > 0 ? { ...obj, given_twice: [...twice] } : obj;
  };
  return value(0);
}
