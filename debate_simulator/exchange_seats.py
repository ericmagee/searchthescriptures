# Turns the seats of a stored debate round and changes nothing else: python3 -I exchange_seats.py <start file in material> <name>
# The words of the Defender become those of the Challenger and the other way; round names, link names and the names of the sides go with them.
# The engine reads the presses of the Challenger in [DR2] and those of the Defender in [CR3], so the press section of each side goes, word for word,
# to the round in which its new seat presses. Every answer still comes after the press it answers. A press quoted elsewhere with its round keeps the old round number.
# An item of that list that names no link gets the name of its link from the stored checklist: `LINK 3: `. No other word is added.
# Writes material/<name>.txt, to be named under `start.made`. check_exchange.py sets the presses the engine then reads beside those of the stored debate.
import gzip, json, os, re, sys
R = os.path.dirname(os.path.abspath(__file__))
PAIR = {'CR': 'DR', 'DR': 'CR', 'DEFENDER': 'CHALLENGER', 'CHALLENGER': 'DEFENDER', 'Defender': 'Challenger', 'Challenger': 'Defender', 'defender': 'challenger', 'challenger': 'defender', 'D': 'C', 'C': 'D'}
FORM = re.compile(r'DEFENDER|CHALLENGER|[Dd]efender|[Cc]hallenger|\b[CD]R(?=[1-4]\b)|\b[CD](?=[1-9]\b)')
HEAD = re.compile(r"^#+ .*UNSUPPORTED-L4 PREMISES.*\n|^\W*UNSUPPORTED-L4 PREMISES\W*\n", re.M)
turn = lambda t: FORM.sub(lambda m: PAIR[m.group(0)], t)
def cut(t, k):
    """The round without its press section, and the section without its heading."""
    m = [m for m in HEAD.finditer(t) if m.start() < t.index('PRESSED WITH')]
    if not m: sys.exit(f'{k}: no heading over the presses')
    return t[:m[-1].start()], t[m[-1].end():]
def named(t, links):
    """In [DR2] the engine takes an item only where it names its link. An item that names none gets the link the stored checklist holds for it, as `LINK 3: `."""
    out, n = [], 0
    for line in t.split('\n'):
        m = re.match(r'(\d+)\. (.*)', line)
        if m and int(m[1]) == n + 1:
            n += 1
            if not re.search(r'\b(?:LINK |D)\d', m[2]):
                if len(links) != len(re.findall('^PRESSED WITH', t, re.M)): sys.exit(f'item {n} names no link, and the checklist does not hold one press for each item')
                line = f'{m[1]}. LINK {links[n - 1]}: {m[2]}'
        out.append(line)
    return '\n'.join(out)
def exchange(r, checklist):
    links = [str(c['chal_link'])[1:] for c in checklist['collisions'] if c['target_side'] == 'CHALLENGER']
    for k, t in r.items():
        if turn(turn(t)) != t: sys.exit(f'{k}: turned twice, the words are not the same')
        if re.search(r'^=== ', t, re.M) or '{{' in t: sys.exit(f'{k} holds a mark of the hand-written form')
    n = {('D' if k[0] == 'C' else 'C') + k[1:]: turn(t) for k, t in r.items()}
    (c2, by_def), (d3, by_chal) = cut(n['CR2'], 'DR2'), cut(n['DR3'], 'CR3')
    n['CR2'], n['DR3'] = c2, d3
    n['CR3'] += "\n\n## CHALLENGER'S UNSUPPORTED-L4 PREMISES\n" + by_def
    n['DR2'] += '\n\n## UNSUPPORTED-L4 PREMISES\n' + named(by_chal, links)
    return n
if __name__ == '__main__':
    src, name = sys.argv[1:3]; d = json.load(gzip.open(f'{R}/material/{src}')); n = exchange(d['rounds'], d['canonical_checklist'])
    open(f'{R}/material/{name}.txt', 'w').write(f"TOPIC: {d['request']['topic']}\n" + ''.join(f'=== {s}{i}\n{n[s + str(i)]}\n' for i in range(1, 5) for s in ('CR', 'DR'))); print(name)
