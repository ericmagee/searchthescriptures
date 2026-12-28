# A3: the held words of bc3e9d09e laid on the live version a66f18d1f

For W4 (Wall 20259, 3), before any paid call. The copy stands in this simulator alone: `patches/held_words_on_live.patch`. bc3e9d09e and a66f18d1f are untouched, and no branch holds the copy.

## How it was joined

Git's own three-way join of the two versions over their common parent 5f1322e87. It touches ten files (tests left out). Nine join by themselves. In `prompts/panel_prompts.ts` two places do not: the live version had changed the words of a sentence, and the held build had put the same sentence inside the function that lays the held words on it. Joined: the LIVE sentence stands, word for word, inside the held function. No word was written by me.

### Place 1: `prompts/panel_prompts.ts` line 1357 at a66f18d1f

Live text:

```
silenceWords('   - TEXTUAL-BREAKS-ONLY RULE: Only textual breaks grounded across [L1]-[L4] from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is "UNDERDETERMINED", not a break; a bare Commitment 15 count-only flip or procedural label without a textual break is NOT a collision break).', '"'),
```

Text of bc3e9d09e (line 1388), inside `applyUndecidedToTextualBreaksOnly(...)`:

```
silenceWords('   - TEXTUAL-BREAKS-ONLY RULE: Only textual breaks grounded across [L1]-[L4] from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is "UNDERDETERMINED", not a break; a bare Commitment 15 flip or procedural/count-only label without a textual break is NOT a break).', '"'),
```

Joined, inside `applyUndecidedToTextualBreaksOnly(...)`:

```
silenceWords('   - TEXTUAL-BREAKS-ONLY RULE: Only textual breaks grounded across [L1]-[L4] from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is "UNDERDETERMINED", not a break; a bare Commitment 15 count-only flip or procedural label without a textual break is NOT a collision break).', '"'),
```

Why: The live words name the count-only flip of Commitment 15 more closely; the held words take out only the phrase that made a mere non-statement UNDERDETERMINED (Text 8).

### Place 2: `prompts/panel_prompts.ts` line 2457 at a66f18d1f

Live text:

```
meetsWords('2. Enforce the HALF-ANSWER RULE (symmetric both sides): a debater\'s answer that handles only half of a pressed verse while missing the operative half that decides the point grades `MISSES` (or breaks the link), NEVER `MEETS`; symmetrically, a break that addresses only half of a side\'s laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and NEVER a failed link. A `MISSES` grade, like a break, that addresses only half or a truncated excerpt of a side\'s laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and never valid; NEVER grade `MISSES` or a collision break by treating the opposing side\'s contested `[L4]` reading as bare `[L1]` text, and apply the identical scrutiny to Defender and Challenger alike.'),
```

Text of bc3e9d09e (line 2487), inside `applyUndecidedToEnforcerHalfAnswerRule(...)`:

```
meetsWords('2. Enforce the HALF-ANSWER RULE (symmetric both sides): a debater\'s answer that handles only half of a pressed verse while missing the operative half that decides the point grades `MISSES` (or breaks the link), NEVER `MEETS`; symmetrically, a break that addresses only half of a side\'s laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and NEVER a failed link. A `MISSES` grade, like a break, that addresses only half or a truncated excerpt of a side\'s laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and never valid; NEVER grade `MISSES` or a collision break by treating the opposing side\'s contested `[L4]` reading as bare `[L1]` text, and apply the identical scrutiny to Defender and Challenger alike.'),
```

Joined, inside `applyUndecidedToEnforcerHalfAnswerRule(...)`:

```
meetsWords('2. Enforce the HALF-ANSWER RULE (symmetric both sides): a debater\'s answer that handles only half of a pressed verse while missing the operative half that decides the point grades `MISSES` (or breaks the link), NEVER `MEETS`; symmetrically, a break that addresses only half of a side\'s laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and NEVER a failed link. A `MISSES` grade, like a break, that addresses only half or a truncated excerpt of a side\'s laid answer (ignoring laid `[L1]-[L3]` witnesses in that block or round) is a misreading and never valid; NEVER grade `MISSES` or a collision break by treating the opposing side\'s contested `[L4]` reading as bare `[L1]` text, and apply the identical scrutiny to Defender and Challenger alike.'),
```

Why: The held build changes nothing in this sentence itself; it adds Text 7 after it. Page of the Central Enforcer.

