import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { checkEnforcerFourLayerSubstance } from '../core/panel_pipeline.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_DIR, '..', '..', '..');

interface StoredRunFixture {
  name: string;
  roundsText: string;
  kjvMap: Map<string, string>;
  rounds: Record<string, string>;
}

function loadStoredCheckpoint(relInputsPath: string): StoredRunFixture {
  const fullPath = path.resolve(REPO_ROOT, relInputsPath);
  const raw = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  const cp = Array.isArray(raw) ? raw[0] : (raw.checkpoint || raw);
  const rounds: Record<string, string> = cp.rounds || {};
  const roundsText = Object.values(rounds).filter(Boolean).join('\n\n');
  const kjvMap = new Map<string, string>();
  for (const rows of Object.values(cp.verse_sheets || {}) as Array<Array<{ book?: string; chapter?: number; verse?: number; text?: string }>>) {
    for (const r of rows || []) {
      if (r && r.book && r.text) {
        kjvMap.set(`${String(r.book).trim()} ${r.chapter}:${r.verse}`.toLowerCase(), String(r.text));
      }
    }
  }
  return { name: relInputsPath, roundsText, kjvMap, rounds };
}

function findOptionalTs78Fixture(): StoredRunFixture | null {
  const envPath = String(process.env.TS78_CHECKPOINT_PATH || '').trim();
  const candidates = [
    ...(envPath ? [envPath] : []),
    path.resolve(REPO_ROOT, 'inputs', 'ts78', 'checkpoint.json'),
  ];
  for (const cand of candidates) {
    if (fs.existsSync(cand)) {
      const raw = JSON.parse(fs.readFileSync(cand, 'utf8'));
      const cp = Array.isArray(raw) ? raw[0] : (raw.checkpoint || raw);
      const rounds: Record<string, string> = cp.rounds || {};
      const roundsText = Object.values(rounds).filter(Boolean).join('\n\n');
      const kjvMap = new Map<string, string>();
      for (const rows of Object.values(cp.verse_sheets || {}) as Array<Array<{ book?: string; chapter?: number; verse?: number; text?: string }>>) {
        for (const r of rows || []) {
          if (r && r.book && r.text) {
            kjvMap.set(`${String(r.book).trim()} ${r.chapter}:${r.verse}`.toLowerCase(), String(r.text));
          }
        }
      }
      return { name: 'inputs/ts78/checkpoint.json', roundsText, kjvMap, rounds };
    }
  }
  return null;
}

const TS74 = loadStoredCheckpoint('inputs/ts74/checkpoint.json');
const TS76 = loadStoredCheckpoint('inputs/ts76/checkpoint.json');
const TS78_OPT = findOptionalTs78Fixture();

function makeFourLayerLine(l2: string, side: 'DEFENDER' | 'CHALLENGER'): string {
  const who = side === 'DEFENDER' ? 'Defender' : 'Challenger';
  return (
    '[L1] Romans 1:3 "made of the seed of David according to the flesh" | ' +
    `[L2] ${l2} | ` +
    '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | ' +
    `[L4] ${who} links Romans 1:3 and Acts 2:30 on fleshly Davidic descent directly.`
  );
}

test('F2-1 (WALL-17884 #3a + WALL-17887 #2): [L2] NOT LAID stripped before word search on real stored rounds containing "laid"', () => {
  const fixtures = [TS74, TS76, ...(TS78_OPT ? [TS78_OPT] : [])];
  for (const fx of fixtures) {
    assert.equal(/\blaid\b/i.test(fx.roundsText), true, `${fx.name} real rounds must contain literal "laid"`);

    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      for (const verdict of ['AGREE', 'DISAGREE'] as const) {
        // Without word at issue: NOT LAID alone or with trailing reason passes on both sides
        for (const seg of [
          'NOT LAID',
          'NOT LAID.',
          'NOT LAID -- no Greek word in rounds',
          'NOT LAID - omitted on sheet',
          'NOT LAID: no lexical entry laid',
          'NOT LAID, not supplied',
          'NOT LAID (absent from sheet)',
        ]) {
          const chk = checkEnforcerFourLayerSubstance(
            makeFourLayerLine(seg, side),
            'E-CLOSECON',
            fx.roundsText,
            fx.kjvMap,
            {
              verdict,
              flaggedLine: `${side} compares Romans 1:3 and Acts 2:30 without naming an original word.`,
            },
          );
          assert.equal(
            chk.ok,
            true,
            `${fx.name} ${side} ${verdict} "[L2] ${seg}" (!wordAtIssue) should PASS; got: ${chk.reason}`,
          );
        }

        // With word at issue: NOT LAID MUST BE HELD even though "laid" stands in real rounds
        // and even when the trailing reason cites a real Strong's number!
        for (const seg of [
          'NOT LAID',
          'NOT LAID -- no Greek word in rounds',
          'NOT LAID -- G1080 was not laid',
        ]) {
          const chk = checkEnforcerFourLayerSubstance(
            makeFourLayerLine(seg, side),
            'E-CLOSECON',
            fx.roundsText,
            fx.kjvMap,
            {
              verdict,
              flaggedLine: `${side} presses Greek gennao (G1080) as decisive for paternity.`,
            },
          );
          assert.equal(
            chk.ok,
            false,
            `${fx.name} ${side} ${verdict} "[L2] ${seg}" (wordAtIssue=true) MUST BE HELD`,
          );
          assert.ok(
            chk.missing.some(m => m.includes('[L2] absent when a Hebrew/Greek or Strongs word is at issue')),
            `Expected [L2] absent hold, got: ${chk.missing.join('; ')}`,
          );
        }
      }
    }
  }
});

