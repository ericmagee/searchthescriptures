/** The printed score names a keystone only when it is BROKEN, or NULL: header, Result table, judge line, sheet line and dashboard card, both sides alike. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { formatDebateMarkdown } from '../orchestrator/stages_persist.ts';

const js = fs.readFileSync(path.resolve(import.meta.dirname, '../../../../vercel-dashboard/public/odv1.js'), 'utf8');

const DEFS: Record<string, string> = {
  'KEYSTONE HELD': 'one link failed, the side won, and its keystone was challenged and held.',
  'KEYSTONE NOT CHALLENGED': 'one link failed, the side won, and no listed press reached its keystone.',
  'ONE LINK FAILED': 'one link failed, not the keystone, and the side did not win.',
  'KEYSTONE BROKEN': 'only the keystone failed.',
  'SELF-SUPPORTED': 'no link broken, and no challenge left undecided.',
  COLLAPSED: 'two or more links failed.',
};
type Side = { st: string; ks: string; sust: number; tot: number; fail: number };
const S = (st: string, ks: string, sust: number, tot: number, fail: number): Side => ({ st, ks, sust, tot, fail });
const sheet = (result: string, d: Side, c: Side): string =>
  [
    `RESULT: ${result}`,
    `KEYSTONE: D5 -- ${d.ks}`,
    `CHALLENGER KEYSTONE: C5 -- ${c.ks}`,
    `DEFENSE STANDING: ${d.st}, ${d.sust}/${d.tot} LINKS SUSTAINED: ${DEFS[d.st]} -- ${d.fail} FAILED: D1; 0 LINKS OPEN`,
    `CHALLENGE STANDING: ${c.st}, ${c.sust}/${c.tot} LINKS SUSTAINED: ${DEFS[c.st]} -- ${c.fail} FAILED: C1; 0 LINKS OPEN`,
    `[LEDGER DETAIL -- v0.73.0 | DEF ${d.st} (breaks=${d.fail}, unfooted=0, conceded=0, narrow_cap=0, KS=${d.ks}, links=${d.sust}/${d.tot}) | CHAL ${c.st} (breaks=${c.fail}, unfooted=0, conceded=0, narrow_cap=0, KS=${c.ks}, links=${c.sust}/${c.tot})]`,
  ].join('\n');
const seat = (result: string, d: Side, c: Side): any => ({
  seat: 'sol', pool_seat: 'sol', fam: 'openai', api_model: 'gpt-6.1-sol', model: 'gpt-6.1-sol', role: 'panel',
  raw_text: sheet(result, d, c), verdict_raw: sheet(result, d, c), engine_result_word: result, framework_verdict: result === 'DEFENDER WINS' ? 'HELD' : 'BROKEN',
  defense_standing: d.st, challenge_standing: c.st, conceded_links: d.fail, challenger_conceded_links: c.fail,
  drv_items: [], drv_uncured: 0, removed: false, removed_reason: null, audit_marks: [], conversation_messages: [], finish_reason: 'stop',
});
const transcript = (j: any): string =>
  formatDebateMarkdown({
    run_token: 'ODV1-score', request: { topic: 'T', defender: { engine: 'sonnet', profile: 'oracle' }, challenger: { engine: 'sonnet', profile: 'plain' } },
    rounds: { CR1: 'd', DR1: 'c', CR2: 'd', DR2: 'c', CR3: 'd', DR3: 'c', CR4: 'd', DR4: 'c' },
    panel_judgments: [j], alt1_judgments: [], alt2_judgments: [], alt3_judgments: [], enforcer_log: [],
    grounding_summary: { citations_found: 0, l2_words_checked: 0 },
  } as any);
const score = (md: string): string =>
  md.split('\n').filter(l => /^\| Panel judge|^- Panel judge|^\*\*Result:|^(?:DEFENSE|CHALLENGE) STANDING:/.test(l)).join('\n');
async function card(j: any): Promise<string> {
  const el: any = { innerHTML: '', classList: { add() {}, remove() {} }, style: {} };
  const d = { topic: 'T', judges: [j], defender_engine: 'sonnet', challenger_engine: 'sonnet', defense_standing: j.defense_standing, challenge_standing: j.challenge_standing, outcome: j.engine_result_word, panel_verdict: j.engine_result_word };
  const box: any = { TABS: [['challenger', 'Challenger']], setupCtl() {}, loadTab() {}, cur: 'odv1', clrErr() {}, esc: (s: unknown) => String(s ?? ''), window: {}, console, sheetFail(e: any) { throw e; }, turn: (t: string) => '<div>' + t + '</div>', rpc: async () => d, document: { getElementById: () => el, body: el } };
  vm.runInNewContext(js, box);
  box.odOpen(1);
  await new Promise(r => setTimeout(r, 20));
  const h = String(el.innerHTML);
  const from = h.indexOf('>Judges</div>');
  assert.ok(from > 0, 'the page of the debate was drawn');
  return h.slice(from, h.indexOf('Constructive [CR1]'));
}

const OK = S('SELF-SUPPORTED', 'challenged, not broken', 5, 5, 0);
const DOWN = S('COLLAPSED', 'NOT CHALLENGED', 3, 5, 2);
const CASES: Array<[string, any, RegExp]> = [
  ['the Defender wins with one failed link, keystone held', seat('DEFENDER WINS', S('KEYSTONE HELD', 'HELD', 4, 5, 1), OK), /DEF ONE LINK FAILED, 4\/5 LINKS SUSTAINED \(/],
  ['the Challenger wins with one failed link, keystone held', seat('CHALLENGER WINS', DOWN, S('KEYSTONE HELD', 'HELD', 4, 5, 1)), /CHAL ONE LINK FAILED, 4\/5 LINKS SUSTAINED \(/],
  ['the Defender wins with one failed link, keystone not challenged', seat('DEFENDER WINS', S('KEYSTONE NOT CHALLENGED', 'NOT CHALLENGED', 4, 5, 1), OK), /DEF ONE LINK FAILED, 4\/5 LINKS SUSTAINED \(/],
  ['the Challenger loses with one failed link', seat('DEFENDER WINS', S('SELF-SUPPORTED', 'HELD', 5, 5, 0), S('ONE LINK FAILED', 'challenged, not broken', 4, 5, 1)), /CHAL ONE LINK FAILED, 4\/5 LINKS SUSTAINED \(/],
];
for (const [name, j, want] of CASES) {
  test(`SK-1: no keystone in the score: ${name}`, async () => {
    const md = transcript(j);
    const s = score(md);
    assert.equal((s.match(new RegExp(want, 'g')) || []).length, 2, s);
    assert.ok(!/KEYSTONE|KS=/i.test(s), s);
    assert.match(md, /^(?:DEFENSE|CHALLENGE) STANDING: ONE LINK FAILED, 4\/5 LINKS SUSTAINED -- 1 FAILED:/m);
    assert.ok(md.includes('[LEDGER DETAIL -- v0.73.0 | DEF ' + j.defense_standing), 'the machine line keeps its words');
    const c = await card(j);
    assert.match(c, want);
    assert.ok(!/KEYSTONE|KS=/i.test(c), c);
  });
}

for (const [side, j] of [
  ['DEF', seat('CHALLENGER WINS', S('KEYSTONE BROKEN', 'BROKEN', 4, 5, 1), S('SELF-SUPPORTED', 'HELD', 5, 5, 0))],
  ['CHAL', seat('DEFENDER WINS', S('SELF-SUPPORTED', 'HELD', 5, 5, 0), S('KEYSTONE BROKEN', 'BROKEN', 4, 5, 1))],
] as const) {
  test(`SK-2: a broken keystone is named, and only that side's: ${side}`, async () => {
    const s = score(transcript(j));
    assert.equal((s.match(/KS=BROKEN/g) || []).length, 2, s);
    assert.ok(!/KS=(?!BROKEN)|KEYSTONE HELD|Keystone:\*\* (?!BROKEN)/.test(s), s);
    assert.ok(s.includes(side === 'DEF' ? '**Defense Keystone:** BROKEN' : '**Challenge Keystone:** BROKEN'));
    assert.ok(!s.includes(side === 'DEF' ? '**Challenge Keystone:**' : '**Defense Keystone:**'));
    const c = await card(j);
    assert.match(c, new RegExp(`${side} KEYSTONE BROKEN, 4/5 LINKS SUSTAINED`));
    assert.equal((c.match(/KS=/g) || []).length, 1, c);
  });
}
