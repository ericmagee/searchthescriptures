import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';

import { circularAnswerRule } from '../core/bad_testimony_dashboard.ts';
import { circularDraft3Enabled, gradeWordsDraft3 } from '../core/circular_draft3.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildVerdictLedgerJudgeMessages,
  CHAPTER2_LAYER4_RULE_VERBATIM,
  commit12GroundADraft5Enabled,
  getWaveBjL4FootingAndExclusionRule,
  WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE,
  WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE_DRAFT5,
} from '../prompts/panel_prompts.ts';

// The text held here is the one without ground (c), which has its own test, phase346.
for (const n of ['GIVEN_FACT_DEFENDER_ENABLED', 'GIVEN_FACT_CHALLENGER_ENABLED']) delete process.env[n];

// Ground (a) is compared here with the whole stored rule; the words that ask for a quoted ground under (b) have their own test (phase155).
delete process.env.CIRCULAR_GROUND_QUOTED_ENABLED;

const EXPECTED_CH2_MD5 = '3e9b3411f54c02c66d08d58ad5cbe739';
const EXPECTED_LIVE_GROUND_A =
  '(a) the block stating the [L4] exhibits fewer than two prior layers ([L1]-[L3]) for it; or';
const EXPECTED_DRAFT5_GROUND_A =
  '(a) the [L4] fails this rule: "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader\'s opinion, and it has no place in a finding."; or';
const EXPECTED_LIVE_OVERSIGHT_CLAUSE =
  'APPROVE "UNFOOTED_L4" when grounded in fewer than two prior layers ([L1]-[L3]) or circular footing under (b); VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the block exhibits >=2 prior layers ([L1]-[L3]) and no circular step under (b) is quoted';
const EXPECTED_DRAFT5_OVERSIGHT_CLAUSE =
  'APPROVE "UNFOOTED_L4" when the [L4] fails the rule quoted in (a) or has circular footing under (b); VETO any "UNFOOTED_L4" that applies the retired stating-verse test when the [L4] meets the rule quoted in (a) and no circular step under (b) is quoted';

/** The stored text with the rule on a circular step that is in force. */
const inForce = (text: string): string => gradeWordsDraft3(text, circularAnswerRule());

function withCommit12Switch<T>(val: string | undefined, fn: () => T): T {
  const prev = process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED;
  if (val === undefined) delete process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED;
  else process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED = val;
  try {
    return fn();
  } finally {
    if (prev === undefined) delete process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED;
    else process.env.COMMIT12_GROUND_A_DRAFT5_ENABLED = prev;
  }
}

function buildAllThreeSys(): { blind_judge: string; central_enforcer: string; final_oversight: string } {
  const blindMsgs = buildVerdictLedgerJudgeMessages(
    {
      topic: 'Did Jesus have a biological father?',
      rounds: { CR1: 'd', DR1: 'c' },
    },
    { defender_links: [], challenger_links: [], answer_checks: [], collisions: [] } as never,
  );
  return {
    blind_judge: blindMsgs.find(m => m.role === 'system')?.content || '',
    central_enforcer: buildCentralEnforcerMessages(
      { CR1: 'd', DR1: 'c' },
      { defender_links: [], challenger_links: [], answer_checks: [], collisions: [] } as never,
      null,
    )[0].content,
    final_oversight: buildFinalOversightMessages({ CR1: 'd', DR1: 'c' }, [], [], null)[0].content,
  };
}

