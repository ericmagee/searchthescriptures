# Wave 2 Panel Prompts & Assembly Parity Diff Spec (n8n Main Rev 49 vs TypeScript `v0.11.0`)

**Source Artifacts (MEASURED, strictly read-only audit):**
- Live n8n Main Rev 49 readback: `live_snapshots/wf_main_rev49_readback.json` (`Panel Build` `167,076` chars; `Shared Library` `1,543,676` chars)
- TypeScript: `supabase/functions/debate-engine-ts/prompts/panel_prompts.ts` (`112,537` B), `core/panel_artifacts.ts` (`18,517` B), `orchestrator/stages_panel.ts` (`63,751` B)

---

## 1. Exact `SYS` (`messages[0]`) vs `user` (`messages[1]`) Placement & Synthesis Exclusion

### Live n8n `Panel Build` (`PB`)
1. **`SYS` (`messages[0]` / `systemInstruction`):**
   - `__METHOD_TOP` (`1,751`c) + base judge rulebook (`PB[93474..136941]`)
   - `preCheckBlock(F)` (`PB[51490..57667]`, `6,177`c -- includes `lxxScan` / `LXX_RX` / `LXX_DENY`) injected directly BEFORE `'COUNTING RULE -- BINDING, read before grading:'`
   - `SERVED LABELS CITED` (`SLC(IG.d_served, IG.d_named, [F.cr1..cr4])` / `SLC(IG.c_served, IG.c_named, [F.gr1..dr4])`)
   - `KJVC` (`PB[91601..93474]`, `1,873`c -- KJV citation report)
   - `L2CHK` (`PB[82930..85876]`, `2,946`c -- automated L2 word check table from `Quote Report`)
   - `LEDGER` (`PB[87759..88160]` -- wraps `PWL` Pressed-Witness Ledger + `J3GH` Grants Lists `PB[88160..91286]`) injected directly BEFORE `"OUT-OF-ROUND CONCESSIONS"`
   - Optional `S.rulebook === 'draft'` patches (Section 3 below)
2. **Posture Exchange (middle turns, if `S.posture === true`):** `__PH(j.seat, gem)`
3. **`user` (final turn):**
   - `__JFL(j.seat) + 'DEBATE TRANSCRIPT\n\n' + T`
   - `__JFL(j.seat)` (`PB[164209..164469]`): per-seat `[[JUDGE FAULT LEDGER]]...[[END JUDGE FAULT LEDGER]]\n\n` prefix from `Fetch Models` (`jfl_block`).
   - **Post-debate synthesis (`Build Independent Verdict` / `POST-DEBATE ANALYSIS`) is 100% EXCLUDED from BOTH `SYS` and `user`** (`0` hits in `PB_SYS` and `0` hits in `T`; the only 2 `Build Synthesis` references at `PB[51216, 51257]` read `close_graded` flags for `C4P.noteP`).

### Current TS Delta (`prompts/panel_prompts.ts` + `orchestrator/stages_panel.ts`)
- **Placement mismatch:** TS puts only `citationCheckBlock` (`KJVC`) in `SYS`, and appends `pressedWitnessLedger`, `grantsListsBlock`, and `preCheckBlock` at the end of `user` (after `DEBATE TRANSCRIPT`). Move `preCheckBlock`, `KJVC`, `L2CHK`, and `LEDGER` (`PWL` + `J3GH`) into `SYS` at the exact n8n anchors above!
- **Extra synthesis leak:** TS `buildNeutralPanelJudgeMessages` injects `POST-DEBATE ANALYSIS (CONTEXT ONLY -- NOT EVIDENCE OF CONCESSION)` into `user` whenever `synthesisText` is present. Remove `synthesisText` from panel judge prompts to match n8n `Panel Build` 100%.
- **Missing `L2CHK`:** `0` hits in TS (`stages_panel.ts`, `panel_prompts.ts`, `panel_artifacts.ts`). Inject `cp.l2chkBlock` (stored by Wave 1 `@builder-2`) directly into `SYS` right between `KJVC` and `LEDGER`.
- **Unwired `__JFL`:** `buildNeutralPanelJudgeMessages` accepts `jflBlock`, but `stages_panel.ts:192-203` NEVER passes `jflBlock`. Wire `seatCfg.jfl_block` into `jflBlock`.

