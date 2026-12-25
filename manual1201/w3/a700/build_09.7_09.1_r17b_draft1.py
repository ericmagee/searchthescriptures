import hashlib
A='/mnt/project-files/manual1201/w3/a700/'
def out(name,new,pre,post):
    open(A+name,'w',newline='').write(new); st=pre+new+post
    print(name,hashlib.md5(new.encode()).hexdigest(),len(new),hashlib.md5(st.encode()).hexdigest(),len(st))
# 09.7 base v416
B=open(A+'part_09.7_draft2.md',newline='').read(); assert hashlib.md5(("\n"+B).encode()).hexdigest()=='3f1a7db1931bb8230a60fddb8cf056de'
b=B.split('\n'); i=65
assert b[i].startswith('    - What it does: ranges ("Premises 1-6"') and b[i].endswith("keeping only segments whose side word names the side being read.")
b[i]+=" The count section these readers take (`ciCountSection`) starts at the first line the shared count reader reads as that side's count line (else a CONCEDED LINKS: or CHALLENGER CONCEDED LINKS: heading) and runs up to the first later line that begins with a section heading (either side's count heading included), FLOATING [L4], FOOTING: or RULING followed by a dash or a colon; a literal backslash-n in the text is read as a line break. Status of these section ends: live and UNEXERCISED until a run."
out('part_09.7_r17_draft1.md','\n'.join(b),'\n',''); print(b[i][-520:])
# 09.1 base v417
B=open(A+'part_09.1_r17_draft2.md',newline='').read(); assert hashlib.md5(("\n"+B).encode()).hexdigest()=='256f37dee430f1e7f7c81ae33c516856'
b=B.split('\n'); i=11
a="or else the link the challenger's [DR2] list of UNSUPPORTED-[L4] PREMISES gives it."
assert b[i].count(a)==1
b[i]=b[i].replace(a,a+" Send Back Build takes the [DR2] list for E-KSC from the judge's prompt through `gatePromptText2024`, so a judge body in the Gemini contents form also gives it; the other checks of that node read body.messages only and pass over such a seat (the Gemini-form reading is live and UNEXERCISED until a run).")
out('part_09.1_r17b_draft1.md','\n'.join(b),'\n','')
