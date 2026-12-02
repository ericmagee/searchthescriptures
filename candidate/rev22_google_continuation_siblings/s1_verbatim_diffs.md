# Revision 22A-Siblings (`REV22A-GOOGLE-CONTINUATION-SIBLINGS`) Verbatim Diffs (`s1_verbatim_diffs`)

- **Base Early Alternate (Rev 14):** `live_snapshots/wf_early_alt_rev14_readback.json` (`id=SX4ZWtgHNs96uBOo`, `versionId=01e255d9-a31e-4436-878d-50dae589d214`, `nodes=15`, `canon_md5=ecfdd01afa668234b6e224c44a6df160`, `canon_bytes=20053`)
- **Candidate Early Alternate (Rev 22A):** `candidate/rev22_google_continuation_siblings/wf_early_alt_rev22a_candidate.json` (`nodes=18`, `canon_md5=a46eea17d106cc87bc1d825d2606f950`, `canon_bytes=29474`)
- **Base ODV1 Cure Call (Rev 19):** `live_snapshots/wf_cure_rev19_readback.json` (`id=c7366RPLb8vdMQg6`, `versionId=7d539a8e-e74c-49a7-abf0-1f0ff2fe2cdd`, `nodes=15`, `canon_md5=6acc8545027f02374701ba4c009b1074`, `canon_bytes=19522`)
- **Candidate ODV1 Cure Call (Rev 22A):** `candidate/rev22_google_continuation_siblings/wf_cure_rev22a_candidate.json` (`nodes=18`, `canon_md5=9663d0c965e8ad2a20ad1cf1d71331ea`, `canon_bytes=28943`)

## 1. Graph Topology Change (4-Workflow Parity with PPJ & Direct LLM Call)

```diff
- Route[2] -> Early Alt Call gemini / Cure Call gemini -> Normalize Early Alt Response / Normalize Cure Response
+ Route[2] -> Gemini Hop Prep -> Early Alt Call gemini / Cure Call gemini -> Gemini Hop Collect -> Gemini Continue? (IF v2.2)
+   Gemini Continue? [true:  Boolean($json._gem_continue) && $runIndex < 4] -> Gemini Hop Prep
+   Gemini Continue? [false] -> Normalize Early Alt Response / Normalize Cure Response
```

- Loop limits (`MAX_HOPS = 4`, `MAX_OUT_TOKENS = 262144` generated `candidatesTokenCount + thoughtsTokenCount`) and `Gemini Hop Prep` / `Gemini Hop Collect` code are 100% byte-identical across all 4 Google-calling sub-workflows (`Panel Judge Call`, `Direct LLM Call`, `WALL-2024 Early Alternate`, `ODV1 Cure Call`).

## 2. Shared Added Nodes (`Gemini Hop Prep` & `Gemini Hop Collect`)

- **`Gemini Hop Prep` jsCode sha256 (4-workflow identical):** `d4d4d627075a88db4d77f78d39a8b0dbc5a6fd139a1d69bcb9639ba18f126283`
- **`Gemini Hop Collect` jsCode sha256 (4-workflow identical):** `6d54b264363a64c622bc7c7bd410af6f6094a77e0012df1dff1b01ed4b5c5f4b`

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

## 3. Verbatim Diffs in `Normalize Early Alt Response` and `Normalize Cure Response`

```diff
--- a/WALL-2024 Early Alternate :: Normalize Early Alt Response
+++ b/WALL-2024 Early Alternate :: Normalize Early Alt Response
-      const fr = frRaw === 'STOP' ? 'stop' : (frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase());
+      const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());
-  const out = normalizeEnvelope((it && it.json) || {}, req && req.model);
+  const rawIt = Object.assign({}, (it && it.json) || {});
+  delete rawIt._gem_continue;
+  const out = normalizeEnvelope(rawIt, req && req.model);
--- a/ODV1 Cure Call :: Normalize Cure Response
+++ b/ODV1 Cure Call :: Normalize Cure Response
-      const fr = frRaw === 'STOP' ? 'stop' : (frRaw === 'MAX_TOKENS' ? 'length' : frRaw.toLowerCase());
+      const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());
-  return { json: normalizeEnvelope((it && it.json) || {}, req && req.model) };
+  const rawIt = Object.assign({}, (it && it.json) || {});
+  delete rawIt._gem_continue;
+  return { json: normalizeEnvelope(rawIt, req && req.model) };
```

- **Early Alternate `Normalize Early Alt Response` jsCode sha256:** `3d6409a2048e7c87c53a2a05cfc692957287a29a905afa61a21126d47ce0ae2e` -> `3bb98d088165ce9b3cf5be57afec2157f8a913b51e601fa51bb593eef80525ad`
- **Cure Call `Normalize Cure Response` jsCode sha256:** `e7f137c35c102763926c9c0d25f632a23003a893850a66ebfd128a1118a68834` -> `a771a330727d8dbd0124ae4143c9b00a5e5aadda3aab1dba9b6456339c8df7be`
- Preserves `if (req && req.__early) out.__early = req.__early;` in `Normalize Early Alt Response` via `prepList[i]` fallback per `#747`.
