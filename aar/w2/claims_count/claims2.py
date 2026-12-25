import json,re,collections,random
from claims import *
T=collections.defaultdict(collections.Counter); ex=collections.defaultdict(list); byr=collections.defaultdict(collections.Counter)
INF=re.compile(r"\b(?:[Ss]o|[Tt]herefore|[Tt]hus|[Hh]ence|[Cc]onsequently|must|means that|cannot|shows? that|it follows)\b")
for r in RUNS:
    for k in ORD:
        t=R[r][k] or ''; side='Oracle' if ORA.get(r,'D')==k[0] else 'other'
        for h,b in blocks(t):
            alltags=set(x for l in b for x in TAG.findall(unq(l)))
            for l in b:
                u=unq(l)
                if re.search(r'\bMEANS\s*:',u) and not START.match(l):
                    tg=set(TAG.findall(u)); key=('L2+L3' if {'2','3'}<=tg else 'L2 only' if '2' in tg else 'L3 only' if '3' in tg else 'neither')+(' +PROVEN IN' if 'PROVEN IN' in u else '')
                    T['press '+side][key]+=1; ex['press '+side+key].append((r,k,l.strip()[:300])); byr['press '+side][k[1:]+(' lacks' if not {'2','3'}<=tg else ' full')]+=1
                elif not TAG.search(u) and not START.match(l) and len(u)>40 and INF.search(u) and not re.match(r'^\s*[-*]?\s*\[(?:CR|DR)\d',l) and not re.search(r'COUNT|CHANGED|NO CHANGE|GRANT',u):
                    key='in a block with L1 to L4' if {'1','2','3','4'}<=alltags else 'in a block with some layers' if alltags else 'in a block with no layer'
                    T['untagged '+side][key]+=1; ex['untagged '+side+key].append((r,k,l.strip()[:300])); byr['untagged '+side][k[1:]+' '+key[-9:]]+=1
        # declared links
        for h,b in blocks(t):
            m=re.match(r'^[#\s*]*(?:LINK|Link)\s+([A-Z]?\d+)|^[#\s*]*([CD]\d)\b',h)
            if m: byr['links '+side][k[1:]]+=0
for a in T: print(a,sum(T[a].values()),dict(T[a].most_common()))
for a in byr: print(a,dict(sorted(byr[a].items())))
random.seed(3)
for a in ex:
    if 'neither' in a or 'untagged' in a:
        print('---',a,len(ex[a]))
        for x in random.sample(ex[a],min(4,len(ex[a]))): print('  ',x)
