import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import { parseAssumeAndPressReply } from '../orchestrator/stages_rounds.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_ENFORCER = { api_model: 'gpt-6.2-sol', max_tokens: 16000 };

test('AC-1: runAssumeCheckBuild prints [L3]/[L4] and whole pressing blocks from RD[side] (DR2 for DEFENDER, CR3 for CHALLENGER)', () => {
  const rounds = {
    cr1: '## LINK 1: "Joseph is of the house of David."\n[L1] Luke 1:27 "of the house of David"\n[L2] oikos (G3624)\n[L3] Luke 2:4 "of the house and lineage of David"\n[L4] Inference: Joseph carries the named Davidic line.',
    gr1: '## LINK 2: "The angel announces a Spirit-sourced conception."\n[L1] Luke 1:35 "The Holy Ghost shall come upon thee"\n[L2] eperchomai (G1904)\n[L3] Luke 1:34 "How shall this be, seeing I know not a man?"\n[L4] Inference: God acts directly upon Mary.',
    cr2: 'Defender rebuttal.',
    gr2: [
      'Challenger rebuttal prose.',
      '## UNSUPPORTED-L4 PREMISES',
      '',
      '1. LINK 1: "Joseph knew Mary within the espousal."',
      'STEP: knowing before taking -- ASSUMES: Joseph knew Mary -- ROWS GIVE: Matthew 1:18 "before they came together"',
      'PRESSED WITH:',
      'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost" -- MEANS: She was with child before union. -- [L2] synerchomai (G4905) | [L3] 1 Corinthians 7:5 "and come together again" | [L4] Inference: Coming together marks marital union. | PROVEN IN [DR1] LINK 2',
      'Luke 1:34 "How shall this be, seeing I know not a man?" -- MEANS: Mary knows no man at the hour of speaking. -- [L2] ginosko (G1097) | [L3] Luke 1:35 "The Holy Ghost shall come upon thee"',
      '',
      '[L4] Block note: Challenger holds both pressed witnesses together against Defender LINK 1.',
      '',
      'PREMISE COUNT: 1',
    ].join('\n'),
    cr3: [
      '## LINK 1: SUPPORTED',
      '[L1] Matthew 1:20 "Joseph, thou son of David"',
      '',
      "## CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '',
      '1. LINK 1: "His flesh came through Mary alone."',
      'STEP: flesh through Mary -- ASSUMES: Mary is of David -- ROWS GIVE: Galatians 4:4 "made of a woman"',
      'PRESSED WITH:',
      'Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda" -- MEANS: Descent from Juda stands on a stated father line. -- [L2] prodelos (G4271) | [L3] Numbers 1:2 "by the house of their fathers" | [L4] Inference: A stated father line carries Judah descent. | PROVEN IN [CR1] LINK 1',
      '',
      'PREMISE COUNT: 1',
    ].join('\n'),
    dr3: '## LINK 1: SUPPORTED\n[L1] Luke 1:42 "blessed is the fruit of thy womb"',
  };

  const out = runAssumeCheckBuild({
    init_seats: { run_token: 'ac-code-1' },
    resolve_seats: { enforcer: BASE_ENFORCER },
    rounds,
    l2_sheets: {
      D4: [
        'G4905 synerchomai: to come together.',
        'G1097 ginosko: to know.',
        'G1904 eperchomai: to come upon.',
        'G3624 oikos: a house.',
        'G4271 prodelos: plain before all men.',
      ].join('\n'),
    },
  })[0];

  assert.equal(out.acx_skip, false);
  if (out.acx_skip) return;

  assert.equal(out.presses.length, 3);
  const defP1 = out.presses[0];
  const defP2 = out.presses[1];
  const chalP1 = out.presses[2];

  assert.equal(defP1.side, 'DEFENDER');
  assert.equal(defP1.pressing_round, 'DR2');
  assert.equal(defP1.l2, 'synerchomai (G4905)');
  assert.equal(defP1.l3, '1 Corinthians 7:5 "and come together again"');
  assert.equal(defP1.l4, 'Inference: Coming together marks marital union.');
  assert.ok(defP1.pressing_block?.includes('[L4] Block note: Challenger holds both pressed witnesses together'), 'Defender pressing block keeps multi-line [L4]');
  assert.ok(!defP1.pressing_block?.includes('PREMISE COUNT: 1'), 'trailing PREMISE COUNT stripped from pressing_block');

  assert.equal(defP2.side, 'DEFENDER');
  assert.equal(defP2.pressing_round, 'DR2');
  assert.equal(defP2.l3, 'Luke 1:35 "The Holy Ghost shall come upon thee"');

  assert.equal(chalP1.side, 'CHALLENGER');
  assert.equal(chalP1.pressing_round, 'CR3');
  assert.equal(chalP1.l2, 'prodelos (G4271)');
  assert.equal(chalP1.l3, 'Numbers 1:2 "by the house of their fathers"');
  assert.equal(chalP1.l4, 'Inference: A stated father line carries Judah descent.');
  assert.ok(chalP1.pressing_block?.includes('STEP: flesh through Mary'), 'Challenger pressing block pulled from CR3');
  assert.ok(!chalP1.pressing_block?.includes('PREMISE COUNT: 1'), 'trailing PREMISE COUNT stripped from Challenger pressing_block');

  const user = out.body.messages[1].content;
  assert.ok(
    user.includes('PRESS: DEFENDER PREMISE 1 (LINK 1) -- Matthew 1:18') &&
      user.includes('-- [L2] synerchomai (G4905) -- [L3] 1 Corinthians 7:5 "and come together again" -- [L4] Inference: Coming together marks marital union.'),
    'PRESS line includes [L2], [L3], and [L4]',
  );
  assert.ok(
    user.includes('THE PRESSING BLOCK, DEFENDER PREMISE 1 (LINK 1) [DR2]:'),
    'Defender pressing block header names [DR2]',
  );
  assert.ok(
    user.includes('THE PRESSING BLOCK, CHALLENGER PREMISE 1 (LINK 1) [CR3]:'),
    'Challenger pressing block header names [CR3]',
  );
  assert.equal(
    user.split('THE PRESSING BLOCK, DEFENDER PREMISE 1 (LINK 1) [DR2]:').length - 1,
    1,
    'pressing block deduplicated once per (side, n) even with multiple presses on premise 1',
  );
  assert.ok(
    user.includes('REFERENCED BLOCK, [DR1] LINK 2:') && user.includes('The angel announces a Spirit-sourced conception.'),
    'referenced [DR1] LINK 2 block printed whole',
  );
  assert.ok(
    user.includes('REFERENCED BLOCK, [CR1] LINK 1:') && user.includes('Joseph is of the house of David.'),
    'referenced [CR1] LINK 1 block printed whole',
  );
  assert.ok(
    user.includes('G1904 eperchomai:') && user.includes('G3624 oikos:'),
    'Strong numbers from referenced R1-R3 blocks are matched into [L2] lexical entries',
  );
});

