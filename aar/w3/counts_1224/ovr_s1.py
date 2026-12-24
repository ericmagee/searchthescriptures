import json,glob,re,sys
D='ovr/override_fact_r78_raw_774e1fe1a/'
FACT='that Mary is of the house of David'
def W(s): return ' '.join(str(s).split())
def load(f):
    d=json.load(open(f)); t=d['raw_text']
    try: j=json.loads(t)
    except Exception:
        try: j=json.loads(t[t.index('{'):t.rindex('}')+1])
        except Exception: j=None
    return d,t,j
out=[]
for f in sorted(glob.glob(D+'ts78_of_*.raw.json')):
    d,t,j=load(f); n=f.split('/')[-1][8:-9]
    out.append('\n===== %s | stage %s | seat %s | model %s | chars %d | valid JSON %s'%(n,d.get('stage'),d.get('seat'),d.get('model'),len(t),j is not None))
    if j is None: continue
    out.append('  top keys: '+str({k:(len(v) if isinstance(v,(list,dict,str)) else v) for k,v in j.items()}))
    for ca in j.get('concede_answers') or []:
        fact=ca.get('fact')
        out.append('  CONCEDE id=%s answer=%s fact=%r exact=%s'%(ca.get('id'),ca.get('answer'),fact,fact==FACT))
        for l in ca.get('lines',[]): out.append('    LINE: '+W(l))
        L=ca.get('layers') or {}
        for k in ('l1','l2','l3'): out.append('    %s: %s'%(k.upper(),W(L.get(k))))
        out.append('    LINKS: '+W(json.dumps(L.get('links'),ensure_ascii=False)))
        out.append('    L4 (%d chars): %s'%(len(str(L.get('l4'))),W(L.get('l4'))))
    if 'limitation' in j: out.append('  LIMITATION: '+W(j['limitation']))
open('ovr/slice1_concede_answers.txt','w').write('\n'.join(out))
print('\n'.join(out))
