/** The circular entry rule, draft 3 (Wall 19393 A, 19411 B): its words on every page, and the ground that names a link. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CIRCULAR_STEP_D5_CLASS1_RULE,
  circularAnswerRule,
  circularClass1Rule,
  classRuleOf,
  getClass2LinkQuestionSystemPrompt,
  getEffectiveOpenEntriesHeader,
  getEffectivePhase2BadTestimonyRule,
  resolveBadTestimonyDashboardConfig,
  resolveBadTestimonyPrompts,
  validateCardsDeterministic,
} from '../core/bad_testimony_dashboard.ts';
import { approverWordsDraft3, CIRCULAR_D3_CLASS2, CIRCULAR_D3_LAST, CIRCULAR_D3_MIDDLE, declaredLinesOf, linksNamedIn, namedLinkGround, reconWordsDraft3 } from '../core/circular_draft3.ts';
import { circularGroundStatementRule, circularReasonLack, statementGroundQuoted } from '../core/circular_ground.ts';
import { OVERRIDE_COUNT_CHECK_PROMPT } from '../core/override_approval.ts';
import { RECON_SHOWN_WORDS } from '../core/recon_shown.ts';
import { getWaveBjL4FootingAndExclusionRule } from '../prompts/panel_prompts.ts';
import type { CanonicalChecklist } from '../core/verdict_ledger.ts';

const D5 = { CIRCULAR_STEP_DRAFT5_ENABLED: 'true', CIRCULAR_THREE_CHECKS_ENABLED: 'false', CIRCULAR_GROUND_QUOTED_ENABLED: 'true' };
const ON = { ...D5, CIRCULAR_RULE_DRAFT3_ENABLED: 'true' };
const OFF = { ...D5, CIRCULAR_RULE_DRAFT3_ENABLED: undefined };
function under<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const prev = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  const set = (v: Record<string, string | undefined>) => {
    for (const [k, x] of Object.entries(v)) x === undefined ? delete process.env[k] : (process.env[k] = x);
  };
  set(vars);
  try {
    return fn();
  } finally {
    set(prev);
  }
}
const OLD_TEST = /\bTEST\b|topic open|topic aside|set aside|taken as given|taking it as given|answer (?:as|is already) settled|link_steps|taking the matter in dispute|needing that side/;
const pages = () => resolveBadTestimonyPrompts(resolveBadTestimonyDashboardConfig({ enabled: true })).prompts;
const READERS = ['step1SystemPrompt', 'backupAuditSystemPrompt', 'adminSendBackSystemPrompt'] as const;
const count = (t: string, w: string) => t.split(w).length - 1;

/** The six made cases of W3 in short: the third link gives its reason by numbers, in words, or by the keystone's number. */
const SEAT = {
  DEFENDER: { r: 'CR1', x: 'D', yes: 'Onesimus carried the letter to Philemon.', third: 'Philemon read the plea with Onesimus standing before him' },
  CHALLENGER: { r: 'DR1', x: 'C', yes: 'Onesimus did not carry the letter to Philemon.', third: 'Philemon had read the plea before he saw Onesimus' },
} as const;
type Side = keyof typeof SEAT;
const SIDES = Object.keys(SEAT) as Side[];
const ROWS = (n: number) =>
  `[L1] Philemon 1:${20 + n}: "Having confidence in thy obedience I wrote unto thee, knowing"\n[L2] grapho (G1125): "a primary verb; to grave, especially to write"\n[L3] Philemon 1:17: "If thou count me therefore a partner, receive him as myself."`;
function round(side: Side, reason: string, mark = (n: number) => `${SEAT[side].x}${n}:`, foot = ''): string {
  const { x, yes, third } = SEAT[side];
  return [
    `DECLARED CHAIN (${side}, answer)`,
    `${mark(1)} Paul sent Onesimus back to Philemon.${foot}`,
    `${mark(2)} Onesimus went on the same journey as Tychicus.${foot}`,
    `${mark(3)} ${third}.${foot}`,
    `${mark(4)} ${yes}${foot}`,
    '',
    `## LINK ${x}3`,
    ROWS(1),
    `[L4] ${reason}, I infer that ${third}.`,
    '',
    `## LINK ${x}4`,
    ROWS(2),
    `[L4] From ${x}1, ${x}2 and ${x}3, I infer that ${yes}`,
  ].join('\n');
}
function entered(side: Side, text: string, ground: string | null) {
  const { r, third } = SEAT[side];
  const quote = text.split('\n').find(l => l.startsWith('[L4]') && l.includes(third))!;
  const card = {
    run: 'T', side, round: r, quote, class: 'CLASS 1', opened_round: r, status_at_close: 'OPEN', curing_quote: null,
    card: {
      l1_verse: 'Philemon 1:21', l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null }, l3_support: 'Philemon 1:17',
      l4_footing: { tagged_l4: true, lower_layers_shown: 3, presupposes_final_answer: true, disputed_ground_used: ground }, establishment: 'made for the test',
    },
    reason: 'made for the test',
  };
  const res = validateCardsDeterministic([card], { [r]: text }, null, { enforceClass1DisputedGround: true });
  return res.kept.length === 1 ? 'KEPT' : res.rejected[0].reject_code;
}

