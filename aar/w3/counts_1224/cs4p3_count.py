import json,glob,re,collections
W={'RUN72_R2':([],[1]),'RUN72_R3':([],[0]),'RUN74_R2':([3],[0]),'RUN75_R3':([],[0]),'P2_RUN77_R3':([3],[]),'PARTB':([2,3,4],[0,1]),'HOUSE':([0],[]),'7_14':([0],[])}
order=['HOUSE','7_14','PARTB','RUN72_R2','RUN72_R3','RUN74_R2','RUN75_R3','P2_RUN77_R3']
def key(i):
    for k in order:
        if i.endswith(k) : return k
out=[];tot=collections.Counter();ok=collections.Counter()
for f in sorted(glob.glob('cs4p3/circular_step_d4_raw_p3/*.json')):
    d=json.load(open(f)); m=d['model']; i=d['input_id']; k=key(i); clear,stand=W[k]
    t=d['raw_text'] or ''
    try:
        j=json.loads(t[t.find('{'):t.rfind('}')+1]); fl=sorted({x.get('step1_idx') for x in j.get('flags',[])}); st=j.get('stands'); bad=''
        types=[(x.get('step1_idx'),x.get('flag_type'),x.get('reason_code')) for x in j.get('flags',[])]
    except Exception as e:
        fl=None; st=None; bad='UNPARSED'; types=[]
    tag='sol62' if 'sol62' in f else 'luna'
    if fl is None: p=False; why='unparsed'
    else:
        miss=[c for c in clear if c not in fl]; wrong=[s for s in stand if s in fl]; extra=[x for x in fl if x not in clear and x not in stand]
        p=not miss and not wrong; why=f'missed {miss} wrongly flagged {wrong} other {extra}'
    tot[tag]+=1; ok[tag]+=p
    out.append(f"{tag} | {i} | rep{d['rep']} | flags {fl} | stands {st} | key clear {clear} stand {stand} | {'PASS' if p else 'FAIL'} | {why} | empty={d.get('empty_reply')} | {types}")
open('cs4p3/marks_p3.txt','w').write('\n'.join(out)+'\n')
for t in tot: print(t, ok[t],'of',tot[t])
for l in out:
    if 'FAIL' in l: print(l[:330])
