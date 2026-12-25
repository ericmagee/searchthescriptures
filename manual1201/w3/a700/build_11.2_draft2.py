import hashlib
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_11.2_live_v346.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='8d5d15a12ec65ae97777bd12e863926e' and len(B)==13530
b=B.split('\n')   # b[n-1] is file line n; b[0]=='' and the last element is '' (the stored text opens and ends with a line break)
changed=set()
def rep(n,old,new):
    assert b[n-1].count(old)==1,(n,old[:50],b[n-1].count(old)); b[n-1]=b[n-1].replace(old,new); changed.add(n)
def add(n,s): b[n-1]+=s; changed.add(n)
# 3, 19 headings: the side named by the node (W1 Wall 13428 item 4; W4 13425)
rep(3,"THE CHALLENGER'S OPENING (CR1) IS CHECKED","THE DEFENDER'S OPENING (CR1, node D1) IS CHECKED")
rep(19,"THE DEFENDER'S OPENING (DR1) GETS THE LAYER CHECK","THE CHALLENGER'S OPENING (DR1, node C1) GETS THE LAYER CHECK")
# 5 ASK 559 Change 2 (W4 13423 V3)
rep(5,'one identical text in 14 nodes:','at the write one identical text in 14 nodes:')
add(5,' Today the inline `const AB=` line stands only in Close Enforcer Build and D1 Check: the 11 B-round nodes of ASK 576 (below) load IMP from the Shared Library, and C2B, D3B and C3B Extract hold it inside their O423 entries (ASK 579, below).')
# 7 ASK 559, 560 marks (W1 13420 T1)
add(7,' Status: the CR1 CHECK line is shown by runs, once in each; the STRUCTURE item on an absence-only block cannot be told apart in the record, because its item text is shared with blocks that have no footing; the BAR harvest is not checked.')
# 10, 12 ASK 549 (V1, V2; W1 T2; P1 of Wall 13325)
add(10,' The three Late Gate Builds (Late Gate Build, Alt Late Gate Build and R2 Alt Late Gate Build) use the same reader.')
rep(12,' Limit: LIB line 1641 (the E-APPLY row) still says an item left uncured "is counted in drv_uncured"; after this write that is untrue for a refused item.',' Status: not shown by a run.')
P1=('      5. The E-APPLY rows that follow a gate item have two writers. The panel row (LIB 1641; Alternate Merge Seat and R2 Alternate Merge Seat; `seat_role:\'panel\'`) looks up the item\'s row from Gate Record, preferring a row whose item does not begin "NEW ". '
 'When that gate row is CURED, or its reason holds RECORD-ONLY, the E-APPLY row is stored RECORD-ONLY with the reason "resolved at E-GATE (<gate item>, <status>): <why>"; otherwise it is stored UNCURED with the reason "not counted on this row; it goes to the E-GATE (pkgVP1), and if left uncured there it is counted in drv_uncured: <why>". '
 'The alternate row (LIB 2471; Alternate Merge 1 and R2 Alternate Merge; `seat_role:\'alternate\'`) does the same from Alt Gate Record, also takes a gate row whose status is RECORD-ONLY, and its other reason reads "answered at the gate (Alt Gate Record): <why>". '
 'A refused gate CHANGE (item 2 above, and ASK 607 below) is stored at the gate with the ending " (RECORD-ONLY)", so its E-APPLY row is the "resolved at E-GATE" row and it adds 0 to `drv_uncured`. '
 'Status: the "resolved at E-GATE" rows are shown by a run, for panel and for alternate seats; the preference for a row that does not begin "NEW " is live and UNEXERCISED until a run.')
# 15, 18 ASK 607 (V2; T3)
add(15,' The three Late Gate Builds use the same reader.')
add(18,' Status: not shown by a run.')
# 22, 23 ASK 561, 569 (V4; T4, W4 13423, W1 13424)
rep(22,'one sentence of 482 characters','one sentence of 481 characters')
add(23,' Status: a DR1 resent with layer points is shown by runs (the ROUND RE-CALL line of `review_notes` for [DR1]); `lay_check` has no column of its own: it stands on the C1B Build output and in the layers record of C1B Extract; the tag-first credit is not checked.')
# 26, 27, 28 ASK 575, 576 (V5; T5)
add(26,' Today the four entries are loaded by 18 nodes: 16 in the engine (the five Accept nodes and 11 Lazy Accept nodes) and 2 in the child.')
rep(27,'The copy of `IMP` nested inside C2B, D3B and C3B Extract stays inline.','The copy of `IMP` nested inside C2B, D3B and C3B Extract stayed inline at this write; since ASK 579 (below) it stands inside their O423 entries.')
add(28,' Status: the marks hold: no such error text is on record, and every run since has its saved row.')
# 31, 32 ASK 579 (V5; T5)
rep(31,'(served also by 54 other MAP entries)','(served also by 54 other MAP entries at the write, 55 today)')
add(32,' Status: the marks hold: no such error text is on record, and every run since has its saved row.')
# 40, 45 ASK 581, 562 (T6)
add(40,' Status: not checked; the record does not single these cases out.')
add(45,' Status: not checked; the record does not single these cases out.')
HEAD='  - HOW TO READ THIS PART: Library line numbers are those at each write; a line is found by its text, never by its number (section 7). Where a value is known to have changed, today\'s value stands beside it. Where an entry says "both copies", the child then held its own copy of the Shared Library; today there is one copy, in the main workflow, and the child reads it at run time. A round tag\'s letter is not the side: CR rounds are the defender\'s (nodes D1 to D4) and DR rounds are the challenger\'s (nodes C1 to C4).'
out=[]
for i,l in enumerate(b,1):
    if i==2: out.append(HEAD)
    out.append(l)
    if i==12: out.append(P1)
T='\n'.join(out)
assert '—' not in T
open(A+'part_11.2_draft2.md','w',newline='').write(T)
print('changed lines',len(changed),sorted(changed),'added 2; lines',len(out))
print(hashlib.md5(T.encode()).hexdigest(),len(T))