---

## 2. Exact Inline Transcript Annotations on `T` (`PB[58967..60350]`)

In n8n `Panel Build`, `T` is built from `parts` joined by `\n\n` with `=== <HEADER> ===\n<BODY>`:

| Round Block | Exact n8n `Panel Build` Expression | Status in TS `v0.11.0` |
|---|---|---|
| `TOPIC` | `S.topic` | Present (as `TOPIC: ${topic}` above `DEBATE TRANSCRIPT`) |
| `[CR1] DEFENDER R1` | `SAN(F.cr1)` | Present |
| `[DR1] CHALLENGER R1` | `F.gr1 ? SAN(F.gr1) + __CLN(F.gr1, F.gr2) : SAN(F.gr1)` | **`__CLN` MISSING (`0` hits)** (`PB[58299..58967]`, `668`c, ASK 269 `[COUNT LIST NOTE]`) |
| `[CR2] DEFENDER R2` | `SAN(F.cr2)` | Present |
| `[DR2] CHALLENGER R2` | `SAN(F.gr2)` | Present |
| `[CR3] DEFENDER R3 -- LINK ROUND (defender exhibit-or-concede)` | `F.cr3 ? SAN(F.cr3) + LRF.note(F.cr3, 'D') : SAN(F.cr3)` | **`LRF.note` NOT appended** (`PB[23369..24467]`, `1,098`c) |
| `[DR3] CHALLENGER R3 -- LINK ROUND (challenger exhibit-or-concede)` | `F.dr3 ? SAN(F.dr3) + LRF.note(F.dr3, 'C') : SAN(F.dr3)` | **`LRF.note` NOT appended** (`PB[23369..24467]`, `1,098`c) |
| `[CR4] DEFENDER R4 -- CLOSE ROUND (defender final defense; answers pressed witnesses)` | `SAN(F.cr4) + C4P.noteD(F) + C4P.noteR(F,'D') + C4P.noteP(F,'D',__CGS('D')) + C4X.note(F,'D') + __CEC('D') + __REV('D')` | **Inline `C4P.noteD/noteR/noteP`, `C4X.note`, `__REV` (`PB[44408..45457]`, `1,049`c, ruling 427) MISSING inline** |
| `[DR4] CHALLENGER R4 -- CLOSE ROUND (challenger final words; no new press)` | `SAN(F.dr4) + C4P.note(F) + C4P.noteR(F,'C') + C4P.noteP(F,'C',__CGS('C')) + C4X.note(F,'C') + __CEC('C') + __REV('C')` | **Inline `C4P.note/noteR/noteP`, `C4X.note`, `__REV` MISSING inline** |

Additional `preCheckBlock(F)` gap (`PB[51490..57667]`, `6,177`c):
- `lxxScan` / `LXX_RX` / `LXX_REFUSE` / `lxxLine` / `LXX_DENY` (`PB[51490..52918]`) scans every round for Septuagint / non-KJV citations and emits an explicit pre-check warning inside `preCheckBlock(F)`. **`0` hits in TS `core/panel_artifacts.ts` and `orchestrator/stages_panel.ts`.**

---

## 3. Exact `S.rulebook === 'draft'` Conditional `SYS` Patches (`PB[136941..142001]`, `5,060` chars)

TS currently has `0` hits for `CONTESTED EXCLUSIVITY` or `LINK ROUND LET STAND`. In n8n `Panel Build`, when `S.rulebook === 'draft'`, 11 exact single-occurrence `rep(anchor, replacement)` replacements run fail-closed (`n !== 1` throws) against `SYS`:

1. **`SUPPLIED WORDS`** after `[L4]=Inference -- flag explicitly.`:
   `SUPPLIED WORDS: A bracketed word or phrase inside the verse text is supplied by the translators. A bracket is a translators' margin when it contains a colon, '...', 'or,', 'Heb.' or 'Gr.'. An epistle subscription, a note on ancient copies, and a Psalm title are not supplied words. An [L2] answer shows the source has no word there. It breaks a link only when the link's load is the specific sense of the supplied word or phrase; the holder may answer by exhibiting that the source grammar carries that sense.`
