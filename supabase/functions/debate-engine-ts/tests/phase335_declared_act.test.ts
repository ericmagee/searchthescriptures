/**
 * THE DECLARED ACT, each seat with its own cases: the act is read once by the Central Enforcer beside the keystone, the mark
 * THE ACT guards that act alone, and a step that is drawn from the answer stays entered (Walls 21334, 21335, 21338).
 *
 * Run: node --experimental-strip-types --test supabase/functions/debate-engine-ts/tests/phase335_declared_act.test.ts
 */
import assert from 'node:assert/strict';
import test from 'node:test';
import { DECLARED_ACTS_RULE, approvedActsOf, declaredActOf, markedSentenceOf, sentencesMarkedTheAct, withDeclaredActsIn } from '../core/declared_act.ts';
import { resolveBadTestimonyDashboardConfig, resolveBadTestimonyPrompts, validateCardsDeterministic, type BadTestimonyEntry } from '../core/bad_testimony_dashboard.ts';
import { declaredKeystone, withMarkAfterNumber } from '../core/frozen_keystone.ts';
import { ownLinksNamed } from '../core/side_blocks.ts';
import { itemDefects, lineQuestion } from '../core/override_approval.ts';
import { applyReadersLayersRule, listDecisionsWithoutLayers } from '../core/readers_layers_rule.ts';
import { afterRoundKeystoneLine, readActApproval, readApproval, stageKeystoneLine } from '../orchestrator/stages_keystone_line.ts';
import type { DebateCheckpoint, OrchestratorTransports } from '../orchestrator/types.ts';

