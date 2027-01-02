import json,gzip,glob,re
def N(s):
    s=re.sub(r'\*+|\[L4\]|\\','',s or ''); s=s.replace('“','"').replace('”','"').replace('’',"'").replace('‘',"'").replace('"','').replace("'",''); return re.sub(r'[\W_]+',' ',s).strip().lower()
tot={}
W=' '.join(N(x) for x in re.findall(r'"text": ?"((?:[^"\\\\]|\\\\.)*)"', json.dumps(json.load(gzip.open('material/words_run100.json.gz','rt')),ensure_ascii=False)))
def own_words(n,q,kl): return len(n)>24 and n not in W and N(re.sub(r'\[[^\]]*\]','',q)) not in W and not (kl and (n in kl or kl in n)) and not re.search(r'G\d{3,4}|[α-ω]{3}',q) and not re.search(r'KEYSTONE:',q)

rows=[]
for f in sorted(glob.glob('material/start_*.gz')):
    d=json.load(gzip.open(f,'rt')); b=d.get('bad_testimony_dashboard') or {}; k=b.get('order7_keystone') or {}; R=d['rounds']; rq=d['request']
    conc={c['id'] for c in (b.get('phase2_entered_conceded') or [])}
    for side,own,opp in(('DEFENDER','CR','DR'),('CHALLENGER','DR','CR')):
        e=k.get(side) or {}; kid=e.get('keystone_id') or ''; facts=e.get('line_facts') or []
        asked=[N(a['line']) for a in e.get('reader_answers') or []]
        owntext=N(' '.join(R.get(f'{own}{i}') or '' for i in range(1,5)))
        c={}
        for x in (b.get('phase2_ledger') or []):
            if x.get('side')==side and x.get('quote'): c.setdefault(N(x['quote']),[set(),x['quote'],x.get('round')])[0].add('ENTERED')
        for i in (3,4):
            t=R.get(f'{opp}{i}') or ''
            for p in re.split(r'\n(?=\s*(?:#+\s*)?\**\d+\.\s+\**LINK\b)',t)[1:]:
                m=re.match(r'\s*(?:#+\s*)?\**\d+\.\s+\**LINK\s+([A-Z]?\w+)',p); 
                lid=m.group(1) if m else ''
                num=re.sub(r'\D','',lid); 
                if not(num and num==re.sub(r'\D','',kid)) and lid.upper() not in(kid,'KEYSTONE'): continue
                p=re.split(r'\n##? |\n## ',p)[0]; head=p.split('PRESSED WITH')[0]
                for q in re.findall(r'["“]([^"“”]{25,}?)["”]',head.replace('\\"','"')):
                    n=N(q)
                    if n and n in owntext and not any(n in N(v) for v in []): c.setdefault(n,[set(),q,f'{own}?'])[0].add('CHARGED')
        st='CONCEDED' if kid in conc else 'STOOD'; prof=rq[side.lower()].get('profile')
        kl=N(next((x.get('keystone_line') for x in (b.get('keystone_grants_entries') or []) if x.get('side')==side),'') or ''); c={n:v for n,v in c.items() if own_words(n,v[1],kl)}; miss=[(v[0],v[1]) for n,v in c.items() if not any(n in a or (len(a)>25 and a in n) for a in asked)]
        rows.append((f[15:30],side,prof,kid,st,len(facts),len(c),len(miss)))
        for w,q in miss: print(f[15:30],side[:3],prof,kid,st,'FACT' if facts else '-','/'.join(sorted(w)),'|',q[:230].replace('\n',' '))
print(); print('debate side profile keystone state facts lines never')
for r in rows: print(*r)
