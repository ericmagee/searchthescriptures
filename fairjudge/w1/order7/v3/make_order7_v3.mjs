// Order 7 keystone inputs with the rows named in the other side's keystone, whole. Instruction text unchanged. Calls no model.
// node make_order7_v3.mjs <v2 inputs> <rows_kjv.json> <out json>
import fs from 'node:fs'; import crypto from 'node:crypto';
const [i,r,o]=process.argv.slice(2), rows=JSON.parse(fs.readFileSync(r)), md=s=>crypto.createHash('md5').update(s).digest('hex');
const out=JSON.parse(fs.readFileSync(i)).filter(x=>!x.id.startsWith('SORT')).map(x=>{
 const a=x.user.indexOf("OTHER SIDE'S KEYSTONE"), z=x.user.indexOf('\n\nNUMBERED LINES OF THIS SIDE:'); if(a<0||z<a) throw new Error(x.id);
 const refs=[...new Set([...x.user.slice(a,z).matchAll(/(?:[1-3] )?[A-Z][a-z]+ \d+:\d+/g)].map(m=>m[0]))];
 const block=refs.map(k=>{ if(!rows[k]) throw new Error('no row '+k); return `${k} "${rows[k]}"`; });
 const head=x.user.slice(0,z).trimEnd();
 return {...x,user:`${head}\n\nROWS NAMED IN THAT KEYSTONE, WHOLE, FROM THE KING JAMES TEXT (the text itself, not words that side wrote):\n${block.join('\n')}${x.user.slice(z)}`,_n:refs.length}; });
for(const x of out){ console.log(x.id,x._n,'rows'); delete x._n; }
fs.writeFileSync(o,JSON.stringify(out,null,1)); console.log('inputs',out.length,'calls',out.reduce((a,x)=>a+x.times,0),'md5',md(fs.readFileSync(o)),'key text',md(out[0].system));
