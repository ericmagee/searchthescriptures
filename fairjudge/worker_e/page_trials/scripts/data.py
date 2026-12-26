import json,re
V={};L={}
for ln in open('/root/.claude/projects/-home-user-searchthescriptures/58ba9d31-f07a-5e6e-a230-4fe44a036213.jsonl'):
    if 'untrusted-data' not in ln or ('\\\\\\"rows\\\\\\"' not in ln and '\\\\\\"lex\\\\\\"' not in ln): continue
    o=json.loads(ln)
    def walk(x):
        if isinstance(x,str):
            if '<untrusted-data' in x and x.startswith('{"result"'):
                r=json.loads(x)['result']; a=r.find('\n[{'); b=r.rfind('}]')+2
                try: d=json.loads(r[a:b])
                except Exception: return
                if d and 'rows' in d[0] and isinstance(d[0]['rows'],list):
                    for q in d[0]['rows']:
                        if 'r' in q: V[q['r']]=q['t']
                if d and isinstance(d[0].get('lex'),list):
                    for q in d[0]['lex']: L[q['s']]=(q['x'],q['g'].split(' [source')[0])
        elif isinstance(x,dict): [walk(v) for v in x.values()]
        elif isinstance(x,list): [walk(v) for v in x]
    walk(o)
json.dump([V,L],open('vl.json','w'),ensure_ascii=False); print(len(V),len(L))
