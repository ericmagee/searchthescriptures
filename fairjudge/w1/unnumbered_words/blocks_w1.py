import json,re
REF=re.compile(r'((?:[123] )?(?:Song of Solomon|[A-Z][a-z]+)) (\d+):(\d+)(?:[-–](\d+))?')
BOOKS=set("Genesis Exodus Leviticus Numbers Deuteronomy Joshua Judges Ruth Ezra Nehemiah Esther Job Psalms Psalm Proverbs Ecclesiastes Isaiah Jeremiah Lamentations Ezekiel Daniel Hosea Joel Amos Obadiah Jonah Micah Nahum Habakkuk Zephaniah Haggai Zechariah Malachi Matthew Mark Luke John Acts Romans Galatians Ephesians Philippians Colossians Titus Philemon Hebrews James Jude Revelation".split())
def refs(t):
    o=[]
    for b,c,v,e in REF.findall(t):
        if b.split(' ')[-1] not in BOOKS and not b[0].isdigit(): continue
        if b=='Psalm': b='Psalms'
        o.append((b,int(c),int(v)))
        if e and 0<int(e)-int(v)<4:
            o+= [(b,int(c),x) for x in range(int(v)+1,int(e)+1)]
    return o
out=[]
for n in range(72,78):
    R=json.load(open(f'cps/{n}.json'))['rounds']
    for k,v in R.items():
        v=v if isinstance(v,str) else json.dumps(v,ensure_ascii=False)
        ms=[m.start() for m in re.finditer(r'\[L1\]',v)]+[len(v)]
        for a,b in zip(ms,ms[1:]):
            blk=v[a:b]
            for m in re.finditer(r'\[L2\](.*?)(?=\[L[1234]\]|\n|$)',blk,re.S):
                t=m.group(1).strip()
                if re.search(r'\b[GH]\d{1,4}\b',t): continue
                if len(t)<4: continue
                ls=blk.rfind('\n',0,m.start())+1; le=blk.find('\n',m.start()); le=len(blk) if le<0 else le
                row=blk[ls:le]
                if '-- MEANS' in row: unit=row; bef=row[:m.start()-ls]
                else: unit=blk[:4000]; bef=blk[:m.start()]
                l1=refs(bef)[-1:] or refs(blk[:m.start()])[-1:] or refs(v[max(0,a-300):a])[-1:]
                allv=refs(unit)+l1
                out.append(dict(run=n,rnd=k,l2=t[:1500],l1=l1[:1],all=sorted(set(allv))))
json.dump(out,open('sheet2/blocks.json','w'),ensure_ascii=False)
vs=sorted({tuple(x) for o in out for x in o['all']}|{tuple(x) for o in out for x in o['l1']})
print(len(out),len(vs), sum(1 for o in out if not o['l1']))
open('sheet2/vals.txt','w').write(",".join("('%s',%d,%d)"%x for x in vs))

import random
random.seed(1)
for o in random.sample(out,12): print(o['run'],o['rnd'],o['l1'],len(o['all']),'|',o['l2'][:220].replace('\n',' '))
