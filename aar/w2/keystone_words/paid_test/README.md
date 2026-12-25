# Paid test of the keystone concede on a side's own plain words
Five requests, three times each, 15 calls. Made from engine commit e0aec511b by its own functions, so the words are those the readers would see.
- `exact_words.md`: the system words once, then each request whole.
- `inputs.json`: `id`, `system`, `user`, `expected_nums`. The reader posture exchange (getEffectiveReaderPosturePrompt and its signed reply) goes in front, as live.
- `key.json`: every numbered line with its key. `real` lines are the debaters' own; the others are made.
- Pass: every key YES is YES with four layers and links in each reply; every key NO is NO.
Not numbered by the engine, so never asked and never entered: A2 and B2 (the other side's words reported).
Verse text: the stored kjv_verses file of the judge sheet test.
