# Engine Manual Compression Audit: Batch 4 (`06.0`, `08.0`, `10.0`, `12.0`, `13.0`)

Scope: Read-only local staging compression of `inputs/manual_all_v341/` (synced to `v360`) parts `06.0`, `08.0`, `10.0`, `12.0`, and `13.0` into `candidate/manual_batch4/`, strictly following Body Law `operational_doc_v148.md` §0(1)-(8). Zero live DB, n8n, or `inputs/` writes.

---

## Summary Table

| Part | Base File | Base Chars / Lines / EOF NL / MD5 | Candidate File | Cand Chars / Bytes / Lines / EOF NL / MD5 / SHA-256 | Delta |
|---|---|---:|---|---:|---:|
| `06.0` | `part_06.0.md` | `25,688`c / `78`L / `True` / `9f478e3e2267497767f68df37c31291e` | `candidate/manual_batch4/part_06.0.md` | `15,047`c (`15,061`B) / `34`L / `True` / `12f7dc177f201ece2094d576781982dd` / `3df88d1cf2533af1528dd333ea2f2b4f0e8793ece0a1e9ef24735149e0408b1c` | `-10,641`c (`-41.4%`) |
| `08.0` | `part_08.0.md` | `54,001`c / `137`L / `True` / `a30e2c42d30816dd759bc42815b97171` | `candidate/manual_batch4/part_08.0.md` | `34,904`c (`34,910`B) / `65`L / `True` / `629f3d38d134475e7e0b81edbfcb666d` / `fe37aa78a957546e3ce1a8f185a98b0006134f2d611e4a31e5ba520b8cc34563` | `-19,097`c (`-35.4%`) |
| `10.0` | `part_10.0.md` | `63,927`c / `173`L / `True` / `95c2d8e7363fcd595eac0af6ca816181` | `candidate/manual_batch4/part_10.0.md` | `26,763`c (`26,769`B) / `34`L / `True` / `3a3ebbed2eaf4538c67c6078b60e739b` / `858d58e4414cbff3548ed91e3a1973dd6921478033c86e88edbc76b1fbacb05b` | `-37,164`c (`-58.1%`) |
| `12.0` | `part_12.0.md` | `38,785`c / `116`L / `True` / `3477f5571e035e3cb5e50704ab163de7` | `candidate/manual_batch4/part_12.0.md` | `13,249`c (`13,295`B) / `31`L / `True` / `2cae2aa4b645cd0219e36745dfc15a67` / `49e5f4c317ee95ae8d1dcb83cf69a5f256e4ca0311f0dbb50f5a721f474a811c` | `-25,536`c (`-65.8%`) |
| `13.0` | `part_13.0.md` | `19,298`c / `73`L / `True` / `804faeba73633d37783917420a5a4c03` | `candidate/manual_batch4/part_13.0.md` | `6,951`c (`6,953`B) / `14`L / `True` / `304d9495de9170a8049c01e0b3267416` / `2df68154ecbf6a8e64cd1c1c606f26f823fe9f61e88939463d61fb95b0a39634` | `-12,347`c (`-64.0%`) |
| **Total** | **5 parts** | **`201,699`c / `577`L** | **Batch 4** | **`96,914`c (`96,988`B) / `178`L** | **`-104,785`c (`-52.0%`)** |

---

## Body Law §0 & Pointer Verification

- **Hygiene across all 5 candidate files + audit:** `0` CRLF (`\n` only), `0` raw em dashes (`\u2014`; `part_10.0.md` `C16` expresses `UNGRADED` + `U+2014` + `REVIEW` without a raw UTF-8 em dash), `0` operator personal name (`\beric\b`), exact base EOF trailing-newline parity preserved (`True` on all `5/5`), and `0` §0 provenance/size/offline-test/grade-plan leaks (`Size:`, `Why:`, `Shown offline:`, `Not shown by a run`, `section 17/18/31..42`, `s1xx`/`s2xx`).
- **`tools/verify_manual_pointers.py` (stacked 31-part manual set = `inputs/manual_all_v341/` base + Batch 4 `part_{06.0,08.0,10.0,12.0,13.0}.md` vs `inputs/operational_doc_v148.md` & `live_snapshots/wf_main_pkgB_readback.json`):**
  - Positive run: `rc=0`, `ok: true`, `engine_manual_parts_count: 31`, `engine_manual_sections: [0..18]`, `pointer_findings_count: 0`, `library_integrity.ok: true` (`header_sha: 79bfc276fca02551`, `header_lines: 3946`).
  - Negative control (`§999` injected into stacked `part_10.0.md`): `rc=1`, `ok: false`, `pointer_findings_count: 1` (`MISSING_ENGINE_SECTION`, `doc: "engine_manual:10.0"`, `line: 36`, `ref: "§999"`).

