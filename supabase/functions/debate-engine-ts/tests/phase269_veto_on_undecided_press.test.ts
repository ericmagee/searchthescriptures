/**
 * A veto of Final Oversight on a press graded undecided goes to the judge of that grade as a finding (Wall 20487
 * item 2). On 12-28 the vetoes on P3, P4, P5 and P7 of one judge and P5 and P7 of another reached nobody.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyJudgeOversightAnswers, applyReconsiderationAndOversight } from '../core/verdict_ledger.ts';
import { buildPhase2OversightFindingPrompt } from '../prompts/panel_prompts.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
const layers = {
  l1: 'Matthew 1:19 "Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily."',
  l2: 'NOT LAID',
  l3: 'Hebrews 6:6 "seeing they crucify to themselves the Son of God afresh, and put him to an open shame."',
  links: { l1: 'Matthew 1:19 names his purpose.', l3: 'Hebrews 6:6 uses the same word.' },
  l4: 'The quoted rows carry the link.',
};
const sheet = (side: Side, grade: string): any => {
  const link = side === 'DEFENDER' ? 'D1' : 'C1';
  return {
    links: [{ id: link, side, status: 'STANDS', layers }],
    answer_checks: [],
    collisions: [{ id: 'P1', def_link: side === 'DEFENDER' ? link : null, chal_link: side === 'CHALLENGER' ? link : null, verse: 'Matthew 1:19', grade, reason: 'first reason', layers }],
  };
};
const run = (side: Side, o: { from?: string; to?: string; action?: string; verdict?: string; bare?: boolean; toJudge?: boolean } = {}) => {
  const to = o.to || 'UNDERDETERMINED';
  const ref: any = { items: [{ id: 'P1', kind: 'collision', grade: to, layers, reason: 'r' }] };
  const reply: any = { item_id: 'P1', action: o.action || 'ACCEPT', new_grade: to, layers, reason: 'the rows do not settle it' };
  const ov: any = { seat: 'sol', item_id: 'P1', verdict: o.verdict || 'VETO', reason: 'two lower layers are shown', layers: o.bare ? {} : layers };
  return applyReconsiderationAndOversight(sheet(side, o.from || 'STANDS'), 'sol', ref, [reply], [ov], new Set(['P1']), undefined, { oversightFindingsToJudgeOnly: o.toJudge !== false });
};

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`${side}: the veto goes to the judge, and the grade is not changed for it`, () => {
    const out = run(side);
    assert.equal(out.ledger.collisions[0].grade, 'UNDERDETERMINED');
    assert.equal(out.pending_oversight_findings?.length, 1);
    const f = out.pending_oversight_findings![0];
    assert.deepEqual([f.item_id, f.kind, f.current_grade, f.verdict, f.reason], ['P1', 'collision', 'UNDERDETERMINED', 'VETO', 'two lower layers are shown']);
    assert.match(buildPhase2OversightFindingPrompt([f]), /ITEM P1 \(collision\) \| YOUR GRADE: UNDERDETERMINED \| OVERSIGHT VERDICT: VETO/);
  });
  test(`${side}: the judge may correct the grade or keep it`, () => {
    const out = run(side);
    const f = out.pending_oversight_findings!;
    const answer = (a: string, grade: string): any => ({ item_id: 'P1', answer: a, grade, words: 'the rows quoted carry it', layers });
    const corrected = applyJudgeOversightAnswers(out.ledger, f, [answer('CORRECTED', 'STANDS')]);
    assert.deepEqual([corrected.corrected_ids, corrected.ledger.collisions[0].grade], [['P1'], 'STANDS']);
    const kept = applyJudgeOversightAnswers(out.ledger, f, [answer('KEPT', 'UNDERDETERMINED')]);
    assert.deepEqual([kept.kept_ids, kept.ledger.collisions[0].grade], [['P1'], 'UNDERDETERMINED']);
  });
  test(`${side}: an approved grade, or a veto without layers, brings no finding`, () => {
    assert.deepEqual(run(side, { verdict: 'APPROVE' }).pending_oversight_findings, []);
    assert.deepEqual(run(side, { bare: true }).pending_oversight_findings, []);
  });
  test(`${side}: undecided that the judge held as its own goes to it the same way`, () => {
    const out = run(side, { from: 'UNDERDETERMINED', action: 'HOLD' });
    assert.deepEqual([out.ledger.collisions[0].grade, out.pending_oversight_findings?.length], ['UNDERDETERMINED', 1]);
  });
  test(`${side}: a veto on a press that STANDS brings no finding`, () => {
    assert.deepEqual(run(side, { from: 'STANDS', action: 'HOLD' }).pending_oversight_findings, []);
  });
  test(`${side}: a veto on a broken press still goes to the judge`, () => {
    const out = run(side, { from: `${side}_LINK_BROKEN`, action: 'HOLD' });
    assert.equal(out.pending_oversight_findings?.[0]?.current_grade, `${side}_LINK_BROKEN`);
  });
  test(`${side}: where vetoes are applied by the code, a turned press is refused as before`, () => {
    const out = run(side, { toJudge: false });
    assert.equal(out.ledger.collisions[0].grade, 'STANDS');
    assert.equal(out.pending_oversight_findings, undefined);
  });
}
