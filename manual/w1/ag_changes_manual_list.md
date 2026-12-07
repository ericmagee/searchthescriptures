# Engine Manual: Parts to Change for Antigravity's Live Changes (12-05 to 12-06)

*W1, 12-07. Manual read live: TOC version 551, 31 parts, 930,667 characters. Each current part was searched for every change below; no part names TypeScript, debate-engine-ts, debate_checkpoints, odv1_chain_ts_step, Revision 47, 48, 48.1 or 49, Roster v18, or the Drive upload helper. Writer W1, grader W4 (operator, 01:48 CST 12-07). One part at a time; each graded write goes to the operator as a card. This list authorizes nothing.*

## Sources (Antigravity's records as loaded, unchanged)

| Change | Live | Record |
|---|---|---|
| Revision 47 v2 (n8n Main, 4 nodes, 5 packages) | 12-05 18:4x CST, audit 45635 | row 388 (ASK 765), Wall 14469 |
| Revision 48 (n8n Main, 6 packages) | 12-05, audit 45652 | row 392 (ASK 768), Wall 14477 |
| Revision 48.1 (MiniMax M4 may debate) | 12-05, audit 45654 | row 393 (ASK 769), Wall 14478 |
| Revision 49 (n8n Main and Direct LLM Call, 6 packages) | 12-05 23:47 CST, audit 45667 | row 397 (ASK 771), Wall 14484 |
| Judge Roster v18 | 12-06 02:33 CST, audit 45681 | row 402 (ASK 773), Wall 14490 |
| debate_checkpoints and TS engine v0.9.0 | audit 45688, 45695 | row 403 (ASK 774) |
| n8n Drive upload helper `GwgE7WR6538XvcUQ` | audit 45700, 45702 | row 404 (ASK 775) |
| Vercel Pro move, dashboard RPCs, root vercel.json guard, `odv1_chain_ts_step` (v0.9.2 to v0.9.3) | audit 45707 to 45728 | row 405 (ASK 776) |
| TS v0.9.4 to v0.9.9 (TS run 1) | audit 45729 to 45740 | row 406 (ASK 777) |
| TS v0.10.0 (ten parity items and REV50-6; TS run 2) | audit 45753 | row 410 (ASK 780) |
| Revision 50 items (REV50-1 to REV50-7, in the TS engine) | with v0.9.x and v0.10.0 | rows 407, 412 (ASK 778) |
| TS v0.11.0 (NEW-TS2-1 to 6, NEW-TS1-10, REV50-6 CR4 guard) | 12-06 19:06 CST approval | Wall 14509; W4 read commit e4f6772e (Rev 45 v2 trims are defaults) |
| the_wall_manual v25 (Readable Markdown AAR standard) | audit 45749 | row 409 (ASK 779) |

The n8n flow at Revision 49 (Main `3bfffdc6`, Direct LLM Call `21648130`) stays live as the backup (rows 406, 410; Wall 14509).

## Parts

### 1. New part 19.0, "19. The TypeScript engine" (new)
- **Current text:** none.
- **Change:** a new section for the engine that now runs the debates. It covers the Vercel Pro project `truth-app-dashboard`, `debate-engine-ts` v0.11.0 (commit e4f6772e, deployment `dpl_5BG34VUYQrDzGXrW2Zhw6jmF9E65`, Node 24, maxDuration 800 s, `/api/debate/health`) and the mirror in `supabase/functions/debate-engine-ts/`. It describes the 27 stages and `stage_cursor`, `debate_checkpoints` (RLS, service_role only) and `odv1_chain_ts_step` (the pg_net relay that ends the Vercel HTTP 508 loops). It names the Drive helper and the root `vercel.json` guard. It gives the version history v0.9.0 to v0.11.0, one line each, and states which n8n parts still hold for the backup only. Each claim is read from the commit before drafting.
- **Source:** rows 403, 404, 405, 406, 410; Wall 14509.

### 2. Part 01.0, "1. What the engine is" (v513)
- **Current text:** "One n8n main flow, ORACLE_DEBATE_V1 (ODV1), workflow `moMxiV4Irg1uRBZN` (508 nodes) ... through five active sub-workflows ..."
- **Change:** the first bullet says the live engine is the TypeScript engine (section 19). The n8n flow at Revision 49 is the live backup. The rest of the manual describes the n8n flow unless a line says TypeScript.
- **Source:** rows 406, 410; Wall 14509.

