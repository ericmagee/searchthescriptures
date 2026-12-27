// Loads the engine of one commit into .engines/<commit>, with the switches of that same commit. Nothing is copied into a simulation.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export const SIM_ROOT = join(import.meta.dirname, '..');
const PATHS = ['supabase/functions/debate-engine-ts', 'vercel-dashboard/lib/working_builds.ts'];

export function engineDir(commit: string): { dir: string; sha: string } {
  const repo = join(SIM_ROOT, '..');
  const git = (...a: string[]) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
  let sha: string;
  try { sha = git('rev-parse', '--verify', `${commit}^{commit}`); }
  catch { throw new Error(`Engine version ${commit} is not in this copy of git. Fetch its branch first.`); }
  const dir = join(SIM_ROOT, '.engines', sha.slice(0, 12));
  if (!existsSync(join(dir, PATHS[0], 'orchestrator'))) {
    mkdirSync(dir, { recursive: true });
    const have = PATHS.filter(p => { try { git('cat-file', '-e', `${sha}:${p}`); return true; } catch { return false; } });
    execFileSync('bash', ['-c', `git archive ${sha} ${have.join(' ')} | tar x -C "${dir}"`], { cwd: repo });
  }
  return { dir, sha };
}

export async function loadEngine(commit: string, switches: Record<string, string> = {}) {
  const { dir, sha } = engineDir(commit);
  const wb = join(dir, PATHS[1]);
  let on: string[] = [];
  if (existsSync(wb)) { const m = await import(wb); on = m.putBuildsToWork(process.env); }
  const { about, ...live } = JSON.parse(readFileSync(join(SIM_ROOT, 'material/live_settings.json'), 'utf8'));
  Object.assign(process.env, live, switches);
  const base = join(dir, PATHS[0]);
  const runner = await import(join(base, 'orchestrator/runner.ts'));
  const parts = await import(join(base, 'core/sheet_parts.ts'));
  const transports = await import(join(base, 'orchestrator/transports.ts'));
  return { sha, base, on, runner, parts, transports };
}
