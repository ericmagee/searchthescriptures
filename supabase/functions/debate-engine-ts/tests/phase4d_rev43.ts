import { SCHEMA_VERSION, SERVICE_VERSION, SUPPORTED_HANDLERS } from '../core/contracts.ts';
import { b7Diff } from '../core/cure.ts';
import { gateEvaluateReply, type GateItemSpec } from '../core/gate.ts';
import {
  REV42_CHALLENGER_PROMPT_RULES,
  REV43_ORACLE_PROMPT_RULES,
  REV43_SOURCE_CONNECTIVE_BAR_GUARD,
} from '../core/prompt_rules.ts';
import {
  formatNotCountedL2Tags,
  isL2CitationSkipLine,
  isL2LinkHead,
} from '../core/round_audit.ts';
import {
  formatB7MultiVerseTarget,
  prioritizeSendBackItems,
  sendBackRecordLabel,
  sendBackRulePriority,
  syncKeystoneRulingCard,
} from '../core/sendback.ts';
import { handleRequest } from '../index.ts';
import { applyOpenRouterCacheControl, sanitizeProviderRequest } from '../schemas/provider_adapter.ts';

let passed = 0;
let failed = 0;

function assert(cond: boolean, label: string, detail?: string): void {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${label}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${label}${detail ? ` :: ${detail}` : ''}`);
  }
}

async function run(): Promise<void> {
  console.log(`=== TRUTH Debate Engine TS -- Phase 4d Rev 43 v3 Parity Suite (v${SERVICE_VERSION}) ===`);

  // 0. Service version & contract sanity
  assert(
    /^0\.(?:[7-9]|[1-9]\d+)\.\d+$/.test(SERVICE_VERSION) && SUPPORTED_HANDLERS.length === 20,
    'P4d-0: SERVICE_VERSION is >=0.7.0 with 20 supported handlers',
    `version=${SERVICE_VERSION} handlers=${SUPPORTED_HANDLERS.length}`,
  );

  // 1. BUG-45270-1: Send Back Build 60-item cap priority sort (LIB[2929], Rev 43 enforced mode)
  {
    assert(
      sendBackRulePriority({ rule: 'E-ASSUME' }, true) === 0 &&
        sendBackRulePriority({ rule: 'E-PREM' }, true) === 0 &&
        sendBackRulePriority({ rule: 'E-B7' }, true) === 0 &&
        sendBackRulePriority({ rule: 'E-IMP' }, true) === 1 &&
        sendBackRulePriority({ rule: 'E-LAY', lay: { trial: false } }, true) === 1 &&
        sendBackRulePriority({ rule: 'E-ANS' }, true) === 2 &&
        sendBackRulePriority({ rule: 'E-LAY', lay: { trial: true } }, true) === 3 &&
        sendBackRulePriority({ rule: 'E-REVCLOSE' }, true) === 4 &&
        sendBackRulePriority({ rule: 'E-GRT' }, true) === 4,
      'P4d-1a: sendBackRulePriority matches exact LIB[2929] Tier 0..4 ranking (Rev 43 enforced mode)',
    );

    const flood = [
      ...Array.from({ length: 40 }, (_, i) => ({ id: `grt_${i}`, rule: 'E-GRT' })),
      ...Array.from({ length: 45 }, (_, i) => ({ id: `lay_t_${i}`, rule: 'E-LAY', lay: { trial: true } })),
      ...Array.from({ length: 15 }, (_, i) => ({ id: `ans_${i}`, rule: 'E-ANS' })),
      { id: 'imp_1', rule: 'E-IMP' },
      { id: 'assume_1', rule: 'E-ASSUME' },
      { id: 'prem_1', rule: 'E-PREM' },
      { id: 'b7_1', rule: 'E-B7' },
    ];
    const capped = prioritizeSendBackItems(flood, 60, true);
    assert(
      capped.length === 60 &&
        capped[0].id === 'assume_1' &&
        capped[1].id === 'prem_1' &&
        capped[2].id === 'b7_1' &&
        capped[3].id === 'imp_1' &&
        capped[4].id === 'ans_0' &&
        capped.every(x => x.rule !== 'E-GRT'),
      'P4d-1b: prioritizeSendBackItems preserves stable Tier 0..4 order and never drops Tier 0/1 under 60-cap flood',
    );
  }

  // 2. BUG-45270-2: Strict meta/-only OpenRouter cache_control (WALL-14278 Condition 6)
  {
    const baseBody = {
      messages: [
        { role: 'system', content: 'SYS PROMPT' },
        { role: 'user', content: 'USER PROMPT' },
      ],
    };
    const metaOut = applyOpenRouterCacheControl('meta/llama-4-maverick', baseBody);
    const metaMsgs = metaOut.messages as Array<{ role: string; content: unknown }>;
    assert(
      Array.isArray(metaMsgs[0].content) &&
        (metaMsgs[0].content[0] as Record<string, unknown>).cache_control !== undefined &&
        typeof metaMsgs[1].content === 'string',
      'P4d-2a: applyOpenRouterCacheControl marks system message for meta/ without touching user message',
    );

    const anthOut = applyOpenRouterCacheControl('anthropic/claude-sonnet-4.5', baseBody);
    const anthMsgs = anthOut.messages as Array<{ role: string; content: unknown }>;
    assert(
      typeof anthMsgs[0].content === 'string' && typeof anthMsgs[1].content === 'string',
      'P4d-2b: WALL-14278 Condition 6 negative control -- anthropic/ is NOT touched by applyOpenRouterCacheControl',
    );

    const oaiDefault = applyOpenRouterCacheControl('openai/gpt-5', baseBody);
    const earlyBody = {
      messages: [
        { role: 'system', content: 'SYS PROMPT' },
        { role: 'user', content: 'SHORT' },
        { role: 'user', content: 'MUCH LONGER USER MESSAGE FOR EARLY ALTERNATE BUILD' },
      ],
    };
    const oaiEarly = applyOpenRouterCacheControl('openai/gpt-5', earlyBody, { includeOpenAI: true });
    const oaiEarlyMsgs = oaiEarly.messages as Array<{ role: string; content: unknown }>;
    const metaEarly = applyOpenRouterCacheControl('meta/llama-4-maverick', earlyBody, { includeOpenAI: true });
    const metaEarlyMsgs = metaEarly.messages as Array<{ role: string; content: unknown }>;
    assert(
      typeof (oaiDefault.messages as Array<{ content: unknown }>)[0].content === 'string' &&
        typeof oaiEarlyMsgs[0].content === 'string' &&
        typeof oaiEarlyMsgs[1].content === 'string' &&
        Array.isArray(oaiEarlyMsgs[2].content) &&
        typeof metaEarlyMsgs[0].content === 'string' &&
        Array.isArray(metaEarlyMsgs[2].content),
      'P4d-2c (B1 regression): includeOpenAI=true (Early Alternate Build) marks ONLY longest user message k and leaves system untouched',
    );

    const sanMeta = sanitizeProviderRequest({
      fam: 'openrouter',
      model: 'meta/llama-4-maverick',
      stage: 'panel',
      body: baseBody,
    });
    const sanMetaMsgs = sanMeta.req_body.messages as Array<{ content: unknown }>;
    assert(
      Array.isArray(sanMetaMsgs[0].content) &&
        ((sanMetaMsgs[0].content[0] as Record<string, unknown>).cache_control as { type?: string })?.type === 'ephemeral',
      'P4d-2d: sanitizeProviderRequest(openrouter, meta/) preserves ephemeral cache_control',
    );
  }

  // 3. BUG-45270-3 / WALL-14265 5c: pkgRCD keystone link ID sync (LIB[1477])
  {
    const grokCard = [
      'RULING -- D6 -- BROKEN',
      'CLAIM: seed line',
      'NAMED BY: NONE',
      'RULE: Commitment 3',
      'APPLIED: premise unexhibited; so KEYSTONE BROKEN.',
      'RULING -- D3 -- BROKEN',
      'APPLIED: D3 fails; so BROKEN.',
      'RULING -- Defender Premise 6 -- BROKEN',
      'APPLIED: premise 6 fails; so BROKEN.',
    ].join('\n');
    const synced = syncKeystoneRulingCard(grokCard, 'D6', 'STANDS');
    assert(
      synced.includes('RULING -- D6 -- STANDS (derived by the engine from KEYSTONE)') &&
        synced.includes('APPLIED [superseded after send-back recompute (pkgRCD): grade moved to STANDS]: premise unexhibited; so KEYSTONE BROKEN.') &&
        synced.includes('RULING -- D3 -- BROKEN') &&
        synced.includes('RULING -- Defender Premise 6 -- BROKEN'),
      'P4d-3a: syncKeystoneRulingCard updates RULING -- D6 -- BROKEN & prefix-marks APPLIED while preserving original reasoning and leaving D3/Premise 6 untouched',
      synced,
    );

    const linkD6Card = 'RULING -- LINK D6 (seed line) -- BROKEN\nAPPLIED: fails; so KEYSTONE D6 BROKEN.';
    const syncedLink = syncKeystoneRulingCard(linkD6Card, 'D6', 'STANDS');
    assert(
      syncedLink.includes('RULING -- LINK D6 (seed line) -- STANDS (derived by the engine from KEYSTONE)') &&
        syncedLink.includes('APPLIED [superseded after send-back recompute (pkgRCD): grade moved to STANDS]: fails; so KEYSTONE D6 BROKEN.'),
      'P4d-3b: syncKeystoneRulingCard matches LINK D6 (parenthetical) and prefix-marks APPLIED while preserving original text',
    );

    // B2(a-d) regressions: mismatching KEYSTONE D5 untouched, DEFENDER LINK BROKEN handled, EOL-anchored APPLIED + copula form, blank/[AUDIT]/unedited-header boundary respected
    const b2Doc = [
      '- RULING -- KEYSTONE D5 -- BROKEN',
      'APPLIED: D5 fails; so KEYSTONE D5 BROKEN.',
      '',
      '- RULING -- D6 -- DEFENDER LINK BROKEN',
      'APPLIED: Earlier panel said so BROKEN in draft; so the keystone is BROKEN.',
      '',
      'APPLIED: unrelated downstream; so BROKEN.',
      'RULING -- KEYSTONE D6 -- STANDS',
      '[AUDIT: marker]',
      'APPLIED: already stands; so BROKEN.',
    ].join('\n');
    const b2Synced = syncKeystoneRulingCard(b2Doc, 'D6', 'STANDS');
    assert(
      b2Synced.includes('- RULING -- KEYSTONE D5 -- BROKEN') &&
        b2Synced.includes('APPLIED: D5 fails; so KEYSTONE D5 BROKEN.') &&
        b2Synced.includes('- RULING -- D6 -- STANDS (derived by the engine from KEYSTONE)') &&
        b2Synced.includes('APPLIED [superseded after send-back recompute (pkgRCD): grade moved to STANDS]: Earlier panel said so BROKEN in draft; so the keystone is BROKEN.') &&
        b2Synced.includes('APPLIED: unrelated downstream; so BROKEN.') &&
        b2Synced.includes('APPLIED: already stands; so BROKEN.'),
      'P4d-3c (B2a-d regression): guards KEYSTONE D5, handles DEFENDER LINK BROKEN, preserves original APPLIED text under superseded prefix, and stops at blank/[AUDIT]/unedited header',
      b2Synced,
    );
  }

  // 4. BUG-45270-4 (WALL-14289 Option B): unified case-sensitive MEANS|ANSWER + (:|--) & Build Save Body L150
  {
    const positives = [
      '### ANSWER: Acts 10:38 -- D4 --',
      '## MEANS: Matthew 1:18',
      '## ANSWER -- D2',
      '**ANSWER:** Matthew 1:25',
      '** ANSWER: Luke 1:34',
      'LINK 3: Davidic seed',
      '1. First link',
    ];
    const negatives = [
      "## Answer to D2 question on Juda, fathers' houses, fleshly seed",
      '### Answer: Matthew 1:18',
      '### ANSWERS UNDER D4',
      'ANSWER: Matthew 1:18 -- plain line',
      '### MEANS without delimiter',
      '### SECTION ONE',
    ];
    assert(
      positives.every(p => isL2LinkHead(p)),
      'P4d-4a: isL2LinkHead matches all 7 valid heading forms (### ANSWER:, ### MEANS:, **ANSWER:, LINK, numbered)',
    );
    assert(
      negatives.every(n => !isL2LinkHead(n)),
      'P4d-4b: isL2LinkHead rejects all 6 negative forms including Run 44708 "## Answer to D2..." and "### ANSWERS UNDER D4"',
    );

    const manyTags = Array.from({ length: 18 }, (_, i) => ({
      round: `CR${(i % 4) + 1}`,
      status: 'NOT COUNTED',
      words: [{ w: `G${1000 + i}`, ok: false }],
      verses: [`Matthew 1:${i + 1}`],
    }));
    const formatted = formatNotCountedL2Tags(manyTags);
    assert(
      formatted.length === 18 && formatted[17].includes('G1017'),
      'P4d-4c: formatNotCountedL2Tags preserves all 18 NOT COUNTED tags (no .slice(0, 12) truncation)',
    );
  }

  // 5. BUG-45270-5: pkgACX label + multi-verse E-B7 target + Gate remaining-verse rejection
  {
    assert(
      sendBackRecordLabel({ b7: true, acx: true }) === ' | CURE (SELF-CONTRADICTION ENFORCED, pkgEB7): ' &&
        sendBackRecordLabel({ b7: true, b7Live: false }) === ' | CURE (SELF-CONTRADICTION TRIAL, pkgEB7): ' &&
        sendBackRecordLabel({ ksc: true, acx: true }) === ' | CURE (KEYSTONE CONSISTENCY ENFORCED, pkgKSC): ' &&
        sendBackRecordLabel({ acx: true, acxLive: true }) === ' | CURE (ASSUMPTION ENFORCED, pkgACX): ' &&
        sendBackRecordLabel({ imp: true }) === ' | CURE (IMPOSED REQUIREMENT ENFORCED, pkgIMP): ' &&
        sendBackRecordLabel({ r398: true }) === ' | CURE (UNPROVEN PRESS ENFORCED, pkgR398; ruling 398): ' &&
        sendBackRecordLabel({ mnp: true }) === ' | CURE (MEANS AGAINST THE LEDGER ENFORCED, pkgMNP): ' &&
        sendBackRecordLabel({ pab: true }) === ' | CURE (PRESS ABSENCE ENFORCED, pkgPAB): ' &&
        sendBackRecordLabel({ abs: true }) === ' | CURE (ABSENCE CHECK ENFORCED, pkgABS): ' &&
        sendBackRecordLabel({ rule: 'E-COL' }) === ' | CURE (E-COL ENFORCED, pkgECF): ' &&
        sendBackRecordLabel({}) === ' | CURE (record-only until promoted): ',
      'P4d-5a (B3 regression): sendBackRecordLabel matches exact 10-branch LIB[2788] precedence and strings',
    );
    const mv = formatB7MultiVerseTarget(['Isaiah 7:14', 'Matthew 1:23'], 'Isaiah 7:14, Matthew 1:23');
    const sv = formatB7MultiVerseTarget(['Isaiah 7:14'], 'Isaiah 7:14');
    assert(
      mv.includes('every ANSWER CHECK line on Isaiah 7:14, Matthew 1:23') &&
        mv.includes('one CHANGE TO line per verse') &&
        sv === 'that ANSWER CHECK line',
      'P4d-5b: formatB7MultiVerseTarget switches cleanly between single-verse and multi-verse wording',
    );

    const t1Base = [
      'CONCEDED LINKS: premise 1 UNEXHIBITED (Isaiah 7:14, Matthew 1:23)',
      'ANSWER CHECK: Isaiah 7:14 -- [CR3] -- MEANS: "a virgin shall conceive" -- ANSWER: "quoted" -- MEETS -- defender answered.',
      'ANSWER CHECK: Matthew 1:23 -- [CR3] -- MEANS: "a virgin shall be with child" -- ANSWER: "quoted" -- MEETS -- defender answered.',
    ].join('\n');
    const detected = b7Diff('', t1Base, {});
    const item0 = detected[0];
    const gateItems: GateItemSpec[] = [
      {
        gid: 'G1',
        kind: 'E-B7',
        src: 'E-GATE B7',
        key: item0 ? item0.key : 'E-B7|DEFENDER|1',
        lines: item0 ? item0.lines : t1Base.split('\n'),
        live: true,
        b7: item0 ? item0.b7 : { side: 'DEFENDER', n: 1, round: 'CR3', verses: 'Isaiah 7:14, Matthew 1:23', refs: ['isaiah 7:14', 'matthew 1:23'] },
      },
    ];
    const partialReply =
      'GATE: G1 || CHANGE TO: ANSWER CHECK: Isaiah 7:14 -- [CR3] -- MEANS: "a virgin shall conceive" -- ANSWER: "quoted" -- MISSES -- [L1] Isaiah 7:14 "Behold, a virgin shall conceive, and bear a son" | [L2] almah (H5959) | [L3] Matthew 1:23 "Behold, a virgin shall be with child, and shall bring forth a son" | [L4] Because Isaiah 7:14 and Matthew 1:23 name a virgin conceiving, the answer fails to meet Isaiah 7:14. || updated one verse';
    const p4dKjv = new Map<string, string>([
      ['isaiah 7:14', 'Therefore the Lord himself shall give you a sign; Behold, a virgin shall conceive, and bear a son, and shall call his name Immanuel.'],
      ['matthew 1:23', 'Behold, a virgin shall be with child, and shall bring forth a son, and they shall call his name Emmanuel, which being interpreted is, God with us.'],
    ]);
    const evalRes = gateEvaluateReply(t1Base, gateItems, partialReply, {}, [], p4dKjv);
    assert(
      Boolean(item0) &&
        evalRes.res.length === 1 &&
        evalRes.res[0].cured === false &&
        evalRes.res[0].why.includes('still at MEETS on: Matthew 1:23'),
      'P4d-5c: gateEvaluateReply appends "; still at MEETS on: <verses>" on partial multi-verse E-B7 cure',
      `detected=${detected.length} why=${evalRes.res[0]?.why}`,
    );
  }

  // 6. BUG-45270-6 / WALL-14265 2a, 5b: Citation Scan [L2] header carryover
  {
    const doc = [
      '[L2] Lexical note on H5959:',
      '- Isaiah 7:14 "a lass (as veiled or private)"',
      '  continuation indented "damsel, maid"',
      '',
      '- Isaiah 7:14 "Behold, a virgin shall conceive"',
      '[L1] Isaiah 7:14 "Behold, a virgin shall conceive"',
    ].join('\n');
    const pBullet1 = doc.indexOf('"a lass');
    const pIndent = doc.indexOf('"damsel');
    const pAfterBlank = doc.indexOf('"Behold, a virgin');
    const pL1 = doc.lastIndexOf('"Behold, a virgin');
    assert(
      isL2CitationSkipLine(doc, pBullet1) === true &&
        isL2CitationSkipLine(doc, pIndent) === true &&
        isL2CitationSkipLine(doc, pAfterBlank) === false &&
        isL2CitationSkipLine(doc, pL1) === false,
      'P4d-6: isL2CitationSkipLine skips contiguous bullet/indented [L2] lines and stops at blank line or [L1]',
    );
  }

  // 7. WALL-14265 4a-4d: Oracle-only prompt rules (Ruling 383 neutrality)
  {
    const topicForbidden =
      /\b(?:mary|joseph|david|jechonias|coniah|zerubbabel|jesus|christ|virgin|signet|matthew|luke|isaiah|jeremiah|haggai|acts|romans|hebrews|galatians|exodus|genesis|psalms|corinthians)\b/i;
    assert(
      REV43_ORACLE_PROMPT_RULES.ORACLE_R41.includes(REV43_SOURCE_CONNECTIVE_BAR_GUARD) &&
        !topicForbidden.test(REV43_SOURCE_CONNECTIVE_BAR_GUARD) &&
        !JSON.stringify(REV42_CHALLENGER_PROMPT_RULES).includes('SOURCE, CONNECTIVE, BAR, AND GUARD DISCIPLINE'),
      'P4d-7: WALL-14265 4a-4d rule is Oracle-only and 100% topic-neutral (Rulings 382/383)',
    );
  }

  // 8. HTTP router integration checks (/v1/execute/prompt-rules & /v1/execute/round-audit)
  {
    const rOracle = await handleRequest(
      new Request('http://local/v1/execute/prompt-rules', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ schema_version: SCHEMA_VERSION, input: { operation: 'oracle_rules' } }),
      }),
      { allowUnauthenticated: true },
    );
    const dOracle = (await rOracle.json()) as {
      ok: boolean;
      service_version: string;
      data: { scope: string; rules: Record<string, string> };
    };
    assert(
      rOracle.status === 200 &&
        dOracle.ok &&
        dOracle.service_version === SERVICE_VERSION &&
        dOracle.data.scope === 'oracle_only' &&
        Boolean(dOracle.data.rules.SOURCE_CONNECTIVE_BAR_GUARD),
      `P4d-8a: HTTP /v1/execute/prompt-rules (oracle_rules) serves Rev 43 WALL-14265 4a-4d under v${SERVICE_VERSION}`,
    );

    const rAudit = await handleRequest(
      new Request('http://local/v1/execute/round-audit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          schema_version: SCHEMA_VERSION,
          input: {
            operation: 'l2_link_head',
            text: "## Answer to D2 question on Juda, fathers' houses",
          },
        }),
      }),
      { allowUnauthenticated: true },
    );
    const dAudit = (await rAudit.json()) as { ok: boolean; data: { matched: boolean } };
    assert(
      rAudit.status === 200 && dAudit.ok && dAudit.data.matched === false,
      'P4d-8b: HTTP /v1/execute/round-audit (l2_link_head) rejects prose "## Answer to D2..."',
    );
  }

  console.log(`\nPhase 4d Rev 43 v3 Summary: ${passed} PASS, ${failed} FAIL`);
  if (failed > 0) throw new Error(`phase4d_rev43 failed with ${failed} failure(s)`);
}

run().catch(err => {
  console.error(err);
  const p = (globalThis as { process?: { exit?: (c: number) => void } }).process;
  if (p && typeof p.exit === 'function') p.exit(1);
});
