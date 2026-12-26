/** The question on the link of a marked inference: it can be raised, its return names what lacks (Walls 19729 B 4, 19735 A, 19739 E 2). */
import assert from 'node:assert/strict';
import test from 'node:test';
import { getEffectiveOrder7KeystoneSystemPrompt, getEffectiveOrder7SortSystemPrompt, resolveBadTestimonyDashboardConfig, resolveBadTestimonyPrompts } from '../core/bad_testimony_dashboard.ts';
import { linkQuestionReturn } from '../core/link_question_raised.ts';
import { buildLayersSendBackPrompt } from '../core/readers_layers_rule.ts';
import { createInitialCheckpoint } from '../orchestrator/runner.ts';
import { runClass2LinkQuestionCall } from '../orchestrator/stages_dashboard.ts';

const OFF = { CLASS2_LINK_QUESTION_ENABLED: 'true', LINK_QUESTION_RAISED_ENABLED: undefined };
const ON = { ...OFF, LINK_QUESTION_RAISED_ENABLED: 'true' };
async function under<T>(vars: Record<string, string | undefined>, fn: () => T | Promise<T>): Promise<T> {
  const prev = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  const set = (v: Record<string, string | undefined>) => {
    for (const [k, x] of Object.entries(v)) x === undefined ? delete process.env[k] : (process.env[k] = x);
  };
  set(vars);
  try {
    return await fn();
  } finally {
    set(prev);
  }
}
const cfg = () => resolveBadTestimonyDashboardConfig({ enabled: true, partAEnabled: true, partBEnabled: true, readingsEnabled: true, concedeByCountEnabled: true });
const pages = () => {
  const p = resolveBadTestimonyPrompts(cfg()).prompts;
  return {
    P1: p.step1SystemPrompt, P2: p.backupAuditSystemPrompt, P3: p.adminSendBackSystemPrompt,
    ...Object.fromEntries([true, false].flatMap(e => [[`sort ${e}`, getEffectiveOrder7SortSystemPrompt(e)], [`keystone ${e}`, getEffectiveOrder7KeystoneSystemPrompt(e, true)]])),
  } as Record<string, string>;
};
const WAS = 'An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is NOT a fault under CLASS 2.';
const NOW = 'An inference that is marked as one ([L4] or explicit inference wording) and shows at least two lower layers ([L1]/[L2]/[L3]) in its block is not a fault under CLASS 2 merely because no single verse states it; raise CLASS 2 on such an inference ONLY where the lower layers shown in its block (or in a link its block names) do not lead to the step.';
const VERSE = ' No single verse need state a step.';

const P2_CHECK_WAS =
  '- (b) CLASS 2 where the quoted statement itself lies in [L4] text (or itself carries inference wording) with at least two lower layers ([L1]/[L2]/[L3]) shown in its block, OR where the quote is solely an out-of-scope canon-wide occurrence/distribution count (e.g., "N of M verses").';
const P2_CHECK_NOW =
  '- (b) CLASS 2 where the quoted statement itself lies in [L4] text (or itself carries inference wording) with at least two lower layers ([L1]/[L2]/[L3]) shown in its block AND the entry was raised merely because no single verse states it or the lower layers shown in its block (or in a link its block names) do lead to the step, OR where the quote is solely an out-of-scope canon-wide occurrence/distribution count (e.g., "N of M verses").';

for (const draft of [undefined, 'true']) {
  test(`P237-1 the pages: one sentence each, and nothing else, circular drafts ${draft ? 'on' : 'off'}`, async () => {
    const more = { CIRCULAR_STEP_DRAFT5_ENABLED: 'true', CIRCULAR_THREE_CHECKS_ENABLED: 'false', CIRCULAR_RULE_DRAFT3_ENABLED: draft, CIRCULAR_RULE_DRAFT4_ENABLED: draft };
    const was = await under({ ...OFF, ...more }, pages);
    const now = await under({ ...ON, ...more }, pages);
    assert.equal(now.P2, was.P2.replace(WAS, () => NOW).replace(P2_CHECK_WAS, () => P2_CHECK_NOW), 'P2 aligns with P1/P3 on marked-L4 CLASS 2 and Check 1(b)');
    for (const k of ['P1', 'P3']) assert.equal(now[k], was[k].replace(WAS, () => NOW), k);
    for (const k of Object.keys(was).filter(x => /^(?:sort|keystone)/.test(x))) {
      assert.equal(now[k].split(VERSE).length, 2, k);
      assert.equal(now[k].replace(VERSE, ''), was[k], k);
      assert.match(now[k], /(?:states it|row it quoted)\. No single verse need state a step\. /, k);
    }
    assert.notEqual(now.P1, was.P1);
    assert.deepEqual(await under({ ...ON, ...more, CLASS2_LINK_QUESTION_ENABLED: undefined }, pages), await under({ ...OFF, ...more, CLASS2_LINK_QUESTION_ENABLED: undefined }, pages), 'without the question nothing is raised');
  });
}

