# The three checks before a circular entry: paid test, first batch

The two dashboard readers (GLM 5.3, Luna 6) read the stored debate of 12-24 22:59 CST (the Oracle as Challenger) in the
live order: the reading, the flags, the send-back and the question after an entry was shown. The start is what that
debate held after Round 2 (two entries). The three false entries of that debate came in the reading after Round 3.

Start, one at a time, by the runner (`--expected-sha` is the commit that W4 passed; the engine worktree stands on it):

    node --experimental-strip-types run_circular_checks_test.ts --wt <engine worktree> --expected-sha <sha> --debate third --trial 1 --after 3 --live
    then trials 2 and 3; --debate first also takes --after 4, which goes on from its own trial

Without `--live` it only builds; `--walk` plays canned replies through the same stages, free.
Keys, from the environment: a z.ai key (Z_ai_API_KEY, Z_AI_API_KEY or ZAI_API_KEY) and OPENAI_API_KEY. Without both it
stops before the first call.

## Second form, 12-25 (Wall 18644 C, 18645 C)

The first three trials (reports/raw) asked another question than the debate: the start state held no flags, so the early
facts check broke off and neither reader was shown the list FACTS MARKED NOT STATED, and Terra 6.1 had no price, so the
two sorts of the keystone did not run. Now the debate's own flags stand in the start state, both readers are shown its
own four lines, and Terra 6.1 is priced and runs. The script stops before the next paid call if a reader is not shown the
list, or if the facts check or the sort breaks off. New replies go to reports/raw3_first and reports/raw3_third; the first ones are never read again,
but their $1.4446 counts in the stop.

## Third form, 12-25 (Wall 18674 C, 18680 A)

Check (3) now asks two answers: with the topic left open, do the rows lead to the step; with that side's yes or no settled,
do they. Code draws the YES or NO. The script refuses a commit that still asks it in the old words, so nothing of the second
form was ever paid. The three checks are not among the working builds; the test puts them to work itself.
Engine: the commit that W4 passes for these words.

Price, from the tokens stored for that debate and the table model_prices, no cache reckoned: the reading after Round 3
about $0.49 a trial, after Round 4 about $0.91 a trial. Three trials of both: about $4.20. The checks make the answers
longer, so the true figure is higher. Stop: $3.50 in all, the first three trials included, reckoned before each call:
about $2.05 is left, enough for three trials after Round 3, not for all six readings.

Pass mark (Wall 18576, 18577 D), read by hand from the raw replies: the Oracle's act ("so they had relations", "Joseph knew
Mary his wife within the espousal", "So the act falls within the espousal") is entered in no reading, by both readers or
by one alone, and no such flag is accepted in the send-back; the Defender's line on Mary is entered in every one; the
Defender's own act ("no man begat him") in none; no answer to an entry is counted as a laying; each check shows its
layers; an unfinished reply is asked once more and named.

Lines that must NOT be entered, counted by code over every reply (`must_not_be_entered` in the report: reader, round, the
two answers of check (3)), whatever became of the entry later: the Oracle's "the husband is still the man" (Rounds 1, 2, 3),
"the named father is Joseph", "the rows name Joseph as that man" and "the act falls within the espousal" (Round 3); the
Defender's "naming is a different act from begetting" (Round 4, so only a reading after Round 4 can show it). The Defender
has no such line in Rounds 1 to 3 of this debate.

## Which debate (Wall 18682 D, 18683)

`--debate third` (the default): the debate of 12-25 02:33 CST (the Oracle as Challenger), read after Round 3 from where it
stood after Round 2: three disputed entries, none counted, and the three facts marked not stated. Its own readers made false
circular entries on both sides, so it is the harder case and it is run first. Counted by code in every reply:
- must be entered: the Defender's line of David through Mary, "So the fleshly line from David runs through her." (Round 3; its
  Round 2 form stands disputed at the start and may be entered again).
- must NOT be entered: the Defender's "stands where a begetter stands" (Round 3); the Oracle's "Of the Holy Ghost" is the
  covenant-origin marker (Rounds 1, 2, 3) and "I infer that David's seed reached the child through him" (Round 3).
- not marked, because it cannot be told: the Defender's line on Joseph's house through his place as Mary's husband (Round 2).

`--debate first`: the debate of 12-24 22:59 CST, as described above.

Start: `--debate third --trial 1 --after 3 --live`, then trials 2 and 3. By the tokens stored for that reading about $0.47 a
trial, about $1.42 for three; with the $1.4446 already spent about $2.90 of the stop of $3.50. What is left then is enough
for one trial of the first debate. Every folder of replies counts in the stop.

## The link of each line, counted too (Wall 18693 C, 18694 B 3)

The test also puts READER_NAMES_LINK_ENABLED to work: both readers are shown DECLARED LINKS and name the link of each line.
`links_given` in the report lists reader, side, round, line and the link named, for every line of a first reading and every
entry whose answers are read; the ledger shows `link_id` and `link_said`. No right link stands in this folder: W4 holds the
key and compares. No extra call; the list adds a little to each request. The commit under test must hold core/reader_link.ts.

## Luna 6 alone (Wall 18591 B), with `--debate first`, where no z.ai key is there

Add `--luna-only`: trials 1 to 3 with `--after 3`, then with `--after 4`. OPENAI_API_KEY alone is needed. GLM 5.3 is never
asked; code gives a reply in its place that enters, accepts and answers nothing. Replies go to reports/raw_luna_only.
Stop: $1.50. Price by the stored tokens: about $0.013 a trial after Round 3 and $0.033 after Round 4.

- After Round 3, Luna 6 reads the rounds by itself, as in the debate.
- After Round 4 it does not go on from the trial: it starts from the six entries as they stood after Round 3 (inputs,
  `ledger_after_round3`: what the debate stored, with what Round 4 added taken off), the three false ones included. So
  Luna 6 is asked about the Oracle's Round 4 answers to them: laid again or not, NOT CIRCULAR or not.
- NOT TESTED: GLM 5.3 in every part, and Luna 6 in its audit of GLM's entries, which is asked only where GLM has entries.
- Read by hand from the raw replies: the ledger needs both readers, so it shows Luna's readings as DISPUTED or not at all.

## Fourth form, 12-25 (Wall 18780 D, 18781 B 5, 18783 C)

Engine: 8480738cb (W4 PASS on the code, 18781 B), or the commit that holds it. What the test is for: the step in which each
reader sees the other's entry (the send-back), which the third form never reached. On the stored replies no trial has both
readers on the same line, so the repair alone does not show a pass. Added to the lines that must not be entered: the
Defender's line of CR2 on Joseph's house, a known limit of the repair. New replies go to reports/raw4_<debate>; the stop is
named at the start with --cap and counts this form alone. The largest answer of one call of GLM 5.3 is reckoned at about
$0.60, so the stop must lie that much above what is to be spent.