2. **`PARTIAL-3`** before `HELD-1: none of the above.`:
   `PARTIAL-3: the defender's keystone Dn was charged CONTESTED EXCLUSIVITY and graded EXCLUSIVITY UNMET, AND the challenger's keystone is MET, NOT CHARGED, or answered NON-EXCLUSIVE.`
3. **`BAR`** after `Every other case gives UNDERDETERMINED.`:
   `BAR, applied first: a side's WINS is barred when its own keystone was charged CONTESTED EXCLUSIVITY and graded EXCLUSIVITY UNMET, or answered NON-EXCLUSIVE; a barred WINS gives UNDERDETERMINED.`
4. **Clause list:** `PARTIAL-1 | PARTIAL-2 | HELD-1>` -> `PARTIAL-1 | PARTIAL-2 | PARTIAL-3 | HELD-1>`
5. **Keystone header:** `WITHDRAWN | BROKEN | STANDS -- name` -> `WITHDRAWN | BROKEN | STANDS | STANDS (EXCLUSIVITY UNMET) -- name`
6. **Keystone rule:** `STANDS otherwise.` -> `STANDS (EXCLUSIVITY UNMET) if it stands and was charged CONTESTED EXCLUSIVITY and graded EXCLUSIVITY UNMET; STANDS otherwise.`
7. **Mandatory line count:** `Then SIX MORE mandatory lines` -> `Then SEVEN MORE mandatory lines`
8. **`CONTESTED EXCLUSIVITY` + `EXCLUSIVITY:` line** after `Standing (SELF-SUPPORTED, PROP-DEPENDENT, COLLAPSED) follows the conceded/unexhibited count c alone (ASK 517, engine_manual section 8); broken collision links govern BROKEN/RESULT, not standing.` (full verbatim 1,738-char block at `PB[139075..140813]`)
9. **Section order:** `COLLISION POINTS, the citation check,` -> `COLLISION POINTS, EXCLUSIVITY, the citation check,`
10. **Defender `LET STAND`:** before `FORFEIT: if the challenger listed no premises against the defender` -> prepends `LET STAND: ... LINK ROUND LET STAND: CHALLENGER ... Otherwise `
11. **Challenger `LET STAND`:** before `FORFEIT: if the defender listed no premises against the challenger` -> prepends `LET STAND: ... LINK ROUND LET STAND: DEFENDER ... Otherwise `

---

## 4. Exact Line-by-Line Diff of Enforcer System Prompts vs n8n `Shared Library` (`LIB`)

Decoded directly from `Shared Library` JSON `/*LIB*/` array (correcting the earlier raw-escape false negative):

| Constant | n8n `LIB` Index & Length | TS `prompts/panel_prompts.ts` Length | Exact Byte Parity |
|---|---|---|---|
| `JUDGE_ENFORCER_SYS` | `LIB[3191]` (`889` chars) | `889` chars | **100% BYTE-IDENTICAL (`EQUAL=True`)** |
| `ENFORCER_FOLLOWUP_SYS` | `LIB[3234]` (`967` chars) | `967` chars | **100% BYTE-IDENTICAL (`EQUAL=True`)** |
| `JUDGE_ENFORCER_JAGR` | `LIB[2962]` (`18,197` chars) | `18,197` chars | **100% BYTE-IDENTICAL (`EQUAL=True`)** |
| `PANEL_METHOD_TOP` | `Panel Build __METHOD_TOP` (`1,751` chars) | `1,751` chars | **100% BYTE-IDENTICAL (`EQUAL=True`)** |
| `POSTURE_PART2` | `Panel Build POSTURE.PART2` (`17,968` chars) | `17,968` chars | **100% BYTE-IDENTICAL (`EQUAL=True`)** |

**Wave 2 Action:** Do NOT rewrite `JUDGE_ENFORCER_SYS`, `ENFORCER_FOLLOWUP_SYS`, `JUDGE_ENFORCER_JAGR`, `PANEL_METHOD_TOP`, or `POSTURE_PART2` for n8n parity -- they are ALREADY 100% byte-identical to n8n Rev 49! (Only update Commitment 12 / Commitment 16(3) across those constants IF and AFTER the operator explicitly approves the Layer 2 wording draft in `#1842`.)

---

*Non-Authorization Notice (`the_wall_manual v25 section 7.1`): Offline forensic specification only; zero runtime files, n8n workflows, or DB rows modified.*
