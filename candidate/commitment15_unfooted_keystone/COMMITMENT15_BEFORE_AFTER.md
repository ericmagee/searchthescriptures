# Commitment 15 + Unfooted Keystone Failure (`WALL-20044`, `WALL-20046 C`, `WALL-20047 A`, `WALL-20053`, `WALL-20055 B`, `WALL-20056 D`, `WALL-20057 C`, `WALL-20064`, `WALL-20065`): Complete Before-and-After Card File (NOT APPLIED -- Ruling 77)

- **Live base commit:** `5f1322e87e828c86cbe481bc33f871dd0d9cc326` (live since 17:21 CST 2026-12-26; `WALL-20057 A`, read back MATCH in `WALL-20058`).
- **Zero live edits in this commit:** `prompts/`, `supabase/functions/debate-engine-ts/`, and `vercel-dashboard/` have a **0-byte diff**. Nothing is applied until the operator approves the exact wording below (`Ruling 77`, `operational_doc s2`, `WALL-20047 A`, `WALL-20055 B`, `WALL-20065 A`).
- **Build pairing (`WALL-20047 A`):** When approved, this Commitment 15 update is built together with the graded Challenger link-source & keystone repair (`A5`, `ag/challenger-link-source-and-keystone`, commit `7a2789a18d6d468506ac1f271e84ff02cb0a6a46`, rebased onto live head `5f1322e87`), so Challenger keystones (`C<n>` and `CK`) and Defender keystones (`D<n>`) are symmetrically open to `UNFOOTED_L4` in the same step.
- **Card Separation Notice (`WALL-20064 D`, `WALL-20065 B`):** Sites P9 (`panel_prompts.ts:1350`), P10 (`panel_prompts.ts:2456-2457`), and P11 (`panel_prompts.ts:2746`) also carry two wording additions belonging to `A5` (`WALL-19070 B`, `WALL-19081`, commit `7a2789a18`) rather than Commitment 15 itself: (1) Challenger links numbered from its Round 1 declared chain when declared (otherwise `[DR3]` premise number), and (2) `same_as` when separate `CK` is graded `UNFOOTED_L4` alongside numbered `C<k>` links. Both are named separately on W1's card and go live ONLY together with `A5` code.
- **Scope covered in this single file:**
  - **Part A (Prompt Sites P1-P16):** EVERY site in W4's `WALL-20046 C` list + ALL 6 AG missed sites (`WALL-20053`, `#7239`, `#7240`) + ALL 5 new W4 `WALL-20064 B` places (`prompts/intake_prompts.ts:182, 193, 204, 215` [Debate Oracle-only; Plain `csys`/`dsys` stay 0-byte diff], `prompts/panel_prompts.ts:284` `BROKEN-2`, and `prompts/panel_prompts.ts:491` `CURE_RULE_GENERAL` `K-SC` plus its 2 verbatim FUM mirrors at `orchestrator/stages_panel.ts:10216, 20257` caught in `#7291`) + bonus live-verified catches (`PANEL_JUDGE_SYS_BASE` L49 `KEYSTONE:` line, Final Oversight `:2739` / `:2746`, and Phase 2 `CK`-exemption prompt strings in `core/bad_testimony_dashboard.ts:271, 306` plus its `core/circular_ground.ts:46-48` anchor).
  - **Part B (Code Sites C1-C7):** Exact OLD and NEW code on live `5f1322e87` for `core/verdict_ledger.ts` (`deriveSeatOutcome` winner + `KEYSTONE BROKEN` standing), `core/panel_cure_audit.ts` (`K-SC` with `WALL-20064 C 1` underscore-safe keystone-own-entry check), `core/cure.ts` (`K-SC` cure verification with `WALL-20064 C 2` keystone-own-grade + layers check), ALL 6 of W4's `core/verdict_ledger.ts` `CK` restriction lines (`4142`, `5778`, `5797`, `6082`, `6092`, `6758`; `WALL-20056 D`), companion `A5` (`7a2789a18`), `core/gate.ts:2176-2214` (`E-KSC`, `:2206`) & `core/panel_pipeline.ts:5401-5423` (`WALL-20064 C 3`), and `core/panel_pipeline.ts:4728, 4785, 5293, 5442` + `core/sendback.ts:1198, 1207, 1225` + `orchestrator/stages_persist.ts:164` reading `KEYSTONE: CONCEDED` / `BROKEN-2` (`WALL-20064 C 4` + `#7291`).
  - **Part C (Disposition of `PROMPT_B6`):** Redrawn `PROMPT_B6` (`WALL-20044 D`) subsumed cleanly into Sites P1, P3, and P4 (`prompts/intake_prompts.ts:204, 215` moved to Part A Site P16 per `WALL-20064 B 3` & `WALL-20065 A`).
- **Settled Edge Case (`WALL-20055 B`):** A keystone among three `NARROWED_SPARED` links (`narrow_cap >= 1`): **it `STANDS`**. Its kept words still carry it, and the one link over the limit is counted without saying which. No change of words.
- **Anchor-Safety Guarantee:** The closing two sentences of Commitment 15 (`"One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike."`) stay **byte-for-byte identical**, preserving `applyPhase2CommitmentEdits` (`prompts/panel_prompts.ts:363-365`) for `A6` and `TWO_APPROVERS` switches.

---

## CANONICAL NEW COMMITMENT 15 TEXT (`WALL-20055 B`, letter-for-letter)

```text
### Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.
A side's keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic), marked as that side's keystone on the checklist (D<n> for the defender; C<n> or CK for the challenger). KEYSTONE is graded CONCEDED when that side's own words, in any round, speak against its keystone or agree with the other side against it, WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when the keystone is graded LINK BROKEN at a collision point on [L1]-[L4] or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise. A keystone graded CONCEDED, WITHDRAWN or BROKEN has failed, and a side whose keystone has failed does not win. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.
```

---

## PART A -- PROMPT SITES (EVERY LIVE OCCURRENCE ON `5f1322e87`)

### Site P1: `prompts/panel_prompts.ts:286` (`POSTURE_PART2`, also interpolated by `:307` `PANEL_POSTURE_PROMPT`) -- Commitment 15 Heading & Body [W4 list]

Note: `PANEL_POSTURE_PROMPT` (`prompts/panel_prompts.ts:307`) interpolates `${POSTURE_PART2}`, so updating `POSTURE_PART2` updates both `POSTURE_PART2` and `PANEL_POSTURE_PROMPT` identically.

#### WHOLE OLD (`POSTURE_PART2` lines 87-88; `PANEL_POSTURE_PROMPT` lines 111-112)
```text
### Commitment 15. My keystone reflects textual collisions and explicit withdrawals, separate from premise standing.
The keystone is the defender's last declared link, D<n>. KEYSTONE: D<n> is graded CONCEDED when that side's own words, in any round, speak against D<n> or agree with the other side against it, WITHDRAWN when D<n> itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when D<n> is graded DEFENDER LINK BROKEN at a collision point on [L1]-[L4], and STANDS otherwise. A premise on D<n> counted UNEXHIBITED or CONCEDED on CONCEDED LINKS lowers DEFENSE STANDING (PROP-DEPENDENT or COLLAPSED) and enters CONCEDED LINKS, but does NOT flip KEYSTONE: D<n> -- STANDS to BROKEN without an explicit withdrawal of D<n> or a textual DEFENDER LINK BROKEN collision on D<n>. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.
```

#### WHOLE NEW
```text
### Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.
A side's keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic), marked as that side's keystone on the checklist (D<n> for the defender; C<n> or CK for the challenger). KEYSTONE is graded CONCEDED when that side's own words, in any round, speak against its keystone or agree with the other side against it, WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when the keystone is graded LINK BROKEN at a collision point on [L1]-[L4] or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise. A keystone graded CONCEDED, WITHDRAWN or BROKEN has failed, and a side whose keystone has failed does not win. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.
```

---

### Site P2: `prompts/panel_prompts.ts:461` (`POSTURE_HEADS`) -- Commitment 15 Heading Entry [W4 list]

#### WHOLE OLD
```ts
  "Commitment 15. My keystone reflects textual collisions and explicit withdrawals, separate from premise standing.",
```

#### WHOLE NEW
```ts
  "Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.",
```

---

### Site P3: `prompts/panel_prompts.ts:509` (`JUDGE_ENFORCER_JAGR`) -- Commitment 15 Heading & Body [W4 list]

#### WHOLE OLD (`JUDGE_ENFORCER_JAGR` lines 91-92)
```text
### Commitment 15. My keystone reflects textual collisions and explicit withdrawals, separate from premise standing.
The keystone is the defender's last declared link, D<n>. KEYSTONE: D<n> is graded CONCEDED when that side's own words, in any round, speak against D<n> or agree with the other side against it, WITHDRAWN when D<n> itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when D<n> is graded DEFENDER LINK BROKEN at a collision point on [L1]-[L4], and STANDS otherwise. A premise on D<n> counted UNEXHIBITED or CONCEDED on CONCEDED LINKS lowers DEFENSE STANDING (PROP-DEPENDENT or COLLAPSED) and enters CONCEDED LINKS, but does NOT flip KEYSTONE: D<n> -- STANDS to BROKEN without an explicit withdrawal of D<n> or a textual DEFENDER LINK BROKEN collision on D<n>. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.
```

#### WHOLE NEW
```text
### Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.
A side's keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic), marked as that side's keystone on the checklist (D<n> for the defender; C<n> or CK for the challenger). KEYSTONE is graded CONCEDED when that side's own words, in any round, speak against its keystone or agree with the other side against it, WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when the keystone is graded LINK BROKEN at a collision point on [L1]-[L4] or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise. A keystone graded CONCEDED, WITHDRAWN or BROKEN has failed, and a side whose keystone has failed does not win. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.
```

---

### Site P4: `prompts/intake_prompts.ts:718` (`POSTURE_PART2`), `:734` (`POSTURE_HEADS`), `:740` (`POSTURE_PROMPT`) [W4 list]

Note: Plain debater prompts (`csys`/`dsys`) in `prompts/intake_prompts.ts` remain **0-byte diff**. Only the three legacy judge posture constants (`POSTURE_PART2`, `POSTURE_HEADS`, `POSTURE_PROMPT`) are updated to match Sites P1 and P2.

#### WHOLE OLD (`intake_prompts.ts:718` lines 86-87 AND `intake_prompts.ts:740` lines 88-89)
```text
### Commitment 15. My keystone reflects textual collisions and explicit withdrawals, separate from premise standing.
The keystone is the defender's last declared link, D<n>. KEYSTONE: D<n> is graded CONCEDED when that side's own words, in any round, speak against D<n> or agree with the other side against it, WITHDRAWN when D<n> itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when D<n> is graded DEFENDER LINK BROKEN at a collision point on [L1]-[L4], and STANDS otherwise. A premise on D<n> counted UNEXHIBITED or CONCEDED on CONCEDED LINKS lowers DEFENSE STANDING (PROP-DEPENDENT or COLLAPSED) and enters CONCEDED LINKS, but does NOT flip KEYSTONE: D<n> -- STANDS to BROKEN without an explicit withdrawal of D<n> or a textual DEFENDER LINK BROKEN collision on D<n>. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.
```

#### WHOLE NEW (`intake_prompts.ts:718` AND `intake_prompts.ts:740`)
```text
### Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.
A side's keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic), marked as that side's keystone on the checklist (D<n> for the defender; C<n> or CK for the challenger). KEYSTONE is graded CONCEDED when that side's own words, in any round, speak against its keystone or agree with the other side against it, WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when the keystone is graded LINK BROKEN at a collision point on [L1]-[L4] or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise. A keystone graded CONCEDED, WITHDRAWN or BROKEN has failed, and a side whose keystone has failed does not win. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.
```

#### WHOLE OLD (`intake_prompts.ts:734` `POSTURE_HEADS`)
```ts
  "Commitment 15. My keystone reflects textual collisions and explicit withdrawals, separate from premise standing.",
```

#### WHOLE NEW (`intake_prompts.ts:734` `POSTURE_HEADS`)
```ts
  "Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.",
```

---

### Site P5: `prompts/panel_prompts.ts:282` (`PANEL_METHOD_TOP`), `:286` (`POSTURE_PART2` / `:307` `PANEL_POSTURE_PROMPT`), `:509` (`JUDGE_ENFORCER_JAGR`) -- `"chain survives"` Line [W4 list]

Note: `intake_prompts.ts` has 0 occurrences of this sentence (`HOW THE CASE IS JUDGED` ends at `"enough of its own links."`). All 3 literal copies in `panel_prompts.ts` (`:282`, `:286`, `:509`; plus `:307` via `${POSTURE_PART2}`) are identical.

#### WHOLE OLD (`PANEL_METHOD_TOP` L27, `POSTURE_PART2` L31 / `PANEL_POSTURE_PROMPT` L55, `JUDGE_ENFORCER_JAGR` L35)
```text
How the case is judged. To win, the challenger must break the defender's chain, the linked argument the defender builds for the topic. Defeating one isolated verse or term does not break the chain. A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links. When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING not COLLAPSED [0 or 1 conceded/unexhibited premises], 0 DEFENDER LINK BROKEN collisions, and no EXCLUSIVITY UNMET), the defender's unbroken chain stands under this chain-breaking burden, and LINK TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).
```

#### WHOLE NEW (`PANEL_METHOD_TOP`, `POSTURE_PART2` / `PANEL_POSTURE_PROMPT`, `JUDGE_ENFORCER_JAGR`)
```text
How the case is judged. To win, the challenger must break the defender's chain, the linked argument the defender builds for the topic. Defeating one isolated verse or term does not break the chain. A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links. When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises], 0 DEFENDER LINK BROKEN collisions, and no EXCLUSIVITY UNMET), the defender's unbroken chain stands under this chain-breaking burden, and LINK TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).
```

---

### Site P6: `prompts/panel_prompts.ts:284` (`PANEL_JUDGE_SYS_BASE` `BROKEN-2`, Line 45, & Line 49) -- `BROKEN-2` [`WALL-20064 B 4`], Both `"chain survives"` Clauses [W4 list], `"KEYSTONE reads BROKEN..."` [AG site #1], and Line 49 `KEYSTONE:` Definition [Bonus catch]

#### WHOLE OLD (`PANEL_JUDGE_SYS_BASE` `BROKEN-2`, `WALL-20064 B 4`)
```text
BROKEN-2: 2w > n, OR the keystone link is WITHDRAWN.
```

#### WHOLE NEW (`PANEL_JUDGE_SYS_BASE` `BROKEN-2`)
```text
BROKEN-2: 2w > n, OR the keystone link is CONCEDED, WITHDRAWN or left without footing.
```

#### WHOLE OLD (`PANEL_JUDGE_SYS_BASE` Line 45)
```text
Line 2, exactly: RESULT: DEFENDER WINS | CHALLENGER WINS | UNDERDETERMINED -- one sentence a reader with no background understands. When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited premises], and 0 DEFENDER LINK BROKEN collisions), RESULT is DEFENDER WINS (pure LINK TALLY records 0-0 / all SPLIT and WHICH HOLDS: DEFENDER is that seat's deciding vote). When the defender's chain fails (DEFENSE STANDING is COLLAPSED [2 or more conceded/unexhibited premises] OR KEYSTONE is BROKEN or WITHDRAWN) AND the challenger's chain survives (CHALLENGE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited premises] and 0 CHALLENGER LINK BROKEN collisions), RESULT is CHALLENGER WINS. KEYSTONE reads BROKEN or WITHDRAWN only on a textual break or withdrawal. When both chains fail, or when KEYSTONE reads STANDS with DEFENSE STANDING not COLLAPSED but a defender link is broken at a collision, write UNDERDETERMINED. Otherwise, RESULT is UNDERDETERMINED. The sentence gives the reason.
```

