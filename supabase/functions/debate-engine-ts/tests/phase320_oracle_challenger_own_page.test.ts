/**
 * The Oracle Challenger's page stands on its own texts, written out whole (Walls 20904 C, 20924 5). A line mended for the
 * Defender does not reach it, and a line mended for it does not reach the Defender.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as own from '../prompts/oracle_challenger_texts.ts';
import { buildInitSystemPrompts } from '../prompts/intake_prompts.ts';

const page = (defender: string, challenger: string, tag: object = { includeRev50SummaryTag: true }) =>
  buildInitSystemPrompts({ defenderProfile: defender, challengerProfile: challenger, guardsText: '\n\nGUARDS', conclusionsText: 'CC', tensionsText: 'TT', isBioFatherTopic: false, ...tag } as any);

test('OCP-1 each text of its own stands whole on the page of the Oracle Challenger, and on no other page', () => {
  const chal = page('plain', 'oracle'), def = page('oracle', 'plain');
  const { ORACLE_CHAL_HARDENING_REV49, ...texts } = own;
  for (const [name, text] of Object.entries(texts)) {
    assert.ok(text.length > 200, name);
    assert.ok(chal.csys.includes(text), name);
    // Rule 41 reads the same for both seats today; each seat still has its own copy.
    if (name !== 'ORACLE_CHAL_R41') assert.ok(!def.dsys.includes(text) && !def.csys.includes(text) && !chal.dsys.includes(text), name);
  }
  assert.ok(page('plain', 'oracle', { includeRev49SummaryTag: true }).csys.includes(ORACLE_CHAL_HARDENING_REV49));
});

test('OCP-2 its texts are read from no text of the Defender', () => {
  const read = (f: string): string => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
  assert.ok(!/^import |\bREV50_[A-Z0-9_]+\b(?!.*=)|\$\{/m.test(read('../prompts/oracle_challenger_texts.ts').replace(/"(?:[^"\\]|\\.)*"/g, '""')));
  const build = read('../prompts/intake_prompts.ts').split('export function buildInitSystemPrompts')[1].split('// 2. VERBATIM')[0];
  assert.ok(!build.includes('adaptOraclePromptForChallenger('));
});
