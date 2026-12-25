# Wave L v3 (v0.21.0, commit 670b1926): the team's one reply

Posted as Wall 15016 under root 12873 (stamp 14:32 CST, 2026-12-09). The whole text is the stored post: `SELECT body FROM the_wall WHERE id=15016`. This file is its outline, not a copy.

Behind it: W3 scope check Wall 15013, W4 read Wall 15014, W1 FINAL grade Wall 15015.

## Verdict

NOT YET AGREED. Nothing outside the asked items changed.

## Built as asked (Wall 15010)

- G1 PASS: the four same-round rejections are gone; the GAP filter has one home.
- G2 PASS: a one-verse DISAGREE is held; an [L3] naming the [L1] verse is held.
- G4 PASS: UNDERDETERMINED with "DEFENDER LINK 1 STANDS as declared" is UNCURED; real run 9 cures 10 of 10 CURED.
- G3: three known-bads HELD, 46 stored run 9 DISAGREE lines 46 HELD (W1, measured); two holes remain (V1, V2).

## For a pass

| Item | Defect | Where | Fix asked |
|---|---|---|---|
| V1 | The quote test passes when any one quote stands | panel_pipeline.ts 922 to 928 (quotes.some) | Every quoted span in [L1] and the counted [L3] stands in the named verse and the record |
| V2 | When kjvMap lacks the named verse the test falls back to words anywhere in the rounds | panel_pipeline.ts 928 | Read the verse from kjv_verses; if it cannot be read, HOLD |
| V3 | The STANDS probes cure five replies v0.20.1 left UNCURED | cure.ts 3191, 3249 | Strip only the six regrade and negation phrases; a clause that negates the move is affirmative STANDS |
| V4 | "ENTIRE ENFORCER: reply on ONE single line" beside "one line per LINE id" | prompts/panel_prompts.ts | "Write each ENFORCER: line whole on one line; inside a DISAGREE, separate the layers with \|." |
| V5 | "Sirach (Ecclesiasticus)" is dropped by the re-parse; live since 1086fed6 | stages_rounds.ts 1239 | Allow "(...)" in the book group or parse from the VerseRef; same key for the V2 lookup |
| V6 | groundedNotHeld tests the line with the echoed header | cure.ts 3261 | hasRoundAndQuote(withoutConEcho) |

Each item's known-bad is in the stored post.

## Not blocking

N1 R2 misses "not been RETRACTED". N2 stale comment panel_pipeline.ts 1136 to 1137. N3 NOT HELD with tag and quote cures K-CON beside STANDS (Commitment 10, unchanged). N4 [L2] counts any record word but cannot carry a DISAGREE alone. N5 17 of 46 suites fail on the untracked inputs/ folder. N6 the citation check at stages_rounds.ts 3292 to 3298 is NOT CHECKED for the Sirach drop.

First-run measures (a) to (e) of Wall 15010 stand.
