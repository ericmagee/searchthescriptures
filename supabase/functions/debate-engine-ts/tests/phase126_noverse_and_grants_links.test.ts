import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  applyReadersLayersRule,
  areDistinctNoVerseQuotes,
  buildGrantsLayersSendBackPrompt,
  buildLayersSendBackPrompt,
  GRANTS_LAYERS_FORM_LINE,
  hasValidDecisionLayers,
  hasValidGrantLayers,
  listGrantsWithoutLayers,
  parseGrantLayersLine,
  READERS_ENFORCERS_LAYERS_RULE_130,
  READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE,
} from '../core/readers_layers_rule.ts';
import { checkEnforcerFourLayerSubstance } from '../core/panel_pipeline.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_DIR, '..', '..', '..');

function loadTs76(): { roundsText: string; kjvMap: Map<string, string> } {
  const raw = JSON.parse(fs.readFileSync(path.resolve(REPO_ROOT, 'inputs', 'ts76', 'checkpoint.json'), 'utf8'));
  const cp = Array.isArray(raw) ? raw[0] : (raw.checkpoint || raw);
  const roundsText = Object.values(cp.rounds || {}).filter(Boolean).join('\n\n');
  const kjvMap = new Map<string, string>();
  for (const rows of Object.values(cp.verse_sheets || {}) as Array<Array<{ book?: string; chapter?: number; verse?: number; text?: string }>>) {
    for (const r of rows || []) {
      if (r && r.book && r.text) {
        kjvMap.set(`${String(r.book).trim()} ${r.chapter}:${r.verse}`.toLowerCase(), String(r.text));
      }
    }
  }
  return { roundsText, kjvMap };
}

const TS76 = loadTs76();

