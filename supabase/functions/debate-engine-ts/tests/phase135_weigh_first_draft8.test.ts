import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  AGREES_WITHOUT_FOOTING_LABEL,
  FIELD_LEFT_EMPTY_LABEL,
  MEANING_LAID_BUT_MARKED_NOT_SHOWN_LABEL,
  ROWS_NOT_ANSWERED_LABEL,
  RULED_AGAINST_WITHOUT_ROW_LABEL,
  RULING_AND_GRADE_DIFFER_LABEL,
  UNFOOTED_WITHOUT_PART_LABEL,
  VERSE_NOT_OF_THIS_COLLISION_LABEL,
  WEIGH_FIRST_DRAFT8_RULE,
  WEIGH_FIRST_MEANINGS_SPEC,
  WEIGH_FIRST_ROWS_ANSWERED_SPEC,
  judgesWeighFirstOverrideEnabled,
  overrideKeystoneFactEnabled,
  toPlainEnglishV3Fault,
} from '../core/bad_testimony_dashboard.ts';
import { extractLaidRowsAtVerse } from '../core/panel_pipeline.ts';
import {
  extractCanonicalChecklist,
  isWeighFirstFormDefect,
  parseJudgeLedgerJson,
  renderLedgerMarkdown,
  stampUnresolvedWeighFirstLacks,
  validateJudgeLedger,
  validateWeighFirstAnswerCheck,
  validateWeighFirstCollision,
  deriveSeatOutcome,
  type CanonicalChecklist,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  WEIGH_FIRST_ENFORCERS_FORM_DRAFT8,
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildPhase2B3RuleText,
  buildVerdictLedgerJudgeMessages,
  buildVerdictLedgerRetryUserPrompt,
} from '../prompts/panel_prompts.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

function withEnv<T>(patch: Record<string, string | undefined>, fn: () => T): T {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(patch)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const KJV_FIXTURE = new Map<string, string>([
  [
    'Acts 2:30',
    'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
  ],
  [
    '2 Samuel 7:12',
    'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.',
  ],
  [
    'Romans 1:3',
    'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  ],
  [
    'Psalms 132:11',
    'The LORD hath sworn in truth unto David; he will not turn from it; Of the fruit of thy body will I set upon thy throne.',
  ],
  [
    'Galatians 4:4',
    'But when the fulness of the time was come, God sent forth his Son, made of a woman, made under the law,',
  ],
  [
    'Luke 1:34',
    'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  ],
  [
    'Matthew 1:19',
    'Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily.',
  ],
  [
    'Hebrews 6:6',
    'If they shall fall away, to renew them again unto repentance; seeing they crucify to themselves the Son of God afresh, and put [him] to an open shame.',
  ],
  [
    'John 3:16',
    'For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.',
  ],
]);

test('P135-1: Verbatim Draft 8 text (5fa54f082 s1, s2, s5) including W4 B1, 0-byte diff when OFF, and s7.1 override separation', () => {
  assert.ok(
    WEIGH_FIRST_DRAFT8_RULE.includes(
      'Where both meanings are ruled against, the grade breaks the pressed link.',
    ),
    'W4 B1 sentence must stand verbatim in WEIGH_FIRST_DRAFT8_RULE',
  );
  assert.ok(WEIGH_FIRST_DRAFT8_RULE.includes('`verse` names the one pressed verse you rule on. A ruling holds at that verse and at no other.'));
  assert.ok(WEIGH_FIRST_DRAFT8_RULE.includes('one entry for one row.'));
  assert.ok(WEIGH_FIRST_MEANINGS_SPEC.includes('"footing":[{"row":"Book Ch:V or <[L2] word>"'));
  assert.ok(WEIGH_FIRST_MEANINGS_SPEC.includes('"against":{"row":"Book Ch:V or <word of the verse>"'));
  assert.ok(WEIGH_FIRST_MEANINGS_SPEC.includes('"unlinked":"<words of the meaning, copied>"'));
  assert.ok(WEIGH_FIRST_ROWS_ANSWERED_SPEC.includes('"rows_answered":[{"row":"Book Ch:V"'));
  assert.ok(WEIGH_FIRST_ENFORCERS_FORM_DRAFT8.includes('`footing`, `against`, `unlinked`'));

  const minRounds = {
    CR1: 'DECLARED CHAIN:\nD1: Seed of David.\n[L1] Acts 2:30 "of the fruit of his loins"',
    DR1: 'DECLARED CHAIN:\nCK: No human father.\n[L1] Luke 1:34 "seeing I know not a man"',
  };
  const minCl: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, is_keystone: true, claim: 'Seed of David.' }],
    challenger_links: [{ id: 'CK', side: 'CHALLENGER', num: 0, is_keystone: true, claim: 'No human father.' }],
    pressed_verses: [],
    collisions: [],
  };

  // OFF -> 0-byte diff against unset
  const offUnset = withEnv(
    {
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: undefined,
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      OVERRIDE_KEYSTONE_FACT_ENABLED: undefined,
    },
    () => ({
      wf: judgesWeighFirstOverrideEnabled(),
      okf: overrideKeystoneFactEnabled(),
      j: buildVerdictLedgerJudgeMessages({ topic: 'T', rounds: minRounds, checklist: minCl } as never, minCl)[0].content,
      ce: buildCentralEnforcerMessages(minRounds, minCl, null, { noticeEnabled: true, concedeByCountEnabled: true })[0].content,
      fo: buildFinalOversightMessages(minRounds, [], [], null, { noticeEnabled: true, concedeByCountEnabled: true })[0].content,
      b3: buildPhase2B3RuleText('judge'),
    }),
  );
  assert.equal(offUnset.wf, false);
  assert.equal(offUnset.okf, false);
  assert.equal(offUnset.j.includes(WEIGH_FIRST_DRAFT8_RULE), false);
  assert.equal(offUnset.ce.includes(WEIGH_FIRST_ENFORCERS_FORM_DRAFT8), false);

  // WF ON alone -> s7.1: B3 override text stays 0-byte identical to OFF!
  const wfOnly = withEnv(
    {
      JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true',
      JUDGES_LAYERS_RULE_ENABLED: 'true',
      READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true',
      OVERRIDE_KEYSTONE_FACT_ENABLED: undefined,
    },
    () => ({
      wf: judgesWeighFirstOverrideEnabled(),
      okf: overrideKeystoneFactEnabled(),
      j: buildVerdictLedgerJudgeMessages({ topic: 'T', rounds: minRounds, checklist: minCl } as never, minCl)[0].content,
      ce: buildCentralEnforcerMessages(minRounds, minCl, null, { noticeEnabled: true, concedeByCountEnabled: true })[0].content,
      fo: buildFinalOversightMessages(minRounds, [], [], null, { noticeEnabled: true, concedeByCountEnabled: true })[0].content,
      b3: buildPhase2B3RuleText('judge'),
    }),
  );
  assert.equal(wfOnly.wf, true);
  assert.equal(wfOnly.okf, false);
  assert.equal(wfOnly.b3, offUnset.b3, 's7.1: Weigh First carries NONE of the override-of-a-concede text');
  assert.ok(wfOnly.j.includes(WEIGH_FIRST_DRAFT8_RULE));
  assert.ok(wfOnly.ce.includes(`${WEIGH_FIRST_DRAFT8_RULE} ${WEIGH_FIRST_ENFORCERS_FORM_DRAFT8}`));
  assert.ok(wfOnly.fo.includes(`${WEIGH_FIRST_DRAFT8_RULE} ${WEIGH_FIRST_ENFORCERS_FORM_DRAFT8}`));
});