test('CD-1 the words of W3 stand once on the page of each reader, and nothing of the TEST is left there', () =>
  under(ON, () => {
    const p = pages();
    for (const k of READERS) {
      assert.equal(count(p[k], CIRCULAR_D3_MIDDLE), 1, k);
      assert.equal(count(p[k], CIRCULAR_D3_LAST), 1, k);
      assert.ok(p[k].includes('\nNot circular: a step that rests on another link of its side'), k);
    }
    assert.equal(count(p.responseP5Prompt!, CIRCULAR_D3_MIDDLE), 1);
    assert.equal(count(p.responseP5Prompt!, 'disputed_ground_used'), 0, 'the reader of an answer has no such field');
    for (const t of [...READERS.map(k => p[k]), p.responseP5Prompt!, getWaveBjL4FootingAndExclusionRule(), classRuleOf('CLASS 1'), circularGroundStatementRule(), reconWordsDraft3(RECON_SHOWN_WORDS), getEffectivePhase2BadTestimonyRule(), getEffectiveOpenEntriesHeader(), getClass2LinkQuestionSystemPrompt()]) {
      assert.doesNotMatch(t, OLD_TEST);
    }
    assert.equal(count(getWaveBjL4FootingAndExclusionRule(), CIRCULAR_D3_MIDDLE), 1);
    assert.match(getWaveBjL4FootingAndExclusionRule(), /These tests apply to the defender and the challenger alike\./);
    assert.ok(classRuleOf('CLASS 1').includes(CIRCULAR_D3_MIDDLE), 'the approver has the rule by which the line was entered');
  }));

test('CD-2 the first paragraph and "Not circular" stay word for word, and the switch alone changes a page', () => {
  const was = CIRCULAR_STEP_D5_CLASS1_RULE.split('\n');
  const now = under(ON, circularClass1Rule).split('\n');
  assert.equal(now[0], was[0]);
  assert.equal(now.at(-2), was.at(-2));
  assert.equal(under(ON, circularAnswerRule), now.slice(0, -1).join('\n'));
  assert.equal(under(OFF, circularClass1Rule), CIRCULAR_STEP_D5_CLASS1_RULE);
  assert.match(under(OFF, () => pages().step1SystemPrompt), /"link_steps":\[/);
  assert.equal(under({ ...ON, CIRCULAR_STEP_DRAFT5_ENABLED: 'false' }, () => getWaveBjL4FootingAndExclusionRule().includes(CIRCULAR_D3_MIDDLE)), false, 'without draft 5 there is no place for it');
});

test('CD-3 a ground that names a link and copies its declared line is taken, on both sides and in every form of the chain', () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, yes, r } = SEAT[side];
      for (const [mark, foot] of [
        [undefined, ''],
        [(n: number) => `${n}. ${x}${n}:`, ' Footing: the rows of the block.'],
        [(n: number) => `${n}. **${x}${n}:**`, ' ([L1] Philemon 1:12; [L2] anapempo)'],
        [(n: number) => `${n}.`, ''],
      ] as const) {
        const text = round(side, `With ${x}4`, mark, foot);
        for (const g of [`[${r}] With ${x}4: "${yes}"`, `${x}4: ${yes}`, `${x}4 ... ${yes} [${r}]`]) assert.equal(entered(side, text, g), 'KEPT', `${side} ${g}`);
      }
    }
  }));

test('CD-4 one of the two alone, or a link that the block does not name, is refused by its own name', () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, yes } = SEAT[side];
      const text = round(side, `With ${x}4`);
      assert.equal(entered(side, text, `With ${x}4`), 'CLASS1_GROUND_LINK_NAME_ALONE');
      assert.equal(entered(side, text, `${x}4`), 'CLASS1_GROUND_LINK_NAME_ALONE');
      assert.equal(entered(side, text, yes), 'CLASS1_GROUND_LINK_NOT_NAMED');
      assert.equal(entered(side, round(side, `With ${x}1 and ${x}2`), `${x}4: ${yes}`), 'CLASS1_GROUND_LINK_NOT_IN_BLOCK');
      for (const none of [null, '', 'null', 'none', 'n/a', '-', '---']) assert.notEqual(entered(side, text, none), 'KEPT', `${side} ${none}`);
    }
  }));

