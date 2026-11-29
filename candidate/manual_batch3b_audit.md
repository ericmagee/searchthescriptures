# Engine Manual Compression Audit: Batch 3B (`09.1`, `09.3`, `09.6`, `09.7`, `09.8`)

Scope: Read-only compression of `inputs/manual_all_v341/` parts `09.1`, `09.3`, `09.6`, `09.7`, and `09.8` (synced to `v351`) into local candidate staging files under `candidate/`, strictly following Body Law `operational_doc_v148.md` §0(1)-(8). Zero live DB or n8n writes.

---

## Summary Table

| Part | Base File | Base Chars / Lines / EOF NL / MD5 | Candidate File | Cand Chars / Lines / EOF NL / MD5 / SHA-256 | Delta |
|---|---|---:|---|---:|---:|
| `09.1` | `part_09.1.md` | `49,576`c / `77`L / `False` / `bf1da61d6714022d292db43a3c3d8422` | `candidate/manual_batch3b_09_1.md` | `45,083`c / `63`L / `False` / `c3bf59e8be352623d015cd7be9489cfd` / `43d1faf16da7a795e5e7a445808d61757a85b6362c1085e4803fa1f425384faf` | `-4,493`c (`-9.1%`) |
| `09.3` | `part_09.3.md` | `39,826`c / `186`L / `False` / `f25ce0d00261c4b76fd6d0be86bc22dd` | `candidate/manual_batch3b_09_3.md` | `23,884`c / `71`L / `False` / `b23d87b9f2d2786c3e5b159884edf036` / `829179c9379f27c19bf2d3981cabc2d7c5ac9e147b57d341bb321120ec2f185a` | `-15,942`c (`-40.0%`) |
| `09.6` | `part_09.6.md` | `41,549`c / `124`L / `False` / `b2a59dfa51dfafd6940c4a71eb3198a5` | `candidate/manual_batch3b_09_6.md` | `16,002`c / `29`L / `False` / `2ff83afa5c5f299408959e95629d2179` / `8719ac82a4ed1f1b84369b5461a758e4c514789e087f0d3c78496c274faa4fff` | `-25,547`c (`-61.5%`) |
| `09.7` | `part_09.7.md` | `40,564`c / `140`L / `False` / `aad0512ad7d348f1d3e7cb57cfda4c52` | `candidate/manual_batch3b_09_7.md` | `13,791`c / `27`L / `False` / `fff0200cea2e95120539a32b46d61c6c` / `0427db945ac367e75e96993c928005ad7f2a3641bc71e5576ee44683f75f19a3` | `-26,773`c (`-66.0%`) |
| `09.8` | `part_09.8.md` | `28,911`c / `88`L / `True` / `604a01ec5bde58c1d7cd655fb29318dd` | `candidate/manual_batch3b_09_8.md` | `9,599`c / `17`L / `True` / `0d154ff6b2dc7875003898fa6e14ccd0` / `1b62ced9673f7077cfbd9f4c0513552fe0e85eb3b1e600a6578e215505b0901b` | `-19,312`c (`-66.8%`) |
| **Total** | **5 parts** | **`200,426`c / `615`L** | **Batch 3B** | **`108,359`c / `207`L** | **`-92,067`c (`-45.9%`)** |

---

## Body Law §0 & Pointer Verification

