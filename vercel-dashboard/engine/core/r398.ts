import { extractScopedVerseKeys } from './round_audit.ts';
import { cureUnwrap } from './cure.ts';

export interface R398PressItem {
  side: 'DEFENDER' | 'CHALLENGER';
  premise: number;
  verse_key: string;
  raw_ref: string;
}

export interface R398Hit {
  side: 'DEFENDER' | 'CHALLENGER';
  premise: number;
  verse_key: string;
  grade: 'MISSES' | 'FAILS';
  line: string;
  audit_tag: string;
}

const R398_AC_RE =
  /^ANSWER CHECK:\s*(.+?)\s*--\s*\[((?:CR|DR)[1-4](?:\s*[;,]\s*(?:CR|DR)[1-4])*)(?:\s*[;,][^\]\n]*)?\](?:\s*--\s*(?!MEANS\b)(?:[^-\n]|-(?!-))+)?\s*--\s*MEANS:\s*["'\u201c\u2018]([\s\S]*?)["'\u201d\u2019]\s*--\s*ANSWER:\s*["'\u201c\u2018]([\s\S]*)["'\u201d\u2019]\s*--\s*(MEETS|MISSES|FAILS|UNPROVEN)\b/i;

const UNPROVEN_PREFIX_RE =
  /^ANSWER CHECK\s*:\s*(?:[^-\n]|-(?!-))*?\s*--\s*\[[^\]\n]*\]\s*--\s*UNPROVEN\b/i;

/**
 * Matches live Rev 41 `Judge Enforcer Build` `LIB[2976]`: true when an `ANSWER CHECK` line
 * carries a leading `-- UNPROVEN` prefix (used by `E-ANS` to skip sending it to the Judge Enforcer).
 */
export function isR398UnprovenPrefixLine(line: string): boolean {
  return UNPROVEN_PREFIX_RE.test(String(line || '').trim());
}

/**
 * Matches live Rev 41 `R398` (`pkgR398`, `LIB[2543]` `R398.check`): flags any `ANSWER CHECK`
 * line that grades an `UNPROVEN` press as `MISSES` or `FAILS` instead of `UNPROVEN`,
 * whether matched via the unproven-press ledger OR via a leading `-- UNPROVEN ... -- MISSES/FAILS`
 * prefix (`BUG-45081-5`, Run 45081 Hydrogen 1327 `Matthew 1:25`).
 */
export function scanR398UnprovenPress(
  rawJudgment: unknown,
  unprovenPresses: R398PressItem[],
): R398Hit[] {
  const clean = cureUnwrap(rawJudgment).replace(/\*+/g, '').replace(/[`_]+/g, '');
  const unprovenByKey = new Map<string, R398PressItem>();
  for (const p of Array.isArray(unprovenPresses) ? unprovenPresses : []) {
    if (p && p.verse_key) unprovenByKey.set(p.verse_key.toLowerCase(), p);
  }

  const hits: R398Hit[] = [];
  for (const rawLine of clean.split('\n')) {
    const line = rawLine.trim();
    if (!/^ANSWER CHECK:/i.test(line)) continue;
    const m = line.match(R398_AC_RE);
    if (!m) continue;
    const grade = m[5].toUpperCase();
    if (grade !== 'MISSES' && grade !== 'FAILS') continue;
    const unpPfx = isR398UnprovenPrefixLine(line);
    const keys = extractScopedVerseKeys(m[1], 12);
    let matchedPress: R398PressItem | null = null;
    for (const k of keys) {
      const press = unprovenByKey.get(k.toLowerCase());
      if (press) {
        matchedPress = press;
        break;
      }
    }
    if (!matchedPress && !unpPfx) continue;
    const side: 'DEFENDER' | 'CHALLENGER' = matchedPress
      ? matchedPress.side
      : /^CR/i.test(m[2])
        ? 'DEFENDER'
        : 'CHALLENGER';
    const premise = matchedPress ? matchedPress.premise : 0;
    const verseKey = matchedPress ? matchedPress.verse_key : (keys[0] || m[1].trim());
    hits.push({
      side,
      premise,
      verse_key: verseKey,
      grade: grade as 'MISSES' | 'FAILS',
      line,
      audit_tag: `[AUDIT v45: UNPROVEN PRESS UNCURED -- ${side} PREMISE ${premise} (${verseKey}) graded ${grade} instead of UNPROVEN]`,
    });
  }
  return hits;
}

export type BatchRestFamily = 'openai' | 'openrouter' | 'grok' | 'gemini';

export interface BatchRestItemInput {
  fam?: string;
  model?: string;
  run_token?: string | null;
  cache_suffix?: string;
  body: Record<string, unknown>;
}

export interface BatchRestRoutedItem {
  route_idx: 0 | 1 | 2 | 3;
  fam: BatchRestFamily;
  cache_key: string;
  body: Record<string, unknown>;
}

/**
 * Matches live Rev 41 `Enforcer Batch Rest Prep` & `Close Batch Rest Prep`:
 * 4-way routing (`0=openai`, `1=openrouter`, `2=grok`, `3=gemini`),
 * cache-key suffix formatting (`<run_token>:<cache_suffix>`), and stripping `_f04`
 * keys on Gemini `contents` payloads.
 */
export function routeBatchRestItem(item: BatchRestItemInput): BatchRestRoutedItem {
  const rawFam = String(item.fam || 'openrouter').toLowerCase();
  const fam: BatchRestFamily =
    rawFam === 'openai' ? 'openai'
      : rawFam === 'grok' ? 'grok'
        : rawFam === 'gemini' ? 'gemini'
          : 'openrouter';
  const route_idx: 0 | 1 | 2 | 3 =
    fam === 'openai' ? 0
      : fam === 'openrouter' ? 1
        : fam === 'grok' ? 2
          : 3;

  const tok = String(item.run_token || 'no-run').trim();
  const suffix = String(item.cache_suffix || 'enforcer').replace(/^:+/, '');
  const cache_key = `${tok}:${suffix}`.slice(0, 64);
  const body = JSON.parse(JSON.stringify(item.body || {})) as Record<string, unknown>;

  if (fam === 'openai') {
    body.prompt_cache_key = cache_key;
  } else if (fam === 'gemini') {
    delete body.prompt_cache_key;
    delete body._f04;
  } else {
    delete body.prompt_cache_key;
  }

  return { route_idx, fam, cache_key, body };
}