test('AC-2: long >1400-char press line preserves full line and trailing [L4] without 1200-char truncation', () => {
  const padding = 'word '.repeat(260).trim();
  const longLine =
    `Romans 1:3 "made of the seed of David according to the flesh" -- MEANS: ${padding} -- [L2] sperma (G4690) | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [L4] Inference: Tail layer survives past 1200 chars.`;
  assert.ok(longLine.length > 1400);

  const out = runAssumeCheckBuild({
    init_seats: { run_token: 'ac-code-2' },
    resolve_seats: { enforcer: BASE_ENFORCER },
    rounds: {
      cr1: '[L1] Romans 1:3 "made of the seed of David according to the flesh"',
      gr1: '[L1] Acts 2:30 "of the fruit of his loins, according to the flesh"',
      cr2: 'Reply.',
      gr2: `## UNSUPPORTED-L4 PREMISES\n\n1. LINK 1: "Seed claim."\nPRESSED WITH:\n${longLine}\n`,
      cr3: 'Reply.',
      dr3: 'Reply.',
    },
  })[0];

  assert.equal(out.acx_skip, false);
  if (out.acx_skip) return;

  assert.equal(out.presses.length, 1);
  assert.equal(out.presses[0].line, longLine);
  assert.equal(out.presses[0].l4, 'Inference: Tail layer survives past 1200 chars.');
  assert.ok(out.body.messages[1].content.includes('Inference: Tail layer survives past 1200 chars.'));
});