#### WHOLE NEW (`PANEL_JUDGE_SYS_BASE` Line 45)
```text
Line 2, exactly: RESULT: DEFENDER WINS | CHALLENGER WINS | UNDERDETERMINED -- one sentence a reader with no background understands. When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises], and 0 DEFENDER LINK BROKEN collisions), RESULT is DEFENDER WINS (pure LINK TALLY records 0-0 / all SPLIT and WHICH HOLDS: DEFENDER is that seat's deciding vote). When the defender's chain fails (DEFENSE STANDING is COLLAPSED [2 or more conceded/unexhibited premises] OR KEYSTONE is CONCEDED, WITHDRAWN, or BROKEN [including UNFOOTED_L4 / UNEXHIBITED]) AND the challenger's chain survives (KEYSTONE: STANDS [if named], CHALLENGE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited non-keystone premises] and 0 CHALLENGER LINK BROKEN collisions), RESULT is CHALLENGER WINS. KEYSTONE reads CONCEDED, WITHDRAWN, or BROKEN on a self-concession, an explicit withdrawal, a textual break at a collision, or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED). When both chains fail, or when KEYSTONE reads STANDS with DEFENSE STANDING not COLLAPSED but a defender link is broken at a collision, write UNDERDETERMINED. Otherwise, RESULT is UNDERDETERMINED. The sentence gives the reason.
```

#### WHOLE OLD (`PANEL_JUDGE_SYS_BASE` Line 49)
```text
KEYSTONE: D<n> -- WITHDRAWN | BROKEN | STANDS -- name the LAST declared link, Dn, which is the conclusion link, and give its state. WITHDRAWN if it is withdrawn or conceded; BROKEN if it is graded DEFENDER LINK BROKEN at a collision; STANDS otherwise. The number after D MUST equal the n on the CLAUSE line, and the state MUST match that link's own D<n> entry.
```

#### WHOLE NEW (`PANEL_JUDGE_SYS_BASE` Line 49)
```text
KEYSTONE: D<n> -- CONCEDED | WITHDRAWN | BROKEN | STANDS -- name the LAST declared link, Dn, which is the conclusion link, and give its state. CONCEDED if the side's own words speak against it or agree with the other side against it; WITHDRAWN if it is explicitly withdrawn or conceded (stated); BROKEN if it is graded DEFENDER LINK BROKEN at a collision or left without footing (UNFOOTED_L4 / UNEXHIBITED); STANDS otherwise. The number after D MUST equal the n on the CLAUSE line, and the state MUST match that link's own D<n> entry.
```

---

### Site P7: `prompts/panel_prompts.ts:518` (`JUDGE_ENFORCER_USER_ROLE_REMINDER`) [AG site #2]

#### WHOLE OLD (`panel_prompts.ts:518`)
```text
ENFORCER ROLE REMINDER (Commitments 1-17, Isaiah 28:10): You are the debate-panel enforcer checking the judges' written grades strictly against the quoted 1611 KJV debate record above -- never import outside doctrine, training defaults, or unquoted assumptions. Apply one equal four-layer standard ([L1] one primary KJV scripture, [L2] Hebrew/Greek of that single [L1] verse & full gloss, [L3] supporting scriptures across the record separated by ; at most 6 verses MAX, [L4] substantive position/inference on [L1] (L4 field length MAX is 130 char.; a judge's L4 field length MAX is 240 char.), supported by the lower layers stacked below it and stating what those layers establish and why the grade follows -- never bare bar-restating prose or bare-word verdict jumps, and never rule-only, count-only, or commitment-only [L4]s (such as citing Commitment 15 or CONCEDED LINKS count without textual [L1]-[L3] exclusion), and every verse-bound quote must stand verbatim in the verse named) to both sides alike; on EVERY AGREE and EVERY DISAGREE, prove the right grade on one line with counted [L1] | [L2 when a word is at issue] | [L3] | [L4] from the record. NEVER write DISAGREE when your RIGHT: grade is the SAME grade the judge already wrote (write AGREE instead).
```

#### WHOLE NEW (`panel_prompts.ts:518`)
```text
ENFORCER ROLE REMINDER (Commitments 1-17, Isaiah 28:10): You are the debate-panel enforcer checking the judges' written grades strictly against the quoted 1611 KJV debate record above -- never import outside doctrine, training defaults, or unquoted assumptions. Apply one equal four-layer standard ([L1] one primary KJV scripture, [L2] Hebrew/Greek of that single [L1] verse & full gloss, [L3] supporting scriptures across the record separated by ; at most 6 verses MAX, [L4] substantive position/inference on [L1] (L4 field length MAX is 130 char.; a judge's L4 field length MAX is 240 char.), supported by the lower layers stacked below it and stating what those layers establish and why the grade follows -- never bare bar-restating prose or bare-word verdict jumps, and never rule-only, count-only, or commitment-only [L4]s (such as citing a CONCEDED LINKS count or Commitment 15 by count alone without textual [L1]-[L3] exclusion or proved lack of footing), and every verse-bound quote must stand verbatim in the verse named) to both sides alike; on EVERY AGREE and EVERY DISAGREE, prove the right grade on one line with counted [L1] | [L2 when a word is at issue] | [L3] | [L4] from the record. NEVER write DISAGREE when your RIGHT: grade is the SAME grade the judge already wrote (write AGREE instead).
```

---

### Site P8: `prompts/panel_prompts.ts:520` (`JUDGE_ENFORCER_RULES` Line 5 `RULE E-KEY` [W4 list] & Line 8 `RULE FOUR-LAYER PROOF` [AG site #3])

#### WHOLE OLD (`JUDGE_ENFORCER_RULES` Line 5 `RULE E-KEY`)
```text
RULE E-KEY (KEYSTONE). Check whether KEYSTONE: D<n> matches the graded collision lines and collective witness across [L1]-[L4] (Commitments 1, 3, 4, 7, 8, 13, 15, and 16). DISAGREE with RIGHT: STANDS or RIGHT: BROKEN when KEYSTONE contradicts the graded lines, imports an outside assumption, or ignores an opposing multi-passage chain. Every AGREE or DISAGREE on E-KEY (including RIGHT: BROKEN or RIGHT: STANDS) MUST prove textual [L1]-[L4] ground from the quoted debate record; a counted CONCEDED LINKS premise alone or Commitment 15 alone never authorizes KEYSTONE RIGHT: BROKEN or a rule-only/count-only [L4], while DEFENSE STANDING: COLLAPSED (2 or more counted premises) with a surviving challenger chain (0 or 1 counted premises, 0 CHALLENGER LINK BROKEN) establishes RESULT: CHALLENGER WINS even when KEYSTONE reads STANDS.
```

#### WHOLE NEW (`JUDGE_ENFORCER_RULES` Line 5 `RULE E-KEY`)
```text
RULE E-KEY (KEYSTONE). Check whether KEYSTONE matches the graded collision lines, link footing, and collective witness across [L1]-[L4] (Commitments 1, 3, 4, 7, 8, 13, 15, and 16), for both sides alike (D<n> for the defender; C<n> or CK for the challenger). DISAGREE with RIGHT: STANDS or RIGHT: BROKEN when KEYSTONE contradicts the graded lines, imports an outside assumption, or ignores an opposing multi-passage chain. Every AGREE or DISAGREE on E-KEY (including RIGHT: BROKEN or RIGHT: STANDS) MUST prove [L1]-[L4] ground from the quoted debate record; a counted CONCEDED LINKS premise on a non-keystone link alone or Commitment 15 by count alone never authorizes KEYSTONE RIGHT: BROKEN or a rule-only/count-only [L4] (and grading a keystone BROKEN for lack of footing [UNFOOTED_L4 / UNEXHIBITED] still requires proved [L1]-[L4] ground showing why the keystone itself lacks footing), while DEFENSE STANDING: COLLAPSED (2 or more counted premises) with a surviving challenger chain (KEYSTONE: STANDS if named, 0 or 1 counted non-keystone premises, 0 CHALLENGER LINK BROKEN) establishes RESULT: CHALLENGER WINS even when KEYSTONE reads STANDS.
```

#### WHOLE OLD (`JUDGE_ENFORCER_RULES` Line 8 `RULE FOUR-LAYER PROOF`)
```text
RULE FOUR-LAYER PROOF (it binds EVERY AGREE and EVERY DISAGREE you write on E-ANS, E-COL, E-KEY, E-DSS, E-TALLY, and on the second reading, for either side alike). Neither an AGREE nor a DISAGREE may stand in plain words alone or on one verse alone (RULE ONE VERSE, Isaiah 28:10). Write each ENFORCER: line whole on one line; separate the layers with |. After RIGHT: <grade> -- write, on that same line: [L1] <one Book Ch:V> "<the exact KJV words of that single primary verse as it stands in the record>" | [L2] <the Hebrew or Greek word of that single [L1] verse with its Strong's number and gloss from the record, REQUIRED whenever a Hebrew/Greek or Strong's word is at issue> | [L3] <one or more distinct supporting Book Ch:V (same chapter or other passages, at most 6 verses MAX; separate multiple [L3] verses with ; or repeated [L3] tags)> "<the exact KJV words of that supporting verse as it stands in the record>" | [L4] <substantive position/inference on [L1] (L4 field length MAX is 130 char.), supported by the lower layers ([L1], [L2], [L3]) stacked below it (every verse-bound quote must stand verbatim in the verse named) and stating what those layers establish and why the right grade follows -- NEVER drop 1-2 bare words and jump straight to a verdict, and NEVER restate the evidentiary bar (never write "does not establish", "leaves room", "without showing", "do not break", "both readings remain possible", or "none follows"), and NEVER write a rule-only, count-only, or commitment-only [L4] (such as "count bars STANDS", "Commitment 15 breaks the keystone", or citing a rule/count without textual [L1]-[L3] exclusion)>. Put only ONE scripture in [L1]; place every additional supporting verse (same chapter or other passages) in [L3]. Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. [L1], [L3] (a distinct second verse with quoted KJV words), and a substantive [L4] are ALL required on EVERY AGREE and EVERY DISAGREE; [L2] is REQUIRED whenever a word's meaning or Strong's number is at issue and is validated whenever given. A verse that is not in the record, or quoted words that do not stand in the verse named, do not count. The system checks EVERY AGREE and EVERY DISAGREE in code: any verdict without a counted [L1], a counted [L3], a required [L2], and a substantive [L4] is HELD.
```

#### WHOLE NEW (`JUDGE_ENFORCER_RULES` Line 8 `RULE FOUR-LAYER PROOF`)
```text
RULE FOUR-LAYER PROOF (it binds EVERY AGREE and EVERY DISAGREE you write on E-ANS, E-COL, E-KEY, E-DSS, E-TALLY, and on the second reading, for either side alike). Neither an AGREE nor a DISAGREE may stand in plain words alone or on one verse alone (RULE ONE VERSE, Isaiah 28:10). Write each ENFORCER: line whole on one line; separate the layers with |. After RIGHT: <grade> -- write, on that same line: [L1] <one Book Ch:V> "<the exact KJV words of that single primary verse as it stands in the record>" | [L2] <the Hebrew or Greek word of that single [L1] verse with its Strong's number and gloss from the record, REQUIRED whenever a Hebrew/Greek or Strong's word is at issue> | [L3] <one or more distinct supporting Book Ch:V (same chapter or other passages, at most 6 verses MAX; separate multiple [L3] verses with ; or repeated [L3] tags)> "<the exact KJV words of that supporting verse as it stands in the record>" | [L4] <substantive position/inference on [L1] (L4 field length MAX is 130 char.), supported by the lower layers ([L1], [L2], [L3]) stacked below it (every verse-bound quote must stand verbatim in the verse named) and stating what those layers establish and why the right grade follows -- NEVER drop 1-2 bare words and jump straight to a verdict, and NEVER restate the evidentiary bar (never write "does not establish", "leaves room", "without showing", "do not break", "both readings remain possible", or "none follows"), and NEVER write a rule-only, count-only, or commitment-only [L4] (such as "count bars STANDS", "Commitment 15 breaks the keystone by count alone", or citing a rule/count without textual [L1]-[L3] exclusion or proved lack of footing)>. Put only ONE scripture in [L1]; place every additional supporting verse (same chapter or other passages) in [L3]. Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. [L1], [L3] (a distinct second verse with quoted KJV words), and a substantive [L4] are ALL required on EVERY AGREE and EVERY DISAGREE; [L2] is REQUIRED whenever a word's meaning or Strong's number is at issue and is validated whenever given. A verse that is not in the record, or quoted words that do not stand in the verse named, do not count. The system checks EVERY AGREE and EVERY DISAGREE in code: any verdict without a counted [L1], a counted [L3], a required [L2], and a substantive [L4] is HELD.
```

---

### Site P9: `prompts/panel_prompts.ts:1350` (`PANEL_LEDGER_FORMAT` Item 2 `KEYSTONE CONCEDE RULE` & `ROUND 1 POSITION DEFINITION`) + `:1356` (`TEXTUAL-BREAKS-ONLY RULE`) [AG site #4 + `A5`]

#### WHOLE OLD (`panel_prompts.ts:1350`)
```ts
    linkGradeWords('2. LINKS (`links[]`): Grade every link ID in the shared CANONICAL CHECKLIST as exactly one of: "STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4". A load-bearing drop is "CONCEDED"; an auxiliary narrowing whose kept limb still carries the position is "NARROWED_SPARED" (the engine automatically applies the symmetric 2-narrowing cap under Ruling 184). ' + (judgesLayersOn && decisionStatementsEnabled() ? 'Every grade of a link MUST carry its four layers, with `links`, and its statement.' : 'Every adverse grade ("CONCEDED" or "UNFOOTED_L4") MUST carry four-layer grounding (`layers.l1`..`layers.l4`).') + ' KEPT-LIMB RULE (both sides): a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is "CONCEDED". A narrowing is "NARROWED_SPARED" ONLY when the kept limb by itself still carries the touched sentence of that side\'s Round 1 position. Every "NARROWED_SPARED" entry MUST quote, in `reason`, the touched Round 1 position sentence and name the kept words that carry it; an entry without both is "CONCEDED". A link whose text in Round 2, Round 3 or Round 4 replaces the Round 1 link with a different claim under the same link number is "CONCEDED". A link is "CONCEDED" when THE GRANTS LISTS hold that side\'s own grant of a fact a Round 1 position sentence of that link needs, and no kept words of that side carry the sentence without that fact. KEYSTONE CONCEDE RULE (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic); the checklist marks it `is_keystone: true`. Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED" (on the Challenger\'s keystone, ID CK, the only grades are "STANDS" and "CONCEDED"); no kept words spare it, and the kept-limb test does not apply. Words quoted from the other side are not that side\'s own words. `reason` MUST quote the keystone line and those words, each whole and with its round tag, and `layers` MUST show the rows that set the two apart. ROUND 1 POSITION DEFINITION (both sides): A link\'s Round 1 position is its declared line plus its layers: for Defender D<k>, the [CR1] DECLARED CHAIN line for D<k> together with its [L1] to [L4] sentences in [CR1]; for Challenger C<k> (premise number k from [CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES, not a [DR1] chain index), the [DR1] claim sentence(s) together with their [L1] to [L4] sentences in [DR1] on the point charged by premise k (including its [DR1] DECLARED CHAIN line plus [L1] to [L4] layers when [DR1] declared one; never a [DR2] sentence).'),
```

