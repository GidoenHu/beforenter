"""
API routes for the web interface.
Orchestrates Layer 1 (rules+NER) and Layer 2 (LLM semantic) detection, plus redaction.
"""

from pydantic import BaseModel, Field
from fastapi import APIRouter

from core.config import load_config
from core.detector import detect, DetectedEntity
from core.redactor import redact, restore
from core.mapper import MappingStore
from core.llm import LLMClient

router = APIRouter()

config = load_config()
store = MappingStore(storage_dir=config.redaction.resolved_mappings_dir())
llm_client = (
    LLMClient(config.llm)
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


@router.post("/analyze", response_model=AnalyzeResponse)
def analyze_text(req: AnalyzeRequest):
    layers_used = []
    all_entities: list[EntityItem] = []

    layer1_items: list[EntityItem] = []

    # Layer 1: Rule-based + NER
    if config.detection.layer1_enabled:
        layer1_results = detect(
            text=req.text,
            language=req.language,
            categories=req.categories,
            score_threshold=req.score_threshold,
        )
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

    # Layer 1.5: LLM type refinement (northstar §7 path A)
    if (
        req.use_llm
        and llm_client
        and config.detection.layer1_type_refinement_enabled
        and layer1_items
    ):
        try:
            des = [
                DetectedEntity(
                    text=e.text,
                    category=e.category,
                    start=e.start,
                    end=e.end,
                    score=e.score,
                    reason=e.reason,
                )
                for e in layer1_items
            ]
            refined = llm_client.refine_layer1_entity_types(req.text, des)
            layer1_items = [
                EntityItem(
                    text=e.text,
                    category=e.category,
                    start=e.start,
                    end=e.end,
                    score=e.score,
                    reason=e.reason,
                )
                for e in refined
            ]
            layers_used.append("llm_layer1_types")
        except Exception:
            pass

    all_entities.extend(layer1_items)

    # Layer 2: LLM semantic sensitivity
    if req.use_llm and llm_client and config.detection.layer2_enabled:
        try:
            layer2_results = llm_client.detect_semantic_sensitivity(
                text=req.text,
                dimensions=config.detection.sensitivity_dimensions,
            )
            for item in layer2_results:
                # Avoid duplicates with Layer 1 (overlapping spans)
                if not _overlaps_existing(item, all_entities):
                    all_entities.append(EntityItem(
                        text=item["text"],
                        category=item["category"],
                        start=item["start"],
                        end=item["end"],
                        score=0.7,
                        reason=item.get("reason", ""),
                    ))
            layers_used.append("llm_semantic")
        except Exception:
            pass  # LLM failure shouldn't block Layer 1 results

    all_entities.sort(key=lambda e: e.start)
    return AnalyzeResponse(entities=all_entities, layers_used=layers_used)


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
