# BeforEnter — Final Presentation Outline

Target length: 12–15 minutes talk + demo, ~15 slides.
Each slide lists: content bullets, visual suggestion, and speaker notes.

---

## Slide 1 — Title

- **BeforEnter: Pre-Submission Text Governance with Multi-Layer PII Detection and Redaction**
- Name, student number, programme, supervisor, date
- One-line tagline: *"See what you are about to expose, before you send it to an AI."*
- Visual: product logo/"B" icon + a blurred chat-window screenshot with a highlighted paste box.

Speaker notes: "Everyone in this room has pasted something into ChatGPT this week. My project is about the two seconds before you press Enter."

## Slide 2 — The everyday blind spot

- Select → paste → Enter is the default AI workflow
- Pasted text is *operational*: tickets, contracts, logs, colleagues' emails
- 48% of translation and 16% of code-editing chats contain PII (WildChat audit, Mireshghallah et al. 2024)
- Visual: three real-looking (fake-data) paste examples: support ticket, HR note, stack trace with a key.

Speaker notes: emphasise the data is not composed for the AI — it already existed for another purpose; that is why it carries passengers.

## Slide 3 — Why this is a real risk, not paranoia

- Models memorise: training-data extraction demonstrated since GPT-2 (Carlini et al. 2021); newer attacks extract 5–10× more (Nakka et al. 2025; Keum et al. 2025)
- Models infer: GPT-4 guesses location/income/sex from plain text at 85% top-1 (Staab et al. 2024)
- Models can't judge context: frontier models reveal secrets humans would keep 39–57% of the time (ConfAIde, Mireshghallah et al. 2024)
- Visual: three-icon row (memorise / infer / misjudge) with one stat each.

Speaker notes: one sentence per stat; do not read the citations aloud, they are on the slide.

## Slide 4 — The gap

- Policies say "don't paste confidential data" — but they don't sit between you and the send button
- Enterprise DLP guards email and file servers, not paste-into-a-web-form (Alneyadi et al. 2016)
- OWASP LLM Top 10 & NIST GenAI Profile both prescribe **input-side sanitisation** — but there's no tool at the moment of action for individuals
- Visual: timeline of a paste with a red "no control here" gap highlighted.

## Slide 5 — BeforEnter: the idea

- A visible checkpoint at the moment of paste: **detect → review → redact → send → restore**
- Local-first: your text is analysed on your machine
- **Asymmetric surfaces:** Web review console = primary delivery; browser extension = same-core companion; OS/mobile global intercept = future form (out of scope)
- Visual: product flow diagram (5 steps, the arrows loop back at "restore") with Web highlighted.

Speaker notes: "Think spell-check, but for secrets — and the website is what we ship and demo first."

## Slide 6 — Architecture

- Layer 1: patterns + checksums + NER (Presidio, spaCy) — milliseconds, offline
- Layer 1.5: LLM relabels/drops Layer 1 findings in context (offsets never move)
- Layer 2: LLM semantic detection — codenames, unannounced plans, figures
- Redactor (placeholder/mask/hash) + reversible local mapping store
- Visual: the layered architecture diagram from dissertation Chapter 4.

Speaker notes: stress the trust topology — cheap trusted layer gates what the expensive untrusted layer sees (same pattern as PAPILLON, NAACL 2025).

## Slide 7 — What the literature dictated

- Hybrid > any single technique (3 systematic reviews + RECAP benchmark)
- Span review > silent rewriting (LLM rewrites delete important content — EMNLP 2025)
- Small local models earn user trust (Rescriber, CHI 2025)
- Nobody handles Chinese/English code-mixed text → my niche
- Visual: 2×2 of the four design principles, each with its citation.

## Slide 8 — Live demo (or backup video)

- Start on Landing → open Review; paste a bilingual support ticket with: email, GB phone, API key, Chinese ID, internal codename
- Show: highlighted spans, reasons on hover, excluding one finding, redacting, mapping ID, Restore view reinflating placeholders
- Mention extension only as companion (optional 10-second aside)
- Visual: the web app itself. Backup: pre-recorded 90-second video.

Speaker notes: script in `demo_video_script.md`. Rehearse the fallback switch (if Wi-Fi/LLM slow, leave "LLM semantic check" unchecked and narrate).

## Slide 9 — How I measured it

- No suitable public corpus → built one: 69 bilingual workplace prompts, 195 labelled spans, 10 categories + negatives
- 100% synthetic identifiers: TEST-NET IPs, Ofcom drama numbers, Luhn-valid test cards, fictional IDs
- Span-level strict scoring (span + type), per category & per language, fixed seed, fully committed
- Visual: one corpus record rendered with its gold spans coloured.

Speaker notes: examiners care about data ethics — say "no real personal data ever touched this project" explicitly.

## Slide 10 — Evaluation drove the engineering

- Baseline strict F1: **0.737** — then diagnosis:
  - API keys & Chinese IDs: no recogniser existed → recall 0
  - `\b` word boundaries don't exist next to Chinese characters → IPs/cards missed, emails over-matched
  - URL fragments double-reported inside emails; NER spans shadowing exact matches
- Visual: table of symptom → diagnosis → fix (from dissertation §6.4).

## Slide 11 — Results

- After fixes: strict F1 **0.956** (precision 0.964 / recall 0.949); all 8 formatted categories at 1.000
- English 0.945, Chinese/code-mixed 0.968 — the bilingual gap is closed
- Layer 1 latency: p50 **7 ms** (fits inside a keystroke)
- Full pipeline with local 3B model: semantic findings pattern-matching cannot express, ~40 s on a 4-core CPU — the honest cost of judgement
- Visual: before/after bar chart + per-category table.

## Slide 12 — What Layer 2 adds

- 10 business-sensitive scenarios (mergers, layoffs, margins, codenames — EN & ZH), zero formatted PII
- Show 2 example hits with the model's own reasons
- Visual: screenshot of a violet semantic highlight with reason tooltip.

## Slide 13 — Limits, stated plainly

- Synthetic corpus bounds generalisation; sensitivity is contextual (Nissenbaum 2004)
- Span redaction ≠ anonymisation: inference from surviving context remains (Staab et al. 2024)
- LLM layer is non-deterministic and slow on CPU
- Visual: three short bullets, lots of white space — signals confidence.

Speaker notes: examiners reward candour; deliver this slide slowly.

## Slide 14 — Contributions & future work

- Working, deployable two-surface product with a governed local core
- Reproducible bilingual evaluation protocol + corpus (reusable by others)
- Evaluation-driven fixes incl. CJK boundary defect in standard tooling
- Next: abstraction strategy, in-page governed flow, response-side scanning
- Visual: 2 columns — "delivered" / "next".

## Slide 15 — Thank you / Q&A

- Repo URL + live demo URL + one-line summary
- Visual: QR code to the deployed site.

**Anticipated questions (prepare answers):**
1. Why not fine-tune a NER model instead of using an LLM layer? (cost/data/maintenance; hybrid literature; small-model sufficiency)
2. What stops the LLM layer itself leaking data? (local by default; BYOK is explicit; only the layer the user enables sees text)
3. How would this scale to a team? (shared config/policy file; central mapping store is future work — and a privacy trade-off)
4. Isn't 69 samples small? (per-span scoring = 195 decisions + 6 negative docs; deterministic generator makes extension cheap; quality over quantity for a labelled gold set)
5. What about images/PDFs? (explicitly out of scope v1; architecture separates finding from transforming, so OCR front-end is additive)
