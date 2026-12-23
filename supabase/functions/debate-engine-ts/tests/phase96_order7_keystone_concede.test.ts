import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import {
  buildKeystoneVsGrantsEntries,
  buildOrder7L1WholeVerseLines,
  buildUserPromptOrder7Keystone,
  buildUserPromptOrder7Sort,
  computePhase2ConcedeCounts,
  evaluateOrder7KeystoneJoin,
  evaluateOrder7SortAgreement,
  extractOrder7KeystoneRefs,
  formatDashboardPartABlock,
  formatOrder7ReaderLayersLine,
  ORDER7_KEYSTONE_ROW_NOT_FOUND,
  ORDER7_KEYSTONE_ROWS_HEADING,
  ORDER7_L1_VERSE_CODE_PREFIX,
  ORDER7_V2_KEYSTONE_SYSTEM_PROMPT,
  ORDER7_V2_SORT_SYSTEM_PROMPT,
  parseOrder7KeystoneReply,
  parseOrder7SortReply,
  PHASE2_D5_READER_FAIL_TEMPLATE,
  READER_POSTURE_ACCEPT_LINE,
  READER_POSTURE_D6_PROMPT,
  resolveBadTestimonyDashboardConfig,
  validateConcedeAnswersVsAcknowledgment,
  type BadTestimonyDashboardState,
} from '../core/bad_testimony_dashboard.ts';
import {
  stageBadTestimonyDashboard,
  stageBadTestimonyDashboardStep2,
  stagePhase2ReadingsStep1,
  stagePhase2ReadingsStep2,
} from '../orchestrator/stages_dashboard.ts';
import type { CanonicalChecklist, JudgeConcedeAnswer } from '../core/verdict_ledger.ts';
import type {
  DebateCheckpoint,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

function md5Utf8(s: string): string {
  return crypto.createHash('md5').update(s, 'utf8').digest('hex');
}

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: [
    '## DECLARED CHAIN',
    '1. D1: Jesus was conceived without a biological human father.',
    '## LINK D1',
    '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost."',
    '[L4] Therefore Jesus had no human biological father.',
  ].join('\n'),
  CR2: [
    '## ANSWER: Romans 1:3',
    'I grant that Romans 1:3 requires Christ to be of the seed of David according to the flesh.',
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L4] Mary carries Davidic descent.',
    '## ANSWER: Hebrews 7:14',
    'I grant that Hebrews 7:14 states it is evident our Lord sprang out of Juda.',
    '[L1] Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
    '[L4] Mary belonged to Judah.',
  ].join('\n'),
  CR3: 'Defender link round.',
  CR4: 'Defender closing statement.',
  DR1: [
    '## DECLARED CHAIN',
    '1. C1: Christ was of the seed of David according to the flesh through Joseph.',
    '## LINK C1',
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L3] Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
    '[L4] Seed according to the flesh runs through Joseph.',
  ].join('\n'),
  DR2: [
    '## ANSWER: Matthew 1:20',
    'I grant that Matthew 1:20 states that which is conceived in her is of the Holy Ghost.',
    '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost."',
    '[L4] Of the Holy Ghost marks covenant anointing, not flesh paternity.',
  ].join('\n'),
  DR3: 'Challenger link round.',
  DR4: 'Challenger closing statement.',
};

const SAMPLE_CHECKLIST: CanonicalChecklist = {
  defender_links: [
    { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Jesus was conceived without a biological human father.', is_keystone: true },
  ],
  challenger_links: [
    { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Christ was of the seed of David according to the flesh through Joseph.', is_keystone: true },
  ],
  pressed_verses: [],
  collisions: [],
};

const SAMPLE_ASSUME_FACTS = [
  {
    side: 'DEFENDER',
    fact: 'Mary is of Judah',
    reason: '[L1] Hebrews 7:14 "For it is evident that our Lord sprang out of Juda" | [L4] unstated',
  },
  {
    side: 'DEFENDER',
    fact: "Mary is of David's seed",
    reason: '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L4] unstated',
  },
  {
    side: 'CHALLENGER',
    fact: "Joseph's body as the source of the child's flesh",
    reason: '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L4] unstated',
  },
];

function makeOrder7Cp(opts?: {
  enabled?: boolean;
  readingsEnabled?: boolean;
  order7Enabled?: boolean;
  concedeByCountEnabled?: boolean;
  assumeFacts?: Array<{ side: string; fact: string; reason?: string }>;
  prevDash?: BadTestimonyDashboardState;
}): DebateCheckpoint {
  return {
    schema_version: '2026-12-06.phase6.v1',
    run_token: 'ODV1-p96-order7',
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD',
    completed_stages: [],
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'sol', profile: 'plain' },
      challenger: { engine: 'oracle', profile: 'oracle' },
      bad_testimony_dashboard: {
        enabled: opts?.enabled ?? true,
        partAEnabled: true,
        partBEnabled: false,
        readingsEnabled: opts?.readingsEnabled ?? false,
        acknowledgmentEnabled: true,
        concedeByCountEnabled: opts?.concedeByCountEnabled ?? true,
        order7KeystoneConcedeEnabled: opts?.order7Enabled ?? true,
      },
    },
    flags: {
      cure_trial_resend: false,
      layb_resend: false,
      assume_enforce: false,
      ply_resend: false,
      close_enforcer_llm: false,
      lazy_accept: false,
      enable_qr: false,
      enableFactualAppeal: false,
      regrade: false,
      regrade_dry: false,
    },
    topic_gate_ok: true,
    model_catalog: [],
    judge_order: ['sol', 'spark', 'chatgpt'],
    posture_accepted: {},
    seats: {
      defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol', active: true },
      challenger: { seat: 'chal', fam: 'minimax', api_model: 'minimax-m4', active: true },
      judges: [],
      reserve: null,
      alternates: [],
      enforcer: null,
      enforcer2: null,
      single_judge: null,
    },
    arsenal: null,
    rounds: SAMPLE_ROUNDS,
    round_records: [],
    verse_sheets: { all: [] },
    synthesis: null,
    grounding_summary: null,
    close_enforcer: null,
    assume_check: {
      skipped: false,
      advisory_only: true,
      both_not_stated: opts?.assumeFacts ?? SAMPLE_ASSUME_FACTS,
      press_checks: [],
    },
    canonical_checklist: SAMPLE_CHECKLIST,
    panel_judgments: [],
    bad_testimony_dashboard: opts?.prevDash,
    call_costs: [],
    enforcer_log: [],
    done: false,
  } as unknown as DebateCheckpoint;
}

function makeMockTransports(
  handler: (req: LlmCallRequest) => Promise<Partial<LlmCallResponse>>,
): OrchestratorTransports {
  return {
    llm: {
      call: async (req: LlmCallRequest): Promise<LlmCallResponse> => {
        const r = await handler(req);
        return {
          text: r.text ?? '',
          finish_reason: r.finish_reason ?? 'stop',
          prompt_tokens: r.prompt_tokens ?? 1000,
          completion_tokens: r.completion_tokens ?? 200,
          cached_tokens: r.cached_tokens ?? 0,
          cache_write_tokens: r.cache_write_tokens ?? 0,
          call_cost: r.call_cost ?? 0.002,
          latency_ms: r.latency_ms ?? 5,
        };
      },
    },
  } as unknown as OrchestratorTransports;
}

function getDefenderCandidateLines() {
  const entries = buildKeystoneVsGrantsEntries(SAMPLE_ROUNDS, SAMPLE_CHECKLIST);
  const defEntry = entries.find(e => e.side === 'DEFENDER')!;
  const lines = [
    ...defEntry.grants,
    ...defEntry.other_side_called_grants,
    ...defEntry.later_restated_keystone_lines.map(r => ({ num: r.num, round: r.round, quote: r.line })),
  ].sort((a, b) => a.num - b.num);
  return { entries, defEntry, lines };
}

