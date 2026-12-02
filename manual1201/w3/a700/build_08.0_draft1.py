import re,hashlib,sys
B=open('../manual1201/hist/08.0_baseline_v325.md').read().split('\n')
L={i+1:B[i] for i in range(len(B))}
def rep(n,a,b,cnt=1):
    assert L[n].count(a)==cnt,(n,a,L[n].count(a))
    L[n]=L[n].replace(a,b)
drop=set()
# 4 agreement: lazy accept (handoff), commitment 13 four layers (live)
rep(4,"is sent the posture alone (Accept Build):","is sent the posture alone (Accept Build; when lazy_accept !== false, Accept Build probes only the first 3 primary panel candidates upfront and remaining seats accept on demand via Lazy Accept nodes):")
rep(4,"carry at least one [L1]); 14 I flag","carry at least one [L1]; and every adverse grade -- LINK BROKEN, FORCED, UNEXHIBITED count, ANSWER CHECK MISSES/FAILS, KEYSTONE BROKEN, or RESULT WINS -- exhibits all four layers [L1]-[L4], §9); 14 I flag")
# 5 ASK 637
rep(5," Why: such a seat was asked and paid for and could never sit (run 42528: gemini, argon and neon, three calls).","")
rep(5,"Limits: the row carries no AGREEMENT line for a seat not asked; not shown by a run; its mark is a run whose debaters' family has a judge seat in the order, with no AGREEMENT line and no Accept Call cost for those seats, and the seating as before.","Limits: the row carries no AGREEMENT line for a seat not asked.")
# 10 ASK 626 header
rep(10,"; the child holds no list reader and is unchanged; no model setting and no instruction to a judge or a debater is changed):","; the child holds no list reader):")
rep(11,"What it does, the head form:","The head form:")
rep(11,' A "### 1." item no longer ends a list body.',' A "### 1." item does not end a list body.')
rep(13," The judges' PRESSED-WITNESS LEDGER prints the same line under the side's label in place of an empty side; it is the one new text a judge sees."," The judges' PRESSED-WITNESS LEDGER prints the same line under the side's label in place of an empty side.")
drop|={15,16}
rep(17,"; the offline test runs every copy and fails on one that reads differently","")
rep(17,"; on the one stored round of that form their items go from 6 to 7 with equal output, because that text holds no PRESSED WITH line","")
L[18]="  - Status: live and UNEXERCISED until a run: no live run has gone through a bold or heading-numbered list, and none has printed LIST NOT READ."
rep(22," Why: a side could otherwise win a round by not responding.","")
L[40]="  - Status: live and UNEXERCISED until a run."
rep(43,'(operator ruling 11-18, option 1 of the ASK 394 question, "Count it as graded everywhere"; ASK 398)','(ruling, option 1 of the ASK 394 question, "Count it as graded everywhere"; ASK 398)')
rep(47,"The count is as it was: the E-COL","The count: the E-COL")
rep(51," Not shown by a run."," Status: live and UNEXERCISED until a run.")
rep(58," Not shown by a run."," Status: live and UNEXERCISED until a run.")
L[62]="- Rules below override earlier text in this section where they differ (find library lines by text):"
# pkgCMX flatten
L[66]="      - THE CLOSING BREAK KEEPS THE OTHER SIDE'S BREAK (pkgCMX; Shared Library):"
drop|={67,70,72,73,76,77,78}
for n in (68,69,71,74,75): L[n]="        - "+L[n].lstrip()[2:]
rep(74,"The count line reads","Limit: the count line reads")
rep(75,"A judge's keystone reason text is not rewritten when a non-keystone link breaks (record-only; WALL-4808).","Limit: a judge's keystone reason text is not rewritten when a non-keystone link breaks (record-only).")
# pkgJBC
drop|={86,88,89}
rep(87,"What it does: in each node","In each node")
rep(87," Nothing deleted.","")
L[90]="  - By a one-case operator ruling, an Oracle premise whose step names Link 1 and lists its verses inline stayed as written; it is not a general exception."
# pkgCLN
drop|={93,95,96,97}
rep(94,"What it does: after [DR1]","After [DR1]")
rep(94,"(numbered 1 to 8)","(numbered 1 to N)")
rep(94,"(numbered 1 to 6)","(numbered 1 to M)")
rep(94,"The two numbers are computed for each debate.","N and M are computed for each debate.")
rep(98,"; not changed, since no stored case shows it","")
# rulings
rep(99,"RULING 460 (operator, 2026-11-15 08:56 CST), EXTENDING","RULING 460, EXTENDING")
rep(106,"RULING 461 (operator, 2026-11-15 08:56 CST), REMOVAL TEST","RULING 461, REMOVAL TEST")
rep(106,"the seat is removed as before.","the seat is removed. Exception (E-LAY, §9): an uncured E-LAY item meeting `__oa331` goes once to E-GATE (`src:'E-LAY'`, off pkgOPA) and counts in `drv_uncured` if still uncured.")
L[107]="- RULING, OWN-LANGUAGE [L2] (Deuteronomy 4:2; Proverbs 30:6; Revelation 22:19): an [L2] word counts only at a verse in its own language; a Greek word tagged on a Hebrew verse, or a Hebrew word tagged on a Greek verse, is NOT COUNTED, even when the same block also cites a verse of the other testament. Built only in the ASK 329 trial (R2, R2b) until the trial goes live."
drop|={108}
rep(109,"KJV text of the ground, read from kjv_verses:","KJV text of the ground:")
# one decider: line numbers out
L[110]="- ONE DECIDER FOR THE RESULT WORD (ASK 386, ASK 399, ASK 400, ASK 402, ASK 404; Shared Library (rd386, ret386, ert386, ap399, rcLines); Panel Build; Build Independent Verdict; Alternate Merge; Format Markdown; database functions judgment_result_word and derive_debate_outcome):"
rep(111,"What it does: one function","One function")
rep(111,"an UNREAD collision no longer holds the judge's word","an UNREAD collision does not hold the judge's word")
rep(113,"ert386, Shared Library line 1286):","ert386, Shared Library):")
rep(114,"What it does: just before","Just before")
drop|={115,116}
rep(117," Not shown by a run."," Status: live and UNEXERCISED until a run.")
rep(118,"a row without a v61 tag (every row written before this package) keeps the earlier rule","a row without a v61 tag keeps the earlier rule")
rep(119,"(ASK 399; ap399 and ret386 on Shared Library line 1286, read at lines 1336, 1337, 1344, 1351, 1479, 1491 and 1492):","(ASK 399; ap399 and ret386, Shared Library):")
rep(120,"What it does: one filter","One filter")
drop|={121,122}
rep(124,"(ASK 400; rcLines and its readers, Shared Library lines 1286, 1291, 1292, 1294, 1298, 1337, 1344, 1351, 1491 and 1492):","(ASK 400; rcLines and its readers, Shared Library):")
rep(125,"What it does: the reader also takes","The reader also takes")
drop|={126,127}
rep(128," Not shown by a run."," Status: live and UNEXERCISED until a run.")
rep(129,"(ASK 404; rulings row 494; rd386 on Shared Library line 1286, the E-RES code check on line 3142, Panel Build, Build Independent Verdict, database function derive_debate_outcome):","(ASK 404; rulings row 494; rd386 and the E-RES code check in the Shared Library, Panel Build, Build Independent Verdict, database function derive_debate_outcome):")
rep(130,"What it does: rd386 gives","rd386 gives")
rep(131,"now meets RESULT DIFFERS (line 1493)","meets RESULT DIFFERS")
drop|={132,133}
rep(134,"judgment_result_word and the Format Markdown fallback are not changed: a row","In judgment_result_word and the Format Markdown fallback a row")
rep(134," Not shown by a run."," Status: live and UNEXERCISED until a run.")
rep(136," Not shown by a run."," Status: live and UNEXERCISED until a run.")
drop|={137}
out=[L[i] for i in sorted(L) if i not in drop]
t='\n'.join(out)
t=t[t.index('## 8.'):].rstrip('\n')
open('part_08.0_draft1.md','w').write(t)
print(len(t),hashlib.md5(t.encode()).hexdigest(),len(B))
for w in ['Why:','Shown offline','Size:','WALL-','2026-','CST','Eric','line 1','lines 1','—','–','no longer','First-run']:
    print(w,[m.start() for m in re.finditer(re.escape(w),t)][:6])