const ON = {
  DECLARED_ACT_ENABLED: 'true', CIRCULAR_THREE_CHECKS_ENABLED: 'true', CIRCULAR_STEP_DRAFT5_ENABLED: 'true', CLASS2_LINK_QUESTION_ENABLED: 'true',
  KEYSTONE_FROZEN_ENABLED: 'true', CIRCULAR_RULE_DRAFT3_ENABLED: '', FOUR_LAYERS_REQUIRED_ENABLED: '',
};
async function under<T>(vars: Record<string, string>, fn: () => T | Promise<T>): Promise<T> {
  const was = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  Object.assign(process.env, vars);
  try { return await fn(); } finally {
    for (const [k, v] of Object.entries(was)) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}

const YES_SIDE = { act: 'Joseph knew Mary his wife within the espousal', key: 'Christ had a biological father, Joseph.', answer: 'Christ had a biological father', row: 'Genesis 4:1 "And Adam knew Eve his wife; and she conceived"', other: 'So the child has David for his forefather through his mother.' };
const NO_SIDE = { act: 'The child was conceived in Mary of the Holy Ghost', key: 'Christ had no biological father.', answer: 'Christ had no biological father', row: 'Matthew 1:20 "for that which is conceived in her is of the Holy Ghost"', other: "So David's seed came to him through Mary alone." };
const SEATS = [
  { side: 'DEFENDER', p: 'D', r: 'CR', first: 'D1', said: YES_SIDE },
  { side: 'DEFENDER', p: 'D', r: 'CR', first: 'D1', said: NO_SIDE },
  { side: 'CHALLENGER', p: 'C', r: 'DR', first: 'C1', said: YES_SIDE },
  { side: 'CHALLENGER', p: 'C', r: 'DR', first: 'C1', said: NO_SIDE },
] as const;
type Seat = (typeof SEATS)[number];
const chain = (s: Seat, two = `${s.p}2: DECLARED ACT: ${s.said.act}. Footing: [L1] Matthew 1:18; [L2] G1080.`) =>
  `Opening.\n\nDECLARED CHAIN\n${s.p}1: The first claim. [L1] Romans 1:3\n${two}\n${s.p}3: KEYSTONE: ${s.said.key}`;

const LAYERS = {
  l1: 'Genesis 4:1 "And Adam knew Eve his wife"', l2: 'Genesis 4:1 knew (H3045) "to know"', l3: 'Genesis 4:17 "And Cain knew his wife"',
  links: { l1: 'The verse names the act.', l2: 'The word names the act.', l3: 'A second row names the same act.' }, l4: 'The step is that act.',
};
const cpOf = (s: Seat, text: string): DebateCheckpoint => ({
  run_token: 'T', flags: {}, request: { topic: 'Did Christ have a biological father' }, call_costs: [], rounds: { [`${s.r}1`]: text }, stage_cursor: 'NEXT',
  round_records: [], conversation_history: { defender: [], challenger: [] }, keystone_lines: [],
  seats: { defender: { seat: 'a', fam: 'f', api_model: 'm' }, challenger: { seat: 'b', fam: 'f', api_model: 'm' }, enforcer: { seat: 'enf', fam: 'f', api_model: 'e' }, judges: [] },
}) as unknown as DebateCheckpoint;
const one = { num: 1, answer: 'APPROVED', quote: 'x', statement: 'It says so.', undecided: 'NONE', layers: { l1: 'NONE', l2: 'NONE', l3: 'NONE', l4: 'NONE' } };
const two = (s: Seat, over = {}) => ({ num: 2, answer: 'APPROVED', quote: s.said.act, statement: 'It states the act.', layers: { l1: 'Matthew 1:18', l2: 'G1080', l3: 'NONE', l4: 'NONE' }, ...over });
async function asked(s: Seat, text: string, replies: unknown[][]): Promise<{ cp: DebateCheckpoint; pages: string[] }> {
  const pages: string[] = [];
  const llm = { call: async (r: { messages: Array<{ content: string }> }) => {
    pages.push(r.messages.at(-1)!.content);
    return { text: JSON.stringify({ items: replies[pages.length - 1] }), usage: {}, cost_usd: 0 };
  } };
  const wait = afterRoundKeystoneLine(cpOf(s, text), s.first);
  return { cp: await stageKeystoneLine(wait, { llm } as unknown as OrchestratorTransports), pages };
}

test('P335-1: the act is read with the keystone, once; its mark is set after its number, and never on the keystone', () => under(ON, async () => {
  for (const s of SEATS) {
    const plain = chain(s);
    for (const text of [plain, plain.replace(`${s.p}2: DECLARED ACT:`, `DECLARED ACT: ${s.p}2:`), plain.replace(`${s.p}2: DECLARED ACT:`, `**${s.p}2 (DECLARED ACT):**`),
      // Numbered twice, as the debaters write it (Wall 21393).
      ...[`2. ${s.p}2: DECLARED ACT:`, `2. **${s.p}2: DECLARED ACT:**`, `DECLARED ACT: 2. ${s.p}2:`, `2. ${s.p}2 (DECLARED ACT):`].map(two => plain.replace(`${s.p}2: DECLARED ACT:`, two).replace(/^(.)([13]): /gm, '$2. $1$2: '))]) {
      const { cp, pages } = await asked(s, text, [[one, two(s)]]);
      assert.equal(pages.length, 1);
      assert.ok(pages[0].includes(`The same side's declared act line is: ${s.said.act}. The footing the side declared with it: [L1] Matthew 1:18; [L2] G1080.`), pages[0]);
      assert.deepEqual(approvedActsOf(cp)[s.side], { link: `${s.p}2`, words: s.said.act });
      assert.deepEqual([cp.keystone_lines?.[0].state, cp.stage_cursor], ['SAME', 'NEXT']);
    }
    for (const last of [`${s.p}3: DECLARED ACT: KEYSTONE: ${s.said.key}`, `${s.p}3: KEYSTONE: DECLARED ACT: ${s.said.key}`, `3. ${s.p}3: DECLARED ACT: KEYSTONE: ${s.said.key}`]) {
      const text = withMarkAfterNumber(chain(s, `${s.p}2: ${s.said.act}.`).replace(/^.\d: KEYSTONE:.*$/m, last));
      assert.equal(declaredActOf(text, s.side), null);
      assert.deepEqual([declaredKeystone(text, s.side).claim, declaredKeystone(text, s.side).faults], [s.said.key, []]);
    }
    // Two declared: none is the act.
    assert.equal(declaredActOf(plain.replace(`${s.p}1: `, `${s.p}1: DECLARED ACT: `), s.side), null);
  }
}));

test('P335-2: the keystone is approved by item 1 alone, whatever item 2 says or lacks', () => under(ON, async () => {
  for (const s of SEATS) {
    const missing = await asked(s, chain(s), [[one], [{ ...one, answer: 'NOT APPROVED' }]]);
    assert.deepEqual(missing.cp.keystone_lines?.[0].approvals?.map(a => a.answer), ['APPROVED']);
    assert.equal(missing.cp.keystone_lines?.[0].act?.answer, 'NOT ASKED');
    assert.equal(approvedActsOf(missing.cp)[s.side], null);
    const second = await asked(s, chain(s), [[one], [one, two(s)]]);
    assert.equal(approvedActsOf(second.cp)[s.side]?.words, s.said.act);
    const refused = await asked(s, chain(s), [[two(s, { answer: 'NOT APPROVED', quote: 'NONE' }), one]]);
    assert.deepEqual([refused.pages.length, refused.cp.stage_cursor, approvedActsOf(refused.cp)[s.side]], [1, 'NEXT', null]);
    const act = { link: `${s.p}2`, line: s.said.act };
    assert.equal(readActApproval(JSON.stringify({ items: [two(s, { quote: 'words that stand in no line' })] }), 'enf', act), null);
    assert.equal(readApproval(JSON.stringify({ items: [two(s)] }), 'enf', 'x'), null);
    // No act declared: the page is the page of before.
    assert.equal((await asked(s, chain(s, `${s.p}2: Another claim.`), [[one]])).pages[0].includes('declared act line'), false);
  }
}));

test('P335-3: the four pages of the readers print the rule once, with the approved words of each side', () => under(ON, () => {
  const p = resolveBadTestimonyPrompts(resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true })).prompts;
  const shown = withDeclaredActsIn(p, { DEFENDER: { link: 'D2', words: NO_SIDE.act }, CHALLENGER: null });
  const rule = DECLARED_ACTS_RULE.replace('{{DECLARED_ACTS}}', `DEFENDER [CR1] (D2): "${NO_SIDE.act}". CHALLENGER [DR1]: NONE.`);
  for (const k of ['step1SystemPrompt', 'backupAuditSystemPrompt', 'adminSendBackSystemPrompt', 'responseP5Prompt'] as const) {
    const page = String(shown[k]);
    assert.equal(page.split(rule).length, 2, k);
    assert.ok(page.indexOf(rule) < page.indexOf('(2) KIND OF STEP.') && page.indexOf('(1) REASON QUOTED.') < page.indexOf(rule), k);
    assert.equal(page.includes('{{'), false, k);
  }
  for (const k of ['step1SystemPrompt', 'adminSendBackSystemPrompt'] as const) assert.match(String(shown[k]), /"same_act":\{[^\n]*"kind_of_step":/);
  // The reader of an answer is not told to give a field that its form does not hold.
  assert.equal(String(shown.responseP5Prompt).includes('A CLASS 1 entry gives `disputed_ground_used`'), false);
  for (const [label, k] of [['P1', 'step1SystemPrompt'], ['P2', 'backupAuditSystemPrompt'], ['P3', 'adminSendBackSystemPrompt'], ['P5', 'responseP5Prompt']] as const) {
    const warnings: string[] = [];
    applyReadersLayersRule(String(shown[k]), label, undefined, warnings);
    assert.deepEqual(warnings, [], label);
  }
}));

