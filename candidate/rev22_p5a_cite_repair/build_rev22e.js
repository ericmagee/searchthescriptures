'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');
const libcore = require(path.resolve(__dirname, '..', '..', 'tools', 'libcore.js'));

const ROOT = path.resolve(__dirname, '..', '..');
const OUT_DIR = __dirname;
const REPLAY_DIR = path.join(OUT_DIR, 'replay_data');
fs.mkdirSync(REPLAY_DIR, { recursive: true });

const BASE_MAIN_REL = 'live_snapshots/wf_main_rev22_bsb_readback.json';
const BASE_CHILD_REL = 'live_snapshots/wf_child_rev19_readback.json';
const RUN_44407_DIR = path.join(ROOT, 'scratch', 'run_44407');

function sha256hex(v) {
  return crypto.createHash('sha256').update(v).digest('hex');
}
function pyJsonDumps(val) {
  if (val === null) return 'null';
  const t = typeof val;
  if (t === 'boolean' || t === 'number' || t === 'string') return JSON.stringify(val);
  if (Array.isArray(val)) return '[' + val.map(pyJsonDumps).join(', ') + ']';
  const keys = Object.keys(val).sort();
  return '{' + keys.map(k => JSON.stringify(k) + ': ' + pyJsonDumps(val[k])).join(', ') + '}';
}
function canonMd5(wfObj) {
  const wf = wfObj.workflow || wfObj;
  const nodes = (wf.nodes || []).map(n => [
    n.name,
    n.type !== undefined ? n.type : null,
    (n.parameters && n.parameters.jsCode !== undefined) ? n.parameters.jsCode : '',
  ]);
  nodes.sort((a, b) => {
    for (let i = 0; i < 3; i++) {
      if (a[i] < b[i]) return -1;
      if (a[i] > b[i]) return 1;
    }
    return 0;
  });
  const payload = pyJsonDumps({ connections: wf.connections || {}, nodes });
  return {
    md5: crypto.createHash('md5').update(payload, 'utf8').digest('hex'),
    bytes: Buffer.byteLength(payload, 'utf8'),
  };
}
function detUuid(seed) {
  const h = crypto.createHash('sha256').update(seed, 'utf8').digest('hex');
  return h.slice(0, 8) + '-' + h.slice(8, 12) + '-4' + h.slice(13, 16) + '-a' + h.slice(17, 20) + '-' + h.slice(20, 32);
}

const baseMainRaw = fs.readFileSync(path.join(ROOT, BASE_MAIN_REL), 'utf8');
const baseMain = JSON.parse(baseMainRaw);
const baseMainCanon = canonMd5(baseMain);
const baseChild = JSON.parse(fs.readFileSync(path.join(ROOT, BASE_CHILD_REL), 'utf8'));
const baseChildCanon = canonMd5(baseChild);

const baseLibCode = baseMain.nodes.find(n => n.name === 'Shared Library').parameters.jsCode;
const baseLibSha16 = libcore.libSha16(libcore.splitLib(baseLibCode).lines);

// Exact REFP stub copied verbatim from Citation Scan line 2 (uses existing Shared Library REFP entry)
const REFP_STUB =
  "const REFP=(T=>{const __K=\"REFP\",a=T.indexOf('\\n/*LIB*/')+8,b=T.lastIndexOf('\\n/*MAP*/'),c=T.lastIndexOf('\\n/*END*/'),mi=T.indexOf('\\n/*MIDX*/\\n',c),li=T.indexOf('\\n/*LIDX*/',c),le=T.indexOf('\\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\\n'+__K+'\\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\\n',q),t=T.indexOf('\\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('pkgREFP: the Shared Library holds no REFP entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\\n')).join('\\n');if(S.length!==M.n)throw new Error('pkgREFP: rebuilt REFP is '+S.length+', expected '+M.n);return new Function(S+'\\nreturn REFP;')();})($('Shared Library').params.jsCode);";

