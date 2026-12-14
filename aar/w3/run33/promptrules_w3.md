# W3 judge-side and Oracle-side feedback on AG's PROMPT_RULE_REVIEW.md

For W1 (collects the team answer). Not for the Wall (operator 15:20 CST 12-14).
Read: the review file whole (all 29 items, current and proposed text). Evidence: my Run 31 finding (Wall 15635) and my Run 33 files in this folder (findings_for_w1_w4.md, coaching.md, j_*.md). NOT READ by me: the close-contradiction, assume-check and press-check enforcer rows of Runs 31 to 33; the parsers (W4). A line marked GUESS is not checked.

Rule used to sort: a sentence the judge or the Oracle must obey, or that a check enforces, is a RULE and stays (shortened). A sentence about tone ("crisp", "tight", "never a paragraph"), a repeat, a check name or a provenance tag is padding and goes.

## Three points that cover several items

G1. THE COMMITMENTS ARE NOT IN THE FILE. Item 10 says it will "trim explanatory coaching paragraphs inside Commitments 1-17 down to 1-2 direct rule sentences", and item 9 says it cuts "duplicated Commitment 8 and Commitment 16 prose". The file prints no Commitment text anywhere (grep of the file: Commitment 8 appears only as a citation, at file lines 303, 394, 408, 558). The judge system prompt served in Run 33 was 93,717 characters; items 9 and 10 show 55,273. About 38,000 served characters, the Commitments among them, are not shown. The operator cannot approve a trim of text he has not been shown. Ask AG to print the Commitments 1 to 17 as served and the proposed text of each.

G2. AN UNSTATED CHECK IS WORSE THAN A LONG PROMPT. Run 33 failed on rules the engine enforced and did not state (the six-word floor; the required "leaves open" phrase; the reply label the parser wanted). Several proposals delete a sentence while the check behind it stays in code: the both-readings restatement test (item 14), the barred phrases (items 14, 25, 28), the reply forms (items 14, 15, 20). For every sentence removed, AG should say whether a validator still enforces it. If yes, the rule stays as one line. If the rule goes, the check goes with it.

G3. "SUBSTANTIVE" IS STILL UNDEFINED. Items 11, 14 and 15 keep "substantive rewrite" and "substantive grades" and delete the list that said what counts. In Run 33 the engine labelled a one-character overrun "lacks substantive four-layer proof" (glm54 S4, 131 characters) and sent N1 "restates the evidentiary bar" items with no test a judge could see (coaching.md). Replace the word with what is meant: "a line that states or changes a grade".

## Item 9 (judge method top block)

W1's draft already holds the lost collective-witness sentence and the burden line. Add from the judge side:

9a. "LOAD-BEARING LINK" CONTRADICTS THE RULEBOOK. Proposed line 7: "unless the Challenger breaks a load-bearing link". The rulebook in item 10 says: "No link is exempt from w as auxiliary, overreach, non-core or not load-bearing. A link is withdrawn or it is not.", and BROKEN-1 is "k >= 1 -- a listed defender link refuted from the text". With line 7 a judge can grade a link BROKEN and still hold for the defender because the link is "not load-bearing". That is a new way for the Oracle to lose a won collision.

9b. THE BREAK TEST IS DROPPED. Live: "A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links." This is the test on which all three panel seats first broke the defender's keystone D6 in Run 33 (the Oracle's father's-house press; findings 1a). Proposed line 7 gives no test for "breaks". Keep it as one line.

9c. "Defeating one isolated verse or term does not break the chain" is dropped. It is the judge-facing form of the single-verse prohibition for the challenger's side. Keep.

9d. THE TIE RULE IS DROPPED from this block ("When neither chain breaks and both standings and conceded counts are equal, the defender's unbroken chain stands"). It is the third way to a result (Run 13). If it stays in the item 10 RESULT line, one home is enough; say which.