test('CD-13 "LINK 4" names the link of the side that writes it; a name alone is no ground, whichever side it is of', () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, yes, r } = SEAT[side];
      const [y, them] = side === 'DEFENDER' ? ['C', 'Challenger'] : ['D', 'Defender'];
      for (const said of ['With LINK 4', 'With Link 4', 'With Links 1 to 4', 'With Links 1, 2 and 4', 'With links 3-4']) {
        const text = round(side, said);
        for (const g of [`LINK 4: ${yes}`, `${x}4: ${yes}`, `[${r}] LINK ${x}4: "${yes}"`]) assert.equal(entered(side, text, g), 'KEPT', `${said} | ${g}`);
        assert.equal(entered(side, text, yes), 'CLASS1_GROUND_LINK_NOT_NAMED');
      }
      for (const said of ['With LINK 4', `With ${x}4`]) for (const g of ['LINK 4', 'Links 1 to 4', `${y}4`, `${y}4 and ${y}5`, `the ${them}'s LINK 4`, `LINK ${y}4`]) assert.equal(entered(side, round(side, said), g), 'CLASS1_GROUND_LINK_NAME_ALONE', `${said} | ${g}`);
      for (const said of [`With the ${them}'s LINK 4`, 'With your Link 4', 'With the other side\'s LINK 4', `With LINK 4 of the ${them}`, 'With LINK 2, 4 Esdras 1', 'With LINK 3']) assert.equal(entered(side, round(side, said), `LINK 4: ${yes}`), 'CLASS1_GROUND_LINK_NOT_IN_BLOCK', said);
      // The head of a block that presses the other side's link is no name of a link of its own.
      const pressed = namedLinkGround(`LINK 4: ${yes}`, side, `3. LINK 4: "their words"\n[L4] I infer otherwise.`, new Map([[`${x}4`, `${x}4: ${yes}`]]));
      assert.equal(pressed?.reject_code, 'CLASS1_GROUND_LINK_NOT_IN_BLOCK');
      assert.deepEqual(linksNamedIn('LINK 4, 1 Kings 2:4; LINK 2 and 1 Samuel 1:1; Links 5 to 7', side), [`${x}4`, `${x}2`, `${x}5`, `${x}6`, `${x}7`]);
    }
  }));

test('CD-5 a reason in words is taken as before, with the switch and without it', () => {
  for (const vars of [ON, OFF]) {
    under(vars, () => {
      for (const side of SIDES) {
        const { x, yes } = SEAT[side];
        const said = `With ${x}1 and ${x}2 showing that ${yes.replace(/\.$/, '')}`;
        const text = round(side, said);
        assert.equal(entered(side, text, said), 'KEPT');
        assert.equal(entered(side, text, `showing that ${yes.replace(/\.$/, '')}`), 'KEPT', 'the words of the block itself, though a declared line says them too');
        assert.equal(entered(side, text, 'words that stand nowhere in this round at all'), 'CLASS1_GROUND_OUTSIDE_BLOCK');
      }
    });
  }
});

test('CD-6 "C1 to C3" names the link between, and a declared chain is read to its end only', () => {
  assert.deepEqual(linksNamedIn('With C1 to C3 and CK', 'CHALLENGER').sort(), ['C1', 'C2', 'C3', 'CK']);
  assert.deepEqual(linksNamedIn('With D1\u2013D3', 'DEFENDER').sort(), ['D1', 'D2', 'D3']);
  assert.deepEqual(linksNamedIn('With D1 and D4 against C2', 'DEFENDER'), ['D1', 'D4']);
  for (const side of SIDES) {
    const { x, yes } = SEAT[side];
    const chain = declaredLinesOf([round(side, 'With the rows')], side);
    assert.deepEqual([...chain.keys()], [1, 2, 3, 4].map(n => `${x}${n}`));
    assert.ok(chain.get(`${x}4`)!.endsWith(yes));
  }
  assert.equal(namedLinkGround('', 'DEFENDER', 'With D4', new Map()), null);
});