test('O7-1: exact prompt MD5s (a1d0dcdf7 posture 59 NL + 5e50e2664 sort & keystone) and default-OFF switch fires 0 calls with 0-byte diff', async () => {
  // Exact MD5 verification against tested git commits a1d0dcdf7 & 5e50e2664
  assert.equal(md5Utf8(READER_POSTURE_D6_PROMPT), '2015730a0f9d452e448b4f4780f0e7e1');
  assert.equal((READER_POSTURE_D6_PROMPT.match(/\n/g) || []).length, 59);
  assert.equal(md5Utf8(ORDER7_V2_SORT_SYSTEM_PROMPT), 'ee4970c6422d1dc5843fcf88dd873b1d');
  assert.equal(md5Utf8(ORDER7_V2_KEYSTONE_SYSTEM_PROMPT), 'e55c3930fe87f05d55d14173799cc19b');

  // Switch defaults false and respects env + override
  const defCfg = resolveBadTestimonyDashboardConfig(undefined, {});
  assert.equal(defCfg.order7KeystoneConcedeEnabled, false);
  assert.equal(defCfg.order7Model, 'gpt-6.1-terra');
  assert.equal(defCfg.order7Fam, 'openai');

  const envOn = resolveBadTestimonyDashboardConfig(undefined, { ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true' });
  assert.equal(envOn.order7KeystoneConcedeEnabled, true);
  const ovOff = resolveBadTestimonyDashboardConfig(
    { order7KeystoneConcedeEnabled: false },
    { ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true' },
  );
  assert.equal(ovOff.order7KeystoneConcedeEnabled, false);

  // Switch OFF -> 0 LLM calls and 0-byte diff in Part A output
  let calls = 0;
  const cpOff = makeOrder7Cp({ order7Enabled: false });
  const outOff = await stageBadTestimonyDashboard(
    cpOff,
    makeMockTransports(async () => {
      calls++;
      return { text: '{}' };
    }),
  );
  assert.equal(calls, 0);
  assert.equal(outOff.stage_cursor, 'PANEL_BUILD');
  assert.equal(outOff.bad_testimony_dashboard?.order7_sort, undefined);
  assert.equal(outOff.bad_testimony_dashboard?.order7_keystone, undefined);
  const pageOff = formatDashboardPartABlock(outOff.bad_testimony_dashboard, 'judge');
  assert.equal(pageOff.includes('KEYSTONE ENTERED CONCEDED ON ITS OWN SIDE\'S WORDS'), false);
  assert.equal(pageOff.includes('KEYSTONE LINE DISPUTED'), false);
});

test('O7-2 (W4 #2a + 4a/4b/4f): dual terra-C/terra-D posture signing (isolated), exact Draft 3 CONCEDED block with ENTERED CONCEDED: LINK <id>, and judge AGREE/OVERRIDE recognition', async () => {
  const { lines: defLines } = getDefenderCandidateLines();
  assert.ok(defLines.length >= 2, 'Expected >=2 defender grant lines in fixture');
  const lineRom = defLines.find(l => l.quote.includes('Romans 1:3'))!;

  const { orderedFacts } = buildUserPromptOrder7Sort('Did Christ have a biological father?', [
    { side: 'DEFENDER', fact: 'Mary is of Judah', reason: SAMPLE_ASSUME_FACTS[0].reason },
    { side: 'DEFENDER', fact: "Mary is of David's seed", reason: SAMPLE_ASSUME_FACTS[1].reason },
    { side: 'CHALLENGER', fact: "Joseph's body as the source of the child's flesh", reason: SAMPLE_ASSUME_FACTS[2].reason },
  ]);

  const seenCalls: Array<{ stage: string; seat: string; model: string; msgCount: number; postureMd5: string | null }> = [];
  const signReplyBySeat: Record<string, string> = {};

  const transports = makeMockTransports(async req => {
    const isSign = req.stage.startsWith('ACCEPT_READER_POSTURE_ORDER7_');
    const postureMd5 = !isSign && req.messages.length >= 4 ? md5Utf8(req.messages[1].content) : null;
    seenCalls.push({
      stage: req.stage,
      seat: req.seat,
      model: req.model,
      msgCount: req.messages.length,
      postureMd5,
    });
    if (isSign) {
      const reply = `SIGNED_MARKER_${req.seat}\n${READER_POSTURE_ACCEPT_LINE}`;
      signReplyBySeat[req.seat] = reply;
      return { text: reply };
    }
    // Verify strict isolation: terra-C never sees terra-D's signing reply and vice versa
    const otherSeat = req.seat === 'terra-C' ? 'terra-D' : 'terra-C';
    assert.equal(
      JSON.stringify(req.messages).includes(`SIGNED_MARKER_${otherSeat}`),
      false,
      `${req.seat} must NEVER see ${otherSeat} reply`,
    );
    if (req.stage.startsWith('ORDER7_SORT_')) {
      assert.equal(req.messages[0].content, ORDER7_V2_SORT_SYSTEM_PROMPT);
      return {
        text: JSON.stringify({
          items: orderedFacts.map(f => ({
            num: f.num,
            sort: f.side === 'DEFENDER' ? 'LINE' : 'OTHER',
            person: f.side === 'DEFENDER' ? 'Mary' : 'NONE',
            layers: {
              l1: f.rows_laid || 'NOT LAID',
              l2: 'NOT LAID',
              l3: 'NOT LAID',
              l4: `${req.seat} sorted ${f.side === 'DEFENDER' ? 'LINE' : 'OTHER'}.`,
            },
          })),
        }),
      };
    }
    if (req.stage.startsWith('ORDER7_KEYSTONE_DEFENDER_')) {
      assert.equal(req.messages[0].content, ORDER7_V2_KEYSTONE_SYSTEM_PROMPT);
      return {
        text: JSON.stringify({
          items: [
            {
              num: lineRom.num,
              answer: 'NO',
              grants: 'YES',
              fact: 2,
              line: `[${lineRom.round}] "${lineRom.quote}"`,
              layers: {
                l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
                l2: 'sperma (G4690)',
                l3: 'Hebrews 7:14 "evident that our Lord sprang out of Juda"',
                l4: `${req.seat}: Line affirms Romans 1:3 and relies on fact 2.`,
              },
            },
          ],
        }),
      };
    }
    throw new Error(`Unexpected stage called: ${req.stage}`);
  });

  const cp = makeOrder7Cp({ order7Enabled: true });
  const out = await stageBadTestimonyDashboard(cp, transports);
  const dash = out.bad_testimony_dashboard!;

  // Verify dedicated terra-C & terra-D seats used, posture signed independently, and CHALLENGER never asked KEYSTONE!
  assert.equal(seenCalls.some(c => c.stage.includes('CHALLENGER')), false, 'Oracle/CHALLENGER with 0 LINE facts must never run KEYSTONE');
  assert.equal(seenCalls.filter(c => c.seat === 'terra-C').length, 3);
  assert.equal(seenCalls.filter(c => c.seat === 'terra-D').length, 3);
  assert.ok(seenCalls.every(c => c.model === 'gpt-6.1-terra'));
  assert.ok(
    seenCalls.filter(c => !c.stage.startsWith('ACCEPT_')).every(c => c.postureMd5 === '2015730a0f9d452e448b4f4780f0e7e1'),
    'Every SORT/KEYSTONE call must send exact 59-NL posture Draft 6 verbatim',
  );

  // Sort layers persisted in stored record
  assert.equal(dash.order7_sort?.status, 'COMPLETED');
  assert.equal(dash.order7_sort?.facts.every(f => Boolean(f.terra_c?.layers.l4 && f.terra_d?.layers.l4)), true);

  // Keystone conceded on D1 by lineRom.num
  assert.equal(dash.phase2_entered_conceded?.length, 1);
  assert.equal(dash.phase2_entered_conceded![0].id, 'D1');
  assert.equal(dash.phase2_entered_conceded![0].source, 'KEYSTONE_SELF_CONCEDE');
  assert.deepEqual(dash.phase2_entered_conceded![0].page_line_nums, [lineRom.num]);

  // Verify exact Draft 3 CONCEDED printed block
  const page = formatDashboardPartABlock(dash, 'judge');
  assert.ok(page.includes("KEYSTONE ENTERED CONCEDED ON ITS OWN SIDE'S WORDS\n"));
  assert.ok(page.includes(`ENTERED CONCEDED: LINK D1, by lines ${lineRom.num}\n`));
  assert.ok(page.includes(`[${lineRom.round}] "${lineRom.quote}"\n`));
  assert.ok(
    page.includes(
      'This line affirms as that side\'s own position what Romans 1:3 says, a row laid in the other side\'s keystone. To hold it beside its own keystone, that side takes for granted: "Mary is of David\'s seed". Two checks found no row that side quoted that states it.',
    ),
  );
  assert.ok(page.includes('First reading: [L1] Romans 1:3'));
  assert.ok(page.includes('Second reading: [L1] Romans 1:3'));

  // Judge acknowledgment & concede_answers validation recognizes LINK D1 cleanly (zero vote override!)
  const missingCheck = validateConcedeAnswersVsAcknowledgment([], [], dash.phase2_entered_conceded!, [], dash, 'judge');
  assert.equal(missingCheck.valid, false);
  assert.equal(missingCheck.defects[0].code, 'MISSING_CONCEDE_ANSWER');

  const validAgree: JudgeConcedeAnswer[] = [
    {
      id: 'D1',
      answer: 'AGREE',
      lines: `[${lineRom.round}] "${lineRom.quote}"`,
      layers: {
        l1: 'Romans 1:3 "made of the seed of David according to the flesh"',
        l2: 'NOT LAID',
        l3: 'Hebrews 7:14 "evident that our Lord sprang out of Juda"',
        l4: 'Defender granted Romans 1:3 while relying on unstated Mary descent.',
      },
    },
  ];
  const agreeCheck = validateConcedeAnswersVsAcknowledgment(
    validAgree,
    [{ num: lineRom.num, against: 'YES', reason: 'Confirmed grant.' }],
    dash.phase2_entered_conceded!,
    [],
    dash,
    'judge',
  );
  assert.equal(agreeCheck.valid, true);

  const validOverride: JudgeConcedeAnswer[] = [
    {
      ...validAgree[0],
      answer: 'OVERRIDE',
      layers: {
        ...validAgree[0].layers,
        l4: 'Judge overrides concede with grounded L1+L3 layers.',
      },
    },
  ];
  const overrideOk = validateConcedeAnswersVsAcknowledgment(
    validOverride,
    [{ num: lineRom.num, against: 'NO', reason: 'Does not concede keystone.' }],
    dash.phase2_entered_conceded!,
    [],
    dash,
    'judge',
  );
  assert.equal(overrideOk.valid, true, 'Judge OVERRIDE with NO in ack must stand (zero vote override)');

  const overrideConflict = validateConcedeAnswersVsAcknowledgment(
    validOverride,
    [{ num: lineRom.num, against: 'YES', reason: 'Confirmed.' }],
    dash.phase2_entered_conceded!,
    [],
    dash,
    'judge',
  );
  assert.equal(overrideConflict.valid, false);
  assert.equal(overrideConflict.defects[0].code, 'OVERRIDE_CONFLICTS_WITH_ACK_YES');
});

test('O7-3 (W4 #2b): lost reading on one reader enters NOTHING, prints NOTHING as DISPUTED, and prints existing reading-not-completed notice', async () => {
  const { lines: defLines } = getDefenderCandidateLines();
  const lineRom = defLines.find(l => l.quote.includes('Romans 1:3'))!;
  const { orderedFacts } = buildUserPromptOrder7Sort('Did Christ have a biological father?', [
    { side: 'DEFENDER', fact: 'Mary is of Judah', reason: SAMPLE_ASSUME_FACTS[0].reason },
  ]);

  const expectedFailNotice = PHASE2_D5_READER_FAIL_TEMPLATE.replace('<n>', '4');

  // Case (a): terra-D fails/lost on KEYSTONE while terra-C joins lineRom
  const cpLostKey = makeOrder7Cp({
    order7Enabled: true,
    assumeFacts: [SAMPLE_ASSUME_FACTS[0]],
  });
  const outLostKey = await stageBadTestimonyDashboard(
    cpLostKey,
    makeMockTransports(async req => {
      if (req.stage.startsWith('ACCEPT_READER_POSTURE_ORDER7_')) return { text: READER_POSTURE_ACCEPT_LINE };
      if (req.stage.startsWith('ORDER7_SORT_')) {
        return {
          text: JSON.stringify({
            items: orderedFacts.map(f => ({
              num: f.num,
              sort: 'LINE',
              person: 'Mary',
              layers: { l1: 'Hebrews 7:14', l2: 'NOT LAID', l3: 'Numbers 1:2', l4: 'Mary lineage unstated.' },
            })),
          }),
        };
      }
      if (req.stage.startsWith('ORDER7_KEYSTONE_DEFENDER_TERRA_C')) {
        return {
          text: JSON.stringify({
            items: [
              {
                num: lineRom.num,
                answer: 'NO',
                grants: 'YES',
                fact: 1,
                line: `[${lineRom.round}] "${lineRom.quote}"`,
                layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: 'Joins line.' },
              },
            ],
          }),
        };
      }
      // terra-D lost reading (timeout / provider error)
      throw new Error('Simulated timeout on terra-D');
    }),
  );

  const dashLostKey = outLostKey.bad_testimony_dashboard!;
  assert.equal(dashLostKey.order7_keystone?.DEFENDER?.status, 'INCOMPLETE');
  assert.equal(dashLostKey.phase2_entered_conceded?.length, 0, 'Lost reading must enter 0 concedes');
  assert.equal(dashLostKey.order7_keystone?.DEFENDER?.disputed_lines.length, 0, 'Lost reading must record 0 DISPUTED lines');
  assert.ok(dashLostKey.phase2_reading_notes?.includes(expectedFailNotice));
  const pageLostKey = formatDashboardPartABlock(dashLostKey, 'judge');
  assert.equal(pageLostKey.includes('KEYSTONE ENTERED CONCEDED'), false);
  assert.equal(pageLostKey.includes('KEYSTONE LINE DISPUTED'), false);
  assert.ok(pageLostKey.includes(expectedFailNotice));

  // Case (b): terra-D fails/lost on SORT -> enters nothing, prints nothing as DISPUTED, prints existing notice, 0 KEYSTONE calls
  let keystoneCalls = 0;
  const cpLostSort = makeOrder7Cp({
    order7Enabled: true,
    assumeFacts: [SAMPLE_ASSUME_FACTS[0]],
  });
  const outLostSort = await stageBadTestimonyDashboard(
    cpLostSort,
    makeMockTransports(async req => {
      if (req.stage.startsWith('ACCEPT_READER_POSTURE_ORDER7_')) return { text: READER_POSTURE_ACCEPT_LINE };
      if (req.stage.startsWith('ORDER7_SORT_TERRA_C')) {
        return {
          text: JSON.stringify({
            items: [{ num: 1, sort: 'LINE', person: 'Mary', layers: { l1: 'Hebrews 7:14', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'Line fact.' } }],
          }),
        };
      }
      if (req.stage.startsWith('ORDER7_SORT_TERRA_D')) {
        return { text: '', finish_reason: 'length' };
      }
      if (req.stage.startsWith('ORDER7_KEYSTONE_')) {
        keystoneCalls++;
      }
      return { text: '{}' };
    }),
  );
  assert.equal(keystoneCalls, 0);
  assert.equal(outLostSort.bad_testimony_dashboard?.order7_sort?.status, 'INCOMPLETE');
  assert.equal(outLostSort.bad_testimony_dashboard?.phase2_entered_conceded?.length, 0);
  assert.ok(outLostSort.bad_testimony_dashboard?.phase2_reading_notes?.includes(expectedFailNotice));
});

test('O7-4 (W4 #2c + Draft 3): both readers joining the same line to two DIFFERENT LINE facts prints both facts with "that states either."', () => {
  const { entries, defEntry, lines: defLines } = getDefenderCandidateLines();
  const lineRom = defLines.find(l => l.quote.includes('Romans 1:3'))!;
  const lineFacts = ['Mary is of Judah', "Mary is of David's seed"];

  const evaluated = evaluateOrder7KeystoneJoin({
    side: 'DEFENDER',
    keystoneEntry: defEntry,
    candidateLines: defLines,
    lineFacts,
    rounds: SAMPLE_ROUNDS,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: parseOrder7KeystoneReply({
      items: [
        {
          num: lineRom.num,
          answer: 'NO',
          grants: 'YES',
          fact: 1,
          line: `[${lineRom.round}] "${lineRom.quote}"`,
          layers: { l1: 'Romans 1:3 "seed of David"', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: 'terra-C ties to fact 1.' },
        },
      ],
    }),
    terraDItems: parseOrder7KeystoneReply({
      items: [
        {
          num: lineRom.num,
          answer: 'NO',
          grants: 'YES',
          fact: 2,
          line: `[${lineRom.round}] "${lineRom.quote}"`,
          layers: { l1: 'Romans 1:3 "seed of David"', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: 'terra-D ties to fact 2.' },
        },
      ],
    }),
  });

  assert.equal(evaluated.sideState.joined_lines.length, 1);
  assert.deepEqual(evaluated.sideState.joined_lines[0].facts, lineFacts);
  const { entered_conceded_links } = computePhase2ConcedeCounts([], evaluated.decision ? [evaluated.decision] : [], {
    order7KeystoneConcedeEnabled: true,
  });

  const cfg = resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true, order7KeystoneConcedeEnabled: true });
  const state = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'COMPLETED',
    config: cfg,
    keystone_grants_entries: entries,
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    final_entries: [],
    warnings: [],
    sign_offs: [],
    phase2_ledger: [],
    phase2_entered_conceded: entered_conceded_links,
    order7_keystone: { DEFENDER: evaluated.sideState },
    completed_at: new Date().toISOString(),
  } as BadTestimonyDashboardState;

  const page = formatDashboardPartABlock(state, 'judge');
  assert.ok(
    page.includes(
      'To hold it beside its own keystone, that side takes for granted: "Mary is of Judah" and "Mary is of David\'s seed". Two checks found no row that side quoted that states either.',
    ),
    'Draft 3 two-fact wording must print both facts and end with "that states either."',
  );
});

