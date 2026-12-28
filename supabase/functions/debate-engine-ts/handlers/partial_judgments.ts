import { ContractError, PANEL_DEADLINE_MS, PROVIDER_TIMEOUT_MS } from '../core/contracts.ts';

const TAGS = new Set(['HELD', 'PARTIAL', 'BROKEN']);
const STAND = new Set(['SELF-SUPPORTED', 'UNBROKEN', 'KEYSTONE HELD', 'KEYSTONE NOT CHALLENGED', 'KEYSTONE BROKEN', 'KEYSTONE NULL', 'ONE LINK FAILED', 'UNPROVEN', 'PROP-DEPENDENT', 'COLLAPSED']);

export interface PartialJudgmentBodyPayload {
  debate_id?: number | string | null;
  judge_seat?: string;
  judge_api_model?: string | null;
  verdict_tag?: string;
  defense_standing?: string;
  challenge_standing?: string;
  conceded_links?: number;
  challenger_conceded_links?: number;
  conceded_split?: unknown;
  drv_uncured?: number | null;
  finish_reason?: string | null;
  verdict_raw?: string;
  [key: string]: unknown;
}

export interface PartialJudgmentsCollectInput {
  dry?: boolean;
  run_token?: string | null;
  debate_id?: number | string | null;
  /** Slot indices (0..2) whose normal Write Judgment already succeeded without error. */
  written_slots?: number[];
  alternate_merge_bodies?: Array<string | { payload?: PartialJudgmentBodyPayload }>;
  panel_cure_check_bodies?: Array<string | { payload?: PartialJudgmentBodyPayload }>;
  panel_payloads_bodies?: Array<string | { payload?: PartialJudgmentBodyPayload }>;
  /** Priority 4 fallback: raw provider responses per panel judge + optional reserve. */
  raw_slots?: Array<{
    seat: string;
    api_model?: string | null;
    raw_response: unknown;
  }>;
}

export interface PartialJudgmentsCollectResult {
  has_valid: boolean;
  count: number;
  bodies: string[];
  seats: string[];
  skipped_written: string[];
  source:
    | 'dry_skip'
    | 'no_debate_id'
    | 'Alternate Merge'
    | 'Panel Cure Check'
    | 'Panel Payloads'
    | 'raw_slots'
    | 'no_panel_build';
  debate_id: number | string | null;
  provider_timeout_ms: number;
  panel_deadline_ms: number;
}

function extractEnvelope(raw: unknown): { text: string; finish: string | null } | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.error) return null;
  if (Array.isArray(r.choices) && r.choices[0] && typeof r.choices[0] === 'object') {
    const c0 = r.choices[0] as { message?: { content?: unknown }; finish_reason?: unknown };
    if (c0.message && typeof c0.message.content === 'string' && c0.message.content.trim()) {
      return { text: c0.message.content, finish: c0.finish_reason != null ? String(c0.finish_reason) : null };
    }
  }
  if (Array.isArray(r.candidates) && r.candidates[0] && typeof r.candidates[0] === 'object') {
    const c0 = r.candidates[0] as {
      content?: { parts?: Array<{ thought?: boolean; text?: unknown }> };
      finishReason?: unknown;
    };
    if (c0.content && Array.isArray(c0.content.parts)) {
      const txt = c0.content.parts
        .filter(p => p && !p.thought && typeof p.text === 'string')
        .map(p => p.text as string)
        .join('');
      if (txt.trim()) {
        return { text: txt, finish: c0.finishReason != null ? String(c0.finishReason) : null };
      }
    }
  }
  return null;
}

