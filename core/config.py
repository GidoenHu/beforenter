"""
Configuration management.

Resolution order (first hit wins):
  1. Explicit path passed to load_config()
  2. BEFORENTER_CONFIG environment variable
  3. ./config.yaml (local, gitignored — copy from config.example.yaml)
  4. ./config.example.yaml (tracked template, safe to commit)
  5. Built-in defaults if no file exists
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

import yaml

from .llm.prompt_loader import LLMPrompts, load_llm_prompts

# Repository root (for resolving llm.prompts_file relative paths)
REPO_ROOT = Path(__file__).resolve().parent.parent


@dataclass
class LLMConfig:
    base_url: str = "http://localhost:11434/v1"
    model: str = "qwen2.5:7b"
    api_key: str = ""
    timeout: int = 30
    # LLM prompt YAML, relative to the repository root (see prompts/default.yaml)
    prompts_file: str = "prompts/default.yaml"


_DEFAULT_SENSITIVITY_DIMENSIONS: list[str] = [
    "personal identity information",
    "trade secrets / financial data",
    "internal project names / codenames",
    "undisclosed plans / strategy",
    "credentials / keys / access tokens",
]


@dataclass
class DetectionConfig:
    layer1_enabled: bool = True
    score_threshold: float = 0.4
    layer2_enabled: bool = True
    # LLM review of Layer 1 entity types (northstar §7, path A); adds one LLM round-trip
    layer1_type_refinement_enabled: bool = True
    # Whether refinement may remove findings entirely. Off by default: small
    # local models drop genuine findings too eagerly, and a silent false
    # negative is the costly error in a privacy tool. Relabelling is always
    # allowed because a wrong label stays visible to the reviewing user.
    layer1_type_refinement_allow_drop: bool = False
    # Path B: fold type review into the single Layer 2 call (northstar §7.3);
    # placeholder switch, runtime still uses path A
    layer1_type_refinement_combined_in_layer2: bool = False
    sensitivity_dimensions: list[str] = field(
        default_factory=lambda: list(_DEFAULT_SENSITIVITY_DIMENSIONS)
    )


@dataclass
class OptimizationConfig:
    enabled: bool = False
    modes: list[str] = field(default_factory=lambda: ["clarity", "concise"])


@dataclass
class RedactionConfig:
    """Placeholder ↔ original mappings storage and related defaults."""

    default_strategy: str = "placeholder"
    # If unset or empty: MappingStore uses ~/.beforenter/mappings
    mappings_dir: str | None = None

    def resolved_mappings_dir(self) -> Path | None:
        if self.mappings_dir is None:
            return None
        s = str(self.mappings_dir).strip()
        if not s:
            return None
        return Path(os.path.expandvars(os.path.expanduser(s)))


@dataclass
class AppConfig:
    llm: LLMConfig = field(default_factory=LLMConfig)
    detection: DetectionConfig = field(default_factory=DetectionConfig)
    optimization: OptimizationConfig = field(default_factory=OptimizationConfig)
    redaction: RedactionConfig = field(default_factory=RedactionConfig)
    llm_prompts: LLMPrompts = field(init=False)

    def __post_init__(self) -> None:
        self.llm_prompts = load_llm_prompts(REPO_ROOT, self.llm.prompts_file)


def resolve_config_path(explicit: Path | None = None) -> Path | None:
    """Return path to YAML config file, or None to use built-in defaults."""
    root = Path(__file__).resolve().parent.parent

    if explicit is not None:
        return explicit if explicit.exists() else None

    env = os.environ.get("BEFORENTER_CONFIG", "").strip()
    if env:
        p = Path(env).expanduser()
        return p if p.exists() else None

    local = root / "config.yaml"
    if local.exists():
        return local

    example = root / "config.example.yaml"
    if example.exists():
        return example

    return None


def _resolved_prompts_file(llm_raw: dict) -> str:
    p = llm_raw.get("prompts_file")
    s = str(p).strip() if p is not None else ""
    return s or "prompts/default.yaml"


def load_config(config_path: Path | None = None) -> AppConfig:
    """Load configuration from YAML file."""
    path = resolve_config_path(explicit=config_path)
    if path is None:
        return AppConfig()

    with open(path) as f:
        raw = yaml.safe_load(f) or {}

    llm_raw = raw.get("llm", {})
    detection_raw = raw.get("detection", {})
    optimization_raw = raw.get("optimization", {})
    redaction_raw = raw.get("redaction", {})

    dims = detection_raw.get("sensitivity_dimensions")
    if not dims:
        dims = list(_DEFAULT_SENSITIVITY_DIMENSIONS)

    prompts_file = _resolved_prompts_file(llm_raw)
    llm_cfg = LLMConfig(
        base_url=llm_raw.get("base_url", "http://localhost:11434/v1"),
        model=llm_raw.get("model", "qwen2.5:7b"),
        api_key=llm_raw.get("api_key", ""),
        timeout=llm_raw.get("timeout", 30),
        prompts_file=prompts_file,
    )

    return AppConfig(
        llm=llm_cfg,
        detection=DetectionConfig(
            layer1_enabled=detection_raw.get("layer1_enabled", True),
            score_threshold=detection_raw.get("score_threshold", 0.4),
            layer2_enabled=detection_raw.get("layer2_enabled", True),
            layer1_type_refinement_enabled=detection_raw.get(
                "layer1_type_refinement_enabled", True
            ),
            layer1_type_refinement_allow_drop=detection_raw.get(
                "layer1_type_refinement_allow_drop", False
            ),
            layer1_type_refinement_combined_in_layer2=detection_raw.get(
                "layer1_type_refinement_combined_in_layer2", False
            ),
            sensitivity_dimensions=dims,
        ),
        optimization=OptimizationConfig(
            enabled=optimization_raw.get("enabled", False),
            modes=optimization_raw.get("modes", ["clarity", "concise"]),
        ),
        redaction=RedactionConfig(
            default_strategy=redaction_raw.get("default_strategy", "placeholder"),
            mappings_dir=redaction_raw.get("mappings_dir"),
        ),
    )
