# Run 59 record against AG WALL-16025 Item 1 (W3, UNVERIFIED until W4 TRUE)

Deliverable (W1, on the operator's "WALL-16025 pass to team"): (a) does every DR2 press line begin "LINK n:" naming a declared defender link; (b) does the challenger answer item k as LINK k; (c) which collisions remain under AG's rule, and is any press dropped.

Run ODV1-mxv9fxfo-1fwjmb2u, debate_results.id 2394df10-91bc-4503-b288-a311594326a1. drv_removed NULL; seated sol, chatgpt, grok; no judgment stored.
Method: stored round text split by SQL (regexp_split_to_table WITH ORDINALITY); line numbers are stored lines. Columns: engine_r1 = DR1, engine_r2 = DR2, engine_r3 = CR3, challenger_r3 = DR3, challenger_r4 = DR4, claude_r1 = CR1. Rounds read at the structural lines only (headings, numbered lines, LINK lines), NOT whole. Code NOT READ (W4).

## (a) DR2 presses on the defender: 6 of 6 begin "LINK n:", all declared
Declared defender links, CR1 lines 144 to 148: D1 to D5 (D5 last).
DR2 "## UNSUPPORTED-L4 PREMISES" (line 177):
- 179 "1. LINK 1:"  -> D1
- 195 "2. LINK 2:"  -> D2
- 211 "3. LINK 3:"  -> D3
- 227 "4. LINK 4:"  -> D4
- 243 "5. LINK 4:"  -> D4 (second press on the same link)
- 259 "6. LINK 5:"  -> D5
"LINK none" occurs 0 times in DR2. Misses: 0.
CR3 answers them by link, 6 status lines: LINK 1 (line 1), LINK 2 (34), LINK 3 (66), "LINK 4 [premise 4]" (88), "LINK 4 [premise 5]" (159), LINK 5 (188).
NOTE: item number and link number differ from item 5 on (item 5 = LINK 4, item 6 = LINK 5). A reader that takes the item number as the link would put item 5 on D5 and item 6 on an undeclared D6. The explicit "LINK n:" must win on this side.

## (b) CR3 presses on the challenger: no explicit link; item k = LINK k holds only against DR3 and DR4
CR3 "CHALLENGER'S UNSUPPORTED-L4 PREMISES" (line 230): six numbered items (lines 231, 242, 253, 263, 274, 284). Each is a quoted challenger sentence. None carries "LINK n:" (0 of 6).
DR3 answers them as LINK 1 to LINK 6 (lines 1, 31, 59, 81, 107, 133), in item order: 6 of 6.
But the challenger carries THREE numberings, and "k" means a different thing in each:

| CR3 item | sentence (short) | sits in DR1 at | DR1 heading | DR1 DECLARED COUNTER-CHAIN no. k | DR3 LINK k | DR4 "C k" |
|---|---|---|---|---|---|---|
| 1 | anointing texts cannot move the conception's stated origin | line 165 | C8 | 1 Divine conception | conception-and-anointing | C1 origin is the Holy Ghost |
| 2 | prebirth conjugal knowledge contrary to the not-knowing | line 29 | C2 | 2 No prebirth conjugal union | same | C2 |
| 3 | Luke qualifies "the son of Joseph" with "as was supposed" | line 59 | C4 | 3 Legal and social fatherhood | same | C3 |
| 4 | Davidic flesh through his mother | line 89 | C5 | 4 Davidic flesh without Joseph's paternity | same (NARROWED) | C4 NARROWED |
| 5 | father-house reckoning explains recognized genealogy | line 103 | C5 | 5 Virginal fulfillment | father-house | C5 father-house |
| 6 | "come upon"/"overshadow" range of usage | line 121 | C6 | none (chain has 5) | overshadow | C6 |

Counts for the fallback "premise k becomes C<k>":
- against DR3 status lines and DR4 headings (C1 to C6): 6 matches, 0 misses.
- against DR1 section headings (C1 to C10): 3 matches (items 2, 5, 6), 3 misses (item 1 is C8, item 3 is C4, item 4 is C5).
- against the DR1 DECLARED COUNTER-CHAIN (5 numbered links, lines 199 to 207): item 6 has no link (undeclared); item 5 lands on "Virginal fulfillment", the wrong claim; items 2, 3, 4 match by subject; item 1 matches only loosely (my reading, not a string match).

So the fallback is sound only if the challenger link list and its claim text are both taken from the round 3 and round 4 numbering. WALL-16025 says the link must exist "in challenger_links (DR3/DR1)" and that real claims are to be read "from DR1/DR4". If the list or the claim comes from DR1, item 5 is attached to the wrong claim and item 6 is dropped. For W4: which source parseDeclaredChain uses for the challenger.

## (c) Under AG's rule
- Defender side: 6 collisions remain (D1, D2, D3, D4, D4, D5). None dropped. Whether the two D4 presses stay two collisions or are merged by link is not stated in WALL-16025.
- Challenger side: 6 collisions if challenger links are C1 to C6 of DR3/DR4; none dropped. If the list is the DR1 chain of 5: 5 remain, item 6 (Luke 1:35 "come upon"/"overshadow") is dropped as unlinked, and item 5 is misattributed.
- Total 12 at most, against the 86 of the failed run. This agrees with AG's "<= 12".
- Keystone: D5 is pressed once (DR2 item 6). The challenger names no keystone in DR1, DR3 or DR4 by the lines read.

NOT CHECKED: the pressed verses under each item (count per item), the engine's buildPressedWitnessLedger output for this run, and whether DR3's "LINK 4: NARROWED TO" changes what C4's claim text should be.
