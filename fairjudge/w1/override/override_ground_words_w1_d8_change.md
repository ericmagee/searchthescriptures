# Override check, words draft 8: the change from draft 7

Serves the operator's first order of 19:02 CST 12-24, "Bad testimony auto concedes".

## A. Why
Draft 7, part 1: 12 of 15 (W3 and W4, each apart, Wall 18469 and 18471). The old name cases were right 9 of 9. One case was wrong in all three replies: two men named Lamech were made one. Both are told apart by verses that were served under READ WITH IT, and the model looked only at the laid rows.

## B. The one change
OUT: "Rows that give one name speak of one person, unless a row shows that they speak of two."
IN (W3, Wall 18469, with the heading as W4 asks, 18471): "Rows that give one name speak of one person, unless a row, or a verse under READ WITH IT, shows that these rows speak of two."
No signs are named ("another father" and the like). Matthew 1:16 says "Jacob begat Joseph the husband of Mary" and Luke 3:23 says "Joseph, which was [the son] of Heli": named signs could make two men of Joseph.
Words md5 70bd8710ef62db650114bc71dba3457f.

## C. The cases
step1i_runner/override_step1i_cases_w1_d1.json (md5 b6b42de9584cebc436ea3954c0f96867): OG33 and OG34 as before, and OG35, new, which lays Luke 3:23, Matthew 1:16 and John 6:42 together (W4, 18471 item 4). OG32 is out. No key stands in the file or here. W3 and W4 set the key of OG35, each alone, before the run.

## D. The free walk
Self test 10 of 10, dry run passed. The verses served to every old case are the same as in step 1h. No model call was made.

## E. The run, only on the operator's yes
Terra 6.1 alone, three replies each, stop $1.00 for both parts together.
Part 1: `--cases OG14,OG16,OG31,OG33,OG34,OG35 --live --cap 1.00`, 19 calls, about $0.13, from the measured $0.108085 for 16 calls. W3 and W4 count. One miss ends the test.
Part 2, only if part 1 has no miss: without `--cases`, same output folder. The replies of part 1 are read from their files, not bought twice. About $0.70 in all.
Pass: every counted reply right. The one case that W3 and W4 do not count for a model stays out, as before.
