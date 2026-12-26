/** The circular entry rule, draft 4 (settled text of W1, git b1239d5e9): rows laid state the reason, one or more. */
import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildAdminSendBackUserPrompt,
  buildBackupAuditUserPrompt,
  classRuleOf,
  getEffectiveOpenEntriesHeader,
  getEffectivePhase2BadTestimonyRule,
  resolveBadTestimonyDashboardConfig,
  resolveBadTestimonyPrompts,
  validateCardsDeterministic,
} from '../core/bad_testimony_dashboard.ts';
import { approverWordsDraft3, circularDraft4Enabled, faultWordsDraft3, reconWordsDraft3 } from '../core/circular_draft3.ts';
import { circularGroundStatementRule } from '../core/circular_ground.ts';
import { OVERRIDE_COUNT_CHECK_PROMPT } from '../core/override_approval.ts';
import { RECON_SHOWN_WORDS, reconPrints, reconShownFaults, reconShownForms } from '../core/recon_shown.ts';
import { getWaveBjL4FootingAndExclusionRule } from '../prompts/panel_prompts.ts';

const D3 = {
  CIRCULAR_STEP_DRAFT5_ENABLED: 'true', CIRCULAR_THREE_CHECKS_ENABLED: 'false', CIRCULAR_GROUND_QUOTED_ENABLED: 'true',
  RECON_ANSWERS_SHOWN_ENABLED: 'true', CIRCULAR_RULE_DRAFT3_ENABLED: 'true', CIRCULAR_RULE_DRAFT4_ENABLED: undefined,
};
const ON = { ...D3, CIRCULAR_RULE_DRAFT4_ENABLED: 'true' };
const LIVE = { ...D3, CIRCULAR_RULE_DRAFT3_ENABLED: undefined };
function under<T>(vars: Record<string, string | undefined>, fn: () => T): T {
  const prev = Object.fromEntries(Object.keys(vars).map(k => [k, process.env[k]]));
  const set = (v: Record<string, string | undefined>) => {
    for (const [k, x] of Object.entries(v)) x === undefined ? delete process.env[k] : (process.env[k] = x);
  };
  set(vars);
  try {
    return fn();
  } finally {
    set(prev);
  }
}
const prompts = () => resolveBadTestimonyPrompts(resolveBadTestimonyDashboardConfig({ enabled: true })).prompts;
const FAULT = 'CIRCULAR, its [L4] is reached only by taking the matter in dispute as given;';
const pages = (): Record<string, string> => {
  const p = prompts();
  return {
    P1: p.step1SystemPrompt, P2: p.backupAuditSystemPrompt, P3: p.adminSendBackSystemPrompt, P5: p.responseP5Prompt!,
    grade: getWaveBjL4FootingAndExclusionRule(), rule: classRuleOf('CLASS 1'), ground: circularGroundStatementRule(), fault: faultWordsDraft3(FAULT),
    approver: approverWordsDraft3(OVERRIDE_COUNT_CHECK_PROMPT), recon: reconWordsDraft3(RECON_SHOWN_WORDS), shared: getEffectivePhase2BadTestimonyRule(), open: getEffectiveOpenEntriesHeader(),
  };
};
const count = (t: string, w: string) => t.split(w).length - 1;
const LAYERS = 'with at least two of the lower layers, shown, with the link from each to the inference';

