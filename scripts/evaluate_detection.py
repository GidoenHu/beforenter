"""
Score the detection pipeline against the synthetic labelled dataset.

Matching rules:
  * A predicted span counts as a true positive when it overlaps a gold span
    (character overlap > 0) and the normalised categories are compatible.
  * "Detection-only" metrics ignore the category and only ask whether a gold
    span was flagged at all - useful because a wrong label still alerts the
    user in the review UI.
  * Some prediction categories (DATE_TIME, NRP) are excluded from scoring:
    they are not part of the gold schema and flagging them is neither
    rewarded nor punished.

Modes:
  * layer1 (default): call core.detection.detector.detect() in-process.
  * api: POST to a running /api/analyze endpoint; add --use-llm to exercise
    the LLM type-refinement / semantic layer as configured on the server.

Usage:
    .venv/bin/python scripts/evaluate_detection.py
    .venv/bin/python scripts/evaluate_detection.py --mode api --use-llm \
        --api-root http://127.0.0.1:8000 --tag layer1_plus_llm

Reports are written to deliveries/evaluation/ as Markdown and CSV.
"""

from __future__ import annotations

import argparse
import json
import statistics
import sys
import time
from collections import defaultdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT))

DATASET_PATH = REPO_ROOT / "tests" / "fixtures" / "evaluation" / "eval_dataset.jsonl"
REPORT_DIR = REPO_ROOT / "deliveries" / "evaluation"

# Prediction categories outside the gold schema that we neither reward nor
# punish: the synthetic corpus does not label dates, nationality/religion
# groups or organisation names, but flagging them is not an error in a
# privacy-review tool. SEMANTIC_SENSITIVE spans (Layer 2) are assessed
# separately by evaluate_semantic.py against their own fixture set.
IGNORED_PRED_CATEGORIES = {"DATE_TIME", "NRP", "ORGANIZATION", "ORG", "SEMANTIC_SENSITIVE"}

# Maps raw prediction categories onto the gold schema
CATEGORY_ALIASES = {
    "LOC": "LOCATION",
    "GPE": "LOCATION",
    "PER": "PERSON",
    "PHONE": "PHONE_NUMBER",
    "SECRET": "API_CREDENTIAL",
    "CREDENTIAL": "API_CREDENTIAL",
}


def normalise(category: str) -> str:
    c = category.strip().upper()
    return CATEGORY_ALIASES.get(c, c)


