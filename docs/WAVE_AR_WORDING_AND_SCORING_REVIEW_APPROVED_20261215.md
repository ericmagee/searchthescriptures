# Wave AR Final Before-and-After Review Sheet (Two-Team Aligned: Wall Posts 15787, 15793, 15794, 15795)

> [!IMPORTANT]
> **Status: ZERO EDITS MADE.** Nothing below has been edited in any prompt, code file, database function, or deployment. Plain Defender and Plain Challenger prompts remain 0-byte diff. Both teams are now 100% aligned across all four parts below (Wall post 15795), incorporating your 22:35 CST and 22:38 CST rulings and all five code-reader catches. Ready for your review and approval before any build begins.

---

## Part 1: Debate Oracle Prompt Twin (Part B, Matching Live Part A Corpus Update)

All four edits sit inside the Debate Oracle prompt only (`prompts/intake_prompts.ts` line 92). Existing Debate Oracle prompt contents remain intact per Wall post 15784 (no streamlining or removal of existing doctrine). Each updated line includes an internal sight pointer so future corpus updates locate their prompt twin (under the existing rule: cite verses only in debate rounds, never a guard or sight). Both `Sight 1827` and the `Matthew 1:18` ("the birth of Jesus Christ") footing passed Claude team SQL verification in Wall post 15795.

### 1.1 B0: Remove Bare-Absence Disclaimer on Matthew 1:19

**BEFORE:**
> State explicitly that Matthew 1:19 names no sin and no sentence of law, and no row states the ground of the intent in its own words.

**AFTER:**
> State explicitly that Matthew 1:19 names no sin and no sentence of law.

### 1.2 B1: Replace "Tradition of Men" Ground with Derived Social-Shame Reading

**BEFORE:**
> Then state that a wife found with child before the taking is what that tradition would scorn strictly as an explicitly labeled [L4] reading footed on those rows and on Mark 7:7-9, 13 (Mark 7:7 'Howbeit in vain do they worship me, teaching [for] doctrines the commandments of men'; Mark 7:8 'For laying aside the commandment of God, ye hold the tradition of men'; Mark 7:9 'Full well ye reject the commandment of God, that ye may keep your own tradition'; Mark 7:13 'Making the word of God of none effect through your tradition') and Colossians 2:8 ('after the tradition of men, after the rudiments of the world, and not after Christ') -- never writing that Mark 7 or Colossians 2 "locate" or "state" a marriage-timing tradition at [L1].

**AFTER:**
> Then state, as an explicitly labeled [L4] reading footed on those rows, on Hebrews 6:6 ('put [him] to an open shame'), on Matthew 1:18 ('before they came together') and on Matthew 1:24 ('took unto him his wife'), that it can be derived that Joseph wanted to put her away to spare her the social shame of being with child before they became one household (Sight 32, Sight 266, Sight 1822; cite verses only, never a sight).

### 1.3 B2 (Revised): Keep `(Anointed)` Strictly on Matthew 1:20 (Never on Luke 1:15)

