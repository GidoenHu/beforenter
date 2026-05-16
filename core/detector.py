"""
Sensitive entity detection, wrapping Presidio Analyzer.
"""

from dataclasses import dataclass
from presidio_analyzer import AnalyzerEngine, RecognizerRegistry
from presidio_analyzer.nlp_engine import NlpEngineProvider


@dataclass
class DetectedEntity:
    text: str
    category: str
    start: int
    end: int
    score: float
    reason: str = ""


_engine_cache: dict[str, AnalyzerEngine] = {}


def _get_engine(languages: list[str] | None = None) -> AnalyzerEngine:
    if languages is None:
        languages = ["en", "zh"]

    key = ",".join(sorted(languages))
    if key not in _engine_cache:
        nlp_config = {
            "nlp_engine_name": "spacy",
            "models": [
                {"lang_code": lang, "model_name": f"{lang}_core_web_sm"}
                for lang in languages
            ],
        }
        nlp_engine = NlpEngineProvider(nlp_configuration=nlp_config).create_engine()
        registry = RecognizerRegistry(supported_languages=languages)
        registry.load_predefined_recognizers(nlp_engine=nlp_engine, languages=languages)

        _engine_cache[key] = AnalyzerEngine(
            nlp_engine=nlp_engine,
            registry=registry,
            supported_languages=languages,
        )
    return _engine_cache[key]


def detect(
    text: str,
    language: str = "zh",
    categories: list[str] | None = None,
    score_threshold: float = 0.4,
) -> list[DetectedEntity]:
    """
    Detect sensitive entities in text.

    Args:
        text: Input text to analyze
        language: Language code ('zh', 'en')
        categories: Entity types to detect (None = all available)
        score_threshold: Minimum confidence score to include

    Returns:
        List of detected entities, sorted by position
    """
    engine = _get_engine()

    results = engine.analyze(
        text=text,
        language=language,
        entities=categories,
        score_threshold=score_threshold,
    )

    entities = [
        DetectedEntity(
            text=text[r.start:r.end],
            category=r.entity_type,
            start=r.start,
            end=r.end,
            score=round(r.score, 3),
        )
        for r in results
    ]

    entities.sort(key=lambda e: e.start)
    return entities
