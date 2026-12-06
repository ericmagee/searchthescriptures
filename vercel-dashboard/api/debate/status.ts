import { metric, waitUntil } from '@vercel/functions';
import { dispatchVercelDebateRequest } from '../../lib/vercel_adapter.ts';

export async function GET(request: Request): Promise<Response> {
  return await dispatchVercelDebateRequest(request, { waitUntil, metric });
}
