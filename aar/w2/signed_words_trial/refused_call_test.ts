// Free: the wire of the trial script, copied from it by text, against a server on this machine. No provider is called.
import fs from 'node:fs';
import http from 'node:http';
import { stripTypeScriptTypes } from 'node:module';
import { pathToFileURL } from 'node:url';

const [script, wt] = process.argv.slice(2);
const src = fs.readFileSync(script, 'utf8');
const from = src.indexOf('const refused =');
const to = src.indexOf('const seen: Row = {};');
const { refused, streamed } = new Function(stripTypeScriptTypes(src.slice(from, to)) + '\nreturn { refused, streamed };')();
const { createLiveLlmTransport } = await import(pathToFileURL(`${wt}/supabase/functions/debate-engine-ts/orchestrator/transports.ts`).href);
const { createNodeLongTimeoutFetch } = await import(pathToFileURL(`${wt}/vercel-dashboard/lib/vercel_adapter.ts`).href);
let asked = 0;
const server = http.createServer((q, r) => {
  asked++;
  const s = q.url!.split('/')[1];
  q.resume();
  q.on('end', () => {
    if (s === 'cut_before') return void q.socket.destroy();
    if (s === 'whole' || s === 'cut') {
      r.writeHead(200, { 'content-type': 'text/event-stream' });
      r.write('data: {"choices":[{"delta":{"content":"hello"}}]}\n\n');
      if (s === 'cut') return void setTimeout(() => q.socket.destroy(), 50);
      r.write('data: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":5,"completion_tokens":2}}\n\n');
      return void r.end('data: [DONE]\n\n');
    }
    r.writeHead(Number(s), { 'content-type': 'application/json' });
    r.end('{"error":{"message":"made"}}');
  });
});
await new Promise<void>(ok => server.listen(0, ok));
for (const s of ['400', '401', '403', '408', '429', '500', '502', '503', '504', '524', 'cut_before', 'cut', 'whole']) {
  const seen: any = {};
  asked = 0;
  const url = `http://127.0.0.1:${(server.address() as any).port}/${s}/x`;
  const t = createLiveLlmTransport({ endpoints: { openai: { apiKey: 'none', url } }, fetchImpl: streamed(createNodeLongTimeoutFetch(), seen), maxTries: 1, idleTimeoutMs: 5000 });
  let out = 'REPLY';
  try {
    await t.call({ seat: 'chatgpt', fam: 'openai', stage: 't', model: 'openai/gpt-6.1-terra', messages: [{ role: 'user', content: 'x' }], max_tokens: 9, timeout_ms: 8000 });
  } catch (e: any) {
    out = 'ERROR ' + e.message.slice(0, 70);
  }
  const money = out.startsWith('ERROR') ? (refused(seen) ? 'BOOKED 0' : 'BOOKED LARGEST') : 'AS COUNTED';
  console.log(s.padEnd(11), '| asked', asked, '| status', seen.status, '| replied', seen.replied, '|', money, '|', out);
}
server.closeAllConnections();
server.close();
