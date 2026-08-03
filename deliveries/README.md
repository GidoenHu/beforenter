# deliveries/ — Final Year Project Deliverables

This directory collects every non-code deliverable of the BeforEnter final year
project in one place. Code lives in the repository root (`core/`, `interfaces/`,
`scripts/`, `tests/`); this folder contains the documents and generated evidence
that accompany it.

## Directory map

```
deliveries/
├── README.md                          ← this file
├── MILESTONE-02.md                    ← Stage-2 product-narrative checkpoint (fyp-02)
├── dissertation/
│   └── dissertation.md                ← full dissertation (Markdown master copy)
├── literature/
│   ├── literature_review_papers_summary.csv           ← Zotero-style summary
│   │     (columns: Item Type, Publication Year, Author, Title,
│   │      Publication Title, Abstract Note — matches the sample sheet
│   │      provided by the module; import into Excel/Sheets directly)
│   ├── literature_review_papers_summary_extended.csv  ← working sheet with
│   │     URL/DOI, method, key findings and per-paper relevance notes
│   └── literature_review_papers_summary_harvard.csv   ← extended sheet plus
│         Harvard in-text (parenthetical + narrative) and
│         full reference-list entries aligned to the dissertation
├── evaluation/
│   ├── results_layer1_baseline.md|csv     ← stock engine, before improvements
│   ├── results_layer1_improved.md|csv     ← after evaluation-driven fixes
│   ├── results_layer1_plus_llm.md|csv     ← full pipeline through the API with
│   │                                        a local LLM (qwen2.5:3b via Ollama)
│   └── results_layer2_semantic.md         ← Layer 2 hit-rate on semantic fixtures
├── presentation/
│   ├── slides_outline.md              ← 15-slide deck outline with speaker notes
│   │                                    and anticipated Q&A
│   └── demo_video_script.md           ← scene-by-scene 3-minute demo script
│                                        with exact voice-over lines and demo texts
└── screenshots/
    ├── 01-landing.png                 ← English review console on load
    ├── 02-ui-ready.png                ← demo text pasted, LLM unchecked
    ├── 03-detection-results.png       ← Layer 1 findings highlighted
    └── 04-redacted-output.png         ← placeholder redaction + mapping ID
```

## How the deliverables relate

- **Dissertation ↔ evaluation/**: every number in dissertation Chapter 6 comes
  from a report in `evaluation/`, which is generated (not hand-written) by
  `scripts/evaluate_detection.py` / `scripts/evaluate_semantic.py`. Appendix C
  of the dissertation gives the exact commands to regenerate them.
- **Dissertation ↔ literature/**: every source cited in the dissertation's
  Harvard reference list appears in the literature CSVs, and vice versa. All
  entries were verified against primary sources (publisher pages, ACL
  Anthology, USENIX, IEEE, arXiv) — titles, authors, venues and years are real.
- **Presentation ↔ dissertation**: the slide outline follows the dissertation's
  argument (problem → evidence → design → measurement → limits), and the demo
  script exercises the exact workflow described in Chapters 4–5.

## Summary of project changes made for the FYP (relative to the prototype)

1. **Evaluation infrastructure (new).** Deterministic synthetic bilingual corpus
   (69 records, 195 gold spans, all identifiers from reserved/fictional ranges),
   span-level scorer, semantic fixture scorer, and committed reports.
   Files: `scripts/generate_eval_dataset.py`, `scripts/evaluate_detection.py`,
   `scripts/evaluate_semantic.py`, `tests/fixtures/evaluation/`.
2. **Detection engine improvements (measured).** Credential and Chinese
   resident-ID recognisers; CJK-safe email/URL/IP/card patterns for non-English
   text; wider phone regions + international format; tiered nested-span
   resolution. Strict F1 on the corpus: 0.737 → 0.956.
   File: `core/detection/detector.py` (see git history for the step-by-step
   rationale in commit messages).
3. **English localisation for assessment (changed).** Web UI copy, LLM prompt
   templates (`prompts/default.yaml`), default sensitivity dimensions,
   configuration template and inline comments are now English; the semantic
   prompt explicitly handles mixed Chinese/English input.
4. **Documentation (rewritten).** Root `README.md` rewritten in English with
   quick start, evaluation instructions and privacy posture; this deliverables
   tree added.
5. **Stage-2 product narrative (fyp-02).** Web review console promoted to the
   primary assessable surface (Landing + Review + Restore); browser extension
   demoted to a same-core companion with optimise secondary; OS/mobile global
   interception documented as future form only. See `MILESTONE-02.md`.

## Maintenance notes

- The dissertation master is Markdown; convert to Word/PDF with pandoc when the
  submission template is applied, e.g.
  `pandoc dissertation/dissertation.md -o dissertation.docx`.
- Placeholders still to fill before submission: student/supervisor names on the
  title page and the deployed cloud URL (Chapter title page + Appendix A).
- Regenerating evaluation artefacts changes only `deliveries/evaluation/`;
  reports are deterministic for Layer 1 and may vary slightly for LLM layers
  (non-zero temperature, model version).
- The literature CSVs are UTF-8 with BOM so Excel opens them with correct
  encoding on double-click.