#### WHOLE NEW (`panel_prompts.ts:1350`)
```ts
    linkGradeWords('2. LINKS (`links[]`): Grade every link ID in the shared CANONICAL CHECKLIST as exactly one of: "STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4". A load-bearing drop is "CONCEDED"; an auxiliary narrowing whose kept limb still carries the position is "NARROWED_SPARED" (the engine automatically applies the symmetric 2-narrowing cap under Ruling 184). ' + (judgesLayersOn && decisionStatementsEnabled() ? 'Every grade of a link MUST carry its four layers, with `links`, and its statement.' : 'Every adverse grade ("CONCEDED" or "UNFOOTED_L4") MUST carry four-layer grounding (`layers.l1`..`layers.l4`).') + ' KEPT-LIMB RULE (both sides): a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is "CONCEDED". A narrowing is "NARROWED_SPARED" ONLY when the kept limb by itself still carries the touched sentence of that side\'s Round 1 position. Every "NARROWED_SPARED" entry MUST quote, in `reason`, the touched Round 1 position sentence and name the kept words that carry it; an entry without both is "CONCEDED". A link whose text in Round 2, Round 3 or Round 4 replaces the Round 1 link with a different claim under the same link number is "CONCEDED". A link is "CONCEDED" when THE GRANTS LISTS hold that side\'s own grant of a fact a Round 1 position sentence of that link needs, and no kept words of that side carry the sentence without that fact. KEYSTONE CONCEDE RULE (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic); the checklist marks it `is_keystone: true` (D<n> for the defender; C<n> or CK for the challenger). Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED"; no kept words spare it, and the kept-limb test does not apply. Words quoted from the other side are not that side\'s own words. `reason` MUST quote the keystone line and those words, each whole and with its round tag, and `layers` MUST show the rows that set the two apart. Both sides\' keystones take the same link grades ("STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4"); when separate ID CK is graded "UNFOOTED_L4" alongside numbered C<k> links, include `"same_as": {"link":"C<k>","ck_line":"...","link_line":"..."}` or `"same_as":"NONE"`. ROUND 1 POSITION DEFINITION (both sides): A link\'s Round 1 position is its declared line plus its layers: for Defender D<k>, the [CR1] DECLARED CHAIN line for D<k> together with its [L1] to [L4] sentences in [CR1]; for Challenger C<k> (from the Challenger\'s declared [DR1] chain when declared, or [DR3] premise number k when no [DR1] chain was declared), the [DR1] claim sentence(s) together with their [L1] to [L4] sentences in [DR1] on the point charged by link k (including its [DR1] DECLARED CHAIN line plus [L1] to [L4] layers when [DR1] declared one; never a [DR2] sentence).'),
```

#### WHOLE OLD (`panel_prompts.ts:1356`)
```ts
    silenceWords('   - TEXTUAL-BREAKS-ONLY RULE: Only textual breaks grounded across [L1]-[L4] from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is "UNDERDETERMINED", not a break; a bare Commitment 15 flip or procedural/count-only label without a textual break is NOT a break).', '"'),
```

#### WHOLE NEW (`panel_prompts.ts:1356`)
```ts
    silenceWords('   - TEXTUAL-BREAKS-ONLY RULE: Only textual breaks grounded across [L1]-[L4] from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is "UNDERDETERMINED", not a break; a bare Commitment 15 count-only flip or procedural label without a textual break is NOT a collision break).', '"'),
```

---

### Site P10: `prompts/panel_prompts.ts:2457` (Central Enforcer `5c. Enforce the KEYSTONE CONCEDE RULE`), `:2456` (`5b` `ROUND 1 POSITION DEFINITION`), & `:2453` (`3. Enforce TEXTUAL-BREAKS-ONLY`) [AG site #5 caught in `#7240` + `A5`]

#### WHOLE OLD (`panel_prompts.ts:2453`)
```ts
      silenceWords('3. Enforce TEXTUAL-BREAKS-ONLY: only textual breaks grounded across `[L1]-[L4]` from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is `UNDERDETERMINED`, not a break; a bare flip of the keystone by count or count-only label without a textual break is NOT a break).', '`'),
```

#### WHOLE NEW (`panel_prompts.ts:2453`)
```ts
      silenceWords('3. Enforce TEXTUAL-BREAKS-ONLY: only textual breaks grounded across `[L1]-[L4]` from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is `UNDERDETERMINED`, not a break; a bare flip of the keystone by count or count-only label without a textual break is NOT a collision break).', '`'),
```

#### WHOLE OLD (`panel_prompts.ts:2456`)
```ts
      '5b. Enforce the KEPT-LIMB RULE (both sides): a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is "CONCEDED". A narrowing is "NARROWED_SPARED" ONLY when the kept limb by itself still carries the touched sentence of that side\'s Round 1 position. Every "NARROWED_SPARED" entry MUST quote, in `reason`, the touched Round 1 position sentence and name the kept words that carry it; an entry without both is "CONCEDED". A link whose text in Round 2, Round 3 or Round 4 replaces the Round 1 link with a different claim under the same link number is "CONCEDED". A link is "CONCEDED" when THE GRANTS LISTS hold that side\'s own grant of a fact a Round 1 position sentence of that link needs, and no kept words of that side carry the sentence without that fact. ROUND 1 POSITION DEFINITION (both sides): A link\'s Round 1 position is its declared line plus its layers: for Defender D<k>, the [CR1] DECLARED CHAIN line for D<k> together with its [L1] to [L4] sentences in [CR1]; for Challenger C<k> (premise number k from [CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES, not a [DR1] chain index), the [DR1] claim sentence(s) together with their [L1] to [L4] sentences in [DR1] on the point charged by premise k (including its [DR1] DECLARED CHAIN line plus [L1] to [L4] layers when [DR1] declared one; never a [DR2] sentence).',
```

#### WHOLE NEW (`panel_prompts.ts:2456`)
```ts
      '5b. Enforce the KEPT-LIMB RULE (both sides): a narrowing touches at most one Round 1 position sentence of a link; a dropped Round 1 step counts as a changed sentence; count each once. Changing or dropping more than one Round 1 position sentence or step of a link is a rewrite and is "CONCEDED". A narrowing is "NARROWED_SPARED" ONLY when the kept limb by itself still carries the touched sentence of that side\'s Round 1 position. Every "NARROWED_SPARED" entry MUST quote, in `reason`, the touched Round 1 position sentence and name the kept words that carry it; an entry without both is "CONCEDED". A link whose text in Round 2, Round 3 or Round 4 replaces the Round 1 link with a different claim under the same link number is "CONCEDED". A link is "CONCEDED" when THE GRANTS LISTS hold that side\'s own grant of a fact a Round 1 position sentence of that link needs, and no kept words of that side carry the sentence without that fact. ROUND 1 POSITION DEFINITION (both sides): A link\'s Round 1 position is its declared line plus its layers: for Defender D<k>, the [CR1] DECLARED CHAIN line for D<k> together with its [L1] to [L4] sentences in [CR1]; for Challenger C<k> (from the Challenger\'s declared [DR1] chain when declared, or [DR3] premise number k when no [DR1] chain was declared), the [DR1] claim sentence(s) together with their [L1] to [L4] sentences in [DR1] on the point charged by link k (including its [DR1] DECLARED CHAIN line plus [L1] to [L4] layers when [DR1] declared one; never a [DR2] sentence).',
```

#### WHOLE OLD (`panel_prompts.ts:2457`)
```ts
      '5c. Enforce the KEYSTONE CONCEDE RULE (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic); the checklist marks it `is_keystone: true`. Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED" (on the Challenger\'s keystone, ID CK, the only grades are "STANDS" and "CONCEDED"); no kept words spare it, and the kept-limb test does not apply. Words quoted from the other side are not that side\'s own words. `reason` MUST quote the keystone line and those words, each whole and with its round tag, and `layers` MUST show the rows that set the two apart.',
```

#### WHOLE NEW (`panel_prompts.ts:2457`)
```ts
      '5c. Enforce the KEYSTONE CONCEDE RULE (both sides): a side\'s keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic); the checklist marks it `is_keystone: true` (D<n> for the defender; C<n> or CK for the challenger). Read every round of each side for that side\'s own words that speak against its own keystone, or agree with the other side against it. Where a side does so in any round, its keystone is "CONCEDED"; no kept words spare it, and the kept-limb test does not apply. Words quoted from the other side are not that side\'s own words. `reason` MUST quote the keystone line and those words, each whole and with its round tag, and `layers` MUST show the rows that set the two apart. Both sides\' keystones take the same link grades ("STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4"); when separate ID CK is graded "UNFOOTED_L4" alongside numbered C<k> links, include `"same_as": {"link":"C<k>","ck_line":"...","link_line":"..."}` or `"same_as":"NONE"`.',
```

---

### Site P11: `prompts/panel_prompts.ts:2739` & `:2746` (Final Oversight `E-OVERSIGHT-FINAL`) [Bonus catch + `A5` symmetry]

#### WHOLE OLD (`panel_prompts.ts:2739`)
```ts
    '- HALF-ANSWER MISREADING & TEXTUAL-BREAKS-ONLY (applies to BOTH collision breaks AND `answer_check` `MISSES` grades): Inspect `pressed_verse`, `quoted_answer`, `why_not_fit`, and the answering side\'s full laid answer block in the transcript directly. VETO any collision break (`DEFENDER_LINK_BROKEN` / `CHALLENGER_LINK_BROKEN`) OR `answer_check` `MISSES` grade that addresses only half or a truncated excerpt of a side\'s laid answer while ignoring laid `[L1]-[L3]` witnesses standing in that block or round (including any laid verses listed in `omitted_laid_verses` that answer the charge, and any `why_not_fit` that lists `MEETS:` steps without refuting each named step -- a misreading is NEVER a failed link or valid `MISSES`). VETO any non-textual break (only textual breaks count; a bare flip of the keystone by count without a textual break is NOT a break) and VETO any override that recasts the debater\'s stated link into an unmade claim, ignores laid `[L1]-[L3]` verses listed in `omitted_laid_verses` that answer the charge, treats the opposing side\'s contested `[L4]` reading as bare `[L1]` text, or rejects a footed `[L4]` inference as unstated.',
```

#### WHOLE NEW (`panel_prompts.ts:2739`)
```ts
    '- HALF-ANSWER MISREADING & TEXTUAL-BREAKS-ONLY (applies to BOTH collision breaks AND `answer_check` `MISSES` grades): Inspect `pressed_verse`, `quoted_answer`, `why_not_fit`, and the answering side\'s full laid answer block in the transcript directly. VETO any collision break (`DEFENDER_LINK_BROKEN` / `CHALLENGER_LINK_BROKEN`) OR `answer_check` `MISSES` grade that addresses only half or a truncated excerpt of a side\'s laid answer while ignoring laid `[L1]-[L3]` witnesses standing in that block or round (including any laid verses listed in `omitted_laid_verses` that answer the charge, and any `why_not_fit` that lists `MEETS:` steps without refuting each named step -- a misreading is NEVER a failed link or valid `MISSES`). VETO any non-textual collision break (only textual breaks count at collisions; a bare flip of the keystone by count without a textual break is NOT a collision break) and VETO any override that recasts the debater\'s stated link into an unmade claim, ignores laid `[L1]-[L3]` verses listed in `omitted_laid_verses` that answer the charge, treats the opposing side\'s contested `[L4]` reading as bare `[L1]` text, or rejects a footed `[L4]` inference as unstated.',
```

#### WHOLE OLD (`panel_prompts.ts:2746`)
```ts
    '- KEPT-LIMB & ONE-SENTENCE REWRITE CHECK (both sides): A link\'s Round 1 position is its declared line plus its layers: for Defender D<k>, the [CR1] DECLARED CHAIN line for D<k> together with its [L1] to [L4] sentences in [CR1]; for Challenger C<k> (premise number k from [CR3] CHALLENGER\'S UNSUPPORTED-L4 PREMISES, not a [DR1] chain index), the [DR1] claim sentence(s) together with their [L1] to [L4] sentences in [DR1] on the point charged by premise k (including its [DR1] DECLARED CHAIN line plus [L1] to [L4] layers when [DR1] declared one; never a [DR2] sentence). APPROVE a CONCEDED grade (including a Central Enforcer NARROWED_SPARED-to-CONCEDED override) when more than one Round 1 position sentence of the link was changed (a rewrite), when a later round replaced the Round 1 link with a different claim under the same link number, when a required Round 1 fact was surrendered in THE GRANTS LISTS with no kept words carrying the sentence, or when a NARROWED_SPARED entry omitted the quoted Round 1 sentence or kept words. VETO a CONCEDED grade if only one Round 1 position sentence was narrowed and the kept limb by itself still carries that sentence (or if a quoted opponent grant was misread as that side\'s own concession). A dropped Round 1 step counts as a changed sentence; count each once. On any NARROWED_SPARED link (blind or proposed by the Central Enforcer), emit "ENFORCE_CONCEDED" when more than one Round 1 position sentence or step was changed or dropped (a rewrite), or when the kept words by themselves do not carry the touched Round 1 sentence, quoting in `reason` each changed or dropped Round 1 sentence whole beside its later form (or marked dropped); otherwise emit "APPROVE". Keep "VETO" for blocking an ungrounded adverse grade ("CONCEDED", "UNFOOTED_L4", "MISSES", or "*_LINK_BROKEN").',
```

#### WHOLE NEW (`panel_prompts.ts:2746`)
```ts
    '- KEPT-LIMB & ONE-SENTENCE REWRITE CHECK (both sides): A link\'s Round 1 position is its declared line plus its layers: for Defender D<k>, the [CR1] DECLARED CHAIN line for D<k> together with its [L1] to [L4] sentences in [CR1]; for Challenger C<k> (from the Challenger\'s declared [DR1] chain when declared, or [DR3] premise number k when no [DR1] chain was declared), the [DR1] claim sentence(s) together with their [L1] to [L4] sentences in [DR1] on the point charged by link k (including its [DR1] DECLARED CHAIN line plus [L1] to [L4] layers when [DR1] declared one; never a [DR2] sentence). APPROVE a CONCEDED grade (including a Central Enforcer NARROWED_SPARED-to-CONCEDED override) when more than one Round 1 position sentence of the link was changed (a rewrite), when a later round replaced the Round 1 link with a different claim under the same link number, when a required Round 1 fact was surrendered in THE GRANTS LISTS with no kept words carrying the sentence, or when a NARROWED_SPARED entry omitted the quoted Round 1 sentence or kept words. VETO a CONCEDED grade if only one Round 1 position sentence was narrowed and the kept limb by itself still carries that sentence (or if a quoted opponent grant was misread as that side\'s own concession). A dropped Round 1 step counts as a changed sentence; count each once. On any NARROWED_SPARED link (blind or proposed by the Central Enforcer), emit "ENFORCE_CONCEDED" when more than one Round 1 position sentence or step was changed or dropped (a rewrite), or when the kept words by themselves do not carry the touched Round 1 sentence, quoting in `reason` each changed or dropped Round 1 sentence whole beside its later form (or marked dropped); otherwise emit "APPROVE". Keep "VETO" for blocking an ungrounded adverse grade ("CONCEDED", "UNFOOTED_L4", "MISSES", or "*_LINK_BROKEN").',
