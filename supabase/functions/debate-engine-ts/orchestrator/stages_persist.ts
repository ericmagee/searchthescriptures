import { buildDebateRowTokensPayload, DRIVE_STUDY_FOLDER_ID } from './transports.ts';
import type { CallCostEntry, DebateCheckpoint, EnforcerLogEntry, JudgeSeatOutcome, OrchestratorTransports } from './types.ts';

export interface FormatDebateMarkdownOptions {
  modelPrices?: Array<Record<string, unknown>> | null;
  runCostUsd?: number | null;
}

function readNumField(rec: Record<string, unknown>, keys: readonly string[]): number | null {
  for (const k of keys) {
    const v = rec[k];
    if (v != null && v !== '' && Number.isFinite(Number(v))) return Number(v);
  }
  return null;
}

/**
 * Estimates per-call USD for Drive Section 14 (`NEW-TS1-7`):
 * 1. Measured OpenRouter `c.b` -> `'billed'`
 * 2. Already-priced `c.usd` or `c.cost_usd > 0` -> `'price list'` (or `c.src`)
 * 3. Token pricing from `public.model_prices` rows (`i` uncached + `cr` cache read + `w5`/`w1` cache write + `o` output) -> `'price list'`
 */
export function resolveCallCostUsd(
  c: CallCostEntry,
  priceRows?: Array<Record<string, unknown>> | null,
): { usd: number | null; src: 'billed' | 'price list' | 'unpriced' } {
  if (c.b != null && Number.isFinite(Number(c.b))) {
    return { usd: Number(c.b), src: 'billed' };
  }
  const rawRec = c as unknown as Record<string, unknown>;
  if (c.usd != null && Number.isFinite(Number(c.usd)) && Number(c.usd) > 0) {
    const s = rawRec.src === 'billed' ? 'billed' : 'price list';
    return { usd: Number(c.usd), src: s };
  }
  if (c.cost_usd != null && Number.isFinite(Number(c.cost_usd)) && Number(c.cost_usd) > 0) {
    return { usd: Number(c.cost_usd), src: 'price list' };
  }
  if (Array.isArray(priceRows) && priceRows.length) {
    const rawModel = String(c.m || c.model || '').trim().toLowerCase();
    const slug = rawModel.replace(/^[^/]+\//, '');
    const hit = priceRows.find(r => {
      const m = String(r.model ?? r.api_model ?? r.model_id ?? r.name ?? '').trim().toLowerCase();
      if (!m) return false;
      return m === rawModel || m === slug || m.replace(/^[^/]+\//, '') === slug;
    });
    if (hit) {
      const inRate = readNumField(hit, ['input_per_m', 'in_per_m', 'input_per_mtok', 'input_price', 'in_usd_per_m']) ?? 0;
      const outRate = readNumField(hit, ['output_per_m', 'out_per_m', 'output_per_mtok', 'output_price', 'out_usd_per_m']) ?? 0;
      const crRate = readNumField(hit, ['cache_read_per_m', 'cr_per_m', 'cache_read_per_mtok', 'cache_read_price', 'cache_read_usd_per_m']) ?? inRate;
      const w5Rate = readNumField(hit, ['cache_write_5m_per_m', 'cache_write_per_m', 'w5_per_m', 'cache_write_per_mtok', 'cache_write_usd_per_m']) ?? inRate;
      const w1Rate = readNumField(hit, ['cache_write_1h_per_m', 'w1_per_m']) ?? w5Rate;
      const iTok = Number(c.i ?? c.prompt_tokens ?? 0);
      const crTok = Number(c.cr ?? 0);
      const w5Tok = Number(c.w5 ?? 0);
      const w1Tok = Number(c.w1 ?? 0);
      const oTok = Number(c.o ?? c.completion_tokens ?? 0);
      const usd = (iTok * inRate + crTok * crRate + w5Tok * w5Rate + w1Tok * w1Rate + oTok * outRate) / 1_000_000;
      if (Number.isFinite(usd)) {
        return { usd, src: 'price list' };
      }
    }
  }
  return { usd: null, src: 'unpriced' };
}

const DISPLAY_ACRONYMS: Record<string, string> = {
  glm: 'GLM',
  mimo: 'MiMo',
  gpt: 'GPT',
  deepseek: 'DeepSeek',
  minimax: 'MiniMax',
};

const DISPLAY_FALLBACK: Record<string, string> = {
  claude: 'Claude',
  chatgpt: 'OpenAI',
  gemini: 'Gemini',
  grok: 'Grok',
  mimo: 'MiMo',
  opus: 'Claude Opus',
  sonnet: 'Claude Sonnet',
  glm: 'GLM',
  qwen: 'Qwen',
  qwen4max: 'Qwen 4 Max',
  deepseek: 'DeepSeek',
  spark: 'Spark',
  minimax4: 'MiniMax M4',
  sol62: 'Sol 6.2',
  argon: 'Argon',
  neon: 'Neon',
};

const CLAUSE_WHY: Record<string, string> = {
  'BROKEN-1': "the challenger refuted at least one of the defender's declared links from the text",
  'BROKEN-2': 'the defender withdrew more than half of the links it declared, or withdrew its conclusion link',
  'PARTIAL-1': 'the defender withdrew at least one declared link',
  'PARTIAL-2': "the defender's defense standing is COLLAPSED",
  'HELD-1': 'none of the conditions for BROKEN or PARTIAL was met',
};

export function formatModelDisplayName(engine: unknown, apiModel?: unknown): string {
  const eng = String(engine ?? '').trim() || 'unknown';
  const m = String(apiModel ?? '').trim();
  if (m && m !== eng) {
    const slug = m.replace(/^[^/]+\//, '');
    const gptM = slug.match(/^gpt-([0-9.]+)-([a-z0-9]+)$/i);
    if (gptM) {
      const nm = gptM[2].charAt(0).toUpperCase() + gptM[2].slice(1);
      return `${nm} ${gptM[1]}`;
    }
    return slug
      .split(/[-_]+/)
      .filter(Boolean)
      .map(tok => {
        const low = tok.toLowerCase();
        if (DISPLAY_ACRONYMS[low]) return DISPLAY_ACRONYMS[low];
        return tok.charAt(0).toUpperCase() + tok.slice(1);
      })
      .join(' ');
  }
  return DISPLAY_FALLBACK[eng.toLowerCase()] || eng;
}

export function buildDriveFileName(cp: DebateCheckpoint, incomplete = false): string {
  const defEng = cp.seats?.defender?.seat || cp.request?.defender?.engine || 'unknown';
  const chalEng = cp.seats?.challenger?.seat || cp.request?.challenger?.engine || 'unknown';
  const D = formatModelDisplayName(defEng, cp.seats?.defender?.api_model);
  const C = formatModelDisplayName(chalEng, cp.seats?.challenger?.api_model);
  const date = String(cp.created_at || new Date().toISOString()).slice(0, 10);
  const topic = String(cp.request?.topic || 'untitled');
  const testPrefix = cp.request?.test_mode && incomplete ? 'TEST - ' : '';
  const incPrefix = incomplete || Boolean(cp.panel_meta?.panel_failed) ? 'INCOMPLETE - ' : '';
  return `${testPrefix}${incPrefix}Debate [${D} v ${C}] - ${topic} - ${date}.md`;
}

function demoteHeadings(txt: string): string {
  return String(txt || '').replace(/^(#{1,4})\s+/gm, (_, h: string) => '#'.repeat(Math.min(6, h.length + 2)) + ' ');
}

function expandPlainRuleLines(md: string): string {
  return md
    .replace(
      /^CLAUSE: ((BROKEN|PARTIAL|HELD)-\d) -- counted after the judge's cure(?:; retracted: (.*))?$/gm,
      (_m, code: string, word: string, rx?: string) =>
        `Rule applied: ${word}, because ${CLAUSE_WHY[code] || `the judge applied rule ${code}`} (the clause counted after the judge's cure${rx ? `; retracted: ${rx}` : ''}).`,
    )
    .replace(
      /^(> )?CLAUSE:\s*((BROKEN|PARTIAL|HELD)-\d)\s*(?:(?:--|\u2014|\u2013)\s*)?n=(\d+)\s+w=(\d+)\s+k=(\d+)\s*$/gm,
      (_m, qt: string, code: string, word: string, n: string, w: string, k: string) =>
        `${qt || ''}Rule applied: ${word}, because ${CLAUSE_WHY[code] || `the judge applied rule ${code}`}. The defender declared ${n} links, withdrew ${w}, and the challenger refuted ${k}.`,
    );
}

/**
 * Exact 14-section live `Format Markdown` + `Plain Rule Lines` transcript generator.
 */
export function formatDebateMarkdown(
  cp: DebateCheckpoint,
  incomplete = false,
  opts?: FormatDebateMarkdownOptions,
): string {
  const defEng = cp.seats?.defender?.seat || cp.request?.defender?.engine || 'unknown';
  const chalEng = cp.seats?.challenger?.seat || cp.request?.challenger?.engine || 'unknown';
  const D = formatModelDisplayName(defEng, cp.seats?.defender?.api_model);
  const C = formatModelDisplayName(chalEng, cp.seats?.challenger?.api_model);
  const date = String(cp.created_at || new Date().toISOString()).slice(0, 10);

  if (incomplete) {
    const r = cp.rounds || {};
    return [
      '# TRUTH App Debate (RUN INCOMPLETE)',
      `> **RUN INCOMPLETE:** ${cp.error || 'unknown failure'} (stage: ${cp.stage_cursor})`,
      `**Run Token:** ${cp.run_token}\n**Date:** ${date}\n**Topic:** ${cp.request?.topic || 'untitled'}\n**Defender:** ${D} (${cp.request?.defender?.profile || 'unknown'})\n**Challenger:** ${C} (${cp.request?.challenger?.profile || 'unknown'})`,
      `## Round 1 - Defender\n${r.CR1 ? demoteHeadings(r.CR1) : '(not produced)'}`,
      `## Round 1 - Challenger\n${r.DR1 ? demoteHeadings(r.DR1) : '(not produced)'}`,
      `## Round 2 - Defender\n${r.CR2 ? demoteHeadings(r.CR2) : '(not produced)'}`,
      `## Round 2 - Challenger\n${r.DR2 ? demoteHeadings(r.DR2) : '(not produced)'}`,
      `## Round 3 - Defender\n${r.CR3 ? demoteHeadings(r.CR3) : '(not produced)'}`,
      `## Round 3 - Challenger\n${r.DR3 ? demoteHeadings(r.DR3) : '(not produced)'}`,
      `## Round 4 - Defender\n${r.CR4 ? demoteHeadings(r.CR4) : '(not produced)'}`,
      `## Round 4 - Challenger\n${r.DR4 ? demoteHeadings(r.DR4) : '(not produced)'}`,
      `## Synthesis\n${cp.synthesis ? demoteHeadings(cp.synthesis) : '(not produced)'}`,
    ].join('\n\n');
  }

  const allJudgments: JudgeSeatOutcome[] = [
    ...cp.panel_judgments,
    ...cp.alt1_judgments,
    ...cp.alt2_judgments,
  ];
  const seated = allJudgments.filter(j => !j.removed);
  const removed = allJudgments.filter(j => j.removed);
  const outcome = cp.panel_meta?.derived_outcome?.outcome || cp.score_result?.outcome || 'NO VERDICT';
  const panelVerdict = cp.panel_meta?.derived_outcome?.panel_verdict || cp.score_result?.panel_verdict || 'NO VERDICT';

  // 1. Header
  const headerLines = [
    '# TRUTH App Debate',
    ...(cp.panel_meta?.panel_failed ? [`> **RUN INCOMPLETE:** ${cp.panel_meta.panel_failed}`] : []),
    `**Outcome:** ${outcome} (${panelVerdict})`,
    `**Topic:** ${cp.request.topic}`,
    `**Defender:** ${D} (${cp.request.defender.profile})`,
    `**Challenger:** ${C} (${cp.request.challenger.profile})`,
    '**Judges:**\n' +
      seated
        .map(
          (j, idx) =>
            `- Panel judge ${idx + 1}: ${j.seat} (${j.api_model}) -- ${j.framework_verdict} (${j.defense_standing} ${j.conceded_links} vs ${j.challenge_standing} ${j.challenger_conceded_links})`,
        )
        .join('\n'),
    '**OPEN ENFORCER DISAGREEMENTS (recorded, not counted; rulings 428 and 490, ASK 396):** ' +
      String(cp.enforcer_log.filter(e => /DISAGREE/i.test(e.cure_status || e.cure_reason)).length),
  ].join('\n\n');

  // 2. Result table
  const resultRows = [
    '| Field | Value |',
    '|---|---|',
    `| Outcome | ${outcome} |`,
    `| Panel Verdict | ${panelVerdict} |`,
    ...seated.map(
      (j, idx) =>
        `| Panel judge ${idx + 1} (${j.seat}) | ${j.framework_verdict} -- DEF ${j.defense_standing} (${j.conceded_links}) / CHAL ${j.challenge_standing} (${j.challenger_conceded_links}) |`,
    ),
    `| Reserve | ${cp.seats?.reserve ? `${cp.seats.reserve.seat} (${cp.seats.reserve.api_model})` : 'none'} |`,
    `| Run token | ${cp.run_token} (${date}) |`,
  ].join('\n');

  // 3. Citation check
  const gFull = cp.grounding_full;
  const gSum = cp.grounding_summary;
  const citationSec = [
    '## Citation check',
    `Checked: ${gFull?.checked ?? gSum?.citations_found ?? 0} | Matches: ${gFull?.matches ?? 0} | Not checked: ${gFull?.not_checked ?? 0} | L2 entries checked: ${gSum?.l2_words_checked ?? 0}`,
    gSum?.defender_new_verses_audit ? gSum.defender_new_verses_audit : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  // 4. Debate rule violations
  const drvr = allJudgments.filter(j => j.drv_uncured > 0);
  const drvSec = drvr.length
    ? '## Debate rule violations\n\n| Seat | Role | Model | Uncured |\n|---|---|---|---|\n' +
      drvr.map(j => `| ${j.seat} | ${j.role} | ${j.api_model} | ${j.drv_uncured} |`).join('\n')
    : '';

  // 5. Alternate judges
  const altRows = [...cp.alt1_judgments, ...cp.alt2_judgments];
  const altSec = altRows.length
    ? '## Alternate judges\n\n' +
      altRows
        .map(a => `- ${a.seat} (${a.api_model}, ${a.role}): ${a.removed ? 'NOT SEATED (' + (a.removed_reason || 'uncured') + ')' : 'SEATED (' + a.framework_verdict + ')'}`)
        .join('\n')
    : '';

  // 6. Enforcer send-back
  const sbItems = cp.enforcer_state?.sb_items || [];
  const sbSec = sbItems.length
    ? '## Enforcer send-back\n\n' +
      `Items sent: ${sbItems.length}\n\n| Seat | Rule | Item | Status |\n|---|---|---|---|\n` +
      sbItems
        .map(s => `| ${String(s.seat || '')} | ${String(s.rule || '')} | ${String(s.item || '')} | ${String(s.status || '')} |`)
        .join('\n')
    : '';

  // 7. How to read this debate
  const howToRead = [
    '---',
    '## How to read this debate',
    'Isaiah 28:10 KJV: "For precept must be upon precept, precept upon precept; line upon line, line upon line; here a little, and there a little."',
    'Layers: [L1] KJV text, [L2] Hebrew/Greek original word and lexicon gloss, [L3] cross-reference scripture, [L4] inference resting on at least two lower layers.',
    'Standings follow conceded link count c: c=0 SELF-SUPPORTED, c=1..2 PROP-DEPENDENT, c>=3 COLLAPSED.',
  ].join('\n\n');

  // 8. Rounds 1..4
  const r = cp.rounds;
  const roundsSec = [
    `## Round 1 - Defender\n\n${demoteHeadings(r.CR1 || '(no text)')}`,
    `## Round 1 - Challenger\n\n${demoteHeadings(r.DR1 || '(no text)')}`,
    `## Round 2 - Defender\n\n${demoteHeadings(r.CR2 || '(no text)')}`,
    `## Round 2 - Challenger\n\n${demoteHeadings(r.DR2 || '(no text)')}`,
    `## Round 3 - Defender\n\n${demoteHeadings(r.CR3 || '(no text)')}`,
    `## Round 3 - Challenger\n\n${demoteHeadings(r.DR3 || '(no text)')}`,
    `## Round 4 - Defender\n\n${demoteHeadings(r.CR4 || '(no text)')}`,
    `## Round 4 - Challenger\n\n${demoteHeadings(r.DR4 || '(no text)')}`,
  ].join('\n\n');

  // 9. Synthesis
  const synthNotes = (cp.enforcer_state?.review_notes || []).filter(n => n.includes('SYNTHESIS CHECK'));
  const synthSec = [
    '## Synthesis',
    `**Analyst:** ${cp.seats?.synthesis?.api_model || 'deepseek-flash'}, gives no verdict`,
    demoteHeadings(cp.synthesis || '(no synthesis)'),
    synthNotes.length ? '**Synthesis checks**\n' + synthNotes.map(n => '- ' + n).join('\n') : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  // 10. Panel judges 1..3 (with Plain Rule Lines expansion)
  const judgesSec = seated
    .map(
      (j, idx) =>
        `## Panel judge ${idx + 1} (${j.seat} -- ${j.api_model})\n\n` +
        `**Verdict:** ${j.framework_verdict} | **Defense Standing:** ${j.defense_standing} (${j.conceded_links}) | **Challenge Standing:** ${j.challenge_standing} (${j.challenger_conceded_links})\n\n` +
        expandPlainRuleLines(j.raw_text || ''),
    )
    .join('\n\n');

  // 11. Removed seats + completion stamp
  const removedSec = removed.length
    ? '## Removed seats\n\n' +
      removed.map(j => `### ${j.seat} (${j.api_model}) -- ${j.removed_reason || 'removed'}\n\n${j.raw_text}`).join('\n\n')
    : '';
  const completeStamp = `*Debate complete.*\n\n**Run time:** ${new Date().toISOString()}`;

  // 12. The judges' agreement (Plain Rule Lines)
  const exchanges = Object.values(cp.posture_exchanges || {});
  const quoteBlock = (txt: string) =>
    String(txt || '')
      .split('\n')
      .map(l => '> ' + l)
      .join('\n');
  const agreementSec =
    "## The judges' agreement\n\nBefore the debate was judged, every judge was sent the posture and asked to accept it. A judge that refused, or failed the check twice, did not judge.\n\n" +
    (exchanges.length
      ? exchanges
          .map(
            ex =>
              `### ${ex.seat}: ${ex.status}${ex.placed ? '' : ' -- not seated'}\n\n${quoteBlock(ex.first_reply)}` +
              (ex.return_reply != null
                ? `\n\nReturned once (${(ex.faults || []).join('; ')}):\n\n${quoteBlock(ex.return_reply)}`
                : ''),
          )
          .join('\n\n')
      : 'The agreement record was not required (lazy_accept or mock run).');

  // 13. What the judges were sent (deduplicated by exact prompt text)
  const seenPrompts = new Map<string, string>();
  const promptBlocks: string[] = [];
  for (const p of cp.panel_prompts || []) {
    const joined = p.messages.map(m => `[${m.role.toUpperCase()}]\n${m.content}`).join('\n\n');
    const first = seenPrompts.get(joined);
    if (first) {
      promptBlocks.push(`### ${p.seat} (${p.api_model})\nSame prompt as ${first}.`);
    } else {
      seenPrompts.set(joined, `${p.seat} (${p.api_model})`);
      promptBlocks.push(`### ${p.seat} (${p.api_model})\n\`\`\`text\n${joined.slice(0, 4000)}\n\`\`\``);
    }
  }
  const sentSec =
    '## What the judges were sent\n\n' + (promptBlocks.length ? promptBlocks.join('\n\n') : 'No panel prompts recorded.');

  // 14. Cost of this run (`NEW-TS1-7`: sum true billed + price-list USD across all calls, not just `c.b`)
  const byModel = new Map<
    string,
    { calls: number; i: number; cr: number; w: number; o: number; usd: number; unpriced: number; sources: Set<string> }
  >();
  let billedTotal = 0;
  let priceListTotal = 0;
  let unpricedCalls = 0;
  for (const c of cp.call_costs || []) {
    const key = c.m || c.model || 'unknown';
    const g = byModel.get(key) || {
      calls: 0,
      i: 0,
      cr: 0,
      w: 0,
      o: 0,
      usd: 0,
      unpriced: 0,
      sources: new Set<string>(),
    };
    g.calls++;
    g.i += Number(c.i ?? c.prompt_tokens ?? 0);
    g.cr += Number(c.cr ?? 0);
    g.w += Number(c.w5 ?? 0) + Number(c.w1 ?? 0);
    g.o += Number(c.o ?? c.completion_tokens ?? 0);
    const est = resolveCallCostUsd(c, opts?.modelPrices);
    if (est.usd != null) {
      g.usd += est.usd;
      g.sources.add(est.src);
      if (est.src === 'billed') billedTotal += est.usd;
      else priceListTotal += est.usd;
    } else {
      g.unpriced++;
      unpricedCalls++;
    }
    byModel.set(key, g);
  }
  const summedUsd = [...byModel.values()].reduce((acc, g) => acc + g.usd, 0);
  const totalUsd =
    opts?.runCostUsd != null && Number.isFinite(Number(opts.runCostUsd)) && Number(opts.runCostUsd) > 0
      ? Number(opts.runCostUsd)
      : summedUsd;
  const breakdownParts: string[] = [];
  if (billedTotal > 0) breakdownParts.push(`billed $${billedTotal.toFixed(6)}`);
  if (priceListTotal > 0) breakdownParts.push(`price list $${priceListTotal.toFixed(6)}`);
  if (unpricedCalls > 0) breakdownParts.push(`${unpricedCalls} unpriced`);
  const breakdownStr = breakdownParts.length ? ` (${breakdownParts.join('; ')})` : '';
  const costSec =
    '## Cost of this run\n\n' +
    `Total recorded USD: $${totalUsd.toFixed(6)} across ${(cp.call_costs || []).length} call(s)${breakdownStr}.\n\n` +
    '| Model | Calls | Input | Cache Read | Cache Write | Output | USD | Source |\n|---|---|---|---|---|---|---|---|\n' +
    [...byModel.entries()]
      .map(
        ([m, g]) =>
          `| ${m} | ${g.calls} | ${g.i} | ${g.cr} | ${g.w} | ${g.o} | ${g.unpriced === g.calls ? 'no price' : '$' + g.usd.toFixed(6) + (g.unpriced ? ` (${g.unpriced} unpriced)` : '')} | ${[...g.sources].join(', ') || 'unpriced'} |`,
      )
      .join('\n');

  return [
    headerLines,
    `## Result\n\n${resultRows}`,
    citationSec,
    drvSec,
    altSec,
    sbSec,
    howToRead,
    roundsSec,
    synthSec,
    judgesSec,
    removedSec,
    completeStamp,
    agreementSec,
    sentSec,
    costSec,
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function buildRecordDebateRowBody(cp: DebateCheckpoint, salvage: boolean, errMsg?: string): Record<string, unknown> {
  const tokens = buildDebateRowTokensPayload(cp.run_token, cp.call_costs);
  const date = String(cp.created_at || new Date().toISOString()).slice(0, 10);
  const reviewNotes = [
    ...(cp.enforcer_state?.review_notes || []),
    ...(cp.grounding_summary?.defender_new_verses_audit ? [cp.grounding_summary.defender_new_verses_audit] : []),
    ...(salvage && errMsg ? [`[SALVAGE: ${errMsg} REVIEW THIS ROW.]`] : []),
  ].join('\n');

  const body: Record<string, unknown> = {
    variant: 'ORACLE_DEBATE_V1',
    engine: cp.request?.challenger?.engine || cp.request?.defender?.engine || 'unknown',
    topic: cp.request.topic,
    run_token: cp.run_token,
    debate_date: date,
    data_class: salvage ? 'contested' : 'study',
    guards_loaded:
      typeof cp.arsenal_raw?.guards_loaded === 'number'
        ? cp.arsenal_raw.guards_loaded
        : Array.isArray(cp.arsenal_raw?.guards_loaded)
          ? cp.arsenal_raw.guards_loaded.length
          : (cp.arsenal?.guards || []).length,
    panel_expected: cp.seats?.panel_expected || cp.seats?.judges.map(j => j.seat) || [],
    // Crossed round columns: claude_r1/claude_r2/engine_r3/defender_r4 = Defender; engine_r1/engine_r2/challenger_r3/challenger_r4 = Challenger
    claude_r1: cp.rounds.CR1 || '',
    engine_r1: cp.rounds.DR1 || '',
    claude_r2: cp.rounds.CR2 || '',
    engine_r2: cp.rounds.DR2 || '',
    engine_r3: cp.rounds.CR3 || '',
    challenger_r3: cp.rounds.DR3 || '',
    defender_r4: cp.rounds.CR4 || '',
    challenger_r4: cp.rounds.DR4 || '',
    synthesis: cp.synthesis || '',
    review_notes: reviewNotes,
    citation_check: cp.grounding_full?.citation_check || cp.grounding_summary || null,
    citation_block:
      typeof cp.grounding_full?.citation_check?.citation_block === 'string' &&
      cp.grounding_full.citation_check.citation_block.trim()
        ? cp.grounding_full.citation_check.citation_block
        : null,
    claude_model: cp.seats?.defender?.api_model || cp.request?.defender?.engine || 'unknown',
    engine_model: cp.seats?.challenger?.api_model || cp.request?.challenger?.engine || 'unknown',
    defender_engine: cp.request?.defender?.engine || 'unknown',
    defender_model: cp.seats?.defender?.api_model || cp.request?.defender?.engine || 'unknown',
    defender_profile: cp.request?.defender?.profile || 'oracle',
    defender_served: cp.request?.defender?.profile === 'oracle' ? cp.arsenal_raw?.served_labels || [] : [],
    challenger_engine: cp.request?.challenger?.engine || 'unknown',
    challenger_model: cp.seats?.challenger?.api_model || cp.request?.challenger?.engine || 'unknown',
    challenger_profile: cp.request?.challenger?.profile || 'plain',
    challenger_served: cp.request?.challenger?.profile === 'oracle' ? cp.arsenal_raw?.served_labels || [] : [],
    framework_verdict: null,
    defense_standing: null,
    conceded_links: null,
    challenge_standing: null,
    challenger_conceded_links: null,
    input_tokens: tokens.p_input ?? 0,
    output_tokens: tokens.p_output ?? 0,
    cache_write_tokens: tokens.p_cache_write ?? 0,
    cache_read_tokens: tokens.p_cache_read ?? 0,
  };
  if (!salvage && cp.request.queue_id) {
    body.queue_id = cp.request.queue_id;
  }
  if (salvage) {
    body.quarantine_reason = `SALVAGE: ${errMsg || 'stage failure'}`;
  }
  return body;
}

const ALLOWED_ENFORCER_KINDS = new Set([
  'cure',
  'alternate_reply',
  'failed_reply',
  'enforcer_check',
  'send_back',
]);
const ALLOWED_ENFORCER_CURE_STATUS = new Set(['CURED', 'UNCURED', 'RECORD-ONLY']);
const ALLOWED_ENFORCER_SEAT_ROLES = new Set([
  'panel',
  'reserve',
  'alternate',
  'single',
  'synthesis',
]);

function prefixEnforcerReason(tagVal: string, reason: unknown): string {
  const r = typeof reason === 'string' ? reason.trim() : '';
  if (!r) return tagVal;
  if (r.startsWith(tagVal)) return r;
  return `${tagVal} -- ${r}`;
}

/**
 * Normalizes every `debate_enforcer_log` row against live Postgres CHECK constraints
 * (`kind`, `cure_status`, `seat_role`) AND deduplicates large (>= 2000 char) `prompt_sent`
 * and `full_reply` strings matching live `Alternate Merge` / `Write Enforcer Log` spec.
 */
export function dedupeEnforcerLogRows(rows: EnforcerLogEntry[]): EnforcerLogEntry[] {
  const seenPrompt = new Map<string, string>();
  const seenReply = new Map<string, string>();
  // NEW-TS1-6: identify seats whose intermediate `E-APPLY NOT APPLIED` was subsequently cured by `E-GATE`.
  const gateCuredSeats = new Set<string>();
  const gateUncuredSeats = new Set<string>();
  for (const r of rows) {
    if (String(r.rule || '').trim() === 'E-GATE') {
      const st = String(r.cure_status || '').trim().toUpperCase();
      if (st === 'CURED') gateCuredSeats.add(r.seat);
      else if (st === 'UNCURED') gateUncuredSeats.add(r.seat);
    }
  }
  for (const s of gateUncuredSeats) gateCuredSeats.delete(s);

  return rows.map((r, idx) => {
    const out: EnforcerLogEntry = { ...r };

    // 1. Normalize `kind` to live `debate_enforcer_log_kind_check`
    const rawKind = typeof out.kind === 'string' ? out.kind.trim() : '';
    const mappedKind = rawKind === 'gate_check' ? 'send_back' : rawKind;
    out.kind = ALLOWED_ENFORCER_KINDS.has(mappedKind) ? mappedKind : 'enforcer_check';

    // 2. Normalize `seat_role` to live `debate_enforcer_log_seat_role_check`
    const rawRole = typeof out.seat_role === 'string' ? out.seat_role.trim() : '';
    if (!rawRole) {
      if (out.rule === 'E-SYN') out.seat_role = 'synthesis';
      else if (out.rule === 'E-ASSUME' || out.rule === 'E-PRESS' || out.rule === 'E-CLOSECON') {
        out.seat_role = 'panel';
      } else {
        out.seat_role = null;
      }
    } else {
      out.seat_role = ALLOWED_ENFORCER_SEAT_ROLES.has(rawRole) ? rawRole : null;
    }

    // 3. Normalize `cure_status` to live `debate_enforcer_log_cure_status_check`
    const rawStatus = typeof out.cure_status === 'string' ? out.cure_status.trim() : '';
    if (out.kind === 'enforcer_check') {
      if (rawStatus) {
        out.cure_reason = prefixEnforcerReason(rawStatus, out.cure_reason);
      }
      out.cure_status = null;
    } else if (!rawStatus) {
      out.cure_status = null;
    } else if (ALLOWED_ENFORCER_CURE_STATUS.has(rawStatus)) {
      // NEW-TS1-6 / Blocking #4: when `E-GATE` cured the seat, intermediate `E-REREAD` `pkgDLU`
      // rows routed to Gate are downgraded from `UNCURED` to `RECORD-ONLY` (preserving `UNCURED` when Gate fails).
      if (
        rawStatus === 'UNCURED' &&
        String(out.rule || '').trim() === 'E-REREAD' &&
        gateCuredSeats.has(out.seat)
      ) {
        out.cure_reason = prefixEnforcerReason('ROUTED TO GATE (CURED)', out.cure_reason);
        out.cure_status = 'RECORD-ONLY';
      } else {
        out.cure_status = rawStatus;
      }
    } else if (rawStatus === 'NOT APPLIED') {
      out.cure_reason = prefixEnforcerReason('NOT APPLIED', out.cure_reason);
      // NEW-TS1-6: when `E-GATE` cured the seat, intermediate `E-APPLY NOT APPLIED` is RECORD-ONLY, not UNCURED.
      out.cure_status =
        String(out.rule || '').trim() === 'E-APPLY' && gateCuredSeats.has(out.seat)
          ? 'RECORD-ONLY'
          : 'UNCURED';
    } else {
      out.cure_reason = prefixEnforcerReason(rawStatus, out.cure_reason);
      out.cure_status = null;
    }

    const tag = `row ${idx + 1} of the run log: seat ${out.seat}, kind ${out.kind}, rule ${out.rule}, item ${out.item}`;
    if (typeof out.prompt_sent === 'string' && out.prompt_sent.length >= 2000) {
      const prev = seenPrompt.get(out.prompt_sent);
      if (prev) out.prompt_sent = `[SAME prompt_sent AS ${prev}]`;
      else seenPrompt.set(out.prompt_sent, tag);
    }
    if (typeof out.full_reply === 'string' && out.full_reply.length >= 2000) {
      const prev = seenReply.get(out.full_reply);
      if (prev) out.full_reply = `[SAME full_reply AS ${prev}]`;
      else seenReply.set(out.full_reply, tag);
    }
    return out;
  });
}

/**
 * Stage 10 (`EARLY_SAVE`): persists the debate row BEFORE panel judging on fresh runs
 * using exact live `{ payload }` RPC contract so `debate_id` exists early and
 * `Failure Salvage` knows `save_failed`.
 */
export async function stageEarlySave(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  try {
    const res = await transports.db.recordDebateRow({
      payload: buildRecordDebateRowBody(cp, false),
    });
    return {
      ...cp,
      debate_id: res.debate_id,
      save_failed: false,
      stage_cursor: 'PANEL_BUILD',
    };
  } catch (err) {
    console.error('[debate-engine-ts] EARLY_SAVE record_debate_row failed:', err);
    return {
      ...cp,
      save_failed: true,
      stage_cursor: 'PANEL_BUILD',
    };
  }
}

/**
 * Stage 21 (`PERSIST_AND_DRIVE`):
 * - If `regrade_dry`: calls ONLY `record_replay_judgments({ p_rows })` and completes without touching Drive.
 * - Normal run: executes all 6 live Postgres RPCs in exact live order with fail-closed assertions,
 *   then uploads the 14-section Markdown transcript to Drive (`protocol_backup_supremacy`).
 */
export async function stagePersistAndDrive(
  cp: DebateCheckpoint,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const allJudgments = [
    ...cp.panel_judgments,
    ...cp.alt1_judgments,
    ...cp.alt2_judgments,
  ];
  const seated = allJudgments.filter(j => !j.removed);
  const removed = allJudgments.filter(j => j.removed);

  if (cp.flags.regrade_dry) {
    await transports.db.recordReplayJudgments({
      p_rows: allJudgments.map(j => ({
        debate_id: cp.debate_id,
        judge_seat: j.seat,
        judge_api_model: j.api_model,
        verdict_tag: j.framework_verdict || null,
        defense_standing: j.defense_standing || null,
        challenge_standing: j.challenge_standing || null,
        conceded_links: j.conceded_links,
        challenger_conceded_links: j.challenger_conceded_links,
        finish_reason: j.finish_reason ?? null,
        verdict_raw: j.raw_text,
        run_token: cp.run_token,
        rulebook: cp.request.rulebook || null,
        exec_id: cp.run_token,
        result_line: j.engine_result_word || null,
        exclusivity_line: null,
      })),
    });
    return {
      ...cp,
      stage_cursor: 'DONE',
      done: true,
    };
  }

  let debateId = cp.debate_id;
  if (debateId == null) {
    const savedRow = await transports.db.recordDebateRow({
      payload: buildRecordDebateRowBody(cp, false),
    });
    debateId = savedRow.debate_id;
  }

  // 1. odv1_record_panel_substitution
  if (cp.panel_substitution) {
    const subRes = await transports.db.recordPanelSubstitution({
      p_debate_id: debateId,
      p_substitution: {
        slot: cp.panel_substitution.slot,
        failed_seat: cp.panel_substitution.failed_seat,
        substitute: cp.panel_substitution.substitute,
        failure_kind: cp.panel_substitution.failure_kind || 'error',
        detail: cp.panel_substitution.detail || cp.panel_substitution.reason,
        at: cp.panel_substitution.at || new Date().toISOString(),
        reason: cp.panel_substitution.reason,
        http_status: cp.panel_substitution.http_status ?? null,
        body_chars: cp.panel_substitution.body_chars ?? null,
        retried: Boolean(cp.panel_substitution.retried),
      },
    });
    if (subRes && typeof subRes === 'object' && (subRes as { ok?: boolean }).ok === false) {
      throw new Error('FAIL-CLOSED: odv1_record_panel_substitution returned ok=false');
    }
  }

  // 2. odv1_record_panel_alternates
  const altSeated = [...cp.alt1_judgments, ...cp.alt2_judgments].filter(j => !j.removed);
  if (cp.alt1_judgments.length || cp.alt2_judgments.length) {
    const pAlternates = altSeated.map((a, idx) => ({
      removed_seat: removed[idx]?.seat || 'unknown',
      alternate_seat: a.seat,
      alternate_api_model: a.api_model,
    }));
    const pDrvRemoved = removed.map((r, idx) => ({
      seat: r.seat,
      replaced_by: altSeated[idx]?.seat || null,
      verdict_raw: r.raw_text,
    }));
    const altRes = await transports.db.recordPanelAlternates({
      p_debate_id: debateId,
      p_alternates: pAlternates,
      p_drv_removed: pDrvRemoved,
    });
    if (altRes && typeof altRes === 'object' && (altRes as { ok?: boolean }).ok === false) {
      throw new Error('FAIL-CLOSED: odv1_record_panel_alternates returned ok=false');
    }
  }

  // 3. record_debate_judgment (for seated judgments; assert recorded && !truncated when returned)
  const judgmentsToWrite = seated.length ? seated : allJudgments;
  for (const j of judgmentsToWrite) {
    const jRes = await transports.db.recordDebateJudgment({
      payload: {
        debate_id: debateId,
        judge_seat: j.seat,
        judge_api_model: j.api_model,
        verdict_raw: j.raw_text,
        verdict_tag: j.framework_verdict,
        defense_standing: j.defense_standing,
        challenge_standing: j.challenge_standing,
        conceded_links: j.conceded_links,
        challenger_conceded_links: j.challenger_conceded_links,
        finish_reason: j.finish_reason ?? null,
        drv_uncured: j.drv_uncured,
        conceded_split: j.conceded_split ?? null,
      },
    });
    if (jRes && typeof jRes === 'object') {
      const rec = jRes as { recorded?: boolean; truncated?: boolean };
      if (rec.recorded === false || rec.truncated === true) {
        throw new Error(`FAIL-CLOSED: record_debate_judgment failed for seat ${j.seat}: ${JSON.stringify(rec)}`);
      }
    }
  }

  // 4. record_enforcer_log (deduped >= 2000c prompt_sent/full_reply)
  if (cp.enforcer_log.length) {
    const dedupedRows = dedupeEnforcerLogRows(cp.enforcer_log);
    if (transports.db.recordEnforcerLogBatch && debateId != null) {
      await transports.db.recordEnforcerLogBatch({
        p_debate_id: debateId,
        p_run_token: cp.run_token,
        p_rows: dedupedRows,
      });
    } else {
      await transports.db.recordEnforcerLog(dedupedRows);
    }
  }

  // 5. derive_debate_outcome (exact live 1-parameter contract { p_debate_id } ONLY -- A-1; assert written !== false and judged_by parity)
  const derived = await transports.db.deriveDebateOutcome({
    p_debate_id: debateId,
  });
  if (derived.written === false) {
    throw new Error('FAIL-CLOSED: derive_debate_outcome returned written=false');
  }
  const panelEffective = seated.map(j => j.seat);
  if (Array.isArray(derived.judged_by) && derived.judged_by.length > 0) {
    const got = [...derived.judged_by].sort().join(',');
    const exp = [...panelEffective].sort().join(',');
    if (got !== exp) {
      throw new Error(`FAIL-CLOSED: derive_debate_outcome judged_by (${got}) !== panel_effective (${exp})`);
    }
  }

  // 6. record_debate_row_tokens (exact live p_input..p_calls deduped payload)
  const tokensPayload = buildDebateRowTokensPayload(cp.run_token, cp.call_costs, { salvage: false });
  const tokenRes = (await transports.db.recordDebateRowTokens(tokensPayload)) as
    | { run_cost_usd?: number | null }
    | void;
  let modelPrices: Array<Record<string, unknown>> | null = null;
  if (transports.db.readModelPrices) {
    try {
      modelPrices = await transports.db.readModelPrices();
    } catch {
      modelPrices = null;
    }
  }
  const runCostUsd =
    tokenRes && typeof tokenRes === 'object' && tokenRes.run_cost_usd != null
      ? Number(tokenRes.run_cost_usd)
      : null;

  // 7. Save to Drive (14-section Markdown + exact live filename)
  const updatedCp: DebateCheckpoint = {
    ...cp,
    debate_id: debateId,
    save_failed: false,
    panel_meta: {
      prompts_sent: cp.panel_meta?.prompts_sent || [],
      panel_effective: panelEffective,
      panel_expected: cp.panel_meta?.panel_expected || cp.seats?.panel_expected || [],
      pass_count: cp.panel_meta?.pass_count || 0,
      alt_needed: Boolean(cp.panel_meta?.alt_needed),
      panel_failed: cp.panel_meta?.panel_failed || null,
      derived_outcome: derived,
    },
  };
  const md = formatDebateMarkdown(updatedCp, false, { modelPrices, runCostUsd });
  const fileName = buildDriveFileName(updatedCp, false);
  const folderId = cp.drive_config?.folder_id || DRIVE_STUDY_FOLDER_ID;
  const uploaded = await transports.drive.createTextFile({
    folderId,
    name: fileName,
    content: md,
    convertToGoogleDocument: false,
  });

  return {
    ...updatedCp,
    drive_file_id: uploaded.fileId,
    drive_file_name: uploaded.name,
    stage_cursor: 'DONE',
    done: true,
  };
}

/**
 * `Failure Salvage` (`protocol_backup_supremacy`):
 * On any post-round stage failure, records ALL produced rounds (`claude_r1..challenger_r4`),
 * `synthesis`, `data_class='contested'`, `framework_verdict=null`, `quarantine_reason`, and
 * salvage tokens (`p_input..p_cache_read: null, p_calls`) to DB AND uploads
 * `INCOMPLETE - Debate [D v C] - <topic> - YYYY-MM-DD.md` to Drive.
 */
export async function runFailureSalvage(
  cp: DebateCheckpoint,
  errMsg: string,
  transports: OrchestratorTransports,
): Promise<DebateCheckpoint> {
  const failedCp: DebateCheckpoint = {
    ...cp,
    stage_cursor: 'FAILED',
    done: true,
    error: errMsg,
  };

  let debateId = cp.debate_id;
  if (!cp.save_failed && !cp.flags.regrade_dry) {
    try {
      const saved = await transports.db.recordDebateRow({
        payload: buildRecordDebateRowBody(failedCp, true, errMsg),
      });
      debateId = saved.debate_id;
    } catch {
      // Preserve salvage Drive write even if DB salvage fails.
    }
  }
  if (!cp.flags.regrade_dry) {
    try {
      const salvageTokens = buildDebateRowTokensPayload(cp.run_token, cp.call_costs, { salvage: true });
      await transports.db.recordDebateRowTokens(salvageTokens);
    } catch {
      // Best-effort token salvage.
    }
  }

  let driveId = cp.drive_file_id;
  let driveName = cp.drive_file_name;
  let salvageLanded = false;
  if (debateId !== cp.debate_id || cp.save_failed) salvageLanded = true;
  if (!cp.flags.regrade_dry) {
    const fileName = buildDriveFileName(failedCp, true);
    const folderId = cp.drive_config?.folder_id || DRIVE_STUDY_FOLDER_ID;
    try {
      const uploaded = await transports.drive.createTextFile({
        folderId,
        name: fileName,
        content: formatDebateMarkdown(failedCp, true),
        convertToGoogleDocument: false,
      });
      driveId = uploaded.fileId;
      driveName = uploaded.name;
      salvageLanded = true;
    } catch {
      // Do not throw unhandled out of stepDebate if Drive is unreachable during salvage.
    }
  }

  return {
    ...failedCp,
    debate_id: debateId,
    drive_file_id: driveId,
    drive_file_name: driveName,
    salvage_written: salvageLanded,
  };
}