function makeCiteScanCode(n) {
  const oppNodes = n === 2 ? "['C1B Extract']" : n === 3 ? "['C1B Extract','C2B Extract']" : "['C1B Extract','C2B Extract','C3B Extract']";
  return [
    "// Revision 22E (P5a): Per-round citation scan for D" + n + " (Oracle defender only, fail-open)",
    "const BASE='https://bhffmkginddovmdcpnty.supabase.co/rest/v1/kjv_verses?select=book,chapter,verse,text';",
    "const EMPTY_URL=BASE+'&id=eq.-1';",
    "const isOracle=(($('Init Seats').first().json.defender||{}).profile==='oracle');",
    "const X=$('D" + n + " Extract').first().json||{};",
    "const raw=String(X.raw||'');",
    "if(!isOracle||!raw||/\\[TRUNCATED:/i.test(raw))return [{json:{round:'D" + n + "',skip:true,why:!isOracle?'non-oracle':(!raw?'empty':'truncated'),items:[],url_cited:EMPTY_URL}}];",
    REFP_STUB,
    "const BOOKS='Genesis|Exodus|Leviticus|Numbers|Deuteronomy|Joshua|Judges|Ruth|1 Samuel|2 Samuel|1 Kings|2 Kings|1 Chronicles|2 Chronicles|Ezra|Nehemiah|Esther|Job|Psalms|Proverbs|Ecclesiastes|Song of Solomon|Isaiah|Jeremiah|Lamentations|Ezekiel|Daniel|Hosea|Joel|Amos|Obadiah|Jonah|Micah|Nahum|Habakkuk|Zephaniah|Haggai|Zechariah|Malachi|Matthew|Mark|Luke|John|Acts|Romans|1 Corinthians|2 Corinthians|Galatians|Ephesians|Philippians|Colossians|1 Thessalonians|2 Thessalonians|1 Timothy|2 Timothy|Titus|Philemon|Hebrews|James|1 Peter|2 Peter|1 John|2 John|3 John|Jude|Revelation|1 Esdras|2 Esdras|Tobit|Judith|Rest of Esther|Wisdom|Sirach (Ecclesiasticus)|Baruch|Letter of Jeremiah|Prayer of Azariah and the Song of the Three Jews|Susanna|Bel and the Dragon|Prayer of Manassah|1 Maccabees|2 Maccabees'.split('|');",
    "const key=s=>String(s).toLowerCase().replace(/[^a-z0-9]/g,'');",
    "const BK={};BOOKS.forEach(b=>{BK[key(b)]=b;});",
    "Object.assign(BK,{psalm:'Psalms',songofsongs:'Song of Solomon',canticles:'Song of Solomon',sirach:'Sirach (Ecclesiasticus)',ecclesiasticus:'Sirach (Ecclesiasticus)',wisdomofsolomon:'Wisdom',revelations:'Revelation',gen:'Genesis',exod:'Exodus',exo:'Exodus',ex:'Exodus',lev:'Leviticus',num:'Numbers',deut:'Deuteronomy',dt:'Deuteronomy',josh:'Joshua',judg:'Judges',jdg:'Judges','1sam':'1 Samuel','2sam':'2 Samuel','1kgs':'1 Kings','2kgs':'2 Kings','1chr':'1 Chronicles','2chr':'2 Chronicles',neh:'Nehemiah',esth:'Esther',ps:'Psalms',psa:'Psalms',prov:'Proverbs',eccl:'Ecclesiastes',eccles:'Ecclesiastes',isa:'Isaiah',jer:'Jeremiah',lam:'Lamentations',ezek:'Ezekiel',dan:'Daniel',hos:'Hosea',obad:'Obadiah',mic:'Micah',nah:'Nahum',hab:'Habakkuk',zeph:'Zephaniah',hag:'Haggai',zech:'Zechariah',mal:'Malachi',matt:'Matthew',mt:'Matthew',mk:'Mark',lk:'Luke',jn:'John',rom:'Romans','1cor':'1 Corinthians','2cor':'2 Corinthians',gal:'Galatians',eph:'Ephesians',phil:'Philippians',col:'Colossians','1thess':'1 Thessalonians','2thess':'2 Thessalonians','1tim':'1 Timothy','2tim':'2 Timothy',tit:'Titus',phlm:'Philemon',philem:'Philemon',heb:'Hebrews',jas:'James','1pet':'1 Peter','2pet':'2 Peter','1jn':'1 John','2jn':'2 John','3jn':'3 John',rev:'Revelation'});",
    "const BREF=/((?<![A-Za-z0-9])(?:[1-3]\\s)?[A-Z][A-Za-z]+(?:\\s(?:of\\s)?[A-Z][A-Za-z]+)?)(?:\\.?\\s(\\d{1,3}):(\\d{1,3})|['\\u2019]s\\b)/g;",
    "const QMASK=new Map();",
    "const clauseAt=(t,pos)=>{t=String(t);let mk=QMASK.get(t);if(mk===undefined){mk=t.replace(/[\\u201c\"][^\\u201d\"\\n]{0,400}[\\u201d\"]/g,s=>' '.repeat(s.length));QMASK.set(t,mk);}let s=0;const rx=/[.!?][\"\\u201d\\u2019')\\]*_]*\\s+(?=[A-Z\\[*_\"\\u201c(#>-])|;|\\n/g;let x;while((x=rx.exec(mk))!==null&&x.index<pos)s=x.index+x[0].length;return s;};",
    "const lastBook=(t,pos)=>{let b=null;for(const x of String(t).slice(clauseAt(t,pos),pos).matchAll(BREF)){const k=BK[key(x[1])]||BK[key(String(x[1]).split(/\\s/).pop())];if(k)b=k;}return b;};",
    "const re=/((?<![A-Za-z0-9])(?:[1-3]\\s)?[A-Z][a-z]+(?:\\s(?:of\\s)?[A-Z][a-z]+)?)\\.?\\s(\\d{1,3}):(\\d{1,3})((?:\\s?[\\u2013\\u2014-]\\s?\\d{1,3}(?!\\d|:\\d)|\\s?,\\s?\\d{1,3}:\\d{1,3}|\\s?,\\s?\\d{1,3}(?![\\d:]))*)[^\\u201c\\u201d\"\\n]{0,30}(?:\\n>?\\s*)?[\\u201c\"]([^\\u201d\"]{12,400})[\\u201d\"]/g;",
    "const rq=/[\\u201c\"]([^\\u201d\"]{12,400})[\\u201d\"][ \\t]*\\**[ \\t]*(?:\\(\\s*|[\\u2013\\u2014-][ \\t]*\\**[ \\t]*)((?<![A-Za-z0-9])(?:[1-3]\\s)?[A-Z][a-z]+(?:\\s(?:of\\s)?[A-Z][a-z]+)?)\\.?\\s(\\d{1,3}):(\\d{1,3})((?:\\s?[\\u2013\\u2014-]\\s?\\d{1,3}(?!\\d|:\\d)|\\s?,\\s?\\d{1,3}:\\d{1,3}|\\s?,\\s?\\d{1,3}(?![\\d:]))*)/g;",
    "const rqP=/[\\u201c\"]([^\\u201d\"]{12,400})[\\u201d\"](?:[^\\u201c\\u201d\"\\n()]{1,30})\\(\\s*((?<![A-Za-z0-9])(?:[1-3]\\s)?[A-Z][a-z]+(?:\\s(?:of\\s)?[A-Z][a-z]+)?)\\.?\\s(\\d{1,3}):(\\d{1,3})((?:\\s?[\\u2013\\u2014-]\\s?\\d{1,3}(?!\\d|:\\d)|\\s?,\\s?\\d{1,3}:\\d{1,3}|\\s?,\\s?\\d{1,3}(?![\\d:]))*)\\s*\\)/g;",
    "const rqL=/(?<=(?:^|\\n)[ \\t>*\\u2022-]*)[\\u201c\"]([^\\u201d\"]{12,400})[\\u201d\"][ \\t]*\\**[ \\t]*\\[L[1-4]\\][ \\t]*\\**[ \\t]*((?<![A-Za-z0-9])(?:[1-3]\\s)?[A-Z][a-z]+(?:\\s(?:of\\s)?[A-Z][a-z]+)?)\\.?\\s(\\d{1,3}):(\\d{1,3})((?:\\s?[\\u2013\\u2014-]\\s?\\d{1,3}(?!\\d|:\\d)|\\s?,\\s?\\d{1,3}:\\d{1,3}|\\s?,\\s?\\d{1,3}(?![\\d:]))*)/g;",
    "const rqB=/[\\u201c\"]([^\\u201d\"]{12,400})[\\u201d\"][ \\t]*\\**[ \\t]*\\(\\s*()(\\d{1,3}):(\\d{1,3})((?:\\s?[\\u2013\\u2014-]\\s?\\d{1,3}(?!\\d|:\\d)|\\s?,\\s?\\d{1,3}:\\d{1,3}|\\s?,\\s?\\d{1,3}(?![\\d:]))*)\\s*\\)/g;",
    "const rqBP=/[\\u201c\"]([^\\u201d\"]{12,400})[\\u201d\"](?:[^\\u201c\\u201d\"\\n()]{1,30})\\(\\s*()(\\d{1,3}):(\\d{1,3})((?:\\s?[\\u2013\\u2014-]\\s?\\d{1,3}(?!\\d|:\\d)|\\s?,\\s?\\d{1,3}:\\d{1,3}|\\s?,\\s?\\d{1,3}(?![\\d:]))*)\\s*\\)/g;",
    "const t=raw.replace(/\\\\([\"'\\\\])/g,'$1');",
    "const oppTexts=[];for(const nm of " + oppNodes + "){try{const nd=$(nm);if(nd&&nd.isExecuted){const r=String(nd.first().json.raw||'').replace(/\\\\([\"'\\\\])/g,'$1');if(r)oppTexts.push(r);}}catch(e){}}",
    "const QN=s=>String(s).replace(/\\*+/g,'').replace(/[\\u201c\\u201d]/g,'\"').replace(/[\\u2018\\u2019]/g,\"'\").replace(/(?:\\u2026|\\.\\.\\.)(?!:)/g,' ').replace(/\\s+/g,' ').trim().toLowerCase();",
    "const QF=s=>QN(s).replace(/[\"']/g,'').replace(/\\s+/g,' ').trim();",
    "const QW=s=>QF(s).split(/[^a-z0-9]+/).filter(Boolean);",
    "const OPP_PROSE=oppTexts.map(x=>QN(x.replace(/[\\u201c\"][^\\u201d\"\\n]{1,400}[\\u201d\"]/g,' | ')));",
    "const OPP_FULL=oppTexts.map(QF);",
    "const OPP_SENT=oppTexts.map(x=>QF(x).split(/[.!?](?:\\s|$)|\\n/).map(QW).filter(w=>w.length));",
    "const OPP=q=>{const s=QN(q).replace(/^[\\s.,;:!?'\"\\-]+|[\\s.,;:!?'\"\\-]+$/g,'');return s.length>=12&&OPP_PROSE.some(p=>p.includes(s));};",
    "const OPPW=q=>{const ps=String(q).split(/(?:\\u2026|\\.\\.\\.)(?!:)/).map(p=>QF(p).replace(/^[\\s.,;:!?]+|[\\s.,;:!?]+$/g,'')).filter(Boolean);if(ps.join(' ').length<12)return false;return OPP_FULL.some(f=>{let at=0;for(const p of ps){const k=f.indexOf(p,at);if(k<0)return false;at=k+p.length;}return true;});};",
    "const OPPS=q=>{const wq=QW(String(q).replace(/(?:\\u2026|\\.\\.\\.)(?!:)/g,' '));if(wq.length<6)return false;return OPP_SENT.some(ss=>ss.some(w=>{for(let st=0;st<w.length;st++){if(w[st]!==wq[0])continue;let k=1,e=st;for(let i=st+1;i<w.length&&k<wq.length;i++)if(w[i]===wq[k]){k++;e=i;}if(k===wq.length&&e-st+1<=2*wq.length)return true;}return false;}));};",
    "const CITE_FORM=g=>{const h=String(g).replace(/\\[(?:KJV|L[1-4])\\]|\\(KJV\\)|\\bKJV\\b/g,'').replace(/\\([^()\\n]{1,20}\\)/,'');return /^[\\s*_\\])>:,\\u2013\\u2014-]*(?:['\\u2019]s)?[\\s*_\\(]*$/.test(h)||/^[\\s*_\\])]*:\\s*(?:\\S+\\s+){1,5}[\\s*_\\(]*$/.test(h)||/^[\\s*_\\])]*(?:(?:is|was)\\s+)?(?:quoted|cited|puts|says|saith|reads|records|writes|declares)\\b[\\s,:]*[*_\\(]*$/.test(h);};",
    "const NOT_CITE=/(?:attribut|misattribut|misquot|you (?:quote|cite|wrote|assign|give))/i;",
    "const SEGS=s=>String(s).split(/(?:\\u2026|\\.\\.\\.)(?!:)/).map(x=>x.replace(/\\*+/g,'').trim()).filter(Boolean);",
    "const scanParts=(c,v,tail)=>{const ps=REFP.parse('Genesis '+c+':'+v+String(tail||'')).map(r=>({chapter:r.c,v1:r.v1,v2:r.v2}));return ps.length?ps:[{chapter:+c,v1:+v,v2:+v}];};",
    "const RF=new RegExp('^'+re.source.slice(0,re.source.indexOf('[^\\\\u201c\\\\u201d\"\\\\n]{0,30}')));",
    "const items=[];const seen=new Set();const spans=new Set();const claimed=new Set();let m;",
    "for(const R of [rq,rqL,rqB]){R.lastIndex=0;while((m=R.exec(t))!==null){if(m[2]?BK[key(m[2])]:lastBook(t,m.index))claimed.add(m.index);}}",
    "re.lastIndex=0;",
    "while((m=re.exec(t))!==null){const book=BK[key(m[1])];if(!book)continue;{const rc=RF.exec(m[0]);if(rc&&/^[ \\t]*\\)/.test(m[0].slice(rc[0].length)))continue;}const om0=m.index+m[0].length-m[5].length-2;const rf=RF.exec(m[0]);const gap=rf?t.slice(m.index+rf[0].length,om0):'';if(claimed.has(om0)&&/\\n|[.!?][\"\\u201d*_\\)]*\\s/.test(gap))continue;const cf=CITE_FORM(gap)&&!/\\d/.test(m[5])&&!NOT_CITE.test(t.slice(Math.max(t.lastIndexOf('\\n',m.index)+1,m.index-80),m.index))&&!OPP(m[5]);spans.add(om0);const ol=t.lastIndexOf('\\n',om0)+1;const pv=om0>0?t[om0-1]:'\\n';if((t[om0]==='\"'&&(t.slice(ol,om0).match(/\"/g)||[]).length%2===1&&!/[\\s(\\[*_\\u2014\\u2013-]/.test(pv))||/^[\\r\\n]/.test(m[5]))continue;const ls=t.lastIndexOf('\\n',m.index)+1;if(/^[ \\t>]*(?:[-*\\u2022]|\\d+[.)])?[ \\t]*\\**[ \\t]*\\[L2\\]/.test(t.slice(ls,m.index)))continue;const PS=scanParts(m[2],m[3],m[4]);const v1=PS[0].v1,v2=PS[0].v2;const quote=m[5].replace(/(?:\\u2026|\\.\\.\\.)(?!:)/g,' ').replace(/\\*+/g,'').trim();const segs=SEGS(m[5]);const ref=book+' '+m[2]+':'+m[3]+(m[4]||'').replace(/\\s/g,'');const k2=ref+'|'+quote.toLowerCase();if(seen.has(k2))continue;seen.add(k2);items.push({ref,book,chapter:+m[2],v1,v2,...(PS.length>1?{parts:PS}:{}),quote,segs,cite_form:cf,opp_words:OPPW(m[5]),opp_short:OPPS(m[5])});}",
    "for(const R of [rq,rqL,rqP,rqB,rqBP]){R.lastIndex=0;while((m=R.exec(t))!==null){if(spans.has(m.index))continue;const book=m[2]?BK[key(m[2])]:lastBook(t,m.index);if(!book)continue;const ls=t.lastIndexOf('\\n',m.index)+1;if(/^[ \\t>]*(?:[-*\\u2022]|\\d+[.)])?[ \\t]*\\**[ \\t]*\\[L2\\]/.test(t.slice(ls,m.index)))continue;const PS=scanParts(m[3],m[4],m[5]);const v1=PS[0].v1,v2=PS[0].v2;const quote=m[1].replace(/(?:\\u2026|\\.\\.\\.)(?!:)/g,' ').replace(/\\*+/g,'').trim();const segs=SEGS(m[1]);const ref=book+' '+m[3]+':'+m[4]+(m[5]||'').replace(/\\s/g,'');const k2=ref+'|'+quote.toLowerCase();if(seen.has(k2))continue;seen.add(k2);const neg=(R===rqP||R===rqBP)&&/\\b(?:not|never|nor|no)\\b/i.test(m[0].slice(m[1].length+2,m[0].indexOf('(',m[1].length+2)));items.push({ref,book,chapter:+m[3],v1,v2,...(PS.length>1?{parts:PS}:{}),quote,segs,order:'quote-first',cite_form:!/\\d/.test(m[1])&&!OPP(m[1])&&!neg,opp_words:OPPW(m[1]),opp_short:OPPS(m[1])});}}",
    "const VG={};const vadd=(b,c,a,z)=>{if(!b||!(c>0)||!(a>0))return;const k=b+'|'+c;(VG[k]=VG[k]||new Set());for(let v=a;v<=Math.min(z||a,a+25);v++)VG[k].add(v);};",
    "const items3=items.slice(0,250);items3.forEach(i=>(i.parts||[{chapter:i.chapter,v1:i.v1,v2:i.v2}]).forEach(p=>vadd(p.book||i.book,p.chapter,p.v1,p.v2)));",
    "const conds=[];const readK=new Set();let ulen=BASE.length+'&limit=1000&or='.length+6;",
    "for(const [k,s] of Object.entries(VG)){const [b,c]=k.split('|');const cnd='and(book.eq.\"'+b+'\",chapter.eq.'+c+',verse.in.('+[...s].sort((x,y)=>x-y).join(',')+'))';const add=encodeURIComponent(cnd+',').length;if(ulen+add>7000)continue;ulen+=add;conds.push(cnd);readK.add(k);}",
    "const url_cited=conds.length?BASE+'&limit=1000&or='+encodeURIComponent('('+conds.join(',')+')'):EMPTY_URL;",
    "return [{json:{round:'D" + n + "',skip:false,scanned:items.length,items:items3.map(i=>(i.parts||[{chapter:i.chapter}]).every(p=>readK.has((p.book||i.book)+'|'+p.chapter))?i:{...i,unread:true}),url_cited}}];",
  ].join('\n');
}

