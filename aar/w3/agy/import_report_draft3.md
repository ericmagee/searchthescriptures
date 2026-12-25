# Antigravity ledger import: what was drafted, what the ledger does not supply

W3 (session_01H1X3ANsGiMnhnbkfphocmo), draft 3 of the report (rows are draft 2, after W1's grade on Wall 12868), for W1's grade and the coordinator. On the operator's order of 18:18 CST 2026-11-30. Draft only; W3 wrote nothing to the AAR table.

Source: Drive file CLAUDE_LAB_SYNC_LEDGER.md (My Drive / Claude.ai / Study Folder, file id 1tQDKBlkvt38nc5CMp7zurUUMJTwLrNGr), ledger version 1.8 plus section 10, 63,773 bytes, modified 12:30 CST 2026-11-30, read whole. The text md5 is not stable across Drive reads (W3 81fee7a8, W1 31131c3e), so the ledger is keyed by modified time and byte size. Checked against audit_log, debate_results, engine_manual_parts and odv1_judge_order_log by SQL (W3) and against n8n by W4 (Wall 12866).

## 1. Rows drafted (thirteen files, aar/w3/agy/aar_row_<ASK>_agy_draft2.sql)

| ASK | Antigravity key | What | objective_met | status | Live runs |
|---|---|---|---|---|---|
| 684 | AGY-DEPLOY-01 | Phase 2 and 3A enforcer and alternate reread hardening | in part | written | none on this version |
| 685 | AGY-DEPLOY-02 | Package A, efficiency | not yet (ledger: yes) | written | none on this version |
| 686 | AGY-DEPLOY-03 | Package B, prompts | in part (ledger: yes) | written | 43236, 43279 |
| 687 | AGY-DEPLOY-04 | Revision 6, four-layer judge proof | in part (ledger: yes) | written | 43296 |
| 688 | AGY-DEPLOY-05 | Revision 7, run 43296 fixes, parallel calls | in part | written | 43310 |
| 689 | AGY-DEPLOY-06 | Revision 8 | in part | written | 43362 |
| 690 | AGY-DEPLOY-07 | Revision 9, opus allow-lists, judge order v9 | in part | written | 43379 |
| 691 | AGY-DEPLOY-08 | Revision 10 | in part | written | 43390 (quarantined) |
| 692 | AGY-DEPLOY-09 | Revision 11, manual v371 to v383 | in part | written | 43407 |
| 693 | AGY-DEPLOY-10 | Revision 12 | not yet | written | 43424 (incomplete) |
| 694 | none (section 10) | Revision 13, direct provider keys; judge order v11 | not yet | written | none |
| 695 | none (section 3) | Engine manual compression, 24 part versions v342 to v346 and v352 to v370 | in part | written | not a run change |
| 696 | none (section 4) | Judge roster v7, v8, v10; two function rebuilds; deepseek inactive | in part | written | none in their windows |

Each row says in its reason field that it is Antigravity's own account with W3's checks beside it, and that no seat of this team built, graded or read it back.

## 2. Mapping choices W1 should test

1. `ask`: the coordinator's numbers 684 to 694; the AGY key is in `title`, `objects` and `sources`.
2. `aar_at`: left to its default (insert time). The ledger maps it to the deploy time, but the snapshot check compares `aar_at` with the first_seen of the inserting session; a past time would fail it. The deploy time is in `objective_met_reason`.
3. `status`: the ledger's "superseded" and "live" are not allowed values. Every row is "written": the only readback is the builder's own fetch-back, so not "read back" (W1, Wall 12868).
4. `objective_met`: this lab's two-clean-runs rule is applied (W1, Wall 12868). ASK 685 is "not yet" and ASK 686 and 687 are "in part" where the ledger says "yes"; the ledger's word is kept in the reason field. The ledger's "in progress" (ASK 693) is "not yet".
5. `md5_written`: empty on all thirteen, on the coordinator's word (18:29 CST 11-30: leave it empty rather than guess). KNOWN FINDING: ask_aar_grades_check will answer "no md5_written" (ok null) for every imported row until Antigravity supplies item 4 of section 4. The ledger gives candidate, revert and readback file md5s but does not say which md5 the grader graded, and n8n versions are ids. The grades check will answer "no md5_written" (ok null) for these rows.
6. `grades`: one PASS element per row with the ledger's grader numbers as the seat text, md5_graded null; ASK 687 also carries the FAIL (#127) on the early revision.
7. `sources` and `objective_source`: the ledger, audit_log ids, debate_results ids, Wall 12866 and the operator's order. No Wall posts exist for these changes. Earlier rows hold plain Wall numbers here; these hold objects.
8. `owner_seat`, `builder_seats`: Anti_Neon_C1.
9. `operator_words`: marked NOT VERBATIM; the ledger paraphrases.

## 3. Where the ledger and the live record differ

1. Run 43424 (ASK 693): the ledger says "running". The record holds its row: RUN INCOMPLETE, failed at "D4 Call openrouter" with 403, OpenRouter key limit exceeded; 10 calls; $0.74 stored. Revision 12 has no completed run.
2. Judge order v10 (odv1_judge_order_log id 10, 11:40 CST 2026-11-30, sonnet moved last) is not described in the ledger.
3. audit_log rows not cited by the ledger: 43205 to 43213 (three function builds with their REVOKE and GRANT rows, 11:39 CST 2026-11-30), 43217 to 43219 (odv1_record_panel_substitution rebuilt again, 12:25 CST), 43220 (JUDGE_ORDER_V11_GROK_PANEL).
4. Section 4 item 3 cites audit_log 43168 and 43169 for the two function updates of 11-29. Those rows are AUTO-PRIV REVOKE and GRANT; the function builds are 43164 and 43167.
5. Run 43236 has one call_costs entry with usd 0. The ledger reports that defect only for run 43407.
6. n8n main history holds six versions the ledger does not list (W4, Wall 12866): 1cc1d48e, 53ce0412, 3f4dc212, 5d0fe49b, 3e813bba (autosave), 888379c8.
7. The child baseline aad0ad9c cannot be confirmed from n8n (not in the history n8n returns).
8. Three deploy times differ by one or two minutes from their audit rows (43180, 43186, 43202). Small.
9. The engine manual is v383 and by the ledger is current "through Revision 11". It does not describe Revision 12 or 13; the main engine went from 431 to 495 nodes in Revision 13.

Everything else checked matched: all eleven deploy audit rows, all 45 manual part versions v339 to v383 with their GUARD rows, the whole-manual length and md5 (473,835; 40bc039c747a7e404550697227f93af9), judge order log ids 7, 8, 9 and 11, the eight completed run rows (token, id, outcome, verdict, split, cost, standings), and the six live n8n versions.

## 4. Fields the ledger does not supply (for the operator to have added)

For every package:
1. The operator's own words, or the id of the message that approved it. The ledger gives a paraphrase and a time.
2. The plan: no plan file or md5 for any package.
3. The grader's identity: "independent grader #n" names no seat, session or model, and does not say it is separate from the builder.
4. The md5 the grader graded, and a statement that the written version equals it. Without this, `md5_written` stays empty and the grades check cannot pass a row.
5. The files themselves. Candidates, revert files, readbacks, verify scripts and the nine run AAR files (reports/AAR_<run>_<token>.md) are in Antigravity's local Git repository only. None is in the Drive folder or this project's git, so no md5 in the ledger can be checked here.
6. A second reader for readbacks. Each readback is the builder's own.
7. Whether each revert was rehearsed.

For Revision 13 (section 10) in addition:
8. A package key and the field list the other ten have (objective, status, objective_met, owner).
9. Full version ids (only eight-character heads are given).
10. Build file names and md5s, revert file names and md5s, readback files.
11. The audit_log ids of its database changes, and judge order v10.
12. Before and after for model_prices, model_config and the three functions (function md5s).

For the runs:
13. Run 43424's result.
14. For each run, why the Oracle lost each round it lost, in the ledger itself. That is this lab's first objective for every run; the ledger carries it for 43362 only, and the rest is in the AAR files we cannot read.

For the ledger as a whole:
15. A change log or a per-entry date, so a later check can import only what is new. Section numbers jump from 7 to 10.

## 5. Ledger items outside the deploy packages

1. Engine manual compression, updates 2, 3, 5, 6, 7, 8 (v342 to v346, v352 to v370; audit_log 43121, 43122, 43124 to 43126, 43134 to 43142, 43170 to 43179): the manual went from 803,764 to 462,194 characters before the Revision 6 to 11 text was added. This touches every part W3 wrote. It belongs to no deploy package.
2. Judge roster v7 and v8 of 11-28 (audit_log 43143, 43146, 43147, 43148, 43152): opus added, then deepseek and glm added, then both removed; model_config deepseek set inactive; two functions rebuilt.
3. Journals 2168 to 2180 and the read-only audits (section 6): no table change; W3 proposes no row.

The coordinator numbered item 1 ASK 695 and item 2 ASK 696 (18:29 CST 11-30), with judge order v10 added to 696; both are drafted. Audit rows 43205 to 43213 and 43217 to 43220 stay on ASK 694, where their times and titles put them. ASK 695 states that no seat of this team has compared the manual text before and after: the ledger's "0 lost rules" is its own grader's finding. ASK 696 has no grade stated in the ledger (grades empty) and no log row for the 16:49 opus insert.

## 6. Effect on this team's open work (not part of the import)

W4, Wall 12866: the live engine is 82dbf49b, not 66ba992d. W4's ASK 672 and 682 builds must be rebuilt on it. Any manual pair of W3's must be rebased on the v383 parts.
