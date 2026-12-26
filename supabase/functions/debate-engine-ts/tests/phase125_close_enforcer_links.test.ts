import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  CLOSE_ENFORCER_LINKS_APPENDIX_ADD,
  CLOSE_ENFORCER_LINKS_RETRY_CLAUSE,
  closeEnforcerLinksEnabled,
  ENFORCER_L2_SPEC_LINE,
} from '../core/readers_layers_rule.ts';
import {
  checkCloseEnforcerLinks,
  checkEnforcerFourLayerSubstance,
} from '../core/panel_pipeline.ts';
import {
  applyCloseFourLayerGate,
  buildCloseFormatRetryPrompt,
  getCloseEnforcerFourLayerAppendix,
  parseCloseEnforcerReply,
} from '../orchestrator/stages_rounds.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_DIR = path.resolve(__dirname, '..');
const REPO_ROOT = path.resolve(ENGINE_DIR, '..', '..', '..');

interface StoredRunFixture {
  name: string;
  roundsText: string;
  kjvMap: Map<string, string>;
  logs: Array<{ rule?: string; item?: string; cure_status?: string; flagged_line?: string; response_line?: string }>;
}

function loadStoredRun(dirName: string): StoredRunFixture {
  const dirPath = path.resolve(REPO_ROOT, 'inputs', dirName);
  const raw = JSON.parse(fs.readFileSync(path.join(dirPath, 'checkpoint.json'), 'utf8'));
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
  const extraFiles = ['debate_enforcer_log.json', 'enforcer_log.json'].filter(f => fs.existsSync(path.join(dirPath, f)));
  const extraLogs = extraFiles.flatMap(f => {
    const x = JSON.parse(fs.readFileSync(path.join(dirPath, f), 'utf8'));
    return Array.isArray(x) ? x : [];
  });
  const cpLogs = Array.isArray(cp.enforcer_log) ? cp.enforcer_log : [];
  const logs = cpLogs.length >= extraLogs.length ? cpLogs : extraLogs;
  return { name: dirName, roundsText, kjvMap, logs };
}

const TS73 = loadStoredRun('ts73');
const TS74 = loadStoredRun('ts74');
const TS75 = loadStoredRun('ts75');
const TS76 = loadStoredRun('ts76');

