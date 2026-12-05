# W1 grade of Antigravity Revision 45, Trims A-D (Wall 14384, commit 780df108)

Base: live Main 4b6f15e3 (n8n history head, read 12-05 10:1x CST) = live_snapshots/wf_main_rev44_readback.json.
Diff (my script): 508 nodes both; connections identical; 13 nodes changed, all `parameters` only:
Init Seats, Panel Cure Needed?, Enforcer Build, C1B, D2B, C2B, D3B, C3B, D4B, C4B Build, Shared Library, Close Enforcer Build, Assume Check Record.
Library: 3,953 lines both; changed LIB lines exactly [514,1036,1056,1956,1957,2000,2002,2215,2237,2244,2784,2788,2803,2929,2947,3208,3249,3333,3339,3340,3344,3564,3565];
sha16 of JSON.stringify(LIB) = bf39932f99f46a2c = header.
tools/unpack_lib.js --check: candidate V1..V5 true; base true; Child 5e17ecd9 with candidate lib V4b, V5 true.
Every MAP module that uses enfLive after the change also defines it (16 modules counted).
AG suite verify_rev45_trims.js: 102/102 PASS, only after supplying inputs/run_45270/enforcer_log.json,
which is NOT in git at 780df108 (ENOENT); copied from candidate/rev43/fixtures/run_45270/enforcer_log.json (md5 e52c43f7).

## Findings
F1 (Trim B, blocking). The skip returns before any closing-contradiction work. Close Enforcer Record line 44
returns cec.confirmed = []. cecBroken2024 (LIB 1306) reads only Close Enforcer Record cec.confirmed and
Judge Contradiction Record jcc.confirmed (regrade only). BUG-45137-3 (Close Enforcer Record lines 96, 98)
is a filter that rejects LLM CONFIRMED rows; it finds nothing by itself. So under Trim B no closing
contradiction (ruling 427, the reversed-reading finder) is ever counted on a fresh run. The skip text
"deterministic Close Enforcer active" and the AAR 45417 basis "deterministic REV43-BUG45137-3 handles closing
contradictions at $0" are not what the code does.
Measured, last 24 runs (11-23 to 12-05): CLOSE-CONTRADICTION breaks counted in seats' recompute in 4 runs
(41736: 3 seats; 42071: 2; 43362: 2; 45137: 3). In 45137, chatgpt judgment 1331 went from
"HELD ... RESULT DEFENDER WINS" to "BROKEN ... RESULT UNDERDETERMINED" on them. Some 45137 confirmations were
the false ones BUG-45137-3 now rejects; how many of the 10 would survive it is NOT CHECKED.
The operator approved the trims on the stated basis; the basis is false, so this goes to the operator
before publish (his standing word: if there is a problem with anything he approved, stop and tell him).

F2 (inputs in git). inputs/run_45270/enforcer_log.json is read by verify_rev45_trims.js and is not in the commit.

## Notes (not blocking)
N1 (Trim A, verdict path). A cure reply can change a seat's result (cureRecompute LIB 1310: RESTATED,
RETRACTED, CORRECTED COUNT), not only remove a seat. Seven recent RETRACTED recomputes (42373, 42528, 43103,
43390, 43759, 44109, 44708) each had a LIVE K-G4 or K-G7 item cured on the same link, so their batches would
still be asked; that the same retraction would still come is NOT CHECKED. "Zero seat-removal effect" holds;
"zero verdict effect" is not shown.
N2. Rev 44 suite on the Rev 45 candidate (AG 67/68): NOT CHECKED by me.
N3. Operator quote "i approve all 4 recommendations" (09:10 CST): NOT CHECKED by me against his own words.

Trims A, C, D: code matches the description; flags default false; legacy restored by flag. PASS on code.