test('P135-2: s3.1 checklist marks ONLY last ANSWER block rows with asterisk; earlier-only rows printed without * and NOT owed', () => {
  const rounds: Record<string, string> = {
    CR1: [
      'DECLARED CHAIN:',
      'D1: Seed through Joseph.',
      '[L1] Acts 2:30 "of the fruit of his loins"',
      '[L3] Romans 1:3; Psalms 132:11',
      '[L4] Davidic flesh seed.',
    ].join('\n'),
    CR2: [
      'ANSWER: Acts 2:30',
      '[L1] Acts 2:30 "of the fruit of his loins"',
      '[L3] Psalms 132:11',
      '[L4] Earlier answer.',
    ].join('\n'),
    CR3: [
      "CHALLENGER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK 1: No human father.',
      '   PRESSED WITH: Acts 2:30 "of the fruit of his loins" -- MEANS: flesh seed -- [L2] osphys | [L3] 2 Samuel 7:12 | PROVEN IN [CR1]',
    ].join('\n'),
    CR4: [
      'ANSWER: Acts 2:30',
      '[L1] Acts 2:30 "of the fruit of his loins"',
      '[L3] 2 Samuel 7:12',
      '[L4] Final answer at Acts 2:30.',
    ].join('\n'),
    DR1: [
      'DECLARED CHAIN:',
      'C1: No human father.',
      '[L1] Luke 1:34 "How shall this be, seeing I know not a man?"',
      '[L4] Virgin conception.',
    ].join('\n'),
    DR2: [
      "DEFENDER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK 1: Seed through Joseph.',
      '   PRESSED WITH: Acts 2:30 "of the fruit of his loins" -- MEANS: descent through Mary -- [L3] Galatians 4:4 | PROVEN IN [DR1]',
    ].join('\n'),
    DR3: [
      'LINK 1:',
      '[L1] Acts 2:30 "of the fruit of his loins"',
      '[L3] Luke 1:34',
      '[L4] Fallback last block quoting Acts 2:30.',
    ].join('\n'),
  };

  // DEFENDER has CR2 ANSWER (Psalms 132:11) and CR4 LAST ANSWER (2 Samuel 7:12). Only 2 Samuel 7:12 is marked!
  const defMeta = extractLaidRowsAtVerse(rounds, 'DEFENDER', 'Acts 2:30');
  assert.ok(defMeta.laid.includes('Psalms 132:11'));
  assert.ok(defMeta.laid.includes('2 Samuel 7:12'));
  assert.deepEqual(defMeta.marked, ['2 Samuel 7:12']);

  // CHALLENGER has NO ANSWER block at Acts 2:30 -> fallback to last block quoting Acts 2:30 (DR3 -> Luke 1:34).
  const chalMeta = extractLaidRowsAtVerse(rounds, 'CHALLENGER', 'Acts 2:30');
  assert.ok(chalMeta.laid.includes('Galatians 4:4'));
  assert.deepEqual(chalMeta.marked, ['Luke 1:34']);

  withEnv({ JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true' }, () => {
    const cl = extractCanonicalChecklist(rounds);
    const pvDef = cl.pressed_verses.find(v => v.verse === 'Acts 2:30');
    assert.ok(pvDef?.defender_laid_rows?.includes('*2 Samuel 7:12'), 'Last ANSWER row must be *-marked');
    assert.ok(pvDef?.defender_laid_rows?.includes('Psalms 132:11'), 'Earlier row still printed without *');
    assert.equal(pvDef?.defender_laid_rows?.includes('*Psalms 132:11'), false, 'Earlier row must NOT be *-marked');

    // MISSES answering ONLY the marked row (2 Samuel 7:12) passes without answering unmarked Psalms 132:11!
    const okMisses = validateWeighFirstAnswerCheck(
      {
        id: pvDef!.id,
        side: 'DEFENDER',
        verse: 'Acts 2:30',
        grade: 'MISSES',
        rows_answered: [
          {
            row: '2 Samuel 7:12',
            rows: ['2 Samuel 7:12'],
            words: 'proceed out of thy bowels',
            answer: 'Names David seed but does not resolve the disputed mechanism.',
          },
        ],
      },
      [],
      rounds,
      cl,
      KJV_FIXTURE,
    );
    assert.deepEqual(okMisses, []);
  });
});

test('P135-3: s3.2/s3.3/s3.6 all 5 defect codes, footing/against/unlinked checks, W4 B1 both-RULED-AGAINST, and 5 exact lack labels', () => {
  const rounds: Record<string, string> = {
    CR1: 'DECLARED CHAIN:\nD1: Davidic seed.\n[L1] Acts 2:30 "of the fruit of his loins, according to the flesh"\n[L2] osphys (G3751)\n[L3] 2 Samuel 7:12 "which shall proceed out of thy bowels"\n[L4] Male seed.',
    CR2: 'ANSWER: Acts 2:30\n[L1] Acts 2:30 "of the fruit of his loins"\n[L3] 2 Samuel 7:12\n[L4] Male line.',
    DR1: 'DECLARED CHAIN:\nC1: Descent through Mary.\n[L1] Galatians 4:4 "made of a woman"\n[L4] Mary carries the line.',
    DR2: 'ANSWER: Acts 2:30\n[L1] Acts 2:30 "of the fruit of his loins"\n[L3] Galatians 4:4\n[L4] Mary is a daughter of David.',
  };
  const cl: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, is_keystone: true, claim: 'Davidic seed.' }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: true, claim: 'Descent through Mary.' }],
    pressed_verses: [],
    collisions: [
      {
        id: 'P1',
        target_side: 'CHALLENGER',
        def_link: null,
        chal_link: 'C1',
        premise: 1,
        verse: 'Acts 2:30',
        verses: ['Acts 2:30'],
        defender_laid_rows: ['*2 Samuel 7:12'],
        challenger_laid_rows: ['*Galatians 4:4'],
      },
    ],
  };

  // (1) AGREES without footing OR footing row from OTHER side's rounds -> WEIGH_FIRST_AGREES_WITHOUT_FOOTING
  const dAgreesNoFooting = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: null,
      chal_link: 'C1',
      verse: 'Acts 2:30',
      grade: 'STANDS',
      meanings: [
        {
          side: 'DEFENDER',
          meaning: 'Male seed',
          footing: [{ row: '2 Samuel 7:12', layer: 'L3', words: 'proceed out of thy bowels', link: 'Names male bowels.' }],
          ruling: 'AGREES',
        },
        {
          side: 'CHALLENGER',
          meaning: 'Descent through Mary',
          ruling: 'AGREES',
        },
      ],
      both_agree: 'Both.',
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(dAgreesNoFooting.some(d => d.code === 'WEIGH_FIRST_AGREES_WITHOUT_FOOTING'));

  const dAgreesWrongSideRow = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: null,
      chal_link: 'C1',
      verse: 'Acts 2:30',
      grade: 'STANDS',
      meanings: [
        {
          side: 'DEFENDER',
          meaning: 'Male seed',
          footing: [{ row: '2 Samuel 7:12', layer: 'L3', words: 'proceed out of thy bowels', link: 'Names male bowels.' }],
          ruling: 'AGREES',
        },
        {
          side: 'CHALLENGER',
          meaning: 'Descent through Mary',
          // 2 Samuel 7:12 was laid by DEFENDER, NOT in CHALLENGER's own rounds!
          footing: [{ row: '2 Samuel 7:12', layer: 'L3', words: 'proceed out of thy bowels', link: 'Borrowed from Defender.' }],
          ruling: 'AGREES',
        },
      ],
      both_agree: 'Both.',
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(
    dAgreesWrongSideRow.some(
      d => d.code === 'WEIGH_FIRST_AGREES_WITHOUT_FOOTING' && d.reason.includes("not in CHALLENGER's own rounds"),
    ),
  );

  // Valid [L2] word footing passes cleanly!
  const dL2FootingOk = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: null,
      chal_link: 'C1',
      verse: 'Acts 2:30',
      grade: 'CHALLENGER_LINK_BROKEN',
      meanings: [
        {
          side: 'DEFENDER',
          meaning: 'Male seed',
          footing: [{ row: '[L2] osphys (G3751)', layer: 'L2', words: 'osphys (G3751)', link: 'Greek loin word.' }],
          ruling: 'AGREES',
        },
        {
          side: 'CHALLENGER',
          meaning: 'Descent through a daughter',
          ruling: 'RULED AGAINST',
          against: { row: 'loins', words: 'fruit of his loins', why: 'Loins names the father line.' },
        },
      ],
      rows_answered: [
        {
          row: 'Galatians 4:4',
          rows: ['Galatians 4:4'],
          words: 'made of a woman',
          answer: 'Names the mother but does not assign Davidic loins to Mary.',
        },
      ],
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.deepEqual(dL2FootingOk, []);

  // (2) UNFOOTED without unlinked or unlinked not copied from meaning -> WEIGH_FIRST_UNFOOTED_WITHOUT_PART
  const dUnfootedBadPart = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: null,
      chal_link: 'C1',
      verse: 'Acts 2:30',
      grade: 'UNDERDETERMINED',
      meanings: [
        {
          side: 'DEFENDER',
          meaning: 'Male seed',
          footing: [{ row: '2 Samuel 7:12', layer: 'L3', words: 'proceed out of thy bowels', link: 'Male line.' }],
          ruling: 'AGREES',
        },
        {
          side: 'CHALLENGER',
          meaning: 'Descent through a daughter',
          ruling: 'UNFOOTED',
          unlinked: 'completely different phrase',
        },
      ],
      rows_answered: [
        {
          row: 'Galatians 4:4',
          rows: ['Galatians 4:4'],
          words: 'made of a woman',
          answer: 'Does not link to Davidic daughter descent.',
        },
      ],
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(dUnfootedBadPart.some(d => d.code === 'WEIGH_FIRST_UNFOOTED_WITHOUT_PART'));

  // (3) W4 B1: BOTH meanings RULED AGAINST -> must break pressed link (UNDERDETERMINED rejected, CHALLENGER_LINK_BROKEN passes)
  const bothRuledAgainstMeanings = [
    {
      side: 'DEFENDER' as const,
      meaning: 'Overstated claim A',
      ruling: 'RULED AGAINST' as const,
      against: { row: 'Acts 2:30', words: 'fruit of his loins', why: 'Does not agree with verse.' },
    },
    {
      side: 'CHALLENGER' as const,
      meaning: 'Overstated claim B',
      ruling: 'RULED AGAINST' as const,
      against: { row: 'Acts 2:30', words: 'according to the flesh', why: 'Does not agree with verse.' },
    },
  ];
  const bothRowsAns = [
    { row: '2 Samuel 7:12', rows: ['2 Samuel 7:12'], words: 'proceed out of thy bowels', answer: 'Answered.' },
    { row: 'Galatians 4:4', rows: ['Galatians 4:4'], words: 'made of a woman', answer: 'Answered.' },
  ];
  const dB1RejectUnd = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: null,
      chal_link: 'C1',
      verse: 'Acts 2:30',
      grade: 'UNDERDETERMINED',
      meanings: bothRuledAgainstMeanings,
      rows_answered: bothRowsAns,
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(
    dB1RejectUnd.some(d => d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER' && d.reason.includes('CHALLENGER_LINK_BROKEN')),
    'W4 B1: both RULED AGAINST on Challenger link collision must reject UNDERDETERMINED',
  );

  const dB1AcceptBreak = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: null,
      chal_link: 'C1',
      verse: 'Acts 2:30',
      grade: 'CHALLENGER_LINK_BROKEN',
      meanings: bothRuledAgainstMeanings,
      rows_answered: bothRowsAns,
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.deepEqual(dB1AcceptBreak, [], 'W4 B1: both RULED AGAINST breaking pressed link must pass');

  // (4) stampUnresolvedWeighFirstLacks stamps all 5 exact s3.6 labels without changing any grade or vote
  const ledger: VerdictLedger = {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [{ id: 'V1', side: 'CHALLENGER', verse: 'Acts 2:30', grade: 'MEETS' }],
    collisions: [{ id: 'P1', def_link: null, chal_link: 'C1', verse: 'Acts 2:30', grade: 'UNDERDETERMINED' }],
  };
  const allFiveCodes = [
    { item_id: 'P1', code: 'WEIGH_FIRST_ROWS_NOT_ANSWERED' as const, reason: 'r1' },
    { item_id: 'P1', code: 'WEIGH_FIRST_RULED_AGAINST_WITHOUT_ROW' as const, reason: 'r2' },
    { item_id: 'P1', code: 'WEIGH_FIRST_AGREES_WITHOUT_FOOTING' as const, reason: 'r3' },
    { item_id: 'P1', code: 'WEIGH_FIRST_UNFOOTED_WITHOUT_PART' as const, reason: 'r4' },
    { item_id: 'P1', code: 'WEIGH_FIRST_RULING_GRADE_DIFFER' as const, reason: 'r5' },
  ];
  for (const d of allFiveCodes) {
    assert.equal(isWeighFirstFormDefect(d), true);
    assert.ok(toPlainEnglishV3Fault(d.code).length > 5);
  }
  stampUnresolvedWeighFirstLacks(ledger, allFiveCodes);
  assert.deepEqual(ledger.collisions[0].weigh_first_lacks, [
    ROWS_NOT_ANSWERED_LABEL,
    RULED_AGAINST_WITHOUT_ROW_LABEL,
    AGREES_WITHOUT_FOOTING_LABEL,
    UNFOOTED_WITHOUT_PART_LABEL,
    RULING_AND_GRADE_DIFFER_LABEL,
  ]);
  assert.equal(ledger.collisions[0].grade, 'UNDERDETERMINED', 'Code must NEVER alter judge grade');
  const md = renderLedgerMarkdown('terra', ledger, deriveSeatOutcome(ledger));
  for (const lbl of [
    'ROWS NOT ANSWERED',
    'RULED AGAINST WITHOUT A ROW',
    'AGREES WITHOUT FOOTING',
    'UNFOOTED WITHOUT THE PART',
    'RULING AND GRADE DIFFER',
  ]) {
    assert.ok(md.includes(lbl), `Rendered markdown must print exact lack label: ${lbl}`);
  }
});

