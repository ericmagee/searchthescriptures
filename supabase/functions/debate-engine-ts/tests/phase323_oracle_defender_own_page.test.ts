/**
 * The prompt of the Debate Oracle as Defender is fixed text in its own file. The operator, 12-29-2026, 13:35 CST: "The same
 * goes for defense"; "These prompts should not be changed or generated. They should be copied as is, so that they're the same
 * every fucking debate for the challenger and for the defender."
 * It is the live page of 2026-12-29, the one that won on 2026-12-28 at 19:47 CST. These tests fail when a letter of it changes,
 * when a setting changes a page, or when the two sides share a text again.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { buildInitSystemPrompts, buildRoundUserPrompt } from '../prompts/intake_prompts.ts';
import * as own from '../prompts/oracle_defender_page.ts';
import * as other from '../prompts/oracle_defender_page_other_topics.ts';

const sha = (s: string): string => createHash('sha256').update(s).digest('hex');
const read = (p: string): string => fs.readFileSync(new URL(p, import.meta.url), 'utf8');
const textsOf = (m: object): [string, string][] => Object.entries(m).filter((e): e is [string, string] => typeof e[1] === 'string').sort(([x], [y]) => (x < y ? -1 : 1));
const ROUNDS = ['D1', 'D2', 'D3', 'D4'] as const;
const EXTRAS = { pv: 'PV', cv: 'CV', g1decl: 'GD', g1cl: 'GC', open: 'OP', owb: 'OW', ogrb_d: 'OD', mdg: 'MDG' };
const standing = (defender: 'oracle' | 'plain', more: object = {}) =>
  buildInitSystemPrompts({ topic: 'T', defenderProfile: defender, challengerProfile: defender === 'oracle' ? 'plain' : 'oracle', guardsText: '\n\nGUARDS', conclusionsText: 'RC', tensionsText: 'TT', includeRev49SummaryTag: true, ...more });
const round = (roundKey: string, isOracle = true, more: object = {}): string =>
  buildRoundUserPrompt({ roundKey: roundKey as 'D1', topic: 'T', dpos: 'DP', cpos: 'CP', isOracle, rounds: { CR1: 'c1', CR2: 'c2', CR3: 'c3', DR1: 'd1', DR2: 'd2', DR3: 'd3' }, extras: EXTRAS, ...more });

/** The fixed texts. A test that fails here means: the prompt was changed. Only the operator changes it. */
const FIXED: Record<string, string> = {
  DEFENDER_LAYERS_AT_THE_END: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614',
  DEFENDER_ROUND_1: '6a464a69c9ef7d9a3ed8ea9c0313acad78d95c5b0ce93fd5a80cd6b31640c037',
  DEFENDER_ROUND_2: '7a09dfa5a19f657f9ab419b08d4682f5379570a8fb06cedca0d745b1aca274d8',
  DEFENDER_ROUND_3: 'b6a85aed62dcd023d67afecbcf45c4bf0000e5c8de3227fc58f34134105f9d2b',
  DEFENDER_ROUND_4: '15b5e560e3fb63a3a01958dc2523a917bff20f26cc818199f9cc139699968fec',
  DEFENDER_STANDING_PAGE: '431d0d81631b0708db779f783ea2d21839dfd4b8b27e100668e19b9da26e2971',
};
const FIXED_OTHER_TOPICS: Record<string, string> = {
  DEFENDER_OTHER_LAYERS_AT_THE_END: 'eb6c7bc1bffb88aacb915c4e11a91e3c22915242fe4617ace6f1c2b4650b7614',
  DEFENDER_OTHER_ROUND_1: '6a464a69c9ef7d9a3ed8ea9c0313acad78d95c5b0ce93fd5a80cd6b31640c037',
  DEFENDER_OTHER_ROUND_2: '4de52e7c239ae107128275810ad1b9570fef00d2873fedbeef31f2b6f3b9ce19',
  DEFENDER_OTHER_ROUND_3: '3d720017130b027f32d945f86dacb9d427bef5e72fe71af8b25b80fc7619fed4',
  DEFENDER_OTHER_ROUND_4: 'a976e3e8a0ff5640f0d94e177742133889a5963ea7cbeaf10a3151e2f6d35582',
  DEFENDER_OTHER_STANDING_PAGE: 'ffed91d5415582cecd07d03ad19852a0bf7ea3606350d8b693622deaf2051c1f',
};

