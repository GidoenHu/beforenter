"""
Sensitive entity detection, wrapping Presidio Analyzer.

Beyond the stock Presidio setup this module:
  * registers the format-based recognizers (email, phone, IP, URL, credit
    card, IBAN) for every configured language, so Chinese/mixed text gets the
    same coverage as English;
  * widens phone-number support to a set of regions relevant to the target
    users (GB, US, CN, SG, IN, DE) instead of the US-centric default;
  * adds custom recognizers for API credentials / access tokens and Chinese
    resident identity numbers, which the predefined set does not cover;
  * resolves nested spans after analysis (e.g. a URL fragment reported inside
    an email address) so the review UI shows one span per finding.
"""

from presidio_analyzer import AnalyzerEngine, Pattern, PatternRecognizer, RecognizerRegistry
from presidio_analyzer.nlp_engine import NlpEngineProvider
from presidio_analyzer.predefined_recognizers import (
    CreditCardRecognizer,
    EmailRecognizer,
    IbanRecognizer,
    IpRecognizer,
    PhoneRecognizer,
    UrlRecognizer,
)

from ..types import DetectedEntity

_engine_cache: dict[str, AnalyzerEngine] = {}

PHONE_REGIONS = ("GB", "US", "CN", "SG", "IN", "DE")

# Vendor-style credential prefixes plus AWS access key IDs. Guards use
# lookarounds rather than \b so they also fire inside CJK text, where
# word-boundary semantics differ.
_CREDENTIAL_PATTERNS = [
    Pattern("openai-style key", r"(?<![A-Za-z0-9])sk-[A-Za-z0-9_-]{16,}(?![A-Za-z0-9])", 0.8),
    Pattern("github token", r"(?<![A-Za-z0-9])gh[pousr]_[A-Za-z0-9]{20,}(?![A-Za-z0-9])", 0.8),
    Pattern("slack token", r"(?<![A-Za-z0-9])xox[baprs]-[A-Za-z0-9-]{10,}(?![A-Za-z0-9])", 0.8),
    Pattern("aws access key id", r"(?<![A-Za-z0-9])AKIA[0-9A-Z]{16}(?![A-Za-z0-9])", 0.8),
    Pattern("bearer token", r"(?i)(?<=bearer\s)[A-Za-z0-9._~+/-]{20,}=*", 0.6),
]

# 18-digit Chinese resident identity number: 6-digit region, birth date,
# 3-digit sequence, check digit (0-9 or X).
_CN_ID_PATTERN = Pattern(
    "cn resident id",
    r"(?<!\d)[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![\dXx])",
    0.6,
)

# International-format numbers (+country code). libphonenumber rejects some
# reserved/fictional ranges as "possible but not valid", yet anything shaped
# like a phone number in pasted text still deserves review.
_INTL_PHONE_PATTERN = Pattern(
    "international phone",
    r"(?<![\d+])\+\d{1,3}(?:[ -]?\d{2,6}){2,4}(?!\d)",
    0.5,
)

# CJK-friendly variants of the format recognizers. The stock Presidio
# patterns rely on \b word boundaries, which do not exist between a CJK
# character and an ASCII letter/digit: in Chinese text the stock email
# pattern swallows preceding characters ("注册邮箱是user@example.com" becomes
# one span) and the IP pattern does not fire at all. These patterns use
# explicit ASCII character classes and lookarounds instead.
_CJK_EMAIL_PATTERN = Pattern(
    "email (cjk-adjacent)",
    r"(?<![A-Za-z0-9._%+-])[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}(?![A-Za-z0-9-])",
    1.0,
)
_CJK_URL_PATTERN = Pattern(
    "url (cjk-adjacent)",
    r"(?i)(?<![A-Za-z0-9])(?:https?://|www\.)[A-Za-z0-9._~:/?#\[\]@!$&'()*+,;=%-]*[A-Za-z0-9/]",
    0.6,
)
_CJK_IP_PATTERN = Pattern(
    "ipv4 (cjk-adjacent)",
    r"(?<![\d.])(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(?:\.(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}(?![\d.])",
    0.6,
)
_CJK_CREDIT_CARD_PATTERN = Pattern(
    "credit card (cjk-adjacent)",
    r"(?<![\d-])(?:\d[ -]?){12,18}\d(?![\d-])",
    0.3,
)


