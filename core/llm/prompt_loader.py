"""
Load LLM prompt templates from YAML (see prompts/default.yaml).

Uses string.Template (${name}) so JSON / braces in user content do not collide
with str.format. See docs/designs/202605191200-configuration-and-prompt-assets.md.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from string import Template
from typing import Any

import yaml


def _deep_merge(base: dict[str, Any], override: dict[str, Any]) -> dict[str, Any]:
    out = dict(base)
    for k, v in override.items():
        if k in out and isinstance(out[k], dict) and isinstance(v, dict):
            out[k] = _deep_merge(out[k], v)
        else:
            out[k] = v
    return out


def _substitute(template: str, mapping: dict[str, str]) -> str:
    return Template(template).substitute(mapping)


def _load_yaml_dict(path: Path) -> dict[str, Any]:
    try:
        with open(path, encoding="utf-8") as f:
            return yaml.safe_load(f) or {}
    except (OSError, yaml.YAMLError):
        return {}


@dataclass
class LLMPrompts:
    """Templates and per-task temperatures loaded from prompts/*.yaml."""

    layer2_semantic_system: str
    layer2_semantic_user: str
    layer1_type_refinement_system: str
    layer1_type_refinement_user: str
    optimize_system: str
    optimize_user_plain: str
    optimize_user_with_context: str
    layer2_semantic_temperature: float = 0.1
    layer1_type_refinement_temperature: float = 0.0
    optimize_mode_labels: dict[str, str] = field(default_factory=dict)
    optimize_temperature: float = 0.3

    def format_layer2_semantic(self, *, dimensions_block: str, text: str) -> tuple[str, str, float]:
        m = {"dimensions_block": dimensions_block, "text": text}
        return (
            _substitute(self.layer2_semantic_system, m),
            _substitute(self.layer2_semantic_user, m),
            self.layer2_semantic_temperature,
        )

    def format_layer1_type_refinement(self, *, text: str, entities_json: str) -> tuple[str, str, float]:
        m = {"text": text, "entities_json": entities_json}
        return (
            _substitute(self.layer1_type_refinement_system, m),
            _substitute(self.layer1_type_refinement_user, m),
            self.layer1_type_refinement_temperature,
        )

    def format_optimize(
        self,
        *,
        mode_instructions: str,
        text: str,
        context: str,
    ) -> tuple[str, str, float]:
        m = {"mode_instructions": mode_instructions, "text": text, "context": context}
        if context.strip():
            user = _substitute(self.optimize_user_with_context, m)
        else:
            user = _substitute(self.optimize_user_plain, m)
        return (
            _substitute(self.optimize_system, m),
            user,
            self.optimize_temperature,
        )

    @classmethod
    def from_merged_dict(cls, d: dict[str, Any]) -> LLMPrompts:
        l2 = d.get("layer2_semantic") or {}
        l1 = d.get("layer1_type_refinement") or {}
        opt = d.get("optimize_expression") or {}
        labels = opt.get("mode_labels") or {}
        if not isinstance(labels, dict):
            labels = {}
        mode_labels = {str(k): str(v) for k, v in labels.items()}
        return cls(
            layer2_semantic_system=str(l2.get("system", "")),
            layer2_semantic_user=str(l2.get("user", "")),
            layer2_semantic_temperature=float(l2.get("temperature", 0.1)),
            layer1_type_refinement_system=str(l1.get("system", "")),
            layer1_type_refinement_user=str(l1.get("user", "")),
            layer1_type_refinement_temperature=float(l1.get("temperature", 0.0)),
            optimize_system=str(opt.get("system", "")),
            optimize_user_plain=str(opt.get("user_plain", "")),
            optimize_user_with_context=str(opt.get("user_with_context", "")),
            optimize_mode_labels=mode_labels,
            optimize_temperature=float(opt.get("temperature", 0.3)),
        )


def load_llm_prompts(repo_root: Path, prompts_file: str | None) -> LLMPrompts:
    """
    Load prompts from YAML. ``prompts_file`` is relative to repo_root if not absolute.
    Merges over ``repo_root / "prompts/default.yaml"`` so partial overrides remain valid.
    """
    rel = (prompts_file or "prompts/default.yaml").strip()
    path = Path(rel).expanduser()
    if not path.is_absolute():
        path = (repo_root / path).resolve()

    base = _load_yaml_dict(repo_root / "prompts" / "default.yaml")
    overlay = _load_yaml_dict(path) if path.exists() else {}

    merged = _deep_merge(base, overlay)
    return LLMPrompts.from_merged_dict(merged)
