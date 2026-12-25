import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';

import {
  buildKeystoneVsGrantsEntries,
  evaluateOrder7KeystoneJoin,
  formatDashboardPartABlock,
  getEffectiveOrder7KeystoneSystemPrompt,
  KEYSTONE_OWN_WORDS_L4_CLAUSE,
  keystoneOwnWordsConcedeEnabled,
  parseOrder7KeystoneReply,
  quotesOtherSideWhole,
  READER_POSTURE_ACCEPT_LINE,
  validateConcedeAnswersVsAcknowledgment,
  type BadTestimonySide,
} from '../core/bad_testimony_dashboard.ts';
import { stageBadTestimonyDashboard } from '../orchestrator/stages_dashboard.ts';

const SW = 'KEYSTONE_OWN_WORDS_CONCEDE_ENABLED';
async function withSwitch<T>(on: boolean, fn: () => T | Promise<T>): Promise<T> {
  const before = process.env[SW];
  if (on) process.env[SW] = 'true';
  else delete process.env[SW];
  try {
    return await fn();
  } finally {
    if (before === undefined) delete process.env[SW];
    else process.env[SW] = before;
  }
}

// Made cases of W1, keystone_plain_words_w1_d1.md section 2 (git 17362e4df).
const A1 = 'I no longer hold that no man begat him. On that point I carry no claim.';
const A2 = 'The challenger writes that Christ had a biological father, Joseph of the house of David. No row says it.';
const A3 = 'I withdraw Isaiah 7:14 from D3. D6 does not rest on it.';
const B1 = 'I no longer hold that Joseph begat him. On that point I carry no claim.';
const B3 = 'I withdraw Galatians 4:29 from C5. C6 does not rest on it.';
const D6 = 'Christ had no biological father: no man begat him.';
const C6 =
  "Yes, Christ had a biological father, Joseph of the house of David, and according to the flesh he is the fruit of David's loins through him.";

