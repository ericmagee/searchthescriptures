# Revisions 33 and 34 manual upkeep, W1 draft 2

Replaces draft 1 (42a645f2) after W3 Wall 13929 F1: the N4 entry says what the code shows (foot() caught the throw; footLocal gave the read).

Source: live main 03f82822 (W4 readback MATCH Wall 13928); package AG commit 2a215cb8, stacked v2 (team PASS Wall 13924; W1 grade Wall 13923). Revision 34 is N4 only; its Item 2 was dropped by the operator's ruling "Keep 372: counts UNEXHIBITED" (09:35 CST 2026-12-03, Wall 13921), so the judge rule in §9 does not change.

| Part | Base | Result |
|---|---|---|
| 06.0 | v480 db0e40709541101e6663d2b70572994c 25,639 | 99c15374e0d5161984292ab3fb082dc8 26,052 |
| 08.0 | v445 5797afe5401dba4dd5c249cff40c3155 50,098 | c9ca93ed805a160da4b038fd3f3d0a23 50,613 |
| 09.1 | v473 91dd5e11cdd89c8babe4542e30737eeb 59,417 | da8dc34add73ac6bdb6298a696d325f7 62,252 |

Each OUT text occurs once in its part.

## Pair 1 (part 06.0)

OUT:

  - Size: D4 Build 55,165 to 55,213 characters. Status: live and UNEXERCISED until a run.

IN:

  - Size: D4 Build 55,165 to 55,213 characters. Status: live and UNEXERCISED until a run.
  - FROM ROUNDS 1 TO 3 (Revision 33, N3): in the same Oracle-only text, the layer lines read "[L1] another verse of its chapter (from rounds 1 to 3)" and "[L3] a verse of another passage (from rounds 1 to 3)", so the layer form no longer asks for a verse that NO NEW VERSES IN CLOSE forbids. Size: D4 Build 55,213 to 56,004 with the Revision 33 numbering lines (§8, §9). Status: live and UNEXERCISED until a run.

## Pair 2 (part 08.0)

OUT:

Both closes keep the D numbers of the DECLARED CHAIN in [CR1] and the C numbers of the [DR3] LINK blocks; a numbering made in a close does not govern.

IN:

Both closes keep the D numbers of the DECLARED CHAIN in [CR1] and the C numbers of the [DR3] LINK blocks; a numbering made in a close does not govern. From Revision 33 the challenger's close may instead keep the C numbers of its own [DR1] DECLARED CHAIN, where it declared one; the close prompts say so (C4 Build lists both sets, YOUR C NUMBERS and YOUR ROUND 1 DECLARED CHAIN C NUMBERS; D4 Build tells the defender that the challenger also declared C1 to Cn in [DR1]). The judges still grade C numbers by the [DR3] LINK blocks; where the close follows [DR1] numbers that differ from the [DR3] order, the system gives them the map (§9, CLOSE-ROUND NUMBERING CHECK).

## Pair 3 (part 09.1)

OUT:

  - CLOSE-ROUND NUMBERING CHECK: a close that states a numbering of its own, names a D or C number above the declared ones, or gives a D or C label to a block whose wording and verses match another declared link or [DR3] block better than its own.

IN:

  - CLOSE-ROUND NUMBERING CHECK: a close that states a numbering of its own, names a D or C number above the declared ones, or gives a D or C label to a block whose wording and verses match another declared link or [DR3] block better than its own.
    - TWO C SCHEMES (Revision 33; C4P declared, dlinks, clinks and renum in Build Synthesis, Build Independent Verdict, Build Save Body, Panel Build, Format Markdown, D4 Build, D4 Extract, C4 Build, C4 Extract and the Shared Library entries X2 C4B, C4G and D4B Extract): the challenger's [DR1] DECLARED CHAIN is read as C links (clinks, the [DR1] round read by dlinks); a [CR1] line is read only with a D or bare number, a [DR1] line only with a C or bare number; both normalize CRLF and carry a link on across its [L1] to [L4] lines. On the challenger's close, a C label counts as mislabeled only when it fits neither the [DR3] LINK blocks nor the [DR1] DECLARED CHAIN (with any [DR3] block above the highest [DR1] number). A C number counts as above the declared ones only above the larger of the two counts.
    - THE MAP: when the challenger's close fits the [DR1] numbers and not the [DR3] order, the check lists no violation and the judges' prompts (Panel Build, Build Independent Verdict, Build Synthesis, Format Markdown) carry "[CLOSE-ROUND NUMBERING MAP -- computed by the system, not by a model: [DR4] numbers its C links by [DR1] DECLARED CHAIN rather than [DR3] LINK order (<map>). Grade C1..Cm by the [DR3] LINK blocks using this mapping; not a numbering violation.]"; Build Save Body writes it as an informational AUDIT v25 line, with no REVIEW THIS ROW. The map pairs come from the same word and verse score as the mislabel test.
    - Why: in run 44610 the challenger's close numbered by its [DR1] chain; the live check called close C4 (Matthew 1:20) mislabeled, while [DR1] C4 is Matthew 1:20 and [DR3] LINK 3 carries it (AAR item 3; Walls 13919, 13923). Revision 33 v1 removed the note without a map (W1 F1, Wall 13919); v2 adds the map.
    - Shown offline (W1 replay, Wall 13923, 45 stored runs, both sides): the D side is unchanged on all 45; on the C side two runs change, each from one mislabel line to a map: 44610 "C4 = [DR1] C4 = [DR3] LINK 3" (true by its verses) and 43362 "C5 = [DR1] C5 = [DR3] LINK 2" (by word score only; no [DR3] block cites Luke 3:23). Status: live and UNEXERCISED until a run.
  - LIBRARY LINES FOR THE LAYER READER IN THE SEND-BACK RECORDS (Revision 34, N4; Shared Library MAP entries Send Back Record, Alt Send Back Record and R2 Alt Send Back Record): each entry now also carries library lines 522, 525, 750 and 752 (DRV_SRC, DRV_TL_STOP, LB_REF, LB_TL), which lbFoot reads. In those three nodes lbFoot is called only through foot(), which catches a throw and falls back to footLocal. Before Revision 34, lbFoot threw "LB_REF is not defined" there, so foot() gave footLocal's layer read every time and no node stopped; from Revision 34 the layer read comes from lbFoot(b,true), with footLocal only as the fallback. No other text changes. Status: live and UNEXERCISED until a run.
