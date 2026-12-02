const SHOW=true;  let ACX_ONLY=false;try{const bb=$('Debate Start').first().json;const b=(bb&&bb.body&&typeof bb.body==='object')?bb.body:bb;ACX_ONLY=b.acx_only===true&&b.regrade_dry===true;}catch(e){ACX_ONLY=false;}
const B=$('Anticheat Build').all().map(x=>x.json);
const first=B[0]||{};
if(first.acx_skip)return [{json:{acx_only:ACX_ONLY,acx:{skipped:true,why:first.why||'',rows:[],reversed:{D:[],C:[]},not_checked:first.not_checked||[]}}}];
let RGL=null;try{if($('Regrade Load').isExecuted)RGL=$('Regrade Load').first().json;}catch(e){RGL=null;}
let F={};try{F=RGL?RGL.f:$('Final Output').first().json;}catch(e){F={};}
const N=s=>String(s||'').toLowerCase().replace(/[“”"’‘'*_`\[\]]/g,'').replace(/[^a-z0-9:\s]/g,' ').replace(/\s+/g,' ').trim();
const CLOSE={D:N(F.cr4),C:N(F.dr4)},EARLY={D:N([F.cr1,F.cr2,F.cr3].join('\n')),C:N([F.gr1,F.gr2,F.dr3].join('\n'))};
const OVS_N=s=>String(s||'').toLowerCase().replace(/[“”"’‘'*_`\[\]]/g,'').replace(/[^a-z0-9:\s]/g,' ').replace(/\s+/g,' ').trim();
const OVS_R=/\b((?:[1-3] ?)?[a-z]+) (\d{1,3}):(\d{1,3})|(?:^|\s)(\d{1,3}):(\d{1,3})/g;
const OVS_B=new Set('gen exo lev num deu jos jdg jud rut 1sa 2sa 1ki 2ki 1ch 2ch ezr neh est job psa pro ecc son sol can isa jer lam eze dan hos joe amo oba jon mic nah hab zep hag zec mal mat mar luk joh act rom 1co 2co gal eph phi col 1th 2th 1ti 2ti tit phm heb jam 1pe 2pe 1jo 2jo 3jo rev'.split(' '));
 
const ovsRefs=(t,dflt)=>{const o=[];let last=dflt||null;for(const m of String(t||'').matchAll(OVS_R)){let b=m[1]?m[1].replace(/\s/g,'').slice(0,3):null;const c=m[1]?m[2]:m[4],v=+(m[1]?m[3]:m[5]);if(b&&OVS_B.has(b))last=b;else b=last;if(b)o.push({b,c,v});}return o;};
const ovsHead=/ANSWER:\s*\**\s*((?:[1-3]\s?)?[A-Z][a-z]+)\.?\s+(\d{1,3}):(\d{1,3})/;
function ovsGov(q,raw){const x=OVS_N(q);if(x.split(' ').length<3)return null;const parts=String(q).split(/\.\.\.|…/).map(OVS_N).filter(p=>p.split(' ').length>=3);const p0=parts[0]||x;
 const L=String(raw||'').split('\n');let hd=null;
 for(const l of L){if(ovsHead.test(l))hd=ovsRefs(OVS_N(l));else if(/^\s*#|^\s*\*\*[^*].*\*\*\s*:?\s*$/.test(l))hd=null;  const nl=OVS_N(l);const i=nl.indexOf(p0);if(i<0)continue;
  const H=hd||[];const own=ovsRefs(nl.slice(0,i)+' '+x,H.length?H[0].b:null);const all=own.concat(H);  return all.length?{refs:all,by:own.length?'line':'head'}:null;}
 return null;}
function ovsOther2024(key,q,raws){const m=String(key||'').match(/^(\S+) (\d+):(\d+)$/);if(!m)return false;
 for(const raw of raws){const g=ovsGov(q,raw);if(!g)continue;return !g.refs.some(r=>r.b===m[1]&&r.c===m[2]);}
 return false;}
 
const RAWC={D:String(F.cr4||''),C:String(F.dr4||'')},RAWE={D:[F.cr1,F.cr2,F.cr3].map(s=>String(s||'')),C:[F.gr1,F.gr2,F.dr3].map(s=>String(s||''))};
const stands=(q,T)=>{const x=N(q);if(x.split(' ').length<3)return false;if(T.includes(x))return true;
  const parts=String(q).split(/\.\.\.|…/).map(N).filter(p=>p.split(' ').length>=5);return parts.length>0&&parts.every(p=>T.includes(p));};
const R=$input.all().map(x=>x.json);
const meta={};for(const b of B)for(const it of (b.items||[]))meta[it.id]=it;
const rows=[],errors=[];
R.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){errors.push('call '+(i+1)+': no reply ('+String(r.error&&r.error.message||r.message||'unknown').slice(0,120)+')');return;}
 for(const line of txt.split('\n')){const m=line.match(/ANTICHEAT:\s*\**\s*(?:ITEM\s+)?(X\d+)\s*\**\s*--\s*(CONSISTENT|REVERSED|NO EARLIER READING)\s*(?:--\s*CLOSE:\s*["“](.*?)["”]\s*)?(?:--\s*EARLIER:\s*["“](.*)["”])?\.?\s*$/);if(!m)continue;
  const it=meta[m[1]];if(!it)continue;const row={id:m[1],side:it.side,verse:it.verse,answer:m[2],close_q:m[3]||'',earlier_q:m[4]||''};
  if(row.answer==='REVERSED'){row.close_ok=stands(row.close_q,CLOSE[it.side]);row.earlier_ok=stands(row.earlier_q,EARLY[it.side]);row.quotes_ok=row.close_ok&&row.earlier_ok;row.other_verse=row.quotes_ok&&(ovsOther2024(it.key,row.close_q,[RAWC[it.side]])||ovsOther2024(it.key,row.earlier_q,RAWE[it.side]));row.shown=SHOW&&row.quotes_ok&&!row.other_verse;if(!row.quotes_ok)row.note='QUOTE NOT FOUND';else if(row.other_verse)row.note='OTHER VERSE';   else if(!SHOW)row.note='RECORD-ONLY';}
  rows.push(row);}});
const answered=new Set(rows.map(r=>r.id));const no_answer=Object.keys(meta).filter(id=>!answered.has(id));
const reversed={D:rows.filter(r=>r.side==='D'&&r.shown),C:rows.filter(r=>r.side==='C'&&r.shown)};
const counts={items:Object.keys(meta).length,consistent:rows.filter(r=>r.answer==='CONSISTENT').length,reversed:rows.filter(r=>r.answer==='REVERSED').length,shown:reversed.D.length+reversed.C.length,quote_not_found:rows.filter(r=>r.note==='QUOTE NOT FOUND').length,quotes_ok:rows.filter(r=>r.answer==='REVERSED'&&r.quotes_ok).length,other_verse:rows.filter(r=>r.note==='OTHER VERSE').length,no_earlier:rows.filter(r=>r.answer==='NO EARLIER READING').length,no_answer:no_answer.length,not_checked:(first.not_checked||[]).length,calls:B.length};
return [{json:{acx_only:ACX_ONLY,acx:{skipped:false,record_only:!SHOW,model:first.model||'',counts,rows,reversed,no_answer,not_checked:first.not_checked||[],errors}}}];