# WALL-12883 Section C Items 5-12 Disposition (`09.1` - `09.8`)

**Scope & Workspace Rule:** Non-destructive local staging only. Zero live Supabase writes, zero live n8n edits, zero changes to `inputs/`. Every pre-compression baseline (`scratch_tmp/manual_pre_compression_baseline/09.{1..8}_v*.md`) was restored line-by-line into `candidate/manual_wall12883_draft/part_09.{1..8}.md`, and verified Rev 12-15 additions/supersessions from `inputs/manual_all_v341/part_09.{1..8}.md` and `live_snapshots/wf_main_rev15_readback.json` were merged cleanly without dropping any negative rule, limit, operator gate, revert order, or clause polarity.

---

## 1. Candidate File Inventory (`candidate/manual_wall12883_draft/`)

| Part | Baseline File (`chars`) | Live Compressed `v341` (`chars`) | Restored Draft (`chars`, `lines`) | `sha256[:16]` | Verification Checks (`em_dash` / `op_name` / `checklist_missing`) |
|---|---:|---:|---:|---|---|
| `part_09.1.md` | `09.1_v350.md` (`49,576`) | `49,697` | `54,799` (`81`) | `fdb20d2b780959ea` | `0` / `0` / `0` |
| `part_09.2.md` | `09.2_v295.md` (`45,546`) | `37,862` | `45,848` (`177`) | `f2c40ec2c061769d` | `0` / `0` / `0` |
| `part_09.3.md` | `09.3_v349.md` (`39,826`) | `25,922` | `42,002` (`188`) | `379896ef4506a3a6` | `0` / `0` / `0` |
| `part_09.4.md` | `09.4_v256.md` (`36,578`) | `21,516` | `37,225` (`194`) | `0158ade5977e7676` | `0` / `0` / `0` |
| `part_09.5.md` | `09.5_v288.md` (`40,075`) | `15,782` | `40,792` (`177`) | `9a4ec81da0dc14a2` | `0` / `0` / `0` |
| `part_09.6.md` | `09.6_v348.md` (`41,549`) | `16,058` | `41,687` (`124`) | `c2664c3eb57d6912` | `0` / `0` / `0` |
| `part_09.7.md` | `09.7_v334.md` (`40,564`) | `14,213` | `43,273` (`142`) | `85b3b1041a411cf6` | `0` / `0` / `0` |
| `part_09.8.md` | `09.8_v319.md` (`28,911`) | `10,167` | `29,640` (`88`) | `e00580d0f6110187` | `0` / `0` / `0` |

**Pointer & WF Integrity Verification (`tools/verify_manual_pointers.py` on staged 31-part manual merged with `inputs/manual_all_v341/` + `inputs/operational_doc_v148.md` + `live_snapshots/wf_main_rev15_readback.json`):**
- `ok`: `true`
- `engine_manual_parts_count`: `31` (`sections 0..18`)
- `opdoc_sections`: `0..31`
- `pointer_findings_count`: `0`
- `library_integrity`: `ok: true`, `header_sha == computed_lib_sha == "fda71cc32f9fd391"`, `header_lines == computed_lib_lines == 3953`, `map_entries == 82`, `map_sha == "be9a211e9b148c0c"`

---

## 2. Item-by-Item Disposition for WALL-12883 Section C Items 5-12

