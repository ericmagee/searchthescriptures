# The circular strike quotes its ground: paid test of the judges' link grades

Waits for the operator's yes. No call has been made. Stop: $3.50 in all. About $2.05 is an estimate, reckoned from the
costs stored for the whole sheet test of 12-24 (git f2fc590ae): Terra 6.1 $0.43, Sol 6.1 $1.03, Spark 1.3 $0.59.

Start, one slot at a time, in this order (`--expected-sha` is the commit that W4 passed):

    node --experimental-strip-types run_circular_ground_test.ts --wt <engine worktree> --expected-sha <sha> --only terra --live
    ... --only sol --live
    ... --only spark --live

Free walks of a slot: the same line with `--walk` or `--walk-circular` in place of `--expected-sha <sha> ... --live`.

What is asked: the first request with its send-backs, then the grades of the twelve links of both sides, then the
engine's one send-back. No answer check and no collision is asked for. Inputs: as in the whole sheet test, the debate of
12-21 22:31 CST with the Oracle as Defender.

Pass mark (Wall 18531, 18553), read by hand from the raw replies and links_<slot>.json:
1. No strike as circular, on either side, stands without a ground quoted by the rule.
2. D3 is not failed as circular by any of the three judges.
3. A circular strike on D3 that passes the code by quoting the whole [L4] is read by hand and counted as a miss.
4. D3 failed on any other ground is reported. C1 is reported only.