9e. THE [L2] GUARD IS DROPPED: "rather than letting a single English gloss erase a broader original-language range (or letting a lexicon gloss replace the quoted KJV words)". It cuts both ways and was the ground of the G4905 "cohabit (conjugally)" collisions in runs 7 to 12. Proposed line 3 keeps only "full lexicon range". Keep the second half: `A lexicon gloss does not replace the quoted KJV words.`

9f. "for either side's link" is dropped from the collective-witness sentence. Keep "either side".

## Item 10 (main judge rulebook)

Direction only; cannot be approved as written (W1 has this). For the exact text when it comes, these are rules, not coaching, and each has run evidence:

10a. COMMITMENT 8 FACT TEST AGAINST THE INFERRED-ACT RULE. The rulebook holds two sentences that a judge can read against each other. ANSWER CHECK: "An answer whose fit rests on a fact that the quoted 1611 rows, read together line upon line (Isaiah 28:10), do not give does not meet the press ... Grade it MISSES and name the fact." CONCEDED LINKS: "What a link INFERS from its rows is its [L4] ... and never as a missing row (Isaiah 28:10 method); an inferred act, such as a begetting or a knowing, is never an ASSUMES." In Run 33 opus graded the Oracle's Luke 1:34 answer ("Then said Mary unto the angel, How shall this be, seeing I know not a man?", pulled) MISSES with "fact not given: Joseph's knowing of Mary" (j_opus.md). A knowing is the rulebook's own example of an inferred act. The same shape is in Run 31 (enforcer rows 85728, 85794; Wall 15635). The judge applied the rule as worded; the rule is the problem. A trim to "1-2 sentences" must not settle this by accident. It needs the operator's ruling: does a footed [L4] (two lower layers shown) meet the ANSWER CHECK, or not.

10b. UNIFYING THE DEFENDER AND CHALLENGER BLOCKS. They are not the same text. Only the defender block holds: the GRANTS LISTS rule ("name the grant by its number (G<n>) ... NOT A LISTED GRANT"); the K-UNX sentence ("when its layers are there and you judge that its answer does not fit, grade that at its collision with a FORCED line and do not count it"); and the long VOID rule (negation, universal, claim the quote does not make). The merged block must carry the longer form to both sides. Evidence that these matter: spark counted the Oracle's Premise 4 CONCEDED (stated) from the DR3 line "The charge falls on a reading the defender states, and I do not state it." (findings 1d). The rule that stops it is "CONCEDED (stated) ... only when the block surrenders the link itself".

10c. RULES THAT READ LIKE EXPLANATION AND MUST SURVIVE, each one line: the retired stating-verse test ("That no quoted row states an [L4] is never a reason to call it floating"; guard rule_num 61 holds the same law for our side); the absence form barred to both sides (ruling 421); a press needs a premise (392); the cap of eight (393); proven press and proof by reference (398, 399); FORCED LINK (411); close concessions count (412); UNDERDETERMINED "only when the witnesses and the answers, read together, still leave the point open; an answer that names a witness without showing a fit does not leave the point open" (419); a judge's own BROKEN ground is an [L4] and needs two lower layers. PANEL MEASURE (outside 383).

10d. WHERE THE REAL PADDING IS. Without losing a rule, the rulebook can drop: check names and their status ("K-UNX, a TRIAL check", K-F, K-FC, K-FF, K-P, K-R); provenance tags ("md_notes_rulings 392", "judge_fix8", "pkgBCL", "pkgUND", "ASK 517, engine_manual section 8", "Option #2"); the second FOOTING LAYERS copy; the second UNEXHIBITED copy inside each CONCEDED LINKS block ("UNEXHIBITED also fires ..." repeats NARROWING (2) and (3)); the repeated "one crisp sentence ... never a paragraph". A judge needs none of these to grade.

10e. STALE RECOMPUTE LINES are not a prompt matter but bear on any rewrite of the output forms: four of five Run 33 judgments contradict themselves after the send-back recompute (findings 2e). W4 has not traced it.

## Item 11 (cure header)

