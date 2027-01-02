# Debate simulator: manual

**This is a template: a starting point.** It is a working copy of the live debate in which you decide what goes in. Copy it, change it, and make it do what your question needs. If it lacks something, build that into your copy; you need no leave for that.

**Anything can be plugged in anywhere, and any part of the live debate can be tested.** Each reply in a debate comes through one door in `sim.mts`. At that door you may put a made reply, a stored live reply, your own words, a fault, or a real model of any vendor. So any situation seen live can be made again here, and any that has not happened yet can be made first.

**Have an idea to improve the template? Send it to Worker_E (seat 3), who is responsible for it.** Any model may, at any time, however small the idea. Post it on the Wall, root 20155, with the words `TEMPLATE IMPROVEMENT` in the first line: what you wanted to do, what stood in the way, and the change you made or propose. If you built it in your copy, name the branch and the commit. Each idea is written into `IMPROVEMENTS.md` in this folder with its sender and its answer, so that none is lost.

**Use data before you use a model.** First the recycled words of a stored debate, then data you write yourself, and a real model only where neither can answer. It keeps the cost at or near nothing, and it takes the variation out: see “Data first, a model only when needed”. A run with a model that costs up to $1.50 in all needs no approval of the operator; a dearer one does.

**Who may be asked, in the words of the operator (1 January 2027):** “The only models you need to call is the model that’s outputting the error or processing the error, either or. That’s it. Everything else can be simulated from synthetic data or directly from the transcript.” So: first look whether a stored debate already holds the answer; if it does, nothing is paid for. If it does not, ONE model is asked, in one place. `--pay` refuses anything else: see “Who may be asked”.

A simulation is never a debate. Every result says `SIMULATION, NOT A LIVE DEBATE`. It has no road to the live database, and it writes only in this folder.

## What it can do

### Five ways to put something in

| You want | Write in the situation | Example |
|---|---|---|
| a decision: a grade, an answer, a finding | `values` | `"judges": {"spark": {"P1": "DEFENDER_LINK_BROKEN"}}` |
| a whole reply in your own words, at any call | `plug` | `[{"stage": "WAVE_BJ_OVERSIGHT_FINAL", "seat": "ember11", "reply": { ... }}]`, made by `take_reply.py`, see “A whole reply by hand” |
| what a live debate really said | `recorded`, `recorded_dashboard`, `start.material` | `stored_12-25_1329` |
| a call that goes wrong | `faults` | `[{"stage": "PANEL_JUDGING", "seat": "spark", "kind": "refused", "code": 429}]` |
| a real model, at any call | `models` | `[{"stage": "PANEL_JUDGING", "seat": "spark", "fam": "minimax", "model": "minimax/minimax-m4"}]` |

And around the replies: words changed in a round (`start.edits`), a debate you wrote yourself (`start.made`), any field of the record (`start.state`), any setting on or off (`switches`), any version of the engine (`--engine`), a change of code that no branch holds (`--patch`), words changed on a page before a model reads it (`edits` in a slot of `models`).

**When two of these fit the same call**, the first of this order answers: a fault `late` or `refused`, then `models`, `plug`, `recorded`, `values`. So in a stored debate a `plug` takes the place of the stored reply, and `values` fill only a call for which that debate stored none, when `"recorded_else": "made"` is set. To change what a judge said in a stored debate, use `plug`, not `values`.

`stage` is the name of the call and `seat` the role that answers. Leave `seat` out and the entry fits every seat at that stage. You need not guess the names: play the situation once, free, and read the file names in `runs/<name>__<commit>/pages/`. In `faults`, `plug` and `models`, `stage` is a regular expression that must fit the WHOLE name: `PANEL_JUDGING_CALL2` does not reach `PANEL_JUDGING_CALL2_PART1`, `PANEL_JUDGING_CALL2.*` reaches both. Spark gets its second call in one piece, Sol and ChatGPT in parts. Without `time` the entry holds for every call of that name; `"time": 1` holds for the first alone, so the engine’s own second try then gets a good reply.

**Begin with `situations/start_here.json`.** It is the smallest whole situation:

```json
{"name": "start_here", "about": "...", "engine": "c1be5ccad",
 "start": {"material": "start_2026-12-27_0656.json.gz", "step": "PANEL_BUILD"},
 "values": {"judges": {"all": {"links": "STANDS", "answers": "MEETS", "collisions": "UNDERDETERMINED"}},
            "enforcer": {"links": "STANDS", "answers": "MEETS", "collisions": "UNDERDETERMINED"}}}
```

`engine` is any commit of the engine; the live one stands in the newest go-live post on the Wall. Without the Wall, take the commit of a kept situation (`grep -h engine situations/*.json | sort | uniq -c`); `git cat-file -t <commit>` prints `commit` when your copy of git holds it. `material` is a file of `material/`: `ls material/start_*` lists the thirteen stored debates by date and hour.

### Every part of the live debate, and how to reach it

Start at the step named, or at an earlier one; everything before it is given, everything after it is played. `stop` names the step to stop before.

| Part of the debate | Start at | Its calls (`stage`) | Set its answer with | A situation to copy |
|---|---|---|---|---|
| Agreements of judges, enforcers, readers, debaters, writer | `INIT_SEATS` | `ACCEPT_POSTURE`, `ACCEPT_..._POSTURE` | `plug`; `sign_again` | `whole_debate` |
| Rounds 1 to 4 of either debater, and a round sent back | `INIT_SEATS`, or `ROUND_C1` to `ROUND_C4`, `ROUND_D1` to `ROUND_D4` | `ROUND_D1` ... `ROUND_C4`; sent back: `ROUND_D3B` | `values.debaters`; `start.edits`; `plug` | `whole_debate`, `oracle_challenges`, `charge_sides_changed`; a real debater: `model_link_round_sonnet55` |
| Keystone declared, approved, refused, frozen | `INIT_SEATS` | `KEYSTONE_LINE`, `KEYSTONE_APPROVAL` | `values.debaters.<side>.keystone`, `values.dashboard` | `frozen_no_answer_defender`, `frozen_null_testimony_defender` |
| Grants and assumptions after Rounds 2 and 3 | `MID_DEBATE_GRANTS_R2`, `_R3` | `MID_DEBATE_GRANTS_R2`, `ASSUME_CHECK_R2`, `ASSUME_CHECK` | `values.dashboard` | `whole_debate` |
| Readers of bad testimony, Rounds 2 to 4 | `PHASE2_READINGS_R2_STEP1`, `_R3_STEP1`, `BAD_TESTIMONY_DASHBOARD` | `BAD_TESTIMONY_P1_...` to `P5_...` | `values.dashboard.entries`, `responses` | `bad_testimony_counts`, `dashboard_12-25` |
| A step taken back; a line laid again | `BAD_TESTIMONY_DASHBOARD` | `STEP_TAKEN_BACK_...` | `"taken CHALLENGER 11"` | `step_again_after_closes_12-27` |
| Sort of the facts; lines against a keystone | `BAD_TESTIMONY_DASHBOARD` | `ORDER7_SORT_...`, `ORDER7_KEYSTONE_...`, `KEYSTONE_ROUNDS_WHOLE_...` | `facts`, `keystone_lines` | `dashboard_12-25_fact_sorted_other` |
| Forfeit check | `INIT_SEATS` or a Round 4 step | `FORFEIT_CHECK_R4` | `"forfeit F1"` | the `step_` situations |
| Closing check, both sides | `SYNTHESIS` | `CLOSE_ENFORCER`, `..._COPY2`, `CLOSE_ENFORCER_CHAL` | `closings` | `step_again_after_closes_12-27` |
| Summary writer | `SYNTHESIS` | `SYNTHESIS` | `plug` | `step_again_after_closes_12-27` |
| A judge's first call, and its return | `PANEL_BUILD` | `PANEL_JUDGING`, `PANEL_CALL1_SENDBACK...` | `values.judges` | `first_panel`; paid: `first_call_12-30_0712_terra` |
| A judge's second call, whole or in parts, a part cut short | `PANEL_BUILD` | `PANEL_JUDGING_CALL2`, `..._PART1`, `..._SHORT` | `values.judges`, `faults` | `stored_12-28_1901` |
| A sheet corrected, or finished late | `PANEL_BUILD` | `PANEL_CURING_STEP2_RETRY`, `PANEL_UNFINISHED_SHEET` | `leave_out`, `corrects V5`, `plug` | `stored_12-28_1901` |
| Audit of each judge, and its answer to a violation | `PANEL_BUILD` | `PANEL_P6_AUDIT_GLM`, `_LUNA`, `PANEL_V2_VIOLATION_REPLY` | `plug`, `values.judges` | `stored_12-28_1901` |
| Layers asked for; second judging | `PANEL_BUILD` | `PANEL_LAYERS_SENDBACK` | `test D3`, `footing asked D3` | `circular_test_never_shown` |
| An override of a concession | `PANEL_BUILD` | `..._OVERRIDE_CHECK_ASK`, `PANEL_APPROVED_GROUND` | `concede C4`, `approvers` | `override_approved`, `override_refused` |
| A judge that never answers; the reserve judge | `PANEL_BUILD` | `ACCEPT_POSTURE`, `RESERVE_JUDGING` (the step is `PANEL_RESERVE_SUB`) | `faults` | `judge_lost_first_call`, `judge_lost_second_call` |
| Alternate judges | `PANEL_BUILD` | `ALTERNATE_PASS_1`, `_2`, `..._CALL2` | `leave_out` with `faults` | `alternate_refused` |
| Central Enforcer | `PANEL_BUILD` | `WAVE_BJ_CENTRAL_ENFORCER`, `..._UNDECIDED_RETURN` | `values.enforcer` | `stored_12-25_1329` |
| Reconsideration of a judge | `PANEL_BUILD` | `WAVE_BJ_RECONSIDERATION`, `..._OWN_SENDBACK`, `..._RESULT_AGAIN` | `reconsider P1`, `regrade P7`, `alarm P9` | `alarm_own_change` |
| Final Oversight, and the judge's answer to a veto | `PANEL_BUILD` | `WAVE_BJ_OVERSIGHT_FINAL`, `PANEL_OVERSIGHT_ANSWERS` | `values.oversight`, `after oversight V8` | `stored_12-25_1329`; paid: `oversight_answer_12-25_1329_spark_control` |
| Count and result | `PANEL_BUILD` | none, it is code | the grades | any; `winner.mts` |
| Exit interview | `PANEL_BUILD` | `PANEL_EXIT_INTERVIEW` | `plug` | any that runs to its end |
| The save | `PANEL_BUILD` | none, it is code | `save` | `with_the_save` |

