// Phase 261 -- Repair 2 of 4 (Piece 3, WALL-20314 / WALL-20317 #6):
// Quoted-line inner round tags in validateJudgeAcknowledgment.
//
// Strips ONLY ONE outer round tag in strict priority order:
//   1. leadUnq:  /^\s*\[(CR[1-4]|DR[1-4])\](?:\s*[:\-])?\s*/i
//   2. trailUnq: /\s*\[(CR[1-4]|DR[1-4])\][\s.,;:]*$/i
//   3. leadQ:    /^["'\u201C\s]+\[(CR[1-4]|DR[1-4])\](?:\s*[:\-])?\s*/i
// Never strips inner round tags from either the judge's quoted line or rText.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  validateJudgeAcknowledgment,
  type BadTestimonyDashboardState,
  type JudgeAcknowledgmentItem,
} from '../core/bad_testimony_dashboard.ts';

const ROUNDS: Record<string, string> = {
  CR1: [
    'His flesh came through David by Joseph, who is of the house and lineage of David.',
    'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
  ].join('\n'),
  DR1: [
    'No, Christ had no biological father among men.',
    'It was evident to men through the house he was reckoned in, Joseph\'s, which was David\'s.',
    'His flesh came through Mary, and no man begot him.',
  ].join('\n'),
  CR2: [
    '[DR1] "No, Christ had no biological father among men."',
    'Acts 2:30 confirms fruit of his loins according to the flesh.',
  ].join('\n'),
  DR2: [
    'David is the child\'s father across generations, as Levi was in Abraham\'s loins.',
    'I infer that David\'s seed reaches him through her.',
  ].join('\n'),
  CR3: [
    'P1: The seed set up after David proceeds out of his own body.',
    'Joseph knew Mary his wife within the espousal before they came together.',
  ].join('\n'),
  DR3: [
    '[DR1] "I infer that his descent from Juda in the flesh is through her."',
    '**I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."',
    'I stand by what I already wrote in [DR3]: the child is called son of David.',
    'MEANS [CR3] P1: "The seed set up after David proceeds out of his own body."',
    'His flesh came through Mary and the covenant title is carried by Joseph.',
  ].join('\n'),
  CR4: [
    '1. [DR1] "No, Christ had no biological father among men." vs [DR3] "I hold that meaning: the body is David\'s." Affected: C5 of [DR1], C1 of [DR3]',
    '1. [DR1] "His flesh came through Mary, and no man begot him" vs [DR3] "His flesh is David\'s seed, and I hold it." with [DR3] "I withdraw it."',
    '[L4] [DR3] "The taking may well be in view as part of the word\'s range."',
    '2. [DR3] "I also withdraw the same step" (David\'s seed through her) vs [DR3] "So his flesh came through Mary, and the begetting is of the Holy Ghost."',
  ].join('\n'),
  DR4: [
    '1. [CR1] "His flesh came through David by Joseph" vs [CR3] "Joseph knew Mary his wife within the espousal" Affected: D2 of [CR1], D4 of [CR3]',
    '[CR2] "Acts 2:30 confirms fruit of his loins according to the flesh."',
  ].join('\n'),
};

function makeDash(): BadTestimonyDashboardState {
  return {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'READY' as unknown as BadTestimonyDashboardState['prompts_status'],
    status: 'COMPLETE',
    config: {
      ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
      enabled: true,
      partAEnabled: true,
      acknowledgmentEnabled: true,
    },
    keystone_grants_entries: [
      {
        side: 'DEFENDER',
        keystone_id: 'D1',
        keystone_num: 1,
        keystone_round: 'DR1',
        keystone_line: 'No, Christ had no biological father among men.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [
          {
            num: 10,
            side: 'CHALLENGER',
            quote: '1. [DR1] "His flesh came through Mary" vs [DR3] "I withdraw it."',
            round: 'CR4',
            source_lines: [
              '[DR3] **I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."',
            ],
          },
        ],
        other_link_charges: [],
      },
      {
        side: 'CHALLENGER',
        keystone_id: 'C1',
        keystone_num: 2,
        keystone_round: 'CR1',
        keystone_line: 'His flesh came through David by Joseph.',
        grants: [],
        other_side_called_grants: [],
        later_restated_keystone_lines: [],
        opponent_contradiction_charges: [
          {
            num: 20,
            side: 'DEFENDER',
            quote: '1. [CR1] "His flesh came through David by Joseph" vs [CR3] "Joseph knew Mary his wife"',
            round: 'DR4',
            source_lines: [
              '[DR4] 1. [CR1] "His flesh came through David by Joseph" vs [CR3] "Joseph knew Mary his wife within the espousal" Affected: D2 of [CR1], D4 of [CR3]',
            ],
          },
        ],
        other_link_charges: [],
      },
    ],
    final_entries: [],
    sign_offs: [],
    missed_class1_candidates: [],
    backup_audit_flags: [],
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    warnings: [],
    phase2_ledger: [],
  } as unknown as BadTestimonyDashboardState;
}

