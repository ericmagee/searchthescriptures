import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  applyClearedByBothReaders,
  buildCheckpointKjvAndLexiconMaps,
  resolveBadTestimonyDashboardConfig,
  validateCardsDeterministic,
  type BadTestimonyDashboardState,
  type Phase2LedgerEntry,
} from '../core/bad_testimony_dashboard.ts';
import {
  hasValidDecisionLayers,
  layersNotGiven,
  listDecisionsWithoutLayers,
  resolveUniqueServedVerseRefs,
} from '../core/readers_layers_rule.ts';
import { rememberVerseWords } from '../core/original_words.ts';
import { stagePhase2ReadingsStep1, stagePhase2ReadingsStep2 } from '../orchestrator/stages_dashboard.ts';
import type { DebateCheckpoint, LlmCallRequest, OrchestratorTransports } from '../orchestrator/types.ts';

const SERVED_VERSES = [
  {
    book: 'Matthew',
    chapter: 1,
    verse: 18,
    text: 'Now the birth of Jesus Christ was on this wise: When as his mother Mary was espoused to Joseph, before they came together, she was found with child of the Holy Ghost.',
  },
  {
    book: 'Matthew',
    chapter: 1,
    verse: 19,
    text: 'Then Joseph her husband, being a just [man], and not willing to make her a publick example, was minded to put her away privily.',
  },
  {
    book: 'Matthew',
    chapter: 1,
    verse: 24,
    text: 'Then Joseph being raised from sleep did as the angel of the Lord had bidden him, and took unto him his wife:',
  },
  {
    book: 'Matthew',
    chapter: 1,
    verse: 25,
    text: 'And knew her not till she had brought forth her firstborn son: and he called his name JESUS.',
  },
  {
    book: 'Genesis',
    chapter: 4,
    verse: 1,
    text: 'And Adam knew Eve his wife; and she conceived, and bare Cain, and said, I have gotten a man from the LORD. [Cain: that is, Gotten, or, Acquired]',
  },
  {
    book: '2 Samuel',
    chapter: 7,
    verse: 12,
    text: 'And when thy days be fulfilled, and thou shalt sleep with thy fathers, I will set up thy seed after thee, which shall proceed out of thy bowels, and I will establish his kingdom.',
  },
  {
    book: 'Acts',
    chapter: 2,
    verse: 30,
    text: 'Therefore being a prophet, and knowing that God had sworn with an oath to him, that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;',
  },
  {
    book: 'Luke',
    chapter: 1,
    verse: 27,
    text: "To a virgin espoused to a man whose name was Joseph, of the house of David; and the virgin's name [was] Mary.",
  },
  {
    book: 'Luke',
    chapter: 1,
    verse: 32,
    text: 'He shall be great, and shall be called the Son of the Highest: and the Lord God shall give unto him the throne of his father David:',
  },
  {
    book: 'Luke',
    chapter: 1,
    verse: 42,
    text: 'And she spake out with a loud voice, and said, Blessed [art] thou among women, and blessed [is] the fruit of thy womb.',
  },
  {
    book: 'Luke',
    chapter: 2,
    verse: 4,
    text: 'And Joseph also went up from Galilee, out of the city of Nazareth, into Judaea, unto the city of David, which is called Bethlehem; (because he was of the house and lineage of David:)',
  },
  {
    book: 'Luke',
    chapter: 2,
    verse: 48,
    text: 'And when they saw him, they were amazed: and his mother said unto him, Son, why hast thou thus dealt with us? behold, thy father and I have sought thee sorrowing.',
  },
  {
    book: 'Hebrews',
    chapter: 2,
    verse: 16,
    text: 'For verily he took not on [him the nature of] angels; but he took on [him] the seed of Abraham. [took not...: Gr. taketh not hold of angels, but of the seed of Abraham he taketh hold]',
  },
];

function withEnv<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

