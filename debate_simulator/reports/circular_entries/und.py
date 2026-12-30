import json,re,gzip,sys
t=open(sys.argv[1]).read()
try: t=json.loads(t)['result']
except Exception: pass
i=t.index('[{'); j=t.rindex('}]')+2
v=json.loads(t[i:j])[0]['v']
S='/tmp/claude-0/-home-user-searchthescriptures/58ba9d31-f07a-5e6e-a230-4fe44a036213/scratchpad'
R={'12-29_1731':json.load(open(S+'/d1731/rounds.json'))}
for k in ('12-28_0818','12-28_1901','12-28_2124'): R[k]=json.load(gzip.open(f'{S}/lay/debate_simulator/material/start_2026-{k}.json.gz'))['rounds']
W=lambda s:re.findall(r"[a-z0-9ā-ž']+",str(s).lower().replace('’',"'"))
def run(a,B,n=6):
    b=' '+' '.join(B)+' '; best=''
    for i in range(len(a)):
        for l in range(n,len(a)-i+1):
            s=' '.join(a[i:i+l])
            if ' '+s+' ' in b:
                if len(s.split())>len(best.split()): best=s
            else: break
    return best
ref=re.compile(r'^(\W|\d|matthew|luke|john|acts|romans|hebrews|galatians|genesis|isaiah|samuel|kings|chronicles|numbers|psalms?|and|with|corinthians|timothy|a)*$')
for r in v:
    if r['cst'] not in R: continue
    x=r['x']; k=r['cst']; rr=R[k]; side=x['target_side']; hold='CR' if side=='DEFENDER' else 'DR'; oth='DR' if hold=='CR' else 'CR'
    who='ORACLE' if r['oracle']==side else 'plain'
    H=W(' '.join(rr.get(hold+str(n)) or '' for n in (1,2,3,4))); O=W(' '.join(rr.get(oth+str(n)) or '' for n in (1,2,3,4)))
    m=re.search(r'\(([ab])\)',x['reason']); case=m[1] if m else '?'
    a=W(x['reason']); full=W(json.dumps({q:z for q,z in x.items() if q not in('layers',)},ensure_ascii=False)); l4=W((x.get('layers') or {}).get('l4',''))
    print(f"{k} {r['seat']:9} {x['id']:4} on {side[:4]} ({who}) link {x.get('def_link') or x.get('chal_link')} {x['verse']} case {case} len {len(x['reason'])}")
    print('   ',x['reason']); print('    holder6:',run(a,H),'| presser6:',run(a,O),'| l4 holder:',run(l4,H),'| extra keys:',[q for q in x if q not in('id','grade','verse','layers','reason','def_link','chal_link','target_side')])