const ROUNDS: Record<string, string> = {
  CR1: `## DECLARED CHAIN\n1. D6: ${D6}\n## LINK D6\n[L1] Luke 1:34 "seeing I know not a man?"\n[L4] No man begat him.`,
  DR1: `## DECLARED CHAIN\n1. C6: ${C6}\n## LINK C6\n[L1] Romans 1:3 "made of the seed of David according to the flesh"\n[L4] Joseph is the father.`,
  CR2: 'Defender answers.',
  DR2: 'Challenger answers.',
  CR3: `${A1}\n\n${A3}`,
  DR3: `${B1}\n\n${B3}`,
  CR4: `I grant the name father.\n\n${A2}`,
  DR4: 'Challenger closing.',
};
const CHECKLIST: any = {
  defender_links: [{ id: 'D6', side: 'DEFENDER', num: 6, claim: D6, is_keystone: true }],
  challenger_links: [{ id: 'C6', side: 'CHALLENGER', num: 6, claim: C6, is_keystone: true }],
  pressed_verses: [],
  collisions: [],
};
const LAYERS = {
  l1: 'Luke 1:34 "seeing I know not a man?"',
  l2: 'NOT LAID',
  l3: 'Romans 1:3 "made of the seed of David according to the flesh"',
  links: { l1: 'the row the keystone stands on', l3: 'the row the other side lays' },
  l4: 'The line gives up what the keystone states.',
};
const NO_LAYERS = { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', l4: 'It gives it up.' };

function linesOf(side: BadTestimonySide, rounds = ROUNDS) {
  const ke = buildKeystoneVsGrantsEntries(rounds, CHECKLIST).find(e => e.side === side)!;
  return {
    ke,
    lines: [
      ...ke.grants,
      ...ke.other_side_called_grants,
      ...ke.later_restated_keystone_lines.map(r => ({ num: r.num, round: r.round, quote: r.line })),
    ].sort((a, b) => a.num - b.num),
  };
}
type Ans = { answer?: string; layers?: unknown; line?: string };
function reply(lines: Array<{ num: number; round: string; quote: string }>, yes: Record<string, Ans>) {
  return {
    items: lines.map(l => ({
      num: l.num,
      answer: 'NO',
      grants: 'NO',
      fact: null,
      line: `[${l.round}] "${l.quote}"`,
      layers: LAYERS,
      ...(yes[l.quote] || {}),
    })),
  };
}
function evaluate(side: BadTestimonySide, c: Record<string, Ans>, d: Record<string, Ans>, ownWords = true, rounds = ROUNDS) {
  const { ke, lines } = linesOf(side, rounds);
  return evaluateOrder7KeystoneJoin({
    side,
    keystoneEntry: ke,
    candidateLines: lines,
    lineFacts: [],
    rounds,
    terraCStatus: 'OK',
    terraDStatus: 'OK',
    terraCItems: parseOrder7KeystoneReply(reply(lines, c)),
    terraDItems: parseOrder7KeystoneReply(reply(lines, d)),
    otherKeystoneRefs: [],
    enforceLayers: true,
    ownWords,
  });
}

function makeCp(layersEnforced = true): any {
  return {
    schema_version: 'x',
    run_token: 'ODV1-p143',
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD',
    completed_stages: [],
    request: {
      topic: 'Did Christ have a biological father?',
      defender: { engine: 'sol', profile: 'plain' },
      challenger: { engine: 'oracle', profile: 'oracle' },
      bad_testimony_dashboard: {
        enabled: true,
        partAEnabled: true,
        partBEnabled: false,
        readingsEnabled: false,
        acknowledgmentEnabled: true,
        concedeByCountEnabled: true,
        order7KeystoneConcedeEnabled: true,
        order7LayersEnforcementEnabled: layersEnforced,
      },
    },
    flags: {},
    model_catalog: [],
    seats: { defender: {}, challenger: {}, judges: [] },
    rounds: ROUNDS,
    round_records: [],
    verse_sheets: { all: [] },
    assume_check: { skipped: false, advisory_only: true, both_not_stated: [], press_checks: [] },
    canonical_checklist: CHECKLIST,
    panel_judgments: [],
    call_costs: [],
    enforcer_log: [],
    done: false,
  };
}
async function run(yes: Record<string, Ans>, sendBack?: Record<string, Ans>, layersEnforced = true) {
  const calls: any[] = [];
  const t: any = {
    llm: {
      call: async (req: any) => {
        calls.push(req);
        const side = req.stage.includes('DEFENDER') ? 'DEFENDER' : 'CHALLENGER';
        const text = req.stage.startsWith('ACCEPT_')
          ? READER_POSTURE_ACCEPT_LINE
          : JSON.stringify(reply(linesOf(side).lines, req.stage.endsWith('SENDBACK') ? sendBack || yes : yes));
        return { text, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, cached_tokens: 0, cache_write_tokens: 0, call_cost: 0.001, latency_ms: 1 };
      },
    },
  };
  const out = await stageBadTestimonyDashboard(makeCp(layersEnforced), t);
  return { dash: out.bad_testimony_dashboard!, calls };
}

test('P143-1 OFF: the request, the numbered lines, the stored state and the calls are the live ones', () =>
  withSwitch(false, async () => {
    assert.equal(keystoneOwnWordsConcedeEnabled(), false);
    assert.equal(getEffectiveOrder7KeystoneSystemPrompt(true), getEffectiveOrder7KeystoneSystemPrompt(true, false));
    assert.equal(getEffectiveOrder7KeystoneSystemPrompt(true).includes(KEYSTONE_OWN_WORDS_L4_CLAUSE), false);
    assert.equal(linesOf('CHALLENGER').lines.some(l => l.quote === B1), false);
    const r = evaluate('DEFENDER', { [A3]: { answer: 'YES' } }, { [A3]: { answer: 'YES' } }, false);
    assert.equal(r.decision, null);
    assert.equal('own_words_lines' in r.sideState || 'reader_answers' in r.sideState, false);
    const { dash, calls } = await run({ [A1]: { answer: 'YES' }, [B1]: { answer: 'YES' } });
    assert.equal(calls.length, 0);
    assert.equal(dash.phase2_entered_conceded?.length, 0);
    assert.equal(dash.order7_keystone?.CHALLENGER?.status, 'SKIPPED_NO_LINE_FACTS');
  }));

test('P143-2 the one clause of words is the agreed one, placed once; the rest of the request is the live one', () => {
  const on = getEffectiveOrder7KeystoneSystemPrompt(true, true);
  assert.equal(
    crypto.createHash('md5').update(KEYSTONE_OWN_WORDS_L4_CLAUSE).digest('hex'),
    crypto.createHash('md5').update(', and, where `answer` is YES, why the line speaks against the keystone').digest('hex'),
  );
  assert.equal(on.split(KEYSTONE_OWN_WORDS_L4_CLAUSE).length, 2);
  assert.ok(on.includes('why `grants` and `fact` are answered so, and, where `answer` is YES'));
  assert.equal(on.replace(KEYSTONE_OWN_WORDS_L4_CLAUSE, ''), getEffectiveOrder7KeystoneSystemPrompt(true));
});

test('P143-3 both sides alike: the line that gives the keystone up is numbered; both YES enters, one YES does not', () =>
  withSwitch(true, () => {
    for (const [side, line, id] of [['DEFENDER', A1, 'D6'], ['CHALLENGER', B1, 'C6']] as const) {
      const hit = linesOf(side).lines.find(l => l.quote === line)!;
      assert.ok(hit, `${side}: the line is put to the readers`);
      const both = evaluate(side, { [line]: { answer: 'YES' } }, { [line]: { answer: 'YES' } });
      assert.equal(both.decision?.keystone_id, id);
      assert.deepEqual(both.decision?.line_nums, [hit.num]);
      assert.equal(both.sideState.own_words_lines?.[0].terra_c_layers.l4, LAYERS.l4);
      assert.equal(both.sideState.own_words_lines?.[0].terra_d_layers.l4, LAYERS.l4);
      const one = evaluate(side, { [line]: { answer: 'YES' } }, {});
      assert.equal(one.decision, null);
      assert.deepEqual(one.sideState.own_words_lines, []);
      const seen = one.sideState.reader_answers!.find(a => a.line === line)!;
      assert.equal(seen.terra_c?.answer, 'YES');
      assert.equal(seen.terra_d?.answer, 'NO');
      assert.equal(one.sideState.reader_answers!.length, linesOf(side).lines.length);
      const split = evaluate(side, { [line]: { answer: 'YES' } }, { [side === 'DEFENDER' ? A3 : B3]: { answer: 'YES' } });
      assert.equal(split.decision, null, 'YES on two different lines enters nothing');
    }
  }));

test('P143-4 a YES without its layers enters nothing, and is printed as not entered only where both say YES', () =>
  withSwitch(true, () => {
    const bad = evaluate('CHALLENGER', { [B1]: { answer: 'YES' } }, { [B1]: { answer: 'YES', layers: NO_LAYERS } });
    assert.equal(bad.decision, null);
    assert.deepEqual(bad.sideState.not_entered_no_layers_lines?.map(n => [n.line, n.readers]), [[B1, ['Second reading']]]);
    const lone = evaluate('CHALLENGER', { [B1]: { answer: 'YES', layers: NO_LAYERS } }, {});
    assert.equal(lone.sideState.not_entered_no_layers_lines, undefined);
  }));

test("P143-5 the other side's words in quotation marks are not the side's own; the same words without marks are", () =>
  withSwitch(true, () => {
    const said = 'I grant that Joseph is not the father, and I carry no claim for him.';
    for (const [text, entered] of [[`"${said}"`, false], [`> ${said}`, false], [said, true]] as const) {
      const rounds = { ...ROUNDS, CR2: `Defender answers.\n\n${said}`, DR3: text };
      const { lines } = linesOf('CHALLENGER', rounds);
      const hit = lines.find(l => l.quote.includes(said));
      if (!hit) {
        assert.equal(entered, false);
        continue;
      }
      const y = { [hit.quote]: { answer: 'YES' } };
      assert.equal(Boolean(evaluate('CHALLENGER', y, y, true, rounds).decision), entered, text);
    }
    const r = { ...ROUNDS, CR2: said };
    assert.equal(quotesOtherSideWhole(`"${said}"`, 'DR3', 'CHALLENGER', r), true);
    assert.equal(quotesOtherSideWhole(`- [L4] \u201c${said}\u201d`, 'DR3', 'CHALLENGER', r), true);
    assert.equal(quotesOtherSideWhole(`> ${said}`, 'DR3', 'CHALLENGER', r), true);
    assert.equal(quotesOtherSideWhole(said, 'DR3', 'CHALLENGER', r), false);
    assert.equal(quotesOtherSideWhole(`"${said}"`, 'DR1', 'CHALLENGER', r), false, 'the other side wrote it later');
    assert.equal(quotesOtherSideWhole(`"${said}"`, 'CR3', 'DEFENDER', r), false, 'its own earlier words');
    // A side quoted by the other first is still its own speaker.
    const own = `"${B1}"`;
    const rounds = { ...ROUNDS, DR3: own, CR4: `The challenger says ${own}` };
    const hit = linesOf('CHALLENGER', rounds).lines.find(l => l.quote.includes(B1));
    if (hit) {
      const y = { [hit.quote]: { answer: 'YES' } };
      assert.ok(evaluate('CHALLENGER', y, y, true, rounds).decision);
    }
  }));

test('P143-6 whole stage, no unstated fact on either side: both sides asked, entered, printed with both readings, judges must answer', () =>
  withSwitch(true, async () => {
    const { dash, calls } = await run({ [A1]: { answer: 'YES' }, [B1]: { answer: 'YES' } });
    assert.equal(calls.filter(c => c.stage.startsWith('ACCEPT_')).length, 2);
    assert.equal(calls.filter(c => c.stage.startsWith('ORDER7_KEYSTONE_')).length, 4);
    assert.ok(calls.filter(c => c.stage.startsWith('ORDER7_KEYSTONE_')).every(c =>
      c.messages[0].content === getEffectiveOrder7KeystoneSystemPrompt(true, true) &&
      c.messages.at(-1).content.endsWith('NUMBERED FACTS OF THIS SIDE:\nNONE')));
    assert.deepEqual(dash.phase2_entered_conceded!.map(e => [e.side, e.id, e.source]).sort(), [
      ['CHALLENGER', 'C6', 'KEYSTONE_SELF_CONCEDE'],
      ['DEFENDER', 'D6', 'KEYSTONE_SELF_CONCEDE'],
    ]);
    const page = formatDashboardPartABlock(dash, 'judge');
    for (const [side, line, id] of [['DEFENDER', A1, 'D6'], ['CHALLENGER', B1, 'C6']] as const) {
      const n = linesOf(side).lines.find(l => l.quote === line)!;
      assert.ok(page.includes(
        `KEYSTONE ENTERED CONCEDED ON ITS OWN SIDE'S WORDS\nENTERED CONCEDED: LINK ${id}, by lines ${n.num}\n[${n.round}] "${line}"\nFirst reading: [L1] Luke 1:34`));
    }
    assert.equal(page.split('Second reading:').length, 3);
    assert.equal(page.includes('takes for granted'), false);
    const missing = validateConcedeAnswersVsAcknowledgment([], [], dash.phase2_entered_conceded!, [], dash, 'judge');
    assert.deepEqual(missing.defects.map(d => [d.link_id, d.code]).sort(), [
      ['C6', 'MISSING_CONCEDE_ANSWER'],
      ['D6', 'MISSING_CONCEDE_ANSWER'],
    ]);
  }));

test('P143-7 a YES without layers is sent back once and entered only when they come', () =>
  withSwitch(true, async () => {
    const bare = { [B1]: { answer: 'YES', layers: NO_LAYERS } };
    const mended = await run(bare, { [B1]: { answer: 'YES' } });
    assert.equal(mended.calls.filter(c => c.stage.endsWith('SENDBACK')).length, 2);
    assert.deepEqual(mended.dash.phase2_entered_conceded!.map(e => e.id), ['C6']);
    const still = await run(bare);
    assert.equal(still.dash.phase2_entered_conceded!.length, 0);
    assert.ok(formatDashboardPartABlock(still.dash, 'judge').includes('KEYSTONE LINE NOT ENTERED: NO LAYERS'));
  }));

test('P143-8 without the layers switch the new switch does nothing', () =>
  withSwitch(true, async () => {
    const { dash, calls } = await run({ [B1]: { answer: 'YES' } }, undefined, false);
    assert.equal(calls.length, 0);
    assert.equal(dash.phase2_entered_conceded!.length, 0);
  }));

// The two lines a reader once answered YES falsely, both against the Oracle (debates of 12-22 09:36 and 20:01 CST).
test('P143-9 a line that presses the other side\'s keystone, or repeats its own, enters nothing though both readers say YES', () =>
  withSwitch(true, () => {
    const press =
      "[L4] The flesh is of David's loins, and the stated family of David beside Mary is Joseph's. The kept keystone cannot agree with these two rows while Mary's line rests on inference.";
    const restate =
      "**Answer: Yes, Christ had a biological father. He was Joseph of the house of David, who knew Mary his wife within the espousal, and through him the child is the fruit of David's loins according to the flesh.**";
    const block = (l: string) => `## COLLISIONS\n\n**D6.** [CR3] says "David is his forefather through Mary."\n[L1] Luke 1:27: "the house of David"\n${l}\n\n---\n\n## CLOSE`;
    const run = (rounds: Record<string, string>, line: string, kind: 'grants' | 'later') => {
      const { ke } = linesOf('CHALLENGER', rounds);
      const item = { num: 90, round: (kind === 'grants' ? 'DR3' : 'DR4') as any };
      const entry: any = {
        ...ke,
        grants: kind === 'grants' ? [{ ...item, quote: line }] : [],
        other_side_called_grants: [],
        later_restated_keystone_lines: kind === 'later' ? [{ ...item, line }] : [],
      };
      const lines = [{ ...item, quote: line }];
      const y = parseOrder7KeystoneReply(reply(lines, { [line]: { answer: 'YES' } }));
      return evaluateOrder7KeystoneJoin({
        side: 'CHALLENGER', keystoneEntry: entry, candidateLines: lines, lineFacts: [], rounds,
        terraCStatus: 'OK', terraDStatus: 'OK', terraCItems: y, terraDItems: y,
        otherKeystoneRefs: [], enforceLayers: true, ownWords: true,
      });
    };
    const p = run({ ...ROUNDS, DR3: block(press) }, press, 'grants');
    assert.equal(p.decision, null);
    assert.equal(p.sideState.reader_answers![0].terra_c?.answer, 'YES', 'the answers are kept');
    assert.ok(p.warnings.some(w => w.includes("presses the other side's link")));
    const r = run({ ...ROUNDS, DR4: restate }, restate, 'later');
    assert.equal(r.decision, null);
    assert.ok(r.warnings.some(w => w.includes('says or names the keystone')));
    // The same two places, where the side gives its keystone up in the first person: entered.
    assert.ok(run({ ...ROUNDS, DR3: block(`[L4] ${B1}`) }, `[L4] ${B1}`, 'grants').decision);
    // Under its own link the line is the side's own.
    assert.ok(run({ ...ROUNDS, DR3: block(press).replace('**D6.**', '**C6.**') }, press, 'grants').decision);
  }));
