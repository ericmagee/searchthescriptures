#!/usr/bin/env python3
"""
Offline builder for the Conclusion Embeddings Generator (2nMpfmI6IBTGw8Sf) fix.
Reads live_snapshots/wf_embeddings_live.json (versionId 8fa8e82c-34fa-424b-b0cd-13c98f5adfc4),
modifies ONLY 3 nodes (Sights Batch 50, Collect Sight Batch, Build Sight Updates) with
0 new nodes, 0 connection changes, 0 credential changes, and 0 Embed Conclusions changes.
"""

import copy
import difflib
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
LIVE_PATH = ROOT / "live_snapshots" / "wf_embeddings_live.json"
OUT_DIR = ROOT / "candidate" / "embeddings_fix"

COLLECT_SIGHT_BATCH_JS = r"""const items = $input.all();
if (!items.length) return [];

const SAFE_SINGLE_TOK = 7600;
const CHUNK_MAX_TOK = 6000;

function estTokens(str) {
  const s = String(str || '');
  if (!s.length) return 0;
  let tok = 0;
  let i = 0;
  const n = s.length;
  while (i < n) {
    const c = s.charCodeAt(i);
    if ((c >= 65 && c <= 90) || (c >= 97 && c <= 122)) {
      let j = i + 1;
      while (j < n) {
        const d = s.charCodeAt(j);
        if ((d >= 65 && d <= 90) || (d >= 97 && d <= 122)) j++;
        else break;
      }
      tok += Math.max(1, Math.ceil((j - i) / 4.6));
      i = j;
    } else if (c >= 48 && c <= 57) {
      let j = i + 1;
      while (j < n && j - i < 3) {
        const d = s.charCodeAt(j);
        if (d >= 48 && d <= 57) j++;
        else break;
      }
      tok += 1.05;
      i = j;
    } else if (c === 32 || c === 9 || c === 10 || c === 13) {
      let j = i + 1;
      while (j < n) {
        const d = s.charCodeAt(j);
        if (d === 32 || d === 9 || d === 10 || d === 13) j++;
        else break;
      }
      const runLen = j - i;
      if (runLen > 1) tok += (runLen - 1) * 0.55;
      else if (c === 10 || c === 13) tok += 0.55;
      i = j;
    } else if (c > 127) {
      tok += 1.65;
      i += 1;
    } else {
      tok += 1.05;
      i += 1;
    }
  }
  return Math.ceil(tok);
}

function splitBySepKeep(text, sep) {
  const raw = text.split(sep);
  if (raw.length <= 1) return [text];
  const parts = [];
  for (let i = 0; i < raw.length; i++) {
    const piece = i < raw.length - 1 ? raw[i] + sep : raw[i];
    if (piece.length > 0) parts.push(piece);
  }
  return parts;
}

function hardSliceSurrogateSafe(text, maxTok) {
  const out = [];
  let start = 0;
  const n = text.length;
  while (start < n) {
    let lo = start + 1;
    let hi = n;
    let best = start + 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      const cand = text.slice(start, mid);
      if (estTokens(cand) <= maxTok) {
        best = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    if (best < n) {
      const prevCode = text.charCodeAt(best - 1);
      if (prevCode >= 0xD800 && prevCode <= 0xDBFF) {
        if (best - 1 > start) best -= 1;
        else if (best + 1 <= n) best += 1;
      }
    }
    out.push(text.slice(start, best));
    start = best;
  }
  return out;
}

function splitToChunks(text, maxTok, seps) {
  if (estTokens(text) <= maxTok) return [text];
  if (!seps.length) return hardSliceSurrogateSafe(text, maxTok);
  const sep = seps[0];
  const restSeps = seps.slice(1);
  const parts = splitBySepKeep(text, sep);
  if (parts.length <= 1) {
    return splitToChunks(text, maxTok, restSeps);
  }
  const chunks = [];
  let cur = '';
  for (const part of parts) {
    if (estTokens(part) > maxTok) {
      if (cur.length > 0) {
        chunks.push(cur);
        cur = '';
      }
      const sub = splitToChunks(part, maxTok, restSeps);
      for (const s of sub) chunks.push(s);
      continue;
    }
    const combined = cur + part;
    if (cur.length > 0 && estTokens(combined) > maxTok) {
      chunks.push(cur);
      cur = part;
    } else {
      cur = combined;
    }
  }
  if (cur.length > 0) chunks.push(cur);
  return chunks;
}

const SEPS = ['\n\n', '\n', '. ', ' '];

return items.map((it, idx) => {
  const id = it.json.id;
  const text = String(it.json.text == null ? '' : it.json.text);
  const totalEst = estTokens(text);
  if (totalEst <= SAFE_SINGLE_TOK) {
    return {
      json: {
        id,
        ids: [id],
        texts: [text],
        weights: [1],
        split: false
      },
      pairedItem: { item: idx }
    };
  }
  const chunks = splitToChunks(text, CHUNK_MAX_TOK, SEPS);
  const weights = chunks.map(c => Math.max(1, estTokens(c)));
  return {
    json: {
      id,
      ids: [id],
      texts: chunks,
      weights,
      split: true
    },
    pairedItem: { item: idx }
  };
});"""

