// The same made sheets through the count of two commits: every field of the outcome compared.
const P='/supabase/functions/debate-engine-ts/core/verdict_ledger.ts';
const A:any=await import(process.argv[2]+P),B:any=await import(process.argv[3]+P);
let z=Number(process.argv[4]||1); const r=()=>{z=(z*1103515245+12345)%2147483648;return z/2147483648}; const pick=(a:any[])=>a[Math.floor(r()*a.length)];
const ST=['STANDS','STANDS','STANDS','NARROWED_SPARED','NARROWED_SPARED','CONCEDED','UNFOOTED_L4','UNREADABLE','NOT_ENTERED',''];
const lay=()=>pick([undefined,{l1:'Acts 2:30 "a"',l2:'H1 x',l3:'y',l4:'z'},{l1:'Luke 1:34 "b"',l2:'G2 y',l3:'y',l4:'z'}]);
const N=Number(process.argv[5]||40000); let diff=0; const seen:any={};
for(let k=0;k<N;k++){
 const links:any[]=[]; for(const [s,x] of [['DEFENDER','D'],['CHALLENGER','C']]){const n=Math.floor(r()*6)+1; for(let i=1;i<=n;i++) links.push({id:x+i,side:s,status:pick(ST),is_keystone:i===n&&r()<.8,layers:lay(),...(r()<.05?{not_entered_no_layers:true}:{})});}
 if(r()<.4) links.push({id:'CK',side:'CHALLENGER',status:pick(ST),is_keystone:true,layers:lay(),same_as:pick([undefined,'C1 "a" "b"','C2: "x y z" / "x y z"'])});
 const ids=links.map(l=>l.id), D=ids.filter(i=>i[0]==='D'), C=ids.filter(i=>i[0]==='C');
 const G=['STANDS','STANDS','DEFENDER_LINK_BROKEN','CHALLENGER_LINK_BROKEN','UNDERDETERMINED','UNREADABLE','NOT_ENTERED','',' underdetermined '];
 const collisions=Array.from({length:Math.floor(r()*12)},(_,i)=>{const d=r()<.5;return {id:'P'+i,verse:'Acts 2:'+i,def_link:d||r()<.15?pick([...D,'d1',null]):null,chal_link:!d||r()<.15?pick([...C,'',null]):null,target_side:d?'DEFENDER':'CHALLENGER',grade:pick(G),layers:lay(),...(r()<.05?{not_entered_no_layers:true}:{})}});
 const pr=(s:string,L:string[])=>Array.from({length:Math.floor(r()*5)},(_,i)=>({id:s[0]+'V'+i,side:s,verse:'Luke 1:'+i,link:pick(L)}));
 const dp=pr('DEFENDER',D),cp=pr('CHALLENGER',C);
 const answer_checks=[...dp,...cp].map(p=>({id:p.id,side:p.side,verse:p.verse,grade:pick(['MEETS','MISSES','UNANSWERED','UNREADABLE','']),layers:lay()}));
 const ec=r()<.3?[{id:pick(ids),side:'',source:pick(['X','KEYSTONE_SELF_CONCEDE'])}]:[]; for(const e of ec as any[]) e.side=e.id[0]==='D'?'DEFENDER':'CHALLENGER';
 const o:any={entered_conceded_links:ec,defender_presses_on_links:dp,challenger_presses_on_links:cp,cfo_sides:r()<.03?[pick(['DEFENDER','CHALLENGER'])]:[],null_keystones:r()<.1?[(s=>({side:s,id:s==='DEFENDER'?D[D.length-1]:C[C.length-1],ids:r()<.2?[]:[s==='DEFENDER'?D[D.length-1]:C[C.length-1]]}))(pick(['DEFENDER','CHALLENGER']))]:[]};
 const run=(V:any)=>{try{return JSON.stringify(V.deriveSeatOutcome(structuredClone({links,collisions,answer_checks,concede_answers:[]}),structuredClone(o)))}catch(e:any){return 'ERR '+e.message}};
 const a=run(A),b=run(B); const w=a.startsWith('ERR')?a:JSON.parse(a).result_word+' '+JSON.parse(a).defense_standing+' '+JSON.parse(a).challenge_standing; seen[w]=(seen[w]||0)+1; if(a!==b){diff++; if(diff<3)console.log(a,'\n',b)}
}
console.log('sheets',N,'different',diff,'kinds of outcome',Object.keys(seen).length,'errors',Object.keys(seen).filter(x=>x.startsWith('ERR')));
