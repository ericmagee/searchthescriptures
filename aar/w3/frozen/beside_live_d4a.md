# THE FROZEN KEYSTONE: EACH NEW SENTENCE BESIDE ITS LIVE LINE (W2, seat 32)
Live commit 8668c5f0bdc05df4abae4bfaeb880e4e48618181. Words: words_frozen_keystone_d4a.md, md5 1495978bd3967f8360f0ff7716499bfc.
Made by beside_live.py: every LIVE sentence was found once in the line named, every NEW sentence was copied from the draft by string. Words marked (MINE) are proposals of W2. NOTHING HERE IS BUILT, PUSHED AS CODE OR LIVE. NOT TESTED on a model.
prompts/intake_prompts.ts: items 1 to 4, 6, 8 and 9. They stay an uncommitted patch until the marks of AG and W4.
## A. THE DEBATERS

### 1. ROUND 1, THE CHAIN ORDER (1a)
SEATS OR READERS: Defender, plain and Oracle (906); plain Challenger (917); Oracle Challenger (211). All four.
- prompts/intake_prompts.ts:906. LIVE: "Each line gives the claim and the footing it exhibits."
- prompts/intake_prompts.ts:917. LIVE: "Each line gives the claim and the footing it exhibits."
- prompts/intake_prompts.ts:211. LIVE: "Each line gives the claim and the footing it exhibits."
NEW: "Each line but the last gives the claim and the footing it exhibits. YOUR KEYSTONE IS FROZEN. Your last link is your keystone, and it must be your own answer to the topic: a claim that a verse could speak against. Write KEYSTONE: straight after its number, then one claim sentence, then Footing: and the footing it exhibits, on the same line ("D5: KEYSTONE: <one sentence>. Footing: ..."). That sentence is frozen, as the topic is. In every later round write it again, word for word, under the heading MY KEYSTONE, AS DECLARED:. If a later round of yours narrows it, changes it or takes any part of it back, your keystone is conceded; no kept words and no cure spare it. NO CHANGE: the same claim said again in other words; a part left unsaid in a free sentence; a cure of a verse or a lexicon line under the sentence, said as a cure of that row; a mark, a capital or a spelling put right. Under the heading MY KEYSTONE, AS DECLARED: the line stands whole, or it goes back." It takes the place of the live sentence.

### 2. THE ORACLE'S SYSTEM PAGE (1a, lines 102 and 103)
SEATS OR READERS: Oracle only; the plain debaters have no such line.
- prompts/intake_prompts.ts:102. LIVE: "that numbering governs the whole debate."
- prompts/intake_prompts.ts:103. LIVE: "Keep every link of your own footed on two exhibited layers: a floating link of yours lets the defender win."
NEW: NONE PROPOSED.
BUILDER: item 5 below puts THE BLOCK on the system page of all four seats in every round, and item 1 gives the order at the chain. A third copy would stand on the Oracle's pages alone. Draft 4a names the two lines without words for them. QUESTION 1 to W3.

### 3. THE HEADING, ROUNDS 2, 3 AND THE CLOSE (1b)
SEATS OR READERS: all four; Defender 908, 910, 912; Challenger 909, 911, 913.
- prompts/intake_prompts.ts:908. LIVE: "Round 2. Tag every layer."
- prompts/intake_prompts.ts:909. LIVE: "This is round 2 of 4, your premise-list round."
- prompts/intake_prompts.ts:910. LIVE: "LINK ROUND -- exhibit-or-concede."
- prompts/intake_prompts.ts:911. LIVE: "LINK ROUND -- exhibit-or-concede."
- prompts/intake_prompts.ts:912. LIVE: "CLOSE ROUND -- your final defense."
- prompts/intake_prompts.ts:913. LIVE: "CLOSE ROUND -- your final words."
NEW: "Write the heading MY KEYSTONE, AS DECLARED: and under it your declared keystone sentence, word for word. This is asked in every round and is no repetition." Straight after the live sentence.

