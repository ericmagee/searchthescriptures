# Revision 22A (`REV22A-GOOGLE-CONTINUATION`) Verbatim Diffs (`s1_verbatim_diffs`)

- **Base PPJ (Rev 21):** `candidate/rev21_44407_fixes/wf_ppj_rev21_candidate.json` (`id=Y1VIsNB6KBrs1znP`, `versionId=05a88e36-e890-4e18-9067-1507327cdf8d`, `nodes=15`, `canon_md5=d176980f3cf01d8932034a776641b02e`)
- **Candidate PPJ (Rev 22A):** `candidate/rev22_google_continuation/wf_ppj_rev22a_candidate.json` (`nodes=18`, `canon_md5=103f5cf94e0656d5dc7393ce4ddc01d3`, `canon_bytes=29203`)
- **Base Direct LLM Call (Rev 21):** `candidate/rev21_44407_fixes/wf_direct_rev21_candidate.json` (`id=4mskYC013vUJARaE`, `versionId=64ae7660-a6c4-4158-874c-0900803ba2ba`, `nodes=13`, `canon_md5=823a67782892c4538810e7b16c2ac104`)
- **Candidate Direct LLM Call (Rev 22A):** `candidate/rev22_google_continuation/wf_direct_rev22a_candidate.json` (`nodes=16`, `canon_md5=9204472524a7f0f9c5dd848b18a7bd73`, `canon_bytes=27661`)
- **Companion SQL:** `candidate/rev22_google_continuation/sql_neon_max_tokens_131072.sql` (OFFLINE ONLY; NOT executed live)

## 1. Graph Topology Change (Identical Loop Subgraph in Both PPJ & Direct LLM Call)

```diff
- Route[2] -> Call gemini -> Wrap / Normalize Direct Response
+ Route[2] -> Gemini Hop Prep -> Call gemini -> Gemini Hop Collect -> Gemini Continue? (IF v2.2)
+   Gemini Continue? [true:  Boolean($json._gem_continue) && $runIndex < 4] -> Gemini Hop Prep
+   Gemini Continue? [false] -> Wrap / Normalize Direct Response
```

- Loop constants in `Gemini Hop Collect`: `MAX_HOPS = 4`, `MAX_OUT_TOKENS = 262144` (`candidatesTokenCount + thoughtsTokenCount`).
- Continuation request protocol (`generativelanguage.googleapis.com/v1beta`): resends exact initial `req_body` (`contents`, `systemInstruction`, `generationConfig`, zero `04.0` reasoning keys) with top-level `continuationToken` set to `candidates[0].continuationToken` (never appends partial text to `contents`).

## 2. Added Node `Gemini Hop Prep` (`n8n-nodes-base.code` v2)

- **jsCode sha256 (identical in PPJ & Direct):** `d4d4d627075a88db4d77f78d39a8b0dbc5a6fd139a1d69bcb9639ba18f126283`

```javascript
const rawIn = $input.all();
const items = rawIn.map((it) => (it && it.json) || {});
if (!items.length) return [];
if (items[0]._gem_loop === true && items[0]._gem_slotState) {
  return rawIn.map((it, idx) => ({
    json: (it && it.json) || {},
    pairedItem: (it && it.pairedItem !== undefined) ? it.pairedItem : { item: idx }
  }));
}
const slots = items.map((it, idx) => ({
  idx,
  baseModel: it.model || (it.req_body && it.req_body.model) || '',
  baseReqBody: it.req_body,
  hops: 0,
  textParts: [],
  lastGoodModel: null,
  lastGoodModelVersion: null,
  lastGoodResponseId: null,
  promptTokenCount: 0,
  candidatesTokenCount: 0,
  thoughtsTokenCount: 0,
  cachedContentTokenCount: 0,
  totalTokenCount: 0,
  hasCached: false,
  hasThoughts: false,
  hasUsage: false,
  serviceTier: null,
  costSum: 0,
  hasCost: false,
  done: false,
  result: null
}));
return rawIn.map((it, idx) => ({
  json: {
    model: slots[idx].baseModel,
    req_body: (it && it.json && it.json.req_body),
    _gem_loop: true,
    _gem_orig_idx: idx,
    _gem_slotState: idx === 0 ? slots : null
  },
  pairedItem: (it && it.pairedItem !== undefined) ? it.pairedItem : { item: idx }
}));
```

