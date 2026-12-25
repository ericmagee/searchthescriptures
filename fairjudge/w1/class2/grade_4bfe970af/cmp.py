import json,collections as C
g=lambda n:json.load(open(f'/dev/shm/w1/rep_{n}.json'))
L,B,T,F,FT=map(g,['L17_false','B4_false','B4_true','FX_false','FX_true'])
print(len(L),'no entries array',C.Counter(x['stage'] for x in L if 'err' in x))
for nm,flt in (('P1 paid',lambda x:x['f'].startswith('phase2_readers_paid')and 'P1' in x['stage']),('all',lambda x:True)):
  sel=[i for i,x in enumerate(L) if 'err' not in x and flt(x)]
  print(nm,len(sel),C.Counter(L[i].get('cls') for i in sel))
  for n,X in(('live',L),('off',B),('on',T),('fixoff',F),('fixon',FT)): print('  ',n,dict(C.Counter(X[i]['res'] for i in sel)))
  print('  non C2 changed',sum(L[i].get('cls')!='CLASS 2' and len({X[i]['res'] for X in(L,B,T)})>1 for i in sel))
  for i in sel:
    if L[i]['res']!=B[i]['res']: print('   OFFchg',L[i]['f'],L[i]['stage'],L[i]['side'],L[i]['round'],L[i]['res'],'->',B[i]['res'],'->',T[i]['res'],'|',L[i]['q'][:140])
  h=[i for i in sel if T[i]['res']=='HELD']
  print('   held',C.Counter(T[i]['side'] for i in h),C.Counter(T[i]['close'] for i in h),'empty',sum(not T[i]['blk'] for i in h),'noL4',sum('[L4]' not in T[i]['blkText'] for i in h),'from',C.Counter(L[i]['res'] for i in h),'len',sorted(T[i]['blk'] for i in h))
  print('   fix differs from build:',sum(B[i]['res']!=F[i]['res'] or T[i]['res']!=FT[i]['res'] for i in sel))
