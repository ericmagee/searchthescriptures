import json,hashlib,sys
# Revision 42 engine manual upkeep, packages 1, 2, 4, 5 (W1). Bases: live parts at manual v512 (parts.json).
PJ=sys.argv[1] if len(sys.argv)>1 else '/tmp/claude-0/r42m/parts.json'
LIVE={x['part']:x for x in json.load(open(PJ))}
DRAFT=sys.argv[2] if len(sys.argv)>2 else 'd1'

ORACLE_R41_OLD='''Its text, word for word: "PRESSED-WORD ANSWER AND ROUND DISCIPLINE. When a verse is pressed against a link, answer in that round with the reading your served rows give for the pressed words themselves (such as a connective like 'for' or 'therefore', or a question in that verse), quoted from the row with its footing, before any parallel verse. Restate any round-1 reading with its reason in the round where the verse is pressed, in that round's own words, citing each verse once in the round; lay your full verse and [L2] evidence in round 3 so round 4 needs no new verses, and do not repeat round 3 sentences word for word in round 4." "COMPLETE SERVED FOOTING. When taking an [L4] step from a served row, carry every bound and footing the row states, not only a part of it." "GUARDED LEXICON SELECTION. From a lexicon gloss, quote the sense your served rows hold for that verse and do not volunteer a sense your guard forbids for it." "PAIRED ORIGINAL-WORD NAMING. Where a served row or guard sets two original words side by side, name both whenever granting a sense of either."'''
ORACLE_R41_NEW='''Its text today, word for word (Revision 42, Package 5, Wall 14197 items 4a to 4f, live Wall 14230): "PRESSED-WORD ANSWER AND ROUND DISCIPLINE. When a verse is pressed against a link, answer in that round with the reading your served rows give for the pressed words themselves (such as a connective like 'for' or 'therefore', or a question in that verse), quoted from the row with its footing, before any parallel verse. Restate any round-1 reading with its reason in the round where the verse is pressed, in that round's own words; quote each distinct verse whole in the KJV at its first substantive use in that round and never write "quoted above" before its full text appears in that round; lay your full verse and [L2] evidence in round 3 so round 4 needs no new verses, and do not repeat round 3 sentences word for word in round 4. A word keeps one stated sense in every round, and round 1 states no reading against the served guard. Never postpone a pressed verse to a later round or leave a load-bearing link-round block with bare references or no [L4] chain. In the close, answer a failed sentence with rows already named, not with the same sentence." "COMPLETE SERVED FOOTING. When taking an [L4] step from a served row, carry every bound and footing the row states, not only a part of it." "GUARDED LEXICON SELECTION. From a lexicon gloss, quote the sense your served rows hold for that verse and do not volunteer a sense your guard forbids for it. If your opponent presses another sense from that gloss, state the pressed sense and answer it in [L4] from your served rows." "PAIRED ORIGINAL-WORD NAMING. Where a served row or guard sets two original words side by side, name both whenever granting a sense of either." Revision 42 took out "citing each verse once in the round" and added the first-use quoting clause and the sentences on one stated sense, a postponed press, a failed sentence in the close and a pressed gloss sense.'''

NEW05='''- NO FORWARD "QUOTED ABOVE", AND THE CHALLENGER'S LINK ROUND HELD TO ITS OWN CASE (Revision 42, Package 5; Wall 14197 items 4a to 4f and 2e; prompt only, no corpus change; Init with Guards, D1 Build, C1 Build, C3 Build):
  - What it does: (a) WIN THE PANEL (Oracle seat only) adds, after its once-per-round quoting sentence: "NEVER write "quoted above" (or "as quoted above") for any verse whose full KJV text has NOT ALREADY been quoted word for word BEFORE that line in the same round: a forward "quoted above" in a round opening or DECLARED CHAIN fails citation footing." (b) The plain seat's prompt (build() in Init with Guards) adds, after "Challenge every claim with verse-level precision.": "Never write "quoted above" for a verse whose full KJV words have not already appeared quoted above that point in the same round." (c) The defender's round-1 request (D1 Build) adds, after the DECLARED CHAIN instruction: "Never write "quoted above" for a verse whose full KJV text has not already been quoted above that line in this reply; either quote its exact KJV words or name book, chapter, and verse without saying "quoted above"." (d) The challenger's round-1 request (C1 Build) adds, after "Challenge this. Verse-level precision.": "Never write "quoted above" in your DECLARED CHAIN or anywhere else for a verse whose full KJV text has not already been quoted above that line in this reply." (e) The challenger's link-round request (C3 Build) puts after the subject: "YOUR SIDE AND DECLARED POSITION: You are the CHALLENGER, holding <cpos> AGAINST <dpos>. Every premise listed against you in CHALLENGER'S UNSUPPORTED-L4 PREMISES challenges YOUR case and YOUR own links -- NEVER argue or defend your opponent's position." (cpos and dpos from Init Seats); when the challenger's round 1 (C1B Extract) holds a DECLARED CHAIN, it adds "YOUR OWN ROUND 1 DECLARED CHAIN ([DR1] -- defend YOUR own thesis and footing for each listed premise):" with that chain's numbered lines; and the defender's reply is introduced as "The defender's [CR3] LINK ROUND reply follows; keep its claims separate from your own case."
  - Why: in run 45137 the challenger's round 1 opens with a DECLARED CHAIN whose thirteen verse references all read "quoted above" before any of those verses is quoted in the round, and its [DR3] grades the defender's six links SUPPORTED in place of defending its own (Wall 14197 item 2e).
  - Reach: (a) the Oracle seat only; (b) the plain seat only; (c), (d) and (e) whichever seat holds that side. The judges and the enforcers do not see them; no check reads them. A "quoted above" that points back to a verse quoted earlier in the same round stays allowed (ASK 569, section 11).
  - Size (measured): Init with Guards 40,354 to 41,411 (with the other Package 5 texts of this part); D1 Build 11,511 to 11,730; C1 Build 9,015 to 9,175; C3 Build 29,434 to 30,897. Status: live from Revision 42 (Wall 14230) and UNEXERCISED until a run.
'''

