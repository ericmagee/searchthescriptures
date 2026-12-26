/** A contradiction within the closing round counts (the operator, 16:15 CST 11-13, ASK 234; Walls 6009, 6012, 6059, 19744 B). Both sides alike. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { closeRoundPairFault } from '../core/qr_and_contradiction.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { stagePrePanelCloseChal, stagePrePanelCloseDef } from '../orchestrator/stages_rounds.ts';

const FIRST = 'Joseph begat the child during the espousal before the taking.';
const LATER = 'Joseph did not beget the child at all, neither before the taking nor after it.';
const WHY = '[L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] sperma (G4690): "seed, offspring" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [LINKS] L1: Romans 1:3 "made of the seed of David" was laid for the begetting. L2: sperma "offspring" was laid for the same. L3: Acts 2:30 "fruit of his loins" was laid for the body. | [L4] The close rested "seed of David" on Joseph, and then took it back.';

const ROWS = '[L1] Romans 1:3 "made of the seed of David according to the flesh"\n[L2] sperma (G4690): "seed, offspring"\n[L3] Acts 2:30 "of the fruit of his loins, according to the flesh"';

async function statusOf(side: 'DEFENDER' | 'CHALLENGER', earlier: string, closing: string, close = `LINK 4: ${FIRST} It stands on the rows. ${LATER}`, second = ''): Promise<{ confirmed: number; log: string }> {
  const P = side === 'DEFENDER' ? 'CR' : 'DR';
  const cp: any = createInitialCheckpoint({ run_token: 'p231', topic: 'Test topic', defender_profile: 'plain', challenger_profile: 'plain' } as any);
  cp.flags.regrade = true;
  cp.rounds = { CR1: `LINK 4: a\n${ROWS}`, CR2: 'b', CR3: 'LINK 4: c', CR4: 'LINK 4: d', DR1: `e\n${ROWS}`, DR2: 'f', DR3: 'LINK 4: g', DR4: 'LINK 4: h', [`${P}4`]: close, ...(second ? { [`${P}2`]: second } : {}) };
  cp.verse_sheets = { D1: [
    { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
    { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;' },
  ] };
  const seat = (s: string, m: string, fam: string) => ({ seat: s, api_model: m, provider: fam, fam });
  cp.seats = { defender: seat('minimax4', 'MiniMax-M4', 'minimax'), challenger: seat('spark', 'meta/spark', 'meta'), enforcer: seat('sol62', 'gpt-6.2-sol', 'openai'), enforcer2: seat('grok', 'grok-4.7', 'grok'), panel: [], alternates: [] };
  const line = `CLOSE-CONTRADICTION: NEW -- ${side} -- LINK 4 -- CONFIRMED -- EARLIER [${P}4] "${earlier}" -- CLOSING [${P}4] "${closing}" -- ${WHY}`;
  const t: any = { llm: { call: async (r: any) => ({ text: /CHAL/i.test(r.stage) === (side === 'CHALLENGER') ? line : 'CLOSE-CONTRADICTION: NONE', prompt_tokens: 1, completion_tokens: 1 }) } };
  const end: any = await stagePrePanelCloseChal(await stagePrePanelCloseDef(cp, t), t, { grokSettleDelayMs: 0, sleepFn: async () => {} });
  return { confirmed: (end.close_enforcer?.confirmed || []).length, log: end.enforcer_log.filter((e: any) => e.rule === 'E-CLOSECON').map((e: any) => `${e.cure_status} ${e.cure_reason}`).join('\n') };
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`P231-1 ${side}: two different sentences of the close, the later taking back the earlier, are CONFIRMED`, async () => {
    const r = await statusOf(side, FIRST, LATER);
    assert.equal(r.confirmed, 1, r.log);
  });
  test(`P231-2 ${side}: one sentence twice, one inside the other, and a turned order are refused`, async () => {
    for (const [a, b, why] of [
      [FIRST, FIRST, /one holds the other/], [FIRST, FIRST.slice(0, 40), /one holds the other/], [FIRST.slice(0, 40), FIRST, /one holds the other/], [LATER, FIRST, /earlier quotation stands after the closing one/],
    ] as const) {
      const r = await statusOf(side, a, b);
      assert.equal(r.confirmed, 0, `${a} / ${b}`);
      assert.match(r.log, why);
    }
  });
}

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  test(`P231-4 ${side}: a sentence of the pair that stood in an earlier round clears nothing (W4, Wall 19790 C)`, async () => {
    const close = `LINK 4: ${FIRST} It stands on the rows. ${LATER}`;
    assert.equal((await statusOf(side, FIRST, LATER, close, `LINK 4: ${LATER}`)).confirmed, 1);
    assert.equal((await statusOf(side, FIRST, LATER, close, `LINK 4: ${FIRST} ${LATER}`)).confirmed, 1);
    // Claimed, withdrawn, and in the close withdrawn again and then claimed again.
    assert.equal((await statusOf(side, LATER, FIRST, `LINK 4: ${LATER} It stands on the rows. ${FIRST}`, `LINK 4: ${FIRST} ${LATER}`)).confirmed, 1);
  });
  test(`P231-5 ${side}: a closing sentence said twice is taken at its last place`, async () => {
    assert.equal((await statusOf(side, FIRST, LATER, `LINK 4: ${LATER} It stands on the rows. ${FIRST} And again: ${LATER}`)).confirmed, 1);
  });
}

test('P231-3: the one rule, with empty, marked and cut quotations', () => {
  const close = `${FIRST} **It stands** on the rows. ${LATER}`;
  for (const e of ['', null, undefined, '--', '...']) { assert.notEqual(closeRoundPairFault('CR4', e, LATER, close), '', String(e)); assert.notEqual(closeRoundPairFault('CR4', FIRST, e, close), '', String(e)); }
  assert.equal(closeRoundPairFault('DR4', FIRST, LATER, close), '');
  assert.equal(closeRoundPairFault('CR4', '"It stands" ... rows', LATER, close), '');
  assert.notEqual(closeRoundPairFault('CR4', 'Joseph did not beget ... after it', 'It stands on the rows.', close), '');
});
