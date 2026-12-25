# Rev 38 + 39 engine manual upkeep, draft 2 (W1, seat 34)

Answers W3's grade of draft 1 (fac4bc8a): F1 03.0 pair 2; F2 04.0 pair 3; F3 10.0 pair 8; F4 part 08.0 pair 1; F5 05.0 pair 2 last sentence; F6 and N2 05.0 pair 6. All other pairs unchanged from draft 1.

Live: Main 1f2c31d1 (AG 14083, W4 MATCH 14085); sub-workflows (AG 14080, W4 MATCH 14082); Sight 24 SQL and dash_judge_lineup (W4 MATCH 14085)

## Part 03.0  base md5 6ecd956e -> new md5 3d865636, 7,526 chars, 2 pair(s)

### 03.0 pair 1
OLD:
```
the enforcer model is luna, §9, or, when luna cannot enforce, the first of `grok` and then `neon` that can
```
NEW:
```
the enforcer model is sol62, §9, or, when sol62 cannot enforce, the first of `grok` and then `neon` that can
```

### 03.0 pair 2
OLD:
```
Last, Resolve Seats takes the enforcer seat (`RS.enforcer`, §9) from the chain `luna`, `grok`, `neon`
```
NEW:
```
Last, Resolve Seats takes the enforcer seat (`RS.enforcer`, §9) from the chain `sol62`, `grok`, `neon`
```

## Part 04.0  base md5 512b4cf6 -> new md5 90e231a1, 21,418 chars, 3 pair(s)

### 04.0 pair 1
OLD:
```
and `:enf_e` in `Enforcer Retry Call` and `Enforcer Resend Call`;
```
NEW:
```
and `:enf_e` in `Enforcer Retry Call` and `Enforcer Resend Call`; `:judge_contradiction` in `Judge Contradiction Call openrouter`;
```

### 04.0 pair 2
OLD:
```
`prompt_cache_key` and `prompt_cache_retention` stripped).
```
NEW:
```
`prompt_cache_key` and `prompt_cache_retention` stripped). In the four sub-workflows' `Prepare * Request`, an OpenRouter request whose body carries no `session_id` takes the call's `cache_key`, else its `conv_id`, cut to 64 characters; in Panel Judge Call the key is the parent's `cache_key`, else `<run token>:judge:<seat>`.
```

### 04.0 pair 3
OLD:
```
`luna` (`openai` direct on `gpt-6-luna`) serves as primary `RS.enforcer` only (`§9`)
```
NEW:
```
`sol62` (`openai` direct on `gpt-6.2-sol`) heads the `RS.enforcer` chain (`§9`, `§10`) and also stands in the alternate list, from which Init Seats leaves it out in a run where it enforces
```

## Part 05.0  base md5 46129df8 -> new md5 ef66e973, 21,587 chars, 7 pair(s)

### 05.0 pair 1
OLD:
```
Guard filter: `rule_num <= 12 OR priority = 'CRITICAL' OR always_inject`, deduped
```
NEW:
```
Guard filter: `rule_num <= 12 OR priority = 'CRITICAL' OR always_inject OR compaction_read`, deduped
```

### 05.0 pair 2
OLD:
```
Fetch Drift Guards takes the guards of priority CRITICAL or HIGH, they are deduped by rule_num, and then this test is applied (the test alone takes 54 of the 77 rows of drift_guards today).
```
NEW:
```
Fetch Drift Guards takes the guards of priority CRITICAL or HIGH with their `always_inject` and `compaction_read` flags, they are deduped by rule_num, and then this test is applied (it takes 58 of the 77 rows of drift_guards today; `compaction_read` alone adds rules 14, 15, 22 and 57). `compaction_read` also marks the guards the seats read in full after a compaction, so a guard of priority HIGH, rule_num above 12 and no `always_inject` (today 14, 15, 22 and 57) is in the Oracle's prompt exactly while it stands in that set; a guard of rule_num 12 or lower, of priority CRITICAL or with `always_inject` stays in the prompt when it leaves the set.
```

