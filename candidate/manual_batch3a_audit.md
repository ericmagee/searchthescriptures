# Engine Manual Compression Audit: Batch 3A (`09.0`, `09.2`, `09.4`, `09.5`)

Scope: Read-only compression of `inputs/manual_all_v341/` parts `09.0` (v330), `09.2` (v295), `09.4` (v256), and `09.5` (v288) into local candidate staging files under `candidate/`, strictly following Body Law `operational_doc_v148.md` §0(1)-(8). Zero live DB or n8n writes.

---

## Summary Table

| Part | Base File & Version | Base Chars / Lines / MD5 | Candidate File | Cand Chars / Lines / MD5 / SHA-256 | Delta |
|---|---:|---:|---|---:|---:|
| `09.0` | `part_09.0.md` (v330) | `40,947`c / `102`L / `b0d86b904a03a9380080281fe40d1205` | `candidate/manual_batch3a_09_0.md` | `36,574`c / `72`L / `f96ce51249ccb4005769f8598ac66a19` / `8d711e7fceaae59e2ab923374ee9329d018c3d057f1716a542dcb6e64e9b46e3` | `-4,373`c (`-10.7%`) |
| `09.2` | `part_09.2.md` (v295) | `45,546`c / `177`L / `bd64e6b06d8011e271905d517182b008` | `candidate/manual_batch3a_09_2.md` | `37,714`c / `111`L / `455e07d05f1329edc7a8d9734b154d35` / `91a2ba2eeffd0776eaa578c0a4d7dbb7b5a7a7257c52f545b8fb6396d50c0410` | `-7,832`c (`-17.2%`) |
| `09.4` | `part_09.4.md` (v256) | `36,578`c / `193`L / `711fb2177625b2d2581eefea25cbe4ca` | `candidate/manual_batch3a_09_4.md` | `20,973`c / `47`L / `8b520b185448245cd9e9daf7b2c29dc9` / `61553fbafdea7480877a9862fd362462804a91992cb9e998d75f3ff41c772e3b` | `-15,605`c (`-42.7%`) |
| `09.5` | `part_09.5.md` (v288) | `40,075`c / `175`L / `2c823d052f142c499684ee77a8318457` | `candidate/manual_batch3a_09_5.md` | `15,168`c / `27`L / `47fdf434ab9b00c00e1cbee15ef617cb` / `3b6db42d52a39e91f65e8fff075758be72d3fc925e35dfc265ef9bfe7492e80e` | `-24,907`c (`-62.2%`) |
| **Total** | **4 parts** | **`163,146`c / `647`L** | **Batch 3A** | **`110,429`c / `257`L** | **`-52,717`c (`-32.3%`)** |

---

## Body Law §0 & Pointer Verification