function makeAck(num: number, line: string): JudgeAcknowledgmentItem[] {
  return [
    {
      num,
      against: 'NO',
      line,
      ground: 'Does not undercut the link.',
      layers: {
        l1: 'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
        l2: 'NOT LAID',
        l3: 'Acts 2:30 "of the fruit of his loins, according to the flesh"',
        l4: `Entry ${num} holds on Romans 1:3 and Acts 2:30.`,
      },
    },
  ];
}

function runCheck(num: number, line: string, role: 'judge' | 'final_oversight' = 'judge') {
  const dash = makeDash();
  const prev = process.env.JUDGES_REPORT_ANSWER_LAYERS_ENABLED;
  process.env.JUDGES_REPORT_ANSWER_LAYERS_ENABLED = 'false';
  try {
    return validateJudgeAcknowledgment(makeAck(num, line), dash, undefined, [num], ROUNDS, role);
  } finally {
    if (prev === undefined) delete process.env.JUDGES_REPORT_ANSWER_LAYERS_ENABLED;
    else process.env.JUDGES_REPORT_ANSWER_LAYERS_ENABLED = prev;
  }
}

test('Piece 3 Positive P1..P8: single outer round tag stripped, inner round tags preserved across both sides and roles', () => {
  const positives: Array<[string, number, string]> = [
    // P1: leading unquoted outer tag + inner tag (exact fault_inner_round_tag shape)
    ['P1 leading unquoted + inner', 10, '[DR3] **I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."'],
    // P2: leading unquoted outer tag + multiple inner tags
    ['P2 leading unquoted + multiple inner', 10, '[CR4] 1. [DR1] "His flesh came through Mary, and no man begot him" vs [DR3] "His flesh is David\'s seed, and I hold it." with [DR3] "I withdraw it."'],
    // P3: consecutive opening tags (outer [CR2] followed immediately by inner [DR1])
    ['P3 consecutive tags CR2 + DR1', 10, '[CR2] [DR1] "No, Christ had no biological father among men."'],
    // P3b: symmetric Defender consecutive tags (outer [DR4] followed immediately by inner [CR2])
    ['P3b consecutive tags DR4 + CR2', 20, '[DR4] [CR2] "Acts 2:30 confirms fruit of his loins according to the flesh."'],
    // P4: trailing unquoted outer tag + inner tag (including trailing punctuation & curly quotes)
    ['P4 trailing unquoted + inner', 10, '"**I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."" [DR3]'],
    ['P4b trailing unquoted + period + curly quotes', 10, '\u201C**I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."\u201D [DR3].'],
    // P5: quoted leading outer tag + inner tag (ASCII and curly opening quote)
    ['P5 quoted leading + inner', 10, '"[DR3] **I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her.""'],
    ['P5b curly quoted leading + inner', 10, '\u201C[DR3] **I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."\u201D'],
    // P6: leading outer tag + trailing inner tag (leadUnq takes priority over trailUnq)
    ['P6 leading outer + trailing inner (CR4)', 10, '[CR4] 1. [DR1] "No, Christ had no biological father among men." vs [DR3] "I hold that meaning: the body is David\'s." Affected: C5 of [DR1], C1 of [DR3]'],
    ['P6b symmetric Defender leading outer + trailing inner (DR4)', 20, '[DR4] 1. [CR1] "His flesh came through David by Joseph" vs [CR3] "Joseph knew Mary his wife within the espousal" Affected: D2 of [CR1], D4 of [CR3]'],
    // P7: plain no-inner + colon/dash after outer tag
    ['P7 plain no-inner', 10, '[DR1] No, Christ had no biological father among men.'],
    ['P7b colon after outer tag + inner', 10, '[DR3]: **I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."'],
    ['P7c dash after outer tag + inner', 20, '[DR4] - [CR2] "Acts 2:30 confirms fruit of his loins according to the flesh."'],
    // P8: trailing outer tag + leading inner tag (trailUnq takes priority over leadQ)
    ['P8 trailing outer + leading inner (CR2)', 10, '"[DR1] "No, Christ had no biological father among men."" [CR2]'],
    ['P8b symmetric Defender trailing outer + leading inner (DR4)', 20, '"[CR2] "Acts 2:30 confirms fruit of his loins according to the flesh."" [DR4]'],
    // Real stored 12-26 CR4 [L4] [DR3] line and 12-26 CR4 2. [DR3] vs [DR3] line
    ['P9 stored CR4 [L4] [DR3] line', 10, '[CR4] [L4] [DR3] "The taking may well be in view as part of the word\'s range."'],
    ['P10 stored CR4 2. [DR3] vs [DR3] line', 10, '[CR4] 2. [DR3] "I also withdraw the same step" (David\'s seed through her) vs [DR3] "So his flesh came through Mary, and the begetting is of the Holy Ghost."'],
  ];

  for (const [label, num, line] of positives) {
    const resJudge = runCheck(num, line, 'judge');
    assert.equal(
      resJudge.defects.some(d => d.code === 'MISSING_LINE_OR_GROUND'),
      false,
      `${label} (judge) must PASS without MISSING_LINE_OR_GROUND, got: ${JSON.stringify(resJudge.defects)}`,
    );
    const resFo = runCheck(num, line, 'final_oversight');
    assert.equal(
      resFo.defects.some(d => d.code === 'MISSING_LINE_OR_GROUND'),
      false,
      `${label} (final_oversight) must PASS without MISSING_LINE_OR_GROUND, got: ${JSON.stringify(resFo.defects)}`,
    );
  }
});

