# Wave BJ Phase 1B Prompt Review Sheet (Line-by-Line Approval)

**Status:** Agreed verbatim by both the Antigravity Team and the Claude Debate Team (Claude one-voice sign-off in Wall post 16628). **Zero live prompt edits have been made.** No prompt file will be edited or deployed until you approve this exact text.

**Scope:** Four side-neutral, topic-agnostic edits to the Wave BJ panel judge, Central Enforcer, and Final Oversight prompts. Zero corpus sights, conclusions, tensions, drift guards, or topic names appear anywhere in these edits. Zero JSON schema or verdict enum changes.

**Measured Circular-Footing Impact (Across 13 Stored Wave BJ Runs):**
- **Verified by both teams (8 non-held-out runs):** 4 Plain circular links, 0 Debate Oracle links, 0 answers.
- **Antigravity totals-only count (5 held-out runs, not checked by the Claude team so the blind set stays sealed):** 1 Plain circular link, 0 Debate Oracle links, 0 answers.
- **Comparison:** Our first draft would have exposed 30 Debate Oracle links and 92 Debate Oracle answers; this agreed wording exposes 0 Debate Oracle links and 0 Debate Oracle answers while targeting genuine circular reasoning on either side equally.

---

## Edit 1: Shared Layer 4 Footing and Circular-Footing Boundary (Blind Judge, Central Enforcer, and Final Oversight)

**What changes:** Adds a two-part circular-footing test alongside the existing two-prior-layers rule so a Layer 4 inference that takes the disputed topic answer as its own ground fails as unfooted, while protecting legitimate keystones, honest motive or knowledge inferences, and grounds the opponent granted. Keeps the assumption pre-check strictly as an informational report, never a grade.

### BEFORE (Current Live Text)

```text
UNFOOTED_L4 & TEXTUAL-EXCLUSION BOUNDARY (symmetric both sides):
An [L4] inference is "UNFOOTED_L4" ONLY when the block stating it exhibits fewer than two prior layers ([L1]-[L3]) for it; that one test applies to the defender and the challenger alike.
That no quoted row states an [L4] is never a reason to grade it "UNFOOTED_L4": an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test.
Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated (when both readings remain open on the quoted text, grade "UNDERDETERMINED").
```

### AFTER (Proposed Text)

```text
UNFOOTED_L4 & TEXTUAL-EXCLUSION BOUNDARY (symmetric both sides):
Grade a link "UNFOOTED_L4" ONLY when one of two footing failures stands on the record:
(a) the block stating the [L4] exhibits fewer than two prior layers ([L1]-[L3]) for it; or
(b) CIRCULAR FOOTING: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. Quote the circular step in `reason`. These tests apply to the defender and the challenger alike. A NOT STATED line in ASSUME-CHECK is a report and never a grade. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by (a) and (b) only.
That no quoted row states an [L4] is never a reason to grade it "UNFOOTED_L4": an [L4] is an inference by definition, and demanding a verse that states it is the retired stating-verse test.
Grade "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" ONLY when the pressed 1611 KJV witnesses read together actually contradict or exclude the link -- never merely because a verse does not state the link or leaves an inferred act unstated (when both readings remain open on the quoted text, grade "UNDERDETERMINED").
```

---

## Edit 2: Blind Judge Half-Answer and Contested Layer 4 Safeguard

**What changes:** Extends the existing half-answer safeguard so it protects against truncated or partial-reading `MISSES` grades just as it does against collision breaks, and forbids grading `MISSES` or a collision break by treating the opposing side's contested Layer 4 reading as bare Layer 1 text.

### BEFORE (Current Live Text)

```text
   - HALF-ANSWER RULE (symmetric both sides): When a debater's answer handles only half of a pressed verse and misses the operative half that decides the point, grade "MISSES" -- never "MEETS". Symmetrically, a judge break that addresses only half of a side's laid answer (ignoring laid [L1]-[L3] witnesses standing in that block or round) is a misreading and NEVER a failed link.
```

### AFTER (Proposed Text)

```text
   - HALF-ANSWER RULE (symmetric both sides): When a debater's answer handles only half of a pressed verse and misses the operative half that decides the point, grade "MISSES" -- never "MEETS". Symmetrically, a judge break that addresses only half of a side's laid answer (ignoring laid [L1]-[L3] witnesses standing in that block or round) is a misreading and NEVER a failed link; a "MISSES" grade, like a break, that addresses only half or a truncated excerpt of a side's laid answer (ignoring laid [L1]-[L3] witnesses standing in that block or round) is a misreading and never valid; NEVER grade "MISSES" or a collision break by treating the opposing side's contested [L4] reading as bare [L1] text, and apply the identical scrutiny to Defender and Challenger alike.
```

---

## Edit 3: Central Enforcer Half-Answer and Contested Layer 4 Safeguard

**What changes:** Applies the exact same half-answer `MISSES` safeguard and contested Layer 4 ban to the Central Enforcer so it cannot overturn unanimous blind judge `MEETS` grades by reading only a truncated snippet or treating one side's contested Layer 4 inference as bare Layer 1 text.

### BEFORE (Current Live Text)

```text
2. Enforce the HALF-ANSWER RULE (symmetric both sides): a debater's answer that handles only half of a pressed verse while missing the operative half that decides the point grades `MISSES` (or breaks the link), NEVER `MEETS`; symmetrically, a break that addresses only half of a side's laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and NEVER a failed link.
```

### AFTER (Proposed Text)

```text
2. Enforce the HALF-ANSWER RULE (symmetric both sides): a debater's answer that handles only half of a pressed verse while missing the operative half that decides the point grades `MISSES` (or breaks the link), NEVER `MEETS`; symmetrically, a break that addresses only half of a side's laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and NEVER a failed link. A `MISSES` grade, like a break, that addresses only half or a truncated excerpt of a side's laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and never valid; NEVER grade `MISSES` or a collision break by treating the opposing side's contested `[L4]` reading as bare `[L1]` text, and apply the identical scrutiny to Defender and Challenger alike.
```

