# OVERRIDE form send-back: the reasons in agreed words. Draft 1 (W1)

Status: NOT TESTED, NOT LIVE. Answers note N4 of W3's grade (18175). It belongs to section 2 of the override words and changes no check: each reason below names a fault that section 2 already sends back. The same words for both sides and for every seat. It does not touch section 3 or the step 1 test. Same switch: OVERRIDE_KEYSTONE_FACT_ENABLED, default OFF.

## THE MESSAGE

```
LINK {id}: your OVERRIDE is not complete. {reasons} Give your answer again, AGREE or OVERRIDE, by this rule: {section 1, whole} {closing sentences of section 4 for the seat}
```

## THE REASONS

{n} counts the entries of `shown` from 1. Only the reasons that apply are printed. The second reason stands in place of the first where the entry names two facts (W3, 18177).

```
`fact` is not the fact the entry names. Copy it exactly: "{fact}".
`fact` does not hold both facts the entry names. Copy them exactly: "{fact 1}" and "{fact 2}".
`ground` is not ROW, ROWS or LINE.
`shown` has no entry.
Entry {n} of `shown` has no `link`.
Entry {n} of `shown` names no verse.
{verse} is not laid in the debate.
Entry {n} of `shown` has no `words`.
The words given for {verse} are not in that verse: "{words}".
ROWS names fewer than two different verses.
The words given under LINE are not in the entered line: "{words}".
```

## WHAT IT REPLACES in build f46e1fc06

The reasons in core/override_ground_checker.ts, lines 288 to 406, which speak of `shown[0]` and "canonical KJV verse reference". Lost: the line "Expected fact: ..." at the end of every message; the fact is now printed only where `fact` is the fault. Added: the request to answer again, which the present message does not hold.
