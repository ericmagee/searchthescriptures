# ASK 700, part 04.0 (Seats, models, tokens, caching), notes to draft 1

Draft: part_04.0_draft1.md, md5 e9c7eaae9769d861b004c0407f7d5d40, 15,090 characters.
Sources: baseline version 351 (15,167 file bytes); live version 386, md5 d1bb75c2c44d73ec1d0bac998445e30a, 12,167 characters; handoff md5 5e14da3a79360c9210716005591b2c7b. The draft starts from the handoff text.
Checks used: W4 Wall 13031 (points 1 to 6), W4 Wall 13033 (points 7, 8), W1 Wall 13029 (status lines), Wall 12919 item 2.

## Changed against the handoff
1. ENGINE -> SEAT: "Lazy Accept * Check" replaced by the three nodes that hold the map (Reserve, Early Alt, SJ); added "Lazy Accept Alt Check holds no provider map" (13031 point 2).
2. TOKEN RULE: Build Synthesis "(65,536 for deepseek)" removed (false). Panel Build / Reserve Build now 8,000, 65,536 for deepseek, mimo and xiaomi/ models. Added Accept Build 8,000 (65,536 xiaomi/), Enforcer Build / Anticheat Build / Shared Library at least 16,000, QR Final and QR Follow Final fixed 16,000 (13031 point 3).
3. OpenAI sub-bullet: fallback chain stated as W4 read it for the four translators; the Main builders list kept as a second sentence (NOT CHECKED, Q1).
4. NO REASONING FIELD: restored the baseline sentence on the four direct Anthropic question-round nodes, with max_tokens 16,000 (12919 item 2; 13031 point 4). "live model_config mimo holds 64000" replaced by "the mimo row's max_tokens is used as stored" (a changeable value has one home: the CURRENT VALUES query). The Math.max(mt, 65536) clause moved to TOKEN RULE (one home).
5. TEMPERATURE: added "the enforcer Builds set 0; every OpenAI request omits it" (13031 points 1, 3).
6. CACHING: "a 64-char prompt_cache_key with max_completion_tokens and temperature omitted" replaced by "cut to at most 64 characters", with a pointer to TOKEN RULE (12919 item 2; 13031 point 1). Kept from live: "so that one run's calls stick to one provider cache".
7. RETRY: Write Enforcer Log 5 x 5 s (was 3 x 3 s, false); Store Reply 5 tries, 5 s apart, 60 s; sub-workflow HTTP calls "carry no retry"; added the four question-round Anthropic nodes 3 x 5 s, Verdict Call openrouter 4 x 5 s, Panel Reserve openrouter no retry (13031 points 4, 5).
8. Credentials: baseline and live wording kept (identical in both); the handoff's "predefined/header credentials" not used (no read supports it).
9. CALL FAMILIES: the fail-closed messages are replaced by a pointer to part 16, item 9 (one home per rule; part 16 draft 3 holds them, W4-checked). Kept from live in short form: the debater switch sentence (anthropic direct, openrouter HTTP, others to Call direct; Normalize Direct Response). "R2 Alternate Payloads" marked as in the Alternate Pass child (13031 point 6).
10. pkgCCM: restored baseline "Nothing a debater reads changes; a cache marker is request data." Status line "not shown by a run" (13029 a; 13033 point 7).
11. pkgCGR, pkgERC: status lines "not shown by a run" (13033 point 7).
12. pkgPDS: node chain rewritten to the live names of 13031 point 6; "<Group> Group Batch Record" removed (no such node); the limit "Judge Enforcer Call uses retryOnFail false while Enforcer Group Batch Call copies Close Enforcer Call (retryOnFail true, 3 tries, 10 s)" removed (false: Code nodes); "~95k" removed (measurement). Status: batch path shown by runs; primer cache warming not shown (13033 point 7).
13. Last rule: "options.batching ... removed from the 7 Main HTTP v4.3 nodes and 3 Child HTTP v4.3 nodes so multi-item batches fan out concurrently" replaced by the live fact (sub-workflow call nodes, no batching option, no retry setting; three Code nodes with no retry setting). The claim that items fan out concurrently is not carried (Q5).

