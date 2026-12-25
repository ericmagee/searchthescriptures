# A simple verdict method : W3 draft for W1 and W4 (team review before it goes to the operator)
Task (operator 18:15 CST 12-19): "develop a totally new process to determine the winner or loser or underdetermined ... (non-complex)". Run read: ODV1-mxuxlqhe-7nrf749r, judgments 1539 sol, 1540 spark, 1541 glm54 read whole (notes: judgments_w3.md in this folder).

## What is wrong now (from the three judgments)
1. Each judge answers the same question five times: STANDING with a conceded count, COLLISION grades, KEYSTONE, WHICH HOLDS, LINK TALLY. The five can disagree, and here they do.
2. The conceded count does not count broken links. glm54: keystone BROKEN and four defender links broken, conceded count 0, "SELF-SUPPORTED".
3. The challenger count is mostly a cap on narrowings, not a failure on the text. sol: "These are cap counts, not findings that their blocks lack layers." All 16 challenger answers MEET at every seat, and the standing reads COLLAPSED (3).
4. The verdict word is then assembled from both kinds of number, so the result line agrees with neither the score nor the prose.

## The method: one ledger, one count, one rule
STEP 1. ONE LEDGER. The judge fills one table and nothing else decides: every declared link of each side, one line per link, with one of three marks.
- STANDS: not pressed, or pressed and answered.
- OPEN: pressed, and neither side's shown meaning settles it.
- STRUCK: one of three things, each written out. (a) BROKEN ON THE TEXT: the pressed verse, the other side's answer quoted, and why the answer does not fit, with the layers shown. (b) CONCEDED or withdrawn in the side's own words. (c) UNFOOTED: an [L4] that shows fewer than two lower layers.
Nothing else is a strike. No cap, no form count, no second tally.

STEP 2. EACH CHAIN. A side's chain FAILS if its keystone (its conclusion link) is STRUCK, or if two or more of its links are STRUCK. Otherwise it STANDS. OPEN links do not fail a chain.

STEP 3. THE VERDICT, the same table for every seat, computed by the engine from the ledger and never written by the judge:
- Defender chain STANDS: DEFENDER WINS (the defender wins by default).
- Defender chain FAILS and challenger chain STANDS: CHALLENGER WINS.
- Both chains FAIL: UNDERDETERMINED.

STEP 4. THE PANEL. Two of three seats with the same word decide. No two agree: UNDERDETERMINED.

STEP 5. WHAT IS SHOWN. For each seat the result page shows the numbers that decided: "Defender: 2 of 6 struck, keystone stands. Challenger: 0 of 6 struck." The reader sees the verdict follow from the line above it.

Kept from the operator's rulings: the defender wins by default if its chain survives; only a textual break counts; two strikes is a loss; a broken keystone fails the chain; a send-back or override changes a ledger line only with correct layers, and the verdict then re-derives itself.
Dropped: STANDING words (SELF-SUPPORTED, COLLAPSED), the separate conceded count, the narrowing cap as a strike, WHICH HOLDS, LINK TALLY, and the judge-written RESULT as separate deciders.

## The same three judgments under this method (the judges' own collision grades, unchanged)
| seat | defender struck | challenger struck | verdict |
| sol | 0 of 6 (8 points open) | 0 | DEFENDER WINS |
| spark | 2 (D3 on Jeremiah 22:30, D5 on Luke 1:35) | 0 | CHALLENGER WINS |
| glm54 | 4, keystone included | 1 (C6, unfooted and broken) | CHALLENGER WINS |
Panel: CHALLENGER PREVAILS 2-1. This is what two of the three judges wrote in prose ("the challenger's reading holds the text"); the stored UNDERDETERMINED comes only from the cap counts.
Said plainly: the method makes the verdict match the judges' reading. It does not make the judges' reading right. Whether the breaks on Jeremiah 22:30, Luke 1:35 and Matthew 1:23 are misreadings against the served sights is the separate question of why the Oracle lost, and it is not graded here.

## One choice the method leaves to the operator
Whether a narrowing counts as a strike. Draft position: a dropped limb whose kept link still carries the side's position is not a strike; a narrowing that gives up the position is a concession and is a strike under (b). A side that narrows nearly every link (the challenger narrowed five of six here) is then judged on what it kept.

## For W4 and W1 to check before this goes anywhere
- W4: the enforcer rows behind the send-backs that moved sol P6 and spark D4 vs C1, D5 vs C2 from BROKEN to UNDERDETERMINED (both samples); whether the engine can derive the verdict from collision lines alone.
- W1: the three table rows against the stored judgments; whether "two or more struck" matches the operator's two-strikes wording as you hold it.
- NOT READ by W3: the eight rounds; enforcer rows; the engine's current scoring code.
