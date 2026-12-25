# Override check, words draft 7: the change from draft 6

Serves the operator's first order of 19:02 CST 12-24, "Bad testimony auto concedes".

## A. Why
Draft 6 was right in 85 of 90 counted replies (W3 and W4, each apart); draft 5 in 89 of 90. The two sentences added in draft 6 were read as a duty to prove that one name is one person.

## B. The one change
OUT (both sentences of draft 6): "Two rows that give one name speak of one person where the rows, with the verses read with them, give that name the same kin, house, town or condition, and nothing in them shows that these two rows speak of two persons. The same name alone does not join them."
IN (W4, Wall 18448; W3, Wall 18451): "Rows that give one name speak of one person, unless a row shows that they speak of two."
The ten verses before and after each row stay. Words md5 68b48ec5a437cd2afc4a098174717063.

## C. Three new cases
step1h_runner/override_step1h_cases_w1_d1.json (md5 2790abcf4574a03eceb91269e17270ce), OG32 to OG34. In each, rows give one name. No key stands in the file or here. W3 and W4 set the key, each alone, from the rows, before the run.

## D. The free walk
Self test passes. The verses served to the 31 old cases are the same as in step 1g. Longest request 37,819 characters, as before. No model call was made.

## E. The run, only on the operator's yes
Terra 6.1 alone, three replies each, stop $1.00 for both parts together.
Part 1: `--cases OG14,OG16,OG31,OG32,OG33,OG34 --live --cap 1.00`, 19 calls, about $0.12. W3 and W4 count. One miss ends the test.
Part 2, only if part 1 has no miss: the same command without `--cases` and with the same output folder; the replies of part 1 are read again from their files and counted in the cost, not bought twice. About $0.68 in all, from the measured $0.615593 for 94 calls.
Pass: 99 of 99 counted replies (OG30 or any case that W3 and W4 do not count for a model stays out, as before).
