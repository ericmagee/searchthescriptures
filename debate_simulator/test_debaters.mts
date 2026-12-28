// Proof harness for debate_simulator/lib/debaters.mts.
// Usage: node --experimental-strip-types debate_simulator/test_debaters.mts
// Runs BOTH a good case (full debater lifecycle through actual commit 425793367 engine code:
// posture, rounds D1..C4, question rounds) AND bad cases (posture fault -> return, live
// resend gate triggering ROUND_*B send-back + cure, link-round format fault), plus strict
// non-debater null isolation. No model, no network.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { makeData, readMaterial } from './lib/data.mts';
import { makeDebaters } from './lib/debaters.mts';

const ENGINE_COMMIT = '425793367';
const HERE = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(HERE, '..');

// Close the network road before loading engine code.
globalThis.fetch = (async (u: unknown) => {
  throw new Error(`TEST_DEBATERS: network road closed (${String((u as any)?.url ?? u).slice(0, 60)})`);
}) as typeof fetch;

function assert(cond: unknown, msg: string): void {
  if (!cond) throw new Error(`ASSERTION FAILED: ${msg}`);
}

async function loadCommitEngine(commit: string) {
  const sha = execFileSync('git', ['rev-parse', '--verify', `${commit}^{commit}`], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
  }).trim();
  const dir = join(HERE, '.engines', sha.slice(0, 12));
  const paths = ['supabase/functions/debate-engine-ts', 'vercel-dashboard/lib/working_builds.ts'];
  const root = join(dir, paths[0]);
  if (!existsSync(join(root, 'orchestrator', 'runner.ts'))) {
    mkdirSync(dir, { recursive: true });
    const have = paths.filter(p => {
      try {
        execFileSync('git', ['cat-file', '-e', `${sha}:${p}`], { cwd: REPO_ROOT, stdio: 'ignore' });
        return true;
      } catch {
        return false;
      }
    });
    const tarFile = join(dir, '_engine.tar');
    execFileSync('git', ['archive', '--format=tar', '-o', tarFile, sha, ...have], { cwd: REPO_ROOT });
    execFileSync('tar', ['-xf', tarFile, '-C', dir]);
    rmSync(tarFile, { force: true });
  }
  const wb = join(dir, paths[1]);
  let enabled: string[] = [];
  if (existsSync(wb)) {
    const m = await import(pathToFileURL(wb).href);
    enabled = m.putBuildsToWork(process.env);
  }
  const { about: _about, ...live } = JSON.parse(
    readFileSync(join(HERE, 'material', 'live_settings.json'), 'utf8'),
  );
  Object.assign(process.env, live);

  const runner = await import(pathToFileURL(join(root, 'orchestrator', 'runner.ts')).href);
  const stagesRounds = await import(pathToFileURL(join(root, 'orchestrator', 'stages_rounds.ts')).href);
  const roundAudit = await import(pathToFileURL(join(root, 'core', 'round_audit.ts')).href);
  const debaterPosture = await import(pathToFileURL(join(root, 'core', 'debater_posture.ts')).href);
  return { sha, root, enabled, runner, stagesRounds, roundAudit, debaterPosture };
}

