import subprocess,sys
R='/home/claude/searchthescriptures'
def g(*a):
    return subprocess.run(['git','-C',R]+list(a),capture_output=True,text=True).stdout
def added(a,b,f):
    out=[];rem=[]
    for l in g('diff','-U0',a,b,'--',f).split('\n'):
        if l.startswith('+') and not l.startswith('+++'):
            s=l[1:].strip()
            if s: out.append(s)
        if l.startswith('-') and not l.startswith('---'):
            s=l[1:].strip()
            if s: rem.append(s)
    return out,rem
layers=[('L2','cf88ea088','01f787b8f'),('L3','b09c040a2','d009a362f'),('L4','7c49e5fc0','f2defd920')]
P='supabase/functions/debate-engine-ts/'
for name,lc,oc in layers:
    base=g('merge-base',oc,'d22cc7e2e').strip()
    files=[f for f in g('diff','--name-only',base,oc,'--',P).split() ]
    lfiles=[f for f in g('diff','--name-only',lc+'~1',lc,'--',P).split()]
    print(f'== {name} layer {lc} orig {oc} base {base[:9]}: orig files {len(files)}, layer files {len(lfiles)}')
    print('   only in orig:',[f.replace(P,'') for f in files if f not in lfiles])
    print('   only in layer:',[f.replace(P,'') for f in lfiles if f not in files])
    for f in sorted(set(files)|set(lfiles)):
        ao,ro=added(base,oc,f)
        al,rl=added(lc+'~1',lc,f)
        tip=set(x.strip() for x in g('show','39e2fd3e2:'+f).split('\n'))
        lost=[x for x in ao if x not in tip]
        sao=set(ao)
        extra=[x for x in al if x not in sao]
        back=[x for x in set(ro) if x in tip and x not in set(x2.strip() for x2 in g('show',oc+':'+f).split('\n'))]
        print(f' {f.replace(P,"")}: orig+ {len(ao)} layer+ {len(al)} | orig lines missing at layer {len(lost)} | layer-only added {len(extra)} | removed-by-orig still present {len(back)}')
        with open(f'/tmp/claude-0/-home-claude/ce829ea6-86e3-51b0-af44-4033b35f6682/scratchpad/stk/{name}_{f.split("/")[-1]}.txt','w') as o:
            o.write('### LOST (orig added, absent at layer)\n'+'\n'.join(lost)+'\n### EXTRA (layer added, not in orig added)\n'+'\n'.join(extra)+'\n### BACK\n'+'\n'.join(back)+'\n')
