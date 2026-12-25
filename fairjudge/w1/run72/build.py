# Builds the one text (all blocks) and proves every BEFORE stands in the engine at d09147f94, on a copy.
import re,shutil,sys
S='/tmp/claude-0/-home-claude/25c53118-408e-5b9f-a314-6593b8f02ba2/scratchpad'
SRC=S+'/hf2/wt/supabase/functions/debate-engine-ts'; DST=S+'/pd/eng1'
P='/mnt/project-files/aar/'
rd=lambda p:open(p).read()
p1=rd(P+'w1/run72/p1_blocks_post_d3.md'); k=rd(P+'w1/run72/keystone_grant_post_d2.md'); f=rd(P+'w4/run72/keystone_contradiction_w4_d1.md')
e=rd(P+'w4/run72/oracle_prompt_block_e_w4_d2.md'); e15=rd(P+'w4/run72/oracle_prompt_block_e15_w4_d1.md'); g=rd(P+'w4/run72/judge_prompt_block_g_w4_d1.md')
ang=lambda t:re.findall(r'<<<\n(.*?)\n>>>',t,re.S)
A,B,C=ang(p1); D,=ang(k); F,=ang(f)
def one(t,b,a):
    assert t.count(b)==1,(t.count(b),b); return t.replace(b,a)
# Block A, AG changes (1) first part and (2) as answered in WALL-16365
A=one(A,'(D1..Dn from [CR1], or C1..Cm from [DR1])','(D1..Dn from [CR1], or C1..Cm from [DR1]) (or, when [DR1] has no DECLARED CHAIN, with each [DR1] claim that you answer or charge)')
A=one(A,'compare every link of your opponent\'s Round 1 DECLARED CHAIN (D1..Dn from [CR1], or C1..Cm from [DR1]) (or, when [DR1] has no DECLARED CHAIN, with each [DR1] claim that you answer or charge)','compare every link of your opponent\'s Round 1 DECLARED CHAIN (D1..Dn from [CR1], or C1..Cm from [DR1]; when [DR1] has no DECLARED CHAIN, each [DR1] claim that you answer or charge)')
A=one(A,'Where your opponent has narrowed a link, write one line','Where any later round of your opponent narrows a link, or grants away or drops a Round 1 position sentence or step of it (whether or not headed NARROWED TO:), write one line')
A=one(A,'As Defender, write C<k> and [DR1] in place of D<k> and [CR1].','As Defender, write "C<k> of [DR1]" in place of D<k>, and [DR1] in place of [CR1].')
# Block B, AG changes (1), (2), whole-verse edit
B=one(B,'and Luke 1:36 with Luke 1:5. Lay them by Round 3','and Luke 1:36 with Luke 1:5 (split across blocks if needed, each with its own [L1], to keep at most 6 [L3] verses per block). Lay them by Round 3')
B=one(B,'quote that grant beside "That which is born of the flesh is flesh" and Romans 1:3.','quote that grant beside John 3:6 and Romans 1:3, each written whole.')
B=one(B,'Lay this step in a link or answer block; it is not a charge line.','Use John 3:6 as [L1] for that block, and lay John 3:4, Galatians 4:29, and Genesis 21:2 by Round 3 so they are available in Close. Lay this step in a link or answer block; it is not a charge line.')
# Block C
C=one(C,'ROUND 1: quote each of these verses whole, then','ROUND 1: quote each of these verses whole ([L1] Hebrews 7:14; the other six as [L3]), then')
C=one(C,'whom the account names is Joseph (Luke 1:27, Luke 2:4).','whom the account names is Joseph (Luke 1:27, Luke 2:4). Lay Luke 1:27 and Luke 2:4 in a second block directly after it, with Luke 1:27 as [L1] and Luke 2:4 as [L3], and state there the part of the step that names Joseph.')
C=one(C,'Numbers 1:18, 2 Samuel 7:12, Acts 2:30 and Romans 1:3 under PRESSED WITH:','Numbers 1:18, 2 Samuel 7:12, Psalms 132:11, Acts 2:30 and Romans 1:3 under PRESSED WITH:')
C=one(C,'lay the same rows again, quoted from your earlier rounds,','lay the same rows again, each written whole, from verses your earlier rounds laid,')
# Draft 5: operator 20:10 and 20:12 CST 12-21 (push the Davidic seed, do not repeat it; only concedes, narrowings, withdrawals, drops repeat)
B=one(B,'BREAK A PREMISE WITH NO FOOTING (REQUIRED IN EVERY ROUND).','BREAK A PREMISE WITH NO FOOTING (REQUIRED. DO NOT DROP IT: CARRY IT FORWARD FROM ROUND TO ROUND).')
C=one(C,'DAVIDIC SEED PRESS (REQUIRED IN EVERY ROUND).','DAVIDIC SEED PRESS (REQUIRED. DO NOT DROP IT AFTER ROUND 1: PUSH IT IN EVERY ROUND).')
C=one(C,'Numbers 1:2 and Numbers 1:18.\nROUND 1:','Numbers 1:2 and Numbers 1:18. To push is not to repeat.\nROUND 1:')
C=one(C,"ROUND 3: lay the rows again beside your opponent's own words on the seed of David from every round, and state what those words grant and what they leave to inference.","ROUND 3: do not drop the press. Push it against your opponent's own answers on the seed of David from every round: quote those answers, state what they grant and what they leave to inference, and press each verse of the set that they left unanswered. Write whole every verse you lay.")
C=one(C,"CLOSE: lay the same rows again, each written whole, from verses your earlier rounds laid, beside your opponent's own words, with your own step at [L4] and no charge on a defender link.","CLOSE: drive the press home beside your opponent's own words. Quote word for word what it granted on the seed of David and its own words that leave the rest to inference, lay whole the verses of the set that carry the point, from verses your earlier rounds laid, and give your own step at [L4], with no charge on a defender link.")
# W4, WALL-16389 items 1 to 3
B=B.rstrip()+" Once this step is laid, lay it again only against a new answer; otherwise carry your opponent's grant forward as a quote.\nEach later round answers your opponent's newest words on this point; it does not copy a block from an earlier round."
C=C.rstrip()+"\nEach later round answers your opponent's newest words on this point; it does not copy a block from an earlier round."
F=one(F,'As Challenger in Close, write it as the first X line','As Challenger in Close, where [CR4] repeats the grant, write it as the first X line')
# E items
E=[(n,fl,int(l),b,a) for n,fl,l,c,b,a in re.findall(r'^## (E\d+)\. (\S+) line (\d+), (\d+) time.*?BEFORE:\n```\n(.*?)\n```\nAFTER:\n```\n(.*?)\n```',e,re.S|re.M)]
assert len(E)==13
add=' (this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round)'
ip='prompts/intake_prompts.ts'; pp='prompts/panel_prompts.ts'
E+=[('E14a',ip,105,'do not repeat round 3 sentences word for word in round 4','do not repeat round 3 sentences word for word in round 4'+add),
    ('E14b',ip,243,'Do not repeat round 3 sentences word-for-word','Do not repeat round 3 sentences word-for-word'+add),
    ('E14c',ip,740,'Do not repeat round 3 sentences word-for-word','Do not repeat round 3 sentences word-for-word'+add)]
