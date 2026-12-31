// A reader's reason made of several sentences of one block (BUG-TS93-2, Wall 22195). Free. node --experimental-strip-types --no-warnings reason_cases.mts <commit>
// The stored charge of GLM after Round 3 of 12-31 12:21, on D4 of the plain Defender (refused CLASS1_REASON_NOT_FOUND), goes through the engine's own validator on the stored rounds.
// Each case is played on the Defender, as stored, and on the Challenger, the same debate with the sides changed. `SHOWN` cases have no agreed answer: they are printed and not counted.
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { join } from 'node:path';
import { SIM_ROOT, loadEngine } from './lib/engine.mts';
const commit = process.argv[2]; if (!commit) { console.log('give a commit'); process.exit(1); }
const rec = JSON.parse(gunzipSync(readFileSync(join(SIM_ROOT, 'material/start_2026-12-31_1221.json.gz'))).toString());
const e: any = await loadEngine(commit, { CIRCULAR_THREE_CHECKS_ENABLED: 'true', DECLARED_ACT_ENABLED: 'true', CIRCULAR_DRAFT3_ENABLED: 'true' });
const B = await import(join(e.base, 'core/bad_testimony_dashboard.ts'));
const stored = rec.bad_testimony_dashboard.phase2_readings_by_round.R3.p1_admin_validation.rejected.find((x: any) => x.reject_code === 'CLASS1_REASON_NOT_FOUND').entry;
const M = 'Matthew 1:24 shows Joseph taking her as wife after learning the child is of the Holy Ghost, so he stands in the house as husband to the mother.';
const F = 'Luke 2:48 uses "thy father" from within that household.', A = 'Luke 2:49 answers with "my Father\'s business".', LINE = stored.quote, D3 = 'Luke 1:35 is the angel\'s answer to Mary\'s "How shall this be".';
for (const t of [M, F, A, LINE, D3]) if (rec.rounds.CR1.split(t).length !== 2) throw new Error(`does not stand once in [CR1]: ${t.slice(0, 50)}`);
const N = 'CLASS1_REASON_NOT_FOUND', cases: [string, string, string][] = [
  ['FAULT three sentences, the order of the reader, as stored', stored.circular_checks.reason_quoted.words, 'TAKEN'],
  ['FAULT the same with the round in brackets', `[CR1] ${F} ${A} ${M}`, 'TAKEN'],
  ['FAULT two sentences with one left out between', `[CR1] ${M} ${A}`, 'TAKEN'],
  ['NEAR the order of the round', `[CR1] ${M} ${F} ${A}`, 'TAKEN'],
  ['NEAR one sentence alone', `[CR1] ${M}`, 'TAKEN'],
  ['NEAR the charged line alone', `[CR1] ${LINE}`, 'CLASS1_REASON_IS_THE_LINE'],
  ['NEAR one word changed', `[CR1] ${F.replace('within', 'outside')} ${A} ${M}`, N],
  ['NEAR one sentence is the reader\'s own', `[CR1] The answer is already settled here. ${F} ${M}`, N],
  ['NEAR one sentence stands in another block (D3)', `[CR1] ${F} ${D3} ${M}`, N],
  ['SHOWN the charged line with one sentence, turned round', `[CR1] ${LINE} ${F}`, ''],
  ['SHOWN a piece of three words', '[CR1] from within that', ''],
];
const swap = (s: string) => s.replace(/\b([CD])R([1-4])\b/g, (_, a, n) => `${a === 'C' ? 'D' : 'C'}R${n}`).replace(/\b([CD])([1-9])\b/g, (_, a, n) => `${a === 'C' ? 'D' : 'C'}${n}`);
let bad = 0, counted = 0;
for (const side of ['DEFENDER', 'CHALLENGER']) for (const [name, words, want] of cases) {
  let x = structuredClone(stored), played: any = rec.rounds; x.circular_checks.reason_quoted.words = words;
  if (side === 'CHALLENGER') { played = Object.fromEntries(Object.entries<any>(played).map(([k, v]) => [swap(k), swap(String(v))])); x = JSON.parse(swap(JSON.stringify(x))); x.side = 'CHALLENGER'; }
  const v = B.validateCardsDeterministic([x], played, null, { enforceClass1DisputedGround: true });
  const got = v.kept.length ? 'TAKEN' : v.rejected[0]?.reject_code; const ok = !want || got === want; if (want) { counted++; bad += ok ? 0 : 1; }
  console.log(`${!want ? 'shown       ' : ok ? 'as it should' : 'NOT SO      '} | ${side.padEnd(10)} | ${name.padEnd(58)} | ${got}${ok ? '' : `, should be ${want}`}`);
}
console.log(`${commit.slice(0, 9)}: ${counted - bad} of ${counted} as they should be`); process.exit(bad ? 1 : 0);
