/**
 * THE DEFENDER'S OWN RULE: a proven press that the Defender leaves unanswered fails the Defender link it is laid on, once
 * (md_notes_rulings 372, 398, 412 item 2; Walls 20890 D, 20892 to 20895, 20904, 20905 C). Nothing of it reaches the Challenger.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { missedPressFailsDefenderLinkEnabled, pressOfDefenderCheck, pressesOnDefenderLinks } from '../core/missed_press_defender.ts';
import { deriveSeatOutcome, formatSideStandingLine, parseLedgerDetailLine, renderLedgerMarkdown } from '../core/verdict_ledger.ts';

type Any = any;
const SIDES = ['DEFENDER', 'CHALLENGER'] as const;
type Side = (typeof SIDES)[number];
const other = (s: Side): Side => (s === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER');
const letter = (s: Side): string => s[0];
const LAYERS = { l1: 'Genesis 1:1 "In the beginning"', l2: 'x', l3: 'y', l4: 'z' };

/** Five links a side, the fifth the keystone; one press on each link of `side`, V1 on link 1 and so on. */
const VERSES = ['Hebrews 7:10', 'Acts 2:30', 'Romans 1:3', 'Luke 1:32', '2 Samuel 7:12'];
function sheet(side: Side, missed: number[], over: { status?: Record<string, string>; grade?: string; broken?: number[]; noLayers?: boolean } = {}): Any {
  const links = SIDES.flatMap(s => [1, 2, 3, 4, 5].map(n => ({ id: `${letter(s)}${n}`, side: s, status: over.status?.[`${letter(s)}${n}`] || 'STANDS', is_keystone: n === 5, layers: LAYERS })));
  const collisions = SIDES.flatMap(s =>
    [1, 2, 3, 4, 5].map(n => ({
      id: `P${letter(s)}${n}`, target_side: s, verse: VERSES[n - 1],
      def_link: s === 'DEFENDER' ? `D${n}` : null, chal_link: s === 'CHALLENGER' ? `C${n}` : null,
      grade: s === side && over.broken?.includes(n) ? `${s}_LINK_BROKEN` : 'STANDS', layers: LAYERS,
    })));
  const answer_checks = VERSES.map((verse, i) => ({
    id: `V${i + 1}`, side, verse, grade: missed.includes(i + 1) ? over.grade || 'MISSES' : 'MEETS', layers: LAYERS,
    ...(over.noLayers && missed.includes(i + 1) ? { not_entered_no_layers: true } : {}),
  }));
  return { links, collisions, answer_checks, concede_answers: [] };
}
const presses = (side: Side): Any[] => VERSES.map((verse, i) => ({ id: `V${i + 1}`, side, verse, link: `${letter(side)}${i + 1}` }));
const derive = (s: Any, side: Side, opts: Any = {}): Any => deriveSeatOutcome(s, { defender_presses_on_links: presses(side), ...opts });
const of = (d: Any, side: Side): Any =>
  side === 'DEFENDER'
    ? { bd: d.def_breakdown, failed: d.def_chain_failed, sum: d.def_links_summary, ks: d.keystone, standing: d.defense_standing }
    : { bd: d.chal_breakdown, failed: d.chal_chain_failed, sum: d.chal_links_summary, ks: d.chal_keystone, standing: d.challenge_standing };

test('MPD-1 one missed press fails its link and leaves the chain standing', () => {
  for (const side of ['DEFENDER'] as Side[]) {
    const d = derive(sheet(side, [2]), side);
    const me = of(d, side);
    assert.deepEqual([me.bd.total, me.bd.not_answered, me.failed, me.ks], [1, 1, false, 'STANDS']);
    assert.deepEqual(me.sum.failed_links, [`${letter(side)}2`]);
    assert.deepEqual(me.sum.not_answered_links, [{ id: `${letter(side)}2`, verses: ['Acts 2:30'] }]);
    assert.equal(of(d, other(side)).bd.total, 0);
  }
});

test('MPD-2 two links with a missed press, or the keystone alone, fail the chain', () => {
  for (const side of ['DEFENDER'] as Side[]) {
    assert.equal(of(derive(sheet(side, [1, 2]), side), side).failed, true);
    const k = of(derive(sheet(side, [5]), side), side);
    assert.deepEqual([k.failed, k.ks, k.bd.total], [true, 'BROKEN', 1]);
  }
  assert.equal(derive(sheet('DEFENDER', [1, 2]), 'DEFENDER').result_word, 'CHALLENGER WINS');
});

