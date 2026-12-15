# Wave AN (`v0.50.0`) Prompt-to-Rule Review Sheet (`Ruling 77` -- Operator Approved)

> [!IMPORTANT]
> **Operator Approvals (`Ruling 77`):** Spots 1-3 approved `2026-12-15 06:20 CST` (verbatim: `"approved"`); `WALL-15725` `T1` 1-clause alignment on Spots 1 & 2 (`K-G7 (other than OOR COUNTED)` / `K-G7 (<SIDE> OOR COUNTED)`) approved `2026-12-15 07:09 CST` (verbatim: `"approved"`). All locked surfaces (`Plain csys = 9,419 B / 4ca698a297489964`, Debate Oracle `#21`, `K-FC/K-FF/K-P/K-R` TRIAL checks, `F1b` contiguous Chapter 2 + Item 1 `[L4]` rule, and Rulings `382/383`) remain 100% untouched.

---

## Prompt Spot 1: `CURE_RULE_GENERAL` & Cure 1 Item Formatting (`prompts/panel_prompts.ts:236, 611-629` -- Fixes `BUG-R34-1` & `BUG-R34-2` Cure 1 Side)

**Why it broke in Run 34:** Blanket `"To retract, reply RETRACTED."` had no rule scope, and Cure 1 gave no `<RULE> (<link>): ...` reply-format line and hid `x.line` on `K-S3` items. Both **GPT-6.1 Sol** and **GPT-6.1 Terra** replied literally `"RETRACTED"`, hitting hard rejections on `K-S3` (`core/cure.ts:3794, 4335-4374`) and `K-SC` (`core/cure.ts:3817-3833`) and `null` match on `K-SU`.

### CURRENT (`prompts/panel_prompts.ts:236` tail + `:623`)
```text
... Do not change a grade over a length or verse-count cap. To retract, reply RETRACTED. 
```
*(And `buildPanelCureUserPrompt` at `:611-629` prints `FLAGGED LINE: "..."` ONLY for `K-L4LEN`, omitting `x.line` for `K-S3`, and prints no one-line `<RULE> (<link>): ...` format rule.)*

### PROPOSED RULE-ONLY REPLACEMENT (`prompts/panel_prompts.ts:236` tail + `:611-629`)
```text
... Do not change a grade over a length or verse-count cap. Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link shown below (for example: K-B (D1 vs C2): ... or K-S3 (DEFENDER CR4 #1): ...). Retraction form <RULE> (<link>): RETRACTED is permitted ONLY on retractable collision/sentence rules (K-B, K-F, K-SU, K-ML, K-RUD, K-GLS); for K-G1, K-G4, K-G7 (other than OOR COUNTED), and K-C, retraction MUST also name the round and its quoted words or verse. Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD), K-SC (write replacement KEYSTONE: D<n> -- BROKEN|WITHDRAWN or updated CONCEDED LINKS: <n>), K-G7 (<SIDE> OOR COUNTED) (write CORRECTED COUNT: <SIDE> <n> or TOUCHES NO LINK: <reason>), K-L4LEN (shorten [L4] to <= 130 characters), K-LYR/E-LAY (RESULT/KEYSTONE/ADVERSE-*), or K-G6/K-G8/K-W/K-V/K-RUL. 
```
*(And in `buildPanelCureUserPrompt` at `:623`, also emit `FLAGGED LINE: "${String(x.line).trim()}"` for `K-S3` items alongside unique labels `DEFENDER CR4 #1`, `DEFENDER CR4 #2`, etc. from `core/panel_cure_audit.ts:1096`.)*

---

## Prompt Spot 2: Follow-Up Cure (`FUM`) Header & Retract Rule (`orchestrator/stages_panel.ts:1972-1975` & `:7023-7026` -- Fixes `BUG-R34-1` FUM Side)