## 3. Added Node `Gemini Hop Collect` (`n8n-nodes-base.code` v2)

- **jsCode sha256 (identical in PPJ & Direct):** `6d54b264363a64c622bc7c7bd410af6f6094a77e0012df1dff1b01ed4b5c5f4b`

```javascript
const MAX_HOPS = 4;
const MAX_OUT_TOKENS = 262144;

const runIdx = typeof $runIndex === 'number' ? $runIndex : 0;
let prepItems = [];
try {
  prepItems = $('Gemini Hop Prep').all(0, runIdx).map((it) => (it && it.json) || {});
} catch (e) {
  prepItems = $('Gemini Hop Prep').all().map((it) => (it && it.json) || {});
}
const resps = $input.all().map((it) => (it && it.json) || {});
const holder = prepItems.find((p) => Array.isArray(p && p._gem_slotState)) || {};
const slots = JSON.parse(JSON.stringify(holder._gem_slotState || []));

if (!slots.length) {
  return resps.map((r, idx) => ({ json: Object.assign({}, r, { _gem_continue: false }), pairedItem: { item: idx } }));
}

const buildUsage = (s) => {
  const accUsage = {
    promptTokenCount: s.promptTokenCount,
    candidatesTokenCount: s.candidatesTokenCount,
    totalTokenCount: s.totalTokenCount || (s.promptTokenCount + s.candidatesTokenCount + s.thoughtsTokenCount)
  };
  if (s.hasThoughts) accUsage.thoughtsTokenCount = s.thoughtsTokenCount;
  if (s.hasCached) accUsage.cachedContentTokenCount = s.cachedContentTokenCount;
  if (s.serviceTier) accUsage.serviceTier = s.serviceTier;
  return accUsage;
};

for (let i = 0; i < resps.length; i++) {
  const resp = resps[i] || {};
  const prep = prepItems[i] || {};
  const slotIdx = typeof prep._gem_orig_idx === 'number' ? prep._gem_orig_idx : i;
  const s = slots[slotIdx];
  if (!s) continue;

  s.hops += 1;

  const um = resp.usageMetadata && typeof resp.usageMetadata === 'object' ? resp.usageMetadata : null;
  if (um) {
    s.promptTokenCount += Number(um.promptTokenCount) || 0;
    s.candidatesTokenCount += Number(um.candidatesTokenCount) || 0;
    if (um.thoughtsTokenCount != null) {
      s.thoughtsTokenCount += Number(um.thoughtsTokenCount) || 0;
      s.hasThoughts = true;
    }
    if (um.cachedContentTokenCount != null) {
      s.cachedContentTokenCount += Number(um.cachedContentTokenCount) || 0;
      s.hasCached = true;
    }
    s.totalTokenCount += Number(um.totalTokenCount) || ((Number(um.promptTokenCount) || 0) + (Number(um.candidatesTokenCount) || 0) + (Number(um.thoughtsTokenCount) || 0));
    if (um.serviceTier) s.serviceTier = um.serviceTier;
    s.hasUsage = true;
  }

  if (resp.cost_usd != null && resp.cost_usd !== '' && Number.isFinite(Number(resp.cost_usd))) {
    s.costSum += Number(resp.cost_usd);
    s.hasCost = true;
  }

  if (resp.error) {
    const combinedErrText = s.textParts.join('');
    const rawErr = resp.error;
    const errMsg = typeof rawErr === 'string'
      ? rawErr
      : String((rawErr && (rawErr.message || rawErr.description || rawErr.status || rawErr.statusCode || rawErr.code)) || JSON.stringify(rawErr));
    const errCode = rawErr && typeof rawErr === 'object' ? (rawErr.statusCode || rawErr.status || rawErr.code || null) : null;
    const shortHopErr = (((errCode && !errMsg.includes(String(errCode))) ? (String(errCode) + ': ') : '') + errMsg).slice(0, 200);
    if (s.hops > 1 || combinedErrText.length > 0) {
      const cutOut = {
        candidates: [{
          content: { role: 'model', parts: [{ text: combinedErrText }] },
          finishReason: 'MAX_TOKENS',
          index: 0
        }],
        long_decode: {
          hops: s.hops,
          hop_cap: MAX_HOPS,
          token_cap: MAX_OUT_TOKENS,
          truncated_by_hop_cap: false,
          truncated_by_token_cap: false,
          truncated_by_hop_error: true,
          error_on_hop: s.hops,
          partial_text_len: combinedErrText.length,
          hop_error: shortHopErr,
          final_finish_reason: 'MAX_TOKENS'
        }
      };
      if (s.lastGoodModel) cutOut.model = s.lastGoodModel;
      else if (s.baseModel) cutOut.model = s.baseModel;
      if (s.lastGoodModelVersion) cutOut.modelVersion = s.lastGoodModelVersion;
      if (s.lastGoodResponseId) cutOut.responseId = s.lastGoodResponseId;
      if (s.hasUsage) cutOut.usageMetadata = buildUsage(s);
      if (s.hasCost) cutOut.cost_usd = Number(s.costSum.toFixed(10));
      s.done = true;
      s.baseReqBody = null;
      s.pendingToken = null;
      s.result = cutOut;
      continue;
    }
    const errOut = Object.assign({}, resp);
    if (s.hasUsage) errOut.usageMetadata = buildUsage(s);
    if (s.hasCost) errOut.cost_usd = Number(s.costSum.toFixed(10));
    if (!errOut.model && s.baseModel) errOut.model = s.baseModel;
    s.done = true;
    s.baseReqBody = null;
    s.pendingToken = null;
    s.result = errOut;
    continue;
  }

  if (resp.model) s.lastGoodModel = resp.model;
  if (resp.modelVersion) s.lastGoodModelVersion = resp.modelVersion;
  if (resp.responseId) s.lastGoodResponseId = resp.responseId;

  const cands = Array.isArray(resp.candidates) ? resp.candidates : [];
  const c0 = cands[0] || null;
  const parts = c0 && c0.content && Array.isArray(c0.content.parts) ? c0.content.parts : [];
  const visibleHopText = parts
    .filter((p) => p && !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('');
  if (visibleHopText) s.textParts.push(visibleHopText);

  const frRaw = c0 && c0.finishReason != null ? String(c0.finishReason).toUpperCase() : '';
  const tok = c0 && typeof c0.continuationToken === 'string' ? c0.continuationToken : '';
  const accOutTokens = s.candidatesTokenCount + s.thoughtsTokenCount;

  const wantsContinue = frRaw === 'CONTINUATION' && tok.length > 0;
  const hitHopCap = wantsContinue && s.hops >= MAX_HOPS;
  const hitTokenCap = wantsContinue && accOutTokens >= MAX_OUT_TOKENS;

  if (wantsContinue && !hitHopCap && !hitTokenCap) {
    s.pendingToken = tok;
    continue;
  }

  const merged = Object.assign({}, resp);
  delete merged.continuationToken;
  const combinedText = s.textParts.join('');
  if (cands.length) {
    const finalCand = Object.assign({}, c0, {
      content: Object.assign({}, (c0 && c0.content) || { role: 'model' }, {
        parts: [{ text: combinedText }]
      }),
      finishReason: (c0 && c0.finishReason) || 'STOP'
    });
    delete finalCand.continuationToken;
    merged.candidates = [finalCand].concat(cands.slice(1));
  }
  if (s.hasUsage) merged.usageMetadata = buildUsage(s);
  if (s.hasCost) merged.cost_usd = Number(s.costSum.toFixed(10));
  if (!merged.model && !merged.modelVersion && s.baseModel) merged.model = s.baseModel;
  if (s.hops > 1 || hitHopCap || hitTokenCap) {
    merged.long_decode = {
      hops: s.hops,
      hop_cap: MAX_HOPS,
      token_cap: MAX_OUT_TOKENS,
      truncated_by_hop_cap: Boolean(hitHopCap),
      truncated_by_token_cap: Boolean(hitTokenCap),
      final_finish_reason: frRaw || 'STOP'
    };
  }
  s.done = true;
  s.baseReqBody = null;
  s.pendingToken = null;
  s.result = merged;
}

const pending = slots.filter((s) => !s.done);
if (pending.length) {
  return pending.map((s, k) => {
    const nextReq = JSON.parse(JSON.stringify(s.baseReqBody || {}));
    nextReq.continuationToken = s.pendingToken;
    return {
      json: {
        model: s.baseModel,
        req_body: nextReq,
        _gem_loop: true,
        _gem_continue: true,
        _gem_orig_idx: s.idx,
        _gem_slotState: k === 0 ? slots : null
      },
      pairedItem: { item: k }
    };
  });
}

return slots.map((s, idx) => ({
  json: Object.assign({}, s.result || { error: { message: 'Gemini continuation loop exited cleanly without result' } }, {
    _gem_continue: false
  }),
  pairedItem: { item: typeof s.idx === 'number' ? s.idx : idx }
}));
```

