# Package A (PHASE4-EFFICIENCY: 2A + 2B + 2C) Offline Replay Report

**Controls: 18/18 passed; Gates: 7/7 held.**

Base: `wf_main_live_draft_90b28664.json` (`ccbcaf6867b9e232`), child `wf_child_live_draft_90938225.json` (`72125388fdc23414`).
Candidate: `wf_main_phase4_eff_candidate.json` (`4c0bdef96616288b`), child `wf_child_phase4_eff_candidate.json` (`21bc7010140e22aa`).

## 1. Gates

| gate | held | detail |
|---|---|---|
| 1. Unpack & verify candidate main (V1-V5, V1b /*MIDX*//*LIDX*/) passes ok:true | YES | {"V1_roundtrip_bytes_identical":true,"V1b_idx_matches_exact_offsets":true,"V2_header_sha_matches":true,"V2b_header_linecount_matches":true,"V3_all_map_entries_rebuild_to_n":true,"V4a_all_map_sources_compile":true,"V4b_all_code_nodes_compile":true,"V5_all_stubs_rebuild":true} |
| 1. Unpack & verify candidate child (V4b, V5, indexed rebuild) passes ok:true | YES | {"V4b_all_code_nodes_compile":true,"V5_all_stubs_rebuild":true} |
| 1. Package A efficiency transforms actually applied (Shared Library has /*MIDX*//*LIDX*/, 6 Reread nodes are stubs, all loader sites indexed) | YES | lib_lines=3946 map=82 |
| 1. ASK 445 revert restores 100% byte-identical workflow objects for BOTH main and child | YES | main reverted=97 nodes (true), child reverted=16 nodes (true) |
| 1. headerParameters preserved cleanly (61/61 main, child unchanged) | YES | main=61 child=4 |
| 1. LIB[0..3909] byte-identical, child non-target Reread Record untouched, zero DG/corpus/doctrine (Rulings 382/383) | YES | libSame=true childRR=true guardHits=0 |
| 5. Phase 2 replay on Package A exits 0 with 61/61 controls, 29/29 gates, and identical sections to graded PHASE2-CANDIDATE rev 2 | YES | {"exit":0,"summary":{"controls":61,"controls_passed":61,"gates":29,"gates_passed":29},"sectionsIdentical":true} |

## 2. Benchmark (`2A` Selective Index vs Full Parse)

| metric | value |
|---|---|
| live_bytes_per_site | 1306276 |
| live_sites | 144 |
| live_total_parsed_bytes | 188103744 |
| main_130_live_bytes | 169815880 |
| main_130_cand_bytes | 8730457 |
| main_130_reduction_pct | 94.86 |
| child_14_live_bytes | 18287864 |
| child_14_cand_bytes | 3007519 |
| cand_sites_preexisting | 144 |
| cand_total_parsed_bytes_preexisting | 11737976 |
| cand_reduction_pct_preexisting | 93.76 |
| cand_sites_all_including_2B | 150 |
| cand_total_parsed_bytes_all | 11770502 |
| cand_min_bytes | 1204 |
| cand_median_bytes | 17244 |
| cand_max_bytes | 420794 |
| wall_ms_base_144_sites | 241.43 |
| wall_ms_cand_all_sites | 158.47 |

## 3. Single-Pass Parsing (`2C` Assume Check Build)

Parse calls across 5 runs: base `24` -> candidate `15` (`base`: `{"41822":4,"42071":5,"42373":5,"42528":5,"43103":5}`, `cand`: `{"41822":3,"42071":3,"42373":3,"42528":3,"43103":3}`).

| run | zero-diff | premises | presses | prompt_sha256 |
|---|---|---|---|---|
| ODV1-43103-gkg7el4e | YES | 12 | 23 | 5bc680bfe8828e00 |
| ODV1-42528-dqwbcshc | YES | 7 | 46 | 723a94f4adcb3ad1 |
| ODV1-42373-tg0w4edj | YES | 15 | 60 | ff7e92d22372c935 |
| ODV1-42071-uclot7fi | YES | 10 | 30 | b2050bcdeb54d0ad |
| ODV1-41822-nnfywk74 | YES | 6 | 37 | 9c9055a1909b7490 |

## 4. Controls

