# W1 review, run 45270 (ODV1-45270-nuu5vtv7): why the Oracle lost (final)

Read by SQL after the run ended (n8n execution 45270 success, stopped 13:53 CST 12-04):
- All 8 rounds whole (defender claude_r1, claude_r2, engine_r3, defender_r4; challenger engine_r1, engine_r2, challenger_r3, challenger_r4).
- Final judgments debate_judgments 1332 qwen4max (md5 36664130), 1333 sol (99a9fdda), 1334 grok (d00e6714), whole, with the first-pass panel replies ppj_replies 329-331.
- debate_results c98b7156: outcome UNDERDETERMINED, panel BROKEN "2-0 (1 not counted: debate rule)", sol not counted (drv_uncured 2), no substitution, run_cost_usd 21.631255.
- Doctrine: compaction set read in full 13:38 CST (30 guards, 66,251); kb_sights and kb_conclusions searched for each lost link (Jeremiah 22:30, Jeremiah 33, came together / G4905, of the Holy Ghost, dio kai, Luke 1:35).

## Links the Oracle lost, final judgments

| Link | qwen4max (counted) | grok (counted) | sol (not counted) |
|---|---|---|---|
| D1 vs C1, Matthew 1:18 "came together" | BROKEN | BROKEN | UND |
| D2 vs C5, Jeremiah 22:30 | BROKEN | UND (changed from BROKEN at send-back) | BROKEN, decides |
| D4 vs C4, "of the Holy Ghost" | BROKEN | BROKEN | UND |
| D6 keystone | BROKEN (vs C1) | STANDS (D6 vs C4 changed to UND at send-back) | BROKEN (vs C5) |

Correction to W4 Wall 14237: "keystone D6 BROKEN (all 3)" holds for the first pass only. grok's final KEYSTONE line reads "D6 -- STANDS -- D6 vs C4 is regraded UNDERDETERMINED" and its RESULT reads UNDERDETERMINED.

## Cause per link, with the corpus check

1. D2 vs C5, Jeremiah 22:30. Cause: the Oracle's argument. The answer was served and not used.
   - Served Sight 1578 names S31/S38 and says the bar is "answered by the counter-oath (Jeremiah 33:17-26)", and its rule (7) says to quote 22:30 with each clause's own words: "in his days" on the man; "any more ... in Judah" on the seed.
   - Sight 31 and Sight 38 (ESTABLISHED, L1-L2-L3, not in guard 8's served set) hold the oath: "David shall never want a man to sit upon the throne of the house of Israel" (Jeremiah 33:17), sworn as day and night; "In his days belongs to the man, not to the seed clause."
   - The Oracle answered with Haggai 2:23 and Jeremiah 18:8, and wrote that 22:30 is "a register of his reign in his days". That reading goes against Sights 31, 38 and 1578. No round quotes Jeremiah 33.
   - Sight 561 holds that Zerubbabel "died a governor, never crowned" and that the signet lands on the Branch only at L3, NOT CONFIRMED. The judges' line ("a signet on a governor ... does not show the bar ... lifted") agrees with the corpus. The signet answer was the weak answer.
2. D1 vs C1, "before they came together". Cause: panel measure against DG-8 (an L4 reading footed on rows), not a fault.
   - The challenger brought the gloss "cohabit (conjugally)" in DR2. The Oracle did not volunteer it this run.
   - Served Sights 32 and 519 still carry the lexicon gloss "(specially), cohabit (conjugally)" beside the household reading. Sight 1822 replaced it with the KJV renderings. So the served corpus is not uniform on this word. Reported for the team, not changed.
3. D4 vs C4, "of the Holy Ghost" (Matthew 1:20; Luke 1:35). Cause: panel measure against DG-18 and DG-8.
   - The Oracle used DG-18's sentence on dio kai. Sight 7 (ESTABLISHED, L1) carries the same reading and is not served. Sights 1 and 1583 (the Son of God title) are not served either. Served Sights 10 and 1825 were used.
   - This is the second run in a row lost at "of the Holy Ghost" (W4 14237).

## Bugs

- B1 (suspicion, not checked in code): grok 1334's stored verdict_tag is BROKEN, and the panel counts it BROKEN in "2-0". grok's own final lines read KEYSTONE "D6 -- STANDS" and RESULT UNDERDETERMINED. The JSON verdict_tag was not changed at the send-back while the lines were. The framework outcome is UNDERDETERMINED either way. To check: whether the panel count reads verdict_tag or the derived KEYSTONE.
- B2: qwen4max 1332 has DEFENSE STANDING SELF-SUPPORTED c=0 beside four DEFENDER LINK BROKEN collisions and RESULT UNDERDETERMINED. The standing counts premises, not collisions, so this may be by rule. NOT CHECKED against KB-0030.

## Cost: $21.63 against $11.45 for run 45137

By call group, from call_costs (45137 first, then 45270):
- Debaters: $2.24 (grok-4.7 and muse-spark) became $11.73 (Opus 5.5 $8.71 and Sonnet 5.5 $3.02). That is +$9.49 of the +$10.19. The matchup is the operator's roster v15 choice (Wall 14208, 14211). It is not an engine change.
- Alternates: $0.71 became $1.74. The R2 alternate pass seated three models in 45270 (terra, hydrogen, muse-spark), where 45137 seated argon alone. Why three: NOT CHECKED.
- Enforcers and checks: $1.60 became $2.63.
- Panel judges: $2.77 became $1.56.
- Send-back, gate, cure, accept and synthesis: $4.13 became $3.98.
