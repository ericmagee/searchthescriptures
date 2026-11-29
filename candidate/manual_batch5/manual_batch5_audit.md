# Engine Manual Compression Audit: Batch 5 (`04.0`, `05.0`, `07.0`, `14.0`, `15.0`)

Scope: Read-only local staging compression of the 5 remaining provenance-heavy uncompressed parts (`04.0`, `05.0`, `07.0`, `14.0`, `15.0`) from `inputs/manual_all_v341/` (synced to `v360`) into `candidate/manual_batch5/`, strictly following Body Law `operational_doc_v148.md` §0(1)-(8). Zero live DB, n8n, `inputs/`, or `candidate/manual_batch4/` writes.

Skipped tiny/already-tight parts (`7` parts, `13,568`c / `74`L total, left unmodified in `inputs/manual_all_v341/`): `00.0` (`1,230`c/`19`L, operator header & mandate), `00.1` (`3,185`c/`9`L, `0` provenance, SQL apply/audit mechanics), `01.0` (`961`c/`6`L, `0` provenance, 4-line overview), `02.0` (`1,788`c/`9`L, `0` provenance, launch/read mechanics), `03.0` (`3,078`c/`14`L, `0` provenance, Init/Resolve Seats & revert constraints), `16.0` (`2,776`c/`12`L, 10 compact troubleshooting rows), `18.0` (`550`c/`5`L, 3 compact write-register rules).

---

## Summary Table

| Part | Base File | Base Chars / Lines / EOF NL / MD5 | Candidate File | Cand Chars / Bytes / Lines / EOF NL / MD5 / SHA-256 | Delta |
|---|---|---:|---|---:|---:|
| `04.0` | `part_04.0.md` | `15,160`c / `41`L / `True` / `5d256be9e266ecb03c24a8937a298386` | `candidate/manual_batch5/part_04.0.md` | `10,337`c (`10,346`B) / `17`L / `True` / `f3a8d8fb5a7565a291c839f57b7a4ea7` / `61995dc275cafaaa6d36a4c5917f511d2e33df683f4709ef3fbb56b944b3dfd6` | `-4,823`c (`-31.8%`) |
| `05.0` | `part_05.0.md` | `14,317`c / `49`L / `True` / `779c8a43f712441d71996516835e39a7` | `candidate/manual_batch5/part_05.0.md` | `8,168`c (`8,173`B) / `19`L / `True` / `3723ee49adc76f0a3a91ca00ac6aeb89` / `fc849ca25bdf427def21ae6c37327f382d99dc8ce8afa058eea2caeed16592b0` | `-6,149`c (`-42.9%`) |
| `07.0` | `part_07.0.md` | `14,737`c / `76`L / `True` / `95a51c57c2db6ecff545ade7c8e08021` | `candidate/manual_batch5/part_07.0.md` | `7,010`c (`7,015`B) / `17`L / `True` / `22be5888f5e6720b95cab033c00cec17` / `6095b9dc49236ad4e92669e182a43fef2f276504d4f6487dd5b23a87d85ac82c` | `-7,727`c (`-52.4%`) |
| `14.0` | `part_14.0.md` | `8,581`c / `23`L / `True` / `cd6c7149bd6a924216444f574659cff7` | `candidate/manual_batch5/part_14.0.md` | `5,614`c (`5,620`B) / `14`L / `True` / `9de4cd5b4fdfc64682f6ec08d128d17d` / `7e68caa86af24928329cdabe20f09f713cad821e48b520e22e7b99723fcdd3b` | `-2,967`c (`-34.6%`) |
| `15.0` | `part_15.0.md` | `7,755`c / `15`L / `True` / `5d4f5ab93d20e4f6e523aa9db6b69c28` | `candidate/manual_batch5/part_15.0.md` | `5,199`c (`5,204`B) / `14`L / `True` / `81d504787d9847794f08fc953bf53204` / `d0c45031635e4de6b267d0ae632da937424061479db8817fdcde61f27c18f3d1` | `-2,556`c (`-33.0%`) |
| **Total** | **5 parts** | **`60,550`c / `204`L** | **Batch 5** | **`36,328`c (`36,358`B) / `81`L** | **`-24,222`c (`-40.0%`)** |

---

## Body Law §0 & Pointer Verification

