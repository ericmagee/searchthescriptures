# Revision 40 engine manual upkeep, draft 2 (W1)

## Part 04.0 (base v492 90e231a1; new 71626425 21,562)

1. OLD: Every model call carries a 900 s timeout option.

   NEW: Every model call carries a timeout option: 1,500 s on the provider calls of WALL-2024 Panel Judge Call and WALL-2024 Early Alternate and on Panel Reserve openrouter, 900 s on every other call.

## Part 05.0 (base v493 ef66e973; new 714eeff1 21,845)

1. OLD: Today the code does not keep this rule: Init with Guards keeps rows while it holds fewer than 48 (`RC_CAP`), and the five limits sum to 49 (conclusions 5 and 5, sights 4 and 4, link cap 6, guard set 19, sight links 6), so when every limit fills one row is dropped.

   NEW: Today the code keeps this rule: Init with Guards keeps rows while it holds fewer than 49 (`RC_CAP`), and the five limits sum to 49 (conclusions 5 and 5, sights 4 and 4, link cap 6, guard set 19, sight links 6).

2. OLD: VERBATIM VERSE CARRY-FORWARD: a verse cited in an earlier round is copied again from the verse sheet word for word; a misquoted verse is not counted.

   NEW: VERBATIM VERSE CARRY-FORWARD: each distinct verse is quoted whole once per round, at its first substantive use in that round, copied from the verse sheet word for word; later in the same round it is cited by book, chapter and verse, or an exact operative KJV phrase is quoted word for word on an [L1], [L3] or ANSWER line; a misquoted word is not counted. WIN THE PANEL (Oracle seat only) carries the same once-per-round rule for every verse the seat relies on.

## Part 09.7 (base v500 a03899a9; new 5d0d73e7 24,266)

1. OLD: Each provider's HTTP Request node has a 900 s timeout, continues on error,

   NEW: Each provider's HTTP Request node has a timeout (1,500 s in WALL-2024 Panel Judge Call and WALL-2024 Early Alternate, 900 s in ODV1 Direct LLM Call and ODV1 Cure Call), continues on error,

2. OLD: C2B Extract is unchanged.

   NEW: C2B Extract carries C2B Build's list of failing presses (`pin_check`) on its round record, and Build Save Body adds their count to the ROUND RE-CALL note of `review_notes` for DR2 ("<n> PROVEN IN round(s) that do not name the verse (pkgPIN)") when it is above 0.

## Part 10.0 (base v501 4721df3d; new 86924276 53,719)

1. OLD: Cures, the reserve and alternates add calls of up to 900 s each.

   NEW: Cures, alternates and Panel Reserve direct add calls of up to 900 s each; Panel Reserve openrouter and the early alternate, up to 1,500 s.

2. OLD: flow waits 15 s at a time and polls `ppj_status` until every slot has a reply or an error, then reads them (`ppj_get`);

   NEW: flow waits 15 s at a time and polls `ppj_status` until every slot has a reply or an error, or 1,560 s have passed since Panel Judges Prep (`ppj_t0`), then reads them (`ppj_get`); a reply stored after that is not read;

## Part 13.0 (base v490 a2429ebd; new c24eb75d 21,857)

1. OLD: On a failed panel, Panel Done -> Panel Failure Note -> Dry Failed?, which sends a dry run to Dry Failure Stop and any other run to Panel Tokens.

   NEW: On a failed panel, Panel Done -> Panel Failure Note -> Dry Failed?, which sends a dry run to Dry Failure Stop and any other run to Partial Judgments Collect -> Partial Judgments Any? -> (when it holds one or more) Split Partial Judgments -> Write Partial Judgments -> Panel Tokens, else straight to Panel Tokens. Partial Judgments Collect gathers each valid panel judgment that Write Judgment 1 to 3 did not write: from the built bodies of Alternate Merge, Panel Cure Check or Panel Payloads when one holds them, else from each panel slot's own reply (the reserve's reply for a substituted slot), read with the Panel Payloads parser of the Shared Library; a row from a slot's own reply carries `drv_uncured` NULL, because no enforcer, cure or gate ran on it. Write Partial Judgments sends each to `record_debate_judgment` and continues on error. No outcome is derived, so the run's verdict columns stay NULL; such a row is told by its debate's NULL `panel_verdict`, and on the slot-reply path by its NULL `drv_uncured` (`aggregate_debate_panel` reads a NULL `drv_uncured` as 0). A reply that lands after the panel's wait is not saved. Status: live and UNEXERCISED until a run.

## Part 17.0 (base v460 d8d57b83; new 40a261a2 51,831)

1. OLD: Today the timeout is 900 s on every call node of the four call sub-workflows and on Panel Reserve openrouter.

   NEW: Today the timeout is 1,500 s on every call node of WALL-2024 Panel Judge Call and WALL-2024 Early Alternate and on Panel Reserve openrouter, and 900 s on every call node of ODV1 Direct LLM Call and ODV1 Cure Call.
