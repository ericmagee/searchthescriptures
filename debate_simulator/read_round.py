#!/usr/bin/env python3
"""Print the rounds of a stored debate as they stand, to copy words for `start.edits` or for a quotation.

  python3 -I read_round.py <file in material> [<round> [<words to find>]]

Without a round it lists the rounds and their length. With words it prints only the lines that hold them.
"""
import gzip, json, os, sys

if len(sys.argv) < 2:
    sys.exit(__doc__)
sys.stdout.reconfigure(encoding='utf-8')
name = sys.argv[1]
path = name if os.path.exists(name) else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'material', name)
with gzip.open(path, 'rt', encoding='utf-8') as f:
    rounds = json.load(f).get('rounds') or {}
if len(sys.argv) < 3:
    for k, v in rounds.items():
        print(k, len(str(v)), 'characters')
elif sys.argv[2] not in rounds:
    sys.exit(f'no round {sys.argv[2]}; this debate holds: ' + ', '.join(rounds))
else:
    text = str(rounds[sys.argv[2]])
    lines = [x for x in text.split('\n') if sys.argv[3] in x] if len(sys.argv) > 3 else [text]
    print('\n'.join(lines) if lines else 'these words do not stand in that round')
