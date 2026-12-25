import hashlib
A='/mnt/project-files/manual1201/w3/a700/'
s=open(A+'part_09.3_draft3.md',newline='').read()
assert hashlib.md5(s.encode()).hexdigest()=='e1d7cb2c2c7bdb603fe22abd875e0c3f'
old='whether the gate re-runs their rules is not checked.'
assert s.count(old)==1
# W1 Wall 13565 (Revision 18, fix 18D pkgEB7: LIB 1752, 1824, 1831)
s=s.replace(old,old+' Today pkgEB7 no longer keeps the narrow behaviour: the gate holds a B7 check of its own (source "E-GATE B7"), cured by the B7 cure.')
print(hashlib.md5(s.encode()).hexdigest(),len(s))
