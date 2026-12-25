#!/usr/bin/env node
/**
 * FREE. Builds again every request that the first dashboard reader (GLM 5.3) was sent in one stored debate, on the
 * engine commit that ran it: the stages of the engine are played with the replies stored for that debate, and each
 * request for the first reader is written down with the reply GLM 5.3 gave. No model is called.
 * A request counts as the same only when its length agrees with the tokens the provider booked for it (see MATCH).
 */
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const arg = (f: string) => { const i = process.argv.indexOf(f); return i >= 0 ? process.argv[i + 1] : null; };
const HERE = path.dirname(new URL(import.meta.url).pathname);
const WT = path.resolve(arg('--wt')!);
const DEBATE = arg('--debate')!;
const RAN_ON: Record<string, string> = { first: 'a5a7ab385', second: 'a5a7ab385', third: '58817e753' };
const SHA = execFileSync('git', ['-C', WT, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
assert(SHA.startsWith(RAN_ON[DEBATE]), `The ${DEBATE} debate ran on ${RAN_ON[DEBATE]}, this is ${SHA}.`);
Object.assign(process.env, {
  READERS_ENFORCERS_LAYERS_RULE_ENABLED: 'true', ADMIN_STANDS_BY_NO_OBJECTION_ENABLED: 'true',
  ORDER7_KEYSTONE_CONCEDE_ENABLED: 'true', ORDER7_LAYERS_ENFORCEMENT_ENABLED: 'true', JUDGES_LAYERS_RULE_ENABLED: 'true',
});
delete process.env.BUILDS_STOPPED;
const { putBuildsToWork } = await import(pathToFileURL(path.join(WT, 'vercel-dashboard/lib/working_builds.ts')).href);
putBuildsToWork(process.env);
const load = (f: string) => import(pathToFileURL(path.join(WT, 'supabase/functions/debate-engine-ts', f)).href);
const { stagePhase2ReadingsStep1, stagePhase2ReadingsStep2 } = await load('orchestrator/stages_dashboard.ts');
const { stagePanelP6Audit } = await load('orchestrator/stages_panel.ts');
const { withFourLayers } = await load('orchestrator/four_layers_request.ts');

const input = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, `inputs/${DEBATE}_debate.json.gz`))).toString('utf8'));
const { cp: base, dash, judges, glm_costs } = input;
const facts4: string[] = dash.facts_marked_not_stated || [];
const facts3: string[] = process.argv.includes('--facts3-none') ? [] : facts4;
const raw = (r: any) => r?.attempts?.[r.attempts.length - 1]?.raw_text;
const stored = (stage: string, seat: string): string | undefined => {
  const m = stage.match(/^BAD_TESTIMONY_P(\d)_R(\d)_(GLM|LUNA)$/);
  if (m) {
    const r = dash.phase2_readings_by_round[`R${m[2]}`];
    return raw({ '1GLM': r.p1_admin, '1LUNA': r.p1_backup, '2LUNA': r.p2_backup_audit, '3GLM': r.p3_admin_sendback, '5GLM': r.p5_admin, '5LUNA': r.p5_backup }[m[1] + m[3]]);
  }
  const p6 = stage.match(/^PANEL_P6_AUDIT_(GLM|LUNA)$/);
  if (p6) return dash.phase2_p6_audit_records[seat.replace(/^p6_(glm|luna)_/, '')]?.[p6[1].toLowerCase()]?.raw_text;
  if (/LINK_Q/.test(stage)) return raw(dash.class2_link_question_call);
  return undefined;
};
const asked: any[] = [];
const other: string[] = [];
/** Rows of original_words, lexicon_words and kjv_renderings, read from the database into a file; what it lacks is named. */
const WORDS = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE, 'inputs/words.json.gz'))).toString('utf8'));
const lacks = { verses: new Set<string>(), numbers: new Set<string>() };
const db = {
  async readOriginalWords(refs: any[]) {
    for (const r of refs) if (!WORDS.verses.includes(`${r.book} ${r.chapter}:${r.verse}`)) lacks.verses.add(`${r.book} ${r.chapter}:${r.verse}`);
    return WORDS.original_words.filter((w: any) => refs.some(r => r.book === w.book && r.chapter === w.chapter && r.verse === w.verse));
  },
  async readLexiconWords(numbers: string[]) {
    for (const n of numbers) if (!WORDS.numbers.includes(n)) lacks.numbers.add(n);
    return WORDS.lexicon_words.filter((w: any) => numbers.includes(w.strongs_number));
  },
  async readKjvRenderings(numbers: string[]) { return WORDS.kjv_renderings.filter((w: any) => numbers.includes(w.strongs_number)); },
};
const transports = withFourLayers({ db, llm: { async call(req: any) {
  const text = stored(req.stage, String(req.seat || ''));
  if (/_GLM(_|$)/.test(req.stage)) {
    asked.push({ stage: req.stage, seat: req.seat, max_tokens: req.max_tokens, temperature: req.temperature ?? null, extra_body: req.extra_body ?? null, messages: req.messages, glm_reply: text ?? null });
  }
  if (text === undefined) { other.push(`${req.stage} (${req.model})`); throw new Error(`no stored reply for ${req.stage}`); }
  return { text, prompt_tokens: 1, completion_tokens: 1, finish_reason: 'stop' };
} } } as any);

