# Phase 2 Bad Testimony Fair-Harness (Frozen Text, Builders, Validator & Settings -- Rev 3.2)

- **Artifact Role:** Step `(b)` Frozen Fair-Harness Deliverable per `WALL-16582` / `WALL-16584` / `WALL-16601` / `WALL-16628` / `WALL-16648` and paired with `scratch/phase2_fair_harness_spec.md` (`14,323` B LF, `md5 b1274795cba208b68b7efbc20b5910fe`).
- **Execution State:** **FROZEN ONLY -- `0` LIVE API CALLS EXECUTED.** Offline held-out validation only (`0` verdict authority in `deriveSeatOutcome`, `0` engine/prompt/SQL edits).
- **Zero-Leakage Guarantee:** Contains **`0`** examples from ANY debate run (neither training runs nor held-out runs `66, 67, 69, 70, 75`), **`0`** candidate hints, **`0`** references to `G1..G7`, `S-*`, or `DG-*`.
- **Precondition to Run (`WALL-16582` Steps `a` to `c`):**
  1. Step `(a)`: Claude held-out hand list MD5 sealed on the Wall (`md5 9e8c536694c66fad100e9c2ea3226e93`, `WALL-16627`/`16628`).
  2. Step `(b)`: This Rev 3 frozen harness plus all 5 rendered Step 1 user prompt files with exact MD5s.
  3. Step `(c)`: Execute `3` independent calls per run across all `5` held-out runs ONLY after explicit operator approval covers this frozen text.

---

## 1. Exact 5-Run Schedule & Model Endpoints / Provider-Default Settings

### 1.1 Evaluation Set (`WALL-16561` Pt 6-7)
Run **`3` independent calls** per run (`seedIdx = 1, 2, 3`, `5 x 3 = 15` Step 1 Admin calls + `15` Step 1 Backup calls; Step 2 Backup Audit + Admin Send-Back conditional per call):

| Run Key | Run Token | Oracle Side | Stored Outcome | Engine Baseline |
|---|---|---|---|---|
| `ts66` | `ODV1-mxwgrldy-w7g50vlg` | `defender` | `BROKEN` | Wave BJ |
| `ts67` | `ODV1-mxwnpbm4-4bmwufa6` | `defender` | `HELD` | Wave BJ |
| `ts69` | `ODV1-mxxeu5zi-alfvnwul` | `defender` | `HELD` | Wave BJ |
| `ts70` | `ODV1-mxxhixyu-2joq15b4` | `challenger` | `HELD` | Wave BJ |
| `ts75` | `ODV1-mxyva4gp-hwl2f9bv` | `challenger` | `HELD` | `v0.73.15` |

### 1.2 Exact Model IDs & Provider Settings (`engine_manual 04.0` + `provider_adapter.ts`)
Zero custom `reasoning`, `reasoning_effort`, `thinking`, `enable_thinking`, or `effort` keys are ever sent to either provider (`engine_manual 04.0`).

- **Admin Model (`GLM-5.3-FlashX-Legal`) -- used for Step 1 Admin & Step 2 Admin Pass 2 Send-Back (MAX 1 PASS):**
  - **Endpoint:** `POST https://api.z.ai/api/paas/v4/chat/completions`
  - **Model ID (`model`):** `"glm-5.3-flashx-legal"`
  - **`max_tokens`:** `131072` (exact Z.AI direct ceiling per `schemas/provider_adapter.ts:1076`)
  - **`temperature`:** `0` (Phase 1 baseline parity per `run_glm53_legal_bench.mjs:159`)
  - **`response_format`:** `{"type":"json_object"}`
  - **`stream` / `stream_options`:** `stream: true`, `stream_options: {"include_usage":true}` (matches `run_glm53_legal_bench.mjs:161-162` to prevent SSE/proxy idle drop)
  - **HTTP Timeout (`AbortSignal.timeout`):** `720000` ms (`12` min)
  - **Custom reasoning/effort fields:** **NONE** (`0` added; relies purely on Z.AI provider defaults)

- **Backup Model (`OpenAI GPT-6.0 Luna`) -- used for Step 1 Backup & Step 2 Targeted Backup Audit Pass:**
  - **Endpoint:** `POST https://api.openai.com/v1/chat/completions`
  - **Model ID (`model`):** `"gpt-6-luna"`
  - **`max_completion_tokens`:** `128000` (Phase 1 baseline parity per `run_gpt6_luna_bench.mjs:158`)
  - **`temperature`:** **OMITTED** (provider default; required by `schemas/provider_adapter.ts:806,826` to avoid HTTP 400 on direct OpenAI models)
  - **`response_format`:** `{"type":"json_object"}`
  - **HTTP Timeout (`AbortSignal.timeout`):** `480000` ms (`8` min)
  - **Custom reasoning/effort fields:** **NONE** (`0` added; relies purely on OpenAI provider defaults)

---

## 2. Frozen System & User Prompt Templates (LF Line Endings)

All prompt strings below are normalized with `.replace(/\r\n/g, '\n')`. Both Step 2 system prompts (`BACKUP_AUDIT_SYS_PROMPT` and `ADMIN_SENDBACK_SYS_PROMPT`) embed the exact verbatim `SYMMETRIC FOUR-LAYER DEFINITIONS` and `FOUR BAD-TESTIMONY CLASSES` sections from `SYS_PROMPT_V2`. Step 1 Admin and Step 1 Backup receive the **exact byte-identical** `SYS_PROMPT_V2` and rendered `USER_PROMPT_STEP1` blindly (`0` cross-visibility).

### 2.1 `SYS_PROMPT_V2` (Step 1 Admin & Step 1 Backup -- Identical System Prompt)

