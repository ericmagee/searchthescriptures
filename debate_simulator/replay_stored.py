"""Plays every stored debate on two versions, free, and prints each winner, standing, link, press, check and enforcer line that moves, by seat of the Oracle.
   python3 -I replay_stored.py <old commit> <new commit> [--keep]   (--keep: the old version is read from its last play; --keep-both: the new one too, where a whole play stands)"""
import re,json,glob,os,subprocess,sys,collections
from concurrent.futures import ThreadPoolExecutor
O,N=sys.argv[1:3]; KEEP="--keep" in sys.argv or "--keep-both" in sys.argv; KEEP2="--keep-both" in sys.argv; ALL=sorted(os.path.basename(f)[:-5] for f in glob.glob('situations/stored_*.json'))+['collapse_12-25','all_undecided_12-27']
def play(x):
    n,e=x; d=f'runs/{n}__{e[:9]}/'
    if KEEP and (e==O or KEEP2) and os.path.exists(d+'state.json') and os.path.exists(d+'result.json'): return json.load(open(d+'state.json')),json.load(open(d+'result.json'))
    r=subprocess.run(['node','--experimental-strip-types','--no-warnings','sim.mts',f'situations/{n}.json','--engine',e,'--quiet'],capture_output=True,text=True)
    try: return json.load(open(d+'state.json')),json.load(open(d+'result.json'))
    except Exception as y: return None,f'{y} {r.stderr[-300:]}'
with ThreadPoolExecutor(4) as ex: R=dict(zip([(n,e) for n in ALL for e in (O,N)],ex.map(play,[(n,e) for n in ALL for e in (O,N)])))
moved=0; seats=collections.Counter()
for n in ALL:
    (a,ra),(b,rb)=R[n,O],R[n,N]
    if a is None or b is None: print('==',n,'NO RESULT',ra if a is None else rb); moved+=1; continue
    out=[]
    if (ra['outcome'],ra['split'])!=(rb['outcome'],rb['split']): out.append(f"WINNER {ra['outcome']} {ra['split']} -> {rb['outcome']} {rb['split']}")
    A={j['seat']:j for j in a['panel_judgments']}; B={j['seat']:j for j in b['panel_judgments']}
    for s in sorted(set(A)|set(B)):
        x,y=A.get(s),B.get(s)
        if not x or not y: out.append(f'judge {s} sits on one version only'); continue
        for f in ('defense_standing','challenge_standing'):
            if x.get(f)!=y.get(f): out.append(f'{s} {f} {x.get(f)} -> {y.get(f)}')
        for part,g in (('links','status'),('collisions','grade'),('answer_checks','grade')):
            u={i['id']:i for i in x['verdict_ledger'][part]}; w={i['id']:i for i in y['verdict_ledger'][part]}
            for i in sorted(set(u)|set(w)):
                m,k=u.get(i,{}),w.get(i,{})
                if m.get(g)!=k.get(g) or m.get('verse')!=k.get('verse'): out.append(f"{s} {part} {i} {k.get('verse') or m.get('verse') or ''} on {k.get('side') or k.get('target_side') or k.get('def_link') or k.get('chal_link') or ''}: {m.get(g)} -> {k.get(g)}")
    ca,cb=[collections.Counter((c['stage'],c['seat']) for c in r['calls']) for r in (ra,rb)]
    for k in sorted(set(ca)|set(cb)):
        if ca[k]!=cb[k]: out.append(f'calls {k[0]} {k[1]}: {ca[k]} -> {cb[k]}')
    la,lb=[collections.Counter(re.sub(r'\d+ms','ms',str(l))[:230] for l in (r.get('log') or [])) for r in (ra,rb)]
    for k in sorted((la-lb)+(lb-la)): out.append(f"log {'OLD' if la[k]>lb[k] else 'NEW'} {k}")
    print('==',n,'|',ra['outcome'],ra['split'],'| made replies',(ra['beside_live'] or {}).get('made_up','NOT COUNTED'),(rb['beside_live'] or {}).get('made_up','NOT COUNTED'),'|','THE SAME' if not out else f'{len(out)} MOVES')
    for q in out[:60]: print('   ',q)
    moved+=bool(out)
print(f'{len(ALL)} stored debates, {len(ALL)-moved} the same, {moved} with a move')
