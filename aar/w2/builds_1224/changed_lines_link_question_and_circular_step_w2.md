# Changed lines of the two builds, each beside its approved item (W2, 12-24)
Line numbers are those of the new file in vercel-dashboard/engine. The other copy is byte-identical (sync check). Base of both: live 6ec7bebc9.

## A. Link question, c7ae07299. Switch CLASS2_LINK_QUESTION_ENABLED, OFF
Items: words git 2fb8771a2 (sections 1 to 5), Wall 17985 7(b), 18060 limits a) to c), 18120 F1 and F2, 18121 (block not found).

core/bad_testimony_dashboard.ts
| New lines | What | Item | Acts with the switch OFF |
|---|---|---|---|
| 4, 26-27 | imports | needed by the lines below | no |
| 298-321 | system prompt of the call | 2fb8771a2 section 1 | no |
| 322-386 | bad testimony rule and response prompt | 2fb8771a2 section 5 | no, live text returned |
| 890, 1068-1082, 1098-1099, 1190-1192, 6086-6087 | types only | 17985 7(b) | no |
| 1540-1549 | response prompt chosen by the switch | section 5 | no |
| 3600-3621 | NOT LAID lines are left out one by one before [L1], [L2] and [L3] are counted | 18060 limit a), 18066 item 3, 18071 item 1 (g) | YES |
| 4735-4756, 5877-5895 | held and cleared steps printed on the page and in the transcript | 18060 limit b), 18120 F1 | no |
| 8259-8274 | cure of such an entry needs a later quoted line | 18060 limit c) | acts only on an entry made by the call, so no |
| 8667-8676, 8737, 8789 | heading of the open entries, debaters rule text | section 5 | no |
| 12052-12596 | request, reading of the reply, checks, entry, display | sections 2 and 3, 18120 F1 and F2, 18121 | no |

orchestrator/stages_dashboard.ts
| 3 to 91 (imports), 1807-2088 | the call itself, one send-back | sections 1 to 4 | no, returns at once |
| 1562, 2221, 2334, 2841, 2946, 3117, 3170 | stored results carried from step to step | 17985 7(b) | no, nothing stored |
| 3391-3452, 3617-3667 | the call placed after the second reader's step | 17985 7(b) | no |

prompts/panel_prompts.ts: 38, 1711, 1788, 2078, 2284: the bad testimony rule taken through the switch (section 5). Not with the switch OFF.

## B. Circular step draft 5, d0c710cd0. Switch CIRCULAR_STEP_DRAFT5_ENABLED, OFF
Items: words git 97926f155 (sections 2, 3, 3A, 3B, 4), word forms Wall 18073 and 18083.

core/morph_decoder.ts: new file, word forms in plain words (section 3A). Called only with the switch ON.

core/bad_testimony_dashboard.ts
| New lines | What | Item | Acts with the switch OFF |
|---|---|---|---|
| 28, 1060-1069, 1078-1080, 1157-1161, 2787, 3323-3328 | import and types | sections 3A and 4 | no |
| 221-303 | switch and the sentences of the three prompts | sections 2, 3, 3A, 3B, 4 | no |
| 1530-1540 | prompts chosen by the switch | the same | no, live prompts returned |
| 3086-3317 | which words need a form, the form lines, reading of link_steps | 3A and 4 | not called |
| 3381-3421 | form lines added to the sheet | 3A | same text as live |
| 6138-6187 | form lines and link_steps in the transcript | 3A and 4 | nothing stored, nothing printed |

orchestrator/stages_dashboard.ts
| 20 to 99 | imports | - | no |
| 131-157, 165-271 | the shared word lookup, rewritten so that it also fetches forms | 3A | same result as live, 39 of 39 |
| all other changed lines, 1447 to 2956 | form lines and link_steps carried from step to step | 3A and 4 | no |
