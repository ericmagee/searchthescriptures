import json,os,re,glob,collections
R='reports/'
rows=[]
def items_of(t):
  if isinstance(t,dict): t=json.dumps(t)
  m=re.search(r'\{[\s\S]*\}',t); 
  try: j=json.loads(m.group(0))
  except Exception: return None
  it=j.get('items'); return it if isinstance(it,list) and it and 'answer' in it[0] else None
def walk(o,f,ctx):
  if isinstance(o,dict):
    c={**ctx,**{k:o[k] for k in('run_num','run_key') if o.get(k)}}
    st=str(o.get('stage',''))
    if re.search('P4|KEY',st):
      best=None
      for k,v in o.items():
        if isinstance(v,str) and '"answer"' in v and 'prompt' not in k:
          best=best or items_of(v)
      if best:
        run=c.get('run_num') or c.get('run_key'); m=re.search(r'RUN(\d+)',st); run=int(m.group(1)) if m else run
        rows.append(dict(f=f,stage=st,run=run,side='CHALLENGER' if 'CHALLENGER' in st else 'DEFENDER',model=o.get('model') or ('luna' if 'LUNA' in st else 'glm'),rep=o.get('rep'),inst=o.get('instance'),items=best,idx=o.get('call_idx'))); return
    for v in o.values(): walk(v,f,c)
  elif isinstance(o,list):
    for v in o: walk(v,f,ctx)
for p in sorted(glob.glob(R+'phase2*/*.json')):
  if 'sent_payload' in p or 'prompt' in os.path.basename(p): continue
  try: walk(json.load(open(p)),p[len(R):],{})
  except Exception as e: print('bad',p,e)
json.dump(rows,open('rows.json','w'))
print(len(rows),'replies')
T=collections.defaultdict(lambda:[0,0,0])
for r in rows:
  a=T[r['f'].split('/')[0]+' | '+str(r['run'])+' '+r['side'][:3]+' '+r['model'][:9]]
  a[0]+=1;a[1]+=len(r['items']);a[2]+=sum(str(i['answer']).upper()=='YES' for i in r['items'])
for k,v in sorted(T.items()): print(k,v)
for r in rows:
  for i in r['items']:
    if str(i['answer']).upper()=='YES': print('\nYES',r['f'],r['stage'],r['run'],'line',i.get('num'),'|',str(i.get('line'))[:600],'|',json.dumps(i.get('layers') or i.get('reason'))[:700])
