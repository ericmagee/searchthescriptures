/**
 * A claim or a press with a layer missing goes back once to the side that wrote it (Wall 18463 C 3, C 4), the same way
 * for both sides and in all eight rounds. No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { claimsLeftShort, claimsLeftShortBlock } from '../core/data_integrity.ts';
import { formatDebaterOpenEntriesBlock } from '../core/bad_testimony_dashboard.ts';
import { stageSingleRound, stageSingleRoundRetry } from '../orchestrator/stages_rounds.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';

const SET = { FOUR_LAYERS_REQUIRED_ENABLED: 'true', LAYERS_DATA_INTEGRITY_ENABLED: 'true' };
async function on(fn: () => unknown, set: Record<string, string> = SET) {
  const before = Object.keys(SET).map(k => [k, process.env[k]] as const);
  for (const k of Object.keys(SET)) k in set ? (process.env[k] = set[k]) : delete process.env[k];
  try {
    await fn();
  } finally {
    for (const [k, v] of before) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}
const L1 = '**[L1]** Matthew 1:24 "and took unto him his wife"';
const L2 = '**[L2]** *paralambano* (G3880)';
const L3 = '**[L3]**\n- Matthew 1:25 "And knew her not till she had brought forth her firstborn son"';
const L4 = '**[L4]** The taking comes after the finding.';
const claim = (...parts: string[]) => `## 1. The taking\n\n${parts.join('\n\n')}`;
const SIDES = [
  ['DEFENDER', 'CR', 'D'],
  ['CHALLENGER', 'DR', 'C'],
] as const;

for (const [side, R, P] of SIDES) {
  test(`CB-1 ${side}: a claim with all three lower layers stays; each missing layer is named`, () => {
    const lacks = (...parts: string[]) => claimsLeftShort({ [`${R}1`]: claim(...parts) }, `${R}1`).map(x => x.missing.join());
    assert.deepEqual(lacks(L1, L2, L3, L4), []);
    assert.deepEqual(lacks(L1, L3, L4), ['L2']);
    assert.deepEqual(lacks(L1, '[L2] NOT LAID', L3, L4), ['L2']);
    assert.deepEqual(lacks(L2, L4), ['L1,L3']);
    assert.deepEqual(lacks(L4), ['L1,L2,L3']);
    assert.deepEqual(lacks(L1, L2), [], 'no [L4], no claim');
    for (const blank of ['not applicable', 'not at issue here', 'no word is laid', 'see above']) {
      assert.deepEqual(lacks(`[L1] ${blank}`, L2, L3, L4), ['L1'], blank);
      assert.deepEqual(lacks(L1, `[L2] ${blank}`, L3, L4), ['L2'], blank);
      assert.deepEqual(lacks(L1, L2, `[L3] ${blank}`, L4), ['L3'], blank);
    }
    assert.deepEqual(lacks(L1, '[L2] παρέλαβεν, he took', L3, L4), []);
    assert.deepEqual(lacks(L1, '[L2] gynaika (a wife)', L3, L4), []);
  });

  test(`CB-2 ${side}: the layer may stand in another block for the same link, not in a block of another link`, () => {
    const link = (n: number, ...parts: string[]) => `### LINK ${n}\n${parts.join('\n')}`;
    const at = (other: number) => claimsLeftShort({ [`${R}3`]: `${link(1, L1, L3, L4)}\n${link(other, L2)}` }, `${R}3`).length;
    assert.equal(at(1), 0);
    assert.equal(at(2), 1);
  });

  test(`CB-3 ${side}: a layer in an earlier round counts where the claim names that round at the same verse`, () => {
    const at = (tail: string, verse: string) =>
      claimsLeftShort({ [`${R}1`]: claim(L1, L2, L3, L4).replaceAll('Matthew 1:2', verse), [`${R}2`]: claim(L1, L3, `${L4}${tail}`) }, `${R}2`).length;
    assert.equal(at(` | PROVEN IN [${R}1]`, 'Matthew 1:2'), 0);
    assert.equal(at('', 'Matthew 1:2'), 1);
    assert.equal(at(` | PROVEN IN [${R}1]`, 'Luke 3:2'), 1);
  });

  test(`CB-4 ${side}: the other side's words, set out in a list, are not this side's claim`, () => {
    assert.deepEqual(claimsLeftShort({ [`${R}4`]: `OPPONENT'S GRANTS\n${L4}` }, `${R}4`), []);
  });

  test(`CB-5 ${side}: a press with neither its two layers nor a block that holds them goes back`, () =>
    on(() => {
      const [round, head] = side === 'DEFENDER' ? ['CR3', "CHALLENGER'S"] : ['DR2', "DEFENDER'S"];
      const at = (proof: string) =>
        claimsLeftShort({ [`${R}1`]: claim(L1, L2, L3, L4), [round]: `${head} UNSUPPORTED-L4 PREMISES:\n1. LINK 1: no union is told.\nPRESSED WITH: Matthew 1:24 "and took unto him his wife" -- MEANS: the taking is later. ${proof}` }, round)
          .filter(x => x.kind === 'PRESS')
          .map(x => x.missing.join());
      assert.deepEqual(at('| [L2] G3880'), ['L3']);
      assert.deepEqual(at('| [L2] G3880 | [L3] Matthew 1:25'), []);
      assert.deepEqual(at(`| PROVEN IN [${R}1]`), []);
    }));

  test(`CB-6 ${side}: the first round goes back once, naming the layer, and what is still short is kept on the record`, () =>
    on(async () => {
      const key = `${P}1` as 'D1' | 'C1';
      const seat = (s: string) => ({ seat: s, fam: 'openai', api_model: 'gpt-6.1-terra', max_tokens: 16000 });
      const start = () =>
        ({
          ...createInitialCheckpoint({ topic: 'Did Christ have a biological father?', defender: { engine: 'a', profile: 'plain' }, challenger: { engine: 'b', profile: 'plain' }, run_token: 'T' } as any),
          seats: { defender: seat('a'), challenger: seat('b'), panel: [], alternates: [] },
          rounds: key === 'C1' ? { CR1: claim(L1, L2, L3, L4) } : {},
        }) as any;
      const row = { book: 'Matthew', chapter: 1, verse: 24, text: 'and took unto him his wife' };
      const world = (replies: string[]) => {
        const asked: any[] = [];
        return {
          asked,
          t: {
            llm: { call: async (q: any) => (asked.push(q), { text: replies[asked.length - 1], finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cost_usd: 0 }) },
            db: { readVersesForTopic: async () => [row], readVersesByRefs: async () => [row], readOriginalWords: async () => [], readLexiconWords: async () => [] },
          } as any,
        };
      };
      const short = claim(L1, L3, L4);
      const whole = claim(L1, L2, L3, L4);
      const clean = world([whole]);
      assert.equal((await stageSingleRound(start(), clean.t, key)).pending_round_retry, null);
      for (const [second, left] of [[whole, 0], [short, 1]] as const) {
        const w = world([short, second]);
        const back = await stageSingleRound(start(), w.t, key);
        assert.equal(back.stage_cursor, `ROUND_${key}B`);
        assert.deepEqual(back.pending_round_retry?.resend_reasons, ['CLAIM_LAYERS']);
        assert.match(String((back.pending_round_retry as any).retry_user_msg.content), /- missing \[L2\]: \[L4\] The taking comes after the finding\./);
        const done = await stageSingleRoundRetry(back, w.t, key);
        assert.equal(w.asked.length, 2, 'once');
        assert.equal(done.rounds[`${R}1` as 'CR1'], second);
        assert.equal(done.round_records.at(-1)?.claims_short?.length, left);
        assert.notEqual(done.stage_cursor, `ROUND_${key}B`);
      }
      await on(async () => assert.equal((await stageSingleRound(start(), world([short]).t, key)).pending_round_retry, null), {});
    }));
}

test('CB-7: the judges see what each side left short, and nothing where no side did', () => {
  const claims_short = [{ kind: 'CLAIM' as const, where: '[L4] The taking comes after the finding.', missing: ['L2'] }];
  assert.equal(claimsLeftShortBlock([{ round_key: 'D1', side: 'defender', claims_short: [] }]), '');
  const text = claimsLeftShortBlock([
    { round_key: 'D1', side: 'defender', claims_short },
    { round_key: 'C4', side: 'challenger', claims_short },
  ]);
  assert.match(text, /THE DEFENDER:\n- \[CR1\] without \[L2\]: \[L4\] The taking/);
  assert.match(text, /THE CHALLENGER:\n- \[DR4\] without \[L2\]: \[L4\] The taking/);
});

test('CB-8: the report prints the layers a side laid, with no mark for the rest', () =>
  on(() => {
    const entry = { num: 1, side: 'DEFENDER', round: 'CR1', link_id: 'D1', quote: 'A claim.', class: 'CLASS 1', status: 'OPEN', count: 1, laid_in_rounds: ['CR1'], laid_line_positions: [1], card: { l1_verse: 'Matthew 1:20', l2_lexicon: { strong: 'NONE' }, l3_support: 'NONE_CITED', establishment: 'Takes the matter as given.' } };
    const print = () => formatDebaterOpenEntriesBlock({ phase2_ledger: [entry] } as any, 'DEFENDER', 3, new Map([['Matthew 1:20', 'But while he thought']]), new Map(), {} as any);
    assert.match(print(), /\[L1\] Matthew 1:20: "But while he thought" \[L4\] Takes the matter/);
    process.env.LAYERS_DATA_INTEGRITY_ENABLED = 'false';
    assert.match(print(), /\[L2\] NOT LAID \[L3\] NOT LAID/);
  }));

for (const [side, R] of SIDES) {
  test(`CB-9 ${side}: no [L2] is asked for where the [L1] is a verse of the Apocrypha, in a claim or a press`, () =>
    on(() => {
      const apocrypha = '**[L1]** Sirach 23:22 "Thus shall it go also with the wife that leaveth her husband"';
      const lacks = (l1: string, ...parts: string[]) => claimsLeftShort({ [`${R}1`]: claim(l1, ...parts, L4) }, `${R}1`).map(x => x.missing.join());
      assert.deepEqual(lacks(apocrypha, L3), []);
      assert.deepEqual(lacks(apocrypha), ['L3']);
      assert.deepEqual(lacks(L1, L3), ['L2']);
      const [round, head] = side === 'DEFENDER' ? ['CR3', "CHALLENGER'S"] : ['DR2', "DEFENDER'S"];
      const press = (ref: string, proof: string) =>
        claimsLeftShort({ [`${R}1`]: claim(apocrypha, L3, L4), [round]: `${head} UNSUPPORTED-L4 PREMISES:\n1. LINK 1: no wife is told.\nPRESSED WITH: ${ref} "that leaveth her husband" -- MEANS: she is a wife. ${proof}` }, round)
          .filter(x => x.kind === 'PRESS')
          .map(x => x.missing.join());
      assert.deepEqual(press('Sirach 23:22', '| [L3] Matthew 1:25'), []);
      assert.deepEqual(press('Sirach 23:22', `| PROVEN IN [${R}1]`), []);
      assert.deepEqual(press('Sirach 23:22', ''), ['L3']);
      assert.deepEqual(press('Matthew 1:24', '| [L3] Matthew 1:25'), ['L2']);
    }));
}