## 4. Cleanup Edit in `Wrap` (PPJ) and `Normalize Direct Response` (Direct)

```diff
--- a/Panel Judge Call :: Wrap
+++ b/Panel Judge Call :: Wrap
-const j = $json || {};
+const j = Object.assign({}, $json || {});
+delete j._gem_continue;
--- a/Direct LLM Call :: Normalize Direct Response
+++ b/Direct LLM Call :: Normalize Direct Response
-  return { json: normalizeEnvelope((it && it.json) || {}, req && req.model) };
+  const rawIt = Object.assign({}, (it && it.json) || {});
+  delete rawIt._gem_continue;
+  return { json: normalizeEnvelope(rawIt, req && req.model) };
```

- **PPJ `Wrap` jsCode sha256:** `b9cf370e4946f141429a7de6776150d96ffc19853811575d9fbe84f6f2c9daa3` -> `c7ede1770b0573a5f1e322206a24c482ceffb4123d8f0af690b5c6a25f832a63`
- **Direct `Normalize Direct Response` jsCode sha256:** `aa496c156877bacb1fa95ae420a5eb1ffd6cf44483e11bd3b6dcb5541997fde4` -> `86edc5d45e33f22f3fb3e5fac3f752dadbbae3b559c6c6d1d2d7628a0d194c51`

