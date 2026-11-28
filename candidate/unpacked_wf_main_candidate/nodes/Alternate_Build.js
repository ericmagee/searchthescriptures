if(false){$("QR Merge");$("Accept Final");$("Fetch Models");$("Init Seats");$("Panel Build");$("Reserve Build");$("Resolve Seats");}
const __LT=$('Shared Library').params.jsCode;const __L=JSON.parse(__LT.slice(__LT.indexOf('\n/*LIB*/')+8,__LT.lastIndexOf('\n/*MAP*/')));const __M=JSON.parse(__LT.slice(__LT.lastIndexOf('\n/*MAP*/')+8,__LT.lastIndexOf('\n/*END*/')))["Alternate Build"];if(!__M)throw new Error('pkgLIB: the Shared Library holds no entry for Alternate Build');
const __N=__M.n,__P=__M.p;
const __S=__P.map(e=>typeof e==='number'?__L[e]:typeof e[0]==='string'?e[0]:__L.slice(e[0],e[1]+1).join('\n')).join('\n');
if(__S.length!==__N)throw new Error('pkgLIB: rebuilt source is '+__S.length+' bytes, expected '+__N+' (Shared Library does not match this stub)');
const __e4h=s=>{s=String(s);let a=0x811c9dc5,b=0x01000193^0x9e3779b9;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a^=c;a=Math.imul(a,0x01000193)>>>0;b^=c;b=Math.imul(b,0x01000193)>>>0;b^=b>>>13;}return a.toString(16).padStart(8,'0')+b.toString(16).padStart(8,'0');};
const __R0=await new Function('$','$input','return (async()=>{\n'+__S+'\n})();')($,{first:()=>$('Alternate Needed?').first(),last:()=>$('Alternate Needed?').last(),all:()=>$('Alternate Needed?').all(),get item(){return $('Alternate Needed?').first();}});
let __E=[];try{if($('Get Early Alternate').isExecuted)__E=$('Get Early Alternate').all().map(i=>i.json).filter(e=>e&&typeof e.seat_for==='string');}catch(e){__E=[];}
const __C=(__R0||[]).filter(x=>x&&x.json&&x.json.alt&&!x.json.alt.skip&&x.json.alt.body);
const __EM=__C.map(x=>{const h=__e4h(JSON.stringify(x.json.alt.body));const r=__E.find(e=>e.seat_for===x.json.alt.removed_seat&&e.payload_sha===h&&e.reply&&!e.error&&Array.isArray(e.reply.choices)&&e.reply.choices.length);return {x,h,r};});
if(!__EM.some(m=>m.r))return __R0;
return (__R0||[]).map(x=>{const m=__EM.find(z=>z.x===x&&z.r);return m?{json:{...x.json,early_all:true,__early_reply:m.r.reply}}:x;});
