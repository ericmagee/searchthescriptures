import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  validateJudgeLedger,
  type CanonicalChecklist,
  type FourLayers,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import { stagePanelJudging } from '../orchestrator/stages_panel.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import type { DebateCheckpoint, LlmCallResponse, OrchestratorTransports } from '../orchestrator/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ENGINE_ROOT = path.resolve(__dirname, '..');

const VALID_LAYERS: FourLayers = {
  l1: 'Acts 2:30 "of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"',
  l2: 'osphys (G3751): loin',
  l3: 'Romans 1:3 "made of the seed of David according to the flesh;"',
  l4: 'Both rows place the flesh seed in David\'s loins.',
};

/** Two layers of the side's own words, as a judge names them since data integrity is asked for. */
const restsOn = (l1: string, l3: string) => [
  { tag: 'L1', words: l1, leads_to: 'These words lead to the claim of the link.' },
  { tag: 'L3', words: l3, leads_to: 'These words bear the same claim out.' },
];

function makeSmallChecklist(): CanonicalChecklist {
  return {
    defender_links: [
      { id: 'D1', side: 'DEFENDER', num: 1, is_keystone: false, claim: 'Seed of David according to the flesh.' },
      { id: 'D2', side: 'DEFENDER', num: 2, is_keystone: true, claim: 'Joseph is the named Davidic father.' },
    ],
    challenger_links: [
      { id: 'C1', side: 'CHALLENGER', num: 1, is_keystone: false, claim: 'Conceived of the Holy Ghost.' },
      { id: 'CK', side: 'CHALLENGER', num: 0, is_keystone: true, claim: 'Christ had no human biological father.' },
    ],
    pressed_verses: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:25', round: 'CR2' },
      { id: 'V2', side: 'CHALLENGER', verse: 'Acts 2:30', round: 'DR2' },
    ],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: 'C1', point: 'Seed of David' },
      { id: 'P2', def_link: 'D2', chal_link: 'CK', point: 'Named Davidic father' },
    ],
  };
}

