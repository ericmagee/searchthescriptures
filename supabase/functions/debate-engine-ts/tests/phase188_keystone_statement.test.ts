/** The keystone statement on the judges' sheet (Wall 19049 C). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatKeystoneLines, keystoneFaults, keystoneLines, KEYSTONE_STATEMENT } from '../core/keystone_statement.ts';
import { extractCanonicalChecklist, mergeLedgerPreservingEarlierValidGrades, parseJudgeLedgerJson } from '../core/verdict_ledger.ts';
import { buildPhase2JudgeCall2UserPrompt } from '../prompts/panel_prompts.ts';
import { parseAndValidateWaveBjPass1, runWaveBjStep2RetryInFreshStep } from '../orchestrator/stages_panel.ts';

const NAME = 'KEYSTONE_STATEMENT_ENABLED';
// The sheets of this file are whole but for the list: what a link that STANDS says of the grounds is asked in phase352.
Object.assign(process.env, { STANDS_GROUNDS_DEFENDER_ENABLED: '', STANDS_GROUNDS_CHALLENGER_ENABLED: '', GRANT_FOOTING_DEFENDER_ENABLED: '', GRANT_FOOTING_CHALLENGER_ENABLED: '' });
async function on<T>(f: () => T | Promise<T>, value = 'true'): Promise<T> {
  const was = process.env[NAME];
  process.env[NAME] = value;
  try {
    return await f();
  } finally {
    if (was === undefined) delete process.env[NAME];
    else process.env[NAME] = was;
  }
}

const KJV = {
  'Romans 1:3': 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;',
  'Hebrews 7:14': 'For it is evident that our Lord sprang out of Juda; of which tribe Moses spake nothing concerning priesthood.',
  'Luke 1:34': 'Then said Mary unto the angel, How shall this be, seeing I know not a man?',
  'Matthew 1:25': 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
} as const;
type Ref = keyof typeof KJV;
const v = (r: Ref): string => `${r} "${KJV[r]}"`;
const WORDS = { DEFENDER: 'The seed of David is in his flesh, and she had not known a man when she asked.', CHALLENGER: 'She asked it before the birth, and the line of David is kept in the promise.' };
const rounds: Record<string, string> = {
  CR1: `### DECLARED CHAIN\n1. ${v('Romans 1:3')}\n2. He is of the seed of David in his flesh: [L1] ${v('Romans 1:3')} [L3] ${v('Hebrews 7:14')}`,
  DR1: `### DECLARED CHAIN\n1. ${v('Luke 1:34')}\n2. She knew no man: [L1] ${v('Luke 1:34')} [L3] ${v('Matthew 1:25')}`,
  CR2: `I grant that she had not known a man at that hour.\n\n[L1] ${v('Luke 1:34')}`,
  DR2: `I grant that he is of the seed of David.\n\n[L1] ${v('Romans 1:3')}`,
  CR3: `[L1] ${v('Luke 1:34')}\n[L3] ${v('Hebrews 7:14')}\n[L4] ${WORDS.DEFENDER}`,
  DR3: `[L1] ${v('Romans 1:3')}\n[L3] ${v('Matthew 1:25')}\n[L4] ${WORDS.CHALLENGER}`,
  CR4: 'The close.',
  DR4: 'The close.',
};
const checklist = extractCanonicalChecklist(rounds);
const lines = keystoneLines(rounds, checklist);
const SIDES = [['DEFENDER', 'CR', 'DR'], ['CHALLENGER', 'DR', 'CR']] as const;
const of = (side: string) => lines.find(l => l.side === side)!;
const footing = (side: string) =>
  side === 'DEFENDER' ? { l1: v('Luke 1:34'), l2: 'NOT LAID', l3: v('Hebrews 7:14') } : { l1: v('Romans 1:3'), l2: 'NOT LAID', l3: v('Matthew 1:25') };
const list = (side: 'DEFENDER' | 'CHALLENGER'): any[] => [
  ...of(side).verses.map(line => ({ line, words: `[${side === 'DEFENDER' ? 'CR3' : 'DR3'}] "${WORDS[side]}"`, footing: footing(side) })),
  { line: of(side).grants[0].id, words: 'NONE', footing: 'NO FOOTING' },
];

test('both keystones: the verses of the other side\'s own keystone, and the grants of this side', () => {
  assert.deepEqual(lines.map(l => l.side), ['DEFENDER', 'CHALLENGER']);
  assert.deepEqual(of('DEFENDER').verses, ['Luke 1:34', 'Matthew 1:25']);
  assert.deepEqual(of('CHALLENGER').verses, ['Romans 1:3', 'Hebrews 7:14']);
  assert.match(of('DEFENDER').grants[0].sentence, /had not known a man/);
  assert.match(of('CHALLENGER').grants[0].sentence, /seed of David/);
  const text = formatKeystoneLines(lines);
  assert.ok(text.startsWith(`${KEYSTONE_STATEMENT}\n\nKEYSTONE ${of('DEFENDER').id} (DEFENDER): `));
  assert.ok(text.includes(`KEYSTONE ${of('CHALLENGER').id} (CHALLENGER): `));
});

for (const [side, own, other] of SIDES) {
  test(`a keystone that names no verse gives those of the whole chain, never those of a list against the other chain: ${side}`, () => {
    const bare = { ...rounds, [`${other}1`]: `## SUMMARY AGAINST THE DECLARED CHAIN\n1. Genesis 4:1\n\n### DECLARED CHAIN\n1. Isaiah 7:14 and Luke 2:48\n2. So it stands on the chain above.` };
    assert.deepEqual(keystoneLines(bare, extractCanonicalChecklist(bare)).find(l => l.side === side)!.verses, ['Isaiah 7:14', 'Luke 2:48']);
  });

  test(`what code checks: ${side}`, () => {
    const id = of(side).id;
    const run = (keystone_lines: any[] | undefined) => keystoneFaults([{ id, keystone_lines }], [of(side)], rounds).map(f => f.reason);
    assert.deepEqual(run(list(side)), []);
    assert.deepEqual(run(undefined), ['no list is given']);
    assert.deepEqual(run(list(side).slice(1)), ['no entry for this verse']);
    assert.deepEqual(run(list(side).slice(0, 2)), ['no entry for a grant, and NO GRANT is not written']);
    assert.deepEqual(run([...list(side).slice(0, 2), { line: 'NO GRANT', words: '', footing: null }]), []);
    const first = (o: object) => run([{ ...list(side)[0], ...o }, ...list(side).slice(1)]);
    assert.deepEqual(first({ words: 'NONE', footing: null }), []);
    assert.deepEqual(first({ footing: null }), [], 'NO FOOTING is an answer');
    assert.deepEqual(first({ words: `[${own}3] "${WORDS[side].slice(0, 20)} ... ${WORDS[side].slice(-20)}"` }), []);
    assert.match(first({ words: `"${WORDS[side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER']}"` })[0], /do not stand in the rounds of this side/);
    assert.match(first({ footing: { l1: 'NOT LAID', l2: '', l3: footing(side).l3 } })[0], /fewer than two lower layers/);
    assert.match(first({ footing: { ...footing(side), l3: 'Genesis 4:1' } })[0], /Genesis 4:1 was not laid by this side/);
  });
}

test('the list is read only at a keystone and only with the switch; the prompt is the same without it', async () => {
  const raw = JSON.stringify({ links: checklist.defender_links.map(l => ({ id: l.id, side: l.side, status: 'STANDS', keystone_lines: list('DEFENDER') })), answer_checks: [], collisions: [] });
  const read = () => parseJudgeLedgerJson(raw, checklist)!.links.map(l => !!l.keystone_lines);
  assert.deepEqual(await on(read), checklist.defender_links.map(l => !!l.is_keystone));
  assert.deepEqual(await on(read, 'false'), checklist.defender_links.map(() => false));
  const cfg = { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true };
  const plain = buildPhase2JudgeCall2UserPrompt([], cfg);
  const block = formatKeystoneLines(lines);
  const withBlock = buildPhase2JudgeCall2UserPrompt([], { ...cfg, keystoneBlock: block });
  assert.equal(withBlock.replace(`${block}\n\n`, '').replace(`\n${block}`, ''), plain);
});

test('a grade that comes back alone keeps the list, and a list that comes back alone keeps the grade', () => {
  const prior: any = { links: [{ id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true, keystone_lines: list('DEFENDER') }], answer_checks: [], collisions: [] };
  const grade = mergeLedgerPreservingEarlierValidGrades(prior, { links: [{ id: 'D2', side: 'DEFENDER', status: 'UNFOOTED_L4' }], answer_checks: [], collisions: [] } as any)!.links[0];
  assert.deepEqual([grade.status, grade.keystone_lines?.length], ['UNFOOTED_L4', 3]);
  const only = mergeLedgerPreservingEarlierValidGrades({ ...prior, links: [{ ...prior.links[0], keystone_lines: undefined }] }, { links: [{ id: 'D2', side: 'DEFENDER', status: 'UNREADABLE', keystone_lines: list('DEFENDER') }], answer_checks: [], collisions: [] } as any)!.links[0];
  assert.deepEqual([only.status, only.keystone_lines?.length], ['STANDS', 3]);
});

const layers = (a: Ref, b: Ref) => ({ l1: v(a), l2: 'NOT LAID', l3: v(b), links: { l1: 'It states it.', l3: 'It says the same.' }, l4: 'The step stands on the two rows.' });
const sheet = (lists: Array<'DEFENDER' | 'CHALLENGER'>): any => ({
  links: [...checklist.defender_links, ...checklist.challenger_links].map(l => ({
    id: l.id,
    side: l.side,
    ...(l.is_keystone && lists.includes(l.side as 'DEFENDER') ? { keystone_lines: list(l.side as 'DEFENDER') } : {}),
    layers: l.side === 'DEFENDER' ? layers('Romans 1:3', 'Hebrews 7:14') : layers('Luke 1:34', 'Matthew 1:25'),
    status: 'STANDS',
  })),
  answer_checks: checklist.pressed_verses.map(x => ({ id: x.id, side: x.side, verse: x.verse, grade: 'MEETS', layers: layers('Romans 1:3', 'Hebrews 7:14') })),
  collisions: [],
});
async function judge(first: any, back: string | Error) {
  const sent: string[] = [];
  const cfg = { seat: 'sol', fam: 'openai', api_model: 'judge-model' };
  const cp: any = {
    run_token: 't', topic: 'x', rounds, canonical_checklist: checklist, call_costs: [], enforcer_log: [], bad_testimony_dashboard: null,
    request: { panel: { verdict_ledger_enabled: true, judge_statement: { enabled: false } } },
    seats: { judges: [cfg], enforcer: null, reserve: null, alternates: [] },
    verse_sheets: { CR1: Object.entries(KJV).map(([r, text]) => ({ book: r.split(' ')[0], chapter: Number(r.match(/(\d+):/)![1]), verse: Number(r.split(':')[1]), text })) },
  };
  const transports: any = {
    db: { rpc: async () => null, select: async () => [] },
    llm: { call: async (x: any) => { sent.push(x.messages.at(-1).content); if (back instanceof Error) throw back; return { text: back, usage: {}, elapsed_ms: 1, finish_reason: 'stop' }; } },
  };
  const p1: any = await parseAndValidateWaveBjPass1(cp, cfg as any, 'panel', JSON.stringify(first), [{ role: 'user', content: 'x' }], transports, 'PANEL_JUDGING', 'stop');
  const logs = [...p1.logs];
  let outcome = p1.outcome;
  if (outcome.step2_pending_defects?.length) {
    const r = await runWaveBjStep2RetryInFreshStep(cp, [outcome], transports, 'PANEL_JUDGING');
    outcome = r.updatedOutcomes[0];
    logs.push(...r.logs);
  }
  return { sent, outcome, marks: logs.filter((l: any) => l.rule === 'E-KEYSTONE-STATEMENT').map((l: any) => `${l.item}:${l.cure_status}`) };
}
const D = of('DEFENDER').id;
const C = of('CHALLENGER').id;

test('a whole sheet goes nowhere; with the switch off a sheet without the list is whole', async () => {
  const whole = await on(() => judge(sheet(['DEFENDER', 'CHALLENGER']), ''));
  assert.deepEqual([whole.sent.length, whole.outcome.verdict_tag, whole.marks], [0, 'HELD', [`${D}:WHOLE`, `${C}:WHOLE`]]);
  const off = await on(() => judge(sheet([]), ''), 'false');
  assert.deepEqual([off.sent.length, off.outcome.verdict_tag, off.marks], [0, 'HELD', []]);
});

for (const [side] of SIDES) {
  const rest = side === 'DEFENDER' ? 'CHALLENGER' : 'DEFENDER';
  const id = of(side).id;
  test(`a missing list is asked for once, that keystone alone: ${side}`, async () => {
    const link = sheet([side]).links.find((l: any) => l.id === id);
    const r = await on(() => judge(sheet([rest]), JSON.stringify({ links: [link], answer_checks: [], collisions: [] })));
    assert.equal(r.sent.length, 1);
    assert.ok(r.sent[0].includes(`ITEM ${id} `) && !r.sent[0].includes(`ITEM ${of(rest).id} `));
    assert.deepEqual([r.outcome.removed, r.outcome.verdict_tag, r.marks], [false, 'HELD', [`${D}:WHOLE`, `${C}:WHOLE`]]);
  });

  for (const [name, back] of [
    ['fails', new Error('socket hang up')],
    ['is no JSON', 'I have nothing to add.'],
    ['breaks a link without its parts', JSON.stringify({ links: [], answer_checks: [], collisions: [{ id: 'P1', target_side: side, verse: 'Romans 1:3', grade: `${side}_LINK_BROKEN` }] })],
  ] as const) {
    test(`a return that ${name} never takes the vote: ${side}`, async () => {
      const r = await on(() => judge(sheet([rest]), back));
      assert.deepEqual([r.sent.length, r.outcome.removed, r.outcome.verdict_tag], [1, false, 'HELD']);
      assert.equal(r.outcome.verdict_ledger.links.find((l: any) => l.id === id).status, 'STANDS');
      assert.ok(r.marks.includes(`${id}:NOT_WHOLE`));
    });
  }

  test(`beside a fault of form at another link, a return that fails never takes the vote: ${side}`, async () => {
    const s = sheet([rest]);
    const was = process.env.CIRCULAR_GROUND_QUOTED_ENABLED;
    process.env.CIRCULAR_GROUND_QUOTED_ENABLED = 'true';
    const other = s.links.find((l: any) => l.id !== D && l.id !== C);
    other.status = 'UNFOOTED_L4';
    other.reason = 'The step is circular.';
    const r = await on(() => judge(s, new Error('socket hang up')));
    if (was === undefined) delete process.env.CIRCULAR_GROUND_QUOTED_ENABLED;
    else process.env.CIRCULAR_GROUND_QUOTED_ENABLED = was;
    assert.ok(r.sent[0].includes(`ITEM ${other.id} `));
    assert.deepEqual([r.outcome.removed, r.outcome.verdict_ledger.links.find((l: any) => l.id === other.id).status], [false, 'UNFOOTED_L4']);
  });
}

test('on the return a judge may give its keystone another grade with the list', async () => {
  const link = { ...sheet(['DEFENDER']).links.find((l: any) => l.id === D), status: 'CONCEDED' };
  const r = await on(() => judge(sheet(['CHALLENGER']), JSON.stringify({ links: [link], answer_checks: [], collisions: [] })));
  assert.deepEqual([r.outcome.removed, r.outcome.verdict_ledger.links.find((l: any) => l.id === D).status, r.marks], [false, 'CONCEDED', [`${D}:WHOLE`, `${C}:WHOLE`]]);
});
