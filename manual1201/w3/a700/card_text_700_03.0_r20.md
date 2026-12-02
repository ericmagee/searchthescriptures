ENGINE MANUAL PART 03.0 (3. Request rules), REVISION 20 UPKEEP: CARD TEXT

Base: part 03.0 version 404, md5 07b107e6a4ababf95469ad429fa43c3a, 7,011 characters.
New: md5 650ce6766d258f367b4590a3438b0c8e, 7,431 characters (file part_03.0_r20_draft1.md).
Reason: Revision 20 (live main 1422ee06) changed Init Seats, Resolve Seats and Accept Build. Five places in part 03.0 no longer say what the engine does. Each OUT text stands exactly once in the part. Nothing else changes.

WHAT CHANGES

1. Rule 2, the enforcer in brackets.
OUT: the enforcer model is luna, §9, or the backup seat `glm` when a model of luna's family debates, THE ENFORCER IS NEVER OF A DEBATER'S FAMILY, §10
IN: the enforcer model is luna, §9, or, when luna cannot enforce, the first of `grok` and then `neon` that can, THE ENFORCER IS NEVER OF A DEBATER'S FAMILY, §10

2. RUN BOOLEANS AND DEFAULTS, `lazy_accept`.
OUT: (`Accept Build` asks only the first three seats of its order at the start, which is seats that are neither moved nor alternates, then JFL-moved seats, then alternates, and leaves the other seats to the Lazy Accept nodes)
IN: (`Accept Build` asks only three seats of its order at the start and leaves the other seats to the Lazy Accept nodes; its order is seats that are neither moved nor alternates, then JFL-moved seats, then alternates, and the three are chosen as the panel is: first one seat for each family, no seat of family `anthropic`; then, if fewer than three, any other seat not of family `anthropic`; then any seat)

3. Resolve Seats refusals, the luna row.
OUT: the same two for the challenger; a missing ACTIVE `luna` row (the enforcer model, `RS.enforcer`, §9); a panel judge
IN: the same two for the challenger; a panel judge

4. Resolve Seats refusals, the enforcer seat.
OUT: Last, when a model of luna's family debates, Resolve Seats requires the backup enforcer seat's row (`glm`) instead and stops the run when that seat is missing, is of a debating family, or is seated as a judge (THE ENFORCER IS NEVER OF A DEBATER'S FAMILY, §10).
IN: Last, Resolve Seats takes the enforcer seat (`RS.enforcer`, §9) from the chain `luna`, `grok`, `neon`: a seat is passed over when it has no ACTIVE `model_config` row with `api_model` and `max_tokens`, when it has no `family` or its family debates in this debate, or when it runs a debater's model; the first seat not passed over enforces, and `glm` is never in the chain. The run stops when that seat is seated as a judge (panel, reserve or single judge) or when no seat of the chain qualifies (THE ENFORCER IS NEVER OF A DEBATER'S FAMILY, §10).

5. FAMILY SOURCES, last sentence.
OUT: The panel family bar in Init Seats uses a fixed seat-to-family table (`FAM_PANEL`); the family bar in Resolve Seats uses `model_config.family`.
IN: The panel family bar in Init Seats and the family bar in Resolve Seats both use `model_config.family`; Init Seats reads it from the `Accept Models` rows.

SOURCE READ BY W3: the code of Init Seats, Resolve Seats and Accept Build in the graded Revision 20 v3 file (commit dd6dd619, candidate/rev20_panel_diversity/wf_main_rev20_panel_diversity_candidate.json), which W4 read back as equal to live main 1422ee06 (Walls 13663, 13666). NOT READ by W3: the live nodes themselves.
