/**
 * THE CHALLENGER'S OWN CHECK ON A "MISSES" (Walls 20934 D, 20935 C, 20936 C, 20937, 20939). A "MISSES" on a press laid on a Challenger
 * link fails that link only where it shows its ground: words of the press that no answer takes up, an answer withdrawn, or an
 * answer without its layers. A ground that is not shown is asked for once; then the grade stands on the sheet and fails no link.
 * The Defender has its own check in its own file: nothing here is read for a Defender link.
 */
import { missedPressFailsChallengerLinkEnabled, pressOfChallengerCheck } from './missed_press_challenger.ts';
import { answerWordsStand } from './grant_footing.ts';
import { linkOfItsSide, rowsNotNamed, sentencesThatHold, wholeSide, wordsStandIn } from './miss_ground.ts';
import { CHALLENGER_MISS_GROUND_SWITCH, missGroundSwitchOn, pressNotOnLink, type GroundNotShown, type MissGround } from './miss_ground_field.ts';
import { undecidedPressesFinalEnabled } from './undecided_switch.ts';
import type { LedgerSide, PressOnLink } from './verdict_ledger.ts';

type Rounds = Record<string, string | null | undefined>;
export const challengerMissGroundOn = (env?: Record<string, string | undefined>): boolean =>
  missGroundSwitchOn(CHALLENGER_MISS_GROUND_SWITCH, env) && missedPressFailsChallengerLinkEnabled(env) && undecidedPressesFinalEnabled(env) && missGroundSwitchOn('DECISION_STATEMENTS_ENABLED', env);

/**
 * What follows where a line that answered the press was taken back to cure an entry of bad testimony. The operator decides it (Walls 20948 B,
 * 20950 D, 20960 B); this is the reading put to him (20952 A 2). It ends with one space and can be exchanged with no other word touched.
 */
const CURE_WORDS =
  'A line taken back to cure an entry of bad testimony concedes nothing by itself. The press is weighed on the answers that still stand; where none of them takes up its point, that press is NOT TAKEN UP. ';

/** What the judges, the Central Enforcer and Final Oversight read (Walls 20939 B, 20940 A, 20941 B, 20942 C, 20943 B, 20944 B). */
export const CHALLENGER_MISS_GROUND_WORDS =
  'GROUND OF A "MISSES" ON A CHALLENGER LINK, given in `miss_ground`. First, `link_words`: quote the words of the Challenger link that the press speaks to, by the meaning that the Defender shows for the verse; where it speaks to none of them, write NONE, and say in `statement`, from the four layers, why it does not; that press then fails nothing there. Then one of three grounds. ' +
  '(a) NOT TAKEN UP: `press_words` quotes the words of the press that state its point, which no sentence of any answer of the Challenger on that link speaks to. "UNANSWERED" is given where the Challenger wrote no answer to that verse in any round; (a), where an answer stands and does not take up the point. ' +
  '(b) WITHDRAWN: `answer_words` quotes the sentence of the Challenger that took them up, and `withdrawal` the words by which the Challenger gave up that sentence, or the step it rests on, and no chain for that step was laid in its place. A grant of what the verse says is no withdrawal. ' + CURE_WORDS +
  '(c) NOT FOOTED: `answer_words` quotes the inference of the answer that takes up the words, where fewer than two of the lower layers, with the link from each to the inference, are shown for it in any answer of the Challenger on that link; `not_shown` names what is not shown. "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference." An answer that lays a verse and draws no inference does not fall by (c). A fact the answer claims without footing (Commitment 8) falls here when (c) is met in full; `not_shown` names the fact. ' +
  'Weigh every answer of the Challenger to that verse, in each round and in the close; `rows_answered` names each verse laid there. An answer that takes up the words, and to which none of the three grounds applies, is graded "MEETS", though you find it weak: whether the link agrees with the verse is decided at its COLLISION.';

export interface PressOnChallenger { id: string; verse: string; means?: string; link?: string; link_verses?: string[] }

