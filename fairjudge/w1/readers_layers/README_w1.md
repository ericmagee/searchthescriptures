# Readers' layers and the strict lines in GLM's own prompts (W1, 12-23)

Base: live 2a06a400b. Also applies on 55393fa29 (dry run, no rejects). Both engine copies are in the diff.

1. STRICT LINES, no switch: both readers get the training ban and the comprehension line at the head of P1 to P6 (`applyBackupReaderSystemAdditions`). New for GLM on every call, new for Luna on P6.
2. LAYERS, switch `READERS_ENFORCERS_LAYERS_RULE_ENABLED`, default OFF (OFF: every prompt as before):
   - text of 668d4806e at 130 characters, in P1, P2 (with a `stands` list for each entry let stand), P3, P5, P6, Final Oversight, and the mid-debate grants list;
   - `layers` with `links` stand before the decision in each reply form;
   - the last line reads "A decision without layers is recorded as a violation.", because no send-back is built. Code makes it true: missing layers are listed on the call record (P1, P2, P3, P5, grants) or as a warning (P6, Final Oversight). No count, entry or grade changes.
   - NO VERSE is refused for a CLASS 1 decision;
   - P6 max_tokens is 24,000 when ON (8,000 when OFF).
3. The grants list keeps its line form. A LAYERS line stands under each GRANT-LEDGER line, and the present parser reads the same entries.

TESTS (node, whole copy, all suites): 562 lines, 48 not ok; live: 557 lines, 48 not ok. The only difference is the five new tests of phase105. phase98 and phase99 were changed where they asserted that GLM's text has no added line.
NOT IN IT: the Central Enforcer (WALL-17475 C1). NOT RUN: any model call; the suites with the switch ON (six files run ON: only the prompt-text assertions of phase98 and phase99 differ; phase42's four fail on live as well).
LIMITS: reply length and GLM's time with the rule NOT MEASURED in live; P2 differs from the text Luna was tested on for CLASS 3 when ON; the reply layers of P1, P2, P3 and P5 are kept in the raw reply, not printed on the page.