test('NVGL-1 (WALL-17897 #1 + WALL-17898 #2 + WALL-17900 #4): exact verbatim 3 NO VERSE lines, Central Enforcer untouched, and Grants-only send-back form line reprint', () => {
  // 1a. core/readers_layers_rule.ts:15 verbatim
  assert.equal(
    READERS_ENFORCERS_LAYERS_RULE_130.includes(
      'Where the decision turns on the words of the record and on no verse, write `l1`: NO VERSE, and quote those words with their round tag. `l3` holds other words of the record, quoted with their round tag, or a supporting verse, whole. `links` holds one sentence for each. `l4` stands on both.',
    ),
    true,
    'READERS_ENFORCERS_LAYERS_RULE_130 must carry verbatim W1 Draft 1 line 1a',
  );
  // Central Enforcer variant MUST stay untouched without NO VERSE
  assert.equal(READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE.includes('NO VERSE'), false);

  // 1b. core/readers_layers_rule.ts Grants form line verbatim
  const expectedGrantsForm =
    'LAYERS: [L1] <verse whole, or NO VERSE and the quoted words of the record with their round tag> | [L2] <word, or NOT LAID> | [L3] <verses whole, or other quoted words of the record with their round tag> | [LINKS] L1: <the link from [L1] to your decision> L2: <the link from [L2] to your decision> L3: <the link from [L3] to your decision> | [L4] <your decision>';
  assert.equal(GRANTS_LAYERS_FORM_LINE, expectedGrantsForm);
  const grantsPrompt = applyReadersLayersRule(
    'Reply with ONE line per extracted entry and nothing else, in this exact format:\nIf neither side made any explicit grant',
    'GRANTS',
    true,
  );
  assert.equal(grantsPrompt.includes(expectedGrantsForm), true);

  // 1c. orchestrator/stages_rounds.ts:9281 (E-SYN) verbatim
  const stagesRoundsSrc = fs.readFileSync(path.resolve(ENGINE_DIR, 'orchestrator', 'stages_rounds.ts'), 'utf8');
  assert.equal(
    stagesRoundsSrc.includes(
      'Where the decision turns on the words of the record and on no verse, write [L1] NO VERSE, and quote those words with their round tag. [L3] holds other words of the record, quoted with their round tag, or a supporting verse, whole. [L4] stands on both.',
    ),
    true,
    'E-SYN rules must carry verbatim W1 Draft 1 line 1c',
  );

  // 4. WALL-17898 #2 + WALL-17900 #4: form line reprinted in GRANTS LIST send-back ONLY (not in JSON callers!)
  const sharedSb = buildLayersSendBackPrompt(['entries[0]']);
  assert.equal(sharedSb.includes('LAYERS: [L1]'), false, 'Shared JSON send-back must NOT print flat Grants form line');
  const grantsSb = buildGrantsLayersSendBackPrompt(['grant line 1']);
  assert.equal(grantsSb.startsWith(buildLayersSendBackPrompt(['grant line 1'])), true);
  assert.equal(grantsSb.includes(expectedGrantsForm), true, 'Grants send-back MUST reprint flat Grants form line');

  // Static caller verification: stages_rounds.ts uses buildGrantsLayersSendBackPrompt; JSON callers keep buildLayersSendBackPrompt
  assert.equal((stagesRoundsSrc.match(/buildGrantsLayersSendBackPrompt\(/g) || []).length, 1);
  const stagesDashboardSrc = fs.readFileSync(path.resolve(ENGINE_DIR, 'orchestrator', 'stages_dashboard.ts'), 'utf8');
  const stagesPanelSrc = fs.readFileSync(path.resolve(ENGINE_DIR, 'orchestrator', 'stages_panel.ts'), 'utf8');
  assert.equal((stagesDashboardSrc.match(/buildGrantsLayersSendBackPrompt\(/g) || []).length, 0);
  assert.equal((stagesPanelSrc.match(/buildGrantsLayersSendBackPrompt\(/g) || []).length, 0);
});

test('NVGL-2 (WALL-17897 #2 + WALL-17900 #2 a-e): two-layer NO VERSE check in hasValidDecisionLayers, hasValidGrantLayers, and E-SYN allowNoVerse (both sides alike)', () => {
  const defLine1 = 'Christ is truly flesh. He is of the seed of David and of Abraham.';
  const defSub = 'He is of the seed of David';
  const chalLine1 = 'the angel of the Lord appeared unto him in a dream';
  const chalSub = 'appeared unto him in a dream';
  assert.equal(TS76.roundsText.includes(defLine1), true);
  assert.equal(TS76.roundsText.includes(chalLine1), true);

  for (const [side, tag1, q1, q1Sub, tag2, q2] of [
    ['DEFENDER', '[CR2]', defLine1, defSub, '[DR2]', chalLine1],
    ['CHALLENGER', '[DR2]', chalLine1, chalSub, '[CR2]', defLine1],
  ] as const) {
    // --- A. hasValidDecisionLayers (JSON readers/oversight/P5/P6) ---
    // (a) two different lines pass
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: `NO VERSE ${tag1} "${q1}"`,
          l2: 'NOT LAID',
          l3: `${tag2} "${q2}"`,
          links: { l1: 'First quoted line states the claim.', l3: 'Second quoted line states the response.' },
          l4: `${side} comparison stands on both quoted lines.`,
        },
        true,
      ),
      true,
      `${side} Decision (a) two different lines must PASS`,
    );
    // (b) same line twice held (even re-cased/re-spaced/different round tag)
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: `NO VERSE ${tag1} "${q1}"`,
          l2: 'NOT LAID',
          l3: `${tag2} "${q1.toUpperCase().replace(/\./g, '!')}"`,
          links: { l1: 'First quoted line states the claim.', l3: 'Repeated line states the same.' },
          l4: `${side} comparison repeats one quote.`,
        },
        true,
      ),
      false,
      `${side} Decision (b) same line twice MUST BE HELD`,
    );
    // (c) part of first line in [L3] (and vice versa) held
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: `NO VERSE ${tag1} "${q1}"`,
          l2: 'NOT LAID',
          l3: `${tag1} "${q1Sub}"`,
          links: { l1: 'First line states the claim.', l3: 'Substring repeats part of first line.' },
          l4: `${side} substring counts as one quote.`,
        },
        true,
      ),
      false,
      `${side} Decision (c) part of first line MUST BE HELD`,
    );
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: `NO VERSE ${tag1} "${q1Sub}"`,
          l2: 'NOT LAID',
          l3: `${tag1} "${q1}"`,
          links: { l1: 'Short part states the claim.', l3: 'Longer containing line.' },
          l4: `${side} reverse substring counts as one quote.`,
        },
        true,
      ),
      false,
      `${side} Decision (c-rev) first line inside [L3] MUST BE HELD`,
    );
    // (d) one quoted line + supporting verse, whole, with NO round tag passes
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: `NO VERSE ${tag1} "${q1}"`,
          l2: 'NOT LAID',
          l3: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
          links: { l1: 'Quoted round line states the claim.', l3: 'Romans 1:3 supplies the supporting scripture.' },
          l4: `${side} decision stands on round line and Romans 1:3.`,
        },
        true,
      ),
      true,
      `${side} Decision (d) one quoted line + supporting verse with no round tag must PASS`,
    );
    // (e) bare NO VERSE with one line in [L3] held; single quoted line in [L1] alone held
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: 'NO VERSE',
          l2: 'NOT LAID',
          l3: `${tag1} "${q1}"`,
          links: { l1: 'No verse laid.', l3: 'Round line states it.' },
          l4: `${side} bare NO VERSE must not pass.`,
        },
        true,
      ),
      false,
      `${side} Decision (e) bare NO VERSE with one line in [L3] MUST BE HELD`,
    );
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: `NO VERSE ${tag1} "${q1}"`,
          l2: 'NOT LAID',
          l3: 'NOT LAID',
          links: { l1: 'Only one line quoted.' },
          l4: `${side} single quote alone must not pass.`,
        },
        true,
      ),
      false,
      `${side} Decision single quoted line alone MUST BE HELD`,
    );
    // Edge: non-canonical "ratio 2:1" without round tag MUST BE HELD, and duplicate quote containing "Matthew 1:18" inside quotes MUST BE HELD
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: `NO VERSE ${tag1} "${q1}"`,
          l2: 'NOT LAID',
          l3: 'ratio 2:1 "some unreferenced prose"',
          links: { l1: 'First line states it.', l3: 'Fake colon text.' },
          l4: `${side} fake colon ratio must not pass as a verse.`,
        },
        true,
      ),
      false,
      `${side} Decision non-canonical colon ratio without round tag MUST BE HELD`,
    );
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: `NO VERSE ${tag1} "In Matthew 1:18 Joseph is named"`,
          l2: 'NOT LAID',
          l3: `${tag2} "In Matthew 1:18 Joseph is named"`,
          links: { l1: 'First quote.', l3: 'Same quote repeated.' },
          l4: `${side} duplicate quote mentioning verse inside quotes MUST BE HELD.`,
        },
        true,
      ),
      false,
      `${side} Decision duplicate quote containing verse ref inside quotes MUST BE HELD`,
    );

    // --- B. hasValidGrantLayers (flat Grants lines) ---
    const makeGrant = (l1: string, l3: string) =>
      parseGrantLayersLine(
        `LAYERS: [L1] ${l1} | [L2] NOT LAID | [L3] ${l3} | [LINKS] L1: First layer carries it. L3: Second layer carries it. | [L4] ${side} grant stands on both.`,
      )!;

    assert.equal(hasValidGrantLayers(makeGrant(`NO VERSE ${tag1} "${q1}"`, `${tag2} "${q2}"`)), true, `${side} Grant (a) PASS`);
    assert.equal(hasValidGrantLayers(makeGrant(`NO VERSE ${tag1} "${q1}"`, `${tag2} "${q1}"`)), false, `${side} Grant (b) HELD`);
    assert.equal(hasValidGrantLayers(makeGrant(`NO VERSE ${tag1} "${q1}"`, `${tag1} "${q1Sub}"`)), false, `${side} Grant (c) HELD`);
    assert.equal(
      hasValidGrantLayers(
        makeGrant(
          `NO VERSE ${tag1} "${q1}"`,
          'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
        ),
      ),
      true,
      `${side} Grant (d) PASS`,
    );
    assert.equal(hasValidGrantLayers(makeGrant('NO VERSE', `${tag1} "${q1}"`)), false, `${side} Grant (e) HELD`);
    assert.equal(hasValidGrantLayers(makeGrant(`NO VERSE ${tag1} "${q1}"`, 'NOT LAID')), false, `${side} Grant single-quote HELD`);

    // --- C. E-SYN allowNoVerse: true (core/panel_pipeline.ts) ---
    const checkSyn = (l1: string, l3: string) =>
      checkEnforcerFourLayerSubstance(
        `[L1] ${l1} | [L2] NOT LAID | [L3] ${l3} | [L4] ${side} synthesis line checked against both quoted layers directly.`,
        'E-SYN',
        TS76.roundsText,
        TS76.kjvMap,
        { verdict: 'DISAGREE', flaggedLine: `Synthesis claim about ${side}.`, allowNoVerse: true },
      );

    assert.equal(checkSyn(`NO VERSE ${tag1} "${q1}"`, `${tag2} "${q2}"`).ok, true, `${side} E-SYN (a) PASS`);
    assert.equal(checkSyn(`NO VERSE ${tag1} "${q1}"`, `${tag2} "${q1}"`).ok, false, `${side} E-SYN (b) HELD`);
    assert.equal(checkSyn(`NO VERSE ${tag1} "${q1}"`, `${tag1} "${q1Sub}"`).ok, false, `${side} E-SYN (c) HELD`);
    assert.equal(
      checkSyn(
        `NO VERSE ${tag1} "${q1}"`,
        'Romans 1:3 "made of the seed of David according to the flesh"',
      ).ok,
      true,
      `${side} E-SYN (d) PASS`,
    );
    assert.equal(checkSyn('NO VERSE', `${tag1} "${q1}"`).ok, false, `${side} E-SYN (e) HELD`);
    // Edge: E-SYN distinct round quote that mentions a verse ref inside the debater's words passes; duplicate fails
    const roundsWithVerseMention = `${TS76.roundsText}\n${tag2} In Matthew 1:18 Joseph is not charged with sin.`;
    assert.equal(
      checkEnforcerFourLayerSubstance(
        `[L1] NO VERSE ${tag1} "${q1}" | [L2] NOT LAID | [L3] ${tag2} "In Matthew 1:18 Joseph is not charged with sin." | [L4] ${side} synthesis line checked against both distinct round quotes.`,
        'E-SYN',
        roundsWithVerseMention,
        TS76.kjvMap,
        { verdict: 'DISAGREE', flaggedLine: `Synthesis claim about ${side}.`, allowNoVerse: true },
      ).ok,
      true,
      `${side} E-SYN distinct round quote mentioning a verse ref inside quotes must PASS`,
    );
  }
});

