import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { SCHEMA_VERSION, SERVICE_NAME, SERVICE_VERSION, SUPPORTED_HANDLERS, canonicalJson, sha256Hex } from '../src/contracts.ts';
import { createEngineServer } from '../src/server.ts';
import { auditRulings382And383 } from './rulings382_383_audit.ts';

interface HttpReply {
  status: number;
  headers: http.IncomingHttpHeaders;
  bodyText: string;
  json: Record<string, unknown>;
}

async function requestJson(
  port: number,
  method: string,
  urlPath: string,
  body?: string,
  headers: Record<string, string> = {},
): Promise<HttpReply> {
  return await new Promise((resolve, reject) => {
    const req = http.request(
      {
        host: '127.0.0.1',
        port,
        method,
        path: urlPath,
        headers: {
          ...(body !== undefined ? { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(body)) } : {}),
          ...headers,
        },
      },
      res => {
        const chunks: Buffer[] = [];
        res.on('data', c => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
        res.on('end', () => {
          const bodyText = Buffer.concat(chunks).toString('utf8');
          let json: Record<string, unknown> = {};
          try {
            json = JSON.parse(bodyText) as Record<string, unknown>;
          } catch {
            // keep empty
          }
          resolve({ status: res.statusCode || 0, headers: res.headers, bodyText, json });
        });
      },
    );
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

test('Rulings 382/383 static neutrality audit passes with zero unauthorized corpus/guard literals', () => {
  const audit = auditRulings382And383();
  assert.equal(audit.ok, true, `Unexpected Rulings 382/383 violations: ${JSON.stringify(audit.violations)}`);
  assert.ok(audit.scanned_files.length >= 9);
});

test('HTTP server contract: /health, all 7 /v1/execute/:handler routes, schema/auth/size/FAIL-CLOSED errors', async () => {
  const openServer = createEngineServer({ gitSha: 'testsha' });
  await new Promise<void>(r => openServer.listen(0, '127.0.0.1', () => r()));
  const openPort = (openServer.address() as { port: number }).port;

  const securedServer = createEngineServer({ authToken: 'phase0-secret', maxBodyBytes: 2048, gitSha: 'secsha' });
  await new Promise<void>(r => securedServer.listen(0, '127.0.0.1', () => r()));
  const secPort = (securedServer.address() as { port: number }).port;

  try {
    // 1. /health
    const h = await requestJson(openPort, 'GET', '/health');
    assert.equal(h.status, 200);
    assert.equal(h.headers['x-schema-version'], SCHEMA_VERSION);
    assert.equal(h.headers['x-service-version'], SERVICE_VERSION);
    assert.equal(h.headers['x-engine-sha'], 'testsha');
    assert.equal(h.json.ok, true);
    assert.equal(h.json.service, SERVICE_NAME);
    assert.deepEqual(h.json.handlers, [...SUPPORTED_HANDLERS]);

    // 2. All 7 handlers succeed with 200 + matching output_sha256
    const validPayloads: Record<(typeof SUPPORTED_HANDLERS)[number], Record<string, unknown>> = {
      'panel-check': {
        init_seats: { run_token: 'CONTRACT-1' },
        panel_build: {
          judges: [
            { seat: 'sonnet', api_model: 'm1', body: {} },
            { seat: 'gpt', api_model: 'm2', body: {} },
            { seat: 'gemini', api_model: 'm3', body: {} },
          ],
        },
        slots: [
          [{ choices: [{ message: { content: JSON.stringify({ verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 1 }) } }] }],
          [{ choices: [{ message: { content: JSON.stringify({ verdict_tag: 'HELD', defense_standing: 'SELF-SUPPORTED', challenge_standing: 'COLLAPSED', conceded_links: 0, challenger_conceded_links: 1 }) } }] }],
          [{ choices: [{ message: { content: JSON.stringify({ verdict_tag: 'PARTIAL', defense_standing: 'PROP-DEPENDENT', challenge_standing: 'PROP-DEPENDENT', conceded_links: 1, challenger_conceded_links: 1 }) } }] }],
        ],
      },
      'assume-check-build': {
        init_seats: { run_token: 'CONTRACT-2' },
        resolve_seats: { enforcer: { api_model: 'deepseek/deepseek-v3.2', max_tokens: 8000 } },
        final_output: { gr1: '', gr2: 'none', cr1: '', cr2: '', cr3: 'none', dr3: '' },
      },
      'reread-build': {
        scope: 'panel',
        send_back_record: { run_token: 'CONTRACT-3', sb_items: [] },
        judge_enforcer_build: [],
      },
      'reread-record': {
        scope: 'alternate',
        reread_build: [{ rr_skip: true, rr_why: 'none', not_checked: [] }],
        now_iso: '2026-11-28T00:00:00.000Z',
      },
      'resend-build': {
        scope: 'r2',
        enforcer_build: [{ je_skip: true }],
        enforcer_responses: [],
      },
      'es2-adjudicate': {
        scope: 'panel',
        s2_build: [],
        s2_responses: [],
        rows: [],
      },
      'sendback-extract': {
        operation: 'classify_eans_pair',
        grade: 'FAILS',
        right: 'MEETS',
      },
    };

    for (const handler of SUPPORTED_HANDLERS) {
      const r = await requestJson(
        openPort,
        'POST',
        `/v1/execute/${handler}`,
        JSON.stringify({ schema_version: SCHEMA_VERSION, input: validPayloads[handler] }),
      );
      assert.equal(r.status, 200, `${handler} returned ${r.status}: ${r.bodyText}`);
      assert.equal(r.json.ok, true);
      assert.equal(r.json.handler, handler);
      assert.equal(r.json.schema_version, SCHEMA_VERSION);
      assert.equal(r.json.output_sha256, sha256Hex(canonicalJson(r.json.data)));
    }

    // 3. Error & fail-closed contracts
    const badJson = await requestJson(openPort, 'POST', '/v1/execute/panel-check', '{not json');
    assert.equal(badJson.status, 400);
    assert.equal(badJson.json.code, 'INVALID_JSON');

    const emptyBody = await requestJson(openPort, 'POST', '/v1/execute/panel-check', '   ');
    assert.equal(emptyBody.status, 400);
    assert.equal(emptyBody.json.code, 'EMPTY_BODY');

    const arrayBody = await requestJson(openPort, 'POST', '/v1/execute/panel-check', '[]');
    assert.equal(arrayBody.status, 400);
    assert.equal(arrayBody.json.code, 'INVALID_BODY');

    const badMethod = await requestJson(openPort, 'GET', '/v1/execute/panel-check');
    assert.equal(badMethod.status, 405);
    assert.equal(badMethod.json.code, 'METHOD_NOT_ALLOWED');

    const badHandler = await requestJson(
      openPort,
      'POST',
      '/v1/execute/nonexistent',
      JSON.stringify({ schema_version: SCHEMA_VERSION, input: {} }),
    );
    assert.equal(badHandler.status, 404);
    assert.equal(badHandler.json.code, 'UNKNOWN_HANDLER');

    const missingRoute = await requestJson(openPort, 'GET', '/unknown');
    assert.equal(missingRoute.status, 404);

    const missingSchema = await requestJson(openPort, 'POST', '/v1/execute/panel-check', JSON.stringify({ input: {} }));
    assert.equal(missingSchema.status, 422);
    assert.equal(missingSchema.json.code, 'MISSING_SCHEMA_VERSION');

    const mismatchSchema = await requestJson(
      openPort,
      'POST',
      '/v1/execute/panel-check',
      JSON.stringify({ schema_version: 'wrong-v0', input: {} }),
    );
    assert.equal(mismatchSchema.status, 422);
    assert.equal(mismatchSchema.json.code, 'SCHEMA_VERSION_MISMATCH');

    const missingInput = await requestJson(
      openPort,
      'POST',
      '/v1/execute/panel-check',
      JSON.stringify({ schema_version: SCHEMA_VERSION }),
    );
    assert.equal(missingInput.status, 422);
    assert.equal(missingInput.json.code, 'MISSING_INPUT');

    const failClosed = await requestJson(
      openPort,
      'POST',
      '/v1/execute/panel-check',
      JSON.stringify({
        schema_version: SCHEMA_VERSION,
        input: {
          init_seats: { run_token: 'FC-TEST' },
          panel_build: {
            judges: [
              { seat: 'sonnet', body: {} },
              { seat: 'gpt', body: {} },
              { seat: 'gemini', body: {} },
            ],
          },
          resolve_seats: { reserve: null },
          slots: [[{ error: { code: 403, message: 'Forbidden' } }], [{}], [{}]],
        },
      }),
    );
    assert.equal(failClosed.status, 422);
    assert.equal(failClosed.json.code, 'FAIL_CLOSED');
    assert.match(String(failClosed.json.error), /^FAIL-CLOSED:/);

    // 4. Auth + 413 checks
    const noAuth = await requestJson(
      secPort,
      'POST',
      '/v1/execute/sendback-extract',
      JSON.stringify({ schema_version: SCHEMA_VERSION, input: { operation: 'format_why', cure_reason: 'ENFORCER DISAGREE: x' } }),
    );
    assert.equal(noAuth.status, 401);
    assert.equal(noAuth.json.code, 'UNAUTHORIZED');

    const wrongAuth = await requestJson(
      secPort,
      'POST',
      '/v1/execute/sendback-extract',
      JSON.stringify({ schema_version: SCHEMA_VERSION, input: { operation: 'format_why', cure_reason: 'ENFORCER DISAGREE: x' } }),
      { authorization: 'Bearer wrong-token!' },
    );
    assert.equal(wrongAuth.status, 401);

    const okAuth = await requestJson(
      secPort,
      'POST',
      '/v1/execute/sendback-extract',
      JSON.stringify({ schema_version: SCHEMA_VERSION, input: { operation: 'format_why', cure_reason: 'ENFORCER DISAGREE: x' } }),
      { authorization: 'Bearer phase0-secret' },
    );
    assert.equal(okAuth.status, 200);
    assert.deepEqual(okAuth.json.data, { why: 'x' });

    const tooBig = await requestJson(
      secPort,
      'POST',
      '/v1/execute/sendback-extract',
      JSON.stringify({ schema_version: SCHEMA_VERSION, input: { operation: 'format_why', cure_reason: 'a'.repeat(3000) } }),
      { authorization: 'Bearer phase0-secret' },
    );
    assert.equal(tooBig.status, 413);
    assert.equal(tooBig.json.code, 'PAYLOAD_TOO_LARGE');
  } finally {
    await new Promise<void>(r => openServer.close(() => r()));
    await new Promise<void>(r => securedServer.close(() => r()));
  }
});