function makeCiteCompareCode(n) {
  return [
    "// Revision 22E (P5a): Per-round citation wording compare for D" + n + " (high-overlap WORDING DIFFERS only, fail-open)",
    "const S=$('D" + n + " Cite Scan').first().json||{};",
    "if(S.skip||!Array.isArray(S.items)||!S.items.length)return [{json:{round:'D" + n + "',skip:true,flagged:[],note:'',read_ok:true}}];",
    "const idx={};",
    "for(const nm of ['D" + n + " Verse Sheet','D" + n + " Cited Verses']){try{const nd=$(nm);if(nd&&nd.isExecuted){for(const it of nd.all()){const r=it&&it.json;if(r&&r.book&&r.chapter!=null&&r.verse!=null&&typeof r.text==='string')idx[r.book+'|'+r.chapter+'|'+r.verse]=r.text;}}}catch(e){}}",
    "if(!Object.keys(idx).length)return [{json:{round:'D" + n + "',skip:false,flagged:[],note:'',read_ok:false,why:'no KJV rows loaded (fail-open)'}}];",
    "const PARTS=i=>Array.isArray(i.parts)&&i.parts.length?i.parts:[{chapter:i.chapter,v1:i.v1,v2:i.v2}];",
    "const words=s=>[...new Set(String(s==null?'':s).toLowerCase().replace(/[^a-z ]/g,' ').split(/\\s+/).filter(w=>w.length>2))];",
    "const fold=s=>String(s==null?'':s).toLowerCase().replace(/[^a-z ]/g,' ').replace(/\\s+/g,' ').trim();",
    "const noMargin=s=>String(s||'').replace(/\\[[^\\]]*:[^\\]]*\\]/g,' ');",
    "const unGloss=(s,cited)=>{const cv=' '+fold(noMargin(cited))+' ';return String(s||'').replace(/\\[([^\\]]*)\\]|\\(([^)]*)\\)/g,(all,a,b)=>{const inner=fold(a!==undefined?a:b);return inner&&cv.includes(' '+inner+' ')?' '+inner+' ':' ';});};",
    "const contig=(i,cited)=>{if(!cited)return false;const cv=' '+fold(noMargin(cited))+' ';const segs=(Array.isArray(i.segs)&&i.segs.length?i.segs:[i.quote]).map(x=>fold(unGloss(x,cited))).filter(Boolean);if(!segs.length)return false;let at=0;for(const g of segs){const k=cv.indexOf(' '+g+' ',at);if(k<0)return false;at=k+g.length+1;}return true;};",
    "const margins=s=>[...String(s||'').matchAll(/\\[([^\\]:]*):([^\\]]*)\\]/g)].map(m=>({key:m[1],alt:m[2]}));",
    "const inMargin=(i,cited)=>{const ms=margins(cited);if(!ms.length)return false;const segs=(Array.isArray(i.segs)&&i.segs.length?i.segs:[i.quote]).map(x=>fold(x)).filter(Boolean);if(!segs.length)return false;const hit=txt=>{const cv=' '+fold(txt)+' ';let at=0;for(const g of segs){const k=cv.indexOf(' '+g+' ',at);if(k<0)return false;at=k+g.length+1;}return true;};const base=noMargin(cited);return ms.some(m=>{if(hit(m.key+' '+m.alt))return true;const alt=String(m.alt).replace(/^\\s*(?:or|Heb|Gr|Chald|that is)\\b[.,:]*\\s*/i,'');if(hit(m.alt)||hit(alt))return true;const kf=fold(m.key);if(!kf)return false;const bv=' '+fold(base)+' ';return bv.includes(' '+kf+' ')&&hit(bv.replace(' '+kf+' ',' '+fold(alt)+' '));});};",
    "const flagged=[];const seen=new Set();",
    "for(const i of S.items){",
    " if(i.unread||i.cite_form===false||i.opp_words||i.opp_short)continue;",
    " const parts=[];for(const pt of PARTS(i))for(let v=pt.v1;v<=pt.v2;v++){const t=idx[(pt.book||i.book)+'|'+pt.chapter+'|'+v];if(t)parts.push(t);}",
    " const cited=parts.join(' ');if(!cited)continue;",
    " const q=words(unGloss(i.quote,cited));if(q.length<3)continue;",
    " const tw=new Set(words(cited));const score=q.filter(w=>tw.has(w)).length/q.length;",
    " if(score<0.75)continue;",
    " if(contig(i,cited)||inMargin(i,cited))continue;",
    " const k=i.ref+'|'+String(i.quote||'').toLowerCase();if(seen.has(k))continue;seen.add(k);",
    " flagged.push({ref:i.ref,quote:i.quote,cited,score:Math.round(score*100)/100});",
    " if(flagged.length>=10)break;",
    "}",
    "const note=flagged.length?('VERSE WORDING CHECK -- computed by the system from the KJV table (kjv_verses), not by a model. Each quotation below differs from the exact KJV wording of the verse it cites; a misquoted verse is not counted.\\nWrite your whole round again, the same case in the same words, replacing each misquoted phrase below with the exact KJV words from the verse text given under it. Return the whole round; this is the only request of its kind.\\n'+flagged.map((f,idx)=>(idx+1)+'. '+f.ref+': you wrote \"'+f.quote+'\"\\n   KJV ('+f.ref+'): \"'+f.cited+'\"').join('\\n')):'';",
    "return [{json:{round:'D" + n + "',skip:false,scanned:S.items.length,cited_rows:Object.keys(idx).length,read_ok:true,flagged,note}}];",
  ].join('\n');
}

