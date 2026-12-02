import type { PassScope } from './contracts.ts';

// Pure RFC 1321 MD5 (UTF-8) with zero Node dependencies; matches node:crypto createHash('md5').
export function md5Hex(s: string): string {
  const bytes = new TextEncoder().encode(s);
  const n = bytes.length;
  const words = new Array<number>((((n + 8) >> 6) + 1) * 16).fill(0);
  for (let i = 0; i < n; i++) words[i >> 2] |= bytes[i] << ((i % 4) * 8);
  words[n >> 2] |= 0x80 << ((n % 4) * 8);
  words[words.length - 2] = (n * 8) >>> 0;
  words[words.length - 1] = Math.floor((n * 8) / 0x100000000) >>> 0;

  const K: number[] = [];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];

  let a = 1732584193;
  let b = -271733879;
  let c = -1732584194;
  let d = 271733878;

  for (let o = 0; o < words.length; o += 16) {
    let A = a;
    let B = b;
    let C = c;
    let D = d;
    for (let i = 0; i < 64; i++) {
      let f: number;
      let g: number;
      if (i < 16) {
        f = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        f = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        f = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        f = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      const tmp = D;
      D = C;
      C = B;
      const x = (A + f + K[i] + words[o + g]) | 0;
      const r = S[(i >> 4) * 4 + (i % 4)];
      B = (B + ((x << r) | (x >>> (32 - r)))) | 0;
      A = tmp;
    }
    a = (a + A) | 0;
    b = (b + B) | 0;
    c = (c + C) | 0;
    d = (d + D) | 0;
  }

  let hex = '';
  for (const v of [a, b, c, d]) {
    for (let j = 0; j < 4; j++) hex += ((v >>> (j * 8)) & 0xff).toString(16).padStart(2, '0');
  }
  return hex;
}

export function roleForScope(scope: PassScope): 'panel' | 'alternate' {
  return scope === 'panel' ? 'panel' : 'alternate';
}

export function wnOff390(s: unknown): unknown {
  const t = String(s == null ? '' : s);
  let i = t.indexOf('[working note: ');
  if (i < 0) return s;
  let o = '';
  let p = 0;
  while (i >= 0) {
    let d = 0;
    let j = i;
    for (; j < t.length; j++) {
      if (t[j] === '[') d++;
      else if (t[j] === ']' && --d === 0) break;
    }
    o += t.slice(p, i) + t.slice(i + 15, j);
    p = j + 1;
    i = t.indexOf('[working note: ', p);
  }
  return o + t.slice(p);
}

