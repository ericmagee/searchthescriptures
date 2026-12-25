import hashlib
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_13.0_draft3.md',newline='').read()
assert hashlib.md5(("\n"+B+"\n").encode()).hexdigest()=='5654ff739269518ea1dbfc36cd6962fe' and len(B)+2==16878
b=B.split('\n'); L={i+1:x for i,x in enumerate(b)}
def rep(i,a,c):
    assert L[i].count(a)==1,(i,a,L[i].count(a)); L[i]=L[i].replace(a,c)
# 28 Gemini usage: totals take promptTokenCount whole only on the fallback
rep(28,"; the four token totals take promptTokenCount whole)","; when the call list is empty, the four token totals take promptTokenCount whole)")
# 34 ASK 632: the input total now reads i; cache write total leaves out w5 of an ov entry
rep(34,"The billed USD (`b`), `usd`, run_cost_usd and the four token totals do not read `i` and are unchanged; Plain Rule Lines sums `i` per model in \"Cost of this run\", so that per-model input figure follows the corrected entries.",
       "The billed USD (`b`), `usd` and run_cost_usd do not read `i` and are unchanged. The input total is the sum of `i` over the call list and Plain Rule Lines sums `i` per model in \"Cost of this run\", so both follow the corrected entries; the cache write total leaves out the `w5` of an entry that carries `ov:1`.")
# 46 Limits: the four totals
old46=L[46]
assert old46.startswith("        - The four token totals (input, output, cache write, cache read) are Build Save Body's sums (") and old46.endswith(" The output total is the larger of the call list's output sum and that sum.")
rep(46,"- The four token totals (input, output, cache write, cache read) are Build Save Body's sums (",
       "- The four token totals (input, output, cache write, cache read): when the call list holds at least one entry, Panel Tokens sends sums over the call list: input the sum of `i` (uncached input only), cache read the sum of `cr`, cache write the sum of `w1` plus `w5` (the `w5` of an entry that carries `ov:1` is left out), and output the larger of the list's `o` sum and the output sum described next. When the call list is empty, the totals are Build Save Body's sums (")
rep(46," They leave out the resend rounds,"," Those sums leave out the resend rounds,")
rep(46," The output total is the larger of the call list's output sum and that sum."," record_debate_row_tokens stores the four totals only when none of them is below the figure already on the row; when one is below, all four stay as they were. Status of the call list sums: shown by a run.")
# ==== DRAFT 2: W4 Wall 13311 B2, B3 ====
rep(31,"The Panel Tokens list loop is inside try; a fault there leaves the old fields as they were.","The Panel Tokens list loop is inside try, and the read of each node is guarded on its own. A fault while an entry is built ends the loop with the entries already gathered; the four token totals are then sums over that partial list; when no entry was gathered, they are as for an empty call list (below). No input that causes such a fault is known. Status: live and UNEXERCISED until a run.")
rep(46,"when one is below, all four stay as they were.","when one is below, all four stay as Build Save Body saved them and nothing records it. Build Save Body's input sum is the whole prompt (cached and uncached), so the list's input sum, and the cache write sum when an `ov:1` entry is left out, can fall below it; call_costs and run_cost_usd are stored either way.")
new='\n'.join(L[i] for i in range(1,len(b)+1))
open(A+'part_13.0_r17_draft3.md','w',newline='').write(new)
st="\n"+new+"\n"
print(hashlib.md5(new.encode()).hexdigest(),len(new),hashlib.md5(st.encode()).hexdigest(),len(st))
for i in (31,): print(i,'\nOLD',b[i-1][-520:] if i!=46 else b[i-1],'\nNEW',L[i][-640:] if i!=46 else L[i],'\n')
