import hashlib,sys
B=open('../manual1201/hist/14.0_baseline_v340.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='cd6c7149bd6a924216444f574659cff7'
b=B.split('\n'); L={i+1:x for i,x in enumerate(b)}; drop=set([1,len(b)])
assert L[1]=='' and L[len(b)]=='' and len(b)==24,(len(b),)
ST_U="Status: live and UNEXERCISED until a run."
def rep(i,a,c):
    assert L[i].count(a)==1,(i,a,L[i].count(a)); L[i]=L[i].replace(a,c)
def cut_from(i,a,tail=''):
    k=L[i].find(a); assert k>0,(i,a); L[i]=L[i][:k].rstrip()+tail
# 6 heading of the later rules
L[6]="- Rules written after the text above (where one differs from the text above it in this section, the later rule is right):"
# 7 switch
rep(7,"runs on every fresh run unless the run body sends question_trial:false; in a regrade it runs only when question_trial:true is sent.","runs only when the run body sends question_trial:true or qr_enabled:true, on a fresh run and on a regrade alike. With neither sent, the round does not run.")
# 11 answer route
rep(11,"by its own route (the direct Anthropic route or OpenRouter), the defender first, then the challenger; at most 250 words.","called through the provider its `model_config` row names (the nine provider families, §10; ODV1 Direct LLM Call), the defender first, then the challenger; when both debaters are on the same provider route the two answers are asked in one batch; at most 250 words.")
rep(11,"send max_tokens 16000 on both routes.","send max_tokens 16000 on every route.")
# 12 block placement
rep(12,', before "DEBATE TRANSCRIPT" in each judge body.',', in each judge body after the transcript, at the end of the message that holds "DEBATE TRANSCRIPT".')
# 13 fault
rep(13," The round is also skipped when a panel judge seat is not an OpenRouter seat, or when a debater's family is neither Anthropic nor OpenRouter."," No seat is skipped for its provider: the judges' questions and the debaters' answers are called for every one of the nine provider families.")
# 16 status
cut_from(16," Not shown by a run."," Status: shown by runs; the round in a regrade is live and UNEXERCISED until a run.")
# 18 continuation
rep(18,"(switch qr_follow, on whenever the round runs unless qr_follow:false is sent;","(switch qr_follow, on only when the round runs and the run body sends qr_follow:true;")
rep(18,"The debater answers by its own route.","The debater answers as in the first pass.")
cut_from(18," Not shown by a run."," Status: shown by runs.")
# 23
L[23]="    - Acts whenever the question round runs. "+ST_U
# ======== DRAFT 2: W1 Wall 13153 status ========
L[23]="    - Acts whenever the question round runs. Status: shown by a run."
rep(11,'so an empty cut-off reply is never treated as answered.','so an empty cut-off reply is never treated as answered. Status of the cut-off line: live and UNEXERCISED until a run.')
rep(14,'(first_reply, second_reply; QR Final).','(first_reply, second_reply; QR Final; the second reply is live and UNEXERCISED until a run).')
# ======== DRAFT 2: W4 Wall 13154 ========
rep(3,"Regrade Load -> citation check -> Panel Build ->","Regrade Load -> citation check and quote report -> Close Enforcer Build, Assume Check Build, the close group batch, Close Enforcer Record -> Regrade After Quotes? -> Panel Build ->")
rep(3,"Rounds, synthesis, single judge and save are not re-run.","Rounds, synthesis, single judge and save are not re-run; the close enforcer and the assume check are run again.")
rep(5,"takes `rulebook:'draft'` and the test inputs","takes `rulebook:'draft'` or `rulebook:'chain'` and the test inputs")
rep(11,"called through the provider its `model_config` row names (the nine provider families, §10; ODV1 Direct LLM Call), the defender first, then the challenger; when both debaters are on the same provider route the two answers are asked in one batch; at most 250 words.","by the route of its provider family: an anthropic seat by the direct Anthropic call nodes (QR Answer D anthropic, QR Answer C anthropic); an openrouter seat by the OpenRouter call nodes (QR Answer, QR Answer C openrouter); an openai, gemini, grok, mimo, deepseek, qwen or meta seat through ODV1 Direct LLM Call. In a regrade the route is read from the saved row's model: a model named `anthropic/` goes to Anthropic, `qwen4-max` to qwen, `muse-spark-` to meta, and every other model to OpenRouter. The defender is asked first, then the challenger; when every challenger question takes the same route as the defender's, both sides' questions are sent together through the defender's nodes, and the continuation pass does the same. An answer is at most 250 words.")
rep(12,"the send-back, the gate, the late gate, cures 1 to 3, the reserve, the alternates in the engine and in the child, and the panel check.","the send-back, the gate, the late gate, cures 1 to 3, the reserve, the early alternate, the alternates in the engine and in the child, the judge contradiction check, Panel Payloads and the panel check.")
rep(13," No seat is skipped for its provider: the judges' questions and the debaters' answers are called for every one of the nine provider families.",' A debater seat of a provider family outside the nine (§10) is not asked, and the reason is recorded: "the <side> seat is of family <x>, which the question round does not route". The other recorded reasons: no question passed the checks, for the round or for one side; the saved row names no model for a side (in a regrade); a side has no seat; no follow-up was asked or none passed the checks; and any caught error, named by its node.')
rep(18,"one whose words are not found;","one whose words are not found; one that names a Q<n> that does not exist; one whose words are missing or shorter than 8 characters; a reply that is neither NONE nor a continuation;")
rep(20,"A question repeats when it is put to the same debater and both of its quotes","A question repeats when it is put to the same debater, its closing round and its earlier round are those of the earlier judge's question, and both of its quotes")
out=[L[i] for i in range(1,len(b)+1) if i not in drop]
body='\n'.join(out)
bad=[m for m in ['—','–','Why:','WALL-','Size','2026-','first-run','s82','library line','Not shown','Unproven'] if m in body]
print('flags:',bad)
n=sys.argv[1] if len(sys.argv)>1 else '1'
open(f'part_14.0_draft{n}.md','w').write(body)
st='\n'+body+'\n'
print(len(body),hashlib.md5(body.encode()).hexdigest(),len(out),'lines; stored',len(st),hashlib.md5(st.encode()).hexdigest())