RETRY10='''
- EMPTY-REPLY RETRY BEFORE THE RESERVE (Revision 42, Package 4; Wall 14197 item 5a; nodes Panel Empty Retry Prep, Panel Empty Retry Needed?, Panel Empty Retry Call (ODV1 Direct LLM Call) and Panel Empty Retry Collect, between Panel Judges Collect and Panel Judge 1 Route; Panel Judge 1 to 3 openrouter; Panel Check):
  - What it does: Panel Empty Retry Prep calls a panel seat once more, with the same body, when its reply is an object that carries no error and no text (no message content, no Gemini text outside thought parts, no data string) and did not stop at its token cap. A reply that is a transport error, carries an error, holds text, or stopped with finish reason `length` or `MAX_TOKENS` is not called again. The repeated call goes through ODV1 Direct LLM Call (stage `panel_empty_retry`, cache key `<run token>:judge:<seat>`); an openrouter seat's body takes the OpenRouter wrapper, with 1-hour cache markers for an `anthropic/` model. Panel Judge 1 to 3 openrouter read Panel Empty Retry Collect when it ran, so the repeated reply stands as the seat's reply; a repeated call that returns an error or no reply object is that seat's reply instead. Panel Check then reads the reply as before; a seat it removes is replaced by the reserve, and its substitution carries `retried` true, printed in the transcript as "the call was repeated once on its empty reply".
  - Limits: in run 45137 minimax4 returned no text after spending its 131,072 output tokens on reasoning (finish reason `length`; Wall 14197 item 2a); such a reply is not called again, and the reserve is seated as before. A repeated call adds up to 1,500 s for that seat.
  - Cost: the first reply's usage is costed (section 13, Panel Tokens).
  - Status: live from Revision 42 (Wall 14230) and UNEXERCISED until a run.'''

COST13='''
        - THE FIRST REPLY OF A PANEL SEAT CALLED AGAIN ON AN EMPTY REPLY IS COSTED (Revision 42, Package 4; Shared Library entry Panel Tokens, LIB 3870 and 3880; Panel Tokens and Salvage Tokens): the collector also reads Panel Empty Retry Collect (section 10, EMPTY-REPLY RETRY). For a slot whose call was repeated, it costs the first reply when that reply carries usage, under the key `panel_attempt1:<slot>:<reply id>`; the repeated reply is costed through Panel Judge N openrouter as before. Status: live and UNEXERCISED until a run.'''

GEM04=''' A Gemini request sent as a `contents` body goes out with one text part per turn (Revision 42, Package 1): the agreement tail (THE AGREEMENT YOU ACCEPTED, shown back) is appended to the last text part of the last user turn of a `contents` body, and a new part is added only when that turn's last part holds no text (Shared Library LIB 3253, Panel Build, Reserve Build and Build Independent Verdict); and the four `Prepare * Request` translators join the parts of each `contents` turn into one; a Gemini request they build from a `messages` body still puts consecutive messages of one role in separate parts. Why: in run 45137 the Gemini calls Panel Reserve direct and Panel Cure Call 3 (gemini-4-neon) and R2 Alternate Call and R2 Alternate Cure Call (gemini-4-argon) read 0 tokens from cache (`call_costs` `cr`). Live and UNEXERCISED until a run.'''

