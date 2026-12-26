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
        assert.equal(count(t, 'and for a marked inference the layers quoted, two or more together, lead to it'), link === 'true' ? 2 : 0);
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