**How this table was proved (30 December, on the live version c1be5ccad):** the situations were played and the steps and calls read from their results. A whole debate was then planned with a real model at every slot (`"models": [{"stage": ".*"}]`, `--plan`): all 77 calls were taken and priced, and nothing was sent.

**Steps that the live debate passes by today.** Three have a situation:

- `QR_ROUND`, the question of the judges to each debater: `question_round`. It needs `enable_qr`. See “The question round” in part 4. **On 4cae46c60 the questions are asked and answered, and the engine then drops them: they do not reach the judges.** The test change `question_round_heading` shows it mended.
- `FACTUAL_APPEAL`: `factual_appeal`. It needs `enableFactualAppeal`. The step is entered; no error is laid, so no judge is asked.
- `PANEL_TEMP_LAYER_STATEMENTS`: `layers_left_out`. It needs `JUDGES_LAYERS_RULE_ENABLED` off. With that rule on, as live, `PANEL_LAYERS_SENDBACK` asked first in each play so far.

The rest have none yet:

- `PANEL_STATEMENT_RETRY` and `PANEL_DASHBOARD_SIGNOFF_RETRY` belong to the older form in which a judge gives one sheet in one call. With `BAD_TESTIMONY_VIOLATIONS_ENABLED` or `BAD_TESTIMONY_STATEMENT_HELD_ENABLED` on, as live, the engine goes to `PANEL_P6_AUDIT` instead. The made replies do not know the one-sheet form, so plug a whole sheet for each judge.
- `REREAD_AND_GATE`, `LATE_GATE`, `ALT_FUM` and `ALT_ENFORCE` to `ALT_LATE_GATE` belong to the older panel, by the reading of the code. The stored debates since 12-20 hold no call of that panel's gate.
- `EARLY_ALTERNATE` needs the flag `early_alternate`, and by the reading of the code it too lies on the road of the older panel.

To test one of these, bring it about with `values`, `faults`, `start.state` or `start.step`, plug the reply that the simulator names, and send the situation to Worker_E.

### Recipe: make a live situation again

1. Take the debate from `material/`; if it is not there, make it (part 7).
2. Copy its `stored_...` situation. Play it. It must end as the debate ended live.
3. Find the call you ask about in `pages/`: the page as sent, and the reply under it.
4. Change one thing there: a grade, a word of a round, a whole reply, a fault, the version, or the model that answers.
5. Play again, and set both runs side by side with `compare.mts`.

### Recipe: test a judge's rule against the judge

This shows whether a rule works, and it needs no live debate.

1. Write links whose right grade is known from the rule and the rows alone: at least one that must fail and one that must stand. Write each again with the seats exchanged and nothing else changed, so that a difference by seat shows. `known_links.py` writes such debates whole, four of them, from a few lines; copy it and put your own links and verses in. For a debate that was really held, `python3 -I exchange_seats.py <start file> <name>` writes the same words with the seats exchanged, and `check_exchange.py` stops unless every press stands on the same link with the same verses; the `fit_..._turned` situations show how it is named, with the seat of the Oracle under `start.state`. It was found true on four debates; 12-28 19:01 fails the check and is not used. The engine reads presses in [DR2] and in [CR3] by two readers that ask for different forms: in [DR2] an item that names no link is dropped.
2. Put them into a debate with `start.made` or `start.edits`. Take a matter other than those of our debates, so that no wording helps the judge.
3. A second seat reads the links and writes the right grades **before** the first call (`key`).
4. Seat the real judge at `PANEL_JUDGING` under `models`. All other replies stay made. `--plan` gives the price; `--pay` sends.
5. Ask the same page more than once (`first_call_many.sh`). A rule works when each known link gets its known grade each time. Report every wrong answer with its words.
6. Do the same on the live version. The difference is what your change did.

### Recipe: seat any model

Copy a slot from the table of five ways and name `fam` and `model`. The key is read from the environment by its name; its value is never printed.

| `fam` | Name of the key |
|---|---|
| `openai` | `OPENAI_API_KEY` |
| `anthropic` | `SIM_ANTHROPIC_KEY` |
| `gemini` | `GEMINI_API_KEY` or `GOOGLE_API_KEY` |
| `meta` | `META_API_KEY` or `META_API` |
| `deepseek` | `DEEPSEEK_API_KEY` |
| `mimo` | `MIMO_API_KEY` or `XIAOMI_API_KEY` |
| `zai` | `ZAI_API_KEY` or `Z_AI_API_KEY` |
| `minimax` | `MINIMAX_API_KEY` or `MiniMax_API` |

A key added to the environment reaches sessions started afterwards. Another vendor is one more entry in `KEYS` in `lib/models.mts`, if the engine has a road to it. A model without a price in the dated list is not called; add its price first. The dated list is `prices` in `material/words.json.gz`; the names in it are the names to write in `model`: `python3 -I -c "import gzip,json;print(sorted(p['model'] for p in json.load(gzip.open('material/words.json.gz'))['prices']))"`. The part before a `/` does not count in that search; write the name as the engine writes it, `minimax/minimax-m4` for MiniMax; the engine sends that and `minimax-m4` to the vendor alike, as `MiniMax-M4`. `--plan` needs no key of a vendor; only `--pay` does.

### Where to change your copy

| To change | File |
|---|---|
| the door itself: a new field of a situation, a new fault, a new kind of plug | `sim.mts` |
| what a made judge, enforcer or oversight says | `lib/responders.mts` |
| what a made debater says | `lib/debaters.mts` |
| what the readers between the rounds and the panel say | `lib/admins.mts` |
| vendors, keys, the most a run may spend | `lib/models.mts` |
| verses and words | `lib/data.mts`, `add_words.mts` |
| the save | `lib/testdb.mts` |
| what must hold before a paid page is sent | `lib/paid_check.mts` |

After a change to the simulator itself run `check.mts`. How to copy: part 7. In your copy, too, these stay: the budget and the order of `--pay`, vendor keys direct, no road to the live database, and no corpus on a plain debater's or a judge's page.

## Data first, a model only when needed

