import { waitUntil } from '@vercel/functions';
import { handleKimiPreviewCheckRequest } from '../../lib/kimi_preview_check.ts';

export const maxDuration = 800;

export async function GET(request: Request): Promise<Response> {
  return await handleKimiPreviewCheckRequest(request, { waitUntil });
}
