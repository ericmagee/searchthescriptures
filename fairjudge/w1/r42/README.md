W1 grade inputs for Revision 42 (AG commit ad78680d).
- inputs_run_45137/: rebuilt from the record (debate_results id 6073b56b; 166 E-CLOSECON rows of debate_enforcer_log; judgment 1331 text). Copy to inputs/run_45137/ in a worktree of ad78680d to run candidate/rev42/test_rev42.js.
- w1_replay.js: copy into candidate/rev42/ of that worktree; replays the 18 CONFIRMED close-contradiction rows of run 45137 through base and candidate, plus a synthetic cross-link round-3 pair.
- mapchk.js: rebuilds every MAP entry and compiles every code node (node mapchk.js <workflow.json>, needs tools/libcore from the worktree path inside the script).
