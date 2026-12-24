-- Builds refresh_doc version 8 from operational_doc version 153. Every operational doc sentence is cut from the table by the query, never typed.
WITH od AS (SELECT content c FROM operational_doc WHERE version=153),
v AS (SELECT content c FROM refresh_doc WHERE version=6),
s AS (SELECT n, '### OPERATIONAL DOC, section '||n||'. '||rtrim(split_part(split_part(od.c, chr(10)||'## '||n||'. ', 2), chr(10)||'## ', 1), E' \r\n') t FROM od, generate_series(0,32) n),
b AS (SELECT
 (SELECT btrim(replace(replace(split_part(c,'**PROJECT PLANS:**',1),'---------------------------------------',''),chr(13),''), E' \n') FROM od) note,
 (SELECT t FROM s WHERE n=2) s2,
 (SELECT '### OPERATIONAL DOC, section 4 (its access paragraph only). '||'**Project:**'||split_part(split_part(t,'**Project:**',2),chr(10)||'**Key tables.**',1) FROM s WHERE n=4) s4,
 (SELECT t FROM s WHERE n=6) s6, (SELECT t FROM s WHERE n=10) s10, (SELECT t FROM s WHERE n=12) s12,
 (SELECT rtrim(split_part(t,'**Nightly sweep:**',1)) FROM s WHERE n=20) s20,
 (SELECT t FROM s WHERE n=23) s23, (SELECT t FROM s WHERE n=25) s25, (SELECT t FROM s WHERE n=27) s27,
 (SELECT rtrim(split_part(t,'ASK AAR SNAPSHOTS (ASK 493).',1), E' \n') FROM s WHERE n=29) s29,
 (SELECT t FROM s WHERE n=30) s30,
 (SELECT replace('## E. HOW A SAVE'||split_part(split_part(c,'## E. HOW A SAVE',2),chr(10)||'## F. ',1),'(section C, item 13)','(operational doc, section 25, 2b)') FROM v) e,
 (SELECT '## D. THE WALL'||split_part(split_part(c,'## D. THE WALL',2),chr(10)||'## E. ',1) FROM v) d,
 (SELECT '## A. WHAT IS READ'||split_part(split_part(c,'## A. WHAT IS READ',2),chr(10)||'At a compaction this text is read',1) FROM v) a),
doc AS (SELECT concat_ws(E'\n\n',
$t$# REFRESH DOC FOR THESE DAYS: A CUT-DOWN COPY OF THE OPERATIONAL DOC (version 8)

Operator, 13:49 CST 12-24: "we can make a modified version of the operation doc to be used for the next two days.  .. We will have to live without the wall manual for the next two  days." 14:00 CST: "we will restore after AG usage resets". 14:27 CST: "i didn't say drop the operational doc ...I said create a new temporary refresh doc and point to that ..."

THE OPERATIONAL DOC STAYS IN FORCE, whole and unchanged. Section B is cut from it by query (version 153), word for word. Section F names every section that is left out and the act before which it is opened. Where any line here differs from the operational doc, the operational doc stands.$t$,
b.a,
$t$The one list (seat 36 note) is opened before a grade, a go-live, a run or a new item.

## B. THE OPERATIONAL DOC, CUT DOWN, WORD FOR WORD$t$,
b.note,b.s2,b.s4,b.s6,b.s10,b.s12,b.s20,b.s23,b.s25,b.s27,b.s29,b.s30,
$t$## C. HIS OTHER WORDS IN FORCE THESE DAYS (not from the operational doc)
1. 13:04 CST 12-24, "yes.": W1 deploys, only what W4 passed, and only after his yes to EACH deploy. While AG is away W2 builds and W4 grades. So the pre-approval by both teams (section 2) does not start a deploy or a switch.
2. Each paid call and each debate run needs his word. "NEVER TOUCH REASONING UNLESS I INSTRUCT IT".
3. Ruling 383: "only 'Debate Oracle' is bound by the guards and the judges grade the text (evidence present to them) alone."
4. 11-25: "THIS IS THE PRIMARY OBJECTIVE OF EACH RUN:   TO DETERMINE WHY THE ORACLE IS LOSING ROUNDS.  SECOND OBJECTIVE:  BUGS"
5. 12-23: "remember to check sights, conclusions and DGs... then the text for details". IMPORTANT: single verse doctrine is prohibited (Isaiah 28:10, 13).
6. 12-23, on a layer sentence we had put in our own words: "why do you need to rewrite it". Layer sentences are quoted from Chapter 2.
7. "Before offering the operator a solution, place it on the Wall for team review." One question at a time.
8. No key or part of a key anywhere.$t$,
b.d,b.e,
$t$## F. EVERY SECTION OF THE OPERATIONAL DOC: HERE, OR OPENED BEFORE THE ACT
The query for one section, here section 10; change the number for another:
`SELECT split_part(split_part(content, chr(10)||'## 10. ', 2), chr(10)||'## ', 1) FROM operational_doc ORDER BY version DESC LIMIT 1;`
HERE WHOLE: the operator's note, 2, 6, 10, 12, 23, 25, 27, 30.
HERE IN PART: 4 (the access paragraph; open the rest before you use a table or function you do not know). 20 (without the nightly sweep and the pointer law). 29 (without the two ASK AAR snapshot paragraphs; open them before an AAR is loaded or sent).
LEFT OUT, OPENED FIRST:
- 0: before a manual is written. 28 and the project plans line: before a plan is read or changed.
- 1, 3: what the project is; which record stands over which.
- 5: before a gated session load. 19: before a fold.
- 7, 8, 11: before an n8n change, anything on Drive, or a backup.
- 9, 13, 14: before work on doctrine, on a Hebrew or Greek word, or on a sight. 16: before a book edit.
- 15: before a change to the ASK Oracle or a report on it. 32: at any question of which team owns a thing.
- 17, 18: before a message that wakes another seat. 24: before unexplained movement is called corruption.
- 21, 22: before a database function, a grant or a policy is changed.
- 26: before a knowledge base entry. 31: before an outside model is seated.$t$) x FROM b)
SELECT x FROM doc