function makeMockTransports(replyJson: string): OrchestratorTransports {
  return {
    llm: {
      call: async (): Promise<LlmCallResponse> => ({
        text: replyJson,
        prompt_tokens: 100,
        completion_tokens: 80,
        cached_tokens: 0,
        call_cost: 0.001,
        elapsed_ms: 10,
        finish_reason: 'stop',
      }),
    },
    db: {
      readVersesByRefs: async () =>
        new Map([
          ['Acts 2:30', 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;'],
          ['Romans 1:3', 'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;'],
          ['Matthew 1:25', 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.'],
        ]),
    } as unknown as OrchestratorTransports['db'],
  } as unknown as OrchestratorTransports;
}

test('CC-1: All 7 validateVerdictLedger sites in stages_panel.ts unconditionally pass requireAllChecklistItems: true (0 tied to violationStatementsEnabled)', () => {
  const src = fs.readFileSync(path.join(ENGINE_ROOT, 'orchestrator', 'stages_panel.ts'), 'utf8');
  const trueHits = src.match(/requireAllChecklistItems:\s*true/g) || [];
  const tiedHits = src.match(/requireAllChecklistItems:\s*dashCfg\.violationStatementsEnabled/g) || [];
  assert.equal(trueHits.length, 7, `Expected 7 unconditional requireAllChecklistItems: true sites, got ${trueHits.length}`);
  assert.equal(tiedHits.length, 0, 'Zero sites may tie requireAllChecklistItems to dashCfg.violationStatementsEnabled');
});

test('CC-2 (WALL-18049 #4C / WALL-18053 #3C): Incomplete ledger with dashboard OFF or violationStatementsEnabled=false triggers MISSING_ITEM and Step-2 send-back instead of passing', async () => {
  const checklist = makeSmallChecklist();
  // Incomplete ledger: omits C1, CK, V2, P2 (4 missing checklist items), plus unparsed limitation field like Terra ts73
  const incompleteReply = JSON.stringify({
    limitation: 'This is an incomplete atomic ledger.',
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: false, rests_on: restsOn('Seed of David', 'according to the flesh'), layers: VALID_LAYERS },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true, rests_on: restsOn('Joseph', 'Davidic father'), layers: VALID_LAYERS },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS', layers: VALID_LAYERS },
    ],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: 'C1', grade: 'STANDS', layers: VALID_LAYERS },
    ],
  });

  const completeReply = JSON.stringify({
    links: [
      { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: false, rests_on: restsOn('Seed of David', 'according to the flesh'), layers: VALID_LAYERS },
      { id: 'D2', side: 'DEFENDER', status: 'STANDS', is_keystone: true, rests_on: restsOn('Joseph', 'Davidic father'), layers: VALID_LAYERS },
      { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: false, rests_on: restsOn('Conceived', 'of the Holy Ghost'), layers: VALID_LAYERS },
      { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, rests_on: restsOn('no human', 'biological father'), layers: VALID_LAYERS },
    ],
    answer_checks: [
      { id: 'V1', side: 'DEFENDER', verse: 'Matthew 1:25', grade: 'MEETS', layers: VALID_LAYERS },
      { id: 'V2', side: 'CHALLENGER', verse: 'Acts 2:30', grade: 'MEETS', layers: VALID_LAYERS },
    ],
    collisions: [
      { id: 'P1', def_link: 'D1', chal_link: 'C1', grade: 'STANDS', layers: VALID_LAYERS },
      { id: 'P2', def_link: 'D2', chal_link: 'CK', grade: 'STANDS', layers: VALID_LAYERS },
    ],
  });

  for (const dashOpt of [
    { enabled: false },
    { enabled: true, violationStatementsEnabled: false, acknowledgmentEnabled: false, concedeByCountEnabled: false },
  ]) {
    const makeCp = (): DebateCheckpoint => {
      const cp = createInitialCheckpoint(
        {
          topic: 'Did Christ have a biological father?',
          defender_profile: 'plain',
          challenger_profile: 'plain',
          panel_size: 1,
          bad_testimony_dashboard: dashOpt,
        } as DebateCheckpoint['request'],
        'test-cc-2',
      );
      cp.rounds = {
        CR1: 'DECLARED CHAIN:\nD1: Seed of David.\nD2: Joseph is the named Davidic father.',
        DR1: 'DECLARED CHAIN:\nC1: Conceived of Holy Ghost.\nCK: Christ had no human biological father.',
        CR2: 'ANSWER TO Matthew 1:25:\n[L1] Matthew 1:25 "And knew her not till she had brought forth her firstborn son:"',
        DR2: 'ANSWER TO Acts 2:30:\n[L1] Acts 2:30 "of the fruit of his loins, according to the flesh"',
      };
      cp.seats = {
        defender: { seat: 'defender', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
        challenger: { seat: 'challenger', api_model: 'anthropic/claude-opus-5.6', fam: 'anthropic', max_tokens: 16384 },
        synthesis: { seat: 'synthesis', api_model: 'anthropic/claude-sonnet-5.6', fam: 'anthropic', max_tokens: 16384 },
        enforcer: { seat: 'enforcer', api_model: 'openai/gpt-6.2-sol', fam: 'openai', max_tokens: 32768 },
        enforcer2: { seat: 'enforcer2', api_model: 'meta/muse-ember-1.1', fam: 'meta', max_tokens: 32768 },
        judges: [{ seat: 'chatgpt', api_model: 'openai/gpt-6.1-terra', fam: 'openai', max_tokens: 32768 }],
        alternates: [],
      } as unknown as DebateCheckpoint['seats'];
      cp.canonical_checklist = checklist;
      cp.panel_prompts = [
        {
          seat: 'chatgpt',
          fam: 'openai',
          api_model: 'openai/gpt-6.1-terra',
          role: 'panel',
          messages: [
            { role: 'system', content: 'Judge system prompt' },
            { role: 'user', content: 'Judge user prompt' },
          ],
        },
      ] as unknown as DebateCheckpoint['panel_prompts'];
      cp.posture_accepted = { chatgpt: true };
      cp.stage_cursor = 'PANEL_JUDGING';
      return cp;
    };

    // Incomplete ledger MUST NOT pass Pass 1: queues MISSING_ITEM defects for Step-2 send-back
    const outIncomplete = await stagePanelJudging(makeCp(), makeMockTransports(incompleteReply));
    const jInc = outIncomplete.panel_judgments[0];
    const missingDefects = (jInc.step2_pending_defects || []).filter(d => d.code === 'MISSING_ITEM');
    assert.equal(missingDefects.length, 4, `Expected 4 MISSING_ITEM defects (C1, CK, V2, P2) for dash=${JSON.stringify(dashOpt)}, got ${missingDefects.length}`);
    assert.deepEqual(
      missingDefects.map(d => d.item_id).sort(),
      ['C1', 'CK', 'P2', 'V2'],
    );
    assert.equal(outIncomplete.stage_cursor, 'PANEL_CURING', 'Incomplete sheet must advance to PANEL_CURING with pending Step-2 retry defects');

    // Complete ledger covering all checklist items passes Pass 1 cleanly with 0 pending defects
    const outComplete = await stagePanelJudging(makeCp(), makeMockTransports(completeReply));
    const jComp = outComplete.panel_judgments[0];
    assert.equal((jComp.step2_pending_defects || []).length, 0);
    assert.equal(jComp.removed, false);
  }
});