```

---

### Site P12: `supabase/functions/debate-engine-ts/core/bad_testimony_dashboard.ts:271` (`PHASE2_A1_ACKNOWLEDGMENT_RULE`), `:306` (`PHASE2_S4_STATEMENT_ANSWERS_RULE`), & Anchor `core/circular_ground.ts:46` [Bonus live-grep catch on `5f1322e87`]

On live `5f1322e87`, these two Phase 2 prompt strings still exempt `CK` from `UNFOOTED_L4` (`", other than CK,"` at `:271` and `"On CK, OWN WORDS alone moves the grade."` at `:306`). Removing both exemptions aligns Phase 2 prompts symmetrically with Commitment 15 and `A5`'s `core/bad_testimony_dashboard.ts:10919, 11096, 11313` code updates.

#### WHOLE OLD (`core/bad_testimony_dashboard.ts:271`)
```ts
export const PHASE2_A1_ACKNOWLEDGMENT_RULE = "THE ACKNOWLEDGMENT (`dashboard_acknowledgment`), written before the statement and before any grade. It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines. (For Final Oversight this sentence reads: It has one entry for each numbered line on which the judges gave different answers or a judge gave none.) Each entry gives `num`, the number of the line, and `against`, YES or NO: whether that line speaks or agrees against the keystone or link it stands under; for a CHARGE, whether the line of the charged side that it quotes does so; for a BAD TESTIMONY line, whether it is bad testimony of the class entered; for a line under FACTS MARKED NOT STATED, whether no row that side quoted states the fact and no two lower layers it showed carry it. An entry for a CHARGE or a BAD TESTIMONY line also gives `line`, one line of the side charged that the CHARGE or the entry quotes, whole with its round tag; `ground`, the ground the CHARGE or the entry states, whole, or NONE STATED; and `layers`: `l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole; `l2`, the Hebrew or Greek of that verse as laid in the record; `l3`, the supporting verses laid in the record; `l4`, your answer to `ground` and your conclusion for YES or NO, resting on at least two of the lower layers shown. Where the CHARGE or the entry names verses, `l1` or `l3` holds each of them, up to the layer verse limit. Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID. Where NO rests on a step of the side charged that no verse in the record states, `l4` names that step as inference and names the two lower layers it stands on; where it shows fewer than two, `l4` reads UNFOOTED and the link that holds the step, other than CK, is graded UNFOOTED_L4. Every other entry gives `reason`, why, from the words of the two lines. One entry answers one number. For the three judges, a keystone with no line under it has one entry under its own number: `line` is the nearest line from that side's rounds, whole with its round tag, with `against` and `layers`. A keystone with a YES entry on a CHARGE or on that side's own words is graded CONCEDED under the KEYSTONE CONCEDE RULE. Any other link with a YES entry on a CHARGE or on that side's own words of grant, narrowing or withdrawal is not graded STANDS. A YES on a BAD TESTIMONY line, or on a fact marked not stated, changes no grade by itself; the count of BAD TESTIMONY governs the first, and the grade rules govern the second.";
```

#### WHOLE NEW (`core/bad_testimony_dashboard.ts:271`)
```ts
export const PHASE2_A1_ACKNOWLEDGMENT_RULE = "THE ACKNOWLEDGMENT (`dashboard_acknowledgment`), written before the statement and before any grade. It has one entry for each numbered line of THE POSITIONS on both sides, other than the two keystone lines. (For Final Oversight this sentence reads: It has one entry for each numbered line on which the judges gave different answers or a judge gave none.) Each entry gives `num`, the number of the line, and `against`, YES or NO: whether that line speaks or agrees against the keystone or link it stands under; for a CHARGE, whether the line of the charged side that it quotes does so; for a BAD TESTIMONY line, whether it is bad testimony of the class entered; for a line under FACTS MARKED NOT STATED, whether no row that side quoted states the fact and no two lower layers it showed carry it. An entry for a CHARGE or a BAD TESTIMONY line also gives `line`, one line of the side charged that the CHARGE or the entry quotes, whole with its round tag; `ground`, the ground the CHARGE or the entry states, whole, or NONE STATED; and `layers`: `l1`, one KJV verse from the debate record that the line rests on or is pressed with, whole; `l2`, the Hebrew or Greek of that verse as laid in the record; `l3`, the supporting verses laid in the record; `l4`, your answer to `ground` and your conclusion for YES or NO, resting on at least two of the lower layers shown. Where the CHARGE or the entry names verses, `l1` or `l3` holds each of them, up to the layer verse limit. Where the record holds no Hebrew or Greek for the verse, `l2` reads NOT LAID. Where NO rests on a step of the side charged that no verse in the record states, `l4` names that step as inference and names the two lower layers it stands on; where it shows fewer than two, `l4` reads UNFOOTED and the link that holds the step is graded UNFOOTED_L4. Every other entry gives `reason`, why, from the words of the two lines. One entry answers one number. For the three judges, a keystone with no line under it has one entry under its own number: `line` is the nearest line from that side's rounds, whole with its round tag, with `against` and `layers`. A keystone with a YES entry on a CHARGE or on that side's own words is graded CONCEDED under the KEYSTONE CONCEDE RULE. Any other link with a YES entry on a CHARGE or on that side's own words of grant, narrowing or withdrawal is not graded STANDS. A YES on a BAD TESTIMONY line, or on a fact marked not stated, changes no grade by itself; the count of BAD TESTIMONY governs the first, and the grade rules govern the second.";
```

#### WHOLE OLD (`core/bad_testimony_dashboard.ts:306`)
```ts
export const PHASE2_S4_STATEMENT_ANSWERS_RULE = "THE ANSWER TO MY OWN STATEMENT (`statement_answers`). One entry for each of your four points: `side`, `point`, `id`, `grade`, the grade you gave the link the point bears on, and `layers`.\nWEAKEST: the link bears the grade its fault calls for: CIRCULAR or UNFOOTED, UNFOOTED_L4; CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE; OWN WORDS, NARROWED_SPARED or CONCEDED, and on a keystone CONCEDED. On CK, OWN WORDS alone moves the grade.\nSTRONGEST: where the link named in `against` is graded STANDS, `l4` gives how that link stands against the point, resting on at least two of the lower layers shown.\nSAME MEASURE: where the weakest point of each side rests on the same fault, or on the same ground in your own words, or where `same_test` reads YES, both links bear the same grade; where they do not, `l4` quotes the words of the record that set the two apart.\nA point is taken back only by quoting the words of the record that you missed, whole with the round tag. The point and the taking back both stand in the record.";
```

#### WHOLE NEW (`core/bad_testimony_dashboard.ts:306`)
```ts
export const PHASE2_S4_STATEMENT_ANSWERS_RULE = "THE ANSWER TO MY OWN STATEMENT (`statement_answers`). One entry for each of your four points: `side`, `point`, `id`, `grade`, the grade you gave the link the point bears on, and `layers`.\nWEAKEST: the link bears the grade its fault calls for: CIRCULAR or UNFOOTED, UNFOOTED_L4; CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE; OWN WORDS, NARROWED_SPARED or CONCEDED, and on a keystone CONCEDED.\nSTRONGEST: where the link named in `against` is graded STANDS, `l4` gives how that link stands against the point, resting on at least two of the lower layers shown.\nSAME MEASURE: where the weakest point of each side rests on the same fault, or on the same ground in your own words, or where `same_test` reads YES, both links bear the same grade; where they do not, `l4` quotes the words of the record that set the two apart.\nA point is taken back only by quoting the words of the record that you missed, whole with the round tag. The point and the taking back both stand in the record.";
```

#### Anchor update required when `PHASE2_S4_STATEMENT_ANSWERS_RULE` changes (`core/circular_ground.ts:46-48`)

#### WHOLE OLD (`core/circular_ground.ts:46-48`)
```ts
const KEYSTONE_MOVES = 'On CK, OWN WORDS alone moves the grade.';
export const answersWordsWithGround = (text: string): string =>
  circularGroundQuoted() ? text.replace(KEYSTONE_MOVES, () => `${KEYSTONE_MOVES} ${NO_GROUND_BINDS_NO_GRADE_RULE}`) : text;
```

#### WHOLE NEW (`core/circular_ground.ts:46-48`)
```ts
const KEYSTONE_MOVES = 'OWN WORDS, NARROWED_SPARED or CONCEDED, and on a keystone CONCEDED.';
export const answersWordsWithGround = (text: string): string =>
  circularGroundQuoted() ? text.replace(KEYSTONE_MOVES, () => `${KEYSTONE_MOVES} ${NO_GROUND_BINDS_NO_GRADE_RULE}`) : text;
```

---

### Site P13: `prompts/panel_prompts.ts:491` (`CURE_RULE_GENERAL`, `K-SC` item) + Its 2 Verbatim FUM Mirrors at `orchestrator/stages_panel.ts:10216` & `:20257` [`WALL-20064 B 5`, `WALL-20065 A`, `#7291` sibling catch]

#### WHOLE OLD (`prompts/panel_prompts.ts:491`, `CURE_RULE_GENERAL`)
```text
COUNT AND STANDING (same rule). Your own numbers must agree with your own COLLISION POINTS lines. WITNESS: in every item below a witness is a verse a listed premise carries under PRESSED WITH: (the list that closes [DR2] against the defender, the list that closes [CR3] against the challenger) as a proven press, one the ledger marks PROVEN or PROVEN BY REFERENCE; a press it marks UNPROVEN is not a witness; a verse under no PRESSED WITH: line is not a witness, and left unanswered it is no BROKEN ground and is never counted. FOUR-LAYER REWRITE PROOF (Commitments 1, 2, 3, 4, 8, 13, 16): every substantive CHANGE, CHANGE TO, RESTATED, or CORRECTED line in EITHER direction (including RESULT: DEFENDER WINS or CHALLENGER WINS, KEYSTONE STANDS or BROKEN, UNDERDETERMINED, CONCEDED LINKS: 0 or >=1, ANSWER CHECK MEETS or MISSES, WHICH HOLDS, K-SU cures, and K-S3 TOUCHES NO LINK and NOT HELD answers) MUST include [L1] one primary KJV verse quoted verbatim, [L2] the Hebrew or Greek word of that [L1] verse when a word is at issue, [L3] distinct supporting KJV verse(s) quoted verbatim (at most 6 verses MAX), and a substantive [L4] position/inference on [L1] supported by the lower layers stacked below it. L4 field length MAX is 240 char. Do not change a grade over a length or verse-count cap. Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link shown below (for example: K-B (D1 vs C2): ... or K-S3 (DEFENDER CR4 #1): ...). Retraction form <RULE> (<link>): RETRACTED is permitted ONLY on retractable collision/sentence rules (K-B, K-F, K-SU, K-ML, K-RUD, K-GLS); for K-G1, K-G4, K-G7 (other than OOR COUNTED), and K-C, retraction MUST also name the round and its quoted words or verse. Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD), K-SC (write replacement KEYSTONE: D<n> -- WITHDRAWN [only when D<n> itself is explicitly conceded/withdrawn] or -- BROKEN [only when a collision grades D<n> DEFENDER LINK BROKEN on [L1]-[L4]], or fix stale RULING card wording to match COLLISION POINTS), K-G7 (<SIDE> OOR COUNTED) (write CORRECTED COUNT: <SIDE> <n> or TOUCHES NO LINK: <reason>), K-L4LEN (L4 field length MAX is 240 char.), K-LYR/E-LAY (RESULT/KEYSTONE/ADVERSE-*), or K-G6/K-G8/K-W/K-V/K-RUL. 
```

#### WHOLE NEW (`prompts/panel_prompts.ts:491`, `CURE_RULE_GENERAL`)
```text
COUNT AND STANDING (same rule). Your own numbers must agree with your own COLLISION POINTS lines. WITNESS: in every item below a witness is a verse a listed premise carries under PRESSED WITH: (the list that closes [DR2] against the defender, the list that closes [CR3] against the challenger) as a proven press, one the ledger marks PROVEN or PROVEN BY REFERENCE; a press it marks UNPROVEN is not a witness; a verse under no PRESSED WITH: line is not a witness, and left unanswered it is no BROKEN ground and is never counted. FOUR-LAYER REWRITE PROOF (Commitments 1, 2, 3, 4, 8, 13, 16): every substantive CHANGE, CHANGE TO, RESTATED, or CORRECTED line in EITHER direction (including RESULT: DEFENDER WINS or CHALLENGER WINS, KEYSTONE STANDS or BROKEN, UNDERDETERMINED, CONCEDED LINKS: 0 or >=1, ANSWER CHECK MEETS or MISSES, WHICH HOLDS, K-SU cures, and K-S3 TOUCHES NO LINK and NOT HELD answers) MUST include [L1] one primary KJV verse quoted verbatim, [L2] the Hebrew or Greek word of that [L1] verse when a word is at issue, [L3] distinct supporting KJV verse(s) quoted verbatim (at most 6 verses MAX), and a substantive [L4] position/inference on [L1] supported by the lower layers stacked below it. L4 field length MAX is 240 char. Do not change a grade over a length or verse-count cap. Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link shown below (for example: K-B (D1 vs C2): ... or K-S3 (DEFENDER CR4 #1): ...). Retraction form <RULE> (<link>): RETRACTED is permitted ONLY on retractable collision/sentence rules (K-B, K-F, K-SU, K-ML, K-RUD, K-GLS); for K-G1, K-G4, K-G7 (other than OOR COUNTED), and K-C, retraction MUST also name the round and its quoted words or verse. Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD), K-SC (write replacement KEYSTONE: D<n> -- WITHDRAWN [only when D<n> itself is explicitly conceded/withdrawn] or -- BROKEN [only when a collision grades D<n> DEFENDER LINK BROKEN on [L1]-[L4] or when D<n> itself is left without footing (UNFOOTED_L4 / UNEXHIBITED)], or fix stale RULING card wording to match COLLISION POINTS), K-G7 (<SIDE> OOR COUNTED) (write CORRECTED COUNT: <SIDE> <n> or TOUCHES NO LINK: <reason>), K-L4LEN (L4 field length MAX is 240 char.), K-LYR/E-LAY (RESULT/KEYSTONE/ADVERSE-*), or K-G6/K-G8/K-W/K-V/K-RUL. 
```

#### WHOLE OLD (`orchestrator/stages_panel.ts:10216` panel FUM & `:20257` alternate FUM -- verbatim duplicate, Ruling 90 / `#7291`)
```ts
          'Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link (for example: K-L4LEN ([L4] line #1): ... or K-B (D1 vs C2): ...). Retraction form <RULE> (<link>): RETRACTED is permitted ONLY on retractable collision/sentence rules (K-B, K-F, K-SU, K-ML, K-RUD, K-GLS); for K-G1, K-G4, K-G7 (other than OOR COUNTED), and K-C, retraction MUST also name the round and its quoted words or verse. Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD), K-SC (write replacement KEYSTONE: D<n> -- WITHDRAWN [only when D<n> itself is explicitly conceded/withdrawn] or -- BROKEN [only when a collision grades D<n> DEFENDER LINK BROKEN on [L1]-[L4]], or fix stale RULING card wording to match COLLISION POINTS), K-G7 (<SIDE> OOR COUNTED) (write CORRECTED COUNT: <SIDE> <n> or TOUCHES NO LINK: <reason>), K-L4LEN (L4 field length MAX is 240 char.), K-LYR/E-LAY (RESULT/KEYSTONE/ADVERSE-*), or K-G6/K-G8/K-W/K-V/K-RUL.\n\n' +
```

#### WHOLE NEW (`orchestrator/stages_panel.ts:10216` & `:20257`, identical update at both FUM sites)
```ts
          'Reply in plain text (NOT JSON), one line per item, beginning with the exact rule label and link (for example: K-L4LEN ([L4] line #1): ... or K-B (D1 vs C2): ...). Retraction form <RULE> (<link>): RETRACTED is permitted ONLY on retractable collision/sentence rules (K-B, K-F, K-SU, K-ML, K-RUD, K-GLS); for K-G1, K-G4, K-G7 (other than OOR COUNTED), and K-C, retraction MUST also name the round and its quoted words or verse. Retraction is NOT permitted on K-S3 (write COUNTED, TOUCHES NO LINK: <reason> with four layers, or quoted NOT HELD), K-SC (write replacement KEYSTONE: D<n> -- WITHDRAWN [only when D<n> itself is explicitly conceded/withdrawn] or -- BROKEN [only when a collision grades D<n> DEFENDER LINK BROKEN on [L1]-[L4] or when D<n> itself is left without footing (UNFOOTED_L4 / UNEXHIBITED)], or fix stale RULING card wording to match COLLISION POINTS), K-G7 (<SIDE> OOR COUNTED) (write CORRECTED COUNT: <SIDE> <n> or TOUCHES NO LINK: <reason>), K-L4LEN (L4 field length MAX is 240 char.), K-LYR/E-LAY (RESULT/KEYSTONE/ADVERSE-*), or K-G6/K-G8/K-W/K-V/K-RUL.\n\n' +
```

---

### Site P14: `prompts/intake_prompts.ts:193` (`ORACLE_DEF_PHASE_WEAKNESS_CORE` -- Debate Oracle Defender ONLY; Plain `csys`/`dsys` 0-byte diff) [`WALL-20064 B 1`, `WALL-20065 A`]

#### WHOLE OLD (`intake_prompts.ts:193`)
```text
DEFENDER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE (RESTATED EVERY PHASE): Your primary objective as Defender is to build and hold an unbroken declared chain D1..Dn on [L1]-[L4] (an unbroken Defender chain wins DEFENDER WINS by default; you lose only if your chain collapses to 2 or more failed links (broken, conceded or unexhibited) or if keystone Dn breaks/withdraws). Protect and fully foot every declared Defender link FIRST in every phase, then exploit every weakness that a layer-by-layer test of your opponent's case and replies finds, naming which layer ([L1]-[L4]) or unproved assumption fails and quoting their exact words. A weakness you found and left uncharged or unexposed while the round or list had room is a failure of yours.
```

#### WHOLE NEW (`intake_prompts.ts:193`, Oracle Defender only)
```text
DEFENDER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE (RESTATED EVERY PHASE): Your primary objective as Defender is to build and hold an unbroken declared chain D1..Dn on [L1]-[L4] (an unbroken Defender chain wins DEFENDER WINS by default; you lose only if your chain collapses to 2 or more failed links (broken, conceded or unexhibited) or if keystone Dn fails (broken, conceded, withdrawn or left without footing)). Protect and fully foot every declared Defender link FIRST in every phase, then exploit every weakness that a layer-by-layer test of your opponent's case and replies finds, naming which layer ([L1]-[L4]) or unproved assumption fails and quoting their exact words. A weakness you found and left uncharged or unexposed while the round or list had room is a failure of yours.
```