test('MPD-3 many verses missed on one link fail it once, and one check never fails two links', () => {
  for (const side of ['DEFENDER'] as Side[]) {
    const one = presses(side).map(p => ({ ...p, link: `${letter(side)}1` }));
    const d = of(derive(sheet(side, [1, 2, 3, 4, 5]), side, { defender_presses_on_links: one }), side);
    assert.deepEqual([d.bd.total, d.failed], [1, false]);
    const twice = [...presses(side), { id: 'V9', side, verse: VERSES[0], link: `${letter(side)}3` }];
    assert.equal(of(derive(sheet(side, [1]), side, { defender_presses_on_links: twice }), side).bd.total, 1);
  }
});

test('MPD-4 a link that failed otherwise is not counted twice, and a missed press takes a link out of the narrowed count', () => {
  for (const side of ['DEFENDER'] as Side[]) {
    const L = letter(side);
    assert.equal(of(derive(sheet(side, [2], { broken: [2] }), side), side).bd.total, 1);
    for (const status of ['CONCEDED', 'UNFOOTED_L4']) assert.equal(of(derive(sheet(side, [2], { status: { [`${L}2`]: status } }), side), side).bd.total, 1);
    const narrowed = { [`${L}1`]: 'NARROWED_SPARED', [`${L}2`]: 'NARROWED_SPARED', [`${L}3`]: 'NARROWED_SPARED' };
    const d = of(derive(sheet(side, [2], { status: narrowed }), side), side);
    assert.deepEqual([d.bd.total, d.bd.narrow_cap, d.bd.not_answered], [1, 0, 1]);
  }
});

test('MPD-5 no answer block fails the link as well; a MEETS, an unread check and a check without layers do not', () => {
  for (const side of ['DEFENDER'] as Side[]) {
    assert.equal(of(derive(sheet(side, [2], { grade: 'UNANSWERED' }), side), side).bd.total, 1);
    for (const grade of ['MEETS', 'UNREADABLE']) assert.equal(of(derive(sheet(side, [2], { grade }), side), side).bd.total, 0);
    assert.equal(of(derive(sheet(side, [2], { noLayers: true }), side), side).bd.total, 0);
  }
});

test('MPD-6 a press on a NULL keystone fails nothing', () => {
  for (const side of ['DEFENDER'] as Side[]) {
    const d = of(derive(sheet(side, [5]), side, { null_keystones: [{ side, ids: [`${letter(side)}5`] }] }), side);
    assert.equal(d.bd.total, 0);
  }
});

test('MPD-7 only proven presses with a known link count; each of them counts', () => {
  for (const side of ['DEFENDER'] as Side[]) {
    const L = letter(side);
    const pressed_verses: Any[] = Array.from({ length: 11 }, (_, i) => ({ id: `V${i + 1}`, side, verse: `Psalms ${i + 1}:1`, means: '', target_link: `${L}3` }));
    pressed_verses.push({ id: 'V12', side, verse: 'Acts 2:30', means: '', target_link: `UNLINKED_${L}` });
    assert.deepEqual(pressesOnDefenderLinks({ pressed_verses }).map(p => p.id), Array.from({ length: 11 }, (_, i) => `V${i + 1}`));
    const s = sheet(side, []);
    s.answer_checks = [{ id: 'V9', side, verse: 'Psalms 9:1', grade: 'MISSES', layers: LAYERS }];
    assert.equal(of(deriveSeatOutcome(s, { defender_presses_on_links: pressesOnDefenderLinks({ pressed_verses }) }), side).bd.total, 1);
  }
});

test('MPD-8 a check is matched by its number and its verse; a number that stands for another verse is not trusted', () => {
  for (const side of ['DEFENDER'] as Side[]) {
    const s = sheet(side, []);
    s.answer_checks = [{ id: 'V1', side, verse: 'Acts 2:30', grade: 'MISSES', layers: LAYERS }];
    assert.deepEqual(of(derive(s, side), side).sum.failed_links, [`${letter(side)}2`]);
    s.answer_checks = [{ id: 'V1', side: other(side), verse: 'Hebrews 7:10', grade: 'MISSES', layers: LAYERS }];
    assert.equal(of(derive(s, side), side).bd.total, 0);
    // The verse is pressed on two links and the number is wrong: which link it speaks of is not known, so none fails.
    s.answer_checks = [{ id: 'V9', side, verse: 'Acts 2:30', grade: 'MISSES', layers: LAYERS }];
    const twice = [...presses(side), { id: 'V6', side, verse: 'Acts 2:30', link: `${letter(side)}4` }];
    assert.equal(of(derive(s, side, { defender_presses_on_links: twice }), side).bd.total, 0);
  }
  // A verse of blanks alone is no verse: the number counts.
  assert.equal(pressOfDefenderCheck({ id: 'V1', side: 'DEFENDER', verse: '   ' }, presses('DEFENDER') as never, (a, b) => a === b)?.id, 'V1');
});

