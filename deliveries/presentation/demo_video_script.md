# BeforEnter — Demo Video Script

Target length: ~3 minutes. Format: screen recording with voice-over.
Two versions can be cut from the same footage: 90-second (slides backup) and 3-minute (submission artefact).

## Pre-recording checklist

- Web app running at `http://localhost:8000` (or the deployed URL — prefer the deployed URL for the submission cut).
- Ollama serving `qwen2.5:3b` (or configured endpoint) — warm it up with one call so the demo isn't the cold start.
- Browser zoom 110–125%; hide bookmarks bar; use a clean profile (no personal tabs).
- Have the two demo texts below in a plain-text scratch file, ready to copy.

**Demo text A (bilingual, formatted + semantic PII):**

```
帮我把这段翻译成英文，语气正式一点：客户王志远反馈支付失败，注册邮箱
zhiyuan.wang@example.com，回电号码 +44 7700 900123。排查时发现测试环境
密钥 sk-test-4eC39HqLyjWDarjtT1zdp7dc 被写进了日志，服务器 192.0.2.44。
另外，内部代号"苍穹"的定价调整方案下周才官宣，先不要外传。
```

**Demo text B (clean negative):**

```
Rewrite this to be more concise: our quarterly review process has three
stages, drafting, peer feedback, and final sign-off, and each stage
currently takes about a week.
```

---

## Scene 1 — The problem (0:00–0:25)

*Screen: a ChatGPT-style page with Demo text A pasted into the input box, cursor hovering over the send button. Do not send.*

> "This is how most of us use AI at work now: something needs translating or polishing, so we paste it and press Enter. But look at what's actually in this text — a customer's name, their email, a phone number, a live API key that leaked into a log, a server address, and a product plan that isn't public yet. Once I press Enter, all of that leaves my control — permanently."

*Action: move the cursor away from send; cut.*

## Scene 2 — Detect (0:25–1:10)

*Screen: BeforEnter landing → click "Open review console". Paste Demo text A. Language selector on 中文/mixed; leave LLM semantic check off for a fast Layer-1 demo (or tick it if Ollama is warm). Click "Detect sensitive data".*

> "BeforEnter's main product is this web review console. I paste the same text here first. Layer one — patterns, checksums, and named-entity recognition — runs locally in milliseconds. An optional second layer can ask a small language model to double-check labels and look for content that's sensitive by *meaning*, not by format."

*While the progress steps run, keep narrating:*

> "Nothing here is uploaded by the tool itself — detection runs on this machine."

*When results render, slowly hover each highlight:*

> "It found the name, the email, the international phone number, the API key, the server IP — and if the LLM layer is on, violet or amber semantic highlights call out the internal codename and the unannounced pricing plan. There's no regex for 'unannounced plan'."

## Scene 3 — Review and choose (1:10–1:40)

*Screen: click the IP address chip to exclude it (it greys out / strikes through).*

> "I stay in charge. Say the server address is actually fine to share for this debugging question — one click excludes it. Everything else stays flagged. The tool never rewrites my text behind my back; it only ever touches the spans I approve."

## Scene 4 — Redact and send (1:40–2:20)

*Screen: strategy dropdown on "Placeholder", click Redact. Output panel appears with mapping note and the Restore hand-off. Click Copy.*

> "One click redacts. Names become PERSON-one, the key becomes API-CREDENTIAL-one — placeholders keep the text readable, so the AI can still do its job. Notice the mapping ID: the link between placeholders and real values is stored only on my machine."

*Switch tab to the chat page, paste redacted text, send it, get the translation back (placeholders survive in the response).*

> "Now I can send it. The assistant translates the text and keeps referring to PERSON-one and the placeholders — it never saw the real values."

## Scene 5 — Restore (2:20–2:45)

*Screen: copy the AI's response; in BeforEnter open the Restore view (nav or hand-off link); mapping ID already filled; paste the response; click Restore originals.*

> "Back in BeforEnter's Restore view, the mapping reinflates the original details into the response — locally. Full circle: the AI was useful, and the sensitive data never left."

## Scene 6 — Honest close (2:45–3:00)

*Screen: Review view — paste Demo text B, detect — zero findings, clean empty state. Briefly mention the browser extension is a same-core companion, not a second flagship. Then the README/evaluation report briefly.*

> "And when there's nothing sensitive, it says so — no false drama. On a labelled bilingual test set, the detection layer scores an F1 of zero point nine five six, and every number is reproducible from the repository. The browser extension can sit closer to Enter later; the web console is what we ship and measure first. BeforEnter: see what you're about to expose — before Enter."

*End card: project name, repo URL, deployed URL.*

---

## Cutting notes

- 90-second version: Scene 1 (compressed to 10 s) → Scene 2 (first paragraph only) → Scene 4 → last line of Scene 6.
- Keep total takes per scene ≤ 3; LLM latency varies — if a take exceeds ~60 s on the detect step, restart the take rather than trimming silence.
- Record voice-over separately from screen capture if pacing is hard; the script reads at ~150 wpm.