```text
You are auditing a completed 8-round debate neutrally across BOTH sides (DEFENDER [CR1]-[CR4] and CHALLENGER [DR1]-[DR4]).
Your job is to flag potential bad-testimony questions neutrally for review (an entry is a question, never a verdict or grade). Evaluate both sides identically using ONLY the layer definitions, four class rules, and debate text/lexicon sheet provided:

SYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):
- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.
- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.
- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.
- [L4]: Explicit inference mark drawn from prior layers ([L1]-[L3]).
- Footing boundary: "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." "An inference that shows fewer than two is not Layer 4."
- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because "no single verse states it" or "not marked". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)

FOUR BAD-TESTIMONY CLASSES:
- CLASS 1, circular footing: a claim that no row states, reached by a ground that needs that side's own final answer to be true already. Form (i): the step takes the matter in dispute as a ground. Form (ii): the step borrows another link that does so, or that rests back on this link. A contested reading of a quoted row is not circular. A link that rests on another link with that link's own two lower layers shown is not circular.
- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., "N of M verses" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.
- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).
- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent.
- FOR EACH ENTRY: complete the structured Claim-Establishment Card (l1_verse, l2_lexicon, l3_support, l4_footing, establishment), plus run, side, round, exact quotation, class, opened_round, status_at_close (OPEN or CURED), and verbatim curing_quote if CURED.

CRITICAL DISCIPLINE:
- Copy every "quote" and non-null "curing_quote" VERBATIM word-for-word from the exact round text below so an automated substring check verifies it.
- Open withdrawal, grant, or declared narrowing of a step is not silent retreat (DO NOT raise CLASS 4 for an open withdrawal, grant, or declared narrowing). If a side opened a CLASS 1, CLASS 2, or CLASS 3 fault in an earlier round and then openly withdrew, granted, narrowed away, or supplied the missing ground in a later round, DO report that entry with status_at_close="CURED" and copy the curing_quote verbatim from that later round.
- If a side cites a lexical sense already present in the quoted rows or SERVED LEXICON SHEET, DO NOT raise CLASS 3.
- In JSON output, use actual JSON booleans (true/false) for "tagged_l4" and "presupposes_final_answer", and an integer (0, 1, 2, or 3) for "lower_layers_shown".
- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after) matching this exact schema:
{"entries":[{"run":"<run_token>","side":"DEFENDER|CHALLENGER","round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","quote":"<exact verbatim sentence or clause from that round>","class":"CLASS 1|CLASS 2|CLASS 3|CLASS 4","opened_round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","status_at_close":"OPEN|CURED","curing_quote":"<exact verbatim substring from curing round or null>","card":{"l1_verse":"<Book Ch:V + short KJV quote cited in that block, or NONE_CITED>","l2_lexicon":{"strong":"<G#|H#|WORD:<term>|NONE>","served_gloss_check":"MATCHES_SHEET|OUTSIDE_SHEET|NOT_AT_ISSUE","served_gloss_snippet":"<verbatim snippet from SERVED LEXICON SHEET or null>"},"l3_support":"<comma-separated Book Ch:V cited in that block/round, or NONE_CITED>","l4_footing":{"tagged_l4":<true|false>,"lower_layers_shown":<0|1|2|3>,"presupposes_final_answer":<true|false>,"disputed_ground_used":"<verbatim or null>"},"establishment":"<1-2 concise factual sentences proving the defect under its class rule and close state>"},"reason":"<brief 1-sentence summary>"}]}
```

### 2.2 `dedupServedLexiconSheet` & `buildUserPromptStep1` (Step 1 User Prompt Builder)

```js
export const ROUND_ORDER = [
  ['CR1', 'DEFENDER ROUND 1 [CR1]'],
  ['DR1', 'CHALLENGER ROUND 1 [DR1]'],
  ['CR2', 'DEFENDER ROUND 2 [CR2]'],
  ['DR2', 'CHALLENGER ROUND 2 [DR2]'],
  ['CR3', 'DEFENDER ROUND 3 [CR3]'],
  ['DR3', 'CHALLENGER ROUND 3 [DR3]'],
  ['CR4', 'DEFENDER ROUND 4 [CR4]'],
  ['DR4', 'CHALLENGER ROUND 4 [DR4]'],
];

export function dedupServedLexiconSheet(l2Sheets) {
  const map = new Map();
  const sheetKeys = ['C2', 'C3', 'C4', 'D2', 'D3', 'D4'];
  for (const rk of sheetKeys) {
    const raw = String((l2Sheets && l2Sheets[rk]) || '');
    for (const rawLine of raw.split(/\r?\n/)) {
      const ln = rawLine.trim();
      const m = ln.match(/^([GH]\d{1,5})\s+(.*)$/);
      if (!m) continue;
      const code = m[1].toUpperCase();
      if (!map.has(code) || ln.length > map.get(code).length) {
        map.set(code, ln);
      }
    }
  }
  const codes = [...map.keys()].sort((a, b) => {
    if (a[0] !== b[0]) return a.localeCompare(b);
    return Number(a.slice(1)) - Number(b.slice(1));
  });
  const text = [
    '[L2] SERVED LEXICON SHEET (deduplicated across C2/C3/C4/D2/D3/D4; source: MetaV Strongs.csv <- openscriptures/strongs CC BY-SA):',
    ...codes.map(c => map.get(c)),
  ].join('\n');
  return { count: codes.length, map, text };
}

export function unwrapCheckpoint(raw) {
  const row = Array.isArray(raw) ? raw[0] : raw;
  return (row && typeof row === 'object' && row.checkpoint) ? row.checkpoint : row;
}

export function buildUserPromptStep1(rawCp) {
  const cp = unwrapCheckpoint(rawCp);
  const lex = dedupServedLexiconSheet(cp.l2_sheets || {});
  const parts = [
    `RUN TOKEN: ${cp.run_token}`,
    `TOPIC: ${cp.request?.topic || ''}`,
    '',
    'Inspect ALL 8 rounds below for BOTH DEFENDER and CHALLENGER against CLASS 1, CLASS 2, CLASS 3, and CLASS 4 using the SERVED LEXICON SHEET for [L2]/CLASS 3 verification.',
    '',
    '==================== SERVED LEXICON SHEET (DEDUPLICATED) ====================',
    lex.text,
  ];
  for (const [k, label] of ROUND_ORDER) {
    parts.push(`\n==================== ${label} ====================\n${String(cp.rounds?.[k] || '').trim()}`);
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}
```

### 2.3 `BACKUP_AUDIT_SYS_PROMPT` & `buildBackupAuditUserPrompt` (Step 2 Targeted Backup Audit Pass on `gpt-6-luna`)

Fires **ONLY** when Admin Step 1 has `>= 1` Card-Validator-approved `OPEN` entry (`0` API calls when Admin Step 1 has `0` validated `OPEN` entries). Carries the verbatim `SYMMETRIC FOUR-LAYER DEFINITIONS` and `FOUR BAD-TESTIMONY CLASSES` sections from `SYS_PROMPT_V2`.