function parseRawVerdictPayload(
  seat: string,
  apiModel: string | null | undefined,
  rawResp: unknown,
  debateId: number | string,
): PartialJudgmentBodyPayload | null {
  const env = extractEnvelope(rawResp);
  if (!env) return null;
  const txt = env.text;
  let s = txt.trim().replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '').trim();
  if (s[0] === '{' && !/\}\s*$/.test(s) && /"\s*$/.test(s)) s += '}';
  const a = s.indexOf('{');
  const b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  let obj: Record<string, unknown>;
  try {
    obj = JSON.parse(s.slice(a, b + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }
  const vt = String(obj.verdict_tag || '').toUpperCase();
  const ds = String(obj.defense_standing || '').toUpperCase();
  const cs = String(obj.challenge_standing || '').toUpperCase();
  const cl = Number(obj.conceded_links);
  const ccl = Number(obj.challenger_conceded_links);
  if (
    !TAGS.has(vt) ||
    !STAND.has(ds) ||
    !STAND.has(cs) ||
    !Number.isInteger(cl) ||
    cl < 0 ||
    !Number.isInteger(ccl) ||
    ccl < 0
  ) {
    return null;
  }
  return {
    debate_id: debateId,
    judge_seat: seat,
    judge_api_model: apiModel || null,
    verdict_tag: vt,
    defense_standing: ds,
    challenge_standing: cs,
    conceded_links: cl,
    challenger_conceded_links: ccl,
    ...(obj.conceded_split !== undefined ? { conceded_split: obj.conceded_split } : {}),
    drv_uncured: null,
    finish_reason: env.finish,
    verdict_raw: txt,
  };
}

/**
 * Pure TypeScript port of live Rev 41 `Partial Judgments Collect`:
 * - Skips when `dry === true` or `debate_id` is absent.
 * - Skips slots already written cleanly by `Write Judgment k`.
 * - Reuses `Alternate Merge -> Panel Cure Check -> Panel Payloads` bodies in priority order,
 *   or falls back to parsing raw panel/reserve slots, deduplicating by `judge_seat`.
 */
export function runPartialJudgmentsCollect(input: PartialJudgmentsCollectInput): PartialJudgmentsCollectResult {
  if (!input || typeof input !== 'object') {
    throw new ContractError(422, 'INVALID_INPUT', 'partial-judgments-collect input must be an object');
  }
  if (input.dry === true) {
    return {
      has_valid: false,
      count: 0,
      bodies: [],
      seats: [],
      skipped_written: [],
      source: 'dry_skip',
      debate_id: null,
      provider_timeout_ms: PROVIDER_TIMEOUT_MS,
      panel_deadline_ms: PANEL_DEADLINE_MS,
    };
  }
  const debateId = input.debate_id ?? null;
  if (debateId === null || debateId === undefined || debateId === '') {
    return {
      has_valid: false,
      count: 0,
      bodies: [],
      seats: [],
      skipped_written: [],
      source: 'no_debate_id',
      debate_id: null,
      provider_timeout_ms: PROVIDER_TIMEOUT_MS,
      panel_deadline_ms: PANEL_DEADLINE_MS,
    };
  }

  const writtenSlots = new Set<number>(
    Array.isArray(input.written_slots) ? input.written_slots.map(Number).filter(Number.isInteger) : [],
  );
  const writtenSeats = new Set<string>();
  if (Array.isArray(input.alternate_merge_bodies)) {
    for (const idx of writtenSlots) {
      const item = input.alternate_merge_bodies[idx];
      if (!item) continue;
      try {
        const obj = typeof item === 'string' ? JSON.parse(item) : item;
        const seat = obj?.payload?.judge_seat;
        if (typeof seat === 'string' && seat) writtenSeats.add(seat);
      } catch {
        // ignore malformed slot
      }
    }
  }

  const filterBodies = (
    rawList: Array<string | { payload?: PartialJudgmentBodyPayload }>,
    source: 'Alternate Merge' | 'Panel Cure Check' | 'Panel Payloads',
  ): PartialJudgmentsCollectResult => {
    const out: string[] = [];
    const seats: string[] = [];
    const seen = new Set<string>(writtenSeats);
    rawList.forEach((item, idx) => {
      if (writtenSlots.has(idx)) return;
      try {
        const obj = typeof item === 'string'
          ? (JSON.parse(item) as { payload?: PartialJudgmentBodyPayload })
          : (JSON.parse(JSON.stringify(item)) as { payload?: PartialJudgmentBodyPayload });
        const p = obj?.payload;
        if (!p || !p.judge_seat || !p.verdict_tag || seen.has(p.judge_seat)) return;
        seen.add(p.judge_seat);
        p.debate_id = p.debate_id ?? debateId;
        out.push(JSON.stringify({ payload: p }));
        seats.push(p.judge_seat);
      } catch {
        // ignore malformed item
      }
    });
    return {
      has_valid: out.length > 0,
      count: out.length,
      bodies: out,
      seats,
      skipped_written: [...writtenSeats],
      source,
      debate_id: debateId,
      provider_timeout_ms: PROVIDER_TIMEOUT_MS,
      panel_deadline_ms: PANEL_DEADLINE_MS,
    };
  };

  if (Array.isArray(input.alternate_merge_bodies) && input.alternate_merge_bodies.length) {
    return filterBodies(input.alternate_merge_bodies, 'Alternate Merge');
  }
  if (Array.isArray(input.panel_cure_check_bodies) && input.panel_cure_check_bodies.length) {
    return filterBodies(input.panel_cure_check_bodies, 'Panel Cure Check');
  }
  if (Array.isArray(input.panel_payloads_bodies) && input.panel_payloads_bodies.length) {
    return filterBodies(input.panel_payloads_bodies, 'Panel Payloads');
  }

  if (!Array.isArray(input.raw_slots) || !input.raw_slots.length) {
    return {
      has_valid: false,
      count: 0,
      bodies: [],
      seats: [],
      skipped_written: [...writtenSeats],
      source: 'no_panel_build',
      debate_id: debateId,
      provider_timeout_ms: PROVIDER_TIMEOUT_MS,
      panel_deadline_ms: PANEL_DEADLINE_MS,
    };
  }

  const out: string[] = [];
  const seats: string[] = [];
  const seen = new Set<string>(writtenSeats);
  input.raw_slots.forEach((slot, idx) => {
    if (writtenSlots.has(idx) || !slot || !slot.seat || seen.has(slot.seat)) return;
    const parsed = parseRawVerdictPayload(slot.seat, slot.api_model, slot.raw_response, debateId);
    if (!parsed) return;
    seen.add(slot.seat);
    out.push(JSON.stringify({ payload: parsed }));
    seats.push(slot.seat);
  });

  return {
    has_valid: out.length > 0,
    count: out.length,
    bodies: out,
    seats,
    skipped_written: [...writtenSeats],
    source: 'raw_slots',
    debate_id: debateId,
    provider_timeout_ms: PROVIDER_TIMEOUT_MS,
    panel_deadline_ms: PANEL_DEADLINE_MS,
  };
}
