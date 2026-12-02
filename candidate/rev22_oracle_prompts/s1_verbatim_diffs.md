# Revision 22B (`REV22B-ORACLE-PROMPTS`) Verbatim Node Diffs

- Base Main: `candidate/rev21_44407_fixes/wf_main_rev21_candidate.json` (`canon_md5=d43b89aff75475a6eb45b982abe93746`, `canon_bytes=3386051`, `lib_sha16=f574dcd26526e58a`)
- Candidate Main: `candidate/rev22_oracle_prompts/wf_main_rev22b_candidate.json` (`canon_md5=e136916f230c861a91415aa47fa3f6b1`, `canon_bytes=3388320`, `lib_sha16=f574dcd26526e58a`)
- Live Child: `live_snapshots/wf_child_rev19_readback.json` (`versionId=d070fc9a-5fa1-428f-bfe3-259c2ec5beb7`, `canon_md5=717b8670b45d14556dbb024ede83a48f`, `child_changed=false`)
- Shared Library modified: `false`
- Guardrail scan on added lines: `{"emDash":0,"cr":0,"r040":0,"s3":0,"bibleVerses":0,"strongs":0}`

## Node: `Init with Guards`
- Before: `35690` chars (`sha256_16=da6b3f72f28c31b1`)
- After: `36767` chars (`sha256_16=a56c6275c767819a`)

### Op `R22B-INIT-CONST` (P1b+P1c+P3+P5b)
Before:
```js
const __OCB1="\n\nCONTRADICTION WATCH. This debate is held as a court room, and a contradiction is perjury. From your opponent's first round on, keep track of what your opponent states. If your opponent's closing round states something that cannot be true together with something your opponent stated in an earlier round, that is a contradiction. Once the enforcer confirms it, it breaks, by default, the chain link it belongs to. A withdrawal made after the contradiction does not undo it: your opponent is caught at that point. The same rule binds you: do not contradict in your closing round anything you stated earlier.";
```
After:
```js
const __OCB1="\n\nCONTRADICTION WATCH. This debate is held as a court room, and a contradiction is perjury. From your opponent's first round on, keep track of what your opponent states. If your opponent's closing round states something that cannot be true together with something your opponent stated in an earlier round, that is a contradiction. Once the enforcer confirms it, it breaks, by default, the chain link it belongs to. A withdrawal made after the contradiction does not undo it: your opponent is caught at that point. The same rule binds you: do not contradict in your closing round anything you stated earlier.";
const __DEF_R22="\n\nINLINE [L4] FOOTING. Every load-bearing [L4] step, especially when answering a press on timing, sequence, or mechanism, must exhibit at least two prior-layer footing rows ([L1], [L2], or [L3]) inline in that same answer and trace the link from them. Never label a claim an inference without exhibiting those two prior-layer rows right there.\n\nGUARD-PROTECTED LEXICAL DISTINCTIONS. Never concede or adopt an opponent's lexical gloss that contradicts a served drift guard. Quote the served guard's exact lexical distinction and its underlying verses instead of yielding the word.\n\nSELF-CONTAINED LINK FOOTING. Foot every link's [L4] inference on its own quoted prior-layer rows ([L1], [L2], or [L3]). Never cite another link's conclusion or [L4] statement as the footing for a link.\n\nVERBATIM VERSE CARRY-FORWARD. Whenever you carry forward or re-quote a verse cited in an earlier round, copy its exact KJV wording word for word without altering, dropping, or paraphrasing any word; a misquoted verse is not counted.";
```

### Op `R22B-INIT-WIRE` (P1b+P1c+P3+P5b)
Before:
```js
+TEXTPROOF+WINPANEL(role)+R.tt+__OCB1;
```
After:
```js
+TEXTPROOF+WINPANEL(role)+R.tt+__OCB1+(role==='DEFENDER'?__DEF_R22:'');
```

## Node: `D3 Build`
- Before: `27787` chars (`sha256_16=39cd79a3ae29e00c`)
- After: `28097` chars (`sha256_16=0f594d916237ce3b`)

### Op `R22B-D3-P6A` (P6a)
Before:
```js
No other moves are admissible -- re-seating and fresh chain-construction belonged to earlier rounds; here you exhibit the footing already built or you concede. After your LINK answers, close with a section titled exactly CHALLENGER\'S UNSUPPORTED-L4 PREMISES
```
After:
```js
No other moves are admissible -- re-seating and fresh chain-construction belonged to earlier rounds; here you exhibit the footing already built or you concede.'+((($('Init Seats').first().json.defender||{}).profile==='oracle')?' REPEATED-PRESS FRESHNESS. When answering a press repeated from an earlier round, lay at least one served verse not yet laid in this run that bears on that press, or state in one line that the served rows for that press are exhausted.':'')+' After your LINK answers, close with a section titled exactly CHALLENGER\'S UNSUPPORTED-L4 PREMISES
```

## Node: `D4 Build`
- Before: `53967` chars (`sha256_16=dcd69e5a522f96aa`)
- After: `54201` chars (`sha256_16=66591e7d4a25174c`)

### Op `R22B-D4-P6A` (P6a)
Before:
```js
[L4] the inference from those layers that shows the fit with D<n>, naming the pressed word.':'')
```
After:
```js
[L4] the inference from those layers that shows the fit with D<n>, naming the pressed word. REPEATED-PRESS FRESHNESS. When answering a press repeated from an earlier round, lay at least one served verse not yet laid in this run that bears on that press, or state in one line that the served rows for that press are exhausted.':'')
```

## Node: `Build Save Body`
- Before: `74347` chars (`sha256_16=161fe10c1aaeaba0`)
- After: `74983` chars (`sha256_16=781814d7f97e8b29`)

### Op `R22B-BSB-P6B` (P6b)
Before:
```js
const RN=FF.length?FF.join(' '):null;
```
After:
```js
let __P6B=null;try{const __R=[['R1',d.cr1],['R2',d.cr2],['R3',d.cr3],['R4',d.cr4]];const __S=new Set();const __P=[];const __BY={};let __tot=0;for(const [k,t] of __R){const ks=t?REFP.keys(String(t),{scoped:true,cap:12}).map(x=>x.key):[];const u=[...new Set(ks)];const nw=u.filter(v=>!__S.has(v));nw.forEach(v=>__S.add(v));__tot+=nw.length;__BY[k]={new_count:nw.length,total_count:u.length,new_verses:nw};__P.push(k+': '+nw.length+' new ('+u.length+' total)');}__P6B={rounds:__BY,unique_total:__tot};FF.push('[AUDIT: DEFENDER NEW VERSES (P6b, record-only) -- '+__P.join('; ')+'; UNIQUE: '+__tot+']');}catch(e){}
const RN=FF.length?FF.join(' '):null;
```

### Op `R22B-BSB-P6B-OUT` (P6b)
Before:
```js
return [{json:{...d,premises_vs_defender:vsDef.n,premises_vs_challenger:vsCh.n,sj_values,saveBody:
```
After:
```js
return [{json:{...d,premises_vs_defender:vsDef.n,premises_vs_challenger:vsCh.n,defender_new_verses:__P6B,sj_values,saveBody:
```
