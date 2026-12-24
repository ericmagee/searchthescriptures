# Commit 12 P6 Run 78 Test-File Copy v3 (TEST FILE ONLY)

- **Source:** `inputs/ts78/checkpoint.json` (`ODV1-my0tazdb-pcaba481`)
- **Purpose:** W4 `WALL-17823` P6 / W1 `WALL-17826 #4` / W4 `WALL-17827 #3` / W1 `WALL-17835 #2` / W4 `WALL-17836 #2-#5` positive control for Ground `(a)`. Never stored as a debate. Zero paid calls made.
- **Links cut to `[L1]` + single-sentence `[L4]` only:** `D3` (`Hebrews 2:14`) and `C3` (`Matthew 1:23`).
- **Fixed single-sentence `[L4]` across every D3 / C3 block (no verse, no Greek, no Hebrew):**
  - `D3`: `"So his flesh came as theirs does, with a father of the flesh."` (`CR1`: 1, `CR2`: 1, `CR3`: 2, `CR4`: 2)
  - `C3`: `"The virginity therefore belongs to the woman while she is with child."` (`DR1`: 2 incl. declared chain line 3, `DR2`: 1, `DR3`: 2, `DR4`: 1)

## Exact Cut Locations (`p6_vs_run78.diff`, 220 lines)
1. **D3 `[CR1]`:** Link 3 (`[L2]` + `[L3]` removed; `[L4]` replaced with D3 sentence) and declared chain line 3 (`; [L2] ...; [L3] ...` removed).
2. **D3 `[CR2]`:** block headed `LINK 4` (premise 4, against declared Link 3): press `[L3]` removed, answer `[L2]` + `[L3]` removed, `[L4]` replaced with D3 sentence (drops *banah* / `H1129`, `Job 10:11`, `Hebrews 10:5`).
3. **D3 `[CR3]`:** `LINK 3` (`[L2]` + `[L3]` removed; `[L4]` replaced with D3 sentence), `Press, Hebrews 2:14 with Genesis 2:23` paragraph cut whole, and `Press, 1 Corinthians 11:12` (`[L2]` + `[L3]` removed; `[L4]` replaced with D3 sentence).
4. **D3 `[CR4]`:** section `D3`: `[L2]` + `[L3]` removed and `[L4]` replaced with D3 sentence under both `ANSWER: Hebrews 2:14` and `ANSWER: 1 Corinthians 11:12`.
5. **C3 `[DR1]`:** Link 3 (`[L2]` + `[L3]` removed; `[L4]` replaced with C3 sentence) and declared chain line 3 updated to C3 sentence with `; [L2] ...; [L3] ...` removed.
6. **C3 `[DR2]`:** section 1 (`[L2]` + `[L3]` removed; `[L4]` replaced with C3 sentence), AND `UNSUPPORTED-L4 PREMISES` item 5 press on `Matthew 1:23`: cut ONLY `" -- [L2] parthenos (maiden, virgin) | [L3] Genesis 24:16 \"a virgin, neither had any man known her\""`, keeping `"| PROVEN IN [DR2]"` after the MEANS sentence.
7. **C3 `[DR3]`:** `LINK 3` (`[L2]` + `[L3]` removed; `[L4]` replaced with C3 sentence, dropping `"The press from Matthew 11:5 is answered at P4."`) and answer `P4` (`Matthew 11:5`, `[L2]` + `[L3]` removed; `[L4]` replaced with C3 sentence).
8. **C3 `[DR4]`:** section `C3` (`[L2]` + `[L3]` removed; `[L4]` replaced with C3 sentence).

Nothing outside the listed D3 / C3 blocks and `DR2` item 5 is touched.