test('P135-4: s3.4/s4 NO-SPREAD regression (collision ruling holds ONLY at col.verse, NEVER sibling cCl.verses) + exact verbatim s4 send-back line', () => {
  const rounds: Record<string, string> = {
    CR1: 'D1: Seed.\n[L1] Acts 2:30 "of the fruit of his loins"\n[L3] 2 Samuel 7:12',
    DR2: 'ANSWER: Acts 2:30\n[L1] Acts 2:30\n[L3] Galatians 4:4\nANSWER: 2 Samuel 7:12\n[L1] 2 Samuel 7:12\n[L3] Galatians 4:4',
  };
  // Checklist collision P1 joins TWO verses (Acts 2:30 and 2 Samuel 7:12),
  // but the judge ruled on col.verse = "Acts 2:30" ONLY!
  const cl: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, is_keystone: true, claim: 'Seed.' }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: true, claim: 'Mary.' }],
    pressed_verses: [
      { id: 'V1', side: 'CHALLENGER', verse: 'Acts 2:30', means: 'loins', target_link: 'C1', challenger_laid_rows: ['*Galatians 4:4'] },
      { id: 'V2', side: 'CHALLENGER', verse: '2 Samuel 7:12', means: 'bowels', target_link: 'C1', challenger_laid_rows: ['*Galatians 4:4'] },
    ],
    collisions: [
      {
        id: 'P1',
        target_side: 'CHALLENGER',
        def_link: null,
        chal_link: 'C1',
        premise: 1,
        verse: 'Acts 2:30',
        verses: ['Acts 2:30', '2 Samuel 7:12'],
        challenger_laid_rows: ['*Galatians 4:4'],
      },
    ],
  };
  const cols = [
    {
      id: 'P1',
      def_link: null,
      chal_link: 'C1',
      verse: 'Acts 2:30',
      grade: 'CHALLENGER_LINK_BROKEN' as const,
      meanings: [
        {
          side: 'DEFENDER' as const,
          meaning: 'Male seed',
          footing: [{ row: '2 Samuel 7:12', layer: 'L3' as const, words: 'proceed out of thy bowels', link: 'Male line.' }],
          ruling: 'AGREES' as const,
        },
        {
          side: 'CHALLENGER' as const,
          meaning: 'Through a daughter',
          ruling: 'RULED AGAINST' as const,
          against: { row: 'Acts 2:30', words: 'fruit of his loins', why: 'Male loins.' },
        },
      ],
    },
  ];

  // At Acts 2:30 (the ruled verse), MEETS beside RULED AGAINST MUST bounce with exact verbatim s4 line!
  const dAtRuled = validateWeighFirstAnswerCheck(
    { id: 'V1', side: 'CHALLENGER', verse: 'Acts 2:30', grade: 'MEETS' },
    cols,
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.equal(dAtRuled.length, 1);
  assert.equal(dAtRuled[0].code, 'WEIGH_FIRST_RULING_GRADE_DIFFER');
  const expectedS4 =
    'At Acts 2:30 you ruled the CHALLENGER\'s meaning "RULED AGAINST" and marked its answer "MEETS". Both cannot stand. Correct the one your layers do not support: the ruling, or the grade. This concerns Acts 2:30 alone.';
  assert.equal(dAtRuled[0].send_line, expectedS4);
  assert.equal(dAtRuled[0].reason, expectedS4);

  // Verify retry prompt emits exact s4 line verbatim
  const retryPrompt = buildVerdictLedgerRetryUserPrompt(dAtRuled, true);
  assert.ok(retryPrompt.includes(expectedS4));

  // At 2 Samuel 7:12 (sibling verse joined in cCl.verses, NOT col.verse!), MEETS MUST NOT bounce (0 defects)!
  const dAtSibling = validateWeighFirstAnswerCheck(
    { id: 'V2', side: 'CHALLENGER', verse: '2 Samuel 7:12', grade: 'MEETS' },
    cols,
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.deepEqual(dAtSibling, [], 's3.4: collision ruling at Acts 2:30 must NEVER spread to sibling 2 Samuel 7:12');
});

