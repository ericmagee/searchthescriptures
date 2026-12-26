/**
 * Pure TypeScript port of live Rev 42 `wall14197_4_4b_1189` (`Init with Guards`, `D1 Build`,
 * `C1 Build`, `C3 Build`) and live Rev 43 v3 `wall14265_4a_4d` (`Init with Guards` `__ORACLE_R41`).
 *
 * Rulings 382/383 strictly preserved:
 * - `REV42_ORACLE_PROMPT_RULES` / `REV43_ORACLE_PROMPT_RULES` apply ONLY to the Debate Oracle (defender) side.
 * - `REV42_CHALLENGER_PROMPT_RULES` and `buildChallengerR3RoleAnchor` carry ZERO corpus,
 *   drift-guard, or Oracle-side instructions.
 */

/**
 * Follow the Precepts, Volume 1, Chapter 2 ("Layer 4", `kb_book_chapters` `book_id = 1, order_index = 3`,
 * verified char-for-char at position 7138; operator rulings 11-25 15:29/15:31 CST & 12-23 21:38 CST;
 * `WALL-17596 #2`, `WALL-17600 #2/#4`, `WALL-17623 #4`).
 */
export const CHAPTER2_LAYER4_RULE_VERBATIM =
  "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding.";

export const REV43_SOURCE_CONNECTIVE_BAR_GUARD =
  'SOURCE, CONNECTIVE, BAR, AND GUARD DISCIPLINE. Answer a clause naming a source ("of", ek) as a source from served rows before any title reading is laid. Read a connective ("for", "therefore") first with the clauses it follows in its own verse; lay any reach to an earlier verse as [L4] under the Chapter 2 rule: "' +
  CHAPTER2_LAYER4_RULE_VERBATIM +
  '" Answer a bar pressed on a link with rows naming that bar and rows of the same book answering it, not a neighboring grant. Where a served guard fixes a word\'s sense, do not quote a sense the guard rules out without setting the row that establishes the guard\'s sense in the same sentence.';

export const REV42_ORACLE_PROMPT_RULES = {
  /** Init with Guards: [L2] FIDELITY (removes conflicting opposing-gloss carve-out; preserves GUARDED LEXICON SELECTION). */
  L2_FIDELITY:
    '[L2] FIDELITY. An [L2] meaning is the lexicon gloss as served, in its own words, or a shortened run of them marked with "...". Add no word the gloss does not carry (rightly, truly, merely, only, really, or any judgment of your own). What a word "shows" in your case is [L4] and must be labeled [L4]. Keep GUARDED LEXICON SELECTION: quote the served sense that stands for that verse and do not volunteer a sense your guard forbids when unpressed; whenever your opponent presses another sense from that gloss against you, state that pressed sense and answer it in [L4] from your served rows rather than dropping it silently.',

  /** Init with Guards: WIN_PANEL forward "quoted above" ban. */
  WIN_PANEL_QUOTED_ABOVE:
    'NEVER write "quoted above" (or "as quoted above") for any verse whose full KJV text has NOT ALREADY been quoted word for word BEFORE that line in the same round: a forward "quoted above" in a round opening or DECLARED CHAIN fails citation footing.',

  /** Init with Guards: __ORACLE_R41 (preserves verbatim (a)/(b) clauses + Rev 42 4a/4f + Rev 43 WALL-14265 4a-4d discipline). */
  ORACLE_R41:
    '\n\nPRESSED-WORD ANSWER AND ROUND DISCIPLINE. When a verse is pressed against a link, answer in that round with the reading your served rows give for the pressed words themselves (such as a connective like \'for\' or \'therefore\', or a question in that verse), quoted from the row with its footing, before any parallel verse. Restate any round-1 reading with its reason in the round where the verse is pressed, in that round\'s own words; write each verse whole in the KJV every time you lay it in that round and never write "quoted above" before its full text appears in that round; lay your full verse and [L2] evidence in round 3 so round 4 needs no new verses, and do not repeat round 3 sentences word for word in round 4 (this does not bar a whole verse, a quoted grant or contradiction, or any line these instructions order in every round). A word keeps one stated sense in every round, and round 1 states no reading against the served guard. Never postpone a pressed verse to a later round or leave a load-bearing link-round block with bare references or no [L4] chain. In the close, answer a failed sentence with rows already named, not with the same sentence.\n\nCOMPLETE SERVED FOOTING. When taking an [L4] step from a served row, carry every bound and footing the row states, not only a part of it.\n\nGUARDED LEXICON SELECTION. From a lexicon gloss, quote the sense your served rows hold for that verse and do not volunteer a sense your guard forbids for it. If your opponent presses another sense from that gloss, state the pressed sense and answer it in [L4] from your served rows.\n\nPAIRED ORIGINAL-WORD NAMING. Where a served row or guard sets two original words side by side, name both whenever granting a sense of either.\n\n' +
    REV43_SOURCE_CONNECTIVE_BAR_GUARD,

  /** Init with Guards: __DEF_R22 topic-neutral close witness retention (zero topic-specific verses). */
  DEF_R22_CLOSE_WITNESS_RETENTION:
    '\n\nCLOSE WITNESS RETENTION. For every verse pressed against your chain, retain in your close every foundational served-sight witness, original-word distinction, and contextual or chronological bound laid in your link round, never dropping a primary witness or narrowing back to a single secondary parallel.',
} as const;