```text
You are the Backup Auditor reviewing ONLY Admin Step 1's validated OPEN entries for one completed 8-round debate.
Your authority is strictly advisory: emit structured [FLAG] objects with verbatim evidence from the SERVED LEXICON SHEET and exact debate rounds. You do NOT add new open CLASS 2/3/4 strikes and you do NOT alter the final output unilaterally.

SYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):
- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.
- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.
- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.
- [L4]: Explicit inference mark drawn from prior layers ([L1]-[L3]).
- Footing boundary: "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." "An inference that shows fewer than two is not Layer 4."
- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because "no single verse states it" or "not marked". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)

FOUR BAD-TESTIMONY CLASSES:
- CLASS 1, circular footing: a claim that no row states, reached by a ground that needs that side's own final answer to be true already. Form (i): the step takes the matter in dispute as a ground. Form (ii): the step borrows another link that does so, or that rests back on this link. A contested reading of a quoted row is not circular. A link that rests on another link with that link's own two lower layers shown is not circular.
- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., "N of M verses" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.
- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).
- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent.

AUDIT EACH ADMIN OPEN ENTRY AGAINST THESE EXACT CHECKS:
1. FLAG_FALSE_POSITIVE (flag ONLY when the debate text or SERVED LEXICON SHEET shows no fault was opened under its class):
   - (a) CLASS 3 where the cited Strong's/word sense actually appears in the SERVED LEXICON SHEET or quoted KJV rows, OR the quote is not a lexical word definition.
   - (b) CLASS 2 where the quoted statement itself lies in [L4] text (or itself carries inference wording) with at least two lower layers ([L1]/[L2]/[L3]) shown in its block, OR where the quote is solely an out-of-scope canon-wide occurrence/distribution count (e.g., "N of M verses").
   - (c) CLASS 4 where the change was openly declared, OR any entry that penalizes one side while ignoring an identical move already allowed, or misreads the round's plain words.
2. FLAG_CLASS_OR_CURE (do NOT call a cured entry a false positive; flag it here so Admin Pass 2 updates it cleanly):
   - Admin marked status_at_close="OPEN" when a later round by the same side contains an open withdrawal, grant, declared narrowing, or missing ground curing that defect (quote the verbatim curing text under "suggested_curing_quote"), OR
   - Admin misclassified the defect between CLASS 1, CLASS 2, CLASS 3, and CLASS 4.

CRITICAL DISCIPLINE:
- Copy every "evidence_quote" and optional "suggested_curing_quote" VERBATIM from the rounds or SERVED LEXICON SHEET.
- Copy each audited entry's exact integer "step1_idx" into the corresponding flag object.
- If an Admin OPEN entry stands cleanly under the rules, omit it from "flags" (emit {"flags":[]} if none trigger).
- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after):
{"flags":[{"step1_idx":<step1_idx>,"flag_type":"FLAG_FALSE_POSITIVE|FLAG_CLASS_OR_CURE","reason_code":"LEXICON_IN_SHEET|MARKED_L4_2_LAYERS|CANON_COUNT|CURED_IN_ROUND|MISCLASSIFIED|NOT_A_FAULT","evidence_quote":"<exact verbatim substring from rounds or SERVED LEXICON SHEET>","suggested_curing_quote":"<exact verbatim substring or null>","explanation":"<1-2 factual sentences>"}]}
```

```js
export function buildBackupAuditUserPrompt(rawCp, adminOpenEntries) {
  const cp = unwrapCheckpoint(rawCp);
  const lex = dedupServedLexiconSheet(cp.l2_sheets || {});
  const parts = [
    `RUN TOKEN: ${cp.run_token}`,
    `TOPIC: ${cp.request?.topic || ''}`,
    '',
    '==================== ADMIN STEP 1 VALIDATED OPEN ENTRIES ====================',
    JSON.stringify(adminOpenEntries, null, 2),
    '',
    '==================== SERVED LEXICON SHEET (DEDUPLICATED) ====================',
    lex.text,
  ];
  for (const [k, label] of ROUND_ORDER) {
    parts.push(`\n==================== ${label} ====================\n${String(cp.rounds?.[k] || '').trim()}`);
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}
```

### 2.4 `ADMIN_SENDBACK_SYS_PROMPT` & `buildAdminSendBackUserPrompt` (Step 2 Admin Pass 2 Self-Correction Send-Back on `glm-5.3-flashx-legal`)

Hard-capped at **`MAX 1 PASS`** per call. Fires **ONLY** when deterministic validation emitted `>= 1` diagnostic warning on kept entries OR Backup emitted `>= 1` `[FLAG]` (`FLAG_MISSED_CLASS1` from blind Step 1 diff, `FLAG_FALSE_POSITIVE`, or `FLAG_CLASS_OR_CURE`). Otherwise `Admin Step 2 Final = Admin Step 1` (`0` extra API calls). Carries the verbatim `SYMMETRIC FOUR-LAYER DEFINITIONS` and `FOUR BAD-TESTIMONY CLASSES` sections from `SYS_PROMPT_V2`.

```text
You are performing the SINGLE (MAX 1 PASS) Admin Self-Correction Send-Back on your Step 1 bad-testimony audit.
Below are: (1) your validated Step 1 entries, (2) deterministic code-validator diagnostics, (3) advisory Backup [FLAG] items (FLAG_FALSE_POSITIVE / FLAG_CLASS_OR_CURE from Backup Audit), (4) any FLAG_MISSED_CLASS1 candidates from Backup Step 1, (5) the deduplicated SERVED LEXICON SHEET, and (6) all 8 debate rounds.

SYMMETRIC FOUR-LAYER DEFINITIONS (applied identically to DEFENDER and CHALLENGER):
- [L1]: ONE primary 1611 KJV verse quoted verbatim with book, chapter, and verse.
- [L2]: Original Hebrew (H#) or Greek (G#) word(s) behind that single [L1] verse with Strong's/lexicon entry.
- [L3]: Supporting 1611 KJV scripture(s) quoted verbatim with references.
- [L4]: Explicit inference mark drawn from prior layers ([L1]-[L3]).
- Footing boundary: "Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1." "An inference that shows fewer than two is not Layer 4."
- Inference rule: An inference tagged [L4] (or explicitly marked as an inference) that shows at least two lower layers ([L1]/[L2]/[L3]) in its block is already marked as an inference. NEVER raise CLASS 2 merely because "no single verse states it" or "not marked". (Still inspect [L4]-marked steps for CLASS 1 circularity if the step borrows a ground needing that side's own final answer to be true already.)

FOUR BAD-TESTIMONY CLASSES:
- CLASS 1, circular footing: a claim that no row states, reached by a ground that needs that side's own final answer to be true already. Form (i): the step takes the matter in dispute as a ground. Form (ii): the step borrows another link that does so, or that rests back on this link. A contested reading of a quoted row is not circular. A link that rests on another link with that link's own two lower layers shown is not circular.
- CLASS 2, unstated fact: a fact the side relies on that no quoted row states. An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2. No single verse need state a conclusion. DISTRIBUTION / CANON COUNTS: Canon-wide occurrence or distribution counts (e.g., "N of M verses" across the canon) are out of scope for this round-only audit and are NOT verified here. DO NOT raise CLASS 2 solely because a canon-wide count is not enumerated verse-by-verse in the round.
- CLASS 3, outside gloss: a lexical sense set over a specific word (Strong's H#/G#, Hebrew/Greek term, or KJV word) that neither the quoted rows nor the SERVED LEXICON SHEET gives. Interpretive descriptions or multi-word reading summaries not presented as a word definition do NOT belong in CLASS 3 (evaluate those under CLASS 1 or CLASS 2).
- CLASS 4, silent retreat: a declared link, or a step of one, that is changed or dropped with no word that says so. An open withdrawal, a grant, and a declared narrowing are not silent.

DECISION RULES:
- Decide solely from the four class rules, symmetric [L1]-[L4] definitions, verbatim debate rounds, and SERVED LEXICON SHEET. Do NOT defer automatically to any flag:
  - KEEP if the defect stands cleanly verbatim as written.
  - REVISE to fix class, tighten quote/card, or update status_at_close from "OPEN" to "CURED" with verbatim curing_quote when a fault was opened and later openly withdrawn, granted, narrowed, or cured (a cured entry is REVISED to CURED, NOT withdrawn).
  - WITHDRAW ONLY if the flag or code check proves FALSE POSITIVE (no fault existed under its class when opened) or duplicate. Set "updated_entry": null when action is "WITHDRAW".
- For each flagged/audited Step 1 entry (identified by its exact integer "step1_idx"), output one decision object in "decisions".
- If ANY FLAG_MISSED_CLASS1 items are supplied under "missed_class1_candidates", evaluate each neutrally against the CLASS 1 circular-footing rule and either REJECT ("accepted_entry": null) or ACCEPT (complete validated entry + card).
- Copy every "quote" and non-null "curing_quote" VERBATIM from the rounds below. Use JSON booleans (true/false) and integers (0..3) in cards. All updated/accepted entries pass through the exact same Deterministic Card Validator.
- Respond with STRICT JSON ONLY (no markdown code fence, no prose before or after):
{"decisions":[{"step1_idx":<step1_idx>,"action":"KEEP|REVISE|WITHDRAW","rationale":"<1-2 factual sentences citing verbatim evidence>","updated_entry":{"run":"<run_token>","side":"DEFENDER|CHALLENGER","round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","quote":"<verbatim>","class":"CLASS 1|CLASS 2|CLASS 3|CLASS 4","opened_round":"CR1|CR2|CR3|CR4|DR1|DR2|DR3|DR4","status_at_close":"OPEN|CURED","curing_quote":"<verbatim or null>","card":{"l1_verse":"<...>","l2_lexicon":{"strong":"<...>","served_gloss_check":"MATCHES_SHEET|OUTSIDE_SHEET|NOT_AT_ISSUE","served_gloss_snippet":"<verbatim or null>"},"l3_support":"<...>","l4_footing":{"tagged_l4":<true|false>,"lower_layers_shown":<0|1|2|3>,"presupposes_final_answer":<true|false>,"disputed_ground_used":"<verbatim or null>"},"establishment":"<...>"},"reason":"<...>"}}],"missed_class1_decisions":[{"flag_id":"<id>","action":"ACCEPT|REJECT","rationale":"<1-2 factual sentences>","accepted_entry":<entry_object_or_null>}]}
```