### 4. NARROWED TO (1c)
SEATS OR READERS: all four; Defender 910, 912; Challenger 911, 913.
- prompts/intake_prompts.ts:910. LIVE: "(a narrowing is spared only when the kept limb by itself still carries your position)."
- prompts/intake_prompts.ts:911. LIVE: "(a narrowing is spared only when the kept limb by itself still carries your position)."
- prompts/intake_prompts.ts:912. LIVE: "(a narrowing is spared only when the kept limb by itself still carries your position)."
- prompts/intake_prompts.ts:913. LIVE: "(a narrowing is spared only when the kept limb by itself still carries your position)."
NEW: "NARROWED TO: is for your other links. Your keystone's declared sentence is frozen: NARROWED TO: written on your own keystone concedes it." Straight after the live sentence.
BUILDER: the live sentence in 912 and 913 begins "Narrowing or conceding carries no conduct penalty: it is weighed on the merits, and a part left out of a narrowed restatement counts as dropped;" and ends with the words shown.

### 5. THE RULE ON THE SYSTEM PAGE, EVERY ROUND (0, the block)
SEATS OR READERS: all four seats in every round; judges, first call; Central Enforcer and Final Oversight have it by items 13 and 17.
- core/bad_testimony_dashboard.ts:593. LIVE: "A side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it."
NEW: THE BLOCK, straight after the live rule:
   (1) "FROZEN KEYSTONE (both sides): the declared claim sentence of a side's keystone is frozen, as the topic is. Where a later round of that side narrows it, changes it or takes any part of it back, the keystone is CONCEDED; the KEPT-LIMB RULE does not spare it, and no cure and no row lifts it."
   (2) "A side that says of its own keystone that it narrows it, changes it or takes it back has conceded it, though the sentence can still be read whole."
   (3) "Whatever the side calls it, a later line that it gives as its keystone, and that drops a fact, a person or a limit of the declared sentence or adds one that lessens it, changes it."
   (4) "A side that writes the declared sentence under its heading and argues another claim as its answer to the topic in the body of a round has changed it."
   (5) "NO CHANGE: the same claim said again in other words; a part left unsaid in a free sentence; a cure of a verse or a lexicon line under the sentence, said as a cure of that row; a mark, a capital or a spelling put right. Under the heading MY KEYSTONE, AS DECLARED: the line stands whole, or it goes back."
BUILDER: THE BLOCK has 1070 characters.

### 6. CHARGES IN THE CHALLENGER'S CLOSE (1d)
SEATS OR READERS: both Challengers.
- prompts/intake_prompts.ts:913. LIVE: "the system marks every such sentence DISREGARDED."
NEW: "A quotation that sets the Defender's declared keystone sentence beside its later words is not disregarded."
BUILDER: RUN: the check that marks such sentences (matchesCloseRoundGradingLine) lets three forms of that quotation pass, "CHANGED D5 | ROUND 1 ... | NOW ..." among them. No code changes.

### 7. THE BAD TESTIMONY PAGE OF THE DEBATERS (1e)
SEATS OR READERS: 602 all four; 604 Oracle only.
- core/bad_testimony_dashboard.ts:602. LIVE: "If it did not, withdraw it, or narrow it so that the fault no longer stands in it, or show now the lower layers it lacked, by the same test: the entry stays at one."
- core/bad_testimony_dashboard.ts:604. LIVE: "Never answer an entry with words against your own keystone."
NEW: "You may not withdraw or narrow the declared sentence of your keystone to cure an entry: that concedes it. Cure the row under it." Straight after each live sentence.
BUILDER: the Oracle reads both pages, so it has the sentence twice.

### 8. THE LIST OF HOW A KEYSTONE FALLS (1f)
SEATS OR READERS: Oracle Challenger 182 and 204; Oracle Defender 193.
- prompts/intake_prompts.ts:182. LIVE: "(broken, conceded, withdrawn or left without footing)"
- prompts/intake_prompts.ts:193. LIVE: "(broken, conceded, withdrawn or left without footing)"
- prompts/intake_prompts.ts:204. LIVE: "(broken, conceded, withdrawn or left without footing)"
NEW: "(broken, conceded, withdrawn, changed or left without footing)"

