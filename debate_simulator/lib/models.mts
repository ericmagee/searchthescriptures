// A model plugged in at a slot. The page goes out by the engine's own road; the spend is booked before each call and may not pass the budget.
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';

const KEYS: Array<[string, string[]]> = [['openai', ['OPENAI_API_KEY']], ['anthropic', ['ANTHROPIC_API_KEY']], ['gemini', ['GEMINI_API_KEY', 'GOOGLE_API_KEY']], ['meta', ['META_API_KEY', 'META_API']], ['deepseek', ['DEEPSEEK_API_KEY']], ['mimo', ['MIMO_API_KEY', 'XIAOMI_API_KEY']], ['zai', ['ZAI_API_KEY', 'Z_AI_API_KEY']], ['openrouter', ['OPENROUTER_API_KEY']]];
const LIMIT = 1; // dollars a run, by the specification (Wall 20188, line 12)

export function makeModels(engine: any, realFetch: typeof fetch, prices: any[], out: string, budget = LIMIT) {
  const cap = Math.min(budget, LIMIT); let booked = 0, spent = 0; const T = engine.transports; const endpoints: any = {}; const hosts = new Set<string>();
  for (const [fam, names] of KEYS) { const key = names.map(n => process.env[n]).find(Boolean); if (key && T.DEFAULT_PROVIDER_URLS[fam]) { endpoints[fam] = { url: T.DEFAULT_PROVIDER_URLS[fam], apiKey: key }; hosts.add(new URL(T.DEFAULT_PROVIDER_URLS[fam]).host); } }
  const road = (async (u: any, o: any) => { const h = new URL(String(u?.url ?? u)).host; if (!hosts.has(h)) throw new Error(`SIMULATOR: ${h} is not a model provider; the road is closed`); return realFetch(u, o); }) as any;
  const llm = T.createLiveLlmTransport({ endpoints, fetchImpl: road, maxTries: 1 });
  const bare = (m: string) => String(m).split('/').pop()!;
  const call = async (req: any, slot: any) => {
    const fam = slot.fam || req.fam, model = slot.model || req.model; if (!endpoints[fam]) throw Object.assign(new Error(`SIMULATOR: no key for ${fam} in this container`), { simStop: true });
    const p = prices.find(x => bare(x.model) === bare(model)); if (!p) throw Object.assign(new Error(`SIMULATOR: no price for ${model}; it is not called without one`), { simStop: true });
    const inTok = Math.ceil(req.messages.reduce((n: number, m: any) => n + m.content.length, 0) / 3.2), outTok = slot.max_tokens || Math.min(req.max_tokens || 32000, 32000);
    const most = (inTok * p.input_per_m + outTok * p.output_per_m) / 1e6 * (Number(p.peak_mult) || 1);
    if (booked + most > cap) throw Object.assign(new Error(`SIMULATOR: this call may cost $${most.toFixed(3)}; with $${booked.toFixed(3)} booked it passes the budget of $${cap}. Not sent.`), { simStop: true });
    booked += most; const t = Date.now(); const note = (x: any) => appendFileSync(join(out, 'paid.jsonl'), JSON.stringify({ at: new Date().toISOString(), stage: req.stage, seat: req.seat, fam, model, most, ...x }) + '\n');
    try { const r = await llm.call({ ...req, fam, model, max_tokens: outTok }); note({ ms: Date.now() - t, tokens: [r.prompt_tokens, r.completion_tokens], finish: r.finish_reason, text: r.text }); const c = r.cost_usd || (r.prompt_tokens && r.completion_tokens ? (r.prompt_tokens * p.input_per_m + r.completion_tokens * p.output_per_m) / 1e6 * (Number(p.peak_mult) || 1) : most); booked += c - most; spent += c; return { ...r, model_used: `${fam}/${model}` }; }
    catch (e: any) { note({ ms: Date.now() - t, error: String(e?.message || e).slice(0, 400) }); spent += most; throw e; }
  };
  /** The price of a call that is not sent: `about` with a reply of 6,000 tokens (or the slot's expect_tokens), `most` with the longest one allowed. */
  const quote = (req: any, slot: any) => { const model = slot.model || req.model, p = prices.find(x => bare(x.model) === bare(model)); if (!p) throw Object.assign(new Error(`SIMULATOR: no price for ${model}; it is not called without one`), { simStop: true });
    const i = Math.ceil(req.messages.reduce((n: number, m: any) => n + m.content.length, 0) / 3.2), o = slot.max_tokens || Math.min(req.max_tokens || 32000, 32000), at = (t: number) => (i * p.input_per_m + t * p.output_per_m) / 1e6 * (Number(p.peak_mult) || 1); return { stage: req.stage, seat: req.seat, model, about: at(Math.min(slot.expect_tokens || 6000, o)), most: at(o) }; };
  return { call, quote, cap, spent: () => spent };
}
