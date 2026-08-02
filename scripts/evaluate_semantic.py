"""
Assess Layer 2 (LLM semantic detection) against a small fixture set of
business-sensitive scenarios that formatted-PII recognizers cannot catch.

Each fixture provides a `must_flag` substring (or a `must_flag_any` list when
a case contains several fragments that would each count as a correct catch):
the case counts as a hit when any SEMANTIC_SENSITIVE span returned by
/api/analyze overlaps one of the target substrings.
This is intentionally a coarse, recall-oriented check - Layer 2 output is
free-form and span boundaries vary between runs, so exact-span scoring would
mostly measure prompt formatting rather than detection ability.

Requires a running web API with an LLM configured (see config.yaml).

Usage:
    .venv/bin/python scripts/evaluate_semantic.py --api-root http://127.0.0.1:8000
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
import urllib.request
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
CASES_PATH = REPO_ROOT / "tests" / "fixtures" / "evaluation" / "semantic_cases.jsonl"
REPORT_DIR = REPO_ROOT / "deliveries" / "evaluation"


def analyze(api_root: str, text: str, language: str) -> tuple[list[dict], float]:
    payload = json.dumps({
        "text": text,
        "language": language,
        "use_llm": True,
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{api_root.rstrip('/')}/api/analyze",
        data=payload,
        headers={"Content-Type": "application/json"},
    )
    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=600) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    elapsed = (time.perf_counter() - t0) * 1000
    return data["entities"], elapsed


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--api-root", default="http://127.0.0.1:8000")
    args = ap.parse_args()

    cases = [json.loads(l) for l in CASES_PATH.open(encoding="utf-8") if l.strip()]

    rows: list[str] = []
    hits = 0
    latencies: list[float] = []
    for case in cases:
        entities, ms = analyze(args.api_root, case["text"], case["language"])
        latencies.append(ms)
        targets = case.get("must_flag_any") or [case["must_flag"]]
        spans = []
        for t in targets:
            start = case["text"].find(t)
            if start != -1:
                spans.append((start, start + len(t)))
        semantic = [e for e in entities if e["category"] == "SEMANTIC_SENSITIVE"]
        hit = any(
            e["start"] < t_end and e["end"] > t_start
            for e in semantic
            for (t_start, t_end) in spans
        )
        hits += hit
        flagged = "; ".join(
            f"\"{e['text'][:40]}\" ({e.get('reason', '')[:30]})" for e in semantic
        ) or "-"
        rows.append(f"| {case['id']} | {case['language']} | "
                    f"{case['dimension_hint']} | {'yes' if hit else 'no'} | {flagged} |")
        print(f"{case['id']}: {'HIT' if hit else 'MISS'} ({ms:.0f} ms) -> {flagged}")

    lines = [
        "# Layer 2 semantic detection evaluation",
        "",
        f"Fixtures: `{CASES_PATH.relative_to(REPO_ROOT)}` ({len(cases)} cases)",
        "",
        f"Target-span hit rate: {hits}/{len(cases)} "
        f"({hits / len(cases):.0%})",
        f"Latency: mean {statistics.mean(latencies):.0f} ms, "
        f"max {max(latencies):.0f} ms",
        "",
        "| Case | Lang | Expected dimension | Hit | Spans flagged (reason) |",
        "|---|---|---|---|---|",
        *rows,
        "",
    ]
    report = "\n".join(lines)
    print()
    print(report)
    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    (REPORT_DIR / "results_layer2_semantic.md").write_text(report, encoding="utf-8")
    print(f"Report written to {REPORT_DIR.relative_to(REPO_ROOT)}/results_layer2_semantic.md")
    return 0


if __name__ == "__main__":
    sys.exit(main())