test('CD-7 a judge that strikes by a named link quotes the name and the declared line', () => {
  const link = (side: Side, n: number) => ({ id: `${SEAT[side].x}${n}`, num: n, side, claim: n === 4 ? SEAT[side].yes : SEAT[side].third, is_keystone: n === 4 });
  const checklist = { defender_links: [3, 4].map(n => link('DEFENDER', n)), challenger_links: [3, 4].map(n => link('CHALLENGER', n)), collisions: [], pressed_verses: [] } as unknown as CanonicalChecklist;
  const links = [...checklist.defender_links, ...checklist.challenger_links];
  for (const side of SIDES) {
    const { x, yes } = SEAT[side];
    // In the first two rounds a Challenger's numbers are his own; from the link round on they are the declared ones.
    const r = side === 'DEFENDER' ? 'CR3' : 'DR3';
    const rounds = { [r]: round(side, `With ${x}4`) };
    const l3 = links.find(l => l.id === `${x}3`)!;
    const ground = `[${r}] With ${x}4: "${yes}"`;
    under(ON, () => {
      assert.equal(statementGroundQuoted({ id: `${x}3`, circular_ground: ground }, rounds, checklist), true, side);
      const first = side === 'DEFENDER' ? 'CR1' : 'DR1';
      assert.equal(statementGroundQuoted({ id: `${x}3`, circular_ground: ground }, { [first]: rounds[r] }, checklist), true, `${side}, first round`);
      assert.equal(circularReasonLack(`CIRCULAR. ${ground}`, rounds, l3, links), null, side);
      assert.equal(statementGroundQuoted({ id: `${x}3`, circular_ground: `[${r}] "${yes}"` }, rounds, checklist), false, 'the line without the name');
      assert.match(circularReasonLack(`CIRCULAR. "${yes}"`, rounds, l3, links)!, /not the words of the reason that are that side's answer$/);
    });
    // A link that the block does not name is no ground of it; a reason in words of the block itself is one.
    const other = { [r]: round(side, `With ${x}1 and ${x}2`) };
    const words = `With ${x}1 and ${x}2 showing that ${yes.replace(/\.$/, '')}`;
    under(ON, () => {
      assert.equal(statementGroundQuoted({ id: `${x}3`, circular_ground: ground }, other, checklist), false, side);
      assert.equal(statementGroundQuoted({ id: `${x}3`, circular_ground: `[${r}] "${words}"` }, { [r]: round(side, words) }, checklist), true, side);
    });
  }
});

test('CD-8 a line entered for its reason is cleared by its reason, on the page of the readers, of both sides and of a side alone', () => {
  for (const link of ['true', 'false']) {
    under({ ...ON, CLASS2_LINK_QUESTION_ENABLED: link }, () => {
      const shared = getEffectivePhase2BadTestimonyRule();
      const reader = pages().responseP5Prompt!;
      for (const t of [shared, reader]) {
        assert.equal(count(t, '; for a circular line, instead, it quotes, from its own rounds before the entry, the reason that it gave for the step, and that reason is a row laid;'), 1);
        assert.equal(count(t, '; for a circular line, instead, it now gives a row as the reason for the step in place of its answer.'), 1);
        assert.equal(count(t, 'and for a marked inference it quotes at least two of the lower layers, shown, with the link from each to the inference'), link === 'true' ? 2 : 0);
      }
      assert.match(reader, /`carries`, where [^:]+, or is to a circular line: how each of the two layers carries the line; for a circular line, which row laid the reason quoted is; or NOT CARRIED\./);
      assert.match(shared, /\n\(1\) is circular: the reason for its step is that side's answer to the topic, and not a row;\n/);
      assert.equal(shared.includes(CIRCULAR_D3_CLASS2), link === 'true');
      assert.equal(count(shared, 'for want of a verse that states it. The link need not stand in a sentence of its own. A line is entered'), link === 'true' ? 1 : 0);
      assert.match(getEffectiveOpenEntriesHeader(), /for a circular line, instead, quote from your round the reason that you gave for the step, where that reason is a row laid: the entry is cleared/);
      for (const t of [shared, reader, getEffectiveOpenEntriesHeader()]) assert.doesNotMatch(t, OLD_TEST);
    });
  }
});

test('CD-9 the old test stays on an approver\'s page for CLASS 2, 3 and 4 alone, and with the switch off every page is the old one', () => {
  const now = under(ON, () => approverWordsDraft3(OVERRIDE_COUNT_CHECK_PROMPT));
  assert.equal(count(now, 'taken as given'), 1);
  assert.match(now, /or, for CLASS 2, 3 and 4, where it holds only with that side's answer to the topic taken as given\./);
  assert.doesNotMatch(now, /\bTEST\b/);
  under(OFF, () => {
    assert.equal(approverWordsDraft3(OVERRIDE_COUNT_CHECK_PROMPT), OVERRIDE_COUNT_CHECK_PROMPT);
    assert.equal(reconWordsDraft3(RECON_SHOWN_WORDS), RECON_SHOWN_WORDS);
    for (const t of [getEffectivePhase2BadTestimonyRule(), getEffectiveOpenEntriesHeader(), pages().responseP5Prompt!]) assert.match(t, /topic set aside/);
  });
});

/** A heading, or a line of the declared chain, over the block in which the same step stands marked. */
const TITLE = { DEFENDER: 'He read it while the bearer stood by', CHALLENGER: 'The reading came before the meeting' } as const;
function doorRound(side: Side, o: { l4?: string; lower?: number; head?: (n: number) => string; sub?: boolean } = {}): string {
  const { x, third, yes } = SEAT[side];
  const head = o.head ?? (n => `## ${x}${n}:`);
  const lower = ['[L1] Philemon 1:12: "Whom I have sent again: thou therefore receive him, that is, mine own bowels:"', '[L2] anapempo (G375): "to send up or back"', '[L3] Colossians 4:9: "With Onesimus, a faithful and beloved brother, who is one of you."'].slice(0, o.lower ?? 3);
  return [
    `${head(3)} ${TITLE[side]}`,
    ...(o.sub ? ['### The reading before him', 'The rows are read together here.', ''] : []),
    ...lower,
    `[L4] ${o.l4 ?? `I infer that ${third}`}.`,
    '',
    `${head(4)} ${yes}`,
    ...lower,
    '[L4] I infer that the plea went with him on the road.',
    '',
    '## DECLARED CHAIN',
    `1. ${x}3: ${TITLE[side]}, as I say. Footing: [L1] Philemon 1:12`,
    `2. ${x}4: ${yes} Footing: [L1] Colossians 4:9`,
  ].join('\n');
}
function door(side: Side, text: string, quote: string, same_step: unknown) {
  const card = {
    run: 'T', side, round: SEAT[side].r, quote, class: 'CLASS 2', opened_round: SEAT[side].r, status_at_close: 'OPEN', curing_quote: null, same_step,
    card: {
      l1_verse: 'NONE_CITED', l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null }, l3_support: 'NONE_CITED',
      l4_footing: { tagged_l4: false, lower_layers_shown: 0, presupposes_final_answer: false, disputed_ground_used: null }, establishment: 'made for the test',
    },
    reason: 'made for the test',
  };
  const res = validateCardsDeterministic([card], { [SEAT[side].r]: text }, null);
  return res.kept.length === 1 ? 'KEPT' : res.rejected[0].reject_code;
}
const SAME = 'CLASS2_SAME_STEP_MARKED_IN_ITS_BLOCK';

test('CD-10 the sentence stands once on the page of each reader, and the field once on the two forms that enter', () =>
  under(ON, () => {
    const p = pages();
    for (const k of READERS) {
      assert.equal(count(p[k], 'is NOT a fault under CLASS 2. The same step named again in a heading or in the declared chain is not a second step. No single verse'), k === 'step1SystemPrompt' ? 1 : count(p[k], 'No single verse need state a conclusion'), k);
      assert.equal(count(p[k], 'The same step named again in a heading'), 1, k);
      assert.equal(count(p[k], '"same_step":'), k === 'backupAuditSystemPrompt' ? 0 : 1, k);
    }
    under(OFF, () => READERS.forEach(k => assert.equal(count(pages()[k], 'same_step'), 0, k)));
  }));

test('CD-11 a heading or a declared line whose step stands marked in its own block is not entered, on both sides', () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, third } = SEAT[side];
      const step = `I infer that ${third}`;
      for (const o of [{}, { sub: true }, { head: (n: number) => `## Link ${n}:` }, { head: (n: number) => `### LINK ${x}${n}:` }, { lower: 2 }]) {
        const text = doorRound(side, o);
        for (const given of [third, step, `"${step}"`, `[L4] ${step}`, `[${SEAT[side].r}] ${third}.`]) assert.equal(door(side, text, TITLE[side], given), SAME, `${side} ${JSON.stringify(o)} ${given}`);
        assert.equal(door(side, text, `${x}3: ${TITLE[side]}, as I say.`, third), SAME, 'the declared line with its number');
      }
    }
  }));

