"""
API routes for the web interface.
Orchestrates Layer 1 (rules+NER) and Layer 2 (LLM semantic) detection, plus redaction.
"""

import time
from concurrent.futures import ThreadPoolExecutor

from pydantic import BaseModel, Field
from fastapi import APIRouter

from core.config import load_config
from core.detection.detector import detect
from core.types import DetectedEntity
from core.redactor import redact, restore
from core.mapper import MappingStore
from core.llm.client import LLMClient

router = APIRouter()

config = load_config()
store = MappingStore(storage_dir=config.redaction.resolved_mappings_dir())
llm_client = (
    LLMClient(config.llm, config.llm_prompts)
    if (
        config.detection.layer2_enabled
        or config.detection.layer1_type_refinement_enabled
    )
    else None
)


class AnalyzeRequest(BaseModel):
    text: str
    language: str = "zh"
    categories: list[str] | None = None
    score_threshold: float = Field(default=0.4, ge=0.0, le=1.0)
    use_llm: bool = True


class EntityItem(BaseModel):
    text: str
    category: str
    start: int
    end: int
    score: float = 0.0
    reason: str = ""


class AnalyzeResponse(BaseModel):
    entities: list[EntityItem]
    layers_used: list[str]
    # Per-layer wall-clock timings in milliseconds, surfaced for UX and tuning
    timings_ms: dict[str, float] = Field(default_factory=dict)


class RedactRequest(BaseModel):
    text: str
    entities: list[EntityItem]
    strategy: str = "placeholder"


class RedactResponse(BaseModel):
    redacted_text: str
    mapping_id: str
    mapping: dict[str, str]


class OptimizeRequest(BaseModel):
    text: str
    modes: list[str] = ["clarity", "concise"]
    context: str = ""


class OptimizeResponse(BaseModel):
    optimized_text: str


class RestoreRequest(BaseModel):
    text: str
    mapping_id: str


class RestoreResponse(BaseModel):
    restored_text: str


def _entity_items_to_detected(items: list[EntityItem]) -> list[DetectedEntity]:
    return [
        DetectedEntity(
            text=e.text,
            category=e.category,
            start=e.start,
            end=e.end,
            score=e.score,
            reason=e.reason,
        )
        for e in items
    ]


