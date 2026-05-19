"""Shared domain types (no heavy optional deps)."""

from dataclasses import dataclass


@dataclass
class DetectedEntity:
    text: str
    category: str
    start: int
    end: int
    score: float
    reason: str = ""