test('ODP-1 the prompt is fixed: every text stands letter for letter, and no setting changes a page', () => {
  assert.deepEqual(Object.fromEntries(textsOf(own).map(([n, s]) => [n, sha(s)])), FIXED);
  assert.deepEqual(Object.fromEntries(textsOf(other).map(([n, s]) => [n, sha(s)])), FIXED_OTHER_TOPICS);
  const all = (more: object = {}): string[] => [standing('oracle', more).dsys, ...ROUNDS.map(r => round(r, true, more))];
  const names = [...new Set([...read('../prompts/intake_prompts.ts').matchAll(/\b[A-Z0-9_]+_ENABLED\b/g)].map(m => m[0]).concat('KEYSTONE_FROZEN_ENABLED'))];
  const was = Object.fromEntries(names.map(n => [n, process.env[n]]));
  const put = (n: string, v: string | undefined): void => { if (v === undefined) delete process.env[n]; else process.env[n] = v; };
  try {
    for (const topic of [{}, { isBioFatherTopic: false }]) {
      for (const n of names) put(n, undefined);
      const first = all(topic);
      for (const n of names) put(n, 'true');
      assert.deepEqual(all(topic), first);
      assert.deepEqual(all({ ...topic, includeRev49SummaryTag: false, includeRev50SummaryTag: true }), first);
    }
  } finally { for (const n of names) put(n, was[n]); }
});

test('ODP-2 no text of the Defender stands on a page of the Challenger or of a plain side', () => {
  const others = [standing('oracle').csys, standing('plain').dsys, standing('plain').csys, ...ROUNDS.map(r => round(r, false)), ...['C1', 'C2', 'C3', 'C4'].flatMap(r => [round(r), round(r, false)])];
  for (const [name, text] of [...textsOf(own), ...textsOf(other)].filter(([n]) => /_(?:STANDING_PAGE|ROUND_\d)$/.test(n))) for (const page of others) assert.ok(!page.includes(text), name);
});

test('ODP-3 the files of the Defender import nothing and read no setting, and only intake_prompts.ts reads them', () => {
  for (const f of ['oracle_defender_page', 'oracle_defender_page_other_topics']) {
    const code = read(`../prompts/${f}.ts`).replace(/"(?:[^"\\]|\\.)*"/g, '""');
    assert.ok(!/^\s*(?:import|export \*|export \{)/m.test(code) && !/\b(?:import|require)\s*\(|process|Deno|globalThis/.test(code), f);
    const readers: string[] = [];
    const walk = (dir: string): void => {
      for (const e of fs.readdirSync(new URL(dir, import.meta.url), { withFileTypes: true })) {
        if (e.isDirectory()) { if (!['tests', 'node_modules', 'migrations'].includes(e.name)) walk(`${dir}${e.name}/`); continue; }
        if (e.name.endsWith('.ts') && new RegExp(`from '[^']*/${f}\\.ts'`).test(read(dir + e.name))) readers.push(e.name);
      }
    };
    walk('../');
    assert.deepEqual(readers.sort(), ['intake_prompts.ts', 'prompt_lock.ts'], f); // the lock reads the texts to hold them
  }
});

test('ODP-4 what the debate sets in stands on the page as given, and no name in braces is left', () => {
  const odd = 'a $& b {{TOPIC}} $1';
  assert.ok(round('D3', true, { rounds: { DR2: odd } }).includes(odd));
  for (const isBioFatherTopic of [true, false]) {
    for (const r of ROUNDS) assert.ok(!/\{\{/.test(round(r, true, { isBioFatherTopic })), r);
    assert.ok(!/\{\{/.test(standing('oracle', { isBioFatherTopic }).dsys));
  }
  assert.ok(!round('D3', true, { extras: { ...EXTRAS, pv: 'UNPROVEN -- not a witness (ruling 398)' } }).includes('(ruling 398)'));
});