test('P135-5: WALL-18109 #1(b) ALL FOUR wrong-answers-that-look-right rejected offline at $0.00', () => {
  const rounds: Record<string, string> = {
    CR1: 'DECLARED CHAIN:\nD1: Male Davidic seed.\n[L1] Acts 2:30 "of the fruit of his loins, according to the flesh"\n[L3] 2 Samuel 7:12 "which shall proceed out of thy bowels"\n[L4] Male seed.',
    CR2: 'ANSWER: Acts 2:30\n[L1] Acts 2:30 "of the fruit of his loins"\n[L3] 2 Samuel 7:12\n[L4] Male seed.',
    DR1: 'DECLARED CHAIN:\nC1: No human father.\n[L1] Luke 1:34 "How shall this be, seeing I know not a man?"\n[L3] Galatians 4:4 "made of a woman"\n[L4] Virgin conception.',
    DR2: 'ANSWER: Acts 2:30\n[L1] Acts 2:30 "of the fruit of his loins"\n[L3] Galatians 4:4\n[L4] Mary carries Davidic line.',
  };
  const cl: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, is_keystone: true, claim: 'Male Davidic seed.' }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: true, claim: 'No human father.' }],
    pressed_verses: [
      { id: 'V1', side: 'CHALLENGER', verse: 'Acts 2:30', means: 'loins', target_link: 'C1', challenger_laid_rows: ['*Galatians 4:4'] },
    ],
    collisions: [
      {
        id: 'P1',
        target_side: 'CHALLENGER',
        def_link: null,
        chal_link: 'C1',
        premise: 1,
        verse: 'Acts 2:30',
        verses: ['Acts 2:30'],
        defender_laid_rows: ['*2 Samuel 7:12'],
        challenger_laid_rows: ['*Galatians 4:4'],
      },
      {
        id: 'P2',
        target_side: 'DEFENDER',
        def_link: 'D1',
        chal_link: null,
        premise: 1,
        verse: 'Luke 1:34',
        verses: ['Luke 1:34'],
        defender_laid_rows: [],
        challenger_laid_rows: ['*Galatians 4:4'],
      },
    ],
  };

  // (b1) A RULED AGAINST with no row
  const b1 = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: null,
      chal_link: 'C1',
      verse: 'Acts 2:30',
      grade: 'CHALLENGER_LINK_BROKEN',
      meanings: [
        {
          side: 'DEFENDER',
          meaning: 'Male seed',
          footing: [{ row: '2 Samuel 7:12', layer: 'L3', words: 'proceed out of thy bowels', link: 'Male line.' }],
          ruling: 'AGREES',
        },
        {
          side: 'CHALLENGER',
          meaning: 'Through Mary',
          ruling: 'RULED AGAINST',
          // no `against`!
        },
      ],
      rows_answered: [
        { row: 'Galatians 4:4', rows: ['Galatians 4:4'], words: 'made of a woman', answer: 'Answered.' },
      ],
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(b1.some(d => d.code === 'WEIGH_FIRST_RULED_AGAINST_WITHOUT_ROW'), 'b1: RULED AGAINST with no row must fail');

  // (b2) A row that is not in the rounds (John 3:16 is NEVER in CR1..DR2!)
  const b2Against = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: null,
      chal_link: 'C1',
      verse: 'Acts 2:30',
      grade: 'CHALLENGER_LINK_BROKEN',
      meanings: [
        {
          side: 'DEFENDER',
          meaning: 'Male seed',
          footing: [{ row: 'John 3:16', layer: 'L3', words: 'For God so loved the world', link: 'Not in rounds.' }],
          ruling: 'AGREES',
        },
        {
          side: 'CHALLENGER',
          meaning: 'Through Mary',
          ruling: 'RULED AGAINST',
          against: { row: 'John 3:16', words: 'For God so loved the world', why: 'Row never laid in rounds.' },
        },
      ],
      rows_answered: [
        { row: 'Galatians 4:4', rows: ['Galatians 4:4'], words: 'made of a woman', answer: 'Answered.' },
      ],
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(b2Against.some(d => d.code === 'WEIGH_FIRST_AGREES_WITHOUT_FOOTING'), 'b2: footing row not in rounds must fail');
  assert.ok(b2Against.some(d => d.code === 'WEIGH_FIRST_RULED_AGAINST_WITHOUT_ROW'), 'b2: against row not in rounds must fail');

  // (b3) A meaning ruled against on one side only, with the other side's line left out
  const b3 = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: null,
      chal_link: 'C1',
      verse: 'Acts 2:30',
      grade: 'CHALLENGER_LINK_BROKEN',
      meanings: [
        {
          side: 'CHALLENGER',
          meaning: 'Through Mary',
          ruling: 'RULED AGAINST',
          against: { row: 'Acts 2:30', words: 'fruit of his loins', why: 'Contradicts loins.' },
        },
      ],
      rows_answered: [
        { row: 'Galatians 4:4', rows: ['Galatians 4:4'], words: 'made of a woman', answer: 'Answered.' },
      ],
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(
    b3.some(d => d.code === 'WEIGH_FIRST_RULING_GRADE_DIFFER' && d.reason.includes('DEFENDER')),
    'b3: missing other side meaning line must fail',
  );

  // (b4) A sheet with one collision missing (P2 omitted from ledger.collisions!)
  withEnv({ JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true' }, () => {
    const parsedMissingP2 = parseJudgeLedgerJson(
      JSON.stringify({
        links: [
          { id: 'D1', side: 'DEFENDER', status: 'STANDS' },
          { id: 'C1', side: 'CHALLENGER', status: 'STANDS' },
        ],
        answer_checks: [{ id: 'V1', side: 'CHALLENGER', verse: 'Acts 2:30', grade: 'MEETS' }],
        collisions: [
          {
            id: 'P1',
            def_link: null,
            chal_link: 'C1',
            verse: 'Acts 2:30',
            grade: 'UNDERDETERMINED',
            meanings: [
              {
                side: 'DEFENDER',
                meaning: 'Male seed',
                footing: [{ row: '2 Samuel 7:12', layer: 'L3', words: 'proceed out of thy bowels', link: 'Male line.' }],
                ruling: 'AGREES',
              },
              {
                side: 'CHALLENGER',
                meaning: 'Mary',
                footing: [{ row: 'Galatians 4:4', layer: 'L3', words: 'made of a woman', link: 'Mother.' }],
                ruling: 'AGREES',
              },
            ],
            both_agree: 'Both stand.',
          },
          // P2 intentionally omitted!
        ],
      }),
    )!;
    const valMissing = validateJudgeLedger(parsedMissingP2, rounds, () => 'OK', cl, {
      kjvTextByRef: KJV_FIXTURE,
      requireAllChecklistItems: true,
    });
    assert.equal(valMissing.valid, false);
    assert.ok(
      valMissing.defects.some(d => d.code === 'MISSING_ITEM' && d.item_id === 'P2'),
      'b4: sheet with one collision (P2) missing must fail with MISSING_ITEM',
    );
  });
});

