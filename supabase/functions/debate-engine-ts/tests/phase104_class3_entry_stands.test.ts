import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';
import {
  applyPhase2DebaterSystemPrompt,
  applyP5ResponseUpdates,
  buildStudentBadTestimonyReportJson,
  DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
  matchDualReaderEntries,
  PHASE2_ADMIN_STANDS_ENABLED,
  PHASE2_B1_ADMIN_STANDS_RULE,
  PHASE2_B1_BAD_TESTIMONY_RULE,
  PHASE2_B1_TWO_READERS_RULE,
  PHASE2_BACKUP_P2_CHECK_1A_CLASS3_RULE,
  PHASE2_BACKUP_P2_CHECK_1A_LEGACY,
  PHASE2_BACKUP_P2_PROMPT,
  PHASE2_BACKUP_P2_PROMPT_CLASS3_RULE,
  PHASE2_BACKUP_P2_PROMPT_LEGACY,
  PHASE2_STOOD_WITHOUT_OBJECTION_NOTE,
  renderBadTestimonyDashboardTranscriptSection,
  renderStudentBadTestimonyReportSection,
  type BadTestimonyClass,
  type BadTestimonyDashboardState,
  type BadTestimonyValidatedEntry,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';

const md5 = (s: string) => crypto.createHash('md5').update(s.replace(/\r\n/g, '\n'), 'utf8').digest('hex');
const EXACT_MARK = 'Entered by the first reader. The second reader was shown it and did not object.';
const EXACT_SEC1_NEW =
  'A line is entered when two readers, each alone, find it, or, for (3), when the first reader finds it and the second, shown it, does not object; and it counts one.';
const EXACT_SEC2_NEW =
  "(a) CLASS 3 where the gloss is given, OR the added words only say the age or stage of life of the person the word names, marriageable age included, OR the quote is not a lexical word definition. A gloss is given only when the sheet's entry for that same Hebrew or Greek word and the quoted rows in which that same Hebrew or Greek word stands, taken together, give every part of it.";

function mkValidated(
  cls: BadTestimonyClass,
  quote: string,
  step1Idx = 0,
): BadTestimonyValidatedEntry {
  return {
    run: 'ODV1-c3-test',
    side: 'DEFENDER',
    round: 'CR2',
    opened_round: 'CR2',
    quote,
    class: cls,
    status_at_close: 'OPEN',
    curing_quote: null,
    reason: 'Test reason.',
    step1_idx: step1Idx,
    orig_step1_idx: step1Idx,
    card: {
      l1_verse: 'Matthew 1:23',
      l2_lexicon: {
        strong: cls === 'CLASS 3' ? 'G3933' : 'NONE',
        served_gloss_check: cls === 'CLASS 3' ? 'OUTSIDE_SHEET' : 'NOT_AT_ISSUE',
        served_gloss_snippet: null,
      },
      l3_support: 'NONE_CITED',
      l4_footing: {
        tagged_l4: false,
        lower_layers_shown: 1,
        presupposes_final_answer: cls === 'CLASS 1',
        disputed_ground_used: cls === 'CLASS 1' ? 'without any man' : null,
      },
      establishment: `${cls} establishment.`,
    },
    layer_audit: {
      has_l1: true,
      has_l2: cls === 'CLASS 3',
      has_l3: false,
      block_has_l4: false,
      quote_in_l4_text: false,
      has_l4_mark: false,
      computed_lower_layers: cls === 'CLASS 3' ? 2 : 1,
      model_reported_lower_layers: 1,
      lower_layers_mismatch: false,
    },
  };
}

function renderOdv1Card(rep: unknown): string {
  const odv1Path = path.resolve(import.meta.dirname, '../../../../vercel-dashboard/public/odv1.js');
  const src = fs.readFileSync(odv1Path, 'utf8');
  const fnStart = src.indexOf('function renderBadTestimonyStudentReportCard(rep){');
  assert.ok(fnStart >= 0, 'renderBadTestimonyStudentReportCard must exist in odv1.js');
  const fnEnd = src.indexOf('function odOpen(id){', fnStart);
  assert.ok(fnEnd > fnStart);
  const fnSrc = src.slice(fnStart, fnEnd);
  const sandbox = {
    esc: (s: unknown) =>
      String(s ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;'),
    rep,
    out: '',
  };
  vm.runInNewContext(`${fnSrc}\nout = renderBadTestimonyStudentReportCard(rep);`, sandbox);
  return sandbox.out;
}

test('C3-1: Default OFF keeps 100% legacy behavior (no Class 3 single-reader standing, legacy B1 & P2 text)', () => {
  assert.equal(PHASE2_ADMIN_STANDS_ENABLED, false);
  assert.equal(PHASE2_B1_BAD_TESTIMONY_RULE, PHASE2_B1_TWO_READERS_RULE);
  assert.equal(md5(PHASE2_B1_BAD_TESTIMONY_RULE), '2ba10d93c9fa2ecdb69092c545d60444');
  assert.equal(PHASE2_BACKUP_P2_PROMPT, PHASE2_BACKUP_P2_PROMPT_LEGACY);
  assert.equal(md5(PHASE2_BACKUP_P2_PROMPT), 'ecd9e0c051e9c19289e3d8d485c82abe');
  assert.ok(PHASE2_BACKUP_P2_PROMPT.includes(PHASE2_BACKUP_P2_CHECK_1A_LEGACY));
  assert.ok(!PHASE2_BACKUP_P2_PROMPT.includes(EXACT_SEC2_NEW));

  // Verify exact 23d1d6ee7 Section 1, 2, 3 constants match verbatim:
  assert.ok(PHASE2_B1_ADMIN_STANDS_RULE.includes(EXACT_SEC1_NEW));
  assert.equal(PHASE2_BACKUP_P2_CHECK_1A_CLASS3_RULE, EXACT_SEC2_NEW);
  assert.ok(PHASE2_BACKUP_P2_PROMPT_CLASS3_RULE.includes(EXACT_SEC2_NEW));
  assert.equal(PHASE2_BACKUP_P2_PROMPT_CLASS3_RULE.length - PHASE2_BACKUP_P2_PROMPT_LEGACY.length, 112);
  assert.equal(PHASE2_STOOD_WITHOUT_OBJECTION_NOTE, EXACT_MARK);

  // Switch OFF: unflagged CLASS 3 admin-only entry stays DISPUTED (count=0, stood_without_objection unset).
  const q = 'parthenos means a maiden who has never known any man.';
  const e3 = mkValidated('CLASS 3', q, 0);
  const ledger = matchDualReaderEntries([e3], [], [], 2, { CR2: q }, null, {
    ok: true,
    shownStep1Idxs: new Set([0]),
    flaggedStep1Idxs: new Set(),
  });
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].status, 'DISPUTED');
  assert.equal(ledger[0].count, 0);
  assert.equal(ledger[0].stood_without_objection, undefined);

  // Debater prompt with switch OFF gets legacy sentence.
  const debPrompt = applyPhase2DebaterSystemPrompt('BASE', 'plain', true);
  assert.ok(debPrompt.includes('A line is entered when two readers, each alone, find it, and it counts one.'));
  assert.ok(!debPrompt.includes('for (3)'));
});

