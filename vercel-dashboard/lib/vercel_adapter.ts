import { handleRequest, type EdgeRouterOptions } from '../engine/index.ts';

export interface VercelPlatformHooks {
  waitUntil?: (p: Promise<unknown>) => void;
  metric?: (name: string, value: number, attributes?: Record<string, string>) => void;
}

export function buildVercelRouterOptions(
  hooks: VercelPlatformHooks = {},
  overrides: Partial<EdgeRouterOptions> = {},
): EdgeRouterOptions {
  const recordMetric = hooks.metric;
  return {
    waitUntil: hooks.waitUntil,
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