test('F2-2 (WALL-17891 #3 + WALL-17895 + WALL-17896 #2): plain-English [L2], 5 stored forms, 3 stored Greek lines, and laid transliterations', () => {
  const fixtures = [TS74, TS76, ...(TS78_OPT ? [TS78_OPT] : [])];
  const fiveStoredForms = [
    'Not at issue',
    'No lexical issue',
    'No lexical dispute',
    'No lexical change at issue',
    '(the issue is whose house is named)',
  ];

  for (const fx of fixtures) {
    assert.equal(/\bseed\b/i.test(fx.roundsText), true, `${fx.name} real rounds must contain English "seed"`);

    for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
      // 1. All 5 stored forms + plain English "seed" PASS as left-out when !wordAtIssue and [L1]+[L3] stand
      for (const seg of [...fiveStoredForms, 'seed']) {
        const passNoWord = checkEnforcerFourLayerSubstance(
          makeFourLayerLine(seg, side),
          'E-ASSUME',
          fx.roundsText,
          fx.kjvMap,
          {
            verdict: 'AGREE',
            flaggedLine: `${side} links Romans 1:3 and Acts 2:30 without naming an original word.`,
          },
        );
        assert.equal(
          passNoWord.ok,
          true,
          `${fx.name} ${side} "[L2] ${seg}" (!wordAtIssue) must pass as left out; got: ${passNoWord.reason}`,
        );

        // With wordAtIssue === true, EVERY ONE of the 5 forms and plain English "seed" MUST BE HELD!
        const holdWord = checkEnforcerFourLayerSubstance(
          makeFourLayerLine(seg, side),
          'E-ASSUME',
          fx.roundsText,
          fx.kjvMap,
          {
            verdict: 'AGREE',
            flaggedLine: `${side} presses Greek sperma (G4690) as biological seed.`,
          },
        );
        assert.equal(
          holdWord.ok,
          false,
          `${fx.name} ${side} "[L2] ${seg}" (wordAtIssue=true) MUST BE HELD`,
        );
      }

      // 2. "[L2] seed" NEVER counts as a second lower layer (single-verse [L1] + [L2] seed without [L3] is HELD)
      const seedSingleVerse =
        '[L1] Romans 1:3 "made of the seed of David according to the flesh" | ' +
        '[L2] seed | ' +
        `[L4] ${side} reads Romans 1:3 as naming Davidic descent in the flesh.`;
      const seedSingleChk = checkEnforcerFourLayerSubstance(
        seedSingleVerse,
        'E-COL',
        fx.roundsText,
        fx.kjvMap,
        { verdict: 'DISAGREE', flaggedLine: `${side} cites Romans 1:3 alone.` },
      );
      assert.equal(seedSingleChk.ok, false, `${fx.name} ${side} single-verse [L1]+[L2] seed MUST BE HELD`);

      // 3. Fabricated Strong's number and fabricated Greek script STILL FAIL even when !wordAtIssue
      const fakeStrongs = checkEnforcerFourLayerSubstance(
        makeFourLayerLine('bogusword (G99999)', side),
        'E-ASSUME',
        fx.roundsText,
        fx.kjvMap,
        { verdict: 'AGREE', flaggedLine: `${side} states fleshly descent.` },
      );
      assert.equal(fakeStrongs.ok, false, `${fx.name} ${side} fabricated Strong's G99999 must fail`);

      const fakeGreek = checkEnforcerFourLayerSubstance(
        makeFourLayerLine('ἀγάπη (agape)', side),
        'E-ASSUME',
        fx.roundsText,
        fx.kjvMap,
        { verdict: 'AGREE', flaggedLine: `${side} states fleshly descent.` },
      );
      assert.equal(fakeGreek.ok, false, `${fx.name} ${side} unlaid Greek word must fail`);

      // WALL-17920 (WL-B5b): named made-up/unlaid words MUST BE HELD even when no word is at issue,
      // while "The Greek word is not laid in the rounds" and "the word for seed is not laid" PASS when
      // no word is at issue and are HELD when a word is at issue.
      for (const bogusL2 of [
        'the word inventedterm means whatever I claim',
        'the Greek word bogusfake means nothing',
        'ekklesia',
      ]) {
        const bogusChk = checkEnforcerFourLayerSubstance(
          makeFourLayerLine(bogusL2, side),
          'E-ASSUME',
          fx.roundsText,
          fx.kjvMap,
          { verdict: 'AGREE', flaggedLine: `${side} states fleshly descent.` },
        );
        assert.equal(bogusChk.ok, false, `${fx.name} ${side} named unlaid word "[L2] ${bogusL2}" must FAIL`);
      }

      for (const unlaidPhrase of [
        'The Greek word is not laid in the rounds',
        'the word for seed is not laid',
      ]) {
        const noWordPass = checkEnforcerFourLayerSubstance(
          makeFourLayerLine(unlaidPhrase, side),
          'E-ASSUME',
          fx.roundsText,
          fx.kjvMap,
          { verdict: 'AGREE', flaggedLine: `${side} states fleshly descent.` },
        );
        assert.equal(
          noWordPass.ok,
          true,
          `${fx.name} ${side} "[L2] ${unlaidPhrase}" with no word at issue must PASS; got: ${noWordPass.reason}`,
        );
        const wordAtIssueHold = checkEnforcerFourLayerSubstance(
          makeFourLayerLine(unlaidPhrase, side),
          'E-COL',
          fx.roundsText,
          fx.kjvMap,
          { verdict: 'DISAGREE', flaggedLine: `${side} presses Greek sperma (G4690).` },
        );
        assert.equal(
          wordAtIssueHold.ok,
          false,
          `${fx.name} ${side} "[L2] ${unlaidPhrase}" with word at issue must FAIL`,
        );
      }
    }
  }

  // 4. Transliterated/written form laid with its Strong's number in rounds or on sheet PASSES even when wordAtIssue=true
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const laidRoundPass = checkEnforcerFourLayerSubstance(
      makeFourLayerLine('sperma', side),
      'E-COL',
      TS76.roundsText,
      TS76.kjvMap,
      { verdict: 'DISAGREE', flaggedLine: `${side} presses Greek sperma (G4690).` },
    );
    assert.equal(
      laidRoundPass.ok,
      true,
      `${side} laid transliteration "[L2] sperma" (laid with G4690 in ts76 rounds) must PASS; got: ${laidRoundPass.reason}`,
    );

    const sheetAugmented = `${TS76.roundsText}\n\nG2590 karp\u00f3s: fruit, produce`;
    const laidSheetPass = checkEnforcerFourLayerSubstance(
      makeFourLayerLine('karpos', side),
      'E-COL',
      sheetAugmented,
      TS76.kjvMap,
      { verdict: 'DISAGREE', flaggedLine: `${side} presses Greek karpos (G2590).` },
    );
    assert.equal(
      laidSheetPass.ok,
      true,
      `${side} laid sheet transliteration "[L2] karpos" (from G2590 sheet entry) must PASS; got: ${laidSheetPass.reason}`,
    );
  }

  // 5. All 3 stored Greek-letter-only (no Strong's) E-CLOSECON lines from inputs/ts74 STILL PASS!
  const ts74Logs = JSON.parse(
    fs.readFileSync(path.resolve(REPO_ROOT, 'inputs', 'ts74', 'debate_enforcer_log.json'), 'utf8'),
  ) as Array<{ rule?: string; item?: string; cure_status?: string; flagged_line?: string; response_line?: string }>;
  const greekOnlyRows = ts74Logs.filter(e => {
    if (!e || e.rule !== 'E-CLOSECON') return false;
    const m = String(e.response_line || '').match(/\[L2\]\s*([^|\n]+)/i);
    if (!m) return false;
    const seg = m[1].trim();
    return !/\b[GH]\d{1,5}\b/i.test(seg) && /[\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff]/.test(seg);
  });
  assert.equal(greekOnlyRows.length, 3, `Expected exactly 3 stored Greek-without-Strongs rows in ts74; got ${greekOnlyRows.length}`);
  for (const row of greekOnlyRows) {
    const chk = checkEnforcerFourLayerSubstance(
      String(row.response_line || ''),
      'E-CLOSECON',
      TS74.roundsText,
      TS74.kjvMap,
      {
        verdict: String(row.cure_status || 'NOT A CONTRADICTION'),
        flaggedLine: String(row.flagged_line || ''),
      },
    );
    assert.equal(
      chk.missing.some(m => m.includes('[L2]')),
      false,
      `Stored ts74 Greek-without-Strongs row ${row.item} must NOT fail [L2]; missing=${chk.missing.join('; ')}`,
    );
  }
});

