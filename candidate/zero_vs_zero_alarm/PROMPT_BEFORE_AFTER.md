# 0 vs 0 Alarm Clapper Repair (`WALL-19991 C 4`, `WALL-19997 D`, `WALL-19999 C 4`, `WALL-20046 B`, `WALL-20047 C`): Prompt Proposal (NOT APPLIED -- Ruling 77)

- **Stacked commit base:** `d4f5a96c36ba2a832063d8475aa1b881eeb1c431` (`ag/labels-w4-20042-mends`, rooted on live `9ccb60303c0310c22ed0e1fefdc9401f3d003244`). `prompts/` has a **0-byte diff** in this commit.
- **Why this prompt update is proposed for operator approval:**
  When `dualAlarm === true` and `diffs.length === 0`, `buildReconsiderationUserPrompt` (`supabase/functions/debate-engine-ts/prompts/panel_prompts.ts:2611-2648`) prints `DISAGREEING ITEMS: (none -- 0 vs 0 Alarm review only)`, yet lines `2618-2619` and `2632` still tell the judge that every `new_grade` MUST equal the Central Enforcer's listed grade or it will be automatically refused.
  The code clapper in this commit already accepts grounded judge-initiated grade changes on any item in `j.verdict_ledger` during a `0 vs 0` alarm (via either `replies[]` or whole-ledger fallback) and accepts an empty `replies` array when the judge keeps all grades. Once the operator approves the exact wording below, the prompt will match the code without leaning toward any grade or either side (`WALL-19997 D`, `WALL-19999 C 4`, `WALL-20046 B 1-3`, `WALL-20047 C`).
- **W4's three changes (`WALL-20046 B 1-3`, approved by W1 in `WALL-20047 C`) applied in full below:**
  1. Wherever full 4-layer grounding (`layers.l1`..`layers.l4`) is named in the new alarm text, `and \`links\`` is added (`layers.l1`..`layers.l4` and `links`), matching live refusal rules.
  2. The grade-change fields bracket is neutral across both sides and any direction of change: `every required field for that grade, whichever way the grade changes and on whichever side`, followed by the break fields.
  3. The return of `result_statement` is still asked for when `replies` is empty (`{"replies":[]${resultStatementTail()}}` and the `result_statement` instruction right above `RETURN STRICT JSON AND NOTHING ELSE:`).
- **Scope guard:** Byte-identical to live `9ccb60303` whenever `dualAlarm === false`.

---

## WHOLE OLD TEXT (`supabase/functions/debate-engine-ts/prompts/panel_prompts.ts:2611-2648`, verbatim on live `9ccb60303`)

