import fs from 'node:fs';
const S=process.cwd(); const which=process.argv[2]||'linkq';
const p='/vercel-dashboard/engine/core/bad_testimony_dashboard.ts';
const A:any=await import(S+'/tr/6ec7bebc9'+p); const B:any=await import(S+'/tr/'+which+p);
const PA:any=await import(S+'/tr/6ec7bebc9/vercel-dashboard/engine/prompts/panel_prompts.ts');
const K=["CR1","CR2","CR3","CR4","DR1","DR2","DR3","DR4"];
const runs=JSON.parse(fs.readFileSync('rounds66_78.json','utf8'));
// 1 exported string constants and zero-argument prompt builders, switch OFF
let same=0,diff:string[]=[],added:string[]=[];
for(const k of Object.keys(B)){ if(!(k in A)){added.push(k);continue}
 if(typeof A[k]==='string'||(typeof A[k]==='object')){JSON.stringify(A[k])===JSON.stringify(B[k])?same++:diff.push(k)}}
console.log('exported texts same',same,'different',diff,'new',added.length);
// 2 layer reading of every line that carries [L4], and every line
const tot:any={},chg:any={};
for(const r of runs)for(const k of K){const side=k[0]==='C'?'DEFENDER':'CHALLENGER';const t=String(r[k]||'');
 for(const ln of t.split(/\r?\n/)){if(ln.trim().length<20)continue;const kind=/\[L4\]/i.test(ln)?'L4':'other';const key=side+' '+kind;tot[key]=(tot[key]||0)+1;
  const a=JSON.stringify(A.computeLowerLayersShown(t,ln.trim(),null)),b=JSON.stringify(B.computeLowerLayersShown(t,ln.trim(),null));
  if(a!==b){chg[key]=(chg[key]||0)+1;if(kind==='L4')console.log(' CHANGED run',r.run,k,ln.slice(0,140),'\n   before',a.slice(0,260),'\n   after ',b.slice(0,260))}}}
console.log('lines read',tot,'changed',chg);
// 3 link question on every inference line that shows two lower layers
if(B.buildClass2LinkQuestionUserPrompt){const c:any={};const bump=(s:string,f:string)=>{c[s]??={};c[s][f]=(c[s][f]||0)+1};
 for(const r of runs){const rounds=Object.fromEntries(K.map(k=>[k,r[k]||'']));
 for(const k of K){const side=k[0]==='C'?'DEFENDER':'CHALLENGER';
  for(const ln of String(r[k]||'').split(/\r?\n/)){const m=/^\s*(?:[-*>]\s*)?(?:\*\*)?\[L4\](?:\*\*)?\s*(.{20,})/i.exec(ln);if(!m)continue;
   const q=m[1].trim();const block=B.extractEnclosingBlock(rounds[k],q);bump(side,'steps');
   const ly=B.computeLowerLayersShown(rounds[k],q,null);
   const {userPrompt,itemContexts}=B.buildClass2LinkQuestionUserPrompt({topic:'T',items:[{entry:{side,round:k,quote:q},enclosing_block:block}],rounds});
   if(!block)bump(side,'no block');if(/NOT FOUND IN ROUND 1/.test(userPrompt))bump(side,'no side answer');
   if(!userPrompt.includes(q))bump(side,'step not whole');
   const ctx=itemContexts[0].blockAndNamedLinksText;
   const get=(n:number)=>{const x=new RegExp('\\[L'+n+'\\]\\s*(?:\\*\\*)?([^\\n]*?)(?=\\s*(?:\\[L[1-4]\\]|\\n|$))','i').exec(block);return x?x[1].trim():''};
   const l={l1:get(1),l2:get(2),l3:get(3)};const have=Object.values(l).filter(x=>x.length>20&&!/^NOT\s+LAID/i.test(x)).length;if(have<2){bump(side,'fewer than two one-line layers');continue}
   const mk=(o:any)=>B.checkClass2LinkQuestionItem(B.parseClass2LinkQuestionReply({items:[{num:1,...o}]}).get(1),q,ctx);
   const layers={...Object.fromEntries(Object.entries(l).map(([a,b])=>[a,b||'NOT LAID'])),links:{l1:'The words of this row lead to the step because they name it.',l2:'The word behind this row leads to the step because it means so.',l3:'This row leads to the step because it says the same.'},l4:'The layers lead to the step.'};
   const lead=mk({answer:'LEADS',unlinked:null,layers});bump(side,lead.valid?'true LEADS accepted':'true LEADS refused '+lead.reason);
   const no=mk({answer:'NO LINK SHOWN',unlinked:q,layers});bump(side,no.valid?'true NO LINK accepted':'true NO LINK refused '+no.reason);
   const bad=mk({answer:'NO LINK SHOWN',unlinked:'words that stand nowhere in it',layers});bump(side,bad.valid?'WRONG WORDS ACCEPTED':'wrong words refused');
   const inv=mk({answer:'LEADS',unlinked:null,layers:{...layers,l1:'Ezra 99:1 "invented words of no row at all"',l2:'NOT LAID',l3:'Ezra 99:2 "more invented words of none"'}});bump(side,inv.valid?'INVENTED LAYERS ACCEPTED':'invented layers refused');
  }}}
 console.log(JSON.stringify(c,null,1));}
