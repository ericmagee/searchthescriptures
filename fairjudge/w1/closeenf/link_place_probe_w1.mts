import fs from 'node:fs';
const R='/dev/shm/w1/k119/7083b15e4/supabase/functions/debate-engine-ts/';
const pp:any=await import(R+'core/panel_pipeline.ts'); const rl:any=await import(R+'core/readers_layers_rule.ts');
const sr:any=await import(R+'orchestrator/stages_rounds.ts');
const d=JSON.parse(fs.readFileSync('/dev/shm/w1/k119/closecon.json','utf8'));
const kjv=new Map<string,string>(d.verses.map((v:any)=>[`${v.book} ${v.chapter}:${v.verse}`.toLowerCase(),v.text]));
const rt:any=Object.fromEntries(d.rounds.map((x:any)=>[x.run_token,x.t]));
const chk=(r:any,note:string)=>pp.checkEnforcerFourLayerSubstance(note,'E-CLOSECON',rt[r.run_token],kjv,{verdict:(r.p||{}).status||'x',flaggedLine:r.p?`${r.p.earlier_q} | ${r.p.closing_q}`:''});
// place = text between "[LINKS]" and the next "| [L4]"
const place=(n:string)=>{const m=n.match(/\[LINKS\]\s*([\s\S]*?)\s*(?:\|\s*)?\[L4\]/i);return m?m[1].replace(/\|\s*$/,''):''};
const shown=(n:string)=>{const l=pp.parseFourLayerWhy?pp.parseFourLayerWhy(n):null;return l};
let parsed=0,same=0,okA=0,okB=0;const diff:any[]=[],linkbad:any[]=[],un:any[]=[];
const S={L1:'The verse says the son was made of the seed of David, so the earlier and the closing sentence make one claim.',L2:"The word sperma, G4690, is \"seed\", as in Romans 1:3; it carries the same claim in both rounds.",L3:"Acts 2:30 says \"of the fruit of his loins\", so L1's seed is bodily in both rounds."};
for(const l of d.lines){
  const p=sr.parseCloseEnforcerReply(l.rl)[0]; if(!p){un.push(l.id);continue} parsed++; l.p=p;
  const none=/\[L2\]\s*(?:none|not laid|n\/a|no )/i.test(p.note);
  const links=`[LINKS] L1: ${S.L1} ${none?'':'L2: '+S.L2+' '}L3: ${S.L3} | `;
  const i=p.note.search(/\[L4\]/); if(i<0){un.push(l.id);continue}
  const line=l.rl.replace(p.note,()=>p.note.slice(0,i)+links+p.note.slice(i));
  const q=sr.parseCloseEnforcerReply(line)[0];
  const a=chk(l,p.note),b=chk(l,q?q.note:'');okA+=+a.ok;okB+=+b.ok;
  if(a.ok===b.ok&&JSON.stringify(a.missing)===JSON.stringify(b.missing))same++;else diff.push([l.id,a.missing,b.missing]);
  const o=rl.coerceLinksToObject(place(q.note))||{};
  const want=none?['l1','l3']:['l1','l2','l3'];
  if(JSON.stringify(Object.keys(o).sort())!==JSON.stringify(want)||!want.every(k=>rl.isSubstantiveLinkValue(o[k])&&o[k].replace(/\s+/g,' ')===(S as any)[k.toUpperCase()]))linkbad.push([l.id,o]);
}
const ctl=(name:string,f:(n:string)=>string)=>{let ok=0,c=0;const why:any={};for(const l of d.lines){const n=f(l.p.note);if(n===l.p.note)continue;c++;const r=chk(l,n);ok+=+r.ok;for(const x of r.missing)why[x]=(why[x]||0)+1}console.log(name,{changed:c,ok},JSON.stringify(why).slice(0,500))};
const ins=(t:string)=>(n:string)=>n.replace('[L4]',()=>t+' | [L4]');
ctl('control: L1 quote altered',n=>n.replace(/(\[L1\][^"]*")/,'$1zzz qqq '));
ctl('control: L3 removed',n=>n.replace(/\[L3\][\s\S]*?\| *(?=\[L4\])/,''));
ctl('bracketed names inside LINKS',ins(`[LINKS] [L1] ${S.L1} [L2] ${S.L2} [L3] ${S.L3}`));
ctl('links on L4 side',n=>n+` | [LINKS] L1: ${S.L1} L3: ${S.L3}`);
ctl('L2 set to NOT LAID',n=>n.replace(/\[L2\][^|]*\|/,'[L2] NOT LAID |'));
ctl('L2 set to none',n=>n.replace(/\[L2\][^|]*\|/,'[L2] none |'));
console.log({lines:d.lines.length,parsed,unparsed:un.length,okA,okB,same,diff:diff.length,linkbad:linkbad.length});
console.log(JSON.stringify(diff.slice(0,4)),JSON.stringify(linkbad.slice(0,2)));
const old=d.lines.filter((l:any)=>/\[LINKS\]/i.test(l.rl)).length; console.log('stored lines with a LINKS place',old);
for(const [k,t] of Object.entries({noPlace:'[L3] x | [L4] y',none:'[LINKS] NONE | [L4] y',onlyL1:'[LINKS] L1: it says seed. | [L4] y',comma:"[LINKS] L1: as L3: also shows, the claim is one. L3: the seed is one. | [L4] y",br:'[LINKS] [L1] the seed is one. [L3] the oath is one. | [L4] y',semi:'[LINKS] L1: the seed is one; L2: the word is one; L3: the oath is one | [L4] y'}))console.log(k,JSON.stringify(rl.coerceLinksToObject(place(t))));
console.log('--- NOT LAID by run');
const seg=(k:string)=>{for(const [t,x] of Object.entries(rt)){const l=d.lines.find((q:any)=>q.run_token===t);const n=l.p.note.replace(/\[L2\][^|]*\|/,'[L2] '+k+' |');const w=pp.checkEnforcerFourLayerSubstance(n,'E-CLOSECON',x,kjv,{verdict:l.p.status,flaggedLine:'the Greek word G1080'});console.log(k,t,'lineOK',chk(l,n).ok,'wordAtIssue OK',w.ok,'record holds the words',/not laid/i.test(x as string))}};
seg('NOT LAID');seg('NOT LAID -- no Greek is laid');seg('none');
for(const x of ['[L1] Q | [L2] NOT LAID | [L4] y'])0;
console.log('=== cause');
for(const l of [d.lines[0]]){const n=l.p.note.replace(/\[L2\][^|]*\|/,'[L2] NOT LAID |');const x=rt[l.run_token];
console.log('times the word laid stands in the rounds',Object.fromEntries(Object.entries(rt).map(([k,v]:any)=>[k,(v.match(/\blaid\b/gi)||[]).length])));
console.log('same rounds, the word laid taken out:',JSON.stringify(pp.checkEnforcerFourLayerSubstance(n,'E-CLOSECON',x.replace(/\blaid\b/gi,'put'),kjv,{verdict:'CONFIRMED',flaggedLine:''}).missing));}
// draft check: every shown layer has its own link in the [LINKS] place
const NA=/^(?:none|n\/a|na|not\s+laid|no\s+\w+)\b/i;
const linkChk=(note:string)=>{const l2=(note.match(/\[L2\]\s*([^|]*)/)||[])[1]||'';const need=['l1',...(l2.trim()&&!NA.test(l2.trim())?['l2']:[]),'l3'];const o=rl.coerceLinksToObject(place(note))||{};return need.filter(k=>!rl.isSubstantiveLinkValue(o[k]||''))};
const base=d.lines[0].p.note, put=(t:string)=>base.replace('[L4]',()=>t+' | [L4]');
for(const [k,t] of Object.entries({all:`[LINKS] L1: ${S.L1} L2: ${S.L2} L3: ${S.L3}`,noL2:`[LINKS] L1: ${S.L1} L3: ${S.L3}`,L2none:`[LINKS] L1: ${S.L1} L2: NONE L3: ${S.L3}`,oneSentence:`[LINKS] ${S.L1}`,empty:'[LINKS]'}))console.log(k,'missing links:',linkChk(put(t)));
console.log('no place at all',linkChk(base),'| L2 NOT LAID with L1, L3 links',linkChk(put(`[LINKS] L1: ${S.L1} L3: ${S.L3}`).replace(/\[L2\][^|]*\|/,'[L2] NOT LAID |')));