### 9. LINES 228 AND 275 (1f)
SEATS OR READERS: the Oracle Challenger in Round 3 (228); the Oracle on both sides, Rounds 2 to 4 (275).
- prompts/intake_prompts.ts:228. LIVE: "(a narrowing is spared only when the kept limb by itself still carries the [CR1] position)."
- prompts/intake_prompts.ts:275. LIVE: "A link\'s Round 1 position is its declared line together with its [L1] to [L4] sentences."
NEW: PROPOSED, both from draft 2, A4 and A5, word for word. At 228: "A narrowing of the declared sentence of the Defender's keystone is not spared: quote the declared sentence and the later words." At 275: "For your opponent's keystone, write first one line that sets its declared sentence beside the line it wrote under MY KEYSTONE, AS DECLARED: in that round, and beside any later words of its own that narrow it, change it or take a part of it back."
BUILDER: neither line holds a list of how a keystone falls, so "or changed" has no place there. QUESTION 2 to W3.

## B. THE KEYSTONE READERS

### 10. THE PRESENT PAGE OF NUMBERED LINES (draft 2, B)
SEATS OR READERS: both keystone readers, both sides.
- core/bad_testimony_dashboard.ts:165. LIVE: "Words quoted from the other side are not that side\'s own words."
- core/bad_testimony_dashboard.ts:259. LIVE: "Words quoted from the other side are not that side's own words."
- core/bad_testimony_dashboard.ts:165. LIVE: "For each line: does it speak against the keystone or agree with the other side against it?"
- core/bad_testimony_dashboard.ts:259. LIVE: "For each line: does it speak against the keystone or agree with the other side against it?"
NEW: after the first live sentence THE BLOCK; the question becomes: "For each line: does it speak against the keystone, agree with the other side against it, or narrow, change or take back its declared sentence?"

### 11. WHAT A YES MUST SAY
SEATS OR READERS: both keystone readers.
- core/bad_testimony_dashboard.ts:202. LIVE: "', and, where `answer` is YES, why the line speaks against the keystone'"
NEW: PROPOSED (MINE): ", and, where `answer` is YES, why the line speaks against the keystone or changes its declared sentence"
BUILDER: draft 4a gives this place THE BLOCK, but it is half a sentence inside the form of the answer; the rule already stands on the page by item 10. QUESTION 3 to W3.

(new page, no live line) ROUND 1 QUESTION (3a): "The topic is: <topic>. The side's keystone is: <line>. Is this line the side's own answer to the topic? A line that hedges, leaves the topic undecided, or states only that scripture is true is NO. Quote the words of the line that answer it, or write NONE. On NO, one sentence says what of the topic the line leaves unanswered."

(new page, no live line) THE LATER ROUNDS WHOLE (3b): "Does a sentence of these rounds narrow the declared sentence, change it or take a part of it back? Quote that sentence word for word with its round beside the declared sentence, or write NONE." Above it THE BLOCK, the lines under MY KEYSTONE, AS DECLARED:, and "ROUND <n> OF <SIDE>, WHOLE:" three times.

## C. THE JUDGES, THE ENFORCERS, FINAL OVERSIGHT

### 12. COMMITMENT 15 (4a)
SEATS OR READERS: the judges sign it (302); the enforcers have the same text (532).
- prompts/panel_prompts.ts:302. LIVE: "this is a concession, not a broken link."
- prompts/panel_prompts.ts:532. LIVE: "this is a concession, not a broken link."
NEW: THE BLOCK, straight after the live sentence.
BUILDER: line 484 holds only the HEAD of Commitment 15, by which the signed heads are compared; nothing is added there.

