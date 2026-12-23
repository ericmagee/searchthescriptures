import json,collections
r=json.load(open('order7_73call_raw_replies.json'))
F={(f['id'],f['num']):f for f in json.load(open('/mnt/project-files/aar/w1/dashboard/onebuild/reader_posture/order7/fact_numbers.json'))}
LINE={'wfnr660m':[2],'fx45jw5r':[5],'49x0h403':[1],'lmxyk7an':[3],'1evc50lz':[1,2],'jsd223cs':[1],'sfuekzsa':[3,4],'w46jrlnj':[1],'alfvnwul':[3],'bczdyfcy':[2],'2tb628i6':[1],'lemarezr':[5],'7e5csenq':[3],'lluxdp9w':[3],'hwl2f9bv':[2],'CONTROL':[2]}
Q={('wfnr660m',4),('lemarezr',3)}
S=collections.defaultdict(dict)
print('ids',sorted({c['id'] for c in r['calls']}))
print({k for f in F.values() for k in f})
unread=0
for c in r['calls']:
    try: it=json.loads(c['raw_text'])['items']
    except Exception as e: print('UNREAD',c['id'],c['rep'],e);unread+=1;continue
    c['it']=it
    if c['kind']=='SORT':
        t=c['id'].replace('SORT_','')
        exp=[n for (i,n) in F if i==c['id']]
        got=[x['num'] for x in it]
        if sorted(exp)!=sorted(got): print('NUM MISMATCH',c['id'],c['rep'],exp,got)
        for x in it: S[(t,x['num'])][c['rep']]=(x['sort'],x['person'],x['layers'])
print('unread',unread)
for (t,n),v in sorted(S.items()):
    s=[v[k][0] for k in sorted(v)]
    e='LINE' if n in LINE.get(t,[]) else ('STATED' if t.startswith('CONTROL') and n in(3,4) else ('Q' if (t,n) in Q else 'OTHER'))
    f=F[('SORT_'+t,n)]
    if e!='OTHER' or set(s)!={'OTHER'}: print(t,n,f['side'],'exp',e,s,[v[k][1] for k in sorted(v)],'|',f['fact'], '' if e!='OTHER' else '   <<<<')
print('total facts',len(S))
