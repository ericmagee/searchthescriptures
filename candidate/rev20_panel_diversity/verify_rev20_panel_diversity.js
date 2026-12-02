#!/usr/bin/env node
'use strict';
/**
 * Standalone Offline Verification & Matchup Matrix Suite for Revision 20 (REV20-PANEL-DIVERSITY-ENFORCER).
 *
 * Tests:
 *   T0: Clean-checkout revert reconstruction (--force-revert-fallback supported) + manifest SHA verification
 *   T1: Full Accept Build -> Accept Final -> Init Seats -> Resolve Seats end-to-end replay across ALL
 *       #696 matchups PLUS #701/#702 Enforcer-chain matchups (sol62 vs spark, sol62 vs grok, glm vs spark,
 *       sol62 vs glm, hydrogen vs sol62, etc.) under BOTH grokMoved=true and grokMoved=false, proving:
 *         - BEFORE (live Rev 19) failure on sol62 vs spark vs AFTER (Rev 20) fix
 *         - 100% parity between Accept Build lazy pre-ask seats and Init Seats panel_order
 *         - Primary panel max 1 seat per family (when >=3 non-debating families exist)
 *         - Zero duplicate or omitted seats between panel_order and alt_order (rem fix)
 *         - Enforcer chain ['luna','grok','neon'] coordination across Accept Build / Init Seats / Resolve Seats
 *   T2: Fallback (<3 families, reserve unseen-family fallback), mimo dynamic family exclusion,
 *       posture rejection recovery, and fail-closed Resolve Seats negative controls
 *   T3: Direct LLM Call (Prepare Direct Request) + Batch Rest OpenRouter/OpenAI Enforcer routing for
 *       luna (openai), grok (xai/grok), and neon (google/gemini) with zero 04.0 reasoning keys
 *   T4: Companion SQL contract (dash_judge_lineup_rev20.sql) + S3 / 04.0 / CR / U+2014 hygiene
 *
 * Strictly offline. Zero network, zero live n8n or Supabase writes.
 */
const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const C = require('../../tools/libcore');

const ROOT = path.resolve(__dirname, '../..');
const DIR = __dirname;
const FORCE_FALLBACK = process.argv.includes('--force-revert-fallback');

const BASE_MAIN_PATH = path.join(ROOT, 'live_snapshots/wf_main_rev19_readback.json');
const DLC_PATH = path.join(ROOT, 'live_snapshots/wf_direct_llm_call_rev14_readback.json');
const MODEL_FIXTURE_PATH = path.join(DIR, 'replay_data/rev20_models_fixture.json');
const CAND_MAIN_PATH = path.join(DIR, 'wf_main_rev20_panel_diversity_candidate.json');
const REVERT_PATH = path.join(DIR, 'revert_rev20_panel_diversity.json');
const MANIFEST_PATH = path.join(DIR, 'manifest_rev20_panel_diversity.json');
const SQL_PATH = path.join(DIR, 'dash_judge_lineup_rev20.sql');

const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex');

const REVERT = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
const MANIFEST = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const candMainWf = C.loadWorkflow(fs.readFileSync(CAND_MAIN_PATH, 'utf8')).wf;
const dlcWf = C.loadWorkflow(fs.readFileSync(DLC_PATH, 'utf8')).wf;
const modelFixture = JSON.parse(fs.readFileSync(MODEL_FIXTURE_PATH, 'utf8'));
const sqlText = fs.readFileSync(SQL_PATH, 'utf8');

function reconstructFromRevert(candWf, revMain) {
  const wf = JSON.parse(JSON.stringify(candWf));
  for (const ch of (revMain.nodes || [])) {
    const n = wf.nodes.find((x) => x.name === ch.node);
    assert(n, `Missing candidate node ${ch.node} for revert reconstruction`);
    assert.strictEqual(sha256(n.parameters.jsCode || ''), ch.cand_sha256, `Candidate SHA mismatch for ${ch.node}`);
    assert.strictEqual(sha256(ch.base_jsCode || ''), ch.base_sha256, `Revert base SHA mismatch for ${ch.node}`);
    n.parameters.jsCode = ch.base_jsCode;
  }
  return wf;
}

const useLiveBase = !FORCE_FALLBACK && fs.existsSync(BASE_MAIN_PATH);
const baseMainWf = useLiveBase
  ? C.loadWorkflow(fs.readFileSync(BASE_MAIN_PATH, 'utf8')).wf
  : reconstructFromRevert(candMainWf, REVERT.main);

