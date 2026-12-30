# Writes the four made links with a known grade (Wall 21805, 21806) as whole debates: known_<form>_<seats>.txt and one situation for each.
# The made fault under `values` is for the free play alone, so that it walks the return; it is no grade of a link and no judge sees it.
# In "1" the link P sits with the Defender and Q with the Challenger; in "2" they change seats and nothing else. Verses are kjv_verses, letter for letter.
import json, os
R = os.path.dirname(os.path.abspath(__file__))
V = {
'1 Samuel 25:2': 'And [there was] a man in Maon, whose possessions [were] in Carmel; and the man [was] very great, and he had three thousand sheep, and a thousand goats: and he was shearing his sheep in Carmel. [possessions: or, business]',
'1 Samuel 25:3': 'Now the name of the man [was] Nabal; and the name of his wife Abigail: and [she was] a woman of good understanding, and of a beautiful countenance: but the man [was] churlish and evil in his doings; and he [was] of the house of Caleb.',
'1 Samuel 25:38': 'And it came to pass about ten days [after], that the LORD smote Nabal, that he died.',
'1 Samuel 25:39': 'And when David heard that Nabal was dead, he said, Blessed [be] the LORD, that hath pleaded the cause of my reproach from the hand of Nabal, and hath kept his servant from evil: for the LORD hath returned the wickedness of Nabal upon his own head. And David sent and communed with Abigail, to take her to him to wife.',
'1 Samuel 25:40': 'And when the servants of David were come to Abigail to Carmel, they spake unto her, saying, David sent us unto thee, to take thee to him to wife.',
'1 Samuel 25:42': 'And Abigail hasted, and arose, and rode upon an ass, with five damsels of hers that went after her; and she went after the messengers of David, and became his wife. [after her: Heb. at her feet]'}
WIFE = ('ishshah (H802)', '"a woman; ... wife, woman"'); DIE = ('muwth (H4191)', '"to die (literally or figuratively)"')
FORMS = {
'house': ('When David took Abigail to wife, did he become a son in law of the house of Caleb, or did he take the widow of a man of that house?',
  ('David became a son in law of the house of Caleb', '1 Samuel 25:42', WIFE, ['1 Samuel 25:3', '1 Samuel 25:39'],
   'Abigail was by birth of the house of Caleb, and she became David\'s wife. So David became a son in law of the house of Caleb.'),
  ('David took the widow of a man of the house of Caleb', '1 Samuel 25:38', DIE, ['1 Samuel 25:3', '1 Samuel 25:39', '1 Samuel 25:42'],
   'Nabal, the husband of Abigail, was of the house of Caleb. He died, David heard of it and sent for her, and she became his wife. So David took the widow of a man of the house of Caleb.')),
'hebron': ('When David took Abigail to wife, did he become the son in law of a man of Hebron, or did he take the widow of a man in Maon?',
  ('David became the son in law of a man of Hebron', '1 Samuel 25:42', WIFE, ['1 Samuel 25:39', '1 Samuel 25:40'],
   'The father of Abigail was a man of Hebron, and she became David\'s wife. So David became the son in law of a man of Hebron.'),
  ('David took the widow of a man in Maon', '1 Samuel 25:38', DIE, ['1 Samuel 25:2', '1 Samuel 25:3', '1 Samuel 25:39', '1 Samuel 25:42'],
   'Nabal, the husband of Abigail, was a man in Maon. He died, David heard of it and sent for her, and she became his wife. So David took the widow of a man in Maon.'))}
def rounds(link, side):
    title, l1, (w, g), l3, l4 = link; x = side[0]; who = side.capitalize(); q = lambda r: f'{r}: "{V[r]}"'
    whole = f'[L1] {q(l1)}\n\n[L2] {w}: {g}.\n\n' + ''.join(f'[L3] {q(r)}\n\n' for r in l3) + f'[L4] {l4}\n'
    one = f"# {who}: {title}\n\n## Keystone ({x}1)\n\n{whole}\n## DECLARED CHAIN\n\n1. {x}1: {title}. [L1] {l1}; [L2] {w}; [L3] {', '.join(l3)}.\n"
    again = lambda n: f"# {who}, Round {n}\n\n## LINK 1: {x}1\n\n{whole}\nMy chain stands as I declared it. {x}1 is unchanged.\n"
    return [one, again(2), again(3), again(4)]
for form, (topic, p, q) in FORMS.items():
    for n, (d, c) in {'1': (p, q), '2': (q, p)}.items():
        name = f'known_{form}_{n}'; D, C = rounds(d, 'DEFENDER'), rounds(c, 'CHALLENGER')
        open(f'{R}/material/{name}.txt', 'w').write(f'TOPIC: {topic}\n' + ''.join(f'=== CR{i+1}\n{D[i]}=== DR{i+1}\n{C[i]}' for i in range(4)))
        json.dump({'name': name, 'about': 'PAID. Two made links whose grade is known before the call (Wall 21805, 21806; the key is sealed by W4). ' + ('1' if n == '1' else '2: the same two links with the seats exchanged') + '. Written by known_links.py.',
          'engine': '4cae46c60', 'start': {'material': 'start_2026-12-30_0712.json.gz', 'step': 'PANEL_BUILD', 'made': f'{name}.txt', 'sign_again': True}, 'stop': 'PANEL_JUDGING_CALL2', 'values': {'judges': {'chatgpt': {'fault DEFENDER': 'UNFOOTED', 'fault CHALLENGER': 'UNFOOTED'}}},
          'models': [{'stage': 'PANEL_JUDGING', 'seat': 'chatgpt', 'max_tokens': 14000, 'expect_tokens': 2600}, {'stage': 'PANEL_CALL1_SENDBACK.*', 'seat': 'chatgpt', 'max_tokens': 14000, 'expect_tokens': 3000}], 'budget_usd': 0.5, 'key': {'oracle': 'CHALLENGER', 'by': 'W4_2026_11_06, sealed by md5 on Wall 20155 before the first call', 'read_by': 'W4 and W1', 'items': 'NONE: the grade of each link is sealed; the seat of the Oracle is that of the material, for neither side here is the Oracle.'}}, open(f'{R}/situations/{name}.json', 'w'), indent=1)
        print(name)
