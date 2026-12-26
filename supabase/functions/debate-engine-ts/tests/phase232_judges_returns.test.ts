/**
 * Repairs of the pages that send a judge or a reader back, both sides alike (Walls 19729, 19733, 19735 D, 19739 E,
 * 19744 C, 19762 B 6, 19766 B). No grade, count or decision is changed by any of them, except P232-8.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ANSWER_CHECK_CONDITION, MEETS_EXCEPTED } from '../core/answer_check_condition.ts';
import { RESULT_STATEMENT_AGAIN, RESULT_STATEMENT_RULE } from '../core/decision_statements.ts';
import { JUDGE_L4_MAX_CHARS_RULE } from '../core/cure.ts';
import { fourLayersWords } from '../core/original_words.ts';
import { twoLayersStoodBefore } from '../core/refused_answer.ts';
import { applyReadersLayersRule } from '../core/readers_layers_rule.ts';
import { PHASE2_P6_AUDIT_PROMPT, PHASE2_READER_P1_PROMPT } from '../core/bad_testimony_dashboard.ts';
import * as pages from '../prompts/panel_prompts.ts';

const LIVE = ['DECISION_STATEMENTS_ENABLED', 'ANSWER_CHECK_CONDITION_ENABLED', 'JUDGES_LEFT_OUT_LAYERS_CONSEQUENCE_ENABLED', 'FOUR_LAYERS_REQUIRED_ENABLED', 'ANSWER_ON_TWO_LAYERS_ENABLED', 'OVERRIDE_TWO_APPROVERS_ENABLED', 'OVERRIDE_KEYSTONE_FACT_ENABLED', 'READERS_ENFORCERS_LAYERS_RULE_ENABLED'];
function on<T>(fn: () => T, ...off: string[]): T {
  const before = LIVE.map(k => [k, process.env[k]] as const);
  for (const k of LIVE) process.env[k] = off.includes(k) ? 'false' : 'true';
  try {
    return fn();
  } finally {
    for (const [k, v] of before) v === undefined ? delete process.env[k] : (process.env[k] = v);
  }
}
const once = (page: string, words: string): void => assert.equal(page.split(words).length, 2, `${words}\n---\n${page}`);
const never = (page: string, words: string): void => assert.ok(!page.includes(words), `${words}\n---\n${page}`);
const ALONE = ', a check graded MEETS with its `statement` alone';
const defect = (item_id: string): any => ({ item_id, code: 'X', reason: 'r' });

test('P232-1: a return that asks for checks says that a MEETS holds its statement alone; one that asks for none does not', () => {
  on(() => {
    const retry = (ids: string[], onlyItemsAtFault: boolean, resultStatement = true): string => pages.buildVerdictLedgerRetryUserPrompt(ids.map(defect), false, { onlyItemsAtFault, resultStatement });
    once(retry(['V1'], true), `with its \`layers\` and its \`statement\` (or \`reason\` where required)${ALONE}`);
    never(retry(['D1'], true), ALONE);
    never(retry(['D1'], true), ANSWER_CHECK_CONDITION);
    once(retry(['D1'], false), ANSWER_CHECK_CONDITION);
    once(retry(['D1'], false), RESULT_STATEMENT_RULE);
    never(retry(['D1'], true, false), RESULT_STATEMENT_RULE);
    once(retry(['P1'], true), '`why_not_fit`, and `layers` (`l1`..`l4` and `links` with >=2 lower layers).');
    const unfinished = (kind: string, result = true): string => pages.buildUnfinishedSheetUserPrompt([{ id: 'X1', kind } as any], false, undefined, result);
    once(unfinished('answer_check'), ALONE);
    never(unfinished('link'), ALONE);
    once(unfinished('link'), RESULT_STATEMENT_RULE);
    never(unfinished('link', false), RESULT_STATEMENT_RULE);
  });
  on(() => {
    const page = pages.buildVerdictLedgerRetryUserPrompt([defect('V1')], false, { onlyItemsAtFault: true });
    for (const w of ['`statement`', 'and `links` with', RESULT_STATEMENT_RULE]) never(page, w);
  }, 'DECISION_STATEMENTS_ENABLED');
});

test('P232-2: the return for layers: what follows is said of what is missing', () => {
  const item = (codes: string[]): any => ({ id: 'V1', kind: 'answer_check', grade: 'MEETS', codes, reason: 'r' });
  const put = 'In this reply, put the missing statement in the `statement` field for every listed ID (including collisions and links).';
  const page = (codes: string[], isSecondJudging = false): string => on(() => pages.buildJudgeLayersSendBackPrompt([item(codes)], false, undefined, { consequenceEnabled: true, isSecondJudging }));
  for (const second of [false, true]) {
    const statement = page(['MISSING_STATEMENT'], second);
    once(statement, 'A decision still without its `statement` after this reply is not entered, and it counts for neither side.');
    once(statement, put);
    never(statement, 'still without layers');
    never(statement, pages.QUOTE_STILL_NOT_FOUND_LINE);
    const quote = page(['QUOTE_NOT_FOUND'], second);
    once(quote, pages.QUOTE_STILL_NOT_FOUND_LINE);
    never(quote, 'after this reply is not entered');
    never(quote, put);
    once(page(['MISSING_LAYERS'], second), 'A decision still without layers after this reply is not entered');
    never(page(['MISSING_LAYERS'], second), put);
    once(page(['MISSING_LAYERS', 'MISSING_STATEMENT'], second), 'A decision still without its layers or its `statement` after this reply is not entered');
  }
});

test("P232-3: Oversight's finding and the second look except a check graded MEETS, and only where a check is on the page", () => {
  on(() => {
    const finding = (kind: string): string => pages.buildPhase2OversightFindingPrompt([{ item_id: 'V1', kind, current_grade: 'MEETS', verdict: 'VETO', reason: 'r' } as any]);
    once(finding('answer_check'), `on at least two of the lower layers shown${MEETS_EXCEPTED}.`);
    once(finding('answer_check'), JUDGE_L4_MAX_CHARS_RULE);
    never(finding('link'), MEETS_EXCEPTED);
    const look = (kind: string, id: string): string =>
      pages.buildReconsiderationUserPrompt([{ item_id: id, kind, judge_grade: 'MEETS', enforcer_grade: 'MISSES', ref: { reason: 'r', layers: {} } } as any], undefined as any);
    once(look('answer_check', 'V1'), `- Any layerless${MEETS_EXCEPTED}, malformed`);
    never(look('link', 'D1'), MEETS_EXCEPTED);
  });
});

test('P232-4: a return after Call 2 asks for the statement of the result; the answer to a concede asks for its statement', () => {
  const page = (): string => pages.buildPhase2Call2SendBackPrompt(['LINK D1: x']);
  on(() => {
    once(page(), `${RESULT_STATEMENT_AGAIN} ${RESULT_STATEMENT_RULE}`);
    once(page(), '"links":[...],"result_statement":"..."}');
    const line = pages.formatPhase2ConcedeDefectLine({ link_id: 'D1', code: 'MISSING_CONCEDE_LAYERS', reason: '' });
    once(line, 'the lower layers shown; and `statement`, after them.');
  });
  never(on(page, 'DECISION_STATEMENTS_ENABLED'), 'result_statement');
});

test('P232-5: a return after Call 1 and a violation carry the rule on links and the limit of `l4`, each once', () => {
  on(() => {
    const links = 'links';
    for (const page of [
      pages.buildPhase2Call1SendBackPrompt(['DEFENDER WEAKEST: x']),
      pages.buildPhase2Call1SendBackPrompt([`DEFENDER WEAKEST: ${JUDGE_L4_MAX_CHARS_RULE}`]),
      pages.buildStatementRetryUserPrompt([{ side: 'DEFENDER', point: 'WEAKEST', slot: 'DEFENDER:WEAKEST', code: 'L4_TOO_LONG', reason: '' } as any]),
      pages.buildPhase2ViolationSendBackPrompt([], 1),
      pages.buildPhase2ViolationSendBackPrompt([], 2),
    ]) {
      once(page, JUDGE_L4_MAX_CHARS_RULE);
      assert.ok(page.includes(links), page);
    }
    for (const n of [1, 2] as const) once(pages.buildPhase2ViolationSendBackPrompt([], n), '`words` is the `statement`.');
  });
});

test('P232-6: the readers are told the limit on the words of the reason; the audit of a judge names the verse of the point it is about', () => {
  const audit = on(() => fourLayersWords(applyReadersLayersRule(PHASE2_P6_AUDIT_PROMPT, 'P6')));
  once(audit, "Where the judge's words name no verse, `l1` is the primary KJV verse of the link or point the judge is grading, whole.");
  never(audit, 'Where the line quotes no verse');
  never(audit, 'A collision takes the pressed verse');
  const reader = on(() => fourLayersWords(applyReadersLayersRule(PHASE2_READER_P1_PROMPT, 'P1')));
  once(reader, 'Where the line quotes no verse, `l1` is the [L1] verse of the link that line belongs to');
  never(reader, "Where the judge's words name no verse");
});

test('P232-7: every page of a judge that says when `passed_over` is filled, the served sheet, and a verse left open', () => {
  on(() => {
    const none: any = { defender_links: [], challenger_links: [], pressed_verses: [], collisions: [] };
    const cfg: any = { acknowledgmentEnabled: true, statementHeldAgainstGradesEnabled: true, concedeByCountEnabled: true };
    const one = fourLayersWords(pages.buildPhase2JudgeCall1Messages({ topic: 'T', rounds: {} } as any, none, cfg)[0].content);
    once(one, `"passed_over":"${pages.PASSED_OVER_FORM.strongest}"`);
    once(one, `"passed_over":"${pages.PASSED_OVER_FORM.weakest}"`);
    never(one, 'as laid in the record;');
    const two = pages.buildPhase2JudgeCall2UserPrompt([], { ...cfg, violationStatementsEnabled: true, judgesLayersRuleEnabled: true });
    once(two, 'you graded "MEETS" for that side, or whose collision at that verse you graded "UNDERDETERMINED", unless backed');
    once(two, 'Every grade of a link MUST carry its four layers, with `links`, and its statement.');
    never(two, 'Every adverse grade ("CONCEDED"');
    once(two, 'and (d) `layers`, with `links` (');
  });
});

for (const [side, own] of [['DEFENDER', 'CR1'], ['CHALLENGER', 'DR1']]) {
  test(`P232-8 ${side}: a numbered row that is the charged line itself is no ground for it; another numbered row is`, () => {
    const acts = '[L1] Acts 2:30: "that of the fruit of his loins, according to the flesh, he would raise up Christ to sit on his throne;"';
    const charged = '[L2] "loins" is osphys (G3751), procreative power.';
    const free = '[L2] "seed" is sperma (G4690), something sown.';
    const answer = (rows: string[], charge: string): boolean =>
      on(() => twoLayersStoodBefore('osphys', [charge], `**Entry on my line [${own}]:** ${charge}\n\nANSWERED.\n${rows.join('\n')}\nSo the rows carry it.`, `## LINK 1\n${acts}\n${charged}\n${free}`));
    assert.equal(answer([acts, free], charged), true, 'another row');
    assert.equal(answer([acts, charged], charged), false, 'the charged row, whole');
    assert.equal(answer([acts, charged], '"loins" is osphys (G3751), procreative power.'), false, 'the row holds the charged words');
    assert.equal(answer([acts, charged], `So ${charged} It is a seed.`), false, 'the charged line holds the number and the words');
    assert.equal(answer([acts, charged], 'So the man begat him by power.'), true, 'another line is charged');
  });
}
