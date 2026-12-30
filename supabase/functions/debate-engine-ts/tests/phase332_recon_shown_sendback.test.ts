import assert from 'node:assert/strict';
import test from 'node:test';
import { reconPrints, reconShownForms, type ReconPrint } from '../core/recon_shown.ts';
import { applyReconsiderationAndOversight } from '../core/verdict_ledger.ts';
import { buildVerdictLedgerRetryUserPrompt } from '../prompts/panel_prompts.ts';
import { runWaveBjReconPhaseForOutcomes } from '../orchestrator/stages_panel.ts';

async function withReconSwitches<T>(f: () => T | Promise<T>, lift = 'true', shown = 'true'): Promise<T> {
  const names = ['LIFT_NEEDS_QUOTE_ENABLED', 'RECON_ANSWERS_SHOWN_ENABLED'];
  const was = names.map(n => process.env[n]);
  [process.env[names[0]], process.env[names[1]]] = [lift, shown];
  try {
    return await f();
  } finally {
    names.forEach((n, i) => (was[i] === undefined ? delete process.env[n] : (process.env[n] = was[i])));
  }
}

const OWN = 'The seed rows require seed out of a body. This is inference, and these are its rows.';
const OTHER = 'The other side says this and no more.';
const MEANS = 'The Holy Ghost acts upon the mother, and he brings the conception.';
const ANS_TEXT = 'The angel tells God part and at once adds Elisabeth.';

const LAYERS = {
  l1: 'Luke 1:34 "seeing I know not a man?"',
  l2: 'ginosko, G1097, "to know"',
  l3: 'Luke 1:36 "she hath also conceived a son"',
  l4: 'The step stands on the rows.',
  links: { l1: 'It says so.', l2: 'It says so.', l3: 'It says so.' },
};

const LINKED_ROWS = [
  { layer: '[L1]', words: '"seeing I know not a man?"', link: '"The seed rows require seed out of a body."' },
  { layer: '[L3]', words: '"she hath also conceived a son"', link: '"The seed rows require seed out of a body."' },
];

const ownEntry = (words: string) => ({ layer: 'OWN WORDS', words });

function makeRounds(p: string, q: string): Record<string, string> {
  return {
    CR1: 'x',
    DR1: 'x',
    CR2: 'x',
    DR2: 'x',
    CR3: 'x',
    DR3: 'x',
    CR4: 'x',
    DR4: 'x',
    [`${p}2`]: `## Answers\n\n### Answer to Luke 1:35\n\nMEANS [${q}1] LINK 1: "${MEANS}"\n[L1] Luke 1:35: "The Holy Ghost shall come upon thee"\n[L4] ${ANS_TEXT}`,
    [`${p}3`]: [
      '## LINK 1 (premise 1): SUPPORTED',
      '',
      '[L1] Luke 1:34: "seeing I know not a man?"',
      '[L3] Luke 1:36: "she hath also conceived a son"',
      `[L4] ${OWN}`,
      '',
      '## KEYSTONE: SUPPORTED',
      '',
      '[L1] Luke 1:34: "seeing I know not a man?"',
      '[L3] Luke 1:36: "she hath also conceived a son"',
      `[L4] ${OWN}`,
    ].join('\n'),
    [`${q}3`]: [
      '## LINK 1 (premise 1): SUPPORTED',
      '',
      '[L1] Luke 1:35: "The Holy Ghost shall come upon thee"',
      `[L4] ${OTHER}`,
    ].join('\n'),
  };
}

