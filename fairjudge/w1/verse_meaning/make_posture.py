# Posture draft 6 with its line breaks. python3 -I make_posture.py <reader_posture_w1_d6.md> <sent_payload_samples.json> <out file>
import json,re,sys,hashlib
src,sent,out=sys.argv[1:4]
b=open(src,encoding='utf-8').read().split('```')[1].strip('\n')
p=json.load(open(sent,encoding='utf-8'))['samples'][0]['messages'][1]['content']
H='READER POSTURE FOR ACCEPTANCE'; assert p.startswith(H)
mantra=p[len(H):p.index('You are a reader of the Bad Testimony')]
i=b.index('<JUDGE_ENFORCER'); j=b.index('>',i)+1
t=b[:i]+mantra.strip()+b[j:]
sq=lambda s:re.sub(r'\s+','',s)
print('same words as sent',sq(t)==sq(p),'line breaks',t.count('\n'),'sent',p.count('\n'))
open(out,'w',encoding='utf-8',newline='').write(t); print('md5',hashlib.md5(t.encode()).hexdigest())