```ts
  return [
    ...(phase2Notice ? [JUDGES_NOTICE, '', buildJudgesInspectionBlock(useN5), ''] : []),
    JUDGE_ENFORCER_OPERATOR_MANTRA,
    '',
    JUDGE_FOUR_LAYER_CORE,
    '',
    COMPREHENSION_LINE,
    'BOUNDED RECONSIDERATION (`E-RECON`): The blind Central Enforcer reached a different grade on the item(s) below. You keep the decision. Emit EXACTLY ONE reply (`ACCEPT` or `HOLD`) for EVERY listed item ID -- never omit a listed ID, and NEVER re-emit the full `{links, answer_checks, collisions}` ledger:',
    acceptWords('- `ACCEPT`: change your grade to match the Central Enforcer\'s listed grade (`new_grade` MUST equal the Central Enforcer\'s grade for that item) with full 4-layer grounding (`layers.l1`..`layers.l4`).').replace(/\.$/, () => excepted + '.'),
    wfOn
      ? '  * On `ACCEPT -> DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN`, you MUST include exact 1611 KJV `pressed_verse`, verbatim `quoted_answer` copied from that side\'s laid answer block at that verse, `why_not_fit`, `meanings`, and `rows_answered` answering every printed row of that side (never copy `layers.l4` into `quoted_answer`). On any collision ACCEPT, include `meanings` (and `both_agree` when both rulings are AGREES).'
      : '  * On `ACCEPT -> DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN`, you MUST include exact 1611 KJV `pressed_verse`, verbatim `quoted_answer` copied from that side\'s laid answer block at that verse, and `why_not_fit` (never copy `layers.l4` into `quoted_answer`).',
    wfOn
      ? '  * On `ACCEPT -> MISSES`, you MUST include verbatim `quoted_answer` copied from that side\'s laid answer block when an answer block exists, `rows_answered` answering every printed row of that side, and `missed_half` (words of the pressed verse left out) when that side\'s meaning is not ruled against.'
      : '  * On `ACCEPT -> MISSES`, you MUST include verbatim `quoted_answer` copied from that side\'s laid answer block when an answer block exists.',
    ...(prints.length > 0
      ? [reconWordsDraft3(RECON_SHOWN_WORDS), ...(prints.some(p => p.lift) ? [LIFT_WORDS] : []), reconShownForms(prints)]
      : ['- `HOLD`: keep your grade ONLY by directly refuting the Enforcer\'s cited `[L1]-[L3]` rows across all four layers (`layers.l1`..`layers.l4`)' + excepted + '.']),
    ...enforcerIsNoGround(),
    '- KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. On a keystone the Central Enforcer grades `CONCEDED` on that ground, `HOLD` stands only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone.',
    ...(conseqOn ? [`- ${VERBATIM_LINKS_RULE_LINE}`] : []),
    `- Any layerless${excepted}, malformed, contradictory, or mismatched-grade reply is automatically refused and your prior grade stands unchanged.`,
    ...(diffs.some(d => d.kind === 'answer_check') || markIds.length > 0 ? checkConditionLines(checkStatementIs('reason'), ...(prints.some(p => p.kind === 'answer_check') ? [CHECK_SHOWN_TOO] : [])).map(l => `- ${l}`) : []),
    alarmNote,
    'DISAGREEING ITEMS:',
    ...(diffs.some(d => d.kind === 'link' && formatLastWordsLine(lastWords, d.item_id)) ? [LAST_WORDS_SENTENCE] : []),
    diffLines || '(none -- 0 vs 0 Alarm review only)',
    ...(withdrawn.length > 0
      ? ['', formatWithdrawnAnswers(withdrawn), '', `In \`replies\`, for ${[...withdrawn.map(w => w.item_id), ...markIds].join(' and ')}: ${ownForms}`]
      : []),
    ...(reconResultRule.length > 0 ? ['', ...reconResultRule] : []),
    '',
    'RETURN STRICT JSON AND NOTHING ELSE:',
    wfOn
      ? `{"replies":[{"item_id":"P1","action":"ACCEPT|HOLD","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on ACCEPT break)","quoted_answer":"verbatim substring from laid answer block (required on ACCEPT break or MISSES)","why_not_fit":"why quoted answer fails to fit pressed_verse (required on ACCEPT break)","meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"}],"both_agree":"<only when both AGREES>","rows_answered":[{"rows":["Book Ch:V"],"words":"...","answer":"..."}],"missed_half":"<only on half-answer MISSES>",${prints.length > 0 ? '"shown":[...],' : ''}${reconLayers},"reason":"..."}]${resultStatementTail()}}`
      : `{"replies":[{"item_id":"P1","action":"ACCEPT|HOLD","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on ACCEPT break)","quoted_answer":"verbatim substring from laid answer block (required on ACCEPT break or MISSES)","why_not_fit":"why quoted answer fails to fit pressed_verse (required on ACCEPT break)",${prints.length > 0 ? '"shown":[...],' : ''}${reconLayers},"reason":"..."}]${resultStatementTail()}}`,
  ].join('\n');
}
```

---

## WHOLE NEW TEXT (proposed for `supabase/functions/debate-engine-ts/prompts/panel_prompts.ts:2611-2648`)

```ts
  if (dualAlarm && diffs.length === 0) {
    const alarmResultRule = decisionStatementsEnabled()
      ? [`Include \`result_statement\` whether or not you change any grade. ${RESULT_STATEMENT_RULE}`]
      : [];
    return [
      ...(phase2Notice ? [JUDGES_NOTICE, '', buildJudgesInspectionBlock(useN5), ''] : []),
      JUDGE_ENFORCER_OPERATOR_MANTRA,
      '',
      JUDGE_FOUR_LAYER_CORE,
      '',
      COMPREHENSION_LINE,
      'BOUNDED RECONSIDERATION (`E-RECON`, 0 vs 0 Alarm review): Both chains currently stand at 0 failed links while the Central Enforcer had no differing items. You keep the decision on every link, answer check, and collision.',
      withdrawn.length > 0
        ? '- Give one entry in `replies` for each item asked under the withdrawn answer below. If you keep all of your other prior grades unchanged, return no other entry.'
        : `- If you keep all of your prior grades unchanged, return \`{"replies":[]${resultStatementTail()}}\`.`,
      `- If on re-reading the record you change any link, answer check, or collision grade, emit one entry in \`replies\` with \`"action":"ACCEPT"\`, \`"item_id"\`, your \`"new_grade"\`, full 4-layer grounding (\`layers.l1\`..\`layers.l4\` and \`links\`), and every required field for that grade, whichever way the grade changes and on whichever side (for a break: exact 1611 KJV \`pressed_verse\`, verbatim \`quoted_answer\`, \`why_not_fit\`, and any matching \`answer_check\` updated to \`MISSES\`).`,
      wfOn
        ? '  * On `ACCEPT -> DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN`, you MUST include exact 1611 KJV `pressed_verse`, verbatim `quoted_answer` copied from that side\'s laid answer block at that verse, `why_not_fit`, `meanings`, and `rows_answered` answering every printed row of that side (never copy `layers.l4` into `quoted_answer`). On any collision ACCEPT, include `meanings` (and `both_agree` when both rulings are AGREES).'
        : '  * On `ACCEPT -> DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN`, you MUST include exact 1611 KJV `pressed_verse`, verbatim `quoted_answer` copied from that side\'s laid answer block at that verse, and `why_not_fit` (never copy `layers.l4` into `quoted_answer`).',
      wfOn
        ? '  * On `ACCEPT -> MISSES`, you MUST include verbatim `quoted_answer` copied from that side\'s laid answer block when an answer block exists, `rows_answered` answering every printed row of that side, and `missed_half` (words of the pressed verse left out) when that side\'s meaning is not ruled against.'
        : '  * On `ACCEPT -> MISSES`, you MUST include verbatim `quoted_answer` copied from that side\'s laid answer block when an answer block exists.',
      ...enforcerIsNoGround(),
      '- KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. On a keystone the Central Enforcer grades `CONCEDED` on that ground, `HOLD` stands only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone.',
      ...(conseqOn ? [`- ${VERBATIM_LINKS_RULE_LINE}`] : []),
      `- Any layerless${excepted}, malformed, or contradictory reply is sent back once and, if still uncured, refused so your prior grade stands unchanged.`,
      ...(markIds.length > 0 ? checkConditionLines(checkStatementIs('reason'), ...(prints.some(p => p.kind === 'answer_check') ? [CHECK_SHOWN_TOO] : [])).map(l => `- ${l}`) : []),
      alarmNote,
      'DISAGREEING ITEMS:',
      '(none -- 0 vs 0 Alarm review only)',
      ...(withdrawn.length > 0
        ? ['', formatWithdrawnAnswers(withdrawn), '', `In \`replies\`, for ${[...withdrawn.map(w => w.item_id), ...markIds].join(' and ')}: ${ownForms}`]
        : []),
      ...(alarmResultRule.length > 0 ? ['', ...alarmResultRule] : []),
      '',
      'RETURN STRICT JSON AND NOTHING ELSE:',
      wfOn
        ? `{"replies":[{"item_id":"P1","action":"ACCEPT|HOLD","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on ACCEPT break)","quoted_answer":"verbatim substring from laid answer block (required on ACCEPT break or MISSES)","why_not_fit":"why quoted answer fails to fit pressed_verse (required on ACCEPT break)","meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"}],"both_agree":"<only when both AGREES>","rows_answered":[{"rows":["Book Ch:V"],"words":"...","answer":"..."}],"missed_half":"<only on half-answer MISSES>",${prints.length > 0 ? '"shown":[...],' : ''}${reconLayers},"reason":"..."}]${resultStatementTail()}}`
        : `{"replies":[{"item_id":"P1","action":"ACCEPT|HOLD","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on ACCEPT break)","quoted_answer":"verbatim substring from laid answer block (required on ACCEPT break or MISSES)","why_not_fit":"why quoted answer fails to fit pressed_verse (required on ACCEPT break)",${prints.length > 0 ? '"shown":[...],' : ''}${reconLayers},"reason":"..."}]${resultStatementTail()}}`,
    ].join('\n');
  }
  return [
    ...(phase2Notice ? [JUDGES_NOTICE, '', buildJudgesInspectionBlock(useN5), ''] : []),
    JUDGE_ENFORCER_OPERATOR_MANTRA,
    '',
    JUDGE_FOUR_LAYER_CORE,
    '',
    COMPREHENSION_LINE,
    'BOUNDED RECONSIDERATION (`E-RECON`): The blind Central Enforcer reached a different grade on the item(s) below. You keep the decision. Emit EXACTLY ONE reply (`ACCEPT` or `HOLD`) for EVERY listed item ID -- never omit a listed ID, and NEVER re-emit the full `{links, answer_checks, collisions}` ledger:',
    acceptWords('- `ACCEPT`: change your grade to match the Central Enforcer\'s listed grade (`new_grade` MUST equal the Central Enforcer\'s grade for that item) with full 4-layer grounding (`layers.l1`..`layers.l4`).').replace(/\.$/, () => excepted + '.'),
    wfOn
      ? '  * On `ACCEPT -> DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN`, you MUST include exact 1611 KJV `pressed_verse`, verbatim `quoted_answer` copied from that side\'s laid answer block at that verse, `why_not_fit`, `meanings`, and `rows_answered` answering every printed row of that side (never copy `layers.l4` into `quoted_answer`). On any collision ACCEPT, include `meanings` (and `both_agree` when both rulings are AGREES).'
      : '  * On `ACCEPT -> DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN`, you MUST include exact 1611 KJV `pressed_verse`, verbatim `quoted_answer` copied from that side\'s laid answer block at that verse, and `why_not_fit` (never copy `layers.l4` into `quoted_answer`).',
    wfOn
      ? '  * On `ACCEPT -> MISSES`, you MUST include verbatim `quoted_answer` copied from that side\'s laid answer block when an answer block exists, `rows_answered` answering every printed row of that side, and `missed_half` (words of the pressed verse left out) when that side\'s meaning is not ruled against.'
      : '  * On `ACCEPT -> MISSES`, you MUST include verbatim `quoted_answer` copied from that side\'s laid answer block when an answer block exists.',
    ...(prints.length > 0
      ? [reconWordsDraft3(RECON_SHOWN_WORDS), ...(prints.some(p => p.lift) ? [LIFT_WORDS] : []), reconShownForms(prints)]
      : ['- `HOLD`: keep your grade ONLY by directly refuting the Enforcer\'s cited `[L1]-[L3]` rows across all four layers (`layers.l1`..`layers.l4`)' + excepted + '.']),
    ...enforcerIsNoGround(),
    '- KEYSTONE CONCEDE RULE (both sides): a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. On a keystone the Central Enforcer grades `CONCEDED` on that ground, `HOLD` stands only when the quoted words are not that side\'s own words, or when the rows do not set them against the keystone.',
    ...(conseqOn ? [`- ${VERBATIM_LINKS_RULE_LINE}`] : []),
    `- Any layerless${excepted}, malformed, contradictory, or mismatched-grade reply is automatically refused and your prior grade stands unchanged.`,
    ...(diffs.some(d => d.kind === 'answer_check') || markIds.length > 0 ? checkConditionLines(checkStatementIs('reason'), ...(prints.some(p => p.kind === 'answer_check') ? [CHECK_SHOWN_TOO] : [])).map(l => `- ${l}`) : []),
    alarmNote,
    ...(dualAlarm
      ? ['- For items NOT listed under DISAGREEING ITEMS below, you may leave them unmentioned to keep your prior grade, or include an entry in `replies` (`"action":"ACCEPT"`, `"item_id"`, `"new_grade"`, full 4-layer grounding (`layers.l1`..`layers.l4` and `links`), and every required field for that grade, whichever way the grade changes and on whichever side) if re-reading the record changes your grade on that item.']
      : []),
    'DISAGREEING ITEMS:',
    ...(diffs.some(d => d.kind === 'link' && formatLastWordsLine(lastWords, d.item_id)) ? [LAST_WORDS_SENTENCE] : []),
    diffLines || '(none -- 0 vs 0 Alarm review only)',
    ...(withdrawn.length > 0
      ? ['', formatWithdrawnAnswers(withdrawn), '', `In \`replies\`, for ${[...withdrawn.map(w => w.item_id), ...markIds].join(' and ')}: ${ownForms}`]
      : []),
    ...(reconResultRule.length > 0 ? ['', ...reconResultRule] : []),
    '',
    'RETURN STRICT JSON AND NOTHING ELSE:',
    wfOn
      ? `{"replies":[{"item_id":"P1","action":"ACCEPT|HOLD","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on ACCEPT break)","quoted_answer":"verbatim substring from laid answer block (required on ACCEPT break or MISSES)","why_not_fit":"why quoted answer fails to fit pressed_verse (required on ACCEPT break)","meanings":[{"side":"DEFENDER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"},{"side":"CHALLENGER","meaning":"...","laid":["Book Ch:V"],"ruling":"AGREES|RULED AGAINST|UNFOOTED"}],"both_agree":"<only when both AGREES>","rows_answered":[{"rows":["Book Ch:V"],"words":"...","answer":"..."}],"missed_half":"<only on half-answer MISSES>",${prints.length > 0 ? '"shown":[...],' : ''}${reconLayers},"reason":"..."}]${resultStatementTail()}}`
      : `{"replies":[{"item_id":"P1","action":"ACCEPT|HOLD","new_grade":"...","pressed_verse":"Book Ch:V \\"exact KJV\\" (required on ACCEPT break)","quoted_answer":"verbatim substring from laid answer block (required on ACCEPT break or MISSES)","why_not_fit":"why quoted answer fails to fit pressed_verse (required on ACCEPT break)",${prints.length > 0 ? '"shown":[...],' : ''}${reconLayers},"reason":"..."}]${resultStatementTail()}}`,
  ].join('\n');
}
```

---

## RENDERED SENTENCE-BY-SENTENCE SUMMARY OF THE EXACT CHANGED LINES (for quick operator review)

### Case 1: `dualAlarm === true && diffs.length === 0` (Alarm-only review, live switches ON)

- **OLD header & rules (`panel_prompts.ts:2618-2619, 2632, 2641`):**
  ```text
  BOUNDED RECONSIDERATION (`E-RECON`): The blind Central Enforcer reached a different grade on the item(s) below. You keep the decision. Emit EXACTLY ONE reply (`ACCEPT` or `HOLD`) for EVERY listed item ID -- never omit a listed ID, and NEVER re-emit the full `{links, answer_checks, collisions}` ledger:
  - `ACCEPT`: change your grade to match the Central Enforcer's listed grade (`new_grade` MUST equal the Central Enforcer's grade for that item) with full 4-layer grounding (`layers.l1`..`layers.l4`).
  ...
  - Any layerless, malformed, contradictory, or mismatched-grade reply is automatically refused and your prior grade stands unchanged.
  ...
  If you change any grade in this reply, give `result_statement` once more in it. `result_statement`: for each side, by the grades you gave: which of its links stand and which do not, its keystone first, and the rows and words, from the layers you gave, that decided it. It changes no grade.
  ```
- **NEW header & rules (only when `dualAlarm === true && diffs.length === 0`):**
  ```text
  BOUNDED RECONSIDERATION (`E-RECON`, 0 vs 0 Alarm review): Both chains currently stand at 0 failed links while the Central Enforcer had no differing items. You keep the decision on every link, answer check, and collision.
  - If you keep all of your prior grades unchanged, return `{"replies":[],"result_statement":"..."}`.
  - If on re-reading the record you change any link, answer check, or collision grade, emit one entry in `replies` with `"action":"ACCEPT"`, `"item_id"`, your `"new_grade"`, full 4-layer grounding (`layers.l1`..`layers.l4` and `links`), and every required field for that grade, whichever way the grade changes and on whichever side (for a break: exact 1611 KJV `pressed_verse`, verbatim `quoted_answer`, `why_not_fit`, and any matching `answer_check` updated to `MISSES`).
  ...
  - Any layerless, malformed, or contradictory reply is sent back once and, if still uncured, refused so your prior grade stands unchanged.
  ...
  Include `result_statement` whether or not you change any grade. `result_statement`: for each side, by the grades you gave: which of its links stand and which do not, its keystone first, and the rows and words, from the layers you gave, that decided it. It changes no grade.
  ```
  *(Note: when a withdrawn answer is on the page (`withdrawn.length > 0`), bullet 1 renders instead: ``- Give one entry in `replies` for each item asked under the withdrawn answer below. If you keep all of your other prior grades unchanged, return no other entry.``; when `DECISION_STATEMENTS_ENABLED` is OFF, `resultStatementTail()` is empty so bullet 1 without a withdrawn answer renders `{"replies":[]}` and the `result_statement` line is omitted.)*

### Case 2: `dualAlarm === true && diffs.length > 0` (Disagreeing items plus 0 vs 0 Alarm)

- **OLD:** No line tells the judge how to change a non-listed item during the alarm.
- **NEW (one neutral bullet added immediately after `alarmNote`, right above `DISAGREEING ITEMS:`):**
  ```text
  - For items NOT listed under DISAGREEING ITEMS below, you may leave them unmentioned to keep your prior grade, or include an entry in `replies` (`"action":"ACCEPT"`, `"item_id"`, `"new_grade"`, full 4-layer grounding (`layers.l1`..`layers.l4` and `links`), and every required field for that grade, whichever way the grade changes and on whichever side) if re-reading the record changes your grade on that item.
  ```