/** The settled text, copied from the file, with the pages on which each line stands once. */
const SETTLED: Array<[words: string, on: string[]]> = [
  ["or a further fact: do rows laid state the reason, or is it that side's answer?", ['P1', 'P2', 'P3', 'P5', 'grade', 'rule']],
  ['ROWS LAID STATE IT. The verses and lexicon lines laid in the record, one or more, state the reason, each fact in it in one row or another; or the words say those rows again in short and add no fact to them; or the words name those rows and say what they mean, what a word of them carries in context, or the order of events that they state. The step is then not circular. It is tested by its footing. No single row has to state the reason or the step, and the step is not circular because the other side reads a row in another way.', ['P1', 'P2', 'P3', 'P5', 'grade', 'rule']],
  ["THAT SIDE'S ANSWER. There is a fact in the reason that no row laid states, and, set beside the topic, that fact is its yes or its no itself, in those words or in others, and not a fact from which it would follow. The step is then circular. Single words taken from several rows do not state a fact. A row or a link named beside such words does not change this.", ['P1', 'P2', 'P3', 'P5', 'grade', 'rule']],
  ['Where the side gives no reason in words, or rows laid state the reason, there is no CLASS 1 entry.', ['P1', 'P2', 'P3', 'rule']],
  ["   - (d) CLASS 1 where rows laid state the reason that the side gives for the step: quote that reason and name the rows; or where the reason names a link whose declared line is not that side's answer, and rows laid state the reason of that link; or names a link for the rows laid under it: quote those rows. Also where", ['P2']],
  ['Where the side gives no reason in words, or rows laid state the reason, the step is not circular', ['grade', 'ground']],
  ["CIRCULAR, the reason that the side gives for the step is that side's answer to the topic, and no rows laid state it;", ['fault']],
  ["CLASS 1: SHOWN where, by that rule, rows laid state the reason that the side gives for the step; or the reason names a link for the rows laid under it; or names a link whose declared line is not that side's answer, and rows laid state the reason of that link; or no reason is given in words; or the charged ground states only the conclusion and not its reason. Quote the reason, where one is given, and the rows that state it.", ['approver']],
  [`for a circular line, instead, it quotes, from its own rounds before the entry, the reason that it gave for the step, or, where that reason names a link, the reason of that link, and the rows laid that state it, ${LAYERS}`, ['P5', 'shared']],
  [`for a circular line, instead, it now gives, in place of its answer, a reason that rows laid state, ${LAYERS}`, ['P5', 'shared']],
  ['response rests on two lower layers: how each of the two layers carries the line, and, for a circular line, also which rows laid state the reason quoted;', ['P5']],
  ["(1) is circular: the reason for its step is that side's answer to the topic, and no rows laid state it;", ['shared']],
  [`for a circular line, instead, quote from your rounds before the entry the reason that you gave for the step, or, where that reason names a link, the reason of that link, and the rows laid that state it, ${LAYERS}:`, ['open']],
  [`or, for a circular line, now give, in place of your answer, a reason that rows laid state, ${LAYERS}:`, ['open']],
  ["quote the circular step and the reason that the side gives for it. Where rows laid state that reason; or it names a link for the rows laid under it; or names a link whose declared line is not that side's answer, and rows laid state the reason of that link; or no reason is given in words; or the words given as the reason state only what the step reaches and not its reason, the link is not UNFOOTED_L4 on this ground.", ['recon']],
];

test('P236-1 each settled line stands once on its pages, and nothing of the measure "a row" is left', () =>
  under(ON, () => {
    const p = pages();
    for (const [words, on] of SETTLED) for (const k of on) assert.equal(count(p[k], words), 1, `${k}: ${words.slice(0, 70)}`);
    for (const [k, t] of Object.entries(p)) {
      assert.doesNotMatch(t, /\bA ROW\. |(?:reason|that reason) is a row|own reason is a row|and not a row|is a row laid|give(?:s)? a row as the reason|words of the reason a row|is to a circular line:/, k);
    }
    for (const k of ['P1', 'P2', 'P3']) assert.ok(p[k].includes('never the whole line (leaving the charged step outside it, at least 30 characters remaining)'), k);
  }));