### Item 5: `09.4` (`09.4_v256.md` -> compressed `v352`, live `v374`)
- **`pkgGCP` (`K-S3` position-numbering + Limit `(2)` `"K-G3 stays counted..."`):** **RESTORED VERBATIM** from `09.4_v256.md` (including all 4 numbered limits and both `Stored check` limits).
- **`pkgOON rev 2` (library line 3610 original judge-facing wording vs `pkgOON3`):** **RESTORED VERBATIM** (`"the sentence is not found verbatim in [CRn] (\"the verbatim sentence in which the ground was granted\")"` -> `"the sentence is not found verbatim in [CRn]; quote it verbatim, or CHANGE TO: STRUCK"`). Also restored `pkgOON3`'s separate rule (`"the line names X but the round is the other side's"` -> `"write the corrected row, or CHANGE TO: STRUCK"`, matching `Shared Library` offset `854438` in `wf_main_rev15_readback.json`).
- **`pkgP72 hold rev 3` (`"The test runs before the release..."` + hold reason text + separation from rev 6):** **RESTORED VERBATIM** from `09.4_v256.md`, including `"this revision number belongs to the hold and is apart from revision 6 above"`, full `The hold reason reads "..."` sentence, `Size (measured)`, and `Limits`.
- **`pkgGK1` (`"does not cure"` + `"once"`):** **RESTORED VERBATIM** from `09.4_v256.md` (`"a gate change that raises a new LIVE K item does not cure and is counted once"`).
- **`pkgKWQ` (`"Whether the quotation stands in the round named is read by hand at each run grade."`):** **RESTORED VERBATIM** from `09.4_v256.md`.
- **All remaining `09.4_v256.md` entries (`pkgDFR`, `pkgK7C`, `pkgEAD`, `pkgRPS`, `pkgKCQ`, `pkgOAD`/`pkgOSP`, `pkgCLP`, `pkgOHK`, `pkgRTE`, `pkgPLT`, `pkgNVR`, `pkgPCS`, `pkgKWN`, `pkgKWP`, `pkgRQI`, `pkgKGL`/`pkgKNC`/`pkgKAG`, `pkgKWH`, `pkgU72`):** **RESTORED VERBATIM** (including `Why`, `Size`, `Limits`, `Shown offline`, `Unproven`).
- **Post-compression Rev 12-15 merges preserved:**
  - `sga3Append2024` inline hyphen/en-dash range expansion & case-insensitive `Premise(s) N` splitting appended to `pkgNVR` Limits.
  - `E-ASSUME GATE OFFSET (pkgGCC)` inserted after `pkgNVR`.
  - Cross-reference note added on `pkgPCS` historical `Why:` clarifying that ASK 474 (in `09.5`) subsequently unified `psGrades` to one copy, without removing `09.4`'s historical rationale.