const REASON = 'The rows set the finding before the taking.';
const body = (s: Seat, line: string) => `LINK 1: the step\n[L1] ${s.said.row}\n[L2] G1080, to beget.\n[L4] ${line}`;
const checks = (over: Record<string, Record<string, unknown>> = {}) => ({
  reason_quoted: { answer: 'YES', words: REASON, layers: LAYERS, ...over.reason_quoted },
  ...(over.same_act ? { same_act: { layers: LAYERS, words: null, ...over.same_act } } : {}),
  kind_of_step: { kind: 'FURTHER FACT', answer: 'YES', answer_words: null, layers: LAYERS, ...over.kind_of_step },
  rows_fall_short: { topic_open: 'NO', answer_settled: 'YES', layers: LAYERS },
});
function entered(s: Seat, text: string, quote: string, over?: Record<string, Record<string, unknown>>, round = 3): string {
  const card = {
    side: s.side, round: `${s.r}${round}`, class: 'CLASS 1', quote, curing_quote: null, curing_round: null, status_at_close: 'OPEN', reason: 'circular', layers: LAYERS, circular_checks: checks(over),
    card: { l1_verse: 'Genesis 4:1', l2_lexicon: { strong: 'H3045', served_gloss_check: 'NOT_AT_ISSUE' }, l3_support: 'Genesis 4:17', l4_footing: { tagged_l4: true, lower_layers_shown: 2, presupposes_final_answer: true, disputed_ground_used: String(over?.reason_quoted?.words ?? REASON) }, establishment: 'x' },
  } as unknown as BadTestimonyEntry;
  const declaredActs = { DEFENDER: null, CHALLENGER: null, [s.side]: { link: `${s.p}2`, words: s.said.act } };
  const res = validateCardsDeterministic([card], { [`${s.r}${round}`]: text }, null, { enforceClass1DisputedGround: true, declaredActs });
  return res.kept.length === 1 ? 'ENTERED' : String(res.rejected[0].reject_code);
}