const roundNo = (r: string) => Number(String(r).slice(-1));
let cp: any = {
  ...base, call_costs: [], enforcer_log: [], reader_posture_exchanges: input.reader_posture_exchanges, assume_check: input.assume_check,
  request: { ...base.request, bad_testimony_dashboard: { ...dash.config } }, stage_cursor: 'PHASE2_READINGS_R2_STEP1', panel_judgments: [],
};
const step: Record<string, [any, number]> = {
  PHASE2_READINGS_R2_STEP1: [stagePhase2ReadingsStep1, 2], PHASE2_READINGS_R2_STEP2: [stagePhase2ReadingsStep2, 2],
  PHASE2_READINGS_R3_STEP1: [stagePhase2ReadingsStep1, 3], PHASE2_READINGS_R3_STEP2: [stagePhase2ReadingsStep2, 3],
  BAD_TESTIMONY_DASHBOARD: [stagePhase2ReadingsStep1, 4], BAD_TESTIMONY_DASHBOARD_STEP2: [stagePhase2ReadingsStep2, 4],
};
const warned: string[] = [];
for (const [start, after] of [['PHASE2_READINGS_R2_STEP1', 2], ['PHASE2_READINGS_R3_STEP1', 3], ['BAD_TESTIMONY_DASHBOARD', 4]] as const) {
  cp.stage_cursor = start;
  const was = cp.bad_testimony_dashboard;
  cp.bad_testimony_dashboard = {
    enabled: true, zero_verdict_authority: true, status: 'PART_A_ONLY', config: dash.config, warnings: [], sign_offs: [], final_entries: [],
    keystone_grants_entries: [], phase2_ledger: [], phase2_reading_notes: [], phase2_refusal_notes: [], ...(was || {}),
    // The words that the engine had looked up in the database for the rounds read so far.
    unnumbered_l2_added: (dash.unnumbered_l2_added || []).filter((w: any) => roundNo(w.round) <= after), word_form_lines: dash.word_form_lines || [],
  };
  for (let i = 0; i < 10; i++) {
    const s = step[cp.stage_cursor];
    if (!s || s[1] !== after) break;
    // After Round 3 the stored result of the facts check is handed in, as the engine hands in its own.
    cp = await (after === 3 && s[0] === stagePhase2ReadingsStep1 ? s[0](cp, transports, after, facts3) : s[0](cp, transports, after));
  }
  warned.push(...(cp.bad_testimony_dashboard.warnings || []).map((w: string) => `R${after}: ${w}`));
}
// The audit of the judges' sheets reads the dashboard as it stood in the debate.
let audit: any = { ...cp, panel_judgments: judges, bad_testimony_dashboard: { ...dash, phase2_p6_audited_seats: [], phase2_p6_audit_records: {}, phase2_judge_violations: {} }, stage_cursor: 'PANEL_P6_AUDIT' };
for (let i = 0; i < 6 && audit.stage_cursor === "PANEL_P6_AUDIT"; i++) { audit = await stagePanelP6Audit(audit, transports); if (process.argv.includes("--trace")) console.log(audit.stage_cursor, audit.bad_testimony_dashboard.phase2_p6_audited_seats, (audit.bad_testimony_dashboard.warnings || []).slice(-3)); }

const chars = (q: any) => q.messages.reduce((n: number, m: any) => n + String(m.content).length, 0);
const left = glm_costs.filter((c: any) => /_GLM$/.test(c.n)).map((c: any) => ({ stage: c.n, tokens: Number(c.i) + Number(c.cr || 0) }));
const rows = asked.map(q => {
  const same = left.filter((l: any) => l.stage === q.stage);
  // The three audits carry one name in the cost list: the one nearest in length is taken.
  same.sort((a: any, b: any) => Math.abs(chars(q) / a.tokens - 3.6) - Math.abs(chars(q) / b.tokens - 3.6));
  const hit = same[0]; if (hit) left.splice(left.indexOf(hit), 1);
  return { stage: q.stage, seat: q.seat, chars: chars(q), booked_tokens: hit?.tokens ?? null, chars_per_token: hit ? +(chars(q) / hit.tokens).toFixed(3) : null, glm_reply_chars: q.glm_reply?.length ?? null };
});
console.log(JSON.stringify({ debate: DEBATE, engine: SHA.slice(0, 9), rows, not_built: left, no_stored_reply: [...new Set(other)], word_file_lacks: { verses: [...lacks.verses], numbers: [...lacks.numbers] }, ledger: cp.bad_testimony_dashboard.phase2_ledger.map((e: any) => `${e.num} ${e.side} ${e.round} ${e.class} ${e.status}`), stored_ledger: dash.phase2_ledger.map((e: any) => `${e.num} ${e.side} ${e.round} ${e.class} ${e.status}`), warned: warned.slice(-6) }, null, 1));
if (arg('--out')) fs.writeFileSync(arg('--out')!, zlib.gzipSync(JSON.stringify({ debate: DEBATE, engine_sha: SHA, asked: asked.map((q, i) => ({ ...q, ...rows[i] })) })));