- **Body Law checks across all 5 candidate files:** `0` CRLF (`\n` only), `0` em dashes (`\u2014`), `0` operator personal name matches (`\beric\b`), exact base EOF trailing-newline parity preserved per file (`False` on `09.1`, `09.3`, `09.6`, `09.7`; `True` on `09.8`), and `0` strict provenance/date/session/size/offline-test/grade-plan leaks (`section 17/18/36..39`, `WALL-4xxx/5xxx`, `Shown offline`, `Not shown by a run`, `Size:`, `run <5-digit>`).
- **`tools/verify_manual_pointers.py` (stacked 31-part manual set = base `inputs/manual_all_v341/` + Batch 3A `09.0, 09.2, 09.4, 09.5` + Batch 3B `09.1, 09.3, 09.6, 09.7, 09.8` vs `inputs/operational_doc_v148.md` & `live_snapshots/wf_main_pkgB_readback.json`):**
  - Positive run: `rc=0`, `ok: true`, `engine_manual_parts_count: 31`, `engine_manual_sections: [0..18]`, `pointer_findings_count: 0`, `library_integrity.ok: true` (`header_sha: 79bfc276fca02551`, `header_lines: 3946`, `map_entries: 82`).
  - Negative control (`§999` injected into stacked `part_09.3.md`): `rc=1`, `ok: false`, `pointer_findings_count: 1` (`MISSING_ENGINE_SECTION`, `doc: "engine_manual:09.3"`, `line: 72`, `ref: "§999"`).

---

## 1-to-1 Line Map: `09.1` (`L1–L77` -> `C1–C63`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L6` | `C1–C6` | `KEEP` | Blank line, `CLOSE-ROUND CHECKS`, and the four close-round checks kept verbatim. |
| `L7–L12` | `C7` | `FOLD_IN_PLACE` | `pkgPCQ` (`preCheckSide` in `Panel Build` and `Build Independent Verdict`) folded with its exact code logic from `L7–L8`; dropped `L9–L12` (`Why:`, `Size (measured):`, `See the s145 entry in section 18`, `Limits and unproven: see section 17`, §0(2)). |
| `L13–L21` | `C8–C16` | `KEEP` | `GROUND-ONLY READING`, Ruling 382/383 note, review-line counting, `ENFORCER LOG`, `THE SECOND READING`, `CODE CHECKS SENT BACK WITH THE SECOND READING`, `pkgECF`, and `pkgECW` kept verbatim. |
| `L22–L28` | `C17–C22` | `FOLD_IN_PLACE` | `ASK 355` (`THE CARRIED BY IS NEVER THE LINE'S OWN PRESSED VERSE`, `L22–L26`, `L28`) kept; dropped `L27` `Shown offline:` (`runs 37812 and 37891`, §0(2)). |
| `L29–L36` | `C23–C28` | `FOLD_IN_PLACE` | `ASK 353` (`A FOOTING PUSH IS NOT SENT AND A FOOTING WITHDRAWAL STAYS UNCURED`, `L29`, `L31–L34`, `L36`) kept; dropped `L30` `Why:` (`run 37891`) and `L35` `Shown offline:` (`runs 37812, 37891, 37892`, §0(2)). |
| `L37–L41` | `C29–C32` | `FOLD_IN_PLACE` | `Status labels` (`L37` -> `C29`) kept; dropped `L38` `Why:` (`run 37719`, §0(2)); `pkgLAY` header (`L39` -> `C30`) and `Commitment 13` (`L40` -> `C31`) kept; `Code check` (`L41` -> `C32`) trimmed trailing provenance note (`see section 18`). |
| `L42–L44` | `C33–C35` | `KEEP` | `Cure`, engine-derived `KEYSTONE`/`RESULT` ground tail, and `E-HOLD through the gate` kept verbatim. |
| `L45–L50` | `C36–C40` | `FOLD_IN_PLACE` | `ASK 586 J6` (`L45`, `L47–L50`) kept; dropped `L46` `Why:` (`run 42071`, §0(2)) and removed `run 42071` / `14%` offline count at tail of `L50` (`C40`). |
| `L51` | `(dropped)` | `DROP_BOILERPLATE` | Removed meta sentence (`The TRIAL part is ruled on at the AAR of the next run`). |
| `L52–L54` | `C41–C43` | `FOLD_IN_PLACE` | `SEND-BACK AND APPLY` (`sbApply2024`, `C41`), `THE GATE` (`C42`), and `THE LATE GATE` (`pkgLGS rev 3`, `C43`) kept intact; removed `ASK 517`/`run 41008`/`stored judgments` historical examples and size/backref notes from `L52` and `L54`. |
| `L55–L66` | `C44–C55` | `FOLD_IN_PLACE` | `ASK 624.5` (`SCK624`, `L55–L65`) kept intact; collapsed `L66` `Shown offline:` (`runs 41736..42373`, §0(2)) into concise `Limits:` sentence on `C55` retaining the non-blocking self-check limit (`cost a seat`). |
| `L67` | `C56` | `KEEP` | `THE ENFORCER (TRIAL; md_notes_rulings 421, 424; luna)` kept verbatim. |
| `L68–L73` | `C57–C59` | `FOLD_IN_PLACE` | `pkgERS` (`L68`, `L71–L73`) kept intact with retry paths, guard details, and `continueRegularOutput` limit (`L73` merged into `C59`); dropped `L69` (`Size:`/`section 17`/`section 18`) and `L70` (`Why:`, §0(2)). |
| `L74–L77` | `C60–C63` | `KEEP` | `pkgES2` (`v350` bidirectional two-sample E-ANS dispatch & adjudication, `L74–L76`) and `WHAT THE ENFORCER IS GIVEN AND HOW ITS LINES ARE READ` (`L77`) kept verbatim. |