**Always start with data you plug in yourself.** It costs nothing, it answers in seconds, and you decide what goes in. Call a model, Anthropic's or any other, only when the question cannot be answered without one.

**The words of a stored debate also take the variation out.** In a live debate the debaters and the judges write something else each time, so when a result changes you cannot tell whether your change did it or the new words did. Play the same stored words on the old version and on the new one: what then differs comes from your change. Where one real judge is plugged in, all else stays fixed and only that judge can vary, so ask it on both versions with the same input, and take one answer as one answer, not as proof.

**A stored sheet on a newer engine: look for made words before you trust it.** A newer engine may cut the sheet in other parts or send back a line that live did not, and with `"recorded_else": "made"` a made reply then takes the place of the judge's own words. After the first free play read the names in `pages/`: a `_SHORT` or a send-back that the stored debate does not have is the sign. Lay the judge's own stored items there with `plug`, as `situations/grant_footing_12-28_1901_chatgpt_free.json` does.

Take the first step that answers your question:

1. **A stored debate.** Use the words the debaters, judges and enforcers really wrote: `recorded`, or `start.material` with the step you need.
2. **A stored debate with one thing changed.** Put another answer, grade or reply in one place, and leave the rest as it was: `start.edits`, `values`, `plug`.
3. **Data you write yourself.** Any answer, press, sheet or whole debate you want to see played: `values.debaters`, `plug`.
4. **One model, in one place.** Only here is anything paid for. All the rest stays plugged in.

| Your question | What you need |
|---|---|
| What does the engine do with this answer, grade or reply? | plugged data |
| What becomes of the link and the result if this answer is graded as meeting the press, or as missing it? | plugged data, the grade too |
| Is a repair, a rule or a count right? | plugged data |
| How would a real judge grade this answer? | plugged answers, and one judge as the only model |
| Will a model obey new words on its page, or write a better answer by itself? | that one model; or wait for the next live debate, which shows it at no extra cost |

**Practice for the Oracle** follows the same order. Take a press where its answer was weak in a stored debate, put a better answer there, written from the sights and conclusions, and play on with the grade you want to see. The engine counts the grade; it does not weigh the answer. Whether the new answer is better is read by a person against the rows, or asked of one judge. The Oracle itself is called only to learn whether it would write that answer on its own.

Before you ask for a paid run, say in one sentence why plugged data cannot answer the question. If you cannot, plug the data in.

### Who may be asked

1. **Search the stored replies first.** The same question, or the same sentence, has often been put to the same model in a live debate. Read those replies (`debate_enforcer_log`, `debate_checkpoints`, or `material/`). If they answer, stop: nothing is paid for.
2. **Then one model only:** the one that puts out the error, or the one that processes it. Every other reply is stored or made, also those of the steps before and after it.
3. **The situation says so**, or `--pay` sends nothing: each entry under `models` names its `seat`, all name the same one, and the situation holds

   `"paid": {"error_at": "ASSUME_CHECK/sol62", "stored": "which stored replies were looked at, and why they do not answer"}`

   `--plan` says beforehand whether `--pay` would be refused.

**The case that made this a guard.** On 1 January 2027 a test of six calls to three models, about $0.60, was planned to learn how “Mary is of the seed of David” would be graded and whether the keystone would then be conceded. Two stored debates already held that very sentence, put to the same models: NOT STATED by both readers, sorted alike by both, the keystone conceded in both. The test was not needed.

Plugged data shows what the engine does. It never shows what a model would do: say which of the two you tested.

## 1. Quick start

**Every `.mts` command below is started with `node --experimental-strip-types --no-warnings` before it**, as in the first example; the table leaves it out to stay short. Where a command asks for a run, give the name of its folder in `runs/`, `<name>__<commit, 9 letters>`; `compare.mts` takes it with or without `runs/`, `take_reply.py` needs `runs/`.

Node 22 or later, and git. Nothing to install, except for `with_the_save` and `whole_debate`, which play the save: once, in this folder, `npm ci --ignore-scripts`. **Every command in this manual is given from inside the folder `debate_simulator`:** `cd debate_simulator` first. On Windows write `python` where it says `python3`.

```
node --experimental-strip-types --no-warnings sim.mts situations/first_panel.json --quiet
```

| Command | What it does |
|---|---|
| `sim.mts <situation> [--engine <commit>] [--quiet] [--exact] [--patch <name>] [--switches A=true,B=false]` | plays one situation, free |
| `sim.mts <situation> --plan` | the same, and prints the price of every call to a real model; sends nothing |
| `sim.mts <situation> --pay` | sends those calls, after the plan has passed |
| `python3 -I read_round.py <file in material> [<round> [<words>]]` | prints a round of a stored debate, to copy words for `start.edits` or a quotation; without a round, the list of rounds |
| `python3 -I take_reply.py <folder in runs> <stage> <seat> <situation> <new file> [--set <field>=<words>]` | copies a reply that the engine accepted into `plug`, with your words in it |
| `compare.mts <run A> <run B>` | old against new: each decision and each page that differs |
| `set.mts <old commit> <new commit> [part of a name] [--on NAME=true]` | plays every kept situation on both versions, about four minutes, and prints which are the same and which differ. Run it after each repair. With `--on`, one commit may be set beside itself, the setting off and on. A play under `--switches` or `--on` has its own folder, `<name>__<commit>_sw<mark of the settings>` |
| `python3 -I replay_stored.py <old commit> <new commit> [--keep]` | **all thirteen stored debates on two versions, about three minutes**: prints each winner, standing, link, press, answer check, call and enforcer line that moves. `--keep` reads the old version from its last play. It starts after the closes, so a change in the rounds, the close check or the summary is not reached: test that function by itself on the stored rounds, and say so |
| `gate.mts <live commit> <new commit> [--words <file>] [--on NAME=true] [--part <name>] [--no-tests]` | **the gate: no version goes to the operator before it.** Every kept situation and stored live debate to its end, the corrections refused, each changed sentence on a page against the file of old and new words, type errors, the test set. Writes `reports/gate/`, ends PASS, FAIL or PARTIAL. Needs `npm ci --ignore-scripts` once It also runs the direct cases (`ground_cases`, `break_cases`, `frozen_cases`, `keystone_lines`) on both versions, as a report: a person reads whether a case newly unmet can change the result of a debate |
| `frozen_cases.mts <commit>` | the frozen keystone: every case for both sides, no debate, no model, about two seconds |
| `keystone_lines.mts <commit>` | the real keystone claims of the stored debates in every way a debater has written the footing, 272 lines, a second: each claim must be read whole, and the same line typed again must read SAME |
| `seat_prompts.mts <old> <new> --only defender`, `challenger`, `plain_defender` or `plain_challenger` | whose prompt a change moves: each seat of the Oracle has its own, so a change named for one seat that moves the other, or a plain seat, ends with FAIL. From 45d86362a on it reads the added texts of each seat out of that seat's own file, the notes on a returned round and the page on the keystone line included; against an older engine it says that those two are not compared. Everything is built under the settings of `material/live_settings.json`: a comparison run without them can call two texts equal that differ on the live site. With one commit alone it prints how much the two Oracle prompts still share and which texts both read. Seconds |
| `check_ids.mts <commit>` | whether an answer check comes back under the id of its verse and of its own side, both seats; the stored sheets first, then ten made cases. Seconds |
| `keystone_question.mts <commit> --plan` | the price of asking the live Central Enforcer about keystone lines; `--pay` sends it, only on a release |
| `known_bad.mts <good version>` | the proof that the simulator catches a fault: the good version must meet `expected.must`, the version named under `known_bad` must miss it |
| `report.mts <run> [<live run>]` | one page in plain words for the operator, written into the folder of the run. A reply made up for a test is marked MADE UP |
| `check.mts [part of a name]` | proves the simulator true: it plays two live debates (12-26 08:49 on 41b6c6bc0, 12-27 06:56 on a66f18d1f) with the replies they stored, and sets 89 pages beside the live ones, letter for letter |
| `add_words.mts <rows> <name>` | adds verses and words to the simulator's own data (part 4, a debate written by hand) |
| `bullet_cases.mts <commit>` | a second: the reason of a reader that stands in the round as a list (dash, number), on both seats, with the near cases that must stay refused |
| `reason_cases.mts <commit>` | the reason a reader quotes for a circular line, made of several sentences of one block (Run 93, BUG-TS93-2), both seats |
| `python3 -I trace_breaks.py` | a second: every break that a judge wrote in the stored live debates, the grade at each later step, and the words of the Central Enforcer and Final Oversight |
| `bash first_call_many.sh <situation> <commit> <from> <to>` | **PAID**: the first call of one judge asked again on the same page, each answer kept once; it shows whether a rule is applied steadily. Print the price with `--plan` first. An answer stored earlier counts when its page is the same letter for letter |
| `old_rules.mts <material> --plan\|--pay <run name>` | **PAID with --pay**: the judges' rules of 12-18 put to Terra 6.1 on a later stored debate |
| `fill_weighed.mts <situation> <commit>` | fills `weighed` in the made reply on the presses, so that a test of the links carries no return on a press |
| `terra_sorts.mts <commit>` | puts Terra's own answers of the second sort test in the place of the made ones |
| `make_material.mts <record> <replies> <date_time>` | makes starting material and proof out of a stored debate (part 7) |