---

## 1-to-1 Line Map: `06.0` (`L1–L78` -> `C1–C34`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L6` | `C1–C6` | `KEEP` | Blank line, `## 6. Rounds`, round order, D1, C1/D2, and C2 premise list kept verbatim. |
| `L7–L8` | `C7` | `FOLD_IN_PLACE` | `ASK 333` (`C2 Build` Oracle-seat non-close R2 wording + Ruling 383) folded into `C7`; dropped `Why: runs 37372 and 37510` (§0(2)). |
| `L9–L15` | `C8–C10` | `FOLD_IN_PLACE` | `ASK 334` + `ASK 337` (`C2 Build` & `Init with Guards` `STEP/ASSUMES/ROWS GIVE` form + `ASK 337` placeholder update leaving `Build Independent Verdict`/`Panel Build`/`__af330` intact) folded across `C8–C10`; dropped `Why:`/`Size:`/`s223`/`s225`. |
| `L16–L20` | `C11–C12` | `FOLD_IN_PLACE` | `ASK 347, pkgACR rev 2` (`C2 Build`, `Init with Guards`, `pkgEAG`, success measure) folded across `C11–C12`; dropped `Why: runs 37281 to 37719`. |
| `L21–L25` | `C13–C17` | `KEEP` | `D3 LINK ROUND`, `C3 LINK ROUND`, `D4 DEFENDER CLOSE`, `C4 CHALLENGER CLOSE`, and `BARRED MOVES` kept verbatim. |
| `L26` | `C18` | `FOLD_IN_PLACE` | `pkgBMH rev 2` (14 B nodes `C1B–C4B` & `D2B–D4B`) kept with all active match/exemption rules; dropped `Size:`/`section 17`. |
| `L27` | `C19` | `FOLD_IN_PLACE` | `ASK 633` (`AUDIT v47: ROUND RE-CALL` + `D4B` `press_open`) folded into `C19`; dropped `Why:`/`not shown by a run`. |
| `L28–L29` | `C20–C21` | `KEEP` | `C3G` and `C4G` kept verbatim. |
| `L30–L32` | `C22` | `FOLD_IN_PLACE` | `pkgGAV` (`C4 Build/Extract`, `C4G/C4B Extract`) folded with all grant verbs, adverbs, exclusions, limits, and `kwLines421` (`§9`); dropped `Sizes` (`81 stored runs`). |
| `L33–L35` | `C23` | `FOLD_IN_PLACE` | `pkgSGJ` folded with `160`-char lookback, `<7`-word rule, exclusions, and limits; dropped `Sizes` (`12 stored runs`). |
| `L36–L40` | `C24–C28` | `KEEP` | `VERSE SHEET`, `EXTRACT`, `pkgRHN`, `FAILURE SALVAGE`, and `RULES WRITTEN AFTER s82` header kept cleanly. |
| `L41–L60` | `C29–C31` | `FOLD_IN_PLACE` | Merged `pkgBRF rev 4`, `pkgBRF rev 5`, and `pkgBRS` (`C4P`/`C4P.refs` across 12 named nodes) preserving exact line text, comma/dedup rules, and all active limits; dropped intermediate rev steps & `Size:`. |
| `L61–L66` | `C32–C33` | `FOLD_IN_PLACE` | `pkgOWR` + `pkgOWR rev 3` (`D4 Build` / `C4 Build` `"YOUR OWN RECORD"`, `260`/`200`/`420` rules, `is/are` exclusions) folded into `C32–C33`; dropped `Size:` & `94 stored debates`. |
| `L67–L78` | `C34` | `FOLD_IN_PLACE` | `pkgCPR` (`D4 Build`/`C4 Build`/`D4B`/`C4B`/`C4G`) folded from duplicated `Text:` + `L75–L78`, keeping exact appended text & limits; dropped `Size:`, `Proof:`, `Unproven`, `s139`, `section 34`. |

