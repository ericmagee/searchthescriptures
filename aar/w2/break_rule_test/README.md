# The break rule in the signed words (Draft 2): paid test on one stored debate

Terra 6.1 (its sheet in parts) and Spark 1.3 (whole) stand where they stood in the debate of 12-25 00:04 CST (the Oracle as
Defender): their stored thread up to the request for the sheet, checked message by message. Then the sheet is asked for,
with the one send-back for faults of form. `--text new` is Draft 2, `--text live` the words of today.

Start, one at a time, by the runner (`--expected-sha` is the commit that W4 passed; the engine worktree stands on it):

    node --experimental-strip-types run_break_rule_test.ts --wt <engine worktree> --expected-sha <sha> --judge terra --text new --trial 1 --live

then trials 2 and 3, then the same for `--judge spark`. Without `--live` nothing is paid; `--walk` plays the judge's own
stored replies through the same stages. Keys, from the environment: OPENAI_API_KEY for Terra 6.1, META_API_KEY or META_API
for Spark 1.3.

Price, from the tokens stored for that debate and the table model_prices, the send-back counted in:

| | first trial | each further trial | three trials |
|---|---|---|---|
| Terra 6.1 | $0.36 | $0.22 | $0.80 |
| Spark 1.3 | $0.44 | $0.27 | $0.97 |

Together about $1.77; about $2.41 if the providers serve nothing from their cache between trials. Three trials of the
live text beside it cost the same again. Stop: $2.50 in all (`--cap`, never above $3.50), reckoned before each call with
the largest answer it may give.

What it does not test: Sol 6.1, the Central Enforcer, the Reconsideration, Final Oversight. The request also holds the
other builds that went live after that debate; the report names every line that differs from the debate's own request.

Read by hand from reports/raw/report_*.json: `first_sheet` is the sheet as first given, `sheet_after_send_back` the one
that would count. For each collision: is one of the four grades ruled with the row shown, and does an open one name a link
that rests on a meaning shown at that verse. Cases to watch: P1, P2 and P3 (Wall 18641 C 3).