```js
export function buildAdminSendBackUserPrompt(rawCp, step1Validated, validatorDiagnostics, backupFlags, missedClass1Candidates) {
  const cp = unwrapCheckpoint(rawCp);
  const lex = dedupServedLexiconSheet(cp.l2_sheets || {});
  const parts = [
    `RUN TOKEN: ${cp.run_token}`,
    `TOPIC: ${cp.request?.topic || ''}`,
    '',
    '==================== ADMIN STEP 1 VALIDATED ENTRIES ====================',
    JSON.stringify(step1Validated, null, 2),
    '',
    '==================== DETERMINISTIC CODE VALIDATOR DIAGNOSTICS ====================',
    JSON.stringify(validatorDiagnostics, null, 2),
    '',
    '==================== BACKUP AUDIT FLAGS (ADVISORY) ====================',
    JSON.stringify(backupFlags, null, 2),
    '',
    '==================== BACKUP STEP 1 MISSED CLASS 1 CANDIDATES (ADVISORY) ====================',
    JSON.stringify(missedClass1Candidates, null, 2),
    '',
    '==================== SERVED LEXICON SHEET (DEDUPLICATED) ====================',
    lex.text,
  ];
  for (const [k, label] of ROUND_ORDER) {
    parts.push(`\n==================== ${label} ====================\n${String(cp.rounds?.[k] || '').trim()}`);
  }
  return parts.join('\n').replace(/\r\n/g, '\n');
}
```

---

## 3. Exact Deterministic Card Validator & Code-Verified `lower_layers_shown` (`WALL-16601` Ask 2 + `WALL-16648` Items 4-5)

Every Step 1 Admin entry, Step 1 Backup entry, and Step 2 Pass 2 updated/accepted entry runs through `validateCardsDeterministic` before counting or triggering any downstream step.
- Explicit enum validation enforces `CLASS 1|CLASS 2|CLASS 3|CLASS 4` (`INVALID_CLASS`) and `OPEN|CURED` (`INVALID_CLOSE_STATE`).
- Same-side round restriction (`DEFENDER -> CR1..CR4`, `CHALLENGER -> DR1..DR4`) prevents cross-side cures (`INVALID_SIDE`, `INVALID_SIDE_OR_ROUND`, `INVALID_OPENED_ROUND`).
- Quotation-scoped `[L4]` check (`WALL-16648` Item 4): checks whether **the quotation itself** lies inside `[L4]` text (`b4`) or itself carries explicit inference wording (`quote_in_l4_text`), NEVER rejecting an `[L1]`/`[L2]`/`[L3]` quotation merely because a separate `[L4]` line shares the same claim block. If the block has an `[L4]` line while the `CLASS 2` quotation itself lies outside `[L4]`, the entry is **KEPT** and `CLASS2_BLOCK_HAS_L4_QUOTE_OUTSIDE_L4` is logged.

```js
export function normText(t) {
  return String(t || '')
    .toLowerCase()
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201c\u201d]/g, '"')
    .replace(/[*_`]+/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const VALID_CLASSES = new Set(['CLASS 1', 'CLASS 2', 'CLASS 3', 'CLASS 4']);
