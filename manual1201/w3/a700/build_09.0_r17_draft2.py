import hashlib
T=open('/mnt/project-files/manual1201/w3/a700/part_09.0_r17_draft1.md').read()
assert hashlib.md5(T.encode()).hexdigest()=='c50baaf6e6bc1310384c354a8d92df12'
def rep(a,b):
    global T
    assert T.count(a)==1,a[:60]; T=T.replace(a,b)
rep('is read by them from the same string the line reader reads.',
    'is read by them from the same string the line reader reads. Two cure readers do not call it: krulCure and krulRestated (K-RUL, K-CMT and K-CMTL items) read the reply through krulText, which, for a reply that opens with "{", parses up to the last "}" and takes only the string under `reasoning`. It takes no `reason` or `answer`, takes off no code fence and has no reading of a reply that does not parse; for those items such a reply is read as it is. The reading from the text after the key, of a reply that does not parse, holds in the cure, gate, merge and panel nodes; the three Judge Enforcer Build nodes (panel, Alt and R2 Alt) carry a second cureUnwrap that returns a reply that does not parse unchanged.')
rep('Status: the cache read on cure calls and the reading of a reply from its `reasoning` string are shown by runs; a reply in the cure_lines form, and the four cure readers reading an unwrapped reply, are live and UNEXERCISED until a run.',
    'Status: the cache read on cure calls is shown by runs for the qwen and grok seats, and the cure calls to the OpenAI seats read nothing from cache in a run; the reading of a reply from its `reasoning` string is shown by runs; mlsCure reading a reply that is a JSON object, on a K-SU item, is shown by a run; a reply in the cure_lines form, a reply in a code fence, and kagCure, kkjvCure, rudCure, and mlsCure on a K-ML item, reading an unwrapped reply are live and UNEXERCISED until a run.')
open('part_09.0_r17_draft2.md','w').write(T)
st='\n'+T+'\n'
print(len(T.split('\n')),len(T),hashlib.md5(T.encode()).hexdigest(),len(st),hashlib.md5(st.encode()).hexdigest())
assert '—' not in T.replace('an em dash','')
