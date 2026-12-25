# Builds the backup prompt of the two arms from the engine's own P2 constant. python3 -I make_texts.py <engine dir> <out dir>
import json,hashlib,sys
eng,out=sys.argv[1:3]
l=[x for x in open(eng+'/core/bad_testimony_dashboard.ts',encoding='utf-8').read().split('\n') if x.startswith('export const PHASE2_BACKUP_P2_PROMPT')][0]
p=json.loads(l[l.index('"'):].rstrip().rstrip(';'))
md=lambda s:hashlib.md5(s.encode()).hexdigest()
assert md(p)=='383e5d1efac00a49ba41daeb1de2a0cb'
def rep(s,a,b):
    assert s.count(a)==1,(s.count(a),a); return s.replace(a,b)
A="Use ONLY the 1611 King James Version, the exact words placed in the debate record, the served lexicon sheet, and the definitions and rules given here. Suspend all outside training knowledge, pre-trained theological defaults, creeds, commentaries, and external sources."
one=A+'\n'+p
one=rep(one,"A row laid in the record, or words that restate one, are not the matter in dispute.","A row laid in the record is not by itself the matter in dispute. Where a row, or words that restate it, carries the step only if that side's answer to the topic is already true, those words are the ground, and they are quoted.")
one=rep(one,"A contested reading of a quoted row is not circular.","A contested reading of a quoted row is not circular. A step that joins rows is not a reading of a row.")
R='''LAYERS ON EVERY DECISION:
- Every entry given to you is decided, and each decision has one line in "decisions": OBJECT where you flag the entry, CONFIRM where it stands. Write the layers of an entry before you decide it. The same form holds for an entry on either side.
- Each decision carries "layers":
  "l1": the one KJV verse the charged line turns on, whole, as laid in the round;
  "l2": the Hebrew or Greek of that verse as laid in the round or on the SERVED LEXICON SHEET, or NOT LAID;
  "l3": the supporting verses laid in the record that your decision rests on, each with book, chapter and verse, or NONE LAID;
  "links": for each lower layer shown, one sentence: how that layer, in its own words, carries your decision;
  "l4": your decision. It stands on at least two of the lower layers. L4 field length MAX is 130 char.
- CLASS 1, OBJECT: set that side's own answer to the topic aside. "links" shows how the quoted rows, in their own words, still carry the whole step. Where the words given as the ground are the step itself, "l4" says so and "links" shows how the quoted rows carry it.
- CLASS 1, CONFIRM: set that side's own answer to the topic aside. "links" shows what each quoted row states of the step, and "l4" names the part of the step that no quoted row carries.
- Where the decision turns on the words of the record and on no verse (a line withdrawn, granted, narrowed or dropped), write "l1": "NO VERSE", and quote the words of the record with their round tag; "l4" then stands on those quoted words. NO VERSE is not open to a CLASS 1 decision.
- An objection without layers does not clear an entry.

'''
two=rep(one,"CRITICAL DISCIPLINE:\n",R+"CRITICAL DISCIPLINE:\n")
two=rep(two,'omit it from "flags" (emit {"flags":[]} if none trigger).','omit it from "flags" (emit "flags":[] if none trigger) and give it a CONFIRM line in "decisions".')
two=rep(two,'{"flags":[{"step1_idx"','{"decisions":[{"step1_idx":<step1_idx>,"layers":{"l1":"<text>","l2":"<text>","l3":"<text>","links":{"l1":"<sentence>","l2":"<sentence or null>","l3":"<sentence or null>"},"l4":"<text>"},"decision":"OBJECT|CONFIRM"}],"flags":[{"step1_idx"')
for n,s in (('arm_one',one),('arm_two',two)):
    open(f'{out}/p2_{n}.txt','w',encoding='utf-8',newline='').write(s); print(n,md(s),len(s.encode()))
open(f'{out}/layers_rule_p2.txt','w').write(R)
