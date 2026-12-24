import test from 'node:test';
import assert from 'node:assert/strict';
import {
  JUDGE_L4_CHECKER_LINE,
  READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE,
  readersLayersRuleEnabled,
} from '../core/readers_layers_rule.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildPhase2JudgeCall1Messages,
  buildPhase2JudgeCall2UserPrompt,
  buildReconsiderationUserPrompt,
  buildVerdictLedgerJudgeMessages,
  COMPREHENSION_LINE,
} from '../prompts/panel_prompts.ts';

const ROUNDS: Record<string, string> = { CR1: 'a', DR1: 'b', CR2: 'c', DR2: 'd', CR3: 'e', DR3: 'f', CR4: 'g', DR4: 'h' };
const CHECKLIST: any = { links: [], answer_checks: [], collisions: [] };

const count = (s: string, x: string) => s.split(x).length - 1;

function once(name: string, msgs: Array<{ role: string; content: string }>, task: string) {
  const all = msgs.map(m => m.content).join('\n');
  assert.equal(count(all, COMPREHENSION_LINE), 1, `${name}: the line stands once`);
  assert.equal(msgs[0].role, 'system');
  assert.ok(msgs[0].content.includes(`\n\n${COMPREHENSION_LINE}\n${task}`), `${name}: first line of the task`);
}

const JUDGE = 'You are ONE of three INDEPENDENT blind judges';
const CE = 'You are the CENTRAL ENFORCER (`E-CENTRAL-REF`)';
const FO = 'You are the FINAL-ITEM OVERSIGHT seat (`E-OVERSIGHT-FINAL`)';

test('the line is the operator\'s line, grammar corrected only', () => {
  assert.equal(COMPREHENSION_LINE, 'This is more about comprehension than word counting.');
});

test('judges: two-call form (live) and one-call form', () => {
  once('call 1', buildPhase2JudgeCall1Messages({ topic: 'T', rounds: ROUNDS } as any, CHECKLIST, {
    acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, violationStatementsEnabled: true, concedeByCountEnabled: true,
  } as any), JUDGE);
  once('one call', buildVerdictLedgerJudgeMessages({ topic: 'T', rounds: ROUNDS } as any, CHECKLIST), JUDGE);
});

test('Central Enforcer: switches on and off', () => {
  const ceTask = readersLayersRuleEnabled()
    ? `${READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE}\n${JUDGE_L4_CHECKER_LINE}\n${CE}`
    : CE;
  once('on', buildCentralEnforcerMessages(ROUNDS, CHECKLIST, null, { noticeEnabled: true, concedeByCountEnabled: true } as any), ceTask);
  once('off', buildCentralEnforcerMessages(ROUNDS, CHECKLIST, null), ceTask);
});

test('Final Oversight: switches on and off; the added sentence of V5 still lands on its own line', () => {
  const on = buildFinalOversightMessages(ROUNDS, [], [], null, {
    noticeEnabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true, violationStatementsEnabled: true,
  } as any);
  once('on', on, FO);
  assert.ok(on[0].content.includes('Your decision changes no grade.'));
  once('off', buildFinalOversightMessages(ROUNDS, [], [], null), FO);
});

test('second call and reconsideration, where a grade is decided: the line stands once, before the task', () => {
  for (const on of [true, false]) {
    const c2 = buildPhase2JudgeCall2UserPrompt([], {
      acknowledgmentEnabled: on, statementHeldAgainstGradesEnabled: on, concedeByCountEnabled: on, violationStatementsEnabled: on,
    });
    assert.equal(count(c2, COMPREHENSION_LINE), 1, `call 2, switches ${on}`);
    assert.ok(c2.includes(`${COMPREHENSION_LINE}\n\nATOMIC VERDICT LEDGER RULES`));
    const rc = buildReconsiderationUserPrompt([], false, on, on);
    assert.equal(count(rc, COMPREHENSION_LINE), 1, `reconsideration, switches ${on}`);
    assert.ok(rc.includes(`${COMPREHENSION_LINE}\nBOUNDED RECONSIDERATION (`));
  }
});