const STEP = 'Therefore Onesimus carried the letter alone to Philemon.';
const ROWS = { l1: 'Philemon 1:12 "Whom I have sent again"', l2: 'anapempo (G375) to send up or back', l3: 'Colossians 4:9 "With Onesimus, a faithful and beloved brother"' };
const LINKS = { l1: 'Paul sends the man again to Philemon.', l2: 'The word is a sending back of the man.', l3: 'The man goes with the letter bearer.' };
const block = (n: number) => [`LINK ${n}:`, `[L1] ${ROWS.l1}`, `[L2] ${ROWS.l2}`, `[L3] ${ROWS.l3}`, `[L4] ${STEP}`].join('\n');
const LAYERS = { ...ROWS, links: LINKS, l4: 'None of the rows says that he went alone.' };
const NONE = { l1: 'NOT LAID', l2: 'NOT LAID', l3: 'NOT LAID', links: {}, l4: 'x' };
const OUTSIDE = { l1: 'Romans 1:1 "Paul, a servant"', l2: 'doulos (G1401) a slave', l3: 'Titus 1:1 "Paul, a servant of God"', links: LINKS, l4: 'They lead to the step.' };

for (const [side, round] of [['DEFENDER', 'CR2'], ['CHALLENGER', 'DR2']] as const) {
  async function ask(first: Record<string, unknown>, again: (prompt: string) => unknown) {
    const cp = createInitialCheckpoint({ run_token: 'p237', topic: 'Did Onesimus carry the letter?' });
    cp.rounds = { CR1: 'x', DR1: 'x', CR2: 'x', DR2: 'x', [round]: block(1) } as never;
    const seen: string[] = [];
    const res = await runClass2LinkQuestionCall({
      cp, cfg: cfg(), afterRound: 2, existingLedger: [], cappedRounds: cp.rounds as never, addedCosts: [], warnings: [], stepDeadlineMs: Date.now() + 120_000,
      effectiveChecklist: { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] },
      lex: { text: '', servedMap: new Map([['G375', 'G375 anapempo: to send up or back']]), addedMap: new Map() },
      adminHeldItems: [{
        step1_idx: 0, orig_step1_idx: 0, hold_code: 'CLASS2_HELD_LINK_QUESTION', counts: 0, enclosing_block: block(1),
        entry: {
          run: 'p237', side, round, quote: STEP, class: 'CLASS 2', opened_round: round, status_at_close: 'OPEN', curing_quote: null, reason: 'x', step1_idx: 0, orig_step1_idx: 0,
          card: { l1_verse: 'Philemon 1:12', l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null }, l3_support: 'NONE', l4_footing: { tagged_l4: true, lower_layers_shown: 3, presupposes_final_answer: false, disputed_ground_used: null }, establishment: 'x' },
        },
      }] as never,
      transports: {
        llm: {
          call: async (req: { stage: string; messages: Array<{ content: string }> }) => {
            const back = req.stage.endsWith('_SENDBACK');
            if (back) seen.push(req.messages.at(-1)!.content);
            return { ok: true, finish_reason: 'stop', prompt_tokens: 1, completion_tokens: 1, text: JSON.stringify(back ? again(seen[0]) : { items: [{ num: 1, ...first }] }) };
          },
        },
      } as never,
    });
    return { seen, outcome: res.decisions[0].outcome, answer: res.decisions[0].answer, held: res.decisions[0].reason_held, entered: res.ledger.length };
  }

  test(`P237-2 NO LINK SHOWN without the words of the step: they are asked for by name, and are taken in each form: ${side}`, () =>
    under(ON, async () => {
      for (const none of [undefined, null, '', 'null', 'none', 'n/a', '-', '---', 'He never came.']) {
        for (const reply of [{ items: [{ num: 1, unlinked: 'alone to Philemon' }] }, { 'step 1': { unlinked: 'alone to Philemon' } }, { 1: { unlinked: 'alone to Philemon' } }]) {
          const r = await ask({ answer: 'NO LINK SHOWN', layers: LAYERS, unlinked: none }, () => reply);
          assert.equal(r.seen.length, 1);
          assert.match(r.seen[0], /^These answers read NO LINK SHOWN, and `unlinked` is missing or not copied verbatim from the step: step 1\. .*Copy only what is there\. If what you copy no longer bears out your answer, give the answer that it does bear out\.\nReturn them in `items`, each by its `num`, in the same JSON form\.$/s, String(none));
          assert.doesNotMatch(r.seen[0], /nothing else|came without their layers/);
          assert.deepEqual([r.outcome, r.answer, r.entered], ['CONFIRMED_NO_LINK_SHOWN', 'NO LINK SHOWN', 1], `${none} ${JSON.stringify(reply)}`);
        }
        const still = await ask({ answer: 'NO LINK SHOWN', layers: LAYERS, unlinked: none }, () => ({ items: [{ num: 1, unlinked: none }] }));
        assert.deepEqual([still.outcome, still.held, still.entered], ['HELD', 'no_link_shown_unlinked_not_in_step', 0], 'asked once, then held, and it counts nothing');
      }
    }));

  test(`P237-3 each other lack by its own name: ${side}`, () =>
    under(ON, async () => {
      const both = await ask({ answer: 'NO LINK SHOWN', layers: NONE, unlinked: '' }, () => ({ items: [{ num: 1, layers: LAYERS, unlinked: 'alone' }] }));
      assert.match(both.seen[0], /came without their layers.*step 1.*`unlinked` is missing or not copied verbatim from the step: step 1/s);
      assert.doesNotMatch(both.seen[0], /nothing else/);
      assert.equal(both.outcome, 'CONFIRMED_NO_LINK_SHOWN');
      const few = await ask({ answer: 'LEADS', layers: OUTSIDE }, () => ({ items: [{ num: 1, layers: { ...LAYERS, l4: 'They lead to the step.' } }] }));
      assert.match(few.seen[0], /^These answers read LEADS, and fewer than two of their layers, each with its link, stand in the block or in a link it names: step 1\./);
      assert.deepEqual([few.answer, few.entered], ['LEADS', 0]);
      assert.notEqual(few.outcome, 'HELD');
      assert.match(few.seen[0], /Copy only what is there\. If what you copy no longer bears out your answer, give the answer that it does bear out\./);
      // The reader may end on the other answer, from either side (W4, Wall 19798 B 3).
      const turned = await ask({ answer: 'LEADS', layers: OUTSIDE }, () => ({ items: [{ num: 1, answer: 'NO LINK SHOWN', layers: LAYERS, unlinked: 'alone' }] }));
      assert.deepEqual([turned.outcome, turned.answer, turned.entered], ['CONFIRMED_NO_LINK_SHOWN', 'NO LINK SHOWN', 1]);
      const back = await ask({ answer: 'NO LINK SHOWN', layers: LAYERS, unlinked: 'He never came.' }, () => ({ items: [{ num: 1, answer: 'LEADS', layers: { ...LAYERS, l4: 'They lead to the step.' } }] }));
      assert.deepEqual([back.answer, back.entered], ['LEADS', 0]);
      assert.notEqual(back.outcome, 'HELD');
      const silent = await ask({ layers: LAYERS }, () => ({ items: [{ num: 1, answer: 'NO LINK SHOWN', layers: LAYERS, unlinked: 'alone' }] }));
      assert.match(silent.seen[0], /^These steps came without `answer`: step 1\./);
      assert.equal(silent.outcome, 'CONFIRMED_NO_LINK_SHOWN');
      const bare = await ask({ answer: 'NO LINK SHOWN', layers: NONE, unlinked: 'alone' }, () => ({}));
      assert.equal(bare.seen[0].startsWith(buildLayersSendBackPrompt(['step 1'])), true, 'only the layers lack: the return as it stands today');
    }));

  test(`P237-4 with the switch off the return is the one of today: ${side}`, () =>
    under(OFF, async () => {
      const r = await ask({ answer: 'NO LINK SHOWN', layers: LAYERS, unlinked: '' }, () => ({ 'step 1': { unlinked: 'alone' } }));
      assert.ok(r.seen[0].startsWith(buildLayersSendBackPrompt(['step 1'])));
      assert.equal(r.outcome, 'HELD');
    }));
}

test('P237-5 a step is named under its own lack only', () => {
  const t = linkQuestionReturn(
    [
      { num: 1, reason: 'no_link_shown_missing_layers', layersValid: false },
      { num: 2, reason: 'no_link_shown_unlinked_not_in_step', layersValid: true },
      { num: 3, reason: 'leads_fewer_than_two_layers_in_block', layersValid: true },
      { num: 4, reason: 'missing_or_invalid_answer', layersValid: false },
      { num: 5, reason: 'leads_missing_links', layersValid: false },
    ],
    ids => `LAYERS ${ids.join(', ')}, and nothing else.`,
  );
  assert.deepEqual(t.split('\n').map(l => [...l.matchAll(/step (\d)/g)].map(m => m[1]).join('')), ['15', '4', '2', '3', '']);
});