L100=('L100',ip,100,'John 3:6 "that which is born of the Spirit is spirit"','John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."')
import json
extra=json.loads(rd('extra.json'))
rows=e15.split('```')[1].strip().split('\n')
head='THE ROWS NAMED IN YOUR INSTRUCTIONS, WHOLE. Where an instruction prints part of one of these verses, the verse is laid in the whole words printed here. This list orders no verse to be laid; the instructions do.'
assert len(rows)==80
E15=head+'\n'+'\n'.join(rows[1:]+[f'{x["r"]} "{x["t"]}"' for x in extra])
# G, P2, A3 as merged
def bl(h): 
    m=re.search(r'### '+re.escape(h)+r'.*?BEFORE\n```\n(.*?)\n```\nAFTER\n```\n(.*?)\n```',g,re.S); return m.group(1),m.group(2)
ck=lambda p:(p[0],one(p[1],'its keystone is "CONCEDED"; no kept words spare it','its keystone is "CONCEDED" (on the Challenger\\\'s keystone, ID CK, the only grades are "STANDS" and "CONCEDED"); no kept words spare it'))
G1=ck(bl('G1'));G3=ck(bl('G3'));G4=bl('G4');G5=bl('G5');G6=bl('G6 Commitment 15 (panel')
g4=one(G4[1],'its keystone is "CONCEDED": APPROVE that grade; the kept-limb VETO above does not apply to it.','its keystone is "CONCEDED": emit "APPROVE" where it is graded so, and "ENFORCE_CONCEDED" where it is graded anything else, quoting in `reason` the keystone line and those words, each whole and with its round tag, with `layers` that show the rows that set the two apart. The kept-limb VETO above and the rule that only textual breaks count do not bar it. Where no such words stand, emit "APPROVE" for a keystone graded "STANDS".')
g4=one(g4,'VETO it only when the quoted words','VETO a keystone graded "CONCEDED" on this ground only when the quoted words')
G6b=('KEYSTONE: D<n> is graded WITHDRAWN when D<n> itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when','KEYSTONE: D<n> is graded CONCEDED when that side\'s own words, in any round, speak against D<n> or agree with the other side against it, WITHDRAWN when D<n> itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when')
KB='a narrowing touches exactly one Round 1 position sentence of a link. A link with more than one Round 1 position sentence changed is a rewrite and is "CONCEDED".'
KA='a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is "CONCEDED".'
J=[('G1',pp,880,*G1),
 ('G2 with P2',pp,879,'On a "NARROWED_SPARED" entry the quoted Round 1 sentence is given whole; the rest of `reason` field length MAX is 160 char.',
  'On any link whose own side heads it "NARROWED TO" (whatever grade you give it), and on every "NARROWED_SPARED" entry, `reason` MUST quote each changed or dropped Round 1 position sentence whole beside its later form (or marked dropped), plus the kept words if you grade it "NARROWED_SPARED". On a keystone graded "CONCEDED" under the KEYSTONE CONCEDE RULE the two quotes are given whole. The rest of `reason` after those quotes: field length MAX is 160 char.'),
 ('P2a',pp,880,KB,KA),('P2b',pp,957,KB,KA),
 ('G3',pp,958,*G3),('G4 with A3',pp,1075,G4[0],g4),('G5',pp,0,*G5),
 ('A3a',pp,1070,'Review ONLY the final adverse items (and any `0 vs 0` alarm seats) below','Review ONLY the final adverse items, every "NARROWED_SPARED" link, and each side\\\'s keystone (and any `0 vs 0` alarm seats) below'),
 ('A3b',pp,1071,'emit `"APPROVE"` or `"VETO"` with full four-layer proof (`layers.l1`..`layers.l4`, at least two lower layers `[L1]-[L3]` + `[L4]`).','emit `"APPROVE"` or `"VETO"` with full four-layer proof (`layers.l1`..`layers.l4`, at least two lower layers `[L1]-[L3]` + `[L4]`), or `"ENFORCE_CONCEDED"` with the proof that its rule below requires.'),
 ('A3c',pp,1074,'VETO any Central Enforcer CONCEDED-to-NARROWED_SPARED upgrade if more than one Round 1 position sentence changed or a load-bearing limb was dropped.',
  'A dropped Round 1 step counts as a changed sentence; count each once. On any NARROWED_SPARED link (blind or proposed by the Central Enforcer), emit "ENFORCE_CONCEDED" when more than one Round 1 position sentence or step was changed or dropped (a rewrite), or when the kept words by themselves do not carry the touched Round 1 sentence, quoting in `reason` each changed or dropped Round 1 sentence whole beside its later form (or marked dropped); otherwise emit "APPROVE". Keep "VETO" for blocking an ungrounded adverse grade ("CONCEDED", "UNFOOTED_L4", "MISSES", or "*_LINK_BROKEN").'),
 ('A3d',pp,1079,'"verdict":"APPROVE|VETO"','"verdict":"APPROVE|VETO|ENFORCE_CONCEDED"')]