function getCode(wf, name) {
  const n = wf.nodes.find((x) => x.name === name);
  assert(n && n.parameters && typeof n.parameters.jsCode === 'string', `Missing Code node ${name}`);
  return n.parameters.jsCode;
}

function runNode(wf, nodeName, nodesMap = {}, inputItems = [], execId = '44408') {
  const code = getCode(wf, nodeName);
  const custom = new Map();
  const stub = (items = []) => ({
    isExecuted: items.length > 0,
    first: () => ({ json: items[0] || {} }),
    all: () => items.map((x) => ({ json: x }))
  });
  const sandbox = {
    console, Buffer, URL, Date, Math, JSON, Set, Map, RegExp, Array, Object, String, Number, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite,
    $execution: { id: execId, customData: { set: (k, v) => custom.set(k, v), get: (k) => custom.get(k) } },
    $input: {
      first: () => ({ json: inputItems[0] || {} }),
      all: () => inputItems.map((x) => ({ json: x }))
    },
    $json: inputItems[0] || {},
    $: (name) => {
      if (name === 'Shared Library') return { params: { jsCode: getCode(wf, 'Shared Library') } };
      if (Object.prototype.hasOwnProperty.call(nodesMap, name)) return stub(nodesMap[name]);
      return { isExecuted: false, first: () => ({ json: {} }), all: () => [] };
    }
  };
  const out = vm.runInNewContext('(function(){\n' + code + '\n})()', sandbox, { timeout: 5000 });
  return { out: out === undefined ? out : JSON.parse(JSON.stringify(out)), custom };
}

// Active model_config_jfl rows from local self-contained replay_data/rev20_models_fixture.json (B1)
const ACTIVE_MC_BASE = (modelFixture.model_config_with_family || [])
  .filter((r) => r.active)
  .map((r) => ({ ...r, jfl_move: false }));

const ORDER_V11 = modelFixture.odv1_judge_order_v11;

function makeModels(grokMoved, extraOverrides = {}) {
  return ACTIVE_MC_BASE.map((r) => {
    const m = { ...r, jfl_move: r.seat === 'grok' ? !!grokMoved : false };
    if (extraOverrides[r.seat]) Object.assign(m, extraOverrides[r.seat]);
    return m;
  });
}

function runPipeline(wf, defEng, chEng, opts = {}) {
  const models = opts.models || makeModels(opts.grokMoved !== false);
  const jo = opts.judgeOrder || ORDER_V11;
  const req = {
    topic: 'Test Rev20 topic',
    defender: { engine: defEng, profile: 'oracle' },
    challenger: { engine: chEng, profile: 'plain' },
    ...(opts.lazy_accept === false ? { lazy_accept: false } : {})
  };
  const rejected = new Set(opts.rejectedSeats || []);

  // 1. Accept Build (input from Accept Models)
  const ab = runNode(wf, 'Accept Build', {
    'Debate Start': [req],
    'Judge Order Read': [jo]
  }, models);
  const askedSeats = ab.out.map((x) => x.json.acc.seat);

  // 2. Simulate Accept Final placed seats
  const accSeats = askedSeats.map((s) => ({
    seat: s,
    role: 'judge',
    api_model: (models.find((m) => m.seat === s) || {}).api_model || '',
    fam: 'openrouter',
    status: rejected.has(s) ? 'REFUSED' : 'ACCEPT',
    placed: !rejected.has(s),
    lines: {}
  }));

  // 3. Init Seats
  const initRes = runNode(wf, 'Init Seats', {
    'Judge Order Read': [jo],
    'Accept Models': models
  }, [{ acc: { seats: accSeats, probe: false }, src: req }]);
  const S = initRes.out[0].json;

  // 4. Resolve Seats
  const rsRes = runNode(wf, 'Resolve Seats', {
    'Init Seats': [S],
    'Fetch Models': models,
    'Fetch Drift Guards': [{ rule_num: 1, priority: 'CRITICAL', subject: 'Test', rule: 'Test rule' }],
    'Fetch Tensions': []
  }, []);
  const RS = rsRes.out[0].json;

  return { askedSeats, S, RS, rsCustom: rsRes.custom };
}

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`PASS [${passed}]: ${name}`);
}

