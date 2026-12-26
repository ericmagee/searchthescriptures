/**
 * The statement of the closing enforcer and of the forfeit check (Walls 19767 C, L8-5, and 19768 B 2).
 * Each case runs on a line about the Defender and on one about the Challenger. No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { statementLacking, withoutStatement } from '../core/enforcer_statements.ts';
import { rememberVerseWords, rememberWords } from '../core/original_words.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { getCloseEnforcerFourLayerAppendix, runMidDebateConcededGroundForfeitCheck, stagePrePanelCloseChal, stagePrePanelCloseDef } from '../orchestrator/stages_rounds.ts';

const ROWS = JSON.parse(fs.readFileSync(new URL('./fixtures/served_words.json', import.meta.url), 'utf8'));
rememberVerseWords(['matthew 1:18', 'matthew 1:20', 'matthew 1:25'], ROWS.original_words);
rememberWords(ROWS.words, ROWS.words);

const NEW = 'ENFORCER_LINE_STATEMENTS_ENABLED';
const BASE = { DECISION_STATEMENTS_ENABLED: 'true', FOUR_LAYERS_REQUIRED_ENABLED: 'true', ENFORCER_LINKS_EVERYWHERE_ENABLED: 'true', CLOSE_ENFORCER_LINKS_ENABLED: 'true' };
async function on(fn: () => unknown, set: Record<string, string> = {}) {
  const all: Record<string, string> = { ...BASE, [NEW]: 'true', ...set };
  const prev = Object.fromEntries(Object.keys(all).map(k => [k, process.env[k]]));
  Object.assign(process.env, all);
  try { return await fn(); } finally { for (const [k, v] of Object.entries(prev)) v === undefined ? delete process.env[k] : (process.env[k] = v); }
}
const OFF = { [NEW]: 'false' };
const SAID = 'The verse, its word and the second row name one descent, and the later round rests on what the earlier gave up.';
const EMPTY = [null, '', ' ', 'null', 'none', 'n/a', 'N/A.', '-', '--', '---', '...'];
const place = (s: string | null) => (s === null ? '' : ` | [STATEMENT] ${s}`);

test('P239-1: the statement is read with marks, before or after [L4], and the empty forms are none', () =>
  on(() => {
    for (const e of EMPTY) assert.equal(statementLacking(`[L4] The claim falls.${place(e)}`), 'the statement is absent', String(e));
    for (const l of [`[L4] The claim falls. | [STATEMENT] ${SAID}`, `[L4] The claim falls. **[STATEMENT]**: ${SAID}`, `[STATEMENT] ${SAID} | [L4] The claim falls.`]) {
      assert.equal(statementLacking(l), '');
      assert.ok(!withoutStatement(l).includes(SAID) && withoutStatement(l).includes('[L4] The claim falls.'), l);
    }
  }));

test('P239-2: off, or without the statements of the judges, nothing is asked and nothing is read', async () => {
  for (const set of [OFF, { DECISION_STATEMENTS_ENABLED: 'false' }])
    await on(() => {
      assert.equal(statementLacking('[L4] x'), '');
      assert.equal(withoutStatement(`[L4] x | [STATEMENT] ${SAID}`), `[L4] x | [STATEMENT] ${SAID}`);
      assert.ok(!getCloseEnforcerFourLayerAppendix().includes('STATEMENT]'));
    }, set);
  await on(() => assert.match(getCloseEnforcerFourLayerAppendix(), /\| \[L4\] <inference> \| \[STATEMENT\] <[^>]+>/));
});

const M = 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."';
const VERSES = [
  { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
  { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
  { book: 'Acts', chapter: 2, verse: 30, text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;' },
];
const R = 'Romans 1:3 "which was made of the seed of David according to the flesh;"';
const seat = (s: string, fam: string, api_model: string) => ({ seat: s, fam, provider: fam, api_model, max_tokens: 16000 });

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const P = side === 'DEFENDER' ? 'CR' : 'DR';
  const line = (s: string | null, l1 = R) =>
    `[L1] ${l1} | [L2] sperma (G4690), seed | [L3] ${M} | [LINKS] L1: The verse is the one the side withdrew. L2: The word is the one the side took from it. L3: The second row is the one the side still holds. | [L4] ${P}2 rests its claim on Romans 1:3, which the same side withdrew in ${P}1.${place(s)}`;

  const forfeit = async (first: string, second: string | Error) => {
    const asked: any[] = [];
    const cp = {
      run_token: 't',
      seats: { judges: [], enforcer: seat('sol62', 'openai', 'gpt-6.2-sol'), enforcer2: seat('ergo', 'bedrock', 'amazon.ergo-1.0') },
      enforcer_posture_exchanges: {},
      verse_sheets: { r1: VERSES },
      rounds: { CR1: `D1 rests on ${M}`, DR1: 'C1.', CR2: 'D.', DR2: 'C.', [`${P}1`]: `${M} The word is sperma (G4690), seed. I withdraw ${R} as a witness for the begetting.`, [`${P}2`]: 'Romans 1:3 proves the begetting directly and establishes the link on Romans 1:3.' },
      mid_debate_grants: { after_r2: { seat: 'ergo', skipped: false, error: null, raw_text: '', entries: [{ side, round: `${P}1`, kind: 'WITHDRAWAL', quote: 'I withdraw Romans 1:3 as a witness for the begetting.' }] } },
    } as any;
    const t = {
      llm: { call: async (r: any) => {
        asked.push(r);
        if (/OVERSIGHT/.test(r.stage)) return { text: `OVERSIGHT: O1.1 -- APPROVE -- ${line(null)}` };
        const x = /SENDBACK/.test(r.stage) ? second : first;
        if (x instanceof Error) throw x;
        return { text: x };
      } },
      db: { readVersesByRefs: async () => VERSES },
    } as any;
    const res = await runMidDebateConcededGroundForfeitCheck(cp, 'R2', t);
    return { res, asked, stages: asked.map(a => a.stage), page: (i: number) => String(asked[i].messages.at(-1).content) };
  };
  const F = (v: string, s: string | null, l1?: string) => `FORFEIT: F1 -- ${v} -- ${line(s, l1)}`;

  test(`P239-3 (${side}): the forfeit line with its statement stands; without it, in each empty form, it goes back once and then stands`, () =>
    on(async () => {
      const whole = await forfeit(F('CONFIRMED', SAID), new Error('must not be called'));
      assert.deepEqual(whole.res.forfeit?.offending_sides, [side]);
      assert.deepEqual(whole.stages, ['FORFEIT_CHECK_R2', 'FORFEIT_CHECK_R2_OVERSIGHT']);
      assert.match(whole.page(0), /\[L4\] <inference; L4 field length MAX is 130 char\.> \| \[STATEMENT\] </);
      for (const e of EMPTY) {
        const r = await forfeit(F('CONFIRMED', e), F('CONFIRMED', SAID));
        assert.deepEqual(r.stages, ['FORFEIT_CHECK_R2', 'FORFEIT_CHECK_R2_SENDBACK', 'FORFEIT_CHECK_R2_OVERSIGHT'], String(e));
        assert.ok(r.page(1).includes('the statement is absent') && r.page(1).includes(' | [STATEMENT] '), String(e));
        assert.deepEqual(r.res.forfeit?.offending_sides, [side], String(e));
      }
    }));

  test(`P239-4 (${side}): still without it, a dead line or another ruling in the return: no forfeit is entered and the reason is named`, () =>
    on(async () => {
      for (const second of [F('CONFIRMED', null), F('CONFIRMED', '--'), '', new Error('down'), F('NOT CONFIRMED', SAID)]) {
        const r = await forfeit(F('CONFIRMED', null), second);
        assert.equal(r.res.forfeit, null);
        assert.equal(r.asked.length, 2);
        assert.match(r.res.logs[0].cure_reason!, /the statement is absent/);
      }
      // A layer and the statement both left out: both are named in the one return.
      const both = await forfeit(F('CONFIRMED', null, 'NOT LAID'), F('CONFIRMED', SAID));
      assert.match(both.page(1), /\[L1\][^\n]*the statement is absent/);
      assert.deepEqual(both.res.forfeit?.offending_sides, [side]);
      // NOT CONFIRMED is a decision too, and its return never makes a forfeit of it.
      for (const second of [F('NOT CONFIRMED', SAID), F('CONFIRMED', SAID)]) {
        const no = await forfeit(F('NOT CONFIRMED', null), second);
        assert.equal(no.asked.length, 2);
        assert.equal(no.res.forfeit, null);
      }
    }));

  test(`P239-5 (${side}): off, the page and the outcome of the forfeit check are as before`, () =>
    on(async () => {
      const r = await forfeit(F('CONFIRMED', null), new Error('must not be called'));
      assert.deepEqual(r.res.forfeit?.offending_sides, [side]);
      assert.ok(!r.page(0).includes('STATEMENT'));
    }, OFF));

  const A = 'Joseph begat the child during the espousal before the taking.';
  const B = 'Joseph did not beget the child at all, neither before the taking nor after it.';
  const close = async (v: string, first: string | null, second: string | null | Error) => {
    const cp: any = createInitialCheckpoint({ run_token: 'p239', topic: 'Test topic', defender_profile: 'plain', challenger_profile: 'plain' } as any);
    cp.flags.regrade = true;
    const rows = '[L1] Romans 1:3 "made of the seed of David according to the flesh"\n[L2] sperma (G4690): "seed, offspring"\n[L3] Acts 2:30 "of the fruit of his loins, according to the flesh"';
    cp.rounds = { CR1: `LINK 4: a\n${rows}`, CR2: 'b', CR3: 'LINK 4: c', CR4: 'LINK 4: d', DR1: `e\n${rows}`, DR2: 'f', DR3: 'LINK 4: g', DR4: 'LINK 4: h', [`${P}4`]: `LINK 4: ${A} It stands on the rows. ${B}` };
    cp.verse_sheets = { D1: VERSES };
    cp.seats = { defender: seat('minimax4', 'minimax', 'MiniMax-M4'), challenger: seat('spark', 'meta', 'meta/spark'), enforcer: seat('sol62', 'openai', 'gpt-6.2-sol'), enforcer2: seat('grok', 'grok', 'grok-4.7'), panel: [], alternates: [] };
    const say = (s: string | null) =>
      `CLOSE-CONTRADICTION: NEW -- ${side} -- LINK 4 -- ${v} -- EARLIER [${P}4] "${A}" -- CLOSING [${P}4] "${B}" -- [L1] Romans 1:3 "made of the seed of David according to the flesh" | [L2] sperma (G4690): "seed, offspring" | [L3] Acts 2:30 "of the fruit of his loins, according to the flesh" | [LINKS] L1: Romans 1:3 "made of the seed of David" was laid for the begetting. L2: sperma "offspring" was laid for the same. L3: Acts 2:30 "fruit of his loins" was laid for the body. | [L4] The close rested "seed of David" on Joseph, and then took it back.${place(s)}`;
    const mine: any[] = [];
    const t: any = { llm: { call: async (r: any) => {
      mine.push(r);
      const x = /RETRY/.test(r.stage) ? second : first;
      if (x instanceof Error) throw x;
      return { text: say(x as string | null), prompt_tokens: 1, completion_tokens: 1 };
    } } };
    const end: any = await stagePrePanelCloseChal(await stagePrePanelCloseDef(cp, t), t, { grokSettleDelayMs: 0, sleepFn: async () => {} });
    return { confirmed: (end.close_enforcer?.confirmed || []).length, returns: mine.filter(m => /RETRY/.test(m.stage)).length, stages: mine.map(m => m.stage), pages: mine.map(m => m.messages.map((y: any) => y.content).join('\n')).sort((a, b) => a.length - b.length), rows: end.enforcer_log.filter((e: any) => e.rule === 'E-CLOSECON' && e.item?.includes(side)), log: JSON.stringify(end.enforcer_log.filter((e: any) => e.rule === 'E-CLOSECON')) };
  };

  test(`P239-6 (${side}): the closing enforcer: with its statement the contradiction is entered; without it, in each empty form, one return, and then it is entered`, () =>
    on(async () => {
      const whole = await close('CONFIRMED', SAID, new Error('must not be called'));
      assert.equal(whole.confirmed, 1, whole.log);
      assert.equal(whole.returns, 0, whole.stages.join());
      assert.ok(whole.log.includes(SAID));
      for (const e of EMPTY) {
        const r = await close('CONFIRMED', e, SAID);
        assert.equal(r.returns, 2, `${e}: one for each of the two readers: ${r.stages.join()}`);
        assert.ok(r.pages.some((p: string) => p.includes('the statement is absent')), String(e));
        assert.equal(r.confirmed, 1, `${e}: ${r.log}`);
      }
    }));

  test(`P239-7 (${side}): still without it, or a dead return: the contradiction is not entered; the other two rulings are asked for theirs alike`, () =>
    on(async () => {
      for (const second of [null, '--', new Error('down')]) {
        const r = await close('CONFIRMED', null, second);
        assert.equal(r.confirmed, 0, r.log);
        assert.match(r.log, /the statement is absent/);
      }
      for (const v of ['NOT A CONTRADICTION', 'REVERSED READING']) {
        assert.equal((await close(v, SAID, new Error('must not be called'))).returns, 0, v);
        assert.ok((await close(v, null, SAID)).returns >= 1, v);
      }
    }));

  test(`P239-8 (${side}): off, the closing enforcer is asked and entered as before`, () =>
    on(async () => {
      const r = await close('CONFIRMED', null, new Error('must not be called'));
      assert.equal(r.confirmed, 1, r.log);
      assert.equal(r.returns, 0);
      assert.ok(!r.pages.some((p: string) => p.includes('[STATEMENT]')));
    }, OFF));
}
