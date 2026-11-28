# Package A (`PHASE4-EFFICIENCY`) & Package B (`PHASE3B-PROMPTS`) — Body Law §0 Engine Manual Updates (Local Staging Only)

> [!IMPORTANT]
> **Zero DB writes.** Targets only canonical homes outside `11.0`, `11.1`, and `11.2` (`04.0`, `09.1`, `09.3`, `09.6`, `15.0`), verified against `inputs/manual_all_v341/` (`_toc.json`), `inputs/operational_doc_v148.md`, and `candidate/wf_main_phase4_3b_candidate.json`.
> **Body Law §0 compliance:** LF-only (`\n`), zero em dashes (`\u2014`), zero operator personal name, zero provenance/author/date/hand tags, one canonical home per rule (`§0(5)`).

---

## 1. Canonical Home & Patch Summary

| Patch ID | Package | Part | `base_version` | `base_md5` | `base_chars` -> `new_chars` (`delta`) | `new_md5` | Canonical Rule Scope |
|---|---|---|---|---|---|---|---|
| `PKG-A-2A-2B-15.0` | Package A (`2A + 2B`) | `15.0` | `337` | `aa78cb6c9c96aab1eba5ab8d73b7d97f` | `7045 -> 7755` (`+710`) | `5d4f5ab93d20e4f6e523aa9db6b69c28` | `Shared Library` `/*MIDX*/` + `/*LIDX*/` selective slicing (`95` main / `134` sites, `16` child / `16` sites), `tools/repack_lib.js`/`unpack_lib.js`, `18` three-copy library nodes (`+Reread Build/Record`) |
| `PKG-A-2B-09.6` | Package A (`2B`) | `09.6` | `316` | `8f2883647c226c150cff0cef64abe370` | `41455 -> 41549` (`+94`) | `b2a59dfa51dfafd6940c4a71eb3198a5` | Child `MqQHRl7mQQ0z8QdT` library reader count `14 -> 16` (`+R2 Alt Reread Build/Record`), pointer to `§15` |
| `PKG-A-2B-2C-AND-PKG-B-1B-09.3` | Package A (`2B + 2C`) + Package B (`1B`) | `09.3` | `290` | `bbb2c170de7976a6d7161f44d01c2774` | `38816 -> 39826` (`+1010`) | `f25ce0d00261c4b76fd6d0be86bc22dd` | `Second reading (E-REREAD)` 6-node stub consolidation (`2B`) + per-call `POINTS AT ISSUE` & `THE FIRST READING` hygiene (`1B`) + `Assume Check Build` single-pass `vp4Round(t)` (`2C`) |
| `PKG-B-1A-1C-09.1` | Package B (`1A + 1C`) | `09.1` | `333` | `38c2ebc14b1127788728d1c60f388fdd` | `47479 -> 49576` (`+2097`) | `bf1da61d6714022d292db43a3d8422` | `BIDIRECTIONAL TWO-SAMPLE E-ANS CHECK (pkgES2)` (`1C`) + symmetric Commitment 8 (Isaiah 28:10) fact test in `RULE E-ANS` with `ESR_BASE=9292` (`1A`) |
| `PKG-B-1C-PTR-04.0` | Package B (`1C` ptr) | `04.0` | `291` | `a83461e80078dd7c8262c33737688362` | `14932 -> 15160` (`+228`) | `5d256be9e266ecb03c24a8937a298386` | Update `pkgERC` note so `Retry Needed?[1] -> Resend Build` points to `§9` `pkgES2` on Judge Enforcer paths |

**Net delta across all 5 parts:** `+4,139` chars (`149,727 -> 153,866` chars). Zero duplicate prose; every changeable value keeps a single canonical home.

---

## 2. Exact `{part, base_version, base_md5, old, new}` Patch Specifications

