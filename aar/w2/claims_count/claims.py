import json,re,sys,collections
R={int(x['run']):x for x in json.load(open('rounds66_78.json'))}
ORD=['CR1','DR1','CR2','DR2','CR3','DR3','CR4','DR4']; RUNS=range(69,78); ORA={69:'C',73:'C'}
TAG=re.compile(r'\[L([1-4])\]')
START=re.compile(r'^[\s>*\-•\d.()]*\**\[L([1-4])\]')
REF=re.compile(r'\b(?:LINK|Link|link|step|Step|STEP|section|Section|steps|links|Links)\s*\d|\b[CD]\d\b|\b[IVX]+\.\d|\b\d[a-z]\b|above|quoted whole|\[(?:CR|DR)[1-4]\]|[Ff]ooted|FOOTED|\((?:\d? ?[A-Z][a-z]+ )?\d+:\d+')if False else re.compile(r'\b(?:LINKS?|[Ll]inks?|[Ss]teps?|STEP|[Ss]ections?)\s*[A-Z]?\d|\b[A-F]\d+\b|\babove\b|[Ff]ooted|FOOTED')
def unq(l): return re.sub(r'"[^"]*"','""',l)
def blocks(t):
    """yield (heading, lines) : a block ends at a heading, or at an [L1] line that follows an [L4] line"""
    cur=[];head='';seen4=False
    for l in t.split('\n'):
        if re.match(r'^\s*(#{1,6}\s|---+\s*$)',l) or re.match(r'^\s*\**(?:LINK|Link)\s*\d+',l):
            if cur: yield head,cur
            head=l;cur=[];seen4=False;continue
        m=START.match(l)
        if m and m[1]=='1' and seen4:
            yield head,cur; cur=[];seen4=False
        if m and m[1]=='4': seen4=True
        if l.strip(): cur.append(l)
    if cur: yield head,cur
def run():
    rows=[]
    for r in RUNS:
        for k in ORD:
            t=R[r][k] or ''
            side='Oracle' if ORA.get(r,'D')==k[0] else 'other'
            sec=''
            for h,b in blocks(t):
                tags=set()
                for l in b: 
                    for x in TAG.findall(unq(l)): tags.add(x)
                for l in b:
                    m=START.match(l)
                    if m and m[1]=='4':
                        miss=[x for x in '123' if x not in tags]
                        rows.append(dict(run=r,k=k,side=side,kind='L4 line',miss=''.join(miss),ref=bool(REF.search(unq(l)+' '+h)),l=l.strip(),h=h.strip()))
                    elif '[L4]' in unq(l) and not START.match(l):
                        miss=[x for x in '123' if x not in tags]
                        rows.append(dict(run=r,k=k,side=side,kind='inline L4',miss=''.join(miss),ref=bool(REF.search(unq(l))),l=l.strip(),h=h.strip()))
                    elif START.match(l) is None and re.search(r'\bMEANS\s*:|\b[Cc]hain\s*:|\bCHAIN\s*:',unq(l)):
                        miss=[x for x in '123' if x not in tags]
                        rows.append(dict(run=r,k=k,side=side,kind='MEANS or chain',miss=''.join(miss),ref=bool(REF.search(unq(l))),l=l.strip(),h=h.strip()))
    return rows
if __name__=='__main__':
    rows=run(); json.dump(rows,open('claims.json','w'))
    for kind in ('L4 line','inline L4','MEANS or chain'):
        print('##',kind)
        for side in ('Oracle','other'):
            c=collections.Counter((x['miss'] or 'none missing')+(' (names another block)' if x['miss'] and x['ref'] else '') for x in rows if x['kind']==kind and x['side']==side)
            print(side,sum(c.values()),dict(c.most_common()))
    print('by round, L4 line, any missing')
    for side in ('Oracle','other'):
        for n in '1234':
            a=[x for x in rows if x['kind']=='L4 line' and x['side']==side and x['k'][2]==n]
            print(side,'R'+n,len(a),'missing',sum(1 for x in a if x['miss']), collections.Counter(x['miss'] for x in a if x['miss']))
