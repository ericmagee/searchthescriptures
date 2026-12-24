import { readFileSync } from 'node:fs';
const E = 'supabase/functions/debate-engine-ts';
const oldR = await import(`../wt_cel/${E}/core/readers_layers_rule.ts`);
const newR = await import(`../wt_nv/${E}/core/readers_layers_rule.ts`);
const oldP = await import(`../wt_cel/${E}/core/panel_pipeline.ts`);
const newP = await import(`../wt_nv/${E}/core/panel_pipeline.ts`);
const stored = JSON.parse(readFileSync(new URL('./stored.json', import.meta.url), 'utf8'));
const runs = JSON.parse(readFileSync(new URL('../cel/runs.json', import.meta.url), 'utf8'));
// 1 words
const draft = readFileSync(new URL('./draft.md', import.meta.url), 'utf8');
const news = [...draft.matchAll(/^NEW: (.*)$/gm)].map(m => m[1]);
const srcR = readFileSync(new URL(`../wt_nv/${E}/core/readers_layers_rule.ts`, import.meta.url), 'utf8');
const srcS = readFileSync(new URL(`../wt_nv/${E}/orchestrator/stages_rounds.ts`, import.meta.url), 'utf8');
console.log('1. WORDS: draft NEW lines', news.length);
console.log('   rule sentence in served rule constant:', newR.READERS_ENFORCERS_LAYERS_RULE_130.includes(news[0]));
console.log('   grants form line equals constant:', newR.GRANTS_LAYERS_FORM_LINE === news[1]);
console.log('   synthesis sentence in stages_rounds source:', srcS.includes(news[2]), '| old sentences left in source:', srcR.includes('then stands on those quoted words') || srcS.includes('then stands on those quoted words'));
// 2 stored layers objects
console.log('2. STORED LAYERS OBJECTS (decision form), old check against new check');
for (const r of stored) {
  const L = r.layers || []; let o = 0, n = 0, diff = 0, nvn = 0; const ex: string[] = [];
  for (const l of L) { const a = oldR.hasValidDecisionLayers(l, true), b = newR.hasValidDecisionLayers(l, true); if (a) o++; if (b) n++; if (/^NO VERSE/i.test(String(l.l1||'').trim())) nvn++; if (a !== b) { diff++; if (ex.length < 2) ex.push(JSON.stringify(l).slice(0, 420)); } }
  console.log('  ', r.rt, 'objects', L.length, '| NO VERSE', nvn, '| pass old', o, '| pass new', n, '| differ', diff); ex.forEach(e => console.log('      ', e));
}
// 3 stored grants texts
console.log('3. STORED GRANTS LISTS: grant lines without valid layers, old against new');
for (const r of stored) {
  for (const s of (r.strs || [])) { if (!/GRANT-LEDGER:/i.test(s)) continue; const a = oldR.listGrantsWithoutLayers(s), b = newR.listGrantsWithoutLayers(s); const tot = (s.match(/^(?:[-*]\s*)?GRANT-LEDGER:(?!\s*NONE)/gim) || []).length; console.log('  ', r.rt, 'grant lines', tot, '| missing old', a.length, '| missing new', b.length); }
}
// 4 stored enforcer lines
let same = 0, dif = 0, tot = 0, nvLines = 0;
for (const r of runs) for (const l of r.lines) {
  const i = String(l.line).indexOf('[L1]'); if (i < 0) continue; const note = String(l.line).slice(i); tot++;
  if (/\[L1\]\s*NO VERSE/i.test(note)) nvLines++;
  for (const anv of [false, true]) { const a = JSON.stringify(oldP.checkEnforcerFourLayerSubstance(note, l.rule, r.rounds, null, { allowNoVerse: anv })), b = JSON.stringify(newP.checkEnforcerFourLayerSubstance(note, l.rule, r.rounds, null, { allowNoVerse: anv })); if (a === b) same++; else { dif++; if (dif < 4) console.log('   DIFF', l.rule, anv, a.slice(0,200), '=>', b.slice(0,200)); } }
}
console.log('4. STORED ENFORCER LINES with layers:', tot, '| with [L1] NO VERSE:', nvLines, '| checks same', same, '| differ', dif);
console.log('6. GRANTS SEND-BACK TEXT:\n' + newR.buildGrantsLayersSendBackPrompt(['grant line 2']));
console.log('   shared send-back unchanged:', oldR.buildLayersSendBackPrompt(['D2']) === newR.buildLayersSendBackPrompt(['D2']));