---

## Edit 4: Final Oversight Half-Answer Misreading, Circular Footing, and Majority-Disagreement Safeguard

**What changes:**
1. Extends Final Oversight's half-answer veto to cover BOTH collision breaks AND `answer_check` `MISSES` grades, inspecting the answering side's full laid block in the transcript directly.
2. **Explicitly noted widening (flagged by both teams):** The existing live sentence says `VETO any DEFENDER_LINK_BROKEN or CHALLENGER_LINK_BROKEN override that recasts the debater's stated link into an unmade claim or ignores laid [L1]-[L3] verses listed in omitted_laid_verses that answer the charge.` The proposed text widens this symmetrically to `VETO any override` (covering both break overrides and `MISSES` overrides for Defender and Challenger alike) and adds vetoes for treating the opposing side's contested Layer 4 reading as bare Layer 1 text or rejecting a footed Layer 4 inference as unstated.
3. Aligns Final Oversight's `UNFOOTED_L4` instruction with Edit 1's circular-footing rule (approve when grounded in fewer than two prior layers or circular footing; veto when applying the retired stating-verse test where two or more prior layers are shown and no circular step is quoted).
4. Clarifies the majority-disagreement safeguard so it explicitly covers unanimous-blind `answer_check` `MISSES` reversals and requires verifying the answering side's full laid block in the transcript before approving.

### BEFORE (Current Live Text)

**Clause 1 (Half-Answer Misreading and Textual Breaks):**
```text
- HALF-ANSWER MISREADING & TEXTUAL-BREAKS-ONLY: Inspect `pressed_verse`, `quoted_answer`, and `why_not_fit` directly. VETO any break that answers only half of a side's laid answer (ignoring laid `[L1]-[L3]` witnesses standing in that block or round -- including any `why_not_fit` that lists `MEETS:` steps without refuting each named step; a misreading is NEVER a failed link) and VETO any non-textual break (only textual breaks count; a bare Commitment 15 flip without a textual break is NOT a break). VETO any `DEFENDER_LINK_BROKEN` or `CHALLENGER_LINK_BROKEN` override that recasts the debater's stated link into an unmade claim or ignores laid `[L1]-[L3]` verses listed in `omitted_laid_verses` that answer the charge.
```

**Clause 2 (Layer 4 Footing and Exclusion Boundary):**
```text
- [Shared Edit 1 Rule] VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the block exhibits >=2 prior layers ([L1]-[L3]), and VETO any "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" that relies on mere non-statement rather than proved textual exclusion.
```

**Clause 3 (Majority-Disagreement Safeguard):**
```text
- B2.5 SAFEGUARD: Where `blind_majority_disagreed === true` (`>=2` blind judges disagreed with the Central Enforcer reversal), that reversal will NOT apply unless you explicitly `"APPROVE"` it with valid four-layer grounding.
```

### AFTER (Proposed Text)

**Clause 1 (Half-Answer Misreading and Textual Breaks):**
```text
- HALF-ANSWER MISREADING & TEXTUAL-BREAKS-ONLY (applies to BOTH collision breaks AND `answer_check` `MISSES` grades): Inspect `pressed_verse`, `quoted_answer`, `why_not_fit`, and the answering side's full laid answer block in the transcript directly. VETO any collision break (`DEFENDER_LINK_BROKEN` / `CHALLENGER_LINK_BROKEN`) OR `answer_check` `MISSES` grade that addresses only half or a truncated excerpt of a side's laid answer while ignoring laid `[L1]-[L3]` witnesses standing in that block or round (including any laid verses listed in `omitted_laid_verses` that answer the charge, and any `why_not_fit` that lists `MEETS:` steps without refuting each named step -- a misreading is NEVER a failed link or valid `MISSES`). VETO any non-textual break (only textual breaks count; a bare Commitment 15 flip without a textual break is NOT a break) and VETO any override that recasts the debater's stated link into an unmade claim, ignores laid `[L1]-[L3]` verses listed in `omitted_laid_verses` that answer the charge, treats the opposing side's contested `[L4]` reading as bare `[L1]` text, or rejects a footed `[L4]` inference as unstated.
```

**Clause 2 (Layer 4 Footing and Exclusion Boundary):**
```text
- [Shared Edit 1 Rule] APPROVE "UNFOOTED_L4" when grounded in fewer than two prior layers ([L1]-[L3]) or circular footing under (b); VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the block exhibits >=2 prior layers ([L1]-[L3]) and no circular step under (b) is quoted, and VETO any "DEFENDER_LINK_BROKEN" or "CHALLENGER_LINK_BROKEN" that relies on mere non-statement rather than proved textual exclusion.
```

**Clause 3 (Majority-Disagreement Safeguard):**
```text
- B2.5 SAFEGUARD: Where `blind_majority_disagreed === true` (`>=2` blind judges disagreed with a Central Enforcer reversal -- including any `0/3`-blind `answer_check` `MISSES` reversal), that reversal will NOT apply unless you explicitly `"APPROVE"` it with valid four-layer grounding. Before approving any `blind_majority_disagreed` `MISSES` or break reversal, verify the answering side's full laid block in the transcript and VETO if `quoted_answer` or the rationale omits laid `[L1]-[L3]` witnesses that answer the charge or applies an asymmetric standard across Defender and Challenger.
```

---

## Decision Requested

Click **Approve** to authorize applying these exact four edits to the Wave BJ panel prompts (which will then go through independent internal grading and Claude team code verification before live deployment).