---

## 1-to-1 Line Map: `09.3` (`L1–L186` -> `C1–C71`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L8` | `C1–C8` | `KEEP` | Blank line and `pkgCEC` (`CLOSING BREAK IN THE RECOMPUTE`) kept (`L4` updated `section 8` -> `§8`). |
| `L9–L14` | `C9` | `FOLD_IN_PLACE` | `pkgSRH` (`Shared Library line 1354`, `L9–L10`, `L14`) folded into `C9`; dropped `L11` `Why:` (`run 35173`), `L12` `Size`, `L13` `section 18` (§0(2)). |
| `L15–L18` | `C10–C13` | `KEEP` | `pkgKSR` and `pkgECB rev 3` kept (`section 9` -> `§9`). |
| `L19–L27` | `C14` | `FOLD_IN_PLACE` | `pkgECS` active rule (`L19, L21–L22, L25`) folded into `C14`; dropped `L23` `Why:`, `L24` `Size`, `L26` `section 18`, `L27` `Unproven`. |
| `L28–L41` | `C15–C19` | `FOLD_IN_PLACE` | `pkgEKR` active rules (`L28, L30–L34, L37, L39`) kept across `C15–C19`; dropped `L35` `Why:` (`35173`), `L36`/`L38` `Size`, `L40` `section 18`, `L41` `grade plan (section 38)`. |
| `L42–L76` | `C20–C23` | `FOLD_IN_PLACE` | `pkgSGR` (`giveUp`, `L42–L61`, `L69–L70`, `L74`) folded cleanly into 4 lines (`C20–C23`); dropped `L62` `Why:` (`35173`), `L63–L67` `Size`/`replay`, `L68, L71–L73, L75–L76` provenance/unproven notes. |
| `L77–L84` | `C24–C31` | `KEEP` | `pkgVP1` (`REPLACED LINES ARE READ`) kept verbatim. |
| `L85–L94` | `C32` | `FOLD_IN_PLACE` | `pkgRRT` (`L85, L87–L88, L90, L92`) folded into `C32`; dropped `L89` `Size`, `L91` replay artifact (`run 34780`), `L93` `section 18`, `L94` unproven/grade plan. |
| `L95–L104` | `C33–C42` | `KEEP` | `ANSWER OPEN (pkgVP1; E-GATE M, LIVE)` kept intact (trimmed `L104` trailing `see section 17`). |
| `L105–L112` | `C43–C45` | `FOLD_IN_PLACE` | `pkgVP4` (`L105–L106`, `L107`, `L109`, `L112`) kept across `C43–C45`; dropped `L108` `Why:` (`run 37281`/`row 39566`), `L110` `Size`, `L111` `Shown offline:` (`125 rows`). |
| `L113–L118` | `C46` | `FOLD_IN_PLACE` | `pkgA21` (`L113–L115`) folded into `C46`; dropped `L116` `Size`, `L117` `section 18`, `L118` `Unproven`. |
| `L119–L121` | `C47–C49` | `KEEP` | `pkgVP3 rev 3` and `pkgVPD rev 2` kept intact (trimmed `s208`/`stored` provenance tail on `L120`). |
| `L122–L127` | `C50–C55` | `KEEP` | `READING A KEEP ON E-ANS` kept verbatim. |
| `L128–L147` | `C56` | `FOLD_IN_PLACE` | `pkgAMG` (`enf428Cure`, `L128, L130–L136, L141, L143–L144`) folded into `C56`; dropped `L137` `Why:` (`run 35173`), `L138–L140` `Size`, `L145–L147` `section 18`/`Unproven` (`section 37`). |
| `L148–L152` | `C57–C61` | `KEEP` | `K-S3 FOLLOW-UP READING`, `pkgKNL rev 5`, `pkgACM` (noting `ASK 590`) kept intact (trimmed `run 36222`/`79 of 88` offline stat on `L150`). |
| `L153–L157` | `C62` | `FOLD_IN_PLACE` | `pkgGFC rev s` (`L154–L156`) folded into `C62`; dropped `L157` `Stored cases`/`Unproven`. |
| `L158–L169` | `C63–C69` | `FOLD_IN_PLACE` | `pkgGCCN rev 3` and `pkgGUB rev 2` + `pkgGUR` (`L158–L162`, `L164–L169`) mapped to `C63–C69` (`section 9` -> `§9`); dropped `L163` (`Stored: run 33490`) and `s212`/`unexercised` provenance notes. |
| `L170–L178` | `C70` | `FOLD_IN_PLACE` | `pkgUOW rev 2` (`UND.OPEN`, `undOk`, `L170, L172–L173, L176–L178`) folded into `C70`; dropped `L174` `Why:` (`run 35173`), `L175` `Size`. |
| `L179–L186` | `C71` | `FOLD_IN_PLACE` | `pkgUOR` (`L179–L183`, `L185` stub map caveat) folded into `C71`; dropped `L184` `Size`, `L186` `grade plan (section 36)` / `section 17`. |

