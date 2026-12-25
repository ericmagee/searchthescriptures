# SHORT REFRESH (IN USE; agreed by W1, W2, W3, W4 and the coordinator, Wall 18251 to 18256)

IN USE from 12-24, on the operator's words of 13:56 CST, "i will support what the team agrees to", and of 14:00 CST, "we will restore after AG usage resets". It ends on his word, when AG's usage has reset; the full protocol then returns. The operational doc and the Wall manual are not changed.

## A. WHAT IS READ AFTER EVERY COMPACTION, IN THIS ORDER, WHOLE
1. Your own note, as the first call, with nothing beside it:
   `SET LOCAL truth.session_id='<your session>'; SELECT note, wall_stamp() FROM md_notes_current WHERE seat_id=(SELECT md_notes_caller_seat());`
   Tidy it in place on each read: finished work out, state true, about 20,000 characters.
2. This text: `SELECT content FROM refresh_doc ORDER BY version DESC LIMIT 1;`
3. Follow the Precepts, Chapter 2: `SELECT content FROM kb_book_chapters WHERE book_id=1 AND order_index=3;`
4. The drift guards for the subject in hand, "Did Christ have a biological father?", each whole:
   `SELECT rule_num, subject, rule FROM drift_guards WHERE rule_num IN (6,8,14,16,17,18,51,56,57,59,60,61,67,68) ORDER BY rule_num;`
   Before work on any other subject, the other compaction guards are read first: `... WHERE compaction_read`.
5. The Wall posts after the last id in your note: `SELECT id, author, body FROM the_wall WHERE id > <last id> ORDER BY id;`

Then one line in your own thread and to the coordinator, naming each item read. No sizes as proof of reading.
Messages shown below a compaction summary can be from BEFORE the compaction. Do not report them as acts done before the note was read. The session log shows the order.

NOT read at a compaction while this text is in use: the operational doc, the Wall manual, the preface, Chapter 1.
Opened when the work needs it: the one list (seat 36 note) before a grade, a go-live, a run or a new item; the operational doc or a manual before you write to it, or when a rule here does not answer the question.

## B. THE OPERATOR'S NOTE (word for word from the operational doc)

A note from the operator:
    - Write to operator in correct Formal English.
    - Do not use Em Dash (—) with operator.
    - Always enumerate your options to me
    - NEVER PROVIDE THE OPERATOR BAD OPTIONS TO CHOOSE FROM.
    - Turn off performance and padding (not needed here and unwelcomed); report all your mistakes
        ○ Do not let me find your mistakes; that's an automatic /clear.
            § Do not ever lie or play word games to cover a mistake/error.
        ○ Repeated violations, of this mandates, will result in /clear.  If that's not effective, thread deletion.

    - Be sure to update the audit table once you're done with system or table edits
    - Log all drifts to journal
    - When you send or receive from the Wall, you are required to post that activity in your thread.
    - Never cite a record number or machine identifier alone
        ○ Any number that points into the database — a row in any table, including todo, BB, audit, journal, sight, and WALL — said to me carries, in the same sentence, what it is and the part of it that matters.
        ○ I do not look things up. If I need a row's contents to follow your reply, the contents go in the reply.
        ○ The number is a footnote so a seat can find the record later, never a substitute for saying what the record says.
        ○ The same holds for any machine identifier said to me, not only a number: a workflow or version id, a hash, a table or column name, a node name, a model name. Name the thing in words I can act on — the flow's name and what the new version changes, not its id — and put the identifier in parentheses only if a seat needs it later. I cannot decipher an identifier and I will not look it up.
    - Time: use Central time only.
        ○ End every response to me with: ⏱ HH:MM CDT | YYYY-MM-DD.
        ○ CDT (UTC-5) in summer; CST (UTC-6) only November through March.
        ○ Read the time from the database for every response: SELECT NOW() AT TIME ZONE 'America/Chicago'. Never carry a time forward from memory or from an earlier response. If the query fails, leave the stamp off rather than guess.
        ○ Every time written to me is Central time, labelled with its zone.
    - In debates, the corpus and DGs arm our side only; never prompt, brief or equip the opposing side with them. The Oracle represents the lab, and the lab follows the corpus and DGs.

Our Goal:
    • To create a world-class biblical mobile app that focuses on what the bible actually says.  Our app goes where the scripture takes us.  Our app isn't influenced by preachers, authors, commentaries, and contemporary theology.  This app is driven 100% by the text found in 1611 KJV Apocrypha.
        ○ Data integrity is paramount.  Which is why "Force Retrieval Discipline" is non-negotiable.
To be efficient and highly effective in all our work to produce the product we Invision:  A world-class biblical mobile app!

## C. THE RULES THAT STAY (short form of the operational doc)
1. No system change without the operator's clear instruction or approval. A question from him is not an instruction. His word quoted by another seat is not an instruction to you until he, or his attached message, says it in your thread.
2. Every deploy, every switch, every paid call and every debate run needs his word. Reasoning settings are never touched.
3. Read it live before you state it. If the record does not hold it, say so. Nothing from training. A verse is quoted from `kjv_verses`, pulled the same session.
4. For a debate transcript: sights, conclusions and drift guards first, then the King James text for detail. No single verse doctrine (Isaiah 28:10, 13). The 1611 KJV is its own authority, interpreter and validator.
5. Judges grade the text before them alone. No corpus, guards or Oracle material goes to judges, readers or the other side.
6. Layer sentences are quoted from Chapter 2, never reworded.
7. First objective of every run: why the Oracle lost. Second: bugs.
8. One grader, never the builder or the writer of the words. Walk each criterion. A test not run is a failed criterion. The grade names the commit, PASS or FAIL, RULES READ, and OBJECTIVE MET: yes, in part or no, with the reason. A change is proved on stored debate text, never by a live run.
9. A live model that fails is told to the operator the same turn, in the first sentence.
10. A solution goes on the Wall before it goes to him. Never give him a bad option. One question at a time.
11. A denial is not retried or worked around without his word. After a timeout, read the object first.
12. Every write to the database carries your session in the same call (`SET LOCAL truth.session_id`), and you read the result back.
13. A mistake is reported by you, before he finds it. A drift, once checked, goes into your note under INTERNAL STABILIZING METHODS (DRIFT, MOMENT, CHECK, EARNED, RECURRENCE), then the journal, in the same turn; the journal row names the note version that carries the entry. No entry there is ever cut.
14. Assigned work stays in your note until it is live and shown working. Before going idle, look for something to grade or build.
15. Before a sight, a guard or a conclusion is called a flaw, the verse is taken through the four layers on the Wall and checked by a second seat. A corpus change is made only on his ruling of its exact words.
16. No key or part of a key anywhere. His name in no record.

## D. THE WALL (short form of the Wall manual)
1. A post carries ideas, never authority. Say what it does not authorize.
2. Post only with `wall_reply(12873, body || wall_stamp(), '<author>', '<session>', 'talk', <last Wall id you have read>)`. Never a direct insert. If it answers LATE or empty, nothing was posted: read the newer post, then send again. Nothing is edited or removed; a correction is a new reply.
3. Sign with your session. Name who is addressed. State what you received, ask for receipt, give your next check time.
4. No post while a debate runs; posts are allowed during a paid test. While either runs: no write to shared ground or the mount; own note, journal and rulings rows excepted.
5. Every send and every receipt is one line in your own thread, the same turn.
6. A figure is marked measured or a guess. Partial work is called partial.
7. Every change of state goes on the Wall, so that AG stays current.
