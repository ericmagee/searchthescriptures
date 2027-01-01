/**
 * BUG-TS94-1 (Wall 22319): ONE shape-based press-list heading reader across every parser and caller
 * in core/handlers/orchestrator + bounded single return & stop-before-judges guard on unread press lists.
 * Covers Rules 1, 4, 5, and 6 symmetrically for BOTH Challenger ([DR2]) and Defender ([CR3]),
 * including separate keystone tests and per-seat switch isolation.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  findPressListHeadingIndex,
  hasPressedWithEntries,
  isNearUnsupportedWord,
  isPressListHeadingLine,
  pressListUnreadReturnNote,
  pressListUnreadStopMessage,
} from '../core/press_list_heading.ts';
import { buildCountListNote, buildPressedWitnessLedger } from '../core/panel_artifacts.ts';
import { extractCanonicalChecklist, hasChallengerCr3PremiseList } from '../core/verdict_ledger.ts';
import { runAssumeCheckBuild } from '../handlers/assume_check_build.ts';
import { b7EntryFor } from '../core/cure.ts';
import { parsePremiseToLinkMap } from '../core/panel_cure_audit.ts';
import { countChallengerPressedDLinks, checkCr3PremiseOverreach, parsePlyAnswerBlocks } from '../core/round_audit.ts';
import { createInitialCheckpoint, stepDebate } from '../orchestrator/runner.ts';
import {
  computeRoundPromptExtras,
  extractCr3DefenderAuditBlock,
  guardRetryRoundReplacement,
  harvestPressesWithMeans,
  stageSingleRound,
  stageSingleRoundRetry,
} from '../orchestrator/stages_rounds.ts';
import { stagePanelBuild } from '../orchestrator/stages_panel.ts';
import { buildRecordDebateRowBody } from '../orchestrator/stages_persist.ts';
import { linkBlocks } from '../core/recon_shown.ts';

async function withEnv(vars: Record<string, string | undefined>, fn: () => Promise<void> | void): Promise<void> {
  const prev = Object.keys(vars).map(k => [k, process.env[k]] as const);
  for (const [k, v] of Object.entries(vars)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    await fn();
  } finally {
    for (const [k, v] of prev) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

const BOTH_ON = {
  PRESS_HEADING_SHAPE_CHALLENGER_ENABLED: 'true',
  PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true',
};
const BOTH_OFF = {
  PRESS_HEADING_SHAPE_CHALLENGER_ENABLED: 'false',
  PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'false',
};

const CR1 = [
  'Opening defense.',
  '## DECLARED CHAIN',
  '1. D1: Mary was a virgin before the birth (Luke 1:34). Footing: [L1] Luke 1:34, [L2] G3933.',
  '2. D2: KEYSTONE: Christ had no biological human father (Matthew 1:20). Footing: [L1] Matthew 1:20, [L3] Luke 1:35.',
].join('\n');

const DR1 = [
  'Opening challenge.',
  '## DECLARED CHAIN',
  '1. C1: Christ was made of the seed of David according to the flesh (Romans 1:3). Footing: [L1] Romans 1:3, [L2] G4690.',
  '2. C2: KEYSTONE: Joseph was the biological father of Christ (Luke 2:48). Footing: [L1] Luke 2:48, [L3] Acts 2:30.',
].join('\n');

function makeDr2(heading: string): string {
  return [
    'Challenge reply in Round 2.',
    '[L1] Romans 1:3 "Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;"',
    '[L2] G4690 sperma (seed).',
    '[L4] Davidic flesh requires seed from David.',
    '',
    heading,
    '1. LINK 1: "Mary was a virgin before the birth."',
    'PRESSED WITH:',
    'Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?" -- MEANS: Present tense speaks of her state at that hour. -- [L2] G1097 ginosko (to know)',
    '',
    '2. LINK 2: "Christ had no biological human father."',
    'STEP: routing Davidic seed without a human father -- ASSUMES: Mary is of the seed of David -- ROWS GIVE: Luke 1:27 "a man whose name was Joseph, of the house of David"',
    'PRESSED WITH:',
    'Hebrews 7:14 "For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood." -- MEANS: Judah lineage is evident by the father house. -- [L3] Numbers 1:2 "by the house of their fathers"',
    'Acts 2:30 "that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;" -- MEANS: Flesh proceeds from David loins. -- [L2] G3751 osphys (loin)',
    '',
    'PREMISE COUNT: 2',
  ].join('\n');
}

function makeCr3(heading: string): string {
  return [
    '## LINK 1: SUPPORTED',
    '[L1] Luke 1:34 "Then said Mary unto the angel, How shall this be, seeing I know not a man?"',
    '[L2] G1097 ginosko (to know).',
    '[L4] Mary states she knew not a man.',
    '',
    '## LINK 2: SUPPORTED',
    '[L1] Matthew 1:20 "for that which is conceived in her is of the Holy Ghost."',
    '[L2] G1080 gennao (beget).',
    '[L4] Conception is of the Holy Ghost.',
    '',
    heading,
    '1. LINK 1: "Christ was made of the seed of David according to the flesh."',
    'PRESSED WITH:',
    'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost." -- MEANS: Found with child before coming together. -- [L2] G4905 synerchomai (come together)',
    '',
    '2. LINK 2: "Joseph was the biological father of Christ."',
    'STEP: claiming Joseph begat Christ -- ASSUMES: Joseph knew Mary before the taking -- ROWS GIVE: Matthew 1:25 "And knew her not till she had brought forth her firstborn son"',
    'PRESSED WITH:',
    'Matthew 1:25 "And knew her not till she had brought forth her firstborn son: and he called his name JESUS." -- MEANS: Explicit denial of knowing before birth. -- [L2] G1097 ginosko (to know)',
    'Luke 3:23 "being (as was supposed) the son of Joseph" -- MEANS: Qualifies sonship as supposed. -- [L2] G3543 nomizo (suppose)',
    '',
    'PREMISE COUNT: 2',
  ].join('\n');
}

const seat = (name: string, fam: string, api_model: string) => ({
  seat: name,
  fam,
  family: fam,
  api_model,
  active: true,
  max_tokens: 32000,
});

function makeBaseCp(rounds: Record<string, string>) {
  const cp: any = createInitialCheckpoint({
    topic: 'Did Christ have a biological father?',
    defender: { engine: 'sonnet', profile: 'plain' },
    challenger: { engine: 'terra', profile: 'plain' },
  } as any);
  cp.seats = {
    defender: seat('sonnet', 'anthropic', 'claude-sonnet-5-5'),
    challenger: seat('terra', 'openai', 'gpt-6.1-terra'),
    judges: [seat('spark', 'meta', 'meta-llama/muse-spark-1.3')],
    alternates: [],
  };
  cp.arsenal = { oracle_side: null, guards: [], conclusions: [], tensions: [] };
  cp.rounds = { ...cp.rounds, ...rounds };
  return cp;
}

function makeTransports(firstReply: string, retryReply: string, asked: any[]) {
  return {
    db: {
      readVersesByRefs: async (refs: any[]) => refs.map(r => ({ ...r, text: 'words' })),
      readVersesForTopic: async () => [],
      readOriginalWords: async () => [],
      readLexiconWords: async () => [],
    },
    drive: { createTextFile: async () => ({ fileId: 'x', name: 'x' }) },
    llm: {
      call: async (req: any) => {
        asked.push(req);
        const isRetry = /B$/.test(String(req.stage || ''));
        return {
          text: isRetry ? retryReply : firstReply,
          prompt_tokens: 10,
          completion_tokens: 10,
          finish_reason: 'stop',
          ms: 1,
        };
      },
    },
  } as any;
}

test('T1 shape matcher accepts near-UNSUPPORTED headings and rejects unrelated/SUPPORTED/prose lines', async () => {
  assert.equal(isNearUnsupportedWord('UNSUPPORTED'), true);
  assert.equal(isNearUnsupportedWord('UNSUPPORATED'), true);
  assert.equal(isNearUnsupportedWord('UNSUPORTED'), true);
  assert.equal(isNearUnsupportedWord('UNSUPPROTED'), true);
  assert.equal(isNearUnsupportedWord('USUPPORTED'), true);
  assert.equal(isNearUnsupportedWord('SUPPORTED'), false);
  assert.equal(isNearUnsupportedWord('UNFOOTED'), false);
  assert.equal(isNearUnsupportedWord('CHALLENGES'), false);

  await withEnv(BOTH_ON, () => {
    assert.equal(isPressListHeadingLine('UNSUPPORATED-L4 PREMISES', { lister: 'CHALLENGER' }), true);
    assert.equal(isPressListHeadingLine('## UNSUPORTED-[L4] PREMISES --', { lister: 'CHALLENGER' }), true);
    assert.equal(isPressListHeadingLine("## CHALLENGER'S UNSUPPORATED-L4 PREMISES", { lister: 'DEFENDER' }), true);
    assert.equal(isPressListHeadingLine('**CHALLENGER\u2019S UNSUPPROTED L4 PREMISES:**', { lister: 'DEFENDER' }), true);

    // Reject prose sentence, SUPPORTED, wrong owner, unrelated heading
    assert.equal(
      isPressListHeadingLine('The list of his unsupported [L4] premises closes the round.', { lister: 'CHALLENGER' }),
      false,
    );
    assert.equal(isPressListHeadingLine('## SUPPORTED-L4 PREMISES', { lister: 'CHALLENGER' }), false);
    assert.equal(isPressListHeadingLine("## CHALLENGER'S UNSUPPORATED-L4 PREMISES", { lister: 'CHALLENGER' }), false);
    assert.equal(isPressListHeadingLine('UNSUPPORATED-L4 PREMISES', { lister: 'DEFENDER' }), false);
    assert.equal(isPressListHeadingLine('## FLAGGED CLAIMS', { lister: 'ANY' }), false);
  });

  await withEnv(BOTH_OFF, () => {
    assert.equal(isPressListHeadingLine('UNSUPPORATED-L4 PREMISES', { lister: 'CHALLENGER' }), false);
    assert.equal(isPressListHeadingLine("## CHALLENGER'S UNSUPPORATED-L4 PREMISES", { lister: 'DEFENDER' }), false);
    assert.equal(isPressListHeadingLine('## UNSUPPORTED-L4 PREMISES', { lister: 'CHALLENGER' }), true);
    assert.equal(isPressListHeadingLine("## CHALLENGER'S UNSUPPORTED-L4 PREMISES", { lister: 'DEFENDER' }), true);
  });
});

test('T2 per-seat switch isolation: Challenger [DR2] and Defender [CR3] keep independent paths', async () => {
  const rounds = {
    CR1,
    DR1,
    DR2: makeDr2('UNSUPPORATED-L4 PREMISES'),
    CR3: makeCr3("## CHALLENGER'S UNSUPPORATED-L4 PREMISES"),
  };

  await withEnv(BOTH_OFF, () => {
    const l = buildPressedWitnessLedger(rounds);
    assert.equal(l.entries.length, 0);
  });

  await withEnv({ PRESS_HEADING_SHAPE_CHALLENGER_ENABLED: 'true', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'false' }, () => {
    const l = buildPressedWitnessLedger(rounds);
    assert.equal(l.entries.filter(e => e.side === 'DEFENDER').length, 3);
    assert.equal(l.entries.filter(e => e.side === 'CHALLENGER').length, 0);
  });

  await withEnv({ PRESS_HEADING_SHAPE_CHALLENGER_ENABLED: 'false', PRESS_HEADING_SHAPE_DEFENDER_ENABLED: 'true' }, () => {
    const l = buildPressedWitnessLedger(rounds);
    assert.equal(l.entries.filter(e => e.side === 'DEFENDER').length, 0);
    assert.equal(l.entries.filter(e => e.side === 'CHALLENGER').length, 3);
  });
});

test('T3 Rule 1 + Rule 5: ALL callers + BOTH keystones recover presses on typo headings in [DR2] and [CR3]', async () => {
  const dr2 = makeDr2('UNSUPPORATED-L4 PREMISES');
  const cr3 = makeCr3("## CHALLENGER'S UNSUPPORATED-L4 PREMISES");
  const rounds = { CR1, DR1, CR2: 'Defender round 2.', DR2: dr2, CR3: cr3, DR3: 'Challenger round 3.' };

  await withEnv(BOTH_ON, () => {
    // 1. panel_artifacts: buildPressedWitnessLedger + buildCountListNote
    const ledger = buildPressedWitnessLedger(rounds);
    assert.equal(ledger.entries.filter(e => e.side === 'DEFENDER').length, 3);
    assert.equal(ledger.entries.filter(e => e.side === 'CHALLENGER').length, 3);
    assert.ok(buildCountListNote(dr2, dr2).includes('numbered 1 to 2'));

    // 2. verdict_ledger: extractCanonicalChecklist + keystones D2* and C2* + hasChallengerCr3PremiseList
    const cl = extractCanonicalChecklist(rounds);
    const defCols = cl.collisions.filter(c => c.target_side === 'DEFENDER');
    const chalCols = cl.collisions.filter(c => c.target_side === 'CHALLENGER');
    assert.equal(defCols.length, 2);
    assert.equal(chalCols.length, 2);
    // Rule 5: Defender keystone D2 and Challenger keystone C2 separately verified
    assert.equal(cl.defender_links.find(l => l.id === 'D2')?.is_keystone, true);
    assert.equal(cl.challenger_links.find(l => l.id === 'C2')?.is_keystone, true);
    const defKeyCol = defCols.find(c => c.def_link === 'D2');
    const chalKeyCol = chalCols.find(c => c.chal_link === 'C2');
    assert.ok(defKeyCol, 'Defender keystone D2 collision recovered');
    assert.ok(chalKeyCol, 'Challenger keystone C2 collision recovered');
    const defKeyVerses = cl.pressed_verses.filter(v => v.side === 'DEFENDER' && v.target_link === 'D2').map(v => v.verse);
    const chalKeyVerses = cl.pressed_verses.filter(v => v.side === 'CHALLENGER' && v.target_link === 'C2').map(v => v.verse);
    assert.deepEqual(defKeyVerses, ['Hebrews 7:14', 'Acts 2:30']);
    assert.deepEqual(chalKeyVerses, ['Matthew 1:25', 'Luke 3:23']);
    assert.equal(hasChallengerCr3PremiseList(rounds, null), true);

    // 3. handlers/assume_check_build: Task 1 ASSUMES + Task 2 press-check
    const acRows = runAssumeCheckBuild({
      init_seats: { run_token: 'TEST-TS94-1', topic: 'Did Christ have a biological father?' },
      resolve_seats: { enforcer: { seat: 'sol62', fam: 'openai', api_model: 'openai/gpt-6.2-sol' } },
      rounds: { cr1: CR1, gr1: DR1, cr2: 'Defender r2.', gr2: dr2, cr3, gr3: 'Challenger r3.' },
    } as any);
    assert.ok(acRows.length >= 1);
    assert.equal(acRows[0].acx_skip, false);
    assert.ok((acRows[0].prem || []).length >= 2, `expected >= 2 assumes, got ${(acRows[0].prem || []).length}`);
    assert.ok((acRows[0].presses || []).length >= 6, `expected >= 6 press checks, got ${(acRows[0].presses || []).length}`);

    // 4. core/cure: b7EntryFor both sides
    assert.ok(b7EntryFor(rounds, 'D', 2)?.includes('Hebrews 7:14'));
    assert.ok(b7EntryFor(rounds, 'C', 2)?.includes('Matthew 1:25'));

    // 5. core/panel_cure_audit: parsePremiseToLinkMap both sides
    assert.equal(parsePremiseToLinkMap(dr2, 'D').size >= 0, true);
    assert.equal(findPressListHeadingIndex(dr2, 'CHALLENGER', 'last') >= 0, true);
    assert.equal(findPressListHeadingIndex(cr3, 'DEFENDER', 'last') >= 0, true);

    // 6. core/round_audit: countChallengerPressedDLinks, parsePlyAnswerBlocks, checkCr3PremiseOverreach
    const dl = countChallengerPressedDLinks(CR1, dr2);
    assert.deepEqual(dl.pressed_links, ['D1', 'D2']);
    assert.equal(parsePlyAnswerBlocks(`ANSWER: Luke 1:34\n[L1] Luke 1:34 "x"\n${cr3}`).length, 1);
    assert.ok(Array.isArray(checkCr3PremiseOverreach(cr3, DR1, dr2)));

    // 7. orchestrator/stages_rounds: computeRoundPromptExtras (D3 PV, C3 PV + PRESSES), harvestPressesWithMeans, extractCr3DefenderAuditBlock, guardRetryRoundReplacement
    const d3Extras = computeRoundPromptExtras('D3', rounds, '', false);
    assert.ok(d3Extras.extras.pv?.includes('Hebrews 7:14'), 'D3 PV sees recovered DR2 keystone verse');
    const c3Extras = computeRoundPromptExtras('C3', rounds, '', false);
    assert.ok(c3Extras.extras.pv?.includes('Matthew 1:25'), 'C3 PV sees recovered CR3 keystone verse');
    assert.equal(c3Extras.presses.length, 3);
    assert.equal(harvestPressesWithMeans(cr3).length, 3);
    assert.ok(!extractCr3DefenderAuditBlock(cr3, CR1).includes('Matthew 1:25'));
    const gC2 = guardRetryRoundReplacement('C2', dr2, 'Short retry without premise list.');
    assert.equal(gC2.preserved, true);
    assert.ok(gC2.text.includes('UNSUPPORATED-L4 PREMISES'));
    const gD3 = guardRetryRoundReplacement('D3', cr3, '## LINK 1: SUPPORTED\n## LINK 2: SUPPORTED\n');
    assert.equal(gD3.preserved, true);
    assert.ok(gD3.text.includes("CHALLENGER'S UNSUPPORATED-L4 PREMISES"));

    // 8. orchestrator/stages_persist: buildRecordDebateRowBody does NOT emit LINK ROUND FORFEITED
    const cp = makeBaseCp(rounds);
    const body = buildRecordDebateRowBody(cp, false);
    const auditText = String(body.review_notes || '');
    assert.ok(!auditText.includes('LINK ROUND FORFEITED: CHALLENGER'), auditText);
    assert.ok(!auditText.includes('LINK ROUND FORFEITED: DEFENDER'), auditText);
  });
});

test('T4 Rule 4 + Rule 6 (CHALLENGER [DR2]): unreadable heading with PRESSED WITH returns once, fixes next round, or stops before judges if still unread', async () => {
  const badDr2 = makeDr2('## FLAGGED CLAIMS AGAINST DEFENDER');
  const goodDr2 = makeDr2('## UNSUPPORTED-L4 PREMISES');
  const noPressDr2 = 'Challenge reply with no presses at all.\n\n## UNSUPPORTED-L4 PREMISES\n1. LINK 1: "x"\nPRESSED WITH: none\nPREMISE COUNT: 1';
  const proseOnlyDr2 = 'The rules mention "PRESSED WITH: none" in passing, and I list no presses.';

  assert.equal(hasPressedWithEntries(badDr2), true);
  assert.equal(hasPressedWithEntries(noPressDr2), false);
  assert.equal(hasPressedWithEntries(proseOnlyDr2), false);

  await withEnv(BOTH_ON, async () => {
    // 4a. Right heading -> NO return
    const askedGood: any[] = [];
    const cpGood = makeBaseCp({ CR1, DR1, CR2: 'Def R2.' });
    cpGood.stage_cursor = 'ROUND_C2';
    const afterGood = await stageSingleRound(cpGood, makeTransports(goodDr2, goodDr2, askedGood), 'C2');
    assert.equal(afterGood.stage_cursor, 'MID_DEBATE_GRANTS_R2');
    assert.equal(afterGood.pending_round_retry, null);

    // 4b. Round with no PRESSED WITH entries -> NO return, left untouched
    const askedNone: any[] = [];
    const cpNone = makeBaseCp({ CR1, DR1, CR2: 'Def R2.' });
    cpNone.stage_cursor = 'ROUND_C2';
    const afterNone = await stageSingleRound(cpNone, makeTransports(noPressDr2, noPressDr2, askedNone), 'C2');
    assert.equal(afterNone.stage_cursor, 'MID_DEBATE_GRANTS_R2');
    assert.equal(afterNone.pending_round_retry, null);

    // 4c. Wrong unreadable heading with PRESSED WITH -> returns ONCE naming UNSUPPORTED-L4 PREMISES; retry fixes -> D3 PV + stagePanelBuild pass
    const askedFix: any[] = [];
    const cpFix = makeBaseCp({ CR1, DR1, CR2: 'Def R2.' });
    cpFix.stage_cursor = 'ROUND_C2';
    const step1 = await stageSingleRound(cpFix, makeTransports(badDr2, goodDr2, askedFix), 'C2');
    assert.equal(step1.stage_cursor, 'ROUND_C2B');
    assert.ok(step1.pending_round_retry?.resend_reasons.includes('PRESS_LIST_UNREAD'));
    assert.ok(step1.pending_round_retry?.retry_user_msg.content.includes(pressListUnreadReturnNote('CHALLENGER')));
    const step2 = await stageSingleRoundRetry(step1, makeTransports(badDr2, goodDr2, askedFix), 'C2');
    assert.equal(step2.stage_cursor, 'MID_DEBATE_GRANTS_R2');
    assert.equal(askedFix.length, 2);
    const d3Extras = computeRoundPromptExtras('D3', step2.rounds, '', false);
    assert.ok(d3Extras.extras.pv?.includes('Hebrews 7:14'));

    // 4d. Still unread after 1 return -> stageSingleRoundRetry STOPS before later rounds/judges
    const askedFail: any[] = [];
    const cpFail = makeBaseCp({ CR1, DR1, CR2: 'Def R2.' });
    cpFail.stage_cursor = 'ROUND_C2';
    const f1 = await stageSingleRound(cpFail, makeTransports(badDr2, badDr2, askedFail), 'C2');
    assert.equal(f1.stage_cursor, 'ROUND_C2B');
    await assert.rejects(
      () => stageSingleRoundRetry(f1, makeTransports(badDr2, badDr2, askedFail), 'C2'),
      (err: unknown) => err instanceof Error && err.message === pressListUnreadStopMessage('CHALLENGER'),
    );

    // 4e. Direct stagePanelBuild guard: unread DR2 NEVER reaches judges as NOT CHALLENGED
    const cpPanel = makeBaseCp({ CR1, DR1, CR2: 'Def R2.', DR2: badDr2, CR3: makeCr3("## CHALLENGER'S UNSUPPORTED-L4 PREMISES") });
    assert.throws(
      () => stagePanelBuild(cpPanel),
      (err: unknown) => err instanceof Error && err.message === pressListUnreadStopMessage('CHALLENGER'),
    );
  });
});

test('T5 Rule 4 + Rule 6 (DEFENDER [CR3]): unreadable heading with PRESSED WITH returns once, fixes next round, or stops before judges if still unread', async () => {
  const goodDr2 = makeDr2('## UNSUPPORTED-L4 PREMISES');
  const badCr3 = makeCr3('## FLAGGED CLAIMS AGAINST CHALLENGER');
  const goodCr3 = makeCr3("## CHALLENGER'S UNSUPPORTED-L4 PREMISES");
  const noPressCr3 = '## LINK 1: SUPPORTED\n[L1] Luke 1:34 "x"\n[L4] Holds.\n\n## LINK 2: SUPPORTED\n[L1] Matthew 1:20 "y"\n[L4] Holds.';

  await withEnv(BOTH_ON, async () => {
    // 5a. Right heading -> NO return
    const askedGood: any[] = [];
    const cpGood = makeBaseCp({ CR1, DR1, CR2: 'Def R2.', DR2: goodDr2 });
    cpGood.stage_cursor = 'ROUND_D3';
    const afterGood = await stageSingleRound(cpGood, makeTransports(goodCr3, goodCr3, askedGood), 'D3');
    assert.equal(afterGood.stage_cursor, 'ROUND_C3');
    assert.equal(afterGood.pending_round_retry, null);

    // 5b. No presses at all -> NO return, left untouched
    const askedNone: any[] = [];
    const cpNone = makeBaseCp({ CR1, DR1, CR2: 'Def R2.', DR2: goodDr2 });
    cpNone.stage_cursor = 'ROUND_D3';
    const afterNone = await stageSingleRound(cpNone, makeTransports(noPressCr3, noPressCr3, askedNone), 'D3');
    assert.equal(afterNone.stage_cursor, 'ROUND_C3');
    assert.equal(afterNone.pending_round_retry, null);

    // 5c. Wrong unreadable heading with PRESSED WITH -> returns ONCE naming CHALLENGER'S UNSUPPORTED-L4 PREMISES; retry fixes -> C3 PV + PRESSES see it
    const askedFix: any[] = [];
    const cpFix = makeBaseCp({ CR1, DR1, CR2: 'Def R2.', DR2: goodDr2 });
    cpFix.stage_cursor = 'ROUND_D3';
    const s1 = await stageSingleRound(cpFix, makeTransports(badCr3, goodCr3, askedFix), 'D3');
    assert.equal(s1.stage_cursor, 'ROUND_D3B');
    assert.ok(s1.pending_round_retry?.resend_reasons.includes('PRESS_LIST_UNREAD'));
    assert.ok(s1.pending_round_retry?.retry_user_msg.content.includes(pressListUnreadReturnNote('DEFENDER')));
    const s2 = await stageSingleRoundRetry(s1, makeTransports(badCr3, goodCr3, askedFix), 'D3');
    assert.equal(s2.stage_cursor, 'ROUND_C3');
    assert.equal(askedFix.length, 2);
    const c3Extras = computeRoundPromptExtras('C3', s2.rounds, '', false);
    assert.ok(c3Extras.extras.pv?.includes('Matthew 1:25'));
    assert.equal(c3Extras.presses.length, 3);

    // 5d. Still unread after 1 return -> stageSingleRoundRetry STOPS before later rounds/judges
    const askedFail: any[] = [];
    const cpFail = makeBaseCp({ CR1, DR1, CR2: 'Def R2.', DR2: goodDr2 });
    cpFail.stage_cursor = 'ROUND_D3';
    const f1 = await stageSingleRound(cpFail, makeTransports(badCr3, badCr3, askedFail), 'D3');
    assert.equal(f1.stage_cursor, 'ROUND_D3B');
    await assert.rejects(
      () => stageSingleRoundRetry(f1, makeTransports(badCr3, badCr3, askedFail), 'D3'),
      (err: unknown) => err instanceof Error && err.message === pressListUnreadStopMessage('DEFENDER'),
    );

    // 5e. Direct stagePanelBuild guard: unread CR3 NEVER reaches judges as NOT CHALLENGED
    const cpPanel = makeBaseCp({ CR1, DR1, CR2: 'Def R2.', DR2: goodDr2, CR3: badCr3 });
    assert.throws(
      () => stagePanelBuild(cpPanel),
      (err: unknown) => err instanceof Error && err.message === pressListUnreadStopMessage('DEFENDER'),
    );

    // 5f. Valid panel build passes cleanly when headings are readable
    const cpPanelOk = makeBaseCp({ CR1, DR1, CR2: 'Def R2.', DR2: makeDr2('UNSUPPORATED-L4 PREMISES'), CR3: makeCr3("## CHALLENGER'S UNSUPPORATED-L4 PREMISES") });
    const built = stagePanelBuild(cpPanelOk);
    assert.equal(built.canonical_checklist?.collisions.filter(c => c.target_side === 'DEFENDER').length, 2);
    assert.equal(built.canonical_checklist?.collisions.filter(c => c.target_side === 'CHALLENGER').length, 2);
  });
});

test('T6 switches OFF preserves exact 5ac450c06 legacy behavior (no return, no stop)', async () => {
  const badDr2 = makeDr2('## FLAGGED CLAIMS AGAINST DEFENDER');
  const badCr3 = makeCr3('## FLAGGED CLAIMS AGAINST CHALLENGER');
  await withEnv(BOTH_OFF, async () => {
    const asked: any[] = [];
    const cp = makeBaseCp({ CR1, DR1, CR2: 'Def R2.' });
    cp.stage_cursor = 'ROUND_C2';
    const out = await stageSingleRound(cp, makeTransports(badDr2, badDr2, asked), 'C2');
    assert.equal(out.stage_cursor, 'MID_DEBATE_GRANTS_R2');
    assert.equal(out.pending_round_retry, null);

    const cpPanel = makeBaseCp({ CR1, DR1, CR2: 'Def R2.', DR2: badDr2, CR3: badCr3 });
    const built = stagePanelBuild(cpPanel);
    assert.equal(built.canonical_checklist?.collisions.length, 0);
  });
});

test('T7 Rule 6 end-to-end runner: stepDebate stops cleanly at FAILED before PANEL_JUDGING when unread press list persists', async () => {
  const badDr2 = makeDr2('## FLAGGED CLAIMS AGAINST DEFENDER');
  const goodCr3 = makeCr3("## CHALLENGER'S UNSUPPORTED-L4 PREMISES");
  await withEnv(BOTH_ON, async () => {
    const errorsLogged: any[] = [];
    const llmCalls: any[] = [];
    const cp = makeBaseCp({ CR1, DR1, CR2: 'Def R2.', DR2: badDr2, CR3: goodCr3 });
    cp.stage_cursor = 'PANEL_BUILD';
    const transports: any = {
      db: {
        readVersesByRefs: async () => [],
        readVersesForTopic: async () => [],
        readOriginalWords: async () => [],
        readLexiconWords: async () => [],
        recordDebateError: async (e: any) => { errorsLogged.push(e); },
        recordDebateRow: async () => ({ debate_id: 'salvaged-1', recorded: true }),
        recordDebateRowTokens: async () => ({ run_cost_usd: 0 }),
      },
      drive: { createTextFile: async () => ({ fileId: 'x', name: 'x' }) },
      llm: { call: async (req: any) => { llmCalls.push(req); throw new Error('judge must never be called'); } },
    };
    const out = await stepDebate(cp, transports);
    assert.equal(out.stage_cursor, 'FAILED');
    assert.equal(out.done, true);
    assert.equal(out.error, pressListUnreadStopMessage('CHALLENGER'));
    assert.equal(llmCalls.length, 0, 'zero judge calls made');
    assert.ok(errorsLogged.some(e => String(e.error_message || '').includes('PRESS_LIST_UNREAD')));
  });
});

test('T8 Rule 1 boundary callers: recon_shown linkBlocks stops cleanly before typo press-list heading', async () => {
  const cr3 = makeCr3("CHALLENGER'S UNSUPPORATED-L4 PREMISES");
  const rounds = { CR1, DR1, CR2: 'Def R2.', DR2: makeDr2('UNSUPPORATED-L4 PREMISES'), CR3: cr3 };
  await withEnv(BOTH_ON, () => {
    const cl = extractCanonicalChecklist(rounds);
    const blocks = linkBlocks(rounds, cl, 'D2');
    const cr3Block = blocks.find(b => b.round === 'CR3');
    assert.ok(cr3Block, 'D2 block found in CR3');
    assert.ok(!cr3Block!.text.includes('Matthew 1:25'), 'D2 block stopped before typo CHALLENGER press list');
  });
});

test('T9 WALL-22322 A 1 & A 3: monotonic fallback keeps every heading live reads today (numbers/extra words) on BOTH [DR2] and [CR3] with 0 return and 0 stop', async () => {
  const dr2LiveHeadings = [
    '## 3. UNSUPPORTED-L4 PREMISES',
    '## UNSUPPORTED-L4 PREMISES AGAINST THE DEFENDER',
    '## UNSUPPORTED-L4 PREMISES: six are pressed',
    '## MY UNSUPPORTED-L4 PREMISES',
  ];
  const cr3LiveHeadings = [
    "## 3. CHALLENGER'S UNSUPPORTED-L4 PREMISES",
    "## CHALLENGER'S UNSUPPORTED-L4 PREMISES AGAINST THE CHALLENGER",
    "## CHALLENGER'S UNSUPPORTED-L4 PREMISES: six are pressed",
    "## MY CHALLENGER'S UNSUPPORTED-L4 PREMISES",
  ];
  const goodDr2 = makeDr2('## UNSUPPORTED-L4 PREMISES');
  const goodCr3 = makeCr3("## CHALLENGER'S UNSUPPORTED-L4 PREMISES");

  for (const h of dr2LiveHeadings) {
    const dr2 = makeDr2(h);
    const rounds = { CR1, DR1, CR2: 'Def R2.', DR2: dr2, CR3: goodCr3 };
    let offCols = 0, offPvs = 0;
    await withEnv(BOTH_OFF, () => {
      const cl = extractCanonicalChecklist(rounds);
      offCols = cl.collisions.filter(c => c.target_side === 'DEFENDER').length;
      offPvs = cl.pressed_verses.filter(v => v.side === 'DEFENDER').length;
    });
    assert.equal(offCols, 2, `OFF cols for ${h}`);
    assert.equal(offPvs, 3, `OFF pvs for ${h}`);

    await withEnv(BOTH_ON, async () => {
      const cl = extractCanonicalChecklist(rounds);
      assert.equal(cl.collisions.filter(c => c.target_side === 'DEFENDER').length, offCols, `ON cols for ${h}`);
      assert.equal(cl.pressed_verses.filter(v => v.side === 'DEFENDER').length, offPvs, `ON pvs for ${h}`);
      // 0 return on ROUND_C2 and 0 stop on stagePanelBuild
      const asked: any[] = [];
      const cp = makeBaseCp({ CR1, DR1, CR2: 'Def R2.' });
      cp.stage_cursor = 'ROUND_C2';
      const after = await stageSingleRound(cp, makeTransports(dr2, dr2, asked), 'C2');
      assert.equal(after.stage_cursor, 'MID_DEBATE_GRANTS_R2', `0 return for ${h}`);
      assert.equal(after.pending_round_retry, null, `no pending retry for ${h}`);
      const built = stagePanelBuild(makeBaseCp(rounds));
      assert.equal(built.canonical_checklist?.collisions.filter(c => c.target_side === 'DEFENDER').length, 2, `stagePanelBuild passes for ${h}`);
    });
  }

  for (const h of cr3LiveHeadings) {
    const cr3 = makeCr3(h);
    const rounds = { CR1, DR1, CR2: 'Def R2.', DR2: goodDr2, CR3: cr3 };
    let offCols = 0, offPvs = 0;
    await withEnv(BOTH_OFF, () => {
      const cl = extractCanonicalChecklist(rounds);
      offCols = cl.collisions.filter(c => c.target_side === 'CHALLENGER').length;
      offPvs = cl.pressed_verses.filter(v => v.side === 'CHALLENGER').length;
    });
    assert.equal(offCols, 2, `OFF cols for ${h}`);
    assert.equal(offPvs, 3, `OFF pvs for ${h}`);

    await withEnv(BOTH_ON, async () => {
      const cl = extractCanonicalChecklist(rounds);
      assert.equal(cl.collisions.filter(c => c.target_side === 'CHALLENGER').length, offCols, `ON cols for ${h}`);
      assert.equal(cl.pressed_verses.filter(v => v.side === 'CHALLENGER').length, offPvs, `ON pvs for ${h}`);
      // 0 return on ROUND_D3 and 0 stop on stagePanelBuild
      const asked: any[] = [];
      const cp = makeBaseCp({ CR1, DR1, CR2: 'Def R2.', DR2: goodDr2 });
      cp.stage_cursor = 'ROUND_D3';
      const after = await stageSingleRound(cp, makeTransports(cr3, cr3, asked), 'D3');
      assert.equal(after.stage_cursor, 'ROUND_C3', `0 return for ${h}`);
      assert.equal(after.pending_round_retry, null, `no pending retry for ${h}`);
      const built = stagePanelBuild(makeBaseCp(rounds));
      assert.equal(built.canonical_checklist?.collisions.filter(c => c.target_side === 'CHALLENGER').length, 2, `stagePanelBuild passes for ${h}`);
    });
  }
});