test('CD-12 what is no such step goes on as today: no field, NONE, one lower layer, another block, a longer heading, the switch off', () => {
  for (const side of SIDES) {
    const { third } = SEAT[side];
    const text = doorRound(side);
    under(ON, () => {
      for (const none of [undefined, null, '', 'null', 'none', 'NONE', 'n/a', '-', '---', '[L4]', 'I infer', 7, {}, []]) assert.equal(door(side, text, TITLE[side], none), 'KEPT', `${side} ${JSON.stringify(none)}`);
      assert.equal(door(side, text, TITLE[side], 'words that stand in no block of this round'), 'KEPT');
      assert.equal(door(side, doorRound(side, { lower: 1 }), TITLE[side], third), 'KEPT', 'one lower layer');
      assert.equal(door(side, text, TITLE[side], 'I infer that the plea went with him on the road'), 'KEPT', 'the step of another link');
      assert.equal(door(side, doorRound(side, { l4: 'I infer that he heard of it' }), TITLE[side], TITLE[side]), 'KEPT', 'the words stand in the heading and in no [L4]');
      assert.equal(door(side, `# My case for ${side}\n\n${text}`, `My case for ${side}`, third), 'KEPT', 'the title of the round');
      const prose = `${text}\n\nHe was glad to have him home again.`;
      assert.equal(door(side, prose, 'He was glad to have him home again.', third), 'KEPT', 'a line of prose is neither a heading nor a declared line');
    });
    under(OFF, () => assert.equal(door(side, text, TITLE[side], third), 'KEPT', 'off'));
  }
});

