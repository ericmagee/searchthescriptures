import hashlib,re
A='/mnt/project-files/manual1201/w3/a700/'
B=open(A+'part_12.0_baseline_v335.md',newline='').read()
assert hashlib.md5(B.encode()).hexdigest().startswith('3477f557') and len(B)==38785
b=B.split('\n')   # b[0]=='' ; b[n-1] is baseline line n
def rep(n,old,new,cnt=1):
    assert b[n-1].count(old)==cnt,(n,old[:50],b[n-1].count(old)); b[n-1]=b[n-1].replace(old,new)
# 3 PATH (W4 13363 W4-4)
rep(3,"Find Words -> Quote Report -> Regrade After Quotes? -> Build Independent Verdict (or Panel Build on a regrade).","Find Words -> L2 Words Plan -> L2 Words -> L2 Lexicon Plan -> L2 Lexicon -> L2 Gloss Plan -> L2 Gloss Any -> (L2 Gloss Read -> L2 Gloss Pages Plan -> L2 Gloss Pages Any -> L2 Gloss Pages Read) -> L2 Count Plan -> L2 Counts -> Quote Report -> Close Enforcer Build -> the Assume Check and Close batch chain -> Close Enforcer Record -> Regrade After Quotes? -> Panel Build (output 0) or SJ Off (output 1). Citation Scan is also fed by Regrade Load.")
# 6 ROOTS status (W1 13361 S1)
rep(6,'The "compare", "akin to" and joined-word forms are not shown by a run. Mark for the next run: in the [L2] CHECK a tag that quotes a whole lexicon line is COUNTED when its Strong\'s number is in the cited verse.','Status: the "compare" and joined-word forms are shown by runs (the [L2] check line names the word "root, not read"); the "akin to" form is live and UNEXERCISED until a run. The [L2] check line lists only tags that are not counted, so the record does not show a whole lexicon line COUNTED.')
# 8 pkgL2S
rep(8,"The same block reader in the 20 other nodes (Extract, Build, L2 Count Plan) is unchanged, so the in-round checks keep the wider scope. Size: code +71, prompt 0.","Only the Citation Scan entry of the library takes this reader (its own blockAt and its link-head test, LIB 3573 and 3574, counted from 0); the library stubs and the Build, Extract and L2 Count Plan entries use the other copies of blockAt (LIB 19 and LIB 124), which keep the wider scope.")
# 9, 11, 12, 13 pkgGLB
rep(9,"Shared Library tags() and countClaims(), LIB 158, 161, 201; 21 inline copies","Shared Library tags() and countClaims()")
rep(11," Helpers sit on LIB 158; tags() is LIB 161, countClaims() LIB 201."," tags() stands twice in the library, at LIB 158 and LIB 3567 (counted from 0); countClaims() is at LIB 198.")
rep(12,'the Shared Library (26 MAP users) and 21 inline copies change in step: Citation Scan, L2 Count Plan, C1/D2/C2/D3/C3/D4 Extract, C1B/D2B/C2B/D3B/C3B/D4B Extract, C3G Extract, and C2/C3/C4/D2/D3/D4 Build. Every node that holds "function tagWords(" is among them.','"function tagWords(" stands once, in the Shared Library (LIB 131); no node holds an inline copy, in the engine or in the child. tags() reaches the nodes in two ways: through the 26 library stubs of the MAP (19 engine nodes and 7 child nodes; LIB 158), and through the L2C loaders of 15 engine nodes (C1, D2, C2, D3, C3 and D4 Extract; D2, C2, D3, C3, D4 and C4 Build; Citation Scan; L2 Count Plan; L2 Gloss Plan; LIB 3567).')
assert b[12].startswith("  - Size: Shared Library +817"); drop13=b[12]; b[12]=None
# 19, 28 ruling dates; 28 status (W1 S3)
rep(19,"(the operator's own-language ruling, 15 Nov 09:17 and 09:39 CST)","(the operator's own-language ruling)")
rep(28,'the operator ruled, 15 Nov 12:25 CST, "there is no lexicon','the operator ruled: "there is no lexicon')
b[27]+=' Status: shown by runs (the AUDIT v56 line prints; REVIEW, NUMBERING PAIR, R2 and R2b items have printed); R3 is live and UNEXERCISED.'
# 35, 36 ASK 405
rep(35,"237 stored runs (2 Oct to 18 Nov 2026):","237 stored runs:")
rep(36," Not shown by a run."," Status: shown by runs (mark-after re-reads in many runs; one PAIR NOT ONE ENTRY item).")
# 38, 41, 44, 45 ASK 336, 342
rep(38,"one function __run336 beside every copy of tags(rounds);","one function __run336 beside each of the two copies of tags(rounds) in the Shared Library (LIB 158 and 3567, counted from 0), called from the vs line at LIB 162 and LIB 3575;")
rep(41,"22 nodes. Citation Scan (the counted path; only its vs line takes the run, not the pkgVBN/pkgVBC helpers), the Shared Library (lines 158 and 162; 26 MAP lengths and the header sha recomputed), and the 20 identical standalone copies, changed so every copy agrees though none is called.","the counted path is Citation Scan (only its vs line takes the run, not the pkgVBN/pkgVBC helpers). __run336 stands in the Shared Library only; no node holds a standalone copy.")
rep(44,"22 copies of tags(rounds), as ASK 336;","the library copies of __run336, as ASK 336;")
rep(45,"__run336 is replaced in the same 22 copies.","__run336 is replaced in the same library copies.")
# 55, 56, 58, 62 ASK 340
rep(55,"(ASK 340; 23 nodes edited, 3 new)","(ASK 340; three nodes added)")
rep(56,"check() is edited identically in the round Build and Extract nodes and the Shared Library; L2 Count Plan computes the set-aside list (e340), and","check() stands twice in the Shared Library, at LIB 183 for the library stubs and at LIB 3568 for the Build, Extract and L2 Count Plan entries (counted from 0), and both read the set-aside list from L2 Count Plan; L2 Count Plan computes the set-aside list (e340) from L2 Gloss Plan and L2 Gloss Read, Build Save Body and Format Markdown also read it, and")
rep(58,"true to L2 Gloss Read to L2 Count Plan; false to L2 Count Plan.","true to L2 Gloss Read; false to L2 Count Plan. L2 Gloss Read goes to L2 Gloss Pages Plan and L2 Gloss Pages Any (true to L2 Gloss Pages Read, which goes to L2 Count Plan; false to L2 Count Plan). L2 Gloss Pages Plan adds page reads for a renderings read that came back with exactly 1,000 rows and a total above 1,000, at offsets 1,000, 2,000 and so on, up to 10,000; L2 Gloss Pages Read is an HTTP read (timeout 30,000 ms, 2 tries, continues on error).")
rep(62,"The Send Back Build and Send Back Record stubs do not name L2 Count Plan, so their read of it returns nothing there (pre-existing).","The Send Back Build stub does not name L2 Count Plan, though its check() (LIB 183) reads it inside a try; when that read gives nothing, that check() sets no word aside as English. What the read returns in a run is not checked. The Send Back Record stub names it.")
rep(62,"numbers with more than 1,000 rendering rows (G2532, G3739) give NO ANSWER.","numbers with more than 1,000 rendering rows (G2532, G3739) gave NO ANSWER before the page reads above; whether they still do is not checked.")
# statuses 69, 75, 81, 87 (W1 S7)
rep(69," Not shown by a run."," Status: shown by runs (the ASK 406 clause of the AUDIT v57 line).")
rep(75,"Limits: not shown by a run. -ee verbs","Limits: -ee verbs")
b[74]+=' Status: the lists by use (ASK 436) are shown by runs; the raised caps (ASK 438) are shown by a run (114 new-form glosses read, none left out); the -d and -ed forms (ASK 430) are live and UNEXERCISED (the AUDIT v57 line lists only glosses not found).'
rep(72,"The Part A caps (40 candidates, the counts read's 40) are unchanged.","The 40-candidate cap of Part A (in L2 Gloss Plan) and the counts read's cap of 40 distinct Strong's numbers (countsUrl, LIB 222 counted from 0) are unchanged.")
rep(81,"Limits: not shown by a run; its mark is","Limits: live and UNEXERCISED (the panel prompt is not stored); its mark is")
rep(87,'Limits: not shown by a run; its mark is the run\'s AUDIT v57 line reading "250-gloss and 100-number caps".','Status: shown by runs (the AUDIT v57 line reads "250-gloss and 100-number caps").')
# 93, 97, 98 ASK 435
rep(93,"Shared Library REFP lines 496 and 507, both workflows;","Shared Library REFP, LIB 495 and 506 counted from 0;")
rep(97,"The full replay after the write (W4 9208, a435_w4/c435_all_out.txt; L2 chain Citation Scan to L2 Count Plan over 237 stored runs, library before against live; graded PASS by W1 9209 and W2 9210):","The full replay after the write (L2 chain Citation Scan to L2 Count Plan over 237 stored runs, library before against live):")
rep(98,"Limits: not shown by a run; its mark is","Limits: live and UNEXERCISED; its mark is")
# 99-105 REFP (W4-2)
rep(99,"30 loader nodes;","21 loader nodes;")
rep(100,'{"n":8133,"p":[[490,511]]}, which','{"n":8333,"p":[[490,511]]} (n was 8,133 when the entry was made), which')
i=b[99].index("In 30 nodes (Init with Guards"); j=b[99].index("D1 Build and C1 Build did not use REFP")
b[99]=b[99][:i]+"In 21 nodes (Init with Guards; C1 Extract; D2, C2, D3, C3, D4 and C4 Build and Extract; Build Synthesis; Build Independent Verdict; Build Save Body; Panel Build; Format Markdown; Citation Scan; L2 Count Plan) one loader of 1,327 characters, ending `($('Shared Library').params.jsCode)`, takes the place of the inline block. The loader rebuilds the block from the entry, checks its length, runs it with new Function, and throws \"pkgREFP: ...\" when the entry is missing or the length differs. The B and G Extract forms are library stubs; they and the other stubs (26 in all) get REFP through the whole library. L2 Gloss Plan holds its own Proxy form. "+b[99][j:]
rep(101,"Make the same change in the child's Shared Library, which holds its own copy and no inline one. The 30 loaders stay one text.","The child has no Shared Library node and no inline REFP: its stubs get the engine's library as pass.lib, and its Library Check lists REFP in __MAPEXTRA422. The 21 loaders need no change.")
rep(105,"now stops these 30 nodes as well","now stops these 21 loader nodes as well")
rep(105," Not shown by a run."," Status: shown by runs (every run since builds the citation check through these loaders with no loader throw).")
out=[x for x in b if x is not None]
new='\n'.join(out).strip('\n')
assert not re.search('[–—]',new), re.findall('.{20}[–—].{20}',new)[:5]
open(A+'part_12.0_draft3.md','w',newline='').write(new)
st='\n'+new+'\n' if B.endswith('\n') else '\n'+new
print(hashlib.md5(new.encode()).hexdigest(),len(new),len(out), 'baseline ends nl',B.endswith('\n'))
print('DROPPED 13:',drop13)
