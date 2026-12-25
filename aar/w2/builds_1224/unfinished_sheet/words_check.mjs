// node --experimental-strip-types words_check.mjs <repo root>: compares the message with draft 3, git 413241720, by string, in both engine copies.
import { execFileSync } from 'node:child_process';
const root = process.argv[2];
const md = execFileSync('git', ['-C', root, 'show', '413241720:fairjudge/w1/unfinished_sheet/missing_parts_words_w1_d3.md'], { encoding: 'utf8' });
const body = md.split('\n---\n')[1].trim();
const items = [{ kind: 'link', id: 'D2', side: 'DEFENDER', verse: '' }, { kind: 'answer_check', id: 'V5', side: 'DEFENDER', verse: 'Matthew 1:18' }, { kind: 'collision', id: 'P7', side: 'CHALLENGER', verse: 'Romans 1:3' }];
const want = body.replace('{{LIST}}', 'Link D2\nAnswer check V5 (Matthew 1:18)\nCollision P7 (Romans 1:3)');
for (const d of ['supabase/functions/debate-engine-ts', 'vercel-dashboard/engine']) {
  const { buildUnfinishedSheetUserPrompt: b } = await import(`${root}/${d}/prompts/panel_prompts.ts`);
  console.log(d, b(items, true, true).endsWith(want) && b(items, false, false).endsWith(want) ? 'SAME AS DRAFT 3' : 'DIFFERENT');
}