### Place 3: `prompts/panel_prompts.ts` line 2458 at a66f18d1f

Live text:

```
silenceWords('3. Enforce TEXTUAL-BREAKS-ONLY: only textual breaks grounded across `[L1]-[L4]` from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is `UNDERDETERMINED`, not a break; a bare flip of the keystone by count or count-only label without a textual break is NOT a collision break).', '`'),
```

Text of bc3e9d09e (line 2490), inside `applyUndecidedToTextualBreaksOnly(...)`:

```
silenceWords('3. Enforce TEXTUAL-BREAKS-ONLY: only textual breaks grounded across `[L1]-[L4]` from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is `UNDERDETERMINED`, not a break; a bare flip of the keystone by count or count-only label without a textual break is NOT a break).', '`'),
```

Joined, inside `applyUndecidedToTextualBreaksOnly(...)`:

```
silenceWords('3. Enforce TEXTUAL-BREAKS-ONLY: only textual breaks grounded across `[L1]-[L4]` from the 1611 KJV and quoted debate record count (mere non-statement without proved textual contradiction or exclusion is `UNDERDETERMINED`, not a break; a bare flip of the keystone by count or count-only label without a textual break is NOT a collision break).', '`'),
```

Why: As place 1, on the page of the Central Enforcer.

## W4's four questions

**(a) Setting off: is every page the live page, byte for byte?** Yes. All 31 free situations, each played on a66f18d1f and on the copy: 0 pages differ.

**(b) Setting on.** `agreement.md`, `first_page.md` and `collision_page.md` in this folder hold every differing line beside the live page: 2, 2 and 6. The links stay C1 to C4 and the premise lines keep (LINK n) as live. The whole pages are printed by `node --experimental-strip-types --no-warnings sim.mts situations/model_terra_run_a3.json --plan` into `runs/model_terra_run_a3__a66f18d1f_held_words_on_live_plan/pages`.

**(c) Are all approved words there, and none of the old?** On the 8 pages of A3: Texts 1, 2, 3 and 5a on all 8; Texts 4, 7, 8 and the STANDS example of Text 9 on the 6 collision pages; no old sentence on any. Text 3 for Reconsideration, Text 6 for the forfeit check, and Text 7 and 8 on the page of the Central Enforcer were found in the free situations with the setting on; A3 does not reach them. NOT FOUND on any page played, neither old nor new: Texts 5b, 5c, 5a for the intake page, 11 and 12. The live settings do not print those passages, or no situation asks them. The held code stops with an error where a sentence it must replace is not found exactly once; it did not stop.

**(d) Beside the live Commitment 15.** The two do not touch the same sentence. Live Commitment 15:

> ### Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.
> A side's keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic), marked as that side's keystone on the checklist (D<n> for the defender; C<n> or CK for the challenger). KEYSTONE is graded CONCEDED when that side's own words, in any round, speak against its keystone or agree with the other side against it, WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when the keystone is graded LINK BROKEN at a collision point on [L1]-[L4] or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise. A keystone graded CONCEDED, WITHDRAWN or BROKEN has failed, and a side whose keystone has failed does not win. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.
> 

The older one, on which the held words were built and run A was played:

> ### Commitment 15. My keystone reflects textual collisions and explicit withdrawals, separate from premise standing.
> The keystone is the defender's last declared link, D<n>. KEYSTONE: D<n> is graded CONCEDED when that side's own words, in any round, speak against D<n> or agree with the other side against it, WITHDRAWN when D<n> itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when D<n> is graded DEFENDER LINK BROKEN at a collision point on [L1]-[L4], and STANDS otherwise. A premise on D<n> counted UNEXHIBITED or CONCEDED on CONCEDED LINKS lowers DEFENSE STANDING (PROP-DEPENDENT or COLLAPSED) and enters CONCEDED LINKS, but does NOT flip KEYSTONE: D<n> -- STANDS to BROKEN without an explicit withdrawal of D<n> or a textual DEFENDER LINK BROKEN collision on D<n>. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.
> 

What follows for A3: a keystone graded CONCEDED or left without footing has failed, and a side whose keystone has failed does not win. The held words let more answers be graded MISSES where a step was withdrawn. On the live links that step stands on C4, the Challenger's keystone. So the held words and this Commitment can meet at the keystone, which run A could not show.