test('P236-2 the switch alone changes nothing: it needs draft 3, and draft 3 without it stays as it was', () => {
  assert.equal(under({ ...LIVE, CIRCULAR_RULE_DRAFT4_ENABLED: 'true' }, circularDraft4Enabled), false);
  assert.deepEqual(under({ ...LIVE, CIRCULAR_RULE_DRAFT4_ENABLED: 'true' }, pages), under(LIVE, pages));
  const three = under(D3, pages);
  for (const [k, t] of Object.entries(three)) for (const [words, on] of SETTLED) if (on.includes(k)) assert.equal(count(t, words), 0, k);
  assert.match(three.P1, /are the words of the reason a row, or are they that side's answer\?/);
});

test('P236-3 the key on the card: one name on every page and every printed card, both names read', () => {
  const OLD = 'presupposes_final_answer';
  const NEW = 'reason_is_that_sides_answer';
  const entry = (key: string, value: unknown) => ({
    run: 'T', side: 'DEFENDER', round: 'CR1', quote: '[L4] From the rows I infer that Paul wrote it himself.', class: 'CLASS 4', opened_round: 'CR1', status_at_close: 'OPEN', curing_quote: null,
    card: {
      l1_verse: 'Philemon 1:21', l2_lexicon: { strong: 'NONE', served_gloss_check: 'NOT_AT_ISSUE', served_gloss_snippet: null }, l3_support: 'Philemon 1:17',
      l4_footing: { tagged_l4: true, lower_layers_shown: 3, [key]: value, disputed_ground_used: null }, establishment: 'made for the test',
    },
    reason: 'made for the test',
  });
  const read = (e: ReturnType<typeof entry>) => validateCardsDeterministic([e], { CR1: `x\n${e.quote}\ny` }, null, {});
  const cp = { run_token: 'T', request: { topic: 'x' }, rounds: { CR1: 'x' } };
  for (const vars of [ON, D3]) {
    const [shown, hidden] = vars === ON ? [NEW, OLD] : [OLD, NEW];
    under(vars, () => {
      const p = prompts();
      for (const t of [p.step1SystemPrompt, p.adminSendBackSystemPrompt]) assert.ok(t.includes(`"${shown}`) && !t.includes(hidden));
      for (const key of [OLD, NEW]) {
        for (const v of [true, false]) {
          const r = read(entry(key, v));
          assert.equal(r.kept.length, 1, JSON.stringify(r.rejected[0]?.reject_code));
          assert.equal(r.kept[0].card.l4_footing.presupposes_final_answer, v, 'the stored card keeps its first name');
          const missed = [{ backup_entry: r.kept[0] }] as never;
          for (const t of [buildBackupAuditUserPrompt(cp, r.kept), buildAdminSendBackUserPrompt(cp, r.kept, [], [], missed)]) assert.ok(t.includes(`"${shown}": ${v}`) && !t.includes(hidden));
        }
        for (const none of [undefined, null, '', 'null', 'none', 'n/a', '-', 'true']) assert.equal(read(entry(key, none)).kept.length, 0, `${key} ${none}`);
      }
    });
  }
});

const STEP = 'I infer that Onesimus carried the letter.';
const REASON = 'For he and no other brought it to the house.';
for (const [side, r, link] of [['DEFENDER', 'CR', 'D1'], ['CHALLENGER', 'DR', 'C1']] as const) {
  const rounds: Record<string, string> = {
    CR1: 'x', DR1: 'x', CR2: 'x', DR2: 'x', CR3: 'x', DR3: 'x', CR4: 'x', DR4: 'x',
    [`${r}3`]: `## LINK 1 (premise 1): SUPPORTED\n\n[L1] Philemon 1:12: "Whom I have sent again"\n[L3] Colossians 4:9: "With Onesimus"\n[L4] ${REASON} ${STEP}`,
  };
  const list = { defender_links: [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }], challenger_links: [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }], pressed_verses: [], collisions: [] } as never;
  const faults = (shown: Array<Record<string, string>>, grade = 'UNFOOTED_L4', with_ = rounds) => {
    const [p] = reconPrints(with_, list, [{ kind: 'link', item_id: link, judge_grade: 'STANDS', enforcer_grade: 'UNFOOTED_L4' }]);
    return reconShownFaults(p, grade, shown, with_);
  };
  const step = { layer: 'CIRCULAR STEP', words: `[${r}3] "${STEP}"` };
  const reason = (words: string) => ({ layer: 'CIRCULAR REASON', words });

  test(`P236-4 Reconsideration: the step and its reason, each by its whole name: ${side}`, () =>
    under(ON, () => {
      for (const grade of ['STANDS', 'UNFOOTED_L4']) {
        assert.deepEqual(faults([step, reason(`[${r}3] "${REASON}"`)], grade), []);
        for (const said of ['NO REASON GIVEN', '"NO REASON GIVEN"', 'no reason given']) {
          const got = faults([step, reason(said)], grade);
          if (grade === 'STANDS') assert.deepEqual(got, [], said);
          else {
            // W4, Wall 19798 A 4: it goes back once; another ground, named with its layers, stands beside it.
            assert.equal(got.length, 1, said);
            assert.match(got[0], /^You wrote NO REASON GIVEN for the circular step, and the grade is UNFOOTED_L4\. .* grade the link again\.$/);
            // Ground (a): every lower layer of the block with its link or NO LINK, fewer than two of them linked (AG, 19809 A 1).
            const l1 = (link: string) => ({ layer: '[L1]', words: `[${r}3] "Whom I have sent again"`, link });
            const l3 = (link: string) => ({ layer: '[L3]', words: `[${r}3] "With Onesimus"`, link });
            const sent = (...more: Array<Record<string, string>>) => faults([step, reason(said), ...more], grade).length;
            const words = '"Onesimus carried the letter"';
            for (const ok of [[l1('NO LINK'), l3('NO LINK')], [l1(words), l3('NO LINK')], [l1('NO LINK'), l3(words)]]) assert.equal(sent(...ok), 0, said);
            assert.equal(sent(l1(words), l3(words)), 1, 'two are linked');
            assert.equal(sent(l1('NO LINK')), 1, 'one of two is left out');
            for (const none of ['', '-', 'none', '"He never came."']) {
              assert.equal(sent({ ...l1('NO LINK'), words: none }, l3('NO LINK')), 1, `a layer that is not in the block: ${none}`);
              assert.equal(sent(l1(none), l3('NO LINK')), 1, `no link, and NO LINK is not written: ${none}`);
            }
            // A block without a lower layer shows it of itself.
            assert.deepEqual(faults([step, reason(said)], grade, { ...rounds, [`${r}3`]: `## LINK 1 (premise 1): SUPPORTED\n\n[L4] ${REASON} ${STEP}` }), []);
          }
        }
        assert.deepEqual(faults([reason(`"${REASON}"`)], grade), ['the CIRCULAR STEP is not quoted']);
        assert.deepEqual(faults([step], grade), ['the CIRCULAR REASON is not quoted, and NO REASON GIVEN is not written']);
        assert.deepEqual(faults([{ layer: 'CIRCULAR', words: `"${STEP}"` }], grade).length, 2, 'the bare word names neither');
        for (const none of ['', 'null', 'none', 'n/a', '-', '---', '"He never came."']) assert.deepEqual(faults([step, reason(none)], grade), ['the circular reason is not quoted from the rounds of that side'], none);
        assert.deepEqual(faults([{ ...step, words: 'NO REASON GIVEN' }, reason('NO REASON GIVEN')], grade).slice(-1), ['the circular step is not quoted from the rounds of that side'], 'the value is for the reason only');
      }
      assert.ok(faults([]).some(f => f.includes('[L1]')), 'no circular ground: the lower layers are asked for as before');
      const gone = { ...rounds, [`${r}4`]: `I withdraw the sentence "${REASON}"` };
      assert.deepEqual(faults([step, reason(`"${REASON}"`)], 'UNFOOTED_L4', gone), [`that side withdrew the quoted reason in [${r}4]`]);
      assert.match(reconShownForms([{ kind: 'link' }] as never), /\|CIRCULAR STEP\|CIRCULAR REASON\|OWN WORDS","words":"\[ROUND\] \\"\.\.\.\\"\|NO REASON GIVEN","link"/);
    }));

  test(`P236-5 Reconsideration without draft 4: as before: ${side}`, () =>
    under(D3, () => {
      assert.deepEqual(faults([step]), []);
      assert.deepEqual(faults([{ layer: 'CIRCULAR', words: `"${STEP}"` }]), []);
      assert.doesNotMatch(reconShownForms([{ kind: 'link' }] as never), /CIRCULAR REASON|NO REASON GIVEN/);
    }));
}