function makeChecklist(side: 'DEFENDER' | 'CHALLENGER', withKeystone = false): any {
  const defender_links: any[] = [{ id: 'D1', side: 'DEFENDER', num: 1, claim: 'a' }];
  const challenger_links: any[] = [{ id: 'C1', side: 'CHALLENGER', num: 1, claim: 'b' }];
  if (withKeystone) {
    defender_links.push({ id: 'DK', side: 'DEFENDER', num: 2, claim: 'Defender keystone claim.', is_keystone: true });
    challenger_links.push({ id: 'CK', side: 'CHALLENGER', num: 2, claim: 'Challenger keystone claim.', is_keystone: true });
  }
  return {
    defender_links,
    challenger_links,
    pressed_verses: [{ id: 'V1', side, verse: 'Luke 1:35', means: MEANS, target_link: side === 'DEFENDER' ? 'D1' : 'C1' }],
    collisions: [{ id: 'P1', target_side: side, def_link: 'D1', chal_link: 'C1', premise: 1, verse: 'Luke 1:35', verses: ['Luke 1:35'] }],
  };
}

test('RSB-1: Callers 1-3 of buildVerdictLedgerRetryUserPrompt stay byte-identical when reconShownPrints is omitted or empty', () => {
  const defects = [{ item_id: 'D1', code: 'MISSING_FOUR_PARTS' as const, reason: 'missing layers' }];
  for (const phase2 of [false, true]) {
    for (const opts of [
      undefined,
      { onlyItemsAtFault: true, resultStatement: false },
      { onlyItemsAtFault: true, resultStatement: false, includeConcedeAnswers: true },
      { onlyItemsAtFault: false, includeStatementAnswers: true },
    ]) {
      const withoutOpt = buildVerdictLedgerRetryUserPrompt(defects, phase2, opts);
      const withEmpty = buildVerdictLedgerRetryUserPrompt(defects, phase2, { ...(opts || {}), reconShownPrints: [] });
      assert.equal(withEmpty, withoutOpt, 'Empty reconShownPrints must be byte-identical to omitted');
      assert.equal(withoutOpt.includes('`shown`'), false, 'Non-recon callers must never mention `shown`');
      assert.equal(withoutOpt.includes('"shown":['), false, 'Non-recon callers must never append reconShownForms');
    }
  }
});

test('RSB-2: buildVerdictLedgerRetryUserPrompt prints `shown` and exact reconShownForms for ONLY the failing kinds', () => {
  const mkPrint = (kind: ReconPrint['kind'], item_id: string): ReconPrint => ({
    kind,
    item_id,
    judge_grade: 'UNFOOTED_L4',
    enforcer_grade: 'STANDS',
    lift: kind === 'link',
    sides: ['DEFENDER'],
    means: [],
    blocks: [],
  });
  const defects = [{ item_id: 'D1', code: 'MISSING_FOUR_PARTS' as const, reason: "the side's own words are not quoted" }];

  const linkOnly = buildVerdictLedgerRetryUserPrompt(defects, false, {
    onlyItemsAtFault: true,
    reconShownPrints: [mkPrint('link', 'D1')],
  });
  assert.ok(linkOnly.includes('with its `shown`, its `layers`'));
  assert.ok(linkOnly.includes(reconShownForms([mkPrint('link', 'D1')])));
  assert.equal(linkOnly.includes('for an answer check:'), false);
  assert.equal(linkOnly.includes('for a broken link:'), false);

  const checkOnly = buildVerdictLedgerRetryUserPrompt(
    [{ item_id: 'V1', code: 'MISSING_FOUR_PARTS' as const, reason: '`shown` is not given' }],
    true,
    { onlyItemsAtFault: true, reconShownPrints: [mkPrint('answer_check', 'V1')] },
  );
  assert.ok(checkOnly.includes('with its `shown`, its `layers`'));
  assert.ok(checkOnly.includes(reconShownForms([mkPrint('answer_check', 'V1')])));
  assert.equal(checkOnly.includes('for a link:'), false);

  const collisionOnly = buildVerdictLedgerRetryUserPrompt(
    [{ item_id: 'P1', code: 'MISSING_FOUR_PARTS' as const, reason: '`shown` is not given' }],
    true,
    { onlyItemsAtFault: true, reconShownPrints: [mkPrint('collision', 'P1')] },
  );
  assert.ok(collisionOnly.includes(reconShownForms([mkPrint('collision', 'P1')])));
  assert.equal(collisionOnly.includes('for a link:'), false);
});