/** What the ground of a "MISSES" on a Challenger link does not show, each in words that the judge can act on. Empty: the ground is shown. */
export function challengerMissGroundLacks(ground: MissGround | undefined, press: PressOnChallenger, rounds: Rounds): string[] {
  if (!ground || !['NOT TAKEN UP', 'WITHDRAWN', 'NOT FOOTED'].includes(ground.case)) {
    return ['`miss_ground` names none of its three grounds: NOT TAKEN UP, WITHDRAWN, NOT FOOTED'];
  }
  const lacks: string[] = [];
  const own = wholeSide(rounds, 'CHALLENGER');
  // Words of another link, or of an answer, are not the words of this link.
  const link = linkOfItsSide(rounds, 'CHALLENGER', press.link);
  if (!wordsStandIn(ground.link_words, link.text || own, 'CHALLENGER')) {
    lacks.push(`the words given as \`link_words\` ("${ground.link_words || ''}") do not stand ${link.claim ? `in ${press.link}, which reads: "${link.claim}"` : 'in the rounds of the Challenger'}`);
  }
  const answerStands = answerWordsStand(ground.answer_words, own, rounds, 'CHALLENGER');
  if (ground.case === 'NOT TAKEN UP') {
    const words = ground.press_words || '';
    if (!wordsStandIn(words, press.means, 'CHALLENGER')) {
      lacks.push(`the words given as \`press_words\` ("${words}") do not stand where the press says what the verse means`);
    } else {
      const held = sentencesThatHold(words, rounds, 'CHALLENGER', press.link_verses?.length ? press.link_verses : [press.verse]);
      // Only the sentence itself, quoted, shows that the judge has read it: words from another place do not stand for it.
      if (held.length > 0 && !held.some(h => wordsStandIn(ground.answer_words, h.line, 'CHALLENGER'))) lacks.push(`these words stand in the Challenger's answer in ROUND ${held[0].round}: "${held[0].sentence}". Where that sentence only repeats them, quote it in \`answer_words\``);
    }
  } else {
    if (!answerStands) lacks.push('the words given as `answer_words` do not stand in the rounds of the Challenger');
    if (ground.case === 'WITHDRAWN' && !wordsStandIn(ground.withdrawal, own, 'CHALLENGER')) lacks.push('the words given as `withdrawal` do not stand in the rounds of the Challenger');
    if (ground.case === 'NOT FOOTED' && !ground.not_shown) lacks.push('`not_shown` names no layer and no link that is not shown');
  }
  const rows = rowsNotNamed(ground.rows, rounds, 'CHALLENGER', press.verse);
  if (rows.length > 0) lacks.push(`\`rows_answered\` does not name these verses, which the Challenger laid in its answers to ${press.verse}: ${rows.join(', ')}`);
  return lacks;
}

export const challengerMissGroundLine = (id: string, verse: string, lacks: readonly string[]): string =>
  `ANSWER CHECK ${id}, ${verse}, on a Challenger link, is graded "MISSES", and its ground is not shown: ${lacks.join('; ')}. Give this answer check once more, whole, with its ground. This return asks for no particular grade.`;

interface MissedCheck { id: string; side: LedgerSide; verse: string; grade: string; layers?: { miss_ground?: MissGround }; not_entered_no_layers?: boolean }

/** Each "MISSES" on a Challenger link whose ground is not shown. */
export function challengerMissesWithoutGround(
  checks: readonly MissedCheck[] | null | undefined,
  presses: readonly PressOnLink[],
  rounds: Rounds,
  sameVerse: (a: string, b: string) => boolean,
): GroundNotShown[] {
  const out: GroundNotShown[] = [];
  for (const a of checks || []) {
    if (!a || a.side !== 'CHALLENGER' || a.grade !== 'MISSES' || a.not_entered_no_layers) continue;
    const press = pressOfChallengerCheck(a, presses, sameVerse);
    if (!press) continue;
    if (pressNotOnLink(a.layers?.miss_ground)) {
      out.push({ id: a.id, verse: press.verse, side: 'CHALLENGER', lacks: [], not_on_link: true });
      continue;
    }
    const link_verses = presses.filter(p => p.side === 'CHALLENGER' && p.link === press.link).map(p => p.verse);
    const lacks = challengerMissGroundLacks(a.layers?.miss_ground, { ...press, link_verses }, rounds);
    if (lacks.length > 0) out.push({ id: a.id, verse: press.verse, side: 'CHALLENGER', lacks });
  }
  return out;
}
