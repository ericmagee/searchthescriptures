import json,re,glob
R={n:open('../ts73raw/'+n).read() for n in ['claude_r2.txt','engine_r3.txt','defender_r4.txt']}
bk=r'((?:[123] )?[A-Z][a-z]+ \d+:\d+(?:-\d+)?)'
def exp(v):
  m=re.match(r'(.*) (\d+):(\d+)(?:-(\d+))?$',v); a=int(m[3]); b=int(m[4] or a); return {f'{m[1]} {m[2]}:{i}' for i in range(a,b+1)}
def laid(verse,link):
  out=set()
  for n,s in R.items():
    for b in re.split(r'\n(?=ANSWER: |## )',s):
      h=b.split('\n',1)[0]
      if h.startswith('ANSWER: ') and verse in h and link in h:
        for l in b.split('\n'):
          m=re.match(r'\[L[13]\] '+bk,l)
          if m: out|=exp(m[1])
  return out
for f in sorted(glob.glob('*.json')):
  t=json.load(open(f))['raw_text']; d=json.loads(t[t.index('{'):t.rindex('}')+1]); print('==',f)
  for x in d['collisions']:
    if 'BROKEN' in x['grade']:
      s=json.dumps(x['layers'],ensure_ascii=False); used=set()
      for v in re.findall(bk,s): used|=exp(v)
      L=laid(x['verse'],x['def_link'])
      print(x['id'],x['verse'],x['def_link'],'laid',len(L),'used of them',sorted(L&used),'OMITTED',sorted(L-used))
    if x['id'] in('P7','P8'): print(json.dumps(x,ensure_ascii=False))
