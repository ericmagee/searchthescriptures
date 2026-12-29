// Shows that seats.mts can fail. It copies two played runs of one Defender build, spoils one thing in the copy of the new version, and reads what seats.mts says of it.
// Usage: node --experimental-strip-types debate_simulator/seats_check.mts <old commit> <new commit, a build for the DEFENDER>      (the runs of miss_one_defender and miss_bare_defender must be there: play them with seats.mts first)
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { engineDir, SIM_ROOT } from './lib/engine.mts';
type Any = any; const [old, now] = process.argv.slice(2); const [a, b] = [old, now].map(c => engineDir(c).sha.slice(0, 9)); const MOVED = 'miss_one_defender', STILL = 'miss_bare_defender';
const say = (d: string, f: (s: Any) => void) => { const p = join(d, 'state.json'), s = JSON.parse(readFileSync(p, 'utf8')); f(s); writeFileSync(p, JSON.stringify(s)); };
const page = (d: string, name: RegExp, f: (t: string) => string) => { const n = readdirSync(join(d, 'pages')).find(x => name.test(x)); if (!n) throw new Error(`no page ${name}`); const p = join(d, 'pages', n); writeFileSync(p, f(readFileSync(p, 'utf8'))); };
const top = (d: string, l: string) => { const p = join(d, 'transcript.md'); writeFileSync(p, `${l}\n${readFileSync(p, 'utf8')}`); };
const onPage = (d: string, t: string) => writeFileSync(join(d, 'pages', '900_WAVE_BJ_RECONSIDERATION_X.txt'), t);
const onLog = (d: string, item: string, n: string) => say(d, s => { (s.enforcer_log ||= []).push({ rule: 'E-RECON', seat: 'x', item, cure_status: 'REPLIED', cure_reason: `Parsed ${n} replies` }); });
const add = (l: string) => (t: string) => `${l}\n${t}`;
const other = (s: Any) => { const t = new Set((s.canonical_checklist.collisions || []).filter((x: Any) => x.target_side === 'CHALLENGER').map((x: Any) => x.id)); return s.panel_judgments[0].verdict_ledger.collisions.find((x: Any) => t.has(x.id)); };
const CASES: [string, string, (d: string, before: string) => void, number][] = [
  ['the build as it is', MOVED, () => {}, 0], ['the build as it is, where nothing moves', STILL, () => {}, 2],
  ['a collision on a Challenger link opened, no standing moved', MOVED, d => say(d, s => { const x = other(s); x.grade = x.grade === 'UNDERDETERMINED' ? 'STANDS' : 'UNDERDETERMINED'; }), 1],
  ['a Challenger entry of the Dashboard added', MOVED, d => say(d, s => { s.bad_testimony_dashboard.phase2_ledger = [...(s.bad_testimony_dashboard.phase2_ledger || []), { side: 'CHALLENGER', verse: 'X 1:1' }]; }), 1],
  ['a grade of the Central Enforcer on a Challenger link changed', MOVED, d => say(d, s => { const x = s.central_enforcer_ref.items.find((i: Any) => /^C\d/.test(i.id)); x.grade = `${x.grade}_X`; }), 1],
  ["the Challenger's keystone called HELD, the result unmoved", STILL, d => say(d, s => { const o = s.panel_judgments[0].derived_outcome; o.chal_keystone_status = o.chal_keystone_status === 'HELD' ? 'challenged, not broken' : 'HELD'; }), 1],
  ['a page of the Challenger gone', MOVED, d => rmSync(join(d, 'pages', readdirSync(join(d, 'pages')).find(x => /KEYSTONE_CHALLENGER/.test(x))!)), 1],
  ["a sentence on the Challenger's own words, where the Defender moved", MOVED, d => page(d, /PANEL_JUDGING/, add("The challenger's own words are read twice.")), 1],
  ['CHALLENGE SELF-SUPPORTED, where the Defender moved', MOVED, d => page(d, /PANEL_JUDGING/, add('CHALLENGE SELF-SUPPORTED is written only after a second reading.')), 1],
  ['a piece of a sentence on both sides, where the Defender moved', MOVED, d => page(d, /PANEL_JUDGING/, add('Where both sides have 0 broken links: the CHALLENGER LINK stands and the DEFENDER LINK stands; 0 CHALLENGER LINK BROKEN is written.')), 0],
  ['a Challenger sentence beside a sentence on both sides', MOVED, d => page(d, /PANEL_JUDGING/, add('Both sides are read. The Challenger link is read twice.')), 1],
  ['a sentence on CK, where the Defender moved', MOVED, d => page(d, /PANEL_JUDGING/, add('CK is read first.')), 1],
  ['a line of the reply form of both seats', STILL, d => page(d, /PANEL_JUDGING/, add('{"id":"D1","kind":"link","grade":"<STANDS or UNFOOTED>","extra":"<text>"}')), 1],
  ['a sentence that names no seat', STILL, d => page(d, /PANEL_JUDGING/, add('Read the whole record twice.')), 1],
  ['the reason of a collision on a Challenger link reworded, its grade the same', MOVED, d => say(d, s => { const x = other(s); x.reason = `${x.reason} More.`; }), 1],
  ['an entry of an enforcer that names its link in `item_id`', MOVED, d => say(d, s => { s.enforcer_log = [...s.enforcer_log, { item_id: 'C2', grade: 'STANDS' }]; }), 1],
  ['a grade of an alternate judge on a Challenger link', MOVED, d => say(d, s => { const j = JSON.parse(JSON.stringify(s.panel_judgments[0])); s.alt1_judgments = [...(s.alt1_judgments || []), j]; }), 1],
  ['a page more, which speaks of a Challenger link', MOVED, d => writeFileSync(join(d, 'pages', '999_PANEL_JUDGING_RETRY_X.txt'), 'The Challenger link C2 is read a third time.'), 1],
  ['a sentence on a Challenger link said twice', MOVED, d => page(d, /PANEL_JUDGING/, t => { const l = '[L4] C2 stands at close on its laid rows.'; if (!t.includes(l)) throw new Error('no such line'); return t.replace(l, `${l}\n${l}`); }), 1],
  ['two sentences on Challenger links in another order', MOVED, d => page(d, /PANEL_JUDGING/, t => { const [x, y] = ['[L4] C2 stands at close on its laid rows.', '[L4] C4 stands at close on its laid rows.']; if (!t.includes(x) || !t.includes(y)) throw new Error('no such lines'); return t.replace(x, '@@').replace(y, x).replace('@@', y); }), 1],
  ['a line of the reply form with DK and dots', MOVED, d => page(d, /PANEL_JUDGING/, add('{"id":"CK","grade":"...","extra":"..."}')), 0],
  ['Generated inside a sentence on the Challenger', MOVED, d => page(d, /PANEL_JUDGING/, add('A list Generated by code names each Challenger link that is read again in this place.')), 1],
  ['a rule for either side alike that speaks of a Challenger link', MOVED, d => page(d, /PANEL_JUDGING/, add('For either side alike: Challenger link C1 fails automatically.')), 1],
  ['words cut from a sentence on both sides, standing alone elsewhere', MOVED, d => page(d, /PANEL_JUDGING/, add('Where both sides have links: the DEFENDER LINK D1 stands; Challenger link C1 fails automatically.\nChallenger link C1 fails automatically.')), 1],
  ['who holds the burden of proof turned', MOVED, d => { page(d, /PANEL_JUDGING/, add('The Challenger link C1 holds the burden of proof.')); }, 1],
  ['a collision whose side is not said', MOVED, d => say(d, s => { s.panel_judgments[0].verdict_ledger.collisions.push({ id: 'P99', grade: 'STANDS' }); }), 1],
  ['a sentence on a Defender link that also says something of the Challenger, where nothing moved', STILL, d => page(d, /PANEL_JUDGING/, add('On Defender link D1, Challenger fails automatically.')), 1],
  ['the same, where the Defender moved: it stands under LOOK', MOVED, d => page(d, /PANEL_JUDGING/, add('On Defender link D1, Challenger fails automatically.')), 0],
  ['a page more, with an entry of the Challenger that no sheet holds', MOVED, d => writeFileSync(join(d, 'pages', '999_PANEL_JUDGING_RETRY_X.txt'), '{"id":"C1","side":"CHALLENGER","status":"UNFOOTED_L4"}'), 1],
  ["a page more, with a line of the judge's own sheet on a Challenger link", MOVED, d => say(d, s => { const l = s.panel_judgments[0].verdict_ledger.links.find((x: Any) => x.side === 'CHALLENGER'); writeFileSync(join(d, 'pages', '999_PANEL_JUDGING_RETRY_X.txt'), JSON.stringify(l)); }), 0],
  ['the alarm on 0 vs 0 goes, and the miss that the Central Enforcer graded is of the Challenger', STILL, (d, before) => { for (const x of [d, before]) say(x, s => { const v = s.canonical_checklist.pressed_verses.find((p: Any) => p.side === 'CHALLENGER'); s.central_enforcer_ref.items = [...(s.central_enforcer_ref.items || []).filter((i: Any) => i.id !== v.id), { id: v.id, grade: 'MISSES' }]; }); say(d, s => { s.enforcer_log = s.enforcer_log.filter((e: Any) => e.item !== 'RULING-176-ALARM'); }); }, 1],
  ['a collision aimed at a Defender link by the list, graded as a break of a Challenger link', MOVED, d => say(d, s => { const t = new Set(s.canonical_checklist.collisions.filter((x: Any) => x.target_side === 'DEFENDER').map((x: Any) => x.id)); const x = s.panel_judgments[0].verdict_ledger.collisions.find((c: Any) => t.has(c.id)); x.grade = 'CHALLENGER_LINK_BROKEN'; }), 1],
  ["one judge's result moves and the panel's stays: a line on the Challenger's chain that differs in the result alone", MOVED, (d, before) => { say(d, s => { s.panel_judgments[0].derived_outcome.result_word = 'UNDERDETERMINED'; }); top(before, 'CHALLENGER WINS -- CHAL HELD, 1/3 LINKS SUSTAINED'); top(d, 'UNDERDETERMINED -- CHAL HELD, 1/3 LINKS SUSTAINED'); }, 0],
  ["the same line, where no judge's result moves", MOVED, (d, before) => { top(before, 'CHALLENGER WINS -- CHAL HELD, 1/3 LINKS SUSTAINED'); top(d, 'UNDERDETERMINED -- CHAL HELD, 1/3 LINKS SUSTAINED'); }, 1],
  ["one judge's result moves, and the count of the Challenger's chain with it", MOVED, (d, before) => { say(d, s => { s.panel_judgments[0].derived_outcome.result_word = 'UNDERDETERMINED'; }); top(before, 'CHALLENGER WINS -- CHAL HELD, 1/3 LINKS SUSTAINED'); top(d, 'UNDERDETERMINED -- CHAL HELD, 2/3 LINKS SUSTAINED'); }, 1],
  ['the list of broken lines of a sheet takes in the Defender beside the Challenger', MOVED, (d, before) => { top(before, 'RULE: Ruling 185; BROKEN LINES CHALLENGER LINK BROKEN; END'); top(d, 'RULE: Ruling 185; BROKEN LINES DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN; END'); }, 0],
  ['the list of broken lines of a sheet takes in the Challenger beside the Defender', MOVED, (d, before) => { top(before, 'RULE: Ruling 185; BROKEN LINES DEFENDER LINK BROKEN; END'); top(d, 'RULE: Ruling 185; BROKEN LINES DEFENDER LINK BROKEN, CHALLENGER LINK BROKEN; END'); }, 1],
  ['the numbers of the items and blocks of the Challenger on a page, moved up by an item of the Defender before them', MOVED, (d, before) => { onPage(before, '1. ITEM V22 (answer_check -- CHALLENGER Acts 2:30): X\nBLOCK 1, ANSWER (CHALLENGER), [DR3]:'); onPage(d, '1. ITEM P4 (collision): X\nBLOCK 1, ANSWER (DEFENDER), [CR2]:\n2. ITEM V22 (answer_check -- CHALLENGER Acts 2:30): X\nBLOCK 2, ANSWER (CHALLENGER), [DR3]:'); }, 0],
  ['an item of the Challenger more on such a page', MOVED, (d, before) => { onPage(before, '1. ITEM V22 (answer_check -- CHALLENGER Acts 2:30): X'); onPage(d, '1. ITEM V22 (answer_check -- CHALLENGER Acts 2:30): X\n2. ITEM V23 (answer_check -- CHALLENGER Acts 2:31): X'); }, 1],
  ['the reason of the Central Enforcer on a press of the Challenger changes, and it names the Defender', MOVED, (d, before) => { const put = (x: string, r: string): void => say(x, s => { const v = s.canonical_checklist.pressed_verses.find((p: Any) => p.side === 'CHALLENGER'); s.central_enforcer_ref.items.push({ id: v.id, kind: 'answer_check', grade: 'MEETS', reason: r }); }); put(before, 'As the defender says, it is so.'); put(d, 'The defender is right in this.'); }, 1],
  ['the same on a press of the Defender, and it names the Challenger', MOVED, (d, before) => { const put = (x: string, r: string): void => say(x, s => { const v = s.canonical_checklist.pressed_verses.find((p: Any) => p.side === 'DEFENDER'); s.central_enforcer_ref.items.push({ id: v.id, kind: 'answer_check', grade: 'MEETS', reason: r }); }); put(before, 'As the challenger says, it is so.'); put(d, 'The challenger is right in this.'); }, 0],
  ['an entry of the log on items of the Challenger takes in an item of the Defender', MOVED, (d, before) => { onLog(before, 'C1', '13/1'); onLog(d, 'C1,D1', '13/2'); }, 0],
  ['the same, and one item of the Challenger is gone from it', MOVED, (d, before) => { onLog(before, 'C1,C2', '13/2'); onLog(d, 'C1,D1', '13/2'); }, 1],
  ['an entry of the log on the Challenger alone, with another cause', MOVED, (d, before) => { onLog(before, 'C1', '13/1'); onLog(d, 'C1', '13/9'); }, 1],
  ["words of a round that name a Challenger link come with an item of the Defender on a page that returns items", MOVED, (d, before) => { for (const x of [d, before]) say(x, s => { s.rounds.CR4 += '\nYou rest it on C2 (their flesh).'; }); onPage(before, 'X'); onPage(d, '1. ITEM P4 (collision): X\nYou rest it on C2 (their flesh).'); }, 0],
  ['words that no round and no sheet holds, on such a page', MOVED, (d, before) => { onPage(before, 'X'); onPage(d, '1. ITEM P4 (collision): X\nYou rest it on C2 (nowhere said).'); }, 1],
  ['a run that was not written', STILL, d => rmSync(join(d, 'state.json')), 1],
];
let wrong = 0, ran = 0;
const pick = process.env.CHECK_PART?.split("/").map(Number); for (const [what, name, spoil, want] of CASES.filter((_, i) => !pick || i % pick[1] === pick[0])) {
  const dir = mkdtempSync(join(existsSync('/dev/shm') ? '/dev/shm' : tmpdir(), 'seats-check-')); const d0 = join(dir, `${name}__${a}`); if (spoil.length > 1) cpSync(join(SIM_ROOT, 'runs', `${name}__${a}`), d0, { recursive: true }); else symlinkSync(join(SIM_ROOT, 'runs', `${name}__${a}`), d0, 'junction'); const d = join(dir, `${name}__${b}`); cpSync(join(SIM_ROOT, 'runs', `${name}__${b}`), d, { recursive: true });
  ran++; spoil(d, d0); const r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', join(SIM_ROOT, 'seats.mts'), old, now, 'DEFENDER', name, '--have', '--only-read'], { encoding: 'utf8', env: { ...process.env, SEATS_RUNS: dir }, maxBuffer: 1 << 28 }); rmSync(dir, { recursive: true, force: true });
  const ok = r.status === want; if (!ok) wrong++; console.log(`${ok ? 'AS IT SHOULD' : 'WRONG       '} ends ${r.status}, wanted ${want}: ${what}${ok ? '' : `\n${(r.stdout + r.stderr).slice(-700)}`}`);
}
console.log(wrong ? `FAIL: ${wrong} of ${ran}` : `PASS: ${ran} of ${ran}`); process.exitCode = wrong ? 1 : 0;