/** The faults of Wall 19528 part B, each on both sides. */
test('CD-14 the link that is named is the link whose line is quoted, also in a block without a heading (BUG-CD3-1)', () =>
  under(ON, () => {
    const claims = (side: Side) => ['Paul sent Onesimus back to Philemon.', 'Onesimus went on the same journey as Tychicus.', `${SEAT[side].third}.`, SEAT[side].yes];
    const link = (side: Side, n: number) => ({ id: `${SEAT[side].x}${n}`, num: n, side, claim: claims(side)[n - 1], is_keystone: n === 4 });
    const all = (side: Side) => [1, 2, 3, 4].map(n => link(side, n));
    const checklist = { defender_links: all('DEFENDER'), challenger_links: all('CHALLENGER'), collisions: [], pressed_verses: [] } as unknown as CanonicalChecklist;
    const links = [...checklist.defender_links, ...checklist.challenger_links];
    for (const side of SIDES) {
      const { x, yes } = SEAT[side];
      const r = side === 'DEFENDER' ? 'CR3' : 'DR3';
      const l3 = links.find(l => l.id === `${x}3`)!;
      const quoted = (text: string, ground: string) => [statementGroundQuoted({ id: `${x}3`, circular_ground: ground }, { [r]: text }, checklist), circularReasonLack(`CIRCULAR. ${ground}`, { [r]: text }, l3, links) === null];
      assert.deepEqual(quoted(round(side, `With ${x}1`), `[${r}] With ${x}1: "${yes}"`), [false, false], `${side}: the block names 1, the line is of 4`);
      assert.deepEqual(quoted(round(side, `With ${x}1`), `[${r}] With ${x}4: "${yes}"`), [false, false], `${side}: 4 is not named in the block`);
      assert.deepEqual(quoted(round(side, `With ${x}1 and ${x}4`), `[${r}] With ${x}1: "${yes}"`), [false, false], `${side}: the name beside the line is another`);
      assert.deepEqual(quoted(round(side, `With ${x}4`), `[${r}] With ${x}4: "${yes}"`), [true, true], side);
      const bare = `With ${x}4, I infer that ${SEAT[side].third}, and this is ${x}3.\n${ROWS(1)}`;
      assert.deepEqual(quoted(bare, `[${r}] With ${x}4: "${yes}"`), [true, true], `${side}: no heading`);
    }
  }));

test('CD-15 a line is no reason for itself: the link of the block, or the charged line, as its own ground (BUG-CD3-2)', () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, yes, r, third } = SEAT[side];
      for (const head of [`## LINK ${x}3`, `### CLAIM ${x}3`, `## PREMISE ${x}3`, `**${x}3.** `, `**3. LINK ${x}3:**`]) {
        const text = round(side, `With ${x}4 beside ${x}3`).replace(`## LINK ${x}3`, head);
        assert.equal(entered(side, text, `[${r}] ${x}3: ${third}.`), 'CLASS1_GROUND_EQUALS_QUOTE', `${side} ${head}`);
        assert.equal(entered(side, text, `[${r}] With ${x}4: ${yes}`), 'KEPT', `${side} ${head}`);
      }
      for (const dash of ['--', '-', '\u2014', '\u2013', ':']) {
        const line = `${x}4 ${dash} ${yes}`;
        const chain = declaredLinesOf([round(side, 'With the rows', n => `${x}${n} ${dash}`)], side);
        assert.equal(namedLinkGround(`[${r}] ${x}4: ${yes}`, side, line, chain, line)?.valid ?? false, false, `${side} ${dash}`);
      }
    }
  }));

test('CD-16 a heading clears only the step of its own link, and no line of prose (BUG-CD3-3 a to c)', () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, third, yes } = SEAT[side];
      const text = doorRound(side);
      const lower = text.split('\n').slice(1, 4).join('\n');
      const chain = (n: number) => `## DECLARED CHAIN\n1. ${x}1: ${TITLE[side]}\n2. ${x}${n}: ${yes}`;
      const wrong = `## LINK ${x}2: How ${x}1 stands with Tychicus\n${lower}\n[L4] I infer that ${third}.\n\n${chain(2)}`;
      assert.equal(door(side, wrong, `${x}1: ${TITLE[side]}`, third), 'KEPT', `${side}: a heading that names the link further on`);
      assert.equal(door(side, wrong.replace(`LINK ${x}2: How ${x}1`, `LINK ${x}1: How ${x}2`), `${x}1: ${TITLE[side]}`, third), SAME, side);
      assert.equal(door(side, wrong.replace(`## LINK ${x}2: How ${x}1 stands`, `### ANSWER: Philemon 1:12 -- ${x}1 -- stands`), `${x}1: ${TITLE[side]}`, third), SAME, `${side}: the block of an answer`);
      for (const above of [`# The case\n\n## MY CHAIN`, `# The case\n\n# PART II, my chain`]) {
        assert.equal(door(side, `${above}\n\n${text.replaceAll('\n## ', '\n### ').replace(/^## /, '### ')}`, above.split('\n').at(-1)!.replace(/^#+ /, ''), third), 'KEPT', `${side}: ${above}`);
      }
      assert.equal(door(side, `${text}\n\n## LINK ${x}5\n${TITLE[side]}, and so it was.`, TITLE[side], third), 'KEPT', `${side}: the words stand in prose too`);
    }
  }));