test('Piece 3 Negative N1..N11: all 8 must-stay-refused cases plus deleted/moved/empty-quote cases are rejected', () => {
  const negatives: Array<[string, number, string]> = [
    // N1: fabricated quote carrying a real inner tag
    ['N1 fabricated quote with real inner tag', 10, '[DR3] Completely fabricated words referencing [DR2] that never appeared in round three.'],
    // N2: wrong outer round attribution
    ['N2 wrong outer round DR2 on DR3 line', 10, '[DR2] **I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."'],
    ['N2b wrong outer round CR3 on CR4 line', 10, '[CR3] [L4] [DR3] "The taking may well be in view as part of the word\'s range."'],
    // N3: corrupted/altered inner tag ([DR2] -> [CR2] or [DR3])
    ['N3 altered inner tag DR2->CR2', 10, '[DR3] **I withdraw it.** I also withdraw the same step as I laid it in [CR2]: "I infer that David\'s seed reaches him through her."'],
    ['N3b altered inner tag DR2->DR3', 10, '[DR3] **I withdraw it.** I also withdraw the same step as I laid it in [DR3]: "I infer that David\'s seed reaches him through her."'],
    // N5: missing outer tag on line carrying an inner tag (both cross-round and same-round inner tag)
    ['N5 missing outer tag on line with cross-round inner tag', 10, '**I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."'],
    ['N5b missing outer tag on line with same-round inner tag', 10, 'I stand by what I already wrote in [DR3]: the child is called son of David.'],
    // N6: two outer tags stacked on a line WITH an inner tag (live fallback still fails because rText keeps [DR2])
    ['N6 duplicate outer tag [DR3] [DR3] with inner tag', 10, '[DR3] [DR3] **I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."'],
    ['N6b stacked outer tags [DR3] [CR2] with inner tag', 10, '[DR3] [CR2] **I withdraw it.** I also withdraw the same step as I laid it in [DR2]: "I infer that David\'s seed reaches him through her."'],
    // N7: missing outer tag on line ending in inner tag
    ['N7 missing outer tag on line ending in inner tag (CR4)', 10, '1. [DR1] "No, Christ had no biological father among men." vs [DR3] "I hold that meaning: the body is David\'s." Affected: C5 of [DR1], C1 of [DR3]'],
    ['N7b missing outer tag on Defender line ending in inner tag (DR4)', 20, '1. [CR1] "His flesh came through David by Joseph" vs [CR3] "Joseph knew Mary his wife within the espousal" Affected: D2 of [CR1], D4 of [CR3]'],
    // N8: no round tag at all
    ['N8 no round tag at all', 10, 'No, Christ had no biological father among men.'],
    // N9: deleted inner tag that was present in round text
    ['N9 deleted inner tag [DR2]', 10, '[DR3] **I withdraw it.** I also withdraw the same step as I laid it in : "I infer that David\'s seed reaches him through her."'],
    // N10: inner tag moved to wrong position
    ['N10 inner tag moved to wrong position', 10, '[DR3] [DR2] **I withdraw it.** I also withdraw the same step as I laid it in : "I infer that David\'s seed reaches him through her."'],
    // N11: empty quote after stripping outer/all tags (refused by BOTH readings)
    ['N11 empty quote [DR3]', 10, '[DR3]'],
    ['N11b empty quote [DR3]: ""', 10, '[DR3]: ""'],
    ['N11c empty quoted outer tag "[DR3]"', 10, '"[DR3]"'],
    ['N11d empty double tag [DR3] [DR3]', 10, '[DR3] [DR3]'],
    ['N11e empty bold tag **[DR3]**', 10, '**[DR3]**'],
    ['N11f empty parens tag ([DR3])', 10, '([DR3])'],
    ['N11g empty two tags [CR3] [DR3] ""', 20, '[CR3] [DR3] ""'],
    // DEFECT-P3-1 regression: zero-word dash/punctuation lines refused on BOTH sides
    ['N11h dash-only [DR3] -', 10, '[DR3] -'],
    ['N11i double-dash [DR3] --', 10, '[DR3] --'],
    ['N11j quoted dashes [DR3]: "---"', 10, '[DR3]: "---"'],
    ['N11k slash-only [DR3] /', 10, '[DR3] /'],
    ['N11l pipe-only [DR3] |', 10, '[DR3] |'],
    ['N11m dash-only [CR3] -', 20, '[CR3] -'],
    ['N11n double-dash [CR3] --', 20, '[CR3] --'],
    ['N11o quoted dashes [CR3]: "---"', 20, '[CR3]: "---"'],
    ['N11p slash-only [CR3] /', 20, '[CR3] /'],
    ['N11q pipe-only [CR3] |', 20, '[CR3] |'],
  ];

  for (const [label, num, line] of negatives) {
    const res = runCheck(num, line, 'judge');
    assert.equal(
      res.valid,
      false,
      `${label} must be INVALID`,
    );
    assert.ok(
      res.defects.some(d => d.code === 'MISSING_LINE_OR_GROUND'),
      `${label} must fail with MISSING_LINE_OR_GROUND, got: ${JSON.stringify(res.defects)}`,
    );
  }
});

