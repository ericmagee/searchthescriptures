import json,re,collections,sys
sys.path.insert(0,'.'); from claims import *
VR=re.compile(r'((?:[123] )?[A-Z][a-z]+(?: of Solomon)?) (\d+):(\d+)')
def full(r,rk,ref):
    for h,b in blocks(R[r][rk] or ''):
        tg=set(x for l in b for x in TAG.findall(unq(l)))
        if {'1','2','3','4'}<=tg and any(ref in l for l in b if START.match(l)): return True
    return False
c=collections.defaultdict(collections.Counter); P=[]
for r in RUNS:
    for k in ORD:
        side='Oracle' if ORA.get(r,'D')==k[0] else 'other'
        for l in (R[r][k] or '').split('\n'):
            u=unq(l)
            if re.search(r'\bMEANS\s*:',u) and not START.match(l):
                tg=set(TAG.findall(u)); lack=not {'2','3'}<=tg; P.append((r,k,side,l,lack))
                if lack:
                    m=re.search(r'PROVEN IN \[?(\w\w\d)',u); v=VR.search(l)
                    if not m: c[side]['lacks, names no block']+=1
                    else: c[side]['lacks, named round holds the verse in a block with all four' if v and full(r,m[1],' '.join(v.group(1).split())+f' {v[2]}:{v[3]}') else 'lacks, named round holds no such block']+=1
                else: c[side]['has both']+=1
print({k:dict(v) for k,v in c.items()})
rows=json.load(open('claims.json')); lack=[x for x in rows if x['kind']=='L4 line' and x['miss']]
print('per debate lacking L4', collections.Counter((x['run'],x['k'],x['side']) for x in lack))
B='rep/reports/phase2_readers_paid_test_6eb1492a7/'
j=json.load(open(B+'run_72_raw_replies.json')); print(type(j), list(j)[:10] if isinstance(j,dict) else len(j))
def entries(o,out):
    if isinstance(o,dict):
        t=o.get('raw_text')
        if isinstance(t,str) and 'P1' in str(o.get('stage')):
            try:
                for e in json.loads(t[t.index('{'):t.rindex('}')+1]).get('entries') or []: out.append((o['stage'],e))
            except Exception as x: pass
        for v in o.values(): entries(v,out)
    elif isinstance(o,list):
        for v in o: entries(v,out)
n=lambda s: re.sub(r'[^a-z0-9]+',' ',s.lower()).strip()
tot=collections.Counter(); hits=[]
for r in RUNS:
    try: o=json.load(open(B+f'run_{r}_raw_replies.json'))
    except Exception: print('no readings',r); continue
    es=[]; entries(o,es); seen=set()
    for st,e in es:
        if not isinstance(e,dict): continue
        q=n(str(e.get('quote',''))); 
        if len(q)<15 or (e.get('round'),q[:80]) in seen: continue
        seen.add((e.get('round'),q[:80])); rk=e.get('round'); side='Oracle' if rk and ORA.get(r,'D')==rk[0] else 'other'
        tot[(side,'entries')]+=1
        a=[x for x in rows if x['run']==r and x['k']==rk and q[:60] in n(x['l'])]
        p=[x for x in P if x[0]==r and x[1]==rk and q[:60] in n(x[3])]
        if any(x['miss'] and x['kind']=='L4 line' for x in a): tot[(side,'on an [L4] line lacking a layer')]+=1; hits.append((r,rk,e.get('class'),e['quote'][:120]))
        elif any(x['kind']=='L4 line' for x in a): tot[(side,'on an [L4] line with all layers')]+=1
        elif p: tot[(side,'on a press '+('lacking' if p[0][4] else 'full'))]+=1
        else: tot[(side,'elsewhere')]+=1
for k,v in sorted(tot.items()): print(k,v)
print(hits)
for x in lack: print(x['run'],x['k'],x['side'],x['miss'],'|',x['h'][:50],'|',x['l'][:150])