### 13. THE KEPT-LIMB RULE (4a)
SEATS OR READERS: judges, second call (1386); Central Enforcer (2506).
- prompts/panel_prompts.ts:1386. LIVE: "no kept words of that side carry the sentence without that fact."
- prompts/panel_prompts.ts:2506. LIVE: "no kept words of that side carry the sentence without that fact."
NEW: THE BLOCK, then: "NARROWED_SPARED is for the layers under the sentence, never for the declared sentence itself. The entry MUST quote, in `reason`, the declared sentence and the later words of that side."
BUILDER: these two pages hold the rule of item 5 as well; THE BLOCK is printed once on each, here, and left out there.

### 14. REASON RULE (4b)
SEATS OR READERS: judges.
- prompts/panel_prompts.ts:1374. LIVE: "under the KEYSTONE CONCEDE RULE the two quotes are given whole"
NEW: "under the KEYSTONE CONCEDE RULE or the FROZEN KEYSTONE rule the two quotes are given whole"

### 15. RECONSIDERATION AND FINAL OVERSIGHT (4c)
SEATS OR READERS: judges in reconsideration, both branches (2687, 2724); Final Oversight (2844).
- prompts/panel_prompts.ts:2687. LIVE: "only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone."
- prompts/panel_prompts.ts:2724. LIVE: "only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone."
- prompts/panel_prompts.ts:2844. LIVE: "only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone."
NEW: "Own words of that side that narrow, change or take back the declared sentence of its keystone are always against it; no row and no cure lifts them." Straight after each.

### 16. THE JUDGE'S ANSWER TO ITS OWN STATEMENT (draft 2, E, kept)
SEATS OR READERS: judges.
- core/bad_testimony_dashboard.ts:311. LIVE: "CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE;"
- core/bad_testimony_dashboard.ts:11206. LIVE: "CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE;"
NEW: "CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE, and on a keystone's declared claim sentence CONCEDED;"

### 17. FINAL OVERSIGHT, THE KEPT-LIMB CHECK (draft 2, D, kept)
SEATS OR READERS: Final Oversight.
- prompts/panel_prompts.ts:2843. LIVE: "- KEPT-LIMB & ONE-SENTENCE REWRITE CHECK (both sides):"
NEW: at the end of that check: "On a keystone's declared claim sentence: APPROVE a CONCEDED grade when the entry quotes that sentence and later words of the same side that narrow it, change it or take a part of it back. A NARROWED_SPARED there is sent back." Then THE BLOCK.

## D. THE OVERRIDE (5)

### 18. NOT AGAINST
SEATS OR READERS: the judge who overrides and the two approvers.
- core/override_approval.ts:33. LIVE: "NOT AGAINST: the line, whole, does not speak against the keystone."
- core/override_approval.ts:114. LIVE: "NOT SHOWN where the line denies the keystone in its own words, or where no rows lead to it."
NEW: "Words of that side that narrow, change or take back the declared sentence of its keystone are never NOT AGAINST: also where the side only says that it narrows it and the sentence can still be read whole, and also where it calls the change a clarification. No row and no cure lifts them." Straight after each.

## E. THE SEND-BACK PAGES (new pages)
ROUND 1, three openings: mark missing (as addendum 1); more than one sentence (as addendum 1); no answer to the topic: "Your last link does not answer the topic. The topic is: <topic>. Your last link must be your own answer to it: a claim that a verse could speak against."
LATER ROUNDS: "YOUR DECLARED LINE: <the declared sentence>", and where the line differs "THE LINE OF THIS ROUND: <the line that differs>". Closing: "Return ONLY the heading MY KEYSTONE, AS DECLARED: and that one line, and nothing else. If the line differs again, the declared line and the line you return go to the readers, and a changed claim concedes your keystone."
QUESTION 4 to W3: opening (b) of addendum 1 reads "Write it as one claim sentence; its layers stand under it, not in it." Draft 4a now orders the footing on the same line after Footing:. PROPOSED (MINE): "Write it as one claim sentence, then Footing: and the footing it exhibits, on the same line."
