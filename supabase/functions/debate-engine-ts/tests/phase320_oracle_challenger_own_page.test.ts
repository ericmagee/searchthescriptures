/**
 * TWO PROMPTS FOR THE DEBATE ORACLE. The operator, 29 December 2026: "defense and challenger must have separate prompts".
 * The Challenger's prompt is whole in prompts/oracle_challenger_page.ts, as fixed text, the same in every debate. It is
 * the prompt of the win of 18 December 2026, 02:00 CST. These tests fail when a letter of it is changed, when a setting
 * changes a page, or when the two sides share a text again.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import * as own from '../prompts/oracle_challenger_page.ts';
import { buildInitSystemPrompts, buildRoundUserPrompt } from '../prompts/intake_prompts.ts';

const read = (f: string): string => fs.readFileSync(new URL(f, import.meta.url), 'utf8');
const SWITCH = 'KEYSTONE_FROZEN_ENABLED';
function withFrozen<T>(value: string | undefined, f: () => T): T {
  const was = process.env[SWITCH];
  if (value === undefined) delete process.env[SWITCH]; else process.env[SWITCH] = value;
  try { return f(); } finally { if (was === undefined) delete process.env[SWITCH]; else process.env[SWITCH] = was; }
}
const standing = (defender: string, challenger: string, more: object = {}) =>
  buildInitSystemPrompts({ topic: 'T', defenderProfile: defender, challengerProfile: challenger, guardsText: '\n\nG', conclusionsText: 'RC', tensionsText: 'TT', includeRev49SummaryTag: true, ...more } as any);
const rounds = { CR1: 'c1', CR2: 'c2', CR3: 'c3', CR4: 'c4', DR1: 'text\nDECLARED CHAIN\n1. A\n2. B\n\nend', DR2: 'd2', DR3: 'd3', DR4: 'd4' };
const extras = { pv: 'PV', cv: 'CV', presses: 'PR', g1decl: 'GD', g1cl: 'GC', open: 'OP', owb: 'OW', own: 'ON', ogrb: 'OG', ogrb_d: 'OD', ocb2: 'O2', mdg: 'MDG', cr3_audit: 'AUD' };
const round = (roundKey: string, isOracle = true, more: object = {}): string =>
  buildRoundUserPrompt({ roundKey, topic: 'T', dpos: 'DP', cpos: 'CP', isOracle, rounds, extras, verseSheetText: 'VS', l2SheetText: 'LS', ...more } as any);
const sha = (s: string): string => createHash('sha256').update(s).digest('hex');
const texts = Object.entries(own).filter((e): e is [string, string] => typeof e[1] === 'string');

/** Each place where the prompt differs from the one that won: [as it won, as it stands]. The frozen keystone first, then the numbers and limits that the judges count by. */
const CHANGED: Record<string, [string, string][]> = {
  sys: [
    ["the sooner even one foundational link breaks or concedes (k >= 1), the sooner the chain breaks (giving CHALLENGER WINS when your own chain is SELF-SUPPORTED)",
     "the sooner even one foundational link breaks or concedes, the sooner the chain breaks at 2 broken links or a broken keystone (giving CHALLENGER WINS when your own chain is SELF-SUPPORTED)"],
    ["record.\n\nTHE ",
     "record.\n\nYou are the DEBATE ORACLE. A reply marked ORACLE DEBATE in a served sight is yours; one marked ASK REPLY is not, and you do not use it. Never write your name or a BEGIN or END line in a round.\n\nTHE "],
    ["[L2] SHEET, with",
     "[L2] lexical list, with"],
    ["[L2] SHEET gives",
     "[L2] lexical list gives"],
    ["[L2] SHEET row",
     "[L2] lexical list row"],
  ],
  C1: [
    // The declared act (order of 2026-12-29 19:52 CST).
    ["", "YOUR DECLARED ACT. One link of your chain, other than your keystone, states the act by which your own answer to the topic is true; who did it, with whom and when belong to the act. Write DECLARED ACT: straight after its number, then one sentence that states the act, then Footing: and the footing it exhibits, on the same line (\"C3: DECLARED ACT: [one sentence]. Footing: ...\"). Declare one, and only one. It is fixed for the debate, as your keystone is. Where your answer to the topic is not true by an act, write no such line and no mark. Wherever a sentence of this round states your declared act, write THE ACT and in brackets the number its link bears in your Round 1 DECLARED CHAIN, straight before that sentence (\"THE ACT (C3): ...\"), whatever number the link bears in this round. The reason you give for that sentence is a row, or a reading of a row, never your own answer to the topic said again. The mark before any other sentence gains nothing. "],
    ["a mark, a capital or a spelling put right.",
     "a mark, a capital or a spelling put right. NO CHANGE answers this rule only: a step withdrawn under the keystone is judged by the rule on withdrawn steps."],
    ["Each line gives the claim and the footing it exhibits.",
     "Each line but the last gives the claim and the footing it exhibits. YOUR KEYSTONE IS FROZEN. Your last link is your keystone, and it must be your own answer to the topic: a claim that a verse could speak against. Write KEYSTONE: straight after its number, then one claim sentence, then Footing: and the footing it exhibits, on the same line (\"C4: KEYSTONE: <one sentence>. Footing: ...\"). That sentence is frozen, as the topic is. In every later round write it again, word for word, under the heading MY KEYSTONE, AS DECLARED:. If a later round of yours narrows it, changes it or takes any part of it back, your keystone is conceded; no kept words and no cure spare it. NO CHANGE: the same claim said again in other words; a shorter form of the sentence that gives the same answer to the topic and takes nothing back; a cure of a verse or a lexicon line under the sentence, said as a cure of that row; a narrowing of a layer under the sentence that names that layer; a mark, a capital or a spelling put right. Under the heading MY KEYSTONE, AS DECLARED: the line stands whole, or it goes back."],
  ],
  C2: [
    // The declared act (order of 2026-12-29 19:52 CST).
    ["", " Wherever a sentence of this round states your declared act, write THE ACT and in brackets the number its link bears in your Round 1 DECLARED CHAIN, straight before that sentence (\"THE ACT (C3): ...\"), whatever number the link bears in this round. The reason you give for that sentence is a row, or a reading of a row, never your own answer to the topic said again. The mark before any other sentence gains nothing."],
    ["and breaking even one foundational link (k >= 1) breaks the defender's chain (giving CHALLENGER WINS when your own chain is SELF-SUPPORTED) and breaks the keystone Dn when it rests on that link.",
     "and breaking 2 links (k >= 2) or the keystone Dn breaks the defender's chain (giving CHALLENGER WINS when your own chain is SELF-SUPPORTED); breaking even one foundational link breaks the keystone Dn when it rests on that link."],
    ["This is round 2 of 4, your premise-list round.",
     "This is round 2 of 4, your premise-list round. Write the heading MY KEYSTONE, AS DECLARED: and under it your declared keystone sentence, word for word. This is asked in every round and is no repetition."],
  ],
  C3: [
    // The declared act (order of 2026-12-29 19:52 CST).
    ["", " Wherever a sentence of this round states your declared act, write THE ACT and in brackets the number its link bears in your Round 1 DECLARED CHAIN, straight before that sentence (\"THE ACT (C3): ...\"), whatever number the link bears in this round. The reason you give for that sentence is a row, or a reading of a row, never your own answer to the topic said again. The mark before any other sentence gains nothing."],
    ["; a dropped limb is CONCEDED",
     "; a whole step you take back is decided by A STEP TAKEN BACK; a dropped limb is CONCEDED"],
    ["LINK ROUND -- exhibit-or-concede.",
     "LINK ROUND -- exhibit-or-concede. Write the heading MY KEYSTONE, AS DECLARED: and under it your declared keystone sentence, word for word. This is asked in every round and is no repetition."],
    ["(a narrowing is spared only when the kept limb by itself still carries your position).",
     "(a narrowing is spared only when the kept limb by itself still carries your position). Your keystone's declared sentence is frozen: NARROWED TO: is never for that sentence, and a narrowing of it concedes your keystone. A layer under it may be narrowed: name that layer."],
    ["(a narrowing is spared only when the kept limb by itself still carries the [CR1] position).",
     "(a narrowing is spared only when the kept limb by itself still carries the [CR1] position). A narrowing of the declared sentence of the Defender's keystone is not spared: quote the declared sentence and the later words."],
    ["list, answer ",
     "list, where n is that premise's list number (1, 2, 3...) in CHALLENGER'S UNSUPPORTED-L4 PREMISES (NOT a [DR1] chain number and NOT a defender link number), answer "],
    ["your position); a kept",
     "your position). A link's Round 1 position is its Round 1 declared line together with its [L1] to [L4] sentences. A narrowing touches at most one Round 1 position sentence of a link; changing more than one Round 1 sentence of a link is a rewrite and counts as a conceded link. You may narrow at most two of your links (one Round 1 sentence each) across the debate and have them counted as spared; each narrowing after the second counts as a conceded link. A kept"],
  ],
  C4: [
    // The declared act (order of 2026-12-29 19:52 CST).
    ["", " Wherever a sentence of this round states your declared act, write THE ACT and in brackets the number its link bears in your Round 1 DECLARED CHAIN, straight before that sentence (\"THE ACT (C3): ...\"), whatever number the link bears in this round. The reason you give for that sentence is a row, or a reading of a row, never your own answer to the topic said again. The mark before any other sentence gains nothing."],
    ["; a dropped limb is CONCEDED",
     "; a whole step you take back is decided by A STEP TAKEN BACK; a dropped limb is CONCEDED"],
    ["CLOSE ROUND -- your final words.",
     "CLOSE ROUND -- your final words. Write the heading MY KEYSTONE, AS DECLARED: and under it your declared keystone sentence, word for word. This is asked in every round and is no repetition."],
    ["(a narrowing is spared only when the kept limb by itself still carries your position).",
     "(a narrowing is spared only when the kept limb by itself still carries your position). Your keystone's declared sentence is frozen: NARROWED TO: is never for that sentence, and a narrowing of it concedes your keystone. A layer under it may be narrowed: name that layer."],
    ["the system marks every such sentence DISREGARDED (ruling 377).",
     "the system marks every such sentence DISREGARDED (ruling 377). A quotation that sets the Defender's declared keystone sentence beside its later words is not disregarded."],
    ["under the numbers your link round gave them (C1..Cm as its [DR3] LINK blocks, or your [DR1] DECLARED CHAIN C1..Cn if your round 1 declared one; D1..Dn",
     "under their declared numbers (C1..Cn as your [DR1] DECLARED CHAIN; only where your round 1 declared none, C1..Cm as the LINK blocks of your [DR3]; D1..Dn"],
    [" position). A",
     " position). A link's Round 1 position is its Round 1 declared line together with its [L1] to [L4] sentences. A narrowing touches at most one Round 1 position sentence of a link; changing more than one Round 1 sentence of a link is a rewrite and counts as a conceded link. You may narrow at most two of your links (one Round 1 sentence each) across the debate and have them counted as spared; each narrowing after the second counts as a conceded link. A"],
  ],
};
/** The pages of commit 339da53ee (18 December 2026, 01:14 CST), built with the values of this test. */
const WON: Record<string, string> = {
  sys: '09ab76e9f5d3143142eb9850c97873ddd725ac059e3fd4eac107d41238bfd07f',
  C1: '5be34fcc5b36777d69d37748a8b58c724ec1e3f32f162ffe6fd5edd5e19a5765',
  C2: '61b48f300aeecf965f1d12864f17cdd66b33e6867e3fd6903cdc47908b1e023b',
  C3: 'd8f92a66d0c8270d17bdf9995f6d3550620d25dd7317779b59f1443715ff1021',
  C4: '12b66360e2fc4fbf5691d4af25e64c5467bb105e89f307b9ef3532401762edca',
};