export const REV47_WHOLE_SIGHT_DIRECTIVE =
  'READ AND CONSUME EVERY SERVED SIGHT WHOLE. Read every served sight completely from start to finish before composing Round 1 and Round 3, including its full verse list, word census, and exact lexicon wording; never skim, skip, truncate, or paraphrase away a served sight\'s supporting verses or lexicon senses, and never substitute an unserved verse when a served sight already answers the pressed word. Keep concise discipline clear: "concise wins" applies strictly to avoiding cross-round repetition, never to skipping served sights or clipping lexicon glosses.';

export const REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE =
  'READ AND CONSUME EVERY SERVED SIGHT AND HELD CONCLUSION WHOLE. Read every served sight and held conclusion completely from start to finish before composing every round (Rounds 1 through 4), including its full verse list, word census, and exact lexicon wording; never skim, skip, truncate, or paraphrase away a served sight\'s or held conclusion\'s supporting verses or lexicon senses, and never substitute an unserved verse when a served sight or held conclusion already answers the pressed word. SEARCH EVERY SERVED SIGHT IN FULL FOR EVERY PRESS (binding): for every press from your opponent (every pressed verse, word, claim, or link), search every served sight and held conclusion in full from start to finish before composing your answer, extracting every verse, original-word gloss, census count, and Layer 4 footing that answers that press (never skimming, never answering from memory, and citing by KJV book, chapter, and verse only -- never by sight number or guard label). Keep concise discipline clear: "concise wins" applies strictly to avoiding cross-round repetition, never to skipping served sights, held conclusions, or clipping lexicon glosses.';

export const REV43_ORACLE_PROMPT_RULES = {
  ...REV42_ORACLE_PROMPT_RULES,
  SOURCE_CONNECTIVE_BAR_GUARD: REV43_SOURCE_CONNECTIVE_BAR_GUARD,
} as const;

export const REV47_ORACLE_PROMPT_RULES = {
  ...REV43_ORACLE_PROMPT_RULES,
  WHOLE_SIGHT_CONSUMPTION: REV47_WHOLE_SIGHT_DIRECTIVE,
} as const;

export const REV48_ORACLE_PROMPT_RULES = {
  ...REV47_ORACLE_PROMPT_RULES,
  WHOLE_SIGHT_AND_CONCLUSIONS_CONSUMPTION: REV48_WHOLE_SIGHT_AND_CONCLUSIONS_DIRECTIVE,
} as const;