### 3. Part 02.0, "2. Firing a run and reading it" (v537)
- **Current text:** "POST `https://<n8n host>/webhook/oracle-debate-v1` ..."; "Dashboard launcher: `dash_launch_odv1(...)` posts to the webhook"; "`dash_debaters()` lists 12 keys: claude, chatgpt, gemini, grok, mimo, opus, glm, qwen4max, spark, sol62, hydrogen and neon."
- **Change (live function read 12-07):** `dash_launch_odv1` reads the Vault secret `ts_engine_auth_token` and posts to `https://truth-app-dashboard.vercel.app/api/debate/start`. `dash_debaters()` lists 11 keys: minimax4, spark, opus, claude, sol, chatgpt, sol62, qwen4max, grok, argon, ergo. The run token is `ODV1-<base36>-<8>` (for example ODV1-mxcfzigv-32uyyl4x), not the n8n execution id. A run is done at `status = 'done'`, `stage_cursor = 'DONE'`. The webhook paragraph stays for the backup.
- **Source:** live `dash_launch_odv1` and `dash_debaters()`; rows 405, 410.

### 4. Part 03.0, "3. Request rules" (v538)
- **Current text:** "... a debater with no `family`; a debater of family `minimax`; ..."
- **Change:** Revision 48.1 lifts the MiniMax debater block (BB-6997) for `minimax4` (`minimax/minimax-m4`, OpenRouter, 131,072) only. `alt_minimax3`, `alt_minimax31` and `deepseek` are still refused. The TS intake rule is read and stated beside it.
- **Source:** row 393.

### 5. Part 04.0, "4. Seats, models, tokens, caching" (v522)
- **Current text:** "The enforcer model's calls are split and resent once when they fail ..." and the caching text.
- **Change:**
  - REV49-2: all 9 Direct LLM Call HTTP nodes retry (`retryOnFail` true, `maxTries` 3, `waitBetweenTries` 5000), with the fail-closed `TFAIL` lines (LIB 2477, 2643, 2785, 2789, 2816, 2845).
  - TS v0.11.0 NEW-TS2-5: two-message [system, user] prompts with shared prefixes (Enforcer and Reread 247,366 characters, Close Enforcer 229,762) for caching.
  - REV50-7: Grok 4.7 close-enforcer caching closed NO (2.68% and 3.33%).
- **Source:** row 397; Wall 14509; row 412.

### 6. Part 05.0, "5. What each seat is given" (v547)
- **Current text:** the Oracle guard texts end at Revision 46: "Init with Guards 42,190 to 43,217 characters."
- **Change:** add, Oracle (defender) only, each with its node and size:
  - REV47-4B: Acts 11:12 and 21:22; refuse the gloss "cohabit (conjugally)"; bar an unpressed 1 Corinthians 7:5; no "Sight 1829" leak.
  - REV47-WHOLE-SIGHT: "READ AND CONSUME EVERY SERVED SIGHT WHOLE."
  - Revision 48 package 5: "EVERY SERVED SIGHT AND HELD CONCLUSION WHOLE".
  - REV49-5: Init with Guards L32 hardening, challenger text byte-identical (rulings 382, 383).
  - REV50-6: defender polish.
  - TS v0.11.0: the CR4 no-new-verses guard.
- **Source:** rows 388, 392, 397, 410, 412; Wall 14509.

### 7. Part 06.0, "6. Rounds" (v548)
- **Current text:** "REQUIRED VERSES IN AN ANSWER BLOCK (Revision 46 ...)" and the D3 Build texts to Revision 46.
- **Change:**
  - REV47-4C: the narrowed Matthew 1:18 rule 3c predicate (list only).
  - Revision 48: stacked `### ANSWER:` carried to Build Save Body.
  - TS v0.11.0 NEW-TS2-1: `ROUND_D3B` reissues the whole round, and `guardRetryRoundReplacement` keeps a retry from replacing round 3's link answers (the loss in TS run 2).
  - The CR4 no-new-verses guard (Oracle only).
