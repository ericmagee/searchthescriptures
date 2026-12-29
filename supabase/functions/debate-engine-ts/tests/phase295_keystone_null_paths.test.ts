/** Phase 295 -- the paths beside the sheet that must know of a NULL keystone (AG, Wall 20774), each for both sides. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { challengerKeystoneHeld, evaluateOption1ChainSurvival } from '../core/contracts.ts';
import { checkKeystoneLine, declaredFooting, declaredKeystone, withReturnedKeystone } from '../core/frozen_keystone.ts';
import { applyReconsiderationAndOversight } from '../core/verdict_ledger.ts';
import type { LedgerSide, VerdictLedger } from '../core/verdict_ledger.ts';
import { reportWordsFrozen } from '../core/frozen_keystone_words.ts';
import { afterRoundKeystoneLine, readApproval } from '../orchestrator/stages_keystone_line.ts';
import type { DebateCheckpoint, RoundKey } from '../orchestrator/types.ts';

process.env.KEYSTONE_FROZEN_ENABLED = 'true';
const SIDES = [{ d: 'D', up: 'DEFENDER', first: 'CR1', third: 'CR3' }, { d: 'C', up: 'CHALLENGER', first: 'DR1', third: 'DR3' }] as const;
const CLAIM = 'Christ had a biological father, Joseph.';
const chain = (d: string, last: string): string => `DECLARED CHAIN\n${d}1: The first claim. [L1] Romans 1:3\n${d}2: ${last}`;
const LAYERS = { l1: 'Romans 1:3', l2: 'G4690', l3: 'Luke 1:32', l4: 'It gives up the line, whole.', links: { l1: 'It names the seed.', l2: 'The word is of seed.', l3: 'It names the throne.' } };

test('P295-1: Final Oversight takes no lower link for the keystone of a side whose keystone is NULL', () => {
  const ledger = (status: string): VerdictLedger => ({
    links: ['D1', 'D2', 'C1', 'C2'].map(id => ({ id, side: id[0] === 'D' ? 'DEFENDER' : 'CHALLENGER', status: id[1] === '2' ? status : 'FOOTED', reason: '', layers: LAYERS })),
    collisions: [], answer_checks: [],
  }) as unknown as VerdictLedger;
  const play = (id: string, status: string, nulls: LedgerSide[]) => {
    const out = applyReconsiderationAndOversight(
      ledger(status), 'sol', { items: [] } as never, [],
      [{ seat: 'sol', item_id: id, verdict: 'ENFORCE_CONCEDED', reason: 'It says "he is Joseph" and it says "he is not".', layers: LAYERS }] as never,
      undefined, undefined, { null_keystones: nulls.map(side => ({ side, ids: [side === 'DEFENDER' ? 'D3' : 'C3'] })) },
    );
    return [out.ledger.links.find(l => l.id === id)!.status, (out.refused_reasons || []).join()];
  };
  // The last link of a Defender that has a keystone, unmarked, is still taken for it, as before.
  assert.deepEqual(play('D2', 'FOOTED', []), ['CONCEDED', '']);
  for (const s of SIDES) {
    assert.deepEqual(play(`${s.d}2`, 'FOOTED', [s.up]), ['FOOTED', `${s.d}2:ENFORCE_CONCEDED_NON_NARROWED`]);
    assert.ok(!play(`${s.d}2`, 'NARROWED_SPARED', [s.up])[1].includes('KEYSTONE'));
  }
});

test('P295-2: another keystone does not stand on the layers of the first one; the same one keeps them', () => {
  const OTHER = 'Joseph begat him.';
  for (const s of SIDES) {
    const first = `${chain(s.d, `KEYSTONE: ${CLAIM}`)}\n[L1] 2 Timothy 3:16\n[L2] theopneustos (G2315)\n\nAnother part.`;
    const back = (last: string): string => withReturnedKeystone(first, chain(s.d, last), s.up)!;
    for (const [last, foot] of [
      [`KEYSTONE: ${OTHER} Footing: [L1] Romans 1:3`, '[L1] Romans 1:3'],
      [`KEYSTONE: ${CLAIM} Footing: [L1] Romans 1:3`, '[L1] Romans 1:3'],
      [`KEYSTONE: ${OTHER}\n[L1] Romans 1:3\n[L3] Luke 1:32`, '[L1] Romans 1:3\n[L3] Luke 1:32'],
      [`KEYSTONE: ${OTHER}`, ''],
      [`KEYSTONE: ${CLAIM}`, '[L1] 2 Timothy 3:16\n[L2] theopneustos (G2315)'],
    ]) {
      assert.equal(declaredFooting(back(last), s.up), foot, last);
      assert.ok(back(last).endsWith('Another part.'));
    }
  }
});

test('P295-3: over a Defender that falls by its NULL keystone alone, the Challenger wins only with its keystone held, on every path', () => {
  const src = readFileSync(new URL('../../../../vercel-dashboard/public/odv1.js', import.meta.url), 'utf8');
  const box: Record<string, unknown> = {};
  vm.runInNewContext(`function odLedgerDetail(){return null;}\n${src.match(/function odJudgeWord\(j,row\)\{[\s\S]*?\n\}/)![0]}`, box);
  const page = box.odJudgeWord as (j: unknown, row: unknown) => string;
  const word = (ds: string, cs: string, ks: string, dc = 0, cc = 0) => {
    const raw = `KEYSTONE: D3 -- NULL\nCHALLENGER KEYSTONE: ${ks}`;
    const engine = evaluateOption1ChainSurvival({
      verdict: 'BROKEN', defenseStanding: ds, challengeStanding: cs, defenderConceded: dc, challengerConceded: cc,
      defenderBrokenLinks: 0, challengerBrokenLinks: 0, keyState: null, challengerKeystoneHeld: challengerKeystoneHeld(raw),
    }).word;
    assert.equal(page({ verdict: 'BROKEN', verdict_raw: raw, defense_standing: ds, challenge_standing: cs, conceded_links: dc, challenger_conceded_links: cc }, {}), engine);
    return engine;
  };
  assert.equal(word('KEYSTONE NULL', 'UNBROKEN', 'C3 -- HELD'), 'CHALLENGER WINS');
  assert.equal(word('KEYSTONE NULL', 'KEYSTONE HELD', 'C3 -- challenged, not broken', 0, 1), 'CHALLENGER WINS');
  for (const ks of ['C3 -- NOT CHALLENGED', 'C3 -- challenged, not broken', 'NONE (no keystone named)']) assert.equal(word('KEYSTONE NULL', 'UNBROKEN', ks), 'UNDERDETERMINED', ks);
  assert.equal(word('KEYSTONE NULL', 'KEYSTONE NULL', 'C3 -- NULL'), 'UNDERDETERMINED');
  // Two links conceded decide as they would without NULL, and a broken keystone is as before.
  assert.equal(word('KEYSTONE NULL', 'UNBROKEN', 'C3 -- NOT CHALLENGED', 2), 'CHALLENGER WINS');
  assert.equal(word('KEYSTONE BROKEN', 'UNBROKEN', 'C3 -- NOT CHALLENGED', 1), 'CHALLENGER WINS');
});

test('P295-4: a side whose keystone is NULL is asked for no line in a later round; the other side is', () => {
  for (const s of SIDES) {
    const cp = (nullLink?: string): DebateCheckpoint => ({
      run_token: 'T', flags: {}, request: { topic: 'T' }, call_costs: [], stage_cursor: 'NEXT', round_records: [],
      rounds: { CR1: chain('D', `KEYSTONE: ${CLAIM}`), DR1: chain('C', `KEYSTONE: ${CLAIM}`), [s.third]: 'LINK 1' },
      keystone_lines: [{ round_key: 'D1', state: 'SAME', declared: CLAIM }, { round_key: 'C1', state: 'SAME', declared: CLAIM }]
        .map(r => (nullLink && r.round_key[0] === nullLink ? { ...r, null_link: `${nullLink}2` } : r)),
    }) as unknown as DebateCheckpoint;
    const key = `${s.d}3` as RoundKey;
    const nulled = cp(s.d);
    assert.equal(afterRoundKeystoneLine(nulled, key), nulled);
    for (const other of [undefined, s.d === 'D' ? 'C' : 'D']) assert.equal(afterRoundKeystoneLine(cp(other), key).stage_cursor, 'KEYSTONE_LINE');
  }
});

test('P295-5: "layers": "NONE DECLARED" is a whole answer; no layers are not', () => {
  const answer = (layers: unknown) => readApproval(JSON.stringify({ items: [{ num: 1, answer: 'APPROVED', quote: 'x', statement: 'It says so.', undecided: 'NONE', layers }] }), 'enf', CLAIM);
  assert.deepEqual([answer('NONE DECLARED')?.whole, answer('NONE DECLARED')?.approval.layers?.l3], [true, 'NONE DECLARED']);
  for (const none of ['', 'Romans 1:3', {}, null]) assert.equal(answer(none)?.whole, false);
});

test('P295-6: "Footed on [L1] ..." behind the sentence is footing, also without the word Footing:', () => {
  for (const s of SIDES) {
    for (const foot of ['[L4] Footed on [L1] Luke 1:34 with [L3] Matthew 1:25', '[L4] Founded on [L1] Luke 1:34', '[L4] (footed on Luke 1:34)']) {
      const r1 = chain(s.d, `KEYSTONE: ${CLAIM} ${foot}`);
      assert.deepEqual([declaredKeystone(r1, s.up).claim, declaredKeystone(r1, s.up).faults], [CLAIM, []], foot);
      assert.equal(declaredFooting(r1, s.up), foot);
    }
  }
});

test('P295-7: the Summary on the page names each NULL keystone once, and the guide has the word', () => {
  const src = readFileSync(new URL('../../../../vercel-dashboard/public/odv1.js', import.meta.url), 'utf8');
  const box: Record<string, unknown> = {};
  vm.runInNewContext(`function esc(s){return s;}\n${src.match(/function odNullKeystones\(J\)\{[\s\S]*?\n\}/)![0]}`, box);
  const row = box.odNullKeystones as (J: unknown[]) => string;
  for (const [up, link, name] of [['DEFENDER', 'D3', 'Defender'], ['CHALLENGER', 'C3', 'Challenger']]) {
    const raw = `${up} ${link} -- KEYSTONE NULL: this keystone takes no firm position on the topic.`;
    assert.ok(row([{ verdict_raw: raw }, { verdict_raw: raw }]).includes(`>${name}, ${link}: this keystone takes no firm position on the topic.<`));
    assert.ok(row([{ verdict_raw: `${up} -- KEYSTONE NULL: this side declared no keystone.` }]).includes(`>${name}: this side declared no keystone.<`));
  }
  assert.equal(row([{ verdict_raw: 'KEYSTONE: D3 -- BROKEN' }]), '');
  const guide = 'A keystone explicitly withdrawn, conceded, falls. The score names a keystone only when it is BROKEN.';
  assert.ok(reportWordsFrozen(guide).includes('only when it is BROKEN or NULL (no firm position on the topic, or none declared).'));
  process.env.KEYSTONE_FROZEN_ENABLED = '';
  assert.equal(reportWordsFrozen(guide), guide);
  process.env.KEYSTONE_FROZEN_ENABLED = 'true';
});

test('P295-8: without the word Footing: the claim ends where its sentence ends; a mark inside a sentence that goes on cuts nothing (Walls 20780 and 20781)', () => {
  const G = 'Christ had a biological father, Joseph';
  const FULL = '[L1] Luke 1:34; [L2] sperma (G4690); [L3] Matthew 1:25.';
  const same = (s: (typeof SIDES)[number], line: string, typed: string): string => checkKeystoneLine(declaredKeystone(chain(s.d, line), s.up).line, `MY KEYSTONE, AS DECLARED: ${typed}`).state;
  for (const s of SIDES) {
    for (const [claim, foot] of [
      [`${G}.`, `[L4] Footed on ${FULL}`], [`${G}.`, `[L4] Grounded on ${FULL}`], [`${G}.`, '[L4] Based on D1-D3.'], [`${G}.`, '[L4] (resting on Romans 1:3 with sperma, G4690)'],
      [`${G}.`, FULL], [G, FULL], [`${G}.`, '[L1] Romans 1:3 which was made of the seed of David according to the flesh'], [G, ', as shown by [L1] Romans 1:3'], [G, ' as written in [L1] Romans 1:3; [L2] sperma (G4690)'],
    ]) {
      const line = `KEYSTONE: ${claim}${/^[, ]/.test(foot) ? '' : ' '}${foot}`;
      const d = declaredKeystone(chain(s.d, line), s.up);
      assert.deepEqual([d.claim, d.faults], [claim, []], line);
      assert.ok(foot.includes(declaredFooting(chain(s.d, line), s.up)) && declaredFooting(chain(s.d, line), s.up) !== '', line);
      assert.deepEqual([same(s, line, claim), same(s, line, `${claim} ${foot}`), same(s, line, 'Christ had a legal father, Joseph.')], ['SAME', 'SAME', 'DIFFERENT'], line);
    }
    for (const whole of [
      `According to [L1] Romans 1:3, ${G}.`, `By [L2] sperma (G4690), ${G}.`, 'In [L1] John 1:1 and [L3] Colossians 1:16, Christ is eternal God.', `[L1] Romans 1:3 proves ${G}.`,
      `By inference [L4] resting on [L1] Romans 1:3, ${G}.`, `Christ, as is said in [L1] Romans 1:3, had a biological father.`, `${G}. [L4] Based on the law only.`,
      `${G}, as [L1] Romans 1:3 says.`, `As it is written in [L1] Romans 1:3; [L2] sperma (G4690), ${G}.`,
    ]) {
      const line = `KEYSTONE: ${whole}`;
      const d = declaredKeystone(chain(s.d, line), s.up);
      assert.equal(d.claim, whole);
      assert.equal(declaredFooting(chain(s.d, line), s.up), '', whole);
      assert.deepEqual([same(s, line, whole), same(s, line, `${G}, in the law.`)], ['SAME', 'DIFFERENT'], whole);
    }
  }
});
