import assert from 'node:assert/strict';
import test from 'node:test';
import {
  checkCloseEnforcerLinks,
  checkEnforcerFourLayerSubstance,
  checkEnforcerLine,
} from '../core/panel_pipeline.ts';
import { enforcerLinksEverywhereEnabled, fourLayersRequired } from '../core/readers_layers_rule.ts';

const KJV_MAP = new Map<string, string>([
  ['romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
  ['acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
  ['luke 1:34', 'Then said Mary unto the angel, How shall this be, seeing I know not a man?'],
]);

const RUN90_LIKE_ROUNDS = [
  '[CR1] DECLARED CHAIN:',
  'D1: Romans 1:3 "made of the seed of David according to the flesh".',
  'Acts 2:30 "of the fruit of his loins, according to the flesh" uses G3751 (physical loins) and G1080 (to procreate).',
  'THE GRANTS LISTS',
  'DEFENDER GRANTS',
  '',
  'G1: [CR2] "We grant that Luke 1:34 says seeing I know not a man."',
  'G11: [CR3] "We grant the text names Joseph."',
  'G15: [CR3] "We grant the promise to David."',
  'G16: [CR4] "We grant this line stands beside G16 and G11 and G15."',
  '[DR2] Real lexical forms laid in rounds:',
  'Romans 1:3 uses sperma (G4690) and G4690 (sperma, "seed").',
  'Acts 2:30 uses G2590 karpos: "fruit" and *karpos* (G2590).',
  'Luke 1:27 uses *oikos* G3624 and (ginosko, G1097) and zera\', H2233.',
].join('\n');

function makeNote(l2: string, links: string): string {
  return [
    '[L1] Romans 1:3: "made of the seed of David according to the flesh"',
    `[L2] ${l2}`,
    '[L3] Acts 2:30: "of the fruit of his loins, according to the flesh"',
    '[L4] The closing statement rests on the fleshly Davidic seed chain.',
    `[LINKS] ${links}`,
  ].join(' | ');
}

for (const rule of ['E-SYN', 'E-CLOSECON'] as const) {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    test(`E4LV-1 (${rule} / ${side}): Run 90 false positives (GRANTS\\n\\nG1, beside G16, G3751 (physical loins), G1080 (to procreate)) PASS without false hidden-word holds`, () => {
      const cases = [
        {
          label: 'GRANTS\\n\\nG1 + grants',
          linksNoL2: `L1: ${side} grants Romans 1:3 speaks of Davidic seed. L3: Acts 2:30 confirms the fruit of his loins.`,
          linksWithL2: `L1: ${side} grants Romans 1:3 speaks of Davidic seed. L2: sperma establishes the seed ground. L3: Acts 2:30 confirms the fruit of his loins.`,
        },
        {
          label: 'beside G16 + beside',
          linksNoL2: `L1: ${side} sets Romans 1:3 beside Acts 2:30 on the fleshly line. L3: Acts 2:30 confirms the throne promise.`,
          linksWithL2: `L1: ${side} sets Romans 1:3 beside Acts 2:30 on the fleshly line. L2: sperma establishes the seed ground. L3: Acts 2:30 confirms the throne promise.`,
        },
        {
          label: 'G3751 (physical loins) + physical',
          linksNoL2: `L1: ${side} cites Romans 1:3 for physical descent from David. L3: Acts 2:30 confirms the fruit of his loins.`,
          linksWithL2: `L1: ${side} cites Romans 1:3 for physical descent from David. L2: sperma establishes the seed ground. L3: Acts 2:30 confirms the fruit of his loins.`,
        },
        {
          label: 'G1080 (to procreate) + procreate',
          linksNoL2: `L1: ${side} cites Romans 1:3 on how the seed comes to procreate the line. L3: Acts 2:30 confirms the fruit of his loins.`,
          linksWithL2: `L1: ${side} cites Romans 1:3 on how the seed comes to procreate the line. L2: sperma establishes the seed ground. L3: Acts 2:30 confirms the fruit of his loins.`,
        },
      ];

      for (const tc of cases) {
        // 1) Full 4-layer note with unrelated [L2] G4690 (matches LIVE_ON Run 90 path):
        //    Before BUG-TS90-7 fix, grants/beside/physical/procreate mapped to G1/G16/G3751/G1080
        //    (not G4690) and tripped hidden-word holds in BOTH checkCloseEnforcerLinks and checkEnforcerLine.
        const fullNote = makeNote('G4690 (sperma, "seed")', tc.linksWithL2);
        const fullLinkChk = checkCloseEnforcerLinks(fullNote, RUN90_LIKE_ROUNDS, KJV_MAP);
        assert.equal(
          fullLinkChk.ok,
          true,
          `${rule}/${side} ${tc.label} full-4L checkCloseEnforcerLinks must PASS; got: ${fullLinkChk.reason}`,
        );
        const fullLineChk = checkEnforcerLine(fullNote, rule, RUN90_LIKE_ROUNDS, KJV_MAP);
        assert.equal(
          fullLineChk.ok,
          true,
          `${rule}/${side} ${tc.label} full-4L checkEnforcerLine must PASS; got: ${fullLineChk.reason}`,
        );

        // 2) [L2] NOT LAID note: checkCloseEnforcerLinks must PASS in both OFF and LIVE_ON;
        //    checkEnforcerLine must PASS whenever FOUR_LAYERS_REQUIRED_ENABLED is OFF.
        const noL2Note = makeNote('NOT LAID', tc.linksNoL2);
        const noL2LinkChk = checkCloseEnforcerLinks(noL2Note, RUN90_LIKE_ROUNDS, KJV_MAP);
        assert.equal(
          noL2LinkChk.ok,
          true,
          `${rule}/${side} ${tc.label} NOT-LAID checkCloseEnforcerLinks must PASS; got: ${noL2LinkChk.reason}`,
        );
        if (!fourLayersRequired()) {
          const noL2LineChk = checkEnforcerLine(noL2Note, rule, RUN90_LIKE_ROUNDS, KJV_MAP);
          assert.equal(
            noL2LineChk.ok,
            true,
            `${rule}/${side} ${tc.label} NOT-LAID checkEnforcerLine (OFF) must PASS; got: ${noL2LineChk.reason}`,
          );
        }
      }
    });

    test(`E4LV-2 (${rule} / ${side}): Real hidden transliterations STILL FAIL when absent from [L2] and PASS when [L2] shows them`, () => {
      const cases = [
        { word: 'sperma', l2: 'G4690 (sperma, "seed")', otherL2: 'G2590 (karpos, "fruit")', otherWord: 'karpos' },
        { word: 'karpos', l2: 'G2590 (karpos, "fruit")', otherL2: 'G4690 (sperma, "seed")', otherWord: 'sperma' },
        { word: 'oikos', l2: 'G3624 (oikos, "house")', otherL2: 'G4690 (sperma, "seed")', otherWord: 'sperma' },
        { word: 'ginosko', l2: 'G1097 (ginosko, "to know")', otherL2: 'G4690 (sperma, "seed")', otherWord: 'sperma' },
        { word: 'zera', l2: 'H2233 (zera, "seed")', otherL2: 'G4690 (sperma, "seed")', otherWord: 'sperma' },
      ];

      for (const tc of cases) {
        // (a) Hidden transliteration with [L2] NOT LAID -> HELD by checkCloseEnforcerLinks
        const linksNoL2 = `L1: ${side} cites Romans 1:3 turning on ${tc.word} in the passage. L3: Acts 2:30 confirms the fleshly line.`;
        const heldNoL2 = checkCloseEnforcerLinks(makeNote('NOT LAID', linksNoL2), RUN90_LIKE_ROUNDS, KJV_MAP);
        assert.equal(heldNoL2.ok, false, `${rule}/${side} hidden "${tc.word}" without [L2] MUST BE HELD`);
        assert.ok(
          heldNoL2.missing.includes('[LINKS] names a Hebrew or Greek word that [L2] does not show'),
          `Expected hidden lexical error for "${tc.word}", got: ${heldNoL2.reason}`,
        );

        // (b) Hidden transliteration with a DIFFERENT word in [L2] -> HELD by checkCloseEnforcerLinks (OFF & LIVE_ON)
        //     and by checkEnforcerLine whenever ENFORCER_LINKS_EVERYWHERE_ENABLED is ON (LIVE_ON).
        const linksDiffL2 = `L1: ${side} cites Romans 1:3 turning on ${tc.word} in the passage. L2: ${tc.otherWord} gives the shown lexical term. L3: Acts 2:30 confirms the fleshly line.`;
        const diffL2Note = makeNote(tc.otherL2, linksDiffL2);
        const heldDiffLinks = checkCloseEnforcerLinks(diffL2Note, RUN90_LIKE_ROUNDS, KJV_MAP);
        assert.equal(heldDiffLinks.ok, false, `${rule}/${side} hidden "${tc.word}" with unrelated [L2] "${tc.otherL2}" MUST BE HELD`);
        assert.ok(
          heldDiffLinks.missing.includes('[LINKS] names a Hebrew or Greek word that [L2] does not show'),
          `Expected hidden lexical error for "${tc.word}" via checkCloseEnforcerLinks, got: ${heldDiffLinks.reason}`,
        );
        if (enforcerLinksEverywhereEnabled()) {
          const heldDiffLine = checkEnforcerLine(diffL2Note, rule, RUN90_LIKE_ROUNDS, KJV_MAP);
          assert.equal(heldDiffLine.ok, false, `${rule}/${side} hidden "${tc.word}" with unrelated [L2] "${tc.otherL2}" MUST BE HELD by checkEnforcerLine`);
          assert.ok(
            heldDiffLine.reason.includes('[LINKS] names a Hebrew or Greek word that [L2] does not show'),
            `Expected hidden lexical error for "${tc.word}" via checkEnforcerLine, got: ${heldDiffLine.reason}`,
          );
        }

        // (c) Shown in [L2] with matching L2: link -> PASSES BOTH checkCloseEnforcerLinks and checkEnforcerLine (OFF & LIVE_ON)
        const passNote = makeNote(
          tc.l2,
          `L1: ${side} cites Romans 1:3 on the passage. L2: ${tc.word} establishes the lexical ground. L3: Acts 2:30 confirms the fleshly line.`,
        );
        const passLinkChk = checkCloseEnforcerLinks(passNote, RUN90_LIKE_ROUNDS, KJV_MAP);
        assert.equal(
          passLinkChk.ok,
          true,
          `${rule}/${side} "${tc.word}" WITH matching [L2] checkCloseEnforcerLinks must PASS; got: ${passLinkChk.reason}`,
        );
        const passLineChk = checkEnforcerLine(passNote, rule, RUN90_LIKE_ROUNDS, KJV_MAP);
        assert.equal(
          passLineChk.ok,
          true,
          `${rule}/${side} "${tc.word}" WITH matching [L2] checkEnforcerLine must PASS; got: ${passLineChk.reason}`,
        );
      }
    });
  }
}

test('E4LV-3: Caller 1 (e4lExtractLaidTransliterations via e4lClassifyL2Segment) treats real laid transliterations as lexical [L2] and NOT prose words beside grant/Strong tokens', () => {
  const makeL1L2Links = (l2: string): string =>
    [
      '[L1] Romans 1:3: "made of the seed of David according to the flesh"',
      `[L2] ${l2}`,
      '[L4] The closing statement rests on the Davidic seed.',
      '[LINKS] L1: Romans 1:3 grounds the seed.',
    ].join(' | ');

  // Real laid transliterations in [L2] (without Strong's number) are classified as valid lexical [L2]:
  // 1) e4lClassifyL2Segment returns valid=true (never "[L2] absent" or "cites no Strongs number or lexical term");
  //    when FOUR_LAYERS_REQUIRED_ENABLED is OFF, checkEnforcerFourLayerSubstance passes outright.
  // 2) sets l2Shown=true in checkCloseEnforcerLinks (so omitting L2: in [LINKS] is caught).
  for (const goodWord of ['sperma: seed', 'karpos: fruit', 'oikos: house', 'ginosko: to know', 'zera: seed']) {
    const e4l = checkEnforcerFourLayerSubstance(
      makeNote(goodWord, 'L1: Romans 1:3 grounds the seed. L3: Acts 2:30 confirms the loins.'),
      'E-CLOSECON',
      RUN90_LIKE_ROUNDS,
      KJV_MAP,
    );
    if (!fourLayersRequired()) {
      assert.equal(e4l.ok, true, `Valid laid transliteration "${goodWord}" in [L2] must PASS E-4L (OFF); got: ${e4l.reason}`);
    } else {
      assert.equal(
        e4l.missing.includes('[L2] absent'),
        false,
        `Valid laid transliteration "${goodWord}" must NOT be rejected as [L2] absent under LIVE_ON`,
      );
      assert.equal(
        e4l.missing.includes('[L2] cites no Strongs number or lexical term standing in the record'),
        false,
        `Valid laid transliteration "${goodWord}" must NOT fail lexical record lookup under LIVE_ON`,
      );
    }

    const linkChk = checkCloseEnforcerLinks(makeL1L2Links(goodWord), RUN90_LIKE_ROUNDS, KJV_MAP);
    assert.equal(linkChk.ok, false, `Valid laid transliteration "${goodWord}" in [L2] must count as shown [L2] requiring L2: in [LINKS]`);
    assert.ok(linkChk.missing.includes('[LINKS] does not hold the link from [L2] to the inference'));
  }

  // Prose words adjacent to grants or multi-word glosses (grants, beside, physical) are NOT classified
  // as laid Hebrew/Greek transliterations in e4lExtractLaidTransliterations:
  for (const proseWord of ['grants: concession', 'beside: next to', 'physical: bodily']) {
    const linkChk = checkCloseEnforcerLinks(makeL1L2Links(proseWord), RUN90_LIKE_ROUNDS, KJV_MAP);
    assert.equal(
      linkChk.missing.includes('[LINKS] does not hold the link from [L2] to the inference'),
      false,
      `Prose word "${proseWord}" must NOT be indexed as a laid Greek/Hebrew transliteration`,
    );
    if (fourLayersRequired()) {
      const e4lProse = checkEnforcerFourLayerSubstance(
        makeNote(proseWord, 'L1: Romans 1:3 grounds the seed. L3: Acts 2:30 confirms the loins.'),
        'E-CLOSECON',
        RUN90_LIKE_ROUNDS,
        KJV_MAP,
      );
      assert.ok(
        e4lProse.missing.includes('[L2] absent'),
        `Prose word "${proseWord}" must be treated as [L2] absent under LIVE_ON; got: ${e4lProse.reason}`,
      );
    }
  }
});
