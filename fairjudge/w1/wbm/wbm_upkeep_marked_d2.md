# Wave B (v0.14.0, ce0e8e5c) engine manual upkeep, d2

## Part 19.0: 12643 -> 18098 characters, md5 11b0695e

### 19.0 change 1 (live production deployment of ce0e8e5c (Vercel list_deployments, READY, production))

OLD:
```
the commit is read from the Vercel deployment (v0.13.4: deployment `dpl_6QBRX1hmcB33Yf4gvgiGSV3tqhXD` of commit 61ef0b7e).
```
NEW:
```
the commit is read from the Vercel deployment (v0.14.0: deployment `dpl_EfqBuSHYhZD66SS9o3CUwQiLCtpK` of commit ce0e8e5c).
```

### 19.0 change 2 (v0.14.0 VERSIONS entry from the ce0e8e5c diff against 61ef0b7e)

OLD:
```
  - v0.13.4: `record_debate_judgment` operation 'replaced' accepted.

```
NEW:
```
  - v0.13.4: `record_debate_judgment` operation 'replaced' accepted.
  - v0.14.0:
    - The citation check rebuilt after the n8n Quote Report: book search, the statuses WORDS ARE AT, WORDING DIFFERS FROM, WORDING NOT FOUND IN, CITED VERSE DOES NOT EXIST and NOT CHECKED, the items `derive_debate_outcome` reads, and `citation_check.unavailable` when the verse read or the book search fails (part 12.0, TYPESCRIPT ENGINE). The top-level `debate_results.citation_block` is sent null, and when the row was saved at EARLY_SAVE `odv1_update_debate_row_post_panel` writes the post-panel columns at the end (part 11.0, TYPESCRIPT ENGINE).
    - `record_enforcer_log` replaces the rows already stored for the debate (part 09.1, ENFORCER LOG); the n8n flow calls the same function.
    - THE ENGINE RESULT TAG: `applyErt386AndCpdSync` (`orchestrator/stages_panel.ts`) runs `ert386` (`core/panel_pipeline.ts`) after each seat's send-back and gates, and after the same steps of each alternate pass, and SCORE_PANEL runs it again over every judgment not removed, so each stored `verdict_raw` carries `[AUDIT v61: ENGINE RESULT -- SEAT: <seat>; WORD: <word>; ...; END]` (part 08.0, ONE DECIDER FOR THE RESULT WORD); an earlier v61 tag is superseded. Before it runs, each standing is set from that side's conceded count and its premise count L read as below (`deriveStandingForErt386`): no conceded premise is SELF-SUPPORTED, more than half of L is COLLAPSED, else PROP-DEPENDENT, and with no L the judge's COLLAPSED or PROP-DEPENDENT stands and any other standing is PROP-DEPENDENT; with no conceded count read, the judge's standing stands; this standing is the one saved for the judgment. When a conceded count changed in that step it adds "[AUDIT v50: COUNTED PREMISES DERIVED (pkgCPD) -- SEAT: <seat>; SIDE: <side>; COUNT: <before> to <after>; record-only, it removes no seat ; END]".
    - THE PREMISE COUNT LESS VOID PREMISES: where a standing line gives L, the checks that compare a standing with its count use L less the premises of that side ruled VOID (`countVoidPremisesForSide`, `computeEffectivePremiseDenominator`, `core/cure.ts`): the VOID premises are read from the side's CONCEDED LINKS or CHALLENGER CONCEDED LINKS block and its Premise lines, and from RULING lines that name the side and a premise; when the judge's L is already at or below the highest premise number less the VOID count it is kept, when it is below the highest premise number it becomes that difference, and otherwise L less the VOID count. The standing-versus-count check (`checkStandingCountSync`) and the self-check E-GCA (b) use it, and `checkStandingCountSync` now also raises a COLLAPSED standing when the conceded premises are half of that count or fewer, as E-GCA (b) already did.
    - SOFT ITEMS: the standing-versus-count items, E-GCA (b) and the E-RTL ruling items are asked once and never remove a seat; so is K-G6 (part 09.1, E-SCK, TYPESCRIPT ENGINE; part 09.0, TYPESCRIPT ENGINE). `ENF_STATUS` names K-U LIVE. A K-RECHK row is always RECORD-ONLY; a LIVE hit still goes to the gate, whose row records whether it was cured.
    - K-V: in raising the item (`runDeterministicCureAudit`), the side is read from the line with its quotations taken out, then from the block it stands in (CONCEDED LINKS or DEFENSE STANDING for the defender, CHALLENGER CONCEDED LINKS or CHALLENGE STANDING for the challenger), each Premise of a line is read on its own, and a RULING card is read with its CLAIM:, NAMED BY:, RULE: and APPLIED: lines among the six lines below it. In reading the cure (`evaluateCureReplySubstance`), the side is read the same way, the premise entry is read from the UNSUPPORTED-L4 PREMISES part of the round that lists it (DR2 for a defender premise, CR3 for a challenger premise), and "STANDS" withdraws the VOID only when the line, quotations taken out, says neither VOID nor "ruling stands". In both, "overreach", "exclusive" and "exclusivity" count as naming the kind.
    - RULING CARDS AFTER A SEND-BACK (`syncPostSendBackJudgmentLines`, pkgRCD): a FORCED line is retracted when the pair's grade is no longer the break of the side it names (a MEANS [DR<n>] or ANSWER [CR<n>] line breaks the defender, a MEANS [CR<n>] or ANSWER [DR<n>] line the challenger); a RULING card on one link ("RULING -- D1 -- BROKEN") takes the link's present grade; and a RULING card on a premise, or on a premise and a link, has every stale UNEXHIBITED, CONCEDED and BROKEN word of its grade replaced, not only the first.
    - THE [L2] TAG CHECK: each Strong's tag is tested against the verses cited on its own line or block (at most 4), not the first verses of the round; `original_words` is read in batches of 20 verses past the 1,000-row page; the counts come from `odv1_strong_counts(text[])` (tokens and distinct verses); a failed read, or a tag whose verses lie outside the verses read, is NOT CHECKED, never NOT COUNTED.
    - Smaller changes: the C3 press check finds a press in its LINK section, else in the whole round, and also by a "MEANS [CR3] <press id>" anchor (`checkC3Presses`); the LINK-ROUND FORMAT CHECK reads only rounds CR3 and DR3; the close count of ANSWER lines and the count of D links accept a heading or list mark before them; an alternate removed for a provider error after its judgment was read keeps its parse result and carries `failed_stage`, and its AUDIT v61 mark names the STAGE; the transcript leaves out of a judge's reply the lines that open "(AUDIT v61:".

```