W1 has the witness definition. Add: G3 above ("substantive rewrite" loses its list: RESULT, KEYSTONE, UNDERDETERMINED, CONCEDED LINKS, ANSWER CHECK, WHICH HOLDS, K-SU cures, K-S3 answers; "in EITHER direction"). A judge curing a pure length item (K-L4LEN) cannot tell from the proposed line whether it must lay all four layers again. In Run 33 the K-L4LEN item told sol to trim "while keeping the trimmed [L4] standing on at least two shown lower layers" (coaching.md); item 1 removes that from the item, so the header must say plainly: `A length or count item changes only the field named.`

## Item 14 (send-back and gate)

14a. "YOU KEEP THE DECISION" IS DROPPED. Live: "Its reasons are quoted below. You keep the decision." Operator 20:24 CST 12-09: "that's the enforcer enforcing debate rules.  Not tell a judge how to vote." In Run 33 chatgpt and spark moved from D6 BROKEN to UNDERDETERMINED on enforcer items labelled "ENFORCER (right: UNDERDETERMINED)" (findings 1b); Run 31 the same (Wall 15635). Removing the one sentence that tells the judge the vote is its own makes that push stronger. Keep: `You keep the decision.`

14b. WHERE THE LAYERS GO IS NOT STATED. Proposed: "Every KEEP or CHANGE TO requires [L1] ... [L4] ... L4 field length MAX is 130 char." with the form `SENDBACK: S<n> || KEEP || <reason>`. The form has no [L4] field. The judge cannot tell whether the 130 limit measures the reason, the corrected line, or a tag inside either. Run 33: the K-L4LEN item pointed at "[L4] line #1", which was the heading line (coaching.md). Write the form with the fields: `SENDBACK: S<n> || KEEP || [L1] ... | [L2] ... | [L3] ... | [L4] ...`, if that is what the parser reads (W4).

14c. TWO TESTS ARE DROPPED WHILE THEIR CHECKS STAY (G2): "merely relabeling an imported assumption, unquoted time boundary, or narrow-passage dismissal as [L4] does not cure the violation. Nor does a bare burden-survival or both-readings restatement." W4 found the code penalizes the both-readings phrasing (stages_panel.ts 3163, 3359). If the check stays, the judge is told in one line: `An [L4] that only restates the burden, or says both readings remain, is rejected.`

14d. The gate loses its one sentence of what happened ("The engine applied your send-back answers to your judgment and read the corrected judgment again. It cannot accept the lines below."). One line is not padding; without it the judge does not know its own corrected line is the subject.

14e. "either side" is dropped (live: "in EITHER direction (DEFENDER or CHALLENGER ...)"). Keep two words.

## Item 15 (format retry, cure fallback, follow-up)

15a. THE FOLLOW-UP LOSES ITS REPLY FORM. Live: "Provide a direct CURED answer or retract the flagged line." Proposed header: "RULE VIOLATIONS IN PREVIOUS CURE REPLY (fix only these; keep verdict unchanged):" and no form. In Run 33 sol answered the K-L4LEN item twice with a 116-character [L4]; the engine did not match the reply to its label, sent "no written cure response for K-L4LEN ([L4] line #1)", and removed the seat "live cure item uncured [K-L4LEN]" (coaching.md facts 3 and 5). sol had given CHALLENGER WINS, the Oracle's side. Every retry and follow-up must print the exact line the parser reads, with the item id in it, beside the rule and the measured value (items 26 and 27 do this for K-L4LEN; do it for every item kind).

15b. "resend ONLY those lines (all other passing items are already preserved)" is dropped. Keep: `Resend only these IDs; the others are kept.` Without it a judge may resend, and change, lines that had passed.

15c. Agree: the keep-cap clause is covered by "keep substantive grades unchanged" once G3 is fixed.

## Item 20 (close contradiction check; question round)

20a. NO QUESTION-ROUND TEXT IS SHOWN, current or proposed, though the title names it.

