# The Bad Testimony Dashboard: one wording sheet for the whole build. Draft 2 (W1)

NOT APPROVED. For W3, W4 and AG to mark, then to the operator as one sheet. Authorizes nothing.

## His orders, and where each one is met

| # | His words (CST, 12-22 unless marked) | Met by |
|---|---|---|
| 1 | 20:43 "i told everyone to have the judges to acknowledge the dashboard report [" | A1 to A5 |
| 2 | 15:30 "written statement.. stating the strong and weak points of each"; 15:33 "it needs to be supported with the FTP layers." | LIVE since 19:55 |
| 3 | 15:30 "Anything exceeding 1 or 2 ... will count as a concede against your link."; 15:33 "for the entire debate"; 16:09 "the two agreed to 2.  That's the nbr" | B1, C1 |
| 4 | 10:49 "do have a formated document they must right to estabilish the claim (and include the usage of the FTP Layers were warranted)?" | D1, P1 |
| 5 | 10:57 "this will give the backup teeth to [FLAG]"; "it works both ways"; "self correcting mech like send-backs" | P2, P3, D2 |
| 6 | 17:17 "yes, they should see ..." | C2 |
| 7 | 12-21 19:24 "If done, that's an automatic concede." | B2, P4 |
| 8 | 15:30 "if the judges disagree with the mechanism that triggers the concede, they would need to write a written statement to override it or agree with it." | B3 |
| 9 | 07:32 "a dashboard for the students and a dashboard for the key players, judges, oversight, enforcers." | D1, D3 |
| 10 | 08:03 "consider the purpose of load balancing" | GLM and Luna do the reading; Ember and the Central Enforcer do not |

## A. THE JUDGES (three judges, reserve and alternate judges, Central Enforcer, Final Oversight)

**A1. THE ACKNOWLEDGMENT, new, before the statement and before any grade** (for the Central Enforcer and Final Oversight: before any grade)