- **Hygiene across all 5 candidate files + audit:** `0` CRLF (`\n` only), `0` raw em dashes (`\u2014`), `0` operator personal name (`\beric\b`), exact base EOF trailing-newline parity preserved (`True` on all `5/5`), and `0` §0 provenance/size/offline-test/grade-plan leaks (`Size:`, `Why:`, `Shown offline`, `Not shown by a/any run`, `Unproven`, `section 32/34/42`, `WALL-xxxx`, `s125`–`s147`).
- **`tools/verify_manual_pointers.py` (stacked 31-part manual set = `inputs/manual_all_v341/` base + Batch 4 `part_{06.0,08.0,10.0,12.0,13.0}.md` + Batch 5 `part_{04.0,05.0,07.0,14.0,15.0}.md` vs `inputs/operational_doc_v148.md` & `live_snapshots/wf_main_pkgB_readback.json`):** Verified via `scratch/verify_batch5.py` (both positive `rc=0, findings=0` and negative control `§999` injected).

---

## 1-to-1 Line Map: `04.0` (`L1–L41` -> `C1–C17`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L13` | `C1–C13` | `KEEP` | Blank line, `## 4. Seats, models, tokens, caching`, `ENGINE -> SEAT`, `CURRENT VALUES`, `TOKEN RULE`, `NO REASONING FIELD` (all 51+7+13+4 node lists & MiMo 131,072), `TEMPERATURE`, `CACHING`, `TIME RULE`, `RETRY`, `Credentials`, `CALL FAMILIES`, and override header (`L13` trimmed `s82` boilerplate). |
| `L14–L20` | `C14` | `FOLD_IN_PLACE` | `pkgCCM` (`C2/C3/C4 Build` cache markers, `C3G`/`C4G`, `C2B`/`C3B`/`C4B Build` limits, ~0/~70,000 expectations) folded into `C14`; dropped `36 stored runs`, `34 readable stored outputs`, `Not shown by any run`. |
| `L21–L25` | `C15` | `FOLD_IN_PLACE` | `pkgCGR rev 2` (all 8 nodes, `900 s` timeout, `krulNorm`, 1-word/no-log/word-count limits) folded into `C15`; dropped `Size: code +1,812`, `not fired in a run`. |
| `L26–L30` | `C16` | `FOLD_IN_PLACE` | `pkgERC rev 2` (4 Resend Build nodes, `pkgERS` swap, `ers_why` values, `pkgES2` `§9` wiring, partial-content & re-cap limits) folded into `C16`; dropped `Why: in run 36677`, `Size: code +1,144`, `Not shown by a run: run 36791`. |
| `L31–L41` | `C17` | `FOLD_IN_PLACE` | Merged `pkgPDS` (`L31–L41`, eliminating duplicate `L38`/`L40` `Limits:` blocks): Groups 1 & 2 (`Close Enforcer`/`Anticheat`/`Assume Check` and `Enforcer`/`Judge Enforcer`), `G Batch` & `X Resume`/`X Call` pattern, `pkgERS` combo, `§17` & `Judge Enforcer Call` batching/retry differences kept; dropped `Code +3,834`, `13 stored runs`, `35067`/`35296`/`WALL-5086`, `s147`/`section 18`/`section 42`. |

---

