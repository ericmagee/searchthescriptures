import test from 'node:test';
import assert from 'node:assert/strict';

import {
  DEFAULT_TEMP_LAYER_STATEMENT_VERSES,
  TEMP_LAYER_STATEMENT_L4_MAX_CHARS,
  applyTempLayerStatementReply,
  deriveSeatOutcome,
  extractCanonicalChecklist,
  findTempLayerStatementTargets,
  formatTempLayerStatementsSection,
  parseTempLayerStatementReply,
  renderLedgerMarkdown,
  resolveTempLayerStatementsConfig,
  verifyTempStatementQuotedAnswer,
  type CanonicalChecklist,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  buildTempLayerStatementPrompt,
  stagePanelCuring,
  stagePanelDashboardSignOffRetry,
  stagePanelStatementRetry,
  stagePanelTempLayerStatements,
  stagePanelV2ViolationReply,
} from '../orchestrator/stages_panel.ts';
import { stepDebate } from '../orchestrator/runner.ts';
import { JUDGES_INSPECTION, JUDGES_NOTICE } from '../prompts/panel_prompts.ts';
import type {
  DebateCheckpoint,
  JudgeSeatOutcome,
  LlmCallRequest,
  LlmCallResponse,
  OrchestratorTransports,
} from '../orchestrator/types.ts';

const HEB_7_14_KJV = 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.';
const NUM_1_2_KJV = 'Take ye the sum of all the congregation of the children of Israel, after their families, by the house of their fathers, with the number of their names, every male by their polls;';
const NUM_1_18_KJV = 'And they assembled all the congregation together on the first day of the second month, and they declared their pedigrees after their families, by the house of their fathers, according to the number of the names, from twenty years old and upward, by their polls.';
const ROM_1_3_KJV = 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';

const SAMPLE_ROUNDS: Record<string, string> = {
  CR1: [
    '## DECLARED CHAIN',
    '1. D1: Jesus had no biological human father.',
    '## LINK D1',
    '[L1] Matthew 1:20 "that which is conceived in her is of the Holy Ghost."',
    '[L4] Therefore Jesus had no human biological father.',
  ].join('\n'),
  CR2: [
    '## ANSWER: Hebrews 7:14',
    `[L1] Hebrews 7:14 "${HEB_7_14_KJV}"`,
    '[L4] Mary belonged to Judah, so maternal descent suffices for Judah lineage.',
    '## ANSWER: Numbers 1:2',
    `[L1] Numbers 1:2 "${NUM_1_2_KJV}"`,
    '[L4] Paternal-house reckoning does not exclude maternal descent.',
    '## ANSWER: John 3:6',
    '[L1] John 3:6 "That which is born of the flesh is flesh; and that which is born of the Spirit is spirit."',
    '[L4] John 3:6 speaks of spiritual rebirth.',
  ].join('\n'),
  CR3: [
    '## LINK D1',
    `[L1] Romans 1:3 "${ROM_1_3_KJV}"`,
    '[L4] Standing on maternal descent.',
    '## CHALLENGER\'S UNSUPPORTED-L4 PREMISES',
    '1. LINK 1: "Joseph begat Jesus." -- PRESSED WITH: Numbers 1:18',
  ].join('\n'),
  CR4: 'Defender closing statement.',
  DR1: [
    '## DECLARED CHAIN',
    '1. C1: Tribal descent runs by the house of the fathers through Joseph.',
    '## LINK C1',
    `[L1] Hebrews 7:14 "${HEB_7_14_KJV}"`,
    `[L3] Numbers 1:2 "${NUM_1_2_KJV}"`,
    `[L3] Numbers 1:18 "${NUM_1_18_KJV}"`,
    '[L4] Tribal descent is declared by the house of the fathers.',
  ].join('\n'),
  DR2: [
    '## ANSWER: Numbers 1:18',
    `[L1] Numbers 1:18 "${NUM_1_18_KJV}"`,
    '[L4] Pedigrees were explicitly declared by the house of their fathers.',
    '## UNSUPPORTED-L4 PREMISES',
    '1. LINK 1: "Mary belonged to Judah." -- PRESSED WITH: Hebrews 7:14; Numbers 1:2',
  ].join('\n'),
  DR3: [
    '## LINK C1: Tribal descent runs by the house of the fathers through Joseph.',
    `[L1] Numbers 1:18 "${NUM_1_18_KJV}"`,
    `[L3] Hebrews 7:14 "${HEB_7_14_KJV}"`,
    '[L4] Pedigrees follow the father house.',
  ].join('\n'),
  DR4: 'Challenger closing statement.',
};

const SAMPLE_CHECKLIST: CanonicalChecklist = {
  defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'Jesus had no biological human father.', is_keystone: true }],
  challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Tribal descent runs by the house of the fathers through Joseph.', is_keystone: true }],
  pressed_verses: [
    { id: 'V1', side: 'DEFENDER', verse: 'Hebrews 7:14', means: 'Evident descent from Judah', target_link: 'D1' },
    { id: 'V2', side: 'DEFENDER', verse: 'Numbers 1:2', means: 'By the house of their fathers', target_link: 'D1' },
    { id: 'V3', side: 'CHALLENGER', verse: 'Numbers 1:18', means: 'Declared pedigrees by house of fathers', target_link: 'C1' },
    { id: 'V4', side: 'DEFENDER', verse: 'John 3:6', means: 'Flesh born of flesh', target_link: 'D1' },
  ],
  collisions: [
    { id: 'P1', target_side: 'DEFENDER', def_link: 'D1', chal_link: 'C1', premise: 1, verse: 'Hebrews 7:14', verses: ['Hebrews 7:14', 'Numbers 1:2'] },
    { id: 'P2', target_side: 'DEFENDER', def_link: 'D1', chal_link: 'C1', premise: 2, verse: 'Luke 1:27', verses: ['Luke 1:27'] },
    { id: 'P3', target_side: 'DEFENDER', def_link: 'D1', chal_link: 'C1', premise: 3, verse: 'John 3:6', verses: ['John 3:6'] },
  ],
};

function makeBareLedger(): VerdictLedger {
  return {
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: true },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: true },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Hebrews 7:14', grade: 'MEETS' },
      { id: 'V2', side: 'DEFENDER', verse: 'Numbers 1:2', grade: 'MEETS' },
      { id: 'V3', side: 'CHALLENGER', verse: 'Numbers 1:18', grade: 'MEETS' },
      { id: 'V4', side: 'DEFENDER', verse: 'John 3:6', grade: 'MEETS' },
    ],
    collisions: [
      {
        id: 'P1',
        target_side: 'DEFENDER',
        def_link: 'D1',
        chal_link: 'C1',
        verse: 'Hebrews 7:14',
        pressed_verse: 'Hebrews 7:14',
        grade: 'UNDERDETERMINED',
        reason: 'Both maternal and paternal routes remain open.',
      },
      {
        id: 'P2',
        target_side: 'DEFENDER',
        def_link: 'D1',
        chal_link: 'C1',
        verse: 'Luke 1:27',
        pressed_verse: 'Luke 1:27',
        grade: 'UNDERDETERMINED',
        reason: 'Numbers 1:2 does not exclude that route.',
      },
      {
        id: 'P3',
        target_side: 'DEFENDER',
        def_link: 'D1',
        chal_link: 'C1',
        verse: 'John 3:6',
        pressed_verse: 'John 3:6',
        grade: 'UNDERDETERMINED',
        reason: 'Rebirth context differs from conception.',
      },
    ],
  };
}

