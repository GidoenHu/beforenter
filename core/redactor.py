"""
Redaction strategies: replace detected entities with placeholders, masks, or hashes.
"""

import hashlib
from dataclasses import dataclass

from .detector import DetectedEntity
from .mapper import MappingStore


@dataclass
class RedactionResult:
    redacted_text: str
    mapping_id: str
    mapping: dict[str, str]


def redact(
    text: str,
    entities: list[DetectedEntity],
    strategy: str = "placeholder",
    store: MappingStore | None = None,
) -> RedactionResult:
    """
    Apply redaction to text based on detected entities.

    Strategies:
        - placeholder: [CATEGORY_N] (e.g. [PERSON_1], [EMAIL_2])
        - mask: replace chars with * preserving length
        - hash: short hash of original value

    Entities should be sorted by start position (as returned by detector).
    """
    if not entities:
        return RedactionResult(redacted_text=text, mapping_id="", mapping={})

    category_counters: dict[str, int] = {}
    mapping: dict[str, str] = {}
    replacements: list[tuple[int, int, str]] = []

    for entity in entities:
        count = category_counters.get(entity.category, 0) + 1
        category_counters[entity.category] = count

        if strategy == "placeholder":
            replacement = f"[{entity.category}_{count}]"
        elif strategy == "mask":
            replacement = "*" * len(entity.text)
        elif strategy == "hash":
            h = hashlib.sha256(entity.text.encode()).hexdigest()[:8]
            replacement = f"[#{h}]"
        else:
            replacement = f"[{entity.category}_{count}]"

        mapping[replacement] = entity.text
        replacements.append((entity.start, entity.end, replacement))

    # Apply replacements from end to start to preserve positions
    redacted = text
    for start, end, replacement in reversed(replacements):
        redacted = redacted[:start] + replacement + redacted[end:]

    mapping_id = ""
    if store is not None:
        mapping_id = store.save(mapping)

    return RedactionResult(
        redacted_text=redacted,
        mapping_id=mapping_id,
        mapping=mapping,
    )


def restore(redacted_text: str, mapping: dict[str, str]) -> str:
    """Restore placeholders back to original values."""
    result = redacted_text
    for placeholder, original in mapping.items():
        result = result.replace(placeholder, original)
    return result
