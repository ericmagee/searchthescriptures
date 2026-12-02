import hashlib,re
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_05.0_baseline_v242.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='779c8a43f712441d71996516835e39a7' and len(B)==14317
b=B.split('\n')   # b[k]: k counts the opening empty line as 0; b[49]=='' (the stored text opens and ends with a line break)
assert len(b)==50 and b[0]=='' and b[49]==''
changed=set()
def add(k,s): b[k]+=s; changed.add(k)
HEAD=('- HOW TO READ THIS PART: code sizes and node counts are those at each write. Where a value or a wording is known to have changed, what stands today is said beside it. '
 'Build Diagnostic Prompt stands in the workflow and is not reached in a run today. The seats\' prompts are not stored, so no entry of this part can be shown from the record of a run.')
LAST=('- GIVEN TODAY AND NOT DESCRIBED IN THIS PART (heads only, as they stand in Init with Guards): to both seats, TEXT AUTHORITY, PROVEN STRUCTURE, PROVE YOUR POSITIONS and BARRED MOVES; '
 'to the Oracle seat only, THE ORACLE\'S LAYER FORM, ONE-VERSE RESTRICTION, WIN THE PANEL and CONTRADICTION WATCH. '
 'GUARDHOLD holds its lines in this order today: GUARD HOLD, CHARGE THE ASSUMPTION, ANSWER A PRESS WITH THE FIT, ANSWER FROM THE DAVIDIC SEED ROWS, ANSWER LUKE 1:35 AT THE WORD, SEED ACCORDING TO THE FLESH, MATTHEW 1:19, CAME TOGETHER, QUOTE THE ROWS WHOLE, [L2] FIDELITY, ANSWER AT THE PRESSED VERSE. '
 'Which part of this manual describes each of them is not checked.')
# W4 Wall 13517 E1..E11; W1 Wall 13516 T1..T6; W1 grade Wall 13522 K4
add(2,' Today the filter stands in Resolve Seats: Fetch Drift Guards takes the guards of priority CRITICAL or HIGH, they are deduped by rule_num, and then this test is applied (the test alone takes 54 of the 77 rows of drift_guards today). debate_arsenal_guarded serves three sections today, in this order: the guard set (at most 12 sights), the sight links (at most 6, within 50,000 characters), then debate_arsenal_linked; a sight already served is not repeated.')
add(3,' Today the code does not keep this rule: Init with Guards keeps rows while it holds fewer than 40, and the five limits sum to 42 (conclusions 5 and 5, sights 4 and 4, link cap 6, guard set 12, sight links 6). Whether a served response has passed 40 rows is not checked.')
add(7,' Today they are given only when the defender\'s profile is oracle; a plain defender is given none.')
add(9,' Today the sentence stands word for word and is no longer the last of the block: ONE-VERSE RESTRICTION follows it. It is counted at 323 characters today.')
add(11,' Today Regrade Load rebuilds the posline for the regrade path.')
add(14,' Today "Deuteronomy 22" stands in one place, the MATTHEW 1:19 line of GUARDHOLD, as a prohibition.')
add(22,' Today DG-8 holds 5,568 characters (md5 4680eef3) and still holds both phrases of Edit 1.')
add(26,' Today the doctrine stands in the Sight 266 summary, which also holds a later section on three events (rulings 359 and 500).')
add(27,' Today guard 8 still serves twelve sights.')
add(28,' Today Sight 519 is unchanged, and the Sight 266 summary holds 7,056 characters (md5 994c89e1) and still reads "his wife, as the rows name her (".')
add(29,' Today the notes of rows 281 and 374 still hold "legal".')
add(33,' Today [L2] FIDELITY is no longer the end of GUARDHOLD: ANSWER AT THE PRESSED VERSE follows it, with four layer lines and a FORM line.')
add(45,' Today the line reads "answer, after the pressed verse\'s own layers, from the DAVIDIC seed rows" where the text above has "answer from the DAVIDIC seed rows"; the rest stands word for word.')
add(48,' Today Init with Guards holds 35,690 characters.')
out=b[:2]+[HEAD]+b[2:49]+[LAST]+[b[49]]
T='\n'.join(out)
open(A+'part_05.0_draft2.md','w',newline='').write(T)
print('changed',len(changed),sorted(changed),'added 2 (out index 2 and',len(out)-2,'); elements',len(out))
print(hashlib.md5(T.encode()).hexdigest(),len(T),hashlib.md5(T[1:-1].encode()).hexdigest(),len(T)-2)
print('dash in baseline',B.count('—'),'in draft',T.count('—'))
