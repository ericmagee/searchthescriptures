import json,hashlib,os
r=json.load(open('/root/.claude/projects/-home-claude/25c53118-408e-5b9f-a314-6593b8f02ba2/tool-results/toolu_01XpRjfjG8wYLbDWVY4Cy9hG.txt'))['result']
d=json.loads(r[r.index('[{'):r.rindex('}]')+2])[0]['d']
print([ (x['id'],len(x['t'])) for x in d['s32']],d['titles'],d['elis'])
T={k:d[k] for k in('g8','c76','s519','s1578','s1822','s1826')};T['s32']=d['s32'][0]['t'];assert len(d['s32'])==1
F='footed on Acts 2:30, "of the fruit of his loins, according to the flesh, he would raise up Christ" ([L1]); on its word "loins", osphys (G3751), "internally (by extension) procreative power" ([L2]); and on Hebrews 7:10, "he was yet in the loins of his father", 2 Samuel 7:12, Genesis 4:1, Matthew 1:20, "Joseph, thou son of David, fear not to take unto thee Mary thy wife", Matthew 1:19 and Luke 2:48 ([L3])'
P=[]
def p(k,o,i,n=1,why=''):
    assert T[k].count(o)==n,(k,T[k].count(o),o[:90]); P.append((k,o,i,n,why))
for k in('g8','s519','s1578','c76'): p(k,'at L4 footed on those rows, that Joseph',f'at L4, {F}, that Joseph')
p('s32','Therefore [L4, footed on these rows] Joseph',f'Therefore, at [L4], {F}, Joseph')
p('s1822','[L4], footed on the rows of Sight 32: Joseph',f'[L4], {F} (Sight 32): Joseph')
p('s1822',"and, at [L4] footed on the rows of Sight 32, the verb's proper subject, the father, is the man the row names.","and, at [L4], footed as in THE VERB AT 1:20, MET IN PLACE below, the verb's proper subject, the father, is the man the row names.")
p('s1822','2. [L4] They had relations as husband and wife during the espousal.',f'2. At [L4], {F}, they had relations as husband and wife during the espousal.')
p('s1822','[L4, footed on Matthew 1:19, 1:20 and the rows named] It can be derived','[L4, footed on Matthew 1:19 ([L1]); on its words "make her a publick example", paradeigmatizo (G3856), and "privily", lathra (G2977) ([L2]); and on Matthew 1:18, 1:20, 1:24 and Hebrews 6:6 ([L3])] It can be derived')
p('s1822',"not a sentence of God's law ([L3] Matthew 1:18, 1:24; Hebrews 6:6).","not a sentence of God's law.")
p('s1822','[L4, on the rows quoted] The angel','[L4, footed on Matthew 1:20 ([L1]); on its word "take", paralambano (G3880) ([L2]); and on Matthew 1:19, "privily", and Matthew 1:24, "took unto him his wife", the same verb ([L3])] The angel')
p('s1822','at [L4] footed on Romans 1:3-4, kata sarka and the ek rows,','at [L4] footed on Romans 1:3-4 ([L1]), its words kata sarka ([L2]) and the ek rows ([L3]),')
p('s1822','at [L4] footed on "Christ" as Christos (G5547), "anointed, i.e. the Messiah", and on Matthew 1:18 naming the child in the same row, "the birth of Jesus Christ" (the section','at [L4] footed on Matthew 1:18, which names the child in the same row, "the birth of Jesus Christ" ([L1]); on "Christ" as Christos (G5547), "anointed, i.e. the Messiah" ([L2]); and on Luke 2:11, Luke 2:26 and Acts 10:38 ([L3]) (the section')
p('s1822','footed on these 12 rows ([L1]) and on Genesis 4:1 and 1 Samuel 1:19, the rows that tell the act ([L3])','footed on Genesis 21:2, the first of these 12 rows, "For Sarah conceived, and bare Abraham a son in his old age, at the set time of which God had spoken to him." ([L1]); on its word "conceived", harah (H2029, "to be (or become) pregnant, conceive") ([L2]); and on the other 11 of these 12 rows, and on Genesis 4:1 and 1 Samuel 1:19-20, two places that tell the act and then say "conceived" with the same word harah ([L3])',2)
p('g8','The record holds at L4, footed on those rows, that the withholding runs','The record holds at L4, footed on Matt 1:25 ([L1]), on its word "knew", ginosko (G1097), which is not the word of "took unto him" (paralambano, G3880, Matt 1:24) nor of "came together" (synerchomai, G4905, Matt 1:18) ([L2]), and on Matt 1:18 and 1:24 ([L3]), that the withholding runs')
import re
i=T['s1826'].index('at Luke 1:36.'); print(T['s1826'][i-600:i+500]); print(T['s1826'].count('the woman conceives, and the angel says "also" at Luke 1:36.'))
o='the woman conceives, and the angel says "also" at Luke 1:36.'
if T['s1826'].count(o)==1:
    p('s1826',o,o+' Its layers: Luke 1:36, "'+d['elis']+'" ([L1]); "conceived" there is syllambano (G4815, "specially, to conceive"), with kai (G2532), "also" ([L2]); the angel uses the same word of Mary at Luke 1:31, "thou shalt conceive in thy womb", and Luke 1:24 has it of Elisabeth, "his wife Elisabeth conceived" ([L3]).')
N=dict(T)
for k,o,i,n,_ in P:
    assert N[k].count(o)==n; N[k]=N[k].replace(o,i)
for k in T: print(k,hashlib.md5(T[k].encode()).hexdigest(),'->',hashlib.md5(N[k].encode()).hexdigest(),len(T[k]),len(N[k]),sum(1 for q in P if q[0]==k))
json.dump(dict(T=T,N=N,P=P,titles=d['titles'],s32id=d['s32'][0]['id']),open(os.path.dirname(__file__)+'/corpus_places.json','w'))
