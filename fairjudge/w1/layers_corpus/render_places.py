import json,hashlib,re,sys
j=json.load(open(sys.argv[1]));T,N,P=j['T'],j['N'],j['P']
F=re.search(r"at L4, (footed on Acts 2:30.*?\(\[L3\]\))",P[0][2]).group(1)
nm={'g8':'Drift Guard 8, Christ\'s biological father','s519':'Sight 519, Biological Father: Joseph Named','s1578':'Sight 1578, The Virgin-Birth Defense Tested Row by Row','c76':'Conclusion 76','s32':'Sight 32, step (4)','s1822':'Sight 1822, Flesh After His Kind','s1826':'Sight 1826, The Promised Sons'}
o=[]
o.append('# Layer 4 statements that do not show all three lower layers: every change, before and after\n')
o.append('Nothing here is written yet. No finding changes: Joseph knew Mary his wife, the father is Joseph, and the withholding runs from the taking to the birth. Each change only gives the statement the three lower layers that it skipped.\n')
o.append('## The footing used in seven of the places\n\n> '+F+'\n\nBelow, **THE FOOTING** stands for these words. In Part 2 they are written out whole.\n')
o.append('## Part 1. The places\n')
for x,(k,a,b,n,_) in enumerate(P,1):
    c=b.replace(F,'**THE FOOTING**')
    o.append(f'### {x}. {nm[k]}'+(' (stands in two places, both changed)' if n==2 else '')+f'\n\nBEFORE: {a}\n\nAFTER: {c}\n')
o.append('## Part 2. Each row whole, as it would read. New words are in bold.\n')
for k in T:
    t=T[k]
    for kk,a,b,n,_ in P:
        if kk==k: t=t.replace(a,'\u0001'+b+'\u0002')
    assert t.replace('\u0001','').replace('\u0002','')==N[k]
    t=re.sub('\u0001(.*?)\u0002',lambda m:'**'+m.group(1)+'**',t,flags=re.S)
    o.append(f'### {nm[k]}\n\n(md5 now {hashlib.md5(T[k].encode()).hexdigest()}, after {hashlib.md5(N[k].encode()).hexdigest()})\n\n{t}\n')
open(sys.argv[2],'w').write('\n'.join(o)); print(len(P),len('\n'.join(o)))
