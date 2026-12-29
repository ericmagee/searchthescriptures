/** A refusal of an answer that quotes two lower layers reads them together first, then points at the words of the step that they do not reach; each side has its own text and its own setting (Walls 21157, 21158 B, 21161). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { applyP5ResponseUpdates, parseP5ResponseReply, refusalFormOf, refusalsWithoutForm, resolveBadTestimonyPrompts } from '../core/bad_testimony_dashboard.ts';
import { refusalSendBackText, withItemsGivenAgain } from '../core/refused_answer.ts';
import { ANSWER_READ_TOGETHER_DEFENDER } from '../prompts/answer_read_together_defender.ts';
import { ANSWER_READ_TOGETHER_CHALLENGER } from '../prompts/answer_read_together_challenger.ts';

process.env.REFUSED_ANSWER_NAMES_LAYER_ENABLED = 'true';
process.env.REFUSED_ANSWER_KEPT_ENABLED = 'true';
// The ground of the refusal has its own settings and stands in phase331.
for (const side of ['DEFENDER', 'CHALLENGER']) process.env[`ANSWER_GROUND_${side}_ENABLED`] = 'false';
const WORDS = { DEFENDER: ANSWER_READ_TOGETHER_DEFENDER, CHALLENGER: ANSWER_READ_TOGETHER_CHALLENGER };
const NAME = { DEFENDER: 'ANSWER_READ_TOGETHER_DEFENDER_ENABLED', CHALLENGER: 'ANSWER_READ_TOGETHER_CHALLENGER_ENABLED' };
type Side = keyof typeof WORDS;
const on = (...sides: Side[]): void => { for (const s of ['DEFENDER', 'CHALLENGER'] as const) process.env[NAME[s]] = sides.includes(s) ? 'true' : 'false'; };

const LINE = 'I infer that the servant went out before the feast.';
const ROWS = '[L1] Genesis 24:10: "And the servant took ten camels, and departed"\n\n[L2] ebed (H5650), servant\n\n[L3] Genesis 24:54: "And they did eat and drink, he and the men that [were] with him"';
const LAYERS = { l1: 'Genesis 24:10: "And the servant took ten camels"', l2: 'ebed (H5650), servant', l3: 'Genesis 24:54: "And they did eat and drink"', l4: 'The step does not follow.', links: { l1: 'a', l2: 'b', l3: 'c' } };
const fails = { layer: 'Genesis 24:54', words: 'they did eat and drink' };
const together = 'Genesis 24:10 and Genesis 24:54 together give a departure and then a meal.';
const unreached = 'before the feast';

for (const [side, p, other] of [['DEFENDER', 'CR', 'CHALLENGER'], ['CHALLENGER', 'DR', 'DEFENDER']] as const) {
  const reply = (rows = ROWS): string => `Entry 6: "${LINE}"\n\n**ANSWERED.**\n\n${rows}\n\n[L4] The rows together give it.`;
  const entry = (over = {}): any => ({ num: 6, side, round: `${p}1`, entered_after_round: 2, line_pos_in_round: 0, link_id: null, quote: LINE, class: 'CLASS 1', card: { establishment: 'x' }, status: 'OPEN', count: 1, laid_in_rounds: [`${p}1`], laid_quotes: [LINE], ...over });
  const says = (over = {}): any => ({ num: 6, laid_again: 'NO', laid_quote: null, response: 'NONE', layers_round: null, response_quote: null, carries: 'NOT CARRIED', why: 'No row states it.', layers: LAYERS, fails, ...over });
  const rounds = (text = reply()): Record<string, string> => ({ [`${p}1`]: `${LINE}\nMy answer is yes, he is the son.`, [`${p}2`]: 'Second.', [`${p}3`]: text });
  const form = (over = {}, text?: string): string => refusalFormOf(says(over), entry(), 3, rounds(text));

  test(`P329-1 ${side}: with the setting of its side the refusal needs both fields; with only the other side's setting nothing changes`, () => {
    on(other);
    assert.equal(form(), 'GIVEN');
    on(side);
    assert.equal(form(), 'NOT READ TOGETHER');
    assert.equal(form({ together }), 'NOT READ TOGETHER');
    assert.equal(form({ unreached }), 'NOT READ TOGETHER');
    assert.equal(form({ together, unreached }), 'GIVEN');
    assert.equal(form({ together, unreached, fails: null }), 'MISSING', '`fails` stays needed');
  });

  test(`P329-2 ${side}: \`together\` names two different layers that the answer quotes`, () => {
    on(side);
    for (const t of ['Genesis 24:10 with the servant (H5650) gives a going out.', 'H5650 and Genesis 24:54 give a meal of a servant.', '[L1] and [L3] give a going out and a meal.'])
      assert.equal(form({ together: t, unreached }), 'GIVEN', t);
    for (const t of ['', 'none', 'NOT LAID', 'The rows give a meal.', 'Genesis 24:54 does not state it.', 'Genesis 24:54 and again Genesis 24:54 do not state it.', 'Genesis 24:54 and Genesis 24:61 do not state it.', 'Genesis 24:54 and Matthew 1:16 do not state it.', 'Genesis 24:54 and H1.'])
      assert.equal(form({ together: t, unreached }), 'NOT READ TOGETHER', t);
  });

  test(`P329-3 ${side}: \`unreached\` is copied from the charged line, not from the rows and not one small word`, () => {
    on(side);
    for (const u of ['before the feast', '"before the feast"', 'the servant ... before the feast', 'before', ['went out', 'before the feast']]) assert.equal(form({ together, unreached: u }), 'GIVEN', String(u));
    for (const u of ['', 'null', 'none', 'the', '...', 'they did eat and drink', 'My answer is yes', 'after the feast', 7, {}]) assert.equal(form({ together, unreached: u }), 'NOT READ TOGETHER', String(u));
  });

  test(`P329-4 ${side}: an answer that quotes fewer than two layers asks for neither field; OWN ANSWER with two layers does`, () => {
    on(side);
    const notShown = { layer: 'NOT SHOWN', words: 'the servant went out before the feast' };
    for (const rows of ['[L1] Genesis 24:10: "And the servant took ten camels, and departed"\n[L2] NOT LAID', '[L1] Genesis 24:10: "And the servant took ten camels, and departed"\n[L3] Genesis 24:10: "and departed"'])
      assert.equal(form({ fails: notShown }, reply(rows)), 'GIVEN', rows);
    const own = { layer: 'OWN ANSWER', words: 'My answer is yes, he is the son' };
    assert.equal(form({ fails: own }), 'NOT READ TOGETHER');
    assert.equal(form({ fails: own, together, unreached }), 'GIVEN');
    assert.equal(form({ response: 'WITHDRAWN', fails: null }), 'NOT NEEDED');
  });

  test(`P329-5 ${side}: after the return a refusal without the fields counts nothing; one with them keeps the entry`, () => {
    on(side);
    const read = (a: any, b: any): any => applyP5ResponseUpdates([entry()], [a], [b], 3, rounds())[0];
    assert.deepEqual([read(says(), says()).status, read(says(), says()).count], ['DISPUTED', 0]);
    const kept = read(says({ together, unreached }), says());
    assert.deepEqual([kept.status, kept.count], ['OPEN', 1]);
    on();
    assert.deepEqual([read(says(), says()).status, read(says(), says()).count], ['OPEN', 1], 'without the setting as before');
  });

  test(`P329-6 ${side}: the page and the return hold the words of this side alone`, () => {
    on();
    const page = (): string => String(resolveBadTestimonyPrompts({} as any).prompts.responseP5Prompt);
    const before = page();
    on(side);
    const now = page();
    assert.equal(now.split(WORDS[side]).length, 2);
    assert.ok(!now.includes(WORDS[other]) && !now.includes(`an answer of the ${other}`));
    assert.match(now, /"together":"<[^>]*>","unreached":"<[^>]*>","why":"</);
    assert.ok(now.indexOf(WORDS[side]) < now.lastIndexOf('Return strict JSON'));
    // Taken out again, the page is the one before, letter for letter.
    assert.equal(now.replace(`${WORDS[side]}\n`, '').replace(/"together":"<[^>]*>","unreached":"<[^>]*>",/, ''), before);
    const back = refusalSendBackText(refusalsWithoutForm({ items: [says()] }, [entry()], 3, rounds()));
    assert.match(back, /without `together`, `unreached` in its form: 6\./);
    const missing = (over: object): string => refusalSendBackText(refusalsWithoutForm({ items: [says(over)] }, [entry()], 3, rounds())).split(':')[0];
    assert.match(missing({ together }), /without `unreached` in its form$/);
    assert.match(missing({ unreached, fails: null }), /without `fails`, `together` in its form$/);
    assert.ok(back.includes(WORDS[side]) && !back.includes(WORDS[other]) && back.includes('"together":"<'));
    on(other);
    assert.ok(!refusalSendBackText([{ num: 6, form: 'MISSING', side }]).includes('together`'));
  });

  test(`P329-7 ${side}: the fields come through the reader's reply; a changed decision drops them, the same decision keeps what the return leaves blank`, () => {
    on(side);
    const item = parseP5ResponseReply({ items: [says({ together, unreached })] })[0] as any;
    assert.deepEqual([item.together, item.unreached], [together, unreached]);
    const first = { items: [says({ together })] };
    const flipped = withItemsGivenAgain(first, { items: [{ num: 6, response: 'ANSWERED', carries: 'both rows lead there', layers: LAYERS }] }, [6], () => true).items as any[];
    assert.deepEqual([flipped[0].together, flipped[0].unreached], [undefined, undefined]);
    const same = withItemsGivenAgain(first, { items: [{ num: 6, unreached }] }, [6], () => true).items as any[];
    assert.deepEqual([same[0].together, same[0].unreached], [together, unreached]);
    assert.equal(refusalFormOf(same[0], entry(), 3, rounds()), 'GIVEN');
  });

  test(`P329-8 ${side}: rows laid without layer marks are read as layers with the setting of this side, and only then`, () => {
    const bare = `The entered line is "${LINE}" **ANSWERED.** Those rows lead to it:\n\n1. [${p}1] laid Genesis 24:10 "And the servant took ten camels, and departed" and Genesis 24:54 "And they did eat and drink, he and the men that [were] with him"\n\nIt is the [L4] drawn from them together.`;
    on(other);
    assert.equal(form({ fails: null }, bare), 'NOT NEEDED');
    on(side);
    assert.equal(form({}, bare), 'NOT READ TOGETHER');
    assert.equal(form({ together, unreached }, bare), 'GIVEN');
    assert.equal(form({ fails: null, together, unreached }, bare), 'MISSING');
    const one = bare.replace(/ and Genesis 24:54 "[^"]*"/, '');
    assert.equal(form({ fails: { layer: 'NOT SHOWN', words: 'the servant went out before the feast' } }, one), 'GIVEN', 'one verse alone');
    const twice = one.replace('and departed"', 'and departed" and again Genesis 24:10 "and departed"');
    assert.equal(form({ fails: { layer: 'NOT SHOWN', words: 'the servant went out before the feast' } }, twice), 'GIVEN', 'one verse twice');
  });

  test(`P329-9 ${side}: a numbered book keeps its number, and any two quoted rows may be named together (Wall 21180)`, () => {
    on(side);
    const V = { a: '2 Samuel 7:12 "I will set up thy seed after thee, which shall proceed out of thy bowels"', b: 'Genesis 4:1 "And Adam knew Eve his wife; and she conceived"', c: '1 John 5:6 "This is he that came by water and blood"', d: 'Song of Solomon 1:1 "The song of songs, which [is] Solomon\'s"' };
    const list = (...rows: string[]): string => `The entered line is "${LINE}" **ANSWERED.** The [L4] rests on these:\n\n${rows.map((r, i) => `${i + 1}. [${p}1] laid ${r}`).join('\n')}`;
    const all = list(`${V.a} and ${V.b}`, V.c, V.d);
    const own = { layer: '2 Samuel 7:12', words: 'which shall proceed out of thy bowels' };
    assert.equal(form({ fails: own }, all), 'NOT READ TOGETHER');
    assert.equal(form({ fails: { layer: 'NOT SHOWN', words: 'the servant went out before the feast' } }, all), 'TWO LAYERS SHOWN');
    for (const [x, y] of [['2 Samuel 7:12', 'Genesis 4:1'], ['Genesis 4:1', '1 John 5:6'], ['1 John 5:6', 'Song of Solomon 1:1']])
      assert.equal(form({ fails: own, together: `${x} and ${y} together give a seed and a knowing.`, unreached }, all), 'GIVEN', `${x}, ${y}`);
    for (const t of ['2 Samuel 7:12 does not state it.', '1 John 5:6 and John 5:6 do not state it.', 'Genesis 4:1 and Genesis 4:1 do not state it.'])
      assert.equal(form({ fails: own, together: t, unreached }, all), 'NOT READ TOGETHER', t);
    // Marked rows: two verses of Layer 3 are two rows; one word named twice is one.
    const marked = reply('[L1] Genesis 24:10: "And the servant took ten camels, and departed"\n[L2] ebed (H5650): "servant"; "bondman"\n[L3] Genesis 24:54: "And they did eat and drink"\n[L3] Genesis 24:61: "and the servant took Rebekah, and went his way"');
    assert.equal(form({ together: 'Genesis 24:54 and Genesis 24:61 together give a meal and a going.', unreached }, marked), 'GIVEN');
    for (const t of ['H5650, and H5650 again, do not state it.', 'The [L3] rows do not state it.', '[L3] Genesis 24:54 does not state it.']) assert.equal(form({ together: t, unreached }, marked), 'NOT READ TOGETHER', t);
  });
}