`--engine` plays the same situation on another version of the engine. A commit must be in your copy of git; if it is not, fetch its branch.

## 2. When to use it

| You changed | Do this | What the result shows |
|---|---|---|
| a rule, a label, a count, a parser | play the situations that reach it on the old and the new commit, then `compare.mts` | what the engine now decides |
| the order of steps, a repair, a retry | add the fault it mends under `faults` | whether the repair fires, and what it leaves |
| a prompt | as above; a model at that slot only if you must know whether it obeys the new words | without a model: the engine carries the new words and reads the reply. **Only with a model: that a model obeys them.** Say which of the two you tested |
| the save | add `"save": {"limit_ms": 8000}` to the situation; see `with_the_save` | whether the engine's own save goes through the live functions and triggers, what was stored, and the size of the record |

## 3. The test of one change, step by step

1. Commit the change on your branch. The simulator reads the engine out of git, so an edit that is not committed is not seen.
2. Choose or write the situation in which the change must act.
3. Play it on the version before: `--engine <old>`.
4. Play it on the version after: `--engine <new>`.
5. `compare.mts <name>__<old, 9 letters> <name>__<new, 9 letters>`.
6. Read every difference. One you did not expect is a finding.
7. Play `first_panel` on the new version too. It must still pass with nothing sent back.

Several runs may go side by side: each writes in its own folder. Four at a time suit a machine of four cores.

## 4. A situation: how to plug in values

A situation is one JSON file in `situations/`.

| Field | Meaning |
|---|---|
| `name`, `about` | its name, and in a sentence what it is for |
| `engine` | the commit it plays on, unless `--engine` says another |
| `start.material` | the file that gives what came before: rounds, verses served, signed agreements |
| `start.step` | the step where play begins, for example `PANEL_BUILD` |
| `start.state` | any field of the debate's record to set by hand before play |
| `start.edits` | words changed in a round before play: `[{"round":"CR3","find":"...","put":"..."}]`; see `escaped_quote` |
| `start.history` | a stored live debate, `live_debate_<date>.json.gz`: each debater then has its own earlier turns before it, page and round, as live; see `model_link_round_sonnet55` |
| `start.entries` | lines already entered as bad testimony; see `bad_testimony_counts` |
| `start.made` | a debate written by hand, a file in `material/`; see below |
| `stop` | the step to stop before |
| `values` | what each role decides |
| `faults` | replies that go wrong |
| `plug` | a whole reply written by hand |
| `recorded` | the replies a live debate stored, given again by the same seats. With `"recorded_else": "made"` a made reply stands in where that debate has none, and the result counts them. So one debate can be played on many versions with the judges' words held fixed: what then changes is the work of the engine. **A version that asks a judge for more than the debate stored gets a made reply, and a made reply left to itself writes "UNDERDETERMINED" over that judge's real grades: the change you see is then the simulator's. Give each judge its own final grades under `values.judges`, as every `stored_` situation does, and read `made_up` in `result.json` on both versions before you call a move the work of the engine**; see `collapse_12-25` and `all_undecided_12-27` |
| `expected` | what must come out: `{"by":"<seat>","rule":"<the rule or ruling it rests on>","result":"<in words>","must":["all C5 = NARROWED_SPARED","conceded = none","outcome = DEFENDER PREVAILS 3-0"]}`. Each line of `must` is `<judge, or all> <item> = <grade>`, `outcome = ...`, `conceded = <links, or none>`, `<judge, or all> count MEETS = 28` (over answers and challenges), `page says = ...` and `page never says = ...` (the first page of the transcript), `text says = <pattern of one line>` and `text never says = ...` (the whole transcript); the run says MET or NOT MET, and the gate fails a version that does not meet it. The seat that writes it did not build the change, and writes it before the run; where it was set down after a run, `by` says so `judges read = <pattern of one line>` and `judges never read = ...` ask the report of bad testimony on the first page sent to each judge; `sent WAVE_BJ_RECONSIDERATION/spark says = <pattern of one line>` and `sent ... never says = ...` ask the last message sent to one seat at one step.; `concedes standing = C1 C2` (or `none`) reads, on every judge's sheet, the concedes the engine still counts after the overrides |
| `key` | for a run with `models`: who keyed it and what is counted; see “The check comes before the money” |
| `models`, `budget_usd` | the slots a real model answers, and the most the run may cost |
| `known_bad` | a version known to be wrong here: `known_bad.mts` must catch it |
| `switches` | engine settings to turn on or off, for example `{"PRESS_CHECK_MARKS_ENABLED":"true"}` |

**What to run for what:** `situations/INDEX.md` lists every kept situation with one line on what it is for. After you add one, run `python3 -I make_index.py` in this folder.

Everything before `start.step` is starting material. Every decision from that step on is new.

### Values

```json
"values": {
  "judges": {
    "all":   { "links": "STANDS", "answers": "MEETS", "collisions": "UNDERDETERMINED" },
    "spark": { "P1": "DEFENDER_LINK_BROKEN", "reconsiders": "HOLD" }
  },
  "enforcer":  { "P7": "CHALLENGER_LINK_BROKEN" },
  "oversight": { "spark P1": "VETO" }
}
```

A value for one item goes before the default for its kind, and a judge's own value goes before `all`. One limit: a link that its own side headed `NARROWED TO` is graded `NARROWED_SPARED` where you ask for `STANDS`, because the engine refuses `STANDS` there. To test that refusal, give the whole reply under `plug`.

| Name in `judges` | Values |
|---|---|
| `D1`, `C2`, or `links` | `STANDS`, `CONCEDED`, `NARROWED_SPARED`, `UNFOOTED_L4` |
| `V1`, or `answers` | `MEETS`, `MISSES`, `UNANSWERED` |
| `P1`, or `collisions` | `STANDS`, `UNDERDETERMINED`, `DEFENDER_LINK_BROKEN`, `CHALLENGER_LINK_BROKEN` |
| `line 42`, or `lines` | `YES`, `NO`: whether that numbered line speaks against its side |
| `concede C4`, or `concedes` | `AGREE`, `OVERRIDE`: the answer where the Dashboard entered a link conceded |
| `approved C4`, or `approveds` | `AGREE`, `OVERRIDE`: what a judge does when another judge's override was approved |
| `fault DEFENDER`, or `faults` | `NONE`, `CHANGED`, `OWN WORDS`, `UNFOOTED`, `CIRCULAR` |
| `reconsider P1`, or `reconsiders` | `ACCEPT`, `HOLD`, where the Enforcer graded otherwise |
| `regrade P7`, or `regrades` | a grade, where the page gives an item back to the judge as its own |
| `alarm P9` | a grade the judge changes of its own accord when the 0 against 0 alarm rings; see `alarm_own_change` |
| `after oversight V8` | the grade it gives when Final Oversight finds against it; left out, it keeps its own |
| `quote V2` | the words it gives as that side's answer |
| `strike D3` | the reason a judge writes for a link that you grade `UNFOOTED_L4`; it is given without a `statement` |
| `footing D3` | the reason it writes for a link that you grade `UNFOOTED_L4` for want of footing, with its two lists, `SHOWN: L1; NOT SHOWN: L2, L3. ...`; see `footing_shown_defender` |
| `footing asked D3` | the fields it gives when that link is sent back for its lists, for example `{"status": "STANDS"}` |
| `test D3` | the `statement` it gives when that is asked for; see `circular_test_asked` |
| `leave_out` | a list of items it forgets on its sheet, for example `["V3","P2"]`; see `alternate_refused` |

