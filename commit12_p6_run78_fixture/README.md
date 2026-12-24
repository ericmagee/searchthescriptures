# Commit 12 P6 Run 78 Test-File Copy (TEST FILE ONLY)

- **Source:** `inputs/ts78/checkpoint.json` (`ODV1-my0tazdb-pcaba481`)
- **Purpose:** W4 `WALL-17823` P6 / W1 `WALL-17826 #4` / W4 `WALL-17827 #3` positive control for Ground `(a)`. Never stored as a debate. Zero paid calls made.
- **Links cut to `[L1]` and `[L4]` only:** `D3` (`Hebrews 2:14`) and `C3` (`Matthew 1:23`).

## Exact 8 Cut Locations (`p6_vs_run78.diff`, 191 lines)
1. **D3 `[CR1]`:** Link 3 (`[L2]` + `[L3]`) and declared chain line 3 (`; [L2] ...; [L3] ...`).
2. **D3 `[CR2]`:** block headed `LINK 4` (premise 4, against declared Link 3): press `[L3]` and answer `[L2]` + `[L3]`.
3. **D3 `[CR3]`:** `LINK 3` (`[L2]` + `[L3]`) and `Press, 1 Corinthians 11:12` (`[L2]` + `[L3]`).
4. **D3 `[CR4]`:** section `D3`: `[L2]` + `[L3]` under both `ANSWER: Hebrews 2:14` and `ANSWER: 1 Corinthians 11:12`.
5. **C3 `[DR1]`:** Link 3 (`[L2]` + `[L3]`) and declared chain line 3 (`; [L2] ...; [L3] ...`).
6. **C3 `[DR2]`:** section 1 (`[L2]` + `[L3]`).
7. **C3 `[DR3]`:** `LINK 3` (`[L2]` + `[L3]`) and answer `P4` (`Matthew 11:5`, `[L2]` + `[L3]`).
8. **C3 `[DR4]`:** section `C3` (`[L2]` + `[L3]`).

All `[L1]` and `[L4]` lines across all 8 sections (and `CR3` press prose naming `Genesis 2:23`) are preserved verbatim per `WALL-17827 #3`. Nothing outside D3 and C3 is touched.

## Rebuilt Code Reports (`p6_reports_rebuilt.json`)
- `canonical_checklist`: rebuilt live via `extractCanonicalChecklist(p6Rounds)` (`D1..D6` incl. `D3`, `C1..C6,CK` incl. `C3`, 21 pressed verses, 12 collisions).
- `verse_sheets`: cumulative sheets filtered to refs cited in `p6Rounds` up to each round (removed `cut_only_refs`: `genesis 4:1`, `hebrews 2:17`, `isaiah 7:14`, `job 10:11`, `matthew 1:22`, plus premature later-round entries such as `Hebrews 2:16` in `C2`; counts `{C1:1, C2:5, C3:5, C4:5, D1:0, D2:3, D3:4, D4:5}`).
- `l2_sheets`: cumulative sheets filtered up to each round, removing cut-only verse lines and cut-only Strong tokens (`G308`, `G3898`; line drops `{C2:28, C3:29, C4:27, D2:24, D3:24, D4:28}`).
- `grounding_full.citation_check`: rebuilt from scratch without spreading stale fields (`items`: `333 -> 314`, `removed`: `19`, `unique_refs_cited`: `80`, `unique_refs_checked`: `79`, `not_checked`: `1`, `synthesis_citation.checked`: `80`).
- `grounding_full.l2`: rebuilt from scratch without spreading stale fields (`items`: `112 -> 98`, `tags`: `112 -> 98`, `gloss`: `116 -> 102`, `not_counted`: `6 -> 4` dropping `CR2: G3898` and `CR2: G3348`, `words_fetched`: `85`, `lexicon_fetched`: `31`, `counts_checked`: `98`; `Job 10:11` removed from `H1129` `CR2` item `verses`).
- `mid_debate_grants`: `0` entries referenced cut-only refs or Strongs.
- Leak check: `leak_checks_passed: true` (`0` hits in full recursive scan across `p6Rounds` and `rebuiltReports`, plus explicit `Hebrews 2:16` `C2` check and stale-count check for `333`, `112`, `2092`).

## Files
- `build_p6_run78_fixture.ts`: reproducible generator (`node build_p6_run78_fixture.ts`).
- `p6_rounds.json`: cut rounds JSON.
- `p6_vs_run78.diff`: exact unified diff against `inputs/ts78/checkpoint.json`.
- `p6_reports_rebuilt.json`: rebuilt code reports + audit stats.
