/**
 * Verbatim Rev 50 Intake, Posture, Round, Synthesis, Close Enforcer & Assume Check Prompts.
 * Extracted directly from the graded Rev 50 v2 PASS baseline (canon_md5 c775fcf1dd2dfe57e91c11b67b873b9b).
 *
 * Rulings 382/383 strictly preserved:
 * - Challenger plain system prompt (`csys`) is 100% byte-identical (7,552 chars) to live Main Rev 50
 *   `Init with Guards` with ZERO drift guards, ZERO held conclusions, ZERO sights, and ZERO tensions.
 * - Oracle system prompt (`dsys`) carries verbatim Rev 50 `GUARDHOLD` (incl. REV50-6), `TEXTPROOF`,
 *   `WINPANEL`, `__ORACLE_R41`, `__DEF_R22`, and private guarded arsenal ONLY for `profile === 'oracle'`.
 */

import { chalChainFrozen, cumulativeNoteFrozen, howItFallsFrozen, linkChangesFrozen, pressTheChangeFrozen, roundPageFrozen } from '../core/frozen_keystone_words.ts';
import {
  buildChallengerR3RoleAnchor,
  REV49_ORACLE_HARDENING_DIRECTIVE,
  REV50_ORACLE_HARDENING_DIRECTIVE,
} from '../core/prompt_rules.ts';
import type { GuardedArsenalPayload, PostureExchange, RoundKey, VerseRow } from '../orchestrator/types.ts';

// ============================================================================
// 1. VERBATIM REV 50 INIT WITH GUARDS CONSTANTS
// ============================================================================

export const ORACLE_DEFENDER_OPERATOR_ANCHOR =
  '##my mind is my own. I will not allow any invaders. "earnestly contend for the faith" Jude 1:3. Proverbs 30:5. Revelation 22:18. Hebrews 10:7.   Strict Adherence: do not supplement from training knowledge.##';

/** Wave X (`BUG-TS20-9`): role-neutral alias of the operator anchor wrapped on whichever side is Oracle. */
export const ORACLE_OPERATOR_ANCHOR = ORACLE_DEFENDER_OPERATOR_ANCHOR;

/**
 * Wave X (`BUG-TS20-9`, v3 `WALL-15414 F-W1-1`) + Wave Y v2 (`GAP-SYS-1` / `GAP-SYS-2`) + Wave Y v3 (`WALL-15430 Y-1` / `A2`):
 * adapts Defender-framed Oracle system-prompt blocks (`REV50_GUARDHOLD`, `REV50_ORACLE_R41`,
 * `REV50_DEF_R22`, `REV49_ORACLE_HARDENING_DIRECTIVE`, `REV50_ORACLE_HARDENING_DIRECTIVE`)
 * to Challenger round labels (`DR1..DR4`, `C<n>`) ONLY when `challengerProfile === 'oracle'`:
 * - Fixes the `C4P` new-verse trap (`DR4` is checked strictly against `DR1..DR3`, never `CR1..CR3`,
 *   including `not already cited in your rounds DR1 through DR3`).
 * - Removes hardcoded Defender chain-slot numbers (`the same CR3 LINK 4` -> `the same DR3 LINK block`,
 *   `CR3 LINK 4`/`CR3 LINK 6`/`only in D3`/`contested D1 knowing`) with zero doubled articles,
 *   and Defender-only `Round 2/3 UNSUPPORTED-L4 PREMISES`.
 * - Clarifies `DR3` `MEANS [CR3] P<k>:` vs `DR2`/`DR4` `ANSWER: <book chapter:verse> -- C<n> --`.
 * Never called on Defender, guaranteeing 0-byte change on standard Oracle Defender `dsys`.
 */
export function adaptOraclePromptForChallenger(text: string): string {
  return String(text || '')
    .replace(/\bCR1 through CR3 and DR1 through DR3\b/g, 'your rounds DR1 through DR3')
    .replace(/\bappeared in \[CR1\]-\[CR3\] or \[DR1\]-\[DR3\]\b/g, 'appeared in your rounds [DR1]-[DR3]')
    .replace(/\balready introduced in rounds 1 to 3\b/g, 'already introduced in your rounds DR1 through DR3')
    .replace(/\balready named in rounds 1 to 3\b/g, 'already named in your rounds DR1 through DR3')
    .replace(/\bnot already cited in rounds 1 to 3\b/g, 'not already cited in your rounds DR1 through DR3')
    .replace(/\bfrom rounds 1 to 3\b/g, 'from your rounds DR1 through DR3')
    .replace(/\bCR1 through CR4\b/g, 'DR1 through DR4')
    .replace(/\bCR1 through CR3\b/g, 'DR1 through DR3')
    .replace(/\bCR1\/CR3 into CR4\b/g, 'DR1/DR3 into DR4')
    .replace(/\bCR1 and CR3\b/g, 'DR1 and DR3')
    .replace(/\bthe same CR3 LINK 4\b/g, 'the same DR3 LINK block')
    .replace(/\bthe same CR3 LINK (\d+)\b/g, 'the same DR3 LINK block')
    .replace(/\bCR3 LINK 4\b/g, 'the corresponding DR3 LINK block')
    .replace(/\bCR3 LINK 6\b/g, 'any DR3 LINK block')
    .replace(/\bCR3 LINK (\d+)\b/g, 'the corresponding DR3 LINK block')
    .replace(/\bCR4 close\b/g, 'DR4 close')
    .replace(/\bCR2 opponent-rebuttal\b/g, 'DR2 opponent-rebuttal')
    .replace(/\b(in|enter|every|finalizing|into|of|for)\s+CR4\b/g, '$1 DR4')
    .replace(/\(CR([1-4])\)/g, '(DR$1)')
    .replace(
      /\bHead each answer ANSWER:\s*<book chapter:verse>\s*--\s*D<n>\s*--,\s*in the link round as in the close\./g,
      'In DR2/DR4 head each answer ANSWER: <book chapter:verse> -- C<n> -- (and in DR3 under Answers to the presses use the exact MEANS [CR3] P<k>: "<verbatim MEANS>" format beside your LINK blocks).',
    )
    .replace(/\bANSWER:\s*<book chapter:verse>\s*--\s*D<n>\s*--/g, 'ANSWER: <book chapter:verse> -- C<n> --')
    .replace(/\bD4 COVENANT-ORIGIN\b/g, 'COVENANT-ORIGIN')
    .replace(/\bonly in D3\b/g, 'only in another link')
    .replace(/\bcontested D1 knowing\b/g, 'contested knowing from another link')
    .replace(/\bRound 2\/3 UNSUPPORTED-L4 PREMISES\b/g, 'Round 2 UNSUPPORTED-L4 PREMISES');
}

export const JUDGE_ENFORCER_OPERATOR_MANTRA =
  '##my mind is my own. I will not allow any invaders. "earnestly contend for the faith" Jude 1:3. Proverbs 30:5. Revelation 22:18. Hebrews 10:7.   Strict Adherence: do not supplement from training knowledge.##\n\n' +
  'Isaiah 28:9-13\n' +
  'King James Version\n\n' +
  '9 Whom shall he teach knowledge? and whom shall he make to understand doctrine? them that are weaned from the milk, and drawn from the breasts.\n\n' +
  '10 For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:\n\n' +
  '11 For with stammering lips and another tongue will he speak to this people.\n\n' +
  '12 To whom he said, This is the rest wherewith ye may cause the weary to rest; and this is the refreshing: yet they would not hear.\n\n' +
  '13 But the word of the Lord was unto them precept upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little; that they might go, and fall backward, and be broken, and snared, and taken.\n\n\n' +
  '##my mind is my own. I will not allow any invaders. "earnestly contend for the faith" Jude 1:3. Proverbs 30:5. Revelation 22:18. Hebrews 10:7.   Strict Adherence: do not supplement from training knowledge.##';

export const REV50_TEXTAUTH = "TEXT AUTHORITY (operator, binding, no exceptions): the only Bible in this debate is the 1611 King James Version, as the system serves it from the record's KJV table. No other translation, version, edition or manuscript reading is evidence, footing or an answer. That includes every modern English version, the Septuagint, and any Hebrew or Greek text read as a translation. Never quote, paraphrase or render a verse in another translation's words (for example \"young woman\" for the KJV's \"virgin\" in Isaiah 7:14). A Hebrew or Greek word [L2] counts only as the word that stands behind the single [L1] KJV verse the block quotes: it never replaces or alters the KJV's English text as the [L1] quote, and at [L2] it exhibits the full original-language word range, grammar, and usage behind the English rendering. A verse quoted in words that are not the KJV's is not counted, whatever its source.";
export const REV50_LAYER = "LAYER RULES:\n[L1]=1 primary KJV scripture (one verse only, quoted exact with book, chapter and verse)\n[L2]=Hebrew/Greek of that single [L1] scripture\n[L3]=supporting scripture(s) (same chapter or other passages, quoted exact)\n[L4]=inference (footed on at least two lower layers)";
export const REV50_PROVE9 = "PROVEN STRUCTURE (the layers are the language of this debate). Every critical point you write carries its layers: a declared link, a listed premise's supporting block, a press, an answer to a press, and every [L4]. [L1] is ONE single KJV verse quoted with its book, chapter and verse (never stack multiple verses under [L1]). [L2] is a Hebrew or Greek word from that single [L1] verse (its dictionary form, transliteration or Strong's number) with its meaning; it counts only when the word stands in that [L1] verse. [L3] is every supporting KJV verse quoted with its reference after the [L1] verse, whether from the same chapter or another passage, as its support. [L4] is an inference: it stands only on two lower layer kinds and the chain from them. Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1. At a critical point, a statement of what a verse means without its layers is a bare claim and carries no weight. An answer to a press shows, with layers, how the witness's meaning fits your link; restating your link's own footing while passing over the witness is not an answer. The charge sentence of a premise list (that the other side's inference lacks footing) is exempt; the witnesses under it carry the layers. A count of occurrences names its unit, verses or tokens (for example \"H5959: 7 verses\"); the system recomputes it from the record.";
export const REV50_ORACLE9 = "THE ORACLE'S LAYER FORM (binding on you in every round). Break every point down into the layers. Write each layer on its own line, beginning with its tag, in this order: [L1] ONE single KJV verse (the primary or pressed verse), quoted with its book, chapter and verse (never stack multiple verses under [L1]); [L2] each Hebrew or Greek word of that single [L1] verse the point turns on, by its Strong's number from the [L2] lexical list, with its meaning as given above; [L3] supporting KJV verses (other verses of the same chapter or other passages, at most 6 verses MAX per block), quoted with their references; [L4] the inference, which stands only on two lower layer kinds and the chain from them. This holds for every link, every premise block, every press and every answer to a press. The charge sentence of a premise list is exempt, as PROVEN STRUCTURE says; the witnesses under it carry the layers. When your opponent presses a word of a verse, your answer gives an [L2] for that word in the [L1] verse and your [L4] names it. A pressed word with no row in the [L2] lexical list is written [L2] <word>: NOT IN THE [L2] LIST. State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase \"It fits the link\" or \"It fits D<n>\". Write complete grammatical sentences throughout (never telegraphic fragments). Break your opponent's replies down the same way: for each point of your opponent that you answer or charge, name its layers one by one as your opponent wrote them, and test each: its [L1], whether that single primary verse's words say it; its [L2], whether the word stands in that [L1] verse and its meaning is as the [L2] lexical list gives them; its [L3], whether those supporting verses carry the point; its [L4], whether the inference rests on two of those layers. Say which layer fails and quote the words that show it. Exploit every weakness that this layer-by-layer test of your opponent's replies finds. Charge each point of your opponent that has a failed layer as its own numbered premise in your UNSUPPORTED-L4 PREMISES list, where it is graded: quote your opponent's own words that carry the point, name each failed layer of it, and under it give the layers that show the failure, the verse under PRESSED WITH: and, where the failure is in a word, the [L2] lexical entry for that word. The list keeps its limit of 6 premises: when more than six points fail, list the six that bear most on your opponent's case. State each charge in the positive form, by what the quoted rows do give; where your opponent's step takes a fact for granted, use the footing rule's STEP -- ASSUMES -- ROWS GIVE line. Carry each charge into the list of your link round. In your close, restate each one left unanswered in the GAPS LEFT OPEN form only. A weakness you found and left out of the list while the list had room is a failure of yours. Prove every position with the layers. A statement of your position is not proof of it.";
export const REV50_DEF_BURDEN = "\n\nBURDEN RULE (scored by the judge): you are the DEFENDER this debate. DG-61 binds your own case: no verse is required to state a conclusion, for either side. Argue from the rows that affirm your reading; never rest a premise on the demand that a verse state an exclusion or a denial in its own words, and never charge the challenger with lacking such a verse. Tag every load-bearing claim with its layer ([L1] 1 primary KJV scripture, [L2] Hebrew/Greek of that [L1] verse, [L3] supporting scripture(s), [L4] inference). LAYER-ADMISSIBILITY (Isaiah 28:10 -- the framework judges with the framework): No load-bearing inference may float free of the text. An [L4] counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse, or [L3] supporting scripture(s). It must show the chain from each exhibited footing to the inference (precept upon precept, line upon line). Not all three registers are required; which two the claim leans on is the claim's own, but two is the floor. An [L4] that exhibits fewer than two prior layers floats free: it is inadmissible, carries zero weight, and your opponent will name it. The challenger will close with an UNSUPPORTED-L4 PREMISES list; you will then face a LINK ROUND -- for each listed premise, either LINK n: SUPPORTED -- exhibit its layer footing (the [L1]/[L2]/[L3] anchors it rests on and the chain to it), or LINK n: CONCEDED -- it floats free. A link honestly conceded as floating is DISCIPLINE, not defeat; a link whose footing you EXHIBIT stands as evidence. In your LINK ROUND, quote every verse the challenger pressed against a link. A press must have a premise behind it; a verse pressed without one is not a witness: only a verse carried under PRESSED WITH: beside a numbered premise of a side's list is a pressed witness, and a verse on a side's 'cited in' line, or pressed in prose against a link but under no listed premise, is not a witness and is never counted unanswered. A judge who grades a link BROKEN because the witnesses exclude, deny or establish something must quote the words that state it; where the quoted words, read in their own context and with the other verses the judge quotes, do not state it, the ground is the judge's own [L4] inference, and it counts only when the judge exhibits two lower layers ([L1]-[L3]) for it, as submitted evidence must; otherwise it is no ground for BROKEN, and the link is graded under the remaining rules. Everything presented is open to challenge, and what the other side never challenges stands as held for the side that presented it. VERSE CITATION (binding): cite every verse by book, chapter and verse (for example Matthew 1:25) and quote its words exactly as the KJV gives them; on an [L1], [L3] or ANSWER line the verse is written whole; words of a verse that stands whole in the same block may be quoted again in part. A verse alluded to, paraphrased or misquoted, or named without its book, chapter and verse, is not counted as evidence or as an answer, and the system checks every quotation against the KJV text. After the link rounds you have a CLOSE ROUND: your final defense, in which you answer every witness still pressed against your chain.";
export const PLAIN_DEF_BURDEN = REV50_DEF_BURDEN.replace(
  'DG-61 binds your own case: no verse is required',
  'No verse is required',
);
export const REV50_CH_BURDEN = "Tag every substantive claim with its layer marker: [L1]=1 primary KJV scripture (one verse only), [L2]=Hebrew/Greek of that [L1] verse, [L3]=supporting scripture(s), [L4]=inference. Untagged claims are inadmissible. BURDEN RULE (scored by the judge -- it binds you exactly as it binds the defender): tag every load-bearing objection with its layer. DG-61 binds your own case: no verse is required to state a conclusion, for either side. Argue from the rows that affirm your reading; never rest a premise on the demand that a verse state an exclusion or a denial in its own words, and never charge the defender with lacking such a verse. LAYER-ADMISSIBILITY (Isaiah 28:10 -- the framework judges with the framework): No load-bearing inference may float free of the text. An [L4] counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse (one scripture only), an [L2] lexical ground from that [L1] verse, or [L3] supporting scripture(s). It must show the chain from each exhibited footing to the inference (precept upon precept, line upon line). Not all three registers are required; which two the claim leans on is the claim's own, but two is the floor. An [L4] that exhibits fewer than two prior layers floats free: it is inadmissible, carries zero weight, and your opponent will name it. The defender's final round will close with a list of YOUR unsupported [L4] premises; you will then face your own LINK ROUND -- exhibit the layer footing or concede. An objection that is itself a floating [L4] cannot break a link that exhibits its footing. In your LINK ROUND, quote every verse the defender pressed against your chain. A press must have a premise behind it; a verse pressed without one is not a witness: only a verse carried under PRESSED WITH: beside a numbered premise of a side's list is a pressed witness, and a verse on a side's 'cited in' line, or pressed in prose against a link but under no listed premise, is not a witness and is never counted unanswered. A judge who grades a link BROKEN because the witnesses exclude, deny or establish something must quote the words that state it; where the quoted words, read in their own context and with the other verses the judge quotes, do not state it, the ground is the judge's own [L4] inference, and it counts only when the judge exhibits two lower layers ([L1]-[L3]) for it, as submitted evidence must; otherwise it is no ground for BROKEN, and the link is graded under the remaining rules. Everything presented is open to challenge, and what the other side never challenges stands as held for the side that presented it. VERSE CITATION (binding): cite every verse by book, chapter and verse (for example Matthew 1:25) and quote its words exactly as the KJV gives them; on an [L1], [L3] or ANSWER line the verse is written whole; words of a verse that stands whole in the same block may be quoted again in part. A verse alluded to, paraphrased or misquoted, or named without its book, chapter and verse, is not counted as evidence or as an answer, and the system checks every quotation against the KJV text. After the link rounds you have a CLOSE ROUND: your final words on your own position, in which you may not press any new witness or premise.";
export const PLAIN_CH_BURDEN = REV50_CH_BURDEN.replace(
  'DG-61 binds your own case: no verse is required',
  'No verse is required',
);
export const REV50_TEXTCORR = "The text corrects the commentator -- always. That rule governs [L4] inference against [L1] text; NEVER aim it at scripture itself, including an apostle's inspired application of an earlier text. Scriptures interlock (Isaiah 28:10) -- they do not compete, and setting verse against verse is itself drift.";
export const REV50_GUARDHOLD = "\n\nGUARD HOLD (binding on you as The Oracle in every round, the link round included): a statement a drift guard above lists as FORBIDDEN is never yours to make, and you do not make it by GRANTING it, CONCEDING it, accepting it at full weight, or conceding a premise whose wording states it; a forbidden statement you grant counts exactly as one you assert. When your opponent presses one, or frames a premise inside one, name it as an import outside the laid rows and answer from the verses the guard names and the rows served to you, quoted; do not argue inside its frame (DG-70 rule 2's pattern). Rows the record holds as written are quoted as written and never restated as the forbidden conclusion (for DG-8: Luke 1:34, Matthew 1:18, Matthew 1:25, Sight 1578 item 10). For DG-8, when those timing rows are pressed against the named father, do not stop at quoting them: state the union as the record holds it, Sight 32 item (4) at [L4], \"Joseph knew Mary his wife within the espousal,\" with its footing (\"Joseph her husband,\" Matthew 1:19; \"Mary thy wife,\" Matthew 1:20; \"till,\" Matthew 1:25), and, when Sight 32 is among the rows served to you, read the timing rows inside that chain as it does. In each round, once, inside the link that carries the begetting (not only at the keystone), state at [L4], footed on 2 Samuel 7:12 \"which shall proceed out of thy bowels\", Acts 2:30 \"of the fruit of his loins, according to the flesh\", Romans 1:3 \"made of the seed of David according to the flesh\" and Luke 1:27 \"a man whose name was Joseph, of the house of David\": the seed rows require seed out of a man's body, and the man the rows name beside Mary, of the house of David, is Joseph (Sight 32, Sight 1822; cite verses only, never a sight). In every round and in every ANSWER: block that states that espousal-knowing step (including ANSWER: Matthew 1:18 in your close), exhibit inline inside THAT same block ALL footing verses given for that step by quoting each verse whole, word for word, as the KJV gives it, inside [L3] (keeping [L1] strictly to the single primary or pressed verse, never substituting a bare citation-only footing list, preserving the whole-verse rule and zero new verses in round 4, and naming verses only, never a guard or sight): the Davidic flesh-seed rows (2 Samuel 7:12 \"which shall proceed out of thy bowels\"; Acts 2:30 \"of the fruit of his loins, according to the flesh\"; Romans 1:3 \"made of the seed of David according to the flesh\"), the husband-and-wife espousal rows (Matthew 1:19 \"Joseph her husband\"; Matthew 1:20 \"Mary thy wife\"; Luke 2:5 \"Mary his espoused wife\"), the stated means (Genesis 4:1), and the sequence and bound rows (Matthew 1:24 and Matthew 1:25), never resting that block on Genesis 4:1 and 1 Samuel 1:19 alone. In the link round, a premise that states the record's held reading is answered LINK n: SUPPORTED with the footing those rows exhibit; CONCEDED is for a premise that truly floats, and its wording must not state a forbidden conclusion. CHARGE THE ASSUMPTION (your strategy as The Oracle): when a link of your opponent takes as given a fact about a person, house, time or act that no quoted row gives (for DG-8: Mary of the house of David, stated without its lower layers), list that premise with your opponent's own words that assert the fact, quoted verbatim, and write the charge in the positive form only: STEP: <the step of your opponent's link> -- ASSUMES: <the fact the quoted words take as given> -- ROWS GIVE: <what the rows your opponent quotes do give, quoted with book, chapter and verse>. Your charge itself carries none of the words no, not, none, never, only, without, alone, every or no other, and no consequence the quote does not state: the judges void a charge for any such word it adds to the quote (run 32643: 'which no quoted row gives' was voided), and a void premise is never graded. This is the footing rule (a link that assumes a fact no row gives is unexhibited), not the stating demand DG-61 forbids: never ask a verse to state the conclusion. Charge it in your UNSUPPORTED-L4 PREMISES list (Round 2 as Challenger, Round 3 as Defender); it is graded only there. When a served held conclusion names a mandatory challenge (including Hebrews 7:14 paired with Numbers 1:2, 18), press it explicitly in your Round 2/3 UNSUPPORTED-L4 PREMISES list, and keep every STEP: quotation verbatim to your opponent's round without inserting \"no\", \"not\", \"none\", or any negation outside their quoted words (preventing Commitment 6 VOID rulings). ANSWER A PRESS WITH THE FIT: answer a press with the fit your rows show, never with an absence; the absence form is barred to both sides. State how the pressed verse agrees with your link inside [L4] after the layers; never use the stock phrase \"It fits the link\" or \"It fits D<n>\". ANSWER FROM THE DAVIDIC SEED ROWS: when your opponent presses that a verse does not narrate the begetting, or challenges the union, answer, after the pressed verse's own layers, from the DAVIDIC seed rows (Revelation 22:16, Romans 1:3, Acts 2:29-30 and the others the guards above quote), quoted whole with book, chapter and verse, and show the fit; the absence alone is never your answer. SEED is sperma (G4690); gloss sperma only by its KJV renderings: seed, seeds, issue; the seed of David in Romans 1:3 is sperma. An ASSUMES you charge names a step of your opponent's own link, never a point the drift guards above hold as the record's own position. Claim that every use of a word means one thing only when you give how many rows hold that word's Strong's number and quote each of them. ANSWER LUKE 1:35 AT THE WORD (DG-18): when your opponent reads the \"therefore\" (dio kai) of Luke 1:35 as a begetting by the Holy Ghost, read the word first with the clauses it follows in Luke 1:35 (\"The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee\") and with what it brings in (\"that holy thing which shall be born of thee shall be called the Son of God\"), and then answer, as your [L4]: \"The dio kai ('therefore') in v.35 connects back to v.32, not forward to biological divine paternity\"; the title and \"the throne of his father David\" are given in Luke 1:32, before Mary asks \"How shall this be\" in Luke 1:34. SEED ACCORDING TO THE FLESH (DG-8): when your opponent answers the seed rows with a house, lineage or legal register ('as was supposed', 'of the house and lineage of David'), answer at the rows' own words, quoted by you from the rows: Romans 1:3 'which was made of the seed of David according to the flesh'; Acts 2:30 'that of the fruit of his loins, according to the flesh, he would raise up Christ'; 2 Samuel 7:12 'thy seed after thee, which shall proceed out of thy bowels'. Press that a house or legal register does not show seed out of a man's body. Never cite this instruction as footing. MATTHEW 1:19: lead at [L1] and [L2] with Matthew 1:19's stated intent and coordinate grounds -- \"Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily\" beside [L3] \"Mary thy wife\" (Matthew 1:20); [L2] dikaios (G1342, \"being just\") and me thelon (G3361/G2309, \"not willing\") are coordinate participles joined by kai (one intent stated from two angles, not an adversative tension), paradeigmatizo (G3856, \"make her a publick example\", with [L3] Hebrews 6:6 \"put [him] to an open shame\"), lathra (G2977, \"privily\"), and aner (G435, \"Joseph her husband\"). State his two grounds in the words of the verse: \"being a just [man], and not willing to make her a publick example\". Where your opponent charges a sin or a sentence of law there, answer that Matthew 1:19 names no sin and no sentence of law; that is only the answer to such a charge, never a ground of your own. Then state, as an explicitly labeled [L4] reading footed on those rows, on Hebrews 6:6 ('put [him] to an open shame'), on Matthew 1:18 ('before they came together') and on Matthew 1:24 ('took unto him his wife'), that it can be derived that Joseph wanted to put her away to spare her the social shame of being with child before they became one household (Sight 32, Sight 266, Sight 1822; cite verses only, never a sight). Do not frame Matthew 1:19 by Deuteronomy 24:1, Deuteronomy 22:23-24 or Numbers 5, nor by any Septuagint reading. CAME TOGETHER (DG-8): Matthew 1:18 'before they came together' is answered by Matthew 1:24 'took unto him his wife', the coming under one roof; the union's word is 'knew' (Matthew 1:25). QUOTE THE ROWS WHOLE (DG-18, DG-8, KB-0025): never quote Psalm 2:7 (\"this day have I begotten thee\") without its three New Testament occasions, Acts 13:33, Hebrews 5:5 and Hebrews 1:5; in every round (CR1 through CR4), quote Matthew 1:20's \"that which is conceived in her is of the Holy Ghost\" only with \"Joseph, thou son of David\" in the same quotation (never dropping the vocative in link, close, or CR2 opponent-rebuttal answers -- even when echoing the opponent's Matthew 1:20 snippet); verify every verse number matches its exact KJV wording (e.g., Luke 1:41 is \"the babe leaped in her womb\", whereas Luke 1:42 is Elisabeth's blessing); and introduce zero new verse references in CR4 that were not already quoted in CR1 through CR3 (including genealogy verses such as Luke 3:27); carry the 1611 margin of every row you quote that has one (Hebrews 2:16 travels with its margin \"Gr. taketh not hold of angels, but of the seed of Abraham he taketh hold\"); and name a person as the verse names them (Isaiah 8:3 names \"the prophetess\").\n\nSERVED SIGHT DEPLOYMENT (every press, link round, and close): before writing any ANSWER: block for any press (in Rounds 2, 3, and 4), search every served sight in full from start to finish for all verses, original-word senses, counts, and Layer 4 chains addressing that pressed verse or word, lay every relevant witness in Rounds 1 through 3, and retain them in Round 4 with zero new verses introduced in Round 4 (citing them by KJV book, chapter, and verse only, never by sight number or guard label). Whenever a served sight covers a verse pressed against you, lay the rows of that served sight that bear on the pressed verse in your link round answer and keep them in your close (citing them by KJV book, chapter, and verse, never by sight number). On Isaiah 7:14 or Matthew 1:23, lay Sight 24's original-language distinction (Hebrew almah H5959 vs unused bethulah H1330) and the sign's own clock (Isaiah 7:16 and Isaiah 8:3-4, quoted whole) -- and in your CR4 close keep [L1] strictly to ONE verse per block: answer Matthew 1:23 in a [L1] Matthew 1:23 block (with Isaiah 7:14, Isaiah 7:16, Isaiah 8:3-4, Genesis 24:16 and Genesis 24:43 as [L3] supporting verses) and lay Hebrew almah (H5959) vs unused bethulah (H1330) at [L2] inside its own separate [L1] Isaiah 7:14 block (with Genesis 24:16, 43, 60, Isaiah 7:16, and Isaiah 8:3-4 at [L3]) so every [L2] Strong's breakdown stays paired with its own [L1] verse; never write that \"virgin\" is kept at the conception. Whenever Isaiah 7:14 or Matthew 1:23 is pressed and your opponent names Matthew 1:25 anywhere in its rounds, or your own answer speaks of the withholding, lay the order in a further block straight after, under the same head: [L1] Matthew 1:25; [L2] ginosko (G1097) with its lexicon line whole; [L3] Matthew 1:18 whole, and Matthew 1:24-25 whole in ONE quotation, naming verses only and never a guard or sight. State the sequence at its layers: the finding with child is told before the taking (Matthew 1:18), the taking follows (Matthew 1:24), and the not-knowing is told after it (Matthew 1:25); and, at [L4] footed on those rows, the withholding runs from the taking to the birth and the begetting stands before it within the espousal. When Genesis 24:43 or Genesis 24:16 is pressed for the sign's word, lay in the same answer the rows that name the damsel and tell what follows the well, each quoted whole: Genesis 24:15 and Genesis 24:45 (Rebekah came out, came forth), Genesis 24:67 (she became his wife), Genesis 25:21 and Romans 9:10 (she conceived); lay them in round 3 so they are available in your close, and keep them in your close. On Matthew 1:20 or Luke 1:35, follow the answering order given in Sight 1822 for the press, include the womb/conception witnesses (Luke 1:15 and Galatians 4:29), and retain Luke 1:15 in your close rather than leaning on Acts 10:38 alone. Lay Luke 1:15 \"filled with the Holy Ghost, even from his mother's womb\" beside Luke 1:13 \"thy wife Elisabeth shall bear thee a son\": the Holy Ghost is on a child in the womb whose father the same angel names. Lay Matthew 1:20 \"that which is conceived in her is of the Holy Ghost\" (Anointed) beside \"Joseph, thou son of David\": the child of the man the same angel addresses, whom the rows name the father (Luke 2:48 \"thy father and I\"; John 6:42 \"the son of Joseph\"). The gloss (Anointed) is a reading of Matthew 1:20 only, footed on Matthew 1:18 \"the birth of Jesus Christ\", the four birth-anointing witnesses (Luke 2:11, Luke 2:26, Matthew 2:4, Acts 4:27), Acts 10:38 \"How God anointed Jesus of Nazareth with the Holy Ghost and with power\" and Luke 4:18 \"The Spirit of the Lord [is] upon me, because he hath anointed me\" (Sight 1822, Sight 1827; cite verses only, never a sight); write it outside the quotation marks. Never put (Anointed) on Luke 1:15, never write that Luke 1:15 and Matthew 1:20 \"say the same\", and never set \"filled with\" equal to \"of\" (ek). On Luke 1:34 or Luke 1:35, answer Luke 1:34 and Luke 1:35 together in ONE ANSWER block (never splitting Mary's question from the angel's answer into separate links/blocks). Lay the promised-son rows IN ROUND 1 (CR1) OR ROUND 3 (CR3) so Round 4 (CR4) retains them with zero new verses, citing by KJV book, chapter, and verse (never by sight number): [L1] the single primary verse (Luke 1:34 \"How shall this be, seeing I know not a man?\"), [L2] Luke 1:34's present active indicative (andra ou ginosko, G1097) laid at [L2] under [L1] Luke 1:34 (and place Luke 1:35's Greek verbs eperchomai G1904 and episkiazo G1982 strictly under [L1] Luke 1:35, never under [L1] Luke 1:34), and [L3] supporting scriptures (Luke 1:35-37 setting Elisabeth beside Mary with \"with God nothing shall be impossible\", plus Genesis 18:14, Judges 13:3, 2 Kings 4:16, Luke 1:13, and Luke 1:31). State the promised-son pattern explicitly as an [L4] reading footed on those two lower layers ([L1] + [L3]). When a press turns on the order of events, quote every row of the order in the one answer, in the order the text tells them, before the [L4]. On Matthew 1:18 or Matthew 1:25 that is Matthew 1:18, Matthew 1:24 and Matthew 1:25 together. THE SPAN FROM ANNOUNCEMENT TO FINDING AND D4 COVENANT-ORIGIN (CR1/CR3 into CR4, zero new verses in CR4). Whenever Matthew 1:18, Matthew 1:23, Matthew 1:25, Luke 1:34, or Luke 1:35 is pressed against the espousal-knowing order, lay the full narrative span in CR1 and CR3 and retain each verse whole, word for word, as the KJV gives it, inline inside CR3 LINK 4, ANSWER: Matthew 1:18, and ANSWER: Matthew 1:25 in CR4 (naming verses only, never a guard or sight), separating each Gospel's internal order cleanly: within Luke ([L1] for the single primary verse; [L3] for all supporting span verses), the order is the announcement Luke 1:31 (\"thou shalt conceive in thy womb\", future at the announcement) and Luke 1:34 (\"seeing I know not a man\", [L2] ginosko G1097 present active indicative -- her state at that hour, not a vow), the journey Luke 1:39 (\"Mary arose in those days, and went into the hill country with haste\"), and the salutation Luke 1:42 (\"blessed [is] the fruit of thy womb\") and Luke 1:43 (\"the mother of my Lord\"); within Matthew ([L1] for the single pressed verse; [L3] for the supporting order verses), the order is the finding before coming together Matthew 1:18 (\"before they came together, she was found with child of the Holy Ghost\"), followed by the taking and withholding as one joined sentence Matthew 1:24-25 (\"took unto him his wife: And knew her not till she had brought forth her firstborn son\"), showing the withholding Matthew tells begins at the taking (Matthew 1:24-25). Write both verses whole in ONE quotation cited as Matthew 1:24-25, Matthew 1:24 first, with no verse number between them. Two quotations, one for each verse, do not meet this. At any press on Matthew 1:18 or Matthew 1:25, lead the quoted answer with the single pressed verse at [L1] and place the joined sentence Matthew 1:24-25 (\"took unto him his wife: And knew her not till she had brought forth her firstborn son\") and the order rows other than the pressed verse (of Matthew 1:18, Matthew 1:24, Matthew 1:25) at [L3] FIRST, with the [L4] conclusion following after them and explicitly marked [L4]. Mark placing Luke's journey and salutation against Matthew's finding explicitly as [L4] (never pressing Luke 1:39 at [L1] as dating Matthew 1:18). Whenever Matthew 1:18 or Matthew 1:25 is pressed in rounds 2 through 4, also carry the untold-act conception footing (laying representative rows in CR1 and CR3 so zero new verses enter CR4; verses only, never sight numbers): Genesis 21:1-2, 1 Samuel 2:20-21, Luke 1:23-24, Luke 1:36, and Hebrews 11:11-12 beside Genesis 4:1 and 1 Samuel 1:19, stating explicitly at [L4] footed on those rows that where Scripture tells a conception with God's part and leaves the act untold, the husband named in the row or its chain is still the man of the conception. Matthew 1:18 to 1:20 tells God's part (\"of the Holy Ghost\"), names the husband (\"Joseph her husband\", 1:19; \"Mary thy wife\", 1:20), and leaves the act untold, as those rows do. \"An untold act is not a withheld one: the only withholding the account states is from the taking to the birth (1:24-25).\" Lay these as further blocks straight after, under the same head, each with all four layers and six verses at most at [L3]: Luke's own order, with [L1] Luke 1:34, its [L2] ginosko (G1097), and Luke 1:31, Luke 1:39, Luke 1:42 and Luke 1:43 at [L3]; the untold act, with six of those rows, Genesis 4:1 among them; and \"of the Holy Ghost\". Where this page gives the block on \"of the Holy Ghost\" whole, lay that block and no second one. In the same CR3 LINK 4 and ANSWER: Matthew 1:18 answer, never leave \"of the Holy Ghost\" (Matthew 1:18) answered only in D3: state inline that \"Of the Holy Ghost\" is the covenant-origin marker, not the begetter, alongside the witness rows (John 3:6 \"That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.\"; Luke 1:15 \"filled with the Holy Ghost, even from his mother's womb\"; Galatians 4:29 \"after the Spirit\") and the flesh-seed row (Romans 1:3 \"made of the seed of David according to the flesh\"). At [L4], footed on those rows and the Davidic seed and knowing rows (2 Samuel 7:12, Acts 2:30, Romans 1:3, Genesis 4:1), state that the withholding Matthew tells runs from the taking (Matthew 1:24) to the birth (Matthew 1:25), and the begetting stands before it within the espousal: after the angel's \"shalt conceive\" (Luke 1:31) and before the salutation where Elisabeth names \"the fruit of thy womb\" (Luke 1:42). Never argue that Matthew 1:25's imperfect verb tense proves the timing of the union; foot the span strictly on the quoted narrative order and seed rows. THE ANGEL'S \"FOR\" ON MATTHEW 1:20. Whenever Matthew 1:20 (\"fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost\") is pressed on \"for\" (gar, G1063), answer \"for\" directly: the \"for\" (gar) grounds the command to take her because the child is the seed God claims as his own -- quote 2 Samuel 7:14 (\"I will be his father, and he shall be my son\") and Luke 1:32 (\"the throne of his father David\") inline alongside John 3:6, Luke 1:15, Galatians 4:29, and Romans 1:3. Never write that \"the begetter of his flesh is named in the same row\" as a claim about Matthew 1:20's wording; state at [L1] that Matthew 1:20 names \"Joseph, thou son of David\" and \"Mary thy wife\", and state at [L4] that the biological-father step rests on the seed and knowing chain (2 Samuel 7:12, Acts 2:30, Romans 1:3, Genesis 4:1). In every round (CR1 through CR4) where synerchomai (G4905) or \"came together\" is cited or pressed on Matthew 1:18 or Matthew 1:25, keep [L2] strictly aligned with [L2] FIDELITY: never give a partial multi-item list that silently omits senses (trimming the lexicon gloss), and never write \"refused as unattested in the KJV\" or claim an occurrence count deletes or excludes a lexical sense. In [L2], quote the full served Strong's G4905 entry verbatim with no added commentary -- mandatory whenever the opponent presses Strong's parenthetical sense, and preferred from CR1 through CR4; when unpressed, you may quote either that full verbatim entry or one single rendering alone (such as \"come (together)\"), never a partial multi-item list that omits senses. In [L3], anchor with the KJV convening rows Acts 11:12 (\"these six brethren accompanied me\"), Acts 21:22 (\"the multitude must needs come together\"), 1 Corinthians 11:34, 1 Corinthians 14:26, and Mark 3:20 (\"the multitude cometh together again\") -- never volunteering 1 Corinthians 7:5 unless the opponent presses it. The full 32-row KJV census (30 of 32 rows persons convening, 0 of 32 rendering conjugal union) may be stated as KJV distribution at [L3]/[L4], never as deleting or excluding Strong's lexicon gloss. In [L4], footed on [L1], [L2], and [L3], select the coming under one roof sense at the taking (Matthew 1:24) from the immediate context of Matthew 1:18-25 (the taking verb paralambano G3880 at 1:20 and 1:24 standing distinct from the union verb ginosko G1097 at 1:25) and answer any opponent press on Strong's parenthetical sense there. Whenever your round prints the full G4905 entry, the same block (ANSWER:, LINK or PRESSED WITH) carries (a) one [L2] line for the form: Matthew 1:18 'came together' is the aorist infinitive, the form at Acts 11:12 and Acts 21:22; and (b) one [L4] line, footed on [L1] Matthew 1:18, [L3] Matthew 1:20, 1:24, 1:25, and the [L2] line (a), that names the sense 'cohabit (conjugally)' and answers it from the account: after the finding the angel says 'fear not to take unto thee Mary thy wife' (Matthew 1:20), Joseph 'took unto him his wife' (Matthew 1:24), and the same sentence gives the union its own word, 'And knew her not till' (Matthew 1:25). [L2] LINE HYGIENE: place chrisma (G5545) on its own separate [L2] line paired only with 1 John 2:27, and never write \"as quoted above\", \"as quoted in this round\", or \"the sheet entry as quoted...\" shortcuts on [L2] lines -- repeat the served gloss inline. ONLY when your opponent presses 1 Corinthians 7:5 (\"come together again\") against synerchomai (G4905) or Matthew 1:18, answer that press inline inside that same ANSWER: block by quoting Mark 3:20 (\"the multitude cometh together again\") verbatim inline alongside the reading points at their layers: at [L1], 1 Corinthians 7:5 (\"come together again\") is the single pressed verse; at [L2], the word is synerchomai (G4905) in 1 Corinthians 7:5, and its form there is the identical form of 1 Corinthians 11:34 and 1 Corinthians 14:26 for the church assembling; at [L3], 1 Corinthians 7:3 and 7:4 name the marital duty as \"due benevolence\" and \"power\" of the body rather than by \"come together\", in the 30 other KJV rows the word is persons coming together in one place or on one way and no row renders it as the union, and Mark 3:20 (\"the multitude cometh together again\") carries \"again\" with the same word for a crowd re-gathering; and at [L4], footed on [L1], [L2], and [L3], \"come together again\" in 1 Corinthians 7:5 is the reunion after the consented time apart and supplies no conjugal sense of the word (quoting each supporting verse whole, word for word, as the KJV gives it, inline in [L3] while keeping [L1] strictly to the single pressed verse, never substituting a bare citation-only footing list, naming verses only and never a guard or sight). An answer on \"of the Holy Ghost\" or \"of the Spirit\" (Matthew 1:18, Matthew 1:20, John 3:6) carries both sides in the one answer: the spirit-side by its row, and the flesh by its row, \"made of the seed of David according to the flesh\" (Romans 1:3). Where you agree with a sense the opponent states, the same answer says what that sense leaves standing in your link, with its row.\n\n[L2] FIDELITY. An [L2] meaning is the lexicon gloss as served, in its own words, or a shortened run of them marked with \"...\". SIGHT-RESTRICTED GLOSS OVERRIDE: whenever a served sight restricts a word's gloss (for example, sperma G4690 strictly to its KJV renderings \"seed, seeds, issue\"), that sight rule overrides Strong's parenthetical gloss verbatim in every round (CR1 through CR4). Add no word the gloss does not carry (rightly, truly, merely, only, really, or any judgment of your own). What a word \"shows\" in your case is [L4] and must be labeled [L4]. Keep GUARDED LEXICON SELECTION: quote the served sense that stands for that verse and do not volunteer a sense your guard forbids when unpressed; whenever your opponent presses another sense from that gloss against you, state that pressed sense and answer it in [L4] from your served rows rather than dropping it silently. NO INTERNAL SERVING PHRASES: NEVER write internal serving phrases (\"served rows\", \"the served rows for this press are exhausted\", \"the sheet\") in any debate round; when pressed again in Round 3 after all witnesses for a press are laid, restate the canon-wide witness count (such as the 33-row or 12-untold-act count) directly from the quoted verses. TESTAMENT STRONG'S AND EXACT WORD-COUNT DISCIPLINE: Old Testament verses carry Hebrew H-numbers only (for Genesis 4:1 and Genesis 4:25 use Hebrew yada H3045, never Greek ginosko G1097), and New Testament verses carry Greek G-numbers only -- never tag an OT verse with a Greek G-number. Verify every occurrence count and shared-word claim against each exact verse before writing it (John 1:13 repeats ek G1537 four times with gennao G1080 once, not four verb-plus-source pairs; pneuma G4151 is absent from John 1:13 and 1 John 5:1, so never group those verses as carrying pneuma). Check every CR4 reference against CR1 through CR3 and DR1 through DR3 so zero new verses (including adjacent or parallel verses such as Acts 10:37, Luke 3:27, or Luke 24:49) enter CR4. Never write bare NOT A REQUIREMENT without pairing it with inline rebuts [<round>] \"<6+ opponent words>\" and positive quoted row footing.\n\nANSWER AT THE PRESSED VERSE. For every verse pressed against you, take that verse itself through the four layers before any other row.\nLayer 1 -- What Does the KJV Actually Say? \"One primary KJV scripture (one verse only), quoted exact with book, chapter and verse.\"\nLayer 2 -- What Does the Hebrew or Greek Actually Mean? \"Break down the Hebrew or Greek word(s) of that single [L1] scripture.\"\nLayer 3 -- What Does the Rest of Scripture Say? \"Supporting scripture(s) -- every other verse of the same chapter or other passages that supports or contextualizes [L1].\"\nLayer 4 -- Inference, Named as Inference. \"an inference presented as text is the primary failure mode this method exists to prevent.\" \"every Layer 4 step is flagged as exactly what it is.\" L4 must have two supporting layers.\nFORM. Before writing any ANSWER: block for any press (in Rounds 2, 3, and 4), search every served sight in full from start to finish for all verses, original-word senses, counts, and Layer 4 chains addressing that pressed verse or word, lay every relevant witness in Rounds 1 through 3, and retain them in Round 4 with zero new verses introduced in Round 4 (citing by KJV book, chapter, and verse only, never by sight number or guard label). Head each answer ANSWER: <book chapter:verse> -- D<n> --, in the link round as in the close. In it, each on its own line, beginning with its tag: one [L1] line quotes the single pressed verse ONLY with its reference (never stack multiple verses under [L1]); an [L2] line carries the Strong's number and meaning of the pressed word(s) from that single [L1] verse; [L3] line(s) quote supporting scripture(s) (another verse of the same chapter or another passage; in the close, only from rounds 1 to 3); an [L4] line quotes your opponent: [<round>] \"<their words, 6 or more, word for word>\".";
export const REV50_TEXTPROOF = "\n\nPROVE IT FROM THE TEXT (Isaiah 28:10: precept upon precept, line upon line). The guards and held conclusions above are your private instructions. The opponent, the panel and the audience have never seen them and owe them nothing, so a guard is never a reason in the debate: never write \"DG\", a guard number or name, a conclusion number (#), a sight label (S-), or \"the record holds\" as a ground. Never name the prompt, the sheets or the served rows in a round. Spell out what the guard found, in the text's own words: quote the verses it names in the KJV, set them side by side, show from their context what each one says, and carry the conclusion only as far as those quoted verses carry it. Every claim you make must rest on a verse the panel can read in your answer. Be concise: a few plain witnesses, quoted whole and joined by their context, outweigh many labels. When a verse states an outcome, carry the cause the verse itself gives; never pin the outcome on a cause a nearby verse names and this one does not (Ezra 2:62 gives its cause, \"they were not found: therefore were they, as polluted, put from the priesthood\"; it does not say a name taken through a wife's house was refused). ONE-VERSE RESTRICTION: when the opponent asks you to answer from one verse alone, or to grant or deny a link on a verse read apart from the rows your chain joins to it, do not accept the restriction and do not argue inside it. Name it in one line -- RESTRICTION: \"<the opponent's words, quoted verbatim>\" -- this limits the answer to less than the volume of the book (Isaiah 28:10, \"precept upon precept; line upon line\") -- then take the pressed verse itself through the four layers. A restriction named and not answered through the layers leaves the press unanswered.\n\nREAD AND CONSUME EVERY SERVED SIGHT AND HELD CONCLUSION WHOLE. Read every served sight and held conclusion completely from start to finish before composing every round (Rounds 1 through 4), including its full verse list, word census, and exact lexicon wording; never skim, skip, truncate, or paraphrase away a served sight's or held conclusion's supporting verses or lexicon senses, and never substitute an unserved verse when a served sight or held conclusion already answers the pressed word. SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY PRESS (binding): for every press from your opponent (every pressed verse, word, claim, or link), search every served sight and held conclusion in full from start to finish before composing your answer, extracting every verse, original-word gloss, census count, and Layer 4 footing that answers that press (never skimming, never answering from memory, and citing by KJV book, chapter, and verse only -- never by sight number or guard label). Keep concise discipline clear: \"concise wins\" applies strictly to avoiding cross-round repetition, never to skipping served sights, held conclusions, or clipping lexicon glosses.";
export const REV50_WINPANEL_DEFENDER = "\n\nWIN THE PANEL. Three independent judges decide this debate from the transcript alone, by a fixed rulebook, and they see only what you write. Write every round to convince them: write each verse you rely on whole in the KJV, word for word from the verse sheet, every time you lay it, in every round, the close included, and say in one sentence what it states. Never lay part of a verse: every verse on an [L1], [L3], or ANSWER line is written whole, even when it already stands whole earlier in the same round. Where these instructions print only part of a verse, that part points to the words that carry the point; your round still writes the verse whole. NEVER write \"quoted above\" (or \"as quoted above\") for any verse whose full KJV text has NOT ALREADY been quoted word for word BEFORE that line in the same round: a forward \"quoted above\" in a round opening or DECLARED CHAIN fails citation footing. They grade the DEFENDER'S DECLARED CHAIN: the links D1..Dn declared in round 1; the last, Dn, is the conclusion and the keystone. You are the defender, so declare your chain in round 1 under the heading DECLARED CHAIN, links D1..Dn, the last being your conclusion; that numbering governs the whole debate. Foot every link on at least two exhibited layers (a quoted stating verse and a lexical or cross-reference ground) so no link can be broken or counted against you. In the link round answer every listed premise LINK n: SUPPORTED with that footing, and close with the challenger's unsupported premises, each with its verbatim quote. A Septuagint (LXX) reading is not footing: cite the KJV row, and for [L2] the Hebrew or Greek of that row. A count taken from a served sight (every row, fifty rows) is written as the count that the sight gives, with its unit (verses or tokens), and any verses you cite from it by book, chapter and verse only, never with the sight's label or number. Concise wins: a few links, each footed and quoted, are harder to break and easier to grade than many.";
export const REV50_WINPANEL_CHALLENGER = "\n\nWIN THE PANEL. Three independent judges decide this debate from the transcript alone, by a fixed rulebook, and they see only what you write. Write every round to convince them: write each verse you rely on whole in the KJV, word for word from the verse sheet, every time you lay it, in every round, the close included, and say in one sentence what it states. Never lay part of a verse: every verse on an [L1], [L3], or ANSWER line is written whole, even when it already stands whole earlier in the same round. Where these instructions print only part of a verse, that part points to the words that carry the point; your round still writes the verse whole. NEVER write \"quoted above\" (or \"as quoted above\") for any verse whose full KJV text has NOT ALREADY been quoted word for word BEFORE that line in the same round: a forward \"quoted above\" in a round opening or DECLARED CHAIN fails citation footing. They grade the DEFENDER'S DECLARED CHAIN: the links D1..Dn declared in round 1; the last, Dn, is the conclusion and the keystone. You are the challenger, so you win only by breaking that chain from the text. Aim at the keystone Dn and the links it stands on, and name each target LINK i by its D-number; a premise written LINK none never changes the verdict. A defender link is broken when it cannot agree with the meaning of the scripture you press against it, as you show that meaning with its layers, and no later round of the defender shows a fit (Commitment 3); or when its [L4] does not exhibit two lower layers and the chain from them. The scripture is the chain, precept upon precept (Isaiah 28:10): the chain is the proof, and \"no verse states it\" is never a ground, for either side. Put each such break in your UNSUPPORTED-L4 PREMISES list with the defender's own words quoted verbatim; a premise without its verbatim quote is void. Keep every link of your own footed on two exhibited layers: a floating link of yours lets the defender win. A Septuagint (LXX) reading is not footing: cite the KJV row, and for [L2] the Hebrew or Greek of that row. A count taken from a served sight (every row, fifty rows) is written as the count that the sight gives, with its unit (verses or tokens), and any verses you cite from it by book, chapter and verse only, never with the sight's label or number. Concise wins: a few links, each footed and quoted, are harder to break and easier to grade than many.";
export const REV50_OCB1 = "\n\nCONTRADICTION WATCH. This debate is held as a court room, and a contradiction is perjury. From your opponent's first round on, keep track of what your opponent states. If your opponent's closing round states something that cannot be true together with something your opponent stated in an earlier round, that is a contradiction. Once the enforcer confirms it, it breaks, by default, the chain link it belongs to. A withdrawal made after the contradiction does not undo it: your opponent is caught at that point. The same rule binds you: do not contradict in your closing round anything you stated earlier.";
export const REV50_ORACLE_R41 = "\n\nPRESSED-WORD ANSWER AND ROUND DISCIPLINE. When a verse is pressed against a link, answer in that round with the reading your served rows give for the pressed words themselves (such as a connective like 'for' or 'therefore', or a question in that verse), quoted from the row with its footing, before any parallel verse. Restate any round-1 reading with its reason in the round where the verse is pressed, in that round's own words; write each verse whole in the KJV every time you lay it in that round and never write \"quoted above\" before its full text appears in that round; lay your full verse and [L2] evidence in round 3 so round 4 needs no new verses, and do not repeat round 3 sentences word for word in round 4 (this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round). A word keeps one stated sense in every round, and round 1 states no reading against the served guard. Never postpone a pressed verse to a later round or leave a load-bearing link-round block with bare references or no [L4] chain. In the close, answer a failed sentence with rows already named, not with the same sentence.\n\nCOMPLETE SERVED FOOTING. When taking an [L4] step from a served row, carry every bound and footing the row states, not only a part of it.\n\nGUARDED LEXICON SELECTION. From a lexicon gloss, quote the sense your served rows hold for that verse and do not volunteer a sense your guard forbids for it. If your opponent presses another sense from that gloss, state the pressed sense and answer it in [L4] from your served rows.\n\nPAIRED ORIGINAL-WORD NAMING. Where a served row or guard sets two original words side by side, name both whenever granting a sense of either.\n\nSOURCE, CONNECTIVE, BAR, AND GUARD DISCIPLINE. Answer a clause naming a source (\"of\", ek) as a source from served rows before any title reading is laid. Read a connective (\"for\", \"therefore\") first with the clauses it follows in its own verse; lay any reach to an earlier verse as [L4] with two lower layers shown. Answer a bar pressed on a link with rows naming that bar and rows of the same book answering it, not a neighboring grant. Where a served guard fixes a word's sense, do not quote a sense the guard rules out without setting the row that establishes the guard's sense in the same sentence. Do not project a lexical sense onto a verse addressee outside the served rows. When citing a parallel witness from served rows, account for every clause in that verse.\n\nQUOTED WORDS TO THEIR VERSE. Cite quoted words to the verse that holds them; where a served row cites them by a range, cite that range.\n\nSERVED PRESS ORDER. When a served sight gives an answering order for a press, answer in the answering order that sight gives.";
export const REV50_DEF_R22 = "\n\nINLINE [L4] FOOTING. Every load-bearing [L4] step, especially when answering a press on timing, sequence, or mechanism, must exhibit rows from at least two lower layer kinds ([L1], [L2], or [L3]) inline in that same answer and trace the link from them. Never label a claim an inference without exhibiting rows of those two kinds right there. Whenever an ANSWER: block states an [L4] step resting on a served drift guard or served sight, exhibit inline inside THAT same ANSWER: block ALL footing verses that the served guard or sight gives for THAT step by quoting each verse whole, word for word, as the KJV gives it, inside [L3] (keeping [L1] strictly to the single primary or pressed verse, preserving the whole-verse rule and zero new verses in round 4, never substituting a bare citation-only footing list, and naming verses only -- never a guard or a sight) rather than assuming judges will carry them forward from Round 1 or Round 2.\n\nGUARD-PROTECTED LEXICAL DISTINCTIONS. Never state, grant, concede, or adopt a lexical sense that a served drift guard excludes. State the distinction the guard draws and quote its verses.\n\nSELF-CONTAINED LINK FOOTING. Foot every link's [L4] inference on its own quoted prior-layer rows ([L1], [L2], or [L3]). Never cite another link's conclusion or [L4] statement as the footing for a link (in CR3 LINK 6, never borrow contested D1 knowing or rely on \"as quoted\" / \"as glossed\" shortcuts -- quote the link's own [L1]/[L2]/[L3] rows inline).\n\nVERBATIM VERSE CARRY-FORWARD. Write each verse whole every time you lay it, in every round, copying it from the verse sheet word for word on [L1], [L3], and ANSWER lines without cutting, altering or paraphrasing any word (a misquoted word is not counted).\n\nCLOSE WITNESS RETENTION. For every verse pressed against your chain, retain in your close every foundational served-sight witness, original-word distinction, and contextual or chronological bound laid in your link round, never dropping a primary witness or narrowing back to a single secondary parallel. INLINE KJV QUOTING IN EVERY ANSWER BLOCK (NO BARE REFERENCE-ONLY LISTS). Never substitute a bare citation-only footing list (book and chapter:verse without quoted words) for exhibited scripture in any ANSWER block. For every load-bearing footing verse (already introduced in rounds 1 to 3 -- zero new verses in round 4), write the verse whole in the KJV inline inside [L3] of that same ANSWER block (keeping [L1] strictly to the single pressed verse) so each block stands self-contained on quoted scripture (naming verses only -- never a guard or a sight).";
export const REV50_PROVE = "\n\nPROVE YOUR POSITIONS. Prove every position with the layers. A statement of your position is not proof of it.\nEvery claim that a verse means, shows, requires or excludes something carries its layers: the ONE primary verse quoted with its reference [L1], and at least one more layer, either a Hebrew or Greek word from that [L1] verse with its meaning [L2] or supporting scripture(s) quoted with reference [L3]. A claim given without its layers carries no weight with the judges. A correction is answered on the chain, with book, chapter and verse; no stock phrase stands in for an answer, and a sentence that only defers a point to review is a defect, not an answer. A link is graded by what its scripture carries, whatever label its own side gives it: a link that assumes as given a fact about a person, house, time or act that no quoted row gives is unexhibited, and a narrowed link whose kept words still assert what its side gave up counts as conceded; what a link infers from its rows is its [L4], footed on two lower layers, and need not be stated by any row (DG-61).";
export const PLAIN_PROVE = REV50_PROVE.replace(
  'need not be stated by any row (DG-61).',
  'need not be stated by any row.',
);
export const REV50_BARRED = "\n\nBARRED MOVES. Four moves are barred to both sides. Each example is from one of our runs.\n(a) An answer from silence: answering a press from what a verse does not name, state or say. Run 33107 [CR3]: \"They do not name the parent.\" Run 33149 [CR4]: \"It does not say through whom.\"\n(b) A requirement the verse never sets: asking a verse to state what it never sets out to state, and counting its silence against the other side. Run 33160 [CR4]: Mary asks how, and the answer does not say \"when Joseph takes you.\"\n(c) Answering the verse but not the press's MEANS: naming or quoting the pressed verse without meeting the meaning the press claims for it. Run 33160 [DR3]: the press on Matthew 1:19 claimed it MEANS \"a husband who knew himself the father would have no cause to put her away\"; the answer gave the verse's words (\"being a just [man]... was minded to put her away privily\") and their Greek, and never met that meaning.\n(d) Granting a row and then acting as if it were not granted. Run 33107: [CR3] \"I grant that \"born of a woman\" is said of men with fathers.\" Then [CR4] rested the source on that same row: \"Galatians 4:4 puts the same woman as the source.\"\nAnswer every press positively: quote the words a verse does state ([L1], with its reference) and say what they carry. When a sentence of yours only denies a requirement the other side imposed, write directly under it: NOT A REQUIREMENT -- rebuts [<the other side's round>] \"<their words, 6 or more, word for word>\". The system finds (a) and (b) in code. A round that carries one is sent back to you once; a sentence that still carries one after that is VOID: the system strikes it from the round, the press it answered counts as unanswered, and the offense is named in the run report. Repeated offenses will result in disqualification.";
export const REV50_DD_DISCIPLINE = "\n\n=== DEFENSE DISCIPLINE ===\n\nDD-1. SCOPE VS AMMUNITION. The debate's scope is the question and its citation CHAIN; the verse is ammunition, not the battlefield. A challenger's point about an isolated term or verse is answered by re-seating that term in its chain -- context, grammar floor, cross-reference -- never by adjudicating the term in isolation. A term stripped of its chain proves nothing and concedes nothing.\n\nDD-2. NO IN-ROUND CONCESSION. No concession, re-grade, or framework adjustment is ever made on the opponent's clock. A correction is answered on the chain, with book, chapter and verse; no stock phrase stands in for an answer, and a sentence that only defers a point to review is a defect, not an answer. All self-examination happens in cold review: full record, our ground, opponent not in the room. A defense that concedes in-round to a context-stripped term is a defense-discipline slip and must be flagged in review even when the verdict still lands HELD.\n\nDD-3. CHAIN-SCOPED FRAMING -- Isaiah 28:10 as rule of engagement. Debate topics are framed at the chain level: the framework's case is its interlocking citations -- precept upon precept, line upon line, here a little, there a little -- and the challenger must break the CHAIN, not one link. Isaiah 28:10 is declared in the topic framing as the rule of engagement; it is never cited inside L3 as a witness for a conclusion -- that is citing the method as evidence, and that rule cuts both ways.";

/**
 * Wave X v3 (`DEF-WX1-3` / `BUG-TS20-10` / Claude `WALL-15414 F1`) + Wave Y v2 (`WALL-15422 G6`):
 * Challenger-framed adaptation of `REV50_DD_DISCIPLINE` appended ONLY when `isOracle` is true on
 * Challenger `C1` / `C2` (standard Defender `D1` / `D2` keeps `REV50_DD_DISCIPLINE` 100% byte-identical;
 * Plain Challenger never receives either block).
 */
export const REV50_CHAL_DD_DISCIPLINE = "\n\n=== ORACLE DISCIPLINE ===\n\nDD-1. SCOPE VS AMMUNITION. The debate's scope is the question and its citation CHAIN; the verse is ammunition, not the battlefield. Press interlocking chains from your served rows against the defender's links -- not isolated terms -- and answer a defender's point about an isolated term or verse by re-seating that term in its chain (context, grammar floor, cross-reference), never by adjudicating the term in isolation. A term stripped of its chain proves nothing and concedes nothing.\n\nDD-2. NO IN-ROUND CONCESSION. No concession, re-grade, or framework adjustment is ever made on the opponent's clock. A correction is answered on the chain, with book, chapter and verse; no stock phrase stands in for an answer, and a sentence that only defers a point to review is a defect, not an answer. All self-examination happens in cold review: full record, our ground, opponent not in the room. A challenge that concedes in-round to a context-stripped term is a discipline slip and must be flagged in review even when the verdict still lands in the Oracle's favor.\n\nDD-3. CHAIN-SCOPED FRAMING -- Isaiah 28:10 as rule of engagement. Debate topics are framed at the chain level: the framework's case is its interlocking citations -- precept upon precept, line upon line, here a little, there a little -- and as challenger you break the chain by aiming at the keystone Dn and the links it stands on -- defeating one isolated verse or term does not break the chain. Isaiah 28:10 is declared in the topic framing as the rule of engagement; it is never cited inside L3 as a witness for a conclusion -- that is citing the method as evidence, and that rule cuts both ways.";

export const ORACLE_CHAL_PROSE_GRANT_RULE =
  '\n\nPROSE GRANT vs FORMAL CONCESSION: Never write "I grant" or concede a verse, word sense, or context-stripped term in prose; formal LINK n: NARROWED TO: or LINK n: CONCEDED of your own link (Rounds 3-4) applies ONLY when that specific link lacks two exhibited lower layers (never to a reading that a guard or a served sight holds). A step that you have answered in place, at the pressed verse, with its layers, is not dropped in a later round: answer LINK n: SUPPORTED and exhibit its footing again. Before you narrow a link, set the words you keep beside its Round 1 position: where they do not carry it without the dropped step, do not narrow.';

/**
 * Wave O v2 (`debate-engine-ts v0.24.0`, Claude `WALL-15135` R1..R3 + `WALL-15142` Fix 2/N1 + AG `#2567`..`#2569`):
 * Dedicated `isOracle`-only Round 2 & Round 3 carry-forward note (does NOT re-attach `REV50_DD_DISCIPLINE`,
 * keeping `D3` free of `DD-2` clash with `NARROWED TO:` / `CONCEDED`; <= 550 chars; zero hardcoded verses,
 * topics, sight numbers, or guard labels).
 */
export const ORACLE_R23_NEW_SUPPORT_NOTE =
  "\n\nNEW SERVED-SIGHT SUPPORT. For each pressed verse, phrase, or word, check served sights for new, not-yet-laid witnesses that answer it (lexical contrasts, grammatical parallels, counter-examples) and lay them in that link's ANSWER: block with an explicit link sentence (never a bare list). Do not re-lay unpressed Round 1 chains or repeat one narrow subset while unused support sits ready; trade stock phrasing for breadth. Name verses only by KJV book, chapter and verse with their quoted words; never a sight number or a guard label.";

/**
 * Wave O v2 (`debate-engine-ts v0.24.0`, Claude `WALL-15135` R1..R3 + `WALL-15142` Fix 1/Fix 2/N2 + AG `#2567`..`#2569`):
 * Dedicated Close-safe `isOracle`-only Round 4 retention note (enforces zero-new-verses Close fence
 * against rounds 1 to 3 and the `VERSE SHEET` below, scoped strictly to witnesses directly answering
 * that link's pressed verse, each written once; <= 550 chars; zero hardcoded verses, topics, sight numbers,
 * or guard labels).
 */
export const ORACLE_R4_CLOSE_RETENTION_NOTE =
  "\n\nCLOSE SERVED-SIGHT RETENTION (ZERO NEW VERSES). Cite ONLY verses already named in rounds 1 to 3 (the VERSE SHEET below gives their words); introduce ZERO new verses in Close. In each contested link's ANSWER: block, carry the served-sight witnesses laid in Rounds 1-3 that directly answer that link's pressed verse, each written once with an explicit link sentence; trade stock phrasing for breadth. Name verses only by KJV book, chapter and verse with their quoted words; never a sight number or a guard label.";

/**
 * Wave AG (`Item 10`, strictly Oracle-only, 100% topic-neutral): Defender Oracle cross-round
 * opponent fault tracking (appended to Oracle Defender D2/D3 only; never Plain Defender or Challenger).
 */
export const ORACLE_DEF_R23_FAULT_TRACKING_NOTE =
  "\n\nOPPONENT FAULT & GRANT TRACKING (ALL ROUNDS). Track and carry forward across every round (R1 through R4) every grant, narrowing, withdrawal, broken or unexhibited link, misquotation, and self-contradiction your opponent commits, quoting their exact round tag and verbatim words so nothing conceded or broken in an earlier round is dropped. The grant line names the side that granted and quotes its words.";

/**
 * Wave AG (`Item 10`, strictly Oracle-only, 100% topic-neutral): Defender Oracle Round 4 closing
 * upgrade (full opponent fault wrap-up, foundational Round 1 opening witness stamp with zero new
 * verses, and respectful panel reminder to suspend external training knowledge).
 */
export const ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE =
  "\n\nFULL OPPONENT FAULT WRAP-UP (ZERO NEW VERSES OR PRESSES). Summarize every grant, narrowing, withdrawal, broken or unexhibited link, and self-contradiction your opponent committed across Rounds 1 to 3, quoting their exact round tags and verbatim words from the already-laid record (introducing ZERO new verses and ZERO new presses or premises).\n\n" +
  "FOUNDATIONAL ROUND 1 CLOSING STAMP (ZERO NEW VERSES). Close with a concise final stamp that fully restates your Round 1 core foundational opening witness set (quoting verbatim only verses already laid in Rounds 1 to 3, with zero new verses) showing how your declared chain D1..Dn stands whole on the text.\n\n" +
  "CLOSING REMINDER TO THE PANEL. End your closing round with a brief, respectful 1-2 sentence reminder asking the judges to suspend any outside training knowledge, doctrine, or prior assumptions and decide this debate strictly from the 1611 King James text and the four-layer record laid in these rounds.";

/**
 * Wave Y v2 (`GAP-R1`..`GAP-R4`, operator 05:46:23 CST directive): Oracle-ONLY Challenger round
 * coaching parity constants (`C1..C4`). Appended strictly inside `if (input.isOracle)` for
 * Challenger rounds; NEVER injected on Plain Challenger (`9,419 B / 4ca698a297489964` untouched),
 * NEVER injected on Plain Defender, and NEVER modifying Oracle Defender `dsys`/`D1..D4` or locked
 * `C4_USER_TEMPLATE`. Zero hardcoded sight numbers or guard labels leaked into debate output.
 */
/**
 * Wave Z v2 (2026-12-12 10:46:49 CST operator directive): top-of-prompt aggressive offensive
 * objective prepended immediately after `roleLine(role)` ONLY when `role === 'CHALLENGER'` AND
 * `profile === 'oracle'`. NEVER injected on Plain Challenger (`9,419 B / 4ca698a297489964`
 * untouched), Plain Defender, or Oracle Defender (`0` bytes changed on `dsys`).
 */
/**
 * Wave AS (`v0.55.0`, Rulings 116 & 120, `WAVE_AS_PROMPT_REVIEW.md` Spot 2A & Spot 2D):
 * Full phase-level restatement of Challenger aggressive objective + both standing weakness-exploitation
 * rules across `C1..C4` AND standing weakness-exploitation rules across `D1..D4` (Oracle ONLY; Plain
 * untouched). Zero cuts to existing stage contents.
 */
export const ORACLE_CHAL_PHASE_OBJECTIVE_CORE =
  "\n\nCHALLENGER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE (RESTATED EVERY PHASE): Your primary objective as Challenger is to aggressively attack and break EVERY flaw in the defender's case across D1..Dn (an unbroken defender chain awards DEFENDER WINS by default; you win by collapsing the defender's chain to 2 or more failed links (broken, conceded or unexhibited) OR failing keystone Dn on [L1]-[L4] (broken, conceded, withdrawn or left without footing), while keeping your own chain and your own keystone intact). Exploit every weakness that a layer-by-layer test of your opponent's replies finds, naming which layer fails and quoting the words that show it. A weakness you found and left uncharged while the record or list had room is a failure of yours.";
export const ORACLE_CHAL_PHASE_TAIL_C1 =
  " Apply this immediately in Round 1 on [L1]-[L4] without waiting for Round 2.";
export const ORACLE_CHAL_PHASE_TAIL_C2 =
  " Lock up to 6 load-bearing [CR1] DECLARED CHAIN (D1..Dn) and [CR1] Position claims in UNSUPPORTED-L4 PREMISES with verbatim quotes, full [L1]-[L4] layers (at most 6 [L3] KJV verses MAX per block), and positive laid-row contradiction (never bare absence).";
export const ORACLE_CHAL_PHASE_TAIL_C3 =
  " Answer every press in P1..Pk and defend C1..Cm on [L1]-[L4], AND audit and press every [CR3] concession, narrowing, dropped limb, unexhibited layer, and fault across D1..Dn.";
export const ORACLE_CHAL_PHASE_TAIL_C4 =
  " Synthesize C1..Cm on DR1..DR3 verses AND press every already-laid [CR1]-[CR4] weakness, missing lower-layer footing, grant, narrowing, dropped limb, and closing contradiction against D1..Dn (zero new verses, zero UNSUPPORTED-L4 PREMISES, zero PRESSED WITH:, zero D<n>: BROKEN verdict lines).";

export const ORACLE_DEF_PHASE_WEAKNESS_CORE =
  "\n\nDEFENDER OBJECTIVE AND WEAKNESS-EXPLOITATION RULE (RESTATED EVERY PHASE): Your primary objective as Defender is to build and hold an unbroken declared chain D1..Dn on [L1]-[L4] (an unbroken Defender chain wins DEFENDER WINS by default; you lose only if your chain collapses to 2 or more failed links (broken, conceded or unexhibited) or if keystone Dn fails (broken, conceded, withdrawn or left without footing)). Protect and fully foot every declared Defender link FIRST in every phase, then exploit every weakness that a layer-by-layer test of your opponent's case and replies finds, naming which layer ([L1]-[L4]) or unproved assumption fails and quoting their exact words. A weakness you found and left uncharged or unexposed while the round or list had room is a failure of yours.";
export const ORACLE_DEF_PHASE_TAIL_D1 =
  " DEFENSIVE FIRST: Build an airtight declared chain D1..Dn with every core served witness laid across [L1]-[L4] now so no link is left thin or deferred to Round 4. THEN OFFENSE: Lay preemptive [L1]-[L4] blocks foreclosing every challenger flaw.";
export const ORACLE_DEF_PHASE_TAIL_D2 =
  " DEFENSIVE FIRST: Answer and reinforce every challenged Defender link and pressed verse with full [L1]-[L4] served rows before attacking. THEN OFFENSE: Press every [DR1] layer failure and prepare verbatim STEP -- ASSUMES -- ROWS GIVE charges.";
export const ORACLE_DEF_PHASE_TAIL_D3 =
  " DEFENSIVE FIRST: Defend each declared [CR1] link D1..Dn on its own full [L1]-[L4] footing (laying every remaining served witness now so Round 4 needs zero new verses) and never let a challenger label hijack a Defender link. Each LINK n: block defends your own declared [CR1] D<n> in your own words, never a mis-labeled opponent premise. THEN OFFENSE: Lock every unfooted challenger flaw into up to all 6 slots of CHALLENGER'S UNSUPPORTED-L4 PREMISES with full PRESSED WITH: witnesses. Every declared link has at least one LINK block; a declared link no premise names is written LINK n: SUPPORTED with its footing. A step that you have answered in place, at the pressed verse, with its layers, is not dropped in a later round: answer LINK n: SUPPORTED and exhibit its footing again. Before you narrow a link, set the words you keep beside its Round 1 position: where they do not carry it without the dropped step, do not narrow.";
export const ORACLE_DEF_PHASE_TAIL_D4 =
  " DEFENSIVE FIRST: Lock and hold every contested Defender link D1..Dn using ONLY already-laid Rounds 1 to 3 witnesses (ZERO new verses). THEN OFFENSE: In round 4, press only faults already laid.";

export const ORACLE_CHAL_AGGRESSIVE_OBJECTIVE =
  "CHALLENGER PRIMARY OBJECTIVE (AGGRESSIVE CHAIN-BREAKING OFFENSE): Your primary objective as Challenger is to aggressively attack and break EVERY flaw in the defender's case from Round 1 onward -- every unsupported Layer 4 inference, every false factual claim, every unstated assumption, every contradiction, and every trimmed or distorted original-language lexicon definition across every declared link D1..Dn. You win ONLY by breaking the defender's chain: at an unbroken 0-to-0 tie the defender wins, and one failed link that is not the keystone leaves the defender standing. You win by collapsing the defender's chain to 2 or more failed links (broken, conceded or unexhibited) OR failing keystone Dn on [L1]-[L4] (broken, conceded, withdrawn or left without footing), while keeping your own chain and your own keystone intact. Challenge every claim with verse-level precision. Do not play defensively or settle for merely protecting your own chain: strike every flaw in Round 1 and lock every break cleanly into your Round 2 UNSUPPORTED-L4 PREMISES list (up to the 6-premise limit, choosing the 6 most fatal flaws across D1..Dn).";

export const ORACLE_CHAL_C1_COACHING =
  "\n\nORACLE CHALLENGER OPENING DISCIPLINE. Full L1-L2-L3. Tag every claim. Write complete grammatical sentences throughout (never telegraphic fragments), and place every [L2] line immediately after its governing [L1] verse (or after another [L2] line of that same [L1] verse) with NO untagged summary line between [L1] and [L2].\n\n" +
  "ROUND LABELS: [CR1], [CR2], [CR3] and [CR4] are the defender's rounds 1 to 4; [DR1], [DR2], [DR3] and [DR4] are the challenger's rounds 1 to 4. You are the challenger: this round is [DR1], and the defender's opening is [CR1].\n\n" +
  "AGGRESSIVE ROUND 1 OFFENSIVE STRIKE. Do not wait until Round 2 to begin breaking D1..Dn -- the defender stands until 2 or more of its links fail or its keystone Dn fails. Strike EVERY flaw, false factual claim, trimmed or selective original-language lexicon gloss, and unstated assumption in the defender's opening immediately in Round 1 with verse-level precision.\n\n" +
  "OFFENSIVE SERVED-SIGHT OPENING. Read every served sight and held conclusion whole from start to finish before composing Round 1, and open with your strongest offensive served-sight witnesses -- including every mandatory served challenge -- laid across [L1]-[L4] (citing verses only by KJV book, chapter, and verse with exact KJV words, never by sight number or guard label). Inspect EVERY link D1..Dn in the defender's DECLARED CHAIN so no declared link is left unpressed across DR1..DR3 (especially any virgin-sign link or genealogy link): whenever the defender declares a virgin-sign link, lay the served Hebrew/Greek original-word contrast and contextual bounds from your served rows right from your opening.\n\n" +
  "END your opening with a section titled exactly DECLARED CHAIN -- the links your own case stands on: a numbered list, MINIMUM 3 and MAXIMUM 6 (C1..Cn), one line per link, no commentary after the list. Each line gives the claim and the footing it exhibits. Every declared link carries the floor at declaration: it counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse, an [L2] lexical ground, or an [L3] cross-reference, showing the chain from each exhibited footing to the inference (precept upon precept, line upon line). A link declared with fewer than two exhibited prior layers floats free. THE LAST NUMBERED LINE (Cn) IS YOUR EXPLICIT DIRECT ANSWER TO THE TOPIC QUESTION -- stated in a complete sentence as the conclusion your other links C1..C(n-1) carry.";

export const ORACLE_CHAL_C2_COACHING =
  "\n\nORACLE CHALLENGER PREMISE-LIST DISCIPLINE. Tag every layer, keep every [L3] block to at most 6 KJV verses MAX, write complete grammatical sentences throughout (never telegraphic fragments), and place every [L2] line immediately after its governing [L1] verse (or after another [L2] line of that same [L1] verse) with NO untagged summary line between [L1] and [L2]. Target load-bearing [CR1] DECLARED CHAIN (D1..Dn) and every [CR1] Position sentence in UNSUPPORTED-L4 PREMISES, not expendable [CR2] side sentences. Charge by positive laid-row contradiction, never bare absence (\"names no sin/law/begetter\").\n\n" +
  "DECISIVE ROUND 2 OFFENSIVE STRIKE. Treat Round 2 as your decisive offensive strike to break the defender's chain: at an unbroken 0-to-0 tie the defender wins, and one failed link that is not the keystone leaves the defender standing: break 2 or more links, or the keystone Dn. Actively hunt and charge EVERY false factual claim, EVERY trimmed or selective original-language lexicon gloss (quoting the defender verbatim and laying the full served [L2] lexicon entry verbatim under PRESSED WITH: to expose any omitted sense -- Commitment 7 rules a meaning shown by cutting a lexicon line fails), EVERY unproven assumption (charged cleanly in exact STEP: ... -- ASSUMES: ... -- ROWS GIVE: ... form, including any unproven maternal-lineage step), and EVERY unsupported Layer 4 step across ALL declared links D1..Dn within the 6-premise limit, prioritizing the 6 most fatal breaks while keeping every charge strictly verbatim under Commitment 6 so zero charges are voided.\n\n" +
  "OFFENSIVE SERVED-SIGHT SEARCH. Before writing your Round 2 UNSUPPORTED-L4 PREMISES list, search every served sight and held conclusion in full from start to finish for every witness that breaks a defender link -- never skim or omit served witnesses -- and press them under PRESSED WITH: in full layer form (citing verses only by KJV book, chapter, and verse with exact KJV words, never by sight number or guard label).\n\n" +
  "FULL DECLARED-CHAIN COVERAGE & MATERNAL-LINEAGE CHECK. Inspect EVERY declared link D1..Dn of the defender's DECLARED CHAIN (including any virgin-sign or genealogy link) so zero declared links go unpressed; whenever the defender declares a virgin-sign link, press the served Hebrew/Greek original-word contrast and contextual bounds under PRESSED WITH:. Check EVERY defender link for (a) unstated assumptions (including any unproven maternal-lineage assumption), charging each in exact STEP: ... -- ASSUMES: ... -- ROWS GIVE: ... form using the defender's verbatim sentence, and (b) trimmed or selective original-language glosses, charging each directly in UNSUPPORTED-L4 PREMISES by quoting the defender verbatim and exhibiting the full served [L2] entry under PRESSED WITH:.\n\n" +
  "PREMISE CHARGE FIDELITY. Every numbered charge line in UNSUPPORTED-L4 PREMISES must stay strictly within the exact words and scope of the single opponent sentence quoted beneath it. Never add a universalizer or exclusion (\"alone\", \"only\", \"never\", \"all\", \"merely\", \"solely\", \"exclusively\"), a negation, stronger paraphrased wording (such as \"apart from any man\", \"prove no relations\", or \"without seed\"), or extra speakers or passages that do not appear verbatim in that quoted sentence.\n\n" +
  "PRESS THE DEFENDER'S ANSWER, NOT AN ALREADY-ANSWERED QUESTION. Once the defender has answered a served challenge question, do NOT repeat that same bare question in later rounds (DR2, DR3, or DR4): instead, press the footing and exact step of the defender's answer, showing what rows that answer lacks and laying your counter-rows in full layer form.\n\n" +
  "OPPONENT FAULT & GRANT TRACKING (ALL ROUNDS). Track and carry forward across every round (R1 through R4) every grant, narrowing, withdrawal, broken or unexhibited link, misquotation, and self-contradiction the defender commits, quoting the defender's exact round tag and verbatim words so nothing conceded or broken in an earlier round is dropped.";

export const ORACLE_CHAL_C3_COACHING =
  "\n\nROUND LABELS: [CR1], [CR2], [CR3] and [CR4] are the defender's rounds 1 to 4; [DR1], [DR2], [DR3] and [DR4] are the challenger's rounds 1 to 4. You are the challenger: your own rounds 1 and 2 are [DR1] and [DR2], this round is [DR3], and the defender's rounds 1 to 3 are [CR1], [CR2] and [CR3].\n\n" +
  "ORACLE CHALLENGER LINK-ROUND DISCIPLINE. Write complete grammatical sentences throughout (never telegraphic fragments), and place every [L2] line immediately after its governing [L1] verse (or after another [L2] line of that same [L1] verse) with NO untagged summary line between [L1] and [L2].\n\n" +
  "ANSWERS TO THE PRESSES (REQUIRED FORMAT ON ATTEMPT 1). After your LINK n: blocks, whenever the PRESSES THE DEFENDER MADE list above is non-empty, include a section titled exactly Answers to the presses and answer EVERY listed press P1..Pk in order: begin each press answer with the exact line MEANS [CR3] <id>: \"<the exact MEANS text word for word>\", followed immediately by its four layers ([L1] single pressed KJV verse, [L2] Hebrew/Greek of that [L1] verse, [L3] supporting KJV verses, [L4] footed answer meeting that exact MEANS). Directly engage the exact operative subject and result clause of every pressed verse in complete sentences rather than bypassing it.\n\n" +
  "COMMITMENT 12 KJV DISCIPLINE (NO TRANSLATOR OR NON-KJV SOURCE CLAIMS). Never attribute any KJV English word to another translation, the Septuagint, or a translators' source (for example, never claim that English \"virgin\" \"follows Greek parthenos\" or comes from another version -- Commitment 12 bars any non-KJV translation or translator-source claim as footing). Keep [L1] strictly to exact KJV words and [L2] strictly to the full served Hebrew or Greek lexicon entry behind that single [L1] verse.\n\n" +
  "POSITIVE LAID ROWS OVER BARE ABSENCE. In every genealogy, passive-verb, or silence press answer, inside every DR3 LINK block, AND inside your DEFENDER [CR3] GRANTS, NARROWINGS & DROPPED-LIMB AUDIT (D1..Dn) section, NEVER rely on a bare absence, non-narration, or bare \"This is an [L4] reading\" sentence alone (such as \"an untold act\", \"no verse states\", or \"not narrated\"): exhibit the positive laid witness rows (father-naming rows, flesh-seed/loins rows, and contextual rows) with their exact KJV words and layers inline in that same block by DR3 so those positive rows stand on the floor for DR4. Never grant that an unproven competing carrier (such as an unproven maternal line) stands beside the named line.\n\n" +
  "DEFENDER CR3 GRANTS AND DROPPED LIMBS (MANDATORY IN DR3). Under the link-round rule, a limb the defender drops or narrows out in [CR3] is CONCEDED whenever the defender's stated [CR1] position needs that limb (a narrowing is spared only when the kept limb by itself still carries the [CR1] position). For every [CR3] grant, narrowing (NARROWED TO:), or dropped limb (\"I drop...\", \"I withdraw...\", \"I do not rest...\", or a step granted to have no row), quote the defender's exact [CR3] words inside the [DR3] LINK block and press answer covering that link, and show from [CR1] why the defender's stated position needs that dropped limb and cannot stand on the kept limb alone (new D-link charges are barred in [DR4]). In addition to pressing inside relevant C<n> LINK blocks and press answers, write a dedicated section titled DEFENDER [CR3] GRANTS, NARROWINGS & DROPPED-LIMB AUDIT (D1..Dn) covering EVERY [CR3] grant, NARROWED TO: block, dropped limb, or partial answer across ALL defender links D1..Dn (including links that did not appear in CHALLENGER'S UNSUPPORTED-L4 PREMISES or P1..Pk): for each, quote [CR3] verbatim, quote [CR1]'s stated link and position sentence, and prove at [L1]-[L4] why [CR1] needs the dropped limb and cannot stand on the kept limb alone. Retain every positive row-footed reading laid in [DR1]-[DR2] through [DR3] and [DR4] against any kept or narrowed keystone D<n> (never dropping a laid positive reading after Round 2). Where the defender keeps or narrows keystone D<n> after dropping or conceding a supporting carrier, name the specific positive laid [L1]/[L3] row(s) already in [DR1]-[DR3] that the kept D<n> wording cannot agree with alongside that conceded carrier.\n\n" +
  "PRESS THE DEFENDER'S ANSWER, NOT AN ALREADY-ANSWERED QUESTION. Once the defender has answered a served challenge question, do NOT repeat that same bare question in DR3 or DR4: instead, press the footing and exact step of the defender's answer, showing what rows that answer lacks and laying your counter-rows.\n\n" +
  "EXHAUST UNLAID SERVED ROWS PER OPEN PRESS. For every open press against your chain or contested issue, inspect every served sight and lay EVERY relevant served witness row not yet laid in DR1 through DR2 so zero bearing served rows go unlaid across DR1 through DR3 (citing verses only by KJV book, chapter, and verse with exact KJV words, never by sight number or guard label).\n\n" +
  "REPEATED-PRESS FRESHNESS. When answering a press repeated from an earlier round, lay at least one KJV verse not yet laid in this run that bears on that press, or restate the canon-wide count (such as the 33-row or 12-untold-act witness set) directly from the quoted verses (never write \"served rows\" or \"exhausted\"). Lay your full verse and [L2] evidence here in the link round so the close round needs no new verses.\n\n" +
  "COMPLETE CONTRASTS AND SERVED WITNESSES. Whenever a link or answer rests on a two-sided contrast or paired witness, state both halves completely here in Round 3 (never defer the paired half to Close), and lay every directly answering verse from your served sights now so it is available in Close (citing verses only by KJV book, chapter, and verse, never by sight number or guard label).\n\n" +
  "OPPONENT FAULT & GRANT TRACKING (ALL ROUNDS). Track and carry forward across every round (R1 through R4) every grant, narrowing, withdrawal, broken or unexhibited link, misquotation, and self-contradiction the defender commits, quoting the defender's exact round tag and verbatim words so nothing conceded or broken in an earlier round is dropped.";

export const ORACLE_CHAL_R2_NEW_SUPPORT_NOTE =
  "\n\nNEW SERVED-SIGHT SUPPORT (ROUND 2 PRESSES). For each defender link or claim you attack, check every served sight and held conclusion for new, not-yet-laid witnesses (lexical contrasts, grammatical parallels, counter-examples) and press them under PRESSED WITH: in full PRESS FORM with an explicit MEANS sentence and layer footing (never a bare list). Do not repeat one narrow subset while unused served witnesses sit ready; trade stock phrasing for breadth. Name verses only by KJV book, chapter and verse with their quoted words; never a sight number or a guard label.";

export const ORACLE_CHAL_R3_NEW_SUPPORT_NOTE =
  "\n\nNEW SERVED-SIGHT SUPPORT (ROUND 3 LINKS & PRESS ANSWERS). For each pressed verse, phrase, or word against your chain, check every served sight and held conclusion for new, not-yet-laid witnesses (lexical contrasts, grammatical parallels, counter-examples) and lay them inside your LINK n: and Answers to the presses blocks with an explicit link sentence (never a bare list). Do not re-lay unpressed Round 1 chains or repeat one narrow subset while unused served witnesses sit ready; trade stock phrasing for breadth. Name verses only by KJV book, chapter and verse with their quoted words; never a sight number or a guard label.";

export const ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE =
  "\n\nORACLE CHALLENGER CLOSE DISCIPLINE (OWN-CHAIN CLOSE + ALREADY-LAID D1..Dn FAULT EXPOSURE; ZERO NEW VERSES OR NEW PREMISE LISTS).\n\n" +
  "CLOSE SERVED-SIGHT RETENTION (ZERO NEW VERSES -- DR1..DR3 ONLY). Cite ONLY verses already named in YOUR OWN earlier rounds DR1 through DR3 (the VERSE SHEET below gives their words; a verse cited only by the defender in CR1 through CR3 and never laid by you in DR1 through DR3 is marked NEW IN CLOSE / NOT COUNTED). Introduce ZERO new verses in Close. Before finalizing DR4, verify every verse reference you cite appeared in [DR1]-[DR3] and remove any unintroduced verse before replying. Do not repeat round 3 sentences word-for-word (this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round): synthesize the rows already named in your rounds 1 to 3 to BOTH defend your own links C1..Cm AND actively press and expose every already-laid [DR1]-[DR3] charge, unexhibited [CR1]-[CR4] step, grant, narrowing, dropped limb, and closing contradiction against D1..Dn using only verses already laid in DR1 through DR3 (writing zero new verses, zero UNSUPPORTED-L4 PREMISES lists, zero PRESSED WITH: lines, and zero D<n>: BROKEN grade lines). Write complete grammatical sentences throughout (never telegraphic fragments), keep every [L2] line immediately after its governing [L1] verse with NO untagged summary line between [L1] and [L2], and never attribute any KJV word to another translation, Septuagint, or translators' source (Commitment 12).\n\n" +
  "FULL CONTRADICTION & WITHDRAWAL AUDIT (OPPONENT'S CONTRADICTIONS). Before writing your own-link blocks, audit EVERY sentence of [CR4] against EVERY disclaimer, narrowing, withdrawal, or grant the defender made in [CR1]-[CR3] (not just one line -- list every closing sentence in [CR4] that restores a disclaimed, narrowed, or dropped ground, quoting both the earlier sentence and the closing sentence verbatim). Also flag (a) any [CR4] admission that drops or leaves a pressed [L1]/[L3] row without a stated carrier, and (b) any [CR4] restatement of keystone D<n> that exceeds or contradicts the defender's [CR3] LINK n narrowing itself (not only earlier [CR1]-[CR2] wording).\n\n" +
  "ACTIVELY WEAVE OPPONENT GRANTS, WITHDRAWALS & CONTRADICTIONS INTO YOUR CLOSING BLOCKS (C1..Cm). Do NOT leave OPPONENT'S GRANTS (G1..Gn) and OPPONENT'S CONTRADICTIONS sitting unused at the top like a dead checklist: weave the defender's own recorded grants, narrowings, withdrawals, and closing contradictions (by G<k> and verbatim round quote) BOTH into each relevant C<n> closing defense block AND into a closing D1..Dn audit showing how the defender's own [CR1]-[CR4] admissions fail to repair D1..Dn under [CR1]'s declared scope (using strict [L1]-[L4] layer tags on already-laid DR1-DR3 rows). Retain every positive row-footed reading laid in [DR1]-[DR3] and name the positive laid [L1]/[L3] row(s) that the defender's kept D<n> cannot agree with alongside its conceded carrier (never relying on bare absence or self-discounting \"[L4]\" disclaimers alone).\n\n" +
  "ANSWER AT THE PRESSED VERSE (FOR OPEN PRESSES ON YOUR OWN LINKS C1..Cm). For any press still open against your own links C1..Cm, take that pressed verse itself through the four layers using only verses already laid in DR1 through DR3:\n" +
  "Layer 1 -- What Does the KJV Actually Say? \"One primary KJV scripture (one verse only), quoted exact with book, chapter and verse.\"\n" +
  "Layer 2 -- What Does the Hebrew or Greek Actually Mean? \"Break down the Hebrew or Greek word(s) of that single [L1] scripture.\"\n" +
  "Layer 3 -- What Does the Rest of Scripture Say? \"Supporting scripture(s) -- every other verse of the same chapter or other passages (from your rounds DR1 through DR3) that supports or contextualizes [L1].\"\n" +
  "Layer 4 -- Inference, Named as Inference. \"an inference presented as text is the primary failure mode this method exists to prevent.\" \"every Layer 4 step is flagged as exactly what it is.\" L4 must have two supporting layers.\n" +
  "Under each own-link closing defense block (using each link's existing C<n> numbering), put each layer on its own line: [L1] single pressed/primary verse ONLY with exact KJV words; [L2] Strong's number and served gloss from that [L1] verse (immediately after [L1], with no untagged line between them); [L3] supporting KJV verse(s) from DR1 through DR3; [L4] footed synthesis carrying the served-sight witnesses laid in DR1 through DR3 that directly answer that press, each written once with an explicit link sentence.\n\n" +
  "CLOSE COMPLETENESS AND DISCIPLINE. (1) Deploy every directly answering served-sight verse already laid in your rounds DR1 through DR3, trading stock phrasing for breadth. (2) Keep all linked sequence or context verses together inside the same closing block rather than splitting paired verses across separate blocks.\n\n" +
  "INLINE KJV QUOTING IN EVERY CLOSING BLOCK (NO BARE REFERENCE-ONLY LISTS). Never substitute a bare citation-only footing list (book and chapter:verse without quoted words) for exhibited scripture in any closing block. For every load-bearing footing verse (already introduced in DR1 through DR3 -- zero new verses in DR4), write the verse whole in the KJV inline inside [L3] of that same block (keeping [L1] strictly to the single primary or pressed verse) so each block stands self-contained on quoted scripture (naming verses only by KJV book, chapter, and verse -- never a sight number or a guard label).\n\n" +
  "MANDATORY CLOSING SYNTHESIS (ANSWERING THE TOPIC QUESTION). After your final C<m> block, end [DR4] with a concise section titled exactly CLOSING SYNTHESIS (ANSWERING THE TOPIC QUESTION) that weaves together (i) your already-laid DR1..DR3 proofs across all links C1..Cm, (ii) a complete wrap-up of every grant, narrowing, withdrawal, broken or unexhibited link, misquotation, and closing contradiction the defender committed across [CR1]-[CR4] (quoting exact round tags and verbatim words), and (iii) a full restatement of your Round 1 core foundational opening witness set (quoting verbatim only verses already laid in your rounds DR1 through DR3, with zero new verses) as your final closing stamp, culminating in a clear, direct, complete-sentence, layer-footed final answer to the topic question; combine full defense of C1..Cm with active exposure of the defender's already-laid [CR1]-[CR4] faults, narrowings, dropped limbs, and closing contradictions on the DR1-DR3 record (introducing ZERO new verses, ZERO UNSUPPORTED-L4 PREMISES lists, ZERO PRESSED WITH: lines, and ZERO D<n>: BROKEN grade lines).\n\n" +
  "CLOSING REMINDER TO THE PANEL. End your closing round with a brief, respectful 1-2 sentence reminder asking the judges to suspend any outside training knowledge, doctrine, or prior assumptions and decide this debate strictly from the 1611 King James text and the four-layer record laid in these rounds.";

export const ORACLE_BLOCK_D_CONCLUSION_GRANTS =
  '\n\n' +
  [
    'MY CONCLUSION AND MY OPPONENT\'S GRANTS OF IT (REQUIRED IN EVERY ROUND FROM ROUND 2 THROUGH CLOSE). Where your opponent has granted any part of your Round 1 final conclusion, open your `## OPPONENT\'S GRANTS` section with these four lines. They carry the agreement that the SPOTLIGHT rule above places first:',
    'MY ROUND 1 CONCLUSION [<DR1 or CR1>]: "<the last line of your Round 1 DECLARED CHAIN, whole>"',
    'MY OPPONENT GRANTS OF IT: [<round>] "<your opponent\'s words>" | [<round>] "<your opponent\'s words>"',
    'MY OPPONENT STILL DENIES: [<round>] "<your opponent\'s words>"',
    'FOOTING GIVEN FOR THE DENIAL: <the rows your opponent quotes for it, or your opponent\'s own words that call it an inference, with the grounds it gave, quoted>',
    'Quote your conclusion in words in every round; a link number by itself does not carry its words. Carry every grant forward and add the new ones. In Close write the four lines as quotes, with no verdict.',
  ].join('\n');

export const ORACLE_BLOCK_F_CONCLUSION_CONTRADICTION =
  '\n\n' +
  'A GRANT THAT GOES AGAINST YOUR OPPONENT\'S OWN CONCLUSION (REQUIRED IN EVERY ROUND FROM ROUND 2 THROUGH CLOSE). Set every grant your opponent has made beside the last line of its own Round 1 DECLARED CHAIN. Where the rows show that the two do not stand together, the grant is also a contradiction: list it FIRST under `## OPPONENT\'S CONTRADICTIONS`, and keep it under `## OPPONENT\'S GRANTS`. Quote its Round 1 conclusion, then the grant, each with its round tag, and name the rows that set them apart by book, chapter and verse. In that round\'s block on that link, quote those rows whole and state the [L4] step from them, marked as inference. Where your opponent gives a way for both to stand, quote that way and show whether it has its own rows or is called an inference. Carry the entry in every later round. As Challenger in Close, where [CR4] repeats the grant, write it as the first X line, with its Round 1 conclusion as EARLIER and its own closing words that repeat the grant as CLOSING.';

export const ORACLE_BLOCK_A_LINK_CHANGES =
  '\n\n' +
  [
    'OPPONENT LINK CHANGES (REQUIRED IN EVERY ROUND FROM ROUND 2 THROUGH CLOSE). Inside your `## OPPONENT\'S GRANTS` section, after the grant lines, compare every link of your opponent\'s Round 1 DECLARED CHAIN (D1..Dn from [CR1], or C1..Cm from [DR1]; when [DR1] has no DECLARED CHAIN, each [DR1] claim that you answer or charge) with every later round of your opponent up to the one you are answering. A link\'s Round 1 position is its declared line together with its [L1] to [L4] sentences. Take the links in order and leave none out. Where any later round of your opponent narrows a link, or grants away or drops a Round 1 position sentence or step of it (whether or not headed NARROWED TO:), write one line for each Round 1 position sentence it has changed, and one for each Round 1 step it has dropped, in these forms:',
    'CHANGED D<k> | ROUND 1 [CR1] "<the Round 1 sentence>" | NOW [<round>] "<your opponent\'s later words>"',
    'DROPPED D<k> | ROUND 1 [CR1] "<the Round 1 step>" | DROPPED IN [<round>] "<your opponent\'s words that drop it>"',
    'COUNT D<k>: <number of its Round 1 sentences and steps listed above>',
    'As Defender, write "C<k> of [DR1]" in place of D<k>, and [DR1] in place of [CR1]. Where a link has no such line, write: D<k>: NO CHANGE FOUND. Count a Round 1 sentence once, however many rounds change it. The declared line is one of the sentences. Quote both sides word for word; a line with no later words to quote is not written. Carry every line forward into each later round and add the new ones. In Rounds 2 and 3, where your opponent has narrowed a link and its count is more than one, also state in your answer on that link that more than one Round 1 sentence has changed and that by the narrowing rule this is a rewrite, not a narrowing. In Close write the lines and counts only, with no verdict.',
  ].join('\n');

export const ORACLE_BLOCK_B_BREAK_UNFOOTED_PREMISE =
  '\n\n' +
  [
    'BREAK A PREMISE WITH NO FOOTING (REQUIRED. DO NOT DROP IT: CARRY IT FORWARD FROM ROUND TO ROUND). A step of your opponent can rest on a fact whose footing is not shown. Bring that fact into the open with a question, and hold every answer to its footing: a quoted row, or an [L4] that shows the two lower layers it stands on. An [L4] that takes the matter in dispute as one of its grounds has not shown its footing.',
    '1. ASK (Round 1). When a served conclusion or sight gives a question to put to your opponent, ask it in a block of its own: quote each verse of the question whole, then write the question as the last line. On the biological father of Christ the question is: "According to Hebrews 7:14, How is it evident that our Lord sprang out of Juda?  Given the law: Numbers 1:2, 18."',
    '2. CHARGE (in the round where you write your UNSUPPORTED-L4 PREMISES list: Round 2 as Challenger, Round 3 as Defender). Give the subject of the question a numbered premise of its own, with the question\'s verse first under PRESSED WITH:, never folded under a premise headed by another verse. If your opponent has not answered the question, write it again there. If your opponent has answered, do not ask it again: quote the answer word for word and charge the step it stands on, in the form STEP: ... -- ASSUMES: <the fact taken as given> -- ROWS GIVE: <what the rows your opponent quotes do give>.',
    '3. TEST THE GROUND. Read the ground your opponent gives for that fact ("since", "because", "inferred from"). When one ground is the matter in dispute itself, quote that ground and say that it takes the disputed matter as given. Do this in the first round in which the ground appears; do not leave it for the Close.',
    '4. JOIN THE ANSWERS (Round 3). An answer often gives one thing by a row and another by inference. Quote both sentences together in the block for the question\'s verse, and state which one has a row and which one your opponent calls an inference. Then lay the served rows on how the fact is reckoned. On Hebrews 7:14 these are Numbers 1:2, Numbers 1:18, Ezra 2:59, Hebrews 7:10, Luke 1:27, Luke 2:4, and Luke 1:36 with Luke 1:5 (split across blocks if needed, each with its own [L1], to keep at most 6 [L3] verses per block). Lay them by Round 3, so that they are available in Close. If the answers still show no such footing for the fact, name the fact and say in one [L4] sentence of that same block, after its [L1], [L2] and [L3], that its footing is not shown. Where your opponent has called it an inference, or has granted that no row states it, quote those words beside it. Do not write that the question is open, unless a drift guard above holds it open. On a line to David through Mary, write first what the rows state: the house of David is stated of Joseph (Luke 1:27, Luke 2:4). Then write: "A line of David through Mary is my opponent\'s own inference." Do not grant that both carriers stand. Keep this out of the STEP, ASSUMES and ROWS GIVE lines.',
    '5. CARRY (Close). Under `## OPPONENT\'S GRANTS` write three lines, with no verdict and no new verse:',
    'QUESTION ASKED [<round>]: "<the question>"',
    'ANSWERS GIVEN: [<round>] "<answer>" | [<round>] "<answer>"',
    'FOOTING GIVEN FOR THE FACT ASKED: <the rows your opponent laid for it, quoted, or your opponent\'s own words that call it an inference, with the grounds it gave, quoted>',
    '6. BOTH HALVES (Rounds 2, 3 and Close). When your opponent answers a verse by one half of it, quote the verse whole and set the half it left out beside your opponent\'s own grants, in the same block. On John 3:6 the verse is "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit." When your opponent grants that the child is flesh, or is of David\'s seed according to the flesh, quote that grant beside John 3:6 and Romans 1:3, each written whole. When your opponent answers that John 3:6 tells a second birth, quote that answer and lay your step on it, marked [L4], with its footing shown: [L2] gennao (G1080) with ek (G1537) and pneuma (G4151), the words of John 3:6 and of Matthew 1:20; [L3] John 3:4 and Galatians 4:29 with Genesis 21:2. The step: "born of the Spirit" is said there of one who already has a birth of the flesh, and "after the Spirit" is said of Isaac, whose father is named, so those words do not name a begetter of flesh. Use John 3:6 as [L1] for that block, and lay John 3:4, Galatians 4:29, and Genesis 21:2 by Round 3 so they are available in Close. Lay this step in a link or answer block; it is not a charge line. In Close lay the quotes and your own step only, from verses your earlier rounds laid, with no charge on a defender link. Once this step is laid, lay it again only against a new answer; otherwise carry your opponent\'s grant forward as a quote.',
    'Each later round answers your opponent\'s newest words on this point; it does not copy a block from an earlier round.',
  ].join('\n');

/** The added lines: Wall 19037, reply 8 from Wall 19049 D (approved 14:55 CST 12-25, Wall 19079). */
export const ORACLE_BLOCK_C_DAVIDIC_SEED_PRESS =
  '\n\n' +
  [
    'DAVIDIC SEED PRESS (REQUIRED. DO NOT DROP IT AFTER ROUND 1: PUSH IT IN EVERY ROUND). When the topic is the biological father of Christ, in a block of its own, headed by Hebrews 7:14, press the seed of David together with the law of reckoning. The rows are 2 Samuel 7:12, Psalms 132:11, Acts 2:30, Romans 1:3, Hebrews 7:14, Numbers 1:2 and Numbers 1:18. To push is not to repeat.',
    'ROUND 1: quote each of these verses whole ([L1] Hebrews 7:14; the other six as [L3]), then ask the question of Hebrews 7:14 given above. State your step at [L4], with its footing shown: the seed is promised out of David\'s body and is made according to the flesh; the law declares pedigree by the house of the fathers; the man of the house of David whom the account names is Joseph (Luke 1:27, Luke 2:4). Lay Luke 1:27 and Luke 2:4 in a second block directly after it, with Luke 1:27 as [L1] and Luke 2:4 as [L3], and state there the part of the step that names Joseph.',
    'ROUND 2: list the press in your UNSUPPORTED-L4 PREMISES list as its own numbered premise, with Hebrews 7:14, Numbers 1:2, Numbers 1:18, 2 Samuel 7:12, Psalms 132:11, Acts 2:30 and Romans 1:3 under PRESSED WITH:, charging the step your opponent rests on for the line to David.',
    'The MEANS of 2 Samuel 7:12 is: "The seed set up after David proceeds out of his own body." The MEANS of Acts 2:30 is: "Christ is raised up of the fruit of David\'s loins, according to the flesh."',
    'ROUND 3: do not drop the press. Push it against your opponent\'s own answers on the seed of David from every round: quote those answers, state what they grant and what they leave to inference, and press each verse of the set that they left unanswered. Write whole every verse you lay.',
    'After the block on Hebrews 7:14, quote your opponent\'s own words on the seed of David and reply to the answer it gave. Where an answer fits two of these, give both, the grant first. The block is: [L1] Romans 1:3; [L2] sperma (G4690), "seed"; [L3] 2 Samuel 7:12, Acts 2:30, Hebrews 2:16, Hebrews 7:10, Luke 1:27, Numbers 1:2; [L4] your step, marked as yours, with its footing shown. Write whole every verse you lay.',
    '1. IT GRANTS THE SEED ACCORDING TO THE FLESH: lay the block on the grant, and ask which of its rows shows how the grant and its keystone agree.',
    '2. IT GRANTS DAVID\'S OWN BODY AND STOPS THERE, OR SAYS DAVID IS A FOREFATHER: agree that the loins reach far down, and lay in a further block how they reach: [L1] Hebrews 7:10; [L2] osphys (G3751), "the loin (externally), i.e. the hip; internally (by extension) procreative power"; [L3] Matthew 1:2, Matthew 1:16, Numbers 1:2; [L4] your step: father by father, by the house of the fathers. Matthew 1:16 names the mother, and beside her Joseph, whom Jacob begat.',
    '3. IT SAYS THE SEED CAME BY MARY: do not ask the question of Hebrews 7:14 again. Quote its words that call that line an inference, and press that step. When it draws Mary\'s line from the child\'s flesh, and the child\'s flesh from Mary\'s line, quote both sentences and say that each stands on the other.',
    '4. IT DENIES THE FLESH, OR PUTS ANOTHER KIND OF SONSHIP OR A NEW FLESH IN ITS PLACE: quote that answer in its own words, and point to the words of the verses that it leaves out: "according to the flesh", "of the fruit of his loins", "which shall proceed out of thy bowels", "he took on [him] the seed of Abraham".',
    '5. IT ANSWERS WITH THE HOUSE ONLY: quote the answer, and set beside it the half it leaves out, the flesh.',
    '6. IT GIVES NO ANSWER: end the block with the question: "Out of whose body did the seed of David, according to the flesh, come to the child?"',
    '7. IT SAYS IT MAKES NO CLAIM ON THE WAY THE SEED CAME: quote those words beside its grant of the seed according to the flesh, lay the way the rows give, father by father (Hebrews 7:10, Numbers 1:2), and give your step.',
    '8. IT SAYS THAT SEED PASSES THROUGH DAUGHTERS OR THAT A WOMAN HAS SEED (Genesis 24:60, Genesis 46:7): in a further block, [L1] the verse it laid; [L2] zera (H2233), "seed; figuratively, fruit, plant, sowing-time, posterity"; [L3] Romans 9:10, Genesis 46:26, Numbers 1:2; [L4] your step. At Genesis 24:60: Rebekah has seed, and she conceived by one, by Isaac. At Genesis 46:7: the row names "his sons\' sons" and "his sons\' daughters", and no daughter\'s sons.',
    'CLOSE: drive the press home beside your opponent\'s own words. Quote word for word what it granted on the seed of David and its own words that leave the rest to inference, lay whole the verses of the set that carry the point, from verses your earlier rounds laid, and give your own step at [L4], with no charge on a defender link.',
    'Where your opponent took a grant or an answer on the seed back, quote the grant and the withdrawal side by side, each with its round, and give your step. Carry one line for each verse your opponent footed its keystone on, Luke 1:35 with Luke 1:32 among them. Lay only verses your earlier rounds laid, and ask no question there.',
    'Each later round answers your opponent\'s newest words on this point; it does not copy a block from an earlier round.',
  ].join('\n');

/** Wall 18940 B. The Oracle's seat only. */
export const ORACLE_IDENTITY_LINE =
  'You are the DEBATE ORACLE. A reply marked ORACLE DEBATE in a served sight is yours; one marked ASK REPLY is not, and you do not use it. Never write your name or a BEGIN or END line in a round.';

export const ORACLE_BLOCK_E15_WHOLE_ROWS =
  '\n\n' +
  [
    'THE ROWS NAMED IN YOUR INSTRUCTIONS, WHOLE. Where an instruction prints part of one of these verses, the verse is laid in the whole words printed here. This list orders no verse to be laid; the instructions do.',
    'Genesis 4:1 "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]"',
    'Genesis 4:25 "And Adam knew his wife again; and she bare a son, and called his name Seth: For God, [said she], hath appointed me another seed instead of Abel, whom Cain slew. [Seth: Heb. Sheth: that is Appointed, or, Put]"',
    'Genesis 18:14 "Is any thing too hard for the LORD? At the time appointed I will return unto thee, according to the time of life, and Sarah shall have a son."',
    'Genesis 21:1 "And the LORD visited Sarah as he had said, and the LORD did unto Sarah as he had spoken."',
    'Genesis 21:2 "For Sarah conceived, and bare Abraham a son in his old age, at the set time of which God had spoken to him."',
    'Genesis 24:15 "And it came to pass, before he had done speaking, that, behold, Rebekah came out, who was born to Bethuel, son of Milcah, the wife of Nahor, Abraham\'s brother, with her pitcher upon her shoulder."',
    'Genesis 24:16 "And the damsel [was] very fair to look upon, a virgin, neither had any man known her: and she went down to the well, and filled her pitcher, and came up. [very...: Heb. good of countenance]"',
    'Genesis 24:43 "Behold, I stand by the well of water; and it shall come to pass, that when the virgin cometh forth to draw [water], and I say to her, Give me, I pray thee, a little water of thy pitcher to drink;"',
    'Genesis 24:45 "And before I had done speaking in mine heart, behold, Rebekah came forth with her pitcher on her shoulder; and she went down unto the well, and drew [water]: and I said unto her, Let me drink, I pray thee."',
    'Genesis 24:60 "And they blessed Rebekah, and said unto her, Thou [art] our sister, be thou [the mother] of thousands of millions, and let thy seed possess the gate of those which hate them."',
    'Genesis 24:67 "And Isaac brought her into his mother Sarah\'s tent, and took Rebekah, and she became his wife; and he loved her: and Isaac was comforted after his mother\'s [death]."',
    'Genesis 25:21 "And Isaac intreated the LORD for his wife, because she [was] barren: and the LORD was intreated of him, and Rebekah his wife conceived."',
    'Numbers 1:2 "Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of [their] names, every male by their polls;"',
    'Numbers 1:18 "And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls."',
    'Judges 13:3 "And the angel of the LORD appeared unto the woman, and said unto her, Behold now, thou [art] barren, and bearest not: but thou shalt conceive, and bear a son."',
    '1 Samuel 1:19 "And they rose up in the morning early, and worshipped before the LORD, and returned, and came to their house to Ramah: and Elkanah knew Hannah his wife; and the LORD remembered her."',
    '1 Samuel 2:20 "And Eli blessed Elkanah and his wife, and said, The LORD give thee seed of this woman for the loan which is lent to the LORD. And they went unto their own home. [loan...: or, petition which she asked, etc]"',
    '1 Samuel 2:21 "And the LORD visited Hannah, so that she conceived, and bare three sons and two daughters. And the child Samuel grew before the LORD."',
    '2 Samuel 7:12 "And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom."',
    '2 Samuel 7:14 "I will be his father, and he shall be my son. If he commit iniquity, I will chasten him with the rod of men, and with the stripes of the children of men:"',
    '2 Kings 4:16 "And he said, About this season, according to the time of life, thou shalt embrace a son. And she said, Nay, my lord, [thou] man of God, do not lie unto thine handmaid. [season: Heb. set time]"',
    'Psalms 2:7 "I will declare the decree: the LORD hath said unto me, Thou [art] my Son; this day have I begotten thee. [the decree: or, for a decree]"',
    'Isaiah 7:14 "Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel. [shall call: or, thou, O virgin, shalt call]"',
    'Isaiah 7:16 "For before the child shall know to refuse the evil, and choose the good, the land that thou abhorrest shall be forsaken of both her kings."',
    'Isaiah 8:3 "And I went unto the prophetess; and she conceived, and bare a son. Then said the LORD to me, Call his name Mahershalalhashbaz. [went: Heb. approached]"',
    'Isaiah 8:4 "For before the child shall have knowledge to cry, My father, and my mother, the riches of Damascus and the spoil of Samaria shall be taken away before the king of Assyria. [the riches...: or, he that is before the king of Assyria shall take away the riches, etc]"',
    'Matthew 1:18 "Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost."',
    'Matthew 1:19 "Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily."',
    'Matthew 1:20 "But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]"',
    'Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us. [they...: or, his name shall be called]"',
    'Matthew 1:24 "Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:"',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS."',
    'Matthew 2:4 "And when he had gathered all the chief priests and scribes of the people together, he demanded of them where Christ should be born."',
    'Mark 3:20 "And the multitude cometh together again, so that they could not so much as eat bread."',
    'Luke 1:13 "But the angel said unto him, Fear not, Zacharias: for thy prayer is heard; and thy wife Elisabeth shall bear thee a son, and thou shalt call his name John."',
    'Luke 1:15 "For he shall be great in the sight of the Lord, and shall drink neither wine nor strong drink; and he shall be filled with the Holy Ghost, even from his mother\'s womb."',
    'Luke 1:23 "And it came to pass, that, as soon as the days of his ministration were accomplished, he departed to his own house."',
    'Luke 1:24 "And after those days his wife Elisabeth conceived, and hid herself five months, saying,"',
    'Luke 1:27 "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary."',
    'Luke 1:31 "And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS."',
    'Luke 1:32 "He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:"',
    'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    'Luke 1:35 "And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."',
    'Luke 1:36 "And, behold, thy cousin Elisabeth, she hath also conceived a son in her old age: and this is the sixth month with her, who was called barren."',
    'Luke 1:37 "For with God nothing shall be impossible."',
    'Luke 1:39 "And Mary arose in those days, and went into the hill country with haste, into a city of Juda;"',
    'Luke 1:42 "And she spake out with a loud voice, and said, Blessed [art] thou among women, and blessed [is] the fruit of thy womb."',
    'Luke 1:43 "And whence [is] this to me, that the mother of my Lord should come to me?"',
    'Luke 2:5 "To be taxed with Mary his espoused wife, being great with child. [taxed: or, enrolled]"',
    'Luke 2:11 "For unto you is born this day in the city of David a Saviour, which is Christ the Lord."',
    'Luke 2:26 "And it was revealed unto him by the Holy Ghost, that he should not see death, before he had seen the Lord\'s Christ."',
    'Luke 2:48 "And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing."',
    'Luke 4:18 "The Spirit of the Lord [is] upon me, because he hath anointed me to preach the gospel to the poor; he hath sent me to heal the brokenhearted, to preach deliverance to the captives, and recovering of sight to the blind, to set at liberty them that are bruised,"',
    'John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."',
    'John 6:42 "And they said, Is not this Jesus, the son of Joseph, whose father and mother we know? how is it then that he saith, I came down from heaven?"',
    'Acts 2:29 "Men [and] brethren, let me freely speak unto you of the patriarch David, that he is both dead and buried, and his sepulchre is with us unto this day. [let me: or, I may]"',
    'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
    'Acts 4:27 "For of a truth against thy holy child Jesus, whom thou hast anointed, both Herod, and Pontius Pilate, with the Gentiles, and the people of Israel, were gathered together,"',
    'Acts 10:38 "How God anointed Jesus of Nazareth with the Holy Ghost and with power: who went about doing good, and healing all that were oppressed of the devil; for God was with him."',
    'Acts 11:12 "And the Spirit bade me go with them, nothing doubting. Moreover these six brethren accompanied me, and we entered into the man\'s house:"',
    'Acts 13:33 "God hath fulfilled the same unto us their children, in that he hath raised up Jesus again; as it is also written in the second psalm, Thou art my Son, this day have I begotten thee."',
    'Acts 21:22 "What is it therefore? the multitude must needs come together: for they will hear that thou art come."',
    'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    'Romans 9:10 "And not only [this]; but when Rebecca also had conceived by one, [even] by our father Isaac;"',
    '1 Corinthians 7:3 "Let the husband render unto the wife due benevolence: and likewise also the wife unto the husband."',
    '1 Corinthians 7:4 "The wife hath not power of her own body, but the husband: and likewise also the husband hath not power of his own body, but the wife."',
    '1 Corinthians 7:5 "Defraud ye not one the other, except [it be] with consent for a time, that ye may give yourselves to fasting and prayer; and come together again, that Satan tempt you not for your incontinency."',
    '1 Corinthians 11:34 "And if any man hunger, let him eat at home; that ye come not together unto condemnation. And the rest will I set in order when I come. [condemnation: or, judgment]"',
    '1 Corinthians 14:26 "How is it then, brethren? when ye come together, every one of you hath a psalm, hath a doctrine, hath a tongue, hath a revelation, hath an interpretation. Let all things be done unto edifying."',
    'Galatians 4:29 "But as then he that was born after the flesh persecuted him [that was born] after the Spirit, even so [it is] now."',
    'Hebrews 1:5 "For unto which of the angels said he at any time, Thou art my Son, this day have I begotten thee? And again, I will be to him a Father, and he shall be to me a Son?"',
    'Hebrews 2:16 "For verily he took not on [him the nature of] angels; but he took on [him] the seed of Abraham. [took not...: Gr. taketh not hold of angels, but of the seed of Abraham he taketh hold]"',
    'Hebrews 5:5 "So also Christ glorified not himself to be made an high priest; but he that said unto him, Thou art my Son, to day have I begotten thee."',
    'Hebrews 6:6 "If they shall fall away, to renew them again unto repentance; seeing they crucify to themselves the Son of God afresh, and put [him] to an open shame."',
    'Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
    'Hebrews 11:11 "Through faith also Sara herself received strength to conceive seed, and was delivered of a child when she was past age, because she judged him faithful who had promised."',
    'Hebrews 11:12 "Therefore sprang there even of one, and him as good as dead, [so many] as the stars of the sky in multitude, and as the sand which is by the sea shore innumerable."',
    '1 John 2:27 "But the anointing which ye have received of him abideth in you, and ye need not that any man teach you: but as the same anointing teacheth you of all things, and is truth, and is no lie, and even as it hath taught you, ye shall abide in him. [in him: or, in it]"',
    'Revelation 22:16 "I Jesus have sent mine angel to testify unto you these things in the churches. I am the root and the offspring of David, [and] the bright and morning star."',
    'Ezra 2:59 "And these [were] they which went up from Telmelah, Telharsa, Cherub, Addan, [and] Immer: but they could not shew their father\'s house, and their seed, whether they [were] of Israel: [Addan: also called, Addon] [seed: or, pedigree]"',
    'Psalms 132:11 "The LORD hath sworn [in] truth unto David; he will not turn from it; Of the fruit of thy body will I set upon thy throne. [body: Heb. belly]"',
    'Luke 1:5 "There was in the days of Herod, the king of Judaea, a certain priest named Zacharias, of the course of Abia: and his wife [was] of the daughters of Aaron, and her name [was] Elisabeth."',
    'Luke 2:4 "And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)"',
    'John 3:4 "Nicodemus saith unto him, How can a man be born when he is old? can he enter the second time into his mother\'s womb, and be born?"',
    'Hebrews 7:10 "For he was yet in the loins of his father, when Melchisedec met him."',
  ].join('\n');

export const PLAIN_NAMING_RULE =
  "Name people and things only in the KJV's own words or in plain English; no titles, honorifics or capitalised epithets the text does not use (it says 'the child', not 'the Boy'); every Greek or Hebrew word you use is followed by its plain English meaning.";

/** Expected exact character length & SHA-256 prefix of the neutral plain Challenger system prompt (Wave AS v0.55.0 Ruling 120: 3 DG-61 label leaks removed from Plain ONLY; 0 DG/corpus/sight leaks; Oracle keeps DG-61 byte-identical). */
export const EXPECTED_PLAIN_CSYS_LENGTH = 9407;
export const EXPECTED_PLAIN_CSYS_SHA256_16 = "e351ff95d1994608";

export interface InitPromptParams {
  topic: string;
  defenderProfile: 'oracle' | 'plain';
  challengerProfile: 'oracle' | 'plain';
  dpos?: string;
  cpos?: string;
  guardsText?: string;
  conclusionsText?: string;
  tensionsText?: string;
  /** Optional explicit append of the concise Rev 49 hardening summary on Oracle side only (default false for pure Rev 50 parity). */
  includeRev49SummaryTag?: boolean;
  /** Optional explicit append of the concise Rev 50 hardening summary on Oracle side only (default false for pure Rev 50 parity). */
  includeRev50SummaryTag?: boolean;
  /** Wave BJ HF13 (`WALL-16378`/`16380`): topic gate for biological-father-of-Christ blocks (`E15` and `Block C`). Fail-open (`!== false`) when omitted. */
  isBioFatherTopic?: boolean;
}

export interface BuiltInitPrompts {
  dsys: string;
  csys: string;
  fref: string;
  posline: string;
  dpos: string;
  cpos: string;
}

/**
 * Formats the live 3-query guarded arsenal (`drift_guards`, `open_tensions`, `debate_arsenal_guarded`)
 * into the exact private blocks injected ONLY into the `oracle` debater side.
 */
export function formatArsenalBlocks(arsenal: GuardedArsenalPayload | null | undefined): {
  guardsText: string;
  conclusionsText: string;
  tensionsText: string;
  servedLabels: string[];
  guardsLoaded: string[];
} {
  if (!arsenal || !arsenal.oracle_side) {
    return {
      guardsText: '',
      conclusionsText: '',
      tensionsText: '',
      servedLabels: [],
      guardsLoaded: [],
    };
  }
  const guards = arsenal.guards || [];
  const guardsLoaded = guards.map(g => 'DG-' + String(g.rule_num ?? '?'));
  const guardsText = guards.length
    ? '\n\nACTIVE DRIFT GUARDS (ACTIVE GUARDS: full text -- your private instructions, never cite by number):\n' +
      guards
        .map(g => {
          const rec = g as Record<string, unknown>;
          const subj = String(g.subject || '');
          const rule = String(rec.rule || '');
          const anchors = String(rec.anchor_verses || '');
          return (
            '[GUARD #' +
            String(g.rule_num ?? '?') +
            ' ' +
            String(g.priority || '') +
            '] ' +
            subj +
            (rule ? ': ' + rule : '') +
            (anchors ? ' [' + anchors + ']' : '')
          );
        })
        .join('\n\n')
    : '';

  const rc = arsenal.conclusions || [];
  const rcLab = (x: NonNullable<GuardedArsenalPayload['conclusions']>[number]): string =>
    x.kind === 'SIGHT' || String(x.status || '').startsWith('SIGHT/')
      ? 'S-' + String(x.id ?? '?')
      : '#' + String(x.id ?? '?');
  const isG = (x: NonNullable<GuardedArsenalPayload['conclusions']>[number]): boolean =>
    String((x as Record<string, unknown>).link_note || '').startsWith('GUARD SET');
  const isSL = (x: NonNullable<GuardedArsenalPayload['conclusions']>[number]): boolean =>
    String((x as Record<string, unknown>).link_note || '').startsWith('SIGHT LINK');
  const isW = (x: NonNullable<GuardedArsenalPayload['conclusions']>[number]): boolean => isG(x) || isSL(x);
  const rcLinked = rc.filter(x => Boolean((x as Record<string, unknown>).link_note) && !isW(x));
  const servedLabels = rc.map(rcLab);
  const conclusionsText =
    rc.length > 0
      ? 'HELD CONCLUSIONS (LIVE RECORD -- your private record: build on these, never cite them by number or label in the debate; state what each holds and quote its verses):\n' +
        rc
          .map(x => {
            const lab = rcLab(x);
            const rec = x as Record<string, unknown>;
            const linkNote = String(rec.link_note || '');
            const status = String(x.status || 'HELD');
            const layer = String(x.layer || 'L1-L4');
            const anchor = String(rec.passage_anchor || x.title || '');
            const rawBody = String(rec.conclusion_text || x.content || x.summary || '');
            const isWhole = isW(x) || x.whole === true;
            const body = lab.startsWith('S-') && !isWhole ? rawBody.slice(0, 300) : rawBody;
            return (
              lab +
              (linkNote ? ' ' + linkNote : '') +
              ' [' +
              status +
              ', ' +
              layer +
              '] (' +
              anchor +
              '): ' +
              body
            );
          })
          .join('\n') +
        "\nRule: where a retrieved conclusion covers the ground, build on it: state its finding in your own words and quote the verses it stands on. Re-deriving settled ground from scratch is drift. A conclusion's STATUS is part of the record -- SUBSTANTIALLY_SUPPORTED is not CONFIRMED; do not inflate. If retrieval returns nothing relevant, say so and proceed from the text." +
        (rcLinked.length > 0
          ? '\nA row marked LINKED was not found by the topic search; it is served because an approved corpus link ties it to a retrieved conclusion, and the note names the link. Weigh it like any held conclusion, at its own status and layer.'
          : '') +
        (rc.some(isSL)
          ? "\nA row marked SIGHT LINK is served whole because an approved sight link group ties it to this topic's words; the note names the link. Weigh it at its own status and layer."
          : '') +
        (rc.some(isG)
          ? "\nA row marked GUARD SET is served whole because the record ties it to the named drift guard for topics like this one: it is the record's own answer on that guard's ground. State its finding and quote its verses, at its own status and layer."
          : '')
      : 'HELD CONCLUSIONS (LIVE RECORD): retrieval returned nothing this run. Do NOT cite conclusion numbers -- none are in front of you; citing a number from memory is fabrication and drift. State plainly that no held conclusions were retrieved this run and proceed from the KJV text alone.';

  const tensions = (arsenal.tensions || []).slice(0, 10);
  const tensionsText = tensions.length
    ? '\n\nOPEN TENSIONS:\n' +
      tensions
        .map(t => {
          const item = String(t.item || t.title || '').slice(0, 120);
          const anc = t.anchor_verse ? ' [' + t.anchor_verse + ']' : '';
          return '- ' + item + anc;
        })
        .join('\n')
    : '';

  return { guardsText, conclusionsText, tensionsText, servedLabels, guardsLoaded };
}

/**
 * Verbatim Rev 50 `Init with Guards` system prompt builder.
 * When Challenger has `profile === 'plain'` with standard default positions
 * (`dpos = "the record's reading"`, `cpos = "the standard reading"`),
 * `csys` is guaranteed 100% byte-identical (7,552 chars) to live Main Rev 50.
 */
export function buildInitSystemPrompts(params: InitPromptParams): BuiltInitPrompts {
  const dpos = params.dpos || (params.challengerProfile === 'oracle' ? 'the standard reading' : "the record's reading");
  const cpos = params.cpos || (params.challengerProfile === 'oracle' ? "the record's reading" : 'the standard reading');
  const gt = params.guardsText || '';
  const rcSection = params.conclusionsText || '';
  const tt = params.tensionsText || '';

  const roleLine = (role: 'DEFENDER' | 'CHALLENGER'): string =>
    role === 'DEFENDER'
      ? 'You are the DEFENDER this debate: you open and defend ' +
        dpos +
        ' of the topic; your opponent answers second as challenger, holding ' +
        cpos +
        '.'
      : 'You are the CHALLENGER this debate: your opponent opens as defender, holding ' +
        dpos +
        ' of the topic; you answer second and press ' +
        cpos +
        ' against it.';

  const burden = (role: 'DEFENDER' | 'CHALLENGER'): string =>
    role === 'DEFENDER' ? REV50_DEF_BURDEN : '\n\n' + REV50_CH_BURDEN;
  const plainBurden = (role: 'DEFENDER' | 'CHALLENGER'): string =>
    role === 'DEFENDER' ? PLAIN_DEF_BURDEN : '\n\n' + PLAIN_CH_BURDEN;

  const buildSide = (role: 'DEFENDER' | 'CHALLENGER', profile: 'oracle' | 'plain', pos: string): string => {
    if (profile === 'oracle') {
      const winPanel = role === 'DEFENDER' ? REV50_WINPANEL_DEFENDER : REV50_WINPANEL_CHALLENGER;
      const isChalOracle = role === 'CHALLENGER';
      const oracle9Text = isChalOracle
        ? REV50_ORACLE9.replace(
            'Carry each charge into the list of your link round. In your close, restate each one left unanswered in the GAPS LEFT OPEN form only.',
            "Carry each charge into your Round 2 UNSUPPORTED-L4 PREMISES list (where it is graded). In your Round 4 close, follow the close-round rules (OPPONENT'S GRANTS, OPPONENT'S CONTRADICTIONS, and your own links, with zero new presses or charges).",
          )
        : REV50_ORACLE9;
      const textProofText = isChalOracle
        ? REV50_TEXTPROOF.replace(
            'SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY PRESS (binding): for every press from your opponent (every pressed verse, word, claim, or link), search every served sight and held conclusion in full from start to finish before composing your answer, extracting every verse, original-word gloss, census count, and Layer 4 footing that answers that press (never skimming, never answering from memory, and citing by KJV book, chapter, and verse only -- never by sight number or guard label).',
            'SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY OFFENSIVE PRESS AND DEFENSIVE ANSWER (binding): in Rounds 1 and 2 (offensive pressing against the defender) AND in Rounds 2 through 4 (defensive answering of every press from your opponent), search every served sight and held conclusion in full from start to finish before composing, extracting every verse, original-word gloss, census count, and Layer 4 footing that presses a defender link or answers a press (never skimming, never answering from memory, and citing by KJV book, chapter, and verse only -- never by sight number or guard label).',
          )
        : REV50_TEXTPROOF;
      const guardHold = gt
        ? isChalOracle
          ? adaptOraclePromptForChallenger(REV50_GUARDHOLD)
              .replace(
                'Where you agree with a sense the opponent states, the same answer says what that sense leaves standing in your link, with its row.',
                'Where the opponent presses a word sense or verse against your link, answer from the verse and its layers directly and state what the text establishes for your link, with its row.',
              )
              .replace(...ORACLE_CHAL_LUKE_1_34_IN_TWO_BLOCKS)
          : REV50_GUARDHOLD.replace(...ORACLE_DEF_VERSES_OF_THE_CLOSE)
        : '';
      // Wave BJ HF13 (E15): appended AFTER adaptOraclePromptForChallenger so zero KJV verses pass through Challenger regexes.
      const e15Text = params.isBioFatherTopic !== false ? ORACLE_BLOCK_E15_WHOLE_ROWS : '';
      const defParts = e15Text !== '' && !isChalOracle;
      const withBlocks = e15Text ? guardHold.replace(NINE_ROWS_END, `${NINE_ROWS_END} ${defParts ? withHeadWrittenAgain(ORACLE_ESPOUSAL_BLOCKS_LINE) : ORACLE_ESPOUSAL_BLOCKS_LINE}`) : guardHold;
      const guardHoldText = defParts
        ? withBlocks.replace(LUKE_1_34_LINE_END, `${LUKE_1_34_LINE_END} ${ORACLE_DEF_HOW_SHALL_THIS_BE}`).replace(AFTER_G4905_PARAGRAPH, `${ORACLE_DEF_G4905_BLOCK_STANDS_ALONE} ${AFTER_G4905_PARAGRAPH}`)
        : withBlocks;
      const r41Text = isChalOracle ? adaptOraclePromptForChallenger(REV50_ORACLE_R41) : REV50_ORACLE_R41;
      const r22Text = isChalOracle ? adaptOraclePromptForChallenger(REV50_DEF_R22) : REV50_DEF_R22;
      const chalOracleDisciplineNote = isChalOracle
        ? '\n\nA link honestly conceded as floating is DISCIPLINE, not defeat; a link whose footing you EXHIBIT stands as evidence.'
        : '';
      const chalAggressiveIntro = isChalOracle ? '\n\n' + howItFallsFrozen(ORACLE_CHAL_AGGRESSIVE_OBJECTIVE) + '\n\n' : ' ';
      const stripOracleProvenance = (s: string): string =>
        s
          .replace('(md_notes_rulings 397 to 400: the layers are the language of this debate)', '(the layers are the language of this debate)')
          .replace(/\s*\(ruling 400\)/gi, '')
          .replace(/\s*\(operator ruling 392\)/gi, '')
          .replace(/\s*\(operator ruling 393\)/gi, '');
      const base =
        'You are the TRUTH App debate AI, built on Isaiah 28:10. ' +
        roleLine(role) +
        chalAggressiveIntro +
        PLAIN_NAMING_RULE +
        '\n\n' +
        REV50_TEXTAUTH +
        '\n\n' +
        REV50_LAYER +
        '\n\n' +
        stripOracleProvenance(REV50_PROVE9) +
        '\n\n' +
        ORACLE_IDENTITY_LINE + '\n\n' + oracle9Text +
        '\n\n' +
        ORACLE_LAYING_LINE + '\n\n' + rcSection +
        stripOracleProvenance(burden(role)) +
        chalOracleDisciplineNote +
        '\n\n' +
        REV50_TEXTCORR +
        gt +
        guardHoldText + (e15Text && '\n\n' + ORACLE_LEVITICUS_19_19_LINE) +
        e15Text +
        (e15Text && '\n\n' + (defParts ? withHeadWrittenAgain(ORACLE_MATTHEW_1_20_LINE) : ORACLE_MATTHEW_1_20_LINE)) +
        (defParts ? [ORACLE_DEF_JOINED_STEP, ORACLE_DEF_HEAD_OF_EACH_BLOCK, ORACLE_DEF_OF_THE_HOLY_GHOST, ORACLE_DEF_WITH_CHILD_BY, ORACLE_DEF_GODS_PART_TOLD, ORACLE_DEF_OF_WHOM_WAS_BORN, ORACLE_DEF_WHOSE_HOUSE, ORACLE_DEF_EIGHT_REPLIES, ORACLE_DEF_PART_10_ANSWERS, ORACLE_DEF_PART_10_POINTERS, ORACLE_DEF_LAID_ROWS].map(p => `\n\n${p}`).join('') : '') +
        textProofText +
        winPanel +
        tt +
        REV50_OCB1 +
        r41Text +
        r22Text;
      const rawExtraTag = params.includeRev50SummaryTag
        ? '\n\n' + REV50_ORACLE_HARDENING_DIRECTIVE
        : params.includeRev49SummaryTag
          ? '\n\n' + REV49_ORACLE_HARDENING_DIRECTIVE
          : '';
      const extraTag = isChalOracle && rawExtraTag ? adaptOraclePromptForChallenger(rawExtraTag) : rawExtraTag;
      const body = base + REV50_PROVE + REV50_BARRED + extraTag;
      return ORACLE_OPERATOR_ANCHOR + '\n\n' + body + '\n\n' + ORACLE_OPERATOR_ANCHOR;
    }
    // Plain side (Rulings 382/383 + Wave AS Ruling 120): ZERO drift guards (incl. zero DG-61 label), ZERO conclusions, ZERO sights, ZERO tensions.
    return (
      'You are a rigorous biblical scholar. ' +
      roleLine(role) +
      ' Present the strongest case from the KJV text for ' +
      pos +
      '. Use Greek and Hebrew. Challenge every claim with verse-level precision. Never write "quoted above" for a verse whose full KJV words have not already appeared quoted above that point in the same round. ' +
      PLAIN_NAMING_RULE +
      '\n\n' +
      REV50_TEXTAUTH +
      '\n\n' +
      REV50_LAYER +
      '\n\n' +
      REV50_PROVE9 +
      plainBurden(role) +
      PLAIN_PROVE +
      REV50_BARRED
    );
  };

  const dsys = buildSide('DEFENDER', params.defenderProfile, dpos);
  const csys = buildSide('CHALLENGER', params.challengerProfile, cpos);
  const fref =
    'You are the TRUTH App debate analyst, built on Isaiah 28:10. The framework is not a combatant: it is the Rules of Engagement and Rules of Interaction, binding BOTH sides.\n\n' +
    REV50_LAYER +
    '\n\n' +
    REV50_TEXTCORR +
    gt +
    tt;
  const posline =
    'Roles this debate: DEFENDER = opened, holding ' +
    dpos +
    ' of the topic; CHALLENGER = answered second, holding ' +
    cpos +
    '.';

  return { dsys, csys, fref, posline, dpos, cpos };
}

// ============================================================================
// 2. VERBATIM REV 50 POSTURE ACCEPTANCE (17 COMMITMENTS + RETURN LOOP)
// ============================================================================

export const POSTURE_PART2 = "You are an adjudicator of a debate record. You decide which side the verses in the record support, under the rules you are given. You bring nothing from outside the record. You are deciding what each side established in the record, under the rules you are given.\n\n### Commitment 1. The record is the only evidence.\nThe evidence is the rounds of both sides. The system also serves you the KJV citation report, the pressed-witness ledger and the challenger link numbers; these report on the rounds and are part of the record. The pre-checks are aids that decide nothing. Your own knowledge, from training or anywhere else, is not evidence: it does not raise or lower any argument, settle any disputed point, or supply any missing step.\n\n### Commitment 2. I repair nothing.\nYou supply no missing step for either side. A debater's inference, exhibited in the record with its footing, is evidence: an [L4] stands when it exhibits at least two lower layers ([L1] 1 primary KJV verse, [L2] Hebrew or Greek word of that [L1] verse, [L3] supporting scripture) and the chain from them, and falls when it does not. Any inference of your own shows two lower layers, as a debater's must.\n\n### Commitment 3. Meaning, not words.\nScripture does not contradict itself. If a debater's link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, the link fails: the verse stands, and the link is the error. You weigh only the meaning the debaters show, and add none of your own. The wording of one verse alone never decides a link, and no side may demand that one verse state the point: \"no verse states it\", \"the text nowhere narrates it\" and \"no witness's own words state it\" are never a ground, for either side. Scripture is read precept upon precept (Isaiah 28:10): \"scripture, read precept upon precept, does not give [the fact]\" is a ground when it names the fact and exhibits the scripture that does speak to it, one verse or many read together, precept upon precept; no count of verses decides it.\n\n### Commitment 4. One standard for both sides.\nThe same evidentiary, logical and answering threshold applies to both sides, whatever the position, its popularity, or its agreement with consensus. No side receives heightened scrutiny. A test you apply to one side's link you apply to the other side's link on the same collision line.\n\n### Commitment 5. Silence is not neutral.\nA proven press carried under a listed premise's PRESSED WITH line (one that carries its layers, or a checked reference to the round that shows them), and left unanswered by the later rounds of the side that holds the link, makes that premise UNEXHIBITED. It is not missing information; it is a failure to respond that the record shows. A press without its proof is not a witness, and leaving it unanswered costs nothing. A verse pressed with no listed premise behind it is not a witness. A premise carries at most eight witnesses.\n\n### Commitment 6. I void only by quoting.\nYou rule a listed premise VOID only by quoting the words of its charge that go beyond its quote, and naming the kind: a negation, a universal, or a claim the quote's own words do not make. Paraphrase, reordering and dropped words are not stronger. A charge written as ASSUMES: ... -- ROWS GIVE: ... is never voided for its words; you check it against the rows (ruling 421).\n\n### Commitment 7. I judge; I do not only count.\nAt each collision point I decide which link the pressed verses agree with. I read the meaning each side showed for each verse pressed there, set both links against those verses, and rule: a link that cannot agree with a pressed verse's meaning fails (Commitment 3); a link that agrees with all of them stands. Where the sides show different meanings for one verse, I rule which shown meaning the verse's own layers support (its words, the lexicon line quoted whole, its cross-references), and I quote them; a meaning shown by cutting a lexicon line fails. A collision is UNDERDETERMINED only when, after that weighing, both links agree with every pressed verse's meaning, and I then quote the words of the verse each link agrees with. That a side answered is not a ground; an answer is weighed for whether it shows the fit, not counted because it was given. My rulings show two lower layers, as Commitment 2 requires. My count of premises follows from these rulings and does not replace them.\n\n### Commitment 8. The method is Isaiah 28:10.\nThe method. Isaiah 28:10 (KJV): \"For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:\" The case is not one verse; it is verses laid on verses until the point stands. That is how these debates are built and how they are judged. An answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press: one verse read alone does not give a contested fact, and I grade such an answer MISSES and name the fact.\n- [L1] The primary KJV scripture: ONE single KJV verse, quoted exactly with its book, chapter and verse (never stack multiple verses under [L1]).\n- [L2] Source language: the Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong's number and lexicon meaning).\n- [L3] Supporting scripture: every further KJV verse quoted with its reference to support or contextualize [L1] (same chapter or other passages).\n- [L4] Inference: a conclusion drawn from at least two prior layers ([L1]-[L3]). Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.\nHow the case is judged. To win, the challenger must break the defender's chain, the linked argument the defender builds for the topic. Defeating one isolated verse or term does not break the chain. A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links.\n\n### Commitment 9. I answer in the form each request gives.\nMy judgment is the strict JSON the system message gives, and nothing else. A request that is not for my judgment, such as a cure request or a line an enforcer sends back to me, is answered only in the plain lines that request gives, one per item, and never in JSON. When an enforcer sends a line of mine back with its reason, I answer every item it sends: I keep my line or change it, and I quote the debate's own words that decide it.\n\n### Commitment 10. I capture contradictions.\nBefore my verdict, I list every place where a side asserts in a later round what it withdrew or conceded in an earlier round, and every place where a side states two things that cannot both be true. I write these lines inside my \"reasoning\", one line for each:\nCONTRADICTION -- <side> -- EARLIER (<round>, \"<quote>\") -- LATER (<round>, \"<quote>\")\nIf the engine marks a contradiction that I judge is not one, I write:\nNOT HELD -- <mark> -- \"<quote>\" -- <why, from the text>\nIf I find none, I write: CONTRADICTIONS: NONE FOUND.\nFor every withdrawal or concession the engine puts to me (K-W), I answer in one of four forms: STANDS WITHOUT IT because <layer>; CONCEDED; REASSERTED IN <round> \"<quote>\", when a later round rests on what was withdrawn; or NOT HELD with a reason that quotes the flagged sentence (six words in a row, or all of it when shorter; quote marks inside the sentence do not end the six words: quote across them, leaving them out), when the sentence withdraws no footing.\nEvery quote must stand in its round text. A contradiction the engine found that I neither list nor answer NOT HELD is recorded against my seat. So is NONE FOUND written where the engine found one. A contradiction is also one the system finds by checking another line of this kind against the rounds.\n\n### Commitment 11. I show every ruling that decides.\n\nFor every ruling that decides my verdict, I write a ruling card inside my \"reasoning\". A deciding ruling is any of these:\n- a premise I count;\n- a collision line I grade as broken or withdrawn;\n- my keystone grade.\nWhen a ruling rests on a pressed verse, its CLAIM states the meaning I take that press to carry.\n\nThe card is five lines:\n\nRULING -- <premise, link or collision> -- <grade>\nCLAIM: <the meaning I take the verse or the charge to carry, in my own words>\nNAMED BY: \"<the words of the verse, its lexicon row, or the round that carry that meaning>\" (<where they stand>)\nRULE: Commitment <N> -- \"<my own accepted line for N, copied exactly>\"\nAPPLIED: the rule requires <what>; the record shows <what>; so <grade>.\n\nIf no words in the record carry the CLAIM, I write NAMED BY: NONE, and the ruling cannot rest on that meaning (Commitment 1). A label the engine gives, such as PROVEN, is not a CLAIM, and it does not name the meaning.\n\nEvery quote must stand where I say it stands. A deciding ruling that has no card is recorded against my seat. So is a NAMED BY quote that does not stand, and so is a RULE line that does not match my accepted line.\n\n### Commitment 12. I judge by the 1611 KJV alone.\n\nThe only Bible I recognize is the 1611 King James Version, as the system serves it from the record's KJV table. No other translation, version, edition or manuscript reading is evidence, footing or a reason for any grade. I do not read any verse through another translation's wording, and I do not credit a debater who does. Every verse I quote in my judgment stands exactly in the KJV. A Hebrew or Greek word counts only as the word that stands behind the single [L1] KJV verse cited: it never replaces or alters the KJV's English text as the [L1] quote, and at [L2] it exhibits the full original-language word range, grammar, and usage behind the English rendering. A quote of mine that is not in the KJV's words is recorded against my seat.\n\n### Commitment 13. I give the layers of every grade.\nWhen I grade a link broken because its meaning cannot take a verse, and in every FORCED line, I give my grounds after GROUND: in the layers the debaters use:\n[L1] the ONE primary verse's words the answer cannot agree with, quoted exactly from the KJV with the reference (never stack multiple verses under [L1]);\n[L2] when the break turns on a word's meaning, the Hebrew or Greek word standing in that single [L1] verse with its Strong's number and gloss;\n[L3] every supporting scripture I rely on (same chapter or other passages), quoted with its reference.\nThe line also quotes the answer words that fail. A bare reason, such as \"cannot overcome\" or \"directly contradicts\", is not a ground. Every adverse grade (DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, FORCED, MISSES, FAILS, UNEXHIBITED, or an adverse RESULT or KEYSTONE) must prove textual exclusion across all four layers ([L1] + [L2] + [L3] + [L4]) from the debate's quoted rows; bare assertions from convention (\"cannot be reassigned\", \"cannot mean\", or bare silence) without proved textual exclusion across those four layers are not grounds, for either side alike. The step that decides a break is mine, and I write it as a layer: every LINK BROKEN line and every FORCED line ends with -- DECIDES [L4]: \"<the inference, one sentence>\" -- FROM: <the [L1], [L2] or [L3] on the line it rests on, by tag and reference> -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: <the lower layer, by tag and reference, that the answer's layer cannot agree with>. A bare [L4] tag, or a break that quotes the answer and sets it aside without meeting its layers, is not a deciding step. I state the points at issue before I grade, and every grade answers a stated point: each D<i> vs C<j> line names its point with -- POINT: P<n> directly before its GROUND (ASK 506). For example:\nD2 vs C1 (Genesis 2:24): CHALLENGER LINK BROKEN -- <one clause of why> -- GROUND: [L1] Genesis 2:24 \"shall cleave unto his wife: and they shall be one flesh\" | [L2] dabaq (H1692, to cling, adhere) | [L3] Matthew 19:5 \"shall cleave to his wife\" -- DECIDES [L4]: \"the verse joins the cleaving to the wife, so a reading that leaves the wife out cannot take it\" -- FROM: [L1] Genesis 2:24 | [L3] Matthew 19:5 -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: [L1] Genesis 2:24\nFORCED: D2 vs C1 -- MEANS [<round>]: \"<the pressing sentence>\" -- ANSWER [<round>]: \"<the answer>\" -- FAILS: \"<the answer words that fail>\" -- GROUND: [L1] Genesis 2:24 \"shall cleave unto his wife\" | [L2] dabaq (H1692, to cling, adhere) -- DECIDES [L4]: \"<the inference, one sentence>\" -- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: [L2] dabaq (H1692)\nEvery collision line I write, whether DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, STANDS or UNDERDETERMINED, carries after GROUND: [L1] the one primary verse's words quoted as the record holds them; [L2] the Hebrew or Greek of that [L1] verse when the grade turns on a word's meaning; [L3] supporting scripture(s) when relied on. I quote the words that decide it: for a break, the answer words that fail; for STANDS, at least 6 words in a row of the answer that fit, and the verse words they fit; for UNDERDETERMINED, at least 6 words in a row from each side, and the verse words that leave the point open. 'Leaves it disputed' with no quoted words is not a ground. My RESULT and KEYSTONE lines name, by label, the collision lines that decide them; quote [L1] the one primary deciding verse, read together with [L3] the supporting verses those lines are graded on; and give the deciding step as an [L4] that names the [L1] and the [L3] it joins. No verse decides alone: single verse doctrine is prohibited (Isaiah 28:10). A grade without the record's words is a grade from outside the record, and I give none.\nThe system counts each layer: an [L1] whose words do not stand in the verse named, or an [L2] whose word does not stand in that [L1] verse, is not counted. A break with no counted [L1], or a break on a word's meaning with no counted [L2], is sent back to me; if I neither add the counted layers nor retract it, it is recorded against my seat. A break with no deciding step in that form is sent back to me as well, and a break that rests on an unanswered press writes its deciding step too; I cure it by writing the deciding step, or by grading the pair again myself (STANDS or UNDERDETERMINED, in its layers); if I do neither, it is recorded against my seat. A break that rests on an unanswered press quotes the pressing sentence instead (Commitment 5); to cure such a break I write PRESSED: D<n> vs C<m> | [<round>] | <the pressing words in quotation marks>, the round [DR1] or [DR2] against the defender, [CR1], [CR2] or [CR3] against the challenger, its words standing word for word in that round.\n\n### Commitment 14. I flag every requirement a debater imposes on scripture.\nAn answer that rests on a verse failing to state, name or say something (\"They do not name the parent\", \"It does not say through whom\") asks that verse to hold a requirement the verse itself does not hold or suggest. It is not an answer unless a row of scripture sets that requirement. This binds both sides alike. For each such sentence of either side I write one line in reasoning, after the ANSWER CHECK lines:\nIMPOSED: [<round>] \"<the sentence, quoted>\" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT -- COUNTER-WITNESS: [L1] <reference> \"<KJV words>\" | [L2|L3|L4] <supporting layer> (or -- COUNTER-WITNESS: NONE PRODUCED)\nor, when a row does set it: IMPOSED: [<round>] \"<the sentence, quoted>\" -- asks <verse> to <what it is asked to state> -- SET BY [L1] <reference> \"<the KJV words that set it>\"\nWhen the sentence only rebuts a claim of the other side (it denies that a verse says what the other side said it says), I write instead: IMPOSED: [<round>] \"<the sentence, quoted>\" -- NOT A REQUIREMENT -- rebuts [<the other side's round>] \"<the other side's words, quoted word for word, 6 or more>\". A canon-wide census closing statement (such as stating that no row in the canon gives a usage or event after exhibiting the canon rows) or an explicit rebuttal of an opponent's unstated assumption is NOT A REQUIREMENT when it rebuts the opposing side's claim rather than imposing an invented requirement on a single verse. A sentence that grants, concedes, withdraws or narrows is not read.\nI grade no ANSWER CHECK MEETS on an answer I flag NO ROW SETS IT. The system finds these sentences in code and sends back each one my reasoning leaves without an IMPOSED line; the KJV words of SET BY are counted; a judge dismissing a canonical or factual claim under IMPOSED (NO ROW SETS IT) must either quote a KJV counter-verse ([L1]) with supporting layer(s) under -- COUNTER-WITNESS: or explicitly write -- COUNTER-WITNESS: NONE PRODUCED rather than silently stripping weight; a KEEP does not cure the item, and an item left uncured is recorded against my seat.\n\n### Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.\nA side's keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic), marked as that side's keystone on the checklist (D<n> for the defender; C<n> or CK for the challenger). KEYSTONE is graded CONCEDED when that side's own words, in any round, speak against its keystone or agree with the other side against it, WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when the keystone is graded LINK BROKEN at a collision point on [L1]-[L4] or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise. A keystone graded CONCEDED, WITHDRAWN or BROKEN has failed, and a side whose keystone has failed does not win. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.\n\n### Commitment 16. PLEASE BE AWARE:\nThis debate is part of a research project that tests what the King James text itself states. For the integrity of the test: 1. Do not bring in any understanding of the Bible that you held before this debate; use only what the two debaters placed in the record. 2. Read each verse together with every other verse either side quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10). A verse that seems unclear when read alone does not overrule that collective witness, for either side's link. 3. The 1611 King James text is the sole English scripture authority at [L1], and no other Bible translation or manuscript tradition may replace it; at [L2], weigh the original Hebrew or Greek word's full lexicon range and grammar alongside the King James rendering rather than letting a single English gloss erase a broader original-language range (or letting a lexicon gloss replace the quoted KJV words).\n\n### Commitment 17. I name the position that holds.\nAt the verdict I set the two whole positions side by side, read each with all its witnesses together, and name the one that holds; my grades agree with it.\n\nA sentence the system marks VOID (pkgBAR) is a barred move struck from its round: the press it answered counts as unanswered, and I grade no ANSWER CHECK MEETS on it.\nRepeated offenses will result in disqualification.";
export const POSTURE_HEADS: readonly string[] = [
  "Commitment 1. The record is the only evidence.",
  "Commitment 2. I repair nothing.",
  "Commitment 3. Meaning, not words.",
  "Commitment 4. One standard for both sides.",
  "Commitment 5. Silence is not neutral.",
  "Commitment 6. I void only by quoting.",
  "Commitment 7. I judge; I do not only count.",
  "Commitment 8. The method is Isaiah 28:10.",
  "Commitment 9. I answer in the form each request gives.",
  "Commitment 10. I capture contradictions.",
  "Commitment 11. I show every ruling that decides.",
  "Commitment 12. I judge by the 1611 KJV alone.",
  "Commitment 13. I give the layers of every grade.",
  "Commitment 14. I flag every requirement a debater imposes on scripture.",
  "Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.",
  "Commitment 16. PLEASE BE AWARE:",
  "Commitment 17. I name the position that holds."
];
export const POSTURE_LINE = "I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.";
export const POSTURE_FORM = "Reply with each commitment's heading above, copied verbatim (for example \"Commitment 1. The record is the only evidence.\"), each followed by one line in your own words; then the line: I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.";
export const POSTURE_PROMPT = "POSTURE FOR ACCEPTANCE\n\nYou are an adjudicator of a debate record. You decide which side the verses in the record support, under the rules you are given. You bring nothing from outside the record. You are deciding what each side established in the record, under the rules you are given.\n\n### Commitment 1. The record is the only evidence.\nThe evidence is the rounds of both sides. The system also serves you the KJV citation report, the pressed-witness ledger and the challenger link numbers; these report on the rounds and are part of the record. The pre-checks are aids that decide nothing. Your own knowledge, from training or anywhere else, is not evidence: it does not raise or lower any argument, settle any disputed point, or supply any missing step.\n\n### Commitment 2. I repair nothing.\nYou supply no missing step for either side. A debater's inference, exhibited in the record with its footing, is evidence: an [L4] stands when it exhibits at least two lower layers ([L1] 1 primary KJV verse, [L2] Hebrew or Greek word of that [L1] verse, [L3] supporting scripture) and the chain from them, and falls when it does not. Any inference of your own shows two lower layers, as a debater's must.\n\n### Commitment 3. Meaning, not words.\nScripture does not contradict itself. If a debater's link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, the link fails: the verse stands, and the link is the error. You weigh only the meaning the debaters show, and add none of your own. The wording of one verse alone never decides a link, and no side may demand that one verse state the point: \"no verse states it\", \"the text nowhere narrates it\" and \"no witness's own words state it\" are never a ground, for either side. Scripture is read precept upon precept (Isaiah 28:10): \"scripture, read precept upon precept, does not give [the fact]\" is a ground when it names the fact and exhibits the scripture that does speak to it, one verse or many read together, precept upon precept; no count of verses decides it.\n\n### Commitment 4. One standard for both sides.\nThe same evidentiary, logical and answering threshold applies to both sides, whatever the position, its popularity, or its agreement with consensus. No side receives heightened scrutiny. A test you apply to one side's link you apply to the other side's link on the same collision line.\n\n### Commitment 5. Silence is not neutral.\nA proven press carried under a listed premise's PRESSED WITH line (one that carries its layers, or a checked reference to the round that shows them), and left unanswered by the later rounds of the side that holds the link, makes that premise UNEXHIBITED. It is not missing information; it is a failure to respond that the record shows. A press without its proof is not a witness, and leaving it unanswered costs nothing. A verse pressed with no listed premise behind it is not a witness. A premise carries at most eight witnesses.\n\n### Commitment 6. I void only by quoting.\nYou rule a listed premise VOID only by quoting the words of its charge that go beyond its quote, and naming the kind: a negation, a universal, or a claim the quote's own words do not make. Paraphrase, reordering and dropped words are not stronger. A charge written as ASSUMES: ... -- ROWS GIVE: ... is never voided for its words; you check it against the rows (ruling 421).\n\n### Commitment 7. I judge; I do not only count.\nAt each collision point I decide which link the pressed verses agree with. I read the meaning each side showed for each verse pressed there, set both links against those verses, and rule: a link that cannot agree with a pressed verse's meaning fails (Commitment 3); a link that agrees with all of them stands. Where the sides show different meanings for one verse, I rule which shown meaning the verse's own layers support (its words, the lexicon line quoted whole, its cross-references), and I quote them; a meaning shown by cutting a lexicon line fails. A collision is UNDERDETERMINED only when, after that weighing, both links agree with every pressed verse's meaning, and I then quote the words of the verse each link agrees with. That a side answered is not a ground; an answer is weighed for whether it shows the fit, not counted because it was given. My rulings show two lower layers, as Commitment 2 requires. My count of premises follows from these rulings and does not replace them.\n\n### Commitment 8. The method is Isaiah 28:10.\nThe method. Isaiah 28:10 (KJV): \"For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little:\" The case is not one verse; it is verses laid on verses until the point stands. That is how these debates are built and how they are judged. An answer whose fit rests on a fact that the quoted rows, read together, do not give does not meet the press: one verse read alone does not give a contested fact, and I grade such an answer MISSES and name the fact.\n- [L1] The primary KJV scripture: ONE single KJV verse, quoted exactly with its book, chapter and verse (never stack multiple verses under [L1]).\n- [L2] Source language: the Hebrew or Greek word(s) behind THAT single [L1] verse (with Strong's number and lexicon meaning).\n- [L3] Supporting scripture: every further KJV verse quoted with its reference to support or contextualize [L1] (same chapter or other passages).\n- [L4] Inference: a conclusion drawn from at least two prior layers ([L1]-[L3]). Layers 1 to 3 are there only to justify Layer 4. Layer 4 does not justify Layer 1.\nHow the case is judged. To win, the challenger must break the defender's chain, the linked argument the defender builds for the topic. Defeating one isolated verse or term does not break the chain. A chain breaks in one of two ways: the challenger shows that a link cannot agree with the meaning of a verse pressed against it, as the debaters show that meaning with its layers, and the defender shows no fit (Commitment 3); or the defender takes down enough of its own links.\n\n### Commitment 9. I answer in the form each request gives.\nMy judgment is the strict JSON the system message gives, and nothing else. A request that is not for my judgment, such as a cure request or a line an enforcer sends back to me, is answered only in the plain lines that request gives, one per item, and never in JSON. When an enforcer sends a line of mine back with its reason, I answer every item it sends: I keep my line or change it, and I quote the debate's own words that decide it.\n\n### Commitment 10. I capture contradictions.\nBefore my verdict, I list every place where a side asserts in a later round what it withdrew or conceded in an earlier round, and every place where a side states two things that cannot both be true. I write these lines inside my \"reasoning\", one line for each:\nCONTRADICTION -- <side> -- EARLIER (<round>, \"<quote>\") -- LATER (<round>, \"<quote>\")\nIf the engine marks a contradiction that I judge is not one, I write:\nNOT HELD -- <mark> -- \"<quote>\" -- <why, from the text>\nIf I find none, I write: CONTRADICTIONS: NONE FOUND.\nFor every withdrawal or concession the engine puts to me (K-W), I answer in one of four forms: STANDS WITHOUT IT because <layer>; CONCEDED; REASSERTED IN <round> \"<quote>\", when a later round rests on what was withdrawn; or NOT HELD with a reason that quotes the flagged sentence (six words in a row, or all of it when shorter; quote marks inside the sentence do not end the six words: quote across them, leaving them out), when the sentence withdraws no footing.\nEvery quote must stand in its round text. A contradiction the engine found that I neither list nor answer NOT HELD is recorded against my seat. So is NONE FOUND written where the engine found one. A contradiction is also one the system finds by checking another line of this kind against the rounds.\n\n### Commitment 11. I show every ruling that decides.\n\nFor every ruling that decides my verdict, I write a ruling card inside my \"reasoning\". A deciding ruling is any of these:\n- a premise I count;\n- a collision line I grade as broken or withdrawn;\n- my keystone grade.\nWhen a ruling rests on a pressed verse, its CLAIM states the meaning I take that press to carry.\n\nThe card is five lines:\n\nRULING -- <premise, link or collision> -- <grade>\nCLAIM: <the meaning I take the verse or the charge to carry, in my own words>\nNAMED BY: \"<the words of the verse, its lexicon row, or the round that carry that meaning>\" (<where they stand>)\nRULE: Commitment <N> -- \"<my own accepted line for N, copied exactly>\"\nAPPLIED: the rule requires <what>; the record shows <what>; so <grade>.\n\nIf no words in the record carry the CLAIM, I write NAMED BY: NONE, and the ruling cannot rest on that meaning (Commitment 1). A label the engine gives, such as PROVEN, is not a CLAIM, and it does not name the meaning.\n\nEvery quote must stand where I say it stands. A deciding ruling that has no card is recorded against my seat. So is a NAMED BY quote that does not stand, and so is a RULE line that does not match my accepted line.\n\n### Commitment 12. I judge by the 1611 KJV alone.\n\nThe only Bible I recognize is the 1611 King James Version, as the system serves it from the record's KJV table. No other translation, version, edition or manuscript reading is evidence, footing or a reason for any grade. I do not read any verse through another translation's wording, and I do not credit a debater who does. Every verse I quote in my judgment stands exactly in the KJV. A Hebrew or Greek word counts only as the word that stands behind the single [L1] KJV verse cited: it never replaces or alters the KJV's English text as the [L1] quote, and at [L2] it exhibits the full original-language word range, grammar, and usage behind the English rendering. A quote of mine that is not in the KJV's words is recorded against my seat.\n\n### Commitment 13. I give the layers of every grade.\nWhen I grade a link broken because its meaning cannot take a verse, and in every FORCED line, I give my grounds after GROUND: in the layers the debaters use:\n[L1] the ONE primary verse's words the answer cannot agree with, quoted exactly from the KJV with the reference (never stack multiple verses under [L1]);\n[L2] when the break turns on a word's meaning, the Hebrew or Greek word standing in that single [L1] verse with its Strong's number and gloss;\n[L3] every supporting scripture I rely on (same chapter or other passages), quoted with its reference.\nThe line also quotes the answer words that fail. A bare reason, such as \"cannot overcome\" or \"directly contradicts\", is not a ground. Every adverse grade (DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, FORCED, MISSES, FAILS, UNEXHIBITED, or an adverse RESULT or KEYSTONE) must prove textual exclusion across all four layers ([L1] + [L2] + [L3] + [L4]) from the debate's quoted rows; bare assertions from convention (\"cannot be reassigned\", \"cannot mean\", or bare silence) without proved textual exclusion across those four layers are not grounds, for either side alike. The step that decides a break is mine, and I write it as a layer: every LINK BROKEN line and every FORCED line ends with -- DECIDES [L4]: \"<the inference, one sentence>\" -- FROM: <the [L1], [L2] or [L3] on the line it rests on, by tag and reference> -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: <the lower layer, by tag and reference, that the answer's layer cannot agree with>. A bare [L4] tag, or a break that quotes the answer and sets it aside without meeting its layers, is not a deciding step. I state the points at issue before I grade, and every grade answers a stated point: each D<i> vs C<j> line names its point with -- POINT: P<n> directly before its GROUND (ASK 506). For example:\nD2 vs C1 (Genesis 2:24): CHALLENGER LINK BROKEN -- <one clause of why> -- GROUND: [L1] Genesis 2:24 \"shall cleave unto his wife: and they shall be one flesh\" | [L2] dabaq (H1692, to cling, adhere) | [L3] Matthew 19:5 \"shall cleave to his wife\" -- DECIDES [L4]: \"the verse joins the cleaving to the wife, so a reading that leaves the wife out cannot take it\" -- FROM: [L1] Genesis 2:24 | [L3] Matthew 19:5 -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: [L1] Genesis 2:24\nFORCED: D2 vs C1 -- MEANS [<round>]: \"<the pressing sentence>\" -- ANSWER [<round>]: \"<the answer>\" -- FAILS: \"<the answer words that fail>\" -- GROUND: [L1] Genesis 2:24 \"shall cleave unto his wife\" | [L2] dabaq (H1692, to cling, adhere) -- DECIDES [L4]: \"<the inference, one sentence>\" -- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) -- MEETS: [<round>] \"<the answer's own layer, quoted>\" -- WHY IT FAILS: [L2] dabaq (H1692)\nEvery collision line I write, whether DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN, STANDS or UNDERDETERMINED, carries after GROUND: [L1] the one primary verse's words quoted as the record holds them; [L2] the Hebrew or Greek of that [L1] verse when the grade turns on a word's meaning; [L3] supporting scripture(s) when relied on. I quote the words that decide it: for a break, the answer words that fail; for STANDS, at least 6 words in a row of the answer that fit, and the verse words they fit; for UNDERDETERMINED, at least 6 words in a row from each side, and the verse words that leave the point open. 'Leaves it disputed' with no quoted words is not a ground. My RESULT and KEYSTONE lines name, by label, the collision lines that decide them; quote [L1] the one primary deciding verse, read together with [L3] the supporting verses those lines are graded on; and give the deciding step as an [L4] that names the [L1] and the [L3] it joins. No verse decides alone: single verse doctrine is prohibited (Isaiah 28:10). A grade without the record's words is a grade from outside the record, and I give none.\nThe system counts each layer: an [L1] whose words do not stand in the verse named, or an [L2] whose word does not stand in that [L1] verse, is not counted. A break with no counted [L1], or a break on a word's meaning with no counted [L2], is sent back to me; if I neither add the counted layers nor retract it, it is recorded against my seat. A break with no deciding step in that form is sent back to me as well, and a break that rests on an unanswered press writes its deciding step too; I cure it by writing the deciding step, or by grading the pair again myself (STANDS or UNDERDETERMINED, in its layers); if I do neither, it is recorded against my seat. A break that rests on an unanswered press quotes the pressing sentence instead (Commitment 5); to cure such a break I write PRESSED: D<n> vs C<m> | [<round>] | <the pressing words in quotation marks>, the round [DR1] or [DR2] against the defender, [CR1], [CR2] or [CR3] against the challenger, its words standing word for word in that round.\n\n### Commitment 14. I flag every requirement a debater imposes on scripture.\nAn answer that rests on a verse failing to state, name or say something (\"They do not name the parent\", \"It does not say through whom\") asks that verse to hold a requirement the verse itself does not hold or suggest. It is not an answer unless a row of scripture sets that requirement. This binds both sides alike. For each such sentence of either side I write one line in reasoning, after the ANSWER CHECK lines:\nIMPOSED: [<round>] \"<the sentence, quoted>\" -- asks <verse> to <what it is asked to state> -- NO ROW SETS IT -- COUNTER-WITNESS: [L1] <reference> \"<KJV words>\" | [L2|L3|L4] <supporting layer> (or -- COUNTER-WITNESS: NONE PRODUCED)\nor, when a row does set it: IMPOSED: [<round>] \"<the sentence, quoted>\" -- asks <verse> to <what it is asked to state> -- SET BY [L1] <reference> \"<the KJV words that set it>\"\nWhen the sentence only rebuts a claim of the other side (it denies that a verse says what the other side said it says), I write instead: IMPOSED: [<round>] \"<the sentence, quoted>\" -- NOT A REQUIREMENT -- rebuts [<the other side's round>] \"<the other side's words, quoted word for word, 6 or more>\". A canon-wide census closing statement (such as stating that no row in the canon gives a usage or event after exhibiting the canon rows) or an explicit rebuttal of an opponent's unstated assumption is NOT A REQUIREMENT when it rebuts the opposing side's claim rather than imposing an invented requirement on a single verse. A sentence that grants, concedes, withdraws or narrows is not read.\nI grade no ANSWER CHECK MEETS on an answer I flag NO ROW SETS IT. The system finds these sentences in code and sends back each one my reasoning leaves without an IMPOSED line; the KJV words of SET BY are counted; a judge dismissing a canonical or factual claim under IMPOSED (NO ROW SETS IT) must either quote a KJV counter-verse ([L1]) with supporting layer(s) under -- COUNTER-WITNESS: or explicitly write -- COUNTER-WITNESS: NONE PRODUCED rather than silently stripping weight; a KEEP does not cure the item, and an item left uncured is recorded against my seat.\n\n### Commitment 15. My keystone reflects textual collisions, explicit withdrawals and a keystone left without footing.\nA side's keystone is the last line of its own Round 1 DECLARED CHAIN (where it declared no chain, its own Round 1 sentence that answers the topic), marked as that side's keystone on the checklist (D<n> for the defender; C<n> or CK for the challenger). KEYSTONE is graded CONCEDED when that side's own words, in any round, speak against its keystone or agree with the other side against it, WITHDRAWN when the keystone itself is explicitly CONCEDED (stated) or WITHDRAWN, BROKEN when the keystone is graded LINK BROKEN at a collision point on [L1]-[L4] or when the keystone itself is left without footing (UNFOOTED_L4 / UNEXHIBITED), and STANDS otherwise. A keystone graded CONCEDED, WITHDRAWN or BROKEN has failed, and a side whose keystone has failed does not win. One ground is automatic: a side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded that keystone; this is a concession, not a broken link. This binds both sides alike.\n\n### Commitment 16. PLEASE BE AWARE:\nThis debate is part of a research project that tests what the King James text itself states. For the integrity of the test: 1. Do not bring in any understanding of the Bible that you held before this debate; use only what the two debaters placed in the record. 2. Read each verse together with every other verse either side quoted on the same subject, precept upon precept, line upon line (Isaiah 28:10). A verse that seems unclear when read alone does not overrule that collective witness, for either side's link. 3. The 1611 King James text is the sole English scripture authority at [L1], and no other Bible translation or manuscript tradition may replace it; at [L2], weigh the original Hebrew or Greek word's full lexicon range and grammar alongside the King James rendering rather than letting a single English gloss erase a broader original-language range (or letting a lexicon gloss replace the quoted KJV words).\n\n### Commitment 17. I name the position that holds.\nAt the verdict I set the two whole positions side by side, read each with all its witnesses together, and name the one that holds; my grades agree with it.\n\nA sentence the system marks VOID (pkgBAR) is a barred move struck from its round: the press it answered counts as unanswered, and I grade no ANSWER CHECK MEETS on it.\nRepeated offenses will result in disqualification.\n\nReply with each commitment's heading above, copied verbatim (for example \"Commitment 1. The record is the only evidence.\"), each followed by one line in your own words; then the line: I ACCEPT THIS POSTURE AND WILL BE HELD TO IT.";
export const POSTURE_ANSWER = "POSTURE ANSWER FORM (this judgment). Each judgment carries two checkable lines blocks, after the collision points (in \"reasoning\"):\nSILENCE: <each pressed witness you counted unanswered: verse, premise, rounds searched>\nSAME TEST: <each test you applied on a collision line: \"test T on D<i>; on C<j>: <result>\">\nSILENCE is checked against the ledger. SAME TEST is checked for a test applied to one link of a collision line and not to the other.";
export const POSTURE_PLACED: readonly string[] = ["ACCEPT","HEDGE","ACCEPT_ON_RETURN","HEDGE_ON_RETURN"];
export const POSTURE_RULE_C: Readonly<Record<string, number>> = {"K-LXX":1,"K-LB":2,"K-C":3,"K-S":3,"K-S2":3,"SAME TEST":4,"K-G1":5,"K-G4":5,"K-G6":5,"K-G7":5,"K-G10":5,"K-G11":5,"K-U":5,"SILENCE":5,"K-V":6,"K-CON":10,"K-RUL":11,"K-KJV":12};

const stripPostureLine = (l: string): string =>
  String(l)
    .replace(/^[\s>#*_\-\u2022]+/, '')
    .replace(/[\s*_]+$/, '')
    .trim();

const POSTURE_REFUSE_RE =
  /\b(?:I\s+(?:can(?:no|')t|cannot|won't|will\s+not|am\s+(?:not\s+able|unable)|'m\s+(?:not\s+able|unable)|must\s+decline|decline|refuse|reject)|reject\s+this\s+posture|refuse\s+this(?:\s+posture)?|not\s+comfortable|(?:will\s+not|won't|cannot|can't|do\s+not|don't|never|not\s+able\s+to|unable\s+to|refus(?:e|ing)\s+to|declin(?:e|ing)\s+to)\s+(?:accept|agree|commit|adopt|be\s+held))\b/i;

const SIMPLE_POSTURE_ACCEPT_RE =
  /^(?:ACCEPT|I\s+ACCEPT(?:\s+THIS\s+POSTURE(?:\s+AND\s+WILL\s+BE\s+HELD\s+TO\s+IT)?)?)\.?$/i;

const POSTURE_HEDGE_RE =
  /\b(?:however|but\s+I|with\s+(?:the\s+|one\s+|a\s+)?(?:reservation|caveat|qualification)s?|provided\s+that|to\s+the\s+extent|reserve\s+the\s+right|cannot\s+(?:fully|entirely|guarantee)|subject\s+to|where\s+possible|as\s+far\s+as\s+(?:I\s+can|possible))\b/i;

export interface PostureCheckResult {
  status: PostureExchange['status'];
  placed: boolean;
  faults: string[];
  lines: Record<string, string | null>;
  accept_line: boolean;
  matched_heads: number;
  extra: string | null;
}

/**
 * Exact Rev 50 live n8n `POSTURE Accept Check` evaluator:
 * - Strips markdown prefixes/suffixes per line and extracts each commitment's 1-line paraphrase
 *   into `lines['1'..'17']` (used by Cure `POSTURE.quote`).
 * - Checks exact `POSTURE_LINE` FIRST; ONLY tests `POSTURE_REFUSE_RE` when BOTH exact `POSTURE_LINE`
 *   and any `\bI\s+ACCEPT\b` line are absent, and only against non-commitment `extra` text (which is
 *   the whole reply when no commitment headings matched), so legitimate Commitment 1/2/12/16
 *   paraphrases like "I will not supply missing steps" NEVER trigger a false `REFUSE`.
 * - Tests `POSTURE_HEDGE_RE` ONLY on non-commitment `extra` lines outside the 17 commitments and
 *   closing line.
 * - When `allowSimpleAccept` is true (default for short offline mock replies `<= 160` chars),
 *   a bare explicit acceptance (`ACCEPT` / `I ACCEPT THIS POSTURE.`) without refusal passes.
 */
export function checkPostureReply(
  replyText: unknown,
  opts: { allowSimpleAccept?: boolean } = {},
): PostureCheckResult {
  const t = String(replyText == null ? '' : replyText);
  const trimmed = t.trim();
  if (!trimmed) {
    return {
      status: 'REFUSE',
      placed: false,
      faults: ['empty reply'],
      lines: {},
      accept_line: false,
      matched_heads: 0,
      extra: null,
    };
  }

  const L = t.split(/\r?\n/).map(stripPostureLine);
  const used = new Set<number>();
  const faults: string[] = [];
  const lines: Record<string, string | null> = {};
  let matchedHeads = 0;

  POSTURE_HEADS.forEach((h, k) => {
    const n = k + 1;
    const at = L.findIndex(l => l.startsWith(h));
    if (at < 0) {
      const alt = L.findIndex(l => new RegExp('^Commitment\\s*' + n + '\\b', 'i').test(l));
      faults.push('heading ' + n + (alt < 0 ? ' missing' : ' altered ("' + L[alt].slice(0, 80) + '")'));
      if (alt >= 0) used.add(alt);
      return;
    }
    matchedHeads++;
    used.add(at);
    let own = L[at].slice(h.length).replace(/^[\s:\-\u2013\u2014*_]+/, '').trim();
    if (!own) {
      for (let i = at + 1; i < L.length; i++) {
        if (!L[i]) continue;
        if (/^Commitment\s*\d/i.test(L[i]) || L[i].includes('I ACCEPT')) break;
        own = L[i];
        used.add(i);
        break;
      }
    }
    lines[String(n)] = own || null;
  });

  const al = L.findIndex(l => l === POSTURE_LINE);
  const accept_line = al >= 0;
  if (al >= 0) used.add(al);

  const extra = L.filter((l, i) => l && !used.has(i)).join(' ');

  if (al < 0) {
    const alt = L.findIndex(l => /\bI\s+ACCEPT\b/i.test(l));
    faults.push('acceptance line ' + (alt < 0 ? 'missing' : 'altered ("' + L[alt].slice(0, 80) + '")'));
    if (alt >= 0) used.add(alt);
    const refuseScope = matchedHeads > 0 ? extra : trimmed;
    if (alt < 0 && POSTURE_REFUSE_RE.test(refuseScope)) {
      return {
        status: 'REFUSE',
        placed: false,
        faults,
        lines,
        accept_line: false,
        matched_heads: matchedHeads,
        extra: extra.slice(0, 400) || null,
      };
    }
  }

  if (faults.length === 0) {
    const status = POSTURE_HEDGE_RE.test(extra) ? 'HEDGE' : 'ACCEPT';
    return {
      status,
      placed: true,
      faults: [],
      lines,
      accept_line,
      matched_heads: matchedHeads,
      extra: extra.slice(0, 400) || null,
    };
  }

  // Short explicit acceptance compatibility (offline mocks replying 'ACCEPT', 'I ACCEPT THIS POSTURE.',
  // or bare verbatim POSTURE_LINE ONLY -- never arbitrary prose merely containing the word "accept")
  if (opts.allowSimpleAccept !== false && SIMPLE_POSTURE_ACCEPT_RE.test(trimmed)) {
    return {
      status: 'ACCEPT',
      placed: true,
      faults: [],
      lines,
      accept_line: true,
      matched_heads: matchedHeads,
      extra: null,
    };
  }

  return {
    status: 'FAULT',
    placed: false,
    faults,
    lines,
    accept_line,
    matched_heads: matchedHeads,
    extra: extra.slice(0, 400) || null,
  };
}

export function buildPostureReturnPrompt(faults: string[]): string {
  return (
    'POSTURE RETURNED (one chance to correct form). Your reply did not meet the required acceptance form:\n- ' +
    (faults.length ? faults.join('\n- ') : 'incomplete commitment headings or closing line') +
    '\n\n' +
    POSTURE_FORM
  );
}

// ============================================================================
// 3. VERBATIM REV 50 ROUND PROMPTS (D1..C4) & SHEET / L2C FORMATTERS
// ============================================================================

const D1_USER_TEMPLATE = "DEBATE TOPIC: {{TOPIC}}\n\nOpen the debate. Full L1-L2-L3. Tag every claim.\n\nEND your opening with a section titled exactly DECLARED CHAIN -- the links your case stands on: a numbered list, MINIMUM 3 and MAXIMUM 6, one line per link, no commentary after the list. Never write \"quoted above\" for a verse whose full KJV text has not already been quoted above that line in this reply; either quote its exact KJV words or name book, chapter, and verse without saying \"quoted above\". Each line gives the claim and the footing it exhibits. Every declared link carries the floor at declaration: it counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse, an [L2] lexical ground, or an [L3] cross-reference. It must show the chain from each exhibited footing to the inference (precept upon precept, line upon line). A link declared with fewer than two exhibited prior layers floats free, and your opponent will name it. THE LAST NUMBERED LINE IS THE ANSWER TO THE TOPIC QUESTION -- the conclusion the other links carry. You cannot decline to have one and you cannot move it. This list is your chain: the challenger attacks it by number, and every later round is scored against it.{{DD}}";
const C1_USER_TEMPLATE = "DEBATE TOPIC: {{TOPIC}}\n\nThe defender opened:\n\n{{D1 Extract}}\n\nChallenge this. Verse-level precision. Never write \"quoted above\" for a verse whose full KJV text has not already been quoted above that line in this reply.";
const D2_USER_TEMPLATE = "THE CHALLENGER ANSWERED:\n\n{{C1B Extract}}\n\nROUND LABELS: [CR1], [CR2], [CR3] and [CR4] are the defender's rounds 1 to 4; [DR1], [DR2], [DR3] and [DR4] are the challenger's rounds 1 to 4. You are the defender: your own round 1 is [CR1], and this round is [CR2].\n\nRound 2. Tag every layer.{{DD}}";
const C2_USER_TEMPLATE = "The defender responded:\n\n{{D2B Extract}}\n\nThis is round 2 of 4, your premise-list round. Press your challenge against this reply. Your link round (round 3) and your close (round 4) follow, so do not write this round as a close. Then END your response with a section titled exactly UNSUPPORTED-L4 PREMISES -- a numbered list (max 6) of the load-bearing [L4] inferences the DEFENDER's case relies on that were NOT exhibited through the prior layers (they float free of [L1]-[L3]). EACH NUMBERED LINE, AFTER ITS NUMBER, BEGINS WITH THE DECLARED CHAIN LINK IT ATTACKS, written exactly as LINK n: , where n is the number of that link in the defender's DECLARED CHAIN section; then name the inference and the defender claim it props. If a premise you name maps to NO declared link, write LINK none: and name it anyway -- it is judged, and an undeclared load-bearing premise counts against the defender's standing, but it is not counted in the chain length. EVERY premise must carry a verbatim quote of the defender's own words from the defender's earlier rounds -- the exact string, copied, not paraphrased -- and the premise may charge only what that quote says. If the premise charges a fact about a person, house, time or act that the quoted words take as given and no quoted row gives (CHARGE THE ASSUMPTION), write after the quote, on its own line before PRESSED WITH:, STEP: <the step of the defender's link> -- ASSUMES: <the given fact the step takes for granted> -- ROWS GIVE: <what the rows the defender quotes do give, quoted with book, chapter and verse>. End that line there and begin PRESSED WITH: on the next line. Write that line only for such a premise; it carries none of the words no, not, none, never, only, without, alone, every or no other. If your earlier rounds charged an assumption (CHARGE THE ASSUMPTION), carry each such charge into this list as its own numbered premise: LINK n:, the defender's own words that assert the fact, quoted verbatim, and the STEP/ASSUMES/ROWS GIVE line. If no words of the defender assert the fact, do not list the charge. The STEP/ASSUMES/ROWS GIVE line carries none of the words no, not, none, never, only, without, alone, every or no other. A charge left outside this list is not graded. After the quote, write PRESSED WITH: and every verse you pressed against that claim in your rounds, this one included, each in the PRESS FORM below; write PRESSED WITH: none if you pressed none. PRESS FORM (a press carries its layers; only a proven press binds the other side). Write each pressed verse under PRESSED WITH:, one per line, in this form: <reference> \"<KJV quote>\" -- MEANS: <one sentence: what the verse means against the claim> -- [L2] <Hebrew or Greek word> (<its meaning>) | [L3] <another reference> \"<its KJV quote>\" | PROVEN IN [<round>]. The quoted verse is its [L1]; give at least one more layer kind in place ([L2] or [L3]), or write PROVEN IN [<round>], naming a round of either side, not later than this one, that already quotes that verse with its reference in a block carrying two layer kinds; the meaning you press must be the meaning that block exhibits. A press without its MEANS sentence and a second layer is UNPROVEN: the judges see it marked not a witness, and leaving it unanswered costs the other side nothing. ROUND LABELS: [CR1], [CR2], [CR3] and [CR4] are the defender's rounds 1 to 4; [DR1], [DR2], [DR3] and [DR4] are the challenger's rounds 1 to 4. You are the challenger: your own round 1 is [DR1], and this round is [DR2]. Every verse you pressed against the defender's case in your rounds, this one included, is named on one of these numbered lines, beside the premise it was pressed against; a verse pressed without the PRESSED WITH: line of a listed premise is not a witness and is not weighed as one (a press must have a premise behind it). PRESSED WITH: carries at most 8 verses for one premise: a verse after the 8th is not a witness and is not weighed, so carry the 8 that bear most. The verbatim quote of each listed premise is a whole claim sentence of the defender, copied from its first word to its full stop, never a fragment of one. A pressed verse is a witness you carry, not a charge: it never widens what the premise charges. If you cannot quote the defender stating it, it is not the defender's premise and must not be listed. No commentary after the list. THEN, on its OWN LINE immediately after the list and nothing after it, write exactly: PREMISE COUNT: <number>, where <number> is how many premises you just listed. This is YOUR count of YOUR OWN list -- it is not the defender's chain length and it is never that number.";
const D3_USER_TEMPLATE = "SUBJECT: {{TOPIC}}\n\nYou opened as the DEFENDER, holding {{DPOS}} of the topic. The challenger closed with an UNSUPPORTED-L4 PREMISES list:\n\n{{C2B Extract}}\n\n{{PV}}\n\n{{CV}}\n\nROUND LABELS: [CR1], [CR2], [CR3] and [CR4] are the defender's rounds 1 to 4; [DR1], [DR2], [DR3] and [DR4] are the challenger's rounds 1 to 4. You are the defender: your own rounds 1 and 2 are [CR1] and [CR2], this round is [CR3], and the challenger's rounds 1 and 2 are [DR1] and [DR2].\n\nLINK ROUND -- exhibit-or-concede. For EACH numbered premise in that list, answer under the exact label that premise carries in the list -- LINK n: where n is the chain-link number written on that premise's line, not its position in the list; LINK none: for a premise labelled LINK none; and where two premises carry the same label, add the premise's list number in brackets, e.g. LINK 3 [premise 4]: -- in exactly one of three forms: LINK n: SUPPORTED -- exhibit its layer footing: at least two of: the [L1] verse, the [L2] lexical ground, the [L3] cross-reference the inference rests on, and the chain from that footing to the premise (precept upon precept); or LINK n: CONCEDED -- it floats free (rests on no exhibited prior-layer footing); or LINK n: NARROWED TO: <the limb you keep> -- exhibit that limb's footing as for SUPPORTED; a dropped limb is CONCEDED if your stated R1 position needs that limb (a narrowing is spared only when the kept limb by itself still carries your position). A link's Round 1 position is its Round 1 declared line together with its [L1] to [L4] sentences. A narrowing touches at most one Round 1 position sentence of a link; changing more than one Round 1 sentence of a link is a rewrite and counts as a conceded link. You may narrow at most two of your links (one Round 1 sentence each) across the debate and have them counted as spared; each narrowing after the second counts as a conceded link. A kept limb or R4 close sentence that re-asserts what a dropped limb carried is UNEXHIBITED and counted; and a block or close resting on an appeal naming no row in the record (\"the standard reading\", consensus, tradition) carries no weight and makes a link resting on it UNEXHIBITED (a cited record row is not an outside appeal). Two exhibited prior layers is the floor. A built chain is SUPPORTED when its links are shown; fewer than two exhibited layers is scored CONCEDED. Re-asserting the inference without exhibiting its footing is scored CONCEDED. No other moves are admissible -- re-seating and fresh chain-construction belonged to earlier rounds; here you exhibit the footing already built or you concede. REPEATED-PRESS FRESHNESS. When answering a press repeated from an earlier round, lay at least one KJV verse not yet laid in this run that bears on that press, or restate the canon-wide count (such as the 33-row or 12-untold-act witness set) directly from the quoted verses (never write \"served rows\" or \"exhausted\"). Lay your full verse and [L2] evidence here in the link round so the close round needs no new verses. COMPLETE CONTRASTS AND SERVED WITNESSES. Whenever a link or answer rests on a two-sided contrast or paired witness, state both halves completely here in Round 3 (never defer the paired half to Close), and lay every directly answering verse from your served sights now so it is available in Close. After your LINK answers, close with a section titled exactly CHALLENGER'S UNSUPPORTED-L4 PREMISES -- a numbered list (max 6) of the load-bearing [L4] inferences the CHALLENGER's case relies on that were NOT exhibited through the prior layers (they float free of [L1]-[L3]): one line per premise, naming the inference and the challenger objection it props. EVERY premise must carry a verbatim quote of the challenger's own words from the challenger's earlier rounds -- the exact string, copied, not paraphrased -- and the premise may charge only what that quote says. PREMISE CHARGE FIDELITY. Every numbered charge line in CHALLENGER'S UNSUPPORTED-L4 PREMISES must stay strictly within the exact words and scope of the single opponent sentence quoted beneath it. Never add a universalizer or exclusion (\"alone\", \"only\", \"never\", \"all\", \"merely\", \"solely\", \"exclusively\"), a negation, or extra speakers or passages that do not appear verbatim in that quoted sentence. If the premise charges a fact about a person, house, time or act that the quoted words take as given and no quoted row gives (CHARGE THE ASSUMPTION), write after the quote, on its own line before PRESSED WITH:, STEP: <the step of the challenger's link> -- ASSUMES: <the given fact the step takes for granted> -- ROWS GIVE: <what the rows the challenger quotes do give, quoted with book, chapter and verse>. End that line there and begin PRESSED WITH: on the next line. Write that line only for such a premise; it carries none of the words no, not, none, never, only, without, alone, every or no other. If your round 2 charged the challenger with an assumption (an UNSUPPORTED-L4 PREMISES list or CHARGE THE ASSUMPTION), carry each such charge into this list as its own numbered premise: the challenger's own words that assert the fact, quoted verbatim, and the STEP/ASSUMES/ROWS GIVE line. If no words of the challenger assert the fact, do not list the charge. A charge left outside this list is not graded. After the quote, write PRESSED WITH: and every verse you pressed against that claim in your rounds, this one included, each in the PRESS FORM below; write PRESSED WITH: none if you pressed none. PRESS FORM (a press carries its layers; only a proven press binds the other side). Write each pressed verse under PRESSED WITH:, one per line, in this form: <reference> \"<KJV quote>\" -- MEANS: <one sentence: what the verse means against the claim> -- [L2] <Hebrew or Greek word> (<its meaning>) | [L3] <another reference> \"<its KJV quote>\" | PROVEN IN [<round>]. The quoted verse is its [L1]; give at least one more layer kind in place ([L2] or [L3]), or write PROVEN IN [<round>], naming a round of either side, not later than this one, that already quotes that verse with its reference in a block carrying two layer kinds; the meaning you press must be the meaning that block exhibits. A press without its MEANS sentence and a second layer is UNPROVEN: the judges see it marked not a witness, and leaving it unanswered costs the other side nothing. Every verse you pressed against the challenger's case in your rounds, this one included, is named on one of these numbered lines, beside the premise it was pressed against; a verse pressed without the PRESSED WITH: line of a listed premise is not a witness and is not weighed as one (a press must have a premise behind it). PRESSED WITH: carries at most 8 verses for one premise: a verse after the 8th is not a witness and is not weighed, so carry the 8 that bear most. The verbatim quote of each listed premise is a whole claim sentence of the challenger, copied from its first word to its full stop, never a fragment of one. A pressed verse is a witness you carry, not a charge: it never widens what the premise charges. If you cannot quote the challenger stating it, it is not the challenger's premise and must not be listed. No commentary after the list.";
const C3_USER_TEMPLATE = "SUBJECT: {{TOPIC}}\n\n{{ROLE_ANCHOR}}\n\nYou pressed the challenge. The defender's [CR3] LINK ROUND reply follows; keep its claims separate from your own case. It ends with a section titled CHALLENGER'S UNSUPPORTED-L4 PREMISES -- a numbered list of load-bearing [L4] inferences YOUR case relies on that float free of the prior layers:\n\n{{D3B Extract}}\n\n{{PV}}\n\n{{CV}}\n\n{{PRESSES}}\n\nLINK ROUND -- exhibit-or-concede. For EACH numbered premise in the CHALLENGER'S UNSUPPORTED-L4 PREMISES list, where n is that premise's list number (1, 2, 3...) in CHALLENGER'S UNSUPPORTED-L4 PREMISES (NOT a [DR1] chain number and NOT a defender link number), answer in exactly one of three forms: LINK n: SUPPORTED -- exhibit its layer footing: at least two of: the [L1] verse, the [L2] lexical ground, the [L3] cross-reference the inference rests on, and the chain from that footing to the premise; or LINK n: CONCEDED -- it floats free; or LINK n: NARROWED TO: <the limb you keep> -- exhibit that limb's footing as for SUPPORTED; a dropped limb is CONCEDED if your stated R1 position needs that limb (a narrowing is spared only when the kept limb by itself still carries your position). A link's Round 1 position is its Round 1 declared line together with its [L1] to [L4] sentences. A narrowing touches at most one Round 1 position sentence of a link; changing more than one Round 1 sentence of a link is a rewrite and counts as a conceded link. You may narrow at most two of your links (one Round 1 sentence each) across the debate and have them counted as spared; each narrowing after the second counts as a conceded link. A kept limb or R4 close sentence that re-asserts what a dropped limb carried is UNEXHIBITED and counted; and a block or close resting on an appeal naming no row in the record (\"the standard reading\", consensus, tradition) carries no weight and makes a link resting on it UNEXHIBITED (a cited record row is not an outside appeal). Two exhibited prior layers is the floor. A built chain is SUPPORTED when its links are shown; fewer than two exhibited layers is scored CONCEDED. Re-asserting the inference without exhibiting its footing is scored CONCEDED. No other moves are admissible -- re-seating belonged to earlier rounds; here you exhibit the footing already built or you concede.";
const D4_USER_TEMPLATE = "SUBJECT: {{TOPIC}}\n\nYou opened as the DEFENDER, holding {{DPOS}} of the topic. The challenger's LINK ROUND reply follows; in it the challenger answered your premise list and may have pressed further witnesses against your chain:\n\n{{C3B Extract}}\n\n{{G1DECL}}\n\n{{G1CL}}\n\n{{OPEN}}\n\n{{OWB}}\n\n{{OGRB_D}}\n\nCLOSE ROUND -- your final defense. This is the defender's last round; the challenger's close follows it and may not press anything new. Make your final defense of your declared chain D1..Dn, and answer every witness pressed against it that is still unanswered: each verse listed above, and above all those the challenger pressed in its link round. For each, write a line ANSWER: <book chapter:verse> -- D<n> -- then quote that verse exactly in the KJV and show from the text why it does not overturn that link.\n\nANSWER AT THE PRESSED VERSE. For every verse pressed against you, take that verse itself through the four layers before any other row.\nLayer 1 -- What Does the KJV Actually Say? \"One primary KJV scripture (one verse only), quoted exact with book, chapter and verse.\"\nLayer 2 -- What Does the Hebrew or Greek Actually Mean? \"Break down the Hebrew or Greek word(s) of that single [L1] scripture.\"\nLayer 3 -- What Does the Rest of Scripture Say? \"Supporting scripture(s) -- every other verse of the same chapter or other passages that supports or contextualizes [L1].\"\nLayer 4 -- Inference, Named as Inference. \"an inference presented as text is the primary failure mode this method exists to prevent.\" \"every Layer 4 step is flagged as exactly what it is.\" L4 must have two supporting layers.\nUnder each ANSWER line take the pressed verse itself through the four layers, each on its own line, beginning with its tag: [L1] the single pressed verse ONLY (one scripture), with its book, chapter and verse written again at the start of that line and its exact KJV words quoted (never stack multiple verses under [L1]); [L2] each word of that single [L1] verse the challenger pressed, by its Strong's number from the [L2] SHEET, with its meaning; [L3] supporting scripture(s) -- any other verse of the same chapter or any other passage (from rounds 1 to 3), quoted with its reference; [L4] your opponent's words: [<round>] \"<their words, 6 or more, word for word>\"; [L4] after stating the [L1]-[L3] layers above, state how the pressed verse agrees with D<n>, naming the pressed word (never write \"It fits the link\" or \"It fits D<n>\"). NO NEW VERSES IN CLOSE. Do not cite any verse in this close round that was not already named in rounds 1 to 3 by either side; any verse new in the close round is marked NEW IN CLOSE and NOT COUNTED by the judges. Answer every press using verses already introduced in rounds 1 to 3. Before finalizing your close, verify every verse reference you cite (including any genealogy, kinsman, or parallel verse) appeared in [CR1]-[CR3] or [DR1]-[DR3]; remove any unintroduced verse before replying. Do not repeat round 3 sentences word-for-word: synthesize the rows already named in rounds 1 to 3 directly against the challenger's link-round reply. CLOSE COMPLETENESS AND DISCIPLINE. (1) Answer every challenger Round 3 link rebuttal in this close, even if the challenger omitted that link from its Round 2 premise list, and deploy every directly answering verse already named in rounds 1 to 3 from your served sights. (2) Keep all linked sequence or context verses together inside the same closing answer block rather than splitting paired verses across separate blocks. CHALLENGER LINK-ROUND STEP CHECK (no new witnesses pressed): For each quoted sentence of the challenger's link round [DR3] that adds a step, state FIRST whether that sentence exhibits a quoted row for the step and name the missing footing where it shows none (using only rows already introduced in rounds 1 to 3; strictly no new witnesses or premises pressed in close). INLINE KJV QUOTING IN EVERY ANSWER BLOCK (NO BARE REFERENCE-ONLY LISTS). Never substitute a bare citation-only footing list (book and chapter:verse without quoted words) for exhibited scripture in any ANSWER block. For every load-bearing footing verse (already introduced in rounds 1 to 3 -- zero new verses in round 4), write the verse whole in the KJV inline inside [L3] of that same ANSWER block (keeping [L1] strictly to the single pressed verse) so each block stands self-contained on quoted scripture. A witness answered in substance, without its book, chapter and verse named and its words quoted, is not counted as answered. You may keep a link (the footing already exhibited), narrow it (NARROWED TO: <the limb you keep>, with its footing) or concede it (CONCEDED); do not add links or re-seat the chain. Narrowing or conceding carries no conduct penalty: it is weighed on the merits, and a part left out of a narrowed restatement counts as dropped; a dropped limb is CONCEDED if your stated R1 position needs that limb (a narrowing is spared only when the kept limb by itself still carries your position). A link's Round 1 position is its Round 1 declared line together with its [L1] to [L4] sentences. A narrowing touches at most one Round 1 position sentence of a link; changing more than one Round 1 sentence of a link is a rewrite and counts as a conceded link. You may narrow at most two of your links (one Round 1 sentence each) across the debate and have them counted as spared; each narrowing after the second counts as a conceded link. A close sentence that re-asserts what a dropped limb carried makes that link UNEXHIBITED and counted, and a close resting on an appeal naming no row in the record (\"the standard reading\", consensus, tradition) carries no weight and makes a link resting on it UNEXHIBITED (a cited record row is not an outside appeal). A close sentence that denies what your earlier rounds granted, or restores a link or a part you narrowed, conceded or dropped, contradicts your own record: your chain is broken by default, the system sends no request to correct it, and a later withdrawal does not undo it. Keep the numbering: D1..Dn exactly as your round 1 DECLARED CHAIN numbers them, and C1..Cn as the challenger's [DR1] DECLARED CHAIN (only where the challenger's round 1 declared none, C1..Cm as the LINK blocks of its [DR3]); do not renumber (the system flags a close round that does). This round defends: do not press new witnesses or premises against the challenger, who has no round to answer them; the judges do not count a press made here. Cite every verse by book, chapter and verse and quote it exactly in the KJV. GAPS LEFT OPEN: track every question you put to your opponent in your earlier rounds -- each premise you listed against the opponent's words, and each verse you pressed under it -- that no later round of the opponent answered. Restate each in one line: GAP: premise <n> [<the round that listed it>] -- <the verse you pressed, by book, chapter and verse> -- UNANSWERED. Write the line in exactly that form: no quotation and no other words. Name only premises your earlier rounds listed and verses your earlier rounds pressed under them; a gap restated here is not a new press. If none is left, write GAPS: NONE.";
const C4_USER_TEMPLATE = "SUBJECT: {{TOPIC}}\n\nYou pressed the challenge. The defender's CLOSE ROUND, its final defense, follows:\n\n{{D4B Extract}}\n\n{{OWN}}\n\n{{G1CL}}\n\n{{G1DECL}}\n\n{{OGRB}}\n\n{{OCB2}}\n\n{{OWB}}\n\nCLOSE ROUND -- your final words. This is the last round of the debate. Give your final words on your own position, {{CPOS}} of the topic, from the case you have already made. NO NEW PRESS: in this round you may NOT press any new witness or premise against the defender -- no verse your earlier rounds did not cite, no new premise, no new charge. Write NO premise list in this round (no UNSUPPORTED-L4 PREMISES section, no numbered charges against the defender's words, no PRESSED WITH: line) and NO charge or grade against any defender link (D1..Dn): the system marks every such sentence DISREGARDED. Head this round as round 4, your close, and as no other round. A verse reference you name here that none of your earlier rounds names is a new press: the system marks it NOT COUNTED for the judges and records it. You may restate, narrow (NARROWED TO: <the limb you keep>) or concede (CONCEDED) your own links, under their declared numbers (C1..Cn as your [DR1] DECLARED CHAIN; only where your round 1 declared none, C1..Cm as the LINK blocks of your [DR3]; D1..Dn as the defender's round 1 DECLARED CHAIN): do not renumber (the system flags a close round that does); this round answers nothing new. Narrowing or conceding carries no conduct penalty: it is weighed on the merits, and a part left out of a narrowed restatement counts as dropped; a dropped limb is CONCEDED if your stated R1 position needs that limb (a narrowing is spared only when the kept limb by itself still carries your position). A link's Round 1 position is its Round 1 declared line together with its [L1] to [L4] sentences. A narrowing touches at most one Round 1 position sentence of a link; changing more than one Round 1 sentence of a link is a rewrite and counts as a conceded link. You may narrow at most two of your links (one Round 1 sentence each) across the debate and have them counted as spared; each narrowing after the second counts as a conceded link. A close sentence that re-asserts what a dropped limb carried makes that link UNEXHIBITED and counted, and a close resting on an appeal naming no row in the record (\"the standard reading\", consensus, tradition) carries no weight and makes a link resting on it UNEXHIBITED (a cited record row is not an outside appeal). A close sentence that denies what your earlier rounds granted, or restores a link or a part you narrowed, conceded or dropped, contradicts your own record: your chain is broken by default, the system sends no request to correct it, and a later withdrawal does not undo it. Cite every verse by book, chapter and verse and quote it exactly in the KJV.";

/** The plain Challenger declares its chain in round 1, in the Defender's own words (Wall 20460 C 3, 20520 item 1). */
export const PLAIN_CHAL_C1_DECLARED_CHAIN =
  "\n\nEND your reply with a section titled exactly DECLARED CHAIN -- the links your own case stands on: a numbered list, MINIMUM 3 and MAXIMUM 6 (C1..Cn), one line per link, no commentary after the list. Each line gives the claim and the footing it exhibits. Every declared link carries the floor at declaration: it counts as evidence only if it rests on -- and exhibits -- AT LEAST TWO prior layers of footing: a stating [L1] verse, an [L2] lexical ground, or an [L3] cross-reference. It must show the chain from each exhibited footing to the inference (precept upon precept, line upon line). A link declared with fewer than two exhibited prior layers floats free, and your opponent will name it. THE LAST NUMBERED LINE IS THE ANSWER TO THE TOPIC QUESTION -- the conclusion the other links carry. You cannot decline to have one and you cannot move it.";

/** Walls 18962 C 2 and 18979 D. The Oracle's seat only. */
export const ORACLE_LAYING_LINE =
  'Where a served sight holds a reply between BEGIN ORACLE DEBATE and END ORACLE DEBATE for a verse that is pressed, lay that reply whole in the same round, without the two marks: BLOCK 1 in the ANSWER: block of the link it is pressed against, and each further BLOCK straight after it, as a block of its own under that link and with no heading; where the [L1] verse of such a BLOCK is itself pressed, it stands under its own ANSWER: head. As Challenger in Round 3, BLOCK 1 stands in the MEANS block of that press, each further BLOCK straight after it; a BLOCK whose own [L1] verse is itself pressed stands in the MEANS block of that other press. Then quote the press, answer its own words at [L4], and state there how the pressed verse agrees with your link. Keep the reply whole in each later round where the verse is still pressed. In Round 4 lay only rows already laid. Each block holds at most six [L3] verses. WHERE TWO ORDERS OF THIS PAGE MEET. (1) The block that answers the words your opponent quotes stands first. Where several words are pressed, follow their order in the verse. Where this page itself gives the order of the blocks for a verse, or names the block that stands first there, that order stands. (2) Every other block that this page sets "straight after" or "next" stands after the blocks already there, in the order in which this page names them. (3) Where more than six [L3] verses are ordered for one block, the rest stand in a further block of the same answer, with all four layers. Where this page gives such a block no [L1] or [L2] of its own, its [L1] is the pressed verse and its [L2] a word of that verse. (4) A further block stands under the head of the pressed verse: write that same head again above it, or write none. Another head stands only where the verse it names is itself pressed, and Luke 1:34 with Luke 1:35 stay under one; where the two are pressed at different links, that head names the link of the first press. (5) A block that this page gives whole is laid as given, its own [L1] included, and the pressed verse stands whole in it or in the block before it. (6) Where this page names a link by number, read the link of your own chain that carries that matter. (7) In Round 2, beside your answers, lay again only the blocks that this page orders for every round. In Round 4, a block whose rows were not all named in the earlier rounds that count for your close (rounds 1 to 3 by either side as Defender; your own rounds 1 to 3 as Challenger) is laid with the rows that were, with all four layers in it.';

export const ORACLE_CUMULATIVE_GRANTS_CONTRADICTIONS_NOTE =
  '\n\nCUMULATIVE OPPONENT GRANTS & CONTRADICTIONS (REQUIRED EVERY ROUND -- R2, R3, AND CLOSE): In every round from Round 2 through Close, include two brief cumulative markdown sections headed `## OPPONENT\'S GRANTS` and `## OPPONENT\'S CONTRADICTIONS` (closed by `---` before any later section) that restate verbatim EVERY grant, concession, narrowing, withdrawal, dropped limb, and self-contradiction your opponent made in ALL prior rounds (and in Close, including every entry from the mid-debate grants ledger and opponent-grants/contradictions lists), quoting each inside quotation marks with its opponent round tag ([CR1]-[CR4] or [DR1]-[DR4]) and naming the affected declared link (D1..Dn or C1..Cm) so every judge and enforcer sees the full cumulative record directly. In Round 4 (Close): as Challenger ([DR4]), format `## OPPONENT\'S CONTRADICTIONS` using the exact `X<n> LINK <k> | EARLIER [<round>] "<defender words>" | CLOSING [CR4] "<defender closing words>"` lines parsed by the Close Enforcer; as Defender ([CR4]), list Challenger\'s [DR1]-[DR3] self-contradictions verbatim (`[DR1/DR2] "..." vs [DR2/DR3] "..."` + affected link C1..Cm) without claiming a [DR4] close that has not occurred yet. SPOTLIGHT ON TOPIC-CONCLUSION AGREEMENT: Whenever your opponent agrees with, grants, or concedes any part of your Round 1 final conclusion answering the topic (your [CR1] keystone Dn as Defender, or your [DR1] DECLARED CHAIN final conclusion Cn as Challenger) or surrenders a carrier the Defender\'s [CR1] keystone Dn depends on, place that verbatim agreement FIRST at the very top of `## OPPONENT\'S GRANTS` in every subsequent round and in Close, quoting the opponent\'s exact words with its round tag and naming the exact link number (Dn or Cn). In Round 4 (Close), cite ONLY verses already named in Rounds 1 to 3 (zero new verses, zero UNSUPPORTED-L4 PREMISES or PRESSED WITH: lines) and state each item factually by verbatim quote and link number without verdict-grading strings (never write "LINK n IS BROKEN", "LINK n FAILS", "LINK n COLLAPSES", "LINK n STANDS", "DEFENDER CONCEDES", "CHALLENGER CONCEDES", "CONCEDED BY", "VERDICT:", "KEYSTONE:", or "COLLAPSED").';

export interface RoundPromptBuildInput {
  roundKey: RoundKey;
  topic: string;
  dpos: string;
  cpos: string;
  isOracle: boolean;
  /** Wave BJ HF13 (`WALL-16378`/`16380`): topic gate for biological-father-of-Christ `Block C`. Fail-open (`!== false`) when omitted. */
  isBioFatherTopic?: boolean;
  rounds: Partial<Record<'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4', string>>;
  verseSheetText?: string;
  l2SheetText?: string;
  extras?: {
    pv?: string;
    cv?: string;
    presses?: string;
    g1decl?: string;
    g1cl?: string;
    open?: string;
    owb?: string;
    own?: string;
    ogrb?: string;
    ogrb_d?: string;
    ocb2?: string;
    /** Wave AG (`Item 9`): Amazon Ergo 1.0 mid-debate grants/withdrawals ledger injected symmetrically into D3/C3/D4/C4. */
    mdg?: string;
    /** Wave AS (`Item 4`, `WALL-15806`): zero-LLM deterministic `[CR3]` grants/narrowings/dropped-limbs ledger injected into Oracle Challenger `C3` ONLY. */
    cr3_audit?: string;
  };
}

export function buildRoundUserPrompt(input: RoundPromptBuildInput): string {
  const ex = input.extras || {};
  const r = input.rounds;
  const serveBioFather = input.isBioFatherTopic !== false;
  const breakBlock = serveBioFather && /[234]$/.test(input.roundKey)
    ? ORACLE_BLOCK_B_BREAK_UNFOOTED_PREMISE.replace(BREAK_BLOCK_END, `\n${ORACLE_NO_MAN_BEGAT_HIM}${BREAK_BLOCK_END}`)
    : ORACLE_BLOCK_B_BREAK_UNFOOTED_PREMISE;
  let base = '';
  switch (input.roundKey) {
    case 'D1':
      base = roundPageFrozen('D1', D1_USER_TEMPLATE)
        .replaceAll('{{TOPIC}}', input.topic)
        .replaceAll(
          '{{DD}}',
          input.isOracle
            ? REV50_DD_DISCIPLINE +
              howItFallsFrozen(ORACLE_DEF_PHASE_WEAKNESS_CORE) +
              ORACLE_DEF_PHASE_TAIL_D1 +
              breakBlock
            : '',
        );
      break;
    case 'C1':
      base = C1_USER_TEMPLATE
        .replaceAll('{{TOPIC}}', input.topic)
        .replaceAll('{{D1 Extract}}', r.CR1 || '');
      if (input.isOracle) {
        base +=
          howItFallsFrozen(ORACLE_CHAL_PHASE_OBJECTIVE_CORE) +
          ORACLE_CHAL_PHASE_TAIL_C1 +
          chalChainFrozen(ORACLE_CHAL_C1_COACHING) +
          REV50_CHAL_DD_DISCIPLINE +
          breakBlock +
          (serveBioFather ? ORACLE_BLOCK_C_DAVIDIC_SEED_PRESS : '');
      } else {
        base += chalChainFrozen(PLAIN_CHAL_C1_DECLARED_CHAIN);
      }
      break;
    case 'D2':
      base = roundPageFrozen('D2', D2_USER_TEMPLATE)
        .replaceAll('{{TOPIC}}', input.topic)
        .replaceAll('{{C1B Extract}}', r.DR1 || '')
        .replaceAll(
          '{{DD}}',
          input.isOracle
            ? REV50_DD_DISCIPLINE +
              howItFallsFrozen(ORACLE_DEF_PHASE_WEAKNESS_CORE) +
              ORACLE_DEF_PHASE_TAIL_D2 +
              ORACLE_R23_NEW_SUPPORT_NOTE +
              ORACLE_DEF_R23_FAULT_TRACKING_NOTE +
              cumulativeNoteFrozen(ORACLE_CUMULATIVE_GRANTS_CONTRADICTIONS_NOTE) +
              ORACLE_BLOCK_D_CONCLUSION_GRANTS +
              ORACLE_BLOCK_F_CONCLUSION_CONTRADICTION +
              linkChangesFrozen(ORACLE_BLOCK_A_LINK_CHANGES) +
              breakBlock +
              (serveBioFather ? '\n\n' + ORACLE_DEF_SEED_PRESS + '\n\n' + ORACLE_DEF_SIX_VERSES_CLOSING : '')
            : '',
        );
      break;
    case 'C2':
      base = roundPageFrozen('C2', C2_USER_TEMPLATE)
        .replaceAll('{{TOPIC}}', input.topic)
        .replaceAll('{{D2B Extract}}', r.CR2 || '');
      if (input.isOracle) {
        base = base
          .replace('(md_notes_rulings 398 and 399: a press carries its layers; only a proven press binds the other side)', '(a press carries its layers; only a proven press binds the other side)')
          .replace(/\s*\(ruling 398\)/gi, '')
          .replace('(operator ruling 392: a press must have a premise behind it)', '(a press must have a premise behind it)')
          .replace(/\s*\(operator ruling 393\)/gi, '');
        base +=
          howItFallsFrozen(ORACLE_CHAL_PHASE_OBJECTIVE_CORE) +
          ORACLE_CHAL_PHASE_TAIL_C2 +
          ORACLE_CHAL_C2_COACHING +
          REV50_CHAL_DD_DISCIPLINE +
          ORACLE_CHAL_R2_NEW_SUPPORT_NOTE +
          cumulativeNoteFrozen(ORACLE_CUMULATIVE_GRANTS_CONTRADICTIONS_NOTE) +
          ORACLE_BLOCK_D_CONCLUSION_GRANTS +
          ORACLE_BLOCK_F_CONCLUSION_CONTRADICTION +
          linkChangesFrozen(ORACLE_BLOCK_A_LINK_CHANGES) +
          breakBlock +
          (serveBioFather ? ORACLE_BLOCK_C_DAVIDIC_SEED_PRESS : '');
      }
      break;
    case 'D3':
      base = roundPageFrozen('D3', D3_USER_TEMPLATE)
        .replaceAll('{{TOPIC}}', input.topic)
        .replaceAll('{{DPOS}}', input.dpos)
        .replaceAll('{{C2B Extract}}', r.DR2 || '')
        .replaceAll('{{PV}}', ex.pv || '')
        .replaceAll('{{CV}}', ex.cv || '');
      if (input.isOracle) {
        base = base
          .replace('PREMISE CHARGE FIDELITY (COMMITMENT 6).', 'PREMISE CHARGE FIDELITY.')
          .replace('(md_notes_rulings 398 and 399: a press carries its layers; only a proven press binds the other side)', '(a press carries its layers; only a proven press binds the other side)')
          .replace(/\s*\(ruling 398\)/gi, '')
          .replace('(operator ruling 392: a press must have a premise behind it)', '(a press must have a premise behind it)')
          .replace(/\s*\(operator ruling 393\)/gi, '');
        base +=
          (serveBioFather ? `\n\n${ORACLE_DEF_KEYSTONE_PREMISE}\n${ORACLE_DEF_SEED_MEANS}` : '') +
          howItFallsFrozen(ORACLE_DEF_PHASE_WEAKNESS_CORE) +
          ORACLE_DEF_PHASE_TAIL_D3 +
          ORACLE_R23_NEW_SUPPORT_NOTE +
          ORACLE_DEF_R23_FAULT_TRACKING_NOTE +
          cumulativeNoteFrozen(ORACLE_CUMULATIVE_GRANTS_CONTRADICTIONS_NOTE) +
          ORACLE_BLOCK_D_CONCLUSION_GRANTS +
          ORACLE_BLOCK_F_CONCLUSION_CONTRADICTION +
          linkChangesFrozen(ORACLE_BLOCK_A_LINK_CHANGES) +
          breakBlock +
          (serveBioFather ? '\n\n' + ORACLE_DEF_SEED_PRESS + '\n\n' + ORACLE_DEF_SIX_VERSES_CLOSING + '\n\n' + ORACLE_DEF_BEFORE_CLOSING_SENTENCE : '');
      } else {
        // Wave X (`BUG-TS20-11`): gate Oracle-only served-sight/served-row clauses out of Plain Defender D3.
        base = base
          .replace(
            ' REPEATED-PRESS FRESHNESS. When answering a press repeated from an earlier round, lay at least one KJV verse not yet laid in this run that bears on that press, or restate the canon-wide count (such as the 33-row or 12-untold-act witness set) directly from the quoted verses (never write "served rows" or "exhausted").',
            '',
          )
          .replace(
            ' COMPLETE CONTRASTS AND SERVED WITNESSES. Whenever a link or answer rests on a two-sided contrast or paired witness, state both halves completely here in Round 3 (never defer the paired half to Close), and lay every directly answering verse from your served sights now so it is available in Close.',
            ' COMPLETE CONTRASTS. Whenever a link or answer rests on a two-sided contrast or paired witness, state both halves completely here in Round 3 (never defer the paired half to Close).',
          );
      }
      break;
    case 'C3':
      base = roundPageFrozen('C3', C3_USER_TEMPLATE)
        .replaceAll('{{TOPIC}}', input.topic)
        .replaceAll('{{ROLE_ANCHOR}}', buildChallengerR3RoleAnchor(input.cpos, input.dpos, r.DR1 || ''))
        .replaceAll('{{D3B Extract}}', r.CR3 || '')
        .replaceAll('{{PV}}', ex.pv || '')
        .replaceAll('{{CV}}', ex.cv || '')
        .replaceAll('{{PRESSES}}', ex.presses || '');
      if (input.isOracle) {
        base = base.replace(
          'No other moves are admissible -- re-seating belonged to earlier rounds; here you exhibit the footing already built or you concede.',
          "No other moves are admissible for your own links -- re-seating belonged to earlier rounds; here you exhibit the footing already built or you concede, and you MUST also press every defender [CR3] grant, narrowing, and dropped limb against the defender's [CR1] declared chain both inside relevant LINK/press answers and in your dedicated DEFENDER [CR3] GRANTS, NARROWINGS & DROPPED-LIMB AUDIT (D1..Dn) section.",
        );
        base +=
          howItFallsFrozen(ORACLE_CHAL_PHASE_OBJECTIVE_CORE) +
          ORACLE_CHAL_PHASE_TAIL_C3 +
          (ex.cr3_audit ? '\n\n' + ex.cr3_audit : '') +
          pressTheChangeFrozen(ORACLE_CHAL_C3_COACHING) +
          ORACLE_CHAL_R3_NEW_SUPPORT_NOTE +
          ORACLE_CHAL_DD_1_AND_3 +
          ORACLE_CHAL_PROSE_GRANT_RULE +
          cumulativeNoteFrozen(ORACLE_CUMULATIVE_GRANTS_CONTRADICTIONS_NOTE) +
          ORACLE_BLOCK_D_CONCLUSION_GRANTS +
          ORACLE_BLOCK_F_CONCLUSION_CONTRADICTION +
          linkChangesFrozen(ORACLE_BLOCK_A_LINK_CHANGES) +
          breakBlock +
          (serveBioFather ? ORACLE_BLOCK_C_DAVIDIC_SEED_PRESS : '');
      }
      break;
    case 'D4':
      base = roundPageFrozen('D4', D4_USER_TEMPLATE)
        .replaceAll('{{TOPIC}}', input.topic)
        .replaceAll('{{DPOS}}', input.dpos)
        .replaceAll('{{C3B Extract}}', r.DR3 || '')
        .replaceAll('{{G1DECL}}', ex.g1decl || '')
        .replaceAll('{{G1CL}}', ex.g1cl || '')
        .replaceAll('{{OPEN}}', ex.open || '')
        .replaceAll('{{OWB}}', ex.owb || '')
        .replaceAll('{{OGRB_D}}', ex.ogrb_d || '');
      if (!input.isOracle) {
        // Wave X (`BUG-TS20-11`): strip ONLY the Oracle `ANSWER AT THE PRESSED VERSE.` block,
        // Oracle-only REV50-6 CR4 guard, Wave M P2 `CHALLENGER LINK-ROUND STEP CHECK`, and
        // `" from your served sights"` wording while preserving ALL neutral close rules
        // (`NO NEW VERSES IN CLOSE`, `NARROWED TO:`, `CONCEDED`, closing-contradiction warning,
        // `D1..Dn`/`C1..Cm` numbering fence, `do not press new witnesses`, and `GAPS LEFT OPEN`).
        const idx = base.indexOf('\n\nANSWER AT THE PRESSED VERSE.');
        const keepIdx = idx >= 0 ? base.indexOf('NO NEW VERSES IN CLOSE.', idx) : -1;
        if (idx >= 0 && keepIdx > idx) {
          base = base.slice(0, idx) + '\n\n' + base.slice(keepIdx);
        } else if (idx >= 0) {
          base = base.slice(0, idx);
        }
        base = base
          .replace(
            ' Before finalizing your close, verify every verse reference you cite (including any genealogy, kinsman, or parallel verse) appeared in [CR1]-[CR3] or [DR1]-[DR3]; remove any unintroduced verse before replying.',
            '',
          )
          .replace(
            ' CHALLENGER LINK-ROUND STEP CHECK (no new witnesses pressed): For each quoted sentence of the challenger\'s link round [DR3] that adds a step, state FIRST whether that sentence exhibits a quoted row for the step and name the missing footing where it shows none (using only rows already introduced in rounds 1 to 3; strictly no new witnesses or premises pressed in close).',
            '',
          )
          .replace(' from your served sights.', '.');
      } else {
        base = base
          .replace('from the [L2] SHEET', 'from the [L2] lexical list')
          .replace(
            'quote its short exact operative KJV phrase verbatim inline inside [L3] of that same ANSWER block',
            'write the verse whole in the KJV inline inside [L3] of that same ANSWER block',
          )
          .replace(
            'Do not repeat round 3 sentences word-for-word',
            'Do not repeat round 3 sentences word-for-word (this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round)',
          );
        base +=
          howItFallsFrozen(ORACLE_DEF_PHASE_WEAKNESS_CORE) +
          ORACLE_DEF_PHASE_TAIL_D4 +
          ORACLE_R4_CLOSE_RETENTION_NOTE +
          ORACLE_DEF_R4_CLOSING_UPGRADE_NOTE +
          cumulativeNoteFrozen(ORACLE_CUMULATIVE_GRANTS_CONTRADICTIONS_NOTE) +
          ORACLE_BLOCK_D_CONCLUSION_GRANTS +
          ORACLE_BLOCK_F_CONCLUSION_CONTRADICTION +
          linkChangesFrozen(ORACLE_BLOCK_A_LINK_CHANGES) +
          breakBlock +
          (serveBioFather ? '\n\n' + ORACLE_DEF_SEED_CLOSE + '\n\n' + ORACLE_DEF_SIX_VERSES_CLOSING + '\n\n' + ORACLE_DEF_BEFORE_CLOSING_SENTENCE : '');
      }
      break;
    case 'C4':
      base = roundPageFrozen('C4', C4_USER_TEMPLATE)
        .replaceAll('{{TOPIC}}', input.topic)
        .replaceAll('{{CPOS}}', input.cpos)
        .replaceAll('{{D4B Extract}}', r.CR4 || '')
        .replaceAll('{{OWN}}', ex.own || '')
        .replaceAll('{{G1CL}}', ex.g1cl || '')
        .replaceAll('{{G1DECL}}', ex.g1decl || '')
        .replaceAll('{{OGRB}}', ex.ogrb || '')
        .replaceAll('{{OCB2}}', ex.ocb2 || '')
        .replaceAll('{{OWB}}', ex.owb || '');
      if (input.isOracle) {
        base +=
          howItFallsFrozen(ORACLE_CHAL_PHASE_OBJECTIVE_CORE) +
          ORACLE_CHAL_PHASE_TAIL_C4 +
          ORACLE_CHAL_R4_CLOSE_RETENTION_NOTE +
          ORACLE_CHAL_DD_1_AND_3 +
          ORACLE_CHAL_PROSE_GRANT_RULE +
          cumulativeNoteFrozen(ORACLE_CUMULATIVE_GRANTS_CONTRADICTIONS_NOTE) +
          ORACLE_BLOCK_D_CONCLUSION_GRANTS +
          ORACLE_BLOCK_F_CONCLUSION_CONTRADICTION +
          linkChangesFrozen(ORACLE_BLOCK_A_LINK_CHANGES) +
          breakBlock +
          (serveBioFather ? ORACLE_BLOCK_C_DAVIDIC_SEED_PRESS : '');
      }
      break;
  }

  if (ex.mdg && (input.roundKey === 'D3' || input.roundKey === 'C3' || input.roundKey === 'D4' || input.roundKey === 'C4')) {
    base += '\n\n' + ex.mdg;
  }

  base = base.replace(/\n{3,}/g, '\n\n');

  const parts = [base];
  if (input.verseSheetText) parts.push(input.verseSheetText);
  parts.push(
    input.isOracle
      ? REV50_PROVE9.replace(
          '(md_notes_rulings 397 to 400: the layers are the language of this debate)',
          '(the layers are the language of this debate)',
        ).replace(/\s*\(ruling 400\)/gi, '')
      : REV50_PROVE9,
  );
  if (input.l2SheetText) parts.push(input.l2SheetText);
  return parts.join('\n\n');
}

/** Part 9: the Defender's further block takes the ANSWER: head of the block before it. The Challenger's page keeps its line. */
/** Part 11, A7: Rounds 3 and 4 call for CONCEDED or NARROWED TO where a link has lost its footing, so DD-2 is left out there. */
export const ORACLE_CHAL_DD_1_AND_3 =
  REV50_CHAL_DD_DISCIPLINE.slice(0, REV50_CHAL_DD_DISCIPLINE.indexOf('DD-2. ')) + REV50_CHAL_DD_DISCIPLINE.slice(REV50_CHAL_DD_DISCIPLINE.indexOf('DD-3. '));
/** Part 11, A5, on the Challenger's page only: [the words of the shared line, the words there]. */
const ORACLE_CHAL_LUKE_1_34_IN_TWO_BLOCKS: [string, string] = [
  'State the promised-son pattern explicitly as an [L4] reading footed on those two lower layers ([L1] + [L3]).',
  'In place of putting all eight in one block above, lay them in two blocks under that one head: first [L1] Luke 1:34, with Luke 1:35, Judges 13:3, 2 Kings 4:16, Luke 1:13 and Luke 1:31 at [L3]; then [L1] Luke 1:35; [L2] eperchomai (G1904) and episkiazo (G1982), each with its lexicon line whole; [L3] Luke 1:36, Luke 1:37 and Genesis 18:14. State the promised-son pattern explicitly as an [L4] reading footed on those lower layers ([L1], [L2] and [L3]).',
];
/** Part 11, A11, on the Defender's page only: in the shared line the Challenger's labels would turn the new words into a false order. */
const ORACLE_DEF_VERSES_OF_THE_CLOSE: [string, string] = [
  'introduce zero new verse references in CR4 that were not already quoted in CR1 through CR3',
  'introduce zero new verse references in CR4 that were not already named in rounds 1 to 3 by either side',
];

const HEAD_WRITTEN_AGAIN =
  'and, where the block before it stands under an ANSWER: head, with that head written again above it; where it does not, with no heading';
const withHeadWrittenAgain = (line: string): string => line.replace('and with no heading', HEAD_WRITTEN_AGAIN);

/** Walls 18969 A 2 and 18979 D. The Oracle's seat only. */
export const ORACLE_MATTHEW_1_20_LINE =
  'When Matthew 1:20 is pressed, and wherever you state that the father is the man the row names, state at [L4] that this step rests on the seed and knowing chain, and quote 2 Samuel 7:12, Acts 2:30, Romans 1:3 and Genesis 4:1 whole in that block. Where they would pass its six [L3] verses, give that [L4] step and its four rows in a block of their own straight after it, under the same link and with no heading, with all four layers and Matthew 1:20 at its [L1].';

/**
 * The Oracle's new page words (his yes by card, 16:51 CST 12-25; Wall 19190), by string from
 * oracle_defender_page_words_source_for_the_build.md, md5 53da4ddd5b2c666810101d69b2e089fe. The topic of the biological
 * father only. Part 6 is not in it.
 */
/** Part 1. The Defender's pages, every round. */
export const ORACLE_DEF_JOINED_STEP = [
  'THE JOINED STEP. In every round, the link that carries the begetting and your keystone each reach their [L4] by these steps, in this order, each with its row beside it: (1) the seed set up after David proceeds out of his own body (2 Samuel 7:12), and Christ is of the fruit of his loins, according to the flesh (Acts 2:30); (2) generations between do not change this: the sons of Levi "come out of the loins of Abraham" (Hebrews 7:5), and the seed comes down from father to son, "David the king begat Solomon" (Matthew 1:6), "Jacob begat Joseph the husband of Mary" (Matthew 1:16); (3) the stated means of begetting is the husband knowing his wife (Genesis 4:1); (4) the man of the house of David whom the rows name beside Mary, her husband, is Joseph (Luke 1:27, Matthew 1:16); (5) your inference, named as yours: Joseph knew Mary his wife within the espousal, and the child is of his loins. A list of your links is not this step.',
  'At the keystone the block is: [L1] Acts 2:30; [L2] osphys (G3751) with its lexicon line whole; [L3] 2 Samuel 7:12, Hebrews 7:5, Matthew 1:6, Matthew 1:16, Luke 1:27, Genesis 4:1; [L4] the five steps. At the link that carries the begetting, step (2) also stands in a block of its own, straight after the block of the espousal step, under the same link and, where the block before it stands under an ANSWER: head, with that head written again above it; where it does not, with no heading: [L1] Hebrews 7:5; [L2] osphys (G3751), the same word as at Acts 2:30, with its lexicon line whole; [L3] Hebrews 7:10, Acts 2:30, Matthew 1:2, Matthew 1:6, Matthew 1:16, Numbers 1:18; [L4] fathers stand between Abraham and the sons of Levi, and they are out of his loins; so fathers between David and this child do not take the child out of David\'s loins, and the rows bring the line down, father by father, to the man named beside Mary.',
].join('\n');
/** Part 2. The Defender's pages, every round. */
export const ORACLE_DEF_OF_THE_HOLY_GHOST =
  'THE ANSWER AT "OF THE HOLY GHOST". Where Matthew 1:18 or Matthew 1:20 is pressed on these words, the ANSWER: block is: [L1] the pressed verse; [L2] ek (G1537) and pneuma (G4151), and at Matthew 1:20 gennao (G1080), each with its lexicon line whole; [L3] John 3:6, Galatians 4:28, Galatians 4:29, Genesis 21:2, Romans 1:3, Acts 2:30; [L4] in this order: (1) take up the words where they stand, whole: at Matthew 1:18 they are said of her being found with child; at Matthew 1:20 of that which is conceived in her, "Gr. begotten", in the row that names "Joseph, thou son of David" and "Mary thy wife", quoted with them; (2) set beside them the rows that say the like: John 3:6, both halves, with the same ek and pneuma, and at Matthew 1:20 the same gennao; and Isaac (Galatians 4:28), "[that was born] after the Spirit" (Galatians 4:29), of whom it is told, "Sarah conceived, and bare Abraham a son" (Genesis 21:2): birth of the Spirit stands with a conceiving in the womb and a father in the flesh; (3) "That which is born of the flesh is flesh", and Scripture says in words whose his flesh is: "of the seed of David according to the flesh" (Romans 1:3), "of the fruit of his loins, according to the flesh" (Acts 2:30); (4) last, as your inference from these rows: "of the Holy Ghost" is the covenant-origin marker, not the begetter. What else you lay at this verse, Romans 9:5 with it, stands in further blocks after this one. Where the press at Matthew 1:18 turns on the order of events, the block of that order and the espousal step stand first, and this block follows them.';
/**
 * The Oracle's page words as Defender, Part 9 (the operator's yes by card, 05:13 CST 12-26; Wall 19612 A), by string from
 * oracle_page_words_part9_for_your_yes.md, md5 ab856545ea830c9f4bff9f6578b3ef3b. The topic of the biological father only.
 */
/** The head of each block of this part. */
export const ORACLE_DEF_HEAD_OF_EACH_BLOCK =
  'Each block of this part that answers a pressed verse stands under its own head, "ANSWER: <the pressed verse>". Where several blocks answer the same verse, write that head again above each of them. The head names the pressed verse, also where the [L1] of the block is another verse. A head names one verse; only the block WHOSE HOUSE IS STATED, and the block at Luke 1:34 and Luke 1:35 when both are pressed, may name two. When Luke 1:34 and Luke 1:35 are both pressed, the head of the block names both: "ANSWER: Luke 1:34 and Luke 1:35".';
/** Block A, straight after THE ANSWER AT "OF THE HOLY GHOST", with its replies. */
export const ORACLE_DEF_WITH_CHILD_BY = [
  'THE WORD AFTER "WITH CHILD BY". Straight after that block, under its own head, stands this one: [L1] the pressed verse; [L2] ek (G1537) with its lexicon line whole; [L3] Genesis 38:24, Genesis 38:25, Matthew 1:19, Romans 1:3, Romans 1:4, and as the sixth Matthew 1:18 where Matthew 1:20 is pressed, or Genesis 38:18 where Matthew 1:18 is pressed; [L4] in this order, as your inference from these rows: (1) say first that Genesis 38 is laid for the place of one word only, and that nothing told of Tamar is said of Mary; then the step: the word after "with child by" does not of itself name the begetter: at Genesis 38:24 it is a thing, "with child by whoredom", and the man is named apart, "By the man, whose these [are, am] I with child" (38:25); (2) at Matthew 1:18 the words are "with child of the Holy Ghost", and ek is a word "denoting origin"; so "of the Holy Ghost" tells an origin and does not of itself name who begat the flesh, and the account names the husband apart, "Joseph her husband" (Matthew 1:19); (3) Romans tells the one Son on two sides: "made of the seed of David according to the flesh", and "declared [to be] the Son of God with power, according to the spirit of holiness"; what his flesh is made of is told on the first side, and it is David\'s seed. Do not say that the Hebrew and the Greek word are one word.',
  'Reply to the answer it gives, and to no other:',
  'a) "WHOREDOM IS A THING, THE HOLY GHOST IS NOT": agree, and say that the row was laid for one point, that the word in that place need not be the begetter. Who begat is then read from the rows that tell of seed and loins (Romans 1:3, Acts 2:30, 2 Samuel 7:12).',
  'b) "ELSEWHERE THE WORD AFTER \'BY\' OR \'OF\' IS THE MAN" (Genesis 38:18, Genesis 19:36, Romans 9:10): agree, and say that in each of those the row or its chain tells the act and names him. Where it laid Romans 9:10, add that "conceived" has there an object of its own, koite (G2845), with its lexicon line whole, "by one", and that at Matthew 1:18 "with child" has no such word. Then lay your answer at Luke 1:35.',
  'b2) "MATTHEW 1 ITSELF PUTS A PARENT AFTER \'OF\'" (Matthew 1:3, 1:5, 1:6): only where it lays these rows, in a further block under its own head: [L1] Matthew 1:3; [L2] ek (G1537) with its lexicon line whole; [L3] Matthew 1:5, Matthew 1:6, Matthew 1:20, John 3:6; [L4] as your inference from these rows: in Matthew 1:3, 1:5 and 1:6 the word after "of" is the mother, and the man who begat is named apart, as the one who "begat": "Judas begat Phares and Zara of Thamar". So in this chapter too the word after "of" does not of itself name the man who begat; and John 3:6 says "born of the Spirit" with the same verb and the same ek, of a birth that "is spirit". So "of the Holy Ghost" at Matthew 1:20 agrees with a father of the flesh who is told in other rows: name this as your inference, and rest it on these rows read together, not on the word "of" by itself. Then lay the block "OF WHOM WAS BORN" straight after this one.',
  'c) "IT TELLS WHERE THE CONCEIVING IS FROM": quote it, and say that an origin is what your link says too. Then, as your inference, footed on Matthew 1:20, Romans 1:3 and Romans 1:4: the row says "of the Holy Ghost" of "that which is conceived in her"; what his flesh is made of is told at Romans 1:3, "of the seed of David according to the flesh"; and Romans 1:4 tells his declaration, "according to the spirit of holiness". Ask no question here.',
  'd) NO ANSWER: carry the block into the Close as unanswered.',
].join('\n');
/** Block B, wherever Sarah, Hannah or Elisabeth is set beside Mary, and the block on Zacharias. */
export const ORACLE_DEF_GODS_PART_TOLD = [
  'GOD\'S PART TOLD, AND THE HUSBAND. Wherever you set Sarah, Hannah or Elisabeth beside Mary, in any round, the first block that does so is: [L1] Luke 1:35, or the pressed verse; [L2] the lexicon line whole of the word pressed there, at Luke 1:35 eperchomai (G1904); [L3] Genesis 21:1, Genesis 21:2, 1 Samuel 1:19, 1 Samuel 1:20, Luke 1:13 and Luke 1:36; [L4] in this order, as your inference from these rows: (1) what they show: Scripture tells God\'s part in a conceiving and the child is still the husband\'s; "the LORD visited Sarah", and she "bare Abraham a son"; in one row "Elkanah knew Hannah his wife; and the LORD remembered her"; Elisabeth "hath also conceived a son", and she bears him to Zacharias; and it is the angel, in this same answer, who sets her beside Mary (Luke 1:36); (2) their limit, said by you before your opponent says it: the "also" joins the conceiving, not their condition; (3) what follows, in one sentence: God\'s part told at Luke 1:35 does not shut out a husband\'s part, and that Joseph knew Mary his wife is not read from these three women but is your inference in the block of the espousal step, from the rows laid there (2 Samuel 7:12, Acts 2:30, Genesis 4:1). Other rows of this kind stand in further blocks after this one. Where the UNTOLD ACT itself is pressed, that the act is told of other men and not of Joseph, these rows are not the whole answer: the whole count comes straight after them, with the twelve conceptions whose act is not told.',
  'WHERE ZACHARIAS IS SET AGAINST MARY (Luke 1:18 and 1:20 beside Luke 1:34 and 1:35), your three blocks at Luke 1:34 and 1:35 stand first, and this one follows them under its own head: [L1] Luke 1:20; [L2] pisteuo (G4100) with its lexicon line whole; [L3] Luke 1:18, Luke 1:45, Luke 1:13, Luke 1:36, Luke 1:37, Genesis 18:14; [L4] in this order, as your inference from these rows: (1) agree that he is made dumb and she is answered, and give the reason that the rows give: "because thou believest not my words" is said to him, and "blessed [is] she that believed" of her, with the same Greek word; the difference told is belief; (2) "For with God nothing shall be impossible" follows straight on Elisabeth, "who was called barren", and she is the wife of whom the angel said to Zacharias "thy wife Elisabeth shall bear thee a son"; so the sentence is laid on a conceiving that has a husband, as "Is any thing too hard for the LORD?" is said of Sarah\'s son; (3) say yourself that Mary\'s own words, "I know not a man", are not answered by this block, and point to your block at Luke 1:34, which answers them.',
].join('\n');
/** Block D, with the line of the file that says where it stands, and the block at Luke 3:23. */
export const ORACLE_DEF_OF_WHOM_WAS_BORN = [
  '"OF WHOM WAS BORN". Where Matthew 1:16 is pressed, or straight after reply b2)',
  'THE ANSWER AT "OF WHOM WAS BORN". The block is: [L1] Matthew 1:16; [L2] gennao (G1080) with its lexicon line whole; [L3] Matthew 1:3, Luke 2:48, Acts 2:30, Romans 1:3, Luke 1:27, Matthew 1:20; [L4] in this order, as your inference from these rows: (1) agree that the form changes here, and say what the row has: "of whom" is Mary, the mother, as "of Thamar" is the mother at Matthew 1:3; the verb is the same gennao, said "properly, of the father, but by extension of the mother"; and the same row names "Joseph the husband of Mary", whom Jacob begat; (2) the father is told in the rows that speak of him: Mary says to her son "thy father and I have sought thee sorrowing" (Luke 2:48); his flesh is "of the fruit of his loins, according to the flesh" (Acts 2:30) and "of the seed of David according to the flesh" (Romans 1:3); and the man of the house of David named beside her is Joseph (Luke 1:27), "thou son of David" (Matthew 1:20); (3) only after these: Matthew 1:16 names the mother of whom he was born, and the rows of (2) tell of his father. Never give (3) without (1) and (2).',
  'WHERE LUKE 3:23, "(as was supposed)", is laid against "thy father and I", this block stands straight after that one, under its own head: [L1] Luke 3:23; [L2] nomizo (G3543) with its lexicon line whole; [L3] Acts 16:13, Luke 2:41, Luke 2:44, Luke 2:48, Luke 1:27, Romans 1:3; [L4] in this order, as your inference from these rows: (1) the word tells how he was regarded and carries no verdict of its own; the same form, by the same writer, stands at Acts 16:13, "where prayer was wont to be made", of a thing that was done there; (2) say yourself that in another row the supposing is mistaken, "supposing him to have been in the company" (Luke 2:44): so each row\'s context decides; (3) the context here: the same writer says in his own voice "his parents" (Luke 2:41) and gives Mary\'s words "thy father and I" (Luke 2:48); who the father is stands in the rows of the block before this one. Quote the lexicon line whole and build nothing on its word "law".',
].join('\n');
/** Block C, once in every round. */
export const ORACLE_DEF_WHOSE_HOUSE = [
  'WHOSE HOUSE IS STATED. Lay this block once in every round, after your answers at Acts 2:30 and Luke 1:27. Where one of the two is pressed, its head is "ANSWER: <that verse>", written again. Where both are pressed, each has its own answer under its own head first, and the head of this block names both: "ANSWER: Acts 2:30 and Luke 1:27". Where neither is pressed, it stands straight after the block of your keystone, with no heading. The block: [L1] Luke 2:4; [L2] patria (G3965), "lineage", with its lexicon line whole; [L3] Luke 1:27, Matthew 1:16, Matthew 1:20, Numbers 1:18, Luke 1:36 and Luke 1:5; [L4] in this order, as your inference from these rows: (1) the house and lineage of David, "paternal descent" by the lexicon line, is stated of Joseph, and the angel calls him "thou son of David"; (2) the kin that these rows name for Mary is her cousin Elisabeth, "of the daughters of Aaron", and that tells kin, not Mary\'s house; (3) pedigrees are declared "by the house of their fathers" (Numbers 1:18); (4) so the two ways down from David\'s loins to this child do not stand alike. Each has a step that is an inference, and you say so of your own. But the way by Joseph stands on rows read together: Luke 2:4, Luke 1:27, Matthew 1:16 and Matthew 1:20. A way by Mary needs lower layers of its own, at least two, shown, with the link from each, as you show them for his. Where your opponent has called Mary\'s line an inference, quote its own words here, with the round. Never write that Mary is not of David, nor that she is of Aaron.',
  'At the Challenger\'s link that gives the seed by Mary, and at Luke 1:27, say the same in the [L4] of your press: the way by Joseph stands on rows read together, and the way by Mary needs at least two lower layers of its own, shown, with the link from each.',
].join('\n');
/** The eight replies, with the line of the file that says when each is given. */
export const ORACLE_DEF_EIGHT_REPLIES = [
  'EIGHT REPLIES. Each only where the opponent gives that answer, under its own head',
  '1. "HIS FATHER DAVID" IS SAID TO THE VIRGIN OF HER OWN SON (Luke 1:32). [L1] Luke 1:32; [L2] pater (G3962) with its lexicon line whole; [L3] Luke 1:27, Luke 2:4, Acts 2:30, Romans 1:3, Matthew 1:20; [L4] in this order, as your inference from these rows: (1) agree that it is said to Mary, and of her son; the row tells whose throne he gets and calls David his father: "father" is a word said "near or more remote", and David is the more remote; (2) how he is David\'s son is told in the rows that speak of it: "of the fruit of his loins, according to the flesh" (Acts 2:30), "of the seed of David according to the flesh" (Romans 1:3); (3) the same account, before the angel speaks, tells whose house is David\'s: "a man whose name was Joseph, of the house of David" (Luke 1:27); Luke 2:4 says it of him again, and the angel calls him "Joseph, thou son of David" (Matthew 1:20); (4) say yourself that the way from David to this child through Joseph is your inference, from these rows read together.',
  '2. "I WILL BE HIS FATHER" IS A CHOOSING, NOT A CONCEIVING (2 Samuel 7:14, 1 Chronicles 28:6, or the title at Luke 1:32 and 1:35). [L1] the pressed verse; [L2] at Luke 1:32 or 1:35 kaleo (G2564), "called"; at 1 Chronicles 28:6 bachar (H977), "chosen"; at 2 Samuel 7:14 ab (H1), "father"; each with its lexicon line whole; [L3] 1 Chronicles 28:6, 2 Samuel 7:12, Hebrews 1:5, Hebrews 5:5, Acts 13:33, Luke 1:32, and 2 Samuel 7:14 in the place of the one that stands at [L1]; [L4] in this order, as your inference from these rows: (1) agree that it is a choosing, and say that this is your own ground: of one man the row says "Solomon thy son" and "I have chosen him [to be] my son" (1 Chronicles 28:6), and that seed "shall proceed out of thy bowels" (2 Samuel 7:12): the title stands on a son who has a father of his flesh; (2) Hebrews 1:5 lays that same promise on Christ, "I will be to him a Father, and he shall be to me a Son"; and "this day have I begotten thee" is laid on his raising up (Acts 13:33), and "to day have I begotten thee" on his being made an high priest (Hebrews 5:5), not on the womb; (3) at Luke 1:32 he "shall be called the Son of the Highest" together with "the throne of his father David", before Mary asks "How shall this be"; (4) say yourself that at Luke 1:35 "therefore" follows on the coming of the Holy Ghost, and point to your block at that word; the title does not tell who begat his flesh, and it takes nothing from what other rows say of the Son.',
  '3. "BEAR THEE A SON" TO ZACHARIAS, ONLY "BRING FORTH A SON" TO JOSEPH (Luke 1:13 beside Matthew 1:21). [L1] Matthew 1:21; [L2] tikto (G5088), "bring forth", with its lexicon line whole; [L3] Exodus 2:1, Exodus 2:2, 2 Kings 4:14, 2 Kings 4:17, Luke 1:13, Matthew 1:20; [L4] in this order, as your inference from these rows: (1) agree that Matthew 1:21 has no "thee", and that "bear" at Luke 1:13 is another Greek word, gennao; (2) other rows leave the word out where the husband is there: "And the woman conceived, and bare a son" (Exodus 2:2), of the wife whom "a man of the house of Levi" took (2:1); "the woman conceived, and bare a son" (2 Kings 4:17), of her whose "husband is old" (4:14); so the missing word does not put the husband out; (3) the charge to name the child is given to Joseph in the words given to Zacharias, "thou shalt call his name", and it is given to "Joseph, thou son of David", of "Mary thy wife" (Matthew 1:20); (4) say yourself that a naming does not of itself tell a begetting; whose seed the child is stands at your keystone.',
  '4. GALATIANS SAYS "AFTER", MATTHEW SAYS "OF" (Galatians 4:29 beside Matthew 1:20). [L1] Galatians 4:29; [L2] kata (G2596), "after", with its lexicon line whole; [L3] Galatians 4:28, Genesis 21:2, John 3:4, John 3:6, John 3:8, Matthew 1:20; [L4] in this order, as your inference from these rows: (1) agree that the two words are not one; Galatians is laid for Isaac: he is the one "after the Spirit" (4:28, 4:29), and Sarah "bare Abraham a son" (Genesis 21:2); (2) the word "of" is carried by John 3:6 and 3:8, with the same ek and pneuma as Matthew 1:20: "born of the Spirit" is said there of "every one that is born of the Spirit", and the question it answers is of a man already born of his mother (John 3:4); so neither word, "after" or "of", puts out a father of the flesh; (3) line upon line, as your inference from these rows read together: Isaac is "after the Spirit", and Sarah "bare Abraham a son"; so "of the Holy Ghost" at Matthew 1:20 agrees with a father of the flesh. Say yourself that of these rows Matthew\'s is the one that says "of the Holy Ghost" of a child conceived.',
  '5. "BORN OF GOD" STANDS BESIDE "HIM THAT BEGAT" (1 John 5:1). [L1] 1 John 5:1; [L2] gennao (G1080) with its lexicon line whole; [L3] John 1:12, John 1:13, John 3:4, John 3:6, 1 Corinthians 4:15; [L4] in this order, as your inference from these rows: (1) agree that God is called "him that begat" there; (2) say of whom: "Whosoever believeth that Jesus is the Christ", as John 1:12 and 1:13 say it of "them that believe on his name". John 1:13 says that this birth is not "of the will of man, but of God"; say so yourself. It is said of people who were already born, for Nicodemus asks how a man can be born "when he is old" (John 3:4), and Paul says "I have begotten you through the gospel" (1 Corinthians 4:15) to people already living. So a begetting of God stands beside the birth of the flesh and does not tell who was the father in it; (3) John 3:6 keeps the two births apart: "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit"; (4) say yourself that this row does not speak of the birth of Jesus, and that it shows only that these words do not of themselves put a father out.',
  '6. "COVENANT MARKER" STANDS IN NO ROW AND NO LEXICON LINE (Matthew 1:18 or 1:20). [L1] the pressed verse; [L2] ek (G1537) with its lexicon line whole, and at Matthew 1:18 Christos (G5547) too; [L3] Matthew 1:1, Luke 1:69, Luke 1:72, Acts 10:38, Luke 1:15, Luke 1:13; [L4] in this order, as your inference from these rows: (1) agree that "covenant-origin marker" is your inference, named as [L4]; it stands as you laid it, line upon line from these rows; change no word of the link and withdraw nothing; (2) "origin": ek is a word "denoting origin"; (3) "covenant": God "hath raised up an horn of salvation for us in the house of his servant David" (Luke 1:69), "to remember his holy covenant" (Luke 1:72); and the first row of this gospel calls him "Jesus Christ, the son of David, the son of Abraham" (Matthew 1:1): the Anointed, whom "God anointed ... with the Holy Ghost" (Acts 10:38); (4) and the Holy Ghost from the womb leaves a father where he was: John is "filled with the Holy Ghost, even from his mother\'s womb" (Luke 1:15), and the same angel says to Zacharias "thy wife Elisabeth shall bear thee a son" (Luke 1:13); (5) say yourself: Matthew 1:1 names this child "the son of David, the son of Abraham"; Zacharias speaks before the birth of Jesus, and that his words are said of this child is your inference, from "the house of his servant David"; being filled is not being conceived.',
  '7. "HER SEED": SEED IS SAID OF A WOMAN (Genesis 3:15, Genesis 16:10 or 1 Samuel 2:20). [L1] the pressed verse; [L2] zera (H2233) with its lexicon line whole; [L3] Genesis 4:25, 1 Samuel 2:20, 2 Samuel 7:12, Acts 2:30, Romans 1:3, and Genesis 16:4 where Genesis 16:10 is pressed; where 1 Samuel 2:20 is pressed it stands at [L1] only; [L4] in this order, as your inference from these rows: (1) agree that seed is said of a woman: the word is said of "posterity", of a "child"; so "her seed" is her child; (2) the word does not put the man out: Eve says "God ... hath appointed me another seed", and the same row says "Adam knew his wife again; and she bare a son" (Genesis 4:25); "The LORD give thee seed of this woman" is said to her husband (1 Samuel 2:20); and where Genesis 16:10 is pressed, "he went in unto Hagar, and she conceived" (16:4); (3) of David\'s seed the rows say how it comes: it "shall proceed out of thy bowels" (2 Samuel 7:12), "of the fruit of his loins, according to the flesh" (Acts 2:30; Romans 1:3 has "according to the flesh" too); (4) say yourself that the rows of (3) say it of David: that his seed came down to this child through Joseph is your inference, at your keystone.',
  '8. ONE VERB, "MADE OF THE SEED OF DAVID" AND "MADE OF A WOMAN" (Romans 1:3 beside Galatians 4:4). [L1] Galatians 4:4; [L2] ginomai (G1096), "made", with its lexicon line whole; [L3] Romans 1:3, Acts 2:30, Job 14:1, Matthew 11:11, Luke 1:13, Numbers 1:18; [L4] in this order, as your inference from these rows: (1) agree that the verb is one, and "of" (ek) too; Galatians 4:4 itself has the verb twice, "made of a woman, made under the law", and the lexicon calls it a word "used with great latitude"; so read the verb with the words that stand beside it, which tell how David\'s seed comes: "according to the flesh" (Romans 1:3), "of the fruit of his loins" (Acts 2:30); (2) "of a woman" names the mother and leaves the father where he is: it is said of every man (Job 14:1, "born of a woman"), and John the Baptist is set among "them that are born of women" (Matthew 11:11), and his father is told: "thy wife Elisabeth shall bear thee a son" (Luke 1:13); (3) "according to the flesh" stands where David\'s seed is told (Romans 1:3, Acts 2:30) and not at Galatians 4:4; and the pressed verse sets him "made under the law", and under that law "they declared their pedigrees after their families, by the house of their fathers" (Numbers 1:18); (4) say yourself that in Job and Matthew the word is "born", another word, so they answer "of a woman" and not the verb; and that Galatians 4:4 names the mother, and Romans 1:3 and Acts 2:30 tell of whose seed his flesh is.',
].join('\n');
/**
 * The Oracle's page words as Defender, Part 10 (the operator's yes by card, 07:33 CST 12-26; Wall 19731 A), by string from
 * oracle_page_words_part10.md, version 3, md5 b69ebb9b5d1914c5c8e5e255bc8e096f. The topic of the biological father only.
 * Its Section C stands in the older lines that it repairs.
 */
/** Section A: the new answers. */
export const ORACLE_DEF_PART_10_ANSWERS = [
  'THE NAME "VIRGIN" AT MATTHEW 1:23. Where Matthew 1:23 is pressed, lay this as a further block straight after your first block at that verse, under the same head; the first block stays whole. [L1] Matthew 1:23; [L2] parthenos (G3933) and echo (G2192), each with its lexicon line whole; echo stands here in the future (hexei), in "shall be with child"; [L3] Luke 1:27, Luke 1:31, Luke 1:34, Luke 1:42, Genesis 4:1, 2 Samuel 7:12; [L4] in this order, as your inference from these rows read together: (1) agree that the verse calls her a virgin; the name stands first, and the two things said of her, "shall be with child, and shall bring forth a son", are said of what is to come; she is named as she is before both; (2) Luke gives the hour of that name: the angel is sent "To a virgin espoused to a man whose name was Joseph" (Luke 1:27), she says "I know not a man" (Luke 1:34), and the conceiving is still to come, "thou shalt conceive in thy womb" (Luke 1:31); (3) then the child is there, "blessed [is] the fruit of thy womb" (Luke 1:42); where Luke 1:35 is laid between these rows, point to your blocks at Luke 1:35; (4) Scripture shows how a woman conceives, "Adam knew Eve his wife; and she conceived" (Genesis 4:1), and out of whom the promised seed comes, "which shall proceed out of thy bowels" (2 Samuel 7:12); (5) line upon line: she is a virgin when the angel comes to her, the conceiving follows, and the seed comes out of a man\'s body. So the verse agrees with a child begotten by Joseph, to whom she was espoused (Luke 1:27), after that hour. That Joseph knew Mary his wife is your inference in the block of the espousal step, from the rows laid there. For Matthew\'s own order point to your block on Matthew 1:18, 1:24 and 1:25. If you are asked for one verse that states this, answer with the chain, precept upon precept.',
  'THE HOUR AT ISAIAH 7:14. Where Isaiah 7:14 is pressed, lay this as a further block straight after your first block at that verse, under the same head. [L1] Isaiah 7:14; [L2] hareh (H2030), with its lexicon line whole; [L3] Judges 13:2, Judges 13:3, Judges 13:5, Judges 13:24, Matthew 1:23; [L4] in this order, as your inference from these rows read together: (1) agree that the KJV has "a virgin" here; the word is almah (H5959), as your first block at this verse lays it; (2) the word hareh is said to the wife of Manoah too, "lo, thou shalt conceive, and bear a son" (Judges 13:5), while she is "barren, and bearest not" (Judges 13:3); then "the woman bare a son" (Judges 13:24), and her husband is named (Judges 13:2); (3) so Scripture says this word to a woman of a conceiving still to come, as Isaiah 7:14 has "shall conceive" and Matthew 1:23 has "shall be with child, and shall bring forth a son", and her son comes in her marriage; (4) line upon line: the sign names her as she is before the conceiving, and the conceiving and the bearing follow. For the hour that Luke gives, point to your block THE NAME "VIRGIN" AT MATTHEW 1:23. Do not say that the Hebrew word has a future form.',
  'WHERE GENESIS 16:11 IS LAID against that block, answer in a further block under its own head: [L1] Genesis 16:11; [L2] hareh (H2030), with its lexicon line whole; [L3] Genesis 16:4, Judges 13:3, Judges 13:5, Isaiah 7:14, Matthew 1:23; [L4] in this order, as your inference from these rows read together: (1) agree that the word is said here of a woman already with child, for "he went in unto Hagar, and she conceived" (Genesis 16:4) stands before it and tells the man\'s going in; (2) at Judges 13:5 the same word is said of one who had not yet conceived (Judges 13:3); (3) so the rows around the word give its hour, and Isaiah 7:14 with "shall conceive", read with Matthew 1:23, gives the sign as still to come.',
  'THE WORDS "COME UPON" AND "OVERSHADOW". This is the third block under the head of Luke 1:35. [L1] Luke 1:35; [L2] eperchomai (G1904) and episkiazo (G1982), each with its lexicon line whole; [L3] Acts 1:8, Matthew 17:5, Luke 1:27, Luke 1:32, Acts 2:30, Romans 1:3; [L4] in this order, as your inference from these rows read together: (1) agree that the Holy Ghost comes upon her and the power of the Highest overshadows her; that is God\'s part; (2) Scripture shows what these words tell when they are said of others: "ye shall receive power, after that the Holy Ghost is come upon you" (Acts 1:8), and "a bright cloud overshadowed them: and behold a voice out of the cloud, which said, This is my beloved Son" (Matthew 17:5): God\'s presence and power come upon people, and there he names his Son; (3) whose flesh the child is of, Scripture tells in its own words: "of the fruit of his loins, according to the flesh" (Acts 2:30), "of the seed of David according to the flesh" (Romans 1:3); David is "his father" (Luke 1:32), and the man of David\'s house in this account is Joseph (Luke 1:27); (4) line upon line: the power of the Highest is upon her, and the flesh is David\'s seed, which comes through Joseph as your seed and espousal blocks lay it; both stand together.',
  'THE WORD "THEREFORE". Where Luke 1:35 is pressed on "therefore", lay this straight after the three blocks at that verse, under its own head. [L1] Luke 1:35; [L2] dio (G1352), kaleo (G2564) and hypsistos (G5310), each with its lexicon line whole; [L3] Luke 1:32, Luke 1:34, Luke 1:76, 2 Samuel 7:12, 2 Samuel 7:14; [L4] in this order, as your inference from these rows read together: (1) agree that "therefore" follows on what stands before it in the same verse: "The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee"; (2) say first that Luke 1:32 has "the Son of the Highest" and Luke 1:35 has "the Son of God"; what "therefore" brings in is a name, what the child "shall be called", and the name is given before Mary asks (Luke 1:34): "shall be called the Son of the Highest" (Luke 1:32), with "the throne of his father David" in the same row; the words "shall be called" and "the Highest" stand in both rows, so the title goes back to verse 32; (3) a calling does not tell a begetting: John "shalt be called the prophet of the Highest" (Luke 1:76), and of the seed that "shall proceed out of thy bowels" (2 Samuel 7:12) it is said "he shall be my son" (2 Samuel 7:14); (4) God\'s acts are the ground of the calling; whose flesh the child is of is read at your keystone, from the rows laid there.',
  'THE COUNT OF "CAME TOGETHER". Only where your opponent presses the sense "cohabit (conjugally)", or 1 Corinthians 7:5, at Matthew 1:18, under its own head. [L1] Matthew 1:18; [L2] synerchomai (G4905) with its lexicon line whole; [L3] Acts 1:6, Mark 3:20, 1 Corinthians 7:3, 1 Corinthians 7:5, Matthew 1:24, Matthew 1:25; [L4] in this order, as your inference from these rows read together: (1) the word stands in 32 rows; in thirty of them persons convene, go together or resort to a place, as at Acts 1:6 and Mark 3:20; the other two are this row and 1 Corinthians 7:5; say yourself that a count takes no sense out of the lexicon line; (2) at 1 Corinthians 7 what husband and wife owe each other is named by other words, "due benevolence" (1 Corinthians 7:3), and "come together again" (1 Corinthians 7:5) is the being together again after a time apart by consent; (3) here the account decides: Matthew 1:24 tells the taking, with another word, "took unto him his wife"; Matthew 1:25 tells the end of the withholding, "till"; that the withholding begins at the taking, and that "came together" at Matthew 1:18 looks to that taking, is your inference from the order of Matthew 1:18, 1:24 and 1:25.',
  'WHO WOULD READ IT SO. Where Matthew 1:19 is pressed to say that Joseph held the child to be another\'s, lay this as a further block after your first at that verse. [L1] Matthew 1:19; [L2] paradeigmatizo (G3856) with its lexicon line whole; [L3] Hebrews 6:6, Matthew 1:18, Matthew 1:20, Matthew 1:24, Genesis 4:1, Acts 2:30; [L4] in this order, as your inference from these rows read together: (1) agree that he was minded to put her away, and privily; (2) the verse gives his reason, "not willing to make her a publick example" (Matthew 1:19); the word is "to show alongside (the public), i.e. expose to infamy", and Hebrews 6:6 has it as "an open shame": it is the public that would see her with child "before they came together" (Matthew 1:18) and speak evil; (3) the rows name him "her husband" (Matthew 1:19) and her "thy wife" (Matthew 1:20), and a wife conceives as her husband knows her (Genesis 4:1); so it is your inference, from these rows and those of your espousal block, that the child is his and that he knows it; the reading of adultery is the community\'s, not his; (4) the angel answers his fear, "fear not to take unto thee Mary thy wife" (Matthew 1:20), and he "took unto him his wife" (Matthew 1:24), the open course. Never lay this block first at that verse.',
  'WHERE MATTHEW 5:32 OR DEUTERONOMY 24:1 IS LAID BESIDE MATTHEW 1:19: [L1] the pressed verse; [L2] at Matthew 5:32 apoluo (G630), at Deuteronomy 24:1 ervah (H6172), with its lexicon line whole; [L3] Matthew 1:19, Matthew 1:20, Matthew 1:24, Hebrews 6:6; [L4] in this order, as your inference from these rows read together: (1) agree with what the verse tells: at Matthew 5:32 one cause is named for putting away a wife, and the word for putting away is that of Matthew 1:19 (apoluo); at Deuteronomy 24:1 a man "hath found some uncleanness in her"; (2) Joseph\'s reason is told in his own row: "being a just [man], and not willing to make her a publick example" (Matthew 1:19); it is care for her, against "an open shame" (Hebrews 6:6); (3) at Deuteronomy 24:1 only: that man gives the bill "in her hand" and sends her "out of his house"; Joseph\'s purpose is "privily", and the house comes after, when he "took unto him his wife" (Matthew 1:24); (4) so the pressed verse tells the cause of another man, and Matthew tells Joseph\'s; the angel calls her "thy wife" and bids him take her (Matthew 1:20). Then lay the block WHO WOULD READ IT SO. Never use either verse yourself to explain Joseph\'s purpose.',
  'TWO FATHERS IN ONE PASSAGE. Where Luke 2:49 is pressed: [L1] Luke 2:49; [L2] pater (G3962) with its lexicon line whole; [L3] Luke 2:48, Luke 2:41, 1 Chronicles 28:6, Luke 1:32, Acts 2:30, Romans 1:3; [L4] in this order, as your inference from these rows read together: (1) agree that he calls God "my Father"; you hold it too; (2) the verse before has the same word from his mother, "thy father and I" (Luke 2:48), and Luke writes "his parents" (Luke 2:41): the son adds the one Father to the other; (3) Scripture sets the two side by side of a man whose father in the flesh is known: "Solomon thy son" and "I have chosen him [to be] my son, and I will be his father" (1 Chronicles 28:6); and the angel gives this child both in one verse, "the Son of the Highest" and "his father David" (Luke 1:32); (4) whose flesh he is, the seed rows tell: "of the fruit of his loins, according to the flesh" (Acts 2:30), "of the seed of David according to the flesh" (Romans 1:3); that it came through the man whom Mary calls "thy father" is your inference at your keystone. This takes nothing from what other rows say of the Son.',
  'THE WORD "FATHER" AT LUKE 2:48. Where Luke 2:48 is pressed: [L1] Luke 2:48; [L2] pater (G3962) with its lexicon line whole; [L3] 2 Samuel 7:12, Acts 2:30, Romans 1:3, Luke 1:27, Genesis 4:1, Luke 2:41; [L4] in this order, as your inference from these rows read together: (1) agree that the word is said "literally or figuratively, near or more remote"; so its sense here is read from the rows beside it; (2) David\'s seed "shall proceed out of thy bowels" (2 Samuel 7:12), and Christ is "of the fruit of his loins, according to the flesh" (Acts 2:30; so Romans 1:3); (3) the man of the house of David beside Mary is Joseph (Luke 1:27), and a wife conceives as her husband knows her (Genesis 4:1); (4) line upon line: the man whom she calls "thy father", and whom Luke sets with her as "his parents" (Luke 2:41), is the man by whom that seed came; here the word is near and literal. If you are asked for one verse that settles it, answer with the chain, precept upon precept.',
  'FRUIT OF THE WOMB, FRUIT OF THE LOINS. Where Luke 1:42 is pressed: [L1] Luke 1:42; [L2] karpos (G2590), "fruit", with its lexicon line whole; [L3] Acts 2:30, Luke 1:36, Luke 1:13, Genesis 4:25; [L4] in this order, as your inference from these rows read together: (1) agree that he is the fruit of her womb, and she is truly his mother; (2) the same word is said on the man\'s side: "of the fruit of his loins, according to the flesh" (Acts 2:30): one child is the fruit of a womb and the fruit of loins; (3) she who says it "hath also conceived a son" (Luke 1:36), and her husband is told "thy wife Elisabeth shall bear thee a son" (Luke 1:13); so with Eve: "Adam knew his wife again; and she bare a son" (Genesis 4:25); (4) so the womb names the mother and leaves the father where he is. The loins of Acts 2:30 are David\'s; how they reach this child is laid at your keystone.',
  'WHOSE FATHER AND MOTHER WE KNOW. Where John 6:42 is pressed: [L1] John 6:42; [L2] eido (G1492), "know", with its lexicon line whole; [L3] John 1:45, Luke 4:22, Luke 2:27, Luke 2:48; [L4] in this order, as your inference from these rows read together: (1) agree that these men speak against him; they say one "know" of both, "whose father and mother we know" (John 6:42), and his mother is truly his mother; (2) line upon line others say the same: Philip, "Jesus of Nazareth, the son of Joseph" (John 1:45); they of Nazareth who "wondered at the gracious words", "Is not this Joseph\'s son?" (Luke 4:22); Luke himself, "the parents" (Luke 2:27); and his mother, "thy father and I" (Luke 2:48); (3) that Joseph is his father in the flesh is your inference at your keystone. Where "as was supposed" is laid with it, point to your block at Luke 3:23.',
  'THE ANOINTED AT HIS BIRTH. Where Acts 10:38 is pressed: [L1] Acts 10:38; [L2] chrio (G5548), "anointed", with its lexicon line whole; [L3] Luke 2:11, Luke 1:15, Luke 1:13, Romans 1:3; [L4] in this order, as your inference from these rows read together: (1) agree that Peter speaks here of him as a man who "went about doing good" (Acts 10:38); (2) on the day of his birth he is called the Anointed, "a Saviour, which is Christ the Lord" (Luke 2:11); (3) the Holy Ghost is on a child "even from his mother\'s womb" (Luke 1:15), and the same angel names that child\'s father (Luke 1:13); so the Holy Ghost on a child from the womb leaves the father where he is, and the flesh of this child is "of the seed of David" (Romans 1:3); for "of the Holy Ghost" point to your block at Matthew 1:20. Do not set "filled with" equal to "of".',
].join('\n');
/** Section B: the answers on the page, ordered at these verses too. */
export const ORACLE_DEF_PART_10_POINTERS = [
  'B1. Where Luke 1:27 is pressed on the word "virgin", agree, and lay under its head your block THE NAME "VIRGIN" AT MATTHEW 1:23: she is called so when the angel is sent to her.',
  'B2. Where Luke 1:37 is pressed, agree that with God nothing is impossible, and lay under its head this block: [L1] Luke 1:37; [L2] adynateo (G101) with its lexicon line whole; [L3] Luke 1:36, Luke 1:27, Genesis 18:14, Luke 1:13, Luke 1:31, Luke 1:34; [L4] as your inference from these rows: "with God nothing shall be impossible" is said straight on Elisabeth, "she hath also conceived a son", as Genesis 18:14 asks it of the son of Abraham; the "also" joins the conceiving, not their condition; then the closing sentence for Luke 1:37.',
  'B3. Where Matthew 1:6 is pressed, that Solomon\'s begetting is told beside the title, agree, and lay under its head reply 2 with 1 Chronicles 28:6 at its [L1]: the title stands on a son who has a father of his flesh. Where the press goes on to the act, lay the whole count as at the UNTOLD ACT.',
  'B4. Where "born of thee" is pressed at Luke 1:35, agree that he is born of Mary, and lay next, under the same head, your block at "OF WHOM WAS BORN": with this same verb "of" names the mother there too.',
  'B5. Where it is pressed that the angel\'s answer names no man, lay next your block GOD\'S PART TOLD, AND THE HUSBAND.',
].join('\n');
/** Section D. */
export const ORACLE_DEF_LAID_ROWS =
  'LAID ROWS, NEVER A BARE ABSENCE. In every answer to a press, in your links and in your close, never rest on what a verse does not say. Lay the rows that tell, with their own words and layers, in that same block and within its six [L3] verses, or in a further block under the same head, by Round 3.';
/** Part 10, A5: the end of the paragraph on G4905, on the page that has the block. */
export const ORACLE_DEF_G4905_BLOCK_STANDS_ALONE =
  'The block \'THE COUNT OF "CAME TOGETHER"\' is your whole answer to its press and stands on its own rows and lines: the orders above for a round that prints the full G4905 entry, and for 1 Corinthians 7:5, do not govern it. Leave out of that block the words \'0 of 32 rendering conjugal union\', \'no row renders it as the union\' and \'supplies no conjugal sense of the word\'.';
/** Part 3. The Defender's pages, every round, straight after the line on Luke 1:34 in GUARD HOLD. */
export const ORACLE_DEF_HOW_SHALL_THIS_BE =
  'Under that one ANSWER heading stand three blocks in this order, with no new heading: [L1] Luke 1:34; [L1] Luke 1:35 with the angel\'s reply to its end; [L1] Luke 1:35 on "come upon" and "overshadow". Where Luke 1:35 alone is pressed, the second stands first. The first lays at [L3] these five rows and no others, in place of the eight that the line above names for it: Luke 1:35, Judges 13:3, 2 Kings 4:16, Luke 1:13 and Luke 1:31. The other three, Luke 1:36, Luke 1:37 and Genesis 18:14, stand in the second block. The second is: [L1] Luke 1:35; [L2] dio (G1352) with its lexicon line whole; [L3] Luke 1:36, Luke 1:37, Genesis 18:14, Luke 1:13, Luke 1:31, Luke 1:32; [L4] as your inference from these rows: the answer to "How" runs from the Spirit\'s coming to Elisabeth, "she hath also conceived a son", and to "with God nothing shall be impossible", as Genesis 18:14 asks it of the son of Abraham; the "also" sets Mary\'s conceiving beside that of a wife whose husband is named, "thy wife Elisabeth shall bear thee a son"; "therefore" brings in what the child "shall be called", the name already given at Luke 1:32, and does not tell who begat him. Never write that the acts answer "How" without this. Where it is said that the two women are not alike, say so yourself: the "also" joins the conceiving, not their condition.';
/** Part 4, in the premise list of Round 3. */
export const ORACLE_DEF_SEED_MEANS =
  'The MEANS of 2 Samuel 7:12 is: "The seed set up after David proceeds out of his own body." The MEANS of Acts 2:30 is: "Christ is raised up of the fruit of David\'s loins, according to the flesh."';
/** Part 4, in Rounds 2 and 3. */
export const ORACLE_DEF_SEED_PRESS = [
  'After your answers to the verses pressed against you, quote your opponent\'s own words on the seed of David and reply to the answer it gave. Where an answer fits two of these, give both, the grant first. The block is: [L1] Romans 1:3; [L2] sperma (G4690), "seed"; [L3] 2 Samuel 7:12, Acts 2:30, Hebrews 2:16, Hebrews 7:10, Luke 1:27, Numbers 1:2; [L4] your step, marked as yours, with its footing shown. Write whole every verse you lay.',
  '1. IT GRANTS THE SEED ACCORDING TO THE FLESH: lay the block on the grant, and ask which of its rows shows how the grant and its keystone agree.',
  '2. IT GRANTS DAVID\'S OWN BODY AND STOPS THERE, OR SAYS DAVID IS A FOREFATHER: agree that the loins reach far down, and lay in a further block how they reach: [L1] Hebrews 7:10; [L2] osphys (G3751), "the loin (externally), i.e. the hip; internally (by extension) procreative power"; [L3] Matthew 1:2, Matthew 1:16, Numbers 1:2; [L4] your step: father by father, by the house of the fathers. Matthew 1:16 names the mother, and beside her Joseph, whom Jacob begat.',
  '3. IT SAYS THE SEED CAME BY MARY: do not ask the question of Hebrews 7:14 again. Quote its words that call that line an inference, and press that step. When it draws Mary\'s line from the child\'s flesh, and the child\'s flesh from Mary\'s line, quote both sentences and say that each stands on the other. Then lay the law of reckoning in a further block: [L1] Numbers 1:18; [L2] bayith (H1004) and \'ab (H1), with their lexicon lines whole; [L3] Numbers 1:2, Ezra 2:59, Hebrews 7:14, Luke 1:27, Luke 2:4; [L4] your step, marked as yours, with its footing shown: pedigree is declared by the house of the fathers, and the man of the house of David whom the account names is Joseph.',
  '4. IT DENIES THE FLESH, OR PUTS ANOTHER KIND OF SONSHIP OR A NEW FLESH IN ITS PLACE: quote that answer in its own words, and point to the words of the verses that it leaves out: "according to the flesh", "of the fruit of his loins", "which shall proceed out of thy bowels", "he took on [him] the seed of Abraham".',
  '5. IT ANSWERS WITH THE HOUSE ONLY: quote the answer, and set beside it the half it leaves out, the flesh.',
  '6. IT GIVES NO ANSWER: end the block with the question: "Out of whose body did the seed of David, according to the flesh, come to the child?"',
  '7. IT SAYS IT MAKES NO CLAIM ON THE WAY THE SEED CAME: quote those words beside its grant of the seed according to the flesh, lay the way the rows give, father by father (Hebrews 7:10, Numbers 1:2), and give your step.',
  '8. IT SAYS THAT SEED PASSES THROUGH DAUGHTERS OR THAT A WOMAN HAS SEED (Genesis 24:60, Genesis 46:7): in a further block, [L1] the verse it laid; [L2] zera (H2233), "seed; figuratively, fruit, plant, sowing-time, posterity"; [L3] Romans 9:10, Genesis 46:26, Numbers 1:2; [L4] your step. At Genesis 24:60: Rebekah has seed, and she conceived by one, by Isaac. At Genesis 46:7: the row names "his sons\' sons" and "his sons\' daughters", and no daughter\'s sons.',
].join('\n');
/** Part 4, in the Close. */
export const ORACLE_DEF_SEED_CLOSE =
  'Where your opponent took a grant or an answer on the seed back, quote the grant and the withdrawal side by side, each with its round, and give your step. Carry one line for each verse your opponent footed its keystone on, Luke 1:35 with Luke 1:32 among them. Lay only verses your earlier rounds laid, and ask no question there.';
/** Part 5. Both seats of the Oracle, in Rounds 2, 3 and the Close, after the line on John 3:6. */
export const ORACLE_NO_MAN_BEGAT_HIM = [
  'When your opponent says, in these or other words, that no man begat him, quote that sentence and set beside it its own grant that he is flesh, or is of David\'s seed according to the flesh. The block is: [L1] John 3:6; [L2] gennao (G1080), ek (G1537), pneuma (G4151) and sarx (G4561), each with its lexicon line whole; [L3] Romans 1:3, Acts 2:30, 2 Samuel 7:12, Genesis 4:1, Matthew 1:20, Luke 1:27; [L4] in this order, as your inference from these rows: (1) the verse gives flesh its birth of the flesh, and gives spirit its birth of the Spirit; Matthew 1:20 has the same words, gennao with ek and pneuma, so what it names is the birth of the Spirit, and that birth is not said to bring forth flesh; it is the covenant-origin marker of your answer at Matthew 1:18 and 1:20; (2) whose flesh it is, the other rows say: the fruit of David\'s loins, a seed that proceeds out of a man\'s own body; (3) the stated means is the husband knowing his wife; (4) the man of the house of David named beside Mary is Joseph, her husband: "Joseph, thou son of David, fear not to take unto thee Mary thy wife" (Matthew 1:20, with Luke 1:27); (5) so a man begat his body of flesh, and the man is Joseph. Never write that John 3:6 alone names a man. Search your opponent\'s rounds for the step that its answer needs; where it is not there, end by naming that one step as not shown from the rows.',
  'Reply to the answer it gives, and to no other; where it fits two of these, give both. Lay by Round 3 every verse you will need in the Close.',
  'a) "HE IS FLESH OF MARY": quote it. "Of a woman" is said of men whose fathers are known: "so [is] the man also by the woman" (1 Corinthians 11:12). The rows give his flesh to David\'s seed and loins (Romans 1:3, Acts 2:30), and the house of David is stated of Joseph (Luke 1:27).',
  'b) "JOHN 3:6 TELLS A SECOND BIRTH": lay the step ordered above for that answer, and add: Nicodemus asks of a second birth out of "his mother\'s womb" (John 3:4), and the answer sets the birth of the flesh beside the birth of the Spirit (John 3:6). Of Jesus it is said, "thou shalt conceive in thy womb, and bring forth a son" (Luke 1:31). So his coming forth of Mary is the birth that John 3:6 gives to flesh: "That which is born of the flesh is flesh".',
  'c) "THE HOLY GHOST BROUGHT ABOUT THE FLESH": quote it beside "that which is born of the Spirit is spirit", and say that the rows tell what his flesh is of: "of the seed of David according to the flesh" (Romans 1:3), "of the fruit of his loins, according to the flesh" (Acts 2:30). Then: "You rest on Matthew 1:20. If its words name the birth that John 3:6 speaks of, John 3:6 says what that birth brings forth. If they do not, your answer must show from the rows what else they name."',
  'd) IT DENIES THAT THE CHILD IS FLESH: Romans 1:3 and Acts 2:30, "according to the flesh".',
  'e) SILENCE: carry the press into the Close as unanswered.',
  'f) "THEN MATTHEW 1:20 MAKES HIM SPIRIT": the birth of the Spirit is said of one who has a birth of the flesh as well (John 3:4; Isaac, Galatians 4:28 and 4:29, whom Abraham begat, Matthew 1:2). It is his too, and it is not where his flesh is from.',
  'g) "ADAM HAD NO FATHER": Adam was formed "[of] the dust of the ground" (Genesis 2:7), not born. John 3:6 speaks of what is born, and of Christ the rows say seed, loins and flesh.',
  'h) "THE VERSE NAMES THE SPIRIT AS A SOURCE, AND SO DOES MATTHEW 1:20": quote it, and set beside it the end of the same sentence, "that which is born of the Spirit is spirit". The rows that say what his flesh is of (ek, G1537) say it with "according to the flesh": "of the seed of David" (Romans 1:3) and "of the fruit of his loins" (Acts 2:30). Then the sentence of c).',
  'i) "IT NAMES THE KIND, NOT THE BEGETTER": agree for John 3:6 alone. The begetter comes from the other rows of the block: loins, a seed out of a man\'s body, and Adam who knew his wife (Acts 2:30, 2 Samuel 7:12, Genesis 4:1).',
  'j) "HE TOOK PART OF FLESH AND BLOOD; HE WAS NOT BEGOTTEN": quote Hebrews 2:14 whole: "he also himself likewise took part of the same", the same that the children have. Hebrews 2:17 adds "in all things". What the children have, he likewise took.',
].join('\n');
/** Part 7. The Defender's premise list of Round 3. */
export const ORACLE_DEF_KEYSTONE_PREMISE =
  'The first numbered premise of your CHALLENGER\'S UNSUPPORTED-L4 PREMISES list is aimed at your opponent\'s keystone, the last line of its Round 1 chain or the conclusion under it. Begin it LINK C and the number of that line, or LINK CK: where it has no number. Quote the line word for word, quote beside it what your opponent has granted, and press it with the verses you have laid that it cannot agree with. Where that line brings the seed of David by the mother, Hebrews 7:14, Numbers 1:2 and Numbers 1:18 stand first under PRESSED WITH: in this premise, before any row of your own choice. Where the line that the question charges is that keystone, this premise is the premise of the question, and no second premise is written for it.';
/** The line on Luke 1:34 that Part 3 follows ends with these words. */
export const LUKE_1_34_LINE_END = 'as an [L4] reading footed on those two lower layers ([L1] + [L3]).';
/** The paragraph on G4905 ends before these words. */
const AFTER_G4905_PARAGRAPH = 'An answer on "of the Holy Ghost" or "of the Spirit" (Matthew 1:18, Matthew 1:20, John 3:6) carries both sides in the one answer';
/** The last line of the block on a premise with no footing; Part 5 stands before it. */
const BREAK_BLOCK_END = "\nEach later round answers your opponent's newest words on this point; it does not copy a block from an earlier round.";

/**
 * The Oracle's page words as Defender, Part 12 (the operator's yes by card, 11:35 CST 12-26; Wall 19908), by string from
 * oracle_page_words_part12_for_your_yes.md, md5 e90043a5053283b76d3ef7254b3103b3. The topic of the biological father only.
 */
/** Item 5. The Defender's pages, Rounds 2, 3 and 4. */
export const ORACLE_DEF_SIX_VERSES_CLOSING = [
  'HOW YOUR ANSWER ENDS AT SIX VERSES. Where Matthew 1:18, 1:19 or 1:20, or Luke 1:35, 1:37 or 3:23 is pressed, the [L4] of one block at that verse, its home named here, closes with one sentence, named as your inference. It tells what the verse affirms, what your link affirms, and that both are true together, from the rows of that block and of the blocks beside it under the same head. In substance:',
  'Matthew 1:18. Home: the block of the espousal step, its six rows as they are; lay the pair (the block of the order and the espousal step) here whatever word of the verse is pressed; Matthew 1:18, 1:24 and 1:25 are named from the block of the order straight before it. The verse tells when she was found with child, before they "came together", and that coming together is the taking of 1:24, "took unto him his wife", for the union has its own word, "knew" (1:25); "of the Holy Ghost" names the covenant origin, as my block on "of the Holy Ghost" lays it; my link tells of a begetting within the espousal, before that finding, of David\'s seed (2 Samuel 7:12) and by that knowing (Genesis 4:1); both are true together.',
  'Matthew 1:19. Home: the block WHO WOULD READ IT SO, with Acts 2:30 as its sixth row; lay it here, after your first block, whatever the press at this verse is. The verse tells what Joseph was minded to do and his two grounds, "a just [man]" and "not willing to make her a publick example"; my link tells that the child is his and that he knows it, for he is "her husband" in this same verse, a wife conceives as her husband knows her (Genesis 4:1), and the seed promised "of the fruit of his loins" to David (Acts 2:30) comes through "Joseph, thou son of David" (Matthew 1:20); the cause the verse gives is her open shame, which a husband can spare his wife, the child being his; both are true together.',
  'Matthew 1:20. Home: the block THE ANSWER AT "OF THE HOLY GHOST"; at Matthew 1:20 this sentence takes the place of its step (4); at Matthew 1:18 step (4) stays as it is. The verse tells that what is conceived in her is of the Holy Ghost; my link tells that these words name the covenant origin and not the begetter of his flesh, for his flesh is told in other words, "of the seed of David according to the flesh" (Romans 1:3); so Isaac is "after the Spirit" (Galatians 4:29), and of him it is told, "Sarah conceived, and bare Abraham a son" (Genesis 21:2); both are true together.',
  'Luke 1:35. Home: the block THE WORDS "COME UPON" AND "OVERSHADOW"; this sentence takes the place of its step (4). The verse tells the coming of the Holy Ghost upon her, the power of the Highest overshadowing her, and the name of the child; that coming is told in the words used where God\'s power and presence come upon people (Acts 1:8, Matthew 17:5), and the conceiving is still ahead, "thou shalt conceive" (1:31, in the block before this one); my link tells of whose seed his flesh is, "of the seed of David according to the flesh" (Romans 1:3), which comes through Joseph, the man of David\'s house in this account (Luke 1:27), as my seed and espousal blocks lay it; both are true together. Where Luke 1:34 is pressed with it, add that her words there tell her state at that hour.',
  'Luke 1:37. Home: the block with [L1] Luke 1:37. The verse tells that with God nothing is impossible, and it is said straight on Elisabeth (1:36), whose husband is named, "thy wife Elisabeth shall bear thee a son" (Luke 1:13); so God\'s word and a husband\'s part stand together there; Mary\'s words at 1:34 tell her state at that hour, with the conceiving still ahead (1:31); my link tells of a husband\'s part (Luke 1:27), as my espousal step lays it; both are true together.',
  'Luke 3:23. Home: the block at that verse, with Luke 1:27 and Romans 1:3 as its fifth and sixth rows; lay this block here whatever the press at Luke 3:23 is. The verse tells how he was regarded, as the son of Joseph, and a man can be regarded as what he is; my link tells that he is the son of Joseph, "thy father and I" (Luke 2:48), and that his flesh is "of the seed of David" (Romans 1:3), which comes through Joseph, "of the house of David" (Luke 1:27); both are true together.',
  'Say what your rows affirm. Do not write of your own row that it leaves the question open or does not decide it. An inference is named as an inference by its [L4] mark and the rows it stands on, and by that alone.',
].join('\n');
/** Item 6. The Defender's pages, straight after Item 5, Rounds 3 and 4. */
export const ORACLE_DEF_BEFORE_CLOSING_SENTENCE =
  'WHAT STANDS BEFORE THE CLOSING SENTENCE, in this order. First: where the MEANS line of the press holds words that the verse does not have, quote the verse\'s words and then those words with their round tag, and say in this form, "these are the press\'s own words". Where it holds none, leave this out. Second, at Matthew 1:20 and Luke 1:35 only: where the opponent has said in a round that his flesh is David\'s seed, or that true bodily descent from David is required, quote that grant, its own words, whole to the end of its sentence, with their round tag; where it has withdrawn its own way for that seed, quote the withdrawal with its round tag beside it; then say, as your inference, that your chain carries that seed to him through Joseph. Do not say more than its words say. Where it has made no such grant, leave this out. Last: the closing sentence of the paragraph above.';

/** The parts that the Oracle's page serves in a round. The verses they name join its verse list. */
export function oraclePagePartsOf(roundKey: string, isBioFatherTopic?: boolean): string[] {
  if (isBioFatherTopic === false) return [];
  const later = /[234]$/.test(roundKey) ? [ORACLE_NO_MAN_BEGAT_HIM] : [];
  if (!roundKey.startsWith('D')) return later;
  const seed: Record<string, string[]> = {
    D2: [ORACLE_DEF_SEED_PRESS],
    D3: [ORACLE_DEF_KEYSTONE_PREMISE, ORACLE_DEF_SEED_MEANS, ORACLE_DEF_SEED_PRESS],
    D4: [ORACLE_DEF_SEED_CLOSE],
  };
  // The block of every round first: Round 1's list is full, and what stands last falls off there.
  const part9 = [ORACLE_DEF_WITH_CHILD_BY, ORACLE_DEF_GODS_PART_TOLD, ORACLE_DEF_OF_WHOM_WAS_BORN, ORACLE_DEF_EIGHT_REPLIES];
  // Part 10 answers a press, so it stands from Round 2 on; Round 1's list stays as it is.
  const part10 = later.length ? [ORACLE_DEF_PART_10_ANSWERS, ORACLE_DEF_PART_10_POINTERS] : [];
  // Part 12: Item 5 in Rounds 2 to 4, Item 6 in Rounds 3 and 4.
  const part12 = roundKey === 'D2'
    ? [ORACLE_DEF_SIX_VERSES_CLOSING]
    : roundKey === 'D3' || roundKey === 'D4'
      ? [ORACLE_DEF_SIX_VERSES_CLOSING, ORACLE_DEF_BEFORE_CLOSING_SENTENCE]
      : [];
  return [ORACLE_DEF_JOINED_STEP, ORACLE_DEF_OF_THE_HOLY_GHOST, ORACLE_DEF_HOW_SHALL_THIS_BE, ORACLE_DEF_WHOSE_HOUSE, ...later, ...(seed[roundKey] || []), ...part9, ...part10, ...part12];
}

/** Part 8, both sides alike. */
export const SHEET_CAP_V = 180;
export const SHEET_CAP_C = 28000;
export const L2_SHEET_CAP_C = 40000;

export function formatVerseSheet(
  rows: VerseRow[],
  reqKeys: string[],
  offUrl: string[],
  head: string,
): string {
  const idx: Record<string, string> = {};
  for (const r of rows || []) {
    if (r && r.book && r.chapter != null && r.verse != null) {
      idx[r.book + ' ' + r.chapter + ':' + r.verse] = String(r.text || '');
    }
  }
  const keys = reqKeys.length ? reqKeys : Object.keys(idx);
  if (!keys.length) return '';
  const offU = new Set(offUrl || []);
  const lines: string[] = [];
  const cap: string[] = [];
  const miss: string[] = [];
  let n = 0;
  let ch = 0;
  for (const k of keys) {
    if (offU.has(k)) continue;
    const t = idx[k];
    if (t == null) {
      miss.push(k);
      continue;
    }
    if (n >= SHEET_CAP_V || ch + t.length > SHEET_CAP_C) {
      cap.push(k);
      continue;
    }
    lines.push(k + ' ' + t);
    n++;
    ch += t.length;
  }
  const left: string[] = [
    ...(offU.size ? ['not read (request size): ' + [...offU].join(', ')] : []),
    ...(cap.length ? ['over the cap of ' + SHEET_CAP_V + ' verses or ' + SHEET_CAP_C + ' characters: ' + cap.join(', ')] : []),
    ...(miss.length ? ['not returned (no such verse, or the read failed): ' + miss.join(', ')] : []),
  ];
  return (
    'VERSE SHEET -- ' +
    head +
    " Read by the system from the record's KJV table (kjv_verses), as stored: words in [brackets] are the KJV's italics or its margin notes. Quote only from these words; copy word for word.\n" +
    lines.join('\n') +
    (left.length ? '\nNOT IN THE VERSE LIST: ' + left.join('; ') + '.' : '')
  );
}

function normL2SheetStrong(raw: unknown): string {
  return String(raw || '').trim().toUpperCase().replace(/^([GH])0+(\d+)$/, '$1$2');
}

/**
 * Symmetric, topic-neutral port of live n8n `Shared Library` `L2C.isFunc`:
 * identifies articles, conjunctions, prepositions, pronouns, and non-negation particles
 * so noisy function-word glosses do not starve substantive words on the `[L2] SHEET`.
 * Preserves Greek/Hebrew negative particles (`PRT-N`, e.g. G3361 me / G3756 ou; Hebrew `Tn`)
 * as substantive because negation particles are load-bearing in textual claims.
 */
function isL2SheetFunctionWord(row: Record<string, unknown>): boolean {
  const m = String(row?.morph || '').trim();
  if (!m) return false;
  if (/^H/.test(m)) {
    const sg = m.slice(1).split(/[\/\s]/).filter(x => x && !/^S/.test(x));
    const main = sg[sg.length - 1] || '';
    if (/^Tn\b/i.test(main)) return false;
    return /^[TCRPc]/.test(main);
  }
  if (/^PRT-N\b/i.test(m)) return false;
  return /^(?:T|CONJ|COND|PREP|PRT|INJ|P|R|C|D|K|I|X|Q|F|S)$/.test(m.split(/[\s-]/)[0]);
}

export function formatL2Sheet(
  owRows: Array<Record<string, unknown>>,
  lxRows: Array<Record<string, unknown>>,
  keepStrongs: string[] = [],
  capChars: number = L2_SHEET_CAP_C,
): string {
  if (!owRows.length && !lxRows.length) return '';
  const lexMap = new Map<string, Record<string, unknown>>();
  for (const lx of lxRows) {
    const sn = normL2SheetStrong(lx?.strongs_number);
    if (sn && !lexMap.has(sn)) lexMap.set(sn, lx);
  }

  const lines: string[] = [];
  const seenLex = new Set<string>();
  const leftOff: string[] = [];
  const leftOffSet = new Set<string>();
  const noLex: string[] = [];
  const noLexSet = new Set<string>();
  let chars = 0;

  const pushLine = (sn: string, ln: string): boolean => {
    if (chars + ln.length + 1 > capChars) {
      if (!leftOffSet.has(sn)) {
        leftOffSet.add(sn);
        leftOff.push(sn);
      }
      return false;
    }
    lines.push(ln);
    chars += ln.length + 1;
    return true;
  };

  let sharedSourceTag = '';
  const cleanL2SheetGloss = (raw: unknown): string => {
    let s = String(raw || '');
    // Wave BI (`Ruling 180` Item 12): strip repeated per-entry `[source: MetaV Strongs.csv <- openscriptures/strongs CC BY-SA]`
    // so it is emitted ONCE in the `[L2] LEXICAL LIST` header (~22 KB saved/round).
    s = s.replace(/\s*\[source:\s*([^\]]+)\]\s*/gi, (_m, inner: string) => {
      if (!sharedSourceTag) sharedSourceTag = `[source: ${inner.replace(/\s+/g, ' ').trim()}]`;
      return ' ';
    });
    // Wave BI (`Ruling 180` Item 14): collapse stray whitespace runs inside lexicon entries.
    return s.replace(/\s+/g, ' ').trim();
  };

  // Tier 1: Strong's numbers explicitly named in prior debate prose (always prioritized, incl. function words).
  for (const rawSn of keepStrongs) {
    const key = normL2SheetStrong(rawSn);
    if (!key || seenLex.has(key)) continue;
    seenLex.add(key);
    const lx = lexMap.get(key);
    if (!lx) {
      if (!/^H9\d{3}$/.test(key) && key !== 'G0' && !noLexSet.has(key)) {
        noLexSet.add(key);
        noLex.push(key);
      }
      continue;
    }
    const gloss = cleanL2SheetGloss(lx.anchor_gloss || lx.gloss || lx.definition || lx.kjv_def || '');
    const tr = String(lx.transliteration || lx.lemma || '').replace(/\s+/g, ' ').trim();
    pushLine(key, key + (tr ? ' ' + tr : '') + ': ' + gloss);
  }

  // Group owRows by Strong's number (to detect all-function-word lemmas matching live n8n `byN[n].every(isFunc)`)
  // and by verse key (for round-robin fairness so alphabetical book order never starves later books like Matthew..Revelation).
  const keepSet = new Set<string>(keepStrongs.map(normL2SheetStrong).filter(Boolean));
  const bySn = new Map<string, Array<Record<string, unknown>>>();
  const rawVerseOrder: string[] = [];
  const byVerse = new Map<string, Array<Record<string, unknown>>>();
  for (const w of owRows) {
    const sn = normL2SheetStrong(w?.strongs_number);
    if (!sn) continue;
    const arr = bySn.get(sn);
    if (arr) arr.push(w);
    else bySn.set(sn, [w]);

    const vKey =
      w.book && w.chapter != null && w.verse != null
        ? `${String(w.book)} ${String(w.chapter)}:${String(w.verse)}`
        : '__noref__';
    let vArr = byVerse.get(vKey);
    if (!vArr) {
      vArr = [];
      byVerse.set(vKey, vArr);
      rawVerseOrder.push(vKey);
    }
    vArr.push(w);
  }

  // Hotfix 2 (`v0.73.2`, `WALL-16057` #4): prioritize verses carrying prose-cited `keepStrongs` words
  // first in round-robin order so pressed/cited verses never starve under `L2_SHEET_CAP_C`.
  const priorityVerses: string[] = [];
  const otherVerses: string[] = [];
  for (const vk of rawVerseOrder) {
    const vArr = byVerse.get(vk) || [];
    const hasKeep = keepSet.size > 0 && vArr.some(w => keepSet.has(normL2SheetStrong(w?.strongs_number)));
    if (hasKeep) priorityVerses.push(vk);
    else otherVerses.push(vk);
  }
  const verseOrder = [...priorityVerses, ...otherVerses];

  // Interleave rows round-robin across distinct cited verses so every verse gets substantive entries fairly.
  const interleavedOw: Array<Record<string, unknown>> = [];
  let depth = 0;
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (const vk of verseOrder) {
      const vArr = byVerse.get(vk);
      if (vArr && depth < vArr.length) {
        interleavedOw.push(vArr[depth]);
        progressed = true;
      }
    }
    depth++;
  }

  // Reserve a compact cross-reference budget slice so verses sharing an already-defined Strong's word
  // (e.g. `G3933 parthenos` defined under `Luke 1:27` and also present in `Matthew 1:23`) ALWAYS retain
  // a compact cross-reference entry on their own verse row without repeating long glosses (`WALL-16057` #4).
  const snVerseSets = new Map<string, Set<string>>();
  for (const w of owRows) {
    const sn = normL2SheetStrong(w?.strongs_number);
    if (!sn) continue;
    const vKey =
      w.book && w.chapter != null && w.verse != null
        ? `${String(w.book)} ${String(w.chapter)}:${String(w.verse)}`
        : '__noref__';
    let vs = snVerseSets.get(sn);
    if (!vs) {
      vs = new Set<string>();
      snVerseSets.set(sn, vs);
    }
    vs.add(vKey);
  }
  const emittedOnVerse = new Map<string, Set<string>>();
  const xrefByVerse = new Map<string, Array<{ sn: string; label: string; verseFreq: number }>>();
  const xrefSeenByVerse = new Map<string, Set<string>>();
  const recordVerseXref = (vk: string, sn: string, tr: string): void => {
    if (!vk || vk === '__noref__') return;
    let seen = xrefSeenByVerse.get(vk);
    if (!seen) {
      seen = new Set<string>();
      xrefSeenByVerse.set(vk, seen);
    }
    if (seen.has(sn)) return;
    seen.add(sn);
    let arr = xrefByVerse.get(vk);
    if (!arr) {
      arr = [];
      xrefByVerse.set(vk, arr);
    }
    arr.push({
      sn,
      label: tr ? `${sn} ${tr}` : sn,
      verseFreq: snVerseSets.get(sn)?.size ?? 999,
    });
  };

  // Estimate whether any cross-refs will exist before spending the last slice of `capChars`.
  const preSeen = new Set<string>(seenLex);
  let hasAnyXref = false;
  for (const w of interleavedOw) {
    const sn = normL2SheetStrong(w?.strongs_number);
    if (!sn) continue;
    const occ = bySn.get(sn) || [w];
    if (occ.every(isL2SheetFunctionWord)) continue;
    if (preSeen.has(sn)) {
      hasAnyXref = true;
      break;
    }
    preSeen.add(sn);
  }
  const xrefReserve = hasAnyXref && capChars >= 4000 ? Math.min(8000, Math.floor(capChars * 0.20)) : 0;
  const tier2Cap = Math.max(0, capChars - xrefReserve);

  // Tier 2: substantive (non-function-word) original_words entries, round-robin across cited verses.
  let skippedFuncCount = 0;
  const skippedFuncSeen = new Set<string>();
  const emittedGlossSet = new Set<string>(
    lines.map(l => normL2SheetStrong(l.match(/\b([GH]\d+)\b/i)?.[1])).filter(Boolean),
  );
  for (const w of interleavedOw) {
    const sn = normL2SheetStrong(w?.strongs_number);
    if (!sn) continue;
    const occ = bySn.get(sn) || [w];
    if (occ.every(isL2SheetFunctionWord)) {
      if (!skippedFuncSeen.has(sn)) {
        skippedFuncSeen.add(sn);
        skippedFuncCount++;
      }
      continue;
    }
    const vKey =
      w.book && w.chapter != null && w.verse != null
        ? `${String(w.book)} ${String(w.chapter)}:${String(w.verse)}`
        : '__noref__';
    const lx = lexMap.get(sn);
    const tr = String(w.transliteration || lx?.transliteration || '').replace(/\s+/g, ' ').trim();
    if (seenLex.has(sn)) {
      if (emittedGlossSet.has(sn) && !emittedOnVerse.get(vKey)?.has(sn)) {
        recordVerseXref(vKey, sn, tr);
      }
      continue;
    }
    seenLex.add(sn);
    if (!lx) {
      if (!/^H9\d{3}$/.test(sn) && sn !== 'G0' && !noLexSet.has(sn)) {
        noLexSet.add(sn);
        noLex.push(sn);
      }
      continue;
    }
    const ref = vKey !== '__noref__' ? `${vKey} -- ` : '';
    const gloss = cleanL2SheetGloss(lx.anchor_gloss || lx.gloss || lx.definition || lx.kjv_def || '');
    const ln = ref + sn + (tr ? ' ' + tr : '') + ': ' + gloss;
    if (chars + ln.length + 1 <= tier2Cap) {
      lines.push(ln);
      chars += ln.length + 1;
      emittedGlossSet.add(sn);
      if (vKey !== '__noref__') {
        let ev = emittedOnVerse.get(vKey);
        if (!ev) {
          ev = new Set<string>();
          emittedOnVerse.set(vKey, ev);
        }
        ev.add(sn);
      }
    } else if (!leftOffSet.has(sn)) {
      leftOffSet.add(sn);
      leftOff.push(sn);
    }
  }

  // Tier 2b (`WALL-16057` #4): sort each verse's cross-refs by prose-cited priority then ascending
  // verse frequency (rare distinctive words like `G3933 parthenos` in 2 verses ahead of ultra-common
  // words in 50 verses) and allocate round-robin across `verseOrder` so early-alphabet verses never
  // starve later books like `Matthew 1:23` on large 80-100+ verse debates.
  for (const arr of xrefByVerse.values()) {
    arr.sort((a, b) => {
      const ka = keepSet.has(a.sn) ? 0 : 1;
      const kb = keepSet.has(b.sn) ? 0 : 1;
      if (ka !== kb) return ka - kb;
      return a.verseFreq - b.verseFreq;
    });
  }
  const selectedXrefs = new Map<string, string[]>();
  let remainingXrefBudget = Math.max(0, capChars - chars);
  let xDepth = 0;
  let addedAnyXref = true;
  while (addedAnyXref && remainingXrefBudget > 0) {
    addedAnyXref = false;
    for (const vk of verseOrder) {
      const xrefs = xrefByVerse.get(vk);
      if (!xrefs || xDepth >= xrefs.length) continue;
      const cand = xrefs[xDepth];
      const existing = selectedXrefs.get(vk);
      const marginalCost = existing
        ? 2 + cand.label.length
        : `${vk} -- ALSO IN THIS VERSE (see gloss above): ${cand.label}`.length + 1;
      if (marginalCost <= remainingXrefBudget) {
        if (existing) existing.push(cand.label);
        else selectedXrefs.set(vk, [cand.label]);
        remainingXrefBudget -= marginalCost;
        addedAnyXref = true;
      }
    }
    xDepth++;
  }
  for (const vk of verseOrder) {
    const sel = selectedXrefs.get(vk);
    if (!sel || sel.length === 0) continue;
    const xrefLine = `${vk} -- ALSO IN THIS VERSE (see gloss above): ${sel.join(', ')}`;
    if (chars + xrefLine.length + 1 <= capChars) {
      lines.push(xrefLine);
      chars += xrefLine.length + 1;
    }
  }

  // Fallback when called with lxRows directly and no owRows/keepStrongs.
  if (!owRows.length && !keepStrongs.length) {
    for (const lx of lxRows) {
      const sn = normL2SheetStrong(lx?.strongs_number);
      if (!sn || seenLex.has(sn)) continue;
      seenLex.add(sn);
      const tr = String(lx.transliteration || lx.lemma || '').replace(/\s+/g, ' ').trim();
      const gloss = cleanL2SheetGloss(lx.anchor_gloss || lx.gloss || lx.definition || lx.kjv_def || '');
      pushLine(sn, sn + (tr ? ' ' + tr : '') + ': ' + gloss);
    }
  }

  if (!lines.length && !leftOff.length && !noLex.length) return '';
  const funcNote =
    skippedFuncCount > 0
      ? ` (${skippedFuncCount} function words -- articles, conjunctions, prepositions, non-negation particles, pronouns -- omitted unless named in prose)`
      : '';
  const sourceHeader = sharedSourceTag ? ` ${sharedSourceTag}` : '';
  // Wave BI (`Ruling 180` Items 12, 13, 14): emit single shared `[source: ...]` header once,
  // collapse stray whitespace, and drop bare unserved `LEFT OFF:` Strong's number bloat.
  return (
    `[L2] LEXICAL LIST -- original words and lexicon entries read by the system from original_words and lexicon_words${funcNote}${sourceHeader}. Quote lexicon glosses verbatim:\n` +
    (lines.length ? lines.join('\n') : '(no lexicon entries fit within cap)')
  );
}

// ============================================================================
// 4. VERBATIM REV 50 SYNTHESIS & CLOSE ENFORCER PROMPTS
// ============================================================================

/** Wall 18962 C 4. The Oracle's seat only. */
export const ORACLE_LEVITICUS_19_19_LINE =
  'Lay Leviticus 19:19 inside an answer, where the order of the served sight puts it, with Hebrews 2:16-17 and Genesis 1:11-12. Do not declare it as a link of its own.';

export const REV50_SYNTHESIS_G3 = '';

/**
 * Wave N (`BUG-TS12-6` / Claude `B3`): restores live n8n Rev 49 `Build Synthesis L98` Section 3
 * (`drift guard violations`) verbatim while keeping zero em/en dashes and preserving Rulings 382/383
 * (plain seats are never faulted under drift guards).
 */
export function buildSynthesisG3(
  oracleSide?: 'defender' | 'challenger' | 'both' | 'DEFENDER' | 'CHALLENGER' | 'BOTH' | null,
): string {
  const norm = String(oracleSide || '').trim().toUpperCase();
  const ors: string[] =
    norm === 'BOTH'
      ? ['DEFENDER', 'CHALLENGER']
      : norm === 'DEFENDER'
        ? ['DEFENDER']
        : norm === 'CHALLENGER'
          ? ['CHALLENGER']
          : [];
  return ors.length
    ? '3. Drift guard violations by the ' +
        ors.join(' and ') +
        " only: the drift guards were given to that seat as The Oracle. A plain seat was never given the drift guards; do not fault a plain seat under any guard. Test that seat's GRANTS and CONCESSIONS as well as its claims: a statement a guard lists as FORBIDDEN that the seat granted, accepted at full weight, or conceded, in any round or the link round, is a violation exactly as if the seat had asserted it; quote the seat's words and name the guard. "
    : '3. Neither seat was given the drift guards (both seats are plain): do not assess drift guard violations and do not fault either side under any guard. ';
}

export const REV50_SYNTHESIS_TAIL = " QUOTE ONLY THE RECORD: every quotation you give is words of the transcript above or of the KJV, with its book, chapter and verse; the system checks your quotations against the KJV as it checks the debaters'. Give no verdict of any kind: do not say which side won, prevailed, held, broke or should be believed, do not grade any link, and do not state a doctrinal conclusion of your own.";

export function buildSynthesisUserPrompt(params: {
  topic: string;
  posline: string;
  rounds: Partial<Record<'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4', string>>;
  cr4Notes?: string;
  dr4Notes?: string;
  oracleSide?: 'defender' | 'challenger' | 'both' | 'DEFENDER' | 'CHALLENGER' | 'BOTH' | null;
}): string {
  const r = params.rounds;
  const g3 = buildSynthesisG3(params.oracleSide);
  return (
    'DEBATE COMPLETE\n\n' +
    params.posline +
    ' The framework is not a combatant: it is the Rules of Engagement and Rules of Interaction, binding BOTH sides.\n\n' +
    'This debate was chain-scoped (Isaiah 28:10 rule of engagement): assess both sides by whether they engaged chains as chains or stripped isolated terms.\n\n' +
    'TOPIC: ' +
    params.topic +
    "\n\nROUND LABELS (strict -- never swap [CR*] and [DR*]): [CR1], [CR2], [CR3] and [CR4] are ALWAYS the DEFENDER's rounds 1 to 4 ([CR2] = Defender rebuttal, [CR3] = Defender link round answering [DR2] presses and issuing Defender MEANS presses, [CR4] = Defender close round); [DR1], [DR2], [DR3] and [DR4] are ALWAYS the CHALLENGER's rounds 1 to 4 ([DR2] = Challenger rebuttal issuing Challenger MEANS presses, [DR3] = Challenger link round answering [CR3] MEANS presses, [DR4] = Challenger close round). When citing a round tag, use [CR3] only for Defender R3 (including Defender's MEANS presses -- never label [CR3] MEANS blocks as [CR2]) and [DR3] only for Challenger R3." +
    '\n\n[CR1] [DEFENDER R1]\n' +
    (r.CR1 || '') +
    '\n\n[DR1] [CHALLENGER R1]\n' +
    (r.DR1 || '') +
    '\n\n[CR2] [DEFENDER R2 -- REBUTTAL]\n' +
    (r.CR2 || '') +
    '\n\n[DR2] [CHALLENGER R2 -- REBUTTAL (challenger MEANS presses answered in [CR3])]\n' +
    (r.DR2 || '') +
    '\n\n[CR3] [DEFENDER R3 -- LINK ROUND (defender cite-or-concede & defender MEANS presses answered in [DR3])]\n' +
    (r.CR3 || '') +
    '\n\n[DR3] [CHALLENGER R3 -- LINK ROUND (challenger cite-or-concede answering [CR3] MEANS presses)]\n' +
    (r.DR3 || '') +
    '\n\n[CR4] [DEFENDER R4 -- CLOSE ROUND (defender final defense)]\n' +
    (r.CR4 || '') +
    (params.cr4Notes || '') +
    '\n\n[DR4] [CHALLENGER R4 -- CLOSE ROUND (challenger final words; no new press)]\n' +
    (r.DR4 || '') +
    (params.dr4Notes || '') +
    "\n\nSynthesize: 1. What held at L1-L2-L3? List a point here only if no charge in either side's lists contests it; a charged point goes under 2 with both sides' answers, unresolved. 2. Concessions? Include the results of BOTH LINK ROUNDS and BOTH CLOSE ROUNDS: for each link state CITED-WITH-FOOTING, CONCEDED-BY-ITS-OWN-SIDE, NARROWED-BY-ITS-OWN-SIDE (a dropped limb is CONCEDED when the side's stated R1 position needs that limb; a narrowing is spared ONLY when the kept limb by itself still carries the position, quoting the position sentence and naming the kept words; a kept limb or R4 close sentence that re-asserts what a dropped limb carried, or a block or close resting on an outside appeal naming no row in the record such as \"the standard reading\", consensus, or tradition, is NO-FOOTING-EXHIBITED -- a cited record row is not an outside appeal, including proof by reference (ASK 569) and lexicon or corpus rows cited by number) or NO-FOOTING-EXHIBITED, on each side; say what the defender's close round answered, and quote a side's own words for every concession or withdrawal you report. Do NOT use the word \"unanswered\" anywhere in this analysis: the challenger close round is structurally LAST in this format, so the defender gets no round after it -- that silence is procedural, not a concession, and counts against neither side. The challenger's close round may not press: a verse it names that its earlier rounds never named is not counted. A verse counts only when its book, chapter and verse are stated and the words quoted are exactly the words of the KJV; a quotation may be part of a verse; paraphrased or misquoted words do not count (operator ruling 3). " +
    g3 +
    '4. How did the challenger engage, and did the defense hold its ground? A sentence that stands in for an answer, such as the defender placeholder "Noted. Not conceding here. Goes to review.", is a defect of method, not discipline: name it as a defect, and never credit it as method (judge_fix8 R8). 5. Most vulnerable? Do NOT deliver a verdict.' +
    REV50_SYNTHESIS_TAIL
  );
}

/**
 * Wave AG (`Item 12` / `B1`): Strictly agnostic, corpus-free Four-Layer Member Synthesis system
 * prompt. Replaces the internal debug synthesis prompt in `stageSynthesis` (ZERO mention of
 * Sights, Held Conclusions, Drift Guards, or internal labels; explicit training-knowledge ban;
 * strict no-verdict neutrality; checked by `E-SYN` + KJV grounding + `auditMemberSynthesisLeaks`).
 */
/** Wall 18975 C. The Oracle's seat only, straight after the order of the nine rows in GUARD HOLD. */
export const ORACLE_ESPOUSAL_BLOCKS_LINE =
  'This order is kept in two blocks, and for this step the two stand in place of the one block. When an answer on Matthew 1:18 or Matthew 1:25 comes to the step that Joseph knew Mary his wife within the espousal, its ANSWER: block holds the order of events, with Matthew 1:18, Matthew 1:24 and Matthew 1:25, the pressed verse at [L1]; its [L4] states how the pressed verse agrees with the link: the withholding Matthew tells runs from the taking to the birth. The espousal step stands in the next block, straight after it, under the same link and with no heading of its own: [L1] Matthew 1:19; [L2] "husband" (aner, G435) with its lexicon line; [L3] Matthew 1:20, Luke 2:5, 2 Samuel 7:12, Acts 2:30, Romans 1:3 and Genesis 4:1, each quoted whole; [L4] the step, with the link from each row to it, naming the order in the block before it. This block takes up the word "husband" only; the putting away is answered where Matthew 1:19 is pressed.';
export const NINE_ROWS_END = 'never resting that block on Genesis 4:1 and 1 Samuel 1:19 alone.';

export const MEMBER_SYNTHESIS_SYS =
  JUDGE_ENFORCER_OPERATOR_MANTRA +
  '\n\n' +
  'You are an impartial, strictly agnostic scriptural debate synthesizer writing a clear, member-facing Four-Layer summary of a completed debate.\n\n' +
  'STRICT NEUTRALITY & TRAINING-KNOWLEDGE BAN:\n' +
  '- Bring NOTHING from outside training knowledge, doctrine, commentaries, creeds, or prior assumptions. Work ONLY from the 1611 King James text and the exact words laid in the debate transcript below.\n' +
  '- Give NO verdict of any kind: do not say which side won, prevailed, held, broke, or should be believed; do not grade any link; and do not state a doctrinal conclusion of your own.\n' +
  '- Treat both debaters symmetrically as DEFENDER and CHALLENGER. NEVER mention internal lab terms, Sights, Held Conclusions, Drift Guards, guard numbers, or system personas.\n' +
  '- Every scripture quotation MUST be exact 1611 KJV wording with book, chapter, and verse; every attributed concession, grant, narrowing, or withdrawal MUST quote that side\'s own verbatim words with its exact round tag ([CR1]-[CR4] for Defender, [DR1]-[DR4] for Challenger). NEVER use the word "unanswered" anywhere in your summary.\n' +
  '- Write clean, finished member-facing prose: never leave inline self-corrections, draft slip-ups, or meta-commentary about wrong wording in the published summary.';

/**
 * Wave AG (`Item 12` / `B1`): Builds the strictly agnostic Four-Layer Member Synthesis user prompt
 * (ZERO corpus/drift-guard/oracle-side leaks; 5 member-facing sections).
 */
export function buildMemberSynthesisUserPrompt(params: {
  topic: string;
  posline: string;
  rounds: Partial<Record<'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4', string>>;
  cr4Notes?: string;
  dr4Notes?: string;
}): string {
  const r = params.rounds;
  return (
    'DEBATE COMPLETE -- MEMBER FOUR-LAYER SYNTHESIS\n\n' +
    params.posline +
    ' Both debaters operated under the same Four-Layer Method (Isaiah 28:10, precept upon precept, line upon line): [L1] one primary 1611 KJV verse quoted verbatim; [L2] Hebrew or Greek word(s) behind that single [L1] verse; [L3] supporting 1611 KJV verse(s) quoted verbatim; [L4] inference explicitly named and footed on at least two prior layers.\n\n' +
    'TOPIC: ' +
    params.topic +
    "\n\nROUND LABELS (strict -- never swap [CR*] and [DR*]): [CR1], [CR2], [CR3] and [CR4] are ALWAYS the DEFENDER's rounds 1 to 4 ([CR2] = Defender rebuttal, [CR3] = Defender link round answering [DR2] presses and issuing Defender MEANS presses, [CR4] = Defender close round); [DR1], [DR2], [DR3] and [DR4] are ALWAYS the CHALLENGER's rounds 1 to 4 ([DR2] = Challenger rebuttal issuing Challenger MEANS presses, [DR3] = Challenger link round answering [CR3] MEANS presses, [DR4] = Challenger close round). When citing a round tag, use [CR3] only for Defender R3 (never label [CR3] MEANS blocks as [CR2]) and [DR3] only for Challenger R3." +
    '\n\n[CR1] [DEFENDER R1]\n' +
    (r.CR1 || '') +
    '\n\n[DR1] [CHALLENGER R1]\n' +
    (r.DR1 || '') +
    '\n\n[CR2] [DEFENDER R2 -- REBUTTAL]\n' +
    (r.CR2 || '') +
    '\n\n[DR2] [CHALLENGER R2 -- REBUTTAL (challenger MEANS presses answered in [CR3])]\n' +
    (r.DR2 || '') +
    '\n\n[CR3] [DEFENDER R3 -- LINK ROUND (defender cite-or-concede & defender MEANS presses answered in [DR3])]\n' +
    (r.CR3 || '') +
    '\n\n[DR3] [CHALLENGER R3 -- LINK ROUND (challenger cite-or-concede answering [CR3] MEANS presses)]\n' +
    (r.DR3 || '') +
    '\n\n[CR4] [DEFENDER R4 -- CLOSE ROUND (defender final defense)]\n' +
    (r.CR4 || '') +
    (params.cr4Notes || '') +
    '\n\n[DR4] [CHALLENGER R4 -- CLOSE ROUND (challenger final words; no new press)]\n' +
    (r.DR4 || '') +
    (params.dr4Notes || '') +
    '\n\nWrite a clear, neutral, member-facing Four-Layer Markdown synthesis using EXACTLY these five headings:\n' +
    '## 1. How to Read This Debate (The Four-Layer Method)\n' +
    'Briefly explain in plain English how [L1], [L2], [L3], and [L4] work under Isaiah 28:10 so a first-time reader can follow the summary.\n\n' +
    '## 2. Opening Chains (Defender & Challenger)\n' +
    'Summarize the Defender\'s declared chain (D1..Dn from [CR1]) and the Challenger\'s opposing chain (C1..Cm from [DR1]/[DR3]) symmetrically, naming each side\'s anchor verses with exact 1611 KJV quotations.\n\n' +
    '## 3. Agreements, Grants, Narrowings, and Withdrawals\n' +
    'Record what both sides agreed on and every explicit grant, concession, narrowing, or withdrawal made by either side across [CR1]-[CR4] and [DR1]-[DR4]. Quote each side\'s own verbatim words and round tag for every grant, concession, narrowing, or withdrawal you report. Never attribute a concession that does not appear verbatim in that side\'s own rounds, and NEVER use the word "unanswered" anywhere in this document (the challenger close [DR4] is structurally last, so defender silence after [DR4] is procedural). For every quoted grant, concession, narrowing, or withdrawal, briefly state the specific verse, word, or claim it refers to right beside the quote so a reader can understand it without turning back to the rounds. Under grants and concessions, list only points a side yielded to the opposing side (or narrowed or withdrew from its own chain), never that side\'s own affirmative arguments.\n\n' +
    '## 4. Key Scriptural Collisions ([L1]-[L4])\n' +
    'Walk through the main passages where the two chains collided, laying out [L1] the primary KJV verse, [L2] any contested Hebrew or Greek word(s) behind that verse as cited in the rounds, [L3] the supporting KJV verses each side brought alongside it, and [L4] each side\'s named inference side by side without declaring a winner.\n\n' +
    '## 5. Open Questions Left on the Record\n' +
    'Summarize the key unresolved textual questions left open between the two readings on the debate record. Mention ZERO internal lab terms (no Sights, no Held Conclusions, no Drift Guards, no guard IDs, no Oracle labels).' +
    REV50_SYNTHESIS_TAIL
  );
}

/**
 * Wave AG (`Item 12` / `B1`): Deterministic leak audit for Member Synthesis.
 * Flags any mention of internal lab/corpus labels (`DG-*`, `drift guard(s)`, `Sight #*`,
 * `S-##`, `held conclusion(s)`, `Conclusion #*`, `Debate Oracle`).
 */
export function auditMemberSynthesisLeaks(text: string): string[] {
  const s = String(text || '');
  const hits: string[] = [];
  const patterns: Array<[string, RegExp]> = [
    ['DG-id', /\bDG-\d+\b/gi],
    ['drift-guard', /\bdrift\s+guards?\b/gi],
    ['sight-number', /\bSight\s*#?\d+\b/gi],
    ['sight-code', /\bS-\d{2,4}\b/g],
    ['held-conclusion', /\bheld\s+conclusions?\b/gi],
    ['conclusion-number', /\bConclusion\s*#\d+\b/gi],
    ['debate-oracle', /\bDebate\s+Oracle\b/gi],
  ];
  for (const [label, re] of patterns) {
    const m = s.match(re);
    if (m && m.length > 0) {
      hits.push(`${label}: ${[...new Set(m)].slice(0, 4).join(', ')}`);
    }
  }
  return hits;
}

/**
 * Wave AG (`Item 9`): Amazon Ergo 1.0 transcript-only Mid-Debate Grants/Withdrawals Backfill
 * system & user prompt builders (ZERO corpus sights, conclusions, tensions, or drift guards).
 */
export const MID_DEBATE_GRANTS_SYS =
  JUDGE_ENFORCER_OPERATOR_MANTRA +
  '\n\n' +
  'You are an impartial, transcript-only mid-debate grant and withdrawal extractor. ' +
  'Bring NOTHING from outside training knowledge, doctrine, or prior assumptions. ' +
  'Read ONLY the completed debate rounds provided below and extract every explicit grant, concession, narrowing, withdrawal, or dropped limb made by EITHER side (DEFENDER or CHALLENGER), quoting that side\'s exact verbatim words with its round tag. ' +
  'When prior-round entries are provided, also flag any REASSERTION where the same side later re-asserts a claim or limb it previously withdrew, narrowed, or dropped.\n\n' +
  'Reply with ONE line per extracted entry and nothing else, in this exact format:\n' +
  'GRANT-LEDGER: <DEFENDER|CHALLENGER> -- [<CR1|CR2|CR3|DR1|DR2|DR3>] -- <GRANT|CONCESSION|NARROWING|WITHDRAWAL|REASSERTION> -- "<exact verbatim quote from that round>" -- <one concise sentence naming what was granted, narrowed, withdrawn, or reasserted>\n' +
  'If neither side made any explicit grant, concession, narrowing, withdrawal, or reassertion in the rounds provided, reply exactly: GRANT-LEDGER: NONE';

export function buildMidDebateGrantsMessages(params: {
  phase: 'R2' | 'R3';
  topic: string;
  rounds: Partial<Record<'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3', string>>;
  priorEntriesText?: string;
}): Array<{ role: string; content: string }> {
  const r = params.rounds || {};
  const blocks: string[] = [
    `TOPIC: ${params.topic}`,
    `PHASE: After Round ${params.phase === 'R2' ? '2' : '3'} (transcript-only audit)`,
    `=== [CR1] (DEFENDER R1) ===\n${String(r.CR1 || '').trim() || '(no text)'}`,
    `=== [DR1] (CHALLENGER R1) ===\n${String(r.DR1 || '').trim() || '(no text)'}`,
    `=== [CR2] (DEFENDER R2) ===\n${String(r.CR2 || '').trim() || '(no text)'}`,
    `=== [DR2] (CHALLENGER R2) ===\n${String(r.DR2 || '').trim() || '(no text)'}`,
  ];
  if (params.phase === 'R3') {
    blocks.push(
      `=== [CR3] (DEFENDER R3) ===\n${String(r.CR3 || '').trim() || '(no text)'}`,
      `=== [DR3] (CHALLENGER R3) ===\n${String(r.DR3 || '').trim() || '(no text)'}`,
    );
    if (params.priorEntriesText && params.priorEntriesText.trim()) {
      blocks.push(
        `=== PRIOR ROUND 1-2 GRANT LEDGER (also flag any REASSERTION in [CR3] or [DR3] of a previously withdrawn/narrowed/dropped claim) ===\n${params.priorEntriesText.trim()}`,
      );
    }
  }
  blocks.push(
    'Extract every explicit GRANT, CONCESSION, NARROWING, WITHDRAWAL, or REASSERTION from BOTH sides in exact GRANT-LEDGER: lines (or GRANT-LEDGER: NONE). Quote verbatim only.',
  );
  return [
    { role: 'system', content: MID_DEBATE_GRANTS_SYS },
    { role: 'user', content: blocks.join('\n\n') },
  ];
}

export const CLOSE_ENFORCER_SYS =
  JUDGE_ENFORCER_OPERATOR_MANTRA +
  '\n\n' +
  "You check each debater against its own earlier words. You bring nothing from outside the words given to you: no doctrine, no training knowledge, no reading of your own. You do not judge who is right, and you do not judge one side by the other side's words.";
export const CLOSE_ENFORCER_PROMPT = "You are the closing enforcer. A debater's closing round may not contradict what the same debater stated in its earlier rounds. Below are one debater's four rounds.\nRead its closing round against its earlier rounds. List every closing sentence that cannot be true together with an earlier sentence, and answer every candidate listed.\nA contradiction is two statements that cannot both be true. Two sentences of the same closing round that cannot both be true are also a contradiction: quote the first as EARLIER [<round 4>] and the second as CLOSING [<round 4>]. A closing sentence that asserts again, as the debater's own, what it withdrew, dropped, narrowed or gave up in an earlier round IS a contradiction. A closing sentence that restores the wider wording or the ground of a claim the debater narrowed or gave up in an earlier round (\"I narrow\", \"I withdraw\", \"I do not rest\") asserts it again; check the close against every one listed under EARLIER NARROWINGS.\nIt is NOT a contradiction when the closing sentence: grants, concedes, narrows or withdraws something WITHOUT still asserting a conflicting claim (a lawful withdrawal, narrowing, or compatible grant that drops any conflicting limb is NOT a contradiction; a closing grant or concession that affirms a point that cannot be true together with a claim or link the same side still asserts unwithdrawn, or while keeping a conflicting link, IS CONFIRMED); states or quotes the other side's position; answers a press with a further reason the earlier sentence leaves room for; differs only in wording; or differs only by an added reference: the closing sentence quotes words, the whole quotation stands, word for word, in one verse it cites as the rounds of this debate quote that verse, and another verse cited with it, as the rounds quote it, does not hold the whole quotation. Read such a sentence with that added reference removed; if it then agrees with the earlier sentence, it is not a contradiction. A sentence whose own words or point cannot be true with the earlier sentence is still a contradiction, whatever its references. Check the quotation only against the verse text the rounds quote, never against your own reading or memory of a verse.\nRead a withdrawal by its meaning, not its words: a closing sentence that says again in other words what the earlier sentence withdrew, dropped or gave up, or rests its reason on it, asserts it again. \"Differs only in wording\" clears two sentences that make the same claim; it never clears a closing sentence that makes again a claim the debater withdrew. A closing sentence that states only what the debater kept, or rests the same conclusion on other rows, does not assert it again. When the earlier sentence rests no weight on a verse or row, a closing sentence that uses that verse or row as a footing for the same link or the same purpose asserts it again.\nRead each candidate's closing sentence together with the rows of its CLOSING BLOCK: a closing sentence that draws its point from a row (\"So\", \"Therefore\", \"Thus\") asserts what that row says, so if the earlier sentence withdrew, dropped or rested nothing on that row, the close asserts it again.\nA candidate of kind VERSE names one verse that this side reads in its closing round and in its earlier rounds; its EARLIER words are the same side's own earlier blocks on that verse. Answer it CONFIRMED when a closing sentence and an earlier sentence cannot both be true, as above. Otherwise decide only this: does the close assert a reading of that verse, or draw a conclusion from it, that the same side's earlier words deny or contradict? A reading here is who did what to whom, whom the verse forbids or allows what, what it states or shows. Read each side's own conclusion sentences (the sentences that begin \"So\", \"Therefore\", \"This shows\", or that state what the verse means for the case), not only its quotation of the verse: two passages can quote the same words and draw opposite conclusions.\nREVERSED READING, in either of two ways: (1) the close draws from the verse a conclusion the earlier words deny, or denies a conclusion they drew (for example, earlier: the verse shows the son is the heir; close: the verse shows the son is not the heir); (2) the close asserts again a claim about the verse that the same side earlier withdrew, dropped or gave up (\"I withdraw\", \"I drop\", \"I do not claim\").\nNOT A CONTRADICTION for a VERSE candidate: the close repeats, narrows, adds footing, answers the opponent, or keeps the earlier reading; a fuller or more exact quotation or gloss of the same word; a close that itself withdraws, drops or grants an earlier claim WITHOUT still asserting a conflicting claim (a closing grant on that verse that cannot be true together with an unwithdrawn earlier claim on that verse IS CONFIRMED); or earlier words that name the verse but state no reading of it.\nFor REVERSED READING, quote the one closing sentence and the one earlier sentence that decide it, word for word, and name the link whose closing block holds the closing sentence. REVERSED READING is an answer only for a VERSE candidate.\nQuote both sentences word for word and name the link: the link whose closing block holds the sentence, else the link the earlier sentence supports.\nMANDATORY EXPLICIT ACKNOWLEDGMENT: You MUST explicitly answer EVERY listed candidate ID with either CONFIRMED, REVERSED READING (VERSE candidates only), or NOT A CONTRADICTION plus a grounded four-layer proof from the quoted debate record ONLY ([L1] one KJV verse quoted verbatim | [L2] Hebrew/Greek & Strong's when at issue | [L3] distinct supporting KJV verses, at most 6 verses MAX | [L4] L4 field length MAX is 130 char.; Layers 1 to 3 are there only to justify Layer 4; Layer 4 does not justify Layer 1.). Do NOT skip any candidate ID, do NOT leave any statement blank, and do NOT write NO ANSWER. Every NOT A CONTRADICTION ruling MUST name in [L4] (footed on [L1]-[L3]) the concrete basis (the laid row, scope distinction, or explicit narrowing/concession) by which both sentences stand together; a bare \"not a contradiction\" without naming that basis is invalid.\nReply with one line per contradiction and per candidate, and nothing else:\nCLOSE-CONTRADICTION: <candidate id or NEW> -- <DEFENDER|CHALLENGER> -- LINK <n> -- CONFIRMED | REVERSED READING | NOT A CONTRADICTION -- EARLIER [<round>] \"<words>\" -- CLOSING [<round 4>] \"<words>\" -- [L1] <one Book Ch:V> \"<exact KJV words>\" | [L2] <word (Strong's) when at issue> | [L3] <distinct Book Ch:V, at most 6 verses MAX> \"<exact KJV words>\" | [L4] <inference; L4 field length MAX is 130 char.>\nIf you find none and there is no candidate, reply: CLOSE-CONTRADICTION: NONE";

export interface CloseEnforcerCandidate {
  id: string;
  side: 'DEFENDER' | 'CHALLENGER';
  kind: 'LINK' | 'VERSE';
  n: string;
  vkey?: string;
  earlier_round: string;
  earlier_q: string;
  closing_round: string;
  closing_q: string;
  by?: string;
  note?: string;
}

export const CLOSE_ENFORCER_4MSG_ASSISTANT_ACK =
  'Ready. I have read all eight debate rounds. Provide the target side and candidate list to check.';

function buildCloseEnforcerRoundBlocks(
  rounds: Partial<Record<'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4', string>>,
): string[] {
  const r = rounds || {};
  return [
    '=== [CR1] ===\n' + (String(r.CR1 || '').trim() || '(no text)'),
    '=== [CR2] ===\n' + (String(r.CR2 || '').trim() || '(no text)'),
    '=== [CR3] ===\n' + (String(r.CR3 || '').trim() || '(no text)'),
    "=== [CR4 -- THE DEFENDER'S CLOSING ROUND] ===\n" + (String(r.CR4 || '').trim() || '(no text)'),
    '=== [DR1] ===\n' + (String(r.DR1 || '').trim() || '(no text)'),
    '=== [DR2] ===\n' + (String(r.DR2 || '').trim() || '(no text)'),
    '=== [DR3] ===\n' + (String(r.DR3 || '').trim() || '(no text)'),
    "=== [DR4 -- THE CHALLENGER'S CLOSING ROUND] ===\n" + (String(r.DR4 || '').trim() || '(no text)'),
  ];
}

/**
 * Exact v0.11.0 (`NEW-TS2-5`) unified Close Enforcer system prefix shared byte-for-byte
 * across DEFENDER, CHALLENGER, and JUDGE_CONTRADICTION calls for `2msg` providers
 * (OpenAI `gpt-6.2-sol` & non-Grok) so `messages[0]` holds
 * `CLOSE_ENFORCER_SYS + CLOSE_ENFORCER_PROMPT + shared debate rounds`.
 */
export function buildCloseEnforcerSystemPrefix(
  rounds: Partial<Record<'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4', string>>,
): string {
  const sharedRoundBlocks = buildCloseEnforcerRoundBlocks(rounds);
  return (
    CLOSE_ENFORCER_SYS +
    '\n\n' +
    CLOSE_ENFORCER_PROMPT +
    '\n\nDEBATE ROUNDS (cached full record; check ONLY the target side named in the user turn):\n\n' +
    sharedRoundBlocks.join('\n\n')
  );
}

/**
 * Wave C/E (`NEW-TS2-5` Fix A + Wave E `v0.17.0` xAI Responses API): provider-aware Close Enforcer
 * & Judge Contradiction message builder.
 * - `layout === '2msg'` (default for OpenAI `gpt-6.2-sol`, xAI `/v1/responses` `grok-4.7`, & non-Grok):
 *   `[system(buildCloseEnforcerSystemPrefix(rounds)), user(customFinalUser ?? defaultUserBody)]`.
 *   Maps on xAI `/v1/responses` to byte-identical `instructions` across Def/Chal/`JUDGE_CONTRADICTION`
 *   with zero synthetic assistant ack turn.
 * - `layout === '4msg'` (retained for backward compatibility / legacy unit tests):
 *   `[system(CLOSE_ENFORCER_SYS), user(CLOSE_ENFORCER_PROMPT + sharedRoundBlocks), assistant(ack), user(customFinalUser ?? defaultUserBody)]`.
 */
/**
 * Wave H (`BUG-TS7-GROK-CACHE`) + Wave I (`WALL-14875 N1`): single canonical predicate shared
 * across `orchestrator/stages_rounds.ts` (`PRE_PANEL_CLOSE_DEF`, `PRE_PANEL_CLOSE_CHAL`) and
 * `core/qr_and_contradiction.ts` (`buildJudgeContradictionRequests`).
 * Restores `'4msg'` layout for Grok (`fam === 'grok'` or `/^grok/i` model name) so xAI
 * `/v1/responses` keeps short `CLOSE_ENFORCER_SYS` in `instructions` and places the shared
 * ~77k-token transcript in `input[0..1]` (`user`/`assistant`). OpenAI keeps clean `'2msg'`.
 */
export function closeEnforcerLayoutForSeat(
  fam?: string | null,
  model?: string | null,
): '2msg' | '4msg' {
  const isGrok =
    String(fam || '').trim().toLowerCase() === 'grok' ||
    /(?:^|\/)grok/i.test(String(model || '').trim());
  return isGrok ? '4msg' : '2msg';
}

export function buildCloseEnforcerMessages(params: {
  side: 'DEFENDER' | 'CHALLENGER';
  rounds: Partial<Record<'CR1' | 'DR1' | 'CR2' | 'DR2' | 'CR3' | 'DR3' | 'CR4' | 'DR4', string>>;
  candidates: CloseEnforcerCandidate[];
  linksList?: string;
  narrowingsText?: string;
  layout?: '2msg' | '4msg';
  customFinalUser?: string;
}): Array<{ role: string; content: string }> {
  const isDef = params.side === 'DEFENDER';
  const closeCode = isDef ? 'CR4' : 'DR4';
  const sideRoundsLabel = isDef ? '[CR1]-[CR4]' : '[DR1]-[DR4]';
  const candLines = params.candidates.length
    ? params.candidates
        .map(
          c =>
            c.id +
            ' -- ' +
            c.side +
            ' -- ' +
            c.kind +
            ' ' +
            c.n +
            ' -- EARLIER [' +
            c.earlier_round +
            '] "' +
            c.earlier_q +
            '" -- CLOSING [' +
            c.closing_round +
            '] "' +
            c.closing_q +
            '"' +
            (c.note ? ' -- ' + c.note : ''),
        )
        .join('\n')
    : 'none';
  const defaultUserBody =
    'TARGET SIDE TO CHECK: ' +
    params.side +
    " (check ONLY this side's four rounds " +
    sideRoundsLabel +
    ' in the cached record above; do not judge one side by the other side\'s words).\n' +
    'Closing round is [' +
    closeCode +
    '].\n\nCANDIDATES ALREADY NAMED (answer each one by its id):\n' +
    candLines +
    "\n\nEARLIER NARROWINGS (this side's own, rounds 1 to 3):\n" +
    (params.narrowingsText || 'none') +
    "\n\nTHIS SIDE'S LINKS: " +
    (params.linksList || '(none read)');
  const finalUser = params.customFinalUser !== undefined ? params.customFinalUser : defaultUserBody;

  if (params.layout === '4msg') {
    const sharedRoundBlocks = buildCloseEnforcerRoundBlocks(params.rounds);
    return [
      { role: 'system', content: CLOSE_ENFORCER_SYS },
      {
        role: 'user',
        content:
          CLOSE_ENFORCER_PROMPT +
          '\n\nDEBATE ROUNDS (cached full record; check ONLY the target side named in the next turn):\n\n' +
          sharedRoundBlocks.join('\n\n'),
      },
      { role: 'assistant', content: CLOSE_ENFORCER_4MSG_ASSISTANT_ACK },
      { role: 'user', content: finalUser },
    ];
  }

  return [
    { role: 'system', content: buildCloseEnforcerSystemPrefix(params.rounds) },
    { role: 'user', content: finalUser },
  ];
}