`approvers`: `all`, `btd_admin` (the Dashboard admin) or `sol62` (the Enforcer), each with `answers`: `SHOWN` or `NOT SHOWN`. An override needs both.

An override of a **keystone conceded by its side's own lines** is made up line by line from the block the page prints. `keystone_ground`: for a line whose entry names a fact, `ROWS` (the default), `ROW` or `LINE`; for one that names none, `NOT AGAINST` (the default) or `NOT ITS OWN`. `lift_lines`: the only lines the judge answers, for example `[7, 9]`; a line left out is not lifted. See the nine `keystone_lines_*` situations. The link line of a judge is its own vote and does not say whether a concede stands: read `concedes standing`.

`"miss_ground": "SHOWN"`: each `MISSES` of a made judge carries the ground the live page asks for (NOT TAKEN UP, on words of the link and of the press). Without it the engine sends the grade back and the made judge changes it to `MEETS`.

`oversight`: `<judge> <item>` or `decisions`: `APPROVE`, `VETO`, `ENFORCE_CONCEDED`.

### A whole debate: the `debaters` values

`"start": {"step": "INIT_SEATS"}` plays from the opening; see `whole_debate`. The material then serves only what the live engine reads from its database. `start.request` may name another topic or sides.

```json
"debaters": { "defender": { "position": "Yes. ...",
  "links": [ { "claim": "...", "verse": "Romans 1:3", "support": ["Acts 2:30"] } ],
  "rounds": { "3": { "premises": [ { "link": 5, "assumes": "...", "presses": [ { "verse": "2 Samuel 7:12", "means": "..." } ] } ] } } } }
```

| Name, for a side or for one of its rounds | Meaning |
|---|---|
| `links` | the declared chain; the last is the keystone. In a round: `{"id": "C2", "status": "CONCEDED"}` or `"NARROWED TO"` with `narrowTo` |
| `premises` | what that side calls unsupported in the other's chain, and the verses it presses: the Challenger in Round 2, the Defender in Round 3. **The judges' presses and collisions come from here; without them the debate is empty** |
| `answered`, `dropped`, `conceded` | which presses it answers, passes over or grants |
| `faults` | by stage: `bad_pin`, `omit_layers`, `drop_press`, `missing_link_format`, `bar_violation`, `name_oracle` |

`node --experimental-strip-types test_debaters.mts` proves it. The Oracle's round is sent back once for its witnesses: a made Oracle does not lay them, and the engine is right to ask.

In `rounds` the key is the number of the round. A press may stand without `assumes`.

### A debate written by hand

`"start": {"material": "start_2026-12-27_0656.json.gz", "step": "PANEL_BUILD", "made": "made_saul.txt", "sign_again": true}` lays eight whole rounds of your own before the judges; see `made_saul`. The file stands in `material/`: its first line is `TOPIC: ...`, then each round follows under its own head, `=== CR1` to `=== DR4`. Write `{{1 Samuel 31:4|}}` for the reference, a colon and the verse in quotation marks, and `{{1 Samuel 31:4}}` for the same without the colon; the verse is filled from the material as it stands in the record. The stored debate named under `material` then gives only the models, the order of the judges and the agreements; nothing else of it stays. The Dashboard is empty, so no line is entered and no link is conceded by it.

If a verse is missing, the run stops and names it. A word that is missing is named at the end of the run. To add them, read the rows from the live record by hand (`kjv_verses`, `original_words`, `kjv_word_map`, `lexicon_words`, and the function `kjv_renderings`), save them as one file `{"verses":[...],"original_words":[...],"kjv_word_map":[...],"lexicon":[...],"renderings":[...]}`, and run `node --experimental-strip-types add_words.mts <file> <short name>`. H9030 to H9034 are marks for endings; the live lexicon has no row for them either.

### Before the panel: the `dashboard` values

A start at `SYNTHESIS` plays from the last round to the verdict. `MID_DEBATE_GRANTS_R2` and `MID_DEBATE_GRANTS_R3` start after Round 2 and Round 3. What came after the start in the material is taken out and played anew.

| Name in `dashboard` | Values |
|---|---|
| `entries` | lines the two readers enter as bad testimony: `[{"side":"CHALLENGER","round":"DR4","quote":"<copied from the round>","class":"CLASS 1"}]`; `reader` names one reader where the other must not agree. A CLASS 1 (circular) charge answers the three checks of the live page by itself; `reason_words` names the reason quoted, `ground` the ground in dispute, `checks` changes an answer, for example `{"rows_fall_short":{"topic_open":"YES"}}`. A charge the engine refuses is printed: `A PLUGGED CHARGE WAS REFUSED` |
| `response 1`, or `responses` | `NONE`, `WITHDRAWN`, `NARROWED`, `LAYERS SHOWN`, `ANSWERED`: how a side met entry 1 |
| `keystone line 12` | `YES`, `NO`: whether that line speaks against its own keystone |
| `keystone_lines` | the same, by the words of the line and not by its number: `[{"line":"<words in the asked line>","answer":"NO","grants":"YES","fact":1}]`; `reader` names one reader. A line that is not asked changes nothing. A keystone is conceded in two ways, and both readers must agree in each: the line itself speaks against it, `"answer":"YES"`, no fact needed (`keystone_own_words_defender`); or it grants the other keystone and rests on a fact, `"grants":"YES","fact":1`, which needs `assumes DEFENDER 3` = `NOT STATED`, and `facts` (`keystone_line_entered_defender`) |
| `facts` | how the two readers sort a fact that no row states: `[{"fact":"Mary descends from David","sort":"LINE","person":"Mary"}]`; `LINE` or `OTHER` |
| `laid quote 1` | the second line in which a side laid the line of entry 1 again, with `laid again 1` = `YES`; see `cleared_two_lines_held_defender` |
| `closing X1`, or `closings` | `NOT A CONTRADICTION`, `CONFIRMED`, `REVERSED READING` |
| `forfeit F1`, or `forfeits` | `NOT CONFIRMED`, `CONFIRMED` |
| `assumes DEFENDER 3`, or `assumes` | `STATED`, `NOT STATED`, `INFERRED ACT` |
| `press DEFENDER 1 Luke 1:34`, or `presses` | `FOOTED`, `NOT FOOTED` |
| `grants` | `[{"side":"DEFENDER","round":"CR2","quote":"...","kind":"GRANT"}]` |

A line first found after Round 4 counts nothing: its side never saw it. That is the engine's rule. To put in a line entered earlier, use `start.entries`, with `entered_after_round` and `link_id`; see `situations/bad_testimony_counts.json`. The third line, in the order of the debate, concedes the link it is bound to; a line bound to no link concedes nothing.

A verse in `presses` with `"bare": true` is pressed without its layers. The situations `miss_...` ask what a missed press costs (rulings 372 and 412): one link, once; the keystone; a bare press, a ninth verse on one premise and a grade that was taken back cost nothing. `miss_conceded_too` and `miss_broken_too`: a link that has failed already fails once, not twice. `miss_narrowed`: an allowed narrowing costs nothing, the miss on it does. `miss_null`: a press on a NULL keystone is not on the checklist at all; `miss_null_other`: a miss on another link of that side fails that link. Each stands once for the Defender and once for the Challenger (Wall 20904 C, 20908 B).