---

## 1-to-1 Line Map: `09.6` (`L1–L124` -> `C1–C29`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1` | `C1` | `KEEP` | Leading blank line preserved. |
| `L2–L6` | `C2` | `FOLD_IN_PLACE` | `pkgACT part 1, ASK 273` (`L2, L4`) folded into `C2`; dropped `Why`/`Size`/`Not shown`. |
| `L7–L12` | `C3` | `FOLD_IN_PLACE` | `pkgACT part 1, ASK 275` (`L7, L9, L12`) folded into `C3`; dropped `Why`/`Size`/`Shown offline`. |
| `L13–L18` | `C4` | `FOLD_IN_PLACE` | `pkgACT part 1, ASK 276` (`L13, L15, L18`) folded into `C4`; dropped `Why`/`Size`/`Shown offline`. |
| `L19–L24` | `C5` | `FOLD_IN_PLACE` | `pkgACT part 2, ASK 274` (`K-CNT`, `L19, L21, L24`) folded into `C5`; dropped `Why`/`Size`/`Shown offline`. |
| `L31–L42` | `C6–C7` | `FOLD_IN_PLACE` | `L31–L36` (`Strong's` / `Greek voice` -> `C6`) and `L37–L42` (`pkgVBC rev 2, ASK 281` -> `C7`) folded in place, keeping all rule mechanics and limits while dropping `Why`/`Size`/`Shown offline`. |
| `L43–L47` | `C8` | `FOLD_IN_PLACE` | `ASK 277 part (a)` (`Panel Build`, `Build Independent Verdict`, `L43, L45`) folded into `C8`; dropped `Why`/`Size`/`Limits`. |
| `L48–L53` | `C9` | `FOLD_IN_PLACE` | `pkgORD rev 2, ASK 278` + `pkgORD2, ASK 288` (`L48, L50, L53, L60, L62`) merged cleanly into `C9`; dropped `Why`/`Size`/`Shown offline`. |
| `L25–L30, L54–L59` | `C10` | `FOLD_IN_PLACE` | `pkgACL` (`ASK 277 part (b)`) + `pkgACL2` (`ASK 286`, `Alternate Merge`) merged cleanly into `C10` (`v51` readback record + `limits`); dropped `Why`/`Size`/`Shown offline`. |
| `L60–L65` | `C9` | `FOLD_IN_PLACE` | `pkgORD2, ASK 288` sentence-split update folded directly into `C9` (`pkgORD rev 2`). |
| `L66–L71` | `C11` | `FOLD_IN_PLACE` | `pkgEAL rev 2, ASK 289` (`L66, L68, L71`) folded into `C11`; dropped `Why`/`Size`/`Shown offline`. |
| `L72–L77` | `C12` | `FOLD_IN_PLACE` | `pkgCLN2, ASK 290` (`LIB 858`, `L72, L74, L77`) folded into `C12`; dropped `Why`/`Size`/`Shown offline`. |
| `L78–L83` | `C13` | `FOLD_IN_PLACE` | `pkgCQL rev 2, ASK 292` (`cecQph`, `L78, L80, L83`) folded into `C13`; dropped `Why`/`Size`/`Shown offline`. |
| `L84–L89` | `C14` | `FOLD_IN_PLACE` | `pkgKRB rev 2, ASK 294` (`LIB 1326`, `L84, L86, L89`) folded into `C14`; dropped `Why`/`Size`/`Shown offline`. |
| `L90–L95` | `C15–C17` | `FOLD_IN_PLACE` | `pkgBNS, ASK 295` (`L90, L92, L95`) structured across `C15–C17` (`Step 1` `cureVerdicts`, `Step 2` `bnsRefuse2024`); dropped `Why`/`Size`/`Shown offline`. |
| `L96–L102` | `C18–C20` | `FOLD_IN_PLACE` | `ASK 374` (`D3 Build` prompt + both-sides `bnsRefuse2024`, `L96, L98–L99, L102`) structured across `C18–C20`; dropped `Why`/`Size`/`Shown offline`. |
| `L103–L110` | `C21` | `FOLD_IN_PLACE` | `ASK 423` (`C2B/D3B/C3B Extract`, `Build Save Body`, `vp4Block`, `L103, L105–L108, L110`) folded into `C21`; dropped `Why`/`Shown offline`. |
| `L111–L116` | `C22` | `FOLD_IN_PLACE` | `ASK 424` (`chain_count`, `drvLinks`, `drvChainOf`, `L111, L113, L116`) folded into `C22`; dropped `Why`/`Shown offline`. |
| `L117–L124` | `C23–C29` | `FOLD_IN_PLACE` | `ASK 422(a)` + `ASK 578` (`L117, L119–L122, L124`) structured cleanly across `C23–C29` (child `lib` handoff, hashes, 16 child readers, failure handling, tooling gates `runstart.py`/`libsha.py`/`test557.js`/`libw.py`, limits); dropped `Why`/`Shown offline`. |

