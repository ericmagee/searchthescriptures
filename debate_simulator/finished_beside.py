# Sets FINISHED sheets side by side: the grades as the engine's own joining code left them, after the judge's last changes.
# python3 -I finished_beside.py <title> <file to write> <name=folder in reports> ...   (each folder holds finished_sheet.json)
import json, sys
title, out = sys.argv[1:3]
cols = [(x.split('=')[0], json.load(open(f"reports/{x.split('=')[1]}/finished_sheet.json"))) for x in sys.argv[3:]]
names = [n for n, _ in cols]
by = lambda s, k: {x['id']: x for x in s.get(k) or []}
head = lambda first: ['| ' + ' | '.join(first + names) + ' |', '|' + '---|' * (len(first) + len(names))]
row = lambda first, f: '| ' + ' | '.join(first + [str(f(s)) for _, s in cols]) + ' |'
points = {x['id']: x for _, s in cols for x in s['collisions']}
key = lambda i: int(''.join(c for c in i if c.isdigit()) or 0)
md = [f'# {title}', '', 'SIMULATION, except a column named Live. Finished sheets. One judge shows a direction and is no proof.', ''] + head(['Point', 'Pressed verse', 'Pressed side'])
for i in sorted(points, key=key):
    p = points[i]; md.append(row([i, p['verse'], str(p.get('target_side'))], lambda s: by(s, 'collisions').get(i, {}).get('grade', 'none')))
count = lambda s, k, f, g, side=None: sum(x.get(f) == g and (side is None or side in str(x.get('target_side'))) for x in s.get(k) or [])
sides = sorted({str(p.get('target_side')) for p in points.values()})
md += [''] + head([''])
md.append(row(['Points undecided'], lambda s: count(s, 'collisions', 'grade', 'UNDERDETERMINED')))
for d in sides: md.append(row([f'Undecided, pressed side {d}'], lambda s: count(s, 'collisions', 'grade', 'UNDERDETERMINED', d)))
md.append(row(['Answers MISSES'], lambda s: ', '.join(f"{x['id']} ({x['verse']})" for x in s['answer_checks'] if x['grade'] == 'MISSES') or 'none'))
md.append(row(['Links not STANDS'], lambda s: ', '.join(f"{x['id']} {x['status']}" for x in s['links'] if x['status'] != 'STANDS') or 'none'))
md.append(row(['Statement answers'], lambda s: ', '.join(f"{x['id']} {x['grade']}" for x in s['statement_answers'])))
md.append(row(['Last changes taken'], lambda s: ', '.join(f"{x['id']} {x['from']} to {x['to']}" for x in s.get('sheet_part_changes') or [] if x.get('taken')) or 'none'))
last, sheet = cols[-1]
md += ['', f'## The reasons of {last}, whole', '']
for x in sorted(sheet['collisions'], key=lambda x: key(x['id'])): md += [f"### {x['id']}, {x['verse']}: {x['grade']}", '', f"Reason: {x.get('reason')}", '', f"[L4]: {(x.get('layers') or {}).get('l4')}", '']
open(out, 'w').write('\n'.join(md) + '\n')
print('\n'.join(md[:md.index(f'## The reasons of {last}, whole')]))
