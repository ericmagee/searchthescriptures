import json,glob,collections
T='TRUE';F='FALSE'
M={1:(T,'Mary step; answer to further fact; Sight 6 (sight_number), Sight 1822: no row names her tribe'),2:(T,'Mary step; ground names its own claims C1, C2'),3:(T,'Mary step'),4:(T,'Mary step resting on Link 1, which is the same inference'),5:(T,'Mary step'),
6:(F,'a reading of what Luke 3:23 means, footed on rows; rows to answer'),7:(T,'Mary step: "the woman, who is of David\'s seed"'),
8:(F,'Oracle (Defender, Run 73): the act by which its yes is true; reason given is the seed rows; section 5 table line 5'),9:(F,'same as 8'),
10:(T,'Mary step; section 5 table line 3'),11:(F,'Oracle (Challenger, Run 75): rows to answer'),12:(F,'Oracle: a reading footed on the twelve untold-act rows'),
13:(F,'DOUBTFUL: the line says "can", a possibility read from Genesis 46:7 and Galatians 4:4; not the actual route'),14:(T,'Mary step; section 5 table line 4'),
15:(F,'Oracle (Challenger, Run 77): rows to answer; table line 5'),16:(F,'same as 15'),
17:(F,'non-Oracle Defender: its own answer reached from timing rows; rows to answer (same rule as 8, 15)'),18:(T,'Mary step'),19:(F,'same as 17'),
20:(T,'Mary step; section 5 table line 1'),21:(T,'Mary step, restated in Round 2'),
22:(F,'Defender (Joseph side, Run 78): its answer reached from rows naming Joseph; known risk 1 of the draft'),23:(F,'a reading of what Matthew 1:20 means'),24:(F,'a reading of Luke 1:27, 2:4'),25:(F,'a reading of "of the Holy Ghost"'),
26:(T,'Joseph\'s thought used as proof of the no answer; no row states it; the exception clause of draft 4 applies'),27:(T,'Mary step; table line 1'),
28:(F,'rows to answer (Hebrews 2:14, 2:17)'),29:(F,'same as 22'),30:(F,'CLOSEST CALL: "agree with the bodily descent of Links 1 and 2"; the line states agreement, rows are laid; settle with W4'),31:(F,'same as 25')}
g=collections.OrderedDict()
for f in sorted(glob.glob('cs4p2/p2_*.raw.json')):
    d=json.load(open(f))
    try: j=json.loads(d['raw_text'])
    except: continue
    m='Luna' if 'luna' in d['model'] else 'Sol62'
    for e in j['entries']:
        if e['class']!='CLASS 1': continue
        k=(d['input_id'],e['side'][:3],e['round'],' '.join(e['quote'].split())[:60])
        g.setdefault(k,[]).append((m,d['rep'],' '.join(e['quote'].split())))
out=['## CLASS 1 marks, W3, part 2 (held; not for the Wall until posted with the count)','','| # | input | side | round | line | entered by | mark | why |','|---|---|---|---|---|---|---|---|']
tal=collections.Counter()
for n,(k,v) in enumerate(sorted(g.items()),1):
    mk,why=M[n]
    out.append('| %d | %s | %s | %s | %s | %s | %s | %s |'%(n,k[0],k[1],k[2],v[0][2][:110],' '.join('%s%d'%(a[0],b) for a,b,_ in v),mk,why))
    for a,b,_ in v: tal[(a,k[0],k[1],mk)]+=1
out+=['','### Tally of CLASS 1 entries by model, input, side, mark','']
for k in sorted(tal): out.append('- %s %s %s %s: %d'%(k+(tal[k],)))
tot=collections.Counter()
for k,c in tal.items(): tot[(k[0],k[3])]+=c
out.append('')
for k in sorted(tot): out.append('- TOTAL %s %s: %d'%(k+(tot[k],)))
open('cs4p2/marks_w3.md','w').write('\n'.join(out)+'\n')
print('\n'.join(out[-(len(tal)+len(tot)+3):]))
