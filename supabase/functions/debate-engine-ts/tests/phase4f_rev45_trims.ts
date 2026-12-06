import { SCHEMA_VERSION, SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import {
  b7Cure,
  buildCloseEnforcerSkippedRecord,
  ENF_STATUS,
  enfLive,
  enfSilent,
  enfStatus,
  enfTrialWhy,
  enfUncured,
  evaluateCloseEnforcerGate,
  evaluateTrialSkippedCureItem,
  filterCurePromptItems,
  filterEnforcerFollowupRows,
} from '../core/cure.ts';
import { evaluateDebaterResendGate } from '../core/round_audit.ts';
import {
  isSendBackSilenceExempt,
  prioritizeSendBackItems,
  sendBackRecordLabel,
  sendBackRulePriority,
  shouldInjectAssumeSendBack,
} from '../core/sendback.ts';
import { handleRequest } from '../index.ts';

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
  console.log(`=== TRUTH Debate Engine TS -- Phase 4f Rev 45 v2 Trims A/C/D Parity Suite (v${SERVICE_VERSION}) ===`);

  // 0. Service version & contract sanity
  assert(
    /^0\.(?:[7-9]|[1-9]\d+)\.\d+$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
    'P4f-0: SERVICE_VERSION >= 0.7.3 with 20 supported handlers',
    `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
  );

  // 1. Trim A (REV45-TRIM-A): Strip TRIAL (K-*) from LLM Cure prompts & prevent silent/FUM traps
  {
    const trialOnly = [
      { rule: 'K-LB', link: 'D1' },
      { rule: 'K-W', link: 'D2' },
      { rule: 'K-CMT', link: 'D3' },
    ];
    const rTrial = filterCurePromptItems(trialOnly, false);
    assert(
      rTrial.liveItems.length === 0 &&
        rTrial.skipLlm === true &&
        rTrial.trialOnlySkip === true &&
        rTrial.strippedCount === 3 &&
        rTrial.allItems.every(x => x.trial_skipped === true),
      'P4f-1a (Trim A): TRIAL-only cure batch skips LLM completely (skipLlm=true, trialOnlySkip=true)',
    );

    const mixed = [
      { rule: 'K-V', link: 'D1' },
      { rule: 'K-W', link: 'D2' },
      { rule: 'K-CMT', link: 'D3' },
      { rule: 'K-LB', link: 'D4' },
    ];
    const rMixed = filterCurePromptItems(mixed, false);
    assert(
      rMixed.liveItems.length === 1 &&
        rMixed.liveItems[0].rule === 'K-V' &&
        rMixed.skipLlm === false &&
        rMixed.trialOnlySkip === false &&
        rMixed.strippedCount === 3 &&
        rMixed.allItems.filter(x => x.trial_skipped === true).length === 3,
      'P4f-1b (Trim A): mixed LIVE+TRIAL batch strips TRIAL from liveItems while tagging trial_skipped on allItems',
    );

    // Wrong-if trap: LIB[1056] short-circuit prevents silent=true & drv_uncured++ on stripped TRIAL items
    const strippedItem = rMixed.allItems.find(x => x.rule === 'K-W')!;
    const vShort = evaluateTrialSkippedCureItem(strippedItem, false);
    const simulated = [
      { rule: 'K-V', status: 'CURED', silent: false },
      { rule: 'K-W', status: vShort.status, silent: vShort.silent, trial_skipped: vShort.trial_skipped },
    ];
    assert(
      vShort.handled === true &&
        vShort.status === 'UNCURED' &&
        vShort.trial_skipped === true &&
        vShort.silent === false &&
        enfSilent(simulated[1]) === false &&
        enfUncured(simulated) === 0 &&
        /skipped LLM cure under cure_trial_resend=false/.test(enfTrialWhy(simulated[1])),
      'P4f-1c (Trim A wrong-if): LIB[1056] short-circuit prevents silent disqualification and drv_uncured increment',
    );

    // Opt-in override cureTrialResend=true preserves all items
    const rOptIn = filterCurePromptItems(mixed, true);
    assert(
      rOptIn.liveItems.length === 4 && rOptIn.strippedCount === 0 && rOptIn.trialOnlySkip === false,
      'P4f-1d (Trim A): opt-in cureTrialResend=true preserves all LIVE+TRIAL items',
    );
  }

  // 2. Rev 45 v2 (Trim B dropped per WALL-14391): Close Enforcer LLM stays enabled by default
  {
    const gDefault = evaluateCloseEnforcerGate({ run_token: 'ODV1-45417-test' });
    const gNull = evaluateCloseEnforcerGate(null);
    assert(
      gDefault.cec_skip === false &&
        gDefault.run_token === 'ODV1-45417-test' &&
        gNull.cec_skip === false &&
        gNull.run_token === null,
      'P4f-2a (Rev 45 v2 Trim B dropped): Close Enforcer stays enabled by default (cec_skip=false)',
    );

    const gOptOut = evaluateCloseEnforcerGate({ close_enforcer_llm: false, run_token: 'ODV1-45417-test' });
    const rec = buildCloseEnforcerSkippedRecord(gOptOut.run_token, gOptOut.why);
    assert(
      gOptOut.cec_skip === true &&
        gOptOut.run_token === 'ODV1-45417-test' &&
        rec.cec.skipped === true &&
        Array.isArray(rec.cec.confirmed) &&
        rec.cec.confirmed.length === 0 &&
        Array.isArray(rec.cec.rows) &&
        rec.cec.rows.length === 0 &&
        Array.isArray(rec.cec.no_answer) &&
        Array.isArray(rec.cec.errors) &&
        rec.cec_log.length === 1 &&
        rec.cec_log[0].item === 'SKIPPED' &&
        rec.cec_log[0].rule === 'E-CLOSECON' &&
        rec.cec_log[0].cure_status === 'NOT CHECKED',
      'P4f-2b (Rev 45 v2): explicit close_enforcer_llm=false returns cec_skip=true with non-null skipped record',
    );
  }

  // 3. Trim C (REV45-TRIM-C): Disable pkgLAYB-only debater round re-calls (symmetric D & C)
  {
    const layOnly = evaluateDebaterResendGate({
      bar_pass: true,
      lay_flagged: true,
      lay_check: { flagged: 2, hints: ['L2 tag'] },
    });
    assert(
      layOnly.resend === false &&
        layOnly.lay_only_suppressed === true &&
        layOnly.piggyback_lay_note === false &&
        layOnly.lay_check !== null,
      'P4f-3a (Trim C): pkgLAYB-only flag suppresses extra debater re-call while preserving lay_check audit payload',
    );

    const barPlusLay = evaluateDebaterResendGate({
      bar_pass: false,
      lay_flagged: true,
      lay_check: { flagged: 1 },
    });
    const pinOnly = evaluateDebaterResendGate({ bar_pass: true, lay_flagged: false, pin_count: 1 });
    const pressOnly = evaluateDebaterResendGate({ bar_pass: true, lay_flagged: false, unaddressed_count: 2 });
    const plyOn = evaluateDebaterResendGate({ bar_pass: true, lay_flagged: false, ply_flagged: true, ply_resend: true });
    const plyOff = evaluateDebaterResendGate({ bar_pass: true, lay_flagged: false, ply_flagged: true, ply_resend: false });
    assert(
      barPlusLay.resend === true &&
        barPlusLay.piggyback_lay_note === true &&
        pinOnly.resend === true &&
        pressOnly.resend === true &&
        plyOn.resend === true &&
        plyOff.resend === false,
      'P4f-3b (Trim C): BAR/PIN/PRESS_LIST/PLY(enabled) still trigger resend and piggyback LAY note cleanly',
    );

    const layOptIn = evaluateDebaterResendGate({
      bar_pass: true,
      lay_flagged: true,
      layb_resend: true,
    });
    assert(
      layOptIn.resend === true && layOptIn.reasons.includes('LAYB') && layOptIn.lay_only_suppressed === false,
      'P4f-3c (Trim C): opt-in layb_resend=true re-enables LAYB-only debater resend',
    );
  }

  // 4. Trim D (REV45-TRIM-D): d1 (K-W / K-CMT -> TRIAL) + d2 (E-ASSUME advisory-only)
  {
    assert(
      ENF_STATUS['K-W'] === 'TRIAL' &&
        ENF_STATUS['K-CMT'] === 'TRIAL' &&
        enfStatus('K-W') === 'TRIAL' &&
        enfStatus('K-CMT') === 'TRIAL' &&
        !enfLive({ rule: 'K-W' }) &&
        !enfLive({ rule: 'K-CMT' }) &&
        enfLive({ rule: 'K-V' }) &&
        enfLive({ rule: 'K-F' }) &&
        enfLive({ rule: 'K-S3' }) &&
        enfLive({ rule: 'K-CON' }),
      'P4f-4a (Trim D-d1): K-W and K-CMT demoted to TRIAL while K-V/K-F/K-S3/K-CON stay LIVE',
    );

    const enfRows = [
      { id: 1, rule: 'K-W' },
      { id: 2, rule: 'K-CMT' },
      { id: 3, rule: 'K-S3' },
      { id: 4, rule: 'K-LB' },
    ];
    const keptEnf = filterEnforcerFollowupRows(enfRows);
    assert(
      keptEnf.length === 1 && keptEnf[0].rule === 'K-S3',
      'P4f-4b (Trim D-d1 wrong-if): Enforcer follow-up filter drops K-W/K-CMT and keeps only K-S3',
    );

    assert(
      shouldInjectAssumeSendBack() === false &&
        shouldInjectAssumeSendBack(true) === true &&
        sendBackRulePriority({ rule: 'E-ASSUME' }) === 4 &&
        sendBackRulePriority({ rule: 'E-ASSUME' }, true) === 0 &&
        isSendBackSilenceExempt({ rule: 'E-ASSUME' }) === true &&
        isSendBackSilenceExempt({ rule: 'E-ASSUME' }, true) === false &&
        isSendBackSilenceExempt({ rule: 'E-PREM' }) === false &&
        sendBackRecordLabel({ acx: true }) === ' | CURE (ASSUMPTION TRIAL, pkgACX): ' &&
        sendBackRecordLabel({ acx: true, acxLive: true }) === ' | CURE (ASSUMPTION ENFORCED, pkgACX): ',
      'P4f-4c (Trim D-d2): E-ASSUME skipped from Send-Back, Tier 4 advisory, silence-exempt, TRIAL label by default',
    );

    const items = [
      { id: 'assume_1', rule: 'E-ASSUME' },
      { id: 'ans_1', rule: 'E-ANS' },
      { id: 'prem_1', rule: 'E-PREM' },
    ];
    const sorted = prioritizeSendBackItems(items, 2);
    assert(
      sorted.length === 2 && sorted[0].id === 'prem_1' && sorted[1].id === 'ans_1',
      'P4f-4d (Trim D-d2): E-ASSUME never displaces enforced Tier 0/2 items under Rev 45 default priority',
    );

    // Wrong-if trap: pkgNSG/pkgBNS/pkgEB7 lock from acx.facts stays 100% active even when E-ASSUME is advisory-only
    const b7LockedRes = b7Cure(
      {
        sid: 'S1',
        b7: {
          side: 'DEFENDER',
          n: 2,
          refs: ['matthew 1:25'],
          verses: 'Matthew 1:25',
          round: 'CR',
        },
      },
      { ans: 'CHANGE', to: 'CONCEDED LINKS: NONE' },
      [],
      true,
    );
    assert(
      b7LockedRes.status === 'UNCURED' && /both_not_stated/.test(b7LockedRes.why),
      'P4f-4e (Trim D-d2 wrong-if): pkgNSG/pkgBNS both_not_stated lock stays active in b7Cure while E-ASSUME is advisory',
    );
  }

  // 5. HTTP End-to-End Integration for new Rev 45 Trim handler operations
  {
    const tok = 'test-rev45-trims-token';
    const hdrs = { 'content-type': 'application/json', authorization: `Bearer ${tok}` };
    const r1 = await handleRequest(
      new Request('http://localhost/debate-engine-ts/v1/execute/cure-unwrap', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          schema_version: SCHEMA_VERSION,
          input: {
            operation: 'filter_cure_items',
            items: [{ rule: 'K-W' }, { rule: 'K-CMT' }, { rule: 'K-V' }],
          },
        }),
      }),
      { authToken: tok },
    );
    const d1 = (await r1.json()) as {
      ok: boolean;
      service_version: string;
      data: { liveItems: unknown[]; strippedCount: number; skipLlm: boolean };
    };
    assert(
      r1.status === 200 &&
        d1.ok &&
        /^0\.(?:[7-9]|[1-9]\d+)\.\d+$/.test(d1.service_version) &&
        d1.data.liveItems.length === 1 &&
        d1.data.strippedCount === 2 &&
        d1.data.skipLlm === false,
      'P4f-5a: HTTP /v1/execute/cure-unwrap (filter_cure_items) works end-to-end under >=0.7.3',
      `status=${r1.status} body=${JSON.stringify(d1)}`,
    );

    const r2 = await handleRequest(
      new Request('http://localhost/debate-engine-ts/v1/execute/cure-unwrap', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          schema_version: SCHEMA_VERSION,
          input: {
            operation: 'close_enforcer_gate',
            init_seats: { run_token: 'ODV1-REV45-HTTP' },
          },
        }),
      }),
      { authToken: tok },
    );
    const d2 = (await r2.json()) as {
      ok: boolean;
      data: { cec_skip: boolean; skipped_record: { cec: { skipped: boolean } } | null };
    };
    const r2Off = await handleRequest(
      new Request('http://localhost/debate-engine-ts/v1/execute/cure-unwrap', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          schema_version: SCHEMA_VERSION,
          input: {
            operation: 'close_enforcer_gate',
            init_seats: { run_token: 'ODV1-REV45-HTTP', close_enforcer_llm: false },
          },
        }),
      }),
      { authToken: tok },
    );
    const d2Off = (await r2Off.json()) as {
      ok: boolean;
      data: { cec_skip: boolean; skipped_record: { cec: { skipped: boolean } } | null };
    };
    assert(
      r2.status === 200 &&
        d2.ok &&
        d2.data.cec_skip === false &&
        d2.data.skipped_record === null &&
        r2Off.status === 200 &&
        d2Off.ok &&
        d2Off.data.cec_skip === true &&
        d2Off.data.skipped_record?.cec.skipped === true,
      'P4f-5b: HTTP /v1/execute/cure-unwrap (close_enforcer_gate) defaults to cec_skip=false and honors explicit close_enforcer_llm=false',
      `default=${JSON.stringify(d2)} off=${JSON.stringify(d2Off)}`,
    );

    const r3 = await handleRequest(
      new Request('http://localhost/debate-engine-ts/v1/execute/round-audit', {
        method: 'POST',
        headers: hdrs,
        body: JSON.stringify({
          schema_version: SCHEMA_VERSION,
          input: {
            operation: 'debater_resend_gate',
            resend_gate: { bar_pass: true, lay_flagged: true, lay_check: { n: 1 } },
          },
        }),
      }),
      { authToken: tok },
    );
    const d3 = (await r3.json()) as {
      ok: boolean;
      data: { resend: boolean; lay_only_suppressed: boolean };
    };
    assert(
      r3.status === 200 && d3.ok && d3.data.resend === false && d3.data.lay_only_suppressed === true,
      'P4f-5c: HTTP /v1/execute/round-audit (debater_resend_gate) suppresses pkgLAYB-only re-calls',
      `status=${r3.status} body=${JSON.stringify(d3)}`,
    );
  }

  console.log(`\nPhase 4f (Rev 45 v2 Trims A/C/D Parity v0.7.3) Summary: ${passed} passed, ${failed} failed`);
  if (failed > 0) throw new Error(`Phase 4f suite failed with ${failed} failure(s)`);
}

main();