SB09='''The apply writes no RESULT word of its own: the judge's RESULT word changes only by the judge's own change. When the judge sent no change to its RESULT line, no RESULT DIFFERS is raised and the line can be read, the apply brings the line's trailer into line with the corrected lines: the verdict tag (BROKEN-n, PARTIAL-n, HELD-n or UNREAD), DEFENSE STANDING where the line carries it, and CHALLENGE STANDING are rewritten to the values derived from the corrected lines (Revision 42, Package 2; Shared Library LIB 1496). Why: in run 45137 judgment 1331's RESULT line kept "BROKEN-1, CHALLENGE STANDING COLLAPSED." after its send-back changes made its CHALLENGE STANDING line and stored column PROP-DEPENDENT 3 (Wall 14197 item 2c). Status of the trailer rewrite: live and UNEXERCISED until a run.'''

P={
'01.0':[("workflow `moMxiV4Irg1uRBZN` (500 nodes)","workflow `moMxiV4Irg1uRBZN` (508 nodes)")],
'04.0':[
 ("send them as they came (Revision 26).\n- **TIME RULE:**","send them as they came (Revision 26)."+GEM04+"\n- **TIME RULE:**"),
 ("Every model call carries a timeout option: 1,500 s on the provider calls of WALL-2024 Panel Judge Call and WALL-2024 Early Alternate and on Panel Reserve openrouter, 900 s on every other call.",
  "Every model call carries a timeout option: 1,500 s on the provider calls of the four call sub-workflows (ODV1 Direct LLM Call, ODV1 Cure Call, WALL-2024 Panel Judge Call and WALL-2024 Early Alternate) and on Panel Reserve openrouter; 900 s on the model-call HTTP nodes of the main flow itself (the round, B, G and question-round Call nodes, Synthesis, Diagnostic and Verdict Call openrouter, and the Enforcer and Close Batch Rest nodes)."),
 ("sub-workflow HTTP calls (`ODV1 Direct LLM Call`, `WALL-2024 Panel Judge Call`, `ODV1 Cure Call`, `WALL-2024 Early Alternate`) carry no retry and use `continueRegularOutput`",
  "sub-workflow HTTP calls (`ODV1 Direct LLM Call`, `WALL-2024 Panel Judge Call`, `ODV1 Cure Call`, `WALL-2024 Early Alternate`) carry no retry and use `continueRegularOutput` (a panel seat's empty reply is called once more by the main flow, `§10` EMPTY-REPLY RETRY)"),
],
'05.0':[
 ("Today [L2] FIDELITY is no longer the end of GUARDHOLD: ANSWER AT THE PRESSED VERSE follows it, with four layer lines and a FORM line.",
  "Today [L2] FIDELITY is no longer the end of GUARDHOLD: ANSWER AT THE PRESSED VERSE follows it, with four layer lines and a FORM line. Today its last sentence reads (Revision 42, Package 5, Wall 14197 item 4b): \"Keep GUARDED LEXICON SELECTION: quote the served sense that stands for that verse and do not volunteer a sense your guard forbids when unpressed; whenever your opponent presses another sense from that gloss against you, state that pressed sense and answer it in [L4] from your served rows rather than dropping it silently.\" The sentence with the nomizo example is gone."),
 ("\"CLOSE WITNESS RETENTION. When defending against presses on Isaiah 7:14 / Matthew 1:23, Matthew 1:20 / Luke 1:35, or Luke 1:34, carry the full served-sight witness set from the link round into your close -- Isaiah 7:16 and Isaiah 8:3-4 with H5959 vs H1330, Luke 1:15 alongside Galatians 4:29 before Acts 10:38, and Luke 1:36-37 -- never dropping a foundational womb, clock, or announcement witness in the final round.\"",
  "\"CLOSE WITNESS RETENTION. For every verse pressed against your chain, retain in your close every foundational served-sight witness, original-word distinction, and contextual or chronological bound laid in your link round, never dropping a primary witness or narrowing back to a single secondary parallel.\" (its text since Revision 42, Package 5, Wall 14167 note 4 (b): it names no verse)"),
 (ORACLE_R41_OLD,ORACLE_R41_NEW),
 ("  - Size: Init with Guards 39,257 to 40,354 characters (+1,097; the text itself is 1,053). Status: live from Revision 41 (Wall 14175) and UNEXERCISED until a run.\n",
  "  - Size: Init with Guards 39,257 to 40,354 characters (+1,097; the text itself is 1,053); `__ORACLE_R41` is 1,624 characters since Revision 42. Status: live from Revision 41 (Wall 14175), its Revision 42 text from Wall 14230; UNEXERCISED until a run.\n"+NEW05),
],
'09.1':[
 ("The send-back apply writes no RESULT line of its own (SEND-BACK AND APPLY, below).",
  "The send-back apply writes no RESULT word of its own; it brings the trailer of a RESULT line the judge did not change into line with the corrected lines (SEND-BACK AND APPLY, below)."),
 ("The apply writes no RESULT line of its own: the judge's RESULT line changes only by the judge's own change.",SB09),
],
'09.3':[
 ("Status: the count phrase stands nowhere in the engine today; a stale CHALLENGE STANDING is not checked.",
  "Status: the count phrase stands nowhere in the engine today. A stale CHALLENGE STANDING on a RESULT line was seen in run 45137 (judgment 1331); the send-back apply now rewrites that trailer from the corrected lines (section 9 part 2, SEND-BACK AND APPLY; Revision 42, Package 2)."),
],
'09.7':[
 ("Each provider's HTTP Request node has a timeout (1,500 s in WALL-2024 Panel Judge Call and WALL-2024 Early Alternate, 900 s in ODV1 Direct LLM Call and ODV1 Cure Call),",
  "Each provider's HTTP Request node has a 1,500 s timeout,"),
],
'10.0':[
 ("-> Panel Judges Fetch -> Panel Judges Collect -> Panel Judge 1 Route ->",
  "-> Panel Judges Fetch -> Panel Judges Collect -> Panel Empty Retry Prep -> Panel Empty Retry Needed? (when a seat is to be called again: Panel Empty Retry Call -> Panel Empty Retry Collect) -> Panel Judge 1 Route ->"),
 ("the reserve, the HTTP status where the node exposes it, and the reply length.",
  "the reserve, the HTTP status where the node exposes it, the reply length, and, when the seat was called again on an empty reply, \"the call was repeated once on its empty reply\"."+RETRY10),
 ("Cures, alternates and Panel Reserve direct add calls of up to 900 s each; Panel Reserve openrouter and the early alternate, up to 1,500 s.",
  "Cures, alternates, the early alternate, both reserve calls and an empty-reply retry add calls of up to 1,500 s each."),
],
'13.0':[
 ("a reply id already costed through Early Alternate Reply is not costed twice. Status: shown by runs.",
  "a reply id already costed through Early Alternate Reply is not costed twice. Status: shown by runs."+COST13),
],
'17.0':[
 ("Today the timeout is 1,500 s on every call node of WALL-2024 Panel Judge Call and WALL-2024 Early Alternate and on Panel Reserve openrouter, and 900 s on every call node of ODV1 Direct LLM Call and ODV1 Cure Call.",
  "Today the timeout is 1,500 s on every call node of the four call sub-workflows (ODV1 Direct LLM Call, ODV1 Cure Call, WALL-2024 Panel Judge Call and WALL-2024 Early Alternate) and on Panel Reserve openrouter, and 900 s on the model-call HTTP nodes of the main flow itself."),
],
}
out={'title':f'Rev 42 manual upkeep {DRAFT}','live':'Rev 42 v3 live per AG 14230, W4 MATCH 14231 (candidate e4e44465)','parts':{}}
md=[f'# Revision 42 engine manual upkeep, {DRAFT} (W1): packages 1, 2, 4 and 5\n\nBases: live parts at manual v512. Each OLD occurs once in its base. Package 3 was cut from Revision 42 and is not described.\n']
for p,pairs in P.items():
    L=LIVE[p];t=L['content'];bm=hashlib.md5(t.encode()).hexdigest();assert bm==L['md5'],p
    for o,n in pairs:
        c=t.count(o); assert c==1,(p,o[:70],c); t=t.replace(o,n)
    nm=hashlib.md5(t.encode()).hexdigest()
    out['parts'][p]={'base_version':L['v'],'base_md5':bm,'base_len':len(L['content']),'pairs':[{'old':o,'new':n} for o,n in pairs],'new_md5':nm,'new_len':len(t)}
    md.append(f"\n## Part {p} (base v{L['v']} {bm[:8]} {len(L['content']):,}; new {nm[:8]} {len(t):,})\n")
    for i,(o,n) in enumerate(pairs,1): md.append(f'\n{i}. OLD: {o}\n\n   NEW: {n}\n')
json.dump(out,open(f'r42_upkeep_{DRAFT}.json','w'),ensure_ascii=False,indent=1)
open(f'r42_upkeep_{DRAFT}.md','w').write(''.join(md))
for p,v in out['parts'].items(): print(p,'v%d'%v['base_version'],v['base_md5'][:8],v['base_len'],len(v['pairs']),'->',v['new_md5'][:8],v['new_len'])
