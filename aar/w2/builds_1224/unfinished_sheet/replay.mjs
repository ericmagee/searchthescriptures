// Free replay, no network. node --experimental-strip-types replay.mjs <engine dir> <data dir>
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
const [E, D] = process.argv.slice(2);
const imp = p => import(pathToFileURL(`${E}/${p}`).href);
const VL = await imp('core/verdict_ledger.ts');
const SP = await imp('orchestrator/stages_panel.ts');
const J = f => JSON.parse(fs.readFileSync(`${D}/${f}`, 'utf8'));
console.log = () => {};
const out = s => process.stdout.write(s + '\n');
const cp73 = J('cp73.json');
const cl73 = cp73.canonical_checklist;

out('1. WHOLE STORED SHEETS: missing items, and is the sheet left as it is');
const sheets = [...cp73.panel_judgments.map(j => ['Run 73', j.seat, j.verdict_ledger, cl73]),
  ...J('j78.json').map(j => ['Run 78', j.seat, j.ledger, J('cl78.json')])];
for (const [run, seat, led, cl] of sheets)
  out(`   ${run} ${seat}: missing ${VL.findUngradedChecklistItems(led, cl).length}, unchanged ${VL.dropConflictingDuplicateGrades(led) === led}`);

out('2. ONE BLANK OF EACH KIND, EVERY ITEM OF BOTH RUNS IN TURN');
let tried = 0, right = 0;
for (const [, , led, cl] of sheets) for (const kind of ['links', 'answer_checks', 'collisions']) for (const it of led[kind]) {
  for (const how of ['gone', 'empty']) {
    const c = structuredClone(led);
    if (how === 'gone') c[kind] = c[kind].filter(x => x.id !== it.id);
    else c[kind].filter(x => x.id === it.id).forEach(x => { x[kind === 'links' ? 'status' : 'grade'] = ''; });
    const m = VL.findUngradedChecklistItems(c, cl);
    const known = [...cl.defender_links, ...cl.challenger_links, ...cl.pressed_verses, ...cl.collisions].find(x => x.id === it.id);
    tried++;
    if (known ? m.length === 1 && m[0].id === it.id && m[0].side === (known.target_side || known.side) : m.length === 0) right++;
    else out(`   WRONG ${kind} ${it.id} ${how}: ${JSON.stringify(m.map(x => x.id))}`);
  }
}
out(`   ${right} of ${tried} as expected`);

out('3. TERRA 6.1 ON RUN 73, ITS TWO STORED REPLIES THROUGH THE REAL STEPS');
const r1 = J('terra_01_PANEL_JUDGING.json').raw_text, r2 = J('terra_02_PANEL_CURING_STEP2_RETRY.json').raw_text;
for (const on of [false, true]) {
  process.env.UNFINISHED_SHEET_NOT_COUNTED_ENABLED = on ? 'true' : 'false';
  const cp = structuredClone(cp73);
  const led = VL.parseJudgeLedgerJson(r1, cl73, { noDefaultGradeOnInvalid: true });
  const d = VL.deriveSeatOutcome(led);
  const t = cp.panel_judgments.find(j => j.seat === 'chatgpt');
  Object.assign(t, { verdict_ledger: led, derived_outcome: d, verdict_tag: d.verdict_tag, framework_verdict: d.verdict_tag,
    engine_result_word: d.result_word, removed: false, raw_text: VL.renderLedgerMarkdown('chatgpt', led, d),
    conversation_messages: [{ role: 'user', content: 'JUDGE' }, { role: 'assistant', content: r1 }],
    step2_pending_defects: VL.findUngradedChecklistItems(led, cl73).map(i => ({ item_id: i.id, code: 'MISSING_ITEM', reason: 'missing' })) });
  cp.request.bad_testimony_dashboard = { ...(cp.request.bad_testimony_dashboard || {}), enabled: true, violationStatementsEnabled: true };
  cp.stage_cursor = 'PANEL_CURING';
  const calls = [];
  const tr = { llm: { call: async q => { calls.push(q); return { text: q.stage === 'PANEL_CURING_STEP2_RETRY' ? r2 : '{"links":[],"answer_checks":[],"collisions":[]}', finish_reason: 'stop', prompt_tokens: 0, completion_tokens: 0, cost_usd: 0, elapsed_ms: 0 }; } },
    db: { readVersesByRefs: async () => [] } };
  let n = await SP.stagePanelCuring(cp, tr);
  const asked = [];
  while (n.stage_cursor === 'PANEL_UNFINISHED_SHEET') { asked.push(n.stage_cursor); n = await SP.stagePanelUnfinishedSheet(n, tr); }
  const j = n.panel_judgments.find(x => x.seat === 'chatgpt');
  const miss = VL.findUngradedChecklistItems(j.verdict_ledger, cl73);
  const k = {}; miss.forEach(m => { k[m.kind] = (k[m.kind] || 0) + 1; });
  out(`   switch ${on ? 'ON ' : 'OFF'}: calls ${calls.map(c => c.stage).join(', ')}; missing ${miss.length} ${JSON.stringify(k)}; counted ${!j.removed}; result word ${j.engine_result_word}`);
  if (on) { out('   printed first line: ' + j.raw_text.split('\n')[0]); out('   message sent:\n' + calls.at(-1).messages.at(-1).content.slice(-900)); }
  out('   other judges counted: ' + n.panel_judgments.filter(x => x.seat !== 'chatgpt').map(x => `${x.seat} ${!x.removed}`).join(', '));
}
