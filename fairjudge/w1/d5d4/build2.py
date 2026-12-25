import hashlib, json, sys
sys.path.insert(0,'.')
from blocks_d2 import INSERTS, REPLACE
md5=lambda s: hashlib.md5(s.encode()).hexdigest()
out={}
for n, ins in INSERTS.items():
    before=open(f's{n}_before.txt').read()
    after=before; marked=before
    pairs=[]
    for pre, post, blk in ins:
        old=pre+post
        assert before.count(old)==1, (n, old)
        new=pre+blk+'\n\n'+post
        after=after.replace(old,new); marked=marked.replace(old, pre+'>>> ADDED >>>\n'+blk+'\n<<< END ADDED <<<\n\n'+post)
        pairs.append({'old':old,'new':new})
    for old,new in REPLACE.get(n,[]):
        assert before.count(old)==1, old
        after=after.replace(old,new); marked=marked.replace(old,'[[CHANGED: was "'+old.strip()+'"]] >>> '+new.strip()+' <<<' if not old.startswith(' ') else old[:len(old)-len(old.lstrip())]+'[[CHANGED: was "'+old.strip()+'"]] >>> '+new.strip()+' <<<')
        pairs.append({'old':old,'new':new})
    open(f's{n}_after.txt','w').write(after)
    json.dump(pairs, open(f'pairs_s{n}_d2.json','w'), ensure_ascii=False, indent=1)
    out[n]=dict(before_len=len(before),before_md5=md5(before),after_len=len(after),after_md5=md5(after),added=len(after)-len(before))
    hdr=f"# Sight {n} summary as it would read after the change (W1 draft 2)\n\nAdded text is marked `>>> ADDED >>>` ... `<<< END ADDED <<<`. Changed sentences are marked `[[CHANGED: was \"...\"]] >>> new <<<`; nothing else is changed or removed. Title, notes and every other field are unchanged.\n\n- current summary: {len(before):,} characters, md5 {md5(before)}\n- after: {len(after):,} characters, md5 {md5(after)} (plain text in s{n}_after.txt)\n\n---\n\n"
    open(f's{n}_after_marked.md','w').write(hdr+marked)
print(json.dumps(out,indent=1))