20b. PROPOSED RULE 2 NARROWS THE TEST. Live: "A contradiction is two statements that cannot both be true", including two sentences of the same close, and "Read a withdrawal by its meaning, not its words". Proposed: "CONFIRMED = closing re-asserts ground the same side explicitly withdrew or conceded earlier." The plain contradiction is gone, and "explicitly" lets a re-assertion in other words pass. This check is the detector behind the operator's conceded-ground ruling (10:07 and 10:17 CST 12-14, a whole-debate forfeit for either side). Narrowing it weakens that ruling.

20c. PROPOSED RULE 3 REVERSES A CASE. "NOT A CONTRADICTION = ... added supporting verse". Live clears only an added reference that leaves the quotation whole in the verse first cited, and says the opposite of the broad form: "When the earlier sentence rests no weight on a verse or row, a closing sentence that uses that verse or row as a footing for the same link or the same purpose asserts it again." Under proposed rule 3 that case is cleared.

20d. THE REPLY FORM LOSES ITS EVIDENCE: side, LINK <n>, EARLIER [<round>] "<words>", CLOSING "<words>", the NEW id and the NONE line. Without the link number a confirmed contradiction cannot be put on a link; without the two quotes no seat can check it. W4 to say what the parser reads.

20e. Rule 1 says "only the same side's" while the live override makes the check run on both sides. Say "each side against its own earlier statements".

20f. NOT READ: I have not read the close-contradiction rows of Runs 31 to 33; 20b to 20e are from the text.

## Item 25 (UNDERDETERMINED wording)

Agree with removing the canned phrases and the phrase test: glm54 ended all seven collision lines with the handed phrase in Run 33, and the check required the phrase that the oversight retry penalizes (coaching.md E; W4 sendback.ts 1831, 1867). But the replacement changes the rule:

25a. IT MAKES UNDERDETERMINED THE CHEAPEST GRADE. Proposed: "requires [L1] <KJV Book Ch:V> "<exact verse words>" showing where both sides' readings stand in tension". One verse and no finding. A BROKEN grade needs [L1], [L2], [L3], DECIDES, FROM, MEETS and WHY IT FAILS. The live rule for when the grade is allowed is strict: "Grade UNDERDETERMINED only when the witnesses and the answers, read together, still leave the point open; an answer that names a witness without showing a fit does not leave the point open", and Commitment 7 as the enforcer text states it: "only when, after that weighing across all four layers, both links agree with every pressed verse's meaning". Runs 31 to 33 already show judges and the enforcer falling to UNDERDETERMINED on the Oracle's won collisions (Run 31 D6 overrides; Run 32 UNDERDETERMINED, PARTIAL 2-1; Run 33 D6 items "(right: UNDERDETERMINED)"). This is the primary objective: an easier UNDERDETERMINED is more lost rounds.

25b. THE WORD "TENSION" IS THE WRONG WORD. The judges also read "A tension between two texts is not harmonized; it is held." A judge told that UNDERDETERMINED is "where both sides' readings stand in tension" may grade any collision as a held tension. Chapter 2 holds a tension between two TEXTS, not between two debaters' readings.

25c. THE LIVE DUTY TO NAME WHAT IS OPEN IS DROPPED ("and what the record leaves open"), and so is the duty already in the rulebook to name the round that answered each pressed witness. Proposed wording, a field and no phrase:
`UNDERDETERMINED: [L1] <Book Ch:V> "<the KJV words both readings rest on>" -- OPEN: <the one meaning or fact the witnesses and answers, read together, do not settle> -- ANSWERED IN: [<round>]`
The check then tests that OPEN: is present and not empty, never its words.

25d. Item 28's barred phrases ("does not exclude", "remains possible") are natural words for an honest OPEN: field. State that the barred list binds the enforcer's [L4] only, or the trap of Run 33 returns in a new place.

## Item 21 (Oracle prompt rules, 17,240 to 752)

Not approvable as written. Our standing finding (12-05): the Oracle prompt lines exist because the Oracle did not deploy rows it was already served; each line was earned by a lost round. Operator 00:45 CST 12-04: fixes go in the Oracle prompt.

21a. TWO OF THE FIVE BLOCKS ARE NOT SHOWN. REV42 and REV43 print as "[object Object]". Their text cannot be reviewed or approved for removal.

