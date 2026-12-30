/**
 * The link from each lower layer to the inference, in the lines of every enforcer (words: git 3ffe3ce80; Wall 18462).
 * The seven wrong answers of section 5, each on a line about the Defender and on one about the Challenger. No model is called.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { rememberVerseWords, rememberWords } from '../core/original_words.ts';
import { CLOSE_ENFORCER_LINKS_APPENDIX_ADD, CLOSE_ENFORCER_LINKS_RETRY_CLAUSE } from '../core/readers_layers_rule.ts';
import { checkEnforcerFourLayerSubstance, checkEnforcerLine } from '../core/panel_pipeline.ts';
import { runMidDebateConcededGroundForfeitCheck, stagePrePanelAssumeAndSyn } from '../orchestrator/stages_rounds.ts';
import { stageJudgeContradiction } from '../orchestrator/stages_panel.ts';

// This file holds the forfeit check of the three gates; the check on a step taken back has phase341.
for (const k of ['STEP_AGAIN_DEFENDER_ENABLED', 'STEP_AGAIN_CHALLENGER_ENABLED']) process.env[k] = 'false';

const ROWS = JSON.parse(fs.readFileSync(new URL('./fixtures/served_words.json', import.meta.url), 'utf8'));
rememberVerseWords(['matthew 1:18', 'matthew 1:20', 'matthew 1:25'], ROWS.original_words);
rememberWords(ROWS.words, ROWS.words);

const LINKS = 'ENFORCER_LINKS_EVERYWHERE_ENABLED';
const LAYERS = 'FOUR_LAYERS_REQUIRED_ENABLED';
async function on(fn: () => unknown, set: Record<string, string> = { [LINKS]: 'true', [LAYERS]: 'true' }) {
  const all = { [LINKS]: 'false', [LAYERS]: 'false', ...set };
  const prev = Object.fromEntries(Object.keys(all).map(k => [k, process.env[k]]));
  Object.assign(process.env, all);
  try {
    await fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}

const M = 'Matthew 1:18 "before they came together, she was found with child of the Holy Ghost."';
const VERSES = [
  { book: 'Matthew', chapter: 1, verse: 18, text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.' },
  { book: 'John', chapter: 1, verse: 13, text: 'Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God.' },
  { book: 'Romans', chapter: 1, verse: 3, text: 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;' },
];
const MAP = new Map(VERSES.map(r => [`${r.book} ${r.chapter}:${r.verse}`.toLowerCase(), r.text]));
const L1 = 'L1: The row itself denies what the claim takes from it.';
const L2 = 'L2: The word names the matter that the claim rests on.';
const L3 = 'L3: The second row sets the finding before the coming together.';
const GOOD = `${L1} ${L2} ${L3}`;
const SIDES = {
  DEFENDER: { own: ['CR1', 'CR2', 'CR4'], other: 'DR2', verse: 'John 1:13 "Which were born, not of blood, nor of the will of the flesh, nor of the will of man, but of God."', ref: 'John 1:13', word: 'haima (G129), blood' },
  CHALLENGER: { own: ['DR1', 'DR2', 'DR4'], other: 'CR2', verse: 'Romans 1:3 "which was made of the seed of David according to the flesh;"', ref: 'Romans 1:3', word: 'sperma (G4690), seed' },
} as const;
const seat = (s: string, fam: string, api_model: string) => ({ seat: s, fam, api_model, max_tokens: 16000 });

for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
  const x = SIDES[side];
  const line = (links: string, o: { l1?: string; l2?: string } = {}) =>
    `[L1] ${o.l1 ?? x.verse} | [L2] ${o.l2 ?? x.word} | [L3] ${M} | ${links ? `[LINKS] ${links} | ` : ''}[L4] The claim rests on ${x.ref}, and the row denies what the claim takes from it.`;
  const rounds: Record<string, string> = {
    CR1: `D1 rests on ${M}`,
    DR1: `C1 rests on ${M}`,
    CR2: 'D.',
    DR2: 'C.',
    CR3: '',
    DR3: '',
    CR4: '',
    DR4: '',
  };
  const EARLIER = 'The account comes first in plain order so no reader brings another reading to it.';
  const CLOSING = 'The other side failed to answer the Davidic seed chain in closing.';
  rounds[x.own[0]] = `${M} The word is ${x.word}. I withdraw ${x.verse} as a witness for the begetting.\n${EARLIER}`;
  rounds.CR1 += `\n\nDECLARED CHAIN\n1. The seed chain stands on ${x.ref}.\n2. The finding stands on Matthew 1:18.`;
  rounds.DR3 = `LINK 1: the seed chain stands on ${x.ref}.\nLINK 2: the finding stands on Matthew 1:18.`;
  rounds[x.own[1]] = `${x.ref} proves the begetting directly and establishes the link on ${x.ref}.`;
  rounds[x.own[2]] = CLOSING;
  const record = Object.values(rounds).join('\n\n');
  const check = (why: string, rule: string, verdict: string) => checkEnforcerLine(why, rule, record, MAP, { verdict, flaggedLine: `a line of the ${side}`, allowNoVerse: rule === 'E-SYN' });
  const PLACES = [
    ['E-ASSUME', 'NOT STATED'],
    ['E-PRESS', 'NOT FOOTED'],
    ['E-SYN', 'DISAGREE'],
    ['E-FORFEIT', 'DISAGREE'],
    ['E-ERGO-OVERSIGHT', 'AGREE'],
    ['E-CLOSECON', 'CONFIRMED'],
  ] as const;

  test(`LE-1 (${side}): the wrong answers go back at every place, and a line with its links passes`, () =>
    on(() => {
      for (const [rule, v] of PLACES) {
        assert.equal(check(line(GOOD), rule, v).ok, true, `${rule}: ${check(line(GOOD), rule, v).reason}`);
        const none = check(line(''), rule, v);
        assert.equal(none.ok, false, rule);
        assert.equal(none.linksOnly, true, rule);
        assert.equal(none.reason, ['L1', 'L2', 'L3'].map(k => `[LINKS] does not hold the link from [${k}] to the inference`).join('; '));
        const one = check(line(L1), rule, v);
        assert.equal(one.ok, false);
        assert.deepEqual(one.missing, ['L2', 'L3'].map(k => `[LINKS] does not hold the link from [${k}] to the inference`));
        const quoted = check(line(`${L1} ${L2} L3: The row says "words that stand in no verse at all".`), rule, v);
        assert.deepEqual(quoted.missing, ['[LINKS] quoted words do not stand in any cited verse or in the rounds']);
        // A layer and a link both missing: the send-back is not for the links alone.
        assert.notEqual(check(line('', { l2: 'NOT LAID' }), rule, v).linksOnly, true);
      }
    }));

  test(`LE-2 (${side}): a link for an [L2] that is NOT LAID: the line goes back for its layer; before the four layers were required it passed on L1 and L3`, async () => {
    await on(() => assert.match(check(line(GOOD, { l2: 'NOT LAID' }), 'E-SYN', 'AGREE').reason, /\[L2\]/));
    await on(() => assert.equal(check(line(GOOD, { l2: 'NOT LAID' }), 'E-SYN', 'AGREE').ok, true), { [LINKS]: 'true' });
  });

  test(`LE-3 (${side}): LIMIT: a link that only repeats the verdict is not caught by code`, () =>
    on(() => assert.equal(check(line('L1: This shows it is NOT STATED. L2: This shows it is NOT STATED. L3: This shows it is NOT STATED.'), 'E-ASSUME', 'NOT STATED').ok, true)));

  test(`LE-4 (${side}): [L1] NO VERSE in the synthesis check: goes back while four layers are required, passes with its links where they are not`, async () => {
    const why = line(GOOD, { l1: `NO VERSE [${x.own[0]}] "The account comes first in plain order"`, l2: 'NOT LAID' });
    await on(() => assert.equal(check(why, 'E-SYN', 'AGREE').ok, false));
    await on(() => assert.equal(check(why, 'E-SYN', 'AGREE').ok, true, check(why, 'E-SYN', 'AGREE').reason), { [LINKS]: 'true' });
  });

  test(`LE-5 (${side}): stopped, the check is the four-layer check alone`, () =>
    on(() => {
      for (const why of [line(''), line(GOOD), '', 'a bare word'])
        assert.deepEqual(check(why, 'E-SYN', 'AGREE'), checkEnforcerFourLayerSubstance(why, 'E-SYN', record, MAP, { verdict: 'AGREE', flaggedLine: `a line of the ${side}`, allowNoVerse: true }));
    }, { [LAYERS]: 'true' }));

  const cpOf = () =>
    ({
      run_token: 't',
      request: { topic: 't' },
      flags: { assume_enforce: true, close_enforcer_llm: true, regrade: true },
      seats: { judges: [], enforcer: seat('sol62', 'openai', 'gpt-6.2-sol'), enforcer2: seat('ergo', 'bedrock', 'amazon.ergo-1.0'), synthesis: seat('syn', 'openai', 'gpt-6.1-terra') },
      enforcer_posture_exchanges: {},
      enforcer_log: [],
      call_costs: [],
      panel_judgments: [],
      alt1_judgments: [],
      alt2_judgments: [],
      verse_sheets: { r1: VERSES },
      rounds: { ...rounds },
    }) as any;
  const walk = (reply: (stage: string, req: any) => string) => {
    const asked: any[] = [];
    const t = {
      llm: { call: async (r: any) => (asked.push(r), { text: reply(r.stage, r), finish_reason: 'stop' }) },
      db: { readVersesByRefs: async () => VERSES, readKjvVerses: async () => VERSES },
    } as any;
    return { t, asked };
  };
  const lastOf = (r: any) => String(r.messages.at(-1).content);

  const assumeCp = () => {
    const cp = cpOf();
    cp.rounds[x.other] =
      'UNSUPPORTED-L4 PREMISES\n' +
      `1. LINK 1: Quote [${x.own[0]}]: "${EARLIER}" ASSUMES: Mary was of the house of David\n` +
      `ROWS GIVE: ${x.ref}\n` +
      `PRESSED WITH: ${x.verse} -- MEANS: the row denies the claim`;
    cp.synthesis = `The ${side.toLowerCase()} withdrew ${x.ref} as a witness for the begetting.`;
    return cp;
  };
  const acxLines = (links: string, v = 'NOT STATED', p = 'NOT FOOTED') =>
    `ASSUME-CHECK: ${side} PREMISE 1 -- FACT 1 "Mary was of the house of David" -- ${v} -- ${line(links)}\n` +
    `PRESS-CHECK: ${side} PREMISE 1 -- ${x.ref} -- ${p} -- ${line(links)}`;
  const syn = (links: string, v = 'AGREE') => `ENFORCER: Y1.1 -- ${v} -- RIGHT: TRUE -- ${line(links)}`;

  test(`LE-6 (${side}): assumption, press and synthesis checks ask for the links; one send-back; the line then stands`, () =>
    on(async () => {
      const { t, asked } = walk(s => (/SYNTHESIS/.test(s) ? syn(/RETRY/.test(s) ? GOOD : '') : acxLines(/RETRY/.test(s) ? GOOD : '')));
      const out = await stagePrePanelAssumeAndSyn(assumeCp(), t);
      assert.deepEqual(asked.map(a => a.stage).sort(), ['ASSUME_CHECK', 'ASSUME_CHECK', 'ASSUME_CHECK_COPY2_FORMAT_RETRY', 'ASSUME_CHECK_FORMAT_RETRY', 'SYNTHESIS_ENFORCER', 'SYNTHESIS_ENFORCER_RETRY']);
      for (const a of asked) {
        const c = lastOf(a);
        if (/RETRY/.test(a.stage)) assert.ok(c.includes(CLOSE_ENFORCER_LINKS_RETRY_CLAUSE) && c.includes('[LINKS] does not hold the link from [L1] to the inference'), a.stage);
        else assert.ok(c.includes(CLOSE_ENFORCER_LINKS_APPENDIX_ADD), a.stage);
      }
      assert.equal(out.assume_check!.both_not_stated!.length, 1);
      assert.equal(out.assume_check!.press_checks![0].status, 'NOT FOOTED');
      assert.equal(out.enforcer_log.find(l => l.rule === 'E-SYN')!.cure_status, 'CURED');
    }));

  test(`LE-7 (${side}): still without links, or the verdict changed in the send-back: HELD, and the verdict is not changed`, () =>
    on(async () => {
      for (const [again, v, p, y] of [['', 'NOT STATED', 'NOT FOOTED', 'AGREE'], [GOOD, 'STATED', 'FOOTED', 'DISAGREE']] as const) {
        const { t, asked } = walk(s => (/SYNTHESIS/.test(s) ? (/RETRY/.test(s) ? syn(again, y) : syn('')) : /RETRY/.test(s) ? acxLines(again, v, p) : acxLines('')));
        const out = await stagePrePanelAssumeAndSyn(assumeCp(), t);
        assert.equal(asked.length, 6);
        assert.equal(out.assume_check!.both_not_stated!.length, 0);
        for (const rule of ['E-ASSUME', 'E-PRESS', 'E-SYN']) {
          const row = out.enforcer_log.find(l => l.rule === rule)!;
          assert.equal(row.cure_status, 'HELD', rule);
          assert.match(row.cure_reason!, /\[LINKS\] does not hold the link from \[L1\]/, rule);
        }
        assert.match(out.enforcer_log.find(l => l.rule === 'E-ASSUME')!.cure_reason!, /-- NOT STATED --/);
      }
    }));

  const forfeitCp = () => ({
    ...cpOf(),
    mid_debate_grants: { after_r2: { seat: 'ergo', skipped: false, error: null, raw_text: '', entries: [{ side, round: x.own[0], kind: 'WITHDRAWAL', quote: `I withdraw ${x.ref} as a witness for the begetting.` }] } },
  });
  test(`LE-8 (${side}): the conceded ground check: both enforcers are asked for the links; one send-back each; without them no forfeit`, () =>
    on(async () => {
      const run = async (a: string, b: string, c: string, d: string, bVerdict = 'CONFIRMED', dVerdict = 'APPROVE') => {
        const { t, asked } = walk(s =>
          s === 'FORFEIT_CHECK_R2' ? `FORFEIT: F1 -- CONFIRMED -- ${line(a)}`
          : s === 'FORFEIT_CHECK_R2_SENDBACK' ? `FORFEIT: F1 -- ${bVerdict} -- ${line(b)}`
          : s === 'FORFEIT_CHECK_R2_OVERSIGHT' ? `OVERSIGHT: O1.1 -- APPROVE -- ${line(c)}`
          : `OVERSIGHT: O1.1 -- ${dVerdict} -- ${line(d)}`);
        return { res: await runMidDebateConcededGroundForfeitCheck(forfeitCp(), 'R2', t), asked };
      };
      const ok = await run('', GOOD, '', GOOD);
      assert.deepEqual(ok.asked.map(a => a.stage), ['FORFEIT_CHECK_R2', 'FORFEIT_CHECK_R2_SENDBACK', 'FORFEIT_CHECK_R2_OVERSIGHT', 'FORFEIT_CHECK_R2_OVERSIGHT_RETRY']);
      assert.deepEqual(ok.res.forfeit?.offending_sides, [side]);
      for (const a of ok.asked) assert.ok(lastOf(a).includes(/SENDBACK|RETRY/.test(a.stage) ? CLOSE_ENFORCER_LINKS_RETRY_CLAUSE : a.stage === 'FORFEIT_CHECK_R2' ? CLOSE_ENFORCER_LINKS_APPENDIX_ADD.slice(CLOSE_ENFORCER_LINKS_APPENDIX_ADD.lastIndexOf('\n')) : CLOSE_ENFORCER_LINKS_APPENDIX_ADD), a.stage);
      // One form, with the links in their place (L8-4 a, Wall 19767 C).
      const first = lastOf(ok.asked[0]);
      assert.equal(first.split('FORFEIT: <id> -- CONFIRMED | NOT CONFIRMED -- [L1]').length, 2);
      assert.match(first, /\| \[L2\] <the Hebrew or Greek of that verse as laid in the record or on the served sheet, or NOT LAID> \| \[L3\] [^\n]*\| \[LINKS\] L1: [^\n]*\| \[L4\] <inference; L4 field length MAX is 130 char\.>\n/);
      assert.doesNotMatch(first, /FORM OF THE LINE/);
      for (const bad of [await run('', '', GOOD, GOOD), await run('', GOOD, '', ''), await run('', GOOD, '', GOOD, 'NOT CONFIRMED'), await run('', GOOD, '', GOOD, 'CONFIRMED', 'VETO')]) {
        assert.equal(bad.res.forfeit, null);
        assert.ok(bad.res.logs.some(l => l.cure_status === 'HELD' && /\[LINKS\]/.test(l.cure_reason!)));
      }
    }));

  const jccCp = () => ({
    ...cpOf(),
    panel_judgments: [{ seat: 'sol', raw_text: `CONTRADICTION -- ${side} -- EARLIER ([${x.own[0]}], "${EARLIER}") -- LATER ([${x.own[2]}], "${CLOSING}")`, drv_items: [], removed: false }],
  });
  const jcc = (links: string, v = 'CONFIRMED') => `CLOSE-CONTRADICTION: J1 -- ${side} -- LINK 1 -- ${v} -- EARLIER [${x.own[0]}] "${EARLIER}" -- CLOSING [${x.own[2]}] "${CLOSING}" -- ${line(links)}`;
  test(`LE-9 (${side}): the check of a contradiction that a judge reports: links asked, one send-back, else HELD with its verdict`, () =>
    on(async () => {
      const run = async (again: string, v = 'CONFIRMED') => {
        const { t, asked } = walk(s => (/RETRY/.test(s) ? jcc(again, v) : jcc('')));
        return { out: await stageJudgeContradiction(jccCp(), t), asked };
      };
      const ok = await run(GOOD);
      assert.equal(ok.asked.length, 4);
      for (const a of ok.asked) assert.ok(lastOf(a).includes(/RETRY/.test(a.stage) ? CLOSE_ENFORCER_LINKS_RETRY_CLAUSE : CLOSE_ENFORCER_LINKS_APPENDIX_ADD), a.stage);
      assert.equal(ok.out.judge_contradiction_confirmed!.length, 1);
      for (const bad of [await run(''), await run(GOOD, 'NOT A CONTRADICTION')]) {
        assert.equal(bad.out.judge_contradiction_confirmed!.length, 0);
        assert.ok(bad.out.enforcer_log.some(l => l.cure_status === 'HELD' && /\[LINKS\]/.test(l.cure_reason!)));
      }
    }));

  test(`LE-10 (${side}): stopped, no request names [LINKS] and no line is asked again; a blank reply is as before`, () =>
    on(async () => {
      for (const blank of [false, true]) {
        const a = walk(s => (blank ? '' : /SYNTHESIS/.test(s) ? syn('') : acxLines('')));
        await stagePrePanelAssumeAndSyn(assumeCp(), a.t);
        const f = walk(s => (blank ? '' : /OVERSIGHT/.test(s) ? `OVERSIGHT: O1.1 -- APPROVE -- ${line('')}` : `FORFEIT: F1 -- CONFIRMED -- ${line('')}`));
        const res = await runMidDebateConcededGroundForfeitCheck(forfeitCp(), 'R2', f.t);
        const j = walk(() => (blank ? '' : jcc('')));
        await stageJudgeContradiction(jccCp(), j.t);
        const asked = [...a.asked, ...f.asked, ...j.asked];
        assert.ok(asked.every(r => !r.messages.some((m: any) => /\[LINKS\]/.test(m.content))));
        if (!blank) {
          assert.ok(!asked.some(r => /RETRY|SENDBACK/.test(r.stage)));
          assert.deepEqual(res.forfeit?.offending_sides, [side]);
        } else assert.equal(res.forfeit, null);
      }
    }, { [LAYERS]: 'true' }));
}