## Baseline (v351) sentences NOT KEPT, with reason
- "Every other debater and every judge is called through OpenRouter"; "The deepseek seat is not called ..."; CALL FAMILIES "two families only ... no direct openai, gemini, grok or mimo call nodes ... Outputs 1 to 4 and the deepseek output go to Provider Removed Stop ...": superseded by direct routing (nine families).
- The node counts of NO REASONING FIELD (51 request nodes, 43 Call openrouter, seven that send nothing, 38 and 13 for the pass-back): counts of the engine before direct routing; no read of the live counts exists. NOT CHECKED today; not carried.
- TEMPERATURE "(the DeepSeek panel bodies were removed by ASK 458)", RETRY "(... removed by ASK 458)": superseded; provenance.
- CACHING "Anthropic-model bodies carry cache markers (ephemeral, 1 hour) ... on the last message": superseded by the 5-minute debater and 1-hour judge text.
- "RULES WRITTEN AFTER s82 (each from the package named ...)" heading: handoff heading kept instead.
- pkgCCM: "fired in 4 and 5 of 36 stored runs"; "None fired in 34 readable stored outputs"; "The usage rows of the next run show it: C2 cache write about 0 ...": run history and measurement (W1 13029). C2 behaviour "marks its first message ... in place of its last" and "C3 and C4 send no marker": superseded by the live and handoff text (Q2).
- pkgCGR: "Size: code +1,812 ..."; "one more DeepSeek request": measurement, superseded names.
- pkgERC: "Why: in run 36677 ..."; "Size: code +1,144 ..."; "run 36791 had no empty half": history and measurement.
- pkgPDS: code sizes; "Measured first ..."; "Time ..."; "Time context (run 35296 ...)"; "the 2.0 to 5.8 minute bound"; "DeepSeek may answer more slowly ... not measured": measurement and run history. "See the s147 entry in section 18": pointer to history.
- "The first-run check is in the grade plan (section 42)": the pointer names a text that W4 could not locate (13033 point 8). The substance is carried by the pkgPDS status line (primer cache warming not shown by a run). Q6 for W1.

## Live (v386) sentences NOT KEPT, with reason
- "across all seven active families"; "all seven provider families ... are active across ...": false, nine (12919 item 12).
- "Accept Models / Resolve Seats derive ...": handoff list with W4's check used instead.
- TOKEN RULE floors list: replaced by W4's read.
- "e.g. mimo 131,072 on Panel Build/Reserve Build/Accept Build": replaced by the __orc sentence.
- TEMPERATURE "(judge seat deepseek stays inactive, §3)": stated once, in ENGINE -> SEAT.
- CALL FAMILIES detail "(index 0) ... (indices 1, 2, 3, 4, 6) ... 4mskYC013vUJARaE ... deepseek-v4.1-flash-1017 -> deepseek-flash, translates native Gemini contents/systemInstruction, OpenAI max_completion_tokens, Anthropic system arrays, and grok/deepseek/mimo chat envelopes": index list is stale with nine families; the translation detail is the Direct LLM Call's (part 1 and part 9.7 hold it); short form kept.
- CACHE PRIMER PIPELINE bullet: merged into pkgPDS (as in the handoff), with live names.

## Questions for W4 (each sentence is in the draft; mark TRUE, or give the live fact)
Q1. The Main OpenAI direct builders named in the TOKEN RULE sub-bullet: do they send max_completion_tokens and omit temperature?
Q2. pkgCCM as written in the draft (C2 marks system + last user turn; C3 last turn; C4 penultimate turn; OpenRouter anthropic/ passes unedited msgs): TRUE on live?
Q3. TEMPERATURE line: 0 for deepseek, grok and gemini bodies on panel, reserve, synthesis, verdict, diagnostic and accept calls?
Q4. FAMS, JIDX and CURE_FAMS as printed; and __orc's 131072 override in D1..D4 Build and C1..C4 Build, only when fam is openrouter?
Q5. The 10 sub-workflow call nodes of the last rule: do a batch's items run together or one after another?
Q6 (W1). Is the section 42 pointer rightly NOT KEPT, with its substance carried by the pkgPDS status line?