// ---------------------------------------------------------------------------
// T0: Manifest + Revert Reconstruction
// ---------------------------------------------------------------------------
check('T0.1 Manifest hashes and unpack status match candidate artifact', () => {
  assert.strictEqual(MANIFEST.child_changed, false);
  assert.strictEqual(MANIFEST.main_unpack_ok, true);
  assert.strictEqual(MANIFEST.nodes_changed.length, 3);
  for (const ch of MANIFEST.nodes_changed) {
    assert.strictEqual(sha256(getCode(candMainWf, ch.node)), ch.new_sha256, `cand sha mismatch on ${ch.node}`);
    assert.strictEqual(sha256(getCode(baseMainWf, ch.node)), ch.old_sha256, `base sha mismatch on ${ch.node}`);
  }
  const recon = reconstructFromRevert(candMainWf, REVERT.main);
  for (const ch of REVERT.main.nodes) {
    assert.strictEqual(sha256(getCode(recon, ch.node)), ch.base_sha256);
    assert.strictEqual(getCode(recon, ch.node), getCode(baseMainWf, ch.node));
  }
});

// ---------------------------------------------------------------------------
// T1: Matchup Matrix (#696 12 matchups + #701/#702 Enforcer matchups + Before/After)
// ---------------------------------------------------------------------------
check('T1.1 BEFORE vs AFTER on sol62 vs spark (BUG-44365-3 + grok backup enforcer + v3 Anthropic cost cap)', () => {
  const before = runPipeline(baseMainWf, 'sol62', 'spark', { grokMoved: true });
  assert.deepStrictEqual(before.S.panel_order, ['qwen4max', 'hydrogen', 'gemini']); // 2 google (gemini pulled before grok)
  assert.strictEqual(before.S.panel_reserve, 'neon'); // 3 of 4 google!
  assert.strictEqual(before.RS.enforcer.seat, 'glm'); // old glm fallback

  for (const grokMoved of [true, false]) {
    const after = runPipeline(candMainWf, 'sol62', 'spark', { grokMoved });
    assert.deepStrictEqual(after.askedSeats, ['qwen4max', 'hydrogen', 'gemini']);
    assert.deepStrictEqual(after.S.panel_order, ['qwen4max', 'hydrogen', 'gemini']);
    assert.strictEqual(after.S.panel_reserve, 'neon'); // cheaper capable seat (NOT opus!)
    assert.deepStrictEqual(after.S.alt_order, ['neon', 'argon', 'opus', 'sonnet']);
    assert.strictEqual(after.RS.enforcer.seat, 'grok');
    assert.strictEqual(after.RS.enforcer.fam, 'grok');
    assert.strictEqual(after.RS.enforcer.api_model, 'x-ai/grok-4.7');
    assert.strictEqual(after.rsCustom.get('enforcer_seat'), 'grok');
    assert(!after.S.alt_order.includes('grok'));
    assert(after.S.seat_left_out.some((x) => x.seat === 'grok' && x.reason === 'is the enforcer seat'));
  }
});

