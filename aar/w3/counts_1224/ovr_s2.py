import json
D='ovr/override_fact_r78_raw_774e1fe1a/'
def W(s,n=99999): return ' '.join(str(s).split())[:n]
def J(n):
    import glob
    f=glob.glob(D+'ts78_of_%s_*.raw.json'%n)[0]; d=json.load(open(f)); t=d['raw_text']
    return json.loads(t[t.index('{'):t.rindex('}')+1]),t
out=[]
for n in ('05','06'):
    j,t=J(n); out.append('== %s items: %s'%(n,[(i.get('id'),i.get('kind'),sorted(k for k in i if k not in('id','layers'))) for i in j['items']]))
    for i in j['items']:
        if i.get('id')=='CK': out.append('   CK: '+W(json.dumps(i,ensure_ascii=False)))
    out.append('   any "fact"/"OVERRIDE"/"concede" in text: %s %s %s'%('"fact"' in t,'OVERRIDE' in t,'concede' in t.lower()))
j,t=J('04'); out.append('== 04 whole: '+W(t))
j,t=J('08'); out.append('== 08 lead text: '+W(t[:t.index('{')])); out.append('   replies: %s'%[(r.get('item_id'),r.get('action'),r.get('new_grade')) for r in j['replies']]); out.append('   mentions fact/OVERRIDE/CK: %s %s %s'%('"fact"' in t,'OVERRIDE' in t,'"CK"' in t))
j,t=J('10'); out.append('== 10 decisions: %s'%[(d.get('seat'),d.get('item_id'),d.get('decision') or d.get('ruling') or d.get('action'),W(d.get('layers',{}).get('l4'),200)) for d in j['decisions']]); out.append('   keys of a decision: %s'%sorted(j['decisions'][0].keys()))
j,t=J('07'); ck=[i for i in j['items'] if i.get('id')=='CK'][0]; out.append('== 07 CK item: '+W(json.dumps(ck,ensure_ascii=False))); 
from collections import Counter
out.append('   07 grades: %s'%Counter((i.get('kind'),i.get('grade')) for i in j['items']))
for n in ('01','02'):
    j,t=J(n); ck=[l for l in j['links'] if l.get('id')=='CK'][0]; out.append('== %s link CK: '%n+W(json.dumps(ck,ensure_ascii=False)))
    out.append('   %s other top-level mention of concede/keystone in statement_answers: %s'%(n,[ (s.get('id'),s.get('grade')) for s in j['statement_answers']]))
open('ovr/slice2_sendbacks.txt','w').write('\n'.join(out)); print('\n'.join(out))