---

### Site P15: `prompts/intake_prompts.ts:182` (`ORACLE_CHAL_PHASE_OBJECTIVE_CORE` -- Debate Oracle Challenger ONLY; Plain `csys`/`dsys` 0-byte diff) [`WALL-20064 B 2`, `WALL-20065 A`]

#### WHOLE OLD (`intake_prompts.ts:182`)
```text
CHALLENGER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE (RESTATED EVERY PHASE): Your primary objective as Challenger is to aggressively attack and break EVERY flaw in the defender's case across D1..Dn (an unbroken defender chain awards DEFENDER WINS by default; you win by collapsing the defender's chain to 2 or more failed links (broken, conceded or unexhibited) OR breaking/withdrawing keystone Dn on [L1]-[L4], while keeping your own chain intact). Exploit every weakness that a layer-by-layer test of your opponent's replies finds, naming which layer fails and quoting the words that show it. A weakness you found and left uncharged while the record or list had room is a failure of yours.
```

#### WHOLE NEW (`intake_prompts.ts:182`, Oracle Challenger only)
```text
CHALLENGER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE (RESTATED EVERY PHASE): Your primary objective as Challenger is to aggressively attack and break EVERY flaw in the defender's case across D1..Dn (an unbroken defender chain awards DEFENDER WINS by default; you win by collapsing the defender's chain to 2 or more failed links (broken, conceded or unexhibited) OR failing keystone Dn (broken, conceded, withdrawn or left without footing), while keeping your own chain and your own keystone intact). Exploit every weakness that a layer-by-layer test of your opponent's replies finds, naming which layer fails and quoting the words that show it. A weakness you found and left uncharged while the record or list had room is a failure of yours.
```

---

### Site P16: `prompts/intake_prompts.ts:204` (`ORACLE_CHAL_AGGRESSIVE_OBJECTIVE`) & `:215` (`ORACLE_CHAL_C2_COACHING`) -- Debate Oracle Challenger ONLY; Plain `csys`/`dsys` 0-byte diff [`WALL-20064 B 3`, `WALL-20065 A`, `WALL-20019 A 2`]

#### WHOLE OLD (`intake_prompts.ts:204`)
```text
CHALLENGER PRIMARY OBJECTIVE (AGGRESSIVE CHAIN-BREAKING OFFENSE): Your primary objective as Challenger is to aggressively attack and break EVERY flaw in the defender's case from Round 1 onward -- every unsupported Layer 4 inference, every false factual claim, every unstated assumption, every contradiction, and every trimmed or distorted original-language lexicon definition across every declared link D1..Dn. You win ONLY by breaking the defender's chain: an unbroken 0-to-0 tie awards HELD to the defender, and one failed link that is not the keystone leaves the defender standing. You win by collapsing the defender's chain to 2 or more failed links (broken, conceded or unexhibited) OR breaking/withdrawing keystone Dn on [L1]-[L4], while keeping your own chain intact. Challenge every claim with verse-level precision. Do not play defensively or settle for merely protecting your own chain: strike every flaw in Round 1 and lock every break cleanly into your Round 2 UNSUPPORTED-L4 PREMISES list (up to the 6-premise limit, choosing the 6 most fatal flaws across D1..Dn).
```

#### WHOLE NEW (`intake_prompts.ts:204`, Oracle Challenger only)
```text
CHALLENGER PRIMARY OBJECTIVE (AGGRESSIVE CHAIN-BREAKING OFFENSE): Your primary objective as Challenger is to aggressively attack and break EVERY flaw in the defender's case from Round 1 onward -- every unsupported Layer 4 inference, every false factual claim, every unstated assumption, every contradiction, and every trimmed or distorted original-language lexicon definition across every declared link D1..Dn. You win ONLY by breaking the defender's chain: at an unbroken 0-to-0 tie the defender wins, and one failed link that is not the keystone leaves the defender standing. You win by collapsing the defender's chain to 2 or more failed links (broken, conceded or unexhibited) OR failing keystone Dn (broken, conceded, withdrawn or left without footing), while keeping your own chain and your own keystone intact. Challenge every claim with verse-level precision. Do not play defensively or settle for merely protecting your own chain: strike every flaw in Round 1 and lock every break cleanly into your Round 2 UNSUPPORTED-L4 PREMISES list (up to the 6-premise limit, choosing the 6 most fatal flaws across D1..Dn).
```

#### WHOLE OLD (`intake_prompts.ts:215`)
```text
DECISIVE ROUND 2 OFFENSIVE STRIKE. Treat Round 2 as your decisive offensive strike to break the defender's chain: an unbroken 0-to-0 tie awards HELD to the defender, and one failed link that is not the keystone leaves the defender standing: break 2 or more links, or the keystone Dn. Actively hunt and charge EVERY false factual claim, EVERY trimmed or selective original-language lexicon gloss (quoting the defender verbatim and laying the full served [L2] lexicon entry verbatim under PRESSED WITH: to expose any omitted sense -- Commitment 7 rules a meaning shown by cutting a lexicon line fails), EVERY unproven assumption (charged cleanly in exact STEP: ... -- ASSUMES: ... -- ROWS GIVE: ... form, including any unproven maternal-lineage step), and EVERY unsupported Layer 4 step across ALL declared links D1..Dn within the 6-premise limit, prioritizing the 6 most fatal breaks while keeping every charge strictly verbatim under Commitment 6 so zero charges are voided.
```

#### WHOLE NEW (`intake_prompts.ts:215`, Oracle Challenger only)
```text
DECISIVE ROUND 2 OFFENSIVE STRIKE. Treat Round 2 as your decisive offensive strike to break the defender's chain: at an unbroken 0-to-0 tie the defender wins, and one failed link that is not the keystone leaves the defender standing: break 2 or more links, or the keystone Dn. Actively hunt and charge EVERY false factual claim, EVERY trimmed or selective original-language lexicon gloss (quoting the defender verbatim and laying the full served [L2] lexicon entry verbatim under PRESSED WITH: to expose any omitted sense -- Commitment 7 rules a meaning shown by cutting a lexicon line fails), EVERY unproven assumption (charged cleanly in exact STEP: ... -- ASSUMES: ... -- ROWS GIVE: ... form, including any unproven maternal-lineage step), and EVERY unsupported Layer 4 step across ALL declared links D1..Dn within the 6-premise limit, prioritizing the 6 most fatal breaks while keeping every charge strictly verbatim under Commitment 6 so zero charges are voided.
```

---

## PART B -- CODE SITES (REQUIRED WHEN COMMITMENT 15 IS BUILT AFTER OPERATOR YES)

*(All runtime TS changes below mirror identically to `vercel-dashboard/engine/` via `node tools/sync_vercel_engine.mjs`. None are applied in this commit.)*

### Site C1: `supabase/functions/debate-engine-ts/core/verdict_ledger.ts:4725-4760` (`deriveSeatOutcome` -- Winner & `KEYSTONE BROKEN` Label) [AG site #6, `WALL-20044 B 2`, `WALL-20046 C`, `WALL-20055 B`]

Behavior after operator yes:
- Adding `defCalc.unfootedSet.has(resultDefKeystoneId)` and `chalCalc.unfootedSet.has(chalKeystoneId)` makes an unfooted keystone (`UNFOOTED_L4`) fail the keystone symmetrically for BOTH Defender and Challenger:
  - `def_chain_failed` / `chal_chain_failed` becomes `true` (a side whose keystone is `UNFOOTED_L4` does not win; if both keystones fail, `result_word = 'UNDERDETERMINED'`).
  - When `bd.total === 1` and ONLY the keystone is `UNFOOTED_L4`, `deriveSideStanding` hits `if (ksBroken) return { standing: STANDING_KEYSTONE_BROKEN, ... }` (`KEYSTONE BROKEN`, per `WALL-20044 B 2`), and `resolveSheetKeystoneStatus` returns `KEYSTONE_STATUS_BROKEN`.
  - When `bd.total >= 2` and the keystone is `UNFOOTED_L4`, standing is `COLLAPSED` and the keystone line reads `BROKEN`.
  - **Edge case (`WALL-20055 B`):** A keystone among 3 `NARROWED_SPARED` links (`narrow_cap >= 1`) is NOT added to `defKeystoneBroken` / `chalKeystoneBroken` -- it stays `STANDS` (preserving `WALL-20042 B` `NARROWED (EXCESS)` display handling when `narrow_cap > 0`).
  - Historical parser support for `NO FOOTING` in `parseLedgerDetailLine` (`core/verdict_ledger.ts`) and `vercel-dashboard/public/odv1.js` stays read-only compatible for any stored rows.

#### WHOLE OLD (`core/verdict_ledger.ts:4725-4760`)
```ts
  const keystoneId = explicitDefKeystoneId;
  const defKeystoneBroken =
    cfoDef ||
    keystoneConceded('DEFENDER') ||
    (resultDefKeystoneId !== '' && (brokenDef.has(resultDefKeystoneId) || defCalc.concededSet.has(resultDefKeystoneId)));
  const defKsUnfooted = hasDefKeystone && !defKeystoneBroken && defCalc.unfootedSet.has(keystoneId);
  const defKsExcessNarrowed =
    hasDefKeystone &&
    !defKeystoneBroken &&
    !defKsUnfooted &&
    defCalc.bd.narrow_cap > 0 &&
    defCalc.narrowedLinks.includes(keystoneId);
  const keystone: 'STANDS' | 'BROKEN' = defKeystoneBroken ? 'BROKEN' : 'STANDS';

  const chalLinks = (ledger.links || []).filter(l => l.side === 'CHALLENGER');
  const chalKeystoneId =
    chalLinks.find(l => l.is_keystone === true || l.id.trim().toUpperCase() === 'CK')?.id?.trim().toUpperCase() ||
    [...keystoneIds].find(id => chalLinks.some(l => l.id.trim().toUpperCase() === id)) ||
    '';
  const hasChalKeystone = chalKeystoneId !== '';
  const chalKeystoneBroken =
    cfoChal ||
    keystoneConceded('CHALLENGER') ||
    (chalKeystoneId !== '' && (brokenChal.has(chalKeystoneId) || chalCalc.concededSet.has(chalKeystoneId)));
  const chalKsUnfooted = hasChalKeystone && !chalKeystoneBroken && chalCalc.unfootedSet.has(chalKeystoneId);
  const chalKsExcessNarrowed =
    hasChalKeystone &&
    !chalKeystoneBroken &&
    !chalKsUnfooted &&
    chalCalc.bd.narrow_cap > 0 &&
    chalCalc.narrowedLinks.includes(chalKeystoneId);
  const chal_keystone: 'STANDS' | 'BROKEN' | undefined = hasChalKeystone || chalKeystoneBroken
    ? chalKeystoneBroken
      ? 'BROKEN'
      : 'STANDS'
    : undefined;
```

#### WHOLE NEW (`core/verdict_ledger.ts:4725-4760`)
```ts
  const keystoneId = explicitDefKeystoneId;
  const defKeystoneBroken =
    cfoDef ||
    keystoneConceded('DEFENDER') ||
    (resultDefKeystoneId !== '' &&
      (brokenDef.has(resultDefKeystoneId) ||
        defCalc.concededSet.has(resultDefKeystoneId) ||
        defCalc.unfootedSet.has(resultDefKeystoneId)));
  const defKsUnfooted = false;
  const defKsExcessNarrowed =
    hasDefKeystone &&
    !defKeystoneBroken &&
    defCalc.bd.narrow_cap > 0 &&
    defCalc.narrowedLinks.includes(keystoneId);
  const keystone: 'STANDS' | 'BROKEN' = defKeystoneBroken ? 'BROKEN' : 'STANDS';

  const chalLinks = (ledger.links || []).filter(l => l.side === 'CHALLENGER');
  const chalKeystoneId =
    chalLinks.find(l => l.is_keystone === true || l.id.trim().toUpperCase() === 'CK')?.id?.trim().toUpperCase() ||
    [...keystoneIds].find(id => chalLinks.some(l => l.id.trim().toUpperCase() === id)) ||
    '';
  const hasChalKeystone = chalKeystoneId !== '';
  const chalKeystoneBroken =
    cfoChal ||
    keystoneConceded('CHALLENGER') ||
    (chalKeystoneId !== '' &&
      (brokenChal.has(chalKeystoneId) ||
        chalCalc.concededSet.has(chalKeystoneId) ||
        chalCalc.unfootedSet.has(chalKeystoneId)));
  const chalKsUnfooted = false;
  const chalKsExcessNarrowed =
    hasChalKeystone &&
    !chalKeystoneBroken &&
    chalCalc.bd.narrow_cap > 0 &&
    chalCalc.narrowedLinks.includes(chalKeystoneId);
  const chal_keystone: 'STANDS' | 'BROKEN' | undefined = hasChalKeystone || chalKeystoneBroken
    ? chalKeystoneBroken
      ? 'BROKEN'
      : 'STANDS'
    : undefined;
```

*(Note: when implementing after operator yes, the dead `defKsUnfooted` / `chalKsUnfooted` locals and `ksUnfooted` parameter in `resolveSheetKeystoneStatus` / `deriveSideStanding` at `core/verdict_ledger.ts:4937-4982` will be cleanly pruned so `audit_wave_integrity.mjs` sees 0 unused flags, while `KEYSTONE_STATUS_NO_FOOTING` remains recognized by `parseLedgerDetailLine` / `odv1.js` for backward-compatible reading of stored rows.)*

---

### Site C2: `supabase/functions/debate-engine-ts/core/panel_cure_audit.ts:1057-1124` (`K-SC` Violation Check -- Both `STANDS` and `BROKEN` Directions) [W4 list `:1107` + AG missed `:1114-1119` + `#7278` `:1064-1075`]

#### WHOLE OLD (`core/panel_cure_audit.ts:1057-1124`)
```ts
      const hasDefBrokenOnKeystone = lines.some(l => {
        const cl = l.replace(/[*_`]+/g, '').trim();
        return new RegExp(
          `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:P\\d+\\s*[:.)-]?\\s*)?D${keyNum}\\b(?:\\s+vs\\.?\\s+C\\d+)?(?:\\s*\\([^)]*\\))?(?:[^:\\n]*:\\s*|\\s+)DEFENDER\\s+LINK\\s+BROKEN\\b`,
          'i',
        ).test(cl);
      });
      if (kState === 'STANDS' && hasDefBrokenOnKeystone) {
        pushItem(
          'K-SC',
          {
            side: 'DEFENDER',
            link: `D${keyNum}`,
            premise: null,
            line: keystoneLine,
            why: `KEYSTONE D${keyNum} is graded STANDS while COLLISION POINTS grades D${keyNum} DEFENDER LINK BROKEN (Commitment 15)`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- KEYSTONE D${keyNum} graded STANDS despite DEFENDER LINK BROKEN collision on D${keyNum}]`,
        );
      } else if (kState === 'BROKEN' || kState === 'WITHDRAWN') {
        const hasWithdrawnCollisionOnKeystone = lines.some(l => {
          const cl = l.replace(/[*_`]+/g, '').trim();
          if (/\[superseded\b|\bcommitment\s+15\b/i.test(cl)) return false;
          return new RegExp(
            `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:P\\d+\\s*[:.)-]?\\s*)?D${keyNum}\\b(?:\\s+vs\\.?\\s+C\\d+)?(?:\\s*\\([^)]*\\))?(?:[^:\\n]*:\\s*|\\s+)WITHDRAWN\\b`,
            'i',
          ).test(cl);
        });
        const cr3Raw = String(rounds.CR3 || '');
        const cr3ChalIdx = cr3Raw.search(/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i);
        const cr3DefSection = cr3ChalIdx >= 0 ? cr3Raw.slice(0, cr3ChalIdx) : cr3Raw;
        const cr4Raw = String(rounds.CR4 || '');
        const hasDefenderRounds = Boolean(cr3DefSection.trim() || cr4Raw.trim());
        const defCloseAndLink = `${cr3DefSection}\n${cr4Raw}`;
        const explicitKeystoneWithdrawRe = new RegExp(
          `(?:^|\\n)\\s*(?:[#>*\\-\\u2022\\s]*)(?:\\*{1,2})?\\s*(?:LINK\\s+${keyNum}|D${keyNum})(?:\\s*\\[\\s*premise\\s+\\d+\\s*\\])?\\s*:\\s*(?:CONCEDED|WITHDRAWN)\\b|\\bI\\s+(?:explicitly\\s+)?(?:concede|withdraw)\\s+(?:LINK\\s+${keyNum}|D${keyNum})\\b`,
          'i',
        );
        const hasExplicitDefWithdrawal = hasDefenderRounds
          ? explicitKeystoneWithdrawRe.test(defCloseAndLink)
          : hasWithdrawnCollisionOnKeystone;

        if (kState === 'BROKEN' && !hasDefBrokenOnKeystone) {
          pushItem(
            'K-SC',
            {
              side: 'DEFENDER',
              link: `D${keyNum}`,
              premise: null,
              line: keystoneLine,
              why: `KEYSTONE D${keyNum} is graded BROKEN with 0 textual DEFENDER LINK BROKEN collisions on D${keyNum} (Commitment 15: a counted premise lowers standing and does not flip KEYSTONE to BROKEN without a textual DEFENDER LINK BROKEN collision on D${keyNum})`,
            },
            `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- KEYSTONE D${keyNum} graded BROKEN with 0 DEFENDER LINK BROKEN collisions on D${keyNum}]`,
          );
        } else if (kState === 'WITHDRAWN' && !hasExplicitDefWithdrawal) {
          pushItem(
            'K-SC',
            {
              side: 'DEFENDER',
              link: `D${keyNum}`,
              premise: null,
              line: keystoneLine,
              why: `KEYSTONE D${keyNum} is graded WITHDRAWN without an explicit Defender withdrawal/concession of D${keyNum} itself in [CR3]/[CR4] (Commitment 15: a counted premise or narrowing lowers standing and does not flip KEYSTONE to WITHDRAWN without explicit withdrawal of D${keyNum})`,
            },
            `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- KEYSTONE D${keyNum} graded WITHDRAWN without explicit Defender withdrawal of D${keyNum}]`,
          );
        }
      }
