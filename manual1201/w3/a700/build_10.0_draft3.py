import re,hashlib,sys
B=open('../manual1201/hist/10.0_baseline_v339.md').read().split('\n')
L={i+1:B[i] for i in range(len(B))}
def rep(n,a,b,cnt=1):
    assert L[n].count(a)==cnt,(n,a,L[n].count(a))
    L[n]=L[n].replace(a,b)
drop=set()
def D(*r):
    for x in r:
        if isinstance(x,tuple): drop.update(range(x[0],x[1]+1))
        else: drop.add(x)
ST_U='Status: live and UNEXERCISED until a run.'
# ---- 3 JUDGE ORDER (Wall 12919 item 6: four stale statements) ----
rep(3,"the RESERVE is the fourth, unless it is time-removed (no reserve then).","the RESERVE is the first seat after the panel that is neither JFL-moved nor time-removed; if none is, there is no reserve (ASK 629).")
rep(3," The live order is the table; the rules of the drawing are in the entry JUDGE ORDER AND ALTERNATES, LIVE AS OF ASK 437; the order and panel lists in the entries between here and there record earlier states."," The live order is the table; the rules of the drawing are in the entry JUDGE ORDER AND ALTERNATES, LIVE AS OF ASK 437, in this section.")
rep(3,"the `glm` row is active, and `glm` is out of `odv1_record_panel_substitution`'s seat list.","the `glm` row is active, and `glm` is in `odv1_record_panel_substitution`'s seat list (`v_seats`; the entry RESERVE in this section).")
rep(3,"records a seated alternate whose `model_config` row is active, role engine, and provider openrouter, or provider xai with an `x-ai/` model (grok through the openrouter Alternate Call); G1, G-SAME, G2, G3, MiniMax and the model match still apply.","records a seated alternate whose `model_config` row is active with role engine and a family, and whose seat is not `mimo`; the function makes no test of the row's provider. G1, G-SAME, G2, G3, the MiniMax bar and the model match apply, and it takes one or two alternates in a call.")
rep(3,"The single judge (and so the synthesis and the diagnostic) is the first free seat that is not time-removed, not of a debater's family and not sonnet.","The single judge (and so the diagnostic) is the first free seat that is not time-removed, not of a debater's family and not sonnet; the synthesis is not drawn from the judge order and is called on the seat `deepseek_debate` (§7).")
# ---- 6-10 ASK 585 ----
D(7,10)
rep(8," A normal run is unchanged. Record Substitution, Format Markdown and Panel Tokens are not changed; the child is not changed.","")
rep(9," Not shown by a run: only a retry of a crashed execution takes the path. Shown offline on three cases (normal; Pass Accumulate not run; placeholder)."," Only a retry of a crashed execution takes the path. "+ST_U)
# ---- 11 PARALLEL JUDGES ----
rep(11,"Panel Judges Prep puts out one item per slot with a one-use nonce and without the request body.","Panel Judges Prep puts out one item per slot with a one-use nonce, the slot's provider family and no request body; its family list is `PALL` (deepseek, openai, gemini, grok, mimo, openrouter, anthropic, qwen, meta).")
rep(11,"Its Provider Route sends output 5 to Call openrouter and outputs 0 to 4 (the DeepSeek, OpenAI, Gemini, Grok and MiMo outputs) to Provider Removed Reply, which returns the error \"FAIL-CLOSED (ASK 460): panel slot <n> was routed to the removed direct provider <p>. Panel seats must resolve to openrouter.\" through Wrap and Store Reply, so the engine fails that slot at once (ASK 460, ASK 461). The route's index list stays aligned with Panel Judges Prep P1 and P23 and is not edited.","Its Provider Route sends each slot to the call of its own provider family, for every family in `PALL`; a slot whose provider is none of these goes to Provider Removed Reply, which returns a FAIL-CLOSED error through Wrap and Store Reply, so the engine fails that slot at once. The route's index list stays aligned with `PALL` of Panel Judges Prep and is not edited apart from it. The body built at the send carries the question-round text after the debate transcript, the wrapper only for an openrouter seat, the cache marks of an Anthropic seat and the `contents` form of a Gemini seat.")
# ---- 12 EARLY ALTERNATE ----
rep(12,"the alternate's reply is used only if the seat is in fact removed.","the alternate's reply is used only if the seat is in fact removed. The early call is made by the workflow WALL-2024 Early Alternate, which calls the alternate through the call of its own provider family (ODV1 Direct LLM Call for a direct provider).")
# ---- 13 RESERVE ----
rep(13,"the list holds qwen4max (ASK 594) and neon (ASK 623). A substitution with qwen4max or neon as the failed seat or the reserve is not shown by a run.","the list (`v_seats`, 21 seats; read the function for it) holds every seat of the judge order, `glm`, `luna` and `mimo` among others, and the order's own check refuses a seat the list does not name (THE JUDGE ORDER IS A TABLE in this section). Reserve Route sends a reserve of an openrouter seat to Panel Reserve openrouter and a reserve of any other provider to Panel Reserve direct (ODV1 Direct LLM Call); the readers of the reserve's reply know both nodes (`RESERVE_NODES`).")
# ---- 14 ALTERNATES ----
rep(14,"Alternate Merge then joins the rounds:","Alternate Merge 1 and R2 Alternate Merge keep what the Alt Gate Record and R2 Alt Gate Record steps left after a gate change was applied (`verdict_raw`, `verdict_tag`, the standings, the counts and `drv_uncured`), and a refused E-APPLY that the gate resolved is marked RECORD-ONLY, as on the panel path (§9). Alternate Merge then joins the rounds:")
# ---- 17 JFL ----
rep(17,"every counted UNCURED judge item in `debate_enforcer_log` becomes","every counted UNCURED judge item in `debate_enforcer_log`, whatever its rule (E-IMP included), becomes")
rep(17,"(trigger `jfl_from_log`, which never blocks the log write).","(trigger `jfl_from_log`, which never blocks the log write). An item is counted (`jfl_counted`) when its kind is cure or send_back, its status is UNCURED, its seat role is panel, reserve or alternate, its run token is a real run, and its reason does not say record-only, TRIAL, \"removes no seat\" or \"not counted\".")
# ---- 20 OUTCOME ----
rep(20,"`UNGRADED — REVIEW` (the stored value joins the words with a long dash, U+2014; match it exactly in SQL)","`UNGRADED` + U+2014 + `REVIEW` (the stored value joins the two words with a long dash, U+2014, with a space on each side; match it exactly in SQL)")
rep(20,"(`v_agree_from`, 2026-11-19 18:03:57Z)","(`v_agree_from`)")
rep(20,"(`v_505_from`, 2026-11-20 04:44:38Z)","(`v_505_from`)")
rep(20,"(ASK 505 C1, the operator's card \"Both sides (B)\")","(ASK 505 C1)")
rep(20,"STANDING GATE (ASK 505 C0; the operator, 22:29 CST 11-19: \"You can't with a PROP SUPPORTED by two or more judges\", corrected \"can't win\"; card \"Yes, always\"):","STANDING GATE (ASK 505 C0):")
rep(20," Size: function +920.","")
# ---- 23 heading ----
L[23]="- Rules below override earlier text in this section where they differ (find library lines by text):"
# ---- 25-32 pkgF3A ----
D(28)
rep(27,"A usable reply that the rules refuse (uncured items, guards) is not retried. At most one retry.","A usable reply that the rules refuse (uncured items, guards) is not retried, and a first reply that ended on its output limit (finish reason length) is not retried. At most one retry.")
rep(26," Before, there was no retry and the seat stayed unfilled, so the panel counted two judges.","")
L[32]="    - Cost: one more full alternate call when it fires. Other failure texts are not retried. "+ST_U
# ---- 33-84 pkgALT, pkgHYD, pkgMUS, pkgRME, pkgAGK: seat lists superseded; what still holds ----
D((34,84))
L[33]="\n".join([
"  - SEATS ADDED AS ALTERNATES AND DEBATERS (pkgALT, pkgHYD rev 2, pkgMUS rev 3; the seat lists and orders those packages wrote are replaced by the table `odv1_judge_order`, by JUDGE ORDER AND ALTERNATES, LIVE AS OF ASK 437 and by HAIKU IS OUT OF THE DEBATE ENGINE IN FULL; what still holds):",
"    - A seat's row comes first: Accept Build throws \"FAIL-CLOSED: Accept Build: seat \"<seat>\" has no ACTIVE model_config row.\" and no run starts, so a seat's `model_config` row is written and set active before the code that names the seat. A revert restores the code first and then sets the row inactive.",
"    - Provider: a seat is called through the call of the provider its `model_config` row names (the families of `PALL`, PARALLEL JUDGES in this section; the entry LAZY ACCEPT AND THE PROVIDER FAMILIES below).",
"    - Families: `FAM_PANEL` holds grok as xai; gemini, hydrogen, argon and neon as google; spark as meta. A Google debater keeps every Google seat off the seat list, a grok debater keeps grok off, and a meta debater keeps spark off.",
"    - Round 1 of the alternate step has no cap of its own: it offers one alternate to every removed seat. The cap of two stands in Second Alternate? (round 2) and in `odv1_record_panel_alternates`, which takes one or two alternates and raises for more.",
"    - SPARK AS A DEBATER: Init Seats `ENG` holds spark (mc spark), so spark can be named as challenger or defender. A debater is never its own alternate: Init Seats marks both debaters seated (seated[D.engine], seated[C.engine]) before it builds the free list, and `FAM_PANEL` keeps spark (meta) off the seat list when a meta model debates. Status: shown by runs.",
"    - QWEN 4 MAX AS A DEBATER: model_config seat qwen4max (`qwen/qwen4-max`, max_tokens 131,072, family qwen; the row is the home of these values); Init Seats `ENG` holds qwen4max (mc qwen4max), so it can be named as defender or challenger. In D3 Build and D4 Build, `__ZH` sends a defender's earlier rounds as history turns. Status: shown by a run.",
"    - NO EFFORT SETTING: no request to hydrogen, gemini, argon, neon or spark carries a reasoning field, on any call, debater or judge; each runs at the provider's default (§4, NO REASONING FIELD).",
"    - HYDROGEN AS A JUDGE: the hydrogen row holds max_tokens 131,072 (ASK 635; the row is the value's home). At the provider's default effort hydrogen has returned no complete verdict on a full judge body: under an output limit of 65,536 it returned no text as a panel judge (finish reason length; nearly all of its output tokens were reasoning). Whether it returns a verdict as a judge at 131,072 is not shown. "+ST_U,
"    - The reserve recorder `odv1_record_panel_substitution` keeps its own seat list; the reserve is not the alternate path.",
])
# ---- 85-91 pkgEAS ----
D(87,88,91)
rep(89,"(its own line keeps the stored replies with ALTB; Shared Library line 2415, shared with R2 Alternate Payloads, reads them; R2 has none, so R2 is unchanged)","(its own line keeps the stored replies with ALTB; the Shared Library line it shares with R2 Alternate Payloads reads them; R2 has none)")
rep(90," The n8n routing (an IF that routes item by item, a branch that ends at a false IF) is simulated offline; only a live run shows the paths ran. In a mixed case the early seat's cost is now read by Panel Tokens."," In a mixed case (one seat early, one called) Panel Tokens reads the early seat's cost. "+ST_U)
rep(90,"the second alternate round (R2) has no early path, as before. A stored reply is used only when its payload_sha matches the item's body, as before.","the second alternate round (R2) has no early path. A stored reply is used only when its payload_sha matches the item's body.")
# ---- 92-96 ASK 327 ----
D(96)
L[93]="  - `drv_removed` is a list of replaced seats by design and stays so; a seat that was removed and not replaced is stored in its own judgment row and shown by the view as \"not_counted\"."
# ---- 97-103 ASK 328 ----
D(98,101)
rep(99,"from __use328 (library line 3499);","from `__use328`;")
rep(99," The body is not changed (byte-identical)."," The request body is not changed.")
L[102]="  - Reasoning guard: the guard's scan refuses this text as written, because the line names reasoning and max_tokens; it stands by the operator's approved override, for the log text only."
rep(103," EXERCISED in run 37510: debate_enforcer_log holds the USAGE line for both failed hydrogen tries (\"USAGE: prompt=92421 completion=64000 reasoning=53087 finish=length max_tokens=64000\", and reasoning=61445 on the second)."," Status: shown by a run.")
# ---- 104-109 ASK 331 ----
D(105,108)
rep(106,"the AUDIT v38 line and the row read \"OPTION A (ASK 331): off the drv_uncured tally\".","the AUDIT v38 line and the row read \"OPTION A (ASK 331): off the drv_uncured tally\". Exception (E-LAY, §9): an enforced layer cure (pkgLAY) that comes back UNCURED sets `lay_gate`, and the item is sent once to the gate as kind LAYERS with `src:'E-LAY'`; pkgOPA skips an item with that source, so an E-LAY item left uncured at the gate adds 1 to `drv_uncured`.")
L[107]="  - A COUNTED uncured line that moves a count (for example CHALLENGER CONCEDED LINKS 0 to 1) removes the seat. A row marked record-only never counts."
rep(109," Not from the record: the send-back in-text check cannot be replayed (stored text is the text after the change), and applied status for gate rows was read from the stored reason words. The team's reading, from the v176 ASK 319 entry: ASK 319's pwf fix turns 40025 CURED, so 37281 is not itself a live case. Not measured on a run."," "+ST_U)
# ---- 110-118 ASK 437 ----
rep(112," Not shown by a run. A debater's seat,"," A debater's seat,")
L[113]="  - qwen4max (`qwen/qwen4-max`, family qwen) is a debater seat and also judges. No request to it carries a reasoning field."
rep(114," `JFAM_I`, `JFAM` and the three `__JFAM2` copies map glm_legal, qwen4max, hy4 and hy4_flash to openrouter, so each can be the single judge."," The call family of a seat (`JFAM_I` in Init Seats, `JFAM` in Resolve Seats and its copies) follows the provider of the seat's `model_config` row, with openrouter for a provider outside `PALL`.")
rep(116,"Removed by ASK 437 (the operator, 21:24 CST on 11-18: flash models and the named models out of debating, judging and the panel; at 21:51 CST he kept Gemini 3.8 Flash and Spark):","Removed by ASK 437:")
rep(116,"DeepSeek's debater refusal reads \"DeepSeek never debates (operator 21:24 CST 11-18): DeepSeek is out of debating, judging and the panel.\". Every `qualify_alternate` is refused: \"qualify_alternate is refused: MiniMax is out of debating, judging and the panel (operator 21:24 CST 11-18).\" That was MiniMax's only way in;","A debate that names deepseek as a debater is refused with a line that begins \"DeepSeek never debates\". Every `qualify_alternate` is refused with a line that begins \"qualify_alternate is refused: MiniMax is out of debating, judging and the panel\". That was MiniMax's only way in;")
D(117)
L[118]="  - Limits: qwen4max has one provider, so an outage there leaves only the alternate path. The 900 s rule applies to every judge. Status: shown by runs."
# ---- 119-125 ASK 593 ----
D(124)
L[125]="  - Status: shown by runs."
# ---- 126-135 ASK 591 ----
rep(135,"Limits: not shown by a run; its mark is the first run's \"[JUDGE ORDER v<n>\" line in review_notes. Neither","Limits: neither")
L[135]+=" Status: shown by runs."
# ---- 136-144 ASK 601 ----
rep(141," Each function holds its own copy of the same-model test; a change to the test in the engine must be made in both."," Each function holds its own copy of the same-model test; a change to the test in the engine must be made in both. The copy in `odv1_record_panel_alternates` drops any one of twelve leading vendor names (anthropic, openai, google, x-ai, xiaomi, deepseek, qwen, meta, z-ai, tencent, minimax, baidu) where the engine's test drops \"anthropic/\".")
D(143)
L[144]="  - Limits: `alt_dropped` lists only alternate-list seats, so a same-model seat dropped from the panel list is not listed there (as for a family drop); the LEFT OUT part of the JUDGE ORDER line names it with its reason. The models are read from three sources (the Accept Models rows; the active rows of `model_config_jfl`; `model_config`, all rows); a change to a seat's model must leave them agreeing. The single judge's draw is not tested for the same model; it leaves out sonnet by name. "+ST_U
# ---- 145-153 ASK 608 ----
rep(148,"the backup seat has no active OpenRouter row with a model and a token limit;","the backup seat has no active row with a model and a token limit;")
rep(149," Luna and glm are not in the judge order today, so no alternate is dropped by this today.","")
rep(151,"Not changed: the `deepseek` field","The `deepseek` field")
rep(151,"still takes the luna row","takes the luna row")
D(152)
L[153]="  - Limits: how glm reads the enforcer's rules against luna is not measured. A comment in the Shared Library still reads \"the enforcer model (seat luna)\". If the enforcer seat is ever put in the judge order, the Judge order page will still list it as an alternate, and the engine will not seat it. Status: shown by runs."
# ---- 154-163 ASK 623 ----
rep(155," The neon row is new. The hydrogen row is the row the alternate already read; it is not changed. The inactive row"," The inactive row")
rep(157,"(`JFAM_I` in Init Seats; `JFAM` in Resolve Seats, Build Synthesis, Build Independent Verdict and Build Diagnostic Prompt) hold neon as openrouter, as they hold hydrogen. Both seats stand in the table `odv1_judge_order` at the end of the alternate list. Either sits on the panel only when the operator moves it there on the Judge order page and saves. As alternates they can be offered a removed judge's seat with no save, after the alternates ahead of them in the list.","(`JFAM_I` in Init Seats; `JFAM` in Resolve Seats, Build Synthesis, Build Independent Verdict and Build Diagnostic Prompt) give both the family of their rows' provider. Each seat stands where the table `odv1_judge_order` puts it. A seat of the alternate list sits on the panel list only when the operator moves it there on the Judge order page and saves; as an alternate it can be offered a removed judge's seat with no save, after the alternates ahead of it in the list.")
rep(160,"holds neon (it already held hydrogen)","holds neon and hydrogen")
D(161,162)
L[163]="  - Limits: the limits of hydrogen as a judge stand (HYDROGEN AS A JUDGE in this section; §17). Status: hydrogen as a debater is shown by runs; neon in any role is live and UNEXERCISED until a run."
# ---- 164-173 ASK 611 ----
rep(164,"; no prompt text and no rule text is changed; where it differs","; where it differs")
D(172)
L[173]="  - Limits: Close Enforcer Resume and Close Enforcer Needed? still pass the close items on, one more copy each, and the judge webhook is still sent each whole body. That the lower load prevents an out-of-memory end of the judging is not shown. Status: shown by a run; the rebuild in Send Back Build and Late Gate Build is live and UNEXERCISED until a run."

