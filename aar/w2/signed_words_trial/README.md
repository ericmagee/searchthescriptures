# TRIAL OF THE JUDGES' NEW SIGNED WORDS

Order: Walls 19335 and 19477 B (W1). Pass mark: Wall 19348 part D (W4). How stage 1 is written: Walls 19480, 19481, 19482.
It rests on the operator's yes of 20:36 CST 12-25: a paid trial, cap $10.00; nothing goes live on it.

THE FIRST PAID CALL WAITS FOR THE FOUR CONDITIONS OF WALL 19493 D (W1). Only the Paid_Test_Runner starts the script with `--live`.

Engine under trial: branch `signed-words-w2`, commit `8e5078e91af8a84cb946afa69e960268f863ca22`, once W4 has passed it. A live start on any other commit is refused.

## What it does
1. `--stage sign`: Terra 6.1, Spark 1.3 and Sol 6.1 each sign the new agreement once. That reply stands in all their later requests. The agreement of Sol 6.2 has not changed; its acceptance of the debate stands.
2. `--stage 1`: W4's seventeen made cases. O-1 to O-12 on all four models, R-1 to R-5 on the three judges. Each case stands in the engine's own page, in the place of the transcript.
3. `--stage 2`: the debate of 12-24 22:20 CST, whole. `--stage 3`: the debate of 12-25 13:29 CST, whole. The engine's own steps run, from the first page to the send-backs for form. Not called: the approvers of an OVERRIDE and the readers' audit. An OVERRIDE of an entered concede reads NOT CHECKED for that cause.
4. One step is the trial's own, by W1's order: open grades of Sol 6.2 without their parts are sent back once. The page is the engine's own for the judges, with Sol 6.2's reply form `{"items":[...]}` in it. In stage 1 a reply of Sol 6.2 without layers gets the engine's own return for layers, alone, where no grade is sent back.

## The runner
Node 24 (`NODE_USE_ENV_PROXY=1` where the proxy needs it). Keys from the environment: `OPENAI_API_KEY`; `META_API_KEY` or `META_API`. No key is printed or written.

    git worktree add --detach <engine> 8e5078e91af8a84cb946afa69e960268f863ca22
    node --experimental-strip-types run_signed_words_trial.ts --wt <engine> --expected-sha 8e5078e91af8a84cb946afa69e960268f863ca22 --live --stage sign --who terra

Then the same line with `--stage 1`, `2`, `3` and `--who terra|spark|sol|sol62`, one process at a time, in this order (Wall 19493 B):
1. Sign: `terra`, `spark`, `sol`.
2. Stage 1: `terra`, `spark`, `sol`, `sol62`. PAUSE at $1.75.
3. Stage 2: `terra`, `sol62`. PAUSE at $4.50, or before stage 2 where stage 1 has passed that figure. Then `spark`, `sol`. PAUSE at its end.
4. Stage 3: `terra`, `sol62`, `spark`, `sol`, each only where the script finds room under $10.00. What does not fit reads NOT RUN.
5. A model that does not pass a stage is not asked in the next one (Wall 19491 C 1).

At a pause W3 and W4 count what is in, and W1 releases the rest or not. After a release the same line is started again with `--stop <dollars>`, the figure W1 names: what is in is read from its file and not paid again. Without a figure from W1 the script stays at its stop. `--stop` cannot pass the cap.
A miss of stage 1 is read once more in a new conversation: `--stage 1 --only O-3,R-2 --rep 2`.
Do not open `inputs/cases`, and no key or marked file.

## What is kept
`raw/`: one file for each call, written before the reply is read: request, reply, tokens, dollars, time to the first byte, longest silence. `raw/report_*.json`: the grades, in the order of the cases. Commit both after each stage.
1. A call is tried once and is never paid twice: a start that finds its file reads it.
2. A lost call ends the process and stays booked at its largest cost. The next start names it LOST and goes on with the other cases of stage 1. It is asked again only on W1's word: move its file to `raw/lost/`, where its money stays booked.
3. A call that the provider refuses with an error status before any reply (401, 429, 5xx) ends the process too, is booked at nothing and reads `CALL REFUSED` with its status. Behind a time-out (408, 504, 524) the model may have worked: that call stays booked as a lost one. A refused call is asked again as in 2.
4. `CALL LOST`, `CALL REFUSED` and `MONEY STOP` go on the Wall before the next start.

## Money
The cap of $10.00 is reckoned before every call at the full price of the request and the largest reply (64,000 tokens). The stops of $1.75 (stage 1) and $4.50 (stage 2) are pauses, reckoned with what the provider has cached and a long reply (8,000 tokens in stage 1, 32,000 after it).

## The walk
`--walk` costs nothing. `WALK.md` holds each first request beside the live words and beside the stored request, and every call with its cost; `walk/first_*.txt.gz` the first requests whole. `--walk --money` costs nothing either: the made replies go the way of paid ones, so that the stops, a lifted stop and a second start can be read. To make the walk again: `--walk` and `--walk --off` with every `--stage` and `--who`, `sign` first, then `python3 make_walk_report.py`.

## Inputs
`inputs/1224_2220.json.gz`, `inputs/1225_1329.json.gz`: the two debates from debate_checkpoints. `inputs/words.json.gz`: original_words, lexicon_words, kjv_renderings for the verses named. `inputs/cases`: W4's four UNMARKED files. King James text: `../whole_sheet_test/inputs/kjv_verses.json.gz`.