function buildFreshRoundCheckpoint(base: any, runToken: string) {
  const cp = structuredClone(base);
  cp.run_token = runToken;
  cp.stage_cursor = 'ROUND_D1';
  cp.done = false;
  cp.error = null;
  cp.cancelled = false;
  cp.debate_id = null;
  cp.rounds = { CR1: '', DR1: '', CR2: '', DR2: '', CR3: '', DR3: '', CR4: '', DR4: '' };
  cp.round_records = [];
  cp.panel_judgments = [];
  cp.panel_prompts = [];
  cp.conversation_history = { defender: [], challenger: [] };
  cp.call_costs = [];
  cp.enforcer_log = [];
  cp.completed_stages = [];
  cp.stage_times = {};
  cp.pending_round_retry = null;
  cp.pending_sendback_results = null;
  cp.mid_debate_grants = null;
  cp.mid_debate_forfeit = null;
  cp.bad_testimony_dashboard = {};
  cp.sendback_summary = null;
  cp.alt1_judgments = [];
  cp.alt2_judgments = [];
  cp.alt3_judgments = [];
  cp.arsenal = { guards: [], conclusions: [], tensions: [], sight_links: [] };
  cp.request = {
    ...(cp.request || {}),
    topic: 'Does Romans 1:3 establish Davidic descent according to the flesh?',
    defender_position: 'Romans 1:3 and Acts 2:30 establish Davidic descent according to the flesh.',
    challenger_position: 'Galatians 4:4 and Hebrews 7:14 address descent without establishing that reading.',
    dry_run: true,
    regrade: false,
  };
  return cp;
}

function makeOfflineTransports(cp: any, data: any, debaters: ReturnType<typeof makeDebaters>) {
  const calls: Array<{ stage: string; seat: string; chars: number }> = [];
  const llm = {
    call: async (req: any) => {
      const reply = debaters.respond(cp, req);
      if (reply === null) {
        throw new Error(`Unexpected non-debater LLM call during debater test: ${req.stage}/${req.seat}`);
      }
      calls.push({ stage: String(req.stage), seat: String(req.seat), chars: reply.length });
      return {
        text: reply,
        prompt_tokens: 400,
        completion_tokens: Math.ceil(reply.length / 4),
        cost_usd: 0,
        finish_reason: 'stop',
        response_id: `sim-deb-${calls.length}`,
      };
    },
  };
  const store = new Map<string, string>();
  const checkpoints = {
    save: async (k: string, c: any) => { store.set(k, JSON.stringify(c)); },
    load: async (k: string) => (store.has(k) ? JSON.parse(store.get(k)!) : null),
    isCancelled: async () => false,
    readStatus: async () => null,
  };
  const drive = {
    createTextFile: async (r: any) => ({ fileId: 'sim', name: r.name }),
  };
  return { calls, transports: { db: data.db, llm, drive, checkpoints } };
}

