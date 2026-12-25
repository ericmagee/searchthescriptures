// Switch OFF: the same stored inputs through the live engine and this build give the same checkpoint. No network.
// node --experimental-strip-types off_compare.mjs <live engine dir> <build engine dir> <data dir>
import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const [L, B, D] = process.argv.slice(2);
delete process.env.UNFINISHED_SHEET_NOT_COUNTED_ENABLED;
const J = f => JSON.parse(fs.readFileSync(`${D}/${f}`, 'utf8'));
const say = console.log; console.log = () => {};
const r1 = J('terra_01_PANEL_JUDGING.json').raw_text, r2 = J('terra_02_PANEL_CURING_STEP2_RETRY.json').raw_text;
const clean = o => JSON.stringify(o, (k, v) => (/(_ms|_at|elapsed|created|timestamp|stage_times)$|^at$/.test(k) ? undefined : v));
async function run(E, sheet, violations, reply) {
  const VL = await import(pathToFileURL(`${E}/core/verdict_ledger.ts`).href), SP = await import(pathToFileURL(`${E}/orchestrator/stages_panel.ts`).href);
  const cp = J('cp73.json'); const t = cp.panel_judgments.find(j => j.seat === 'chatgpt');
  if (sheet === 'terra') {
    const led = VL.parseJudgeLedgerJson(r1, cp.canonical_checklist, { noDefaultGradeOnInvalid: true }), d = VL.deriveSeatOutcome(led);
    Object.assign(t, { verdict_ledger: led, derived_outcome: d, verdict_tag: d.verdict_tag, framework_verdict: d.verdict_tag, engine_result_word: d.result_word,
      raw_text: VL.renderLedgerMarkdown('chatgpt', led, d), conversation_messages: [{ role: 'user', content: 'J' }, { role: 'assistant', content: r1 }],
      step2_pending_defects: [{ item_id: 'P1', code: 'MISSING_ITEM', reason: 'missing' }] });
  }
  cp.request.bad_testimony_dashboard = { ...(cp.request.bad_testimony_dashboard || {}), enabled: violations, violationStatementsEnabled: violations };
  cp.stage_cursor = 'PANEL_CURING';
  const calls = [];
  const tr = { llm: { call: async q => { calls.push([q.stage, q.seat, q.messages]); if (reply instanceof Error) throw reply; return { text: reply, finish_reason: 'stop', prompt_tokens: 0, completion_tokens: 0, cost_usd: 0, elapsed_ms: 0 }; } }, db: { readVersesByRefs: async () => [] } };
  try { return { s: clean([await SP.stagePanelCuring(cp, tr), calls]), n: calls.length }; } catch (e) { return { s: 'THROWS ' + e.message, n: calls.length }; }
}
let bad = 0;
for (const sheet of ['whole', 'terra']) for (const v of [true, false]) for (const [name, reply] of [['stored retry', r2], ['empty lists', '{"links":[],"answer_checks":[],"collisions":[]}'], ['not json', 'no'], ['call fails', new Error('down')]]) {
  const a = await run(L, sheet, v, reply), b = await run(B, sheet, v, reply); if (a.s !== b.s) { bad++; if (bad < 4) { const w = (x, y, p) => { if (x === y) return; if (x && y && typeof x === 'object' && typeof y === 'object') { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) w(x[k], y[k], p + '/' + k); } else say('   ', p, String(JSON.stringify(x)).slice(0, 160), '<>', String(JSON.stringify(y)).slice(0, 160)); }; w(JSON.parse(a.s), JSON.parse(b.s), ''); } }
  say(`${a.s === b.s ? 'SAME     ' : 'DIFFERENT'} sheet ${sheet}, statements ${v ? 'ON ' : 'OFF'}, reply ${name}: ${a.n} calls, ${a.s.length} characters${a.s.startsWith('THROWS') ? ' ' + a.s : ''}`);
}
say(bad ? `${bad} DIFFERENT` : 'ALL SAME');