- **Body Law checks across all 4 candidate files:** `0` CRLF (`\n` only), `0` em dashes (`\u2014`), `0` operator personal name matches, `0` provenance/date/session/size/offline-test/grade-plan leaks (only intentional literal log strings `"WHY: no written response"` in `09.4` and `pkgONR`'s `"ruling of 15:18 CST 2026-11-06"` / `"ruling of 2026-11-06"` in `09.5` remain).
- **`tools/verify_manual_pointers.py` (patched 31-part manual set vs `inputs/operational_doc_v148.md` & `live_snapshots/wf_main_pkgB_readback.json`):**
  - Positive run: `rc=0`, `ok: true`, `engine_manual_parts_count: 31`, `engine_manual_sections: [0..18]`, `pointer_findings_count: 0`, `library_integrity.ok: true` (`header_sha: 79bfc276fca02551`, `header_lines: 3946`).
  - Negative control (`## 9. Enforcers` mutated in temp `09.0`): `rc=1`, `pointer_findings_count: 52` (`MISSING_ENGINE_SECTION: §9`).

---

## 1-to-1 Line Map: `09.0` (`L1–L102` -> `C1–C72`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L4` | `C1–C4` | `KEEP` | Blank line, `## 9. Enforcers`, judge-check intro, and `CURE CALLS` kept verbatim. |
| `L5` | `C5` | `FOLD_IN_PLACE` | `pkgFLR` active rule kept verbatim; removed trailing `Size: code +888, prompt 0.` (§0(2)). |
| `L6–L13` | `C6` | `FOLD_IN_PLACE` | `pkgMSO` rule and all conditions (`L6–L12`) folded into `C6`; removed `L13` `Size:` (§0(2)). |
| `L14` | `C7` | `KEEP` | `WRITTEN RESPONSE` kept verbatim. |
| `L15` | `C8` | `FOLD_IN_PLACE` | `pkgSDS` active rule kept; removed trailing `Size: code +318, prompt 0.` (§0(2)). |
| `L16–L17` | `C9–C10` | `KEEP` | `RETRACTED` and `CONSEQUENCE` / `RECOMPUTE` kept verbatim. |
| `L18` | `C11` | `FOLD_IN_PLACE` | `ASK 638 part A` (`counted_premises` / `pkgCPD`) active rule and conditions kept; removed trailing `Not shown by a run...` verification note (§0(2)). |
| `L19–L24` | `C12` | `FOLD_IN_PLACE` | `ASK 434` (`cureSupHead`, `kcmtGrade2024`, `Build Diagnostic Prompt` reach) folded from `L19, L21–L22` into `C12`; dropped `L20` `Why:`, `L23` `Shown offline:`, `L24` `Limits: not shown by a run` (§0(2)). |
| `L25` | `C13` | `FOLD_IN_PLACE` | `pkgECG` active rule kept verbatim; removed trailing `Size: code +2,386, prompt 0.` (§0(2)). |
| `L26–L31` | `C14–C19` | `KEEP` | Table separator, header, and `K-B`, `K-G1`, `K-G2` rows kept verbatim. |
| `L32` | `C20` | `REPLACE_IN_PLACE` | `K-G3` retired row replaced with concise 1-line tombstone (`RETIRED (ASK 517): standing follows the count only (L=6, c=0 is SELF-SUPPORTED, never PROP-DEPENDENT); not raised.`), dropping date and run `41117` provenance (§0(2), §0(4)). |
| `L33–L71` | `C21–C59` | `KEEP` | All active K-table rows (`K-G4`..`E-ASM`) and trailing blank line kept verbatim (fixes minor missing period typo before `The quote tests` on `K-W`). |
| `L72–L75` | `C60–C63` | `KEEP` | `LIVE AND TRIAL`, `ONE RULE TABLE`, `CURE LABELS`, `kfcVerse` (`pkgKFV`) kept verbatim. |
| `L76–L93` | `C64` | `REPLACE_IN_PLACE` | Merged `L76` (`JSON CURE ANSWERS`) and `L77–L88` (`pkgCRF`) in place (§0(4)): removed superseded `carries response_format` / `(removed by pkgCRF)` wording; kept `xkJsonModels()`, `xkRF()` unused, `ANSWER FORMAT`, `pkgFUM`, `cureText` behavior, and all active limits (`L87–L88`); dropped `L78–L80` boilerplate, `Why:`/`Size:`/`Benefit:`/`Unproven` (`L82`, `L89–L93`, `35067`, `WALL-4871`, grade plan §33). |
| `L94–L96` | `C65–C67` | `KEEP` | `KEYED LINES`, blank line, and `SYNTHESIS CHECKS` (`S-A`..`S-H`) kept verbatim. |
| `L97–L102` | `C68–C72` | `FOLD_IN_PLACE` | `pkgSEG rev 3` (`L97–L100`, `L102`) kept intact; removed `L101` `Size: code +302 in Build Save Body; prompt 0.` (§0(2)). |

---

## 1-to-1 Line Map: `09.2` (`L1–L177` -> `C1–C111`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1–L6` | `C1–C5` | `FOLD_IN_PLACE` | `pkgEAF form AU`: folded `L2–L4` active block/filter rules and limits (`4,000`-char cut, `>= 60` chars, bookless verse limit, ruling 428); dropped `until s232`, `MEASURED on stored runs`, `Cost`, `L5` `Size:`, `L6` `Unproven` (§0(2), §0(4)). |
| `L7–L16` | `C6–C9` | `FOLD_IN_PLACE` | `pkgA1N rev 3` (`L7–L15`): folded active rules, `900`-char cut, `MISSES`/`MEETS` two-direction note; dropped `L14` `48 stored` stat and `L16` `Size:` (§0(2)). |
| `L17–L23` | `C10` | `FOLD_IN_PLACE` | `pkgOLK rev 3` (`L17–L22`): folded into `C10`; dropped `L23` `Size:` (§0(2)). |
| `L24–L29` | `C11–C12` | `FOLD_IN_PLACE` | `pkgSRA rev 3a/4` (`L24–L27`, `L29`): folded rules, `400`-char cut, score `>= 0.5`, `sraSame` 6th arg, and all active limits; dropped `run 36212` stats and `L28` `Size:` (§0(2)). |
| `L30–L38` | `C9, C13` | `FOLD_IN_PLACE` | Call-cap drop rule (`L30`) folded into `C9`; active `pkgA1N` limits (`L32–L36`) folded into `C13`; dropped `L31` measured cost range, `L37` `Size:`, `L38` `Unproven` / grade plan §28 (§0(2)). |
| `L39` | `(removed)` | `REMOVE_PROVENANCE_OR_SIZE` | Removed `RULES WRITTEN AFTER s82` divider line (`§0(2)`), promoting top-level entries `THE CLOSING ENFORCER`, `CONTRADICTIONS A JUDGE FINDS`, and `SHOWN TO THE JUDGES` cleanly. |
| `L40–L49` | `C14–C23` | `FOLD_IN_PLACE` | `THE CLOSING ENFORCER` + `pkgTWC rev 2`: kept all node flows, inputs, reply/round forms, error handling, and log formats verbatim; dropped `L42` `Size:` tail (§0(2)). |
| `L50–L61` | `C24–C33` | `FOLD_IN_PLACE` | `ASK 590`/`ASK 595` (`E-REVCLOSE`, `[REVERSED CLOSE SENTENCES]`): kept active rules, block text, exemptions, uncut `flagged_line` (`L50–L58`) and active limits (`L60–L61`); dropped `L59` `Size:`, offline-proof / run stats (`L60`–`L61`), and `section 17` prose replaced by `(§17)`. |
| `L62–L68` | `C34–C40` | `KEEP` | `pkgCLK rev 3` (`Close Enforcer Record` block relink, grouping, and limits) kept intact (dropped cross-reference duplication with `pkgCLG` note in `C40`). |
| `L69–L77` | `C41–C45` | `FOLD_IN_PLACE` | `pkgCLG` + `pkgCDX`: kept active grouping, relink limits, removed dead vars, and active limits (`L69–L72`, `L74–L77`); dropped `L73` `Size:` and stored/plant status notes (`L72`, `L76`) (§0(2)). |
| `L78–L85` | `C46–C52` | `FOLD_IN_PLACE` | `pkgCRB rev 2` + `pkgCRX` (`L78–L83`, `L85`): kept block/heading rules and `pkgCRX` limits; dropped `L84` `Size:` (§0(2)). |
| `L86–L101` | `C53–C66` | `FOLD_IN_PLACE` | `pkgWVR rev 9`: kept all patterns, exclusions, verse resolution, and all 5 limits (`L86–L93`, `L96–L101`); dropped `L94` `Size:`, `L95` `Regression set:`, and `run 32924` replay parenthetical (`L101`) (§0(2)). |
| `L102–L106` | `C67–C70` | `FOLD_IN_PLACE` | `pkgCEW` (`L102–L104`, `L106`): kept shared rules and limits; dropped `L105` `Size:` and `On stored requests...` prefix (`L106`) (§0(2)). |
| `L107–L112` | `C71–C75` | `FOLD_IN_PLACE` | `pkgWVL rev 2` (`L107–L110`, `L112`): kept forms, second pass, and limits; dropped `L111` `Size:` (§0(2)). |
| `L113–L117` | `C76–C79` | `FOLD_IN_PLACE` | `pkgWVS rev 3a` (`L113–L115`, `L117`): kept note wording, scope, and limits; dropped `L116` `Size:` and `run 32749` / `run 35856` incident details (`L117`) (§0(2)). |
| `L118–L124` | `C80–C85` | `FOLD_IN_PLACE` | `pkgJC2 rev 2` (`L118–L122`, `L124`): kept two-check rules and limits; dropped `L123` `Size:` and `Not exercised by a run` (`L124`) (§0(2)). |
| `L125–L133` | `C86–C89` | `FOLD_IN_PLACE` | `pkgOPC` (`L125–L127`, `L130–L132`): kept form filter, note, and limits; dropped `L128` `Why:`, `L129` `Size:`, `L133` replay note (§0(2)). |
| `L134–L149` | `C90–C92` | `FOLD_IN_PLACE` | `pkgRCL rev 3`: kept active rule and all 7 unread forms (`L136–L137`, `L139–L147`); dropped `L138`/`L148` `Size:` and `L149` `Unproven` / grade plan §28 (§0(2)). |
| `L150–L158` | `C93–C95` | `FOLD_IN_PLACE` | `pkgRCH`: kept widening rule and all unread limits (`L152`, `L154`, `L157`); dropped `L153`/`L156` `Size:`, `L155` first-run check, `L158` `Unproven`, and `run 35067` / `WALL-4802` incident note (`L157`) (§0(2)). |
| `L159–L172` | `C96–C106` | `FOLD_IN_PLACE` | `pkgCNP rev 4` (`L159–L171`): kept all denial, keep-all, earlier-line, exclusion, and cap rules; dropped `L172` `Size:` (§0(2)). |
| `L173–L177` | `C107–C111` | `KEEP` | `CONTRADICTIONS A JUDGE FINDS` and `SHOWN TO THE JUDGES (pkgCEC)` kept verbatim (promoted to top-level `-` bullets). |

---

## 1-to-1 Line Map: `09.4` (`L1–L193` -> `C1–C47`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1` | `C1` | `KEEP` | Leading blank line. |
| `L2–L7` | `C2` | `FOLD_IN_PLACE` | `pkgDFR`: folded `L2–L3` + active negation limit (`L7`); dropped `L4` `Why:` / `WALL-5036`, `L5` `Size:`, `L6` `s145` / §18, `L7` grade plan §39 / §17 pointer (§0(2), §0(3)). |
| `L8–L14` | `C3–C5` | `FOLD_IN_PLACE` | `pkgGCP rev 1b`: folded `L8–L11` + all limits (`L12–L14`); dropped `L13–L14` stored counts (`41` / `10` / `run 33497`) (§0(2)). |
| `L15–L20` | `C6–C8` | `FOLD_IN_PLACE` | `pkgK7C rev 2`: folded `L15–L19` + limits 1–3 (`L20`); dropped `Haiku, 34703` (`L18`) and `(4) NOT SHOWN` (`L20`) (§0(2)). |
| `L21–L32` | `C9–C10` | `FOLD_IN_PLACE` | `pkgEAD rev 3b`: folded `L22–L27` + limits 1–3 (`L28–L31`); dropped `s113` code size / revert copy (`L22`), `(34108 sol...)` (`L31`), `4. NOT SHOWN: ... 34703` (`L32`) (§0(2)). |
| `L33–L41` | `C11` | `REPLACE_IN_PLACE` | `pkgOON rev 2`: kept active `NONE` strike rule (`L35`) and active limits (`L38`, `L41`); dropped `L36` & `L39` (superseded by `pkgOON3` `C13`) and `L40` `NOT SHOWN` (§0(2), §0(4)). |
| `L42–L51` | `C12` | `FOLD_IN_PLACE` | `pkgRPS`: folded `L42–L50`; dropped `L51` `Size:` (§0(2)). |
| `L52–L60` | `C13–C14` | `FOLD_IN_PLACE` | `pkgOON3`: folded `L52–L56` (dropped `on s117`) + limits (`L57–L59`); dropped `L60` (`Not reached by any run`, `34726`/`34780`, `s115`) (§0(2)). |
| `L61–L68` | `C15–C16` | `FOLD_IN_PLACE` | `pkgGK1 rev 1`: folded `L61–L63` + active limits (`L64–L67`); dropped `L68` `NOT SHOWN` (§0(2)). |
| `L69–L73` | `C17` | `FOLD_IN_PLACE` | `pkgKCQ rev 2`: folded `L69–L73`; dropped `Found only by plant; no stored case.` (`L72`) (§0(2)). |
| `L74–L78` | `C18` | `FOLD_IN_PLACE` | `pkgKWQ rev 2`: folded `L74–L78` intact. |
| `L79` | `C19` | `KEEP` | `pkgOAD, pkgOSP` kept verbatim. |
| `L80` | `C20` | `KEEP` | `pkgCLP` kept verbatim. |
| `L81–L85` | `C21–C22` | `FOLD_IN_PLACE` | `pkgOHK rev 2`: folded `L81–L82` + limits (`L83–L85`). |
| `L86–L95` | `C23–C26` | `FOLD_IN_PLACE` | `pkgRTE rev 3`: kept Part RT (`L87`), Part EJ (`L88`), and active limits (`L90–L94`); dropped `L89` `Reason for EJ` narrative and `L95` `Not shown` (§0(2)). |
| `L96–L103` | `C27–C28` | `FOLD_IN_PLACE` | `pkgPLT`: folded `L96–L98` + active limits (`L99–L101`, `L103`); dropped `L102` `Not reached on a live run` and `(0 of 720 stored entries)` (§0(2)). |
| `L104–L113` | `C29–C33` | `REPLACE_IN_PLACE` | `pkgP72 revision 6` & `pkgP72 hold rev 3`: folded all active prompt/record/VOID/range/hold rules (`L104–L108`, `L110`, `L112` limits); removed superseded `L106` range limit (replaced by `L107`), `L105` cost stats / `since s191`, `L109` `Size:` / `33490`, `L111` `Size:`, `L112` `1 of 13...`/`Unproven`, and `L113` §18/§41/paid-call fluff (§0(2), §0(4)). |
| `L114–L128` | `C34–C35` | `FOLD_IN_PLACE` | `pkgNVR`: folded items 1–4 (`L118–L121`) + all limits (`L123–L125`, `L127`) + `psG`/`__oc` note (`09.5:L135`); dropped `s130`/`s132` `Size:` (`L116`, `L126`), `No stored line` (`L124`), `Unproven` (`L128`), and stale `15 nodes` count (`§0(4)`). |
| `L129–L146` | `C36–C37` | `FOLD_IN_PLACE` | `pkgPCS`: folded parts 1 & 2 (`L133–L134`) + limits (`L139–L141`); dropped `s141`/`ff40f39f`, `Effect (measured)` (`L135–L138`), `Size:`/`Why:`/`WALL-4977`/§18/§37/§17 (`L142–L146`) (§0(2)). |
| `L147–L155` | `C38` | `FOLD_IN_PLACE` | `pkgKWN`: folded `L147–L149` + all limits (`L152–L155`); dropped `L150` `Why:` (`run 34852`) and `L151` `Size:` (§0(2)). |
| `L156–L160` | `C39` | `FOLD_IN_PLACE` | `pkgKWP`: folded `L156–L159`; dropped `L160` `Size:` (§0(2)). |
| `L161–L166` | `C40` | `FOLD_IN_PLACE` | `pkgRQI`: folded `L161–L165`; dropped `L166` `Size:` (§0(2)). |
| `L167–L181` | `C41–C45` | `FOLD_IN_PLACE` | `pkgKGL, pkgKNC rev 2, pkgKAG`: folded `L167–L174` + all active limits (`L176–L181`); dropped `L175` `Size:` and `(not tested)` (§0(2)). |
| `L182–L188` | `C46` | `FOLD_IN_PLACE` | `pkgKWH rev 3`: folded `L182–L187`; dropped `L188` `Size:` (§0(2)). |
| `L189–L193` | `C47` | `FOLD_IN_PLACE` | `pkgU72 rev 2`: folded `L189–L192`; dropped `L193` `Size:` (§0(2)). |

---

## 1-to-1 Line Map: `09.5` (`L1–L175` -> `C1–C27`)

| Base Lines | Target Lines | Disposition | Summary of Change |
|---|---:|---|---|
| `L1` | `C1` | `KEEP` | Leading blank line. |
| `L2–L10` | `C2–C8` | `FOLD_IN_PLACE` | `A RETRACTED MEANING BREAK STAYS UNCURED` (`g4Unans2024`, `g4Press2024`): kept `L2–L6`, `L8–L9`; dropped `L7` & `L10` (`Shown offline`, `Not shown by a run`, `run 38051`) (§0(2)). |
| `L11–L16` | `C9` | `FOLD_IN_PLACE` | `pkgG4M rev 2`: folded `L11–L13`, `L16`; dropped `L14` `Why:` (`34852`) and `L15` `Size:` (§0(2)). |
| `L17–L24` | `C10` | `FOLD_IN_PLACE` | `pkgEHF rev 2`: folded `L17–L18`, `L21`, `L23` limit; dropped `L19` `Why:`/`WALL-4658`, `L20` `Size:`, `33149` count, and `L24` replay note (§0(2)). |
| `L25–L32` | `(removed)` | `REMOVE_SUPERSEDED` | `pkgACX option B rev 2` (`NOT WRITTEN since ASK 590`): removed dead `[ANTI-CHEAT CHECK]` wording entry (§0(4); active `[REVERSED CLOSE SENTENCES]` text lives in `09.2`). |
| `L33–L57` | `(removed)` | `REMOVE_SUPERSEDED` | `pkgACO` (`NOT LIVE: removed at s138`, connections reverted): removed dead entry in full (§0(4)). |
| `L58–L67` | `C11` | `FOLD_IN_PLACE` | `pkgVP1B rev 2`: folded `L58`, `L60–L61`, `L65–L66` (dropped `on s119`); dropped `L59` `Why:`, `L62` `Shown offline`, `L63` `Size:`, `L67` stored input note (§0(2)). |
| `L68–L73` | `C12` | `FOLD_IN_PLACE` | `pkgABR rev 3`: folded `L68`, `L70` (kept `the judge's reason is not read for it`); dropped `L69` `Why:`, `L71` `Size:`, `L72` `Shown offline`, `L73` replay/run note (§0(2)). |
| `L74–L79` | `C13` | `FOLD_IN_PLACE` | `pkgGKV rev 2` (`ASK 401`): folded `L74`, `L76`, `L79` active rules/limits; dropped `L75` `Why:`, `L77` `Size:`, `L78` `Shown offline`, and `run 39015`/`36791`/`s184` incident refs (§0(2)). |
| `L80–L85` | `C14` | `FOLD_IN_PLACE` | `pkgKDN rev 3`: folded `L80–L81`, `L85`; dropped `on s185`, `L82` `Size:`, `L83` `Shown offline`, `L84` `Shown in run 36791` (§0(2)). |
| `L86–L91` | `C15` | `FOLD_IN_PLACE` | `pkgJ2 rev 2`: folded `L86`, `L88`, `L91` active `QR` limit; dropped `L87` `Why:`, `L89` `Size:`, `L90` `Shown offline`, `run 36791` (§0(2)). |
| `L92–L96` | `C16` | `FOLD_IN_PLACE` | `pkgONR` (`op doc §0(7)`): retained active invariant (`"ruling of 15:18 CST 2026-11-06"` / `"ruling of 2026-11-06"`, no operator personal name); dropped `L94` `Size:`, `L95` `Shown in run 36791`, `L96` pre-`s189` backfill note (§0(2)). |
| `L97–L102` | `C17` | `FOLD_IN_PLACE` | `pkgAJN`: folded `L97`, `L99`; dropped `L98` `Why:`, `L100` `Size:`, `L101` `Shown offline`, `L102` `run 36791` (§0(2)). |
| `L103–L109` | `C18` | `FOLD_IN_PLACE` | `pkgEPT` (`ASK 257`): folded active `EPS_STATUS = 'TRIAL'` behavior (`L103`, `L105`); dropped `L104` `Why:`, `since s191`, map-byte sizes (`L105`), `L106–L109` (§0(2)). |
| `L110–L122` | `C19` | `REPLACE_IN_PLACE` | `pkgPWF rev 2` + `ASK 319(b)`: folded `(b)` (`L119`) directly into `pwf()` behavior (`L112`) and kept `ABS.check` unchanged (`L116`); dropped `L111`, `L113–L115`, `L117–L118`, `L120–L122` (`Why:`, `Size:`, `Shown offline`, `Shown in run`, withdrawn condition 3) (§0(2), §0(4)). |
| `L123–L128` | `C20` | `FOLD_IN_PLACE` | `pkgBCL rev 4`: folded `L123`, `L125`, `L128`; dropped `L124` `Why:`, `L126` `Size:`, `L127` `Shown in run 36968`, and rev-3 history (§0(2)). |
| `L129–L135` | `C21` | `FOLD_IN_PLACE` | `pkgPSN`: folded `L129`, `L131`, `L135`; dropped `L130` `Why:`, `L132` `Size:`, `L133` `Shown offline`, `L134` `Shown in run 37000` (§0(2)). |
| `L136–L140` | `C22` | `FOLD_IN_PLACE` | `ASK 474`: folded `L136`, `L138` active `psGrades` architecture (`18` callers, `ri3Head2024`, `pkgPSQ`); dropped `L137` `Why:`, `L139` `Shown offline`, `L140` `Limits:` (§0(2)). |
| `L141–L154` | `C23–C24` | `FOLD_IN_PLACE` | `pkgBFX rev 2` (`ASK 265`, `ASK 266`): folded `L141`, `L143`, `L147`, `L148`, `L150`, `L154`; dropped `L142`, `L144–L146`, `L149`, `L151–L153` (`Why:`, `Size:`, `Shown offline`, `Not shown by a run`) (§0(2)). |
| `L155–L161` | `C25` | `FOLD_IN_PLACE` | `pkgECB` (`ASK 267`): folded `L155`, `L157`; dropped `L156` `Why:`, `L158–L161` (`Size:`, `Shown offline`, `Not shown by a run`, `Not yet tested`) (§0(2)). |
| `L162–L168` | `C26` | `FOLD_IN_PLACE` | `pkgPWS` (`ASK 268`): folded `L162`, `L164`, `L168`; dropped `L163` `Why:`, `L165–L167` (§0(2)). |
| `L169–L175` | `C27` | `FOLD_IN_PLACE` | `pkgNRW rev 3` (`ASK 272`): folded `L169`, `L171`, `L175` header-exclusion limit; dropped `L170` `Why:`, `L172–L174` (`Size:`, `Shown offline`, `s198`) and 60-debate count in `L175` (§0(2)). |