## 1-to-1 Line Map: `05.0` (`L1–L49` -> `C1–C19`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L12` | `C1–C12` | `KEEP` | Blank line, `## 5. What each seat is given`, `THE ORACLE`, `ROW CAP`, `PLAIN`, `POSITION`, `BURDEN AND LAYER-ADMISSIBILITY`, `DEFENSE DISCIPLINE`, `SEED, NOT BLOOD`, `CARRY THE VERSE'S OWN CAUSE` (`324`c), `TWO NAMESPACES` (`d_named`, `c_named`), and `posline` kept verbatim. |
| `L13–L18` | `C13–C14` | `FOLD_IN_PLACE` | Added `GUARDHOLD` group header (`C13`) and folded `pkgD22` (`ASK 256`, `"his neighbour's wife," Deuteronomy 22:24;` removal, footing texts, defender Deut 22 limit) into `C14`; dropped `Why: in run 36842`, `Size: ... md5`, `Shown in run 36916`. |
| `L19–L24` | `C15` | `FOLD_IN_PLACE` | `ASK 315` (`drift_guards rule_num 8`, Edit 1 + Luke 2:5, Edit 2 Matthew 1:18/1:24/1:25/1:19, Mark 7:7-9, Colossians 2:8, forbidden framings, reach across `Init with Guards`/`Build Synthesis`/`Build Diagnostic Prompt`/`Regrade Load`, Ruling 383, limit) folded into `C15`; dropped `Why: in run 37281`, `Size: ... md5`, `not shown by a run`. |
| `L25–L30` | `C16` | `FOLD_IN_PLACE` | `ASK 317` (Sight 519) & `ASK 318` (Sight 266) updates, `guard_served_sets` guard 8 reach, Ruling 383, and unused `kb_sights.notes` limit folded into `C16`; dropped `Why: in check call 37308`, `Size: ... md5`, `Not shown by a run`. |
| `L31–L36` | `C17` | `FOLD_IN_PLACE` | `ASK 322` (`[L2] FIDELITY` exact block, `G3543 nomizo` anchor gloss, `build()` `R.gt` reach, Ruling 383, text-only limit) folded into `C17`; dropped `Why: in run 37281`, `Size: 31,475 to 31,893`, `check call 37308 MiMo`, `Live and UNEXERCISED`. |
| `L37–L44` | `C18` | `FOLD_IN_PLACE` | Merged `ASK 335` (`(a) SEED ACCORDING TO THE FLESH (DG-8)`, `(b) MATTHEW 1:19`) and `ASK 341` (`(c) CAME TOGETHER (DG-8)` verbatim quote + placement before `QUOTE THE ROWS WHOLE`, `R.gt`, Ruling 383) into `C18`; dropped `Why: in run 37510`, `Size: 31,893 to 33,361`, `No replay is possible`. |
| `L45–L49` | `C19` | `FOLD_IN_PLACE` | `ASK 408` (verbatim `"ANSWER FROM THE DAVIDIC SEED ROWS (ASK 408)..."` rule, placement before `"ANSWER LUKE 1:35 AT THE WORD (DG-18)"`, `G4690`/`H2233`/`G1085` `original_words` clarification, Ruling 383) folded into `C19`; dropped `Why: in run 39015`, `Size: +788`, `No replay is possible`, `Not shown by a run`. |

---

## 1-to-1 Line Map: `07.0` (`L1–L76` -> `C1–C17`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L13` | `C1–C13` | `KEEP` | Blank line, `## 7. Synthesis, single judge, diagnostic`, `pkgSJO` (`SJ Off`, null fields, unchanged downstream nodes), single judge selection, `SYNTHESIS` (`§9, S-A to S-H`), `SINGLE JUDGE`, `DIAGNOSTIC`, override header (`L12` trimmed `s82` boilerplate), and `SINGLE-JUDGE RE-ASK` (`AUDIT v36 SJR`) kept intact. |
| `L14–L39` | `C14` | `FOLD_IN_PLACE` | Collapsed redundant `Text:` block + `Size (measured)` + `WALL-4910` + `section 34` (`L14–L39`) into `C14` (`pkgSJF`: `SJ Re-ask?` & `SJ Re-ask Build`, `jidx 5` under `ODV1-A2`, `"COLLISION MAP: NO COLLISION POINTS SECTION"`, `FULL` `562`c vs `MARKS` `476`c, caught vs untouched forms, all limits); dropped `418 nodes`, `2,927,142 to 2,927,326`, `35067` estimates, `Unproven`. |
| `L40–L50` | `C15` | `FOLD_IN_PLACE` | `pkgSYL` (`Build Save Body` `__SYL(d.synthesis)`, `$('Close Enforcer Record').first().json.cec.confirmed`, `pkgCLK rev 3`, pipe/newline cleaning, `| D3 (engine) |` vs `**ENGINE: D3 BROKEN**`, `S-A` to `S-H` intact, readers, all limits) folded into `C15`; dropped `Size: +895`, `s125/s126`, `Shown offline on stored runs` (`33149`–`34852`). |
| `L51–L66` | `C16` | `FOLD_IN_PLACE` | Collapsed redundant `Text:` block + `Size:` (`L51–L66`) into `C16` (`pkgSJK`: `Build Save Body`, `REVIEW THIS ROW`, `AUDIT v21 DEBATE RULE VIOLATION REPORT`, `K-W` closed-bracket/legacy/`[` & `K-S3` 40-alnum `pkgRVF` keys, limits); dropped `Size: +586`/`+790 against s133`, `Unproven`, `section 32`. |
| `L67–L76` | `C17` | `FOLD_IN_PLACE` | `pkgDCT` dead-function trim operational rule (trimmed `Build Save Body` functions, `gate/pack.cjs` rebuilds, locate cited lines by text in live workflow rather than historical line numbers or `toString()`) folded into `C17`; dropped `s126`/`s127` byte counts, `17 nodes` argon history, `needs two clean runs`. |

