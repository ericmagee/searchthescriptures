import subprocess,sys,itertools
D,apply,revert=sys.argv[1:4]
def q(s,f=False):
    r=subprocess.run(['/usr/lib/postgresql/16/bin/psql','-h',D,'-U','postgres','-d','postgres','-v','ON_ERROR_STOP=1','-qAt']+(['-f',s] if f else ['-c',s]),capture_output=True,text=True)
    if r.returncode: sys.exit(r.stderr)
    return r.stdout.strip()
q('setup.sql',True); q('deps.sql',True); 
LA='NOT COUNTED: 3 RULINGS WITHOUT LAYERS: DEFENDER: D1'; US='NOT COUNTED: 5 ITEMS WITHOUT A GRADE: DEFENDER: V5 | CHALLENGER: P7'
W={'D':'DEFENDER WINS','C':'CHALLENGER WINS','U':'UNDERDETERMINED'}
n=0
def case(seats):
    global n; n+=1; i='00000000-0000-0000-0000-%012d'%n
    q(f"insert into debate_results(id,debate_date,engine,created_at,panel_expected,run_token) values('{i}','2026-12-24','x','2026-12-24',array{[s[0] for s in seats]!r},'t{n}')")
    for seat,tag,w,head in seats:
        raw=(head+'\n\n' if head else '')+f'RESULT: {W[w]}\n[AUDIT v61: ENGINE RESULT -- SEAT: {seat}; WORD: {W[w]}; X]'
        ds='SELF-SUPPORTED' if w=='D' else 'COLLAPSED'; cs='SELF-SUPPORTED' if w=='C' else 'COLLAPSED'
        q(f"insert into debate_judgments(debate_id,judge_seat,verdict_raw,verdict_tag,defense_standing,conceded_links,challenge_standing,challenger_conceded_links,truncated,created_at,drv_uncured) values('{i}','{seat}','{raw}','{tag}','{ds}',{0 if w=='D' else 2},'{cs}',{0 if w=='C' else 2},false,now(),{1 if head else 0})")
    q(f"select derive_debate_outcome('{i}')"); return q(f"select coalesce(outcome,'null')||' | '||coalesce(panel_split,'null') from debate_results where id='{i}'")
T={'D':'HELD','C':'BROKEN','U':'PARTIAL'}
def table(h):
    out={}
    for a,b in itertools.product('DCU',repeat=2):
        for same in (True,False):
            ta,tb=('PARTIAL','PARTIAL') if same else (T[a],T[b])
            out[f'{ta}/{W[a]} + {tb}/{W[b]}']=case([('a',ta,a,None),('b',tb,b,None),('c','HELD','D',h)])
    out['one judge left']=case([('a','HELD','D',None),('b','HELD','D',h),('c','HELD','D',h)])
    out['none left out, three judges D D C']=case([('a','HELD','D',None),('b','HELD','D',None),('c','BROKEN','C',None)])
    return out
MD="select md5(replace(prosrc,chr(13)||chr(10),chr(10))) from pg_proc where proname='derive_debate_outcome'"
q(revert,True); print('live today ',q(MD)); a0=table(LA); u0=table(US)
q(apply,True); print('after apply',q(MD)); a1=table(LA); u1=table(US)
q(revert,True); print('reverted   ',q(MD))
print('missing layers rows unchanged by the change:',a0==a1,len(a0)); print('unfinished sheet rows act as missing layers rows after it:',u1==a1)
for k in u1: print(f"{'CHANGED ' if u0[k]!=u1[k] else '        '}{k}: {u0[k]}  ->  {u1[k]}" if u0[k]!=u1[k] else f'        {k}: {u1[k]}')
