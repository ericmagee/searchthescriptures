import json,re,unicodedata,sys
raw=open('/root/.claude/projects/-home-claude/25c53118-408e-5b9f-a314-6593b8f02ba2/tool-results/mcp-Supabase-execute_sql-liykfbdraans.txt').read()
try: res=json.loads(raw)['result']
except Exception: res=raw
i=res.index('[{"d":'); D=json.JSONDecoder().raw_decode(res[i:])[0][0]['d']
tok={'ODV1-mxzhlofw-1evc50lz':77,'ODV1-mxz3q8a0-49x0h403':76,'ODV1-mxyva4gp-hwl2f9bv':75,'ODV1-mxyoeg3i-jsd223cs':74,'ODV1-mxy7iqtm-fx45jw5r':73,'ODV1-mxxxqw4f-lmxyk7an':72}
sh={tok[t]:set().union(*[set(x or []) for x in v.values()]) for t,v in D['sheets'].items()}
print({n:len(s) for n,s in sorted(sh.items())})
lx=D['lx']
def isf(m):
    m=(m or '').strip()
    if not m: return False
    if m[0]=='H':
        sg=[x for x in re.split(r'[/\s]',m[1:]) if x and x[0]!='S']; main=sg[-1] if sg else ''
        # note the live code reads the last segment, dstrong tag included
        if re.match(r'Tn\b',main,re.I): return False
        return bool(re.match(r'[TCRPc]',main))
    if re.match(r'PRT-N\b',m,re.I): return False
    return bool(re.match(r'^(?:T|CONJ|COND|PREP|PRT|INJ|P|R|C|D|K|I|X|Q|F|S)$',re.split(r'[\s-]',m)[0]))
def isfh(m):
    m=(m or '').split(' dstrong')[0]
    return isf(m)
ow={};km={}
for b,c,v,s,m,t in D['ow']: ow.setdefault((b,c,v),[]).append((s,m,t))
for b,c,v,w,s in D['k']: km.setdefault((b,c,v),[]).append((w,s))
def norm(x):
    x=unicodedata.normalize('NFD',(x or '').lower()); x=''.join(ch for ch in x if not unicodedata.combining(ch))
    x=x.replace('ph','f').replace('ch','h').replace('kh','h').replace('ts','s').replace('tz','s')
    return re.sub(r'[^a-zα-ωא-ת]','',x).replace('ς','σ')
def words(vs):
    r=[]
    for vk in vs:
        for s,m,t in ow.get(vk,[]):
            if s in lx and not isfh(m) and s not in r: r.append(s)
    return r
B=json.load(open('sheet2/blocks.json'))
tl=lambda s:len(s)+len(lx[s][0] or '')+3+(lx[s][2] or 0)+1
STOP=set('the a an of to and in is was be he she his her it that for with on as from by not or i they you this which used word words hebrew greek sense marking who whom at into'.split())
tot={}
det=[]
for o in B:
    n=o['run']; T=tot.setdefault(n,dict(lines=0,vl=set(),va=set(),nar=set(),unm=0,un_on=0,nar_miss_lines=0,unmv=set(),nb=0))
    T['lines']+=1
    l1=[tuple(x) for x in o['l1']]; al=[tuple(x) for x in o['all']]
    wl=words(l1); wa=words(al+l1)
    T['vl']|=set(wl)-sh[n]; T['va']|=set(wa)-sh[n]
    txt=o['l2']; toks=[norm(x) for x in re.findall(r"[^\W\d_][\w'ʾʿ’ʼ-]*",txt)]; toks=[t for t in toks if len(t)>2]
    ts=set(toks)
    hit=set()
    for vk in dict.fromkeys(l1+al):
        for s,m,t in ow.get(vk,[]):
            if s not in lx: continue
            for form in (norm(lx[s][0]),norm(lx[s][1]),norm(re.sub(r'[./]','',t or ''))):
                if len(form)>2 and form in ts: hit.add(s)
    byname=bool(hit)
    if not hit:
        for vk in dict.fromkeys(l1+al):
            for w,s in km.get(vk,[]):
                if norm(w) in ts and w.lower() not in STOP and len(w)>2:
                    for q in s.split('+'):
                        if q in lx: hit.add(q)
        o['kjv']=bool(hit)
    miss=hit-sh[n]
    if not hit: T['unm']+=1; T['unmv']|=set(wl)-sh[n]
    T['nar']|=miss
    if miss: T['nar_miss_lines']+=1
    det.append((n,o['rnd'],l1,'spell' if byname else ('kjv' if hit else 'none'),sorted(hit),sorted(miss),txt[:110].replace('\n',' ')))
for n,T in sorted(tot.items()):
    c=lambda st:sum(tl(s) for s in st)
    fb=T['nar']|T['unmv']
    print(n,'lines',T['lines'],'| L1 verse +',len(T['vl']),c(T['vl']),'| all block verses +',len(T['va']),c(T['va']),'| only named +',len(T['nar']),c(T['nar']),'| no match lines',T['unm'],'| named, fallback verse +',len(fb),c(fb))
json.dump(det,open('sheet2/det.json','w'),ensure_ascii=False)
from collections import Counter
print(Counter(d[3] for d in det))
for d in det:
    if d[5]: print(d)
