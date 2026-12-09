/**
 * tests/phase7_qr_contradiction.test.ts
 *
 * Offline parity & real-data verification suite for `core/qr_and_contradiction.ts`
 * using stored Run 45808 (`inputs/run_45808_result.json`, `inputs/run_45808_judgments.json`)
 * and Run TS2 (`inputs/run_ts2/cr1_defender.txt`..`dr4_challenger.txt`, `judgment_*.txt`).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildJudgeContradictionRequests,
  recordJudgeContradictionResults,
  buildQrAskRequests,
  checkQrAskReplies,
  buildQrFinalQuestions,
  buildQrQaItems,
  buildQrFollowUpRequests,
  buildQrFollowUpFinalQuestions,
  mergeQuestionRound,
  qrAppendToJudgeUserText,
  buildQrRecordPayload,
  type ChatMessage,
  type DebateRoundsInput,
} from '../core/qr_and_contradiction.ts';

const ROOT = path.resolve(import.meta.dirname, '..', '..', '..', '..');

let passed = 0;
let failed = 0;

function runTest(name: string, fn: () => void): void {
  try {
    fn();
    console.log(`  [PASS] ${name}`);
    passed++;
  } catch (err) {
    console.error(`  [FAIL] ${name}: ${err instanceof Error ? err.message : String(err)}`);
    failed++;
  }
}

function loadRun45808(): {
  rounds: DebateRoundsInput;
  judgments: Array<{ seat: string; verdict_raw: string }>;
} {
  const resRaw = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'inputs', 'run_45808_result.json'), 'utf8'),
  );
  const row = Array.isArray(resRaw) ? resRaw[0] : resRaw;
  const rounds: DebateRoundsInput = {
    CR1: String(row.engine_r1 || ''),
    DR1: String(row.claude_r1 || ''),
    CR2: String(row.engine_r2 || ''),
    DR2: String(row.claude_r2 || ''),
    CR3: String(row.engine_r3 || ''),
    DR3: String(row.challenger_r3 || ''),
    CR4: String(row.defender_r4 || ''),
    DR4: String(row.challenger_r4 || ''),
  };
  const jRaw = JSON.parse(
    fs.readFileSync(path.join(ROOT, 'inputs', 'run_45808_judgments.json'), 'utf8'),
  ) as Array<{ judge_seat?: string; verdict_raw?: string }>;
  const judgments = jRaw.map(j => ({
    seat: String(j.judge_seat || 'judge'),
    verdict_raw: String(j.verdict_raw || ''),
  }));
  return { rounds, judgments };
}

function loadRunTs2(): {
  rounds: DebateRoundsInput;
  judgments: Array<{ seat: string; verdict_raw: string }>;
} {
  const dir = path.join(ROOT, 'inputs', 'run_ts2');
  const read = (f: string) => fs.readFileSync(path.join(dir, f), 'utf8');
  return {
    rounds: {
      CR1: read('cr1_defender.txt'),
      DR1: read('dr1_challenger.txt'),
      CR2: read('cr2_defender.txt'),
      DR2: read('dr2_challenger.txt'),
      CR3: read('cr3_defender.txt'),
      DR3: read('dr3_challenger.txt'),
      CR4: read('cr4_defender.txt'),
      DR4: read('dr4_challenger.txt'),
    },
    judgments: [
      { seat: 'sol', verdict_raw: read('judgment_1359_sol.txt') },
      { seat: 'chatgpt', verdict_raw: read('judgment_1360_chatgpt.txt') },
      { seat: 'neon', verdict_raw: read('judgment_1361_neon.txt') },
    ],
  };
}

function firstQuotedSentence(roundText: string, minLen = 35): string {
  const lines = String(roundText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(
      l =>
        l.length >= minLen &&
        !/^#|^---|\bMEANS\b|\bPRESSED WITH\b/i.test(l) &&
        !/["\u201c\u201d]/.test(l),
    );
  assert(lines.length > 0, 'could not find clean unquoted line in round');
  return lines[0].slice(0, 90).trim();
}

function findVerseSentence(roundText: string): { quote: string; verse: string } {
  const rx = /\b(?:Matthew|Luke|John|Romans|Acts|Genesis|Isaiah|2 Samuel|Psalms|Hebrews)\s+\d+:\d+\b/;
  const lines = String(roundText || '')
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(l => l.length >= 25 && rx.test(l));
  assert(lines.length > 0, 'could not find verse-bearing line in round');
  const line = lines[0];
  const m = line.match(rx)!;
  const idx = m.index || 0;
  const start = Math.max(0, idx - 25);
  const end = Math.min(line.length, idx + m[0].length + 35);
  return { quote: line.slice(start, end).trim(), verse: m[0] };
}

console.log('=== Phase 7: Judge Contradiction & Question Round Parity Suite (Run 45808 & Run TS2) ===');

const r45808 = loadRun45808();
const rTs2 = loadRunTs2();

// QRC-01: Run 45808 real rounds + judgments link extraction & 2-copy build
runTest('QRC-01 (Run 45808): buildJudgeContradictionRequests extracts D1..D6/C1..C6 and builds 2-copy prompt with CLOSING BLOCK', () => {
  const eq = firstQuotedSentence(r45808.rounds.CR3 || '');
  const cq = firstQuotedSentence(r45808.rounds.CR4 || '');
  const built = buildJudgeContradictionRequests({
    run_token: 'ODV1-45808-test',
    rounds: r45808.rounds,
    enforcer: { api_model: 'openai/gpt-6-luna', max_tokens: 16000 },
    enforcer2: { api_model: 'anthropic/claude-sonnet-4.6', max_tokens: 16000 },
    panelJudgments: [
      ...r45808.judgments,
      {
        seat: 'sol',
        verdict_raw: `CONTRADICTION -- DEFENDER -- EARLIER (CR3, "${eq}") -- LATER (CR4, "${cq}")`,
      },
    ],
    seatLabelMap: { sol: 'Judge 2', chatgpt: 'Judge 1', grok: 'Judge 3' },
  });

  assert.equal(built.cec_skip, false);
  assert.deepEqual(built.links.DEFENDER, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(built.links.CHALLENGER, [1, 2, 3, 4, 5, 6]);
  assert(built.cands.length >= 1, 'expected at least 1 candidate');
  assert.equal(built.copies.length, 2);
  assert.equal(built.copies[0].temperature, 0);
  assert.equal(built.copies[1].temperature, 0);
  assert(built.user_prompt?.includes('CLOSING BLOCK'), 'missing CLOSING BLOCK in prompt');
  assert(built.user_prompt?.includes('(Judge 2)'), 'seat label not redacted via seatLabelMap');
});

// QRC-02: Run 45808 2-of-2 confirmation vs 1-of-2 rejection & cands_only NEW rejection
runTest('QRC-02 (Run 45808): recordJudgeContradictionResults enforces pkgJC2 2-of-2 confirmation and cands_only NEW guard', () => {
  const synthRounds: DebateRoundsInput = {
    CR1: 'DECLARED CHAIN\n1. D1: Joseph is the named biological father.\n2. D2: Matthew 1:18 describes timing before taking home.',
    CR2: 'I hold D1 and D2 on the plain text.',
    CR3: 'I withdraw the secondary claim about Luke 3 genealogy order completely.',
    CR4: 'D1: Joseph is the named biological father.\nD2: Therefore the secondary claim about Luke 3 genealogy order stands proven.',
    DR1: 'DECLARED CHAIN\n1. C1: Matthew 1:16 uses a passive verb.',
    DR2: 'The defender presses [CR1] "Joseph is the named biological father."',
    DR3: 'LINK 1: Matthew 1:16 uses a passive verb.\nLINK 2: Luke 3:23 says as was supposed.',
    DR4: 'C1: Matthew 1:16 uses a passive verb.',
  };
  const built = buildJudgeContradictionRequests({
    run_token: 'ODV1-45808-jc2',
    rounds: synthRounds,
    enforcer: { api_model: 'openai/gpt-6-luna', max_tokens: 16000 },
    enforcer2: null, // tests fallback copy 2 at temperature 0.6
    panelJudgments: [
      {
        seat: 'sol',
        verdict_raw:
          'CONTRADICTION -- DEFENDER -- EARLIER (CR3, "I withdraw the secondary claim about Luke 3 genealogy order completely.") -- LATER (CR4, "Therefore the secondary claim about Luke 3 genealogy order stands proven.")',
      },
    ],
  });
  assert.equal(built.copies[1].temperature, 0.6, 'fallback copy 2 should run at temperature 0.6');

  const okLine =
    'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 2 -- CONFIRMED -- EARLIER [CR3] "I withdraw the secondary claim about Luke 3 genealogy order completely." -- CLOSING [CR4] "Therefore the secondary claim about Luke 3 genealogy order stands proven." -- Asserts again what CR3 withdrew.';
  const newLine =
    'CLOSE-CONTRADICTION: NEW -- DEFENDER -- LINK 2 -- CONFIRMED -- EARLIER [CR3] "I withdraw the secondary claim about Luke 3 genealogy order completely." -- CLOSING [CR4] "Therefore the secondary claim about Luke 3 genealogy order stands proven." -- Unrequested NEW line.';

  const res2of2 = recordJudgeContradictionResults(built, synthRounds, [
    { copy: 1, model: 'openai/gpt-6-luna', text: `${okLine}\n${newLine}` },
    { copy: 2, model: 'openai/gpt-6-luna', text: okLine },
  ]);
  assert.equal(res2of2.cec.confirmed.length, 1);
  assert.equal(res2of2.cec.confirmed[0].id, 'J1');
  assert.equal(res2of2.cec.confirmed[0].link, 2);
  assert(
    res2of2.cec.rows.some(r => r.id === 'NEW' && r.status === 'NOT A CANDIDATE'),
    'NEW line must be marked NOT A CANDIDATE when cands_only is true',
  );
  assert(res2of2.cec_log.every(l => l.rule === 'E-CLOSECON' && l.seat_role === 'panel'));

  // 1-of-2 disagreement -> NOT CONFIRMED
  const res1of2 = recordJudgeContradictionResults(built, synthRounds, [
    { copy: 1, model: 'openai/gpt-6-luna', text: okLine },
    {
      copy: 2,
      model: 'openai/gpt-6-luna',
      text: 'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 2 -- NOT A CONTRADICTION -- EARLIER [CR3] "I withdraw the secondary claim about Luke 3 genealogy order completely." -- CLOSING [CR4] "Therefore the secondary claim about Luke 3 genealogy order stands proven." -- Compatible.',
    },
  ]);
  assert.equal(res1of2.cec.confirmed.length, 0);
});

// QRC-03: Deterministic false-positive guards (Check A, Check B, Check C, pkgJ2, pkgOPC)
runTest('QRC-03: recordJudgeContradictionResults rejects Check A (opponent quote), Check B (cross-link), Check C (already in R2/R3), pkgJ2, pkgOPC', () => {
  const synthRounds: DebateRoundsInput = {
    CR1: 'DECLARED CHAIN\n1. D1: Joseph is the named biological father.\n2. D2: Matthew 1:18 describes timing before taking home.',
    CR2: 'MEANS [DR1] "The challenger claims there was no human father involved at all."\nD1: The genealogy register confirms Joseph as named Davidic father in the plain text.',
    CR3: 'D1: The genealogy register confirms Joseph as named Davidic father in the plain text.',
    CR4: 'D1: The genealogy register confirms Joseph as named Davidic father in the plain text.\nD2: The opponent\'s own contradiction on Luke 3:23 fails here.',
    DR1: 'DECLARED CHAIN\n1. C1: The challenger claims there was no human father involved at all.',
    DR2: 'Restating C1.',
    DR3: 'LINK 1: C1 holds.',
    DR4: 'C1: C1 holds.',
  };

  const built = buildJudgeContradictionRequests({
    run_token: 'ODV1-guards',
    rounds: synthRounds,
    enforcer: { api_model: 'openai/gpt-6-luna', max_tokens: 16000 },
    enforcer2: { api_model: 'anthropic/claude-sonnet-4.6', max_tokens: 16000 },
    panelJudgments: [
      {
        seat: 'sol',
        verdict_raw: [
          'CONTRADICTION -- DEFENDER -- EARLIER (CR2, "The challenger claims there was no human father involved at all.") -- LATER (CR4, "The genealogy register confirms Joseph as named Davidic father in the plain text.")',
          'CONTRADICTION -- DEFENDER -- EARLIER (CR3, "The genealogy register confirms Joseph as named Davidic father in the plain text.") -- LATER (CR4, "The genealogy register confirms Joseph as named Davidic father in the plain text.")',
          // Wave L v3 (WALL-15010 G1): genuine CR4 vs CR4 stays eligible at extraction (pkgJ2 restored);
          // J3 here is rejected later by pkgOPC (`opponent's own contradiction`) inside recordJudgeContradictionResults.
          'CONTRADICTION -- DEFENDER -- EARLIER (CR4, "The opponent\'s own contradiction on Luke 3:23 fails here.") -- LATER (CR4, "The genealogy register confirms Joseph as named Davidic father in the plain text.")',
        ].join('\n'),
      },
    ],
  });
  assert.equal(built.cands.length, 3);

  const lines = [
    // J1: Check A (EARLIER is inside MEANS [DR1] opponent quote)
    'CLOSE-CONTRADICTION: J1 -- DEFENDER -- LINK 1 -- CONFIRMED -- EARLIER [CR2] "The challenger claims there was no human father involved at all." -- CLOSING [CR4] "The genealogy register confirms Joseph as named Davidic father in the plain text." -- Contradicts.',
    // J2: Check C (CLOSING already stood verbatim in CR2/CR3) AND Check B if named LINK 2
    'CLOSE-CONTRADICTION: J2 -- DEFENDER -- LINK 2 -- CONFIRMED -- EARLIER [CR3] "The genealogy register confirms Joseph as named Davidic father in the plain text." -- CLOSING [CR4] "The genealogy register confirms Joseph as named Davidic father in the plain text." -- Contradicts.',
    // J3: same-round CR4 vs CR4 (BUG-TS9-ECLOSECON-GAP / pkgJ2 rev 2) + pkgOPC (opponent's own contradiction)
    'CLOSE-CONTRADICTION: J3 -- DEFENDER -- LINK 2 -- CONFIRMED -- EARLIER [CR4] "The opponent\'s own contradiction on Luke 3:23 fails here." -- CLOSING [CR4] "The genealogy register confirms Joseph as named Davidic father in the plain text." -- Contradicts.',
  ].join('\n');

  const rec = recordJudgeContradictionResults(built, synthRounds, [
    { copy: 1, model: 'openai/gpt-6-luna', text: lines },
    { copy: 2, model: 'anthropic/claude-sonnet-4.6', text: lines },
  ]);
  assert.equal(rec.cec.confirmed.length, 0, 'all 3 false-positive candidates must be rejected');
  assert(
    rec.cec.rows.some(r => r.id === 'J1' && /opponent quote|other side/i.test(r.status)),
    `J1 should fail Check A / pkgOSW, got ${JSON.stringify(rec.cec.rows.filter(r => r.id === 'J1'))}`,
  );
  assert(
    rec.cec.rows.some(r => r.id === 'J2' && /cross-link mismatch|already stated/i.test(r.status)),
    `J2 should fail Check B/C, got ${JSON.stringify(rec.cec.rows.filter(r => r.id === 'J2'))}`,
  );
  assert(
    rec.cec.rows.some(r => r.id === 'J3' && /NOT CONFIRMED \(form\)/i.test(r.status)),
    `J3 should fail pkgJ2/pkgOPC form check, got ${JSON.stringify(rec.cec.rows.filter(r => r.id === 'J3'))}`,
  );
});

// QRC-04: Run TS2 real rounds + real judgments skip & active build verification
runTest('QRC-04 (Run TS2): buildJudgeContradictionRequests extracts Run TS2 links [1..6] and skips cleanly with no_log when 0 closing contradictions', () => {
  const skipBuilt = buildJudgeContradictionRequests({
    run_token: 'ODV1-mxcfzigv-32uyyl4x',
    rounds: rTs2.rounds,
    enforcer: { api_model: 'openai/gpt-6-luna', max_tokens: 16000 },
    enforcer2: { api_model: 'anthropic/claude-sonnet-4.6', max_tokens: 16000 },
    panelJudgments: rTs2.judgments,
  });
  assert.deepEqual(skipBuilt.links.DEFENDER, [1, 2, 3, 4, 5, 6]);
  assert.deepEqual(skipBuilt.links.CHALLENGER, [1, 2, 3, 4, 5, 6]);
  assert.equal(skipBuilt.cec_skip, true);
  assert.equal(skipBuilt.no_log, true);

  const skipRec = recordJudgeContradictionResults(skipBuilt, rTs2.rounds, []);
  assert.equal(skipRec.cec.skipped, true);
  assert.equal(skipRec.cec_log.length, 0);
});

// QRC-05: Run TS2 Question Round full Ask -> Check -> Redirect/Retry -> Final pipeline on real Run TS2 quotes
runTest('QRC-05 (Run TS2): Question Round Ask/Check/Redirect/Retry/Final validates verbatim quotes from real Run TS2 rounds', () => {
  const defFit = findVerseSentence(rTs2.rounds.CR2 || '');
  const chalFit = findVerseSentence(rTs2.rounds.DR3 || '');
  const defCr3 = firstQuotedSentence(rTs2.rounds.CR3 || '');
  const defCr4 = firstQuotedSentence(rTs2.rounds.CR4 || '');
  const chalDr1 = firstQuotedSentence(rTs2.rounds.DR1 || '');
  const defTerm = defCr3.split(/\s+/).find(w => /^[A-Za-z]{4,}$/.test(w)) || 'text';
  const chalTerm = chalDr1.split(/\s+/).find(w => /^[A-Za-z]{4,}$/.test(w)) || 'text';

  const baseMsgs: ChatMessage[] = [
    { role: 'system', content: 'Neutral Rulebook' },
    { role: 'user', content: `DEBATE TRANSCRIPT\n\n[CR1]\n${(rTs2.rounds.CR1 || '').slice(0, 300)}` },
  ];
  const asks = buildQrAskRequests([
    { seat: 'sol', messages: baseMsgs },
    { seat: 'chatgpt', messages: baseMsgs },
    { seat: 'neon', messages: baseMsgs },
  ]);
  assert.equal(asks.length, 3);
  assert(asks[0].messages.some(m => m.content.includes('Commitment 9. I ask only for explanation.')));

  // Judge 1 (sol): valid AGREE on Defender + valid FIT on Challenger
  const r1 = JSON.stringify({
    defender: {
      round: 'CR4',
      quote: defCr4,
      form: 'AGREE',
      earlier_round: 'CR3',
      earlier_quote: defCr3,
    },
    challenger: {
      round: 'DR3',
      quote: chalFit.quote,
      form: 'FIT',
      verse: chalFit.verse,
    },
  });
  // Judge 2 (chatgpt): duplicate AGREE on Defender (triggers redirect!) + valid MEANING on Challenger
  const r2 = JSON.stringify({
    defender: {
      round: 'CR4',
      quote: defCr4,
      form: 'AGREE',
      earlier_round: 'CR3',
      earlier_quote: defCr3,
    },
    challenger: {
      round: 'DR1',
      quote: chalDr1,
      form: 'MEANING',
      term: chalTerm,
    },
  });
  // Judge 3 (neon): faulty Defender quote (triggers fault retry!) + uncited verse fault on Challenger
  const r3Bad = JSON.stringify({
    defender: {
      round: 'CR2',
      quote: 'this fabricated sentence does not stand in CR2',
      form: 'MEANING',
      term: 'fabricated',
    },
    challenger: {
      round: 'DR3',
      quote: chalFit.quote,
      form: 'FIT',
      verse: 'Obadiah 1:1',
    },
  });

  const checked = checkQrAskReplies(asks, [r1, r2, r3Bad], rTs2.rounds);
  assert.equal(checked[0].retry, false);
  assert.equal(checked[1].retry, true, 'duplicate AGREE must trigger redirect retry');
  assert(checked[1].redirect.defender?.of === 'sol');
  assert.equal(checked[2].retry, true, 'fabricated quote + uncited verse must trigger fault retry');
  assert(checked[2].faults.defender.some(f => f.includes('not found word for word')));
  assert(checked[2].faults.challenger.some(f => f.includes('not named in the quotation')));

  // Retry replies: chatgpt keeps first on failed redirect, neon fixes both
  const r3Fixed = JSON.stringify({
    defender: { round: 'CR2', quote: defFit.quote, form: 'FIT', verse: defFit.verse },
    challenger: { round: 'DR1', quote: chalDr1, form: 'MEANING', term: chalTerm },
  });
  const fin = buildQrFinalQuestions(checked, [null, 'not json', r3Fixed], rTs2.rounds);
  assert.equal(fin.items.length, 6, 'all 6 questions should pass (chatgpt kept first on redirect failure, neon passed on return)');
  assert(
    fin.record.some(r => r.judge === 'chatgpt' && r.side === 'defender' && r.redirect_note === 'redirect reply failed, first kept'),
  );
  assert.equal(
    fin.record.filter(r => r.judge === 'neon' && r.status === 'PASSED ON RETURN').length,
    2,
  );
  assert(fin.items[0].messages[0].content.includes('Answer in at most 250 words.'));
});

// QRC-06: Run TS2 Question Round QA + Follow-up (Ruling 515 & ASK 645) + Merge + Append + RPC Payload
runTest('QRC-06 (Run TS2): QA new-verse flagging, Follow-up Ruling 515/ASK 645 enforcement, mergeQuestionRound, and buildQrRecordPayload', () => {
  const defFit = findVerseSentence(rTs2.rounds.CR2 || '');
  const chalFit = findVerseSentence(rTs2.rounds.DR3 || '');
  const baseMsgs: ChatMessage[] = [
    { role: 'system', content: 'Rulebook' },
    { role: 'user', content: `DEBATE TRANSCRIPT\n\n[CR1]\n${(rTs2.rounds.CR1 || '').slice(0, 200)}` },
  ];
  const asks = buildQrAskRequests([
    { seat: 'sol', messages: baseMsgs },
    { seat: 'chatgpt', messages: baseMsgs },
    { seat: 'neon', messages: baseMsgs },
  ]);
  const qJson = JSON.stringify({
    defender: { round: 'CR2', quote: defFit.quote, form: 'FIT', verse: defFit.verse },
    challenger: { round: 'DR3', quote: chalFit.quote, form: 'FIT', verse: chalFit.verse },
  });
  const checked = checkQrAskReplies(asks, [qJson, qJson, qJson], rTs2.rounds);
  const fin = buildQrFinalQuestions(checked, [null, null, null], rTs2.rounds);
  const qa = buildQrQaItems(
    fin.items,
    fin.items.map((_it, idx) => ({
      text: idx === 0 ? 'This explains the quoted passage and adds Obadiah 1:1.' : 'Direct explanation of the quoted passage.',
      finish: 'stop',
      route: 'openrouter',
    })),
    rTs2.rounds,
  );
  assert.deepEqual(qa[0].new_verses, ['Obadiah 1:1'], 'uncited verse in debater answer must be flagged as new_verses');

  const fuAsks = buildQrFollowUpRequests(
    [
      { seat: 'sol', messages: baseMsgs },
      { seat: 'chatgpt', messages: baseMsgs },
      { seat: 'neon', messages: baseMsgs },
    ],
    qa,
  );
  const openSnippet = defFit.quote.slice(0, Math.min(24, defFit.quote.length)).trim();
  const fuReplies = [
    // sol tries to follow its own Q1 -> DROPPED (Ruling 515)
    JSON.stringify({ defender: { q: 'Q1', open: openSnippet }, challenger: 'NONE' }),
    // chatgpt tries to copy the entire question of Q1 -> DROPPED (ASK 645)
    JSON.stringify({ defender: { q: 'Q1', open: qa[0].question }, challenger: 'NONE' }),
    // neon validly follows sol's Q1 with a sub-passage -> PASSED
    JSON.stringify({ defender: { q: 'Q1', open: openSnippet }, challenger: 'NONE' }),
  ];
  const fuFin = buildQrFollowUpFinalQuestions(fuAsks, fuReplies, qa, rTs2.rounds);
  assert.equal(fuFin.items.length, 1);
  assert.equal(fuFin.items[0].judge, 'neon');
  assert.equal(fuFin.items[0].of, 1);
  assert(
    fuFin.record.some(
      r => r.judge === 'sol' && r.status === 'DROPPED' && (r.faults || []).some(f => f.includes('ruling 515')),
    ),
  );
  assert(
    fuFin.record.some(
      r => r.judge === 'chatgpt' && r.status === 'DROPPED' && (r.faults || []).some(f => f.includes('whole of Q1')),
    ),
  );

  const fuQa = buildQrQaItems(
    fuFin.items,
    [{ text: 'Clarifying that specific clause.', finish: 'stop', route: 'openrouter' }],
    rTs2.rounds,
    qa.length,
    'FOLLOW-UP',
  );
  const merged = mergeQuestionRound({
    run_token: 'ODV1-mxcfzigv-32uyyl4x',
    firstPassQa: qa,
    followUpQa: fuQa,
    record: fin.record.concat(fuFin.record),
  });
  assert.equal(merged.qr_ok, true);
  assert.equal(merged.qa.length, 7);
  assert(merged.qa_text.includes('=== QUESTION ROUND ==='));
  assert(merged.qa_text.includes('[NEW VERSE, NOT COUNTED: Obadiah 1:1]'));
  assert(merged.qa_text.includes('FOLLOW-UP to Q1'));

  const appended = qrAppendToJudgeUserText(baseMsgs[1].content, merged.qa_text);
  assert(appended.includes('=== END QUESTION ROUND ==='));

  const rpcRan = buildQrRecordPayload({
    run_token: 'ODV1-mxcfzigv-32uyyl4x',
    regrade: false,
    dry: false,
    qr_follow: true,
    merged,
  });
  assert.equal(rpcRan.p_status, 'RAN');
  assert.equal(rpcRan.p_record.qa?.length, 7);
  assert.equal(rpcRan.p_record.follow, true);

  const skipped = mergeQuestionRound({
    run_token: 'ODV1-skip',
    firstPassQa: [],
    record: [],
    skipReason: 'question round off',
  });
  const rpcSkip = buildQrRecordPayload({
    run_token: 'ODV1-skip',
    merged: skipped,
  });
  assert.equal(rpcSkip.p_status, 'SKIPPED');
  assert.equal(rpcSkip.p_record.why, 'question round off');
});

// QRC-07: Governance & export surface hygiene on core/qr_and_contradiction.ts
runTest('QRC-07: core/qr_and_contradiction.ts has exactly 13 public runtime exports (+GAP helper per WALL-15010 N6), 0 DG-* strings, 0 reasoning fields, LF-only', () => {
  const srcPath = path.join(ROOT, 'supabase', 'functions', 'debate-engine-ts', 'core', 'qr_and_contradiction.ts');
  const buf = fs.readFileSync(srcPath);
  const src = buf.toString('utf8');
  assert.equal(buf.includes(0x0d), false, 'CRLF found in core/qr_and_contradiction.ts');
  assert.equal(/DG-\d+/.test(src), false, 'Rulings 382/383 violation: DG-* found');
  assert.equal(/reasoning_effort|reasoning\s*:|thinking\s*:/.test(src), false, '04.0 violation: reasoning field found');
  const exps = [...src.matchAll(/^export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z0-9_]+)/gm)].map(
    m => m[1],
  );
  assert.equal(exps.length, 13, `expected 13 runtime exports, got ${exps.length}: ${exps.join(', ')}`);
  assert.ok(exps.includes('OPPONENT_GAP_TRACKING_LINE_RE'));
  assert.ok(exps.includes('isOpponentGapTrackingLine'));
});

console.log(`\nPhase 7 QR & Judge Contradiction Summary: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
