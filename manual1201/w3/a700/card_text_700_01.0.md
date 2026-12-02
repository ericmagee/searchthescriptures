ASK 700, ENGINE MANUAL REPAIR. CARD TEXT FOR PART 01.0 (What the engine is).

Asked: approve writing the NEW TEXT below as part 01.0 of the engine manual, in place of the LIVE TEXT below.
Graded by W1 (Wall 13017, 13020; draft 3 confirmation pending). Every engine-fact sentence checked against the live engine 1bf4ef91 by W4 (Wall 12997, 13015, 13023).
Live part: version 384, 1,491 characters, md5 d0a96a02bf6b870bf4e3aa37c91edd29. New text: 1,557 characters, md5 6cc2d7abd19d81a35cd145f34ff6b04a.

WHAT CHANGES, IN PLAIN WORDS
- "all seven provider families" becomes nine: qwen and meta added (Revision 14).
- Node counts of four sub-workflows corrected: Direct 11 to 13; Panel Judge 13 to 15; Cure 13 to 15; Early Alternate 13 to 15.
- "Wait handles live runs sequentially" removed because false (the only Wait node is a 15 second wait for the panel judges); "Each run's row is saved through Supabase RPCs" kept.
- ODV1 Alternate Pass described as "the second and later alternate passes; it holds its own panel reserve nodes" in place of "Round 2 alternate path and Panel Reserve fallback" (the main flow has its own reserve nodes as well).
- Nothing else changes.

===== LIVE TEXT (version 384) =====

## 1. What the engine is
- One n8n main flow, ORACLE_DEBATE_V1 (ODV1), workflow `moMxiV4Irg1uRBZN` (495 nodes), on the n8n host and Supabase project in the register (`operational_doc §11`, Quick reference). Its error workflow is the Error Handler `v02XXRlIhoHzMTjJ`, which writes `debate_errors`. Production model calls run across all seven provider families (`anthropic`, `openai`, `gemini`, `grok`, `mimo`, `deepseek`, `openrouter`) through five active sub-workflows: `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`, 11 nodes), `WALL-2024 Panel Judge Call` (`Y1VIsNB6KBrs1znP`, webhook `wall2024-panel-judge-call`, 13 nodes, `§10` PARALLEL JUDGES), `ODV1 Cure Call` (`c7366RPLb8vdMQg6`, 13 nodes, `§9` CURE CALLS), `WALL-2024 Early Alternate` (`SX4ZWtgHNs96uBOo`, 13 nodes, `§10`), and `ODV1 Alternate Pass` (`MqQHRl7mQQ0z8QdT`, 162 nodes, Round 2 alternate path and Panel Reserve fallback). Wait handles live runs sequentially and persists each row through Supabase RPCs (`§11`).
- A debate has two debaters and a bench. The DEFENDER holds a declared chain on the topic; the CHALLENGER presses the opposing view and wins only by breaking that chain. A single judge gives a second opinion; a three-seat panel gives the verdict.
- THE FRAMEWORK IS NOT A COMBATANT. Isaiah 28:10 as method, the L1-L4 layer rules and the burden rule are the rules of engagement and bind both debaters and every judge alike.
- Layer tags: [L1] KJV text, [L2] Hebrew or Greek, [L3] cross-reference, [L4] inference.

===== NEW TEXT =====

## 1. What the engine is
- One n8n main flow, ORACLE_DEBATE_V1 (ODV1), workflow `moMxiV4Irg1uRBZN` (495 nodes), on the n8n host and Supabase project in the register (`operational_doc §11`, Quick reference). Its error workflow is the Error Handler `v02XXRlIhoHzMTjJ`, which writes `debate_errors`. Production model calls run across nine provider families (`anthropic`, `openai`, `gemini`, `grok`, `mimo`, `openrouter`, `deepseek`, `qwen`, `meta`) through five active sub-workflows: `ODV1 Direct LLM Call` (`4mskYC013vUJARaE`, 13 nodes), `WALL-2024 Panel Judge Call` (`Y1VIsNB6KBrs1znP`, webhook `wall2024-panel-judge-call`, 15 nodes, `§10` PARALLEL JUDGES), `ODV1 Cure Call` (`c7366RPLb8vdMQg6`, 15 nodes, `§9` CURE CALLS), `WALL-2024 Early Alternate` (`SX4ZWtgHNs96uBOo`, 15 nodes, `§10`), and `ODV1 Alternate Pass` (`MqQHRl7mQQ0z8QdT`, 162 nodes, the second and later alternate passes; it holds its own panel reserve nodes: Reserve Build, Panel Reserve openrouter, Panel Reserve direct). Each run's row is saved through Supabase RPCs (`§11`).
- A debate has two debaters and a bench. The DEFENDER holds a declared chain on the topic; the CHALLENGER presses the opposing view and wins only by breaking that chain. A single judge gives a second opinion; a three-seat panel gives the verdict.
- THE FRAMEWORK IS NOT A COMBATANT. Isaiah 28:10 as method, the L1-L4 layer rules and the burden rule are the rules of engagement and bind both debaters and every judge alike.
- Layer tags: [L1] KJV text, [L2] Hebrew or Greek, [L3] cross-reference, [L4] inference.
