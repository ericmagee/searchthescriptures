"""Judges' and enforcers' own layers. Draft 4 (W1), parts E and F. Applies each change to COPIES in memory, never to the engine.
Usage: python3 make_words_d4_judges.py <engine folder> <out folder>. Counts are exact; a count that differs stops the script."""
import sys,json,re,glob,os
A="the judges' signed agreement (panel_prompts.ts 263) and the enforcers' copy of it (477)"
P='prompts/panel_prompts.ts'; B='core/bad_testimony_dashboard.ts'
C=[
("E1 a judge's own inference (Commitment 2)",P,"Any inference of your own shows two lower layers, as a debater's must.","Any inference of your own gives all three lower layers and is argued from at least two of them.",2),
("E2 the signed close (Commitment 7)",P,"My rulings show two lower layers, as Commitment 2 requires.","My rulings give all three lower layers and are argued from at least two of them, as Commitment 2 requires.",2),
("E3 the word in a break (Commitment 13)",P,"[L2] when the break turns on a word's meaning, the Hebrew or Greek word standing in that single [L1] verse with its Strong's number and gloss;","[L2] the Hebrew or Greek word standing in that single [L1] verse that bears on the break, with its Strong's number and gloss;",2),
("E4 what the deciding step comes from",P,"FROM: <the [L1], [L2] or [L3] on the line it rests on, by tag and reference>","FROM: <its [L1], [L2] and [L3], each by tag and reference, the two or more that lead to the inference named first>",4),
("E5 the first worked example leaves the [L2] out of FROM",P,"-- FROM: [L1] Genesis 2:24 | [L3] Matthew 19:5 --","-- FROM: [L1] Genesis 2:24 | [L3] Matthew 19:5 | [L2] dabaq (H1692) --",2),
("E6 the FORCED example has no [L3]",P,"| [L2] dabaq (H1692, to cling, adhere) -- DECIDES [L4]:","| [L2] dabaq (H1692, to cling, adhere) | [L3] Matthew 19:5 \"shall cleave to his wife\" -- DECIDES [L4]:",2),
("E7 the same example, its FROM",P,"-- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) --","-- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) | [L3] Matthew 19:5 --",2),
("E8 every collision line",P,"[L2] the Hebrew or Greek of that [L1] verse when the grade turns on a word's meaning; [L3] supporting scripture(s) when relied on.","[L2] the Hebrew or Greek of that [L1] verse; [L3] supporting scripture(s).",2),
("E9 the RESULT and KEYSTONE lines, the verse",P,"quote [L1] the one primary deciding verse, read together with [L3] the supporting verses those lines are graded on;","quote [L1] the one primary deciding verse with [L2] its Hebrew or Greek word, read together with [L3] the supporting verses those lines are graded on;",2),
("E10 the RESULT and KEYSTONE lines, the step",P,"names the [L1] and the [L3] it joins.","names the [L1], [L2] and [L3] it joins.",2),
("E11 what is sent back",P,"A break with no counted [L1], or a break on a word's meaning with no counted [L2], is sent back to me;","A break with no counted [L1], no counted [L2] or no counted [L3] is sent back to me;",2),
("F1 the enforcers' proof of an adverse grade",P,"[L2] full original-language lexicon range and grammar of that single [L1] verse where a word's meaning is at issue","[L2] full original-language lexicon range and grammar of that single [L1] verse",1),
("F2 the enforcers' form",P,"from the record, REQUIRED whenever a Hebrew/Greek or Strong's word is at issue>","from the record or the word sheet served, REQUIRED>",1),
("F3 what the enforcers must give",P,"[L2] is REQUIRED whenever a word's meaning or Strong's number is at issue and is validated whenever given.","[L2] is REQUIRED on each of them as well, and is validated.",1),
("F6 what a judge is told when an answer goes back, the ledger",'core/verdict_ledger.ts',"(Layers 1 to 4 with at least two lower layers","(Layers 1 to 4, none left blank, Layer 4 argued from at least two of the lower layers",1),
("F6 the same, the dashboard's answers",B,"(Layers 1 to 4 with at least two lower layers","(Layers 1 to 4, none left blank, Layer 4 argued from at least two of the lower layers",2),
("F6 the same, a judge's own statement",'orchestrator/stages_panel.ts',"Layers 1 to 4 with at least two lower layers and Layer 4 at most","Layers 1 to 4, none left blank, Layer 4 argued from at least two of the lower layers and at most",2),
("H1 the open entries, both sides",B,"If the line already stood on two lower layers (for a circular line, layers that carry it with your own answer to the topic set aside), quote them from your round:","If all three lower layers were already given for the line and at least two of them support it (for a circular line, with your own answer to the topic set aside), quote them from your round:",2),
("H2 the Oracle's line on them",B,"Where a line you hold stood on two lower layers, quote them,","Where a line you hold had its three lower layers, with at least two of them supporting it, quote them,",1),
("H3 the same",B,"The two lower layers are [L1], [L2] or [L3] of the record, quoted whole,","Give its [L1], [L2] and [L3] of the record, quoted whole, and argue it from at least two of them,",1),
]
eng,out=sys.argv[1:3]; src={}; md=[]
def esc(x,q): return x.replace(q,'\\'+q)
for name,f,a,b,n in C:
    t=src.setdefault(f,open(f'{eng}/{f}').read())
    ja,jb=esc(a,'"'),esc(b,'"'); k=t.count(ja)
    if k!=n: print('COUNT',name,k,'expected',n,'plain',t.count(a)); sys.exit(1)
    src[f]=t.replace(ja,jb); md.append(f"### {name} ({f}, {n} place{'s' if n>1 else ''})\nOUT: {a}\nIN: {b}\n")
json.dump([dict(name=c[0],file=c[1],out=c[2],inn=c[3],n=c[4]) for c in C],open(out+'/changes_d4_judges.json','w'),indent=1)
open(out+'/_list_ef.md','w').write('\n'.join(md))
# F4: one family. Every "when at issue" on a Layer 2 comes out.
fam=re.compile(r"\s*,?\s*\b(?:when|where|whenever) (?:a word(?:\\?'s meaning)? is )?at issue\b"); tot={}
for d in('core','orchestrator','prompts'):
    for p in sorted(glob.glob(f'{eng}/{d}/*.ts')):
        f=os.path.relpath(p,eng); t=src.get(f,open(p).read())
        for i,l in enumerate(t.split('\n'),1):
            if l.strip().startswith(('*','//','/*')): continue
            for m in fam.finditer(l):
                if '[L2' in l[max(0,m.start()-110):m.start()]: tot.setdefault(f,[]).append(i)
print(len(C),'changes ok; F4 places:',{f:len(v) for f,v in tot.items()}, sum(map(len,tot.values())))
open(out+'/_f4.md','w').write('\n'.join(f"- {f}: lines {', '.join(map(str,v))}" for f,v in tot.items()))
t=src[P].split('\n')
for i in (263,477,488,490,486):
    for m in re.finditer(r"two (?:prior|lower)|at issue|when relied on|or \[L3\]|when the (?:break|grade) turns",t[i-1]): print('LEFT',i,t[i-1][max(0,m.start()-90):m.end()+60])
