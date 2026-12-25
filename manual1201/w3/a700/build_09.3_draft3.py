import hashlib,re
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_09.3_baseline_v349.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='f25ce0d00261c4b76fd6d0be86bc22dd' and len(B)==39826
L=open(A+'part_09.3_live_v392.md',newline='').read()
assert hashlib.md5(L.encode()).hexdigest()=='b8029b2300e567fe12f7d1b7b1d6ea30' and len(L)==25922
lv=L.split('\n')
b=B.split('\n')   # b[n-1] is file line n; b[0]=='' (the stored text opens with a line break and has none at its end)
assert len(b)==186 and 'both copies' not in B
changed=set()
def rep(n,old,new):
    assert b[n-1].count(old)==1,(n,old[:50],b[n-1].count(old)); b[n-1]=b[n-1].replace(old,new); changed.add(n)
def add(n,s): b[n-1]+=s; changed.add(n)
HEAD=('  - HOW TO READ THIS PART: Library line numbers and code sizes are those at each write; a line is found by its text, never by its number (section 7). '
 'Where a value is known to have changed, today\'s value stands beside it. '
 'Where an entry says "DeepSeek", it means the enforcer model: today the enforcer seat is luna (openai/gpt-6-luna, called at OpenAI directly), and the backup seat glm (z-ai/glm-5.3, through OpenRouter) when luna\'s family debates in the run. '
 'Where an entry names the single judge: it stands in the workflow and is not reached in a run today. '
 'The package tags pkgRTE, pkgACM, pkgGFC, pkgGCCN and pkgUOW no longer stand in the code; the count-off of pkgGCCN stands under the tag pkgGCC rev 3.')
