import { handleRequest, type EdgeRouterOptions } from '../engine/index.ts';

export interface VercelPlatformHooks {
  waitUntil?: (p: Promise<unknown>) => void;
  metric?: (name: string, value: number, attributes?: Record<string, string>) => void;
  /** Optional env override for offline tests (defaults to `globalThis.process?.env`). */
  env?: Record<string, string | undefined>;
  /** Optional fetch implementation for the Supabase `odv1_chain_ts_step` relay POST. */
  fetchImpl?: typeof fetch;
  /** Optional retry backoff delays in ms for the `odv1_chain_ts_step` relay POST (default `[2000, 5000]`). */
  chainRetryDelaysMs?: number[];
}

function readNodeEnv(key: string, envOverride?: Record<string, string | undefined>): string | undefined {
  if (envOverride && key in envOverride) return envOverride[key];
  const g = globalThis as Record<string, unknown>;
  const proc = g.process as { env?: Record<string, string | undefined> } | undefined;
  return proc?.env?.[key];
}

function createPgNetChainHook(
  supabaseUrl: string,
  serviceRoleKey: string,
  fetchFn: typeof fetch,
  delays: number[],
): NonNullable<EdgeRouterOptions['onAutoChain']> {
  const rpcUrl = `${supabaseUrl.replace(/\/+$/, '')}/rest/v1/rpc/odv1_chain_ts_step`;
  const maxAttempts = delays.length + 1;

  return async (runToken, _stepUrl, _authHeader, expectedStage) => {
    const payload = JSON.stringify({
      p_run_token: runToken,
      p_expected_stage: expectedStage || '',
    });
    const headers: Record<string, string> = {
      'content-type': 'application/json',
      apikey: serviceRoleKey,
      authorization: `Bearer ${serviceRoleKey}`,
    };

    let lastErr: Error | null = null;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      let nonRetryable = false;
      try {
        const res = await fetchFn(rpcUrl, {
          method: 'POST',
          headers,
          body: payload,
        });
        if (res.ok) return;
        const bodyText = await res.text().catch(() => '');
        const err = new Error(
          `odv1_chain_ts_step RPC HTTP ${res.status}${bodyText ? `: ${bodyText.slice(0, 180)}` : ''}`,
        );
        if ((res.status >= 500 || res.status === 429) && attempt < maxAttempts) {
          lastErr = err;
          const waitMs = delays[attempt - 1] ?? 2000;
          if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
          continue;
        }
        nonRetryable = res.status >= 400 && res.status < 500 && res.status !== 429;
        throw err;
      } catch (err) {
        lastErr = err instanceof Error ? err : new Error(String(err));
        if (!nonRetryable && attempt < maxAttempts) {
          const waitMs = delays[attempt - 1] ?? 2000;
          if (waitMs > 0) await new Promise(r => setTimeout(r, waitMs));
          continue;
        }
        throw lastErr;
      }
    }
    throw lastErr || new Error('odv1_chain_ts_step RPC failed');
  };
}

export function buildVercelRouterOptions(
  hooks: VercelPlatformHooks = {},
  overrides: Partial<EdgeRouterOptions> = {},
): EdgeRouterOptions {
  const recordMetric = hooks.metric;
  const supabaseUrl = (readNodeEnv('SUPABASE_URL', hooks.env) || '').trim();
  const serviceKey = (readNodeEnv('SUPABASE_SERVICE_ROLE_KEY', hooks.env) || '').trim();
  const fetchFn = overrides.fetchImpl || hooks.fetchImpl || globalThis.fetch;
  const retryDelays = overrides.chainRetryDelaysMs ?? hooks.chainRetryDelaysMs ?? [2000, 5000];

  const defaultOnAutoChain =
    !overrides.onAutoChain && supabaseUrl && serviceKey
      ? createPgNetChainHook(supabaseUrl, serviceKey, fetchFn, retryDelays)
      : undefined;

  return {
    waitUntil: hooks.waitUntil,
    onAutoChain: defaultOnAutoChain,
    onStageMetric(stage, outcome, durationMs) {
      if (!recordMetric) return;
      try {
        recordMetric('debate.stage.completed', 1, { stage, outcome });
        recordMetric('debate.stage.duration_ms', durationMs, { stage, outcome });
      } catch {
        // telemetry must never fail a debate stage
      }
    },
    ...overrides,
  };
}

export async function dispatchVercelDebateRequest(
  request: Request,
  hooks: VercelPlatformHooks = {},
  overrides: Partial<EdgeRouterOptions> = {},
): Promise<Response> {
  try {
    return await handleRequest(request, buildVercelRouterOptions(hooks, overrides));
  } catch (err) {
    console.error('[vercel-debate-api] uncaught route error:', err);
    const msg = err instanceof Error ? err.message : String(err);
    return new Response(
      JSON.stringify({ ok: false, error: msg, code: 'INTERNAL_ERROR' }),
      {
        status: 500,
        headers: { 'content-type': 'application/json; charset=utf-8' },
      },
    );
  }
}