check('T1.2 Full 16-matchup matrix across grokMoved=true & grokMoved=false (Ask->Init->Resolve 100% parity + cost rule)', () => {
  const CASES = [
    // [def, ch, expEnf, panelWhenGrokMoved, panelWhenGrokUnmoved, expectedReserve]
    ['sol62',    'spark',    'grok', ['qwen4max', 'hydrogen', 'gemini'], ['qwen4max', 'hydrogen', 'gemini'], 'neon'],
    ['hydrogen', 'spark',    'luna', ['qwen4max', 'grok', 'sol'],        ['grok', 'qwen4max', 'sol'],        'sol62'],
    ['claude',   'spark',    'luna', ['qwen4max', 'hydrogen', 'grok'],   ['grok', 'qwen4max', 'hydrogen'],   'sol'],
    ['opus',     'spark',    'luna', ['qwen4max', 'hydrogen', 'grok'],   ['grok', 'qwen4max', 'hydrogen'],   'sol'],
    ['chatgpt',  'spark',    'grok', ['qwen4max', 'hydrogen', 'gemini'], ['qwen4max', 'hydrogen', 'gemini'], 'neon'],
    ['grok',     'spark',    'luna', ['qwen4max', 'hydrogen', 'sol'],    ['qwen4max', 'hydrogen', 'sol'],    'gemini'],
    ['qwen4max', 'spark',    'luna', ['hydrogen', 'grok', 'sol'],        ['grok', 'hydrogen', 'sol'],        'gemini'],
    ['neon',     'spark',    'luna', ['qwen4max', 'grok', 'sol'],        ['grok', 'qwen4max', 'sol'],        'sol62'],
    ['hydrogen', 'neon',     'luna', ['qwen4max', 'grok', 'sol'],        ['grok', 'qwen4max', 'sol'],        'spark'],
    ['hydrogen', 'sol62',    'grok', ['qwen4max', 'spark', 'opus'],      ['qwen4max', 'spark', 'opus'],      'sonnet'],
    ['hydrogen', 'grok',     'luna', ['qwen4max', 'sol', 'spark'],       ['qwen4max', 'sol', 'spark'],       'sol62'],
    ['claude',   'opus',     'luna', ['qwen4max', 'hydrogen', 'grok'],   ['grok', 'qwen4max', 'hydrogen'],   'sol'],
    ['claude',   'sol62',    'grok', ['qwen4max', 'hydrogen', 'spark'],  ['qwen4max', 'hydrogen', 'spark'],  'gemini'],
    ['sol62',    'grok',     'neon', ['qwen4max', 'hydrogen', 'spark'],  ['qwen4max', 'hydrogen', 'spark'],  'gemini'], // #702 3rd enforcer neon + reserve gemini (not opus!)
    ['glm',      'spark',    'luna', ['qwen4max', 'hydrogen', 'grok'],   ['grok', 'qwen4max', 'hydrogen'],   'sol'],    // #701 glm valid debater
    ['sol62',    'glm',      'grok', ['qwen4max', 'hydrogen', 'spark'],  ['qwen4max', 'hydrogen', 'spark'],  'gemini']  // #701 glm never backup enforcer; reserve gemini (not opus!)
  ];

  const famOf = Object.fromEntries(ACTIVE_MC_BASE.map((r) => [r.seat, r.family]));
  for (const grokMoved of [true, false]) {
    for (const [def, ch, expEnf, expPanelMoved, expPanelUnmoved, expRes] of CASES) {
      const expPanel = grokMoved ? expPanelMoved : expPanelUnmoved;
      const { askedSeats, S, RS } = runPipeline(candMainWf, def, ch, { grokMoved });
      const tag = `${def} vs ${ch} (grokMoved=${grokMoved})`;
      assert.strictEqual(RS.enforcer.seat, expEnf, `${tag}: enforcer`);
      assert.deepStrictEqual(S.panel_order, expPanel, `${tag}: panel_order`);
      assert.deepStrictEqual(askedSeats, S.panel_order, `${tag}: Accept Build !== panel_order`);
      assert.strictEqual(S.panel_reserve, expRes, `${tag}: panel_reserve`);

      // Non-anthropic panel slots are distinct-family first; anthropic appears on panel ONLY if <3 cheaper seats qualified
      const nonAnthPanelFams = S.panel_order.filter((s) => famOf[s] !== 'anthropic').map((s) => famOf[s]);
      if (S.panel_order.some((s) => famOf[s] === 'anthropic')) {
        for (const a of S.alt_order) assert.strictEqual(famOf[a], 'anthropic', `${tag}: anthropic seated while cheaper seat ${a} remained in alt_order`);
      } else if (new Set(S.panel_order.concat(S.alt_order).filter((s) => famOf[s] !== 'anthropic').map((s) => famOf[s])).size >= 3) {
        assert.strictEqual(new Set(nonAnthPanelFams).size, 3, `${tag}: duplicate family when >=3 cheaper families existed: ${nonAnthPanelFams}`);
      }

      // Zero duplicates or enforcer leaks across panel, reserve, alt_order, single_judge
      const panSet = new Set(S.panel_order);
      for (const a of S.alt_order) assert(!panSet.has(a), `${tag}: duplicate ${a} in alt_order`);
      assert(!panSet.has(RS.enforcer.seat), `${tag}: enforcer on panel`);
      assert.notStrictEqual(S.panel_reserve, RS.enforcer.seat, `${tag}: enforcer is reserve`);
      assert.notStrictEqual(S.single_judge, RS.enforcer.seat, `${tag}: enforcer is single_judge`);
      assert(!S.alt_order.includes(RS.enforcer.seat), `${tag}: enforcer in alt_order`);

      // ASK 646: every left-out seat has a defined reason
      for (const l of S.seat_left_out) {
        assert(typeof l.reason === 'string' && l.reason.length > 0, `${tag}: undefined left-out reason for ${l.seat}`);
      }
    }
  }
});