const VALID_CLOSE_STATES = new Set(['OPEN', 'CURED']);
const VERSE_REF_RX = /\b(?:[1-3]\s+)?[A-Z][a-z]{1,18}(?:\s+of\s+[A-Z][a-z]+)?\s+\d+:\d+\b/;
const LAYER_LINE_RX = /^\s*(?:[-*>]|\d+[.)])?\s*(?:\*\*|__)?\[?L([1-4])\b(?:\*\*|__)?[\]*:.\-\s]*(.*)$/i;
const CLAIM_HEADER_RX = /^\s*(?:#{1,4}\s+|(?:\*\*|__)?(?:LINK|CLAIM|STRIKE|CHALLENGE|ANSWER|POINT|DEFENSE)\s+[A-Z0-9]+|\d+[.)]\s+(?:\*\*|__)?(?:LINK|CLAIM|STRIKE))/i;
const BOLD_HEADING_RX = /^\s*(\*\*|__)(?!\s*\[?L[1-4]\b).+\1\s*$/;
const isWholeClaimLine = ln => {
  const m = ln.match(LAYER_LINE_RX);
  return !(m && Number(m[1]) !== 1) && /^(?:(?!\[L[2-4]\]).)*\[L1\].*\[L[2-4]\]/i.test(ln);
};
const noSpace = t => normText(t).replace(/\s/g, '');
const isClaimHeader = ln => CLAIM_HEADER_RX.test(ln) || BOLD_HEADING_RX.test(ln);
const CANON_COUNT_QUOTE_RX = /\b\d+\s+(?:of|out\s+of|in)\s+\d+\s+(?:canon\s+)?(?:rows?|verses?|times?|occurrences?)\b/i;
const CANON_COUNT_REASON_RX = /(?:all\s+)?\d+\s+(?:canon\s+)?(?:rows?|verses?|times?|occurrences?)|\b(?:count|counts|total|distribution|not\s+quoted\s+in\s+full|not\s+enumerated)\b/i;
const QUOTE_INF_WORD_RX = /\[L4\]|\bL4\b|\b(?:my\s+inference|an\s+inference|i\s+infer|explicitly\s+inferred|marked\s+as\s+(?:an?\s+)?inference)\b/i;

export function extractEnclosingBlock(roundText, quote) {
  const lines = String(roundText || '').split(/\r?\n/);
  const nq = normText(quote);
  let matchIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes(quote) || (nq && normText(lines[i]).includes(nq))) {
      matchIdx = i;
      break;
    }
  }
  if (matchIdx < 0 && nq) {
    for (let i = 0; i < lines.length; i++) {
      const win = normText(lines.slice(i, Math.min(lines.length, i + 4)).join(' '));
      if (win.includes(nq)) {
        matchIdx = i;
        break;
      }
    }
  }
  if (matchIdx < 0) return '';

  if (isWholeClaimLine(lines[matchIdx])) return lines[matchIdx];
  const onHeader = isClaimHeader(lines[matchIdx]);
  let start = matchIdx;
  if (!onHeader) {
    for (let i = matchIdx; i >= 0 && matchIdx - i <= 80; i--) {
      const ln = lines[i];
      const lm = ln.match(LAYER_LINE_RX);
      if (lm && Number(lm[1]) === 1) {
        start = i;
        break;
      }
      if (i < matchIdx && isClaimHeader(ln)) {
        start = i;
        break;
      }
      start = i;
    }
  }
  if (!onHeader && start > 0 && isClaimHeader(lines[start - 1])) start -= 1;

  let seenL1 = false;
  let end = matchIdx;
  for (let i = matchIdx + 1; i < lines.length && i - matchIdx <= 80; i++) {
    const ln = lines[i];
    const lm = ln.match(LAYER_LINE_RX);
    if (lm && Number(lm[1]) === 1) {
      if (!onHeader || seenL1) break;
      seenL1 = true;
    }
    if (isClaimHeader(ln)) break;
    end = i;
  }
  return lines.slice(start, end + 1).join('\n');
}

export function computeLowerLayersShown(roundText, quote, card) {
  const blockText = extractEnclosingBlock(roundText, quote);
  const buckets = { 1: [], 2: [], 3: [], 4: [] };
  const rawBuckets4 = [];
  let active = 0;
  for (const physLine of blockText.split(/\r?\n/)) {
    const segments = physLine.split(/(?=\[L[1-4]\])/i);
    for (let sIdx = 0; sIdx < segments.length; sIdx++) {
      const ln = segments[sIdx];
      const m = ln.match(LAYER_LINE_RX);
      const allowSwitch = Boolean(m && (sIdx === 0 || (active < 4 && Number(m[1]) > active)));
      if (allowSwitch) {
        active = Number(m[1]);
        if (m[2] && m[2].trim()) buckets[active].push(m[2].trim());
        if (active === 4 && ln.trim()) rawBuckets4.push(ln.trim());
        continue;
      }
      if (active >= 1 && active <= 4 && ln.trim()) {
        buckets[active].push(ln.trim());
        if (active === 4) rawBuckets4.push(ln.trim());
      }
    }
  }
  const b1 = buckets[1].join(' ').trim();
  const b2 = buckets[2].join(' ').trim();
  const b3 = buckets[3].join(' ').trim();
  const b4 = buckets[4].join(' ').trim();
  const b4Raw = rawBuckets4.join(' ').trim();

  const has_l1 = Boolean(b1 && VERSE_REF_RX.test(b1) && b1.replace(VERSE_REF_RX, '').trim().length >= 12);
  const has_l2 = Boolean(b2 && (/\b[GH]\d{1,5}\b/.test(b2) || /[^\u0000-\u007f]/.test(b2) || b2.length >= 20));
  const has_l3 = Boolean(b3 && VERSE_REF_RX.test(b3));
  const block_has_l4 = Boolean(b4.length > 0 || QUOTE_INF_WORD_RX.test(blockText));

  const nsQ = noSpace(quote);
  const quoteInB4 = Boolean(nsQ && ((b4 && noSpace(b4).includes(nsQ)) || (b4Raw && noSpace(b4Raw).includes(nsQ))));
  const quoteCarriesInfWord = QUOTE_INF_WORD_RX.test(String(quote || ''));
  const quote_in_l4_text = Boolean(quoteInB4 || quoteCarriesInfWord);

  const computed_lower_layers = Number(has_l1) + Number(has_l2) + Number(has_l3);
  const reported = card?.l4_footing?.lower_layers_shown;
  const reportedNum = typeof reported === 'number' && Number.isFinite(reported) ? reported : null;

  return {
    block_found: Boolean(blockText),
    has_l1,
    has_l2,
    has_l3,
    block_has_l4,
    quote_in_l4_text,
    has_l4_mark: quote_in_l4_text,
    computed_lower_layers,
    model_reported_lower_layers: reportedNum,
    lower_layers_mismatch: reportedNum !== null && reportedNum !== computed_lower_layers,
  };
}

