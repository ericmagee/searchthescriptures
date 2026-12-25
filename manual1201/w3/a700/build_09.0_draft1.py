import hashlib,sys
B=open('../manual1201/live/part_09.0.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='1d0a617666a7e1bfcf9a75c9a0b9b356'
b=B.split('\n'); L={i+1:x for i,x in enumerate(b)}; drop=set([1,len(b)])
assert L[1]=='' and L[len(b)]=='' and len(b)==73,(len(b),)
ST_U="Status: live and UNEXERCISED until a run."
def rep(i,a,c):
    assert L[i].count(a)==1,(i,a,L[i].count(a)); L[i]=L[i].replace(a,c)
# 4 CURE CALLS: live routing facts plus the constraints of version 330 (Wall 12883 B)
assert L[4].startswith('- CURE CALLS: every cure call')
L[4]=("- CURE CALLS: every cure call and follow-up call goes through the sub-workflow ODV1 Cure Call (§1). The parent's call nodes are Execute Workflow nodes (one item at a time, waiting for the reply): Cure Call openrouter, Panel Cure Call 1 to 3 openrouter, Alternate Cure Call openrouter, R2 Alternate Cure Call openrouter, and FUM Call Cure, Panel 1 to 3, Alternate and R2 Alternate openrouter. Each sends `route`, `body` (`cure.body`, or `fum.body` on a follow-up), `parent_exec` (the parent execution id) and `item`. The route is the place of the seat's provider family in the list deepseek, openai, gemini, grok, mimo, openrouter, skip, anthropic (0 to 7): `cure.skip ? 6 : cure.jidx`. In the child, Prepare Cure Request removes the keys §4 forbids and shapes the body for the provider; Cure Call Route sends 0 to 5 and 7 to that provider's call node and 6 to Skip Return (the Build item comes back unchanged); any other route goes to Provider Removed Stop, which fails the run; Normalize Cure Response turns a Gemini or Anthropic reply into the OpenAI form. The calls keep the bodies, credentials, 900 s timeout and continue-on-error; the header `x-grok-conv-id` is `odv1-<parent execution id>`. The parent node returns the raw reply, so the Normalize, FUM Needed? and FUM Merge nodes and the Shared Library read it as before. The x-ai reasoning relay cannot read parent nodes from the child: a cure body sent to an x-ai model carries no relayed reasoning. A change to a cure call body is made once, in the child.")
NEW4=("- A PANEL SEAT WITH ONLY TRIAL ITEMS GETS NO CURE CALL (`cure_trial_resend`, Init Seats; Panel Cure Needed? and Panel Cure Build 1 to 3): unless the run sends `cure_trial_resend:true`, no cure call is made for a panel seat that holds no LIVE item and no unanswered item (`trial_only_skip`, `trial_skipped`); its TRIAL rows are logged and its `drv_uncured` is 0. With `cure_trial_resend:true` the TRIAL-only items are asked.")
# status lines (W1 to confirm)
assert L[11].endswith('is unchanged.'); L[11]+=" "+ST_U
assert L[12].endswith('reach that model.'); L[12]+=" "+ST_U
assert L[64].endswith('a cache read is not guaranteed.'); L[64]+=" "+ST_U
out=[]
for i in range(1,len(b)+1):
    if i in drop: continue
    out.append(L[i])
    if i==4: out.append(NEW4)
body='\n'.join(out)
bad=[m for m in ['—','–','Why:','WALL-','Size','2026-','first-run','library line','Library` line','Not shown','Unproven'] if m in body]
print('flags:',bad)
n=sys.argv[1] if len(sys.argv)>1 else '1'
open(f'part_09.0_draft{n}.md','w').write(body)
st='\n'+body+'\n'
print(len(body),hashlib.md5(body.encode()).hexdigest(),len(out),'lines; stored',len(st),hashlib.md5(st.encode()).hexdigest())