test('NVGL-3 (WALL-17897 #3 + WALL-17900 #3): Grants [LINKS] parsed via coerceLinksToObject for every shown layer, both sides alike', () => {
  for (const [side, roundTag] of [
    ['DEFENDER', '[CR2]'],
    ['CHALLENGER', '[DR2]'],
  ] as const) {
    const grantHeader = `GRANT-LEDGER: ${side} -- ${roundTag} -- GRANT -- "Romans 1:3 names Davidic flesh." -- grants seed`;

    // 1. [L2] NOT LAID with NO L2 link -> PASSES
    const noL2Link =
      'LAYERS: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] NOT LAID | ' +
      '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | ' +
      '[LINKS] L1: Romans 1:3 states the fleshly seed. L3: Acts 2:30 confirms loins and flesh. | ' +
      `[L4] ${side} explicitly granted Davidic fleshly descent.`;
    assert.deepEqual(listGrantsWithoutLayers(`${grantHeader}\n${noL2Link}`), [], `${side} [L2] NOT LAID without L2 link must PASS`);

    // 2. [L2] NOT LAID with "L2: NOT LAID." written inside [LINKS] -> PASSES (`WALL-17900 #3`)
    const explicitL2NotLaidInLinks =
      'LAYERS: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] NOT LAID | ' +
      '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | ' +
      '[LINKS] L1: Romans 1:3 states the fleshly seed. L2: NOT LAID. L3: Acts 2:30 confirms loins and flesh. | ' +
      `[L4] ${side} explicitly granted Davidic fleshly descent.`;
    assert.deepEqual(
      listGrantsWithoutLayers(`${grantHeader}\n${explicitL2NotLaidInLinks}`),
      [],
      `${side} "L2: NOT LAID." in [LINKS] when [L2] is NOT LAID must PASS`,
    );

    // 3. One sentence for all in [LINKS] -> HELD (`WALL-17897 #3`, `WALL-17900 #3`)
    const oneSentenceLinks =
      'LAYERS: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] NOT LAID | ' +
      '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | ' +
      '[LINKS] Both Romans 1:3 and Acts 2:30 together establish the grant. | ' +
      `[L4] ${side} explicitly granted Davidic fleshly descent.`;
    assert.deepEqual(
      listGrantsWithoutLayers(`${grantHeader}\n${oneSentenceLinks}`),
      ['grant line 1'],
      `${side} one sentence for all in Grants [LINKS] MUST BE HELD`,
    );

    // 4. Link for L1 only when L3 is also shown -> HELD
    const l1OnlyLink =
      'LAYERS: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] NOT LAID | ' +
      '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | ' +
      '[LINKS] L1: Romans 1:3 states the fleshly seed. | ' +
      `[L4] ${side} explicitly granted Davidic fleshly descent.`;
    assert.deepEqual(
      listGrantsWithoutLayers(`${grantHeader}\n${l1OnlyLink}`),
      ['grant line 1'],
      `${side} L1-only link when L3 is shown MUST BE HELD`,
    );

    // 5. [L2] shown (sperma G4690) requires substantive L2 link (L2: NOT LAID. held when L2 is shown!)
    const l2ShownWithNotLaidLink =
      'LAYERS: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] sperma (G4690) | ' +
      '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | ' +
      '[LINKS] L1: Romans 1:3 states the fleshly seed. L2: NOT LAID. L3: Acts 2:30 confirms loins and flesh. | ' +
      `[L4] ${side} explicitly granted Davidic fleshly descent.`;
    assert.deepEqual(
      listGrantsWithoutLayers(`${grantHeader}\n${l2ShownWithNotLaidLink}`),
      ['grant line 1'],
      `${side} shown [L2] with L2: NOT LAID. in [LINKS] MUST BE HELD`,
    );

    const l2ShownWithAllLinks =
      'LAYERS: [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] sperma (G4690) | ' +
      '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | ' +
      '[LINKS] L1: Romans 1:3 states the fleshly seed. L2: sperma (G4690) confirms seed. L3: Acts 2:30 confirms loins and flesh. | ' +
      `[L4] ${side} explicitly granted Davidic fleshly descent.`;
    assert.deepEqual(
      listGrantsWithoutLayers(`${grantHeader}\n${l2ShownWithAllLinks}`),
      [],
      `${side} shown [L2] with substantive L1/L2/L3 links must PASS`,
    );
  }
});

