const pList = $('Close Batch Primer').all().map(x => ({ json: x.json }));
const normGem = (j, fm) => {
  if (!j || typeof j !== 'object') return { error: { message: 'empty response object' } };
  if (j.error) return j;
  const out = Object.assign({}, j);
  if (!out.model) { if (out.modelVersion) out.model = out.modelVersion; else if (fm) out.model = fm; }
  if ((!Array.isArray(out.choices) || !out.choices.length) && Array.isArray(out.candidates) && out.candidates.length) {
    const c0 = out.candidates[0] || {};
    const ps = (c0.content && Array.isArray(c0.content.parts)) ? c0.content.parts : [];
    const text = ps.filter(p => p && !p.thought).map(p => String(p.text || '')).join('');
    const frRaw = String(c0.finishReason || 'STOP').toUpperCase();
    const fr = frRaw === 'STOP' ? 'stop' : ((frRaw === 'MAX_TOKENS' || frRaw === 'CONTINUATION') ? 'length' : frRaw.toLowerCase());
    out.choices = [{ index: 0, message: { role: 'assistant', content: text }, finish_reason: fr }];
  }
  return out;
};
let rOa = [], rOr = [], rGk = [], rGm = [];
try { if ($('Close Batch Rest Direct openai').isExecuted) rOa = $('Close Batch Rest Direct openai').all().map(x => ({ json: x.json })); } catch (e) { rOa = []; }
try { if ($('Close Batch Rest Call openrouter').isExecuted) rOr = $('Close Batch Rest Call openrouter').all().map(x => ({ json: x.json })); } catch (e) { rOr = []; }
try { if ($('Close Batch Rest Direct grok').isExecuted) rGk = $('Close Batch Rest Direct grok').all().map(x => ({ json: x.json })); } catch (e) { rGk = []; }
try { if ($('Close Batch Rest Direct gemini').isExecuted) rGm = $('Close Batch Rest Direct gemini').all().map(x => ({ json: x.json })); } catch (e) { rGm = []; }
let splitItems = [];
try { if ($('Close Batch Split').isExecuted) splitItems = $('Close Batch Split').all().map(x => x.json); } catch (e) { splitItems = []; }
let restPrep = [];
try { if ($('Close Batch Rest Prep').isExecuted) restPrep = $('Close Batch Rest Prep').all().map(x => x.json).filter(x => x && x.has_rest === true); } catch (e) { restPrep = []; }
let _gmSeq = 0;
const rGmNorm = rGm.map((x, idx) => {
  let rp = null;
  if (restPrep.some(p => p && p.route_idx === 3)) {
    const gList = restPrep.filter(p => p && p.route_idx === 3);
    rp = gList[_gmSeq++];
  } else { rp = restPrep[idx]; }
  return { json: normGem(x && x.json, rp && rp.direct_model) };
});
const multiBranch = ((rOa.length ? 1 : 0) + (rOr.length ? 1 : 0) + (rGk.length ? 1 : 0) + (rGmNorm.length ? 1 : 0)) > 1;
const rRest = rOa.length ? rOa : (rGk.length ? rGk : (rGmNorm.length ? rGmNorm : rOr));
let totalBuild = 0;
try { if ($('Close Group Batch Build').isExecuted) totalBuild = $('Close Group Batch Build').all().map(x => x.json).filter(x => x && x.bt_skip !== true).length; } catch (e) { totalBuild = 0; }
const maxIdx = Math.max(
  totalBuild - 1,
  splitItems.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),
  restPrep.reduce((m, x) => Math.max(m, (x && Number.isInteger(x.idx)) ? x.idx : -1), -1),
  (pList.length + rOa.length + rOr.length + rGk.length + rGmNorm.length) - 1
);
if (maxIdx < 0) return [];
const ordered = new Array(maxIdx + 1).fill(null);
for (let pi = 0; pi < pList.length; pi++) {
  const ti = (splitItems[pi] && Number.isInteger(splitItems[pi].idx)) ? splitItems[pi].idx : pi;
  if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = pList[pi];
}
if (multiBranch) {
  let oaI = 0, orI = 0, gkI = 0, gmI = 0;
  for (let ri = 0; ri < restPrep.length; ri++) {
    const rp = restPrep[ri];
    const ti = (rp && Number.isInteger(rp.idx)) ? rp.idx : (splitItems.length + ri);
    const item = rp && rp.route_idx === 0 ? rOa[oaI++] : (rp && rp.route_idx === 2 ? rGk[gkI++] : (rp && rp.route_idx === 3 ? rGmNorm[gmI++] : rOr[orI++]));
    if (item !== undefined && ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = item;
  }
} else {
  for (let ri = 0; ri < rRest.length; ri++) {
    const ti = (restPrep[ri] && Number.isInteger(restPrep[ri].idx)) ? restPrep[ri].idx : (splitItems.length + ri);
    if (ti >= 0 && ti < ordered.length && ordered[ti] === null) ordered[ti] = rRest[ri];
  }
}
for (let i = 0; i < ordered.length; i++) { if (!ordered[i]) ordered[i] = { json: { error: 'pkgPDS: missing close batch response slot ' + i } }; }
return ordered;