for (const [side, p, q, id] of [
  ['DEFENDER', 'CR', 'DR', 'D1'],
  ['CHALLENGER', 'DR', 'CR', 'C1'],
] as const) {
  const rounds = makeRounds(p, q);
  const checklist = makeChecklist(side);

  const runLinkRecon = async (answers: any[]) => {
    const items = [{ id, kind: 'link', side, grade: 'STANDS', layers: LAYERS, reason: 'x' }];
    const cp: any = {
      run_token: 't',
      rounds,
      canonical_checklist: checklist,
      central_enforcer_ref: { items },
      request: {},
      seats: { judges: [], enforcer: null, reserve: null, alternates: [] },
      call_costs: [],
      enforcer_log: [],
    };
    const seat = (name: string, status: string): any => ({
      seat: name,
      role: 'panel',
      fam: 'openai',
      api_model: 'm',
      removed: false,
      conversation_messages: [],
      verdict_ledger: {
        links: [{ id, side, status, reason: 'first', layers: LAYERS }],
        answer_checks: [],
        collisions: [],
      },
    });
    const me = seat('terra', 'UNFOOTED_L4');
    const sent: Array<{ stage: string; content: string }> = [];
    const tx: any = {
      llm: {
        async call(r: any) {
          sent.push({ stage: r.stage, content: r.messages.at(-1).content });
          return {
            text: JSON.stringify(answers[Math.min(sent.length, answers.length) - 1]),
            usage: {},
            elapsed_ms: 1,
            finish_reason: 'stop',
          };
        },
      },
    };
    const res = await withReconSwitches(() =>
      runWaveBjReconPhaseForOutcomes(cp, [me, seat('other', 'STANDS')], tx, Date.now() + 600_000),
    );
    const out = applyReconsiderationAndOversight(
      me.verdict_ledger,
      'terra',
      { items } as any,
      res.repliesBySeat.terra,
      [],
      undefined,
      { rounds, checklist } as any,
      { oversightFindingsToJudgeOnly: true },
    );
    return {
      sent,
      status: out.ledger.links[0].status,
      sendbackLogs: res.logs.filter(l => l.rule === 'E-RECON-SHOWN-SENDBACK'),
      shownLogs: res.logs.filter(l => l.rule === 'E-RECON-SHOWN'),
    };
  };

  test(`RSB-3 (${side}): send-back prompt includes shown schema, incremental OWN WORDS merges with first.shown [L1]/[L3], full shown passes, and bad/missing shown is refused`, async () => {
    const firstMissingOwn = {
      replies: [
        {
          item_id: id,
          action: 'ACCEPT',
          new_grade: 'STANDS',
          shown: LINKED_ROWS,
          layers: LAYERS,
          reason: 'Lower layers support the inference.',
        },
      ],
    };

    // Case 3a: Incremental `shown` in ledger-shaped `links` array (ONLY `OWN WORDS`, preserving first.shown [L1]/[L3])
    const inc = await runLinkRecon([
      firstMissingOwn,
      {
        links: [
          {
            id,
            side,
            status: 'STANDS',
            shown: [ownEntry(`[${p}3] "${OWN}"`)],
            layers: LAYERS,
            statement: 'Own words quoted.',
          },
        ],
        answer_checks: [],
        collisions: [],
      },
    ]);
    assert.equal(inc.sent.length, 2);
    assert.equal(inc.sent[1].stage, 'WAVE_BJ_RECONSIDERATION_OWN_SENDBACK');
    assert.ok(inc.sent[1].content.includes('with its `shown`, its `layers`'));
    assert.ok(inc.sent[1].content.includes('for a link: "shown":['));
    assert.equal(inc.sendbackLogs[0]?.cure_status, 'FILLED');
    assert.equal(inc.shownLogs[0]?.cure_status, 'SHOWN');
    assert.equal(inc.status, 'STANDS');

    // Case 3b: Full `shown` reply passes
    const full = await runLinkRecon([
      firstMissingOwn,
      {
        replies: [
          {
            item_id: id,
            action: 'ACCEPT',
            new_grade: 'STANDS',
            shown: [...LINKED_ROWS, ownEntry(`[${p}3] "${OWN}"`)],
            layers: LAYERS,
            reason: 'Full shown returned.',
          },
        ],
      },
    ]);
    assert.equal(full.sendbackLogs[0]?.cure_status, 'FILLED');
    assert.equal(full.shownLogs[0]?.cure_status, 'SHOWN');
    assert.equal(full.status, 'STANDS');

    // Case 3c: Refusal controls (still missing `shown`, OR wrong-side words in OWN WORDS)
    for (const badSendback of [
      { links: [{ id, side, status: 'STANDS', layers: LAYERS, statement: 'Still no shown.' }], answer_checks: [], collisions: [] },
      { links: [{ id, side, status: 'STANDS', shown: [ownEntry(`[${q}3] "${OTHER}"`)], layers: LAYERS, statement: 'Other side words.' }], answer_checks: [], collisions: [] },
    ]) {
      const ref = await runLinkRecon([firstMissingOwn, badSendback]);
      assert.equal(ref.sendbackLogs[0]?.cure_status, 'NOT_ENTERED');
      assert.equal(ref.shownLogs[0]?.cure_status, 'FIRST_GRADE_STANDS');
      assert.equal(ref.status, 'UNFOOTED_L4');
    }
  });
}

