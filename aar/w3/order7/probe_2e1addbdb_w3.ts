import fs from 'node:fs';
const root = process.argv[2];
const enforceArg = process.argv[3] === 'live';
const m: any = await import(root + '/supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts');
const d = JSON.parse(fs.readFileSync(new URL('./ts78_cp.json', import.meta.url), 'utf8'));
const cp = d.checkpoint; const btd = cp.bad_testimony_dashboard;
const S = btd.order7_sort; const K = btd.order7_keystone.CHALLENGER;
const chalKe = btd.keystone_grants_entries.find((k: any) => k.side === 'CHALLENGER');
const defKe = btd.keystone_grants_entries.find((k: any) => k.side === 'DEFENDER');
const otherRefs = m.extractOrder7KeystoneRefs(defKe.keystone_line);
const facts = S.facts.map((f: any) => ({ num: f.num, side: f.side, fact: f.fact, rows_laid: f.rows_laid }));
function sort(enf: boolean | undefined, mod?: (it: any, f: any, r: string) => any, factsIn = facts) {
  const w: string[] = [];
  const r = m.evaluateOrder7SortAgreement({ topic: S.topic, factsHash: S.facts_hash, orderedFacts: factsIn,
    terraCStatus: 'OK', terraDStatus: 'OK',
    terraCItems: S.facts.map((f: any) => (mod ? mod(f.terra_c, f, 'c') : f.terra_c)),
    terraDItems: S.facts.map((f: any) => (mod ? mod(f.terra_d, f, 'd') : f.terra_d)),
    ...(enf === undefined ? {} : { enforceLayers: enf, warningsOut: w }) });
  return { agreed: r.agreed_line_facts_by_side, status: r.status, w };
}
function join(enf: boolean | undefined, modLayers?: (l: any, r: string, n: number) => any, modLine?: (s: string, r: string, n: number) => string) {
  const mk = (jl: any, layers: any, fact: number, r: string) => ({ num: jl.line_num, answer: 'NO', grants: 'YES', fact,
    line: modLine ? modLine(jl.line, r, jl.line_num) : jl.line, layers: modLayers ? modLayers(layers, r, jl.line_num) : layers });
  const r = m.evaluateOrder7KeystoneJoin({ side: 'CHALLENGER', keystoneEntry: chalKe,
    candidateLines: K.joined_lines.map((jl: any) => ({ num: jl.line_num, round: jl.round, quote: jl.line })),
    lineFacts: K.line_facts, rounds: cp.rounds, terraCStatus: 'OK', terraDStatus: 'OK',
    terraCItems: K.joined_lines.map((jl: any) => mk(jl, jl.terra_c_layers, jl.terra_c_fact ?? 1, 'c')),
    terraDItems: K.joined_lines.map((jl: any) => mk(jl, jl.terra_d_layers, jl.terra_d_fact ?? 1, 'd')),
    otherKeystoneRefs: otherRefs, ...(enf === undefined ? {} : { enforceLayers: enf }) });
  return { joined: r.sideState.joined_lines.map((j: any) => j.line_num), disputed: r.sideState.disputed_lines.length,
    status: r.sideState.status, decision: r.decision ? r.decision.keystone_id : null, w: r.warnings };
}
const P = (l: string, v: any) => console.log(l, JSON.stringify(v));
P('A1 stored, no switch argument: sort', sort(undefined)); P('A2 stored, no switch argument: join', join(undefined));
if (enforceArg) process.exit(0);
P('B1 switch OFF: sort', sort(false)); P('B2 switch OFF: join', join(false));
P('C1 switch ON, stored as stored (no links): sort', sort(true)); P('C2 switch ON, stored (no links): join', join(true));
const withLinks = (l: any) => { const links: any = {}; for (const k of ['l1','l2','l3']) if (m.isOrder7SubstantiveLower(l[k])) links[k] = 'This layer states the point of the answer.'; return { ...l, links }; };
P('D1 switch ON, a link for each shown layer: sort', sort(true, it => it.sort === 'LINE' ? { ...it, layers: withLinks(it.layers) } : it));
P('D2 switch ON, a link for each shown layer: join', join(true, l => withLinks(l)));
P('D3 links from one reader only (terra-C): join', join(true, (l, r) => r === 'c' ? withLinks(l) : l));
P('D4 empty line from terra-D, links whole, switch ON: join', join(true, l => withLinks(l), (s, r, n) => (r === 'd' && n === 8 ? '' : s)));
P('D5 empty line from terra-D, switch OFF: join', join(false, undefined, (s, r, n) => (r === 'd' && n === 8 ? '' : s)));
P('D6 Layer 4 NOT LAID at terra-C line 17, switch ON: join', join(true, (l, r, n) => (r === 'c' && n === 17 ? { ...withLinks(l), l4: 'NOT LAID' } : withLinks(l))));
const H = (name: string, layers: any, o?: any) => P('H ' + name, m.hasValidOrder7Layers(layers, o));
const two = { l1: 'Luke 1:27 "of the house of David"', l2: 'NOT LAID', l3: 'Romans 1:3 "seed of David"', l4: 'L1 names Joseph; L3 does not name Mary.' };
H('two layers, object links l1 l3', { ...two, links: { l1: 'It names Joseph.', l3: 'It names the seed.' } });
H('two layers, link for l1 only', { ...two, links: { l1: 'It names Joseph.' } });
H('two layers, links NONE and N/A', { ...two, links: { l1: 'NONE', l3: 'N/A' } });
H('two layers, links are dashes', { ...two, links: { l1: '\u2014', l3: '-' } });
H('two layers, no links field', two);
H('two layers, links null', { ...two, links: null });
H('two layers, links number', { ...two, links: 7 });
H('two layers, bracket keys', { ...two, links: { '[L1]': 'It names Joseph.', '[L3]': 'It names the seed.' } });
H('two layers, labelled string', { ...two, links: 'L1: It names Joseph. L3: It names the seed.' });
H('two layers, labelled list', { ...two, links: ['L1: It names Joseph.', 'L3: It names the seed.'] });
H('two layers, unlabelled prose', { ...two, links: 'It names Joseph and the seed.' });
H('F1 case: L1: The verse names Joseph, as [L3] shows.', { ...two, links: 'L1: The verse names Joseph, as [L3] shows.' });
H('F1 case 2: L1: The verse names Joseph; L3 - same.', { ...two, links: 'L1: The verse names Joseph; L3 - same.' });
H('one lower layer with its link', { l1: 'Luke 1:27 "x"', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'An inference.', links: { l1: 'It names Joseph.' } });
H('three layers, two links', { ...two, l2: 'oikos (G3624) house', links: { l1: 'a b', l3: 'c d' } });
H('l2 em-dash placeholder as stored, links l1 l3', { ...two, l2: '\u2014 (the issue is whose house is named)', links: { l1: 'It names Joseph.', l3: 'It names the seed.' } });
H('Layer 4 empty', { ...two, l4: '', links: { l1: 'ab', l3: 'cd' } });
H('Layer 4 a dash', { ...two, l4: '\u2014', links: { l1: 'ab', l3: 'cd' } });
H('layers null', null); H('layers a string', 'x' as any);
const none = { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'No row is laid for this fact.' };
H('NO lower layer, links string, allowNoRow true', { ...none, links: 'no row is laid' }, { allowNoRow: true });
H('NO lower layer, links string, allowNoRow false', { ...none, links: 'no row is laid' }, { allowNoRow: false });
H('NO lower layer, no links, allowNoRow true', none, { allowNoRow: true });
H('ONE lower layer with link, allowNoRow true', { ...none, l1: 'Luke 1:27 "x"', links: { l1: 'It names Joseph.' } }, { allowNoRow: true });
const noRowFacts = facts.map((f: any) => (f.num === 2 ? { ...f, rows_laid: '' } : f));
P('E1 sort, fact 2 with NO rows laid, both readers LINE with no lower layer and a links string, switch ON',
  sort(true, (it, f) => (f.num === 2 ? { ...it, layers: { ...none, links: 'no row is laid' } } : it), noRowFacts));
P('E2 same replies, fact 2 WITH its rows laid, switch ON',
  sort(true, (it, f) => (f.num === 2 ? { ...it, layers: { ...none, links: 'no row is laid' } } : it)));
console.log('PROMPT ON sort has links line:', m.getEffectiveOrder7SortSystemPrompt(true).includes(m.ORDER7_LINKS_RULE_LINE), '| keystone:', m.getEffectiveOrder7KeystoneSystemPrompt(true).includes(m.ORDER7_LINKS_RULE_LINE));
console.log('PROMPT OFF equal to stored constants:', m.getEffectiveOrder7SortSystemPrompt(false) === m.ORDER7_V2_SORT_SYSTEM_PROMPT, m.getEffectiveOrder7KeystoneSystemPrompt(false) === m.ORDER7_V2_KEYSTONE_SYSTEM_PROMPT);
console.log('FORM ON sort:', m.getEffectiveOrder7SortSystemPrompt(true).slice(-330));
console.log('FORM ON keystone:', m.getEffectiveOrder7KeystoneSystemPrompt(true).slice(-360));
