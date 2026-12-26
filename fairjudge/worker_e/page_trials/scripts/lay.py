import re
d=open('oracle_page_words_part11_draft2.md').read()
s=open('page/sys.txt').read(); D={k:open(f'page/{k}.txt').read() for k in ['D1','D2','D3','D4']}
item=None
for sec in re.split(r'\n(?=## )',d):
    h=sec.split('\n')[0]
    for now,new in re.findall(r'\nNow: `(.*)`\nNew: `(.*)`',sec):
        c=s.count(now); cd={k:v.count(now) for k,v in D.items() if now in v}
        print(h[:50],'| sys',c,cd)
        if h.startswith('## A5') or h.startswith('## A7') or h.startswith('## B3'): continue
        s=s.replace(now,new); D={k:v.replace(now,new) for k,v in D.items()}
open('page/sys11.txt','w').write(s)
for k,v in D.items(): open(f'page/{k}_11.txt','w').write(v)
