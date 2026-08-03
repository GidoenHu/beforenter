# Browser extension — same-core companion (not a second primary product)

This MV3 extension is a **before-Enter companion** to the Web review console
(`interfaces/web/`). The FYP product narrative is asymmetric on purpose:

| Priority | What |
|---|---|
| **Primary (this repo's assessable demo)** | Web console: Landing → Review → Restore |
| **This extension** | Meet the user on the page they are already on; reuse the governed core for **PII detect → review → redact** |
| **Demoted** | Text **optimise** / polish modes (BYOK or `/api/optimize`) — convenience only |
| **Out of scope** | OS / mobile / desktop global interception |

Design history still lives under `docs/designs/` (toolbar, BYOK, generic host). Those
documents describe how the extension was built; they do **not** override the product
priority above.

| Document | Note |
|------|------|
| [202605191400-browser-extension-enter-before-mvp.md](../../docs/designs/202605191400-browser-extension-enter-before-mvp.md) | Historical MVP-B planning |
| [202605201200-browser-extension-ui-toolbar-config-ddd.md](../../docs/designs/202605201200-browser-extension-ui-toolbar-config-ddd.md) | UI / config boundaries |
| [202605211800-browser-extension-remote-llm-byok-and-cloud.md](../../docs/designs/202605211800-browser-extension-remote-llm-byok-and-cloud.md) | BYOK / remote LLM |
| [store/README.md](./store/README.md) | Store listing drafts (packaging later) |

## Build and load

```bash
cd interfaces/browser_extension
npm install
npm run build
```

Chrome: **Extensions → Developer mode → Load unpacked** → select **`dist/`**.
After reloading the extension, refresh open ChatGPT / host tabs.

Open the options page via the toolbar icon (no popup menu). Default local API root:
`http://127.0.0.1:8000` (same as the Web console).

## Recommended journey (PII-first)

1. Prefer the **Web Review console** for the full detect → review → redact → restore loop
   (especially for demos and assessment).
2. Use the extension when you are already typing in a chat box and want a *before-Enter*
   reminder / local-API path into the same core.
3. Treat **optimise** chips as optional polish — not the product proof.

### Connection profiles (`activeProfile`)

- **Local API (`local`)** — background `fetch` to the Python Web API. This is the path
  that shares `core/` with the review console (analyze / redact / restore; optimise
  remains available on `/api/optimize`).
- **BYOK (`byok`)** — OpenAI-compatible chat completions from the service worker for
  optimise-style requests; content scripts never see keys. Useful for polish; **not**
  a substitute for the Web review evidence chain.

Start the Web API when using the local profile:

```bash
uvicorn interfaces.web.app:app --reload --port 8000
```

## Permissions (manifest)

| Permission / host | Purpose |
|-------------|------|
| `storage` | Preferences, BYOK config, panel position |
| `scripting` | Migrate / unload older dynamic content scripts |
| `host_permissions: <all_urls>` + localhost | Inject companion marker; call local API |
| BYOK third-party origins | Requested when saving an endpoint |

## Behaviour summary

| Area | Behaviour |
|------|------|
| ChatGPT | Toolbar **B** (fallback fixed marker if toolbar DOM cannot be resolved) |
| Other sites | Focus-anchored marker (pause / URL blacklist in options) |
| Panel | Modes + actions; optimise is secondary to the PII / governance story |
| Invalidated context | After extension reload, refresh the host tab |

## Config locations

| Kind | Where |
|------|------|
| Engine (LLM, detection) | `config.example.yaml` / local `config.yaml` (Python only) |
| Extension defaults | `src/config/extension-config.ts` |
| User overrides | `chrome.storage.local` |

Default API root: **`http://127.0.0.1:8000`**.

## Note on maturity

The extension is intentionally **less mature** than the Web console as a product
surface. Assessment demos should lead with the Web review console; the extension
shows that the same core can sit closer to Enter without becoming a second flagship.
