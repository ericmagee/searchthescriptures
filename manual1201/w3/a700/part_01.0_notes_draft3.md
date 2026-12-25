ASK 700, PART 01.0 (What the engine is), NOTES TO DRAFT 3

SOURCES
- Baseline: version 242, md5 931cb49d04173fae08926b9cf1ba5213, 961 characters.
- Live: version 384, md5 d0a96a02bf6b870bf4e3aa37c91edd29, 1491 characters. The handoff draft is identical to live.
- Draft 1: 1502 characters, md5 488364a6014ec694df65f2bb026ad6e8.

WHAT CHANGES AGAINST LIVE (five replacements, all from W4's read, Wall 12997)
1. "all seven provider families (anthropic, openai, gemini, grok, mimo, deepseek, openrouter)" becomes "nine provider families (anthropic, openai, gemini, grok, mimo, openrouter, deepseek, qwen, meta)".
2. ODV1 Direct LLM Call: 11 nodes becomes 13.
3. WALL-2024 Panel Judge Call: 13 nodes becomes 15.
4. ODV1 Cure Call: 13 nodes becomes 15.
5. WALL-2024 Early Alternate: 13 nodes becomes 15.
Unchanged and confirmed by W4 (Wall 12997): main flow 495 nodes; ODV1 Alternate Pass 162 nodes; five active sub-workflows.

BASELINE SENTENCES
- "Two sub-workflows serve it: WALL-2024 Panel Judge Call ... and ODV1 Cure Call ..." is not kept as worded: five sub-workflows now serve the engine, and both named ones are in the new list with the same section pointers.
- Every other baseline sentence stands word for word in the draft.

NEW RULES AND THEIR SOURCE
- Five sub-workflows and direct provider calls: Revision 13. qwen and meta: Revision 14.

CHANGES IN DRAFT 2 (W4, Wall 13015)
6. "Wait handles live runs sequentially and persists each row through Supabase RPCs (section 11)." becomes "Each run's row is saved through Supabase RPCs (section 11)." Reason: no node named Wait serializes runs (the only Wait node is the 15 second Panel Judges Wait); whether the n8n instance runs executions one at a time is NOT CHECKED and is not stated; the persistence half is true (Build Save Body, then the record RPCs).
7. ODV1 Alternate Pass: "Round 2 alternate path and Panel Reserve fallback" becomes "the second and later alternate passes". Reason: main calls it at Alternate Pass Call on the Second Alternate path; the reserve has its own nodes in main.
Confirmed: all five ids, the webhook path, the Error Handler id (W4, Wall 13015); log_debate_error inserts into debate_errors (function body read by W3 from the database, 18:5x CST 12-01).
Draft 2: 1456 characters, md5 8ebe28873d403c25abfbe9f8ab51e8c8. Draft 1 was 488364a6014ec694df65f2bb026ad6e8.

CHANGE IN DRAFT 3 (W4, Wall 13023): the Alternate Pass child holds three reserve nodes (Reserve Build, Panel Reserve openrouter, Panel Reserve direct), so the phrase becomes "the second and later alternate passes; it holds its own panel reserve nodes: Reserve Build, Panel Reserve openrouter, Panel Reserve direct". W4's suggested "each with its own panel reserve fallback" is not used: how the reserve is reached inside the child was not traced, so the part states only that the nodes are there. Draft 3: 1557 characters, md5 6cc2d7abd19d81a35cd145f34ff6b04a. Draft 2 was 8ebe28873d403c25abfbe9f8ab51e8c8.
