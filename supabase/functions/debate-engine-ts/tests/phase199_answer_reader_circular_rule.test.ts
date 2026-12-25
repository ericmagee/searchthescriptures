/** The reader of an answer has the circular rule of the readers who enter (Walls 19222 E, 19223 C). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createHash } from 'node:crypto';
import { CIRCULAR_STEP_D5_ANSWER_RULE, CIRCULAR_STEP_D5_CLASS1_RULE, resolveBadTestimonyDashboardConfig, resolveBadTestimonyPrompts } from '../core/bad_testimony_dashboard.ts';

const NAMES = ['CIRCULAR_STEP_DRAFT5_ENABLED', 'CLASS2_LINK_QUESTION_ENABLED', 'CIRCULAR_THREE_CHECKS_ENABLED'];
const prompts = (...values: string[]) => {
  const was = NAMES.map(n => process.env[n]);
  NAMES.forEach((n, i) => (process.env[n] = values[i]));
  try {
    return resolveBadTestimonyPrompts(resolveBadTestimonyDashboardConfig({ enabled: true } as any)).prompts;
  } finally {
    NAMES.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i])));
  }
};
const HEAD = '- CLASS 1, circular footing: the step is drawn from that side';
const times = (s: unknown, w: string): number => String(s).split(w).length - 1;

test('P199-1: the rule stands whole, once, before NONE, with the link question and without it', () => {
  assert.ok(CIRCULAR_STEP_D5_CLASS1_RULE.startsWith(CIRCULAR_STEP_D5_ANSWER_RULE));
  assert.ok(CIRCULAR_STEP_D5_ANSWER_RULE.endsWith('Two links that each rest on the other are circular.'));
  for (const link of ['true', 'false']) {
    const p = String(prompts('true', link, 'false').responseP5Prompt);
    assert.equal(times(p, `\n${CIRCULAR_STEP_D5_ANSWER_RULE}\nNONE: none of these.`), 1);
    assert.equal(times(p, HEAD), 1);
    assert.ok(!p.includes('disputed_ground_used'));
    // Off, the rule is not there; with the three checks the prompt already holds it once.
    assert.equal(times(prompts('false', link, 'false').responseP5Prompt, HEAD), 0);
    assert.equal(times(prompts('true', link, 'true').responseP5Prompt, HEAD), 1);
  }
});

test('P199-2: the prompts of the readers who enter hold the whole rule once, and a second reading gives the same prompt', () => {
  const p = prompts('true', 'true', 'false') as any;
  for (const k of ['step1SystemPrompt', 'backupAuditSystemPrompt', 'adminSendBackSystemPrompt']) assert.equal(times(p[k], CIRCULAR_STEP_D5_CLASS1_RULE), 1, k);
  const md5 = (x: any) => createHash('md5').update(JSON.stringify(x)).digest('hex');
  assert.equal(md5(prompts('true', 'true', 'false')), md5(p));
});