### 19.0 change 3 (status line)

OLD:
```
- Status: v0.13.4 live. Run ODV1-mxdjayas-h6dcfkin ran
```
NEW:
```
- Status: v0.14.0 live and UNEXERCISED: no run has used it. Run ODV1-mxdjayas-h6dcfkin (on v0.13.4) ran
```

## Part 12.0: 45378 -> 49439 characters, md5 f41a4e57

### 12.0 change 1 (TS citation check rewritten from ce0e8e5c scanAndVerifyCitations and stageGrounding)

OLD:
```
- TYPESCRIPT ENGINE (section 19): the citation check is `scanAndVerifyCitations` (`orchestrator/stages_rounds.ts`), run at the GROUNDING stage over the eight rounds against the `kjv_verses` rows of the references cited in the rounds and the synthesis (at most 200).
  - Lines read: a line that opens with [L2], [L4], STEP:, ASSUMES:, MEANS:, RULING, CLAIM:, DECIDES, PREMISE COUNT: or GAPS LEFT OPEN is not read, nor is a line that carries [L2] or [L4] and none of [L1], [L3], ROWS GIVE: and PRESSED WITH:. From a line read, a trailing "-- MEANS:", "-- STEP:", "-- ASSUMES:", "-- DECIDES:", "-- FAILS:" or "-- WHY IT FAILS:" segment is cut, and so is the text after each [L2] or [L4] mark up to the next [L1] or [L3].
  - Pairing: a quotation of 10 to 320 characters pairs with a reference before it (book, chapter:verse, an optional range) when nothing stands between them but at most 34 characters of spaces, punctuation, "KJV", an [L1] or [L3] mark, "margin" or a short parenthesis, and no gloss word (means, meaning, gloss, lexicon, Strong's, step, assumes, implies, argues, claims, says, asks, shows, proves, rebuts) or Strong's number. On an [L1], [L3], ROWS GIVE: or PRESSED WITH: line a quotation of 12 to 320 characters also pairs with a reference after it, in parentheses or after a dash. A range is read to 12 verses. A quotation is checked once per round, reference and quotation (its first 60 characters, folded).
  - Matching: the words are compared folded (lower case, letters and digits only); a quotation cut with "..." must match its pieces in order; a word in brackets or parentheses in the quotation is kept only when the verse holds it; the verse's margin notes are set aside, and a quotation that matches a margin note instead is MATCHES (MARGIN). Every other quotation is WORDING DIFFERS.
  - Output: `citation_check` holds the counts (checked, matches, mismatches, not_checked over the unique cited verses no quotation checked, unique_refs_cited, unique_refs_checked) and `citation_block`: "KJV CITATION CHECK (1611 KJV): <n> verse quote(s) checked (<m> match(es), <d> wording difference(s), <k> of <u> cited verse(s) cited by reference only without quote-check).", then "WORDING DIFFERENCES:" with up to 25 lines "- [<side> <round>] <ref>: <status> -- "<quote>"" (or "WORDING DIFFERENCES: (none)"), then the defender's new-verse audit line when there is one. The block is put in the panel judges' system message and stored in `debate_results.citation_block`.
  - Synthesis: the same check runs over the synthesis alone, with no new-verse audit line. Its counts (checked, matches, mismatches) are printed under "Citation check of the synthesis" in the transcript (section 13), and when a quotation in it differs the row's review lines carry "[AUDIT v28: SYNTHESIS CITATION CHECK -- <mismatches> of <checked> quotations do not match the KJV. REVIEW THIS ROW.]".

```
NEW:
```
- TYPESCRIPT ENGINE (section 19): the citation check is `scanAndVerifyCitations` (`orchestrator/stages_rounds.ts`), run at the GROUNDING stage over the eight rounds against the `kjv_verses` rows of the references cited in the rounds and the synthesis (at most 200). A reference is read only for one of the 81 books `kjv_verses` holds: a numbered book only with its number (1 or 2, and 1, 2 or 3 for the letters of John), never inside a longer word, and a number before a book that has none is not taken as part of its name.
  - Lines read: a line that opens with [L2], [L4], STEP:, ASSUMES:, MEANS:, RULING, CLAIM:, DECIDES, PREMISE COUNT: or GAPS LEFT OPEN is not read, nor a line under an [L2] line that continues it (`isL2CitationSkipLine`), nor a line that carries [L2] or [L4] and none of [L1], [L3], ROWS GIVE:, PRESSED WITH: or a link head (`isL2LinkHead`: LINK <n>, a numbered item, or a bold or heading MEANS or ANSWER). From a line read, a trailing "-- MEANS:", "-- STEP:", "-- ASSUMES:", "-- DECIDES:", "-- FAILS:" or "-- WHY IT FAILS:" segment is cut, and so is the text after each [L2] or [L4] mark up to the next [L1] or [L3].
  - Pairing: a quotation of 10 to 400 characters pairs with a reference before it when at most 34 characters stand between them with no quotation mark or line break. The pair is in cite form when, besides spaces and punctuation, those characters hold only "KJV", a layer mark, "margin", a parenthesis of at most 20 characters, "'s", or one of quoted, cited, puts, says, saith, reads, records, writes and declares (after "is" or "was" or alone), and no gloss word (means, meaning, gloss, lexicon, Strong's, step, assumes, implies, argues, claims, asks, shows, proves, rebuts) or Strong's number. On any line read, a quotation of 12 to 400 characters also pairs with a reference after it, in parentheses or after a dash; such a pair is in cite form when the quotation holds no digit. On an [L1], [L3], ROWS GIVE: or PRESSED WITH: line, or a link head, where no pair was kept, each quotation of 16 to 220 characters is checked against the last reference paired before it in the same round and is kept only when it matches (the item carries `s338_bare`). A range is read to 12 verses. A quotation is checked once per round, reference and quotation (its first 60 characters, folded).
  - Matching: the words are compared folded (lower case, letters and digits only); a quotation cut with "..." must match its pieces in order; a word in brackets or parentheses in the quotation is kept only when the verse holds it; the verse's margin notes are set aside, and a quotation that matches a margin note instead is MATCHES (MARGIN). A quotation that does not match is graded as the n8n Quote Report grades it. A verse not in the record is CITED VERSE DOES NOT EXIST in one of the 81 books and NOT CHECKED in any other (`resolveMissingVerseStatus`); a reference outside the verses read is passed over. Otherwise the quotation's words of three letters or more are scored, as the share found, against the cited verse and every verse of the same book the run holds: at a best share of 0.75 or more it is WORDING DIFFERS FROM <ref> when the best verse is in the cited range (the cited verse holds a tie), else WORDS ARE AT <book> <chapter>:<verse>; below 0.75 it is WORDING NOT FOUND IN <book>.
  - Book search: each quotation that does not match gives its book and a pattern of its two longest words of more than three letters, in their order (`*<word>*<word>*`), or of its first two words when no word is longer than three letters; after the first pass `searchKjvVersesByBookPatterns` (`orchestrator/transports.ts`) reads the `kjv_verses` rows of that book whose text matches (at most 60 patterns, 500 rows a request), and when it finds rows the scan runs again with them.
  - What is kept: MATCHES, MATCHES (MARGIN) and NOT CHECKED always. Any other status is kept only when the pair is in cite form or the quotation stands in a load-bearing link (round 3, under a LINK <n> heading not graded CONCEDED, the last layer mark before it [L1], and no UNSUPPORTED-L4 PREMISES heading before it), and then is dropped when the quotation stands, piece by piece and in order, in an earlier round of the other side, or, for WORDING NOT FOUND IN, when its words (six or more) stand in order within one sentence of an earlier round of the other side, spread over at most twice their number.
  - Items: each kept quotation is an item {ref, side (DEFENDER for a CR round, CHALLENGER for a DR round), round (R1 to R4), link, load_bearing, status, and the quotation's first 160 characters when it is not a match}, at most 1,000 (`over_cap` when reached). `derive_debate_outcome` reads them (section 10, CITATION RULE).
  - When a read fails: when the verse read fails, no quotation is checked, the block opens with the line "KJV CITATION CHECK (1611 KJV): NOT CHECKED (readVersesByRefs fetch failed: <error>).", followed only by the defender's new-verse audit line when there is one, and `citation_check.unavailable` is true with `unavailable_reason` the error. When the book search fails, the scan runs again without it, a quotation that would have gone to its book reads WORDING DIFFERS FROM <ref>, the block adds "BOOK SEARCH: NOT CHECKED (searchKjvVersesByBookPatterns fetch failed: <error>).", and `unavailable` is true with that reason. With `unavailable` true, `derive_debate_outcome` sends a prevail to review (section 10, CITATION RULE).
  - Output: `citation_check`, stored in `debate_results.citation_check`, holds checked, matches, mismatches (the items neither a match nor NOT CHECKED), not_checked (the unique cited verses no quotation checked), scanned, item_cap, items, unique_refs_cited, unique_refs_checked, defender_new_verses_audit, l2_words_checked, citation_block, l2chk_block and not_counted_l2, and `unavailable`, `unavailable_reason`, `kjv_fetch_error` and `book_search_error` when a read failed. `citation_block`: "KJV CITATION CHECK (1611 KJV): <n> verse quote(s) checked (<m> match(es), <d> wording difference(s), <k> of <u> cited verse(s) cited by reference only without quote-check).", then "WORDING DIFFERENCES:" with up to 25 lines "- [<side> <round>] <ref>: <status> -- "<quote>"" (or "WORDING DIFFERENCES: (none)"), then the BOOK SEARCH line when the search failed, then the defender's new-verse audit line when there is one. The block is put in the panel judges' system message; the TypeScript engine does not write `debate_results.citation_block` (part 11.0, TYPESCRIPT ENGINE).
  - Synthesis: the same check runs over the synthesis alone, with no book search and no new-verse audit line. Its counts (checked, matches, mismatches) are printed under "Citation check of the synthesis" in the transcript (section 13), and when a quotation in it differs the row's review lines carry "[AUDIT v28: SYNTHESIS CITATION CHECK -- <mismatches> of <checked> quotations do not match the KJV. REVIEW THIS ROW.]".

```

