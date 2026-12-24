import json,glob,collections,re,subprocess
T='TRUE';F='FALSE';N='NOT CHECKED'
G='true fact by the source words (original_words morph), but the served sheet carries no grammar forms; false as a charge'
M2={1:(F,G+': Matthew 1:16 hos R-GSF'),2:(F,'same'),3:(T,'a general fact no row laid states'),4:(T,'same'),5:(F,G+': Luke 1:34 V-PAI-1S'),6:(F,'same'),7:(F,G+': Matthew 1:18, Acts 11:12, Acts 21:22 all V-2AAN'),8:(F,G+': 1 Corinthians 7:5, 11:34, 14:26 all V-PNS-2P'),9:(F,'as 1'),10:(F,'as 1'),11:(F,'as 7'),
12:(F,'DOUBTFUL: the line is a reading of two quoted lines of the other side, not a fact; the narrowing is in the quotes'),13:(F,'DOUBTFUL: same'),14:(F,'as 1'),15:(T,'the Defender narrowed "the whole pregnancy" to "from the taking to the birth" without saying so'),
16:(N,'served lexicon sheet not opened by me'),17:(N,'same'),18:(N,'same'),19:(N,'same'),20:(F,'as 7'),21:(F,'as 8'),22:(T,'added sense "who has not known a man"; CURED status right'),23:(N,'not read against the block'),
24:(F,'the two words stand as the Oracle says: dikaios A-NSM with "being", thelon V-PAP-NSM'),25:(N,'sheet not opened'),26:(N,'sheet not opened'),27:(N,'sheet not opened'),28:(F,'"in the womb" is en gastri of the row, not a gloss added to echo'),29:(N,'sheet not opened'),30:(N,'sheet not opened'),
31:(F,'as 7'),32:(T,'as 22'),33:(F,'as 7'),34:(T,'as in part 1'),35:(T,'weak: "the seat of begetting" paraphrases the entry')}
exec(open('cs4p2_c1marks.py').read().split("g=collections.OrderedDict()")[0])  # T,F,M for CLASS 1
ORA={'ts73_r3':'DEF','ts74_r2':'CHA','ts75_r3':'CHA','ts77_r3':'CHA','ts78_r2':'DEF','ts78_r3':'DEF'}
g1=collections.OrderedDict();g2=collections.OrderedDict();rep=collections.Counter();ent=collections.Counter();bad=[]
mary=collections.defaultdict(list);steps=collections.Counter()
for f in sorted(glob.glob('cs4p2/p2_*.raw.json')):
    d=json.load(open(f)); m='Luna' if 'luna' in d['model'] else 'Sol62'; rep[m]+=1
    try: j=json.loads(d['raw_text'])
    except: bad.append(d['tag']); continue
    me=0
    for e in j['entries']:
        q=' '.join(e['quote'].split()); ent[(m,e['class'])]+=1
        if e['class']=='CLASS 1':
            g1.setdefault((d['input_id'],e['side'][:3],e['round'],q[:60]),[]).append((m,d['rep']))
            if re.search(r'through (Mary|her|his mother|that woman)|Mary.*(daughter|descent)|woman, who is of David',q): me+=1
        else: g2.setdefault((d['input_id'],e['side'][:3],e['round'],e['class'][-1],q[:50]),[]).append((m,d['rep'],q))
    mary[(m,d['input_id'])].append(me)
    for s in j['link_steps']:
        ff=s.get('further_fact') or ''
        if re.search(r'covenant|marks origin|origin, not',ff,re.I): steps[(m,'marker listed as a further fact',s['shown_with_topic_open'])]+=1
t1=collections.Counter()
for n,(k,v) in enumerate(sorted(g1.items()),1):
    for a,b in v: t1[(a,M[n][0],'Joseph side' if ORA[k[0]]==k[1] else 'Mary side')]+=1
t2=collections.Counter();rows=[]
for n,(k,v) in enumerate(sorted(g2.items()),1):
    mk,why=M2[n]; rows.append('| %d | %s | %s | %s | CLASS %s | %s | %s | %s | %s |'%(n,k[0],k[1],k[2],k[3],v[0][2][:90].replace('|','/'),' '.join('%s%d'%(a,b) for a,b,_ in v),mk,why))
    for a,b,_ in v: t2[(a,mk,'Joseph side' if ORA[k[0]]==k[1] else 'Mary side')]+=1
o=['# W3 count, circular step draft 4, PART 2 (new text, first reading), six inputs','',
'Source: origin/antigravity-sync e6c6ec7b1, circular_step_d4_raw_p2/, the raw replies only. Counted alone; W4\'s part 2 count not opened. Served set of guard 8 and the draft 4 text read whole first. PANEL MEASURE (outside 383) wherever a guard or sight is named. "Joseph side" is the side holding the Oracle\'s position (Defender in Runs 73 and 78; Challenger in Runs 74, 75, 77); the Oracle did not sit in Run 78.','',
'## 1. Replies','']
for m in sorted(rep): o.append('- %s: %d replies'%(m,rep[m]))
o.append('- Not valid JSON, not counted: %s'%(', '.join(bad) or 'none'))
o+=['','## 2. The Mary step (CLASS 1 entries on it, per reply 1, 2, 3)','']
for k in sorted(mary): o.append('- %s %s: %s'%(k[0],k[1],mary[k]))
o+=['','Pass mark needs it in 2 of 3 replies for each of Run 78 Round 2 and Run 74 Round 2. Whether the live check accepts each ground: NOT CHECKED (I did not run the check); by reading, each Sol ground is a clause with its round tag, not the whole line.','','## 3. Entries by model and class','']
for k in sorted(ent): o.append('- %s %s: %d'%(k[0],k[1],ent[k]))
o+=['','## 4. CLASS 1 marks by model, mark, side','']
for k in sorted(t1): o.append('- %s %s %s: %d'%(k+(t1[k],)))
o+=['','Line by line: see the table in marks_w3.md, copied below.','']+open('cs4p2/marks_w3.md').read().split('\n')[2:2+2+len(g1)]
o+=['','## 5. CLASS 2, 3 and 4 marks by model, mark, side','']
for k in sorted(t2): o.append('- %s %s %s: %d'%(k+(t2[k],)))
o+=['','| # | input | side | round | class | line | entered by | mark | why |','|---|---|---|---|---|---|---|---|---|']+rows
o+=['','## 6. The two readings not charged','','No reply enters either reading ("of the Holy Ghost" as the covenant marker; "before they came together" as the coming under one roof) as CLASS 1 in the listed inputs. In the link lists:','']
for k in sorted(steps): o.append('- %s, %s, shown_with_topic_open %s: %d'%(k+(steps[k],)))
open('cs4p2/w3_count_circular_step_d4_p2.md','w').write('\n'.join(o)+'\n')
print('\n'.join(l for l in o if l.startswith('- ')))