async function runGoodCase(engine: any, baseMaterial: any) {
  let cp = buildFreshRoundCheckpoint(baseMaterial, 'ODV1-99101-deb-good');
  const missing = new Set<string>();
  const data = makeData(cp, missing);
  const values = {
    defender: {
      verses: ['Romans 1:3', 'Acts 2:30', '2 Samuel 7:12', 'Psalms 132:11'],
      presses: ['Romans 1:3', 'Acts 2:30'],
    },
    challenger: {
      verses: ['Galatians 4:4', 'Hebrews 7:14', 'John 1:14', 'Luke 1:32'],
      presses: ['Galatians 4:4', 'Hebrews 7:14'],
    },
  };
  const debaters = makeDebaters(engine, data, values);

  // 1. Verify non-debater stages strictly return null (including Close Enforcer CLOSE_GROUP_RETRY & *_FORMAT_RETRY!).
  const nonDebaterStages = [
    'PANEL_JUDGING',
    'PANEL_JUDGING_CALL2_PART1',
    'WAVE_BJ_CENTRAL_ENFORCER',
    'WAVE_BJ_RECONSIDERATION',
    'SYNTHESIS',
    'MID_DEBATE_GRANTS_R2',
    'QR_FOLLOW_ASK',
    'ACCEPT_WRITER_POSTURE',
    'EARLY_SAVE',
    'CLOSE_GROUP_RETRY',
    'ROUND_D1_FORMAT_RETRY',
    'ROUND_C3_COPY2_FORMAT_RETRY',
  ];
  for (const st of nonDebaterStages) {
    const res = debaters.respond(cp, { stage: st, seat: 'sol', messages: [{ role: 'user', content: 'test' }] });
    assert(res === null, `Non-debater stage ${st} MUST return null, got ${typeof res}`);
  }

  // 2. Verify debater posture acceptance through actual 425793367 checkDebaterPostureReply.
  for (const side of ['defender', 'challenger'] as const) {
    const seat = side === 'defender' ? (cp.seats?.defender?.seat || 'defender') : (cp.seats?.challenger?.seat || 'challenger');
    const reply = debaters.respond(cp, {
      stage: 'ACCEPT_DEBATER_POSTURE',
      seat,
      messages: [{ role: 'user', content: engine.debaterPosture.DEBATER_POSTURE_PROMPT }],
    });
    assert(typeof reply === 'string' && reply.length > 0, `Posture reply missing for ${side}`);
    const chk = engine.debaterPosture.checkDebaterPostureReply(reply!);
    assert(
      chk.status === 'ACCEPT' && chk.placed === true && Object.keys(chk.lines).length === 7,
      `Posture check failed for ${side}: ${JSON.stringify(chk)}`,
    );
  }

  // 3. Drive actual 425793367 stepDebate across ALL 8 debater rounds (D1 -> C1 -> D2 -> C2 -> D3 -> C3 -> D4 -> C4).
  const { calls, transports } = makeOfflineTransports(cp, data, debaters);
  const visited: string[] = [];
  for (let i = 0; i < 20 && cp.stage_cursor !== 'SYNTHESIS' && !cp.done; i++) {
    // Skip non-debater mid-debate grant reader stages cleanly so we test only debater rounds.
    if (cp.stage_cursor === 'MID_DEBATE_GRANTS_R2') {
      cp.stage_cursor = 'ROUND_D3';
    } else if (cp.stage_cursor === 'MID_DEBATE_GRANTS_R3') {
      cp.stage_cursor = 'ROUND_D4';
    } else if (/^ROUND_[DC][1-4]B?$/.test(cp.stage_cursor)) {
      visited.push(cp.stage_cursor);
      cp = await engine.runner.stepDebate(cp, transports);
      assert(!cp.error, `Unexpected error at ${visited.at(-1)}: ${cp.error}`);
    } else {
      break;
    }
  }

  assert(visited.length === 8, `Expected 8 debater round stages, visited ${visited.join(', ')} (stopped at stage_cursor=${cp.stage_cursor}, error=${cp.error}, reasons=${JSON.stringify(cp.pending_round_retry?.reasons || null)})`);
  const sendbacks = calls.filter(c => /B$|RETRY/.test(c.stage));
  assert(sendbacks.length === 0, `Good case triggered unexpected send-backs: ${JSON.stringify(sendbacks)}`);

  // Verify every [L1] quote across all 8 rounds comes verbatim from data.verses.
  let verifiedL1Count = 0;
  let verifiedL2Count = 0;
  for (const rk of ['CR1', 'DR1', 'CR2', 'DR2', 'CR3', 'DR3', 'CR4', 'DR4'] as const) {
    const txt = String(cp.rounds[rk] || '');
    for (const m of txt.matchAll(/^\[L1\]\s+((?:[1-3] )?[A-Z][A-Za-z]+(?: of [A-Z][a-z]+)?) (\d+):(\d+):\s+"([^"]+)"/gm)) {
      const book = m[1] === 'Psalm' ? 'Psalms' : m[1];
      const vRow = data.verses.get(`${book}|${m[2]}|${m[3]}`);
      assert(vRow, `[L1] ref ${book} ${m[2]}:${m[3]} in ${rk} not found in data.verses`);
      const normExpected = String(vRow.text).replace(/\s*\[[^\]]*:[^\]]*\]/g, '').replace(/\s+/g, ' ').trim();
      assert(m[4] === normExpected, `[L1] quote mismatch for ${book} ${m[2]}:${m[3]} in ${rk}`);
      verifiedL1Count++;
    }
    for (const m of txt.matchAll(/^\[L2\]\s+[^\n]*\(([GH]\d+)/gm)) {
      const strongs = m[1];
      let found = false;
      for (const arr of data.words.values()) {
        if (arr.some((w: any) => w.strongs_number === strongs)) {
          found = true;
          break;
        }
      }
      assert(found, `[L2] Strong's ${strongs} in ${rk} not found in data.words`);
      verifiedL2Count++;
    }
  }
  assert(verifiedL1Count >= 24, `Expected >=24 verified [L1] KJV quotes from data.verses, got ${verifiedL1Count}`);
  assert(verifiedL2Count >= 12, `Expected >=12 verified [L2] Strong's rows from data.words, got ${verifiedL2Count}`);

  // Validate declared links, link-round format, and close-round grants using real 425793367 functions.
  const defLinks = engine.roundAudit.parseDeclaredLinks(cp.rounds.CR1, 'D');
  const chalLinks = engine.roundAudit.parseDeclaredLinks(cp.rounds.DR1, 'C');
  assert(defLinks.length === 3, `Expected 3 Defender declared links, got ${defLinks.length}`);
  assert(chalLinks.length === 3, `Expected 3 Challenger declared links, got ${chalLinks.length}`);

  const d3Fmt = engine.stagesRounds.checkLinkRoundFormat(cp.rounds.CR3, 'D');
  const c3Fmt = engine.stagesRounds.checkLinkRoundFormat(cp.rounds.DR3, 'C');
  assert(d3Fmt.fault === false, `D3 failed checkLinkRoundFormat: ${JSON.stringify(d3Fmt)}`);
  assert(c3Fmt.fault === false, `C3 failed checkLinkRoundFormat: ${JSON.stringify(c3Fmt)}`);

  // Test C4 OPPONENT'S GRANTS extraction & checkC4Grants with harvested grant in req.messages (both ROUND_C4 and CLOSE_GRANT_RETRY).
  const grantQuote = 'I agree that Romans 1:3 speaks of Davidic descent according to the flesh.';
  const c4WithGrants = debaters.respond(cp, {
    stage: 'ROUND_C4',
    seat: cp.seats?.challenger?.seat || 'challenger',
    messages: [
      {
        role: 'user',
        content: `Close the debate.\nHarvested grants:\nG1 [CR2] "${grantQuote}"\n`,
      },
    ],
  });
  const grantChk = engine.stagesRounds.checkC4Grants(c4WithGrants!, [
    { g: 1, round: 'CR2', quote: grantQuote },
  ]);
  assert(grantChk.pass === true, `checkC4Grants failed: ${JSON.stringify(grantChk)}`);

  const closeRetryReply = debaters.respond(cp, {
    stage: 'CLOSE_GRANT_RETRY',
    seat: cp.seats?.challenger?.seat || 'challenger',
    cache_key: `${cp.run_token}:challenger:${cp.seats?.challenger?.seat || 'challenger'}`,
    messages: [
      {
        role: 'user',
        content: `Retry OPPONENT'S GRANTS.\nG1 [CR2] "${grantQuote}"\n`,
      },
    ],
  });
  const closeRetryChk = engine.stagesRounds.checkC4Grants(closeRetryReply!, [
    { g: 1, round: 'CR2', quote: grantQuote },
  ]);
  assert(closeRetryChk.pass === true, `CLOSE_GRANT_RETRY checkC4Grants failed: ${JSON.stringify(closeRetryChk)}`);

  // Verify shared-seat (sonnet vs sonnet) side routing via cache_key on ACCEPT_DEBATER_POSTURE and CLOSE_GRANT_RETRY.
  const sharedCp = { ...cp, stage_cursor: 'INIT', seats: { defender: { seat: 'sonnet' }, challenger: { seat: 'sonnet' } } };
  const sharedDeb = makeDebaters(engine, data, {
    defender: { faults: { ACCEPT_DEBATER_POSTURE: 'missing_accept_line' } },
    challenger: { verses: ['Galatians 4:4', 'Hebrews 7:14'] },
  });
  const defPostureShared = sharedDeb.respond(sharedCp, {
    stage: 'ACCEPT_DEBATER_POSTURE',
    seat: 'sonnet',
    cache_key: 'ODV1-99101:debater_accept_defender:sonnet',
    messages: [{ role: 'user', content: engine.debaterPosture.DEBATER_POSTURE_PROMPT }],
  });
  const chalPostureShared = sharedDeb.respond(sharedCp, {
    stage: 'ACCEPT_DEBATER_POSTURE',
    seat: 'sonnet',
    cache_key: 'ODV1-99101:debater_accept_challenger:sonnet',
    messages: [{ role: 'user', content: engine.debaterPosture.DEBATER_POSTURE_PROMPT }],
  });
  assert(
    engine.debaterPosture.checkDebaterPostureReply(defPostureShared!).status === 'FAULT' &&
      engine.debaterPosture.checkDebaterPostureReply(chalPostureShared!).status === 'ACCEPT',
    'Shared-seat ACCEPT_DEBATER_POSTURE must route Defender vs Challenger via req.cache_key',
  );
  const defCloseRetryShared = sharedDeb.respond(sharedCp, {
    stage: 'CLOSE_GRANT_RETRY',
    seat: 'sonnet',
    cache_key: 'ODV1-99101:defender:sonnet',
    messages: [{ role: 'user', content: 'Close retry for defender' }],
  });
  assert(
    String(defCloseRetryShared || '').includes('# ROUND 4: DEFENDER [CR4]'),
    'Shared-seat CLOSE_GRANT_RETRY must route to DEFENDER when cache_key carries :defender:',
  );

  // Verify WALL-20198 C PART 1 per-side + per-round values contract:
  // custom links (CONCEDED + NARROWED TO preserved into R4), per-round presses, and mixed answered/dropped/conceded presses.
  const customDeb = makeDebaters(engine, data, {
    defender: {
      verses: ['Romans 1:3', 'Acts 2:30', '2 Samuel 7:12'],
      links: [
        { claim: 'D1 claim on Romans 1:3', verse: 'Romans 1:3', status: 'SUPPORTED' },
        { claim: 'D2 claim on Acts 2:30', verse: 'Acts 2:30', status: 'SUPPORTED' },
      ],
      rounds: {
        1: { presses: ['Romans 1:3'] },
        2: {
          answered: ['Galatians 4:4'],
          dropped: ['Hebrews 7:14'],
          conceded: ['John 1:14'],
          presses: ['Acts 2:30'],
        },
        3: {
          links: [
            { num: 1, status: 'CONCEDED' },
            { num: 2, status: 'NARROWED TO', narrowTo: 'Acts 2:30 oath scope only' },
          ],
          presses: [],
        },
      },
    },
  });
  const custD2 = customDeb.respond(cp, {
    stage: 'ROUND_D2',
    seat: 'defender',
    messages: [{ role: 'user', content: 'PRESSED WITH: Galatians 4:4\nPRESSED WITH: Hebrews 7:14\nPRESSED WITH: John 1:14' }],
  })!;
  assert(
    custD2.includes('## ANSWER: Galatians 4:4') &&
      !custD2.includes('## ANSWER: Hebrews 7:14') &&
      custD2.includes('## ANSWER: John 1:14 -- CONCEDED') &&
      custD2.includes('PRESSED WITH: Acts 2:30') &&
      !custD2.includes('PRESSED WITH: Romans 1:3'),
    `Per-round answered/dropped/conceded/presses contract failed:\n${custD2.slice(0, 600)}`,
  );
  const custD3 = customDeb.respond(cp, {
    stage: 'ROUND_D3',
    seat: 'defender',
    messages: [{ role: 'user', content: 'Examine your links.' }],
  })!;
  const custD4 = customDeb.respond(cp, {
    stage: 'ROUND_D4',
    seat: 'defender',
    messages: [{ role: 'user', content: 'Close your case.' }],
  })!;
  assert(
    custD3.includes('## LINK 1: CONCEDED') &&
      custD3.includes('## LINK 2: NARROWED TO Acts 2:30 oath scope only') &&
      !custD3.includes('PRESSED WITH:'),
    `Per-round R3 link statuses/empty presses failed:\n${custD3.slice(0, 600)}`,
  );
  assert(
    custD4.includes('## LINK 1: CONCEDED') &&
      !custD4.includes('D1 stands at close') &&
      custD4.includes('## LINK 2: NARROWED TO Acts 2:30 oath scope only'),
    `Round 4 must preserve R3 CONCEDED & NARROWED TO statuses without retracting them:\n${custD4.slice(0, 600)}`,
  );

  // Verify tiny 3-verse custom corpus produces ZERO hardcoded Romans 1:3 / Acts 2:30 / Matthew 1:18 leakage.
  const tinyVerses = new Map([
    ['Obadiah|1|1', { book: 'Obadiah', chapter: 1, verse: 1, text: 'The vision of Obadiah.' }],
    ['Philemon|1|1', { book: 'Philemon', chapter: 1, verse: 1, text: 'Paul, a prisoner of Jesus Christ.' }],
    ['Jude|1|1', { book: 'Jude', chapter: 1, verse: 1, text: 'Jude, the servant of Jesus Christ.' }],
  ]);
  const tinyWords = new Map([
    ['Obadiah|1|1', [{ strongs_number: 'H2377', transliteration: 'chazown', original_script: 'חָזוֹן' }]],
  ]);
  const tinyDeb = makeDebaters(engine, { verses: tinyVerses, words: tinyWords }, {});
  const tinyCp = {
    ...cp,
    request: { topic: 'Small corpus subject', defender_position: 'The vision of Obadiah stands on its own text.' },
  };
  const tinyR1 = tinyDeb.respond(tinyCp, {
    stage: 'ROUND_D1',
    seat: 'defender',
    messages: [{ role: 'user', content: 'Open the debate.' }],
  })!;
  assert(
    tinyR1.includes('Obadiah 1:1: "The vision of Obadiah."') &&
      tinyR1.includes('H2377') &&
      !/(?:Romans 1:3|Acts 2:30|Matthew 1:18)/.test(tinyR1),
    `Tiny 3-verse corpus leaked fallback verses:\n${tinyR1.slice(0, 500)}`,
  );

  // Test C3 MEANS [CR3] P1 press handling with real 425793367 checkC3Presses.
  const c3WithPress = debaters.respond(cp, {
    stage: 'ROUND_C3',
    seat: cp.seats?.challenger?.seat || 'challenger',
    messages: [
      {
        role: 'user',
        content: 'Examine your links.\nMEANS [CR3] P1: Romans 1:3 establishes Davidic descent according to the flesh.\n',
      },
    ],
  });
  const c3PressChk = engine.stagesRounds.checkC3Presses(c3WithPress!, [
    { id: 'P1', link: 1, means: 'Romans 1:3 establishes Davidic descent according to the flesh.' },
  ]);
  assert(c3PressChk.pass === true, `checkC3Presses failed: ${JSON.stringify(c3PressChk)}`);

  // 4. Test Question Rounds (QR_ANSWER_D, QR_ANSWER_C, QR_FOLLOW_D, QR_FOLLOW_C).
  const qrStages = ['QR_ANSWER_D', 'QR_ANSWER_C', 'QR_FOLLOW_D', 'QR_FOLLOW_C'] as const;
  const qrLengths: Record<string, number> = {};
  for (const qst of qrStages) {
    const qReply = debaters.respond(cp, {
      stage: qst,
      seat: qst.endsWith('_D') ? 'defender' : 'challenger',
      messages: [
        { role: 'user', content: 'Question from panel: How do you read Romans 1:3 alongside Luke 1:35?' },
      ],
    });
    assert(
      typeof qReply === 'string' && qReply.includes('[L1]') && qReply.includes('[L2]') && qReply.includes('[L4]'),
      `QR stage ${qst} must return layered reply`,
    );
    qrLengths[qst] = qReply!.length;
  }

  return {
    non_debater_null_checked: nonDebaterStages.length,
    posture_accepted: { defender: true, challenger: true },
    rounds_completed: visited,
    sendbacks: sendbacks.length,
    declared_links: { defender: defLinks.length, challenger: chalLinks.length },
    link_round_format_pass: { D3: !d3Fmt.fault, C3: !c3Fmt.fault },
    c3_means_press_check_pass: c3PressChk.pass,
    c4_grants_check_pass: grantChk.pass,
    close_grant_retry_pass: closeRetryChk.pass,
    shared_seat_cache_key_routing_pass: true,
    per_round_values_and_r4_concession_preserved: true,
    tiny_corpus_zero_fallback_leak: true,
    qr_reply_chars: qrLengths,
    verified_l1_quotes_from_data_verses: verifiedL1Count,
    verified_l2_strongs_from_data_words: verifiedL2Count,
    total_llm_calls: calls.length,
  };
}