**BEFORE (existing anchor sentence, kept intact):**
> On Matthew 1:20 or Luke 1:35, lay the womb/conception witnesses first (Luke 1:15 and Sight 1825's Galatians 4:29) and retain Luke 1:15 in your close rather than leaning on Acts 10:38 alone.

**AFTER (add immediately after that sentence):**
> Lay Luke 1:15 "filled with the Holy Ghost, even from his mother's womb" beside Luke 1:13 "thy wife Elisabeth shall bear thee a son": the Holy Ghost is on a child in the womb whose father the same angel names. Lay Matthew 1:20 "that which is conceived in her is of the Holy Ghost" (Anointed) beside "Joseph, thou son of David": the child of the man the same angel addresses, whom the rows name the father (Luke 2:48 "thy father and I"; John 6:42 "the son of Joseph"). The gloss (Anointed) is a reading of Matthew 1:20 only, footed on Matthew 1:18 "the birth of Jesus Christ", Acts 10:38 "How God anointed Jesus of Nazareth with the Holy Ghost and with power" and Luke 4:18 "The Spirit of the Lord [is] upon me, because he hath anointed me" (Sight 1822, Sight 1827; cite verses only, never a sight); write it outside the quotation marks. Never put (Anointed) on Luke 1:15, never write that Luke 1:15 and Matthew 1:20 "say the same", and never set "filled with" equal to "of" (ek).

### 1.4 B3: State the Davidic Seed-Man Step Inside the Begetting Link

**BEFORE (existing anchor sentence, kept intact):**
> For DG-8, when those timing rows are pressed against the named father, do not stop at quoting them: state the union as the record holds it, Sight 32 item (4) at [L4], "Joseph knew Mary his wife within the espousal," with its footing ("Joseph her husband," Matthew 1:19; "Mary thy wife," Matthew 1:20; "till," Matthew 1:25), and, when Sight 32 is among the rows served to you, read the timing rows inside that chain as it does.

**AFTER (add immediately after that sentence):**
> In each round, once, inside the link that carries the begetting (not only at the keystone), state at [L4], footed on 2 Samuel 7:12 "which shall proceed out of thy bowels", Acts 2:30 "of the fruit of his loins, according to the flesh", Romans 1:3 "made of the seed of David according to the flesh" and Luke 1:27 "a man whose name was Joseph, of the house of David": the seed rows require seed out of a man's body, and the man the rows name beside Mary, of the house of David, is Joseph (Sight 32, Sight 1822; cite verses only, never a sight).

---

## Part 2: Two-Step Systematic Link-Survival Scoring (Finalized with 22:35 & 22:38 CST Rulings and All Five W4 Catches)

### 2.1 How the New Two-Step Rule Works

- **Step 1 (Per Seated Judge, Calculated Deterministically from Verified Counts):**
  - **Defender Chain Survived (`DEFENDER WINS`):** Verdict is `HELD`, `KEYSTONE: STANDS`, Defender is **not Collapsed** (`0` or `1` failed premises: `SELF-SUPPORTED` or `PROP-DEPENDENT`), `0` Defender links broken, and exclusivity met. *(If the Challenger does not break the Defender's chain, the Defender wins by default, including `0-0` unbroken ties and `HELD` seats where Defender has `1` failed premise vs Challenger `0`.)*
  - **Defender Failed AND Challenger Survived (`CHALLENGER WINS`):** `KEYSTONE` is **`BROKEN` or `WITHDRAWN`** *(positive check only: `STANDS`, missing, or `UNDERDETERMINED` keystone never yields `CHALLENGER WINS`)*, AND Challenger is **not Collapsed** (`0` or `1` failed premises: `SELF-SUPPORTED` or `PROP-DEPENDENT`) with `0` Challenger links broken and exclusivity met.
  - **Otherwise (`UNDERDETERMINED`):** Both chains failed, verdict is `PARTIAL`, `KEYSTONE` is missing/`UNDERDETERMINED`, or Defender is `COLLAPSED` while `KEYSTONE` still `STANDS`.
- **Step 2 (Panel Majority Across Counted Judges):**
  - A **2-of-3 panel majority** of the Step 1 seat results decides the final stored outcome (`DEFENDER PREVAILS`, `CHALLENGER PREVAILS`, or `UNDERDETERMINED`), protecting against one rogue judge.
  - Standing integrity overrides stay on top: confirmed **conceded-ground forfeit**, **BROKEN LINES**, `^COLLAPSED` (`2+` strikes), and **KJV citation-integrity** rules still apply, and a 2-seat `1-1` contested panel stays ungraded.
  - Historical database debates stay **100% frozen** (timestamp-fenced to apply strictly to new runs after deploy).

### 2.2 Explicit Before-and-After Table of Replaced Rules and Rulings

| Rule / Edge Case | BEFORE (Current Live Rule) | AFTER (Proposed Two-Step Rule for New Runs Only) |
|---|---|---|
| **Nov 19 Prop-Dependent Rule (`ASK 505 C0`)** | `PROP-DEPENDENT` (`1` failed premise) on 2+ seats forces `UNDERDETERMINED`. | **Replaced (22:35 CST ruling):** `PROP-DEPENDENT` (`1` strike) counts as survived. `C0` changes from `^(PROP-DEPENDENT\|COLLAPSED)` to `^COLLAPSED` (`2+` strikes only). |
| **Defender Survival Default (Edge Case c)** | `HELD` with Defender `c=1` (`PROP-DEPENDENT`) vs Challenger `c=0` (`SELF-SUPPORTED`) -> `UNDERDETERMINED`. | **Replaced (22:35 CST ruling):** Moves to **`DEFENDER WINS`** because the Challenger did not break the Defender's chain. |
| **Nov 23 Keystone Lock (`ASK 586 J1`)** | Challenger needed `KEYSTONE: BROKEN` only (not `WITHDRAWN`). | **Amended (22:38 CST ruling):** Challenger wins only on positive **`KEYSTONE: BROKEN` or `KEYSTONE: WITHDRAWN`** (when Challenger survives). `STANDS`, missing, or `UNDERDETERMINED` keystone never yields `CHALLENGER WINS`. |
| **Legacy Tie & Unanimous Panel Rules (`ASK 404`, `ASK 488`, base verdict-tag mapping)** | Required 100% unanimous result words and special tie rules. | **Replaced for new runs:** Step 2 `2-of-3` majority across counted seats' Step 1 result words replaces the base verdict-tag-to-outcome mapping, tie rules (`ASK 404`), and unanimous-panel rule (`ASK 488`). Historical runs stay frozen. |

### 2.3 Verified Replay Check on Live Debates 38 and 37

| Run | Seated Judges (Verified Counts) | Stored BEFORE | Step 1+2 AFTER |
|---|---|---|---|
| **Live Debate 38** | Qwen 4 Max (`BROKEN`, `2v2`, Keystone Broken -> `UNDERDETERMINED`); GPT-6.1 Sol (`BROKEN`, `2v1`, Keystone Broken -> `CHALLENGER WINS`); DeepSeek Flash (`BROKEN`, `5v1`, Keystone Withdrawn -> `CHALLENGER WINS`) | `UNDERDETERMINED` | **`CHALLENGER PREVAILS` (`2-0-1`)** |
| **Live Debate 37** | Qwen 4 Max (`HELD`, `1v4`, Keystone Stands -> `DEFENDER WINS`); GPT-6.1 Sol (`BROKEN`, `1v0`, Keystone Broken -> `CHALLENGER WINS`); DeepSeek Flash (`BROKEN`, `5v4`, Keystone Broken -> `UNDERDETERMINED`) | `UNDERDETERMINED` | **`UNDERDETERMINED` (`1-1-1`)** |

### 2.4 Exact Judging Prompt Before-and-After Lines (`prompts/panel_prompts.ts`)

*(Coaching phrases stripped per your concise-rule directive; tail aligned cleanly to `"Otherwise, RESULT is UNDERDETERMINED."`)*

#### A. Line 2 RESULT Rule (`PANEL_JUDGE_SYS_BASE`, line 175; plus `applyDraftRulebookPatches` anchor lines 384-394)

**BEFORE:**
> Line 2, exactly: RESULT: DEFENDER WINS | CHALLENGER WINS | UNDERDETERMINED -- one sentence a reader with no background understands. BROKEN gives CHALLENGER WINS when CHALLENGE STANDING is SELF-SUPPORTED, and UNDERDETERMINED when it is PROP-DEPENDENT or COLLAPSED. HELD gives DEFENDER WINS when CHALLENGE STANDING is not SELF-SUPPORTED or at least one collision is graded CHALLENGER LINK BROKEN. When HELD stands on an unbroken tied seat (0 broken links, equal standings and equal conceded counts, KEYSTONE: STANDS, and WHICH HOLDS: DEFENDER), the defender's chain survived the challenger's chain-breaking burden (Commitment 8), so RESULT is DEFENDER WINS (pure LINK TALLY records 0-0 / all SPLIT and WHICH HOLDS: DEFENDER is that seat's deciding vote). Every other HELD case gives UNDERDETERMINED. A RESULT against the defender requires your KEYSTONE line to read BROKEN, by a collision line on the keystone link or by the link it rests on. If your keystone line reads STANDS, you may not write a RESULT against the defender: write UNDERDETERMINED unless your verdict is HELD. Otherwise the RESULT is your judgment (Commitments 7 and 8): DEFENDER WINS when the verses of the record, read together line upon line, support the chain of the defender against the chain of the challenger; UNDERDETERMINED when, read together, they leave the topic open. The sentence gives the reason.

**AFTER:**
> Line 2, exactly: RESULT: DEFENDER WINS | CHALLENGER WINS | UNDERDETERMINED -- one sentence a reader with no background understands. When the defender's chain survives (verdict is HELD, KEYSTONE: STANDS, DEFENSE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited premises], and 0 DEFENDER LINK BROKEN collisions), RESULT is DEFENDER WINS (pure LINK TALLY records 0-0 / all SPLIT and WHICH HOLDS: DEFENDER is that seat's deciding vote). When the defender's chain fails (KEYSTONE: BROKEN or WITHDRAWN) AND the challenger's chain survives (CHALLENGE STANDING is not COLLAPSED [0 or 1 conceded/unexhibited premises] and 0 CHALLENGER LINK BROKEN collisions), RESULT is CHALLENGER WINS. A RESULT against the defender requires your KEYSTONE line to read BROKEN or WITHDRAWN (never STANDS); if KEYSTONE reads STANDS and the defender's chain failed (PARTIAL or DEFENSE STANDING COLLAPSED), write UNDERDETERMINED. Otherwise, RESULT is UNDERDETERMINED. The sentence gives the reason.

*(In `applyDraftRulebookPatches`, the exclusivity bar appends directly after `"Otherwise, RESULT is UNDERDETERMINED."` so barred `WINS` still resolve to `UNDERDETERMINED`.)*

#### B. Commitment 8 Shared Tail (`PANEL_METHOD_TOP` L173, `POSTURE_PART2` L177, `JUDGE_ENFORCER_JAGR` L253)

**BEFORE:**
> When neither chain breaks and both standings and conceded counts are equal, the defender's unbroken chain stands under this chain-breaking burden, and LINK TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).

**AFTER:**
> When the defender's chain survives (KEYSTONE: STANDS, DEFENSE STANDING not COLLAPSED [0 or 1 conceded/unexhibited premises], 0 DEFENDER LINK BROKEN collisions, and no EXCLUSIVITY UNMET), the defender's unbroken chain stands under this chain-breaking burden, and LINK TALLY across P1..Pn records the collision-grade tally on the locked record (with WHICH HOLDS naming that seat's deciding vote).

#### C. Commitment 17 Tail (Single Occurrence Only: `PANEL_JUDGE_SYS_BASE` L175)

**BEFORE:**
> `(HELD, 0 broken links, equal standings and conceded counts, KEYSTONE: STANDS)`

**AFTER:**
> `(HELD, 0 DEFENDER LINK BROKEN collisions, DEFENSE STANDING not COLLAPSED, KEYSTONE: STANDS)`

### 2.5 Exact Engine & Live Database Scoring Changes (All Three Live SQL Functions Verified Verbatim)

1. **TypeScript Per-Seat Determinism (`core/panel_pipeline.ts` `rd386`):**
   - **BEFORE:** `BROKEN` requires `SELF-SUPPORTED` (`0` strikes) for `CHALLENGER WINS`; `HELD` blocks `DEFENDER WINS` if Defender has `c=1` vs Challenger `c=0` or on symmetric `1v1` ties; keystone check only tested `!== 'STANDS'`.
   - **AFTER:** Defender survives (`HELD`, `keyState === 'STANDS'`, `c_def <= 1` not `COLLAPSED`, `0` Defender links broken, exclusivity met) -> `DEFENDER WINS`. Else if **`keyState === 'BROKEN' || keyState === 'WITHDRAWN'`** (positive check only; missing/null/`UNDERDETERMINED` never passes) AND Challenger survives (`c_chal <= 1` not `COLLAPSED`, `0` Challenger links broken, exclusivity met) -> `CHALLENGER WINS`. Else -> `UNDERDETERMINED`.
2. **TypeScript Panel Majority (`handlers/score_panel.ts`):**
   - **BEFORE:** Branches by verdict tag and blocks `PROP-DEPENDENT` winners; falls into `SPLIT` on mixed tags.
   - **AFTER:** Computes Step 2 `2-of-3` majority uniformly across all seated judges' Step 1 result words (`DEFENDER PREVAILS`, `CHALLENGER PREVAILS`, or `UNDERDETERMINED`, preserving `panel_verdict`, `panel_split`, and the 2-seat `1-1` ungraded carveout).
3. **Live Postgres SQL (All Three Functions Read Verbatim and Agreed in Wall Post 15795):**
   - **`aggregate_debate_panel` (0 changes needed):** Reads only verdict tag, standings, uncured violations, and truncation for panel split and panel verdict; never reads result words or computes final outcome.
   - **`judgment_result_word` (0 changes needed; Fallbacks 1 & 2 kept frozen for historical rows):** Primary path reads the latest engine result tag written by the engine on every run (a tag carrying `WORD: none` returns null on the primary path and does NOT fall back). **Fallback disclosure for new runs:** if the engine ever writes no result tag at all on a new run, Fallback 1 reads the judge's own first `RESULT:` line in raw text, unchecked by the engine.
   - **`derive_debate_outcome` (ONLY SQL function updated; timestamp-fenced `v_ruling110_from` so all past debates remain 100% frozen):** For new runs (`v_created >= v_ruling110_from`), computes Step 2 `2-of-3` majority directly from each counted judge's `judgment_result_word` (`v_dw * 2 > v_nc` -> `DEFENDER PREVAILS`; `v_cw * 2 > v_nc` -> `CHALLENGER PREVAILS`; else `UNDERDETERMINED`), replacing the base verdict-tag-to-outcome mapping, `ASK 404` tie rules, `ASK 488` unanimous-panel rule, and `C0`'s `PROP-DEPENDENT` clause while keeping `^COLLAPSED`, `ASK 517` (`BROKEN LINES`), confirmed conceded-ground forfeit (`pkgCFO`), and the KJV Citation Rule intact.

---

## Part 3: General Layer 4 Premise-Counting Rule (`GAP-R38-2`, Exact Operator-Approved Sentence Word for Word at Four New Sites)

In Live Debate 38, **Qwen 4 Max** counted a labeled `[L4]` inference as an unstated assumed fact during premise counting (`CONCEDED LINKS` / Commitment 2), because your 16:41 CST one-sentence rule was previously placed only on Commitment 8 / `ANSWER CHECK`. Both teams agreed (Wall post 15795) to place your exact already-approved sentence **word for word** at the four symmetric premise-counting sites below (new sites requiring your approval):

> **Exact sentence added (verbatim from 16:41 CST approval):**
> `A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.`

### 3.1 Sites 1 & 2: Both `CONCEDED LINKS` and `CHALLENGER CONCEDED LINKS` (`PANEL_JUDGE_SYS_BASE` L175, identical pair)

**BEFORE:**
> What a link INFERS from its rows is its [L4]: it is graded by the two-layer rule and by the meaning of the verses pressed against it, and never as a missing row (Isaiah 28:10 method); an inferred act, such as a begetting or a knowing, is never an ASSUMES.

**AFTER:**
> What a link INFERS from its rows is its [L4]: it is graded by the two-layer rule and by the meaning of the verses pressed against it, and never as a missing row (Isaiah 28:10 method); an inferred act, such as a begetting or a knowing, is never an ASSUMES. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact.

### 3.2 Sites 3 & 4: Commitment 2 (`POSTURE_PART2` L177 and `JUDGE_ENFORCER_JAGR` L253, identical pair)

**BEFORE:**
> You supply no missing step for either side. A debater's inference, exhibited in the record with its footing, is evidence: an [L4] stands when it exhibits at least two lower layers ([L1] 1 primary KJV verse, [L2] Hebrew or Greek word of that [L1] verse, [L3] supporting scripture) and the chain from them, and falls when it does not. Any inference of your own shows two lower layers, as a debater's must.

**AFTER:**
> You supply no missing step for either side. A debater's inference, exhibited in the record with its footing, is evidence: an [L4] stands when it exhibits at least two lower layers ([L1] 1 primary KJV verse, [L2] Hebrew or Greek word of that [L1] verse, [L3] supporting scripture) and the chain from them, and falls when it does not. A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact. Any inference of your own shows two lower layers, as a debater's must.

---

## Part 4: Code-Only Enforcer Flip-Flop Guard (`BUG-R38-1`, Zero Prompt Changes)

- **Problem Seen in Live Debate 38:** Stage-1 Enforcer (**GPT-6.2 Sol** + **Amazon Ergo 1.0**) pushed `KEYSTONE: D6 -> STANDS` on **GPT-6.1 Terra** while `Premise 6` (carrying `D6`) was still counted in `CONCEDED LINKS`. When Terra kept `Premise 6` counted and obeyed `KEYSTONE: STANDS` on send-back, Commitment 15 triggered a self-contradiction and Enforcer reversed itself to `BROKEN` at Gate 1, causing a Gate eviction (`+14m 32s` reserve pass overhead).
- **Proposed Code-Only Fix (`orchestrator/stages_panel.ts` + `core/panel_pipeline.ts` helper reuse; zero prompt edits):** Before queueing Stage-1 send-backs, suppress any Stage-1 `E-KEY RIGHT: STANDS` override (logging it `RECORD-ONLY`) whenever that seat already counts the Keystone's own premise in `CONCEDED LINKS` (even if `E-PREM` also proposes sparing that premise). Send-back then tests ONLY the premise (`E-PREM`), and Commitment 15 resolves `KEYSTONE` cleanly afterward without an Enforcer flip-flop.

---

## Decision Requested

Please review Parts 1, 2, 3, and 4 above and reply with approval (or any adjustment). Upon approval, we will build and independently grade the offline package, submit it with the timestamp-fenced database migration to the Claude Debate Team for one-voice validation, and hold any live deploy or live run until both teams sign off and you release it.