---

## 1-to-1 Line Map: `09.7` (`L1–L140` -> `C1–C27`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1` | `C1` | `KEEP` | Leading blank line preserved. |
| `L2–L8` | `C2` | `FOLD_IN_PLACE` | `ASK 426` (`luna` enforcer, `RS.enforcer`, `ORDER0`/`__ALT` exclusion, `debate_enforcer_log.judge_model`) folded from `L2, L4–L6, L8` into `C2`. |
| `L9–L26` | `C3–C4` | `FOLD_IN_PLACE` | `ASK 428` / `ASK 422(b)` / `ASK 444 A2` / `ASK 464` comment removal (`L9–L14`, `L21–L26`, `L71–L76`) merged into `C3`; `ASK 443` (`pkgLIB2` webhook sha check + dry-run/regrade exclusion, `L15, L17–L18, L20`) folded into `C4`. |
| `L27–L33` | `C5` | `FOLD_IN_PLACE` | `ASK 455 parts A-C` (`Resolve Seats`, `Assume Check Record`, unchanged `deepseek` read sites, `L27, L29–L31, L33`) folded into `C5`. |
| `L34–L39` | `C6–C8` | `FOLD_IN_PLACE` | `ASK 456` (`if(false){...}` stub read lines, engine + child node lists, `L34, L36–L37, L39`) folded across `C6–C8`. |
| `L40–L45` | `C9` | `FOLD_IN_PLACE` | `ASK 455 part D` (`openrouter` renames across 18 engine + 4 child steps, `L40, L42–L43`) folded into `C9`. |
| `L46–L70` | `C10–C13` | `FOLD_IN_PLACE` | `ASK 458, 459, 460, 461` (`deepseek` and direct-provider removal across engine, child, `ODV1 Cure Call`, `WALL-2024 Panel Judge Call`) structured across `C10–C13`. |
| `L71–L76` | `C3` | `FOLD_IN_PLACE` | `ASK 464` sub-workflow comment removal merged into `C3` (`CODE COMMENTS ARE REMOVED`). |
| `L77–L83` | `C14` | `FOLD_IN_PLACE` | `ASK 429` (`RS.jlabel`, `"Judge 1"`..`"Judge 3"`, unchanged record fields/numbering, `L77, L79–L81, L83`) folded into `C14`. |
| `L84–L89` | `C15` | `FOLD_IN_PLACE` | `pkgRHD, ASK 297` (`Alternate Merge` recomputed reasoning opening word replacement, `L84, L86, L89`) folded into `C15`. |
| `L90–L95` | `C16` | `FOLD_IN_PLACE` | `ASK 468` (B-round `pass` `lay_check`/`bar.layers`, `L90, L92–L93, L95`) folded into `C16`. |
| `L96–L100` | `C17` | `FOLD_IN_PLACE` | `ASK 475` (`pkgLAYB` debater-side `LAY` library entry + 12 B-round stubs, `L96, L98, L100`) folded into `C17`. |
| `L101–L106` | `C18` | `FOLD_IN_PLACE` | `pkgPIN, ASK 298` (`C2B Build` `PROVEN IN [round]` check + resend, `L101, L103, L106`) folded into `C18`. |
| `L107–L112` | `C19` | `FOLD_IN_PLACE` | `pkgVBC2 rev 2, ASK 299` (`L107, L109, L112`) folded into `C19`. |
| `L113–L118` | `C20` | `FOLD_IN_PLACE` | `ASK 376, ASK 422(c)` (`KV_EXCL`, `L113, L115, L117–L118`) folded into `C20`. |
| `L119–L123` | `C21` | `FOLD_IN_PLACE` | `pkgRLG, ASK 305` (`C2 Build` `ROUND LABELS`, `L119, L121, L123`) folded into `C21`. |
| `L124–L128` | `C22` | `FOLD_IN_PLACE` | `pkgKVN` (`kvSegments` negated `VOID` stripping, `L124, L126, L128`) folded into `C22`. |
| `L129–L134` | `C23` | `FOLD_IN_PLACE` | `pkgPWR rev 2, ASK 306` (`kvSegments`/`pwSegments` ranges & side words, `L129, L131, L134`) folded into `C23`. |
| `L135` | `C24` | `FOLD_IN_PLACE` | `PAST-VERDICT CAVEAT` compressed to 1 concise historical caveat (`C24`). |
| `L136–L140` | `C25–C27` | `FOLD_IN_PLACE` | `ASK 651` & `ASK 652` (`PRS refCheck` + `PRS.premise`, `L136–L139`, excluding `L140` unproven/run mark) mapped cleanly to `C25–C27`. |