function withEnv<T>(patch: Record<string, string | undefined>, fn: () => T): T {
  const saved: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(patch)) {
    saved[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(saved)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

function makeCloseNote(opts: {
  l2: string;
  links?: string | null;
  noPipeBeforeL4?: boolean;
  noPipeBeforeLinks?: boolean;
  side: 'DEFENDER' | 'CHALLENGER';
}): string {
  const who = opts.side === 'DEFENDER' ? 'Defender' : 'Challenger';
  const l3 = '[L3] Acts 2:30 "of the fruit of his loins, according to the flesh"';
  const l4 = `[L4] ${who} reads Romans 1:3 and Acts 2:30 together on Davidic fleshly descent.`;
  const linksPart =
    opts.links === null || opts.links === undefined
      ? ' | '
      : `${opts.noPipeBeforeLinks ? ' ' : ' | '}[LINKS]${opts.links ? ` ${opts.links}` : ''}${opts.noPipeBeforeL4 ? ' ' : ' | '}`;
  return (
    '[L1] Romans 1:3 "made of the seed of David according to the flesh" | ' +
    `[L2] ${opts.l2} | ` +
    `${l3}${linksPart}${l4}`
  );
}

test('CEL-1 (WALL-17887 #1 + WALL-17873 #2 + WALL-17907): default-OFF switch, verbatim W1 Draft 1 appendix & send-back, and Close-Enforcer-only isolation', () => {
  // Default OFF when unset or false
  assert.equal(closeEnforcerLinksEnabled({}), false);
  assert.equal(closeEnforcerLinksEnabled({ CLOSE_ENFORCER_LINKS_ENABLED: 'false' }), false);
  assert.equal(closeEnforcerLinksEnabled({ CLOSE_ENFORCER_LINKS_ENABLED: 'true' }), true);

  withEnv(
    {
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'false',
      CLOSE_ENFORCER_LINKS_ENABLED: undefined,
    },
    () => {
      const appOff = getCloseEnforcerFourLayerAppendix();
      assert.equal(appOff.includes('[LINKS]'), false, 'Switch OFF appendix must carry zero [LINKS] text');
      assert.equal(appOff.includes('FORM OF THE LINE:'), false);
      const retryOff = buildCloseFormatRetryPrompt([{ id: 'X1', side: 'DEFENDER', link: '1', note: 'err' }]);
      assert.equal(retryOff.includes('[LINKS]'), false, 'Switch OFF send-back must carry zero [LINKS] clause');
      assert.equal(retryOff.includes("[L2] Hebrew/Greek & Strong's when at issue"), true);
    },
  );

  // Align `[L2]` retry wording with `readersLayersRuleEnabled()` (`WALL-17873 #2`) while switch OFF
  withEnv(
    {
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      CLOSE_ENFORCER_LINKS_ENABLED: 'false',
    },
    () => {
      const appRelOn = getCloseEnforcerFourLayerAppendix();
      assert.equal(appRelOn.includes(ENFORCER_L2_SPEC_LINE), true);
      assert.equal(appRelOn.includes('[LINKS]'), false);
      const retryRelOn = buildCloseFormatRetryPrompt([{ id: 'X1', side: 'CHALLENGER', link: '2', note: 'err' }]);
      assert.equal(retryRelOn.includes(ENFORCER_L2_SPEC_LINE), true);
      assert.equal(retryRelOn.includes('[LINKS]'), false);
    },
  );

  // Switch ON: exact verbatim W1 Draft 1 (`5df1d6f81`) appendix & send-back wording
  withEnv(
    {
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      CLOSE_ENFORCER_LINKS_ENABLED: 'true',
    },
    () => {
      const appOn = getCloseEnforcerFourLayerAppendix();
      assert.equal(appOn.endsWith(CLOSE_ENFORCER_LINKS_APPENDIX_ADD), true, 'Appendix must end with verbatim W1 Draft 1 block');
      assert.equal(
        appOn.includes(
          'FORM OF THE LINE: between [L3] and [L4] each line carries one more place, [LINKS], with the link from each lower layer shown to the inference, one sentence for each:',
        ),
        true,
      );
      assert.equal(
        appOn.includes(
          '[L3] <...> | [LINKS] L1: <the link from [L1] to the inference> L2: <the link from [L2] to the inference> L3: <the link from [L3] to the inference> | [L4] <inference>',
        ),
        true,
      );
      assert.equal(
        appOn.includes(
          'A layer marked NOT LAID has no link. A line that lacks the link from a lower layer it shows is sent back once. After that, a line without it is not entered.',
        ),
        true,
      );

      const retryOn = buildCloseFormatRetryPrompt([{ id: 'X1', side: 'DEFENDER', link: '1', note: 'err' }]);
      assert.equal(retryOn.includes(ENFORCER_L2_SPEC_LINE), true);
      assert.equal(retryOn.includes(CLOSE_ENFORCER_LINKS_RETRY_CLAUSE), true);
      assert.equal(
        retryOn.includes(
          `| [L3] MAX 6 verses${CLOSE_ENFORCER_LINKS_RETRY_CLAUSE} | [L4] <inference; L4 field length MAX is 130 char.>)`,
        ),
        true,
      );
    },
  );

  // Isolation (`WALL-17878 #2`, widened by `WALL-18452`..`18463`): the link check stands beside the shared layer check, never inside it.
  // It is called in the Close Enforcer's own gate, and in `checkEnforcerLine` for every other enforcer (switch `ENFORCER_LINKS_EVERYWHERE_ENABLED`).
  const stagesRoundsSrc = fs.readFileSync(path.resolve(ENGINE_DIR, 'orchestrator', 'stages_rounds.ts'), 'utf8');
  const stagesPanelSrc = fs.readFileSync(path.resolve(ENGINE_DIR, 'orchestrator', 'stages_panel.ts'), 'utf8');
  const panelPipelineSrc = fs.readFileSync(path.resolve(ENGINE_DIR, 'core', 'panel_pipeline.ts'), 'utf8');
  const bodyOf = (name: string) => {
    const from = panelPipelineSrc.indexOf(`export function ${name}(`);
    assert.ok(from >= 0, name);
    return panelPipelineSrc.slice(from, panelPipelineSrc.indexOf('\n}\n', from));
  };
  assert.equal((stagesRoundsSrc.match(/checkCloseEnforcerLinks\(/g) || []).length, 1, 'Close Enforcer gate must have exactly 1 call');
  assert.equal((stagesPanelSrc.match(/checkCloseEnforcerLinks\(/g) || []).length, 0, 'stages_panel.ts must never call checkCloseEnforcerLinks');
  assert.equal((panelPipelineSrc.match(/checkCloseEnforcerLinks\(/g) || []).length, 2, 'its definition, and one call in checkEnforcerLine');
  assert.equal((bodyOf('checkEnforcerLine').match(/checkCloseEnforcerLinks\(/g) || []).length, 1);
  assert.equal(bodyOf('checkEnforcerFourLayerSubstance').includes('checkCloseEnforcerLinks('), false, 'never inside the shared layer check');
});

test('CEL-2 (WALL-17887 #1 + WALL-17891 #2): [LINKS] layer checks across Defender & Challenger and all git-tracked stored Runs 73-76 lines', () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    // 1. Valid with L1 + L2 + L3 shown (including no pipe before [L4] and no pipe before [LINKS])
    for (const variant of [
      { noPipeBeforeL4: false, noPipeBeforeLinks: false },
      { noPipeBeforeL4: true, noPipeBeforeLinks: false },
      { noPipeBeforeL4: false, noPipeBeforeLinks: true },
    ]) {
      const note = makeCloseNote({
        side,
        l2: 'sperma (G4690)',
        links:
          'L1: Romans 1:3 states seed according to the flesh. L2: sperma (G4690) confirms physical seed. L3: Acts 2:30 joins loins and flesh to the same line.',
        ...variant,
      });
      const e4l = checkEnforcerFourLayerSubstance(note, 'E-CLOSECON', TS76.roundsText, TS76.kjvMap, {
        verdict: 'CONFIRMED',
        flaggedLine: `${side} presses Greek sperma (G4690).`,
      });
      assert.equal(e4l.ok, true, `${side} E-4L must pass with [LINKS]; got: ${e4l.reason}`);
      const lChk = checkCloseEnforcerLinks(note, TS76.roundsText, TS76.kjvMap);
      assert.equal(lChk.ok, true, `${side} checkCloseEnforcerLinks must pass; got: ${lChk.reason}`);
    }

    // 2. [L2] NOT LAID / NOT LAID -- reason / none with NO L2 link -> PASSES!
    for (const l2Omitted of ['NOT LAID', 'NOT LAID -- no Greek word in rounds', 'none', 'No lexical dispute']) {
      const note = makeCloseNote({
        side,
        l2: l2Omitted,
        links: 'L1: Romans 1:3 names seed of David. L3: Acts 2:30 confirms fruit of his loins.',
      });
      const lChk = checkCloseEnforcerLinks(note, TS76.roundsText, TS76.kjvMap);
      assert.equal(lChk.ok, true, `${side} "[L2] ${l2Omitted}" without L2 link must PASS; got: ${lChk.reason}`);
    }

    // 3. Shown [L2] with missing L2 link -> HELD with exact W1 Draft 1 reason
    const missingL2 = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'sperma (G4690)',
        links: 'L1: Romans 1:3 names seed of David. L3: Acts 2:30 confirms fruit of his loins.',
      }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(missingL2.ok, false, `${side} missing L2 link must be HELD`);
    assert.equal(
      missingL2.missing.includes('[LINKS] does not hold the link from [L2] to the inference'),
      true,
      `Expected exact W1 Draft 1 reason; got: ${missingL2.missing.join('; ')}`,
    );

    // 4. Shown [L2] with `L2: NONE` -> HELD with exact W1 Draft 1 reason
    const noneL2 = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'sperma (G4690)',
        links: 'L1: Romans 1:3 names seed of David. L2: NONE L3: Acts 2:30 confirms fruit of his loins.',
      }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(noneL2.ok, false, `${side} L2: NONE must be HELD`);
    assert.equal(noneL2.missing.includes('[LINKS] does not hold the link from [L2] to the inference'), true);

    // 5. Missing L1 link, missing L3 link, one sentence for all, empty [LINKS], absent [LINKS] -> ALL HELD
    const missingL1 = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'NOT LAID',
        links: 'L3: Acts 2:30 confirms fruit of his loins.',
      }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(missingL1.ok, false);
    assert.equal(missingL1.missing.includes('[LINKS] does not hold the link from [L1] to the inference'), true);

    const missingL3 = checkCloseEnforcerLinks(
      makeCloseEnforcerLinksNoteMissingL3(side),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(missingL3.ok, false);
    assert.equal(missingL3.missing.includes('[LINKS] does not hold the link from [L3] to the inference'), true);

    const oneSentence = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'NOT LAID',
        links: 'Both Romans 1:3 and Acts 2:30 establish fleshly Davidic descent together.',
      }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(oneSentence.ok, false, `${side} one sentence for all must be HELD`);

    const emptyLinks = checkCloseEnforcerLinks(
      makeCloseNote({ side, l2: 'NOT LAID', links: '' }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(emptyLinks.ok, false, `${side} empty [LINKS] must be HELD`);

    const absentLinks = checkCloseEnforcerLinks(
      makeCloseNote({ side, l2: 'NOT LAID', links: null }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(absentLinks.ok, false, `${side} absent [LINKS] must be HELD`);
  }

  // 6. Stored Runs 73-76 E-CLOSECON replay: 0 E-4L diffs and 100% pass when [LINKS] inserted
  let storedCount = 0;
  for (const fx of [TS73, TS74, TS75, TS76]) {
    for (const e of fx.logs) {
      if (!e || e.rule !== 'E-CLOSECON') continue;
      const rawLine = String(e.response_line || '');
      const parsed = parseCloseEnforcerReply(rawLine);
      if (!parsed.length || !/\[L4\]/i.test(parsed[0].note)) continue;
      storedCount++;
      const row = parsed[0];
      const baseChk = checkEnforcerFourLayerSubstance(row.note, 'E-CLOSECON', fx.roundsText, fx.kjvMap, {
        verdict: row.status,
        flaggedLine: `${row.earlier_q} | ${row.closing_q}`,
      });
      const hasL2 = /\[L2\]\s*[^|\n]*(?:\b[GH]\d{1,5}\b|[\u0370-\u03ff\u1f00-\u1fff\u0590-\u05ff])/i.test(row.note);
      const linksSeg = hasL2
        ? ' | [LINKS] L1: Primary verse carries the claim. L2: Original word matches the laid sense. L3: Supporting verses confirm the scope. | '
        : ' | [LINKS] L1: Primary verse carries the claim. L3: Supporting verses confirm the scope. | ';
      const withLinks = rawLine.replace(/\s*\|\s*\[L4\]/i, `${linksSeg}[L4]`);
      const parsed2 = parseCloseEnforcerReply(withLinks);
      assert.equal(parsed2.length, 1, `${fx.name} ${e.item} with [LINKS] must parse cleanly`);
      const afterChk = checkEnforcerFourLayerSubstance(parsed2[0].note, 'E-CLOSECON', fx.roundsText, fx.kjvMap, {
        verdict: row.status,
        flaggedLine: `${row.earlier_q} | ${row.closing_q}`,
      });
      assert.equal(afterChk.ok, baseChk.ok, `${fx.name} ${e.item} E-4L must not change when [LINKS] is inserted`);
      const lChk = checkCloseEnforcerLinks(parsed2[0].note, fx.roundsText, fx.kjvMap);
      assert.equal(lChk.ok, true, `${fx.name} ${e.item} valid [LINKS] must PASS; got: ${lChk.reason}`);
    }
  }
  assert.ok(storedCount >= 90, `Expected >=90 stored E-CLOSECON lines across ts73-ts76; checked ${storedCount}`);
});

function makeCloseEnforcerLinksNoteMissingL3(side: 'DEFENDER' | 'CHALLENGER'): string {
  return makeCloseNote({
    side,
    l2: 'NOT LAID',
    links: 'L1: Romans 1:3 names seed of David.',
  });
}

test('CEL-3 (WALL-17890 #1a/#1b + WALL-17891 #2): [LINKS] quote grounding (cited verse OR rounds) and named Hebrew/Greek word check (never bare Greek/Hebrew)', () => {
  const defRoundQuote = 'Christ is truly flesh. He is of the seed of David and of Abraham.';
  const chalRoundQuote = 'the angel of the Lord appeared unto him in a dream';
  assert.equal(TS76.roundsText.includes(defRoundQuote), true);
  assert.equal(TS76.roundsText.includes(chalRoundQuote), true);

  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    // 1. WALL-17890 #1(a): true verse quote passes
    const verseQuotePass = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'NOT LAID',
        links:
          'L1: Romans 1:3 reads "made of the seed of David according to the flesh" directly. ' +
          'L3: Acts 2:30 reads "raise up Christ to sit on his throne" in the same flesh line.',
      }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(verseQuotePass.ok, true, `${side} true cited-verse quote inside [LINKS] must PASS; got: ${verseQuotePass.reason}`);

    // 2. WALL-17890 #1(a): true quote of either side's debate words passes
    const sideQuote = side === 'DEFENDER' ? defRoundQuote : chalRoundQuote;
    const sideQuotePass = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'NOT LAID',
        links:
          `L1: The side stated "${sideQuote}" without contradicting Romans 1:3. ` +
          'L3: Acts 2:30 stays aligned with that statement.',
      }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(sideQuotePass.ok, true, `${side} true debater quote inside [LINKS] must PASS; got: ${sideQuotePass.reason}`);

    // 3. WALL-17890 #1(a): quote standing in neither any cited verse nor the rounds -> HELD
    const fakeQuoteHold = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'NOT LAID',
        links:
          'L1: The text says "these fabricated words stand in no cited verse or round". ' +
          'L3: Acts 2:30 confirms the same line.',
      }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(fakeQuoteHold.ok, false, `${side} ungrounded quote in [LINKS] MUST BE HELD`);
    assert.equal(
      fakeQuoteHold.missing.includes('[LINKS] quoted words do not stand in any cited verse or in the rounds'),
      true,
    );

    // 4. WALL-17890 #1(b): named word SHOWN in [L2] passes (Strong's, Greek script, and laid transliteration)
    const shownWordPass = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'sperma (G4690)',
        links:
          'L1: Romans 1:3 sets the fleshly line. ' +
          'L2: sperma (G4690) denotes physical seed in the record. ' +
          'L3: Acts 2:30 confirms fruit of his loins.',
      }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(shownWordPass.ok, true, `${side} named word shown in [L2] must PASS; got: ${shownWordPass.reason}`);

    // 5. WALL-17890 #1(b): named Strong's, Greek script, OR laid transliteration in [LINKS] when [L2] is NOT LAID / none -> HELD with exact W1 reason
    const hiddenCases: Array<[string, string, string]> = [
      ['Strong G4690 with NOT LAID', 'NOT LAID', 'L1: Romans 1:3 uses G4690 for physical seed. L3: Acts 2:30 confirms loins.'],
      ['Greek script with NOT LAID', 'NOT LAID', 'L1: Romans 1:3 uses σπέρμα for physical seed. L3: Acts 2:30 confirms loins.'],
      ['Laid translit sperma with none', 'none', 'L1: Romans 1:3 uses sperma for physical seed. L3: Acts 2:30 confirms loins.'],
      ['Different word G1097 not in [L2]', 'sperma (G4690)', 'L1: Romans 1:3 uses seed. L2: sperma (G4690) means seed. L3: ginosko (G1097) is pressed here.'],
    ];
    for (const [label, l2, links] of hiddenCases) {
      const res = checkCloseEnforcerLinks(
        makeCloseNote({ side, l2, links }),
        TS76.roundsText,
        TS76.kjvMap,
      );
      assert.equal(res.ok, false, `${side} (${label}) MUST BE HELD`);
      assert.equal(
        res.missing.includes('[LINKS] names a Hebrew or Greek word that [L2] does not show'),
        true,
        `${side} (${label}) must emit exact W1 reason; got: ${res.missing.join('; ')}`,
      );
    }

    // 6. WALL-17891 #2 W4 condition: bare English "Greek" or "Hebrew" inside [LINKS] with [L2] NOT LAID -> PASSES!
    const bareGreekPass = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'NOT LAID',
        links:
          'L1: Romans 1:3 states fleshly descent directly; no Greek word is at issue. ' +
          'L3: Acts 2:30 confirms the same line; no Hebrew word is pressed.',
      }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(
      bareGreekPass.ok,
      true,
      `${side} bare "Greek"/"Hebrew" inside [LINKS] with [L2] NOT LAID MUST PASS (WALL-17891 #2); got: ${bareGreekPass.reason}`,
    );

    // 7. WALL-17923 F1 + WALL-17925 #3: KJV English words printed beside Strong's in rounds
    // (like Run 77 "house (H1004)" and "numbered (H6485)") MUST PASS as plain English in [LINKS],
    // while "house (H1004)" (Strong's) or Hebrew script or genuine transliterations ("gennao", "sperma", "oikos") STAY HELD!
    const r77LikeRounds = `${TS76.roundsText}\n[CR2] Numbers 1:2 lists house (H1004) and numbered (H6485) with oikos (G3624).`;
    const r77LikeKjv = new Map(TS76.kjvMap);
    r77LikeKjv.set('numbers 1:2', 'Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of their names, every male by their polls;');
    r77LikeKjv.set('numbers 1:18', 'And they assembled all the congregation together on the first day of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls.');
    r77LikeKjv.set('numbers 1:19', 'As the LORD commanded Moses, so he numbered them in the wilderness of Sinai.');

    const houseNumberedPass = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'NOT LAID',
        links:
          'L1: Romans 1:3 grounds lineage in the house of David as numbered in Israel. ' +
          'L3: Acts 2:30 ties the throne promise to the same house.',
      }),
      r77LikeRounds,
      r77LikeKjv,
    );
    assert.equal(
      houseNumberedPass.ok,
      true,
      `${side} KJV words "house"/"numbered" in [LINKS] with "house (H1004)" in rounds must PASS (WALL-17923 F1); got: ${houseNumberedPass.reason}`,
    );

    const houseWithStrongsHold = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'NOT LAID',
        links:
          'L1: Romans 1:3 grounds lineage in the house (H1004) of David. ' +
          'L3: Acts 2:30 ties the throne promise to the same line.',
      }),
      r77LikeRounds,
      r77LikeKjv,
    );
    assert.equal(houseWithStrongsHold.ok, false, `${side} "house (H1004)" with no [L2] MUST BE HELD (WALL-17925 #3)`);
    assert.equal(
      houseWithStrongsHold.missing.includes('[LINKS] names a Hebrew or Greek word that [L2] does not show'),
      true,
    );

    for (const hiddenTranslit of ['gennao', 'sperma', 'oikos']) {
      const trHold = checkCloseEnforcerLinks(
        makeCloseNote({
          side,
          l2: 'NOT LAID',
          links: `L1: Romans 1:3 turns on ${hiddenTranslit} in the record. L3: Acts 2:30 confirms the seed.`,
        }),
        r77LikeRounds,
        r77LikeKjv,
      );
      assert.equal(trHold.ok, false, `${side} hidden transliteration "${hiddenTranslit}" MUST STAY HELD`);
      assert.equal(
        trHold.missing.includes('[LINKS] names a Hebrew or Greek word that [L2] does not show'),
        true,
      );
    }

    // 8. WALL-17923 #3: plain quote of a side from the rounds (with NO Greek words) passes cleanly
    const plainSideQuote = 'Christ is truly flesh. He is of the seed of David and of Abraham.';
    assert.equal(TS76.roundsText.includes(plainSideQuote), true);
    const plainSideQuotePass = checkCloseEnforcerLinks(
      makeCloseNote({
        side,
        l2: 'NOT LAID',
        links:
          `L1: The side wrote "${plainSideQuote}" which matches Romans 1:3 directly. ` +
          'L3: Acts 2:30 states the same fleshly seed out of David.',
      }),
      TS76.roundsText,
      TS76.kjvMap,
    );
    assert.equal(
      plainSideQuotePass.ok,
      true,
      `${side} plain quote of a side from rounds (no Greek words) must PASS; got: ${plainSideQuotePass.reason}`,
    );
  }
});