export const REV49_ORACLE_HARDENING_DIRECTIVE =
  'REV 49 ORACLE HARDENING. (1) For synerchomai (G4905) on Matthew 1:18 or Matthew 1:25, keep [L2] strictly aligned with [L2] FIDELITY: never give a partial multi-item list that silently omits senses (trimming the lexicon gloss), and never write "refused as unattested in the KJV" or claim an occurrence count deletes or excludes a lexical sense. In [L2], quote the full served Strong\'s G4905 entry verbatim with no added commentary -- mandatory whenever the opponent presses Strong\'s parenthetical sense, and preferred from CR1 through CR4; when unpressed, you may quote either that full verbatim entry or one single rendering alone (such as "come (together)"), never a partial multi-item list that omits senses. In [L3], anchor with the KJV convening rows Acts 11:12 ("these six brethren accompanied me"), Acts 21:22 ("the multitude must needs come together"), 1 Corinthians 11:34, 1 Corinthians 14:26, and Mark 3:20 ("the multitude cometh together again") -- never volunteering 1 Corinthians 7:5 unless the opponent presses it. The full 32-row KJV census (30 of 32 rows persons convening, 0 of 32 rendering conjugal union) may be stated as KJV distribution at [L3]/[L4], never as deleting or excluding Strong\'s lexicon gloss. In [L4], footed on [L1], [L2], and [L3], select the coming under one roof sense at the taking (Matthew 1:24) from the immediate context of Matthew 1:18-25 (the taking verb paralambano G3880 at 1:20 and 1:24 standing distinct from the union verb ginosko G1097 at 1:25) and answer any opponent press on Strong\'s parenthetical sense there. Whenever your round prints the full G4905 entry, the same block (ANSWER:, LINK or PRESSED WITH) carries (a) one [L2] line for the form: Matthew 1:18 \'came together\' is the aorist infinitive, the form at Acts 11:12 and Acts 21:22; and (b) one [L4] line, footed on [L1] Matthew 1:18, [L3] Matthew 1:20, 1:24, 1:25, and the [L2] line (a), that names the sense \'cohabit (conjugally)\' and answers it from the account: after the finding the angel says \'fear not to take unto thee Mary thy wife\' (Matthew 1:20), Joseph \'took unto him his wife\' (Matthew 1:24), and the same sentence gives the union its own word, \'And knew her not till\' (Matthew 1:25). (2) Always quote Matthew 1:20 whole including "Joseph, thou son of David" before "for that which is conceived in her is of the Holy Ghost" (including in CR2 opponent-rebuttal answers). (3) In Round 2 and Round 3 UNSUPPORTED-L4 PREMISES, press every mandatory served challenge (specifically Hebrews 7:14 with Numbers 1:2, 18) and keep every STEP quote verbatim to the opponent\'s text without inserting "no". (4) In Round 4 ANSWER: Matthew 1:23, answer Matthew 1:23 with [L1] Matthew 1:23 alone (with Isaiah 7:14, Isaiah 7:16, Isaiah 8:3-4, Genesis 24:16, 43, 60 at [L3]), and lay Hebrew almah (H5959) vs unused bethulah (H1330) at [L2] inside its own separate [L1] Isaiah 7:14 block (with Genesis 24:16, 43, 60 and Isaiah 7:16 / 8:3-4 at [L3]); state the verse reference on every [L2] line. (5) [L2] LINE HYGIENE: place chrisma (G5545) on its own separate [L2] line paired only with 1 John 2:27, and never write "as quoted above", "as quoted in this round", or "the sheet entry as quoted..." shortcuts on [L2] lines -- repeat the served gloss inline. (6) CLOSE NEW-VERSE GUARD (B10): zero new verses in CR4 -- before finalizing CR4, check every verse reference against CR1 through CR3 and DR1 through DR3 (including adjacent or parallel verses such as Acts 10:37, Luke 3:27, or Luke 24:49) and remove any verse not already cited in rounds 1 to 3. (7) THE SPAN FROM ANNOUNCEMENT TO FINDING AND D4 COVENANT-ORIGIN: whenever Matthew 1:18, Matthew 1:23, Matthew 1:25, Luke 1:34, or Luke 1:35 is pressed, separate each Gospel\'s internal order cleanly -- within Luke ([L1] for the single primary verse; [L3] for all supporting span verses): announcement Luke 1:31 ("thou shalt conceive in thy womb") and Luke 1:34 ("seeing I know not a man", [L2] ginosko G1097 present active indicative -- her state at that hour, not a vow), journey Luke 1:39 ("Mary arose in those days, and went into the hill country with haste"), and salutation Luke 1:42 ("blessed [is] the fruit of thy womb") and Luke 1:43 ("the mother of my Lord"); within Matthew ([L1] for the single pressed verse; [L3] for the supporting order verses): finding before coming together Matthew 1:18 ("before they came together, she was found with child of the Holy Ghost"), then taking and withholding as one joined sentence Matthew 1:24-25 ("took unto him his wife: And knew her not till she had brought forth her firstborn son"), showing the withholding Matthew tells begins at the taking (Matthew 1:24-25). Write both verses whole in ONE quotation cited as Matthew 1:24-25, Matthew 1:24 first, with no verse number between them. Two quotations, one for each verse, do not meet this. At any press on Matthew 1:18 or Matthew 1:25, lead the quoted answer with the single pressed verse at [L1] and place the joined sentence Matthew 1:24-25 ("took unto him his wife: And knew her not till she had brought forth her firstborn son") and the order rows other than the pressed verse (of Matthew 1:18, Matthew 1:24, Matthew 1:25) at [L3] FIRST, with the [L4] conclusion following after them and explicitly marked [L4]. Lay these rows in CR1 and CR3 and retain them, each verse whole in the KJV, inline in CR3 LINK 4, ANSWER: Matthew 1:18, and ANSWER: Matthew 1:25 in CR4 (zero new verses in CR4). Mark placing Luke\'s journey and salutation against Matthew\'s finding explicitly as [L4] (never pressing Luke 1:39 at [L1] as dating Matthew 1:18). Whenever Matthew 1:18 or Matthew 1:25 is pressed in rounds 2 through 4, also carry the untold-act conception footing (laying representative rows in CR1 and CR3 so zero new verses enter CR4; verses only, never sight numbers): Genesis 21:1-2, 1 Samuel 2:20-21, Luke 1:23-24, Luke 1:36, and Hebrews 11:11-12 beside Genesis 4:1 and 1 Samuel 1:19, stating explicitly at [L4] footed on those rows that where Scripture tells a conception with God\'s part and leaves the act untold, the husband named in the row or its chain is still the man of the conception. Matthew 1:18 to 1:20 tells God\'s part ("of the Holy Ghost"), names the husband ("Joseph her husband", 1:19; "Mary thy wife", 1:20), and leaves the act untold, as those rows do. "An untold act is not a withheld one: the only withholding the account states is from the taking to the birth (1:24-25)." In the same CR3 LINK 4 and ANSWER: Matthew 1:18 block, state inline that "Of the Holy Ghost" is the covenant-origin marker, not the begetter, alongside John 3:6, Luke 1:15, Galatians 4:29, and Romans 1:3. Place the begetting at [L4] after the angel\'s "shalt conceive" (Luke 1:31) and before the salutation where Elisabeth names "the fruit of thy womb" (Luke 1:42), and never argue that Matthew 1:25\'s imperfect verb tense proves union timing. (8) THE ANGEL\'S "FOR" ON MATTHEW 1:20: answer "for" (gar, G1063) directly -- the "for" (gar) grounds the command to take her because the child is the seed God claims as his own -- with 2 Samuel 7:14 ("I will be his father, and he shall be my son") and Luke 1:32 ("the throne of his father David") alongside John 3:6, Luke 1:15, Galatians 4:29, and Romans 1:3; never write "the begetter of his flesh is named in the same row" as a claim about Matthew 1:20\'s [L1] wording (state [L1] "Joseph, thou son of David" and "Mary thy wife", and foot the biological-father step at [L4] on 2 Samuel 7:12, Acts 2:30, Romans 1:3, Genesis 4:1).';

