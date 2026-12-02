#!/usr/bin/env node
'use strict';
/**
 * Standalone Offline Verification & Control Suite for REV18-PPJ-CURE-GEMINI.
 * Evaluates BEFORE (live Rev 14) vs AFTER (candidate) real Prepare PPJ Request & Prepare Cure Request
 * inside Node vm, plus standalone revert reconstruction.
 *
 * Strictly offline. Zero git/n8n/Supabase writes.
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

const BASE_PPJ_PATH = path.join(ROOT, 'live_snapshots/wf_ppj_rev14_readback.json');
const BASE_CURE_PATH = path.join(ROOT, 'live_snapshots/wf_cure_rev14_readback.json');
const CAND_PPJ_PATH = path.join(DIR, 'wf_ppj_candidate.json');
const CAND_CURE_PATH = path.join(DIR, 'wf_cure_candidate.json');
const REVERT_PATH = path.join(DIR, 'revert_ppj_cure.json');
const MANIFEST_PATH = path.join(DIR, 'manifest_ppj_cure_gemini.json');
const DIFF_MD_PATH = path.join(DIR, 's1_verbatim_diffs.md');

const sha256 = (s) => crypto.createHash('sha256').update(Buffer.from(String(s), 'utf8')).digest('hex');

const REVERT = JSON.parse(fs.readFileSync(REVERT_PATH, 'utf8'));
const MANIFEST = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
const candPpjWf = C.loadWorkflow(fs.readFileSync(CAND_PPJ_PATH, 'utf8')).wf;
const candCureWf = C.loadWorkflow(fs.readFileSync(CAND_CURE_PATH, 'utf8')).wf;

function reconstructBase(candWf, revSection) {
  const wf = JSON.parse(JSON.stringify(candWf));
  for (const ch of (revSection.nodes || [])) {
    const n = wf.nodes.find((x) => x.name === ch.node);
    assert(n, `Missing candidate node ${ch.node}`);
    assert.strictEqual(sha256(n.parameters.jsCode || ''), ch.cand_sha256, `Cand SHA mismatch for ${ch.node}`);
    assert.strictEqual(sha256(ch.base_jsCode || ''), ch.base_sha256, `Base SHA mismatch for ${ch.node}`);
    n.parameters.jsCode = ch.base_jsCode;
  }
  return wf;
}

const useLive = !FORCE_FALLBACK && fs.existsSync(BASE_PPJ_PATH) && fs.existsSync(BASE_CURE_PATH);
const basePpjWf = useLive ? C.loadWorkflow(fs.readFileSync(BASE_PPJ_PATH, 'utf8')).wf : reconstructBase(candPpjWf, REVERT.ppj);
const baseCureWf = useLive ? C.loadWorkflow(fs.readFileSync(BASE_CURE_PATH, 'utf8')).wf : reconstructBase(candCureWf, REVERT.cure);

function runNodeCode(jsCode, inputArr) {
  const sb = {
    console, Buffer, URL, Date, Math, JSON, Set, Map, RegExp, Array, Object, String, Number, Boolean, Error,
    parseInt, parseFloat, isNaN, isFinite,
    $input: {
      first: () => ({ json: inputArr[0] || {} }),
      all: () => inputArr.map((x) => ({ json: x }))
    }
  };
  return vm.runInNewContext('(function(){\n' + jsCode + '\n})()', sb);
}

let passed = 0;
let failed = 0;
function check(id, desc, cond, detail = '') {
  if (cond) {
    passed++;
    console.log(`  [PASS] ${id}: ${desc}${detail ? ' (' + detail + ')' : ''}`);
  } else {
    failed++;
    console.error(`  [FAIL] ${id}: ${desc} -> ${detail}`);
  }
}

function assertThrows(fn, rx) {
  try {
    fn();
    return false;
  } catch (e) {
    return rx.test(String(e && e.message || e));
  }
}

const basePpjJs = basePpjWf.nodes.find((n) => n.name === 'Prepare PPJ Request').parameters.jsCode;
const candPpjJs = candPpjWf.nodes.find((n) => n.name === 'Prepare PPJ Request').parameters.jsCode;
const baseCureJs = baseCureWf.nodes.find((n) => n.name === 'Prepare Cure Request').parameters.jsCode;
const candCureJs = candCureWf.nodes.find((n) => n.name === 'Prepare Cure Request').parameters.jsCode;

console.log(`Mode: ${FORCE_FALLBACK ? 'FORCED revert_ppj_cure fallback' : (useLive ? 'Live snapshots + revert check' : 'Auto revert fallback')}`);

// T0: Revert & Manifest SHA verification
{
  const revPpj = reconstructBase(candPpjWf, REVERT.ppj);
  const revCure = reconstructBase(candCureWf, REVERT.cure);
  if (useLive) {
    check('T0-REVERT-EXACT', 'revert_ppj_cure reconstructs both base workflows identically to live Rev 14',
      JSON.stringify(revPpj) === JSON.stringify(basePpjWf) &&
      JSON.stringify(revCure) === JSON.stringify(baseCureWf));
  }
  check('T0-SHA-CHECK', 'Manifest jsCode sha256 matches live candidate nodes cleanly',
    sha256(candPpjJs) === MANIFEST.ppj.cand_jsCode_sha256 &&
    sha256(basePpjJs) === MANIFEST.ppj.base_jsCode_sha256 &&
    sha256(candCureJs) === MANIFEST.cure.cand_jsCode_sha256 &&
    sha256(baseCureJs) === MANIFEST.cure.base_jsCode_sha256);
}

// T1: PPJ Gemini-form requests (google/gemini-4-hydrogen, google/gemini-3.8-flash) — BEFORE fails, AFTER succeeds
for (const [tag, prov, apiModel, directModel, seat] of [
  ['PPJ-GEMINI-HYDROGEN', 'gemini', 'google/gemini-4-hydrogen', 'gemini-4-hydrogen', 'hydrogen'],
  ['PPJ-GOOGLE-ALIAS', 'google', 'google/gemini-4-hydrogen', 'gemini-4-hydrogen', 'hydrogen'],
  ['PPJ-GEMINI-FLASH', 'gemini', 'google/gemini-3.8-flash', 'gemini-3.8-flash', 'flash']
]) {
  const payload = {
    body: {
      ppj_slot: 1,
      ppj_provider: prov,
      seat,
      api_model: apiModel,
      run_token: 'ODV1-44365-5dbo0yss',
      conv_id: 'odv1-44365',
      ppj_nonce: 'ppj-44365-test',
      cache_key: 'ODV1-44365-5dbo0yss:judge:' + seat,
      body: {
        systemInstruction: { parts: [{ text: 'You are a judge.' }] },
        contents: [{ role: 'user', parts: [{ text: 'DEBATE TRANSCRIPT\n\n[CR1] sample' }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 16000, thinkingConfig: { thinkingBudget: 1024 } }
      }
    }
  };
  const beforeFails = assertThrows(() => runNodeCode(basePpjJs, [payload]), /FAIL-CLOSED \(REV13\): missing model for fam "gemini"/);
  const afterOut = runNodeCode(candPpjJs, [payload])[0].json;
  const geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' + String(afterOut.model || '').replace(/^models\//, '') + ':generateContent';
  check('T1-' + tag, `BEFORE throws FAIL-CLOSED; AFTER routes Gemini (${apiModel} -> ${directModel}) cleanly with 04.0 stripped`,
    beforeFails &&
    afterOut.fam === 'gemini' &&
    afterOut.route_idx === 2 &&
    afterOut.model === directModel &&
    geminiUrl === `https://generativelanguage.googleapis.com/v1beta/models/${directModel}:generateContent` &&
    Array.isArray(afterOut.req_body.contents) &&
    afterOut.req_body.systemInstruction &&
    afterOut.req_body.generationConfig &&
    !('thinkingConfig' in afterOut.req_body.generationConfig) &&
    !('model' in afterOut.req_body),
    `url=${geminiUrl}`);
}

// T2: PPJ OpenAI & Anthropic messages-form — verify q.body.model strictly takes precedence & caching fields intact
{
  const openaiIn = {
    body: {
      ppj_slot: 2,
      ppj_provider: 'openai',
      seat: 'sol62',
      api_model: 'openai/should-not-override-body-model',
      run_token: 'ODV1-44365-5dbo0yss',
      conv_id: 'odv1-44365',
      ppj_nonce: 'ppj-44365-test',
      body: {
        model: 'openai/gpt-6.2-sol',
        messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'usr' }],
        max_tokens: 16000,
        temperature: 0
      }
    }
  };
  const anthIn = {
    body: {
      ppj_slot: 3,
      ppj_provider: 'anthropic',
      seat: 'opus',
      api_model: 'anthropic/should-not-override',
      run_token: 'ODV1-44365-5dbo0yss',
      conv_id: 'odv1-44365',
      ppj_nonce: 'ppj-44365-test',
      body: {
        model: 'anthropic/claude-opus-4.5',
        messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'usr' }],
        max_tokens: 16000
      }
    }
  };
  const oBase = runNodeCode(basePpjJs, [openaiIn])[0].json;
  const oCand = runNodeCode(candPpjJs, [openaiIn])[0].json;
  const aBase = runNodeCode(basePpjJs, [anthIn])[0].json;
  const aCand = runNodeCode(candPpjJs, [anthIn])[0].json;
  check('T2-PPJ-PRECEDENCE', 'PPJ preserves body.model precedence + caching headers identically for OpenAI & Anthropic',
    JSON.stringify(oBase) === JSON.stringify(oCand) &&
    JSON.stringify(aBase) === JSON.stringify(aCand) &&
    oCand.model === 'gpt-6.2-sol' &&
    oCand.req_body.prompt_cache_key === 'ODV1-44365-5dbo0yss:judge:sol62' &&
    aCand.model === 'claude-opus-4-5' &&
    aCand.req_body.system[0].cache_control.ttl === '1h');
}

// T3: PPJ Empty-model fail-closed check (both body.model and api_model empty/missing)
{
  const mkEmpty = (apiVal, bodyModelVal) => ({
    body: {
      ppj_slot: 1,
      ppj_provider: 'gemini',
      seat: 'hydrogen',
      api_model: apiVal,
      conv_id: 'odv1-44365',
      body: {
        ...(bodyModelVal !== undefined ? { model: bodyModelVal } : {}),
        contents: [{ role: 'user', parts: [{ text: 'hi' }] }]
      }
    }
  });
  const throwsAll = [
    mkEmpty(undefined, undefined),
    mkEmpty('', ''),
    mkEmpty('   ', '   '),
    mkEmpty(null, null)
  ].every((inp) => assertThrows(() => runNodeCode(candPpjJs, [inp]), /FAIL-CLOSED \(REV13\): missing model for fam "gemini"/));
  check('T3-PPJ-FAILCLOSED', 'PPJ still fails closed cleanly when both q.body.model and q.api_model are empty/missing', throwsAll);
}

// T4: Cure Call Gemini-form across ALL real caller shapes (Panel Cure, Alternate Cure, Single Judge, FUM wrapper, api_model fallbacks)
for (const [tag, rawInput, expectedModel] of [
  [
    'CURE-PANEL-REAL-SHAPE',
    {
      route: 2,
      parent_exec: '44365',
      body: {
        systemInstruction: { parts: [{ text: 'sys' }] },
        contents: [
          { role: 'user', parts: [{ text: 'DEBATE TRANSCRIPT' }] },
          { role: 'model', parts: [{ text: 'answer' }] },
          { role: 'user', parts: [{ text: 'cure ask' }] }
        ],
        generationConfig: { temperature: 0, maxOutputTokens: 16000 }
      },
      item: {
        run_token: 'ODV1-44365-5dbo0yss',
        cure: { who: 'panel', idx: 0, seat: 'hydrogen', fam: 'gemini', jidx: 2, model: 'google/gemini-4-hydrogen' }
      }
    },
    'gemini-4-hydrogen'
  ],
  [
    'CURE-ALT-REAL-SHAPE',
    {
      route: 2,
      parent_exec: '44365',
      body: {
        contents: [{ role: 'user', parts: [{ text: 'alt cure' }] }],
        generationConfig: { temperature: 0, maxOutputTokens: 8192 }
      },
      item: {
        run_token: 'ODV1-44365-5dbo0yss',
        cure: { who: 'alternate', idx: 0, seat: 'flash', fam: 'gemini', jidx: 2, model: 'google/gemini-3.8-flash' }
      }
    },
    'gemini-3.8-flash'
  ],
  [
    'CURE-SINGLE-REAL-SHAPE',
    {
      route: 2,
      parent_exec: '44365',
      body: {
        contents: [{ role: 'user', parts: [{ text: 'sj cure' }] }],
        generationConfig: { maxOutputTokens: 16000 }
      },
      item: {
        cure: { who: 'single', seat: 'google/gemini-4-hydrogen', fam: 'gemini', jidx: 2, model: 'google/gemini-4-hydrogen' }
      }
    },
    'gemini-4-hydrogen'
  ],
  [
    'CURE-FUM-WITH-CURE-ITEM',
    {
      route: 2,
      parent_exec: '44365',
      body: {
        contents: [{ role: 'user', parts: [{ text: 'fum ask' }] }]
      },
      item: {
        fum: { asked: ['NO LINE'], items: [], others: [], first: {}, body: {} },
        cure: { who: 'panel', seat: 'hydrogen', fam: 'gemini', jidx: 2, model: 'google/gemini-4-hydrogen' }
      }
    },
    'gemini-4-hydrogen'
  ],
  [
    'CURE-RAW-API-MODEL-FALLBACK',
    {
      route: 2,
      parent_exec: '44365',
      api_model: 'google/gemini-4-hydrogen',
      body: { contents: [{ role: 'user', parts: [{ text: 'raw api_model' }] }] },
      item: { cure: { seat: 'hydrogen' } }
    },
    'gemini-4-hydrogen'
  ],
  [
    'CURE-OBJECT-API-MODEL-FALLBACK',
    {
      route: 2,
      parent_exec: '44365',
      body: { contents: [{ role: 'user', parts: [{ text: 'cureObj api_model' }] }] },
      item: { cure: { seat: 'flash', api_model: 'google/gemini-3.8-flash' } }
    },
    'gemini-3.8-flash'
  ],
  [
    'CURE-ITEM-API-MODEL-FALLBACK',
    {
      route: 2,
      parent_exec: '44365',
      body: { contents: [{ role: 'user', parts: [{ text: 'itemObj api_model' }] }] },
      item: { run_token: 'ODV1-44365-5dbo0yss', api_model: 'google/gemini-4-hydrogen', seat: 'hydrogen' }
    },
    'gemini-4-hydrogen'
  ]
]) {
  const beforeFails = assertThrows(() => runNodeCode(baseCureJs, [rawInput]), /FAIL-CLOSED \(REV13\): missing model for fam "gemini"/);
  const afterOut = runNodeCode(candCureJs, [rawInput])[0].json;
  const geminiUrl = 'https://generativelanguage.googleapis.com/v1beta/models/' + String(afterOut.model || '').replace(/^models\//, '') + ':generateContent';
  check('T4-' + tag, `Cure BEFORE throws FAIL-CLOSED; AFTER resolves ${expectedModel}`,
    beforeFails &&
    afterOut.fam === 'gemini' &&
    afterOut.route_idx === 2 &&
    afterOut.model === expectedModel &&
    geminiUrl === `https://generativelanguage.googleapis.com/v1beta/models/${expectedModel}:generateContent` &&
    Array.isArray(afterOut.req_body.contents) &&
    !('model' in afterOut.req_body),
    `model=${afterOut.model}`);
}

// T5: Cure OpenAI & Anthropic messages-form precedence + skip route (route=6)
{
  const cureOpenAI = {
    route: 1,
    parent_exec: '44365',
    body: {
      model: 'openai/gpt-6.2-sol',
      messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'cure' }],
      max_tokens: 16000,
      temperature: 0
    },
    item: {
      run_token: 'ODV1-44365-5dbo0yss',
      cure: { seat: 'sol62', model: 'openai/should-not-override-body-model' }
    }
  };
  const cureAnth = {
    route: 7,
    parent_exec: '44365',
    body: {
      model: 'anthropic/claude-opus-4.5',
      messages: [{ role: 'system', content: 'sys' }, { role: 'user', content: 'cure' }],
      max_tokens: 16000
    },
    item: {
      run_token: 'ODV1-44365-5dbo0yss',
      cure: { seat: 'opus', model: 'anthropic/should-not-override' }
    }
  };
  const cureSkip = { route: 6, parent_exec: '44365', item: { cure: { skip: 'none' } } };

  const cOBase = runNodeCode(baseCureJs, [cureOpenAI])[0].json;
  const cOCand = runNodeCode(candCureJs, [cureOpenAI])[0].json;
  const cABase = runNodeCode(baseCureJs, [cureAnth])[0].json;
  const cACand = runNodeCode(candCureJs, [cureAnth])[0].json;
  const cSkipBase = runNodeCode(baseCureJs, [cureSkip])[0].json;
  const cSkipCand = runNodeCode(candCureJs, [cureSkip])[0].json;

  check('T5-CURE-PRECEDENCE-AND-SKIP', 'Cure preserves body.model precedence for OpenAI/Anthropic + route=6 skip parity',
    JSON.stringify(cOBase) === JSON.stringify(cOCand) &&
    JSON.stringify(cABase) === JSON.stringify(cACand) &&
    JSON.stringify(cSkipBase) === JSON.stringify(cSkipCand) &&
    cOCand.model === 'gpt-6.2-sol' &&
    cOCand.req_body.prompt_cache_key === 'ODV1-44365-5dbo0yss:judge:sol62' &&
    cACand.model === 'claude-opus-4-5');
}

// T6: Cure Empty-model fail-closed check
{
  const mkEmpty = (extra = {}) => ({
    route: 2,
    parent_exec: '44365',
    body: { contents: [{ role: 'user', parts: [{ text: 'hi' }] }] },
    item: {},
    ...extra
  });
  const throwsAll = [
    mkEmpty(),
    mkEmpty({ api_model: '', model: '', item: { cure: { model: '', api_model: '' }, api_model: '', model: '' } }),
    mkEmpty({ api_model: '   ', item: { cure: { model: null } } })
  ].every((inp) => assertThrows(() => runNodeCode(candCureJs, [inp]), /FAIL-CLOSED \(REV13\): missing model for fam "gemini"/));
  check('T6-CURE-FAILCLOSED', 'Cure still fails closed cleanly when body.model and all fallback fields are empty/missing', throwsAll);
}

// T7: Hygiene check on patched nodes & generated diffs
{
  const diffTxt = fs.readFileSync(DIFF_MD_PATH, 'utf8');
  const clean = !/\r/.test(candPpjJs) && !/\r/.test(candCureJs) && !/\u2014/.test(diffTxt);
  check('T7-HYGIENE', '0 CR line endings in candidate JS and 0 em dashes in diffs', clean);
}

console.log(`\nSUMMARY: ${passed} PASS, ${failed} FAIL`);
if (failed > 0) process.exit(1);