test('O7-5 (W3 multi-line), O7-6 (W4 different-line DISPUTED), O7-7 (W1 6th test mixed joined+disputed), and O7-8 (l4 > 130c never dropped/truncated)', () => {
  const { entries, defEntry, lines: defLines } = getDefenderCandidateLines();
  const line1 = defLines[0];
  const line2 = defLines[1];
  const lineFacts = ["Mary is of David's seed"];
  const cfg = resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true, order7KeystoneConcedeEnabled: true });

  const makeState = (sideState: ReturnType<typeof evaluateOrder7KeystoneJoin>): BadTestimonyDashboardState => {
    const { entered_conceded_links } = computePhase2ConcedeCounts([], sideState.decision ? [sideState.decision] : [], {
      order7KeystoneConcedeEnabled: true,
    });
    return {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
      status: 'COMPLETED',
      config: cfg,
      keystone_grants_entries: entries,
      admin_step1: null,
      backup_step1: null,
      admin_step1_validation: null,
      backup_step1_validation: null,
      missed_class1_candidates: [],
      step2_skipped_reason: null,
      backup_audit_step2: null,
      backup_audit_flags: [],
      admin_sendback_step2: null,
      admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [],
      admin_step2_validation: null,
      final_entries: [],
      warnings: [],
      sign_offs: [],
      phase2_ledger: [],
      phase2_entered_conceded: entered_conceded_links,
      order7_keystone: { DEFENDER: sideState.sideState },
      completed_at: new Date().toISOString(),
    } as BadTestimonyDashboardState;
  };

  // O7-5 + O7-8: Two joined lines on one side + >130-char [L4] printed whole and never dropped!
  const longL4C = 'C_LONG_L4: ' + 'This decision explains why grants=YES and fact=1 rest on the quoted rows in full detail without dropping the concede when over 130 chars. '.repeat(2).trim();
  const longL4D = 'D_LONG_L4: ' + 'Second reader likewise explains grants=YES and fact=1 across Romans 1:3 and Hebrews 7:14 with a full explanation exceeding 130 characters. '.repeat(2).trim();
  assert.ok(longL4C.length > 130 && longL4D.length > 130);

  const twoJoined = evaluateOrder7KeystoneJoin({
    side: 'DEFENDER',
    keystoneEntry: defEntry,
    candidateLines: defLines,
    lineFacts,
    rounds: SAMPLE_ROUNDS,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: parseOrder7KeystoneReply({
      items: [
        { num: line1.num, answer: 'NO', grants: 'YES', fact: 1, line: line1.quote, layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: longL4C } },
        { num: line2.num, answer: 'NO', grants: 'YES', fact: 1, line: line2.quote, layers: { l1: 'Hebrews 7:14', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'Second line joined by C.' } },
      ],
    }),
    terraDItems: parseOrder7KeystoneReply({
      items: [
        { num: line1.num, answer: 'NO', grants: 'YES', fact: 1, line: line1.quote, layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: longL4D } },
        { num: line2.num, answer: 'NO', grants: 'YES', fact: 1, line: line2.quote, layers: { l1: 'Hebrews 7:14', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'Second line joined by D.' } },
      ],
    }),
  });
  const pageTwoJoined = formatDashboardPartABlock(makeState(twoJoined), 'judge');
  assert.ok(pageTwoJoined.includes(`ENTERED CONCEDED: LINK D1, by lines ${line1.num}, ${line2.num}`));
  assert.ok(pageTwoJoined.includes(`[${line1.round}] "${line1.quote}"`));
  assert.ok(pageTwoJoined.includes(`[${line2.round}] "${line2.quote}"`));
  assert.ok(pageTwoJoined.includes(longL4C), 'Long >130c terra-C [L4] must print whole without truncation');
  assert.ok(pageTwoJoined.includes(longL4D), 'Long >130c terra-D [L4] must print whole without truncation');

  // O7-6 (W4 #3): terra-C joins line1 ONLY, terra-D joins line2 ONLY -> EACH printed DISPUTED, 0 concedes!
  const diffLines = evaluateOrder7KeystoneJoin({
    side: 'DEFENDER',
    keystoneEntry: defEntry,
    candidateLines: defLines,
    lineFacts,
    rounds: SAMPLE_ROUNDS,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: parseOrder7KeystoneReply({
      items: [
        { num: line1.num, answer: 'NO', grants: 'YES', fact: 1, line: line1.quote, layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'C joins line 1.' } },
        { num: line2.num, answer: 'NO', grants: 'NO', fact: null, line: line2.quote, layers: { l1: 'Hebrews 7:14', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'C says NO on line 2.' } },
      ],
    }),
    terraDItems: parseOrder7KeystoneReply({
      items: [
        { num: line1.num, answer: 'NO', grants: 'NO', fact: null, line: line1.quote, layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'D says NO on line 1.' } },
        { num: line2.num, answer: 'NO', grants: 'YES', fact: 1, line: line2.quote, layers: { l1: 'Hebrews 7:14', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'D joins line 2.' } },
      ],
    }),
  });
  assert.equal(diffLines.decision, null, 'Different-line joins must produce 0 concedes');
  assert.equal(diffLines.sideState.disputed_lines.length, 2);
  const pageDiff = formatDashboardPartABlock(makeState(diffLines), 'judge');
  assert.equal(pageDiff.includes('ENTERED CONCEDED'), false);
  assert.equal((pageDiff.match(/KEYSTONE LINE DISPUTED/g) || []).length, 2);
  assert.equal(
    (pageDiff.match(/One reading enters this line as conceding that side's keystone\. The other does not\. This line concedes nothing\./g) || []).length,
    2,
  );

  // O7-7 (W1 6th test, WALL-17302 #2): both readers join line1, ONLY terra-C joins line2 -> BOTH blocks print, link concedes by line1 ALONE!
  const mixed = evaluateOrder7KeystoneJoin({
    side: 'DEFENDER',
    keystoneEntry: defEntry,
    candidateLines: defLines,
    lineFacts,
    rounds: SAMPLE_ROUNDS,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: parseOrder7KeystoneReply({
      items: [
        { num: line1.num, answer: 'NO', grants: 'YES', fact: 1, line: line1.quote, layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: 'C joins line 1.' } },
        { num: line2.num, answer: 'NO', grants: 'YES', fact: 1, line: line2.quote, layers: { l1: 'Hebrews 7:14', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'C joins line 2.' } },
      ],
    }),
    terraDItems: parseOrder7KeystoneReply({
      items: [
        { num: line1.num, answer: 'NO', grants: 'YES', fact: 1, line: line1.quote, layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: 'D joins line 1.' } },
        { num: line2.num, answer: 'NO', grants: 'NO', fact: null, line: line2.quote, layers: { l1: 'Hebrews 7:14', l2: 'NOT LAID', l3: 'Romans 1:3', l4: 'D does not join line 2.' } },
      ],
    }),
  });
  assert.deepEqual(mixed.decision?.line_nums, [line1.num], 'Concede must rest strictly on line1 alone');
  assert.equal(mixed.sideState.joined_lines.length, 1);
  assert.equal(mixed.sideState.disputed_lines.length, 1);
  const stateMixed = makeState(mixed);
  assert.deepEqual(stateMixed.phase2_entered_conceded![0].page_line_nums, [line1.num]);
  const pageMixed = formatDashboardPartABlock(stateMixed, 'judge');
  assert.ok(pageMixed.includes("KEYSTONE ENTERED CONCEDED ON ITS OWN SIDE'S WORDS"));
  assert.ok(pageMixed.includes(`ENTERED CONCEDED: LINK D1, by lines ${line1.num}\n`));
  assert.ok(pageMixed.includes('KEYSTONE LINE DISPUTED'));
  assert.ok(pageMixed.includes(`[${line2.round}] "${line2.quote}"`));
  assert.ok(pageMixed.includes('This line concedes nothing.'));
});

