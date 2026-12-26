import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';

import { withdrawnAnswerItems, wordsWithdrawn } from '../core/withdrawn_answer.ts';
import { reconPrints, reconShownFaults } from '../core/recon_shown.ts';

function withEnabled<T>(fn: () => T): T {
  const prevWd = process.env.WITHDRAWN_ANSWER_AT_COLLISION_ENABLED;
  const prevRec = process.env.RECON_ANSWERS_SHOWN_ENABLED;
  const prevLift = process.env.LIFT_NEEDS_QUOTE_ENABLED;
  process.env.WITHDRAWN_ANSWER_AT_COLLISION_ENABLED = '1';
  process.env.RECON_ANSWERS_SHOWN_ENABLED = '1';
  process.env.LIFT_NEEDS_QUOTE_ENABLED = '1';
  try {
    return fn();
  } finally {
    if (prevWd === undefined) delete process.env.WITHDRAWN_ANSWER_AT_COLLISION_ENABLED;
    else process.env.WITHDRAWN_ANSWER_AT_COLLISION_ENABLED = prevWd;
    if (prevRec === undefined) delete process.env.RECON_ANSWERS_SHOWN_ENABLED;
    else process.env.RECON_ANSWERS_SHOWN_ENABLED = prevRec;
    if (prevLift === undefined) delete process.env.LIFT_NEEDS_QUOTE_ENABLED;
    else process.env.LIFT_NEEDS_QUOTE_ENABLED = prevLift;
  }
}

test('WA-R3-1: Run 84 DR3 standalone quoted paragraph before "I withdraw it" + [L3] furtherVerses fallback emits P7 and P8', () => withEnabled(() => {
  const rounds: Record<string, string> = {
    DR1: [
      '[L1] Hebrews 7:14: "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
      '[L2] *anatello* (G393, to rise, to spring up).',
      '[L3] Luke 3:23, under C4; Matthew 1:16, under P3.',
      '[L4] The verse states the tribe as a known fact. Publicly he was reckoned Joseph\'s son, "as was supposed". In the flesh he was born of Mary. I infer that his descent from Juda in the flesh is through her. That step follows from C1 to C3 together with Romans 1:3, "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;".',
    ].join('\n\n'),
    DR2: [
      '[L1] Luke 1:32: "He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:"',
      '[L2] *pater* (G3962, father, "near or more remote").',
      '[L3] Luke 1:31: "And, behold, thou shalt conceive in thy womb, and bring forth a son, and shalt call his name JESUS."',
      '[L3] Romans 1:3: "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
      '[L4] I infer that David\'s seed reaches him through her. My sentence that a mother gives true bodily descent agrees with this: it is the mother\'s descent that carries it.',
    ].join('\n\n'),
    DR3: [
      '# ROUND 3: CHALLENGER [DR3]',
      '## MY ENTERED LINE',
      '[DR1] "I infer that his descent from Juda in the flesh is through her."',
      '**I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her." and "My sentence that a mother gives true bodily descent agrees with this: it is the mother\'s descent that carries it." None of these is a ground for any link of mine. My grant that Romans 1:3 requires true bodily descent stands.',
    ].join('\n\n'),
  };
  const checklist: any = {
    defender_links: [],
    challenger_links: [
      { id: 'C1', side: 'CHALLENGER', premise: 1, claim: 'Claim C1' },
      { id: 'C2', side: 'CHALLENGER', premise: 2, claim: 'Claim C2' },
    ],
    pressed_verses: [
      { id: 'V7', side: 'CHALLENGER', verse: 'Romans 1:3', means: 'seed of David according to the flesh' },
      { id: 'V8', side: 'CHALLENGER', verse: 'Hebrews 7:14', means: 'sprang out of Juda' },
    ],
    collisions: [
      { id: 'P7', target_side: 'CHALLENGER', def_link: null, chal_link: 'C1', premise: 1, verse: '2 Samuel 7:12', verses: ['2 Samuel 7:12', 'Acts 2:30', 'Romans 1:3'] },
      { id: 'P8', target_side: 'CHALLENGER', def_link: null, chal_link: 'C2', premise: 2, verse: 'Hebrews 7:14', verses: ['Hebrews 7:14', 'Numbers 1:2'] },
    ],
  };

  const items = withdrawnAnswerItems(rounds, checklist);
  assert.deepEqual(items.map(i => i.item_id), ['P7', 'P8']);
  const p7 = items.find(i => i.item_id === 'P7')!;
  const p8 = items.find(i => i.item_id === 'P8')!;
  assert.equal(p7.answer.round, 'DR2', 'P7 must resolve via [L3] furtherVerses fallback on DR2 Luke 1:32 block');
  assert.equal(p8.answer.round, 'DR1', 'P8 must resolve via standalone quoted prior paragraph before "I withdraw it."');
  assert.ok(p8.withdrawal.text.startsWith('[DR1] "I infer that his descent from Juda in the flesh is through her."'));
  assert.ok(p7.withdrawal.text.startsWith('[DR1] "I infer that his descent from Juda in the flesh is through her."'));

  // recon_shown must also treat the standalone quoted DR1 line as taken back in DR3.
  const rec = reconPrints(rounds, checklist, [{
    item_id: 'C2',
    kind: 'link',
    judge_grade: 'STANDS',
    enforcer_grade: 'UNFOOTED_L4',
    ref: { reason: 'CIRCULAR FOOTING: "I infer that his descent from Juda in the flesh is through her."' },
  }]);
  assert.equal(rec.length, 1);
  const faults = reconShownFaults(
    rec[0],
    'UNFOOTED_L4',
    [{ layer: 'CIRCULAR STEP', words: '[DR1] "I infer that his descent from Juda in the flesh is through her."', link: 'NO LINK' }],
    rounds,
  );
  assert.ok(faults.some(f => /withdrew the quoted step in \[DR3\]/i.test(f)), `expected DR3 withdrawal fault, got: ${JSON.stringify(faults)}`);
}));