- **Source:** rows 388, 392, 412; Wall 14509.

### 8. Part 09.0, "9. Enforcers (part 1 of 9)" (v549)
- **Current text:** "Revision 46 K-SU is LIVE and K-SU-AC and K-FCR3 are TRIAL (LIB 514)"; the K-FCR3 row "(TRIAL, list only; ... Revision 46, Wall 14431 item 3b)".
- **Change:**
  - K-FCR3 is LIVE since Revision 48 (REV48-KFCR3-LIVE, LIB 514, 701, 1212, 1311, 2277).
  - REV49-1: the K-C already-broken check, plus the stale `drv_uncured=1` reconciliation (LIB 1252, 1709).
  - TS v0.10.0: the K cure chain (`core/panel_cure_audit.ts`).
  - TS v0.11.0 NEW-TS2-4: the strict `KJV_AUDIT_QUOTED_VERSE_RE` (K-KJV false rows 310 to 0).
- **Source:** rows 392, 397, 410; Wall 14509.

### 9. Parts 09.1, 09.2, 09.3, 09.6 (Enforcers 2, 3, 4 and 7; v546, v496, v542, v534)
- **Current text:** the entries for E-GATE, Send Back Build, E-ANS, pkgECF, `__ecC` (09.3), pkgTWC (09.2, 09.6), bnsRefuse2024 (09.6), pkgRCD (09.1).
- **Change:** one line on each entry the revision touched:
  - REV47-4A: the bold `**n.**` parser (LIB 2508, 2981) and the E-GATE B7 `live:false` guard.
  - REV47-BUG45685-3: Send Back Build 60-item cap, priority 5 same-verdict E-ANS, pkgGRT2 reserve.
  - REV48-NEW45733-2: `__ecC` scoped to stamped closing-contradiction lines (LIB 2918).
  - REV48-NEW45733-3: "RETRACTED: FORCED" parsed (`P.RETRACTED`, E-APPLY LIB 1424/1426, pkgECF LIB 2674).
  - REV48-BUG45606-2B: pkgRCD clears stale untagged premise cards at c=0 (LIB 1477).
  - REV48-NEW45733-1: the three-part closing-contradiction repair (CONFIRMED to REVERSED; Check C P8 run of 8 or more words; enforcer2 pkgTWC through Close Batch Primer).
  - REV49-4: same-verdict E-ANS DISAGREE suppressed (LIB 3420).
  - REV49-6: pkgRCD keystone sync (LIB 1478).
  - REV50-1: conditional bnsRefuse2024 and deduplicated E-GATE.
  - TS NEW-TS2-2: the b7SegClean and b7ChkTo multi-witness fix.
  - TS NEW-TS2-6: syncPostSendBackJudgmentLines.
  - TS NEW-TS2-3: the stage 15 JUDGE_ENFORCER on alternates (`seat_role='alternate'`).
- **Source:** rows 388, 392, 397, 407, 412; Wall 14509.

### 10. Part 09.8, "9. Enforcers (part 9 of 9)" (v550)
- **Current text:** it ends with the Revision 46 entry: "Scope: 9 engine nodes, 28 library lines ... Library sha c107b164cf2883bf, 3,953 lines. ... Status: live and UNEXERCISED until a run."
- **Change:** add entries for Revisions 47 v2, 48, 48.1 and 49 in the same form as Revision 46 (packages, scope, library sha, why, limits, status), with each revision's two-run close-out as Antigravity recorded it. Then add one line on Revision 50 pointing to section 19.
- **Source:** rows 388, 391, 392, 393, 395, 397, 399, 400, 401, 407, 408, 411, 412.

### 11. Part 10.0, "10. The panel" (v519)
- **Current text:** "The live order is the table `odv1_judge_order`; read it there." and the FAMILY RULE.
- **Change:**
  - Roster v18: panel sol, qwen4max, chatgpt; alternates sol62, ergo, spark, neon, minimax4, opus, sonnet, argon, grok. Argon and grok go last until their caching is fixed.
  - The operator's temporary rule on a three-family panel for cost ("for temp for cost purposes", 09:34 CST 12-06), as the TS intake applies it.
  - REV49-6: Panel Build L441 aligned to ASK 517.
  - TS NEW-TS2-3: alternates are enforced.