test('Piece 3 WALL-20339 Addition: all 7 live-accepted right forms pass on BOTH Defender (DR3) and Challenger (CR3) sides', () => {
  const defQuote = 'His flesh came through Mary and the covenant title is carried by Joseph.';
  const chalQuote = 'Joseph knew Mary his wife within the espousal before they came together.';

  const sevenFormsBothSides: Array<[string, number, string]> = [
    // 1. bold before
    ['F1-DEF bold before **[DR3]** "..."', 10, `**[DR3]** "${defQuote}"`],
    ['F1-CHAL bold before **[CR3]** "..."', 20, `**[CR3]** "${chalQuote}"`],
    // 2. bold after
    ['F2-DEF bold after "..." **[DR3]**', 10, `"${defQuote}" **[DR3]**`],
    ['F2-CHAL bold after "..." **[CR3]**', 20, `"${chalQuote}" **[CR3]**`],
    // 3. round brackets before
    ['F3-DEF parens before ([DR3]) "..."', 10, `([DR3]) "${defQuote}"`],
    ['F3-CHAL parens before ([CR3]) "..."', 20, `([CR3]) "${chalQuote}"`],
    // 4. round brackets after
    ['F4-DEF parens after "..." ([DR3])', 10, `"${defQuote}" ([DR3])`],
    ['F4-CHAL parens after "..." ([CR3])', 20, `"${chalQuote}" ([CR3])`],
    // 5. label at the end, before the closing quotation mark
    ['F5-DEF inside closing quote "... [DR3]"', 10, `"${defQuote} [DR3]"`],
    ['F5-CHAL inside closing quote "... [CR3]"', 20, `"${chalQuote} [CR3]"`],
    // 6. label twice
    ['F6-DEF label twice [DR3] [DR3] "..."', 10, `[DR3] [DR3] "${defQuote}"`],
    ['F6-CHAL label twice [CR3] [CR3] "..."', 20, `[CR3] [CR3] "${chalQuote}"`],
    // 7. two labels (first names the quoted line's round)
    ['F7-DEF two labels [DR3] [CR3] "..."', 10, `[DR3] [CR3] "${defQuote}"`],
    ['F7-CHAL two labels [CR3] [DR3] "..."', 20, `[CR3] [DR3] "${chalQuote}"`],
  ];

  for (const [label, num, line] of sevenFormsBothSides) {
    const resJudge = runCheck(num, line, 'judge');
    assert.equal(
      resJudge.defects.some(d => d.code === 'MISSING_LINE_OR_GROUND'),
      false,
      `${label} (judge) must PASS without MISSING_LINE_OR_GROUND, got: ${JSON.stringify(resJudge.defects)}`,
    );
    const resFo = runCheck(num, line, 'final_oversight');
    assert.equal(
      resFo.defects.some(d => d.code === 'MISSING_LINE_OR_GROUND'),
      false,
      `${label} (final_oversight) must PASS without MISSING_LINE_OR_GROUND, got: ${JSON.stringify(resFo.defects)}`,
    );
  }
});