---

## 1-to-1 Line Map: `14.0` (`L1–L23` -> `C1–C14`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L6` | `C1–C6` | `KEEP` | Blank line, `## 14. Regrade and dry regrade`, `REGRADE`, `REGRADE LOAD`, `DRY REGRADE` (`debate_replay_judgments`, `record_replay_judgments`, `qualify_alternate`), and override header (`L6` trimmed `s82` boilerplate). |
| `L7–L18` | `C7–C13` | `FOLD_IN_PLACE` | Merged `ASK 588`, `ASK 588 R`, `ASK 595`, and `ASK 645` across `C7–C13` keeping every node (`QR Ask Build`, `QR Check`, `QR Final`, `QR Answer`/`D`/`C`, `QR Merge`, `QR Record Build`/`Record`, `QR Follow Build`/`Ask`/`Final`/`D`/`C`, `Build Save Body`), `question_trial` & `qr_follow` switches, `MEANING`/`FIT`/`AGREE` templates, `qrCheck` & `qfCheck` checks, `max_tokens: 16000`, `qrQA` null/`length`/`max_tokens` handling, exact `=== QUESTION ROUND ===` rule text, `odv1_question_round_log` (`rpc/odv1_record_question_round`, `DROPPED` replies vs `ASK 595`), limits & cost estimate; dropped `Not shown by a run` (2x). |
| `L19–L23` | `C14` | `FOLD_IN_PLACE` | `pkgQRD rev 5` (repeated `AGREE` quote containment rule, fault-free/non-returned earlier judge, wider-vs-narrower rule, fallback, `~76,000` prompt tokens) folded into `C14`; dropped `Acts whenever the question round runs. Unproven until two clean runs.`. |

---

## 1-to-1 Line Map: `15.0` (`L1–L15` -> `C1–C14`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L10` | `C1–C10` | `KEEP` | Blank line, `## 15. Verifying a change`, `operational_doc §27`, instruments (`L4` kept `dry regrade §14`, Code-node harness, `<run>_<Node>.json`, `gate/replay.cjs`, `gate/pack.cjs`, `gate/src.cjs`, `VARIANTS.txt`, `allow_lines`, `GATE PASS`; trimmed stale `/mnt/project-files/wall2024/inputs/` path prefix), `tools/gate.cjs` & `tools/exercise.cjs` (`ASK 442`, `ASK 441`), verbatim/md5/readback & literal `$()` rule, DB-first rule, whole-read rule, two failure classes, and override header (`L10` trimmed `s82` boilerplate). |
| `L11–L13` | `C11–C12` | `FOLD_IN_PLACE` | `THE SHARED LIBRARY` stub form 3 (`/*LIB*/`, `/*MAP*/`, `/*END*/`, `/*MIDX*/`, `/*LIDX*/`, `95`/`134` main & `16`/`16` child `MqQHRl7mQQ0z8QdT`, `ASK 422a`, `__MAPEXTRA422`, `tools/repack_lib.js`, `tools/unpack_lib.js` `V1`–`V5`/`V1b`, 18 three-copy nodes with `ASK 456`, Shared Library-only write rule) kept cleanly across `C11–C12`. |
| `L14` | `C13` | `FOLD_IN_PLACE` | `ASK 661` Shared Library header rule (`"library sha <16 hex>, <n> lines"`, `§9` `ASK 443` `pkgLIB2`, pre-PUT header check & `headerParameters` preservation) tightened into `C13`. |
| `L15` | `C14` | `FOLD_IN_PLACE` | Live Code node comment exception (`Shared Library` + `Early Alternate Build` `ASK 444 A2`) kept in `C14`; dropped stale `ASK 428` AST/no-saved-inputs note. |
