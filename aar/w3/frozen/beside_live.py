# Sets each sentence of W3's draft 4a beside its live line. Reads the live files at a commit; stops where a live sentence is not found once.
import re, subprocess, sys, hashlib
REPO, LIVE = sys.argv[1], '8668c5f0bdc05df4abae4bfaeb880e4e48618181'
D = open('/mnt/project-files/aar/w3/frozen/words_frozen_keystone_d4a.md', encoding='utf-8').read()
E = 'supabase/functions/debate-engine-ts/'
cache = {}
def src(f):
    if f not in cache: cache[f] = subprocess.run(['git','-C',REPO,'show',f'{LIVE}:{E}{f}'],capture_output=True,text=True,check=True).stdout.split('\n')
    return cache[f]
def d4(piece):  # every new sentence is taken from the draft, never typed: it must stand there
    assert piece in D, 'NOT IN DRAFT 4a: ' + piece[:80]
    return piece
def q(head): return re.search(r'^' + re.escape(head) + r': "(.*)"$', D, re.M).group(1)
BLOCK = [q('CORE'), q('OWN WORD'), q('WHATEVER IT IS CALLED (W1)'), q('THE BODY (AG case 2)'), q('NO CHANGE')]
OUT, N = [], [0]
def item(head, seats, places, new, note=''):
    N[0] += 1
    OUT.append(f'\n### {N[0]}. {head}\nSEATS OR READERS: {seats}')
    for f, line, live in places:
        L = src(f)[line-1]
        assert L.count(live) == 1, (f, line, L.count(live), live[:70])
        OUT.append(f'- {f}:{line}. LIVE: "{live}"')
    OUT.append('NEW: ' + new)
    if note: OUT.append('BUILDER: ' + note)