**Why it broke in Run 34:** Both the panel FUM prompt (`:1974`) and alternate-panel FUM prompt (`:7025`) repeated the same unscoped `"Provide a direct CURED answer. To retract, reply RETRACTED."`, reinforcing Sol's and Terra's bare `"RETRACTED"` replies on `K-S3`, `K-SC`, and `K-SU`.

### CURRENT (`orchestrator/stages_panel.ts:1973-1975` & `:7024-7026`)
```text
FOLLOW-UP (FUM): The items below remained uncured in your cure reply. Provide a direct CURED answer. To retract, reply RETRACTED.
Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link (for example: K-L4LEN ([L4] line #1): ... or K-B (D1 vs C2): ...).
```

### PROPOSED RULE-ONLY REPLACEMENT (`orchestrator/stages_panel.ts:1973-1975` & `:7024-7026`)
```text
FOLLOW-UP (FUM): The items below remained uncured in your cure reply. Provide a direct CURED answer on every item.
Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link (for example: K-L4LEN ([L4] line #1): ... or K-B (D1 vs C2): ...). Retraction form <RULE> (<link>): RETRACTED is permitted ONLY on retractable collision/sentence rules (K-B, K-F, K-SU, K-ML, K-RUD, K-GLS); for K-G1, K-G4, K-G7 (other than OOR COUNTED), and K-C, retraction MUST also name the round and its quoted words or verse. Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD), K-SC (write replacement KEYSTONE: D<n> -- BROKEN|WITHDRAWN or updated CONCEDED LINKS: <n>), K-G7 (<SIDE> OOR COUNTED) (write CORRECTED COUNT: <SIDE> <n> or TOUCHES NO LINK: <reason>), K-L4LEN (shorten [L4] to <= 130 characters), K-LYR/E-LAY (RESULT/KEYSTONE/ADVERSE-*), or K-G6/K-G8/K-W/K-V/K-RUL.
```

---

## Prompt Spot 3: `PANEL_JUDGE_SYS_BASE` `OUT-OF-ROUND CONCESSIONS` Rule (`prompts/panel_prompts.ts:176` -- Fixes `BUG-R34-2`)

**Why it broke in Run 34:** `core/panel_cure_audit.ts:1084-1104` fires a LIVE `K-S3` violation on EVERY `[CR4]`/`[DR4]` line in `OUT-OF-ROUND CONCESSIONS` that does not end with `COUNTED` or `TOUCHES NO LINK`, yet `PANEL_JUDGE_SYS_BASE` (`prompts/panel_prompts.ts:176`) had **`0` occurrences of `TOUCHES NO LINK`**. Judges copying non-link `[CR4]` grants triggered `46` false `K-S3` items (`sol` 22, `qwen4max` 21, `chatgpt` 3).

### CURRENT (`prompts/panel_prompts.ts:176`, `OUT-OF-ROUND CONCESSIONS` paragraph)
```text
OUT-OF-ROUND CONCESSIONS -- after the COLLISION POINTS lines, add a section titled exactly OUT-OF-ROUND CONCESSIONS, the title on its own line. List one line for each concession either side made OUTSIDE the two Link Examinations -- that is, ground granted in [CR1], [DR1], [CR2], [DR2], [CR4] or [DR4], not in [CR3] or [DR3]. Form, one per line: SIDE | ROUND | the verbatim sentence in which the ground was granted, where SIDE is DEFENDER or CHALLENGER. If there are none, write exactly: NONE. BINDING (ruling 412): a concession made in a Closing Statement ([CR4] or [DR4]) of a declared link or of a listed premise ENTERS the counts exactly as a Link Examination concession does (w, CONCEDED LINKS, CHALLENGER CONCEDED LINKS, the standings, the CLAUSE line and the verdict); end its line here with COUNTED. Ground granted in [CR1], [DR1], [CR2] or [DR2] is recorded here and does not enter those counts.
```

