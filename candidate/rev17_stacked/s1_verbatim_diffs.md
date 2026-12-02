# REV17-STACKED-CORE -- Verbatim S1 Diffs & Build Proof

- **Main Base -> Candidate:** `1bf4ef91-7efc-4bb8-b34e-8356d66eb7d6` -> `candidate/rev17_stacked/wf_main_rev17_candidate.json`
  - `canon_md5`: C:\Users\ericm\My Drive\Claude.ai\Debate_Engine\live_snapshots\wf_main_rev16_readback.json: canon_md5=c0d6bf8a38ae9485ef266b1498cf221f canon_bytes=3357923 | C:\Users\ericm\My Drive\Claude.ai\Debate_Engine\candidate\rev17_stacked\wf_main_rev17_candidate.json: canon_md5=e4134c10eafa796ad16234c426dadcf1 canon_bytes=3374155
  - `lib_sha16`: `e0a246fcc73fe39a` -> `cb5e3aed70b55d0d` (`3953` lines)
- **Child Base -> Candidate:** `d5608c72-db3c-4487-affa-ec6ee9481b86` -> `candidate/rev17_stacked/wf_child_rev17_candidate.json`
  - `canon_md5`: C:\Users\ericm\My Drive\Claude.ai\Debate_Engine\live_snapshots\wf_child_rev14_readback.json: canon_md5=c786be4d4626d41766bcd0dab0ecf9ad canon_bytes=81731 | C:\Users\ericm\My Drive\Claude.ai\Debate_Engine\candidate\rev17_stacked\wf_child_rev17_candidate.json: canon_md5=bc6326aaeb60d6ecd5b65e6cf0a7c631 canon_bytes=82449
- **Exclusions Verified:** `4b` (`LIB[1284]`)=untouched, `OBJ-7`=held separate, `OBJ-9` (`D1..D4 Extract`)=untouched, `Build Save Body` L290=untouched

## 1. Run 43866 `4c` Disjoint Per-Provider `call_costs` Proof (#548 / #550)

| Provider (`c.f`) | Calls | Uncached `i` | Cache Read `cr` | Cache Write `w1+w5` | Output `o` | `ov` | Cost USD |
|---|---:|---:|---:|---:|---:|---:|---:|
| deepseek | 1 | 69890 | 28672 | 0 | 27394 | 0 | 0.027006 |
| gemini | 5 | 507479 | 486408 | 0 | 150364 | 0 | 1.925430 |
| openai | 44 | 2960384 | 777150 | 0 | 227402 | 0 | 2.004992 |
| other | 14 | 889215 | 689762 | 0 | 256061 | 0 | 2.973057 |
| **TOTAL** | **64** | **4426968** | **1981992** | **0** | **661221** | **0** | **6.930485** |

## 2. Verbatim Shared Library Line Diffs (`55` Lines)

### LIB[312] (Track1_Rev17_Bugs; sha16 `8ee68ef3c55440f1` -> `87df55c276b79919`; users: Alt Gate Build, Alt Gate Record, Alt Judge Enforcer Build, Alt Judge Enforcer Record, Alt Send Back Build, Alt Send Back Record, Alternate Build, Alternate Cure Build, Alternate Cure Normalize, Alternate Merge 1, Alternate Merge Seat, Alternate Payloads, Cure Build, Cure Check, Cure Normalize, Extract Independent Verdict, Gate Build, Gate Record, Judge Enforcer Build, Judge Enforcer Record, Panel Cure Build 1, Panel Cure Build 2, Panel Cure Build 3, Panel Cure Check, Panel Cure Normalize 1, Panel Cure Normalize 2, Panel Cure Normalize 3, Panel Payloads, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alt Judge Enforcer Build, R2 Alt Judge Enforcer Record, R2 Alt Send Back Build, R2 Alt Send Back Record, R2 Alternate Build, R2 Alternate Cure Build, R2 Alternate Cure Normalize, R2 Alternate Merge, R2 Alternate Merge Seat, R2 Alternate Payloads, Send Back Build, Send Back Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build, Alternate Merge ERT, Alternate Merge CPD, __RL)
**OLD:**
```js
P.REPLY=s=>{const m=s.match(/^(?:(SENDBACK|GATE)\s*:?\s*)?(?:ITEM\s*)?#?\s*([SG])\s*(\d+)\s*:?\s*\|\|\s*(KEEP|(?:CHANGE\s+TO\s*:?|RETRACTED\s*:)([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i);if(!m)return null;
```
**NEW:**
```js
P.REPLY=s=>{const m=s.match(/^(?:(SENDBACK|GATE)\s*:?\s*)?(?:ITEM\s*)?#?\s*([SG])\s*(\d+)\s*:?\s*\|\|\s*(KEEP\s*:?|(?:CHANGE(?:\s+TO)?\s*:?|RETRACTED\s*:)([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i);if(!m)return null;
```

### LIB[313] (Track1_Rev17_Bugs; sha16 `8496e0cd64051ef1` -> `be910252f5f0b897`; users: Alt Gate Build, Alt Gate Record, Alt Judge Enforcer Build, Alt Judge Enforcer Record, Alt Send Back Build, Alt Send Back Record, Alternate Build, Alternate Cure Build, Alternate Cure Normalize, Alternate Merge 1, Alternate Merge Seat, Alternate Payloads, Cure Build, Cure Check, Cure Normalize, Extract Independent Verdict, Gate Build, Gate Record, Judge Enforcer Build, Judge Enforcer Record, Panel Cure Build 1, Panel Cure Build 2, Panel Cure Build 3, Panel Cure Check, Panel Cure Normalize 1, Panel Cure Normalize 2, Panel Cure Normalize 3, Panel Payloads, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alt Judge Enforcer Build, R2 Alt Judge Enforcer Record, R2 Alt Send Back Build, R2 Alt Send Back Record, R2 Alternate Build, R2 Alternate Cure Build, R2 Alternate Cure Normalize, R2 Alternate Merge, R2 Alternate Merge Seat, R2 Alternate Payloads, Send Back Build, Send Back Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build, Alternate Merge ERT, Alternate Merge CPD, __RL)
**OLD:**
```js
 const __rawA=m[4].trim();const __isRet=/^RETRACTED\s*:/i.test(__rawA);const to=__isRet?'RETRACTED: '+String(m[5]||'').trim():(m[5]!=null?m[5].trim():null);return {kind:(m[1]||(m[2].toUpperCase()==='G'?'GATE':'SENDBACK')).toUpperCase(),id:m[2].toUpperCase()+m[3],answer:/^KEEP$/i.test(__rawA)?'KEEP':'CHANGE',to,toRow:to?readLine(to.replace(/^["\u201c]([\s\S]*)["\u201d]$/,'$1')):null,sentence:(m[6]||'').trim()};};
```
**NEW:**
```js
 const __rawA=m[4].trim();const __isRet=/^RETRACTED\s*:/i.test(__rawA);const to=__isRet?'RETRACTED: '+String(m[5]||'').trim():(m[5]!=null?m[5].trim():null);return {kind:(m[1]||(m[2].toUpperCase()==='G'?'GATE':'SENDBACK')).toUpperCase(),id:m[2].toUpperCase()+m[3],answer:/^KEEP\b/i.test(__rawA)?'KEEP':'CHANGE',to,toRow:to?readLine(to.replace(/^["\u201c]([\s\S]*)["\u201d]$/,'$1')):null,sentence:(m[6]||'').trim()};};
```