test('CEL-4 (WALL-17923 F2 + WALL-17925 #4): applyCloseFourLayerGate enforces [LINKS] when switch is ON and leaves stored line passing when OFF', () => {
  // Pick a real stored TS76 E-CLOSECON line that passes E-4L as stored (without [LINKS])
  const storedPassingRow = TS76.logs
    .filter(e => e && e.rule === 'E-CLOSECON' && e.response_line)
    .map(e => {
      const parsed = parseCloseEnforcerReply(String(e.response_line || ''))[0];
      if (!parsed) return null;
      const e4l = checkEnforcerFourLayerSubstance(parsed.note, 'E-CLOSECON', TS76.roundsText, TS76.kjvMap, {
        verdict: parsed.status,
        flaggedLine: `${parsed.earlier_q} | ${parsed.closing_q}`,
      });
      return e4l.ok ? parsed : null;
    })
    .find(Boolean);
  assert.ok(storedPassingRow, 'Expected at least 1 stored TS76 E-CLOSECON line passing E-4L as stored');

  // Switch OFF: same stored line without [LINKS] passes through applyCloseFourLayerGate as live
  withEnv({ CLOSE_ENFORCER_LINKS_ENABLED: 'false' }, () => {
    const outOff = applyCloseFourLayerGate([storedPassingRow!], TS76.roundsText, TS76.kjvMap);
    assert.equal(outOff.length, 1);
    assert.equal(Boolean(outOff[0].four_layer_held), false, 'Switch OFF must NOT hold stored line without [LINKS]');
  });

  // Switch ON: same stored line without [LINKS] is HELD by applyCloseFourLayerGate with exact W1 reason
  withEnv({ CLOSE_ENFORCER_LINKS_ENABLED: 'true' }, () => {
    const outOn = applyCloseFourLayerGate([storedPassingRow!], TS76.roundsText, TS76.kjvMap);
    assert.equal(outOn.length, 1);
    assert.equal(outOn[0].four_layer_held, true, 'Switch ON must HOLD stored line without [LINKS]');
    assert.equal(
      outOn[0].note.includes('[LINKS] does not hold the link from [L1] to the inference'),
      true,
      `Expected exact W1 missing-link reason in held note; got: ${outOn[0].note}`,
    );

    // Same line WITH valid [LINKS] injected passes through applyCloseFourLayerGate when switch is ON
    const withLinksRow = {
      ...storedPassingRow!,
      note: storedPassingRow!.note.replace(
        /(\|\s*\[L4\])/i,
        '| [LINKS] L1: The quoted primary verse directly governs the claim. L2: The laid original word confirms the sense. L3: The supporting verse confirms the same line. $1',
      ),
    };
    const outOnValid = applyCloseFourLayerGate([withLinksRow], TS76.roundsText, TS76.kjvMap);
    assert.equal(outOnValid.length, 1);
    assert.equal(
      Boolean(outOnValid[0].four_layer_held),
      false,
      `Switch ON must PASS stored line with valid [LINKS]; got: ${outOnValid[0].note}`,
    );
  });
});
