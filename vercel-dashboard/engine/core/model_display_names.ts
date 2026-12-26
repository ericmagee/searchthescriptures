/**
 * Canonical full identifiable model display names (`Ruling 248`, `WALL-18181`, `#6976`).
 *
 * Rules:
 * - Stored keys (`chatgpt`, `sol`, `sol62`, `spark`, `ember11`, `glm`, `luna`, etc.) stay untouched.
 * - Lookups use exact whole-key matches only (never substring matches: `'sol'` never matches `'sol62'`).
 * - Every seat and checking model prints its full identifiable name on pages, transcripts, and checks.
 */

export const API_MODEL_DISPLAY_NAMES: Readonly<Record<string, string>> = Object.freeze({
  'gpt-6.1-terra': 'Terra 6.1',
  'gpt-6.1-sol': 'Sol 6.1',
  'gpt-6.2-sol': 'Sol 6.2',
  'gpt-6.3-astra': 'Astra 6.3',
  'gpt-6-luna': 'Luna 6',
  'muse-spark-1.3': 'Spark 1.3',
  'meta-muse-spark-1.3': 'Spark 1.3',
  'muse-spark': 'Spark 1.3',
  'muse-ember-1.1': 'Ember 1.1',
  'meta-muse-ember-1.1': 'Ember 1.1',
  'glm-5.3': 'GLM 5.3',
  'glm-5.3-flashx-legal': 'GLM 5.3 FlashX Legal',
  'glm-5.4': 'GLM 5.4',
  'deepseek-flash': 'DeepSeek V4.1 Flash',
  'deepseek-v4.1-flash': 'DeepSeek V4.1 Flash',
  'qwen4-max': 'Qwen 4 Max',
  'qwen-4-max': 'Qwen 4 Max',
  'grok-4.7': 'Grok 4.7',
  'ergo-1.0': 'Ergo 1.0',
  'minimax-m4': 'MiniMax M4',
  'gemini-helium': 'Gemini Helium',
  'gemini-4-neon': 'Gemini 4 Neon',
  'gemini-4-argon': 'Gemini 4 Argon',
  'gemini-4-hydrogen': 'Gemini 4 Hydrogen',
  'claude-opus-5.6': 'Opus 5.6',
  'claude-opus-5-6': 'Opus 5.6',
  'claude-sonnet-5.6': 'Sonnet 5.6',
  'claude-sonnet-5-6': 'Sonnet 5.6',
  'claude-opus-5.5': 'Opus 5.5',
  'claude-opus-5-5': 'Opus 5.5',
  'claude-sonnet-5.5': 'Sonnet 5.5',
  'claude-sonnet-5-5': 'Sonnet 5.5',
  'kimi-k3.2-flash': 'Kimi K3.2 Flash',
});

export const SEAT_DISPLAY_NAMES: Readonly<Record<string, string>> = Object.freeze({
  chatgpt: 'Terra 6.1',
  terra: 'Terra 6.1',
  sol: 'Sol 6.1',
  sol62: 'Sol 6.2',
  astra63: 'Astra 6.3',
  luna: 'Luna 6',
  spark: 'Spark 1.3',
  ember11: 'Ember 1.1',
  glm: 'GLM 5.3',
  glm_legal: 'GLM 5.3 FlashX Legal',
  glm54: 'GLM 5.4',
  deepseek: 'DeepSeek V4.1 Flash',
  deepseek_debate: 'DeepSeek V4.1 Flash',
  qwen4max: 'Qwen 4 Max',
  grok: 'Grok 4.7',
  ergo: 'Ergo 1.0',
  minimax4: 'MiniMax M4',
  helium: 'Gemini Helium',
  neon: 'Gemini 4 Neon',
  argon: 'Gemini 4 Argon',
  hydrogen: 'Gemini 4 Hydrogen',
  opus: 'Opus 5.6',
  sonnet: 'Sonnet 5.6',
  claude: 'Sonnet 5.6',
  claude_synthesis: 'Sonnet 5.6',
  kimi32flash: 'Kimi K3.2 Flash',
});

function lookupOwn(table: Readonly<Record<string, string>>, key: string): string | null {
  return Object.prototype.hasOwnProperty.call(table, key) ? table[key] : null;
}

/**
 * Resolves an exact API model slug (with optional leading `provider/` prefix) or exact seat key
 * to its full identifiable model display name. Returns trimmed input unchanged if unknown.
 */
export function displayModelName(id: string | null | undefined): string {
  const raw = String(id ?? '').trim();
  if (!raw) return '';
  const slug = (raw.split('/').pop() || '').trim().toLowerCase();
  return lookupOwn(API_MODEL_DISPLAY_NAMES, slug) ?? lookupOwn(SEAT_DISPLAY_NAMES, slug) ?? raw;
}

/**
 * Resolves a stored seat key (and optional API model slug) to its full identifiable display name.
 * Exact whole-key matching only; unknown keys pass through trimmed unchanged.
 */
export function displaySeatName(
  seat: string | null | undefined,
  apiModel?: string | null | undefined,
): string {
  const rawModel = String(apiModel ?? '').trim();
  if (rawModel) {
    const modelSlug = (rawModel.split('/').pop() || '').trim().toLowerCase();
    const byModel = lookupOwn(API_MODEL_DISPLAY_NAMES, modelSlug);
    if (byModel) return byModel;
  }
  const rawSeat = String(seat ?? '').trim();
  if (!rawSeat) return '';
  const seatLow = rawSeat.toLowerCase();
  const seatSlug = (seatLow.split('/').pop() || '').trim();
  return (
    lookupOwn(SEAT_DISPLAY_NAMES, seatLow) ??
    lookupOwn(API_MODEL_DISPLAY_NAMES, seatSlug) ??
    rawSeat
  );
}