test('CD-17 the forms that stand in stored rounds are read: a bold head, a step over two lines, a dash, MY DECLARED CHAIN (BUG-CD3-3 d, 4)', () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, third, yes, r } = SEAT[side];
      const [a, b] = [third.slice(0, third.indexOf(' ', 20)), third.slice(third.indexOf(' ', 20) + 1)];
      assert.equal(door(side, doorRound(side, { head: n => `**${x}${n}.` }).replace(TITLE[side], `${TITLE[side]}.**`), TITLE[side], third), SAME, `${side}: bold`);
      assert.equal(door(side, doorRound(side, { l4: `I infer that ${a}\n${b}` }), TITLE[side], third), SAME, `${side}: two lines`);
      for (const dash of ['-', '--', '\u2013', '\u2014']) {
        for (const head of ['DECLARED CHAIN', '## MY DECLARED CHAIN', '## 4. DECLARED CHAIN']) {
          const text = round(side, `With ${x}4`, n => `**${x}${n}** ${dash}`).replace('DECLARED CHAIN', head);
          assert.equal(entered(side, text, `[${r}] With ${x}4: ${yes}`), 'KEPT', `${side} ${dash} ${head}`);
          assert.equal(entered(side, text, `[${r}] With ${x}4 ${dash} ${yes}`), 'KEPT', `${side} ${dash} ${head}`);
        }
      }
      for (const head of ['## PRESSES ON THE DECLARED CHAIN', '## SUMMARY AGAINST THE DECLARED CHAIN']) assert.equal(declaredLinesOf([`${head}\n${x}4: ${yes}`], side).size, 0, head);
    }
  }));

test('CD-18 "Links 1-4", "the defender\'s opening Link 4" and "**3. LINK 4:**" are read as they stand (BUG-CD3-6)', () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, yes, r } = SEAT[side];
      const other = side === 'DEFENDER' ? 'challenger' : 'defender';
      for (const words of ['Links 1-4', 'Links 1\u20134', `${x}1-${x}4`, 'With links 1 to 4']) assert.equal(entered(side, round(side, `With ${x}4`), `[${r}] ${words}`), 'CLASS1_GROUND_LINK_NAME_ALONE', words);
      assert.deepEqual(linksNamedIn('Links 1-4', side), [1, 2, 3, 4].map(n => `${x}${n}`));
      for (const words of [`the ${other}'s opening Link 4`, `The ${other} narrowed Link 4 in this round`, `the ${other}'s own Link 4`]) assert.deepEqual(linksNamedIn(words, side), [], words);
      for (const words of [`I answer the ${other} with Link 4`, `against the ${other}, by Link 4`]) assert.deepEqual(linksNamedIn(words, side), [`${x}4`], words);
      const press = `**3. LINK 4:** "their words on it"\n${ROWS(1)}\n[L4] With the rows, I infer that ${SEAT[side].third}.`;
      const text = `DECLARED CHAIN\n${x}4: ${yes}\n\n${press}`;
      assert.equal(entered(side, text, `[${r}] LINK 4: ${yes}`), 'CLASS1_GROUND_LINK_NOT_IN_BLOCK', side);
    }
  }));

test('CD-19 the two switches that contradict each other stop the build (BUG-CD3-5)', () => {
  assert.throws(() => under({ ...ON, CIRCULAR_THREE_CHECKS_ENABLED: 'true' }, pages), /are both on: only one of them may run/);
  assert.doesNotThrow(() => under({ ...OFF, CIRCULAR_THREE_CHECKS_ENABLED: 'true' }, pages));
});

test('CD-20 a title that closes with its link, and words that stand elsewhere only in a quotation or inside a sentence', () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, third } = SEAT[side];
      const text = doorRound(side);
      for (const tail of [`(footing of ${x}3)`, `(link ${x}3)`, '(link 3)']) {
        const titled = text.replace(`## ${x}3: ${TITLE[side]}`, `## THE READING ${tail}`);
        assert.equal(door(side, titled, `${x}3: ${TITLE[side]}, as I say.`, third), SAME, `${side} ${tail}`);
        assert.equal(door(side, titled, `THE READING ${tail}`, third), SAME, `${side} ${tail}`);
      }
      for (const tail of [`(links ${x}3 and ${x}4)`, `(footing of ${x}4)`, `(beside ${x}3)`]) {
        const titled = text.replace(`## ${x}3: ${TITLE[side]}`, `## THE READING ${tail}`);
        assert.equal(door(side, titled, `${x}3: ${TITLE[side]}, as I say.`, third), 'KEPT', `${side} ${tail}`);
      }
      const other = side === 'DEFENDER' ? 'DR1' : 'CR1';
      assert.equal(door(side, `# The close\nMY OPPONENT GRANTS: [${other}] "${TITLE[side]}."\n\n${text}`, TITLE[side], third), SAME, `${side}: a grant copied`);
      assert.equal(door(side, `# The close\nWe saw that ${TITLE[side][0].toLowerCase()}${TITLE[side].slice(1)}.\n\n${text}`, TITLE[side], third), SAME, `${side}: inside a sentence`);
      assert.equal(door(side, `# The close\n${TITLE[side]}.\n\n${text}`, TITLE[side], third), 'KEPT', `${side}: a sentence of its own`);
      assert.equal(door(side, `${text}\n\n## Closing stamp\n[L4] ${x}3: ${TITLE[side]}. So it stands.`, TITLE[side], third), SAME, `${side}: said again with its own name`);
      assert.equal(door(side, `${text}\n\n## Closing stamp\n[L4] ${x}4: ${TITLE[side]}. So it stands.`, TITLE[side], third), 'KEPT', `${side}: said of another link`);
      const lead = `# ${side} ONE\n${text.split('\n').slice(1, 5).join('\n')}\n\n${text.replace(third, 'nothing more follows from them')}`;
      assert.equal(door(side, lead, `${side} ONE`, third), 'KEPT', `${side}: the title of the round is the heading of no step`);
    }
  }));