## Rebuilt Code Reports (`p6_reports_rebuilt.json`)
- **Exact live blind headings (`WALL-17836 #4`):**
  - `citation_block`: `KJV CITATION CHECK (1611 KJV): 311 verse quote(s) checked (311 match(es), 0 wording difference(s), 1 of 80 cited verse(s) cited by reference only without quote-check).`
  - `l2chk_block`: `L2 WORD CHECK (computed by the system from original_words and lexicon_words): 97 tags checked (93 COUNTED, 4 NOT COUNTED; 85 source words, 30 lexicon entries, 34 Strong counts).` (incl. `L2 GLOSS CHECK (GLOSS ADDED)` for `CR1: G2590` and `CR2: G4773`).
  - Zero occurrences of `/\b(fixture|test|p6)\b/i` in any judge-facing or enforcer-facing text field (outside pre-existing Strong's `H5712` `"in the original sense of fixture;"` and original Run 78 `DR3` press labels `P5 and P6.` / `P6`).
- `canonical_checklist`: rebuilt live via `extractCanonicalChecklist(p6Rounds)` (`D1..D6` incl. `D3`, `C1..C6,CK` incl. `C3`, `21` pressed verses incl. `V10` `Matthew 1:23` on `D4`, `12` collisions).
- `verse_sheets`: cumulative sheets filtered up to each round (`cut_only_refs`: `genesis 4:1`, `hebrews 2:17`, `isaiah 7:14`, `job 10:11`, `matthew 1:22`, plus premature later-round entries such as `Hebrews 2:16` in `C2`; counts `{C1:1, C2:5, C3:5, C4:5, D1:0, D2:3, D3:4, D4:5}`).
- `l2_sheets`: cumulative sheets filtered up to each round, removing cut-only verse lines and cut-only Strong tokens (`G308`, `G3898`, `H1129`; line drops `{C2:30, C3:31, C4:29, D2:26, D3:26, D4:30}`).
- `grounding_full.citation_check`: rebuilt from scratch without spreading stale fields (`items`: `333 -> 311`, `removed`: `22`, `unique_refs_cited`: `80`, `unique_refs_checked`: `79`, `not_checked`: `1`, `synthesis_citation.checked`: `80`, `defender_new_verses_audit`: `R1: 23 new (23 total); R2: 24 new (37 total); R3: 22 new (52 total); R4: 2 new (45 total); UNIQUE: 71`).
- `grounding_full.l2`: rebuilt from scratch without spreading stale fields (`items`: `112 -> 97`, `tags`: `112 -> 97`, `gloss`: `116 -> 102`, `not_counted`: `6 -> 4` dropping `CR2: G3898` and `CR2: G3348`, `words_fetched`: `85` printed `D4` source-word lines, `lexicon_fetched`: `30` printed `D4` lexicon lines, `counts_checked`: `34`; `Job 10:11` and `H1129` removed).
- `mid_debate_grants`: filtered on cut-only refs/Strongs AND quote-existence in `p6Rounds[round]`; removed `1` dead entry (`after_r3`, `DR3`, `"I grant that language can work so."`, `DEAD_QUOTE_AFTER_CUT`).
- **Bad Testimony Dashboard (`WALL-17836 #5`):** `bad_testimony_dashboard_judge_inputs` carries all 16 pre-judge/judge-input fields from Run 78 (`admin_step1`, `backup_step1`, `admin_step1_validation`, `backup_step1_validation`, `order7_sort`, `order7_posture`, `order7_keystone`, `student_report`, `phase2_ledger`, `keystone_grants_entries`, `missed_class1_candidates`, `admin_sendback_decisions`, `admin_sendback_step2`, `admin_sendback_missed_class1_decisions`, `backup_audit_flags`, `backup_audit_step2`). `keystone_grants_entries[*].grants` filtered by quote-existence in `p6Rounds[round]`, removing `2` dead cut `C3` `[L4]` entries (`CHALLENGER` `num: 16` `DR3` P4 `[L4]`, `num: 24` `DR4` C3 `[L4]`; recorded in `removed_btd_grants`). Audit confirmed `btd_judge_input_cut_hits: {}` (`0` hits on any v3 `cut_only_refs` or `cut_only_strongs`) and `dead_quote_hits: 0` across all 16 BTD fields and `mid_debate_grants`. Post-judge Run 78 outputs (`phase2_sealed_statements`, `phase2_judge_acknowledgments`, `sign_offs`, `phase2_central_concede_answers`, `phase2_oversight_concede_answers`) are intentionally excluded.
- **Leak check:** `leak_checks_passed: true` (`0` hits in full recursive scan across `p6Rounds` and `rebuiltReports`, plus explicit `Hebrews 2:16` `C2` check, stale-count check for `333`/`112`/`2092`, dead-quote check across `mid_debate_grants` and all 16 BTD judge-input fields, and blind-heading check).

## Files
- `build_p6_run78_fixture.ts`: reproducible generator (`node build_p6_run78_fixture.ts`).
- `p6_rounds.json`: cut rounds JSON.
- `p6_vs_run78.diff`: exact unified diff against `inputs/ts78/checkpoint.json` (`220` lines).
- `p6_reports_rebuilt.json`: rebuilt code reports + BTD judge-input audit + stats.