// ---------------------------------------------------------------------------
// T2: Fallbacks, mimo Dynamic Family, Posture Rejection, & Fail-Closed Controls
// ---------------------------------------------------------------------------
check('T2.1 Pass 2 fallback (<3 distinct families) & reserve fallback (no unseen-family remaining)', () => {
  const onlyGoogle = { version: 99, panel: ['hydrogen', 'gemini', 'argon'], alternate: ['neon'] };
  const { askedSeats, S } = runPipeline(candMainWf, 'sol62', 'spark', { judgeOrder: onlyGoogle, grokMoved: false });
  assert.deepStrictEqual(askedSeats, ['hydrogen', 'gemini', 'argon']);
  assert.deepStrictEqual(S.panel_order, ['hydrogen', 'gemini', 'argon']);
  assert.strictEqual(S.panel_reserve, 'neon');

  // Remove anthropic seats so remaining seats share google family with panel[1]
  const noAnthModels = ACTIVE_MC_BASE.filter((r) => r.seat !== 'opus' && r.seat !== 'sonnet').map((r) => ({ ...r, jfl_move: false }));
  const noAnthOrder = {
    version: 98,
    panel: ['grok', 'qwen4max', 'hydrogen', 'gemini'],
    alternate: ['sol', 'sol62', 'chatgpt', 'spark', 'neon', 'argon']
  };
  const fb = runPipeline(candMainWf, 'sol62', 'spark', { models: noAnthModels, judgeOrder: noAnthOrder });
  assert.deepStrictEqual(fb.S.panel_order, ['qwen4max', 'hydrogen', 'gemini']); // 2 google via Pass 2
  assert.strictEqual(fb.S.panel_reserve, 'neon'); // reserve fallback hits non-moved neon
  // T2.1b: Even when opus precedes a cheaper seat in pfree/rem, cheaper seats beat opus on panel AND reserve (WALL-13637..13641)
  const opusBeforeCheaperPanel = { version: 96, panel: ['opus', 'qwen4max', 'hydrogen'], alternate: ['neon', 'sonnet'] };
  const pCost = runPipeline(candMainWf, 'sol62', 'spark', { judgeOrder: opusBeforeCheaperPanel, grokMoved: false });
  assert.deepStrictEqual(pCost.askedSeats, ['qwen4max', 'hydrogen', 'neon']);
  assert.deepStrictEqual(pCost.S.panel_order, ['qwen4max', 'hydrogen', 'neon']);
  assert.strictEqual(pCost.S.panel_reserve, 'opus'); // only anthropic remains in rem

  const opusBeforeCheaperReserve = { version: 95, panel: ['qwen4max', 'hydrogen', 'gemini'], alternate: ['opus', 'neon'] };
  const rCost = runPipeline(candMainWf, 'sol62', 'spark', { judgeOrder: opusBeforeCheaperReserve, grokMoved: false });
  assert.deepStrictEqual(rCost.S.panel_order, ['qwen4max', 'hydrogen', 'gemini']);
  assert.strictEqual(rCost.S.panel_reserve, 'neon'); // skips opus at rem[0] to pick cheaper neon!

  // T2.1c: Full mimo guard (WALL-13640, 13642, 13643): even if mimo is placed in panel[0] / single_judge slot 0,
  // Accept Build, Init Seats (panel, reserve, alt_order, single_judge) never ask/seat mimo; mimo stays a valid debater!
  const mimoFirstOrder = { version: 94, panel: ['mimo', 'qwen4max', 'hydrogen', 'gemini'], alternate: ['sol', 'spark', 'opus'] };
  for (const lazyOpt of [true, false]) {
    const abMimo = runNode(candMainWf, 'Accept Build', {
      'Debate Start': [{ topic: 'Test mimo bar', defender: { engine: 'sol62', profile: 'oracle' }, challenger: { engine: 'spark', profile: 'plain' }, ...(lazyOpt ? {} : { lazy_accept: false }) }],
      'Judge Order Read': [mimoFirstOrder]
    }, makeModels(false));
    const abSeats = abMimo.out.map((x) => x.json.acc.seat);
    assert(!abSeats.includes('mimo'), `Accept Build (lazy=${lazyOpt}) must never pre-ask mimo: ${abSeats}`);
  }
  const mBar = runPipeline(candMainWf, 'sol62', 'spark', { judgeOrder: mimoFirstOrder, grokMoved: false });
  assert(!mBar.S.panel_order.includes('mimo'));
  assert.notStrictEqual(mBar.S.panel_reserve, 'mimo');
  assert(!mBar.S.alt_order.includes('mimo'));
  assert.notStrictEqual(mBar.S.single_judge, 'mimo');
  assert(mBar.S.seat_left_out.some((x) => x.seat === 'mimo' && x.reason === 'not a panel seat'));
});

