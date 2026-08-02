"""
Layer 1 entity-type refinement: LLM-independent merge logic for the JSON row
contract (northstar design §7, path A).
"""

from __future__ import annotations

import re

from ..types import DetectedEntity

_TYPE_TOKEN_RE = re.compile(r"^[A-Z][A-Z0-9_]{0,63}$")


def apply_layer1_type_refine_rows(
    entities: list[DetectedEntity],
    rows: object,
    allow_drop: bool = True,
) -> list[DetectedEntity]:
    """
    Merge Layer1 entities with parsed LLM type-refinement rows (northstar §7 path A JSON contract).
    Used by LLMClient.refine_layer1_entity_types and by offline regression fixtures (no HTTP).

    allow_drop: when False, "drop" rows are downgraded to "keep". Evaluation
    showed that small local models drop genuine findings far too eagerly
    (recall on the synthetic corpus fell from 0.949 to 0.738 with drop
    authority enabled on a 3B model), and in a privacy tool a false negative
    is the costly error. Relabelling remains allowed either way because a
    wrong label is visible to the reviewing user, while a dropped span is not.
    """
    if not entities:
        return []
    if not isinstance(rows, list):
        return list(entities)

    by_id: dict[int, dict] = {}
    for row in rows:
        if not isinstance(row, dict) or "id" not in row:
            continue
        try:
            rid = int(row["id"])
        except (TypeError, ValueError):
            continue
        by_id[rid] = row

    out: list[DetectedEntity] = []
    for i, e in enumerate(entities):
        row = by_id.get(i)
        if row is None:
            out.append(e)
            continue
        action = str(row.get("action", "keep")).lower().strip()
        if action == "drop":
            if allow_drop:
                continue
            action = "keep"
        cat = e.category
        if action == "relabel":
            ft = str(row.get("final_type", "")).strip()
            if _TYPE_TOKEN_RE.fullmatch(ft):
                cat = ft
        reason = str(row.get("reason", "")).strip()
        out.append(
            DetectedEntity(
                text=e.text,
                category=cat,
                start=e.start,
                end=e.end,
                score=e.score,
                reason=reason,
            )
        )
    return out