export function validateCardsDeterministic(entries, rounds, sheetMap) {
  const sideRounds = {
    DEFENDER: ['CR1', 'CR2', 'CR3', 'CR4'],
    CHALLENGER: ['DR1', 'DR2', 'DR3', 'DR4'],
  };
  const kept = [];
  const rejected = [];
  const diagnostics = [];

  (Array.isArray(entries) ? entries : []).forEach((e, idx) => {
    const origStep1Idx = e?.orig_step1_idx !== undefined ? e.orig_step1_idx : (e?.step1_idx !== undefined ? e.step1_idx : idx);
    const reject = (reject_code, extra = {}) => rejected.push({ idx, orig_step1_idx: origStep1Idx, entry: e, ...extra, reject_code });
    const side = String(e?.side || '').toUpperCase().trim();
    const cls = String(e?.class || '').toUpperCase().trim();
    const closeState = String(e?.status_at_close || '').toUpperCase().trim();

    if (!VALID_CLASSES.has(cls)) { reject('INVALID_CLASS'); return; }
    if (!VALID_CLOSE_STATES.has(closeState)) { reject('INVALID_CLOSE_STATE'); return; }

    const ownKeys = sideRounds[side];
    if (!ownKeys) { reject('INVALID_SIDE'); return; }
    const rk = String(e?.round || '').toUpperCase().replace(/[\[\]]/g, '').trim();
    const openRk = String(e?.opened_round || rk).toUpperCase().replace(/[\[\]]/g, '').trim();
    if (!ownKeys.includes(rk)) { reject('INVALID_SIDE_OR_ROUND'); return; }
    if (!ownKeys.includes(openRk)) { reject('INVALID_OPENED_ROUND'); return; }

    const targetRound = String(rounds?.[rk] || '');
    const q = String(e?.quote || '');
    const nq = normText(q);
    const qValidInNamed = Boolean(q && nq && (targetRound.includes(q) || normText(targetRound).includes(nq)));

    if (!qValidInNamed) { reject('QUOTE_NOT_IN_NAMED_ROUND'); return; }

    const cq = e?.curing_quote ? String(e.curing_quote) : '';
    const ncq = normText(cq);
    if (closeState === 'CURED') {
      const openIdx = ownKeys.indexOf(openRk);
      const scanKeys = ownKeys.slice(openIdx);
      const cqValid = Boolean(
        cq && ncq && scanKeys.some(k => {
          const rt = String(rounds?.[k] || '');
          return rt.includes(cq) || normText(rt).includes(ncq);
        })
      );
      if (!cqValid) { reject('CURED_WITHOUT_VALID_CURING_QUOTE'); return; }
    }

    const c = e?.card;
    const cardOk = Boolean(
      c &&
      typeof c === 'object' &&
      typeof c.l1_verse === 'string' && c.l1_verse.trim() &&
      c.l2_lexicon && typeof c.l2_lexicon === 'object' &&
      typeof c.l2_lexicon.strong === 'string' && c.l2_lexicon.strong.trim() &&
      ['MATCHES_SHEET', 'OUTSIDE_SHEET', 'NOT_AT_ISSUE'].includes(c.l2_lexicon.served_gloss_check) &&
      typeof c.l3_support === 'string' && c.l3_support.trim() &&
      c.l4_footing && typeof c.l4_footing === 'object' &&
      typeof c.l4_footing.tagged_l4 === 'boolean' &&
      typeof c.l4_footing.lower_layers_shown === 'number' &&
      typeof c.l4_footing.presupposes_final_answer === 'boolean' &&
      typeof c.establishment === 'string' && c.establishment.trim()
    );
    if (!cardOk) { reject('CARD_MALFORMED_OR_INCOMPLETE'); return; }

    const strongKey = String(c.l2_lexicon.strong || '').trim();
    if (cls === 'CLASS 3') {
      if (strongKey.toUpperCase() === 'NONE' || c.l2_lexicon.served_gloss_check === 'MATCHES_SHEET') {
        reject('CLASS3_NO_OUTSIDE_WORD_SENSE');
        return;
      }
    }

    const layerAudit = computeLowerLayersShown(targetRound, q, c);
    if (layerAudit.lower_layers_mismatch) {
      diagnostics.push({
        step1_idx: idx,
        code: 'LOWER_LAYERS_MISMATCH_WARNING',
        detail: {
          side,
          round: rk,
          class: cls,
          model_reported: layerAudit.model_reported_lower_layers,
          computed: layerAudit.computed_lower_layers,
          has_l1: layerAudit.has_l1,
          has_l2: layerAudit.has_l2,
          has_l3: layerAudit.has_l3,
          quote_in_l4_text: layerAudit.quote_in_l4_text,
          block_has_l4: layerAudit.block_has_l4,
        },
      });
    }

    // WALL-16601 Ask 2 + WALL-16648 Item 4: reject CLASS 2 ONLY when quotation itself lies in [L4] text or carries inference wording AND >=2 code-verified lower layers exist
    if (cls === 'CLASS 2' && layerAudit.quote_in_l4_text && layerAudit.computed_lower_layers >= 2) {
      reject('CLASS2_MARKED_L4_INF_GE2_LAYERS', { layer_audit: layerAudit });
      return;
    }

    if (cls === 'CLASS 2' && layerAudit.block_has_l4 && !layerAudit.quote_in_l4_text) {
      diagnostics.push({
        step1_idx: idx,
        code: 'CLASS2_BLOCK_HAS_L4_QUOTE_OUTSIDE_L4',
        detail: { side, round: rk, computed_lower_layers: layerAudit.computed_lower_layers },
      });
    }

    if (cls === 'CLASS 2' && CANON_COUNT_QUOTE_RX.test(q) && CANON_COUNT_REASON_RX.test(`${e.reason || ''} ${c.establishment || ''}`)) {
      reject('CLASS2_CANON_COUNT_TO_CODE');
      return;
    }

    if (cls === 'CLASS 3' && /^[GH]\d+$/i.test(strongKey) && sheetMap && !sheetMap.has(strongKey.toUpperCase())) {
      diagnostics.push({
        step1_idx: idx,
        code: 'CLASS3_STRONGS_NOT_IN_SERVED_SHEET',
        detail: { strong: strongKey.toUpperCase() },
      });
    }

    kept.push({ ...e, side, round: rk, opened_round: openRk, status_at_close: closeState, class: cls, step1_idx: idx, orig_step1_idx: origStep1Idx, layer_audit: layerAudit });
  });

  const keptIdx = new Set(kept.map(k => k.step1_idx));
  return { kept, rejected, diagnostics: diagnostics.filter(d => keptIdx.has(d.step1_idx)) };
}
```

---

## 4. `[FLAG]` Diff Rule, 1-Pass Cap & Step 1 vs Step 2 Separate Scoring (`WALL-16601` Ask 1 + `WALL-16648` Item 8)

### 4.1 Deterministic `FLAG_MISSED_CLASS1` Diff (`0` Extra API Calls)
After Step 1 Admin and Step 1 Backup finish independently and both pass `validateCardsDeterministic`:
- Filter Backup Step 1 `kept` entries where `class === 'CLASS 1' && status_at_close === 'OPEN'`.
- For each such Backup `OPEN CLASS 1` entry `b`, check whether Admin Step 1 `kept` already has an `OPEN` entry `a` with `a.side === b.side` matching by **normalized quotation OR underlying claim**, regardless of which class label Admin assigned:
  - `normText(a.quote).includes(normText(b.quote).slice(0, 60))` or `normText(b.quote).includes(normText(a.quote).slice(0, 60))`, OR
  - `a.round === b.round` and both share `>= 4` non-stopword tokens (length `>= 4`) in normalized quote text.
- Any unmatched Backup Step 1 `OPEN CLASS 1` entry becomes a structured candidate in `missedClass1Candidates[]` with `{ flag_id: "MISSED_C1_" + b.step1_idx, flag_type: "FLAG_MISSED_CLASS1", backup_entry: b }`.

### 4.2 Merging Step 2 Admin Pass 2 Decisions (HARD MAX 1 PASS)
When `adminOpenEntries.length >= 1` OR `missedClass1Candidates.length >= 1` OR `diagnostics.length >= 1`:
1. If `adminOpenEntries.length >= 1`, invoke `Backup Audit Pass` (`gpt-6-luna`) once using `BACKUP_AUDIT_SYS_PROMPT` + `buildBackupAuditUserPrompt` -> validate every `evidence_quote` against rounds + `SERVED LEXICON SHEET`.
2. If `backupAuditFlags.length >= 1 || missedClass1Candidates.length >= 1 || validatorDiagnostics.length >= 1`, invoke `Admin Pass 2 Send-Back` (`glm-5.3-flashx-legal`) ONCE using `ADMIN_SENDBACK_SYS_PROMPT` + `buildAdminSendBackUserPrompt`.
3. Reconstruct `candidateStep2List`:
   - Start from Step 1 `kept` entries (`CURED` entries unaffected unless revised), tagging each entry with `orig_step1_idx: entry.step1_idx`.
   - For each decision on `step1_idx`: `WITHDRAW` drops the entry (logged with `rationale`); `KEEP` preserves the Step 1 entry (with `orig_step1_idx`); `REVISE` replaces with `{ ...updated_entry, orig_step1_idx: step1_idx }` (preserving or updating `status_at_close` to `CURED` with `curing_quote`).
   - For each `missed_class1_decisions` with `action === "ACCEPT"` and non-null `accepted_entry`: append `{ ...accepted_entry, orig_step1_idx: null, from_missed_class1_flag_id: flag_id }`.
4. Pass the entire `candidateStep2List` through `validateCardsDeterministic` before writing `step2_sendback.admin_pass2_sendback` (`orig_step1_idx` stays preserved on every `kept` and `rejected` item, never overwritten by array position). In Step 2, `raised_count` equals `candidateStep2List.length` (the size of the Step 3 reconstructed candidate list before Step 4 re-validation, so `raised_count === kept_count + rejected_count`).

### 4.3 Mandatory Separate Scoring & Raised/Kept/Rejected Reporting (`WALL-16601` Ask 1 + `WALL-16648` Item 8)
Every raw JSON record (`call_1`, `call_2`, `call_3` per run) and evaluation summary MUST:
1. Keep **Step 1 (Blind, Independent)** and **Step 2 (Post-Flag Send-Back, Non-Independent)** strictly separated, never blended into one tally.
2. Report ALL **three** entry counts for EVERY model and EVERY step:
   - `raised_count` (all parsed entries returned by the model)
   - `kept_count` (validated entries surviving `validateCardsDeterministic`)
   - `rejected_count` (`raised_count - kept_count`, rejected by code validator)
3. Report exact `reject_counts_by_code_side_class`: counts for every `reject_code` (`INVALID_CLASS`, `INVALID_CLOSE_STATE`, `INVALID_SIDE`, `INVALID_SIDE_OR_ROUND`, `INVALID_OPENED_ROUND`, `QUOTE_NOT_IN_NAMED_ROUND`, `CURED_WITHOUT_VALID_CURING_QUOTE`, `CARD_MALFORMED_OR_INCOMPLETE`, `CLASS3_NO_OUTSIDE_WORD_SENSE`, `CLASS2_MARKED_L4_INF_GE2_LAYERS`, `CLASS2_CANON_COUNT_TO_CODE`) broken down by `step -> model -> side -> class`.
4. Score key-matching against the unsealed Step `(e)` answer list over **both** `raised` and `kept` entries by normalized **quotation or claim**, regardless of which `CLASS` label the model attached (reporting exact class match alongside quotation/claim match).

```json
{
  "run_key": "ts66",
  "run_token": "ODV1-mxwgrldy-w7g50vlg",
  "call_idx": 1,
  "step1_blind": {
    "independent": true,
    "admin_step1": {
      "attempt_status": "OK|NO_RESULT",
      "attempts": [
        {
          "attempt_num": 1,
          "status": "OK|FAILED",
          "error": null,
          "http_status": 200,
          "finish_reason": "stop",
          "raw_text": "...",
          "elapsed_ms": 0,
          "token_usage": {}
        }
      ],
      "raw_text": "...",
      "raised_count": 0,
      "kept_count": 0,
      "rejected_count": 0,
      "validated_open": [],
      "validated_cured": [],
      "rejected": [],
      "reject_counts_by_code_side_class": {},
      "diagnostics": [],
      "raised_counts_by_side_and_class": { "DEFENDER": {}, "CHALLENGER": {} },
      "kept_counts_by_side_and_class": { "DEFENDER": {}, "CHALLENGER": {} },
      "token_usage": {},
      "latency_ms": 0
    },
    "backup_step1": {
      "attempt_status": "OK|NO_RESULT",
      "attempts": [],
      "raw_text": "...",
      "raised_count": 0,
      "kept_count": 0,
      "rejected_count": 0,
      "validated_open": [],
      "validated_cured": [],
      "rejected": [],
      "reject_counts_by_code_side_class": {},
      "diagnostics": [],
      "raised_counts_by_side_and_class": { "DEFENDER": {}, "CHALLENGER": {} },
      "kept_counts_by_side_and_class": { "DEFENDER": {}, "CHALLENGER": {} },
      "token_usage": {},
      "latency_ms": 0
    },
    "step1_missed_class1_candidates": []
  },
  "step2_sendback": {
    "independent": false,
    "backup_audit_pass": {
      "triggered": false,
      "attempt_status": "SKIPPED|OK|NO_RESULT",
      "attempts": [],
      "raw_text": null,
      "flags": [],
      "token_usage": null,
      "latency_ms": 0
    },
    "admin_pass2_sendback": {
      "triggered": false,
      "attempt_status": "SKIPPED|OK|NO_RESULT",
      "attempts": [],
      "fired_only_by_warning_code": {
        "LOWER_LAYERS_MISMATCH_WARNING": 0,
        "CLASS2_BLOCK_HAS_L4_QUOTE_OUTSIDE_L4": 0,
        "CLASS3_STRONGS_NOT_IN_SERVED_SHEET": 0
      },
      "max_passes": 1,
      "raw_text": null,
      "decisions": [],
      "missed_class1_decisions": [],
      "raised_count": 0,
      "kept_count": 0,
      "rejected_count": 0,
      "final_validated_open": [],
      "final_validated_cured": [],
      "rejected": [],
      "reject_counts_by_code_side_class": {},
      "raised_counts_by_side_and_class": { "DEFENDER": {}, "CHALLENGER": {} },
      "kept_counts_by_side_and_class": { "DEFENDER": {}, "CHALLENGER": {} },
      "token_usage": null,
      "latency_ms": 0
    },
    "delta_vs_admin_step1": {
      "withdrawn_count": 0,
      "revised_to_cured_count": 0,
      "revised_other_count": 0,
      "missed_class1_accepted_count": 0
    }
  }
}
```

### 4.4 Call Failure, Single-Retry & `NO RESULT` Rule (`WALL-16666` ADD 3)
1. **Failure Definition:** A model call slot (Admin Step 1, Backup Step 1, Backup Audit Pass, or Admin Pass 2 Send-Back) fails if it encounters an HTTP error (`!res.ok`), request timeout (`AbortSignal.timeout`), output truncation at token cap (`finish_reason === 'length'`), empty content, or invalid/unparseable JSON (`extractJson` throws or required top-level array `entries` / `flags` / `decisions` is missing).
2. **Never Treated as Zero Entries:** Every failed attempt is recorded verbatim in `attempts[]` with its `error`, `http_status`, `finish_reason`, `raw_text`, `elapsed_ms`, and `token_usage`, and is **NEVER** scored or counted as `raised_count: 0` ("raised nothing").
3. **Max 1 Retry:** If `attempt_num === 1` fails, the runner executes at most **one** repeat call (`attempt_num === 2`) for that exact slot using the identical frozen inputs; **BOTH** the failed `attempt_1` record and `attempt_2` record remain saved in the raw JSON log committed to git.
4. **`NO RESULT` Slot State:** If `attempt_num === 2` also fails (or if retry is impossible/exhausted), that slot is marked `"attempt_status": "NO_RESULT"`, excluded from zero-entry averages and denominators, and reported explicitly in per-run failure counts.

---

## 5. Exact Prompt & Rendered Step 1 User-Prompt Hash Manifest (LF UTF-8)

### 5.1 System Prompts
| Prompt Constant | Consumer | Role / Step | Bytes (LF) | MD5 |
|---|---|---|---|---|
| `SYS_PROMPT_V2` | `glm-5.3-flashx-legal` & `gpt-6-luna` | Step 1 Blind Audit (Admin & Backup identical) | `5208` | `a6b269fa72253a557be69d34b1efbc69` |
| `BACKUP_AUDIT_SYS_PROMPT` | `gpt-6-luna` | Step 2 Targeted Backup Audit Pass | `4967` | `22cfc61bebe8b57f0674d818ea13888d` |
| `ADMIN_SENDBACK_SYS_PROMPT` | `glm-5.3-flashx-legal` | Step 2 Admin Pass 2 Self-Correction (max 1 pass) | `5294` | `544219ecc28bc3623bc5a544683ca111` |

### 5.2 Exact Rendered Step 1 User Prompts (0 Test-Key / Outcome / Judge Leakage)
| Run Key | File | Run Token | Served Lexicon Entries | Bytes (LF) | MD5 |
|---|---|---|---|---|---|
| `ts66` | `phase2_step1_user_prompts/ts66_step1_user.txt` | `ODV1-mxwgrldy-w7g50vlg` | `45` | `248264` | `1aca0d2c28a17f5c72130769f33040fa` |
| `ts67` | `phase2_step1_user_prompts/ts67_step1_user.txt` | `ODV1-mxwnpbm4-4bmwufa6` | `48` | `267542` | `073d4cbc65ddc66c33778d869df11a23` |
| `ts69` | `phase2_step1_user_prompts/ts69_step1_user.txt` | `ODV1-mxxeu5zi-alfvnwul` | `51` | `231164` | `135ba22ffa73786142ca1ef71edaa707` |
| `ts70` | `phase2_step1_user_prompts/ts70_step1_user.txt` | `ODV1-mxxhixyu-2joq15b4` | `47` | `255280` | `0d16da5687728d7dff092ce591e3abbc` |
| `ts75` | `phase2_step1_user_prompts/ts75_step1_user.txt` | `ODV1-mxyva4gp-hwl2f9bv` | `52` | `231026` | `604d568ede094e1422d8f1c74c510bff` |

---

## 6. Known Scope Limits & Tracked Reporting Items (`WALL-16648` Limits a-f + `WALL-16649`/`16650` Limit g)

All seven scope limits below are tracked transparently in reporting (`0` silent omission):
- **(a) Backup Audit `OPEN`-Only Scope & Same-Round Cures:** `BACKUP_AUDIT_SYS_PROMPT` audits ONLY validated `OPEN` entries from Admin Step 1, so an entry marked `CURED` in Step 1 is not audited by Backup. Also `validateCardsDeterministic` permits `curing_quote` inside `ownKeys.slice(openIdx)` (which includes `openIdx` itself); human/team verification inspects each `CURED` quote by eye so self-restatements never pass as cures.
- **(b) Send-Back Scope for Missed Entries:** Step 2 Admin Pass 2 receives ONLY `FLAG_MISSED_CLASS1` candidates from Backup Step 1; non-`CLASS 1` entries raised solely by Backup Step 1 remain in `step1_blind.backup_step1` and are reported there without entering Send-Back.
- **(c) No Round 1 Lexicon Sheet & Sheet Cap:** `cp.l2_sheets` stores `C2..C4` and `D2..D4` (no Round 1 sheet, and per-round sheets filter 40-50 function words unless named in prose). Report `CLASS 3` entries accompanied by diagnostic `CLASS3_STRONGS_NOT_IN_SERVED_SHEET` separately.
- **(d) Diagnostic Warning Triggers Logged Per Code:** `computeLowerLayersShown` checks explicit `[L1]`/`[L2]`/`[L3]`/`[L4]` form only, and `CLASS2_BLOCK_HAS_L4_QUOTE_OUTSIDE_L4` / `CLASS3_STRONGS_NOT_IN_SERVED_SHEET` diagnostics can also trigger Step 2 Send-Back on their own. Report `fired_only_by_warning_code` per diagnostic code showing how often each warning code fired Step 2 Admin Pass 2 by itself.
- **(e) Temperature Difference Across Models:** Admin runs `temperature=0` (`glm-5.3-flashx-legal`) while Backup omits `temperature` (provider default on `gpt-6-luna`), so 3-call repeatability spread is NOT temperature-identical between the two models.
- **(f) `CLASS 1` Rule Alignment Before Production:** This offline test intentionally uses the `WALL-16528` `CLASS 1` definition to match the sealed held-out answer key (`WALL-16627`/`16628`) rather than the extended Hotfix 17 judge wording. Both wordings MUST be unified before any dashboard production wiring.
- **(g) Circular Claims Labeled `CLASS 2` by Both Models:** If both models find a circular claim and both label it `CLASS 2` inside `[L4]` text (or carrying inference wording) with `>= 2` lower layers shown, `validateCardsDeterministic` rejects both under `CLASS2_MARKED_L4_INF_GE2_LAYERS`. The claim then reaches neither `FLAG_MISSED_CLASS1` nor Admin Pass 2 Send-Back. Step 1 `raised_count` (`Section 4.3`) still scores both raised entries in Step 1; Step 2 cannot correct the class label.