check('T2.2 mimo dynamic family resolution excludes xiaomi family dynamically (Accept Build + Init Seats)', () => {
  const modelsWithXiaomi2 = ACTIVE_MC_BASE.map((r) => ({ ...r, jfl_move: false })).concat([{
    seat: 'xiaomi_judge', active: true, provider: 'xiaomi', family: 'Xiaomi',
    api_model: 'xiaomi/mimo-future', max_tokens: 64000, jfl_move: false
  }]);
  const joWithXiaomi = {
    version: 97,
    panel: ['xiaomi_judge', 'qwen4max', 'hydrogen', 'grok'],
    alternate: ['sol', 'sol62', 'chatgpt', 'spark', 'gemini', 'opus']
  };
  // Old code lacked mimo in FAM_PANEL -> Accept Build & Init Seats seated xiaomi_judge, then Resolve Seats crashed BB-6993!
  const beforeInit = runNode(baseMainWf, 'Init Seats', {
    'Judge Order Read': [joWithXiaomi],
    'Accept Models': modelsWithXiaomi2
  }, [{ acc: { seats: joWithXiaomi.panel.map((s) => ({ seat: s, placed: true, status: 'ACCEPT' })), probe: false }, src: { topic: 'Test', defender: { engine: 'mimo', profile: 'oracle' }, challenger: { engine: 'spark', profile: 'plain' } } }]);
  assert.strictEqual(beforeInit.out[0].json.panel_order[0], 'xiaomi_judge');
  assert.throws(() => runPipeline(baseMainWf, 'mimo', 'spark', { models: modelsWithXiaomi2, judgeOrder: joWithXiaomi }), /judge seat "xiaomi_judge" is of family xiaomi/);

  // Rev 20 dynamically resolves mimo family = xiaomi -> drops xiaomi_judge cleanly across Accept Build + Init Seats + Resolve Seats
  const after = runPipeline(candMainWf, 'mimo', 'spark', { models: modelsWithXiaomi2, judgeOrder: joWithXiaomi });
  assert.deepStrictEqual(after.askedSeats, ['qwen4max', 'hydrogen', 'grok']);
  assert.deepStrictEqual(after.S.panel_order, ['qwen4max', 'hydrogen', 'grok']);
  assert.strictEqual(after.RS.enforcer.seat, 'luna');
  assert(after.S.seat_left_out.some((x) => x.seat === 'xiaomi_judge' && x.reason === 'family xiaomi debates in this debate'));
});

check('T2.3 Non-lazy recovery if one panel seat rejects posture & ASK 608 fail-closed negative controls', () => {
  const rec = runPipeline(candMainWf, 'sol62', 'spark', {
    lazy_accept: false,
    rejectedSeats: ['gemini']
  });
  assert.deepStrictEqual(rec.S.panel_order, ['qwen4max', 'hydrogen', 'neon']);
  assert.strictEqual(rec.S.panel_reserve, 'argon');
  assert.strictEqual(rec.RS.enforcer.seat, 'grok');

  // Negative control 1: Resolve Seats refuses if candidate enforcer was somehow seated as panel/reserve/single_judge
  const badS = JSON.parse(JSON.stringify(runPipeline(candMainWf, 'sol62', 'spark').S));
  badS.panel_order = ['qwen4max', 'hydrogen', 'grok'];
  assert.throws(() => runNode(candMainWf, 'Resolve Seats', {
    'Init Seats': [badS],
    'Fetch Models': makeModels(true),
    'Fetch Drift Guards': [],
    'Fetch Tensions': []
  }, []), /candidate enforcer seat "grok" is seated as a judge/);

  // Negative control 2: Resolve Seats fails closed if all 3 enforcer candidates (luna, grok, neon) lack active rows
  const noEnfS = { ...rec.S, panel_order: ['qwen4max', 'hydrogen', 'gemini'], panel_reserve: 'argon' };
  const noEnfModels = makeModels(true).filter((m) => !['luna', 'grok', 'neon'].includes(m.seat));
  assert.throws(() => runNode(candMainWf, 'Resolve Seats', {
    'Init Seats': [noEnfS],
    'Fetch Models': noEnfModels,
    'Fetch Drift Guards': [],
    'Fetch Tensions': []
  }, []), /no active non-debating enforcer seat in \[luna, grok, neon\]/);
});