- **Source:** row 402; row 397; Wall 14509.

### 12. Parts 11.0, 11.1, 11.2, "11. Persistence and the column map" (v502, v551, v544)
- **Current text:** the RPC save path and the column map, n8n only.
- **Change:**
  - TS persistence: `stages_persist.ts`, `debate_checkpoints`, and enforcer rows with `seat_role`.
  - REV49-3: the L2C bare `ANSWER:` binding and sibling [L2] (LIB 125, 127, 159, 3568, 3574, 3575).
  - TS v0.11.0 NEW-TS1-10: top-level `debate_results.citation_block` is written (null in TS run 2).
  - v0.9.9: the debate_enforcer_log CHECK normalization.
- **Source:** rows 397, 406, 410; Wall 14509.

### 13. Part 12.0, "12. Citation check against the KJV" (v526)
- **Current text:** the n8n Quote Compare and citation_check text.
- **Change:**
  - TS v0.10.0 strict KJV citation_check: TS run 2 had 156 checked, 156 matches, 0 false non-matches, against 242 false in TS run 1.
  - The citation report goes in the judge prompts.
  - TS v0.11.0: the top-level citation_block.
- **Source:** row 410; Wall 14509; Wall 14524 (W3's figures).

### 14. Part 13.0, "13. Debate documents" (v520)
- **Current text:** "Format Markdown -> Plain Rule Lines -> Save to Drive (one `.md` file in the study folder ...)".
- **Change:** in the TS engine, the 14-section Markdown transcript goes to Drive through the n8n webhook helper `Upload Debate Transcript to Google Drive` (`GwgE7WR6538XvcUQ`, 7 nodes, header-auth credential). Section 14 cost parity holds (TS run 2 \$5.678084).
- **Source:** rows 404, 410.

### 15. Part 17.0 or 17.1, "17. Known open items" (v521, v527)
- **Current text:** no TS item.
- **Change:** add the open items, each marked "verify live":
  - Grok 4.7 and GPT-6.2 Sol caching (REV50-7, NO).
  - v0.9.4 to v0.9.8 deployed without per-build operator approval (Antigravity's own disclosure, Journal 2237).
  - TS run 2 items not yet exercised on v0.11.0.
  - REV49-7 (Argon Gemini cache), deferred.
- **Source:** rows 397, 406, 412.

### 16. Parts 14.0, 15.0, 16.0 (Regrade v476, Verifying a change v447, Troubleshooting v405) (W4 N2, Wall 14531)
- **14.0 Regrade:** no change unless the TS commit e4f6772e has a regrade path. It is read at drafting. If TS has none, one line: "Regrade runs on the n8n backup only."
- **15.0 Verifying a change:** change. For a TS change, the checks are:
  - `/api/debate/health` `service_version`;
  - the 43 of 43 runtime mirror parity between `supabase/functions/debate-engine-ts/` and `vercel-dashboard/lib/debate-engine-ts/`;
  - the `manifest_sha256_16`;
  - the Vercel deployment READY with rootDirectory `vercel-dashboard`.
  Source: rows 410; Wall 14509.
- **16.0 Troubleshooting:** change. TS symptoms to add:
  - a Vercel HTTP 508 loop: the step chain goes through `odv1_chain_ts_step`;
  - a run that stops short of `stage_cursor = 'DONE'`: read `debate_checkpoints`;
  - a missing Vault `ts_engine_auth_token`: `dash_launch_odv1` refuses with its message.
  Source: rows 403, 405; live `dash_launch_odv1`.

### Not an engine manual change
- the_wall_manual v25 (row 409) is the Wall manual, not the engine manual. No engine manual part names the AAR format, so no engine part changes for it.

## Order of drafting
1. 01.0 and the new 19.0.
2. 02.0.
3. 03.0.
4. 10.0.
5. 09.8.
6. 09.0.
7. 09.1 to 09.6.
8. 05.0.
9. 06.0.
10. 04.0.
11. 11.x.
12. 12.0.
13. 13.0.
14. 14.0 to 16.0.
15. 17.x.

Each draft is read against the live code or commit first (TS commit e4f6772e; n8n Main `3bfffdc6`), not from the ledger alone.