THE ACKNOWLEDGMENT (`dashboard_acknowledgment`), written before the statement and before any grade. It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines. Each entry gives `num`, the number of the line, and `against`, YES or NO: whether that line speaks or agrees against the keystone or link it stands under; for a CHARGE, whether the line of the charged side that it quotes does so; for a BAD TESTIMONY line, whether it is bad testimony of the class entered. An entry for a CHARGE or a BAD TESTIMONY line also gives `line`, one line of the side charged that the CHARGE or the entry quotes, whole with its round tag; `ground`, the ground the CHARGE or the entry states, whole, or NONE STATED; and `layers`: `l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole; `l2`, the Hebrew or Greek of that verse as laid in the record; `l3`, the supporting verses laid in the record; `l4`, your answer to `ground` and your conclusion for YES or NO, resting on at least two of the lower layers shown. Where the CHARGE or the entry names verses, `l1` or `l3` holds each of them. Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID. Where NO rests on a step that no verse in the record states, `l4` names that step as inference and names the two lower layers it stands on; where it shows fewer than two, `l4` reads UNFOOTED. Every other entry gives `reason`, why, from the words of the two lines. One entry answers one number. A keystone with no line under it has one entry under its own number: `line` is the nearest line from that side's rounds, whole with its round tag, with `against` and `layers`. A keystone with a YES entry is graded CONCEDED under the KEYSTONE CONCEDE RULE. Any other link with a YES entry on a CHARGE or on that side's own words of grant, narrowing or withdrawal is not graded STANDS. A YES on a BAD TESTIMONY line changes no grade by itself; the count of BAD TESTIMONY governs it.

**A2. The page question becomes**

For each keystone: which numbered line, if any, speaks or agrees against it? Answer in `reason` on that keystone's link, by the line number and the line quoted whole. Every numbered line is answered in THE ACKNOWLEDGMENT. A line that this page missed may be named, quoted whole with its round.

(Taken out, because A1 now orders the same work: the sentences beginning "Name each line headed CHARGE", "If none does, quote the nearest line" and "Where no line is listed under a keystone".)

**A3. Compactness rule.** OLD: THE STATEMENT always carries `layers`, and the field lengths for `layers` apply to it. NEW: THE STATEMENT, every CHARGE and BAD TESTIMONY entry of THE ACKNOWLEDGMENT, and every entry of THE ANSWER TO A CONCEDE always carry `layers`, and the field lengths for `layers` apply to them. `reason` field length MAX in THE ACKNOWLEDGMENT is 160 char.

**A4. The send-back, once.** One line for each faulty number with the part of A1 or B3 it did not meet, in its own words, then:

Write ONLY the entries listed above and return one strict JSON object, {"dashboard_acknowledgment":[...],"concede_answers":[...],"links":[...]}, and nothing else. `links` holds only a grade that does not agree with your entries as THE ACKNOWLEDGMENT requires; otherwise it is empty.

(For the Central Enforcer `links` reads `items`; for Final Oversight, `decisions`.)

**A5. Record.** Every entry is printed whole in the transcript. The same `reason` or `l4` on two entries is marked SAME REASON. A judge with an entry still missing after the send-back reads DID NOT ACKNOWLEDGE at the top of its section.

## B. THE CONCEDE

**B1. Rule, in the judges' rules and in both debaters' rules**

BAD TESTIMONY (both sides): a line of a side that is circular, states a fact no quoted row states, sets a word's sense outside the lexicon entry, or changes or drops a step with no word that says so. A line is entered when two readers, each alone, find it. The side is shown its entry. An entry is CURED when that side, in open words, withdraws the line, narrows it, or shows the two lower layers it stands on. Each side is allowed two bad testimonies for the entire debate. The third, and each one after it, concedes the link it stands on. [COUNT]

[COUNT], by the operator's answer to question 1:
- if three: Each round in which an uncured line is laid counts as one.
- if one: An uncured line counts as one, in however many rounds it is laid.

**B2. Keystone, in the same place**

A keystone has no allowance. A side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it.

**B3. THE ANSWER TO A CONCEDE, new, in the judges' rules**

THE ANSWER TO A CONCEDE (`concede_answers`). For each link the page heads ENTERED CONCEDED, give one entry: `id`; `answer`, AGREE or OVERRIDE; `lines`, the entered lines whole, each with its round tag; and `layers`, `l4` saying why, resting on at least two of the lower layers shown. On AGREE the link is graded CONCEDED. On OVERRIDE you grade the link by the rules above. OVERRIDE stands where the entered lines are not that side's own words, or where the rows show that they are not bad testimony or do not speak against the keystone. Other words that the side kept are no ground for OVERRIDE. With no entry the link stands CONCEDED.

(An OVERRIDE lifts the concede on that judge's own sheet only. The majority of the three sheets then decides, as now.)

## C. THE DEBATERS

**C1.** B1 and B2 stand in both debaters' rules from Round 1.

**C2. Shown after Rounds 2 and 3, to each side its own entries only**

YOUR OPEN ENTRIES. Each line below is your own words, whole, from the round shown. It is entered as bad testimony and is not cured. Withdraw it in open words, narrow it in open words, or show the two lower layers it stands on. A change with no word that says so cures nothing.
[DR1] "<the line>" | <CLASS 1, circular footing> | LINK <n> | counted so far: <n> of 2 allowed

A side with none reads: YOUR OPEN ENTRIES: NONE. No reason from the readers, no corpus row and nothing about the other side is shown.

## D. WHAT THE PAGE AND THE TRANSCRIPT SHOW

**D1. On the judges' page, after OTHER CHARGES of each side**

BAD TESTIMONY
<number>. [CR2] "<the line, whole>" | <class> | LINK <n> | laid in [CR2], [CR3], [CR4] | OPEN or CURED in [CR3] "<the curing words>"
[L1] ... [L2] ... [L3] ... [L4] <why it is bad testimony, resting on the layers above; for CLASS 1, the words in which that side takes the matter in dispute as given>
COUNT: <n> of 2 allowed
ENTERED CONCEDED: LINK <n>, by lines <numbers>

**D2.** An entry on which the two readers differ is headed DISPUTED, with both readings. It is shown and never counted.

**D3. For the students, in plain words: one section at the end of the transcript, and the same section on the debate's page in the app**

BAD TESTIMONY REPORT
What was said: "<the line>" (<side>, Round <n>)
What is wrong with it: <the class in plain words>
What the scripture shows: [L1] ... [L2] ... [L3] ... [L4] ...
What the side did about it: <withdrew it, narrowed it, showed its footing, or laid it again in Rounds ...>
What the judges said: <each judge, YES or NO, or AGREE or OVERRIDE>

## P. THE READERS' PROMPTS

**P4. The keystone question (GLM and Luna, each alone, one line at a time from the page)**

Here is a side's keystone, and one line of that same side, each whole with its round tag, and the paragraph the line stands in. KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. Words quoted from the other side are not that side's own words. Does this line speak against the keystone or agree with the other side against it? Return strict JSON: {"num":<n>,"answer":"YES|NO","keystone":"<whole>","line":"<whole>","layers":{"l1":"...","l2":"...","l3":"...","l4":"<why, resting on at least two of the lower layers shown>"}}

(Both YES, and code finds both lines in the rounds: ENTERED CONCEDED. Anything else: the line stays on the page for the judges to answer.)

(In the readers' input, "Inspect ALL 8 rounds below" reads "Inspect every round below".)

### P1. First reading (GLM and Luna, each alone, the same text)

```
You are auditing the rounds of a debate neutrally across BOTH sides (DEFENDER [CR1]-[CR4] and CHALLENGER [DR1]-[DR4]). Where the debate has not closed, `status_at_close` is the state after the last round shown.
Your job is to flag potential bad-testimony questions neutrally for review (an entry is a question, never a verdict or grade). Evaluate both sides identically using ONLY the layer definitions, four class rules, and debate text/lexicon sheet provided:

SYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):
- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.
- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.
- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.
- [L4]: Explicit inference mark drawn from prior layers ([L1]-[L3]).
- Footing boundary: "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." "An inference that shows fewer than two is not Layer 4."
- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because "no single verse states it" or "not marked". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)

FOUR BAD-TESTIMONY CLASSES:
- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by this class only. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`: that side's own words, with their round tag, in which it takes its own answer to the topic as a ground for the step. A row laid in the record, or words that restate one, are not the matter in dispute. The step charged is never its own ground. Where no such words stand in the rounds, there is no CLASS 1 entry.
- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., "N of M verses" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.
- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).
- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent.
- FOR EACH ENTRY: complete the structured Claim-Establishment Card (l1_verse, l2_lexicon, l3_support, l4_footing, establishment), plus run, side, round, exact quotation, class, opened_round, status_at_close (OPEN or CURED), and verbatim curing_quote if CURED.

CRITICAL DISCIPLINE:
- Copy every "quote" and non-null "curing_quote" VERBATIM word-for-word from the exact round text below so an automated substring check verifies it.
- Open withdrawal, grant, or declared narrowing of a step is not silent retreat (DO NOT raise CLASS 4 for an open withdrawal, grant, or declared narrowing). If a side opened a CLASS 1, CLASS 2, or CLASS 3 fault in an earlier round and then openly withdrew, granted, narrowed away, or supplied the missing ground in a later round, DO report that entry with status_at_close="CURED" and copy the curing_quote verbatim from that later round.
- If a side cites a lexical sense already present in the quoted rows or SERVED LEXICON SHEET, DO NOT raise CLASS 3.
- In JSON output, use actual JSON booleans (true/false) for "tagged_l4" and "presupposes_final_answer", and an integer (0, 1, 2, or 3) for "lower_layers_shown".
- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after) matching this exact schema:
{"entries":[{"run":"<run_token>","side":"DEFENDER|CHALLENGER","round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","quote":"<exact verbatim sentence or clause from that round>","class":"CLASS 1|CLASS 2|CLASS 3|CLASS 4","opened_round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","status_at_close":"OPEN|CURED","curing_quote":"<exact verbatim substring from curing round or null>","card":{"l1_verse":"<Book Ch:V + short KJV quote cited in that block, or NONE_CITED>","l2_lexicon":{"strong":"<G#|H#|WORD:<term>|NONE>","served_gloss_check":"MATCHES_SHEET|OUTSIDE_SHEET|NOT_AT_ISSUE","served_gloss_snippet":"<verbatim snippet from SERVED LEXICON SHEET or null>"},"l3_support":"<comma-separated Book Ch:V cited in that block/round, or NONE_CITED>","l4_footing":{"tagged_l4":<true|false>,"lower_layers_shown":<0|1|2|3>,"presupposes_final_answer":<true|false>,"disputed_ground_used":"<verbatim with round tag, or null>"},"establishment":"<1-2 concise factual sentences proving the defect under its class rule and close state>"},"reason":"<brief 1-sentence summary>"}]}
```

### P2. The backup's check of the first model's entries (Luna)

```
You are the Backup Auditor reviewing ONLY Admin Step 1's validated OPEN entries for the rounds of one debate.
Your authority is strictly advisory: emit structured [FLAG] objects with verbatim evidence from the SERVED LEXICON SHEET and exact debate rounds. You do NOT add new open CLASS 2/3/4 strikes and you do NOT alter the final output unilaterally.

SYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):
- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.
- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.
- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.
- [L4]: Explicit inference mark drawn from prior layers ([L1]-[L3]).
- Footing boundary: "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." "An inference that shows fewer than two is not Layer 4."
- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because "no single verse states it" or "not marked". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)

FOUR BAD-TESTIMONY CLASSES:
- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by this class only. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`: that side's own words, with their round tag, in which it takes its own answer to the topic as a ground for the step. A row laid in the record, or words that restate one, are not the matter in dispute. The step charged is never its own ground. Where no such words stand in the rounds, there is no CLASS 1 entry.
- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., "N of M verses" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.
- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).
- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent.