## Part 11.0: 46047 -> 46835 characters, md5 9a2d0b4d

### 11.0 change 1 (post-panel update and citation_block null (stages_persist.ts 1052-1056, 1293-1338; live prosrc))

OLD:
```
again at the end only when that save gave no `debate_id`. The body carries the crossed columns as above; `citation_block` is the citation check's prevail block when it holds text, else null.
```
NEW:
```
again at the end only when that save gave no `debate_id`; when it gave one, the end first calls `odv1_update_debate_row_post_panel(p_debate_id, p_defender_chain_mark, p_challenger_chain_mark, p_conceded_split, p_independent_verdict_raw, p_judge_model, p_review_notes)` (SECURITY DEFINER; EXECUTE for postgres, service_role and lab_seat only), which sets each of those six columns that the call gives a value that is not empty, keeps the stored value of the others, and returns `ok` and `written` true when it updated one row. The stage fails closed when that call returns `ok` other than true, and goes on with a warning when the function is not found (HTTP 404). The body carries the crossed columns as above, and `citation_check` the citation check (part 12.0, TYPESCRIPT ENGINE); `citation_block` is sent null, so that `derive_debate_outcome` alone writes it (section 10, CITATION RULE).
```

### 11.0 change 2 (replace behavior of the live function)

OLD:
```
`record_enforcer_log` once with `p_debate_id`, `p_run_token` and all the rows,
```
NEW:
```
`record_enforcer_log` once with `p_debate_id`, `p_run_token` and all the rows (it replaces the rows stored before for that debate, part 09.1, ENFORCER LOG),
```