### PROPOSED RULE-ONLY REPLACEMENT (`prompts/panel_prompts.ts:176`, adding 1 exact rule sentence)
```text
OUT-OF-ROUND CONCESSIONS -- after the COLLISION POINTS lines, add a section titled exactly OUT-OF-ROUND CONCESSIONS, the title on its own line. List one line for each concession either side made OUTSIDE the two Link Examinations -- that is, ground granted in [CR1], [DR1], [CR2], [DR2], [CR4] or [DR4], not in [CR3] or [DR3]. Form, one per line: SIDE | ROUND | the verbatim sentence in which the ground was granted, where SIDE is DEFENDER or CHALLENGER. If there are none, write exactly: NONE. BINDING (ruling 412): a concession made in a Closing Statement ([CR4] or [DR4]) of a declared link or of a listed premise ENTERS the counts exactly as a Link Examination concession does (w, CONCEDED LINKS, CHALLENGER CONCEDED LINKS, the standings, the CLAUSE line and the verdict); end its line here with COUNTED. For any Closing Statement ([CR4] or [DR4]) entry that does not concede a declared link or a listed premise, end its line with TOUCHES NO LINK: <brief reason>. Ground granted in [CR1], [DR1], [CR2] or [DR2] is recorded here and does not enter those counts.
```

---

## Companion Non-Prompt Code Fixes Bundled in Wave AN (`v0.50.0` -- For Reference)

1. **`BUG-R34-3` (`core/cure.ts:2983, 2992, 3062, 3140, 3749` & `core/panel_pipeline.ts:524`):**
   - Recognize `CHANGE(?: TO)? -- K-<RULE>`, `RESTATED/RETRACTED K-<RULE>`, and paren-less `K-SU <pair>:` in cure block headers;
   - Prevent `CURE_CONTINUATION_LINE_RE` from swallowing `WHICH HOLDS:` / `D<n> vs C<m>:` lines across blank lines into a prior `K-S3`/`K-SC` block;
   - Match `normPair` against `b.header || b.body` in `mlsCure`;
   - Strip outer quotes before `RETRACTED` matching (`"\"RETRACTED\""`);
   - Do not carry Cure 1's stale `it.response_line` onto FUM's `"no written cure response"` audit row when `sub.response_line === null`.
2. **`BUG-R34-6` (`orchestrator/stages_panel.ts:1701`):**
   - Remove the broken trailing `\b` immediately after `\)` in `isDeterministicTallyRule` so mechanical `K-RECHK (K-G7)` bypasses `E-ERGO-OVERSIGHT`.
3. **`BUG-R34-8` (`core/panel_cure_audit.ts`, `WALL-15718`):**
   - Add deterministic Ruling 412 audit reconciling `OUT-OF-ROUND CONCESSIONS` `COUNTED` lines against `CONCEDED LINKS` / `CHALLENGER CONCEDED LINKS`.
4. **`BUG-R34-5` (`orchestrator/stages_panel.ts`, `orchestrator/transports.ts`, `handlers/call_costs.ts`, `orchestrator/stages_persist.ts`):**
   - Log timed-out / provider-errored primary and alternate judge calls (`PROVIDER_TIMEOUT` / `PANEL_CURE_PROVIDER_ERROR` / `PANEL_FUM_PROVIDER_ERROR`) to `call_costs` with `cost_usd: null`, `priced: false`, `b: null` so `record_debate_row_tokens` stores `usd: null` (never `$0`) and flags `s30` unpriced/higher-than-recorded cost.
5. **`BUG-R34-7` (HELD / LOCKED `prompts/intake_prompts.ts:89, 90, 99`, `WALL-15718`):**
   - Pre-existing `"DG-61"` label stays 100% untouched in locked `prompts/intake_prompts.ts` (`Plain csys = 9,419 B`, `Rulings 382/383`) unless operator explicitly approves replacing `"DG-61"` with `"Isaiah 28:10 method"` (matching `W-AJ-8`).
