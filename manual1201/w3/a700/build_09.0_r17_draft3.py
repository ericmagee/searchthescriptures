import hashlib
T=open('/mnt/project-files/manual1201/w3/a700/part_09.0_r17_draft2.md').read()
assert hashlib.md5(T.encode()).hexdigest()=='312e2614d84e94503589b1fa886b919d'
a='parses up to the last "}" and takes only the string under `reasoning`. It takes no `reason` or `answer`, takes off no code fence and has no reading of a reply that does not parse; for those items such a reply is read as it is.'
assert T.count(a)==1
T=T.replace(a,'parses up to the last "}" (so words after the object do not stop the parse) and takes only the string under `reasoning`. It takes no `reason` or `answer`, takes off no code fence and has no reading of a reply that does not parse; for those items such a reply is read as its whole text. From whatever it reads, krulText cuts a closing block that opens with a blank line and "[AUDIT v".')
open('part_09.0_r17_draft3.md','w').write(T)
st='\n'+T+'\n'
print(len(T.split('\n')),len(T),hashlib.md5(T.encode()).hexdigest(),len(st),hashlib.md5(st.encode()).hexdigest())
