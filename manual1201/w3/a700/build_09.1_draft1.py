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
out=[L[i] for i in range(1,len(b)+1) if i not in drop]
body='\n'.join(out)
bad=[m for m in ['—','–','Why:','WALL-','Size','2026-','first-run','Not shown','Unproven'] if m in body]
print('flags:',bad)
n=sys.argv[1] if len(sys.argv)>1 else '1'
open(f'part_09.1_draft{n}.md','w').write(body)
st='\n'+body
print(len(body),hashlib.md5(body.encode()).hexdigest(),len(out),'lines; stored',len(st),hashlib.md5(st.encode()).hexdigest())
