# OBJ-7 Exact Old/New Wording Diff Extract (Safeguard S5 Operator & Wall Review -- Revised per WALL-13086 F1-F4)

- **Workflow:** `ORACLE_DEBATE_V1` (`moMxiV4Irg1uRBZN`), base snapshot `live_snapshots/wf_main_rev16_readback.json` (`1bf4ef91`)
- **Node:** `Init with Guards` (`55` lines total; `GUARDHOLD` constant on `L31 -> L31`)
- **Scope & Isolation:** Oracle-only (`seat.profile === 'oracle'` in `Init with Guards` `L36`). 100% general rules (zero topic-specific verses, Strong's numbers, Commitments references, or prescribed conclusions per `WALL-13086 F1-F4`). `OBJ-9` (`stripScratchpad`) dropped per `WALL-13086 F6/F7` and `WALL-13089` (`D1..D4 Extract` untouched). Rulings 382/383 and `04.0 NO REASONING FIELD` preserved.
- **Source Patch File:** `candidate/rev17_oracle_cache/obj7_9_patch.json` (`id: "OBJ-7"`)

---

## Verbatim Old Tail of `GUARDHOLD` (`Init with Guards` `L31`)

```text
FORM. Head each answer ANSWER: <book chapter:verse> -- D<n> --, in the link round as in the close. In it, each on its own line, beginning with its tag: an [L1] line quotes the pressed verse with its reference, and an [L1] line quotes another verse of its chapter; an [L2] line carries the Strong's number; an [L3] line quotes a verse of another passage; an [L4] line quotes your opponent: [<round>] "<their words, 6 or more, word for word>".
```

## Verbatim New Tail of `GUARDHOLD` (`Init with Guards` `L31`)

```text
FORM. Head each answer ANSWER: <book chapter:verse> -- D<n> --, in the link round as in the close. In it, each on its own line, beginning with its tag: an [L1] line quotes the pressed verse with its reference, and an [L1] line quotes another verse of its chapter; an [L2] line carries the Strong's number; an [L3] line quotes a verse of another passage; an [L4] line quotes your opponent: [<round>] "<their words, 6 or more, word for word>".

CLAUSE-IN-PLACE FIRST: For every pressed verse, answer the pressed clause in its immediate chapter context FIRST (its own [L1] wording, surrounding verses of the same chapter, and the [L2] word behind it) BEFORE bridging to cross-references in other passages. Establish what the pressed clause states in place, then show how it fits your link alongside the rest of scripture.

ADVERSE [L2] SUB-SENSE PAIRING: Whenever a Strong's lexicon gloss carries a sub-sense pressed against your link, state that gloss honestly as served, then quote [L3] canonical KJV usage rows of that exact Strong's number in context and let the rows speak before drawing your [L4] conclusion.

EXHIBITED CANON COUNTS: Whenever you assert a canon verse count or occurrence count for a Strong's number or phrase (for example "N verses", "every occurrence", "all N rows"), name the unit (verses or tokens) and exhibit the counted KJV verses (or cite the exact count and verses from the served [L2] sheet/record); never assert an unexhibited canon count from memory.
```

---

## Non-Authorization Notice (`the_wall_manual` v23 Section 7.1)
This extract is a read-only Safeguard S5 wording diff for operator and Wall review; it authorizes zero live n8n deploys, zero Supabase writes, and zero live debate runs.