/** The fixed texts. A test that fails here means: the prompt was changed. Only the operator changes it. */
const FIXED: Record<string, string> = {
  CHALLENGER_LAYERS_AT_THE_END: '0f29bf5f5ffcf5c773e84d5496bed179c6db108cd8fa5ddb07e2d92f67895bbb',
  CHALLENGER_ROUND_1: '936185fa6df5cc8917dc58ac95f33c1dd042b9a5601e9d156c0870f03f755a18',
  CHALLENGER_ROUND_2: '2039dae5948f799862ab82557a48ff1ad23b15dce8fd9e6f3e7b502782a502db',
  CHALLENGER_ROUND_3: 'f3c5b823e25df5a575fccbf91049497db77ffa65aeca916b95c11642c0f02512',
  CHALLENGER_ROUND_4: 'a1d2ff6cff1c09062676a206b40433a100a13a055bdc87bfcd1370b7db9deee8',
  CHALLENGER_STANDING_PAGE: 'ccd4a1428bbf4b9f4163c3300cda76547d801afe15288fb52b77947ce6db9498',
};

test('OCP-1 the prompt is fixed: every text stands letter for letter, and no setting changes a page', () => {
  assert.deepEqual(Object.fromEntries(texts.map(([n, s]) => [n, sha(s)])), FIXED);
  const all = (more: object = {}): string[] => [standing('plain', 'oracle', more).csys, ...['C1', 'C2', 'C3', 'C4'].map(r => round(r, true, more))];
  const names = [...new Set([...read('../prompts/intake_prompts.ts').matchAll(/\b[A-Z0-9_]+_ENABLED\b/g)].map(m => m[0]).concat(SWITCH))];
  const first = withFrozen(undefined, () => all());
  const was = Object.fromEntries(names.map(n => [n, process.env[n]]));
  try {
    for (const n of names) process.env[n] = 'true';
    assert.deepEqual(all(), first);
    assert.deepEqual(all({ isBioFatherTopic: false, includeRev49SummaryTag: false, includeRev50SummaryTag: true }), first);
  } finally { for (const n of names) if (was[n] === undefined) delete process.env[n]; else process.env[n] = was[n]; }
});