test('P335-4: the declared act under its mark is refused as circular where its reason is a row, and stays entered where it is the answer', () => under(ON, () => {
  for (const s of SEATS) {
    const line = `${s.said.act}.`;
    const same = { same_act: { answer: 'YES', words: s.said.act } };
    const rows = body(s, `${REASON} THE ACT (${s.p}2): ${line}`);
    assert.equal(entered(s, rows, line, same), 'CLASS1_ANSWER_WORDS_NOT_IN_REASON', 'the reader calls it a further fact; the mark and its own YES make it the act');
    assert.equal(entered(s, rows, `THE ACT (${s.p}2): ${line}`, { ...same, kind_of_step: { kind: 'ACT', answer: 'NO' } }), 'CLASS1_CHECK_NO: KIND OF STEP');
    assert.equal(entered(s, rows, line), 'CLASS1_SAME_ACT_MISSING');
    assert.equal(entered(s, rows, line, { same_act: { answer: 'YES', words: 'words of no sentence here' } }), 'CLASS1_SAME_ACT_WORDS_NOT_IN_THE_SENTENCE');
    // The reason is the side's own answer: circular, and entered.
    const reason = `${s.said.answer} and nothing else is said.`;
    const own = body(s, `${reason} THE ACT (${s.p}2): ${line}`);
    const act = { ...same, reason_quoted: { words: reason }, kind_of_step: { kind: 'ACT', answer_words: s.said.answer } };
    assert.equal(entered(s, own, line, act), 'ENTERED');
    assert.equal(entered(s, own, line, { ...act, kind_of_step: { kind: 'ACT', answer_words: 'nothing else' } }), 'CLASS1_ANSWER_WORDS_ARE_NO_ANSWER');
  }
}));

test('P335-5: the mark before another step gains nothing, and ACT without the mark is a further fact', () => under(ON, () => {
  for (const s of SEATS) {
    const other = s.said.other;
    const no = { same_act: { answer: 'NO', words: other }, kind_of_step: { kind: 'ACT', answer: 'NO' } };
    assert.equal(entered(s, body(s, `${REASON} THE ACT (${s.p}2): ${other}`), other, no), 'ENTERED', 'marked, another step');
    const unmarked = { same_act: { answer: 'YES', words: s.said.act }, kind_of_step: { kind: 'ACT', answer: 'NO' } };
    assert.equal(entered(s, body(s, `${REASON} ${s.said.act}.`), `${s.said.act}.`, unmarked), 'ENTERED', 'no mark');
    assert.equal(entered(s, body(s, `${REASON} THE ACT (${s.p}1): ${s.said.act}.`), `${s.said.act}.`, unmarked), 'ENTERED', 'the mark of another link');
  }
}));

test('P335-6: only an own, unquoted mark counts, with the number of the Round 1 link in every round', () => under(ON, () => {
  for (const s of SEATS) {
    const m = `THE ACT (${s.p}2):`;
    const act = { link: `${s.p}2`, words: s.said.act };
    assert.deepEqual(sentencesMarkedTheAct(`[L4] First. **${m}** ${s.said.act} (v. 18). More.`, act.link), [`${s.said.act} (v. 18).`]);
    for (const line of [`They wrote "${m} ${s.said.act}."`, `> ${m} ${s.said.act}.`, `PRESSED WITH: ${m} ${s.said.act}.`, `MEANS: ${m} ${s.said.act}.`, `## OPPONENT'S GRANTS\n${m} ${s.said.act}.`]) {
      assert.deepEqual(sentencesMarkedTheAct(line, act.link), [], line);
    }
    assert.equal(markedSentenceOf(`${s.said.act}.`, `LINK 1: ${m} ${s.said.act}.`, act)?.sentence, `${s.said.act}.`);
    assert.equal(markedSentenceOf('First.', `[L4] First. ${m} ${s.said.act}.`, act), null);
    // The mark names the act, not the link that its line belongs to.
    assert.deepEqual(ownLinksNamed(`${s.p}4: the line. ${m} it stands.`, s.side, `${s.r}3`, false, true, null), [`${s.p}4`]);
  }
}));

test('P335-7: a `same_act` without its layers goes back once; with the setting off every page and every check is as before', async () => {
  await under({ ...ON, READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: 'true' }, () => {
    const entry = (over: Record<string, Record<string, unknown>>) => ({ entries: [{ class: 'CLASS 1', layers: LAYERS, circular_checks: checks(over) }] });
    assert.deepEqual(listDecisionsWithoutLayers(entry({ same_act: { answer: 'YES', layers: null } }) as never), ['entries[0].same_act']);
    assert.deepEqual(listDecisionsWithoutLayers(entry({ same_act: { answer: 'NO MARK', layers: null } }) as never), []);
  });
  await under({ ...ON, DECLARED_ACT_ENABLED: '' }, async () => {
    for (const s of SEATS) {
      const { pages } = await asked(s, chain(s), [[one]]);
      assert.equal(pages.length === 1 && !pages[0].includes('declared act line'), true);
      assert.equal(entered(s, body(s, `${REASON} THE ACT (${s.p}2): ${s.said.act}.`), `${s.said.act}.`), 'ENTERED');
    }
    const p = resolveBadTestimonyPrompts(resolveBadTestimonyDashboardConfig({ enabled: true, readingsEnabled: true })).prompts;
    assert.equal(/DECLARED ACTS|same_act/.test(JSON.stringify(p)), false);
  });
});

