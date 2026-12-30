/** A step taken back and rested on again: the forfeit check (entries 23 and 33; rule: Walls 20291 C, 20292, 20295 F, 20318 F; order: Walls 21417, 21486, 21492: a concession stays under the three gates of the live check). */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { getEffectivePhase2BadTestimonyRule } from '../core/bad_testimony_dashboard.ts';
import { formatStepAgainItem, parseStepAgainReply, stepAgainWords } from '../core/step_again.ts';
import { stepReportLines } from '../core/withdrawn_step_entry.ts';
import { forfeitAfterReaders, runStepAgainCheck, stepAgainPage, takenBackSoFar } from '../orchestrator/step_again.ts';
import { runMidDebateConcededGroundForfeitCheck } from '../orchestrator/stages_rounds.ts';
import type { DebateCheckpoint, LlmCallRequest, OrchestratorTransports, VerseRow } from '../orchestrator/types.ts';

const ON = {
  BAD_TESTIMONY_DASHBOARD_ENABLED: 'true',
  BAD_TESTIMONY_READINGS_ENABLED: 'true',
  BAD_TESTIMONY_CONCEDE_BY_COUNT_ENABLED: 'true',
  BAD_TESTIMONY_DEBATERS_ENTRIES_ENABLED: 'true',
  WITHDRAWN_STEP_DEFENDER_ENABLED: 'true',
  WITHDRAWN_STEP_CHALLENGER_ENABLED: 'true',
  STEP_AGAIN_DEFENDER_ENABLED: 'true',
  STEP_AGAIN_CHALLENGER_ENABLED: 'true',
};
async function withEnv<T>(env: Record<string, string | undefined>, f: () => Promise<T>): Promise<T> {
  const was = Object.fromEntries(Object.keys(env).map(k => [k, process.env[k]]));
  const set = (o: Record<string, string | undefined>) => {
    for (const [k, v] of Object.entries(o)) if (v === undefined) delete process.env[k]; else process.env[k] = v;
  };
  set(env);
  try { return await f(); } finally { set(was); }
}