# ======== DRAFT 2: W4 Wall 13126, 13129; W1 Wall 13118 ========
L[5]="- FLOW: Check Save -> Panel Build -> QR Trial? (when on: the question-round chain through QR Merge) -> Panel Judges Prep -> Panel Judges Parallel -> Panel Judges Wait -> Poll -> Done? (loops to Wait) -> Panel Judges Fetch -> Panel Judges Collect -> Panel Judge 1 Route -> Panel Judge 1 openrouter -> Panel Judge 2 Route -> Panel Judge 2 openrouter -> Panel Judge 3 Route -> Panel Judge 3 openrouter -> Panel Check -> Reserve Needed? (when on: Lazy Accept Reserve -> Reserve Build -> Reserve Route -> Panel Reserve direct or Panel Reserve openrouter) -> Panel Payloads -> Judge Contradiction -> Assume Check -> Panel Cure Needed? -> Panel Cure Check -> Enforcer and Judge Enforcer -> Send Back Build/Needed?/Record -> Reread Build/Needed?/Record -> Gate Build/Needed?/Record -> Alternate Needed? (when on: Get Early Alternate -> Alternate Build -> Alternate Calls? -> Lazy Accept Alt -> Alternate Call openrouter -> Alternate Payloads -> Alternate Cure) -> Alternate Merge Seat -> Alt Seated -> the alternate's own Judge Enforcer, Send Back, Reread and Gate steps -> Alternate Merge 1 -> Second Alternate? -> Second Alternate Needed? (when on: Library Sha -> Alternate Pass Call, the child workflow that holds the R2 chain -> Pass Accumulate -> Second Alternate?) -> Alternate Merge -> Dry? -> Record Substitution -> Record Alternates -> Write Judgment 1 -> 2 -> 3 -> Write Enforcer Log -> Derive Outcome -> Panel Done. Side branch: Panel Cure Check also feeds Lazy Accept Early Alt -> Early Alternate Build -> Early Alternate Start; Early Alternate Reply -> Early All? -> Alternate Payloads. Each Panel Judge Route is a switch of ten outputs: the nine provider families go to that slot's Panel Judge node (a Code node that hands on the stored reply; no HTTP call) and the tenth goes to Provider Removed Stop. R2 Alternate Build to R2 Alternate Merge are in the child workflow, not in the main one."
rep(11,"its family list is `PALL` (deepseek, openai, gemini, grok, mimo, openrouter, anthropic, qwen, meta).","its family list is `PALL` (deepseek, openai, gemini, grok, mimo, openrouter, anthropic, qwen, meta), and it throws \"FAIL-CLOSED: pkgPPJ judge <k> route index <ix> has no provider\" for a slot whose provider is not in the list, before any send.")
rep(11,"Its Provider Route sends each slot to the call of its own provider family, for every family in `PALL`; a slot whose provider is none of these goes to Provider Removed Reply, which returns a FAIL-CLOSED error through Wrap and Store Reply, so the engine fails that slot at once. The route's index list stays aligned with `PALL` of Panel Judges Prep and is not edited apart from it.","In that workflow Prepare PPJ Request reads google as gemini, xai or x-ai as grok and xiaomi as mimo, sets the route from its own list (`PPJ_ORDER`, the same nine in the same order), removes every reasoning, effort, reasoning_effort, thinking, thinkingConfig, thinkingBudget, thinking_budget and budget_tokens key from the body, normalises the model name for the family and cuts the cache key to 64 characters. Its Provider Route sends each slot to the HTTP call node of its own family (Call deepseek, openai, gemini, grok, mimo, openrouter, anthropic, qwen, meta). A slot whose provider is none of the nine, or whose request has no body, goes to Provider Removed Reply, which returns \"FAIL-CLOSED (REV13): panel slot <n> was routed to unknown provider <p>. Allowed: deepseek, openai, gemini, grok, mimo, openrouter, anthropic, qwen, meta.\" through Wrap and Store Reply, so the engine fails that slot at once; a missing body is reported as an unknown provider too. The route's index list stays aligned with `PALL` of Panel Judges Prep and is not edited apart from it.")
rep(12,"The early call is made by the workflow WALL-2024 Early Alternate, which calls the alternate through the call of its own provider family (ODV1 Direct LLM Call for a direct provider).","The early call is made by the workflow WALL-2024 Early Alternate, which has its own switch (Early Alt Route) and its own HTTP call node for each of the nine provider families, then Normalize, Shape and Record Early Alternate; it does not use ODV1 Direct LLM Call.")
rep(13,"Reserve Route sends a reserve of an openrouter seat to Panel Reserve openrouter and a reserve of any other provider to Panel Reserve direct (ODV1 Direct LLM Call); the readers of the reserve's reply know both nodes (`RESERVE_NODES`).","Reserve Route sends a reserve of an openrouter seat to Panel Reserve openrouter (an HTTP call), a reserve of any of the other eight families to Panel Reserve direct (a call of the workflow ODV1 Direct LLM Call) and any other provider to Provider Removed Stop; the readers of the reserve's reply know both nodes (`RESERVE_NODES`).")
rep(14,"Second Alternate? sends that seat once more through the R2 chain (a copy of the first round's chain; G5 refuses a model tried in the first round; no early start).","Second Alternate? sends that seat through the R2 chain, which is in the child workflow and is reached by Alternate Pass Call (a copy of the first round's chain; G5 refuses a model tried in the first round; no early start). Pass Accumulate returns to Second Alternate?, and up to three such passes run (`__CAP` 3), each while a removed seat is unfilled, fewer than two alternates sit and the free pool holds a model; a pass takes at most as many seats as two less the alternates seated. The free pool leaves out a debater's model, a model of a debater's family (both debaters Anthropic excepted), a model already on the panel and a model already tried, except the pkgF3A retry model.")
rep(27,"and a first reply that ended on its output limit (finish reason length) is not retried.","and a first reply whose finish reason is length, max_tokens or model_context_window_exceeded is not retried.")
L[31]="    - The passes after round 1 are those of SECOND ROUND in the entry ALTERNATES (up to three)."
x=L[33]
def r33(a,b):
    global x
    assert x.count(a)==1,(a,x.count(a)); x=x.replace(a,b)
