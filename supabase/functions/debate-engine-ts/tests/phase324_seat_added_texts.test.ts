/**
 * What a debater is given beside its pages (the rule on bad testimony, its open entries, the posture, the page on its keystone line,
 * the notes on a returned round) is fixed text, and each of the four seats has its own file. The operator, 12-29-2026, 13:35 CST:
 * "These prompts should not be changed or generated. They should be copied as is". The words are those live on that day.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { addedTextsOf, setIn, standingPageWithRules } from '../core/debater_added_texts.ts';
import { ORACLE_OPERATOR_ANCHOR } from '../prompts/intake_prompts.ts';

const read = (p: string): string => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const SEATS = [['challenger', 'oracle'], ['defender', 'oracle'], ['challenger', 'plain'], ['defender', 'plain']] as const;
/** The sha256 of all texts of a seat, name and words. A test that fails here means: a text was changed. Only the operator changes it. */
const FIXED: Record<string, string> = {
  oracle_challenger: 'bbaa5ea10483d34505ef5d2d9283df6c9a56997e8444617efac073d0fe687ffc',
  oracle_defender: '3ed0d91134d9e7ddafb5865e2f48c1897745279a9f80c4da35c7eff1b2922014',
  plain_challenger: '7a622a6045b013a245efc34879fc3e37c90fadf872a3bb38e6389e6f9420648c',
  plain_defender: 'e4591a860bae3c5e6ae0d58215801898be4b8d2598fd6213ac22f4b85077dec7',
};

test('SAT-1 the texts of each seat stand letter for letter', () => {
  for (const [side, profile] of SEATS)
    assert.equal(createHash('sha256').update(JSON.stringify(addedTextsOf(side, profile))).digest('hex'), FIXED[`${profile}_${side}`], `${profile} ${side}`);
});

test('SAT-2 each seat has its own file, which imports nothing and reads no setting; one module reads the four', () => {
  assert.equal(new Set(SEATS.map(([s, p]) => addedTextsOf(s, p))).size, 4);
  for (const [side, profile] of SEATS) {
    const code = read(`../prompts/${profile}_${side}_added_texts.ts`).replace(/"(?:[^"\\]|\\.)*"/g, '""');
    assert.ok(!/^\s*(?:import|export \*|export \{)/m.test(code) && !/\b(?:import|require)\s*\(|process|Deno|globalThis/.test(code), `${profile} ${side}`);
  }
  assert.equal(addedTextsOf('defender', 'oracle_full'), addedTextsOf('defender', 'oracle'));
});

test('SAT-3 the standing page: the rule stands before the anchor of the Oracle, and names DD-2 only where the round page holds it', () => {
  const dd2 = 'and DD-2 does not forbid it.';
  const names = (side: 'defender' | 'challenger', profile: string, letter: string): string =>
    ['1', '2', '3', '4'].filter(n => standingPageWithRules(`PAGE\n\n${ORACLE_OPERATOR_ANCHOR}`, side, profile, letter + n, ORACLE_OPERATOR_ANCHOR).includes(dd2)).join('');
  assert.deepEqual([names('challenger', 'oracle', 'C'), names('defender', 'oracle', 'D'), names('challenger', 'plain', 'C'), names('defender', 'plain', 'D')], ['1234', '12', '', '']);
  const page = standingPageWithRules(`PAGE\n\n${ORACLE_OPERATOR_ANCHOR}`, 'challenger', 'oracle', 'C3', ORACLE_OPERATOR_ANCHOR);
  assert.ok(page.startsWith('PAGE\n\nBAD TESTIMONY (both sides):') && page.endsWith(`\n\n${ORACLE_OPERATOR_ANCHOR}`));
  assert.ok(standingPageWithRules('PAGE', 'defender', 'plain', 'D1', ORACLE_OPERATOR_ANCHOR).startsWith('PAGE\n\nBAD TESTIMONY (both sides):'));
});

test('SAT-4 a matter of the debate stands as given, and a place without its matter stops the page', () => {
  assert.equal(setIn('a {{LINE}} b', { LINE: '$& {{TOPIC}} $1' }), 'a $& {{TOPIC}} $1 b');
  assert.throws(() => setIn('a {{LINE}}', {}), /no value for/);
});

test('SAT-5 each seat reads the rule as it is live: a line under (3) also enters when the second reader does not object', () => {
  const clause = "or, for (3), when the first reader finds it and the second, shown it, does not object;";
  for (const [side, profile] of SEATS)
    for (const n of ['1', '2', '3', '4'])
      assert.ok(standingPageWithRules('PAGE', side, profile, (side === 'defender' ? 'D' : 'C') + n, ORACLE_OPERATOR_ANCHOR).includes(clause), `${profile} ${side} round ${n}`);
});