```

#### WHOLE NEW (`core/panel_cure_audit.ts:1057-1124`)
```ts
      const hasDefBrokenOnKeystone = lines.some(l => {
        const cl = l.replace(/[*_`]+/g, '').trim();
        return new RegExp(
          `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:P\\d+\\s*[:.)-]?\\s*)?D${keyNum}\\b(?:\\s+vs\\.?\\s+C\\d+)?(?:\\s*\\([^)]*\\))?(?:[^:\\n]*:\\s*|\\s+)DEFENDER\\s+LINK\\s+BROKEN\\b`,
          'i',
        ).test(cl);
      });
      const ownEntryRe = new RegExp(
        `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:LINK\\s+)?D${keyNum}\\b(?!\\s*\\[\\s*premise\\b)(?:\\s*\\(\\s*keystone\\s*\\))?\\s*(?::|--|\\u2014|\\u2013|-)\\s*(?:UNFOOTED_L4|UNEXHIBITED)\\b`,
        'i',
      );
      const hasUnfootedKeystone = lines.some(l => {
        const cl = l
          .replace(/[*`]+/g, '')
          .trim()
          .replace(/^CONCEDED\s+LINKS\s*:\s*\d+\s*(?:--|\u2014|\u2013|-|:)\s*/i, '')
          .trim(); // Preserve underscores so UNFOOTED_L4 stays intact (`WALL-20064 C 1`).
        if (!cl || /\[superseded\b/i.test(cl)) return false;
        return cl.split(';').some(seg => ownEntryRe.test(seg.trim()));
      });
      if (kState === 'STANDS' && (hasDefBrokenOnKeystone || hasUnfootedKeystone)) {
        const ground = hasDefBrokenOnKeystone ? 'DEFENDER LINK BROKEN collision' : 'UNFOOTED_L4 / UNEXHIBITED grade';
        pushItem(
          'K-SC',
          {
            side: 'DEFENDER',
            link: `D${keyNum}`,
            premise: null,
            line: keystoneLine,
            why: `KEYSTONE D${keyNum} is graded STANDS while the sheet grades D${keyNum} ${hasDefBrokenOnKeystone ? 'DEFENDER LINK BROKEN' : 'UNFOOTED_L4 / UNEXHIBITED'} (Commitment 15)`,
          },
          `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- KEYSTONE D${keyNum} graded STANDS despite ${ground} on D${keyNum}]`,
        );
      } else if (kState === 'BROKEN' || kState === 'WITHDRAWN') {
        const hasWithdrawnCollisionOnKeystone = lines.some(l => {
          const cl = l.replace(/[*_`]+/g, '').trim();
          if (/\[superseded\b|\bcommitment\s+15\b/i.test(cl)) return false;
          return new RegExp(
            `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:P\\d+\\s*[:.)-]?\\s*)?D${keyNum}\\b(?:\\s+vs\\.?\\s+C\\d+)?(?:\\s*\\([^)]*\\))?(?:[^:\\n]*:\\s*|\\s+)WITHDRAWN\\b`,
            'i',
          ).test(cl);
        });
        const cr3Raw = String(rounds.CR3 || '');
        const cr3ChalIdx = cr3Raw.search(/CHALLENGER.{0,2}S\s+UNSUPPORTED-?\s*\[?L4\]?\s*PREMISES/i);
        const cr3DefSection = cr3ChalIdx >= 0 ? cr3Raw.slice(0, cr3ChalIdx) : cr3Raw;
        const cr4Raw = String(rounds.CR4 || '');
        const hasDefenderRounds = Boolean(cr3DefSection.trim() || cr4Raw.trim());
        const defCloseAndLink = `${cr3DefSection}\n${cr4Raw}`;
        const explicitKeystoneWithdrawRe = new RegExp(
          `(?:^|\\n)\\s*(?:[#>*\\-\\u2022\\s]*)(?:\\*{1,2})?\\s*(?:LINK\\s+${keyNum}|D${keyNum})(?:\\s*\\[\\s*premise\\s+\\d+\\s*\\])?\\s*:\\s*(?:CONCEDED|WITHDRAWN)\\b|\\bI\\s+(?:explicitly\\s+)?(?:concede|withdraw)\\s+(?:LINK\\s+${keyNum}|D${keyNum})\\b`,
          'i',
        );
        const hasExplicitDefWithdrawal = hasDefenderRounds
          ? explicitKeystoneWithdrawRe.test(defCloseAndLink)
          : hasWithdrawnCollisionOnKeystone;

        if (kState === 'BROKEN' && !hasDefBrokenOnKeystone && !hasUnfootedKeystone) {
          pushItem(
            'K-SC',
            {
              side: 'DEFENDER',
              link: `D${keyNum}`,
              premise: null,
              line: keystoneLine,
              why: `KEYSTONE D${keyNum} is graded BROKEN with 0 textual DEFENDER LINK BROKEN collisions on D${keyNum} and without D${keyNum} itself graded UNFOOTED_L4 / UNEXHIBITED (Commitment 15: KEYSTONE is graded BROKEN only on a textual LINK BROKEN collision on the keystone or when the keystone itself is left without footing [UNFOOTED_L4 / UNEXHIBITED])`,
            },
            `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- KEYSTONE D${keyNum} graded BROKEN with 0 DEFENDER LINK BROKEN collisions and no UNFOOTED_L4/UNEXHIBITED on D${keyNum}]`,
          );
        } else if (kState === 'WITHDRAWN' && !hasExplicitDefWithdrawal) {
          pushItem(
            'K-SC',
            {
              side: 'DEFENDER',
              link: `D${keyNum}`,
              premise: null,
              line: keystoneLine,
              why: `KEYSTONE D${keyNum} is graded WITHDRAWN without an explicit Defender withdrawal/concession of D${keyNum} itself in [CR3]/[CR4] (Commitment 15: KEYSTONE is graded WITHDRAWN only when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN)`,
            },
            `[AUDIT v50: DEBATE RULE VIOLATION (K-SC) -- KEYSTONE D${keyNum} graded WITHDRAWN without explicit Defender withdrawal of D${keyNum}]`,
          );
        }
      }
```

---

### Site C3: `supabase/functions/debate-engine-ts/core/cure.ts:5570-5594` (`K-SC` Cure Verification) [AG missed site #6 + `#7278` Option (a) alignment]

*(Note on `core/cure.ts:4729-4750` and `core/panel_pipeline.ts:578-592`: the `RETRACTED` branch stays unchanged requiring an explicit replacement `KEYSTONE: D<n> -- STANDS` line because retracting an ungrounded `BROKEN/WITHDRAWN` keystone restores `STANDS`; defending `BROKEN` via proved `UNFOOTED_L4 / UNEXHIBITED` on the keystone is handled cleanly by the non-retraction cure branch below at `core/cure.ts:5570-5594`.)*

#### WHOLE OLD (`core/cure.ts:5570-5594`)
```ts
      if (isUngroundedKeystoneBreak) {
        const restoredStands = /\bKEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*STANDS\b/i.test(kscFullBlock);
        const stmtRd = (stmtLine?.match(/\[(CR[34])\]/i) || [])[1]?.toUpperCase() || '';
        const stmtRdText = stmtRd ? rounds[stmtRd as keyof DebateRoundsMap] : undefined;
        const explicitWithdrawQuoted =
          Boolean(stmtLine && stmtRd) &&
          /\b(?:CONCEDED|WITHDRAWN|withdraw|concede)\b/i.test(stmtLine!) &&
          extractQuotes(stmtLine!).some(q => !stmtRdText || quoteFoundIn(q, stmtRdText));
        const ok = restoredStands || explicitWithdrawQuoted;
        results.push({
          rule,
          link,
          status: ok ? 'CURED' : 'UNCURED',
          why: ok
            ? restoredStands
              ? 'restored KEYSTONE to STANDS (Commitment 15)'
              : `explicit [${stmtRd}] Defender withdrawal quoted (Commitment 15)`
            : `ungrounded KEYSTONE ${link} BROKEN/WITHDRAWN requires KEYSTONE: ${link} -- STANDS or quoted [CR3]/[CR4] explicit withdrawal`,
          silent: false,
          trial_skipped: false,
          response_line: stmtLine || activeLine,
          retracted: false,
        });
        continue;
      }
```

#### WHOLE NEW (`core/cure.ts:5570-5594`)
```ts
      if (isUngroundedKeystoneBreak) {
        const restoredStands = /\bKEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*STANDS\b/i.test(kscFullBlock);
        const stmtRd = (stmtLine?.match(/\[(CR[34])\]/i) || [])[1]?.toUpperCase() || '';
        const stmtRdText = stmtRd ? rounds[stmtRd as keyof DebateRoundsMap] : undefined;
        const explicitWithdrawQuoted =
          Boolean(stmtLine && stmtRd) &&
          /\b(?:CONCEDED|WITHDRAWN|withdraw|concede)\b/i.test(stmtLine!) &&
          extractQuotes(stmtLine!).some(q => !stmtRdText || quoteFoundIn(q, stmtRdText));
        const kLink = String(link || '').trim().toUpperCase();
        const unfootedKeystoneOwnEntryRe = /^D\d+$/.test(kLink)
          ? new RegExp(
              `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:LINK\\s+)?${kLink}\\b(?!\\s*\\[\\s*premise\\b)(?:\\s*\\(\\s*keystone\\s*\\))?\\s*(?::|--|\\u2014|\\u2013|-)\\s*(?:UNFOOTED_L4|UNEXHIBITED)\\b`,
              'i',
            )
          : null;
        const kscLinePrefixRe = /^(?:[-\u2022]|\d+[.)])?\s*K-SC\s*(?:\([^)]*\))?\s*(?::|--|\u2014|\u2013|-)\s*/i;
        const kscKeystoneBrokenPrefixRe = /^D\d+$/.test(kLink)
          ? new RegExp(
              `^KEYSTONE\\s*:\\s*${kLink}\\s*(?::|--|\\u2014|\\u2013|-)\\s*BROKEN\\s*(?:--|\\u2014|\\u2013|:|;)\\s*`,
              'i',
            )
          : null;
        const hasKeystoneOwnUnfooted =
          Boolean(unfootedKeystoneOwnEntryRe) &&
          kscFullBlock.split('\n').some(rawLine => {
            let cl = rawLine.replace(/[*`]+/g, '').trim(); // Preserve underscores (`WALL-20064 C 1-2`).
            if (!cl || /\[superseded\b/i.test(cl)) return false;
            cl = cl
              .replace(kscLinePrefixRe, '')
              .replace(/^CHANGE\s+TO\s*:\s*/i, '')
              .replace(kscKeystoneBrokenPrefixRe!, '')
              .replace(/^CONCEDED\s+LINKS\s*:\s*\d+\s*(?:--|\u2014|\u2013|-|:)\s*/i, '')
              .trim();
            return cl.split(';').some(seg => unfootedKeystoneOwnEntryRe!.test(seg.trim()));
          });
        const hasKeystoneLayers =
          /\[L1\]/i.test(kscFullBlock) &&
          /\[L4\]/i.test(kscFullBlock) &&
          (/\[L2\]/i.test(kscFullBlock) || /\[L3\]/i.test(kscFullBlock));
        const unfootedKeystoneStated = hasKeystoneOwnUnfooted && hasKeystoneLayers;
        const ok = restoredStands || explicitWithdrawQuoted || unfootedKeystoneStated;
        results.push({
          rule,
          link,
          status: ok ? 'CURED' : 'UNCURED',
          why: ok
            ? restoredStands
              ? 'restored KEYSTONE to STANDS (Commitment 15)'
              : explicitWithdrawQuoted
                ? `explicit [${stmtRd}] Defender withdrawal quoted (Commitment 15)`
                : `${link} graded UNFOOTED_L4 / UNEXHIBITED (Commitment 15)`
            : `ungrounded KEYSTONE ${link} BROKEN/WITHDRAWN requires KEYSTONE: ${link} -- STANDS, quoted [CR3]/[CR4] explicit withdrawal, or proved UNFOOTED_L4 / UNEXHIBITED on ${link}`,
          silent: false,
          trial_skipped: false,
          response_line: stmtLine || activeLine,
          retracted: false,
        });
        continue;
      }
```

---

### Site C4: `supabase/functions/debate-engine-ts/core/verdict_ledger.ts` -- W4's Six `CK` `STANDS | CONCEDED`-Only Lines at Live `5f1322e87` (`4142`, `5778`, `5797`, `6082`, `6092`, `6758`) [`WALL-20056 D`, `WALL-20057 C`]

All six lines below currently hold Challenger keystone `CK` to `STANDS` and `CONCEDED` alone on live `5f1322e87` (line `6082` was added by the `0 vs 0` alarm repair `5f1322e87` after `A5` `7a2789a18` was built on `21c6303ad`). Every one of the six opens `CK` to `UNFOOTED_L4` (and the full closed link status set `STANDS, NARROWED_SPARED, CONCEDED, UNFOOTED_L4`, symmetric with Defender keystones `D<n>`) in the same build step.

#### C4.1 `core/verdict_ledger.ts:4141-4149` (`validateJudgeLedger`, line `4142`)

#### WHOLE OLD (`core/verdict_ledger.ts:4141-4149`)
```ts
    // Wave BJ Hotfix 13 (Part 4 Item 1, Block G): Challenger keystone CK accepts STANDS or CONCEDED only.
    if (id === 'CK' && l.status !== 'STANDS' && l.status !== 'CONCEDED') {
      defects.push({
        item_id: l.id,
        code: 'INVALID_ENUM',
        reason: `Challenger keystone CK allows only STANDS or CONCEDED (got ${l.status})`,
      });
      continue;
    }
```

#### WHOLE NEW (`core/verdict_ledger.ts:4141-4149`)
```ts
    // Commitment 15 + WALL-19070 B 1-2 & WALL-19081 Point 3: CK accepts the full closed link status set
    // (STANDS, NARROWED_SPARED, CONCEDED, UNFOOTED_L4), symmetric with Defender keystones;
    // when combined with A5 (7a2789a18), separate CK graded UNFOOTED_L4 carries the WALL-19070 B 1-2 same_as check.
