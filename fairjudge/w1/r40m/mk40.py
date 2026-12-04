import json,hashlib
S='/tmp/claude-0/r38m/'
src={'04.0':S+'new_04.0.md','05.0':S+'new_05.0.md','09.7':S+'new_09.7.md','10.0':S+'new_10.0.md','13.0':S+'p_13.0.md','17.0':S+'p_17.0.md'}
base={'04.0':492,'05.0':493,'09.7':500,'10.0':501,'13.0':490,'17.0':460}
P={
'04.0':[("Every model call carries a 900 s timeout option.",
 "Every model call carries a timeout option: 1,500 s on the provider calls of WALL-2024 Panel Judge Call and WALL-2024 Early Alternate and on Panel Reserve openrouter, 900 s on every other call.")],
'05.0':[("Today the code does not keep this rule: Init with Guards keeps rows while it holds fewer than 48 (`RC_CAP`), and the five limits sum to 49 (conclusions 5 and 5, sights 4 and 4, link cap 6, guard set 19, sight links 6), so when every limit fills one row is dropped.",
 "Today the code keeps this rule: Init with Guards keeps rows while it holds fewer than 49 (`RC_CAP`), and the five limits sum to 49 (conclusions 5 and 5, sights 4 and 4, link cap 6, guard set 19, sight links 6)."),
 ("VERBATIM VERSE CARRY-FORWARD: a verse cited in an earlier round is copied again from the verse sheet word for word; a misquoted verse is not counted.",
 "VERBATIM VERSE CARRY-FORWARD: each distinct verse is quoted whole once per round, at its first substantive use in that round, copied from the verse sheet word for word; later in the same round it is cited by book, chapter and verse, or an exact operative KJV phrase is quoted word for word on an [L1], [L3] or ANSWER line; a misquoted word is not counted. WIN THE PANEL (Oracle seat only) carries the same once-per-round rule for every verse the seat relies on.")],
'09.7':[("Each provider's HTTP Request node has a 900 s timeout, continues on error,",
 "Each provider's HTTP Request node has a timeout (1,500 s in WALL-2024 Panel Judge Call and WALL-2024 Early Alternate, 900 s in ODV1 Direct LLM Call and ODV1 Cure Call), continues on error,"),
 ("C2B Extract is unchanged.",
 "C2B Extract carries C2B Build's list of failing presses (`pin_check`) on its round record, and Build Save Body adds their count to the ROUND RE-CALL note of `review_notes` for DR2 (\"<n> PROVEN IN round(s) that do not name the verse (pkgPIN)\") when it is above 0.")],
'10.0':[("Cures, the reserve and alternates add calls of up to 900 s each.",
 "Cures, alternates and Panel Reserve direct add calls of up to 900 s each; Panel Reserve openrouter and the early alternate, up to 1,500 s."),
 ("flow waits 15 s at a time and polls `ppj_status` until every slot has a reply or an error, then reads them (`ppj_get`);",
 "flow waits 15 s at a time and polls `ppj_status` until every slot has a reply or an error, or 1,560 s have passed since Panel Judges Prep (`ppj_t0`), then reads them (`ppj_get`); a reply stored after that is not read;")],
'13.0':[("On a failed panel, Panel Done -> Panel Failure Note -> Dry Failed?, which sends a dry run to Dry Failure Stop and any other run to Panel Tokens.",
 "On a failed panel, Panel Done -> Panel Failure Note -> Dry Failed?, which sends a dry run to Dry Failure Stop and any other run to Partial Judgments Collect -> Partial Judgments Any? -> (when it holds one or more) Split Partial Judgments -> Write Partial Judgments -> Panel Tokens, else straight to Panel Tokens. Partial Judgments Collect gathers each valid panel judgment that Write Judgment 1 to 3 did not write: from the built bodies of Alternate Merge, Panel Cure Check or Panel Payloads when one holds them, else from each panel slot's own reply (the reserve's reply for a substituted slot), read with the Panel Payloads parser of the Shared Library; a row from a slot's own reply carries `drv_uncured` NULL, because no enforcer, cure or gate ran on it. Write Partial Judgments sends each to `record_debate_judgment` and continues on error. No outcome is derived, so the run's verdict columns stay NULL; such a row is told by its debate's NULL `panel_verdict`, and on the slot-reply path by its NULL `drv_uncured` (`aggregate_debate_panel` reads a NULL `drv_uncured` as 0). A reply that lands after the panel's wait is not saved. Status: live and UNEXERCISED until a run.")],
'17.0':[("Today the timeout is 900 s on every call node of the four call sub-workflows and on Panel Reserve openrouter.",
 "Today the timeout is 1,500 s on every call node of WALL-2024 Panel Judge Call and WALL-2024 Early Alternate and on Panel Reserve openrouter, and 900 s on every call node of ODV1 Direct LLM Call and ODV1 Cure Call.")],
}
out={'title':'Rev 40 manual upkeep draft 2','live':'Rev 40 per AG 14124 (candidates d50b4cc0); W4 live readback pending','parts':{}}
md=['# Revision 40 engine manual upkeep, draft 2 (W1)\n']
for p,pairs in P.items():
    t=open(src[p],encoding='utf-8').read(); bm=hashlib.md5(t.encode()).hexdigest()
    for o,n in pairs:
        c=t.count(o); assert c==1,(p,o[:60],c); t=t.replace(o,n)
    nm=hashlib.md5(t.encode()).hexdigest()
    out['parts'][p]={'base_version':base[p],'base_md5':bm,'pairs':[{'old':o,'new':n} for o,n in pairs],'new_md5':nm,'new_len':len(t)}
    md.append(f'\n## Part {p} (base v{base[p]} {bm[:8]}; new {nm[:8]} {len(t):,})\n')
    for i,(o,n) in enumerate(pairs,1): md.append(f'\n{i}. OLD: {o}\n\n   NEW: {n}\n')
json.dump(out,open('r40_upkeep_d2.json','w'),ensure_ascii=False,indent=1)
open('r40_upkeep_d2.md','w').write(''.join(md))
for p,v in out['parts'].items(): print(p,v['base_md5'][:8],len(v['pairs']),v['new_md5'][:8],v['new_len'])
