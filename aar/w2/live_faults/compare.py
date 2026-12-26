import json,re,sys
D=sys.argv[1]
def grades(c):
    g={}
    for j in c['panel_judgments']:
        v=j['verdict_ledger'] or {}
        for k in('links','answer_checks','collisions'):
            for x in v.get(k,[]): g[j['seat'],k,x['id']]=(x.get('status') or x.get('grade'))
        g[j['seat'],'removed','']=j.get('removed'); g[j['seat'],'tag','']=j.get('verdict_tag')
    return g
def strip(o):
    if isinstance(o,list): return [strip(x) for x in o]
    if isinstance(o,dict): return {k:strip(v) for k,v in o.items() if not re.search(r'(_at|^at|^ms|elapsed_ms)$',k)}
    return re.sub(r'\d+ms','ms',o) if isinstance(o,str) else o
def diff(a,b,p=''):
    if a==b: return []
    if isinstance(a,dict) and isinstance(b,dict): return sum((diff(a.get(k),b.get(k),p+'.'+str(k)) for k in dict.fromkeys([*a,*b])),[])
    if isinstance(a,list) and isinstance(b,list) and len(a)==len(b): return sum((diff(x,y,p+f'[{i}]') for i,(x,y) in enumerate(zip(a,b))),[])
    return [(p,a,b)]
for f in('a1329','b2220'):
    a,b=(json.load(open(f'{D}/out_{e}_{f}.json')) for e in('live','lf'))
    print('=====',f,'calls',len(a['sent']),len(b['sent']))
    for i,(x,y) in enumerate(zip(a['sent'],b['sent'])):
        if x['id']!=y['id'] or x['md']!=y['md']:
            l,m=x['last'],y['last']; n=next((k for k in range(min(len(l),len(m))) if l[k]!=m[k]),-1)
            print('PROMPT DIFFERS',i,x['id'],y['id'],len(l),len(m),'|',repr(l[max(0,n-60):n+160]),'<>',repr(m[max(0,n-60):n+260]))
    ga,gb=grades(a['c']),grades(b['c'])
    print('grades',len(ga),'differ:',[(k,ga.get(k),gb.get(k)) for k in dict.fromkeys([*ga,*gb]) if ga.get(k)!=gb.get(k)])
    df=diff(strip(a['c']),strip(b['c'])); print('record differs at',len(df))
    for p,x,y in df[:30]: print('  ',p,'|',repr(x)[:230],'<>',repr(y)[:330])
