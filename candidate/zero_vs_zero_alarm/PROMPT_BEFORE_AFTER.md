# 0 vs 0 Alarm Clapper Repair (`WALL-19991 C 4`, `WALL-19997 D`, `WALL-19999 C 4`): Prompt Proposal (NOT APPLIED -- Ruling 77)

- **Base commit:** `21c6303adde6b5407642aa0dbc3c49d43ce118a7` (`prompts/` 0-byte diff in this commit).
- **Why a prompt update is proposed for W1 / operator approval:**
  When `dualAlarm === true` and `diffs.length === 0`, `buildReconsiderationUserPrompt` prints `DISAGREEING ITEMS: (none -- 0 vs 0 Alarm review only)`, yet lines `2619` and `2632` of `prompts/panel_prompts.ts` still tell the judge that every `new_grade` MUST equal the Central Enforcer's grade or it will be automatically refused.
  The code clapper in this commit already accepts grounded judge-initiated grade changes on any item in `j.verdict_ledger` during a `0 vs 0` alarm (via either `replies[]` or whole-ledger fallback) and accepts `{"replies":[]}` when the judge keeps all grades. Once the operator approves the neutral wording below, the prompt will match the code without nudging any judge toward a particular grade (`WALL-19997 D` / `WALL-19999 C 4`).

## Proposed Neutral Prompt Text (`prompts/panel_prompts.ts:2618-2637`)

### BEFORE (`prompts/panel_prompts.ts:2619, 2632`)

```text
- `ACCEPT`: change your grade to match the Central Enforcer's listed grade (`new_grade` MUST equal the Central Enforcer's grade for that item) with full 4-layer grounding (`layers.l1`..`layers.l4`).
...
- Any layerless, malformed, contradictory, or mismatched-grade reply is automatically refused and your prior grade stands unchanged.
```

### AFTER (ONLY when `dualAlarm === true`; byte-identical when `dualAlarm === false`)

When `dualAlarm === true && diffs.length === 0`, print a neutral alarm-only header and rule (never asking for a particular grade):

```text
BOUNDED RECONSIDERATION (`E-RECON`, 0 vs 0 Alarm review): Both chains currently stand at 0 failed links while the Central Enforcer had no differing items. You keep the decision on every link, answer check, and collision.
- If you keep all of your prior grades unchanged, return `{"replies":[]}`.
- If on re-reading the record you change any link, answer check, or collision grade, emit one entry in `replies` with `"action":"ACCEPT"`, `"item_id"`, your `"new_grade"`, full 4-layer grounding (`layers.l1`..`layers.l4`), and every required field for that grade (for a break: exact 1611 KJV `pressed_verse`, verbatim `quoted_answer`, `why_not_fit`, and any matching `answer_check` updated to `MISSES`).
- Any layerless, malformed, or contradictory reply is sent back once and, if still uncured, refused so your prior grade stands unchanged.
```

When `dualAlarm === true && diffs.length > 0`, add one neutral sentence right under `alarmNote`:

```text
- For items NOT listed under DISAGREEING ITEMS above, you may leave them unmentioned to keep your prior grade, or include an entry in `replies` (`"action":"ACCEPT"`, `"item_id"`, `"new_grade"`, full 4-layer grounding) if re-reading the record changes your grade on that item.
```
