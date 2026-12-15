# Short Prompt Review: Per-Premise Enforcer Rule and One-Sentence Layer 4 Rule

**Scope:** Two surgical prompt updates on the confirmed Live Debate 37 baseline. Zero enforcer bans, zero broad shields, and zero changes to either Plain debater prompt or the Debate Oracle debater prompt.

---

## Item 1: Split the Primary Enforcer Premise-Count Rule to One Premise at a Time

**Paired Engine Update (Code-Only, Included Automatically):** Extract one premise-count item per individual premise so both the Primary Enforcer (GPT-6.2 Sol) and Oversight (Amazon Ergo 1.0) evaluate each premise independently, then group any surviving disagreements for the same side into a single collision-safe send-back item naming only the challenged premises.

| Prompt Surface | Current Text (Live Baseline) | Proposed Replacement |
|---|---|---|
| Primary Enforcer Premise-Count Rule | `RULE E-PREM (a CONCEDED LINKS or CHALLENGER CONCEDED LINKS premise ruling). Check whether each premise is properly COUNTED or SPARED under Commitments 1, 4, 5, 6, 13, and 16. DISAGREE with RIGHT: SPARED when a premise is counted UNEXHIBITED (including any NARROWING (1), (2), or (3) count) by importing an outside assumption, failing to validate across all four layers, or applying a stricter [L4] standard to one side than the other; DISAGREE with RIGHT: COUNTED when a premise fails Commitments 4, 5, or 6 and is wrongly spared. Every premise ruling requires substantive four-layer proof; there is no narrowing exemption from four-layer proof.` | `RULE E-PREM (a single listed premise ruling from CONCEDED LINKS or CHALLENGER CONCEDED LINKS). Grade ONLY the single named premise in this item as COUNTED or SPARED under Commitments 1, 4, 5, 6, 13, and 16. Never wipe or alter other premises on the same line. DISAGREE with RIGHT: SPARED when that premise is counted UNEXHIBITED or CONCEDED by importing an outside assumption, failing to validate across all four layers, or applying a stricter [L4] standard to one side than the other. DISAGREE with RIGHT: COUNTED when that premise fails Commitments 4, 5, or 6 (including NARROWING (1) LOAD-BEARING DROP when the kept limb no longer carries the stated position, (2) STILL-ASSERT, or (3) OUTSIDE APPEAL) and is wrongly spared. Every premise ruling requires substantive four-layer proof; there is no narrowing exemption from four-layer proof.` |

---

## Item 2: Add One Plain Sentence for Labeled Layer 4 Inferences

**Sentence Added (Exact, 1 Sentence):**
> `A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.`

**Zero Enforcer Gags:** The Enforcer answer-check, collision, and follow-up rules remain completely untouched.

| # | Prompt Surface | Current Text (Live Baseline) | Proposed Replacement |
|---|---|---|---|
| 1 | Judge Posture Acceptance Prompt (Commitment 8) | `...An answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press: one verse read alone does not give a contested fact, and I grade such an answer MISSES and name the fact.` | `...An answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press: one verse read alone does not give a contested fact, and I grade such an answer MISSES and name the fact. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.` |
| 2 | Enforcer Copy of Judges' Agreement (Commitment 8, synced with #1) | `...An answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press: one verse read alone does not give a contested fact, and I grade such an answer MISSES and name the fact.` | `...An answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press: one verse read alone does not give a contested fact, and I grade such an answer MISSES and name the fact. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.` |
| 3 | Panel Judge Base Prompt (Answer Check paragraph) | `An answer whose fit rests on a fact that the quoted 1611 rows, read together line upon line (Isaiah 28:10), do not give does not meet the press. One verse read alone does not give a contested fact. Grade it MISSES and name the fact. Quoting the rows that together give the fact, each step in a row's own words, meets it.` | `An answer whose fit rests on a fact that the quoted 1611 rows, read together line upon line (Isaiah 28:10), do not give does not meet the press. One verse read alone does not give a contested fact. Grade it MISSES and name the fact. Quoting the rows that together give the fact, each step in a row's own words, meets it. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.` |