# 3 the audit and trigger today (W4 13461 A1)
add(3,' Today the audit text stands at LIB 1309 and the trigger at LIB 1324 and 1485. Two more trigger forms stand beside it: "(no collision line names it; counted as one <grade>)" and the "break not set" form of pkgCMX.')
# 8 status (W1 13458 T1)
add(8,' Status: shown by runs (the audit words stand in 46 stored judgments of 19 debates).')
# 14 (A2)
add(14,' Status: the count phrase stands nowhere in the engine today; a stale CHALLENGE STANDING is not checked.')
# 15 pkgRTE (A3)
rep(15,'is replaced by pkgRTE rev 3, part EJ, below):','was replaced by part EJ of pkgRTE rev 3, in part 09.4; the tag pkgRTE no longer stands in the code, and the code of part EJ stands untagged at LIB 2917 to 2919 and 2923 today):')
# 16, 17, 18 (A3)
add(16,' Today the replacement line stands at LIB 1326 and the SUPERSEDED LINE audit is AUDIT v27 (LIB 1561).')
add(17,' Status: the labels K2, K3, K5 and K6 do not stand in the code, and the four guards were not read one by one on Revision 17: not checked.')
rep(18,'"the engine\'s closing-contradiction break; a send-back does not undo it"','"the engine\'s closing-contradiction break; a send-back does not undo it (pkgECB)"')
# 27 (T2)
add(27,' Status: shown by runs (119 code rows "NOT ASKED (code, pkgECS)" are on record).')
# 28 lines today (A4)
rep(28,'lines 3100, 3108, 3131 and 3159;','lines 3100, 3108, 3131 and 3159 at the write, LIB 3119 and 3147 today;')
# 41 (T2)
add(41,' Status: shown by runs (12 code rows "NOT ASKED (code, pkgEKR)" are on record).')
# 42 lines today (A5)
rep(42,'Shared Library line 3163, and its call site, line 3169, in','Shared Library line 3163, and its call site, line 3169, at the write, LIB 3151 and 3157 today, in')
# 76 (T7)
add(76,' Status: E-SYN rows are on record (357); whether its verdicts changed is not checked.')
# 80 the second reading is off by default (live v392; A6)
rep(80,'(the same pattern on the Alt and R2 Alt paths).','(the same pattern on the Alt and R2 Alt paths). The second reading is off by default: Init Seats sets reread_enabled true only when the launch body sends reread_enabled true, and no database function sets it; otherwise the three Reread Builds (LIB 3910) return at once with the reason "E-REREAD gated off by reread_enabled=false (REV13 Option 1)".')
# 84 (T3)
add(84,' Status: 1,096 E-REREAD rows are on record, the last in run ODV1-43407; none stands in the six runs since, and no row carries the gate-off reason.')
# 94 (T3)
add(94,' Status: 79 rows "SECOND READING NOT MADE" are on record; whether one of them is the path where every replaced line is a retraction is not checked.')
# 104 the limit is false today (A7); status (T4)
rep(104,'the gate runs only for a seat that had send-back items;','the sentence of the write, that the gate runs only for a seat that had send-back items, is false today: Gate Build reads every panel seat and sends to a seat with no send-back items on its panel conversation (whether a run with no send-back at all reaches Gate Build is not checked);')
add(104,' Status: shown by runs (4 ANSWER OPEN gate items are on record, all CURED).')
# 106 E-ASSUME is enforced today (A8; T5 with 13459, 13460)
add(106,' Today this is no longer a trial: E-ASSUME is ENFORCED (pkgACX, ASK 531). Assume Check Build runs after Close Enforcer Build and its request rides in the close group batch; Assume Check Resume, Assume Check Needed?, Assume Check Call openrouter and Assume Check Record run after Judge Contradiction Record and before Panel Cure Needed?. Send Back Build sends the item back as "ENFORCER DISAGREE: ASSUMPTION (E-ASSUME, ENFORCED, pkgACX, ASK 531)", and an uncured item is counted in drv_uncured with "[AUDIT v65: ASSUMPTION UNCURED (pkgACX, ASK 531)". Status: shown by runs (705 E-ASSUME rows are on record, 51 of them send-back rows, cured and uncured).')
# 113 (A9)
rep(113,'(pkgA21; Shared Library line 3205, read by','(pkgA21; Shared Library line 3205 at the write, LIB 3193 today, read by')
# 121 bare answer trial (A10; T6)
add(121,' Status: still TRIAL (pkgVP3 at LIB 2750 to 2764 and 2812, pkgVPD at LIB 2732 to 2739); no WOULD REMOVE note is on record.')
# 128 (A11)
rep(128,'Shared Library line 2669, used by','Shared Library line 2669 at the write, LIB 2657 today, used by')
add(147,' Status: not checked.')
# 150 (T7)
add(150,' Status: 5 rows carry "(NOTED, record-only" and none carries COUNT NOT WRITTEN.')
add(157,' Status: not checked.')
# 159 the counted tags today (live v392 corrected by A13)
rep(159,'tags v41 to v46, v48 and v51)','tags v41 to v46, v48 and v51 at the write; today the test at LIB 3472 takes a line "[AUDIT v40" to "v49", "v51", "v64" or "v65" that says "counted in drv_uncured", and the tags that write such a line are v40 silence, v41 E-COL (pkgECF), v42 collision grade, v43 pkgABS, v44 pkgPAB, v45 pkgMNP, v46 pkgIMP, v48 pkgKSC, v51 self-contradiction, v64 deciding line and v65 pkgACX; the counts of v58 pkgLAY and v60 pkgSCK are not taken off by the gate)')
add(159,' Gate items raised by an E-LAY retry or a K re-read are skipped by the count-off (pkgOPA, LIB 3462).')
# 163 (T8)
add(163,' Status: not shown by a run (no stored line carries "its send-back count comes off").')
# 168 (A13)
add(168,' The counts of v64 the deciding line and v65 pkgACX are also taken off by the test (LIB 3472); whether the gate re-runs their rules is not checked.')
# 178 figures today (A14)
rep(178,'rebuild all 42 stubs','rebuild all 42 stubs (42 at the write; today 125 nodes load from the library, 107 in the main workflow and 18 in the child, through 82 MAP entries)')
rep(178,'is used by 9 nodes (','was used by 9 nodes at the write (')
add(178,' Today UND.OPEN (LIB 1895) reaches 12 MAP entries: Send Back Build, Send Back Record, Gate Record and Late Gate Build, each with its Alt and R2 Alt copy.')
# 183 (T8)
add(183,' Status: not shown by a run (no stored cure reason names pkgUOR).')
# 185 (A14)
add(185,' Today it loads the entry of Alternate Build.')
# the two entries of live v392 (A15; T9)
PAB=lv[71]; IMP=lv[72]
assert PAB.startswith('  - PRESS ABSENCE CHECK') and IMP.startswith('  - IMPOSED REQUIREMENT CHECK')
PAB+=' The 6-word quotation is read from the CHANGE TO and the reply\'s reason together, and a KEEP that quotes it also cures. Status: shown by runs (7 E-PAB send-back rows are on record, 6 CURED and 1 UNCURED; whether the uncured one was counted is not checked).'
o='across `CR2`–`DR4`'; assert IMP.count(o)==1
IMP=IMP.replace(o,'across CR2, DR1, DR2, CR3, DR3, CR4 and DR4 (CR1 is read only in D1 Check, ASK 560, record-only)')
o='`IMP B Build` / Send Back Build / Record and Alt / R2 Alt copies)'; assert IMP.count(o)==1
IMP=IMP.replace(o,'`IMP B Build` / Send Back Build / Record and Alt / R2 Alt copies; the module also serves IMP B Extract, IMP C4B Extract and the O423 entries of C2B, C3B and D3B Extract)')
IMP+=' Status: shown by runs (12 E-IMP send-back rows are on record, all CURED).'
out=[]
for i,l in enumerate(b,1):
    if i==2: out.append(HEAD)
    out.append(l)
out+=[PAB,IMP]
T='\n'.join(out)
print('dashes',[(i+1,c) for i,l in enumerate(out) for c in '—–' if c in l])
for i,x in enumerate(out,1):
    m=re.findall(r'.{30}(?:CST|2026|\d\d:\d\d Z).{20}',x)
    if m: print('date?',i,m)
open(A+'part_09.3_draft3.md','w',newline='').write(T)
print('changed',len(changed),sorted(changed),'added 3; lines',len(out))
print(hashlib.md5(T.encode()).hexdigest(),len(T))
