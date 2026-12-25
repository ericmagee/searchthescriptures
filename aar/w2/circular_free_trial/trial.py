import json,re,glob
S='/tmp/claude-0/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/scratchpad/'
def load(needle):
    for l in open('/root/.claude/projects/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe.jsonl'):
        pass
f='/root/.claude/projects/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe/tool-results/toolu_01TFkQn4W9QLYfNHScbjfuUw.txt'
def rows(t):
    r=json.loads(t)['result']; return json.loads(re.search(r'>\n(\[\{.*\])\n<',r,re.S).group(1))
kept={(r['run'],r['reading']):r for r in rows(open(f).read())}
raw={}
for l in open('/root/.claude/projects/-home-claude/6883c67b-298d-5583-a27c-a88baefc6cfe.jsonl'):
    if 'tool_result' not in l or '\\"st\\' not in l: continue
    d=json.loads(l); c=d.get('message',{}).get('content')
    for x in c if isinstance(c,list) else []:
        if x.get('type')!='tool_result': continue
        t=x['content'] if isinstance(x['content'],str) else ''.join(y.get('text','') for y in x['content'])
        try: rr=rows(t)
        except Exception: continue
        for r in rr:
            if 'raw' in r and 'st' in r: raw[(r['run'],r['reading'])]=json.loads(r['raw'])
out=[]
def add(name,c1,luna,ans):
    st={s['step1_idx']:s for s in ans.get('stands',[])}; fl={s['step1_idx']:s for s in ans.get('flags',[])}
    for e in c1 or []:
        i=e['idx']; a='FLAG' if i in fl else 'STANDS' if i in st else 'NO ANSWER'
        ly=(fl.get(i) or st.get(i) or {}).get('layers',{}) or {}
        whole=all(ly.get(k) for k in('l1','l2','l3','l4')) and all((ly.get('links') or {}).get(k) for k in('l1','l2','l3'))
        own=any(x['side']==e['side'] and (x['quote'] in e['quote'] or e['quote'] in x['quote']) for x in luna or [])
        out.append((name,i,e['side'],e['round'],a,whole,own,e['quote'],ly.get('l4','')))
for k in kept: add(k[0][5:]+' '+k[1],kept[k]['glm_c1'],kept[k]['luna_c1'],raw[k])
def mini(v): return [dict(idx=e['step1_idx'],side=e['side'],round=e['round'],quote=e['quote']) for e in v['kept'] if e['class']=='CLASS 1']
R=S+'wt410/aar/w2/circular_checks_test/reports/'
for d in('raw','raw4_third'):
    for t in(1,2,3):
        s=json.load(open(R+f'{d}/state_t{t}_after3.json')); s=s.get('bad_testimony_dashboard') or s.get('dash') or s
        def find(o,k):
            if isinstance(o,dict):
                if k in o: return o[k]
                for v in o.values():
                    r=find(v,k)
                    if r is not None: return r
            elif isinstance(o,list):
                for v in o:
                    r=find(v,k)
                    if r is not None: return r
        r=json.load(open(glob.glob(R+f'{d}/t{t}_a3_03_BAD_TESTIMONY_P2*')[0]))['reply']
        add(f'{d} t{t}',mini(find(s,'p1_admin_validation')),mini(find(s,'p1_backup_validation')),json.loads(r['raw']['choices'][0]['message']['content']))
if __name__=='__main__':
    for o in out: print(' | '.join(map(str,o[:7])),'\n   Q:',o[7][:260],'\n   L4:',o[8])
