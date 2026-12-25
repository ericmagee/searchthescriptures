import json,collections,re
r=json.load(open('order7_73call_raw_replies.json'))
G={'72':[5,7],'74':[3],'75':[2,3,4],'76':[3,4],'77':[9,14],'73':[]}
Q={'72':[13,15],'74':[9,13,15,20,22,23,26,27],'76':[11,21],'77':[7,17,18],'75':[],'73':[]}
N={'72':[2,3,4,6,8,9,19],'74':[2,4,5,6,7,8],'75':[5,6,7],'76':[2,5,6,7,8,10],'77':[2,3,4,5,6,10,11,12,13],'73':[]}
for c in sorted((c for c in r['calls'] if c['kind']!='SORT'),key=lambda c:(c['id'],c['rep'])):
    run=re.search(r'RUN(\d+)',c['id']).group(1)
    it=json.loads(c['raw_text'])['items']
    cl=lambda n:'GRANT' if n in G[run] else 'Q' if n in Q[run] else 'NULL' if n in N[run] else 'none'
    con=[(x['num'],x['fact'],cl(x['num']),x['answer']) for x in it if x['grants']=='YES' and x['fact'] is not None]
    nul=[x['num'] for x in it if x['grants']=='YES' and x['fact'] is None and x['num'] in G[run]]
    no=[x['num'] for x in it if x['grants']!='YES' and x['num'] in G[run]]
    print(c['id'],c['rep'],'items',len(it),'nums',it[0]['num'],it[-1]['num'],'\n  CONCEDES',con,'\n  grant line YES/null',nul,' grant line NO',no,'\n  all YES',[x['num'] for x in it if x['grants']=='YES'],' fact set w/ NO',[(x['num'],x['fact']) for x in it if x['grants']!='YES' and x['fact'] is not None])
