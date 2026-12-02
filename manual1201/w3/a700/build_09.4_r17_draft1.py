import hashlib
A='/mnt/project-files/manual1201/w3/a700/'
S=open('live_v374.txt',newline='').read()
assert hashlib.md5(S.encode()).hexdigest()=='0d5ccadc5bd5482e25552c0fd8174edf' and len(S)==21516 and S[0]=='\n' and S[-1]=='\n'
B=S[1:-1]; b=B.split('\n'); assert len(b)==47
i=46
assert b[i].startswith("  - K-UNX-A PATH B AND THE JUDGE'S OWN ANSWER CHECK (pkgU72 rev 2; Shared Library `unxAcFail`)")
old=" Path A (`ASSUMES`), the layer-name path and the plain path are unchanged."
assert b[i].endswith(old) and b[i].count(old)==1
add=" Path B tests, in each segment that carries the word, only the presses named in the segment's text before its first layer tag (`[L1]` to `[L4]`, in square or round brackets), by reference or by the words of the press's `MEANS`; a press named only after a layer tag, inside a layer quote, is not tested and does not make the segment UNANSWERED. When a press named there has its `MEANS` line in the block and fails the judge's own `ANSWER CHECK` as above, path B does not fire."
b[i]=b[i][:-len(old)]+add+old+" Status of the named-press test: live and UNEXERCISED until a run."
new='\n'.join(b); open(A+'part_09.4_r17_draft1.md','w',newline='').write(new)
open(A+'part_09.4_live_v374.md','w',newline='').write(B)
st='\n'+new+'\n'; print(hashlib.md5(new.encode()).hexdigest(),len(new),hashlib.md5(st.encode()).hexdigest(),len(st)); print(b[i])
