import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getEffectiveOrder7KeystoneSystemPrompt,
  getEffectiveOrder7SortSystemPrompt,
  ORDER7_LINKS_RULE_LINE,
  ORDER7_V2_KEYSTONE_SYSTEM_PROMPT,
  ORDER7_V2_SORT_SYSTEM_PROMPT,
} from '../core/bad_testimony_dashboard.ts';
import { CHAPTER2_LAYER4_RULE_VERBATIM } from '../core/prompt_rules.ts';
import {
  buildGrantsLayersSendBackPrompt,
  buildLayersSendBackPrompt,
  GRANTS_LAYERS_FORM_LINE,
  READERS_ENFORCERS_LAYERS_RULE_130,
  READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE,
} from '../core/readers_layers_rule.ts';
import { buildTempLayerStatementPrompt } from '../orchestrator/stages_panel.ts';
import { JUDGES_LAYERS_RULE_240 } from '../prompts/panel_prompts.ts';

const EXPECTED_CH2_RULE =
  "A Layer 4 step exists only when it stands on at least two of the lower layers, shown, with the link from each to the inference. An inference that shows fewer than two is not Layer 4. It is the reader's opinion, and it has no place in a finding.";

test('CH2D2-1 (Part A, 5e95ec08c): all 4 l4 definition lines carry verbatim CHAPTER2_LAYER4_RULE_VERBATIM with exact 130/240 char caps', () => {
  assert.equal(CHAPTER2_LAYER4_RULE_VERBATIM, EXPECTED_CH2_RULE);
  assert.equal(CHAPTER2_LAYER4_RULE_VERBATIM.length, 244);

  const line130 = `\`l4\`, your decision. ${EXPECTED_CH2_RULE} L4 field length MAX is 130 char.`;
  const line240 = `\`l4\`, your decision. ${EXPECTED_CH2_RULE} L4 field length MAX is 240 char.`;
  const oldPhrase = 'It stands on at least two of the lower layers.';

  // 1. core/readers_layers_rule.ts (readers P1-P6, Final Oversight, Grants)
  assert.equal(READERS_ENFORCERS_LAYERS_RULE_130.includes(line130), true);
  assert.equal(READERS_ENFORCERS_LAYERS_RULE_130.includes(oldPhrase), false);

  // 2. core/readers_layers_rule.ts (Central Enforcer -- no NO VERSE escape)
  assert.equal(READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE.includes(line130), true);
  assert.equal(READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE.includes(oldPhrase), false);
  assert.equal(READERS_ENFORCERS_LAYERS_RULE_130_NO_NOVERSE.includes('NO VERSE'), false);

  // 3. prompts/panel_prompts.ts (JUDGES_LAYERS_RULE_240)
  assert.equal(JUDGES_LAYERS_RULE_240.includes(line240), true);
  assert.equal(JUDGES_LAYERS_RULE_240.includes(oldPhrase), false);

  // 4. orchestrator/stages_panel.ts (buildTempLayerStatementPrompt)
  const tempPrompt = buildTempLayerStatementPrompt([
    { id: 'V1', link_label: 'C1', verse: 'Matthew 1:20', first_grade: 'MEETS' },
  ]);
  assert.equal(tempPrompt.includes(line240), true);
  assert.equal(tempPrompt.includes(oldPhrase), false);
});

test('CH2D2-2 (Part B, 5e95ec08c): both Order 7 prompts stay 100% unchanged when OFF and place RULE right before L4 130-char line when ON', () => {
  // Switch OFF: byte-identical to ORDER7_V2_* constants, no CHAPTER2_LAYER4_RULE_VERBATIM injected
  const sortOff = getEffectiveOrder7SortSystemPrompt(false);
  const ksOff = getEffectiveOrder7KeystoneSystemPrompt(false);
  assert.equal(sortOff, ORDER7_V2_SORT_SYSTEM_PROMPT);
  assert.equal(ksOff, ORDER7_V2_KEYSTONE_SYSTEM_PROMPT);
  assert.equal(sortOff.includes(EXPECTED_CH2_RULE), false);
  assert.equal(ksOff.includes(EXPECTED_CH2_RULE), false);

  // Switch ON: RULE sits immediately before "L4 field length MAX is 130 char."
  const sortOn = getEffectiveOrder7SortSystemPrompt(true);
  const ksOn = getEffectiveOrder7KeystoneSystemPrompt(true);
  assert.equal(
    sortOn.includes(
      `${ORDER7_LINKS_RULE_LINE} Where no row is laid and fewer than two lower layers are shown, \`l4\` reads NOT LAID and \`note\` holds the reason, with no links. ${EXPECTED_CH2_RULE} L4 field length MAX is 130 char.`,
    ),
    true,
    'Order 7 sort prompt ON must place CHAPTER2_LAYER4_RULE_VERBATIM right before L4 field length MAX is 130 char.',
  );
  assert.equal(
    ksOn.includes(`${ORDER7_LINKS_RULE_LINE} ${EXPECTED_CH2_RULE} L4 field length MAX is 130 char.`),
    true,
    'Order 7 keystone prompt ON must place CHAPTER2_LAYER4_RULE_VERBATIM right before L4 field length MAX is 130 char.',
  );
});

test('CH2D2-3 (Part C, 5e95ec08c): buildLayersSendBackPrompt quotes RULE verbatim and buildGrantsLayersSendBackPrompt preserves form-line reprint', () => {
  const expectedSendBack =
    `These decisions came without their layers, or their layers do not meet this rule: "${EXPECTED_CH2_RULE}" The decisions are: entries[0], flags[1]. ` +
    'Give `layers` for each, by its ID, in the same form, and nothing else. ' +
    'Do not add, change or take back a decision. Quote only what the record or the served sheet holds. ' +
    'Where you cannot give them, write NONE for that ID.';

  const jsonSendBack = buildLayersSendBackPrompt(['entries[0]', 'flags[1]']);
  assert.equal(jsonSendBack, expectedSendBack);
  assert.equal(jsonSendBack.includes(GRANTS_LAYERS_FORM_LINE), false);

  const grantsSendBack = buildGrantsLayersSendBackPrompt(['G1', 'G2']);
  assert.equal(
    grantsSendBack,
    `${buildLayersSendBackPrompt(['G1', 'G2'])}\n${GRANTS_LAYERS_FORM_LINE}`,
    'Grants send-back must keep Part C wording plus the flat LAYERS form-line reprint intact',
  );
});