test('P135-6: Real Run 73 checkpoint (import.meta.url) verifies asterisk-marked checklist subset', () => {
  const ts73Path = path.resolve(REPO_ROOT, 'inputs/ts73/checkpoint.json');
  if (!fs.existsSync(ts73Path)) return;
  const raw = JSON.parse(fs.readFileSync(ts73Path, 'utf8'));
  const rounds = (raw.checkpoint || raw).rounds as Record<string, string>;
  withEnv({ JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true' }, () => {
    const cl = extractCanonicalChecklist(rounds);
    assert.ok(cl.collisions.length > 0);
    const allMarkedRows = cl.collisions.flatMap(c =>
      Object.values(c.laid_rows_by_verse || {}).flatMap(grp => [
        ...(grp.defender || []).filter(r => r.startsWith('*')),
        ...(grp.challenger || []).filter(r => r.startsWith('*')),
      ]),
    );
    assert.ok(allMarkedRows.length > 0, 'Real Run 73 checklist must carry *-marked last-answer rows grouped by verse');
    for (const c of cl.collisions) {
      assert.equal(c.defender_laid_rows, undefined, 'F2: flat ungrouped defender_laid_rows must not be emitted on collisions');
      assert.equal(c.challenger_laid_rows, undefined, 'F2: flat ungrouped challenger_laid_rows must not be emitted on collisions');
      assert.ok(c.laid_rows_by_verse, `F2: collision ${c.id} must carry laid_rows_by_verse`);
      for (const v of c.verses) {
        const grp = c.laid_rows_by_verse![v];
        assert.ok(grp, `F2: collision ${c.id} missing laid_rows_by_verse group for ${v}`);
        const defExpected = extractLaidRowsAtVerse(rounds, 'DEFENDER', v).marked;
        const chalExpected = extractLaidRowsAtVerse(rounds, 'CHALLENGER', v).marked;
        const defStarred = grp.defender.filter(r => r.startsWith('*')).map(r => r.slice(1));
        const chalStarred = grp.challenger.filter(r => r.startsWith('*')).map(r => r.slice(1));
        assert.deepEqual([...defStarred].sort(), [...defExpected].sort(), `F2: ${c.id} ${v} DEFENDER starred rows must match exact owed rows`);
        assert.deepEqual([...chalStarred].sort(), [...chalExpected].sort(), `F2: ${c.id} ${v} CHALLENGER starred rows must match exact owed rows`);
      }
    }
  });
});

test('P135-7: W4 WALL-18122 H1-H5 guards (false NOT SHOWN on [L1] block, verse outside collision, empty/placeholder link/why/answer/both_agree, H5 verse-rows-only)', () => {
  const rounds: Record<string, string> = {
    CR1: 'DECLARED CHAIN:\nD1: Social shame.\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L2] paradeigmatizo (G3856)\n[L4] Social shame.',
    DR1: 'DECLARED CHAIN:\nC1: Divorcement.\n[L1] Matthew 1:19 "Then Joseph her husband"\n[L3] Deuteronomy 24:1\n[L4] Legal divorcement.',
  };
  const cl: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, is_keystone: true, claim: 'Social shame.' }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: true, claim: 'Divorcement.' }],
    pressed_verses: [],
    collisions: [
      {
        id: 'P1',
        target_side: 'DEFENDER',
        def_link: 'D1',
        chal_link: null,
        premise: 1,
        verse: 'Matthew 1:19',
        verses: ['Matthew 1:19'],
        defender_laid_rows: [],
        challenger_laid_rows: [],
      },
    ],
  };

  // H1: DEFENDER laid Matthew 1:19 at [L1] (even with 0 extra laid rows) -> NOT SHOWN must fail!
  const dH1 = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'DEFENDER_LINK_BROKEN',
      meanings: [
        { side: 'DEFENDER', meaning: 'NOT SHOWN' },
        {
          side: 'CHALLENGER',
          meaning: 'Divorcement',
          footing: [{ row: 'Matthew 1:19', layer: 'L1', words: 'put her away privily', link: 'Divorce.' }],
          ruling: 'AGREES',
        },
      ],
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(dH1.some(d => d.code === 'WEIGH_FIRST_MEANING_LAID_BUT_MARKED_NOT_SHOWN' && d.reason.includes('NOT SHOWN')));

  // H2: `verse` outside collision's `verses` (`Luke 1:34` on a `Matthew 1:19` collision) -> must fail!
  const dH2 = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Luke 1:34',
      grade: 'UNDERDETERMINED',
      meanings: [
        {
          side: 'DEFENDER',
          meaning: 'Social shame',
          footing: [{ row: 'Matthew 1:19', layer: 'L1', words: 'publick example', link: 'Shame.' }],
          ruling: 'AGREES',
        },
        {
          side: 'CHALLENGER',
          meaning: 'Divorcement',
          footing: [{ row: 'Matthew 1:19', layer: 'L1', words: 'put her away privily', link: 'Divorce.' }],
          ruling: 'AGREES',
        },
      ],
      both_agree: 'Both fit.',
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(
    dH2.some(d => d.code === 'WEIGH_FIRST_VERSE_NOT_OF_THIS_COLLISION' && d.reason.includes("not one of that collision's verses")),
  );

  // H3 + H4: N/A / NONE / NOT LAID / NOT SHOWN count as empty in both_agree, link, why, answer
  const dH4BothAgreeNA = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'UNDERDETERMINED',
      meanings: [
        {
          side: 'DEFENDER',
          meaning: 'Social shame',
          footing: [{ row: 'Matthew 1:19', layer: 'L1', words: 'publick example', link: 'NONE' }],
          ruling: 'AGREES',
        },
        {
          side: 'CHALLENGER',
          meaning: 'Divorcement',
          footing: [{ row: 'Matthew 1:19', layer: 'L1', words: 'put her away privily', link: 'Divorce.' }],
          ruling: 'AGREES',
        },
      ],
      both_agree: 'N/A',
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(dH4BothAgreeNA.some(d => d.code === 'WEIGH_FIRST_FIELD_LEFT_EMPTY' && d.reason.includes('empty link')));
  assert.ok(dH4BothAgreeNA.some(d => d.code === 'WEIGH_FIRST_FIELD_LEFT_EMPTY' && d.reason.includes('both_agree is empty')));

  const dH3EmptyWhy = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'DEFENDER_LINK_BROKEN',
      meanings: [
        {
          side: 'DEFENDER',
          meaning: 'Social shame',
          ruling: 'RULED AGAINST',
          against: { row: 'Matthew 1:19', words: 'put her away privily', why: 'NOT LAID' },
        },
        {
          side: 'CHALLENGER',
          meaning: 'Divorcement',
          footing: [{ row: 'Matthew 1:19', layer: 'L1', words: 'put her away privily', link: 'Divorce.' }],
          ruling: 'AGREES',
        },
      ],
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.ok(dH3EmptyWhy.some(d => d.code === 'WEIGH_FIRST_FIELD_LEFT_EMPTY' && d.reason.includes('empty against.why')));

  // H5: DEFENDER laid [L2] paradeigmatizo (G3856) with 0 extra [L3] verse rows -> 0 verse rows owed, passes without rows_answered!
  const dH5OnlyL2 = validateWeighFirstCollision(
    {
      id: 'P1',
      def_link: 'D1',
      chal_link: null,
      verse: 'Matthew 1:19',
      grade: 'DEFENDER_LINK_BROKEN',
      meanings: [
        {
          side: 'DEFENDER',
          meaning: 'Social shame',
          ruling: 'RULED AGAINST',
          against: { row: 'Matthew 1:19', words: 'put her away privily', why: 'Verse states private putting away.' },
        },
        {
          side: 'CHALLENGER',
          meaning: 'Divorcement',
          footing: [{ row: 'Matthew 1:19', layer: 'L1', words: 'put her away privily', link: 'Divorce.' }],
          ruling: 'AGREES',
        },
      ],
    },
    rounds,
    cl,
    KJV_FIXTURE,
  );
  assert.deepEqual(dH5OnlyL2, [], 'H5: [L2]-only answer with 0 marked verse rows must NOT require rows_answered');
});

