import test from 'node:test';
import assert from 'node:assert/strict';

import { buildReconsiderationUserPrompt } from '../prompts/panel_prompts.ts';
import { MEETS_EXCEPTED } from '../core/answer_check_condition.ts';

function withEnv<T>(set: Record<string, string | undefined>, fn: () => T): T {
  const before = Object.fromEntries(Object.keys(set).map(k => [k, process.env[k]]));
  for (const [k, v] of Object.entries(set)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(before)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const SAMPLE_DIFF = [
  {
    item_id: 'P1',
    kind: 'collision' as const,
    judge_grade: 'UNDERDETERMINED',
    enforcer_grade: 'DEFENDER_LINK_BROKEN',
    ref: {
      id: 'P1',
      kind: 'collision' as const,
      grade: 'DEFENDER_LINK_BROKEN',
      layers: {
        l1: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
        l2: 'gennao (G1080): to beget',
        l3: 'Luke 1:35 "The Holy Ghost shall come upon thee"',
        links: {
          l1: 'Matthew 1:20 gives the origin.',
          l2: 'gennao names begetting.',
          l3: 'Luke 1:35 confirms the divine act.',
        },
        l4: 'Defender answer misses Matthew 1:20.',
      },
      reason: 'Defender answer does not fit Matthew 1:20.',
    },
  },
];

const SAMPLE_WITHDRAWN = [
  {
    item_id: 'P1',
    side: 'DEFENDER' as const,
    link: 'D1',
    judge_grade: 'UNDERDETERMINED',
    presses: [{ id: 'AC1', verse: 'Matthew 1:20', means: 'Origin is of the Holy Ghost.', answered: true }],
    own_marks: { AC1: 'MEETS' },
    answer: { round: 'CR2', text: 'Joseph was the father alongside the Spirit.' },
    withdrawal: { round: 'CR4', text: 'I withdraw that earlier claim on Matthew 1:20.' },
    new_answers: ['The Spirit alone conceived the child in Mary.'],
  },
];

const LIVE_ENV = {
  DECISION_STATEMENTS_ENABLED: 'true',
  ANSWER_CHECK_CONDITION_ENABLED: 'true',
  JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true',
  JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: undefined,
};

test('AW-1 (WALL-20069 A): Case 1 (dualAlarm=true, diffs=[], withdrawn=[]) matches approved wording string-for-string', () => {
  withEnv(LIVE_ENV, () => {
    const out = buildReconsiderationUserPrompt([], true, true, true, { defense: 'SOLID', challenge: 'SOLID' }, null, [], []);
    const lines = out.split('\n');
    assert.ok(lines.includes('BOUNDED RECONSIDERATION (`E-RECON`, 0 vs 0 Alarm review): Both chains currently stand at 0 failed links while the Central Enforcer had no differing items. You keep the decision on every link, answer check, and collision.'));
    assert.ok(lines.includes('- If you keep all of your prior grades unchanged, return `{"replies":[],"result_statement":"..."}`.'));
    assert.ok(lines.includes('- If on re-reading the record you change any link, answer check, or collision grade, emit one entry in `replies` with `"action":"ACCEPT"`, `"item_id"`, your `"new_grade"`, full 4-layer grounding (`layers.l1`..`layers.l4` and `links`), and every required field for that grade, whichever way the grade changes and on whichever side (for a break: exact 1611 KJV `pressed_verse`, verbatim `quoted_answer`, `why_not_fit`, and any matching `answer_check` updated to `MISSES`).'));
    assert.ok(lines.includes('- Any layerless, malformed, or contradictory reply is sent back once and, if still uncured, refused so your prior grade stands unchanged.'));
    assert.ok(lines.includes('Include `result_statement` whether or not you change any grade. `result_statement`: for each side, by the grades you gave: which of its links stand and which do not, its keystone first, and the rows and words, from the layers you gave, that decided it. It changes no grade.'));
    assert.ok(!out.includes('new_grade` MUST equal the Central Enforcer'));
  });
});

test('AW-2 (WALL-20069 A): Case 1 with withdrawn answer swaps bullet 1 and keeps withdrawn block + result_statement', () => {
  withEnv(LIVE_ENV, () => {
    const out = buildReconsiderationUserPrompt([], true, true, true, { defense: 'SOLID', challenge: 'SOLID' }, null, SAMPLE_WITHDRAWN, []);
    const lines = out.split('\n');
    assert.ok(lines.includes('- Give one entry in `replies` for each item asked under the withdrawn answer below. If you keep all of your other prior grades unchanged, return no other entry.'));
    assert.ok(!out.includes('return `{"replies":[]'));
    assert.ok(lines.includes(`- Any layerless${MEETS_EXCEPTED}, malformed, or contradictory reply is sent back once and, if still uncured, refused so your prior grade stands unchanged.`));
    assert.ok(out.includes('WITHDRAWN, [CR4]:'));
    assert.ok(out.includes('In `replies`, for P1 and AC1:'));
  });
});

test('AW-3 (WALL-20069 A): Case 2 (dualAlarm=true, diffs>0) adds exactly the single neutral bullet before DISAGREEING ITEMS:', () => {
  withEnv(LIVE_ENV, () => {
    const out = buildReconsiderationUserPrompt(SAMPLE_DIFF, true, true, true, { defense: 'SOLID', challenge: 'SOLID' }, null, [], []);
    const lines = out.split('\n');
    const idx = lines.indexOf('DISAGREEING ITEMS:');
    assert.ok(idx > 0);
    assert.equal(
      lines[idx - 1],
      '- For items NOT listed under DISAGREEING ITEMS below, you may leave them unmentioned to keep your prior grade, or include an entry in `replies` (`"action":"ACCEPT"`, `"item_id"`, `"new_grade"`, full 4-layer grounding (`layers.l1`..`layers.l4` and `links`), and every required field for that grade, whichever way the grade changes and on whichever side) if re-reading the record changes your grade on that item.',
    );
  });
});

test('AW-4 (WALL-20069 A): Non-alarm (dualAlarm=false) omits all alarm-only wording', () => {
  withEnv(LIVE_ENV, () => {
    const out = buildReconsiderationUserPrompt(SAMPLE_DIFF, false, true, true, { defense: 'SOLID', challenge: 'SOLID' }, null, [], []);
    assert.ok(!out.includes('0 vs 0 Alarm review'));
    assert.ok(!out.includes('For items NOT listed under DISAGREEING ITEMS below'));
    assert.ok(!out.includes('Include `result_statement` whether or not you change any grade.'));
  });
});
