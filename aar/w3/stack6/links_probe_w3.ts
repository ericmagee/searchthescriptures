const wt = process.argv[2];
const m = await import(wt + '/supabase/functions/debate-engine-ts/core/readers_layers_rule.ts');
const f = m.coerceLinksToObject;
const cases: Array<[string, unknown]> = [
 ['object ok', {l1:'the verse names the mother', l3:'the second verse joins it'}],
 ['object bracket keys', {'[L1]':'names the mother','L3':'joins it'}],
 ['object placeholder', {l1:'NONE', l2:'NOT LAID'}],
 ['object one letter', {l1:'a', l3:'x.'}],
 ['object OMITTED', {l1:'OMITTED', l3:'real link text here'}],
 ['object MISSING', {l1:'MISSING', l3:'UNKNOWN'}],
 ['object NO VERSE', {l1:'NO VERSE', l2:'real link'}],
 ['string colon', 'L1: names the mother; L3: joins it'],
 ['string bracket', '[L1] names the mother. [L3] joins it'],
 ['string bracket colon', '[L1]: names the mother [L3]: joins it'],
 ['string mention mid-sentence', 'The inference rests on the verse as [L3] shows here and nothing more'],
 ['string mention then colon', 'It stands, as [L3] shows. L1: names the mother'],
 ['string sentence-open mention', 'L3 shows the same word. It joins.'],
 ['string NONE', 'NONE'],
 ['string prose', 'the verses carry it'],
 ['string dash', 'L1 - names the mother | L2 - the Greek word means origin'],
 ['string equals', 'L1=names the mother, L2=origin'],
 ['list', ['L1: names the mother', 'L3: joins it']],
 ['list brackets', ['[L1] names the mother', '[L2] origin word']],
 ['list unlabelled', ['names the mother', 'joins it']],
 ['list mixed placeholder', ['L1: NONE', 'L3: joins it']],
 ['numbered', '1. L1: names the mother\n2. L3: joins it'],
 ['bullets', '- [L1] names the mother\n- [L3] joins it'],
 ['null', null], ['undefined', undefined], ['empty', ''], ['empty obj', {}], ['empty list', []], ['number', 5],
 ['nested non-string', {l1:{a:1}, l3:'joins it'}],
 ['lower case labels', 'l1: names the mother; l3: joins it'],
 ['L4 label', 'L4: the inference; L1: names the mother'],
];
for (const [n, c] of cases) { let r: unknown; try { r = f(c); } catch (e) { r = 'THROWS ' + (e as Error).message; } console.log(n.padEnd(30) + ' | ' + JSON.stringify(r)); }