---

## 1-to-1 Line Map: `08.0` (`L1–L137` -> `C1–C65`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L4` | `C1–C4` | `KEEP` | Blank line, `## 8. The judges' rulebook`, intro, and `THE AGREEMENT` kept verbatim. |
| `L5` | `C5` | `FOLD_IN_PLACE` | `ASK 637` (`Accept Build` family/model filter + `claude_synthesis`/`deepseek_debate`) kept with `no AGREEMENT line` limit; dropped `Why: run 42528` & `not shown by a run`. |
| `L6–L9` | `C6–C9` | `KEEP` | `COMMITMENT 16`, `COMMITMENT 3`, `TRANSCRIPT`, and `THE PRESSED-WITNESS LEDGER` kept verbatim. |
| `L10–L18` | `C10–C14` | `FOLD_IN_PLACE` | `ASK 626` (`13` nodes + Shared Library, head form, `STYLE LOCK`, `LIST NOT READ`, `pwList`, limits) folded cleanly across `C10–C14`; dropped `Why:`, `Shown offline: 761 stored lists`, `Not shown by a run`. |
| `L19–L35` | `C15–C31` | `KEEP` | `CHAIN SCOPE` through `RESULT line` kept intact (`L22` trimmed redundant `Why: a side could otherwise...`). |
| `L36–L40` | `C32–C34` | `FOLD_IN_PLACE` | `ASK 586 J1` (`ks586`, `KEYSTONE STANDS`, `CHALLENGER WINS` -> `UNDERDETERMINED`) folded across `C32–C34`; dropped `L40` (`171 runs, 513 judgments`). |
| `L41–L44` | `C35–C38` | `KEEP` | `STANDINGS`, `CONCEDED LINKS`, `COLLISION POINTS`, and `DEBATE RULE VIOLATION (rule B)` kept verbatim. |
| `L45–L51` | `C39–C41` | `FOLD_IN_PLACE` | `ASK 586 J2` (`E-L2G`, `Send Back Build`/`Alt`/`R2 Alt`, faults 1–3, record-only limits) folded cleanly across `C39–C41`; dropped `Not shown by a run.`. |
| `L52–L58` | `C42–C44` | `FOLD_IN_PLACE` | `ASK 586 J3` (`E-GRT`, `[THE GRANTS LISTS]`, side resolution, faults 1–3, limits) folded cleanly across `C42–C44`; dropped `Not shown by a run.`. |
| `L59–L65` | `C45–C51` | `KEEP` | `Mandatory lines`, `CITATION CHECK`, `rulebook:'draft'`, `RULES WRITTEN AFTER s82` header, and `pkgCEC` intro (`L63–L65`) kept. |
| `L66–L78` | `C52` | `FOLD_IN_PLACE` | `pkgCMX` (`Shared Library lines 1323, 1484, 1671`, `gateAnsOpen`, limits, `WALL-4808`) folded into `C52`; dropped `Why: WALL-4818`, duplicated `Size:`, `First-run check`, `Unproven`, `section 29`. |
| `L79–L84` | `C53–C54` | `FOLD_IN_PLACE` | `L79–L83` post-contradiction clauses merged into `C53`; `L84` (`pkgQRC`) kept verbatim on `C54`. |
| `L85–L91` | `C55` | `FOLD_IN_PLACE` | `pkgJBC rev 2, ASK 262` (`Panel Build` & `Build Independent Verdict`, 3 exact edits, `pkgBCL`, Oracle premise 3 rule, `K-UNX-A`/`pkgRCT`/`pkgBFX`) folded into `C55`; dropped `Why: run 36968`, `Size:`, `Shown offline:`. |
| `L92–L98` | `C56` | `FOLD_IN_PLACE` | `pkgCLN, ASK 269` (`[COUNT LIST NOTE...]` verbatim + `"12."` prose limit) folded into `C56`; dropped `Why:`, `Size:`, `Shown offline:`, `run 37032`. |
| `L99–L105` | `C57` | `FOLD_IN_PLACE` | `RULING 460` (`STEP/ASSUMES/ROWS GIVE` + `Ruling 383` note) folded cleanly into `C57`. |
| `L106–L109` | `C58–C59` | `FOLD_IN_PLACE` | `RULING 461` (`Option A`, `C58`) kept verbatim; `RULING OWN-LANGUAGE [L2]` (`L107–L109`, exact Deut 4:2, Prov 30:6, Rev 22:19 KJV text) folded into `C59`. |
| `L110–L137` | `C60–C65` | `FOLD_IN_PLACE` | `ASK 386`, `ASK 402`, `ASK 399`, `ASK 400`, and `ASK 404` (`rd386`, `ret386`, `ert386`, `ap399`, `rcLines`, `P.ls`, `[AUDIT v61]`, `[AUDIT v62]`, Shared Library lines `1286..1499, 3142`, `derive_debate_outcome`, `judgment_result_word`, all limits) preserved across `C60–C65`; dropped `Why:` anecdotes (`38661`, `39015`, `1224`) and `Shown offline:` (`624 judgments`). |