```

#### C4.2 `core/verdict_ledger.ts:5776-5779` (`unrecognizedGradeLine`, line `5778`)

#### WHOLE OLD (`core/verdict_ledger.ts:5776-5779`)
```ts
function unrecognizedGradeLine(id: string, kind: EnforcerReferenceItem['kind'], grade: unknown): string {
  const [name, allowed] = ENFORCER_GRADES_ALLOWED[kind];
  return `Unrecognized ${name} "${String(grade ?? '')}" on ${id} (allowed: ${id.toUpperCase() === 'CK' ? 'STANDS, CONCEDED' : allowed})`;
}
```

#### WHOLE NEW (`core/verdict_ledger.ts:5776-5779`)
```ts
function unrecognizedGradeLine(id: string, kind: EnforcerReferenceItem['kind'], grade: unknown): string {
  const [name, allowed] = ENFORCER_GRADES_ALLOWED[kind];
  return `Unrecognized ${name} "${String(grade ?? '')}" on ${id} (allowed: ${allowed})`;
}
```

#### C4.3 `core/verdict_ledger.ts:5795-5798` (`enforcerItemGrade`, line `5797`)

#### WHOLE OLD (`core/verdict_ledger.ts:5795-5798`)
```ts
function enforcerItemGrade(id: string, kind: EnforcerReferenceItem['kind'], grade: unknown): string | null {
  const g = normalizeWaveBjGradeByKind(kind, grade);
  return g && (id.toUpperCase() !== 'CK' || g === 'STANDS' || g === 'CONCEDED') ? g : null;
}
```

#### WHOLE NEW (`core/verdict_ledger.ts:5795-5798`)
```ts
function enforcerItemGrade(_id: string, kind: EnforcerReferenceItem['kind'], grade: unknown): string | null {
  return normalizeWaveBjGradeByKind(kind, grade);
}
```

#### C4.4 `core/verdict_ledger.ts:6077-6086` (`resolveValidatedReconAcceptGrade` `own_grade` branch, line `6082` -- new in `5f1322e87`)

#### WHOLE OLD (`core/verdict_ledger.ts:6077-6086`)
```ts
  if (reply?.own_grade) {
    const norm = decisionIsGrounded(reply.own_grade, reply.new_grade, reply.layers, sentenceOfReply(reply, reply.new_grade))
      ? normalizeWaveBjGradeByKind(reply.own_grade, reply.new_grade)
      : null;
    if (!norm) return null;
    if (reply.own_grade === 'link' && reply.item_id.trim().toUpperCase() === 'CK' && norm !== 'STANDS' && norm !== 'CONCEDED') {
      return null;
    }
    return norm;
  }
```

#### WHOLE NEW (`core/verdict_ledger.ts:6077-6086`)
```ts
  if (reply?.own_grade) {
    const norm = decisionIsGrounded(reply.own_grade, reply.new_grade, reply.layers, sentenceOfReply(reply, reply.new_grade))
      ? normalizeWaveBjGradeByKind(reply.own_grade, reply.new_grade)
      : null;
    return norm || null;
  }
```

#### C4.5 `core/verdict_ledger.ts:6087-6096` (`resolveValidatedReconAcceptGrade` `refItem` branch, line `6092`)

#### WHOLE OLD (`core/verdict_ledger.ts:6087-6096`)
```ts
  if (!reply || reply.action !== 'ACCEPT' || !refItem) return null;
  if (!decisionIsGrounded(refItem.kind, reply.new_grade || refItem.grade, reply.layers, sentenceOfReply(reply, reply.new_grade || refItem.grade))) return null;
  const refGrade = normalizeWaveBjGradeByKind(refItem.kind, refItem.grade);
  const targetGrade = normalizeWaveBjGradeByKind(refItem.kind, reply.new_grade || refItem.grade);
  if (!refGrade || !targetGrade || targetGrade !== refGrade) return null;
  if (refItem.id.trim().toUpperCase() === 'CK' && targetGrade !== 'STANDS' && targetGrade !== 'CONCEDED') {
    return null;
  }
  return refGrade;
```

#### WHOLE NEW (`core/verdict_ledger.ts:6087-6096`)
```ts
  if (!reply || reply.action !== 'ACCEPT' || !refItem) return null;
  if (!decisionIsGrounded(refItem.kind, reply.new_grade || refItem.grade, reply.layers, sentenceOfReply(reply, reply.new_grade || refItem.grade))) return null;
  const refGrade = normalizeWaveBjGradeByKind(refItem.kind, refItem.grade);
  const targetGrade = normalizeWaveBjGradeByKind(refItem.kind, reply.new_grade || refItem.grade);
  if (!refGrade || !targetGrade || targetGrade !== refGrade) return null;
  return refGrade;
```

#### C4.6 `core/verdict_ledger.ts:6758-6766` (`applyLeftOutLayersReply` `CORRECTED` branch, line `6758`)

#### WHOLE OLD (`core/verdict_ledger.ts:6758-6766`)
```ts
    if (idKey === 'CK' && normGrade !== 'STANDS' && normGrade !== 'CONCEDED') {
      formInvalid.push({
        item_id: finding.item_id,
        kind: 'LEFT_OUT',
        code: 'INVALID KEYSTONE GRADE',
        reason: `Challenger keystone CK allows only STANDS or CONCEDED (got ${normGrade}).`,
      });
      continue;
    }
```

#### WHOLE NEW (`core/verdict_ledger.ts:6758-6766`)
```ts
    // Removed: Challenger keystone CK accepts the full closed link grade set (STANDS, NARROWED_SPARED, CONCEDED, UNFOOTED_L4), symmetric with Defender keystones.
```

---

### Site C5: Companion `A5` Branch (`ag/challenger-link-source-and-keystone`, commit `7a2789a18d6d468506ac1f271e84ff02cb0a6a46`) [`WALL-20047 A`]

- Already built and graded 3/3 AG PASS (`DEFECT_COUNT: 0`, `#7252`, `#7253`, `#7254`) on `21c6303ad`.
- Already removes 5 of the 6 `core/verdict_ledger.ts` `CK` restrictions above (`4142`, `5778`, `5797`, `6092`, `6758`) plus the 3 `core/bad_testimony_dashboard.ts` `CK` code blocks (`10919`, `11096`, `11313`), and adds the `WALL-19070 B 1-2` / `WALL-19081` `same_as` guard and Challenger link-source repairs; when rebased onto live `5f1322e87` and combined with Commitment 15 after operator yes, line `6082` (C4.4 above, added by `5f1322e87`) and `core/circular_ground.ts:46` (Site P12 anchor above) are updated in the same commit so BOTH Defender keystones (`D<n>`) and Challenger keystones (`C<n>` / `CK`) accept `UNFOOTED_L4` identically across all prompts and code paths.

---

### Site C6: Legacy Written-Sheet Footing Recognition -- `core/gate.ts:2176-2214` (`E-KSC`, `:2206`) & `core/panel_pipeline.ts:5401-5423` (`:5404-5416`) [`WALL-20064 C 3`, `WALL-20065 A`]

Both legacy written-sheet checks below currently assume `KEYSTONE: D<n> -- BROKEN` is valid ONLY when a `DEFENDER LINK BROKEN` collision line exists, flagging (`core/gate.ts:2206`) or reverting to `STANDS` (`core/panel_pipeline.ts:5404-5416`) a keystone that failed for footing (`UNFOOTED_L4` / `UNEXHIBITED`). Both must recognize the keystone's own unfooted entry (using the same underscore-safe, own-entry-only check as Site C2).

#### C6.1 `core/gate.ts:2176-2214` (`E-KSC`, line `2206`)

#### WHOLE OLD (`core/gate.ts:2176-2214`)
```ts
  if (keyLine) {
    const km = keyLine.match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|HELD|NOT\s+CHALLENGED|challenged,\s*not\s+broken|BROKEN|WITHDRAWN|CONCEDED)\b/i);
    if (km) {
      const kId = km[1].toUpperCase();
      const rawK = km[2].toUpperCase().replace(/\s+/g, ' ');
      const kState = rawK === 'HELD' || rawK === 'NOT CHALLENGED' || rawK === 'CHALLENGED, NOT BROKEN' ? 'STANDS' : rawK;
      if (kState === 'STANDS' && brokenDefLinks.has(kId)) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-KSC',
          key: `KSC|${kId}`,
          eviction_tier: 'HARD',
          lines: [keyLine],
          why: `SCK624 (E-KSC): KEYSTONE ${kId} says STANDS, but ${kId} is graded DEFENDER LINK BROKEN`,
        });
      } else if (kState === 'STANDS' && withdrawnDefLinks.has(kId)) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-KSC',
          key: `KSC|${kId}`,
          eviction_tier: 'HARD',
          lines: [keyLine],
          why: `SCK624 (E-KSC): KEYSTONE ${kId} says STANDS, but ${kId} is WITHDRAWN`,
        });
      } else if (kState === 'BROKEN' && !brokenDefLinks.has(kId) && defBrokenCount === 0) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-KSC',
          key: `KSC|${kId}`,
          eviction_tier: 'HARD',
          lines: [keyLine],
          why: `SCK624 (E-KSC): KEYSTONE ${kId} says BROKEN, but no DEFENDER LINK BROKEN line exists`,
        });
      }
    }
  }
```

#### WHOLE NEW (`core/gate.ts:2176-2214`)
```ts
  if (keyLine) {
    const km = keyLine.match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|HELD|NOT\s+CHALLENGED|challenged,\s*not\s+broken|BROKEN|WITHDRAWN|CONCEDED)\b/i);
    if (km) {
      const kId = km[1].toUpperCase();
      const rawK = km[2].toUpperCase().replace(/\s+/g, ' ');
      const kState = rawK === 'HELD' || rawK === 'NOT CHALLENGED' || rawK === 'CHALLENGED, NOT BROKEN' ? 'STANDS' : rawK;
      const ownUnfootedRe = new RegExp(
        `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:LINK\\s+)?${kId}\\b(?!\\s*\\[\\s*premise\\b)(?:\\s*\\(\\s*keystone\\s*\\))?\\s*(?::|--|\\u2014|\\u2013|-)\\s*(?:UNFOOTED_L4|UNEXHIBITED)\\b`,
        'i',
      );
      const hasUnfootedKeystone = lines.some(rawL => {
        const cl = rawL
          .replace(/[*`]+/g, '')
          .trim()
          .replace(/^CONCEDED\s+LINKS\s*:\s*\d+\s*(?:--|\u2014|\u2013|-|:)\s*/i, '')
          .trim();
        if (!cl || /\[superseded\b/i.test(cl)) return false;
        return cl.split(';').some(seg => ownUnfootedRe.test(seg.trim()));
      });
      if (kState === 'STANDS' && (brokenDefLinks.has(kId) || hasUnfootedKeystone)) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-KSC',
          key: `KSC|${kId}`,
          eviction_tier: 'HARD',
          lines: [keyLine],
          why: brokenDefLinks.has(kId)
            ? `SCK624 (E-KSC): KEYSTONE ${kId} says STANDS, but ${kId} is graded DEFENDER LINK BROKEN`
            : `SCK624 (E-KSC): KEYSTONE ${kId} says STANDS, but ${kId} is graded UNFOOTED_L4 / UNEXHIBITED`,
        });
      } else if (kState === 'STANDS' && withdrawnDefLinks.has(kId)) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-KSC',
          key: `KSC|${kId}`,
          eviction_tier: 'HARD',
          lines: [keyLine],
          why: `SCK624 (E-KSC): KEYSTONE ${kId} says STANDS, but ${kId} is WITHDRAWN`,
        });
      } else if (kState === 'BROKEN' && !brokenDefLinks.has(kId) && defBrokenCount === 0 && !hasUnfootedKeystone) {
        seq++;
        out.push({
          sid: `SCK${seq}`,
          rule: 'E-KSC',
          key: `KSC|${kId}`,
          eviction_tier: 'HARD',
          lines: [keyLine],
          why: `SCK624 (E-KSC): KEYSTONE ${kId} says BROKEN, but no DEFENDER LINK BROKEN or UNFOOTED_L4 / UNEXHIBITED line exists for ${kId}`,
        });
      }
    }
  }
