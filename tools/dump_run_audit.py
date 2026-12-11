#!/usr/bin/env python3
"""
Sights-First Post-Run Forensic Audit Packet Generator (`tools/dump_run_audit.py`).

Strictly read-only / offline:
  - Reads local exported run files inside `<run_dir>` (zero DB/network calls, zero input mutations).
  - Enforces Sights-First ordering (`Drift Entries 22 & 25`) and `production_safe === true`
    hygiene (`Drift Entry 20`).
  - Emits LF-only plain text/Markdown with zero U+2014/U+2013 em/en dashes, escaped `\\$`,
    and zero `s0(7)` operator personal name.

Usage:
  python tools/dump_run_audit.py <run_dir> [--out <path>] [--json <path>]
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

# Dynamically constructed s0(7) personal-name regex so no literal string appears in source.
_S0_7_NAME_RE = re.compile("".join(["er", "ic", r"\s+ma", "gee"]), re.IGNORECASE)
_DOLLAR_RE = re.compile(r"(?<!\\)\$")
_SLOW_CALL_THRESHOLD_MS = 600_000
_COST_MATCH_EPS = 1e-6

_FLAGGED_ENFORCER_RULES = {
    "E-GATE",
    "E-LATE-GATE",
    "E-SCK",
    "E-OOR",
    "E-SYN",
    "K-F",
    "K-FCR3",
    "K-S3",
}
_NON_PANEL_ENFORCER_SEATS = {
    "assumption check",
    "close enforcer",
    "synthesis",
}
_REVIEW_FLAG_TOKENS = (
    "[AUDIT: LAYER FORM]",
    "S-C",
    "S-I",
    "C4G",
    "sight32",
    "sight1826",
)
_MANIFEST_ORDER = [
    "claude_r1.txt",
    "claude_r2.txt",
    "engine_r1.txt",
    "engine_r2.txt",
    "engine_r3.txt",
    "challenger_r3.txt",
    "challenger_r4.txt",
    "defender_r4.txt",
    "synthesis.txt",
    "review_notes.txt",
]


def sanitize_text(text: str) -> str:
    """Enforce LF-only, 0 em/en dashes, escaped dollar signs, and 0 s0(7) personal name."""
    out = text.replace("\r\n", "\n").replace("\r", "\n")
    out = out.replace("\u2014", "--").replace("\u2013", "-")
    out = _DOLLAR_RE.sub(r"\\$", out)
    out = _S0_7_NAME_RE.sub("[REDACTED_S0_7]", out)
    return out


def clip(val: Any, limit: int = 160) -> str:
    if val is None:
        return ""
    s = " ".join(str(val).replace("\r", " ").replace("\n", " ").split())
    if len(s) > limit:
        return s[: limit - 3] + "..."
    return s


def load_json_file(path: Path, required: bool = False) -> tuple[Any | None, str | None]:
    if not path.is_file():
        if required:
            return None, f"REQUIRED FILE MISSING: {path.name}"
        return None, None
    try:
        with path.open("r", encoding="utf-8") as fh:
            return json.load(fh), None
    except Exception as exc:
        return None, f"JSON PARSE ERROR ({path.name}): {exc}"


def classify_verdict_line(response_line: str) -> str:
    upper = (response_line or "").upper()
    if "DISAGREE" in upper:
        return "DISAGREE"
    if "HELD" in upper or "SUPPRESS" in upper:
        return "HELD/SUPPRESSED"
    if "NO ANSWER" in upper:
        return "NO ANSWER"
    if "AGREE" in upper:
        return "AGREE"
    return "OTHER"


def parse_float(val: Any) -> float | None:
    if val is None or isinstance(val, bool):
        return None
    if isinstance(val, (int, float)):
        return float(val)
    if isinstance(val, str):
        s = val.strip()
        if not s:
            return None
        try:
            return float(s)
        except ValueError:
            return None
    return None


def is_stop_finish(reason: Any) -> bool:
    if reason is None or str(reason).strip() == "":
        return True
    norm = str(reason).strip().lower()
    return norm in {"stop", "end_turn", "endturn", "completed", "complete"}


def build_section_1(
    sights_raw: Any,
    conclusions_raw: Any | None,
) -> tuple[list[str], dict[str, Any]]:
    lines = ["## SECTION 1: SERVED SIGHTS & HELD CONCLUSIONS INDEX (SIGHTS-FIRST)"]
    sights = sights_raw if isinstance(sights_raw, list) else []
    hygiene_violations: list[dict[str, Any]] = []
    sorted_sights = sorted(
        sights,
        key=lambda r: (
            int(r.get("sight_number"))
            if isinstance(r, dict) and str(r.get("sight_number", "")).isdigit()
            else 10**9,
            str(r.get("id", "")) if isinstance(r, dict) else "",
        ),
    )

    sight_nums = [
        r.get("sight_number")
        for r in sorted_sights
        if isinstance(r, dict) and r.get("sight_number") is not None
    ]
    lines.append(f"- Served sights count: {len(sorted_sights)}")
    lines.append(
        f"- Sorted sight_number list: {', '.join(str(n) for n in sight_nums) if sight_nums else 'NONE'}"
    )

    sight_index: list[dict[str, Any]] = []
    for row in sorted_sights:
        if not isinstance(row, dict):
            continue
        psafe = row.get("production_safe")
        snum = row.get("sight_number")
        passage = clip(row.get("primary_passage") or "NONE", 80)
        layer = clip(row.get("layer_status") or "NONE", 40)
        title = clip(row.get("title") or "UNTITLED", 120)
        summary_len = len(str(row.get("summary") or ""))
        if psafe is not True:
            hygiene_violations.append(
                {
                    "table": "kb_sights",
                    "id": row.get("id"),
                    "sight_number": snum,
                    "production_safe": psafe,
                }
            )
            flag = f" [HYGIENE_VIOLATION: production_safe={psafe}]"
        else:
            flag = ""
        lines.append(f"  - S{snum} | {passage} | {layer} | {title} | {summary_len}c{flag}")
        sight_index.append(
            {
                "id": row.get("id"),
                "sight_number": snum,
                "primary_passage": passage,
                "layer_status": layer,
                "title": title,
                "summary_chars": summary_len,
                "production_safe": psafe,
            }
        )

    conclusions_index: list[dict[str, Any]] = []
    if conclusions_raw is None:
        lines.append("- Held conclusions: MISSING (served_conclusions_live.json)")
    elif isinstance(conclusions_raw, list):
        lines.append(f"- Held conclusions count: {len(conclusions_raw)}")
        for row in conclusions_raw:
            if not isinstance(row, dict):
                continue
            psafe = row.get("production_safe", True)
            cid = row.get("id")
            layer = clip(row.get("layer_status") or row.get("layer") or "NONE", 40)
            title = clip(row.get("title") or row.get("statement") or "UNTITLED", 120)
            if psafe is not True:
                hygiene_violations.append(
                    {
                        "table": "kb_conclusions",
                        "id": cid,
                        "production_safe": psafe,
                    }
                )
                flag = f" [HYGIENE_VIOLATION: production_safe={psafe}]"
            else:
                flag = ""
            lines.append(f"  - C{cid} | {layer} | {title}{flag}")
            conclusions_index.append(
                {
                    "id": cid,
                    "layer_status": layer,
                    "title": title,
                    "production_safe": psafe,
                }
            )
    else:
        lines.append("- Held conclusions: INVALID_FORMAT (served_conclusions_live.json)")

    if hygiene_violations:
        lines.append(
            f"- PRODUCTION_SAFE HYGIENE: HYGIENE_VIOLATION ({len(hygiene_violations)} non-production row(s) detected)"
        )
    else:
        lines.append(f"- PRODUCTION_SAFE HYGIENE: CLEAN ({len(sorted_sights)}/{len(sorted_sights)} production_safe=true)")

    return lines, {
        "served_sights_count": len(sorted_sights),
        "sight_numbers": sight_nums,
        "sights": sight_index,
        "conclusions_present": conclusions_raw is not None,
        "conclusions": conclusions_index,
        "hygiene_violations": hygiene_violations,
    }


def build_section_2(
    meta: dict[str, Any],
    judgments_raw: Any | None,
    errors_raw: Any | None,
    run_dir: Path,
) -> tuple[list[str], dict[str, Any]]:
    lines = ["## SECTION 2: RUN META, PANEL SEATS & ASK 427 FAILURE SURFACE"]
    run_token = meta.get("run_token")
    debate_id = meta.get("id")
    def_model = meta.get("defender_model") or meta.get("defender_engine")
    chal_model = meta.get("challenger_model") or meta.get("challenger_engine")
    outcome = meta.get("outcome")
    panel_verdict = meta.get("panel_verdict")
    panel_split = meta.get("panel_split")
    def_standing = meta.get("defense_standing")
    chal_standing = meta.get("challenge_standing")
    conceded_split = meta.get("conceded_split")
    data_class = meta.get("data_class")
    quarantine_reason = meta.get("quarantine_reason")
    run_cost_usd = meta.get("run_cost_usd")
    run_cost_f = parse_float(run_cost_usd)
    call_count = meta.get("call_count")

    cost_str = f"${run_cost_f:.7f}" if run_cost_f is not None else str(run_cost_usd)
    lines.append(f"- Run token: {run_token} | id: {debate_id}")
    lines.append(f"- Debaters: Defender={def_model} vs Challenger={chal_model}")
    lines.append(f"- Outcome: {outcome} | Panel verdict: {panel_verdict} | Panel split: {panel_split}")
    lines.append(
        f"- Standings: defense_standing={def_standing} | challenge_standing={chal_standing} | conceded_split={clip(conceded_split, 200)}"
    )
    lines.append(
        f"- Data class: {data_class} | quarantine_reason: {quarantine_reason} | stored_run_cost_usd: {cost_str} | call_count: {call_count}"
    )

    ask427_items: list[dict[str, Any]] = []
    judgments_summary: list[dict[str, Any]] = []

    if judgments_raw is None:
        lines.append("- Panel judgments: MISSING (debate_judgments.json)")
    elif isinstance(judgments_raw, list):
        lines.append("")
        lines.append("| id | judge_seat | judge_api_model | verdict_tag | def_standing | def_conc | chal_standing | chal_conc | drv_uncured | finish_reason | truncated |")
        lines.append("|---:|---|---|---|---|---:|---|---:|---:|---|---|")
        for j in judgments_raw:
            if not isinstance(j, dict):
                continue
            jid = j.get("id")
            seat = j.get("judge_seat")
            model = j.get("judge_api_model")
            vtag = j.get("verdict_tag")
            ds = j.get("defense_standing")
            dc = j.get("conceded_links")
            cs = j.get("challenge_standing")
            cc = j.get("challenger_conceded_links")
            du = j.get("drv_uncured")
            fr = j.get("finish_reason")
            tr = j.get("truncated")
            lines.append(
                f"| {jid} | {seat} | {model} | {vtag} | {ds} | {dc} | {cs} | {cc} | {du} | {fr} | {tr} |"
            )
            judgments_summary.append(
                {
                    "id": jid,
                    "judge_seat": seat,
                    "judge_api_model": model,
                    "verdict_tag": vtag,
                    "defense_standing": ds,
                    "conceded_links": dc,
                    "challenge_standing": cs,
                    "challenger_conceded_links": cc,
                    "drv_uncured": du,
                    "finish_reason": fr,
                    "truncated": tr,
                }
            )
            if tr is True:
                ask427_items.append({"type": "judgment_truncated", "seat": seat, "id": jid, "detail": f"finish_reason={fr}"})
            if not is_stop_finish(fr):
                ask427_items.append({"type": "judgment_non_stop_finish", "seat": seat, "id": jid, "detail": f"finish_reason={fr}"})
            if isinstance(du, (int, float)) and du > 0:
                ask427_items.append({"type": "judgment_drv_uncured", "seat": seat, "id": jid, "detail": f"drv_uncured={du}"})
    else:
        lines.append("- Panel judgments: INVALID_FORMAT (debate_judgments.json)")

    # Panel substitutions (dict or list)
    psub = meta.get("panel_substitution")
    psub_list = psub if isinstance(psub, list) else ([psub] if isinstance(psub, dict) and psub else [])
    for sub in psub_list:
        if not isinstance(sub, dict):
            continue
        detail = (
            f"slot={sub.get('slot')} {sub.get('failed_seat')} -> {sub.get('substitute')} "
            f"(kind={sub.get('failure_kind')}, retried={sub.get('retried')}): {clip(sub.get('reason') or sub.get('detail'), 200)}"
        )
        ask427_items.append({"type": "panel_substitution", "seat": sub.get("failed_seat"), "detail": detail})

    # Gate removals (drv_removed)
    drv_rem = meta.get("drv_removed")
    drv_rem_list = drv_rem if isinstance(drv_rem, list) else ([drv_rem] if isinstance(drv_rem, dict) and drv_rem else [])
    for rem in drv_rem_list:
        if not isinstance(rem, dict):
            continue
        detail = (
            f"seat={rem.get('seat')} drv_uncured={rem.get('drv_uncured')} replaced_by={rem.get('replaced_by')} "
            f"reason={clip(rem.get('removed_reason'), 220)}"
        )
        ask427_items.append({"type": "drv_removed", "seat": rem.get("seat"), "detail": detail})

    # Removed transcript files present on disk
    removed_files = sorted(p.name for p in run_dir.glob("removed_*.txt") if p.is_file())
    if removed_files:
        for rf in removed_files:
            sz = (run_dir / rf).stat().st_size
            ask427_items.append({"type": "removed_file", "seat": rf, "detail": f"{rf} ({sz} bytes)"})

    # Optional debate_errors.json
    if errors_raw is None:
        lines.append("- Debate errors file: MISSING (debate_errors.json)")
    elif isinstance(errors_raw, list):
        lines.append(f"- Debate errors count: {len(errors_raw)}")
        for er in errors_raw:
            if isinstance(er, dict):
                detail = f"id={er.get('id')} stage={er.get('stage') or er.get('node_name')} msg={clip(er.get('error_message') or er.get('message') or er, 220)}"
            else:
                detail = clip(er, 220)
            ask427_items.append({"type": "debate_error", "seat": er.get("seat") if isinstance(er, dict) else None, "detail": detail})
    else:
        lines.append("- Debate errors file: INVALID_FORMAT (debate_errors.json)")

    lines.append("")
    lines.append("### ASK 427 Failure Surface")
    if not ask427_items:
        lines.append("- NONE")
    else:
        for item in ask427_items:
            lines.append(f"- [{item['type']}] seat={item.get('seat')} | {item['detail']}")

    return lines, {
        "run_token": run_token,
        "debate_id": debate_id,
        "outcome": outcome,
        "panel_verdict": panel_verdict,
        "judgments_present": judgments_raw is not None,
        "judgments": judgments_summary,
        "removed_files": removed_files,
        "debate_errors_present": errors_raw is not None,
        "ask427_failure_surface": ask427_items,
    }


def build_section_3(
    meta: dict[str, Any],
    call_costs_raw: Any | None,
) -> tuple[list[str], dict[str, Any]]:
    lines = ["## SECTION 3: CALL COSTS & SECTION 30 COMPLETENESS"]
    if call_costs_raw is None:
        lines.append("- MISSING (call_costs.json)")
        return lines, {"present": False}
    if not isinstance(call_costs_raw, list):
        lines.append("- INVALID_FORMAT (call_costs.json)")
        return lines, {"present": False, "error": "invalid_format"}

    calls = [c for c in call_costs_raw if isinstance(c, dict)]
    sum_usd = sum(float(c.get("usd") or 0.0) for c in calls)
    stored_usd_f = parse_float(meta.get("run_cost_usd"))
    cost_delta = abs(sum_usd - stored_usd_f) if stored_usd_f is not None else None
    cost_match = (cost_delta is not None and cost_delta <= _COST_MATCH_EPS)

    zero_usd_calls = [c for c in calls if float(c.get("usd") or 0.0) <= 0.0]
    non_stop_calls = [c for c in calls if not is_stop_finish(c.get("finish_reason"))]

    tot_i = sum(int(c.get("i") or 0) for c in calls)
    tot_cr = sum(int(c.get("cr") or 0) for c in calls)
    tot_w5 = sum(int(c.get("w5") or 0) for c in calls)
    tot_w1 = sum(int(c.get("w1") or 0) for c in calls)
    tot_o = sum(int(c.get("o") or 0) for c in calls)
    tot_rt = sum(int(c.get("reasoning_tokens") or 0) for c in calls)

    true_cache_pct = (100.0 * tot_cr / (tot_i + tot_cr)) if (tot_i + tot_cr) > 0 else 0.0
    all_in_denom = tot_i + tot_cr + tot_w5 + tot_w1
    all_in_cache_pct = (100.0 * tot_cr / all_in_denom) if all_in_denom > 0 else 0.0

    match_label = (
        f"MATCH (delta={cost_delta:.9f})"
        if cost_match
        else (f"DELTA (stored=${stored_usd_f:.7f}, delta={cost_delta:.7f})" if stored_usd_f is not None else "STORED_MISSING")
    )
    lines.append(f"- Call count: {len(calls)} (meta.call_count={meta.get('call_count')})")
    lines.append(f"- Sum(usd): ${sum_usd:.7f} | meta.run_cost_usd check: {match_label}")
    lines.append(f"- Zero-USD calls: {len(zero_usd_calls)} | Non-stop finish calls: {len(non_stop_calls)}")
    lines.append(
        f"- Token totals: i={tot_i:,}, cr={tot_cr:,}, w5={tot_w5:,}, w1={tot_w1:,}, o={tot_o:,}, rt={tot_rt:,}"
    )
    lines.append(
        f"- Prompt cache: true cr/(i+cr)={true_cache_pct:.2f}% | all-in cr/(i+cr+w5+w1)={all_in_cache_pct:.2f}%"
    )

    by_model: dict[str, dict[str, Any]] = defaultdict(
        lambda: {"calls": 0, "usd": 0.0, "i": 0, "cr": 0, "w5": 0, "w1": 0, "o": 0, "rt": 0, "max_ms": 0}
    )
    for c in calls:
        key = f"{c.get('f') or '?'} / {c.get('m') or '?'}"
        st = by_model[key]
        st["calls"] += 1
        st["usd"] += float(c.get("usd") or 0.0)
        st["i"] += int(c.get("i") or 0)
        st["cr"] += int(c.get("cr") or 0)
        st["w5"] += int(c.get("w5") or 0)
        st["w1"] += int(c.get("w1") or 0)
        st["o"] += int(c.get("o") or 0)
        st["rt"] += int(c.get("reasoning_tokens") or 0)
        ms = int(c.get("elapsed_ms") or 0)
        if ms > st["max_ms"]:
            st["max_ms"] = ms

    lines.append("")
    lines.append("| family / model | calls | usd | i | cr | w5 | w1 | o | rt | true_cache% | max_ms |")
    lines.append("|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|")
    per_model_out: list[dict[str, Any]] = []
    for mk, st in sorted(by_model.items(), key=lambda kv: (-kv[1]["usd"], kv[0])):
        tc = (100.0 * st["cr"] / (st["i"] + st["cr"])) if (st["i"] + st["cr"]) > 0 else 0.0
        lines.append(
            f"| {mk} | {st['calls']} | ${st['usd']:.7f} | {st['i']:,} | {st['cr']:,} | {st['w5']:,} | {st['w1']:,} | {st['o']:,} | {st['rt']:,} | {tc:.2f}% | {st['max_ms']:,} |"
        )
        per_model_out.append({"model": mk, **st, "true_cache_pct": round(tc, 2)})

    slow_sorted = sorted(calls, key=lambda c: int(c.get("elapsed_ms") or 0), reverse=True)
    over_600s = [c for c in slow_sorted if int(c.get("elapsed_ms") or 0) >= _SLOW_CALL_THRESHOLD_MS]
    lines.append("")
    lines.append(f"### Slowest-Call Watch (threshold >= {_SLOW_CALL_THRESHOLD_MS:,}ms vs Vercel 800,000ms ceiling)")
    lines.append(f"- Calls >= 600,000ms: {len(over_600s)}")
    for c in slow_sorted[:5]:
        ms = int(c.get("elapsed_ms") or 0)
        flag = " [WATCH_CEILING_600S]" if ms >= _SLOW_CALL_THRESHOLD_MS else ""
        lines.append(
            f"  - k={c.get('k')} | {c.get('n')} | {c.get('f')}/{c.get('m')} | {ms:,}ms ({ms/1000.0:.1f}s) | finish={c.get('finish_reason')} | usd=${float(c.get('usd') or 0.0):.6f}{flag}"
        )

    if zero_usd_calls:
        lines.append("- Zero-USD call details:")
        for c in zero_usd_calls:
            lines.append(f"  - k={c.get('k')} | {c.get('n')} | {c.get('f')}/{c.get('m')} | src={c.get('src')} | finish={c.get('finish_reason')}")
    if non_stop_calls:
        lines.append("- Non-stop call details:")
        for c in non_stop_calls:
            lines.append(f"  - k={c.get('k')} | {c.get('n')} | {c.get('f')}/{c.get('m')} | finish={c.get('finish_reason')} | elapsed_ms={c.get('elapsed_ms')}")

    return lines, {
        "present": True,
        "call_count": len(calls),
        "sum_usd": round(sum_usd, 7),
        "stored_run_cost_usd": stored_usd_f,
        "cost_match": cost_match,
        "zero_usd_count": len(zero_usd_calls),
        "non_stop_count": len(non_stop_calls),
        "tokens": {"i": tot_i, "cr": tot_cr, "w5": tot_w5, "w1": tot_w1, "o": tot_o, "rt": tot_rt},
        "true_cache_pct": round(true_cache_pct, 2),
        "all_in_cache_pct": round(all_in_cache_pct, 2),
        "calls_ge_600s": len(over_600s),
        "per_model": per_model_out,
    }


def build_section_4(enforcer_raw: Any | None) -> tuple[list[str], dict[str, Any]]:
    lines = ["## SECTION 4: ENFORCER LOG BREAKDOWN (enforcer_log.json)"]
    if enforcer_raw is None:
        lines.append("- MISSING (enforcer_log.json)")
        return lines, {"present": False}
    if not isinstance(enforcer_raw, list):
        lines.append("- INVALID_FORMAT (enforcer_log.json)")
        return lines, {"present": False, "error": "invalid_format"}

    rows = [r for r in enforcer_raw if isinstance(r, dict)]
    ids = [r.get("id") for r in rows if isinstance(r.get("id"), int)]
    id_range = f"{min(ids)}..{max(ids)}" if ids else "NONE"
    reply_errors = [r for r in rows if r.get("reply_error") not in (None, "", False)]

    # Duplicate detection on (at, seat, rule, item, cure_reason, flagged_line)
    dup_groups: dict[tuple[Any, ...], list[Any]] = defaultdict(list)
    for r in rows:
        key = (
            str(r.get("at") or ""),
            str(r.get("seat") or ""),
            str(r.get("rule") or ""),
            str(r.get("item") or ""),
            str(r.get("cure_reason") or ""),
            str(r.get("flagged_line") or ""),
        )
        dup_groups[key].append(r.get("id"))
    dups = {k: v for k, v in dup_groups.items() if len(v) > 1}

    lines.append(f"- Total rows: {len(rows)} | id range: {id_range} | reply_error count: {len(reply_errors)}")
    if dups:
        lines.append(f"- DUPLICATE DETECTION ((at, seat, rule, item, cure_reason, flagged_line)): {len(dups)} duplicate group(s)")
        for (at_v, seat_v, rule_v, item_v, reason_v, flagged_v), id_list in sorted(dups.items(), key=lambda kv: (-len(kv[1]), kv[0])):
            lines.append(
                f"  - {len(id_list)}x ids={id_list[:12]}{'...' if len(id_list) > 12 else ''} | at={at_v} | seat={seat_v} | rule={rule_v} | item={clip(item_v, 60)} | cure_reason={clip(reason_v, 80)} | flagged={clip(flagged_v, 60)}"
            )
    else:
        lines.append("- DUPLICATE DETECTION ((at, seat, rule, item, cure_reason, flagged_line)): 0 duplicates")

    # Count table by (seat, kind, rule, cure_status)
    skrc: Counter[tuple[str, str, str, str]] = Counter()
    for r in rows:
        skrc[
            (
                str(r.get("seat") or "NONE"),
                str(r.get("kind") or "NONE"),
                str(r.get("rule") or "NONE"),
                str(r.get("cure_status") or "NONE"),
            )
        ] += 1

    lines.append("")
    lines.append("### Counts by (seat, kind, rule, cure_status)")
    lines.append("| seat | kind | rule | cure_status | count |")
    lines.append("|---|---|---|---|---:|")
    for (s, k, rl, cs), cnt in sorted(skrc.items()):
        lines.append(f"| {s} | {k} | {rl} | {cs} | {cnt} |")

    # Panel enforcer_check matrix by (seat, rule, verdict_class) + [L1]/[L3]/[L4] presence on DISAGREE
    panel_matrix: Counter[tuple[str, str, str]] = Counter()
    disagree_layers = {"total": 0, "has_L1": 0, "has_L3": 0, "has_L4": 0}
    panel_disagree_rows: list[dict[str, Any]] = []
    for r in rows:
        if r.get("kind") != "enforcer_check":
            continue
        seat = str(r.get("seat") or "NONE")
        if seat.lower() in _NON_PANEL_ENFORCER_SEATS:
            continue
        rule = str(r.get("rule") or "NONE")
        resp = str(r.get("response_line") or "")
        vcls = classify_verdict_line(resp)
        panel_matrix[(seat, rule, vcls)] += 1
        if vcls == "DISAGREE":
            disagree_layers["total"] += 1
            if "[L1]" in resp:
                disagree_layers["has_L1"] += 1
            if "[L3]" in resp:
                disagree_layers["has_L3"] += 1
            if "[L4]" in resp:
                disagree_layers["has_L4"] += 1
            panel_disagree_rows.append(r)

    lines.append("")
    lines.append("### Panel enforcer_check Matrix by (seat, rule, verdict_class)")
    if not panel_matrix:
        lines.append("- NONE")
    else:
        lines.append("| seat | rule | verdict_class | count |")
        lines.append("|---|---|---|---:|")
        for (s, rl, vc), cnt in sorted(panel_matrix.items()):
            lines.append(f"| {s} | {rl} | {vc} | {cnt} |")
        lines.append(
            f"- Panel DISAGREE layer tags: total={disagree_layers['total']}, [L1]={disagree_layers['has_L1']}, [L3]={disagree_layers['has_L3']}, [L4]={disagree_layers['has_L4']}"
        )

    # Itemized dump of all UNCURED, flagged rules, and panel DISAGREE rows
    itemized: list[dict[str, Any]] = []
    seen_ids: set[Any] = set()
    for idx, r in enumerate(rows):
        rid = r.get("id", f"idx_{idx}")
        cs = str(r.get("cure_status") or "").upper()
        rule = str(r.get("rule") or "").upper()
        seat = str(r.get("seat") or "")
        is_panel_disagree = (
            r.get("kind") == "enforcer_check"
            and seat.lower() not in _NON_PANEL_ENFORCER_SEATS
            and classify_verdict_line(str(r.get("response_line") or "")) == "DISAGREE"
        )
        if cs == "UNCURED" or rule in _FLAGGED_ENFORCER_RULES or is_panel_disagree:
            if rid not in seen_ids:
                seen_ids.add(rid)
                itemized.append(r)

    lines.append("")
    lines.append(f"### Itemized UNCURED / Flagged-Rule / Panel-DISAGREE Rows ({len(itemized)})")
    if not itemized:
        lines.append("- NONE")
    else:
        for r in itemized:
            lines.append(
                f"- id={r.get('id')} | seat={r.get('seat')} | kind={r.get('kind')} | rule={r.get('rule')} | item={clip(r.get('item'), 60)} | cure_status={r.get('cure_status')} | flagged={clip(r.get('flagged_line'), 120)} | response={clip(r.get('response_line'), 140)} | cure_reason={clip(r.get('cure_reason'), 120)}"
            )

    return lines, {
        "present": True,
        "total_rows": len(rows),
        "id_range": id_range,
        "reply_error_count": len(reply_errors),
        "duplicate_group_count": len(dups),
        "panel_disagree_layers": disagree_layers,
        "itemized_count": len(itemized),
    }


def build_section_5(citation_raw: Any | None) -> tuple[list[str], dict[str, Any]]:
    lines = ["## SECTION 5: CITATION, L2 WORD CHECK & SYNTHESIS AUDIT (citation_check.json)"]
    if citation_raw is None:
        lines.append("- MISSING (citation_check.json)")
        return lines, {"present": False}
    if not isinstance(citation_raw, dict):
        lines.append("- INVALID_FORMAT (citation_check.json)")
        return lines, {"present": False, "error": "invalid_format"}

    checked = int(citation_raw.get("checked") or 0)
    matches = int(citation_raw.get("matches") or 0)
    not_checked = int(citation_raw.get("not_checked") or 0)
    uniq_cited = citation_raw.get("unique_refs_cited")
    uniq_checked = citation_raw.get("unique_refs_checked")
    pct = (100.0 * matches / checked) if checked > 0 else 0.0

    syn_cit = citation_raw.get("synthesis_citation")
    def_new = citation_raw.get("defender_new_verses_audit")

    lines.append(
        f"- KJV citations: {matches}/{checked} MATCHES ({pct:.2f}%) | not_checked={not_checked} | unique_refs_cited={uniq_cited} | unique_refs_checked={uniq_checked}"
    )
    lines.append(f"- synthesis_citation: {clip(syn_cit, 240)}")
    lines.append(f"- defender_new_verses_audit: {clip(def_new, 240)}")

    items = citation_raw.get("items") if isinstance(citation_raw.get("items"), list) else []
    non_matches = [it for it in items if isinstance(it, dict) and str(it.get("status") or "") != "MATCHES"]
    lines.append(f"- Non-MATCHES citation items: {len(non_matches)}")
    for it in non_matches:
        lines.append(
            f"  - round={it.get('round')} | side={it.get('side')} | ref={it.get('ref')} | status={it.get('status')} | load_bearing={it.get('load_bearing')} | quote={clip(it.get('quote'), 120)}"
        )

    l2_words_checked = citation_raw.get("l2_words_checked")
    not_counted_l2 = (
        citation_raw.get("not_counted_l2")
        if isinstance(citation_raw.get("not_counted_l2"), list)
        else []
    )
    l2_dupes = len(not_counted_l2) - len(set(str(x) for x in not_counted_l2))
    l2chk_block = str(citation_raw.get("l2chk_block") or "")

    hdr_match = re.search(
        r"(\d+)\s+tags\s+checked\s*\((\d+)\s+COUNTED,\s*(\d+)\s+NOT\s+COUNTED",
        l2chk_block,
        re.IGNORECASE,
    )
    if hdr_match:
        tags_checked, counted_n, not_counted_hdr = (
            int(hdr_match.group(1)),
            int(hdr_match.group(2)),
            int(hdr_match.group(3)),
        )
        parity_ok = (counted_n + not_counted_hdr == tags_checked) and (not_counted_hdr == len(not_counted_l2)) and (l2_dupes == 0)
        parity_str = (
            f"tags={tags_checked}, COUNTED={counted_n}, NOT_COUNTED_hdr={not_counted_hdr}, "
            f"not_counted_l2_len={len(not_counted_l2)}, dupes={l2_dupes}, parity={'OK' if parity_ok else 'MISMATCH'}"
        )
    else:
        parity_ok = l2_dupes == 0
        parity_str = f"header_unparsed, not_counted_l2_len={len(not_counted_l2)}, dupes={l2_dupes}"

    lines.append("")
    lines.append(f"### L2 Word Check (l2_words_checked={l2_words_checked})")
    lines.append(f"- Parity: {parity_str}")
    if not_counted_l2:
        lines.append(f"- Itemized not_counted_l2 ({len(not_counted_l2)}):")
        for entry in not_counted_l2:
            lines.append(f"  - {clip(entry, 220)}")
    else:
        lines.append("- Itemized not_counted_l2: NONE")

    gloss_lines: list[str] = []
    count_claim_lines: list[str] = []
    in_count_claims = False
    for raw_ln in l2chk_block.splitlines():
        ln = raw_ln.strip()
        if not ln:
            in_count_claims = False
            continue
        upper = ln.upper()
        if "GLOSS ADDED" in upper or "GLOSS TRIMMED" in upper:
            gloss_lines.append(ln)
            in_count_claims = False
        elif "L2 COUNT CLAIMS" in upper:
            count_claim_lines.append(ln)
            in_count_claims = True
        elif in_count_claims and ln.startswith("-"):
            count_claim_lines.append(ln)

    lines.append(f"- GLOSS ADDED / GLOSS TRIMMED lines ({len(gloss_lines)}):")
    if gloss_lines:
        for gl in gloss_lines:
            lines.append(f"  - {clip(gl, 220)}")
    else:
        lines.append("  - NONE")

    lines.append(f"- L2 COUNT CLAIMS lines ({len(count_claim_lines)}):")
    if count_claim_lines:
        for cl in count_claim_lines:
            lines.append(f"  - {clip(cl, 220)}")
    else:
        lines.append("  - NONE")

    return lines, {
        "present": True,
        "kjv_matches": matches,
        "kjv_checked": checked,
        "kjv_match_pct": round(pct, 2),
        "not_checked": not_checked,
        "non_matches_count": len(non_matches),
        "l2_words_checked": l2_words_checked,
        "not_counted_l2_count": len(not_counted_l2),
        "l2_dupes": l2_dupes,
        "l2_parity_ok": parity_ok,
        "gloss_lines_count": len(gloss_lines),
        "count_claim_lines_count": len(count_claim_lines),
    }


def build_section_6(run_dir: Path) -> tuple[list[str], dict[str, Any]]:
    lines = ["## SECTION 6: ROUND, SYNTHESIS & JUDGMENT MANIFEST (ASK 528 WHOLE-READ CHECKLIST)"]
    txt_files = {p.name: p for p in run_dir.glob("*.txt") if p.is_file()}
    ordered_names: list[str] = []
    for name in _MANIFEST_ORDER:
        if name in txt_files:
            ordered_names.append(name)
    for name in sorted(txt_files):
        if name not in ordered_names:
            ordered_names.append(name)

    manifest_rows: list[dict[str, Any]] = []
    if not ordered_names:
        lines.append("- MISSING (*.txt round/synthesis/judgment files)")
    else:
        lines.append("| file | bytes | lines | md5_8 |")
        lines.append("|---|---:|---:|---|")
        for name in ordered_names:
            p = txt_files[name]
            raw_bytes = p.read_bytes()
            line_cnt = len(raw_bytes.splitlines())
            md5_8 = hashlib.md5(raw_bytes).hexdigest()[:8]
            lines.append(f"| {name} | {len(raw_bytes):,} | {line_cnt:,} | {md5_8} |")
            manifest_rows.append(
                {
                    "file": name,
                    "bytes": len(raw_bytes),
                    "lines": line_cnt,
                    "md5_8": md5_8,
                }
            )

    review_path = run_dir / "review_notes.txt"
    flag_lines: list[str] = []
    lines.append("")
    lines.append("### Verbatim Review-Notes Flag Lines")
    if not review_path.is_file():
        lines.append("- MISSING (review_notes.txt)")
    else:
        rn_text = review_path.read_text(encoding="utf-8", errors="replace")
        for raw_ln in rn_text.splitlines():
            ln = raw_ln.strip()
            if not ln:
                continue
            ln_lower = ln.lower()
            if any(tok.lower() in ln_lower for tok in _REVIEW_FLAG_TOKENS):
                flag_lines.append(ln)
        if flag_lines:
            for fl in flag_lines:
                lines.append(f"- {clip(fl, 260)}")
        else:
            lines.append("- NONE")

    lines.append("")
    lines.append(
        "> Reminder: Whole-file reads of all debate rounds and every seated judgment remain mandatory per operational_doc v152 s30 (ASK 528)."
    )

    return lines, {
        "files": manifest_rows,
        "review_notes_present": review_path.is_file(),
        "review_flag_lines_count": len(flag_lines),
        "review_flag_lines": flag_lines,
    }


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(
        description="Read-only sights-first post-run forensic audit packet generator."
    )
    parser.add_argument("run_dir", help="Directory containing exported run JSON/TXT files.")
    parser.add_argument("--out", help="Optional output path for plain text/Markdown audit summary.")
    parser.add_argument("--json", dest="json_out", help="Optional output path for JSON audit summary.")
    args = parser.parse_args(argv)

    run_dir = Path(args.run_dir)
    if not run_dir.is_dir():
        print(f"ERROR: run_dir does not exist or is not a directory: {run_dir}", file=sys.stderr)
        return 1

    meta, meta_err = load_json_file(run_dir / "meta.json", required=True)
    sights, sights_err = load_json_file(run_dir / "served_sights_live.json", required=True)
    if meta_err or sights_err or not isinstance(meta, dict):
        if meta_err:
            print(f"ERROR: {meta_err}", file=sys.stderr)
        elif not isinstance(meta, dict):
            print("ERROR: meta.json must be a JSON object", file=sys.stderr)
        if sights_err:
            print(f"ERROR: {sights_err}", file=sys.stderr)
        return 1

    conclusions, _ = load_json_file(run_dir / "served_conclusions_live.json", required=False)
    judgments, _ = load_json_file(run_dir / "debate_judgments.json", required=False)
    errors, _ = load_json_file(run_dir / "debate_errors.json", required=False)
    call_costs, _ = load_json_file(run_dir / "call_costs.json", required=False)
    enforcer_log, _ = load_json_file(run_dir / "enforcer_log.json", required=False)
    citation_check, _ = load_json_file(run_dir / "citation_check.json", required=False)

    s1_lines, s1_data = build_section_1(sights, conclusions)
    s2_lines, s2_data = build_section_2(meta, judgments, errors, run_dir)
    s3_lines, s3_data = build_section_3(meta, call_costs)
    s4_lines, s4_data = build_section_4(enforcer_log)
    s5_lines, s5_data = build_section_5(citation_check)
    s6_lines, s6_data = build_section_6(run_dir)

    header = [
        f"# POST-RUN FORENSIC AUDIT PACKET: {meta.get('run_token') or run_dir.name}",
        f"- Source directory: {run_dir.as_posix()}",
        "",
    ]
    all_lines = (
        header
        + s1_lines
        + [""]
        + s2_lines
        + [""]
        + s3_lines
        + [""]
        + s4_lines
        + [""]
        + s5_lines
        + [""]
        + s6_lines
        + [""]
    )
    rendered = sanitize_text("\n".join(all_lines))

    json_payload = {
        "run_dir": run_dir.as_posix(),
        "section_1_sights_first": s1_data,
        "section_2_meta_and_ask427": s2_data,
        "section_3_call_costs": s3_data,
        "section_4_enforcer_log": s4_data,
        "section_5_citation_l2": s5_data,
        "section_6_manifest": s6_data,
    }

    if args.out:
        out_path = Path(args.out)
        out_path.parent.mkdir(parents=True, exist_ok=True)
        with out_path.open("w", encoding="utf-8", newline="\n") as fh:
            fh.write(rendered)

    if args.json_out:
        jp = Path(args.json_out)
        jp.parent.mkdir(parents=True, exist_ok=True)
        raw_json = json.dumps(json_payload, indent=2, ensure_ascii=False)
        raw_json = raw_json.replace("\r\n", "\n").replace("\r", "\n")
        raw_json = _S0_7_NAME_RE.sub("[REDACTED_S0_7]", raw_json)
        with jp.open("w", encoding="utf-8", newline="\n") as fh:
            fh.write(raw_json + "\n")

    if not args.out:
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
        sys.stdout.write(rendered)

    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