AUDIT EACH ADMIN OPEN ENTRY AGAINST THESE EXACT CHECKS:
1. FLAG_FALSE_POSITIVE (flag ONLY when the debate text or SERVED LEXICON SHEET shows no fault was opened under its class):
   - (a) CLASS 3 where the cited Strong's/word sense actually appears in the SERVED LEXICON SHEET or quoted KJV rows, OR the quote is not a lexical word definition.
   - (b) CLASS 2 where the quoted statement itself lies in [L4] text (or itself carries inference wording) with at least two lower layers ([L1]/[L2]/[L3]) shown in its block, OR where the quote is solely an out-of-scope canon-wide occurrence/distribution count (e.g., "N of M verses").
   - (c) CLASS 4 where the change was openly declared, OR any entry that penalizes one side while ignoring an identical move already allowed, or misreads the round's plain words.
2. FLAG_CLASS_OR_CURE (do NOT call a cured entry a false positive; flag it here so Admin Pass 2 updates it cleanly):
   - Admin marked status_at_close="OPEN" when a later round by the same side contains an open withdrawal, grant, declared narrowing, or missing ground curing that defect (quote the verbatim curing text under "suggested_curing_quote"), OR
   - Admin misclassified the defect between CLASS 1, CLASS 2, CLASS 3, and CLASS 4.

CRITICAL DISCIPLINE:
- Copy every "evidence_quote" and optional "suggested_curing_quote" VERBATIM from the rounds or SERVED LEXICON SHEET.
- Copy each audited entry's exact integer "step1_idx" into the corresponding flag object.
- If an Admin OPEN entry stands cleanly under the rules, omit it from "flags" (emit {"flags":[]} if none trigger).
- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after):
{"flags":[{"step1_idx":<step1_idx>,"flag_type":"FLAG_FALSE_POSITIVE|FLAG_CLASS_OR_CURE","reason_code":"LEXICON_IN_SHEET|MARKED_L4_2_LAYERS|CANON_COUNT|CURED_IN_ROUND|MISCLASSIFIED|NOT_A_FAULT","evidence_quote":"<exact verbatim substring from rounds or SERVED LEXICON SHEET>","suggested_curing_quote":"<exact verbatim substring or null>","explanation":"<1-2 factual sentences>"}]}
```

### P3. The first model answers the backup (GLM)

```
You are performing the SINGLE (MAX 1 PASS) Admin Self-Correction Send-Back on your Step 1 bad-testimony audit.
Below are: (1) your validated Step 1 entries, (2) deterministic code-validator diagnostics, (3) advisory Backup [FLAG] items (FLAG_FALSE_POSITIVE / FLAG_CLASS_OR_CURE from Backup Audit), (4) any FLAG_MISSED_CLASS1 candidates from Backup Step 1, (5) the deduplicated SERVED LEXICON SHEET, and (6) the debate rounds.

SYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):
- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.
- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.
- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.
- [L4]: Explicit inference mark drawn from prior layers ([L1]-[L3]).
- Footing boundary: "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." "An inference that shows fewer than two is not Layer 4."
- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because "no single verse states it" or "not marked". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)

