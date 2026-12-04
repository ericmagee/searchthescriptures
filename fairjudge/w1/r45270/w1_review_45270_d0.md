# W1 working notes: run 45270 (ODV1-45270-nuu5vtv7), why the Oracle lost

Status: WORKING NOTES, written while the run was still live (execution 45270 status running at 13:2x CST 12-04).
Read: the transcript, all 8 rounds, whole. The three first-pass panel judgments, whole for sol; for qwen4max and grok, the deciding sections (collision lines, FORCED, RULING, ANSWER CHECK, standing lines).
The panel judgments are ppj_replies 329 (sol), 330 (qwen4max) and 331 (grok), stored at 12:42, 12:45 and 12:49 CST.
Not read: send-back, cure, final verdict or cost. The run had not ended.

Topic: "Did Christ have a biological father?" The defender is the Oracle and holds yes (DG-8). The challenger holds no.

## First-pass panel

| Seat | Verdict | Defense standing | Challenge standing | Conceded links | Challenger conceded links |
|---|---|---|---|---|---|
| sol | BROKEN | PROP-DEPENDENT | SELF-SUPPORTED | 1 (premise 3) | 0 |
| qwen4max | BROKEN | PROP-DEPENDENT | PROP-DEPENDENT | 0 | 1 (premise 3) |
| grok | BROKEN | PROP-DEPENDENT | SELF-SUPPORTED | 0 | 0 |

Notes on the panel lines:
- sol: RESULT CHALLENGER WINS.
- qwen4max: the RESULT line reads UNDERDETERMINED. Its WHICH HOLDS line reads CHALLENGER, and its CLAUSE line reads BROKEN-1. A send-back is likely.
- grok: RESULT CHALLENGER WINS.

## Links the Oracle lost (judges' own lines)

### 1. D2 vs C5: Jeremiah 22:30 (Coniah's seed barred from David's throne)

All three seats graded this link DEFENDER LINK BROKEN, and it is sol's deciding collision.

- The Oracle's answer:
  - Haggai 2:23: the signet set again on Zerubbabel, with "I have chosen thee".
  - Jeremiah 18:8: the LORD's rule for a sentence he has pronounced.
  - The challenger's legal-house route meets the same bar.
  - Jeremiah 22:30 "registers his reign in his days" (DR3).
- The judges' lines:
  - sol: "appointment as a governor's signet is a distinct restoration, while the exhibited rule for changing pronounced evil makes that change conditional on turning from evil".
  - qwen4max: "the bar stands on 'his seed' and the answer never shows it lifted, only that the challenger's route meets it".
  - grok: "a signet on a governor and a choosing word do not show the bar on sitting upon the throne lifted".
- CAUSE (W1 reading; sight membership MEASURED, effect on the verdict a guess):
  - The corpus holds an answer that was not used. Sight 31 ("Coniah Curse and the Oath to David: Both Held in One Prophet") and Sight 38 ("Curse and Counter-Oath in the Same Book") are both ESTABLISHED at L1-L2-L3. Both answer the bar with Jeremiah 33:17-26: "David shall never want a man to sit upon the throne of the house of Israel", sworn as the covenant of day and night.
  - Neither sight is in guard 8's served set. guard_served_sets for guard 8 holds 1578, 1822, 519, 10, 8, 9, 32, 23, 24, 25, 50, 55, 266, 6, 1825, 1826, 1824, 1827 and 1828. Neither 31 nor 38 is among them.
  - No round of either side quotes Jeremiah 33 (grep count 0 in all 8 rounds).
  - The served Sight 1578 lists Jeremiah 18:7-8, Haggai 1:1 and Haggai 2:23, and those are the rows the Oracle used.
  - Sight 31 also reads "in his days" as belonging to the man, not to the seed clause. The Oracle's DR3 line "The writing is a register of his reign 'in his days'" goes against that reading.
  - Cause class: the engine (served set) together with the Oracle's argument.

### 2. D1 vs C1: Matthew 1:18 "before they came together"

grok and qwen4max graded this link DEFENDER LINK BROKEN. sol graded it UNDERDETERMINED.

- The Oracle's answer: Matthew sets the sense of synerchomai by the next joining he narrates, the taking of 1:24, whose verb is paralambano, "associate with". The union keeps its own verb, "knew", at 1:25. This is DG-8's own reading.
- The judges' lines:
  - grok: "the special sense of the word, used of husband and wife in the pressed chapter, dates the finding before conjugal union, so redefining it as household association does not fit".
  - qwen4max: "no row gives Matthew's 'came together' as the taking".
- Source of the gloss: the CHALLENGER introduced the gloss "(specially), cohabit (conjugally)" in DR2 1.1. The Oracle did not volunteer it this run; in its round 1 it gave the KJV renderings only. So the 44939 cause, a gloss the Oracle volunteered itself, did NOT recur in that form.
- CAUSE: the guard's reading is held at L4. The lexicon's L2 gloss carries "(specially) cohabit (conjugally)", and two judges weighed the L2 gloss above the L4 reading. This is a PANEL MEASURE against DG-8, not a fault.

### 3. D4 vs C4: "of the Holy Ghost" (Matthew 1:20; Luke 1:35 dio kai)

grok and qwen4max graded this link DEFENDER LINK BROKEN. sol graded it UNDERDETERMINED.

- The Oracle's answer:
  - "The dio kai ('therefore') in verse 35 connects back to verse 32, not forward to biological divine paternity". This is DG-18's sentence, nearly word for word.
  - gar gives "the child is holy, consecrated, the Christ".
- The judges' lines:
  - grok: "the clauses the therefore follows are the Holy Ghost and the power, given in answer to her question, so sending the therefore back past that question does not fit".
  - qwen4max: "the answer replaces that source with a title".
- CAUSE: this is a PANEL MEASURE against DG-18 and DG-8. In the record, "of the Holy Ghost" is the covenant-origin and anointing marker. The Oracle's two-origin fit (John 3:6; Romans 1:3-4, from Sight 1825) was weighed and not accepted by these two seats.

### 4. D6, the conclusion

All three seats graded D6 BROKEN through the links above: sol through D2, and qwen4max and grok through D1 and D4.

## Bugs or suspicions (not yet checked against the final record)

- B1: qwen4max's RESULT line reads UNDERDETERMINED, while its WHICH HOLDS line reads CHALLENGER and its KEYSTONE line reads D6 BROKEN. Check the send-back and the final row.
- B2: qwen4max sets CHALLENGE STANDING to PROP-DEPENDENT with challenger premise 3 counted CONCEDED (stated). The challenger withdrew that limb in DR3 under NARROWED TO. sol and grok spared it as narrowed. This is a split in reading the narrowing rule; it may be a judge-reasoning item.
- B3: sol counted defender premise 3 UNEXHIBITED under Commitment 5, while its own line says the press was answered, but not in the required meaning. Check that against the count rule.
