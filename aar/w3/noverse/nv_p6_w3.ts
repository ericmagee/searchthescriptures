import { readFileSync } from 'node:fs';
const stored = JSON.parse(readFileSync(new URL('./stored.json', import.meta.url), 'utf8'));
const runs = JSON.parse(readFileSync(new URL('../cel/runs.json', import.meta.url), 'utf8'));
const norm = (q: string) => q.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
// proposed reading: cut the layer at its round tags; in each piece the quote is the text from its first quote mark to its last
const spans = (layer: string): string[] => layer.split(/\[?(?:CR|DR)[1-4]\]?/i).map(p => { const i = p.search(/["\u201c]/); const j = Math.max(p.lastIndexOf('"'), p.lastIndexOf('\u201d')); return i >= 0 && j > i ? norm(p.slice(i + 1, j)) : ''; }).filter(q => q.length >= 2);
const inside = (a: string, b: string) => (' ' + b + ' ').includes(' ' + a + ' ');
const distinct = (l1: string, l3: string) => { const q1 = spans(l1), q3 = spans(l3); if (!q1.length || !q3.length) return false; return q3.some(a => q1.every(b => a !== b && !inside(a, b) && !inside(b, a))); };
let pairs = 0, held = 0, asym = 0;
for (const s of stored) {
  const rt: string = runs.find((x: any) => x.rt.endsWith(s.rt)).rounds;
  const es = [...(s.grants.after_r2?.entries || []), ...(s.grants.after_r3?.entries || [])].filter((e: any) => e.quote && rt.includes(e.quote));
  for (const a of es) for (const b of es) { if (a === b) continue; const na = norm(a.quote), nb = norm(b.quote); if (na.includes(nb) || nb.includes(na)) continue; pairs++;
    const ok = distinct(`NO VERSE [${a.round}] "${a.quote}"`, `[${b.round}] "${b.quote}"`), rev = distinct(`NO VERSE [${b.round}] "${b.quote}"`, `[${a.round}] "${a.quote}"`); if (!ok) held++; if (ok !== rev) asym++; }
}
console.log('PROPOSED READING: pairs of different lines', pairs, '| held', held, '| order changes the result', asym);
const A = 'I grant that Genesis 4:1 joins "knew" with "conceived".', B = 'I grant that Mary, Philip and the people call Joseph his father, and that usage is within *nomizo*.';
const T: Array<[string, string, string, boolean]> = [
  ['two different lines', `NO VERSE [CR2] "${A}"`, `[CR2] "${B}"`, true], ['same line twice', `NO VERSE [CR2] "${A}"`, `[CR2] "${A}"`, false],
  ['a part of the first', `NO VERSE [CR2] "${A}"`, `[CR2] "Genesis 4:1 joins "knew" with"`, false], ['the first a part of the second', `NO VERSE [CR2] "that usage is within"`, `[CR2] "${B}"`, false],
  ['same line, other case and marks', `NO VERSE [CR2] "${B}"`, `[CR2] "${B.toUpperCase().replace(/[.,*]/g, '')}"`, false],
  ['L3 holds the first line and a new one', `NO VERSE [CR2] "${A}"`, `[CR2] "${A}" [DR3] "${B}"`, true],
];
for (const [n, l1, l3, want] of T) { const g = distinct(l1, l3); console.log('  ', n.padEnd(40), g ? 'PASS' : 'HELD', g === want ? '' : '<<UNEXPECTED'); }
