import { SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import { checkCloseClaimInPriorRounds } from '../core/cure.ts';
import {
  checkEcwQuoteGrounded,
  extractAtIssueLines,
  resolvePremiseCardLinkId,
} from '../core/sendback.ts';
import { runCallCostsCollect } from '../handlers/call_costs.ts';
import { createInitialCheckpoint, runDebateToCompletion } from '../orchestrator/runner.ts';
import { createMockTransports } from '../orchestrator/transports.ts';

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string, detail = ''): void {
  if (cond) {
    passed++;
    console.log(`PASS: ${label}`);
  } else {
    failed++;
    console.error(`FAIL: ${label}${detail ? ` -- ${detail}` : ''}`);
  }
}

async function main(): Promise<void> {
  console.log(`=== TRUTH Debate Engine TS -- Phase 5b Rev 46 Parity & Run 45606 Cleanups (v${SERVICE_VERSION}) ===`);

  // P5b-0: Service version
  assert(
    /^0\.(?:[8-9]|[1-9]\d+)\.\d+$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
    'P5b-0: SERVICE_VERSION >= 0.8.1 with 20 supported handlers',
    `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
  );

  // P5b-1: handlers/call_costs.ts post-save DB call_costs parity (usd, w1, w5, cr, i, o)
  {
    const postSaveSample = [
      { n: 'D1 Call anthropic', k: 0, m: 'm-def', f: 'anthropic' as const, i: 4, o: 11732, cr: 0, w1: 141067, w5: 0, usd: 1.363192 },
      { n: 'D2 Call anthropic', k: 0, m: 'm-def', f: 'anthropic' as const, i: 4, o: 15000, cr: 141067, w1: 78963, w5: 0, usd: 0.912345 },
      { n: 'Panel Judge 3 openrouter', k: 0, m: 'm-j3', f: 'other' as const, i: 109631, o: 66273, cr: 1152, w5: 0, usd: 0.617476 },
    ];
    const res = runCallCostsCollect({ calls: postSaveSample as never });
    const expectedUsd = Number((1.363192 + 0.912345 + 0.617476).toFixed(7));
    assert(
      res.calls.length === 3 &&
        res.totals.billed_cost_usd === expectedUsd &&
        res.totals.cache_read_tokens === 142219 &&
        res.totals.cache_write_tokens === 220030 &&
        res.totals.output_tokens === 93005 &&
        res.totals.cache_hit_pct > 0,
      'P5b-1a: runCallCostsCollect sums post-save DB usd/w1/w5/cr/i/o rows accurately',
      JSON.stringify(res.totals),
    );
  }

  // P5b-2: orchestrator/stages_panel.ts plain-text fallback invokes runParseJudgment({ seat, raw_payload }).summary cleanly
  {
    const plainTextVerdict = [
      'KEYSTONE: D1 STANDS.',
      'DEFENSE STANDING: SELF-SUPPORTED',
      'CHALLENGE STANDING: COLLAPSED',
      'CONCEDED LINKS: NONE',
      'CHALLENGER CONCEDED LINKS: 2 -- Premise 1: UNEXHIBITED; Premise 2: UNEXHIBITED',
      'RESULT: HELD-1, DEFENSE STANDING SELF-SUPPORTED, CHALLENGE STANDING COLLAPSED.',
    ].join('\n');

    const { transports } = createMockTransports({
      onLlmCall(req) {
        if (req.stage === 'ACCEPT_POSTURE') return { text: 'I ACCEPT THIS POSTURE.' };
        if (req.stage === 'PANEL_JUDGING' && req.seat === 'judge_1') {
          return { text: plainTextVerdict };
        }
        return {
          text: JSON.stringify({
            verdict_tag: 'HELD',
            defense_standing: 'SELF-SUPPORTED',
            challenge_standing: 'PROP-DEPENDENT',
            conceded_links: 0,
            challenger_conceded_links: 1,
          }),
        };
      },
    });
    const fin = await runDebateToCompletion(
      createInitialCheckpoint({
        topic: 'Isaiah 28:10 plain-text fallback test',
        defender: { engine: 'oracle_def', profile: 'oracle' },
        challenger: { engine: 'plain_chal', profile: 'plain' },
        run_token: 'ODV1-P5B-FALLBACK',
      }),
      transports,
    );
    const j1 = fin.panel_judgments.find(j => j.seat === 'judge_1');
    assert(
      fin.done === true &&
        fin.stage_cursor === 'DONE' &&
        Boolean(j1) &&
        j1?.framework_verdict === 'HELD' &&
        (j1?.engine_result_word === 'DEFENDER WINS' || j1?.engine_result_word === 'HELD') &&
        j1?.defense_standing === 'SELF-SUPPORTED' &&
        j1?.conceded_links === 0 &&
        Number.isInteger(j1?.challenger_conceded_links),
      'P5b-2: stages_panel.ts parseJudgeSeatResponse plain-text fallback parses via runParseJudgment({ raw_payload }).summary',
      JSON.stringify(j1),
    );
  }

  // P5b-3 (BUG-45606-1): pkgECW AT ISSUE quote grounding accepts AT ISSUE quotes (plain + JSON-wrapped)
  // while rejecting unrelated judgment prose and fabricated quotes
  {
    const judgeText = [
      'POINTS AT ISSUE',
      'P1 -- AT ISSUE: Does Matthew 1:20 name the Holy Ghost as the stated origin of what is conceived in Mary?',
      'P2 -- AT ISSUE: Does Isaiah 7:14 bound the sign to the two kings of Isaiah 7:16?',
      'No premise is VOID in this judgment.',
    ].join('\n');
    const atIssues = extractAtIssueLines(judgeText);
    const grounded = checkEcwQuoteGrounded(
      'Does Matthew 1:20 name the Holy Ghost as the stated origin',
      { roundsText: 'Defender round text.', judgeLine: 'D5 vs C2: DEFENDER LINK BROKEN', atIssueLines: atIssues },
    );
    const unrelatedProse = checkEcwQuoteGrounded(
      'No premise is VOID',
      { roundsText: 'Defender round text.', judgeLine: 'D5 vs C2: DEFENDER LINK BROKEN', atIssueLines: atIssues },
    );
    const fabricated = checkEcwQuoteGrounded(
      'Ruth 4:13 says the LORD gave her conception',
      { roundsText: 'Defender round text.', judgeLine: 'D5 vs C2: DEFENDER LINK BROKEN', atIssueLines: atIssues },
    );

    // JSON-wrapped judgment payload with pretty-printed header AND trailing cure ledger
    // (mirrors real stored verdict_raw shape where JSON.parse(whole) fails on trailing notes)
    const jsonWrapped =
      JSON.stringify(
        {
          verdict_tag: 'BROKEN',
          body: [
            'POINTS AT ISSUE',
            'P1: D1 vs C3 -- DEFENDER: "Quotes 2 Sam 7:12." -- CHALLENGER: "Quotes Matt 1:20." -- AT ISSUE: "Whom does the row name as the origin of the thing conceived in Mary?"',
            'P2: D2 vs C5 -- AT ISSUE: "Does Isaiah 7:14 bound the sign to Isaiah 7:16?"',
            'PREMISES',
            'No premise is VOID.',
          ].join('\n'),
        },
        null,
        2,
      ) + '\n[E-CURE LEDGER: appended post-judgment summary]';
    const jsonAtIssues = extractAtIssueLines(jsonWrapped);
    const jsonGrounded = checkEcwQuoteGrounded(
      'Whom does the row name as the origin of the thing conceived in Mary?',
      { atIssueLines: jsonAtIssues },
    );
    const jsonUnrelated = checkEcwQuoteGrounded('No premise is VOID', { atIssueLines: jsonAtIssues });
    const jsonFabricated = checkEcwQuoteGrounded('Ruth 4:13 says the LORD gave her conception', { atIssueLines: jsonAtIssues });

    assert(
      atIssues.length === 2 &&
        grounded === true &&
        unrelatedProse === false &&
        fabricated === false &&
        jsonAtIssues.length === 2 &&
        jsonAtIssues.every(x => x.length < 140) &&
        jsonGrounded === true &&
        jsonUnrelated === false &&
        jsonFabricated === false,
      'P5b-3 (BUG-45606-1): pkgECW extracts only AT ISSUE clauses (plain + JSON-wrapped w/ trailing ledger), excluding unrelated prose & fabricated quotes',
      JSON.stringify({ atIssues, jsonAtIssues, grounded, unrelatedProse, fabricated, jsonGrounded, jsonUnrelated, jsonFabricated }),
    );
  }

  // P5b-4 (BUG-45606-2 + Wave T v3 BUG-TS17-5): pkgRCD 6.4e-1b (LINK k) header resolution & explicit premiseToLinkMap (no blind Premise p -> D/C p fabrication)
  {
    assert(
      resolvePremiseCardLinkId('RULING -- Premise 3 (LINK 5) -- UNEXHIBITED', 'DEFENDER') === 'D5' &&
        resolvePremiseCardLinkId('RULING -- Premise 6 (LINK 4) -- UNEXHIBITED', 'DEFENDER') === 'D4' &&
        resolvePremiseCardLinkId('RULING -- Premise 2 -- UNEXHIBITED', 'CHALLENGER') === null &&
        resolvePremiseCardLinkId('RULING -- Premise 2 -- UNEXHIBITED', 'CHALLENGER', new Map([[2, 4]])) === 'C4' &&
        resolvePremiseCardLinkId('RULING -- KEYSTONE -- STANDS', 'DEFENDER') === null,
      'P5b-4 (BUG-45606-2 / BUG-TS17-5): resolvePremiseCardLinkId resolves explicit (LINK k) and premiseToLinkMap without fabricating Premise n -> Link n',
    );
  }

  // P5b-5 (BUG-45606-3): Close Enforcer prior-round (R2/R3) guard rejects pre-existing R2/R3 statements
  // (with or without trailing verse refs) while NEVER suppressing genuine closing reversals that share 6+ word prefixes
  {
    const dr2 = [
      "John's filling comes after the bearing promised to his father in Luke 1:13, while the Holy Ghost comes upon Mary before the conceiving.",
      'Matthew 1:18 before they came together refers to cohabitation under one roof.',
      'The seed of David according to the flesh is established by biological paternity.',
    ].join(' ');
    const dr3 = [
      'As shown in R2, came together took and knew are three distinct verbs in Matthew 1.',
      'The Holy Ghost coming upon Mary does not replace Joseph as father.',
    ].join(' ');
    const preExisting = checkCloseClaimInPriorRounds(
      'C4 -- SUPPORTS: while the Holy Ghost comes upon Mary before the conceiving',
      [dr2, dr3],
    );
    const preExistingInlineRef = checkCloseClaimInPriorRounds(
      "C4 -- SUPPORTS: John's filling comes after the bearing promised to his father, while the Holy Ghost comes upon Mary before the conceiving, Luke 1:15 with Luke 1:13.",
      [dr2, dr3],
    );
    const genuineNew = checkCloseClaimInPriorRounds(
      'C4 -- SUPPORTS: Joseph and Mary never resided together until after Egypt',
      [dr2, dr3],
    );
    // Adversarial controls: genuine closing reversals sharing 6+ word verse/subject prefixes with R2/R3
    const revKjvPrefix = checkCloseClaimInPriorRounds(
      'C4 -- SUPPORTS: Matthew 1:18 before they came together proves no human father was involved',
      [dr2, dr3],
    );
    const revD3Prefix = checkCloseClaimInPriorRounds(
      'C4 -- SUPPORTS: came together took and knew are all references to biological union',
      [dr2, dr3],
    );
    const revFlippedNegation = checkCloseClaimInPriorRounds(
      'C4 -- SUPPORTS: the Holy Ghost coming upon Mary replaces Joseph as father',
      [dr2, dr3],
    );
    const revBiblicalPhrase = checkCloseClaimInPriorRounds(
      'C4 -- SUPPORTS: the seed of David according to the flesh is satisfied by legal adoption alone',
      [dr2, dr3],
    );
    assert(
      preExisting.prior === true &&
        /NOT CONFIRMED \(already stated in R2\/R3/.test(preExisting.verdict_note) &&
        preExistingInlineRef.prior === true &&
        /NOT CONFIRMED \(already stated in R2\/R3/.test(preExistingInlineRef.verdict_note) &&
        genuineNew.prior === false &&
        /CONFIRMED/.test(genuineNew.verdict_note) &&
        revKjvPrefix.prior === false &&
        revD3Prefix.prior === false &&
        revFlippedNegation.prior === false &&
        revBiblicalPhrase.prior === false,
      'P5b-5 (BUG-45606-3): prior-round guard catches Run 45606 C4 inline-ref repeat and preserves all 4 genuine 6+ word prefix reversals',
      JSON.stringify({ preExisting, preExistingInlineRef, revKjvPrefix, revD3Prefix, revFlippedNegation, revBiblicalPhrase }),
    );
  }

  console.log(`\nPhase 5b (Rev 46 Parity v${SERVICE_VERSION}) Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) throw new Error(`Phase 5b suite failed with ${failed} failure(s)`);
}

main();
