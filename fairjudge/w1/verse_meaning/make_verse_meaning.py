# Builds the two arms from the frozen arm one prompt and the frozen inputs of git 6b24fd11f. python3 -I make_verse_meaning.py <next_test dir> <out dir>
import json,hashlib,sys
src,out=sys.argv[1:3]
md=lambda s:hashlib.md5(s.encode()).hexdigest()
base=open(src+'/p2_arm_one.txt',encoding='utf-8',newline='').read()
assert md(base)=='6cd3e51b4a2cde661f708454ff554036'
raw=open(src+'/next_test_inputs.json',encoding='utf-8',newline='').read()
assert md(raw)=='3461426528314792a547f8b1a921c1ce'
def rep(s,a,b):
    assert s.count(a)==1,(s.count(a),a); return s.replace(a,b)
R='''READ EACH VERSE FOR MEANING. Do this before you decide an entry.
- Take each verse that the entry's block quotes or names, and any supporting verse in the rounds that the step rests on, one at a time. Where the block gives only part of a verse, read the whole verse where the rounds give it.
- Under "says", write what that verse means, in its own words: who is named, and what is said of each one. Add nothing the verse does not say. Where no round gives the words of a verse, write NOT LAID.
- When every verse is written, read them together, precept upon precept. Then decide the entry under the checks below, from what the verses mean.
- Where the entry rests on no verse, "verses" is an empty list.

'''
H='AUDIT EACH ADMIN OPEN ENTRY AGAINST THESE EXACT CHECKS:'
a=rep(base,H,R+H)
a=rep(a,'omit it from "flags" (emit {"flags":[]} if none trigger).','omit it from "flags" (emit "flags":[] if none trigger) and write CONFIRM as its decision in "readings". An entry you flag has OBJECT as its decision.')
a=rep(a,'{"flags":[{"step1_idx"','{"readings":[{"step1_idx":<step1_idx>,"verses":[{"ref":"<Book Ch:V>","says":"<what the verse means>"}],"decision":"CONFIRM|OBJECT"}],"flags":[{"step1_idx"')
b=rep(a,"If the quoted rows still support the [L4], it is not circular.","If the quoted rows, by what they mean, still lead to the [L4], it is not circular. If they only leave room for it, and that side's answer is what leads to it, it is circular.")
b=rep(b,"the quoted rows still support the step","the quoted rows, by what they mean, still lead to the step")
items=[x for x in json.loads(raw) if x['id'].startswith('arm_one__')]; assert len(items)==8
res=[]
for n,s in (('arm_a',a),('arm_b',b)):
    open(f'{out}/p2_{n}.txt','w',encoding='utf-8',newline='').write(s); print(n,md(s),len(s.encode()))
    for x in items: res.append({**x,'id':x['id'].replace('arm_one__',n+'__'),'system':s})
t=json.dumps(res,ensure_ascii=False,indent=1)
open(out+'/verse_meaning_inputs.json','w',encoding='utf-8',newline='').write(t)
print('calls',sum(x['times'] for x in res),'file md5',md(t))
for x in items: print(x['id'][9:],md(x['user']))