export function acx531Norm(s: unknown): string {
  return String(s == null ? '' : s)
    .replace(/\\+"/g, '"')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/'s\b/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function acx531Stop(): Set<string> {
  return new Set([
    'the', 'a', 'an', 'and', 'but', 'or', 'of', 'in', 'on', 'to', 'for', 'by', 'at', 'as', 'with', 'from',
    'that', 'this', 'these', 'those', 'he', 'his', 'him', 'she', 'her', 'it', 'its', 'they', 'their', 'i',
    'we', 'our', 'you', 'your', 'then', 'so', 'no', 'not', 'is', 'was', 'be', 'when', 'where', 'which',
    'who', 'whom', 'matthew', 'mark', 'luke', 'john', 'acts', 'romans', 'genesis', 'exodus', 'isaiah',
    'numbers', 'ruth', 'samuel', 'kings', 'chronicles', 'ezra', 'corinthians', 'galatians', 'hebrews',
    'psalms', 'psalm', 'deuteronomy', 'leviticus', 'jeremiah',
  ]);
}

export function acx531Content(f: unknown): string[] {
  const S = acx531Stop();
  return [...new Set(acx531Norm(f).split(' ').filter(w => w.length > 3 && !S.has(w)))];
}

export function acx531Names(f: unknown): string[] {
  const S = acx531Stop();
  const o: string[] = [];
  for (const m of String(f == null ? '' : f).replace(/["\u201c\u201d]/g, ' ').matchAll(/\b([A-Z][a-z]+)(?:['\u2019]s)?\b/g)) {
    const w = m[1].toLowerCase();
    if (!S.has(w) && !o.includes(w)) o.push(w);
  }
  return o;
}

export function acx531Same(fact: unknown, seg: unknown): boolean {
  const W = new Set(acx531Norm(seg).split(' '));
  const sh = acx531Content(fact).filter(w => W.has(w));
  const nm = acx531Names(fact);
  return sh.length >= 2 && sh.some(w => nm.includes(w));
}

export function acx531Seg(line: unknown, k: number): string {
  const t = String(line == null ? '' : line).replace(/\\+"/g, '"').replace(/[*_`]+/g, '');
  return t.split(/(?=\bPremises?\s+\d+\b)/i).filter(x => new RegExp('^Premises?\\s+' + k + '\\b', 'i').test(x)).join(' ');
}

export interface AcxGradeLine {
  side: 'DEFENDER' | 'CHALLENGER';
  n: number | null;
  g: Record<number, 'VOID' | 'COUNTED' | 'SPARED'>;
}

export function acx531G(l: unknown): AcxGradeLine | null {
  const g: Record<number, 'VOID' | 'COUNTED' | 'SPARED'> = {};
  let t = String(l == null ? '' : l).replace(/\\+"/g, '"').replace(/[*_`]+/g, '');
  const m = t.match(/^\s*(?:[-\u2022]\s*|\d+[.)]\s*)?(DEFENDER\s+|CHALLENGER\s+)?CONCEDED LINKS\s*:\s*(\d+)?\s*(?:--|\u2014|\u2013)?/i);
  if (!m) return null;
  t = t.slice(m[0].length);
  t = t.replace(/\([^()]*\)/g, ' ')
    .replace(/"[^"\n]*"|\u201c[^\u201d\n]*\u201d/g, q => (/[.!?]\s*["\u201d]$/.test(q) ? ' . ' : ' '))
    .replace(/(^|[\s(\[:;,])(['\u2018](?:[^'\u2019\n]|['\u2019](?=[A-Za-z]))+?['\u2019])(?=$|[\s.,;:!?)\]])/g, (_x, a, q) => a + (/[.!?]\s*['\u2019]$/.test(q) ? ' . ' : ' '))
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b\d+:\d+(?:[-\u2013]\d+)?\b/g, ' ')
    .replace(/\b(?:Commitment|Link|LINK|links?)\s+\d+\b/g, ' ')
    .replace(/\b[CDL]\d+\b/g, ' ')
    .replace(/\b[123]\s+(?:Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter|John)\b/g, ' ')
    .replace(/\b(\d)\s*[\u2013\u2014-]\s*(\d)\b/g, (_x, a, b) => {
      const o: number[] = [];
      for (let i = +a; i <= +b; i++) o.push(i);
      return o.join(', ');
    });
  const W = /\b(VOID|UNEXHIBITED|CONCEDED|counted|spared|SUPPORTED|NARROWED|STANDS)\b/ig;
  for (const c0 of t.split(/;|\.(?=\s|$)/)) {
    const c = c0.replace(/\bnone\s+counted\b/ig, ' ').replace(/\b(?:(?:are|is|were|was|be|been)\s+)?(?:not|never)\s+counted\b|\buncounted\b/ig, ' spared ');
    W.lastIndex = 0;
    const w = W.exec(c);
    if (!w) continue;
    const k = w[1].toUpperCase();
    const G: 'VOID' | 'COUNTED' | 'SPARED' = k === 'VOID' ? 'VOID' : (k === 'UNEXHIBITED' || k === 'CONCEDED' || k === 'COUNTED') ? 'COUNTED' : 'SPARED';
    for (const n of (c.match(/\b(?:\d|9\d)\b/g) || []).map(Number)) {
      if (n > 0 && !(n in g)) g[n] = G;
    }
  }
  return {
    side: m[1] && /^CHALLENGER/i.test(m[1]) ? 'CHALLENGER' : 'DEFENDER',
    n: m[2] != null ? +m[2] : null,
    g,
  };
}
