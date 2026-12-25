import re,json,hashlib
src=open('card_text_rev33_34_w1_draft2.md',encoding='utf-8').read()
blocks=re.findall(r'## Pair \d \(part ([\d.]+)\)\n\nOUT:\n\n(.*?)\n\nIN:\n\n(.*?)(?=\n\n## Pair|\Z)',src,re.S)
assert len(blocks)==3
pairs=[]
for p,o,n in blocks:
    n=n.rstrip('\n')
    pairs.append([p,o,n])
# status corrections (six runs since Revision 33 went live)
pairs[0][2]=pairs[0][2].replace('Size: D4 Build 55,213 to 56,004 with the Revision 33 numbering lines (§8, §9). Status: live and UNEXERCISED until a run.','Size: D4 Build 55,213 to 56,004 with the Revision 33 numbering lines (§8, §9). Status: live; D4 Build has run in the six runs since (44708 to 45270).')
pairs[2][2]=pairs[2][2].replace('(by word score only; no [DR3] block cites Luke 3:23). Status: live and UNEXERCISED until a run.','(by word score only; no [DR3] block cites Luke 3:23). Status: live and UNEXERCISED: the map is in the review notes of none of the six runs since (44708 to 45270).')
pairs[2][2]=pairs[2][2].replace('with footLocal only as the fallback. No other text changes. Status: live and UNEXERCISED until a run.','with footLocal only as the fallback. No other text changes. Status: live; whether a run since took the read from lbFoot is not checked.')
assert all('UNEXERCISED until a run' not in x[2].replace(x[1],'') for x in pairs)
P='/tmp/claude-0/r43m/parts/'
V={'06.0':510,'08.0':494,'09.1':524}
base={p:open(P+p+'.md',encoding='utf-8').read() for p in V}
base['09.1']=open('/tmp/claude-0/r43m/new_09.1.md',encoding='utf-8').read()
md=lambda s:hashlib.md5(s.encode()).hexdigest()
out={'base_manual_version':527,'parts':{},'pairs':[]}
L=['# Revisions 33 and 34 manual upkeep, W1 draft 3 (rebased)','','Draft 2 (669dd08f, W3 PASS AND TRUE Wall 13930) rebased on the current parts; status lines brought up to date. Each old text occurs once.','']
for p,o,n in pairs:
    assert base[p].count(o)==1,(p,base[p].count(o))
    new=base[p].replace(o,n)
    out['parts'][p]={'base_version':V[p],'base_md5':md(base[p]),'base_len':len(base[p]),'new_md5':md(new),'new_len':len(new)}
    out['pairs'].append({'part':p,'old':o,'new':n})
    open('/tmp/claude-0/r43m/r33new_'+p+'.md','w',encoding='utf-8').write(new)
    L.append(f"- {p}: v{V[p]} {md(base[p])[:8]} {len(base[p]):,} -> {md(new)[:8]} {len(new):,}")
    print(p,V[p],md(base[p])[:8],len(base[p]),'->',md(new)[:8],len(new))
L.append('')
for i,(p,o,n) in enumerate(pairs,1): L+=[f'## Pair {i}: part {p}','','OLD:','',o,'','NEW:','',n,'']
json.dump(out,open('r33_upkeep_d3.json','w',encoding='utf-8'),ensure_ascii=False,indent=1)
open('r33_upkeep_d3.md','w',encoding='utf-8').write('\n'.join(L))
