# Writes situations/INDEX.md: each kept situation with its `about` line. python3 -I make_index.py, from this folder.
import json, glob, os
rows = []
for f in sorted(glob.glob('situations/*.json')):
    d = json.load(open(f, encoding='utf-8')); a = ' '.join(str(d.get('about', '')).split()); rows.append((d.get('name') or os.path.basename(f)[:-5], 'PAID' if d.get('models') else 'free', a.replace('|', '/')))
open('situations/INDEX.md', 'w', encoding='utf-8').write('# The kept situations\n\nMade by `make_index.py` from the `about` line of each file. A paid one calls a model.\n\n| Name | Cost | What it is for |\n|---|---|---|\n' + ''.join(f'| `{n}` | {c} | {a} |\n' for n, c, a in rows)); print(len(rows))