### LIB[458] (Track1_Rev17_Bugs; sha16 `b2912c27af456f08` -> `80d7df31c699cbc5`; users: Alt Gate Build, Alt Gate Record, Alternate Merge Seat, Alternate Payloads, Extract Independent Verdict, Gate Build, Gate Record, Panel Payloads, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge Seat, R2 Alternate Payloads, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
  for(const z of B){const sg=z.seg.replace(/\s+/g,' ');for(const p of P){const ref=p.ref.replace(/\s+/g,'\\s+').replace(/\./g,'\\.');
```
**NEW:**
```js
  for(const z of B){const sg=z.seg.replace(/\s+/g,' '),hd=sg.split(/[\[(]\s*L[1-4]\s*[\])]/i)[0],hp=P.filter(p=>{const ref=p.ref.replace(/\s+/g,'\\s+').replace(/\./g,'\\.');return new RegExp('\\b'+ref+'\\b(?!\\s*[-\u2013]?\\d)').test(hd)||UNX_MRUN(hd,p.means,8);});if(hp.some(p=>L.some(l=>UNX_MRUN(l,p.means,8))&&unxAcFail(TX,p.ref,RK)))return null;for(const p of hp){
```

### LIB[459] (Track1_Rev17_Bugs; sha16 `4bdf209ea717d19f` -> `97681b1d0a7855b3`; users: Alt Gate Build, Alt Gate Record, Alternate Merge Seat, Alternate Payloads, Extract Independent Verdict, Gate Build, Gate Record, Panel Payloads, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge Seat, R2 Alternate Payloads, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
   if(!(new RegExp('\\b'+ref+'\\b(?!\\s*[-–]?\\d)').test(sg)||UNX_MRUN(sg,p.means,8)))continue;if(L.some(l=>UNX_MRUN(l,p.means,8))&&!unxAcFail(TX,p.ref,RK))return {a:'UNANSWERED',press:p,l1:unxaL1(sub(p))||unxaL1(blk),seg:z.seg};}}}
```
**NEW:**
```js
   if(L.some(l=>UNX_MRUN(l,p.means,8))&&!unxAcFail(TX,p.ref,RK))return {a:'UNANSWERED',press:p,l1:unxaL1(sub(p))||unxaL1(blk),seg:z.seg};}}}
```

### LIB[689] (Track1_Rev17_Bugs; sha16 `f43a64d98d2134d5` -> `c6a14e3b9671b28f`; users: Alternate Cure Normalize, Alternate Merge Seat, Cure Check, Cure Normalize, Panel Cure Check, Panel Cure Normalize 1, Panel Cure Normalize 2, Panel Cure Normalize 3, R2 Alternate Cure Normalize, R2 Alternate Merge Seat)
**OLD:**
```js
function kagCure(x,reply,resp){if(!x||x.rule!=='K-AG')return null;
```
**NEW:**
```js
function kagCure(x,reply,resp){if(!x||x.rule!=='K-AG')return null;reply=cureUnwrap(reply);
```

### LIB[695] (Track1_Rev17_Bugs; sha16 `ad740966787b369b` -> `ba127a3eab8503de`; users: Alternate Cure Normalize, Alternate Merge Seat, Cure Check, Cure Normalize, Panel Cure Check, Panel Cure Normalize 1, Panel Cure Normalize 2, Panel Cure Normalize 3, R2 Alternate Cure Normalize, R2 Alternate Merge Seat)
**OLD:**
```js
function kkjvCure(x,reply){if(!x||x.rule!=='K-KJV')return null;const R=String(reply||'');const ref=String(x.ref||'');
```
**NEW:**
```js
function kkjvCure(x,reply){if(!x||x.rule!=='K-KJV')return null;const R=String(cureUnwrap(reply)||'');const ref=String(x.ref||'');
```

### LIB[701] (Track1_Rev17_Bugs; sha16 `e746d2f9897b35bf` -> `b521f5c19cd54848`; users: Alternate Cure Normalize, Alternate Merge Seat, Cure Check, Cure Normalize, Panel Cure Check, Panel Cure Normalize 1, Panel Cure Normalize 2, Panel Cure Normalize 3, R2 Alternate Cure Normalize, R2 Alternate Merge Seat)
**OLD:**
```js
 return {st:'UNCURED',why:'TRIAL rule (recorded and answered; it removes no seat): the reply neither quotes the KJV words of '+ref+' nor withdraws the ruling',line:null};}
 function mlsCure(x,reply){if(!x||(x.rule!=='K-ML'&&x.rule!=='K-SU'))return null; /* pkgMLS (ASK 351): TRIAL, list only; no status here starts with "retracted", so this rule accepts no withdrawal */
 const fd=s=>' '+String(s==null?'':s).replace(/\[[^\]]*:[^\]]*\]/g,' ').toLowerCase().replace(/n['’]t\b/g,' not').replace(/\bcannot\b/g,'can not').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim()+' ';
 const id=String(x.pair||'');if(!id)return {st:'UNCURED',why:'TRIAL rule (recorded and answered; it removes no seat; list only): no link named',line:null};const rx=new RegExp('\\b'+id.replace(/\s+vs\s+/,'\\s+vs\\.?\\s+')+'\\b','i');
 const mine=String(reply||'').split('\n').map(l=>l.replace(/[*_`]+/g,'').trim()).filter(l=>rx.test(l));const WD=/\b(?:RETRACTED|WITHDRAW(?:N|S)?|WITHDREW)\b/i;const add=(x.add||[]).map(p=>'"'+p+'"').join(', ');
 const wd=mine.find(l=>WD.test(l));if(wd)return {st:'CURED',why:'TRIAL rule ('+x.rule+', list only): the reply withdraws its line on '+id+'; recorded only',line:wd.slice(0,1500)};
 if(x.rule==='K-ML'){const ok=mine.find(l=>/\bMEANS\b/i.test(l)&&!(x.add||[]).some(p=>fd(l).includes(' '+p+' ')));if(ok)return {st:'CURED',why:'TRIAL rule (K-ML, list only): the reply writes '+id+' again without '+add+'; recorded only',line:ok.slice(0,1500)};}
 else{const ok=mine.find(l=>{if((x.oref||[]).some(r=>l.includes(r)))return true;const F=fd(l);return (x.otext||[]).some(t=>{const w=fd(t).trim().split(' ');for(let i=0;i+6<=w.length;i++)if(F.includes(' '+w.slice(i,i+6).join(' ')+' '))return true;return false;});});
  if(ok)return {st:'CURED',why:'TRIAL rule (K-SU, list only): the reply grades '+id+' on the whole sentence '+x.ref+'; recorded only',line:ok.slice(0,1500)};}
 return {st:'UNCURED',why:'TRIAL rule (recorded and answered; it removes no seat; list only): the reply '+(mine.length?'writes '+id+' but does not ':'writes no line on '+id+' that does not ')+(x.rule==='K-ML'?'drop '+add+' or withdraw the line':'grade it on the whole sentence '+x.ref+' or withdraw the line'),line:null};}
 function rudCure(x,reply){if(!x||x.rule!=='K-RUD')return null; /* ASK 354: TRIAL, list only; no status here starts with "retracted", so this rule accepts no withdrawal */
 const id=String(x.pair||'');const kind=String(x.kind||'RESULT');const f=' '+String(x.phrase||'').toLowerCase().replace(/[‘’']/g,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim()+' ';
 const fd=s=>' '+String(s==null?'':s).toLowerCase().replace(/[‘’']/g,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim()+' ';
 const L=String(reply||'').split('\n').map(l=>l.replace(/[*_`]+/g,'').trim());const rx=id?new RegExp('^(?:RESTATED\\s*:\\s*)?(?:[-•]\\s*)?'+id.replace(/\s+vs\s+/,'\\s+vs\\.?\\s+')+'\\b[^\\n]*?:\\s*([A-Z][A-Z ]+?)(?:\\s+--|$)','i'):null;
 const rg=rx?L.map(l=>l.match(rx)).find(m=>m&&!/^UNDERDETERMINED$/i.test(m[1].trim())):null;
 if(rg)return {st:'CURED',why:'TRIAL rule (K-RUD, list only): the reply grades '+id+' '+rg[1].trim()+'; recorded only',line:String(rg.input).slice(0,1500)};
 const rk=L.find(l=>new RegExp('^(?:RESTATED\\s*:\\s*)?'+kind+'\\s*:','i').test(l)&&!fd(l).includes(f));
 if(rk)return {st:'CURED',why:'TRIAL rule (K-RUD, list only): the reply writes the '+kind+' again without "'+String(x.phrase||'')+'"; recorded only',line:rk.slice(0,1500)};
 const nh=L.find(l=>/\bNOT HELD\b/i.test(l)&&(!id||new RegExp(id.replace(/\s+vs\s+/,'\\s+vs\\.?\\s+'),'i').test(l)||/K-RUD/i.test(l)));
 if(nh)return {st:'CURED',why:'TRIAL rule (K-RUD, list only): NOT HELD with a reason; recorded only',line:nh.slice(0,1500)};
 return {st:'UNCURED',why:'TRIAL rule (recorded and answered; it removes no seat; list only): the reply neither regrades '+id+' nor writes the '+kind+' again without "'+String(x.phrase||'')+'", and writes no NOT HELD',line:null};}
```
**NEW:**
```js
 return {st:'UNCURED',why:'TRIAL rule (recorded and answered; it removes no seat): the reply neither quotes the KJV words of '+ref+' nor withdraws the ruling',line:null};}
 function mlsCure(x,reply){if(!x||(x.rule!=='K-ML'&&x.rule!=='K-SU'))return null;reply=cureUnwrap(reply); /* pkgMLS (ASK 351): TRIAL, list only; no status here starts with "retracted", so this rule accepts no withdrawal */
 const fd=s=>' '+String(s==null?'':s).replace(/\[[^\]]*:[^\]]*\]/g,' ').toLowerCase().replace(/n['’]t\b/g,' not').replace(/\bcannot\b/g,'can not').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim()+' ';
 const id=String(x.pair||'');if(!id)return {st:'UNCURED',why:'TRIAL rule (recorded and answered; it removes no seat; list only): no link named',line:null};const rx=new RegExp('\\b'+id.replace(/\s+vs\s+/,'\\s+vs\\.?\\s+')+'\\b','i');
 const mine=String(reply||'').split('\n').map(l=>l.replace(/[*_`]+/g,'').trim()).filter(l=>rx.test(l)&&!/^(?:RESPONSE|STATEMENT)\s*:\s*K-(?!ML\b|SU\b)[A-Z0-9-]+\b/i.test(l));const WD=/\b(?:RETRACTED|WITHDRAW(?:N|S)?|WITHDREW)\b/i;const __wdOk=l=>WD.test(String(l).replace(/\b(?:not|no|never|nor|neither|without)\b[^.;|\n]{0,48}?\b(?:RETRACTED|WITHDRAW(?:N|S)?|WITHDREW)\b/ig,' '));const add=(x.add||[]).map(p=>'"'+p+'"').join(', ');
 const wd=mine.find(l=>__wdOk(l));if(wd)return {st:'CURED',why:'TRIAL rule ('+x.rule+', list only): the reply withdraws its line on '+id+'; recorded only',line:wd.slice(0,1500)};
 if(x.rule==='K-ML'){const ok=mine.find(l=>/\bMEANS\b/i.test(l)&&!(x.add||[]).some(p=>fd(l).includes(' '+p+' ')));if(ok)return {st:'CURED',why:'TRIAL rule (K-ML, list only): the reply writes '+id+' again without '+add+'; recorded only',line:ok.slice(0,1500)};}
 else{const ok=mine.find(l=>{if((x.oref||[]).some(r=>l.replace(/\u2013/g,'-').includes(r)))return true;const F=fd(l);return (x.otext||[]).some(t=>{const w=fd(t).trim().split(' ');for(let i=0;i+6<=w.length;i++)if(F.includes(' '+w.slice(i,i+6).join(' ')+' '))return true;return false;});});
  if(ok)return {st:'CURED',why:'TRIAL rule (K-SU, list only): the reply grades '+id+' on the whole sentence '+x.ref+'; recorded only',line:ok.slice(0,1500)};}
 return {st:'UNCURED',why:'TRIAL rule (recorded and answered; it removes no seat; list only): the reply '+(mine.length?'writes '+id+' but does not ':'writes no line on '+id+' that does not ')+(x.rule==='K-ML'?'drop '+add+' or withdraw the line':'grade it on the whole sentence '+x.ref+' or withdraw the line'),line:null};}
 function rudCure(x,reply){if(!x||x.rule!=='K-RUD')return null;reply=cureUnwrap(reply); /* ASK 354: TRIAL, list only; no status here starts with "retracted", so this rule accepts no withdrawal */
 const id=String(x.pair||'');const kind=String(x.kind||'RESULT');const f=' '+String(x.phrase||'').toLowerCase().replace(/[‘’']/g,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim()+' ';
 const fd=s=>' '+String(s==null?'':s).toLowerCase().replace(/[‘’']/g,'').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim()+' ';
 const L=String(reply||'').split('\n').map(l=>l.replace(/[*_`]+/g,'').trim());const rx=id?new RegExp('^(?:RESTATED\\s*:\\s*)?(?:[-•]\\s*)?'+id.replace(/\s+vs\s+/,'\\s+vs\\.?\\s+')+'\\b[^\\n]*?:\\s*([A-Z][A-Z ]+?)(?:\\s+--|$)','i'):null;
 const rg=rx?L.map(l=>l.match(rx)).find(m=>m&&!/^UNDERDETERMINED$/i.test(m[1].trim())):null;
 if(rg)return {st:'CURED',why:'TRIAL rule (K-RUD, list only): the reply grades '+id+' '+rg[1].trim()+'; recorded only',line:String(rg.input).slice(0,1500)};
 const rk=L.find(l=>new RegExp('^(?:RESTATED\\s*:\\s*)?'+kind+'\\s*:','i').test(l)&&!fd(l).includes(f));
 if(rk)return {st:'CURED',why:'TRIAL rule (K-RUD, list only): the reply writes the '+kind+' again without "'+String(x.phrase||'')+'"; recorded only',line:rk.slice(0,1500)};
 const nh=L.find(l=>/\bNOT HELD\b/i.test(l)&&(!id||new RegExp(id.replace(/\s+vs\s+/,'\\s+vs\\.?\\s+'),'i').test(l)||/K-RUD/i.test(l)));
 if(nh)return {st:'CURED',why:'TRIAL rule (K-RUD, list only): NOT HELD with a reason; recorded only',line:nh.slice(0,1500)};
 return {st:'UNCURED',why:'TRIAL rule (recorded and answered; it removes no seat; list only): the reply neither regrades '+id+' nor writes the '+kind+' again without "'+String(x.phrase||'')+'", and writes no NOT HELD',line:null};}
```

### LIB[890] (Track1_Rev17_Bugs; sha16 `7f470719f127771e` -> `a5dbd2a4c4461b3d`; users: Alt Gate Build, Alt Gate Record, Alternate Cure Normalize, Alternate Merge Seat, Alternate Payloads, Cure Check, Cure Normalize, Extract Independent Verdict, Gate Build, Gate Record, Panel Cure Check, Panel Cure Normalize 1, Panel Cure Normalize 2, Panel Cure Normalize 3, Panel Payloads, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Cure Normalize, R2 Alternate Merge Seat, R2 Alternate Payloads, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
 const STOP=/^[ \t>#-]*(?:CHALLENGE STANDING|DEFENSE STANDING|CHALLENGER CONCEDED LINKS|CONCEDED LINKS|COLLISION POINTS|CITATION CHECK|OUT-OF-ROUND|DEFENDER CHAIN MARK|CHALLENGER CHAIN MARK|KEYSTONE|CLAUSE|RESULT|CITED-IN RULINGS|NOT PRESSED|PRESSED|REASONING|VERDICT)\b/i;
```
**NEW:**
```js
 const STOP=/^[ \t>#-]*(?:(?:CHALLENGE STANDING|DEFENSE STANDING|CHALLENGER CONCEDED LINKS|CONCEDED LINKS|COLLISION POINTS|CITATION CHECK|OUT-OF-ROUND|DEFENDER CHAIN MARK|CHALLENGER CHAIN MARK|KEYSTONE|CLAUSE|RESULT|CITED-IN RULINGS|NOT PRESSED|PRESSED|REASONING|VERDICT|FLOATING\s*\[?L4\]?)\b|FOOTING\s*:|RULING\s*(?:--|\u2014|\u2013|-|:))/i;
```

### LIB[1424] (Track1_Rev17_Bugs; sha16 `1af3ddea0ac5921a` -> `f688dafdb1907082`; users: Alt Gate Build, Alt Gate Record, Alternate Merge 1, Alternate Merge Seat, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge, R2 Alternate Merge Seat, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
  const __rtH=/^RETRACTED\s*:\s*D\d+\s+VS\.?\s+C\d+\s*\S/i.test(nrm(to||''))?'; a retraction is written "RETRACTED: <pair>" with nothing after the pair':'';if(!o){const __rt=ri5Rt2024(nrm(to),/^RETRACTED\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\s*\.?$/i); /* pkgRI5B */if(__rt){const __pk=(__rt[1]+' VS '+__rt[2]).toUpperCase();const __FO=/^\s*(?:[-\u2022]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\b/i;const __pf=l=>{const m=ri5Pair2024(nrm(l),__FO,['FORCED']);return m?(m[1]+' VS '+m[2]).toUpperCase():null;}; /* pkgFRP */
```
**NEW:**
```js
  const __rtH=/^RETRACTED\s*:\s*D\d+\s+VS\.?\s+C\d+(?!\s*(?:(?:replacement\s+)?forced\s+line)\.?$)\s*\S/i.test(nrm(to||''))?'; a retraction is written "RETRACTED: <pair>" with nothing after the pair':'';if(!o){const __rt=ri5Rt2024(nrm(to),/^RETRACTED\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)(?:\s+(?:replacement\s+)?forced\s+line)?\s*\.?$/i); /* pkgRI5B */if(__rt){const __pk=(__rt[1]+' VS '+__rt[2]).toUpperCase();const __FO=/^\s*(?:[-\u2022]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\b/i;const __pf=l=>{const m=ri5Pair2024(nrm(l),__FO,['FORCED']);return m?(m[1]+' VS '+m[2]).toUpperCase():null;}; /* pkgFRP */
```

### LIB[1426] (Track1_Rev17_Bugs; sha16 `d88d687273d48f4d` -> `76427252541d7e63`; users: Alt Gate Build, Alt Gate Record, Alternate Merge 1, Alternate Merge Seat, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge, R2 Alternate Merge Seat, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
  if(!o&&__hd){const __r=__sbRL(to);if(__r&&__r.form==='OUT-OF-ROUND'){const p=map.get(__hd);const c0=p?p.to:__hd;map.set(__hd,{sid:p?p.sid:x.sid,to:c0+'\n'+to,over:p?p.over:[],forced:((p&&p.forced)||[]).concat(p?[x.sid]:[])});continue;}items.push({sid:x.sid,kind:'NOT APPLIED',why:'the flagged line is the OUT-OF-ROUND CONCESSIONS heading and the change is not an out-of-round row (pkgOHK)',to,lines:[__hd]});continue;} /* pkgOHK rev 2: only an out-of-round row is added under the heading */if(!o){const __F634=/^\s*(?:[-•]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\b/i;const __p634=l=>{const m=ri5Pair2024(nrm(l),__F634,['FORCED']);return m?(m[1]+' VS '+m[2]).toUpperCase():null;};const __k634=__p634(to);if(__k634){const __c=lines.filter(l=>!(map.has(l)&&map.get(l).to==='')&&__p634(map.has(l)?map.get(l).to:l)===__k634);if(__c.length===1)o=__c[0];}} /* ASK 634: a FORCED change whose flagged line is not in the text is applied at the one FORCED line of its pair (the same-pair rule pkgFRP uses for RETRACTED) */if(!o){items.push({sid:x.sid,kind:'NOT APPLIED',why:'the flagged line is not in the judge text'+__rtH,to});continue;}{const __rt=ri5Rt2024(nrm(to),/^RETRACTED\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\s*\.?$/i); /* pkgRI5B */if(__rt&&map.has(o)&&map.get(o).rfl===(__rt[1]+' VS '+__rt[2]).toUpperCase()){const p=map.get(o);map.set(o,{sid:x.sid,to:'',over:p.sid!==x.sid?(p.over||[]).concat(p.sid):(p.over||[]),rfl:p.rfl});continue;}const __fo=ri5Pair2024(nrm(map.has(o)?map.get(o).to:o),/^\s*(?:[-\u2022]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\b/i,['FORCED']); /* pkgRI5B */  if(__rt&&__fo&&(__rt[1]+' VS '+__rt[2]).toUpperCase()===(__fo[1]+' VS '+__fo[2]).toUpperCase()){const p=map.get(o);map.set(o,{sid:x.sid,to:'',over:p&&p.sid!==x.sid?(p.over||[]).concat(p.sid):(p?p.over:[]),rfl:(__fo[1]+' VS '+__fo[2]).toUpperCase()});continue;}}
```
**NEW:**
```js
  if(!o&&__hd){const __r=__sbRL(to);if(__r&&__r.form==='OUT-OF-ROUND'){const p=map.get(__hd);const c0=p?p.to:__hd;map.set(__hd,{sid:p?p.sid:x.sid,to:c0+'\n'+to,over:p?p.over:[],forced:((p&&p.forced)||[]).concat(p?[x.sid]:[])});continue;}items.push({sid:x.sid,kind:'NOT APPLIED',why:'the flagged line is the OUT-OF-ROUND CONCESSIONS heading and the change is not an out-of-round row (pkgOHK)',to,lines:[__hd]});continue;} /* pkgOHK rev 2: only an out-of-round row is added under the heading */if(!o){const __F634=/^\s*(?:[-•]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\b/i;const __p634=l=>{const m=ri5Pair2024(nrm(l),__F634,['FORCED']);return m?(m[1]+' VS '+m[2]).toUpperCase():null;};const __k634=__p634(to);if(__k634){const __c=lines.filter(l=>!(map.has(l)&&map.get(l).to==='')&&__p634(map.has(l)?map.get(l).to:l)===__k634);if(__c.length===1)o=__c[0];}} /* ASK 634: a FORCED change whose flagged line is not in the text is applied at the one FORCED line of its pair (the same-pair rule pkgFRP uses for RETRACTED) */if(!o){items.push({sid:x.sid,kind:'NOT APPLIED',why:'the flagged line is not in the judge text'+__rtH,to});continue;}{const __rt=ri5Rt2024(nrm(to),/^RETRACTED\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)(?:\s+(?:replacement\s+)?forced\s+line)?\s*\.?$/i); /* pkgRI5B */if(__rt&&map.has(o)&&map.get(o).rfl===(__rt[1]+' VS '+__rt[2]).toUpperCase()){const p=map.get(o);map.set(o,{sid:x.sid,to:'',over:p.sid!==x.sid?(p.over||[]).concat(p.sid):(p.over||[]),rfl:p.rfl});continue;}const __fo=ri5Pair2024(nrm(map.has(o)?map.get(o).to:o),/^\s*(?:[-\u2022]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+VS\.?\s+(C\d+)\b/i,['FORCED']); /* pkgRI5B */  if(__rt&&__fo&&(__rt[1]+' VS '+__rt[2]).toUpperCase()===(__fo[1]+' VS '+__fo[2]).toUpperCase()){const p=map.get(o);map.set(o,{sid:x.sid,to:'',over:p&&p.sid!==x.sid?(p.over||[]).concat(p.sid):(p?p.over:[]),rfl:(__fo[1]+' VS '+__fo[2]).toUpperCase()});continue;}}
```

### LIB[1438] (Track1_Rev17_Bugs; sha16 `0875a4b7b5abc318` -> `5346ed80cf7585eb`; users: Alt Gate Build, Alt Gate Record, Alternate Merge 1, Alternate Merge Seat, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge, R2 Alternate Merge Seat, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
    const named=__psBatch(nl,Q.side);if(__psg){const __pq=__psItemN(__psg);if(__pq&&__pq.side===Q.side)named.add(__pq.n);}else{const __xq=__psItemN(x);if(__xq&&__xq.side===Q.side)named.add(__xq.n);}const known=k=>(k in Q.g)?Q.g[k]:(Q.n===0?'SPARED':null);
```
**NEW:**
```js
    const named=__psBatch(nl,Q.side);if(__psg){const __pq=__psItemN(__psg);if(__pq&&__pq.side===Q.side)named.add(__pq.n);}else{const __xq=__psItemN(x);if(__xq&&__xq.side===Q.side)named.add(__xq.n);}for(const __u of ch){if(!__u||!__u.to||!(find(__u.line)||[...map.values()].some(v=>v&&v.sid===__u.sid)))continue;const __ut=nrm(__u.to),__ul=nrm(__u.line);if(__u.rule!=='E-ANS'&&!(__u.rule==='E-GATE'&&/^ANSWER CHECK\s*:[\s\S]*--\s*(?:MISSES|FAILS)\b/i.test(__ul)))continue;const __um=__ut.match(/^ANSWER CHECK\s*:\s*(.+?)\s*--\s*\[([^\]]*)\][\s\S]*--\s*(MEETS)\b/i);if(!__um)continue;const __sd=(__um[2].trim().toUpperCase().charAt(0)==='C')?'DEFENDER':'CHALLENGER';if(__sd!==Q.side)continue;const __rf=__um[1].replace(/\s+/g,' ').trim(),__rx=new RegExp('\\b'+__rf.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+')+'(?![0-9]|:\\d)','i');for(const __sg of String(cu||'').split(/(?=\bPremises?\s+\d)/i)){const __pm=__sg.match(/^Premises?\s+(\d+)\b([\s\S]*)/i);if(!__pm)continue;const __k=+__pm[1];if(Q.g[__k]==='COUNTED'&&P.g[__k]==='SPARED'&&__rx.test(__pm[2]))named.add(__k);}try{if(RD&&typeof pwList==='function'){const __K=ciKeys(__rf),__pw=pwList(RD,Q.side)||[];for(const __p of __pw)if(Q.g[__p.n]==='COUNTED'&&P.g[__p.n]==='SPARED'&&[...__K].some(z=>__p.keys&&__p.keys.has(z)))named.add(__p.n);}}catch(e){}}const known=k=>(k in Q.g)?Q.g[k]:(Q.n===0?'SPARED':null);
```

### LIB[1478] (Rulings_2_3; sha16 `a551e70f88bdf75e` -> `c3416e8c6d26078e`; users: Alt Gate Build, Alt Gate Record, Alternate Merge 1, Alternate Merge Seat, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge, R2 Alternate Merge Seat, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
 if(!map.size&&!items.length&&!resTo)return null;
```
**NEW:**
```js
 const __sbEmpty0=!map.size&&!items.length&&!resTo;if(__sbEmpty0&&!/RESULT\s*:/i.test(text))return null;
```

### LIB[1493] (Rulings_2_3; sha16 `9a865f1231c55902` -> `cd7759800f4f126b`; users: Alt Gate Build, Alt Gate Record, Alternate Merge 1, Alternate Merge Seat, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge, R2 Alternate Merge Seat, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
 let __rsOK=false,__rsShift=false;  if(resTo&&res){const rw=(ri5Res2024(resTo.to,null)||U(resTo.to).match(/^RESULT\s*:\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)/)||[])[1]||null; /* pkgRI5B */if(rw!==res){const __isG=(resTo.rule==='E-GATE'||/^G\d+$/i.test(String(resTo.sid||'')))&&rw&&ch.some(z=>z.sid!==resTo.sid&&(z.rule==='E-GATE'||/^G\d+$/i.test(String(z.sid||''))));const __ng=(its||[]).filter(z=>z&&z.rule!=='E-GATE'&&!/^G\d+$/i.test(String(z.sid||'')));const __preG=(__isG&&__ng.length)?sbApply2024(seat,raw,F,__ng,RD):null;const __preW=__isG?((__preG&&__preG.result)||rd386({verdict:word,cst:F.challenge_standing,dst:F.defense_standing,cd:cnt.DEFENDER,cc:cnt.CHALLENGER,col:ap399(rcLines(text).col.concat(P.ls||[]),__R399).concat(Array.from({length:__cecX.CHALLENGER||0},()=>({link:'CLOSE-CONTRADICTION (no collision line names it)',grade:'CHALLENGER LINK BROKEN'}))),retracted:__R399,key:P.key?P.key.raw:null}).word):null;if(__preW&&__preW!==res&&rw===__preW){__rsShift=true;}else items.push({sid:resTo.sid,kind:'RESULT DIFFERS',why:'the judge wrote '+(rw?'RESULT: '+rw:'a RESULT line the engine cannot read')+'; the result derived from its corrected lines is '+res,to:resTo.to});}else __rsOK=true;}
```
**NEW:**
```js
 let __rsOK=false;if(res){if(resTo){const rw=(ri5Res2024(resTo.to,null)||U(resTo.to).match(/^RESULT\s*:\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)/)||[])[1]||null; /* pkgRI5B */if(rw!==res){items.push({sid:resTo.sid,kind:'RESULT DIFFERS',why:'the judge wrote '+(rw?'RESULT: '+rw:'a RESULT line the engine cannot read')+'; the result derived from its corrected lines is '+res+(__d386.why?' ('+__d386.why+')':(__d386.tie?' (TIE KB-0030)':'')),to:resTo.to,lines:[resTo.to]});}else __rsOK=true;}else if(P.result){const __rw0=(ri5Res2024(P.result.raw,null)||U(P.result.raw).match(/^RESULT\s*:\s*(DEFENDER WINS|CHALLENGER WINS|UNDERDETERMINED)/)||[])[1]||res0||null;if(__rw0!==res){items.push({sid:'RESULT',kind:'RESULT DIFFERS',why:'the judge wrote '+(__rw0?'RESULT: '+__rw0:'a RESULT line the engine cannot read')+'; the result derived from its corrected lines is '+res+(__d386.why?' ('+__d386.why+')':(__d386.tie?' (TIE KB-0030)':'')),to:P.result.raw,lines:[P.result.raw]});}}}if(__sbEmpty0&&!items.length)return null;if(__sbEmpty0){map.clear();__dropIdx.clear();}
```

### LIB[1494] (Rulings_2_3; sha16 `117b5125e9fbe0f0` -> `32c35e25235aa5e9`; users: Alt Gate Build, Alt Gate Record, Alternate Merge 1, Alternate Merge Seat, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge, R2 Alternate Merge Seat, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
 const sids=[...new Set([...map.values()].flatMap(z=>[z.sid].concat(z.forced||[])).concat((__rsOK||__rsShift)?[resTo.sid]:[]))];const why='derived after the send-back from the judge\'s own changed lines ('+(sids.length?sids.join(', '):'none applied')+(trig.length?'; '+trig.join('; '):'')+')';
```
**NEW:**
```js
 const sids=[...new Set([...map.values()].flatMap(z=>[z.sid].concat(z.forced||[])).concat(__rsOK?[resTo.sid]:[]))];const why='derived after the send-back from the judge\'s own changed lines ('+(sids.length?sids.join(', '):'none applied')+(trig.length?'; '+trig.join('; '):'')+')';
```

### LIB[1496] (Rulings_2_3; sha16 `bf5325ad809b2a32` -> `b7177d1cf7cdee61`; users: Alt Gate Build, Alt Gate Record, Alternate Merge 1, Alternate Merge Seat, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge, R2 Alternate Merge Seat, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
 if(P.result&&res&&(res!==res0||__rsOK||__rsShift))rp.push([P.result.raw,__rsOK?resTo.to:'RESULT: '+res+' -- '+why+': '+tag+'.'+(()=>{const dec0=col.filter(z=>/LINK BROKEN$/.test(String(z.grade||'')));const dec=dec0.length?dec0:col.filter(z=>z.grade);const lab=[...new Set(dec.map(z=>String(z.link).replace(/\s+vs\.?\s+/i,' vs ')))];const l1=dec.map(z=>(z=>{const m=String(z||'').match(/\[L1\][^|\n]{0,80}?["\u201c][^"\u201d]{6,300}["\u201d]/);return m?m[0]:'';})(z.raw)).find(Boolean)||'';return lab.length?' GROUND: '+lab.join(', ')+(l1?' | '+l1:'')+' (the labels and [L1] of the lines it is derived from; pkgLAY)':'';})()]);
```
**NEW:**
```js
 if(P.result&&res&&__rsOK)rp.push([P.result.raw,resTo.to]);
```

### LIB[1501] (Rulings_2_3; sha16 `5bfc5b1613176f69` -> `f63038b477d4acc7`; users: Alt Gate Build, Alt Gate Record, Alternate Merge 1, Alternate Merge Seat, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge, R2 Alternate Merge Seat, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
 return {text:T,fields,result:res,result0:res0,tag,trig,rp,audit,retracted:sids.length?['none; send-back changes '+sids.join(', ')+' applied']:['none'],cpAdd:null,cpDrop:null /* ASK 638 */,items,applied:sids,replace:[...map.values()].filter(z=>z&&Array.isArray(z.over)&&z.over.length).map(z=>({sid:z.sid,over:z.over.slice()}))};}
```
**NEW:**
```js
 return {text:T,fields,result:res,result0:res0,tag,trig,rp,audit,retracted:sids.length?['none; send-back changes '+sids.join(', ')+' applied']:['none'],cpAdd:null,cpDrop:null /* ASK 638 */,items,applied:sids,dr2:(RD&&RD.DR2)||'',replace:[...map.values()].filter(z=>z&&Array.isArray(z.over)&&z.over.length).map(z=>({sid:z.sid,over:z.over.slice()}))};}
```

### LIB[1531] (Track1_Rev17_Bugs; sha16 `7011515b842c1a44` -> `a29099205f3b5656`; users: Alt Gate Build, Alt Gate Record, Alternate Merge 1, Alternate Merge Seat, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alternate Merge, R2 Alternate Merge Seat, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
const GATE_LINE=/GATE\s*:?\s*(?:ITEM\s*)?#?\s*(G\s*\d+)\s*:?\s*\|\|\s*(KEEP|CHANGE\s+TO\s*:?([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i;
```
**NEW:**
```js
const GATE_LINE=/GATE\s*:?\s*(?:ITEM\s*)?#?\s*(G\s*\d+)\s*:?\s*\|\|\s*(KEEP\s*:?|(?:CHANGE(?:\s+TO)?\s*:?|RETRACTED\s*:)([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i;
```

### LIB[1641] (Rulings_2_3; sha16 `aa5121e98f896b04` -> `461a1b2e7f56ab02`; users: Alternate Merge Seat, R2 Alternate Merge Seat)
**OLD:**
```js
 const __gRows=(()=>{try{return $('Gate Record').isExecuted?($('Gate Record').first().json.gate_rows||[]):[];}catch(e){return [];}})();a.items.forEach(z=>{const __gHit=__gRows.find(r=>r&&r.seat===a.seat&&String(r.item||'').includes('(E-APPLY '+z.sid+')'));const __gDone=__gHit&&(__gHit.cure_status==='CURED'||/RECORD-ONLY/.test(String(__gHit.cure_reason||'')));if(__gDone){enforcer_log.push({run_token:S.run_token,seat:a.seat,seat_role:'panel',judge_model:null,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'RECORD-ONLY',cure_reason:'resolved at E-GATE ('+__gHit.item+', '+__gHit.cure_status+'): '+z.why,at:__T});return;}enforcer_log.push({run_token:S.run_token,seat:a.seat,seat_role:'panel',judge_model:null,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'UNCURED',cure_reason:'not counted on this row; it goes to the E-GATE (pkgVP1), and if left uncured there it is counted in drv_uncured: '+z.why,at:__T});});});}
```
**NEW:**
```js
 const __gRows=(()=>{try{return $('Gate Record').isExecuted?($('Gate Record').first().json.gate_rows||[]):[];}catch(e){return [];}})();a.items.forEach(z=>{const __gHit=__gRows.find(r=>r&&r.seat===a.seat&&!/^NEW\s/.test(String(r.item||''))&&String(r.item||'').includes('(E-APPLY '+z.sid+')'))||__gRows.find(r=>r&&r.seat===a.seat&&String(r.item||'').includes('(E-APPLY '+z.sid+')'));const __gDone=__gHit&&(__gHit.cure_status==='CURED'||/RECORD-ONLY/.test(String(__gHit.cure_reason||'')));if(__gDone){enforcer_log.push({run_token:S.run_token,seat:a.seat,seat_role:'panel',judge_model:null,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'RECORD-ONLY',cure_reason:'resolved at E-GATE ('+__gHit.item+', '+__gHit.cure_status+'): '+z.why,at:__T});return;}enforcer_log.push({run_token:S.run_token,seat:a.seat,seat_role:'panel',judge_model:null,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'UNCURED',cure_reason:'not counted on this row; it goes to the E-GATE (pkgVP1), and if left uncured there it is counted in drv_uncured: '+z.why,at:__T});});});}
```

### LIB[1748] (Rulings_2_3; sha16 `29c6b00f3e9e07c8` -> `9e73a34ee7d1a7b0`; users: Alt Gate Build, Alt Gate Record, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
 for(const x of R1.items){const kind=x.kind;items.push({kind,src:'E-APPLY '+x.sid,sid:x.sid,key:kind+'|'+x.sid,why:x.why,lines:(x.lines&&x.lines.length?x.lines:[]),to:x.to,live:GATE_STATUS[kind]==='LIVE'});}
```
**NEW:**
```js
 for(const x of R1.items){const kind=x.kind;items.push({kind,src:'E-APPLY '+x.sid,sid:x.sid,key:kind==='RESULT DIFFERS'?kind:(kind+'|'+x.sid),why:x.why,lines:(x.lines&&x.lines.length?x.lines:[]),to:x.to,live:GATE_STATUS[kind]==='LIVE'});}
```

### LIB[1754] (Track1_Rev17_Bugs; sha16 `fed0ec76f5d6293d` -> `fc47bdc8af37d4e0`; users: Alt Gate Record, Alt Send Back Record, Gate Record, R2 Alt Gate Record, R2 Alt Send Back Record, Send Back Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
function gdsDash2024(l){const s=String(l==null?'':l);if(/\|\|/.test(s))return null;const m=s.match(/^(\s*(?:[-•>]\s+)?(?:(?:SENDBACK|GATE)\s*:?\s*)?(?:ITEM\s*)?#?\s*[SG]\s*\d+\s*:?)\s*(?:--|—|–|-(?=\s))\s*(KEEP\b|CHANGE\s+TO\b)([\s\S]*)$/i);if(!m)return null;
```
**NEW:**
```js
function gdsDash2024(l){const s=String(l==null?'':l);if(/\|\|/.test(s))return null;const m=s.match(/^(\s*(?:[-\u2022>]\s+)?(?:(?:SENDBACK|GATE)\s*:?\s*)?(?:ITEM\s*)?#?\s*[SG]\s*\d+\s*:?)\s*(?:--|\u2014|\u2013|-(?=\s))\s*(KEEP\s*:?|CHANGE(?:\s+TO)?\s*:?)([\s\S]*)$/i);if(!m)return null;const __hd=m[1].replace(/\s+$/,'');if(/^KEEP/i.test(m[2])){const __w=m[3].replace(/^\s*(?::|--|\u2014|\u2013)\s*/,'').trim();return __hd+' || KEEP'+(__w?' || '+__w:'');}const __rtM=m[3].match(/^\s*(RETRACTED\s*:[^\|\n]*?\bD\d+\s+vs\.?\s+C\d+(?:\s+(?:replacement\s+)?forced(?:\s+line)?)?)\s*(?:--|\u2014|\u2013)\s+([\s\S]+)$/i);if(__rtM)return __hd+' || CHANGE TO: '+__rtM[1].trim()+' || '+__rtM[2].trim();
```

### LIB[1756] (Track1_Rev17_Bugs; sha16 `90e4a1925f96322f` -> `a79d78bbf28bbc71`; users: Alt Gate Record, Alt Send Back Record, Gate Record, R2 Alt Gate Record, R2 Alt Send Back Record, Send Back Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
 return m[1].replace(/\s+$/,'')+' || '+m[2]+(at>=0?rest.slice(0,at)+' || '+rest.slice(at+len):rest);}
```
**NEW:**
```js
 return __hd+' || CHANGE TO:'+(at>=0?rest.slice(0,at)+' || '+rest.slice(at+len):rest);}
```

### LIB[1757] (Track1_Rev17_Bugs; sha16 `8edb1062dd74c38a` -> `97f9d7d15f8e0992`; users: Alt Gate Record, Gate Record, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
function gateRead2024(txt){const A={};const J=/^\s*[{\[]/.test(txt);const T2=String(txt||'').replace(/\\n/g,'\n').replace(/\\"/g,'"');
```
**NEW:**
```js
function gateRead2024(txt){const A={};const J=/^\s*(?:```(?:json)?\s*)?[{\[]/.test(txt);const __u2024=(t=>{const s=String(t==null?'':t),z=s.trim().replace(/^```(?:json)?\s*|\s*```$/g,'');if(!/^[{\[]/.test(z))return {t:s.replace(/\\n/g,'\n').replace(/\\"/g,'"'),raw:false};try{const j=JSON.parse(z);if(j&&typeof j==='object')for(const k of ['reasoning','reason','answer'])if(typeof j[k]==='string')return {t:j[k].replace(/\\n/g,'\n').replace(/\\"/g,'"'),raw:false};}catch(e){}const m=z.match(/"(?:reasoning|reason|answer)"\s*:\s*"/);if(m)return {t:z.slice(m.index+m[0].length).replace(/"\s*,?\s*"(?:verdict_tag|defense_standing|challenge_standing|conceded_links|challenger_conceded_links|counted_premises_[a-z]+)"[\s\S]*$/,'').replace(/"\s*[}\]]*\s*$/,'').replace(/\\n/g,'\n').replace(/\\"/g,'"'),raw:true};return {t:s.replace(/\\n/g,'\n').replace(/\\"/g,'"'),raw:true};})(txt);const T2=__u2024.t,__Jtrim=J&&__u2024.raw;
```

### LIB[1759] (Track1_Rev17_Bugs; sha16 `c23c413f0f2f1538` -> `69fc9b41a340433a`; users: Alt Gate Record, Gate Record, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
  A[id]={ans:r.f.answer,to:String(r.f.to||'').trim(),why:(J?String(r.f.sentence||'').replace(/"\s*,?\s*[}\]]*\s*$/,''):String(r.f.sentence||'')).trim(),line:l};continue;}}const m=l.match(GATE_LINE);if(!m)continue;const id=m[1].replace(/\s+/g,'').toUpperCase();if(A[id])continue;
```
**NEW:**
```js
  A[id]={ans:r.f.answer,to:String(r.f.to||'').trim(),why:(__Jtrim?String(r.f.sentence||'').replace(/"\s*,?\s*[}\]]*\s*$/,''):String(r.f.sentence||'')).trim(),line:l};continue;}}const m=l.match(GATE_LINE);if(!m)continue;const id=m[1].replace(/\s+/g,'').toUpperCase();if(A[id])continue;
```

### LIB[1760] (Track1_Rev17_Bugs; sha16 `0c1d2b0333af4f33` -> `0ecf15911d194bf7`; users: Alt Gate Record, Gate Record, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
  A[id]={ans:/^KEEP$/i.test(m[2].trim())?'KEEP':'CHANGE',to:(m[3]||'').trim(),why:(J?String(m[4]||'').replace(/"\s*,?\s*[}\]]*\s*$/,''):String(m[4]||'')).trim(),line:l};}
```
**NEW:**
```js
  A[id]={ans:/^KEEP\b/i.test(m[2].trim())?'KEEP':'CHANGE',to:(m[3]||'').trim(),why:(__Jtrim?String(m[4]||'').replace(/"\s*,?\s*[}\]]*\s*$/,''):String(m[4]||'')).trim(),line:l};}
```

### LIB[1824] (Rulings_2_3; sha16 `494a16b33159167a` -> `30ea1d884264be34`; users: Alt Gate Record, Gate Record, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
 {const keysG=new Set(G.map(x=>x.key));const NK=(R2.items||[]).filter(z=>!keysG.has(z.key)&&(z.src==='K re-read'||z.src==='E-GATE B'||z.src==='E-GATE M')&&z.live); /* pkgVP1: a gate change that opens a new MISSES against an open link does not cure */
```
**NEW:**
```js
 {const keysG=new Set(G.map(x=>x.key));const NK=(R2.items||[]).filter(z=>!keysG.has(z.key)&&(z.src==='K re-read'||z.src==='E-GATE B'||z.src==='E-GATE M'||z.kind==='RESULT DIFFERS')&&z.live); /* pkgVP1 + Ruling 2: new RESULT DIFFERS raised by a gate change goes to Late Gate */
```

### LIB[1825] (Rulings_2_3; sha16 `149709b91d896203` -> `a68811302ee2ec5c`; users: Alt Gate Record, Gate Record, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
  if(NK.length)for(const x of G){const a=A[x.gid];if(!(a&&a.ans==='CHANGE'&&applied.has(x.gid)))continue;const grp=grpOf(x.gid);const R3=gateItems2024(seat,raw,F,its2.filter(z=>!(z&&z.rule==='E-GATE'&&grp.includes(z.sid))),ctx);  const k3=new Set((R3.items||[]).map(z=>z.key));const hit=NK.filter(z=>!k3.has(z.key)&&(z.src!=='E-GATE B'||gbcFlip(z.key,R2.T1,R3.T1))&&!(z.kind==='RULE K-G1'&&x.src==='E-GATE M'&&x.kind==='CONTRADICTION') /* pkgGK1: record-only */);if(hit.length)kby.set(x.gid,hit);  }}
```
**NEW:**
```js
  if(NK.length)for(const x of G){const a=A[x.gid];if(!(a&&a.ans==='CHANGE'&&applied.has(x.gid)))continue;const grp=grpOf(x.gid);const R3=gateItems2024(seat,raw,F,its2.filter(z=>!(z&&z.rule==='E-GATE'&&(grp.includes(z.sid)||z.sid===x.gid+'F'))),ctx);const k3=new Set((R3.items||[]).map(z=>z.key));const hit=NK.filter(z=>!k3.has(z.key)&&(z.src!=='E-GATE B'||gbcFlip(z.key,R2.T1,R3.T1))&&!(z.kind==='RULE K-G1'&&x.src==='E-GATE M'&&x.kind==='CONTRADICTION') /* pkgGK1: record-only */);if(hit.length)kby.set(x.gid,hit);}  {const __rdN=NK.find(z=>z.kind==='RESULT DIFFERS');if(__rdN&&![...kby.values()].some(L=>L.some(y=>y.key===__rdN.key))){for(const x of G){if(x.kind==='RESULT DIFFERS')continue;const a=A[x.gid];if(!(a&&a.ans==='CHANGE'&&applied.has(x.gid)))continue;const grp=grpOf(x.gid);const Rs=gateItems2024(seat,raw,F,(its||[]).filter(z=>!(z&&wd2299.has(z.sid))).concat(add.filter(z=>grp.includes(z.sid)||z.sid===x.gid+'F')),ctx);if((Rs.items||[]).some(y=>y.key===__rdN.key)){kby.set(x.gid,(kby.get(x.gid)||[]).concat([__rdN]));break;}}}}  {const __rdG=G.find(x=>x.kind==='RESULT DIFFERS');const __rdNow=(R2.items||[]).find(z=>z.kind==='RESULT DIFFERS');if(__rdG&&__rdNow&&A[__rdG.gid]&&A[__rdG.gid].ans==='CHANGE'){for(const x of G){if(x.gid===__rdG.gid)continue;const a=A[x.gid];if(!(a&&a.ans==='CHANGE'&&applied.has(x.gid)))continue;const grp=grpOf(x.gid);const R3=gateItems2024(seat,raw,F,its2.filter(z=>!(z&&z.rule==='E-GATE'&&(grp.includes(z.sid)||z.sid===x.gid+'F'))),ctx);const k3=new Set((R3.items||[]).map(z=>z.key));if(!k3.has('RESULT DIFFERS')){const cur=kby.get(x.gid)||[];if(!cur.some(y=>y.key===__rdNow.key))kby.set(x.gid,cur.concat([__rdNow]));}}}}}
```

### LIB[1837] (Rulings_2_3; sha16 `1e8d00f3cd641a29` -> `92b5c7caa2a72649`; users: Alt Gate Record, Gate Record, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
   cured=!now.has(x.key)&&(applied.has(x.gid)||st);why=cured?(applied.has(x.gid)?'the gate change was applied and the item is no longer raised':'the gate change is already in the corrected text (another change wrote the same line), and the item is no longer raised (W3 2319)'):(!applied.has(x.gid)?(st?'the gate change is already in the corrected text, but the item is still raised':((((R2.R1&&R2.R1.items)||[]).find(z=>z&&z.sid===x.gid&&z.d38r)||{why:'the gate change was not applied'}).why)):'the corrected text still raises it');{const __k1=x.kind==='RULE K-G1'&&a.ans==='CHANGE';
```
**NEW:**
```js
   const __rdShiftOut=x.kind==='RESULT DIFFERS'&&a&&a.ans==='CHANGE'&&[...kby.entries()].some(([gid,L])=>gid!==x.gid&&L.some(y=>y.key==='RESULT DIFFERS'));cured=__rdShiftOut||(!now.has(x.key)&&(applied.has(x.gid)||st));why=__rdShiftOut?'the gate change answered the earlier RESULT item, and the later shift is sent to the late gate on the change that shifted it':cured?(applied.has(x.gid)?'the gate change was applied and the item is no longer raised':'the gate change is already in the corrected text (another change wrote the same line), and the item is no longer raised (W3 2319)'):(!applied.has(x.gid)?(st?'the gate change is already in the corrected text, but the item is still raised':((((R2.R1&&R2.R1.items)||[]).find(z=>z&&z.sid===x.gid&&(z.d38r||z.kind==='RESULT DIFFERS'))||{why:'the gate change was not applied'}).why)):'the corrected text still raises it');{const __k1=x.kind==='RULE K-G1'&&a.ans==='CHANGE';
```

### LIB[2041] (Rulings_2_3; sha16 `fb2cb4bb008f5d5e` -> `254fe2cc57149f35`; users: Alt Send Back Build, Alt Send Back Record, Extract Independent Verdict, R2 Alt Send Back Build, R2 Alt Send Back Record, Send Back Build, Send Back Record)
**OLD:**
```js
 const counts=(e,n,pm,body)=>{for(const x of e||[]){if(x.kind!=='LINK'||x.num!==n)continue;if(!ownLink(body,n))continue;return {...x,link:n,via:'LINK '+x.num};}return null;};
```
**NEW:**
```js
 const counts=(e,n,pm,body)=>{for(const x of e||[]){if(x.kind==='LINK'){if(x.num!==n||!ownLink(body,n))continue;return {...x,link:n,via:'LINK '+x.num};}if(x.kind==='PREMISE'){const lk=x.own!=null?x.own:(pm&&Object.prototype.hasOwnProperty.call(pm,x.num)?pm[x.num]:null);if(lk===n)return {...x,link:n,via:'Premise '+x.num+' (LINK '+n+')'};}}return null;};
```

### LIB[2389] (Rulings_2_3; sha16 `a23023eee4d583c0` -> `aeba9a213142a3e3`; users: Alt Gate Build, Gate Build, R2 Alt Gate Build)
**OLD:**
```js
 let G;try{G=gbEmit2024(gateItems2024(seat,p.verdict_raw,F,its,ctx),seat,p.verdict_raw,F,its);}catch(e){report.push({seat,error:String(e&&e.message||e).slice(0,300)});return;}
```
**NEW:**
```js
 let G;try{G=gbEmit2024(gateItems2024(seat,p.verdict_raw,F,its,ctx),seat,p.verdict_raw,F,its,ctx);}catch(e){report.push({seat,error:String(e&&e.message||e).slice(0,300)});return;}
```

### LIB[2398] (Track1_Rev17_Bugs; sha16 `1d0de52afe76f180` -> `3de506ffb85f87c2`; users: Alt Gate Build, Gate Build, R2 Alt Gate Build)
**OLD:**
```js
  +(G.items.some(x=>x.src==='E-GATE M')?'\n\nAn E-GATE M item (ANSWER OPEN) is answered by a CHANGE TO one of its lines; you keep the decision which. If you change the collision line to LINK BROKEN because the answer you graded MISSES or FAILS does not meet the press, write that collision line in full in your judgment\'s own line form, with its two layers, and write one FORCED line for that pair as the reason of its GATE line: FORCED: D<i> vs C<j> -- MEANS [<round>]: "<the MEANS sentence>" -- ANSWER [<round>]: "<the answer>" -- FAILS: "<the layer of that answer that fails>", each quotation word for word in the round it names (ruling 411). The engine writes the FORCED line under the collision line and derives the counts, the standing and the RESULT from your corrected lines. When several E-GATE M items name the same link, one such change answers them all, and the others need no GATE line.':'')
```
**NEW:**
```js
  +(G.items.some(x=>x.src==='E-GATE M')?'\n\nAn E-GATE M item (ANSWER OPEN) is answered by a CHANGE TO one of its lines; you keep the decision which. If you change the collision line to LINK BROKEN because the answer you graded MISSES or FAILS does not meet the press, write that collision line in full in your judgment\'s own line form, with its two layers, and write one FORCED line for that pair as the reason of its GATE line: FORCED: D<i> vs C<j> -- MEANS [<round>]: "<the MEANS sentence>" -- ANSWER [<round>]: "<the answer>" -- FAILS: "<the layer of that answer that fails>", each quotation word for word in the round it names (ruling 411). The engine writes the FORCED line under the collision line and derives the counts, the standing and the RESULT from your corrected lines. When several E-GATE M items name the same link, one such change answers them all, and the others need no GATE line.':'')+(G.items.some(x=>x.src==='E-GATE M')&&G.items.some(x=>/^E-APPLY\b/.test(String(x.src||''))&&/pkgPS/i.test(String(x.why||'')))?'\nNote: if you cure an E-GATE M item by changing its ANSWER CHECK from MISSES or FAILS to MEETS, any NOT APPLIED (E-APPLY) item on the same side\'s CONCEDED LINKS line may also spare that newly met premise in its corrected CONCEDED LINKS line.':'')
```

### LIB[2471] (Rulings_2_3; sha16 `5a7b075bc723cf83` -> `140cc4acba3e96a2`; users: Alternate Merge 1, R2 Alternate Merge)
**OLD:**
```js
  const __agRows=(GR&&Array.isArray(GR.gate_rows))?GR.gate_rows:[];(R?R.items:[]).forEach(z=>{const __agHit=__agRows.find(r=>r&&r.seat===s.seat&&String(r.item||'').includes('(E-APPLY '+z.sid+')'));const __agDone=__agHit&&(__agHit.cure_status==='CURED'||__agHit.cure_status==='RECORD-ONLY'||/RECORD-ONLY/.test(String(__agHit.cure_reason||'')));if(__agDone){log.push({run_token:AS.run_token,seat:s.seat,seat_role:'alternate',judge_model:s.api_model,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'RECORD-ONLY',cure_reason:'resolved at E-GATE ('+__agHit.item+', '+__agHit.cure_status+'): '+z.why,at:T});return;}log.push({run_token:AS.run_token,seat:s.seat,seat_role:'alternate',judge_model:s.api_model,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'UNCURED',cure_reason:'answered at the gate (Alt Gate Record): '+z.why,at:T});});}
```
**NEW:**
```js
  const __agRows=(GR&&Array.isArray(GR.gate_rows))?GR.gate_rows:[];(R?R.items:[]).forEach(z=>{const __agHit=__agRows.find(r=>r&&r.seat===s.seat&&!/^NEW\s/.test(String(r.item||''))&&String(r.item||'').includes('(E-APPLY '+z.sid+')'))||__agRows.find(r=>r&&r.seat===s.seat&&String(r.item||'').includes('(E-APPLY '+z.sid+')'));const __agDone=__agHit&&(__agHit.cure_status==='CURED'||__agHit.cure_status==='RECORD-ONLY'||/RECORD-ONLY/.test(String(__agHit.cure_reason||'')));if(__agDone){log.push({run_token:AS.run_token,seat:s.seat,seat_role:'alternate',judge_model:s.api_model,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'RECORD-ONLY',cure_reason:'resolved at E-GATE ('+__agHit.item+', '+__agHit.cure_status+'): '+z.why,at:T});return;}log.push({run_token:AS.run_token,seat:s.seat,seat_role:'alternate',judge_model:s.api_model,kind:'send_back',rule:'E-APPLY',item:z.sid+' '+z.kind,flagged_line:String(z.to||''),prompt_sent:null,full_reply:null,reply_error:null,response_line:null,cure_status:'UNCURED',cure_reason:'answered at the gate (Alt Gate Record): '+z.why,at:T});});}
```

### LIB[2514] (Rulings_2_3; sha16 `e48191187f4d9af7` -> `1ea97c20c8f735a2`; users: Alt Send Back Record, R2 Alt Send Back Record, Send Back Record)
**OLD:**
```js
  const rr=CLR.read(to,'DEFENDER');const e=rr?clrE(rr):entries(to);if(e){  const h=counts(e,p.n,p.pmap,rr?rr.body:to);return h?R(false,'the CONCEDED LINKS line still counts '+h.via+' '+h.tag):R(true,'CHANGE TO a CONCEDED LINKS line that no longer counts LINK '+p.n);}
```
**NEW:**
```js
  const rr=CLR.read(to,'DEFENDER');const e=rr?clrE(rr):entries(to);if(e){  const h=counts(e,p.n,p.pmap,rr?rr.body:to);return h?R(false,'the CONCEDED LINKS line still counts '+h.via+' '+h.tag):R(true,'CHANGE TO a CONCEDED LINKS line that no longer counts '+(p.via||'LINK '+p.n));}
```

### LIB[2768] (Track1_Rev17_Bugs; sha16 `4ba734f7a41d59a9` -> `6d149f03585340b0`; users: Alt Send Back Record, R2 Alt Send Back Record, Send Back Record)
**OLD:**
```js
 const J=/^\s*[{\[]/.test(txt);const A={};const T2=txt.replace(/\\n/g,'\n').replace(/\\"/g,'"');const __gds=new Set();for(const l0 of T2.split('\n')){const __l0=l0.replace(/[*_`]+/g,'').trim();const __gd=gdsDash2024(__l0);const l=__gd||__l0;if(__gd)__gds.add(l);
```
**NEW:**
```js
 const J=/^\s*(?:```(?:json)?\s*)?[{\[]/.test(txt);const A={};const __u2024=(t=>{const s=String(t==null?'':t),z=s.trim().replace(/^```(?:json)?\s*|\s*```$/g,'');if(!/^[{\[]/.test(z))return {t:s.replace(/\\n/g,'\n').replace(/\\"/g,'"'),raw:false};try{const j=JSON.parse(z);if(j&&typeof j==='object')for(const k of ['reasoning','reason','answer'])if(typeof j[k]==='string')return {t:j[k].replace(/\\n/g,'\n').replace(/\\"/g,'"'),raw:false};}catch(e){}const m=z.match(/"(?:reasoning|reason|answer)"\s*:\s*"/);if(m)return {t:z.slice(m.index+m[0].length).replace(/"\s*,?\s*"(?:verdict_tag|defense_standing|challenge_standing|conceded_links|challenger_conceded_links|counted_premises_[a-z]+)"[\s\S]*$/,'').replace(/"\s*[}\]]*\s*$/,'').replace(/\\n/g,'\n').replace(/\\"/g,'"'),raw:true};return {t:s.replace(/\\n/g,'\n').replace(/\\"/g,'"'),raw:true};})(txt);const T2=__u2024.t,__Jtrim=J&&__u2024.raw;const __gds=new Set();for(const l0 of T2.split('\n')){const __l0=l0.replace(/[*_`]+/g,'').trim();const __gd=gdsDash2024(__l0);const l=__gd||__l0;if(__gd)__gds.add(l);
```

### LIB[2770] (Track1_Rev17_Bugs; sha16 `13a20da98cc017ff` -> `cc97b338f13828db`; users: Alt Send Back Record, R2 Alt Send Back Record, Send Back Record)
**OLD:**
```js
   const m0=l.match(/SENDBACK\s*:?\s*(?:ITEM\s*)?#?\s*(S\s*\d+)\s*:?\s*\|\|\s*(KEEP|CHANGE\s+TO\s*:?([\s\S]*?)|RETRACTED\s*:?([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i);const same=m0&&m0[1].replace(/\s+/g,'').toUpperCase()===id&&(/^KEEP$/i.test(m0[2].trim())?'KEEP':'CHANGE')===r.f.answer;const __m0to=m0&&m0[4]!=null?('RETRACTED: '+m0[4].trim()):(m0?m0[3]||'':'');const __m0why=m0?(m0[5]||''):'';
```
**NEW:**
```js
   const m0=l.match(/SENDBACK\s*:?\s*(?:ITEM\s*)?#?\s*(S\s*\d+)\s*:?\s*\|\|\s*(KEEP\s*:?|CHANGE(?:\s+TO)?\s*:?([\s\S]*?)|RETRACTED\s*:?([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i);const same=m0&&m0[1].replace(/\s+/g,'').toUpperCase()===id&&(/^KEEP\b/i.test(m0[2].trim())?'KEEP':'CHANGE')===r.f.answer;const __m0to=m0&&m0[4]!=null?('RETRACTED: '+m0[4].trim()):(m0?m0[3]||'':'');const __m0why=m0?(m0[5]||''):'';
```

### LIB[2771] (Track1_Rev17_Bugs; sha16 `fd7d504b851d231f` -> `56a2bc0292a76968`; users: Alt Send Back Record, R2 Alt Send Back Record, Send Back Record)
**OLD:**
```js
   if(!A[id])A[id]=same?{ans:r.f.answer,to:String(__m0to).trim(),why:(J?String(__m0why).replace(/"\s*,?\s*[}\]]*\s*$/,''):String(__m0why)).trim(),line:l}:{ans:r.f.answer,to:String(r.f.to||'').trim(),why:(J?String(r.f.sentence||'').replace(/"\s*,?\s*[}\]]*\s*$/,''):String(r.f.sentence||'')).trim(),line:l};continue;}}
```
**NEW:**
```js
   if(!A[id])A[id]=same?{ans:r.f.answer,to:String(__m0to).trim(),why:(__Jtrim?String(__m0why).replace(/"\s*,?\s*[}\]]*\s*$/,''):String(__m0why)).trim(),line:l}:{ans:r.f.answer,to:String(r.f.to||'').trim(),why:(__Jtrim?String(r.f.sentence||'').replace(/"\s*,?\s*[}\]]*\s*$/,''):String(r.f.sentence||'')).trim(),line:l};continue;}}
```

### LIB[2772] (Track1_Rev17_Bugs; sha16 `bfc2bc6e1d0ce197` -> `5b769de68aabb343`; users: Alt Send Back Record, R2 Alt Send Back Record, Send Back Record)
**OLD:**
```js
  const m=l.match(/SENDBACK\s*:?\s*(?:ITEM\s*)?#?\s*(S\s*\d+)\s*:?\s*\|\|\s*(KEEP|CHANGE\s+TO\s*:?([\s\S]*?)|RETRACTED\s*:?([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i);if(m){m[1]=m[1].replace(/\s+/g,'');m[5]=m[5]||'';}
```
**NEW:**
```js
  const m=l.match(/SENDBACK\s*:?\s*(?:ITEM\s*)?#?\s*(S\s*\d+)\s*:?\s*\|\|\s*(KEEP\s*:?|CHANGE(?:\s+TO)?\s*:?([\s\S]*?)|RETRACTED\s*:?([\s\S]*?))\s*(?:\|\|\s*(.*))?$/i);if(m){m[1]=m[1].replace(/\s+/g,'');m[5]=m[5]||'';}
```

### LIB[2773] (Track1_Rev17_Bugs; sha16 `94a5793f8814bb0b` -> `f74a89429a06cfef`; users: Alt Send Back Record, R2 Alt Send Back Record, Send Back Record)
**OLD:**
```js
  if(m&&!A[m[1].toUpperCase()])A[m[1].toUpperCase()]={ans:/^KEEP$/i.test(m[2].trim())?'KEEP':'CHANGE',to:(m[4]!=null?'RETRACTED: '+m[4].trim():(m[3]||'').trim()),why:(J?m[5].replace(/"\s*,?\s*[}\]]*\s*$/,''):m[5]).trim(),line:l};}
 /* ASK 527 (pkgRSP): a "Sn RESPONSE:" line or a range "Sa-Sb RESPONSE:" line answers each item it names that no SENDBACK line answered (a SENDBACK line wins). The answer is the first KEEP or CHANGE after the colon and the rest of the line is the WHY. For a CHANGE, TO is the first later line of the reply whose head matches the flagged line's head (the same D vs C pair, a FORCED line only for a FORCED item and a plain collision line only for a plain one; or the same label: RESULT, KEYSTONE, CONCEDED LINKS, CHALLENGER CONCEDED LINKS, DEFENSE STANDING, CHALLENGE STANDING, CLAUSE, or ANSWER CHECK with the same reference and bracket); with no such line the item stays WRITTEN, NOT READ. */
 {const __rl=T2.split('\n').map(x=>x.replace(/[*_`]+/g,'').trim());const __hk=s=>{const u=String(s==null?'':s).replace(/\\+/g,'').replace(/[*_`]+/g,'').trim().replace(/^(?:[-\u2022]|\d+[.)])?\s*/,'');const m=u.match(/^(?:RESTATED\s*:\s*)?(FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*)?(D\d+)\s+vs\.?\s+(C\d+)\b/i);if(m)return {k:'PAIR '+m[2].toUpperCase()+' VS '+m[3].toUpperCase(),f:!!m[1]};const c=u.match(/^ANSWER CHECK\s*:\s*(.*?)\s+--\s+(\[[^\]]*\])/i);if(c)return {k:'ANSWER CHECK '+c[1].replace(/\s+/g,' ').toUpperCase()+' '+c[2].replace(/\s+/g,'').toUpperCase(),f:false};const k=u.match(/^(RESULT|KEYSTONE|CHALLENGER CONCEDED LINKS|CONCEDED LINKS|DEFENSE STANDING|CHALLENGE STANDING|CLAUSE)\s*:/i);return k?{k:k[1].toUpperCase(),f:false}:null;};
  __rl.forEach((l,i)=>{const m=l.match(/^S\s*(\d+)(?:\s*(?:-|\u2013|\u2014|to)\s*S?\s*(\d+))?\s+RESPONSE\s*:\s*(KEEP|CHANGE)\b\s*(.*)$/i);if(!m)return;const a0=+m[1],a1=m[2]!=null?+m[2]:a0;if(a1<a0||a1-a0>50)return;
   for(let n=a0;n<=a1;n++){const id='S'+n;if(A[id])continue;const it=(b.items||[]).find(y=>String(y.sid).toUpperCase()===id);if(!it)continue;const ans=m[3].toUpperCase(),why=String(m[4]||'').trim();
    if(ans==='KEEP'){A[id]={ans:'KEEP',to:'',why,line:l};continue;}const h=__hk(it.line);if(!h)continue;const later=__rl.slice(i+1);
    const hit=later.find(x=>{const g=__hk(x);return g&&g.k===h.k&&g.f===h.f;});if(hit)A[id]={ans:'CHANGE',to:hit,why,line:l};}});
 /* pkgSBC (Phase 2 Fix 3): a "SENDBACK Sn: KEEP|KEPT|CHANGE|CHANGED [AS TO THE COUNT] -- why" line (no double bar) answers item Sn when no line above answered it. KEEP and KEPT read KEEP. For CHANGE and CHANGED, TO is the reply line whose head matches the flagged line's head by the ASK 527 rule (later lines first, then earlier lines nearest first, never a SENDBACK line; an ANSWER CHECK item may match the same verse under another round bracket; among several, the one sharing most MEANS words with the flagged line); else the WHY when it begins RETRACTED or WITHDRAWN; with neither the item stays WRITTEN, NOT READ. In a JSON reply the WHY and the TO lose a trailing quote, comma and closing brackets. */
 const __sbc=/^SENDBACK\s*:?\s*(?:ITEM\s*)?#?\s*S\s*(\d+)\s*:\s*(KEEP|KEPT|CHANGED|CHANGE(?!\s+TO\b))\b(?:\s+AS\s+TO\s+THE\s+COUNT\b)?\s*(?:--|\u2014|\u2013|:)?\s*(.*)$/i;
 const __mw=s=>{const m=String(s==null?'':s).match(/MEANS\s*(?:\[[^\]]*\])?\s*:\s*["\u201c]([^"\u201d]*)/i);return new Set((m?m[1]:'').toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w.length>2));};const __ack=s=>{const g=__hk(s);return g&&/^ANSWER CHECK /.test(g.k)?g.k.replace(/\s*\[[^\]]*\]$/,''):null;};
  __rl.forEach((l,i)=>{if(/\|\|/.test(l))return;const m=l.match(__sbc);if(!m)return;const id='S'+(+m[1]);if(A[id])return;const it=(b.items||[]).find(y=>String(y.sid).toUpperCase()===id);if(!it)return;const ans=/^(?:KEEP|KEPT)$/i.test(m[2])?'KEEP':'CHANGE';const why=(J?String(m[3]||'').replace(/"\s*,?\s*[}\]]*\s*$/,''):String(m[3]||'')).trim();
   if(ans==='KEEP'){A[id]={ans:'KEEP',to:'',why,line:l};return;}const h=__hk(it.line);const pool=__rl.slice(i+1).concat(__rl.slice(0,i).reverse()).filter(x=>!__sbc.test(x));
   let c=h?pool.filter(x=>{const g=__hk(x);return !!g&&g.k===h.k&&g.f===h.f;}):[];if(!c.length&&h&&/^ANSWER CHECK /.test(h.k)){const k0=__ack(it.line);c=pool.filter(x=>__ack(x)===k0);}
   let hit=c.length?c[0]:null;if(c.length>1){const w0=__mw(it.line);let best=-1;for(const x of c){let s=0;for(const y of __mw(x))if(w0.has(y))s++;if(s>best){best=s;hit=x;}}}if(!hit&&/^(?:RETRACTED|WITHDRAWN)\b/i.test(why))hit=why;if(hit&&J)hit=String(hit).replace(/"\s*,?\s*[}\]]*\s*$/,'').trim();if(hit)A[id]={ans:'CHANGE',to:hit,why,line:l};});}
```
**NEW:**
```js
  if(m&&!A[m[1].toUpperCase()])A[m[1].toUpperCase()]={ans:/^KEEP\b/i.test(m[2].trim())?'KEEP':'CHANGE',to:(m[4]!=null?'RETRACTED: '+m[4].trim():(m[3]||'').trim()),why:(__Jtrim?m[5].replace(/"\s*,?\s*[}\]]*\s*$/,''):m[5]).trim(),line:l};}
 /* ASK 527 (pkgRSP): a "Sn RESPONSE:" line or a range "Sa-Sb RESPONSE:" line answers each item it names that no SENDBACK line answered (a SENDBACK line wins). The answer is the first KEEP or CHANGE after the colon and the rest of the line is the WHY. For a CHANGE, TO is the first later line of the reply whose head matches the flagged line's head (the same D vs C pair, a FORCED line only for a FORCED item and a plain collision line only for a plain one; or the same label: RESULT, KEYSTONE, CONCEDED LINKS, CHALLENGER CONCEDED LINKS, DEFENSE STANDING, CHALLENGE STANDING, CLAUSE, or ANSWER CHECK with the same reference and bracket); with no such line the item stays WRITTEN, NOT READ. */
 {const __rl=T2.split('\n').map(x=>x.replace(/[*_`]+/g,'').trim());const __hk=s=>{const u=String(s==null?'':s).replace(/\\+/g,'').replace(/[*_`]+/g,'').trim().replace(/^(?:[-\u2022]|\d+[.)])?\s*/,'');const m=u.match(/^(?:RESTATED\s*:\s*)?(FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*)?(D\d+)\s+vs\.?\s+(C\d+)\b/i);if(m)return {k:'PAIR '+m[2].toUpperCase()+' VS '+m[3].toUpperCase(),f:!!m[1]};const c=u.match(/^ANSWER CHECK\s*:\s*(.*?)\s+--\s+(\[[^\]]*\])/i);if(c)return {k:'ANSWER CHECK '+c[1].replace(/\s+/g,' ').toUpperCase()+' '+c[2].replace(/\s+/g,'').toUpperCase(),f:false};const k=u.match(/^(RESULT|KEYSTONE|CHALLENGER CONCEDED LINKS|CONCEDED LINKS|DEFENSE STANDING|CHALLENGE STANDING|CLAUSE)\s*:/i);return k?{k:k[1].toUpperCase(),f:false}:null;};
  __rl.forEach((l,i)=>{const m=l.match(/^S\s*(\d+)(?:\s*(?:-|\u2013|\u2014|to)\s*S?\s*(\d+))?\s+RESPONSE\s*:\s*(KEEP|CHANGE)\b\s*(.*)$/i);if(!m)return;const a0=+m[1],a1=m[2]!=null?+m[2]:a0;if(a1<a0||a1-a0>50)return;
   for(let n=a0;n<=a1;n++){const id='S'+n;if(A[id])continue;const it=(b.items||[]).find(y=>String(y.sid).toUpperCase()===id);if(!it)continue;const ans=m[3].toUpperCase(),why=String(m[4]||'').trim();
    if(ans==='KEEP'){A[id]={ans:'KEEP',to:'',why,line:l};continue;}const h=__hk(it.line);if(!h)continue;const later=__rl.slice(i+1);
    const hit=later.find(x=>{const g=__hk(x);return g&&g.k===h.k&&g.f===h.f;});if(hit)A[id]={ans:'CHANGE',to:hit,why,line:l};}});
 /* pkgSBC (Phase 2 Fix 3): a "SENDBACK Sn: KEEP|KEPT|CHANGE|CHANGED [AS TO THE COUNT] -- why" line (no double bar) answers item Sn when no line above answered it. KEEP and KEPT read KEEP. For CHANGE and CHANGED, TO is the reply line whose head matches the flagged line's head by the ASK 527 rule (later lines first, then earlier lines nearest first, never a SENDBACK line; an ANSWER CHECK item may match the same verse under another round bracket; among several, the one sharing most MEANS words with the flagged line); else the WHY when it begins RETRACTED or WITHDRAWN; with neither the item stays WRITTEN, NOT READ. In a JSON reply the WHY and the TO lose a trailing quote, comma and closing brackets. */
 const __sbc=/^SENDBACK\s*:?\s*(?:ITEM\s*)?#?\s*S\s*(\d+)\s*:\s*(KEEP|KEPT|CHANGED|CHANGE(?!\s+TO\b))\b(?:\s+AS\s+TO\s+THE\s+COUNT\b)?\s*(?:--|\u2014|\u2013|:)?\s*(.*)$/i;
 const __mw=s=>{const m=String(s==null?'':s).match(/MEANS\s*(?:\[[^\]]*\])?\s*:\s*["\u201c]([^"\u201d]*)/i);return new Set((m?m[1]:'').toLowerCase().replace(/[^a-z0-9]+/g,' ').split(' ').filter(w=>w.length>2));};const __ack=s=>{const g=__hk(s);return g&&/^ANSWER CHECK /.test(g.k)?g.k.replace(/\s*\[[^\]]*\]$/,''):null;};
  __rl.forEach((l,i)=>{if(/\|\|/.test(l))return;const m=l.match(__sbc);if(!m)return;const id='S'+(+m[1]);if(A[id])return;const it=(b.items||[]).find(y=>String(y.sid).toUpperCase()===id);if(!it)return;const ans=/^(?:KEEP|KEPT)$/i.test(m[2])?'KEEP':'CHANGE';const why=(__Jtrim?String(m[3]||'').replace(/"\s*,?\s*[}\]]*\s*$/,''):String(m[3]||'')).trim();
   if(ans==='KEEP'){A[id]={ans:'KEEP',to:'',why,line:l};return;}const h=__hk(it.line);const pool=__rl.slice(i+1).concat(__rl.slice(0,i).reverse()).filter(x=>!__sbc.test(x));
   let c=h?pool.filter(x=>{const g=__hk(x);return !!g&&g.k===h.k&&g.f===h.f;}):[];if(!c.length&&h&&/^ANSWER CHECK /.test(h.k)){const k0=__ack(it.line);c=pool.filter(x=>__ack(x)===k0);}
   let hit=c.length?c[0]:null;if(c.length>1){const w0=__mw(it.line);let best=-1;for(const x of c){let s=0;for(const y of __mw(x))if(w0.has(y))s++;if(s>best){best=s;hit=x;}}}if(!hit&&/^(?:RETRACTED|WITHDRAWN)\b/i.test(why))hit=why;if(hit&&__Jtrim)hit=String(hit).replace(/"\s*,?\s*[}\]]*\s*$/,'').trim();if(hit)A[id]={ans:'CHANGE',to:hit,why,line:l};});
 const __sbHd=/^\s*(?:[-\u2022>]\s+)?(?:(?:SENDBACK|GATE)\s*:?\s*)?(?:ITEM\s*)?#?\s*[SG]\s*\d+\b/i;for(const it of (b.items||[])){const id=String(it.sid||'').toUpperCase();const a=A[id];if(!a||a.ans!=='CHANGE'||!a.to)continue;if(/^\s*(?:RETRACTED|WITHDRAWN|OUT-OF-ROUND|DEFENDER\s*\||CHALLENGER\s*\|)\b/i.test(a.to)||__sbxRL(a.to).form)continue;if(!/\b(?:replacement\s+(?:\S+\s+)?line\s+above|in\s+the\s+replacement\b|as\s+(?:specified|set\s+out|stated|written|shown|corrected)\s+(?:above|below)|regraded?\s+(?:UNDERDETERMINED|STANDS|DEFENDER|CHALLENGER))\b/i.test(a.to))continue;const h=__hk(it.line);if(!h)continue;const at=__rl.findIndex(x=>x===a.line||(a.line&&x.includes(a.line.slice(0,40))));const pool=(at>=0?__rl.slice(0,at).reverse().concat(__rl.slice(at+1)):__rl).filter(x=>!__sbHd.test(x)&&!__sbc.test(x)&&__sbxRL(x).form);const hit=pool.find(x=>{const g=__hk(x);return g&&g.k===h.k&&g.f===h.f;});if(hit)A[id]={ans:'CHANGE',to:hit,why:a.why||a.to,line:a.line};}}
```

### LIB[2776] (Track1_Rev17_Bugs; sha16 `69c57e1b246489cc` -> `47f9c3dceb64e4c8`; users: Alt Send Back Record, R2 Alt Send Back Record, Send Back Record)
**OLD:**
```js
  const __sbrSd=z=>z.acx&&z.acx.side?String(z.acx.side).toUpperCase():(/against the (defender|challenger)/i.test(String(z.item||''))?String(z.item).match(/against the (defender|challenger)/i)[1].toUpperCase():null);const __sbrN=z=>z.acx&&z.acx.n!=null?+z.acx.n:(String(z.item||'').match(/against the (?:defender|challenger)\s+(\d+)/i)?+String(z.item).match(/against the (?:defender|challenger)\s+(\d+)/i)[1]:null);const __sbrNm=(it.rule==='E-PREM'||(it.rule==='E-ASSUME'&&it.acx))?new Set((b.items||[]).filter(y=>y&&(y.rule==='E-PREM'||(y.rule==='E-ASSUME'&&y.acx))&&String(y.line)===String(it.line)&&__sbrSd(y)===__sbrSd(it)&&((A[y.sid]&&A[y.sid].ans==='CHANGE')||y.sid===it.sid)).map(__sbrN).filter(Boolean)):null;let __ec=null;if(!it.grt2&&(it.rule==='E-ANS'||it.rule==='E-PREM'||it.rule==='E-COL')){try{const nm=it.rule==='E-PREM'?(__sbrNm&&__sbrNm.size?__sbrNm:new Set([__sbrN(it)].filter(Boolean))):null;
```
**NEW:**
```js
  const __sbrSd=z=>z.acx&&z.acx.side?String(z.acx.side).toUpperCase():(/against the (defender|challenger)/i.test(String(z.item||''))?String(z.item).match(/against the (defender|challenger)/i)[1].toUpperCase():null);const __sbrN=z=>z.acx&&z.acx.n!=null?+z.acx.n:(String(z.item||'').match(/against the (?:defender|challenger)\s+(\d+)/i)?+String(z.item).match(/against the (?:defender|challenger)\s+(\d+)/i)[1]:null);const __sbrNm=(it.rule==='E-PREM'||(it.rule==='E-ASSUME'&&it.acx))?(()=>{const __S=new Set((b.items||[]).filter(y=>y&&(y.rule==='E-PREM'||(y.rule==='E-ASSUME'&&y.acx))&&String(y.line)===String(it.line)&&__sbrSd(y)===__sbrSd(it)&&((A[y.sid]&&A[y.sid].ans==='CHANGE')||y.sid===it.sid)).map(__sbrN).filter(Boolean));const __mySd=__sbrSd(it),__ua=A[it.sid];if(__mySd&&__ua&&__ua.ans==='CHANGE'&&__ua.to){const __P=typeof psGrades==='function'?psGrades(__ua.to):null,__Q=typeof psGrades==='function'?psGrades(it.line):null;if(__P&&__Q&&__P.side===__mySd&&__Q.side===__mySd){for(const __u of (b.items||[])){if(!__u||__u.rule!=='E-ANS')continue;const __va=A[__u.sid];if(!__va||__va.ans!=='CHANGE'||!__va.to)continue;const __vm=String(__va.to).replace(/\\+"/g,'"').match(/^ANSWER CHECK\s*:\s*(.+?)\s*--\s*\[([^\]]*)\][\s\S]*--\s*(MEETS)\b/i);if(!__vm)continue;const __vsd=(__vm[2].trim().toUpperCase().charAt(0)==='C')?'DEFENDER':'CHALLENGER';if(__vsd!==__mySd)continue;const __vrf=__vm[1].replace(/\s+/g,' ').trim(),__vrx=new RegExp('\\b'+__vrf.replace(/[.*+?^${}()|[\]\\]/g,'\\$&').replace(/ /g,'\\s+')+'(?![0-9]|:\\d)','i');for(const __sg of String(it.line||'').split(/(?=\bPremises?\s+\d)/i)){const __pm=__sg.match(/^Premises?\s+(\d+)\b([\s\S]*)/i);if(!__pm)continue;const __k=+__pm[1];if(__Q.g[__k]==='COUNTED'&&__P.g[__k]==='SPARED'&&__vrx.test(__pm[2]))__S.add(__k);}try{if(__RD&&typeof pwList==='function'){const __K=ciKeys(__vrf),__pw=pwList(__RD,__mySd)||[];for(const __p of __pw)if(__Q.g[__p.n]==='COUNTED'&&__P.g[__p.n]==='SPARED'&&[...__K].some(z=>__p.keys&&__p.keys.has(z)))__S.add(__p.n);}}catch(e){}}}}return __S;})():null;let __ec=null;if(!it.grt2&&(it.rule==='E-ANS'||it.rule==='E-PREM'||it.rule==='E-COL')){try{const nm=it.rule==='E-PREM'?(__sbrNm&&__sbrNm.size?__sbrNm:new Set([__sbrN(it)].filter(Boolean))):null;
```

### LIB[2845] (Rulings_2_3; sha16 `876c47bfd2502b29` -> `b9684d0a0cfc4488`; users: Alt Send Back Build, R2 Alt Send Back Build, Send Back Build)
**OLD:**
```js
 const note=it=>'THE KEYSTONE CONSISTENCY RULE (E-KSC, '+(LIVE?'ENFORCED':'TRIAL: answer it; it removes no seat')+', pkgKSC; Commitment 15): your KEYSTONE line grades D'+it.n+' STANDS, and your CONCEDED LINKS line counts '+it.via+' '+it.tag+'. D'+it.n+' is the keystone, the last declared link; it cannot stand on a link your own verdict counts '+it.tag+'. CHANGE TO one line, as your reading of the record gives: a KEYSTONE line for D'+it.n+' graded WITHDRAWN or BROKEN, with its ground; or your CONCEDED LINKS line no longer counting LINK '+it.n+', with your reason. A KEEP does not cure this item.';
```
**NEW:**
```js
 const note=it=>'THE KEYSTONE CONSISTENCY RULE (E-KSC, '+(LIVE?'ENFORCED':'TRIAL: answer it; it removes no seat')+', pkgKSC; Commitment 15): your KEYSTONE line grades D'+it.n+' STANDS, and your CONCEDED LINKS line counts '+it.via+' '+it.tag+'. D'+it.n+' is the keystone, the last declared link; it cannot stand on a link your own verdict counts '+it.tag+'. CHANGE TO one line, as your reading of the record gives: a KEYSTONE line for D'+it.n+' graded WITHDRAWN or BROKEN, with its ground; or your CONCEDED LINKS line no longer counting '+(it.via||'LINK '+it.n)+', with your reason. A KEEP does not cure this item.';
```

### LIB[2906] (Rulings_2_3; sha16 `f18f570e4df588c3` -> `ffe9f9c393eef6b3`; users: Alt Send Back Build, R2 Alt Send Back Build, Send Back Build)
**OLD:**
```js
  const __t=__tx(__p.verdict_raw).split('\n').filter(l=>!/^\s*\[(?:AUDIT|EXTRACTOR)\b/.test(l)).join('\n');
```
**NEW:**
```js
  const __t=((r=>{try{const o=JSON.parse(String(r||'').trim());if(o&&typeof o==='object')for(const k of ['reasoning','reason','answer'])if(typeof o[k]==='string')return o[k];}catch(e){}return __tx(r).replace(/\\+"/g,'"');})(__p.verdict_raw)).split('\n').filter(l=>!/^\s*\[(?:AUDIT|EXTRACTOR)\b/.test(l)).join('\n');
```

### LIB[2907] (Rulings_2_3; sha16 `ac0afe86c9e99373` -> `4fb660fd8bd1990a`; users: Alt Send Back Build, R2 Alt Send Back Build, Send Back Build)
**OLD:**
```js
  const __j=PB&&Array.isArray(PB.judges)?PB.judges.find(q=>q.seat===__p.judge_seat):null;const __pt=__j&&__j.body&&Array.isArray(__j.body.messages)?__j.body.messages.map(m=>typeof m.content==='string'?m.content:(Array.isArray(m.content)?m.content.map(c=>c&&c.text||'').join('\n'):'')).join('\n'):'';
```
**NEW:**
```js
  const __j=PB&&Array.isArray(PB.judges)?PB.judges.find(q=>q.seat===__p.judge_seat):null;const __pt=__j&&__j.body?gatePromptText2024(__j.body):'';
```

### LIB[3191] (Track2_OBJ11_Cache; sha16 `9eed83b3b7bf34e4` -> `ecfe23807e968ca7`; users: Alt Judge Enforcer Build, Judge Enforcer Build, R2 Alt Judge Enforcer Build)
**OLD:**
```js
/* pkgREC (ASK 515 rev 7; ASK 516 rev 3; ASK 516b): each judge enforcer call gives, right after RULES, THE ROUNDS IN FULL (all eight rounds, tagged, as stored; the same bytes in every call of the run, for the prompt cache), then the judges' own POINTS AT ISSUE entries for the pairs in the call; item texts are not changed. 516b: the body holds a one-line placeholder with the rounds' length and md5; the rounds are held once, as rounds516 on the Build's first item, and the sender puts them in place of the placeholder when the call is sent */ const __REC515=(()=>{try{const RR=(typeof R!=='undefined'&&R&&typeof R==='object')?R:null;const JJ=(typeof __ecfJ!=='undefined'&&Array.isArray(__ecfJ)&&__ecfJ.length)?__ecfJ:((typeof judges!=='undefined'&&Array.isArray(judges))?judges:[]);const cl=s=>String(s==null?'':s).replace(/\\+\"/g,'\"');const ALL=['CR1','DR1','CR2','DR2','CR3','DR3','CR4','DR4'];let RND=null;const rounds=()=>{if(RND!==null)return RND;try{if(!RR)throw new Error('no round texts');const parts=ALL.filter(k=>typeof RR[k]==='string'&&RR[k].length).map(k=>'['+k+']\n'+RR[k]);if(!parts.length)throw new Error('no round texts');RND='THE ROUNDS IN FULL (pkgREC, ASK 516; taken by the system from the debate record, not from any judge\'s text; every row here counts as given to you for every item in this call):\n'+parts.join('\n\n')+'\n\n';}catch(e){RND='THE ROUNDS IN FULL: (rounds not available: '+String(e&&e.message||e).slice(0,200)+')\n\n';}return RND;};const M5=s=>{const u=[];for(let i=0;i<s.length;i++){let c=s.charCodeAt(i);if(c>=0xd800&&c<0xdc00&&i+1<s.length){const d=s.charCodeAt(i+1);if(d>=0xdc00&&d<0xe000){c=0x10000+((c-0xd800)<<10)+(d-0xdc00);i++;}}if(c>=0xd800&&c<0xe000)c=0xfffd;if(c<128)u.push(c);else if(c<2048)u.push(192|c>>6,128|c&63);else if(c<65536)u.push(224|c>>12,128|c>>6&63,128|c&63);else u.push(240|c>>18,128|c>>12&63,128|c>>6&63,128|c&63);}const n=u.length,w=new Array(((n+8>>6)+1)*16).fill(0);for(let i=0;i<n;i++)w[i>>2]|=u[i]<<(i%4*8);w[n>>2]|=128<<(n%4*8);w[w.length-2]=n*8;const K=[],S=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];for(let i=0;i<64;i++)K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296)|0;let a=1732584193,b=-271733879,c=-1732584194,d=271733878;for(let o=0;o<w.length;o+=16){let A=a,B=b,C=c,D=d;for(let i=0;i<64;i++){let f,g;if(i<16){f=B&C|~B&D;g=i;}else if(i<32){f=D&B|~D&C;g=(5*i+1)%16;}else if(i<48){f=B^C^D;g=(3*i+5)%16;}else{f=C^(B|~D);g=7*i%16;}const t=D;D=C;C=B;const x=A+f+K[i]+w[o+g]|0,r=S[(i>>4)*4+i%4];B=B+(x<<r|x>>>32-r)|0;A=t;}a=a+A|0;b=b+B|0;c=c+C|0;d=d+D|0;}let h='';for(const v of [a,b,c,d])for(let j=0;j<4;j++)h+=(v>>>j*8&255).toString(16).padStart(2,'0');return h;};let PH=null;const ph=()=>{if(PH!==null)return PH;const r=rounds();PH=/^THE ROUNDS IN FULL \(pkgREC/.test(r)?'[THE ROUNDS IN FULL: '+r.length+' characters, md5 '+M5(r).slice(0,8)+'; the same in every call of this run]\n\n':'';return PH;};const RM=new Map();const kOf=it=>String((it&&it.ids&&it.ids[0]&&it.ids[0].id)||'');if(RR&&typeof items!=='undefined'&&Array.isArray(items))for(const it of items){if(!it)continue;const ids=it.ids||[];const ps=[];if(!/THE POINT THIS LINE NAMES/.test(String(it.text||''))&&typeof PTS506!=='undefined'){const seen=new Set();for(const x of ids){const l=cl(x.flagged_line);const j=JJ.find(z=>z&&z.seat===x.seat);if(!j)continue;for(const m of l.matchAll(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/gi)){const pr=m[1].toUpperCase()+' vs '+m[2].toUpperCase();let p=PTS506.point(l);if(!p){const rx=new RegExp('^[ \\t]*(?:[-•*]|\\d+[.)])?[ \\t*]*'+m[1]+'\\s+vs\\.?\\s+'+m[2]+'\\b[^\\n]*$','gim');for(const z of cl(j.t).matchAll(rx)){p=PTS506.point(z[0]);if(p)break;}}if(!p)continue;const e=PTS506.entry(j.t,p);if(!e||seen.has(x.id+'|'+e))continue;seen.add(x.id+'|'+e);ps.push({id:x.id,pr,p,e});}}}RM.set(kOf(it),{ps:ps.slice(0,3)});}const forCall=c=>{let PS='';try{const PE=[];for(const it of (Array.isArray(c)?c:[])){const __r=RM.get(kOf(it));for(const q of ((__r&&__r.ps)||[])){const o=PE.find(y=>y.e===q.e);if(o){if(!o.ids.includes(q.id))o.ids.push(q.id);}else PE.push({ids:[q.id],pr:q.pr,p:q.p,e:q.e});}}PS=PE.length?'THE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\n'+PE.map(y=>'- for '+y.ids.join(', ')+' ('+y.pr+', the judge\'s own '+y.p+'): '+cut(y.e,900)).join('\n')+'\n\n':'';}catch(e){PS='(points at issue entries not available: '+String(e&&e.message||e).slice(0,200)+')\n\n';}return (ph()||rounds())+PS;};return {forCall,held:()=>ph()?rounds():null};}catch(e){const __m=String(e&&e.message||e).slice(0,200);return {forCall:()=>'THE ROUNDS IN FULL: (rounds not available: '+__m+')\n\n',held:()=>null};}})(); const SYS='You are the enforcer of a debate panel. You check the judges\' written grades against the debate words quoted to you. You bring nothing from outside the record: no doctrine, no training knowledge, no reading of your own. You do not judge the debate. PLEASE BE AWARE: This debate is part of a research project that tests what the King James text itself states. For the integrity of the test: 1. Do not bring in any understanding of the Bible that you held before this debate; use only what the two debaters placed in the record. 2. Read each verse together with every other verse either side quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10). A verse that seems unclear when read alone does not overrule that collective witness, for either side\'s link. 3. Where a lexicon gloss differs from how the King James text renders the word, the King James text governs.';
```
**NEW:**
```js
/* pkgREC (ASK 515 rev 7; ASK 516 rev 3; ASK 516b): each judge enforcer call gives, right after RULES, THE ROUNDS IN FULL (all eight rounds, tagged, as stored; the same bytes in every call of the run, for the prompt cache), then the judges' own POINTS AT ISSUE entries for the pairs in the call; item texts are not changed. 516b: the body holds a one-line placeholder with the rounds' length and md5; the rounds are held once, as rounds516 on the Build's first item, and the sender puts them in place of the placeholder when the call is sent */ const __REC515=(()=>{try{const RR=(typeof R!=='undefined'&&R&&typeof R==='object')?R:null;const JJ=(typeof __ecfJ!=='undefined'&&Array.isArray(__ecfJ)&&__ecfJ.length)?__ecfJ:((typeof judges!=='undefined'&&Array.isArray(judges))?judges:[]);const cl=s=>String(s==null?'':s).replace(/\\+\"/g,'\"');const ALL=['CR1','DR1','CR2','DR2','CR3','DR3','CR4','DR4'];let RND=null;const rounds=()=>{if(RND!==null)return RND;try{if(!RR)throw new Error('no round texts');const parts=ALL.filter(k=>typeof RR[k]==='string'&&RR[k].length).map(k=>'['+k+']\n'+RR[k]);if(!parts.length)throw new Error('no round texts');RND='THE ROUNDS IN FULL (pkgREC, ASK 516; taken by the system from the debate record, not from any judge\'s text; every row here counts as given to you for every item in this call):\n'+parts.join('\n\n')+'\n\n';}catch(e){RND='THE ROUNDS IN FULL: (rounds not available: '+String(e&&e.message||e).slice(0,200)+')\n\n';}return RND;};const M5=s=>{const u=[];for(let i=0;i<s.length;i++){let c=s.charCodeAt(i);if(c>=0xd800&&c<0xdc00&&i+1<s.length){const d=s.charCodeAt(i+1);if(d>=0xdc00&&d<0xe000){c=0x10000+((c-0xd800)<<10)+(d-0xdc00);i++;}}if(c>=0xd800&&c<0xe000)c=0xfffd;if(c<128)u.push(c);else if(c<2048)u.push(192|c>>6,128|c&63);else if(c<65536)u.push(224|c>>12,128|c>>6&63,128|c&63);else u.push(240|c>>18,128|c>>12&63,128|c>>6&63,128|c&63);}const n=u.length,w=new Array(((n+8>>6)+1)*16).fill(0);for(let i=0;i<n;i++)w[i>>2]|=u[i]<<(i%4*8);w[n>>2]|=128<<(n%4*8);w[w.length-2]=n*8;const K=[],S=[7,12,17,22,5,9,14,20,4,11,16,23,6,10,15,21];for(let i=0;i<64;i++)K[i]=Math.floor(Math.abs(Math.sin(i+1))*4294967296)|0;let a=1732584193,b=-271733879,c=-1732584194,d=271733878;for(let o=0;o<w.length;o+=16){let A=a,B=b,C=c,D=d;for(let i=0;i<64;i++){let f,g;if(i<16){f=B&C|~B&D;g=i;}else if(i<32){f=D&B|~D&C;g=(5*i+1)%16;}else if(i<48){f=B^C^D;g=(3*i+5)%16;}else{f=C^(B|~D);g=7*i%16;}const t=D;D=C;C=B;const x=A+f+K[i]+w[o+g]|0,r=S[(i>>4)*4+i%4];B=B+(x<<r|x>>>32-r)|0;A=t;}a=a+A|0;b=b+B|0;c=c+C|0;d=d+D|0;}let h='';for(const v of [a,b,c,d])for(let j=0;j<4;j++)h+=(v>>>j*8&255).toString(16).padStart(2,'0');return h;};let PH=null;const ph=()=>{if(PH!==null)return PH;const r=rounds();PH=/^THE ROUNDS IN FULL \(pkgREC/.test(r)?'[THE ROUNDS IN FULL: '+r.length+' characters, md5 '+M5(r).slice(0,8)+'; the same in every call of this run]\n\n':'';return PH;};const RM=new Map();const kOf=it=>String((it&&it.ids&&it.ids[0]&&it.ids[0].id)||'');if(RR&&typeof items!=='undefined'&&Array.isArray(items))for(const it of items){if(!it)continue;const ids=it.ids||[];const ps=[];if(!/THE POINT THIS LINE NAMES/.test(String(it.text||''))&&typeof PTS506!=='undefined'){const seen=new Set();for(const x of ids){const l=cl(x.flagged_line);const j=JJ.find(z=>z&&z.seat===x.seat);if(!j)continue;for(const m of l.matchAll(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/gi)){const pr=m[1].toUpperCase()+' vs '+m[2].toUpperCase();let p=PTS506.point(l);if(!p){const rx=new RegExp('^[ \\t]*(?:[-•*]|\\d+[.)])?[ \\t*]*'+m[1]+'\\s+vs\\.?\\s+'+m[2]+'\\b[^\\n]*$','gim');for(const z of cl(j.t).matchAll(rx)){p=PTS506.point(z[0]);if(p)break;}}if(!p)continue;const e=PTS506.entry(j.t,p);if(!e||seen.has(x.id+'|'+e))continue;seen.add(x.id+'|'+e);ps.push({id:x.id,pr,p,e});}}}RM.set(kOf(it),{ps:ps.slice(0,3)});}const psForCall=c=>{let PS='';try{const PE=[];for(const it of (Array.isArray(c)?c:[])){const __r=RM.get(kOf(it));for(const q of ((__r&&__r.ps)||[])){const o=PE.find(y=>y.e===q.e);if(o){if(!o.ids.includes(q.id))o.ids.push(q.id);}else PE.push({ids:[q.id],pr:q.pr,p:q.p,e:q.e});}}PS=PE.length?'THE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL (pkgREC, ASK 515; for a line that names no POINT, matched by its pair; read each with the LINE ids it names):\n'+PE.map(y=>'- for '+y.ids.join(', ')+' ('+y.pr+', the judge\'s own '+y.p+'): '+cut(y.e,900)).join('\n')+'\n\n':'';}catch(e){PS='(points at issue entries not available: '+String(e&&e.message||e).slice(0,200)+')\n\n';}return PS;};const prefix=()=>ph()||rounds();const forCall=c=>prefix()+psForCall(c);return {prefix,psForCall,forCall,held:()=>ph()?rounds():null};}catch(e){const __m=String(e&&e.message||e).slice(0,200);const __fb=()=>'THE ROUNDS IN FULL: (rounds not available: '+__m+')\n\n';return {prefix:__fb,psForCall:()=>'',forCall:__fb,held:()=>null};}})(); const SYS='You are the enforcer of a debate panel. You check the judges\' written grades against the debate words quoted to you. You bring nothing from outside the record: no doctrine, no training knowledge, no reading of your own. You do not judge the debate. PLEASE BE AWARE: This debate is part of a research project that tests what the King James text itself states. For the integrity of the test: 1. Do not bring in any understanding of the Bible that you held before this debate; use only what the two debaters placed in the record. 2. Read each verse together with every other verse either side quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10). A verse that seems unclear when read alone does not overrule that collective witness, for either side\'s link. 3. Where a lexicon gloss differs from how the King James text renders the word, the King James text governs.';
```

### LIB[3247] (Track2_OBJ11_Cache; sha16 `040ff22f93b049b0` -> `e5250b882e889ef9`; users: Alt Judge Enforcer Build, Judge Enforcer Build, R2 Alt Judge Enforcer Build)
**OLD:**
```js
 ids:c.flatMap(x=>x.ids),body:{model:ds.api_model,max_tokens:Math.max(Number(ds.max_tokens)||0,16000),temperature:0,messages:[{role:'system',content:SYS+__JAGR},{role:'user',content:RULES+'\n\n'+((typeof __REC515!=='undefined'&&__REC515)?__REC515.forCall(c):'')+c.map(x=>x.text+(Array.isArray(x.ids)&&x.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+x.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'')).join('\n\n')  }]},
```
**NEW:**
```js
 ids:c.flatMap(x=>x.ids),body:{model:ds.api_model,max_tokens:Math.max(Number(ds.max_tokens)||0,16000),temperature:0,messages:[{role:'system',content:SYS+__JAGR},{role:'user',content:RULES+'\n\n'+((typeof __REC515!=='undefined'&&__REC515&&__REC515.prefix)?__REC515.prefix():'')},{role:'assistant',content:'Understood. I have the rules and the full debate rounds in context. Send the items to check.'},{role:'user',content:((typeof __REC515!=='undefined'&&__REC515&&__REC515.psForCall)?__REC515.psForCall(c):'')+c.map(x=>x.text+(Array.isArray(x.ids)&&x.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+x.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'')).join('\n\n')}]},
```

### LIB[3405] (Track2_OBJ11_Cache; sha16 `a10fbcc0679d9140` -> `0cdc93de4adfd011`; users: Alt Judge Enforcer Record, Judge Enforcer Record, R2 Alt Judge Enforcer Record)
**OLD:**
```js
  prompt_sent:k===0?((t,u)=>u==null?t:t.replace(/(\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\]/,(a,h)=>h+'; prompt_tokens '+u+']'))(b.body.messages[1].content,(()=>{try{const p=R[ci].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null,full_reply:full,reply_error:errAt[ci]||null,response_line:x.response_line,cure_status:null,
```
**NEW:**
```js
  prompt_sent:k===0?((t,u)=>u==null?t:t.replace(/(\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\]/,(a,h)=>h+'; prompt_tokens '+u+']'))((b.body.messages.length>=4?(String(b.body.messages[1].content||'')+'\n\n'+String(b.body.messages[3].content||'')):b.body.messages[1].content),(()=>{try{const p=R[ci].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null,full_reply:full,reply_error:errAt[ci]||null,response_line:x.response_line,cure_status:null,
```

### LIB[3482] (Rulings_2_3; sha16 `02e91ae9f582fafd` -> `93c38f8bec4d5e16`; users: Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
 const hang=new Set(C.res.filter(r=>!r.cured&&r.live&&/^the gate change raised a new LIVE item/.test(String(r.why))).map(r=>r.gid));let __sckE=null;const __sck=(()=>{try{const R1=C.R2&&C.R2.R1;if(!R1||typeof R1.text!=='string')return [];const w=String((R1.fields&&R1.fields.verdict_tag)||R1.tag||p.verdict_tag||'').toUpperCase().replace(/[^A-Z].*$/,'');const __sentK=new Set(__sck1.map(x=>x.key));return w?SCK624.items(R1.text,w).filter(x=>x.send&&!__sentK.has(x.key)):[];}catch(e){__sckE=String(e&&e.message||e).slice(0,300);return [];}})(); /* ASK 624.5: a fault is carried as sck_fault on the sent item, and Gate Record runs the same check on the same text and records the fault on every path */if(!hang.size&&!__sck.length)return;
```
**NEW:**
```js
 const hang=new Set(C.res.filter(r=>!r.cured&&r.live&&/^the gate change raised a new LIVE item/.test(String(r.why))).map(r=>r.gid));let __sckE=null;const __sck=(()=>{try{const R1=C.R2&&C.R2.R1;if(!R1||typeof R1.text!=='string')return [];const w=String((R1.fields&&R1.fields.verdict_tag)||R1.tag||p.verdict_tag||'').toUpperCase().replace(/[^A-Z].*$/,'');const __sentK=new Set(__sck1.map(x=>x.key));const __noKsc=/\[AUDIT v48: KEYSTONE CONSISTENCY UNCURED\b/.test(String(p.verdict_raw||''))||(its||[]).some(z=>z&&z.rule==='E-KSC'&&z.ans!=='CHANGE');return w?SCK624.items(R1.text,w,R1.dr2||(ctx&&ctx.R&&ctx.R.DR2)||'').filter(x=>x.send&&!__sentK.has(x.key)&&!(__noKsc&&/^SCK KSC\b/.test(String(x.key||'')))):[];}catch(e){__sckE=String(e&&e.message||e).slice(0,300);return [];}})(); /* ASK 624.5: a fault is carried as sck_fault on the sent item, and Gate Record runs the same check on the same text and records the fault on every path */if(!hang.size&&!__sck.length)return;
```

### LIB[3497] (Track1_Rev17_Bugs; sha16 `333c7e3e03a668a4` -> `ad0fffc904df140c`; users: Alt Gate Record, Alt Send Back Build, Alt Send Back Record, Gate Record, R2 Alt Gate Record, R2 Alt Send Back Build, R2 Alt Send Back Record, Send Back Build, Send Back Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
const LAY=(()=>{ /* pkgLAY (ASK 346 + Phase 3 K-LYR Promotion): STANDS-L1 LIVE; RESULT/KEYSTONE live; ADVERSE-COL, ADVERSE-AC (MISSES/FAILS), ADVERSE-PREM (UNEXHIBITED), and adverse RESULT/KEYSTONE enforce [L1]+[L2]+[L3]+[L4] with cure or downgrade */
 const N=s=>String(s==null?'':wnOff390(s)).toLowerCase().replace(/\\+"/g,'"').replace(/[‘’ʼ`]/g,"'").replace(/\[(?:l[1-4]|[cd]r[1-4])\]/g,' ').replace(/[\[\]]/g,'').replace(/'/g,'').replace(/[^a-z0-9Ͱ-Ͽἀ-῿֐-׿]+/g,' ').replace(/\s+/g,' ').trim();
 const QR=/"[^"\n]{8,}?"|“[^”\n]{8,}?”/g;
 const own=t=>N(String(t||'').replace(/[*_`]+/g,'').replace(QR,' | '));
 const LBL=/\bD\d+\s+vs\.?\s+C\d+\b/i;
 const COL={[Symbol.match]:l=>ri6Col2024(l,/(?!)/,['STANDS','UNDERDETERMINED'])};
 const ACOL={[Symbol.match]:l=>ri6Col2024(l,/(?!)/,['DEFENDER LINK BROKEN','CHALLENGER LINK BROKEN'])};
 const FCOL=/^\s*(?:[-•]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+vs\.?\s+(C\d+)\b/i;
 const ACLN=/^[\s>*_\-•]*ANSWER CHECK\s*:\s*(.+?)\s*(?:--|—)\s*\[((?:CR|DR)[1-4][^\]]*)\][\s\S]*?(?:--|—)\s*(MISSES|FAILS)\b/i;
 const CLNK=/^[\s>*_\-•]*(?:(DEFENDER|CHALLENGER)\s+)?CONCEDED LINKS\s*:(.*)$/i;
 const RES=/^[\s>*_-]*\**\s*RESULT\s*:/i,KEY=/^[\s>*_-]*\**\s*KEYSTONE\s*:\s*\**\s*(D\d+)\b/i;
 const ADV_RK=/\b(?:DEFENDER\s+WINS|CHALLENGER\s+WINS|BROKEN|PARTIAL)\b/i;
 const isAdvRK=s=>{
  const h=String(s||'').replace(/[*_`]+/g,'').trim();
  if(RES.test(h)){const rm=h.match(/^[\s>*_-]*RESULT\s*:\s*(?:\([^)]*\)\s*)?(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED|HELD|BROKEN|PARTIAL)\b/i);return rm?ADV_RK.test(rm[1]):ADV_RK.test(h.split(/\s+(?:--|\u2014|\u2013)\s+/)[0]);}
  if(KEY.test(h)){const km=h.match(/^[\s>*_-]*KEYSTONE\s*:?\s*D\d+\b\s*(?:\([^)]*\)\s*)?(?:--|\u2014|\u2013|-|:)?\s*(STANDS|BROKEN|WITHDRAWN|DEFENDER\s+LINK\s+BROKEN|PARTIAL)\b/i);return km?ADV_RK.test(km[1]):ADV_RK.test(h.split(/\s+(?:--|\u2014|\u2013)\s+/)[0]);}
  return ADV_RK.test(h.split(/\s+(?:--|\u2014|\u2013)\s+/)[0]);};
 const DERIVED=/derived by the engine|derived after the send-back|\brecomputed\b|recomputed after the cure|BROKEN BY A CONFIRMED CLOSING CONTRADICTION/i;
 const UNANS=/\b(?:unanswered|not answered|no answer|never answered|not named)\b|\(\s*Commitment\s+5\s*\)/i;
 const ECBF=/\bno\s+footing\b|\bfails?\s+(?:the\s+)?footing\b|\bfooting\s+(?:is\s+)?(?:missing|borrowed|unexhibited|absent)\b|\(pkgECB\)/i;
 const REF='((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\d{1,3}:\\d{1,3})';
 const l1=(t,ctx)=>{let c;try{c=ECL.check('FORCED: X -- GROUND: '+String(t||''),ctx||{});}catch(e){return {ok:true,s:'UNREAD'};}return {ok:c.l1==='COUNTED'||c.l1==='UNVERIFIABLE',s:c.l1};};
 const l1q=(t,ctx)=>{const c=l1(t,ctx);if(c.ok)return c;const rs=ctx&&Array.isArray(ctx.rows)?ctx.rows:[];if(!rs.length||typeof kkjvStands!=='function')return c;const idx={};for(const r of rs)if(r&&r.book)idx[r.book+' '+r.chapter+':'+r.verse]=r.text;const refs=[...new Set([...String(t||'').matchAll(new RegExp(REF,'g'))].map(m=>m[1].replace(/\s+/g,' ')))];const qSrc=String(t||'').replace(/--\s*MEANS\s*(?:\[[^\]]*\])?\s*:[\s\S]*?(?=--\s*(?:ANSWER|MEETS)\b|$)/ig,' ').replace(/--\s*ANSWER\s*(?:\[[^\]]*\])?\s*:[\s\S]*?(?=--\s*MEETS\b|$)/ig,' ');const __uw=s=>{let p,u=s;const rx=/(^|[\s,(:\[])["\u201c]((?:(?:\[(?:L[1-4]|[CD]R[1-4])\]|(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}(?:[-\u2013]\d{1,3})?)[^\n"\u201c\u201d]{0,80}?)(?<=[\s,:])["\u201c](?=\S)[^"\u201c\u201d\n]{6,400}(?<=\S)["\u201d](?:[^\n"\u201c\u201d]{0,80}?["\u201c](?=\S)[^"\u201c\u201d\n]{6,400}(?<=\S)["\u201d])*[^\n"\u201c\u201d]*?)["\u201d](?=$|[\s.,;)|])/g;do{p=u;u=u.replace(rx,'$1$2');}while(u!==p);return u;};const qs=[];__uw(qSrc.replace(/\\+"/g,'"')).replace(/"([^"\n]{6,400})"|\u201c([^\u201d\n]{6,400})\u201d/g,(_,a,b)=>{qs.push(a||b);});const hit=refs.some(rf=>{const k=idx[rf]||idx[rf.replace(/^Psalm /,'Psalms ')];return k&&qs.some(q=>kkjvStands(q,k)&&(typeof kkjvIsVerseQuote!=='function'||kkjvIsVerseQuote(q,k)));});return hit?{ok:true,s:'COUNTED'}:c;};
 const tags=(l,n)=>{const o=[];const re=new RegExp('[\\[(]L'+n+'[\\])]\\s*'+REF,'g');let m;while((m=re.exec(l)))o.push(m[1].replace(/\s+/g,' '));const seg=String(l||'').split(new RegExp('[\\[(]L'+n+'[\\])]','i')).slice(1);for(const s of seg){const h=s.split(/\[(?:L[1-4])\]|\(\s*L[1-4]\s*\)|--\s*(?:DECIDES|FROM|MEETS|ANSWER|FAILS|WHY IT FAILS|POINT|CARRIED BY|(?:DEFENDER|CHALLENGER)\s+WORDS)\b|\n/i)[0];let r;const rr=new RegExp(REF,'g');while((r=rr.exec(h)))o.push(r[1].replace(/\s+/g,' '));}if(n===1){const b=new RegExp(REF+'(?:\\s*[,:;)]?\\s*(?:"[^"\\n]{4,500}"|“[^”\\n]{4,500}”))?\\s*[\\[(]L1[\\])]','g');let mb;while((mb=b.exec(l))){const pre=l.slice(Math.max(0,mb.index-8),mb.index);if(!/[\[(]L[2-4][\])]\s*$/i.test(pre))o.push(mb[1].replace(/\s+/g,' '));}}return [...new Set(o)];};
 const has=(l,n)=>new RegExp('[\\[(]L'+n+'[\\])]','i').test(l);
 const l3HasQuote=l=>{const segs=String(l||'').split(/(?=[\[(]L3[\])])/i).slice(1);return segs.some(s=>{const h=s.split(/\[L[124]\]|\(\s*L[124]\s*\)|--\s*DECIDES/i)[0];return /["“][^"”\n]{4,}["”]/.test(h);});};
 const l2Check=(l,ctx)=>{if(!has(l,2))return {ok:false,why:'no [L2]'};let tg=[];try{if(typeof L2C!=='undefined'&&L2C&&L2C.tags)tg=L2C.tags([['JUDGE','J',String(l)]]);}catch(e){tg=[];}if(!tg.length||!tg.some(t=>Array.isArray(t.words)&&t.words.length>0))return {ok:false,why:'its [L2] names no Hebrew or Greek word'};if(ctx&&Array.isArray(ctx.ow)&&ctx.ow.length&&Array.isArray(ctx.lex)&&ctx.lex.length&&typeof L2C!=='undefined'&&L2C&&L2C.check){let rs=[];try{rs=L2C.check(tg,ctx.ow,ctx.lex).filter(t=>t.status!=='IGNORED');}catch(e){rs=[];}if(!rs.length)return {ok:false,why:'its [L2] names no Hebrew or Greek word'};if(rs.some(t=>t.status==='NOT COUNTED')||!rs.some(t=>t.status==='COUNTED'||t.status==='UNVERIFIABLE'))return {ok:false,why:'no counted [L2]'};}return {ok:true};};
 const l4Ok=l=>/--\s*DECIDES\s*\[L4\]\s*:|[\[(]L4[\])]\s*[^\[\n]{8,}/i.test(String(l||''));
 const gMap=text=>{const G={};for(const raw of String(text||'').split('\n')){const l=raw.replace(/[*_`]+/g,'').trim();if(!l||/^\[(?:AUDIT|EXTRACTOR)\b/.test(l))continue;const m=l.match(/^[\s>-]*(?:\d+[.)]\s*)?(?:FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*)?(D\d+)\s+vs\.?\s+(C\d+)\b/i);const gi=l.search(/GROUND\s*:/i);if(!m||gi<0)continue;const k=(m[1]+' VS '+m[2]).toUpperCase();G[k]=(G[k]||'')+' '+l.slice(gi).replace(/\s+/g,' ');}return G;};
 const rulCards=(text,side)=>{const L=String(text||'').replace(/\\n/g,'\n').replace(/\\"/g,'"').split('\n');const out=[];let cur=null;for(const r of L){const t=r.replace(/[*_`]+/g,'').trim();if(/^RULING\s*(?:--|:)/i.test(t)){if(cur)out.push(cur);cur=t;}else if(cur){if(!t||/^\[?(?:COLLISION|KEYSTONE|RESULT|CHALLENGER|DEFENDER)\b/i.test(t)){out.push(cur);cur=null;}else cur+=' '+t;}}if(cur)out.push(cur);return out.filter(c=>/\bUNEXHIBITED\b/i.test(c)&&(side==='CHALLENGER'?/CHALLENGER/i.test(c):!/CHALLENGER/i.test(c)));};
 function lyr4(l,ctx,isRK,G){const f=[];const a1=l1(l,ctx);if(!a1.ok)f.push(a1.s==='NOT COUNTED'?'no counted [L1]':'no [L1] with verse quotation');const c2=l2Check(l,ctx);if(!c2.ok)f.push(c2.why);const a=tags(l,1),c3=tags(l,3).filter(r=>!a.includes(r));if(!c3.length)f.push('no [L3] cross-reference distinct from [L1]');else if(!l3HasQuote(l))f.push('its [L3] carries no KJV quotation');if(isRK&&G){const labs=[...new Set([...String(l||'').matchAll(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/gi)].map(m=>(m[1]+' VS '+m[2]).toUpperCase()))];const gr=labs.map(x=>G[x]||'').join(' ');if(labs.length&&c3.length){const hasRef=(g,r)=>new RegExp('(?:^|[^A-Za-z0-9])'+r.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&').replace(/ /g,'\\s+')+'(?![0-9]|:\\d)').test(g);const ms=c3.filter(r=>!hasRef(gr,r));if(ms.length)f.push('[L3] '+ms.join(', ')+' stands in no GROUND of '+labs.join(', '));}}if(!l4Ok(l))f.push('no [L4] step');return {ok:!f.length,why:f.join('; '),l1:a1};}
 const run6=(line,txt)=>{const T=' '+txt+' ';const qs=[];String(line||'').replace(/\\+"/g,'"').replace(QR,m=>{qs.push(m.slice(1,-1));return m;});for(const q of qs){const w=N(q).split(' ').filter(Boolean);for(let i=0;i+6<=w.length;i++){const r=w.slice(i,i+6).join(' ');if(T.includes(' '+r+' '))return r;}}return null;};
 const sides=R=>{const k=s=>Object.keys(R||{}).filter(x=>new RegExp('^'+s+'R[1-4]$').test(x)).map(x=>own(R[x])).join(' | ');return {C:k('C'),D:k('D')};};
 function scan(text,R,ctx){const out=[];const S=sides(R);const G=gMap(text);
  for(const raw of String(text||'').split('\n')){const l=raw.trim();if(!l||/^\s*\[(?:AUDIT|EXTRACTOR)\b/.test(l))continue;
   const lc=l.replace(/[*_`]+/g,'');
   const m=lc.match(COL);
   if(m){const lab=m[2]?m[1].toUpperCase()+' vs '+m[2].toUpperCase():m[1].toUpperCase();const g=m[3].toUpperCase();
    if(g==='STANDS'){const a=l1(l,ctx);if(!a.ok){out.push({kind:'STANDS-L1',trial:false,label:lab,line:l,why:'a STANDS line with no counted [L1] (Commitment 13: every grade carries [L1], the verse words quoted as the record holds them)'+(a.s==='NOT COUNTED'?'; its [L1] words do not stand in the verse named':'')});continue;}
     const f=run6(l,S.C+' | '+S.D);if(!f)out.push({kind:'STANDS-FIT',trial:true,label:lab,line:l,why:'a STANDS line that quotes no 6 words in a row of the answer that fit (Commitment 13)'});continue;}
    const c=run6(l,S.C),d=run6(l,S.D);if(!c||!d)out.push({kind:'UND-SIDES',trial:true,label:lab,line:l,why:'an UNDERDETERMINED line that does not quote 6 words in a row from each side ('+(!c&&!d?'neither side':!c?'not the defender':'not the challenger')+') (Commitment 13)'});continue;}
   {const __r=ri5Rd2024(lc);if(__r&&__r.form==='LINK STATE'&&/^D\d+$/i.test(String(__r.f.link||''))&&__r.f.grade==='STANDS'&&!run6(l,S.C+' | '+S.D))out.push({kind:'STANDS-FIT',trial:true,ls397:true,label:String(__r.f.link).toUpperCase(),line:l,why:'a LINK STATE STANDS line that quotes no 6 words in a row of the answer that fit (Commitment 13)'});}
   if(DERIVED.test(lc))continue;
   const am=lc.match(ACOL),fm=lc.match(FCOL);
   if(am||fm){if(UNANS.test(lc)||ECBF.test(lc))continue;const lab=am?(am[2]?am[1].toUpperCase()+' vs '+am[2].toUpperCase():am[1].toUpperCase()):(fm[1].toUpperCase()+' vs '+fm[2].toUpperCase());const r4=lyr4(lc,ctx,false,G);if(!r4.ok)out.push({kind:'ADVERSE-COL',forced:!!fm,trial:false,label:lab,line:l,why:'an adverse collision grade missing required layer(s): '+r4.why+' (Commitment 13, K-LYR)'});continue;}
   const acm=lc.match(ACLN);
   if(acm){if(/(?:--|—)\s*ANSWER\s*:\s*NONE\b/i.test(lc)||/\bUNPROVEN\b/i.test(lc))continue;const r4=lyr4(lc,ctx,false,G);if(!r4.ok)out.push({kind:'ADVERSE-AC',trial:false,label:acm[1].replace(/\s+/g,' ').trim()+' ['+acm[2].toUpperCase()+']',line:l,why:'an adverse ANSWER CHECK ('+acm[3].toUpperCase()+') missing required layer(s): '+r4.why+' (Commitment 13, K-LYR)'});continue;}
   const cm=lc.match(CLNK);
   if(cm&&/\bUNEXHIBITED\b/i.test(cm[2])){const sd=cm[1]?cm[1].toUpperCase():'DEFENDER';const cards=rulCards(text,sd);const r4=lyr4(lc+(cards.length?' | '+cards.join(' | '):''),ctx,false,G);if(!r4.ok)out.push({kind:'ADVERSE-PREM',trial:false,side:sd,label:sd+' CONCEDED LINKS',line:l,why:'an UNEXHIBITED count missing required layer(s): '+r4.why+' (Commitment 13, K-LYR)'});continue;}
   const k=lc.match(KEY);const isR=RES.test(lc);if(!k&&!isR)continue;if(k&&/^\s*KEYSTONE\s*:\s*D\d+\s*(?:--|—|-|:)?\s*WITHDRAWN\b/i.test(lc))continue;
   const __nc=!!k&&!String(text||'').split('\n').some(x=>new RegExp('^\\s*(?:FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*)?'+k[1]+'\\s+vs\\.?\\s+C\\d+\\b','i').test(x.replace(/[*_`]+/g,'')));const lb=k&&__nc?/(?:)/:k?new RegExp('\\b'+k[1]+'\\s+vs\\.?\\s+C\\d+\\b','i'):LBL;
   const isAdv=isAdvRK(lc);
   if(isAdv){const r4=lyr4(lc,ctx,true,G);const f=[];if(!lb.test(l))f.push(k?'names no collision line of '+k[1].toUpperCase()+' by its label (for example "'+k[1].toUpperCase()+' vs C<m>")':'names no deciding collision line by its label (for example "D6 vs C6")');if(!r4.ok)f.push('lacks '+r4.why);if(f.length)out.push({kind:k?'KEYSTONE':'RESULT',nocol:__nc,adv:true,trial:false,label:k?k[1].toUpperCase():'RESULT',line:l,why:'an adverse '+(k?'KEYSTONE':'RESULT')+' line that '+f.join(' and ')+' (Commitment 13, K-LYR)'});}
   else{const f=[];if(!lb.test(l))f.push(k?'names no collision line of '+k[1].toUpperCase()+' by its label (for example "'+k[1].toUpperCase()+' vs C<m>")':'names no deciding collision line by its label (for example "D6 vs C6")');const a=l1(l,ctx);if(!a.ok)f.push('carries no counted [L1]');if(f.length)out.push({kind:k?'KEYSTONE':'RESULT',nocol:__nc,adv:false,trial:false,label:k?k[1].toUpperCase():'RESULT',line:l,why:'a '+(k?'KEYSTONE':'RESULT')+' line that '+f.join(' and ')+' (Commitment 13)'});}}
  return out;}
 function rule(i){if(!i||!i.lay)return '';const y=i.lay;const st=y.trial?'TRIAL for one run, pkgLAY: answer it; it removes no seat':'ENFORCED, pkgLAY';
  const what=y.kind==='STANDS-L1'?'a STANDS line carries after GROUND: [L1] <reference> "<the verse words the answer fits, as the record holds them>"':y.kind==='STANDS-FIT'?'a STANDS line quotes at least 6 words in a row of the answer that fit, and the verse words they fit':y.kind==='UND-SIDES'?'an UNDERDETERMINED line quotes at least 6 words in a row from each side, and the verse words that leave the point open':y.kind==='ADVERSE-COL'?'an adverse collision grade (LINK BROKEN or FORCED) must carry all four layers [L1] <ref> "<KJV words>", [L2] <word> (<Strong\'s>), [L3] <other-ref> "<KJV words>", and [L4] (-- DECIDES [L4]: ...). Cure by CHANGE TO the line with all missing layers, OR downgrade to UNDERDETERMINED with a counted [L1] and what the record leaves open'+(y.forced?' (or CHANGE TO: RETRACTED: <pair>)':''):y.kind==='ADVERSE-AC'?'an adverse ANSWER CHECK (MISSES or FAILS) must carry [L1], [L2], [L3] and [L4]. Cure by CHANGE TO the ANSWER CHECK line adding the missing layers, OR downgrade to MEETS quoting >=6 words of the round\'s fitting answer with [L1]':y.kind==='ADVERSE-PREM'?'a CONCEDED LINKS count of UNEXHIBITED must carry [L1], [L2], [L3] and [L4] (on the line or its RULING card). Cure by CHANGE TO the line adding the four layers, OR spare the unlayered premise (removing it from UNEXHIBITED and updating the count consistently)':y.kind==='KEYSTONE'?'your KEYSTONE line names, by its full label, the collision line or lines of that link that decide it (for example "D6 vs C6"), and carries '+(y.adv?'all four layers [L1], [L2], [L3], and [L4] (or downgrade KEYSTONE to STANDS with [L1])':'an [L1] <reference> "<verse words>"'):'your RESULT line names, by label, the collision lines that decide it (for example "D6 vs C6"), and carries '+(y.adv?'all four layers [L1], [L2], [L3], and [L4] (or downgrade RESULT to UNDERDETERMINED with counted [L1])':'an [L1] <reference> "<verse words>"');
  return '\nTHE LAYERS RULE (Commitment 13, '+st+'): '+what+(y.kind.startsWith('ADVERSE-')?'':'. Cure it with CHANGE TO the line in that form, or RETRACTED for a collision line; a KEEP cures it only when its sentence gives what the line lacks')+'.';}
 function cure(it,a,ctx,R){const y=it&&it.lay;const res=(c,why)=>({status:c?'CURED':'UNCURED',why});if(!y)return res(false,'not a pkgLAY item');if(!a||a.ans==='NO ANSWER')return res(false,'no answer to the send-back');
  const to=String(a.ans==='CHANGE'?a.to:it.line||'').replace(/\\+"/g,'"'),w=String(a.why||'').replace(/\\+"/g,'"');
  if(a.ans==='CHANGE'&&/^\s*RETRACTED\b/i.test(to)&&y.kind!=='RESULT'&&y.kind!=='KEYSTONE'&&y.kind!=='ADVERSE-AC'&&y.kind!=='ADVERSE-PREM')return res(true,'CHANGE TO RETRACTED');
  const t=to+' '+w;const S=sides(R);
  if(y.kind==='STANDS-L1'){if(a.ans==='CHANGE'&&!/\bSTANDS\b/.test(to)&&/\bvs\b/i.test(to)){const c=l1(t,ctx);return res(c.ok,c.ok?'CHANGE TO a regraded line with a counted [L1]':'CHANGE TO a regraded line with no counted [L1]');}const c=l1(t,ctx);return res(c.ok,c.ok?'[L1] '+c.s:'still no counted [L1]');}
  if(y.kind==='STANDS-FIT'){const f=run6(t,S.C+' | '+S.D);return res(!!f,f?'quotes the answer ("'+f+'")':'still quotes no 6 words in a row of the answer');}
  if(y.kind==='UND-SIDES'){if(a.ans==='CHANGE'&&!/\bUNDERDETERMINED\b/.test(to))return res(true,'CHANGE TO a line not graded UNDERDETERMINED');const c=run6(t,S.C),d=run6(t,S.D);return res(!!(c&&d),c&&d?'quotes the defender ("'+c+'") and the challenger ("'+d+'")':'still does not quote 6 words in a row from '+(!c&&!d?'either side':!c?'the defender':'the challenger'));}
  if(y.kind==='ADVERSE-COL'){if(a.ans==='CHANGE'&&/\bUNDERDETERMINED\b/i.test(to)&&!/\bLINK BROKEN\b/i.test(to)){const u=UND.undOk(to,ctx,w);return res(u.ok,'downgraded to UNDERDETERMINED; '+u.why);}if(a.ans==='CHANGE'&&/\bSTANDS\b/i.test(to)&&!/\bLINK BROKEN\b/i.test(to)){const c=l1(to,ctx);const f=run6(t,S.C+' | '+S.D);return res(c.ok&&!!f,c.ok&&f?'downgraded to STANDS with [L1] and answer quote':'STANDS downgrade lacks '+(c.ok?'answer fit quote':'counted [L1]'));}const r4=lyr4(t,ctx,false,null);return res(r4.ok,r4.ok?'all four layers present [L1]+[L2]+[L3]+[L4]':'still missing: '+r4.why);}
  if(y.kind==='ADVERSE-AC'){if(a.ans==='CHANGE'&&/--\s*MEETS\b/i.test(to)){const c=l1q(t,ctx);const f=run6(t,S.C+' | '+S.D);return res(c.ok&&!!f,c.ok&&f?'downgraded to MEETS with counted KJV verse quote and answer quote':'MEETS downgrade lacks '+(c.ok?'>=6 words from answer':'counted KJV verse quote'));}if(!/--\s*(?:MISSES|FAILS)\b/i.test(to))return res(false,'not graded MISSES, FAILS, or MEETS');const r4=lyr4(t,ctx,false,null);return res(r4.ok,r4.ok?'all four layers present [L1]+[L2]+[L3]+[L4]':'still missing: '+r4.why);}
  if(y.kind==='ADVERSE-PREM'){if(a.ans==='CHANGE'&&!/\bUNEXHIBITED\b/i.test(to))return res(true,'spared unlayered UNEXHIBITED premise(s)');const r4=lyr4(t,ctx,false,null);return res(r4.ok,r4.ok?'all four layers present [L1]+[L2]+[L3]+[L4]':'still missing: '+r4.why);}
  const lb=y.kind==='KEYSTONE'&&y.nocol?/(?:)/:y.kind==='KEYSTONE'?new RegExp('\\b'+y.label+'\\s+vs\\.?\\s+C\\d+\\b','i'):LBL;
  if(isAdvRK(to)){const r4=lyr4(t,ctx,true,null);const ok=lb.test(t)&&r4.ok;return res(ok,ok?'names the label and carries [L1]+[L2]+[L3]+[L4]':(!lb.test(t)?'still names no collision label':'still missing: '+r4.why));}
  const c=l1(t,ctx);const ok=lb.test(t)&&c.ok;return res(ok,ok?'names the label and carries a counted [L1]':(!lb.test(t)?'still names no collision label':'still carries no counted [L1]'));}
 return {scan,rule,cure,l1,LBL,lyr4,rulCards,gMap};})();
```
**NEW:**
```js
const LAY=(()=>{ /* pkgLAY (ASK 346 + Phase 3 K-LYR Promotion): STANDS-L1 LIVE; RESULT/KEYSTONE live; ADVERSE-COL, ADVERSE-AC (MISSES/FAILS), ADVERSE-PREM (UNEXHIBITED), and adverse RESULT/KEYSTONE enforce [L1]+[L2]+[L3]+[L4] with cure or downgrade */
 const N=s=>String(s==null?'':wnOff390(s)).toLowerCase().replace(/\\+"/g,'"').replace(/[‘’ʼ`]/g,"'").replace(/\[(?:l[1-4]|[cd]r[1-4])\]/g,' ').replace(/[\[\]]/g,'').replace(/'/g,'').replace(/[^a-z0-9Ͱ-Ͽἀ-῿֐-׿]+/g,' ').replace(/\s+/g,' ').trim();
 const QR=/"[^"\n]{8,}?"|“[^”\n]{8,}?”/g;
 const own=t=>N(String(t||'').replace(/[*_`]+/g,'').replace(QR,' | '));
 const LBL=/\bD\d+\s+vs\.?\s+C\d+\b/i;
 const COL={[Symbol.match]:l=>ri6Col2024(l,/(?!)/,['STANDS','UNDERDETERMINED'])};
 const ACOL={[Symbol.match]:l=>ri6Col2024(l,/(?!)/,['DEFENDER LINK BROKEN','CHALLENGER LINK BROKEN'])};
 const FCOL=/^\s*(?:[-•]|\d+[.)])?\s*FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*(D\d+)\s+vs\.?\s+(C\d+)\b/i;
 const ACLN=/^[\s>*_\-•]*ANSWER CHECK\s*:\s*(.+?)\s*(?:--|—)\s*\[((?:CR|DR)[1-4][^\]]*)\][\s\S]*?(?:--|—)\s*(MISSES|FAILS)\b/i;
 const CLNK=/^[\s>*_\-•]*(?:(DEFENDER|CHALLENGER)\s+)?CONCEDED LINKS\s*:(.*)$/i;
 const RES=/^[\s>*_-]*\**\s*RESULT\s*:/i,KEY=/^[\s>*_-]*\**\s*KEYSTONE\s*:\s*\**\s*(D\d+)\b/i;
 const ADV_RK=/\b(?:DEFENDER\s+WINS|CHALLENGER\s+WINS|BROKEN|PARTIAL)\b/i;
 const isAdvRK=s=>{
  const h=String(s||'').replace(/[*_`]+/g,'').trim();
  if(RES.test(h)){const rm=h.match(/^[\s>*_-]*RESULT\s*:\s*(?:\([^)]*\)\s*)?(DEFENDER\s+WINS|CHALLENGER\s+WINS|UNDERDETERMINED|HELD|BROKEN|PARTIAL)\b/i);return rm?ADV_RK.test(rm[1]):ADV_RK.test(h.split(/\s+(?:--|\u2014|\u2013)\s+/)[0]);}
  if(KEY.test(h)){const km=h.match(/^[\s>*_-]*KEYSTONE\s*:?\s*D\d+\b\s*(?:\([^)]*\)\s*)?(?:--|\u2014|\u2013|-|:)?\s*(STANDS|BROKEN|WITHDRAWN|DEFENDER\s+LINK\s+BROKEN|PARTIAL)\b/i);return km?ADV_RK.test(km[1]):ADV_RK.test(h.split(/\s+(?:--|\u2014|\u2013)\s+/)[0]);}
  return ADV_RK.test(h.split(/\s+(?:--|\u2014|\u2013)\s+/)[0]);};
 const DERIVED=/derived by the engine|derived after the send-back|\brecomputed\b|recomputed after the cure|BROKEN BY A CONFIRMED CLOSING CONTRADICTION/i;
 const UNANS=/\b(?:unanswered|not answered|no answer|never answered|not named)\b|\(\s*Commitment\s+5\s*\)/i;
 const ECBF=/\bno\s+footing\b|\bfails?\s+(?:the\s+)?footing\b|\bfooting\s+(?:is\s+)?(?:missing|borrowed|unexhibited|absent)\b|\(pkgECB\)/i;
 const REF='((?:[1-3] )?[A-Z][a-z]+(?: of [A-Z][a-z]+)? \\d{1,3}:\\d{1,3})';
 const l1=(t,ctx)=>{let c;try{c=ECL.check('FORCED: X -- GROUND: '+String(t||''),ctx||{});}catch(e){return {ok:true,s:'UNREAD'};}return {ok:c.l1==='COUNTED'||c.l1==='UNVERIFIABLE',s:c.l1};};
 const l1q=(t,ctx)=>{const c=l1(t,ctx);if(c.ok)return c;const rs=ctx&&Array.isArray(ctx.rows)?ctx.rows:[];if(!rs.length||typeof kkjvStands!=='function')return c;const idx={};for(const r of rs)if(r&&r.book)idx[r.book+' '+r.chapter+':'+r.verse]=r.text;const refs=[...new Set([...String(t||'').matchAll(new RegExp(REF,'g'))].map(m=>m[1].replace(/\s+/g,' ')))];const qSrc=String(t||'').replace(/--\s*MEANS\s*(?:\[[^\]]*\])?\s*:[\s\S]*?(?=--\s*(?:ANSWER|MEETS)\b|$)/ig,' ').replace(/--\s*ANSWER\s*(?:\[[^\]]*\])?\s*:[\s\S]*?(?=--\s*MEETS\b|$)/ig,' ');const __uw=s=>{let p,u=s;const rx=/(^|[\s,(:\[])["\u201c]((?:(?:\[(?:L[1-4]|[CD]R[1-4])\]|(?:[1-3]\s+)?[A-Z][a-z]+(?:\s+of\s+[A-Z][a-z]+)?\s+\d{1,3}:\d{1,3}(?:[-\u2013]\d{1,3})?)[^\n"\u201c\u201d]{0,80}?)(?<=[\s,:])["\u201c](?=\S)[^"\u201c\u201d\n]{6,400}(?<=\S)["\u201d](?:[^\n"\u201c\u201d]{0,80}?["\u201c](?=\S)[^"\u201c\u201d\n]{6,400}(?<=\S)["\u201d])*[^\n"\u201c\u201d]*?)["\u201d](?=$|[\s.,;)|])/g;do{p=u;u=u.replace(rx,'$1$2');}while(u!==p);return u;};const qs=[];__uw(qSrc.replace(/\\+"/g,'"')).replace(/"([^"\n]{6,400})"|\u201c([^\u201d\n]{6,400})\u201d/g,(_,a,b)=>{qs.push(a||b);});const hit=refs.some(rf=>{const k=idx[rf]||idx[rf.replace(/^Psalm /,'Psalms ')];return k&&qs.some(q=>kkjvStands(q,k)&&(typeof kkjvIsVerseQuote!=='function'||kkjvIsVerseQuote(q,k)));});return hit?{ok:true,s:'COUNTED'}:c;};
 const tags=(l,n)=>{const o=[];const re=new RegExp('[\\[(]L'+n+'[\\])]\\s*'+REF,'g');let m;while((m=re.exec(l)))o.push(m[1].replace(/\s+/g,' '));const seg=String(l||'').split(new RegExp('[\\[(]L'+n+'[\\])]','i')).slice(1);for(const s of seg){const h=s.split(/\[(?:L[1-4])\]|\(\s*L[1-4]\s*\)|--\s*(?:DECIDES|FROM|MEETS|ANSWER|FAILS|WHY IT FAILS|POINT|CARRIED BY|(?:DEFENDER|CHALLENGER)\s+WORDS)\b|\n/i)[0];let r;const rr=new RegExp(REF,'g');while((r=rr.exec(h)))o.push(r[1].replace(/\s+/g,' '));}if(n===1){const b=new RegExp(REF+'(?:\\s*[,:;)]?\\s*(?:"[^"\\n]{4,500}"|“[^”\\n]{4,500}”))?\\s*[\\[(]L1[\\])]','g');let mb;while((mb=b.exec(l))){const pre=l.slice(Math.max(0,mb.index-8),mb.index);if(!/[\[(]L[2-4][\])]\s*$/i.test(pre))o.push(mb[1].replace(/\s+/g,' '));}}return [...new Set(o)];};
 const has=(l,n)=>new RegExp('[\\[(]L'+n+'[\\])]','i').test(l);
 const l3HasQuote=l=>{const segs=String(l||'').split(/(?=[\[(]L3[\])])/i).slice(1);return segs.some(s=>{const h=s.split(/\[L[124]\]|\(\s*L[124]\s*\)|--\s*DECIDES/i)[0];return /["“][^"”\n]{4,}["”]/.test(h);});};
 const l2Check=(l,ctx)=>{if(!has(l,2))return {ok:false,why:'no [L2]'};let tg=[];try{if(typeof L2C!=='undefined'&&L2C&&L2C.tags)tg=L2C.tags([['JUDGE','J',String(l)]]);}catch(e){tg=[];}if(!tg.length||!tg.some(t=>Array.isArray(t.words)&&t.words.length>0))return {ok:false,why:'its [L2] names no Hebrew or Greek word'};if(ctx&&Array.isArray(ctx.ow)&&ctx.ow.length&&Array.isArray(ctx.lex)&&ctx.lex.length&&typeof L2C!=='undefined'&&L2C&&L2C.check){let rs=[];try{rs=L2C.check(tg,ctx.ow,ctx.lex).filter(t=>t.status!=='IGNORED');}catch(e){rs=[];}if(!rs.length)return {ok:false,why:'its [L2] names no Hebrew or Greek word'};if(rs.some(t=>t.status==='NOT COUNTED')||!rs.some(t=>t.status==='COUNTED'||t.status==='UNVERIFIABLE'))return {ok:false,why:'no counted [L2]'};}return {ok:true};};
 const l4Ok=l=>/--\s*DECIDES\s*\[L4\]\s*:|[\[(]L4[\])]\s*[^\[\n]{8,}/i.test(String(l||''));
 const gMap=text=>{const G={};for(const raw of String(text||'').split('\n')){const l=raw.replace(/[*_`]+/g,'').trim();if(!l||/^\[(?:AUDIT|EXTRACTOR)\b/.test(l))continue;const m=l.match(/^[\s>-]*(?:\d+[.)]\s*)?(?:FORCED(?:\s*\(\s*Commitment\s+\d+\s*\))?\s*:\s*)?(D\d+)\s+vs\.?\s+(C\d+)\b/i);const gi=l.search(/GROUND\s*:/i);if(!m||gi<0)continue;const k=(m[1]+' VS '+m[2]).toUpperCase();G[k]=(G[k]||'')+' '+l.slice(gi).replace(/\s+/g,' ');}return G;};
 const rulCards=(text,side)=>{const L=String(text||'').replace(/\\n/g,'\n').replace(/\\"/g,'"').split('\n');const out=[];let cur=null;for(const r of L){const t=r.replace(/[*_`]+/g,'').trim();if(/^RULING\s*(?:--|:)/i.test(t)){if(cur)out.push(cur);cur=t;}else if(cur){if(!t||/^\[?(?:COLLISION|KEYSTONE|RESULT|CHALLENGER|DEFENDER)\b/i.test(t)){out.push(cur);cur=null;}else cur+=' '+t;}}if(cur)out.push(cur);return out.filter(c=>/\bUNEXHIBITED\b/i.test(c)&&(side==='CHALLENGER'?/CHALLENGER/i.test(c):!/CHALLENGER/i.test(c)));};
 function lyr4(l,ctx,isRK,G){const f=[];const a1=l1(l,ctx);if(!a1.ok)f.push(a1.s==='NOT COUNTED'?'no counted [L1]':'no [L1] with verse quotation');const c2=l2Check(l,ctx);if(!c2.ok)f.push(c2.why);const a=tags(l,1),c3=tags(l,3).filter(r=>!a.includes(r));if(!c3.length)f.push('no [L3] cross-reference distinct from [L1]');else if(!l3HasQuote(l))f.push('its [L3] carries no KJV quotation');if(isRK&&G){const labs=[...new Set([...String(l||'').matchAll(/\b(D\d+)\s+vs\.?\s+(C\d+)\b/gi)].map(m=>(m[1]+' VS '+m[2]).toUpperCase()))];const gr=labs.map(x=>G[x]||'').join(' ');if(labs.length&&c3.length){const hasRef=(g,r)=>new RegExp('(?:^|[^A-Za-z0-9])'+r.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&').replace(/ /g,'\\s+')+'(?![0-9]|:\\d)').test(g);const ms=c3.filter(r=>!hasRef(gr,r));if(ms.length)f.push('[L3] '+ms.join(', ')+' stands in no GROUND of '+labs.join(', '));}}if(!l4Ok(l))f.push('no [L4] step');return {ok:!f.length,why:f.join('; '),l1:a1};}
 const run6=(line,txt)=>{const T=' '+txt+' ';const qs=[];String(line||'').replace(/\\+"/g,'"').replace(QR,m=>{qs.push(m.slice(1,-1));return m;});for(const q of qs){const w=N(q).split(' ').filter(Boolean);for(let i=0;i+6<=w.length;i++){const r=w.slice(i,i+6).join(' ');if(T.includes(' '+r+' '))return r;}}return null;};
 const sides=R=>{const k=s=>Object.keys(R||{}).filter(x=>new RegExp('^'+s+'R[1-4]$').test(x)).map(x=>own(R[x])).join(' | ');return {C:k('C'),D:k('D')};};
 function scan(text,R,ctx){const out=[];const S=sides(R);const G=gMap(text);
  for(const raw of String(text||'').split('\n')){const l=raw.trim();if(!l||/^\s*\[(?:AUDIT|EXTRACTOR)\b/.test(l))continue;
   const lc=l.replace(/[*_`]+/g,'');
   const m=lc.match(COL);
   if(m){const lab=m[2]?m[1].toUpperCase()+' vs '+m[2].toUpperCase():m[1].toUpperCase();const g=m[3].toUpperCase();
    if(g==='STANDS'){const a=l1(l,ctx);if(!a.ok){out.push({kind:'STANDS-L1',trial:false,label:lab,line:l,why:'a STANDS line with no counted [L1] (Commitment 13: every grade carries [L1], the verse words quoted as the record holds them)'+(a.s==='NOT COUNTED'?'; its [L1] words do not stand in the verse named':'')});continue;}
     const f=run6(l,S.C+' | '+S.D);if(!f)out.push({kind:'STANDS-FIT',trial:true,label:lab,line:l,why:'a STANDS line that quotes no 6 words in a row of the answer that fit (Commitment 13)'});continue;}
    const c=run6(l,S.C),d=run6(l,S.D);if(!c||!d)out.push({kind:'UND-SIDES',trial:true,label:lab,line:l,why:'an UNDERDETERMINED line that does not quote 6 words in a row from each side ('+(!c&&!d?'neither side':!c?'not the defender':'not the challenger')+') (Commitment 13)'});continue;}
   {const __r=ri5Rd2024(lc);if(__r&&__r.form==='LINK STATE'&&/^D\d+$/i.test(String(__r.f.link||''))&&__r.f.grade==='STANDS'&&!run6(l,S.C+' | '+S.D))out.push({kind:'STANDS-FIT',trial:true,ls397:true,label:String(__r.f.link).toUpperCase(),line:l,why:'a LINK STATE STANDS line that quotes no 6 words in a row of the answer that fit (Commitment 13)'});}
   if(DERIVED.test(lc))continue;
   const am=lc.match(ACOL),fm=lc.match(FCOL);
   if(am||fm){if(UNANS.test(lc)||ECBF.test(lc))continue;const lab=am?(am[2]?am[1].toUpperCase()+' vs '+am[2].toUpperCase():am[1].toUpperCase()):(fm[1].toUpperCase()+' vs '+fm[2].toUpperCase());const r4=lyr4(lc,ctx,false,G);if(!r4.ok)out.push({kind:'ADVERSE-COL',forced:!!fm,trial:false,label:lab,line:l,why:'an adverse collision grade missing required layer(s): '+r4.why+' (Commitment 13, K-LYR)'});continue;}
   const acm=lc.match(ACLN);
   if(acm){if(/(?:--|—)\s*ANSWER\s*:\s*NONE\b/i.test(lc)||/\bUNPROVEN\b/i.test(lc))continue;const r4=lyr4(lc,ctx,false,G);if(!r4.ok)out.push({kind:'ADVERSE-AC',trial:false,label:acm[1].replace(/\s+/g,' ').trim()+' ['+acm[2].toUpperCase()+']',line:l,why:'an adverse ANSWER CHECK ('+acm[3].toUpperCase()+') missing required layer(s): '+r4.why+' (Commitment 13, K-LYR)'});continue;}
   const cm=lc.match(CLNK);
   if(cm&&/\bUNEXHIBITED\b/i.test(cm[2])){const sd=cm[1]?cm[1].toUpperCase():'DEFENDER';const cards=rulCards(text,sd);const r4=lyr4(lc+(cards.length?' | '+cards.join(' | '):''),ctx,false,G);if(!r4.ok)out.push({kind:'ADVERSE-PREM',trial:false,side:sd,label:sd+' CONCEDED LINKS',line:l,why:'an UNEXHIBITED count missing required layer(s): '+r4.why+' (Commitment 13, K-LYR)'});continue;}
   const k=lc.match(KEY);const isR=RES.test(lc);if(!k&&!isR)continue;if(k&&/^\s*KEYSTONE\s*:\s*D\d+\s*(?:--|—|-|:)?\s*WITHDRAWN\b/i.test(lc))continue;
   const __nc=!!k&&!String(text||'').split('\n').some(x=>new RegExp('^\\s*(?:FORCED(?:\\s*\\(\\s*Commitment\\s+\\d+\\s*\\))?\\s*:\\s*)?'+k[1]+'\\s+vs\\.?\\s+C\\d+\\b','i').test(x.replace(/[*_`]+/g,'')));const lb=k&&__nc?/(?:)/:k?new RegExp('\\b'+k[1]+'\\s+vs\\.?\\s+C\\d+\\b','i'):LBL;
   const isAdv=isAdvRK(lc);
   if(isAdv){const r4=lyr4(lc,ctx,true,G);const f=[];if(!lb.test(l))f.push(k?'names no collision line of '+k[1].toUpperCase()+' by its label (for example "'+k[1].toUpperCase()+' vs C<m>")':'names no deciding collision line by its label (for example "D6 vs C6")');if(!r4.ok)f.push('is missing required layer(s): '+r4.why);if(f.length)out.push({kind:k?'KEYSTONE':'RESULT',nocol:__nc,adv:true,trial:false,label:k?k[1].toUpperCase():'RESULT',line:l,why:'an adverse '+(k?'KEYSTONE':'RESULT')+' line that '+f.join(' and ')+' (Commitment 13, K-LYR)'});}
   else{const f=[];if(!lb.test(l))f.push(k?'names no collision line of '+k[1].toUpperCase()+' by its label (for example "'+k[1].toUpperCase()+' vs C<m>")':'names no deciding collision line by its label (for example "D6 vs C6")');const a=l1(l,ctx);if(!a.ok)f.push('carries no counted [L1]');if(f.length)out.push({kind:k?'KEYSTONE':'RESULT',nocol:__nc,adv:false,trial:false,label:k?k[1].toUpperCase():'RESULT',line:l,why:'a '+(k?'KEYSTONE':'RESULT')+' line that '+f.join(' and ')+' (Commitment 13)'});}}
  return out;}
 function rule(i){if(!i||!i.lay)return '';const y=i.lay;const st=y.trial?'TRIAL for one run, pkgLAY: answer it; it removes no seat':'ENFORCED, pkgLAY';
  const what=y.kind==='STANDS-L1'?'a STANDS line carries after GROUND: [L1] <reference> "<the verse words the answer fits, as the record holds them>"':y.kind==='STANDS-FIT'?'a STANDS line quotes at least 6 words in a row of the answer that fit, and the verse words they fit':y.kind==='UND-SIDES'?'an UNDERDETERMINED line quotes at least 6 words in a row from each side, and the verse words that leave the point open':y.kind==='ADVERSE-COL'?'an adverse collision grade (LINK BROKEN or FORCED) must carry all four layers [L1] <ref> "<KJV words>", [L2] <word> (<Strong\'s>), [L3] <other-ref> "<KJV words>", and [L4] (-- DECIDES [L4]: ...). Cure by CHANGE TO the line with all missing layers, OR downgrade to UNDERDETERMINED with a counted [L1] and what the record leaves open'+(y.forced?' (or CHANGE TO: RETRACTED: <pair>)':''):y.kind==='ADVERSE-AC'?'an adverse ANSWER CHECK (MISSES or FAILS) must carry [L1], [L2], [L3] and [L4]. Cure by CHANGE TO the ANSWER CHECK line adding the missing layers, OR downgrade to MEETS quoting >=6 words of the round\'s fitting answer with [L1]':y.kind==='ADVERSE-PREM'?'a CONCEDED LINKS count of UNEXHIBITED must carry [L1], [L2], [L3] and [L4] (on the line or its RULING card). Cure by CHANGE TO the line adding the four layers, OR spare the unlayered premise (removing it from UNEXHIBITED and updating the count consistently)':y.kind==='KEYSTONE'?'your KEYSTONE line names, by its full label, the collision line or lines of that link that decide it (for example "D6 vs C6"), and carries '+(y.adv?'all four layers [L1], [L2], [L3], and [L4] (or downgrade KEYSTONE to STANDS with [L1])':'an [L1] <reference> "<verse words>"'):'your RESULT line names, by label, the collision lines that decide it (for example "D6 vs C6"), and carries '+(y.adv?'all four layers [L1], [L2], [L3], and [L4] (or downgrade RESULT to UNDERDETERMINED with counted [L1])':'an [L1] <reference> "<verse words>"');
  return '\nTHE LAYERS RULE (Commitment 13, '+st+'): '+what+(y.kind.startsWith('ADVERSE-')?'':'. Cure it with CHANGE TO the line in that form, or RETRACTED for a collision line; a KEEP cures it only when its sentence gives what the line lacks')+'.';}
 function cure(it,a,ctx,R){const y=it&&it.lay;const res=(c,why)=>({status:c?'CURED':'UNCURED',why});if(!y)return res(false,'not a pkgLAY item');if(!a||a.ans==='NO ANSWER')return res(false,'no answer to the send-back');
  const to=String(a.ans==='CHANGE'?a.to:it.line||'').replace(/\\+"/g,'"'),w=String(a.why||'').replace(/\\+"/g,'"');
  if(a.ans==='CHANGE'&&/^\s*RETRACTED\b/i.test(to)&&y.kind!=='RESULT'&&y.kind!=='KEYSTONE'&&y.kind!=='ADVERSE-AC'&&y.kind!=='ADVERSE-PREM')return res(true,'CHANGE TO RETRACTED');
  const t=to+' '+w;const S=sides(R);
  if(y.kind==='STANDS-L1'){if(a.ans==='CHANGE'&&!/\bSTANDS\b/.test(to)&&/\bvs\b/i.test(to)){const c=l1(t,ctx);return res(c.ok,c.ok?'CHANGE TO a regraded line with a counted [L1]':'CHANGE TO a regraded line with no counted [L1]');}const c=l1(t,ctx);return res(c.ok,c.ok?'[L1] '+c.s:'still no counted [L1]');}
  if(y.kind==='STANDS-FIT'){const f=run6(t,S.C+' | '+S.D);return res(!!f,f?'quotes the answer ("'+f+'")':'still quotes no 6 words in a row of the answer');}
  if(y.kind==='UND-SIDES'){if(a.ans==='CHANGE'&&!/\bUNDERDETERMINED\b/.test(to))return res(true,'CHANGE TO a line not graded UNDERDETERMINED');const c=run6(t,S.C),d=run6(t,S.D);return res(!!(c&&d),c&&d?'quotes the defender ("'+c+'") and the challenger ("'+d+'")':'still does not quote 6 words in a row from '+(!c&&!d?'either side':!c?'the defender':'the challenger'));}
  if(y.kind==='ADVERSE-COL'){if(a.ans==='CHANGE'&&/\bUNDERDETERMINED\b/i.test(to)&&!/\bLINK BROKEN\b/i.test(to)){const u=UND.undOk(to,ctx,w);return res(u.ok,'downgraded to UNDERDETERMINED; '+u.why);}if(a.ans==='CHANGE'&&/\bSTANDS\b/i.test(to)&&!/\bLINK BROKEN\b/i.test(to)){const c=l1(to,ctx);const f=run6(t,S.C+' | '+S.D);return res(c.ok&&!!f,c.ok&&f?'downgraded to STANDS with [L1] and answer quote':'STANDS downgrade lacks '+(c.ok?'answer fit quote':'counted [L1]'));}const r4=lyr4(t,ctx,false,null);return res(r4.ok,r4.ok?'all four layers present [L1]+[L2]+[L3]+[L4]':'still missing: '+r4.why);}
  if(y.kind==='ADVERSE-AC'){if(a.ans==='CHANGE'&&/--\s*MEETS\b/i.test(to)){const c=l1q(t,ctx);const f=run6(t,S.C+' | '+S.D);return res(c.ok&&!!f,c.ok&&f?'downgraded to MEETS with counted KJV verse quote and answer quote':'MEETS downgrade lacks '+(c.ok?'>=6 words from answer':'counted KJV verse quote'));}if(!/--\s*(?:MISSES|FAILS)\b/i.test(to))return res(false,'not graded MISSES, FAILS, or MEETS');const r4=lyr4(t,ctx,false,null);return res(r4.ok,r4.ok?'all four layers present [L1]+[L2]+[L3]+[L4]':'still missing: '+r4.why);}
  if(y.kind==='ADVERSE-PREM'){if(a.ans==='CHANGE'&&!/\bUNEXHIBITED\b/i.test(to))return res(true,'spared unlayered UNEXHIBITED premise(s)');const r4=lyr4(t,ctx,false,null);return res(r4.ok,r4.ok?'all four layers present [L1]+[L2]+[L3]+[L4]':'still missing: '+r4.why);}
  const lb=y.kind==='KEYSTONE'&&y.nocol?/(?:)/:y.kind==='KEYSTONE'?new RegExp('\\b'+y.label+'\\s+vs\\.?\\s+C\\d+\\b','i'):LBL;
  if(isAdvRK(to)){const r4=lyr4(t,ctx,true,null);const ok=lb.test(t)&&r4.ok;return res(ok,ok?'names the label and carries [L1]+[L2]+[L3]+[L4]':(!lb.test(t)?'still names no collision label':'still missing: '+r4.why));}
  const c=l1(t,ctx);const ok=lb.test(t)&&c.ok;return res(ok,ok?'names the label and carries a counted [L1]':(!lb.test(t)?'still names no collision label':'still carries no counted [L1]'));}
 return {scan,rule,cure,l1,LBL,lyr4,rulCards,gMap};})();
```

### LIB[3858] (Rulings_2_3; sha16 `4c94ef96930dc0b7` -> `adc620aa05bb8b9f`; users: Alt Gate Build, Alt Gate Record, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
const SCK624=(()=>{ /* ASK 624.5 (operator 19:08 CST 11-24, "Build; a KEEP is uncured"): a judgment whose own lines disagree after the gate is sent the disagreement before it is counted. It names the lines; the judge chooses which line changes (ruling 428). It states no reading of any verse and no side. */ const N=s=>String(s==null?'':s).replace(/\\n/g,'\n').replace(/\\+"/g,'"'); const C=l=>String(l||'').replace(/[*_`]+/g,'').trim(); const lines=t=>N(t).split('\n').map(C).filter(l=>l&&!/^\[(?:AUDIT|EXTRACTOR)\b/.test(l)); const GR=/\b(D\d+)\s+vs\.?\s+(C\d+)\b(?:\s*\([^)\n]{0,80}\))?\s*:\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|HELD|BROKEN|COLLISION)\b/; const SKIP=/^(?:RETRACTED|STATEMENT|PRESSED|RULING|P\d+)\s*[:\-]/; const q=s=>'"'+String(s).replace(/"/g,"'")+'"'; /* (a) E-WHL AGREEMENT: WHL507.faults with the engine's recomputed verdict word as its tag (plan N2) */ function whl(t,word){let f=[];try{f=WHL507.faults(N(t),word).filter(x=>x.item==='WHICH HOLDS AGREEMENT');}catch(e){return [{kind:'SELF-CHECK FAULT',key:'SCK WHL FAULT',lines:[],send:false,text:'WHL507.faults threw: '+String(e&&e.message||e).slice(0,200)}]; /* ASK 624.5: recorded by Gate Record, never sent */}if(!f.length)return []; const res=lines(t).find(l=>/^RESULT\s*:/.test(l))||'(no RESULT line)'; return [{kind:'WHICH HOLDS AGREEMENT',key:'SCK WHL',lines:[f[0].line,res],send:true, text:'Your WHICH HOLDS line and your verdict do not agree. Your WHICH HOLDS line: '+q(f[0].line)+'. Your verdict after the gate: '+word+', and your RESULT line: '+q(res)+'. WHICH HOLDS: CHALLENGER goes with BROKEN; WHICH HOLDS: DEFENDER goes with HELD or PARTIAL. CHANGE TO the one line you hold wrong, or KEEP with the words that decide it.'}];} /* (c) E-GCA: one pair, two grades (the pkgGCA reading of ASK 323, moved here so both paths use it) */ function gca(t){const G=new Map();for(const l of lines(t)){if(/^(?:DEFENSE|CHALLENGE) STANDING\s*:/.test(l)||/^(?:RETRACTED|STATEMENT|PRESSED)\s*:/.test(l))continue;const m=l.replace(/^RESTATED\s*:\s*/,'').match(GR);if(!m)continue;const key=m[1]+' vs '+m[2];if(!G.has(key))G.set(key,new Map());const g=G.get(key);if(!g.has(m[3]))g.set(m[3],l);} const out=[];for(const [key,g] of G){if(g.size<2)continue;const [a,b]=[...g.values()];out.push({kind:'TWO GRADES',key:'SCK GCA '+key,pair:key,lines:[a,b],send:true, text:'You give '+key+' two different grades. Your line: '+q(a)+'. Your other line: '+q(b)+'. CHANGE TO the one line you hold wrong, or KEEP with the words that decide it.'});}return out;} /* (b) E-RTL: a retracted pair that a line still rests on. Sent only for a line the apply path can replace (a pair line, CONCEDED LINKS, CHALLENGER CONCEDED LINKS, KEYSTONE); a ruling or APPLIED line is recorded, not sent */ function rtl(t){const L=lines(t);const R=new Map();for(const l of L){const m=l.match(/^RETRACTED\s*:?\s*(D\d+)\s+vs\.?\s+(C\d+)\b/);if(m&&!R.has(m[1]+' vs '+m[2]))R.set(m[1]+' vs '+m[2],l);}if(!R.size)return []; const out=[],seen=new Set(); for(const [key,rl] of R){const [d]=key.split(' vs ');const vr=new Set();for(const l of L){const m=l.match(new RegExp('^(?:RESTATED\\s*:\\s*)?'+key.replace(' vs ','\\s+vs\\.?\\s+')+'\\s*\\(([^)]+)\\)'));if(m)vr.add(m[1].trim());} const otherBroken=L.some(l=>{const m=l.match(GR);return m&&m[1]===d&&(m[1]+' vs '+m[2])!==key&&!R.has(m[1]+' vs '+m[2])&&/BROKEN/.test(m[3])&&m[3]!=='CHALLENGER LINK BROKEN';}); for(const l of L){if(l===rl||SKIP.test(l)||/^RESTATED\s*:/.test(l))continue;let hit=null; const m=l.match(GR);if(m&&(m[1]+' vs '+m[2])===key&&(m[3]==='DEFENDER LINK BROKEN'||m[3]==='BROKEN'))hit='pair'; else if(!otherBroken&&new RegExp('\\b'+d+' is broken\\b|\\bbroken at '+d+'\\b','i').test(l))hit='ruling'; else if(/^(?:CHALLENGER )?CONCEDED LINKS\s*:/.test(l)&&[...vr].some(v=>l.includes(v)))hit='conceded'; if(!hit)continue;const k='SCK RTL '+key+' | '+l.slice(0,200);if(seen.has(k))continue;seen.add(k); const send=hit!=='ruling'&&/^(?:D\d+\s+vs|(?:CHALLENGER )?CONCEDED LINKS\s*:|KEYSTONE\s*:)/i.test(l); out.push({kind:'RETRACTION LEFT STANDING',key:k,pair:key,lines:[rl,l],send, text:'You retracted '+key+', and a line of yours still rests on it. Your retraction: '+q(rl)+'. Your line: '+q(l)+'. CHANGE TO that line so it no longer rests on '+key+', or KEEP with the words that decide it.'});}} return out;} const KEEP=' A KEEP does not cure this item.'; function items(t,word){const all=[...whl(t,word),...rtl(t),...gca(t)];return all.map(x=>({...x,text:x.text+(x.send?KEEP:'')}));} function open(t,word,key){return items(t,word).some(x=>x.key===key);} return {items,open,whl,rtl,gca};})();
```
**NEW:**
```js
const SCK624=(()=>{ /* ASK 624.5 (operator 19:08 CST 11-24, "Build; a KEEP is uncured"): a judgment whose own lines disagree after the gate is sent the disagreement before it is counted. It names the lines; the judge chooses which line changes (ruling 428). It states no reading of any verse and no side. */ const N=s=>String(s==null?'':s).replace(/\\n/g,'\n').replace(/\\+"/g,'"'); const C=l=>String(l||'').replace(/[*_`]+/g,'').trim(); const lines=t=>N(t).split('\n').map(C).filter(l=>l&&!/^\[(?:AUDIT|EXTRACTOR)\b/.test(l)); const GR=/\b(D\d+)\s+vs\.?\s+(C\d+)\b(?:\s*\([^)\n]{0,80}\))?\s*:\s*(DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED|STANDS|HELD|BROKEN|COLLISION)\b/; const SKIP=/^(?:RETRACTED|STATEMENT|PRESSED|RULING|P\d+)\s*[:\-]/; const q=s=>'"'+String(s).replace(/"/g,"'")+'"'; /* (a) E-WHL AGREEMENT: WHL507.faults with the engine's recomputed verdict word as its tag (plan N2) */ function whl(t,word){let f=[];try{f=WHL507.faults(N(t),word).filter(x=>x.item==='WHICH HOLDS AGREEMENT');}catch(e){return [{kind:'SELF-CHECK FAULT',key:'SCK WHL FAULT',lines:[],send:false,text:'WHL507.faults threw: '+String(e&&e.message||e).slice(0,200)}]; /* ASK 624.5: recorded by Gate Record, never sent */}if(!f.length)return []; const res=lines(t).find(l=>/^RESULT\s*:/.test(l))||'(no RESULT line)'; return [{kind:'WHICH HOLDS AGREEMENT',key:'SCK WHL',lines:[f[0].line,res],send:true, text:'Your WHICH HOLDS line and your verdict do not agree. Your WHICH HOLDS line: '+q(f[0].line)+'. Your verdict after the gate: '+word+', and your RESULT line: '+q(res)+'. WHICH HOLDS: CHALLENGER goes with BROKEN; WHICH HOLDS: DEFENDER goes with HELD or PARTIAL. CHANGE TO the one line you hold wrong, or KEEP with the words that decide it.'}];} /* (c) E-GCA: one pair, two grades (the pkgGCA reading of ASK 323, moved here so both paths use it) */ function gca(t){const G=new Map();for(const l of lines(t)){if(/^(?:DEFENSE|CHALLENGE) STANDING\s*:/.test(l)||/^(?:RETRACTED|STATEMENT|PRESSED)\s*:/.test(l))continue;const m=l.replace(/^RESTATED\s*:\s*/,'').match(GR);if(!m)continue;const key=m[1]+' vs '+m[2];if(!G.has(key))G.set(key,new Map());const g=G.get(key);if(!g.has(m[3]))g.set(m[3],l);} const out=[];for(const [key,g] of G){if(g.size<2)continue;const [a,b]=[...g.values()];out.push({kind:'TWO GRADES',key:'SCK GCA '+key,pair:key,lines:[a,b],send:true, text:'You give '+key+' two different grades. Your line: '+q(a)+'. Your other line: '+q(b)+'. CHANGE TO the one line you hold wrong, or KEEP with the words that decide it.'});}return out;} /* (b) E-RTL: a retracted pair that a line still rests on. Sent only for a line the apply path can replace (a pair line, CONCEDED LINKS, CHALLENGER CONCEDED LINKS, KEYSTONE); a ruling or APPLIED line is recorded, not sent */ function rtl(t){const L=lines(t);const R=new Map();for(const l of L){const m=l.match(/^RETRACTED\s*:?\s*(D\d+)\s+vs\.?\s+(C\d+)\b/);if(m&&!R.has(m[1]+' vs '+m[2]))R.set(m[1]+' vs '+m[2],l);}if(!R.size)return []; const out=[],seen=new Set(); for(const [key,rl] of R){const [d]=key.split(' vs ');const vr=new Set();for(const l of L){const m=l.match(new RegExp('^(?:RESTATED\\s*:\\s*)?'+key.replace(' vs ','\\s+vs\\.?\\s+')+'\\s*\\(([^)]+)\\)'));if(m)vr.add(m[1].trim());} const otherBroken=L.some(l=>{const m=l.match(GR);return m&&m[1]===d&&(m[1]+' vs '+m[2])!==key&&!R.has(m[1]+' vs '+m[2])&&/BROKEN/.test(m[3])&&m[3]!=='CHALLENGER LINK BROKEN';}); for(const l of L){if(l===rl||SKIP.test(l)||/^RESTATED\s*:/.test(l))continue;let hit=null; const m=l.match(GR);if(m&&(m[1]+' vs '+m[2])===key&&(m[3]==='DEFENDER LINK BROKEN'||m[3]==='BROKEN'))hit='pair'; else if(!otherBroken&&new RegExp('\\b'+d+' is broken\\b|\\bbroken at '+d+'\\b','i').test(l))hit='ruling'; else if(/^(?:CHALLENGER )?CONCEDED LINKS\s*:/.test(l)&&[...vr].some(v=>l.includes(v)))hit='conceded'; if(!hit)continue;const k='SCK RTL '+key+' | '+l.slice(0,200);if(seen.has(k))continue;seen.add(k); const send=hit!=='ruling'&&/^(?:D\d+\s+vs|(?:CHALLENGER )?CONCEDED LINKS\s*:|KEYSTONE\s*:)/i.test(l); out.push({kind:'RETRACTION LEFT STANDING',key:k,pair:key,lines:[rl,l],send, text:'You retracted '+key+', and a line of yours still rests on it. Your retraction: '+q(rl)+'. Your line: '+q(l)+'. CHANGE TO that line so it no longer rests on '+key+', or KEEP with the words that decide it.'});}} return out;} function ksc(t,dr2){try{const L=lines(t);let ks=null;for(const l of L){const m=l.replace(/^(?:[-\u2022>]\s*|\d+[.)]\s+)/,'').match(/^KEYSTONE\s*:\s*D(\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN)\b/i);if(m)ks={n:+m[1],s:m[2].toUpperCase(),l};}if(!ks||ks.s!=='STANDS')return [];const LBL=/^\s*(?:[-\u2022>]\s*|\d+[.)]\s+)?\**(?:(?:DEFENSE|CHALLENGE)\s+STANDING|CHALLENGER\s+CONCEDED\s+LINKS|CONCEDED\s+LINKS|KEYSTONE|RESULT|CLAUSE|COLLISION\s+POINTS|FORCED|RETRACTED|ANSWER\s+CHECK|OUT-OF-ROUND|RULING\b|D\d+\s+vs|C\d+\s+vs|#)/i;let at=-1,cnt=null;L.forEach((l,i)=>{const m=l.replace(/^(?:[-\u2022>]\s*)/,'').match(/^(?:DEFENDER\s+)?CONCEDED LINKS\s*:\s*(\d+)?/i);if(m){at=i;cnt=m[1]!=null?+m[1]:null;}});if(at<0||cnt===0)return [];const blk=[];for(let i=at;i<L.length&&i<at+14;i++){if(i>at&&LBL.test(L[i]))break;blk.push(L[i]);}const body=blk.join(' ').replace(/"[^"]*"|\u201c[^\u201d]*\u201d/g,' ');const n=ks.n;let via=null,tag='UNEXHIBITED';for(const m of body.matchAll(new RegExp('\\b(?:(?:LINK|Link|link)\\s*|D)'+n+'\\b(?=\\s*(?::|--|\\u2014|\\u2013|-|\\(|,)?\\s*(?:(?:is|was|stays|remains)\\s+)?(UNEXHIBITED|CONCEDED|WITHDRAWN)\\b)','g'))){const pre=body.slice(Math.max(0,m.index-48),m.index);if(/\b(?:against|under|beneath|of|on|in|within|for)\s*\(?\s*\[?\s*$/i.test(pre)||/\b(?:premises?|items?)\s+\d+(?:\s*(?:,|and|&)\\s*\d+)*\s*(?:[,(:\[]|--|\u2014|\u2013)?\s*$/i.test(pre))continue;via='LINK '+n;tag=m[1].toUpperCase();break;}if(!via){let pm=null;{const s=String(dr2||'');let ix=-1;for(const m of s.matchAll(/UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/gi))ix=m.index;if(ix>=0){const its=s.slice(ix).split(/\n(?=\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:))/i).reduce((a,x,k,A)=>{const H=y=>/^\s*(?:#{1,6}\s*)?\**\s*(?:\d+[.)]\**\s|LINK\s+(?:\d+|none)\s*:)/i.test(y)&&(a.f===null||a.f===/^\s*#/.test(y));if(a.f===null&&H(x))a.f=/^\s*#/.test(x);if(H(x))a.p.push(x);else if(a.p.length&&!(/^\s*$/.test(x)&&k+1<A.length&&H(A[k+1])))a.p[a.p.length-1]+='\n'+x;return a;},{p:[],f:null}).p;pm={};its.forEach((x,k)=>{const m=x.match(/^\s*\**\s*(?:(\d+)[.)]\s*\**\s*)?LINK\s+(\d+|none)\s*\**\s*:/i);if(!m||/none/i.test(m[2]))return;const p=m[1]?+m[1]:k+1;if(!(p in pm))pm[p]=+m[2];});}}const pg=typeof psGrades==='function'?psGrades(blk.join('\n'),true):null;if(pg&&pg.g){for(const [ps,gr] of Object.entries(pg.g)){if(gr!=='COUNTED')continue;const p=+ps;const ow=body.match(new RegExp('\\bPremises?\\s+'+p+'\\s*\\(\\s*(?:\\[?DR2\\]?\\s*)?LINK\\s+(\\d+|none)\\b','i'));const lk=ow?(/none/i.test(ow[1])?null:+ow[1]):(pm&&Object.prototype.hasOwnProperty.call(pm,p)?pm[p]:null);if(lk===n){const tm=body.match(new RegExp('\\bPremises?\\s+'+p+'\\b[^.;]*\\b(UNEXHIBITED|CONCEDED|WITHDRAWN)\\b','i'));via='Premise '+p+' (LINK '+n+')';tag=tm?tm[1].toUpperCase():'UNEXHIBITED';break;}}}}if(!via)return [];const clL=blk[0]+(blk.length>1?' (+'+(blk.length-1)+' line'+(blk.length>2?'s':'')+')':'');return [{kind:'KEYSTONE CONSISTENCY',key:'SCK KSC D'+n,lines:[clL,ks.l],send:true,text:'Your KEYSTONE line grades D'+n+' STANDS, and your CONCEDED LINKS line counts '+via+' '+tag+'. D'+n+' is the keystone, the last declared link; it cannot stand on a link your own verdict counts '+tag+'. CHANGE TO one line: your KEYSTONE line graded D'+n+' WITHDRAWN or BROKEN (with its ground), or your CONCEDED LINKS line no longer counting '+via+'.'}];}catch(e){return [];}} const KEEP=' A KEEP does not cure this item.'; function items(t,word,dr2){const all=[...whl(t,word),...rtl(t),...gca(t),...ksc(t,dr2)];return all.map(x=>({...x,text:x.text+(x.send?KEEP:'')}));} function open(t,word,key,dr2){return items(t,word,dr2).some(x=>x.key===key);} return {items,open,whl,rtl,gca,ksc};})();
```

### LIB[3882] (Track1_Rev17_Bugs; sha16 `fd17ab4f0cecad46` -> `348c4dcf96859d0d`; users: Panel Tokens)
**OLD:**
```js
const __ccO=__CC.reduce((s,e)=>s+__N(e.o),0);return [{json:{go,run_token:S.run_token,p_input:go?(Number(pre.input_tokens)||0)+add.i:0,p_output:go?(__CC.length?Math.max(__ccO,(Number(pre.output_tokens)||0)+add.o):(Number(pre.output_tokens)||0)+add.o):0,p_cache_write:go?(Number(pre.cache_write_tokens)||0)+add.w:0,p_cache_read:go?(Number(pre.cache_read_tokens)||0)+add.r:0,panel_calls:seen,calls:__CC}}];
```
**NEW:**
```js
const __ccO=__CC.reduce((s,e)=>s+__N(e.o),0),__ccI=__CC.reduce((s,e)=>s+__N(e.i),0),__ccW=__CC.reduce((s,e)=>s+__N(e.w1)+(e.ov?0:__N(e.w5)),0),__ccR=__CC.reduce((s,e)=>s+__N(e.cr),0);return [{json:{go,run_token:S.run_token,p_input:go?(__CC.length?__ccI:(Number(pre.input_tokens)||0)+add.i):0,p_output:go?(__CC.length?Math.max(__ccO,(Number(pre.output_tokens)||0)+add.o):(Number(pre.output_tokens)||0)+add.o):0,p_cache_write:go?(__CC.length?__ccW:(Number(pre.cache_write_tokens)||0)+add.w):0,p_cache_read:go?(__CC.length?__ccR:(Number(pre.cache_read_tokens)||0)+add.r):0,panel_calls:seen,calls:__CC}}];
```

### LIB[3915] (Track2_OBJ11_Cache; sha16 `ba69b7d756002152` -> `4993532118ef7083`; users: Reread Build, Alt Reread Build, R2 Alt Reread Build)
**OLD:**
```js
const SYS=String(JB[0].body.messages[0].content||'');const U0=String(JB[0].body.messages[1].content||'');const at=U0.search(/\n\nITEM [A-Z]+\d+ \(/);
```
**NEW:**
```js
const __m4=Array.isArray(JB[0].body.messages)&&JB[0].body.messages.length>=4;const SYS=String(JB[0].body.messages[0].content||'');const ACK=__m4?String(JB[0].body.messages[2].content||''):null;const U0=String((__m4?JB[0].body.messages[3]:JB[0].body.messages[1]).content||'');const at=U0.search(/(?:^|\n\n)ITEM [A-Z]+\d+ \(/);
```

### LIB[3916] (Track2_OBJ11_Cache; sha16 `2eab04b424ecca01` -> `c75f2190a187cd45`; users: Reread Build, Alt Reread Build, R2 Alt Reread Build)
**OLD:**
```js
if(at<0)return skip('the first enforcer call holds no ITEM block',RET.concat(want.map(x=>x.seat+' '+x.sid)));const RULES0=U0.slice(0,at);const piAt=RULES0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');const RULES=piAt>=0?RULES0.slice(0,piAt):RULES0;
```
**NEW:**
```js
if(at<0)return skip('the first enforcer call holds no ITEM block',RET.concat(want.map(x=>x.seat+' '+x.sid)));const RULES0=U0.slice(0,at);const piAt=RULES0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');const RULES=__m4?String(JB[0].body.messages[1].content||''):(piAt>=0?RULES0.slice(0,piAt):RULES0);
```

### LIB[3917] (Track2_OBJ11_Cache; sha16 `196b3f8f8340b6d4` -> `cbda78e0245702e9`; users: Reread Build, Alt Reread Build, R2 Alt Reread Build)
**OLD:**
```js
const blocks={};const ids=[];const piById={};for(const j of JB){const u=String(j.body.messages[1].content||'');const ia=u.search(/\n\nITEM [A-Z]+\d+ \(/);const hd=ia>=0?u.slice(0,ia):u;const pm=hd.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');if(pm>=0){const bp=hd.slice(pm+2).replace(/^[^\n]*\n?/,'');for(const ln of bp.split(/\n(?=- for )/)){const m=ln.match(/^- for ([^()]+?) \((.+? vs .+?, the judge's own P\d+)\): ([\s\S]*)$/);if(!m)continue;for(const id of m[1].split(/\s*,\s*/)){const k=id.trim();if(k)(piById[k]=piById[k]||[]).push({meta:m[2],e:m[3]});}}}for(const p of u.split(/\n\n(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m&&!(m[1] in blocks))blocks[m[1]]=p;}for(const x of j.ids)ids.push(x);}
```
**NEW:**
```js
const blocks={};const ids=[];const piById={};for(const j of JB){const u=String((Array.isArray(j.body.messages)&&j.body.messages.length>=4?j.body.messages[3]:j.body.messages[1]).content||'');const ia=u.search(/(?:^|\n\n)ITEM [A-Z]+\d+ \(/);const hd=ia>=0?u.slice(0,ia):u;const pm=hd.indexOf('THE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');if(pm>=0){const bp=hd.slice(pm).replace(/^[^\n]*\n?/,'');for(const ln of bp.split(/\n(?=- for )/)){const m=ln.match(/^- for ([^()]+?) \((.+? vs .+?, the judge's own P\d+)\): ([\s\S]*)$/);if(!m)continue;for(const id of m[1].split(/\s*,\s*/)){const k=id.trim();if(k)(piById[k]=piById[k]||[]).push({meta:m[2],e:m[3]});}}}for(const p of u.split(/(?:^|\n\n)(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m&&!(m[1] in blocks))blocks[m[1]]=p;}for(const x of j.ids)ids.push(x);}
```

### LIB[3929] (Track2_OBJ11_Cache; sha16 `152b84486af42caf` -> `dcbac4a799a80e4d`; users: Reread Build, Alt Reread Build, R2 Alt Reread Build)
**OLD:**
```js
 body:{model,max_tokens:Math.max(Number(JB[0].body.max_tokens)||0,8000),temperature:0,messages:[{role:'system',content:SYS},{role:'user',content:RULES+PS+'\n\n'+HEAD+'\n\n'+c.map(x=>x.text).join('\n\n')}]}}};});
```
**NEW:**
```js
 body:{model,max_tokens:Math.max(Number(JB[0].body.max_tokens)||0,8000),temperature:0,messages:__m4?[{role:'system',content:SYS},{role:'user',content:RULES},{role:'assistant',content:ACK},{role:'user',content:(PS?PS.replace(/^\n\n/,'')+'\n\n':'')+HEAD+'\n\n'+c.map(x=>x.text).join('\n\n')}]:[{role:'system',content:SYS},{role:'user',content:RULES+PS+'\n\n'+HEAD+'\n\n'+c.map(x=>x.text).join('\n\n')}]}}};});
```

### LIB[3941] (Track2_OBJ11_Cache; sha16 `e4d18dc724d3dfee` -> `342c607e37855881`; users: Reread Record, Alt Reread Record, R2 Alt Reread Record)
**OLD:**
```js
   flagged_line:String(x.to),prompt_sent:k===0?((t,u)=>u==null?t:t.replace(/(\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\]/,(a,h)=>h+'; prompt_tokens '+u+']'))(String(b.body&&b.body.messages&&b.body.messages[1]&&b.body.messages[1].content||''),(()=>{try{const p=R[i].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null,full_reply:k===0?(txt||null):null,reply_error:err,response_line:v?v.line.slice(0,1500):null,
```
**NEW:**
```js
   flagged_line:String(x.to),prompt_sent:k===0?((t,u)=>u==null?t:t.replace(/(\[THE ROUNDS IN FULL: \d+ characters, md5 [0-9a-f]{8}; the same in every call of this run)\]/,(a,h)=>h+'; prompt_tokens '+u+']'))((b.body&&Array.isArray(b.body.messages)&&b.body.messages.length>=4?(String(b.body.messages[1].content||'')+'\n\n'+String(b.body.messages[3].content||'')):String(b.body&&b.body.messages&&b.body.messages[1]&&b.body.messages[1].content||'')),(()=>{try{const p=R[i].usage.prompt_tokens;return p==null?null:p;}catch(e){return null;}})()):null,full_reply:k===0?(txt||null):null,reply_error:err,response_line:v?v.line.slice(0,1500):null,
```

### LIB[3947] (Rulings_2_3; sha16 `4a7509b320504d6c` -> `a38c38ef32186f8a`; users: Alt Gate Record, Gate Record, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
function sckEval2024(seat,raw,F,baseIts,sckItems,reply,ctx,err){
 const S=sckItems||[];if(!S.length)return {sck:[],sckAdd:[],err:null,uncured:0};
 const rd=err?{A:{},add:[]}:sckAddRead2024(S,reply||'',seat);const A=rd.A,sckAdd=rd.add;
 let R=null,rw='',sckErr=null;
 try{R=sbApply2024(seat,raw,F,(baseIts||[]).concat(sckAdd),ctx&&ctx.R);rw=String((R&&R.fields&&R.fields.verdict_tag)||(R&&R.tag)||(F&&F.verdict_tag)||'').toUpperCase().replace(/[^A-Z].*$/,'');}catch(e){R=null;sckErr=String(e&&e.message||e).slice(0,300);}
 const sck=[];
 for(const x of S){const a=A[x.gid];const ans=err?'NO REPLY':a?a.ans:'NOT READ';const still=!R||!rw?true:SCK624.open(R.text,rw,x.key);const cured=ans==='CHANGE'&&!still;
  sck.push({gid:x.gid,kind:x.kind,key:x.key,lines:x.lines,ans,to:a&&a.to||'',reason:a&&a.why||'',line:a&&a.line||null,cured,why:cured?'the change was applied and the re-check no longer finds the disagreement':ans==='KEEP'?'KEEP: the disagreement stays (a KEEP does not cure this item)':ans==='CHANGE'?(R?'the change was applied and the re-check still finds the disagreement':'the change could not be applied for the re-check: '+(sckErr||'no verdict word after the re-check')):'no answer to this item'});}
 return {sck,sckAdd,err:sckErr,uncured:sck.filter(z=>!z.cured).length};}
```
**NEW:**
```js
function sckEval2024(seat,raw,F,baseIts,sckItems,reply,ctx,err){
 const S=sckItems||[];if(!S.length)return {sck:[],sckAdd:[],err:null,uncured:0};
 const rd=err?{A:{},add:[]}:sckAddRead2024(S,reply||'',seat);const A=rd.A,sckAdd=rd.add;
 let R=null,rw='',sckErr=null;
 try{R=sbApply2024(seat,raw,F,(baseIts||[]).concat(sckAdd),ctx&&ctx.R);rw=String((R&&R.fields&&R.fields.verdict_tag)||(R&&R.tag)||(F&&F.verdict_tag)||'').toUpperCase().replace(/[^A-Z].*$/,'');}catch(e){R=null;sckErr=String(e&&e.message||e).slice(0,300);}
 const sck=[];
 for(const x of S){const a=A[x.gid];const ans=err?'NO REPLY':a?a.ans:'NOT READ';const still=!R||!rw?true:SCK624.open(R.text,rw,x.key,(R&&R.dr2)||(ctx&&ctx.R&&ctx.R.DR2)||'');const cured=ans==='CHANGE'&&!still;
  sck.push({gid:x.gid,kind:x.kind,key:x.key,lines:x.lines,ans,to:a&&a.to||'',reason:a&&a.why||'',line:a&&a.line||null,cured,why:cured?'the change was applied and the re-check no longer finds the disagreement':ans==='KEEP'?'KEEP: the disagreement stays (a KEEP does not cure this item)':ans==='CHANGE'?(R?'the change was applied and the re-check still finds the disagreement':'the change could not be applied for the re-check: '+(sckErr||'no verdict word after the re-check')):'no answer to this item'});}
 return {sck,sckAdd,err:sckErr,uncured:sck.filter(z=>!z.cured).length};}
```

### LIB[3950] (Rulings_2_3; sha16 `2758fcc6477bf9a7` -> `d7b9a103e9fbb3f8`; users: Alt Gate Build, Alt Gate Record, Gate Build, Gate Record, R2 Alt Gate Build, R2 Alt Gate Record, Late Gate Build, Alt Late Gate Build, R2 Alt Late Gate Build)
**OLD:**
```js
function gbEmit2024(G,seat,raw,F,its){
 if(!G||!Array.isArray(G.items))return G;
 const t1=String((G.R1&&typeof G.R1.text==='string'&&G.R1.text)||G.T1||cureJText(raw,true)||'');const ls=t1.split('\n');
 const one=s=>String(s==null?'':s).replace(/\+/g,'').replace(/[*_`]+/g,'').replace(/\s+/g,' ').trim();
 for(const it of (its||[])){if(!it||!it.lay_gate)continue;
  const target=it.lay_gate.line||it.to||it.line||'';const tn=one(target);const tl=sbLabel(target);
  const cur=ls.find(l=>tn&&one(l)===tn)||(tl?ls.find(l=>sbLabel(l)===tl):null)||target;
  G.items.push({kind:'LAYERS',src:'E-LAY',sid:it.sid,key:'E-LAY|'+it.sid,why:it.lay_gate.oa!==false?'your send-back answer '+it.sid+' kept the same grade and count (Option A) and was applied to your judgment, but Commitment 13 (pkgLAY) requires all four layers ([L1] verse quote, [L2] Hebrew/Greek word, [L3] cross-reference quote, [L4] deciding step) on every adverse line ('+String(it.lay_gate.why||'missing layer')+'). Write CHANGE TO the complete corrected line carrying every required layer; Option A does not waive missing layers.':'your send-back answer '+it.sid+' was applied to your judgment, but Commitment 13 (pkgLAY) still finds a layer defect ('+String(it.lay_gate.why||'missing layer')+'). Write CHANGE TO the complete corrected line carrying every required layer ([L1], [L2], [L3], and [L4]; or for an ADVERSE-AC MEETS downgrade, a counted KJV verse quote and >=6 words of the round answer).',lines:[cur],lay:it.lay_gate.lay,live:true});}
 if(t1&&typeof SCK624==='object'){
  const w=String((G.R1&&G.R1.fields&&G.R1.fields.verdict_tag)||(G.R1&&G.R1.tag)||(F&&F.verdict_tag)||'').toUpperCase().replace(/[^A-Z].*$/,'');
  if(w)for(const z of SCK624.items(t1,w))if(z&&z.send)G.items.push({kind:z.kind,src:'E-SCK',key:z.key,lines:z.lines,text:z.text,why:z.text,live:true});}
 G.items.forEach((x,i)=>{x.gid='G'+(i+1);});
 return G;}
```
**NEW:**
```js
function gbEmit2024(G,seat,raw,F,its,ctx){
 if(!G||!Array.isArray(G.items))return G;
 const t1=String((G.R1&&typeof G.R1.text==='string'&&G.R1.text)||G.T1||cureJText(raw,true)||'');const ls=t1.split('\n');
 const one=s=>String(s==null?'':s).replace(/\+/g,'').replace(/[*_`]+/g,'').replace(/\s+/g,' ').trim();
 for(const it of (its||[])){if(!it||!it.lay_gate)continue;
  const target=it.lay_gate.line||it.to||it.line||'';const tn=one(target);const tl=sbLabel(target);
  const cur=ls.find(l=>tn&&one(l)===tn)||(tl?ls.find(l=>sbLabel(l)===tl):null)||target;
  G.items.push({kind:'LAYERS',src:'E-LAY',sid:it.sid,key:'E-LAY|'+it.sid,why:it.lay_gate.oa!==false?'your send-back answer '+it.sid+' kept the same grade and count (Option A) and was applied to your judgment, but Commitment 13 (pkgLAY) requires all four layers ([L1] verse quote, [L2] Hebrew/Greek word, [L3] cross-reference quote, [L4] deciding step) on every adverse line ('+String(it.lay_gate.why||'missing layer')+'). Write CHANGE TO the complete corrected line carrying every required layer; Option A does not waive missing layers.':'your send-back answer '+it.sid+' was applied to your judgment, but Commitment 13 (pkgLAY) still finds a layer defect ('+String(it.lay_gate.why||'missing layer')+'). Write CHANGE TO the complete corrected line carrying every required layer ([L1], [L2], [L3], and [L4]; or for an ADVERSE-AC MEETS downgrade, a counted KJV verse quote and >=6 words of the round answer).',lines:[cur],lay:it.lay_gate.lay,live:true});}
 if(t1&&typeof SCK624==='object'){
  const w=String((G.R1&&G.R1.fields&&G.R1.fields.verdict_tag)||(G.R1&&G.R1.tag)||(F&&F.verdict_tag)||'').toUpperCase().replace(/[^A-Z].*$/,'');
  const __dr2=(G.R1&&G.R1.dr2)||(ctx&&ctx.R&&ctx.R.DR2)||'';
  const __noKsc=/\[AUDIT v48: KEYSTONE CONSISTENCY UNCURED\b/.test(String(raw||''))||(its||[]).some(z=>z&&z.rule==='E-KSC'&&z.ans!=='CHANGE');
  if(w)for(const z of SCK624.items(t1,w,__dr2))if(z&&z.send&&!(__noKsc&&/^SCK KSC\b/.test(String(z.key||''))))G.items.push({kind:z.kind,src:'E-SCK',key:z.key,lines:z.lines,text:z.text,why:z.text,live:true});}
 G.items.forEach((x,i)=>{x.gid='G'+(i+1);});
 return G;}
```

## 3. Verbatim Non-Library Node Diffs (`6` Main + `2` Child)

### main (moMxiV4Irg1uRBZN): Judge Enforcer Retry Build (stub=true; sha16 `6df7f6f59f2c4b0b` -> `c61884b6345603b8`)
**OLD:**
```js
const __RL=(T=>{const __K="__RL",a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 573: the Shared Library holds no __RL entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 573: rebuilt __RL is '+S.length+', expected '+M.n);return new Function(S+'\nreturn __RL;')();})($('Shared Library').params.jsCode);
const __ri12=(l,form)=>{try{const r=__RL.readLine(String(l==null?'':l).trim());return r&&r.form===form&&r.f&&!r.f.restated&&!r.f.why?r:null;}catch(e){return null;}};
const B=$('Judge Enforcer Build').all().map(x=>x.json);const R=$input.all().map(x=>x.json);
const why=(r,b)=>{if(!r)return 'no reply';if(r.error)return 'error: '+String(r.error.message||JSON.stringify(r.error)).slice(0,160);const c=r.choices&&r.choices[0];if(!c)return 'no choices ('+String(r.message||Object.keys(r).slice(0,6).join(',')).slice(0,120)+')';
 if(c.finish_reason==='length')return 'finish_reason length (the reply was cut at the token cap)';if(!String((c.message&&c.message.content)||'').trim())return 'empty content';
 {const txt=String((c.message&&c.message.content)||'');let n=(txt.match(/^[ \t>*_`-]*ENFORCER\s*:/gim)||[]).length;for(const l of txt.split('\n')){const mm=l.replace(/[*_`]+/g,'').trim().match(/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+)\s*(?:--|—|–|-)/i);if(!mm)continue;const c=((b&&b.ids)||[]).filter(x=>String(x.id).toUpperCase().startsWith(mm[1].toUpperCase()+'.'));if(c.length>1&&__eplOK(c))n+=c.length-1;}  const want=(b&&Array.isArray(b.ids))?b.ids.length:0;if(want>=2&&want-n>=2)return 'short reply: '+n+' ENFORCER line(s) for '+want+' item ids (finish_reason '+(c.finish_reason||'none')+')';}
 return null;};
const __eplOK=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const g=x=>x.rule==='E-PREM'?((()=>{const r=__ri12(x.flagged_line,'CONCEDED');return r?r.f.n===0:/CONCEDED LINKS\s*:\s*0\b/i.test(String(x.flagged_line||''));})()?'SPARED':null)  :(String(x.grade||'')+'|'+String(x.flagged_line||''));const a=ids.map(g);return a[0]!==null&&a.every(y=>y===a[0]);};
const out=[];
B.forEach((b,i)=>{if(!b||b.je_skip||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages))return;const w=why(R[i],b);if(!w)return;
 const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const head=parts[0];const its=parts.slice(1).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
 if(its.length<2)return;
 const own=p=>b.ids.filter(x=>String(x.id).split('.')[0]===p);if(its.some(x=>!x.p||!own(x.p).length)||its.reduce((a,x)=>a+own(x.p).length,0)!==b.ids.length)return;
 const tot=its.reduce((a,x)=>a+x.t.length,0);let acc=0,cut=1;for(let k=0;k<its.length-1;k++){acc+=its[k].t.length;if(acc>=tot/2){cut=k+1;break;}cut=k+1;}
 [its.slice(0,cut),its.slice(cut)].forEach((g,h)=>{if(!g.length)return;const body={...b.body,messages:[b.body.messages[0],{...b.body.messages[1],content:head+'\n\n'+g.map(x=>x.t).join('\n\n')}]};
  out.push({json:{esr_retry:true,esr_of:i,esr_half:h+1,esr_why:w,ids:g.flatMap(x=>own(x.p)),body,model:b.model,run_token:b.run_token}});});});
return out.length?out:[{json:{esr_retry:false}}];
```
**NEW:**
```js
const __RL=(T=>{const __K="__RL",a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 573: the Shared Library holds no __RL entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 573: rebuilt __RL is '+S.length+', expected '+M.n);return new Function(S+'\nreturn __RL;')();})($('Shared Library').params.jsCode);
const __ri12=(l,form)=>{try{const r=__RL.readLine(String(l==null?'':l).trim());return r&&r.form===form&&r.f&&!r.f.restated&&!r.f.why?r:null;}catch(e){return null;}};
const B=$('Judge Enforcer Build').all().map(x=>x.json);const R=$input.all().map(x=>x.json);
const why=(r,b)=>{if(!r)return 'no reply';if(r.error)return 'error: '+String(r.error.message||JSON.stringify(r.error)).slice(0,160);const c=r.choices&&r.choices[0];if(!c)return 'no choices ('+String(r.message||Object.keys(r).slice(0,6).join(',')).slice(0,120)+')';
 if(c.finish_reason==='length')return 'finish_reason length (the reply was cut at the token cap)';if(!String((c.message&&c.message.content)||'').trim())return 'empty content';
 {const txt=String((c.message&&c.message.content)||'');let n=(txt.match(/^[ \t>*_`-]*ENFORCER\s*:/gim)||[]).length;for(const l of txt.split('\n')){const mm=l.replace(/[*_`]+/g,'').trim().match(/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+)\s*(?:--|—|–|-)/i);if(!mm)continue;const c=((b&&b.ids)||[]).filter(x=>String(x.id).toUpperCase().startsWith(mm[1].toUpperCase()+'.'));if(c.length>1&&__eplOK(c))n+=c.length-1;}  const want=(b&&Array.isArray(b.ids))?b.ids.length:0;if(want>=2&&want-n>=2)return 'short reply: '+n+' ENFORCER line(s) for '+want+' item ids (finish_reason '+(c.finish_reason||'none')+')';}
 return null;};
const __eplOK=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const g=x=>x.rule==='E-PREM'?((()=>{const r=__ri12(x.flagged_line,'CONCEDED');return r?r.f.n===0:/CONCEDED LINKS\s*:\s*0\b/i.test(String(x.flagged_line||''));})()?'SPARED':null)  :(String(x.grade||'')+'|'+String(x.flagged_line||''));const a=ids.map(g);return a[0]!==null&&a.every(y=>y===a[0]);};
const out=[];
B.forEach((b,i)=>{if(!b||b.je_skip||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages))return;const w=why(R[i],b);if(!w)return;
 const m4=b.body.messages.length>=4;const msg=String((m4?b.body.messages[3]:b.body.messages[1])&&((m4?b.body.messages[3]:b.body.messages[1]).content)||'');const parts=m4?(/^ITEM [A-Z]\d+ \(/.test(msg)?[''].concat(msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/)):msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/)):msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const head=parts[0];const its=parts.slice(1).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
 if(its.length<2)return;
 const own=p=>b.ids.filter(x=>String(x.id).split('.')[0]===p);if(its.some(x=>!x.p||!own(x.p).length)||its.reduce((a,x)=>a+own(x.p).length,0)!==b.ids.length)return;
 const tot=its.reduce((a,x)=>a+x.t.length,0);let acc=0,cut=1;for(let k=0;k<its.length-1;k++){acc+=its[k].t.length;if(acc>=tot/2){cut=k+1;break;}cut=k+1;}
 [its.slice(0,cut),its.slice(cut)].forEach((g,h)=>{if(!g.length)return;const tail=(head?head+'\n\n':'')+g.map(x=>x.t).join('\n\n');const body={...b.body,messages:m4?[b.body.messages[0],b.body.messages[1],b.body.messages[2],{...b.body.messages[3],content:tail}]:[b.body.messages[0],{...b.body.messages[1],content:tail}]};
  out.push({json:{esr_retry:true,esr_of:i,esr_half:h+1,esr_why:w,ids:g.flatMap(x=>own(x.p)),body,model:b.model,run_token:b.run_token}});});});
return out.length?out:[{json:{esr_retry:false}}];
```

### main (moMxiV4Irg1uRBZN): Alt Judge Enforcer Retry Build (stub=true; sha16 `26ea011cda392c52` -> `76e8a637ff08a76d`)
**OLD:**
```js
const __RL=(T=>{const __K="__RL",a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 573: the Shared Library holds no __RL entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 573: rebuilt __RL is '+S.length+', expected '+M.n);return new Function(S+'\nreturn __RL;')();})($('Shared Library').params.jsCode);
const __ri12=(l,form)=>{try{const r=__RL.readLine(String(l==null?'':l).trim());return r&&r.form===form&&r.f&&!r.f.restated&&!r.f.why?r:null;}catch(e){return null;}};
const B=$('Alt Judge Enforcer Build').all().map(x=>x.json);const R=$input.all().map(x=>x.json);
const why=(r,b)=>{if(!r)return 'no reply';if(r.error)return 'error: '+String(r.error.message||JSON.stringify(r.error)).slice(0,160);const c=r.choices&&r.choices[0];if(!c)return 'no choices ('+String(r.message||Object.keys(r).slice(0,6).join(',')).slice(0,120)+')';
 if(c.finish_reason==='length')return 'finish_reason length (the reply was cut at the token cap)';if(!String((c.message&&c.message.content)||'').trim())return 'empty content';
 {const txt=String((c.message&&c.message.content)||'');let n=(txt.match(/^[ \t>*_`-]*ENFORCER\s*:/gim)||[]).length;for(const l of txt.split('\n')){const mm=l.replace(/[*_`]+/g,'').trim().match(/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRSW]\d+)\s*(?:--|—|–|-)/i);if(!mm)continue;const c=((b&&b.ids)||[]).filter(x=>String(x.id).toUpperCase().startsWith(mm[1].toUpperCase()+'.'));if(c.length>1&&__eplOK(c))n+=c.length-1;}  const want=(b&&Array.isArray(b.ids))?b.ids.length:0;if(want>=2&&want-n>=2)return 'short reply: '+n+' ENFORCER line(s) for '+want+' item ids (finish_reason '+(c.finish_reason||'none')+')';}
 return null;};
const __eplOK=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const g=x=>x.rule==='E-PREM'?((()=>{const r=__ri12(x.flagged_line,'CONCEDED');return r?r.f.n===0:/CONCEDED LINKS\s*:\s*0\b/i.test(String(x.flagged_line||''));})()?'SPARED':null)  :(String(x.grade||'')+'|'+String(x.flagged_line||''));const a=ids.map(g);return a[0]!==null&&a.every(y=>y===a[0]);};
const out=[];
B.forEach((b,i)=>{if(!b||b.je_skip||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages))return;const w=why(R[i],b);if(!w)return;
 const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const head=parts[0];const its=parts.slice(1).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
 if(its.length<2)return;
 const own=p=>b.ids.filter(x=>String(x.id).split('.')[0]===p);if(its.some(x=>!x.p||!own(x.p).length)||its.reduce((a,x)=>a+own(x.p).length,0)!==b.ids.length)return;
 const tot=its.reduce((a,x)=>a+x.t.length,0);let acc=0,cut=1;for(let k=0;k<its.length-1;k++){acc+=its[k].t.length;if(acc>=tot/2){cut=k+1;break;}cut=k+1;}
 [its.slice(0,cut),its.slice(cut)].forEach((g,h)=>{if(!g.length)return;const body={...b.body,messages:[b.body.messages[0],{...b.body.messages[1],content:head+'\n\n'+g.map(x=>x.t).join('\n\n')}]};
  out.push({json:{esr_retry:true,esr_of:i,esr_half:h+1,esr_why:w,ids:g.flatMap(x=>own(x.p)),body,model:b.model,run_token:b.run_token}});});});
return out.length?out:[{json:{esr_retry:false}}];
```
**NEW:**
```js
const __RL=(T=>{const __K="__RL",a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 573: the Shared Library holds no __RL entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 573: rebuilt __RL is '+S.length+', expected '+M.n);return new Function(S+'\nreturn __RL;')();})($('Shared Library').params.jsCode);
const __ri12=(l,form)=>{try{const r=__RL.readLine(String(l==null?'':l).trim());return r&&r.form===form&&r.f&&!r.f.restated&&!r.f.why?r:null;}catch(e){return null;}};
const B=$('Alt Judge Enforcer Build').all().map(x=>x.json);const R=$input.all().map(x=>x.json);
const why=(r,b)=>{if(!r)return 'no reply';if(r.error)return 'error: '+String(r.error.message||JSON.stringify(r.error)).slice(0,160);const c=r.choices&&r.choices[0];if(!c)return 'no choices ('+String(r.message||Object.keys(r).slice(0,6).join(',')).slice(0,120)+')';
 if(c.finish_reason==='length')return 'finish_reason length (the reply was cut at the token cap)';if(!String((c.message&&c.message.content)||'').trim())return 'empty content';
 {const txt=String((c.message&&c.message.content)||'');let n=(txt.match(/^[ \t>*_`-]*ENFORCER\s*:/gim)||[]).length;for(const l of txt.split('\n')){const mm=l.replace(/[*_`]+/g,'').trim().match(/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRSW]\d+)\s*(?:--|—|–|-)/i);if(!mm)continue;const c=((b&&b.ids)||[]).filter(x=>String(x.id).toUpperCase().startsWith(mm[1].toUpperCase()+'.'));if(c.length>1&&__eplOK(c))n+=c.length-1;}  const want=(b&&Array.isArray(b.ids))?b.ids.length:0;if(want>=2&&want-n>=2)return 'short reply: '+n+' ENFORCER line(s) for '+want+' item ids (finish_reason '+(c.finish_reason||'none')+')';}
 return null;};
const __eplOK=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const g=x=>x.rule==='E-PREM'?((()=>{const r=__ri12(x.flagged_line,'CONCEDED');return r?r.f.n===0:/CONCEDED LINKS\s*:\s*0\b/i.test(String(x.flagged_line||''));})()?'SPARED':null)  :(String(x.grade||'')+'|'+String(x.flagged_line||''));const a=ids.map(g);return a[0]!==null&&a.every(y=>y===a[0]);};
const out=[];
B.forEach((b,i)=>{if(!b||b.je_skip||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages))return;const w=why(R[i],b);if(!w)return;
 const m4=b.body.messages.length>=4;const msg=String((m4?b.body.messages[3]:b.body.messages[1])&&((m4?b.body.messages[3]:b.body.messages[1]).content)||'');const parts=m4?(/^ITEM [A-Z]\d+ \(/.test(msg)?[''].concat(msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/)):msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/)):msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const head=parts[0];const its=parts.slice(1).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
 if(its.length<2)return;
 const own=p=>b.ids.filter(x=>String(x.id).split('.')[0]===p);if(its.some(x=>!x.p||!own(x.p).length)||its.reduce((a,x)=>a+own(x.p).length,0)!==b.ids.length)return;
 const tot=its.reduce((a,x)=>a+x.t.length,0);let acc=0,cut=1;for(let k=0;k<its.length-1;k++){acc+=its[k].t.length;if(acc>=tot/2){cut=k+1;break;}cut=k+1;}
 [its.slice(0,cut),its.slice(cut)].forEach((g,h)=>{if(!g.length)return;const tail=(head?head+'\n\n':'')+g.map(x=>x.t).join('\n\n');const body={...b.body,messages:m4?[b.body.messages[0],b.body.messages[1],b.body.messages[2],{...b.body.messages[3],content:tail}]:[b.body.messages[0],{...b.body.messages[1],content:tail}]};
  out.push({json:{esr_retry:true,esr_of:i,esr_half:h+1,esr_why:w,ids:g.flatMap(x=>own(x.p)),body,model:b.model,run_token:b.run_token}});});});
return out.length?out:[{json:{esr_retry:false}}];
```

### main (moMxiV4Irg1uRBZN): Judge Enforcer Resend Build (stub=false; sha16 `59170e7ba4dcf75a` -> `076ab794e3f27783`)
**OLD:**
```js
if(false){$("Judge Enforcer Build");$("Judge Enforcer Call openrouter");$("Judge Enforcer Retry Build");$("Judge Enforcer Retry Call openrouter");}
const RB=$('Judge Enforcer Retry Build').all().map(x=>x.json),out=[];
let RR=[];try{if($('Judge Enforcer Retry Call openrouter').isExecuted)RR=$('Judge Enforcer Retry Call openrouter').all().map(x=>x.json);}catch(e){RR=[];}
if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
try{
 let B=[];try{B=$('Judge Enforcer Build').all().map(x=>x.json);}catch(e){B=[];}
 let R0=[];try{if($('Judge Enforcer Call openrouter').isExecuted)R0=$('Judge Enforcer Call openrouter').all().map(x=>x.json);}catch(e){R0=[];}
 const first=B[0]||{};
 if(!first.je_skip&&B.length&&R0.length){
  let nb=B.slice(),nr=R0.slice();
  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}
  const V1={};const RX=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;
  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};
  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];
   for(const l of txt.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);
    if(m&&!/\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}
    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}
    const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}
   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}
  });
  const byBlk=new Map();let sys0=null,hdr0=null;
  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;
   if(sys0==null)sys0=String(b.body.messages[0].content||'');
   const u=String(b.body.messages[1].content||'');const at=u.search(/\n\nITEM [A-Z]+\d+ \(/);
   if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
   const blks={};for(const p of u.split(/\n\n(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m)blks[m[1]]=p;}
   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;
    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;
    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;
    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;
    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});
   }
  });
  if(byBlk.size&&sys0!=null&&hdr0!=null){
   const CALL_CHARS=40000;const batches=[[]];let used=0;
   for(const gEnt of byBlk.values()){
    const rline=gEnt.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;
    const txt=gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+rline;
    const sz=txt.length+2;
    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}
    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;
   }
   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);
   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:[{role:'system',content:sys0},{role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}]};
    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});
  }
 }
}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}
return out.length?out:[{json:{ers_resend:false}}];
```
**NEW:**
```js
if(false){$("Judge Enforcer Build");$("Judge Enforcer Call openrouter");$("Judge Enforcer Retry Build");$("Judge Enforcer Retry Call openrouter");}
const RB=$('Judge Enforcer Retry Build').all().map(x=>x.json),out=[];
let RR=[];try{if($('Judge Enforcer Retry Call openrouter').isExecuted)RR=$('Judge Enforcer Retry Call openrouter').all().map(x=>x.json);}catch(e){RR=[];}
if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
try{
 let B=[];try{B=$('Judge Enforcer Build').all().map(x=>x.json);}catch(e){B=[];}
 let R0=[];try{if($('Judge Enforcer Call openrouter').isExecuted)R0=$('Judge Enforcer Call openrouter').all().map(x=>x.json);}catch(e){R0=[];}
 const first=B[0]||{};
 if(!first.je_skip&&B.length&&R0.length){
  let nb=B.slice(),nr=R0.slice();
  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}
  const V1={};const RX=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;
  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};
  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];
   for(const l of txt.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);
    if(m&&!/\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}
    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}
    const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}
   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}
  });
  const byBlk=new Map();let sys0=null,hdr0=null,ack0=null;
  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;
   const m4=b.body.messages.length>=4;
   if(sys0==null)sys0=String(b.body.messages[0].content||'');
   if(m4){if(hdr0==null)hdr0=String(b.body.messages[1].content||'');if(ack0==null)ack0=String(b.body.messages[2].content||'');}
   const u=String((m4?b.body.messages[3]:b.body.messages[1]).content||'');const at=u.search(/(?:^|\n\n)ITEM [A-Z]+\d+ \(/);
   if(!m4&&hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
   const blks={};for(const p of u.split(/(?:^|\n\n)(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m)blks[m[1]]=p;}
   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;
    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;
    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;
    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;
    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});
   }
  });
  if(byBlk.size&&sys0!=null&&hdr0!=null){
   const CALL_CHARS=40000;const batches=[[]];let used=0;
   for(const gEnt of byBlk.values()){
    const rline=gEnt.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;
    const txt=gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+rline;
    const sz=txt.length+2;
    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}
    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;
   }
   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);
   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:ack0!=null?[{role:'system',content:sys0},{role:'user',content:hdr0},{role:'assistant',content:ack0},{role:'user',content:c.map(z=>z.txt).join('\n\n')}]:[{role:'system',content:sys0},{role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}]};
    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});
  }
 }
}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}
return out.length?out:[{json:{ers_resend:false}}];
```

### main (moMxiV4Irg1uRBZN): Alt Judge Enforcer Resend Build (stub=false; sha16 `d5e3c626328d3787` -> `9ba2b24511bb2dbd`)
**OLD:**
```js
if(false){$("Alt Judge Enforcer Build");$("Alt Judge Enforcer Call openrouter");$("Alt Judge Enforcer Retry Build");$("Alt Judge Enforcer Retry Call openrouter");}
const RB=$('Alt Judge Enforcer Retry Build').all().map(x=>x.json),out=[];
let RR=[];try{if($('Alt Judge Enforcer Retry Call openrouter').isExecuted)RR=$('Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);}catch(e){RR=[];}
if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
try{
 let B=[];try{B=$('Alt Judge Enforcer Build').all().map(x=>x.json);}catch(e){B=[];}
 let R0=[];try{if($('Alt Judge Enforcer Call openrouter').isExecuted)R0=$('Alt Judge Enforcer Call openrouter').all().map(x=>x.json);}catch(e){R0=[];}
 const first=B[0]||{};
 if(!first.je_skip&&B.length&&R0.length){
  let nb=B.slice(),nr=R0.slice();
  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}
  const V1={};const RX=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;
  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};
  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];
   for(const l of txt.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);
    if(m&&!/\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}
    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}
    const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}
   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}
  });
  const byBlk=new Map();let sys0=null,hdr0=null;
  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;
   if(sys0==null)sys0=String(b.body.messages[0].content||'');
   const u=String(b.body.messages[1].content||'');const at=u.search(/\n\nITEM [A-Z]+\d+ \(/);
   if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
   const blks={};for(const p of u.split(/\n\n(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m)blks[m[1]]=p;}
   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;
    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;
    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;
    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;
    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});
   }
  });
  if(byBlk.size&&sys0!=null&&hdr0!=null){
   const CALL_CHARS=40000;const batches=[[]];let used=0;
   for(const gEnt of byBlk.values()){
    const rline=gEnt.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;
    const txt=gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+rline;
    const sz=txt.length+2;
    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}
    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;
   }
   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);
   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:[{role:'system',content:sys0},{role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}]};
    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});
  }
 }
}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}
return out.length?out:[{json:{ers_resend:false}}];
```
**NEW:**
```js
if(false){$("Alt Judge Enforcer Build");$("Alt Judge Enforcer Call openrouter");$("Alt Judge Enforcer Retry Build");$("Alt Judge Enforcer Retry Call openrouter");}
const RB=$('Alt Judge Enforcer Retry Build').all().map(x=>x.json),out=[];
let RR=[];try{if($('Alt Judge Enforcer Retry Call openrouter').isExecuted)RR=$('Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);}catch(e){RR=[];}
if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
try{
 let B=[];try{B=$('Alt Judge Enforcer Build').all().map(x=>x.json);}catch(e){B=[];}
 let R0=[];try{if($('Alt Judge Enforcer Call openrouter').isExecuted)R0=$('Alt Judge Enforcer Call openrouter').all().map(x=>x.json);}catch(e){R0=[];}
 const first=B[0]||{};
 if(!first.je_skip&&B.length&&R0.length){
  let nb=B.slice(),nr=R0.slice();
  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}
  const V1={};const RX=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;
  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};
  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];
   for(const l of txt.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);
    if(m&&!/\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}
    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}
    const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}
   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}
  });
  const byBlk=new Map();let sys0=null,hdr0=null,ack0=null;
  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;
   const m4=b.body.messages.length>=4;
   if(sys0==null)sys0=String(b.body.messages[0].content||'');
   if(m4){if(hdr0==null)hdr0=String(b.body.messages[1].content||'');if(ack0==null)ack0=String(b.body.messages[2].content||'');}
   const u=String((m4?b.body.messages[3]:b.body.messages[1]).content||'');const at=u.search(/(?:^|\n\n)ITEM [A-Z]+\d+ \(/);
   if(!m4&&hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
   const blks={};for(const p of u.split(/(?:^|\n\n)(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m)blks[m[1]]=p;}
   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;
    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;
    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;
    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;
    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});
   }
  });
  if(byBlk.size&&sys0!=null&&hdr0!=null){
   const CALL_CHARS=40000;const batches=[[]];let used=0;
   for(const gEnt of byBlk.values()){
    const rline=gEnt.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;
    const txt=gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+rline;
    const sz=txt.length+2;
    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}
    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;
   }
   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);
   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:ack0!=null?[{role:'system',content:sys0},{role:'user',content:hdr0},{role:'assistant',content:ack0},{role:'user',content:c.map(z=>z.txt).join('\n\n')}]:[{role:'system',content:sys0},{role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}]};
    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});
  }
 }
}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}
return out.length?out:[{json:{ers_resend:false}}];
```

### main (moMxiV4Irg1uRBZN): Enforcer Batch Split (stub=false; sha16 `6a1e662727889005` -> `90b8a8f148830ff9`)
**OLD:**
```js
function resolveBody(it){let b=it.body;const RX=/\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\]\n\n/;const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(typeof r!=='string'||r.length!==Number(m[1]))throw new Error('pkgREC 516b: THE ROUNDS IN FULL missing');return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});}
const items=$input.all().map(x=>x.json);
if(!items.length)return [];
const it0=items[0];const body0=resolveBody(it0);
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');
return [{json:{idx:0,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:RT+':enforcer',body:body0}}];
```
**NEW:**
```js
function resolveBody(it){let b=it.body;const RX=/\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\]\n\n/;const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(typeof r!=='string'||r.length!==Number(m[1])){try{r=$('Alt Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}}if(typeof r!=='string'||r.length!==Number(m[1]))throw new Error('pkgREC 516b: THE ROUNDS IN FULL missing');return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});}
const items=$input.all().map(x=>x.json);
if(!items.length)return [];
const it0=items[0];const body0=resolveBody(it0);
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(body0&&body0.model||''))?'openrouter':'openai');
return [{json:{idx:0,total:items.length,bt:it0.bt,k:it0.k,fam,model:(body0&&body0.model)||'',cache_key:RT+':enforcer',body:body0}}];
```

### main (moMxiV4Irg1uRBZN): Enforcer Batch Rest Prep (stub=false; sha16 `7d05ed6505842f63` -> `5840ca9f42e278c5`)
**OLD:**
```js
function resolveBody(it){let b=it.body;const RX=/\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\]\n\n/;const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(typeof r!=='string'||r.length!==Number(m[1]))throw new Error('pkgREC 516b: THE ROUNDS IN FULL missing');return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});}
const allIn=$('Enforcer Group Batch Build').all().map(x=>x.json).filter(x=>x&&x.bt_skip!==true);
if(allIn.length<=1)return [{json:{has_rest:false}}];
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const out=[];
for(let i=1;i<allIn.length;i++){const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(RT+':enforcer').slice(0,64),prompt_cache_retention:'24h'};}
 out.push({json:{has_rest:true,idx:i,route_idx:fam==='openai'?0:1,fam,req_body:req}});
}
return out;
```
**NEW:**
```js
function resolveBody(it){let b=it.body;const RX=/\[THE ROUNDS IN FULL: (\d+) characters, md5 ([0-9a-f]{8}); the same in every call of this run\]\n\n/;const u=b&&Array.isArray(b.messages)&&b.messages[1]&&typeof b.messages[1].content==='string'?b.messages[1].content:'';const m=u.match(RX);if(!m)return b;let r=null;try{r=$('Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}if(typeof r!=='string'||r.length!==Number(m[1])){try{r=$('Alt Judge Enforcer Build').first().json.rounds516;}catch(e){r=null;}}if(typeof r!=='string'||r.length!==Number(m[1]))throw new Error('pkgREC 516b: THE ROUNDS IN FULL missing');return Object.assign({},b,{messages:b.messages.map((x,i)=>i===1?Object.assign({},x,{content:u.replace(RX,()=>r)}):x)});}
const allIn=$('Enforcer Group Batch Build').all().map(x=>x.json).filter(x=>x&&x.bt_skip!==true);
if(allIn.length<=1)return [{json:{has_rest:false}}];
const RS=($('Resolve Seats').first().json)||{};const RT=RS.run_token||($('Init Seats').first().json||{}).run_token||'odv1';
const out=[];
for(let i=1;i<allIn.length;i++){const it=allIn[i];const b=resolveBody(it);const fam=(RS.enforcer&&RS.enforcer.fam)||(/^z-ai\//i.test(String(b&&b.model||''))?'openrouter':'openai');const md=String((b&&b.model)||'');
 let req=b;
 if(fam==='openai'){const dm=md.replace(/^openai\//i,'');req={model:dm,messages:(b.messages||[]).map(m=>({role:m.role,content:typeof m.content==='string'?m.content:String(m.content||'')})),max_completion_tokens:b.max_completion_tokens!=null?b.max_completion_tokens:(b.max_tokens||8192),prompt_cache_key:String(RT+':enforcer').slice(0,64),prompt_cache_retention:'24h'};}
 out.push({json:{has_rest:true,idx:i,route_idx:fam==='openai'?0:1,fam,req_body:req}});
}
return out;
```

### child (MqQHRl7mQQ0z8QdT): R2 Alt Judge Enforcer Retry Build (stub=true; sha16 `fc9aa0f9756ef3f7` -> `3125c82281ba458c`)
**OLD:**
```js
const __RL=(T=>{const __K="__RL",a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 573: the Shared Library holds no __RL entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 573: rebuilt __RL is '+S.length+', expected '+M.n);return new Function(S+'\nreturn __RL;')();})($('Alternate Pass In').first().json.pass.lib/* ASK 578: the engine library text, passed in the call */);
const __ri12=(l,form)=>{try{const r=__RL.readLine(String(l==null?'':l).trim());return r&&r.form===form&&r.f&&!r.f.restated&&!r.f.why?r:null;}catch(e){return null;}};
const B=$('R2 Alt Judge Enforcer Build').all().map(x=>x.json);const R=$input.all().map(x=>x.json);
const why=(r,b)=>{if(!r)return 'no reply';if(r.error)return 'error: '+String(r.error.message||JSON.stringify(r.error)).slice(0,160);const c=r.choices&&r.choices[0];if(!c)return 'no choices ('+String(r.message||Object.keys(r).slice(0,6).join(',')).slice(0,120)+')';
 if(c.finish_reason==='length')return 'finish_reason length (the reply was cut at the token cap)';if(!String((c.message&&c.message.content)||'').trim())return 'empty content';
 {const txt=String((c.message&&c.message.content)||'');let n=(txt.match(/^[ \t>*_`-]*ENFORCER\s*:/gim)||[]).length;for(const l of txt.split('\n')){const mm=l.replace(/[*_`]+/g,'').trim().match(/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRSW]\d+)\s*(?:--|—|–|-)/i);if(!mm)continue;const c=((b&&b.ids)||[]).filter(x=>String(x.id).toUpperCase().startsWith(mm[1].toUpperCase()+'.'));if(c.length>1&&__eplOK(c))n+=c.length-1;}  const want=(b&&Array.isArray(b.ids))?b.ids.length:0;if(want>=2&&want-n>=2)return 'short reply: '+n+' ENFORCER line(s) for '+want+' item ids (finish_reason '+(c.finish_reason||'none')+')';}
 return null;};
const __eplOK=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const g=x=>x.rule==='E-PREM'?((()=>{const r=__ri12(x.flagged_line,'CONCEDED');return r?r.f.n===0:/CONCEDED LINKS\s*:\s*0\b/i.test(String(x.flagged_line||''));})()?'SPARED':null)  :(String(x.grade||'')+'|'+String(x.flagged_line||''));const a=ids.map(g);return a[0]!==null&&a.every(y=>y===a[0]);};
const out=[];
B.forEach((b,i)=>{if(!b||b.je_skip||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages))return;const w=why(R[i],b);if(!w)return;
 const msg=String(b.body.messages[1]&&b.body.messages[1].content||'');const parts=msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const head=parts[0];const its=parts.slice(1).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
 if(its.length<2)return;
 const own=p=>b.ids.filter(x=>String(x.id).split('.')[0]===p);if(its.some(x=>!x.p||!own(x.p).length)||its.reduce((a,x)=>a+own(x.p).length,0)!==b.ids.length)return;
 const tot=its.reduce((a,x)=>a+x.t.length,0);let acc=0,cut=1;for(let k=0;k<its.length-1;k++){acc+=its[k].t.length;if(acc>=tot/2){cut=k+1;break;}cut=k+1;}
 [its.slice(0,cut),its.slice(cut)].forEach((g,h)=>{if(!g.length)return;const body={...b.body,messages:[b.body.messages[0],{...b.body.messages[1],content:head+'\n\n'+g.map(x=>x.t).join('\n\n')}]};
  out.push({json:{esr_retry:true,esr_of:i,esr_half:h+1,esr_why:w,ids:g.flatMap(x=>own(x.p)),body,model:b.model,run_token:b.run_token}});});});
return out.length?out:[{json:{esr_retry:false}}];
```
**NEW:**
```js
const __RL=(T=>{const __K="__RL",a=T.indexOf('\n/*LIB*/')+8,b=T.lastIndexOf('\n/*MAP*/'),c=T.lastIndexOf('\n/*END*/'),mi=T.indexOf('\n/*MIDX*/\n',c),li=T.indexOf('\n/*LIDX*/',c),le=T.indexOf('\n',li+9);let M=null;if(a>=8&&b>a&&c>b&&mi>=c&&li>mi&&le>li){const p=T.indexOf('\n'+__K+'\t',mi+9);if(p>=0&&p<li){const q=p+__K.length+2,e=T.indexOf('\n',q),t=T.indexOf('\t',q);if(t>q&&t<e&&e<=li)M=JSON.parse(T.slice(b+8+parseInt(T.slice(q,t),36),b+8+parseInt(T.slice(t+1,e),36)));}}if(!M)throw new Error('ASK 573: the Shared Library holds no __RL entry');const U=[],G={};for(const x of M.p){if(typeof x==='number'){if(G[x]==null){G[x]=U.length;U.push(x);}}else if(typeof x[0]==='number')for(let j=x[0];j<=x[1];j++)if(G[j]==null){G[j]=U.length;U.push(j);}}const L=U.length?JSON.parse('['+U.map(k=>{const x=li+9+k*12,s=parseInt(T.slice(x,x+6),36),t=parseInt(T.slice(x+6,x+12),36);if(k<0||x+12>le||!(s>=0&&t>s&&a+t<=b))throw new Error('pkgLIB: bad slice '+k);return T.slice(a+s,a+t);}).join(',')+']'):[];const S=M.p.map(e=>typeof e==='number'?L[G[e]]:typeof e[0]==='string'?e[0]:Array.from({length:Math.max(0,e[1]-e[0]+1)},(_,j)=>L[G[e[0]+j]]).join('\n')).join('\n');if(S.length!==M.n)throw new Error('ASK 573: rebuilt __RL is '+S.length+', expected '+M.n);return new Function(S+'\nreturn __RL;')();})($('Alternate Pass In').first().json.pass.lib/* ASK 578: the engine library text, passed in the call */);
const __ri12=(l,form)=>{try{const r=__RL.readLine(String(l==null?'':l).trim());return r&&r.form===form&&r.f&&!r.f.restated&&!r.f.why?r:null;}catch(e){return null;}};
const B=$('R2 Alt Judge Enforcer Build').all().map(x=>x.json);const R=$input.all().map(x=>x.json);
const why=(r,b)=>{if(!r)return 'no reply';if(r.error)return 'error: '+String(r.error.message||JSON.stringify(r.error)).slice(0,160);const c=r.choices&&r.choices[0];if(!c)return 'no choices ('+String(r.message||Object.keys(r).slice(0,6).join(',')).slice(0,120)+')';
 if(c.finish_reason==='length')return 'finish_reason length (the reply was cut at the token cap)';if(!String((c.message&&c.message.content)||'').trim())return 'empty content';
 {const txt=String((c.message&&c.message.content)||'');let n=(txt.match(/^[ \t>*_`-]*ENFORCER\s*:/gim)||[]).length;for(const l of txt.split('\n')){const mm=l.replace(/[*_`]+/g,'').trim().match(/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRSW]\d+)\s*(?:--|—|–|-)/i);if(!mm)continue;const c=((b&&b.ids)||[]).filter(x=>String(x.id).toUpperCase().startsWith(mm[1].toUpperCase()+'.'));if(c.length>1&&__eplOK(c))n+=c.length-1;}  const want=(b&&Array.isArray(b.ids))?b.ids.length:0;if(want>=2&&want-n>=2)return 'short reply: '+n+' ENFORCER line(s) for '+want+' item ids (finish_reason '+(c.finish_reason||'none')+')';}
 return null;};
const __eplOK=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const g=x=>x.rule==='E-PREM'?((()=>{const r=__ri12(x.flagged_line,'CONCEDED');return r?r.f.n===0:/CONCEDED LINKS\s*:\s*0\b/i.test(String(x.flagged_line||''));})()?'SPARED':null)  :(String(x.grade||'')+'|'+String(x.flagged_line||''));const a=ids.map(g);return a[0]!==null&&a.every(y=>y===a[0]);};
const out=[];
B.forEach((b,i)=>{if(!b||b.je_skip||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages))return;const w=why(R[i],b);if(!w)return;
 const m4=b.body.messages.length>=4;const msg=String((m4?b.body.messages[3]:b.body.messages[1])&&((m4?b.body.messages[3]:b.body.messages[1]).content)||'');const parts=m4?(/^ITEM [A-Z]\d+ \(/.test(msg)?[''].concat(msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/)):msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/)):msg.split(/\n\n(?=ITEM [A-Z]\d+ \()/);const head=parts[0];const its=parts.slice(1).map(t=>({t,p:(t.match(/^ITEM ([A-Z]\d+) \(/)||[])[1]}));
 if(its.length<2)return;
 const own=p=>b.ids.filter(x=>String(x.id).split('.')[0]===p);if(its.some(x=>!x.p||!own(x.p).length)||its.reduce((a,x)=>a+own(x.p).length,0)!==b.ids.length)return;
 const tot=its.reduce((a,x)=>a+x.t.length,0);let acc=0,cut=1;for(let k=0;k<its.length-1;k++){acc+=its[k].t.length;if(acc>=tot/2){cut=k+1;break;}cut=k+1;}
 [its.slice(0,cut),its.slice(cut)].forEach((g,h)=>{if(!g.length)return;const tail=(head?head+'\n\n':'')+g.map(x=>x.t).join('\n\n');const body={...b.body,messages:m4?[b.body.messages[0],b.body.messages[1],b.body.messages[2],{...b.body.messages[3],content:tail}]:[b.body.messages[0],{...b.body.messages[1],content:tail}]};
  out.push({json:{esr_retry:true,esr_of:i,esr_half:h+1,esr_why:w,ids:g.flatMap(x=>own(x.p)),body,model:b.model,run_token:b.run_token}});});});
return out.length?out:[{json:{esr_retry:false}}];
```

### child (MqQHRl7mQQ0z8QdT): R2 Alt Judge Enforcer Resend Build (stub=false; sha16 `a9a6501256a70217` -> `2f2a3f1d3f34348b`)
**OLD:**
```js
if(false){$("R2 Alt Judge Enforcer Build");$("R2 Alt Judge Enforcer Call openrouter");$("R2 Alt Judge Enforcer Retry Build");$("R2 Alt Judge Enforcer Retry Call openrouter");}
const RB=$('R2 Alt Judge Enforcer Retry Build').all().map(x=>x.json),out=[];
let RR=[];try{if($('R2 Alt Judge Enforcer Retry Call openrouter').isExecuted)RR=$('R2 Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);}catch(e){RR=[];}
if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
try{
 let B=[];try{B=$('R2 Alt Judge Enforcer Build').all().map(x=>x.json);}catch(e){B=[];}
 let R0=[];try{if($('R2 Alt Judge Enforcer Call openrouter').isExecuted)R0=$('R2 Alt Judge Enforcer Call openrouter').all().map(x=>x.json);}catch(e){R0=[];}
 const first=B[0]||{};
 if(!first.je_skip&&B.length&&R0.length){
  let nb=B.slice(),nr=R0.slice();
  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}
  const V1={};const RX=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;
  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};
  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];
   for(const l of txt.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);
    if(m&&!/\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}
    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}
    const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}
   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}
  });
  const byBlk=new Map();let sys0=null,hdr0=null;
  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;
   if(sys0==null)sys0=String(b.body.messages[0].content||'');
   const u=String(b.body.messages[1].content||'');const at=u.search(/\n\nITEM [A-Z]+\d+ \(/);
   if(hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
   const blks={};for(const p of u.split(/\n\n(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m)blks[m[1]]=p;}
   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;
    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;
    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;
    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;
    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});
   }
  });
  if(byBlk.size&&sys0!=null&&hdr0!=null){
   const CALL_CHARS=40000;const batches=[[]];let used=0;
   for(const gEnt of byBlk.values()){
    const rline=gEnt.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;
    const txt=gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+rline;
    const sz=txt.length+2;
    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}
    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;
   }
   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);
   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:[{role:'system',content:sys0},{role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}]};
    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});
  }
 }
}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}
return out.length?out:[{json:{ers_resend:false}}];
```
**NEW:**
```js
if(false){$("R2 Alt Judge Enforcer Build");$("R2 Alt Judge Enforcer Call openrouter");$("R2 Alt Judge Enforcer Retry Build");$("R2 Alt Judge Enforcer Retry Call openrouter");}
const RB=$('R2 Alt Judge Enforcer Retry Build').all().map(x=>x.json),out=[];
let RR=[];try{if($('R2 Alt Judge Enforcer Retry Call openrouter').isExecuted)RR=$('R2 Alt Judge Enforcer Retry Call openrouter').all().map(x=>x.json);}catch(e){RR=[];}
if(RR.length)RB.forEach((h,k)=>{const r=RR[k];const c=r&&Array.isArray(r.choices)&&r.choices[0];const w=!c?'no choices':!String((c.message&&c.message.content)||'').trim()?(c.finish_reason==='length'?'empty content (finish_reason length)':'empty content'):null;if(h&&h.esr_retry===true&&h.body&&w)out.push({json:{ers_resend:true,ers_k:k,ers_why:w,body:h.body,model:h.model,run_token:h.run_token}});});
try{
 let B=[];try{B=$('R2 Alt Judge Enforcer Build').all().map(x=>x.json);}catch(e){B=[];}
 let R0=[];try{if($('R2 Alt Judge Enforcer Call openrouter').isExecuted)R0=$('R2 Alt Judge Enforcer Call openrouter').all().map(x=>x.json);}catch(e){R0=[];}
 const first=B[0]||{};
 if(!first.je_skip&&B.length&&R0.length){
  let nb=B.slice(),nr=R0.slice();
  if(RR.length){const nbx=[],nrx=[];B.forEach((b,i)=>{const hs=RB.map((h,k)=>({h,r:RR[k]})).filter(z=>z.h&&z.h.esr_retry===true&&z.h.esr_of===i);if(!hs.length){nbx.push(b);nrx.push(R0[i]);return;}for(const z of hs){nbx.push({...b,ids:z.h.ids,body:z.h.body});nrx.push(z.r||{});}});nb=nbx;nr=nrx;}
  const V1={};const RX=/^ENFORCER\s*:\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)(?:\s*(?:\(\s*[A-Za-z][\w.-]*\s*\)|,\s*[A-Za-z][\w.-]*))?\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i;
  const __eplSame=ids=>{if(!Array.isArray(ids)||ids.length<2||ids.some(x=>x.rule!==ids[0].rule))return false;const a=ids.map(x=>String(x.grade||'')+'|'+String(x.flagged_line||''));return a.every(y=>y===a[0]);};
  nr.forEach((r,i)=>{let txt='';try{txt=String(r.choices[0].message.content||'');}catch(e){return;}if(!txt.trim())return;const __sk=[];
   for(const l of txt.split('\n')){let __t=l.replace(/[*_`]+/g,'').trim();{const __sf=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*\(\s*(?:(?:ITEM|ANSWER|ID)\s+)?([BVKYHZPRS]\d+(?:\.\d+)?)\s*\)\s*((?:--|—|–|-)[\s\S]*)$/i);if(__sf&&!/^[BVKYHZPRS]\d/i.test(__sf[1]))__t='ENFORCER: '+__sf[2]+' ('+__sf[1]+') '+__sf[3];}const m=__t.match(RX);
    if(m&&!/\./.test(m[1])){const __c=((nb[i]||{}).ids||[]).filter(x=>String(x.id).toUpperCase().startsWith(m[1].toUpperCase()+'.'));if(__c.length>1&&__eplSame(__c)){for(const x of __c){const id=String(x.id).toUpperCase();if(!V1[id])V1[id]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};}continue;}if(__c.length!==1)continue;m[1]=__c[0].id;}
    if(m){V1[m[1].toUpperCase()]={v:m[2].toUpperCase(),right:(m[3]||'').toUpperCase()};continue;}
    const s=__t.match(/^ENFORCER\s*:\s*(?:(?:JUDGE|SEAT)\s+)?([A-Za-z][\w.-]*)\s*(?:--|—|–|-)\s*(AGREE|DISAGREE|NO ANSWER)\s*(?:--|—|–|-)?\s*(?:RIGHT\s*:\s*(MEETS|MISSES|NOT VOID|VOID|BROKEN|STANDS|UNDERDETERMINED|COUNTED|SPARED|DOES NOT FOLLOW|FOLLOWS|TRUE|OVERSTATED|SAME GROUND|DIFFERENT GROUND)\s*(?:--|—|–|-)?)?\s*(.*)$/i);if(s&&!/^[BVKYHZPRS]\d/i.test(s[1]))__sk.push(s);}
   if(__sk.length){const ids=((nb[i]||{}).ids||[]);if(ids.length===__sk.length&&__sk.map(s=>s[1].toLowerCase()).join('|')===ids.map(x=>String(x.seat||'').toLowerCase()).join('|'))ids.forEach((x,k)=>{const id=String(x.id).toUpperCase();if(!V1[id]){const s=__sk[k];V1[id]={v:s[2].toUpperCase(),right:(s[3]||'').toUpperCase()};}});}
  });
  const byBlk=new Map();let sys0=null,hdr0=null,ack0=null;
  nb.forEach((b,i)=>{if(!b||!Array.isArray(b.ids)||!b.body||!Array.isArray(b.body.messages)||b.body.messages.length<2)return;
   const m4=b.body.messages.length>=4;
   if(sys0==null)sys0=String(b.body.messages[0].content||'');
   if(m4){if(hdr0==null)hdr0=String(b.body.messages[1].content||'');if(ack0==null)ack0=String(b.body.messages[2].content||'');}
   const u=String((m4?b.body.messages[3]:b.body.messages[1]).content||'');const at=u.search(/(?:^|\n\n)ITEM [A-Z]+\d+ \(/);
   if(!m4&&hdr0==null&&at>=0){const h0=u.slice(0,at);const pi=h0.indexOf('\n\nTHE JUDGES\' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL');hdr0=pi>=0?h0.slice(0,pi):h0;}
   const blks={};for(const p of u.split(/(?:^|\n\n)(?=ITEM [A-Z]+\d+ \()/)){const m=p.match(/^ITEM ([A-Z]+\d+) \(/);if(m)blks[m[1]]=p;}
   for(const x of b.ids){if(!x||x.rule!=='E-ANS')continue;const id=String(x.id||'').toUpperCase();const v=V1[id];if(!v||v.v!=='DISAGREE')continue;
    const g0=String(x.grade||'').toUpperCase();const g=g0==='FAILS'?'MISSES':g0;
    if(!((g==='MEETS'&&v.right==='MISSES')||(g==='MISSES'&&v.right==='MEETS')))continue;
    const bk=id.split('.')[0];const blk=blks[bk];if(!blk)continue;
    if(!byBlk.has(bk))byBlk.set(bk,{bk,blk,ids:[]});const gEnt=byBlk.get(bk);if(!gEnt.ids.some(z=>String(z.id).toUpperCase()===id))gEnt.ids.push({...x,id});
   }
  });
  if(byBlk.size&&sys0!=null&&hdr0!=null){
   const CALL_CHARS=40000;const batches=[[]];let used=0;
   for(const gEnt of byBlk.values()){
    const rline=gEnt.ids.length>1?'\nREPLY LINES DUE FOR THIS ITEM: '+gEnt.ids.map(y=>y.id).join(', ')+' (one ENFORCER line for each; the ITEM id alone is not a label)':'\nREPLY LINE DUE FOR THIS ITEM: '+gEnt.ids[0].id;
    const txt=gEnt.blk.replace(/\nREPLY LINES DUE FOR THIS ITEM:[^\n]*/,'')+rline;
    const sz=txt.length+2;
    if(used+sz>CALL_CHARS&&batches[batches.length-1].length){batches.push([]);used=0;}
    batches[batches.length-1].push({bk:gEnt.bk,ids:gEnt.ids,txt});used+=sz;
   }
   const b0=nb.find(x=>x&&x.body)||first;const mt=Math.max(Number(b0.body&&b0.body.max_tokens)||0,16000);
   batches.forEach((c,ci)=>{if(!c.length)return;const body={model:b0.model,max_tokens:mt,temperature:0,messages:ack0!=null?[{role:'system',content:sys0},{role:'user',content:hdr0},{role:'assistant',content:ack0},{role:'user',content:c.map(z=>z.txt).join('\n\n')}]:[{role:'system',content:sys0},{role:'user',content:hdr0+'\n\n'+c.map(z=>z.txt).join('\n\n')}]};
    out.push({json:{ers_resend:true,ers_s2:true,s2_call:ci+1,s2_calls:batches.length,ids:c.flatMap(z=>z.ids),body,model:b0.model,run_token:b0.run_token||first.run_token||null}});});
  }
 }
}catch(__e){if(out.length)out[0].json.s2_build_error=String(__e&&__e.message||__e).slice(0,200);}
return out.length?out:[{json:{ers_resend:false}}];
```
