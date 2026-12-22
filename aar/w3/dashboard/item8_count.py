import json,glob,os,re,sys
D=sys.argv[1]
def norm(s): return re.sub(r'\s+',' ',(s or '').replace('’',"'").replace('“','"').replace('”','"')).strip().lower()
def E(e,src):
    x=e.get('entry',e)
    return dict(side=x.get('side'),rnd=x.get('round'),opened=x.get('opened_round'),cls=x.get('class'),st=x.get('status_at_close'),q=x.get('quote') or '',src=src,rej=e.get('reject_code'))
def match(a,b):
    na,nb=norm(a['q']),norm(b['q'])
    return a['side']==b['side'] and (na==nb or na in nb or nb in na)
rows=[];lines=[]
for f in sorted(glob.glob(D+'/ts*_call_*.json')):
    d=json.load(open(f)); s1=d['step1_blind']; s2=d['step2_sendback']; name=os.path.basename(f)[:-5]
    A=s1['admin_step1']; B=s1['backup_step1']; P=s2['admin_pass2_sendback']
    aK=[E(e,'kept') for e in A['validated_open']+A['validated_cured']]; aR=[E(e,'rej') for e in A['rejected']]
    bK=[E(e,'kept') for e in B['validated_open']+B['validated_cured']]; bR=[E(e,'rej') for e in B['rejected']]
    aF=[E(e,'final') for e in P['final_validated_open']+P['final_validated_cured']]
    lines.append(f"\n## {name} | oracle {d['oracle_side']} | stored {d['stored_outcome']} | admin {A['attempt_status']} raised {A['raised_count']} kept {A['kept_count']} rejected {A['rejected_count']} | backup {B['attempt_status']} raised {B['raised_count']} kept {B['kept_count']} rejected {B['rejected_count']} | audit {s2['backup_audit_pass']['attempt_status']} | pass2 {P['attempt_status']}")
    def pairs(al,bl,tag):
        out=[]
        for a in al:
            for b in bl:
                if match(a,b): out.append((a,b))
        return out
    allp=pairs(aK+aR,bK+bR,'raised')
    for a,b in allp:
        both_open=a['st']=='OPEN' and b['st']=='OPEN'; samecls=a['cls']==b['cls']; kept=a['src']=='kept' and b['src']=='kept'
        fin=[x for x in aF if match(x,a)]
        finst=fin[0]['st'] if fin else ('WITHDRAWN/NOT IN FINAL' if a['src']=='kept' else 'CODE-REJECTED')
        lines.append(f"- PAIR {a['side']} {a['rnd']}/{b['rnd']} | admin {a['cls']} {a['st']} ({a['src']}{' '+a['rej'] if a['rej'] else ''}) | backup {b['cls']} {b['st']} ({b['src']}{' '+b['rej'] if b['rej'] else ''}) | admin final: {finst} | exact={'Y' if norm(a['q'])==norm(b['q']) else 'N(contained)'}\n    admin: {a['q']}\n    backup: {b['q']}")
        rows.append(dict(call=name,run=name[:4],side=a['side'],rnd=a['rnd'],brnd=b['rnd'],both_open=both_open,samecls=samecls,kept=kept,finst=finst,acls=a['cls'],bcls=b['cls'],exact=norm(a['q'])==norm(b['q'])))
    # final-basis: admin final open (incl accepted missed C1) vs backup kept open
    for a in [x for x in aF if x['st']=='OPEN']:
        for b in [x for x in bK if x['st']=='OPEN']:
            if match(a,b) and not any(match(a,p[0]) and match(b,p[1]) for p in allp):
                lines.append(f"- PAIR-FINAL-ONLY {a['side']} {a['rnd']} | admin final {a['cls']} OPEN (accepted at pass 2) | backup {b['cls']} OPEN (kept)\n    admin: {a['q']}\n    backup: {b['q']}")
                rows.append(dict(call=name,run=name[:4],side=a['side'],rnd=a['rnd'],brnd=b['rnd'],both_open=False,samecls=a['cls']==b['cls'],kept=True,finst='OPEN-P2ONLY',acls=a['cls'],bcls=b['cls'],exact=norm(a['q'])==norm(b['q'])))
    um_a=[a for a in aK+aR if not any(match(a,b) for b in bK+bR)]; um_b=[b for b in bK+bR if not any(match(a,b) for a in aK+aR)]
    for a in um_a: lines.append(f"- ADMIN ONLY {a['side']} {a['rnd']} {a['cls']} {a['st']} ({a['src']}): {a['q'][:140]}")
    for b in um_b: lines.append(f"- BACKUP ONLY {b['side']} {b['rnd']} {b['cls']} {b['st']} ({b['src']}): {b['q'][:140]}")
open(sys.argv[2],'w').write('\n'.join(lines))
# strikes
def strikes(filt):
    t={}
    for r in rows:
        if filt(r): t.setdefault((r['call'],r['side']),set()).add(r['rnd'])
    return t
bases={'S1 (Step 1, both kept by code, both OPEN, same class)':lambda r:r['both_open'] and r['kept'] and r['samecls'],
 'S1x (as S1, class may differ)':lambda r:r['both_open'] and r['kept'],
 'R (both raised OPEN, code-rejected included, same class)':lambda r:r['both_open'] and r['samecls'],
 'F (admin final OPEN after pass 2 and backup Step 1 OPEN, same class)':lambda r:r['samecls'] and r['kept'] and ((r['both_open'] and r['finst']=='OPEN') or r['finst']=='OPEN-P2ONLY')}
calls=sorted({os.path.basename(f)[:-5] for f in glob.glob(D+'/ts*_call_*.json')})
out=[]
for bn,f in bases.items():
    t=strikes(f); out.append('\n### Basis '+bn); out.append('| call | DEFENDER strike rounds | CHALLENGER strike rounds | concede at allowance 1 | concede at allowance 2 |'); out.append('|---|---|---|---|---|')
    for c in calls:
        dd=sorted(t.get((c,'DEFENDER'),[])); cc=sorted(t.get((c,'CHALLENGER'),[]))
        c1=[s for s,x in(('DEFENDER',dd),('CHALLENGER',cc)) if len(x)>=2]; c2=[s for s,x in(('DEFENDER',dd),('CHALLENGER',cc)) if len(x)>=3]
        out.append(f"| {c} | {len(dd)} {dd if dd else ''} | {len(cc)} {cc if cc else ''} | {', '.join(c1) or 'none'} | {', '.join(c2) or 'none'} |")
open(sys.argv[3],'w').write('\n'.join(out)); print('\n'.join(out)); print(len(rows))