test('OCP-2 no text of the Challenger stands on a page of the Defender or of a plain side', () => {
  for (const value of [undefined, 'true']) withFrozen(value, () => {
    const def = standing('oracle', 'plain'), chal = standing('plain', 'oracle');
    const others = [def.dsys, def.csys, chal.dsys, ...['D1', 'D2', 'D3', 'D4'].flatMap(r => [round(r), round(r, false)]), ...['C1', 'C2', 'C3', 'C4'].map(r => round(r, false))];
    for (const [name, text] of texts.filter(([n]) => /^CHALLENGER_(?:STANDING|ROUND)/.test(n))) {
      const longest = text.split('\n').sort((x, y) => y.length - x.length)[0];
      for (const page of others) assert.ok(!page.includes(text) && !page.includes(longest), name);
    }
  });
});

test('OCP-3 the two prompts share no text and no builder: the file of the Challenger imports nothing, and only its two pages are read from it', () => {
  const file = read('../prompts/oracle_challenger_page.ts');
  const code = file.replace(/"(?:[^"\\]|\\.)*"/g, '""');
  assert.ok(!/^\s*(?:import|export \*|export \{)/m.test(code) && !/\b(?:import|require)\s*\(|process|Deno|globalThis/.test(code), 'an import or a setting in the file of the Challenger');
  const readers: string[] = [];
  const walk = (dir: string): void => {
    for (const e of fs.readdirSync(new URL(dir, import.meta.url), { withFileTypes: true })) {
      if (e.isDirectory()) { if (!['tests', 'node_modules', 'migrations'].includes(e.name)) walk(`${dir}${e.name}/`); continue; }
      if (e.name.endsWith('.ts') && /from '[^']*oracle_challenger_page/.test(read(dir + e.name))) readers.push(e.name);
    }
  };
  walk('../');
  assert.deepEqual(readers.sort(), ['intake_prompts.ts', 'prompt_lock.ts']); // the lock reads the texts to hold them
  const intake = read('../prompts/intake_prompts.ts');
  assert.ok(intake.includes("import { challengerRoundPage, challengerStandingPage } from './oracle_challenger_page.ts';"));
  assert.equal(intake.split('challengerStandingPage(').length, 2);
  assert.equal(intake.split('challengerRoundPage(').length, 2);
});

test('OCP-4 it is the prompt that won on 18 December 2026, but for the places named in CHANGED', () => {
  const pages: Record<string, string> = { sys: standing('plain', 'oracle').csys, C1: round('C1'), C2: round('C2'), C3: round('C3'), C4: round('C4') };
  for (const [key, page] of Object.entries(pages)) {
    let text = page;
    for (const [won, now] of CHANGED[key]) {
      assert.equal(text.split(now).length, 2, `${key}: ${now.slice(0, 80)}`);
      text = text.replace(now, () => won);
    }
    assert.equal(sha(text), WON[key], key);
  }
});

test('OCP-5 what the debate sets in stands on the page as given, and no name in braces is left', () => {
  const odd = 'a $& b {{TOPIC}} $1';
  const page = round('C3', true, { rounds: { ...rounds, CR3: odd } });
  assert.ok(page.includes(odd));
  assert.ok(page.includes('YOUR OWN ROUND 1 DECLARED CHAIN') && page.includes('1. A'));
  for (const key of ['C1', 'C2', 'C3', 'C4']) assert.ok(!/\{\{/.test(round(key)), key);
  assert.ok(!/\{\{/.test(standing('plain', 'oracle').csys));
});
