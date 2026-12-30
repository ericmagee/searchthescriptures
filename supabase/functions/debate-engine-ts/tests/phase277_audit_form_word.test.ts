import test from 'node:test';
import assert from 'node:assert/strict';
import { buildUserPromptP6Audit, phase2P6AuditPrompt, PHASE2_P6_AUDIT_PROMPT } from '../core/bad_testimony_dashboard.ts';
import { applyReadersLayersRule } from '../core/readers_layers_rule.ts';

// The text held here is the one without ground (c), which has its own test, phase346.
for (const n of ['GIVEN_FACT_DEFENDER_ENABLED', 'GIVEN_FACT_CHALLENGER_ENABLED']) delete process.env[n];

const OLD = '"sentence":"<whole>"';
const NEW = '"sentence":"<whole, from the SIGNED COMMITMENTS>"';
const NAMES = ['AUDIT_FORM_NAMES_COMMITMENTS_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED'];

function withSettings<T>(form: string, layers: string, run: () => T): T {
  const old = NAMES.map(n => process.env[n]);
  process.env[NAMES[0]] = form;
  process.env[NAMES[1]] = layers;
  try {
    return run();
  } finally {
    NAMES.forEach((n, i) => (old[i] === undefined ? delete process.env[n] : (process.env[n] = old[i])));
  }
}

test('off: the page is the one that is live', () => {
  assert.equal(withSettings('false', 'true', phase2P6AuditPrompt), PHASE2_P6_AUDIT_PROMPT);
});

for (const layers of ['false', 'true']) {
  test(`on, layers rule ${layers}: the form word alone changes`, () => {
    const page = () => applyReadersLayersRule(phase2P6AuditPrompt(), 'P6');
    const before = withSettings('false', layers, page);
    const after = withSettings('true', layers, page);
    assert.equal(before.split(OLD).length, 2);
    assert.equal(after, before.split(OLD).join(NEW));
  });
}

test('the heading that the form names stands on the page', () => {
  const page = buildUserPromptP6Audit({
    seat: 'spark', commitmentsText: 'Commitment 1: a line.', sealedStatement: [], ledger: { links: [] }, positionsPageText: '', rounds: {},
  } as unknown as Parameters<typeof buildUserPromptP6Audit>[0]);
  assert.match(page, /SIGNED COMMITMENTS:\nCommitment 1: a line\./);
});
