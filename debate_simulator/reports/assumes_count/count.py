import json,re,sys,collections
s=json.loads(open(sys.argv[1]).read())['result'] if open(sys.argv[1]).read(12).startswith('{"result"') else open(sys.argv[1]).read()
R=json.loads(s[s.index('[{'):s.rindex('}]')+2])
of=r"\b(is|was|be|belong\w*|stands?|descen\w*|comes|herself|physically|has|bears|Mary)\b.{0,45}\b(of|in|from|to)\b (herself )?(the )?(own )?(house|line|lineage|seed|tribe|offspring|stock|David|Juda|Judah|Davidic|Nathan)"
own=r"(Davidic (descent|lineage|pedigree|line)|lineage in Mary|house is David|flesh is of|descent from|daughter of|tribe (and house )?for Mary|Mary's tribe|Mary.s own (descent|house|Judahite)|child of David|for Mary\b|Mary is of|Mary of the|Mary was of|gives Mary's house|Heli('s line)? is (Mary|the father)|father of Mary|of David's|house of Judah)"
car=r"(carr(y|ies|ying|ied)|carrier|bearer|through (Mary|her|the mother|its|a woman|a mother|Mary)|by (Mary|the mother|her line|a mother)|channel|route|passes|transmit\w*|suppl(y|ies)|reach\w*|source|came (to|into)|came through|through whom|reckoned|via|Mary's line$|bodily)"
rows=[]
for r in R:
    f=re.split(r"\s*[—-]*\s*\**\s*[\"”.]?\s*ROWS GIVE",r['fact'])[0].strip(' *“”"`')
    if not re.search(r"\bMary\b",f): continue
    g=f.replace('’',"'")
    # leave out lines where Mary is named only beside another matter
    if not re.search(r"Mary('s)?\b",g) : continue
    M=r"Mary('s flesh|'s house)?( herself| the mother( of Jesus)?| physically| alone)*( (is|was|be|belongs|belonged|stands|descends|comes))?( herself| a (woman|daughter)| descended| the daughter| child| as child)*( of| in| to| from)( the| stated| his)?( line| house| tribe| seed| lineage| offspring| Davidic| David| Juda| Nathan| Heli)"
    N=r"(Mary's (own )?(descent|Judahite|house and lineage|tribe)|Davidic lineage in Mary|tribe (and house )?for Mary|Mary has a father's house|Mary's house is David's|(gives|is) Mary's house|her house|Mary is the house|of the house of David as|Mary and .{0,20}David|woman in Galatians 4:4 and Mary are|Mary bears the Davidic|Mary was of Davidic|the seed of David reaches Christ by Mary's line, and that Mary is of|father of Mary|Mary's father|Davidic house for Mary)"
    X=r"(body placed in Mary|traced \"out of Mary|man named beside Mary|husband beside Mary|man's seed|human seed|child of Mary|child Mary bore|already taken|Joseph supplied|knowing act|sole human parent|pater \(|gennao \(|flesh-source in Mary|passes via Joseph)"
    if re.search(X,g): continue
    p=bool(re.search(M,g) or re.search(N,g)); c=bool(re.search(car,g))
    if not p: c=True
    if not re.search(r"(house|line|lineage|seed|tribe|descen|David|Juda|flesh|pedigree|offspring|Heli)",g): continue
    k='both' if p and c else 'plain' if p else 'other' if c else '??'
    rows.append((k,r['side'],r['cst'],r['run'],r['rnd'],f))
if len(sys.argv)>2:
    seen=set()
    for k in ('other','both','??','plain'):
        print('=====',k)
        for x in rows:
            if x[0]==k and x[5].lower() not in seen: seen.add(x[5].lower()); print(x[1][0],x[2][5:16],x[4],x[5][:150])
for name,sel in (('ALL',lambda x:True),('SINCE THE SORT IS IN THE CODE, 12-23 15:34',lambda x:x[2]>'2026-12-23 15:34')):
    c=collections.Counter((x[1],x[0]) for x in rows if sel(x)); d=collections.defaultdict(set)
    for x in rows:
        if sel(x): d[(x[1],x[0])].add(x[3])
    print(name); [print('  ',k,n,'lines in',len(d[k]),'debates') for k,n in sorted(c.items())]
