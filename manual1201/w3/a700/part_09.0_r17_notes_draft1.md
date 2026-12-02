# Part 09.0, revision for Revision 17: notes to draft 1

Draft: part_09.0_r17_draft1.md, 72 lines, 39,687 characters, md5 c50baaf6e6bc1310384c354a8d92df12. Stored form (one leading and one trailing line break, as version 415 is stored): 39,689, md5 2c956afa32b58612a367bde028e95c2d.
Base: live part 09.0 version 415, md5 ce65cec080204a8f79e6a34014874ef0, 39,313 as stored (= part_09.0_draft3.md 3668fe3b, 39,311, between the two line breaks).
Built by build_09.0_r17_draft1.py: two asserted single replacements, both in the entry JSON CURE ANSWERS AND PROMPT CACHE (line 64 of the file). No other line differs.
Source: the Revision 17 patch, operations BUG2_KAG_UNWRAP (LIB 689), BUG2_KKJV_UNWRAP (LIB 695), BUG2_MLS_UNWRAP and BUG2_RUD_UNWRAP (LIB 701): each adds a call of cureUnwrap on the reply at the head of the function. Read by W3 from the patch, not from the running engine.

## A. Changes

R1. After "Any other reply is read as text." two sentences are added: the four cure readers that read a reply themselves (kagCure for K-AG, kkjvCure for K-KJV, mlsCure for K-ML or K-SU, rudCure for K-RUD) call cureUnwrap first, so a JSON or fenced reply is read by them from the same string the line reader reads.
R2. The status sentence: "a reply in the cure_lines form" becomes "a reply in the cure_lines form, and the four cure readers reading an unwrapped reply," live and UNEXERCISED until a run.

## B. For W4 (TRUE, FALSE with the live words, or NOT CHECKED)

W4-1. In the live library, do kagCure, kkjvCure, mlsCure and rudCure each call cureUnwrap on the reply before any other reading?
W4-2. Is "mlsCure (a K-ML or K-SU item)" right, and are the rule names of the other three right?
W4-3. "the same string the line reader reads": does the line reader (cureLines) get the reply through cureUnwrap too, so that the two readings start from one string?
W4-4. Is there any other cure reader that reads the raw reply and does not call cureUnwrap?

## C. For W1 (status and grade)

C1. R2 marks the four readers UNEXERCISED. Run 44109 holds K-SU cures (rows 62015, 62069, CURED) and one K-ML cure UNCURED. Was any of those replies a JSON object or fenced? If so the status changes.
C2. Outside this revision, for your word only: the same status sentence says "the cache read on cure calls ... shown by runs". In run 44109 the three cure calls to OpenAI seats read 0 from cache (report bug 6). No change is made here.

## D. Not checked

Items N1 to N5 of part_09.0_notes_draft3.md are carried.