## 5. Offline Companion SQL (`sql_neon_max_tokens_131072.sql`)

```sql
-- REVISION 22A (REV22A-GOOGLE-CONTINUATION) Companion Database Update
-- STAGED LOCAL SQL ONLY - ZERO LIVE EXECUTION UNTIL GRADER PASS AND OPERATOR APPROVAL.
-- Raises model_config.max_tokens for seat 'neon' from 64000 to 131072 so Google Gemini 4 Neon
-- runs with a 131072 budget alongside hydrogen and triggers Google long-decode continuationToken cleanly.
-- Leaves reasoning/thinking settings untouched (engine_manual 04.0 NO REASONING FIELD).

BEGIN;

SET LOCAL truth.session_id = 'Anti_Neon_C1';

-- Prior-state assertion (operational_doc v151 §30 fail-closed)
DO $$
DECLARE v_mc record;
BEGIN
  SELECT seat, active, role, family, provider, api_model, max_tokens
    INTO v_mc
    FROM public.model_config
   WHERE seat = 'neon';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'REV22A SQL abort: model_config row for seat neon not found';
  END IF;
  IF v_mc.max_tokens IS DISTINCT FROM 64000 THEN
    RAISE EXCEPTION 'REV22A SQL abort: expected model_config.neon.max_tokens = 64000, got %', v_mc.max_tokens;
  END IF;
  IF NOT v_mc.active OR v_mc.role <> 'engine' OR lower(btrim(coalesce(v_mc.family, ''))) <> 'google' THEN
    RAISE EXCEPTION 'REV22A SQL abort: unexpected neon row state active=% role=% family=%',
      v_mc.active, v_mc.role, v_mc.family;
  END IF;
END $$;

UPDATE public.model_config
   SET max_tokens = 131072,
       updated_at = now()
 WHERE seat = 'neon'
   AND max_tokens = 64000;

-- Post-update assertion (fail-closed)
DO $$
DECLARE v_mt int;
BEGIN
  SELECT max_tokens
    INTO v_mt
    FROM public.model_config
   WHERE seat = 'neon';

  IF v_mt IS DISTINCT FROM 131072 THEN
    RAISE EXCEPTION 'REV22A SQL post-check failed: expected model_config.neon.max_tokens = 131072, got %', v_mt;
  END IF;
END $$;

COMMIT;
```
