import gzip,json,glob,re
out=[];n=0
for f in sorted(glob.glob('material/start_*')):
    d=json.load(gzip.open(f)); b=d.get('bad_testimony_dashboard') or {}; r=d['rounds']; rq=d['request']
    who={'DEFENDER':rq['defender'].get('profile'),'CHALLENGER':rq['challenger'].get('profile')}
    key={'DEFENDER':'CR','CHALLENGER':'DR'}
    led=b.get('phase2_ledger') or []
    out.append(f"\n######## {f[15:30]} oracle={'DEFENDER' if 'oracle' in str(who['DEFENDER']) else 'CHALLENGER'} entries={len(led)} classes={[e['class'][-1] for e in led]}")
    for e in led:
        if e['class']!='CLASS 1': continue
        n+=1; t=r[e['round']]; q=e['quote']; i=t.find(q)
        if i<0: i=t.find(q[:50])
        # paragraph block: between blank lines
        a=t.rfind('\n\n',0,max(i,0)); z=t.find('\n\n',i); blk=t[a+2:z if z>0 else len(t)]
        out.append(f"\n== #{e['num']} {e['side']} ({'ORACLE' if 'oracle' in str(who[e['side']]) else 'plain'}) {e['round']} {e.get('link_id')} status={e['status']} count={e['count']} dispute={e.get('dispute_kind')} laid={e.get('laid_in_rounds')} entered_after={e.get('entered_after_round')} found={i>=0}")
        out.append('QUOTE: '+q); out.append('BLOCK:\n'+'\n'.join((l if len(l)<420 or l.startswith('[L4]') or 'L4' in l[:12] else l[:200]+' ...') for l in blk.split('\n')))
        out.append('GLM: '+str(e.get('glm_reading'))[:300]); out.append('LUNA: '+str(e.get('luna_reading'))[:300])
print(n); open('/tmp/claude-0/-home-user-searchthescriptures/58ba9d31-f07a-5e6e-a230-4fe44a036213/scratchpad/circ.txt','w').write('\n'.join(out))