function makeCitedVersesNode(n, pos) {
  return {
    id: detUuid('rev22e:D' + n + ' Cited Verses'),
    name: 'D' + n + ' Cited Verses',
    type: 'n8n-nodes-base.httpRequest',
    typeVersion: 4.3,
    alwaysOutputData: true,
    retryOnFail: true,
    maxTries: 3,
    waitBetweenTries: 3000,
    onError: 'continueRegularOutput',
    position: pos,
    parameters: {
      url: "={{ $('D" + n + " Cite Scan').first().json.url_cited }}",
      authentication: 'genericCredentialType',
      genericAuthType: 'httpHeaderAuth',
      options: {},
    },
    credentials: {
      httpHeaderAuth: {
        id: 'uCS43YOAcWVctNfM',
        name: 'Supabase Anon Key',
      },
    },
  };
}

function makeCodeNode(name, pos, jsCode) {
  return {
    id: detUuid('rev22e:' + name),
    name,
    type: 'n8n-nodes-base.code',
    typeVersion: 2,
    position: pos,
    parameters: { jsCode },
  };
}

function applyOp(src, target, replacement, label) {
  const i = src.indexOf(target);
  if (i < 0) throw new Error('Anchor not found: ' + label);
  if (src.indexOf(target, i + 1) >= 0) throw new Error('Duplicate anchor: ' + label);
  return src.slice(0, i) + replacement + src.slice(i + target.length);
}

