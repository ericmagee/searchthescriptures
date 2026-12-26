# Six Settled Standing Labels: Companion Prompt Wording Card (`WALL-19961 B 6`, `WALL-19995 A`)

**STATUS:** OFFLINE REVIEW ONLY. `prompts/` has **0-byte diff** on branch `ag/four-standing-labels` per `Ruling 77` and `operational_doc s2`. Nothing in this document edits any prompt file until the operator approves the exact wording.

## Scope
Only one live prompt sentence in `prompts/panel_prompts.ts` names `PROP-DEPENDENT` inside the judges' Commitment 15 text (two mirrored copies: Judge Posture Part 2 `POSTURE_PART2` and Enforcer copy `JUDGE_ENFORCER_JAGR`). The legacy JSON-prose prompt `PANEL_JUDGE_SYS_BASE` is not used by the live Wave BJ ledger path.

## Spot 1: `prompts/panel_prompts.ts:286` (`POSTURE_PART2` Commitment 15) & `prompts/panel_prompts.ts:509` (`JUDGE_ENFORCER_JAGR` Commitment 15)

### BEFORE (verbatim live HEAD `4d693f62b`)
```text
A premise on D<n> counted UNEXHIBITED or CONCEDED on CONCEDED LINKS lowers DEFENSE STANDING (PROP-DEPENDENT or COLLAPSED) and enters CONCEDED LINKS, but does NOT flip KEYSTONE: D<n> -- STANDS to BROKEN without an explicit withdrawal of D<n> or a textual DEFENDER LINK BROKEN collision on D<n>.
```

### AFTER (proposed for Ruling 77 operator approval)
```text
A premise on D<n> counted UNEXHIBITED or CONCEDED on CONCEDED LINKS lowers DEFENSE STANDING (KEYSTONE HELD, KEYSTONE NOT CHALLENGED, KEYSTONE BROKEN, ONE LINK FAILED, or COLLAPSED) and enters CONCEDED LINKS, but does NOT flip KEYSTONE: D<n> -- STANDS to BROKEN without an explicit withdrawal of D<n> or a textual DEFENDER LINK BROKEN collision on D<n>.
```

## What Is NOT Changed
- Zero edits to `prompts/intake_prompts.ts` (Plain `csys`/`dsys` and Debate Oracle prompts stay 0-byte diff).
- Zero edits to `prompts/panel_prompts.ts` on this branch until approved under `Ruling 77`.
- Zero changes to who wins or to any counting rule (`WALL-19988 C`, `WALL-19991 A`).