### 05.0 pair 3
OLD:
```
the guard set (at most 18 sights; 12 until Revision 22D added Sights 6, 1825, 1826, 1824, 1827 and 1828 and raised the guard_served_sets CHECK and the LIMIT of debate_arsenal_guarded and debate_sight_links to 18)
```
NEW:
```
the guard set (at most 19 sights: the guard_served_sets CHECK allows 1 to 19, and debate_arsenal_guarded and debate_sight_links read LIMIT 19)
```

### 05.0 pair 4
OLD:
```
Since Revision 23 the code keeps this rule: Init with Guards keeps rows while it holds fewer than 48, and the five limits sum to 48 (conclusions 5 and 5, sights 4 and 4, link cap 6, guard set 18 since Revision 22D, sight links 6). On the topic "Did Christ have a biological father?" debate_arsenal_guarded returns 35 rows (Revision 22D receipt, Wall 13784).
```
NEW:
```
Today the code does not keep this rule: Init with Guards keeps rows while it holds fewer than 48 (`RC_CAP`), and the five limits sum to 49 (conclusions 5 and 5, sights 4 and 4, link cap 6, guard set 19, sight links 6), so when every limit fills one row is dropped. On the topic "Did Christ have a biological father?" debate_arsenal_guarded returns 36 rows.
```

### 05.0 pair 5
OLD:
```
Today guard 8 serves eighteen sights (Revision 22D).
```
NEW:
```
Today guard 8 serves nineteen sights, Sight 24 among them, between Sights 23 and 25.
```

### 05.0 pair 6
OLD:
```
- GIVEN TODAY AND NOT DESCRIBED IN THIS PART (heads only
```
NEW:
```
- THE ORACLE SEAT LAYS THE SERVED SIGHTS ON THE PRESSED VERSE AND KEEPS THEM IN ITS CLOSE (Init with Guards; Oracle seat only, Ruling 383):
  - What it does: (a) GUARDHOLD gains, after QUOTE THE ROWS WHOLE and before [L2] FIDELITY: "SERVED SIGHT DEPLOYMENT (link round and close): whenever a served sight covers a verse pressed against you, lay the rows of that served sight that bear on the pressed verse in your link round answer and keep them in your close (citing them by KJV book, chapter, and verse, never by sight number). On Isaiah 7:14 or Matthew 1:23, lay Sight 24's original-language distinction (Hebrew almah H5959 vs unused bethulah H1330) and the sign's own clock (Isaiah 7:16 and Isaiah 8:3-4, quoted whole); never write that "virgin" is kept at the conception. On Matthew 1:20 or Luke 1:35, lay the womb/conception witnesses first (Luke 1:15 and Sight 1825's Galatians 4:29) and retain Luke 1:15 in your close rather than leaning on Acts 10:38 alone. On Luke 1:34, lay Sight 1826 (The Promised Sons ... the Angel's 'Also' at Luke 1:36) (including Luke 1:36-37)." (b) The defender's rules gain, after VERBATIM VERSE CARRY-FORWARD: "CLOSE WITNESS RETENTION. When defending against presses on Isaiah 7:14 / Matthew 1:23, Matthew 1:20 / Luke 1:35, or Luke 1:34, carry the full served-sight witness set from the link round into your close -- Isaiah 7:16 and Isaiah 8:3-4 with H5959 vs H1330, Luke 1:15 alongside Galatians 4:29 before Acts 10:38, and Luke 1:36-37 -- never dropping a foundational womb, clock, or announcement witness in the final round."
  - Reach: (a) the Oracle seat on either side, appended only as R.gt ? GUARDHOLD; (b) the Oracle seat as defender only. The plain seat, the judges and the enforcers do not see either; no check reads them.
  - Size: the Init with Guards code 37,448 to 38,718 characters; text (a) is carried in every Oracle prompt, text (b) only in the Oracle's prompt as defender.
  - Status: live and UNEXERCISED until a run.
- GIVEN TODAY AND NOT DESCRIBED IN THIS PART (heads only
```