def _build_registry(nlp_engine, languages: list[str]) -> RecognizerRegistry:
    registry = RecognizerRegistry(supported_languages=languages)
    registry.load_predefined_recognizers(nlp_engine=nlp_engine, languages=languages)

    for lang in languages:
        # phone numbers for the regions our users actually paste
        registry.add_recognizer(
            PhoneRecognizer(supported_language=lang, supported_regions=PHONE_REGIONS)
        )
        registry.add_recognizer(
            PatternRecognizer(
                supported_entity="PHONE_NUMBER",
                patterns=[_INTL_PHONE_PATTERN],
                supported_language=lang,
                name=f"IntlPhoneRecognizer_{lang}",
            )
        )
        registry.add_recognizer(
            PatternRecognizer(
                supported_entity="API_CREDENTIAL",
                patterns=_CREDENTIAL_PATTERNS,
                supported_language=lang,
                name=f"ApiCredentialRecognizer_{lang}",
            )
        )
        registry.add_recognizer(
            PatternRecognizer(
                supported_entity="CN_ID_NUMBER",
                patterns=[_CN_ID_PATTERN],
                supported_language=lang,
                name=f"CnIdRecognizer_{lang}",
            )
        )
        if lang == "en":
            continue
        # format-based coverage for non-English text, with CJK-safe boundaries;
        # CreditCardRecognizer keeps its Luhn checksum validation
        registry.add_recognizer(
            EmailRecognizer(
                patterns=[_CJK_EMAIL_PATTERN], supported_language=lang
            )
        )
        registry.add_recognizer(
            UrlRecognizer(patterns=[_CJK_URL_PATTERN], supported_language=lang)
        )
        registry.add_recognizer(
            IpRecognizer(patterns=[_CJK_IP_PATTERN], supported_language=lang)
        )
        registry.add_recognizer(
            CreditCardRecognizer(
                patterns=[_CJK_CREDIT_CARD_PATTERN], supported_language=lang
            )
        )
        registry.add_recognizer(IbanRecognizer(supported_language=lang))

    return registry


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
        registry = _build_registry(nlp_engine, languages)

        _engine_cache[key] = AnalyzerEngine(
            nlp_engine=nlp_engine,
            registry=registry,
            supported_languages=languages,
        )
    return _engine_cache[key]


# Categories produced by statistical NER rather than format patterns. Their
# span boundaries are fuzzy, so on conflict the precise pattern match wins.
_NER_CATEGORIES = {"PERSON", "LOCATION", "ORGANIZATION", "NRP", "DATE_TIME"}


def _resolve_nested(entities: list[DetectedEntity]) -> list[DetectedEntity]:
    """
    Resolve overlapping spans so the review UI shows one span per finding:

      * an NER span that intersects a pattern-based span is dropped (e.g.
        spaCy labelling "IP 198.51.100.7" as ORGANIZATION, or an access token
        as PERSON, must not shadow the exact match);
      * within the same tier, a span fully contained in a longer one is
        dropped (e.g. URL fragments reported inside an email address);
      * exact duplicates keep the highest-scoring label.
    """
    kept: list[DetectedEntity] = []
    for e in entities:
        redundant = False
        for other in entities:
            if other is e:
                continue
            overlaps = other.start < e.end and other.end > e.start
            if not overlaps:
                continue
            e_is_ner = e.category in _NER_CATEGORIES
            other_is_ner = other.category in _NER_CATEGORIES
            if e_is_ner and not other_is_ner:
                redundant = True
                break
            if other_is_ner and not e_is_ner:
                continue
            same_span = other.start == e.start and other.end == e.end
            if same_span:
                if (other.score, other.category) > (e.score, e.category):
                    redundant = True
                    break
            elif other.start <= e.start and other.end >= e.end:
                redundant = True
                break
        if not redundant:
            kept.append(e)
    return kept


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

    entities = _resolve_nested(entities)
    entities.sort(key=lambda e: e.start)
    return entities
