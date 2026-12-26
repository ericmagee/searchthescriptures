/**
 * Every request to a judge, a reader or an enforcer asks for all four layers and gives the Hebrew or Greek of the
 * verses it names (Walls 18393 B, 18397 B, 18402 C, 18403 B, 18405 B). The rows are from the database; no model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fourLayersWords, LAYERS_STRUCTURE_RULE, renderingsLine, SERVED_RENDERINGS_HEADER, SERVED_WORDS_HEADER } from '../core/original_words.ts';
import { fourLayersMessages, withFourLayers } from '../orchestrator/four_layers_request.ts';
import { checkCloseEnforcerLinks, checkEnforcerFourLayerSubstance } from '../core/panel_pipeline.ts';
import * as readersRule from '../core/readers_layers_rule.ts';
import * as panelPrompts from '../prompts/panel_prompts.ts';
import { buildPanelPosturePrompt, ENFORCER_POSTURE_PROMPT, PANEL_POSTURE_PROMPT } from '../prompts/panel_prompts.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';

const ROWS = JSON.parse(fs.readFileSync(new URL('./fixtures/served_words.json', import.meta.url), 'utf8'));
const db = {
  readOriginalWords: async () => ROWS.original_words,
  readLexiconWords: async () => ROWS.words,
  readKjvRenderings: async () => ROWS.words,
} as any;
const RECORD = '[CR1]\nMatthew 1:18, Matthew 1:20, Matthew 1:25, Luke 3:23 and Isaiah 7:14. "of" (ek, G1537).';
const ASK = 'Give `l1`, `l2`, `l3`, `links` and `l4`.';
const SW = 'FOUR_LAYERS_REQUIRED_ENABLED';
async function on(fn: () => unknown, value = 'true') {
  const prev = process.env[SW];
  process.env[SW] = value;
  try {
    await fn();
  } finally {
    prev === undefined ? delete process.env[SW] : (process.env[SW] = prev);
  }
}

test('WR-1: every text that states the layers to a model: no mark, no layer named only when at issue, the step sentence before the rule of the book', () => {
  const texts = [...Object.entries(readersRule), ...Object.entries(panelPrompts)].filter(([, v]) => typeof v === 'string') as Array<[string, string]>;
  assert.ok(texts.length > 20);
  for (const [name, text] of texts) {
    const t = fourLayersWords(text);
    assert.doesNotMatch(t, /NOT LAID|\[L1\] NO VERSE|`l1`: NO VERSE/, name);
    assert.doesNotMatch(t, /\[L2\][^|\n]{0,60}when (?:a word is |word )?at issue/, name);
    assert.doesNotMatch(t, /for each lower layer shown|from each lower layer shown/, name);
    if (text.includes('`l4`, your decision.')) assert.ok(t.includes(`\`l4\`, your decision. ${LAYERS_STRUCTURE_RULE} ${CHAPTER2_LAYER4_RULE_VERBATIM}`), name);
  }
  assert.ok(fourLayersWords((panelPrompts as any).JUDGES_LAYERS_RULE_240).includes('at least two'));
});

test('WR-2: the sheet: each verse, then each word with every rendering of the KJV; strays out, small words where named', async () => {
  const [, m] = await fourLayersMessages([{ role: 'system', content: ASK }, { role: 'user', content: RECORD }], db);
  const line = (start: string) => m.content.split('\n').find(l => l.startsWith(start)) || '';
  assert.ok(m.content.startsWith(`${RECORD}\n\n${SERVED_WORDS_HEADER}\n`));
  assert.match(line('Matthew 1:18: '), /G4905 synérchomai, verb, second aorist, active, infinitive/);
  assert.match(line('Matthew 1:18: '), /G1537 ek, preposition/);
  assert.doesNotMatch(line('Matthew 1:18: '), /G3588|G1161|G1063/);
  assert.equal(line('G4905 '), 'G4905 synérchomai: together 17, came 3, come 3, with 3, went 2, accompanied 1, assembled 1, companied 1, resort 1, resorted 1');
  assert.equal(line('H5959 '), 'H5959 almah: maid 2, virgin 2, virgins 2, damsels 1');
  assert.match(line('G2193 '), /^G2193 héōs: unto 31, until 26, till 20, /);
  assert.doesNotMatch(line('G2193 '), / (?:the|i|he|they|thou) \d/);
  assert.match(line('G1537 '), /^G1537 ek: of 547, from 184, by 56, on 34/);
  assert.doesNotMatch(line('Luke 3:23: '), /which was the son of/);
  assert.equal(renderingsLine({ he: 254, him: 1947, son: 1 }), 'him 1947, he 254, son 1');
});

test('WR-3: a later step of the same conversation gives the same sheet, and gives no verse and no word twice', async () => {
  const first = await fourLayersMessages([{ role: 'system', content: ASK }, { role: 'user', content: RECORD }], db);
  const later = await fourLayersMessages(
    [
      { role: 'system', content: ASK },
      { role: 'user', content: RECORD },
      { role: 'assistant', content: 'Matthew 1:18 [CR1] NOT LAID' },
      { role: 'user', content: 'Send back: [CR1] Matthew 1:18.' },
    ],
    db,
  );
  assert.equal(later[1].content, first[1].content);
  assert.equal(later[2].content, 'Matthew 1:18 [CR1] NOT LAID');
  assert.equal(later[3].content, 'Send back: [CR1] Matthew 1:18.');
});

test("WR-4: the debaters' pages, what they and the readers sign, and the keystone questions go out as they are; the readers get the words of each verse beside their own sheet", async () => {
  const sent: any[] = [];
  const base = { db, llm: { call: async (r: any) => (sent.push(r), { text: '' }) }, drive: {} } as any;
  await on(() => assert.equal(withFourLayers(base), base), 'false');
  await on(async () => {
    const t = withFourLayers(base);
    assert.equal(withFourLayers(t), t);
    const text = `${RECORD}\n[L2] Hebrew/Greek when at issue. \`l2\`, the word, where your ruling rests on it;`;
    for (const stage of ['ROUND_D1', 'ROUND_C3B', 'ACCEPT_DEBATER_POSTURE', 'ACCEPT_READER_POSTURE_RETURN', 'SYNTHESIS', 'ORDER7_SORT_TERRA_C']) {
      await t.llm.call({ stage, seat: 's', messages: [{ role: 'user', content: text }] } as any);
      assert.equal(sent.pop().messages[0].content, text, stage);
    }
    for (const stage of ['PANEL_JUDGING', 'SYNTHESIS_ENFORCER', 'WAVE_BJ_CENTRAL_ENFORCER', 'BAD_TESTIMONY_P1_R2']) {
      await t.llm.call({ stage, seat: 's', messages: [{ role: 'user', content: text }] } as any);
      const c = sent.pop().messages[0].content;
      assert.ok(!c.includes('when at issue') && c.includes(SERVED_WORDS_HEADER), stage);
    }
    await t.llm.call({ stage: 'BAD_TESTIMONY_P1_R2', seat: 's', messages: [{ role: 'user', content: `${text}\n==================== SERVED LEXICON SHEET (DEDUPLICATED) ====================\nG1537 ek: out of\n\nG3588 is named below the sheet` }] } as any);
    const own = sent.pop().messages[0].content;
    assert.ok(own.includes(SERVED_WORDS_HEADER.replace('First each', 'Each')) && own.includes('\nMatthew 1:18: '), 'the words of each verse (L6-1, Wall 19735 D)');
    assert.ok(!own.includes(SERVED_RENDERINGS_HEADER), 'their own sheet has the dictionary rows');
    const posture = 'POSTURE FOR ACCEPTANCE\n[CR1] Matthew 1:18 `l2`';
    await t.llm.call({ stage: 'PANEL_JUDGING', seat: 's', messages: [{ role: 'user', content: posture }] } as any);
    assert.equal(sent.pop().messages[0].content, posture);
  });
});

test('WR-5: the rounds in the system message of an enforcer are served too; where the database does not answer, the words still go in', async () => {
  const sys = `[L2] <word (Strong's) when at issue>\nDEBATE ROUNDS (cached full record for every item below):\n\n${RECORD}`;
  const [m] = await fourLayersMessages([{ role: 'system', content: sys }, { role: 'user', content: 'ITEM 1' }], db);
  assert.ok(m.content.includes(SERVED_WORDS_HEADER) && m.content.includes("[L2] <word (Strong's)>"));
  await on(async () => {
    const sent: any[] = [];
    const bad = { readOriginalWords: async () => { throw new Error('down'); } };
    const t = withFourLayers({ db: bad, llm: { call: async (r: any) => (sent.push(r), { text: '' }) } } as any);
    await t.llm.call({ stage: 'PANEL_JUDGING', seat: 's', messages: [{ role: 'user', content: `${RECORD} Acts 9:9 \`l2\` [L2] <word (Strong's) when at issue>` }] } as any);
    assert.ok(sent[0].messages[0].content.includes("[L2] <word (Strong's)>"));
  });
});

test('WR-6: a text enforcer: [L2] is always shown, and a word of the served sheet counts as laid; links from two layers are enough', async () => {
  await fourLayersMessages([{ role: 'system', content: ASK }, { role: 'user', content: RECORD }], db);
  const v118 = 'before they came together, she was found with child of the Holy Ghost.';
  const v125 = 'And knew her not till she had brought forth her firstborn son';
  const kjv = new Map([['matthew 1:18', v118], ['matthew 1:25', v125]]);
  const rounds = `[CR1] Matthew 1:18 "${v118}" [DR1] Matthew 1:25 "${v125}"`;
  const line = (l2: string) => `[L1] Matthew 1:18 "${v118}" | ${l2}[L3] Matthew 1:25 "${v125}" | [L4] The words stand before the taking.`;
  const check = (l2: string) => checkEnforcerFourLayerSubstance(line(l2), 'E-SYN', rounds, kjv as any);
  await on(() => assert.equal(check('').ok, true), 'false');
  await on(() => {
    assert.equal(check('').ok, false);
    assert.equal(check('[L2] G4905 synérchomai | ').ok, true, JSON.stringify(check('[L2] G4905 synérchomai | ')));
    assert.equal(check('[L2] G9999 madeupword | ').ok, false);
    const linked = (l: string) => checkCloseEnforcerLinks(`${line('[L2] G4905 synérchomai | ')} | [LINKS] ${l}`, rounds, kjv as any);
    const two = linked('L1: The verse sets the finding before the taking. L3: The verse sets the not knowing after it.');
    assert.equal(two.ok, true, JSON.stringify(two));
    assert.equal(linked('L1: The verse sets the finding before the taking.').ok, false);
  });
});

test('WR-7: what a judge and an enforcer sign asks for all four layers, reads as it is sent later, and gets no sheet', async () => {
  const sent: any[] = [];
  const base = { db, llm: { call: async (r: any) => (sent.push(r), { text: '' }) }, drive: {} } as any;
  await on(async () => {
    const t = withFourLayers(base);
    for (const [stage, text] of [
      ['ACCEPT_POSTURE', buildPanelPosturePrompt(true, true, true, true)],
      ['ACCEPT_POSTURE_RETURN', PANEL_POSTURE_PROMPT],
      ['ACCEPT_ENFORCER_POSTURE', ENFORCER_POSTURE_PROMPT],
    ]) {
      await t.llm.call({ stage, seat: 's', messages: [{ role: 'user', content: text }] } as any);
      const signed = sent.pop().messages[0].content;
      assert.doesNotMatch(signed, /shows? two lower layers|when at issue|when relied on|turns on a word's meaning|\[L2\] or \[L3\] on the line/, stage);
      assert.ok(!signed.includes(SERVED_WORDS_HEADER));
      await t.llm.call({ stage: 'PANEL_JUDGING', seat: 's', messages: [{ role: 'user', content: text }] } as any);
      assert.equal(sent.pop().messages[0].content, signed);
      if (stage !== 'ACCEPT_ENFORCER_POSTURE') {
        assert.ok(signed.includes('Any inference of your own gives all three lower layers and is argued from at least two of them.'));
        assert.equal(signed.split('-- FROM: [L1] Genesis 2:24 | [L2] dabaq (H1692) | [L3] Matthew 19:5 --').length, 3);
      }
    }
  });
});

test("a side's label for a grant that it presses, G1 [CR2], is no word number; the same number elsewhere in the text is", async () => {
  const { numbersNamed } = await import('../core/original_words.ts');
  assert.deepEqual(numbersNamed('G1 [CR2] "I grant it." G12 [DR3] "I accept." G4[CR4] "Yes."'), []);
  assert.deepEqual(numbersNamed('G5 [CR3] "Luke 2:48"; abba (G5), G1537 [L2], sperma G4690 [CR2 has it]'), ['G5', 'G1537', 'G4690']);
});
