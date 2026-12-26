#!/usr/bin/env python3
"""Sets the first request of each model beside the same request with the words of the live site (walk_off) and beside the stored
request of the debate, and writes WALK.md. Run after both walks: python3 make_walk_report.py"""
import gzip, json, os
H = os.path.dirname(os.path.abspath(__file__))
WHO = {'terra': ('chatgpt', 'Terra 6.1'), 'spark': ('spark', 'Spark 1.3'), 'sol': ('sol', 'Sol 6.1'), 'sol62': ('sol62', 'Sol 6.2, Central Enforcer')}
DEB = {'2': '1224_2220', '3': '1225_1329'}
lines = lambda t: [x.strip() for x in t.split('\n') if x.strip()]
def text(d, s, w): return open(f'{H}/{d}/first_s{s}_{w}.txt').read()
def head(t): return t.split('SHARED CANONICAL CHECKLIST')[0]
def split_sheet(ls):
    """The sheet of Hebrew and Greek is counted, not printed."""
    at = next((i for i, x in enumerate(ls) if x.startswith('THE SERVED SHEET: THE HEBREW AND GREEK')), len(ls))
    end = next((i for i in range(at, len(ls)) if ls[i].startswith(('SHARED CANONICAL', 'THE AGREEMENT YOU', 'YOUR AGREEMENT'))), len(ls))
    return ls[:at] + ls[end:], ls[at:end]
out = ['# THE FREE WALK: THE FIRST REQUEST OF EACH MODEL', '', 'NEW = a line that stands only in the trial. OLD = a line that stands only in the request it is compared with. Whole lines.', '']
same = {}
for s in '123':
    for w, (seat, name) in WHO.items():
        on, off = lines(text('walk', s, w)), lines(text('walk_off', s, w))
        new, old = [x for x in on if x not in set(off)], [x for x in off if x not in set(on)]
        key = json.dumps([new, old])
        out += [f'## Stage {s}, {name}', '', f'### A. Against the same request with the words of the live site: {len(new)} new, {len(old)} old']
        if key in same: out += [f'The same lines as {same[key]}.']
        else:
            same[key] = f'stage {s}, {name}, part A'
            out += [f'- OLD: {x}' for x in old] + [f'- NEW: {x}' for x in new]
        out.append('')
        if s == '1': continue
        c = json.loads(gzip.open(f'{H}/inputs/{DEB[s]}.json.gz').read())
        if w == 'sol62':
            st, tr, lv = head(c['enforcer_prompt_sent']), head(text('walk', s, w)), head(text('walk_off', s, w))
            note = ' (to the checklist: the record keeps the first 24,000 characters of this request)'
            st = '\n'.join(x for x in st.split('\n') if x.strip() not in ('[SYSTEM]', '[USER]', '[ASSISTANT]'))
            for m in c['enforcer_posture_exchanges'][seat]['exchange']:
                if m['role'] == 'assistant': st = st.replace(m['content'].strip(), '')
        else:
            t = next(j for j in c['panel_judgments'] if j['seat'] == seat)['conversation_messages'][:4]
            st, tr, lv, note = '\n'.join(m['content'] for m in t if m['role'] != 'assistant'), text('walk', s, w), text('walk_off', s, w), ''
        whole = split_sheet(lines(text('walk', s, w)))[1]
        a, (b, sheet), l = lines(st), split_sheet(lines(tr)), set(lines(lv))
        new, old = [x for x in b if x not in set(a)], [x for x in a if x not in set(b) | set(sheet)]
        live, words = [x for x in new if x in l], [x for x in new if x not in l]
        out += [f'### B. Against the request that the debate stored{note}',
                f'1. {len(words)} new lines are the new signed words (part A).',
                f'2. {len(live)} new lines and {len(old)} old ones come from builds that went live after that debate, or are the old side of the new words.',
                f'3. The sheet of Hebrew and Greek, live since 12-24, is new: {len(whole)} lines.']
        k = json.dumps([live, old])
        if k in same: out += [f'The lines of 2 are those of {same[k]}.', '']
        else:
            same[k] = f'stage {s}, {name}, part B'
            out += [f'- OLD: {x}' for x in old] + [f'- NEW: {x}' for x in live] + ['']
out += ['# EVERY CALL OF THE WALK', '', 'most = whole request at the full price and the largest reply; long = what was sent before from the cache and a long reply (8,000 tokens in stage 1, 32,000 in 2 and 3).', '']
for s in '123':
    for w, (_, name) in WHO.items():
        c = json.load(open(f'{H}/walk/report_s{s}_{w}_r1.json'))['calls']
        out += [f'## Stage {s}, {name}: {len(c)} calls', '', '| call | characters sent | of them sent before | most $ | long $ |', '|---|---|---|---|---|'] + [f"| {x['label']} {x['stage']} | {x['chars']} | {x['cached']} | {x['most']} | {x['long']} |" for x in c] + ['']
open(f'{H}/WALK.md', 'w').write('\n'.join(out))
print(len('\n'.join(out)))