def load_dataset() -> list[dict]:
    records = []
    with DATASET_PATH.open(encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                records.append(json.loads(line))
    return records


def predict_layer1(record: dict, score_threshold: float) -> tuple[list[dict], float]:
    from core.detection.detector import detect

    t0 = time.perf_counter()
    entities = detect(
        text=record["text"],
        language=record["language"],
        score_threshold=score_threshold,
    )
    elapsed_ms = (time.perf_counter() - t0) * 1000
    preds = [
        {"start": e.start, "end": e.end, "category": e.category, "text": e.text}
        for e in entities
    ]
    return preds, elapsed_ms


def predict_api(record: dict, score_threshold: float, api_root: str,
                use_llm: bool) -> tuple[list[dict], float]:
    import urllib.request

    payload = json.dumps({
        "text": record["text"],
        "language": record["language"],
        "score_threshold": score_threshold,
        "use_llm": use_llm,
    }).encode("utf-8")
    req = urllib.request.Request(
        f"{api_root.rstrip('/')}/api/analyze",
        data=payload,
        headers={"Content-Type": "application/json"},
    )
    t0 = time.perf_counter()
    with urllib.request.urlopen(req, timeout=600) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    elapsed_ms = (time.perf_counter() - t0) * 1000
    preds = [
        {"start": e["start"], "end": e["end"], "category": e["category"],
         "text": e["text"]}
        for e in data["entities"]
    ]
    return preds, elapsed_ms


def spans_overlap(a: dict, b: dict) -> bool:
    return a["start"] < b["end"] and a["end"] > b["start"]


def score_record(gold: list[dict], preds: list[dict]) -> dict:
    """Greedy overlap matching between gold and predicted spans."""
    preds = [p for p in preds if normalise(p["category"]) not in IGNORED_PRED_CATEGORIES]

    matched_gold_strict: set[int] = set()
    matched_pred_strict: set[int] = set()
    matched_gold_any: set[int] = set()
    matched_pred_any: set[int] = set()

    for gi, g in enumerate(gold):
        for pi, p in enumerate(preds):
            if pi in matched_pred_any or not spans_overlap(g, p):
                continue
            matched_gold_any.add(gi)
            matched_pred_any.add(pi)
            if normalise(p["category"]) == normalise(g["category"]):
                matched_gold_strict.add(gi)
                matched_pred_strict.add(pi)
            break

    # a second pass lets a type-correct prediction claim a gold span whose
    # first overlapping prediction had the wrong type
    for gi, g in enumerate(gold):
        if gi in matched_gold_strict:
            continue
        for pi, p in enumerate(preds):
            if pi in matched_pred_strict:
                continue
            if spans_overlap(g, p) and normalise(p["category"]) == normalise(g["category"]):
                matched_gold_strict.add(gi)
                matched_pred_strict.add(pi)
                break

    per_category = defaultdict(lambda: {"tp": 0, "fn": 0, "fp": 0})
    for gi, g in enumerate(gold):
        cat = normalise(g["category"])
        if gi in matched_gold_strict:
            per_category[cat]["tp"] += 1
        else:
            per_category[cat]["fn"] += 1
    for pi, p in enumerate(preds):
        if pi not in matched_pred_strict and pi not in matched_pred_any:
            per_category[normalise(p["category"])]["fp"] += 1

    return {
        "per_category": per_category,
        "strict": {
            "tp": len(matched_gold_strict),
            "fn": len(gold) - len(matched_gold_strict),
            "fp": len([p for i, p in enumerate(preds) if i not in matched_pred_any]),
        },
        "detection_only": {
            "tp": len(matched_gold_any),
            "fn": len(gold) - len(matched_gold_any),
            "fp": len([p for i, p in enumerate(preds) if i not in matched_pred_any]),
        },
    }


def prf(tp: int, fp: int, fn: int) -> tuple[float, float, float]:
    precision = tp / (tp + fp) if tp + fp else 0.0
    recall = tp / (tp + fn) if tp + fn else 0.0
    f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
    return precision, recall, f1


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--mode", choices=["layer1", "api"], default="layer1")
    ap.add_argument("--api-root", default="http://127.0.0.1:8000")
    ap.add_argument("--use-llm", action="store_true")
    ap.add_argument("--score-threshold", type=float, default=0.4)
    ap.add_argument("--tag", default=None,
                    help="label used in report file names (default: mode)")
    args = ap.parse_args()

    tag = args.tag or args.mode
    records = load_dataset()

    totals_strict = {"tp": 0, "fp": 0, "fn": 0}
    totals_detect = {"tp": 0, "fp": 0, "fn": 0}
    per_category = defaultdict(lambda: {"tp": 0, "fn": 0, "fp": 0})
    per_language = defaultdict(lambda: {
        "strict": {"tp": 0, "fp": 0, "fn": 0},
        "detect": {"tp": 0, "fp": 0, "fn": 0},
    })
    latencies: list[float] = []
    failures: list[str] = []

    for rec in records:
        if args.mode == "layer1":
            preds, ms = predict_layer1(rec, args.score_threshold)
        else:
            preds, ms = predict_api(rec, args.score_threshold, args.api_root,
                                    args.use_llm)
        latencies.append(ms)
        scores = score_record(rec["entities"], preds)

        for key in ("tp", "fp", "fn"):
            totals_strict[key] += scores["strict"][key]
            totals_detect[key] += scores["detection_only"][key]
            per_language[rec["language"]]["strict"][key] += scores["strict"][key]
            per_language[rec["language"]]["detect"][key] += scores["detection_only"][key]
        for cat, c in scores["per_category"].items():
            for key in ("tp", "fp", "fn"):
                per_category[cat][key] += c[key]
        if scores["strict"]["fn"] or scores["strict"]["fp"]:
            failures.append(rec["id"])

    # ------------------------------------------------------------------ report
    lat_sorted = sorted(latencies)
    p50 = lat_sorted[len(lat_sorted) // 2]
    p95 = lat_sorted[int(len(lat_sorted) * 0.95) - 1]
    mean = statistics.mean(latencies)

    sp, sr, sf = prf(totals_strict["tp"], totals_strict["fp"], totals_strict["fn"])
    dp, dr, df_ = prf(totals_detect["tp"], totals_detect["fp"], totals_detect["fn"])

    lines: list[str] = []
    lines.append(f"# Detection evaluation report - {tag}")
    lines.append("")
    lines.append(f"Dataset: `{DATASET_PATH.relative_to(REPO_ROOT)}` "
                 f"({len(records)} samples, "
                 f"{sum(len(r['entities']) for r in records)} gold entities)")
    lines.append(f"Mode: `{args.mode}`"
                 + (f", use_llm={args.use_llm}" if args.mode == "api" else "")
                 + f", score_threshold={args.score_threshold}")
    lines.append("")
    lines.append("## Overall")
    lines.append("")
    lines.append("| Metric set | Precision | Recall | F1 | TP | FP | FN |")
    lines.append("|---|---|---|---|---|---|---|")
    lines.append(f"| Strict (span + type) | {sp:.3f} | {sr:.3f} | {sf:.3f} "
                 f"| {totals_strict['tp']} | {totals_strict['fp']} | {totals_strict['fn']} |")
    lines.append(f"| Detection-only (span) | {dp:.3f} | {dr:.3f} | {df_:.3f} "
                 f"| {totals_detect['tp']} | {totals_detect['fp']} | {totals_detect['fn']} |")
    lines.append("")
    lines.append("## Per language (strict)")
    lines.append("")
    lines.append("| Language | Precision | Recall | F1 | TP | FP | FN |")
    lines.append("|---|---|---|---|---|---|---|")
    for lang in sorted(per_language):
        s = per_language[lang]["strict"]
        p, r, f1 = prf(s["tp"], s["fp"], s["fn"])
        lines.append(f"| {lang} | {p:.3f} | {r:.3f} | {f1:.3f} "
                     f"| {s['tp']} | {s['fp']} | {s['fn']} |")
    lines.append("")
    lines.append("## Per category (strict)")
    lines.append("")
    lines.append("| Category | Precision | Recall | F1 | TP | FP | FN |")
    lines.append("|---|---|---|---|---|---|---|")
    csv_rows = ["category,precision,recall,f1,tp,fp,fn"]
    for cat in sorted(per_category):
        c = per_category[cat]
        p, r, f1 = prf(c["tp"], c["fp"], c["fn"])
        lines.append(f"| {cat} | {p:.3f} | {r:.3f} | {f1:.3f} "
                     f"| {c['tp']} | {c['fp']} | {c['fn']} |")
        csv_rows.append(f"{cat},{p:.3f},{r:.3f},{f1:.3f},{c['tp']},{c['fp']},{c['fn']}")
    csv_rows.append(f"OVERALL_STRICT,{sp:.3f},{sr:.3f},{sf:.3f},"
                    f"{totals_strict['tp']},{totals_strict['fp']},{totals_strict['fn']}")
    csv_rows.append(f"OVERALL_DETECTION_ONLY,{dp:.3f},{dr:.3f},{df_:.3f},"
                    f"{totals_detect['tp']},{totals_detect['fp']},{totals_detect['fn']}")
    lines.append("")
    lines.append("## Latency")
    lines.append("")
    lines.append(f"mean {mean:.0f} ms, p50 {p50:.0f} ms, p95 {p95:.0f} ms "
                 f"(n={len(latencies)}, first call includes model warm-up)")
    lines.append("")
    if failures:
        lines.append(f"Samples with at least one strict error: {len(failures)} "
                     f"({', '.join(failures[:20])}{'...' if len(failures) > 20 else ''})")
        lines.append("")

    report = "\n".join(lines)
    print(report)

    REPORT_DIR.mkdir(parents=True, exist_ok=True)
    (REPORT_DIR / f"results_{tag}.md").write_text(report, encoding="utf-8")
    (REPORT_DIR / f"results_{tag}.csv").write_text("\n".join(csv_rows) + "\n",
                                                   encoding="utf-8")
    print(f"\nReports written to {REPORT_DIR.relative_to(REPO_ROOT)}/results_{tag}.md|.csv")
    return 0


if __name__ == "__main__":
    sys.exit(main())