---

## 1-to-1 Line Map: `09.8` (`L1–L88` -> `C1–C17`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1` | `C1` | `KEEP` | Leading blank line preserved. |
| `L2–L7` | `C2` | `FOLD_IN_PLACE` | `RULING 383 REMOVAL` (`piece R, ASK 311`, `L2, L4, L6`) folded into `C2`; dropped `Why`/`Size`/`Shown offline`/`Limits`. |
| `L8–L13` | `C3` | `FOLD_IN_PLACE` | `pkgBNS` extension (`sbApply`, `L8, L10, L13`) folded into `C3`; dropped `Why`/`Size`/`Shown offline`. |
| `L14–L19` | `C4` | `FOLD_IN_PLACE` | `pkgNRC, ASK 311` (`Close Enforcer Build` `cecNar`, `L14, L16, L19`) folded into `C4`; dropped `Why`/`Size`/`Shown offline`. |
| `L20–L25` | `C5` | `FOLD_IN_PLACE` | `pkgNRH, ASK 321` (`Close Enforcer Build` defender-only candidate, `L20, L22, L25`) folded into `C5`; dropped `Why`/`Size`/`Shown offline`. |
| `L26–L32` | `C6` | `FOLD_IN_PLACE` | `pkgOVS` sibling (`Close Enforcer Record` demotion of `CONFIRMED` on other side's words, `L26, L28–L29, L32`) folded into `C6`; dropped `Why`/`Size`/`Shown offline`. |
| `L33–L38` | `C7` | `FOLD_IN_PLACE` | `pkgOVS rev 3, ASK 311` (`Anticheat Record` / `Build Save Body`, `L33, L35, L38`) folded into `C7`; dropped `Why`/`Size`/`Shown offline`. |
| `L39–L44` | `C8` | `FOLD_IN_PLACE` | `pkgKWV, ASK 311` (`K-W` exact KJV quote cure, `L39, L41, L44`) folded into `C8`; dropped `Why`/`Size`/`Shown offline`. |
| `L45–L50` | `C9` | `FOLD_IN_PLACE` | `pkgVNV rev 2, ASK 311` (`gateItems2024` `VOID`/`NOT VOID` contradiction, `L45, L47, L50`) folded into `C9`; dropped `Why`/`Size`/`Shown offline`. |
| `L51–L59` | `C10–C13` | `FOLD_IN_PLACE` | `ASK 356` (`K-RUD`, `L51, L53–L57, L59`) structured cleanly across `C10–C13`; dropped `Why` (`run 38051`) and `Shown offline`. |
| `L60` | `(dropped)` | `DROP_DEAD` | Removed `NOT BUILT FROM THE SAME REVIEW: item 4 needs no build` (backlogged non-change referencing removed `pkgKDG`, §0(1)). |
| `L61–L66` | `C14` | `FOLD_IN_PLACE` | `pkgBKC` (`bkcKeep2024`, `L61, L63, L66`) folded into `C14`; dropped `Why`/`Size`/`Shown offline`. |
| `L67–L72` | `C15` | `FOLD_IN_PLACE` | `ASK 323 part 1` (`LIB 476, 480`, `L67, L69, L72`) folded into `C15`; dropped `Why`/`Size`/`Shown offline`. |
| `L73–L78` | `C16` | `FOLD_IN_PLACE` | `ASK 330, ruling 460` (`__af330`, `L73, L75, L78`) folded into `C16`; dropped `Why`/`Size`/`Shown offline`. |
| `L79–L88` | `C17` | `FOLD_IN_PLACE` | Merged `pkgGCA` (`L79–L80, L82, L84`) and `ASK 470` (`L85–L86, L88`) cleanly into `C17`; dropped `Size`/`Shown offline`. |
