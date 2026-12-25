import hashlib
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_15.0_baseline_v347.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest()=='5d4f5ab93d20e4f6e523aa9db6b69c28' and len(B)==7755
b=B.split('\n')   # b[0]=='' and b[15]=='' (the stored text opens and ends with a line break); b[1] is the heading
assert len(b)==16 and b[0]=='' and b[15]==''
changed=set()
def add(k,s): b[k]+=s; changed.add(k)
# W4 Wall 13525 F1..F9 (W1 PASS Wall 13526); W1 Wall 13524 G1..G5
HEAD=('- HOW TO READ THIS PART: counts and the places of tools are those at each write; where one is known to have changed, what stands today is said beside it. '
 'The tools named below with `gate/`, `tools/gate.cjs`, `tools/exercise.cjs` and `a417_w2/` stand in the repository under `prototypes/posture_e/wall2024/`. '
 'Revisions 17 and 18 of the engine were built and checked with another set of tools, on the branch `antigravity-sync`: `tools/repack_lib.js`, `tools/unpack_lib.js`, `tools/deploy_n8n.py`, `tools/verify_manual_pointers.py`, `verify_rev17_stacked.js`, `verify_rev18.js` and `replay_f7_44109_43866.js`.')
add(3,' Today `gate/replay.cjs`, `gate/pack.cjs`, `gate/src.cjs` and `gate/cases/` stand in the repository; `VARIANTS.txt` does not; `/mnt/project-files/wall2024/inputs/` is empty, so no saved node outputs stand there. The build tree of Revisions 17 and 18 neither names nor calls the replay gate.')
add(4,' Today `tools/gate.cjs` also exits 2 on bad arguments and 6 on a comment in a changed Code node. The build tree of Revisions 17 and 18 neither names nor calls `gate.cjs`, `exercise.cjs` or the registry; whether any other write since has used them is not checked.')
add(5,' Today the last check is not met: `$(n)` over an array of literal names stands in 20 main nodes and in the Shared Library, `$(xn)` in Early Alternate Build, `$(rrName)` in the Shared Library, and `$(String())` inside the `if(false)` declaration of 26 stubs. Which of these the task runner treats as computed is not checked.')
add(6,' Today it still does; it raises only when the payload is not an object, has no topic of 3 characters or more, has no engine, or carries no key that is a column.')
add(7,' Today the single judge is not reached in a run: none of the 15 `debate_results` rows written since 11-25 holds a single judge field.')
add(10,' Today the counts are 107 main nodes across 153 sites and 18 child nodes across 18 sites; the other four sub-workflows hold no loader stub and no library. `tools/repack_lib.js` and `tools/unpack_lib.js` stand on the branch `antigravity-sync`, not under `prototypes/posture_e/wall2024/`.')
add(11,' Today all 18 are stubs whose line 1 begins `if(false)`; such a line 1 stands in 52 main and 16 child Code nodes.')
add(13,' Today the header reads "library sha 81025431c60b1568, 3953 lines". The write script of Revisions 17 and 18, `tools/deploy_n8n.py`, makes no header check before the PUT: it checks the readback byte for byte after it; the header is set and checked at pack time by `tools/repack_lib.js`.')
add(14,' Today this is not so: block comments stand in many main Code nodes (44 by one count) and in all 18 child library readers, for example "/* ASK 623" in Init Seats.')
N1=('  - THE MANUAL POINTER CHECK: `tools/verify_manual_pointers.py --opdoc <operational_doc> --manual-dir <parts_dir> [--main-wf <snapshot>]` (branch `antigravity-sync`) checks that every `§N` in the operational_doc, and every `§N` and `operational_doc §N` in the exported manual parts, names a heading that exists; with `--main-wf` it also checks that the sha and line count of the Shared Library header equal those of the body. It takes the sha over the raw `/*LIB*/` text, so the two are equal only when that text is already compact. It exits 0 only when it finds nothing.')
N2=('  - REASONING KEYS ARE STRIPPED IN THE FOUR CALL SUB-WORKFLOWS: Prepare Direct Request (ODV1 Direct LLM Call), Prepare PPJ Request (WALL-2024 Panel Judge Call), Prepare Cure Request (ODV1 Cure Call) and Prepare Early Alt Request (WALL-2024 Early Alternate) each hold `FORBIDDEN_04_KEYS` = reasoning, effort, reasoning_effort, thinking, thinkingConfig, thinkingBudget, thinking_budget, budget_tokens; a change to any of the four is checked to keep it. An AST or compile check across the main workflow and the five sub-workflows was named here before; no tool for it was found: not checked.')
out=b[:2]+[HEAD]+b[2:15]+[N1,N2]+[b[15]]
T='\n'.join(out)
open(A+'part_15.0_draft2.md','w',newline='').write(T)
print('changed',len(changed),sorted(changed),'elements',len(out),'added at',2,len(out)-3,len(out)-2)
print(hashlib.md5(T.encode()).hexdigest(),len(T),hashlib.md5(T[1:-1].encode()).hexdigest(),len(T)-2)
print('dash',B.count('—'),T.count('—'))
