# Revision 43 manual upkeep, draft 2 (W1)

Base: engine manual v521. Each old text occurs once in its base part.

- 04.0: v514 5d9ea069 24,172 -> 6f0f34b1 24,769
- 05.0: v515 9e032b0c 28,548 -> a6a2db87 29,235
- 09.1: v516 2cc7883d 60,739 -> a4a46398 61,751
- 09.3: v517 72426758 48,601 -> 55cc5bbd 49,402
- 12.0: v423 0603b464 40,898 -> 6044e8b1 41,956
- 17.1: v424 c9ea7236 22,188 -> 8f793196 22,853

## Pair 1: part 09.1, bug45270_1

OLD:

each item goes back to its judge as `S<n>` with the flagged line;

NEW:

each item goes back to its judge as `S<n>` with the flagged line; a seat is sent at most 60 items in one send-back (`MAX`, LIB 2923), taken in this rule order: first E-ASSUME, E-PREM, E-KSC, E-B7, E-RES and E-VOID; then E-IMP, E-MNP, E-PAB, E-R398, E-UNG, E-COL, E-HOLD and E-LAY outside the trial; then E-ANS and every rule not named here; then E-LAY in the trial; last E-REVCLOSE, E-L2G, E-GRT and the items marked `rvc`, `l2g` or `grt3`; items of one rank keep their order, and are numbered `S1` to `S60` in that order (Send Back Build and its Alt and R2 Alt copies, LIB 2929; Revision 43, bug45270_1); each item past the 60th is not sent and is listed in `not_sent` as "over the 60-item transport limit" (LIB 2941);

## Pair 2: part 09.1, bug45270_3

OLD:

with deduplicated `sids`; `pkgRFL` skips

NEW:

with deduplicated `sids`; when the keystone stands it also syncs a card whose subject is the keystone link's own name alone (`D6` or `LINK D6`, with or without a parenthesized suffix), and it rewrites an `APPLIED:` tail that reads `KEYSTONE D<n> STANDS` or `KEYSTONE D<n> BROKEN`, with or without "the", as it rewrites a bare `STANDS` or `BROKEN` (Revision 43, bug45270_3, LIB 1477); `pkgRFL` skips

## Pair 3: part 04.0, bug45270_2

OLD:

`prompt_cache_key` and `prompt_cache_retention` stripped). In the four sub-workflows'

NEW:

`prompt_cache_key` and `prompt_cache_retention` stripped). In the main workflow, on OpenRouter, the wrapper `__orc` of `Alternate Build` and `R2 Alternate Build` (Shared Library LIB 3260, which the child reads at run time), `Build Synthesis`, `Build Independent Verdict` and `Build Diagnostic Prompt` puts an `ephemeral` marker on each string system message for `meta/`, `google/` and `qwen/` models and marks no user message; `Early Alternate Build` marks the longest string user message, and no system message, for `meta/`, `google/`, `qwen/` and `openai/` models (Revision 43, bug45270_2, which added `meta/` to both). Live and UNEXERCISED until a run. In the four sub-workflows'

## Pair 4: part 12.0, bug45270_4

OLD:

- [L2] TAG CHECK, VERSE SCOPE (pkgL2S rev 2; Citation Scan only): a word tag is bound to the verses of its own block. A line that opens with a bold MEANS or ANSWER (`**MEANS`, `**ANSWER`, any case, also after `>`, `-` or `_`; bold "Answer to [CR2] press" and bold "ANSWER CHECK" are such lines) starts a new block, so a tag under it binds to that block's verses and not to the whole LINK section, and a tag above it loses the verses below it. A MEANS or ANSWER line without bold, a bold MEANS in the middle of a line, and a markdown heading (`## ANSWER ...`, `# MEANS ...`) start no block. A tag under a bold ANSWER line takes that whole block, with no narrowing to its paragraph. Only the Citation Scan entry of the library takes this reader (its own blockAt and its link-head test, LIB 3573 and 3574, counted from 0); the library stubs and the Build, Extract and L2 Count Plan entries use the other copies of blockAt (LIB 19 and LIB 124), which keep the wider scope. Limits: see section 17.

NEW:

- [L2] TAG CHECK, VERSE SCOPE (pkgL2S rev 2; Revision 43, bug45270_4): a word tag is bound to the verses of its own block. In the Citation Scan entry of the library (its own blockAt, LIB 3573, counted from 0), a line that opens with a bold MEANS or ANSWER (`**MEANS`, `**ANSWER`, any case, also after `>`, `-` or `_`; bold "Answer to [CR2] press" and bold "ANSWER CHECK" are such lines) starts a new block, so a tag under it binds to that block's verses and not to the whole LINK section, and a tag above it loses the verses below it; a MEANS or ANSWER line that is neither bold nor a markdown heading, and a bold MEANS in the middle of a line, start no block; a markdown heading (one to four `#` and a space) starts a block in LIB 3573 and in LIB 124 alike. A tag takes its whole block, with no narrowing to its paragraph, only when the block's head passes the link-head test (LIB 3574 in the Citation Scan's copy and LIB 126 in the LIB 124 copy, the same line in both): a `LINK <n>` or numbered head, or MEANS or ANSWER in capitals followed by a colon or `--`, after `**` or after one to four `#` (`**ANSWER:`, `** ANSWER:`, `**MEANS:`, `### ANSWER:`, `### MEANS:`, `## ANSWER --`). Under any other head the tag is narrowed to its paragraph; bold "Answer to [CR2] press", bold "ANSWER CHECK", `## Answer to D2 question`, `### Answer:` and `### MEANS` without a colon are such heads. The library stubs and the Build, Extract and L2 Count Plan entries use the other copies of blockAt (LIB 19 and LIB 124), where a bold MEANS or ANSWER line starts no block and the scope stays wider; under LIB 124 a tag under `### ANSWER:` takes that whole block. Limits: see section 17.

## Pair 5: part 12.0, bug45270_4

OLD:

The [L2] check line lists only tags that are not counted, so the record

NEW:

The [L2] check line lists only tags that are not counted, every one of them (Build Save Body, the `[AUDIT v28: [L2] CHECK` line; Revision 43, bug45270_4), so the record

## Pair 6: part 12.0, bug45270_6

OLD:

short book names; a line opening [L2] is a gloss and skipped).

NEW:

short book names; a line opening [L2] is a gloss and skipped, and so is each line under it that opens with `-`, `*`, `•` or a number followed by text, or with two or more spaces, up to a blank line, a line opening [L1], [L3] or [L4], or a line of neither form; `isL2Line`, in each of the Citation Scan's pairing passes, Revision 43, bug45270_6).

## Pair 7: part 09.3, bug45270_5

OLD:

and an uncured item is counted in drv_uncured with "[AUDIT v65: ASSUMPTION UNCURED (pkgACX, ASK 531)".

NEW:

and an uncured item is counted in drv_uncured with "[AUDIT v65: ASSUMPTION UNCURED (pkgACX, ASK 531)". Send Back Record and its Alt and R2 Alt copies write an E-ASSUME item's cure reason with "CURE (ASSUMPTION ENFORCED, pkgACX):" (LIB 2788; Revision 43, bug45270_5).

## Pair 8: part 09.3, bug45270_5

OLD:

a CHANGE TO of the CONCEDED LINKS line that keeps the premise UNEXHIBITED on other cited verses without the contradicted verse, or a KEEP as before. Live and UNEXERCISED until a run.

NEW:

a CHANGE TO of the CONCEDED LINKS line that keeps the premise UNEXHIBITED on other cited verses without the contradicted verse, or a KEEP as before. Live and UNEXERCISED until a run. When the contradiction stands on more than one verse, the E-B7 send-back (Send Back Build and its Alt and R2 Alt copies, LIB 2946) and the gate's B7 item (LIB 2508) ask for a CHANGE TO of every ANSWER CHECK line on those verses, one line per verse, and say that leaving any verse at MEETS leaves the self-contradiction uncured; a gate CHANGE that leaves it standing is refused with "the gate change did not clear the self-contradiction on the corrected text", naming the verses "still at MEETS on:" (Gate Record, the Late Gate Builds and their Alt and R2 Alt copies, LIB 1831; Revision 43, bug45270_5). Live and UNEXERCISED until a run.

## Pair 9: part 05.0, wall14265_4a_4d

OLD:

Its text today, word for word (Revision 42, Package 5, Wall 14197 items 4a to 4f, live Wall 14230):

NEW:

Its text today, word for word (Revision 42, Package 5, Wall 14197 items 4a to 4f, live Wall 14230; Revision 43 added the fifth paragraph, Wall 14265 items 4a to 4d, live Wall 14295):

## Pair 10: part 05.0, wall14265_4a_4d

OLD:

name both whenever granting a sense of either." Revision 42 took out

NEW:

name both whenever granting a sense of either." "SOURCE, CONNECTIVE, BAR, AND GUARD DISCIPLINE. Answer a clause naming a source ("of", ek) as a source from served rows before any title reading is laid. Read a connective ("for", "therefore") first with the clauses it follows in its own verse; lay any reach to an earlier verse as [L4] with two lower layers shown. Answer a bar pressed on a link with rows naming that bar and rows of the same book answering it, not a neighboring grant. Where a served guard fixes a word's sense, do not quote a sense the guard rules out without setting the row that establishes the guard's sense in the same sentence." Revision 42 took out

## Pair 11: part 17.1, bug45270_4

OLD:

the other copies of the block reader keep the wider scope (section 12); no run has carried it.

NEW:

the other copies of the block reader keep the wider scope (section 12); no run has carried it.
  - Revision 43, bug45270_4 (the link-head test, LIB 126 and LIB 3574, now case-sensitive MEANS or ANSWER followed by a colon or `--`): a bold head that does not pass it, such as "**Answer to D<n> on ...:**", now narrows the tags under it to their paragraph. Over all 928 stored runs, 317 of the 2,578 lines that the earlier test took as a bold MEANS or ANSWER head no longer pass it, in 80 runs, the last run 44365, every one of the form "**Answer to D<n> on ...:**"; a replay of run 44365 changes 0 of its 288 tags. Tags whose bound verses change: run 44708, 0 of 236; run 45270, 59 of 323; runs 45081 and 45137, 0 (Wall 14292). Live and UNEXERCISED until a run.
