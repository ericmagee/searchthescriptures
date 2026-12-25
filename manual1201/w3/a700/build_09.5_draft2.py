import hashlib,re
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_09.5_baseline_v288.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='2c823d052f142c499684ee77a8318457' and len(B)==40075
b=B.split('\n')   # b[n-1] is file line n; b[0]=='' (the stored text opens with a line break and has none at its end)
assert len(b)==175
changed=set()
def rep(n,old,new):
    assert b[n-1].count(old)==1,(n,old[:50],b[n-1].count(old)); b[n-1]=b[n-1].replace(old,new); changed.add(n)
def add(n,s): b[n-1]+=s; changed.add(n)
HEAD=('  - HOW TO READ THIS PART: Library line numbers and code sizes are those at each write; a line is found by its text, never by its number (section 7). '
 'Where a value is known to have changed, today\'s value stands beside it. '
 'Where an entry names the single judge, Build Independent Verdict or Extract Independent Verdict: those nodes stand in the workflow and are not reached in a run today. '
 'The package tags pkgACO, pkgONR, pkgAJN, pkgEPT, pkgPSN, pkgEPC, pkgPWS, pkgCRF and pkgSJF no longer stand in the code, and pkgJ2 stands only in the four close and contradiction nodes; '
 'the code that this part describes under pkgJ2, pkgAJN, pkgPSN and pkgPWS stands.')
