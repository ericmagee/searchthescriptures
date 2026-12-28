/**
 * Phase 278 (WALL-20583 D 1 / WALL-20585 #3 / WALL-20593 #5):
 * Strip markdown emphasis asterisks (`*`) on both sides of `normalizeSection2Containment`
 * (`core/override_ground_checker.ts`) so a judge quoting words set in bold (`**...**`)
 * or italic (`*...*`) in the rounds without the asterisks passes Section 2 containment,
 * while genuine non-containment, word substitutions, distant-sentence splices (FA14),
 * and asterisks-only strings remain refused.
 *
 * Covers Ruling 312 Rules 1-6 across ALL 11 `normalizeSection2Containment` call sites
 * (`itemDefects` for COUNT / OWN_WORDS / FACT, `laterAnswerTo`, `validateKeystoneOverrideFormV2`
 * for LINE / ROW / ROWS), both orchestrator callers (`approveOverrides` and `checkOverrides`),
 * both Defender and Challenger sides, keystones separately (Rule 5), and end-to-end
 * `concedesThatStand` -> `deriveSeatOutcome` winner derivation (Rule 6).
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  normalizeSection2Containment,
  validateKeystoneOverrideFormV2,
} from '../core/override_ground_checker.ts';
import {
  itemDefects,
  laterAnswerTo,
  type EnteredLine,
} from '../core/override_approval.ts';
import {
  concedesThatStand,
  deriveSeatOutcome,
  type EnteredConcededLinkRef,
  type JudgeConcedeAnswer,
  type LedgerSide,
  type OverrideLineItem,
  type VerdictLedger,
} from '../core/verdict_ledger.ts';
import {
  READER_POSTURE_ACCEPT_LINE,
} from '../core/bad_testimony_dashboard.ts';
import { approveOverrides } from '../orchestrator/override_approval.ts';
import { checkOverrides } from '../orchestrator/override_check.ts';

const SAID_TAIL = 'I withdraw it.** Its layers carry the step to Mary only once the conceiving is taken as settled.';
const BOLD_LINE = `**CURED: ${SAID_TAIL}`;
const PLAIN_LINE = 'CURED: I withdraw it. Its layers carry the step to Mary only once the conceiving is taken as settled.';
const ITALIC_LINE = 'CURED: *I withdraw it.* Its layers carry the step to Mary only once the conceiving is taken as settled.';

const MATT_1_20 =
  'But while he thought on these things, behold, the angel of the Lord appeared unto him in a dream, saying, Joseph, thou son of David, fear not to take unto thee Mary thy wife: for that which is conceived in her is of the Holy Ghost.';
const ROM_1_3 =
  'Concerning his Son Jesus Christ our Lord, which was made of the seed of David according to the flesh;';

const GOOD_LAYERS = {
  l1: `Matthew 1:20 "${MATT_1_20}"`,
  l2: 'G1080 gennao: to procreate / beget.',
  l3: `Romans 1:3 "${ROM_1_3}"`,
  links: {
    l1: 'Matthew 1:20 addresses Joseph directly as son of David.',
    l2: 'The verb carries the conception statement in context.',
    l3: 'Romans 1:3 joins the Davidic seed according to the flesh.',
  },
  l4: 'The quoted round words answer the entry directly.',
};

async function withEnv<T>(overrides: Record<string, string | undefined>, fn: () => T | Promise<T>): Promise<T> {
  const prev: Record<string, string | undefined> = {};
  for (const k of Object.keys(overrides)) {
    prev[k] = process.env[k];
    const v = overrides[k];
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  try {
    return await fn();
  } finally {
    for (const k of Object.keys(prev)) {
      if (prev[k] === undefined) delete process.env[k];
      else process.env[k] = prev[k];
    }
  }
}

test('D1-1 (Direct normalizeSection2Containment): strips bold/italic asterisks without collapsing word boundaries or allowing fakes', () => {
  assert.equal(normalizeSection2Containment(BOLD_LINE), normalizeSection2Containment(PLAIN_LINE));
  assert.equal(normalizeSection2Containment(ITALIC_LINE), normalizeSection2Containment(PLAIN_LINE));
  assert.equal(normalizeSection2Containment('**one** *two* ***three***'), 'one two three');
  assert.equal(normalizeSection2Containment('**word**,'), 'word,');
  assert.equal(normalizeSection2Containment('***'), '');
  assert.equal(normalizeSection2Containment('**  *  **'), '');
  assert.notEqual(normalizeSection2Containment('**one**'), normalizeSection2Containment('one two'));
  assert.equal(
    normalizeSection2Containment(BOLD_LINE).includes(normalizeSection2Containment('I withdraw it all.')),
    false,
  );
  // Preserves FA14 contiguous word-sequence requirement (far sentences spliced together fail)
  const twoFar = normalizeSection2Containment('**CURED: I withdraw it.** Middle words stay here. The rest I keep.');
  assert.equal(twoFar.includes(normalizeSection2Containment('I withdraw it. The rest I keep.')), false);
});

test('D1-2 (Rules 1, 4, 5 — itemDefects OWN_WORDS keystone on BOTH Defender and Challenger): bold/italic passes both ways; altered/spliced/asterisks-only refused', () => {
  for (const [side, tag, linkId] of [
    ['DEFENDER', 'CR4', 'D5'],
    ['CHALLENGER', 'DR4', 'CK'],
  ] as const) {
    const line: EnteredLine = {
      kind: 'OWN_WORDS',
      num: 11,
      round: tag,
      places: [{ round: tag, quote: BOLD_LINE }],
      facts: [],
    };
    const faults = (words: string, round = `## Open entry\n\n${BOLD_LINE}\n\nThe rest I keep.`) =>
      itemDefects(
        {
          num: 11,
          line: `[${tag}] ${PLAIN_LINE}`,
          ground: 'NOT AGAINST',
          shown: [{ row: tag, words, link: `These words on ${linkId} answer the entry.` }],
          layers: GOOD_LAYERS,
        } as unknown as OverrideLineItem,
        line,
        { rounds: { [tag]: round }, keystone: `${linkId}: Keystone claim.`, kjvTextByRef: {}, layersOk: true, maxL4: 130 },
      );

    // Right cases: bold in round quoted plainly, quoted with bold, quoted partially, italic in round, and reverse (bold in quote vs plain in round)
    for (const okWords of [PLAIN_LINE, BOLD_LINE, `"${PLAIN_LINE}"`, 'CURED: I withdraw it.', ITALIC_LINE]) {
      assert.deepEqual(faults(okWords), [], `${side} ${linkId} right case should pass: ${okWords}`);
    }
    assert.deepEqual(faults(`**CURED:** ${PLAIN_LINE.slice(7)}`, PLAIN_LINE), [], `${side} ${linkId} reverse bold quote on plain round`);
    assert.deepEqual(faults(PLAIN_LINE, ITALIC_LINE), [], `${side} ${linkId} plain quote on italic round`);

    // Wrong cases: altered word, extra word, distant-sentence splice (FA14), asterisks-only
    for (const badWords of [
      PLAIN_LINE.replace('Mary', 'Joseph'),
      'CURED: I withdraw it all.',
      'I withdraw it. The rest I keep.',
    ]) {
      const d = faults(badWords);
      assert.equal(d.length, 1, `${side} ${linkId} wrong case must fail: ${badWords}`);
      assert.match(d[0], /^The words given are not in the rounds/);
    }
    const emptyStar = faults('***');
    assert.equal(emptyStar.length, 1, `${side} ${linkId} asterisks-only must be refused`);
    assert.match(emptyStar[0], /has no `words`/);
  }
});

test('D1-3 (Rules 1, 4 — itemDefects COUNT ground & shown on BOTH sides): asterisks in class-rule ground or round text pass; invented ground/words refused', () => {
  for (const [side, tag] of [
    ['DEFENDER', 'CR3'],
    ['CHALLENGER', 'DR3'],
  ] as const) {
    const line: EnteredLine = {
      kind: 'COUNT',
      num: 4,
      round: tag,
      places: [{ round: tag, quote: BOLD_LINE }],
      facts: [],
      ledger_num: 4,
      cls: 'CLASS 4',
      reason: 'Changed an earlier step without withdrawing it.',
      count: 1,
      shown_after: 2,
    };
    const round = `Entry 4:\n${BOLD_LINE}\nThe rest stands.`;
    const runCount = (ground: string, words: string) =>
      itemDefects(
        {
          num: 4,
          line: `[${tag}] ${PLAIN_LINE}`,
          ground,
          shown: [{ row: tag, words, link: 'Words show explicit withdrawal.' }],
          layers: GOOD_LAYERS,
        } as unknown as OverrideLineItem,
        line,
        { rounds: { [tag]: round }, keystone: 'Keystone.', kjvTextByRef: {}, layersOk: true, maxL4: 130 },
      );

    // Right: copied phrase from CLASS 4 rule wrapped in bold marks + plain shown words matching bold round text
    const ok = runCount('**CLASS 4**', PLAIN_LINE);
    assert.deepEqual(ok, [], `${side} COUNT bold ground + plain shown against bold round must pass`);

    // Wrong: ground not in class rule
    const badGround = runCount('**NOT IN ANY CLASS RULE WHATSOEVER**', PLAIN_LINE);
    assert.ok(badGround.some(x => x.includes('not copied from the rule of its class')), `${side} COUNT bad ground must fail`);

    // Wrong: words not in rounds
    const badWords = runCount('CLASS 4', 'CURED: I never withdrew anything.');
    assert.ok(badWords.some(x => x.startsWith('The words given are not in the rounds')), `${side} COUNT bad words must fail`);
  }
});

test('D1-4 (Rules 1, 4, 5 — validateKeystoneOverrideFormV2 LINE, ROW, ROWS via itemDefects FACT on BOTH sides): bold/italic passes; wrong refused', () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as const) {
    const tag = side === 'DEFENDER' ? 'CR2' : 'DR2';
    const expectedFact = 'Joseph is named as the father of Jesus';

    // LINE ground: bold entered line vs plain shown.words (and reverse)
    const lineOk1 = validateKeystoneOverrideFormV2({
      fact: expectedFact,
      ground: 'LINE',
      shown: [{ row: `[${tag}]`, words: PLAIN_LINE, link: 'Line withdraws the step.' }],
      expectedFacts: [expectedFact],
      enteredLines: [`[${tag}] ${BOLD_LINE}`],
    });
    assert.equal(lineOk1.valid, true, `${side} LINE plain quote against bold entered line must pass`);

    const lineOk2 = validateKeystoneOverrideFormV2({
      fact: expectedFact,
      ground: 'LINE',
      shown: [{ row: `[${tag}]`, words: `**CURED:** ${PLAIN_LINE.slice(7)}`, link: 'Line withdraws the step.' }],
      expectedFacts: [expectedFact],
      enteredLines: [`[${tag}] ${PLAIN_LINE}`],
    });
    assert.equal(lineOk2.valid, true, `${side} LINE bold quote against plain entered line must pass`);

    const lineBad = validateKeystoneOverrideFormV2({
      fact: expectedFact,
      ground: 'LINE',
      shown: [{ row: `[${tag}]`, words: PLAIN_LINE.replace('Mary', 'Joseph'), link: 'Altered word.' }],
      expectedFacts: [expectedFact],
      enteredLines: [`[${tag}] ${BOLD_LINE}`],
    });
    assert.equal(lineBad.valid, false, `${side} LINE altered word must be refused`);
    assert.equal(lineBad.defects[0]?.code, 'OVERRIDE_WORDS_NOT_IN_LINE');

    const lineStarsOnly = validateKeystoneOverrideFormV2({
      fact: expectedFact,
      ground: 'LINE',
      shown: [{ row: `[${tag}]`, words: '****', link: 'Only stars.' }],
      expectedFacts: [expectedFact],
      enteredLines: [`[${tag}] ${BOLD_LINE}`],
    });
    assert.equal(lineStarsOnly.valid, false, `${side} LINE asterisks-only must be refused`);
    assert.equal(lineStarsOnly.defects[0]?.code, 'OVERRIDE_WORDS_NOT_IN_LINE');

    // ROW & ROWS grounds: bold/italic marks inside quoted verse words pass; altered verse words refused
    const kjvTextByRef = { 'Matthew 1:20': MATT_1_20, 'Romans 1:3': ROM_1_3 };
    const rounds = { [tag]: `[L1] Matthew 1:20 "${MATT_1_20}"\n[L3] Romans 1:3 "${ROM_1_3}"` };

    const rowsOk = validateKeystoneOverrideFormV2({
      fact: expectedFact,
      ground: 'ROWS',
      shown: [
        { row: 'Matthew 1:20', words: '**Joseph, thou son of David**, fear not to take unto thee Mary thy wife', link: 'Names Joseph as husband.' },
        { row: 'Romans 1:3', words: 'made of the *seed of David* according to the flesh', link: 'States Davidic seed according to the flesh.' },
      ],
      expectedFacts: [expectedFact],
      enteredLines: [`[${tag}] ${BOLD_LINE}`],
      rounds,
      kjvTextByRef,
    });
    assert.equal(rowsOk.valid, true, `${side} ROWS with bold/italic emphasis in verse quotes must pass`);

    const rowBad = validateKeystoneOverrideFormV2({
      fact: expectedFact,
      ground: 'ROW',
      shown: [
        { row: 'Matthew 1:20', words: '**Joseph, thou son of Levi**, fear not', link: 'Wrong tribe word.' },
      ],
      expectedFacts: [expectedFact],
      enteredLines: [`[${tag}] ${BOLD_LINE}`],
      rounds,
      kjvTextByRef,
    });
    assert.equal(rowBad.valid, false, `${side} ROW altered verse word must be refused`);
    assert.equal(rowBad.defects[0]?.code, 'OVERRIDE_WORDS_NOT_IN_VERSE');
  }
});

test('D1-5 (Rules 1, 4 — laterAnswerTo / replyIn on BOTH sides): bold/plain mismatch between entered line and later reply still finds the reply; missing reply returns NONE', () => {
  for (const [side, origTag, laterTag] of [
    ['DEFENDER', 'CR2', 'CR3'],
    ['CHALLENGER', 'DR2', 'DR3'],
  ] as const) {
    const lineBold: EnteredLine = {
      kind: 'COUNT',
      num: 7,
      round: origTag,
      places: [{ round: origTag, quote: BOLD_LINE }],
      facts: [],
    };
    const laterPlain = `Entry 7:\n"${PLAIN_LINE}"\nWITHDRAWN: I withdraw that step.\n## Next section`;
    const found = laterAnswerTo(lineBold, [[laterTag, laterPlain]]);
    assert.ok(found.startsWith(`[${laterTag}]`), `${side}: laterAnswerTo must find plain reply to bold entered line (got=${found})`);
    assert.ok(found.includes('WITHDRAWN: I withdraw that step.'), `${side}: reply body preserved`);

    // Reverse: plain entered line matched in bold later round reply
    const linePlain: EnteredLine = { ...lineBold, places: [{ round: origTag, quote: PLAIN_LINE }] };
    const laterBold = `Entry 7:\n${BOLD_LINE}\nCURED: I withdraw that step.`;
    const foundRev = laterAnswerTo(linePlain, [[laterTag, laterBold]]);
    assert.ok(foundRev.startsWith(`[${laterTag}]`), `${side}: laterAnswerTo must find bold reply to plain entered line`);

    // Wrong / absent reply returns NONE
    const miss = laterAnswerTo(lineBold, [[laterTag, '## Unrelated section\nNothing about that entry here.']]);
    assert.equal(miss, 'NONE', `${side}: unrelated later round must return NONE`);
  }
});

test('D1-6 (Rules 4, 5, 6 — End-to-end approveOverrides + checkOverrides -> concedesThatStand -> deriveSeatOutcome winner on BOTH Defender and Challenger keystones)', async () => {
  for (const side of ['DEFENDER', 'CHALLENGER'] as LedgerSide[]) {
    const isDef = side === 'DEFENDER';
    const keyId = isDef ? 'D5' : 'CK';
    const tag = isDef ? 'CR4' : 'DR4';

    const makeBaseParams = (shownWords: string, twoApprovers: boolean) => {
      const rounds: Record<string, string> = {
        CR1: 'DECLARED CHAIN:\nD1: Davidic seed is biological.\nD5: Joseph is the named Davidic father (KEYSTONE).',
        DR1: 'DECLARED CHAIN:\nC1: Conceived of the Holy Ghost.\nCK: No human father was involved (KEYSTONE).',
        CR2: `[L1] Matthew 1:20 "${MATT_1_20}"\n[L3] Romans 1:3 "${ROM_1_3}"`,
        DR2: `[L1] Matthew 1:20 "${MATT_1_20}"\n[L3] Romans 1:3 "${ROM_1_3}"`,
        [tag]: `## Open entry\n\n${BOLD_LINE}\n\n[L1] Matthew 1:20 "${MATT_1_20}"\n[L3] Romans 1:3 "${ROM_1_3}"`,
      };
      const ec: EnteredConcededLinkRef = {
        id: keyId,
        side,
        source: 'KEYSTONE_SELF_CONCEDE',
        page_line_nums: [11],
        ...(twoApprovers ? { two_approvers: true } : { facts: ['Joseph is named as the father of Jesus'] }),
      };
      const dash: any = {
        config: { order7Model: 'gpt-6.1-terra', adminModel: 'glm-5.3-flashx-legal', backupModel: 'gpt-6-luna' },
        phase2_entered_conceded: [ec],
        phase2_ledger: [],
        keystone_grants_entries: [
          { side: 'DEFENDER', keystone_line: 'D5: Joseph is the named Davidic father.' },
          { side: 'CHALLENGER', keystone_line: 'CK: No human father was involved.' },
        ],
        order7_keystone: {
          [side]: {
            status: 'COMPLETED',
            joined_lines: twoApprovers
              ? []
              : [{ keystone_id: keyId, line_num: 11, round: tag, line: BOLD_LINE, row_ref: 'Matthew 1:20', facts: ['Joseph is named as the father of Jesus'] }],
            own_words_lines: twoApprovers
              ? [{ keystone_id: keyId, line_num: 11, round: tag, line: BOLD_LINE }]
              : [],
          },
        },
      };
      const cp: any = {
        run_token: 'TEST-D1-278',
        request: { topic: 'Did Christ have a biological father?' },
        rounds,
        canonical_checklist: {
          defender_links: [
            { id: 'D1', side: 'DEFENDER', num: 1, claim: 'Davidic seed is biological.', is_keystone: false },
            { id: 'D5', side: 'DEFENDER', num: 5, claim: 'Joseph is the named Davidic father.', is_keystone: true },
          ],
          challenger_links: [
            { id: 'C1', side: 'CHALLENGER', num: 1, claim: 'Conceived of the Holy Ghost.', is_keystone: false },
            { id: 'CK', side: 'CHALLENGER', num: 2, claim: 'No human father was involved.', is_keystone: true },
          ],
          pressed_verses: [],
          collisions: [],
        },
        seats: {
          enforcer: { seat: 'enforcer', fam: 'openai', api_model: 'gpt-6.2-sol' },
          enforcer2: { seat: 'enforcer2', fam: 'deepseek', api_model: 'deepseek-v4.1-flash-1214' },
        },
      };
      const answer: JudgeConcedeAnswer = twoApprovers
        ? {
            id: keyId,
            answer: 'OVERRIDE',
            counts: [
              {
                num: 11,
                line: `[${tag}] ${PLAIN_LINE}`,
                fact: null,
                ground: 'NOT AGAINST',
                shown: [{ row: tag, words: shownWords, link: 'Quoted words show the line does not contradict the keystone.' }],
                layers: GOOD_LAYERS,
              },
            ],
            layers: GOOD_LAYERS,
          }
        : {
            id: keyId,
            answer: 'OVERRIDE',
            fact: 'Joseph is named as the father of Jesus',
            ground: 'LINE',
            shown: [{ row: `[${tag}]`, words: shownWords, link: 'Quoted words show the line does not affirm the row.' }],
            layers: GOOD_LAYERS,
          };

      let llmCalls = 0;
      const transports: any = {
        db: {
          async readVersesByRefs() {
            return [
              { book: 'Matthew', chapter: 1, verse: 20, text: MATT_1_20 },
              { book: 'Romans', chapter: 1, verse: 3, text: ROM_1_3 },
            ];
          },
          async readOriginalWords() {
            return [];
          },
          async readLexiconWords() {
            return [];
          },
        },
        llm: {
          async call(req: any) {
            llmCalls++;
            if (/POSTURE/i.test(String(req.stage || ''))) {
              return { text: READER_POSTURE_ACCEPT_LINE, usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
            }
            return {
              text: JSON.stringify({
                names: 'NOT ASKED',
                affirms: 'Keystone affirms its claim; line does not contradict it.',
                answer: 'SHOWN',
                needs: 'NOTHING',
                other: 'NOT ASKED',
                part: 'NONE',
                layers: GOOD_LAYERS,
                statement: 'The quoted round words stand verbatim and show the ground.',
              }),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };
      return { cp, dash, ec, answer, transports, getLlmCalls: () => llmCalls };
    };

    const makeLedger = (): VerdictLedger => ({
      links: [
        { id: 'D1', side: 'DEFENDER', status: 'STANDS', is_keystone: false, layers: GOOD_LAYERS, reason: 'Stands.' },
        { id: 'D5', side: 'DEFENDER', status: 'STANDS', is_keystone: true, layers: GOOD_LAYERS, reason: 'Keystone stands.' },
        { id: 'C1', side: 'CHALLENGER', status: 'STANDS', is_keystone: false, layers: GOOD_LAYERS, reason: 'Stands.' },
        { id: 'CK', side: 'CHALLENGER', status: 'STANDS', is_keystone: true, layers: GOOD_LAYERS, reason: 'Keystone stands.' },
      ],
      answer_checks: [],
      collisions: [],
    });

    // 6A. Orchestrator `approveOverrides` (two approvers ON) — RIGHT plain quote against bold round -> APPROVED, concede lifted, winner updated!
    {
      const env = { OVERRIDE_KEYSTONE_FACT_ENABLED: 'true', OVERRIDE_TWO_APPROVERS_ENABLED: 'true' };
      await withEnv(env, async () => {
        const ctx = makeBaseParams(PLAIN_LINE, true);
        const res = await approveOverrides({
          cp: ctx.cp,
          dash: ctx.dash,
          answers: [ctx.answer],
          role: 'judge',
          model: 'gpt-6.1-sol',
          stage: 'PANEL_JUDGE',
          transports: ctx.transports,
          costs: [],
        });
        assert.equal(res.defects.length, 0, `${side} approveOverrides right case must have 0 form/approval defects (got=${JSON.stringify(res.defects)})`);
        assert.equal(res.answers[0].override_ground_status, 'GROUND SHOWN', `${side}: must reach GROUND SHOWN (got=${JSON.stringify(res.answers[0])})`);
        assert.ok(ctx.getLlmCalls() > 0, `${side}: must pass form gate and invoke approvers`);

        const standingConcedes = concedesThatStand([ctx.ec], res.answers);
        assert.equal(standingConcedes.size, 0, `${side}: approved OVERRIDE must lift keystone concede`);
        const out = deriveSeatOutcome(makeLedger(), { entered_conceded_links: [ctx.ec], concede_answers: res.answers, keystone_ids: ['D5', 'CK'] });
        if (isDef) {
          assert.equal(out.defense_standing, 'SELF-SUPPORTED', 'DEFENDER lifted keystone must stand SELF-SUPPORTED');
          assert.equal(out.result_word, 'DEFENDER WINS', 'DEFENDER lifted keystone flips winner to DEFENDER WINS');
        } else {
          assert.equal(out.challenge_standing, 'SELF-SUPPORTED', 'CHALLENGER lifted keystone must stand SELF-SUPPORTED');
          assert.equal(out.result_word, 'DEFENDER WINS', 'Both sides unbroken -> DEFENDER WINS');
        }
      });
    }

    // 6B. Orchestrator `approveOverrides` (two approvers ON) — WRONG altered quote -> form defect refused, 0 approver calls, concede STAYS and keystone stays BROKEN!
    {
      const env = { OVERRIDE_KEYSTONE_FACT_ENABLED: 'true', OVERRIDE_TWO_APPROVERS_ENABLED: 'true' };
      await withEnv(env, async () => {
        const ctx = makeBaseParams(PLAIN_LINE.replace('Mary', 'Joseph'), true);
        const res = await approveOverrides({
          cp: ctx.cp,
          dash: ctx.dash,
          answers: [ctx.answer],
          role: 'judge',
          model: 'gpt-6.1-sol',
          stage: 'PANEL_JUDGE',
          transports: ctx.transports,
          costs: [],
        });
        assert.equal(res.defects.length, 1, `${side} approveOverrides wrong case must emit form defect`);
        assert.match(res.defects[0].reason, /The words given are not in the rounds/);
        assert.equal(res.answers[0].override_ground_status, 'GROUND NOT SHOWN', `${side}: refused form -> GROUND NOT SHOWN`);
        assert.equal(ctx.getLlmCalls(), 0, `${side}: form defect must stop before calling approvers`);

        const standingConcedes = concedesThatStand([ctx.ec], res.answers);
        assert.equal(standingConcedes.size, 1, `${side}: refused OVERRIDE must keep keystone concede standing`);
        const out = deriveSeatOutcome(makeLedger(), { entered_conceded_links: [ctx.ec], concede_answers: res.answers, keystone_ids: ['D5', 'CK'] });
        if (isDef) {
          assert.equal(out.defense_standing, 'KEYSTONE BROKEN', 'DEFENDER unlifted keystone stays KEYSTONE BROKEN');
          assert.equal(out.result_word, 'CHALLENGER WINS', 'DEFENDER unlifted keystone -> CHALLENGER WINS');
        } else {
          assert.equal(out.challenge_standing, 'KEYSTONE BROKEN', 'CHALLENGER unlifted keystone stays KEYSTONE BROKEN');
          assert.equal(out.result_word, 'DEFENDER WINS', 'CHALLENGER unlifted keystone -> DEFENDER WINS');
        }
      });
    }

    // 6C. Orchestrator `checkOverrides` (legacy FACT/LINE path with OVERRIDE_TWO_APPROVERS_ENABLED=false) — RIGHT passes form gate; WRONG refused!
    {
      const env = { OVERRIDE_KEYSTONE_FACT_ENABLED: 'true', OVERRIDE_TWO_APPROVERS_ENABLED: 'false' };
      await withEnv(env, async () => {
        const ctxOk = makeBaseParams(PLAIN_LINE, false);
        const resOk = await checkOverrides({
          cp: ctxOk.cp,
          dash: ctxOk.dash,
          answers: [ctxOk.answer],
          role: 'judge',
          model: 'gpt-6.1-sol',
          stage: 'PANEL_JUDGE',
          transports: ctxOk.transports,
          costs: [],
        });
        assert.equal(resOk.defects.length, 0, `${side} checkOverrides FACT/LINE right case must have 0 defects`);
        assert.equal(resOk.answers[0].override_ground_status, 'GROUND SHOWN');

        const ctxBad = makeBaseParams(PLAIN_LINE.replace('Mary', 'Joseph'), false);
        const resBad = await checkOverrides({
          cp: ctxBad.cp,
          dash: ctxBad.dash,
          answers: [ctxBad.answer],
          role: 'judge',
          model: 'gpt-6.1-sol',
          stage: 'PANEL_JUDGE',
          transports: ctxBad.transports,
          costs: [],
        });
        assert.equal(resBad.defects.length, 1, `${side} checkOverrides FACT/LINE wrong case must emit form defect`);
        assert.match(resBad.defects[0].reason, /not in the entered line/);
        assert.equal(resBad.answers[0].override_ground_status, 'GROUND NOT SHOWN');
        assert.equal(ctxBad.getLlmCalls(), 0);
      });
    }
  }
});