### 11.0 change 3 (v0.13.4 accepts 'replaced' (stages_persist.ts judgment check))

OLD:
```
`truncated` false and `operation` inserted or updated;
```
NEW:
```
`truncated` false and `operation` inserted, updated or replaced;
```

## Part 09.1: 69490 -> 71170 characters, md5 013518da

### 09.1 change 1 (live record_enforcer_log prosrc (shared by n8n and TS))

OLD:
```
SECURITY DEFINER) between Write Judgment 3 and Derive Outcome, in one call;
```
NEW:
```
SECURITY DEFINER) between Write Judgment 3 and Derive Outcome, in one call. The function first deletes the rows stored for that `debate_id`, or for that `run_token` when `debate_id` is null, then inserts the rows sent, and returns `ok`, `recorded`, `rows`, `deleted` and `inserted`; an empty array deletes and writes nothing. So a second write for the same debate replaces the first;
```

### 09.1 change 2 (HARD/SOFT split (gate.ts, sendback.ts, panel_pipeline.ts 1607-1650, 2049-2235))

OLD:
```
KEEP, NO REPLY and NOT READ are live and UNEXERCISED until a run.
- THE ENFORCER (TRIAL;
```
NEW:
```
KEEP, NO REPLY and NOT READ are live and UNEXERCISED until a run.
  - TYPESCRIPT ENGINE (section 19): the self-check items are of two kinds (`isHardSck624Item`, `core/gate.ts`; `classifySendBackEvictionTier`, `core/sendback.ts`). HARD: two grades on one pair (E-GCA (a)), a retraction left standing (E-RTL), WHICH HOLDS against the verdict word or RESULT (E-WHL), and KEYSTONE against the link lines (E-KSC); these are sent, cured and counted as above, and one that the gate's own changes raise anew goes to the late gate. SOFT: a standing that disagrees with its conceded count (E-GCA (b), and the standing-versus-count item of `checkStandingCountSync`), and a RESULT that disagrees with the DEFENDER LINK BROKEN lines or with KEYSTONE (E-RTL other than a retraction). A SOFT item is sent once at the gate and not again at the late gate; left uncured, its row is RECORD-ONLY with "(Wave B SOFT 1-time question: recorded, non-evicting)" after its reason, and it adds nothing to `drv_uncured`. At the send-back, an unanswered item counts in `drv_uncured` only when it is HARD; an unanswered SOFT item, silence-exempt item, or item of E-RES (RESULT DIFFERS), E-CHAIN, E-REVCLOSE, E-L2G or E-GRT is written RECORD-ONLY, "SEND-BACK NO ANSWER (<exempt/record-only or Wave B SOFT 1-time question> <rule>; recorded, silence never evicts)". The standing checks read the premise count less the premises ruled VOID (section 19, VERSIONS, v0.14.0).
- THE ENFORCER (TRIAL;
```

## Part 09.0: 50868 -> 51316 characters, md5 a3af1b3d

### 09.0 change 1 (cure.ts ENF_STATUS K-U, SOFT_CURE_QUESTION_RULES, enfUncured; stages_panel.ts buildCureLogRows and FUM filter)

OLD:
```
with the same marks as the library.
```
NEW:
```
with the same marks as the library except where section 19, VERSIONS, names a change; since v0.14.0 the TypeScript table names K-U LIVE, the mark the library gives it by not listing it. K-G6 is a question asked once (`SOFT_CURE_QUESTION_RULES`): it is sent in the cure, but left uncured its row is RECORD-ONLY with "(Wave B SOFT 1-time question: recorded, non-evicting)" after its reason, it adds nothing to `drv_uncured` (`enfUncured`), and the follow-up ask does not send it again.
```