Machine-applicable JSON payload: [`candidate/manual_pkgAB_patches.json`](file:///C:/Users/ericm/My%20Drive/Claude.ai/Debate_Engine/candidate/manual_pkgAB_patches.json).

### 2.1 Part `15.0` (`base_version: 337`, `base_md5: aa78cb6c9c96aab1eba5ab8d73b7d97f`)
- **OLD (1 match):**
```markdown
  - THE SHARED LIBRARY (stub form 3): the Shared Library node holds the shared lines once (/*LIB*/) and, for each library node by name, its line list, own lines and source length (/*MAP*/). A library node's stub reads its entry by name, rebuilds its source, checks the length and runs it. A stub changes only when the nodes it reads change; every other library change is a change to the Shared Library node alone. Packing: gate/pack.cjs, form set by gate/STUBV.
  - Library nodes include the 12 three-copy nodes Send Back Build, Send Back Record, Judge Enforcer Build, Judge Enforcer Record, each with its Alt and R2 Alt copy; each rebuilds its former code byte for byte. A change to any library node is made in the Shared Library sources and repacked.
```
- **NEW:**
```markdown
  - THE SHARED LIBRARY (stub form 3, selective indexed slicing): the Shared Library node holds the shared lines once (/*LIB*/), each library node's line list, own lines and source length (/*MAP*/), and after /*END*/ two byte-offset indexes: /*MIDX*/ (tab-delimited node MAP byte offsets) and /*LIDX*/ (fixed 12-character base36 start/end byte offsets per /*LIB*/ line). Each loader stub (95 main nodes across 134 sites; 16 child nodes in MqQHRl7mQQ0z8QdT across 16 sites) slices and parses only its own /*MAP*/ entry and deduplicated /*LIB*/ lines, checks the rebuilt byte length, and runs in an isolated new Function scope. Library Check, Library Sha (ASK 422a), and child Library Check (ASK 422a) still hash the parsed /*LIB*/ and /*MAP*/ (excluding __MAPEXTRA422). A stub changes only when the nodes it reads change; every other library change is a change to the Shared Library node alone. Packing and verification: tools/repack_lib.js writes /*MIDX*/ and /*LIDX*/, refreshes the header, and rebuilds stubs; tools/unpack_lib.js verifies V1-V5 and V1b byte offsets.
  - Library nodes include the 18 three-copy nodes Send Back Build, Send Back Record, Judge Enforcer Build, Judge Enforcer Record, Reread Build, and Reread Record, each with its Alt and R2 Alt copy (with ASK 456 if(false){...} node-read declarations on line 1 of each stub); each rebuilds its source byte for byte. A change to any library node is made in the Shared Library sources and repacked.
```

### 2.2 Part `09.6` (`base_version: 316`, `base_md5: 8f2883647c226c150cff0cef64abe370`)
- **OLD (1 match):**
```markdown
The child's 14 library readers (R2 Alternate Build, R2 Alternate Merge Seat, R2 Alt Judge Enforcer Build, R2 Alt Judge Enforcer Record, R2 Alt Send Back Build, R2 Alt Send Back Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alt Late Gate Build, R2 Alt Judge Enforcer Retry Build, R2 Alternate Payloads, R2 Alternate Cure Build, R2 Alternate Cure Normalize and R2 Alternate Merge) read the text from the output of "Alternate Pass In" (pass.lib).
```
- **NEW:**
```markdown
The child's 16 library readers (R2 Alternate Build, R2 Alternate Merge Seat, R2 Alt Judge Enforcer Build, R2 Alt Judge Enforcer Record, R2 Alt Send Back Build, R2 Alt Send Back Record, R2 Alt Reread Build, R2 Alt Reread Record, R2 Alt Gate Build, R2 Alt Gate Record, R2 Alt Late Gate Build, R2 Alt Judge Enforcer Retry Build, R2 Alternate Payloads, R2 Alternate Cure Build, R2 Alternate Cure Normalize and R2 Alternate Merge) read the text from the output of "Alternate Pass In" (pass.lib); see section 15 for /*MIDX*///*LIDX*/ stub loading.
```

### 2.3 Part `09.3` (`base_version: 290`, `base_md5: bbb2c170de7976a6d7161f44d01c2774`)
- **Edit 1 — OLD (1 match):**
```markdown
    - **Second reading (E-REREAD):** Send Back Record -> Reread Build -> Reread Needed? -> Reread Call deepseek -> Reread Record -> Gate Build (the same four nodes on the Alt and R2 Alt paths).
      - Asked: each replaced line whose send-back reason opens "(right:" and whose answer is CHANGE. One DeepSeek call, with the first call's rules and ITEM block and the replaced line.
```
- **Edit 1 — NEW:**
```markdown
    - **Second reading (E-REREAD):** Send Back Record -> Reread Build -> Reread Needed? -> Reread Call openrouter -> Reread Record -> Gate Build (the same pattern on the Alt and R2 Alt paths). All six Build and Record nodes are Shared Library form-3 stubs (sharing LIB lines for Reread Build and Reread Record, with ASK 456 if(false){...} declarations on line 1).
      - Asked: each replaced line whose send-back reason opens "(right:" and whose answer is CHANGE. One enforcer call, with the first call's rules and ITEM block and the replaced line. Reread Build strips any "THE JUDGES' OWN POINTS AT ISSUE ENTRIES FOR THE PAIRS IN THIS CALL..." tail from call 0's rules header, harvests POINTS AT ISSUE entries across all Judge Enforcer Build calls keyed by item id, and attaches deduped entries only for the item ids present in each Reread call (keeping the ASK 516b "[THE ROUNDS IN FULL: ...]" line intact whether PS is empty or non-empty). HEAD directs reading the replaced line against the first reading's defect, and when x.reason is non-empty after trim, "THE FIRST READING OF <id> (sent to the judge at the send-back): <reason>" stands directly above "THE REPLACED LINE of <id>" (omitted when null or blank).
```
- **Edit 2 — OLD (1 match):**
```markdown
    - Limits: option (b) (a judge's own ASSUMES clause as the source) is withdrawn; it would pass pkgBKC's two-word test by construction. A narrowed link whose round 2 quote is new (37281 D4) gains nothing, so its assumption is still not tested. For a round 1 premise in "The defender wrote:" form the first quote of 12 or more characters before ASSUMES is taken; a premise that quotes a verse first would key on the verse (not measured). The DeepSeek call and Assume Check Record are not replayed; whether E-ASSUME returns BOTH NOT STATED is a model output. Live and UNEXERCISED.
```
- **Edit 2 — NEW:**
```markdown
    - Limits: option (b) (a judge's own ASSUMES clause as the source) is withdrawn; it would pass pkgBKC's two-word test by construction. A narrowed link whose round 2 quote is new (37281 D4) gains nothing, so its assumption is still not tested. For a round 1 premise in "The defender wrote:" form the first quote of 12 or more characters before ASSUMES is taken; a premise that quotes a verse first would key on the verse (not measured). Assume Check Build parses each round's UNSUPPORTED-L4 PREMISES list once through cached vp4Round(t) shared by vp4All and vp4List (leaving vp525R2 STEP: parsing untouched with identical outputs). The enforcer call and Assume Check Record are not replayed; whether E-ASSUME returns BOTH NOT STATED is a model output.
```

### 2.4 Part `09.1` (`base_version: 333`, `base_md5: 38c2ebc14b1127788728d1c60f388fdd`)
- **OLD (1 match):**
```markdown
  - Limits: see section 17. Resend Call copies retryOnFail with continueRegularOutput, so its own n8n retry does not fire either and the one resend is the only retry; a resend that aborts again costs up to 15 more minutes for nothing. Routing is simulated offline; a stored early reply that is an error fails that seat (as live). Only a live run shows the new nodes ran. The first-run check is in the grade plan (section 42).
- WHAT DEEPSEEK IS GIVEN AND HOW ITS LINES ARE READ: each E-ANS and E-HOLD item carries THE ANSWER IN FULL, read from the answering round (the pressed verse's line and every line under it, including the MEANS-header form `**MEANS [CR3] P5.4: "<press meaning>"**`), and the rule says the answer is all of it.
```
- **NEW:**
```markdown
  - Limits: see section 17. Resend Call copies retryOnFail with continueRegularOutput, so its own n8n retry does not fire either and the one resend is the only retry; a resend that aborts again costs up to 15 more minutes for nothing. Routing is simulated offline; a stored early reply that is an error fails that seat (as live). Only a live run shows the new nodes ran.
- BIDIRECTIONAL TWO-SAMPLE E-ANS CHECK (pkgES2; Judge Enforcer, Alt Judge Enforcer and R2 Alt Judge Enforcer; Retry Needed?[1] -> Resend Build -> Resend Needed? -> Resend Call openrouter -> Record):
  - Dispatch (the three Judge Enforcer Resend Build nodes, with ASK 456 if(false){...} declarations): preserves existing pkgERC failed retry-half resends (ers_k), parses Sample 1 replies (including any executed Retry Call openrouter halves, with __eplSame and __sk seat-order support), collects every bidirectional E-ANS DISAGREE where (grade is MEETS and right is MISSES) or (grade is MISSES/FAILS and right is MEETS), strips any POINTS AT ISSUE tail from hdr0, groups by ITEM B<n> (CALL_CHARS=40000), preserves the ASK 516b rounds line, and emits ers_resend:true, ers_s2:true requests.
  - Adjudication (Shared Library Judge Enforcer Record, Alt and R2 Alt): loads Sample 2 independently of Retry Call openrouter execution (filtering retry resends by ers_resend && !ers_s2 && ers_k !== undefined) and parses Sample 2 with __V2 (respecting __eplOK, __sk, and existing pkgETC/pkgEAW/pkgEAX holds). On Sample 2 confirmation (DISAGREE with the same right grade), keeps ENFORCER DISAGREE and appends "[pkgES2 second sample confirmed DISAGREE (right: <grade>): ...]". On Sample 2 disagreement, suppresses the push to "ENFORCER HELD (pkgES2, RECORD-ONLY, not sent: second sample read ...)" with cure_status null (0 send-backs, 0 drv_uncured). On Sample 2 error, timeout, finish_reason length, empty content or NO VERDICT, falls back safely to Sample 1 with "[pkgES2 second sample unavailable: ...; sample 1 stands]". Records es2 counts (calls, asked, confirmed, held, fallback, errors) in enf428.
- WHAT THE ENFORCER IS GIVEN AND HOW ITS LINES ARE READ: each E-ANS and E-HOLD item carries THE ANSWER IN FULL, read from the answering round (the pressed verse's line and every line under it, including the MEANS-header form `**MEANS [CR3] P5.4: "<press meaning>"**`), and the rule says the answer is all of it. In Judge Enforcer Build, Alt Judge Enforcer Build and R2 Alt Judge Enforcer Build (Shared Library), RULE E-ANS carries the symmetric Commitment 8 (Isaiah 28:10) fact test (ESR_BASE=9292): when a judge grades an answer MISSES and names a fact that the quoted rows, read together, do not give, the enforcer DISAGREEs with RIGHT: MEETS only if it quotes in its reason the rows in the item that state or give that fact, and otherwise AGREEs with RIGHT: MISSES.
```

### 2.5 Part `04.0` (`base_version: 291`, `base_md5: a83461e80078dd7c8262c33737688362`)
- **OLD (1 match):**
```markdown
ers_why is "no choices", "empty content" or "empty content (finish_reason length)". Record nodes, library and wiring unchanged.
```
- **NEW:**
```markdown
ers_why is "no choices", "empty content" or "empty content (finish_reason length)". On the Enforcer path, Record, library and wiring are unchanged; on the three Judge Enforcer paths (panel, Alt, R2 Alt), Retry Needed? branch 1 routes through Resend Build for bidirectional two-sample E-ANS checks (section 9, BIDIRECTIONAL TWO-SAMPLE E-ANS CHECK, pkgES2).
```

---

## 3. Verification & Apply Instructions

1. **Automated pointer & library check (`tools/verify_manual_pointers.py` on patched temp copy of `inputs/manual_all_v341/` + `candidate/wf_main_phase4_3b_candidate.json`):**
   - `ok: true`, `engine_manual_parts_count: 31`, `pointer_findings_count: 0`.
   - `library_integrity.ok: true` (`header_sha: 79bfc276fca02551`, `header_lines: 3946`, `map_entries: 82`).
   - Hygiene checks: `0` CRLF, `0` em dashes (`\u2014`), `0` operator personal name occurrences, `0` provenance tags.
2. **Apply sequence for `@coordinator` (Step `1`):**
   - Verify live `version` and `md5(content)` on `04.0`, `09.1`, `09.3`, `09.6`, `15.0` before calling `engine_manual_part_apply` (Package A parts `15.0`, `09.6`, `09.3` apply immediately since Package A is already live; Package B `09.3` / `09.1` / `04.0` apply alongside Package B live publish).