const candMain = JSON.parse(baseMainRaw);
const addedNodeNames = [];
const modifiedNodeNames = ['D2B Build', 'D3B Build', 'D4B Build', 'Build Save Body'];
const beforeCode = {};
const afterCode = {};
const priorConnections = {};
const diffEntries = [];

for (const n of [2, 3, 4]) {
  const bNode = candMain.nodes.find(x => x.name === 'D' + n + 'B Build');
  const eNode = candMain.nodes.find(x => x.name === 'D' + n + ' Extract');
  beforeCode[bNode.name] = bNode.parameters.jsCode;
  priorConnections[eNode.name] = JSON.parse(JSON.stringify(candMain.connections[eNode.name]));

  const basePos = [bNode.position[0] - 320, bNode.position[1] - 120];
  const scanCode = makeCiteScanCode(n);
  const cmpCode = makeCiteCompareCode(n);
  new vm.Script('(async function(){\n' + scanCode + '\n})');
  new vm.Script('(async function(){\n' + cmpCode + '\n})');

  const scanNode = makeCodeNode('D' + n + ' Cite Scan', [basePos[0], basePos[1]], scanCode);
  const httpNode = makeCitedVersesNode(n, [basePos[0] + 110, basePos[1]]);
  const cmpNode = makeCodeNode('D' + n + ' Cite Compare', [basePos[0] + 220, basePos[1]], cmpCode);

  candMain.nodes.push(scanNode, httpNode, cmpNode);
  addedNodeNames.push(scanNode.name, httpNode.name, cmpNode.name);

  // Rewire D<n> Extract [0] -> D<n> Cite Scan -> D<n> Cited Verses -> D<n> Cite Compare -> D<n>B Build
  candMain.connections[eNode.name].main[0] = [{ node: scanNode.name, type: 'main', index: 0 }];
  candMain.connections[scanNode.name] = { main: [[{ node: httpNode.name, type: 'main', index: 0 }]] };
  candMain.connections[httpNode.name] = { main: [[{ node: cmpNode.name, type: 'main', index: 0 }]] };
  candMain.connections[cmpNode.name] = { main: [[{ node: bNode.name, type: 'main', index: 0 }]] };

  // Patch D<n>B Build (including WALL-13771 Part B pass-record cite_check summary)
  let code = bNode.parameters.jsCode;
  const passT = "let __lc=null;const pass=(why,c)=>[{json:{run_token:X.run_token,round:'D" + n + "B',resend:false,why,bar_check:c||null,lay_check:__lc}}];";
  const passR = "let __lc=null,__cc5a=null;try{const __x=$('D" + n + " Cite Compare');if(__x&&__x.isExecuted)__cc5a=__x.first().json;}catch(e){__cc5a=null;}const __cn=__cc5a&&Array.isArray(__cc5a.flagged)?__cc5a.flagged.length:0;const __cc5s=__cc5a?{scanned:Number(__cc5a.scanned||0),read_ok:__cc5a.read_ok!==false,flagged:__cn,skip:!!__cc5a.skip}:null;const pass=(why,c)=>[{json:{run_token:X.run_token,round:'D" + n + "B',resend:false,why,bar_check:c||null,lay_check:__lc,cite_check:__cc5s}}];";
  code = applyOp(code, passT, passR, 'D' + n + 'B-pass');
  diffEntries.push({ node: 'D' + n + 'B Build', id: 'R22E-D' + n + 'B-PASS', target: passT, replacement: passR });

  if (n === 2) {
    const t1 = "if(!c.applies)return pass('no round text',c);if(c.pass&&!__ln)return pass(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested',c);";
    const r1 = "if(!c.applies)return pass('no round text',c);if(c.pass&&!__ln&&!__cn)return pass(c.rebutted.length?'every harvested sentence rebuts the other side (NOT A REQUIREMENT verified)':'no barred move harvested',c);";
    code = applyOp(code, t1, r1, 'D2B-gate');
    diffEntries.push({ node: 'D2B Build', id: 'R22E-D2B-GATE', target: t1, replacement: r1 });

    const t2 = "const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c)].filter(Boolean).join('\\n\\n');";
    const r2 = "const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),__cn?__cc5a.note:''].filter(Boolean).join('\\n\\n');";
    code = applyOp(code, t2, r2, 'D2B-note');
    diffEntries.push({ node: 'D2B Build', id: 'R22E-D2B-NOTE', target: t2, replacement: r2 });

    const t3 = "why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s)',note,bar_check:c,lay_check:__lc,";
    const r3 = "why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__cn+' misquoted verse(s)',note,bar_check:c,lay_check:__lc,cite_check:__cc5a,";
    code = applyOp(code, t3, r3, 'D2B-out');
    diffEntries.push({ node: 'D2B Build', id: 'R22E-D2B-OUT', target: t3, replacement: r3 });
  } else if (n === 3) {
    const t1 = "if(c.pass&&!__ln&&(!__pn||!__plyResend))return pass(";
    const r1 = "if(c.pass&&!__ln&&!__cn&&(!__pn||!__plyResend))return pass(";
    code = applyOp(code, t1, r1, 'D3B-gate');
    diffEntries.push({ node: 'D3B Build', id: 'R22E-D3B-GATE', target: t1, replacement: r1 });

    const t2 = "const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),(__pn&&__plyResend)?PLY.note(__ply.items):''].filter(Boolean).join('\\n\\n');";
    const r2 = "const note=[__ln?LAY.note(__lc,!c.pass):'',c.pass?'':BAR.note(c),(__pn&&__plyResend)?PLY.note(__ply.items):'',__cn?__cc5a.note:''].filter(Boolean).join('\\n\\n');";
    code = applyOp(code, t2, r2, 'D3B-note');
    diffEntries.push({ node: 'D3B Build', id: 'R22E-D3B-NOTE', target: t2, replacement: r2 });

    const t3 = "why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__pn+' pressed verse(s) short of their layers',press_layers:__ply,note,bar_check:c,lay_check:__lc,";
    const r3 = "why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__pn+' pressed verse(s) short of their layers; '+__cn+' misquoted verse(s)',press_layers:__ply,note,bar_check:c,lay_check:__lc,cite_check:__cc5a,";
    code = applyOp(code, t3, r3, 'D3B-out');
    diffEntries.push({ node: 'D3B Build', id: 'R22E-D3B-OUT', target: t3, replacement: r3 });
  } else if (n === 4) {
    const t1 = "if(c.pass&&!__ln&&!__un.length&&(!__pn||!__plyResend))return pass(";
    const r1 = "if(c.pass&&!__ln&&!__un.length&&!__cn&&(!__pn||!__plyResend))return pass(";
    code = applyOp(code, t1, r1, 'D4B-gate');
    diffEntries.push({ node: 'D4B Build', id: 'R22E-D4B-GATE', target: t1, replacement: r1 });

    const t2 = "(__pn&&__plyResend)?PLY.note(__ply.items):''].filter(Boolean).join('\\n\\n');";
    const r2 = "(__pn&&__plyResend)?PLY.note(__ply.items):'',__cn?__cc5a.note:''].filter(Boolean).join('\\n\\n');";
    code = applyOp(code, t2, r2, 'D4B-note');
    diffEntries.push({ node: 'D4B Build', id: 'R22E-D4B-NOTE', target: t2, replacement: r2 });

    const t3 = "why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__un.length+' pressed verse(s) with no ANSWER line; '+__pn+' pressed verse(s) short of their layers',press_open:__un,press_layers:__ply,note,bar_check:c,lay_check:__lc,";
    const r3 = "why:c.hits.length+' barred sentence(s); '+__ln+' layer point(s); '+__un.length+' pressed verse(s) with no ANSWER line; '+__pn+' pressed verse(s) short of their layers; '+__cn+' misquoted verse(s)',press_open:__un,press_layers:__ply,note,bar_check:c,lay_check:__lc,cite_check:__cc5a,";
    code = applyOp(code, t3, r3, 'D4B-out');
    diffEntries.push({ node: 'D4B Build', id: 'R22E-D4B-OUT', target: t3, replacement: r3 });
  }

  new vm.Script('(async function(){\n' + code + '\n})');
  bNode.parameters.jsCode = code;
  afterCode[bNode.name] = code;
}

