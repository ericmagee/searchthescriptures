import json,pickle
S='/tmp/claude-0/-home-claude/25c53118-408e-5b9f-a314-6593b8f02ba2/scratchpad'
d=json.load(open('blocks.json')); L100,E,J,G6,G6b,rep=pickle.load(open(S+'/ot.pkl','rb'))
o=[];w=o.append
w('''# One text: Oracle, judge and enforcer prompt changes from Run 72 (W1, draft 5, 12-21-2026)
DRAFT. Nothing here is approved and nothing here authorizes a build or a deploy. Base: engine commit d09147f94 (v0.73.12), folder supabase/functions/debate-engine-ts.
State: AG has agreed to blocks A to D, F, E14, the text of G, P2 and A3 (WALL-16369); its change to F is in this draft. AG read draft 2 whole and agreed with W4's fix to G4 (WALL-16376); W4 read draft 3: TRUE (WALL-16375). Both teams agreed on draft 4 (WALL-16380, WALL-16381). Draft 5 changes only blocks B and C, on the operator's words of 20:10 and 20:12: what repeats in every round is the opponent's concessions, narrowings, withdrawals and drops (blocks D, F, A); blocks B and C are pushed forward and not repeated. After both teams agree, the exact text goes to the operator.
New blocks (part 1) are given whole. Line edits (parts 2 and 3) are given as BEFORE and AFTER, in the source form of the file (a backslash before a quote mark is source, not text), except that item L100 is printed as text: its quote marks carry a backslash in the source. build.py in this folder applies parts 2 and 3 to a copy: every BEFORE was found on the line named, and the three files still compile. No round and no judge has been run under this text.

## The operator's words (12-21, Central time)
- 18:53: "the oracle model is suppose to be tracking those things" (block A)
- 18:55: "we need to update the prompt to support that .. let's leave nothing to chance" (block A)
- 18:56: "we have to do a better job at breaking phony premises." (block B)
- 19:10, as relayed by AG: "this need to be layed and repeated every single round ... we must assume judges and enforcers are drift prone" (blocks D, F, A, E14; see 20:10 and 20:12)
- 19:11, as relayed by AG: "be must put in the oracle challenge prompt to push the Davdic seed script ... along with Hebrews 7:14 with Numbers 1:2 and 1:18 ... <----- required" (block C)
- 19:14: "this is game over ... he agree to our keystone ... the defender has sided with the challenger" (block D)
- about 19:18: "that directly goes against it's own keystone of a the Holy Ghost fathering a human child." (block F)
- 19:20: "i think that's a good rule ... write each verse whole .. if not it will drift and continue to write partial." (block E, E15)
- 19:23: "I think we need another addition to the judges and enforcers prompt:  each must watch for debater talking or agreeing against it's own key stone. If not, that's an automatic concede." 19:24: "type ... If done, that's an automatic concede." (block G)
- 15:11: "because changing more than 1 sentence isn't narrowing ... that's rewrite" and the 18:51 card "Yes, a dropped step is a change" (block A, P2, A3)
- 20:10, as relayed by AG: "for the record, I'm not saying repeat the Davdic seed ... I'm saying push it ... before it stated it then dropped it." (block C)
- 20:12, as relayed by AG: "the only thing i want repeated each round are conceds, narrowing, withdraws, drops, etc ... we don't want the judges and enforcers forgetting any of that ... which we've seen repeatedly." (blocks D, F, A repeat; blocks B and C do not)

## Team readings, not his words (he may strike any)
1. Block G: a side's keystone is the last line of its own Round 1 DECLARED CHAIN; "automatic" means no kept words spare it; the judge must quote both sentences and show the rows that set them apart; words quoted from the other side do not count.
2. A3: ENFORCE_CONCEDED lets one Oversight seat set a link to CONCEDED over all three judges.
3. Block A: a grant that undoes a Round 1 sentence is listed even without a NARROWED TO heading; it is called a rewrite only on a narrowed link.

# PART 1. NEW BLOCKS (Oracle only)
Order in the prompt where all are present: D, F, A, B, C.
''')
for k,pl in (('D','Both Oracle roles; C2, D2, D3, C3, D4, C4; directly before block A.'),('F','Both Oracle roles; C2, D2, D3, C3, D4, C4; directly after block D.'),('A','Both Oracle roles; C2, D2, D3, C3, D4, C4; after block F.'),('B','Both Oracle roles; all eight positions; after block A where it is present.'),('C','The Oracle as Challenger only; C1, C2, C3, C4; directly after block B. The plain Challenger prompt is untouched.'),('E15','Item E15: Oracle only, after line 100 of prompts/intake_prompts.ts, and only when the topic is the biological father of Christ (the same topic condition as block C); other topics do not get it. If the engine cannot read the topic, it serves E15 and block C all the same and logs it. 79 verses of W4, checked by W1 against kjv_verses, and 6 that blocks B and C order (Ezra 2:59, Psalms 132:11, Luke 1:5, Luke 2:4, John 3:4, Hebrews 7:10).')):
    w(f'## Block {k}\nPlace: {pl}\n```\n{d[k]}\n```\n')
def item(n,fl,l,b,a,note=''):
    w(f'## {n}. {fl}{f" line {l}" if l else ""}{note}\nBEFORE:\n```\n{b}\n```\nAFTER:\n```\n{a}\n```\n')
w('# PART 2. ORACLE LINE EDITS\n')
N={'E1':' (3 times on the line)','E12':'. Shared template: do NOT edit it; apply as a replace in the Oracle branch of case D4','E14c':'. Shared template: do NOT edit it; apply as a replace in the Oracle branch of case D4'}
for x in L100+E: item(*x,note=N.get(x[0],''))
w('Keep core/prompt_rules.ts line 25 in step with intake_prompts.ts line 105 (E6, E14a).\n')
w('# PART 3. JUDGE, ENFORCER AND OVERSIGHT LINE EDITS (both sides alike)\n')
N={'G1':' only (the same words also stand on line 957; G3 carries the rule there)','P2a':'','G5':' (Reconsideration, line 1026)'}
for x in J: item(*x,note=N.get(x[0],''))
item('G6','prompts/panel_prompts.ts',0,*G6,note=' lines 182 and 258, and prompts/intake_prompts.ts lines 546 and 568')
item('G6b','prompts/panel_prompts.ts',0,*G6b,note=' lines 182 and 258, and prompts/intake_prompts.ts lines 546 and 568 (head of the same commitment)')
w('''# PART 4. CODE ITEMS (no prompt text)
1. Challenger keystone: one checklist item for the Challenger's Round 1 conclusion, is_keystone true, grades STANDS or CONCEDED only; CONCEDED collapses that side. Its ID must not collide with the [CR3] premise numbers C1..Cm (CK).
   Block G and this item ship in one build: until it is there, the checklist marks a keystone for the Defender only.
2. Oversight always receives both keystones and every NARROWED_SPARED link, and ENFORCE_CONCEDED sets the grade. On a keystone (block G) it needs the two quotes and the layers; on a NARROWED_SPARED link (A3) it needs the quoted Round 1 sentences beside their later form.
3. core/panel_cure_audit.ts, rule K-SC (about line 1097): a keystone CONCEDED under block G must not be flagged or sent back. AG measured: ledger panels do not reach K-SC; the older path does, and gets the exception.
''')
t='\n'.join(o); assert chr(8212) not in t and chr(8211) not in t
open('prompts_one_text_w1_d5.md','w').write(t); print(len(t))
