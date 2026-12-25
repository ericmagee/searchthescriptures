import json,gzip,re,sys
S='/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad'
TR='/root/.claude/projects/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/tool-results/mcp-Supabase-execute_sql-'
def rd(n):
    t=open(TR+n+'.txt').read()
    try: t=json.loads(t)['result']
    except Exception: pass
    i=t.index('[{"x"'); 
    return json.JSONDecoder().raw_decode(t[i:])[0][0]['x']
J=rd('fojvzhfacsqo'); M=rd('hhrcglffhnvr')
names={'bee3628d':'first','4796322e':'second','9bebae25':'third'}
drop=[]
for m in M:
    n=names[m['d']]
    src=json.load(gzip.open(f'{S}/wt410/aar/w2/break_rule_test/inputs/{n}_debate.json.gz'))
    js=[j['judge'] for j in J if j['d']==m['d']]
    if n=='first': print({k:len(json.dumps(v)) for k,v in js[0].items() if len(json.dumps(v))>20000})
    keep=[]
    for j in js:
        keep.append({k:v for k,v in j.items() if len(json.dumps(v))<150000 or k in('verdict_ledger','raw_text','step2_retry_raw_text')})
    print(n,[(j['seat'],j.get('removed'),bool(j.get('verdict_ledger'))) for j in js], 'keys',m['keys'][:900] if n=='first' else '')
    print(' assume', json.dumps(m['assume_check'])[:300], '| r2', json.dumps(m['assume_check_r2'])[:200])
    print(' costs', [(c['n'],c['i'],c['cr'],c['o']) for c in m['costs']])
    out={'cp':src['cp'],'dash':src['dash'],'judges':keep,'reader_posture_exchanges':m['reader_posture_exchanges'],'assume_check':m['assume_check'],'glm_costs':m['costs']}
    with gzip.open(f'{S}/wt410/aar/w2/ember_reader_test/inputs/{n}_debate.json.gz','wt') as f: json.dump(out,f)
P=rd('myvsjnhcbfex')
for p in P:
    n=names[p['d']]; fn=f'{S}/wt410/aar/w2/ember_reader_test/inputs/{n}_debate.json.gz'
    o=json.load(gzip.open(fn)); o['dash']['phase2_p6_audit_records']=p['p6']
    print(n,'keys not in export:',[k for k in p['dash_keys'].split(',') if k not in o['dash']])
    with gzip.open(fn,'wt') as f: json.dump(o,f)