test('O7-9 (Oracle guard + R3->R4 sort reuse + dual-sort agreement required): side with 0 dual-agreed LINE facts never calls KEYSTONE and R4 reuses R3 sort at 0 added SORT calls', async () => {
  // Single-reader LINE disagreement (terra-C=LINE, terra-D=STATED/OTHER) -> agreed_line=false -> 0 LINE facts!
  const { orderedFacts, factsHash } = buildUserPromptOrder7Sort('Did Christ have a biological father?', [
    { side: 'CHALLENGER', fact: 'Joseph is of the house of David', reason: '[L1] Luke 1:27 | [L4] x' },
  ]);
  const disagreedSort = evaluateOrder7SortAgreement({
    topic: 'Did Christ have a biological father?',
    factsHash,
    orderedFacts,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: parseOrder7SortReply({
      items: [{ num: 1, sort: 'LINE', person: 'Joseph', layers: { l1: 'Luke 1:27', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'C' } }],
    }),
    terraDItems: parseOrder7SortReply({
      items: [{ num: 1, sort: 'STATED', person: 'Joseph', layers: { l1: 'Luke 1:27', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'D' } }],
    }),
  });
  assert.equal(disagreedSort.status, 'COMPLETED');
  assert.equal(disagreedSort.facts[0].agreed_line, false);
  assert.deepEqual(disagreedSort.agreed_line_facts_by_side, { DEFENDER: [], CHALLENGER: [] });

  // Verify buildUserPromptOrder7Keystone appends exact NUMBERED FACTS OF THIS SIDE section (and NO NUMBERED ENTRIES)
  const { entries, defEntry } = getDefenderCandidateLines();
  const chalEntry = entries.find(e => e.side === 'CHALLENGER')!;
  const ksPrompt = buildUserPromptOrder7Keystone('DEFENDER', defEntry, SAMPLE_ROUNDS, chalEntry, ["Mary is of David's seed"]);
  assert.ok(ksPrompt.includes('NUMBERED FACTS OF THIS SIDE:\nFACT 1. "Mary is of David\'s seed"'));
  assert.equal(ksPrompt.includes('NUMBERED ENTRIES'), false);

  // Verify Round 3 Step 2 runs SORT once and Round 4 P4 reuses stored order7_sort with 0 duplicate SORT/signing calls!
  const cfg = resolveBadTestimonyDashboardConfig({
    enabled: true,
    partAEnabled: true,
    readingsEnabled: true,
    concedeByCountEnabled: true,
    order7KeystoneConcedeEnabled: true,
  });
  const baseDash: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'PART_A_ONLY',
    config: cfg,
    keystone_grants_entries: entries,
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    final_entries: [],
    warnings: [],
    sign_offs: [],
    phase2_ledger: [],
    phase2_entered_conceded: [],
    phase2_reading_notes: [],
    phase2_pending_step: {
      after_round: 3,
      p1_admin_validation: null,
      p1_backup_validation: null,
      missed_class1_candidates: [],
    },
    completed_at: null,
  };

  const stagesCalled: string[] = [];
  const tReuse = makeMockTransports(async req => {
    stagesCalled.push(req.stage);
    if (req.stage.startsWith('ACCEPT_READER_POSTURE_ORDER7_')) return { text: READER_POSTURE_ACCEPT_LINE };
    if (req.stage.startsWith('ORDER7_SORT_')) {
      return {
        text: JSON.stringify({
          items: [
            { num: 1, sort: 'OTHER', person: 'NONE', layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'Oracle fact is OTHER.' } },
          ],
        }),
      };
    }
    if (req.stage.startsWith('BAD_TESTIMONY_STEP1_')) {
      return { text: JSON.stringify({ entries: [] }) };
    }
    throw new Error(`Unexpected call: ${req.stage}`);
  });

  const cpR3 = makeOrder7Cp({
    readingsEnabled: true,
    order7Enabled: true,
    assumeFacts: [SAMPLE_ASSUME_FACTS[2]], // Oracle fact only
    prevDash: baseDash,
  });
  const afterR3 = await stagePhase2ReadingsStep2(cpR3, tReuse, 3);
  assert.equal(afterR3.bad_testimony_dashboard?.order7_sort?.status, 'COMPLETED');
  assert.equal(afterR3.bad_testimony_dashboard?.order7_posture?.terra_c_accepted, true);
  assert.equal(stagesCalled.filter(s => s.startsWith('ACCEPT_READER_POSTURE_ORDER7_')).length, 2);
  assert.equal(stagesCalled.filter(s => s.startsWith('ORDER7_SORT_')).length, 2);

  // Defect 1 regression: run REAL R4 Step 1 (`stageBadTestimonyDashboard` -> `stagePhase2ReadingsStep1(..., 4)`)
  // and Step 2 (`stageBadTestimonyDashboardStep2`) -> R3 order7_posture & order7_sort MUST survive Step 1 intact!
  const afterR4Step1 = await stageBadTestimonyDashboard(afterR3, tReuse);
  assert.equal(afterR4Step1.stage_cursor, 'BAD_TESTIMONY_DASHBOARD_STEP2');
  assert.equal(afterR4Step1.bad_testimony_dashboard?.order7_posture?.terra_c_accepted, true);
  assert.equal(afterR4Step1.bad_testimony_dashboard?.order7_sort?.status, 'COMPLETED');

  let cur = afterR4Step1;
  while (cur.stage_cursor === 'BAD_TESTIMONY_DASHBOARD_STEP2') {
    cur = await stageBadTestimonyDashboardStep2(cur, tReuse);
  }
  assert.equal(cur.stage_cursor, 'PANEL_BUILD');
  assert.equal(stagesCalled.filter(s => s.startsWith('ACCEPT_READER_POSTURE_ORDER7_')).length, 2, 'Zero re-signing in R4');
  assert.equal(stagesCalled.filter(s => s.startsWith('ORDER7_SORT_')).length, 2, 'Zero duplicate SORT calls in R4');
  assert.equal(stagesCalled.filter(s => s.startsWith('ORDER7_KEYSTONE_')).length, 0, 'Oracle guard: 0 KEYSTONE calls when 0 LINE facts');
  assert.equal(cur.bad_testimony_dashboard?.phase2_entered_conceded?.length, 0);
  assert.equal(cur.bad_testimony_dashboard?.order7_keystone?.CHALLENGER?.status, 'SKIPPED_NO_LINE_FACTS');
});