test('C3-2: Switch ON allows CLASS 3 only, blocks CLASS 1/2/4 & any objection, sets stood_without_objection at both :5948 and :5925, survives :6203, serves exact 23d1d6ee7 text', () => {
  const btdPath = path.resolve(import.meta.dirname, '../core/bad_testimony_dashboard.ts');
  const stagePath = path.resolve(import.meta.dirname, '../orchestrator/stages_dashboard.ts');
  const panelPromptsPath = path.resolve(import.meta.dirname, '../prompts/panel_prompts.ts');
  const btdUrl = 'file:///' + btdPath.replace(/\\/g, '/');
  const stageUrl = 'file:///' + stagePath.replace(/\\/g, '/');
  const panelUrl = 'file:///' + panelPromptsPath.replace(/\\/g, '/');

  const script = `
    import assert from 'node:assert/strict';
    import * as btd from ${JSON.stringify(btdUrl)};
    import * as stg from ${JSON.stringify(stageUrl)};
    import * as pp from ${JSON.stringify(panelUrl)};

    assert.equal(btd.PHASE2_ADMIN_STANDS_ENABLED, true);
    assert.ok(btd.PHASE2_B1_BAD_TESTIMONY_RULE.includes(${JSON.stringify(EXACT_SEC1_NEW)}));
    assert.ok(btd.PHASE2_BACKUP_P2_PROMPT.includes(${JSON.stringify(EXACT_SEC2_NEW)}));

    // Debater & Judge prompts both receive exact 23d1d6ee7 Section 1 sentence when ON:
    const debSys = btd.applyPhase2DebaterSystemPrompt('BASE', 'plain', true);
    assert.ok(debSys.includes(${JSON.stringify(EXACT_SEC1_NEW)}));
    const judgeSys = pp.buildJudgePhase2PostureAdditions
      ? String(pp.buildJudgePhase2PostureAdditions({ concedeByCountEnabled: true }))
      : btd.PHASE2_B1_BAD_TESTIMONY_RULE;
    assert.ok(judgeSys.includes(${JSON.stringify(EXACT_SEC1_NEW)}));

    const mk = (cls, quote, idx) => ({
      run: 'ODV1-c3-on', side: 'DEFENDER', round: 'CR2', opened_round: 'CR2',
      quote, class: cls, status_at_close: 'OPEN', curing_quote: null, reason: 'r',
      step1_idx: idx, orig_step1_idx: idx,
      card: {
        l1_verse: 'Matthew 1:23',
        l2_lexicon: { strong: cls === 'CLASS 3' ? 'G3933' : 'NONE', served_gloss_check: cls === 'CLASS 3' ? 'OUTSIDE_SHEET' : 'NOT_AT_ISSUE', served_gloss_snippet: null },
        l3_support: 'NONE_CITED',
        l4_footing: { tagged_l4: false, lower_layers_shown: 2, presupposes_final_answer: cls === 'CLASS 1', disputed_ground_used: cls === 'CLASS 1' ? 'g' : null },
        establishment: cls + ' est.',
      },
    });

    const q1 = 'Circular line for CLASS 1 check.';
    const q2 = 'Unstated fact line for CLASS 2 check.';
    const q3 = 'parthenos means maiden who has not known a man.';
    const q4 = 'Silent retreat line for CLASS 4 check.';
    const rounds = { CR2: [q1, q2, q3, q4].join('\\n'), CR3: 'Defender CR3 claims prior layers.' };

    // 1) New row (:5948): CLASS 3 stands with stood_without_objection=true; CLASS 1, 2, 4 stay DISPUTED!
    const all4 = [mk('CLASS 1', q1, 0), mk('CLASS 2', q2, 1), mk('CLASS 3', q3, 2), mk('CLASS 4', q4, 3)];
    const res1 = btd.matchDualReaderEntries(all4, [], [], 2, rounds, null, {
      ok: true, shownStep1Idxs: new Set([0, 1, 2, 3]), flaggedStep1Idxs: new Set(),
    });
    assert.equal(res1.find(e => e.class === 'CLASS 1').status, 'DISPUTED');
    assert.equal(res1.find(e => e.class === 'CLASS 1').stood_without_objection, undefined);
    assert.equal(res1.find(e => e.class === 'CLASS 2').status, 'DISPUTED');
    assert.equal(res1.find(e => e.class === 'CLASS 2').stood_without_objection, undefined);
    assert.equal(res1.find(e => e.class === 'CLASS 4').status, 'DISPUTED');
    assert.equal(res1.find(e => e.class === 'CLASS 4').stood_without_objection, undefined);
    const c3Row = res1.find(e => e.class === 'CLASS 3');
    assert.equal(c3Row.status, 'OPEN');
    assert.equal(c3Row.count, 1);
    assert.equal(c3Row.stood_without_objection, true);
    assert.equal(c3Row.luna_reading, 'REVIEWED IN P2: NO OBJECTION');

    // 2) Sticky backup_objected (WALL-17477 / WALL-17480):
    // 2a) Real objection on CLASS 3 (ok, shown, flagged) sets backup_objected=true; later silence stays DISPUTED, count=0!
    const disputedC3 = btd.matchDualReaderEntries([mk('CLASS 3', q3, 0)], [], [], 2, rounds, null, {
      ok: true, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set([0]),
    });
    assert.equal(disputedC3[0].status, 'DISPUTED');
    assert.equal(disputedC3[0].count, 0);
    assert.equal(disputedC3[0].stood_without_objection, undefined);
    assert.equal(disputedC3[0].backup_objected, true);

    const objectedThenSilentR3 = btd.matchDualReaderEntries([mk('CLASS 3', q3, 0)], [], disputedC3.map(e => ({ ...e })), 3, rounds, null, {
      ok: true, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set(),
    });
    assert.equal(objectedThenSilentR3.length, 1);
    assert.equal(objectedThenSilentR3[0].status, 'DISPUTED');
    assert.equal(objectedThenSilentR3[0].count, 0);
    assert.equal(objectedThenSilentR3[0].stood_without_objection, undefined);
    assert.equal(objectedThenSilentR3[0].backup_objected, true);

    // 2b) After Round 4: objected line + silence stays DISPUTED, count=0, NO NOT_SHOWN row!
    const objectedThenSilentR4 = btd.matchDualReaderEntries([mk('CLASS 3', q3, 0)], [], disputedC3.map(e => ({ ...e })), 4, rounds, null, {
      ok: true, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set(),
    });
    assert.equal(objectedThenSilentR4.length, 1);
    assert.equal(objectedThenSilentR4[0].status, 'DISPUTED');
    assert.equal(objectedThenSilentR4[0].count, 0);
    assert.equal(objectedThenSilentR4[0].backup_objected, true);

    // 2c) Lost review (ok=false) does NOT lock; later silent review upgrades to OPEN, count=1, stood_without_objection=true!
    const lostReviewC3 = btd.matchDualReaderEntries([mk('CLASS 3', q3, 0)], [], [], 2, rounds, null, {
      ok: false, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set([0]),
    });
    assert.equal(lostReviewC3[0].status, 'DISPUTED');
    assert.equal(lostReviewC3[0].count, 0);
    assert.equal(lostReviewC3[0].backup_objected, undefined);

    const lostThenSilentR3 = btd.matchDualReaderEntries([mk('CLASS 3', q3, 0)], [], lostReviewC3.map(e => ({ ...e })), 3, rounds, null, {
      ok: true, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set(),
    });
    assert.equal(lostThenSilentR3.length, 1);
    assert.equal(lostThenSilentR3[0].status, 'OPEN');
    assert.equal(lostThenSilentR3[0].count, 1);
    assert.equal(lostThenSilentR3[0].stood_without_objection, true);
    assert.equal(lostThenSilentR3[0].backup_objected, undefined);

    // 2d) Lost review (R2) -> objected (R3, marks EXISTING disputed row!) -> silent (R4) = stays DISPUTED, no NOT_SHOWN!
    const lostThenObjectedR3 = btd.matchDualReaderEntries([mk('CLASS 3', q3, 0)], [], lostReviewC3.map(e => ({ ...e })), 3, rounds, null, {
      ok: true, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set([0]),
    });
    assert.equal(lostThenObjectedR3.length, 1);
    assert.equal(lostThenObjectedR3[0].status, 'DISPUTED');
    assert.equal(lostThenObjectedR3[0].count, 0);
    assert.equal(lostThenObjectedR3[0].backup_objected, true);

    const lostObjectedSilentR4 = btd.matchDualReaderEntries([mk('CLASS 3', q3, 0)], [], lostThenObjectedR3.map(e => ({ ...e })), 4, rounds, null, {
      ok: true, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set(),
    });
    assert.equal(lostObjectedSilentR4.length, 1);
    assert.equal(lostObjectedSilentR4[0].status, 'DISPUTED');
    assert.equal(lostObjectedSilentR4[0].count, 0);
    assert.equal(lostObjectedSilentR4[0].stood_without_objection, undefined);
    assert.equal(lostObjectedSilentR4[0].backup_objected, true);

    // 2e) CLASS 1/2/4 flagged, unshown, and single-reader (Luna-only) rows are NOT marked backup_objected!
    const nonC3Flagged = btd.matchDualReaderEntries(
      [mk('CLASS 1', q1, 0), mk('CLASS 2', q2, 1), mk('CLASS 4', q4, 2)],
      [mk('CLASS 3', 'Luna-only line for no-lock check.', 0)],
      [],
      2,
      rounds,
      null,
      { ok: true, shownStep1Idxs: new Set([0, 1, 2]), flaggedStep1Idxs: new Set([0, 1, 2]) },
    );
    for (const row of nonC3Flagged) {
      assert.equal(row.backup_objected, undefined, 'Non-CLASS-3 or Luna-only row must not set backup_objected');
    }
    const unshownFlagged = btd.matchDualReaderEntries([mk('CLASS 3', q3, 0)], [], [], 2, rounds, null, {
      ok: true, shownStep1Idxs: new Set(), flaggedStep1Idxs: new Set([0]),
    });
    assert.equal(unshownFlagged[0].backup_objected, undefined);

    // 3) Two-reader match enters with stood_without_objection unset, keeping prior backup_objected=true as history!
    const dualNew = btd.matchDualReaderEntries([mk('CLASS 3', q3, 0)], [mk('CLASS 3', q3, 0)], [], 2, rounds, null, {
      ok: true, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set(),
    });
    assert.equal(dualNew[0].status, 'OPEN');
    assert.equal(dualNew[0].stood_without_objection, undefined);
    assert.equal(dualNew[0].backup_objected, undefined);
    const dualUpgraded = btd.matchDualReaderEntries([mk('CLASS 3', q3, 0)], [mk('CLASS 3', q3, 0)], disputedC3.map(e => ({ ...e })), 3, rounds, null, {
      ok: true, shownStep1Idxs: new Set([0]), flaggedStep1Idxs: new Set(),
    });
    assert.equal(dualUpgraded[0].status, 'OPEN');
    assert.equal(dualUpgraded[0].count, 1);
    assert.equal(dualUpgraded[0].stood_without_objection, undefined);
    assert.equal(dualUpgraded[0].backup_objected, true, 'Prior objection must stay on the row as history');

    // 4) Preserved across :6203 (applyP5ResponseUpdates ANSWER_DISPUTED overwrites luna_reading, keeps stood_without_objection=true)!
    const p5Rounds = {
      CR1: '[L1] Matthew 1:23 "Behold, a virgin shall be with child"\\n[L2] G3933 parthenos.',
      CR2: q3,
      CR3: 'In CR1 I quoted Matthew 1:23 and G3933 parthenos.',
    };
    const p5After = btd.applyP5ResponseUpdates(
      [c3Row],
      [{ num: c3Row.num, laid_again: 'NO', laid_quote: null, response: 'ANSWERED', layers_round: 'CR1', response_quote: 'Matthew 1:23', carries: 'Carries.', why: 'Answered.' }],
      [{ num: c3Row.num, laid_again: 'NO', laid_quote: null, response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'Not answered.' }],
      3,
      p5Rounds,
      'G3933 parthenos: a maiden:--virgin.',
    );
    assert.equal(p5After[0].status, 'DISPUTED');
    assert.equal(p5After[0].dispute_kind, 'ANSWER_DISPUTED');
    assert.notEqual(p5After[0].luna_reading, 'REVIEWED IN P2: NO OBJECTION');
    assert.equal(p5After[0].stood_without_objection, true, 'stood_without_objection must survive :6203 luna_reading overwrite');

    // 5) End-to-end unverified P2 objection blocks CLASS 3 from standing (:2479):
    const cp = {
      run_token: 'ODV1-c3-e2e',
      stage_cursor: 'PHASE2_READINGS_R2_STEP1',
      request: { topic: 'T', bad_testimony_dashboard: { enabled: true, readingsEnabled: true, concedeByCountEnabled: true } },
      rounds: { CR1: '[L1] Matthew 1:23 "Behold, a virgin shall be with child"', CR2: '[L1] Matthew 1:23 "Behold, a virgin shall be with child"\\n[L2] G3933 parthenos.\\n' + q3, DR1: 'D1', DR2: 'D2' },
      l2_sheets: { C2: 'G3933 parthenos: a maiden:--virgin.' },
      call_costs: [],
      bad_testimony_dashboard: null,
    };
    const mockT = {
      db: {},
      llm: {
        async call(req) {
          if (req.stage.includes('_P1_') && req.seat === 'btd_admin') {
            return { text: JSON.stringify({ entries: [mk('CLASS 3', q3, 0)] }), finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0 };
          }
          if (req.stage.includes('_P1_') && req.seat === 'btd_backup') {
            return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0 };
          }
          if (req.stage.includes('_P2_')) {
            return {
              text: JSON.stringify({
                flags: [{ step1_idx: 0, flag_type: 'FLAG_FALSE_POSITIVE', reason_code: 'LEXICON_IN_SHEET', evidence_quote: 'UNVERIFIED JOINED QUOTE NOT VERBATIM', explanation: 'Objection.' }],
              }),
              finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0,
            };
          }
          return { text: JSON.stringify({ decisions: [] }), finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0 };
        },
      },
    };
    const s1 = await stg.stagePhase2ReadingsStep1(cp, mockT, 2, []);
    const s2 = await stg.stagePhase2ReadingsStep2(s1, mockT, 2);
    const led = s2.bad_testimony_dashboard.phase2_ledger;
    assert.equal(led.length, 1);
    assert.equal(led[0].status, 'DISPUTED', 'Unverified P2 flag MUST still block CLASS 3 from standing');
    assert.equal(led[0].count, 0);
    assert.equal(led[0].stood_without_objection, undefined);

    // 6) WALL-17488 B2/B4: P2 records EVERY shown CLASS 3 line carrying a readable flag into
    //    backup_objected_lines (never printed), covering:
    //    (a) withdrawn in P3 -> later silent (R3 & R4) = DISPUTED 0; dual = OPEN 1 (no mark)
    //    (b) readable flag beside an unreadable sibling flag WITHOUT P3 -> later silent = DISPUTED 0; dual = OPEN 1
    //    (c) readable flag beside an unreadable sibling flag THROUGH P3 -> later silent = DISPUTED 0; dual = OPEN 1
    const runP2ObjectionFlow = async ({
      evidenceQuote,
      siblingUnreadable,
      runP3Withdraw,
      runP3Keep,
      lunaFindsLater,
      raiseRound = 3,
    }) => {
      const cpW = {
        run_token: 'ODV1-c3-w',
        stage_cursor: 'PHASE2_READINGS_R2_STEP1',
        request: { topic: 'T', bad_testimony_dashboard: { enabled: true, readingsEnabled: true, concedeByCountEnabled: true } },
        rounds: {
          CR1: '[L1] Matthew 1:23 "Behold, a virgin shall be with child"',
          CR2: '[L1] Matthew 1:23 "Behold, a virgin shall be with child"\\n[L2] G3933 parthenos.\\n' + q3,
          CR3: 'Defender CR3 restates.',
          CR4: 'Defender CR4 closes.',
          DR1: 'D1', DR2: 'D2', DR3: 'D3', DR4: 'D4',
        },
        l2_sheets: { C2: 'G3933 parthenos: a maiden:--virgin.' },
        call_costs: [],
        bad_testimony_dashboard: null,
      };
      const flags = [
        { step1_idx: 0, flag_type: 'FLAG_FALSE_POSITIVE', reason_code: 'LEXICON_IN_SHEET', evidence_quote: evidenceQuote, explanation: 'Readable objection.' },
      ];
      if (siblingUnreadable) {
        flags.push({ step1_idx: 'not-a-number', flag_type: 'FLAG_FALSE_POSITIVE', reason_code: 'NOT_A_FAULT', evidence_quote: '', explanation: 'Unreadable sibling flag.' });
      }
      const tW = {
        db: {},
        llm: {
          async call(req) {
            if (req.stage === 'BAD_TESTIMONY_P1_R2_GLM') {
              return { text: JSON.stringify({ entries: [mk('CLASS 3', q3, 0)] }), finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0 };
            }
            if (req.stage === 'BAD_TESTIMONY_P1_R2_LUNA') {
              return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0 };
            }
            if (req.stage === 'BAD_TESTIMONY_P2_R2_LUNA') {
              return { text: JSON.stringify({ flags }), finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0 };
            }
            if (req.stage === 'BAD_TESTIMONY_P3_R2_GLM') {
              return {
                text: JSON.stringify({
                  decisions: [{ step1_idx: 0, action: runP3Withdraw ? 'WITHDRAW' : 'KEEP', rationale: runP3Withdraw ? 'Withdrawn.' : 'Kept.' }],
                  missed_class1_decisions: [],
                }),
                finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0,
              };
            }
            if (req.stage === 'BAD_TESTIMONY_P1_R' + raiseRound + '_GLM') {
              return { text: JSON.stringify({ entries: [mk('CLASS 3', q3, 0)] }), finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0 };
            }
            if (req.stage === 'BAD_TESTIMONY_P1_R' + raiseRound + '_LUNA') {
              return { text: JSON.stringify({ entries: lunaFindsLater ? [mk('CLASS 3', q3, 0)] : [] }), finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0 };
            }
            if (req.stage === 'BAD_TESTIMONY_P2_R' + raiseRound + '_LUNA') {
              return { text: JSON.stringify({ flags: [] }), finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0 };
            }
            return { text: JSON.stringify({ items: [], decisions: [], flags: [] }), finish_reason: 'stop', prompt_tokens: 10, completion_tokens: 10, call_cost: 0 };
          },
        },
      };
      let st = await stg.stagePhase2ReadingsStep1(cpW, tW, 2, []);
      st = await stg.stagePhase2ReadingsStep2(st, tW, 2); // P2
      if (runP3Withdraw || runP3Keep) {
        assert.equal(st.bad_testimony_dashboard.phase2_pending_step?.step2_sub_phase, 'P3');
        st = await stg.stagePhase2ReadingsStep2(st, tW, 2); // P3
      } else {
        assert.equal(st.bad_testimony_dashboard.phase2_pending_step, null);
      }
      assert.equal(st.bad_testimony_dashboard.backup_objected_lines.length, 1);
      assert.equal(st.bad_testimony_dashboard.backup_objected_lines[0].side, 'DEFENDER');
      assert.equal(st.bad_testimony_dashboard.backup_objected_lines[0].quote, q3);

      st = await stg.stagePhase2ReadingsStep1(st, tW, raiseRound, []);
      st = await stg.stagePhase2ReadingsStep2(st, tW, raiseRound);
      return st;
    };

    // 6a) Withdrawn in P3 -> raised again R3 & R4 silent = DISPUTED 0; dual R3 = OPEN 1 (no mark)
    const wSilentR3 = await runP2ObjectionFlow({ evidenceQuote: 'G3933 parthenos', siblingUnreadable: false, runP3Withdraw: true, runP3Keep: false, lunaFindsLater: false, raiseRound: 3 });
    assert.equal(wSilentR3.bad_testimony_dashboard.phase2_ledger[0].status, 'DISPUTED');
    assert.equal(wSilentR3.bad_testimony_dashboard.phase2_ledger[0].count, 0);
    assert.equal(wSilentR3.bad_testimony_dashboard.phase2_ledger[0].stood_without_objection, undefined);

    const wSilentR4 = await runP2ObjectionFlow({ evidenceQuote: 'G3933 parthenos', siblingUnreadable: false, runP3Withdraw: true, runP3Keep: false, lunaFindsLater: false, raiseRound: 4 });
    assert.equal(wSilentR4.bad_testimony_dashboard.phase2_ledger[0].status, 'DISPUTED');
    assert.equal(wSilentR4.bad_testimony_dashboard.phase2_ledger[0].count, 0);

    const wDualR3 = await runP2ObjectionFlow({ evidenceQuote: 'G3933 parthenos', siblingUnreadable: false, runP3Withdraw: true, runP3Keep: false, lunaFindsLater: true, raiseRound: 3 });
    assert.equal(wDualR3.bad_testimony_dashboard.phase2_ledger[0].status, 'OPEN');
    assert.equal(wDualR3.bad_testimony_dashboard.phase2_ledger[0].count, 1);
    assert.equal(wDualR3.bad_testimony_dashboard.phase2_ledger[0].stood_without_objection, undefined);

    // 6b) Objection beside unreadable sibling flag WITHOUT P3 -> silent = DISPUTED 0; dual = OPEN 1 (no mark)
    const sibNoP3Silent = await runP2ObjectionFlow({ evidenceQuote: 'UNVERIFIED JOINED QUOTE', siblingUnreadable: true, runP3Withdraw: false, runP3Keep: false, lunaFindsLater: false, raiseRound: 3 });
    assert.equal(sibNoP3Silent.bad_testimony_dashboard.phase2_ledger[0].status, 'DISPUTED');
    assert.equal(sibNoP3Silent.bad_testimony_dashboard.phase2_ledger[0].count, 0);
    assert.equal(sibNoP3Silent.bad_testimony_dashboard.phase2_ledger[0].stood_without_objection, undefined);

    const sibNoP3Dual = await runP2ObjectionFlow({ evidenceQuote: 'UNVERIFIED JOINED QUOTE', siblingUnreadable: true, runP3Withdraw: false, runP3Keep: false, lunaFindsLater: true, raiseRound: 3 });
    assert.equal(sibNoP3Dual.bad_testimony_dashboard.phase2_ledger[0].status, 'OPEN');
    assert.equal(sibNoP3Dual.bad_testimony_dashboard.phase2_ledger[0].count, 1);
    assert.equal(sibNoP3Dual.bad_testimony_dashboard.phase2_ledger[0].stood_without_objection, undefined);

    // 6c) Objection beside unreadable sibling flag THROUGH P3 -> silent = DISPUTED 0; dual = OPEN 1 (no mark)
    const sibP3Silent = await runP2ObjectionFlow({ evidenceQuote: 'G3933 parthenos', siblingUnreadable: true, runP3Withdraw: false, runP3Keep: true, lunaFindsLater: false, raiseRound: 3 });
    assert.equal(sibP3Silent.bad_testimony_dashboard.phase2_ledger[0].status, 'DISPUTED');
    assert.equal(sibP3Silent.bad_testimony_dashboard.phase2_ledger[0].count, 0);
    assert.equal(sibP3Silent.bad_testimony_dashboard.phase2_ledger[0].stood_without_objection, undefined);

    const sibP3Dual = await runP2ObjectionFlow({ evidenceQuote: 'G3933 parthenos', siblingUnreadable: true, runP3Withdraw: false, runP3Keep: true, lunaFindsLater: true, raiseRound: 3 });
    assert.equal(sibP3Dual.bad_testimony_dashboard.phase2_ledger[0].status, 'OPEN');
    assert.equal(sibP3Dual.bad_testimony_dashboard.phase2_ledger[0].count, 1);
    assert.equal(sibP3Dual.bad_testimony_dashboard.phase2_ledger[0].stood_without_objection, undefined);

    // Ensure backup_objected_lines is internal and never printed on Judges Page or Student Report
    const jpMd = btd.renderBadTestimonyDashboardTranscriptSection(wSilentR3.bad_testimony_dashboard);
    assert.ok(!jpMd.includes('backup_objected_lines'));
    const sr = btd.buildStudentBadTestimonyReportJson(wSilentR3.bad_testimony_dashboard, [], wSilentR3.rounds);
    assert.ok(!JSON.stringify(sr).includes('backup_objected_lines'));
    console.log('SWITCH_ON_OK');
  `;

  const out = execFileSync(
    process.execPath,
    ['--input-type=module', '--experimental-strip-types', '-e', script],
    {
      env: { ...process.env, ADMIN_STANDS_BY_NO_OBJECTION_ENABLED: 'true' },
      encoding: 'utf8',
    },
  );
  assert.ok(out.includes('SWITCH_ON_OK'));
});