test("CD-21 a step that concludes the side's answer from the link that states it is circular, and is entered (W4, Wall 19542)", () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, yes, r } = SEAT[side];
      const text = round(side, `With ${x}4`).replace(SEAT[side].third, yes);
      assert.equal(entered(side, text, `[${r}] With ${x}4: ${yes}`), 'KEPT', side);
      const declared = declaredLinesOf([text], side);
      for (const quote of [`With ${x}4, I infer that ${yes}.`, yes]) {
        assert.deepEqual(namedLinkGround(`[${r}] With ${x}4: ${yes}`, side, `## LINK ${x}3\n[L4] With ${x}4, I infer that ${yes}.`, declared, quote), { valid: true }, `${side}: ${quote}`);
      }
      // The other link named above the step, or a step that states only a part of its line (AG, Wall 19547 B).
      const longer = new Map([[`${x}4`, `${x}4: ${yes} by the word of the rows`]]);
      for (const [above, lines, line] of [[`From ${x}4 we know:`, declared, yes], [`Using ${x}4:`, longer, `${yes} by the word of the rows`]] as const) {
        const block = `## LINK ${x}3\n${above}\n[L4] ${yes}.`;
        assert.deepEqual(namedLinkGround(`[${r}] ${x}4: ${line}`, side, block, lines, `[L4] ${yes}.`), { valid: true }, `${side}: ${above}`);
      }
      // The declared line itself, with its name or without it, is still no reason for itself.
      const chain = `## DECLARED CHAIN\n1. ${x}3: The rows name him.\n2. ${x}4: ${yes}`;
      for (const quote of [`2. ${x}4: ${yes}`, `${x}4: ${yes}`, yes]) {
        assert.equal(namedLinkGround(`[${r}] ${x}4: ${yes}`, side, chain, declared, quote)?.reject_code, 'CLASS1_GROUND_EQUALS_QUOTE', `${side}: ${quote}`);
      }
    }
  }));

test('CD-22 only the declared line is no reason for itself: a step in prose that opens with another link, and a clause of the block, are judged as reasons (AG, Wall 19551)', () =>
  under(ON, () => {
    for (const side of SIDES) {
      const { x, yes, third, r } = SEAT[side];
      const base = round(side, `With ${x}4`);
      const declared = declaredLinesOf([base], side);
      const n = `[${r}] ${x}4: ${yes}`;
      const code = (block: string, quote: string, ground = n) => { const got = namedLinkGround(ground, side, block, declared, quote); return got === null ? null : got.valid ? 'VALID' : got.reject_code; };
      const say = yes.replace(/\.$/, '');
      for (const step of [`${x}4 establishes that ${say}, therefore ${third}.`, `LINK 4 proves ${say}, so ${third}.`, `1. LINK ${x}4 shows ${say}, therefore ${third}.`]) {
        for (const quote of [step, step.replace(/^1\. /, ''), say]) assert.equal(code(`## LINK ${x}3\n${ROWS(1)}\n[L4] ${step}\n${step}`, quote), 'VALID', `${side}: ${step} | ${quote}`);
      }
      // A chain with a bullet before each line, or in a block that opens with its first line.
      for (const mark of ['- ', '\u2022 ', '* ', '2. ', '- **', '']) {
        const line = `${mark}${x}4: ${yes}`;
        for (const top of ['## DECLARED CHAIN\n', '']) {
          const block = `${top}${mark}${x}3: ${third}.\n${line}`;
          for (const quote of [line, `${x}4: ${yes}`, yes]) assert.equal(code(block, quote, `[${r}] LINK ${x}4: ${yes}`), 'CLASS1_GROUND_EQUALS_QUOTE', `${side}: ${block} | ${quote}`);
        }
      }
      // The reason clause of the block, copied, is left to the older check; the line of the block's own link is still none.
      const because = `[L4] Because LINK ${x}3 says ${third}, it follows that the whole household was bound to keep him.`;
      assert.equal(code(`## LINK ${x}3\n${ROWS(1)}\n${because}`, because, `[${r}] LINK ${x}3 says ${third}`), null, side);
      assert.equal(code(`## LINK ${x}3\n${ROWS(1)}\n[L4] I infer that ${third}.`, `[L4] I infer that ${third}.`, `[${r}] ${x}3: ${third}`), 'CLASS1_GROUND_EQUALS_QUOTE', side);
    }
  }));
