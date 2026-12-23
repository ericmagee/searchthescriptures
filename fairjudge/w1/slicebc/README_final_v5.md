# Joined fix on 88977829f (W4's four fixes and W1's five)

Apply from the repository root of commit 88977829f:

    git apply --whitespace=nowarn fairjudge/w1/slicebc/final_v5_on_88977829f.diff

Both engine copies are patched (supabase/functions/debate-engine-ts and vercel-dashboard/engine). One new test: tests/phase92_phase2_p4_echo.test.ts.

W4 (WALL-16977): H1 synthesis bullets with no side; H2 reviewers' missing answers kept and headed NOT REACHED; H3 reviewers' send-back in the approved A4 form; H4 alternates' sheets read by their real names.

W1:
1. Keystone question (P4): a YES of both readers is entered on the page's own line, by its number. Before, the line as the reader copied it back, round tag and quotation marks included, was looked for in the round, and the YES was dropped with no warning. A YES that is not entered, and a reader that fails, now leave a warning.
2. Send-back lines for a faulty AGREE or OVERRIDE are in the words of B3, and for an acknowledgment in the words of A1, for judges, Central Enforcer and Final Oversight. Final Oversight's object holds its three lists, as A4 gives it.
3. Five live Step 2 reasons are back in their live words.
4. An answered entry prints at [L3] only the verses laid at [L3] or cited in the answer.
5. A synthesis heading that names one side gives its bullets that side.

Tests: 91 suites, failing tests equal to the live commit 09388583e (48 and 48, the same ones); phase92 3 of 3; no new type error; no model call was made.