### 05.0 pair 7
OLD:
```
QUOTE THE ROWS WHOLE, [L2] FIDELITY, ANSWER AT THE PRESSED VERSE.
```
NEW:
```
QUOTE THE ROWS WHOLE, SERVED SIGHT DEPLOYMENT, [L2] FIDELITY, ANSWER AT THE PRESSED VERSE.
```

## Part 08.0  base md5 5797afe5 -> new md5 00e4dfc1, 50,099 chars, 1 pair(s)

### 08.0 pair 1
OLD:
```
the enforcer seat (the first of `luna`, `grok` and `neon` that has an ACTIVE row
```
NEW:
```
the enforcer seat (the first of `sol62`, `grok` and `neon` that has an ACTIVE row
```

## Part 09.1  base md5 15cae112 -> new md5 af7c5d25, 59,951 chars, 3 pair(s)

### 09.1 pair 1
OLD:
```
sends every panel judge's lines to the enforcer model (RS.enforcer; luna) in calls
```
NEW:
```
sends every panel judge's lines to the enforcer model (RS.enforcer; sol62, §10) in calls
```

### 09.1 pair 2
OLD:
```
- THE ENFORCER (TRIAL; md_notes_rulings 421, 424; the enforcer model is luna):
```
NEW:
```
- THE ENFORCER (TRIAL; md_notes_rulings 421, 424; the enforcer model is the seat RS.enforcer holds, §10):
```

### 09.1 pair 3
OLD:
```
One call to the enforcer model (RS.enforcer; luna) reads
```
NEW:
```
One call to the enforcer model (RS.enforcer; sol62, §10) reads
```

## Part 09.2  base md5 633fdec7 -> new md5 f233cd84, 49,866 chars, 1 pair(s)

### 09.2 pair 1
OLD:
```
today the enforcer seat is luna (openai/gpt-6-luna, called at OpenAI directly), and, when luna cannot enforce (its family debates in the run, it has no active row, or it runs a debater's model), the first of grok (x-ai/grok-4.7) and then neon (google/gemini-4-neon) that can; never glm.
```
NEW:
```
today the enforcer seat is sol62 (openai/gpt-6.2-sol, called at OpenAI directly), and, when sol62 cannot enforce (its family debates in the run, it has no active row, or it runs a debater's model), the first of grok (x-ai/grok-4.7) and then neon (google/gemini-4-neon) that can; never glm.
```

## Part 09.3  base md5 8b45966f -> new md5 d636cd33, 48,425 chars, 2 pair(s)

### 09.3 pair 1
OLD:
```
today the enforcer seat is luna (openai/gpt-6-luna, called at OpenAI directly), and, when luna cannot enforce (its family debates in the run, it has no active row, or it runs a debater's model), the first of grok (x-ai/grok-4.7) and then neon (google/gemini-4-neon) that can; never glm.
```
NEW:
```
today the enforcer seat is sol62 (openai/gpt-6.2-sol, called at OpenAI directly), and, when sol62 cannot enforce (its family debates in the run, it has no active row, or it runs a debater's model), the first of grok (x-ai/grok-4.7) and then neon (google/gemini-4-neon) that can; never glm.
```

### 09.3 pair 2
OLD:
```
The B7 scan reads verses the same way.
```
NEW:
```
The B7 scan reads verses the same way. When Assume Check Record holds a BOTH NOT STATED fact for the same side and premise (pkgNSG), the B7 cure does not accept a CHANGE TO that takes the premise out of the CONCEDED LINKS count (its reason: the premise is locked in the count by E-ASSUME and cannot be spared), and the B7 item and the E-B7 send-back text say so and offer a CHANGE TO of the ANSWER CHECK line graded MISSES or FAILS, a CHANGE TO of the CONCEDED LINKS line that keeps the premise UNEXHIBITED on other cited verses without the contradicted verse, or a KEEP as before. Live and UNEXERCISED until a run.
```