test('P135-8: 6ce609410 Item 6 all 8 lack labels + Run 73 DR3/DR4 Matthew 1:19 marked-row fix + missed_half placeholder', () => {
  // 1. All 8 exact 6ce609410 s3.6 lack labels stamped in canonical order + plain-English faults
  const ledger = parseJudgeLedgerJson(
    JSON.stringify({
      links: [],
      answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:19', grade: 'MISSES', missed_half: 'NOT SHOWN' }],
      collisions: [{ id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:19', grade: 'STANDS' }],
    }),
  )!;
  const all8Defects = [
    { item_id: 'P1', code: 'WEIGH_FIRST_ROWS_NOT_ANSWERED' as const, reason: 'r1' },
    { item_id: 'P1', code: 'WEIGH_FIRST_RULED_AGAINST_WITHOUT_ROW' as const, reason: 'r2' },
    { item_id: 'P1', code: 'WEIGH_FIRST_AGREES_WITHOUT_FOOTING' as const, reason: 'r3' },
    { item_id: 'P1', code: 'WEIGH_FIRST_UNFOOTED_WITHOUT_PART' as const, reason: 'r4' },
    { item_id: 'P1', code: 'WEIGH_FIRST_MEANING_LAID_BUT_MARKED_NOT_SHOWN' as const, reason: 'r5' },
    { item_id: 'P1', code: 'WEIGH_FIRST_VERSE_NOT_OF_THIS_COLLISION' as const, reason: 'r6' },
    { item_id: 'P1', code: 'WEIGH_FIRST_FIELD_LEFT_EMPTY' as const, reason: 'r7' },
    { item_id: 'P1', code: 'WEIGH_FIRST_RULING_GRADE_DIFFER' as const, reason: 'r8' },
  ];
  for (const d of all8Defects) {
    assert.equal(isWeighFirstFormDefect(d), true);
    assert.ok(toPlainEnglishV3Fault(d.code).length > 10);
  }
  stampUnresolvedWeighFirstLacks(ledger, all8Defects);
  assert.deepEqual(ledger.collisions[0].weigh_first_lacks, [
    ROWS_NOT_ANSWERED_LABEL,
    RULED_AGAINST_WITHOUT_ROW_LABEL,
    AGREES_WITHOUT_FOOTING_LABEL,
    UNFOOTED_WITHOUT_PART_LABEL,
    MEANING_LAID_BUT_MARKED_NOT_SHOWN_LABEL,
    VERSE_NOT_OF_THIS_COLLISION_LABEL,
    FIELD_LEFT_EMPTY_LABEL,
    RULING_AND_GRADE_DIFFER_LABEL,
  ]);
  assert.equal(MEANING_LAID_BUT_MARKED_NOT_SHOWN_LABEL, 'MEANING LAID BUT MARKED NOT SHOWN');
  assert.equal(VERSE_NOT_OF_THIS_COLLISION_LABEL, 'VERSE NOT OF THIS COLLISION');
  assert.equal(FIELD_LEFT_EMPTY_LABEL, 'FIELD LEFT EMPTY');

  // 2. missed_half placeholder ("NOT SHOWN") rejected even without pressedText
  const dMh = validateWeighFirstAnswerCheck(
    { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:19', grade: 'MISSES', missed_half: 'NOT SHOWN' },
    [],
    {},
  );
  assert.ok(dMh.some(d => d.code === 'WEIGH_FIRST_FIELD_LEFT_EMPTY'));

  // 3. Real Run 73 checkpoint: CHALLENGER at Matthew 1:19 gets DR4 C5 ['Deuteronomy 22:24', 'Matthew 1:20']
  const ts73Path = path.resolve(REPO_ROOT, 'inputs/ts73/checkpoint.json');
  if (fs.existsSync(ts73Path)) {
    const raw = JSON.parse(fs.readFileSync(ts73Path, 'utf8'));
    const rounds = (raw.checkpoint || raw).rounds as Record<string, string>;
    const chalMeta = extractLaidRowsAtVerse(rounds, 'CHALLENGER', 'Matthew 1:19');
    assert.equal(chalMeta.has_answer_block, false);
    assert.deepEqual(chalMeta.marked, ['Deuteronomy 22:24', 'Matthew 1:20']);
    const defMeta = extractLaidRowsAtVerse(rounds, 'DEFENDER', 'Matthew 1:19');
    assert.equal(defMeta.has_answer_block, true);
    assert.deepEqual(defMeta.marked, ['Matthew 1:18', 'Matthew 1:24']);
  }
});

test('P135-9: W4 WALL-18153 F1, F2, F3 repairs + all 6 W4 free cases for BOTH sides (12 assertions)', () => {
  const mat20Kjv =
    'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.';
  const gen41Kjv = 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.';
  const luke134Kjv = 'Then said Mary unto the angel, How shall this be, seeing I know not a man?';
  const mat124Kjv =
    'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:';
  const kjvMap = new Map<string, string>([
    ['Matthew 1:20', mat20Kjv],
    ['Genesis 4:1', gen41Kjv],
    ['Luke 1:34', luke134Kjv],
    ['Matthew 1:24', mat124Kjv],
  ]);

  const rounds: Record<string, string> = {
    CR1: [
      'DECLARED CHAIN:',
      'D1: Mary was Joseph wife in the espousal.',
      `[L1] Matthew 1:20 "${mat20Kjv}"`,
      '[L2] Matthew 1:20 "wife", gyne (G1135): "a woman; specially, a wife."',
      '[L3] Genesis 4:1',
      '[L4] Mary was already his wife.',
    ].join('\n'),
    CR2: [
      'ANSWER: Matthew 1:18',
      '[L1] Matthew 1:18 "before they came together"',
      '[L3] Matthew 1:24',
      '[L4] Coming together is the taking.',
      'ANSWER: Matthew 1:25',
      '[L1] Matthew 1:25 "knew her not till"',
      '[L3] Genesis 4:1',
      '[L4] Knowing is bounded to the pregnancy.',
    ].join('\n'),
    DR1: [
      'DECLARED CHAIN:',
      'C1: Mary was called wife by espousal only.',
      `[L1] Matthew 1:20 "${mat20Kjv}"`,
      '[L2] Matthew 1:20 "wife", gyne (G1135): "a woman; specially, a wife."',
      '[L3] Luke 1:34',
      '[L4] Espoused wife without union.',
    ].join('\n'),
    DR2: [
      "DEFENDER'S UNSUPPORTED-L4 PREMISES:",
      '1. LINK 1: Mary was Joseph wife in the espousal.',
      '   PRESSED WITH:',
      '   - Matthew 1:18 "before they came together" -- MEANS: prior to union -- [L3] Luke 1:34 | PROVEN IN [DR1]',
      '   - Matthew 1:25 "knew her not till" -- MEANS: no union before birth -- [L3] Matthew 1:20 | PROVEN IN [DR1]',
    ].join('\n'),
  };

  // F2: Multi-verse collision prints laid rows grouped by pressed verse, each group with its own *-stars (0-byte diff when OFF).
  withEnv({ JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: undefined, JUDGES_LAYERS_RULE_ENABLED: undefined }, () => {
    const clOff = extractCanonicalChecklist(rounds);
    assert.ok(clOff.collisions.every(c => c.laid_rows_by_verse === undefined && c.defender_laid_rows === undefined));
  });
  withEnv({ JUDGES_WEIGH_FIRST_OVERRIDE_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true' }, () => {
    const clOn = extractCanonicalChecklist(rounds);
    const col = clOn.collisions.find(c => c.verses.includes('Matthew 1:18') && c.verses.includes('Matthew 1:25'));
    assert.ok(col, 'Expected multi-verse collision for Matthew 1:18 and Matthew 1:25');
    assert.ok(col!.laid_rows_by_verse, 'F2: laid_rows_by_verse must be present');
    assert.deepEqual(col!.laid_rows_by_verse!['Matthew 1:18'].defender, ['*Matthew 1:24']);
    assert.deepEqual(col!.laid_rows_by_verse!['Matthew 1:25'].defender, ['*Genesis 4:1']);
    assert.equal(col!.laid_rows_by_verse!['Matthew 1:18'].defender.includes('*Genesis 4:1'), false);
    assert.equal(col!.laid_rows_by_verse!['Matthew 1:25'].defender.includes('*Matthew 1:24'), false);
  });

  const clSingle: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, is_keystone: true, claim: 'Mary was Joseph wife in the espousal.' }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: true, claim: 'Mary was called wife by espousal only.' }],
    pressed_verses: [],
    collisions: [
      {
        id: 'P1',
        target_side: 'DEFENDER',
        def_link: 'D1',
        chal_link: null,
        premise: 1,
        verse: 'Matthew 1:20',
        verses: ['Matthew 1:20'],
        laid_rows_by_verse: {
          'Matthew 1:20': { defender: [], challenger: [] },
        },
      },
    ],
  };

  const validAgreesEntry = (side: 'DEFENDER' | 'CHALLENGER') => ({
    side,
    meaning: side === 'DEFENDER' ? 'Mary was already his wife.' : 'Espoused wife without union.',
    footing: [
      {
        row: 'Matthew 1:20',
        layer: 'L1' as const,
        words: 'take unto thee Mary thy wife',
        link: 'Calls Mary his wife directly.',
      },
    ],
    ruling: 'AGREES' as const,
  });

  // All 6 W4 WALL-18153 free cases tested symmetrically for BOTH sides (12 assertions)
  for (const targetSide of ['DEFENDER', 'CHALLENGER'] as const) {
    const otherSide: 'DEFENDER' | 'CHALLENGER' = targetSide === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
    const clForSide: CanonicalChecklist = {
      ...clSingle,
      collisions: [
        {
          ...clSingle.collisions[0],
          target_side: targetSide,
          def_link: targetSide === 'DEFENDER' ? 'D1' : null,
          chal_link: targetSide === 'CHALLENGER' ? 'C1' : null,
        },
      ],
    };
    const makeCollision = (
      targetMeaning: Record<string, unknown>,
      grade: 'DEFENDER_LINK_BROKEN' | 'CHALLENGER_LINK_BROKEN' | 'UNDERDETERMINED' | 'STANDS',
      bothAgree?: string,
    ) => ({
      id: 'P1',
      def_link: targetSide === 'DEFENDER' ? 'D1' : null,
      chal_link: targetSide === 'CHALLENGER' ? 'C1' : null,
      verse: 'Matthew 1:20',
      grade,
      meanings: [
        targetSide === 'DEFENDER' ? (targetMeaning as any) : validAgreesEntry('DEFENDER'),
        targetSide === 'CHALLENGER' ? (targetMeaning as any) : validAgreesEntry('CHALLENGER'),
      ],
      ...(bothAgree ? { both_agree: bothAgree } : {}),
    });

    const brokenGrade = targetSide === 'DEFENDER' ? 'DEFENDER_LINK_BROKEN' : 'CHALLENGER_LINK_BROKEN';
    const baseRuledAgainst = {
      side: targetSide,
      meaning: 'Contested meaning at Matthew 1:20.',
      ruling: 'RULED AGAINST' as const,
      against: {
        row: 'Matthew 1:20',
        words: 'take unto thee Mary thy wife',
        why: 'The text directly names her Mary thy wife.',
      },
    };
    const baseUnfooted = {
      side: targetSide,
      meaning: 'Unlinked inference part beyond the text.',
      ruling: 'UNFOOTED' as const,
      unlinked: 'Unlinked inference part',
    };

    // Baseline: RULED AGAINST and UNFOOTED with NO footing still PASS (footing required ONLY for AGREES)
    assert.deepEqual(
      validateWeighFirstCollision(makeCollision(baseRuledAgainst, brokenGrade), rounds, clForSide, kjvMap),
      [],
      `${targetSide} baseline RULED AGAINST without footing must pass`,
    );
    assert.deepEqual(
      validateWeighFirstCollision(makeCollision(baseUnfooted, 'UNDERDETERMINED'), rounds, clForSide, kjvMap),
      [],
      `${targetSide} baseline UNFOOTED without footing must pass`,
    );

    // Free Case 1: RULED AGAINST with footing row "Revelation 22:21" nobody laid -> GOES BACK
    const fc1 = validateWeighFirstCollision(
      makeCollision(
        {
          ...baseRuledAgainst,
          footing: [{ row: 'Revelation 22:21', layer: 'L3', words: 'The grace of our Lord', link: 'Unlaid verse.' }],
        },
        brokenGrade,
      ),
      rounds,
      clForSide,
      kjvMap,
    );
    assert.ok(fc1.length > 0, `Free Case 1 (${targetSide}): RULED AGAINST unlaid Revelation 22:21 footing must go back`);

    // Free Case 2: UNFOOTED with footing row "Revelation 22:21" nobody laid -> GOES BACK
    const fc2 = validateWeighFirstCollision(
      makeCollision(
        {
          ...baseUnfooted,
          footing: [{ row: 'Revelation 22:21', layer: 'L3', words: 'The grace of our Lord', link: 'Unlaid verse.' }],
        },
        'UNDERDETERMINED',
      ),
      rounds,
      clForSide,
      kjvMap,
    );
    assert.ok(fc2.length > 0, `Free Case 2 (${targetSide}): UNFOOTED unlaid Revelation 22:21 footing must go back`);

    // Free Case 3: RULED AGAINST with laid row and words not in it -> GOES BACK
    const fc3 = validateWeighFirstCollision(
      makeCollision(
        {
          ...baseRuledAgainst,
          footing: [{ row: 'Matthew 1:20', layer: 'L1', words: 'words never present in this verse', link: 'Bad quote.' }],
        },
        brokenGrade,
      ),
      rounds,
      clForSide,
      kjvMap,
    );
    assert.ok(fc3.length > 0, `Free Case 3 (${targetSide}): RULED AGAINST laid row with wrong words must go back`);

    // Free Case 4: UNFOOTED with laid row and words not in it -> GOES BACK
    const fc4 = validateWeighFirstCollision(
      makeCollision(
        {
          ...baseUnfooted,
          footing: [{ row: 'Matthew 1:20', layer: 'L1', words: 'words never present in this verse', link: 'Bad quote.' }],
        },
        'UNDERDETERMINED',
      ),
      rounds,
      clForSide,
      kjvMap,
    );
    assert.ok(fc4.length > 0, `Free Case 4 (${targetSide}): UNFOOTED laid row with wrong words must go back`);

    // Free Case 5: AGREES, layer L2, row "Matthew 1:20 gyne (G1135)", words = gloss as laid -> PASSES THE FORM
    const fc5 = validateWeighFirstCollision(
      makeCollision(
        {
          side: targetSide,
          meaning: 'Mary is called gyne (wife) at Matthew 1:20.',
          footing: [
            {
              row: 'Matthew 1:20 gyne (G1135)',
              layer: 'L2',
              words: 'a woman; specially, a wife.',
              link: 'The Greek word gyne means a woman or specifically a wife.',
            },
          ],
          ruling: 'AGREES',
        },
        'UNDERDETERMINED',
        `Both ${targetSide} and ${otherSide} stand on the text of Matthew 1:20.`,
      ),
      rounds,
      clForSide,
      kjvMap,
    );
    assert.deepEqual(
      fc5,
      [],
      `Free Case 5 (${targetSide}): AGREES layer L2 row "Matthew 1:20 gyne (G1135)" with laid gloss must pass`,
    );

    // Free Case 6: Same with a gloss that side never laid -> GOES BACK
    const fc6 = validateWeighFirstCollision(
      makeCollision(
        {
          side: targetSide,
          meaning: 'Mary is called gyne (wife) at Matthew 1:20.',
          footing: [
            {
              row: 'Matthew 1:20 gyne (G1135)',
              layer: 'L2',
              words: 'an unmarried maiden never wed',
              link: 'Fabricated gloss not laid by this side.',
            },
          ],
          ruling: 'AGREES',
        },
        'UNDERDETERMINED',
        `Both ${targetSide} and ${otherSide} stand on the text of Matthew 1:20.`,
      ),
      rounds,
      clForSide,
      kjvMap,
    );
    assert.ok(
      fc6.length > 0,
      `Free Case 6 (${targetSide}): AGREES layer L2 row "Matthew 1:20 gyne (G1135)" with unlaid gloss must go back`,
    );
  }
});