test('MPD-9 the sheet names the missed verse, and the count line is read back; an older line reads as before', () => {
  for (const side of ['DEFENDER'] as Side[]) {
    const s = sheet(side, [1, 5]);
    const d = derive(s, side);
    const text = renderLedgerMarkdown('sol', s, d);
    const L = letter(side);
    assert.ok(text.includes(`PRESS NOT ANSWERED: ${L}1 (Hebrews 7:10); ${L}5 (2 Samuel 7:12)`));
    const p: Any = parseLedgerDetailLine(text);
    assert.deepEqual([p.def_not_answered, p.chal_not_answered], side === 'DEFENDER' ? [2, undefined] : [undefined, 2]);
    const plain = renderLedgerMarkdown('sol', s, deriveSeatOutcome(s, {}));
    assert.ok(!plain.includes('not_answered') && !plain.includes('PRESS NOT ANSWERED'));
    assert.ok(parseLedgerDetailLine(plain) && !('def_not_answered' in (parseLedgerDetailLine(plain) as Any)));
  }
  assert.ok(!formatSideStandingLine('DEFENSE STANDING', 'COLLAPSED' as Any, { breaks: 2, unfooted: 0, conceded: 0, narrow_cap: 0, total: 2 }).includes('not_answered'));
});

test('MPD-10 off where nothing sets it: a sheet with misses gives the same result as before', () => {
  assert.equal(missedPressFailsDefenderLinkEnabled({}), false);
  assert.equal(missedPressFailsDefenderLinkEnabled({ MISSED_PRESS_FAILS_DEFENDER_LINK_ENABLED: 'true' }), true);
  for (const side of ['DEFENDER'] as Side[]) {
    const d = of(deriveSeatOutcome(sheet(side, [1, 2, 5]), {}), side);
    assert.deepEqual([d.bd.total, d.failed, 'not_answered' in d.bd, 'not_answered_links' in d.sum], [0, false, false, false]);
  }
});

test('MPD-11 the page of the debate reads the count line of the Defender, old and new', () => {
  const js = fs.readFileSync(path.resolve(import.meta.dirname, '../../../../vercel-dashboard/public/odv1.js'), 'utf8');
  const box: Any = { TABS: [['challenger', 'Challenger']], setupCtl() {}, loadTab() {}, cur: 'odv1', window: {}, console, document: { getElementById: () => ({ classList: { add() {}, remove() {} } }) } };
  vm.runInNewContext(js, box);
  for (const side of ['DEFENDER'] as Side[]) {
    const s = sheet(side, [1, 5]);
    const now = box.odLedgerDetail(renderLedgerMarkdown('sol', s, derive(s, side)));
    assert.deepEqual([now.def_not_answered, now.chal_not_answered], side === 'DEFENDER' ? [2, 0] : [0, 2]);
    const old = box.odLedgerDetail(renderLedgerMarkdown('sol', s, deriveSeatOutcome(s, {})));
    assert.deepEqual([old.def_not_answered, old.chal_not_answered, old.def_total_links], [0, 0, 5]);
  }
});

test('MPD-12 the Challenger is untouched: its missed presses change no figure, no standing and no line of it', () => {
  const s = sheet('CHALLENGER', [1, 2, 5]);
  const mine: Any = deriveSeatOutcome(s, { defender_presses_on_links: presses('CHALLENGER') });
  assert.deepEqual(mine, deriveSeatOutcome(s, {}));
  const pressed_verses: Any[] = [{ id: 'V1', side: 'CHALLENGER', verse: 'Acts 2:30', means: '', target_link: 'C2' }];
  assert.deepEqual(pressesOnDefenderLinks({ pressed_verses }), []);
});

test('MPD-13 ids and links written in small letters are read as the same press and the same link', () => {
  const small = presses('DEFENDER').map((p: Any) => ({ ...p, id: p.id.toLowerCase(), link: p.link.toLowerCase() }));
  const s = sheet('DEFENDER', [1, 2]);
  assert.deepEqual(deriveSeatOutcome(s, { defender_presses_on_links: small }), derive(s, 'DEFENDER'));
  assert.equal(pressOfDefenderCheck({ id: 'v2', side: 'DEFENDER', verse: '' }, small, () => false)?.link, 'D2');
});