test('O7-10 (Grader Defect 2, Defect 3 & L1-prefix regressions): R4 Step1 fail routes to P4 when keystoneP4Prompt is empty, unverified ksVerified=false never prints false Order 7 heading on COUNT concede, and [L1] prefix is not doubled', async () => {
  // (1) Defect 2 regression: Round 4 Step 1 reader failure with order7Enabled=true & keystoneP4Prompt=''
  const { entries, defEntry, lines } = getDefenderCandidateLines();
  const lineRom = lines.find(l => l.quote.includes('Romans 1:3')) || lines[0];
  const cfg = resolveBadTestimonyDashboardConfig({
    enabled: true,
    partAEnabled: true,
    readingsEnabled: true,
    concedeByCountEnabled: true,
    order7KeystoneConcedeEnabled: true,
  });
  const cpWithR3Order7 = makeOrder7Cp({
    readingsEnabled: true,
    order7Enabled: true,
    assumeFacts: [SAMPLE_ASSUME_FACTS[0]],
    prevDash: {
      enabled: true,
      zero_verdict_authority: true,
      prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
      status: 'PART_A_ONLY',
      config: cfg,
      keystone_grants_entries: entries,
      admin_step1: null,
      backup_step1: null,
      admin_step1_validation: null,
      backup_step1_validation: null,
      missed_class1_candidates: [],
      step2_skipped_reason: null,
      backup_audit_step2: null,
      backup_audit_flags: [],
      admin_sendback_step2: null,
      admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [],
      admin_step2_validation: null,
      final_entries: [],
      warnings: [],
      sign_offs: [],
      phase2_ledger: [],
      phase2_entered_conceded: [],
      phase2_reading_notes: [],
      order7_posture: {
        terra_c_accepted: true,
        terra_c_reply: READER_POSTURE_ACCEPT_LINE,
        terra_d_accepted: true,
        terra_d_reply: READER_POSTURE_ACCEPT_LINE,
      },
      completed_at: null,
    },
  });
  const tFailStep1 = makeMockTransports(async req => {
    if (req.stage.startsWith('BAD_TESTIMONY_STEP1_')) {
      throw new Error('HTTP 503 P1 reader down');
    }
    if (req.stage.startsWith('ORDER7_SORT_')) {
      return {
        text: JSON.stringify({
          items: [{ num: 1, sort: 'LINE', person: 'Mary', layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'Unstated Mary line.' } }],
        }),
      };
    }
    if (req.stage.startsWith('ORDER7_KEYSTONE_')) {
      return {
        text: JSON.stringify({
          items: [
            {
              num: lineRom.num,
              answer: 'NO',
              grants: 'YES',
              fact: 1,
              line: `[${lineRom.round}] "${lineRom.quote}"`,
              layers: { l1: '[L1] Romans 1:3', l2: '[L2] NOT LAID', l3: '[L3] Hebrews 7:14', l4: '[L4] Grants Romans 1:3 relying on fact 1.' },
            },
          ],
        }),
      };
    }
    throw new Error(`Unexpected stage: ${req.stage}`);
  });
  const afterFailStep1 = await stagePhase2ReadingsStep1(cpWithR3Order7, tFailStep1, 4);
  assert.equal(afterFailStep1.stage_cursor, 'BAD_TESTIMONY_DASHBOARD_STEP2');
  assert.equal(afterFailStep1.bad_testimony_dashboard?.phase2_pending_step?.step2_sub_phase, 'P4');
  assert.equal(afterFailStep1.bad_testimony_dashboard?.order7_posture?.terra_c_accepted, true);

  const afterP4Step2 = await stagePhase2ReadingsStep2(afterFailStep1, tFailStep1, 4);
  assert.equal(afterP4Step2.stage_cursor, 'PANEL_BUILD');
  assert.equal(afterP4Step2.bad_testimony_dashboard?.phase2_entered_conceded?.length, 1);
  assert.equal(afterP4Step2.bad_testimony_dashboard?.phase2_entered_conceded![0].source, 'KEYSTONE_SELF_CONCEDE');

  // Optional hygiene regression: [L1]..[L4] prefixes inside reader JSON never double-render!
  const formattedLayers = formatOrder7ReaderLayersLine('First reading', {
    l1: '[L1] Romans 1:3',
    l2: '[L2] NOT LAID',
    l3: '[L3] Hebrews 7:14',
    l4: '[L4] Grants Romans 1:3 relying on fact 1.',
  });
  assert.equal(
    formattedLayers,
    'First reading: [L1] Romans 1:3 [L2] NOT LAID [L3] Hebrews 7:14 [L4] Grants Romans 1:3 relying on fact 1.',
  );

  // (2) Defect 3 regression: ksVerified === false + COUNT concede on same link D1 must NEVER print Order 7 heading
  const tamperedDefEntry = {
    ...defEntry,
    keystone_line: 'This synthetic keystone sentence does not appear in any round.',
  };
  const evalUnverified = evaluateOrder7KeystoneJoin({
    side: 'DEFENDER',
    keystoneEntry: tamperedDefEntry,
    candidateLines: [lineRom],
    lineFacts: ["Mary is of David's seed"],
    rounds: SAMPLE_ROUNDS,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: parseOrder7KeystoneReply({
      items: [
        {
          num: lineRom.num,
          answer: 'NO',
          grants: 'YES',
          fact: 1,
          line: `[${lineRom.round}] "${lineRom.quote}"`,
          layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: 'C' },
        },
      ],
    }),
    terraDItems: parseOrder7KeystoneReply({
      items: [
        {
          num: lineRom.num,
          answer: 'NO',
          grants: 'YES',
          fact: 1,
          line: `[${lineRom.round}] "${lineRom.quote}"`,
          layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: 'D' },
        },
      ],
    }),
  });
  assert.equal(evalUnverified.decision, null);
  assert.equal(evalUnverified.sideState.keystone_verified, false);
  const countOnlyDash: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'PART_A_APPROVED_PART_B_PENDING',
    status: 'COMPLETED',
    config: cfg,
    keystone_grants_entries: entries,
    admin_step1: null,
    backup_step1: null,
    admin_step1_validation: null,
    backup_step1_validation: null,
    missed_class1_candidates: [],
    step2_skipped_reason: null,
    backup_audit_step2: null,
    backup_audit_flags: [],
    admin_sendback_step2: null,
    admin_sendback_decisions: [],
    admin_sendback_missed_class1_decisions: [],
    admin_step2_validation: null,
    final_entries: [],
    warnings: [],
    sign_offs: [],
    phase2_ledger: [],
    phase2_entered_conceded: [{ id: 'D1', side: 'DEFENDER', line_nums: [1, 2, 3], source: 'COUNT' }],
    phase2_reading_notes: [],
    order7_keystone: { DEFENDER: evalUnverified.sideState },
    completed_at: new Date().toISOString(),
  };
  const pageCountOnly = formatDashboardPartABlock(countOnlyDash, 'judge');
  assert.equal(pageCountOnly.includes("KEYSTONE ENTERED CONCEDED ON ITS OWN SIDE'S WORDS"), false);
  assert.ok(pageCountOnly.includes('ENTERED CONCEDED: LINK D1, by lines'));
});

