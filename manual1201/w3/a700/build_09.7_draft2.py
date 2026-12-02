import hashlib
L=open('part_09.7_draft1.md').read().split('\n')
if L[-1]=='': L=L[:-1]
assert len(L)==81, len(L)
g=lambda n:L[n-1]
def rep(n,old,new,count=1):
    assert L[n-1].count(old)==count,(n,old,L[n-1].count(old))
    L[n-1]=L[n-1].replace(old,new)
UNX=' Status: live and UNEXERCISED until a run.'; UNXL='    - Status: live and UNEXERCISED until a run.'
SH='Status: shown by runs.'
def shown(n):
    assert 'Status: live and UNEXERCISED until a run.' in L[n-1],n
    L[n-1]=L[n-1].replace('Status: live and UNEXERCISED until a run.',SH)
# 1-5 luna
rep(2,'RS.enforcer = {seat luna, api_model, max_tokens}','RS.enforcer = {seat, fam, api_model, max_tokens}')
rep(2,"then it is the backup seat (THE ENFORCER IS NEVER OF A DEBATER'S FAMILY, §10).","then it is the backup seat glm (THE ENFORCER IS NEVER OF A DEBATER'S FAMILY, §10), and the run is refused when glm has no active row with api_model and max_tokens, when its family debates in the run, or when it is seated as a judge.")
rep(2,'The request carries the max_tokens rule (the larger of the row value and 16,000, or 8,000) and no reasoning or effort field.','The request carries the max_tokens rule (the larger of the row value and 16,000, or 8,000), which Assume Check Build alone does not carry, and no reasoning or effort field.')
rep(3,'synthesis is called on the `deepseek_debate` row;','synthesis, the diagnostic and the independent verdict take their first body from the `deepseek_debate` row (A MISSING DEEPSEEK ROW, below);')
rep(4,'luna is in neither ORDER0 nor __ALT, so it cannot be seated as judge or alternate.','luna is in neither the panel list nor the alternate list of the table `odv1_judge_order`, from which ORDER0 and __ALT are read, so it cannot be seated as judge or alternate.')
shown(5)
# 6-9 comments merged (428, 444 A2, 464)
L[5]='  - CODE COMMENTS (ASK 428, which carries ASK 422(b); ASK 444 A2; ASK 464; Code nodes of the engine, the child and the sub-workflows):'
L[6]='    - What holds now: a code comment is never read as code, and no node reads another node\'s comments. Code nodes of the engine and the child carry comments, and so does the Prepare node of each of ODV1 Direct LLM Call, WALL-2024 Panel Judge Call, ODV1 Cure Call and WALL-2024 Early Alternate. Alternate Build holds none; Early Alternate Build holds one, which begins "pkgE4 v2 (W3 3216): Alternate Call openrouter\'s own body expression, verbatim". Skip Return and Provider Removed Stop in ODV1 Cure Call, Wrap in Panel Judge Call and Early Alternate Shape in Early Alternate hold none.'
L[7]='    - The Shared Library header keeps its comment lines, because it carries the library sha that the stubs and the Library Check read, and the node never runs. The Shared Library node is in the engine only: the child has none, and its stubs read the engine library passed to it in the call (ASK 578).'
L[8]='    - '+SH
# 10-13 ASK 443
rep(10,'between "Debate Start" and "Accept Models"','after "Debate Start" and before "Judge Order Read" and "Accept Models"')
rep(11,'the new Code node computes','the Code node computes')
rep(11,' The child is not changed.','')
rep(13,'"Manual Start" (dry run) and the regrade path do not.','"Manual Start" (dry run), which goes to Dry Run Config, and the regrade path do not.')
shown(13)
# 18-22 ASK 455 A-C
rep(18,'A MISSING DEEPSEEK ROW NO LONGER STOPS THE RUN','A MISSING DEEPSEEK ROW DOES NOT STOP THE RUN')
i=L[18].index('(a) Resolve Seats:'); j=L[18].index('(b) Assume Check Record')
L[18]=L[18][:i]+"(a) Resolve Seats reads \"const enf=need('luna');\" and \"const ds=M['deepseek']||__synRow;\", where __synRow is the `deepseek_debate` row or, when that row is missing, a built-in deepseek-flash row. Fetch Models reads only active model_config rows and the `deepseek` row is not active, so `ds` is the `deepseek_debate` row in every run and no missing `deepseek` row stops the run. The enforcer is luna by need('luna'), a separate line. "+L[18][j:]
rep(19,'writes "ENFORCER " where it wrote "DEEPSEEK " (NO ANSWER and NO REPLY), and the cure_reason "ENFORCER: " where it read "DEEPSEEK: ".','writes "ENFORCER " (NO ANSWER and NO REPLY) and the cure_reason "ENFORCER: ".')
rep(19,'(c) The skip text "no DeepSeek model_config row" becomes "no ENFORCER model_config row" in the five builds and the library line.','(c) The skip text reads "no ENFORCER model_config row" in the five builds and the library line.')
L[19]='    - What reads `ds`: Build Synthesis (as R.deepseek), Build Diagnostic Prompt and Build Independent Verdict.'
shown(22)
# 27-30 ASK 455 D
rep(27,'(ASK 455 part D; 18 engine and 4 child steps; Shared Library MAP text)','(ASK 455 part D; 18 engine and 4 child steps)')
i=L[27].index('What it does:'); 
L[27]='    - What holds now: no engine or child node name holds "deepseek". Named openrouter are 13 engine steps (Alt Judge Enforcer Call, Judge Enforcer Retry Call, Alt Judge Enforcer Retry Call, Enforcer Retry Call, Judge Contradiction Call, Reread Call, Alt Reread Call, Enforcer Resend Call, Judge Enforcer Resend Call, Alt Judge Enforcer Resend Call, Close Group Batch Call, Enforcer Group Batch Call, Close Group Retry Call), the 5 engine Code steps that hand back their replies (Enforcer Call, Anticheat Call, Judge Enforcer Call, Close Enforcer Call, Assume Check Call) and 4 child call steps (R2 Alt Reread Call, R2 Alt Judge Enforcer Call, R2 Alt Judge Enforcer Retry Call, R2 Alt Judge Enforcer Resend Call). Of the 13, Close Group Batch Call openrouter and Enforcer Group Batch Call openrouter are Code nodes; the other 11 and the 4 child steps call `ODV1 Direct LLM Call`, which picks the provider node by family. The name does not say where a step calls: the call goes to the provider of the enforcer seat (§9.1, THE ENFORCER).'
shown(30)
# 31-36 routes
rep(32,' The steps that ASK 458 to ASK 461 removed (the DeepSeek calls of the engine and the child, Cure Call deepseek, and the direct calls of Panel Judge Call) do not describe the engine now.',' Each provider\'s HTTP Request node has a 900 s timeout, continues on error, makes no retry of its own and feeds a Normalize node (in Panel Judge Call, Wrap). The earlier DeepSeek enforcer call steps of the engine and the child are gone. In the sub-workflows the names Direct Call deepseek, Call deepseek (Panel Judge Call), Cure Call deepseek and Early Alt Call deepseek are the direct route to the deepseek provider. The engine steps named "... Call openrouter" call `ODV1 Direct LLM Call`; their name does not show the provider.')
rep(33,'in the engine and in ODV1 Cure Call it stops the run at Provider Removed Stop; in Panel Judge Call it goes to Provider Removed Reply, which returns one error item through Wrap and Store Reply, and the engine fails that slot at once.','in the engine (the last output of Panel Judge 1, 2 and 3 Route, Synthesis Route, Diagnostic Route, Verdict Judge Route and Reserve Route) and in ODV1 Cure Call it stops the run at Provider Removed Stop; in Panel Judge Call it goes to Provider Removed Reply, which returns one error item through Wrap and Store Reply ("FAIL-CLOSED (REV13): panel slot <n> was routed to unknown provider <p>. Allowed: ..."). `ODV1 Direct LLM Call` and WALL-2024 Early Alternate have no such route: an unknown family throws in the Prepare node ("FAIL-CLOSED (REV13): unsupported provider fam ...").')
rep(35,'serves synthesis; the judge seat','gives the first body of synthesis, the diagnostic and the independent verdict; the judge seat')
L[35]='    - Status: the direct routes are shown by runs; the fail-closed path is live and UNEXERCISED until a run.'
# 41-45 ASK 429
rep(42,'then an alternate takes the label of the seat it removed, followed through a reserve or an earlier alternate (depth 3);','then an alternate takes the label of the seat it removed (Alt Seated, or R2 Alt Seated in the child), followed through a reserve or an earlier alternate (depth under 3);')
rep(45,'the child has no Alt Seated node, so in R2 Alt Judge Enforcer an R2 alternate that replaced a round 1 alternate is "a judge", not "Judge k"; no seat leaks. Writing style','writing style')
shown(45)
shown(48)
# 49-52 ASK 468
L[48]='  - A B-ROUND PASS KEEPS ITS LAYERS CHECK IN THE BAR RECORD (ASK 468; the B Build nodes; C1B, D2B, D4B and C4B Extract; engine only):'
L[49]='    - What it does: each B Build declares its layers result before its pass() helper, and every pass item carries lay_check (null when the check errors or the bar check fails first). C1B, D2B, D4B and C4B Extract write layers: {first: <the Build\'s lay_check>} into the round\'s bar record on a kept first version; a resend\'s own layers entry still wins. C2B, D3B and C3B Extract write no layers field.'
L[50]='    - Reach: record only. The Route switch reads only resend and call.fam_idx. Build Save Body reads bar.layers.first.items only for a round that was re-called, for the layer count of the "ROUND RE-CALL (pkgBAR, pkgLAYB)" note in review_notes. For a kept first version the layers record stands only in that execution\'s B Extract output and is stored nowhere else. No path, prompt or count moves.'
# 53-55 ASK 475
L[52]='  - THE DEBATER-SIDE LAY MODULE IS ONE LIBRARY TEXT (ASK 475; the seven B Build nodes C1B, D2B, C2B, D3B, C3B, D4B and C4B Build, and C1B, D2B, D4B and C4B Extract; Shared Library):'
rep(54,'the 59 lines are appended to the library under a new MAP entry LAY (no existing MAP index moves); each of the 12 nodes rebuilds','the 59 lines stand in the library under the MAP entry LAY; each of these 11 nodes rebuilds')
rep(54,'A loader failure throws with the tag "pkgLAYB:".','A loader failure throws with the tag "pkgLAYB:" ("pkgLAYB: the Shared Library holds no LAY entry" when the entry is absent). C2B, D3B and C3B Extract carry no loader.')
rep(54,' Each B Build gains one library read (about 2.4 ms).','')
shown(55)
shown(61)
rep(62,'(ASK 376; Shared Library, engine and child)','(ASK 376; Shared Library)')
rep(64,'(ASK 422(c); Shared Library, engine and child)','(ASK 422(c); Shared Library)')
rep(71,' (`!kvHasVoid`)','')
rep(73,' AND ANSWER CHECKS JOINED BY A SEMICOLON ARE SPLIT','')
rep(73,'; Judge Enforcer Build and its Alt and R2 Alt copies)',')')
rep(74,' Judge Enforcer Build (panel, Alt and R2 Alt) splits `ANSWER CHECK:` clauses joined by a semicolon on one line, so none is dropped before E-ANS.','')
rep(69,'(pkgKVN; Shared Library','(pkgKVN, a name of this manual that no code line carries; Shared Library')
# drop merged entries 14-17 and 37-40
keep=[l for k,l in enumerate(L,1) if not (14<=k<=17 or 37<=k<=40)]
out='\n'.join(keep)
open('part_09.7_draft2.md','w').write(out)
print(len(keep),len(out),hashlib.md5(out.encode()).hexdigest())
import re
print('status lines:',[ (k,re.findall(r'Status: [^.]*\.',l)[-1]) for k,l in enumerate(keep,1) if 'Status:' in l])
for bad in ['—','becomes','no longer','new Code','DeepSeek ']:
    print(bad,[k for k,l in enumerate(keep,1) if bad in l])
