/**
 * Phase 339: A STEP TAKEN BACK, the page words of the judges, the enforcers, the approvers and the report (Walls 20403 to 20406,
 * 21437, 21438). They are read from the words file; the rule is printed once for each seat whose setting is on. Off: every page as before. On: each page is the old page with OLD replaced by NEW, at each place.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { putBuildsToWork } from '../../../../vercel-dashboard/lib/working_builds.ts';
import {
  acknowledgmentRule,
  findStatementVsGradePartings,
  getEffectivePhase2BadTestimonyRule,
} from '../core/bad_testimony_dashboard.ts';
import { lineQuestion } from '../core/override_approval.ts';
import { getEffectiveIntakePosturePart2, getEffectiveIntakePosturePrompt } from '../core/undecided_presses.ts';
import type { CanonicalChecklist } from '../core/verdict_ledger.ts';
import { noChangeWithStep, stepApproversWords, stepRuleOnFor, withdrawnStepEnabled, withStepWords } from '../core/withdrawn_step.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';
import {
  buildCentralEnforcerMessages,
  buildFinalOversightMessages,
  buildJudgeEnforcerMessages,
  buildPanelPosturePrompt,
  buildPhase2B3RuleText,
  buildPhase2StatementRuleText,
  buildStatementRetryUserPrompt,
  buildVerdictLedgerJudgeMessages,
  formatPhase2ConcedeDefectLine,
} from '../prompts/panel_prompts.ts';

const SETTINGS = ['WITHDRAWN_STEP_DEFENDER_ENABLED', 'WITHDRAWN_STEP_CHALLENGER_ENABLED'];
type On = 'both' | 'DEFENDER' | 'CHALLENGER' | false;
const settingsOf = (on: On): Record<string, string> => Object.fromEntries(SETTINGS.map(k => [k, String(on === 'both' || (on !== false && k.includes(on)))]));
const LIVE: Record<string, string> = {
  BAD_TESTIMONY_DASHBOARD_ENABLED: 'true',
  BAD_TESTIMONY_STATEMENT_ENABLED: 'true',
  BAD_TESTIMONY_ACKNOWLEDGMENT_ENABLED: 'true',
  BAD_TESTIMONY_STATEMENT_HELD_ENABLED: 'true',
  BAD_TESTIMONY_VIOLATIONS_ENABLED: 'true',
  BAD_TESTIMONY_READINGS_ENABLED: 'true',
  BAD_TESTIMONY_CONCEDE_BY_COUNT_ENABLED: 'true',
  BAD_TESTIMONY_DEBATERS_ENTRIES_ENABLED: 'true',
  JUDGES_LAYERS_RULE_ENABLED: 'true',
  KEYSTONE_FROZEN_ENABLED: 'true',
  // The forfeit check on a step taken back has settings and words of its own (phase341).
  STEP_AGAIN_DEFENDER_ENABLED: 'false',
  STEP_AGAIN_CHALLENGER_ENABLED: 'false',
};
/** The settings of the live version, with this one on or off. */
function asLive<T>(on: On, fn: () => T, more: Record<string, string> = {}): T {
  const saved = { ...process.env };
  try {
    putBuildsToWork(process.env);
    Object.assign(process.env, LIVE, settingsOf(on), more);
    return fn();
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
}

const FILE = readFileSync(new URL('./fixtures/withdrawal_words_8d49f5fc.md', import.meta.url), 'utf8');
const quoted = (body: string, head: string): string | null => {
  const m = body.match(new RegExp(`^${head}:\\n((?:>.*\\n?)+)`, 'm'));
  return m ? m[1].trimEnd().split('\n').map(l => l.replace(/^> ?/, '')).join('\n') : null;
};
type Key = number | string;
const ENTRY = new Map<Key, { old: string; neu: string }>(
  FILE.split(/^### /m).slice(1).map(b => [Number(b.match(/^(\d+)\./)![1]) as Key, { old: quoted(b, 'OLD') || '', neu: quoted(b, 'NEW')! }] as const),
);
/** Where the frozen keystone has changed the same line (part C2 of the words file), and its sentence after NO CHANGE. */
ENTRY.set(8, {
  old: 'On a keystone graded "CONCEDED" under the KEYSTONE CONCEDE RULE or the FROZEN KEYSTONE rule the two quotes are given whole.',
  neu: 'On a keystone graded "CONCEDED" under the KEYSTONE CONCEDE RULE or the FROZEN KEYSTONE rule, and on any link graded "CONCEDED" under the WITHDRAWN STEP RULE, the two quotes are given whole.',
});
ENTRY.set(16, {
  old: "CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE, and on a keystone's declared claim sentence CONCEDED;",
  neu: "CHANGED, NARROWED_SPARED or CONCEDED under the KEPT-LIMB RULE or the WITHDRAWN STEP RULE, and on a keystone's declared claim sentence CONCEDED;",
});
ENTRY.set('K7', {
  old: 'A keystone explicitly withdrawn, its declared claim sentence changed, conceded,',
  neu: 'A keystone explicitly withdrawn (itself or a whole step of it; the cure of a bad testimony entry is no such withdrawal, but a cure never reaches the declared claim sentence), its declared claim sentence changed, conceded,',
});
ENTRY.set('NC', {
  old: 'a mark, a capital or a spelling put right.',
  neu: 'a mark, a capital or a spelling put right. NO CHANGE answers this rule only: a step withdrawn under the keystone is judged by the rule on withdrawn steps.',
});
/** Entries 4 to 6: the rule of the words file, whole, once for each seat whose setting is on. */
const seatsOf = (on: On): string[] => (on === 'both' ? ['DEFENDER', 'CHALLENGER'] : on ? [on] : []);
const newOf = (n: Key, on: On): string => {
  const { neu } = ENTRY.get(n)!;
  if (n !== 4 && n !== 5 && n !== 6) return neu;
  const from = neu.indexOf(n === 5 ? 'Enforce the WITHDRAWN' : n === 6 ? '- WITHDRAWN' : 'WITHDRAWN');
  const to = neu.indexOf(n === 5 ? 'Enforce the KEPT-LIMB' : n === 6 ? '- KEPT-LIMB' : 'KEPT-LIMB RULE (both sides)');
  const rule = neu.slice(from, to);
  return neu.slice(0, from) + seatsOf(on).map(s => rule.replace('WITHDRAWN STEP RULE (both sides):', `WITHDRAWN STEP RULE, ON A ${s} LINK:`)).join('') + neu.slice(to);
};
const ON_PAGES: Key[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 16, 18, 19, 20, 21, 22, 28, 29, 30, 'K7', 'NC'];
const count = (t: string, w: string): number => t.split(w).length - 1;

const ROUNDS: Record<string, string> = {
  CR1: '[CR1]\nDECLARED CHAIN:\nD1: Romans 1:3 "made of the seed of David according to the flesh"\nD2: Matthew 1:16 "Joseph the husband of Mary, of whom was born Jesus"',
  DR1: '[DR1]\nDECLARED CHAIN:\nC1: Matthew 1:20 "that which is conceived in her is of the Holy Ghost"',
  CR2: '[CR2]\nPRESSED WITH: Matthew 1:20', DR2: '[DR2]\nPRESSED WITH: Romans 1:3',
  CR3: '[CR3]\nANSWER TO Matthew 1:20: the row names no man.', DR3: '[DR3]\nANSWER TO Romans 1:3: the row names the seed of David.',
  CR4: '[CR4]\nThe close.', DR4: '[DR4]\nThe close.',
};
const CHECKLIST = {
  defender_links: [{ id: 'D1', text: 'seed of David', is_keystone: false }, { id: 'D2', text: 'the husband of Mary', is_keystone: true }],
  challenger_links: [{ id: 'C1', text: 'conceived of the Holy Ghost', is_keystone: true }],
  pressed_verses: [{ id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:20', target_link: 'D1' }],
  collisions: [{ id: 'P1', def_link: 'D1', chal_link: null, verse: 'Matthew 1:20' }],
} as unknown as CanonicalChecklist;
const FLAGS = { statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true, acknowledgmentEnabled: true };
const textOf = (m: unknown): string => (m as Array<{ content: unknown }>).map(x => (typeof x.content === 'string' ? x.content : JSON.stringify(x.content))).join('\n');
const parting = (id: string, side: string): string =>
  findStatementVsGradePartings(
    [{ side, point: 'WEAKEST', round: 'CR3', line: 'x', id, fault: 'CHANGED' }] as never,
    { links: [{ id, side, status: 'STANDS', is_keystone: false }], answer_checks: [], collisions: [] } as never,
  ).map(d => d.reason).join('\n');

const report = (): string => {
  const cp = createInitialCheckpoint({ run_token: 'ODV1-WS', topic: 'T', dpos: 'YES', cpos: 'NO', defender_profile: 'plain', challenger_profile: 'plain', catalog: [] } as never);
  cp.request = { topic: 'T', defender: { seat: 'claude', profile: 'plain' }, challenger: { seat: 'sol', profile: 'plain' } } as never;
  return formatDebateMarkdown(cp);
};

/** Every page: how it is made, and the entries that stand on it. */
const PAGES: Record<string, [() => string, Key[]]> = {
  agreement: [() => buildPanelPosturePrompt(true, true, true, true), [1, 2, 3, 'NC']],
  olderSignedText: [getEffectiveIntakePosturePart2, [1, 2]],
  olderSignedPage: [getEffectiveIntakePosturePrompt, [1, 2]],
  enforcersCopy: [() => textOf(buildJudgeEnforcerMessages(ROUNDS, 'ITEM', null, FLAGS)), [1, 2, 3, 'NC']],
  judge: [() => textOf(buildVerdictLedgerJudgeMessages({ rounds: ROUNDS, judgesLayersRuleEnabled: true } as never, CHECKLIST)), [4, 7, 8, 'NC']],
  centralEnforcer: [() => textOf(buildCentralEnforcerMessages(ROUNDS, CHECKLIST)), [5, 7, 'NC']],
  finalOversight: [
    () => textOf(buildFinalOversightMessages(ROUNDS, [], [], null, { noticeEnabled: true, acknowledgmentEnabled: true, concedeByCountEnabled: true, violationStatementsEnabled: true } as never)),
    [6, 9, 10, 18, 19, 20, 22, 'NC'],
  ],
  acknowledgment: [acknowledgmentRule, [10]],
  statement: [buildPhase2StatementRuleText, [15]],
  statementSentBack: [() => buildStatementRetryUserPrompt([{ side: 'DEFENDER', point: 'WEAKEST', code: 'WITHDRAWN_NON_LOAD_BEARING_LINE', reason: 'r' }] as never), [15]],
  weakestSentBackDefender: [() => parting('D1', 'DEFENDER'), [16]],
  weakestSentBackChallenger: [() => parting('C2', 'CHALLENGER'), [16]],
  badTestimonyRule: [getEffectivePhase2BadTestimonyRule, [22]],
  report: [() => report(), [28, 29, 30, 'K7']],
  concedeJudge: [() => buildPhase2B3RuleText('judge'), [18, 19, 20]],
  concedeEnforcer: [() => buildPhase2B3RuleText('central_enforcer'), [18, 19, 20]],
  concedeSentBack: [() => formatPhase2ConcedeDefectLine({ link_id: 'D2', code: 'MISSING_CONCEDE_ANSWER', reason: 'r' } as never), [18, 19, 20]],
  approversOfACount: [() => countQuestion(), [21]],
};
const countQuestion = (): string =>
  lineQuestion(
    {
      topic: 'T', side: 'DEFENDER', sideAnswer: 'YES', otherSideAnswer: 'NO', keystone: 'K',
      line: { kind: 'COUNT', num: 1, round: 'CR2', places: [{ round: 'CR2', quote: 'q' }], facts: [], cls: 'CLASS 4' },
      item: { num: 1, line: 'q', ground: 'g', shown: [] }, blocks: [], answered: 'NONE', before: [], verses: [],
    } as never,
    { kjv: [], original_words: [], lexicon_words: [] } as never,
  ).system;
/** The live page with the entries put in by hand of the words file. */
const expected = (page: string, entries: Key[], on: On): string =>
  entries.reduce((t, n) => {
    const { old } = ENTRY.get(n)!;
    assert.equal(count(t, old), 1, `entry ${n}`);
    return t.replace(old, () => newOf(n, on));
  }, page);

test('WS-1: the words file is the approved one, whole, and each entry that is served has its page here', () => {
  assert.equal(createHash('md5').update(FILE).digest('hex'), '8d49f5fc4c375300db162a64348f5d66');
  assert.deepEqual(new Set(Object.values(PAGES).flatMap(p => p[1])), new Set(ON_PAGES));
});

for (const [name, [make, entries]] of Object.entries(PAGES)) {
  test(`WS-2: ${name}: with the settings on, the live page with entries ${entries.join(', ')} put in, and no other word changed`, () => {
    const off = asLive(false, make);
    for (const on of ['both', 'DEFENDER', 'CHALLENGER'] as const) assert.equal(asLive(on, make), expected(off, entries, on), on);
  });
}

test('WS-3: a setting reads as off without the debaters’ entries, or without what they stand on; each seat has its own', () => {
  assert.deepEqual((['both', 'DEFENDER', 'CHALLENGER', false] as const).map(on => asLive(on, () => [stepRuleOnFor('DEFENDER'), stepRuleOnFor('CHALLENGER')])), [[true, true], [true, false], [false, true], [false, false]]);
  for (const k of ['BAD_TESTIMONY_DEBATERS_ENTRIES_ENABLED', 'BAD_TESTIMONY_DASHBOARD_ENABLED', 'BAD_TESTIMONY_READINGS_ENABLED', 'BAD_TESTIMONY_CONCEDE_BY_COUNT_ENABLED']) {
    asLive('both', () => assert.equal(withdrawnStepEnabled(), false, k), { [k]: 'false' });
  }
});

test('WS-4: a page whose old line is missing, or stands twice, is not made', () => {
  asLive('both', () => {
    assert.throws(() => withStepWords('no such words', 'a page', 10), /entry 10 at a page: its old words stand 0 times/);
    const { old } = ENTRY.get(10)!;
    assert.throws(() => withStepWords(`${old} ${old}`, 'a page', 10), /stand 2 times/);
    assert.throws(() => noChangeWithStep('no such words'), /stands 0 times/);
  });
  assert.equal(asLive(false, () => withStepWords('no such words', 'a page', 10)), 'no such words');
});

test('WS-5: the approvers read the rule of the seat whose step it is, in the words of the file', () => {
  const words = ENTRY.get(32)!.neu;
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) assert.equal(stepApproversWords(side), words.replace('WITHDRAWN STEP RULE (both sides):', `WITHDRAWN STEP RULE, ON A ${side} LINK:`));
});