BUILD_SIGHT_UPDATES_JS = r"""const meta = $('Collect Sight Batch').item.json;
const oaiJson = $input.first().json;
if (!meta || !Array.isArray(meta.ids) || !meta.ids.length || !oaiJson || !Array.isArray(oaiJson.data)) {
  return [{ json: { updates: [], count: 0, skipped: true } }];
}

if (!meta.split) {
  if (meta.ids.length === 1 && oaiJson.data.length === 1) {
    const rawEmb = oaiJson.data[0].embedding;
    return [{
      json: {
        updates: [{ id: meta.ids[0], embedding: '[' + rawEmb.join(',') + ']' }],
        count: 1
      }
    }];
  }
  if (meta.ids.length === oaiJson.data.length) {
    const updates = oaiJson.data.map((e, i) => ({
      id: meta.ids[e.index !== undefined ? e.index : i],
      embedding: '[' + e.embedding.join(',') + ']'
    }));
    return [{ json: { updates, count: updates.length } }];
  }
  throw new Error(
    'Build Sight Updates: unsplit id/embedding count mismatch (' +
    meta.ids.length + ' vs ' + oaiJson.data.length + ')'
  );
}

const sorted = [...oaiJson.data].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
const weights = Array.isArray(meta.weights) ? meta.weights : [];
if (sorted.length === 0 || sorted.length !== weights.length) {
  throw new Error(
    'Build Sight Updates: split chunk/embedding count mismatch (' +
    sorted.length + ' vs ' + weights.length + ') for sight id ' + meta.ids[0]
  );
}

const dim = Array.isArray(sorted[0].embedding) ? sorted[0].embedding.length : 0;
if (dim === 0) {
  throw new Error('Build Sight Updates: empty embedding vector for sight id ' + meta.ids[0]);
}

let totalWeight = 0;
for (let k = 0; k < weights.length; k++) {
  const w = Number(weights[k]);
  if (!(w > 0) || !Number.isFinite(w)) {
    throw new Error('Build Sight Updates: invalid chunk weight at index ' + k + ' for sight id ' + meta.ids[0]);
  }
  totalWeight += w;
}

const avg = new Array(dim).fill(0);
for (let k = 0; k < sorted.length; k++) {
  const vec = sorted[k].embedding;
  if (!Array.isArray(vec) || vec.length !== dim) {
    throw new Error('Build Sight Updates: embedding dimension mismatch at chunk ' + k + ' for sight id ' + meta.ids[0]);
  }
  const w = Number(weights[k]);
  for (let d = 0; d < dim; d++) {
    avg[d] += w * vec[d];
  }
}

let sumSq = 0;
for (let d = 0; d < dim; d++) {
  avg[d] /= totalWeight;
  sumSq += avg[d] * avg[d];
}

const norm = Math.sqrt(sumSq);
if (!(norm > 0) || !Number.isFinite(norm)) {
  throw new Error('Build Sight Updates: invalid L2 norm (' + norm + ') for sight id ' + meta.ids[0]);
}

const finalVec = new Array(dim);
for (let d = 0; d < dim; d++) {
  finalVec[d] = avg[d] / norm;
}

return [{
  json: {
    updates: [{ id: meta.ids[0], embedding: '[' + finalVec.join(',') + ']' }],
    count: 1
  }
}];"""


