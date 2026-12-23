import subprocess,re
H=subprocess.run(['git','-C','/home/claude/searchthescriptures','show','3b1d2d21f:reports/phase2_fair_harness_frozen.md'],capture_output=True,text=True,check=True).stdout.replace('\r\n','\n')
bl=re.findall(r'```text\n(.*?)\n```',H,re.S)
P=[b for b in bl if b.startswith(('You are auditing a completed','You are the Backup Auditor','You are performing the SINGLE'))]
assert len(P)==3
def rep(t,o,n,c=1):
    assert t.count(o)==c,(t.count(o),o[:70]); return t.replace(o,n)
C1old=re.search(r'- CLASS 1, circular footing:.*',P[0]).group(0)
C1new='''- CLASS 1, circular footing: the [L4] is reached only by taking the matter in dispute as given. It has two forms: (i) the [L4] takes the matter in dispute itself as one of its grounds; (ii) it rests on another link of the same side that itself takes the matter in dispute as given, or that rests back on the link it is lent to. TEST: set that side's own answer to the topic aside. If the quoted rows still support the [L4], it is not circular. A link that rests on another link with that link's own two lower layers shown is not circular, unless what it borrows is the matter in dispute itself; then form (i) governs. A keystone drawn from its own side's links is not circular for that reason. An inference about what a person knew, held or wished is not circular unless it is used as a ground for that side's answer to the topic. A ground that the opposing side has granted in its own words is not circular. That no quoted row states an [L4] is never a fault by itself. An inferred act, such as a begetting or a knowing, is an [L4] and is tested by its footing. A contested reading of a quoted row is not circular. A CLASS 1 entry gives `disputed_ground_used`, with its round tag: for form (i), that side\'s own words in which it takes its own answer to the topic as a ground for the step; for form (ii), the words that rest on the other link. Those words stand in the same block as the step, or in a link that block names. A clause of the charged line that states that side\'s answer to the topic may be the ground; the whole line may not. It is the ground only where the rest of that line is drawn from it. A line that is itself the inference its block reaches has no ground in itself and is tested by its footing. A row laid in the record, or words that restate one, are not the matter in dispute. Where no such words stand there, there is no CLASS 1 entry.'''
out=[]
for i,t in enumerate(P):
    t=rep(t,C1old,C1new)
    t=rep(t,'An open withdrawal, a grant, and a declared narrowing are not silent.','An open withdrawal, a grant, and a declared narrowing are not silent. A link that a later round\'s form does not call for is not dropped because that round does not repeat it.')
    t=t.replace('"disputed_ground_used":"<verbatim or null>"','"disputed_ground_used":"<verbatim with round tag, or null>"')
    out.append(t)
a,b,c=out
a=rep(a,'You are auditing a completed 8-round debate neutrally across BOTH sides (DEFENDER [CR1]-[CR4] and CHALLENGER [DR1]-[DR4]).','You are auditing the rounds of a debate neutrally across BOTH sides (DEFENDER [CR1]-[CR4] and CHALLENGER [DR1]-[DR4]). Where the debate has not closed, `status_at_close` is the state after the last round shown.')
b=rep(b,'for one completed 8-round debate.','for the rounds of one debate.')
c=rep(c,'(6) all 8 debate rounds.','(6) the debate rounds.')
c=rep(c,'- For each flagged/audited Step 1 entry','- Answer every flag: the `rationale` names the flag and says whether it is right, from the words of the round. A flag may be right against you, and it may be wrong.\n- For each flagged/audited Step 1 entry')
MAIN=open('main10.md').read()
app='\n\n'.join(f'### {n}\n\n```\n{t}\n```' for n,t in zip(['P1. First reading (GLM and Luna, each alone, the same text)','P2. The backup\'s check of the first model\'s entries (Luna)','P3. The first model answers the backup (GLM)'],(a,b,c)))
open('phase2_design_w1_d10.md','w').write(MAIN.replace('@@APP@@',app))
print(len(MAIN),[len(x) for x in out])