The situations `break_...` play a judge's break of a link. `break_returned_...`: the breaks that judges wrote against the Oracle as Defender on 12-25 to 12-28 and gave up when the Central Enforcer graded otherwise, with one of the Challenger; none may stay. `break_agreed_...`: judge and Enforcer both break, and the link fails, one case for each seat. `break_given_up_unopened_...`: the judge gives its break up without the word `OPEN:`; it is to be asked once more. A judge's value `"grounds": "OPEN"` (or `"ground P1"`) makes its reason begin with `OPEN:` and words of the link wherever it ends on UNDERDETERMINED; `"grounds_when_asked": "OPEN"` does so only when it is asked again. `break_meets_shown_...` and `break_meets_row_left_out_...`: a break at a verse graded MEETS, shown whole or with one laid row left out, one of each for each seat; `"said P8": { "why_not_fit": "...", "rows_answered": [...] }` puts these fields on the made judge's collision. `"faulted V20": {...}` does so only where the judge grades that item MISSES or breaks it, at Reconsideration and in its answer to Final Oversight too; `"reconsidered V20": {"shown": [...]}` gives fields of its one reply at Reconsideration, where the engine enters no change of an answer check without `shown`; `"returned V20": {...}`: on the return the judge gives the grade and these fields alone; `"corrects V5": {...}`: the entry it gives again beside its answer to a statement of violation. `ground_kept_...`: the ground of a MISSES by each road on which a judge can come to that grade. `break_rows_kept_...`: the rows of a break by the same roads. `ground_given_...` and `break_rows_given_...`: the judge gives the ground, or the rows, only when it is asked again, and its grade stays: `held` (HOLD at Reconsideration), `overseen` (KEPT at Final Oversight), `corrected`, `alarm_held` (HOLD when 0 against 0 is sent back), `whole_sheet` and `rows_alone` (the whole sheet sent again in place of the replies); `..._other_grade_...`: the same with another grade named beside it, which changes nothing. For these a judge has `"whole_sheet": "YES"`, and `"overseen V5": {...}`, fields of its one answer to Final Oversight. `ground_given_central_...`: the ground of the Central Enforcer stands on the page that asks the judge again. A MEETS comes back from Final Oversight only where its quoted words stand in no round; a MISSES of the Central Enforcer is put to a judge only where another judge gave it too. LIMIT: a made judge obeys; whether a real judge writes a sound break only a model shows.

`"said V1": { "layers": {...}, "quoted_answer": "...", "statement": "..." }` puts the fields of a stored answer check on a made judge's sheet. The situations `model_terra_ground_...` use it: PAID, NOT RELEASED. A made sheet holds the stored grounds of each MISSES of that debate, and Terra 6.1 answers the engine's one return on them. The pages as it would get them: `reports/ground_trial/`.

In Round 3 a real Challenger heads its answers LINK n by the number of the premise in the Defender's list, and the engine carries that number to the link (Wall 20101). The made Challenger heads them by its own link numbers. So in a made debate a line under such a heading can be bound to another link: name no link in an expectation that rests on it.

`inner tag`: `YES` makes a judge quote a line that names another round inside it; see `fault_inner_round_tag`.

Situations named `fault_...` hold a known fault: they must fail on the version that has it and pass on the one that mends it.

### Faults

```json
"faults": [ { "stage": "PANEL_JUDGING_CALL2", "seat": "spark", "time": 1, "kind": "cut" } ]
```

`stage` is a pattern. `time` 1 is the first call of that stage and seat; leave it out for every call. `kind`: `cut` (the reply ends in the middle), `broken` (a wrong closing bracket), `short` (one closing mark too few), `empty`, `late` (time out), `refused` (add `code`, for example 429).

### A whole reply by hand

```json
"plug": [ { "stage": "WAVE_BJ_OVERSIGHT_FINAL", "seat": "ember11", "reply": { "dashboard_acknowledgment": [ ... ],
  "decisions": [ { "seat": "...", "item_id": "...", "verdict": "...", "layers": { ... }, "reason": "your words" } ] } } ]
```

`reply` is JSON or plain text (a string is sent as it stands). **The engine reads a plugged reply as it reads a live one: where the form is wrong it asks again, and the second, made reply takes the place of yours.** So do not write the form by hand. Take a reply that was accepted and change the words:

```
python3 -I take_reply.py runs/start_here__c1be5ccad WAVE_BJ_OVERSIGHT_FINAL ember11 situations/start_here.json situations/my_words.json --set "decisions.*.reason=My own words."
```

Then look at `pages/`: a file with `RETRY` or `SENDBACK` in its name right after your call says that the form was refused. To test the refusal itself, plug the wrong form on purpose.

### The question round

Set `start.state.flags.enable_qr` to true; it is a flag of the debate, not one of the `switches`. Begin from `question_round`. The calls are `QR_ASK` (each judge), `QR_ANSWER_D` and `QR_ANSWER_C` (the debaters), `QR_FOLLOW_ASK` (each judge; `{}` asks nothing more).

A judge does not write a question. It names a passage and one of three forms, and the engine writes the question:

| `form` | with it | the question |
|---|---|---|
| `MEANING` | `term`: words copied from the quotation | What does “term” in this passage mean? |
| `FIT` | `verse`: a verse that the quotation names | How does this passage fit that verse? |
| `AGREE` | `round` and `quote` of the closing round, `earlier_round` and `earlier_quote` | How do these two passages agree? |

```json
{"stage": "QR_ASK", "reply": {"defender": {"round": "CR3", "quote": "words as they stand in that round", "form": "MEANING", "term": "words from the quote"},
  "challenger": {"round": "DR3", "quote": "...", "form": "FIT", "verse": "Acts 2:30"}}}
```

`quote` must stand in the round letter for letter: `python3 -I read_round.py <material> CR3 "some words"`. An answer is plain text. The rules as the judge reads them stand in `pages/001_QR_ASK_spark.txt`, near the end.

**Look whether the questions reached the judges.** The simulator prints `THE QUESTION ROUND DID NOT REACH THE JUDGES` with the reason, and `result.json` holds it under `question_round`. On 4cae46c60 it always prints this: the engine looks for the heading of the transcript in an older form. Play with `--patch question_round_heading` to test your question on the judges' pages.

### A model in a slot

```json
"models": [ { "stage": "PANEL_JUDGING_CALL2", "seat": "spark" } ],
"budget_usd": 1
```

With no `fam` and `model`, the actual model of that role is asked, by the engine's own road. To ask another: `"fam": "deepseek", "model": "deepseek-flash"`. Name as many slots as you need; every other reply stays made. With `start.history`, a slot may ask on the live page itself, letter for letter: `"page": "D3"`, and with words changed on it: `"edits": [{"find":"...","put":"..."}]`; words that do not stand there exactly once stop the run. `max_tokens` limits the reply; without it the limit is 32,000 tokens. GLM needs more for its first reading of the rounds (25,899 to 45,072 in the last live debates): give that slot 131072. A reply cut by the slot's own limit stops the run.

The dearest each call can be is booked before it is sent. A call that would pass the budget is not sent. The budget is $1 where the situation names none, and never above $1.50. Up to $1.50 needs no leave of the operator; a run that would cost more is his to allow first. Where one question needs two runs, the limit holds for both together, and you watch the sum yourself. Each raw reply is saved in `paid.jsonl` before it is read. A model with no price in the dated list, or no key in your container, is not called. Every model is called at its own vendor with the vendor's key. OpenRouter is not used, because it causes time outs; a slot with `"fam": "openrouter"` is refused.

Use a model only as the last step of “Data first, a model only when needed”, at the head of this manual.

**The key for Claude** is read from `SIM_ANTHROPIC_KEY`. Do not name it `ANTHROPIC_API_KEY`: Claude Code reads that name itself, and its sessions could be charged to the key.

**One judge for now.** A run with a model asks one judge alone, until that judge is right (the operator, 28 December). More judges make a run longer and harder to read. The other judges stay made, and their grades in the result mean nothing.

**Keep a paid sheet.** `bash keep_sheet.sh <folder in runs> <seat> <folder in reports>` keeps the raw replies and the finished sheet. `python3 -I finished_beside.py <title> <file to write> <name=folder in reports> ...` sets finished sheets side by side, with the judge's reasons whole for the last one. `node --experimental-strip-types --no-warnings winner.mts <seat> <folder in runs> ...` gives the result of that judge's sheet by the engine's own count; no enforcer has touched it. Run all three from the `debate_simulator` folder. The finished sheet counts, not the grades as first written: a judge may change them in its last reply. One sheet is not enough to pass new words: the same words can give another result on the next sheet.

### The save

`"save": {"limit_ms": 8000}` plays the engine's own save in a database of the simulator's own (PostgreSQL 17 inside the process), with the live save functions and their triggers. Its road to any address outside is refused. Every call of the engine is one transaction; one that takes longer than the limit is rolled back, as live. **The time is this machine's, not the live server's:** use it to set one version beside another, never to say that a save fits live. Triggers that only stamp or guard the audit log, and those of `app_state`, are left out. `node --experimental-strip-types test_testdb.mts` proves it.

**A paid run is asked for in words.** A situation with `models` sends nothing unless the command holds `--pay`; without it the simulator stops and says so. `--plan` needs no `--pay`.