// Patch Build Save Body to emit explicit record-only P5a telemetry in review_notes (WALL-13771 Part B)
{
  const bsbNode = candMain.nodes.find(x => x.name === 'Build Save Body');
  beforeCode['Build Save Body'] = bsbNode.parameters.jsCode;
  const bsbT = "const RN=FF.length?FF.join(' '):null;";
  const bsbLine = "try{const __P5=[];for(const nm of ['D2B Build','D3B Build','D4B Build']){try{const nd=$(nm);if(nd&&nd.isExecuted){const j=nd.first().json||{};const ck=j.cite_check;if(ck){const fc=Array.isArray(ck.flagged)?ck.flagged.length:Number(ck.flagged||0);__P5.push(nm.slice(0,2)+': '+(ck.skip?'skip':'scanned='+(ck.scanned||0)+' read_ok='+(ck.read_ok!==false)+' flagged='+fc)+(j.resend&&fc>0?' (repaired)':' (pass)'));}}}catch(e){}}if(__P5.length)FF.push('[AUDIT: P5a CITE REPAIR (record-only) -- '+__P5.join('; ')+']');}catch(e){}";
  const bsbR = bsbLine + "\n" + bsbT;
  const newBsb = applyOp(bsbNode.parameters.jsCode, bsbT, bsbR, 'BSB-P5a-audit');
  new vm.Script('(async function(){\n' + newBsb + '\n})');
  bsbNode.parameters.jsCode = newBsb;
  afterCode['Build Save Body'] = newBsb;
  diffEntries.push({ node: 'Build Save Body', id: 'R22E-BSB-P5A-AUDIT', target: bsbT, replacement: bsbR });
}