test('CC-3 (Terra ts73 exact shape): 5 defender links + 7 challenger links + 51 pressed verses + 12 collisions with Terra 5/4/1 partial reply yields exactly 65 MISSING_ITEM defects', () => {
  const checklist: CanonicalChecklist = {
    defender_links: Array.from({ length: 5 }, (_, i) => ({
      id: `D${i + 1}`,
      side: 'DEFENDER' as const,
      num: i + 1,
      is_keystone: i === 4,
      claim: `Defender link ${i + 1}`,
    })),
    challenger_links: [
      ...Array.from({ length: 6 }, (_, i) => ({
        id: `C${i + 1}`,
        side: 'CHALLENGER' as const,
        num: i + 1,
        is_keystone: false,
        claim: `Challenger link ${i + 1}`,
      })),
      { id: 'CK', side: 'CHALLENGER' as const, num: 0, is_keystone: true, claim: 'Challenger keystone' },
    ],
    pressed_verses: Array.from({ length: 51 }, (_, i) => ({
      id: `V${i + 1}`,
      side: i % 2 === 0 ? ('DEFENDER' as const) : ('CHALLENGER' as const),
      verse: 'Acts 2:30',
      round: i % 2 === 0 ? 'CR2' : 'DR2',
    })),
    collisions: Array.from({ length: 12 }, (_, i) => ({
      id: `P${i + 1}`,
      def_link: `D${(i % 5) + 1}`,
      chal_link: `C${(i % 6) + 1}`,
      point: `Collision ${i + 1}`,
    })),
  };

  const terraPartial: VerdictLedger = {
    links: checklist.defender_links.map(l => ({
      id: l.id,
      side: 'DEFENDER',
      status: 'STANDS',
      is_keystone: l.is_keystone,
      layers: VALID_LAYERS,
    })),
    answer_checks: checklist.pressed_verses.slice(0, 4).map(v => ({
      id: v.id,
      side: v.side,
      verse: v.verse,
      grade: 'MEETS',
      layers: VALID_LAYERS,
    })),
    collisions: checklist.collisions.slice(0, 1).map(c => ({
      id: c.id,
      def_link: c.def_link,
      chal_link: c.chal_link,
      grade: 'STANDS',
      layers: VALID_LAYERS,
    })),
  };

  const val = validateJudgeLedger(terraPartial, {}, undefined, checklist, { requireAllChecklistItems: true });
  assert.equal(val.valid, false);
  const missing = val.defects.filter(d => d.code === 'MISSING_ITEM');
  assert.equal(missing.length, 65, `Expected exact ts73 count 65 MISSING_ITEM (7 links + 47 checks + 11 collisions), got ${missing.length}`);
});