test('AC-3: parseAssumeAndPressReply accepts both INFERRED and legacy INFERRED ACT while excluding both from both_not_stated', () => {
  const reply = [
    'ASSUME-CHECK: DEFENDER PREMISE 1 -- FACT 1 "Joseph knew Mary within the espousal" -- INFERRED -- [L1] Matthew 1:19 "Joseph her husband" | [L3] Genesis 4:1 "Adam knew Eve his wife" | [L4] Footed inference.',
    'ASSUME-CHECK: CHALLENGER PREMISE 2 -- FACT 1 "a knowing took place" -- INFERRED ACT -- [L1] Luke 1:34 "seeing I know not a man" | [L3] Matthew 1:25 "knew her not till" | [L4] Legacy inferred act.',
    'ASSUME-CHECK: DEFENDER PREMISE 3 \u2014 FACT 2 "extra whitespace inferred" \u2014 inferred   act \u2014 [L1] Luke 2:48 "thy father and I" | [L3] John 6:42 "son of Joseph" | [L4] Normalized.',
    'ASSUME-CHECK: CHALLENGER PREMISE 4 \u2013 FACT 1 "Mary is of the tribe of Judah" \u2013 NOT STATED \u2013 [L1] Luke 1:27 "of the house of David" | [L3] Luke 1:36 "thy cousin Elisabeth" | [L4] Unstated tribe.',
    'ASSUME-CHECK: DEFENDER PREMISE 5 -- FACT 1 "Joseph is of the house of David" -- STATED -- [L1] Luke 1:27 "of the house of David" | [L3] Luke 2:4 "house and lineage of David" | [L4] Explicitly stated.',
  ].join('\n');

  const parsed = parseAssumeAndPressReply(reply, 'stop');
  assert.equal(parsed.assume_facts.length, 5);
  assert.equal(parsed.assume_facts[0].status, 'INFERRED');
  assert.equal(parsed.assume_facts[1].status, 'INFERRED ACT');
  assert.equal(parsed.assume_facts[2].status, 'INFERRED ACT');
  assert.equal(parsed.assume_facts[3].status, 'NOT STATED');
  assert.equal(parsed.assume_facts[4].status, 'STATED');

  assert.equal(parsed.both_not_stated.length, 1);
  assert.equal(parsed.both_not_stated[0].side, 'CHALLENGER');
  assert.equal(parsed.both_not_stated[0].premise_num, 4);
  assert.equal(parsed.both_not_stated[0].fact, 'Mary is of the tribe of Judah');
});

test('AC-4: preservation guardrails intact (original_words.ts anchors, zero DG-n leaks, zero prompt changes)', () => {
  const srcPath = path.resolve(__dirname, '../handlers/assume_check_build.ts');
  const src = fs.readFileSync(srcPath, 'utf8');
  assert.ok(src.includes('You are the assumption enforcer.'), 'preserves TESTS_A_PREMISE anchor 1');
  assert.ok(src.includes('TASK 2, PRESS-CHECK.'), 'preserves TESTS_A_PREMISE anchor 2');
  assert.ok(src.includes('Your one task: '), 'preserves PFT replace anchor');
  assert.equal(/DG-\d+/i.test(src), false, 'assume_check_build.ts must not introduce DG-<n> tokens');
});