test('C3-3: Exact page-mark line renders on ALL 3 surfaces ONLY when stood_without_objection === true (and survives ANSWER_DISPUTED)', () => {
  const mkLedgerRow = (num: number, quote: string, stood: boolean, disputedAnswer = false): Phase2LedgerEntry => ({
    num,
    side: 'DEFENDER',
    round: 'CR2',
    entered_after_round: 2,
    line_pos_in_round: num,
    link_id: 'D1',
    quote,
    class: 'CLASS 3',
    card: mkValidated('CLASS 3', quote, num - 1).card,
    status: disputedAnswer ? 'DISPUTED' : 'OPEN',
    dispute_kind: disputedAnswer ? 'ANSWER_DISPUTED' : null,
    count: disputedAnswer ? 0 : 1,
    laid_in_rounds: ['CR2'],
    laid_quotes: [quote],
    glm_reading: disputedAnswer ? 'ANSWERED (verified=YES): ok' : 'OPEN (CLASS 3): est',
    luna_reading: disputedAnswer ? 'NONE (verified=NO): not ok' : stood ? 'REVIEWED IN P2: NO OBJECTION' : 'OPEN (CLASS 3): est',
    ...(stood ? { stood_without_objection: true } : {}),
  });

  const stoodOpen = mkLedgerRow(1, 'Line one stood by no objection.', true, false);
  const stoodDisputed = mkLedgerRow(2, 'Line two stood by no objection then answer-disputed.', true, true);
  const twoReader = mkLedgerRow(3, 'Line three found by both readers independently.', false, false);

  const state: BadTestimonyDashboardState = {
    enabled: true,
    zero_verdict_authority: true,
    prompts_status: 'CUSTOM_OVERRIDE',
    status: 'COMPLETED',
    config: {
      ...DEFAULT_BAD_TESTIMONY_DASHBOARD_CONFIG,
      enabled: true,
      readingsEnabled: true,
      studentViewEnabled: true,
    },
    keystone_grants_entries: [],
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
    phase2_ledger: [stoodOpen, stoodDisputed, twoReader],
    phase2_entered_conceded: [],
    phase2_reading_notes: [],
    phase2_refusal_notes: [],
    completed_at: new Date().toISOString(),
  };

  // Surface 1: Rendered debate transcript
  const tx = renderBadTestimonyDashboardTranscriptSection(state, [], {});
  assert.equal(tx.split(EXACT_MARK).length - 1, 2, 'Transcript must print exact mark on stoodOpen and stoodDisputed ONLY (not twoReader)');

  // Surface 2: Student / Dashboard report JSON + text
  const repJson = buildStudentBadTestimonyReportJson(state, [], {});
  assert.ok(repJson);
  assert.equal(repJson.items[0].stood_without_objection, true);
  assert.equal(repJson.items[1].stood_without_objection, true);
  assert.equal(repJson.items[2].stood_without_objection, undefined);
  assert.equal('stood_without_objection' in repJson.items[2], false);
  const repText = renderStudentBadTestimonyReportSection(state, [], {});
  assert.equal(repText.split(EXACT_MARK).length - 1, 2, 'Student report text must print exact mark on stoodOpen and stoodDisputed ONLY');

  // Surface 3: Live Dashboard page (vercel-dashboard/public/odv1.js)
  const html = renderOdv1Card(repJson);
  assert.equal(html.split(EXACT_MARK).length - 1, 2, 'odv1.js must render exact mark on stoodOpen and stoodDisputed ONLY');

  // Verify two-reader-only report produces 0 occurrences across all 3 surfaces
  const dualOnlyState: BadTestimonyDashboardState = { ...state, phase2_ledger: [twoReader] };
  assert.ok(!renderBadTestimonyDashboardTranscriptSection(dualOnlyState, [], {}).includes(EXACT_MARK));
  assert.ok(!renderStudentBadTestimonyReportSection(dualOnlyState, [], {}).includes(EXACT_MARK));
  assert.ok(!renderOdv1Card(buildStudentBadTestimonyReportJson(dualOnlyState, [], {})).includes(EXACT_MARK));
});

