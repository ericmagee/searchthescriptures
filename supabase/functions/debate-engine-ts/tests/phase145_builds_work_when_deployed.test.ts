import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const LIB = new URL('../../../../vercel-dashboard/lib/', import.meta.url);

test('WB-1: the server entry puts the ordered builds to work before the engine is read', () => {
  const src = fs.readFileSync(new URL('vercel_adapter.ts', LIB), 'utf8');
  const a = src.indexOf("import './working_builds.ts';");
  const b = src.indexOf("from '../engine/index.ts';");
  assert.ok(a >= 0 && b >= 0 && a < b);
});

test('WB-2: every build works, an old value does not hold it back, one build can be stopped by name', async () => {
  const before = { ...process.env };
  const m = await import(new URL('working_builds.ts', LIB).href);
  for (const n of m.WORKING_BUILDS) assert.equal(process.env[n], 'true');
  for (const k of m.WORKING_BUILDS) before[k] === undefined ? delete process.env[k] : (process.env[k] = before[k]);

  const env: Record<string, string | undefined> = { CLOSE_ENFORCER_LINKS_ENABLED: 'false' };
  assert.deepEqual(m.putBuildsToWork(env), [...m.WORKING_BUILDS]);
  assert.equal(env.CLOSE_ENFORCER_LINKS_ENABLED, 'true');

  const one = { BUILDS_STOPPED: 'CLOSE_ENFORCER_LINKS_ENABLED, CLASS2_LINK_QUESTION_ENABLED' } as Record<string, string>;
  const on = m.putBuildsToWork(one);
  assert.equal(on.length, m.WORKING_BUILDS.length - 2);
  assert.equal(one.CLOSE_ENFORCER_LINKS_ENABLED, 'false');
  assert.equal(one.JUDGE_SHEET_IN_PARTS_MODELS, 'gpt-6.1-terra,gpt-6.1-sol');
  assert.equal(one.KEYSTONE_OWN_WORDS_CONCEDE_ENABLED, 'true');
});

test('WB-3: every name is one the engine reads', () => {
  const eng = new URL('../', import.meta.url);
  const text = ['core', 'orchestrator', 'prompts']
    .flatMap(d => fs.readdirSync(new URL(`${d}/`, eng)).filter(f => f.endsWith('.ts')).map(f => fs.readFileSync(new URL(`${d}/${f}`, eng), 'utf8')))
    .join('\n');
  const src = fs.readFileSync(new URL('working_builds.ts', LIB), 'utf8');
  for (const [, n] of src.matchAll(/^\s+'([A-Z0-9_]+_ENABLED)',$/gm)) assert.ok(text.includes(n), n);
});