r33("and no run starts, so a seat's","and no run starts. It makes this test for every seat it does not filter out, before the lazy-accept order is built, so a seat that would not be asked at the start still fails the run closed at the start. So a seat's")
r33("    - Families: `FAM_PANEL` holds grok as xai; gemini, hydrogen, argon and neon as google; spark as meta. A Google debater keeps every Google seat off the seat list, a grok debater keeps grok off, and a meta debater keeps spark off.","    - Families: `FAM_PANEL` holds chatgpt, sol, sol62 and luna as openai; sonnet, claude and opus as anthropic; gemini, hydrogen, argon and neon as google; grok as xai; spark and ember as meta; glm and glm_legal as zhipu; qwen and qwen4max as qwen; hy4 and hy4_flash as tencent; ernie as baidu. A debater of a family keeps every seat of that family off the seat list (the Claude exception of JUDGE ORDER stands).")
r33("Init Seats `ENG` holds qwen4max (mc qwen4max), so it can be named as defender or challenger. In D3 Build and D4 Build, `__ZH` sends a defender's earlier rounds as history turns. Status: shown by a run.","Init Seats `ENG` holds qwen4max (mc qwen4max), so it can be named as defender or challenger. In D3 Build and D4 Build, `__ZH` sends a defender's earlier rounds as history turns. Status: shown by runs.")
r33("At the provider's default effort hydrogen has returned no complete verdict on a full judge body: under an output limit of 65,536 it returned no text as a panel judge (finish reason length; nearly all of its output tokens were reasoning). Whether it returns a verdict as a judge at 131,072 is not shown. "+ST_U,"Hydrogen has judged with a complete verdict in stored runs. In one run, under an output limit of 65,536, it returned no text as a panel judge (finish reason length; nearly all of its output tokens were reasoning). Status: a hydrogen judgment at 131,072 is live and UNEXERCISED until a run.")
L[33]=x
rep(89,"the rest to Alternate Call openrouter.","the rest to Alternate Call openrouter (despite its name, a call of the workflow ODV1 Direct LLM Call for every provider family).")
rep(103," Status: shown by a run."," Status: shown by runs.")
L[144]=L[144].replace(ST_U,"Status: the same-model drop is shown by a run; the case of claude against another Anthropic model is live and UNEXERCISED until a run.")
rep(147,"`RS.enforcer` is {seat, api_model, max_tokens} of the backup seat","`RS.enforcer` is {seat, fam, api_model, max_tokens} of the backup seat")
L[151]="  - The `deepseek` field (Build Independent Verdict, Build Diagnostic Prompt) does not follow the enforcer seat: it is {api_model, max_tokens} of the `deepseek` model entry, else of the `deepseek_debate` row. Ruling 537 names the enforcer only."
L[153]=L[153].replace("Status: shown by runs.","Status: the luna branch is shown by runs; the backup seat has never enforced and is live and UNEXERCISED until a run.")
L[173]=L[173].replace("Status: shown by a run; the rebuild in Send Back Build and Late Gate Build is live and UNEXERCISED until a run.","Status: shown by a run.")
# ======== DRAFT 3: W1 Wall 13131 G1, G2, G3 ========
rep(14,"the pool holds a model not tried in the first round that passes G1 and G3","the pool holds a model not tried in the first round (the pkgF3A retry model excepted) that passes G1 and G3")
rep(14,"G5 refuses a model tried in the first round; no early start","G5 refuses a model tried in the first round, except the pkgF3A retry model; no early start")
rep(151,"else of the `deepseek_debate` row. Ruling 537","else of the `deepseek_debate` row, else the coded fallback 'deepseek-flash' with max_tokens 64000. Ruling 537")
assert L[173].count("Status: shown by a run.")==1
L[173]=L[173].replace("Status: shown by a run.","Status: shown by runs.")
NEW=[
"  - LAZY ACCEPT AND THE PROVIDER FAMILIES (Accept Build, the Lazy Accept nodes, ODV1 Direct LLM Call, WALL-2024 Early Alternate, ODV1 Alternate Pass; where it differs from any entry above in this section, this rule is right):",
"    - Lazy accept: when `lazy_accept !== false` (the default), Accept Build orders the seats (seats neither moved nor alternates first, then moved seats, then alternates) and asks the first 3 to accept the posture; a seat not asked then is asked only if it is reached, before it judges: the single judge (Lazy Accept SJ), the reserve (Lazy Accept Reserve), the first two alternate candidates when the early alternate runs (Lazy Accept Early Alt), an alternate before Alternate Pass Call (Lazy Accept Alt) and, in the child, a second-round alternate (R2 Lazy Accept Alt).",
"    - Provider families: a seat is called through the provider its `model_config` row names. The engine knows nine families (deepseek, openai, gemini, grok, mimo, openrouter, anthropic, qwen, meta): google is read as gemini, xai or x-ai as grok, xiaomi as mimo, and any other provider, or a seat with no row, as openrouter. The panel call is made by the HTTP nodes of the WALL-2024 Panel Judge Call workflow and the early alternate by the HTTP nodes of WALL-2024 Early Alternate, one node for each family. Panel Reserve direct, Alternate Call openrouter, the Lazy Accept calls and the child's R2 Alternate Call openrouter call the workflow ODV1 Direct LLM Call.",
"    - "+ST_U.replace('Status: live and UNEXERCISED until a run.','Status: shown by runs.'),
]
out=[]
for i in range(1,len(B)+1):
    if i in drop: continue
    out.append(L[i])
    if i==173: out.extend(NEW)
txt='\n'.join(out)
assert txt.startswith('\n## 10. The panel\n') and txt.endswith('\n')
body=txt[1:-1]
bad=[m for m in ['—','–','Why:','Shown offline','WALL-','Size:','11-18','11-19','2026-','first-run check','grade plan'] if m in body]
print('flags:',bad)
n=sys.argv[1] if len(sys.argv)>1 else '1'
open(f'part_10.0_draft{n}.md','w').write(body)
print(len(body),hashlib.md5(body.encode()).hexdigest(), len(body.split('\n')),'lines; stored',len(txt),hashlib.md5(txt.encode()).hexdigest())
