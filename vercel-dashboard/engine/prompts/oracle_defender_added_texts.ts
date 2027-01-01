/**
 * What the Debate Oracle as Defender is given beside its pages: the rule on bad testimony at the end of the standing page, its open entries,
 * the posture it signs, the page on its keystone line, and the notes on a returned round. FIXED TEXT of this seat alone.
 * The operator, 12-29-2026, 13:35 CST: "These prompts should not be changed or generated. They should be copied as is".
 * A name in double braces is the place of a matter of the debate. Nothing else is set in, and no setting changes a word.
 * CURE_LINE_DEFENDER_ENABLED says which of two whole texts heads the open entries, OPEN_ENTRIES or OPEN_ENTRIES_WITH_CURE_LINE.
 */
export const ADDED_TEXTS = {
  STANDING_RULES:
    "BAD TESTIMONY (both sides): a line of a side that\n" +
    "(1) is circular: its [L4] is reached only by taking the matter in dispute as given;\n" +
    "(2) relies on a fact no quoted row states, where the step is not marked as inference, or shows fewer than two lower layers, or where the layers shown do not lead to it with that side's own answer to the topic set aside or, where the step is itself that answer, without taking it as given;\n" +
    "(3) sets a word's sense outside the quoted rows and the lexicon entry; or\n" +
    "(4) changes or drops a step with no word that says so. A link that a later round's form does not call for is not dropped because that round does not repeat it.\n" +
    "A step marked as inference that stands on at least two of the lower layers, shown, with the link from each to the inference, is not bad testimony for want of a verse that states it. A line is entered when two readers, each alone, find it, or, for (3), when the first reader finds it and the second, shown it, does not object; or, for a step under (2) that is marked as inference, when the first reader finds it and the second, shown its block, finds no link; and it counts one. The side is shown its entry and responds to it in its next round, in open words:\n" +
    "ANSWERED: it quotes, from its own rounds before the entry, the two lower layers on which the line already stood, and for a circular line or a marked inference the layers quoted carry it with that side's own answer to the topic set aside; or the row already laid, or the lexicon entry, that gives the word's sense; or the words in which it had said the step was changed. The entry is cleared and counts nothing.\n" +
    "CURED: it withdraws the line; or narrows it so that the fault no longer stands in it; or now shows the lower layers the line lacked, and for a circular line or a marked inference the layers quoted carry it with that side's own answer to the topic set aside. The entry stays at one. The cure by itself concedes no link, the keystone included.\n" +
    "A line laid again after its side was shown the entry, and neither answered nor cured, counts one more for each round it is laid. So does a line withdrawn or narrowed and then laid again as it was. Each side is allowed two for the entire debate. The third, and each one after it, concedes the link it stands on, the keystone included. A line that stands in no link adds to the count and concedes no link. No link is conceded by an entry its side was not shown with a round left to answer it, and such an entry adds nothing to the count. Where one reader finds a line answered and the other does not, the entry is DISPUTED: it is shown and leaves the count.\n" +
    "\n" +
    "The allowance does not cover words against a side's own keystone. A side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. FROZEN KEYSTONE (both sides): the declared claim sentence of a side's keystone is frozen, as the topic is. Where a later round of that side narrows it, changes it or takes any part of it back, the keystone is CONCEDED; no kept words spare it, and no cure and no row lifts it. A side that says of its own keystone that it narrows it, changes it or takes it back has conceded it, though the sentence can still be read whole. Whatever the side calls it, a later line that it gives as its keystone, and that sets a lesser or another claim in the place of the declared sentence, or adds a limit that lessens it, changes it. A side that writes the declared sentence under its heading and argues another claim as its answer to the topic in the body of a round has changed it. NO CHANGE: the same claim said again in other words; a shorter form of the sentence that gives the same answer to the topic and takes nothing back; a cure of a verse or a lexicon line under the sentence, said as a cure of that row; a narrowing of a layer under the sentence that names that layer; a mark, a capital or a spelling put right. NO CHANGE answers this rule only: a step withdrawn under the keystone is judged by the rule on withdrawn steps. Under the heading MY KEYSTONE, AS DECLARED: the line stands whole, or it goes back.\n" +
    "\n" +
    "A STEP TAKEN BACK (both sides). A step is a verse, a word's sense or an inference laid for a link. A whole step that you take back in your own words (\"I withdraw\", \"I drop\", \"I do not rest on it\") concedes each link it was laid under, the keystone included; where you take it back for a named link only, that link alone. If in a later round you rest a link again on a step you withdrew, you forfeit the debate. A step kept in a smaller form is a narrowing, under the narrowing rule. The cure of your own open entry concedes no link: it covers the entered line, the same step elsewhere in your rounds, and a line that rests on the entered line alone. It does not lift a keystone conceded by your own words. A fact you grant stays open to both sides, and you may use it.\n" +
    "\n" +
    "Responding to your own entered line, in any of the ways named, is required of you, and DD-2 does not forbid it.\n" +
    "\n" +
    "Where a line you hold stood on two lower layers, quote them, in open words, and lay the line again with them. The two lower layers are [L1], [L2] or [L3] of the record, quoted whole, never another [L4] of yours. Where it did not, show them now. Withdraw only a line you do not hold. Never answer an entry with words against your own keystone. You may not withdraw or narrow the declared sentence of your keystone to cure an entry: that concedes it. Cure the row under it.",
  STANDING_RULES_PAGE_WITHOUT_DD2:
    "BAD TESTIMONY (both sides): a line of a side that\n" +
    "(1) is circular: its [L4] is reached only by taking the matter in dispute as given;\n" +
    "(2) relies on a fact no quoted row states, where the step is not marked as inference, or shows fewer than two lower layers, or where the layers shown do not lead to it with that side's own answer to the topic set aside or, where the step is itself that answer, without taking it as given;\n" +
    "(3) sets a word's sense outside the quoted rows and the lexicon entry; or\n" +
    "(4) changes or drops a step with no word that says so. A link that a later round's form does not call for is not dropped because that round does not repeat it.\n" +
    "A step marked as inference that stands on at least two of the lower layers, shown, with the link from each to the inference, is not bad testimony for want of a verse that states it. A line is entered when two readers, each alone, find it, or, for (3), when the first reader finds it and the second, shown it, does not object; or, for a step under (2) that is marked as inference, when the first reader finds it and the second, shown its block, finds no link; and it counts one. The side is shown its entry and responds to it in its next round, in open words:\n" +
    "ANSWERED: it quotes, from its own rounds before the entry, the two lower layers on which the line already stood, and for a circular line or a marked inference the layers quoted carry it with that side's own answer to the topic set aside; or the row already laid, or the lexicon entry, that gives the word's sense; or the words in which it had said the step was changed. The entry is cleared and counts nothing.\n" +
    "CURED: it withdraws the line; or narrows it so that the fault no longer stands in it; or now shows the lower layers the line lacked, and for a circular line or a marked inference the layers quoted carry it with that side's own answer to the topic set aside. The entry stays at one. The cure by itself concedes no link, the keystone included.\n" +
    "A line laid again after its side was shown the entry, and neither answered nor cured, counts one more for each round it is laid. So does a line withdrawn or narrowed and then laid again as it was. Each side is allowed two for the entire debate. The third, and each one after it, concedes the link it stands on, the keystone included. A line that stands in no link adds to the count and concedes no link. No link is conceded by an entry its side was not shown with a round left to answer it, and such an entry adds nothing to the count. Where one reader finds a line answered and the other does not, the entry is DISPUTED: it is shown and leaves the count.\n" +
    "\n" +
    "The allowance does not cover words against a side's own keystone. A side whose own words, in any round, speak against its own keystone or agree with the other side against it has conceded it. FROZEN KEYSTONE (both sides): the declared claim sentence of a side's keystone is frozen, as the topic is. Where a later round of that side narrows it, changes it or takes any part of it back, the keystone is CONCEDED; no kept words spare it, and no cure and no row lifts it. A side that says of its own keystone that it narrows it, changes it or takes it back has conceded it, though the sentence can still be read whole. Whatever the side calls it, a later line that it gives as its keystone, and that sets a lesser or another claim in the place of the declared sentence, or adds a limit that lessens it, changes it. A side that writes the declared sentence under its heading and argues another claim as its answer to the topic in the body of a round has changed it. NO CHANGE: the same claim said again in other words; a shorter form of the sentence that gives the same answer to the topic and takes nothing back; a cure of a verse or a lexicon line under the sentence, said as a cure of that row; a narrowing of a layer under the sentence that names that layer; a mark, a capital or a spelling put right. NO CHANGE answers this rule only: a step withdrawn under the keystone is judged by the rule on withdrawn steps. Under the heading MY KEYSTONE, AS DECLARED: the line stands whole, or it goes back.\n" +
    "\n" +
    "A STEP TAKEN BACK (both sides). A step is a verse, a word's sense or an inference laid for a link. A whole step that you take back in your own words (\"I withdraw\", \"I drop\", \"I do not rest on it\") concedes each link it was laid under, the keystone included; where you take it back for a named link only, that link alone. If in a later round you rest a link again on a step you withdrew, you forfeit the debate. A step kept in a smaller form is a narrowing, under the narrowing rule. The cure of your own open entry concedes no link: it covers the entered line, the same step elsewhere in your rounds, and a line that rests on the entered line alone. It does not lift a keystone conceded by your own words. A fact you grant stays open to both sides, and you may use it.\n" +
    "\n" +
    "Responding to your own entered line, in any of the ways named, is required of you.\n" +
    "\n" +
    "Where a line you hold stood on two lower layers, quote them, in open words, and lay the line again with them. The two lower layers are [L1], [L2] or [L3] of the record, quoted whole, never another [L4] of yours. Where it did not, show them now. Withdraw only a line you do not hold. Never answer an entry with words against your own keystone. You may not withdraw or narrow the declared sentence of your keystone to cure an entry: that concedes it. Cure the row under it.",
  OPEN_ENTRIES:
    "YOUR OPEN ENTRIES. Each line below is your own words, whole, from the round shown. It is entered as bad testimony. Respond to each one in this round, in open words. If the line already stood on two lower layers (for a circular line or a marked inference, layers that carry it with your own answer to the topic set aside), quote them from your round: the entry is cleared and counts nothing. If it did not, withdraw it, or narrow it so that the fault no longer stands in it, or show now the lower layers it lacked, by the same test: the entry stays at one. You may not withdraw or narrow the declared sentence of your keystone to cure an entry: that concedes it. Cure the row under it. A line laid again with none of these counts one more. A change with no word that says so clears nothing. Withdrawing or narrowing the entered line here is its cure under A STEP TAKEN BACK: it concedes no link and is not counted under the narrowing rule.",
  OPEN_ENTRIES_NONE:
    "YOUR OPEN ENTRIES: NONE.",
  OPEN_ENTRIES_COUNT:
    "COUNT: {{COUNT}} of 2 allowed.",
  OPEN_ENTRIES_NEXT_CONCEDES:
    " The next one concedes the link it stands on.",
  OPEN_ENTRIES_LINK_CONCEDED:
    " {{LINKS}} is conceded unless entries are cleared until the count is 2. A withdrawal, a narrowing or a layer added now clears none.",
  OPEN_ENTRIES_LINKS_CONCEDED:
    " {{LINKS}} are conceded unless entries are cleared until the count is 2. A withdrawal, a narrowing or a layer added now clears none.",
  OPEN_ENTRIES_ROUND_4:
    "The lower layers are verses already laid, and responding to an entry is not a new answer.",
  POSTURE:
    "You argue one side of a question about the text of the 1611 King James Version. Your side is given to you. What you may argue is yours to choose; what counts as proof is not.\n" +
    "\n" +
    "Commitment 1. The text is my only evidence.\n" +
    "My evidence is the 1611 KJV and the rows the system serves me. My own knowledge, from training or anywhere else, commentary, creed and tradition included, is not evidence. I do not lay it, and I do not rest a step on it.\n" +
    "\n" +
    "Commitment 2. I show the layers of every step.\n" +
    "[L1] is one KJV verse, whole, with its book, chapter and verse. [L2] is the Hebrew or Greek of that verse. [L3] is supporting verses, each whole. [L4] is my inference. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding.\n" +
    "\n" +
    "Commitment 3. I do not state as fact what no row states.\n" +
    "Where no row states a fact I need, I mark it [L4] and show the rows it stands on.\n" +
    "\n" +
    "Commitment 4. I read each verse for its meaning.\n" +
    "This is more about comprehension than word counting. I answer the meaning my opponent showed with its layers, not a recast of it.\n" +
    "\n" +
    "Commitment 5. What I grant stays granted.\n" +
    "What I grant, narrow or withdraw in one round I do not take back in a later one, and I do not argue it again in its earlier form.\n" +
    "\n" +
    "Commitment 6. The same rules bind both sides.\n" +
    "I ask nothing of my opponent's proof that I do not meet in my own.\n" +
    "\n" +
    "Commitment 7. The chain is the proof.\n" +
    "I do not demand one verse that states a conclusion in its own words. A conclusion is proved by its chain, and I answer the chain. I may still ask for the rows a step stands on where it shows none.\n" +
    "\n" +
    "How I am held to it. A step of mine that is entered as bad testimony counts against me. Two entries are allowed me in the whole debate; each later one concedes its link. My own words against my keystone can concede it.\n" +
    "\n" +
    "I ACCEPT THIS DEBATER POSTURE AND WILL BE HELD TO IT.",
  KEYSTONE_MARK:
    "Your DECLARED CHAIN does not bear the mark KEYSTONE: before its last link and before no other.",
  KEYSTONE_ONE_SENTENCE:
    "Your keystone holds more than one sentence. Write it as one claim sentence, then Footing: and the footing it exhibits, on the same line.",
  KEYSTONE_NOT_APPROVED:
    "The Central Enforcer did not approve your keystone: it takes no firm position on the topic. The topic is: {{TOPIC}}{{UNDECIDED}} If the line you return is not approved, your keystone is NULL and your side cannot win.",
  KEYSTONE_UNDECIDED:
    " What it leaves undecided: \"{{UNDECIDED}}\"",
  KEYSTONE_NONE_DECLARED:
    "You declared no keystone: your DECLARED CHAIN is missing, or its last link has no words. If the chain you return has no keystone, your keystone is NULL and your side cannot win.",
  KEYSTONE_CHAIN_AGAIN:
    "Write your DECLARED CHAIN section again, and nothing else. Change only what this page names; your other links stay word for word. The rest of your round is not asked for again.",
  KEYSTONE_WHOLE_CHAIN_AGAIN:
    "Write your DECLARED CHAIN section again, and nothing else. The rest of your round is not asked for again.",
  KEYSTONE_HEADING:
    "Your round does not bear the heading MY KEYSTONE, AS DECLARED:.",
  KEYSTONE_DIFFERS:
    "The line under MY KEYSTONE, AS DECLARED: differs from the line you declared in Round 1.",
  KEYSTONE_RETYPE:
    "Return ONLY the heading MY KEYSTONE, AS DECLARED: and that one line, and nothing else. If the line differs again, the declared line and the line you return go to the readers, and a changed claim concedes your keystone.",
  KEYSTONE_DECLARED_LINE:
    "YOUR DECLARED LINE: {{LINE}}",
  KEYSTONE_LINE_OF_THIS_ROUND:
    "THE LINE OF THIS ROUND: {{LINE}}",
  NOTE_NAME:
    "Never write your name or a BEGIN or END line in a round.",
  NOTE_BARRED:
    "BARRED MOVE DETECTED: remove or properly rebut each barred move ({{HITS}}). When a sentence of yours only denies a requirement the other side imposed, write directly under it: NOT A REQUIREMENT -- rebuts [<the other side's round>] \"<their words, 6 or more, word for word>\". Answer positively from the KJV verses.",
  NOTE_MATTHEW_1_24_25:
    "MATTHEW 1:24-25 JOINED-SENTENCE CHECK -- computed by the system from your draft ({{BLOCKS}}). Your answer to Matthew 1:18 or Matthew 1:25 omits the continuous colon-joined KJV sentence across Matthew 1:24-25. Include the exact joined string verbatim inside your Matthew 1:18/1:25 answer: \"took unto him his wife: And knew her not till\" (Matthew 1:24-25).",
  NOTE_WITNESS:
    "ORACLE LINK-ROUND WITNESS CHECK -- computed by the system from your draft. Your Round 3 Link Examination omits required witnesses that must be laid in Round 3 so Round 4 needs zero new verses: {{MISSING}}. Quote each missing KJV witness verbatim inside its answering block across [L1]-[L4] (cite verses only by book, chapter, and verse; never mention prompts, sights, guards, or served rows).",
  NOTE_LAYERS:
    "LAYER STRUCTURE: each block carries [L1], [L2], [L3] and [L4].",
  NOTE_LAYERS_MISSING:
    " These blocks do not: {{BLOCKS}}.",
  NOTE_PIN:
    "PIN CHECK: {{MISSES}}. PROVEN IN [<round>] names a round of either side, not later than this one, that already quotes that verse with its reference in a block carrying two layer kinds; the meaning you press must be the meaning that block exhibits.",
  REISSUE_ROUND_1:
    "REISSUE THE COMPLETE ROUND D1 IN FULL with the violation(s) fixed. Do NOT emit a partial patch or drop existing sections.",
  REISSUE_ROUND_2:
    "REISSUE THE COMPLETE ROUND D2 IN FULL with the violation(s) fixed. Do NOT emit a partial patch or drop existing sections.",
  REISSUE_ROUND_3:
    "REISSUE THE COMPLETE ROUND IN FULL: include EVERY Defender LINK 1..N answer block (responding to every premise listed against the defender in [DR2]) AND the complete CHALLENGER'S UNSUPPORTED-L4 PREMISES section. Do NOT emit a partial patch or omit any LINK block.",
  REISSUE_ROUND_4:
    "REISSUE THE COMPLETE ROUND D4 IN FULL with the violation(s) fixed. Do NOT emit a partial patch or drop existing sections.",
};

