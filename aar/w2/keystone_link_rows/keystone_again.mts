import fs from 'node:fs'; import zlib from 'node:zlib';
const R='/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/';
const k:any=await import(R+'tr/jb/supabase/functions/debate-engine-ts/core/kept_lines.ts');
const I=R+'wt410/aar/w2/break_rule_test/inputs/', K=R+'wt410/aar/w2/kept_lines_test/raw_in_engine/';
let n=0;
for (const f of fs.readdirSync(K).filter(f=>/_KEPT_LINES_(DEFENDER|CHALLENGER)_/.test(f)&&!/SORT/.test(f)).sort()) {
  n++; const [,d,t,side,rd]=f.match(/^(\w+?)_t(\d)_KEPT_LINES_(\w+?)_TERRA_(\w)/)!;
  const r=JSON.parse(fs.readFileSync(K+f,'utf8')).reply; const p=k.parseKeptLinesReply(JSON.parse(r.text??r.raw.choices[0].message.content));
  if(d==='made'||!fs.existsSync(I+d+'_debate.json.gz')) { console.log(d,side,t,rd,'made case; affirmed:',p?.affirmed?.words??'-'); continue; }
  const j=JSON.parse(zlib.gunzipSync(fs.readFileSync(I+d+'_debate.json.gz')).toString()); const ke=j.dash.keystone_grants_entries.find((x:any)=>x.side===side);
  if(!p?.affirmed){console.log(d,side,t,rd,p?.needs,'-');continue;}
  console.log(d,side,t,rd,p.needs,'old',k.saysTheKeystone(p.affirmed.words,ke),'new',k.holdsAKeystoneSentence(p.affirmed.words,ke),'|',p.affirmed.words);
}
console.log(n,'replies');
