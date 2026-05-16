"""
Local storage for placeholder ↔ original text mappings.
Enables future restoration of redacted content from AI responses.
"""

import json
import uuid
from pathlib import Path


class MappingStore:
    def __init__(self, storage_dir: Path | None = None):
        if storage_dir is None:
            storage_dir = Path.home() / ".beforenter" / "mappings"
        self.storage_dir = storage_dir
        self.storage_dir.mkdir(parents=True, exist_ok=True)

    def save(self, mapping: dict[str, str]) -> str:
        """Save a mapping and return its ID."""
        mapping_id = uuid.uuid4().hex[:12]
        path = self.storage_dir / f"{mapping_id}.json"
        path.write_text(json.dumps(mapping, ensure_ascii=False, indent=2))
        return mapping_id

    def load(self, mapping_id: str) -> dict[str, str] | None:
        """Load a mapping by ID. Returns None if not found."""
        path = self.storage_dir / f"{mapping_id}.json"
        if not path.exists():
            return None
        return json.loads(path.read_text())

    def list_recent(self, limit: int = 20) -> list[str]:
        """List recent mapping IDs, newest first."""
        files = sorted(self.storage_dir.glob("*.json"), key=lambda p: p.stat().st_mtime, reverse=True)
        return [f.stem for f in files[:limit]]