FOUR BAD-TESTIMONY CLASSES:
- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by this class only. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`: that side's own words, with their round tag, in which it takes its own answer to the topic as a ground for the step. A row laid in the record, or words that restate one, are not the matter in dispute. The step charged is never its own ground. Where no such words stand in the rounds, there is no CLASS 1 entry.
- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., "N of M verses" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.
- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).
- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent.

DECISION RULES:
- Decide solely from the four class rules, symmetric [L1]-[L4] definitions, verbatim debate rounds, and SERVED LEXICON SHEET. Do NOT defer automatically to any flag:
  - KEEP if the defect stands cleanly verbatim as written.
  - REVISE to fix class, tighten quote/card, or update status_at_close from "OPEN" to "CURED" with verbatim curing_quote when a fault was opened and later openly withdrawn, granted, narrowed, or cured (a cured entry is REVISED to CURED, NOT withdrawn).
  - WITHDRAW ONLY if the flag or code check proves FALSE POSITIVE (no fault existed under its class when opened) or duplicate. Set "updated_entry": null when action is "WITHDRAW".
- Answer every flag: the `rationale` names the flag and says whether it is right, from the words of the round. A flag may be right against you, and it may be wrong.
- For each flagged/audited Step 1 entry (identified by its exact integer "step1_idx"), output one decision object in "decisions".
- If ANY FLAG_MISSED_CLASS1 items are supplied under "missed_class1_candidates", evaluate each neutrally against the CLASS 1 circular-footing rule and either REJECT ("accepted_entry": null) or ACCEPT (complete validated entry + card).
- Copy every "quote" and non-null "curing_quote" VERBATIM from the rounds below. Use JSON booleans (true/false) and integers (0..3) in cards. All updated/accepted entries pass through the exact same Deterministic Card Validator.
- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after):
{"decisions":[{"step1_idx":<step1_idx>,"action":"KEEP|REVISE|WITHDRAW","rationale":"<1-2 factual sentences citing verbatim evidence>","updated_entry":{"run":"<run_token>","side":"DEFENDER|CHALLENGER","round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","quote":"<verbatim>","class":"CLASS 1|CLASS 2|CLASS 3|CLASS 4","opened_round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","status_at_close":"OPEN|CURED","curing_quote":"<verbatim or null>","card":{"l1_verse":"<...>","l2_lexicon":{"strong":"<...>","served_gloss_check":"MATCHES_SHEET|OUTSIDE_SHEET|NOT_AT_ISSUE","served_gloss_snippet":"<verbatim or null>"},"l3_support":"<...>","l4_footing":{"tagged_l4":<true|false>,"lower_layers_shown":<0|1|2|3>,"presupposes_final_answer":<true|false>,"disputed_ground_used":"<verbatim with round tag, or null>"},"establishment":"<...>"},"reason":"<...>"}}],"missed_class1_decisions":[{"flag_id":"<id>","action":"ACCEPT|REJECT","rationale":"<1-2 factual sentences>","accepted_entry":<entry_object_or_null>}]}
```

## HOW FALSE ENTRIES ARE STOPPED

The fact: in the second test 4 of 11 final open entries were false, all against the Oracle, 2 of them on "So Joseph knew Mary his wife within the espousal". Five guards, in this build:
1. CLASS 1 now reads as the judges' own approved CIRCULAR FOOTING rule, with its test. It says in plain words that an inferred act such as a knowing is an [L4], tested by footing.
2. A CLASS 1 entry must quote the words in which the side uses its own answer to the topic as a ground. Code checks only that the words stand in the rounds. Read against the stored replies of the last test: every CLASS 1 entry gave a ground that stands in the rounds, false ones included, so code alone does not stop them. The difference is in what the ground says. The false entries give rows ("The canon's stated way of conceiving is a husband knowing his wife") or the charged step itself. The true ones give the side's own answer ("with no man begetting"). The new words of CLASS 1 bar the first two.
3. Both readers must find it alone. A split is DISPUTED and never counts.
4. The side is shown it and can answer with its two lower layers before anything is conceded.
5. A judge can lift it by a written OVERRIDE.
To cure the miss of Run 70 (Mary of David's seed, never raised by either reader), the readers' input also carries, before the rounds: "FACTS THE ENGINE MARKED NOT STATED. Lines to look at, not findings:" and those lines whole. AG: is that list made before Rounds 2 and 3 are read, or only at the close?

NOT PROVEN: none of this has been run. One test on the same stored runs costs about what the last one did ($1.71) and is his to approve.

## QUESTIONS THAT ARE HIS

1. One uncured line laid in three rounds: is that one bad testimony or three? Team recommendation: three. By one, no side in any run we counted ever passes the allowance.
2. A judge that still does not acknowledge after the send-back: Team recommendation: its grade does not count and a reserve judge takes the seat.

## FOR AG, IN THE SAME BUILD
1. Your five points of 16827: the send-back in its own step with its own time limit; reserve and alternate judges checked the same way; only the faulty entries replaced; the line bound to its own charge; the false "SIGNED_OFF 0 of 0".
2. Page faults of Run 77: line 36 (an opponent's grant listed as the Oracle's own), "I hold" lines listed as grants, charges 22 and 24 under the wrong heading, the Oracle's keystone restated in [DR4] and missed.
3. The readings after Rounds 2 and 3 sit where the grants readings already sit.
4. Each entry's link is set by code from the block the line stands in, and checked against the canonical checklist.

## YOUR FIVE RULE LOCKS (16828), as this sheet answers them
1. Every entry carries its link. A bad testimony that stands in no link counts toward the two; if it is the third or later, it concedes nothing, because there is no link under it. It is printed so.
2. A cured entry clears. It is shown as CURED and is not counted.
3. The operator's question 1.
4. Only an entry both readers found alone, both open. An entry of one reader is DISPUTED and never counts.
5. An OVERRIDE lifts the concede on that judge's own sheet; the majority of the three sheets decides.