test('C12-1 (WALL-17822 #1 / WALL-17823 #3): switch defaults OFF (exact live d22cc7e2e text) and ON yields exact 244-char Chapter 2 Draft 5', () => {
  assert.equal(CHAPTER2_LAYER4_RULE_VERBATIM.length, 244);
  const actualMd5 = createHash('md5').update(CHAPTER2_LAYER4_RULE_VERBATIM, 'utf8').digest('hex');
  assert.equal(actualMd5, EXPECTED_CH2_MD5);

  // Default OFF -> exact live text
  withCommit12Switch(undefined, () => {
    assert.equal(commit12GroundADraft5Enabled(), false);
    assert.equal(getWaveBjL4FootingAndExclusionRule(), inForce(WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE));
    assert.ok(getWaveBjL4FootingAndExclusionRule().includes(EXPECTED_LIVE_GROUND_A));
    assert.ok(!getWaveBjL4FootingAndExclusionRule().includes(EXPECTED_DRAFT5_GROUND_A));
  });
  withCommit12Switch('false', () => {
    assert.equal(commit12GroundADraft5Enabled(), false);
    assert.equal(getWaveBjL4FootingAndExclusionRule(), inForce(WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE));
  });

  // Switch ON -> exact Draft 5 (27e40fad6) Ground (a) with Ground (b) intact
  withCommit12Switch('true', () => {
    assert.equal(commit12GroundADraft5Enabled(), true);
    assert.equal(getWaveBjL4FootingAndExclusionRule(), inForce(WAVE_BJ_L4_FOOTING_AND_EXCLUSION_RULE_DRAFT5));
    assert.ok(getWaveBjL4FootingAndExclusionRule().includes(EXPECTED_DRAFT5_GROUND_A));
    assert.ok(!getWaveBjL4FootingAndExclusionRule().includes('exhibits fewer than two prior layers'));
    assert.ok(
      getWaveBjL4FootingAndExclusionRule().includes(
        circularDraft3Enabled()
          ? "(b) CIRCULAR FOOTING: the step is drawn from that side's answer to the topic, and not from the rows."
          : '(b) CIRCULAR FOOTING: the [L4] is reached only by taking the matter in dispute as given.',
      ),
    );
  });
});

test('C12-2: switch OFF prints exact live d22cc7e2e text in BOTH Commit 12 places while Commit 11 places stay active', () => {
  const sysOff = withCommit12Switch(undefined, () => buildAllThreeSys());
  for (const [name, sys] of Object.entries(sysOff)) {
    assert.ok(sys.includes(EXPECTED_LIVE_GROUND_A), `${name} OFF must print exact live Ground (a)`);
    assert.ok(!sys.includes(EXPECTED_DRAFT5_GROUND_A), `${name} OFF must NOT print Draft 5 Ground (a)`);
    assert.ok(sys.includes(CHAPTER2_LAYER4_RULE_VERBATIM), `${name} OFF must still keep Commit 11 Chapter 2 verbatim places active`);
    assert.ok(!sys.includes('\u2014') && !sys.includes('\u2013'), `${name} OFF must have zero em/en dashes`);
  }
  assert.ok(sysOff.final_oversight.includes(EXPECTED_LIVE_OVERSIGHT_CLAUSE), 'Final Oversight OFF must print exact live APPROVE/VETO sentence');
  assert.ok(!sysOff.final_oversight.includes(EXPECTED_DRAFT5_OVERSIGHT_CLAUSE), 'Final Oversight OFF must NOT print Draft 5 APPROVE/VETO sentence');
});

test('C12-3: switch ON prints exact Draft 5 (27e40fad6) Ground (a) and Final Oversight APPROVE/VETO sentence across all 3 builders', () => {
  const sysOn = withCommit12Switch('true', () => buildAllThreeSys());
  for (const [name, sys] of Object.entries(sysOn)) {
    assert.ok(sys.includes(EXPECTED_DRAFT5_GROUND_A), `${name} ON must carry exact Draft 5 Ground (a)`);
    assert.ok(!sys.includes('exhibits fewer than two prior layers'), `${name} ON must not carry retired Ground (a)`);
    assert.ok(!sys.includes('\u2014') && !sys.includes('\u2013'), `${name} ON must have zero em/en dashes`);
  }
  assert.ok(sysOn.final_oversight.includes(EXPECTED_DRAFT5_OVERSIGHT_CLAUSE), 'Final Oversight ON must carry exact Draft 5 APPROVE/VETO clause');
  assert.ok(!sysOn.final_oversight.includes('when grounded in fewer than two prior layers'), 'Final Oversight ON must not carry retired APPROVE wording');
  assert.ok(!sysOn.final_oversight.includes('when the block exhibits >=2 prior layers'), 'Final Oversight ON must not carry retired VETO wording');
});