# K-G4 retraction (W4 13489 B2, B5; W1 13488 U1)
rep(2,'library lines 809, 852, 1068 to 1074 and 3315)','library lines 809, 852, 1068 to 1074 and 3315 at the write; LIB 809, 850, 1066 to 1069 and 3311 today)')
add(10,' Status: 71 UNCURED rows of rule K-G4 name RETRACTED, in 28 runs; whether each followed a meaning break is not read.')
# pkgG4M (B2, B5; U2)
rep(11,'library lines 1134 and 1139)','library lines 1134 and 1139 at the write, LIB 1653 and 1658 today)')
add(16,' Status: no stored row names pkgG4M.')
# pkgEHF (B2)
add(18,' Today CURE_UND stands at LIB 2874, the rule for a broken grade at LIB 2943 and the Record copy at LIB 1901.')
# anti-cheat entries (B4)
add(32,' Today Build Independent Verdict is not reached in a run, and no [ANTI-CHEAT CHECK] note is written.')
rep(54,'(418 nodes)','(418 nodes at the write, 495 today)')
add(57,' Today the six Anticheat nodes (Build, Needed?, Call openrouter, Record, Only?, Resume) stand in the workflow with no connection in or out, so none is reached; Regrade After Quotes? leads to Panel Build and SJ Off, and the single judge path is not run. Whether the panel has an anti-cheat read of its own is not checked.')
# pkgVP1B (B2, B6a)
rep(58,'1733 and 1742 counted from 0 on s119,','1733 and 1742 counted from 0 on s119, LIB 1682 today,')
add(60,' Today the gate scores the list entry of each candidate link: an exact match of the whole MEANS, after the same folding, scores highest; otherwise the score is the count of matching 6-word runs of the MEANS (the whole MEANS when it has 6 words or fewer). Every link with the top score is kept; when no link scores above 0, every link is kept.')
add(67,' Status: not checked.')
# pkgABR (B5)
add(73,' Today the tags stand at LIB 2525, 2529 and 2890.')
# pkgGKV (B2, B3, B6b; U3)
rep(74,'Shared Library lines 1448, 1831, 1839 on s184;','Shared Library lines 1448, 1831, 1839 on s184, LIB 1448, 1830 and 1838 today;')
add(76,' Today the quote reader also passes over a verse reference that stands inside a quoted span, and it reads a quote mark that directly follows such a reference, glued to the text before it and followed by a comma, a semicolon, a full stop or a closing bracket, as a closing mark; so a citation inside the quotation does not cut it short.')
add(79,' Status: shown by runs (17 rows name pkgGKV, in 6 runs).')
# pkgKDN (B2, B5; U4)
rep(80,'library lines 2210 and 2212 to 2215 on s185;','library lines 2210 and 2212 to 2215 on s185, LIB 2209 and 2211 to 2214 today;')
add(85,' Status: 173 rows of rule K-W name "do not rest", in 39 runs; they are not split by round.')
# pkgJ2 (B1; U5)
add(91,' Today the tag pkgJ2 stands in the four nodes and not in the library. Status: no stored row names pkgJ2; whether a pair was confirmed with both quotes in the closing round is not checked.')
# pkgONR (B1; U1)
add(96,' Today the same counts stand, so no row written since carries the name. The K-G4 quoted-reason cure reason and that rule sentence no longer stand in the code. The operator\'s first name stands in two code comments (LIB 1326 and 1530), which no stored text carries.')
# pkgAJN (B1)
add(102,' Today the join stands at LIB 2522.')
# pkgEPT (B2, B3, B5; W1 13470 T7)
rep(103,'Shared Library line 3384,','Shared Library line 3384 at the write, LIB 3380 today,')
add(105,' Today the send selector stands at LIB 2879 and the strip at LIB 2916.')
add(107,' Today the library serves 82 MAP entries.')
add(109,' Status: shown by runs (109 rows carry the TRIAL note, in 38 runs).')
# pkgPWF (B2, B3, B5; U6)
rep(110,'Shared Library lines 2531, 2532 and 2537;','Shared Library lines 2531, 2532 and 2537 at the write, LIB 2530, 2531 and 2536 today;')
add(116,' Status: 4 rows name pkgPWF, in 4 runs, all UNCURED.')
rep(117,'LIB 2532;','LIB 2532 at the write, 2531 today;')
add(122,' Whether pwf tests every quote up to the next tag was not read on Revision 17: not checked.')
# pkgBCL (B2, B5; U7)
rep(123,'Shared Library line 3204,','Shared Library line 3204 at the write, LIB 3200 today,')
add(128,' Today the form also stands inline in Panel Build and Build Independent Verdict. Status: shown by runs (185 rows carry "footing borrowed from contested Links", in 13 runs).')
# pkgPSN, one psGrades (B1, B2, B3)
rep(129,'the two psGrades definitions; 18 users;','the two psGrades definitions at the write; one definition today, at LIB 1377 and 1381, with 19 MAP entries; 18 users at the write;')
add(135,' Today __oc stands at LIB 2651, and Assume Check Record still carries its own readers (part 09.4).')
# pkgBFX (B2, B3, B5; U7, U8)
rep(141,'Shared Library lines 452, 3465, 1390, 2938, 3403 counted from 0; 31 users)','Shared Library lines 452, 3465, 1390, 2938, 3403 counted from 0 at the write, LIB 452, 3461, 1390, 2934 and 3399 today; 31 users at the write, 23 today)')
rep(146,'Not shown by a run:','Not shown by a run at the write:')
add(146,' Status today: 10 rows name pkgBFX, in 3 runs; whether they are these exits is not read.')
rep(148,'library lines 466 and 1219 counted from 0;','library lines 466 and 1219 counted from 0, the same today;')
rep(153,'Not shown by a run:','Not shown by a run at the write:')
add(153,' Status today: 9 rows of rule K-UNX name RANGE, in 3 runs.')
# pkgECB in E-COL (B2, B5; U9)
rep(155,'library lines 3198, 2958 and 3061;','library lines 3198, 2958 and 3061 at the write, LIB 3194, 2954 and 3057 today;')
rep(160,'Not shown by a run:','Not shown by a run at the write:')
add(160,' Status today: 37 E-COL rows carry the words "missing ground" or "footing", in 19 runs; this is a match of words, not a reading of the clause.')
# pkgPWS, pkgNRW (B1, B2; U9)
add(167,' Status: no stored row carries "PRESSED-WITH CAP".')
rep(169,'and line 3202, RULE E-PREM;','and line 3202, RULE E-PREM, at the write, LIB 3116 and 3198 today;')
add(174,' Status: no stored row names pkgNRW.')
# the two entries of live version 376, from W4 B6 (c) and (d); U10
ACX=('  - A KEEP ON AN ASSUMPTION ITEM CURES ON A RUN OF VERSE WORDS (acx531Cure; Shared Library, LIB 3563, read by Send Back Record, Alt Send Back Record and R2 Alt Send Back Record; the same code stands inline in Assume Check Record): '
 'a KEEP on an E-ASSUME item cures when a quotation in its reason holds 4 or more words in a row that are found in that side\'s quoted verses, with the tags [L1] to [L4] removed from the quotation first. Only a quotation in double quotation marks, straight or curly, is read. '
 'It does not test that the layers are exhibited. Where the side\'s quoted verses are taken from is not checked. '
 'Status: 22 CURED rows of rule E-ASSUME name KEEP, in 7 runs; whether this test cured them is not checked.')
QAT=('  - A FORCED QUOTATION KEEPS ITS INNER QUOTATION MARKS (quoteAt; Shared Library, LIB 255 to 257, read by main and child nodes): '
 'when another field follows the quotation, it closes at the last quotation mark before " -- <NEXT FIELD>", so the marks inside it stay; '
 'when none follows (FAILS), it closes at the first mark that is followed by a boundary and has an even count of marks before it. Status: not checked.')
out=[]
for i,l in enumerate(b,1):
    if i==2: out.append(HEAD)
    out.append(l)
out+=[ACX,QAT]
T='\n'.join(out)
for i,x in enumerate(out,1):
    if x not in B.split('\n'):
        for c in '—–':
            if c in x and x.count(c)!=sum(o.count(c) for o in B.split('\n') if o[:40]==x[:40]): print('dash',i)
print(re.findall(r'[a-z\)"]\.[A-Z][a-z]+ ',T)[:10])
open(A+'part_09.5_draft2.md','w',newline='').write(T)
print('changed',len(changed),sorted(changed),'added 3; lines',len(out))
print(hashlib.md5(T.encode()).hexdigest(),len(T),hashlib.md5(T[1:].encode()).hexdigest(),len(T)-1)