## Part 09.4  base md5 2256fe9f -> new md5 2b8e525f, 43,125 chars, 1 pair(s)

### 09.4 pair 1
OLD:
```
today the enforcer seat is luna (openai/gpt-6-luna, called at OpenAI directly), and, when luna cannot enforce (its family debates in the run, it has no active row, or it runs a debater's model), the first of grok (x-ai/grok-4.7) and then neon (google/gemini-4-neon) that can; never glm.
```
NEW:
```
today the enforcer seat is sol62 (openai/gpt-6.2-sol, called at OpenAI directly), and, when sol62 cannot enforce (its family debates in the run, it has no active row, or it runs a debater's model), the first of grok (x-ai/grok-4.7) and then neon (google/gemini-4-neon) that can; never glm.
```

## Part 09.5  base md5 3d8224f1 -> new md5 4569e607, 46,534 chars, 2 pair(s)

### 09.5 pair 1
OLD:
```
a KEEP on an E-ASSUME item cures when a quotation in its reason holds 4 or more words in a row that are found in that side's quoted verses, with the tags [L1] to [L4] removed from the quotation first.
```
NEW:
```
a KEEP on an E-ASSUME item cures only when all of these hold: (a) a quotation in its reason, with the tags [L1] to [L4] removed and cut into pieces at each ellipsis ("..." or "…"), holds 4 or more words in all, and its pieces stand in that order in one of that side's quoted verses; (b) every name of the assumed fact stands in the quotations that matched (a name of 6 or more letters ending "ic" also matches without the "ic"); (c) with two or more names, one clause of a matched verse and one clause of the quotation (clauses cut at ";", ".", "!" and "?") each hold every name, the quotation clause's pieces standing in order in the verse clause; with one name, at least one other content word of the fact stands in the matched quotations, and with no name at least two. Otherwise the item stays UNCURED with its reason (no verbatim verse words; does not name <names>; names scattered across separate clauses; lacks required content terms). The E-ASSUME send-back text tells the judge to KEEP only if a quoted verse or clause from the side's own rounds literally states the fact with its named persons and terms.
```

### 09.5 pair 2
OLD:
```
Status: 22 CURED rows of rule E-ASSUME name KEEP, in 7 runs; whether this test cured them is not checked.
```
NEW:
```
Status: 22 CURED rows of rule E-ASSUME name KEEP, in 7 runs, under the earlier test of 4 words in a row; whether that test cured them is not checked. The test as it stands is live and UNEXERCISED until a run.
```

## Part 09.7  base md5 2ccb971f -> new md5 a03899a9, 23,915 chars, 5 pair(s)

### 09.7 pair 1
OLD:
```
  - THE ENFORCER MODEL IS LUNA (ASK 426;
```
NEW:
```
  - THE ENFORCER MODEL IS SOL62 (ASK 426;
```

### 09.7 pair 2
OLD:
```
from the model_config row of the first seat of the chain `luna`, `grok`, `neon` that has
```
NEW:
```
from the model_config row of the first seat of the chain `sol62`, `grok`, `neon` that has
```

### 09.7 pair 3
OLD:
```
    - Luna as a judge: luna is in neither the panel list nor the alternate list of the table `odv1_judge_order`, from which ORDER0 and __ALT are read, so it cannot be seated as judge or alternate. If it is put back in either list, it would enforce its own replies.
```
NEW:
```
    - The enforcer seat as a judge: sol62 stands in the alternate list of the table `odv1_judge_order`. Init Seats leaves the run's enforcer seat off the panel, the reserve, the alternates and the single judge, and Resolve Seats refuses the run if it is seated as a judge (§10), so it does not enforce its own replies. luna is in neither list.
```

### 09.7 pair 4
OLD:
```
(a) Resolve Seats reads "const enf=need('luna');" and "const ds=M['deepseek']||__synRow;",
```
NEW:
```
(a) Resolve Seats reads "const ds=M['deepseek']||__synRow;",
```

