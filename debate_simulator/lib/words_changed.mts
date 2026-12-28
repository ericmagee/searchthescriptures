// The sentences of the engine's own that differ between two versions, and whether each stands on a page. Used by gate.mts.
// The text is read out of the code by TypeScript itself: every string and every fixed piece of a template. A piece shorter than four words is left out.
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';

/** One form for comparing: straight quotes, single spaces, no marks of Markdown. */
export const flat = (s: string): string => s.replace(/[\u201c\u201d]/g, '"').replace(/[\u2018\u2019]/g, "'").replace(/[`*_>]/g, '').replace(/\\"/g, '"').replace(/\s+/g, ' ').trim();
type Piece = { text: string; flat: string; file: string };
const words = (s: string) => (s.match(/[A-Za-z][A-Za-z']+/g) || []).length;

function pieces(ts: any, root: string): Map<string, Piece> {
  const out = new Map<string, Piece>(); const files: string[] = []; const walk = (d: string) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) { if (!/^(tests|migrations|node_modules)$/.test(e.name)) walk(join(d, e.name)); } else if (/\.ts$/.test(e.name)) files.push(join(d, e.name)); } }; walk(root);
  for (const f of files) {
    const src = ts.createSourceFile(f, readFileSync(f, 'utf8'), ts.ScriptTarget.ES2022, false, ts.ScriptKind.TS);
    const put = (t: string) => { for (const s of t.split(/\n+|(?<=[.:;?!])\s+(?=["'(\[A-Z\u201c])/)) { const k = flat(s); if (words(k) >= 4 && !out.has(k)) out.set(k, { text: s.trim(), flat: k, file: relative(root, f) }); } };
    const visit = (n: any) => { if (ts.isImportDeclaration(n)) return; if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) put(n.text); ts.forEachChild(n, visit); }; visit(src);
  }
  return out;
}

/** `added` and `gone` stand on a page of the version that has them, and on no page of the other. `unseen` changed in the code and stands on no page played. */
type Pages = { includes: (x: string) => boolean };
export function changedWords(ts: any, roots: string[], pages: Pages[]) {
  const [a, b] = roots.map(r => pieces(ts, r)); const added: Piece[] = [], gone: Piece[] = [], unseen: Array<Piece & { is: 'NEW' | 'OLD' }> = [];
  for (const [k, p] of b) if (!a.has(k)) { if (pages[1].includes(k)) { if (!pages[0].includes(k)) added.push(p); } else unseen.push({ ...p, is: 'NEW' }); }
  for (const [k, p] of a) if (!b.has(k)) { if (pages[0].includes(k)) { if (!pages[1].includes(k)) gone.push(p); } else unseen.push({ ...p, is: 'OLD' }); }
  return { added, gone, unseen };
}

/** The file for the operator: under each heading, **Old words** and **New words**, each a quotation (>). `**Old words:** none` (or New) is for a sentence only added or only taken away. */
export function wordsFile(text: string) {
  const faults: string[] = []; let entries = 0, old = '', now = '';
  for (const part of text.split(/^(?=#{2,4} )/m)) {
    const at = (part.match(/^#+ (.+)$/m) || [])[1] || 'the top of the file', half: any = {}; const bits = part.split(/^\*\*(Old|New) words[^*\n]*\*\*:?(.*)$/m); if (bits.length < 4) continue; entries++;
    for (let i = 1; i < bits.length; i += 3) { const q = flat((bits[i + 2].match(/^>.*$/gm) || []).map(l => l.replace(/^>\s?/, '')).join('\n')); half[bits[i]] = `${half[bits[i]] ?? ''}${half[bits[i]] ? '\n' : ''}${q || (/^\s*none\b/i.test(bits[i + 1]) ? 'NONE' : '')}`; }
    for (const k of ['Old', 'New']) if (half[k] === undefined) faults.push(`no ${k.toLowerCase()} words given: ${at}`); else if (!half[k].trim()) faults.push(`EMPTY ${k.toLowerCase()} words: ${at}`);
    if (half.Old && half.Old === half.New) faults.push(`UNCHANGED: ${at}`); old += `\n${half.Old ?? ''}`; now += `\n${half.New ?? ''}`; }
  if (!entries) faults.push('the file holds no entry of **Old words** and **New words**'); return { entries, old, now, faults };
}

/** Is a changed piece told in the file? Whole; or the file quotes the part that changed, and all that is left of the piece stands on the pages of the other version. Gives back what is not told, or ''. */
export function untold(piece: string, told: string, otherPages: Pages): string {
  const bare = (t: string) => t.replace(/^[\s,;:.()"\-]+|[\s,;:.()"\-]+$/g, ''); if (told.includes(bare(piece))) return '';
  let left = [piece]; for (const q of told.split('\n').map(bare).filter(q => q && q !== 'NONE' && q.length > 3).sort((a, b) => b.length - a.length)) left = left.flatMap(x => x.split(q));
  if (left.length === 1) return piece; return left.map(bare).filter(x => words(x) >= 1 && !otherPages.includes(x)).join(' ... ');
}