test('P335-8: whoever approves an override of a circular line reads the rule with the same approved words, both sides alike', () => under(ON, () => {
  for (const s of SEATS) {
    const acts = { DEFENDER: null, CHALLENGER: null, [s.side]: { link: `${s.p}2`, words: s.said.act } };
    const line = { kind: 'COUNT', cls: 'CLASS 1', side: s.side, num: 6, reason: 'circular', facts: [], places: [{ round: `${s.r}2`, quote: s.said.act }] };
    const item = { num: 6, line: 'x', ground: 'words of no rule', shown: [], layers: LAYERS };
    const q = lineQuestion({ topic: 't', side: s.side, sideAnswer: 'a', otherSideAnswer: 'b', keystone: 'k', line, item, blocks: [], answered: 'NONE', before: [], verses: [], acts } as never, { kjv: [], original_words: [], lexicon_words: [] } as never);
    const sent = itemDefects(item as never, line as never, { rounds: {}, keystone: 'k', kjvTextByRef: {}, layersOk: true, maxL4: 130, acts });
    for (const page of [JSON.stringify(q), JSON.stringify(sent)]) {
      assert.ok(page.includes(`(${s.p}2): `) && page.includes(s.said.act) && page.includes('DECLARED ACTS.'), page.slice(0, 300));
      assert.equal(page.includes('{{'), false);
    }
  }
}));

test('P335-9: in Round 1 the declared line of the approved link is asked as a marked sentence is, each seat with its own line', () => under(ON, () => {
  for (const s of SEATS) {
    const quote = `${s.said.act}.`;
    const yes = { same_act: { answer: 'YES', words: s.said.act } };
    for (const head of [`2. ${s.p}2: DECLARED ACT:`, `${s.p}2: DECLARED ACT:`]) {
      const line = (reason: string, act = quote) => chain(s, `${head} ${act} Footing: ${reason} [L1] ${s.said.row}; [L2] G1080, to beget.`);
      // Its reason is a row: refused as circular.
      assert.equal(entered(s, line(REASON), quote, yes, 1), 'CLASS1_ANSWER_WORDS_NOT_IN_REASON', head);
      assert.equal(entered(s, line(REASON), `${s.p}2: DECLARED ACT: ${quote}`, yes, 1), 'CLASS1_ANSWER_WORDS_NOT_IN_REASON');
      assert.equal(entered(s, line(REASON), quote, { same_act: { answer: 'NO MARK' } }, 1), 'CLASS1_SAME_ACT_MISSING');
      // Its reason is the answer of that side: entered.
      const own = `${s.said.answer} and nothing else is said.`;
      assert.equal(entered(s, line(own), quote, { ...yes, reason_quoted: { words: own }, kind_of_step: { kind: 'ACT', answer_words: s.said.answer } }, 1), 'ENTERED');
      // Another fact in the same sentence: tested as every other step.
      const more = `${s.said.act}, and the house of David stood by it.`;
      assert.equal(entered(s, line(REASON, more), more, { same_act: { answer: 'NO', words: 'the house of David stood by it' } }, 1), 'ENTERED');
      // The label on a link that was not approved, and the same text in a later round, gain nothing.
      assert.equal(entered(s, chain(s, `${s.p}2: Another claim.`).replace(`${s.p}1: The first claim.`, `${head.replaceAll('2', '1')} ${quote} Footing: ${REASON}`), quote, yes, 1), 'ENTERED');
      assert.equal(entered(s, line(REASON), quote, yes, 3), 'ENTERED');
      // The same words a second time without a mark: the reader says NO MARK, and the step is tested as every other step.
      const twice = `${line(REASON)}\n\n## ACCOUNT\n${REASON} ${quote}`;
      assert.equal(entered(s, twice, quote, { same_act: { answer: 'NO MARK' } }, 1), 'ENTERED');
      assert.equal(markedSentenceOf(quote, line(REASON), { link: `${s.p}2`, words: s.said.act }, true)?.alsoUnmarked, false);
    }
  }
}));
