// A model plugged in at a slot. The page goes out by the engine's own road; the spend is booked before each call and may not pass the budget.
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';

const KEYS: Array<[string, string[]]> = [['openai', ['OPENAI_API_KEY']], ['anthropic', ['SIM_ANTHROPIC_KEY']], ['gemini', ['GEMINI_API_KEY', 'GOOGLE_API_KEY']], ['meta', ['META_API_KEY', 'META_API']], ['deepseek', ['DEEPSEEK_API_KEY']], ['mimo', ['MIMO_API_KEY', 'XIAOMI_API_KEY']], ['zai', ['ZAI_API_KEY', 'Z_AI_API_KEY']], ['minimax', ['MINIMAX_API_KEY', 'MiniMax_API']]]; // Direct vendor keys only (operator, 28 December): OpenRouter is not used, it causes time outs.
// Characters in a token, each a little under what the live debates measured, so that a price is not too small: judge pages 2.4; the debaters' pages at Claude 1.63 and 1.88.
const perToken = (fam: string) => fam === 'anthropic' ? 1.6 : 2.3;
/** The live road writes every page for Claude into its one-hour cache, which costs more than plain text. */
const inPrice = (fam: string, p: any) => fam === 'anthropic' ? Number(p.cache_write_1h_per_m || p.input_per_m) : Number(p.input_per_m);
const LIMIT = 1.5; // dollars: the most a run may spend without the operator's leave, his words of 28 December, 03:45 CST. A situation that names no budget has $1.

export function makeModels(engine: any, realFetch: typeof fetch, prices: any[], out: string, budget = 1) {
  const cap = Math.min(budget, LIMIT); let booked = 0, spent = 0; const T = engine.transports; const endpoints: any = {}; const hosts = new Set<string>();
  for (const [fam, names] of KEYS) { const key = names.map(n => process.env[n]).find(Boolean); if (key && T.DEFAULT_PROVIDER_URLS[fam]) { endpoints[fam] = { url: T.DEFAULT_PROVIDER_URLS[fam], apiKey: key }; hosts.add(new URL(T.DEFAULT_PROVIDER_URLS[fam]).host); } }
  const road = (async (u: any, o: any) => { const h = new URL(String(u?.url ?? u)).host; if (!hosts.has(h)) throw new Error(`SIMULATOR: ${h} is not a model provider; the road is closed`); return realFetch(u, o); }) as any;
  const llm = T.createLiveLlmTransport({ endpoints, fetchImpl: road, maxTries: 1 });
  const bare = (m: string) => String(m).split('/').pop()!.replace(/\./g, '-'); // the price list writes a dot in a name as a dash
  const call = async (req: any, slot: any) => {
    const fam = slot.fam || req.fam, model = slot.model || req.model; if (fam === 'openrouter') throw Object.assign(new Error('SIMULATOR: OpenRouter is not used; name the vendor itself (fam: anthropic, openai, ...). Nothing is sent.'), { simStop: true }); if (!endpoints[fam]) throw Object.assign(new Error(`SIMULATOR: no key for ${fam} in this container`), { simStop: true });
    const p = prices.find(x => bare(x.model) === bare(model)); if (!p) throw Object.assign(new Error(`SIMULATOR: no price for ${model}; it is not called without one`), { simStop: true });
    const inTok = Math.ceil(req.messages.reduce((n: number, m: any) => n + m.content.length, 0) / perToken(fam)), outTok = slot.max_tokens || Math.min(req.max_tokens || 32000, 32000);
    const most = (inTok * inPrice(fam, p) + outTok * p.output_per_m) / 1e6 * (Number(p.peak_mult) || 1);
    if (booked + most > cap) throw Object.assign(new Error(`SIMULATOR: this call may cost $${most.toFixed(3)}; with $${booked.toFixed(3)} booked it passes the budget of $${cap}. Not sent.`), { simStop: true });
    booked += most; const t = Date.now(); const note = (x: any) => appendFileSync(join(out, 'paid.jsonl'), JSON.stringify({ at: new Date().toISOString(), stage: req.stage, seat: req.seat, fam, model, most, ...x }) + '\n');
    try { const r = await llm.call({ ...req, fam, model, max_tokens: outTok }); const again = Math.min(r.cache_read_tokens || 0, r.prompt_tokens || 0); const c = r.cost_usd || (r.prompt_tokens && r.completion_tokens ? ((r.prompt_tokens - again) * inPrice(fam, p) + again * (p.cache_read_per_m ?? p.input_per_m) + r.completion_tokens * p.output_per_m) / 1e6 * (Number(p.peak_mult) || 1) : most); note({ paid: Number(c.toFixed(6)), ms: Date.now() - t, tokens: [r.prompt_tokens, r.completion_tokens], repeated: r.cache_read_tokens || 0, max_out: outTok, engine_max_out: req.max_tokens, finish: r.finish_reason, text: r.text }); booked += c - most; spent += c; /* A reply cut by this simulator's own limit, where the engine allows a longer one, says nothing about the model: stop, and do not pay for the second try. */ if (/length|max_tokens/.test(String(r.finish_reason)) && outTok < (req.max_tokens || 0)) throw Object.assign(new Error(`SIMULATOR: the reply was cut at ${outTok} tokens by the slot's own limit; the engine allows ${req.max_tokens}. Give the slot max_tokens.`), { simStop: true, wasPaid: true }); return { ...r, model_used: `${fam}/${model}` }; }
    catch (e: any) { if (e?.wasPaid) throw e; note({ ms: Date.now() - t, error: String(e?.message || e).slice(0, 400) }); /* A key that the vendor refuses costs nothing. */ if (/HTTP 40[13]\b/.test(String(e?.message))) booked -= most; else spent += most; throw e; }
  };
  /** The price of a call that is not sent. `about`: a reply of 6,000 tokens (or the slot's expect_tokens), and what repeats the last page of the same seat at the repeated-text price. `most`: the longest reply allowed, nothing repeated; this is what is booked. */
  const lastPage = new Map<string, string>();
  const quote = (req: any, slot: any) => { if ((slot.fam || req.fam) === 'openrouter') throw Object.assign(new Error('SIMULATOR: OpenRouter is not used; name the vendor itself.'), { simStop: true }); const model = slot.model || req.model, p = prices.find(x => bare(x.model) === bare(model)); if (!p) throw Object.assign(new Error(`SIMULATOR: no price for ${model}; it is not called without one`), { simStop: true });
    const page = req.messages.map((m: any) => m.content).join('\n'), before = lastPage.get(req.seat) || ''; let same = 0; while (same < before.length && before[same] === page[same]) same++; lastPage.set(req.seat, page); const again = p.cache_read_per_m != null && same > 5000 ? same : 0;
    const o = slot.max_tokens || Math.min(req.max_tokens || 32000, 32000), at = (t: number, rep: number) => ((page.length - rep) / perToken(slot.fam || req.fam) * inPrice(slot.fam || req.fam, p) + rep / perToken(slot.fam || req.fam) * (p.cache_read_per_m ?? 0) + t * p.output_per_m) / 1e6 * (Number(p.peak_mult) || 1);
    return { stage: req.stage, seat: req.seat, model, about: at(Math.min(slot.expect_tokens || 6000, o), again), most: at(o, 0) }; };
  return { call, quote, cap, spent: () => spent };
}
