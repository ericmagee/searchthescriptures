# The finished sheet first, as the engine's own joining code left it (finished_sheet.json, kept from the run's state), and the grades as first written beside it.
# Sets the collision grades of a paid run beside those of the live debate and of earlier runs. python3 -I sheet_beside.py <date_time> <seat> <folder in reports> <title> [name=folder ...]
import json,gzip,sys,collections
when,seat,out,title=sys.argv[1:5]; R='reports/'
def sheet(ts):
    c,l,a={}, {}, []
    for t in ts:
        d=json.loads(t[t.index('{'):t.rindex('}')+1])
        for x in d.get('collisions') or []: c[x['id']]=x
        for x in d.get('links') or []: l[x['id']]=x
        a+=d.get('answer_checks') or []
    return c,l,a
raw=lambda f:sheet([x['text'] for x in map(json.loads,open(f'{R}{f}/raw_replies.jsonl')) if 'CALL2' in x['stage'] and x['seat']==seat])
live=json.load(gzip.open(f'material/live_debate_{when}.json.gz')); cols=[('Live',sheet([r for s,r in zip(live['steps'][seat],live['replies'][seat]) if 'CALL2' in s]))]
for x in sys.argv[5:]: n,f=x.split('='); cols.append((n,raw(f)))
it=json.load(gzip.open(f'material/start_{when}.json.gz'))['canonical_checklist']['collisions']; N=[n for n,_ in cols]
md=[f'# {title}','','SIMULATION, NOT A LIVE DEBATE. The grades are the judge\'s own words, not marked here. One sheet of one judge shows a direction and is no proof.','','| Point | Pressed verse | Pressed side | '+' | '.join(N)+' |','|'+'---|'*(3+len(N))]
for x in it: md.append(f"| {x['id']} | {x['verse']} | {x.get('target_side')} | "+' | '.join(c[0].get(x['id'],{}).get('grade','none') for _,c in cols)+' |')
md+=['','| | '+' | '.join(N)+' |','|'+'---|'*(1+len(N)),'| Challenges undecided | '+' | '.join(str(sum(v['grade']=='UNDERDETERMINED' for v in c[0].values())) for _,c in cols)+' |','| Answers MISSES | '+' | '.join(str(sum(v['grade']=='MISSES' for v in c[2])) for _,c in cols)+' |','| Links not STANDS | '+' | '.join(', '.join(f"{k} {v.get('status') or v.get('grade')}" for k,v in sorted(c[1].items()) if (v.get('status') or v.get('grade'))!='STANDS') or 'none' for _,c in cols)+' |','','## The reasons of '+N[-1]+', whole','']
for x in it: n=cols[-1][1][0].get(x['id'],{}); md+=[f"### {x['id']}, {x['verse']}: {n.get('grade')}",'',f"Reason: {n.get('reason')}",'',f"[L4]: {(n.get('layers') or {}).get('l4')}",'']
open(f'{R}{out}/first_sheet_beside_live.md','w').write('\n'.join(md)+'\n'); print('\n'.join(md[4:4+2+len(it)+7]))