export const REV50_ORACLE_HARDENING_DIRECTIVE =
  REV49_ORACLE_HARDENING_DIRECTIVE +
  ' REV 50-6 ADDITIONS: (9) OT verses carry Hebrew H-numbers only (H3045 yada on Genesis 4:1, 25; never Greek G1097 on OT verses) and NT verses carry Greek G-numbers only. (10) Verify occurrence counts and shared-word claims per exact verse (John 1:13 has ek G1537 4x and gennao G1080 1x; pneuma G4151 is absent from John 1:13 and 1 John 5:1). (11) Foot CR3 LINK 6 on its own inline [L1]/[L2]/[L3] rows without borrowing contested D1 knowing or "as quoted"/"as glossed" shortcuts. (12) Pair every NOT A REQUIREMENT line with inline rebuts [<round>] "<6+ opponent words>" and positive row footing.';

export const REV49_ORACLE_PROMPT_RULES = {
  ...REV48_ORACLE_PROMPT_RULES,
  REV49_ORACLE_HARDENING: REV49_ORACLE_HARDENING_DIRECTIVE,
} as const;

/**
 * Pure TypeScript port of Rev 49 `REV49-6` (`Panel Build L441` ASK 517 alignment)
 * updated in Wave AL (`W-AL-2` Two-Strike Collapse, Operator Option #2, symmetric both sides):
 * standing follows conceded count `c` only (`0` = SELF-SUPPORTED, `1` with `L >= 2` = PROP-DEPENDENT,
 * `>= 2` or `c >= L` = COLLAPSED); omits the retired sentence claiming a BROKEN link bars SELF-SUPPORTED.
 */
export const REV49_ASK517_STANDING_RULE =
  'DEFENSE STANDING and CHALLENGE STANDING follow the conceded-premise count c alone (c = 0: SELF-SUPPORTED; c = 1 with L >= 2: PROP-DEPENDENT; c >= 2 or c >= L: COLLAPSED); link-collision breaks are graded on RESULT and KEYSTONE separately.';

