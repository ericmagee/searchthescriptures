// Shows that seats.mts can fail. It copies two played runs of one Defender build, spoils one thing in the copy of the new version, and reads what seats.mts says of it.
// Usage: node --experimental-strip-types debate_simulator/seats_check.mts <old commit> <new commit, a build for the DEFENDER>      (the runs of miss_one_defender and miss_bare_defender must be there: play them with seats.mts first)
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { engineDir, SIM_ROOT } from './lib/engine.mts';
type Any = any; const [old, now] = process.argv.slice(2); const [a, b] = [old, now].map(c => engineDir(c).sha.slice(0, 9)); const MOVED = 'miss_one_defender', STILL = 'miss_bare_defender';
const say = (d: string, f: (s: Any) => void) => { const p = join(d, 'state.json'), s = JSON.parse(readFileSync(p, 'utf8')); f(s); writeFileSync(p, JSON.stringify(s)); };
const page = (d: string, name: RegExp, f: (t: string) => string) => { const n = readdirSync(join(d, 'pages')).find(x => name.test(x)); if (!n) throw new Error(`no page ${name}`); const p = join(d, 'pages', n); writeFileSync(p, f(readFileSync(p, 'utf8'))); };
const add = (l: string) => (t: string) => `${l}\n${t}`;
const other = (s: Any) => { const t = new Set((s.canonical_checklist.collisions || []).filter((x: Any) => x.target_side === 'CHALLENGER').map((x: Any) => x.id)); return s.panel_judgments[0].verdict_ledger.collisions.find((x: Any) => t.has(x.id)); };
const CASES: [string, string, (d: string) => void, number][] = [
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
  ['a run that was not written', STILL, d => rmSync(join(d, 'state.json')), 1],
];
let wrong = 0;
for (const [what, name, spoil, want] of CASES) {
  const dir = mkdtempSync('/dev/shm/seats-check-'); symlinkSync(join(SIM_ROOT, 'runs', `${name}__${a}`), join(dir, `${name}__${a}`)); const d = join(dir, `${name}__${b}`); cpSync(join(SIM_ROOT, 'runs', `${name}__${b}`), d, { recursive: true });
  spoil(d); const r = spawnSync(process.execPath, ['--experimental-strip-types', '--no-warnings', join(SIM_ROOT, 'seats.mts'), old, now, 'DEFENDER', name, '--have', '--only-read'], { encoding: 'utf8', env: { ...process.env, SEATS_RUNS: dir }, maxBuffer: 1 << 28 }); rmSync(dir, { recursive: true, force: true });
  const ok = r.status === want; if (!ok) wrong++; console.log(`${ok ? 'AS IT SHOULD' : 'WRONG       '} ends ${r.status}, wanted ${want}: ${what}${ok ? '' : `\n${(r.stdout + r.stderr).slice(-700)}`}`);
}
console.log(wrong ? `FAIL: ${wrong} of ${CASES.length}` : `PASS: ${CASES.length} of ${CASES.length}`); process.exitCode = wrong ? 1 : 0;
