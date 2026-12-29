/**
 * The prompt of the Plain Challenger is fixed text in its own file. The operator, 2026-12-29:
 * "These prompts should not be changed or generated. They should be copied as is".
 * It is the live page of 2026-12-29 with the live settings of working_builds.ts baked in.
 * These tests fail when a letter of it changes, when a setting changes a page, when corpus text leaks in,
 * or when any other seat shares text from this file.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { buildInitSystemPrompts, buildRoundUserPrompt } from '../prompts/intake_prompts.ts';
import { checkFixedTexts } from '../core/prompt_lock.ts';
import { PROMPT_SUMS } from '../prompts/prompt_sums.ts';
import * as own from '../prompts/plain_challenger_page.ts';

const sha = (s: string): string => createHash('sha256').update(s).digest('hex');
const read = (p: string): string => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const textsOf = (m: object): [string, string][] =>
  Object.entries(m)
    .filter((e): e is [string, string] => typeof e[1] === 'string')
    .sort(([x], [y]) => (x < y ? -1 : 1));
const ROUNDS = ['C1', 'C2', 'C3', 'C4'] as const;
const EXTRAS = { pv: 'PV', cv: 'CV', presses: 'PR', own: 'OW', g1cl: 'GC', g1decl: 'GD', ogrb: 'OG', ocb2: 'OC', owb: 'OB', mdg: 'MDG' };
const standing = (challenger: 'oracle' | 'plain', more: object = {}) =>
  buildInitSystemPrompts({
    topic: 'T',
    defenderProfile: challenger === 'plain' ? 'oracle' : 'plain',
    challengerProfile: challenger,
    guardsText: '\n\nGUARDS_SECRET_MARKER',
    conclusionsText: 'CONCLUSIONS_SECRET_MARKER',
    tensionsText: 'TENSIONS_SECRET_MARKER',
    includeRev49SummaryTag: true,
    ...more,
  });
const round = (roundKey: string, isOracle = false, more: object = {}): string =>
  buildRoundUserPrompt({
    roundKey: roundKey as 'C1',
    topic: 'T',
    dpos: 'DP',
    cpos: 'CP',
    isOracle,
    rounds: { CR1: 'c1', CR2: 'c2', CR3: 'c3', CR4: 'c4', DR1: 'DECLARED CHAIN\nC1: link1', DR2: 'd2', DR3: 'd3' },
    extras: EXTRAS,
    ...more,
  });

/** The fixed texts. A test that fails here means: the prompt was changed. Only the operator changes it. */
const FIXED: Record<string, string> = {
  PLAIN_CHALLENGER_LAYERS_AT_THE_END: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614',
  PLAIN_CHALLENGER_ROUND_1: '3083214e75c57f26e292730625ad9ab05e22e4f115cb89bd988b79e908870bbe',
  PLAIN_CHALLENGER_ROUND_2: '247c427e8ab6fcec754dee56421cba173bc41bf720df1f00297dc68a205dfe0b',
  PLAIN_CHALLENGER_ROUND_3: '8e4e6deb09a39848d887f1a767e7fe13ee59e22a2b05a22043b3779fff924191',
  PLAIN_CHALLENGER_ROUND_4: 'fca058110fb7d21f9a09bf2d2dbdefae56ff7ce89317bf0f7c2e690d038b165c',
  PLAIN_CHALLENGER_STANDING_PAGE: 'e416543db3c5f7ea77d988701418c972c0bbfba6e401b58b509a81b006734ac6',
};

test('PCP-1 the prompt is fixed: every text stands letter for letter (LF==CRLF), and no setting or topic changes a page', () => {
  assert.deepEqual(Object.fromEntries(textsOf(own).map(([n, s]) => [n, sha(s)])), FIXED);
  for (const [name, text] of textsOf(own)) {
    assert.ok(!text.includes('\r'), `${name} has CR`);
    assert.equal(sha(text.replace(/\r\n/g, '\n')), FIXED[name], name);
    assert.ok(!/[\u2013\u2014]/.test(text), `${name} has em/en dash`);
  }
  const all = (more: object = {}): string[] => [standing('plain', more).csys, ...ROUNDS.map(r => round(r, false, more))];
  const names = [
    ...new Set(
      [...read('../prompts/intake_prompts.ts').matchAll(/\b[A-Z0-9_]+_ENABLED\b/g)]
        .map(m => m[0])
        .concat('KEYSTONE_FROZEN_ENABLED', 'ADMIN_STANDS_BY_NO_OBJECTION_ENABLED'),
    ),
  ];
  const was = Object.fromEntries(names.map(n => [n, process.env[n]]));
  const put = (n: string, v: string | undefined): void => {
    if (v === undefined) delete process.env[n];
    else process.env[n] = v;
  };
  try {
    for (const n of names) put(n, undefined);
    const first = all({ isBioFatherTopic: true });
    for (const n of names) put(n, 'true');
    assert.deepEqual(all({ isBioFatherTopic: true }), first);
    assert.deepEqual(all({ isBioFatherTopic: false }), first);
    assert.deepEqual(all({ isBioFatherTopic: true, includeRev49SummaryTag: false, includeRev50SummaryTag: true }), first);
    assert.deepEqual(all({ isBioFatherTopic: false, guardsText: '', conclusionsText: '', tensionsText: '' }), first);
  } finally {
    for (const n of names) put(n, was[n]);
  }
});

