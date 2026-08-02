#!/usr/bin/env python3
"""
离线回归：Layer1 类型校正 JSON 合并契约（apply_layer1_type_refine_rows）。

不调用 LLM、不上传网络。从仓库根目录执行：

    python scripts/regress_layer1_type_refinement.py
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from core.detection.layer1_type_refine import apply_layer1_type_refine_rows
from core.types import DetectedEntity

FIXTURE_DIR = ROOT / "tests" / "fixtures" / "layer1_type_refinement"


def _load_entities(raw: list[dict]) -> list[DetectedEntity]:
    out: list[DetectedEntity] = []
    for o in raw:
        out.append(
            DetectedEntity(
                text=o["text"],
                category=o["category"],
                start=int(o["start"]),
                end=int(o["end"]),
                score=float(o.get("score", 0.0)),
                reason=str(o.get("reason", "")),
            )
        )
    return out


def _entity_dict(e: DetectedEntity) -> dict:
    return {
        "text": e.text,
        "category": e.category,
        "start": e.start,
        "end": e.end,
        "score": e.score,
        "reason": e.reason,
    }


def main() -> int:
    if not FIXTURE_DIR.is_dir():
        print(f"Missing fixture dir: {FIXTURE_DIR}", file=sys.stderr)
        return 2

    paths = sorted(FIXTURE_DIR.glob("*.json"))
    if not paths:
        print(f"No JSON fixtures under {FIXTURE_DIR}", file=sys.stderr)
        return 2

    failed = 0
    for path in paths:
        data = json.loads(path.read_text(encoding="utf-8"))
        name = data.get("name", path.stem)
        entities = _load_entities(data["entities"])
        rows = data["llm_rows"]
        allow_drop = bool(data.get("allow_drop", True))
        got = apply_layer1_type_refine_rows(entities, rows, allow_drop=allow_drop)
        exp = _load_entities(data["expected_entities"])
        ok = len(got) == len(exp) and all(
            _entity_dict(a) == _entity_dict(b) for a, b in zip(got, exp)
        )
        if ok:
            print(f"OK  {name}")
        else:
            failed += 1
            print(f"FAIL {name} ({path.name})", file=sys.stderr)
            print("  expected:", [_entity_dict(e) for e in exp], file=sys.stderr)
            print("  got:     ", [_entity_dict(e) for e in got], file=sys.stderr)

    if failed:
        print(f"\n{failed} fixture(s) failed.", file=sys.stderr)
        return 1
    print(f"\nAll {len(paths)} fixture(s) passed.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
