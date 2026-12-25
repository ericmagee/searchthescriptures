import hashlib
T=open('/mnt/project-files/manual1201/w3/a700/part_09.0_draft3.md').read()
assert hashlib.md5(T.encode()).hexdigest()=='3668fe3bfa481c1b6a693bd0ba79a053' and len(T)==39311
old='A JSON object whose lines stand under any other key is not unwrapped and is read as prose. Any other reply is read as text.'
assert T.count(old)==1
new=old+' The four cure readers that read a reply themselves call cureUnwrap first, on the same reply: kagCure (a K-AG item), kkjvCure (a K-KJV item), mlsCure (a K-ML or K-SU item) and rudCure (a K-RUD item). So a reply that is a JSON object, or stands in a code fence, is read by them from the same string the line reader reads.'
T=T.replace(old,new)
old2='a reply in the cure_lines form is live and UNEXERCISED until a run.'
assert T.count(old2)==1
T=T.replace(old2,'a reply in the cure_lines form, and the four cure readers reading an unwrapped reply, are live and UNEXERCISED until a run.')
open('part_09.0_r17_draft1.md','w').write(T)
st='\n'+T+'\n'
print(len(T.split('\n')),len(T),hashlib.md5(T.encode()).hexdigest(),len(st),hashlib.md5(st.encode()).hexdigest())
assert '—' not in T.replace('an em dash','')
