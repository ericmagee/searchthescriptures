"""Debaters' page and signed Commitment 2: the structure and the integrity of the layers. Draft 4 (W1).
Usage: python3 make_words_d4.py <engine folder> <out folder>. Applies each change to COPIES, never to the engine."""
import sys,os,json,glob
T="STRUCTURE: an [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse and [L3] supporting scripture(s) are all given for it, in its block, in another block of yours for the same link, or in the block it names by PROVEN IN. No layer is skipped. INTEGRITY: at least two of the three support it: the chain is shown from the quoted words of each to the inference (precept upon precept, line upon line)."
C=[
("1 the floor, both sides (REV50 burdens)","An [L4] counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse, or [L3] supporting scripture(s). It must show the chain from each exhibited footing to the inference (precept upon precept, line upon line). Not all three registers are required; which two the claim leans on is the claim's own, but two is the floor. An [L4] that exhibits fewer than two prior layers floats free:",
 "An [L4] counts as evidence only if it passes two tests. "+T+" Which two it is argued from is the claim's own. An [L4] that fails either test floats free:",2),
("2 a judge's own inference","it counts only when the judge exhibits two lower layers ([L1]-[L3]) for it, as submitted evidence must","it counts only when the judge gives all three lower layers ([L1]-[L3]) for it and at least two of them support it, as submitted evidence must",2),
("3 declared links, Challenger","it counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse, an [L2] lexical ground, or an [L3] cross-reference, showing the chain from each exhibited footing to the inference (precept upon precept, line upon line). A link declared with fewer than two exhibited prior layers floats free.",
 "it counts as evidence only if it passes two tests. "+T+" A link that fails either test floats free.",1),
("4 declared links, Defender","it counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse, an [L2] lexical ground, or an [L3] cross-reference. It must show the chain from each exhibited footing to the inference (precept upon precept, line upon line). A link declared with fewer than two exhibited prior layers floats free,",
 "it counts as evidence only if it passes two tests. "+T+" A link that fails either test floats free,",1),
("5 a pressed verse","give at least one more layer kind in place ([L2] or [L3]), or write PROVEN IN","give its [L2] and its [L3] in place, or write PROVEN IN",2),
("6 a pressed verse, proof by reference","in a block carrying two layer kinds;","in a block carrying all three lower layers;",2),
("5b a press without them","A press without its MEANS sentence and a second layer is UNPROVEN","A press without its MEANS sentence, or with neither its own [L2] and [L3] nor PROVEN IN, is UNPROVEN",2),
("5c the press form itself","-- [L2] <Hebrew or Greek word> (<its meaning>) | [L3] <another reference> \"<its KJV quote>\" | PROVEN IN [<round>].","-- [L2] <Hebrew or Greek word of that verse> (<its meaning>) -- [L3] <another reference> \"<its KJV quote>\"; or, in place of those two, -- PROVEN IN [<round>].",2),
("30 the Defender's own links","on its own quoted prior-layer rows ([L1], [L2], or [L3])","on its own quoted prior-layer rows ([L1], [L2] and [L3])",1),
("7b what floats free","(rests on no exhibited prior-layer footing)","(a lower layer is not given for it, or fewer than two support it)",1),
("7 LINK n: SUPPORTED","exhibit its layer footing: at least two of: the [L1] verse, the [L2] lexical ground, the [L3] cross-reference the inference rests on, and the chain from that footing to the premise","exhibit its layer footing: the [L1] verse, the [L2] lexical ground and the [L3] cross-reference, all three, and the chain from at least two of them to the premise",2),
("8 the floor in the link rounds","Two exhibited prior layers is the floor.","All three are given, and at least two support the premise: that is the floor.",2),
("9 LAYER RULES","[L4]=inference (footed on at least two lower layers)","[L4]=inference (all three lower layers given, at least two of them supporting it)",1),
("10 PROVEN STRUCTURE","[L4] is an inference: it stands only on two lower layer kinds and the chain from them.","[L4] is an inference: all three lower layers are given for it, and it stands only when at least two of them support it, with the chain from them.",1),
("11 the Oracle's form","[L4] the inference, which stands only on two lower layer kinds and the chain from them.","[L4] the inference, for which all three lower layers are given, and which stands only when at least two of them support it, with the chain from them.",1),
("12 the Oracle tests the opponent","its [L4], whether the inference rests on two of those layers.","its [L4], whether all three of those layers are given and at least two of them support the inference.",1),
("13 inline footing","must exhibit rows from at least two lower layer kinds ([L1], [L2], or [L3]) inline in that same answer and trace the link from them. Never label a claim an inference without exhibiting rows of those two kinds right there.","must exhibit its [L1], [L2] and [L3] inline in that same answer, or write PROVEN IN [<round>], and trace the link from at least two of them. Never label a claim an inference without doing so right there.",1),
("14 PROVE YOUR POSITIONS","and at least one more layer, either a Hebrew or Greek word from that [L1] verse with its meaning [L2] or supporting scripture(s) quoted with reference [L3].","a Hebrew or Greek word from that [L1] verse with its meaning [L2], and supporting scripture(s) quoted with reference [L3].",1),
("15 the same, on a link's [L4]","its [L4], footed on two lower layers, and need not","its [L4], with all three lower layers given and at least two of them supporting it, and need not",1),
("16 when a defender link is broken","or when its [L4] does not exhibit two lower layers and the chain from them.","or when its [L4] fails STRUCTURE (a lower layer is not given for it) or INTEGRITY (fewer than two of them support it, by the chain shown).",1),
("17 an earlier verse","as [L4] with two lower layers shown.","as [L4] with its three lower layers shown and at least two of them supporting it.",1),
("18 a premise with no footing","or an [L4] that shows the two lower layers it stands on.","or an [L4] that shows its three lower layers and the two or more that support it.",1),
("19 Commitment 2, signed","an [L4] stands when it exhibits at least two lower layers ([L1] 1 primary KJV verse, [L2] Hebrew or Greek word of that [L1] verse, [L3] supporting scripture) and the chain from them, and falls when it does not. Any inference of your own shows two lower layers, as a debater's must.",
 "an [L4] stands when its three lower layers ([L1] 1 primary KJV verse, [L2] Hebrew or Greek word of that [L1] verse, [L3] supporting scripture) are given for it and at least two of them support it, with the chain from them, and falls when either fails. Any inference of your own shows its three lower layers and is argued from at least two of them, as a debater's must.",2),
("20 the signed close","My rulings show two lower layers, as Commitment 2 requires.","My rulings show their three lower layers and are argued from at least two of them, as Commitment 2 requires.",2),
("21 the signed definition","- [L4] Inference: a conclusion drawn from at least two prior layers ([L1]-[L3]).","- [L4] Inference: a conclusion for which [L1], [L2] and [L3] are given, drawn from at least two of them.",2),
("22 the students' report","[L4] inference explicitly named and footed on at least two prior layers.","[L4] inference explicitly named, with all three lower layers given and at least two of them supporting it.",1),
("23 the promised-son answer","footed on those two lower layers ([L1] + [L3])","which shows those three lower layers and is argued from two of them ([L1] + [L3])",1),
("24 the Oracle's chain","Foot every link on at least two exhibited layers (a quoted stating verse and a lexical or cross-reference ground)","Give every link its three lower layers and argue it from at least two of them, shown,",1),
("25 every link of your own","Keep every link of your own footed on two exhibited layers:","Give every link of your own its three lower layers, with at least two of them supporting it:",1),
("26 when a link may be conceded","when that specific link lacks two exhibited lower layers","when a lower layer of that specific link, or a second layer that supports it, cannot be supplied from the record or the rows served to you",1),
("27 scored conceded","fewer than two exhibited layers is scored CONCEDED.","a link that fails STRUCTURE or INTEGRITY is scored CONCEDED.",2),
("28 the Close Enforcer's [L2], text","[L2] Hebrew/Greek & Strong's when at issue","[L2] Hebrew/Greek & Strong's",1),
("29 the Close Enforcer's [L2], form","[L2] <word (Strong's) when at issue>","[L2] <word of that [L1] verse (Strong's)>",1),
]
eng,out=sys.argv[1:3]; s0=s=open(eng+'/prompts/intake_prompts.ts').read(); md=[]
others={f:open(f).read() for d in('core','orchestrator','prompts') for f in glob.glob(f'{eng}/{d}/*.ts') if not f.endswith('intake_prompts.ts')}
for name,a,b,n in C:
    ja,jb=a.replace('"','\\"'),b.replace('"','\\"'); k=s.count(ja); assert k==n,(name,k)
    s=s.replace(ja,jb); also=[f"{os.path.basename(f)} {t.count(ja)}" for f,t in others.items() if ja in t]
    md.append(f"### {name} ({n} place{'s' if n>1 else ''}{'; also in '+', '.join(also) if also else ''})\nOUT: {a}\nIN: {b}\n")
json.dump([dict(name=a,out=b,inn=c,n=d) for a,b,c,d in C],open(out+'/changes_d4.json','w'),indent=1)
open(out+'/_list_d.md','w').write('\n'.join(md)); print(len(C),'changes; characters',len(s0),'->',len(s))
import re
for m in re.finditer(r'two (prior|lower)|two is the floor|two layer kinds|one more layer|two exhibited|when at issue',s):
    ln=s.count('\n',0,m.start())+1; L=s.split('\n')[ln-1]
    if not L.strip().startswith(('*','//')): print('LEFT',ln,s[max(0,m.start()-90):m.end()+60].replace('\n',' '))
print([l.split('\n')[0] for l in md if 'also' in l])
