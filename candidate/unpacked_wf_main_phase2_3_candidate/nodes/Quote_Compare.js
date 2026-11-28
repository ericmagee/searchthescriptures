const S=$('Citation Scan').first().json;const rows=$('Cited Verses').all().map(i=>i.json).filter(r=>r&&r.book);
const HYPHEN_JOIN=false;
const hj=s=>HYPHEN_JOIN?String(s==null?'':s).replace(/([A-Za-z])-(?=[A-Za-z])/g,'$1'):String(s==null?'':s);
const PARTS=i=>Array.isArray(i.parts)&&i.parts.length?i.parts:[{chapter:i.chapter,v1:i.v1,v2:i.v2}];
const words=s=>[...new Set(hj(s).toLowerCase().replace(/[^a-z ]/g,' ').split(/\s+/).filter(w=>w.length>2))];
const fold=s=>hj(s).toLowerCase().replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
const noMargin=s=>String(s||'').replace(/\[[^\]]*:[^\]]*\]/g,' ');
const unGloss=(s,cited)=>{const cv=' '+fold(noMargin(cited))+' ';return String(s||'').replace(/\[([^\]]*)\]|\(([^)]*)\)/g,(all,a,b)=>{const inner=fold(a!==undefined?a:b);return inner&&cv.includes(' '+inner+' ')?' '+inner+' ':' ';});};
const contig=(i,cited)=>{if(!cited)return false;const cv=' '+fold(noMargin(cited))+' ';const segs=(Array.isArray(i.segs)&&i.segs.length?i.segs:[i.quote]).map(x=>fold(unGloss(x,cited))).filter(Boolean);
 if(!segs.length)return false;let at=0;for(const g of segs){const k=cv.indexOf(' '+g+' ',at);if(k<0)return false;at=k+g.length+1;}return true;};
const SHORTENED_CHECK=false;
const margins=s=>[...String(s||'').matchAll(/\[([^\]:]*):([^\]]*)\]/g)].map(m=>({key:m[1],alt:m[2]}));
const inMargin=(i,cited)=>{const ms=margins(cited);if(!ms.length)return false;const segs=(Array.isArray(i.segs)&&i.segs.length?i.segs:[i.quote]).map(x=>fold(x)).filter(Boolean);if(!segs.length)return false;
 const hit=txt=>{const cv=' '+fold(txt)+' ';let at=0;for(const g of segs){const k=cv.indexOf(' '+g+' ',at);if(k<0)return false;at=k+g.length+1;}return true;};
 const base=noMargin(cited);return ms.some(m=>{if(hit(m.key+' '+m.alt))return true;   const alt=String(m.alt).replace(/^\s*(?:or|Heb|Gr|Chald|that is)\b[.,:]*\s*/i,'');if(hit(m.alt)||hit(alt))return true;
  const kf=fold(m.key);if(!kf)return false;const bv=' '+fold(base)+' ';return bv.includes(' '+kf+' ')&&hit(bv.replace(' '+kf+' ',' '+fold(alt)+' '));});};
const idx={};rows.forEach(r=>{idx[r.book+'|'+r.chapter+'|'+r.verse]=r.text;});
let items=S.items.map(i=>{
 if(i.over_cap)return {...i,status:'NOT CHECKED',reason:'past the citation scan\'s item cap ('+S.item_cap+' items)'};
 if(i.unread)return {...i,status:'NOT CHECKED',reason:'the cited chapter was not read: the verse read\'s address was full (7,000 characters)'};
 if(i.list338==='L'){const miss=PARTS(i).find(pt=>{for(let v=pt.v1;v<=pt.v2;v++)if(idx[(pt.book||i.book)+'|'+pt.chapter+'|'+v])return false;return true;});if(miss)return {...i,ref:(miss.book||i.book)+' '+miss.chapter+':'+miss.v1+(miss.v2>miss.v1?'-'+miss.v2:''),book:miss.book||i.book,chapter:miss.chapter,v1:miss.v1,v2:miss.v2,q:[],cited:'',score:0,status:'PENDING'};} 
 const parts=[];for(const pt of PARTS(i))for(let v=pt.v1;v<=pt.v2;v++){const t=idx[(pt.book||i.book)+'|'+pt.chapter+'|'+v];if(t)parts.push(t);}
 const cited=parts.join(' ');const q=words(unGloss(i.quote,cited));
 if(q.length<3){if(contig(i,cited))return {...i,q,cited,score:1,status:'MATCHES',phrase:true};if(cited&&inMargin(i,cited))return {...i,q,cited,score:1,status:'MATCHES (MARGIN)',phrase:true};return {...i,status:'NOT CHECKED',reason:cited?'a quotation of fewer than three words of three letters is checked only as an exact phrase, and "'+String(i.quote).slice(0,60)+'" is not in the text of '+i.ref:'the cited verse '+i.ref+' is not in the KJV table'};}const tw=new Set(words(cited));const score=cited?q.filter(w=>tw.has(w)).length/q.length:0;
 if(!(score>=0.75&&contig(i,cited))&&i.alt){const ap=[];for(let v=i.alt.verse;v<=(i.alt.v2||i.alt.verse);v++){const x=idx[i.alt.book+'|'+i.alt.chapter+'|'+v];if(x)ap.push(x);}const at=ap.join(' ');  if(at){const aw=new Set(words(at));const sa=q.filter(w=>aw.has(w)).length/q.length;
  if(sa>=0.75&&contig(i,at))return {...i,ref:i.alt.ref,book:i.alt.book,chapter:i.alt.chapter,v1:i.alt.verse,v2:i.alt.v2||i.alt.verse,q,cited:at,score:Math.round(sa*100)/100,status:'MATCHES',rebound_from:i.ref};}}
 if(!(score>=0.75&&contig(i,cited))&&cited&&inMargin(i,cited))return {...i,q,cited,score:1,status:'MATCHES (MARGIN)'};
 return {...i,q,cited,score:Math.round(score*100)/100,status:score>=0.75&&contig(i,cited)?'MATCHES':'PENDING'};});
if(SHORTENED_CHECK)items.forEach((i,k)=>{if(i.status!=='MATCHES'||!i.cited)return;const qw=fold(unGloss((Array.isArray(i.segs)&&i.segs.length?i.segs.join(' '):i.quote),i.cited)).split(' ').filter(Boolean).length;const cw=fold(noMargin(i.cited)).split(' ').filter(Boolean).length;if(qw<cw)items[k]={...i,status:'SHORTENED',shortened:{quoted:qw,verse:cw}};});
const pend=items.filter(i=>i.status==='PENDING');
const pat=i=>{const ord=i.q.filter(w=>w.length>3);const top=[...ord].sort((a,b)=>b.length-a.length).slice(0,2);const two=ord.filter(w=>top.includes(w)).slice(0,2);return '*'+(two.length?two:i.q.slice(0,2)).join('*')+'*';};
const conds=[...new Set(pend.flatMap(i=>(Array.isArray(i.list_books)&&i.list_books.length?i.list_books:[i.book]).map(b=>'and(book.eq."'+b+'",text.ilike.'+pat(i)+')')))].slice(0,60);
const BASE='https://bhffmkginddovmdcpnty.supabase.co/rest/v1/kjv_verses?select=book,chapter,verse,text';
const url=conds.length?BASE+'&limit=500&or='+encodeURIComponent('('+conds.join(',')+')'):BASE+'&id=eq.-1';
return [{json:{items,scanned:S.scanned,item_cap:S.item_cap,url_find:url,cited_rows:rows.length,hyphen_join:HYPHEN_JOIN,read_ok:rows.length>0||S.items.length===0}}];