### 09.7 pair 5
OLD:
```
The enforcer is luna by need('luna'), a separate line.
```
NEW:
```
The enforcer is the seat RS.enforcer holds (§10), read by separate lines.
```

## Part 10.0  base md5 41776529 -> new md5 4721df3d, 53,547 chars, 8 pair(s)

### 10.0 pair 1
OLD:
```
The enforcer seat is the first of the chain `luna`, `grok`, `neon` that qualifies;
```
NEW:
```
The enforcer seat is the first of the chain `sol62`, `grok`, `neon` that qualifies;
```

### 10.0 pair 2
OLD:
```
When luna enforces, the node's output is what it was before this rule. When a seat was passed over, the output also carries `enforcer_barred` {seat luna, why:
```
NEW:
```
When sol62 enforces, the node's output carries no `enforcer_barred`. When a seat was passed over, the output also carries `enforcer_barred` {seat sol62, why:
```

### 10.0 pair 3
OLD:
```
('ENFORCER: no active non-debating enforcer seat in [luna, grok, neon] (<reasons>) (ASK 608).')
```
NEW:
```
('ENFORCER: no active non-debating enforcer seat in [sol62, grok, neon] (<reasons>) (ASK 608).')
```

### 10.0 pair 4
OLD:
```
the enforcer HTTP nodes of THE ENFORCER MODEL IS LUNA (§9) are unchanged.
```
NEW:
```
the enforcer HTTP nodes of THE ENFORCER MODEL IS SOL62 (§9) are unchanged.
```

### 10.0 pair 5
OLD:
```
  - Limits: how grok and neon read the enforcer's rules against luna is not measured. A comment in the Shared Library still reads "the enforcer model (seat luna)". grok (panel order 1) and neon (alternate order 5) are both in `odv1_judge_order`.
```
NEW:
```
  - Limits: how sol62, grok and neon read the enforcer's rules against luna is not measured. A comment in the Shared Library still reads "the enforcer model (seat luna)". grok (panel order 1), sol62 (alternate order 2) and neon (alternate order 5) are in `odv1_judge_order`.
```

### 10.0 pair 6
OLD:
```
Status: the luna branch is shown by runs; grok and neon have never enforced, and the chain is live and UNEXERCISED until a run.
```
NEW:
```
Status: luna enforced in runs while it led the chain; sol62, grok and neon have never enforced, and the chain is live and UNEXERCISED until a run.
```

### 10.0 pair 7
OLD:
```
With neon against hydrogen, either way, no Google seat judges and the enforcer is luna.
```
NEW:
```
With neon against hydrogen, either way, no Google seat judges and the enforcer is sol62.
```

### 10.0 pair 8
OLD:
```
the enforcer model is the first of luna (§9), grok and neon that qualifies
```
NEW:
```
the enforcer model is the first of sol62 (§9), grok and neon that qualifies
```

## Part 11.0  base md5 9b9b5081 -> new md5 aa158f8c, 42,035 chars, 2 pair(s)

### 11.0 pair 1
OLD:
```
Today the clause stands in 29 engine nodes (26 HTTP nodes named "... openrouter", QR Answer, Panel Judges Parallel and Early Alternate Build) and in no node of the child or of Direct LLM Call.
```
NEW:
```
Today the clause stands in 29 engine nodes (26 HTTP nodes named "... openrouter", QR Answer, Panel Judges Parallel and Early Alternate Build) and in the `Prepare * Request` node of each of the four sub-workflows (Direct LLM Call, Panel Judge Call, Cure Call, Early Alternate), where it is applied on the OpenRouter branch when the body carries no `provider`; it stands in no node of the child. A sub-workflow call reaches that branch only with call family openrouter, and Resolve Seats gives sol62 as judge or enforcer the family openai.
```

### 11.0 pair 2
OLD:
```
Status: the row holds the 14 words and 18 sights today (Revision 22D);
```
NEW:
```
Status: the row holds the 14 words and 19 sights today;
```