def sha256_hex(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def md5_hex(data: bytes) -> str:
    return hashlib.md5(data).hexdigest()


def write_lf(path: Path, text: str) -> bytes:
    clean = text.replace("\r\n", "\n").replace("\r", "\n")
    raw = clean.encode("utf-8")
    path.write_bytes(raw)
    return raw


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    live_wrapper = json.loads(LIVE_PATH.read_text(encoding="utf-8"))
    live_wf = live_wrapper["workflow"]
    cand_wrapper = copy.deepcopy(live_wrapper)
    cand_wf = cand_wrapper["workflow"]

    wf_id = live_wf["id"]
    base_vid = live_wf["versionId"]
    assert wf_id == "2nMpfmI6IBTGw8Sf", f"Unexpected workflow id: {wf_id}"
    assert base_vid == "8fa8e82c-34fa-424b-b0cd-13c98f5adfc4", f"Unexpected versionId: {base_vid}"
    assert len(live_wf["nodes"]) == 16, f"Unexpected node count: {len(live_wf['nodes'])}"

    target_params = {
        "Sights Batch 50": {"batchSize": 1, "options": {}},
        "Collect Sight Batch": {"jsCode": COLLECT_SIGHT_BATCH_JS},
        "Build Sight Updates": {"jsCode": BUILD_SIGHT_UPDATES_JS},
    }

    update_ops = []
    revert_ops = []
    diff_lines = [
        f"Workflow: {live_wf['name']} ({wf_id})",
        f"Base versionId: {base_vid}",
        f"Total nodes: {len(live_wf['nodes'])} (edited: 3, added: 0, removed: 0, connection edits: 0)",
        "",
    ]

    found = set()
    for live_node, cand_node in zip(live_wf["nodes"], cand_wf["nodes"]):
        name = live_node["name"]
        if name not in target_params:
            continue
        found.add(name)
        old_params = copy.deepcopy(live_node["parameters"])
        new_params = copy.deepcopy(target_params[name])
        cand_node["parameters"] = new_params

        update_ops.append({
            "type": "updateNode",
            "nodeName": name,
            "nodeId": live_node["id"],
            "updates": {"parameters": new_params},
        })
        revert_ops.append({
            "type": "updateNode",
            "nodeName": name,
            "nodeId": live_node["id"],
            "updates": {"parameters": old_params},
        })

        old_json = json.dumps(old_params, indent=2, ensure_ascii=False)
        new_json = json.dumps(new_params, indent=2, ensure_ascii=False)
        diff_lines.append(f"=== NODE: {name} ({live_node['id']}) ===")
        diff_lines.append(f"  before: {len(old_json)} chars | sha256={sha256_hex(old_json.encode())[:16]} | md5={md5_hex(old_json.encode())[:16]}")
        diff_lines.append(f"  after:  {len(new_json)} chars | sha256={sha256_hex(new_json.encode())[:16]} | md5={md5_hex(new_json.encode())[:16]}")
        if "jsCode" in old_params and "jsCode" in new_params:
            udiff = list(difflib.unified_diff(
                old_params["jsCode"].splitlines(),
                new_params["jsCode"].splitlines(),
                fromfile=f"{name}.live.js",
                tofile=f"{name}.candidate.js",
                lineterm="",
            ))
            diff_lines.extend(udiff)
        else:
            udiff = list(difflib.unified_diff(
                old_json.splitlines(),
                new_json.splitlines(),
                fromfile=f"{name}.live.json",
                tofile=f"{name}.candidate.json",
                lineterm="",
            ))
            diff_lines.extend(udiff)
        diff_lines.append("")

    assert found == set(target_params.keys()), f"Missing target nodes: {set(target_params.keys()) - found}"

    cand_path = OUT_DIR / "wf_embeddings_candidate.json"
    upd_path = OUT_DIR / "update_ops.json"
    rev_path = OUT_DIR / "revert_ops.json"
    diff_path = OUT_DIR / "diff_summary.txt"

    cand_raw = write_lf(cand_path, json.dumps(cand_wrapper, indent=2, ensure_ascii=False) + "\n")
    upd_payload = {"workflowId": wf_id, "baseVersionId": base_vid, "operations": update_ops}
    rev_payload = {"workflowId": wf_id, "baseVersionId": base_vid, "operations": revert_ops}
    upd_raw = write_lf(upd_path, json.dumps(upd_payload, indent=2, ensure_ascii=False) + "\n")
    rev_raw = write_lf(rev_path, json.dumps(rev_payload, indent=2, ensure_ascii=False) + "\n")

    diff_lines.append("=== ARTIFACT HASHES ===")
    for label, raw in [
        ("wf_embeddings_candidate.json", cand_raw),
        ("update_ops.json", upd_raw),
        ("revert_ops.json", rev_raw),
    ]:
        diff_lines.append(f"  {label}: {len(raw)} B | sha256={sha256_hex(raw)[:16]} | md5={md5_hex(raw)[:16]}")
    diff_raw = write_lf(diff_path, "\n".join(diff_lines) + "\n")

    print("BUILT candidate/embeddings_fix/ successfully:")
    for label, raw in [
        ("wf_embeddings_candidate.json", cand_raw),
        ("update_ops.json", upd_raw),
        ("revert_ops.json", rev_raw),
        ("diff_summary.txt", diff_raw),
    ]:
        print(f"  {label}: {len(raw)} B | sha256={sha256_hex(raw)[:16]} | md5={md5_hex(raw)[:16]}")


if __name__ == "__main__":
    main()