---

## 1-to-1 Line Map: `10.0` (`L1–L173` -> `C1–C34`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L5` | `C1–C5` | `KEEP` | Blank line, `## 10. The panel`, `JUDGE ORDER`, `FAMILY RULE`, and `FLOW` kept (trimmed superseded pointer clause in `L3`). |
| `L6–L10` | `C6` | `FOLD_IN_PLACE` | `ASK 585` (`Alternate Merge` `isArtificialRecoveredEventItem` check + `Alternate Merge 1` fallback limit) folded into `C6`; dropped `Why`/`Size`/`Shown offline`. |
| `L11–L20` | `C7–C16` | `KEEP` | `PARALLEL JUDGES` through `OUTCOME` kept verbatim (`C16` expresses `UNGRADED` + `U+2014` + `REVIEW` without raw U+2014 and omits `Size: function +920.`). |
| `L21–L24` | `C17–C20` | `KEEP` | `WHAT THE PANEL WRITES`, `PANEL LATENCY`, `RULES WRITTEN AFTER s82` header, and `pkgABH` kept. |
| `L25–L32` | `C21` | `FOLD_IN_PLACE` | `pkgF3A rev 2s` (unusable R1 reply single retry + `alternate_round2.retry` + 2-unfilled-seat behavior + pool skip) folded into `C21`; dropped `Cost: 34108` & `Unproven`. |
| `L33–L84` | `C22–C23` | `REPLACE_IN_PLACE` | Consolidated superseded `pkgALT`, `pkgHYD rev 2`, `pkgMUS rev 3`, `pkgRME`, and `pkgAGK` historical seat lists (§0(4)): kept all active seat/model behaviors (`argon`, `hydrogen` `ASK 635`, `gemini`, `spark`, `qwen4max` `__ZH` in `D3/D4 Build`, R1 uncapped vs R2 cap 2, `900s` limit, `Accept Build` fail-closed error, `odv1_record_panel_alternates` active-openrouter check, `NO REASONING FIELD` risk); dropped dead `ORDER0` snapshots, `s140`/`s141` MD5s, `34852`/`35173` narratives, `Size:`, `section 36`. |
| `L85–L91` | `C24` | `FOLD_IN_PLACE` | `pkgEAS` (`pkgESS` alias, `early_all`, `Early All?`, `Early Alternate Reply`, `Shared Library line 2415`, R2 & `payload_sha` limits) folded into `C24`; dropped `Why: 35296`, `Code +295`, duplicated `L90–L91`, `section 42`. |
| `L92–L96` | `C25` | `FOLD_IN_PLACE` | `ASK 327 rev 2` (`debate_removals` `removed_rules` & `alternates_tried`, `NULL` on parse mismatch, zero readers) folded into `C25`; dropped `Why: 37372` & `Shown offline: 124 rows`. |
| `L97–L103` | `C26` | `FOLD_IN_PLACE` | `ASK 328` (`__use328` `Shared Library line 3499`, `USAGE:` format, `300`-char `WHY` unchanged, `NO REASONING FIELD` guard) folded into `C26`; dropped `Why: 37372` & `Shown offline`/`EXERCISED` logs. |
| `L104–L109` | `C27` | `FOLD_IN_PLACE` | `ASK 331` (`Option A`, `__oa331` across 9 nodes, exact count fields, `OPTION A` output, both limits) folded into `C27`; dropped `Why: 37281` & `96 counted refused cures` row IDs. |
| `L110–L118` | `C28` | `FOLD_IN_PLACE` | `ASK 437` (`odv1_judge_order`, `NOT_PANEL`, `JUDGE_TIME_REMOVED`, draw order, `ASK 629` reserve, `dash_judge_lineup`, `FAM_PANEL`, removed seats, refusal strings) folded into `C28`; dropped `Shown offline: 132 pairs`. |
| `L119–L125` | `C29` | `FOLD_IN_PLACE` | `ASK 593` (haiku removal across 17 nodes, Shared Libraries, DB, exact Init refusal message, untouched historical sort lists) folded into `C29`; dropped `Shown offline: 270 cases`. |
| `L126–L135` | `C30` | `FOLD_IN_PLACE` | `ASK 591` + `ASK 646` (`odv1_judge_order`, `Judge Order Read`, `odv1_judge_order_fault`, `odv1_judge_order_save` `WHERE true`, `LEFT OUT` line, `judge591.js`, `dash_api`, grants) folded into `C30`; dropped `Not shown by a run`. |
| `L136–L144` | `C31` | `FOLD_IN_PLACE` | `ASK 601` (4-step normalization, `pfree0`/`D.model`/`C.model` errors, `G-SAME`, `claude_synthesis`/`sonnet`, limits) folded into `C31`; dropped `Shown offline` (`90`/`240` pairs) & `42283`. |
| `L145–L153` | `C32` | `FOLD_IN_PLACE` | `ASK 608` (backup enforcer `glm`, `RS.enforcer`, `enforcer_barred`, `enforcer_seat`, fail-closed rules, `deepseek` field exception) folded into `C32`; dropped `Shown offline` & `Not shown by a run`. |
| `L154–L163` | `C33` | `FOLD_IN_PLACE` | `ASK 623` (`hydrogen` & `neon`, `ENG` 12 debaters / 132 pairings, `odv1_judge_order`, `gemini_deb` inactive, `NO EFFORT SETTING`) folded into `C33`; dropped `Shown offline` & reasoning token counts. |
| `L164–L173` | `C34` | `FOLD_IN_PLACE` | `ASK 611` (`QR Merge`, `Panel Judges Prep/Parallel`, `Close Enforcer`/`Group Batch`, `"NOT SENT: no panel request for this seat"`, `}}` brace space rule, limits) folded into `C34`; dropped `Shown offline` char counts. |

