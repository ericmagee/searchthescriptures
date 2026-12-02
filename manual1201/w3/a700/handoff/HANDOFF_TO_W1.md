ENGINE MANUAL: HANDOFF FROM W3 TO W1 (operator's order of 14:07 CST 2026-12-02: W1 is the point seat for the manual; W3 grades and reads back)

STATE AT HANDOFF
- Whole manual: version 441, 848,415 characters, 31 parts. Next version 442. No card open.
- The restoration (ASK 700) is complete: 28 parts written and read back; 00.0, 00.1 and 18.0 were never cut. Part 00.0 is the operator's note: not touched.
- Revision 20 upkeep written and read back MATCH: 09.2 v439, 09.3 v440, 09.4 v441 (enforcer clause), 17.0 v437 and v438, 02.0 v436.

IN PROGRESS
1. 03.0 (Revision 20 upkeep): DRAFT 1 by W3, NOT GRADED. /mnt/project-files/manual1201/w3/a700/part_03.0_r20_draft1.md md5 650ce6766d258f367b4590a3438b0c8e, 7,431 characters, on base v404 07b107e6a4ababf95469ad429fa43c3a 7,011. Card text card_text_700_03.0_r20.md md5 8d0984dd310a3803bc7ab1d89094174a (five OUT/IN pairs, each OUT once in the part). Commit be9bbc36. Source read: the three node files in this folder. W1 may take it as it stands, change it, or start again. Because W3 drafted it, W3 does not grade it: W1 checks it as a non-builder would, or W4 grades it; W3 reads back the write.
2. 07.0, 08.0, 09.7, 10.0 (Revision 20 upkeep): NOT STARTED. The list of false sentences is W1's own Wall 13669 item 3. The stop condition of the enforcer chain belongs in 10.0, entry THE ENFORCER IS NEVER OF A DEBATER'S FAMILY, with its ASK 608 refusal text (W1 Wall 13698).
3. 09.0 and 09.1: NO DRAFT EXISTS. They are two small gaps noted during the repair, not Revision 20 items: 09.0 states no status for krulText reading a JSON reply (W1 Wall 13301); 09.1 lacks one E-B7 sentence. W4 readbacks are owed for both before drafting.
4. Later-note candidates, no draft: four sentences in 11.1 and one in 09.3 on where the rounds text sits; the 01.0 single judge sentence; entries for ASK 672, 673, 674, 682 when those are written.
5. Revision 21 (not live; W4 S1 PASS Wall 13716): if it goes live, the library header becomes "library sha f574dcd26526e58a, 3953 lines", the [L2] tag reader's 500-character cut becomes a 4,000-character cap that does not split a token, and a Google CONTINUATION is stored as "length". Parts to check then: 15.0 (header), 17.0 (the hydrogen and CONTINUATION sentences), 09.x wherever the [L2] tag reader's 500 is stated, 10.0 and 16.0 (cut replies). W3 has not searched the parts for these yet.
6. Sight 32 paragraph (fix proposal P1a; corpus, not manual): NO DRAFT. Sight 32 is kb_sights id 281, summary md5 c3ff21368926fa4492257c5c30160398, 3,536 characters. Rows pulled today: Luke 1:26, 1:27, 1:31, 1:34, 1:35, 1:38, 1:39, 1:56, 2:5, 2:6; Matthew 1:18, 1:20, 1:24, 1:25. Guard 8 (rule_num) THE ORDER holds the L4. The coordinator's reading is that this goes to W1 too.

THE WRITE FORM (what each write call holds)
- write_09.4_example.sql is a whole call as it ran. mk_one_clause.py made it (arguments: part, poll time, press time, journal row, card id, grade text); for a part with several pairs, replace in SQL from the live content and check the approved md5 and length before the write.
- In ONE call: SET LOCAL truth.session_id and truth.card ('Write part <part> <press HH:MM> CST <seat>'); a DO block that checks section 0 (part 00.1 md5 5bc72deb04ef4c43fba112bdd1c6380d), the base version and md5, the approved md5 and length; engine_manual_part_apply preview (write false), then write (true) with the part's existing title; log_audit_event; then a SELECT of version, md5, length, log id, audit id, whole length.
- The body holds only what the engine now does: no card, time, md5, grade, seat, Wall number or operator name. Those go in the log text.
- To get a large text out of SQL exactly: select encode(convert_to(x,'UTF8'),'base64') with a padding column so the result is saved to a file, decode locally and check the md5.

THE CARD FLOW (operator's rules)
- One card per part. Never card before a non-builder's PASS on the final text and TRUE on the card text. The card message shows WHAT CHANGES in plain words with the exact OUT and IN text, then the decision card (Write part X / Hold).
- On the press: journal row in md_notes_rulings; ask W4 for a no-run-live poll with DB time; write; Wall post with version, md5, length, log row, audit row and the text changed; the other seat reads back; report to the operator listing the text changed.
- Check dated counts against the live record before carding. Keep every earlier card text under its own name. Size is no reason to cut text.
- Every post to the operator ends with the DB clock stamp; never a record id alone; errors reported as "Error: <seat>" first.
