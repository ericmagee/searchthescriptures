import hashlib
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_17.0_baseline_v287.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='a49428ba838bfecb4bc6bac8f3360ed7' and len(B)==39942
b=B.split('\n')   # b[0]=='' (the stored text opens with a line break and ends without one); b[1] is the heading
assert len(b)==68 and b[0]=='' and b[67].endswith('went live.')
changed=set()
def ix(p):
    h=[i for i,l in enumerate(b) if l.startswith(p)]; assert len(h)==1,(p,h); return h[0]
def add(p,s): k=ix(p); b[k]+=s; changed.add(k)
# W4 Wall 13546 L1..L17, 13548 (W1 grade 13547); W1 Wall 13545 M1..M11
HEAD=('- HOW TO READ THIS PART: each item stands as it was written; Library line numbers, section numbers after "s", run numbers and counts are those at each write, and a Library line is found by its text, never by its number. Where a later read of the engine or of the record shows a change, a sentence beginning "Today" says what stands. "Not proven on a live run" is kept wherever no run is on record for the package. The single judge, its cure and its re-ask, the anti-cheat nodes and the Diagnostic path stand in the workflow and are not reached in a run today.')
add('- DASHBOARD FRONT END',' Today `dash_odv1_by_id` returns `def_r4` and `cha_r4`; whether the front end reads them is not checked. `dash_odv1_debates` and `dash_odv1_judges` order judges by a list that holds sol (chatgpt, sol, sol62, haiku, gemini, hydrogen, neon, spark, qwen4max, argon, sonnet); grok, glm, mimo, opus, claude and deepseek are not in it and sort last.')
add('- `debate_variant_canon`',' Today the row still lists six: claude_r1, claude_r2 and engine_r3 for the defender; engine_r1, engine_r2 and challenger_r3 for the challenger.')
add('- A CORRECT QUOTATION UNDER THE WRONG REFERENCE',' Today a search of the rulings for these words finds no later ruling on it.')
add('- K-G4 FIRES ON A TIMING GROUND',' Today a search of the rulings finds none on a timing ground.')
add('- WHETHER AN UNEXHIBITED PREMISE BREAKS ITS LINK',' Today no ruling answers the question in its own words. Later rulings bear on it and are named here, not weighed: md_notes_rulings 410 (a proven press left unanswered makes the premise UNEXHIBITED), 411 (a link may fail by meaning even when the witness was answered), 419 (the older "broken only when unanswered" rule removed from the judges\' instructions) and 455, a ruling of the team recorded there (a link broken on an unanswered pressed witness is counted; a break where the witness was answered is a meaning break)).')
add('- A WITHDRAWN FOOTING BREAK HAS NO CURE',' Today it is still not built. A withdrawal whose own words name a footing defect is refused ("a missing fact is not cured by withdrawing the break (ASK 353)"). The cure by a quoted row stands only in another place, for an ANSWER CHECK MEETS that rests on a missing fact (ASK 359), as a trial that is recorded only.')
add('- A K-G4 MEANING-BREAK COUNT TAKEN OFF',' Today the count-off stands, and each item taken off writes a line that begins "[AUDIT v52: CURE COUNT OFF (pkgGCP)". The words of ruling 421 name no regrade, and a search of the rulings finds none that names ASK 357.')
add('- RESERVE AND ALTERNATES',' Today the judge order is a table, `odv1_judge_order`, read by Judge Order Read.')
add('- SAME FAMILY ON ONE BENCH',' Today this stands: no rule compares judges with each other by family; a judge is dropped only when a debater holds its family.')
add('- THE 900 s TIMEOUT',' Today the timeout is 900 s on every call node of the four call sub-workflows and on Panel Reserve openrouter.')
add('- MiMo judges no more',' Today Opus 5.5 is called at Anthropic directly when it debates: the family of a debater\'s call is the model_config provider (anthropic for opus), not Init Seats\' engine map, which still lists opus under openrouter. Opus stands in `odv1_judge_order` as an alternate, in `odv1_record_panel_substitution` and in `dash_judge_lineup`; no judgment by opus is on record. Sol 6.2 has debated in two runs (ODV1-42071 and ODV1-42517, the defender in both). Init Seats\' engine map holds 13 keys and `dash_debaters()` 12: the thirteenth, deepseek, is refused by Init Seats as a debater, and its model_config row, deepseek_debate, serves Synthesis.')
add('- GLM as panel judge',' Today glm has answered as a panel judge since run 32255: six judgments with text (ODV1-32284, 32302, 32306, 32373, 32404, 32437); it failed once later (ODV1-33060, an empty reply). `panel_substitution` holds two failure kinds, error and no_usable_judgment, and the glm rows carry the second. Gemini 4 Hydrogen also runs at 131,072, the model_config value, sent as it stands; no code caps it. The second-send Builds (C1B, D2B, C2B, D3B, C3B, D4B, C4B, C3G and C4G Build) do not call again for a round whose text holds "[TRUNCATED:".')
add('- SIGHT 32 correction',' Today the synerchomai clause is gone from the Sight 32 summary. The grammar clause stands: "andra ou ginosko is present active indicative, her state when the angel spoke, not a vow (a permanent negation would take ou me + aorist subjunctive)".')
add('- The pressed-witness ledger',' Today this stands.')
add('- HYPHENATED NAMES',' Today `HYPHEN_JOIN` is false in Quote Compare.')
add('- THE DEEPSEEK STEPS',' Today this is no longer so. Each of the four call sub-workflows holds a node that calls DeepSeek directly: Direct Call deepseek (ODV1 Direct LLM Call), Call deepseek (WALL-2024 Panel Judge Call), Cure Call deepseek (ODV1 Cure Call) and Early Alt Call deepseek (WALL-2024 Early Alternate). The main workflow and the child hold no DeepSeek call node of their own and reach DeepSeek through those sub-workflows; Synthesis does so (model_config deepseek_debate, provider deepseek). The judge seat deepseek is inactive, and Init Seats refuses deepseek as a debater, on the panel and as an alternate. Provider Removed Stop stands and is reached from the fallback output of the Panel Judge 1, 2 and 3 Routes, the Reserve Route and the Synthesis, Diagnostic and Verdict Judge Routes.')
add('- The close-round grading and numbering checks',' Today K-G9 is shown by runs (ODV1-32302 and 32306) and K-LB by ODV1-32293, 32302 and 32306, none since; the close-round concession check (K-S3) is shown in 43 runs; the close-round numbering check and the verse sheet cannot be told from the record.')
add('- A JUDGMENT OBJECT THAT IS NOT VALID JSON',' Today a second reader has such a fallback: the gate, late gate, send-back and enforcer builders and records take the reasoning string out of an object that does not parse. Panel Check and Panel Payloads only repair unescaped quotation marks inside the reasoning and then fail closed.')
add('- Not built: an answer in substance',' Whether these stand today is not checked.')
add('- The Defense Discipline header',' Today the header stands as it did.')
add("- The Shared Library's pkgJGR",' Today this stands.')
add('- The `chain` rulebook value',' Today this stands: Replay Rows and Replay Done copy the value into the record, and no node acts on it.')
add('- Prompt bodies',' The last sentence was not so and is not so: a table `debate_prompts` exists and holds 282 node bodies captured in two days of July 2026; it is a copy of that time, not a backup of the live prompts.')
add('- Panel, reserve, cure and alternate calls carry no retry',' Today the call nodes of the four call sub-workflows and Panel Reserve openrouter carry no retry; the debater, Synthesis and Diagnostic call nodes of the main workflow retry (3 tries). The enforcer\'s split and resend is not checked.')
add('- Live flows the v84 manual described',' Today, by the workflow list: active are W2 Dialog Bridge, W4 Steel Man Bridge, W5 Blind Analysis, W9 Longitudinal Drift, L2 Adversarial Specialist, Berean Audit, Tier-3 Berean Adjudicator and one Tier-3 Daily Sweep Driver; inactive and not archived are the two W7 flows, W14, W16, Independent Synthesis and the two flows named above by id; no workflow bears the name Challenger Tribunal.')
add('  - pkgALT:',' Today the engine holds no refusal of that kind before any call: Init Seats refuses only when the derived panel is not three seats; whether the launcher refuses is not checked. Two alternates in one run are shown (ODV1-41822, ODV1-44109).')
add('  - pkgEAF',' Today the 4,000-character cut stands; whether a run shows the package is not checked.')
add('  - pkgA1N rev 3',' Today the call cap is 25, at 40,000 characters a call, and E-VOID, E-KEY, E-PREM, E-RES, E-B7 and E-HOLD items pass the cap; the 900-character cut stands. The check is shown by runs (404 rows in 64 runs).')
add('  - pkgRCL rev 3',' Today its candidates stand in the enforcer request of 12 stored rows, the last in ODV1-37281, and in none since.')
add('  - pkgNVR',' Today no stored row shows it.')
add('  - pkgCMX',' Today shown by runs: 7 judgments, ODV1-35554 to ODV1-42071.')
add('  - pkgRVF',' Today the K-S3 half is shown by a run (ODV1-43310); the K-W half is unexercised.')
add('  - pkgNBR rev 2',' Today the export half is shown by a run (ODV1-43866); the Build Save Body half reads single-judge flags, and no single judge runs.')
add('  - pkgSJK',' Today not reached: no single judge runs, so there is no single-judge judgment to read.')
add('  - pkgACO',' Today the anti-cheat nodes are reached by no trigger.')
add('  - pkgCRF',' Today the cure calls still carry no schema: the ask ends with a text note, and no response format is sent. The single judge\'s cure call is not reached; the panel and alternate cure calls are.')
add('  - pkgSJF',' Today not reached: SJ Re-ask? and its Build, Call and Pick are reached by no trigger.')
add('  - pkgCPR',' Today the rule stands in D4 Build and C4 Build as one sentence: "A close sentence that denies what your earlier rounds granted, or restores a link or a part you narrowed, conceded or dropped, contradicts your own record: your chain is broken by default, the system sends no request to correct it, and a later withdrawal does not undo it."')
add('  - pkgRCS',' Today shown by runs: 66 runs carry a stored cost, the newest among them. An OpenRouter reply that carries tokens and a cost of $0 is not taken as billed, and its cost comes from the price table. anon no longer holds EXECUTE on record_debate_row_tokens; postgres, service_role and lab_seat hold it. model_prices holds 15 rows, none with a NULL price.')
add('  - pkgAGK',' Today (b), (c) and (d) are no longer so. The refusal reads "% is not an active alternate seat (active=true, role=engine, seat<>mimo) with a family" and names no provider list; odv1_record_panel_substitution lists grok, and opus, sol62, qwen4max and glm with it; mimo is refused by name. Whether a run has seated grok as an alternate cannot be told from the record, because grok is also a panel seat.')
add('  - pkgECS',' Today shown: 119 stored rows read "NOT ASKED (code, pkgECS)".')
add('  - pkgEKR',' Today shown: 12 stored rows read "NOT ASKED (code, pkgEKR)".')
add('  - pkgPCQ',' Today the Build Independent Verdict half is not reached; the Panel Build half is.')
NEW=[
'- THE REMOVED-SEAT LINES OF ASK 550 CANNOT BE WRITTEN AS WIRED: Build Save Body runs before Alternate Merge, so its ASK 550 block and its line "AUDIT v36 PANEL SEAT LEFT UNFILLED" have nothing to read when they run.',
'- THE ROW CAP OF Init with Guards (§5): it keeps rows while it holds fewer than 40, and its five limits sum to 42.',
'- THREE RULES OF §15 ARE NOT KEPT BY THE LIVE CODE: node references built at run time stand in the main workflow and the Shared Library; the write script of Revisions 17 and 18 makes no header check before it writes; block comments stand in many Code nodes of the main workflow and in the child\'s library readers.',
'- 41 NODES OF THE MAIN WORKFLOW ARE REACHED BY NO TRIGGER, among them Build Independent Verdict, both Verdict Call nodes, Cure Build, Cure Call openrouter, Cure Normalize, Cure Check, SJ Re-ask? with its Build, Call and Pick, the six Anticheat nodes, the seven Lazy Accept SJ nodes, the three FUM Cure nodes and the Diagnostic path. §1 still says that a single judge gives a second opinion.',
]
k=ix('- OPEN LIMITS OF THE RULES WRITTEN AFTER s82')
out=b[:2]+[HEAD]+b[2:k]+NEW+b[k:]
T='\n'.join(out)
open(A+'part_17.0_draft2.md','w',newline='').write(T)
print('changed',len(changed),sorted(changed),'elements',len(out),'added at',2,list(range(k+1,k+1+len(NEW))))
print(hashlib.md5(T.encode()).hexdigest(),len(T),'dash',B.count('—'),T.count('—'))