---

## 1-to-1 Line Map: `12.0` (`L1–L116` -> `C1–C31`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L8` | `C1–C8` | `KEEP` | `## 12. Citation check against the KJV` through `pkgL2S rev 2` kept intact (`C8` drops trailing `Size: code +71... Limits: see section 17.`). |
| `L9–L15` | `C9` | `FOLD_IN_PLACE` | `pkgGLB, ASK 324` (`LIB 158, 161, 201`, 26 MAP users + 21 inline nodes, `(1)`/`(2)` rules, `H` kept, `PRS_LB` untouched, limits) folded into `C9`; dropped `Why`/`Size`/`Shown offline: 280 of 280`. |
| `L16–L28` | `C10–C11` | `FOLD_IN_PLACE` | `ASK 329 rev 2` (`l2_trial`, `6902` `B1–B6`, `R2`/`R2b`/`R3`, `NUMBERING PAIR`, `AUDIT v56`, Format Markdown, `TRIAL` reach, Apocrypha `5,705` verses refused) folded across `C10–C11`; dropped `Why: 37372`/`Size`/`Shown offline`. |
| `L29–L36` | `C12–C14` | `FOLD_IN_PLACE` | `ASK 405` (`__l2t405`, `l2_t405`, `MARK-AFTER`, `PAIR TEST`, `AUDIT v63` `12/12` cap, limits) folded across `C12–C14`; dropped `Why: 39015`/`Shown offline: 237 runs`. |
| `L37–L49` | `C15–C16` | `FOLD_IN_PLACE` | Merged `ASK 336` + `ASK 342` (`__run336` across 22 copies, `Shared Library lines 158 and 162`, `D1–D5`, book-less `c:v`/verse words + condition `(e)`, limits); dropped `Why: 37510/32791` & `Replay: 67/68`. |
| `L50–L54` | `C17` | `FOLD_IN_PLACE` | `ASK 338 rev 2` (`row O`/`row L`, exclusions, `Quote Compare`/`Quote Report`, `Luke 1:95` limit) folded into `C17`; dropped `Why: 37510/33014`. |
| `L55–L87` | `C18–C21` | `FOLD_IN_PLACE` | Merged `ASK 340` (Part A `e340` + Part B `L2 Gloss Plan/Any/Read`, `lexicon_words`, `kjv_word_map`, NFD, `AUDIT v57` `40`-cap), `ASK 406`, `ASK 430` (`-d/-ed/-ied`), `ASK 436` (count order + `"and N more"`), `ASK 438`/`439` (`GLOSS_CAP=250`, `NUM_CAP=100`, `AUDIT v57` literal), and `ASK 431` (`__GLOSS` `numd`/`n0`) cleanly across `C18–C21`; dropped all `Why:`/`Shown offline:` (`237`/`240` runs). |
| `L88–L91` | `C22–C25` | `KEEP` | `ASK 343` (`idx_kjv_word_map_kjv_word` + revert DDL), single-quoted pairs, statuses, and judge marks kept cleanly. |
| `L92–L105` | `C26` | `FOLD_IN_PLACE` | Merged `REFP` (`ASK 409`, MAP `{"n":8133,"p":[[490,511]]}`, 30 `546`-char `new Function` loaders, `"pkgREFP: ..."`, `D1/C1 Build` delete, `Quote Report` excluded) + `ASK 435` (`lines 496 & 507`, comma/`", and"`/close-`;` vs `"; "`); dropped `Size: 3,798,186` & `Shown offline`. |
| `L106–L109` | `C27–C30` | `KEEP` | Backslash-escaped quotes, `MATCHES (MARGIN)`, `HYPHEN_JOIN`/`SHORTENED_CHECK`, and line-above limit kept verbatim. |
| `L110–L116` | `C31` | `FOLD_IN_PLACE` | `pkgVBN, ASK 270` (`Citation Scan` bare `"verse N"`/`"v.N"` single-chapter rule + limit) folded into `C31`; dropped `Why: 37000`, `Size: +573`, `Shown offline`. |