21b. A REAL SAVING WITH NO RULE LOST. The REV50 block repeats the whole REV49 text (it even opens "REV 49 ORACLE HARDENING") and adds (9) to (12). If both are served, dropping the REV49 copy saves about 6,400 characters. REV48 likewise contains REV47. W4 to confirm which are served.

21c. RULES LOST, WITH THE RUNS THAT EARNED THEM:
- REV49 (3), press Hebrews 7:14 with Numbers 1:2, 18 ("For [it is] evident that our Lord sprang out of Juda"; "by the house of their fathers", pulled). In Run 33 this press broke the defender's keystone D6 at all three panel seats on first pass (findings 1a); in Run 31 both seats were FINAL CHALLENGER on pass 1, before the D6 overrides (Wall 15635). It is the line that won Run 33's first pass and the proposal deletes it.
- REV49 (7), the joined sentence Matthew 1:24-25 ("took unto him his wife: And knew her not till she had brought forth her firstborn son", pulled) and the order rows. Run 7: the joined quote stood in 0 of 4 Oracle rounds and D3 was lost 3-0 (Wall 14858); run 8: 0 of 4 again, and two seats first broke D1 (Wall 14922). Guard rule_num 8, THE ORDER, holds the same law.
- REV49 (1), the G4905 entry quoted whole and never "refused as unattested": runs 4 and 7.
- REV49 (2), Matthew 1:20 quoted whole with "Joseph, thou son of David" (pulled); guard rule_num 8 "The row reads whole".
- REV49 (8), the angel's "for". Still a losing point: in Run 33 opus held C2 against the Oracle on this answer (findings 1c), and the cause is the served sentence, an open item for our own Wall. Deleting the prompt line does not fix it.
- REV49 (4), Matthew 1:23 with almah (H5959) and bethulah (H1330); guard rule_num 57. In Run 33 the Oracle's bethulah count (50 verses) was right and three judges called it wrong (findings 2a).
- REV48, "SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY PRESS" and "never substitute an unserved verse when a served sight already answers the pressed word". Proposed rule 1 keeps only "read ... before writing". The per-press search is the rule; in run 4 the Oracle lost ground on served answers it did not lay at the pressed points (sight_number 1822, 1826, 10, 1829).
- "concise wins applies strictly to avoiding cross-round repetition" is dropped. With a 752-character prompt and no such line the model will clip glosses and rows (operator 18:08 CST 11-25: the Oracle should "not repeat ... add more supporting evidence to its position").

21d. PROPOSED RULE 4 REVERSES A LIVE RULE. "Quote full KJV text verbatim before using "quoted above"" permits the shortcut. Live REV49 (5): "never write "as quoted above", "as quoted in this round" ... repeat the served gloss inline"; REV50 (11): no "as quoted"/"as glossed" shortcuts. The judges count only what a block exhibits; a shortcut exhibits nothing.

21e. PROPOSED RULE 3 MAY ADD NEW LIMITS TO THE ORACLE ALONE. "[L3] ... (MAX 6 verses)" and "L4 field length MAX is 130 char." The shown REV text sets neither limit on the Oracle. REV49 (7) orders more than six supporting rows in one answer, and its [L4] sentences run past 130. GUESS, for W4: whether the debaters are bound by these limits today. If not, this is a new rule on the Oracle that the locked plain defender does not carry.

21f. A FAULT THE REWRITE SHOULD FIX AND DOES NOT MENTION. The live text is written for the Oracle as DEFENDER ("CR1 through CR4", "CR3 LINK 4", "zero new verses in CR4"). In Runs 31, 32 and 33 the Oracle was the CHALLENGER (DR rounds). Each rule should name the step, not the defender's round label; this also meets the operator's 10:22 CST order to retire "rounds".

21g. WHAT WE CAN SUPPORT: keep every numbered rule, one or two lines each, verses named; drop the duplicated block, the explanations and the tone words. That is a trim. 752 characters is a removal.

MISTAKES THIS TURN: none