for (const [side, p, q, kId] of [
  ['DEFENDER', 'CR', 'DR', 'DK'],
  ['CHALLENGER', 'DR', 'CR', 'CK'],
] as const) {
  test(`RSB-4 (Rule 5 Keystone ${side} ${kId}): incremental OWN WORDS lifts keystone UNFOOTED_L4 -> STANDS; refusal keeps UNFOOTED_L4`, async () => {
    const rounds = makeRounds(p, q);
    const checklist = makeChecklist(side, true);
    const linkListKey = side === 'DEFENDER' ? 'defender_links' : 'challenger_links';
    const keystoneRow = checklist[linkListKey].find((l: any) => l.id === kId);
    // Give the keystone claim its laid block so reconPrints extracts [L1]/[L3]/[L4] for the keystone
    keystoneRow.claim = `[L1] Luke 1:34: "seeing I know not a man?"\n[L3] Luke 1:36: "she hath also conceived a son"\n[L4] ${OWN}`;
    const items = [{ id: kId, kind: 'link', side, grade: 'STANDS', layers: LAYERS, reason: 'x' }];
    const runKeystone = async (secondReply: any) => {
      const cp: any = {
        run_token: 't-k',
        rounds,
        canonical_checklist: checklist,
        central_enforcer_ref: { items },
        request: {},
        seats: { judges: [], enforcer: null, reserve: null, alternates: [] },
        call_costs: [],
        enforcer_log: [],
      };
      const seat = (name: string, status: string): any => ({
        seat: name,
        role: 'panel',
        fam: 'openai',
        api_model: 'm',
        removed: false,
        conversation_messages: [],
        verdict_ledger: {
          links: [{ id: kId, side, status, reason: 'first', layers: LAYERS, is_keystone: true }],
          answer_checks: [],
          collisions: [],
        },
      });
      const me = seat('terra', 'UNFOOTED_L4');
      const sent: string[] = [];
      const firstReply = {
        replies: [
          {
            item_id: kId,
            action: 'ACCEPT',
            new_grade: 'STANDS',
            shown: LINKED_ROWS,
            layers: LAYERS,
            reason: 'Keystone rows support it.',
          },
        ],
      };
      const answers = [firstReply, secondReply];
      const tx: any = {
        llm: {
          async call(r: any) {
            sent.push(r.messages.at(-1).content);
            return {
              text: JSON.stringify(answers[Math.min(sent.length, answers.length) - 1]),
              usage: {},
              elapsed_ms: 1,
              finish_reason: 'stop',
            };
          },
        },
      };
      const res = await withReconSwitches(() =>
        runWaveBjReconPhaseForOutcomes(cp, [me, seat('other', 'STANDS')], tx, Date.now() + 600_000),
      );
      const out = applyReconsiderationAndOversight(
        me.verdict_ledger,
        'terra',
        { items } as any,
        res.repliesBySeat.terra,
        [],
        undefined,
        { rounds, checklist } as any,
        { oversightFindingsToJudgeOnly: true },
      );
      return {
        sent,
        status: out.ledger.links[0].status,
        shownLog: res.logs.find(l => l.rule === 'E-RECON-SHOWN')?.cure_status,
      };
    };

    // Incremental OWN WORDS-only send-back lifts keystone to STANDS
    const ok = await runKeystone({
      links: [{ id: kId, side, status: 'STANDS', shown: [ownEntry(`[${p}3] "${OWN}"`)], layers: LAYERS, statement: 'Keystone own words.' }],
      answer_checks: [],
      collisions: [],
    });
    assert.equal(ok.sent.length, 2);
    assert.ok(ok.sent[1].includes('with its `shown`, its `layers`'));
    assert.equal(ok.shownLog, 'SHOWN');
    assert.equal(ok.status, 'STANDS');

    // Wrong-side quote refusal keeps keystone UNFOOTED_L4
    const refused = await runKeystone({
      links: [{ id: kId, side, status: 'STANDS', shown: [ownEntry(`[${q}3] "${OTHER}"`)], layers: LAYERS, statement: 'Wrong side.' }],
      answer_checks: [],
      collisions: [],
    });
    assert.equal(refused.shownLog, 'FIRST_GRADE_STANDS');
    assert.equal(refused.status, 'UNFOOTED_L4');
  });
}