### Item 6: `09.5` (`09.5_v288.md` -> compressed `v353`, live `v376`)
- **`pkgONR` (reversed meaning + withdrawn `K-G4` cure + pre-s189 row counts):** **RESTORED VERBATIM** from `09.5_v288.md`. Restores BOTH `"Both texts are now withdrawn: the K-G4 quoted-reason retraction cure and its reason, and the judges' rule sentence that ended \"ruling of 2026-11-06\" (see A RETRACTED MEANING BREAK STAYS UNCURED)."` (confirmed in live `wf_main_rev15_readback.json` `Shared Library` comment `ASK 352` at offset `240088`) AND `"Limits: rows stored before s189 still carry the name (45 enforcer log rows, 457 enforcer prompt_sent rows, 14 judgments); cleaning them is a data write that needs its own ask."` Removes the false live reversal (`"appears in no ... stored judgment/enforcer text"`).
- **`ASK 474` (`"The ASK 385 registry no longer accepts two psGrades texts"` & `"earlier entries that name two psGrades copies now mean the one"`):** **RESTORED VERBATIM** from `09.5_v288.md`.
- **`pkgG4M` (`"accepts FAILS only as words found in the ANSWER's round"`):** **RESTORED VERBATIM** from `09.5_v288.md` (along with exact char count `+499`, `terra`'s `34852` growth `998`, and limit text).
- **All remaining `09.5_v288.md` entries (including dropped `pkgACX option B rev 2` & `pkgACO NOT LIVE at s138`, plus `pkgEHF`, `pkgVP1B`, `pkgABR`, `pkgGKV`, `pkgKDN`, `pkgJ2`, `pkgAJN`, `pkgEPT`, `pkgPWF`/`ASK 319(b)`, `pkgBCL`, `pkgPSN`, `pkgBFX`, `pkgECB`/`pkgPWS`/`pkgNRW`):** **RESTORED VERBATIM**.
- **Post-compression Rev 12-15 merges preserved:**
  - `pkgVP1B`: `gateAnsOpen2024` normalized exact-`MEANS` first / max 6-word window tie-keeping behavior merged cleanly into `09.5_v288.md` wording.
  - `pkgGKV rev 2`: quote-boundary skipping closing quote mark immediately after an inline verse ref merged cleanly.
  - `ASSUMPTION CURE LAYER & CONTIGUOUS KJV SCAN (acx531Cure)` and `FORCED QUOTE NESTED-QUOTE PRESERVATION (quoteAt)` appended verbatim at the end of `09.5`.

### Item 7: `09.2` (`09.2_v295.md` -> compressed `v355`, live `v391`)
- **Precedence rule (`"RULES WRITTEN AFTER s82 (each from the package named; where one differs from the text above it in this section, the later rule is right; ...)"`):** **RESTORED VERBATIM** from `09.2_v295.md` at the exact heading site above `THE CLOSING ENFORCER (E-CLOSECON)`.
- **`pkgWVR` (`"Regression set: repo pkgWVR/regress/; every revision passes all of it before it is posted."`):** **RESTORED VERBATIM** from `09.2_v295.md`.
- **All remaining `09.2_v295.md` entries (`pkgEAF`, `pkgA1N`, `pkgOLK`, `pkgSRA rev 3a/4`, `E-CLOSECON` + `pkgTWC`, `ASK 590/595` `E-REVCLOSE`, `pkgCLK`, `pkgCLG/pkgCDX`, `pkgCRB/pkgCRX`, `pkgCEW`, `pkgWVL`, `pkgWVS`, `pkgJC2`, `pkgOPC`, `pkgRCL`, `pkgRCH`, `pkgCNP`, `CONTRADICTIONS A JUDGE FINDS`, `SHOWN TO THE JUDGES`):** **RESTORED VERBATIM**.
- **Post-compression Rev 12-15 merges preserved:**
  - `Close Group Batch` chain (`Close Enforcer Build -> Close Group Batch (...) -> Close Enforcer Record`) and `Judge Contradiction Call openrouter (ODV1 Direct LLM Call)` updated in the two chain headers while noting the former `Close Enforcer Call deepseek` / `Call deepseek` names, plus `(10 calls in 09.2_v295; MAX_CALLS=25 in live Rev 15 Shared Library)` noted on `pkgA1N` call-cap line.

### Item 8: `09.1` (`09.1_v350.md` -> compressed `v356`, live `v390`)
- **`pkgLAY` one-run limit (`"TRIAL for one run, counting nowhere"`) & AAR ruling (`"The TRIAL part is ruled on at the AAR of the next run: it goes LIVE, is changed, or is dropped."`):** **RESTORED VERBATIM** from `09.1_v350.md` (`STANDS-FIT` and `UND-SIDES` confirmed `trial: true` in `wf_main_rev15_readback.json` `Shared Library` offset `1026364`).
- **All remaining `09.1_v350.md` entries (close-round checks, `pkgPCQ`, `GROUND-ONLY READING`, enforcer log, `THE SECOND READING` including Retry Build/Call splitting, `CODE CHECKS SENT BACK`, `pkgECF`/`pkgECW`/`ASK 355`/`ASK 353`/`ASK 586 J6`, `SEND-BACK AND APPLY` incl. `pkgGDC`/`ASK 634`/`ASK 472`, `THE GATE`, `THE LATE GATE`, `ASK 624.5`, `THE ENFORCER`, `pkgERS` incl. `WALL-5086` and 15-min limits, `pkgES2` single copy verbatim from `09.1_v350.md`, `WHAT THE ENFORCER IS GIVEN`):** **RESTORED VERBATIM** (duplicate `pkgES2` insertion removed per `#410`).
- **Post-compression Rev 12-15 merges preserved:**
  - `Judge Enforcer Call openrouter` via `ODV1 Direct LLM Call` in `THE SECOND READING`.
  - `pkgLAY` `ADVERSE-COL`/`ADVERSE-AC`/`ADVERSE-PREM`, `isAdvRK`, `K-LYR` (`lyr2024`), `LAYF`/`ABSM` independence, `REV15-43666` Fix `15.1a` (`l1q`: `ADVERSE-AC` downgrade to `MEETS` accepts counted KJV verse quote with or without explicit `[L1]` tag outside `-- MEANS:`/`-- ANSWER:` plus `>=6` answer words) and Fix `15.1b` (`lay_gate` attaches `{line, lay, why, oa: __oa}` with `0` pre-Gate `drv_uncured` and routes once to `E-GATE` (`src: 'E-LAY'`, excluded from `pkgOPA`) for every answered uncured LIVE `E-LAY` item `!silent && !err`, tailoring `gbEmit2024` wording on `oa`; only `NO ANSWER` / unread error counts directly in `drv_uncured` at Send-Back), `eLayGateCure2024`/`eLayGateCtx2024`, and `POLICY-43390-1a` merged directly into `Code check` / `Cure`.
  - `SEND-BACK AND APPLY` & `THE GATE`: bare `|| RETRACTED:`, `__prevTo`, `CLR LBL` `RULING\b`, derived `pkgRCD` (`6.4e`, `Shared Library` 1458/1468/1477) & `pkgRFL`, panel/alternate merge `RECORD-ONLY` for gate-resolved `E-APPLY`, `E-LAY`/`E-SCK` gate emissions, mid-gate `RESULT DIFFERS`, `gateAnsGround2024`.
  - `ASK 624.5`: extended cleanly to `GATE AND LATE GATE` (`P Gate Build`, `P Late Gate Build`, `P Gate Record`, `gbEmit2024`, `sckRecBody2024`/`sckRecAppend2024`, `sckAddRead2024`/`sckEval2024`/`sckRowsAudit2024`, `SCK624.open`).
  - `THE ENFORCER` & `pkgERS`: `Enforcer Group Batch` + `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`) + `Enforcer Batch Rest Direct openai` + Gemini `body.contents` handling (while `pkgES2` stands in its single verbatim `09.1_v350.md` position).