async function withEnvAsync<T>(vars: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const prev: Record<string, string | undefined> = {};
  for (const [k, v] of Object.entries(vars)) {
    prev[k] = process.env[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(prev)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

describe('Phase 303: WALL-20824 C & 20826 A(2) -- Missing Verse Reference Lookup & Return Reply Stored', () => {
  it('resolves exact Run 87 R4 p5_admin whole-verse layers without modifying a single word of reader text', () => {
    const kjvMap = buildCheckpointKjvAndLexiconMaps({
      verse_sheets: { C1: SERVED_VERSES, D1: SERVED_VERSES },
    }).kjvMap;

    // Seed original-words cache for Matthew 1:19 so l2 word verification is also exercised.
    rememberVerseWords(['matthew 1:19'], [
      { book: 'Matthew', chapter: 1, verse: 19, word_position: 1, strongs_number: 'G435', morph: 'N-NSM' },
    ]);

    const run87Items = [
      {
        num: 1,
        side: 'DEFENDER',
        layers: {
          l1: SERVED_VERSES[1].text, // Matthew 1:19 without ref
          l2: 'G435 aner: a man, husband.',
          l3: `${SERVED_VERSES[0].text} | ${SERVED_VERSES[4].text} | ${SERVED_VERSES[2].text}`,
          links: {
            l1: 'Matthew 1:19 names Joseph her husband.',
            l2: 'G435 aner is the husband word.',
            l3: 'Genesis 4:1 and Matthew 1:18 set the stated rows.',
          },
          l4: 'CR4 lays the knowing again; the response is NONE.',
        },
      },
      {
        num: 2,
        side: 'CHALLENGER',
        layers: {
          l1: SERVED_VERSES[7].text, // Luke 1:27 without ref
          l2: 'G1537 ek and G3624 oikos stand in the verse.',
          l3: `${SERVED_VERSES[6].text} | ${SERVED_VERSES[10].text} | ${SERVED_VERSES[8].text} | ${SERVED_VERSES[9].text}`,
          links: {
            l1: 'Luke 1:27 states the house of David of Joseph.',
            l2: 'G1537 and G3624 mark Joseph as of David house.',
            l3: 'Acts 2:30 and Luke 2:4 give the paternal descent rows.',
          },
          l4: 'The line is withdrawn in DR4; nothing rests on it.',
        },
      },
      {
        num: 4,
        side: 'DEFENDER',
        layers: {
          l1: SERVED_VERSES[11].text, // Luke 2:48 without ref
          l2: 'G3962 pater: father, parent.',
          l3: `${SERVED_VERSES[12].text} | ${SERVED_VERSES[4].text} | ${SERVED_VERSES[1].text}`,
          links: {
            l1: 'Luke 2:48 is the row where Mary calls Joseph father.',
            l2: 'G3962 pater spans near or more remote father.',
            l3: 'Genesis 4:1 and Matthew 1:19 supply the replacement rows.',
          },
          l4: 'CR4 shows layers in place of Read with D1.',
        },
      },
    ];

    const snapshotBefore = JSON.stringify(run87Items);

    withEnv({ FOUR_LAYERS_REQUIRED_ENABLED: '1' }, () => {
      for (const it of run87Items) {
        // Without servedKjvMap: fails because no Book Ch:V is written in l1 / l3
        const missingNoMap = layersNotGiven(it.layers);
        assert.ok(missingNoMap.some(x => x.layer === 'l1' && x.why === 'names no verse'));
        assert.ok(missingNoMap.some(x => x.layer === 'l3'));
        assert.equal(hasValidDecisionLayers(it.layers, false), false);

        // With servedKjvMap: passes cleanly!
        const missingWithMap = layersNotGiven(it.layers, kjvMap);
        assert.deepEqual(missingWithMap, [], `Run 87 item #${it.num} (${it.side}) must pass with servedKjvMap`);
        assert.equal(hasValidDecisionLayers(it.layers, false, false, kjvMap), true);
      }

      assert.deepEqual(
        listDecisionsWithoutLayers({ items: run87Items }, { class1Nums: new Set([1, 2, 4]), servedKjvMap: kjvMap }),
        [],
      );

      // Wrong Strong's number against resolved l1 (Matthew 1:19) still fails l2 check!
      const badL2 = {
        ...run87Items[0].layers,
        l2: 'G9999 fakeword: not in Matthew 1:19.',
      };
      const badL2Missing = layersNotGiven(badL2, kjvMap);
      assert.ok(badL2Missing.some(x => x.layer === 'l2'));
    });

    // ZERO reader words changed!
    assert.equal(JSON.stringify(run87Items), snapshotBefore);
  });

  it('resolves ONLY unique whole-verse matches and keeps [L3] distinct-from-[L1] active (20826 A 2)', () => {
    const kjvMap = new Map<string, string>([
      ['Matthew 1:19', SERVED_VERSES[1].text],
      ['Genesis 4:1', SERVED_VERSES[4].text],
      ['Psalm 14:1', 'The fool hath said in his heart, [There is] no God.'],
      ['Psalm 53:1', 'The fool hath said in his heart, [There is] no God.'],
      ['Psalm 2:7', 'I will declare the decree: the LORD hath said unto me, Thou [art] my Son; this day have I begotten thee.'],
    ]);

    // 1. Unique whole verse (with or without outer quotes) resolves to 1 canonical key
    assert.deepEqual(resolveUniqueServedVerseRefs(SERVED_VERSES[1].text, kjvMap, false), ['matthew 1:19']);
    assert.deepEqual(resolveUniqueServedVerseRefs(`"${SERVED_VERSES[1].text}"`, kjvMap, false), ['matthew 1:19']);

    // 2. Partial clause does NOT resolve
    assert.deepEqual(
      resolveUniqueServedVerseRefs('Then Joseph her husband, being a just [man]', kjvMap, false),
      [],
    );

    // 3. Altered wording (1 word dropped) does NOT resolve
    assert.deepEqual(
      resolveUniqueServedVerseRefs(
        'Then Joseph her husband, being a just [man], was minded to put her away privily.',
        kjvMap,
        false,
      ),
      [],
    );

    // 4. Ambiguous text matching TWO distinct verses in servedKjvMap resolves NOTHING
    assert.deepEqual(
      resolveUniqueServedVerseRefs('The fool hath said in his heart, [There is] no God.', kjvMap, false),
      [],
    );

    // 5. WALL-20826 A (2): [L3] quoting the same [L1] verse STILL FAILS across all combinations!
    withEnv({ FOUR_LAYERS_REQUIRED_ENABLED: '1' }, () => {
      const sameVerseCases = [
        // Both unreferenced
        { l1: SERVED_VERSES[1].text, l3: SERVED_VERSES[1].text },
        // l1 explicit, l3 unreferenced same verse
        { l1: `Matthew 1:19: "${SERVED_VERSES[1].text}"`, l3: SERVED_VERSES[1].text },
        // l1 unreferenced, l3 explicit same verse
        { l1: SERVED_VERSES[1].text, l3: `Matthew 1:19: "${SERVED_VERSES[1].text}"` },
        // Psalm / Psalms alias parity on same verse
        {
          l1: 'I will declare the decree: the LORD hath said unto me, Thou [art] my Son; this day have I begotten thee.',
          l3: 'Psalms 2:7: "I will declare the decree..."',
        },
      ];
      for (const c of sameVerseCases) {
        const layers = {
          l1: c.l1,
          l2: 'G435 aner: husband.',
          l3: c.l3,
          links: {
            l1: 'Primary verse.',
            l2: 'Original word.',
            l3: 'Supporting verse.',
          },
          l4: 'Decision text.',
        };
        const missing = layersNotGiven(layers, kjvMap);
        assert.ok(
          missing.some(x => x.layer === 'l3' && x.why.includes('other than')),
          `same-verse [L3] must still fail: l1=${c.l1.slice(0, 30)} l3=${c.l3.slice(0, 30)}`,
        );
        assert.equal(hasValidDecisionLayers(layers, false, false, kjvMap), false);
      }

      // Mixed l3: one repeated l1 verse + one distinct unreferenced verse -> PASSES!
      const mixedL3 = {
        l1: SERVED_VERSES[1].text,
        l2: 'G435 aner: husband.',
        l3: `Matthew 1:19: "${SERVED_VERSES[1].text}" | ${SERVED_VERSES[4].text}`,
        links: {
          l1: 'Primary verse.',
          l2: 'Original word.',
          l3: 'Supporting verse.',
        },
        l4: 'Decision text.',
      };
      assert.deepEqual(layersNotGiven(mixedL3, kjvMap), []);
      assert.equal(hasValidDecisionLayers(mixedL3, false, false, kjvMap), true);
    });
  });

  it('accepts Run 87 unreferenced P5 layers in stagePhase2ReadingsStep1 with 0 send-backs AND stores return replies on send-back (OK, invalid JSON, and error)', async () => {
    const makeLedger = (): Phase2LedgerEntry[] => [
      {
        num: 1,
        side: 'DEFENDER',
        round: 'CR1',
        entered_after_round: 2,
        line_pos_in_round: 100,
        link_id: 'D1', // keystone tested directly
        quote: 'So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.',
        class: 'CLASS 1',
        card: {
          l1_verse: 'Matthew 1:18',
          l2_lexicon: { strong: 'G4905', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'come together' },
          l3_support: 'Matthew 1:25',
          l4_footing: { tagged_l4: true, lower_layers_shown: 3, presuppose_flag: true } as unknown as Phase2LedgerEntry['card']['l4_footing'],
          establishment: 'Circular.',
        },
        status: 'OPEN',
        dispute_kind: null,
        count: 1,
        laid_in_rounds: ['CR1'],
        laid_quotes: ['So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.'],
      },
      {
        num: 2,
        side: 'CHALLENGER',
        round: 'DR1',
        entered_after_round: 3,
        line_pos_in_round: 200,
        link_id: 'C1', // challenger keystone tested directly
        quote: "With the begetting in her being of the Holy Ghost, David's flesh reaches the child through Mary.",
        class: 'CLASS 1',
        card: {
          l1_verse: 'Acts 2:30',
          l2_lexicon: { strong: 'G3751', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'loin' },
          l3_support: 'Luke 1:32',
          l4_footing: { tagged_l4: true, lower_layers_shown: 3, presuppose_flag: true } as unknown as Phase2LedgerEntry['card']['l4_footing'],
          establishment: 'Circular.',
        },
        status: 'OPEN',
        dispute_kind: null,
        count: 1,
        laid_in_rounds: ['DR1'],
        laid_quotes: ["With the begetting in her being of the Holy Ghost, David's flesh reaches the child through Mary."],
      },
    ];

    const cfg = resolveBadTestimonyDashboardConfig({
      enabled: true,
      partAEnabled: true,
      readingsEnabled: true,
      concedeByCountEnabled: true,
      acknowledgmentEnabled: true,
    });

    const baseCp = (ledger: Phase2LedgerEntry[]): DebateCheckpoint =>
      ({
        debate_id: 'test-p303',
        run_token: 'tok-p303',
        stage_cursor: 'BAD_TESTIMONY_PHASE2_R4_STEP1',
        call_costs: [],
        request: {
          bad_testimony_dashboard: {
            enabled: true,
            partAEnabled: true,
            readingsEnabled: true,
            concedeByCountEnabled: true,
            acknowledgmentEnabled: true,
          },
        },
        rounds: {
          CR1: 'So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.',
          DR1: "With the begetting in her being of the Holy Ghost, David's flesh reaches the child through Mary.",
          CR2: 'Defender R2.',
          DR2: 'Challenger R2.',
          CR3: 'Defender R3.',
          DR3: 'Challenger R3.',
          CR4: 'Defender R4 holds it.',
          DR4: 'I withdraw this step completely.',
        },
        verse_sheets: { C1: SERVED_VERSES, D1: SERVED_VERSES },
        l2_sheets: {},
        bad_testimony_dashboard: {
          enabled: true,
          config: cfg,
          keystone_grants_entries: [],
          phase2_ledger: ledger,
          phase2_entered_conceded: [],
          unnumbered_l2_added: [],
          word_form_lines: [],
          final_entries: [],
          missed_class1_candidates: [],
          backup_audit_flags: [],
          admin_sendback_decisions: [],
          admin_sendback_missed_class1_decisions: [],
          sign_offs: [],
          warnings: [],
        } as unknown as BadTestimonyDashboardState,
      }) as unknown as DebateCheckpoint;

    const p5ValidUnref = JSON.stringify({
      items: [
        {
          num: 1,
          laid_again: 'NO',
          laid_quote: null,
          response: 'NONE',
          layers_round: null,
          response_quote: null,
          carries: null,
          why: 'Defender did not withdraw or cure the entry.',
          layers: {
            l1: SERVED_VERSES[1].text,
            l2: 'G435 aner: husband.',
            l3: `${SERVED_VERSES[0].text} | ${SERVED_VERSES[4].text}`,
            links: {
              l1: 'Matthew 1:19 names Joseph her husband.',
              l2: 'G435 aner is husband.',
              l3: 'Matthew 1:18 and Genesis 4:1 are the cited rows.',
            },
            l4: 'Response is NONE.',
          },
        },
        {
          num: 2,
          laid_again: 'NO',
          laid_quote: null,
          response: 'WITHDRAWN',
          layers_round: null,
          response_quote: 'I withdraw this step completely.',
          carries: null,
          why: 'Challenger openly withdrew the step in DR4.',
          layers: {
            l1: SERVED_VERSES[7].text,
            l2: 'G1537 ek and G3624 oikos.',
            l3: `${SERVED_VERSES[6].text} | ${SERVED_VERSES[10].text}`,
            links: {
              l1: 'Luke 1:27 names Joseph of David house.',
              l2: 'G1537 ek marks origin.',
              l3: 'Acts 2:30 and Luke 2:4 state Davidic lineage.',
            },
            l4: 'Challenger withdrew the step.',
          },
        },
      ],
    });

    await withEnvAsync(
      {
        FOUR_LAYERS_REQUIRED_ENABLED: '1',
        READERS_ENFORCERS_LAYERS_RULE_ENABLED: '1',
        LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: '1',
      },
      async () => {
        // Case A: Both P5 replies use unreferenced whole verses -> 0 send-backs triggered!
        const stagesCalledA: string[] = [];
        const transportsA = {
          llm: {
            call: async (req: LlmCallRequest) => {
              stagesCalledA.push(req.stage);
              if (req.stage.includes('P5')) {
                return { text: p5ValidUnref, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 90 };
              }
              return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop', prompt_tokens: 50, completion_tokens: 10 };
            },
          },
        } as unknown as OrchestratorTransports;

        const outA = await stagePhase2ReadingsStep1(baseCp(makeLedger()), transportsA, 4);
        assert.equal(
          stagesCalledA.filter(s => s.includes('SENDBACK')).length,
          0,
          'no layers send-back should trigger when whole verses resolve uniquely from servedKjvMap',
        );
        const r4A = outA.bad_testimony_dashboard?.phase2_readings_by_round?.R4;
        assert.equal(r4A?.p5_admin?.attempts[0]?.raw_text, p5ValidUnref, 'reader raw_text must remain untouched');
        assert.equal(r4A?.p5_admin?.layers_sendback_attempts, undefined);
        const outC1 = outA.bad_testimony_dashboard?.phase2_ledger?.find(e => e.num === 2);
        assert.equal(outC1?.status, 'WITHDRAWN', 'Challenger keystone entry must update to WITHDRAWN');

        // Case B: P5 admin omits layers -> send-back runs and succeeds -> layers_sendback_attempts stores return reply!
        const p5MissingLayers = JSON.stringify({
          items: [
            {
              num: 1,
              laid_again: 'NO',
              laid_quote: null,
              response: 'NONE',
              layers_round: null,
              response_quote: null,
              carries: null,
              why: 'No cure.',
              layers: { l1: '', l2: '', l3: '', l4: '' },
            },
            {
              num: 2,
              laid_again: 'NO',
              laid_quote: null,
              response: 'WITHDRAWN',
              layers_round: null,
              response_quote: 'I withdraw this step completely.',
              carries: null,
              why: 'Withdrawn.',
              layers: {
                l1: SERVED_VERSES[7].text,
                l2: 'G1537 ek.',
                l3: SERVED_VERSES[6].text,
                links: { l1: 'Luke 1:27.', l2: 'G1537.', l3: 'Acts 2:30.' },
                l4: 'Withdrawn.',
              },
            },
          ],
        });
        const sendBackReplyOk = JSON.stringify({
          items: [
            {
              num: 1,
              layers: {
                l1: SERVED_VERSES[1].text,
                l2: 'G435 aner: husband.',
                l3: SERVED_VERSES[4].text,
                links: { l1: 'Matthew 1:19.', l2: 'G435.', l3: 'Genesis 4:1.' },
                l4: 'Response is NONE.',
              },
            },
          ],
        });

        const transportsB = {
          llm: {
            call: async (req: LlmCallRequest) => {
              if (req.stage.includes('P5') && req.stage.includes('GLM') && req.stage.includes('SENDBACK')) {
                return { text: sendBackReplyOk, finish_reason: 'stop', prompt_tokens: 140, completion_tokens: 65 };
              }
              if (req.stage.includes('P5') && req.stage.includes('GLM')) {
                return { text: p5MissingLayers, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 50 };
              }
              if (req.stage.includes('P5') && req.stage.includes('LUNA')) {
                return { text: p5ValidUnref, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 90 };
              }
              return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop', prompt_tokens: 50, completion_tokens: 10 };
            },
          },
        } as unknown as OrchestratorTransports;

        const outB = await stagePhase2ReadingsStep1(baseCp(makeLedger()), transportsB, 4);
        const r4B = outB.bad_testimony_dashboard?.phase2_readings_by_round?.R4;
        assert.equal(r4B?.p5_admin?.attempts.length, 1);
        assert.equal(r4B?.p5_admin?.attempts[0]?.raw_text, p5MissingLayers);
        assert.equal(r4B?.p5_admin?.layers_sendback_attempts?.length, 1);
        assert.equal(r4B?.p5_admin?.layers_sendback_attempts?.[0]?.status, 'OK');
        assert.equal(r4B?.p5_admin?.layers_sendback_attempts?.[0]?.raw_text, sendBackReplyOk);
        assert.equal(r4B?.p5_admin?.layers_sendback_attempts?.[0]?.prompt_tokens, 140);
        assert.equal(r4B?.p5_admin?.layers_sendback_attempts?.[0]?.completion_tokens, 65);
        assert.equal(r4B?.p5_admin?.layers_sendback_failed, undefined);

        // Case C: Send-back returns unparseable JSON -> layers_sendback_failed=true AND raw_text still stored!
        const badSbRaw = 'not valid json at all {{{';
        const transportsC = {
          llm: {
            call: async (req: LlmCallRequest) => {
              if (req.stage.includes('P5') && req.stage.includes('GLM') && req.stage.includes('SENDBACK')) {
                return { text: badSbRaw, finish_reason: 'stop', prompt_tokens: 120, completion_tokens: 12 };
              }
              if (req.stage.includes('P5') && req.stage.includes('GLM')) {
                return { text: p5MissingLayers, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 50 };
              }
              if (req.stage.includes('P5') && req.stage.includes('LUNA')) {
                return { text: p5ValidUnref, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 90 };
              }
              return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop', prompt_tokens: 50, completion_tokens: 10 };
            },
          },
        } as unknown as OrchestratorTransports;

        const outC = await stagePhase2ReadingsStep1(baseCp(makeLedger()), transportsC, 4);
        const r4C = outC.bad_testimony_dashboard?.phase2_readings_by_round?.R4;
        assert.equal(r4C?.p5_admin?.layers_sendback_failed, true);
        assert.equal(r4C?.p5_admin?.layers_sendback_attempts?.length, 1);
        assert.equal(r4C?.p5_admin?.layers_sendback_attempts?.[0]?.status, 'FAILED');
        assert.equal(r4C?.p5_admin?.layers_sendback_attempts?.[0]?.error, 'unparseable JSON');
        assert.equal(r4C?.p5_admin?.layers_sendback_attempts?.[0]?.raw_text, badSbRaw);

        // Case D: Send-back throws error -> layers_sendback_failed=true AND failure attempt still stored!
        const transportsD = {
          llm: {
            call: async (req: LlmCallRequest) => {
              if (req.stage.includes('P5') && req.stage.includes('GLM') && req.stage.includes('SENDBACK')) {
                throw new Error('upstream 502 timeout');
              }
              if (req.stage.includes('P5') && req.stage.includes('GLM')) {
                return { text: p5MissingLayers, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 50 };
              }
              if (req.stage.includes('P5') && req.stage.includes('LUNA')) {
                return { text: p5ValidUnref, finish_reason: 'stop', prompt_tokens: 100, completion_tokens: 90 };
              }
              return { text: JSON.stringify({ entries: [] }), finish_reason: 'stop', prompt_tokens: 50, completion_tokens: 10 };
            },
          },
        } as unknown as OrchestratorTransports;

        const outD = await stagePhase2ReadingsStep1(baseCp(makeLedger()), transportsD, 4);
        const r4D = outD.bad_testimony_dashboard?.phase2_readings_by_round?.R4;
        assert.equal(r4D?.p5_admin?.layers_sendback_failed, true);
        assert.equal(r4D?.p5_admin?.layers_sendback_attempts?.length, 1);
        assert.equal(r4D?.p5_admin?.layers_sendback_attempts?.[0]?.status, 'FAILED');
        assert.equal(r4D?.p5_admin?.layers_sendback_attempts?.[0]?.error, 'upstream 502 timeout');
      },
    );
  });

  it('integrates Commit 1 + Commit 2 together on P3 clear when clearing answers hold unreferenced whole KJV verses', async () => {
    const kjvMap = buildCheckpointKjvAndLexiconMaps({
      verse_sheets: { C1: SERVED_VERSES },
    }).kjvMap;

    const quote =
      'So Joseph knew Mary his wife within the espousal, before the withholding that begins at the taking.';
    const unrefLayers = {
      l1: SERVED_VERSES[1].text,
      l2: 'G435 aner: husband.',
      l3: `${SERVED_VERSES[4].text} | ${SERVED_VERSES[6].text}`,
      links: {
        l1: 'Matthew 1:19 names Joseph her husband.',
        l2: 'G435 aner carries husband.',
        l3: 'Genesis 4:1 and Acts 2:30 supply the cited rows.',
      },
      l4: 'Not CLASS 1: the reason given is rows, not the answer.',
    };

    await withEnvAsync(
      {
        FOUR_LAYERS_REQUIRED_ENABLED: '1',
        READERS_ENFORCERS_LAYERS_RULE_ENABLED: '1',
        LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: '1',
      },
      async () => {
        // Direct applyClearedByBothReaders with servedKjvMap clears cleanly
        const res = applyClearedByBothReaders({
          ledger: [
            {
              num: 1,
              side: 'DEFENDER',
              round: 'CR1',
              entered_after_round: 2,
              line_pos_in_round: 100,
              link_id: 'D5',
              quote,
              class: 'CLASS 1',
              card: {
                l1_verse: 'Matthew 1:18',
                l2_lexicon: { strong: 'G4905', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'come together' },
                l3_support: 'Matthew 1:25',
                l4_footing: { tagged_l4: true, lower_layers_shown: 3, presuppose_flag: true } as unknown as Phase2LedgerEntry['card']['l4_footing'],
                establishment: 'Circular.',
              },
              status: 'OPEN',
              dispute_kind: null,
              count: 2,
              laid_in_rounds: ['CR1', 'CR4'],
              laid_quotes: [quote, quote],
            },
          ],
          adminStep1Kept: [
            {
              step1_idx: 0,
              side: 'DEFENDER',
              round: 'CR1',
              quote,
              class: 'CLASS 1',
              opened_round: 'CR1',
              status_at_close: 'OPEN',
              curing_quote: null,
              card: {
                l1_verse: 'Matthew 1:18',
                l2_lexicon: { strong: 'G4905', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'come together' },
                l3_support: 'Matthew 1:25',
                l4_footing: { tagged_l4: true, lower_layers_shown: 3, presuppose_flag: true } as unknown as Phase2LedgerEntry['card']['l4_footing'],
                establishment: 'Circular.',
              },
              reason: 'Circular.',
              layer_audit: {
                quote_verified_verbatim: true,
                quote_in_l4_block: true,
                lower_layers_count_deterministic: 3,
                lower_layers_count_reported: 3,
                lower_layers_mismatch: false,
                strong_verified_against_sheet: true,
                curing_quote_verified: false,
              },
            },
          ],
          p2Flags: [
            {
              step1_idx: 0,
              flag_type: 'FLAG_FALSE_POSITIVE',
              reason_code: 'NOT_A_FAULT',
              evidence_quote: 'Genesis 4:1 gives the means.',
              suggested_curing_quote: null,
              explanation: 'The quoted grounds are rows, not the Defender answer itself.',
              evidence_verified: true,
              layers: unrefLayers,
            },
          ],
          p3Decisions: [
            {
              step1_idx: 0,
              action: 'WITHDRAW',
              rationale: 'FLAG_FALSE_POSITIVE is right; the grounds are stated rows.',
              updated_entry: null,
              layers: unrefLayers,
            },
          ],
          afterRound: 4,
          servedKjvMap: kjvMap,
        });

        assert.deepEqual(res.clearedNums, [1]);
        assert.equal(res.ledger[0].status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
        assert.equal(res.ledger[0].count, 0);
        // Reader layer strings remain untouched!
        assert.equal(res.ledger[0].cleared_by_both?.admin_layers.l1, SERVED_VERSES[1].text);

        // And end-to-end stagePhase2ReadingsStep2 (P3) passes servedKjvMap automatically from cp.verse_sheets!
        const cfg = resolveBadTestimonyDashboardConfig({
          enabled: true,
          partAEnabled: true,
          readingsEnabled: true,
          concedeByCountEnabled: true,
        });
        const cpP3: DebateCheckpoint = {
          debate_id: 'test-p303-p3',
          run_token: 'tok-p303-p3',
          stage_cursor: 'BAD_TESTIMONY_PHASE2_R4_STEP2',
          call_costs: [],
          rounds: { CR1: `[L4] ${quote}`, DR1: 'x', CR2: 'x', DR2: 'x', CR3: 'x', DR3: 'x', CR4: 'x', DR4: 'x' },
          verse_sheets: { C1: SERVED_VERSES },
          l2_sheets: {},
          bad_testimony_dashboard: {
            enabled: true,
            config: cfg,
            keystone_grants_entries: [],
            phase2_ledger: [
              {
                num: 1,
                side: 'DEFENDER',
                round: 'CR1',
                entered_after_round: 2,
                line_pos_in_round: 100,
                link_id: 'D5',
                quote,
                class: 'CLASS 1',
                card: {
                  l1_verse: 'Matthew 1:18',
                  l2_lexicon: { strong: 'G4905', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'come together' },
                  l3_support: 'Matthew 1:25',
                  l4_footing: { tagged_l4: true, lower_layers_shown: 3, presuppose_flag: true } as unknown as Phase2LedgerEntry['card']['l4_footing'],
                  establishment: 'Circular.',
                },
                status: 'OPEN',
                dispute_kind: null,
                count: 2,
                laid_in_rounds: ['CR1', 'CR4'],
                laid_quotes: [quote, quote],
              },
            ],
            phase2_entered_conceded: [],
            unnumbered_l2_added: [],
            word_form_lines: [],
            final_entries: [],
            missed_class1_candidates: [],
            backup_audit_flags: [],
            admin_sendback_decisions: [],
            admin_sendback_missed_class1_decisions: [],
            sign_offs: [],
            warnings: [],
            phase2_pending_step: {
              after_round: 4,
              step2_sub_phase: 'P3',
              p1_admin_validation: {
                raised_count: 1,
                kept_count: 1,
                rejected_count: 0,
                held_link_question_count: 0,
                kept: [
                  {
                    step1_idx: 0,
                    side: 'DEFENDER',
                    round: 'CR1',
                    quote,
                    class: 'CLASS 1',
                    opened_round: 'CR1',
                    status_at_close: 'OPEN',
                    curing_quote: null,
                    card: {
                      l1_verse: 'Matthew 1:18',
                      l2_lexicon: { strong: 'G4905', served_gloss_check: 'MATCHES_SHEET', served_gloss_snippet: 'come together' },
                      l3_support: 'Matthew 1:25',
                      l4_footing: { tagged_l4: true, lower_layers_shown: 3, presuppose_flag: true } as unknown as Phase2LedgerEntry['card']['l4_footing'],
                      establishment: 'Circular.',
                    },
                    reason: 'Circular.',
                    layer_audit: {
                      quote_verified_verbatim: true,
                      quote_in_l4_block: true,
                      lower_layers_count_deterministic: 3,
                      lower_layers_count_reported: 3,
                      lower_layers_mismatch: false,
                      strong_verified_against_sheet: true,
                      curing_quote_verified: false,
                    },
                  },
                ],
                rejected: [],
                held_link_questions: [],
                diagnostics: [],
              },
              p1_backup_validation: {
                raised_count: 0,
                kept_count: 0,
                rejected_count: 0,
                held_link_question_count: 0,
                kept: [],
                rejected: [],
                held_link_questions: [],
                diagnostics: [],
              },
              missed_class1_candidates: [],
              p2_record: {
                role: 'BACKUP_AUDIT_STEP2',
                model: 'moonshotai/kimi-k2.5',
                fam: 'openrouter',
                attempt_status: 'OK',
                attempts: [],
                parsed_count: 1,
                error: null,
              },
              p2_flags: [
                {
                  step1_idx: 0,
                  flag_type: 'FLAG_FALSE_POSITIVE',
                  reason_code: 'NOT_A_FAULT',
                  evidence_quote: 'Genesis 4:1 gives the means.',
                  suggested_curing_quote: null,
                  explanation: 'The quoted grounds are rows, not the Defender answer itself.',
                  evidence_verified: true,
                  layers: unrefLayers,
                },
              ],
            },
            phase2_readings_by_round: {
              R4: {
                after_round: 4,
                status: 'IN_PROGRESS',
                p2_backup_audit: {
                  role: 'BACKUP_AUDIT_STEP2',
                  model: 'moonshotai/kimi-k2.5',
                  fam: 'openrouter',
                  attempt_status: 'OK',
                  attempts: [],
                  parsed_count: 1,
                  error: null,
                },
              },
            },
          } as unknown as BadTestimonyDashboardState,
        } as unknown as DebateCheckpoint;

        const outP3 = await stagePhase2ReadingsStep2(
          cpP3,
          {
            llm: {
              call: async () => ({
                text: JSON.stringify({
                  decisions: [
                    {
                      step1_idx: 0,
                      action: 'WITHDRAW',
                      rationale: 'FLAG_FALSE_POSITIVE is right; the grounds are stated rows.',
                      updated_entry: null,
                      layers: unrefLayers,
                    },
                  ],
                  missed_class1_decisions: [],
                }),
                finish_reason: 'stop',
                prompt_tokens: 90,
                completion_tokens: 70,
              }),
            },
          } as unknown as OrchestratorTransports,
          4,
        );

        const e1 = outP3.bad_testimony_dashboard?.phase2_ledger?.find(e => e.num === 1);
        assert.equal(e1?.status, 'CLEARED_BY_BOTH_DASHBOARD_ADMINS');
        assert.equal(e1?.count, 0);
      },
    );
  });

  it('forwards servedKjvMap into validateCardsDeterministic circular_checks (Defender and Challenger) under CIRCULAR_THREE_CHECKS_ENABLED=1', () => {
    withEnv(
      {
        READERS_ENFORCERS_LAYERS_RULE_ENABLED: '1',
        FOUR_LAYERS_REQUIRED_ENABLED: '1',
        CIRCULAR_THREE_CHECKS_ENABLED: '1',
      },
      () => {
        const kjvMap = buildCheckpointKjvAndLexiconMaps({ verse_sheets: { C1: SERVED_VERSES } }).kjvMap;
        const makeUnrefCheckLayers = (l4: string) => ({
          l1: SERVED_VERSES[1].text,
          l2: 'G435 aner: husband.',
          l3: SERVED_VERSES[2].text,
          links: {
            l1: 'The served row names Joseph her husband.',
            l2: 'G435 aner is husband on the served row.',
            l3: 'The supporting row states the taking.',
          },
          l4,
        });
        const makePartialCheckLayers = (l4: string) => ({
          l1: 'Then Joseph her husband, being a just',
          l2: 'G435 aner: husband.',
          l3: SERVED_VERSES[2].text,
          links: {
            l1: 'Partial quote without a reference.',
            l2: 'G435 aner is husband.',
            l3: 'Supporting row.',
          },
          l4,
        });

        for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
          const rk = side === 'DEFENDER' ? 'CR1' : 'DR1';
          const quote = 'So Joseph knew Mary his wife within the espousal.';
          const ground = 'Because Joseph was her husband, the child is already proved to be his.';
          const rounds = {
            [rk]: `[L1] Matthew 1:19\n[L2] G435 aner\n[L3] Matthew 1:24\n[L4] ${quote} ${ground}`,
          };
          const buildRawEntry = (checkLayers: ReturnType<typeof makeUnrefCheckLayers>) => ({
            run: 'tok-c1-checks',
            side,
            round: rk,
            quote,
            class: 'CLASS 1',
            status_at_close: 'OPEN',
            reason: 'Circular step uses its own disputed answer as ground.',
            card: {
              l1_verse: 'Matthew 1:19',
              l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null },
              l3_support: 'Matthew 1:24',
              l4_footing: {
                tagged_l4: true,
                lower_layers_shown: 3,
                presupposes_final_answer: true,
                disputed_ground_used: ground,
              },
              establishment: 'The ground assumes the disputed answer directly without proving it from the rows.',
            },
            layers: checkLayers,
            circular_checks: {
              reason_quoted: {
                answer: 'YES',
                words: ground,
                layers: makeUnrefCheckLayers('The reason quoted is the disputed line itself.'),
              },
              kind_of_step: {
                kind: 'ANSWER',
                answer: 'YES',
                answer_words: 'already proved to be his',
                layers: makeUnrefCheckLayers('The step assumes the disputed answer directly.'),
              },
              rows_fall_short: {
                topic_open: 'NO',
                answer_settled: 'YES',
                layers: checkLayers,
              },
            },
          });

          // Right case: unreferenced whole served 1611 KJV verses in circular_checks pass BOTH
          // listDecisionsWithoutLayers AND validateCardsDeterministic when servedKjvMap is supplied!
          const validEntry = buildRawEntry(makeUnrefCheckLayers('The rows do not state the disputed union.'));
          const missing = listDecisionsWithoutLayers(
            { entries: [validEntry] },
            { requiredArrayKey: 'entries', servedKjvMap: kjvMap },
          );
          assert.deepEqual(missing, [], `listDecisionsWithoutLayers must accept unref served KJV checks for ${side}`);

          const validatedOk = validateCardsDeterministic([validEntry], rounds, null, {
            enforceClass1DisputedGround: true,
            servedKjvMap: kjvMap,
          });
          assert.equal(validatedOk.kept.length, 1, `validateCardsDeterministic must keep unref served KJV check for ${side}`);
          assert.equal(validatedOk.rejected.length, 0);

          // Wrong case: partial (non-whole-verse) unreferenced quote in circular_checks MUST still be refused!
          const badEntry = buildRawEntry(makePartialCheckLayers('The rows do not state the disputed union.'));
          const validatedBad = validateCardsDeterministic([badEntry], rounds, null, {
            enforceClass1DisputedGround: true,
            servedKjvMap: kjvMap,
          });
          assert.equal(validatedBad.kept.length, 0, `partial unref quote in circular_checks must be refused for ${side}`);
          assert.equal(validatedBad.rejected[0]?.reject_code, 'CLASS1_CHECK_WITHOUT_LAYERS');
        }
      },
    );
  });

  it('persists P5 _MISSING retry attempts AND _MISSING_LAYERS_SENDBACK return replies on p5_admin and p5_backup', async () => {
    await withEnvAsync(
      {
        READERS_ENFORCERS_LAYERS_RULE_ENABLED: '1',
        FOUR_LAYERS_REQUIRED_ENABLED: '1',
        LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED: '1',
      },
      async () => {
        const cfg = resolveBadTestimonyDashboardConfig({
          enabled: true,
          partAEnabled: true,
          readingsEnabled: true,
          concedeByCountEnabled: true,
        });
        const makeOpenEntry = (num: number, side: 'DEFENDER' | 'CHALLENGER', quote: string): Phase2LedgerEntry => ({
          num,
          side,
          round: side === 'DEFENDER' ? 'CR1' : 'DR1',
          entered_after_round: 2,
          line_pos_in_round: num * 10,
          link_id: side === 'DEFENDER' ? 'D1' : 'C1',
          quote,
          class: 'CLASS 2',
          card: {
            l1_verse: 'Matthew 1:19',
            l2_lexicon: { strong: 'NONE', served_gloss_check: 'NONE_CITED', served_gloss_snippet: null },
            l3_support: 'NONE',
            l4_footing: {
              tagged_l4: false,
              lower_layers_shown: 0,
              presupposes_final_answer: false,
              disputed_ground_used: null,
            },
            establishment: 'Unfooted claim.',
          },
          laid_in_rounds: [side === 'DEFENDER' ? 'CR1' : 'DR1'],
          laid_quotes: [quote],
          status: 'OPEN',
          dispute_kind: null,
          dispute_note: null,
          count: 1,
          glm_reading: null,
          luna_reading: null,
          response_round: null,
          response_quote: null,
          response_layers_round: null,
          response_carries: null,
        });

        const validItem = (num: number) => ({
          num,
          laid_again: 'NO',
          laid_quote: null,
          response: 'NONE',
          layers_round: null,
          response_quote: null,
          carries: null,
          why: 'Not addressed in Round 3.',
          layers: {
            l1: SERVED_VERSES[1].text,
            l2: 'G435 aner: husband.',
            l3: SERVED_VERSES[2].text,
            links: {
              l1: 'Matthew 1:19 names Joseph her husband.',
              l2: 'G435 aner is husband.',
              l3: 'Matthew 1:24 states the taking.',
            },
            l4: 'The side did not answer the open entry.',
          },
        });
        const missingLayersItem = (num: number) => ({
          num,
          laid_again: 'NO',
          laid_quote: null,
          response: 'NONE',
          layers_round: null,
          response_quote: null,
          carries: null,
          why: 'Not addressed in Round 3.',
          layers: { l1: '', l2: 'NOT LAID', l3: '', links: {}, l4: 'Missing layers.' },
        });

        const initialReply = JSON.stringify({ items: [validItem(1)] }); // omits item #2!
        const missingRetryReply = JSON.stringify({ items: [missingLayersItem(2)] }); // triggers _MISSING_LAYERS_SENDBACK!
        const missingSbReply = JSON.stringify({ items: [validItem(2)] });
        const seenStages: string[] = [];

        const transports: OrchestratorTransports = {
          llm: {
            call: async (req: LlmCallRequest) => {
              seenStages.push(req.stage);
              if (req.stage.endsWith('_MISSING_LAYERS_SENDBACK')) {
                return {
                  text: missingSbReply,
                  finish_reason: 'stop',
                  prompt_tokens: 111,
                  completion_tokens: 44,
                };
              }
              if (req.stage.endsWith('_MISSING')) {
                return {
                  text: missingRetryReply,
                  finish_reason: 'stop',
                  prompt_tokens: 105,
                  completion_tokens: 39,
                };
              }
              return {
                text: initialReply,
                finish_reason: 'stop',
                prompt_tokens: 100,
                completion_tokens: 35,
              };
            },
          },
        } as unknown as OrchestratorTransports;

        const cp: DebateCheckpoint = {
          debate_id: 'test-p303-p5-missing-sb',
          run_token: 'tok-p303-p5-missing-sb',
          stage_cursor: 'BAD_TESTIMONY_PHASE2_R3_STEP1',
          call_costs: [],
          request: {
            topic: 'Did Christ have a biological father?',
            bad_testimony_dashboard: {
              enabled: true,
              partAEnabled: true,
              readingsEnabled: true,
              concedeByCountEnabled: true,
            },
          },
          rounds: {
            CR1: 'Unfooted Defender line.',
            DR1: 'Unfooted Challenger line.',
            CR2: 'Defender R2.',
            DR2: 'Challenger R2.',
            CR3: 'No answer was given.',
            DR3: 'No answer was given.',
          },
          verse_sheets: { C1: SERVED_VERSES },
          l2_sheets: {},
          bad_testimony_dashboard: {
            enabled: true,
            zero_verdict_authority: true,
            prompts_status: 'READY',
            status: 'COMPLETED',
            config: cfg,
            keystone_grants_entries: [],
            admin_step1: null,
            backup_step1: null,
            admin_step1_validation: null,
            backup_step1_validation: null,
            missed_class1_candidates: [],
            step2_skipped_reason: null,
            backup_audit_step2: null,
            backup_audit_flags: [],
            admin_sendback_step2: null,
            admin_sendback_decisions: [],
            admin_sendback_missed_class1_decisions: [],
            admin_step2_validation: null,
            final_entries: [],
            warnings: [],
            sign_offs: [],
            phase2_ledger: [
              makeOpenEntry(1, 'DEFENDER', 'Unfooted Defender line.'),
              makeOpenEntry(2, 'CHALLENGER', 'Unfooted Challenger line.'),
            ],
            phase2_readings_by_round: {},
            completed_at: null,
          } as BadTestimonyDashboardState,
        } as unknown as DebateCheckpoint;

        const out = await stagePhase2ReadingsStep1(cp, transports, 3);
        const r3 = out.bad_testimony_dashboard?.phase2_readings_by_round?.R3;
        assert.ok(seenStages.includes('BAD_TESTIMONY_P5_R3_GLM_MISSING_LAYERS_SENDBACK'));
        assert.ok(seenStages.includes('BAD_TESTIMONY_P5_R3_LUNA_MISSING_LAYERS_SENDBACK'));
        assert.equal(r3?.p5_admin?.attempts.length, 2, 'p5_admin must keep initial + _MISSING retry attempt');
        assert.equal(r3?.p5_backup?.attempts.length, 2, 'p5_backup must keep initial + _MISSING retry attempt');
        assert.equal(r3?.p5_admin?.layers_sendback_attempts?.length, 1, 'p5_admin must persist _MISSING_LAYERS_SENDBACK');
        assert.equal(r3?.p5_backup?.layers_sendback_attempts?.length, 1, 'p5_backup must persist _MISSING_LAYERS_SENDBACK');
        assert.equal(r3?.p5_admin?.layers_sendback_attempts?.[0]?.raw_text, missingSbReply);
        assert.equal(r3?.p5_backup?.layers_sendback_attempts?.[0]?.raw_text, missingSbReply);
        assert.equal(r3?.p5_admin?.layers_sendback_attempts?.[0]?.status, 'OK');
        assert.equal(r3?.p5_backup?.layers_sendback_attempts?.[0]?.status, 'OK');
      },
    );
  });
});