test('P135-10: W4 WALL-18185 item 4 a) gloss on the same line as its [L1] is footing for that verse, for BOTH sides', () => {
  // Line forms copied from stored rounds: Run 70 [DR3] and Run 68 [CR2] (plain), Run 74 [CR2] (bulleted, bold).
  const plain =
    '[L1] Matthew 1:16 "of whom was born Jesus". [L2] *gennaō* (G1080) "to procreate (properly, of the father, but by extension of the mother)". [L3] John 3:6; Luke 3:23 "as was supposed". [L4] Inference.';
  const bold =
    '- **[L1]** Matthew 1:16: "of whom was born Jesus". **[L2]** gennaō (G1080, "to procreate (properly, of the father, but by extension of the mother)"). **[L3]** John 3:6: "born of the flesh". **[L4]** Inference.';
  const kjvMap = new Map<string, string>([
    ['Matthew 1:16', 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.'],
    ['John 3:6', 'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.'],
  ]);
  const gloss = 'to procreate (properly, of the father';
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const own = side === 'DEFENDER' ? 'CR2' : 'DR2';
    const other = side === 'DEFENDER' ? 'DR2' : 'CR2';
    const otherText = '[L1] Matthew 1:16 "the husband of Mary".\n[L3] John 3:6\n[L4] Inference.';
    const run = (line: string, row: string, words: string, glossLaidBy: string = own) => {
      const cl: CanonicalChecklist = {
        defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, is_keystone: true, claim: 'x' }],
        challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: true, claim: 'y' }],
        pressed_verses: [],
        collisions: [
          {
            id: 'P1',
            target_side: side,
            def_link: side === 'DEFENDER' ? 'D1' : null,
            chal_link: side === 'CHALLENGER' ? 'C1' : null,
            premise: 1,
            verse: 'Matthew 1:16',
            verses: ['Matthew 1:16'],
            laid_rows_by_verse: { 'Matthew 1:16': { defender: [], challenger: [] } },
          },
        ],
      };
      const meaning = (s: 'DEFENDER' | 'CHALLENGER') => ({
        side: s,
        meaning: 'What the verse states.',
        footing: [
          s === side
            ? { row, layer: 'L2' as const, words, link: 'The word stands in the verse.' }
            : { row: 'Matthew 1:16', layer: 'L1' as const, words: 'the husband of Mary', link: 'Stated there.' },
        ],
        ruling: 'AGREES' as const,
      });
      return validateWeighFirstCollision(
        {
          id: 'P1',
          def_link: side === 'DEFENDER' ? 'D1' : null,
          chal_link: side === 'CHALLENGER' ? 'C1' : null,
          verse: 'Matthew 1:16',
          grade: 'UNDERDETERMINED',
          meanings: [meaning('DEFENDER'), meaning('CHALLENGER')],
          both_agree: 'Both stand on the text of Matthew 1:16.',
        } as any,
        { [glossLaidBy]: line, [glossLaidBy === own ? other : own]: otherText },
        cl,
        kjvMap,
      );
    };
    for (const line of [plain, bold]) {
      assert.deepEqual(run(line, 'Matthew 1:16 gennaō (G1080)', gloss), [], `${side}: gloss laid on the [L1] line passes`);
      assert.ok(run(line, 'John 3:6', gloss).length > 0, `${side}: a verse named only in [L3] does not take the gloss`);
      assert.ok(run(line, 'Matthew 1:16', 'a gloss never laid').length > 0, `${side}: a gloss never laid goes back`);
      assert.ok(run(line, 'Matthew 1:16', gloss, other).length > 0, `${side}: a gloss only the other side laid goes back`);
      assert.ok(run(line, 'Matthew 1:16', 'born of the flesh').length > 0, `${side}: text of a later layer is not a gloss`);
    }
  }
});

