// The sentences of the engine's own that differ between two versions, and whether each stands on a page. Used by gate.mts.
// The text is read out of the code by TypeScript itself: every string and every fixed piece of a template. A piece shorter than three words is given apart, as `short`, for a person to read.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

/** One form for comparing: straight quotes, single spaces, no marks of Markdown. */
export const flat = (s: string): string => s.replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/^\s*>\s?/gm, '').replace(/[`*]/g, '').replace(/(^|[\s("'])_(?=\S)|(?<=\S)_(?=[\s).,;:"']|$)/g, '$1').replace(/\\"/g, '"').replace(/\s+/g, ' ').trim();
type Piece = { text: string; flat: string; file: string };
const count = (s: string) => (s.match(/[A-Za-z0-9][A-Za-z0-9'.]*/g) || []).length; const words = (s: string) => (s.match(/[A-Za-z][A-Za-z']+/g) || []).length;

function pieces(ts: any, root: string): Map<string, Piece> {
  const out = new Map<string, Piece>(); const files: string[] = []; const walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) { if (!/^(tests|migrations|node_modules)$/.test(e.name)) walk(join(d, e.name)); } else if (/\.ts$/.test(e.name)) files.push(join(d, e.name)); } }; walk(root);
  for (const f of files) {
    const src = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.ES2022, false, ts.ScriptKind.TS);
    const put = (t: string) => { for (const s of t.split(/\n+|(?<=[.:;?!])\s+(?=["'(\[A-Z\u201c])/)) { const k = flat(s); if (k && /[A-Za-z]/.test(k) && !out.has(k)) out.set(k, { text: s.trim(), flat: k, file: relative(root, f) }); } };
    const visit = (n: any) => { if (ts.isImportDeclaration(n)) return; if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) put(n.text); ts.forEachChild(n, visit); }; visit(src);
  }
  return out;
}

/** `added` and `gone` stand on a page of the version that has them, and on no page of the other. `unseen` changed in the code and stands on no page played. `short` has fewer than three words: it cannot be looked for on a page, so it is only shown. */
type Pages = { includes: (x: string) => boolean };
export function changedWords(ts: any, roots: string[], pages: Pages[]) {
  const [a, b] = roots.map(r => pieces(ts, r)); const added: Piece[] = [], gone: Piece[] = [], unseen: Array<Piece & { is: 'NEW' | 'OLD' }> = [], short: Array<Piece & { is: 'NEW' | 'OLD' }> = [];
  const sort = (mine: Map<string, Piece>, other: Map<string, Piece>, i: number, to: Piece[], is: 'NEW' | 'OLD') => { for (const [k, p] of mine) if (!other.has(k)) { if (count(k) < 3) short.push({ ...p, is }); else if (!pages[i].includes(k)) unseen.push({ ...p, is }); else if (!pages[1 - i].includes(k)) to.push(p); } };
  sort(b, a, 1, added, 'NEW'); sort(a, b, 0, gone, 'OLD'); return { added, gone, unseen, short };
}

/** The file for the operator: under each heading, pairs of **Old words** and **New words**, each a quotation (>). `**Old words:** none` (or New) is for a sentence only added or only taken away. Every pair is checked by itself. */
export function wordsFile(text: string) {
  const faults: string[] = []; let entries = 0; const old: string[] = [], now: string[] = [];
  for (const part of text.split(/^(?=#{2,4} )/m)) {
    const at = (part.match(/^#+ (.+)$/m) || [])[1] || 'the top of the file', pairs: any[] = []; const bits = part.split(/^\*\*(Old|New) words[^*\n]*\*\*:?(.*)$/m); if (bits.length < 4) continue; entries++;
    for (let i = 1; i < bits.length; i += 3) { const q = flat((bits[i + 2].match(/^>.*$/gm) || []).join('\n')) || (/^\s*none\b/i.test(bits[i + 1]) ? 'NONE' : ''); let p = pairs.at(-1); if (!p || p[bits[i]]) pairs.push(p = {}); (p[bits[i]] ??= []).push(q); }
    for (const p of pairs) { for (const k of ['Old', 'New']) if (!p[k]) faults.push(`no ${k.toLowerCase()} words given: ${at}`); else if (p[k].some((q: string) => !q)) faults.push(`EMPTY ${k.toLowerCase()} words: ${at}`);
      if (p.Old && p.New && p.Old.join('\n') === p.New.join('\n')) faults.push(`UNCHANGED: ${at}`); old.push(...(p.Old || [])); now.push(...(p.New || [])); } }
  if (!entries) faults.push('the file holds no entry of **Old words** and **New words**'); return { entries, old: old.join('\n'), now: now.join('\n'), faults };
}

/** The sentences the file gives that stand on no page: words the operator is shown and the engine does not send, as far as was played. */
export const onNoPage = (told: string, pages: Pages): string[] => told.split('\n').filter(q => q && q !== 'NONE').flatMap(q => q.split(/(?<=[.:;?!])\s+(?=["'(\[A-Z])/)).map(x => x.replace(/^[\s".,;:]+|[\s".,;:]+$/g, '')).filter(x => count(x) >= 3 && !pages.includes(x));

/** Is a changed piece told in the file? WHOLE; or IN PART: from its first word to its last it is a chain of runs, each told in the file (three words or more, or a whole quotation, and new on the page) or standing on a page of the other version (four words or more).
 *  Two runs of one kind may not touch, for their joint is itself a change that the file must tell. IN PART is for a person to read: the words added beside a told run can still change its sense. */
export function untold(piece: string, told: string, otherPages: Pages): { not: string; part: boolean } {
  const bare = (t: string) => t.replace(/^[\s,;:.()"\-]+|[\s,;:.()"\-]+$/g, ''); if (told.split('\n').some(q => q.includes(bare(piece)))) return { not: '', part: false };
  const quotes = told.split('\n').map(bare).filter(q => q && q !== 'NONE'), w = piece.split(' '), n = w.length, text = (i: number, j: number) => bare(w.slice(i, j).join(' '));
  const inFile = (i: number, j: number) => { const t = text(i, j); return !t || quotes.some(q => q.includes(t)); }, onPage = (i: number, j: number) => { const t = text(i, j); return !t || otherPages.includes(t); };
  const longest = (i: number, ok: (i: number, j: number) => boolean) => { let a = i, b = n; while (a < b) { const m = (a + b + 1) >> 1; if (ok(i, m)) a = m; else b = m - 1; } return a; }; // a part of a run is a run, so halving finds the longest
  const reach = [Array(n + 1).fill(false), Array(n + 1).fill(false)]; reach[0][0] = reach[1][0] = true; // the first i words are told, the last run being of the other version (0) or of the file (1)
  for (let i = 0; i < n; i++) { if (reach[0][i]) { const t = longest(i, inFile); if (t > i && !onPage(i, t)) for (let j = t; j > i && !onPage(i, j); j--) if (count(text(i, j)) >= 3 || quotes.includes(text(i, j))) reach[1][j] = true; }
    if (reach[1][i]) { const o = longest(i, onPage); for (let j = i + 1; j <= o; j++) if (count(text(i, j)) >= 4 || (j === n && !count(text(i, j)))) reach[0][j] = true; } }
  if (reach[0][n] || reach[1][n]) return { not: '', part: true }; let far = 0; for (let i = 0; i <= n; i++) if (reach[0][i] || reach[1][i]) far = i; return { not: `${w.slice(Math.max(0, far - 4), far).join(' ')} >>> ${w.slice(far).join(' ')}`.trim(), part: false };
}
