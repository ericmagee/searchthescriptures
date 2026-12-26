/**
 * Wall 18439 B and C (W1), from W3's search of the engine: the book's sentence on the steps stands directly before its
 * sentence on Layer 4 at each place where a seat's own decision is asked, and at no place that tests a debater's link;
 * a statement and a page name each missing layer. No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { formatJudgeExitInterviewSection } from '../core/exit_interview.ts';
import { fourLayersWords, LAYERS_STRUCTURE_RULE } from '../core/original_words.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM as RULE } from '../core/prompt_rules.ts';
import { applyTempLayerStatementReply, type VerdictLedger } from '../core/verdict_ledger.ts';
import { buildLayersSendBackPrompt } from '../core/readers_layers_rule.ts';
import { buildCentralEnforcerMessages, ENFORCER_FOUR_LAYER_CORE, JUDGE_FOUR_LAYER_CORE, PANEL_POSTURE_PROMPT } from '../prompts/panel_prompts.ts';

const SW = 'FOUR_LAYERS_REQUIRED_ENABLED';
function withSwitch(value: string, fn: () => void) {
  const prev = process.env[SW];
  process.env[SW] = value;
  try {
    fn();
  } finally {
    prev === undefined ? delete process.env[SW] : (process.env[SW] = prev);
  }
}
const steps = (t: string) => t.split(LAYERS_STRUCTURE_RULE).length - 1;

test('BS-1: a seat\'s own decision reads the book\'s sentence on the steps directly before the sentence on Layer 4, once', () => {
  assert.equal(
    LAYERS_STRUCTURE_RULE,
    'Each lower layer is a step, and no layer can be skipped or omitted: there is no Layer 2 without Layer 1, no Layer 3 without Layers 1 and 2, and no Layer 4 without all three.',
  );
  const own: Array<[string, string]> = [
    ['send-back', buildLayersSendBackPrompt(['D1'])],
    ['l4', `\`l4\`, your decision. ${RULE} L4 field length`],
    ['answer', `\`l4\`, your answer. ${RULE} L4 field length`],
    ['form', `(at most 6 verses MAX) | [L4] Inference: ${RULE} Layers 1 to 3`],
    ['close check', `(6 verses MAX); [L4] Inference: ${RULE} L4 field`],
    ['oversight question', `without importing any unstated scope or reading: "${RULE}"?`],
    ['oversight decisions', `(\`layers.l1\`..\`layers.l4\`; ${RULE}), or`],
    ['send-back of a grade', `Layers 1 to 3 are there only to justify Layer 4. ${RULE} The link is shown`],
  ];
  for (const [name, text] of own) {
    const t = fourLayersWords(text);
    assert.equal(steps(t), 1, name);
    assert.ok(t.includes(`${LAYERS_STRUCTURE_RULE} ${RULE}`), name);
    assert.equal(fourLayersWords(t), t, `${name}: a second pass changes nothing`);
  }
});

test('BS-2: no text that tests a debater\'s link, premise or press changes its test', () => {
  for (const text of [
    `(a) the [L4] fails this rule: "${RULE}"; or `,
    `- [L4] Inference: ${RULE} Layers 1 to 3 are there only`,
    `[L4] is my inference. ${RULE}`,
    `an [L4] floats only when it fails this rule: "${RULE}" That one test applies`,
  ]) assert.equal(fourLayersWords(text), text);
  assert.equal(steps(fourLayersWords(PANEL_POSTURE_PROMPT)), 0);
  assert.equal(steps(fourLayersWords(ENFORCER_FOUR_LAYER_CORE)), 0, 'the law at the head of a request names no side');
  assert.equal(steps(fourLayersWords(JUDGE_FOUR_LAYER_CORE)), 0);
  assert.equal(steps(fourLayersWords(`You are the assumption enforcer. A premise below | [L4] Inference: ${RULE}`)), 0);
  assert.equal(steps(fourLayersWords(`TASK 2, PRESS-CHECK. Each press | [L4] Inference: ${RULE}`)), 0);

  const rounds = { CR1: '[CR1]\nLINK 1: Romans 1:3 "x"', DR1: '[DR1]\nLINK 1: Matthew 1:18 "y"' };
  const checklist = { links: [], pressed_verses: [], collisions: [] } as any;
  for (const layersRule of ['false', 'true']) {
    const prev = process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED;
    process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = layersRule;
    try {
      const sys = buildCentralEnforcerMessages(rounds, checklist)[0].content;
      const line = (t: string) => t.split('\n').filter(l => l.startsWith('1. Test substantive 4-layer soundness'));
      assert.equal(line(sys).length, 1);
      // NOT LAID is an answer for its own `l2`, no part of the test of a debater's link (L5-3, Wall 19767 A).
      assert.equal(line(sys)[0].includes('or NOT LAID'), false);
      assert.equal(line(sys)[0].includes('as laid in the record or on the served sheet'), layersRule === 'true');
      const after = fourLayersWords(sys);
      assert.deepEqual(line(after), line(sys), `the test of a debater's link, layers rule ${layersRule}`);
      assert.equal(steps(after), layersRule === 'true' ? 1 : 0, 'beside its own `l4` only');
      assert.equal(fourLayersWords(after), after);
    } finally {
      prev === undefined ? delete process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED : (process.env.READERS_ENFORCERS_LAYERS_RULE_ENABLED = prev);
    }
  }
});

test('BS-3: a statement with one layer blank is flagged, and the layer is named', () => {
  const layers = {
    l1: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
    l2: 'karpos (G2590), fruit',
    l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
    links: { l1: 'The row names his loins.', l3: 'The row names the seed.' },
    l4: 'The link stands on the seed of David.',
  };
  const flags = (ly: any) => {
    const ledger = {
      links: [],
      answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Acts 2:30', grade: 'MEETS' }],
      collisions: [],
      weakest_links: {},
    } as unknown as VerdictLedger;
    const target = { id: 'V1', kind: 'answer_check', side: 'DEFENDER', verse: 'Acts 2:30', first_grade: 'MEETS', link_label: 'D1' } as any;
    const { report } = applyTempLayerStatementReply({
      seat: 'sol',
      ledger,
      targets: [target],
      targetVerses: ['Acts 2:30'],
      rounds: { CR1: '[CR1] The seed of David stands.' },
      rawReply: JSON.stringify({ statements: [{ id: 'V1', quoted_answer: '[CR1] "The seed of David stands."', layers: ly, grade: 'MEETS' }] }),
    } as any);
    return report.entries[0].flags.filter((f: string) => f.startsWith('STATEMENT MISSING'));
  };
  withSwitch('false', () => assert.deepEqual(flags({ ...layers, l2: '' }), []));
  withSwitch('true', () => {
    assert.deepEqual(flags(layers), []);
    assert.deepEqual(flags({ ...layers, l2: '' }), ['STATEMENT MISSING [L2]']);
    assert.deepEqual(flags({ ...layers, l2: 'NOT LAID', l3: '' }), ['STATEMENT MISSING [L2]', 'STATEMENT MISSING [L3]']);
    assert.deepEqual(flags({ ...layers, l4: '' }), ['STATEMENT MISSING [L4]']);
  });
});

test('BS-4: a page prints MISSING where a layer is missing', () => {
  const rec = { seat: 'sol', status: 'INCOMPLETE', answers: [{ question: 1, layers: { l1: 'Acts 2:30', l2: '', l3: '', links: {}, l4: 'x' } }] } as any;
  withSwitch('true', () => {
    const t = formatJudgeExitInterviewSection(rec);
    assert.match(t, /\[L2\] MISSING\n\[L3\] MISSING/);
    assert.doesNotMatch(t, /NOT LAID/);
  });
  withSwitch('false', () => assert.match(formatJudgeExitInterviewSection(rec), /\[L2\] NOT LAID/));
});