// Guardrail scan on all new code
const newCodeAll = addedNodeNames
  .map(nm => candMain.nodes.find(x => x.name === nm))
  .filter(x => x.type === 'n8n-nodes-base.code')
  .map(x => x.parameters.jsCode)
  .concat(diffEntries.map(d => d.replacement.replace(d.target, '')))
  .join('\n');

const guardChecks = {
  emDash: (newCodeAll.match(/\u2014/g) || []).length,
  cr: (newCodeAll.match(/\r/g) || []).length,
  r040: (newCodeAll.match(/\b(reasoning_effort|thinking_budget|thinkingBudget|reasoningEffort)\b/gi) || []).length,
  s3: (newCodeAll.match(/\b(claude-|gpt-|gemini-|grok-|deepseek-|qwen|xiaomi\/|anthropic\/|openai\/|google\/)\b/gi) || []).length,
};
for (const [k, v] of Object.entries(guardChecks)) {
  if (v !== 0) throw new Error('Guardrail violation: ' + k + '=' + v);
}

// Write candidate Main
const candMainPath = path.join(OUT_DIR, 'wf_main_rev22e_candidate.json');
const candMainJson = JSON.stringify(candMain, null, 2);
fs.writeFileSync(candMainPath, candMainJson, 'utf8');
const candMainCanon = canonMd5(candMain);

// Write revert JSON (exact nodes + connections restoration)
const revertObj = {
  package: 'REVISION 22E (REV22E-P5A-CITE-REPAIR)',
  reverts_to: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
  },
  remove_nodes: addedNodeNames,
  restore_nodes: modifiedNodeNames.map(name => ({
    name,
    before_sha256: sha256hex(beforeCode[name]),
    after_sha256: sha256hex(afterCode[name]),
    jsCode: beforeCode[name],
  })),
  restore_connections: priorConnections,
};
const revertPath = path.join(OUT_DIR, 'revert_main_rev22e.json');
fs.writeFileSync(revertPath, JSON.stringify(revertObj, null, 2), 'utf8');

// Verify exact revert round-trip
const revWf = JSON.parse(candMainJson);
const remSet = new Set(revertObj.remove_nodes);
revWf.nodes = revWf.nodes.filter(n => !remSet.has(n.name));
for (const rn of revertObj.restore_nodes) {
  revWf.nodes.find(n => n.name === rn.name).parameters.jsCode = rn.jsCode;
}
for (const nm of revertObj.remove_nodes) delete revWf.connections[nm];
for (const [k, v] of Object.entries(revertObj.restore_connections)) revWf.connections[k] = v;
const revCanon = canonMd5(revWf);
if (revCanon.md5 !== baseMainCanon.md5 || revCanon.bytes !== baseMainCanon.bytes) {
  throw new Error('Revert round-trip mismatch: ' + revCanon.md5 + ' != ' + baseMainCanon.md5);
}