test('WA-R3-2: 12-24 22:20 withdrawal shape matches CR3 block withdrawn in CR4', () => withEnabled(() => {
  const rounds: Record<string, string> = {
    CR3: [
      '**[L1]** Romans 1:3: "which was made of the seed of David according to the flesh;"',
      '**[L2]** *sperma* (G4690, seed).',
      '**[L3]** Luke 1:31-32.',
      '**[L4]** This is my inference that Mary is of David\'s line. So David\'s seed reaches him through her.',
    ].join('\n\n'),
    CR4: [
      '**[CR3] "This is my inference that Mary is of David\'s line." I withdraw it.** I also withdraw what hangs on it: "So David\'s seed reaches him through her" and "which by my inference under Link 5 comes through Mary". I will not lay any of them again.',
      'What stands is what I granted.',
    ].join('\n\n'),
  };
  const checklist: any = {
    defender_links: [{ id: 'D5', side: 'DEFENDER', premise: 1, claim: 'Claim D5' }],
    challenger_links: [],
    pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Romans 1:3', means: 'seed of David' }],
    collisions: [
      { id: 'P1', target_side: 'DEFENDER', def_link: 'D5', chal_link: null, premise: 1, verse: 'Romans 1:3', verses: ['Romans 1:3'] },
    ],
  };
  const items = withdrawnAnswerItems(rounds, checklist);
  assert.deepEqual(items.map(i => i.item_id), ['P1']);
  assert.equal(items[0].answer.round, 'CR3');
  assert.equal(items[0].withdrawal.round, 'CR4');
}));

test('WA-R3-3: CODE-R2-1 regression -- listAfter(all) handles numbered and bulleted lists after a closing colon and stops at prose', () => {
  const para = 'I withdraw the following claims laid earlier:';
  const nextNumbered = [
    '1. [CR1] "This first numbered withdrawn claim has plenty of words."',
    '2. [CR2] "This second numbered withdrawn claim also has enough words."',
    'My remaining argument still stands without modification.',
    '3. "This quote after prose must not be treated as withdrawn."',
  ].join('\n');
  const gotNum = wordsWithdrawn(para, nextNumbered, '');
  assert.deepEqual(gotNum, [
    'This first numbered withdrawn claim has plenty of words.',
    'This second numbered withdrawn claim also has enough words.',
  ]);

  const nextBulleted = [
    '- [DR1] "This first bulleted withdrawn claim has plenty of words."',
    '- [DR2] "This second bulleted withdrawn claim has enough words."',
    'The following line is prose: "Do not withdraw this prose quote here."',
  ].join('\n');
  const gotBul = wordsWithdrawn(para, nextBulleted, '');
  assert.deepEqual(gotBul, [
    'This first bulleted withdrawn claim has plenty of words.',
    'This second bulleted withdrawn claim has enough words.',
  ]);
});

test('WA-R3-4: live stored Run 84 and 1224_2220 checkpoints (when present on disk)', () => withEnabled(() => {
  const r84Path = 'c:/Users/ericm/My Drive/Claude.ai/Debate_Engine/inputs/run84_full/checkpoint.json';
  if (fs.existsSync(r84Path)) {
    const r84 = JSON.parse(fs.readFileSync(r84Path, 'utf8'));
    const items = withdrawnAnswerItems(r84.rounds, r84.canonical_checklist);
    assert.deepEqual(items.map(x => x.item_id), ['P7', 'P8']);
    assert.equal(items[0].answer.round, 'DR2');
    assert.equal(items[1].answer.round, 'DR1');
  }
  const r22Path = 'c:/Users/ericm/My Drive/Claude.ai/Debate_Engine/inputs/test1_raw_25dc97eff/aar/w2/signed_words_trial/inputs/1224_2220.json.gz';
  if (fs.existsSync(r22Path)) {
    const r22 = JSON.parse(zlib.gunzipSync(fs.readFileSync(r22Path)).toString('utf8'));
    const items = withdrawnAnswerItems(r22.rounds, r22.canonical_checklist);
    assert.deepEqual(items.map(x => x.item_id), ['P1', 'P2', 'P5']);
  }
}));