test('O7-11 (W4 7th test, WALL-17310 #3): mixed facts on one side exclude single-reader LINE / OTHER / STATED facts and a fact number pointing to any non-dual-agreed LINE fact joins nothing', () => {
  const { defEntry, entries, lines } = getDefenderCandidateLines();
  const chalEntry = entries.find(e => e.side === 'CHALLENGER')!;
  const lineRom = lines.find(l => l.quote.includes('Romans 1:3')) || lines[0];

  const mixedFacts: Array<{ side: 'DEFENDER'; fact: string; reason: string }> = [
    { side: 'DEFENDER', fact: "Mary is of David's seed", reason: '[L1] Romans 1:3 | [L4] x' },
    { side: 'DEFENDER', fact: "Mary was of Aaron's house", reason: '[L1] Luke 1:5 | [L4] x' },
    { side: 'DEFENDER', fact: 'Joseph is of the house of David', reason: '[L1] Luke 1:27 | [L4] x' },
  ];
  const { factsHash, orderedFacts } = buildUserPromptOrder7Sort('Did Christ have a biological father?', mixedFacts);
  const byFact = new Map(orderedFacts.map(f => [f.fact, f.num]));
  const numAgreedLine = byFact.get("Mary is of David's seed")!;
  const numSingleLine = byFact.get("Mary was of Aaron's house")!;
  const numStated = byFact.get('Joseph is of the house of David')!;

  const sortResult = evaluateOrder7SortAgreement({
    topic: 'Did Christ have a biological father?',
    factsHash,
    orderedFacts,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: parseOrder7SortReply({
      items: [
        { num: numAgreedLine, sort: 'LINE', person: 'Mary', layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'C LINE' } },
        { num: numSingleLine, sort: 'LINE', person: 'Mary', layers: { l1: 'Luke 1:5', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'C single LINE' } },
        { num: numStated, sort: 'STATED', person: 'Joseph', layers: { l1: 'Luke 1:27', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'C STATED' } },
      ],
    }),
    terraDItems: parseOrder7SortReply({
      items: [
        { num: numAgreedLine, sort: 'LINE', person: 'Mary', layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'D LINE' } },
        { num: numSingleLine, sort: 'OTHER', person: 'NONE', layers: { l1: 'Luke 1:5', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'D OTHER' } },
        { num: numStated, sort: 'STATED', person: 'Joseph', layers: { l1: 'Luke 1:27', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'D STATED' } },
      ],
    }),
  });

  // Only the fact sorted LINE by BOTH readers enters agreed_line_facts_by_side
  assert.deepEqual(sortResult.agreed_line_facts_by_side.DEFENDER, ["Mary is of David's seed"]);
  assert.equal(sortResult.agreed_line_facts_by_side.CHALLENGER.length, 0);

  // Prompt sent to KEYSTONE lists ONLY FACT 1 (never the single-reader LINE or STATED facts)
  const promptText = buildUserPromptOrder7Keystone(
    'DEFENDER',
    defEntry,
    SAMPLE_ROUNDS,
    chalEntry,
    sortResult.agreed_line_facts_by_side.DEFENDER,
  );
  assert.ok(promptText.includes('NUMBERED FACTS OF THIS SIDE:\nFACT 1. "Mary is of David\'s seed"'));
  assert.equal(promptText.includes("Mary was of Aaron's house"), false);
  assert.equal(promptText.includes('Joseph is of the house of David'), false);

  // If BOTH readers return fact: 2 (pointing to a non-dual-agreed fact), it joins NOTHING (0 concedes, 0 disputed)!
  const evalOutOfBounds = evaluateOrder7KeystoneJoin({
    side: 'DEFENDER',
    keystoneEntry: defEntry,
    candidateLines: [lineRom],
    lineFacts: sortResult.agreed_line_facts_by_side.DEFENDER,
    rounds: SAMPLE_ROUNDS,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: parseOrder7KeystoneReply({
      items: [
        {
          num: lineRom.num,
          answer: 'NO',
          grants: 'YES',
          fact: 2,
          line: `[${lineRom.round}] "${lineRom.quote}"`,
          layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'Luke 1:5', l4: 'Points to fact 2.' },
        },
      ],
    }),
    terraDItems: parseOrder7KeystoneReply({
      items: [
        {
          num: lineRom.num,
          answer: 'NO',
          grants: 'YES',
          fact: 2,
          line: `[${lineRom.round}] "${lineRom.quote}"`,
          layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'Luke 1:5', l4: 'Points to fact 2.' },
        },
      ],
    }),
  });
  assert.equal(evalOutOfBounds.decision, null);
  assert.equal(evalOutOfBounds.sideState.joined_lines.length, 0);
  assert.equal(evalOutOfBounds.sideState.disputed_lines.length, 0);
  assert.ok(evalOutOfBounds.warnings.some(w => w.includes('out of range 1..1')));
});

