import hashlib,sys
B=open('../manual1201/live/part_09.1.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='56c6cdfbd36bd1f139d44e633898e8b7' and len(B)==49697
b=B.split('\n'); L={i+1:x for i,x in enumerate(b)}; drop=set([1])
assert L[1]=='' and L[len(b)]!='' and len(b)==67,(len(b),)
ST_U="Status: live and UNEXERCISED until a run."
def rep(i,a,c):
    assert L[i].count(a)==1,(i,a,L[i].count(a)); L[i]=L[i].replace(a,c)
def end(i,tail,add):
    assert L[i].endswith(tail),(i,L[i][-80:]); L[i]+=" "+add
# pkgLAY TRIAL: the limit lost in the rewrite (Wall 12883 item 8), stated as it stands today
rep(36,"- TRIAL: `STANDS-FIT`","- TRIAL (logged, counting nowhere; a TRIAL item goes LIVE, is changed or is dropped only on the operator's ruling): `STANDS-FIT`")
# status lines, placeholder reading for W1
end(22,"gets no pressed-verse check.",ST_U)                 # ASK 355
end(28,"is read as a withdrawal.",ST_U)                     # ASK 353
end(44,"does not reach the judge.",ST_U)                    # ASK 586 J6
rep(45,"A change whose flagged line is found is unaffected.","A change whose flagged line is found is unaffected. Status of this FORCED-line rule: live and UNEXERCISED until a run.")  # ASK 634
end(59,"without changing a verdict.",ST_U)                  # ASK 624.5
end(63,"has no resend count.",ST_U)                         # pkgERS
# ======== DRAFT 2: W4 Wall 13181, 13182, 13184, 13186; W1 Wall 13177, 13185, 13187 ========
ST_R="Status: shown by runs."
def swap_status(i,new):
    assert L[i].endswith(ST_U),(i,); L[i]=L[i][:-len(ST_U)]+new
# line numbers out (W4-1; agreed W1 13177)
rep(16,"(pkgECW; module ECW, Shared Library line 3500)","(pkgECW; module ECW in the Shared Library)")
rep(17,"(ASK 355; module ECW, Shared Library line 3500; the E-COL and E-HOLD instructions, library lines 3198 and 3200)","(ASK 355; module ECW in the Shared Library; the E-COL and E-HOLD instructions)")
rep(23,"(ASK 353; Shared Library lines 2647 and 3354, the footing reader ackFoot2024 and the grade-form test ackForm2024; line 3361, ETC; line 3406; line 2688, enf428Cure)","(ASK 353; Shared Library: the footing reader ackFoot2024 and the grade-form test ackForm2024; ETC; the cure reason that calls epsHold; enf428Cure)")
rep(45,"(`6.4e`, `Shared Library` lines 1458, 1468, 1477)","(`6.4e`, Shared Library)")
rep(54,"calls `gbEmit2024` (LIB 3950) running","calls `gbEmit2024` running")
rep(54,"`sckRecBody2024`/`sckRecAppend2024` (LIB 3949) so","`sckRecBody2024`/`sckRecAppend2024` so")
rep(56,"`sckRowsAudit2024`, LIB 3946-3948)","`sckRowsAudit2024`)")
# W4-9 and the retry count (line 12)
rep(12,"The first call nodes (`Judge Enforcer Call openrouter` via `ODV1 Direct LLM Call`, and its `Alt` and `R2 Alt` copies) carry no node retry;","The first call nodes carry no node retry (`Judge Enforcer Call openrouter` in the engine is a Code node that reads the batch reply; its `Alt` and `R2 Alt` copies call `ODV1 Direct LLM Call`);")
rep(12,"through the Retry Call nodes (3 tries each);","through the Retry Call nodes;")
# TRIAL sentence (W1 13187, W4 13186)
rep(36,"- TRIAL (logged, counting nowhere; a TRIAL item goes LIVE, is changed or is dropped only on the operator's ruling): `STANDS-FIT` (answer quotes >=6 words), `UND-SIDES`","- TRIAL (a TRIAL item is sent to the judge as a send-back item, its reason marked \"LAYERS (pkgLAY, Commitment 13, TRIAL)\"; left uncured it removes no seat and counts in no `drv_uncured`; merged into another item on the same line, that item's rule decides; a TRIAL item goes LIVE, is changed or is dropped only on the operator's ruling): `STANDS-FIT` (answer quotes >=6 words; its LINK STATE form is recorded only, not sent), `UND-SIDES`")
L[36]+=" Status: `UND-SIDES` and `STANDS-FIT` shown by runs."
# the cure line (W4-2; Wall 12919 item 11)
a=L[37].index("An uncured live `E-LAY` send-back item that fails Option A"); 
assert L[37].endswith("TRIAL items are logged UNCURED and count nowhere.")
L[37]=L[37][:a]+("An uncured live (not TRIAL) `E-LAY` send-back item is not counted at the send-back. When it was answered, raised no error and its row is not already UNCURED, `Send Back Record` attaches `lay_gate` to it, whether or not the answer meets Option A (`__oaSkip`: a replaceable `CHANGE TO` with identical grade and counts); Option A decides only the reason text, \"GATE RETRY (POLICY-43390-1a): Option A waives grade/count disagreement only; layer defect sent once to Gate\" when it is met and \"GATE RETRY: incomplete send-back layer cure sent once to Gate\" when it is not. `*Gate Build` (`gbEmit2024`) emits the item once to `E-GATE` (`src: 'E-LAY'`) quoting the missing layer defect, `gateCure2024` evaluates it via `eLayGateCure2024`/`eLayGateCtx2024` calling `LAY.cure`, `pkgOPA` skips `r.src === 'E-LAY'`, and it counts in `drv_uncured` if still uncured after the gate. A TRIAL item gets no `lay_gate`; its row reads \"CURE (pkgLAY, TRIAL: it removes no seat)\". "+ST_R)
# W4-3
rep(38,"- Engine-derived KEYSTONE and RESULT lines end with","- A KEYSTONE or RESULT line derived by the send-back apply (`sbApply2024`) ends with")
L[38]+=" The KEYSTONE and RESULT lines the cure recompute writes carry no GROUND."
# W4-7
rep(60,"Enforcer Needed? -> Enforcer Group Batch (`Enforcer Batch Split` -> `Enforcer Batch Primer` -> `Batch Rest` -> `Enforcer Group Batch Call openrouter`) -> Enforcer Record","Enforcer Needed? -> the enforcer batch (`Enforcer Group Batch Build` -> `Enforcer Group Batch Needed?` -> `Enforcer Batch Split` -> `Enforcer Batch Primer` -> `Enforcer Batch Rest Prep` -> `Enforcer Batch Rest?` -> `Enforcer Batch Rest Route` -> `Enforcer Batch Rest Direct openai` or `Enforcer Batch Rest Call openrouter` -> `Enforcer Group Batch Call openrouter` -> `Enforcer Resume`) -> Enforcer Record")
rep(60,"All judge enforcer, retry, resend, send-back, gate, and late-gate LLM calls route through `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`, with OpenAI direct HTTP on `Enforcer Batch Rest Direct openai`), and `Send Back Build`, `Gate Build`, and `Late Gate Build` handle Gemini `body.contents` uniformly alongside `messages` (`Shared Library` lines 2401, 2927, 2958, 3489).","In the batch only `Enforcer Batch Primer` is an Execute Workflow call to `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`); the rest of the batch goes through the HTTP Request nodes `Enforcer Batch Rest Direct openai` or `Enforcer Batch Rest Call openrouter`; `Enforcer Group Batch Call openrouter`, `Enforcer Call openrouter` and `Judge Enforcer Call openrouter` are Code nodes that hand out those replies (pkgPDS). Every Retry Call, Resend Call, Send Back Call, Gate Call and Late Gate Call node (panel, Alt and R2 Alt) is an Execute Workflow call to `ODV1 Direct LLM Call`. `Send Back Build`, `Gate Build`, and `Late Gate Build` handle Gemini `body.contents` uniformly alongside `messages`.")
# W4-8
rep(63,"Because Retry Call and Resend Call carry retryOnFail with onError continueRegularOutput, n8n's own retry does not fire on transport errors; each resend is the single retry and can add","No Retry Call or Resend Call node has retryOnFail set, and each has onError continueRegularOutput, so n8n makes no retry of its own; the one resend is the only retry and can add")
# status (W1 13177, 13185, 13187)
swap_status(22,ST_R)   # ASK 355
swap_status(44,ST_R)   # J6
swap_status(59,"Status: a CHANGE answer is shown by runs; KEEP, NO REPLY and NOT READ are live and UNEXERCISED until a run.")  # 624.5
assert L[47].endswith("Panel Tokens costs the three late calls."); L[47]+=" "+ST_R
assert L[66].endswith("in enf428."); L[66]+=" Status: confirm and hold are shown by runs; the fall back to sample 1 is live and UNEXERCISED until a run."
# ======== DRAFT 2: W4 Wall 13195 (chain joins; merge name) ========
rep(60,"Panel Cure Check -> Enforcer Build -> Enforcer Needed? -> the enforcer batch (`Enforcer Group Batch Build` -> `Enforcer Group Batch Needed?` -> `Enforcer Batch Split` -> `Enforcer Batch Primer` -> `Enforcer Batch Rest Prep` -> `Enforcer Batch Rest?` -> `Enforcer Batch Rest Route` -> `Enforcer Batch Rest Direct openai` or `Enforcer Batch Rest Call openrouter` -> `Enforcer Group Batch Call openrouter` -> `Enforcer Resume`) -> Enforcer Record -> Alternate Needed?.","Panel Cure Check -> Enforcer Build -> Judge Enforcer Build -> the enforcer batch (`Enforcer Group Batch Build` -> `Enforcer Group Batch Needed?` -> `Enforcer Batch Split` -> `Enforcer Batch Primer` -> `Enforcer Batch Rest Prep` -> `Enforcer Batch Rest?` -> `Enforcer Batch Rest Route` -> `Enforcer Batch Rest Direct openai` or `Enforcer Batch Rest Call openrouter` -> `Enforcer Group Batch Call openrouter`; when `Enforcer Group Batch Needed?` is no the batch is passed over, and when `Enforcer Batch Rest?` is no the path goes straight to `Enforcer Group Batch Call openrouter`) -> Enforcer Resume -> Enforcer Needed? -> Enforcer Call openrouter -> Enforcer Retry Build -> Enforcer Retry Needed? -> Enforcer Retry Call -> Enforcer Resend Build -> Enforcer Resend Needed? -> Enforcer Resend Call -> Enforcer Record -> Judge Enforcer Resume -> Judge Enforcer Needed?. The no branch of Enforcer Needed?, of Enforcer Retry Needed? and of Enforcer Resend Needed? goes to Enforcer Record.")
rep(45,"except in both panel (`Alternate Merge`) and alternate (`Alternate Merge 1`, `R2 Alternate Merge`) merges where a gate-resolved","except in the panel merge (`Alternate Merge Seat`) and the alternate merge (`Alternate Merge 1`), and in the child's merge of a second alternate pass, where a gate-resolved")
# ======== DRAFT 2: the enforcer is not DeepSeek (the part itself: RS.enforcer, luna; node name per W4 13195) ========
rep(61,"- A DEEPSEEK ENFORCER RETRY HALF WITH NO REPLY","- AN ENFORCER RETRY HALF WITH NO REPLY")
rep(13,"sent back whatever DeepSeek read","sent back whatever the enforcer read")
rep(16,"in DeepSeek's sentence","in the enforcer's sentence")
rep(67,"DeepSeek is given the same witness ledger","The enforcer is given the same witness ledger")
rep(67,"is put to DeepSeek as an item","is put to the enforcer as an item")
rep(67,"A DeepSeek verdict whose label","An enforcer verdict whose label")
rep(67,"(Enforcer Call deepseek)","(Enforcer Call openrouter)")
import re as _re
_n=0
for _i in list(L):
    _t=L[_i]
    _t2=_re.sub(r"(?<=\. )DeepSeek","The enforcer",_t); _t2=_t2.replace("DeepSeek","the enforcer")
    if _t2!=_t: _n+=_t.count("DeepSeek"); L[_i]=_t2
assert _n==5,_n
# ======== DRAFT 3: W4 Wall 13197 (E9) ========
rep(67,"get the same the enforcer check","get the same enforcer check")
rep(67,"the K-W / K-S3 call (Enforcer Call openrouter) is split and resent once when it fails (Enforcer Retry Build), as the second-reading calls are.","the K-W / K-S3 call (sent in the enforcer batch; its reply handed out by Enforcer Call openrouter) is split and resent once when it fails (Enforcer Retry Build), as the second-reading calls are. It fails on no reply, an error, no choices, finish_reason length, empty content, or a short reply (at least 2 item ids, 2 or more of them with no ENFORCER line). The items are cut into groups of at most 7 whole items, at least 2 groups, each sent once through Enforcer Retry Call openrouter; a message with fewer than 2 ITEM blocks, or whose blocks do not cover every id, is not split and not resent (esr_unsplit records why).")
out=[L[i] for i in range(1,len(b)+1) if i not in drop]
body='\n'.join(out)
bad=[m for m in ['—','–','Why:','WALL-','Size','2026-','first-run','Not shown','Unproven'] if m in body]
print('flags:',bad)
n=sys.argv[1] if len(sys.argv)>1 else '1'
open(f'part_09.1_draft{n}.md','w').write(body)
st='\n'+body
print(len(body),hashlib.md5(body.encode()).hexdigest(),len(out),'lines; stored',len(st),hashlib.md5(st.encode()).hexdigest())