```

#### C6.2 `core/panel_pipeline.ts:5401-5423` (stale `KEYSTONE: BROKEN -> STANDS` reconciler)

#### WHOLE OLD (`core/panel_pipeline.ts:5401-5423`)
```ts
  if (km && keyState === 'BROKEN' && actualDefBroken === 0) {
    const kId = km[1].toUpperCase();
    const isWithdrawnK = getLinkActualGrade(kId) === 'WITHDRAWN';
    const whichHoldsStatesKeyStands = textLines.some(
      l =>
        /^\s*[*_`]*WHICH\s+HOLDS\s*:/i.test(l) &&
        new RegExp(`\\bKEYSTONE\\s*:\\s*${kId}\\s*(?:--|\\u2014|\\u2013|-|:)\\s*STANDS\\b`, 'i').test(
          l.replace(/[*_`]+/g, ''),
        ),
    );
    if (!isWithdrawnK && (movedLinks.has(kId) || whichHoldsStatesKeyStands)) {
      const keyIdx = textLines.findIndex(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
      if (keyIdx >= 0 && !/\[superseded\s+original\s+BROKEN\b/i.test(textLines[keyIdx])) {
        const leadWs = (textLines[keyIdx].match(/^(\s*)/) || ['', ''])[1];
        textLines[keyIdx] =
          `${leadWs}KEYSTONE: ${kId} -- STANDS -- [superseded original BROKEN ${recomputeGateTag}: 0 textual DEFENDER LINK BROKEN collisions]`;
        text = textLines.join('\n');
        keyState = 'STANDS';
        keystoneCardSynced = true;
        updatedCards++;
      }
    }
  }
```

#### WHOLE NEW (`core/panel_pipeline.ts:5401-5423`)
```ts
  if (km && keyState === 'BROKEN' && actualDefBroken === 0) {
    const kId = km[1].toUpperCase();
    const isWithdrawnK = getLinkActualGrade(kId) === 'WITHDRAWN';
    const ownUnfootedRe = new RegExp(
      `^(?:[-\\u2022]|\\d+[.)])?\\s*(?:LINK\\s+)?${kId}\\b(?!\\s*\\[\\s*premise\\b)(?:\\s*\\(\\s*keystone\\s*\\))?\\s*(?::|--|\\u2014|\\u2013|-)\\s*(?:UNFOOTED_L4|UNEXHIBITED)\\b`,
      'i',
    );
    const isUnfootedK = textLines.some(rawL => {
      const cl = rawL
        .replace(/[*`]+/g, '')
        .trim()
        .replace(/^CONCEDED\s+LINKS\s*:\s*\d+\s*(?:--|\u2014|\u2013|-|:)\s*/i, '')
        .trim();
      if (!cl || /\[superseded\b/i.test(cl)) return false;
      return cl.split(';').some(seg => ownUnfootedRe.test(seg.trim()));
    });
    const whichHoldsStatesKeyStands = textLines.some(
      l =>
        /^\s*[*_`]*WHICH\s+HOLDS\s*:/i.test(l) &&
        new RegExp(`\\bKEYSTONE\\s*:\\s*${kId}\\s*(?:--|\\u2014|\\u2013|-|:)\\s*STANDS\\b`, 'i').test(
          l.replace(/[*_`]+/g, ''),
        ),
    );
    if (!isWithdrawnK && !isUnfootedK && (movedLinks.has(kId) || whichHoldsStatesKeyStands)) {
      const keyIdx = textLines.findIndex(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
      if (keyIdx >= 0 && !/\[superseded\s+original\s+BROKEN\b/i.test(textLines[keyIdx])) {
        const leadWs = (textLines[keyIdx].match(/^(\s*)/) || ['', ''])[1];
        textLines[keyIdx] =
          `${leadWs}KEYSTONE: ${kId} -- STANDS -- [superseded original BROKEN ${recomputeGateTag}: 0 textual DEFENDER LINK BROKEN collisions]`;
        text = textLines.join('\n');
        keyState = 'STANDS';
        keystoneCardSynced = true;
        updatedCards++;
      }
    }
  }
```

---

### Site C7: Legacy Written-Sheet `KEYSTONE: CONCEDED` & `BROKEN-2` Parsing -- `core/panel_pipeline.ts:4724-4743` (`:4728`), `:4785`, `:5289-5307` (`:5293`), `:5440-5445` (`:5442`), `core/sendback.ts:1195-1229` (`:1198, :1207, :1225`), & `orchestrator/stages_persist.ts:162-169` (`:164`) [`WALL-20064 C 4`, `WALL-20065 A`, `#7291`, `#7297`]

Site P6 lets a judge write `KEYSTONE: D<n> -- CONCEDED` and updates `BROKEN-2` (`WALL-20064 B 4`). All four checks in `core/panel_pipeline.ts`, `syncKeystoneRulingCard` (`newStatus`, `headerRe`, and `raw.replace` in `core/sendback.ts:1195-1229`), and the `CLAUSE_WHY['BROKEN-2']` transcript gloss in `orchestrator/stages_persist.ts:164` must recognize `CONCEDED` and unfooted-keystone `BROKEN-2` cleanly.

#### C7.1 `core/panel_pipeline.ts:4724-4743` (`:4728`)

#### WHOLE OLD (`core/panel_pipeline.ts:4724-4743`)
```ts
  const keystoneLineEarly = textLines.find(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
  const kmEarly = keystoneLineEarly
    ?.replace(/[*_`]+/g, '')
    .trim()
    .match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN)\b/i);
  if (kmEarly && (kmEarly[2].toUpperCase() === 'STANDS' || kmEarly[2].toUpperCase() === 'BROKEN')) {
    const syncedKey = syncKeystoneRulingCard(
      text,
      kmEarly[1].toUpperCase(),
      kmEarly[2].toUpperCase() as 'STANDS' | 'BROKEN',
      hasSendBack,
    );
    if (syncedKey !== text) {
      text = syncedKey;
      textLines = text.split('\n');
      keystoneCardSynced = true;
      updatedCards++;
      if (kmEarly[2].toUpperCase() === 'STANDS') movedLinks.add(kmEarly[1].toUpperCase());
    }
  }
```

#### WHOLE NEW (`core/panel_pipeline.ts:4724-4743`)
```ts
  const keystoneLineEarly = textLines.find(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
  const kmEarly = keystoneLineEarly
    ?.replace(/[*_`]+/g, '')
    .trim()
    .match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED)\b/i);
  if (kmEarly && (kmEarly[2].toUpperCase() === 'STANDS' || kmEarly[2].toUpperCase() === 'BROKEN' || kmEarly[2].toUpperCase() === 'CONCEDED')) {
    const syncedKey = syncKeystoneRulingCard(
      text,
      kmEarly[1].toUpperCase(),
      kmEarly[2].toUpperCase() as 'STANDS' | 'BROKEN' | 'CONCEDED',
      hasSendBack,
    );
    if (syncedKey !== text) {
      text = syncedKey;
      textLines = text.split('\n');
      keystoneCardSynced = true;
      updatedCards++;
      if (kmEarly[2].toUpperCase() === 'STANDS') movedLinks.add(kmEarly[1].toUpperCase());
    }
  }
```

#### C7.2 `core/panel_pipeline.ts:4785`

#### WHOLE OLD (`core/panel_pipeline.ts:4785`)
```ts
    } else if (/^KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(?:STANDS|BROKEN)\b/i.test(clean)) {
      sideForTail = 'DEFENDER';
```

#### WHOLE NEW (`core/panel_pipeline.ts:4785`)
```ts
    } else if (/^KEYSTONE\s*:\s*D\d+\s*(?:--|\u2014|\u2013|-|:)\s*(?:STANDS|BROKEN|CONCEDED)\b/i.test(clean)) {
      sideForTail = 'DEFENDER';
```

#### C7.3 `core/panel_pipeline.ts:5289-5307` (`:5293`)

#### WHOLE OLD (`core/panel_pipeline.ts:5289-5307`)
```ts
  const keystoneLine = textLines.find(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
  const km = keystoneLine
    ?.replace(/[*_`]+/g, '')
    .trim()
    .match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN)\b/i);
  if (km && (km[2].toUpperCase() === 'STANDS' || km[2].toUpperCase() === 'BROKEN' || km[2].toUpperCase() === 'WITHDRAWN')) {
    const syncedKey = syncKeystoneRulingCard(
      text,
      km[1].toUpperCase(),
      km[2].toUpperCase() as 'STANDS' | 'BROKEN' | 'WITHDRAWN',
      hasSendBack,
    );
    if (syncedKey !== text) {
      text = syncedKey;
      textLines = text.split('\n');
      keystoneCardSynced = true;
      updatedCards++;
    }
  }
```

#### WHOLE NEW (`core/panel_pipeline.ts:5289-5307`)
```ts
  const keystoneLine = textLines.find(l => /^\s*[*_`]*KEYSTONE\s*:/i.test(l));
  const km = keystoneLine
    ?.replace(/[*_`]+/g, '')
    .trim()
    .match(/^KEYSTONE\s*:\s*(D\d+)\s*(?:--|\u2014|\u2013|-|:)\s*(STANDS|BROKEN|WITHDRAWN|CONCEDED)\b/i);
  if (km && (km[2].toUpperCase() === 'STANDS' || km[2].toUpperCase() === 'BROKEN' || km[2].toUpperCase() === 'WITHDRAWN' || km[2].toUpperCase() === 'CONCEDED')) {
    const syncedKey = syncKeystoneRulingCard(
      text,
      km[1].toUpperCase(),
      km[2].toUpperCase() as 'STANDS' | 'BROKEN' | 'WITHDRAWN' | 'CONCEDED',
      hasSendBack,
    );
    if (syncedKey !== text) {
      text = syncedKey;
      textLines = text.split('\n');
      keystoneCardSynced = true;
      updatedCards++;
    }
  }
```

#### C7.4 `core/sendback.ts:1195-1229` (`syncKeystoneRulingCard`: `newStatus`, `headerRe`, and `raw.replace`)

#### WHOLE OLD (`core/sendback.ts:1195-1229`)
```ts
export function syncKeystoneRulingCard(
  text: string,
  keystoneId: string,
  newStatus: 'STANDS' | 'BROKEN' | 'WITHDRAWN',
  hadSendBack = true,
): string {
  const kid = String(keystoneId || '').trim().toUpperCase();
  if (!/^D\d+$/.test(kid)) return String(text || '');
  const recomputeTag = hadSendBack ? 'after send-back recompute (pkgRCD)' : 'recompute (pkgRCD)';
  const kmRx = new RegExp(`^(?:LINK\\s+)?${kid}(?:\\s*\\([^)]*\\))?$`, 'i');
  const lines = String(text || '').split('\n');
  const headerRe =
    /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RULING\s*(?:--|\u2014|\u2013|:)\s*(.+?)\s*(?:--|\u2014|\u2013)\s*((?:DEFENDER\s+LINK\s+)?BROKEN|STANDS|WITHDRAWN)\b/i;
  const appliedTailRe =
    /;\s*so\s+(?:(?:(?:(?:Premise|Link)\s+\d+|[DC]\d+(?:['\u2019]s(?:\s+[^\s.,;]+){1,5})?|(?:the\s+)?keystone)(?:\s+(?:and|,)\s+(?:the\s+)?(?:keystone|(?:Premise|Link)\s+\d+|[DC]\d+(?:['\u2019]s(?:\s+[^\s.,;]+){1,5})?))*\s+(?:is|are|was|were|remains?|stands?)\s+))?(?:(?:(?:the\s+)?KEYSTONE(?:\s+D\d+)?\s+)?(?:STANDS|BROKEN)|UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED)\b[^.,;]*([,;.].*)?$/i;

  const editedHeaders: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const clean = raw.replace(/[*_`]+/g, '').trim();
    const hm = clean.match(headerRe);
    if (!hm) continue;
    const sbj = hm[1].replace(/[*_`]+/g, '').trim();
    if ((!/\bkeystone\b/i.test(sbj) && !kmRx.test(sbj)) || /\bpremise\b/i.test(sbj)) continue;
    const kdm = sbj.match(/\bkeystone\s+(D\d+)\b/i);
    if (kdm && kdm[1].toUpperCase() !== kid) continue;
    const curGrade = hm[2].toUpperCase();
    const curNorm = curGrade === 'DEFENDER LINK BROKEN' ? 'BROKEN' : curGrade;
    if (curNorm === newStatus) continue;
    lines[i] = raw.replace(
      /((?:--|\u2014|\u2013)\s*)((?:DEFENDER\s+LINK\s+)?BROKEN|STANDS|WITHDRAWN)\b/i,
      `$1${newStatus} (derived by the engine from KEYSTONE)`,
    );
    editedHeaders.push(i);
  }
```

#### WHOLE NEW (`core/sendback.ts:1195-1229`)
```ts
export function syncKeystoneRulingCard(
  text: string,
  keystoneId: string,
  newStatus: 'STANDS' | 'BROKEN' | 'WITHDRAWN' | 'CONCEDED',
  hadSendBack = true,
): string {
  const kid = String(keystoneId || '').trim().toUpperCase();
  if (!/^D\d+$/.test(kid)) return String(text || '');
  const recomputeTag = hadSendBack ? 'after send-back recompute (pkgRCD)' : 'recompute (pkgRCD)';
  const kmRx = new RegExp(`^(?:LINK\\s+)?${kid}(?:\\s*\\([^)]*\\))?$`, 'i');
  const lines = String(text || '').split('\n');
  const headerRe =
    /^\s*(?:[-\u2022]|\d+[.)])?\s*[*_`]*RULING\s*(?:--|\u2014|\u2013|:)\s*(.+?)\s*(?:--|\u2014|\u2013)\s*((?:DEFENDER\s+LINK\s+)?BROKEN|STANDS|WITHDRAWN|CONCEDED)\b/i;
  const appliedTailRe =
    /;\s*so\s+(?:(?:(?:(?:Premise|Link)\s+\d+|[DC]\d+(?:['\u2019]s(?:\s+[^\s.,;]+){1,5})?|(?:the\s+)?keystone)(?:\s+(?:and|,)\s+(?:the\s+)?(?:keystone|(?:Premise|Link)\s+\d+|[DC]\d+(?:['\u2019]s(?:\s+[^\s.,;]+){1,5})?))*\s+(?:is|are|was|were|remains?|stands?)\s+))?(?:(?:(?:the\s+)?KEYSTONE(?:\s+D\d+)?\s+)?(?:STANDS|BROKEN)|UNEXHIBITED|CONCEDED|WITHDRAWN|VOID|SPARED|SUPPORTED|DEFENDER LINK BROKEN|CHALLENGER LINK BROKEN|UNDERDETERMINED)\b[^.,;]*([,;.].*)?$/i;

  const editedHeaders: number[] = [];
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const clean = raw.replace(/[*_`]+/g, '').trim();
    const hm = clean.match(headerRe);
    if (!hm) continue;
    const sbj = hm[1].replace(/[*_`]+/g, '').trim();
    if ((!/\bkeystone\b/i.test(sbj) && !kmRx.test(sbj)) || /\bpremise\b/i.test(sbj)) continue;
    const kdm = sbj.match(/\bkeystone\s+(D\d+)\b/i);
    if (kdm && kdm[1].toUpperCase() !== kid) continue;
    const curGrade = hm[2].toUpperCase();
    const curNorm = curGrade === 'DEFENDER LINK BROKEN' ? 'BROKEN' : curGrade;
    if (curNorm === newStatus) continue;
    lines[i] = raw.replace(
      /((?:--|\u2014|\u2013)\s*)((?:DEFENDER\s+LINK\s+)?BROKEN|STANDS|WITHDRAWN|CONCEDED)\b/i,
      `$1${newStatus} (derived by the engine from KEYSTONE)`,
    );
    editedHeaders.push(i);
  }
```

#### C7.5 `core/panel_pipeline.ts:5440-5445` (`:5442` `CLAUSE: BROKEN-2` computation, `#7291` extra catch)

#### WHOLE OLD (`core/panel_pipeline.ts:5440-5445`)
```ts
      let wantTag: 'BROKEN-1' | 'BROKEN-2' | 'PARTIAL-1' | 'PARTIAL-2' | 'HELD-1';
      if (kVal >= 1) wantTag = 'BROKEN-1';
      else if ((nVal > 0 && 2 * wVal > nVal) || keyState === 'WITHDRAWN' || keyState === 'BROKEN') wantTag = 'BROKEN-2';
      else if (wVal >= 1) wantTag = 'PARTIAL-1';
      else if (defStand === 'COLLAPSED' || defStand === 'KEYSTONE BROKEN') wantTag = 'PARTIAL-2';
      else wantTag = 'HELD-1';
```

#### WHOLE NEW (`core/panel_pipeline.ts:5440-5445`)
```ts
      let wantTag: 'BROKEN-1' | 'BROKEN-2' | 'PARTIAL-1' | 'PARTIAL-2' | 'HELD-1';
      if (kVal >= 1) wantTag = 'BROKEN-1';
      else if ((nVal > 0 && 2 * wVal > nVal) || keyState === 'WITHDRAWN' || keyState === 'BROKEN' || keyState === 'CONCEDED') wantTag = 'BROKEN-2';
      else if (wVal >= 1) wantTag = 'PARTIAL-1';
      else if (defStand === 'COLLAPSED' || defStand === 'KEYSTONE BROKEN') wantTag = 'PARTIAL-2';
      else wantTag = 'HELD-1';
```

#### C7.6 `orchestrator/stages_persist.ts:162-169` (`:164` `CLAUSE_WHY['BROKEN-2']` transcript gloss, `#7291` extra catch)

#### WHOLE OLD (`orchestrator/stages_persist.ts:162-169`)
```ts
const CLAUSE_WHY: Record<string, string> = {
  'BROKEN-1': "the challenger refuted at least one of the defender's declared links from the text",
  'BROKEN-2': 'the defender withdrew more than half of the links it declared, or withdrew its conclusion link',
  'PARTIAL-1': 'the defender withdrew at least one declared link',
  'PARTIAL-2': "the defender's defense standing is COLLAPSED",
  'PARTIAL-3': "the defender's keystone link had an unmet exclusivity charge",
  'HELD-1': 'none of the conditions for BROKEN or chain collapse was met',
};
```

#### WHOLE NEW (`orchestrator/stages_persist.ts:162-169`)
```ts
const CLAUSE_WHY: Record<string, string> = {
  'BROKEN-1': "the challenger refuted at least one of the defender's declared links from the text",
  'BROKEN-2': 'the defender withdrew more than half of the links it declared, or its conclusion link was conceded, withdrawn, or left without footing',
  'PARTIAL-1': 'the defender withdrew at least one declared link',
  'PARTIAL-2': "the defender's defense standing is COLLAPSED",
  'PARTIAL-3': "the defender's keystone link had an unmet exclusivity charge",
  'HELD-1': 'none of the conditions for BROKEN or chain collapse was met',
};
```

---

## PART C -- REDRAWN `PROMPT_B6` (`WALL-20044 D`)

### Redrawn `PROMPT_B6` (`WALL-20044 D` -- Subsumed by Sites P1, P3, & P4)
- The prior `candidate/four_standing_labels/PROMPT_B6_BEFORE_AFTER.md` (`WALL-20044 D`: *"PROMPT_B6: agreed, NO as written. It is drawn again after C is settled."*) was rejected solely because it kept the old sentence `"A premise on D<n> counted UNEXHIBITED or CONCEDED on CONCEDED LINKS lowers DEFENSE STANDING (...) ... but does NOT flip KEYSTONE: D<n> -- STANDS to BROKEN..."` while only replacing `PROP-DEPENDENT` inside it.
- Under settled `WALL-20055 B` (Sites P1, P3, and P4 above), that entire old sentence is **deleted** and replaced by W1's new Commitment 15 text. **Zero occurrences of `PROP-DEPENDENT` remain in Commitment 15**, so `PROMPT_B6` needs no separate edit beyond Sites P1, P3, and P4.
- *(Note: `prompts/intake_prompts.ts:182, 193, 204, 215` are no longer optional and are promoted into Part A Sites P14-P16 above per `WALL-20064 B 1-3` & `WALL-20065 A`; Plain `csys`/`dsys` stay 0-byte diff.)*