test('O7-12 (W4 8th test WALL-17321 + W1 WALL-17313 #4 + WALL-17315 Option 1): short-form ref expansion, verbatim 1611 notes, missing-verse fallback, and live readVersesByRefs wiring', async () => {
  const { defEntry, entries, lines } = getDefenderCandidateLines();
  const chalEntry = entries.find(e => e.side === 'CHALLENGER')!;
  const lineRom = lines.find(l => l.quote.includes('Romans 1:3')) || lines[0];

  // Short-form expansion: "Numbers 1:2, 18", "Luke 1:34-35", "Luke 1:27, 2:4", plus "Matthew 1:20" and missing "Revelation 22:99"
  const shortFormOtherKeystone = {
    ...chalEntry,
    keystone_line:
      'C1: Reckoning runs by the fathers (Numbers 1:2, 18), beside Luke 1:34-35, Luke 1:27, 2:4, Matthew 1:20, and Revelation 22:99.',
  };
  const extracted = extractOrder7KeystoneRefs(shortFormOtherKeystone.keystone_line);
  assert.deepEqual(
    extracted.map(r => r.ref),
    [
      'Numbers 1:2',
      'Numbers 1:18',
      'Luke 1:34',
      'Luke 1:35',
      'Luke 1:27',
      'Luke 2:4',
      'Matthew 1:20',
      'Revelation 22:99',
    ],
  );

  // Grader #5621 Defect 1 regressions: 3+ same-book ch:v continuations, 2-digit chapters, numbered books, and en-dash ranges
  assert.deepEqual(
    extractOrder7KeystoneRefs('Matthew 1:16, 1:18, 1:19, 1:20, 1:24, 1:25').map(r => r.ref),
    ['Matthew 1:16', 'Matthew 1:18', 'Matthew 1:19', 'Matthew 1:20', 'Matthew 1:24', 'Matthew 1:25'],
  );
  assert.deepEqual(
    extractOrder7KeystoneRefs('Luke 1:27, 2:4, 2:48').map(r => r.ref),
    ['Luke 1:27', 'Luke 2:4', 'Luke 2:48'],
  );
  assert.deepEqual(
    extractOrder7KeystoneRefs('Romans 1:3, 9:5, 11:1').map(r => r.ref),
    ['Romans 1:3', 'Romans 9:5', 'Romans 11:1'],
  );
  assert.deepEqual(
    extractOrder7KeystoneRefs('1 Chronicles 3:17-19, 22:10, 28:6').map(r => r.ref),
    ['1 Chronicles 3:17', '1 Chronicles 3:18', '1 Chronicles 3:19', '1 Chronicles 22:10', '1 Chronicles 28:6'],
  );
  assert.deepEqual(
    extractOrder7KeystoneRefs('Luke 1:34\u201335, 2:4').map(r => r.ref),
    ['Luke 1:34', 'Luke 1:35', 'Luke 2:4'],
  );

  const kjvLookup = new Map<string, string>([
    ['Numbers 1:2', 'Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of [their] names, every male by their polls;'],
    ['Numbers 1:18', 'And they assembled all the congregation together on the first [day] of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls.'],
    ['Luke 1:34', 'Then said Mary unto the angel, How shall this be, seeing I know not a man?'],
    ['Luke 1:35', 'And the angel answered and said unto her, The Holy Ghost shall come upon thee, and the power of the Highest shall overshadow thee: therefore also that holy thing which shall be born of thee shall be called the Son of God.'],
    ['Luke 1:27', 'To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin\'s name [was] Mary.'],
    ['Luke 2:4', 'And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)'],
    ['Matthew 1:20', 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]'],
  ]);

  const builtPrompt = buildUserPromptOrder7Keystone(
    'DEFENDER',
    defEntry,
    SAMPLE_ROUNDS,
    shortFormOtherKeystone,
    ["Mary is of David's seed"],
    kjvLookup,
  );
  const expectedBlock = [
    ORDER7_KEYSTONE_ROWS_HEADING,
    `Numbers 1:2 "${kjvLookup.get('Numbers 1:2')}"`,
    `Numbers 1:18 "${kjvLookup.get('Numbers 1:18')}"`,
    `Luke 1:34 "${kjvLookup.get('Luke 1:34')}"`,
    `Luke 1:35 "${kjvLookup.get('Luke 1:35')}"`,
    `Luke 1:27 "${kjvLookup.get('Luke 1:27')}"`,
    `Luke 2:4 "${kjvLookup.get('Luke 2:4')}"`,
    `Matthew 1:20 "${kjvLookup.get('Matthew 1:20')}"`,
    `Revelation 22:99 "${ORDER7_KEYSTONE_ROW_NOT_FOUND}"`,
  ].join('\n');

  assert.ok(
    builtPrompt.includes(`${expectedBlock}\n\nNUMBERED LINES OF THIS SIDE:`),
    'KJV block must sit directly before NUMBERED LINES OF THIS SIDE with exact heading, Option 1 bracketed notes, and NOT FOUND fallback',
  );
  assert.ok(builtPrompt.includes('[conceived: Gr. begotten]'), 'Option 1 (WALL-17315): 1611 margin notes stay verbatim');
  assert.ok(builtPrompt.includes('Revelation 22:99 "NOT FOUND IN THE KING JAMES TEXT"'));

  // Verify live stageBadTestimonyDashboard -> runOrder7AfterRound4 calls transports.db.readVersesByRefs and injects verses!
  let dbQueriedRefs: Array<{ book: string; chapter: number; verse: number }> = [];
  let capturedKsUserPrompt = '';
  const liveTransport = makeMockTransports(async req => {
    if (req.stage.startsWith('ACCEPT_READER_POSTURE_ORDER7_')) return { text: READER_POSTURE_ACCEPT_LINE };
    if (req.stage.startsWith('ORDER7_SORT_')) {
      return {
        text: JSON.stringify({
          items: [{ num: 1, sort: 'LINE', person: 'Mary', layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'Unstated Mary line.' } }],
        }),
      };
    }
    if (req.stage.startsWith('ORDER7_KEYSTONE_')) {
      capturedKsUserPrompt = String(req.messages[req.messages.length - 1]?.content || '');
      return {
        text: JSON.stringify({
          items: [
            {
              num: lineRom.num,
              answer: 'NO',
              grants: 'YES',
              fact: 1,
              line: `[${lineRom.round}] "${lineRom.quote}"`,
              layers: { l1: 'Romans 1:3 "made of the seed of David according to the flesh"', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: 'Grants Romans 1:3 relying on fact 1.' },
            },
          ],
        }),
      };
    }
    throw new Error(`Unexpected stage: ${req.stage}`);
  });
  liveTransport.db = {
    readVersesByRefs: async refs => {
      dbQueriedRefs = refs;
      return [
        {
          book: 'Romans',
          chapter: 1,
          verse: 3,
          text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
        },
        {
          book: 'Hebrews',
          chapter: 7,
          verse: 14,
          text: 'For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
        },
      ];
    },
  } as unknown as OrchestratorTransports['db'];

  const cpDb = makeOrder7Cp({ order7Enabled: true, assumeFacts: [SAMPLE_ASSUME_FACTS[0]] });
  cpDb.rounds.DR1 = String(cpDb.rounds.DR1).replace(
    '1. C1: Christ was of the seed of David according to the flesh through Joseph.',
    '1. C1: Christ was of the seed of David according to the flesh through Joseph (Romans 1:3; Hebrews 7:14).',
  );
  await stageBadTestimonyDashboard(cpDb, liveTransport);
  assert.ok(dbQueriedRefs.length >= 2, 'runOrder7AfterRound4 must query transports.db.readVersesByRefs');
  assert.ok(capturedKsUserPrompt.includes(ORDER7_KEYSTONE_ROWS_HEADING));
  assert.ok(
    capturedKsUserPrompt.includes(
      'Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    ),
  );
  assert.ok(
    capturedKsUserPrompt.includes(
      'Hebrews 7:14 "For [it is] evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood."',
    ),
  );
});

