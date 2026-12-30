#!/usr/bin/env python3
"""Take a reply out of a finished play and put it under `plug` of a situation, ready to be changed.

  python3 -I take_reply.py <folder in runs> <stage> <seat> <situation to copy> <new situation file> [--set <path>=<words>] ...

The engine accepted that reply, so its form is right; change only the words. `--set decisions.*.reason=My words` puts the
words in that field of every entry; a number in place of `*` names one entry. Without `--set` the reply is copied unchanged.
"""
import glob, json, os, sys

def put(x, path, words):
    head, rest = path[0], path[1:]
    if isinstance(x, list):
        keys = range(len(x)) if head == '*' else [int(head)]
    else:
        keys = [head]
        if rest and head not in x: sys.exit(f'no field {head} in this reply; it has: {", ".join(x)}')
        if not rest and head not in x: sys.exit(f'no field {head} here; there are: {", ".join(x)}')
    n = 0
    for k in keys:
        if rest: n += put(x[k], rest, words)
        else: x[k] = words; n += 1
    return n

a = sys.argv[1:]; sets = []
while '--set' in a:
    i = a.index('--set'); sets.append(a[i + 1]); del a[i:i + 2]
if len(a) != 5: sys.exit(__doc__)
run, stage, seat, old, new = a
pages = sorted(glob.glob(os.path.join(run, 'pages', f'[0-9]*_{stage}_{seat}.txt')))
pages = [p for p in pages if os.path.basename(p).split('_', 1)[1] == f'{stage}_{seat}.txt']
if not pages: sys.exit(f'no page {stage}_{seat} in {run}/pages')
said = open(pages[0], encoding='utf-8').read().rsplit('\n\n===== REPLY\n', 1)[1]
try: reply = json.loads(said)
except ValueError:
    if sets: sys.exit('this reply is plain text, not JSON: copy it without --set and change it by hand')
    reply = said
for s in sets:
    path, words = s.split('=', 1); print(path, 'set in', put(reply, path.split('.'), words), 'place(s)')
S = json.load(open(old, encoding='utf-8')); S['name'] = os.path.splitext(os.path.basename(new))[0]
S.setdefault('plug', []).insert(0, {'stage': stage, 'seat': seat, 'reply': reply})
json.dump(S, open(new, 'w', encoding='utf-8'), indent=1, ensure_ascii=False); print('written:', new, '| taken from', pages[0])
