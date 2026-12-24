function countLowerLayers(layers?: any): number {
  if (!layers) return 0;
  let n = 0;
  if (String(layers.l1 || '').trim()) n++;
  if (String(layers.l2 || '').trim()) n++;
  if (String(layers.l3 || '').trim()) n++;
  return n;
}
function hasFourValidLayers(layers?: any): boolean {
  if (!layers) return false;
  return countLowerLayers(layers) >= 2 && Boolean(String(layers.l4 || '').trim());
}
const cases: Array<[string, any]> = [
  ['two real lower + l4', {l1:'Matthew 1:20 "..."', l2:'gennao', l3:'', l4:'inference'}],
  ['NONE, NONE, l4', {l1:'NONE', l2:'NONE', l3:'', l4:'inference'}],
  ['NOT LAID x2, l4', {l1:'NOT LAID', l2:'NOT LAID', l3:'', l4:'x'}],
  ['dash, dash, l4', {l1:'-', l2:'-', l3:'', l4:'x'}],
  ['one lower + l4', {l1:'Matthew 1:20', l2:'', l3:'', l4:'x'}],
  ['two lower, l4 empty', {l1:'a', l2:'b', l3:'', l4:''}],
  ['two lower, l4 NONE', {l1:'a', l2:'b', l3:'', l4:'NONE'}],
  ['undefined', undefined],
  ['null fields', {l1:null, l2:null, l3:null, l4:null}],
];
for (const [n, v] of cases) console.log(String(hasFourValidLayers(v)).padEnd(6), n);
