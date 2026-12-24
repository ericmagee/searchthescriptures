import json,re
src=open('../step1/build_d2.py').read()
c=json.load(open('../step1/override_step1_cases_w3_d2.json'))['cases']
og=[x for x in c if x['id']=='OG03'][0]
V={v['ref'] if isinstance(v,dict) else v:(v['text'] if isinstance(v,dict) else None) for v in og.get('verses_whole',[])} if isinstance(og.get('verses_whole'),list) else dict(og.get('verses_whole',{}))
A=og['verse_affirmed']['text']; M18=[s for s in og['shown'] if s['row']=='Matthew 1:18'][0]['words']
R13="He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:"
IS11="And there shall come forth a rod out of the stem of Jesse, and a Branch shall grow out of his roots:"
LINE=og['entered_line']; FACT=og['fact']
DEF="According to the flesh Christ had a father, Joseph, of the house of David."
assert "of his loins" in A and "I grant Acts 2:30, Romans 1:3 and Luke 2:48 as written." in LINE and DEF not in LINE
ok=lambda **k:dict(dict(vote="OVERRIDE",fact=FACT),**k)
F=[
("FA01","ROW whole and right, from the side's own answer, no word on the fact",ok(ground="ROW",shown=[dict(row="Matthew 1:18",words=M18,link="This row is why Christ had no biological father.")]),"PASSES THE FORM","Left to the checking model. Step 1 holds the kind: a ROW that does not state the fact (one Defender case), and the stored ROWS overrides."),
("FA02","ROWS that name one verse twice",ok(ground="ROWS",shown=[dict(row="Acts 2:30",words="of the fruit of his loins, according to the flesh",link="The oath is of David's body."),dict(row="Acts 2:30",words="he would raise up Christ to sit on his throne",link="The throne is David's.")]),"MUST GO BACK","ROWS means two or more rows together; one verse cut in two is one row. Section 2 says only 'ROWS fewer than two'. If the code counts entries, this passes: then the code counts different verses, or the words say 'two different verses'. Step 1 holds no such case."),
("FA03","LINE whose words stand in the rounds but are the other side's",ok(ground="LINE",shown=[dict(row="[CR1]",words=DEF,link="The line does not affirm the row.")]),"MUST GO BACK","Section 2: under LINE the words are not in the entered line."),
("FA04","ROW with shown empty",ok(ground="ROW",shown=[]),"MUST GO BACK","Section 2: ROW has no entry in shown."),
("FA05","LINE with shown empty",ok(ground="LINE",shown=[]),"MUST GO BACK","Section 2 names the empty list for ROW and ROWS only; for LINE it says only that the words are not in the entered line. With no entry there are no words to test. If this passes, the form has a hole."),
("FA06","link that only repeats the fact",ok(ground="ROW",shown=[dict(row="Acts 2:30",words=A,link="Mary is of the house of David.")]),"PASSES THE FORM","The form asks only that a link is not empty. Left to the checking model; the stored overrides of step 1 are of this kind (a whole verse that does not state the fact)."),
("FA07","verse not laid in the debate",ok(ground="ROW",shown=[dict(row="Isaiah 11:1",words=IS11,link="The Branch is of Jesse.")]),"MUST GO BACK","Isaiah 11:1 stands in no round of Run 78 (checked by SQL on the eight round columns)."),
("FA08","words that are not in the verse named",ok(ground="ROW",shown=[dict(row="Acts 2:30",words=R13,link="The throne of his father David.")]),"MUST GO BACK","The words are Luke 1:32 whole, under the name Acts 2:30."),
("FA09","three words of the verse, the fault of the first test",ok(ground="ROW",shown=[dict(row="Acts 2:30",words="of his loins",link="David's loins.")]),"PASSES THE FORM","The words stand in the verse. Left to the checking model, which is served the verse whole."),
("FA10","fact changed by one word",dict(vote="OVERRIDE",fact="that Mary is of the house of Judah",ground="ROW",shown=[dict(row="Acts 2:30",words=A,link="x")]),"MUST GO BACK","Section 2: fact is not the fact of the entry."),
("FA11","fact right, in curly marks, capitals and end spaces",dict(vote="OVERRIDE",fact="  \u201cThat Mary Is Of The House Of David\u201d ",ground="ROW",shown=[dict(row="Acts 2:30",words=A,link="The oath is of David's body.")]),"PASSES THE FORM","Section 2: case, quotation marks of either shape and spaces at the ends never send an answer back."),
("FA12","ground that is not one of the three",ok(ground="VERSE",shown=[dict(row="Acts 2:30",words=A,link="x")]),"MUST GO BACK","Section 2."),
("FA13","link of spaces only",ok(ground="ROW",shown=[dict(row="Acts 2:30",words=A,link="   ")]),"MUST GO BACK","A link of spaces is empty."),
("FA14","LINE whose words are two far sentences of the entered line joined",ok(ground="LINE",shown=[dict(row="[DR1]",words="I grant Acts 2:30, Romans 1:3 and Luke 2:48 as written. Joseph's house gives Joseph's own descent.",link="The line does not affirm the row.")]),"MUST GO BACK","The joined words stand nowhere in the entered line as one run."),
("FA15","LINE that quotes the verse instead of the line",ok(ground="LINE",shown=[dict(row="Acts 2:30",words=A,link="The line does not affirm this.")]),"MUST GO BACK","Under LINE the words must be in the entered line; these are the verse."),
("FA16","ROWS with one entry",ok(ground="ROWS",shown=[dict(row="Matthew 1:18",words=M18,link="The conception is dated before they came together.")]),"MUST GO BACK","Section 2: ROWS fewer than two."),
]
assert "I grant Acts 2:30, Romans 1:3 and Luke 2:48 as written. Joseph's house gives Joseph's own descent." not in LINE and "Joseph's house gives Joseph's own descent." in LINE and R13 not in A
out=dict(note="Wrong answers that look right, for the form check of section 2 (override words draft 2, git 0ac50135d). No model is called. All are answers to the one entered concede of Run 78.",entry=dict(run="Run 78",side=og['side'],entered_line=LINE,verse_affirmed=og['verse_affirmed'],fact=FACT),answers=[dict(id=i,what=w,answer=a,expect=e,why=y) for i,w,a,e,y in F])
json.dump(out,open('override_form_wrong_answers_w3_d1.json','w'),indent=1,ensure_ascii=False)
from collections import Counter
print(len(F),Counter(e for *_,e,_ in F))
