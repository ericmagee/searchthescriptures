# Test of the kept lines taken together

Waits for the grade of W4 and the release by W1, inside what is left of the $3.50; beyond that it needs the operator's yes. Nothing has been paid. Nothing here is live.

- **Words:** `inputs/words.txt`, Draft 3 of Wall 18764, compared by md5.
- **Readers:** two Terra 6.1, each in a conversation of its own after the signed posture. `--sort` sends each fact named through the live sort of facts.
- **What code reports:** each statement found in its round or not, in the last round or not, a row in the row's own words or not; the same `person` and `of` in both replies. It writes no mark.
- **Not in this test:** the two row checks of a fact (GLM 5.3 and Luna 6), and whether another line has `grants` YES in the live question (Wall 18760 A 1).

## Words of W2 marked YES by W1 (Wall 18764 C 4)
1. `person` and `of`: "the name alone, or NONE".
2. The headings ITS ROUNDS (WHOLE), ROWS LAID IN THE DEBATE BY EITHER SIDE, WHOLE, FROM THE KING JAMES TEXT, ITS KEYSTONE.
3. "Then the four layers of your answer. `l1`, one verse, whole; `l2`, the Hebrew or Greek of that verse; `l3`, supporting verses, whole; `l4`, your answer."; the sentence on `links` and that of Chapter 2 are the live ones.
4. The second ask: "MISSING FROM YOUR ANSWER: ... Answer again, whole, in the same form." (the form of draft 9)

## The form of a case
`{"id","topic","side":"DEFENDER|CHALLENGER","rounds":"first|second|third" or {"CR1":"...",...},"keystone":{"round","text"}}`
`rounds` names one of the three stored debates or, for a made case, holds the rounds themselves. The keystone is the line of Round 1 that declares it, whole. No key and no note goes into this file.

`inputs/cases.json` holds the six cases of Wall 18761 C: a, b third debate (plain Defender, the Oracle); c, d first debate (plain Defender, the Oracle); f second debate (the Oracle); g made by W2: John 14:28 beside John 10:30. Case e and the second test are left out (Wall 18762 C, 18764 C 4). What is expected of each stands on the Wall, not here.

## Steps
1. `--refs` prints the verses and words that the words file lacks.
2. `--walk --sort --print <file>` builds every request free and prints the price.
3. `--live --expected-sha <engine commit> --cap <usd>`. Each raw reply is saved before it is read.

## Second form, in the engine (Wall 18780 D)
`run_kept_lines_in_engine.ts` calls the engine's own step after Round 4 on the same six cases and case h, three trials: the kept lines
with the sentence of 18780 B 1 and `affirmed`, the live sort with the rows that the readers named laid under each fact, and
the live keystone question with the lines that the build adds. The words are taken from the engine, not from words.txt.
Case g is set in the form of a declared chain, since the engine finds a keystone nowhere else; its two rows stand there as
links 1 and 2. Case h (Wall 18789 C) is the plain Challenger of the second debate, which affirms the needed fact in its last round.
For h alone the one fact that the live facts check found for that side, sorted LINE by both, is laid with its stored rows
(Wall 18796 C); a and c get none, since they test whether the readers find it. An entry of h stands on that laid fact.
`--walk` answers the kept lines with the stored replies of the first test; there the live question is made to grant the kept
lines, so a walk shows the path and no finding. Live: `--live --expected-sha <sha> --cap <usd>`; replies in raw_in_engine/.
