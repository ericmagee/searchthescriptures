# The break rule in the signed words (Draft 2): paid test on three stored debates

`--debate second` (the default): 12-25 00:04 CST, the Oracle as Defender. `--debate first`: 12-24 22:20 CST, and
`--debate third`: 12-25 02:33 CST, the Oracle as Challenger, a plain Defender. Terra 6.1 (its sheet in parts) and Spark 1.3
(whole; it did not judge the third debate, so there Terra 6.1 stands alone) stand where they stood in that debate: their stored thread up to the request for the sheet, checked message by message. Then the sheet is asked for,
with the one send-back for faults of form. `--text new` is Draft 2, `--text live` the words of today.

The second half of a trial, `--judge panel`: the Central Enforcer (Sol 6.2; it reads the debate and never a judge's sheet),
then the Reconsideration of both judges, each in its own thread, from the sheets that the first half has saved. It stops
before Final Oversight.

Start, one at a time, by the runner (`--expected-sha` is the commit that W4 passed; the engine worktree stands on it):

    node --experimental-strip-types run_break_rule_test.ts --wt <engine worktree> --expected-sha <sha> --judge terra --text new --trial 1 --live

then the same with `--judge spark`, then with `--judge panel`; then trials 2 and 3. Without `--live` nothing is paid; `--walk`
plays the stored replies through the same stages (for the panel: `--states <folder of the two walks>`). Keys, from the
environment: OPENAI_API_KEY in every start (Terra 6.1 also reads the ground of an OVERRIDE), META_API_KEY or META_API for
Spark 1.3 and the panel.

Price, from the tokens stored for that debate and the table model_prices, the send-back counted in:

| | first trial | each further trial | three trials |
|---|---|---|---|
| Terra 6.1 | $0.36 | $0.22 | $0.80 |
| Spark 1.3 | $0.44 | $0.27 | $0.97 |

Second half, for each trial: Central Enforcer $0.45, its one send-back on a concede $0.08, Reconsideration $0.05 (Terra 6.1)
and $0.09 (Spark 1.3): $0.67, three trials $2.00. The readings of the ground of an OVERRIDE are a guess of at most $0.30 in all.

The same reckoning for each debate, both halves:

| | one trial | three trials |
|---|---|---|
| second | $1.47 | $3.76 |
| first | $1.60 | $4.12 |
| third (Terra 6.1 alone) | $1.08 | $2.97 |
| all three | $4.15 | $10.85 |

One trial of each of the three debates stays below the stop. The readings of the ground of an OVERRIDE come on top.

For the second debate alone: together about $3.80, at most about $4.10. With nothing served from the cache it would be about $6.30, and the stop comes
first. Stop: $5.50 in all (`--cap`, never above), reckoned before each call with the largest answer it may give.

## The two made collisions (`--made`)

`--debate first --judge terra|spark --made` asks the judge the two made collisions of W3, M1 and M2
(`inputs/made_cases_w3_UNMARKED.md`), one call for each. They stand apart from the debates: the judge has its own page, the
agreement and its own signed acceptance, then the collision under the head of the shared checklist, W3's words, and the rules of the
sheet as the engine sends them. The engine puts in the served sheet of the Hebrew and Greek for the verse. No word of ours
stands in the request. A reply is saved as it came; nothing is sent back for form.

    node --experimental-strip-types run_break_rule_test.ts --wt <engine worktree> --expected-sha <sha> --debate first --judge terra --text new --made --trial 1 --live

then the same with `--judge spark`. Price, a guess from about 41,000 tokens in and 2,000 to 4,000 out for each call: Terra 6.1
$0.08, Spark 1.3 $0.11, together about $0.20 for one trial; with nothing from the cache about $0.25. It counts under the same stop.

What it does not test: Sol 6.1 and Final Oversight. Two judges sit and not three, so a break or a MISSES of the enforcer
that neither of these two gave is not pushed, as in the engine, where the third might have carried it. The request also
holds the other builds that went live after that debate; the report names every line that differs from the debate's own
request (of the enforcer's request the debate stored the first 24,000 characters).

Read by hand from reports/raw/report_*.json: `first_sheet` is the sheet as first given, `sheet_after_send_back` the one
that would count. For each collision: is one of the four grades ruled with the row shown, and does an open one name a link
that rests on a meaning shown at that verse. Cases to watch: P1, P2 and P3 (Wall 18641 C 3). For the panel: `second_half` holds the enforcer's table and,
for each judge, its own grade, ACCEPT or HOLD, the new grade, the reason and the layers.
