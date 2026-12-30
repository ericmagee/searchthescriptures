// Loads the engine of one commit into .engines/<commit>, with the switches of that same commit. Nothing is copied into a simulation.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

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

export function archiveTo(repo: string, from: string, what: string[], dest: string): void {
  const tar = `${dest}.tar`;
  try {
    execFileSync('git', ['archive', '--format=tar', '-o', tar, from, ...(what.length ? ['--', ...what] : [])], { cwd: repo });
    execFileSync('tar', ['-xf', basename(tar), '-C', basename(dest)], { cwd: dirname(dest) });
  } finally {
    rmSync(tar, { force: true });
  }
}

/** `patch`: a file of changes in patches/, laid on this simulator's own copy of the commit. No branch and no commit of the engine holds it. A change that does not fit exactly stops the run. */
export function engineDir(commit: string, patch?: string): { dir: string; sha: string } {
  const repo = join(SIM_ROOT, '..');
  const git = (...a: string[]) => execFileSync('git', a, { cwd: repo, encoding: 'utf8', maxBuffer: 1 << 28 }).trim();
  let sha: string;
  try { sha = git('rev-parse', '--verify', `${commit}^{commit}`); }
  catch { throw new Error(`Engine version ${commit} is not in this copy of git. Fetch its branch first.`); }
  const dir = join(SIM_ROOT, '.engines', sha.slice(0, 12) + (EXACT ? '_exact' : '') + (patch ? `_${patch}_${createHash('md5').update(readFileSync(join(SIM_ROOT, 'patches', `${patch}.patch`))).digest('hex').slice(0, 6)}` : ''));
  if (!existsSync(join(dir, PATHS[0], 'orchestrator'))) {
    // Unpacked and patched aside, then put in place whole: two runs that start together cannot spoil it.
    const aside = `${dir}.${process.pid}`; mkdirSync(aside, { recursive: true });
    const have = PATHS.filter(p => { try { git('cat-file', '-e', `${sha}:${p}`); return true; } catch { return false; } });
    try { archiveTo(repo, sha, have, aside); } catch (e) { rmSync(aside, { recursive: true, force: true }); throw e; }
    if (patch) try { execFileSync('patch', ['-p1', '--fuzz=0', '--no-backup-if-mismatch', '-s', '-i', join(SIM_ROOT, 'patches', `${patch}.patch`)], { cwd: aside, encoding: 'utf8' }); } catch (e: any) { rmSync(aside, { recursive: true, force: true }); throw new Error(`SIMULATOR: ${patch} does not fit ${sha.slice(0, 9)}: ${String(e.stdout || e.message).slice(0, 400)}`); }
    if (!EXACT && existsSync(join(aside, PATHS[0], 'core/cure.ts'))) remember(join(aside, PATHS[0], 'core/cure.ts'));
    try { renameSync(aside, dir); } catch { rmSync(aside, { recursive: true, force: true }); }
  }
  return { dir, sha };
}

/** The live site runs the copy in vercel-dashboard/engine. A file that differs there from the copy played here is named, tests left out. */
export function copiesDiffer(sha: string): string[] {
  const tree = (path: string) => { try { return new Map(execFileSync('git', ['ls-tree', '-r', `${sha}:${path}`], { cwd: join(SIM_ROOT, '..'), encoding: 'utf8', maxBuffer: 1 << 26 }).trim().split('\n').map(l => { const [a, f] = l.split('\t'); return [f, a.split(' ')[2]] as const; }).filter(([f]) => /\.ts$/.test(f) && !/^(tests|migrations)\//.test(f))); } catch { return null; } };
  const a = tree(PATHS[0]), b = tree('vercel-dashboard/engine'); if (!a || !b) return ['vercel-dashboard/engine is not in this commit'];
  return [...new Set([...a.keys(), ...b.keys()])].filter(f => a.get(f) !== b.get(f));
}

export async function loadEngine(commit: string, switches: Record<string, string> = {}, patch?: string) {
  const { dir, sha } = engineDir(commit, patch);
  const wb = join(dir, PATHS[1]);
  let on: string[] = [];
  const { about, not_known = [], ...live } = JSON.parse(readFileSync(join(SIM_ROOT, 'material/live_settings.json'), 'utf8'));
  Object.assign(process.env, live); if (existsSync(wb)) { const m = await import(pathToFileURL(wb).href); on = m.putBuildsToWork(process.env); } // as on the live site: the build puts its own switches on, over the settings of the host
  Object.assign(process.env, switches);
  const base = join(dir, PATHS[0]);
  const runner = await import(pathToFileURL(join(base, 'orchestrator/runner.ts')).href);
  const parts = await import(pathToFileURL(join(base, 'core/sheet_parts.ts')).href);
  const transports = await import(pathToFileURL(join(base, 'orchestrator/transports.ts')).href);
  return { sha, base, not_known: not_known.filter((k: string) => !(k in switches) && process.env[k] === undefined), on, runner, parts, transports };
}

/** The settings given on the command line, as they stand in the name of a run folder. Two plays of one commit under different settings never share a folder. */
export const settingsMark = (switches: string): string => { const all = switches.split(',').map(x => x.trim()).filter(Boolean).sort(); return all.length ? `_sw${createHash('md5').update(all.join(',')).digest('hex').slice(0, 8)}` : ''; };