test('C3-4: Join test (ea174c8fa + 477098950): unnumbered [L2] word held before served-sheet AND coexists with backup_objected_lines + stood_without_objection across R2->R3', () => {
  const dashMod = path.resolve(import.meta.dirname, '../orchestrator/stages_dashboard.ts').replace(/\\/g, '/');
  const coreMod = path.resolve(import.meta.dirname, '../core/bad_testimony_dashboard.ts').replace(/\\/g, '/');
  const script = `
    import assert from 'node:assert/strict';
    import { stagePhase2ReadingsStep1, stagePhase2ReadingsStep2 } from 'file:///${dashMod}';
    import { CLASS3_WORD_ADDED_UNNUMBERED_HOLD } from 'file:///${coreMod}';

    const quoteHeld = '[L2] "Diverse kind" and "mingled" are kilayim (two heterogeneities).';
    const quoteObjected = '[L2] parthenos (G3933) requires lifelong vow of perpetual celibacy.';
    const quoteUnobjected = '[L2] parthenos (G3933) exclusively denotes an unmarried temple official.';

    const mkCard = (strong, l1, quote, snippet) => ({
      run: 'ODV1-join-c3-uw',
      side: 'CHALLENGER',
      round: 'DR2',
      quote,
      class: 'CLASS 3',
      opened_round: 'DR2',
      status_at_close: 'OPEN',
      curing_quote: null,
      card: {
        l1_verse: l1,
        l2_lexicon: {
          strong,
          served_gloss_check: 'OUTSIDE_SHEET',
          served_gloss_snippet: snippet,
        },
        l3_support: 'NONE_CITED',
        l4_footing: {
          tagged_l4: false,
          lower_layers_shown: 0,
          presupposes_final_answer: false,
          disputed_ground_used: null,
        },
        establishment: 'Test establishment for ' + strong,
      },
      reason: 'Gloss mismatch for ' + strong,
    });

    const transports = {
      db: {
        async readOriginalWords() {
          return [{ book: 'Leviticus', chapter: 19, verse: 19, word_position: 8, original_script: null, transliteration: "kil'ayim", strongs_number: 'H3610', morph: 'N' }];
        },
        async readKjvWordMap() {
          return [{ book: 'Leviticus', chapter: 19, verse: 19, word_position: 8, kjv_word: 'diverse', strongs_number: 'H3610', morph: 'N' }];
        },
        async readLexiconWords() {
          return [{ strongs_number: 'H3610', transliteration: "kil'ayim", definition: 'two heterogeneities', kjv_translation: 'diverse kind, mingled seed' }];
        },
      },
      llm: {
        async call(req) {
          if (req.stage.includes('_P1_') && req.seat === 'btd_admin') {
            return {
              text: JSON.stringify({
                entries: [
                  mkCard('H3610', 'Leviticus 19:19', quoteHeld, 'two heterogeneities'),
                  mkCard('G3933', 'Matthew 1:23', quoteObjected, 'a maiden; by implication, an unmarried daughter:--virgin'),
                  mkCard('G3933', 'Matthew 1:23', quoteUnobjected, 'a maiden; by implication, an unmarried daughter:--virgin'),
                ],
              }),
              finish_reason: 'stop',
              prompt_tokens: 100,
              completion_tokens: 50,
              call_cost: 0.001,
            };
          }
          if (req.stage.includes('_P1_') && req.seat === 'btd_backup') {
            return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 20, call_cost: 0.001 };
          }
          if (req.stage.includes('_P2_')) {
            return {
              text: JSON.stringify({
                flags: [
                  {
                    step1_idx: 1,
                    flag_type: 'FLAG_FALSE_POSITIVE',
                    reason_code: 'NOT_A_FAULT',
                    evidence_quote: quoteObjected,
                    suggested_curing_quote: null,
                    explanation: 'Backup objects to entry 1.',
                  },
                ],
              }),
              finish_reason: 'stop',
              prompt_tokens: 100,
              completion_tokens: 40,
              call_cost: 0.001,
            };
          }
          if (req.stage.includes('_P3_')) {
            return {
              text: JSON.stringify({
                decisions: [{ step1_idx: 1, action: 'KEEP', rationale: 'Keep entry 1.', updated_entry: null }],
                missed_class1_decisions: [],
              }),
              finish_reason: 'stop',
              prompt_tokens: 100,
              completion_tokens: 30,
              call_cost: 0.001,
            };
          }
          if (req.stage.includes('_P5_')) {
            return {
              text: JSON.stringify({
                items: [{ num: 1, laid_again: 'NO', laid_quote: null, response: 'NONE', layers_round: null, response_quote: null, carries: null, why: 'No response.' }],
              }),
              finish_reason: 'stop',
              prompt_tokens: 100,
              completion_tokens: 20,
              call_cost: 0.001,
            };
          }
          return { text: '{}', finish_reason: 'stop' };
        },
      },
    };

    const cp = {
      run_token: 'ODV1-join-c3-uw',
      created_at: new Date().toISOString(),
      stage_cursor: 'PHASE2_READINGS_R2_STEP1',
      request: {
        topic: 'Test join topic',
        bad_testimony_dashboard: { enabled: true, readingsEnabled: true },
      },
      rounds: {
        CR1: '[L1] Matthew 1:23 "Behold, a virgin shall be with child"\\n[L2] parthenos (G3933).',
        DR1: '[L1] Matthew 1:23 "Behold, a virgin shall be with child"',
        CR2: '[L1] Matthew 1:23 "virgin"',
        DR2: [
          '[L1] Leviticus 19:19 "Thou shalt not let thy cattle gender with a diverse kind"',
          quoteHeld,
          '[L1] Matthew 1:23 "Behold, a virgin shall be with child"',
          quoteObjected,
          quoteUnobjected,
        ].join('\\n'),
        CR3: '[L1] Matthew 1:23 "virgin"',
        DR3: '[L1] Matthew 1:23 "virgin"',
      },
      l2_sheets: {
        C2: 'G3933 parthenos: a maiden; by implication, an unmarried daughter:--virgin.',
      },
      call_costs: [],
    };

    // R2 Step 1: H3610 added to unnumbered_l2_added and held back before served-sheet; both G3933 entries kept
    const afterR2S1 = await stagePhase2ReadingsStep1(cp, transports, 2, []);
    assert.equal(afterR2S1.bad_testimony_dashboard?.unnumbered_l2_added?.length, 1);
    assert.equal(afterR2S1.bad_testimony_dashboard?.unnumbered_l2_added?.[0]?.strongs_number, 'H3610');
    assert.equal(afterR2S1.bad_testimony_dashboard?.admin_step1_validation?.kept_count, 2);
    assert.equal(
      afterR2S1.bad_testimony_dashboard?.admin_step1_validation?.rejected?.[0]?.reject_code,
      CLASS3_WORD_ADDED_UNNUMBERED_HOLD,
    );

    // R2 Step 2 (P2 -> P3): objected G3933 line recorded in backup_objected_lines + DISPUTED 0;
    // unobjected G3933 line enters OPEN 1 with stood_without_objection=true; unnumbered_l2_added preserved!
    const afterR2P2 = await stagePhase2ReadingsStep2(afterR2S1, transports, 2);
    const afterR2P3 = await stagePhase2ReadingsStep2(afterR2P2, transports, 2);
    const d2 = afterR2P3.bad_testimony_dashboard;
    assert.equal(d2?.unnumbered_l2_added?.length, 1, 'unnumbered_l2_added survives P2/P3');
    assert.equal(d2?.backup_objected_lines?.length, 1, 'objected line saved in backup_objected_lines');
    assert.equal(d2?.backup_objected_lines?.[0]?.quote, quoteObjected);
    const ledger = d2?.phase2_ledger || [];
    const objRow = ledger.find(e => e.quote === quoteObjected);
    const stoodRow = ledger.find(e => e.quote === quoteUnobjected);
    const heldRow = ledger.find(e => e.quote === quoteHeld);
    assert.equal(heldRow, undefined, 'held unnumbered [L2] entry never enters ledger');
    assert.ok(objRow && objRow.status === 'DISPUTED' && objRow.count === 0 && !objRow.stood_without_objection);
    assert.ok(stoodRow && stoodRow.status === 'OPEN' && stoodRow.count === 1 && stoodRow.stood_without_objection === true);

    // R3 Step 1: BOTH unnumbered_l2_added AND backup_objected_lines persist simultaneously across step-1 rebuild!
    const afterR3S1 = await stagePhase2ReadingsStep1(afterR2P3, transports, 3, []);
    assert.equal(afterR3S1.bad_testimony_dashboard?.unnumbered_l2_added?.length, 1, 'unnumbered_l2_added survives R3 Step 1');
    assert.equal(afterR3S1.bad_testimony_dashboard?.backup_objected_lines?.length, 1, 'backup_objected_lines survives R3 Step 1');
    console.log('JOIN_C3_UW_OK');
  `;
  const out = execFileSync(
    process.execPath,
    ['--input-type=module', '--experimental-strip-types', '-e', script],
    {
      env: { ...process.env, ADMIN_STANDS_BY_NO_OBJECTION_ENABLED: 'true' },
      encoding: 'utf8',
    },
  );
  assert.ok(out.includes('JOIN_C3_UW_OK'));
});
