# BeforEnter: Pre-Submission Text Governance with Multi-Layer PII Detection and Redaction

**Final Year Project Dissertation**

| | |
|---|---|
| Programme | BSc (Hons) Computer Science |
| Institution | University of East London |
| Student | Jacky |
| Student Number | S1035 |
| Supervisor | [Supervisor Name] |
| Date | August 2026 |
| Word count (main body) | ≈ 11,020 (literature review ≈ 3,125) |

Deployed demonstration: *[cloud URL to be inserted at deployment]* · Source code: `https://github.com/GidoenHu/beforenter`

---

## Abstract

Large language models (LLMs) are now embedded in everyday work through the browser: people paste support tickets, HR notes, contracts and debug logs into chat interfaces to draft, translate and summarise. This habit creates a governance blind spot: between what users intend to share with an AI service and what they actually paste, there is frequently personally identifiable information (PII), credentials or confidential business content, and no tool sits between the user and the send button. This project designs, implements and evaluates **BeforEnter**, a local-first system that inserts a visible checkpoint at the moment before submission. A shared core engine combines a fast pattern-and-NER detection layer (built on Microsoft Presidio and spaCy, extended with credential, Chinese resident-ID and CJK-aware recognisers), an optional LLM layer that refines entity types and detects semantically sensitive content, and span-based redaction with reversible placeholder mappings. The **primary product surface** is a web review console (Landing → Review → Restore) that can be demonstrated over HTTPS; a Chrome (Manifest V3) browser extension reuses the same core as a *before-Enter* companion for in-page PII detect→review→redact, with text-optimisation demoted to a secondary convenience. Operating-system, mobile and desktop global interception are treated as future product forms and are out of scope. The system was evaluated on a purpose-built synthetic bilingual corpus of 69 workplace-style prompts containing 195 labelled sensitive spans, constructed entirely from reserved and fictional identifier ranges. Evaluation-driven engineering raised strict span-and-type F1 from 0.737 (stock configuration) to 0.956, with Layer 1 median latency of 7 ms; the LLM layers, served by a locally hosted 3-billion-parameter model, added semantic findings that pattern matching cannot express. The project demonstrates that a practical, auditable pre-submission control can be built from open components and run on commodity hardware, and contributes a reproducible evaluation protocol for bilingual sensitive-text detection.

**Keywords:** privacy, PII detection, redaction, large language models, data loss prevention, web review console, contextual integrity

---

## Acknowledgements

I would like to thank my supervisor for their guidance throughout this project, and the maintainers of the open-source projects on which this work builds, in particular Microsoft Presidio, spaCy, FastAPI and Ollama.

---

## Table of Contents

