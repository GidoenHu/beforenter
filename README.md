# BeforEnter

**See what you are about to expose, before you send it to an AI.**

BeforEnter is a local-first text governance tool for the moment that matters most in
everyday AI use: the instant before you press Enter. It detects personally
identifiable information (PII), credentials and semantically sensitive business
content in English and Chinese text, lets you review every finding, and produces a
redacted version that is safe to send — with a stored mapping so redacted values
can be restored later.

## Product surfaces (asymmetric on purpose)

One governed core, two surfaces with unequal roles:

| Surface | Role |
|---|---|
| **Web review console (primary)** | Landing → Review → Restore. Full detect → review → redact → restore loop; the assessable HTTPS demo surface. |
| **Browser extension (companion)** | Same-core *before-Enter* helper on the page you are already on. PII detect→review→redact is the product story; text optimisation is secondary. See `interfaces/browser_extension/README.md`. |

System-level / mobile / desktop global interception is a **future product form** and is not implemented in this repository.

## How detection works

| Layer | Technique | Catches | Needs LLM |
|---|---|---|---|
| 1 | Pattern recognisers + checksum validation + spaCy NER (via Microsoft Presidio) | Emails, phone numbers (multi-region), IPs, URLs, cards, IBANs, API keys/tokens, Chinese resident IDs, names, locations | No |
| 1.5 | LLM type refinement | Relabels Layer 1 findings that are wrong in context (default: may not silently drop) | Yes (optional) |
| 2 | LLM semantic analysis | Unannounced plans, internal codenames, financial figures, customer names — sensitive meaning without a sensitive format | Yes (optional) |

Layer 1 runs entirely offline in milliseconds. Layers 1.5/2 call any
OpenAI-compatible endpoint (local Ollama by default) and fail soft: if no LLM is
available, Layer 1 results are still returned.

Beyond stock Presidio, the engine registers CJK-aware recognisers (the default
word-boundary patterns do not fire next to Chinese characters), credential and
Chinese-ID recognisers, wider phone-number regions, and a span resolver that
prevents nested/duplicate findings (e.g. a URL reported inside an email address).

## Quick start (Web review console)

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

# NER models used by Layer 1
python -m spacy download zh_core_web_sm
python -m spacy download en_core_web_sm

# Optional: local LLM for Layers 1.5/2 (any OpenAI-compatible endpoint works)
# ollama pull qwen2.5:3b

uvicorn interfaces.web.app:app --reload --port 8000
```

Open http://localhost:8000 — Landing first; use **Review** for detect/redact and
**Restore** to reinflate placeholders from a mapping ID. Interactive API docs: `/docs`.
For demos without an LLM, leave **LLM semantic check** unchecked on the Review page.

## Configuration

Only `config.example.yaml` is tracked. For local overrides:

```bash
cp config.example.yaml config.yaml   # gitignored; safe for api_key etc.
```

Resolution order: `BEFORENTER_CONFIG` env var → `./config.yaml` →
`./config.example.yaml` → built-in defaults (`core/config.py`). Configurable:
LLM endpoint/model, detection layer switches, sensitivity dimensions, redaction
strategy, mapping storage directory. LLM prompts live in `prompts/default.yaml`.

## Evaluation

A reproducible offline evaluation suite ships with the repository:

```bash
# regenerate the labelled synthetic corpus (fixed seed, no real PII)
.venv/bin/python scripts/generate_eval_dataset.py

# score Layer 1 offline (per-category / per-language P, R, F1 + latency)
.venv/bin/python scripts/evaluate_detection.py --tag layer1

# score the full pipeline through the running API with an LLM configured
.venv/bin/python scripts/evaluate_detection.py --mode api --use-llm --tag layer1_plus_llm

# assess Layer 2 semantic detection against business-sensitive fixtures
.venv/bin/python scripts/evaluate_semantic.py
```

Reports are written to `deliveries/evaluation/`. The corpus
(`tests/fixtures/evaluation/eval_dataset.jsonl`) is built exclusively from
reserved/fictional identifier ranges (RFC 5737 TEST-NET addresses, Ofcom drama
numbers, `example.com` domains, Luhn-valid test card numbers, invented names), so
no real personal data is processed at any point. The Layer 1 type-refinement
contract also has offline regression fixtures:

```bash
.venv/bin/python scripts/regress_layer1_type_refinement.py
```

## Repository layout

```
core/                 shared engine: detection, redaction, mapping, config, LLM client
interfaces/web/       primary delivery: FastAPI + Landing / Review / Restore console
interfaces/browser_extension/   companion: Chrome MV3 before-Enter helper (TypeScript)
prompts/              LLM prompt templates (versioned separately from config)
scripts/              dataset generator, evaluation harnesses, regression tests
tests/fixtures/       labelled evaluation corpus + regression fixtures
deliveries/           FYP deliverables: dissertation, literature, evaluation,
                      presentation, milestones (see deliveries/README.md)
docs/                 design documents and decision records
```

## Privacy posture

- All detection and redaction run locally; nothing is uploaded by the tool itself.
- Placeholder ↔ original mappings are stored only on the local machine
  (`~/.beforenter/mappings` by default) to enable later restoration.
- The optional LLM layers send text to whatever endpoint *you* configure — local
  Ollama keeps everything on-device; a remote endpoint is your explicit choice.
