/**
 * A veto of Final Oversight on a press graded undecided goes to the judge of that grade as a finding (Wall 20487
 * item 2). On 12-28 the vetoes on P3, P4, P5 and P7 of one judge and P5 and P7 of another reached nobody.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { applyJudgeOversightAnswers, applyReconsiderationAndOversight } from '../core/verdict_ledger.ts';
import { applyUndecidedToOversightVetoLine, TEXT_13_NEW, TEXT_13_OLD, TEXT_14_FINDING_LINE } from '../core/undecided_presses.ts';
import { buildPhase2OversightFindingPrompt } from '../prompts/panel_prompts.ts';

type Side = 'DEFENDER' | 'CHALLENGER';
const layers = {
  l1: 'Matthew 1:19 "Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily."',
  l2: 'paradeigmatisai (G3856), to make a publick example',
  l3: 'Hebrews 6:6 "seeing they crucify to themselves the Son of God afresh, and put him to an open shame."',
  links: { l1: 'Matthew 1:19 names his purpose.', l2: 'G3856 is the word behind publick example.', l3: 'Hebrews 6:6 uses the same word.' },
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

test('the page of a finding on a press names the grades and the form of an open reason; the page of a finding on a check does not', t => {
  const f = (kind: string): any => ({ seat: 'sol', item_id: 'P1', kind, current_grade: 'UNDERDETERMINED', verdict: 'VETO', reason: 'r', layers });
  const lineAt = (t: string) => t.indexOf(TEXT_14_FINDING_LINE);
  assert.equal(lineAt(buildPhase2OversightFindingPrompt([f('collision')])), -1);
  process.env.UNDECIDED_PRESSES_FINAL_ENABLED = 'true';
  t.after(() => delete process.env.UNDECIDED_PRESSES_FINAL_ENABLED);
  const page = buildPhase2OversightFindingPrompt([f('collision')]);
  assert.ok(lineAt(page) > 0 && lineAt(page) < page.indexOf('Write ONLY what is owed above'));
  assert.equal(lineAt(buildPhase2OversightFindingPrompt([f('answer_check')])), -1);
  assert.equal(applyUndecidedToOversightVetoLine(`x ${TEXT_13_OLD} y`), `x ${TEXT_13_NEW} y`);
});

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  // The cases of Wall 20509 B, on a sheet whose undecided press has its open ground and whose answer meets the press.
  const link = side === 'DEFENDER' ? 'D1' : 'C1';
  const old = 'OPEN: Hebrews 6:6 "put him to an open shame" conflicts with the step that names his purpose';
  const base = (): any => {
    const s = sheet(side, 'UNDERDETERMINED');
    s.collisions[0].reason = old;
    s.answer_checks = [{ id: 'V1', side, verse: 'Matthew 1:19', grade: 'MEETS', layers: { statement: 'the answer names his purpose' } }];
    return s;
  };
  const checklist: any = {
    defender_links: side === 'DEFENDER' ? [{ id: link, text: 'his purpose', is_keystone: true }] : [],
    challenger_links: side === 'CHALLENGER' ? [{ id: link, text: 'his purpose', is_keystone: true }] : [],
    pressed_verses: [{ id: 'V1', side, verse: 'Matthew 1:19', target_link: link }],
    collisions: [{ id: 'P1', def_link: side === 'DEFENDER' ? link : null, chal_link: side === 'CHALLENGER' ? link : null, verse: 'Matthew 1:19' }],
  };
  const answer = (t: any, words: string, grade: string, before = old) => {
    process.env.UNDECIDED_PRESSES_FINAL_ENABLED = 'true';
    t.after(() => delete process.env.UNDECIDED_PRESSES_FINAL_ENABLED);
    const f: any = { seat: 'sol', item_id: 'P1', kind: 'collision', current_grade: 'UNDERDETERMINED', verdict: 'VETO', reason: 'r', layers };
    const out = applyJudgeOversightAnswers({ ...base(), collisions: [{ ...base().collisions[0], reason: before }] }, [f], [{ item_id: 'P1', answer: 'CORRECTED', grade, words, layers } as any], { rounds: {}, checklist });
    return { asked: out.form_invalid_items.map(i => i.item_id), done: out.corrected_ids, grade: out.ledger.collisions[0].grade, reason: out.ledger.collisions[0].reason };
  };
  test(`${side}: undecided sent again without its open ground is asked once more, and the old ground stays`, t => {
    assert.deepEqual(answer(t, 'both readings fit the rows', 'UNDERDETERMINED'), { asked: ['P1'], done: [], grade: 'UNDERDETERMINED', reason: old });
  });
  test(`${side}: a press that had no open ground before is not asked for it a second time`, t => {
    assert.deepEqual(answer(t, 'both readings fit the rows', 'UNDERDETERMINED', 'first reason').done, ['P1']);
  });
  test(`${side}: undecided sent again with a new open ground is taken`, t => {
    const now = 'OPEN: Matthew 1:19 "minded to put her away privily" conflicts with the step that names his purpose';
    assert.deepEqual(answer(t, now, 'UNDERDETERMINED'), { asked: [], done: ['P1'], grade: 'UNDERDETERMINED', reason: now });
  });
  test(`${side}: a word that is no grade, such as HELD, is asked once more`, t => {
    assert.deepEqual(answer(t, 'the rows carry it', 'HELD'), { asked: ['P1'], done: [], grade: 'UNDERDETERMINED', reason: old });
  });
  test(`${side}: STANDS is taken with its own words`, t => {
    assert.deepEqual(answer(t, 'the rows carry it', 'STANDS'), { asked: [], done: ['P1'], grade: 'STANDS', reason: 'the rows carry it' });
  });
}
