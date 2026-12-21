/**
 * Standalone Verification Suite: Claude Opus 5.6 & Sonnet 5.6 Upgrade (v0.73.11)
 *
 * Verifies:
 * 1. `odv1.js` `odMName`, `ODV1_ENG`, `ODV1_PICK` render Opus 5.6 / Sonnet 5.6 cleanly;
 *    `patch.js` & `index.html` cache-bust to `v=20261221b`.
 * 2. `applyProviderWireRules` strips `temperature` on Anthropic Claude 5.x (`claude-opus-5-6`,
 *    `claude-sonnet-5-6`) while preserving `max_tokens` and emitting 0 reasoning/thinking/effort fields.
 * 3. `tools/preflight_providers.mjs` targets `claude-opus-5-6` and `claude-sonnet-5-6`.
 * 4. `SERVICE_VERSION` stays `'0.73.11'` (no Hotfix 12 bundling).
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import { SERVICE_VERSION } from '../core/contracts.ts';
import { applyProviderWireRules, createMockTransports } from '../orchestrator/transports.ts';
import { PROVIDER_SPECS, SEAT_TO_PROVIDER } from '../../../../tools/preflight_providers.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '../../../..');

const odv1Src = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/odv1.js'), 'utf8');
const patchSrc = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/patch.js'), 'utf8');
const indexSrc = fs.readFileSync(path.join(REPO_ROOT, 'vercel-dashboard/public/index.html'), 'utf8');

const ctx: Record<string, unknown> = {
  TABS: [['challenger', 'Challenger']],
  cur: 'odv1',
  setupCtl: () => {},
  loadTab: () => {},
  clrErr: () => {},
  esc: (s: unknown) => String(s ?? ''),
  document: { getElementById: () => null },
};
vm.createContext(ctx);
vm.runInContext(odv1Src, ctx);
const odMName = ctx.odMName as (m: string) => string;
const odEng = ctx.odEng as (e: string) => string;
const ODV1_PICK = ctx.ODV1_PICK as Array<[string, string]>;

assert.equal(SERVICE_VERSION, '0.73.11');
assert.equal(odMName('anthropic/claude-opus-5.6'), 'Opus 5.6');
assert.equal(odMName('claude-opus-5-6'), 'Opus 5.6');
assert.equal(odMName('anthropic/claude-sonnet-5.6'), 'Sonnet 5.6');
assert.equal(odMName('claude-sonnet-5-6'), 'Sonnet 5.6');
assert.equal(odEng('opus'), 'Opus 5.6');
assert.equal(odEng('sonnet'), 'Sonnet 5.6');
assert.equal(odEng('claude'), 'Sonnet 5.6');
assert.ok(ODV1_PICK.some(([k, v]) => k === 'opus' && v === 'Opus 5.6'));
assert.ok(ODV1_PICK.some(([k, v]) => k === 'claude' && v === 'Sonnet 5.6'));
assert.ok(patchSrc.includes('/odv1.js?v=20261221b'));
assert.ok(indexSrc.includes('/patch.js?v=20261221b'));

for (const [rawModel, wireModel] of [
  ['claude-opus-5-6', 'claude-opus-5-6'],
  ['anthropic/claude-opus-5.6', 'claude-opus-5-6'],
  ['claude-sonnet-5-6', 'claude-sonnet-5-6'],
  ['anthropic/claude-sonnet-5.6', 'claude-sonnet-5-6'],
] as const) {
  const out = applyProviderWireRules('anthropic', rawModel, {
    model: wireModel,
    max_tokens: 32000,
    temperature: 0,
    messages: [{ role: 'user', content: 'hi' }],
  });
  assert.equal('temperature' in out, false, `Anthropic 5.x must strip temperature for ${rawModel}`);
  assert.equal('thinking' in out, false, '04.0 NO REASONING FIELD');
  assert.equal('reasoning' in out, false, '04.0 NO REASONING FIELD');
  assert.equal(out.max_tokens, 32000);
}

const mock = createMockTransports();
const models = await mock.transports.db.readActiveModels();
assert.equal(models.find(m => m.seat === 'opus')?.api_model, 'anthropic/claude-opus-5.6');
assert.equal(models.find(m => m.seat === 'sonnet')?.api_model, 'anthropic/claude-sonnet-5.6');

assert.equal(SEAT_TO_PROVIDER.opus.model, 'claude-opus-5-6');
assert.equal(SEAT_TO_PROVIDER.sonnet.model, 'claude-sonnet-5-6');
assert.equal(PROVIDER_SPECS.anthropic.defaultModel, 'claude-sonnet-5-6');

console.log('PASS: Claude Opus 5.6 & Sonnet 5.6 wire/UI/preflight suite (all checks passed)');
