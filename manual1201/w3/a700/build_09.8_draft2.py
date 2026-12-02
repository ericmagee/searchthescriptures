import hashlib,re
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_09.8_baseline_v319.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='604a01ec5bde58c1d7cd655fb29318dd' and len(B)==28911
b=B.split('\n')   # b[k]: k counts the opening empty line as 0; b[88]=='' (the stored text opens and ends with a line break)
assert len(b)==89 and b[0]=='' and b[88]==''
changed=set()
def rep(k,old,new):
    assert b[k].count(old)==1,(k,old[:50],b[k].count(old)); b[k]=b[k].replace(old,new); changed.add(k)
def add(k,s): b[k]+=s; changed.add(k)
def nsr(k,s):
    assert b[k].endswith('Not shown by a run.'),k; b[k]=b[k][:-1]+' at the write.'+s; changed.add(k)
HEAD=('  - HOW TO READ THIS PART: Library line numbers, user counts and code sizes are those at each write; a line is found by its text, never by its number (section 7). '
 'Where a value is known to have changed, today\'s value stands beside it. '
 'Build Independent Verdict, Extract Independent Verdict, Cure Check and the six Anticheat nodes stand in the workflow and are not reached in a run today. '
 'The package tag pkgNRC no longer stands in the code; the code that this part describes under it stands.')
# W4 Wall 13509 D1..D15; W1 Wall 13508 S1..S9
add(6,' Today the five functions and the four tags are still absent from the library, the engine and the child, and the label "(DG-61)" still stands in judge-path text.')
rep(7,'LIB 1448 sbApply2024, LIB 1530 nsgRefuse2024)','LIB 1448 sbApply2024, LIB 1530 nsgRefuse2024, the same today)')
add(12,' Status today: shown by runs (14 enforcer rows name pkgNSG, in 4 runs).')
add(18,' Today the tag pkgNRC is gone and cecNar stands in Close Enforcer Build. Status today: not checked.')
add(24,' Today cecRev runs after cecNrh. Status today: no stored row holds "by the code (pkgNRH)": not shown by a run.')
add(31,' Today the same test also makes a REVERSED row "NOT REVERSED (other side\'s words)", and a REVERSED row whose EARLIER words are the other side\'s own outside quotation marks is demoted on that ground alone (ASK 590). Status today: no stored row holds either mark: not shown by a run.')
add(37,' Today, in Close Enforcer Record, such a row gets the status "NOT REVERSED (form)" with the note "a quotation stands under another verse than <verse> (pkgOVS)", not OTHER VERSE; whether anything still feeds the label in Build Save Body is not checked. Status today: no stored row holds either form: not shown by a run.')
rep(38,'Shared Library LIB 1201)','Shared Library LIB 1201, the same today)')
add(43,' Today curly single quotes are read; straight single quotes still are not. Status today: a cure by this form writes the same reason as a cure by a layer tag, so it leaves no mark: not checked.')
rep(44,'Shared Library gateItems2024 LIB 1753, gateVnv2024 LIB 1754)','Shared Library gateItems2024 LIB 1753, gateVnv2024 LIB 1754 at the write; LIB 1752 and 1753 today)')
add(49,' Status today: shown by runs (4 E-GATE rows name pkgVNV, in 2 runs).')
rep(50,'Gate Build LIB 2392)','Gate Build LIB 2392, at the write; today LIB 1752, LIB 1753, LIB 1815 and 1836, LIB 1921 and 1932, LIB 2391 and 2394)')
nsr(57,' Status today: shown by runs ("GATE NOT SENT" in 2 E-GATE rows of 1 run; "WOULD CURE" in 1 row; the closing words "TRIAL K-RUD" in 3 rows of 2 runs; no row holds "STILL RAISED").')
add(59,' Today a list-only TRIAL rule, K-GLS (ASK 533, LIB 483), holds a judge\'s [L2] gloss to the KJV renderings; whether it is the design item 7 waited for is not checked. pkgBNS has no status entry of its own today: its count reasons read "TRIAL rule", and its NOT APPLIED refusals apply in every run.')
rep(60,'Shared Library LIB 461 bkcKeep2024, LIB 466 kunxLines)','Shared Library LIB 461 bkcKeep2024, LIB 466 kunxLines at the write; today both stand at LIB 461 and the call at LIB 466)')
nsr(65,' Today Extract Independent Verdict and Panel Payloads name Assume Check Record in their read lines. Status today: an item not raised leaves no row: no mark, not checked.')
rep(66,'Shared Library LIB 470, 471, 473, 476, 480; 15 user nodes)','Shared Library LIB 470, 471, 473, 476, 480, the same today; 15 user nodes)')
add(68,' Today the COLLISION POINTS readers stand at LIB 1418 and at LIB 2319 and 2320. Two more rules stand in the same readers today, with no tag on their lines: unxLack (LIB 427 to 430, the test at LIB 429) does not read an [L1] to [L4] token as missing when a negated lack governs it (a negated lack such as not lacking, not missing, not absent or does not lack, before the token, or is not missing after it); and unxSegs (LIB 422 to 426) expands a header that names several premises ("Premises 4 and 5: UNEXHIBITED"), takes a bare digit before UNEXHIBITED, CONCEDED or WITHDRAWN as a header, skips a header that is followed by spared, and ends a segment before the word Spared unless STEP, ASSUMES or ROWS GIVE follows it. Which ASK made them is not checked.')
add(71,' Status today: not checked.')
rep(72,'Shared Library K-UNX item builder and cure reader)','Shared Library K-UNX item builder and cure reader; __af330 stands at LIB 3493 today, with 23 users, called at LIB 454, 1219 and 1227)')
add(74,' Today STEP is matched anywhere in the statement, before or after ASSUMES, though the send-back asks for the three parts in order; and the block whose [L1] is read is taken from [CR3] for the defender and from [DR3] for the challenger (LIB 462). No tag names these two changes; which ASK made them is not checked.')
add(77,' Status today: shown by runs (the AUDIT v55 line stands in 4 judgments, in 4 runs; 1 CURED K-UNX row holds a statement in the three-part form).')
add(81,' Today the late gate reads it at LIB 3858.')
add(83,' Status today: shown by a run (1 judgment carries the AUDIT v54 line, with finding (1) only).')
add(87,' Status today: no stored judgment carries the third finding: not shown by a run.')
out=[b[0],HEAD]+b[1:]
T='\n'.join(out)
print(re.findall(r'[a-z\)"]\.[A-Z][a-z]+ ',T)[:10])
open(A+'part_09.8_draft2.md','w',newline='').write(T)
print('changed',len(changed),sorted(changed),'added 1; elements',len(out))
print(hashlib.md5(T.encode()).hexdigest(),len(T),hashlib.md5(T[1:-1].encode()).hexdigest(),len(T)-2)
print('dash in baseline',B.count('—'),'in draft',T.count('—'))
