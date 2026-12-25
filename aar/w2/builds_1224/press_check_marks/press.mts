import fs from 'node:fs';
import { buildPressedWitnessLedger as B } from '../tr/press/supabase/functions/debate-engine-ts/core/panel_artifacts.ts';
import { buildPressedWitnessLedger as O } from '../tr/sheet/supabase/functions/debate-engine-ts/core/panel_artifacts.ts';
const J=(f:string)=>JSON.parse(fs.readFileSync(new URL('../'+f,import.meta.url),'utf8'));
const g=(f:string)=>{const r=J(f);const c=r.checkpoint||r;return [c.rounds,c.assume_check?.press_checks||[]];};
const p78=Object.values(J('pc78.json'))[0] as any;
for (const [n,[r,p]] of Object.entries({73:g('cp73.json'),77:g('cp77.json'),78:[J('rd78.json'),typeof p78==='string'?JSON.parse(p78):p78]}) as any){
 const old=O(r,{pressChecks:p}).text, off=B(r,{pressChecks:p,readPremiseNum:false}).text, on=B(r,{pressChecks:p,readPremiseNum:true}).text;
 const [d,c]=on.split('AGAINST THE CHALLENGER'); const k=(t:string,s:string)=>t.split(`[E-PRESS: ${s}]`).length-1;
 console.log(n,'results',p.length,'| live marks',old.split('[E-PRESS').length-1,'| OFF same',old===off,'| ON against Defender: FOOTED',k(d,'FOOTED'),'NOT FOOTED',k(d,'NOT FOOTED'),'; against Challenger: FOOTED',k(c,'FOOTED'),'NOT FOOTED',k(c,'NOT FOOTED'),'| other',p.filter((x:any)=>!/^(NOT )?FOOTED$/.test(x.status)).map((x:any)=>x.status).join(),'| rest same',on.replace(/ \[E-PRESS: [^\]]*\]/g,'')===old);
 if(n==='78') console.log(on.split('\n').filter((l:string)=>l.includes('E-PRESS')).slice(0,2).join('\n'));
}