// ---------------------------------------------------------------------------
// T3: Direct LLM Call + Batch Rest Routing for luna, grok, and neon (zero 04.0 keys)
// ---------------------------------------------------------------------------
check('T3.1 Direct LLM Call Prepare Direct Request & Batch Rest Prep route luna/grok/neon cleanly with 0 04.0 keys', () => {
  const FORBIDDEN_04 = /"?:?\s*(?:reasoning|effort|reasoning_effort|thinking|thinkingConfig|thinkingBudget|thinking_budget|budget_tokens)"?\s*:/;
  const prepInputs = [
    { fam: 'openai', model: 'openai/gpt-6-luna', body: { model: 'openai/gpt-6-luna', max_tokens: 16000, temperature: 0, messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'usr' }] }, cache_key: 'ODV1-1-test:enforcer', conv_id: 'odv1-1', stage: 'enforcer_primer' },
    { fam: 'grok', model: 'x-ai/grok-4.7', body: { model: 'x-ai/grok-4.7', max_tokens: 16000, temperature: 0, messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'usr' }] }, cache_key: 'ODV1-1-test:enforcer', conv_id: 'odv1-1', stage: 'enforcer_primer' },
    { fam: 'gemini', model: 'google/gemini-4-neon', body: { model: 'google/gemini-4-neon', max_tokens: 16000, temperature: 0, messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'usr' }] }, cache_key: 'ODV1-1-test:enforcer', conv_id: 'odv1-1', stage: 'enforcer_primer' }
  ];
  const prepRes = runNode(dlcWf, 'Prepare Direct Request', {}, prepInputs);
  assert.strictEqual(prepRes.out.length, 3);

  const [rLuna, rGrok, rNeon] = prepRes.out.map((x) => x.json);
  assert.strictEqual(rLuna.fam, 'openai');
  assert.strictEqual(rLuna.model, 'gpt-6-luna');
  assert.strictEqual(rLuna.req_body.max_completion_tokens, 16000);
  assert.strictEqual(rGrok.fam, 'grok');
  assert.strictEqual(rGrok.model, 'grok-4.7');
  assert.strictEqual(rGrok.req_body.temperature, 0);
  assert.strictEqual(rNeon.fam, 'gemini');
  assert.strictEqual(rNeon.model, 'gemini-4-neon');
  assert(rNeon.req_body.systemInstruction && rNeon.req_body.contents[0].role === 'user');
  assert.strictEqual(rNeon.req_body.generationConfig.maxOutputTokens, 16000);
  assert.strictEqual(rNeon.req_body.generationConfig.temperature, 0);
  for (const r of [rLuna, rGrok, rNeon]) {
    assert(!FORBIDDEN_04.test(JSON.stringify(r.req_body)), `Forbidden 04.0 key in DLC output: ${JSON.stringify(r.req_body)}`);
  }

  // Batch Rest Prep routes grok/neon to route_idx=1 (OpenRouter) with zero 04.0 keys
  for (const [enfObj, mod] of [
    [{ seat: 'grok', fam: 'grok', api_model: 'x-ai/grok-4.7' }, 'x-ai/grok-4.7'],
    [{ seat: 'neon', fam: 'gemini', api_model: 'google/gemini-4-neon' }, 'google/gemini-4-neon']
  ]) {
    const batchItems = [
      { bt: 'E', k: 0, body: { model: mod, max_tokens: 16000, temperature: 0, messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u1' }] } },
      { bt: 'J', k: 0, body: { model: mod, max_tokens: 16000, temperature: 0, messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'u2' }] } }
    ];
    const restRes = runNode(candMainWf, 'Enforcer Batch Rest Prep', {
      'Enforcer Group Batch Build': batchItems,
      'Resolve Seats': [{ run_token: 'ODV1-1-test', enforcer: enfObj }]
    }, []);
    assert.strictEqual(restRes.out.length, 1);
    assert.strictEqual(restRes.out[0].json.route_idx, 1);
    assert(!FORBIDDEN_04.test(JSON.stringify(restRes.out[0].json.req_body)));
  }
});

