/**
 * Phase 92: P4 (keystone concede). A reader copies a page line back with the page's round tag and
 * quotation marks. The YES of both readers is entered on the page's own line.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { p4ReplyNamesPageLine, validateClass1DisputedGround } from '../core/bad_testimony_dashboard.ts';
import { stagePhase2ReadingsStep2 } from '../orchestrator/stages_dashboard.ts';

const KEYSTONE = 'Christ had no biological father. His human flesh came from Mary of David\'s line.';
const LINE = 'I lay no claim that Mary was of the house of David.';

function mkCp(): any {
  return {
    stage_cursor: 'BAD_TESTIMONY_DASHBOARD_STEP2',
    rounds: { CR1: 'x', DR1: KEYSTONE, DR3: `**[L4]** ${LINE}` },
    request: {},
    call_costs: [],
    enforcer_log: [],
    bad_testimony_dashboard: {
      enabled: true,
      warnings: [],
      phase2_ledger: [],
      phase2_reading_notes: [],
      config: { enabled: true, partAEnabled: true, readingsEnabled: true, concedeByCountEnabled: true, adminFam: 'zai', backupFam: 'openai', adminTimeoutMs: 1000, backupTimeoutMs: 1000 },
      keystone_grants_entries: [
        {
          side: 'CHALLENGER',
          keystone_id: 'CK',
          keystone_line: KEYSTONE,
          grants: [{ num: 8, round: 'DR3', quote: LINE }],
          other_side_called_grants: [],
          later_restated_keystone_lines: [],
        },
      ],
      phase2_pending_step: { after_round: 4, skip_p2_p3_match: true, pre_reading_ledger: [], step2_sub_phase: 'P4' },
    },
  };
}
const run = async (glm: string | null, luna: string | null, lunaAnswer = 'YES') => {
  const transports: any = {
    llm: {
      call: async (req: any) => {
        const isLuna = /LUNA/.test(req.stage);
        const line = isLuna ? luna : glm;
        if (line === null) throw new Error('stub: no reply');
        return { text: JSON.stringify({ items: [{ num: 8, line, answer: isLuna ? lunaAnswer : 'YES' }] }), finish_reason: 'stop', usage: {} };
      },
    },
  };
  return (await stagePhase2ReadingsStep2(mkCp(), transports, 4)).bad_testimony_dashboard as any;
};

test('P92-1: a line copied back with its round tag and marks is entered', async () => {
  for (const echo of [LINE, `[DR3] "${LINE}"`, `[DR3] ${LINE}`]) {
    const d = await run(echo, `[DR3] "${LINE}"`);
    assert.deepEqual(d.phase2_entered_conceded.map((x: any) => [x.id, x.source]), [['CK', 'KEYSTONE_SELF_CONCEDE']], echo);
  }
});

test('P92-2: one NO, or a different line copied back, enters nothing; the second is warned', async () => {
  assert.deepEqual((await run(LINE, LINE, 'NO')).phase2_entered_conceded, []);
  const d = await run('He is of the tribe of Juda by the register of his fathers.', LINE);
  assert.deepEqual(d.phase2_entered_conceded, []);
  assert.ok(d.warnings.some((w: string) => /line 8/.test(w)));
  assert.equal(p4ReplyNamesPageLine('', LINE), false);
});

test('P92-3: a reader that fails leaves a warning naming the side and both readers', async () => {
  const d = await run(LINE, null);
  assert.deepEqual(d.phase2_entered_conceded, []);
  assert.ok(d.warnings.some((w: string) => /CHALLENGER/.test(w) && /GLM=OK/.test(w) && /Luna=NO_RESULT/.test(w)));
  assert.ok(d.phase2_reading_notes.some((n: string) => /NOT COMPLETE/.test(n)));
});

test('CLASS 1: a disputed ground closed with its round tag is read as the ground', () => {
  const block = 'He is of David through her, because no man begat him in this account. She is of that house.';
  const quote = 'He is of David through her, because no man begat him in this account.';
  assert.equal(validateClass1DisputedGround(quote, 'no man begat him [CR4]', block).valid, true);
  assert.equal(validateClass1DisputedGround(quote, 'no man begat him', block).valid, true);
  assert.equal(validateClass1DisputedGround(quote, 'words that stand nowhere here [CR4]', block).valid, false);
  assert.equal(validateClass1DisputedGround(quote, `${quote} [CR4]`, block).valid, false);
  assert.equal(validateClass1DisputedGround(quote, '[CR4]', block).valid, false);
});