test('AC-5 (DEF-AC-1..4 regressions): LINK C5/D1 parsing, bold PREMISE COUNT/heading stripping, modern ## D1./### LINK D1: refs, and space-separated [L2]/[L3]/[L4]', () => {
  const rounds = {
    cr1: '## D1. Seed from David\n[L1] 2 Samuel 7:12 "which shall proceed out of thy bowels"\n[L4] Inference: Davidic seed is bodily.\n\n### LINK D2: House of the fathers\n[L1] Numbers 1:2 "by the house of their fathers"',
    gr1: '## C1. Angelic announcement\n[L1] Luke 1:34 "How shall this be, seeing I know not a man?"\n\n1. LINK C5: Mary carries the flesh\n[L1] Galatians 4:4 "made of a woman"',
    cr2: 'Reply.',
    gr2: [
      '## UNSUPPORTED-L4 PREMISES',
      '',
      '1. LINK D1: "Joseph knew Mary."',
      'PRESSED WITH:',
      'Luke 1:34 "How shall this be, seeing I know not a man?" -- MEANS: Present state. [L2] ginosko (G1097) [L3] Luke 1:35 "come upon thee" [L4] Inference: Space separated. | PROVEN IN [DR1] LINK 1',
      '',
      '**PREMISE COUNT:** 1',
      '**SUMMARY OF CONCESSIONS**',
      'Defender conceded nothing here.',
    ].join('\n'),
    cr3: [
      "## CHALLENGER'S UNSUPPORTED-L4 PREMISES",
      '',
      '1. LINK C5: "His flesh came through Mary alone."',
      'PRESSED WITH:',
      '2 Samuel 7:12 "which shall proceed out of thy bowels" -- MEANS: Seed comes from David. -- [L2] zera (H2233) | [L3] Acts 2:30 "fruit of his loins" | PROVEN IN [CR1] LINK 1 and [CR1] LINK 2',
      '',
      '#### Trailing H4 Section',
      'Should not leak into pressing block.',
    ].join('\n'),
    dr3: 'Reply.',
  };

  const out = runAssumeCheckBuild({
    init_seats: { run_token: 'ac-code-5' },
    resolve_seats: { enforcer: BASE_ENFORCER },
    rounds,
  })[0];
  assert.equal(out.acx_skip, false);
  if (out.acx_skip) return;

  const defP = out.presses.find(p => p.side === 'DEFENDER')!;
  const chalP = out.presses.find(p => p.side === 'CHALLENGER')!;

  // DEF-AC-1: LINK D1 -> 1, LINK C5 -> 5 (not fallback k+1=1)
  assert.equal(defP.link, 1);
  assert.equal(chalP.link, 5);

  // DEF-AC-2: bold PREMISE COUNT, bold ALL-CAPS heading, and H4 heading stripped
  assert.ok(!defP.pressing_block?.includes('PREMISE COUNT'), 'bold PREMISE COUNT stripped');
  assert.ok(!defP.pressing_block?.includes('SUMMARY OF CONCESSIONS'), 'bold ALL-CAPS heading stripped');
  assert.ok(!chalP.pressing_block?.includes('Trailing H4 Section'), 'H4 heading stripped');

  // DEF-AC-3: resolves modern ## D1., ### LINK D2:, ## C1. even when linkToken is bare "1"/"2"
  const user = out.body.messages[1].content;
  assert.ok(user.includes('REFERENCED BLOCK, [DR1] LINK 1:') && user.includes('Angelic announcement'), 'resolves ## C1. from bare [DR1] LINK 1');
  assert.ok(user.includes('REFERENCED BLOCK, [CR1] LINK 1:') && user.includes('Seed from David'), 'resolves ## D1. from bare [CR1] LINK 1');
  assert.ok(user.includes('REFERENCED BLOCK, [CR1] LINK 2:') && user.includes('House of the fathers'), 'resolves ### LINK D2: from bare [CR1] LINK 2');

  // DEF-AC-4: space-separated [L2]/[L3]/[L4] cleanly split with zero tripling
  assert.equal(defP.means, 'Present state.');
  assert.equal(defP.l2, 'ginosko (G1097)');
  assert.equal(defP.l3, 'Luke 1:35 "come upon thee"');
  assert.equal(defP.l4, 'Inference: Space separated.');
  const pressLine = user.split('\n').find(l => l.startsWith('PRESS: DEFENDER PREMISE 1')) || '';
  assert.equal(
    pressLine.split('Inference: Space separated.').length - 1,
    1,
    `Space-separated [L4] must appear exactly once on PRESS line, got: ${pressLine}`,
  );
  assert.ok(user.includes('THE PRESSING BLOCK, CHALLENGER PREMISE 1 (LINK 5) [CR3]:'), 'Challenger pressing block header carries exact LINK 5');
});

