import hashlib,sys,re
B=open('../manual1201/hist/09.7_baseline_v334.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='aad0512ad7d348f1d3e7cb57cfda4c52' and len(B)==40564,(len(B),)
b=B.split('\n'); L={i+1:x for i,x in enumerate(b)}; assert len(b)==140 and L[1]==''
ST_U="Status: live and UNEXERCISED until a run."
drop=set([1])
def rep(i,a,c):
    assert L[i].count(a)==1,(i,a,L[i].count(a)); L[i]=L[i].replace(a,c)
def cut_from(i,a,tail=''):
    k=L[i].find(a); assert k>0,(i,a); L[i]=L[i][:k].rstrip()+tail
def kind(i):
    m=re.match(r'\s+- ([A-Za-z -]+?):',L[i]); return m.group(1) if m else None
# history lines out: Why, Size, Shown offline (section 0: the body holds what the engine does)
for i in list(L):
    if kind(i) in ('Why','Size','Shown offline'): drop.add(i)
assert sorted(drop)==[1,3,7,10,13,16,19,22,25,28,32,35,38,41,44,47,50,53,56,59,63,66,69,72,75,78,82,85,87,88,91,94,97,99,102,104,105,108,110,111,114,116,120,122,125,127,130,132,133],sorted(drop)
# ---- ASK 426, luna
rep(2,"engine and child; 13 engine and 4 child enforcer HTTP nodes):","engine and child):")
L[4]="    - What it does: Resolve Seats adds RS.enforcer = {seat luna, api_model, max_tokens} from the active `luna` model_config row; a run is refused if that row is missing. The seat is luna unless a model of luna's family debates; then it is the backup seat (THE ENFORCER IS NEVER OF A DEBATER'S FAMILY, §10). The line that picks the enforcer model, in each of the five builds and in the one Shared Library line, reads RS.enforcer. The enforcer's calls go out as §9.1 gives them (THE ENFORCER): in a batch, through `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`) and the batch nodes, to the provider of the enforcer seat's model_config row. The request carries the max_tokens rule (the larger of the row value and 16,000, or 8,000) and no reasoning or effort field. Every record node reads choices[0].message.content."
L[5]="    - The other calls: synthesis is called on the `deepseek_debate` row; the single judge, the debaters, the panel, reserve and alternate seats and the cures are each called by the provider of the seat's model_config row (§4, §10)."
# 6 kept whole (Wall 12883 item 11)
L[8]="    - "+ST_U
# ---- ASK 428
cut_from(11," Engine Code text 3,577,507")
rep(12,"the Shared Library in both workflows (lib_sha c91b9f1489e9c132, map_sha 99d7d2c673d59735),","the Shared Library in both workflows,")
rep(14,"- Limits: not shown by a run; its mark is no \"pkgLIB:\" or \"pkgLIB1\" stop and lib422 naming c91b9f1489e9c132. A full repack","- Limits: a full repack")
L[14]+=" "+ST_U
# ---- ASK 443
rep(20," Not shown by a run; its mark is a run that reaches Accept Models with no pkgLIB2 stop."," "+ST_U)
rep(20," That the hash runs in the n8n runner is not shown; if it does not, every webhook run stops at this node.","")
# ---- ASK 444 A2
rep(23,"; the reasoning guard refused its removal (it names reasoning_details).",".")
L[26]="    - "+ST_U
# ---- ASK 455 A to C
rep(27,"Shared Library line 2970, read by","one Shared Library line, read by")
rep(30,"which the single judge's body replaces; having them read the enforcer row was dropped, because the reasoning guard refused an edit that touches max_tokens text in Resolve Seats and Build Independent Verdict. The JFAM","which the single judge's body replaces. The JFAM")
L[33]="    - "+ST_U
# ---- ASK 456
L[39]="    - "+ST_U
# ---- ASK 455 D
rep(40,"- THE ENFORCER STEPS THAT CALL OPENROUTER ARE NAMED openrouter","- THE ENFORCER STEPS ARE NAMED openrouter")
rep(42,' Earlier entries in this manual name these steps by their old names.',' The name does not say where a step calls today: the call goes to the provider of the enforcer seat (§9.1, THE ENFORCER).')
rep(42,"in the names of 13 engine HTTP steps (","in the names of 13 engine call steps (")
rep(42,"and of 4 child HTTP steps (","and of 4 child call steps (")
L[45]="    - "+ST_U
# ---- ASK 458 to 461: superseded; one entry on what the engine does now
for i in range(46,71): drop.add(i)
NEW_ROUTES=["  - EVERY PROVIDER FAMILY IS CALLED DIRECT; AN UNKNOWN ROUTE FAILS CLOSED (the engine `moMxiV4Irg1uRBZN`, `ODV1 Direct LLM Call` `4mskYC013vUJARaE`, `WALL-2024 Panel Judge Call` `Y1VIsNB6KBrs1znP`, `ODV1 Cure Call` `c7366RPLb8vdMQg6`, `WALL-2024 Early Alternate` `SX4ZWtgHNs96uBOo` and `ODV1 Alternate Pass` `MqQHRl7mQQ0z8QdT`; node counts in §1):",
"    - What it does: a seat is called at its own provider, by the family of its model_config row: the nine provider families of §10 (anthropic, openai, gemini, grok, mimo, deepseek, openrouter, qwen, meta), each with its own endpoint and credential, and each reply is brought to one form (`.choices[0]`). The steps that ASK 458 to ASK 461 removed (the DeepSeek calls of the engine and the child, Cure Call deepseek, and the direct calls of Panel Judge Call) do not describe the engine now.",
"    - A route that names no known provider fails closed: in the engine and in ODV1 Cure Call it stops the run at Provider Removed Stop; in Panel Judge Call it goes to Provider Removed Reply, which returns one error item through Wrap and Store Reply, and the engine fails that slot at once. It is a reply and not a stop because the webhook answers on receipt, so a thrown error would never reach the engine, which would wait out its poll window and report no reply stored.",
"    - Acceptance: Accept Call openrouter feeds Accept Check, and Accept DS Return Build feeds Accept Final.",
"    - The `deepseek_debate` row (`deepseek-flash`, called direct) serves synthesis; the judge seat `deepseek` is not active.",
"    - "+ST_U]
# ---- ASK 464
L[76]="    - "+ST_U
# ---- ASK 429
rep(83,"- Limits: not shown by a run; its mark is debate_enforcer_log rows of kind enforcer_check whose stored prompt holds \"Judge 1\" and no seat id in a label form (tested as whole words inside the label forms, since \"sol\" is in \"solution\"). The child has","- Limits: the child has")
rep(83,"Writing style can still show which model wrote a line; the operator accepted that limit (20:55 CST on 11-18).","Writing style can still show which model wrote a line; that limit is accepted. "+ST_U)
# ---- pkgRHD
rep(89," Not shown by a run."," "+ST_U)
# ---- ASK 468
L[95]="    - "+ST_U
# ---- ASK 475
rep(98," Each B Build gains one library read (about 2.4 ms), the cost ASK 283 weighed; the operator accepted it on the 475 card."," Each B Build gains one library read (about 2.4 ms).")
L[100]="    - "+ST_U
# ---- pkgPIN
rep(106,"- Limits: only DR2 is checked (CR3 has 139 marks; D3B is untouched);","- Limits: only DR2 is checked (D3B is untouched);")
rep(106,"each fire is one extra challenger round-2 call (the stored rate is an upper bound, written before pkgRLG); the both-fire path is untested on data, and the barred-moves closing line then sits mid-note;","each fire is one extra challenger round-2 call; when both notes fire, the barred-moves closing line sits mid-note;")
rep(106," Not shown by a run."," "+ST_U)
# ---- pkgVBC2
rep(107,"Panel Build and Build Independent Verdict preCheckSide; Shared Library LIB 1031, 1033, 1155, 1165, 2143, 2144):","Panel Build and Build Independent Verdict preCheckSide; Shared Library):")
rep(112,"- Limits: the other 37 items were not checked one by one; (b) reaches luna's range form only through pkgPWR (ASK 306). Not shown by a run.","- Limits: (b) reaches a range form (\"premises 2-6\") only through pkgPWR (ASK 306). "+ST_U)
# ---- ASK 376
rep(113,"(ASK 376; Shared Library lines 1013 and 1031, engine and child):","(ASK 376; Shared Library, engine and child):")
cut_from(117," Live: engine 3257a833")
rep(117,"(ASK 422(c); Shared Library line 1014, engine and child)","(ASK 422(c); Shared Library, engine and child)")
rep(118," Not shown by a run."," "+ST_U)
# ---- pkgRLG
rep(123,"- Limits: untested until a run; the defender's","- Limits: the defender's")
rep(123," Not shown by a run."," "+ST_U)
# ---- pkgKVN (heading and the cure-side line from the handoff draft, less line numbers)
rep(124,"(pkgKVN; Shared Library kvSegments, the count-section VOID reader of the payload builds, and cvStmtVoid, the cure-statement VOID reader):","(pkgKVN; Shared Library kvSegments, the count-section VOID reader of the payload builds, cvStmtVoid, the cure-statement VOID reader, and the K-V `o.restated` test):")
KVN_CURE="    - On the K-V cure side (`kvRulingOk` / `o.restated`), a `RESTATED` line that drops `VOID` (`!kvHasVoid`) or withdraws `VOID` with a negated `VOID` phrase cures, and `PW_SEG` premise ranges expand across a K-V item that names several premises. `J2C.reason` serves the whole flagged line without truncation, and `cureRecompute` and `sbApply2024` apply `2c > L` (`COLLAPSED`), `c >= 1` (`PROP-DEPENDENT`) and `c === 0` (`SELF-SUPPORTED`) alike."
rep(128," Not shown by a run."," "+ST_U)
# ---- pkgPWR
rep(129,"- THE VOID AND PRESS-WITH READERS TAKE RANGES AND SIDE WORDS (pkgPWR rev 2, ASK 306; Shared Library kvSegments LIB 1022/1023, pwSegments LIB 2123, pwOwn2024 LIB 1012):","- THE VOID AND PRESS-WITH READERS TAKE RANGES AND SIDE WORDS, AND ANSWER CHECKS JOINED BY A SEMICOLON ARE SPLIT (pkgPWR rev 2, ASK 306; Shared Library kvSegments, pwSegments, pwOwn2024; Judge Enforcer Build and its Alt and R2 Alt copies):")
rep(131,'ranges ("Premises 1-6", "1 through 6", "1–6") expand.','ranges ("Premises 1-6", "1 through 6", and the same written with an en dash) expand.')
L[131]+=" Judge Enforcer Build (panel, Alt and R2 Alt) splits `ANSWER CHECK:` clauses joined by a semicolon on one line, so none is dropped before E-ANS."
rep(134,"- Limits: the K-P and K-G10 paths are not exercised by the stored data; 3 stored CHALLENGE STANDING lines (judgments 924, 1014, 1020) use \"Challenger premise N\" in the owner sense (the challenger's own premise), which the author rule reads for the DEFENDER side; none is a VOID ruling, so no item moves, but an owner-sense VOID ruling would be tested against the wrong list. Not shown by a run.","- Limits: \"Challenger premise N\" written in the owner sense (the challenger's own premise) is read by the author rule for the DEFENDER side, so an owner-sense VOID ruling would be tested against the wrong list. "+ST_U)
# ---- PAST-VERDICT CAVEAT: kept as measured (Wall 12883 item 11), less the old section numbers
rep(135,"(MEASURED with the live s206 Panel Build press ledger on each stored DR2)","(MEASURED with the Panel Build press ledger on each stored DR2)")
rep(135,"A stored debate compared with a debate run on s207 or later carries","A stored debate compared with a debate run after pkgRLG and pkgPIN carries")
# ---- ASK 651, 652
rep(139,"; no prompt wording, model setting or reasoning is changed.",".")
L[140]="    - "+ST_U
out=[]
for i in range(1,141):
    if i==46: out+=NEW_ROUTES
    if i in drop: continue
    out.append(L[i])
    if i==126: out.append(KVN_CURE)
body='\n'.join(out)
bad=[m for m in ['—','–','Why:','WALL-','Size:','2026-','first-run','Not shown','not shown by a run','Shown offline','CST','LIB 1','line 1','line 2','lines 1'] if m in body]
print('flags:',bad)
n=sys.argv[1] if len(sys.argv)>1 else '1'
open(f'part_09.7_draft{n}.md','w').write(body)
st='\n'+body
print(len(body),hashlib.md5(body.encode()).hexdigest(),len(out),'lines; stored',len(st),hashlib.md5(st.encode()).hexdigest())
