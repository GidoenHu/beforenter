# Chrome Web Store — Host permission justification (`<all_urls>`)

Use this text when Chrome asks why the extension needs broad host access. Keep it aligned with `src/manifest.json`.

---

## English

### Why `<all_urls>`?

Beforenter’s **generic host** feature shows a focus marker on **editable fields across websites** (text areas, `contenteditable`, and common text inputs)—for example forum replies, GitHub issues, or translation boxes—so users can refine text **before sending**, not only on pre-built ChatGPT integration.

Technical requirements:

1. **Static content script** with `"matches": ["<all_urls>"]` and `"all_frames": true` so inputs inside iframes can be detected when the user focuses them.
2. **Exclude ChatGPT domains** from the generic script to avoid duplicate UI; ChatGPT uses a dedicated adapter script on `chatgpt.com` / `chat.openai.com`.
3. **User control:** Options page toggle **“Show focus marker on any site”** (default on) and **URL substring blacklist** to disable the marker on specific sites.
4. **No background scraping:** Scripts do not read or exfiltrate page content unless the user opens the panel and starts optimization.

### Why `http://127.0.0.1/*` and `http://localhost/*`?

For the **local profile**, the background service worker calls the user’s **self-hosted Beforenter API** (default `http://127.0.0.1:8000/api/optimize`). Data stays on the user’s machine.

### Why BYOK endpoints?

BYOK requests use `fetch` from the **background** to URLs the user enters (any origin). Broad install-time host permission avoids repeated permission prompts for each provider domain; users choose endpoints explicitly in options.

### `declarativeNetRequest`

Used only to **strip the `Origin` header** on this extension’s requests to **127.0.0.1 / localhost** so local Ollama and similar servers accept the call. No modification of third-party site traffic for other origins.

---

## 中文（对照）

### 为何需要 `<all_urls>`？

**通用宿主**能力需在用户访问的各站可编辑控件（含 iframe 内）上，在用户**聚焦**时显示「B」浮标，以支持论坛、Issue、翻译框等「发送前整理」场景，不仅限于 ChatGPT 适配。

要点：静态 `content_scripts` + `all_frames`；ChatGPT 域名 `excludeMatches` 避免重复注入；选项页可**关闭全网浮标**或**黑名单**；无用户操作时不上传页面内容。

### 为何需要 localhost 主机权限？

**本机模式**下 background 请求用户自建的本地 API（默认 `127.0.0.1:8000`），数据不出本机。

### BYOK

用户自填的 OpenAI 兼容端点由 background 发起；安装时授予的主机权限减少按域名反复授权；端点由用户显式配置。

### declarativeNetRequest

仅对本扩展发往 **127.0.0.1 / localhost** 的请求移除 `Origin`，便于本机 Ollama；不改动其它站点流量。
