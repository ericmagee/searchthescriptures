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
out=[L[i] for i in range(1,len(b)+1) if i not in drop]
body='\n'.join(out)
bad=[m for m in ['—','–','Why:','WALL-','Size','2026-','first-run','s82','library line','Not shown','Unproven'] if m in body]
print('flags:',bad)
n=sys.argv[1] if len(sys.argv)>1 else '1'
open(f'part_14.0_draft{n}.md','w').write(body)
st='\n'+body+'\n'
print(len(body),hashlib.md5(body.encode()).hexdigest(),len(out),'lines; stored',len(st),hashlib.md5(st.encode()).hexdigest())
