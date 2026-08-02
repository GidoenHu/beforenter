# AGENTS.md

## Cursor Cloud specific instructions

BeforEnter has two runnable surfaces on `main`: **MVP-A** (local FastAPI Web UI) and **MVP-B** (Chrome MV3 extension under `interfaces/browser_extension/`). Standard install/run commands are in root `README.md` and `interfaces/browser_extension/README.md`; only non-obvious cloud notes live here.

### Environment layout
- Python tools live in `.venv` (created/refreshed by the startup update script). Always use `.venv/bin/python`, `.venv/bin/pip`, `.venv/bin/uvicorn`. There is no bare `python` on PATH — use `python3` only when creating the venv.
- spaCy models `zh_core_web_sm` / `en_core_web_sm` are required for Layer 1 and installed by the update script.
- Extension deps: `interfaces/browser_extension/node_modules` via `npm install`. Build output is `interfaces/browser_extension/dist/` (`npm run build`).

### Running services
- **Web (MVP-A):** `.venv/bin/uvicorn interfaces.web.app:app --reload --port 8000` → `http://localhost:8000` (OpenAPI at `/docs`).
- **Extension (MVP-B):** after `npm run build`, load unpacked `interfaces/browser_extension/dist/` in Chrome. Default local API root is `http://127.0.0.1:8000`. BYOK profile can talk to remote OpenAI-compatible endpoints without the local API.
- Layer 2 / refine / optimize need an OpenAI-compatible LLM (default Ollama `http://localhost:11434/v1`). That is **optional** and usually absent in cloud VMs. `/api/analyze` swallows LLM failures so Layer 1 still returns; in the Web UI, uncheck「LLM 语义检测」to skip the LLM call.

### Gotchas
- `core/detection/detector.py` already passes `supported_languages=` into `RecognizerRegistry` (fixed on `main`). Keep Presidio at a recent 2.2.35x; do **not** pin back to older builds that reject that kwarg (e.g. 2.2.354).
- Config resolution: `BEFORENTER_CONFIG` → `./config.yaml` → `./config.example.yaml` → defaults (`core/config.py`). Mappings persist under `~/.beforenter/mappings/` (or configured path).
- Work from **`main`**, not the older `initialization` branch (Web-only snapshot without the extension / Presidio registry fix).

### Tests / lint
- No pytest/ESLint/CI. Offline regression: `.venv/bin/python scripts/regress_layer1_type_refinement.py` (fixtures under `tests/fixtures/`). Manual smoke: Web analyze → redact → restore, and/or extension build + load unpacked.
