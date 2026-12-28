/**
 * F1 step 1 (Walls 20422 C, 20427, 20429 B): both admins answered YES and no statement of the first can be sent, so the
 * second admin's own statement is sent, if it passes the same tests. Every case is played for both sides.
 */
import assert from 'node:assert/strict';
import test from 'node:test';

import { formatAuditAccount, type AuditAccount } from '../core/audit_account.ts';
import {
  type BadTestimonyDashboardState,
} from '../core/bad_testimony_dashboard.ts';
import { getPhase2CommitmentsText } from '../prompts/panel_prompts.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stagePanelP6Audit } from '../orchestrator/stages_panel.ts';
import type { DebateCheckpoint, JudgeSeatOutcome, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';

const COMMITMENTS = getPhase2CommitmentsText(true, false, false);
// A line that stands in the Commitments under every setting the set is played with.
const RULE = COMMITMENTS.split('\n').map(l => l.trim()).filter(l => l.length > 60 && getPhase2CommitmentsText(true, true, true).includes(l))[1];
const WORDS = 'the closing never met this charge';
const LAYERS = {
  l1: 'Hebrews 12:9 "Furthermore we have had fathers of our flesh which corrected [us], and we gave [them] reverence: shall we not much rather be in subjection unto the Father of spirits, and live?"',
  l2: 'Hebrews 12:9 sarx (G4561), flesh.',
  l3: 'Luke 5:8 "When Simon Peter saw [it], he fell down at Jesus\' knees, saying, Depart from me; for I am a sinful man, O Lord."',
  links: { l1: 'The verse names fathers of our flesh.', l2: 'The word is flesh.', l3: 'A man speaks of himself so.' },
  l4: 'The sheet leaves a charge standing without a word on it.',
};
const VERSES: Record<string, string> = {
  'hebrews 12:9': LAYERS.l1.slice(LAYERS.l1.indexOf('"') + 1, -1),
  'luke 5:8': LAYERS.l3.slice(LAYERS.l3.indexOf('"') + 1, -1),
};
const FLAGS = ['named', 'void_ground', 'none_unanswered', 'taken_back', 'passed_over', 'unanswered'];
type Side = 'DEFENDER' | 'CHALLENGER';
const SIDES: Side[] = ['DEFENDER', 'CHALLENGER'];

const statement = (over: Record<string, unknown>) => ({
  kind: 'void_ground', commitment: 1, sentence: RULE, judge_words: WORDS, why: 'It rests on ground the ledger voids.', layers: LAYERS, ...over,
});
/** A whole reply: every point NO, save the ones named in `yes` as `side|point|flag`, or a kind of the whole sheet. */
const reply = (yes: string[], violations: unknown[]) => ({
  items: SIDES.flatMap(side => ['STRONGEST', 'WEAKEST'].map(point => ({
    side, point, ...Object.fromEntries(FLAGS.map(f => [f, yes.includes(`${side}|${point}|${f}`) ? 'YES' : 'NO'])), layers: LAYERS,
  }))),
  unequal: yes.includes('unequal') ? 'YES' : 'NO', nearer_line: null,
  outside: yes.includes('outside') ? 'YES' : 'NO', outside_quote: null,
  taken_as_given: yes.includes('taken_as_given') ? 'YES' : 'NO', taken_quote: null,
  unequal_layers: LAYERS, outside_layers: LAYERS, taken_as_given_layers: LAYERS,
  violations,
});

const judge = (raw: string): JudgeSeatOutcome => ({
  seat: 'spark', role: 'panel', fam: 'meta', api_model: 'meta/muse-spark-1.3', raw_text: raw, verdict_tag: 'HELD',
  defense_standing: 'SELF-SUPPORTED', challenge_standing: 'SELF-SUPPORTED', conceded_links: 0, challenger_conceded_links: 0,
  removed: false, verdict_ledger: { links: [], answer_checks: [], collisions: [] },
}) as unknown as JudgeSeatOutcome;

function checkpoint(raw: string): DebateCheckpoint {
  const base = createInitialCheckpoint({
    topic: 'Test', defender: { engine: 'claude', profile: 'plain' }, challenger: { engine: 'deepseek', profile: 'plain' }, run_token: 'ODV1-I9',
    bad_testimony_dashboard: { enabled: true, readingsEnabled: true, violationStatementsEnabled: true, statementHeldAgainstGradesEnabled: true },
  });
  const point = (side: Side, p: string, id: string) => ({ side, point: p, id, against: null, line: 'A line.', round: 'CR1', layers: LAYERS });
  return {
    ...base,
    rounds: { CR1: 'LINK 1 (KEYSTONE): a claim.', DR1: 'LINK 1 (KEYSTONE): a claim.', CR2: '-', DR2: '-', CR3: '-', DR3: '-', CR4: '-', DR4: '-' },
    bad_testimony_dashboard: {
      enabled: true, zero_verdict_authority: true, prompts_status: 'CUSTOM_OVERRIDE', status: 'COMPLETED',
      config: { ...(base.bad_testimony_dashboard?.config || {}), enabled: true, violationStatementsEnabled: true, statementHeldAgainstGradesEnabled: true },
      keystone_grants_entries: [], missed_class1_candidates: [], backup_audit_flags: [], admin_sendback_decisions: [],
      admin_sendback_missed_class1_decisions: [], final_entries: [], warnings: [], sign_offs: [], phase2_reading_notes: [],
      phase2_sealed_statements: { spark: [point('DEFENDER', 'STRONGEST', 'D1'), point('DEFENDER', 'WEAKEST', 'D2'), point('CHALLENGER', 'STRONGEST', 'C1'), point('CHALLENGER', 'WEAKEST', 'C2')] },
      completed_at: new Date().toISOString(),
    } as unknown as BadTestimonyDashboardState,
    panel_judgments: [judge(raw)],
  };
}

const transports = (glm: unknown, luna: unknown): OrchestratorTransports => ({
  llm: {
    call: async (req: LlmCallRequest) => {
      const text = req.stage.includes('SENDBACK') ? '{"items":[],"violations":[]}' : req.stage.startsWith('PANEL_P6_AUDIT_GLM') ? glm : luna;
      if (text === 'CUT OFF') return { text: '{"items": [', finish_reason: 'length', prompt_tokens: 1, completion_tokens: 1 };
      return { text: typeof text === 'string' ? text : JSON.stringify(text), finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1 };
    },
  },
  db: {
    readVersesByRefs: async (refs: Array<{ book: string; chapter: number; verse: number }>) =>
      refs.flatMap(r => { const text = VERSES[`${r.book.toLowerCase()} ${r.chapter}:${r.verse}`]; return text ? [{ ...r, text }] : []; }),
  },
}) as unknown as OrchestratorTransports;

async function play(glm: unknown, luna: unknown, on = true, raw = `Sheet. ${WORDS}.`) {
  const before = checkpoint(raw);
  const names = ['READERS_ENFORCERS_LAYERS_RULE_ENABLED', 'LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'SECOND_ADMIN_STATEMENT_ENABLED'];
  const old = names.map(n => process.env[n]);
  names.forEach(n => (process.env[n] = 'true'));
  if (!on) process.env.SECOND_ADMIN_STATEMENT_ENABLED = 'false';
  try {
    const after = await stagePanelP6Audit(before, transports(glm, luna));
    const dash = after.bad_testimony_dashboard!;
    const record = dash.phase2_p6_audit_records!.spark;
    const sent = dash.phase2_judge_violations?.spark || [];
    const account = record.account as AuditAccount;
    const by = (s: Side | null) => account.entries.filter(e => e.side === s).length;
    assert.equal(by('DEFENDER') + by('CHALLENGER') + by(null), account.entries.length, 'the three groups are the whole');
    for (const e of account.entries) {
      assert.notEqual(e.violation_num === undefined, e.not_checked === undefined, 'one end, never none and never two');
      if (e.violation_num !== undefined) assert.ok(sent.some(v => v.num === e.violation_num), 'the number stands on the list');
    }
    assert.equal(after.panel_judgments![0].raw_text, raw, "the judge's sheet is untouched");
    return { before, after, record, sent, account, text: formatAuditAccount(record, sent) };
  } finally {
    names.forEach((n, i) => (old[i] === undefined ? delete process.env[n] : (process.env[n] = old[i])));
  }
}

const QUESTION = 'does its reason for passing over the lines the page lists leave the ground of any of them unanswered?';
const ROUND_LINE = '[DR3] The same book names fornication as the cause that clears it.';
const NOT_SIGNED = 'Every judge weighs the whole counsel of the text before it rules on one link.';
const A_FIRST = /^The statement of .* was sent\.$/;
const A_SECOND = /^The statement of (.*) was sent; that of (.*) could not be: /;

for (const side of SIDES) {
  const X = side[0];
  const O = X === 'D' ? 'C' : 'D';
  const id = `${X}2`;
  const YES = [`${side}|WEAKEST|void_ground`];

  for (const [name, wrong] of [
    ['a question of the page', { sentence: QUESTION }],
    ['a line of the rounds', { sentence: ROUND_LINE }],
    ['a sentence that the judge did not sign', { sentence: NOT_SIGNED }],
    ["words that are not the judge's", { judge_words: 'words this judge never wrote' }],
    ['no layers', { layers: null }],
  ] as Array<[string, Record<string, unknown>]>) {
    test(`${side}: the first admin's statement holds ${name}, so the second's is sent, once`, async () => {
      const r = await play(reply(YES, [statement({ id, ...wrong })]), reply(YES, [statement({ id, why: 'From the second.' })]));
      assert.equal(r.sent.length, 1);
      assert.equal(r.sent[0].why_breaks_rule, 'From the second.');
      assert.equal(r.sent[0].second_admin_statement, true);
      assert.deepEqual(r.account.entries.map(e => e.violation_num), [1, 1]);
      for (const e of r.account.entries) assert.match(e.statement_sent || '', A_SECOND);
      assert.match(r.text, /The statement of .* was sent; that of .* could not be: /);
    });
  }

  test(`${side}: the first admin answered YES and wrote no statement, so the second's is sent`, async () => {
    const r = await play(reply(YES, []), reply(YES, [statement({ id })]));
    assert.equal(r.sent.length, 1);
    assert.deepEqual(r.account.entries.map(e => e.violation_num), [1, 1]);
  });

  test(`${side}: the first admin's statement can be sent, so the second's never is`, async () => {
    const r = await play(reply(YES, [statement({ id, why: 'From the first.' })]), reply(YES, [statement({ id, why: 'From the second.' })]));
    assert.deepEqual(r.sent.map(v => v.why_breaks_rule), ['From the first.']);
    assert.equal(r.sent[0].second_admin_statement, undefined);
    for (const e of r.account.entries) assert.match(e.statement_sent || '', A_FIRST);
  });

  test(`${side}: one of two statements of the first admin on the point can be sent, so the second's never is`, async () => {
    const r = await play(reply(YES, [statement({ id: `${X}1`, sentence: QUESTION }), statement({ id })]), reply(YES, [statement({ id: `${X}3` })]));
    assert.deepEqual(r.sent.map(v => v.item_id), [id]);
  });

  test(`${side}: the second admin alone answers YES, so nothing is sent`, async () => {
    const r = await play(reply([], [statement({ id, sentence: QUESTION })]), reply(YES, [statement({ id })]));
    assert.equal(r.sent.length, 0);
    assert.match(r.account.entries[1].not_checked || '', /alone names it/);
  });

  test(`${side}: neither statement can be sent, so nothing is, and both reasons are told`, async () => {
    const r = await play(reply(YES, [statement({ id, sentence: QUESTION })]), reply(YES, [statement({ id, sentence: ROUND_LINE })]));
    assert.equal(r.sent.length, 0);
    assert.match(r.account.entries[1].not_checked || '', /this statement could not be sent: .*signed Commitments; that of .* could not be: .*signed Commitments/);
  });

  for (const kind of ['unequal', 'outside', 'taken_as_given']) {
    test(`${side}: ${kind} is asked of the whole sheet, so both statements must name the same side`, async () => {
      const first = (at: string) => reply([kind], [statement({ kind, id: at, sentence: QUESTION })]);
      const second = reply([kind], [statement({ kind, id: `${X}1` })]);
      const same = await play(first(`${X}2`), second);
      assert.deepEqual(same.sent.map(v => v.item_id), [`${X}1`], 'another link of the same side');
      const other = await play(first(`${O}2`), second);
      assert.equal(other.sent.length, 0);
      assert.match(other.account.entries[1].not_checked || '', /names the same side, so this one was not sent/);
      const untold = await play(first(''), reply([kind], [statement({ kind, id: '' })]));
      assert.equal(untold.sent.length, 0, 'a side that is not told is no same side');
      const none = await play(reply([kind], []), second);
      assert.equal(none.sent.length, 0, 'no statement of the first admin names a side');
    });
  }

  test(`${side}: with the setting off, nothing is sent and the account reads as before`, async () => {
    const r = await play(reply(YES, [statement({ id, sentence: QUESTION })]), reply(YES, [statement({ id })]), false);
    assert.equal(r.sent.length, 0);
    assert.match(r.account.entries[1].not_checked || '', /the engine sends the statement of /);
    const f = await play(reply(YES, [statement({ id })]), reply(YES, [statement({ id })]), false);
    assert.ok(f.account.entries.every(e => e.statement_sent === undefined));
  });
}