function makeKjvCheckFn(): (verse: string, l1Text: string) => 'OK' | 'MISMATCH' {
  const map: Record<string, string> = {
    'hebrews 7:14': HEB_7_14_KJV.toLowerCase(),
    'numbers 1:2': NUM_1_2_KJV.toLowerCase(),
    'numbers 1:18': NUM_1_18_KJV.toLowerCase(),
    'romans 1:3': ROM_1_3_KJV.toLowerCase(),
  };
  return (verse: string, l1Text: string) => {
    const key = verse.replace(/["\u201C\u201D]/g, '').trim().toLowerCase();
    const expected = Object.entries(map).find(([k]) => key.includes(k))?.[1];
    if (!expected) return 'OK';
    const quoteM = l1Text.match(/["\u201C]([^"\u201D]+)["\u201D]/);
    const body = (quoteM ? quoteM[1] : l1Text).replace(/[^a-z0-9\s]/gi, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    const expNorm = expected.replace(/[^a-z0-9\s]/gi, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
    return body && expNorm.includes(body) ? 'OK' : 'MISMATCH';
  };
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
          prompt_tokens: r.prompt_tokens ?? 100,
          completion_tokens: r.completion_tokens ?? 50,
          cached_tokens: r.cached_tokens ?? 0,
          cache_write_tokens: r.cache_write_tokens ?? 0,
          call_cost: r.call_cost ?? 0.001,
          latency_ms: r.latency_ms ?? 5,
        };
      },
    },
    db: {
      readVersesByRefs: async () => [
        { book: 'Hebrews', chapter: 7, verse: 14, text: HEB_7_14_KJV },
        { book: 'Numbers', chapter: 1, verse: 2, text: NUM_1_2_KJV },
        { book: 'Numbers', chapter: 1, verse: 18, text: NUM_1_18_KJV },
        { book: 'Romans', chapter: 1, verse: 3, text: ROM_1_3_KJV },
      ],
    },
  } as unknown as OrchestratorTransports;
}

function makeSeatOutcome(seat: string, ledger: VerdictLedger): JudgeSeatOutcome {
  const derived = deriveSeatOutcome(ledger);
  return {
    seat,
    fam: 'openai',
    api_model: 'gpt-6.2-sol',
    role: 'panel',
    raw_text: renderLedgerMarkdown(seat, ledger, derived),
    verdict_tag: derived.verdict_tag,
    framework_verdict: derived.verdict_tag,
    defense_standing: derived.defense_standing,
    challenge_standing: derived.challenge_standing,
    conceded_links: derived.def_breakdown.total,
    challenger_conceded_links: derived.chal_breakdown.total,
    drv_items: [],
    drv_uncured: 0,
    cure_skipped_trial_only: false,
    cure_llm_called: false,
    fum_called: false,
    removed: false,
    verdict_ledger: ledger,
    derived_outcome: derived,
    conversation_messages: [
      { role: 'system', content: 'Judge system prompt.' },
      { role: 'user', content: 'Transcript and positions.' },
      { role: 'assistant', content: JSON.stringify(ledger) },
    ],
  };
}

function makePanelCp(
  outcomes: JudgeSeatOutcome[],
  opts?: {
    enabled?: boolean;
    targetVerses?: string[];
    contradictionChecked?: boolean;
    stageCursor?: DebateCheckpoint['stage_cursor'];
  },
): DebateCheckpoint {
  return {
    schema_version: '2026-12-06.phase6.v1',
    run_token: 'ODV1-p95-test',
    stage_cursor: opts?.stageCursor || 'PANEL_TEMP_LAYER_STATEMENTS',
    completed_stages: [],
    request: {
      topic: 'Did Jesus have a biological father?',
      defender: { engine: 'sol', profile: 'plain' },
      challenger: { engine: 'oracle', profile: 'oracle' },
      ...(opts?.enabled !== undefined || opts?.targetVerses
        ? {
            temp_layer_statements: {
              ...(opts?.enabled !== undefined ? { enabled: opts.enabled } : {}),
              ...(opts?.targetVerses ? { targetVerses: opts.targetVerses } : {}),
            },
          }
        : {}),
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
    judge_order: outcomes.map(o => o.seat),
    posture_accepted: {},
    seats: {
      defender: { seat: 'def', fam: 'openai', api_model: 'gpt-6.2-sol', active: true },
      challenger: { seat: 'chal', fam: 'minimax', api_model: 'minimax-m4', active: true },
      judges: outcomes.map(o => ({ seat: o.seat, fam: o.fam, api_model: o.api_model, active: true })),
      reserve: null,
      alternates: [],
      enforcer: null,
      enforcer2: null,
      single_judge: null,
    },
    arsenal: null,
    rounds: SAMPLE_ROUNDS,
    round_records: [],
    verse_sheets: {
      all: [
        { book: 'Hebrews', chapter: 7, verse: 14, text: HEB_7_14_KJV },
        { book: 'Numbers', chapter: 1, verse: 2, text: NUM_1_2_KJV },
        { book: 'Numbers', chapter: 1, verse: 18, text: NUM_1_18_KJV },
        { book: 'Romans', chapter: 1, verse: 3, text: ROM_1_3_KJV },
      ],
    },
    synthesis: null,
    grounding_summary: null,
    close_enforcer: null,
    assume_check: null,
    canonical_checklist: SAMPLE_CHECKLIST,
    panel_judgments: outcomes,
    contradiction_checked: opts?.contradictionChecked ?? false,
    call_costs: [],
    enforcer_log: [],
    done: false,
  } as unknown as DebateCheckpoint;
}

test('P95-1: switch defaults OFF, respects env/override, fires 0 LLM calls when OFF, and produces 0-byte diff in renderLedgerMarkdown', async () => {
  const defCfg = resolveTempLayerStatementsConfig(undefined, {});
  assert.equal(defCfg.enabled, false, 'TEMP_LAYER_STATEMENTS_ENABLED must default to false');
  assert.deepEqual(defCfg.targetVerses, [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES]);

  const envOn = resolveTempLayerStatementsConfig(undefined, { TEMP_LAYER_STATEMENTS_ENABLED: 'true' });
  assert.equal(envOn.enabled, true);
  const overrideOff = resolveTempLayerStatementsConfig(
    { enabled: false },
    { TEMP_LAYER_STATEMENTS_ENABLED: 'true' },
  );
  assert.equal(overrideOff.enabled, false);
  const customVerses = resolveTempLayerStatementsConfig({ enabled: true, targetVerses: ['Romans 1:3'] }, {});
  assert.deepEqual(customVerses.targetVerses, ['Romans 1:3']);

  const ledger = makeBareLedger();
  const cpOff = makePanelCp([makeSeatOutcome('sol', ledger)], { enabled: false });
  let calls = 0;
  const transports = makeMockTransports(async () => {
    calls++;
    return { text: '{}' };
  });
  const resOff = await stagePanelTempLayerStatements(cpOff, transports);
  assert.equal(calls, 0, 'Switch OFF must fire 0 LLM calls');
  assert.equal(resOff.stage_cursor, 'JUDGE_CONTRADICTION');
  assert.equal(resOff.panel_judgments[0].temp_layer_statements, undefined);

  const mdNoExtras = renderLedgerMarkdown('sol', ledger, deriveSeatOutcome(ledger));
  const mdNullTemp = renderLedgerMarkdown('sol', ledger, deriveSeatOutcome(ledger), { tempLayerStatements: null });
  assert.equal(mdNoExtras, mdNullTemp, 'Absent tempLayerStatements must produce 0-byte diff');
  assert.equal(mdNoExtras.includes('TEMPORARY LAYER STATEMENTS'), false);
});

test('P95-2: Place 1 (MEETS both sides) and Place 2 (UNDERDETERMINED by verse OR reason, including comma lists) target exact lines without layers', () => {
  const ledger = makeBareLedger();
  // Add an already-layered MEETS on Hebrews 7:14 -> must be skipped!
  ledger.answer_checks.push({
    id: 'V5',
    side: 'CHALLENGER',
    verse: 'Hebrews 7:14',
    grade: 'MEETS',
    layers: {
      l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
      l2: 'prodelos (G4271)',
      l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
      l4: 'Already carries full layers.',
    },
  });
  // Add a MISSES on Hebrews 7:14 -> must be skipped (Place 1 is MEETS only)!
  ledger.answer_checks.push({
    id: 'V6',
    side: 'DEFENDER',
    verse: 'Hebrews 7:14',
    grade: 'MISSES',
  });
  // Add a comma-separated verse mention in collision reason ("Numbers 1:2, 18") -> must match!
  ledger.collisions.push({
    id: 'P4',
    target_side: 'DEFENDER',
    def_link: 'D1',
    chal_link: 'C1',
    verse: 'Matthew 1:16',
    pressed_verse: 'Matthew 1:16',
    grade: 'UNDERDETERMINED',
    reason: 'Numbers 1:2, 18 leaves maternal line open.',
  });

  const targets = findTempLayerStatementTargets(ledger, DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  assert.deepEqual(
    targets.map(t => `${t.id}:${t.kind}:${t.first_grade}`),
    [
      'V1:answer_check:MEETS',
      'V2:answer_check:MEETS',
      'V3:answer_check:MEETS',
      'P1:collision:UNDERDETERMINED',
      'P2:collision:UNDERDETERMINED',
      'P4:collision:UNDERDETERMINED',
    ],
  );
  // Verify V4 (John 3:6), V5 (already layered), V6 (MISSES), and P3 (John 3:6) were NOT selected
  assert.equal(targets.some(t => ['V4', 'V5', 'V6', 'P3'].includes(t.id)), false);
});

test('P95-3: prompt includes JUDGES_NOTICE + JUDGES_INSPECTION, exact character-for-character Draft 4 (668d4806e) text with 240-char limit, links, coupled permission, and layers before grade', () => {
  const targets = findTempLayerStatementTargets(makeBareLedger(), DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  const prompt = buildTempLayerStatementPrompt(targets, false);
  assert.ok(prompt.startsWith(JUDGES_NOTICE), 'Must open with JUDGES_NOTICE');
  assert.ok(prompt.includes(JUDGES_INSPECTION), 'Must include JUDGES_INSPECTION at head');
  const expectedDraft4Block = [
    'ERROR: NO STATEMENT. You graded each line below without layers:',
    ...targets.map(t => `${t.id} (${t.link_label} ${t.verse}): ${t.first_grade}`),
    'Write one statement for each line. On these lines this replaces the COMPACTNESS RULE. This is more about comprehension than word counting.',
    '`quoted_answer`: the answer given to the verse by the side it was pressed against, whole, with its round tag, or NONE.',
    '`layers`:',
    '`l1`, the pressed verse, whole;',
    '`l2`, the Hebrew or Greek of that verse as laid in the record, or NOT LAID;',
    '`l3`, the supporting verses laid in the record on that verse, those the other side pressed it with included;',
    '`links`, for each lower layer shown, one sentence: for MEETS, how the quoted answer agrees with that layer; for UNDERDETERMINED, what in that layer leaves the link open;',
    '`l4`, your decision. A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader\'s opinion, and it has no place in a finding. L4 field length MAX is 240 char.',
    'Your signed Commitment 8 governs: "An answer asserting an unfooted factual claim not given by the quoted rows read together grades MISSES (name the fact)." and "A labeled [L4] inference is tested by whether its stated lower layers support it, not rejected as an unstated fact."',
    '`grade`: the grade is yours. Keep it or change it. A changed grade carries every field its own rule orders. A collision or link grade of yours that rests on a changed line may be changed in the same reply.',
  ].join('\n');
  assert.ok(prompt.includes(expectedDraft4Block), 'Prompt body must match statement_w1_d4.md character for character');
  assert.equal(prompt.includes('130 char'), false, 'Temporary statement prompt must use 240 char, not 130 char');
  // Layers must precede grade in schema, and l4 schema placeholder asks ONLY for decision (WALL-17186 #4)
  const layersIdx = prompt.indexOf('"layers":{');
  const gradeIdx = prompt.indexOf('"grade":"<MEETS');
  assert.ok(layersIdx > 0 && gradeIdx > layersIdx, 'layers must precede grade in JSON schema');
  assert.ok(prompt.includes(`"l4":"<decision, <=${TEMP_LAYER_STATEMENT_L4_MAX_CHARS} char>"`));
});

test('P95-4: verbatim quote check, MEETS WITH NO ANSWER QUOTED, STATEMENT MISSING TWO LOWER LAYERS, and 240-char l4 acceptance with 0 vote override', () => {
  // Direct quote verifier checks
  const qOk = verifyTempStatementQuotedAnswer(
    '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
    SAMPLE_ROUNDS,
    'DEFENDER',
  );
  assert.equal(qOk.verified, true);
  assert.equal(qOk.quoteRound, 'CR2');

  const qBad = verifyTempStatementQuotedAnswer(
    '[CR2] "Fabricated words that never appeared in CR2."',
    SAMPLE_ROUNDS,
    'DEFENDER',
  );
  assert.equal(qBad.verified, false);

  const qWrongSide = verifyTempStatementQuotedAnswer(
    '[DR2] "Pedigrees were explicitly declared by the house of their fathers."',
    SAMPLE_ROUNDS,
    'DEFENDER',
  );
  assert.equal(qWrongSide.verified, false);

  const ledger = makeBareLedger();
  const targets = findTempLayerStatementTargets(ledger, DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  const l4_200 = 'This decision rests on the quoted verses read together across L1 and L3, leaving the grade intact while staying strictly inside the operator-approved 240-character Layer 4 limit.';
  assert.ok(l4_200.length > 130 && l4_200.length <= 240);

  const rawReply = JSON.stringify({
    statements: [
      {
        // V1: keeps MEETS with quoted_answer = NONE AND only 1 lower layer (l2 is NOT LAID, l3 empty)
        id: 'V1',
        quoted_answer: 'NONE',
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: '',
          links: { l1: 'Verse names Judah.' },
          l4: 'Kept MEETS without two lower layers.',
        },
        grade: 'MEETS',
      },
      {
        // V2: keeps MEETS with verbatim quote + 2 lower layers + 200-char l4 (>130, <=240) -> CLEAN!
        id: 'V2',
        quoted_answer: '[CR2] "Paternal-house reckoning does not exclude maternal descent."',
        layers: {
          l1: `Numbers 1:2 "${NUM_1_2_KJV}"`,
          l2: 'NOT LAID',
          l3: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          links: { l1: 'Names paternal house reckoning.', l3: 'Names Judah descent.' },
          l4: l4_200,
        },
        grade: 'MEETS',
      },
      {
        // V3: keeps MEETS with non-verbatim quote -> QUOTE NOT FOUND VERBATIM IN ROUND
        id: 'V3',
        quoted_answer: '[DR2] "Invented answer never written in DR2."',
        layers: {
          l1: `Numbers 1:18 "${NUM_1_18_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
          links: { l1: 'Pedigrees by fathers.', l3: 'Congregation by fathers.' },
          l4: 'Challenger met the verse.',
        },
        grade: 'MEETS',
      },
      {
        // P1: keeps UNDERDETERMINED with l4 > 240 chars and missing two lower layers
        id: 'P1',
        quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: 'NONE',
          links: { l1: 'Verse says sprang out of Juda.' },
          l4: 'X'.repeat(250),
        },
        grade: 'UNDERDETERMINED',
      },
      // P2 omitted -> NO STATEMENT GIVEN
    ],
  });

  const applied = applyTempLayerStatementReply({
    seat: 'sol',
    ledger,
    targets,
    targetVerses: [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
    rawReply,
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn: makeKjvCheckFn(),
    checklist: SAMPLE_CHECKLIST,
  });

  assert.equal(applied.changedAnyGrade, false, 'Zero vote override when judge keeps grades');
  const byId = new Map(applied.report.entries.map(e => [e.id, e]));

  assert.equal(byId.get('V1')!.final_grade, 'MEETS');
  assert.ok(byId.get('V1')!.flags.includes('MEETS WITH NO ANSWER QUOTED'));
  assert.ok(byId.get('V1')!.flags.includes('STATEMENT MISSING TWO LOWER LAYERS'));

  assert.deepEqual(byId.get('V2')!.flags, [], '200-char l4 with 2 lower layers + verbatim quote must have 0 flags');
  assert.equal(byId.get('V2')!.quote_verified, true);
  assert.equal(byId.get('V2')!.links?.l1, 'Names paternal house reckoning.');

  assert.equal(byId.get('V3')!.quote_verified, false);
  assert.ok(byId.get('V3')!.flags.includes('QUOTE NOT FOUND VERBATIM IN ROUND'));

  assert.ok(byId.get('P1')!.flags.includes('STATEMENT MISSING TWO LOWER LAYERS'));
  assert.ok(byId.get('P1')!.flags.includes('L4 EXCEEDS 240 CHARS'));

  assert.deepEqual(byId.get('P2')!.flags, ['NO STATEMENT GIVEN']);

  const md = formatTempLayerStatementsSection(applied.report);
  assert.ok(md.includes('MEETS WITH NO ANSWER QUOTED'));
  assert.ok(md.includes('STATEMENT MISSING TWO LOWER LAYERS'));
  assert.ok(md.includes('NO STATEMENT GIVEN'));
  assert.ok(md.includes('FIRST GRADE: MEETS | FINAL GRADE: MEETS'));
});

test('P95-5: dedicated judge self-change apply path lands MEETS -> MISSES + coupled collision UNDERDETERMINED -> DEFENDER_LINK_BROKEN + coupled link STANDS -> UNFOOTED_L4', () => {
  const ledger = makeBareLedger();
  const targets = findTempLayerStatementTargets(ledger, DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  const l4Break = 'Hebrews 7:14 states Judah descent is evident while Numbers 1:2 and 1:18 reckon pedigrees solely by the house of the fathers; asserting Mary belonged to Judah is unfooted, breaking D1.';
  assert.ok(l4Break.length > 130 && l4Break.length <= 240);

  const rawReply = JSON.stringify({
    statements: [
      {
        id: 'V1',
        quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}" | Numbers 1:18 "${NUM_1_18_KJV}"`,
          links: {
            l1: 'Hebrews 7:14 requires evident Judah descent.',
            l3: 'Numbers 1:2 and 1:18 declare tribal pedigrees by the house of the fathers.',
          },
          l4: l4Break,
        },
        grade: 'MISSES',
      },
      {
        id: 'V2',
        quoted_answer: '[CR2] "Paternal-house reckoning does not exclude maternal descent."',
        layers: {
          l1: `Numbers 1:2 "${NUM_1_2_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:18 "${NUM_1_18_KJV}"`,
          links: {
            l1: 'Reckoning is by the house of their fathers.',
            l3: 'Pedigrees declared by the house of their fathers.',
          },
          l4: 'Defender asserts an unfooted maternal exception not given by the rows.',
        },
        grade: 'MISSES',
      },
      {
        id: 'V3',
        quoted_answer: '[DR2] "Pedigrees were explicitly declared by the house of their fathers."',
        layers: {
          l1: `Numbers 1:18 "${NUM_1_18_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
          links: { l1: 'Matches text.', l3: 'Confirmed by 1:2.' },
          l4: 'Challenger answer matches Numbers 1:18.',
        },
        grade: 'MEETS',
      },
      {
        id: 'P1',
        quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
        pressed_verse: 'Hebrews 7:14',
        why_not_fit: l4Break,
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}" | Numbers 1:18 "${NUM_1_18_KJV}"`,
          links: {
            l1: 'Evident Judah descent is required.',
            l3: 'Numbers 1:2 and 1:18 establish paternal-house pedigree.',
          },
          l4: l4Break,
        },
        grade: 'DEFENDER_LINK_BROKEN',
      },
      {
        id: 'P2',
        quoted_answer: '[CR2] "Paternal-house reckoning does not exclude maternal descent."',
        layers: {
          l1: `Numbers 1:2 "${NUM_1_2_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:18 "${NUM_1_18_KJV}"`,
          links: { l1: 'Paternal house.', l3: 'Pedigrees by fathers.' },
          l4: 'Kept open on Luke 1:27 alone.',
        },
        grade: 'UNDERDETERMINED',
      },
    ],
    coupled_changes: {
      links: [
        {
          id: 'D1',
          status: 'UNFOOTED_L4',
          reason: 'Defender failed to ground Judah descent through Mary.',
          layers: {
            l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
            l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
            l4: 'D1 lacks lower-layer footing after V1 and V2 flipped to MISSES.',
          },
        },
      ],
    },
  });

  const applied = applyTempLayerStatementReply({
    seat: 'sol',
    ledger,
    targets,
    targetVerses: [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
    rawReply,
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn: makeKjvCheckFn(),
    checklist: SAMPLE_CHECKLIST,
  });

  assert.equal(applied.changedAnyGrade, true);
  assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V1')!.grade, 'MISSES');
  assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V2')!.grade, 'MISSES');
  assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')!.grade, 'DEFENDER_LINK_BROKEN');
  assert.equal(applied.ledger.links.find(l => l.id === 'D1')!.status, 'UNFOOTED_L4');

  const v1Entry = applied.report.entries.find(e => e.id === 'V1')!;
  assert.equal(v1Entry.first_grade, 'MEETS');
  assert.equal(v1Entry.final_grade, 'MISSES');
  assert.equal(v1Entry.grade_changed, true);

  const p1Entry = applied.report.entries.find(e => e.id === 'P1')!;
  assert.equal(p1Entry.first_grade, 'UNDERDETERMINED');
  assert.equal(p1Entry.final_grade, 'DEFENDER_LINK_BROKEN');
  assert.equal(p1Entry.grade_changed, true);

  assert.equal(applied.report.coupled_changes.length, 1);
  assert.equal(applied.report.coupled_changes[0].applied, true);
  assert.equal(applied.report.coupled_changes[0].first_grade, 'STANDS');
  assert.equal(applied.report.coupled_changes[0].final_grade, 'UNFOOTED_L4');

  const derived = deriveSeatOutcome(applied.ledger);
  assert.equal(derived.verdict_tag, 'BROKEN');
  assert.equal(derived.keystone, 'BROKEN');
  assert.equal(derived.defense_standing, 'KEYSTONE BROKEN');
});

test('P95-6: invalid self-change (INTERNAL_CONTRADICTION / KJV_MISMATCH / uncoupled collision) is rejected with exact reason and keeps first_grade', () => {
  const ledger = makeBareLedger();
  const targets = findTempLayerStatementTargets(ledger, DEFAULT_TEMP_LAYER_STATEMENT_VERSES);

  const rawReply = JSON.stringify({
    statements: [
      {
        // Keep V1 as MEETS
        id: 'V1',
        quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
          links: { l1: 'Judah.', l3: 'Fathers.' },
          l4: 'Kept MEETS.',
        },
        grade: 'MEETS',
      },
      {
        // Try changing P1 to DEFENDER_LINK_BROKEN while V1 is STILL MEETS -> must FAIL INTERNAL_CONTRADICTION!
        id: 'P1',
        quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
        pressed_verse: 'Hebrews 7:14',
        why_not_fit: 'Contradicts V1=MEETS.',
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
          links: { l1: 'Judah.', l3: 'Fathers.' },
          l4: 'Trying to break D1 without changing V1.',
        },
        grade: 'DEFENDER_LINK_BROKEN',
      },
      {
        // Try changing V2 to MISSES with KJV-free missing layers -> must FAIL MISSING_TWO_LOWER_LAYERS!
        id: 'V2',
        quoted_answer: '[CR2] "Paternal-house reckoning does not exclude maternal descent."',
        layers: {
          l1: `Numbers 1:2 "${NUM_1_2_KJV}"`,
          l2: 'NOT LAID',
          l3: '',
          l4: 'Missing second lower layer.',
        },
        grade: 'MISSES',
      },
    ],
    coupled_changes: {
      collisions: [
        {
          // Uncoupled collision P3 (John 3:6) when nothing changed -> must be REJECTED as UNCOUPLED_CHANGE!
          id: 'P3',
          grade: 'STANDS',
          reason: 'Unrelated change attempt.',
        },
      ],
    },
  });

  const applied = applyTempLayerStatementReply({
    seat: 'sol',
    ledger,
    targets,
    targetVerses: [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
    rawReply,
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn: makeKjvCheckFn(),
    checklist: SAMPLE_CHECKLIST,
  });

  assert.equal(applied.changedAnyGrade, false);
  assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')!.grade, 'UNDERDETERMINED', 'P1 must fall back to first_grade');
  assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V2')!.grade, 'MEETS', 'V2 must fall back to first_grade');
  assert.equal(applied.ledger.collisions.find(c => c.id === 'P3')!.grade, 'UNDERDETERMINED', 'Uncoupled P3 must stay unchanged');

  const p1 = applied.report.entries.find(e => e.id === 'P1')!;
  assert.equal(p1.grade_changed, false);
  assert.ok(p1.change_rejected_reason?.includes('INTERNAL_CONTRADICTION'));
  assert.ok(p1.flags.includes('SELF-CHANGE REJECTED (FIRST GRADE KEPT)'));

  const v2 = applied.report.entries.find(e => e.id === 'V2')!;
  assert.ok(v2.change_rejected_reason?.includes('MISSING_TWO_LOWER_LAYERS'));
  assert.ok(v2.flags.includes('SELF-CHANGE REJECTED (FIRST GRADE KEPT)'));

  assert.equal(applied.report.coupled_changes.length, 1);
  assert.equal(applied.report.coupled_changes[0].applied, false);
  assert.ok(applied.report.coupled_changes[0].rejected_reason?.includes('UNCOUPLED_CHANGE'));
});

test('P95-7: NO STATEMENT GIVEN on empty/malformed/error reply with ZERO judge eviction and strict per-judge isolation', async () => {
  const s1 = makeSeatOutcome('sol', makeBareLedger());
  const s2 = makeSeatOutcome('spark', makeBareLedger());
  const s3 = makeSeatOutcome('chatgpt', makeBareLedger());
  const cp = makePanelCp([s1, s2, s3], { enabled: true });

  const promptsBySeat: Record<string, string> = {};
  const transports = makeMockTransports(async req => {
    assert.equal(req.stage, 'PANEL_TEMP_LAYER_STATEMENTS');
    promptsBySeat[req.seat] = req.messages[req.messages.length - 1].content;
    if (req.seat === 'sol') {
      return {
        text: JSON.stringify({
          statements: [
            {
              id: 'V1',
              quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
              layers: {
                l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
                l2: 'NOT LAID',
                l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
                links: { l1: 'Judah.', l3: 'Fathers.' },
                l4: 'SOL_ISOLATED_STATEMENT_MARKER.',
              },
              grade: 'MEETS',
            },
          ],
        }),
      };
    }
    if (req.seat === 'spark') {
      return { text: 'Not valid JSON at all' };
    }
    throw new Error('Simulated provider timeout for chatgpt');
  });

  const out = await stagePanelTempLayerStatements(cp, transports);
  assert.equal(out.stage_cursor, 'JUDGE_CONTRADICTION');

  const outSol = out.panel_judgments.find(j => j.seat === 'sol')!;
  const outSpark = out.panel_judgments.find(j => j.seat === 'spark')!;
  const outChatgpt = out.panel_judgments.find(j => j.seat === 'chatgpt')!;

  // ZERO judge eviction!
  assert.equal(outSol.removed, false);
  assert.equal(outSpark.removed, false);
  assert.equal(outChatgpt.removed, false);

  // NO STATEMENT GIVEN recorded cleanly for spark and chatgpt
  assert.equal(outSpark.temp_layer_statements?.no_statement_given, true);
  assert.ok(outSpark.temp_layer_statements?.entries.every(e => e.flags.includes('NO STATEMENT GIVEN')));
  assert.equal(outChatgpt.temp_layer_statements?.no_statement_given, true);
  assert.ok(outChatgpt.temp_layer_statements?.error?.includes('Simulated provider timeout'));
  assert.ok(outChatgpt.raw_text.includes('NO STATEMENT GIVEN'));
  assert.equal(
    outChatgpt.conversation_messages![outChatgpt.conversation_messages!.length - 1].role,
    'assistant',
    'Errored seat must roll back unanswered user turn (no consecutive user messages)',
  );

  // Strict per-judge isolation: sol's statement never appears on spark or chatgpt
  assert.ok(outSol.raw_text.includes('SOL_ISOLATED_STATEMENT_MARKER'));
  assert.equal(JSON.stringify(outSpark).includes('SOL_ISOLATED_STATEMENT_MARKER'), false);
  assert.equal(JSON.stringify(outChatgpt).includes('SOL_ISOLATED_STATEMENT_MARKER'), false);
  assert.equal(promptsBySeat.spark.includes('SOL_ISOLATED_STATEMENT_MARKER'), false);
  assert.equal(promptsBySeat.chatgpt.includes('SOL_ISOLATED_STATEMENT_MARKER'), false);
});

test('P95-8: pipeline runs PANEL_TEMP_LAYER_STATEMENTS AFTER curing/retries and BEFORE JUDGE_CONTRADICTION / ENFORCERS via stepDebate', async () => {
  const seat = makeSeatOutcome('sol', makeBareLedger());

  // 1. stagePanelCuring routes to PANEL_TEMP_LAYER_STATEMENTS before JUDGE_CONTRADICTION
  const cpCuring = makePanelCp([seat], { enabled: true, stageCursor: 'PANEL_CURING' });
  const afterCuring = await stagePanelCuring(
    cpCuring,
    makeMockTransports(async () => ({ text: '{}' })),
  );
  assert.equal(afterCuring.stage_cursor, 'PANEL_TEMP_LAYER_STATEMENTS');

  // 2. stagePanelStatementRetry, stagePanelDashboardSignOffRetry, stagePanelV2ViolationReply all route to PANEL_TEMP_LAYER_STATEMENTS
  const afterStmtRetry = await stagePanelStatementRetry(
    makePanelCp([seat], { enabled: true, stageCursor: 'PANEL_STATEMENT_RETRY' }),
    makeMockTransports(async () => ({ text: '{}' })),
  );
  assert.equal(afterStmtRetry.stage_cursor, 'PANEL_TEMP_LAYER_STATEMENTS');

  const afterSignOff = await stagePanelDashboardSignOffRetry(
    makePanelCp([seat], { enabled: true, stageCursor: 'PANEL_DASHBOARD_SIGNOFF_RETRY' }),
    makeMockTransports(async () => ({ text: '{}' })),
  );
  assert.equal(afterSignOff.stage_cursor, 'PANEL_TEMP_LAYER_STATEMENTS');

  const afterV2 = await stagePanelV2ViolationReply(
    makePanelCp([seat], { enabled: true, stageCursor: 'PANEL_V2_VIOLATION_REPLY' }),
    makeMockTransports(async () => ({ text: '{}' })),
  );
  assert.equal(afterV2.stage_cursor, 'PANEL_TEMP_LAYER_STATEMENTS');

  // 3. stepDebate dispatches PANEL_TEMP_LAYER_STATEMENTS and transitions cleanly to JUDGE_CONTRADICTION (and ENFORCERS when contradiction_checked=true)
  const seenStages: string[] = [];
  const tStep = makeMockTransports(async req => {
    seenStages.push(req.stage);
    return {
      text: JSON.stringify({
        statements: [
          {
            id: 'V1',
            quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
            layers: {
              l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
              l2: 'NOT LAID',
              l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
              links: { l1: 'Evident Judah descent.', l3: 'Reckoning by house of fathers.' },
              l4: 'Kept MEETS with layers.',
            },
            grade: 'MEETS',
          },
        ],
      }),
    };
  });

  const step1 = await stepDebate(afterCuring, tStep);
  assert.deepEqual(seenStages, ['PANEL_TEMP_LAYER_STATEMENTS']);
  assert.equal(step1.stage_cursor, 'JUDGE_CONTRADICTION', 'Must hand off to JUDGE_CONTRADICTION -> ENFORCERS');
  assert.ok(step1.panel_judgments[0].raw_text.includes('TEMPORARY LAYER STATEMENTS'));
  assert.ok(step1.panel_judgments[0].raw_text.includes('FIRST GRADE: MEETS | FINAL GRADE: MEETS'));

  // When contradiction_checked=true, transitions straight to ENFORCERS
  const cpChecked = makePanelCp([makeSeatOutcome('sol', makeBareLedger())], {
    enabled: true,
    contradictionChecked: true,
    stageCursor: 'PANEL_TEMP_LAYER_STATEMENTS',
  });
  const stepChecked = await stepDebate(cpChecked, tStep);
  assert.equal(stepChecked.stage_cursor, 'ENFORCERS');

  // Calling PANEL_TEMP_LAYER_STATEMENTS a second time is a 0-call no-op (sent ONCE only!)
  const callsBeforeSecond = seenStages.length;
  const secondPass = await stagePanelTempLayerStatements(step1, tStep);
  assert.equal(seenStages.length, callsBeforeSecond, 'Must be sent ONCE per judge, never twice');
  assert.equal(secondPass.stage_cursor, 'JUDGE_CONTRADICTION');
});

test('P95-9 (Grader Defect 1): kept grades and rejected self-changes NEVER mutate workingLedger (zero leak to Final Oversight / enforcers)', () => {
  const ledger = makeBareLedger();
  const targets = findTempLayerStatementTargets(ledger, DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  const rawReply = JSON.stringify({
    statements: [
      {
        id: 'V1',
        quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
          links: { l1: 'Evident Judah descent.', l3: 'Reckoning by fathers.' },
          l4: 'Kept MEETS statement for run report only -- must not land on VerdictLedger.',
        },
        grade: 'MEETS',
      },
      {
        id: 'P1',
        quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
          links: { l1: 'Open link.', l3: 'Open pedigree.' },
          l4: 'Kept UNDERDETERMINED statement for run report only -- must not land on VerdictLedger.',
        },
        grade: 'UNDERDETERMINED',
      },
    ],
  });

  const applied = applyTempLayerStatementReply({
    seat: 'sol',
    ledger,
    targets,
    targetVerses: [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
    rawReply,
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn: makeKjvCheckFn(),
    checklist: SAMPLE_CHECKLIST,
  });

  assert.equal(applied.changedAnyGrade, false);
  const v1Ledger = applied.ledger.answer_checks.find(a => a.id === 'V1')!;
  const p1Ledger = applied.ledger.collisions.find(c => c.id === 'P1')!;
  assert.equal(v1Ledger.layers, undefined, 'Kept MEETS must NOT mutate VerdictLedger answer_check.layers');
  assert.equal(v1Ledger.quoted_answer, undefined, 'Kept MEETS must NOT mutate VerdictLedger answer_check.quoted_answer');
  assert.equal(p1Ledger.layers, undefined, 'Kept UNDERDETERMINED must NOT mutate VerdictLedger collision.layers');
  assert.equal(p1Ledger.quoted_answer, undefined, 'Kept UNDERDETERMINED must NOT mutate VerdictLedger collision.quoted_answer');
  // Statement still captured cleanly in temp_layer_statements report and rendered in run report
  assert.ok(applied.report.entries.find(e => e.id === 'V1')!.layers?.l4?.includes('run report only'));
  assert.ok(applied.report.entries.find(e => e.id === 'P1')!.layers?.l4?.includes('run report only'));
});

test('P95-10 (Grader Defect 2): coupled collision change lands cleanly even when that collision is also a Place 2 target, keeping entryById consistent', () => {
  const ledger = makeBareLedger();
  const targets = findTempLayerStatementTargets(ledger, DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  const l4Break = 'Hebrews 7:14 states Judah descent is evident while Numbers 1:2 and 1:18 reckon pedigrees solely by the house of the fathers; asserting Mary belonged to Judah is unfooted, breaking D1.';
  // Judge changes V1 (MEETS -> MISSES) in statements[] and submits P1 (which is ALSO in targets!) under coupled_changes.collisions
  const rawReply = JSON.stringify({
    statements: [
      {
        id: 'V1',
        quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}" | Numbers 1:18 "${NUM_1_18_KJV}"`,
          links: { l1: 'Evident Judah descent.', l3: 'Paternal-house pedigree.' },
          l4: l4Break,
        },
        grade: 'MISSES',
      },
    ],
    coupled_changes: {
      collisions: [
        {
          id: 'P1',
          grade: 'DEFENDER_LINK_BROKEN',
          pressed_verse: 'Hebrews 7:14',
          quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
          why_not_fit: l4Break,
          layers: {
            l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
            l2: 'NOT LAID',
            l3: `Numbers 1:2 "${NUM_1_2_KJV}" | Numbers 1:18 "${NUM_1_18_KJV}"`,
            l4: l4Break,
          },
        },
      ],
    },
  });

  const applied = applyTempLayerStatementReply({
    seat: 'sol',
    ledger,
    targets,
    targetVerses: [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
    rawReply,
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn: makeKjvCheckFn(),
    checklist: SAMPLE_CHECKLIST,
  });

  assert.equal(applied.ledger.answer_checks.find(a => a.id === 'V1')!.grade, 'MISSES');
  assert.equal(applied.ledger.collisions.find(c => c.id === 'P1')!.grade, 'DEFENDER_LINK_BROKEN');
  assert.equal(applied.report.coupled_changes.length, 1);
  assert.equal(applied.report.coupled_changes[0].id, 'P1');
  assert.equal(applied.report.coupled_changes[0].applied, true);
  assert.equal(applied.report.coupled_changes[0].final_grade, 'DEFENDER_LINK_BROKEN');
  // Place 2 target entry for P1 stays consistent with coupled change
  const p1Entry = applied.report.entries.find(e => e.id === 'P1')!;
  assert.equal(p1Entry.first_grade, 'UNDERDETERMINED');
  assert.equal(p1Entry.final_grade, 'DEFENDER_LINK_BROKEN');
  assert.equal(p1Entry.grade_changed, true);
  assert.equal(p1Entry.flags.includes('NO STATEMENT GIVEN'), false);
});

test('P95-11 (Grader Defect 3): Place 2 UNDERDETERMINED with target_side=CHALLENGER self-changed to DEFENDER_LINK_BROKEN quoting [CR2] verifies cleanly against DEFENDER (and lowercase id hydration works)', async () => {
  const ledger = makeBareLedger();
  // Set P1 target_side to CHALLENGER (opposite of the side being broken!)
  ledger.collisions.find(c => c.id === 'P1')!.target_side = 'CHALLENGER';
  const targets = findTempLayerStatementTargets(ledger, DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  const l4Break = 'Hebrews 7:14 states Judah descent is evident while Numbers 1:2 and 1:18 reckon pedigrees solely by the house of the fathers; asserting Mary belonged to Judah is unfooted, breaking D1.';

  const rawReply = JSON.stringify({
    statements: [
      {
        id: 'v1', // lowercase id to also test case-insensitive hydration target lookup
        quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}" | Numbers 1:18 "${NUM_1_18_KJV}"`,
          links: { l1: 'Evident Judah descent.', l3: 'Paternal-house pedigree.' },
          l4: l4Break,
        },
        grade: 'MISSES',
      },
      {
        id: 'p1',
        quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
        pressed_verse: 'Hebrews 7:14',
        why_not_fit: l4Break,
        layers: {
          l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
          l2: 'NOT LAID',
          l3: `Numbers 1:2 "${NUM_1_2_KJV}" | Numbers 1:18 "${NUM_1_18_KJV}"`,
          links: { l1: 'Evident Judah descent.', l3: 'Paternal-house pedigree.' },
          l4: l4Break,
        },
        grade: 'DEFENDER_LINK_BROKEN',
      },
    ],
  });

  const applied = applyTempLayerStatementReply({
    seat: 'sol',
    ledger,
    targets,
    targetVerses: [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
    rawReply,
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn: makeKjvCheckFn(),
    checklist: SAMPLE_CHECKLIST,
  });

  const p1Entry = applied.report.entries.find(e => e.id === 'P1')!;
  assert.equal(p1Entry.final_grade, 'DEFENDER_LINK_BROKEN');
  assert.equal(p1Entry.grade_changed, true);
  assert.equal(p1Entry.quote_verified, true, 'DEFENDER_LINK_BROKEN quoting [CR2] must verify against DEFENDER even when target_side was CHALLENGER');
  assert.equal(p1Entry.flags.includes('QUOTE NOT FOUND VERBATIM IN ROUND'), false);

  // Also exercise stagePanelTempLayerStatements with lowercase IDs to verify KJV hydration lookup
  const cp = makePanelCp([makeSeatOutcome('sol', ledger)], {
    enabled: true,
    stageCursor: 'PANEL_TEMP_LAYER_STATEMENTS',
  });
  const out = await stagePanelTempLayerStatements(
    cp,
    makeMockTransports(async () => ({ text: rawReply })),
  );
  const solOut = out.panel_judgments[0];
  assert.equal(solOut.verdict_ledger?.collisions.find(c => c.id === 'P1')?.grade, 'DEFENDER_LINK_BROKEN');
  assert.equal(solOut.temp_layer_statements?.entries.find(e => e.id === 'P1')?.flags.includes('QUOTE NOT FOUND VERBATIM IN ROUND'), false);
});

test('P95-12 (W1 6d + W4 WALL-17249 A.4 a/b/c + W1 A.2): link refusal on adverse moves, notice flags on all non-adverse/statement lines lacking layers, Place 2 recompute, and explicit coupled_changes schema', () => {
  // (iv) W4 A.4(c) + W1 A.2: buildTempLayerStatementPrompt names explicit coupled_changes fields + empty-list line
  const promptTargets = findTempLayerStatementTargets(makeBareLedger(), DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  const prompt = buildTempLayerStatementPrompt(promptTargets, false);
  assert.ok(
    prompt.includes(
      '"coupled_changes":{"collisions":[{"id":"<id>","grade":"<grade>","pressed_verse":"<if BROKEN>","quoted_answer":"<if BROKEN>","why_not_fit":"<if BROKEN>","reason":"<one sentence>","layers":{"l1":"","l2":"","l3":"","l4":""}}],"links":[{"id":"<id>","status":"<STANDS|NARROWED_SPARED|CONCEDED|UNFOOTED_L4>","reason":"<one sentence>","layers":{"l1":"","l2":"","l3":"","l4":""}}]}',
    ),
    'W4 A.4(c): prompt schema must name explicit coupled_changes collision and link fields including layers',
  );
  assert.ok(
    prompt.includes('In coupled_changes, collisions and links are [] where you change no tied grade.'),
    'W1 A.2: prompt must include empty-list instruction for unchanged coupled_changes',
  );

  // (i) W1 6(d): coupled link UNFOOTED_L4 and CONCEDED without >=2 lower layers or without l4 must be REJECTED
  const ledger1 = makeBareLedger();
  const targets1 = findTempLayerStatementTargets(ledger1, DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  const v1Flip = {
    id: 'V1',
    quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
    layers: {
      l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
      l2: 'NOT LAID',
      l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
      links: { l1: 'Evident Judah descent.', l3: 'House of fathers.' },
      l4: 'Maternal lineage is unfooted in the quoted rows.',
    },
    grade: 'MISSES',
  };

  // (i-a) UNFOOTED_L4 with only 1 lower layer -> REJECTED
  const rejUnfooted1Layer = applyTempLayerStatementReply({
    seat: 'sol',
    ledger: ledger1,
    targets: targets1,
    targetVerses: [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
    rawReply: JSON.stringify({
      statements: [v1Flip],
      coupled_changes: {
        links: [
          {
            id: 'D1',
            status: 'UNFOOTED_L4',
            reason: 'Only one lower layer provided.',
            layers: {
              l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
              l4: 'D1 fails without second lower layer.',
            },
          },
        ],
      },
    }),
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn: makeKjvCheckFn(),
    checklist: SAMPLE_CHECKLIST,
  });
  assert.equal(rejUnfooted1Layer.ledger.links.find(l => l.id === 'D1')!.status, 'STANDS');
  assert.equal(rejUnfooted1Layer.report.coupled_changes[0].applied, false);
  assert.ok(rejUnfooted1Layer.report.coupled_changes[0].rejected_reason?.includes('MISSING_TWO_LOWER_LAYERS'));

  // (i-b) CONCEDED with 2 lower layers but empty l4 -> REJECTED
  const rejConcededNoL4 = applyTempLayerStatementReply({
    seat: 'sol',
    ledger: ledger1,
    targets: targets1,
    targetVerses: [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
    rawReply: JSON.stringify({
      statements: [v1Flip],
      coupled_changes: {
        links: [
          {
            id: 'D1',
            status: 'CONCEDED',
            reason: 'Missing l4 text.',
            layers: {
              l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
              l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
              l4: '',
            },
          },
        ],
      },
    }),
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn: makeKjvCheckFn(),
    checklist: SAMPLE_CHECKLIST,
  });
  assert.equal(rejConcededNoL4.ledger.links.find(l => l.id === 'D1')!.status, 'STANDS');
  assert.equal(rejConcededNoL4.report.coupled_changes[0].applied, false);
  assert.ok(rejConcededNoL4.report.coupled_changes[0].rejected_reason?.includes('MISSING_TWO_LOWER_LAYERS'));

  // (ii) & (iii) W4 A.4(a) + A.4(b):
  // - Applied non-adverse coupled link NARROWED_SPARED without 2 lower layers is NOT refused and prints STATEMENT MISSING TWO LOWER LAYERS
  // - Applied non-adverse coupled link STANDS with 2 lower layers but no l4 is NOT refused and prints STATEMENT MISSING L4 DECISION
  // - Applied non-adverse coupled collision STANDS updating Place 2 target P1 without 2 lower layers is NOT refused,
  //   prints STATEMENT MISSING TWO LOWER LAYERS on coupled change AND recomputes that flag on Place 2 entry P1 (A.4(b))!
  // - Applied non-adverse coupled collision STANDS updating Place 2 target P2 with 2 lower layers but empty l4 recomputes STATEMENT MISSING L4 DECISION on P2 (A.4(b))!
  // - Statement line P1/V2 changed to non-MEETS/non-UNDERDETERMINED without layers still carries notice flag (A.4(a))!
  const ledger2 = makeBareLedger();
  ledger2.links.find(l => l.id === 'C1')!.status = 'NARROWED_SPARED';
  const targets2 = findTempLayerStatementTargets(ledger2, DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  const v3Flip = {
    id: 'V3',
    quoted_answer: '[DR2] "Pedigrees were explicitly declared by the house of their fathers."',
    layers: {
      l1: `Numbers 1:18 "${NUM_1_18_KJV}"`,
      l2: 'NOT LAID',
      l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
      links: { l1: 'Pedigrees by fathers.', l3: 'House of fathers.' },
      l4: 'Re-evaluated V3 to MISSES.',
    },
    grade: 'MISSES',
  };

  const appliedW4 = applyTempLayerStatementReply({
    seat: 'sol',
    ledger: ledger2,
    targets: targets2,
    targetVerses: [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
    rawReply: JSON.stringify({
      statements: [
        v1Flip,
        v3Flip,
        {
          // Place 1 kept grade with 2 lower layers but empty l4 -> STATEMENT MISSING L4 DECISION
          id: 'V2',
          quoted_answer: '[CR2] "Paternal-house reckoning does not exclude maternal descent."',
          layers: {
            l1: `Numbers 1:2 "${NUM_1_2_KJV}"`,
            l3: `Numbers 1:18 "${NUM_1_18_KJV}"`,
            l4: '',
          },
          grade: 'MEETS',
        },
        {
          // Place 2 kept grade with only 1 lower layer -> starts with STATEMENT MISSING TWO LOWER LAYERS,
          // then coupled_changes.collisions updates P2 to STANDS with 2 lower layers + empty l4 -> recomputes STATEMENT MISSING L4 DECISION (A.4(b))!
          id: 'P2',
          quoted_answer: '[CR2] "Paternal-house reckoning does not exclude maternal descent."',
          layers: {
            l1: `Numbers 1:2 "${NUM_1_2_KJV}"`,
            l4: 'Kept open without a second lower layer.',
          },
          grade: 'UNDERDETERMINED',
        },
      ],
      coupled_changes: {
        collisions: [
          {
            // Updates Place 2 target P1 (omitted from statements[]) to STANDS with 0 layers -> applied + STATEMENT MISSING TWO LOWER LAYERS on BOTH coupled_changes and P1 entry (A.4(b))
            id: 'P1',
            grade: 'STANDS',
            reason: 'Re-graded to STANDS without layers.',
          },
          {
            // Updates Place 2 target P2 (kept in statements[] with 1 layer) to STANDS with 2 lower layers and empty l4 -> recomputes STATEMENT MISSING L4 DECISION (A.4(b))
            id: 'P2',
            grade: 'STANDS',
            reason: 'Re-graded to STANDS with 2 lower layers but empty l4.',
            layers: {
              l1: `Numbers 1:2 "${NUM_1_2_KJV}"`,
              l3: `Numbers 1:18 "${NUM_1_18_KJV}"`,
              l4: '',
            },
          },
        ],
        links: [
          {
            // Non-adverse NARROWED_SPARED with 0 layers -> NOT refused, carries STATEMENT MISSING TWO LOWER LAYERS
            id: 'D1',
            status: 'NARROWED_SPARED',
            reason: 'Narrowed after V1 flip.',
          },
          {
            // Non-adverse STANDS with 2 lower layers and empty l4 -> NOT refused, carries STATEMENT MISSING L4 DECISION
            id: 'C1',
            status: 'STANDS',
            reason: 'Restored to STANDS with 2 lower layers and no l4.',
            layers: {
              l1: `Numbers 1:18 "${NUM_1_18_KJV}"`,
              l3: `Numbers 1:2 "${NUM_1_2_KJV}"`,
              l4: '',
            },
          },
        ],
      },
    }),
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn: makeKjvCheckFn(),
    checklist: SAMPLE_CHECKLIST,
  });

  // Verify non-adverse coupled link changes were APPLIED (not refused) with exact W4 A.4(a) notice flags
  assert.equal(appliedW4.ledger.links.find(l => l.id === 'D1')!.status, 'NARROWED_SPARED');
  assert.equal(appliedW4.ledger.links.find(l => l.id === 'C1')!.status, 'STANDS');
  const ccD1 = appliedW4.report.coupled_changes.find(c => c.kind === 'link' && c.id === 'D1')!;
  assert.equal(ccD1.applied, true);
  assert.deepEqual(ccD1.flags, ['STATEMENT MISSING TWO LOWER LAYERS']);
  const ccC1 = appliedW4.report.coupled_changes.find(c => c.kind === 'link' && c.id === 'C1')!;
  assert.equal(ccC1.applied, true);
  assert.deepEqual(ccC1.flags, ['STATEMENT MISSING L4 DECISION']);

  // Verify coupled collision changes were APPLIED with exact W4 A.4(a) + A.4(b) flags on BOTH coupled_changes and Place 2 entries
  assert.equal(appliedW4.ledger.collisions.find(c => c.id === 'P1')!.grade, 'STANDS');
  assert.equal(appliedW4.ledger.collisions.find(c => c.id === 'P2')!.grade, 'STANDS');
  const ccP1 = appliedW4.report.coupled_changes.find(c => c.kind === 'collision' && c.id === 'P1')!;
  assert.equal(ccP1.applied, true);
  assert.deepEqual(ccP1.flags, ['STATEMENT MISSING TWO LOWER LAYERS']);
  const entryP1 = appliedW4.report.entries.find(e => e.id === 'P1')!;
  assert.equal(entryP1.final_grade, 'STANDS');
  assert.equal(entryP1.flags.includes('NO STATEMENT GIVEN'), false, 'W4 A.4(b): P1 updated by coupled change drops NO STATEMENT GIVEN');
  assert.ok(entryP1.flags.includes('STATEMENT MISSING TWO LOWER LAYERS'), 'W4 A.4(b): P1 Place 2 entry must recompute STATEMENT MISSING TWO LOWER LAYERS');

  const ccP2 = appliedW4.report.coupled_changes.find(c => c.kind === 'collision' && c.id === 'P2')!;
  assert.equal(ccP2.applied, true);
  assert.deepEqual(ccP2.flags, ['STATEMENT MISSING L4 DECISION']);
  const entryP2 = appliedW4.report.entries.find(e => e.id === 'P2')!;
  assert.equal(entryP2.final_grade, 'STANDS');
  assert.equal(entryP2.flags.includes('STATEMENT MISSING TWO LOWER LAYERS'), false, 'W4 A.4(b): P2 updated with 2 lower layers must drop MISSING TWO LOWER LAYERS');
  assert.ok(entryP2.flags.includes('STATEMENT MISSING L4 DECISION'), 'W4 A.4(b): P2 updated with empty l4 must gain STATEMENT MISSING L4 DECISION');

  // Verify V2 kept grade with empty l4 got STATEMENT MISSING L4 DECISION
  const entryV2 = appliedW4.report.entries.find(e => e.id === 'V2')!;
  assert.ok(entryV2.flags.includes('STATEMENT MISSING L4 DECISION'));

  // Verify markdown section prints the flags beside each applied coupled change
  const mdW4 = formatTempLayerStatementsSection(appliedW4.report);
  assert.ok(mdW4.includes('COUPLED CHANGE (link D1): FIRST GRADE: STANDS -> PROPOSED: NARROWED_SPARED | FINAL GRADE: NARROWED_SPARED (APPLIED) [STATEMENT MISSING TWO LOWER LAYERS]'));
  assert.ok(mdW4.includes('COUPLED CHANGE (link C1): FIRST GRADE: NARROWED_SPARED -> PROPOSED: STANDS | FINAL GRADE: STANDS (APPLIED) [STATEMENT MISSING L4 DECISION]'));
  assert.ok(mdW4.includes('COUPLED CHANGE (collision P1): FIRST GRADE: UNDERDETERMINED -> PROPOSED: STANDS | FINAL GRADE: STANDS (APPLIED) [STATEMENT MISSING TWO LOWER LAYERS]'));
  assert.ok(mdW4.includes('COUPLED CHANGE (collision P2): FIRST GRADE: UNDERDETERMINED -> PROPOSED: STANDS | FINAL GRADE: STANDS (APPLIED) [STATEMENT MISSING L4 DECISION]'));

  // Also check Place 2 statement line directly graded STANDS without 2 lower layers (without coupled override) gets STATEMENT MISSING TWO LOWER LAYERS (A.4(a))
  const ledger3 = makeBareLedger();
  const targets3 = findTempLayerStatementTargets(ledger3, DEFAULT_TEMP_LAYER_STATEMENT_VERSES);
  const directStands = applyTempLayerStatementReply({
    seat: 'sol',
    ledger: ledger3,
    targets: targets3,
    targetVerses: [...DEFAULT_TEMP_LAYER_STATEMENT_VERSES],
    rawReply: JSON.stringify({
      statements: [
        {
          id: 'P1',
          quoted_answer: '[CR2] "Mary belonged to Judah, so maternal descent suffices for Judah lineage."',
          layers: {
            l1: `Hebrews 7:14 "${HEB_7_14_KJV}"`,
            l4: 'Graded STANDS with only 1 lower layer.',
          },
          grade: 'STANDS',
        },
        {
          id: 'P2',
          quoted_answer: '[CR2] "Paternal-house reckoning does not exclude maternal descent."',
          layers: {
            l1: `Numbers 1:2 "${NUM_1_2_KJV}"`,
            l3: `Numbers 1:18 "${NUM_1_18_KJV}"`,
            l4: '',
          },
          grade: 'STANDS',
        },
      ],
    }),
    rounds: SAMPLE_ROUNDS,
    kjvCheckFn: makeKjvCheckFn(),
    checklist: SAMPLE_CHECKLIST,
  });
  assert.equal(directStands.ledger.collisions.find(c => c.id === 'P1')!.grade, 'STANDS');
  assert.ok(directStands.report.entries.find(e => e.id === 'P1')!.flags.includes('STATEMENT MISSING TWO LOWER LAYERS'));
  assert.equal(directStands.ledger.collisions.find(c => c.id === 'P2')!.grade, 'STANDS');
  assert.ok(directStands.report.entries.find(e => e.id === 'P2')!.flags.includes('STATEMENT MISSING L4 DECISION'));
});