async function runBadCase(engine: any, baseMaterial: any) {
  let cp = buildFreshRoundCheckpoint(baseMaterial, 'ODV1-99102-deb-bad');
  const missing = new Set<string>();
  const data = makeData(cp, missing);
  const values = {
    defender: {
      verses: ['Romans 1:3', 'Acts 2:30', 'Matthew 1:18', 'Matthew 1:19'],
      presses: ['Romans 1:3', 'Acts 2:30'],
      faults: {
        ACCEPT_DEBATER_POSTURE: 'missing_accept_line',
      },
    },
    challenger: {
      verses: ['Galatians 4:4', 'Hebrews 7:14', 'John 1:14', 'Luke 1:32'],
      presses: ['Galatians 4:4', 'Hebrews 7:14'],
      faults: {
        ROUND_C2: 'bad_pin',
        ROUND_C3: 'missing_link_format',
      },
    },
  };
  const debaters = makeDebaters(engine, data, values);

  // Bad Case 1: Posture fault -> caught by real 425793367 checkDebaterPostureReply -> cured on ACCEPT_DEBATER_POSTURE_RETURN.
  const badPosture = debaters.respond(cp, {
    stage: 'ACCEPT_DEBATER_POSTURE',
    seat: 'defender',
    messages: [{ role: 'user', content: engine.debaterPosture.DEBATER_POSTURE_PROMPT }],
  });
  const badPostureChk = engine.debaterPosture.checkDebaterPostureReply(badPosture!);
  assert(badPostureChk.status === 'FAULT' && badPostureChk.placed === false, 'Expected posture FAULT');

  const curedPosture = debaters.respond(cp, {
    stage: 'ACCEPT_DEBATER_POSTURE_RETURN',
    seat: 'defender',
    messages: [{ role: 'user', content: 'Your reply missed the exact acceptance line. Sign again.' }],
  });
  const curedPostureChk = engine.debaterPosture.checkDebaterPostureReply(curedPosture!);
  assert(curedPostureChk.status === 'ACCEPT' && curedPostureChk.placed === true, 'Expected posture RETURN ACCEPT');

  // Bad Case 2: Drive real 425793367 stepDebate through ROUND_D1 -> ROUND_C1 -> ROUND_D2 -> ROUND_C2.
  // ROUND_C2 injects 'bad_pin' -> real 425793367 resend gate catches PIN and routes to ROUND_C2B -> debaters cures on ROUND_C2B!
  const { calls, transports } = makeOfflineTransports(cp, data, debaters);
  cp = await engine.runner.stepDebate(cp, transports); // ROUND_D1
  cp = await engine.runner.stepDebate(cp, transports); // ROUND_C1
  cp = await engine.runner.stepDebate(cp, transports); // ROUND_D2
  cp = await engine.runner.stepDebate(cp, transports); // ROUND_C2 -> sets stage_cursor = ROUND_C2B!
  assert(
    cp.stage_cursor === 'ROUND_C2B',
    `Expected real 425793367 engine to route ROUND_C2 (bad_pin fault) to ROUND_C2B, got ${cp.stage_cursor}`,
  );
  cp = await engine.runner.stepDebate(cp, transports); // ROUND_C2B -> debaters cures fault and advances!

  const c2Calls = calls.filter(c => c.stage === 'ROUND_C2' || c.stage === 'ROUND_C2B');
  assert(
    c2Calls.some(c => c.stage === 'ROUND_C2') && c2Calls.some(c => c.stage === 'ROUND_C2B'),
    `Expected real 425793367 engine to trigger ROUND_C2B send-back on bad_pin fault, got calls: ${JSON.stringify(calls)}`,
  );
  assert(
    cp.stage_cursor !== 'ROUND_C2B' && !/Obadiah 1:1/i.test(cp.rounds.DR2),
    `Expected ROUND_C2B send-back to cure PIN fault and advance cleanly (cursor=${cp.stage_cursor})`,
  );

  // Bad Case 3: Link-round format fault on ROUND_C3 caught by real 425793367 checkLinkRoundFormat, cured on ROUND_C3B!
  const badC3 = debaters.respond(cp, {
    stage: 'ROUND_C3',
    seat: 'challenger',
    messages: [{ role: 'user', content: 'Examine your links.' }],
  });
  const badC3Fmt = engine.stagesRounds.checkLinkRoundFormat(badC3!, 'C');
  assert(badC3Fmt.fault === true, `Expected checkLinkRoundFormat fault=true on bad ROUND_C3, got ${JSON.stringify(badC3Fmt)}`);

  const curedC3 = debaters.respond(cp, {
    stage: 'ROUND_C3B',
    seat: 'challenger',
    messages: [{ role: 'user', content: 'Send-back: your Round 3 held no LINK n: block. Rewrite in Link Examination form.' }],
  });
  const curedC3Fmt = engine.stagesRounds.checkLinkRoundFormat(curedC3!, 'C');
  assert(curedC3Fmt.fault === false, `Expected cured ROUND_C3B to pass checkLinkRoundFormat, got ${JSON.stringify(curedC3Fmt)}`);

  return {
    posture_fault_caught: badPostureChk.status === 'FAULT',
    posture_faults: badPostureChk.faults,
    posture_return_cured: curedPostureChk.status === 'ACCEPT',
    engine_c2_sendback_stages: c2Calls.map(c => c.stage),
    c2_cured_advances_to: cp.stage_cursor,
    c3_format_fault_caught: badC3Fmt.fault,
    c3_format_fault_reasons: badC3Fmt.why,
    c3_sendback_cured: !curedC3Fmt.fault,
  };
}

async function main() {
  const t0 = Date.now();
  const engine = await loadCommitEngine(ENGINE_COMMIT);
  const baseMaterial = readMaterial('start_2026-12-26_0849.json.gz');

  const good = await runGoodCase(engine, baseMaterial);
  const bad = await runBadCase(engine, baseMaterial);

  console.log('=== TEST_DEBATERS PROOF (SIMULATION, NOT A LIVE DEBATE) ===');
  console.log(`engine: ${engine.sha.slice(0, 9)} (${engine.enabled.length} switches on) | elapsed: ${Date.now() - t0} ms | model cost $0`);
  console.log('\n[1] GOOD CASE (real 425793367 posture + rounds D1..C4 + grants + QR + non-debater null):');
  console.log(JSON.stringify(good, null, 2));
  console.log('\n[2] BAD CASE (real 425793367 posture fault -> return, ROUND_C2 bad_pin -> ROUND_C2B send-back + cure, C3 link format fault -> cure):');
  console.log(JSON.stringify(bad, null, 2));
  console.log('\nALL TEST_DEBATERS CHECKS PASSED.');
}

main().catch(err => {
  console.error('TEST_DEBATERS FAILED:', err);
  process.exit(1);
});
