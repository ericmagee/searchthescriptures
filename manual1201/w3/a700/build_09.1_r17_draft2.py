import hashlib
src='/mnt/project-files/manual1201/w3/a700/part_09.1_r17_draft1.md'
T=open(src).read(); assert hashlib.md5(T.encode()).hexdigest()=='d4d14a9df64a0ad1ed4dd081d0b3e4c3' and len(T)==57213
L=T.split('\n')
def rep(n,old,new):
    assert L[n-1].count(old)==1,(n,old[:60],L[n-1].count(old)); L[n-1]=L[n-1].replace(old,new)
# D1 (W4-1) line 44
rep(44,'a colon may follow KEEP, the colon after CHANGE TO may be left out, and a KEEP may be followed by its reason)',
 'a colon may follow KEEP, and the colon after CHANGE TO may be left out; the word TO may also be left out, so that `CHANGE <line>` and `CHANGE: <line>` are read as CHANGE TO, at the send-back, at the gate and in the dash form; in the `||` form a reason after KEEP is read only from a third `||` field)')
# D2 (W4-4) line 44
rep(44,'(Send Back Record and the gate reader; Send Back Build reads the judge\'s stored text the same way).',
 '(Send Back Record and the gate reader). Send Back Build reads the judge\'s stored text otherwise: it parses the trimmed text as JSON, with no code fence stripped and no cut when the parse fails, and takes `reasoning`, then `reason`, then `answer`; a text that does not parse is read as plain text.')
# D3 (W4-5) line 44
rep(44,'A CHANGE TO that gives no line and only points to one ("the replacement line above", "in the replacement", "as stated above", "regraded UNDERDETERMINED") takes the one other line of the same reply that has the label and form of the flagged line.',
 'At the send-back only (Send Back Record and its Alt and R2 Alt copies; not the gate reader), a CHANGE TO that gives no line and only points to one takes the one other line of the same reply that has the label and form of the flagged line. The pointing words read are: "replacement line above", with or without one word between "replacement" and "line"; "in the replacement"; "as specified", "as set out", "as stated", "as written", "as shown" or "as corrected", followed by "above" or "below"; and "regrade" or "regraded" followed by UNDERDETERMINED, STANDS, DEFENDER or CHALLENGER.')
# D4 (W1 13237 statuses) line 44
rep(44,'How a seat is counted does not change: the panel counts the result derived from the corrected lines.',
 'How a seat is counted does not change: the panel counts the result derived from the corrected lines. Status: RESULT DIFFERS raised from a send-back change is shown by a run; RESULT DIFFERS raised on a seat with no send-back change, the ENGINE RECORD ONLY lines and "(tie rule)" are live and UNEXERCISED until a run.')
# D5 (W4-7) line 44
rep(44,'and the count line change moves the premise from COUNTED to SPARED (pkgPS).',
 'and the count line change moves the premise from COUNTED to SPARED (pkgPS). The round in the bracket of the new ANSWER CHECK sets the side (a C round is the DEFENDER side). The premise presses the verse when the count line\'s "Premise p" segment names the verse reference, or when the press ledger for that premise holds the verse.')
# D6 (W4-8) line 45
rep(45,'When the gate holds an E-GATE M item and a NOT APPLIED item refused by the premise-scope test (pkgPS), Gate Build adds:',
 'When the gate holds an E-GATE M item and a NOT APPLIED item refused by the premise-scope test (pkgPS), on the same side or not, Gate Build (not Late Gate Build) adds:')
# D7 (W4-9) line 46
rep(46,'the panel counts the result derived from the corrected lines"). When','the panel counts the result derived from the corrected lines (ruling 428, WALL-13194)"). When')
rep(46,'and the shift is tied to the change that caused it. Status: live and UNEXERCISED until a run.',
 'and the shift is tied to the change that caused it. Status: the KEEP on a RESULT DIFFERS item at the gate is shown by a run, and so is a seat removed for another uncured item after that KEEP; the KEEP at the late gate and the shift rule are live and UNEXERCISED until a run.')
# D8 (W4-10) line 53
rep(53,'The item is not raised at the gate or the late gate for a seat whose E-KSC item was left uncured at the send-back, so one fault is not counted twice.',
 'The item is not raised at the gate or the late gate for a seat whose text holds "[AUDIT v48: KEYSTONE CONSISTENCY UNCURED", or whose E-KSC item was answered with anything other than a CHANGE, so one fault is not counted twice.')
body='\n'.join(L)
open('part_09.1_r17_draft2.md','w').write(body)
st='\n'+body
print(len(L),len(body),hashlib.md5(body.encode()).hexdigest(),len(st),hashlib.md5(st.encode()).hexdigest())
assert '—' not in body.replace('`(?:--|—|–','')
