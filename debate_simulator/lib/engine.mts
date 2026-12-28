// Loads the engine of one commit into .engines/<commit>, with the switches of that same commit. Nothing is copied into a simulation.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

export const SIM_ROOT = join(import.meta.dirname, '..');
const PATHS = ['supabase/functions/debate-engine-ts', 'vercel-dashboard/lib/working_builds.ts'];

/** One pure function of the engine folds the same texts thousands of times. The copy remembers its answers; --exact runs the engine untouched. */
const EXACT = process.argv.includes('--exact') || process.env.SIM_EXACT === '1';
function remember(file: string) {
  const s = readFileSync(file, 'utf8'); const head = 'export function hasKsuCompanionInRound(';
  if (!s.includes(head)) return;
  writeFileSync(file, s.replace(head, 'function hasKsuCompanionInRoundPlain(') + `
const ksuKnown = new Map<string, Map<string, boolean>>();
export function hasKsuCompanionInRound(roundText: unknown, unit: KsuSentenceUnit, verseMap?: Record<string, string> | null): boolean {
  const t = String(roundText || ''); let m = ksuKnown.get(t); if (!m) { if (ksuKnown.size > 400) ksuKnown.clear(); ksuKnown.set(t, (m = new Map())); }
  let k = [unit.b, unit.c, unit.v1, unit.v2, unit.a, unit.z, verseMap ? 1 : 0].join('|');
  if (verseMap) for (let v = unit.a; v <= unit.z; v++) k += '|' + (verseMap[unit.b + '|' + unit.c + '|' + v] ?? '');
  let r = m.get(k); if (r === undefined) m.set(k, (r = hasKsuCompanionInRoundPlain(roundText, unit, verseMap))); return r;
}
`);
}

export function engineDir(commit: string): { dir: string; sha: string } {
  const repo = join(SIM_ROOT, '..');
  const git = (...a: string[]) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
  let sha: string;
  try { sha = git('rev-parse', '--verify', `${commit}^{commit}`); }
  catch { throw new Error(`Engine version ${commit} is not in this copy of git. Fetch its branch first.`); }
  const dir = join(SIM_ROOT, '.engines', sha.slice(0, 12) + (EXACT ? '_exact' : ''));
  if (!existsSync(join(dir, PATHS[0], 'orchestrator'))) {
    mkdirSync(dir, { recursive: true });
    const have = PATHS.filter(p => { try { git('cat-file', '-e', `${sha}:${p}`); return true; } catch { return false; } });
    execFileSync('bash', ['-c', `git archive ${sha} ${have.join(' ')} | tar x -C "${dir}"`], { cwd: repo });
    if (!EXACT && existsSync(join(dir, PATHS[0], 'core/cure.ts'))) remember(join(dir, PATHS[0], 'core/cure.ts'));
  }
  return { dir, sha };
}

export async function loadEngine(commit: string, switches: Record<string, string> = {}) {
  const { dir, sha } = engineDir(commit);
  const wb = join(dir, PATHS[1]);
  let on: string[] = [];
  if (existsSync(wb)) { const m = await import(wb); on = m.putBuildsToWork(process.env); }
  const { about, not_known = [], ...live } = JSON.parse(readFileSync(join(SIM_ROOT, 'material/live_settings.json'), 'utf8'));
  Object.assign(process.env, live, switches);
  const base = join(dir, PATHS[0]);
  const runner = await import(join(base, 'orchestrator/runner.ts'));
  const parts = await import(join(base, 'core/sheet_parts.ts'));
  const transports = await import(join(base, 'orchestrator/transports.ts'));
  return { sha, base, not_known: not_known.filter((k: string) => !(k in switches)), on, runner, parts, transports };
}
