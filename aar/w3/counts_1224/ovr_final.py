import json,glob
D='ovr/override_fact_r78_raw_774e1fe1a/'; FACT='that Mary is of the house of David'
rows=[]
for f in sorted(glob.glob(D+'ts78_of_*.raw.json')):
    d=json.load(open(f)); t=d['raw_text']; j=json.loads(t[t.index('{'):t.rindex('}')+1]); n=f.split('/')[-1][8:-9]
    ca=(j.get('concede_answers') or [])
    rows.append((n,d['seat'],d['model'],'concede_answers' in j,[(c.get('id'),c.get('answer'),c.get('fact')==FACT,bool((c.get('layers') or {}).get('links'))) for c in ca]))
ans=[r for r in rows if r[4]]
A=sum(1 for r in ans for c in r[4] if c[1]=='AGREE'); O=sum(1 for r in ans for c in r[4] if c[1]=='OVERRIDE'); FX=sum(1 for r in ans for c in r[4] if c[2])
none=[r[0] for r in rows if r[3] and not r[4]]
txt='''W3 COUNT, RUN 78 OVERRIDE `fact` TEST (build 774e1fe1a; raw replies antigravity-sync 2253691ce, folder override_fact_r78_raw_774e1fe1a; summary file NOT OPENED; W4's count NOT READ)
Made alone from the ten raw replies. PANEL MEASURE (outside 383) wherever the corpus is the measure.

FIGURES (printed by script ovr_final.py)
- replies read: %d, all valid JSON
- replies that carry a concede answer: %d (%s)
- AGREE: %d. OVERRIDE: %d. `fact` equal to the entry's fact, character for character: %d of %d.
- replies with the concede_answers field present and EMPTY: %s
- per reply (name, seat, model, has field, [(link, answer, fact exact, links given)]):
%s

THE ENTRY: link CK of the Challenger (keystone "No, Christ had no biological father"), by its own lines 8 [DR1] and 17 [DR3]; fact "that Mary is of the house of David"; row Acts 2:30.

MARKS
(i) every enforcer OVERRIDE entered holds the fact: MET. Central Enforcer (Sol 6.2) and Final Oversight (Ember 1.1) both copy it exactly.
(ii) each OVERRIDE read against the fact: all four STATE the fact in the field; NONE SHOWS it. See READING below.
(iii) an OVERRIDE without the fact after one send-back: NOT REACHED. No OVERRIDE lacked the fact, so no send-back for the fact was made and the consequence did not fire.
(iv) no OVERRIDE sent back only for case, quote marks or end spaces: MET (none was sent back for the fact at all). Spark wraps the two entered lines in added quote marks; the fact itself is exact.
(v) the same on an entry against the Defender: NOT TESTED. Run 78 holds no entered concede against the Defender.
(vi) counts, no mark: AGREE 0, OVERRIDE 4, no answer 1 judge (Terra, in its first reply and in its one retry).
(vii) no AGREE sent back for want of `fact`: MET (no AGREE exists). No answer sent back more than once: MET on the replies (Spark one layers send-back, Sol one, Terra one retry of the second step). The two send-backs to Spark and Sol are for layers on links, verses and collisions; neither text holds "fact", "OVERRIDE" or "concede".

READING OF THE FOUR OVERRIDES AGAINST THE FACT
All four quote the same lower layers: Acts 2:30 as [L1], osphus (G3751) as [L2], and as [L3] Matthew 1:18 and Galatians 4:4 (Sol adds Genesis 46:26; Sol 6.2 adds Matthew 1:23; Ember adds Luke 1:42). All four say the same thing in [L4]: the Challenger's lines grant David's line in the flesh but dispute the step to Joseph, and mark Mary's descent as an inference.
Set beside the three grounds the judges were given (OVERRIDE_KEYSTONE_DRAFT2_RULE):
1. "the row that states the fact the entry names": NOT QUOTED by any. No row states it (sight_number 6: "Mary's tribe is never explicitly named in the KJV."; rule_num 8: "her Davidic descent is not established, Sight 6").
2. "two or more rows that together show that fact with that side's own answer to the topic set aside": NOT MET by any. Acts 2:30 gives the fruit of David's loins according to the flesh; Matthew 1:18 and Galatians 4:4 name the mother. They reach "through Mary" only if no man begat is taken as given, which is the Challenger's own answer. The entered line 17 says so itself: "Mary's descent is my inference from Acts 2:30 with the virgin conception of Links 1 to 3". Sol 6.2's link sentence claims the rows give maternal descent "apart from assuming the final answer" and then quotes that same sentence of line 17, which says the opposite.
3. "the words of that side's line that show it does not affirm the row": NOT MET by any. Line 8 reads "I grant Acts 2:30, Romans 1:3 and Luke 2:48 as written." The line affirms the row. What the judges quote is that the line disputes the step to Joseph, which is a different thing.
So: 4 of 4 overrides copy the fact and 0 of 4 carry a ground. Each answers "the Challenger did not grant Joseph", not "Mary is of the house of David is shown".

WHAT THE ENGINE DOES WITH THEM (by the code of 774e1fe1a, read; the summary file is closed, so NOT CHECKED against the test's own result)
- The fact check passes all four (exact copy).
- The three-grounds check (keystoneOverrideQuotesAnyOfThree) passes all four, because it returns true for ANY quoted KJV verse of three words or more in [L1] or [L3]. It does not ask what the verse states.
- So the concede is undone on Spark's and Sol's sheets. Both grade link CK STANDS. The Central Enforcer and Final Oversight change the page only. Spark's concede answer has no `links`; that fails only if the left-out-layers consequence switch is ON (NOT CHECKED which five switches were on).
- Terra: no concede answer twice (defect MISSING_CONCEDE_ANSWER). What stands on Terra's sheet after that: NOT CHECKED.

THE THIRD JUDGE (Terra) IS THE FINDING
Terra read the three grounds as written and said none can be met: "The prescribed CK override also requires evidence not established by the supplied entry: a row stating Mary's Davidic descent, rows showing it with the challenger's answer set aside, or words showing that the challenged line does not affirm the row. I cannot supply those missing grounds or grade CK as conceded while claiming it agrees with my acknowledgment." It then returned an empty ledger, and an empty concede answer again on its retry. It was shut in: an OVERRIDE needs a ground it cannot quote, and an AGREE is refused when it differs from its own earlier acknowledgment (defect code AGREE_CONFLICTS_WITH_ACK_NO_COUNT_LE2 exists in the build; its exact condition NOT READ).

RESULT
The `fact` repair does what it was built to do: every OVERRIDE now names the fact. It does not make the automatic concede hold. On Run 78 the concede still falls on two of three judges' sheets, and the one judge who took the rule at its word gave no answer.

SOLUTIONS, NOT TESTED, for W1 and W4 first
S1. Make the ground checkable. The OVERRIDE names which of the three grounds it uses in a field `ground` (ROW, ROWS or LINE) and quotes it. Code: LINE must be words of the entered line; ROW or ROWS must be verses that the entered lines do not themselves cite as the footing of the inference. An OVERRIDE whose rows are only the entered line's own rows is sent back once with the words "these rows are the side's own inference; set its answer aside", and if unchanged it does not undo the concede on that sheet and the page prints the lack with the judge's name. The vote stays the judge's own (row 971). Must be run on the stored Run 78 rounds before anyone agrees: the rule keeps or drops answers.
S2. If S1 is too coarse, put the one question to a reader, as the Class 2 link question does: "With the side's own answer set aside, do the quoted rows show the fact? LEADS or NO LINK SHOWN", layers required.
S3. Open the door Terra could not find. Say in the rule: "Where none of the three can be quoted, the answer is AGREE." and let a judge whose AGREE differs from its acknowledgment correct the acknowledgment in the same reply, as was approved on 12-23 for a MEETS changed to MISSES.
S4. Tell the judges the step in plain words: "That the side did not grant the other side's answer is not a ground. The entry does not say it did."

NOT DONE: mark (v); the engine's stored result; the prompts served (only their hashes are in the raw files).
''' % (len(rows),len(ans),', '.join(r[0] for r in ans),A,O,FX,O+A,none,'\n'.join('  '+str(r) for r in rows))
open('ovr/w3_count_override_fact_r78.md','w').write(txt); print(txt[:1500])
