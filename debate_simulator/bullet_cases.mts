// A reader's reason that stands in the round as a list. Free. node --experimental-strip-types --no-warnings bullet_cases.mts <commit>
// The stored charge of GLM after Round 3 of 12-30 07:12 (refused CLASS1_REASON_NOT_FOUND) goes through the engine's own validator on the stored rounds.
// Each case is played on the Defender, as stored, and on the Challenger, the same debate with the sides changed.
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { join } from 'node:path';
import { SIM_ROOT, loadEngine } from './lib/engine.mts';
const commit = process.argv[2]; if (!commit) { console.log('give a commit'); process.exit(1); }
const rec = JSON.parse(gunzipSync(readFileSync(join(SIM_ROOT, 'material/start_2026-12-30_0712.json.gz'))).toString());
const e: any = await loadEngine(commit, { CIRCULAR_THREE_CHECKS_ENABLED: 'true', DECLARED_ACT_ENABLED: 'true', CIRCULAR_DRAFT3_ENABLED: 'true' });
const B = await import(join(e.base, 'core/bad_testimony_dashboard.ts'));
const stored = rec.bad_testimony_dashboard.phase2_readings_by_round.R3.p1_admin_validation.rejected.find((x: any) => x.reject_code === 'CLASS1_REASON_NOT_FOUND').entry;
const G = "I grant that he is of David's seed in the flesh.", M = 'Scripture speaks of seed in connection with a woman ("her seed"; Sara "to conceive seed"), and of this Son as "made of a woman".', L = "With Matthew 1:18 giving the origin of the pregnancy, I infer that David's seed reached the child through his mother's flesh.";
const list = (mark: (n: number) => string) => (t: string) => { let n = 0; for (const s of [G, M, L]) { const at = `- ${s}`; if (t.split(at).length !== 2) throw new Error(`does not stand once: ${at.slice(0, 40)}`); t = t.replace(at, () => mark(++n) + s); } return t; };
const same = (t: string) => t;
// From BUG-TS93-2 on (Wall 22214) whole sentences of one block are taken in any order, and with one left out between; before it they are refused.
const ORDER = Array.isArray(e.on) && e.on.some((x: string) => x.startsWith('CIRCULAR_REASON_SENTENCES_')) ? 'TAKEN' : 'CLASS1_REASON_NOT_FOUND';
// name, the reason the reader gives, the marks of the list in the round, what must come: TAKEN, or the refusal
const cases: [string, string, (t: string) => string, string][] = [
  ['FAULT three points of a list, as stored', `[CR2] ${G} ${M} ${L}`, same, 'TAKEN'],
  ['FAULT two points of it', `[CR2] ${M} ${L}`, same, 'TAKEN'],
  ['FORM NOT YET SEEN, a round dot', `[CR2] ${G} ${M} ${L}`, list(() => '• '), 'TAKEN'],
  ['FORM NOT YET SEEN, a long dash', `[CR2] ${G} ${M} ${L}`, list(() => '– '), 'TAKEN'],
  ['FAULT the list is numbered', `[CR2] ${G} ${M} ${L}`, list(n => `${n}. `), 'TAKEN'],
  ['NEAR no list, one paragraph', `[CR2] ${G} ${M} ${L}`, list(() => ''), 'TAKEN'],
  ['NEAR the reader copies the marks too', `[CR2] - ${G}\n- ${M}\n- ${L}`, same, 'TAKEN'],
  ['NEAR the line alone', `[CR2] ${L}`, same, 'CLASS1_REASON_IS_THE_LINE'],
  ['NEAR the line alone, with its mark', `[CR2] - ${L}`, same, 'CLASS1_REASON_IS_THE_LINE'],
  ['NEAR a word changed', `[CR2] ${G.replace('grant', 'deny')} ${M} ${L}`, same, 'CLASS1_REASON_NOT_FOUND'],
  ['NEAR the points in another order', `[CR2] ${M} ${G} ${L}`, same, ORDER],
  ['NEAR the middle point left out, unmarked', `[CR2] ${G} ${L}`, same, ORDER],
  ['NEAR a sentence of the reader set before it', `[CR2] The answer is already settled here. ${L}`, same, 'CLASS1_REASON_NOT_FOUND'],
];
const swap = (s: string) => s.replace(/\b([CD])R([1-4])\b/g, (_, a, n) => `${a === 'C' ? 'D' : 'C'}R${n}`).replace(/\b([CD])([1-9])\b/g, (_, a, n) => `${a === 'C' ? 'D' : 'C'}${n}`);
let bad = 0;
for (const side of ['DEFENDER', 'CHALLENGER']) for (const [name, words, mark, want] of cases) {
  const rounds: any = { ...rec.rounds, CR2: mark(rec.rounds.CR2) }; let x = structuredClone(stored); x.circular_checks.reason_quoted.words = words;
  let played = rounds;
  if (side === 'CHALLENGER') { played = Object.fromEntries(Object.entries<any>(rounds).map(([k, v]) => [swap(k), swap(String(v))])); x = JSON.parse(swap(JSON.stringify(x))); x.side = 'CHALLENGER'; }
  const v = B.validateCardsDeterministic([x], played, null, { enforceClass1DisputedGround: true });
  const got = v.kept.length ? 'TAKEN' : v.rejected[0]?.reject_code; const ok = got === want; bad += ok ? 0 : 1;
  console.log(`${ok ? 'as it should' : 'NOT SO     '} | ${side.padEnd(10)} | ${name.padEnd(46)} | ${got}${ok ? '' : `, should be ${want}`}`);
}
console.log(`${commit.slice(0, 9)}: ${cases.length * 2 - bad} of ${cases.length * 2} as they should be`); process.exit(bad ? 1 : 0);
