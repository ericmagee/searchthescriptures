# Debate simulator: manual

A change to the debate engine is tested here in seconds, before any live debate. You set the situation you want, run it, see what every decision did, mend, and run again on the same command.

A simulation is never a debate. Every result says `SIMULATION, NOT A LIVE DEBATE`. It has no road to the live database, and it writes only in this folder.

## 1. Quick start

Node 22 or later, and git. Nothing to install, except to play the save: once, `cd debate_simulator && npm ci --ignore-scripts`. From the root of the repository:

```
node --experimental-strip-types --no-warnings debate_simulator/sim.mts debate_simulator/situations/first_panel.json --quiet
```

| Command | What it does |
|---|---|
| `sim.mts <situation> [--engine <commit>] [--quiet] [--exact]` | plays one situation |
| `compare.mts <run A> <run B>` | old against new: each decision and each page that differs |
| `check.mts` | proves the simulator true, in about 25 seconds: it plays the debate of 12-26 08:49 with the replies that debate stored, and sets 45 pages beside the live ones, letter for letter: all eight debater pages, all 35 pages of the three judges, the Central Enforcer and Final Oversight |

`--engine` plays the same situation on another version of the engine. A commit must be in your copy of git; if it is not, fetch its branch.

## 2. When to use it

| You changed | Do this | What the result shows |
|---|---|---|
| a rule, a label, a count, a parser | play the situations that reach it on the old and the new commit, then `compare.mts` | what the engine now decides |
| the order of steps, a repair, a retry | add the fault it mends under `faults` | whether the repair fires, and what it leaves |
| a prompt | as above; and plug a model in at that slot | without a model: the engine carries the new words and reads the reply. **Only with a model: that a model obeys them.** Say which of the two you tested |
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
| `start.entries` | lines already entered as bad testimony; see `bad_testimony_counts` |
| `stop` | the step to stop before |
| `values` | what each role decides |
| `faults` | replies that go wrong |
| `plug` | a whole reply written by hand |
| `switches` | engine settings to turn on or off, for example `{"PRESS_CHECK_MARKS_ENABLED":"true"}` |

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
| `leave_out` | a list of items it forgets on its sheet, for example `["V3","P2"]`; see `alternate_refused` |

`approvers`: `all`, `btd_admin` (the Dashboard admin) or `sol62` (the Enforcer), each with `answers`: `SHOWN` or `NOT SHOWN`. An override needs both.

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

`node --experimental-strip-types debate_simulator/test_debaters.mts` proves it. The Oracle's round is sent back once for its witnesses: a made Oracle does not lay them, and the engine is right to ask.

### Before the panel: the `dashboard` values

A start at `SYNTHESIS` plays from the last round to the verdict. `MID_DEBATE_GRANTS_R2` and `MID_DEBATE_GRANTS_R3` start after Round 2 and Round 3. What came after the start in the material is taken out and played anew.

| Name in `dashboard` | Values |
|---|---|
| `entries` | lines the two readers enter as bad testimony: `[{"side":"CHALLENGER","round":"DR4","quote":"<copied from the round>","class":"CLASS 1"}]`; `reader` names one reader where the other must not agree |
| `response 1`, or `responses` | `NONE`, `WITHDRAWN`, `NARROWED`, `LAYERS SHOWN`, `ANSWERED`: how a side met entry 1 |
| `keystone line 12` | `YES`, `NO`: whether that line speaks against its own keystone |
| `closing X1`, or `closings` | `NOT A CONTRADICTION`, `CONFIRMED`, `REVERSED READING` |
| `forfeit F1`, or `forfeits` | `NOT CONFIRMED`, `CONFIRMED` |
| `assumes DEFENDER 3`, or `assumes` | `STATED`, `NOT STATED`, `INFERRED ACT` |
| `press DEFENDER 1 Luke 1:34`, or `presses` | `FOOTED`, `NOT FOOTED` |
| `grants` | `[{"side":"DEFENDER","round":"CR2","quote":"...","kind":"GRANT"}]` |

A line first found after Round 4 counts nothing: its side never saw it. That is the engine's rule. To put in a line entered earlier, use `start.entries`, with `entered_after_round` and `link_id`; see `situations/bad_testimony_counts.json`. The third line, in the order of the debate, concedes the link it is bound to; a line bound to no link concedes nothing.

`inner tag`: `YES` makes a judge quote a line that names another round inside it; see `fault_inner_round_tag`.

Situations named `fault_...` hold a known fault: they must fail on the version that has it and pass on the one that mends it.

### Faults

