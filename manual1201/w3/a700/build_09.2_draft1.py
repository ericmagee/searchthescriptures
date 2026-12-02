import hashlib
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_09.2_baseline_v295.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='bd64e6b06d8011e271905d517182b008' and len(B)==45546
b=B.split('\n')   # b[n-1] is file line n; b[0]=='' (the stored text opens with a line break and has none at its end)
changed=set()
def rep(n,old,new):
    assert b[n-1].count(old)==1,(n,old[:50],b[n-1].count(old)); b[n-1]=b[n-1].replace(old,new); changed.add(n)
def add(n,s): b[n-1]+=s; changed.add(n)
HEAD=('- HOW TO READ THIS PART: Library line numbers and code sizes are those at each write; a line is found by its text, never by its number (section 7). '
 'Where a value is known to have changed, today\'s value stands beside it. '
 'Where an entry says "DeepSeek" or "deepseek", it means the enforcer model: today the enforcer seat is luna (openai/gpt-6-luna, called at OpenAI directly), and the backup seat glm (z-ai/glm-5.3, through OpenRouter) when luna\'s family debates in the run. '
 'Where an entry says "both copies", the child then held its own copy of the Shared Library; today there is one copy, in the main workflow, and the child reads it at run time. '
 'Where an entry names the single judge or Build Independent Verdict: that node stands in the workflow and is not reached in a run today. '
 'The package tags pkgCLG, pkgCDX, pkgCRB, pkgRCH, pkgWVL, pkgWVS, pkgCEW and pkgCRX no longer stand in the code; the code they name does, except where a status below says it was not read.')
# 3 pkgEAF threshold (W4 13449 W4-1)
rep(3,'at least 60 characters longer','more than 60 characters longer')
# 4 alternate filter line (W4-2, W1 13450)
rep(4,'at library line 2891 (alternate)','at library line 2891 at the write, LIB 2879 today (alternate)')
# 5 the chain of the answer check today (W4-1)
add(5,' Today the requests of the answer check go through the enforcer batch chain (Enforcer Group Batch Build to Enforcer Record): the first call through `ODV1 Direct LLM Call`, the rest at OpenAI directly or through OpenRouter.')
# 6 status (W1 13447 S1, S6; 13448)
add(6,' Status: the answer check runs on the n8n runner (21,949 E-ANS rows on record); whether an item carried the full answer block is not checked.')
# 30 call cap (W4-3, W1 13450)
rep(30,'when the call cap (10 calls) would push','when the call cap (10 calls at the write, 25 today; items of rules E-VOID, E-KEY, E-PREM, E-RES, E-B7 and E-HOLD are exempt from the cap) would push')
# 37 lines today (W4-3, W4-4, W1 13450)
add(37,' Today the section and its drop order stand at LIB 3025 and 3207, olkOrder and sraSame at LIB 3024, and the RULE E-ANS sentence at LIB 3192.')
# 38 status (S1, S6)
add(38,' Status: the section THE SIDE\'S OTHER LINES ON THIS VERSE is shown by runs (it stands in 404 stored check requests of 64 runs); the same-round section (pkgSRA) is not checked; whether the check changes any grade is not checked.')
# 40 closing enforcer chain (live v391 line 14; W4-5; W1 13450)
rep(40,'Close Enforcer Build -> Close Enforcer Needed? -> Close Enforcer Call deepseek -> Close Enforcer Record, after Quote Report and before Regrade After Quotes?; made before the single judge and before the panel.',
 'Quote Report -> Close Enforcer Build -> Assume Check Build -> Close Group Batch Build -> Close Group Batch Needed? -> the batch (`Close Batch Split` -> `Close Batch Primer`, which runs `ODV1 Direct LLM Call` -> `Close Batch Rest Prep` -> `Close Batch Rest?` -> `Close Batch Rest Route` -> `Close Batch Rest Direct openai` or `Close Batch Rest Call openrouter` -> `Close Group Batch Call openrouter`, a Code node that collects the replies -> `Close Group Retry Build` -> `Close Group Retry Needed?` -> `Close Group Retry Call openrouter`) -> Close Enforcer Resume -> Close Enforcer Needed? -> Close Enforcer Call openrouter (a Code node that hands the batch reply on) -> Close Enforcer Record -> Regrade After Quotes?; made before the panel. The batch also carries the items of the assumption check.')
# 49 answers on record (S2)
add(49,' Status: on record for the close enforcer are NOT A CONTRADICTION, NONE FOUND, CONFIRMED, CONFIRMED (second check), NOT CONFIRMED (one check of two), NOT CONFIRMED (form), NOT CONFIRMED (conflicting answers) and NOT CHECKED; no NO ANSWER row and no REVERSED row of any form is on record.')
# 56 E-REVCLOSE match (W4-7)
rep(56,'quotes 8 or more words in a row of a reversed close sentence','quotes 8 or more words in a row of a reversed close sentence (the whole sentence when it has 6 or 7 words; a sentence of fewer than 6 words is not matched)')
# 60 status (S2, S3)
rep(60,'Not shown by a run.','Not shown by a run: no REVERSED row and no E-REVCLOSE row is on record.')
# 68 pkgCLK status (S4; W1 13450)
add(68,' Status: not shown by a run (the note "set by the code" stands in the code and in no stored row).')
# 101 pkgWVR status (S4)
add(101,' Status: no stored row carries the words "named by the code (pkgWVR)" in its answer fields; the stored requests are not checked.')
# 112 pkgWVL (W4-9)
add(112,' Status: the two added forms and the second pass were not read on Revision 17: not checked.')
# 124 pkgJC2 (S2)
rep(124,'Not exercised by a run.','Status: shown by runs (CONFIRMED (second check) and NOT CONFIRMED (one check of two) rows of the judge contradiction enforcer are on record).')
# 127 pkgOPC (S4)
add(127,' Status: shown by a run (one row, run ODV1-37325).')
# 149 pkgRCL (S4, S6)
add(149,' Status: reclaim candidates (pkgRCL) stand in the stored closing requests of 12 rows, the last in run ODV1-37281, and in none since; whether one was confirmed is not checked.')
# 158 pkgRCH (S6)
add(158,' Status: not checked.')
# 172 pkgCNP (S4)
add(172,' Status: the mark "pkgCNP" stands in the stored closing requests of 6 rows, the last in run ODV1-41736; no answer row carries it.')
# 173 judge contradiction chain (live v391 line 107; W4-10)
rep(173,'Judge Contradiction Build -> Needed? -> Call deepseek -> Record, between Panel Payloads and Panel Cure Needed?.',
 'Panel Payloads -> Judge Contradiction Build -> Judge Contradiction Needed? -> Judge Contradiction Call openrouter (an Execute Workflow node that runs `ODV1 Direct LLM Call`) -> Judge Contradiction Record -> Assume Check Resume -> Assume Check Needed? -> Assume Check Call openrouter -> Assume Check Record -> Panel Cure Needed?.')
add(173,' Status: shown by runs (48 rows of the judge contradiction enforcer are on record, 17 of them CONFIRMED).')
# 177 pkgCEC (S5)
add(177,' Status: CONFIRMED rows of the two enforcers stand in 21 runs; whether the block was shown to the judges in them, and whether a link was broken by one, is not checked.')
out=[]
for i,l in enumerate(b,1):
    if i==2: out.append(HEAD)
    out.append(l)
T='\n'.join(out)
assert '—' not in T
open(A+'part_09.2_draft1.md','w',newline='').write(T)
print('changed',len(changed),sorted(changed),'added 1; lines',len(out))
print(hashlib.md5(T.encode()).hexdigest(),len(T))