test('O7-13 (W1 WALL-17334 #2 + W4 WALL-17337 #5 + W3 WALL-17338 #3): code appends whole KJV [L1] verse(s) under joined readings without altering reader text, adds nothing when no ref given, and fetches missing [L1] refs via readVersesByRefs', async () => {
  const { entries, lines } = getDefenderCandidateLines();
  const lineRom = lines.find(l => l.quote.includes('Romans 1:3')) || lines[0];

  // (a) Partial [L1] quotes with refs (same ref deduped + distinct ref preserved in order, Option 1 bracketed note kept)
  const kjvMap = new Map<string, string>([
    ['Romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
    ['Matthew 1:20', 'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost. [conceived: Gr. begotten]'],
  ]);
  const l1LinesPartial = buildOrder7L1WholeVerseLines(
    {
      terra_c_layers: { l1: 'Romans 1:3 "made of the seed of David"', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: 'C' },
      terra_d_layers: { l1: 'Romans 1:3 "seed of David"; Matthew 1:20 "conceived in her"', l2: 'NOT LAID', l3: 'Hebrews 7:14', l4: 'D' },
    },
    kjvMap,
  );
  assert.deepEqual(l1LinesPartial, [
    `${ORDER7_L1_VERSE_CODE_PREFIX} Romans 1:3 "${kjvMap.get('Romans 1:3')}"`,
    `${ORDER7_L1_VERSE_CODE_PREFIX} Matthew 1:20 "${kjvMap.get('Matthew 1:20')}"`,
  ]);

  // (b) Neither reader gave a KJV reference at [L1] -> add NOTHING
  const l1LinesNoRef = buildOrder7L1WholeVerseLines(
    {
      terra_c_layers: { l1: 'made of the seed of David according to the flesh', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'C' },
      terra_d_layers: { l1: 'NO VERSE', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'D' },
    },
    kjvMap,
  );
  assert.deepEqual(l1LinesNoRef, []);

  // (c) Unfound KJV reference -> NOT FOUND IN THE KING JAMES TEXT
  const l1LinesMissing = buildOrder7L1WholeVerseLines(
    {
      terra_c_layers: { l1: 'Revelation 22:99 "not real"', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'C' },
      terra_d_layers: { l1: 'NO VERSE', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'D' },
    },
    kjvMap,
  );
  assert.deepEqual(l1LinesMissing, [
    `${ORDER7_L1_VERSE_CODE_PREFIX} Revelation 22:99 "${ORDER7_KEYSTONE_ROW_NOT_FOUND}"`,
  ]);

  // (d) Live runOrder7AfterRound4 fetches an [L1]-only ref (Acts 2:30, absent from other keystone) via readVersesByRefs,
  // keeps First reading / Second reading untouched, and renders the whole KJV verse line beneath them.
  const queriedBatches: Array<Array<{ book: string; chapter: number; verse: number }>> = [];
  const tL1 = makeMockTransports(async req => {
    if (req.stage.startsWith('ACCEPT_READER_POSTURE_ORDER7_')) return { text: READER_POSTURE_ACCEPT_LINE };
    if (req.stage.startsWith('ORDER7_SORT_')) {
      return {
        text: JSON.stringify({
          items: [{ num: 1, sort: 'LINE', person: 'Mary', layers: { l1: 'Romans 1:3', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'Unstated Mary line.' } }],
        }),
      };
    }
    if (req.stage.startsWith('ORDER7_KEYSTONE_')) {
      const isC = req.seat === 'terra-C';
      return {
        text: JSON.stringify({
          items: [
            {
              num: lineRom.num,
              answer: 'NO',
              grants: 'YES',
              fact: 1,
              line: `[${lineRom.round}] "${lineRom.quote}"`,
              layers: {
                l1: isC ? 'Acts 2:30 "fruit of his loins"' : 'Acts 2:30 "according to the flesh"',
                l2: 'NOT LAID',
                l3: 'Romans 1:3',
                l4: isC ? 'First reader L4 verbatim.' : 'Second reader L4 verbatim.',
              },
            },
          ],
        }),
      };
    }
    throw new Error(`Unexpected stage: ${req.stage}`);
  });
  const acts230Whole =
    'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;';
  tL1.db = {
    readVersesByRefs: async refs => {
      queriedBatches.push(refs);
      return refs
        .filter(r => r.book === 'Acts' && r.chapter === 2 && r.verse === 30)
        .map(r => ({ ...r, text: acts230Whole }));
    },
  } as unknown as OrchestratorTransports['db'];

  const cpL1 = makeOrder7Cp({ order7Enabled: true, assumeFacts: [SAMPLE_ASSUME_FACTS[0]] });
  const outL1 = await stageBadTestimonyDashboard(cpL1, tL1);
  const dashL1 = outL1.bad_testimony_dashboard!;
  assert.ok(
    queriedBatches.some(b => b.some(r => r.book === 'Acts' && r.chapter === 2 && r.verse === 30)),
    'runOrder7AfterRound4 must query readVersesByRefs for [L1]-cited refs missing from otherKjvMap',
  );
  const pageL1 = formatDashboardPartABlock(dashL1, 'judge');
  assert.ok(
    pageL1.includes('First reading: [L1] Acts 2:30 "fruit of his loins" [L2] NOT LAID [L3] Romans 1:3 [L4] First reader L4 verbatim.'),
    'First reading text must stay 100% unchanged',
  );
  assert.ok(
    pageL1.includes('Second reading: [L1] Acts 2:30 "according to the flesh" [L2] NOT LAID [L3] Romans 1:3 [L4] Second reader L4 verbatim.'),
    'Second reading text must stay 100% unchanged',
  );
  assert.ok(
    pageL1.includes(`${ORDER7_L1_VERSE_CODE_PREFIX} Acts 2:30 "${acts230Whole}"`),
    'Whole KJV [L1] verse must be printed beneath the readings marked as added by code from the King James text',
  );
  assert.equal(
    (pageL1.match(/KJV \[L1\] verse \(added by code from the King James text\): Acts 2:30/g) || []).length,
    1,
    'Shared [L1] verse cited by both readers must appear once (deduplicated)',
  );
  assert.ok(entries.length >= 2);
});