**A paid step that no stored debate has** (a new return, for example) needs a made reply for the free play of its plan: give the paid slot a `stand_in`. It is used in `--plan` alone; `--pay` never reads it. Plug the same step in a free situation first.

**The check comes before the money.** `--plan`, and so every `--pay`, sends nothing and ends with 3 where: a paid slot or a plugged reply is never reached; a value or the key names an item that is not on the checklist; an answer quoted for a judge does not stand in the rounds of its side; words to change do not stand in a round. A trial that asks a judge needs a `key`: `{"by":"Worker_E","read_by":"W4","oracle":"CHALLENGER","items":{"V35":"MEETS"}}` at the top level of the file, beside `models`, with the true seat of the Oracle and a second seat that has read it. `by` and `read_by` are two different names; `items` names only what you want counted, or is the text `NONE: <what is read instead>`. `oracle` is DEFENDER, CHALLENGER or NONE; which it is for each stored debate stands under “The stored debates”. The plan writes `key.md` beside its run: each press, and what its side wrote on that verse in all four rounds, the places that quote the press first. The check cannot tell whether a key is right; the second reader does that.

**The price comes first.** Before the first paid call the run is played once for free, and every call to a model is printed with its price. If the sum passes the budget, nothing is sent. `--plan` prints that and stops. `about` counts the text that a model has already read in its page before at the lower price of repeated text; `at most` counts everything at full price and the longest reply allowed. The size of a page is taken as 2.3 characters for one token at the judges and 1.6 at Claude, a little less than the live debates measured; at Claude the page is priced as written into the one-hour cache, as live. A judge that is sent back asks for calls which the plan cannot foresee, so a run can end at its budget before the sheet is whole: the replies paid for stay in `paid.jsonl`.

**What a call cost.** Each line of `paid.jsonl` holds two prices. `most` is the highest price the call could have reached, worked out before it was sent. `paid` is the price of the reply that came back. Name `paid` when you tell what a run cost. Files made before 22:54 CST on 30 December 2026 hold `most` only; the price paid for those stands in the last lines of the printout of the run (`model cost`). A call that failed holds no `paid`, and the budget counts it at `most`.

**A judge must sign the rules it is tested on.** The material holds the agreement a judge signed on the version of that debate. Where the version played has other words in the agreement, put `"sign_again": true` under `start`: every judge and enforcer then signs the agreement of the version played before anything else, and the run prints whether the words are the same.

### Layer 4 in the made replies

A made reply follows the book: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference." (Follow the Precepts, chapter 2.) Where fewer than two can be shown for the verse plugged in, the simulator stops and names the verse. It does not grade by "all four layers are there": what a judge decides comes from `values`.

### The Oracle on either side

Most starts have the Oracle as Defender. `oracle_challenges` (and `oracle_challenges_frozen`) is the whole made debate with the Oracle as Challenger; `stored_12-24_2220` and `stored_12-25_0233` are live debates where it challenged. A change to a debater's page is played on both.

### The frozen keystone

With `"switches": {"KEYSTONE_FROZEN_ENABLED": "true"}` a whole debate is played under the rule; see the situations that begin with `frozen_`. A side writes its mark and its line by itself. Under `debaters.defender.keystone` or `debaters.challenger.keystone`: `"1"` is the keystone it declares (`"NONE"`: its last link has no words; `"NO CHAIN"`: it writes no chain), `"3"` the line it writes in Round 3 (`"NONE"`: no line), `"body 3"` a sentence it adds to that round, `"return 3"` its whole reply when the line goes back. Under `dashboard`: `"topic DEFENDER": "NO"` makes the Central Enforcer (on an older version the two keystone readers) refuse its keystone for want of a firm position, each time it is asked, and `"topic DEFENDER 2": "YES"` approves the line that comes back; refused twice, the keystone is NULL (`frozen_no_answer_*`, `frozen_null_*`; `frozen_null_testimony_*` lay bad testimony on such a side, which its judges must read); `"keystone_changes": [{"side":"DEFENDER","round":"CR3","quote":"..."}]` are the sentences both readers name as a change (`reader` names one of them alone).

`frozen_cases.mts <commit> [part of a name]` asks 111 cases of both sides without a debate, in seconds: what must concede, what must not, the approval of the Central Enforcer, the NULL keystone, and each way out that was tried. Its answers for the enforcer are made: it shows what the engine does with an answer, never whether the model answers rightly. For the result with a NULL keystone it plays 4,096 made sheets and takes from the live version whether a chain stands.

`node --experimental-strip-types --no-warnings ground_cases.mts <commit> [part of a name]` plays 38 cases for each seat on the ground of a MISSES, without a model and in a second: `w` a wrong ground or act that must not pass, `r` a right one that must. It names the seat that fails.

`node --experimental-strip-types --no-warnings break_cases.mts <commit> [part of a name]` does the same for a break of a link at a verse whose answer is graded MEETS (Walls 20952 E, 20963 E): 45 cases for each seat. The words are made so that the sound break is sound by its own terms: the press says that the barn stood before the elder brother was born, and the link says that he built it. LIMIT: the program sees whether every laid row is named with an answer beside it, never whether that answer is true; one sentence for all rows passes.

`keystone_question.mts <commit> --plan` (or `--pay`) asks the live Central Enforcer about 22 keystone lines, the sixteen stored and six made, by the build's own step: each once, stop $1.50, never sent twice for one commit. Asked of 01e2a7974 on 28 December: 22 of 22 right, $0.1141 (`reports/frozen_keystone/enforcer_question/`). `--only <words>` asks only the lines whose name holds these words; `--only inside` asks two more, with the mark [L4] inside the sentence. `SPENT_BEFORE=0.1141` before the command takes what was spent earlier under the same release off the stop. Those two on 0cfcbbca2: both right, $0.0099. All together 24 of 24, $0.1240. That release is used up: a new paid test needs a new one.

`act_question.mts <commit> --plan` (or `--pay`) asks the live Central Enforcer about six declared acts, three of each side, by the build's own step on whole stored Round 1 texts with `DECLARED ACT:` set by hand: each once, both seats, stop $0.90 less `SPENT_BEFORE`, never sent twice for one commit. The situations `model_act_*` ask the two Dashboard readers on whole rounds that bear the mark. PAID: each needs a release.

`"save": {"sql": ["supabase/migrations/..."]}` runs a file of the version played in the simulator's own database before the play, as it must run on the live one before the go-live. The run also warns where the first page of the transcript names another result than the judges.

### The Dashboard step with the words of a live debate

**The order of the live site.** Live, the last Dashboard reading starts beside the summary, before the check of the quotations has ended. A start at `BAD_TESTIMONY_DASHBOARD` already holds that check, so a step that reads it can pass here and fail live; the run prints a warning. For such a step start at `SYNTHESIS`. See `split_fact_check_there` beside `split_fact_from_last_close`.

`"recorded_dashboard": true`, with a start at `BAD_TESTIMONY_DASHBOARD`, plays the step after Round 4 with the replies its readers gave in the debate of the material: the two admins, and the two readers of the facts and of the keystone lines. No model is called. The run prints the facts as sorted, the links entered as conceded and the entries with their counts. See `dashboard_12-25` and `dashboard_12-27`. To ask what one reply decided, plug another in its place, as `dashboard_12-25_fact_sorted_other` does. A refusal stored before 12-29 lacks the two fields the live form asks for since 9d4a8ef13 (`together`, `unreached`); the simulator fills them from that refusal's own layers and the charged line, so that a stored refusal stays a refusal. Its decision and reason are not touched.

### A step taken back, and the forfeit check

With `"switches": {"WITHDRAWN_STEP_RULE_ENABLED": "true"}` two more things may be plugged in under `values.dashboard`. `"taken CHALLENGER 11": {"kind": "WITHDRAWN", "step": "[DR3] ...", "laid_under": ["C4"], "cure": "NO"}` is the answer of both readers on line 11 of that side; `"btd_backup taken CHALLENGER 11"` is the answer of one alone. Lines left out are answered NONE. `"forfeit F1": "CONFIRMED"` is the answer of both enforcers on an item of the forfeit check; `"oversight forfeit F1"` is the second one's own. See the situations that begin with `step_`. `step_under_null_*` play the two rules together: a side with a NULL keystone is asked about its other links. A call that is to be lost must be lost at its second try too: write the stage as `STEP_TAKEN_BACK_CHALLENGER_LUNA.*`.

