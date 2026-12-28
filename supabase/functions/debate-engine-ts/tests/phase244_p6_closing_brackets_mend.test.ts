import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  extractDashboardJsonObject,
  mendTrailingClosingBrackets,
  parseP6AuditReply,
} from '../core/bad_testimony_dashboard.ts';
import { stagePanelP6Audit } from '../orchestrator/stages_panel.ts';

test('P6-MEND-1: recovers Run 84 chatgpt.glm exact 11,275-byte trailing "}]}]" reply (4 items, 2 violations)', () => {
  const sample = JSON.stringify({
    items: [
      { side: 'DEFENDER', point: 'STRONGEST', named: null, unanswered: 'NO' },
      { side: 'DEFENDER', point: 'WEAKEST', named: null, unanswered: 'NO' },
      { side: 'CHALLENGER', point: 'STRONGEST', named: null, unanswered: 'NO' },
      { side: 'CHALLENGER', point: 'WEAKEST', named: null, unanswered: 'NO' },
    ],
    unequal: 'NO',
    outside: 'NO',
    taken_as_given: 'NO',
    violations: [
      { kind: 'none_unanswered', id: 'C5', commitment: 13, sentence: 's1', judge_words: 'w1', why: 'r1', layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' } },
      { kind: 'passed_over', id: 'C2', commitment: 13, sentence: 's2', judge_words: 'w2', why: 'r2', layers: { l1: 'a', l2: 'b', l3: 'c', l4: 'd' } },
    ],
  });
  // Swap trailing "}}]}" -> "}]}]" (exact Run 84 GLM tail).
  assert.ok(sample.endsWith('}}]}'));
  const broken = sample.slice(0, -4) + '}]}]';

  const mended = mendTrailingClosingBrackets(broken);
  assert.ok(mended, 'mendTrailingClosingBrackets must mend trailing "}]}]"');
  assert.equal(mended.oldTail, '}]}]');
  assert.equal(mended.newTail, '}}]}');
  const parsed = parseP6AuditReply(mended.obj);
  assert.ok(parsed);
  assert.equal(parsed.items.length, 4);
  assert.equal(parsed.violations.length, 2);

  // extractDashboardJsonObject also recovers the trailing "]" shape directly.
  const extracted = extractDashboardJsonObject(broken);
  assert.ok(extracted);
  assert.equal(parseP6AuditReply(extracted)?.items.length, 4);

  // When the real Run 84 checkpoint is present on disk, verify byte-exact 11,275 B GLM reply.
  const r84Path = 'c:/Users/ericm/My Drive/Claude.ai/Debate_Engine/inputs/run84_full/checkpoint.json';
  if (fs.existsSync(r84Path)) {
    const r84 = JSON.parse(fs.readFileSync(r84Path, 'utf8'));
    const realRaw: string = r84.bad_testimony_dashboard.phase2_p6_audit_records.chatgpt.glm.raw_text;
    assert.equal(realRaw.length, 11275);
    const realMended = mendTrailingClosingBrackets(realRaw);
    assert.ok(realMended);
    assert.equal(realMended.oldTail, '}]}]');
    assert.equal(realMended.newTail, '}}]}');
    const realParsed = parseP6AuditReply(realMended.obj);
    assert.ok(realParsed);
    assert.equal(realParsed.items.length, 4);
    assert.equal(realParsed.violations.length, 2);
  }
});

test('P6-MEND-2: valid JSON (including trailing [CR1]/[END OF AUDIT] prose), truncated replies, and interior syntax errors return null', () => {
  assert.equal(mendTrailingClosingBrackets('{"items":[{"side":"DEFENDER","point":"STRONGEST"}]}'), null);
  assert.equal(mendTrailingClosingBrackets('{"items":[{"side":"DEFENDER","point":"STRONGEST"'), null);
  assert.equal(mendTrailingClosingBrackets('{"items":[{"side":"DEFENDER","point":"STRONGEST"}'), null);
  const oneShortMissingViol = mendTrailingClosingBrackets('{"items":[{"side":"DEFENDER","point":"STRONGEST"}]');
  assert.ok(oneShortMissingViol);
  assert.equal(oneShortMissingViol.oldTail, '}]');
  assert.equal(oneShortMissingViol.newTail, '}]}');
  assert.equal(parseP6AuditReply(oneShortMissingViol.obj), null, 'missing last top-level field violations must still be rejected');
  assert.equal(mendTrailingClosingBrackets('{"items":[1},"violations":[]}]}'), null);
  assert.equal(mendTrailingClosingBrackets('not json at all'), null);

  // DEF-RF3-2 regression: valid JSON followed by trailing prose containing "]" must parse cleanly
  // in extractDashboardJsonObject and return null (no mend needed) from mendTrailingClosingBrackets.
  const trailingRoundTag = '{"items":[{"id":"V1","violation":false}]} (Checked against [CR1] and [DR2].)';
  const trailingBanner = '{"items":[{"id":"V1","violation":false}]}\n[END OF AUDIT]';
  assert.deepEqual(extractDashboardJsonObject(trailingRoundTag), { items: [{ id: 'V1', violation: false }] });
  assert.deepEqual(extractDashboardJsonObject(trailingBanner), { items: [{ id: 'V1', violation: false }] });
  assert.equal(mendTrailingClosingBrackets(trailingRoundTag), null);
  assert.equal(mendTrailingClosingBrackets(trailingBanner), null);
});

test('P6-MEND-3: stagePanelP6Audit mends without extra call on bracket swap, and retries at most once on unparseable JSON', async () => {
  const r84Path = 'c:/Users/ericm/My Drive/Claude.ai/Debate_Engine/inputs/run84_full/checkpoint.json';
  if (!fs.existsSync(r84Path)) return;
  const baseCp = JSON.parse(fs.readFileSync(r84Path, 'utf8'));
  const realGlmRaw: string = baseCp.bad_testimony_dashboard.phase2_p6_audit_records.chatgpt.glm.raw_text;

  // Build minimal single-seat checkpoint ready for PANEL_P6_AUDIT on chatgpt only.
  const makeCp = () => ({
    ...structuredClone(baseCp),
    stage_cursor: 'PANEL_P6_AUDIT',
    request: {
      ...(structuredClone(baseCp.request) || {}),
      bad_testimony_dashboard: {
        ...(structuredClone(baseCp.bad_testimony_dashboard?.config) || {}),
        enabled: true,
        violationStatementsEnabled: true,
        statementHeldAgainstGradesEnabled: true,
      },
    },
    panel_judgments: baseCp.panel_judgments.filter((j: any) => j.seat === 'chatgpt'),
    bad_testimony_dashboard: {
      ...structuredClone(baseCp.bad_testimony_dashboard),
      phase2_p6_audit_records: {},
      phase2_p6_audited_seats: [],
      warnings: [],
    },
    call_costs: [],
  });

  // Case A: GLM returns trailing "}]}]" -> mended in 1 call (0 retries).
  const callsA: string[] = [];
  const resA = await stagePanelP6Audit(
    makeCp(),
    {
      llm: {
        call: async (req: any) => {
          callsA.push(req.stage);
          return {
            text: realGlmRaw,
            finish_reason: 'stop',
            prompt_tokens: 100,
            completion_tokens: 50,
            elapsed_ms: 10,
          };
        },
      },
    } as any,
    Date.now() + 300_000,
  );
  assert.equal(callsA.filter(s => s.includes('JSON_RETRY')).length, 0, 'mended GLM reply must not fire JSON_RETRY');
  const recA = (resA.bad_testimony_dashboard as any)?.phase2_p6_audit_records?.chatgpt;
  assert.equal(recA?.glm?.parsed_ok, true);
  assert.ok((resA.bad_testimony_dashboard as any)?.warnings?.some((w: string) => w.includes('p6_closing_brackets_mended')));

  // Case B: both readers return broken JSON on first call; GLM returns mended JSON on retry, Luna stays broken -> 1 retry each, stops cleanly.
  const callsB: string[] = [];
  const resB = await stagePanelP6Audit(
    makeCp(),
    {
      llm: {
        call: async (req: any) => {
          callsB.push(`${req.seat}:${req.stage}`);
          if (req.stage.endsWith('_JSON_RETRY') && req.seat.includes('glm')) {
            return {
              text: realGlmRaw,
              finish_reason: 'stop',
              prompt_tokens: 100,
              completion_tokens: 50,
              elapsed_ms: 10,
            };
          }
          return {
            text: '{"broken": [1, 2, ',
            finish_reason: 'stop',
            prompt_tokens: 100,
            completion_tokens: 20,
            elapsed_ms: 10,
          };
        },
      },
    } as any,
    Date.now() + 300_000,
  );
  const glmRetries = callsB.filter(s => s.includes('glm') && s.endsWith('_JSON_RETRY'));
  const lunaRetries = callsB.filter(s => s.includes('luna') && s.endsWith('_JSON_RETRY'));
  assert.equal(glmRetries.length, 1, `GLM must retry at most once, got ${JSON.stringify(callsB)}`);
  assert.equal(lunaRetries.length, 1, `Luna must retry at most once, got ${JSON.stringify(callsB)}`);
  const recB = (resB.bad_testimony_dashboard as any)?.phase2_p6_audit_records?.chatgpt;
  assert.equal(recB?.glm?.parsed_ok, true, 'GLM retry + mend recovers parsed_ok=true');
  assert.equal(recB?.luna?.parsed_ok, false, 'Luna fails cleanly after 1 retry');
});
