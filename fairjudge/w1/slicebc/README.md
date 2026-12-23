# Fix for the judges' part, on commit ce005285d

Apply from the repository root: `git apply --whitespace=nowarn fairjudge/w1/slicebc/slicebc_v3_on_ce005285d.diff`

It changes three files, and their three mirrors under `vercel-dashboard/engine`:
`core/verdict_ledger.ts`, `core/bad_testimony_dashboard.ts`, `orchestrator/stages_panel.ts`.

It covers F1, F2, F3 (a to e), F4, F6 and part of F5 of WALL-16958.
The test cases run on stored Run 77 text and are pushed after the raw replies of the paid test are in git.