// Stage self-contained Run 44407 CR2 replay fixture
const fixturePath = path.join(REPLAY_DIR, 'rev22e_44407_fixture.json');
if (fs.existsSync(path.join(RUN_44407_DIR, 'claude_r2.txt'))) {
  const fx = {
    run_id: 44407,
    run_token: 'ODV1-44407-hcahj4wp',
    cr2_raw: fs.readFileSync(path.join(RUN_44407_DIR, 'claude_r2.txt'), 'utf8'),
    dr1_raw: fs.readFileSync(path.join(RUN_44407_DIR, 'engine_r1.txt'), 'utf8'),
    kjv_rows: [
      {
        book: 'Matthew',
        chapter: 17,
        verse: 5,
        text: 'While he yet spake, behold, a bright cloud overshadowed them: and behold a voice out of the cloud, which said, This is my beloved Son, in whom I am well pleased; hear ye him.',
      },
      {
        book: 'Romans',
        chapter: 1,
        verse: 3,
        text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
      },
      {
        book: 'Acts',
        chapter: 2,
        verse: 30,
        text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
      },
      {
        book: 'Matthew',
        chapter: 1,
        verse: 25,
        text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
      },
    ],
  };
  fs.writeFileSync(fixturePath, JSON.stringify(fx, null, 2), 'utf8');
} else if (!fs.existsSync(fixturePath)) {
  throw new Error('Missing both scratch/run_44407/ and replay_data/rev22e_44407_fixture.json');
}

// Write s1_verbatim_diffs.md
const diffLines = [
  '# Revision 22E (`REV22E-P5A-CITE-REPAIR`) Verbatim Diffs',
  '',
  '- Base Main: `' + BASE_MAIN_REL + '` (`canon_md5=' + baseMainCanon.md5 + '`, `canon_bytes=' + baseMainCanon.bytes + '`, `lib_sha16=' + baseLibSha16 + '`)',
  '- Candidate Main: `candidate/rev22_p5a_cite_repair/wf_main_rev22e_candidate.json` (`canon_md5=' + candMainCanon.md5 + '`, `canon_bytes=' + candMainCanon.bytes + '`, `lib_sha16=' + baseLibSha16 + '`)',
  '- Live Child: `' + BASE_CHILD_REL + '` (`versionId=' + (baseChild.versionId || 'd070fc9a-5fa1-428f-bfe3-259c2ec5beb7') + '`, `canon_md5=' + baseChildCanon.md5 + '`, `child_changed=false`)',
  '- Shared Library modified: `false`',
  '- Added nodes (`9`): `D2 Cite Scan`, `D2 Cited Verses`, `D2 Cite Compare`, `D3 Cite Scan`, `D3 Cited Verses`, `D3 Cite Compare`, `D4 Cite Scan`, `D4 Cited Verses`, `D4 Cite Compare`',
  '- Rewired connections (`3`): `D<n> Extract [0] -> D<n> Cite Scan -> D<n> Cited Verses -> D<n> Cite Compare -> D<n>B Build` for `n = 2, 3, 4` (`D<n> Extract [1] -> Failure Salvage` untouched).',
  '- Guardrail scan on added code: `' + JSON.stringify(guardChecks) + '`',
  '',
];
for (const d of diffEntries) {
  diffLines.push('## `' + d.node + '` (`' + d.id + '`)');
  diffLines.push('Before:');
  diffLines.push('```js');
  diffLines.push(d.target);
  diffLines.push('```');
  diffLines.push('After:');
  diffLines.push('```js');
  diffLines.push(d.replacement);
  diffLines.push('```');
  diffLines.push('');
}
const diffsPath = path.join(OUT_DIR, 's1_verbatim_diffs.md');
fs.writeFileSync(diffsPath, diffLines.join('\n'), 'utf8');

// Write manifest
const manifest = {
  package: 'REVISION 22E (REV22E-P5A-CITE-REPAIR)',
  scope: 'P5a Option 1 (D2..D4 per-round citation wording repair piggybacked on D2B/D3B/D4B)',
  base_main: {
    path: BASE_MAIN_REL,
    id: baseMain.id || 'moMxiV4Irg1uRBZN',
    lib_sha16: baseLibSha16,
    canon_md5: baseMainCanon.md5,
    canon_bytes: baseMainCanon.bytes,
  },
  base_child: {
    path: BASE_CHILD_REL,
    id: baseChild.id || 'MqQHRl7mQQ0z8QdT',
    versionId: baseChild.versionId || 'd070fc9a-5fa1-428f-bfe3-259c2ec5beb7',
    canon_md5: baseChildCanon.md5,
    canon_bytes: baseChildCanon.bytes,
  },
  child_changed: false,
  shared_library_changed: false,
  main: {
    added_nodes: addedNodeNames,
    modified_nodes: modifiedNodeNames,
    node_hashes: Object.fromEntries(
      modifiedNodeNames.map(nm => [
        nm,
        {
          before_len: beforeCode[nm].length,
          after_len: afterCode[nm].length,
          before_sha256: sha256hex(beforeCode[nm]),
          after_sha256: sha256hex(afterCode[nm]),
        },
      ])
    ),
    lib_sha16: baseLibSha16,
    canon_md5: candMainCanon.md5,
    canon_bytes: candMainCanon.bytes,
    revert_exact_match: true,
    guardrails: guardChecks,
  },
  files: {
    'wf_main_rev22e_candidate.json': {
      bytes: fs.statSync(candMainPath).size,
      sha256_16: sha256hex(fs.readFileSync(candMainPath)).slice(0, 16),
    },
    'revert_main_rev22e.json': {
      bytes: fs.statSync(revertPath).size,
      sha256_16: sha256hex(fs.readFileSync(revertPath)).slice(0, 16),
    },
    's1_verbatim_diffs.md': {
      bytes: fs.statSync(diffsPath).size,
      sha256_16: sha256hex(fs.readFileSync(diffsPath)).slice(0, 16),
    },
    'replay_data/rev22e_44407_fixture.json': {
      bytes: fs.statSync(fixturePath).size,
      sha256_16: sha256hex(fs.readFileSync(fixturePath)).slice(0, 16),
    },
  },
};
const manifestPath = path.join(OUT_DIR, 'manifest_rev22e_p5a.json');
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

console.log(JSON.stringify({
  ok: true,
  base_canon_md5: baseMainCanon.md5,
  cand_canon_md5: candMainCanon.md5,
  cand_canon_bytes: candMainCanon.bytes,
  lib_sha16: baseLibSha16,
  added_nodes: addedNodeNames.length,
  modified_nodes: modifiedNodeNames.length,
  revert_exact_match: true,
}, null, 2));
