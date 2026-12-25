const root = process.argv[2];
const { createLiveLlmTransport } = await import(root + '/supabase/functions/debate-engine-ts/orchestrator/transports.ts');
const cases = [
  ['HTTP 400 body says network', 400, {error:{message:'upstream network error contacting model'}}],
  ['HTTP 200 wrapped code 400 says network', 200, {error:{code:400,message:'Network error from provider'}}],
  ['HTTP 404 plain', 404, {error:{message:'not found'}}],
  ['HTTP 503', 503, {error:{message:'unavailable'}}],
];
for (const [name, status, body] of cases) {
  let n = 0;
  const t = createLiveLlmTransport({ endpoints: { openai: { url: 'https://x/v1/chat/completions', apiKey: 'k' } }, waitBetweenTriesMs: 0,
    fetchImpl: async () => { n++; return { ok: status < 400, status, text: async () => JSON.stringify(body), json: async () => body }; } });
  try { await t.call({ fam: 'openai', model: 'gpt-x', messages: [{role:'user',content:'hi'}], stage: 'probe' }); } catch (e) {}
  console.log(name, '-> calls', n);
}