### Item 9: `09.3` (`09.3_v349.md` -> compressed `v357`, live `v392`)
- **`pkgVP3` (`"For one run it is record-only... Enforcement needs the operator's approval after the trial."`):** **RESTORED VERBATIM** from `09.3_v349.md`.
- **`pkgACM` (`"A REVERSED answer is shown only when both quotations stand in the side's own rounds."`):** **RESTORED VERBATIM** from `09.3_v349.md`.
- **`pkgUOW` (`"rebuild all 42 stubs, each checked against its map length and compiled); a grade of one must rebuild the stubs and compare each length with its map n."`):** **RESTORED VERBATIM** from `09.3_v349.md`.
- **`pkgAMG` both missing sentences (`"a FAILS line that DeepSeek called MEETS is also CURED by a CHANGE TO MISSES. That is the rule before and after."` and `"which must cite a fuller answer"`):** **RESTORED VERBATIM** from `09.3_v349.md`.
- **`pkgGCCN`/`pkgGUB` (`"Form (a) of that paragraph (refused at the send-back, yielded at the gate) is still forgiven."`):** **RESTORED VERBATIM** from `09.3_v349.md` (with `pkgGCCN`'s remaining-rules list updated cleanly to include post-compression rules `v44 pkgPAB`, `v46 pkgIMP`, `v58 pkgLAY`, `v60 pkgSCK` and `pkgOPA` exclusion for `E-LAY`).
- **All remaining `09.3_v349.md` entries:** **RESTORED VERBATIM**.
- **Post-compression Rev 12-15 merges preserved:**
  - `pkgVP1` `E-REREAD`: `ODV1 Direct LLM Call` + `REV13 Option 1` default `reread_enabled !== true` (`rr_skip: true`, `Shared Library` line 3910) short-circuit preserved cleanly.
  - `PRESS ABSENCE CHECK (pkgPAB, rule E-PAB)` and `IMPOSED REQUIREMENT CHECK (pkgIMP, rule E-IMP)` appended verbatim at the end of `09.3`.

### Item 10: `09.6` (`09.6_v348.md` -> compressed `v358`, live `v393`)
- **`ASK 424` (`"Each reader keeps its own start, continuation, stop and output rules."`):** **RESTORED VERBATIM** from `09.6_v348.md`.
- **`pkgCQL` (`"closing sentences that quote 8 or more words"` vs compressed `">= 8-word verse quotes"`):** **RESTORED VERBATIM** from `09.6_v348.md`. Verified directly in `wf_main_rev15_readback.json` `Close Enforcer Build` (`cecQph`): `QS(x)` matches any quoted span (`"..."`, `'...'`, curly quotes, 3-120 chars), and `.filter(... !c.qs.some(q=>q.split(' ').length>=8))` rejects ANY closing sentence quoting `>= 8` words, not just verse quotes.
- **`ASK 422(a)/578` (`"where any other entry differs from this one on the child's library, this entry is right."`):** **RESTORED VERBATIM** from `09.6_v348.md`.
- **`ASK 374` (`D3 Build` verbatim quote including `"on its own line before PRESSED WITH:"` and the forbidden-word list `no, not, none, never, only, without, alone, every or no other`):** **RESTORED VERBATIM** from `09.6_v348.md`.
- **`pkgORD` (`"(I, my, me, any case)"`):** **RESTORED VERBATIM** from `09.6_v348.md`. Verified directly in `wf_main_rev15_readback.json` `Build Save Body`: `/.../i.test(s)` carries the case-insensitive `/i` flag.
- **All remaining `09.6_v348.md` entries (`pkgACT`, `pkgSPC`, `pkgVBC`, `ASK 277(a)`, `pkgORD2`, `pkgACL`/`pkgACL2`, `pkgEAL`, `pkgCLN2`, `pkgKRB`, `pkgBNS`, `ASK 423`):** **RESTORED VERBATIM**.
- **Post-compression Rev 12-15 merges preserved:** `ASK 422(a)/578` child reader list notes both the baseline `16` readers and the `2` later lazy-accept stubs (`R2 Lazy Accept Alt Check`, `R2 Lazy Accept Alt Merge`) making `18`.

### Item 11: `09.7` (`09.7_v334.md` -> compressed `v359`, live `v394`)
- **`ASK 429` (`"an alternate and the seat it replaced carry the same number, in different prompts; no prompt has one label for two seats."`):** **RESTORED VERBATIM** from `09.7_v334.md`.
- **`PAST-VERDICT CAVEAT` (7 named debates `37113 eaef1fa9, 0eba397d, f2bd9ad3, 3767070d, 812938b8, 7dd46385, f835bc24` and `"Whether any verdict moved was not measured."`):** **RESTORED VERBATIM** from `09.7_v334.md` (replacing the distorted compressed sentence).
- **`ASK 428` (`"Every later build anchors on the comment-free text."`):** **RESTORED VERBATIM** from `09.7_v334.md`, along with `ASK 444 A2` and dropped-in-compression `ASK 464` (`NO CODE NODE COMMENTS IN THE SUB-WORKFLOWS`) verbatim.
- **`ASK 426` (`"If it is put back in either list, it would enforce its own replies."`):** **RESTORED VERBATIM** from `09.7_v334.md`, reconciled cleanly with direct-provider HTTP routing (`ODV1 Direct LLM Call` / `Batch Primer`/`Rest` / `Synthesis Call direct`).
- **`ASK 458-461` (`"Accept Call openrouter feeds Accept Check, and Accept DS Return Build feeds Accept Final"` and `"the engine fails that slot at once"`):** **RECONCILED CLEANLY (HISTORICAL RETAINED + SUPERSEDED NOTE)**. Preserves `DIRECT PROVIDER ROUTES RESTORED ACROSS ALL WORKFLOWS` (`part_09.7.md`) as the governing live routing rule (verified in `wf_main_rev15_readback.json`), while retaining `ASK 458, 459, 460, 461` verbatim clearly marked `[HISTORICAL -- SUPERSEDED on live provider routing by DIRECT PROVIDER ROUTES RESTORED above]` so no historical Accept/fail-closed behavior (`Provider Removed Stop` / `Provider Removed Reply`) or verbatim quote is lost.
- **Post-compression Rev 12-15 merges preserved:** `pkgKVN` (`o.restated`, `PW_SEG`, `J2C.reason` LIB 3564, `2c > L` / `c >= 1` / `c === 0`) and `pkgPWR rev 2` (`Judge Enforcer Build` semicolon-joined `ANSWER CHECK:` clause splitting) merged cleanly into `09.7_v334.md`.

### Item 12: `09.8` (`09.8_v319.md` -> compressed `v360`, live `v377`)
- **`NOT BUILT FROM THE SAME REVIEW` (`items 7 (gloss against the lexicon: 452 of 4,233 glosses flagged, most false), 8 and 9 need a design before any build; the K-G4 limit to unanswered-witness breaks and pkgBNS from TRIAL to LIVE were not agreed and are for the operator as their own asks.`):** **RESTORED VERBATIM** from `09.8_v319.md` (was completely dropped in `v377`).
- **`pkgBKC` (`"a missing record and an error are unchanged"` and `"Whether pkgBNS goes from TRIAL to LIVE stays the operator's call."`):** **RESTORED VERBATIM** from `09.8_v319.md`.
- **`ASK 330` (`"Any check that cannot be made fails, and the line gets today's handling."` and `"each ROWS GIVE quote must stand in the words of the verse it names, read from the Cited Verses rows (a quote binds to the reference before it or just after it)"`):** **RESTORED VERBATIM** from `09.8_v319.md`. Verified directly in `wf_main_rev15_readback.json` `Shared Library` (`__af330`): matches each `ROWS GIVE` quote against the exact named book/chapter/verse in `Cited Verses`, not any served verse.
- **`pkgKWV` (`"a verse quoted with its reference whose quoted words are a run of at least three words of that verse as served this run (Cited Verses, the pkgGKV word test)"`):** **RESTORED VERBATIM** from `09.8_v319.md`. Verified directly in `wf_main_rev15_readback.json` `Shared Library` (`kwVq2024`): matches `>= 3` words in the exact `R.find(r => r.book === m[1] && +r.chapter === +m[2] && +r.verse === v)` verse.
- **`K-RUD (ASK 356)` (`"A KEEP does not settle it."`, `"A CHANGE given for a live item on the same line is still applied through that item."`, set-aside word list, and 3-word window):** **RESTORED VERBATIM** from `09.8_v319.md`.
- **`pkgGCA` (`"(a FORCED line under CHALLENGER LINK BROKEN does not count)"` + dropped `ASK 470` entry):** **RESTORED VERBATIM** from `09.8_v319.md`.
- **`ASK 325` (`"The test reads the round text, never a heading or label."`):** **RESTORED VERBATIM** from `09.8_v319.md`.
- **`pkgVNV` (`"The judge is asked to change one of the two lines."` and `"It reads only the judge's own lines."`):** **RESTORED VERBATIM** from `09.8_v319.md`.
- **`ASK 323 (4a)` (`"in place of the pair's earlier line"`):** **RESTORED VERBATIM** from `09.8_v319.md`.
- **`pkgOVS` (non-book-word case + `"for each REVERSED row whose quotes are found"`):** **RESTORED VERBATIM** from `09.8_v319.md`.
- **`pkgNRC` (`"the ground of a claim the side narrowed or gave up"` and `"No new code candidates; no guard text."`):** **RESTORED VERBATIM** from `09.8_v319.md`.
- **All remaining `09.8_v319.md` entries (`piece R`, `pkgNSG`, `pkgNRH`):** **RESTORED VERBATIM**.
- **Post-compression Rev 12-15 merges preserved:** `pkgVNV` (`ASK 361` / `pkgKVN` note), `ASK 323` (`unxLack` `LIB 429` positive/negated-lack verb clause ignore + `(a3)` `unxSegs` `LIB 423, 425` multi-premise/tail splitting), and `ASK 330` symmetric `STEP` before/after `ASSUMES` + `[L1]` `[CR3]`/`[DR3]` scoping.