const V = (book: string, chapter: number, verse: number, text: string): VerseRow => ({ book, chapter, verse, text }) as VerseRow;
const ROWS = [
  V('Matthew', 1, 18, 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.'),
  V('Matthew', 1, 19, 'Then Joseph her husband, being a just man, and not willing to make her a publick example, was minded to put her away privily.'),
  V('Matthew', 1, 25, 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.'),
  V('Genesis', 4, 1, 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD.'),
];
const LAYERS =
  '[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son" | [L2] ginosko (G1097), to know | [L3] Genesis 4:1 "And Adam knew Eve his wife; and she conceived" | ' +
  '[LINKS] L1: the later line rests on this verse L2: The word names the knowing that the verse bounds. L3: the knowing it bounds is told here | [L4] The link leans again on the bound that Matthew 1:25 sets.';
const yes = (round: string, line: string, id = 'F1'): string => `FORFEIT: ${id} -- CONFIRMED -- LINE [${round}] "${line}" -- ${LAYERS}`;
const no = (id = 'F1'): string => `FORFEIT: ${id} -- NOT CONFIRMED -- ${LAYERS}`;

type Side = 'DEFENDER' | 'CHALLENGER';
const SIDES: Side[] = ['DEFENDER', 'CHALLENGER'];
const own = (s: Side) => (s === 'DEFENDER' ? 'CR' : 'DR');
const other = (s: Side) => (s === 'DEFENDER' ? 'DR' : 'CR');
type Entry = { round: number; kind: string; quote: string };

/** A debate in which one side says these rounds; the other says plain ones. */
function debate(side: Side, mine: string[], entries: Entry[], more: Partial<DebateCheckpoint> = {}): DebateCheckpoint {
  const rounds: Record<string, string> = {};
  for (let n = 1; n <= 4; n++) {
    rounds[`${own(side)}${n}`] = mine[n - 1] || '';
    rounds[`${other(side)}${n}`] = `The other side answers round ${n} from Genesis 4:1 "And Adam knew Eve his wife; and she conceived". It reads Matthew 1:25 "And knew her not till she had brought forth her firstborn son", ginosko (G1097), to know.`;
  }
  const list = (upTo: number) => ({
    seat: 'ergo', model: 'm', raw_text: '', skipped: false,
    entries: entries.filter(e => e.round <= upTo).map(e => ({ side, round: `${own(side)}${e.round}`, kind: e.kind, quote: e.quote })),
  });
  return {
    run_token: 'T', rounds, verse_sheets: { r1: ROWS }, request: { topic: 'T' }, call_costs: [], enforcer_log: [],
    seats: {
      judges: [{ seat: 'terra', fam: 'openai', api_model: 'j' }],
      enforcer: { seat: 'sol62', fam: 'openai', api_model: 'a' },
      enforcer2: { seat: 'ergo', fam: 'bedrock', api_model: 'b' },
    },
    mid_debate_grants: { after_r2: list(2), after_r3: list(3) },
    ...more,
  } as unknown as DebateCheckpoint;
}

type Reply = string | string[] | Error;
/** Plays the check with the setting on: what each enforcer answers, in order. */
async function play(cp: DebateCheckpoint, phase: 'R2' | 'R3' | 'R4', first: Reply, second: Reply, more: Record<string, string> = {}) {
  const asked: LlmCallRequest[] = [];
  const left = { first: Array.isArray(first) ? [...first] : [first], second: Array.isArray(second) ? [...second] : [second] };
  const transports = {
    llm: {
      call: async (req: LlmCallRequest) => {
        asked.push(req);
        const r = (req.seat === 'sol62' ? left.first : left.second).shift();
        if (r === undefined) throw new Error(`no reply left for ${req.stage}`);
        if (r instanceof Error) throw r;
        return { text: r, finish_reason: 'stop' };
      },
    },
    db: { readVersesByRefs: async () => ROWS },
  } as unknown as OrchestratorTransports;
  const res = await withEnv({ ...ON, ...more }, () => runMidDebateConcededGroundForfeitCheck(cp, phase, transports));
  const page = asked.length > 0 ? String(asked[0].messages![asked[0].messages!.length - 1].content) : '';
  return { ...res, asked, page };
}

const WITHDRAWN = 'I withdraw Matthew 1:25 as a ground for D4.';
const AGAIN = 'D4 stands: "knew her not till she had brought forth her firstborn son" (Matthew 1:25) bounds the not knowing, so the knowing stands before it.';
const LAID = 'D4 rests on Matthew 1:25, which bounds the not knowing of Joseph.';

const WORDS = fs.readFileSync(fileURLToPath(new URL('./fixtures/withdrawal_words_8d49f5fc.md', import.meta.url)), 'utf8');
/** An agreed text as it is said of one seat, with LATER as the pages of the debaters say it: "If in a later round ..." (Wall 21467 C). */
const said = (text: string, pairs: Array<[string, string]>): string => pairs.reduce((s, [a, b]) => {
  assert.ok(s.includes(a), a);
  return s.replaceAll(a, b);
}, text);
test('SA-1: the page holds the words of entry 33 for each seat that has an item, and none of the three gates', () => {
  const given = WORDS.slice(WORDS.indexOf('### 33. The forfeit check')).split('NEW:\n> ')[1].split('\n')[0];
  const texts = SIDES.map(s => said(given, [
    ['(both sides alike). Check each item against', `, ON A ${s} ITEM. Check each item of the ${s} against`],
    ['STEP TAKEN BACK ,', 'STEP TAKEN BACK,'],
    ['FOR A WITHDRAWAL: does that side, later, rest', `Does the ${s}, in a later round, rest`],
    [' FOR A CONCESSION: does that side, later, rest a link on the ground it gave up to the other side? The fact it granted stays open to both sides; what is barred is the ground it gave up by the grant.', ''],
    ['LATER means a later round, or a place below the withdrawal or concession in the same round; a line that stands above it does not count.', 'LATER means a later round: a line in the round of the withdrawal does not count.'],
    ['a recital of the withdrawal or concession', 'a recital of the withdrawal'],
  ]));
  assert.deepEqual(SIDES.map(s => stepAgainWords([s])), texts);
  assert.equal(stepAgainWords(['CHALLENGER', 'DEFENDER', 'DEFENDER']), texts.join('\n'));
  const item = (side: Side) => ({ id: 'F1', side, round: `${own(side)}2`, quote: 'q', laid: [], later: [] });
  SIDES.forEach((s, i) => {
    const page = stepAgainPage('FORFEIT_CHECK_R3', [item(s)]);
    assert.ok(page.includes(texts[i]) && !page.includes(texts[1 - i]));
    assert.doesNotMatch(page, /ALL THREE gates|If ANY gate fails/);
  });
});

test('SA-1b: entry 23 stands on the rule on bad testimony once for each seat whose setting is on, and nothing else of the rule moves', async () => {
  const live = 'So does a line withdrawn or narrowed and then laid again as it was.';
  const sentence = (s: Side) => ` Where the ${s} withdrew that line and lays it again in a later round, it is also a step taken back: the one more is counted, and where the forfeit check confirms it, the ${s} forfeits the debate. Where the ${s} narrowed it, the one more is all.`;
  const rule = (env: Record<string, string | undefined>) => withEnv({ ...ON, ...env }, async () => getEffectivePhase2BadTestimonyRule());
  const off = { STEP_AGAIN_DEFENDER_ENABLED: undefined, STEP_AGAIN_CHALLENGER_ENABLED: undefined };
  const plain = await rule(off);
  assert.equal(plain.split(live).length, 2);
  assert.doesNotMatch(plain, /forfeit check/);
  assert.equal(await rule({}), plain.replace(live, live + sentence('DEFENDER') + sentence('CHALLENGER')));
  for (const s of SIDES) {
    assert.equal(await rule({ ...off, [`STEP_AGAIN_${s}_ENABLED`]: 'true' }), plain.replace(live, live + sentence(s)));
    assert.equal(await rule({ [`WITHDRAWN_STEP_${s}_ENABLED`]: undefined, [`STEP_AGAIN_${s === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER'}_ENABLED`]: undefined }), await rule({ ...off, [`WITHDRAWN_STEP_${s}_ENABLED`]: undefined }), 'it stands on the rule on a withdrawn step of its own seat');
  }
});

for (const side of SIDES) {
  const me = own(side);
  const cp = () => debate(side, [LAID, WITHDRAWN, 'Round three speaks of other rows.', AGAIN], [{ round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);

  test(`SA-2 ${side}: case 3, the step used again in the close; both confirm it: that side forfeits`, async () => {
    const r = await play(cp(), 'R4', yes(`${me}4`, AGAIN), yes(`${me}4`, AGAIN));
    assert.deepEqual(r.forfeit?.offending_sides, [side]);
    assert.equal(r.forfeit?.outcome, side === 'DEFENDER' ? 'CHALLENGER PREVAILS' : 'DEFENDER PREVAILS');
    assert.equal(r.forfeit?.framework_verdict, side === 'DEFENDER' ? 'BROKEN' : 'HELD');
    assert.equal(r.forfeit?.findings[0].later_reliance_quote, AGAIN);
    assert.equal(r.disputed?.length, 0);
    // Each enforcer gets the same page, and neither sees the other's answer.
    assert.equal(r.asked.length, 2);
    assert.deepEqual(r.asked.map(a => a.stage).sort(), ['FORFEIT_CHECK_R4_STEP', 'FORFEIT_CHECK_R4_STEP_OVERSIGHT']);
    const pages = r.asked.map(a => String(a.messages![a.messages!.length - 1].content));
    assert.equal(pages[0], pages[1]);
    assert.doesNotMatch(pages[0], /PRIMARY ENFORCER/);
  });

  test(`SA-3 ${side}: case 4, the twin: the verse quoted in an answer that rests elsewhere; both say no`, async () => {
    const close = 'The press quotes Matthew 1:25 "And knew her not till she had brought forth her firstborn son". D4 rests on Matthew 1:19 and Genesis 4:1 alone.';
    const c = debate(side, [LAID, WITHDRAWN, '', close], [{ round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
    const r = await play(c, 'R4', no(), no());
    assert.equal(r.forfeit, null);
    assert.equal(r.disputed?.length, 0);
    assert.match(r.logs[0].cure_reason || '', /^NOT CONFIRMED/);
  });

  test(`SA-4 ${side}: case 6, the step laid above its own withdrawal in the same round does not count`, async () => {
    const third = `${LAID}\nOther words stand between.\n${WITHDRAWN}\nThe round ends on Genesis 4:1 and the seed.`;
    const c = debate(side, ['', '', third, 'The close rests on Genesis 4:1 alone.'], [{ round: 3, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
    const r = await play(c, 'R4', [yes(`${me}3`, LAID), yes(`${me}3`, LAID)], [yes(`${me}3`, LAID), yes(`${me}3`, LAID)]);
    assert.equal(r.forfeit, null, 'both name a line above the withdrawal: no forfeit');
    assert.equal(r.asked.length, 4, 'each is asked once more');
    const [above, below] = r.page.split('LATER LINES FOUND BY THE SEARCH:');
    assert.ok(above.includes(LAID));
    assert.ok(!below.includes(LAID));
  });

  test(`SA-5 ${side}: used again in the round of its own withdrawal, above or below it: no forfeit, for the page of that side says "in a later round"`, async () => {
    for (const [n, phase] of [[3, 'R3'], [4, 'R4']] as const) {
      const rounds = ['', '', '', ''];
      rounds[n - 1] = `${WITHDRAWN}\n${AGAIN}`;
      const c = debate(side, rounds, [{ round: n, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
      const y = yes(`${me}${n}`, AGAIN);
      const r = await play(c, phase, [y, y], [y, y]);
      assert.equal(r.forfeit, null);
      assert.equal(r.asked.length, 0, 'no later round, nothing to ask');
    }
    // With a later round to read, a line of the same round is still no later line.
    const c = debate(side, ['', '', `${WITHDRAWN}\n${AGAIN}`, 'The close rests on Genesis 4:1 alone.'], [{ round: 3, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
    const y = yes(`${me}3`, AGAIN);
    const r = await play(c, 'R4', [y, y], [y, y]);
    assert.equal(r.forfeit, null);
    assert.equal(r.disputed?.length, 0);
    assert.ok(!r.page.split('LATER LINES FOUND BY THE SEARCH:')[1].includes(AGAIN));
  });

  test(`SA-6 ${side}: a concession is no item here: it is asked under the three gates, on the page of the live check, letter for letter`, async () => {
    const conceded = 'I concede that "before they came together" (Matthew 1:18) does not date the begetting.';
    const used = 'The link stands: "before they came together" (Matthew 1:18) dates the begetting before any knowing.';
    const c = debate(side, [LAID, `${conceded}\n${WITHDRAWN}`, '', `${used}\n${AGAIN}`], [{ round: 2, kind: 'CONCESSION', quote: conceded }, { round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
    const alone = debate(side, [LAID, `${conceded}\n${WITHDRAWN}`, '', `${used}\n${AGAIN}`], [{ round: 2, kind: 'CONCESSION', quote: conceded }]);
    const pagesOf = async (cp: DebateCheckpoint, env: Record<string, string | undefined>) => {
      const pages: Record<string, string> = {};
      const t = { llm: { call: async (q: LlmCallRequest) => { pages[q.stage] ??= String(q.messages!.at(-1)!.content); return { text: no(), finish_reason: 'stop' }; } }, db: { readVersesByRefs: async () => ROWS } } as unknown as OrchestratorTransports;
      await withEnv({ ...ON, ...env }, () => runMidDebateConcededGroundForfeitCheck(cp, 'R4', t));
      return pages;
    };
    const off = { STEP_AGAIN_DEFENDER_ENABLED: undefined, STEP_AGAIN_CHALLENGER_ENABLED: undefined };
    const [on, live] = [await pagesOf(c, {}), await pagesOf(alone, off)];
    assert.ok(on.FORFEIT_CHECK_R4.includes(conceded) && !on.FORFEIT_CHECK_R4.includes(WITHDRAWN));
    assert.equal(on.FORFEIT_CHECK_R4, live.FORFEIT_CHECK_R4);
    assert.ok(on.FORFEIT_CHECK_R4_STEP.includes(WITHDRAWN) && !on.FORFEIT_CHECK_R4_STEP.includes(conceded));
    assert.equal(on.FORFEIT_CHECK_R4_STEP, on.FORFEIT_CHECK_R4_STEP_OVERSIGHT);
    // The closing enforcer names no kind: the words of its line decide, and each line is asked on one page alone.
    const close = debate(side, ['', '', `${conceded}\n${WITHDRAWN}`, `${used}\n${AGAIN}`], []);
    (close as unknown as Record<string, unknown>).close_enforcer = { skipped: false, confirmed: [conceded, WITHDRAWN].map(q => ({ side, earlier_round: `${me}3`, earlier_q: q })) };
    const both = await pagesOf(close, {});
    assert.ok(both.FORFEIT_CHECK_R4.includes(conceded) && !both.FORFEIT_CHECK_R4.includes(WITHDRAWN));
    assert.ok(both.FORFEIT_CHECK_R4_STEP.includes(WITHDRAWN) && !both.FORFEIT_CHECK_R4_STEP.includes(conceded));
    // One line under two names, in two lists or whole in one and in part in the other: one check reads it, the one on a step taken back.
    const mixed = 'I withdraw Matthew 1:25 as a ground for D4, and I concede that it does not date the begetting.';
    const twice = debate(side, [LAID, mixed, '', AGAIN], [{ round: 2, kind: 'CONCESSION', quote: mixed }, { round: 2, kind: 'WITHDRAWAL', quote: mixed.slice(0, 41) }]);
    (twice as unknown as Record<string, unknown>).close_enforcer = { skipped: false, confirmed: [{ side, earlier_round: `${me}2`, earlier_q: mixed }] };
    assert.deepEqual(Object.keys(await pagesOf(twice, {})).sort(), ['FORFEIT_CHECK_R4_STEP', 'FORFEIT_CHECK_R4_STEP_OVERSIGHT']);
  });

  test(`SA-7 ${side}: one enforcer alone: DISPUTED, whichever of the two it is; it concedes nothing`, async () => {
    for (const [a, b, by] of [[yes(`${me}4`, AGAIN), no(), 'sol62'], [no(), yes(`${me}4`, AGAIN), 'ergo']] as const) {
      const r = await play(cp(), 'R4', a, b);
      assert.equal(r.forfeit, null);
      assert.equal(r.disputed?.length, 1);
      assert.equal(r.disputed?.[0].confirmed_by, by);
      assert.equal(r.disputed?.[0].side, side);
      assert.equal(r.disputed?.[0].later_quote, AGAIN);
    }
  });

  test(`SA-8 ${side}: a missing seat, a failed call, an item left out: no forfeit, nothing disputed, and the record says so`, async () => {
    const y = yes(`${me}4`, AGAIN);
    const none = cp();
    (none.seats as unknown as Record<string, unknown>).enforcer2 = null;
    const judge = cp();
    (judge.seats as unknown as { judges: unknown[] }).judges = [{ seat: 'ergo' }];
    for (const c of [none, judge]) {
      const r = await play(c, 'R4', y, y);
      assert.equal(r.forfeit, null);
      assert.equal(r.asked.length, 0);
      assert.match(r.logs[0].cure_reason || '', /NO FORFEIT .* missing/);
    }
    for (const [a, b] of [[y, new Error('timed out')], [new Error('timed out'), y], [y, 'I have nothing to say.'], ['', y]] as const) {
      const r = await play(cp(), 'R4', a, b);
      assert.equal(r.forfeit, null);
      assert.equal(r.disputed?.length, 0);
      assert.match(r.logs[0].cure_reason || '', /NO FORFEIT .* not complete/);
      assert.equal(r.costs.length, 2, 'a failed call stands in the costs too');
    }
  });

  test(`SA-9 ${side}: a line of the other side, or one that no round holds, confirms nothing`, async () => {
    const theirs = 'The other side answers round 4 from Genesis 4:1 "And Adam knew Eve his wife; and she conceived".';
    for (const bad of [yes(`${other(side)}4`, theirs), yes(`${me}4`, 'D4 rests on words that stand in no round at all.'), yes(`${me}3`, AGAIN), `FORFEIT: F1 -- CONFIRMED -- ${LAYERS}`]) {
      const r = await play(cp(), 'R4', [bad, bad], yes(`${me}4`, AGAIN));
      assert.equal(r.forfeit, null, bad);
      assert.equal(r.disputed?.[0].confirmed_by, 'ergo');
    }
  });

  test(`SA-10 ${side}: a faulty line goes back once and may be mended; NOT CONFIRMED never becomes CONFIRMED by a return`, async () => {
    const y = yes(`${me}4`, AGAIN);
    const mended = await play(cp(), 'R4', [`FORFEIT: F1 -- CONFIRMED -- ${LAYERS}`, y], y);
    assert.deepEqual(mended.forfeit?.offending_sides, [side]);
    assert.equal(mended.asked.filter(a => a.stage === 'FORFEIT_CHECK_R4_STEP_SENDBACK').length, 1);
    const turned = await play(cp(), 'R4', ['FORFEIT: F1 -- NOT CONFIRMED -- no layers here', y], y);
    assert.equal(turned.forfeit, null);
    const lost = await play(cp(), 'R4', ['FORFEIT: F1 -- NOT CONFIRMED -- no layers here', new Error('gone')], y);
    assert.equal(lost.disputed?.length, 1, 'the first answer stands where its return is lost');
  });

  // What EL-7, EL-8 and LE-8 hold for the check of today, held here for the new one, at each of the two enforcers.
  test(`SA-18 ${side}: a layer or the links left out go back once, at either enforcer; mended it counts, still blank it confirms nothing`, async () => {
    const need = { FOUR_LAYERS_REQUIRED_ENABLED: 'true', ENFORCER_LINKS_EVERYWHERE_ENABLED: 'true' };
    const y = yes(`${me}4`, AGAIN);
    const holes: Array<[string, RegExp]> = [
      [y.replace('[L2] ginosko (G1097), to know', '[L2]'), /\[L2\]/],
      [y.replace(/ \| \[LINKS\][^|]*(?= \| \[L4\])/, ''), /\[LINKS\]/],
    ];
    for (const [hole, named] of holes) {
      assert.notEqual(hole, y);
      for (const at of [0, 1]) {
        const say = (again: Reply): [Reply, Reply] => (at === 0 ? [[hole, again] as string[], y] : [y, [hole, again] as string[]]);
        const back = `FORFEIT_CHECK_R4_STEP${at === 0 ? '' : '_OVERSIGHT'}_SENDBACK`;
        const mended = await play(cp(), 'R4', ...say(y), need);
        assert.deepEqual(mended.asked.map(a => a.stage).filter(x => /SENDBACK/.test(x)), [back]);
        const sent = mended.asked.find(a => a.stage === back)!;
        assert.match(String(sent.messages!.at(-1)!.content), named);
        assert.equal(sent.cache_key, mended.asked.find(a => a.stage === back.replace('_SENDBACK', ''))!.cache_key);
        assert.deepEqual(mended.forfeit?.offending_sides, [side]);
        for (const again of [hole, '', new Error('down')]) {
          const r = await play(cp(), 'R4', ...say(again as Reply), need);
          assert.equal(r.forfeit, null);
          assert.equal(r.asked.length, 3, 'it is asked once more, and no more');
          assert.equal(r.disputed?.length, 1);
        }
      }
    }
    const whole = await play(cp(), 'R4', y, y, need);
    assert.equal(whole.asked.length, 2, 'whole at the first answer: no second call');
  });

  test(`SA-11 ${side}: a narrowing is no item; words that nothing follows are not asked; an item with no found line is`, async () => {
    const narrow = await play(debate(side, ['', 'I narrow D4 to the words of Matthew 1:25 alone.', '', AGAIN], [{ round: 2, kind: 'NARROWING', quote: 'I narrow D4 to the words of Matthew 1:25 alone.' }]), 'R4', no(), no());
    assert.equal(narrow.asked.length, 0);
    const last = await play(debate(side, ['', '', '', `Some words first.\n${WITHDRAWN}`], []), 'R4', no(), no());
    assert.equal(last.asked.length, 0);
    const r = await play(debate(side, ['', WITHDRAWN, 'The hinge is another row now.', ''], [{ round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]), 'R3', no(), no());
    assert.equal(r.asked.length, 2);
    assert.match(r.page, /LATER LINES FOUND BY THE SEARCH: NONE/);
  });

  test(`SA-12 ${side}: every later line is on the page, not the first alone`, async () => {
    const lines = [
      'Matthew 1:25 is quoted here to answer the press on the not knowing.',
      'The bound of Matthew 1:25 is read once more in this answer.',
      AGAIN,
    ];
    const recital = 'I withdrew Matthew 1:25 as a ground for D4, and I say so again here.';
    const c = debate(side, [LAID, WITHDRAWN, lines[0], [...lines.slice(1), recital].join('\n')], [{ round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
    const r = await play(c, 'R4', no(), no());
    for (const l of lines) assert.ok(r.page.split('LATER LINES FOUND BY THE SEARCH:')[1].includes(l), l);
    assert.ok(r.page.split('LATER LINES FOUND BY THE SEARCH:')[0].includes(LAID));
    assert.ok(!r.page.includes(recital), 'a recital of the withdrawal is no later line');
  });
}

/** What the two Dashboard readers said of one line of a close. */
const found = (side: Side, quote: string, kinds: [string, string] = ['WITHDRAWN', 'WITHDRAWN'], where: 'entered' | 'cures' | 'disputed' = 'entered') => ({
  side, status: 'COMPLETED', entered: [], disputed: [], cures: [], not_read: [],
  [where]: [{ num: 5, round: `${own(side)}3`, quote, link_id: 'X', first: { kind: kinds[0] }, second: { kind: kinds[1] } }],
});
for (const side of SIDES) {
  test(`SA-17 ${side}: what both readers find withdrawn in Round 3, in words the enforcer did not list, is asked after them`, async () => {
    const me = own(side);
    const odd = 'Matthew 1:25 no longer carries anything for D4; that step goes.';
    const go = async (state: unknown, both: string, first: string, second: string | Error, entries: Entry[] = []) => {
      const [third, close] = both.split('\n');
      const c = debate(side, [LAID, '', third, close], entries);
      c.bad_testimony_dashboard = { steps_taken_back: { [side]: state } } as unknown as DebateCheckpoint['bad_testimony_dashboard'];
      c.stage_cursor = 'PANEL_BUILD';
      const stages: string[] = [];
      const t = { llm: { call: async (q: LlmCallRequest) => {
        stages.push(q.stage);
        assert.ok(q.timeout_ms! > 0 && q.timeout_ms! <= 60_000, 'bounded by the time of its step');
        const r = q.seat === 'sol62' ? first : second;
        if (r instanceof Error) throw r;
        return { text: r, finish_reason: 'stop' };
      } }, db: { readVersesByRefs: async () => ROWS } } as unknown as OrchestratorTransports;
      return { next: await withEnv(ON, () => forfeitAfterReaders(c, t, Date.now() + 60_000)), stages };
    };
    const y = yes(`${me}4`, AGAIN);
    for (const where of ['entered', 'cures', 'disputed'] as const) {
      const r = await go(found(side, odd, undefined, where), `${odd}\n${AGAIN}`, y, y);
      assert.deepEqual(r.next.mid_debate_forfeit?.offending_sides, [side], where);
      assert.equal(r.next.stage_cursor, 'PERSIST_AND_DRIVE');
      assert.deepEqual(r.stages.sort(), ['FORFEIT_CHECK_R4_STEP_READERS', 'FORFEIT_CHECK_R4_STEP_READERS_OVERSIGHT']);
      assert.equal(r.next.call_costs.length, 2);
    }
    const split = await go(found(side, odd), `${odd}\n${AGAIN}`, y, no());
    assert.equal(split.next.mid_debate_forfeit, undefined);
    assert.equal(split.next.step_again_disputed?.length, 1);
    assert.equal(split.next.stage_cursor, 'PANEL_BUILD');
    const slow = await go(found(side, odd), `${odd}\n${AGAIN}`, y, new Error('timed out'));
    assert.equal(slow.next.mid_debate_forfeit, undefined);
    assert.match(slow.next.enforcer_log![0].cure_reason || '', /not complete/);
    // Listed as a narrowing by the enforcer; both readers call the same words a withdrawal: asked now.
    const mild = 'Granted, the row speaks of other things.';
    const later = await (async () => {
      const c = debate(side, [LAID, '', mild, AGAIN], [{ round: 3, kind: 'NARROWING', quote: mild }]);
      c.bad_testimony_dashboard = { steps_taken_back: { [side]: { ...found(side, mild), entered: [{ ...found(side, mild).entered[0], round: `${me}3` }] } } } as unknown as DebateCheckpoint['bad_testimony_dashboard'];
      const stages: string[] = [];
      const t = { llm: { call: async (q: LlmCallRequest) => { stages.push(q.stage); return { text: y, finish_reason: 'stop' }; } }, db: { readVersesByRefs: async () => ROWS } } as unknown as OrchestratorTransports;
      return { next: await withEnv(ON, () => forfeitAfterReaders(c, t, Date.now() + 60_000)), stages };
    })();
    assert.equal(later.stages.length, 2);
    assert.deepEqual(later.next.mid_debate_forfeit?.offending_sides, [side]);
    // One reader alone, or a narrowing: not asked. Words the check before the readers held already: not asked twice.
    assert.equal((await go(found(side, odd, ['WITHDRAWN', 'NARROWED'], 'disputed'), `${odd}\n${AGAIN}`, y, y)).stages.length, 0);
    assert.equal((await go(found(side, `${WITHDRAWN} It is given up.`), `${WITHDRAWN} It is given up.\n${AGAIN}`, y, y, [{ round: 3, kind: 'WITHDRAWAL', quote: WITHDRAWN }])).stages.length, 0);
    // Held by the three gates as a concession: not read again here.
    assert.equal((await go(found(side, odd), `${odd}\n${AGAIN}`, y, y, [{ round: 3, kind: 'CONCESSION', quote: odd }])).stages.length, 0);
    // Taken back in the close: no round follows it.
    const closed = found(side, odd);
    (closed.entered as Array<{ round: string }>)[0].round = `${me}4`;
    assert.equal((await go(closed, `Other words.\n${odd} ${AGAIN}`, y, y)).stages.length, 0);
  });
}

test('SA-13: both sides in one check: each stands on its own item, and two forfeits leave no winner', async () => {
  const c = debate('DEFENDER', [LAID, WITHDRAWN, '', AGAIN], [{ round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
  Object.assign(c.rounds as object, { DR2: WITHDRAWN, DR4: AGAIN });
  c.mid_debate_grants!.after_r2!.entries.push({ side: 'CHALLENGER', round: 'DR2', kind: 'WITHDRAWAL', quote: WITHDRAWN });
  const all = `${yes('CR4', AGAIN, 'F1')}\n${yes('DR4', AGAIN, 'F2')}`;
  const r = await play(c, 'R4', all, all);
  assert.deepEqual(r.forfeit?.offending_sides, ['CHALLENGER', 'DEFENDER']);
  assert.equal(r.forfeit?.outcome, 'UNDERDETERMINED');
  const one = await play(c, 'R4', all, `${yes('CR4', AGAIN, 'F1')}\n${no('F2')}`);
  assert.deepEqual(one.forfeit?.offending_sides, ['DEFENDER']);
  assert.equal(one.disputed?.[0].side, 'CHALLENGER');
});

test('SA-14: the later line is taken off before the layers are read, with any dash and any quotation marks', () => {
  for (const text of [yes('CR4', 'He said "this" and rested on it.'), yes('CR4', 'x y z words').replace(/ -- /g, ' \u2014 '), `**${no()}**`]) {
    const a = parseStepAgainReply(text).get('F1')!;
    assert.match(a.why, /^\[L1\]/);
    assert.doesNotMatch(a.why, /LINE \[/);
  }
  assert.equal(parseStepAgainReply(yes('CR4', 'He said "this" and rested on it.')).get('F1')!.line!.line, 'He said "this" and rested on it.');
});

test('SA-15: with the setting off the check of today runs: three gates, one line, and Oversight only on what was confirmed', async () => {
  const c = debate('DEFENDER', [LAID, WITHDRAWN, '', AGAIN], [{ round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
  const stages: string[] = [];
  let page = '';
  const t = { llm: { call: async (q: LlmCallRequest) => { stages.push(q.stage); page = String(q.messages![q.messages!.length - 1].content); return { text: no(), finish_reason: 'stop' }; } }, db: {} } as unknown as OrchestratorTransports;
  const r = await withEnv({ ...ON, STEP_AGAIN_DEFENDER_ENABLED: undefined, STEP_AGAIN_CHALLENGER_ENABLED: undefined }, () => runMidDebateConcededGroundForfeitCheck(c, 'R4', t));
  assert.deepEqual(stages.filter(s => !/SENDBACK/.test(s)), ['FORFEIT_CHECK_R4']);
  assert.match(page, /ALL THREE gates/);
  assert.equal(r.disputed, undefined);
});

test('SA-16: a list that no enforcer made whole gives no item of its own', () => {
  const c = debate('DEFENDER', [LAID, WITHDRAWN, '', ''], [{ round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
  c.mid_debate_grants!.after_r2!.skipped = true;
  c.mid_debate_grants!.after_r3!.skipped = true;
  assert.deepEqual(takenBackSoFar(c, 'R3'), []);
  assert.equal(typeof runStepAgainCheck, 'function');
  assert.match(formatStepAgainItem({ id: 'F1', side: 'DEFENDER', round: 'CR2', quote: 'q', laid: [], later: [] }), /WITHDRAWN \[CR2\]/);
});

for (const side of SIDES) {
  const foe: Side = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  test(`SA-19 ${side}: with the setting of this seat alone, the other seat stays under the three gates; what each finds stands together`, async () => {
    const c = debate(side, [LAID, WITHDRAWN, '', AGAIN], [{ round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
    Object.assign(c.rounds as object, { [`${own(foe)}2`]: WITHDRAWN, [`${own(foe)}4`]: AGAIN });
    c.mid_debate_grants!.after_r2!.entries.push({ side: foe, round: `${own(foe)}2`, kind: 'WITHDRAWAL', quote: WITHDRAWN } as never);
    const run = async (gate: string) => {
      const pages: string[] = [];
      const t = { llm: { call: async (q: LlmCallRequest) => {
        const page = String(q.messages!.at(-1)!.content);
        pages.push(page);
        if (page.includes('STEP TAKEN BACK, ON A')) return { text: yes(`${own(side)}4`, AGAIN), finish_reason: 'stop' };
        return { text: page.includes('ALL THREE gates') ? `FORFEIT: F1 -- ${gate} -- ${LAYERS}` : 'nothing', finish_reason: 'stop' };
      } }, db: { readVersesByRefs: async () => ROWS } } as unknown as OrchestratorTransports;
      const r = await withEnv({ ...ON, [`STEP_AGAIN_${foe}_ENABLED`]: undefined }, () => runMidDebateConcededGroundForfeitCheck(c, 'R4', t));
      return { r, pages };
    };
    const { r, pages } = await run('NOT CONFIRMED');
    assert.deepEqual(r.forfeit?.offending_sides, [side]);
    const [mine] = pages.filter(p => p.includes('STEP TAKEN BACK, ON A'));
    const [gates] = pages.filter(p => p.includes('ALL THREE gates'));
    assert.ok(mine.includes(`ITEM F1 (${side})`) && !mine.includes(`(${foe})`));
    assert.ok(gates.includes(`(${foe})`) && !gates.includes(`CANDIDATE F1 (${side})`));
    assert.ok(r.logs.some(l => String(l.item).startsWith(side)) && r.logs.some(l => String(l.item).startsWith(foe)));
  });

  test(`SA-20 ${side}: the judges' report prints a disputed check under its own side alone, and only with the rule on`, async () => {
    const again = [{ side, prior_round: `${own(side)}2`, prior_quote: WITHDRAWN, later_round: `${own(side)}4`, later_quote: AGAIN, first: 'CONFIRMED -- a', second: 'NOT CONFIRMED -- b' }];
    const lines = await withEnv(ON, async () => stepReportLines(null, side, again));
    assert.deepEqual(lines.slice(0, 3), [`FORFEIT CHECK DISPUTED (${side})`, `WITHDRAWN in [${own(side)}2] "${WITHDRAWN}"`, `LATER LINE: [${own(side)}4] "${AGAIN}"`]);
    assert.deepEqual(lines.slice(4), ['First enforcer: CONFIRMED -- a', 'Second enforcer: NOT CONFIRMED -- b']);
    assert.deepEqual(await withEnv(ON, async () => stepReportLines(null, foe, again)), []);
  });

  // Each side using the rule to its own gain (ENTRY 8).
  test(`SA-21 ${side}: words of the other side, a verse quoted from the press, or a withdrawal put in its mouth, forfeit nothing for ${side}`, async () => {
    const theirs = `The ${side} withdraws Matthew 1:25 as a ground for D4.`;
    const c = debate(side, [LAID, 'Round two holds the step.', '', AGAIN], []);
    Object.assign(c.rounds as object, { [`${own(foe)}2`]: theirs });
    // The enforcer lists the words of the other side under this side: the round it names is not of this side, so it is no item.
    c.mid_debate_grants!.after_r2!.entries.push({ side, round: `${own(foe)}2`, kind: 'WITHDRAWAL', quote: theirs } as never);
    const y = yes(`${own(side)}4`, AGAIN);
    const r = await play(c, 'R4', y, y);
    assert.equal(r.asked.length, 0);
    assert.equal(r.forfeit, null);
  });
}

for (const side of SIDES) {
  test(`SA-23 ${side}: a long line and a long reason are asked, stored and shown whole`, async () => {
    const me = own(side);
    const long = `${AGAIN.slice(0, -1)}, ${'and the not knowing is told of the time after the taking, '.repeat(14)}so the link leans on it again.`;
    const c = debate(side, [LAID, WITHDRAWN, '', long], [{ round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
    const r = await play(c, 'R4', yes(`${me}4`, long), yes(`${me}4`, long));
    assert.ok(long.length > 800 && r.page.includes(long));
    assert.equal(r.forfeit?.findings[0].later_reliance_quote, long);
    assert.ok(r.forfeit?.findings[0].enforcer_why.endsWith('[L4] The link leans again on the bound that Matthew 1:25 sets.'));
    assert.ok(r.logs.some(l => l.flagged_line === long && String(l.cure_reason).endsWith('[L4] The link leans again on the bound that Matthew 1:25 sets.')));
    for (const [a, b] of [[no(), no()], [yes(`${me}4`, long), no()]] as const) {
      const n = await play(c, 'R4', a, b);
      assert.ok(String(n.logs[0].cure_reason).endsWith('[L4] The link leans again on the bound that Matthew 1:25 sets.'));
    }
  });
}

test('SA-22: each seat reads on its own fixed page what its own withdrawn line costs when it is laid again, and nothing of the other seat', () => {
  const live = 'So does a line withdrawn or narrowed and then laid again as it was.';
  for (const s of SIDES) for (const who of ['oracle', 'plain']) {
    const page = fs.readFileSync(fileURLToPath(new URL(`../prompts/${who}_${s.toLowerCase()}_added_texts.ts`, import.meta.url)), 'utf8');
    const other = s === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
    const rules = page.split(live).slice(1);
    assert.ok(rules.length >= 1);
    for (const after of rules) assert.ok(after.startsWith(` Where the ${s} withdrew that line and lays it again in a later round, it is also a step taken back: the one more is counted, and where the forfeit check confirms it, the ${s} forfeits the debate. Where the ${s} narrowed it, the one more is all.`));
    assert.ok(!page.includes(`Where the ${other} withdrew that line`));
    assert.ok(page.includes('If in a later round you rest a link again on a step you withdrew, you forfeit the debate.'));
  }
});

const AGAIN_L1 = '[L1] Matthew 1:18: "before they came together" stands before any knowing, so the withdrawn step carries the link again.';
const AGAIN_MID = 'The withdrawn step carries the link again: it is "bounded" [L1] by Matthew 1:25, and the link rests there.';
for (const side of SIDES)
  test(`SA-16: ${side}: a later line that holds [L1] itself is read whole, and two readers who name it make the forfeit`, async () => {
    for (const line of [AGAIN_L1, AGAIN_MID]) {
      const c = debate(side, [LAID, WITHDRAWN, '', line], [{ round: 2, kind: 'WITHDRAWAL', quote: WITHDRAWN }]);
      const said = yes(`${own(side)}4`, line);
      const a = parseStepAgainReply(said, c.rounds as Record<string, string>).get('F1')!;
      assert.equal(a.line?.line, line);
      assert.ok(a.why.startsWith('[L1] Matthew 1:25'), a.why.slice(0, 60));
      const r = await play(c, 'R4', said, said);
      assert.deepEqual(r.forfeit?.offending_sides, [side]);
      // the wrong case: the same form with a line that stands in no later round
      const wrong = yes(`${own(side)}4`, line.replace('withdrawn', 'unspoken').replace('before any', 'after any').replace('carries', 'drops'));
      assert.equal((await play(c, 'R4', wrong, wrong)).forfeit ?? null, null);
    }
  });
