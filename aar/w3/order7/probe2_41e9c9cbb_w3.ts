import fs from 'node:fs';
const root = process.argv[2];
const m: any = await import(root + '/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts');
const r: any = await import(root + '/supabase/functions/debate-engine-ts/core/readers_layers_rule.ts');
const d = JSON.parse(fs.readFileSync(process.argv[3], 'utf8')); const cp = d.checkpoint; const btd = cp.bad_testimony_dashboard; const S = btd.order7_sort;
const P = (l: string, v: any) => console.log(l.padEnd(58), '|', typeof v === 'string' ? v : JSON.stringify(v));
// 1. label rule
const two = { l1: 'Luke 1:27 "of the house of David"', l2: 'NOT LAID', l3: 'Romans 1:3 "seed of David"', l4: 'L1 names Joseph; L3 does not name Mary.' };
for (const s of ['L1: The verse names Joseph, as [L3] shows.', 'L1: The verse names Joseph; L3 - same.', 'L1: It names Joseph. L3 agrees.', 'L1: It names Joseph. L3: It names the seed.',
  'The verse names Joseph as L1 and L3 show.', '[L1] It names Joseph.\n[L3] It names the seed.', '- L1 It names Joseph\n- L3 It names the seed', 'It names Joseph (L1: plainly) and the seed (L3: plainly).', 'L1: x. L3: It names the seed.', 'L1: It names Joseph. L3: NONE'])
  P('LINK ' + JSON.stringify(s), JSON.stringify(r.coerceLinksToObject(s)) + ' valid=' + m.hasValidOrder7Layers({ ...two, links: s }));
// 2. sort classes
const good = { l1: 'Luke 1:27 "of the house of David"', l2: 'NOT LAID', l3: 'Romans 1:3 "seed of David"', links: { l1: 'It names Joseph.', l3: 'It names the seed.' }, l4: 'L1 names Joseph, L3 the seed.' };
const none = { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'NOT LAID' };
const C = (n: string, item: any, row: boolean) => P('CLASS ' + n + (row ? ' [rows laid]' : ' [no row]'), m.classifyOrder7SortItemLayers(item, row));
for (const row of [false, true]) {
  C('note only', { layers: none, note: 'The fact names Mary and no row is laid.' }, row);
  C('two layers, links, l4', { layers: good }, row);
  C('two layers, links, l4, and a note', { layers: good, note: 'A note.' }, row);
  C('prose in l4, no note', { layers: { ...none, l4: 'Mary is of David by the words of the fact.' } }, row);
  C('prose in l4 and a note', { layers: { ...none, l4: 'Mary is of David.' }, note: 'No row is laid.' }, row);
  C('note NONE', { layers: none, note: 'NONE' }, row); C('note empty', { layers: none, note: '' }, row); C('note a dash', { layers: none, note: '-' }, row);
  C('note null', { layers: none, note: null }, row); C('note a number', { layers: none, note: 7 }, row); C('layers null, note', { layers: null, note: 'No row is laid.' }, row);
  C('one lower layer with link, l4, note', { layers: { ...none, l1: 'Luke 1:27 "x y"', links: { l1: 'It names him.' }, l4: 'Inference.' }, note: 'Only one row bears.' }, row);
}
C('item null', null, false);
// 3. parse and whole sort on Run 78 facts, fact 2 made row-less or not, each side
const parse = (items: any[]) => m.parseOrder7SortReply({ items });
P('PARSE note at item level / inside layers / absent', parse([{ num: 1, sort: 'LINE', person: 'Mary', layers: none, note: ' a ' }, { num: 2, sort: 'LINE', person: 'Mary', layers: { ...none, note: 'b' } }, { num: 3, sort: 'LINE', person: 'M', layers: none }]).map((x: any) => x.note ?? null));
const run = (name: string, side: string, rows: boolean, c: any, dd: any) => {
  const facts = S.facts.map((f: any) => ({ num: f.num, side, fact: f.fact, rows_laid: f.num === 2 && !rows ? '' : f.rows_laid }));
  const w: string[] = [];
  const mkItems = (x: any) => parse(S.facts.map((f: any) => (f.num === 2 ? { num: 2, sort: 'LINE', person: 'Mary', ...x } : { num: f.num, sort: 'OTHER', person: 'NONE', layers: none })));
  const res = m.evaluateOrder7SortAgreement({ topic: S.topic, factsHash: S.facts_hash, orderedFacts: facts, terraCStatus: 'OK', terraDStatus: 'OK', terraCItems: mkItems(c), terraDItems: mkItems(dd), enforceLayers: true, warningsOut: w });
  const f2 = res.facts.find((f: any) => f.num === 2);
  P(`SORT ${side[0]} ${rows ? 'rows' : 'no row'}: ${name}`, { agreed: res.agreed_line_facts_by_side[side].length, c: f2.terra_c.sort_status_label ?? 'L4', d: f2.terra_d.sort_status_label ?? 'L4', l4c: f2.terra_c.layers.l4.slice(0, 20), warn: w.length });
  return res;
};
let keep: any;
for (const side of ['DEFENDER', 'CHALLENGER']) {
  const note = { layers: none, note: 'The fact names Mary; no row is laid under it.' };
  keep = run('note only, both readers', side, false, note, note);
  run('note only, on a fact WITH rows', side, true, note, note);
  run('two layers+links+l4, both', side, false, { layers: good }, { layers: good });
  run('l4 and note both filled, fact WITH rows, l4 unfooted', side, true, { layers: { ...none, l4: 'Mary is of David.' }, note: 'x y z' }, { layers: { ...none, l4: 'Mary is of David.' }, note: 'x y z' });
  run('prose in l4, no note', side, false, { layers: { ...none, l4: 'Mary is of David.' } }, { layers: { ...none, l4: 'Mary is of David.' } });
  run('one reader note, other valid L4', side, false, note, { layers: good });
  run('one reader note, other nothing', side, false, note, { layers: none });
}
// 4. print lines
P('PRINT no row', m.formatOrder7SortItemLine('First reading', keep.facts.find((f: any) => f.num === 2).terra_c));
P('PRINT not entered', m.formatOrder7SortItemLine('Second reading', { not_entered_no_layers: true, layers: none }));
P('PRINT valid', m.formatOrder7SortItemLine('First reading', { layers: good }));
P('PROMPT OFF equal stored', m.getEffectiveOrder7SortSystemPrompt(false) === m.ORDER7_V2_SORT_SYSTEM_PROMPT);
const on = m.getEffectiveOrder7SortSystemPrompt(true);
P('PROMPT ON holds old clause', on.includes('or on the words of the fact where no row is laid'));
P('PROMPT ON added sentence', on.split('\n').pop().slice(0, 330));