test('NVGL-4 (WALL-17938 F1 + F2): inner quote marks, whole-word containment symmetry, and NO VERSE missing [L3] link held', () => {
  // F1: W3 exact stored-grant pair with inner quotes ("with" vs "within") must PASS in BOTH orders
  const innerA = 'I grant that Genesis 4:1 joins "knew" with "conceived".';
  const innerB = 'I grant that Mary, Philip and the people call Joseph his father, and that usage is within *nomizo*.';
  const lkBoth = { l1: 'First quoted line states the grant.', l3: 'Second quoted line states the other grant.' };

  for (const [label, l1, l3, want] of [
    ['F1 A then B (inner quotes, with vs within)', `NO VERSE [CR2] "${innerA}"`, `[CR2] "${innerB}"`, true],
    ['F1 B then A (reversed order, symmetry)', `NO VERSE [CR2] "${innerB}"`, `[CR2] "${innerA}"`, true],
    ['F1 same inner-quote line twice', `NO VERSE [CR2] "${innerA}"`, `[CR2] "${innerA}"`, false],
    ['F1 part of first inner-quote line', `NO VERSE [CR2] "${innerA}"`, `[CR2] "Genesis 4:1 joins "knew" with"`, false],
    ['F1 first line part of second', `NO VERSE [CR2] "that usage is within"`, `[CR2] "${innerB}"`, false],
    ['F1 same line, other case and marks', `NO VERSE [CR2] "${innerB}"`, `[CR2] "${innerB.toUpperCase().replace(/[.,*]/g, '')}"`, false],
    ['F1 L3 holds first line and a new distinct line', `NO VERSE [CR2] "${innerA}"`, `[CR2] "${innerA}" [DR3] "${innerB}"`, true],
    ['F1 duplicate line with verse ref between inner quotes', 'NO VERSE [CR2] "The word "knew" in Genesis 4:1 joins with "conceived"."', '[DR2] "The word "knew" in Genesis 4:1 joins with "conceived"."', false],
  ] as const) {
    assert.equal(
      hasValidDecisionLayers({ l1, l2: 'NOT LAID', l3, links: lkBoth, l4: 'The decision stands on both quoted lines.' }, true),
      want,
      `Decision ${label}`,
    );
    const grantParsed = parseGrantLayersLine(
      `LAYERS: [L1] ${l1} | [L2] NOT LAID | [L3] ${l3} | [LINKS] L1: First line states the grant. L3: Second line states the other grant. | [L4] The grant stands on both quoted lines.`,
    )!;
    assert.equal(hasValidGrantLayers(grantParsed), want, `Grant ${label}`);
  }

  // Whole-word containment unit check directly on areDistinctNoVerseQuotes
  assert.equal(areDistinctNoVerseQuotes(['with'], ['within']), true, '"with" must NOT match inside "within"');
  assert.equal(areDistinctNoVerseQuotes(['within'], ['with']), true, '"within" vs "with" must be symmetric');
  assert.equal(areDistinctNoVerseQuotes(['with'], ['joins knew with conceived']), false, 'whole word "with" inside quote counts as overlap');

  // F2: NO VERSE decision with two distinct quoted lines and a link for [L1] ONLY (no [L3] link) MUST BE HELD (both sides)
  for (const [side, tag1, tag2] of [
    ['DEFENDER', '[CR2]', '[DR2]'],
    ['CHALLENGER', '[DR2]', '[CR2]'],
  ] as const) {
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: `NO VERSE ${tag1} "${innerA}"`,
          l2: 'NOT LAID',
          l3: `${tag2} "${innerB}"`,
          links: { l1: 'First quoted line states the grant.' },
          l4: `${side} decision missing L3 link must be held.`,
        },
        true,
      ),
      false,
      `${side} Decision F2 (object links, L1 only, no L3 link) MUST BE HELD`,
    );
    assert.equal(
      hasValidDecisionLayers(
        {
          l1: `NO VERSE ${tag1} "${innerA}"`,
          l2: 'NOT LAID',
          l3: `${tag2} "${innerB}"`,
          links: 'L1: First quoted line states the grant.',
          l4: `${side} decision missing L3 link (string links) must be held.`,
        },
        true,
      ),
      false,
      `${side} Decision F2 (string links, L1 only, no L3 link) MUST BE HELD`,
    );
    const grantMissingL3Link = parseGrantLayersLine(
      `LAYERS: [L1] NO VERSE ${tag1} "${innerA}" | [L2] NOT LAID | [L3] ${tag2} "${innerB}" | [LINKS] L1: First quoted line states the grant. | [L4] ${side} grant missing L3 link must be held.`,
    )!;
    assert.equal(
      hasValidGrantLayers(grantMissingL3Link),
      false,
      `${side} Grant F2 (L1 only, no L3 link) MUST BE HELD`,
    );
  }
});