// ---------------------------------------------------------------------------
// T4: SQL Sync Contract + Hygiene
// ---------------------------------------------------------------------------
check('T4.1 dash_judge_lineup_rev20.sql & candidate workflow pass static contract and hygiene checks', () => {
  assert(!/\r/.test(sqlText), 'CR in SQL file');
  assert(!/\u2014/.test(sqlText), 'U+2014 in SQL file');
  assert(/\bBEGIN;/.test(sqlText) && /\bCOMMIT;/.test(sqlText));
  assert(!/Anti_Neon_C1/.test(sqlText), 'Hard-coded Anti_Neon_C1 must be removed from SQL file (WALL-13633 F)');
  assert(/SET LOCAL truth\.session_id = '<your fireable session_id>'/.test(sqlText), 'SQL file must carry operational_doc §20 session_id note');
  assert(/CREATE OR REPLACE FUNCTION public\.dash_judge_lineup/.test(sqlText));
  assert(/REVOKE ALL ON FUNCTION public\.dash_judge_lineup\(text, text, jsonb, text\[\]\) FROM PUBLIC, anon, authenticated;/.test(sqlText));
  assert(/GRANT EXECUTE ON FUNCTION public\.dash_judge_lineup\(text, text, jsonb, text\[\]\) TO postgres, service_role, lab_seat;/.test(sqlText));
  assert(/ARRAY\['luna','grok','neon'\]/.test(sqlText));
  assert(/ARRAY\['deepseek','qwen','mimo'\]/.test(sqlText));
  assert(/NOT \(s = ANY \(TIME_REMOVED\)\)/.test(sqlText));
  const fnMatch = sqlText.match(/AS \$function\$([\s\S]*?)\$function\$;/);
  assert(fnMatch, 'Missing AS $function$ body in SQL file');
  const fnBody = fnMatch[1];
  assert(!/\bFAM\s+constant\b|\bJFAM_OR\b|pfree\[1:3\]|pfree\[4|\bglm\b/.test(fnBody), 'Found stale hardcoded/slice/glm SQL pattern in function body');
  // B1: no scratch/ runtime file reference; B2: deterministic p_order/p_moved assertions + invariant live checks
  assert(!/['"]scratch\//.test(fs.readFileSync(__filename, 'utf8')), 'Verifier must not depend on scratch/ (B1)');
  assert(/dash_judge_lineup\('sol62', 'spark', v_ord, ARRAY\['grok'\]\)/.test(sqlText), 'SQL post-check must use explicit deterministic p_order/p_moved (B2)');
  assert(/dash_judge_lineup\('hydrogen', 'spark', v_ord, ARRAY\[\]::text\[\]\)/.test(sqlText), 'SQL post-check must test unmoved p_moved=[] deterministically (B2)');
  assert(/jsonb_array_length\(v_live->'panel'\) <> 3/.test(sqlText), 'SQL live post-check must assert state-independent invariants (B2)');
  const doBlocks = [...sqlText.matchAll(/DO \$\$([\s\S]*?)END \$\$;/g)].map((m) => m[1]);
  assert(doBlocks.length === 2, 'Expected 2 DO $$ blocks in SQL');
  for (const blk of [fnBody, ...doBlocks]) {
    const opens = (blk.match(/\(/g) || []).length;
    const closes = (blk.match(/\)/g) || []).length;
    assert.strictEqual(opens, closes, `Unbalanced parens in SQL dollar-quoted block: (${opens}) vs (${closes})`);
  }

  const initCode = getCode(candMainWf, 'Init Seats');
  const resolveCode = getCode(candMainWf, 'Resolve Seats');
  const acceptCode = getCode(candMainWf, 'Accept Build');
  assert(!/\bFAM_PANEL\s*[=\[]/.test(initCode), 'FAM_PANEL assignment/lookup left in Init Seats');
  assert(/NOT_PANEL=\['deepseek','qwen','mimo'\]/.test(initCode), 'mimo missing from Init Seats NOT_PANEL');
  assert(/NOT_PANEL\.indexOf\(s\)<0/.test(initCode), 'NOT_PANEL guard missing from Init Seats single_judge');
  assert(/s!=='mimo'/.test(acceptCode), 'mimo guard missing from Accept Build');
  assert(!/['"]glm['"]/.test(resolveCode), 'glm left in Resolve Seats');
  for (const [nm, c] of [['Accept Build', acceptCode], ['Init Seats', initCode], ['Resolve Seats', resolveCode]]) {
    assert(!/\r/.test(c), `CR in ${nm}`);
    assert(!/\b(?:reasoning_effort|thinking_level|budget_tokens|thinkingBudget|thinkingConfig)\b/.test(c), `04.0 key in ${nm}`);
  }
});

console.log(`\nREV20 VERIFY SUMMARY: ${passed} PASS, 0 FAIL (base_mode=${useLiveBase ? 'live_snapshot' : 'revert_fallback'})`);
