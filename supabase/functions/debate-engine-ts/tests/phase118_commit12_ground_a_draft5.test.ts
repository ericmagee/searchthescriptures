import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildVerdictLedgerJudgeMessages,
  CHAPTER2_LAYER4_RULE_VERBATIM,
  WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE,
} from '../prompts/panel_prompts.ts';

const EXPECTED_CH2_MD5 = '3e9b3411f54c02c66d08d58ad5cbe739';
const EXPECTED_GROUND_A =
  '(a) the [L4] fails this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader\'s opinion, and it has no place in a finding."; or';
const EXPECTED_OVERSIGHT_CLAUSE =
  'APPROVE "UNFOOTED_L4" when the [L4] fails the rule quoted in (a) or has circular footing under (b); VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the [L4] meets the rule quoted in (a) and no circular step under (b) is quoted';

test('C12-1 (Ground (a) Draft 5, 27e40fad6): exact 244-char Chapter 2 Layer 4 quote MD5 and verbatim Ground (a) wording', () => {
  assert.equal(CHAPTER2_LAYER4_RULE_VERBATIM.length, 244);
  const actualMd5 = createHash('md5').update(CHAPTER2_LAYER4_RULE_VERBATIM, 'utf8').digest('hex');
  assert.equal(actualMd5, EXPECTED_CH2_MD5);
  assert.ok(WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE.includes(EXPECTED_GROUND_A));
  assert.ok(
    !WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE.includes('exhibits fewer than two prior layers'),
    'Old Ground (a) phrasing must be fully replaced',
  );
  // Ground (b) CIRCULAR FOOTING remains intact
  assert.ok(
    WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE.includes(
      '(b) CIRCULAR FOOTING: the [L4] is reached only by taking the matter in dispute as given.',
    ),
  );
});

test('C12-2: Blind Judge, Central Enforcer, and Final Oversight all emit Draft 5 Ground (a) & updated Oversight clause with zero leaks', () => {
  const blindMsgs = buildVerdictLedgerJudgeMessages(
    {
      topic: 'Did Jesus have a biological father?',
      rounds: { CR1: 'd', DR1: 'c' },
    },
    { defender_links: [], challenger_links: [], answer_checks: [], collisions: [] } as never,
  );
  const blindSys = blindMsgs.find(m => m.role === 'system')?.content || '';
  const ceSys = buildCentralEnforcerMessages(
    { CR1: 'd', DR1: 'c' },
    { defender_links: [], challenger_links: [], answer_checks: [], collisions: [] } as never,
    null,
  )[0].content;
  const ovSys = buildFinalOversightMessages({ CR1: 'd', DR1: 'c' }, [], [], null)[0].content;

  for (const [name, sys] of [
    ['blind_judge', blindSys],
    ['central_enforcer', ceSys],
    ['final_oversight', ovSys],
  ] as const) {
    assert.ok(sys.includes(EXPECTED_GROUND_A), `${name} must carry exact Draft 5 Ground (a)`);
    assert.ok(!sys.includes('exhibits fewer than two prior layers'), `${name} must not carry retired Ground (a)`);
    assert.ok(!sys.includes('\u2014') && !sys.includes('\u2013'), `${name} must have zero em/en dashes`);
  }

  assert.ok(ovSys.includes(EXPECTED_OVERSIGHT_CLAUSE), 'Final Oversight must carry exact Draft 5 APPROVE/VETO clause');
  assert.ok(
    !ovSys.includes('when grounded in fewer than two prior layers'),
    'Final Oversight must not carry retired Ground (a) APPROVE wording',
  );
  assert.ok(
    !ovSys.includes('when the block exhibits >=2 prior layers'),
    'Final Oversight must not carry retired Ground (a) VETO wording',
  );
});