test('F2-3 (WALL-17884 #3b): opt-in allowNoVerse accepts [L1] NO VERSE ONLY for E-SYN with real round quote + tag, stays HELD on all other 12 callers', () => {
  const defQuote = 'Christ is truly flesh. He is of the seed of David and of Abraham.';
  const dr2Real = 'the angel of the Lord appeared unto him in a dream';
  assert.equal(TS76.roundsText.includes(defQuote), true, 'Expected real TS76 CR2 Defender quote');
  assert.equal(TS76.roundsText.includes(dr2Real), true, 'Expected real TS76 DR2 Challenger quote');

  const validDefNoVerse =
    `[L1] NO VERSE -- [CR2] "${defQuote}" | ` +
    `[L2] NOT LAID | [L3] [DR2] "${dr2Real}" | ` +
    '[L4] Comparing CR2 and DR2 shows agreement on flesh without conceding the paternity claim.';
  const validDefPrefixed =
    `[L1] NO VERSE -- Defender [CR2] "${defQuote}" | ` +
    `[L2] NOT LAID | [L3] [DR2] "${dr2Real}" | ` +
    '[L4] Comparing CR2 and DR2 shows agreement on flesh without conceding the paternity claim.';
  const validChalNoVerse =
    `[L1] NO VERSE -- [DR2] "${dr2Real}" | ` +
    `[L2] NOT LAID | [L3] [CR2] "${defQuote}" | ` +
    '[L4] Comparing DR2 and CR2 shows the dream reply without yielding the challenge.';
  const validWithL3Verse =
    `[L1] NO VERSE -- [CR2] "${defQuote}" | ` +
    '[L2] NOT LAID | [L3] Romans 1:3 "made of the seed of David according to the flesh" | ' +
    '[L4] Both CR2 and Romans 1:3 state Davidic flesh without conceding the paternity claim.';

  // 1. E-SYN (`allowNoVerse: true`) PASSES on both Defender and Challenger with two distinct round quotes OR a supporting verse in [L3]
  for (const [label, line] of [
    ['Defender CR2 + DR2', validDefNoVerse],
    ['Defender prefixed CR2 + DR2', validDefPrefixed],
    ['Challenger DR2 + CR2', validChalNoVerse],
    ['Defender CR2 + supporting [L3] verse', validWithL3Verse],
  ] as const) {
    const chk = checkEnforcerFourLayerSubstance(line, 'E-SYN', TS76.roundsText, TS76.kjvMap, {
      verdict: 'DISAGREE',
      flaggedLine: 'Synthesis states that side conceded the point in round 2.',
      allowNoVerse: true,
    });
    assert.equal(chk.ok, true, `E-SYN allowNoVerse=true (${label}) must PASS; got: ${chk.reason}`);
  }

  // 2. E-SYN (`allowNoVerse: true`) STILL HOLDS when quote missing, quote fabricated, round tag missing/invalid,
  //    [L3] omitted/NO VERSE, [L3] duplicates or overlaps [L1], [L3] quote fabricated, wordAtIssue=true with NOT LAID, or normal [L1] verse lacks [L3]
  const badCases: Array<[string, string, string]> = [
    [
      'missing quote',
      `[L1] NO VERSE -- [CR2] | [L2] NOT LAID | [L3] [DR2] "${dr2Real}" | [L4] The CR2 text states agreement without concession.`,
      'Synthesis claim about round 2.',
    ],
    [
      'fabricated quote',
      `[L1] NO VERSE -- [CR2] "these fabricated words never appeared in any round" | [L2] NOT LAID | [L3] [DR2] "${dr2Real}" | [L4] The CR2 text states agreement without concession.`,
      'Synthesis claim about round 2.',
    ],
    [
      'missing round tag',
      `[L1] NO VERSE -- "${defQuote}" | [L2] NOT LAID | [L3] [DR2] "${dr2Real}" | [L4] The quoted sentence states agreement without concession.`,
      'Synthesis claim about round 2.',
    ],
    [
      'invalid round tag [CR9]',
      `[L1] NO VERSE -- [CR9] "${defQuote}" | [L2] NOT LAID | [L3] [DR2] "${dr2Real}" | [L4] The quoted sentence states agreement without concession.`,
      'Synthesis claim about round 2.',
    ],
    [
      'single quote alone without [L3]',
      `[L1] NO VERSE -- [CR2] "${defQuote}" | [L2] NOT LAID | [L4] The CR2 text states agreement without concession.`,
      'Synthesis claim about round 2.',
    ],
    [
      'duplicate quote in [L3]',
      `[L1] NO VERSE -- [CR2] "${defQuote}" | [L2] NOT LAID | [L3] [CR2] "${defQuote}" | [L4] Comparing CR2 shows no concession.`,
      'Synthesis claim about round 2.',
    ],
    [
      'substring quote in [L3]',
      `[L1] NO VERSE -- [CR2] "${defQuote}" | [L2] NOT LAID | [L3] [CR2] "Christ is truly flesh" | [L4] Comparing CR2 shows no concession.`,
      'Synthesis claim about round 2.',
    ],
    [
      'fabricated [L3] round quote',
      `[L1] NO VERSE -- [CR2] "${defQuote}" | [L2] NOT LAID | [L3] [DR2] "words that never stood in round two" | [L4] Comparing CR2 and DR2 shows no concession.`,
      'Synthesis claim about round 2.',
    ],
    [
      'wordAtIssue=true with [L2] NOT LAID',
      validDefNoVerse,
      'Synthesis states Defender conceded Greek gennao (G1080) in round 2.',
    ],
    [
      'normal [L1] verse without [L3]',
      '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] NOT LAID | [L4] Romans 1:3 states Davidic fleshly descent directly.',
      'Synthesis claim about round 2.',
    ],
  ];
  for (const [label, line, flagged] of badCases) {
    const chk = checkEnforcerFourLayerSubstance(line, 'E-SYN', TS76.roundsText, TS76.kjvMap, {
      verdict: 'DISAGREE',
      flaggedLine: flagged,
      allowNoVerse: true,
    });
    assert.equal(chk.ok, false, `E-SYN allowNoVerse=true (${label}) MUST BE HELD`);
  }

  // 3. ALL OTHER CALLERS (default allowNoVerse omitted/false) MUST HOLD `[L1] NO VERSE`!
  for (const rule of ['E-COL', 'E-CLOSECON', 'E-ASSUME', 'E-PRESS', 'E-GATE', 'E-REREAD', 'E-FORFEIT', 'E-ERGO-OVERSIGHT']) {
    const chk = checkEnforcerFourLayerSubstance(validDefNoVerse, rule, TS76.roundsText, TS76.kjvMap, {
      verdict: 'DISAGREE',
      flaggedLine: 'Claim about round 2 wording.',
    });
    assert.equal(chk.ok, false, `Non-E-SYN rule ${rule} MUST HOLD [L1] NO VERSE`);
    assert.ok(
      chk.missing.some(m => m.includes('[L1] names no Book Ch:V')),
      `Expected [L1] names no Book Ch:V for ${rule}; got: ${chk.missing.join('; ')}`,
    );
  }

  // 4. Static wiring proof: `allowNoVerse: true` is passed ONLY at the 3 E-SYN sites in stages_rounds.ts
  const stagesRoundsSrc = fs.readFileSync(path.resolve(ENGINE_DIR, 'orchestrator', 'stages_rounds.ts'), 'utf8');
  const stagesPanelSrc = fs.readFileSync(path.resolve(ENGINE_DIR, 'orchestrator', 'stages_panel.ts'), 'utf8');
  const panelPipelineSrc = fs.readFileSync(path.resolve(ENGINE_DIR, 'core', 'panel_pipeline.ts'), 'utf8');
  const roundsHits = stagesRoundsSrc.match(/allowNoVerse\s*:\s*true/g) || [];
  const panelHits = stagesPanelSrc.match(/allowNoVerse\s*:\s*true/g) || [];
  const pipelineHits = panelPipelineSrc.match(/allowNoVerse\s*:\s*true/g) || [];
  assert.equal(roundsHits.length, 3, `Expected exactly 3 E-SYN allowNoVerse: true call sites in stages_rounds.ts; got ${roundsHits.length}`);
  assert.equal(panelHits.length, 0, 'stages_panel.ts must NEVER pass allowNoVerse: true');
  assert.equal(pipelineHits.length, 0, 'panel_pipeline.ts must NEVER pass allowNoVerse: true');
});
