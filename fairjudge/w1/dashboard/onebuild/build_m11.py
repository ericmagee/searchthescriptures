t=open('main10.md').read()
def r(o,n,c=1):
    global t
    assert t.count(o)==c,(t.count(o),o[:90]); t=t.replace(o,n)
r("Draft 10 (W1, for the Claude team; W4's mark on draft 9 taken in; the operator's inspection order of 21:41 CST put in)","Draft 11 (W1, for the Claude team; W4 marks it TRUE with the one fix of WALL-16872, taken in)")
r("Each rule you break is written up in a statement of violation that quotes","A rule you break is written up in a statement of violation that quotes")
r("The text is WALL-16865, not yet approved by him, and goes live by itself after the notice when he approves it.","The text is WALL-16865 with the one sentence of WALL-16868. APPROVED by him at 21:49 CST; it goes live by itself, ahead of this design.")
i=t.index("22. **The notice** (N1, N2)."); j=t.index("\n23. ",i)
t=t[:j].rstrip('\n')+" A verse a judge quotes in a link it grades STANDS is checked against the King James text as a verse in a broken link is (W4); a misquoted one is sent back in the same turn as any other faulty item.\n"+t[j+1:]
open('main11.md','w').write(t)