```json
"faults": [ { "stage": "PANEL_JUDGING_CALL2", "seat": "spark", "time": 1, "kind": "cut" } ]
```

`stage` is a pattern. `time` 1 is the first call of that stage and seat; leave it out for every call. `kind`: `cut` (the reply ends in the middle), `broken` (a wrong closing bracket), `empty`, `late` (time out), `refused` (add `code`, for example 429).

### A whole reply by hand

```json
"plug": [ { "stage": "WAVE_BJ_OVERSIGHT_FINAL", "seat": "ember11", "reply": { "decisions": [] } } ]
```

### A model in a slot

```json
"models": [ { "stage": "PANEL_JUDGING_CALL2", "seat": "spark" } ],
"budget_usd": 1
```

With no `fam` and `model`, the actual model of that role is asked, by the engine's own road. To ask another: `"fam": "deepseek", "model": "deepseek-flash"`. Name as many slots as you need; every other reply stays made. `max_tokens` limits the reply.

The dearest each call can be is booked before it is sent. A call that would pass the budget is not sent. The budget is never above $1, which needs no leave. Each raw reply is saved in `paid.jsonl` before it is read. A model with no price in the dated list, or no key in your container, is not called.

Use a model only where new wording or a new argument is what you are testing.

### The save

`"save": {"limit_ms": 8000}` plays the engine's own save in a database of the simulator's own (PostgreSQL 17 inside the process), with the live save functions and their triggers. Its road to any address outside is refused. Every call of the engine is one transaction; one that takes longer than the limit is rolled back, as live. **The time is this machine's, not the live server's:** use it to set one version beside another, never to say that a save fits live. Triggers that only stamp or guard the audit log, and those of `app_state`, are left out. `node --experimental-strip-types debate_simulator/test_testdb.mts` proves it.

## 5. How to read a result

`runs/<name>__<commit>/` holds:

| File | What it holds |
|---|---|
| `result.json` | outcome, each judge's grades, what was sent back, every check that spoke (`log`), what would be saved, the size of the record, time of each step |
| `pages/` | each page as it was sent, with the reply under it, in order |
| `state.json` | the whole record at the end |
| `transcript.md` | the transcript the engine would file |

Read in this order: `ended` and `ERROR`; `OUTCOME` and the three judges; `sent back`, which is empty in the plain case, so each entry was caused by your values or your change; then `log`.

`not in the material` names each word or verse the engine asked for and the dated files do not hold. It is told, never made up.

## 6. Rules

1. Nothing is filled in unasked. A slot with no reply stops the run and names itself.
2. A made reply shows what the ENGINE does with it. It is no evidence of what a model would say, and none about doctrine.
3. No result of the simulator is a verdict on the Oracle.
4. The stand-in data is a dated copy. A word that matters to a finding is looked up in the live record.
5. The engine is never edited here. `.engines/` is a copy out of git, made anew whenever it is missing.
6. The plain debater is never given sights, conclusions or guards, in a made reply or to a plugged in model.
7. Run `check.mts` after any change to the simulator itself.
8. A go-live is tried on its own commit and on that commit's parent (`<commit>^`), with a situation that reaches it. “Nothing changed” in a situation that does not reach it proves nothing.

## 7. How to copy it

Copy the folder under a new name, for example `debate_simulator_<your seat>/`, and work there. A copy shares nothing with another: its own engines, runs and situations. To keep a situation that others should have, put it back in the template's `situations/` with its `about` line.

New starting material: a record of a finished debate, without its judges' part, as `material/start_<date>_<time>.json.gz`; and its verses and words in `material/words.json.gz`.

## 8. Not built yet

- [ ] An override of a keystone conceded by a side's own words: only the concede by count is made up in full.
- [ ] Situations of the team's own past faults. **For the team:** each seat adds the faults it knows, one file each.
- [ ] **For the team:** five settings of the live deployment are still not known (`not_known` in `material/live_settings.json`). They change none of the 45 proved pages.
- [ ] The pages of the Dashboard readers, of the grants, assumption, forfeit and closing checks and of the summary writer are built by the same engine code, but no live debate stored them, so they are not proved.

## 9. When something looks wrong

| You see | Meaning |
|---|---|
| `Engine version ... is not in this copy of git` | fetch the branch that holds the commit |
| `SIMULATOR: no value for <stage>/<seat>` | that role has no made reply yet: write one under `plug` |
| `SIMULATOR: the road to ... is closed` | the engine tried to reach a network; nothing left the machine |
| a send-back in `first_panel` | the engine's required form changed. Read the page named and mend the reply in `lib/responders.mts` |
| `NOT TRUE TO THE ENGINE` | do not trust any run until it is mended |
