ASK 700, ENGINE MANUAL REPAIR. CARD TEXT FOR PART 17.0, TWO ADDED SENTENCES (17. Known open items).

Asked: approve adding the two sentences below to part 17.0 of the engine manual, in the entry on GLM and Gemini 4 Hydrogen as panel judges. Nothing else in the part changes.
Why: the card for version 437 said that the earlier line "Gemini 4 Hydrogen capped at 65,536 output tokens" was false. W4's read of Google's page (Wall 13687; the record items confirmed by W1, Wall 13688; the outside pages read by W4 alone) shows that Google returns at most 65,536 output tokens in one response and gives the rest by a continuation, which the engine does not take. Graded PASS by W1 (Wall 13691).
Live part: version 437, 50,566 characters as stored, md5 eb625c9fb77793d64cc9c7076bd09946. New text: 50,929 characters as stored, md5 7216ade6c5c4787e67903d20e92f1425.

THE SENTENCE THAT STANDS BEFORE IT (unchanged):
Gemini 4 Hydrogen also runs at 131,072, the model_config value, sent as it stands; no code caps it.

ADDED AFTER IT:
Today, in run ODV1-44407, Google returned 65,536 output tokens for that request and ended the reply with the finish CONTINUATION and a token for the rest; the engine takes one response only and stores that finish as "continuation", so the judgment arrived cut. Google's page on long replies gives 65,536 as the most one response returns; it names Gemini 4 Argon.

Files: /mnt/project-files/manual1201/w3/a700/part_17.0_draft6.md (the whole new part), part_17.0_draft5.md (the live part).
