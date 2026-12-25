/** Every answer of a judge to the bad testimony report shows the four layers (operator, 18:29 and 19:02 CST 12-24). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  REPORT_ANSWER_LAYERS_RULE,
  formatAcknowledgmentTranscriptSection,
  resolveBadTestimonyDashboardConfig,
  validateJudgeAcknowledgment,
  type BadTestimonyDashboardState,
} from '../core/bad_testimony_dashboard.ts';
import { parseAcknowledgmentArray } from '../core/verdict_ledger.ts';
import { buildPhase2A1RuleText, buildPhase2JudgeCall1Messages, formatPhase2Call1AckDefectLine } from '../prompts/panel_prompts.ts';

const SW = 'JUDGES_REPORT_ANSWER_LAYERS_ENABLED';
function on<T>(fn: () => T, value = 'true'): T {
  const names = [SW, 'FOUR_LAYERS_REQUIRED_ENABLED'];
  const prev = names.map(n => process.env[n]);
  for (const n of names) process.env[n] = value;
  try {
    return fn();
  } finally {
    names.forEach((n, i) => (prev[i] === undefined ? delete process.env[n] : (process.env[n] = prev[i])));
  }
}

const ACTS = 'Acts 2:30 "Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';
const LUKE = 'Luke 1:35 "And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God."';
const ROMANS = 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"';
const rounds = { CR1: `[L1] ${ACTS}`, DR1: `[L1] ${LUKE}`, CR2: `[L3] ${ROMANS}`, DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' };
const entry = (side: 'DEFENDER' | 'CHALLENGER', first: number, round: string) => ({
  side,
  keystone_id: side === 'DEFENDER' ? 'D3' : 'C3',
  keystone_num: first,
  keystone_round: round,
  keystone_line: 'The keystone.',
  grants: [{ num: first + 1, quote: `[${round}] I grant the point.` }],
  other_side_called_grants: [],
  later_restated_keystone_lines: [{ num: first + 2, line: `[${round}] The keystone again.` }],
  opponent_contradiction_charges: [],
  other_link_charges: [],
});
const dash = {
  config: resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true }),
  keystone_grants_entries: [entry('DEFENDER', 1, 'CR1'), entry('CHALLENGER', 4, 'DR1')],
} as unknown as BadTestimonyDashboardState;

const layers = (l1: string, l4: string) => ({
  l1,
  l2: 'karpos (G2590), fruit',
  l3: ROMANS,
  links: { l1: 'The verse gives the ground of the line.', l3: 'The verse gives the same ground.' },
  l4,
});
/** Line 2 is under the Defender's keystone, line 5 under the Challenger's. */
const SIDES: Array<[number, string]> = [[2, ACTS], [5, LUKE]];
const good = () =>
  [2, 3, 5, 6].map(num => ({ num, against: 'NO', layers: layers(num < 4 ? ACTS : LUKE, `The line does not speak against the keystone, ground ${num}.`) }));
const check = (list: unknown[]) => validateJudgeAcknowledgment(parseAcknowledgmentArray(list), dash, undefined, undefined, rounds);
const change = (num: number, to: Record<string, unknown>) => good().map(e => (e.num === num ? { num, against: 'NO', ...to } : e));

test('RA-1: every answer with its layers passes, NO on every line included; the reason alone goes back, on both sides', () => {
  on(() => {
    assert.deepEqual(check(good()).defects, []);
    for (const [num] of SIDES) {
      const d = check(change(num, { reason: 'It does not.' })).defects;
      assert.deepEqual(d.map(x => [x.num, x.code]), [[num, 'MISSING_REASON']]);
      assert.equal(formatPhase2Call1AckDefectLine(d[0]), `Line ${num}: ${REPORT_ANSWER_LAYERS_RULE} Left blank: l1, l2, l3, l4.`);
    }
  });
});

test('RA-2: a blank layer, one link only, words in place of the verse, and a verse nowhere in the record go back, on both sides', () => {
  on(() => {
    for (const [num, verse] of SIDES) {
      const l = layers(verse, 'The line does not speak against it.');
      const wrong: Array<Record<string, unknown>> = [
        { ...l, l2: '' },
        { ...l, l2: 'NOT LAID' },
        { ...l, l2: 'not applicable' },
        { ...l, l3: verse },
        { ...l, l3: '' },
        { ...l, l4: '' },
        { ...l, links: { l1: 'The verse gives the ground of the line.' } },
        { ...l, l1: 'NO VERSE' },
        { ...l, l1: 'NO VERSE [CR1] "I grant the point."' },
        { ...l, l1: 'Genesis 4:1 "And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD."' },
      ];
      for (const w of wrong) assert.deepEqual(check(change(num, { layers: w })).defects.map(x => [x.num, x.code]), [[num, 'MISSING_REASON']], JSON.stringify(w));
      assert.deepEqual(check(change(num, { layers: { ...l, l4: 'x '.repeat(121).trim() } })).defects.map(x => x.code), ['L4_TOO_LONG']);
    }
  });
});

test('RA-3: the same answer on two lines is marked; a YES changes nothing here; what is left out is printed by number', () => {
  on(() => {
    const same = good().map(e => ({ ...e, layers: { ...e.layers, l4: 'The line does not speak against it.' } }));
    assert.deepEqual(check(same).same_reason_nums, [2, 3, 5, 6]);
    assert.deepEqual(check(good().map(e => ({ ...e, against: 'YES' }))).defects, []);
    const page = formatAcknowledgmentTranscriptSection('SEAT', parseAcknowledgmentArray(change(5, { reason: 'It does not.' }))!);
    assert.match(page, /^LAYERS LEFT OUT \(SEAT\): lines 5\n/);
    assert.match(page, /2\. against=NO \| \[L1\] Acts 2:30 .* \| \[LINKS\] L1: The verse .* L3: The verse .* \| \[L4\] /);
    assert.doesNotMatch(formatAcknowledgmentTranscriptSection('SEAT', parseAcknowledgmentArray(good())!), /LEFT OUT/);
  });
});

test('RA-4: the request of a judge asks for the layers on every entry, and nowhere for a bare reason; the reviewer too', () => {
  const text = () =>
    buildPhase2JudgeCall1Messages(
      { topic: 'T', rounds } as never,
      { links: [], pressed_verses: [], collisions: [] } as never,
      { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true },
    )[0].content;
  on(() => {
    assert.ok(text().includes(REPORT_ANSWER_LAYERS_RULE));
    assert.ok(buildPhase2A1RuleText('final_oversight').includes(REPORT_ANSWER_LAYERS_RULE));
    assert.ok(text().includes('every entry of THE ACKNOWLEDGMENT, and every entry of THE ANSWER TO A CONCEDE always carry `layers`'));
    assert.doesNotMatch(text(), /Every other entry gives `reason`|"against":"YES\|NO","reason"|MAX in THE ACKNOWLEDGMENT is 160/);
    assert.match(text(), /\{"num":2,"against":"YES\|NO","layers":\{"l1":.*?"links":\{/);
  });
  on(() => {
    assert.ok(!text().includes(REPORT_ANSWER_LAYERS_RULE));
    assert.match(text(), /\{"num":2,"against":"YES\|NO","reason":"\.\.\."\}/);
  }, 'false');
});
