import gzip,json,glob,re
n=0
for f in sorted(glob.glob('material/start_*')):
    d=json.load(gzip.open(f)); b=d['bad_testimony_dashboard']; r=d['rounds']; k=f[20:35]
    print('\n####',k,'conceded:',[(c.get('side','')[:1],c.get('id'),c.get('source')) for c in (b.get('phase2_entered_conceded') or [])])
    for e in b['phase2_ledger']:
        if e['class']!='CLASS 1': continue
        n+=1; t=r[e['round']]; i=t.find(e['quote']); 
        if i<0: i=t.find(e['quote'][:50])
        L=t[:i].split('\n')
        heads=[l.strip()[:230] for l in L if l.strip() and not re.match(r'\W*\[L\d\]',l) and (re.match(r'\W*(#|\*\*|LINK|LINE|ANSWER|C\d|D\d|P\d|Block|\[?DR|\[?CR|\d+\.)',l) )][-3:]
        print(f"-- #{e['num']} {e['side'][:4]} {e['round']} ledger_link={e.get('link_id')} {e['status']} n={e['count']}"); print('   Q:',e['quote'][:90]); 
        for h in heads: print('   H:',h)
print(n)
for k,rs in (('2026-12-27_0656','DR1'),('2026-12-28_0818','DR1')):
    t=json.load(gzip.open(f'material/start_{k}.json.gz'))['rounds'][rs]
    j=t.upper().rfind('CHAIN'); print('\n@@',k,rs,t[max(0,j-100):j+2500])