/** The faults of a sheet that quotes `words` as [L2] footing for `row`; `line` is that side's own text. */
function glossFootingFaults(side: 'DEFENDER' | 'CHALLENGER', line: string, row: string, words: string): string[] {
  const isDef = side === 'DEFENDER';
  const otherText = '[L1] Matthew 1:16 "the husband of Mary".\n[L3] John 3:6\n[L4] Inference.';
  const own = `[L1] Matthew 1:16 "of whom was born Jesus".\n[L4] Inference.\n\n${line}`;
  const cl: CanonicalChecklist = {
    defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, is_keystone: true, claim: 'x' }],
    challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: true, claim: 'y' }],
    pressed_verses: [],
    collisions: [
      {
        id: 'P1',
        target_side: side,
        def_link: isDef ? 'D1' : null,
        chal_link: isDef ? null : 'C1',
        premise: 1,
        verse: 'Matthew 1:16',
        verses: ['Matthew 1:16'],
        laid_rows_by_verse: { 'Matthew 1:16': { defender: [], challenger: [] } },
      },
    ],
  };
  const kjv = new Map<string, string>([
    ['Matthew 1:16', 'And Jacob begat Joseph the husband of Mary, of whom was born Jesus, who is called Christ.'],
    ['Acts 1:8', 'But ye shall receive power, after that the Holy Ghost is come upon you.'],
    ['John 3:6', 'That which is born of the flesh is flesh; and that which is born of the Spirit is spirit.'],
    ['Luke 1:35', 'And the angel answered and said unto her, The Holy Ghost shall come upon thee.'],
  ]);
  const meaning = (s: 'DEFENDER' | 'CHALLENGER') => ({
    side: s,
    meaning: 'What the verse states.',
    footing: [
      s === side
        ? { row, layer: 'L2' as const, words, link: 'The word stands in the verse.' }
        : { row: 'Matthew 1:16', layer: 'L1' as const, words: 'the husband of Mary', link: 'Stated there.' },
    ],
    ruling: 'AGREES' as const,
  });
  return validateWeighFirstCollision(
    {
      id: 'P1',
      target_side: side,
      def_link: isDef ? 'D1' : null,
      chal_link: isDef ? null : 'C1',
      verse: 'Matthew 1:16',
      grade: 'STANDS',
      meanings: [meaning('DEFENDER'), meaning('CHALLENGER')],
      both_agree: 'Both state the birth.',
      reason: 'x',
      layers: { l1: 'Matthew 1:16', l2: 'NOT LAID', l3: 'John 3:6', l4: 'x' },
    } as any,
    isDef ? { CR2: own, DR2: otherText } : { DR2: own, CR2: otherText },
    cl,
    kjv,
  )
    .map(d => d.reason)
    .filter(r => /footing/.test(r) && r.includes(side));
}

test('P135-11: W4 WALL-18319 E: a gloss under a verse named only in the heading is footing for that verse alone, for BOTH sides', () => {
  const quote = '[L1] "But ye shall receive power, after that the Holy Ghost is come upon you"';
  const gloss = '*eperchomai* (to supervene, arrive, G1904).';
  const words = 'to supervene, arrive';
  // Heading forms copied from stored rounds: Runs 66 and 75, Run 70 [CR4], Run 78 [CR3].
  const good = [
    `### ANSWER: Acts 1:8 -- D1 --\n${quote}\n[L2] ${gloss}`,
    `**ANSWER: Acts 1:8 -- D1 --**\n\n**${quote.slice(0, 4)}**${quote.slice(4)}\n**[L2]** ${gloss}`,
    `ANSWER: Acts 1:8 -- D1 --\n${quote} | [L2] ${gloss} | [L4] Inference.`,
    `**Press, Acts 1:8** ("is come upon you")\n- **[L2]** ${gloss}`,
    `ANSWER: Acts 1:8 -- D1 -- (with Luke 1:35)\n${quote}\n[L2] ${gloss}`,
  ];
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    for (const g of good) {
      assert.deepEqual(glossFootingFaults(side, g, 'Acts 1:8', words), [], `${side}: ${g}`);
      assert.equal(glossFootingFaults(side, g, 'Luke 1:35', words).length > 0, true, `${side}, wrong verse: ${g}`);
      assert.equal(glossFootingFaults(side, g, 'Acts 1:8', 'to beget a son').length > 0, true, `${side}, words not there`);
    }
    const bad = [
      // The [L1] line names its own verse: the heading does not give the gloss away.
      `ANSWER: Acts 1:8 -- D1 --\n[L1] Luke 1:35 "shall come upon thee"\n[L2] ${gloss}`,
      // The heading is over once a link or another heading begins.
      `ANSWER: Acts 1:8 -- D1 --\n${quote}\nLINK 2: the source.\n[L1] "shall come upon thee"\n[L2] ${gloss}`,
      `ANSWER: Acts 1:8 -- D1 --\n${quote}\nANSWER: Luke 1:35 -- D2 --\n[L1] "shall come upon thee"\n[L2] ${gloss}`,
      `ANSWER: Acts 1:8 -- D1 --\n${quote}\nANSWER: the last press\n[L1] "shall come upon thee"\n[L2] ${gloss}`,
      // A verse in a quotation, a bracket or a list of presses is no heading.
      `**Press 4. "Of the Holy Ghost" is a begetting (Acts 1:8).**\n[L1] "shall come upon thee"\n[L2] ${gloss}`,
      `PRESSED WITH: Acts 1:8\n[L1] "shall come upon thee"\n[L2] ${gloss}`,
    ];
    for (const b of bad) assert.equal(glossFootingFaults(side, b, 'Acts 1:8', words).length > 0, true, `${side}: ${b}`);
  }
});

test('P135-12: a gloss that names another verse in passing stays the gloss of its own verse, for BOTH sides', () => {
  // Line forms copied from stored rounds: Run 69 [DR1] and [CR3], Run 67 [CR2] (opens with another verse).
  const words = 'to supervene, arrive';
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    for (const head of ['[L1] Acts 1:8 "is come upon you"', 'ANSWER: Acts 1:8 -- D1 --\n[L1] "is come upon you"']) {
      const passing = `${head}\n[L2] "is come upon" is *eperchomai* (to supervene, arrive, G1904), the same verb as Luke 1:35.`;
      assert.deepEqual(glossFootingFaults(side, passing, 'Acts 1:8', words), [], side);
      for (const open of ['(Luke 1:35) ', 'Luke 1:35 ', '**Luke 1:35**: ']) {
        const other = `${head}\n[L2] ${open}*eperchomai* (to supervene, arrive, G1904).`;
        assert.equal(glossFootingFaults(side, other, 'Acts 1:8', words).length > 0, true, `${side}: ${open}`);
        assert.deepEqual(glossFootingFaults(side, other, 'Luke 1:35', words), [], `${side}: ${open}`);
      }
      assert.equal(glossFootingFaults(side, passing, 'John 3:6', words).length > 0, true, side);
    }
  }
});