shutil.rmtree(DST,ignore_errors=True); shutil.copytree(SRC,DST)
cur={}
def apply(n,fl,l,b,a):
    t=cur.setdefault(fl,rd(f'{SRC}/{fl}')); base=rd(f'{SRC}/{fl}')
    for x,y in ((b,a),(b.replace('"','\\"'),a.replace('"','\\"')),(b.replace("'","\\'"),a.replace("'","\\'"))):
        c=base.count(x)
        if c: break
    assert c,(n,b[:80])
    lines=[i+1 for i,q in enumerate(base.split('\n')) if x.split('\n')[0] in q]
    L=t.split('\n')
    if l and '\n' not in x and l in lines and n not in('G3','G4 with A3'):
        # single line only
        if n in('E12','E14c'): return c,lines
        assert x in L[l-1],(n,'line',l); L[l-1]=L[l-1].replace(x,y); cur[fl]='\n'.join(L)
    else:
        cur[fl]=t.replace(x,y)
    return c,lines
out=[];w=out.append
rep=[]
multi=('G3','G4 with A3','G5')
for n,fl,l,b,a in [L100]+E+[j for j in J if j[0] not in multi]+[j for j in J if j[0] in multi]+[('G6',pp,0,*G6),('G6',ip,0,*G6),('G6b',pp,0,*G6b),('G6b',ip,0,*G6b)]:
    c,ln=apply(n,fl,l,b,a); rep.append((n,fl,l,c,ln)); print(n,fl,'line',l,'count in base',c,'on',ln)
for fl,t in cur.items(): open(f'{DST}/{fl}','w').write(t)
json.dump(dict(A=A,B=B,C=C,D=D,F=F,E15=E15),open('blocks.json','w'),indent=1)
import pickle; pickle.dump(([L100],E,J,G6,G6b,rep),open(S+'/ot.pkl','wb'))
