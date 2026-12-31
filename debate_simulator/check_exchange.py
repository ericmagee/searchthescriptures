# python3 -I check_exchange.py <run folder of the stored debate on the same engine> <run folder of the turned debate>: every press of the stored debate must stand in the turned one, on the same link of the other seat, with the same verses.
import json, os, sys
R = os.path.dirname(os.path.abspath(__file__))
def made(run):
    s = json.load(open(f'{R}/runs/{run}/state.json')); return s.get('state', s)['canonical_checklist']
a, b = made(sys.argv[1]), made(sys.argv[2])
O = {'DEFENDER': 'CHALLENGER', 'CHALLENGER': 'DEFENDER'}; L = {'DEFENDER': 'def_link', 'CHALLENGER': 'chal_link'}
def rows(c, turned): return [(x['id'], O[x['target_side']] if turned else x['target_side'], str(x[L[x['target_side']]])[1:], tuple(sorted(x['verses']))) for x in c['collisions']]
A, B = rows(a, False), rows(b, True); bad = 0
if not A or not B: sys.exit('NOTHING TO COMPARE: no presses read')
for p in A:
    q = [x for x in B if x[1:] == p[1:]]
    if len(q) == 1: print(p[0], '->', q[0][0], '|', p[1], p[2])
    else:
        bad += 1; near = [x for x in B if x[1:3] == p[1:3]]; print(p[0], 'NOT THE SAME |', p[1:], '| turned:', near)
print('PRESSES', len(A), 'stored,', len(B), 'turned,', bad, 'not the same'); sys.exit(1 if bad or len(A) != len(B) else 0)