Under `values.dashboard`, `"cleared": [{"num": 1, "side": "DEFENDER", "round": "CR1", "quote": "...", "class": "CLASS 1", "after": 4, "backup": "CLEARS", "admin": "WITHDRAW"}]` lets the admin charge a line again that is already entered as number 1; the backup flags it as no fault (`CLEARS WITHOUT LAYERS`: with no layers, also when asked again), and the admin takes the charge back (`WITHDRAW`) or holds it (`KEEP`). `"laid again 1": "YES"` lets both readers find entry 1 laid again without an answer. See `cleared_by_both_*`, and their near cases `cleared_by_one_*` and `cleared_other_class_*`.

A fault that changes nothing in the reply it is laid on stops the run, for such a run tests nothing.

### A test change laid on a copy

`"patch": "name"` in a situation, or `--patch name`, lays `patches/name.patch` on this simulator's own copy of the version and plays that. No branch and no version of the engine holds it, and every run says so in its first line. A change that does not fit exactly stops the run. `--switches A=true,B=false` sets settings for one run. Play a situation with and without the change and compare the pages: with a change that sits behind a setting, the pages must be equal while the setting is off.

`held_words_on_live` holds the words on undecided presses of bc3e9d09e joined to a66f18d1f; its setting is `UNDECIDED_PRESSES_FINAL_ENABLED`. `charge_sentence` holds the three places of Wall 20257 and 20260.

### The sides changed

`charge_sides_changed` plays a whole debate with the plain debater as Defender and the Oracle as Challenger: put `request` with the two profiles under `start`.

## 5. How to read a result

The result opens with the items the operator reads first: the word of each judge, the challenges each left undecided, the links the Dashboard conceded and those taken back, whether the entries of bad testimony that count stand on each judge's page, and whether every decision shows all four layers. `compare.mts` prints the same head, old beside new. It ends with what is not proved and not played.


`runs/<name>__<commit>/` holds:

| File | What it holds |
|---|---|
| `result.json` | outcome, each judge's grades, what was sent back, every check that spoke (`log`), what would be saved, the size of the record, time of each step |
| `pages/` | each page as it was sent, with the reply under it, in order |
| `state.json` | the whole record at the end |
| `transcript.md` | the transcript the engine would file |

Read in this order: `ended` and `ERROR`; `OUTCOME` and the three judges; `sent back`: play the plain case first and set yours beside it. Collisions left `UNDERDETERMINED`, as in `start_here`, are sent back once to all three judges by the engine’s own rule; every further entry was caused by your values or your change; then `log`.

`not in the material` names each word or verse the engine asked for and the dated files do not hold. It is told, never made up.

### The stored debates, and the stored result

Thirteen finished debates hold the judging record that the simulator needs; all thirteen are in `material/`, and each has a situation: `stored_12-24_2220`, `stored_12-25_0004`, `stored_12-25_0233`, `stored_12-25_1329`, `collapse_12-25`, `stored_12-26_0849`, `all_undecided_12-27`, `stored_12-28`, `stored_12-28_1901` (the first under the frozen keystone, with MiniMax 4 as a judge), `stored_12-28_2124`, `stored_12-29_1104` (the first under the footing words), `stored_12-29_1731` (the first under the fixed prompts; MiniMax 4 as a judge; the replies of the approvers of an override are not stored, so the case names their answer), `stored_12-30_0712` (the first under THE ACT and the withdrawn step). The other 73 of the TypeScript engine were judged by other calls and cannot be played to their end by their stored replies. In 12-24 22:20, 12-25 02:33, 12-28 21:24, 12-29 11:04, 12-29 17:31 and 12-30 07:12 the Oracle is the Challenger; in the other seven it is the Defender.

`THE STORED RESULT` sets the result here beside the one the debate ended with live (`material/live_results.json`, read from the live record): outcome, split, and both standings of each judge. On the version it ran on, with no reply made up, a difference is a fault of the simulator: do not trust the run. On another version it is the work of the engine, or of the replies that were made up; the run names those. The labels changed on 12-26, so a later version may give the same finding another name.

`NOT WHOLE` names each reading or audit that did not end, `WITHOUT A PRICE` each call the engine booked without one. `CACHE LOST` names a call whose first message is not that of the call before it in the same conversation: the provider then reads, and charges, the whole page anew. The gate lists what is new of these against live.

`RECORD` is the size of the debate's record at its largest, beside the same debates played here: `WARNING` near the largest that saved whole live, `TOO LARGE` above it. A small situation says nothing on the save.

**Read the sheet after its last step.** A veto of Final Oversight does not take a grade away: the judge is asked once and may keep it. A test that stops before that answer, or in which that answer is made, shows what the reader says and not how the debate ends. One answer of a model is one answer: the same page has given both grades.

## 6. Rules

0. **How many cases before a change is called passed.** Marked YES by AG (Wall 20766) and W4 (Wall 20769): the fault itself on each side (2), a near case on each side where the change must do nothing (2), and all the stored debates to their end, in which the Oracle sits on both sides. The fault is tried in each form it can be written: words added, words changed, half of the line left out. One case passes nothing.

1. Nothing is filled in unasked. A slot with no reply stops the run and names itself.
2. A made reply shows what the ENGINE does with it. It is no evidence of what a model would say, and none about doctrine.
3. No result of the simulator is a verdict on the Oracle.
4. The stand-in data is a dated copy. A word that matters to a finding is looked up in the live record.
5. The engine is never edited here. `.engines/` is a copy out of git, made anew whenever it is missing.
6. The plain debater is never given sights, conclusions or guards, in a made reply or to a plugged in model.
7. Run `check.mts` after any change to the simulator itself.
8. A go-live is tried on its own commit and on that commit's parent (`<commit>^`), with a situation that reaches it. “Nothing changed” in a situation that does not reach it proves nothing.

## 7. How to copy it

The copy must stand in a clone of the repository that holds the commits you play, since the engine is taken out of git. Copy the folder under a new name, for example `debate_simulator_<your seat>/`, and work there. A copy shares nothing with another: its own engines, runs and situations. To keep a situation that others should have, put it back in the template's `situations/` with its `about` line.

New starting material: read two pieces of the stored record by hand, `record` and `replies`, save each as a file, and run `make_material.mts`. `record` is `debate_checkpoints.checkpoint` without `panel_judgments`, `panel_prompts`, `panel_prompt`, `panel_meta`, `conversation_history`, `enforcer_log`, `central_enforcer_ref` and `call_costs`. `replies` holds `conv` (each judge's conversation from the fifth message on), `p6`, `central`, `first` (check sums of the first pages), `costs` (step, seat, end, error of each call) and `debaters` (`conversation_history`). Then play it; the result names each verse and word that `material/words.json.gz` lacks.

## 8. Open work

None of these is a limit of the template. Each can be plugged in or written; it has not been done yet. Ideas and their state: `IMPROVEMENTS.md`.

- [ ] The steps of the older panel and of the older one-sheet form, listed under “What it can do”. The live debate does not enter them, so they wait until somebody needs one.
- [ ] Four settings of the live deployment have no go-live on record (`not_known` in `material/live_settings.json`). Play both ways with `--switches` if your question touches them. They change none of the 45 pages of 12-26.
- [ ] The pages of the Dashboard readers, of the grants, assumption, forfeit and closing checks and of the summary writer are built by the engine's own code, and every one can be plugged. No live debate stored these pages, so they have not been set letter for letter beside a live one.

## 9. When something looks wrong

| You see | Meaning |
|---|---|
| `Engine version ... is not in this copy of git` | fetch the branch that holds the commit |
| `SIMULATOR: no value for <stage>/<seat>` | that role has no made reply yet: write one under `plug` |
| `SIMULATOR: the road to ... is closed` | the engine tried to reach a network; nothing left the machine |
| a send-back in `first_panel` | the engine's required form changed. Read the page named and mend the reply in `lib/responders.mts` |
| `ITEM NOT ON THE PAGE` | the engine keeps an item that the judge's page does not print, or the other way: a fault of the version played |
| `the live site runs vercel-dashboard/engine, and there these files differ` | the commit changed one copy of the engine and not the other |
| `NOT SENT` | the planned calls to a model pass the budget |
| `NOT TRUE TO THE ENGINE` | do not trust any run until it is mended |
