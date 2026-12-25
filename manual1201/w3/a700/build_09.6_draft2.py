import hashlib,re
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_09.6_baseline_v348.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='b2a59dfa51dfafd6940c4a71eb3198a5' and len(B)==41549
b=B.split('\n')   # b[k]: k counts the opening empty line as 0 (the stored text opens with a line break and has none at its end)
assert len(b)==124
changed=set()
def rep(k,old,new):
    assert b[k].count(old)==1,(k,old[:50],b[k].count(old)); b[k]=b[k].replace(old,new); changed.add(k)
def add(k,s): b[k]+=s; changed.add(k)
def nsr(k,s):  # the closing "Not shown by a run." becomes "... at the write." and the status today follows
    assert b[k].endswith('Not shown by a run.'),k; b[k]=b[k][:-1]+' at the write.'+s; changed.add(k)
HEAD=('  - HOW TO READ THIS PART: Library line numbers, user counts and code sizes are those at each write; a line is found by its text, never by its number (section 7). '
 'Where a value is known to have changed, today\'s value stands beside it. '
 'Build Independent Verdict, Extract Independent Verdict and Cure Check stand in the workflow and are not reached in a run today. '
 'The package tags pkgACL2, pkgORD2 and pkgCLN2 no longer stand in the code; the code that this part describes under them stands. '
 'Where an entry says "engine and child" of a library line, the last entry of this part governs.')
# W4 Wall 13501 C1..C13; W1 Wall 13500 V1..V9
rep(1,'Shared Library line 1891, the round parser;','Shared Library line 1891 at the write, LIB 1890 today, the round parser;')
rep(5,'Not shown by a run: live and unexercised at s199.','Not shown by a run at the write: live and unexercised at s199. Status today: not checked.')
rep(6,'Shared Library line 3159;','Shared Library line 3159 at the write, LIB 3155 today;')
nsr(11,' Status today: 357 E-SYN rows stand in the enforcer log, in 97 runs; none carries a mark of this rule: not checked.')
rep(12,'D4 Extract, C4 Extract, C4G Extract, D4B Extract and C4B Extract)','D4 Extract, C4 Extract, C4G Extract, D4B Extract and C4B Extract at the write; today it stands in the first seven of these nodes, and for C4G, D4B and C4B Extract in the Shared Library, LIB 3761, 3817 and 3841)')
add(17,' Status: not checked.')
rep(18,'Shared Library line 1562, cureRewrite,','Shared Library line 1562, the same today, cureRewrite,')
nsr(23,' Status today: shown by runs (13 K-RECHK rows hold this sentence, in 11 runs).')
nsr(35,' Status today: shown by runs (the AUDIT v52 line stands in 11 stored results, in 11 runs, and in 6 judgments, in 6 runs).')
nsr(41,' Today the tag pkgVBC does not stand in Citation Scan, and whether this rule stands there is not checked; the library holds pkgVBC2 (ASK 299), a different rule.')
add(46,' Today the words stand in both nodes.')
nsr(52,' Status today: shown by runs (the AUDIT v53 line stands in 5 stored results, in 5 runs).')
nsr(58,' Today the tag pkgACL2 is gone: the block stands in Alternate Merge under the tag pkgACL, and its line reads "pkgACL, ASK 277/287". The limit of the regrade path stands. Status today: no stored row holds "AUDIT v51": not shown by a run.')
nsr(64,' Today the tag pkgORD2 is gone and the split pattern stands in Build Save Body.')
rep(65,'Shared Library line 2977 and its use at 2979)','Shared Library line 2977 and its use at 2979 at the write, LIB 2973 and 2975 today)')
nsr(70,' Status today: shown by runs (2,160 E-ANS rows in the 12 runs counted, from six judge seats).')
rep(71,'Shared Library line 858, cureRounds)','Shared Library line 858, the same today, where the tag reads pkgACT ASK 290; cureRounds)')
nsr(76,' Status today: not checked.')
nsr(82,' Today two later candidate makers, cecNrh and cecRev, follow cecQph, and Close Enforcer Build holds 39,141 characters. Status today: no stored row carries a mark of cecQph: not checked.')
rep(83,'and the own lines of Cure Check and Panel Cure Check)','and the own lines of Cure Check and Panel Cure Check at the write; today both nodes load from the library and hold no line of their own)')
add(85,' Today one gate is read to name this trigger (LIB 1608, read by Alternate Merge Seat and R2 Alternate Merge Seat); the other two are not checked.')
nsr(88,' Status today: no stored row names pkgKRB or holds its line: not shown by a run.')
rep(89,'LIB 1220, 1225, 1448, 1530)','LIB 1220, 1225, 1448, 1530, the same today)')
nsr(94,' Status today: shown by runs (24 enforcer rows name pkgBNS or bnsRefuse in the cure reason, in 8 runs; 6 UNCURED rows of rule K-UNX name BOTH NOT STATED, in 5 runs; no UNCURED row of rule E-ASSUME names it).')
nsr(101,' Status today: challenger facts are on record (266 E-ASSUME rows of the form CHALLENGER PREMISE n FACT m, in 23 runs); whether a change was refused on one is not checked.')
rep(109,'Not shown by a run; its mark is "(ASK 423) -- REWRITTEN" in review_notes.','Not shown by a run at the write; its mark is ", ASK 423) -- REWRITTEN" after the round name, in review_notes. Status today: shown by a run (1 stored result, run 41147).')
add(115,' Today C4G Extract, D4B Extract and C4B Extract load from the library, so declared() stands in 9 nodes and dlinks() in 7, beside the library; cecDeclared() and cecDlinks() stand in 3 nodes each. Whether each copy takes these heads today is not checked.')
rep(116,'and its 14 library readers)','and its library readers, 14 at the first write, 18 today)')
rep(119,'R2 Alternate Cure Normalize and R2 Alternate Merge) read','R2 Alternate Cure Normalize and R2 Alternate Merge; today 18, with R2 Lazy Accept Alt Check and R2 Lazy Accept Alt Merge) read')
rep(123,'the library text (1,276,323 characters)','the library text (1,276,323 characters at the write, 1,485,799 today)')
add(123,' Status today: one stored judgment holds a pkgLIB1 stop, in an earlier wording, inside an ALTERNATE TRIED line; lib422 is not checked.')
out=[b[0],HEAD]+b[1:]
T='\n'.join(out)
assert '—' not in ''.join(x for i,x in enumerate(out) if i==1) 
print(re.findall(r'[a-z\)"]\.[A-Z][a-z]+ ',T)[:10])
open(A+'part_09.6_draft2.md','w',newline='').write(T)
print('changed',len(changed),sorted(changed),'added 1; lines',len(out))
print(hashlib.md5(T.encode()).hexdigest(),len(T),hashlib.md5(T[1:].encode()).hexdigest(),len(T)-1)
print('dash in baseline',B.count('—'),'in draft',T.count('—'))