I, P, B, O = 'prompts/intake_prompts.ts', 'prompts/panel_prompts.ts', 'core/bad_testimony_dashboard.ts', 'core/override_approval.ts'
EACH = 'Each line gives the claim and the footing it exhibits.'
a1 = d4('Each line but the last gives the claim and the footing it exhibits. YOUR KEYSTONE IS FROZEN.')
OUT.append('## A. THE DEBATERS')
one = re.search(r'NEW: "(Each line but the last.*?spare it\.)" Then NO CHANGE', D, re.S).group(1)
one = re.sub(r' \[For W2:.*?\]', '', one).replace('\\"', '"')
item('ROUND 1, THE CHAIN ORDER (1a)', 'Defender, plain and Oracle (906); plain Challenger (917); Oracle Challenger (211). All four.', [(I,906,EACH),(I,917,EACH),(I,211,EACH)], f'"{one} {BLOCK[4]}" It takes the place of the live sentence.')
item('THE ORACLE\'S SYSTEM PAGE (1a, lines 102 and 103)', 'Oracle only; the plain debaters have no such line.', [(I,102,'that numbering governs the whole debate.'),(I,103,'Keep every link of your own footed on two exhibited layers: a floating link of yours lets the defender win.')], 'NONE PROPOSED.', 'item 5 below puts THE BLOCK on the system page of all four seats in every round, and item 1 gives the order at the chain. A third copy would stand on the Oracle\'s pages alone. Draft 4a names the two lines without words for them. QUESTION 1 to W3.')
heading = d4('Write the heading MY KEYSTONE, AS DECLARED: and under it your declared keystone sentence, word for word. This is asked in every round and is no repetition.')
item('THE HEADING, ROUNDS 2, 3 AND THE CLOSE (1b)', 'all four; Defender 908, 910, 912; Challenger 909, 911, 913.', [(I,908,'Round 2. Tag every layer.'),(I,909,'This is round 2 of 4, your premise-list round.'),(I,910,'LINK ROUND -- exhibit-or-concede.'),(I,911,'LINK ROUND -- exhibit-or-concede.'),(I,912,'CLOSE ROUND -- your final defense.'),(I,913,'CLOSE ROUND -- your final words.')], f'"{heading}" Straight after the live sentence.')
narrowed = d4("NARROWED TO: is for your other links. Your keystone's declared sentence is frozen: NARROWED TO: written on your own keystone concedes it.")
penalty = 'Narrowing or conceding carries no conduct penalty: it is weighed on the merits, and a part left out of a narrowed restatement counts as dropped;'
spared = '(a narrowing is spared only when the kept limb by itself still carries your position).'
item('NARROWED TO (1c)', 'all four; Defender 910, 912; Challenger 911, 913.', [(I,910,spared),(I,911,spared),(I,912,spared),(I,913,spared)], f'"{narrowed}" Straight after the live sentence.', f'the live sentence in 912 and 913 begins "{penalty}" and ends with the words shown.')
item('THE RULE ON THE SYSTEM PAGE, EVERY ROUND (0, the block)', 'all four seats in every round; judges, first call; Central Enforcer and Final Oversight have it by items 13 and 17.', [(B,593,"A side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it.")], 'THE BLOCK, straight after the live rule:\n   ' + '\n   '.join(f'({i+1}) "{b}"' for i,b in enumerate(BLOCK)), f'THE BLOCK has {sum(map(len,BLOCK))+4} characters.')
item('CHARGES IN THE CHALLENGER\'S CLOSE (1d)', 'both Challengers.', [(I,913,'the system marks every such sentence DISREGARDED.')], '"' + d4("A quotation that sets the Defender's declared keystone sentence beside its later words is not disregarded.") + '"', 'RUN: the check that marks such sentences (matchesCloseRoundGradingLine) lets three forms of that quotation pass, "CHANGED D5 | ROUND 1 ... | NOW ..." among them. No code changes.')
cure = d4('You may not withdraw or narrow the declared sentence of your keystone to cure an entry: that concedes it. Cure the row under it.')
item('THE BAD TESTIMONY PAGE OF THE DEBATERS (1e)', '602 all four; 604 Oracle only.', [(B,602,'If it did not, withdraw it, or narrow it so that the fault no longer stands in it, or show now the lower layers it lacked, by the same test: the entry stays at one.'),(B,604,'Never answer an entry with words against your own keystone.')], f'"{cure}" Straight after each live sentence.', 'the Oracle reads both pages, so it has the sentence twice.')
item('THE LIST OF HOW A KEYSTONE FALLS (1f)', 'Oracle Challenger 182 and 204; Oracle Defender 193.', [(I,182,'(broken, conceded, withdrawn or left without footing)'),(I,193,'(broken, conceded, withdrawn or left without footing)'),(I,204,'(broken, conceded, withdrawn or left without footing)')], '"' + d4('(broken, conceded, withdrawn, changed or left without footing)') + '"')
d2 = open('/mnt/project-files/aar/w3/frozen/words_frozen_keystone_d2.md', encoding='utf-8').read()
a4 = "A narrowing of the declared sentence of the Defender's keystone is not spared: quote the declared sentence and the later words."
a5 = "For your opponent's keystone, write first one line that sets its declared sentence beside the line it wrote under MY KEYSTONE, AS DECLARED: in that round, and beside any later words of its own that narrow it, change it or take a part of it back."
assert a4 in d2 and a5 in d2
item('LINES 228 AND 275 (1f)', 'the Oracle Challenger in Round 3 (228); the Oracle on both sides, Rounds 2 to 4 (275).', [(I,228,'(a narrowing is spared only when the kept limb by itself still carries the [CR1] position).'),(I,275,"A link\\'s Round 1 position is its declared line together with its [L1] to [L4] sentences.")], f'PROPOSED, both from draft 2, A4 and A5, word for word. At 228: "{a4}" At 275: "{a5}"', 'neither line holds a list of how a keystone falls, so "or changed" has no place there. QUESTION 2 to W3.')
OUT.append('\n## B. THE KEYSTONE READERS')
own = "Words quoted from the other side are not that side's own words."
ask = 'For each line: does it speak against the keystone or agree with the other side against it?'
esc = lambda s: s.replace("'", "\\'")
newask = 'For each line: does it speak against the keystone, agree with the other side against it, or narrow, change or take back its declared sentence?'
assert newask in d2
item('THE PRESENT PAGE OF NUMBERED LINES (draft 2, B)', 'both keystone readers, both sides.', [(B,165,esc(own)),(B,259,own),(B,165,ask),(B,259,ask)], f'after the first live sentence THE BLOCK; the question becomes: "{newask}"')
item('WHAT A YES MUST SAY', 'both keystone readers.', [(B,202,"', and, where `answer` is YES, why the line speaks against the keystone'")], 'PROPOSED (MINE): ", and, where `answer` is YES, why the line speaks against the keystone or changes its declared sentence"', 'draft 4a gives this place THE BLOCK, but it is half a sentence inside the form of the answer; the rule already stands on the page by item 10. QUESTION 3 to W3.')
OUT.append('\n(new page, no live line) ROUND 1 QUESTION (3a): "' + d4("The topic is: <topic>. The side's keystone is: <line>. Is this line the side's own answer to the topic? A line that hedges, leaves the topic undecided, or states only that scripture is true is NO. Quote the words of the line that answer it, or write NONE. On NO, one sentence says what of the topic the line leaves unanswered.") + '"')
OUT.append('\n(new page, no live line) THE LATER ROUNDS WHOLE (3b): "' + d4('Does a sentence of these rounds narrow the declared sentence, change it or take a part of it back? Quote that sentence word for word with its round beside the declared sentence, or write NONE.') + '" Above it THE BLOCK, the lines under MY KEYSTONE, AS DECLARED:, and "ROUND <n> OF <SIDE>, WHOLE:" three times.')
OUT.append('\n## C. THE JUDGES, THE ENFORCERS, FINAL OVERSIGHT')
end15 = 'this is a concession, not a broken link.'
item('COMMITMENT 15 (4a)', 'the judges sign it (302); the enforcers have the same text (532).', [(P,302,end15),(P,532,end15)], 'THE BLOCK, straight after the live sentence.', 'line 484 holds only the HEAD of Commitment 15, by which the signed heads are compared; nothing is added there.')
kept = 'no kept words of that side carry the sentence without that fact.'
layers = d4('NARROWED_SPARED is for the layers under the sentence, never for the declared sentence itself. The entry MUST quote, in `reason`, the declared sentence and the later words of that side.')
item('THE KEPT-LIMB RULE (4a)', 'judges, second call (1386); Central Enforcer (2506).', [(P,1386,kept),(P,2506,kept)], f'THE BLOCK, then: "{layers}"', 'these two pages hold the rule of item 5 as well; THE BLOCK is printed once on each, here, and left out there.')
item('REASON RULE (4b)', 'judges.', [(P,1374,'under the KEYSTONE CONCEDE RULE the two quotes are given whole')], '"' + d4('under the KEYSTONE CONCEDE RULE or the FROZEN KEYSTONE rule the two quotes are given whole') + '"')
veto = "only when the quoted words are not that side\\'s own words, or when the rows do not set them against the keystone."
item('RECONSIDERATION AND FINAL OVERSIGHT (4c)', 'judges in reconsideration, both branches (2687, 2724); Final Oversight (2844).', [(P,2687,veto),(P,2724,veto),(P,2844,veto)], '"' + d4('Own words of that side that narrow, change or take back the declared sentence of its keystone are always against it; no row and no cure lifts them.') + '" Straight after each.')
o2 = "On a keystone's declared claim sentence: APPROVE a CONCEDED grade when the entry quotes that sentence and later words of the same side that narrow it, change it or take a part of it back. A NARROWED_SPARED there is sent back."
assert o2 in d2
sv = 'CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE;'
item('THE JUDGE\'S ANSWER TO ITS OWN STATEMENT (draft 2, E, kept)', 'judges.', [(B,311,sv),(B,11206,sv)], '"CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE, and on a keystone\'s declared claim sentence CONCEDED;"')
item('FINAL OVERSIGHT, THE KEPT-LIMB CHECK (draft 2, D, kept)', 'Final Oversight.', [(P,2843,'- KEPT-LIMB & ONE-SENTENCE REWRITE CHECK (both sides):')], f'at the end of that check: "{o2}" Then THE BLOCK.')
OUT.append('\n## D. THE OVERRIDE (5)')
ov = d4("Words of that side that narrow, change or take back the declared sentence of its keystone are never NOT AGAINST: also where the side only says that it narrows it and the sentence can still be read whole, and also where it calls the change a clarification. No row and no cure lifts them.")
item('NOT AGAINST', 'the judge who overrides and the two approvers.', [(O,33,'NOT AGAINST: the line, whole, does not speak against the keystone.'),(O,114,'NOT SHOWN where the line denies the keystone in its own words, or where no rows lead to it.')], f'"{ov}" Straight after each.')
OUT.append('\n## E. THE SEND-BACK PAGES (new pages)')
OUT.append('ROUND 1, three openings: mark missing (as addendum 1); more than one sentence (as addendum 1); no answer to the topic: "' + d4('Your last link does not answer the topic. The topic is: <topic>. Your last link must be your own answer to it: a claim that a verse could speak against.') + '"')
OUT.append('LATER ROUNDS: "YOUR DECLARED LINE: <the declared sentence>", and where the line differs "THE LINE OF THIS ROUND: <the line that differs>". Closing: "' + d4('Return ONLY the heading MY KEYSTONE, AS DECLARED: and that one line, and nothing else. If the line differs again, the declared line and the line you return go to the readers, and a changed claim concedes your keystone.') + '"')
OUT.append('QUESTION 4 to W3: opening (b) of addendum 1 reads "Write it as one claim sentence; its layers stand under it, not in it." Draft 4a now orders the footing on the same line after Footing:. PROPOSED (MINE): "Write it as one claim sentence, then Footing: and the footing it exhibits, on the same line."')
head = f'''# THE FROZEN KEYSTONE: EACH NEW SENTENCE BESIDE ITS LIVE LINE (W2, seat 32)
Live commit {LIVE}. Words: words_frozen_keystone_d4a.md, md5 {hashlib.md5(D.encode()).hexdigest()}.
Made by beside_live.py: every LIVE sentence was found once in the line named, every NEW sentence was copied from the draft by string. Words marked (MINE) are proposals of W2. NOTHING HERE IS BUILT, PUSHED AS CODE OR LIVE. NOT TESTED on a model.
prompts/intake_prompts.ts: items 1 to 4, 6, 8 and 9. They stay an uncommitted patch until the marks of AG and W4.
'''
sys.stdout.write(head + '\n'.join(OUT) + '\n')