test('RSB-5: answer_check, collision, and bad CIRCULAR STEP send-backs drop stale bad shown entries instead of carrying them over', async () => {
  const rounds = makeRounds('CR', 'DR');
  const checklist = makeChecklist('DEFENDER');

  // 1. answer_check: first reply had bad `words` (from other side) -> send-back returns valid `shown` -> replaces bad entry cleanly
  {
    const items = [{ id: 'V1', kind: 'answer_check', side: 'DEFENDER', verse: 'Luke 1:35', grade: 'MISSES', layers: LAYERS, reason: 'x' }];
    const cp: any = {
      run_token: 't-ac',
      rounds,
      canonical_checklist: checklist,
      central_enforcer_ref: { items },
      request: {},
      seats: { judges: [], enforcer: null, reserve: null, alternates: [] },
      call_costs: [],
      enforcer_log: [],
    };
    const seat = (name: string, grade: string): any => ({
      seat: name,
      role: 'panel',
      fam: 'openai',
      api_model: 'm',
      removed: false,
      conversation_messages: [],
      verdict_ledger: {
        links: [],
        answer_checks: [{ id: 'V1', side: 'DEFENDER', verse: 'Luke 1:35', grade, layers: LAYERS }],
        collisions: [],
      },
    });
    const me = seat('terra', 'MEETS');
    const sent: string[] = [];
    const answers = [
      {
        replies: [
          {
            item_id: 'V1',
            action: 'ACCEPT',
            new_grade: 'MISSES',
            quoted_answer: ANS_TEXT,
            shown: [{ means: MEANS, part: 'he brings the conception', words: `"${OTHER}"`, verse: 'Luke 1:35 "shall come upon thee"' }],
            layers: LAYERS,
            reason: 'First try bad words.',
          },
        ],
      },
      {
        links: [],
        answer_checks: [
          {
            id: 'V1',
            grade: 'MISSES',
            shown: [{ means: MEANS, part: 'he brings the conception', words: `[CR2] "${ANS_TEXT}"`, verse: 'Luke 1:35 "shall come upon thee"' }],
            layers: LAYERS,
          },
        ],
        collisions: [],
      },
    ];
    const tx: any = {
      llm: {
        async call(r: any) {
          sent.push(r.messages.at(-1).content);
          return { text: JSON.stringify(answers[Math.min(sent.length, answers.length) - 1]), usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
        },
      },
    };
    const res = await withReconSwitches(() =>
      runWaveBjReconPhaseForOutcomes(cp, [me, seat('other', 'MISSES')], tx, Date.now() + 600_000),
    );
    const out = applyReconsiderationAndOversight(
      me.verdict_ledger,
      'terra',
      { items } as any,
      res.repliesBySeat.terra,
      [],
      undefined,
      { rounds, checklist } as any,
      { oversightFindingsToJudgeOnly: true },
    );
    assert.equal(sent.length, 2);
    assert.ok(sent[1].includes('for an answer check: "shown":['));
    assert.equal(sent[1].includes('for a link:'), false);
    assert.equal(res.logs.find(l => l.rule === 'E-RECON-SHOWN')?.cure_status, 'SHOWN');
    assert.equal(out.ledger.answer_checks[0].grade, 'MISSES');
  }

  // 2. link with stale bad CIRCULAR STEP: send-back returns valid [L1],[L3],OWN WORDS -> bad CIRCULAR STEP is dropped!
  {
    const items = [{ id: 'D1', kind: 'link', side: 'DEFENDER', grade: 'STANDS', layers: LAYERS, reason: 'x' }];
    const cp: any = {
      run_token: 't-circ',
      rounds,
      canonical_checklist: checklist,
      central_enforcer_ref: { items },
      request: {},
      seats: { judges: [], enforcer: null, reserve: null, alternates: [] },
      call_costs: [],
      enforcer_log: [],
    };
    const seat = (name: string, status: string): any => ({
      seat: name,
      role: 'panel',
      fam: 'openai',
      api_model: 'm',
      removed: false,
      conversation_messages: [],
      verdict_ledger: {
        links: [{ id: 'D1', side: 'DEFENDER', status, reason: 'first', layers: LAYERS }],
        answer_checks: [],
        collisions: [],
      },
    });
    const me = seat('terra', 'UNFOOTED_L4');
    const answers = [
      {
        replies: [
          {
            item_id: 'D1',
            action: 'ACCEPT',
            new_grade: 'STANDS',
            shown: [{ layer: 'CIRCULAR STEP', words: '"words that never stood in any round"' }],
            layers: LAYERS,
            reason: 'Bad circular quote first.',
          },
        ],
      },
      {
        links: [
          {
            id: 'D1',
            side: 'DEFENDER',
            status: 'STANDS',
            shown: [...LINKED_ROWS, ownEntry(`[CR3] "${OWN}"`)],
            layers: LAYERS,
            statement: 'Fixed with lower layers and own words.',
          },
        ],
        answer_checks: [],
        collisions: [],
      },
    ];
    let n = 0;
    const tx: any = {
      llm: {
        async call() {
          const reply = answers[Math.min(n++, answers.length - 1)];
          return { text: JSON.stringify(reply), usage: {}, elapsed_ms: 1, finish_reason: 'stop' };
        },
      },
    };
    const res = await withReconSwitches(() =>
      runWaveBjReconPhaseForOutcomes(cp, [me, seat('other', 'STANDS')], tx, Date.now() + 600_000),
    );
    const out = applyReconsiderationAndOversight(
      me.verdict_ledger,
      'terra',
      { items } as any,
      res.repliesBySeat.terra,
      [],
      undefined,
      { rounds, checklist } as any,
      { oversightFindingsToJudgeOnly: true },
    );
    assert.equal(res.logs.find(l => l.rule === 'E-RECON-SHOWN')?.cure_status, 'SHOWN');
    assert.equal(out.ledger.links[0].status, 'STANDS');
  }
});
