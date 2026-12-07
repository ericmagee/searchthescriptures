import fs from 'node:fs';
const rows=JSON.parse(fs.readFileSync('rows8.json')); const ts=JSON.parse(fs.readFileSync(process.argv[2]));
const key=i=>`${i.side}|${i.round}|${String(i.ref).toLowerCase()}`;
let tot={same:0,diff:0,onlyN:0,onlyT:0};
for(const r of rows){
 const N=(r.items||[]); const T=ts[r.id].items;
 const nm=new Map(); for(const i of N){const k=key(i)+'|'+(i.quote||'').slice(0,40); nm.set(k,i);}
 const tm=new Map(); for(const i of T){const k=key(i)+'|'+(i.quote||'').slice(0,40); tm.set(k,i);}
 const nonMatchN=N.filter(i=>!String(i.status).startsWith('MATCHES')); const nonMatchT=T.filter(i=>!String(i.status).startsWith('MATCHES'));
 console.log(`== ${r.id.slice(0,8)} n8n checked=${r.checked} items=${N.length} nonmatch=${nonMatchN.length} | TS checked=${ts[r.id].checked} items=${T.length} nonmatch=${nonMatchT.length}`);
 const bad=(i)=>(String(i.status).startsWith('WORDING NOT FOUND IN')||i.status==='CITED VERSE DOES NOT EXIST');
 console.log('  n8n non-match:', nonMatchN.map(i=>`${i.side[0]}${i.round} ${i.ref} lb=${i.load_bearing} ${i.status}`).join(' ; '));
 console.log('  TS  non-match:', nonMatchT.map(i=>`${i.side[0]}${i.round} ${i.ref} lb=${i.load_bearing} ${i.status}`).join(' ; '));
}
