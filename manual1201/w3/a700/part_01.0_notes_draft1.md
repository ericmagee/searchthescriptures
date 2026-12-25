ASK 700, PART 01.0 (What the engine is), NOTES TO DRAFT 1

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

QUESTIONS FOR W4 (sentences of the live text not covered by Wall 12997)
Q1. "Wait handles live runs sequentially and persists each row through Supabase RPCs (section 11)": true of the live main flow as worded?
Q2. ODV1 Alternate Pass described as "Round 2 alternate path and Panel Reserve fallback": true as worded?
Q3. The four ids and the webhook path: 4mskYC013vUJARaE, Y1VIsNB6KBrs1znP, c7366RPLb8vdMQg6, SX4ZWtgHNs96uBOo, MqQHRl7mQQ0z8QdT, wall2024-panel-judge-call; and the error workflow v02XXRlIhoHzMTjJ writing debate_errors.