| item | control | pass | detail |
|---|---|---|---|
| 2A | P Library Check, Library Sha (ASK 422a), and child Library Check (ASK 422a) pass with matching SHAs (same:true, pass.lib stripped) | PASS | {"lib422":"29d1bcf0f80f102c","map422":"218b849e8b3eb4eb","child":{"engine":"29d1bcf0f80f102c","child":"29d1bcf0f80f102c","engine_map":"218b849e8b3eb4eb","child_map":"218b849e8b3eb4eb","same":true}} |
| 2A | P every loader site (150 total: 134 main + 16 child) executes in fresh isolated scope and rebuilds 100% byte-identical MAP source vs C.rebuild | PASS | 150 indexed sites; issues: none |
| 2A | P every non-2B MAP key across 76 original MAP entries produces 100% byte-identical source between live 90b28664 and candidate | PASS | 76/76 identical |
| 2A | P benchmark shows >90% parsed JSON byte reduction (93.76% saved; 188103744 B -> 11737976 B) | PASS | {"live_bytes_per_site":1306276,"live_sites":144,"live_total_parsed_bytes":188103744,"main_130_live_bytes":169815880,"main_130_cand_bytes":8730457,"main_130_reduction_pct":94.86,"child_14_live_bytes":18287864,"child_14_cand_bytes":3007519,"cand_sites_preexistin |
| 2A | P isolated execution without globalThis works for helper-returning Form B modules (REFP, __RL, POSTURE Accept Build) | PASS | Init with Guards:REFP=8333; Enforcer Build:__RL=16453; Accept Build:POSTURE Accept Build=19011 |
| 2A | N 1-byte tamper in /*LIB*/ text fails closed in main Library Check (pkgLIB2) and child Library Check (pkgLIB1) | PASS | pkgLIB2: Shared Library text sha 09d9efbf74b44961 differs from its header sha 29d1bcf0f80f102c \| pkgLIB1: the library text received differs from the engine library, engine lib 29d1bcf0f80f102c map 218b849e8b3eb4eb, received lib 09d9efbf74b44961 map 218b849e8b3 |
| 2A | N 1-byte tamper in ASK 661 header fails closed (pkgLIB2) | PASS | pkgLIB2: Shared Library text sha 29d1bcf0f80f102c differs from its header sha 09d1bcf0f80f102c |
| 2A | N 1-byte /*LIDX*/ slice tamper and missing /*MIDX*/ both fail closed in stub (pkgLIB:) | PASS | pkgLIB: bad slice 3559 \| pkgLIB: the Shared Library holds no entry for Judge Enforcer Build |
| 2B | P all 6 Reread Build/Record nodes are stubs whose rebuilt sources match live 90b28664/90938225 byte-for-byte | PASS | Reread Build(exact=true,missing456=none); Alt Reread Build(exact=true,missing456=none); R2 Alt Reread Build(exact=true,missing456=none); Reread Record(exact=true,missing456=none); Alt Reread Record(exact=true,missing456=none); R2 Alt Reread Record(exact=true,m |
| 2B | P ASK 456 Read-Line Gate: all 6 Reread stubs literally declare every $() node read in if(false){...} (+ Alternate Pass In in child) | PASS | Reread Build(exact=true,missing456=none); Alt Reread Build(exact=true,missing456=none); R2 Alt Reread Build(exact=true,missing456=none); Reread Record(exact=true,missing456=none); Alt Reread Record(exact=true,missing456=none); R2 Alt Reread Record(exact=true,m |
| 2B | P __MAPEXTRA422 unchanged and child Library Check (ASK 422a) reports same:true with 82 total MAP entries | PASS | map_entries=82 child_same=true |
| 2B | P Reread Record / Alt Reread Record / R2 Alt Reread Record produce 100% byte-identical runtime output (0 diffs across 101/101 rows, main & child) | PASS | rows=101 diffs=none |
| 2B | P Reread Build / Alt Reread Build / R2 Alt Reread Build stubs produce 100% byte-identical JSON output (including prompts & from) | PASS | main=true alt=true r2=true |
| 2C | P Assume Check Build produces 100% byte-identical output across all 5 stored runs (prem, presses, press_vq, prompt_sha256) | PASS | 43103:OK(12p) 42528:OK(7p) 42373:OK(15p) 42071:OK(10p) 41822:OK(6p) |
| 2C | P edge cases (NULL, empty, missing heading, duplicate heading + GR1 carry-forward + no ASSUMES + STEP:) produce 100% byte-identical output | PASS | NULL Final Output=true; Empty rounds=true; No UNSUPPORTED-L4 heading=true; Duplicate UNSUPPORTED-L4 heading + # markdown items=true |
| 2C | P single-pass parse benchmark reduces UNSUPPORTED-L4 PREMISES transcript parses across 5 runs (24 -> 15, <= 4/run including vp525R2) | PASS | base={"tot":24,"perRun":{"41822":4,"42071":5,"42373":5,"42528":5,"43103":5}} \| cand={"tot":15,"perRun":{"41822":3,"42071":3,"42373":3,"42528":3,"43103":3}} |
| 3A | P Phase 3A Panel Check (http_status + timeout + LIB[3562] dlu523RR) zero-regression | PASS | pcNodeEq=true 403=refused/403 ETIMEDOUT=timeout |
| 42373 | P clean run 42373 Assume Check & Reread behavior preserved 100% identically live vs candidate | PASS | {"run":"ODV1-42373-tg0w4edj","equal":true,"prem_count":15,"presses_count":60,"prompt_sha256":"ff7e92d22372c935716e86f0a383dc8d5132bfd8c455370cf5d22021f09174a9"} |
