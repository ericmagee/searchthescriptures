import hashlib
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_09.1_r17_draft2.md',newline='').read(); assert hashlib.md5(("\n"+B).encode()).hexdigest()=='256f37dee430f1e7f7c81ae33c516856'
b=B.split('\n'); i=11
a="or else the link the challenger's [DR2] list of UNSUPPORTED-[L4] PREMISES gives it."
assert b[i].count(a)==1
b[i]=b[i].replace(a,a+" Send Back Build, Alt Send Back Build and R2 Alt Send Back Build take the [DR2] list for E-KSC from the judge's prompt through `gatePromptText2024`, so a judge body in the Gemini contents form also gives it. E-UNG, E-MNP, E-PAB and E-IMP read body.messages only and pass over such a seat; E-LAY and the ABSENCE GRADES check read body.messages only and run with no round text; a seat with no body.messages is sent no send-back (`not_sent`: \"no panel request for this seat\"). The Gemini-form reading is live and UNEXERCISED until a run.")
new='\n'.join(b); open(A+'part_09.1_r17b_draft3.md','w',newline='').write(new); st='\n'+new
print(hashlib.md5(new.encode()).hexdigest(),len(new),hashlib.md5(st.encode()).hexdigest(),len(st))