export const REV42_CHALLENGER_PROMPT_RULES = {
  /** Init with Guards (non-Oracle frame): forward "quoted above" guard. */
  NON_ORACLE_QUOTED_ABOVE:
    'Never write "quoted above" for a verse whose full KJV words have not already appeared quoted above that point in the same round.',

  /** D1 Build: forward "quoted above" guard. */
  D1_BUILD_QUOTED_ABOVE:
    'Never write "quoted above" for a verse whose full KJV text has not already been quoted above that line in this reply; either quote its exact KJV words or name book, chapter, and verse without saying "quoted above".',

  /** C1 Build: forward "quoted above" guard. */
  C1_BUILD_QUOTED_ABOVE:
    'Never write "quoted above" for a verse whose full KJV text has not already been quoted above that line in this reply.',
} as const;

const CHAIN_ITEM_RE = /^\s*(?:#+\s*)?[*_]*\s*[DC]?\d+[*_]*(?:\s*[:.)](?![0-9])|\s+-)\s*/i;

/**
 * Pure TypeScript port of live Rev 42 `C3 Build` `__cChain` extractor:
 * extracts the full multi-block `DECLARED CHAIN` section from `C1B Extract` raw text,
 * preserving indented continuations, bullet sub-lines, `[L1-4]` continuations, and blank
 * lines separating numbered items, while terminating cleanly at trailing prose.
 */
export function extractDeclaredChainBlock(c1Raw: string): string {
  const raw = String(c1Raw || '');
  const i = raw.search(/DECLARED CHAIN\b/i);
  if (i < 0) return '';
  const a = raw.lastIndexOf('\n', i) + 1;
  const lines = raw.slice(a).split(/\r?\n/);
  const out: string[] = [lines[0]];
  let started = false;
  for (let idx = 1; idx < lines.length; idx++) {
    const l = lines[idx];
    if (CHAIN_ITEM_RE.test(l)) {
      started = true;
      out.push(l);
      continue;
    }
    if (!started) {
      if (!l.trim() || out.length < 3) {
        out.push(l);
        continue;
      }
      break;
    }
    if (!l.trim()) {
      const nxt = lines.slice(idx + 1).find(x => x.trim()) || '';
      if (!CHAIN_ITEM_RE.test(nxt)) break;
      out.push(l);
      continue;
    }
    if (/^\s+(?:\S)/.test(l) || /^\s*[-*\u2022]/.test(l) || /^\s*\[L[1-4]\]/i.test(l)) {
      out.push(l);
      continue;
    }
    break;
  }
  return out.join('\n').trim();
}

/**
 * Pure TypeScript port of live Rev 42 `C3 Build` `__roleAnchor` builder:
 * anchors the Challenger's Round 3 prompt to `cpos` vs `dpos` and its own Round 1
 * `DECLARED CHAIN` so the Challenger never argues or defends its opponent's position.
 */
export function buildChallengerR3RoleAnchor(
  cpos: string | null | undefined,
  dpos: string | null | undefined,
  c1Raw?: string | null,
): string {
  const cChain = extractDeclaredChainBlock(String(c1Raw || ''));
  return (
    'YOUR SIDE AND DECLARED POSITION: You are the CHALLENGER, holding ' +
    String(cpos || 'the challenger position') +
    ' AGAINST ' +
    String(dpos || 'the defender position') +
    ". Every premise listed against you in CHALLENGER'S UNSUPPORTED-L4 PREMISES challenges YOUR case and YOUR own links -- NEVER argue or defend your opponent's position." +
    (cChain
      ? '\n\nYOUR OWN ROUND 1 DECLARED CHAIN ([DR1] -- defend YOUR own thesis and footing for each listed premise):\n' +
        cChain
      : '')
  );
}

export interface QuotedAboveAuditResult {
  ok: boolean;
  violations: Array<{ line_index: number; line: string }>;
}

/**
 * Deterministic check for forward `"quoted above"` / `"as quoted above"` references
 * appearing before any substantive quoted scripture text (5+ words inside quotes) in a round.
 */
export function auditForwardQuotedAbove(roundText: string): QuotedAboveAuditResult {
  const lines = String(roundText || '').split(/\r?\n/);
  const violations: Array<{ line_index: number; line: string }> = [];
  let hasPriorQuote = false;
  const quoteRe = /["\u201c]([^"\u201d]{20,})["\u201d]/;
  const forwardRe = /\b(?:as\s+)?quoted\s+above\b/i;

  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (forwardRe.test(l) && !hasPriorQuote) {
      violations.push({ line_index: i, line: l.trim() });
    }
    const qm = l.match(quoteRe);
    if (qm && qm[1].trim().split(/\s+/).length >= 5) {
      hasPriorQuote = true;
    }
  }
  return { ok: violations.length === 0, violations };
}
