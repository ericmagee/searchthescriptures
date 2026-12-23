t=open('main9.md').read()
def r(o,n,c=1):
    global t
    assert t.count(o)==c,(t.count(o),o[:90]); t=t.replace(o,n)
r("Draft 9 (W1, for the Claude team; W4's marks on draft 8 and AG's answers of WALL-16855 taken in)","Draft 10 (W1, for the Claude team; W4's mark on draft 9 taken in; the operator's inspection order of 21:41 CST put in)")
A="An item with no grade that can be read, after one retry, has no vote from that judge on that item. The rest of the sheet counts. Code never supplies a grade."
r("It counts as no vote, as now.\n","It counts as no vote, as now. "+A+" The same holds for an item left out.\n")
r("a sheet with an unresolved defect stays and its defects go to V1.","a sheet with an unresolved defect stays and its defects go to V1. "+A+" The same holds for an item left out, in the first call as in every later one. A V5 answer must not pass through the test that its grade equals the Central Enforcer's (verdict_ledger.ts 2712).")
i=t.index("| 13 | 21:24"); j=t.index("\n",i)
t=t[:j]+'\n| 14 | 21:41 "i want the judge to know we\'re breathing down their backs ... that they are under heavy inspection." 21:43 "the agreements .. the written statements ... the forced  formats .. the enforcers ...the dashboard ... all this is clear and evidence" | N5, V1, V2 |'+t[j:]
k=t.index("## B. THE CONCEDE\n")
t=t[:k]+"""**N5. Under inspection** (order 14). The text is WALL-16865, not yet approved by him, and goes live by itself after the notice when he approves it. It stands directly after the notice. Added when this design is live, because it is not true before: "Your reasons are read line by line against your statement and your grades. Each rule you break is written up in a statement of violation that quotes your own words beside the sentence you signed, and it is printed with your vote." Each send-back opens with the judge's own quoted words (V2), which shows it that the reading took place.

"""+t[k:]
open('main10.md','w').write(t)
