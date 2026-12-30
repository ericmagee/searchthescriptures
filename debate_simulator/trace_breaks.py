"""python3 -I trace_breaks.py : every break a judge wrote in the stored live debates, and what each later stage did with it."""
import gzip,json,glob,re
def mend(t):
    for _ in range(14):
        try: return json.loads(t)
        except json.JSONDecodeError as e:
            q=t.rfind('}',0,e.pos)
            if q<0: return None
            t=t[:q]+t[q+1:]
    return None
def load(t):
    t=re.sub(r'^\s*```(?:json)?|```\s*$','',t.strip()); return mend(t) if t else None
def walk(o,p=''):
    if isinstance(o,dict):
        i=o.get('id') or o.get('item_id') or o.get('collision_id')
        if isinstance(i,str) and re.fullmatch(r'P\d+',i): yield p,i,o
        for k,v in o.items(): yield from walk(v,p+'/'+k)
    elif isinstance(o,list):
        for v in o: yield from walk(v,p)
KEY=('grade','new_grade','action','decision','proposed_grade','enforcer_grade','to')
tot=[]
for f in sorted(glob.glob('material/live_debate_*.json.gz')):
    b=json.loads(gzip.open(f).read()); d=f[21:-8]
    enf={}
    for s in ('sol62','ember11'):
        for st,t in zip(b['steps'].get(s,[]) or [s]*9,b['replies'].get(s,[])):
            j=load(t)
            if j is None: continue
            for p,i,o in walk(j): enf.setdefault((o.get('seat') or o.get('judge') or '*',i),[]).append((s,st,{k:o[k] for k in KEY if k in o},(o.get('why') or o.get('reason') or o.get('statement') or o.get('why_not_fit') or '')[:260]))
    for s in b['steps']:
        if s.startswith(('p6','sol62','ember')): continue
        tr={}
        for st,t in zip(b['steps'][s],b['replies'][s]):
            j=load(t)
            if j is None: tr.setdefault('BAD',[]).append(st); continue
            for p,i,o in walk(j):
                g={k:o[k] for k in KEY if k in o}
                if g: tr.setdefault(i,[]).append((st,g,o))
        for i,L in tr.items():
            if i=='BAD': continue
            if any('BROKEN' in json.dumps(g) for _,g,_ in L): tot.append((d,s,i,L,[(k,v) for k,v in enf.items() if k[1]==i and k[0] in (s,'*')],tr.get('BAD')))
if __name__=='__main__':
    print(len(tot))
    for d,s,i,L,e,bad in tot:
        o=[x for x in L if 'BROKEN' in json.dumps(x[1])][0][2]
        print('##',d,s,i,o.get('def_link') or o.get('chal_link'),o.get('verse'),'BAD' if bad else '')
        for st,g,_ in L: print('    ',st,g)
        for k,v in e:
            for x in v: print('      ENF',x[0],x[1],k[0],x[2],x[3][:170])