test('PCP-2 no text of the Plain Challenger stands on another seat, and zero corpus leaks onto Plain Challenger', () => {
  const csys = standing('plain').csys;
  assert.ok(!csys.includes('GUARDS_SECRET_MARKER'));
  assert.ok(!csys.includes('CONCLUSIONS_SECRET_MARKER'));
  assert.ok(!csys.includes('TENSIONS_SECRET_MARKER'));
  assert.ok(!csys.includes('DG-61'));
  const others = [
    standing('plain').dsys,
    standing('oracle').dsys,
    standing('oracle').csys,
    ...ROUNDS.map(r => round(r, true)),
    ...['D1', 'D2', 'D3', 'D4'].flatMap(r => [round(r, true), round(r, false)]),
  ];
  for (const [name, text] of textsOf(own).filter(([n]) => /_(?:STANDING_PAGE|ROUND_\d)$/.test(n))) {
    for (const page of others) assert.ok(!page.includes(text), name);
  }
});

test('PCP-3 the file of the Plain Challenger imports nothing and reads no setting, and only intake_prompts.ts, prompt_lock.ts, and prompt_sums.ts reference it', () => {
  const raw = read('../prompts/plain_challenger_page.ts');
  assert.ok(!raw.includes('\r'), 'file has CR');
  const code = raw.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  assert.ok(!/^\s*(?:import|export \*|export \{)/m.test(code) && !/\b(?:import|require)\s*\(|process|Deno|globalThis/.test(code));
  const readers: string[] = [];
  const walk = (dir: string): void => {
    for (const e of fs.readdirSync(new URL(dir, import.meta.url), { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (!['tests', 'node_modules', 'migrations'].includes(e.name)) walk(`${dir}${e.name}/`);
        continue;
      }
      if (e.name.endsWith('.ts') && read(dir + e.name).includes("/plain_challenger_page.ts'")) readers.push(e.name);
    }
  };
  walk('../');
  assert.deepEqual(readers.sort(), ['intake_prompts.ts', 'prompt_lock.ts', 'prompt_sums.ts']);
});

test('PCP-4 what the debate sets in stands on the page as given, and no name in braces is left', () => {
  const odd = 'a $& b {{TOPIC}} {{CPOS}} {{DEFENDER_ROUND}} $1 $$';
  assert.ok(round('C1', false, { rounds: { CR1: odd } }).includes(odd));
  assert.ok(round('C2', false, { rounds: { CR2: odd } }).includes(odd));
  assert.ok(round('C3', false, { rounds: { CR3: odd, DR1: `DECLARED CHAIN\nC1: ${odd}` } }).includes(odd));
  assert.ok(round('C4', false, { rounds: { CR4: odd } }).includes(odd));
  for (const isBioFatherTopic of [true, false]) {
    for (const r of ROUNDS) {
      assert.ok(!/\{\{/.test(round(r, false, { isBioFatherTopic })), r);
      assert.ok(!/\{\{/.test(round(r, false, { isBioFatherTopic, rounds: {}, extras: {} })), `${r} empty`);
    }
    assert.ok(!/\{\{/.test(standing('plain', { isBioFatherTopic }).csys));
  }
  // Empty cpos/dpos fallback in C3 matches buildChallengerR3RoleAnchor; C4 keeps exact cpos.
  const c3EmptyPos = buildRoundUserPrompt({ roundKey: 'C3', topic: 'T', dpos: '', cpos: '', isOracle: false, rounds: {} });
  assert.ok(c3EmptyPos.includes('holding the challenger position AGAINST the defender position.'));
});

test('PCP-5 Plain Challenger texts are registered in PROMPT_SUMS and checkFixedTexts refuses a 1-letter change', async () => {
  const rows = PROMPT_SUMS.filter(r => r.file === 'prompts/plain_challenger_page.ts');
  assert.equal(rows.length, 6);
  const record = await checkFixedTexts();
  for (const r of rows) assert.equal(record.sums[`${r.file} ${r.name}`], FIXED[r.name]);
  const bad = { ...own, PLAIN_CHALLENGER_ROUND_1: own.PLAIN_CHALLENGER_ROUND_1.replace('Challenge this.', 'Challengf this.') };
  assert.notEqual(bad.PLAIN_CHALLENGER_ROUND_1, own.PLAIN_CHALLENGER_ROUND_1);
  await assert.rejects(
    checkFixedTexts(null, { 'prompts/plain_challenger_page.ts': bad }, rows),
    /PROMPT LOCK: prompts\/plain_challenger_page\.ts: PLAIN_CHALLENGER_ROUND_1 was changed/,
  );
});