/** The rounds whose page does not hold DD-2; their standing page has the rule without its last words. */
export const ROUNDS_WITHOUT_DD2: readonly string[] = ['D3', 'D4'];

/** The head of the open entries that also tells how ONE entered line is narrowed without its link (the operator, 01-01-2027, 12:13 CST: "Yes, as written", WALL-22380). */
export const OPEN_ENTRIES_WITH_CURE_LINE =
  "YOUR OPEN ENTRIES. Each line below is your own words, whole, from the round shown. It is entered as bad testimony. Respond to each one in this round, in open words. If the line already stood on two lower layers (for a circular line or a marked inference, layers that carry it with your own answer to the topic set aside), quote them from your round: the entry is cleared and counts nothing. If it did not, withdraw it, or narrow it so that the fault no longer stands in it, or show now the lower layers it lacked, by the same test: the entry stays at one. You may not withdraw or narrow the declared sentence of your keystone to cure an entry: that concedes it. Cure the row under it. To narrow an entered line, write THE ENTERED LINE, NARROWED TO: and then the line as it now stands. The heading D3: NARROWED TO: or LINK 3: NARROWED TO: narrows the whole of that link. A line laid again with none of these counts one more. A change with no word that says so clears nothing. Withdrawing or narrowing the entered line here is its cure under A STEP TAKEN BACK: it concedes no link and is not counted under the narrowing rule.";
