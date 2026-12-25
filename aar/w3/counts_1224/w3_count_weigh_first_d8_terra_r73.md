# W3 count, alone: WEIGH FIRST draft 8, Terra 6.1 on Run 73 (antigravity-sync 14ef8f7a7; summary file NOT opened; W4's count NOT read)

Reply 1 (PANEL_JUDGING): links 12, answer checks 5 (Defender 0, Challenger 5), collisions 0, `meanings` entries 0; finish stop; output tokens 7949 of limit 64000, reasoning 2856; cost $0.147.
  link statuses: STANDS; answer check grades: MEETS 5
  its own `error` field: "Incomplete ledger: the remaining answer checks and all collision rulings have not been assessed. The entries above must not be treated as a complete verdict."
Reply 2 (PANEL_CURING_STEP2_RETRY): links 0, answer checks 11 (Defender 6, Challenger 5), collisions 0, `meanings` entries 0; finish stop; output tokens 5168 of limit 64000, reasoning 1938; cost $0.039.
  link statuses: none; answer check grades: MEETS 11
  its own `error` field: "This is not a complete corrected ledger. The links, remaining answer checks, and collision rulings have not been re-emitted or fully assessed; no derived verdict should be calculated from it."
Total cost of the two calls: $0.186.

## Marks (draft 8 section 8)
- (vi) the sheet is complete: NOT MET, before and after the send-back. Neither reply holds one collision or one `meanings` entry. On draft 7 the two other judges returned 12 collisions and 51 answer checks on this same run (my draft 7 count); here the first reply holds 5 answer checks and the second 11.
- (i) to (v): CANNOT BE READ. No ruling, no footing, no `against`, no `unlinked`, no MISSES exists in either reply. Draft 8's words are NOT TESTED by this judge.
- (iii): the Challenger's answer check at Acts 2:30 is graded MEETS in both replies on Genesis 46:7 ("his daughters ... and all his seed"); with no meaning ruled, the mark is not exercised.
- By side, before and after: rulings against 0 and 0, breaks 0 and 0, MISSES 0 and 0, UNFOOTED 0 and 0. All 12 links STANDS in reply 1.
- TERRA 6.1 FAILS, on completeness only. By the set order the test stops.

## Findings, each with its solution
F1. Terra 6.1 stops by its own choice, far below the output limit, and says the sheet is incomplete. It did the same on draft 7 (one collision of twelve, 5,735 output tokens). So the cause is not draft 8's words. The cause is NOT KNOWN; the request is about 389,000 bytes.
  Solution, NOT TESTED: the stop rule of section 8 is read for what it was set to catch. A judge that returns no ruling has not failed the words. The team may agree to go on to Sol 6.1 on Run 73 under the same card, and say plainly that this changes a rule set before the replies were seen.
F2. Terra 6.1 is a seated judge. A judge that cannot return a whole sheet under weigh first would, live, cast no usable vote. NOT CHECKED: what the live engine does with a sheet whose collisions list is empty and which carries an `error` field (does it count the 12 STANDS as a vote?). W4 reads code; this is the first thing to read before the switch goes on.
  Solution, NOT TESTED: "weigh first, then grade" as two calls for any judge whose first sheet comes back without collisions: call one returns only the `meanings` rulings for the collisions; call two is the present grading call with those rulings printed in the request. No vote is changed by code; the judge writes both.
F3. The send-back reply dropped all 12 links it had given. NOT CHECKED: what the send-back asked (the request text is not in the push, only its hash).