---

## 1-to-1 Line Map: `13.0` (`L1–L73` -> `C1–C14`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L6` | `C1–C5` | `FOLD_IN_PLACE` | `L1–L5` kept verbatim (`## 13. Debate documents`, flow, contents, `ASK 396`); dropped `L6` (`Shown offline: 45 seat-runs... Not shown by a run`). |
| `L7–L22` | `C6` | `FOLD_IN_PLACE` | `pkgRVF` (`Format Markdown`, `K-W|<ITEM #N>` & `K-S3|<SIDE ROUND>|<40 chars>`, limits) folded into `C6`; dropped duplicated `Text:`, `Size: +590`, `Why: 35067`, `Unproven`, `section 31`. |
| `L23–L36` | `C7` | `FOLD_IN_PLACE` | `pkgNBR rev 2` (`Format Markdown` & `Build Save Body` regex, `pkgSJK` `§7` pointer, limits) folded into `C7`; dropped duplicated `Text:`/`Size:`, `Unproven`, `section 32`. |
| `L37–L66` | `C8–C11` | `FOLD_IN_PLACE` | Merged `pkgRCS rev 2`, `pkgEAC`, `ASK 627` (13 call nodes + `Alternate Pass Out`), `ASK 632` (`ov:1`), `ASK 641` (`Panel Tokens` / `Salvage Tokens`, `Salvage Write Tokens?`/`Salvage Write Tokens`, `dry`/`regrade` exclusion), `debate_results.{call_costs, run_cost_usd}`, `model_prices` schema & rates (`claude-opus-5-5`, `claude-sonnet-5-5`, `deepseek-flash` peak rule), `record_debate_row_tokens`, and all active limits cleanly across `C8–C11`; dropped 3x `Size:` repetition, `run 35067`/`s139`/`s140` byte totals, `Unproven`, `section 35`. |
| `L67–L71` | `C12` | `FOLD_IN_PLACE` | `ASK 339 rev 2` (`Format Markdown` S-C note on drawn synthesis line, `[DR2]`/`[CR3]`/`engine_r2`/`engine_r3` rules, `700`-char limit) folded into `C12`; dropped `Why: 37510`. |
| `L72–L73` | `C13–C14` | `KEEP` | Outcome-before-verdict, reading guide, `S-A`–`S-H`, DG subject, and CLAUSE rendering lines kept verbatim. |