def _detected_to_entity_items(des: list[DetectedEntity]) -> list[EntityItem]:
    return [
        EntityItem(
            text=e.text,
            category=e.category,
            start=e.start,
            end=e.end,
            score=e.score,
            reason=e.reason,
        )
        for e in des
    ]


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze_text(req: AnalyzeRequest):
    t_analyze0 = time.perf_counter()
    layers_used: list[str] = []
    timings_ms: dict[str, float] = {
        "layer1_ms": 0.0,
        "llm_refine_ms": 0.0,
        "llm_semantic_ms": 0.0,
        "llm_parallel_wall_ms": 0.0,
        "analyze_total_ms": 0.0,
    }

    all_entities: list[EntityItem] = []
    layer1_items: list[EntityItem] = []

    # Layer 1: Rule-based + NER
    if config.detection.layer1_enabled:
        t0 = time.perf_counter()
        layer1_results = detect(
            text=req.text,
            language=req.language,
            categories=req.categories,
            score_threshold=req.score_threshold,
        )
        timings_ms["layer1_ms"] = (time.perf_counter() - t0) * 1000
        layer1_items = [
            EntityItem(
                text=e.text,
                category=e.category,
                start=e.start,
                end=e.end,
                score=e.score,
                reason=e.reason,
            )
            for e in layer1_results
        ]
        layers_used.append("rule_ner")

    need_refine = (
        req.use_llm
        and llm_client is not None
        and config.detection.layer1_type_refinement_enabled
        and bool(layer1_items)
    )
    need_semantic = (
        req.use_llm
        and llm_client is not None
        and config.detection.layer2_enabled
    )

    layer1_items_refined = list(layer1_items)
    layer2_results: list[dict] = []

    def _run_refine() -> tuple[list[EntityItem], float, bool]:
        """Returns (items, elapsed_ms, success). On failure, returns original layer1_items."""
        t0 = time.perf_counter()
        if not need_refine or llm_client is None:
            return list(layer1_items), 0.0, False
        try:
            des = _entity_items_to_detected(layer1_items)
            refined = llm_client.refine_layer1_entity_types(
                req.text,
                des,
                allow_drop=config.detection.layer1_type_refinement_allow_drop,
            )
            return _detected_to_entity_items(refined), (time.perf_counter() - t0) * 1000, True
        except Exception:
            return list(layer1_items), (time.perf_counter() - t0) * 1000, False

    def _run_semantic() -> tuple[list[dict], float, bool]:
        t0 = time.perf_counter()
        if not need_semantic or llm_client is None:
            return [], 0.0, False
        try:
            out = llm_client.detect_semantic_sensitivity(
                text=req.text,
                dimensions=config.detection.sensitivity_dimensions,
            )
            return out, (time.perf_counter() - t0) * 1000, True
        except Exception:
            return [], (time.perf_counter() - t0) * 1000, False

    if need_refine and need_semantic:
        t_par = time.perf_counter()
        with ThreadPoolExecutor(max_workers=2) as pool:
            fut_ref = pool.submit(_run_refine)
            fut_sem = pool.submit(_run_semantic)
            ref_items, ref_ms, ref_ok = fut_ref.result()
            sem_items, sem_ms, sem_ok = fut_sem.result()
        timings_ms["llm_parallel_wall_ms"] = (time.perf_counter() - t_par) * 1000
        timings_ms["llm_refine_ms"] = ref_ms
        timings_ms["llm_semantic_ms"] = sem_ms
        layer1_items_refined = ref_items
        layer2_results = sem_items
        if ref_ok:
            layers_used.append("llm_layer1_types")
        if sem_ok:
            layers_used.append("llm_semantic")
    elif need_refine:
        ref_items, ref_ms, ref_ok = _run_refine()
        timings_ms["llm_refine_ms"] = ref_ms
        layer1_items_refined = ref_items
        if ref_ok:
            layers_used.append("llm_layer1_types")
    elif need_semantic:
        sem_items, sem_ms, sem_ok = _run_semantic()
        timings_ms["llm_semantic_ms"] = sem_ms
        layer2_results = sem_items
        if sem_ok:
            layers_used.append("llm_semantic")

    all_entities.extend(layer1_items_refined)

    for item in layer2_results:
        if not _overlaps_existing(item, all_entities):
            all_entities.append(
                EntityItem(
                    text=item["text"],
                    category=item["category"],
                    start=item["start"],
                    end=item["end"],
                    score=0.7,
                    reason=item.get("reason", ""),
                )
            )

    all_entities.sort(key=lambda e: e.start)
    timings_ms["analyze_total_ms"] = (time.perf_counter() - t_analyze0) * 1000
    return AnalyzeResponse(
        entities=all_entities,
        layers_used=layers_used,
        timings_ms=timings_ms,
    )


@router.post("/redact", response_model=RedactResponse)
def redact_text(req: RedactRequest):
    entities = [
        DetectedEntity(
            text=e.text,
            category=e.category,
            start=e.start,
            end=e.end,
            score=e.score,
            reason=e.reason,
        )
        for e in req.entities
    ]
    result = redact(
        text=req.text,
        entities=entities,
        strategy=req.strategy,
        store=store,
    )
    return RedactResponse(
        redacted_text=result.redacted_text,
        mapping_id=result.mapping_id,
        mapping=result.mapping,
    )


@router.post("/optimize", response_model=OptimizeResponse)
def optimize_text(req: OptimizeRequest):
    if not llm_client:
        return OptimizeResponse(optimized_text=req.text)
    optimized = llm_client.optimize_expression(
        text=req.text,
        modes=req.modes,
        context=req.context,
    )
    return OptimizeResponse(optimized_text=optimized)


@router.post("/restore", response_model=RestoreResponse)
def restore_text(req: RestoreRequest):
    mapping = store.load(req.mapping_id)
    if mapping is None:
        return RestoreResponse(restored_text=req.text)
    restored = restore(req.text, mapping)
    return RestoreResponse(restored_text=restored)


def _overlaps_existing(item: dict, existing: list[EntityItem]) -> bool:
    """Check if a new detection overlaps with existing ones."""
    for e in existing:
        if item["start"] < e.end and item["end"] > e.start:
            return True
    return False
