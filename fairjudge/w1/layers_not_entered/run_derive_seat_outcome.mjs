import {deriveSeatOutcome as d} from './supabase/functions/debate-engine-ts/core/verdict_ledger.ts';
// ids, statuses and grades of the stored Run 78 Sol sheet
const L=(id,side,status='STANDS',k)=>({id,side,status,...(k?{is_keystone:true}:{})});
const l={links:[...[1,2,3,4,5].map(i=>L('D'+i,'DEFENDER')),L('D6','DEFENDER','STANDS',1),...[1,2,3,4,5].map(i=>L('C'+i,'CHALLENGER')),L('C6','CHALLENGER','CONCEDED'),L('CK','CHALLENGER','STANDS',1)],
answer_checks:Array.from({length:21},()=>({grade:'MEETS'})),
collisions:['D2','D2','D3','D4','D4','D5'].map(x=>({grade:'UNDERDETERMINED',def_link:x,chal_link:null})).concat(['C1','C2','C3','C4','C5','C6'].map(x=>({grade:'UNDERDETERMINED',def_link:null,chal_link:x})))};
const p=(n,x)=>{try{const o=d(x,{});console.log(n.padEnd(48),JSON.stringify({r:o.result_word,w:o.which_holds??o.winner,tag:o.verdict_tag,def:o.defense_standing,ch:o.challenge_standing,ks:o.keystone}))}catch(e){console.log(n,'THROWS',e.message)}};
p('as stored',l);
p('no MEETS',{...l,answer_checks:[]});
p('no MEETS, no UNDERDETERMINED',{...l,answer_checks:[],collisions:[]});
p('no STANDS either',{links:l.links.filter(x=>x.status!='STANDS'),answer_checks:[],collisions:[]});
p('empty sheet',{links:[],answer_checks:[],collisions:[]});
const br=x=>({grade:'DEFENDER_LINK_BROKEN',def_link:x,chal_link:null});
const u=l.collisions.filter(c=>!['D2','D3'].includes(c.def_link));
p('two Defender links broken',{...l,collisions:[...u,br('D2'),br('D3')]});
p('the same, one break not entered',{...l,collisions:[...u,br('D2')]});
p('two breaks, every MEETS, STANDS, UND left out',{links:l.links.filter(x=>x.status!='STANDS'),answer_checks:[],collisions:[br('D2'),br('D3')]});
