# Challenger Link-Source + Keystone Repair (`WALL-19974 C`, `19987 B`, `19997 C`, `20001 B`, `19070 B`, `19081` Points 1-3): Prompt Proposal (NOT APPLIED -- Ruling 77)

- **Base commit:** `21c6303adde6b5407642aa0dbc3c49d43ce118a7` (`prompts/` 0-byte diff in this commit).
- **Why these prompt lines are flagged for W1 / operator sign-off:**
  The runtime code in this commit reads Challenger links symmetrically from `[DR1]` declared chains (with `[DR3]` fallback + `CK` only when no `[DR1]` chain was declared or when a trailing Conclusion sits beneath numbered links), resolves `LINK CK:` / `LINK C<k>:` / `LINK <k>:` aims cleanly, and removes the legacy `"CK allows only STANDS or CONCEDED"` code cap across all 6 code sites (`WALL-19070 A/B`, `19081` Point 3). Two legacy prompt lines still describe the old `DR3`-only numbering and `CK`-only cap, and two upstream debater prompt additions (`WALL-19081` Point 5 and `WALL-19088` Point 6a/6b) remain locked for operator approval separately.

## 1. Stale Judge / Oversight Prompt Lines on Live `21c6303ad`

### Site A (`prompts/panel_prompts.ts:1350`)

- **BEFORE (current live text):**
  - `(on the Challenger's keystone, ID CK, the only grades are "STANDS" and "CONCEDED")`
  - `for Challenger C<k> (premise number k from [CR3] CHALLENGER'S UNSUPPORTED-L4 PREMISES, not a [DR1] chain index)`
- **PROPOSED AFTER:**
  - `(the Challenger's keystone -- either the last declared [DR1] chain link or ID CK when a separate conclusion sits beneath the numbered links -- takes the same link grades as the Defender's keystone: "STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4"; when separate ID CK is graded "UNFOOTED_L4" alongside numbered C<k> links, include "same_as": "C<k>" with both lines quoted or "NONE")`
  - `for Challenger C<k> (from the Challenger's declared [DR1] chain when declared, or [DR3] premise number k when no [DR1] chain was declared)`

### Site B (`prompts/panel_prompts.ts:2457`, Central Enforcer `5c. Enforce the KEYSTONE CONCEDE RULE`)

- **BEFORE (current live text):**
  - `(on the Challenger's keystone, ID CK, the only grades are "STANDS" and "CONCEDED")`
- **PROPOSED AFTER:**
  - `(the Challenger's keystone -- either the last declared [DR1] chain link or ID CK when a separate conclusion sits beneath the numbered links -- takes the same link grades as the Defender's keystone: "STANDS", "NARROWED_SPARED", "CONCEDED", or "UNFOOTED_L4"; when separate ID CK is graded "UNFOOTED_L4" alongside numbered C<k> links, include "same_as": "C<k>" with both lines quoted or "NONE")`

### Site C (`prompts/panel_prompts.ts:2746`, Final Oversight)

- **BEFORE (current live text):**
  - `for Challenger C<k> (premise number k from [CR3] CHALLENGER'S UNSUPPORTED-L4 PREMISES, not a [DR1] chain index)`
- **PROPOSED AFTER:**
  - `for Challenger C<k> (from the Challenger's declared [DR1] chain when declared, or [DR3] premise number k when no [DR1] chain was declared)`

## 2. Locked Upstream Debater Page Lines (Awaiting Separate Operator Approval)

- **`WALL-19081` Point 5 (Oracle as Challenger, Round 3):**
  `"Where a premise names your last chain link or CK, open your answer to it with your keystone line, word for word. Drop no limb of it, and show the link from each lower layer to it."`
- **`WALL-19088` Point 6a/6b (Defender Round 3 premise duty & KEYSTONE NOT CHALLENGED handling):** held for operator sign-off alongside the standing-labels package.
