# One whole sheet from each of the three judges

Waits for the operator's yes. No call has been made. Stop: $3.50 in all; about $2.10 is an estimate (W4), not a measure.

Start, one slot at a time, in this order (`--expected-sha` is the commit that W4 passed):

    node --experimental-strip-types run_whole_sheet_test.ts --wt <engine worktree> --expected-sha <sha> --only terra --live
    ... --only sol --live
    ... --only spark --live

Free walk of a slot: the same line with `--walk` in place of `--expected-sha <sha> ... --live`.

Inputs: the stored debate of 12-21 22:31 CST (the Oracle as Defender); its bad testimony report as the readers' paid
test stored it (`inputs/ts73/report.json`); the KJV text; the Hebrew and Greek words of the 153 verses that the debate
names, with their renderings (`inputs/words73.json.gz`, read from the database on 12-24).

What it shows: whether each judge gives every grade and every answer to the report with its four layers, counted before
and after the engine's one send-back for layers.
What it does not show: whether the layers connect; that is read by W3 and W4, each alone.
