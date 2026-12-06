import { metric, waitUntil } from '@vercel/functions';
import { dispatchVercelDebateRequest } from '../../lib/vercel_adapter.ts';

export const maxDuration = 800;

export async function POST(request: Request): Promise<Response> {
  return await dispatchVercelDebateRequest(request, { waitUntil, metric });
}
