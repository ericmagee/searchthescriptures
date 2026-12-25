# W1 grade of Revision 43 candidate (AG Wall 14272, commit 3608defe)

Run from a git worktree of 3608defe (antigravity-sync), with this folder copied to `fairjudge_w1/` at the worktree root
and `inputs/run_45270/` copied to `inputs/run_45270/`. Base = live_snapshots/wf_main_rev42_readback.json (versionId 34a54d7c = live).
Run 45137 inputs: fairjudge/w1/r42/inputs_run_45137. Run 45081 inputs: in AG's tree.

- w1_replay_r43.js: bug45137_3 Checks A/B on run 45137 stored CONFIRMED rows (18), run 45081 R3 cross-link pairs, NARROWED heading.
- l2c_r43.js: bug45270_4 L2C binding, base vs candidate, runs 45270/45137/45081 (out/l2chg.json = the 59 changed run 45270 tags).
- l2c_r43_txt.js: tag text of the newly found tag-words.
- l2c_r43_split.js: candidate L2C Citation Scan (LIB 3574) vs L2C Extract (LIB 126) bindings.
- out/pairs.txt: kjv_word_map (strongs, verse) pairs for every candidate verse (SQL in the grade post).
- cs_r43.js: bug45270_6 Citation Scan items removed on run 45270.
- mapchk.js: all MAP entries rebuild + compile, all code nodes compile.