1. [Introduction](#1-introduction)
   1.1 [Background](#11-background) · 1.2 [Problem Statement](#12-problem-statement) · 1.3 [Aim](#13-aim) · 1.4 [Objectives](#14-objectives) · 1.5 [Rationale](#15-rationale)
2. [Literature Review](#2-literature-review)
   2.1 [The risk landscape: what happens to submitted text](#21-the-risk-landscape-what-happens-to-submitted-text) · 2.2 [User behaviour: how disclosure actually happens](#22-user-behaviour-how-disclosure-actually-happens) · 2.3 [Detection and de-identification techniques](#23-detection-and-de-identification-techniques) · 2.4 [User-facing prompt sanitisation systems](#24-user-facing-prompt-sanitisation-systems) · 2.5 [Governance frameworks and regulation](#25-governance-frameworks-and-regulation) · 2.6 [Synthesis and gap analysis](#26-synthesis-and-gap-analysis)
3. [Methodology](#3-methodology)
4. [Requirements and Design](#4-requirements-and-design)
5. [Implementation](#5-implementation)
6. [Testing and Evaluation](#6-testing-and-evaluation)
7. [Legal, Social, Ethical and Professional Considerations](#7-legal-social-ethical-and-professional-considerations)
8. [Conclusions and Future Work](#8-conclusions-and-future-work)
9. [References](#9-references)
10. [Appendices](#10-appendices)

---

## 1. Introduction

### 1.1 Background

Generative AI assistants such as ChatGPT, Microsoft Copilot and Claude have become part of the ordinary rhythm of office and student work. The dominant interaction pattern is strikingly uniform: select text somewhere, paste it into a chat window in the browser, and press Enter. The pasted material is rarely composed for the assistant; it is operational text that already existed for another purpose — a customer support thread, a fragment of a contract, a stack trace with connection strings, a colleague's email that needs translating. Empirical audits of real user–chatbot conversations confirm how routine this is: in the WildChat corpus of one million user–GPT interactions, personally identifiable information appeared in 48% of translation tasks and 16% of code-editing tasks — contexts users do not think of as "sharing personal data" at all (Mireshghallah et al., 2024a).

At the same time, organisations face rising expectations around data protection. The UK GDPR's data-minimisation principle applies to what is sent into AI services, not only what is stored (Information Commissioner's Office, 2023); the EU's AI Act attaches further obligations to systems that process personal data (European Parliament and Council of the European Union, 2024); and both the OWASP Top 10 for LLM Applications and NIST's Generative AI Profile now rank sensitive information disclosure among the leading risks of the technology and explicitly recommend sanitising data before it enters models (OWASP, 2025; National Institute of Standards and Technology, 2024).

Work on BeforEnter began before this project as two personal prototypes: a local web application implementing an early multi-layer detection pipeline, and a browser extension originally centred on prompt-based text improvement. This dissertation re-centres that starting point around a single product narrative — **governed core → web review console as the assessable primary delivery → browser extension as a same-core companion → system-wide interception as future form** — and turns it into an engineered, evaluated and documented system: requirements are grounded in the literature, the detection engine is measured against a labelled bilingual corpus and improved where measurement showed weakness, and the web console is packaged for HTTPS demonstration and assessment.

### 1.2 Problem Statement

The core problem is **uncontrolled disclosure of sensitive content at pre-submission time**: users paste operational text into third-party AI services without a reliable, visible step that identifies and removes PII, credentials, or confidential business wording before the text leaves their control.

Four factors make the problem persistent:

1. **Behaviour outpaces policy.** Acceptable-use policies say "do not paste confidential data", but they do not sit between the user and the send button. Interview and log studies show users knowingly trade privacy for utility and hold inaccurate mental models of what happens to prompt data (Zhang et al., 2024).
2. **Traditional controls miss the channel.** Enterprise data-loss prevention was designed for email, file transfer and managed endpoints; surveys of DLP systems catalogue exactly the unstructured, novel egress channels — such as arbitrary paste into a third-party web form — where these systems are weakest (Alneyadi, Sithirasenan and Muthukkumarasamy, 2016).
3. **Trusting the model is not a control.** Benchmarks grounded in contextual-integrity theory show that even frontier models reveal information in contexts where humans would withhold it, 39–57% of the time (Mireshghallah et al., 2024b); asking the assistant to "ignore the private bits" is hope, not governance.
4. **Submission is irreversible.** Once text reaches an external API it may be retained, used for fine-tuning, and later extracted: memorised training data — including personal identifiers — can be recovered from deployed models by crafted prompts (Carlini et al., 2021; Kim et al., 2023; Nakka et al., 2025; Keum et al., 2025).

What is missing is a tool that meets users *in the moment of paste*, shows them concretely what is sensitive in the specific text in front of them, and makes producing a safer version a one-click action rather than a manual chore.

### 1.3 Aim

The aim of this project is to **design, implement, evaluate and prepare for deployment BeforEnter: a locally running governed core that performs multi-layer sensitive-content detection and span-based, reversible redaction on bilingual (English/Chinese) text, delivered primarily as a web review console suitable for HTTPS demonstration, with a browser extension as a same-core before-Enter companion — so that everyday LLM users can see and control what they expose before pressing Enter.**

The topic of interest is privacy- and compliance-oriented text governance for safe everyday use of LLMs — not building another chatbot, not shipping a second equally mature product in the extension, and not implementing OS-/mobile-level global interception in this dissertation — but building the step *before enter* that individuals and small teams can realistically adopt and assessors can exercise end-to-end.

### 1.4 Objectives

For the project to succeed, the following objectives were set:

1. To research current literature on LLM privacy risk, free-text de-identification and user-facing prompt sanitisation, and to derive system requirements from it.
2. To implement a layered detection pipeline: fast pattern rules and NER first; optional LLM adjudication for type refinement and semantic sensitivity second; with merged results presented on the original text.
3. To provide span-based redaction (placeholder, mask, or hash) with a user-visible preview and per-finding opt-out, plus reversible placeholder↔original mappings stored locally.
4. To support bilingual and code-mixed input (English, Chinese, and mixed text), which the literature identifies as an under-served case.
5. To build a labelled synthetic evaluation corpus containing no real personal data, and to report precision, recall, F1 and latency per category and per language.
6. To use the evaluation results to drive measurable improvement of the detection engine, and to document the before/after effect of each change.
7. To ship the **web review console** (Landing + Review + Restore) as the primary assessable surface, deployable over HTTPS, and to keep the browser extension aligned as a same-core companion focused on PII detect→review→redact (with text-optimisation demoted).
8. To document scope, limitations, and data-handling honestly — including what span redaction cannot protect against, and that system-level / mobile / desktop global interception remains future work, out of this project's implementation scope.

### 1.5 Rationale

This project should be undertaken because the need is present in daily life, the target users demonstrably exist, and a usable product plus an honest evaluation can be delivered within a final-year timeline.

**The need is practical, not theoretical.** Any group that has adopted browser-based AI assistants has already created this risk surface, because paste is the default action. The harm scenario is not primarily a malicious attacker; it is a support agent, developer or student who pastes once too much on a Friday evening. Industry frameworks now name this exact failure mode and recommend input-side sanitisation as the control (OWASP, 2025; National Institute of Standards and Technology, 2024).

**The users are real and include the author.** First users are people who already work this way: bilingual office staff, customer-support drafters, developers with log fragments, students — and their team leads, who benefit from a screen that shows *which spans* were flagged rather than a black-box claim that "the AI will be careful." BeforEnter is deliberately scoped as a habit at paste time — like spell-check at publish time — not as an enterprise DLP replacement.

**The product shape is deliberately asymmetric.** The **web review console** is the primary delivery: it hosts the full detect→review→redact→restore loop, is easy to demonstrate over HTTPS, and is the surface against which the evaluation story is told. The **browser extension** meets users on the page they are already on and reuses the same core for before-Enter PII control; text-optimisation modes are retained only as a convenience path, not as a co-equal product. System-wide interception (OS keystroke hooks, mobile keyboards, desktop agents) would match "before every Enter" even more literally, but that form is recorded as future work and is not implemented here — necessity and assessability take priority over surface count.

**The approach is supported by evidence.** Reviews of free-text de-identification consistently find hybrid systems — rules plus statistical or neural recognisers, increasingly with LLM assistance — strongest (Negash et al., 2023; Kovačević et al., 2024; Rajgarhia et al., 2025), and recent user studies show that span-level, user-led review with small local models earns user trust (Zhou et al., 2025). The project therefore contributes a deployed application and a reproducible evaluation, not a speculative architecture.

**Scope is kept credible.** Version one deliberately does not claim: formal legal certification, scanning of PDFs or images, or proxying of every LLM vendor. It solves one clear moment — *before enter* — well enough to deploy, demonstrate, measure and improve.

---

## 2. Literature Review

This review examines five bodies of work that jointly define the design space for a pre-submission text governance tool: (i) technical evidence about what happens to text after it is submitted to an LLM service; (ii) behavioural evidence about how users actually disclose; (iii) the state of the art in detecting and removing sensitive content from free text; (iv) the emerging class of user-facing prompt-sanitisation systems most directly comparable to BeforEnter; and (v) the governance frameworks and regulation that make input-side controls an obligation rather than a preference. A tabulated summary of the reviewed papers accompanies this dissertation (`deliveries/literature/literature_review_papers_summary.csv`), and the chapter closes with a gap analysis that motivates the system built in Chapters 4–6.

### 2.1 The risk landscape: what happens to submitted text

The foundational result in this area is that language models memorise and can regurgitate verbatim fragments of their training data. Carlini et al. (2021) demonstrated black-box extraction of hundreds of verbatim training sequences from GPT-2, including names, contact details and other personal data, and observed that unique-looking strings — precisely the shape of identifiers, keys and account numbers — are especially at risk. This turned "the model might remember what you typed" from a hypothetical into a demonstrated attack, and later work has only widened the aperture. Kim et al. (2023) built ProPILE, a probing framework with which a data subject can test whether their own PII is surfaced by a model, showing that substantial amounts of PII in the training corpus can be disclosed through strategically crafted prompts. Lukas et al. (2023) formalised three classes of PII leakage — extraction, inference and reconstruction — and made two findings of direct relevance to this project: scrubbing training text reduces but does not eliminate leakage, because scrubbing is imperfect and must trade disclosure against utility; and even sentence-level differential privacy still leaked around 3% of PII sequences in their experiments. Their game-based definitions are also useful beyond the attack literature: they separate *extraction* (the model emits a known PII string), *inference* (the model answers a question about a person whose data was in training) and *reconstruction* (the model completes a partial identifier). A pre-submission tool cannot prevent extraction of already-trained data, but it can prevent today's paste from becoming tomorrow's training example — which is the threat model of this project.

Two recent studies sharpen the picture from the attacker's side. Nakka et al. (2025) benchmarked extraction attacks under standardised conditions and found that the single-query attacks used in earlier evaluations *underestimate* leakage: with repeated, diverse querying and iterative learning, extraction rates rose up to fivefold against pretrained models, and fine-tuned models were more vulnerable still. Keum et al. (2025) showed that an adversary who optimises prompts systematically — rather than handcrafting them — extracts thousands more email addresses, phone numbers and names from fine-tuned models than prior attacks. The direction of travel is clear: as attack methodology matures, the effective risk attached to any personal data that has entered a training or fine-tuning pipeline increases retroactively. For a student or small-team user of a commercial chat interface, the practical implication is that the retention and fine-tuning policies of the *provider* become part of the user's threat surface, and the only moment the user fully controls is the moment before submission.

Memorisation, however, is not the whole risk. Staab et al. (2024) demonstrated that frontier LLMs can *infer* personal attributes — location, income, sex — from unstructured text supplied at inference time, at up to 85% top-1 accuracy and at a fraction of the cost of human profilers, and that naive text anonymisation is largely ineffective against such inference. This finding is especially important for product design: it means that a tool which only redacts formatted identifiers can still leave enough contextual residue for a capable model to recover attributes. The honest product response is not to claim "anonymisation" but to make every redaction visible and to document inference as a residual risk — which is the stance taken in Chapters 6 and 7.

In a complementary line, Mireshghallah et al. (2024b) tested whether models can reason about what *should* stay private using ConfAIde, a benchmark grounded in Nissenbaum's (2004) theory of contextual integrity — the idea that privacy is appropriate information flow relative to contextual norms. Even GPT-4 revealed information in contexts where humans would withhold it 39% of the time. Defence research is active — for example Kuo et al. (2025) remove specific memorised PII from a model by selective forgetting with negligible utility loss — but such training-time interventions require access to the model and do nothing for the employee pasting today's ticket into a third-party API. Broader surveys of LLM security and privacy place these findings in a lifecycle view: input sanitisation, training-time scrubbing, serving-time filtering and post-hoc unlearning are complementary layers, none of which is sufficient alone (Yao et al., 2024; Das, Amini and Wu, 2025).

Taken together, this body of work supports a specific engineering conclusion: the only point where the user retains full control is *before submission*. Post-hoc controls (retention policies, unlearning, provider assurances) are all partial, and the receiving model cannot be trusted to exercise contextual judgement on the user's behalf.

### 2.2 User behaviour: how disclosure actually happens

If the technical literature explains why disclosure is costly, the human-computer interaction literature explains why it keeps happening. Zhang et al. (2024) combined analysis of real ChatGPT conversations with semi-structured interviews and found users navigating a constant privacy–utility–convenience trade-off with flawed instruments: participants held erroneous mental models of how conversational data is processed (many believed prompt content was discarded or "not really read"), dark patterns discouraged use of privacy controls, and the human-likeness of the interaction itself encouraged disclosure. Notably, several participants described the trade as "a fair game" — a resignation the authors argue is unwarranted given how little users actually understood about the flows involved. The design implication is sharp: education and policy alone are insufficient, because the failure mode is not ignorance but *friction asymmetry*. Pasting is free; careful redaction by hand is costly; any tool that hopes to change behaviour must sit in the paste path and make the careful option the cheaper one.

Mireshghallah et al. (2024a) quantified disclosure at scale in the WildChat corpus of one million real user–GPT interactions. Two findings shape this project directly. First, PII appears most often in *task* contexts users regard as mundane — 48% of translation conversations and 16% of code-editing conversations contained PII — which is precisely BeforEnter's target workflow of bilingual office users polishing and translating operational text. Second, detector-style PII scanning alone was insufficient: much of what users disclosed that could harm them (health details, employment conflicts, business plans) carried no detectable *format*, only sensitive *meaning*. The authors call explicitly for "nudging mechanisms" at input time. A third, subtler finding is that disclosure rates vary by task framing: role-play and jailbreak-style prompts produce different sensitivity profiles from "summarise this email". A general-purpose pre-submission tool therefore cannot assume a single sensitivity schema; it needs configurable dimensions and a review step that lets users override the tool's judgement for the task at hand.

Dou et al. (2024) moved from measurement to intervention on the adjacent problem of social-media self-disclosure: a fine-tuned detector over a 19-category taxonomy of self-disclosure spans achieved over 65% partial-span F1, and — importantly for interface design — 82% of study participants viewed span-level detection positively, while user feedback pushed the authors towards *abstraction* (rephrasing "I'm 16F" as "I'm a teenage girl") rather than deletion, preserving utility while reducing specificity. The lesson for BeforEnter is that users accept span-level flagging, want choice over the transformation applied, and reject tools that silently destroy meaning. Abstraction is recorded as future work in Chapter 8; the first version ships three reversible strategies (placeholder, mask, hash) that keep the transformation auditable.

### 2.3 Detection and de-identification techniques

The most mature body of evidence on removing sensitive content from free text comes from clinical de-identification, where the task has been studied for two decades under HIPAA and GDPR pressure. Three reviews bracket the field's trajectory. Negash et al. (2023), reviewing eighteen prior reviews, categorise methods into rule-based, machine learning, deep learning and combinations, and conclude that *hybrid* approaches are the most promising direction. Kovačević et al. (2024) trace the technical shift from rules to transformer-based NER across 2010–2023 and identify the persistent open problems as cross-institution generalisation and low-resource languages. Faustini et al. (2025) extend the survey across free text, tabular data and images, and make an observation of particular relevance here: almost all systems target English only, and almost none handle *code-mixing* — more than one language in the same sentence — even though this is exactly how bilingual professionals write. For a project whose first users include bilingual Chinese–English office workers, that gap is not a detail; it is a design requirement (NFR5 in Chapter 4).

On the engineering side, Microsoft's open-source Presidio toolkit (Microsoft, 2018) embodies the architectural pattern most cited in practice: a registry of independent recognisers (regular expressions with checksum validators, deny-lists, NER models) produces typed, scored spans, and a separate anonymiser applies transformations to those spans. The separation of *finding* from *transforming* supports auditable redaction policies and per-type operators, and is the reason Presidio was chosen as the foundation of BeforEnter's Layer 1 (Chapter 4). It also makes evaluation tractable: when finding and transforming are separated, precision and recall of detection can be measured independently of the aesthetic of the redacted output.

The limits of any fixed toolkit, however, are visible in the multilingual evaluations. Rajgarhia et al. (2025) benchmark RECAP, a hybrid of deterministic regexes and context-aware LLM prompting across thirteen locales, and report that the hybrid outperforms fine-tuned NER baselines by 82% and zero-shot LLMs by 17% in weighted F1 — with the gains concentrated exactly where rules alone are brittle (ambiguous, context-dependent types) and where LLMs alone are unreliable (strict formats, span boundaries). Their three-phase refinement pipeline — disambiguation, span consolidation, contextual filtering — closely parallels the layered architecture this project had prototyped independently, and their emphasis on recall ("false negatives risk direct data exposure; false positives risk over-redaction") frames the metric trade-offs used in Chapter 6. The RECAP result also foreshadows an implementation finding of this project: when a small local LLM was given authority to *drop* Layer 1 findings, recall fell sharply (Section 6.5). Hybrid is not "add an LLM and trust it"; hybrid is "use each component for what it is good at, and constrain the others".

A caution against the fashionable alternative — handing the whole text to an LLM and asking for a rewritten "safe" version — comes from Aghakasiri et al. (2025). Surveying LLM-based de-identification, they show that near-perfect headline scores can conceal a serious failure mode: false positives that delete *clinically relevant* content, rated high-severity by physicians, with standard metrics structurally blind to the loss. Their proposed remedy is retention-oriented evaluation; the design remedy adopted in this project is stronger: never rewrite silently. BeforEnter shows every span, lets the user exclude any finding, and applies only span-local transformations, so the reviewed text differs from the original exactly where the user agreed it should.

Finally, the choice of *reversible* redaction is informed by the same literature. Placeholder mapping ([PERSON_1] ↔ "Amelia Chen") preserves discourse coherence for the downstream model — the assistant can still refer to "[PERSON_1]" consistently — and allows the response to be re-personalised locally, a pattern also adopted by Rescriber (Zhou et al., 2025) and supported by Presidio's operator model (Microsoft, 2018). Mask and hash strategies are retained as alternatives for users who prefer length-preserving or correlatable redaction without a recoverable mapping.

### 2.4 User-facing prompt sanitisation systems

A small but fast-growing class of systems shares BeforEnter's exact deployment point: between the user and a web LLM interface. Casper (Chong et al., 2025) is a Chrome extension that sanitises prompts entirely on-device with a three-layer mechanism — rule-based filters, an ML named-entity recogniser, and a browser-hosted local LLM for topic identification — reporting 92.6% PII-filtering accuracy on synthesised and real prompts, and 92% successful pseudonymisation with moderate response-similarity preservation. Its architecture is the closest published relative of BeforEnter's Layer 1 → Layer 2 stack, and its evaluation on both synthesised and real prompts is a methodological model this project follows (synthetic corpus for reproducible span metrics; manual demos on realistic mixed text for qualitative evidence).

Rescriber (Zhou et al., 2025) approaches the same point from an HCI angle: a browser extension for *user-led* data minimisation in ChatGPT, powered by a locally runnable Llama3-8B, evaluated in a within-subjects study. Its findings are the most actionable for this project: users' subjective sense of protection with the small local model matched GPT-4o; *consistency* of detection was the dominant driver of trust; and placeholder replacement with in-place restoration of the model's response closed the loop without breaking task flow. The consistency finding also explains a design choice made after measurement in Chapter 6: when a small model was inconsistent about whether to drop a finding, the product default was changed so that Layer 1 hits cannot be silently removed.

PAPILLON (Siyan et al., 2025) generalises the trust topology into "privacy-conscious delegation": a trusted local model decides what an untrusted, more capable remote model may see, achieving 85.5% response-quality retention with 7.5% leakage on a benchmark distilled from real user queries. PAPILLON's contribution is conceptual as much as empirical: it names the pattern that BeforEnter, Casper and Rescriber all instantiate — a local gate in front of a remote brain — and shows that the pattern can be evaluated with quality and leakage metrics jointly.

Three design principles recur across these systems and are adopted as requirements in Chapter 4: (1) the sensitive-content decision must happen on hardware the user controls; (2) small local models are sufficient for the gating role, and their weakness relative to frontier models is acceptable because the user reviews the output; (3) the interface must expose spans and reasons, not verdicts. Where BeforEnter differs is in scope and audience: Casper and Rescriber bind to specific chat interfaces, whereas BeforEnter separates a reusable governed core (usable via API by any surface) from thin interface adapters, and explicitly targets bilingual Chinese/English workplace text — a population none of the published systems evaluates.

### 2.5 Governance frameworks and regulation

Industry and regulatory frameworks converge on the same control point. The OWASP Top 10 for LLM Applications ranks sensitive information disclosure — PII, credentials, proprietary business data — as risk LLM02, and its first listed mitigation is to "integrate data sanitisation techniques... before it enters the model", paired with user education and input controls (OWASP, 2025). NIST's Generative AI Profile treats data privacy as a cross-lifecycle risk, naming memorisation, attribute inference and inappropriate disclosure of user inputs, and recommends governance measures at the point where data enters a system (National Institute of Standards and Technology, 2024). Broader surveys of LLM security place input sanitisation within a defence-in-depth taxonomy alongside training-time and serving-time controls (Yao et al., 2024; Das, Amini and Wu, 2025). These frameworks matter for a final-year project in two ways: they supply an external, non-anecdotal justification for the product direction, and they set the vocabulary against which the project's limitations should be stated (BeforEnter is an input-stage control, not a full AI-governance platform).

On the legal side, the ICO's guidance on AI and data protection makes explicit that UK GDPR's data-minimisation and accountability principles apply to personal data submitted *into* AI services (Information Commissioner's Office, 2023), and the EU AI Act layers transparency and data-governance obligations on top of GDPR where AI systems process personal data (European Parliament and Council of the European Union, 2024). For a UK-based student project this is not abstract: the author's own use of commercial chat assistants for coursework drafting falls under the same minimisation principle. For the individual professional or small team, these frameworks share an awkward property: they demand behaviour ("minimise", "sanitise", "govern inputs") without supplying a tool at the moment of action. Legacy enterprise DLP does not fill the gap: the canonical survey of DLP systems shows the technology's strengths lie in managed channels — email, file transfer, endpoints under corporate control — and its weaknesses in unstructured content and novel egress channels (Alneyadi, Sithirasenan and Muthukkumarasamy, 2016), of which "paste into a third-party chat form in the browser" is the current archetype. Nissenbaum's (2004) contextual-integrity framing, already cited in Section 2.1, also supplies the ethical vocabulary for Chapter 7: the question is not "is this data private?" in the abstract, but "is this transmission appropriate for this context?" — which is why the product leaves the final include/exclude decision with the user.

### 2.6 Synthesis and gap analysis

Across these five literatures a consistent picture emerges:

1. **Risk is real, growing, and asymmetric.** Submitted text may be memorised, extracted with improving attacks, or mined by inference; the user cannot undo a submission, and the receiving model exercises poor contextual judgement (Carlini et al., 2021; Nakka et al., 2025; Staab et al., 2024; Mireshghallah et al., 2024b).
2. **Disclosure is a workflow property, not an ignorance property.** It concentrates in mundane tasks — translation, editing — and persists even among users who understand the risk, because no affordance exists at the decision point (Mireshghallah et al., 2024a; Zhang et al., 2024).
3. **Hybrid detection is the strongest known technique**, combining deterministic patterns, statistical NER, and selective LLM judgement — with humans reviewing spans rather than models rewriting text (Negash et al., 2023; Rajgarhia et al., 2025; Aghakasiri et al., 2025).
4. **The pre-submission niche is young and Anglophone.** Casper, Rescriber and PAPILLON validate the deployment point but bind to single chat UIs, evaluate on English, and do not address code-mixed text (Chong et al., 2025; Zhou et al., 2025; Siyan et al., 2025; Faustini et al., 2025).

The gap this project addresses is therefore concrete: **a pre-submission governance tool with a reusable local core, span-level reversible redaction, and demonstrated bilingual (English/Chinese, including code-mixed) detection quality, evaluated with a reproducible, ethically clean protocol.** The literature does not dictate every screen or button, but it does adjudicate the major design choices — and Chapters 4–6 trace each requirement back to the evidence above.

---

## 3. Methodology

### 3.1 Candidate methodologies

Several development methodologies were considered against the specific conditions of this project: a single developer, an existing prototype as the starting point, a fixed academic deadline, requirements derived partly from literature and partly from measurement, and a deliverable that must be demonstrable at any assessment point.

**Waterfall / V-Model.** Sequential phase-gated models offer strong documentation discipline and clear milestones, and the V-Model's pairing of each design stage with a verification stage is attractive for a project that must present testing evidence. However, both assume requirements are fully knowable up front. Here, several requirements could only be discovered empirically — for example, the failure of standard word-boundary recognisers next to Chinese characters (Section 6.4) was unknowable before evaluation existed. A model that freezes design before measurement would have shipped that defect.

**Rapid Application Development (RAD).** RAD's emphasis on prototyping and reuse of components fits the project's use of existing open-source building blocks, but RAD presumes iterative *user-panel* feedback cycles, which a solo academic project cannot convene at meaningful scale.

**CRISP-DM / KDD / SEMMA.** Data-mining process models were reviewed because the project includes a measurement component, but the project is not a data-mining study: its data (the evaluation corpus) is constructed, not mined, and its core deliverable is a software product. Adopting CRISP-DM wholesale would misrepresent the work, though its *evaluate → revisit preparation* loop influenced the evaluation-driven improvement cycle described below.

**Agile (solo-adapted Scrum/Kanban).** Iterative development with short cycles, a prioritised backlog, and working software at the end of every cycle directly matches the conditions: one developer, evolving requirements, and the need for an always-demonstrable artefact.

### 3.2 Chosen methodology and justification

The project adopted a **solo-adapted agile methodology with an evaluation-driven engineering loop**. Work was organised into short iterations, each producing a working increment committed to version control with descriptive messages, so the repository history itself serves as the iteration log. Ceremonies that require a team (stand-ups, sprint reviews) were replaced by lightweight design documents (`docs/designs/`) recording decisions and their rationale — a practice retained from the prototype phase — and by supervisor checkpoints.

The distinctive element is the embedded measurement loop, borrowed in spirit from CRISP-DM's evaluation phase and from the benchmarking practice in the PII-detection literature (Rajgarhia et al., 2025):

1. **Baseline** — freeze the current engine and score it against the labelled corpus;
2. **Diagnose** — attribute each false negative and false positive to a cause;
3. **Improve** — make the smallest engine change that addresses a diagnosed cause;
4. **Re-measure** — re-run the identical protocol and record the delta.

This loop was run on the detection engine with results reported in Chapter 6; every improvement in the engine is traceable to a diagnosed, reproducible failure, and every claim in the dissertation is backed by a committed report artefact. This methodology is justified over the alternatives because it is the only candidate that (a) tolerates requirements discovered mid-project, (b) produces working software continuously for an assessment context, and (c) makes the scientific part of the work — the evaluation — a first-class driver of the engineering rather than an afterthought.

### 3.3 Tools and technology selection

| Concern | Chosen | Alternatives considered | Justification |
|---|---|---|---|
| Core language | Python 3.12 | Node.js, Go | Ecosystem: Presidio, spaCy and evaluation tooling are Python-native; team skill fit |
| Detection framework | Microsoft Presidio | Regex-only engine; cloud DLP APIs (Google/AWS) | Open source, local-first (no data leaves the machine), extensible recogniser registry, transformation separated from detection (Microsoft, 2018); cloud DLP APIs would reintroduce the disclosure they exist to prevent |
| NER models | spaCy `en_core_web_sm` / `zh_core_web_sm` | Transformer NER (higher accuracy) | CPU-friendly latency (ms-scale) on commodity hardware; accuracy shortfall is mitigated by Layer 2 and quantified honestly in Chapter 6 |
| Web framework | FastAPI + Uvicorn | Flask, Django | Typed request/response models (Pydantic) double as API documentation; automatic OpenAPI page used in assessment |
| Front end | Vanilla HTML/CSS/JS | React, Vue | The review console is a single screen; a framework build chain adds weight without benefit; the extension already carries a TypeScript build |
| LLM serving | Ollama (OpenAI-compatible API), default `qwen2.5` family | OpenAI API, llama.cpp direct | Local-first privacy posture; OpenAI-compatible interface means any conformant endpoint can be substituted in configuration without code change |
| Extension platform | Chrome Manifest V3, TypeScript, esbuild | Firefox WebExtension first | MV3 is the mandatory current standard for the largest user base; design documents track a later Firefox port |
| Version control | Git + GitHub | — | Iteration log, code review discipline, and assessable history |

### 3.4 Evaluation methodology

Chapter 6 details the protocol; in summary, the project uses **span-level scoring** against a purpose-built labelled corpus, reporting strict (span + type) and detection-only (span) precision, recall and F1, per category and per language, plus latency percentiles. Synthetic data was chosen deliberately: published corpora for this task are either clinical (wrong domain), English-only (wrong population), or contain real personal data (wrong ethics for a student project). The generator, seed and corpus are committed, making every number in this dissertation reproducible with two commands.

### 3.5 Facilities required

| Category | Facility | Role |
|---|---|---|
| Development machine | Commodity Linux host, 4 CPU cores, 16 GB RAM, no GPU | Build, Layer 1 evaluation, local LLM serving for Layer 2 |
| Language runtime | Python 3.12 virtual environment; Node.js for the extension build | Core engine and MV3 packaging |
| NLP models | spaCy `en_core_web_sm`, `zh_core_web_sm` | Layer 1 NER |
| Local LLM runtime | Ollama serving `qwen2.5:3b` (OpenAI-compatible API) | Layers 1.5/2 during evaluation and demo; any conformant endpoint is substitutable |
| Version control / hosting | Git, GitHub | Source of truth for code, fixtures and evaluation reports |
| Cloud hosting | HTTPS-capable PaaS or VPS (e.g. Railway, Render, Fly.io, or a student VM) | Live demonstration URL required by the module |
| Browser | Chromium-based browser with Developer Mode | Loading the unpacked MV3 extension from `interfaces/browser_extension/dist/` |
| Front-end stack | Static HTML/CSS/JS (no framework build for the web console) | Review UI |
| Back-end stack | FastAPI, Uvicorn, Pydantic, Presidio, spaCy, httpx, PyYAML | API and engine |
| Documentation tooling | Markdown (pandoc for Word/PDF conversion at submission) | Dissertation master copy |

No proprietary APIs, paid model accounts or specialised hardware were required for the results reported in Chapter 6. Where a larger remote model is configured by a user for Layer 2, that is an optional BYOK choice, not a project dependency.

---

## 4. Requirements and Design

### 4.1 Requirements

Requirements were derived from the literature review (traceability noted in brackets) and prioritised with MoSCoW.

**Functional requirements**

| ID | Requirement | Priority | Source |
|---|---|---|---|
| FR1 | Detect formatted sensitive data (emails, phone numbers, IPs, URLs, payment cards, IBANs, API keys/tokens, national IDs) in pasted text without any network call | Must | OWASP (2025); Alneyadi et al. (2016) |
| FR2 | Detect person names and locations via NER in English and Chinese | Must | Faustini et al. (2025) |
| FR3 | Present findings as highlighted spans on the original text with type, confidence and reason; allow the user to exclude any finding | Must | Dou et al. (2024); Aghakasiri et al. (2025) |
| FR4 | Redact selected spans by placeholder, mask or hash; never rewrite unselected text | Must | Aghakasiri et al. (2025) |
| FR5 | Store placeholder↔original mappings locally and restore originals into any text containing the placeholders | Must | Zhou et al. (2025) |
| FR6 | Optionally refine Layer 1 entity types with an LLM (relabel/drop in context) without moving span boundaries | Should | Rajgarhia et al. (2025) |
| FR7 | Optionally detect semantically sensitive content (undisclosed plans, codenames, financial figures, credentials in prose) with an LLM, merged without overlapping Layer 1 spans | Should | Mireshghallah et al. (2024a) |
| FR8 | Function fully (Layer 1 + redaction) when no LLM endpoint is reachable | Must | availability of local-first posture |
| FR9 | Expose the pipeline via an HTTP API consumable by the web console and by the browser extension companion | Must | product architecture |
| FR10 | Retain optional text-improvement (optimise) modes in the extension as a *secondary* convenience, not as a co-equal product path; the primary extension story is PII detect→review→redact via the shared core / local API | Could | product continuity; demoted in Stage-2 narrative |

**Non-functional requirements**

| ID | Requirement | Priority |
|---|---|---|
| NFR1 | Layer 1 response under 100 ms for typical prompt lengths (p95) on commodity CPU | Must |
| NFR2 | No user text persisted by default other than local redaction mappings; no telemetry | Must |
| NFR3 | All configuration (endpoints, layers, dimensions, strategies) externalised in YAML; secrets never committed | Must |
| NFR4 | Evaluation reproducible from committed code and fixtures alone | Must |
| NFR5 | Bilingual UI-facing behaviour: correct span boundaries in CJK and code-mixed text | Must |

### 4.2 System architecture

The system separates a **governed core** from **interface adapters**. Product priority is explicit: the web review console is the primary adapter; the browser extension is a thin companion; OS-/mobile-level interception is not an adapter in this release:

```
┌─────────────────────────── interfaces ───────────────────────────┐
│  ★ Web review console (primary)     Chrome MV3 extension         │
│    Landing · Review · Restore         (companion / before-Enter) │
└───────────────┬──────────────────────────────────┬───────────────┘
                │ HTTP /api/analyze /redact /restore│ (/optimize secondary)
┌───────────────▼──────────────────────────────────▼───────────────┐
│                            core/                                 │
│  detection/detector.py   Layer 1: Presidio registry               │
│    · pattern recognisers + checksum validators                    │
│    · spaCy NER (en, zh)                                           │
│    · custom: API credentials, CN resident IDs, CJK-safe formats   │
│    · nested-span resolution (pattern tier ≻ NER tier)             │
│  llm/client.py           Layers 1.5/2: OpenAI-compatible client   │
│    · type refinement (keep/relabel/drop, offsets immutable)       │
│    · semantic sensitivity (configurable dimensions)               │
│  redactor.py             placeholder | mask | hash on spans       │
│  mapper.py               local JSON mapping store (restore)       │
│  config.py               YAML config resolution chain             │
└───────────────────────────────────────────────────────────────────┘
     future form (out of scope): OS / mobile / desktop global intercept
```

Three design decisions deserve justification:

**Layering by cost and trust.** Layer 1 is deterministic, explainable and fast; it never leaves the process. LLM layers are slower, non-deterministic and configurable to any endpoint — so they are optional, parallelised, and fail soft (an LLM error degrades the response to Layer 1 results rather than failing the request). This mirrors the delegation topology validated by PAPILLON (Siyan et al., 2025): the cheap trusted component gates what the expensive untrusted component sees.

**Refinement never moves offsets.** The LLM type-refinement contract permits `keep`, `relabel` or `drop` per finding but forbids new spans or boundary edits. This confines the LLM's non-determinism to labels — where the user can see and override it — and keeps span integrity, the property redaction correctness depends on, in deterministic code. The merge logic is a pure function (`core/detection/layer1_type_refine.py`) with offline regression fixtures.

**Reversibility as a first-class object.** Redaction returns `(redacted_text, mapping_id, mapping)`; mappings are JSON files in a local store. Restoration is a separate endpoint taking any text plus a mapping id, so the user can paste an AI *response* containing placeholders and recover the personalised version locally — closing the loop identified by Rescriber (Zhou et al., 2025) without the extension needing to understand any chat DOM.

### 4.3 Data design

The only persistent data is the mapping store: `~/.beforenter/mappings/<id>.json`, each a flat placeholder→original dictionary. No database is used — deliberately: files are inspectable, deletable and local, matching the privacy posture (NFR2). The evaluation corpus is JSONL with records `{id, language, text, entities[{start,end,category,text}]}`; character offsets are recorded at generation time, never re-derived by search, making gold spans exact.

### 4.4 Interface design

The **primary surface** is a minimal three-view web shell — not a multi-page SaaS dashboard:

1. **Landing** — brand-first entry stating the single promise ("see what you are about to expose") with one primary CTA into the review console and a secondary path to Restore.
2. **Review** — the detect→review→redact workspace: input and controls on the left; findings and redacted output on the right. Sensitive spans are highlighted in-place with a category tag; clicking a span or its chip toggles exclusion (struck-through). Semantic findings are visually distinct from formatted PII and carry the model's one-line reason on hover. A three-step progress indicator (rules & NER → LLM analysis → merge) with elapsed-time hints manages expectation during LLM calls on CPU. After redaction, the mapping ID is shown and a hand-off link opens Restore.
3. **Restore** — paste any text containing placeholders plus the mapping ID; originals are reinflated locally, closing the Rescriber-style loop (Zhou et al., 2025) without requiring the user to understand chat DOM structure.

The **browser extension** is positioned as a same-core companion: meet the user on ChatGPT (toolbar "B") or on generic hosts (focus-anchored marker), with the product story centred on PII detect→review→redact against the local API. Text-optimisation modes remain available but are documented and presented as secondary. Design history for the extension lives under `docs/designs/`; OS-level and mobile global interception are explicitly future forms.

---

## 5. Implementation

### 5.1 Layer 1: pattern and NER detection

Layer 1 wraps a Presidio `AnalyzerEngine` configured with spaCy models per language (`en_core_web_sm`, `zh_core_web_sm`) and a customised recogniser registry (`core/detection/detector.py`). Four groups of additions were made to the stock configuration, each driven by an evaluation finding (Section 6.4):

1. **Credential recognisers.** Patterns for vendor-style API keys and tokens (`sk-…`, `ghp_…`, `xox[baprs]-…`, AWS `AKIA…`, bearer tokens) with lookaround guards instead of word boundaries. Credentials are a headline risk for the paste-into-chatbot scenario (OWASP, 2025) yet absent from Presidio's default set.
2. **Chinese resident identity numbers.** An 18-digit pattern with region/birth-date structure validation, again with lookaround guards (`990000…` test-prefix values are used in all fixtures).
3. **CJK-safe format recognisers.** The stock email/URL/IP/card patterns anchor on `\b`, which does not exist between a CJK character and an ASCII letter or digit; in Chinese text the stock email pattern swallowed preceding characters (「注册邮箱是user@example.com」 became one span — over-redaction) and the IP pattern did not fire at all. For non-English languages the registry replaces these with ASCII-class patterns bounded by lookarounds; the card recogniser retains Presidio's Luhn checksum validation.
4. **Phone coverage.** The default recogniser is region-limited; the registry registers `phonenumbers`-backed recognisers for GB/US/CN/SG/IN/DE plus an international-format pattern (`+CC …`), because reserved fictional ranges (used in testing, and encountered in drama/test data in the wild) parse as "possible but not valid" and are otherwise dropped.

After analysis, a **nested-span resolver** enforces one span per finding: NER spans that intersect pattern-based spans are dropped (spaCy labelling `IP 198.51.100.7` as an ORGANIZATION, or an access token as a PERSON, must not shadow the exact match); within a tier, spans fully contained in longer ones are removed (URL fragments inside an email address); exact duplicates keep the highest score.

### 5.2 Layers 1.5/2: LLM adjudication

`core/llm/client.py` speaks the OpenAI chat-completions protocol to any configured endpoint. Prompts are not hard-coded: they live in `prompts/default.yaml` (versionable separately from secrets) and are rendered with `string.Template`. Two calls are made per analysis when enabled, in parallel threads because they are independent: **type refinement** submits the full text plus Layer 1 findings as JSON rows and receives per-id `keep/relabel/drop` decisions, merged by the pure function described in Section 4.2; **semantic detection** submits the text with configurable sensitivity dimensions (defaults: personal identity, trade secrets/financial data, internal codenames, undisclosed plans, credentials) and returns fragments with reasons, which are located in the original text and merged only where they do not overlap existing spans. Both calls swallow errors into a degraded-but-successful response (FR8), and per-layer wall-clock timings are returned to the UI.

### 5.3 Redaction and restoration

`core/redactor.py` applies replacements from the last span to the first so earlier offsets stay valid, with three strategies: placeholder (`[CATEGORY_N]`, numbered per category), mask (`*` preserving length) and hash (an 8-hex-character SHA-256 prefix, allowing equal values to be correlated without revealing them). Placeholder redactions persist their mapping through `core/mapper.py`; `/api/restore` re-inflates any text containing the placeholders. Redaction operates on exactly the entity list the client sends — which is the user-approved list after exclusions — so the API contract itself encodes "the user decides" (FR3/FR4).

### 5.4 Web review console (primary delivery)

`interfaces/web/` contains the FastAPI application: four POST endpoints (`/api/analyze`, `/api/redact`, `/api/restore`, `/api/optimize`) with typed Pydantic models, plus the static review console. The OpenAPI page at `/docs` doubles as live API documentation for assessment. The console is a dependency-light single-page shell with three hash-routed views — Landing, Review and Restore — implementing the full assessable workflow, exclusion toggling, progress display, clipboard integration and mapping-based restoration. This surface is what the module's HTTPS demonstration targets.

### 5.5 Browser extension (same-core companion)

`interfaces/browser_extension/` is a TypeScript MV3 extension built with esbuild. It is **not** a second primary product of equal maturity: its role is to meet users where they already type and to reuse the governed core for before-Enter PII control (local API profile). Text-optimisation (BYOK or `/api/optimize`) is retained as a convenience path and is demoted in documentation and product narrative relative to detect→review→redact. Chrome Web Store listing material remains under `interfaces/browser_extension/store/` for a later packaging step; system-level interception is out of scope for this dissertation.

### 5.6 Configuration and reproducibility

`core/config.py` resolves configuration from `BEFORENTER_CONFIG` → `./config.yaml` (gitignored) → `./config.example.yaml` (committed template) → dataclass defaults, so a fresh clone runs with zero setup and a configured machine never risks committing secrets. Everything evaluative — corpus generator, fixtures, scorers — is committed under `scripts/` and `tests/fixtures/`; Appendix A maps every artefact.

### 5.7 Implementation challenges and how they were resolved

Three challenges dominated the implementation phase, each reflecting a gap between the prototype and a defensible final-year artefact.

**Challenge 1 — Measuring what the literature claims.** Hybrid detection is widely recommended, but without a labelled bilingual corpus the claim cannot be defended for *this* system. Building the synthetic corpus (Section 6.2) was therefore treated as a first-class deliverable, not a testing afterthought. Character-accurate gold spans required assembling texts segment-by-segment rather than injecting identifiers and searching for them afterwards (search would be ambiguous when the same string appears twice).

**Challenge 2 — Tooling assumptions that break on Chinese text.** Presidio's default format recognisers are English-centric in a subtle way: they rely on `\b` word boundaries. Between a Chinese character and an ASCII digit or letter, no word boundary exists, so IP addresses next to Chinese words were missed and emails swallowed preceding Chinese labels. The fix was not "add more Chinese NLP" but "stop using English orthographic assumptions for language-independent formats" — lookaround-bounded ASCII-class patterns registered for non-English languages.

**Challenge 3 — Small-model judgement that undoes deterministic work.** Enabling LLM type refinement with drop authority looked correct on paper (Rajgarhia et al., 2025) but, measured on a 3B CPU model, destroyed recall. The resolution was contractual rather than model-centric: keep the LLM in the loop for *relabel*, remove its authority to *delete*, and make that policy configurable. This is consistent with the product ethics of Chapter 7 — never silently remove a finding the user has not seen.

---

## 6. Testing and Evaluation

### 6.1 Test strategy

Three complementary strands of testing were used:

1. **Offline regression tests** for deterministic logic: the type-refinement merge contract has fixture-based regressions (`scripts/regress_layer1_type_refinement.py`) covering keep/relabel/drop rows, invalid relabels and false-positive drops; all pass on every commit.
2. **Quantitative evaluation** of detection quality and latency against a labelled corpus (Sections 6.2–6.5) — the core evidence of this chapter.
3. **Manual end-to-end testing** of the deployed surfaces: the Landing → Review (analyze → review → redact → copy) → Restore workflow in the web console, API behaviour via `/docs`, and extension build/load smoke tests as a companion surface, evidenced by the walkthrough materials accompanying this dissertation.

### 6.2 Evaluation corpus

No published corpus fits the target task — bilingual, workplace-style prompts destined for chat assistants — without either domain mismatch (clinical notes) or ethical contamination (real personal data). A synthetic corpus was therefore constructed (`scripts/generate_eval_dataset.py`), with three properties:

**Realistic task framing.** Templates mirror the highest-risk real workflows identified by Mireshghallah et al. (2024a): customer-support replies, ticket summaries, HR onboarding notes, developer error reports, invoice chasing, translation requests — each phrased as an instruction to an assistant ("Draft…", "Summarise…", 「帮我润色…」).

**Ethically clean identifiers.** Every identifier comes from documented reserved or fictional ranges: RFC 5737 TEST-NET IP blocks, Ofcom drama telephone numbers and US 555 numbers, `example.com/org/net` domains, industry-standard Luhn-valid test card numbers, IBAN registry sample structures, Chinese resident IDs on the non-existent 990000 region prefix, vendor-shaped but fake API tokens, and invented person names. No real personal data was processed at any stage.

**Exact, reproducible labels.** Texts are assembled segment by segment with gold offsets recorded during assembly; a fixed seed makes the corpus deterministic. The released corpus contains **69 records (36 English, 33 Chinese/code-mixed) with 195 labelled spans across ten categories, plus 6 negative samples** containing no sensitive content, to expose false-positive behaviour.

Scoring (`scripts/evaluate_detection.py`) is span-level with greedy overlap matching: a prediction is a strict true positive if it overlaps a gold span and the normalised category matches; *detection-only* metrics ignore the category, reflecting that a wrongly-typed highlight still alerts a reviewing user. Prediction categories outside the gold schema (dates, nationality groups, organisations, semantic findings) are neither rewarded nor punished, and are assessed separately.

### 6.3 Baseline results

The stock configuration — Presidio's default recognisers plus spaCy NER, as inherited from the prototype — scored:

| Metric set | Precision | Recall | F1 |
|---|---|---|---|
| Strict (span + type) | 0.702 | 0.774 | **0.737** |
| Detection-only (span) | 0.716 | 0.826 | 0.767 |

(Full per-category tables: `deliveries/evaluation/results_layer1_baseline.md`.)

### 6.4 Diagnosis and evaluation-driven improvement

Every error class in the baseline was attributed to a cause:

| Symptom (baseline) | Diagnosis | Change made |
|---|---|---|
| API_CREDENTIAL recall 0.00 | No recogniser exists for keys/tokens | Credential recognisers with lookaround guards |
| CN_ID_NUMBER recall 0.00 | No recogniser for Chinese resident IDs | Structured 18-digit recogniser with check-digit format |
| URL precision 0.226 (41 FPs) | URL fragments reported *inside* email addresses | Nested-span resolution: contained spans dropped |
| IP recall 0.50; card recall 0.67 — failures all in Chinese records | Stock patterns anchor on `\b`, which does not exist between CJK and ASCII characters | CJK-safe recognisers (ASCII classes + lookarounds) registered for non-English languages |
| Email spans in Chinese text swallowed preceding words (over-redaction) | Same word-boundary defect, opposite direction | Same fix; boundary correctness verified per-span |
| GB international numbers missed | Reserved fictional ranges parse as "possible but not valid" in libphonenumber | Region list widened + international-format pattern |
| ORGANIZATION/DATE_TIME noise displacing precise matches (`IP 198.51.100.7` as ORG; a token as PERSON) | Statistical NER spans shadowing exact pattern matches | Tiered resolution: pattern tier takes precedence over NER tier on intersection |

After these changes — each committed separately with its rationale — the identical protocol produced:

| Metric set | Precision | Recall | F1 |
|---|---|---|---|
| Strict (span + type) | 0.964 | 0.949 | **0.956** |
| Detection-only (span) | 0.964 | 0.964 | 0.964 |

Per language, strict F1 is 0.945 (English) and 0.968 (Chinese/code-mixed); all eight formatted categories (email, phone, IP, URL, card, IBAN, credential, CN ID) reach 1.000 F1. The remaining errors are concentrated where the literature predicts: statistical NER. PERSON strict F1 is 0.919 (spaCy occasionally labels a name as ORGANIZATION, or a Chinese name as DATE) and LOCATION recall is 0.667 (the small Chinese model misses locality names). These are precisely the ambiguous, context-dependent cases the LLM layers exist to adjudicate — consistent with the hybrid-detection findings of Rajgarhia et al. (2025).

**Latency (Layer 1, offline, 4-core CPU):** mean 24 ms, p50 7 ms, p95 9 ms per record (first call includes one-off model warm-up of ≈1.3 s). NFR1 is met with two orders of magnitude of headroom.

### 6.5 Full-pipeline results with a local LLM

The full pipeline was evaluated through the HTTP API with both LLM layers enabled, served by **Ollama running `qwen2.5:3b` on the same 4-core CPU machine** — deliberately modest hardware representing the "small local model" posture that Rescriber's user study validated (Zhou et al., 2025).

An early full-pipeline run, in which the type-refinement layer was allowed to *drop* findings, produced a sharp and instructive failure: strict recall fell from 0.949 (Layer 1 alone) to 0.738, with formatted categories such as `EMAIL_ADDRESS`, `API_CREDENTIAL` and `CN_ID_NUMBER` losing genuine hits. Inspection of individual records showed the 3B model over-eagerly classifying deterministic matches as "not sensitive in context". In a privacy tool this is the costly error direction: a false positive is visible and dismissible by the reviewing user; a silent false negative is not. Following the same evaluation-driven loop used for Layer 1, drop authority was therefore disabled by default (`layer1_type_refinement_allow_drop: false`): the LLM may still *relabel* a span, but may not remove it. Relabel remains useful because a wrong label stays visible in the review UI. Offline regression fixtures cover both the allow-drop and disallow-drop merge contracts.

With drop authority constrained, the full pipeline recovered nearly all of Layer 1's span detection while still exercising both LLM layers:

| Metric set | Precision | Recall | F1 |
|---|---|---|---|
| Strict (span + type), full pipeline | 0.942 | 0.918 | **0.930** |
| Detection-only (span), full pipeline | 0.945 | 0.964 | 0.954 |
| Strict, Layer 1 alone (for reference) | 0.964 | 0.949 | 0.956 |
| Strict, full pipeline *with* drop (ablation) | 0.980 | 0.738 | 0.842 |

Detection-only recall of 0.964 matches Layer 1 exactly: no gold spans were lost. The small gap between Layer 1 strict F1 (0.956) and full-pipeline strict F1 (0.930) is almost entirely *relabel* noise — the 3B model occasionally changes a correct type — which the review UI surfaces. Wall-clock latency on this hardware is dominated by the two LLM calls (mean 17.1 s, p50 17.1 s, p95 27.9 s per record with parallel refine+semantic; Layer 1 itself remains under 20 ms once warm). That cost is the honest price of judgement on a 4-core CPU; a GPU host or a larger remote model reduces it, and the UI surfaces per-layer timings so users know what they are waiting for. Detailed tables are committed under `deliveries/evaluation/results_layer1_plus_llm.md`.

**Layer 2 semantic detection** was assessed against a separate fixture set of ten business-sensitive scenarios (undisclosed mergers, internal codenames, margin figures, layoff plans, customer churn — five English, five Chinese) in which nothing is detectable by format. On the 3B local model the target-span hit rate was **3/10 (30%)**, with hits on a trade-secret discount phrase, a credential-in-prose case, and a Chinese internal codename (「苍穹」), and misses concentrated on Chinese strategy phrasing and subtler English plan language. This is reported honestly rather than hidden: Layer 2 on a small CPU-hosted model is a *useful adjunct*, not a saturated detector, and its value is that when it fires it surfaces findings Layer 1 structurally cannot. Users who need stronger semantic coverage can point the same OpenAI-compatible client at a larger local or remote model without code changes — recorded as future work in Section 8.2. The fixture set and report live at `tests/fixtures/evaluation/semantic_cases.jsonl` and `deliveries/evaluation/results_layer2_semantic.md`.

### 6.6 Discussion of results

Four observations frame what the numbers mean.

**Measurement changed the system.** The 0.219 absolute F1 gain on Layer 1 came not from exotic modelling but from evaluation exposing concrete, fixable defects — most notably the CJK boundary failure, which no English-only benchmark would ever have revealed. The same loop then caught the LLM drop-authority regression and corrected it. This validates the methodological choice (Section 3.2) and directly addresses the code-mixing gap documented by Faustini et al. (2025).

**The division of labour is empirically visible.** Formatted categories saturate under deterministic rules; residual error lives in NER-judged categories; and semantic sensitivity is invisible to both — each layer earns its place in the architecture, and the per-layer timing data shows the cost structure (milliseconds for certainty, tens of seconds on CPU for judgement).

**Hybrid means constrained composition, not "add an LLM".** Giving a small model unrestricted drop authority *hurt* the system. The literature's hybrid consensus (Negash et al., 2023; Rajgarhia et al., 2025) holds only when each component is used for what it is good at. BeforEnter's contract — LLM may relabel, may not silently remove; offsets are immutable — is the engineering expression of that lesson.

**Honest limits.** The corpus is synthetic and template-based; real pasted text is messier, and template variety bounds the generalisation claim. Gold labels encode one defensible schema, not ground truth about sensitivity, which is contextual (Nissenbaum, 2004). Layer 2 output varies between runs at non-zero temperature and is weaker on Chinese semantic phrasing with a 3B model. And span redaction cannot defeat attribute *inference* from the surviving context (Staab et al., 2024) — BeforEnter reduces exposure; it does not make text safe in an absolute sense, and its interface deliberately never claims otherwise.

---

## 7. Legal, Social, Ethical and Professional Considerations

**Legal.** BeforEnter is a compliance-supporting tool and was built to be compliant itself. Under UK GDPR and the ICO's AI guidance, the data-minimisation principle applies to personal data sent into AI services (Information Commissioner's Office, 2023); BeforEnter operationalises exactly this principle at the input boundary. The tool's own processing is local: text is analysed in-process, mappings are stored only on the user's machine, and no telemetry exists. Where the user configures a remote LLM endpoint, that is an explicit, visible choice, and the default configuration is a local model. The EU AI Act (European Parliament and Council of the European Union, 2024) was reviewed for applicability: BeforEnter is not itself a high-risk system under Annex III; it is a user-side data-governance utility.

**Ethical — research data.** No real personal data was collected or processed at any point. The evaluation corpus is generated from reserved and fictional ranges (Section 6.2), and this property is enforced by construction in the committed generator rather than by promise. This design also means the corpus can be published openly for reproduction without consent or licensing constraints.

**Ethical — product honesty.** A privacy tool that overstates its protection is itself a harm. The dissertation and the interface avoid the word "anonymise"; findings carry confidence scores and reasons; the limitations of span redaction against inference attacks are documented (Section 6.6). The system never modifies text without showing the user each change first — a deliberate ethical stance against silent rewriting, informed by the information-loss findings of Aghakasiri et al. (2025).

**Social.** The tool's social value is asymmetric access to good practice: large enterprises can buy DLP gateways and build private LLM stacks; students, freelancers and small teams cannot. A free, local, open tool lowers the cost of careful behaviour for exactly the population most likely to paste first and think second. A social risk was also considered: a false sense of security could increase disclosure. Mitigations are the visible per-span review (the user sees what was and was not caught), the honest empty state, and documentation that frames the tool as a checkpoint, not a guarantee.

**Professional.** The project was conducted in line with the BCS Code of Conduct: regard for the public interest (privacy protection as the product goal), professional competence (evaluation before claims), and integrity (all results reproducible from committed artefacts; all cited literature verified against primary sources).

---

## 8. Conclusions and Future Work

### 8.1 Conclusions

This project set out to build the step *before Enter*: a practical, local-first checkpoint between everyday users and the AI services they paste text into. Against the objectives in Section 1.4, it delivered: a layered detection engine whose design choices are traceable to the literature (O1, O2); span-based reversible redaction with per-finding user control (O3); demonstrated bilingual and code-mixed handling, including diagnosis and repair of a CJK boundary defect that stock tooling ships with (O4); a reproducible, ethically clean evaluation protocol with published fixtures (O5); a measured improvement cycle raising strict F1 from 0.737 to 0.956 (O6); a **web review console as the primary assessable surface**, with the browser extension kept as a same-core companion (O7); and an honest account of limitations and out-of-scope future forms (O8).

Beyond the artefact, the project offers two transferable observations. First, in this domain, *evaluation infrastructure is product infrastructure*: the largest quality gains were unlocked by the corpus, not by any individual algorithm. Second, the hybrid consensus in the literature holds at final-year scale: deterministic rules, statistical NER and small-LLM judgement each covered failure modes the others could not, on hardware a student can own.

### 8.2 Future work

- **Abstraction as a fourth strategy.** Alongside placeholder/mask/hash, rephrasing spans into less specific terms ("my manager" for a name), following Dou et al. (2024), would preserve more utility for downstream prompts.
- **Deeper in-page PII loop.** The extension companion can push more of detect→review→redact into the page itself (Casper-style), while the web console remains the canonical review surface.
- **Learning from exclusions.** Users' per-span exclusions are training signal; a local preference model could adapt sensitivity dimensions per user without any data leaving the machine.
- **Corpus growth and adversarial cases.** Extending the corpus with obfuscated identifiers (spelled-out digits, homoglyphs), more locales, and paraphrase variants would harden both the engine and the claims.
- **Response-side scanning.** The same engine can score AI *responses* before they are pasted back into corporate systems — the mirror image of the current flow.
- **Stronger local semantic models.** Layer 2 quality on a 3B CPU model is useful but incomplete; evaluating 7B–8B local models (as in Rescriber's Llama3-8B study) on the same semantic fixtures would quantify the quality–latency trade-off without changing the architecture.
- **System-level / mobile / desktop global interception (future product form).** OS keystroke hooks, mobile keyboards or desktop agents would make "before every Enter" literal across applications. That form is intentionally **out of scope** for this dissertation: it raises distribution, permission and trust costs far beyond a web console + companion extension, and is recorded here only as the logical next surface after the assessable core is stable.

### 8.3 Personal reflection

This project began as a personal tool for a real habit — pasting operational text into AI assistants — and matured into an evaluated product only when measurement was treated as seriously as features. The largest quality gains came from admitting that the stock configuration was wrong on Chinese text and that an unconstrained LLM layer was making things worse. Those admissions are what the evaluation loop was designed to force. If the dissertation has a single methodological takeaway for future final-year work in applied AI/security, it is that: build the corpus before polishing the demo.

---

## 9. References

Aghakasiri, K., Zambare, N., Thai, J., Ye, C., Mehta, M., Mitchell, J.R. and Abdalla, M. (2025) 'Not what the doctor ordered: Surveying LLM-based de-identification and quantifying clinical information loss', in *Proceedings of the 2025 Conference on Empirical Methods in Natural Language Processing (EMNLP 2025)*. Suzhou, China: Association for Computational Linguistics, pp. 32187–32203. doi: 10.18653/v1/2025.emnlp-main.1637.

Alneyadi, S., Sithirasenan, E. and Muthukkumarasamy, V. (2016) 'A survey on data leakage prevention systems', *Journal of Network and Computer Applications*, 62, pp. 137–152. doi: 10.1016/j.jnca.2016.01.008.

Carlini, N., Tramèr, F., Wallace, E., Jagielski, M., Herbert-Voss, A., Lee, K., Roberts, A., Brown, T., Song, D., Erlingsson, Ú., Oprea, A. and Raffel, C. (2021) 'Extracting training data from large language models', in *Proceedings of the 30th USENIX Security Symposium (USENIX Security 21)*. USENIX Association, pp. 2633–2650. Available at: https://www.usenix.org/conference/usenixsecurity21/presentation/carlini-extracting (Accessed 2 August 2026).

Chong, C.J., Hou, C., Yao, Z. and Seyed Talebi, S.M. (2025) 'Casper: Prompt sanitization for protecting user privacy in web-based large language models', in *Proceedings of the 2025 IEEE International Conference on Cyber Security and Cloud Computing (CSCloud)*. IEEE. doi: 10.1109/CSCloud66326.2025.00027.

Das, B.C., Amini, M.H. and Wu, Y. (2025) 'Security and privacy challenges of large language models: A survey', *ACM Computing Surveys*, 57(6), Article 152. doi: 10.1145/3712001.

Dou, Y., Krsek, I., Naous, T., Kabra, A., Das, S., Ritter, A. and Xu, W. (2024) 'Reducing privacy risks in online self-disclosures with language models', in *Proceedings of the 62nd Annual Meeting of the Association for Computational Linguistics (Volume 1: Long Papers)*. Bangkok, Thailand: Association for Computational Linguistics, pp. 13732–13754. doi: 10.18653/v1/2024.acl-long.741.

European Parliament and Council of the European Union (2024) *Regulation (EU) 2024/1689 laying down harmonised rules on artificial intelligence (Artificial Intelligence Act)*. Official Journal of the European Union. Available at: https://eur-lex.europa.eu/eli/reg/2024/1689/oj (Accessed 2 August 2026).

Faustini, P., Sullivan, R., McIver, A. and Dras, M. (2025) 'De-identification of clinical data: A systematic review of free text, image and tabular data approaches', *International Journal of Medical Informatics*. doi: 10.1016/j.ijmedinf.2025.106225.

Information Commissioner's Office (2023) *Guidance on AI and data protection*. Wilmslow: ICO. Available at: https://ico.org.uk/for-organisations/uk-gdpr-guidance-and-resources/artificial-intelligence/guidance-on-ai-and-data-protection/ (Accessed 2 August 2026).

Keum, S., Shin, D., Marchyok, L., Hong, S. and Son, S. (2025) 'Private Investigator: Extracting personally identifiable information from large language models using optimized prompts', in *Proceedings of the 34th USENIX Security Symposium (USENIX Security 25)*. Seattle, WA: USENIX Association, pp. 8175–8194. Available at: https://www.usenix.org/conference/usenixsecurity25/presentation/keum (Accessed 2 August 2026).

Kim, S., Yun, S., Lee, H., Gubri, M., Yoon, S. and Oh, S.J. (2023) 'ProPILE: Probing privacy leakage in large language models', in *Advances in Neural Information Processing Systems 36 (NeurIPS 2023)*. New Orleans, LA. Available at: https://arxiv.org/abs/2307.01881 (Accessed 2 August 2026).

Kovačević, A., Bašaragin, B., Milošević, N. and Nenadić, G. (2024) 'De-identification of clinical free text using natural language processing: A systematic review of current approaches', *Artificial Intelligence in Medicine*, 151, 102845. doi: 10.1016/j.artmed.2024.102845.

Kuo, M., Zhang, J., Zhang, J., Tang, M., DiValentin, L., Ding, A., Sun, J., Chen, W., Hass, A., Chen, T., Chen, Y. and Li, H. (2025) 'Proactive privacy amnesia for large language models: Safeguarding PII with negligible impact on model utility', in *Proceedings of the Thirteenth International Conference on Learning Representations (ICLR 2025)*. Available at: https://openreview.net/forum?id=io8uRPYktn (Accessed 2 August 2026).

Lukas, N., Salem, A., Sim, R., Tople, S., Wutschitz, L. and Zanella-Béguelin, S. (2023) 'Analyzing leakage of personally identifiable information in language models', in *Proceedings of the 2023 IEEE Symposium on Security and Privacy (S&P)*. San Francisco, CA: IEEE, pp. 346–363. doi: 10.1109/SP46215.2023.10179300.

Microsoft (2018) *Presidio: Data protection and de-identification SDK*. Available at: https://github.com/microsoft/presidio (Accessed 2 August 2026).

Mireshghallah, N., Antoniak, M., More, Y., Choi, Y. and Farnadi, G. (2024a) 'Trust No Bot: Discovering personal disclosures in human-LLM conversations in the wild', in *Proceedings of the First Conference on Language Modeling (COLM 2024)*. Philadelphia, PA. Available at: https://arxiv.org/abs/2407.11438 (Accessed 2 August 2026).

Mireshghallah, N., Kim, H., Zhou, X., Tsvetkov, Y., Sap, M., Shokri, R. and Choi, Y. (2024b) 'Can LLMs keep a secret? Testing privacy implications of language models via contextual integrity theory', in *Proceedings of the Twelfth International Conference on Learning Representations (ICLR 2024)*. Vienna, Austria. Available at: https://openreview.net/forum?id=gmg7t8b4s0 (Accessed 2 August 2026).

Nakka, K.K., Frikha, A., Mendes, R., Jiang, X. and Zhou, X. (2025) 'PII-Scope: A comprehensive study on training data privacy leakage in pretrained LLMs', in *Proceedings of the 14th International Joint Conference on Natural Language Processing and the 4th Conference of the Asia-Pacific Chapter of the Association for Computational Linguistics (IJCNLP-AACL 2025)*. Mumbai, India: Association for Computational Linguistics, pp. 3731–3765. doi: 10.18653/v1/2025.ijcnlp-long.195.

National Institute of Standards and Technology (2024) *Artificial Intelligence Risk Management Framework: Generative Artificial Intelligence Profile (NIST AI 600-1)*. Gaithersburg, MD: NIST. doi: 10.6028/NIST.AI.600-1.

Negash, B., Katz, A., Neilson, C.J., Moni, M., Nesca, M., Singer, A. and Enns, J.E. (2023) 'De-identification of free text data containing personal health information: A scoping review of reviews', *International Journal of Population Data Science*, 8(1), 2153. doi: 10.23889/ijpds.v8i1.2153.

Nissenbaum, H. (2004) 'Privacy as contextual integrity', *Washington Law Review*, 79(1), pp. 119–157. Available at: https://digitalcommons.law.uw.edu/wlr/vol79/iss1/10/ (Accessed 2 August 2026).

OWASP (2025) *LLM02:2025 Sensitive Information Disclosure — OWASP Top 10 for LLM Applications 2025*. OWASP GenAI Security Project. Available at: https://genai.owasp.org/llmrisk/llm022025-sensitive-information-disclosure/ (Accessed 2 August 2026).

Rajgarhia, H., Gupta, S., Shaik, A., Kumar, G.P., Santhoshraj, Y., Nishitha, S.N.T. and Mukherji, A. (2025) 'An evaluation study of hybrid methods for multilingual PII detection', in *NeurIPS 2025 Workshop on LLM Evaluation*. arXiv preprint arXiv:2510.07551. Available at: https://arxiv.org/abs/2510.07551 (Accessed 2 August 2026).

Siyan, L., Raghuram, V.C., Khattab, O., Hirschberg, J. and Yu, Z. (2025) 'PAPILLON: Privacy preservation from Internet-based and local language model ensembles', in *Proceedings of the 2025 Conference of the Nations of the Americas Chapter of the Association for Computational Linguistics: Human Language Technologies (Volume 1: Long Papers)*. Albuquerque, NM: Association for Computational Linguistics, pp. 3371–3390. doi: 10.18653/v1/2025.naacl-long.173.

Staab, R., Vero, M., Balunović, M. and Vechev, M. (2024) 'Beyond memorization: Violating privacy via inference with large language models', in *Proceedings of the Twelfth International Conference on Learning Representations (ICLR 2024)*. Vienna, Austria. Available at: https://arxiv.org/abs/2310.07298 (Accessed 2 August 2026).

Yao, Y., Duan, J., Xu, K., Cai, Y., Sun, Z. and Zhang, Y. (2024) 'A survey on large language model (LLM) security and privacy: The Good, The Bad, and The Ugly', *High-Confidence Computing*, 4(2), 100211. doi: 10.1016/j.hcc.2024.100211.

Zhang, Z., Jia, M., Lee, H.-P., Yao, B., Das, S., Lerner, A., Wang, D. and Li, T. (2024) '"It's a fair game", or is it? Examining how users navigate disclosure risks and benefits when using LLM-based conversational agents', in *Proceedings of the CHI Conference on Human Factors in Computing Systems (CHI '24)*. Honolulu, HI: ACM. doi: 10.1145/3613904.3642385.

Zhou, J., Xu, E., Wu, Y. and Li, T. (2025) 'Rescriber: Smaller-LLM-powered user-led data minimization for LLM-based chatbots', in *Proceedings of the 2025 CHI Conference on Human Factors in Computing Systems (CHI '25)*. Yokohama, Japan: ACM. doi: 10.1145/3706598.3713701.

---

## 10. Appendices

### Appendix A — Deliverable and artefact map

| Artefact | Location |
|---|---|
| Core engine | `core/` (detection, redaction, mapping, LLM client, config) |
| Web application + API (primary delivery) | `interfaces/web/` — Landing / Review / Restore (OpenAPI at `/docs`) |
| Browser extension (companion, MV3, TypeScript) | `interfaces/browser_extension/` |
| LLM prompt templates | `prompts/default.yaml` |
| Evaluation corpus generator | `scripts/generate_eval_dataset.py` |
| Labelled corpus (69 records / 195 spans) | `tests/fixtures/evaluation/eval_dataset.jsonl` |
| Semantic fixtures (10 cases) | `tests/fixtures/evaluation/semantic_cases.jsonl` |
| Detection scorer | `scripts/evaluate_detection.py` |
| Semantic scorer | `scripts/evaluate_semantic.py` |
| Type-refinement regressions | `scripts/regress_layer1_type_refinement.py` |
| Evaluation reports (baseline / improved / full pipeline / semantic) | `deliveries/evaluation/` |
| Literature summary (Zotero-style + extended) | `deliveries/literature/` |
| Presentation outline and demo script | `deliveries/presentation/` |
| Design documents and decision records | `docs/designs/`, `docs/ideas/` |

### Appendix B — API summary

| Endpoint | Request (abridged) | Response (abridged) |
|---|---|---|
| `POST /api/analyze` | `text, language, score_threshold, use_llm` | `entities[{text, category, start, end, score, reason}], layers_used, timings_ms` |
| `POST /api/redact` | `text, entities[], strategy` | `redacted_text, mapping_id, mapping` |
| `POST /api/restore` | `text, mapping_id` | `restored_text` |
| `POST /api/optimize` | `text, modes[], context` | `optimized_text` |

### Appendix C — Reproducing the evaluation

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m spacy download en_core_web_sm && python -m spacy download zh_core_web_sm

python scripts/generate_eval_dataset.py            # rebuild corpus (deterministic)
python scripts/evaluate_detection.py --tag layer1  # Layer 1 offline scores

# full pipeline (requires an OpenAI-compatible endpoint, e.g. ollama pull qwen2.5:3b)
uvicorn interfaces.web.app:app --port 8000 &
python scripts/evaluate_detection.py --mode api --use-llm --tag layer1_plus_llm
python scripts/evaluate_semantic.py
```

The baseline figures in Section 6.3 correspond to the repository state at the commit titled "Add synthetic bilingual evaluation dataset and detection scoring harness"; the improved figures correspond to the following commit. All reports are also committed under `deliveries/evaluation/` as generated.


