// The simulator's own data: verses, words and lexicon from a dated file. It has no road to the live database.
import { gunzipSync } from 'node:zlib';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { SIM_ROOT } from './engine.mts';

export const readMaterial = (name: string): any => {
  const buf = readFileSync(join(SIM_ROOT, 'material', name));
  return JSON.parse((name.endsWith('.gz') ? gunzipSync(buf) : buf).toString('utf8'));
};
const key = (r: any) => `${r.book}|${r.chapter}|${r.verse}`;

export function makeData(state: any, missing: Set<string>, transports: any = {}) {
  const d = readMaterial('words.json.gz');
  // Rows added later (add_words.mts): a verse or number that an earlier file holds is not taken twice.
  for (const f of readdirSync(join(SIM_ROOT, 'material')).filter(f => /^words_.*\.json\.gz$/.test(f)).sort()) { const x = readMaterial(f); for (const [part, k] of [['original_words', key], ['kjv_word_map', key], ['verses', key], ['lexicon', (r: any) => r.strongs_number], ['renderings', (r: any) => r.strongs_number]] as Array<[string, (r: any) => string]>) { const have = new Set(d[part].map(k)); d[part].push(...x[part].filter((r: any) => !have.has(k(r)))); } }
  const verses = new Map(d.verses.map((v: any) => [key(v), v]));
  const group = (rows: any[], k: (r: any) => string) => { const m = new Map<string, any[]>(); for (const r of rows) { const x = k(r); (m.get(x) ?? m.set(x, []).get(x)!).push(r); } return m; };
  const inPlace = (rows: any[]) => [...rows].sort((a, b) => a.word_position - b.word_position);
  const words = group(inPlace(d.original_words), key), map = group(inPlace(d.kjv_word_map), key);
  const lex = group(d.lexicon, r => r.strongs_number), rend = group(d.renderings, r => r.strongs_number);
  const of = (m: Map<string, any[]>, refs: any[], what: string) => refs.flatMap(r => { const k = typeof r === 'string' ? r : key(r); const x = m.get(k); if (!x) missing.add(`${what} ${k}`); return x ?? []; });
  // The live reader asks for twenty verses at a time and gets each lot back in the order of book, chapter and verse; a gloss is printed at the first verse that holds its word.
  const lots = (refs: any[]) => { const out: any[] = []; for (let i = 0; i < refs.length; i += 20) out.push(...[...new Map(refs.slice(i, i + 20).map(r => [key(r), r])).values()].sort((a, b) => (a.book < b.book ? -1 : a.book > b.book ? 1 : 0) || a.chapter - b.chapter || a.verse - b.verse)); return out; };
  const writes: any[] = [];
  const w = (rpc: string, back: any) => async (payload: any) => { writes.push({ rpc, payload }); return typeof back === 'function' ? back(payload) : back; };
  const db: any = {
    readJudgeOrder: async () => state.judge_order, readJudgeOrderDetailed: async () => ({ version: state.judge_order_version, panel: state.judge_order_panel, alternate: state.judge_order_alternate }),
    readActiveModels: async () => state.model_catalog, checkTopicGate: async () => ({ ok: true }),
    readGuardedArsenal: async () => state.arsenal, readVersesForTopic: async () => [],
    readVersesByRefs: async (refs: any[]) => (transports.expandSheetCompanionRefs?.(refs) ?? refs).flatMap((r: any) => { const v = verses.get(key(r)); if (!v) missing.add(`verse ${key(r)}`); return v ? [v] : []; }),
    searchKjvVersesByBookPatterns: async () => [],
    readOriginalWords: async (r: any[]) => of(words, lots(r), 'words'), readKjvWordMap: async (r: any[]) => of(map, lots(r), 'map'),
    readLexiconWords: async (s: string[]) => of(lex, s, 'lexicon'), readKjvRenderings: async (s: string[]) => of(rend, s, 'rendering'),
    readStrongCounts: async () => [], readSightLinks: async () => [], readModelPrices: async () => d.prices, readRunCostUsd: async () => 0, readRegradeSource: async () => null,
    recordDebateRow: w('record_debate_row', { debate_id: '00000000-0000-4000-8000-000000000001', ok: true, recorded: true }),
    updateDebateRowPostPanel: w('odv1_update_debate_row_post_panel', { ok: true }), recordDebateRowTokens: w('record_debate_row_tokens', undefined),
    recordDebateJudgment: w('record_debate_judgment', { recorded: true, operation: 'inserted', truncated: false }),
    recordPanelSubstitution: w('odv1_record_panel_substitution', (p: any) => ({ ok: true, written: Boolean(p.p_substitution) })),
    recordPanelAlternates: w('odv1_record_panel_alternates', { ok: true, written: true }), recordQuestionRound: w('odv1_record_question_round', { ok: true, recorded: true }),
    getEarlyAlternate: async () => null, recordEarlyAlternate: w('record_early_alternate', { ok: true, recorded: true }),
    recordEnforcerLog: w('record_enforcer_log', undefined), recordEnforcerLogBatch: w('record_enforcer_log', (p: any) => ({ ok: true, inserted: p.p_rows.length })),
    // No answer is made up here: the SQL half is not played yet, so the result says so.
    deriveDebateOutcome: w('derive_debate_outcome', () => ({ panel_verdict: String(state.__score?.panel_verdict ?? 'SQL HALF NOT PLAYED'), outcome: String(state.__score?.outcome ?? 'SQL HALF NOT PLAYED'), written: true })),
    recordReplayJudgments: w('record_replay_judgments', undefined), markGradingFailed: w('odv1_mark_grading_failed', undefined), recordDebateError: w('debate_errors', { ok: true }),
  };
  return { db, writes, verses, words, prices: d.prices };
}