test('AC-6 (DEF-AC-5 & DEF-AC-6 regressions): mixed-case bold prose & **PRESSED WITH**: preserved, no cross-line ref stitching, and space-separated PROVEN IN stripped', () => {
  const rounds = {
    cr1: '## D1. Seed from David\n[L1] 2 Samuel 7:12 "which shall proceed out of thy bowels"\n\n## D2. House of the fathers\n[L1] Numbers 1:2 "by the house of their fathers"',
    gr1: '## C1. Angelic announcement\n[L1] Luke 1:34 "How shall this be, seeing I know not a man?"\n\n## C2. Overshadowing\n[L1] Luke 1:35 "The Holy Ghost shall come upon thee"',
    cr2: 'Reply.',
    gr2: [
      '## UNSUPPORTED-L4 PREMISES',
      '',
      '1. LINK D2: Test claim referencing [CR1] LINK 1 and [DR1] LINK 2.',
      '**My answer** to the defender is grounded in the text.',
      '**Matthew** 1:20 names Joseph and Mary.',
      '**PRESSED WITH**:',
      'PRESSED WITH:',
      'Luke 1:34 "How shall this be, seeing I know not a man?" -- MEANS: Present state. [L2] ginosko (G1097) [L4] Inference: No trailing proven. PROVEN IN [DR1] LINK 1',
      '',
      '**CLOSING SUMMARY**',
      'Trailing summary must be stripped.',
    ].join('\n'),
    cr3: 'Reply.',
    dr3: 'Reply.',
  };

  const out = runAssumeCheckBuild({
    init_seats: { run_token: 'ac-code-6' },
    resolve_seats: { enforcer: BASE_ENFORCER },
    rounds,
  })[0];
  assert.equal(out.acx_skip, false);
  if (out.acx_skip) return;

  const p = out.presses[0];
  assert.equal(p.link, 2);
  // DEF-AC-5: mixed-case bold lines and **PRESSED WITH**: stay intact; standalone ALL-CAPS bold section heading stripped
  assert.ok(p.pressing_block?.includes('**My answer** to the defender'), 'mixed-case bold prose preserved');
  assert.ok(p.pressing_block?.includes('**Matthew** 1:20 names Joseph'), 'mixed-case bold book name preserved');
  assert.ok(p.pressing_block?.includes('**PRESSED WITH**:'), 'bold PRESSED WITH preserved');
  assert.ok(p.pressing_block?.includes('Inference: No trailing proven.'), 'press line after bold prose preserved');
  assert.ok(!p.pressing_block?.includes('CLOSING SUMMARY'), 'standalone ALL-CAPS bold heading stripped');

  // DEF-AC-6: strictly [CR1] LINK 1, [DR1] LINK 2, and [DR1] LINK 1 (from PROVEN IN); ZERO bogus [CR1] LINK D2
  const refLabels = (p.referenced_blocks || []).map(r => r.label);
  assert.ok(refLabels.includes('[CR1] LINK 1'), 'keeps legitimate [CR1] LINK 1');
  assert.ok(refLabels.includes('[DR1] LINK 2'), 'keeps legitimate [DR1] LINK 2');
  assert.ok(refLabels.includes('[DR1] LINK 1'), 'keeps legitimate [DR1] LINK 1');
  assert.ok(!refLabels.includes('[CR1] LINK D2'), `must not cross-stitch header LINK D2 to [CR1], got: ${JSON.stringify(refLabels)}`);

  // Space-separated PROVEN IN stripped from l4
  assert.equal(p.l4, 'Inference: No trailing proven.');
});
